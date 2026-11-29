const express = require("express");
const router = express.Router();
const {
  getPublishedNews,
  getNewsById,
  getNewsAdmin,
  createNews,
  updateNews,
  updateNewsStatus,
  deleteNews,
} = require("../controllers/newsController");
const { protect } = require("../middleware/authMiddleware");
const { adminOnly } = require("../middleware/adminMiddleware");

// Public & Admin List
router.get("/", getPublishedNews);
router.get("/admin", protect, adminOnly, getNewsAdmin);
router.get("/:id", getNewsById);

// Admin CRUD
router.post("/", protect, adminOnly, createNews);
router.put("/:id", protect, adminOnly, updateNews);
router.patch("/:id/status", protect, adminOnly, updateNewsStatus);
router.delete("/:id", protect, adminOnly, deleteNews);

module.exports = router;
