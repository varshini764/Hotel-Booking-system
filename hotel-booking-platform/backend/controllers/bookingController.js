const mongoose = require('mongoose');
const Room = require('../models/Room');
const Hotel = require('../models/Hotel');
const Booking = require('../models/Booking');
const RoomDateLock = require('../models/RoomDateLock');
const { getNightsInRange, diffNights } = require('../utils/dateUtils');
const { quoteStay } = require('../utils/pricing');

// POST /api/bookings
async function createBooking(req, res) {
  try {
    const { roomId, checkIn, checkOut } = req.body;
    if (!roomId || !checkIn || !checkOut) {
      return res.status(400).json({ message: 'roomId, checkIn and checkOut are required' });
    }

    const nights = diffNights(checkIn, checkOut);
    if (nights <= 0) {
      return res.status(400).json({ message: 'checkOut must be after checkIn' });
    }

    const room = await Room.findById(roomId);
    if (!room) return res.status(404).json({ message: 'Room not found' });
    if (room.isBlocked) return res.status(409).json({ message: 'Room is currently blocked and not bookable' });

    const hotel = await Hotel.findById(room.hotel);

    // Compute dynamic price prior to locking/booking
    const quote = await quoteStay({ hotelId: room.hotel, basePrice: room.basePrice, checkIn, checkOut });

    const bookingId = new mongoose.Types.ObjectId();
    const nightDates = getNightsInRange(checkIn, checkOut);
    const lockDocs = nightDates.map((date) => ({ room: room._id, date, booking: bookingId }));

    try {
      // Attempt ordered insertion of date locks. 
      // If any night is already taken, Mongo's unique index triggers error 11000.
      await RoomDateLock.insertMany(lockDocs, { ordered: true });
    } catch (err) {
      // Roll back any locks that succeeded before the duplicate-key failure
      await RoomDateLock.deleteMany({ booking: bookingId });
      if (err.code === 11000) {
        return res.status(409).json({
          message: 'Room is not available for the selected dates (overlaps an existing booking)',
        });
      }
      throw err;
    }

    const booking = await Booking.create({
      _id: bookingId,
      room: room._id,
      hotel: room.hotel,
      customer: req.user._id,
      checkIn: nightDates[0],
      checkOut: new Date(nightDates[nightDates.length - 1].getTime() + 24 * 60 * 60 * 1000),
      nights,
      basePrice: room.basePrice,
      pricePerNight: quote.pricePerNight,
      totalPrice: quote.totalPrice,
      status: 'confirmed',
    });

    res.status(201).json({ booking, hotel: hotel ? hotel.name : undefined, priceBreakdown: quote.breakdown });
  } catch (err) {
    res.status(err.statusCode || 500).json({ message: err.message });
  }
}

// GET /api/bookings/me
async function myBookings(req, res) {
  try {
    const bookings = await Booking.find({ customer: req.user._id })
      .populate('room', 'roomNumber type')
      .populate('hotel', 'name location')
      .sort({ createdAt: -1 });
    res.json(bookings);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
}

// PUT /api/bookings/:id/cancel
async function cancelBooking(req, res) {
  try {
    const booking = await Booking.findById(req.params.id);
    if (!booking) return res.status(404).json({ message: 'Booking not found' });

    const isOwner = String(booking.customer) === String(req.user._id);
    const isStaff = ['staff', 'admin'].includes(req.user.role);
    if (!isOwner && !isStaff) {
      return res.status(403).json({ message: 'Not authorized to cancel this booking' });
    }
    if (booking.status === 'cancelled') {
      return res.status(400).json({ message: 'Booking is already cancelled' });
    }

    booking.status = 'cancelled';
    booking.cancelledAt = new Date();
    await booking.save();

    // Release the locked nights so the room becomes bookable again
    await RoomDateLock.deleteMany({ booking: booking._id });

    res.json(booking);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
}

// GET /api/bookings/hotel/:hotelId  (staff/admin) - "Manage bookings"
async function hotelBookings(req, res) {
  try {
    const { status } = req.query;
    const filter = { hotel: req.params.hotelId };
    if (status) filter.status = status;
    const bookings = await Booking.find(filter)
      .populate('room', 'roomNumber type')
      .populate('customer', 'name email')
      .sort({ createdAt: -1 });
    res.json(bookings);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
}

module.exports = { createBooking, myBookings, cancelBooking, hotelBookings };