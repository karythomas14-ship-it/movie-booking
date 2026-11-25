const express = require("express");
const router = express.Router();
const {
  getPublishedFaqs,
  getFaqsAdmin,
  createFaq,
  updateFaq,
  toggleFaqPublished,
  deleteFaq,
} = require("../controllers/faqController");
const { protect } = require("../middleware/authMiddleware");
const { adminOnly } = require("../middleware/adminMiddleware");

// Public
router.get("/", getPublishedFaqs);

// Admin
router.get("/admin", protect, adminOnly, getFaqsAdmin);
router.post("/", protect, adminOnly, createFaq);
router.put("/:id", protect, adminOnly, updateFaq);
router.patch("/:id/toggle", protect, adminOnly, toggleFaqPublished);
router.delete("/:id", protect, adminOnly, deleteFaq);

module.exports = router;
