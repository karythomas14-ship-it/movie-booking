const crypto = require("crypto");
const mongoose = require("mongoose");
const Booking = require("../models/Booking");
const Payment = require("../models/Payment");
const {
  ServiceError,
  releaseSeats,
  confirmSeats,
  expireStaleBookings,
} = require("../services/bookingService");

const ok = (res, message, data, status = 200) =>
  res.status(status).json({ success: true, message, data });

const fail = (res, status, message, errors = []) =>
  res.status(status).json({ success: false, message, errors });

const isValidId = (id) => mongoose.isValidObjectId(id);

const getUserId = (req) => {
  const user = req.user || {};
  const id = user._id || user.id || user.userId || req.userId;
  return id ? String(id) : null;
};
const isAdminUser = (req) => req.user?.role === "admin";

const handleError = (res, error) => {
  if (error instanceof ServiceError) {
    return fail(res, error.status, error.message, error.errors);
  }
  if (error.name === "ValidationError") {
    return fail(
      res,
      400,
      "Dữ liệu không hợp lệ",
      Object.values(error.errors).map((e) => e.message)
    );
  }
  console.error("[paymentController]", error);
  return fail(res, 500, "Lỗi máy chủ");
};

const newTransactionCode = () =>
  `TXN${Date.now()}${crypto.randomBytes(3).toString("hex").toUpperCase()}`;

const paymentData = (payment) => ({
  paymentId: String(payment._id),
  bookingId: String(payment.bookingId),
  amount: payment.amount,
  method: payment.method,
  status: payment.status,
  transactionCode: payment.transactionCode,
  paidAt: payment.paidAt,
});

const payMock = async (req, res) => {
  try {
    const userId = getUserId(req);
    if (!userId) return fail(res, 401, "Chưa đăng nhập");

    const { bookingId, method = "mock", result } = req.body || {};

    if (!isValidId(bookingId)) return fail(res, 400, "bookingId không hợp lệ");
    if (!Payment.METHODS.includes(method)) {
      return fail(res, 400, "Phương thức thanh toán không hợp lệ", [
        `method phải là một trong: ${Payment.METHODS.join(", ")}`,
      ]);
    }
    if (!["success", "failed"].includes(result)) {
      return fail(res, 400, "result chỉ nhận giá trị success hoặc failed");
    }

    const booking = await Booking.findById(bookingId);
    if (!booking) return fail(res, 404, "Không tìm thấy đơn đặt vé");
    if (String(booking.userId) !== userId) {
      return fail(res, 403, "Đơn này không thuộc tài khoản của bạn");
    }

    if (booking.status === "pending_payment" && booking.expiresAt.getTime() <= Date.now()) {
      await expireStaleBookings({ _id: booking._id });
      return fail(res, 409, "Đơn đặt vé đã hết hạn thanh toán");
    }

    if (booking.status === "confirmed") return fail(res, 409, "Đơn này đã được thanh toán");
    if (booking.status !== "pending_payment") {
      return fail(res, 409, "Đơn đặt vé đã bị hủy hoặc hết hạn thanh toán");
    }

    if (result === "failed") {
      const cancelled = await Booking.findOneAndUpdate(
        { _id: booking._id, status: "pending_payment" },
        { $set: { status: "cancelled" } },
        { new: true }
      );
      if (!cancelled) return fail(res, 409, "Trạng thái đơn vừa thay đổi, vui lòng tải lại");

      await releaseSeats(cancelled);
      const payment = await Payment.create({
        bookingId: booking._id,
        userId,
        amount: booking.totalAmount,
        method,
        status: "failed",
        transactionCode: newTransactionCode(),
        paidAt: null,
      });

      return ok(res, "Payment failed", paymentData(payment));
    }

    const confirmed = await Booking.findOneAndUpdate(
      { _id: booking._id, userId, status: "pending_payment", expiresAt: { $gt: new Date() } },
      { $set: { status: "confirmed" } },
      { new: true }
    );
    if (!confirmed) {
      return fail(res, 409, "Đơn đã hết hạn hoặc đã được xử lý, vui lòng tải lại");
    }

    try {
      const seatsOk = await confirmSeats(confirmed);
      if (!seatsOk) {
        await Booking.updateOne({ _id: confirmed._id }, { $set: { status: "cancelled" } });
        await releaseSeats(confirmed);
        return fail(res, 409, "Ghế không còn được giữ, vui lòng đặt lại");
      }

      const payment = await Payment.create({
        bookingId: confirmed._id,
        userId,
        amount: confirmed.totalAmount,
        method,
        status: "success",
        transactionCode: newTransactionCode(),
        paidAt: new Date(),
      });

      return ok(res, "Payment successfully", paymentData(payment));
    } catch (error) {
      await Booking.updateOne(
        { _id: confirmed._id, status: "confirmed" },
        { $set: { status: "pending_payment" } }
      );
      throw error;
    }
  } catch (error) {
    return handleError(res, error);
  }
};

const getPaymentById = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) return fail(res, 400, "ID thanh toán không hợp lệ");

    const payment = await Payment.findById(req.params.id);
    if (!payment) return fail(res, 404, "Không tìm thấy thanh toán");

    if (!isAdminUser(req) && String(payment.userId) !== getUserId(req)) {
      return fail(res, 403, "Bạn không có quyền xem thanh toán này");
    }

    return ok(res, "Get payment successfully", paymentData(payment));
  } catch (error) {
    return handleError(res, error);
  }
};

module.exports = { payMock, getPaymentById };
