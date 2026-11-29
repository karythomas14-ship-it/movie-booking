const mongoose = require("mongoose");
const Banner = require("../models/Banner");
const { cleanupUnusedImage } = require("../utils/imageStorage");
const {
  sendSuccess,
  sendError,
  sendPaginated,
  parsePagination,
} = require("../utils/apiResponse");

// GET /api/banners (Public - chỉ lấy banner thật trong MongoDB đang bật cho Trang chủ)
const getActiveBanners = async (req, res) => {
  try {
    const banners = await Banner.find({ isActive: true }).sort({
      order: 1,
      createdAt: -1,
    });
    return sendSuccess(res, banners, "Lấy danh sách banner thành công");
  } catch {
    return sendError(res, "Không thể tải danh sách banner từ máy chủ", 500);
  }
};

// GET /api/banners/admin (Admin - có tìm kiếm, lọc trạng thái, phân trang cho DataTable)
const getBannersAdmin = async (req, res) => {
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
        { subtitle: { $regex: escaped, $options: "i" } },
        { badge: { $regex: escaped, $options: "i" } },
      ];
    }

    if (status === "active") query.isActive = true;
    if (status === "inactive") query.isActive = false;

    const [items, total] = await Promise.all([
      Banner.find(query).sort({ order: 1, createdAt: -1 }).skip(skip).limit(limit),
      Banner.countDocuments(query),
    ]);

    return sendPaginated(
      res,
      items,
      { total, page, limit },
      "Lấy danh sách banner quản trị thành công"
    );
  } catch (error) {
    return sendError(res, "Không thể tải danh sách banner", 500);
  }
};

// POST /api/banners (Admin)
const createBanner = async (req, res) => {
  try {
    const {
      title,
      subtitle = "",
      badge = "★ SUẤT CHIẾU ĐẶC BIỆT",
      imageUrl,
      imagePublicId = "",
      linkUrl = "/movies",
      ctaText = "Đặt vé ngay",
      order = 1,
      isActive = true,
    } = req.body || {};

    if (!title || !String(title).trim()) {
      return sendError(res, "Vui lòng nhập tiêu đề banner", 400);
    }
    if (!imageUrl || !String(imageUrl).trim()) {
      return sendError(res, "Vui lòng chọn hoặc nhập hình ảnh banner", 400);
    }

    const banner = await Banner.create({
      title: String(title).trim(),
      subtitle: String(subtitle || "").trim(),
      badge: String(badge || "★ SUẤT CHIẾU ĐẶC BIỆT").trim(),
      imageUrl: String(imageUrl).trim(),
      imagePublicId: String(imagePublicId || "").trim(),
      linkUrl: String(linkUrl || "/movies").trim(),
      ctaText: String(ctaText || "Đặt vé ngay").trim(),
      order: Math.max(0, parseInt(order, 10) || 1),
      isActive: Boolean(isActive),
    });

    return sendSuccess(res, banner, "Thêm banner mới thành công", 201);
  } catch (error) {
    return sendError(
      res,
      error.message || "Dữ liệu banner không hợp lệ",
      400
    );
  }
};

// PUT /api/banners/:id (Admin)
const updateBanner = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return sendError(res, "ID banner không hợp lệ", 400);
    }

    const banner = await Banner.findById(id);
    if (!banner) {
      return sendError(res, "Không tìm thấy banner", 404);
    }

    const {
      title,
      subtitle,
      badge,
      imageUrl,
      imagePublicId,
      linkUrl,
      ctaText,
      order,
      isActive,
    } = req.body || {};

    const previousPublicId = banner.imagePublicId || "";

    if (title !== undefined) {
      if (!String(title).trim()) {
        return sendError(res, "Tiêu đề banner không được để trống", 400);
      }
      banner.title = String(title).trim();
    }
    if (subtitle !== undefined) banner.subtitle = String(subtitle).trim();
    if (badge !== undefined) banner.badge = String(badge).trim();
    if (imageUrl !== undefined) {
      if (!String(imageUrl).trim()) {
        return sendError(res, "Đường dẫn hình ảnh không được để trống", 400);
      }
      banner.imageUrl = String(imageUrl).trim();
    }
    if (imagePublicId !== undefined) {
      banner.imagePublicId = String(imagePublicId || "").trim();
    }
    if (linkUrl !== undefined) banner.linkUrl = String(linkUrl).trim();
    if (ctaText !== undefined) banner.ctaText = String(ctaText).trim();
    if (order !== undefined) {
      banner.order = Math.max(0, parseInt(order, 10) || 0);
    }
    if (isActive !== undefined) banner.isActive = Boolean(isActive);

    await banner.save();

    // Chỉ dọn ảnh cũ sau khi đã lưu thành công và ảnh mới khác ảnh cũ
    if (
      previousPublicId &&
      previousPublicId !== banner.imagePublicId
    ) {
      await cleanupUnusedImage(previousPublicId);
    }

    return sendSuccess(res, banner, "Cập nhật banner thành công");
  } catch (error) {
    return sendError(res, error.message || "Không thể cập nhật banner", 400);
  }
};

// PATCH /api/banners/:id/toggle (Admin - Bật/tắt hiển thị)
const toggleBannerStatus = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return sendError(res, "ID banner không hợp lệ", 400);
    }

    const banner = await Banner.findById(id);
    if (!banner) {
      return sendError(res, "Không tìm thấy banner", 404);
    }

    banner.isActive = !banner.isActive;
    await banner.save();

    return sendSuccess(
      res,
      banner,
      banner.isActive ? "Đã bật hiển thị banner" : "Đã ẩn banner"
    );
  } catch (error) {
    return sendError(res, "Không thể đổi trạng thái banner", 500);
  }
};

// DELETE /api/banners/:id (Admin)
const deleteBanner = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return sendError(res, "ID banner không hợp lệ", 400);
    }

    const deleted = await Banner.findByIdAndDelete(id);
    if (!deleted) {
      return sendError(res, "Không tìm thấy banner cần xóa", 404);
    }

    if (deleted.imagePublicId) {
      await cleanupUnusedImage(deleted.imagePublicId);
    }

    return sendSuccess(res, deleted, "Đã xóa banner thành công");
  } catch (error) {
    return sendError(res, "Không thể xóa banner", 500);
  }
};

module.exports = {
  getActiveBanners,
  getBannersAdmin,
  createBanner,
  updateBanner,
  toggleBannerStatus,
  deleteBanner,
};
