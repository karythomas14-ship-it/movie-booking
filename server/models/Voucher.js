// TV4
// Model Voucher :giảm theo % hay số tiền, hạn dùng, số lượt, đơn tối thiểu
const mongoose = require("mongoose");

const DISCOUNT_TYPES = ["percent", "fixed"];

const voucherSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: [true, "Mã giảm giá là bắt buộc"],
      unique: true,
      trim: true,
      uppercase: true,
      match: [/^[A-Z0-9_-]{3,30}$/, "Mã chỉ gồm chữ, số, gạch ngang/gạch dưới (3-30 ký tự)"],
    },
    description: { type: String, trim: true, default: "", maxlength: 300 },
    discountType: {
      type: String,
      enum: { values: DISCOUNT_TYPES, message: "Loại giảm giá không hợp lệ" },
      required: true,
      default: "percent",
    },
    discountValue: {
      type: Number,
      required: [true, "Giá trị giảm là bắt buộc"],
      min: [1, "Giá trị giảm phải lớn hơn 0"],
    },
    maxDiscount: { type: Number, default: 0, min: 0 },
    minOrderAmount: { type: Number, default: 0, min: 0 },
    startsAt: { type: Date, default: null },
    expiresAt: { type: Date, default: null },
    usageLimit: { type: Number, default: 0, min: 0 },
    usedCount: { type: Number, default: 0, min: 0 },
    perUserLimit: { type: Number, default: 1, min: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

voucherSchema.pre("validate", function () {
  if (this.discountType === "percent" && this.discountValue > 100) {
    this.invalidate("discountValue", "Giảm theo phần trăm không được vượt quá 100%");
  }
  if (this.startsAt && this.expiresAt && this.expiresAt <= this.startsAt) {
    this.invalidate("expiresAt", "Hạn dùng phải sau ngày bắt đầu");
  }
});

voucherSchema.statics.DISCOUNT_TYPES = DISCOUNT_TYPES;

module.exports = mongoose.models.Voucher || mongoose.model("Voucher", voucherSchema);
