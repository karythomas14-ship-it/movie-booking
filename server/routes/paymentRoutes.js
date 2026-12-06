// TV4
// Chỉ dẫn cho Payment
const express = require("express");
const { protect } = require("../utils/guards");
const {
  getPaymentConfig,
  payMock,
  createVnpayPayment,
  vnpayReturn,
  vnpayIpn,
  getPaymentById,
} = require("../controllers/paymentController");

const router = express.Router();

router.get("/vnpay/return", vnpayReturn);
router.get("/vnpay/ipn", vnpayIpn);
router.get("/config", protect, getPaymentConfig);
router.post("/mock", protect, payMock);
router.post("/vnpay/create", protect, createVnpayPayment);
router.get("/:id", protect, getPaymentById);

module.exports = router;
