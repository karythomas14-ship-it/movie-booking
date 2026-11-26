/**
 * Middleware kiểm tra quyền Quản trị viên (Admin)
 * Sử dụng sau authMiddleware (protect)
 */
const adminOnly = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      message: "Vui lòng đăng nhập để tiếp tục",
    });
  }

  if (req.user.status === "blocked") {
    return res.status(403).json({
      success: false,
      message: "Tài khoản của bạn đã bị khóa",
    });
  }

  if (req.user.role !== "admin") {
    return res.status(403).json({
      success: false,
      message: "Bạn không có quyền truy cập chức năng quản trị này",
    });
  }

  next();
};

module.exports = {
  adminOnly,
  adminMiddleware: adminOnly,
};

