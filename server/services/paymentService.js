// TV4
// Xử lý sau thanh toán: xác nhận đơn, cộng điểm, gửi email, xử lý callback của VNPay
const crypto = require("crypto");
const Booking = require("../models/Booking");
const Payment = require("../models/Payment");
const { confirmSeats, releaseBookingResources } = require("./bookingService");
const { sendTicketEmail } = require("./ticketEmailService");
const { addPoints } = require("./pointsService");
const { verifyVnpayParams, isSuccessResponse } = require("./vnpayService");

const POINTS_AMOUNT_UNIT = Number(process.env.POINTS_AMOUNT_UNIT) || 10000;

const newTransactionCode = (prefix = "TXN") =>
  `${prefix}${Date.now()}${crypto.randomBytes(3).toString("hex").toUpperCase()}`;

const calculatePoints = (amount) => Math.floor(Number(amount || 0) / POINTS_AMOUNT_UNIT);

const awardPoints = async (booking) => {
  const points = calculatePoints(booking.totalAmount);
  if (points <= 0) return 0;
  try {
    await addPoints(booking.userId, points, { bookingId: booking._id });
    await Booking.updateOne({ _id: booking._id }, { $set: { pointsEarned: points } });
    return points;
  } catch (error) {
    console.error("[paymentService] Không cộng được điểm thành viên:", error.message);
    return 0;
  }
};

const confirmBookingAfterPayment = async (booking, { enforceExpiry = false } = {}) => {
  const filter = { _id: booking._id, status: "pending_payment" };
  if (enforceExpiry) filter.expiresAt = { $gt: new Date() };

  const confirmed = await Booking.findOneAndUpdate(
    filter,
    { $set: { status: "confirmed" } },
    { new: true }
  );

  if (!confirmed) {
    const current = await Booking.findById(booking._id).select("status");
    return { outcome: current?.status === "confirmed" ? "already_confirmed" : "unavailable" };
  }

  try {
    const seatsOk = await confirmSeats(confirmed);
    if (!seatsOk) {
      await Booking.updateOne({ _id: confirmed._id }, { $set: { status: "cancelled" } });
      await releaseBookingResources(confirmed);
      return { outcome: "unavailable" };
    }
  } catch (error) {
    await Booking.updateOne(
      { _id: confirmed._id, status: "confirmed" },
      { $set: { status: "pending_payment" } }
    );
    throw error;
  }

  return { outcome: "confirmed", booking: confirmed };
};

const afterBookingConfirmed = async (booking) => {
  await awardPoints(booking);
  sendTicketEmail(booking._id).catch((error) =>
    console.error("[paymentService] Gửi email vé thất bại:", error.message)
  );
};

const supersedePendingPayments = (bookingId, exceptId = null) =>
  Payment.updateMany(
    { bookingId, status: "pending", ...(exceptId ? { _id: { $ne: exceptId } } : {}) },
    { $set: { status: "failed", note: "Bị thay thế bởi lần thanh toán mới" } }
  );

const settleVnpayCallback = async (query) => {
  const { valid, params } = verifyVnpayParams(query);
  if (!valid) return { rspCode: "97", message: "Invalid signature", status: "invalid" };

  const payment = await Payment.findOne({ transactionCode: params.vnp_TxnRef, method: "vnpay" });
  if (!payment) return { rspCode: "01", message: "Order not found", status: "not_found" };

  const base = {
    bookingId: String(payment.bookingId),
    responseCode: params.vnp_ResponseCode || "",
  };

  if (Number(params.vnp_Amount) !== Math.round(payment.amount * 100)) {
    return { ...base, rspCode: "04", message: "Invalid amount", status: "invalid" };
  }

  if (payment.status === "success" || payment.status === "refunded") {
    return { ...base, rspCode: "02", message: "Order already confirmed", status: "success" };
  }

  const gatewayFields = {
    gatewayTransactionNo: params.vnp_TransactionNo || "",
    bankCode: params.vnp_BankCode || "",
    responseCode: params.vnp_ResponseCode || "",
  };

  if (!isSuccessResponse(params)) {
    await Payment.updateOne(
      { _id: payment._id, status: { $ne: "success" } },
      { $set: { ...gatewayFields, status: "failed", note: "Cổng thanh toán báo không thành công" } }
    );
    return { ...base, rspCode: "00", message: "Confirm Success", status: "failed" };
  }

  const booking = await Booking.findById(payment.bookingId);
  if (!booking) {
    return { ...base, rspCode: "01", message: "Order not found", status: "not_found" };
  }

  const result = await confirmBookingAfterPayment(booking, { enforceExpiry: false });

  if (result.outcome === "unavailable") {
    await Payment.updateOne(
      { _id: payment._id },
      {
        $set: {
          ...gatewayFields,
          status: "failed",
          note: "Đã thu tiền nhưng đơn không còn hiệu lực, cần hoàn tiền thủ công",
        },
      }
    );
    console.error(
      `[paymentService] VNPay đã thu tiền nhưng đơn ${booking._id} không còn hiệu lực (giao dịch ${payment.transactionCode})`
    );
    return { ...base, rspCode: "00", message: "Confirm Success", status: "unavailable" };
  }

  await Payment.updateOne(
    { _id: payment._id },
    { $set: { ...gatewayFields, status: "success", paidAt: new Date(), note: "" } }
  );
  await supersedePendingPayments(booking._id, payment._id);

  if (result.outcome === "confirmed") await afterBookingConfirmed(result.booking);

  return { ...base, rspCode: "00", message: "Confirm Success", status: "success" };
};

module.exports = {
  newTransactionCode,
  calculatePoints,
  confirmBookingAfterPayment,
  afterBookingConfirmed,
  supersedePendingPayments,
  settleVnpayCallback,
};
