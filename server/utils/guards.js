// =====================================================
// TV3 - Lấy middleware đăng nhập / phân quyền của TV1
//
// TV1 viết authMiddleware.js và adminMiddleware.js. File này tự tìm hàm
// export với các tên phổ biến, nên khi TV1 hoàn thành không cần sửa route.
// Nếu TV1 export tên khác, thêm tên đó vào mảng bên dưới.
// =====================================================

const AUTH_NAMES = ["protect", "authMiddleware", "verifyToken", "authenticate", "auth"];
const ADMIN_NAMES = ["adminOnly", "admin", "isAdmin", "adminMiddleware", "requireAdmin"];

const pick = (mod, names) => {
  if (typeof mod === "function") return mod;
  for (const name of names) {
    if (mod && typeof mod[name] === "function") return mod[name];
  }
  return null;
};

// Tải middleware ở thời điểm có request để không bị lỗi khi file TV1 còn rỗng
const lazyGuard = (modulePath, names, label) => (req, res, next) => {
  const guard = pick(require(modulePath), names);
  if (!guard) {
    return res.status(501).json({
      success: false,
      message: `${label} (TV1) chưa được cài đặt hoặc export sai tên hàm`,
      errors: [],
    });
  }
  return guard(req, res, next);
};

const protect = lazyGuard("../middleware/authMiddleware", AUTH_NAMES, "authMiddleware");
const adminOnly = lazyGuard("../middleware/adminMiddleware", ADMIN_NAMES, "adminMiddleware");
const staffOrAdmin = lazyGuard(
  "../middleware/adminMiddleware",
  ["staffOrAdmin", ...ADMIN_NAMES],
  "staffOrAdminMiddleware"
);

module.exports = { protect, adminOnly, staffOrAdmin };
