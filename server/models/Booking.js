// TV4
// Lưu 1 đơn đặt vé: ai đặt, suất nào, ghế nào, bao nhiêu tiền, trạng thái, hạn thanh toán
const mongoose = require("mongoose");
// Trạng thái đặt vé
const BOOKING_STATUSES = ["pending_payment", "confirmed", "cancelled", "expired"];
// Đơn đặt vé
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
    combos: {
      type: [
        {
          _id: false,
          comboId: { type: mongoose.Schema.Types.ObjectId },
          name: { type: String, required: true, trim: true },
          price: { type: Number, required: true, min: 0 },
          quantity: { type: Number, required: true, min: 1 },
        },
      ],
      default: [],
    },
    voucherCode: { type: String, default: "", trim: true, uppercase: true },
    discountAmount: { type: Number, default: 0, min: 0 },
    pointsEarned: { type: Number, default: 0, min: 0 }
    ,
    status: {
      type: String,
      enum: BOOKING_STATUSES,
      default: "pending_payment",
    },
    expiresAt: { type: Date, required: true },
    checkedInAt: { type: Date, default: null },
    checkedInBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    cancelReason: { type: String, default: "", trim: true, maxlength: 300 },
    cancelledAt: { type: Date, default: null },
    refundedAmount: { type: Number, default: 0, min: 0 },
    refundedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

bookingSchema.index({ userId: 1, createdAt: -1 });
bookingSchema.index({ showtimeId: 1 });
bookingSchema.index({ status: 1, expiresAt: 1 });
bookingSchema.index({ status: 1, createdAt: -1 });

bookingSchema.statics.STATUSES = BOOKING_STATUSES;

module.exports = mongoose.models.Booking || mongoose.model("Booking", bookingSchema);
