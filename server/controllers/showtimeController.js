// =====================================================
// TV3 - Controller Suất chiếu (Showtimes) và sơ đồ ghế theo suất
// =====================================================

const mongoose = require("mongoose");
const Showtime = require("../models/Showtime");
const Room = require("../models/Room");
const {
  VIP_MULTIPLIER,
  roundPrice,
  parseSeatCode,
  buildShowtimeSeats,
  effectiveSeatStatus,
  summarizeSeats,
  hasActiveSeats,
} = require("../utils/seatUtils");

// Khoảng nghỉ dọn phòng giữa hai suất liên tiếp (phút). Đặt 0 nếu không cần.
const CLEANING_BUFFER_MINUTES = 15;
const MINUTE = 60 * 1000;
const VN_OFFSET = "+07:00"; // Lọc theo ngày tính theo giờ Việt Nam

// ---------- Helper chung ----------

const ok = (res, message, data, status = 200) =>
  res.status(status).json({ success: true, message, data });

const fail = (res, status, message, errors = []) =>
  res.status(status).json({ success: false, message, errors });

const isValidId = (id) => mongoose.isValidObjectId(id);

// Movie, Cinema do TV2 làm: chỉ dùng khi model đã được đăng ký
const getOptionalModel = (name) => mongoose.models[name] || null;

const handleError = (res, error) => {
  if (error.name === "ValidationError") {
    const errors = Object.values(error.errors).map((e) => e.message);
    return fail(res, 400, "Dữ liệu không hợp lệ", errors);
  }
  console.error("[showtimeController]", error);
  return fail(res, 500, "Lỗi máy chủ");
};

const buildPopulate = () => {
  const populate = [{ path: "roomId", select: "name roomType totalSeats" }];
  if (getOptionalModel("Movie")) {
    populate.push({
      path: "movieId",
      select: "title posterUrl duration ageRating genre status",
    });
  }
  if (getOptionalModel("Cinema")) {
    populate.push({ path: "cinemaId", select: "name address city" });
  }
  return populate;
};

const idOf = (value) => {
  if (!value) return null;
  return String(mongoose.isObjectIdOrHexString(value) ? value : value._id);
};

const populatedOrNull = (value) =>
  value && !mongoose.isObjectIdOrHexString(value) ? value : null;

// Dữ liệu trả về cho client: giữ movieId/cinemaId/roomId là chuỗi id,
// thông tin chi tiết nằm trong movie / cinema / room.
const serializeShowtime = (showtime, now = new Date()) => {
  const obj = showtime.toObject ? showtime.toObject() : showtime;
  const { seats = [], movieId, cinemaId, roomId, ...rest } = obj;
  const summary = summarizeSeats(seats, now);

  return {
    ...rest,
    movieId: idOf(movieId),
    cinemaId: idOf(cinemaId),
    roomId: idOf(roomId),
    movie: populatedOrNull(movieId),
    cinema: populatedOrNull(cinemaId),
    room: populatedOrNull(roomId),
    vipPrice: seats.find((seat) => seat.type === "vip")?.price ?? null,
    totalSeats: summary.total,
    availableSeats: summary.available,
    heldSeats: summary.held,
    bookedSeats: summary.booked,
  };
};

