const express = require("express");
const router = express.Router();
const {
  getActiveBanners,
  getBannersAdmin,
  createBanner,
  updateBanner,
  toggleBannerStatus,
  deleteBanner,
} = require("../controllers/bannerController");
const { protect } = require("../middleware/authMiddleware");
const { adminOnly } = require("../middleware/adminMiddleware");

// Public
router.get("/", getActiveBanners);

// Admin
router.get("/admin", protect, adminOnly, getBannersAdmin);
router.post("/", protect, adminOnly, createBanner);
router.put("/:id", protect, adminOnly, updateBanner);
router.patch("/:id/toggle", protect, adminOnly, toggleBannerStatus);
router.delete("/:id", protect, adminOnly, deleteBanner);

module.exports = router;
