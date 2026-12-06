// TV4
// Nhận yêu cầu về đơn: báo giá, tạo đơn, xem đơn, hủy, soát vé, gửi lại email
const mongoose = require("mongoose");
const Booking = require("../models/Booking");
const Payment = require("../models/Payment");
const Showtime = require("../models/Showtime");
const User = require("../models/User");
const {
  CANCEL_BEFORE_HOURS,
  HOUR,
  ServiceError,
  hasModel,
  previewBooking,
  createBookingAndHoldSeats,
  releaseBookingResources,
  expireStaleBookings,
} = require("../services/bookingService");
const { serializeQuote } = require("../services/orderPricingService");
const { sendTicketEmail } = require("../services/ticketEmailService");
const { sendSuccess, sendError, sendPaginated, parsePagination } = require("../utils/apiResponse");
const {
  ticketCodeOf,
  buildQrPayload,
  parseTicketInput,
  generateQrDataUrl,
} = require("../utils/ticketUtils");

const CHECKIN_EARLY_MINUTES = () => {
  const value = Number(process.env.CHECKIN_EARLY_MINUTES);
  return Number.isFinite(value) && value >= 0 ? value : 120;
};

const isValidId = (id) => mongoose.isValidObjectId(id);

const getUserId = (req) => {
  const user = req.user || {};
  const id = user._id || user.id || user.userId || req.userId;
  return id ? String(id) : null;
};

const isAdminUser = (req) => req.user?.role === "admin";

const escapeRegex = (text) => String(text).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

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
  console.error("[bookingController]", error);
  return sendError(res, "Lỗi máy chủ", 500);
};

const idOf = (value) => {
  if (!value) return null;
  return String(mongoose.isObjectIdOrHexString(value) ? value : value._id);
};

const populatedOrNull = (value) =>
  value && !mongoose.isObjectIdOrHexString(value) ? value : null;

const buildPopulate = ({ withUser = false } = {}) => {
  const nested = [{ path: "roomId", select: "name roomType" }];
  if (hasModel("Movie")) {
    nested.push({ path: "movieId", select: "title posterUrl duration ageRating genre" });
  }
  if (hasModel("Cinema")) {
    nested.push({ path: "cinemaId", select: "name address city phone" });
  }
  const populate = [{ path: "showtimeId", select: "-seats", populate: nested }];
  if (withUser && hasModel("User")) {
    populate.push({ path: "userId", select: "fullName email phone" });
  }
  return populate;
};

const serializeShowtime = (value) => {
  const showtime = populatedOrNull(value);
  if (!showtime) return null;
  return {
    _id: String(showtime._id),
    startTime: showtime.startTime,
    endTime: showtime.endTime,
    status: showtime.status,
    movie: populatedOrNull(showtime.movieId),
    cinema: populatedOrNull(showtime.cinemaId),
    room: populatedOrNull(showtime.roomId),
  };
};

const serializePayment = (payment) =>
  payment
    ? {
        _id: String(payment._id),
        method: payment.method,
        status: payment.status,
        amount: payment.amount,
        transactionCode: payment.transactionCode,
        paidAt: payment.paidAt,
        refundedAt: payment.refundedAt,
      }
    : null;

const serializeBooking = (booking, payment = null) => {
  const obj = booking.toObject ? booking.toObject() : booking;
  const user = populatedOrNull(obj.userId);
  const combos = (obj.combos || []).map((combo) => ({
    comboId: combo.comboId ? String(combo.comboId) : null,
    name: combo.name,
    price: combo.price,
    quantity: combo.quantity,
  }));
  const comboTotal = combos.reduce((sum, combo) => sum + combo.price * combo.quantity, 0);
  const discountAmount = obj.discountAmount || 0;

  return {
    _id: String(obj._id),
    bookingId: String(obj._id),
    ticketCode: ticketCodeOf(obj._id),
    userId: idOf(obj.userId),
    user: user
      ? { _id: String(user._id), fullName: user.fullName, email: user.email, phone: user.phone }
      : null,
    showtimeId: idOf(obj.showtimeId),
    showtime: serializeShowtime(obj.showtimeId),
    seats: obj.seats,
    seatsAmount: obj.totalAmount + discountAmount - comboTotal,
    combos,
    comboTotal,
    voucherCode: obj.voucherCode || "",
    discountAmount,
    pointsEarned: obj.pointsEarned || 0,
    totalAmount: obj.totalAmount,
    status: obj.status,
    expiresAt: obj.expiresAt,
    checkedInAt: obj.checkedInAt || null,
    cancelReason: obj.cancelReason || "",
    cancelledAt: obj.cancelledAt || null,
    refundedAmount: obj.refundedAmount || 0,
    refundedAt: obj.refundedAt || null,
    createdAt: obj.createdAt,
    updatedAt: obj.updatedAt,
    payment: serializePayment(payment),
  };
};

