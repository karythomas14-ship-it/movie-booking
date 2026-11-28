const express = require("express");
const router = express.Router();
const {
  getPublicPromotions,
  getPromotionById,
  getPromotionsAdmin,
  createPromotion,
  updatePromotion,
  togglePromotionStatus,
  deletePromotion,
} = require("../controllers/promotionController");
const { protect } = require("../middleware/authMiddleware");
const { adminOnly } = require("../middleware/adminMiddleware");

// Public & Admin List
router.get("/", getPublicPromotions);
router.get("/admin", protect, adminOnly, getPromotionsAdmin);
router.get("/:id", getPromotionById);

// Admin CRUD
router.post("/", protect, adminOnly, createPromotion);
router.put("/:id", protect, adminOnly, updatePromotion);
router.patch("/:id/toggle", protect, adminOnly, togglePromotionStatus);
router.delete("/:id", protect, adminOnly, deletePromotion);

module.exports = router;
