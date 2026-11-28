const express = require("express");
const router = express.Router();
const { uploadAdminImage } = require("../controllers/adminImageUploadController");
const { protect } = require("../middleware/authMiddleware");
const { adminOnly } = require("../middleware/adminMiddleware");

// POST /api/uploads/image (Chỉ Admin mới được phép upload ảnh Banner / Khuyến mãi / Tin tức)
router.post("/image", protect, adminOnly, uploadAdminImage);

module.exports = router;
