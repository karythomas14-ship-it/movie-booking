const mongoose = require("mongoose");
const ContactMessage = require("../models/ContactMessage");
const { sendContactReplyEmail } = require("../utils/emailService");
const {
  sendSuccess,
  sendError,
  sendPaginated,
  parsePagination,
} = require("../utils/apiResponse");

const VALID_CONTACT_STATUSES = ["pending", "processing", "resolved"];

// Chuẩn hóa status cũ ("new") về "pending"
const normalizeContactDoc = (doc) => {
  if (!doc) return null;
  const obj = typeof doc.toObject === "function" ? doc.toObject() : { ...doc };
  if (obj.status === "new" || !VALID_CONTACT_STATUSES.includes(obj.status)) {
    obj.status = "pending";
  }
  return obj;
};

/**
 * @desc    Khách hàng gửi biểu mẫu liên hệ
 * @route   POST /api/contacts
 * @access  Public
 */
const submitContact = async (req, res) => {
  try {
    const { fullName, email, phone = "", subject, message } = req.body || {};

    if (!fullName || !String(fullName).trim()) {
      return sendError(res, "Vui lòng nhập họ và tên", 400);
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email).trim())) {
      return sendError(res, "Vui lòng nhập địa chỉ email hợp lệ", 400);
    }
    if (!subject || !String(subject).trim()) {
      return sendError(res, "Vui lòng nhập chủ đề liên hệ", 400);
    }
    if (!message || String(message).trim().length < 10) {
      return sendError(
        res,
        "Nội dung liên hệ phải có ít nhất 10 ký tự",
        400
      );
    }

    const payload = {
      fullName: String(fullName).trim(),
      email: String(email).trim().toLowerCase(),
      phone: String(phone || "").trim(),
      subject: String(subject).trim(),
      message: String(message).trim(),
      status: "pending",
    };

    const saved = await ContactMessage.create(payload);

    return sendSuccess(
      res,
      normalizeContactDoc(saved),
      "Cảm ơn bạn đã liên hệ! Yêu cầu hỗ trợ của bạn đã được hệ thống ghi nhận.",
      201
    );
  } catch (error) {
    return sendError(
      res,
      error.message || "Không thể gửi yêu cầu liên hệ lúc này",
      500
    );
  }
};

/**
 * @desc    Admin lấy danh sách yêu cầu liên hệ (Tìm kiếm, lọc trạng thái, phân trang, thống kê)
 * @route   GET /api/contacts/admin
 * @access  Private/Admin
 */
const getContactsAdmin = async (req, res) => {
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
        { fullName: { $regex: escaped, $options: "i" } },
        { email: { $regex: escaped, $options: "i" } },
        { phone: { $regex: escaped, $options: "i" } },
        { subject: { $regex: escaped, $options: "i" } },
        { message: { $regex: escaped, $options: "i" } },
      ];
    }

    if (status === "pending") {
      query.status = { $in: ["pending", "new"] };
    } else if (status && VALID_CONTACT_STATUSES.includes(status)) {
      query.status = status;
    }

    const [items, total, pendingCount, processingCount, resolvedCount] =
      await Promise.all([
        ContactMessage.find(query)
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limit),
        ContactMessage.countDocuments(query),
        ContactMessage.countDocuments({ status: { $in: ["pending", "new"] } }),
        ContactMessage.countDocuments({ status: "processing" }),
        ContactMessage.countDocuments({ status: "resolved" }),
      ]);

    const normalizedItems = items.map(normalizeContactDoc);

    return sendPaginated(
      res,
      normalizedItems,
      { total, page, limit },
      "Lấy danh sách yêu cầu liên hệ thành công",
      {
        stats: {
          totalContacts: pendingCount + processingCount + resolvedCount,
          pendingCount,
          processingCount,
          resolvedCount,
        },
      }
    );
  } catch {
    return sendError(res, "Không thể tải danh sách yêu cầu liên hệ", 500);
  }
};

/**
 * @desc    Admin cập nhật trạng thái xử lý & lưu/gửi phản hồi cho yêu cầu liên hệ
 * @route   PATCH /api/contacts/admin/:id
 * @access  Private/Admin
 */
const updateContactAdmin = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return sendError(res, "ID yêu cầu liên hệ không hợp lệ", 400);
    }

    const contact = await ContactMessage.findById(id);
    if (!contact) {
      return sendError(res, "Không tìm thấy yêu cầu liên hệ", 404);
    }

    const { status, adminReply, sendEmail = false } = req.body || {};

    if (status !== undefined) {
      if (!VALID_CONTACT_STATUSES.includes(status)) {
        return sendError(
          res,
          "Trạng thái không hợp lệ (chỉ chấp nhận pending, processing, resolved)",
          400
        );
      }
      contact.status = status;
    }

    let emailResult = { sent: false, mode: "saved_only" };

    if (adminReply !== undefined) {
      const trimmedReply = String(adminReply).trim();
      contact.adminReply = trimmedReply;

      if (trimmedReply) {
        contact.repliedAt = new Date();
        contact.repliedBy = req.user?._id || null;

        if (sendEmail === true) {
          try {
            const mailRes = await sendContactReplyEmail({
              to: contact.email,
              fullName: contact.fullName,
              subject: contact.subject,
              customerMessage: contact.message,
              adminReply: trimmedReply,
            });
            emailResult = mailRes;
            contact.emailSent = Boolean(mailRes.sent);
            contact.emailMode = mailRes.mode;
          } catch {
            emailResult = { sent: false, mode: "mock_not_sent" };
            contact.emailSent = false;
            contact.emailMode = "mock_not_sent";
          }
        } else {
          contact.emailMode = "saved_only";
        }
      }
    }

    await contact.save();

    let message = "Đã cập nhật yêu cầu liên hệ thành công.";
    if (adminReply !== undefined && String(adminReply).trim()) {
      if (sendEmail === true) {
        message = emailResult.sent
          ? "Đã lưu nội dung phản hồi và gửi email SMTP thành công tới khách hàng!"
          : "Đã lưu nội dung phản hồi vào hệ thống (Chưa gửi email thật do chưa cấu hình SMTP).";
      } else {
        message = "Đã lưu nội dung phản hồi vào hệ thống (Không gửi email).";
      }
    }

    return sendSuccess(
      res,
      {
        contact: normalizeContactDoc(contact),
        emailSent: emailResult.sent,
        emailMode: contact.emailMode,
      },
      message
    );
  } catch (error) {
    return sendError(
      res,
      error.message || "Không thể cập nhật yêu cầu liên hệ",
      500
    );
  }
};

/**
 * @desc    Admin xóa yêu cầu liên hệ
 * @route   DELETE /api/contacts/admin/:id
 * @access  Private/Admin
 */
const deleteContactAdmin = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return sendError(res, "ID yêu cầu liên hệ không hợp lệ", 400);
    }

    const deleted = await ContactMessage.findByIdAndDelete(id);
    if (!deleted) {
      return sendError(res, "Không tìm thấy yêu cầu liên hệ cần xóa", 404);
    }

    return sendSuccess(
      res,
      normalizeContactDoc(deleted),
      "Đã xóa yêu cầu liên hệ thành công"
    );
  } catch {
    return sendError(res, "Không thể xóa yêu cầu liên hệ", 500);
  }
};

module.exports = {
  submitContact,
  getContactsAdmin,
  updateContactAdmin,
  deleteContactAdmin,
};