const parseDate = (value) => {
  if (value === undefined || value === null || value === "") return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

const parsePrice = (value) => {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : null;
};

// Tìm suất chiếu khác trong cùng phòng bị chồng giờ (có tính khoảng nghỉ dọn phòng)
const findConflict = ({ roomId, startTime, endTime, excludeId }) => {
  const buffer = CLEANING_BUFFER_MINUTES * MINUTE;
  const filter = {
    roomId,
    status: "active",
    startTime: { $lt: new Date(endTime.getTime() + buffer) },
    endTime: { $gt: new Date(startTime.getTime() - buffer) },
  };
  if (excludeId) filter._id = { $ne: excludeId };
  return Showtime.findOne(filter).select("startTime endTime");
};

const formatTime = (date) =>
  new Date(date).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" });

const conflictMessage = (conflict) =>
  `Phòng đã có suất chiếu từ ${formatTime(conflict.startTime)} đến ${formatTime(
    conflict.endTime
  )} (đã tính ${CLEANING_BUFFER_MINUTES} phút dọn phòng)`;

// Lấy phim và thời lượng. Nếu chưa có model Movie (TV2 chưa xong) thì dùng body.duration
const resolveMovie = async (movieId, fallbackDuration) => {
  const Movie = getOptionalModel("Movie");
  if (!Movie) {
    const duration = Number(fallbackDuration);
    return { duration: duration > 0 ? duration : null };
  }

  const movie = await Movie.findById(movieId).select("title duration status");
  if (!movie) return { error: { status: 404, message: "Không tìm thấy phim" } };
  if (movie.status === "ended") {
    return { error: { status: 400, message: "Phim đã ngừng chiếu" } };
  }
  return { movie, duration: movie.duration };
};

// ---------- GET /api/showtimes (Public) ----------
// Query: movieId, cinemaId, roomId, date=YYYY-MM-DD, upcoming=true, status=active|cancelled|all
const getShowtimes = async (req, res) => {
  try {
    const { movieId, cinemaId, roomId, date, upcoming, status = "active" } = req.query;
    const filter = {};

    for (const [key, value] of Object.entries({ movieId, cinemaId, roomId })) {
      if (value) {
        if (!isValidId(value)) return fail(res, 400, `${key} không hợp lệ`);
        filter[key] = value;
      }
    }

    if (status !== "all") {
      if (!["active", "cancelled"].includes(status)) {
        return fail(res, 400, "status phải là active, cancelled hoặc all");
      }
      filter.status = status;
    }

    const range = {};
    if (date) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        return fail(res, 400, "date phải có dạng YYYY-MM-DD");
      }
      const dayStart = new Date(`${date}T00:00:00${VN_OFFSET}`);
      if (Number.isNaN(dayStart.getTime())) return fail(res, 400, "date không hợp lệ");
      range.$gte = dayStart;
      range.$lt = new Date(dayStart.getTime() + 24 * 60 * MINUTE);
    }
    if (upcoming === "true") {
      const now = new Date();
      if (!range.$gte || range.$gte < now) range.$gte = now;
    }
    if (Object.keys(range).length) filter.startTime = range;

    const showtimes = await Showtime.find(filter)
      .populate(buildPopulate())
      .sort({ startTime: 1 })
      .limit(500);

    const now = new Date();
    return ok(
      res,
      "Get showtimes successfully",
      showtimes.map((s) => serializeShowtime(s, now))
    );
  } catch (error) {
    return handleError(res, error);
  }
};

// ---------- GET /api/showtimes/:id (Public) ----------
const getShowtimeById = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) return fail(res, 400, "ID suất chiếu không hợp lệ");

    const showtime = await Showtime.findById(req.params.id).populate(buildPopulate());
    if (!showtime) return fail(res, 404, "Không tìm thấy suất chiếu");

    return ok(res, "Get showtime successfully", serializeShowtime(showtime));
  } catch (error) {
    return handleError(res, error);
  }
};

