// TV4
// Chỉ dẫn cho Stats
const express = require("express");
const { protect, adminOnly } = require("../utils/guards");
const { getDashboardStats, getRevenueStats } = require("../controllers/statsController");

const router = express.Router();

router.get("/dashboard", protect, adminOnly, getDashboardStats);
router.get("/revenue", protect, adminOnly, getRevenueStats);

module.exports = router;
