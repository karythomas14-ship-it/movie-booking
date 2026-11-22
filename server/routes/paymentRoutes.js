const express = require("express");
const { protect } = require("../utils/guards");
const { payMock, getPaymentById } = require("../controllers/paymentController");

const router = express.Router();

router.post("/mock", protect, payMock);
router.get("/:id", protect, getPaymentById);

module.exports = router;