const loadPaymentMap = async (bookingIds) => {
  if (bookingIds.length === 0) return new Map();
  const payments = await Payment.find({ bookingId: { $in: bookingIds } }).sort({ createdAt: 1 });
  const map = new Map();
  const settled = ["success", "refunded"];
  payments.forEach((payment) => {
    const key = String(payment.bookingId);
    const current = map.get(key);
    if (!current || !settled.includes(current.status)) map.set(key, payment);
  });
  return map;
};

const serializeMany = async (bookings) => {
  const paymentMap = await loadPaymentMap(bookings.map((b) => b._id));
  return bookings.map((b) => serializeBooking(b, paymentMap.get(String(b._id))));
};

const serializeOne = async (booking) => {
  const paymentMap = await loadPaymentMap([booking._id]);
  return serializeBooking(booking, paymentMap.get(String(booking._id)));
};

const quoteBooking = async (req, res) => {
  try {
    const userId = getUserId(req);
    if (!userId) return sendError(res, "Chưa đăng nhập", 401);

    const { showtimeId, seats, combos, voucherCode } = req.body || {};
    if (!isValidId(showtimeId)) return sendError(res, "showtimeId không hợp lệ", 400);

    const quote = await previewBooking({ userId, showtimeId, seats, combos, voucherCode });
    return sendSuccess(res, serializeQuote(quote), "Tính giá đơn đặt vé thành công");
  } catch (error) {
    return handleError(res, error);
  }
};

const createBooking = async (req, res) => {
  try {
    const userId = getUserId(req);
    if (!userId) return sendError(res, "Chưa đăng nhập", 401);

    const { showtimeId, seats, combos, voucherCode } = req.body || {};
    if (!isValidId(showtimeId)) return sendError(res, "showtimeId không hợp lệ", 400);

    const booking = await createBookingAndHoldSeats({
      userId,
      showtimeId,
      seats,
      combos,
      voucherCode,
    });
    return sendSuccess(res, serializeBooking(booking), "Đặt vé thành công, ghế đang được giữ", 201);
  } catch (error) {
    return handleError(res, error);
  }
};

const getMyBookings = async (req, res) => {
  try {
    const userId = getUserId(req);
    if (!userId) return sendError(res, "Chưa đăng nhập", 401);

    await expireStaleBookings({ userId });

    const filter = { userId };
    if (req.query.status && Booking.STATUSES.includes(req.query.status)) {
      filter.status = req.query.status;
    }

    const bookings = await Booking.find(filter).sort({ createdAt: -1 }).populate(buildPopulate());
    return sendSuccess(res, await serializeMany(bookings), "Lấy lịch sử đặt vé thành công");
  } catch (error) {
    return handleError(res, error);
  }
};

const getBookingById = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) return sendError(res, "ID đơn đặt vé không hợp lệ", 400);

    await expireStaleBookings({ _id: req.params.id });

    const booking = await Booking.findById(req.params.id).populate(
      buildPopulate({ withUser: isAdminUser(req) })
    );
    if (!booking) return sendError(res, "Không tìm thấy đơn đặt vé", 404);

    if (!isAdminUser(req) && idOf(booking.userId) !== getUserId(req)) {
      return sendError(res, "Bạn không có quyền xem đơn này", 403);
    }

    const data = await serializeOne(booking);
    if (booking.status === "confirmed") {
      data.qrPayload = buildQrPayload(booking._id);
      data.qrCode = await generateQrDataUrl(booking._id);
    }
    return sendSuccess(res, data, "Lấy thông tin đơn đặt vé thành công");
  } catch (error) {
    return handleError(res, error);
  }
};