// ---------- GET /api/showtimes/:id/seats (Public) ----------
// Trả sơ đồ ghế và trạng thái từng ghế (ghế giữ quá hạn hiển thị là available)
const getShowtimeSeats = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) return fail(res, 400, "ID suất chiếu không hợp lệ");

    const showtime = await Showtime.findById(req.params.id).populate(buildPopulate());
    if (!showtime) return fail(res, 404, "Không tìm thấy suất chiếu");

    const now = new Date();
    const info = serializeShowtime(showtime, now);

    const seats = showtime.seats.map((seat) => {
      const { row, number } = parseSeatCode(seat.seatCode);
      return {
        seatCode: seat.seatCode,
        row,
        number,
        type: seat.type,
        price: seat.price,
        status: effectiveSeatStatus(seat, now),
      };
    });

    return ok(res, "Get showtime seats successfully", {
      showtimeId: info._id,
      status: info.status,
      startTime: info.startTime,
      endTime: info.endTime,
      price: info.price,
      movie: info.movie,
      cinema: info.cinema,
      room: info.room,
      summary: summarizeSeats(showtime.seats, now),
      seats,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// ---------- POST /api/showtimes (Admin) ----------
// Body: { movieId, roomId, startTime, price, vipPrice? }
const createShowtime = async (req, res) => {
  try {
    const { movieId, roomId, cinemaId, startTime, price, vipPrice, duration, endTime } =
      req.body;

    if (!isValidId(movieId)) return fail(res, 400, "movieId không hợp lệ");
    if (!isValidId(roomId)) return fail(res, 400, "roomId không hợp lệ");

    const start = parseDate(startTime);
    if (!start) return fail(res, 400, "startTime không hợp lệ");
    if (start.getTime() < Date.now() - MINUTE) {
      return fail(res, 400, "Giờ bắt đầu phải ở tương lai");
    }

    const basePrice = parsePrice(price);
    if (!basePrice) return fail(res, 400, "Giá vé phải là số lớn hơn 0");
    if (vipPrice !== undefined && vipPrice !== "" && !parsePrice(vipPrice)) {
      return fail(res, 400, "Giá ghế VIP phải là số lớn hơn 0");
    }

    const room = await Room.findById(roomId);
    if (!room) return fail(res, 404, "Không tìm thấy phòng chiếu");
    if (room.status !== "active") return fail(res, 400, "Phòng chiếu đang ngừng hoạt động");
    if (cinemaId && String(room.cinemaId) !== String(cinemaId)) {
      return fail(res, 400, "Phòng không thuộc rạp đã chọn");
    }
    if (room.seats.length === 0) return fail(res, 400, "Phòng chưa có sơ đồ ghế");

    const resolved = await resolveMovie(movieId, duration);
    if (resolved.error) return fail(res, resolved.error.status, resolved.error.message);

    let end;
    if (resolved.duration) {
      end = new Date(start.getTime() + resolved.duration * MINUTE);
    } else {
      end = parseDate(endTime);
      if (!end || end <= start) {
        return fail(res, 400, "Không xác định được thời lượng phim, cần endTime hợp lệ");
      }
    }

    const conflict = await findConflict({ roomId, startTime: start, endTime: end });
    if (conflict) return fail(res, 409, conflictMessage(conflict));

    const showtime = await Showtime.create({
      movieId,
      cinemaId: room.cinemaId,
      roomId,
      startTime: start,
      endTime: end,
      price: basePrice,
      seats: buildShowtimeSeats(room.seats, basePrice, vipPrice),
    });

    const created = await Showtime.findById(showtime._id).populate(buildPopulate());
    return ok(res, "Showtime created successfully", serializeShowtime(created), 201);
  } catch (error) {
    return handleError(res, error);
  }
};

// ---------- PUT /api/showtimes/:id (Admin) ----------
// Body (tùy chọn): movieId, roomId, startTime, price, vipPrice, status
// Khi đã có ghế được giữ/đặt thì KHÔNG được đổi phim, phòng, giờ chiếu.
const updateShowtime = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) return fail(res, 400, "ID suất chiếu không hợp lệ");

    const showtime = await Showtime.findById(req.params.id);
    if (!showtime) return fail(res, 404, "Không tìm thấy suất chiếu");

    const { movieId, roomId, startTime, price, vipPrice, status } = req.body;
    const locked = hasActiveSeats(showtime.seats);

    const movieChanged = movieId !== undefined && String(movieId) !== String(showtime.movieId);
    const roomChanged = roomId !== undefined && String(roomId) !== String(showtime.roomId);
    const start = startTime !== undefined ? parseDate(startTime) : showtime.startTime;
    if (!start) return fail(res, 400, "startTime không hợp lệ");
    const startChanged = start.getTime() !== showtime.startTime.getTime();

    if (movieId !== undefined && !isValidId(movieId)) return fail(res, 400, "movieId không hợp lệ");
    if (roomId !== undefined && !isValidId(roomId)) return fail(res, 400, "roomId không hợp lệ");

    if (locked && (movieChanged || roomChanged || startChanged)) {
      return fail(
        res,
        409,
        "Suất chiếu đã có ghế được đặt hoặc đang giữ, không thể đổi phim, phòng hoặc giờ chiếu"
      );
    }

    let priceChanged = false;
    if (price !== undefined) {
      const parsed = parsePrice(price);
      if (!parsed) return fail(res, 400, "Giá vé phải là số lớn hơn 0");
      priceChanged = parsed !== showtime.price;
      showtime.price = parsed;
    }
    let newVipPrice = null;
    if (vipPrice !== undefined && vipPrice !== "") {
      newVipPrice = parsePrice(vipPrice);
      if (!newVipPrice) return fail(res, 400, "Giá ghế VIP phải là số lớn hơn 0");
    } else if (priceChanged) {
      newVipPrice = roundPrice(showtime.price * VIP_MULTIPLIER);
    }

    if (status !== undefined && !["active", "cancelled"].includes(status)) {
      return fail(res, 400, "status phải là active hoặc cancelled");
    }

    // Duration hiện tại, dùng khi không đổi phim
    let durationMinutes = (showtime.endTime - showtime.startTime) / MINUTE;

    if (movieChanged) {
      const resolved = await resolveMovie(movieId, req.body.duration);
      if (resolved.error) return fail(res, resolved.error.status, resolved.error.message);
      if (resolved.duration) durationMinutes = resolved.duration;
      showtime.movieId = movieId;
    }

    let room = null;
    if (roomChanged) {
      room = await Room.findById(roomId);
      if (!room) return fail(res, 404, "Không tìm thấy phòng chiếu");
      if (room.status !== "active") return fail(res, 400, "Phòng chiếu đang ngừng hoạt động");
      if (room.seats.length === 0) return fail(res, 400, "Phòng chưa có sơ đồ ghế");
      showtime.roomId = room._id;
      showtime.cinemaId = room.cinemaId;
    }

    if (startChanged && start.getTime() < Date.now() - MINUTE) {
      return fail(res, 400, "Giờ bắt đầu phải ở tương lai");
    }
    const end = new Date(start.getTime() + durationMinutes * MINUTE);
    showtime.startTime = start;
    showtime.endTime = end;

    const newStatus = status !== undefined ? status : showtime.status;
    const reactivating = newStatus === "active" && showtime.status === "cancelled";
    showtime.status = newStatus;

    if (newStatus === "active" && (movieChanged || roomChanged || startChanged || reactivating)) {
      const conflict = await findConflict({
        roomId: showtime.roomId,
        startTime: start,
        endTime: end,
        excludeId: showtime._id,
      });
      if (conflict) return fail(res, 409, conflictMessage(conflict));
    }

    if (roomChanged) {
      // Đổi phòng: dựng lại toàn bộ ghế (chỉ xảy ra khi chưa có ghế đặt/giữ)
      showtime.seats = buildShowtimeSeats(
        room.seats,
        showtime.price,
        newVipPrice !== null ? newVipPrice : undefined
      );
    } else if (priceChanged || newVipPrice !== null) {
      // Chỉ cập nhật giá cho ghế còn trống, ghế đã đặt/giữ giữ nguyên giá cũ
      showtime.seats.forEach((seat) => {
        if (seat.status !== "available") return;
        if (seat.type === "vip") {
          if (newVipPrice !== null) seat.price = newVipPrice;
        } else if (priceChanged) {
          seat.price = showtime.price;
        }
      });
    }

    await showtime.save();

    const updated = await Showtime.findById(showtime._id).populate(buildPopulate());
    return ok(res, "Showtime updated successfully", serializeShowtime(updated));
  } catch (error) {
    return handleError(res, error);
  }
};

// ---------- DELETE /api/showtimes/:id (Admin) ----------
// Không xóa cứng: chuyển sang cancelled để giữ lịch sử đơn đặt vé
const deleteShowtime = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) return fail(res, 400, "ID suất chiếu không hợp lệ");

    const showtime = await Showtime.findById(req.params.id);
    if (!showtime) return fail(res, 404, "Không tìm thấy suất chiếu");
    if (showtime.status === "cancelled") {
      return fail(res, 400, "Suất chiếu đã được hủy trước đó");
    }

    const summary = summarizeSeats(showtime.seats);
    showtime.status = "cancelled";
    await showtime.save();

    return ok(res, "Showtime cancelled successfully", {
      showtimeId: String(showtime._id),
      status: showtime.status,
      // TV4 cần xử lý hoàn/hủy các đơn đã đặt thuộc suất này
      affectedBookedSeats: summary.booked,
      affectedHeldSeats: summary.held,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

module.exports = {
  getShowtimes,
  getShowtimeById,
  getShowtimeSeats,
  createShowtime,
  updateShowtime,
  deleteShowtime,
};
