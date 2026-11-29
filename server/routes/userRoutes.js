const express = require("express");
const router = express.Router();
const {
  updateProfile,
  changePassword,
  getUsers,
  updateUserStatus,
  updateUserRole,
} = require("../controllers/userController");
const { protect } = require("../middleware/authMiddleware");
const { adminOnly } = require("../middleware/adminMiddleware");

// PUT /api/users/me - Cập nhật hồ sơ cá nhân (User/Staff/Admin)
router.put("/me", protect, updateProfile);

// PUT /api/users/change-password - Đổi mật khẩu (User/Staff/Admin)
router.put("/change-password", protect, changePassword);

// GET /api/users - Danh sách người dùng (Admin)
router.get("/", protect, adminOnly, getUsers);

// PUT /api/users/:id/status - Khóa / mở khóa tài khoản (Admin)
router.put("/:id/status", protect, adminOnly, updateUserStatus);

// PUT /api/users/:id/role - Đổi vai trò user / staff / admin (Admin)
router.put("/:id/role", protect, adminOnly, updateUserRole);

module.exports = router;
