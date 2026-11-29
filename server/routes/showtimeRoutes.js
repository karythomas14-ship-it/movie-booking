const express = require("express");
const { protect, adminOnly } = require("../utils/guards");
const {
  getShowtimes,
  getShowtimeById,
  getShowtimeSeats,
  createShowtime,
  createShowtimesBulk,
  updateShowtime,
  deleteShowtime,
} = require("../controllers/showtimeController");

// Gắn tại /api/showtimes
const router = express.Router();

// Public
router.get("/", getShowtimes);
router.get("/:id/seats", getShowtimeSeats);
router.get("/:id", getShowtimeById);

// Admin
router.post("/", protect, adminOnly, createShowtime);
router.post("/bulk", protect, adminOnly, createShowtimesBulk); // tạo hàng loạt (dryRun = xem trước)
router.put("/:id", protect, adminOnly, updateShowtime);
router.delete("/:id", protect, adminOnly, deleteShowtime);

module.exports = router;