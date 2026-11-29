// =====================================================
// [NHÓM TRƯỞNG] Dạng trả về CHUNG của mọi API:
//
//   { "success": true | false, "message": "...", "data": ... }
//
// - Thành công: data = dữ liệu cần trả (object, mảng, hoặc null)
// - Thất bại  : data = null (hoặc danh sách chi tiết lỗi, vd lỗi từng ô nhập)
//
// Cách dùng trong controller:
//   const { sendSuccess, sendError, sendPaginated, parsePagination } = require("../utils/apiResponse");
//
//   return sendSuccess(res, movie, "Lấy phim thành công");
//   return sendSuccess(res, booking, "Đặt vé thành công", 201);
//   return sendError(res, "Không tìm thấy phim", 404);
//   return sendError(res, "Dữ liệu không hợp lệ", 400, ["title là bắt buộc"]);
//
//   // Danh sách có phân trang (dùng cho bảng admin):
//   const { page, limit, skip } = parsePagination(req.query);
//   const [items, total] = await Promise.all([Movie.find().skip(skip).limit(limit), Movie.countDocuments()]);
//   return sendPaginated(res, items, { total, page, limit });
// =====================================================

const sendSuccess = (res, data = null, message = "Thành công", status = 200) =>
  res.status(status).json({ success: true, message, data });

const sendError = (res, message = "Có lỗi xảy ra", status = 400, details = null) =>
  res.status(status).json({
    success: false,
    message,
    errors: Array.isArray(details) ? details : [],
    data: details,
  });

/**
 * Trả danh sách có phân trang.
 * data = { items: [...], pagination: { total, page, limit, totalPages } }
 * Có thể thêm trường phụ (vd thống kê) qua tham số extra: data = { items, pagination, ...extra }
 */
const sendPaginated = (
  res,
  items,
  { total, page, limit },
  message = "Lấy danh sách thành công",
  extra = {}
) =>
  sendSuccess(
    res,
    {
      items,
      pagination: { total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) },
      ...extra,
    },
    message
  );

/** Đọc ?page=&limit= từ query, có giới hạn an toàn. */
const parsePagination = (query = {}, { defaultLimit = 10, maxLimit = 100 } = {}) => {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(maxLimit, Math.max(1, parseInt(query.limit, 10) || defaultLimit));
  return { page, limit, skip: (page - 1) * limit };
};

module.exports = { sendSuccess, sendError, sendPaginated, parsePagination };
