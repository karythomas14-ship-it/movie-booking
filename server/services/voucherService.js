// TV4
// Kiểm tra mã giảm giá dùng được không, tính số tiền giảm, giữ hoặc trả lại lượt dùng
const Voucher = require("../models/Voucher");
const Booking = require("../models/Booking");
const { ServiceError } = require("../utils/serviceError");

const MIN_PAYABLE_AMOUNT = 10000;

const normalizeVoucherCode = (code) => String(code || "").trim().toUpperCase();

const calculateDiscount = (voucher, subtotal) => {
  let discount =
    voucher.discountType === "percent"
      ? Math.floor((subtotal * voucher.discountValue) / 100)
      : voucher.discountValue;
  if (voucher.discountType === "percent" && voucher.maxDiscount > 0) {
    discount = Math.min(discount, voucher.maxDiscount);
  }
  const ceiling = Math.max(0, subtotal - MIN_PAYABLE_AMOUNT);
  return Math.max(0, Math.min(discount, ceiling));
};

const describeVoucher = (voucher) => ({
  _id: String(voucher._id),
  code: voucher.code,
  description: voucher.description,
  discountType: voucher.discountType,
  discountValue: voucher.discountValue,
  maxDiscount: voucher.maxDiscount,
  minOrderAmount: voucher.minOrderAmount,
  startsAt: voucher.startsAt,
  expiresAt: voucher.expiresAt,
});

const findUsableVoucher = async ({ code, subtotal, userId, now = new Date() }) => {
  const voucher = await Voucher.findOne({ code: normalizeVoucherCode(code) });
  if (!voucher) throw new ServiceError(400, "Mã giảm giá không tồn tại");
  if (!voucher.isActive) throw new ServiceError(400, "Mã giảm giá đã ngừng áp dụng");
  if (voucher.startsAt && voucher.startsAt.getTime() > now.getTime()) {
    throw new ServiceError(400, "Mã giảm giá chưa đến thời gian sử dụng");
  }
  if (voucher.expiresAt && voucher.expiresAt.getTime() <= now.getTime()) {
    throw new ServiceError(400, "Mã giảm giá đã hết hạn");
  }
  if (voucher.usageLimit > 0 && voucher.usedCount >= voucher.usageLimit) {
    throw new ServiceError(400, "Mã giảm giá đã hết lượt sử dụng");
  }
  if (voucher.minOrderAmount > 0 && subtotal < voucher.minOrderAmount) {
    throw new ServiceError(
      400,
      `Đơn hàng tối thiểu ${voucher.minOrderAmount.toLocaleString("vi-VN")}đ để áp dụng mã này`
    );
  }
  if (voucher.perUserLimit > 0 && userId) {
    const used = await Booking.countDocuments({
      userId,
      voucherCode: voucher.code,
      status: { $in: ["pending_payment", "confirmed"] },
    });
    if (used >= voucher.perUserLimit) {
      throw new ServiceError(400, "Bạn đã dùng hết số lần cho phép của mã giảm giá này");
    }
  }
  return voucher;
};

const reserveVoucher = async (voucher) => {
  const reserved = await Voucher.findOneAndUpdate(
    {
      _id: voucher._id,
      isActive: true,
      $or: [{ usageLimit: 0 }, { $expr: { $lt: ["$usedCount", "$usageLimit"] } }],
    },
    { $inc: { usedCount: 1 } },
    { new: true }
  );
  if (!reserved) throw new ServiceError(409, "Mã giảm giá vừa hết lượt sử dụng");
  return reserved;
};

const releaseVoucherByCode = async (code) => {
  const normalized = normalizeVoucherCode(code);
  if (!normalized) return;
  await Voucher.updateOne({ code: normalized, usedCount: { $gt: 0 } }, { $inc: { usedCount: -1 } });
};

const listAvailableVouchers = async ({ userId, now = new Date() }) => {
  const vouchers = await Voucher.find({
    isActive: true,
    $and: [
      { $or: [{ startsAt: null }, { startsAt: { $lte: now } }] },
      { $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }] },
      { $or: [{ usageLimit: 0 }, { $expr: { $lt: ["$usedCount", "$usageLimit"] } }] },
    ],
  }).sort({ createdAt: -1 });

  const limited = vouchers.filter((voucher) => voucher.perUserLimit > 0);
  const usage = new Map();
  if (userId && limited.length > 0) {
    const rows = await Booking.aggregate([
      {
        $match: {
          userId,
          voucherCode: { $in: limited.map((voucher) => voucher.code) },
          status: { $in: ["pending_payment", "confirmed"] },
        },
      },
      { $group: { _id: "$voucherCode", count: { $sum: 1 } } },
    ]);
    rows.forEach((row) => usage.set(row._id, row.count));
  }

  return vouchers
    .filter((voucher) => voucher.perUserLimit === 0 || (usage.get(voucher.code) || 0) < voucher.perUserLimit)
    .map(describeVoucher);
};

module.exports = {
  MIN_PAYABLE_AMOUNT,
  normalizeVoucherCode,
  calculateDiscount,
  describeVoucher,
  findUsableVoucher,
  reserveVoucher,
  releaseVoucherByCode,
  listAvailableVouchers,
};
