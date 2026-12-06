// TV4
// Nhận yêu cầu thanh toán: thanh toán mock, tạo link VNPay, nhận kết quả VNPay (Return URL và IPN)
const mongoose = require("mongoose");
const Booking = require("../models/Booking");
const Payment = require("../models/Payment");
const {
  ServiceError,
  releaseBookingResources,
  expireStaleBookings,
} = require("../services/bookingService");
const {
  newTransactionCode,
  confirmBookingAfterPayment,
  afterBookingConfirmed,
  supersedePendingPayments,
  settleVnpayCallback,
} = require("../services/paymentService");
const {
  VNPAY_MIN_AMOUNT,
  VNPAY_MAX_AMOUNT,
  isVnpayConfigured,
  buildPaymentUrl,
} = require("../services/vnpayService");
const { ticketCodeOf } = require("../utils/ticketUtils");
const { sendSuccess, sendError } = require("../utils/apiResponse");

const VNPAY_BANK_CODES = ["", "VNPAYQR", "VNBANK", "INTCARD"];
const MIN_VNPAY_WINDOW_MS = 60 * 1000;

const isMockAllowed = () => process.env.ALLOW_MOCK_PAYMENT !== "false";

const isValidId = (id) => mongoose.isValidObjectId(id);

const getUserId = (req) => {
  const user = req.user || {};
  const id = user._id || user.id || user.userId || req.userId;
  return id ? String(id) : null;
};

const isAdminUser = (req) => req.user?.role === "admin";

const handleError = (res, error) => {
  if (error instanceof ServiceError) {
    return sendError(res, error.message, error.status, error.errors.length ? error.errors : null);
  }
  if (error.name === "ValidationError") {
    return sendError(
      res,
      "Dữ liệu không hợp lệ",
      400,
      Object.values(error.errors).map((e) => e.message)
    );
  }
  console.error("[paymentController]", error);
  return sendError(res, "Lỗi máy chủ", 500);
};

const paymentData = (payment) => ({
  paymentId: String(payment._id),
  bookingId: String(payment.bookingId),
  amount: payment.amount,
  method: payment.method,
  status: payment.status,
  transactionCode: payment.transactionCode,
  paidAt: payment.paidAt,
});

const getClientUrl = () => (process.env.CLIENT_URL || "http://localhost:5173").split(",")[0].trim();

const getPaymentConfig = (req, res) =>
  sendSuccess(
    res,
    { vnpayEnabled: isVnpayConfigured(), mockEnabled: isMockAllowed() },
    "Lấy cấu hình thanh toán thành công"
  );

const loadPayableBooking = async (bookingId, userId) => {
  if (!isValidId(bookingId)) throw new ServiceError(400, "bookingId không hợp lệ");

  const booking = await Booking.findById(bookingId);
  if (!booking) throw new ServiceError(404, "Không tìm thấy đơn đặt vé");
  if (String(booking.userId) !== userId) {
    throw new ServiceError(403, "Đơn này không thuộc tài khoản của bạn");
  }

  if (booking.status === "pending_payment" && booking.expiresAt.getTime() <= Date.now()) {
    await expireStaleBookings({ _id: booking._id });
    throw new ServiceError(409, "Đơn đặt vé đã hết hạn thanh toán");
  }
  if (booking.status === "confirmed") throw new ServiceError(409, "Đơn này đã được thanh toán");
  if (booking.status !== "pending_payment") {
    throw new ServiceError(409, "Đơn đặt vé đã bị hủy hoặc hết hạn thanh toán");
  }
  return booking;
};

const payMock = async (req, res) => {
  try {
    if (!isMockAllowed()) return sendError(res, "Thanh toán mô phỏng đã bị tắt", 403);

    const userId = getUserId(req);
    if (!userId) return sendError(res, "Chưa đăng nhập", 401);

    const { bookingId, method = "mock", result } = req.body || {};

    if (!Payment.METHODS.includes(method)) {
      return sendError(res, "Phương thức thanh toán không hợp lệ", 400, [
        `method phải là một trong: ${Payment.METHODS.join(", ")}`,
      ]);
    }
    if (method === "vnpay") {
      return sendError(res, "Vui lòng dùng luồng thanh toán VNPay", 400);
    }
    if (!["success", "failed"].includes(result)) {
      return sendError(res, "result chỉ nhận giá trị success hoặc failed", 400);
    }

    const booking = await loadPayableBooking(bookingId, userId);

    if (result === "failed") {
      const cancelled = await Booking.findOneAndUpdate(
        { _id: booking._id, status: "pending_payment" },
        { $set: { status: "cancelled", cancelledAt: new Date(), cancelReason: "Thanh toán thất bại" } },
        { new: true }
      );
      if (!cancelled) {
        return sendError(res, "Trạng thái đơn vừa thay đổi, vui lòng tải lại", 409);
      }

      await releaseBookingResources(cancelled);
      await supersedePendingPayments(booking._id);
      const payment = await Payment.create({
        bookingId: booking._id,
        userId,
        amount: booking.totalAmount,
        method,
        status: "failed",
        transactionCode: newTransactionCode(),
        paidAt: null,
      });

      return sendSuccess(res, paymentData(payment), "Thanh toán thất bại");
    }

    const outcome = await confirmBookingAfterPayment(booking, { enforceExpiry: true });
    if (outcome.outcome === "already_confirmed") {
      return sendError(res, "Đơn này đã được thanh toán", 409);
    }
    if (outcome.outcome !== "confirmed") {
      return sendError(res, "Đơn đã hết hạn hoặc ghế không còn được giữ, vui lòng đặt lại", 409);
    }

    const payment = await Payment.create({
      bookingId: booking._id,
      userId,
      amount: outcome.booking.totalAmount,
      method,
      status: "success",
      transactionCode: newTransactionCode(),
      paidAt: new Date(),
    });
    await supersedePendingPayments(booking._id, payment._id);
    await afterBookingConfirmed(outcome.booking);

    return sendSuccess(res, paymentData(payment), "Thanh toán thành công");
  } catch (error) {
    return handleError(res, error);
  }
};

