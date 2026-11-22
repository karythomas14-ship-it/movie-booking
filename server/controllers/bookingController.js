const mongoose = require("mongoose");
const Booking = require("../models/Booking");
const Payment = require("../models/Payment");
const Showtime = require("../models/Showtime");
const {
  CANCEL_BEFORE_HOURS,
  HOUR,
  ServiceError,
  hasModel,
  createBookingAndHoldSeats,
  releaseSeats,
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
  console.error("[bookingController]", error);
  return fail(res, 500, "Lỗi máy chủ");
};

const idOf = (value) => {
  if (!value) return null;
  return String(mongoose.isObjectIdOrHexString(value) ? value : value._id);
};
const populatedOrNull = (value) =>
  value && !mongoose.isObjectIdOrHexString(value) ? value : null;

const ticketCodeOf = (id) => `MB${String(id).slice(-8).toUpperCase()}`;

const buildPopulate = ({ withUser = false } = {}) => {
  const nested = [{ path: "roomId", select: "name roomType" }];
  if (hasModel("Movie")) {
    nested.push({ path: "movieId", select: "title posterUrl duration ageRating genre" });
  }
  if (hasModel("Cinema")) {
    nested.push({ path: "cinemaId", select: "name address city phone" });
  }
  const populate = [
    { path: "showtimeId", select: "-seats", populate: nested },
  ];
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
      }
    : null;

const serializeBooking = (booking, payment = null) => {
  const obj = booking.toObject ? booking.toObject() : booking;
  const user = populatedOrNull(obj.userId);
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
    totalAmount: obj.totalAmount,
    status: obj.status,
    expiresAt: obj.expiresAt,
    createdAt: obj.createdAt,
    updatedAt: obj.updatedAt,
    payment: serializePayment(payment),
  };
};

const loadPaymentMap = async (bookingIds) => {
  if (bookingIds.length === 0) return new Map();
  const payments = await Payment.find({ bookingId: { $in: bookingIds } }).sort({ createdAt: 1 });
  const map = new Map();
  payments.forEach((payment) => {
    const key = String(payment.bookingId);
    const current = map.get(key);
    if (!current || current.status !== "success") map.set(key, payment);
  });
  return map;
};

const serializeMany = async (bookings) => {
  const paymentMap = await loadPaymentMap(bookings.map((b) => b._id));
  return bookings.map((b) => serializeBooking(b, paymentMap.get(String(b._id))));
};

const createBooking = async (req, res) => {
  try {
    const userId = getUserId(req);
    if (!userId) return fail(res, 401, "Chưa đăng nhập");

    const { showtimeId, seats } = req.body || {};
    if (!isValidId(showtimeId)) return fail(res, 400, "showtimeId không hợp lệ");

    const booking = await createBookingAndHoldSeats({ userId, showtimeId, seats });
    return ok(res, "Booking created successfully", serializeBooking(booking), 201);
  } catch (error) {
    return handleError(res, error);
  }
};

const getMyBookings = async (req, res) => {
  try {
    const userId = getUserId(req);
    if (!userId) return fail(res, 401, "Chưa đăng nhập");

    await expireStaleBookings({ userId });

    const filter = { userId };
    if (req.query.status && Booking.STATUSES.includes(req.query.status)) {
      filter.status = req.query.status;
    }

    const bookings = await Booking.find(filter).sort({ createdAt: -1 }).populate(buildPopulate());
    return ok(res, "Get my bookings successfully", await serializeMany(bookings));
  } catch (error) {
    return handleError(res, error);
  }
};

const getBookingById = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) return fail(res, 400, "ID đơn đặt vé không hợp lệ");

    await expireStaleBookings({ _id: req.params.id });

    const booking = await Booking.findById(req.params.id).populate(
      buildPopulate({ withUser: isAdminUser(req) })
    );
    if (!booking) return fail(res, 404, "Không tìm thấy đơn đặt vé");

    if (!isAdminUser(req) && idOf(booking.userId) !== getUserId(req)) {
      return fail(res, 403, "Bạn không có quyền xem đơn này");
    }

    const paymentMap = await loadPaymentMap([booking._id]);
    return ok(res, "Get booking successfully", serializeBooking(booking, paymentMap.get(String(booking._id))));
  } catch (error) {
    return handleError(res, error);
  }
};

const cancelBooking = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) return fail(res, 400, "ID đơn đặt vé không hợp lệ");

    const booking = await Booking.findById(req.params.id);
    if (!booking) return fail(res, 404, "Không tìm thấy đơn đặt vé");

    const admin = isAdminUser(req);
    if (!admin && String(booking.userId) !== getUserId(req)) {
      return fail(res, 403, "Bạn không có quyền hủy đơn này");
    }

    if (!["pending_payment", "confirmed"].includes(booking.status)) {
      return fail(res, 409, "Đơn này không thể hủy (đã hủy hoặc hết hạn)");
    }

    if (booking.status === "confirmed" && !admin) {
      const showtime = await Showtime.findById(booking.showtimeId).select("startTime");
      const msLeft = showtime ? showtime.startTime.getTime() - Date.now() : 0;
      if (msLeft < CANCEL_BEFORE_HOURS * HOUR) {
        return fail(
          res,
          400,
          `Chỉ được hủy vé trước giờ chiếu ít nhất ${CANCEL_BEFORE_HOURS} giờ`
        );
      }
    }

    const cancelled = await Booking.findOneAndUpdate(
      { _id: booking._id, status: booking.status },
      { $set: { status: "cancelled" } },
      { new: true }
    );
    if (!cancelled) return fail(res, 409, "Trạng thái đơn vừa thay đổi, vui lòng tải lại");

    await releaseSeats(cancelled);

    const populated = await Booking.findById(cancelled._id).populate(buildPopulate());
    const paymentMap = await loadPaymentMap([cancelled._id]);
    return ok(res, "Booking cancelled successfully", serializeBooking(populated, paymentMap.get(String(cancelled._id))));
  } catch (error) {
    return handleError(res, error);
  }
};

const getAllBookings = async (req, res) => {
  try {
    await expireStaleBookings();

    const { status, showtimeId, userId, from, to } = req.query;
    const filter = {};
    if (status && Booking.STATUSES.includes(status)) filter.status = status;
    if (showtimeId) {
      if (!isValidId(showtimeId)) return fail(res, 400, "showtimeId không hợp lệ");
      filter.showtimeId = showtimeId;
    }
    if (userId) {
      if (!isValidId(userId)) return fail(res, 400, "userId không hợp lệ");
      filter.userId = userId;
    }
    if (from || to) {
      filter.createdAt = {};
      if (from && !Number.isNaN(new Date(from).getTime())) filter.createdAt.$gte = new Date(from);
      if (to && !Number.isNaN(new Date(to).getTime())) filter.createdAt.$lte = new Date(to);
      if (Object.keys(filter.createdAt).length === 0) delete filter.createdAt;
    }

    const bookings = await Booking.find(filter)
      .sort({ createdAt: -1 })
      .limit(500)
      .populate(buildPopulate({ withUser: true }));
    return ok(res, "Get bookings successfully", await serializeMany(bookings));
  } catch (error) {
    return handleError(res, error);
  }
};

module.exports = {
  createBooking,
  getMyBookings,
  getBookingById,
  cancelBooking,
  getAllBookings,
};
