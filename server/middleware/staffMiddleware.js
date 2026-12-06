// TV4
// Cho phép staff và admin vào các việc soát vé
const STAFF_ROLES = ["admin", "staff"];

const staffOrAdmin = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      message: "Vui lòng đăng nhập để tiếp tục",
      data: null,
    });
  }

  if (req.user.status === "blocked") {
    return res.status(403).json({
      success: false,
      message: "Tài khoản của bạn đã bị khóa",
      data: null,
    });
  }

  if (!STAFF_ROLES.includes(req.user.role)) {
    return res.status(403).json({
      success: false,
      message: "Chỉ nhân viên hoặc quản trị viên mới được dùng chức năng này",
      data: null,
    });
  }

  next();
};

module.exports = { staffOrAdmin, STAFF_ROLES };
