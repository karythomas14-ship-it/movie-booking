const mongoose = require("mongoose");
const Faq = require("../models/Faq");
const {
  sendSuccess,
  sendError,
  sendPaginated,
  parsePagination,
} = require("../utils/apiResponse");

/**
 * @desc    Lấy danh sách câu hỏi thường gặp đã xuất bản (Public cho trang /faq)
 *          Không trả dữ liệu giả khi Backend không có FAQ.
 * @route   GET /api/faqs
 * @access  Public
 */
const getPublishedFaqs = async (req, res) => {
  try {
    const { category = "", search = "" } = req.query;
    const query = { isPublished: true };

    if (category && String(category).trim()) {
      query.category = String(category).trim();
    }

    if (search && String(search).trim()) {
      const escaped = String(search)
        .trim()
        .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      query.$or = [
        { question: { $regex: escaped, $options: "i" } },
        { answer: { $regex: escaped, $options: "i" } },
        { category: { $regex: escaped, $options: "i" } },
      ];
    }

    const items = await Faq.find(query).sort({
      displayOrder: 1,
      createdAt: 1,
    });

    return sendSuccess(res, items, "Lấy danh sách câu hỏi thường gặp thành công");
  } catch {
    return sendError(res, "Không thể tải danh sách câu hỏi thường gặp", 500);
  }
};

/**
 * @desc    Admin lấy danh sách FAQ (Tìm kiếm, lọc danh mục/trạng thái, phân trang cho DataTable)
 * @route   GET /api/faqs/admin
 * @access  Private/Admin
 */
const getFaqsAdmin = async (req, res) => {
  try {
    const { search = "", category = "", status = "" } = req.query;
    const { page, limit, skip } = parsePagination(req.query, {
      defaultLimit: 8,
    });

    const query = {};
    if (search && String(search).trim()) {
      const escaped = String(search)
        .trim()
        .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      query.$or = [
        { question: { $regex: escaped, $options: "i" } },
        { answer: { $regex: escaped, $options: "i" } },
        { category: { $regex: escaped, $options: "i" } },
      ];
    }

    if (category && String(category).trim()) {
      query.category = String(category).trim();
    }

    if (status === "published") query.isPublished = true;
    if (status === "hidden") query.isPublished = false;

    const [items, total] = await Promise.all([
      Faq.find(query)
        .sort({ displayOrder: 1, createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Faq.countDocuments(query),
    ]);

    return sendPaginated(
      res,
      items,
      { total, page, limit },
      "Lấy danh sách FAQ quản trị thành công"
    );
  } catch {
    return sendError(res, "Không thể tải danh sách FAQ quản trị", 500);
  }
};

/**
 * @desc    Admin thêm câu hỏi FAQ mới
 * @route   POST /api/faqs
 * @access  Private/Admin
 */
const createFaq = async (req, res) => {
  try {
    const {
      question,
      answer,
      category = "Đặt vé & Giữ ghế",
      displayOrder = 1,
      isPublished = true,
    } = req.body || {};

    if (!question || !String(question).trim()) {
      return sendError(res, "Vui lòng nhập nội dung câu hỏi", 400);
    }
    if (!answer || !String(answer).trim()) {
      return sendError(res, "Vui lòng nhập nội dung câu trả lời", 400);
    }

    const faq = await Faq.create({
      question: String(question).trim(),
      answer: String(answer).trim(),
      category: String(category || "Đặt vé & Giữ ghế").trim(),
      displayOrder: Math.max(0, parseInt(displayOrder, 10) || 1),
      isPublished: Boolean(isPublished),
    });

    return sendSuccess(res, faq, "Thêm câu hỏi FAQ mới thành công", 201);
  } catch (error) {
    return sendError(res, error.message || "Không thể tạo câu hỏi FAQ", 400);
  }
};

/**
 * @desc    Admin cập nhật câu hỏi FAQ
 * @route   PUT /api/faqs/:id
 * @access  Private/Admin
 */
const updateFaq = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return sendError(res, "ID câu hỏi FAQ không hợp lệ", 400);
    }

    const faq = await Faq.findById(id);
    if (!faq) {
      return sendError(res, "Không tìm thấy câu hỏi FAQ", 404);
    }

    const { question, answer, category, displayOrder, isPublished } =
      req.body || {};

    if (question !== undefined) {
      if (!String(question).trim()) {
        return sendError(res, "Câu hỏi không được để trống", 400);
      }
      faq.question = String(question).trim();
    }
    if (answer !== undefined) {
      if (!String(answer).trim()) {
        return sendError(res, "Câu trả lời không được để trống", 400);
      }
      faq.answer = String(answer).trim();
    }
    if (category !== undefined) {
      faq.category = String(category || "Đặt vé & Giữ ghế").trim();
    }
    if (displayOrder !== undefined) {
      faq.displayOrder = Math.max(0, parseInt(displayOrder, 10) || 0);
    }
    if (isPublished !== undefined) {
      faq.isPublished = Boolean(isPublished);
    }

    await faq.save();
    return sendSuccess(res, faq, "Cập nhật câu hỏi FAQ thành công");
  } catch (error) {
    return sendError(res, error.message || "Không thể cập nhật FAQ", 400);
  }
};

/**
 * @desc    Admin ẩn / hiện câu hỏi FAQ
 * @route   PATCH /api/faqs/:id/toggle
 * @access  Private/Admin
 */
const toggleFaqPublished = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return sendError(res, "ID câu hỏi FAQ không hợp lệ", 400);
    }

    const faq = await Faq.findById(id);
    if (!faq) {
      return sendError(res, "Không tìm thấy câu hỏi FAQ", 404);
    }

    faq.isPublished = !faq.isPublished;
    await faq.save();

    return sendSuccess(
      res,
      faq,
      faq.isPublished
        ? "Đã xuất bản câu hỏi FAQ lên trang khách hàng"
        : "Đã ẩn câu hỏi FAQ khỏi trang khách hàng"
    );
  } catch {
    return sendError(res, "Không thể đổi trạng thái FAQ", 500);
  }
};

/**
 * @desc    Admin xóa câu hỏi FAQ
 * @route   DELETE /api/faqs/:id
 * @access  Private/Admin
 */
const deleteFaq = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return sendError(res, "ID câu hỏi FAQ không hợp lệ", 400);
    }

    const deleted = await Faq.findByIdAndDelete(id);
    if (!deleted) {
      return sendError(res, "Không tìm thấy câu hỏi FAQ cần xóa", 404);
    }

    return sendSuccess(res, deleted, "Đã xóa câu hỏi FAQ thành công");
  } catch {
    return sendError(res, "Không thể xóa câu hỏi FAQ", 500);
  }
};

module.exports = {
  getPublishedFaqs,
  getFaqsAdmin,
  createFaq,
  updateFaq,
  toggleFaqPublished,
  deleteFaq,
};
