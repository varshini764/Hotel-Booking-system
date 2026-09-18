const mongoose = require('mongoose');
const Booking = require('../models/Booking');
const Room = require('../models/Room');
const RoomDateLock = require('../models/RoomDateLock');
const { getOccupancyForNight } = require('../utils/pricing');
const { toUtcMidnight, getNightsInRange } = require('../utils/dateUtils');

function parseRange(req) {
  const to = req.query.to ? toUtcMidnight(req.query.to) : toUtcMidnight(new Date());
  const from = req.query.from
    ? toUtcMidnight(req.query.from)
    : toUtcMidnight(new Date(to.getTime() - 29 * 24 * 60 * 60 * 1000));
  return { from, to };
}

// GET /api/dashboard/:hotelId/revenue?from=&to=
async function revenueDashboard(req, res) {
  try {
    const hotelId = new mongoose.Types.ObjectId(req.params.hotelId);
    const { from, to } = parseRange(req);

    const byDay = await Booking.aggregate([
      { $match: { hotel: hotelId, status: { $ne: 'cancelled' }, createdAt: { $gte: from, $lte: to } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          revenue: { $sum: '$totalPrice' },
          bookings: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    const byRoomType = await Booking.aggregate([
      { $match: { hotel: hotelId, status: { $ne: 'cancelled' } } },
      { $lookup: { from: 'rooms', localField: 'room', foreignField: '_id', as: 'roomInfo' } },
      { $unwind: '$roomInfo' },
      { $group: { _id: '$roomInfo.type', revenue: { $sum: '$totalPrice' }, bookings: { $sum: 1 } } },
    ]);

    const totals = await Booking.aggregate([
      { $match: { hotel: hotelId, status: { $ne: 'cancelled' } } },
      { $group: { _id: null, totalRevenue: { $sum: '$totalPrice' }, totalBookings: { $sum: 1 }, avgBookingValue: { $avg: '$totalPrice' } } },
    ]);

    res.json({
      range: { from, to },
      totals: totals[0] || { totalRevenue: 0, totalBookings: 0, avgBookingValue: 0 },
      revenueByDay: byDay,
      revenueByRoomType: byRoomType,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
}

// GET /api/dashboard/:hotelId/occupancy?from=&to=
async function occupancyDashboard(req, res) {
  try {
    const hotelId = req.params.hotelId;
    const { from, to } = parseRange(req);
    const nights = getNightsInRange(from, new Date(to.getTime() + 24 * 60 * 60 * 1000));

    const daily = [];
    for (const night of nights) {
      const { occupancyPct, totalRooms, bookedRooms } = await getOccupancyForNight(hotelId, night);
      daily.push({
        date: night,
        occupancyPct: Math.round(occupancyPct * 10) / 10,
        totalRooms,
        bookedRooms,
      });
    }

    const avgOccupancy = daily.length
      ? Math.round((daily.reduce((s, d) => s + d.occupancyPct, 0) / daily.length) * 10) / 10
      : 0;

    res.json({ range: { from, to }, avgOccupancy, daily });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
}

// GET /api/dashboard/:hotelId/booking-trends?from=&to=
async function bookingTrends(req, res) {
  try {
    const hotelId = new mongoose.Types.ObjectId(req.params.hotelId);
    const { from, to } = parseRange(req);

    const trends = await Booking.aggregate([
      { $match: { hotel: hotelId, createdAt: { $gte: from, $lte: to } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          totalBookings: { $sum: 1 },
          confirmed: { $sum: { $cond: [{ $eq: ['$status', 'confirmed'] }, 1, 0] } },
          cancelled: { $sum: { $cond: [{ $eq: ['$status', 'cancelled'] }, 1, 0] } },
          avgNights: { $avg: '$nights' },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    const byLeadTime = await Booking.aggregate([
      { $match: { hotel: hotelId } },
      {
        $project: {
          leadDays: { $divide: [{ $subtract: ['$checkIn', '$createdAt'] }, 1000 * 60 * 60 * 24] },
        },
      },
      {
        $bucket: {
          groupBy: '$leadDays',
          boundaries: [-1, 1, 3, 7, 14, 30, 90, 100000],
          default: 'other',
          output: { count: { $sum: 1 } },
        },
      },
    ]);

    res.json({ range: { from, to }, trends, bookingLeadTimeBuckets: byLeadTime });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
}

// GET /api/dashboard/:hotelId/cancellations?from=&to=
async function cancellationAnalysis(req, res) {
  try {
    const hotelId = new mongoose.Types.ObjectId(req.params.hotelId);
    const { from, to } = parseRange(req);

    const overall = await Booking.aggregate([
      { $match: { hotel: hotelId, createdAt: { $gte: from, $lte: to } } },
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          cancelled: { $sum: { $cond: [{ $eq: ['$status', 'cancelled'] }, 1, 0] } },
          lostRevenue: {
            $sum: { $cond: [{ $eq: ['$status', 'cancelled'] }, '$totalPrice', 0] },
          },
        },
      },
    ]);

    const byDay = await Booking.aggregate([
      { $match: { hotel: hotelId, status: 'cancelled', cancelledAt: { $gte: from, $lte: to } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$cancelledAt' } },
          cancellations: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    // How far in advance of check-in cancellations tend to happen
    const leadTimeAtCancellation = await Booking.aggregate([
      { $match: { hotel: hotelId, status: 'cancelled' } },
      {
        $project: {
          daysBeforeCheckIn: {
            $divide: [{ $subtract: ['$checkIn', '$cancelledAt'] }, 1000 * 60 * 60 * 24],
          },
        },
      },
      {
        $bucket: {
          groupBy: '$daysBeforeCheckIn',
          boundaries: [-100000, 0, 1, 3, 7, 14, 100000],
          default: 'other',
          output: { count: { $sum: 1 } },
        },
      },
    ]);

    const summary = overall[0] || { total: 0, cancelled: 0, lostRevenue: 0 };
    const cancellationRate = summary.total ? Math.round((summary.cancelled / summary.total) * 1000) / 10 : 0;

    res.json({
      range: { from, to },
      totalBookings: summary.total,
      totalCancellations: summary.cancelled,
      cancellationRate,
      lostRevenue: summary.lostRevenue,
      cancellationsByDay: byDay,
      leadTimeAtCancellation,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
}

module.exports = { revenueDashboard, occupancyDashboard, bookingTrends, cancellationAnalysis };
