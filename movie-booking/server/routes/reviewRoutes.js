const express = require("express");
const { requireAuth, requireAdmin } = require("../middleware/tv2Guards");
const c = require("../controllers/reviewController");

const router = express.Router();

// Public
router.get("/movie/:movieId", c.listByMovie);

// User (phải đăng nhập) — các route /movie/... đặt TRƯỚC /:id
router.get("/movie/:movieId/mine", requireAuth, c.getMine);
router.post("/movie/:movieId", requireAuth, c.createReview);

// Admin
router.get("/", requireAuth, requireAdmin, c.adminList);
router.put("/:id/status", requireAuth, requireAdmin, c.setStatus);

// Chủ đánh giá (sửa) / chủ đánh giá hoặc admin (xóa) — controller tự kiểm tra
router.put("/:id", requireAuth, c.updateReview);
router.delete("/:id", requireAuth, c.deleteReview);

module.exports = router;
