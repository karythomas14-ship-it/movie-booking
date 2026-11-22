const mongoose = require("mongoose");
const Showtime = require("../models/Showtime");
const Booking = require("../models/Booking");
const { effectiveSeatStatus } = require("../utils/seatUtils");

const HOLD_MINUTES = 10;
const CANCEL_BEFORE_HOURS = 2;
const MAX_SEATS_PER_BOOKING = 8;
const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;

class ServiceError extends Error {
  constructor(status, message, errors = []) {
    super(message);
    this.name = "ServiceError";
    this.status = status;
    this.errors = errors;
  }
}

["User", "Movie", "Cinema", "Room"].forEach((name) => {
  try {
    require(`../models/${name}`);
  } catch (error) {
  }
});

const hasModel = (name) => Boolean(mongoose.models[name]);

const seatFreeCondition = (code, now) => ({
  seats: {
    $elemMatch: {
      seatCode: code,
      $or: [
        { status: "available" },
        { status: "held", holdExpiresAt: { $lte: now } },
      ],
    },
  },
});

const normalizeSeatCodes = (seats) => {
  if (!Array.isArray(seats) || seats.length === 0) {
    throw new ServiceError(400, "Vui lòng chọn ít nhất 1 ghế", ["seats là bắt buộc"]);
  }
  const codes = [
    ...new Set(
      seats.map((code) => String(code || "").trim().toUpperCase()).filter(Boolean)
    ),
  ];
  if (codes.length === 0) {
    throw new ServiceError(400, "Mã ghế không hợp lệ");
  }
  if (codes.length > MAX_SEATS_PER_BOOKING) {
    throw new ServiceError(400, `Chỉ được đặt tối đa ${MAX_SEATS_PER_BOOKING} ghế mỗi đơn`);
  }
  return codes;
};

const releaseSeats = (booking) =>
  Showtime.updateOne(
    { _id: booking.showtimeId },
    {
      $set: {
        "seats.$[s].status": "available",
        "seats.$[s].bookingId": null,
        "seats.$[s].holdExpiresAt": null,
      },
    },
    {
      arrayFilters: [
        { "s.seatCode": { $in: booking.seats }, "s.bookingId": booking._id },
      ],
    }
  );

const confirmSeats = async (booking) => {
  const result = await Showtime.updateOne(
    {
      _id: booking.showtimeId,
      $and: booking.seats.map((code) => ({
        seats: {
          $elemMatch: { seatCode: code, status: "held", bookingId: booking._id },
        },
      })),
    },
    {
      $set: {
        "seats.$[s].status": "booked",
        "seats.$[s].holdExpiresAt": null,
      },
    },
    {
      arrayFilters: [
        {
          "s.seatCode": { $in: booking.seats },
          "s.bookingId": booking._id,
          "s.status": "held",
        },
      ],
    }
  );
  return result.matchedCount === 1;
};

const createBookingAndHoldSeats = async ({ userId, showtimeId, seats }) => {
  const codes = normalizeSeatCodes(seats);
  const now = new Date();

  const showtime = await Showtime.findById(showtimeId);
  if (!showtime) throw new ServiceError(404, "Không tìm thấy suất chiếu");
  if (showtime.status !== "active") {
    throw new ServiceError(400, "Suất chiếu đã bị hủy");
  }
  if (showtime.startTime.getTime() <= now.getTime()) {
    throw new ServiceError(400, "Suất chiếu đã bắt đầu, không thể đặt vé");
  }

  const seatByCode = new Map(showtime.seats.map((seat) => [seat.seatCode, seat]));
  const missing = codes.filter((code) => !seatByCode.has(code));
  if (missing.length > 0) {
    throw new ServiceError(400, "Ghế không tồn tại trong suất chiếu", missing);
  }

  const unavailable = codes.filter(
    (code) => effectiveSeatStatus(seatByCode.get(code), now) !== "available"
  );
  if (unavailable.length > 0) {
    throw new ServiceError(409, "One or more seats are unavailable", unavailable);
  }

  const totalAmount = codes.reduce((sum, code) => sum + seatByCode.get(code).price, 0);

  const bookingId = new mongoose.Types.ObjectId();
  const expiresAt = new Date(now.getTime() + HOLD_MINUTES * MINUTE);

  const held = await Showtime.updateOne(
    {
      _id: showtime._id,
      status: "active",
      startTime: { $gt: now },
      $and: codes.map((code) => seatFreeCondition(code, now)),
    },
    {
      $set: {
        "seats.$[s].status": "held",
        "seats.$[s].bookingId": bookingId,
        "seats.$[s].holdExpiresAt": expiresAt,
      },
    },
    { arrayFilters: [{ "s.seatCode": { $in: codes } }] }
  );

  if (held.matchedCount === 0) {
    throw new ServiceError(409, "One or more seats are unavailable");
  }

  try {
    return await Booking.create({
      _id: bookingId,
      userId,
      showtimeId: showtime._id,
      seats: codes,
      totalAmount,
      status: "pending_payment",
      expiresAt,
    });
  } catch (error) {
    await releaseSeats({ _id: bookingId, showtimeId: showtime._id, seats: codes });
    throw error;
  }
};

const expireStaleBookings = async (extraFilter = {}) => {
  const now = new Date();
  const stale = await Booking.find({
    ...extraFilter,
    status: "pending_payment",
    expiresAt: { $lte: now },
  })
    .select("_id showtimeId seats")
    .limit(200);

  let count = 0;
  for (const item of stale) {
    const claimed = await Booking.findOneAndUpdate(
      { _id: item._id, status: "pending_payment" },
      { $set: { status: "expired" } },
      { new: true }
    );
    if (claimed) {
      await releaseSeats(claimed);
      count += 1;
    }
  }
  return count;
};

const startExpirySweeper = (intervalMs = 60 * 1000) => {
  const timer = setInterval(() => {
    expireStaleBookings().catch((error) =>
      console.error("[bookingService] Lỗi dọn đơn hết hạn:", error.message)
    );
  }, intervalMs);
  if (timer.unref) timer.unref();
  return timer;
};

module.exports = {
  HOLD_MINUTES,
  CANCEL_BEFORE_HOURS,
  MAX_SEATS_PER_BOOKING,
  HOUR,
  ServiceError,
  hasModel,
  createBookingAndHoldSeats,
  releaseSeats,
  confirmSeats,
  expireStaleBookings,
  startExpirySweeper,
};
