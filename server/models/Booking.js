const mongoose = require("mongoose");

const BOOKING_STATUSES = ["pending_payment", "confirmed", "cancelled", "expired"];

const bookingSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Người đặt là bắt buộc"],
    },
    showtimeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Showtime",
      required: [true, "Suất chiếu là bắt buộc"],
    },
    seats: {
      type: [String],
      validate: {
        validator: (value) => Array.isArray(value) && value.length > 0,
        message: "Đơn đặt vé phải có ít nhất 1 ghế",
      },
    },
    totalAmount: { type: Number, required: true, min: 0 },
    status: {
      type: String,
      enum: BOOKING_STATUSES,
      default: "pending_payment",
    },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true }
);

bookingSchema.index({ userId: 1, createdAt: -1 });
bookingSchema.index({ showtimeId: 1 });
bookingSchema.index({ status: 1, expiresAt: 1 });

bookingSchema.statics.STATUSES = BOOKING_STATUSES;

module.exports = mongoose.models.Booking || mongoose.model("Booking", bookingSchema);
