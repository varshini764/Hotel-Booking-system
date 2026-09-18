const mongoose = require('mongoose');

const bookingSchema = new mongoose.Schema(
  {
    room: { type: mongoose.Schema.Types.ObjectId, ref: 'Room', required: true, index: true },
    hotel: { type: mongoose.Schema.Types.ObjectId, ref: 'Hotel', required: true, index: true },
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    checkIn: { type: Date, required: true }, // stored at UTC midnight
    checkOut: { type: Date, required: true }, // stored at UTC midnight, exclusive
    nights: { type: Number, required: true },
    basePrice: { type: Number, required: true }, // per-night base price at time of booking
    pricePerNight: { type: Number, required: true }, // per-night price AFTER dynamic pricing
    totalPrice: { type: Number, required: true },
    status: {
      type: String,
      enum: ['confirmed', 'cancelled', 'completed'],
      default: 'confirmed',
      index: true,
    },
    cancelledAt: { type: Date, default: null },
  },
  { timestamps: true }
);

bookingSchema.index({ room: 1, status: 1, checkIn: 1, checkOut: 1 });

module.exports = mongoose.model('Booking', bookingSchema);
