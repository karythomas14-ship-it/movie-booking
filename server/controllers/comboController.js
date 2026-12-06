// TV4
// Thêm, sửa, xóa, liệt kê combo
const mongoose = require("mongoose");
const Combo = require("../models/Combo");
const { sendSuccess, sendError, sendPaginated, parsePagination } = require("../utils/apiResponse");

const escapeRegex = (text) => String(text).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const pickFields = (body = {}) => {
  const fields = {};
  if (body.name !== undefined) fields.name = body.name;
  if (body.description !== undefined) fields.description = body.description;
  if (body.price !== undefined) fields.price = Number(body.price);
  if (body.category !== undefined) fields.category = body.category;
  if (body.imageUrl !== undefined) fields.imageUrl = body.imageUrl;
  if (body.sortOrder !== undefined) fields.sortOrder = Number(body.sortOrder) || 0;
  if (body.isActive !== undefined) fields.isActive = body.isActive === true || body.isActive === "true";
  return fields;
};

const listActiveCombos = async (req, res) => {
  const combos = await Combo.find({ isActive: true }).sort({ sortOrder: 1, createdAt: 1 });
  return sendSuccess(res, combos, "Lấy danh sách combo thành công");
};

const listCombos = async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const filter = {};
  const search = String(req.query.search || "").trim();
  if (search) filter.name = new RegExp(escapeRegex(search), "i");
  if (req.query.status === "active") filter.isActive = true;
  if (req.query.status === "inactive") filter.isActive = false;
  if (req.query.category && Combo.CATEGORIES.includes(req.query.category)) {
    filter.category = req.query.category;
  }

  const [items, total] = await Promise.all([
    Combo.find(filter).sort({ sortOrder: 1, createdAt: -1 }).skip(skip).limit(limit),
    Combo.countDocuments(filter),
  ]);
  return sendPaginated(res, items, { total, page, limit }, "Lấy danh sách combo thành công");
};

const createCombo = async (req, res) => {
  const combo = await Combo.create(pickFields(req.body));
  return sendSuccess(res, combo, "Thêm combo thành công", 201);
};

const updateCombo = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return sendError(res, "ID combo không hợp lệ", 400);

  const combo = await Combo.findById(req.params.id);
  if (!combo) return sendError(res, "Không tìm thấy combo", 404);

  combo.set(pickFields(req.body));
  await combo.save();
  return sendSuccess(res, combo, "Cập nhật combo thành công");
};

const deleteCombo = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return sendError(res, "ID combo không hợp lệ", 400);

  const combo = await Combo.findByIdAndDelete(req.params.id);
  if (!combo) return sendError(res, "Không tìm thấy combo", 404);
  return sendSuccess(res, null, "Đã xóa combo");
};

module.exports = { listActiveCombos, listCombos, createCombo, updateCombo, deleteCombo };