const createVnpayPayment = async (req, res) => {
  try {
    if (!isVnpayConfigured()) {
      return sendError(res, "Máy chủ chưa cấu hình cổng thanh toán VNPay", 503);
    }

    const userId = getUserId(req);
    if (!userId) return sendError(res, "Chưa đăng nhập", 401);

    const { bookingId, bankCode = "" } = req.body || {};
    if (!VNPAY_BANK_CODES.includes(bankCode)) {
      return sendError(res, "Phương thức ngân hàng không hợp lệ", 400);
    }

    const booking = await loadPayableBooking(bookingId, userId);

    if (booking.totalAmount < VNPAY_MIN_AMOUNT || booking.totalAmount > VNPAY_MAX_AMOUNT) {
      return sendError(res, "Số tiền đơn hàng không nằm trong hạn mức thanh toán VNPay", 400);
    }
    if (booking.expiresAt.getTime() - Date.now() < MIN_VNPAY_WINDOW_MS) {
      return sendError(res, "Đơn sắp hết hạn giữ ghế, vui lòng đặt lại", 409);
    }

    await supersedePendingPayments(booking._id);
    const payment = await Payment.create({
      bookingId: booking._id,
      userId,
      amount: booking.totalAmount,
      method: "vnpay",
      status: "pending",
      transactionCode: newTransactionCode("MB"),
    });

    const paymentUrl = buildPaymentUrl({
      amount: payment.amount,
      txnRef: payment.transactionCode,
      orderInfo: `Thanh toan ve xem phim ${ticketCodeOf(booking._id)}`,
      ipAddress: req.headers["x-forwarded-for"] || req.socket?.remoteAddress,
      expireDate: booking.expiresAt,
      bankCode,
    });

    return sendSuccess(
      res,
      { paymentUrl, paymentId: String(payment._id), transactionCode: payment.transactionCode },
      "Tạo liên kết thanh toán VNPay thành công"
    );
  } catch (error) {
    return handleError(res, error);
  }
};

const vnpayReturn = async (req, res) => {
  const clientUrl = getClientUrl();
  try {
    const result = await settleVnpayCallback(req.query);
    if (!result.bookingId) {
      return res.redirect(`${clientUrl}/booking-history?payment=${result.status}`);
    }
    const query = new URLSearchParams({
      status: result.status,
      code: result.responseCode || "",
    });
    return res.redirect(`${clientUrl}/payment/result/${result.bookingId}?${query.toString()}`);
  } catch (error) {
    console.error("[paymentController] vnpayReturn", error);
    return res.redirect(`${clientUrl}/booking-history?payment=error`);
  }
};

const vnpayIpn = async (req, res) => {
  try {
    const result = await settleVnpayCallback(req.query);
    return res.status(200).json({ RspCode: result.rspCode, Message: result.message });
  } catch (error) {
    console.error("[paymentController] vnpayIpn", error);
    return res.status(200).json({ RspCode: "99", Message: "Unknown error" });
  }
};

const getPaymentById = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) return sendError(res, "ID thanh toán không hợp lệ", 400);

    const payment = await Payment.findById(req.params.id);
    if (!payment) return sendError(res, "Không tìm thấy thanh toán", 404);

    if (!isAdminUser(req) && String(payment.userId) !== getUserId(req)) {
      return sendError(res, "Bạn không có quyền xem thanh toán này", 403);
    }

    return sendSuccess(res, paymentData(payment), "Lấy thông tin thanh toán thành công");
  } catch (error) {
    return handleError(res, error);
  }
};

module.exports = {
  getPaymentConfig,
  payMock,
  createVnpayPayment,
  vnpayReturn,
  vnpayIpn,
  getPaymentById,
};
