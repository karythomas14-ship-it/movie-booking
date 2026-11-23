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

    // ===== [NHÓM TRƯỞNG] 4 trường dùng chung - KHÔNG ai tự sửa/đổi tên =====
    // TV4 ghi: combo bắp nước đã chọn (mỗi phần tử là 1 loại combo)
    combos: {
      type: [
        {
          _id: false,
          comboId: { type: mongoose.Schema.Types.ObjectId }, // tham chiếu combo của TV4 (nếu có)
          name: { type: String, required: true, trim: true },
          price: { type: Number, required: true, min: 0 }, // đơn giá lúc đặt
          quantity: { type: Number, required: true, min: 1 },
        },
      ],
      default: [],
    },
    // TV4 ghi: mã giảm giá đã áp dụng (rỗng = không dùng)
    voucherCode: { type: String, default: "", trim: true, uppercase: true },
    // TV4 ghi: số tiền được giảm (VNĐ). totalAmount = tiền ghế + combo - discountAmount
    discountAmount: { type: Number, default: 0, min: 0 },
    // TV4 ghi khi thanh toán thành công (qua addPoints); TV1 hiển thị ở hồ sơ
    pointsEarned: { type: Number, default: 0, min: 0 },
    // ======================================================================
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

