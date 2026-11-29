// =====================================================
// TV3 - Controller Bảng giá vé (PriceRule)
// =====================================================

const mongoose = require("mongoose");
const PriceRule = require("../models/PriceRule");
const Room = require("../models/Room");
const { sendSuccess, sendError, sendPaginated, parsePagination } = require("../utils/apiResponse");
const { resolvePrices, loadActiveRules } = require("../services/pricingService");
const { TIME_REGEX } = PriceRule;

const isValidId = (id) => mongoose.isValidObjectId(id);

const handleError = (res, error) => {
  if (error.name === "ValidationError") {
    const errors = Object.values(error.errors).map((e) => e.message);
    return sendError(res, errors[0] || "Dữ liệu không hợp lệ", 400, errors);
  }
  console.error("[pricingController]", error);
  return sendError(res, "Lỗi máy chủ", 500);
};

const cinemaPopulate = () =>
  mongoose.models.Cinema ? [{ path: "cinemaId", select: "name city" }] : [];

// Đổi cinemaId đã populate thành `cinema`, giữ cinemaId là chuỗi id (hoặc null)
const serializeRule = (rule) => {
  const obj = rule.toObject ? rule.toObject() : rule;
  const populated = obj.cinemaId && !mongoose.isObjectIdOrHexString(obj.cinemaId);
  return {
    ...obj,
    cinemaId: obj.cinemaId ? String(populated ? obj.cinemaId._id : obj.cinemaId) : null,
    cinema: populated ? obj.cinemaId : null,
  };
};

const isBlank = (value) => value === undefined || value === null || value === "";

// Đọc + kiểm tra body. partial = true (khi sửa): chỉ kiểm tra những trường có gửi lên.
// Trả về { data } hoặc { error }
const readRuleBody = (body = {}, { partial = false } = {}) => {
  const data = {};

  if (!partial || body.name !== undefined) {
    const name = String(body.name || "").trim();
    if (!name) return { error: "Tên bảng giá là bắt buộc" };
    if (name.length > 100) return { error: "Tên bảng giá tối đa 100 ký tự" };
    data.name = name;
  }

  if (body.cinemaId !== undefined) {
    if (isBlank(body.cinemaId)) data.cinemaId = null;
    else if (!isValidId(body.cinemaId)) return { error: "cinemaId không hợp lệ" };
    else data.cinemaId = body.cinemaId;
  }

  if (body.roomType !== undefined) data.roomType = String(body.roomType || "").trim();

  if (body.daysOfWeek !== undefined) {
    if (!Array.isArray(body.daysOfWeek)) return { error: "daysOfWeek phải là mảng" };
    const days = [...new Set(body.daysOfWeek.map(Number))];
    if (days.some((d) => !Number.isInteger(d) || d < 0 || d > 6)) {
      return { error: "daysOfWeek chỉ nhận số từ 0 (CN) đến 6 (T7)" };
    }
    data.daysOfWeek = days.sort((a, b) => a - b);
  }

  for (const key of ["timeFrom", "timeTo"]) {
    if (body[key] !== undefined) {
      if (!TIME_REGEX.test(String(body[key]))) return { error: `${key} phải có dạng HH:mm` };
      data[key] = String(body[key]);
    }
  }
  if (data.timeFrom === "24:00") return { error: "Giờ bắt đầu khung giá không được là 24:00" };

  if (!partial || body.standardPrice !== undefined) {
    const standard = Number(body.standardPrice);
    if (!Number.isFinite(standard) || standard < 1000) return { error: "Giá ghế thường phải từ 1.000đ" };
    data.standardPrice = standard;
  }
  for (const [key, label] of [["vipPrice", "VIP"], ["couplePrice", "đôi"]]) {
    if (body[key] !== undefined) {
      const value = isBlank(body[key]) ? 0 : Number(body[key]);
      if (!Number.isFinite(value) || value < 0) return { error: `Giá ghế ${label} không hợp lệ` };
      data[key] = value;
    }
  }

  if (body.priority !== undefined) {
    const priority = Number(body.priority);
    if (!Number.isInteger(priority) || priority < -1000 || priority > 1000) {
      return { error: "Độ ưu tiên phải là số nguyên từ -1000 đến 1000" };
    }
    data.priority = priority;
  }

  if (body.status !== undefined) {
    if (!["active", "inactive"].includes(body.status)) return { error: "status phải là active hoặc inactive" };
    data.status = body.status;
  }

  return { data };
};

