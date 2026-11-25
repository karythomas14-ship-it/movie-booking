const express = require("express");
const router = express.Router();
const {
  submitContact,
  getContactsAdmin,
  updateContactAdmin,
  deleteContactAdmin,
} = require("../controllers/contactController");
const { protect } = require("../middleware/authMiddleware");
const { adminOnly } = require("../middleware/adminMiddleware");

// Public: Khách hàng gửi liên hệ
router.post("/", submitContact);

// Admin: Quản lý yêu cầu liên hệ
router.get("/admin", protect, adminOnly, getContactsAdmin);
router.patch("/admin/:id", protect, adminOnly, updateContactAdmin);
router.delete("/admin/:id", protect, adminOnly, deleteContactAdmin);

module.exports = router;