const cancelBooking = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) return sendError(res, "ID đơn đặt vé không hợp lệ", 400);

    const booking = await Booking.findById(req.params.id);
    if (!booking) return sendError(res, "Không tìm thấy đơn đặt vé", 404);

    const admin = isAdminUser(req);
    if (!admin && String(booking.userId) !== getUserId(req)) {
      return sendError(res, "Bạn không có quyền hủy đơn này", 403);
    }

    if (!["pending_payment", "confirmed"].includes(booking.status)) {
      return sendError(res, "Đơn này không thể hủy (đã hủy hoặc hết hạn)", 409);
    }

    if (booking.checkedInAt) {
      return sendError(res, "Vé đã được soát, không thể hủy hoặc hoàn tiền", 409);
    }

    if (booking.status === "confirmed" && !admin) {
      const showtime = await Showtime.findById(booking.showtimeId).select("startTime");
      const msLeft = showtime ? showtime.startTime.getTime() - Date.now() : 0;
      if (msLeft < CANCEL_BEFORE_HOURS * HOUR) {
        return sendError(
          res,
          `Chỉ được hủy vé trước giờ chiếu ít nhất ${CANCEL_BEFORE_HOURS} giờ`,
          400
        );
      }
    }

    const reason = String(req.body?.reason || "").trim().slice(0, 300);
    const wasConfirmed = booking.status === "confirmed";
    const now = new Date();

    const cancelled = await Booking.findOneAndUpdate(
      { _id: booking._id, status: booking.status, checkedInAt: null },
      { $set: { status: "cancelled", cancelReason: reason, cancelledAt: now } },
      { new: true }
    );
    if (!cancelled) {
      return sendError(res, "Trạng thái đơn vừa thay đổi, vui lòng tải lại", 409);
    }

    await releaseBookingResources(cancelled);

    if (wasConfirmed) {
      const payment = await Payment.findOneAndUpdate(
        { bookingId: cancelled._id, status: "success" },
        { $set: { status: "refunded", refundedAt: now } },
        { new: true }
      );
      await Booking.updateOne(
        { _id: cancelled._id },
        { $set: { refundedAmount: payment ? payment.amount : cancelled.totalAmount, refundedAt: now } }
      );
    }

    const populated = await Booking.findById(cancelled._id).populate(
      buildPopulate({ withUser: admin })
    );
    return sendSuccess(
      res,
      await serializeOne(populated),
      wasConfirmed ? "Đã hủy vé và hoàn tiền" : "Đã hủy đơn đặt vé"
    );
  } catch (error) {
    return handleError(res, error);
  }
};

const buildSearchFilter = async (search) => {
  const text = String(search || "").trim();
  if (!text) return null;

  const clauses = [];
  const codeMatch = text.toUpperCase().replace(/^MB/, "");
  if (/^[A-F0-9]{4,24}$/.test(codeMatch)) {
    clauses.push({
      $expr: {
        $regexMatch: { input: { $toString: "$_id" }, regex: `${codeMatch.toLowerCase()}$` },
      },
    });
  }
  if (isValidId(text) && text.length === 24) clauses.push({ _id: text });

  const regex = new RegExp(escapeRegex(text), "i");
  const users = await User.find({ $or: [{ fullName: regex }, { email: regex }, { phone: regex }] })
    .select("_id")
    .limit(200);
  if (users.length > 0) clauses.push({ userId: { $in: users.map((user) => user._id) } });
  clauses.push({ voucherCode: text.toUpperCase() });

  return { $or: clauses };
};

