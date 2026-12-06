// TV4
// Tạo một bản ghi khi khách thanh toán gồm: số tiền, cách trả (VNPay hay mock), mã giao dịch, thành công hay thất bại, hoàn tiền
const mongoose = require("mongoose");

const PAYMENT_METHODS = ["mock", "momo", "vnpay", "card"];
const PAYMENT_STATUSES = ["pending", "success", "failed", "refunded"];

const paymentSchema = new mongoose.Schema(
  {
    bookingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Booking",
      required: true,
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    amount: { type: Number, required: true, min: 0 },
    method: { type: String, enum: PAYMENT_METHODS, default: "mock" },
    status: { type: String, enum: PAYMENT_STATUSES, default: "pending" },
    transactionCode: { type: String, trim: true, index: true },
    gatewayTransactionNo: { type: String, trim: true, default: "" },
    bankCode: { type: String, trim: true, default: "" },
    responseCode: { type: String, trim: true, default: "" },
    note: { type: String, trim: true, default: "" },
    paidAt: { type: Date, default: null },
    refundedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

paymentSchema.statics.METHODS = PAYMENT_METHODS;
paymentSchema.statics.STATUSES = PAYMENT_STATUSES;

module.exports = mongoose.models.Payment || mongoose.model("Payment", paymentSchema);
