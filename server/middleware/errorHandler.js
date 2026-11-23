const { sendError } = require("../utils/apiResponse");

// Route không tồn tại -> 404 cùng dạng { success, message, data }
const notFound = (req, res) =>
  sendError(res, `Không tìm thấy đường dẫn ${req.method} ${req.originalUrl}`, 404);

// Bắt mọi lỗi chưa được xử lý trong controller (Express 5 tự chuyển lỗi async vào đây)
// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  if (err.name === "ValidationError" && err.errors) {
    const details = Object.values(err.errors).map((e) => e.message);
    return sendError(res, details[0] || "Dữ liệu không hợp lệ", 400, details);
  }
  if (err.name === "CastError") {
    return sendError(res, "Mã (ID) không hợp lệ", 400);
  }
  if (err.code === 11000) {
    const field = Object.keys(err.keyPattern || {})[0] || "dữ liệu";
    return sendError(res, `Giá trị của "${field}" đã tồn tại`, 409);
  }
  if (err.type === "entity.parse.failed") {
    return sendError(res, "JSON gửi lên không hợp lệ", 400);
  }

  const status = err.status || err.statusCode || 500;
  if (status >= 500) console.error("[Server Error]", err);
  return sendError(
    res,
    status >= 500 ? "Lỗi máy chủ, vui lòng thử lại sau" : err.message,
    status
  );
};

module.exports = { notFound, errorHandler };
