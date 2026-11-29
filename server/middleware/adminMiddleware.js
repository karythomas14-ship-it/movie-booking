/**
 * Middleware kiểm tra quyền Quản trị viên (Admin) và Nhân viên (Staff)
 * Sử dụng sau authMiddleware (protect)
 */

const authorizeRoles = (...allowedRoles) => (req, res, next) => {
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

  if (!allowedRoles.includes(req.user.role)) {
    return res.status(403).json({
      success: false,
      message: "Bạn không có quyền truy cập chức năng này",
    });
  }

  next();
};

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

/**
 * Middleware cho phép Nhân viên (staff) hoặc Quản trị viên (admin)
 * Dùng cho chức năng Soát vé QR của TV4
 */
const staffOrAdmin = authorizeRoles("staff", "admin");

module.exports = {
  adminOnly,
  adminMiddleware: adminOnly,
  staffOrAdmin,
  authorizeRoles,
};
