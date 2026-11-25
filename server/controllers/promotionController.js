const mongoose = require("mongoose");
const Promotion = require("../models/Promotion");
const { cleanupUnusedImage } = require("../utils/imageStorage");
const {
  sendSuccess,
  sendError,
  sendPaginated,
  parsePagination,
} = require("../utils/apiResponse");

// GET /api/promotions (Public - chỉ lấy khuyến mãi thật trong MongoDB đang bật và còn hiệu lực)
const getPublicPromotions = async (req, res) => {
  try {
    const now = new Date();
    const items = await Promotion.find({
      isActive: true,
      endDate: { $gte: now },
    }).sort({
      startDate: -1,
      createdAt: -1,
    });
    return sendSuccess(res, items, "Lấy danh sách khuyến mãi thành công");
  } catch {
    return sendError(res, "Không thể tải danh sách khuyến mãi từ máy chủ", 500);
  }
};

// GET /api/promotions/:id (Public - chỉ lấy khuyến mãi thật đang bật và còn hiệu lực)
const getPromotionById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return sendError(res, "Mã chương trình khuyến mãi không hợp lệ", 400);
    }

    const promo = await Promotion.findById(id);
    if (!promo || !promo.isActive || new Date(promo.endDate) < new Date()) {
      return sendError(res, "Không tìm thấy chương trình khuyến mãi", 404);
    }

    return sendSuccess(res, promo, "Lấy chi tiết khuyến mãi thành công");
  } catch {
    return sendError(res, "Lỗi khi tải chi tiết khuyến mãi", 500);
  }
};

// GET /api/promotions/admin (Admin - dùng với DataTable)
const getPromotionsAdmin = async (req, res) => {
  try {
    const { search = "", status = "" } = req.query;
    const { page, limit, skip } = parsePagination(req.query, {
      defaultLimit: 8,
    });

    const query = {};
    if (search && String(search).trim()) {
      const escaped = String(search)
        .trim()
        .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      query.$or = [
        { title: { $regex: escaped, $options: "i" } },
        { summary: { $regex: escaped, $options: "i" } },
        { tag: { $regex: escaped, $options: "i" } },
      ];
    }

    if (status === "active") query.isActive = true;
    if (status === "inactive") query.isActive = false;

    const [items, total] = await Promise.all([
      Promotion.find(query).sort({ createdAt: -1 }).skip(skip).limit(limit),
      Promotion.countDocuments(query),
    ]);

    return sendPaginated(
      res,
      items,
      { total, page, limit },
      "Lấy danh sách khuyến mãi quản trị thành công"
    );
  } catch {
    return sendError(res, "Không thể tải danh sách khuyến mãi", 500);
  }
};

// POST /api/promotions (Admin)
const createPromotion = async (req, res) => {
  try {
    const {
      title,
      summary,
      content,
      imageUrl,
      imagePublicId = "",
      tag = "Ưu đãi thành viên",
      startDate,
      endDate,
      isActive = true,
    } = req.body || {};

    if (!title || !String(title).trim()) {
      return sendError(res, "Vui lòng nhập tiêu đề khuyến mãi", 400);
    }
    if (!summary || !String(summary).trim()) {
      return sendError(res, "Vui lòng nhập mô tả tóm tắt", 400);
    }
    if (!content || !String(content).trim()) {
      return sendError(res, "Vui lòng nhập nội dung chi tiết", 400);
    }
    if (!imageUrl || !String(imageUrl).trim()) {
      return sendError(res, "Vui lòng nhập đường dẫn hình ảnh", 400);
    }
    if (!startDate || !endDate) {
      return sendError(
        res,
        "Vui lòng chọn thời gian bắt đầu và kết thúc",
        400
      );
    }

    const start = new Date(startDate);
    const end = new Date(endDate);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      return sendError(res, "Định dạng ngày tháng không hợp lệ", 400);
    }
    if (end < start) {
      return sendError(res, "Ngày kết thúc phải sau ngày bắt đầu", 400);
    }

    const promo = await Promotion.create({
      title: String(title).trim(),
      summary: String(summary).trim(),
      content: String(content).trim(),
      imageUrl: String(imageUrl).trim(),
      imagePublicId: String(imagePublicId || "").trim(),
      tag: String(tag || "Ưu đãi thành viên").trim(),
      startDate: start,
      endDate: end,
      isActive: Boolean(isActive),
    });

    return sendSuccess(res, promo, "Tạo chương trình khuyến mãi thành công", 201);
  } catch (error) {
    return sendError(res, error.message || "Không thể tạo khuyến mãi", 400);
  }
};

