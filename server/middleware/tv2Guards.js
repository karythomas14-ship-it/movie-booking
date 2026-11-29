/**
 * Lấy đúng middleware đăng nhập / admin đang có trong dự án.
 * Nếu bị throw "Không tìm thấy hàm": mở authMiddleware.js / adminMiddleware.js,
 * xem tên hàm được export rồi thêm vào mảng tên tương ứng bên dưới.
 */
const authMod = require("./authMiddleware");
const adminMod = require("./adminMiddleware");

const pick = (mod, names, label) => {
  if (typeof mod === "function") return mod; // module.exports = function
  for (const name of names) {
    if (typeof mod[name] === "function") return mod[name];
  }
  throw new Error(
    `[tv2Guards] Không tìm thấy hàm trong ${label}. Các export hiện có: ${Object.keys(mod).join(", ")}`
  );
};

const requireAuth = pick(authMod, ["protect", "authMiddleware", "verifyToken", "requireAuth", "authenticate"], "authMiddleware");
const requireAdmin = pick(adminMod, ["adminOnly", "adminMiddleware", "isAdmin", "requireAdmin", "admin"], "adminMiddleware");

module.exports = { requireAuth, requireAdmin };