// ---------- GET /api/pricing (Admin) ----------
// Query: page, limit, q (tìm theo tên), status=active|inactive, cinemaId
const getPriceRules = async (req, res) => {
  try {
    const { q, status, cinemaId } = req.query;
    const filter = {};

    if (q && String(q).trim()) {
      const escaped = String(q).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      filter.name = { $regex: escaped, $options: "i" };
    }
    if (status && status !== "all") {
      if (!["active", "inactive"].includes(status)) return sendError(res, "status không hợp lệ", 400);
      filter.status = status;
    }
    if (cinemaId) {
      if (!isValidId(cinemaId)) return sendError(res, "cinemaId không hợp lệ", 400);
      filter.cinemaId = cinemaId;
    }

    const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 10 });
    const [rules, total] = await Promise.all([
      PriceRule.find(filter)
        .populate(cinemaPopulate())
        .sort({ priority: -1, createdAt: -1 })
        .skip(skip)
        .limit(limit),
      PriceRule.countDocuments(filter),
    ]);

    return sendPaginated(res, rules.map(serializeRule), { total, page, limit }, "Lấy bảng giá thành công");
  } catch (error) {
    return handleError(res, error);
  }
};

// ---------- POST /api/pricing (Admin) ----------
const createPriceRule = async (req, res) => {
  try {
    const { data, error } = readRuleBody(req.body, { partial: false });
    if (error) return sendError(res, error, 400);

    const rule = await PriceRule.create(data);
    return sendSuccess(res, serializeRule(rule), "Đã thêm bảng giá", 201);
  } catch (error) {
    return handleError(res, error);
  }
};

// ---------- PUT /api/pricing/:id (Admin) ----------
const updatePriceRule = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) return sendError(res, "ID bảng giá không hợp lệ", 400);

    const rule = await PriceRule.findById(req.params.id);
    if (!rule) return sendError(res, "Không tìm thấy bảng giá", 404);

    const { data, error } = readRuleBody(req.body, { partial: true });
    if (error) return sendError(res, error, 400);

    rule.set(data);
    await rule.save();
    return sendSuccess(res, serializeRule(rule), "Đã cập nhật bảng giá");
  } catch (error) {
    return handleError(res, error);
  }
};

// ---------- DELETE /api/pricing/:id (Admin) ----------
// Xóa hẳn được vì giá đã được sao chép vào từng suất chiếu lúc tạo (không ảnh hưởng suất đã tạo).
const deletePriceRule = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) return sendError(res, "ID bảng giá không hợp lệ", 400);

    const rule = await PriceRule.findByIdAndDelete(req.params.id);
    if (!rule) return sendError(res, "Không tìm thấy bảng giá", 404);

    return sendSuccess(res, { _id: String(rule._id) }, "Đã xóa bảng giá");
  } catch (error) {
    return handleError(res, error);
  }
};

// ---------- GET /api/pricing/quote (Admin) ----------
// Hỏi "suất chiếu này giá bao nhiêu?" để form tạo suất chiếu hiện giá gợi ý.
// Query: roomId, startTime (ISO)
const quotePrice = async (req, res) => {
  try {
    const { roomId, startTime } = req.query;
    if (!isValidId(roomId)) return sendError(res, "roomId không hợp lệ", 400);

    const start = new Date(startTime);
    if (Number.isNaN(start.getTime())) return sendError(res, "startTime không hợp lệ", 400);

    const room = await Room.findById(roomId).select("cinemaId roomType");
    if (!room) return sendError(res, "Không tìm thấy phòng chiếu", 404);

    const rules = await loadActiveRules(room.cinemaId);
    const result = resolvePrices(rules, {
      cinemaId: room.cinemaId,
      roomType: room.roomType,
      startTime: start,
    });
    return sendSuccess(res, result, "Giá theo bảng giá");
  } catch (error) {
    return handleError(res, error);
  }
};

module.exports = {
  getPriceRules,
  createPriceRule,
  updatePriceRule,
  deletePriceRule,
  quotePrice,
};