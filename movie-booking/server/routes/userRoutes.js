const express = require("express");
const router = express.Router();
const {
  updateProfile,
  changePassword,
  getUsers,
  updateUserStatus,
} = require("../controllers/userController");
const { protect } = require("../middleware/authMiddleware");
const { adminOnly } = require("../middleware/adminMiddleware");

// PUT /api/users/me - Cập nhật hồ sơ cá nhân (User)
router.put("/me", protect, updateProfile);

// PUT /api/users/change-password - Đổi mật khẩu (User)
router.put("/change-password", protect, changePassword);

// GET /api/users - Danh sách người dùng (Admin)
router.get("/", protect, adminOnly, getUsers);

// PUT /api/users/:id/status - Khóa / mở khóa tài khoản (Admin)
router.put("/:id/status", protect, adminOnly, updateUserStatus);

module.exports = router;