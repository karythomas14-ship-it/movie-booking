const express = require("express");
const { protect, adminOnly } = require("../utils/guards");
const {
  getPriceRules,
  createPriceRule,
  updatePriceRule,
  deletePriceRule,
  quotePrice,
} = require("../controllers/pricingController");

// Gắn tại /api/pricing  (TV3 - Bảng giá vé theo giờ / ngày / loại ghế)
const router = express.Router();

router.get("/quote", protect, adminOnly, quotePrice); // phải đặt TRƯỚC các route /:id
router.get("/", protect, adminOnly, getPriceRules);
router.post("/", protect, adminOnly, createPriceRule);
router.put("/:id", protect, adminOnly, updatePriceRule);
router.delete("/:id", protect, adminOnly, deletePriceRule);

module.exports = router;