// TV4
// Tính tiền đơn: tiền ghế cộng combo trừ giảm giá áp dụng cho cả báo giá và tạo đơn
const mongoose = require("mongoose");
const Combo = require("../models/Combo");
const { ServiceError } = require("../utils/serviceError");
const {
  normalizeVoucherCode,
  calculateDiscount,
  describeVoucher,
  findUsableVoucher,
} = require("./voucherService");

const MAX_QUANTITY_PER_COMBO = 10;
const MAX_TOTAL_COMBO_ITEMS = 20;

const normalizeComboItems = (items) => {
  if (items === undefined || items === null) return [];
  if (!Array.isArray(items)) throw new ServiceError(400, "Danh sách combo không hợp lệ");

  const merged = new Map();
  items.forEach((item) => {
    const comboId = String(item?.comboId || "");
    const quantity = Number(item?.quantity);
    if (!mongoose.isValidObjectId(comboId)) {
      throw new ServiceError(400, "comboId không hợp lệ");
    }
    if (!Number.isInteger(quantity) || quantity < 0) {
      throw new ServiceError(400, "Số lượng combo không hợp lệ");
    }
    if (quantity === 0) return;
    merged.set(comboId, (merged.get(comboId) || 0) + quantity);
  });

  const normalized = [...merged].map(([comboId, quantity]) => ({ comboId, quantity }));
  if (normalized.some((item) => item.quantity > MAX_QUANTITY_PER_COMBO)) {
    throw new ServiceError(400, `Mỗi loại combo tối đa ${MAX_QUANTITY_PER_COMBO} phần`);
  }
  const totalItems = normalized.reduce((sum, item) => sum + item.quantity, 0);
  if (totalItems > MAX_TOTAL_COMBO_ITEMS) {
    throw new ServiceError(400, `Tối đa ${MAX_TOTAL_COMBO_ITEMS} phần combo mỗi đơn`);
  }
  return normalized;
};

const resolveComboLines = async (items) => {
  const normalized = normalizeComboItems(items);
  if (normalized.length === 0) return { lines: [], total: 0 };

  const combos = await Combo.find({
    _id: { $in: normalized.map((item) => item.comboId) },
    isActive: true,
  });
  const byId = new Map(combos.map((combo) => [String(combo._id), combo]));

  const lines = normalized.map(({ comboId, quantity }) => {
    const combo = byId.get(comboId);
    if (!combo) {
      throw new ServiceError(400, "Có combo không tồn tại hoặc đã ngừng bán");
    }
    return { comboId: combo._id, name: combo.name, price: combo.price, quantity };
  });
  const total = lines.reduce((sum, line) => sum + line.price * line.quantity, 0);
  return { lines, total };
};

const quoteOrder = async ({ userId, seatTotal, combos, voucherCode, now = new Date() }) => {
  const { lines, total: comboTotal } = await resolveComboLines(combos);
  const subtotal = seatTotal + comboTotal;

  let voucher = null;
  let discountAmount = 0;
  const code = normalizeVoucherCode(voucherCode);
  if (code) {
    voucher = await findUsableVoucher({ code, subtotal, userId, now });
    discountAmount = calculateDiscount(voucher, subtotal);
  }

  return {
    seatTotal,
    comboLines: lines,
    comboTotal,
    subtotal,
    voucher,
    discountAmount,
    totalAmount: subtotal - discountAmount,
  };
};

const serializeQuote = (quote) => ({
  seatTotal: quote.seatTotal,
  comboTotal: quote.comboTotal,
  subtotal: quote.subtotal,
  discountAmount: quote.discountAmount,
  totalAmount: quote.totalAmount,
  combos: quote.comboLines.map((line) => ({
    comboId: String(line.comboId),
    name: line.name,
    price: line.price,
    quantity: line.quantity,
  })),
  voucher: quote.voucher ? describeVoucher(quote.voucher) : null,
});

module.exports = {
  MAX_QUANTITY_PER_COMBO,
  MAX_TOTAL_COMBO_ITEMS,
  quoteOrder,
  serializeQuote,
};
