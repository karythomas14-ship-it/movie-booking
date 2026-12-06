// TV4
// Thêm, sửa, xóa, liệt kê voucher; danh sách mã dùng được cho khách
const mongoose = require("mongoose");
const Voucher = require("../models/Voucher");
const { listAvailableVouchers, normalizeVoucherCode } = require("../services/voucherService");
const { sendSuccess, sendError, sendPaginated, parsePagination } = require("../utils/apiResponse");

const escapeRegex = (text) => String(text).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const toDateOrNull = (value) => {
  if (value === null || value === "" || value === undefined) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

const pickFields = (body = {}) => {
  const fields = {};
  if (body.code !== undefined) fields.code = normalizeVoucherCode(body.code);
  if (body.description !== undefined) fields.description = body.description;
  if (body.discountType !== undefined) fields.discountType = body.discountType;
  if (body.discountValue !== undefined) fields.discountValue = Number(body.discountValue);
  if (body.maxDiscount !== undefined) fields.maxDiscount = Number(body.maxDiscount) || 0;
  if (body.minOrderAmount !== undefined) fields.minOrderAmount = Number(body.minOrderAmount) || 0;
  if (body.startsAt !== undefined) fields.startsAt = toDateOrNull(body.startsAt);
  if (body.expiresAt !== undefined) fields.expiresAt = toDateOrNull(body.expiresAt);
  if (body.usageLimit !== undefined) fields.usageLimit = Number(body.usageLimit) || 0;
  if (body.perUserLimit !== undefined) fields.perUserLimit = Number(body.perUserLimit) || 0;
  if (body.isActive !== undefined) fields.isActive = body.isActive === true || body.isActive === "true";
  return fields;
};

const listVouchers = async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const filter = {};
  const search = String(req.query.search || "").trim();
  if (search) {
    const regex = new RegExp(escapeRegex(search), "i");
    filter.$or = [{ code: regex }, { description: regex }];
  }

  const now = new Date();
  if (req.query.status === "active") {
    filter.isActive = true;
    filter.$and = [{ $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }] }];
  }
  if (req.query.status === "inactive") filter.isActive = false;
  if (req.query.status === "expired") filter.expiresAt = { $ne: null, $lte: now };

  const [items, total] = await Promise.all([
    Voucher.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Voucher.countDocuments(filter),
  ]);
  return sendPaginated(res, items, { total, page, limit }, "Lấy danh sách mã giảm giá thành công");
};

const listAvailable = async (req, res) => {
  const userId = req.user?._id || req.user?.id;
  const vouchers = await listAvailableVouchers({
    userId: userId ? new mongoose.Types.ObjectId(String(userId)) : null,
  });
  return sendSuccess(res, vouchers, "Lấy danh sách mã giảm giá khả dụng thành công");
};

const createVoucher = async (req, res) => {
  const voucher = await Voucher.create(pickFields(req.body));
  return sendSuccess(res, voucher, "Thêm mã giảm giá thành công", 201);
};

const updateVoucher = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return sendError(res, "ID mã giảm giá không hợp lệ", 400);
  }

  const voucher = await Voucher.findById(req.params.id);
  if (!voucher) return sendError(res, "Không tìm thấy mã giảm giá", 404);

  const fields = pickFields(req.body);
  if (fields.code && fields.code !== voucher.code && voucher.usedCount > 0) {
    return sendError(res, "Mã đã được sử dụng nên không thể đổi tên mã", 409);
  }
  voucher.set(fields);
  await voucher.save();
  return sendSuccess(res, voucher, "Cập nhật mã giảm giá thành công");
};

const deleteVoucher = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return sendError(res, "ID mã giảm giá không hợp lệ", 400);
  }

  const voucher = await Voucher.findById(req.params.id);
  if (!voucher) return sendError(res, "Không tìm thấy mã giảm giá", 404);
  if (voucher.usedCount > 0) {
    return sendError(res, "Mã đã được sử dụng, hãy tắt mã thay vì xóa", 409);
  }

  await voucher.deleteOne();
  return sendSuccess(res, null, "Đã xóa mã giảm giá");
};

module.exports = { listVouchers, listAvailable, createVoucher, updateVoucher, deleteVoucher };
