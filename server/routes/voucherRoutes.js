// TV4
// Chỉ dẫn cho Voucher
const express = require("express");
const { protect, adminOnly } = require("../utils/guards");
const {
  listVouchers,
  listAvailable,
  createVoucher,
  updateVoucher,
  deleteVoucher,
} = require("../controllers/voucherController");

const router = express.Router();

router.get("/available", protect, listAvailable);
router.get("/", protect, adminOnly, listVouchers);
router.post("/", protect, adminOnly, createVoucher);
router.put("/:id", protect, adminOnly, updateVoucher);
router.delete("/:id", protect, adminOnly, deleteVoucher);

module.exports = router;
