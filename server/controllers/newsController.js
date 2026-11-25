const mongoose = require("mongoose");
const News = require("../models/News");
const { cleanupUnusedImage } = require("../utils/imageStorage");
const {
  sendSuccess,
  sendError,
  sendPaginated,
  parsePagination,
} = require("../utils/apiResponse");

// GET /api/news (Public - chỉ lấy danh sách bài viết thật trong MongoDB đã xuất bản)
const getPublishedNews = async (req, res) => {
  try {
    const { category = "", search = "" } = req.query;
    const query = { status: "published" };

    if (category && String(category).trim()) {
      query.category = String(category).trim();
    }
    if (search && String(search).trim()) {
      const escaped = String(search)
        .trim()
        .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      query.$or = [
        { title: { $regex: escaped, $options: "i" } },
        { summary: { $regex: escaped, $options: "i" } },
      ];
    }

    const items = await News.find(query).sort({
      publishedAt: -1,
      createdAt: -1,
    });

    return sendSuccess(res, items, "Lấy danh sách tin tức thành công");
  } catch {
    return sendError(res, "Không thể tải danh sách tin tức từ máy chủ", 500);
  }
};

// GET /api/news/:id (Public - chỉ mở được bài viết thật đã xuất bản)
const getNewsById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return sendError(res, "ID bài viết không hợp lệ", 400);
    }

    const article = await News.findById(id);
    if (!article || article.status !== "published") {
      return sendError(res, "Không tìm thấy bài viết", 404);
    }

    return sendSuccess(res, article, "Lấy chi tiết bài viết thành công");
  } catch {
    return sendError(res, "Không thể tải chi tiết bài viết", 500);
  }
};

// GET /api/news/admin (Admin - dùng với DataTable)
const getNewsAdmin = async (req, res) => {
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
        { category: { $regex: escaped, $options: "i" } },
      ];
    }

    if (status && ["draft", "published", "hidden"].includes(status)) {
      query.status = status;
    }

    const [items, total] = await Promise.all([
      News.find(query).sort({ createdAt: -1 }).skip(skip).limit(limit),
      News.countDocuments(query),
    ]);

    return sendPaginated(
      res,
      items,
      { total, page, limit },
      "Lấy danh sách bài viết quản trị thành công"
    );
  } catch {
    return sendError(res, "Không thể tải danh sách bài viết", 500);
  }
};

// POST /api/news (Admin)
const createNews = async (req, res) => {
  try {
    const {
      title,
      summary,
      content,
      thumbnail,
      imagePublicId = "",
      category = "Điện ảnh",
      author = "Ban biên tập Movie Booking",
      status = "published",
    } = req.body || {};

    if (!title || !String(title).trim()) {
      return sendError(res, "Vui lòng nhập tiêu đề bài viết", 400);
    }
    if (!summary || !String(summary).trim()) {
      return sendError(res, "Vui lòng nhập tóm tắt bài viết", 400);
    }
    if (!content || !String(content).trim()) {
      return sendError(res, "Vui lòng nhập nội dung bài viết", 400);
    }
    if (!thumbnail || !String(thumbnail).trim()) {
      return sendError(res, "Vui lòng nhập đường dẫn ảnh đại diện", 400);
    }

    const validStatus = ["draft", "published", "hidden"].includes(status)
      ? status
      : "published";

    const article = await News.create({
      title: String(title).trim(),
      summary: String(summary).trim(),
      content: String(content).trim(),
      thumbnail: String(thumbnail).trim(),
      imagePublicId: String(imagePublicId || "").trim(),
      category: String(category || "Điện ảnh").trim(),
      author: String(author || "Ban biên tập Movie Booking").trim(),
      status: validStatus,
      publishedAt: new Date(),
    });

    return sendSuccess(res, article, "Thêm bài viết mới thành công", 201);
  } catch (error) {
    return sendError(res, error.message || "Không thể tạo bài viết", 400);
  }
};

// PUT /api/news/:id (Admin)
const updateNews = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return sendError(res, "ID bài viết không hợp lệ", 400);
    }

    const article = await News.findById(id);
    if (!article) {
      return sendError(res, "Không tìm thấy bài viết", 404);
    }

    const {
      title,
      summary,
      content,
      thumbnail,
      imagePublicId,
      category,
      author,
      status,
    } = req.body || {};

    const previousPublicId = article.imagePublicId || "";

    if (title !== undefined) {
      if (!String(title).trim()) {
        return sendError(res, "Tiêu đề bài viết không được để trống", 400);
      }
      article.title = String(title).trim();
    }
    if (summary !== undefined) article.summary = String(summary).trim();
    if (content !== undefined) article.content = String(content).trim();
    if (thumbnail !== undefined) article.thumbnail = String(thumbnail).trim();
    if (imagePublicId !== undefined) {
      article.imagePublicId = String(imagePublicId || "").trim();
    }
    if (category !== undefined) article.category = String(category).trim();
    if (author !== undefined) article.author = String(author).trim();
    if (status && ["draft", "published", "hidden"].includes(status)) {
      if (article.status !== "published" && status === "published") {
        article.publishedAt = new Date();
      }
      article.status = status;
    }

    await article.save();

    if (previousPublicId && previousPublicId !== article.imagePublicId) {
      await cleanupUnusedImage(previousPublicId);
    }

    return sendSuccess(res, article, "Cập nhật bài viết thành công");
  } catch (error) {
    return sendError(res, error.message || "Không thể cập nhật bài viết", 400);
  }
};

// PATCH /api/news/:id/status (Admin - đổi trạng thái draft / published / hidden)
const updateNewsStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body || {};

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return sendError(res, "ID bài viết không hợp lệ", 400);
    }
    if (!status || !["draft", "published", "hidden"].includes(status)) {
      return sendError(
        res,
        "Trạng thái không hợp lệ (chỉ chấp nhận draft, published, hidden)",
        400
      );
    }

    const article = await News.findById(id);
    if (!article) {
      return sendError(res, "Không tìm thấy bài viết", 404);
    }

    if (article.status !== "published" && status === "published") {
      article.publishedAt = new Date();
    }
    article.status = status;
    await article.save();

    return sendSuccess(res, article, "Đã cập nhật trạng thái bài viết");
  } catch {
    return sendError(res, "Không thể đổi trạng thái bài viết", 500);
  }
};

// DELETE /api/news/:id (Admin)
const deleteNews = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return sendError(res, "ID bài viết không hợp lệ", 400);
    }

    const deleted = await News.findByIdAndDelete(id);
    if (!deleted) {
      return sendError(res, "Không tìm thấy bài viết cần xóa", 404);
    }

    if (deleted.imagePublicId) {
      await cleanupUnusedImage(deleted.imagePublicId);
    }

    return sendSuccess(res, deleted, "Đã xóa bài viết thành công");
  } catch {
    return sendError(res, "Không thể xóa bài viết", 500);
  }
};

module.exports = {
  getPublishedNews,
  getNewsById,
  getNewsAdmin,
  createNews,
  updateNews,
  updateNewsStatus,
  deleteNews,
};