const parseDateBoundary = (value, endOfDay) => {
  if (!value) return null;
  const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T${endOfDay ? "23:59:59.999" : "00:00:00.000"}+07:00` : value);
  return Number.isNaN(date.getTime()) ? null : date;
};

const getAllBookings = async (req, res) => {
  try {
    await expireStaleBookings();

    const { status, showtimeId, userId, from, to, search } = req.query;
    const { page, limit, skip } = parsePagination(req.query);
    const filter = {};

    if (status && Booking.STATUSES.includes(status)) filter.status = status;
    if (showtimeId) {
      if (!isValidId(showtimeId)) return sendError(res, "showtimeId không hợp lệ", 400);
      filter.showtimeId = showtimeId;
    }
    if (userId) {
      if (!isValidId(userId)) return sendError(res, "userId không hợp lệ", 400);
      filter.userId = userId;
    }

    const fromDate = parseDateBoundary(from, false);
    const toDate = parseDateBoundary(to, true);
    if (fromDate || toDate) {
      filter.createdAt = {};
      if (fromDate) filter.createdAt.$gte = fromDate;
      if (toDate) filter.createdAt.$lte = toDate;
    }

    const searchFilter = await buildSearchFilter(search);
    const finalFilter = searchFilter ? { $and: [filter, searchFilter] } : filter;

    const [bookings, total] = await Promise.all([
      Booking.find(finalFilter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate(buildPopulate({ withUser: true })),
      Booking.countDocuments(finalFilter),
    ]);

    return sendPaginated(
      res,
      await serializeMany(bookings),
      { total, page, limit },
      "Lấy danh sách đơn đặt vé thành công"
    );
  } catch (error) {
    return handleError(res, error);
  }
};

const findBookingByTicketInput = async (raw) => {
  const parsed = parseTicketInput(raw);
  if (parsed.kind === "invalid") throw new ServiceError(400, parsed.reason);

  if (parsed.kind === "qr") {
    return Booking.findById(parsed.bookingId).populate(buildPopulate({ withUser: true }));
  }

  const matches = await Booking.find({
    $expr: { $regexMatch: { input: { $toString: "$_id" }, regex: `${parsed.suffix}$` } },
  })
    .limit(2)
    .populate(buildPopulate({ withUser: true }));
  if (matches.length > 1) {
    throw new ServiceError(409, "Mã vé bị trùng, vui lòng quét mã QR để soát vé");
  }
  return matches[0] || null;
};

const evaluateTicket = (booking) => {
  const showtime = populatedOrNull(booking.showtimeId);
  const now = Date.now();

  if (booking.status === "pending_payment") return { valid: false, reason: "Đơn chưa được thanh toán" };
  if (booking.status === "expired") return { valid: false, reason: "Đơn đã hết hạn thanh toán" };
  if (booking.status === "cancelled") {
    return {
      valid: false,
      reason: booking.refundedAt ? "Vé đã được hoàn tiền" : "Vé đã bị hủy",
    };
  }
  if (booking.checkedInAt) return { valid: false, reason: "Vé đã được soát trước đó", alreadyCheckedIn: true };
  if (!showtime) return { valid: false, reason: "Không tìm thấy suất chiếu của vé" };
  if (showtime.status === "cancelled") return { valid: false, reason: "Suất chiếu đã bị hủy" };
  if (new Date(showtime.endTime).getTime() < now) {
    return { valid: false, reason: "Suất chiếu đã kết thúc" };
  }
  const earlyMs = CHECKIN_EARLY_MINUTES() * 60 * 1000;
  if (new Date(showtime.startTime).getTime() - now > earlyMs) {
    return {
      valid: false,
      reason: `Chưa đến giờ soát vé (mở trước giờ chiếu ${CHECKIN_EARLY_MINUTES()} phút)`,
      tooEarly: true,
    };
  }
  return { valid: true, reason: "" };
};

const verifyTicket = async (req, res) => {
  try {
    const booking = await findBookingByTicketInput(req.body?.code);
    if (!booking) return sendError(res, "Không tìm thấy vé tương ứng với mã này", 404);

    const data = await serializeOne(booking);
    return sendSuccess(res, { ...data, check: evaluateTicket(booking) }, "Kiểm tra vé thành công");
  } catch (error) {
    return handleError(res, error);
  }
};

const checkInTicket = async (req, res) => {
  try {
    const booking = await findBookingByTicketInput(req.body?.code);
    if (!booking) return sendError(res, "Không tìm thấy vé tương ứng với mã này", 404);

    const check = evaluateTicket(booking);
    if (!check.valid) return sendError(res, check.reason, 409);

    const updated = await Booking.findOneAndUpdate(
      { _id: booking._id, status: "confirmed", checkedInAt: null },
      { $set: { checkedInAt: new Date(), checkedInBy: getUserId(req) } },
      { new: true }
    ).populate(buildPopulate({ withUser: true }));
    if (!updated) return sendError(res, "Vé vừa được soát hoặc thay đổi trạng thái", 409);

    const data = await serializeOne(updated);
    return sendSuccess(res, { ...data, check: { valid: false, reason: "Vé đã được soát", alreadyCheckedIn: true } }, "Soát vé thành công");
  } catch (error) {
    return handleError(res, error);
  }
};

const resendTicketEmail = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) return sendError(res, "ID đơn đặt vé không hợp lệ", 400);

    const booking = await Booking.findById(req.params.id).select("userId status");
    if (!booking) return sendError(res, "Không tìm thấy đơn đặt vé", 404);
    if (!isAdminUser(req) && String(booking.userId) !== getUserId(req)) {
      return sendError(res, "Bạn không có quyền gửi email cho đơn này", 403);
    }
    if (booking.status !== "confirmed") {
      return sendError(res, "Chỉ gửi email cho đơn đã thanh toán", 409);
    }

    const result = await sendTicketEmail(booking._id);
    if (result.sent) return sendSuccess(res, { sent: true }, "Đã gửi email vé điện tử");
    return sendError(res, result.reason || "Không gửi được email", result.skipped ? 503 : 502);
  } catch (error) {
    return handleError(res, error);
  }
};

module.exports = {
  quoteBooking,
  createBooking,
  getMyBookings,
  getBookingById,
  cancelBooking,
  getAllBookings,
  verifyTicket,
  checkInTicket,
  resendTicketEmail,
};