// PUT /api/promotions/:id (Admin)
const updatePromotion = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return sendError(res, "ID khuyến mãi không hợp lệ", 400);
    }

    const promo = await Promotion.findById(id);
    if (!promo) {
      return sendError(res, "Không tìm thấy chương trình khuyến mãi", 404);
    }

    const {
      title,
      summary,
      content,
      imageUrl,
      imagePublicId,
      tag,
      startDate,
      endDate,
      isActive,
    } = req.body || {};

    const previousPublicId = promo.imagePublicId || "";

    if (title !== undefined) {
      if (!String(title).trim()) {
        return sendError(res, "Tiêu đề không được để trống", 400);
      }
      promo.title = String(title).trim();
    }
    if (summary !== undefined) promo.summary = String(summary).trim();
    if (content !== undefined) promo.content = String(content).trim();
    if (imageUrl !== undefined) promo.imageUrl = String(imageUrl).trim();
    if (imagePublicId !== undefined) {
      promo.imagePublicId = String(imagePublicId || "").trim();
    }
    if (tag !== undefined) promo.tag = String(tag).trim();
    if (startDate !== undefined) promo.startDate = new Date(startDate);
    if (endDate !== undefined) promo.endDate = new Date(endDate);
    if (promo.endDate < promo.startDate) {
      return sendError(res, "Ngày kết thúc phải sau ngày bắt đầu", 400);
    }
    if (isActive !== undefined) promo.isActive = Boolean(isActive);

    await promo.save();

    if (previousPublicId && previousPublicId !== promo.imagePublicId) {
      await cleanupUnusedImage(previousPublicId);
    }

    return sendSuccess(res, promo, "Cập nhật khuyến mãi thành công");
  } catch (error) {
    return sendError(res, error.message || "Không thể cập nhật khuyến mãi", 400);
  }
};

// PATCH /api/promotions/:id/toggle (Admin)
const togglePromotionStatus = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return sendError(res, "ID khuyến mãi không hợp lệ", 400);
    }

    const promo = await Promotion.findById(id);
    if (!promo) {
      return sendError(res, "Không tìm thấy chương trình khuyến mãi", 404);
    }

    promo.isActive = !promo.isActive;
    await promo.save();

    return sendSuccess(
      res,
      promo,
      promo.isActive
        ? "Đã bật hiển thị chương trình khuyến mãi"
        : "Đã tạm ẩn chương trình khuyến mãi"
    );
  } catch {
    return sendError(res, "Không thể đổi trạng thái khuyến mãi", 500);
  }
};

// DELETE /api/promotions/:id (Admin)
const deletePromotion = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return sendError(res, "ID khuyến mãi không hợp lệ", 400);
    }

    const deleted = await Promotion.findByIdAndDelete(id);
    if (!deleted) {
      return sendError(res, "Không tìm thấy khuyến mãi cần xóa", 404);
    }

    if (deleted.imagePublicId) {
      await cleanupUnusedImage(deleted.imagePublicId);
    }

    return sendSuccess(res, deleted, "Đã xóa chương trình khuyến mãi");
  } catch {
    return sendError(res, "Không thể xóa chương trình khuyến mãi", 500);
  }
};

module.exports = {
  getPublicPromotions,
  getPromotionById,
  getPromotionsAdmin,
  createPromotion,
  updatePromotion,
  togglePromotionStatus,
  deletePromotion,
};
