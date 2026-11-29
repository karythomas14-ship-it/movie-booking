// =====================================================
// TV3 - Controller Suất chiếu (Showtimes) và sơ đồ ghế theo suất
// =====================================================

const mongoose = require("mongoose");
const Showtime = require("../models/Showtime");
const Room = require("../models/Room");
const {
  VIP_MULTIPLIER,
  COUPLE_MULTIPLIER,
  roundPrice,
  parseSeatCode,
  seatCol,
  seatSpan,
  buildShowtimeSeats,
  effectiveSeatStatus,
  summarizeSeats,
  hasActiveSeats,
} = require("../utils/seatUtils");
const { sendSuccess, sendError } = require("../utils/apiResponse");
const { resolvePrices, loadActiveRules, vnParts } = require("../services/pricingService");
const realtime = require("../realtime");

// Khoảng nghỉ dọn phòng giữa hai suất liên tiếp (phút). Đặt 0 nếu không cần.
const CLEANING_BUFFER_MINUTES = 15;
const MINUTE = 60 * 1000;
const DAY_MS = 24 * 60 * MINUTE;
const VN_OFFSET = "+07:00"; // Lọc theo ngày tính theo giờ Việt Nam
const MAX_BULK_SHOWTIMES = 300; // tối đa số suất chiếu tạo trong 1 lần hàng loạt
const MAX_BULK_DAYS = 31;

// ---------- Helper chung ----------
// Mọi API trả cùng dạng { success, message, data } (quy ước của nhóm trưởng, xem utils/apiResponse.js)

const ok = (res, message, data, status = 200) => sendSuccess(res, data, message, status);

const fail = (res, status, message, errors = []) =>
  sendError(res, message, status, errors && errors.length ? errors : null);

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
    populate.push({ path: "cinemaId", select: "name address city phone latitude longitude" });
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
    couplePrice: seats.find((seat) => seat.type === "couple")?.price ?? null,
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
//        from=YYYY-MM-DD&to=YYYY-MM-DD (khoảng ngày, gồm cả ngày `to` - dùng cho lịch tuần)
const getShowtimes = async (req, res) => {
  try {
    const { movieId, cinemaId, roomId, date, from, to, upcoming, status = "active" } = req.query;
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
    if (from || to) {
      for (const [key, value] of Object.entries({ from, to })) {
        if (value && !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
          return fail(res, 400, `${key} phải có dạng YYYY-MM-DD`);
        }
      }
      if (from) {
        const fromStart = new Date(`${from}T00:00:00${VN_OFFSET}`);
        if (Number.isNaN(fromStart.getTime())) return fail(res, 400, "from không hợp lệ");
        range.$gte = fromStart;
      }
      if (to) {
        const toStart = new Date(`${to}T00:00:00${VN_OFFSET}`);
        if (Number.isNaN(toStart.getTime())) return fail(res, 400, "to không hợp lệ");
        range.$lt = new Date(toStart.getTime() + DAY_MS);
      }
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

    // col = cột bắt đầu trên lưới, span = số cột chiếm (ghế đôi = 2). Suất cũ chưa có col thì col = số ghế.
    const seats = showtime.seats.map((seat) => {
      const { row, number } = parseSeatCode(seat.seatCode);
      return {
        seatCode: seat.seatCode,
        row,
        number,
        col: seatCol({ col: seat.col, number }),
        span: seatSpan(seat.type),
        type: seat.type,
        price: seat.price,
        status: effectiveSeatStatus(seat, now),
      };
    });
    const totalCols = seats.reduce((max, seat) => Math.max(max, seat.col + seat.span - 1), 0);

    return ok(res, "Get showtime seats successfully", {
      showtimeId: info._id,
      totalCols,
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
// Body: { movieId, roomId, startTime, price?, vipPrice?, couplePrice? }
// Không gửi price thì giá tự tính theo bảng giá (PriceRule) của rạp/phòng/giờ chiếu đó.
const createShowtime = async (req, res) => {
  try {
    const {
      movieId,
      roomId,
      cinemaId,
      startTime,
      price,
      vipPrice,
      couplePrice,
      duration,
      endTime,
    } = req.body;

    if (!isValidId(movieId)) return fail(res, 400, "movieId không hợp lệ");
    if (!isValidId(roomId)) return fail(res, 400, "roomId không hợp lệ");

    const start = parseDate(startTime);
    if (!start) return fail(res, 400, "startTime không hợp lệ");
    if (start.getTime() < Date.now() - MINUTE) {
      return fail(res, 400, "Giờ bắt đầu phải ở tương lai");
    }

    const hasPrice = price !== undefined && price !== null && price !== "";
    const basePrice = hasPrice ? parsePrice(price) : null;
    if (hasPrice && !basePrice) return fail(res, 400, "Giá vé phải là số lớn hơn 0");
    if (vipPrice !== undefined && vipPrice !== "" && vipPrice !== null && !parsePrice(vipPrice)) {
      return fail(res, 400, "Giá ghế VIP phải là số lớn hơn 0");
    }
    if (
      couplePrice !== undefined &&
      couplePrice !== "" &&
      couplePrice !== null &&
      !parsePrice(couplePrice)
    ) {
      return fail(res, 400, "Giá ghế đôi phải là số lớn hơn 0");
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

    // Giá: admin nhập tay thì dùng giá đó, không thì lấy theo bảng giá
    let prices;
    if (basePrice) {
      prices = { standard: basePrice, vip: vipPrice, couple: couplePrice };
    } else {
      const rules = await loadActiveRules(room.cinemaId);
      const quoted = resolvePrices(rules, {
        cinemaId: room.cinemaId,
        roomType: room.roomType,
        startTime: start,
      });
      prices = {
        standard: quoted.standard,
        vip: parsePrice(vipPrice) || quoted.vip,
        couple: parsePrice(couplePrice) || quoted.couple,
      };
    }

    const showtime = await Showtime.create({
      movieId,
      cinemaId: room.cinemaId,
      roomId,
      startTime: start,
      endTime: end,
      price: prices.standard,
      seats: buildShowtimeSeats(room.seats, prices.standard, prices.vip, prices.couple),
    });

    const created = await Showtime.findById(showtime._id).populate(buildPopulate());
    return ok(res, "Showtime created successfully", serializeShowtime(created), 201);
  } catch (error) {
    return handleError(res, error);
  }
};

// ---------- POST /api/showtimes/bulk (Admin) ----------
// Tạo nhiều suất chiếu một lần: nhiều phòng x nhiều ngày x nhiều giờ.
// Body: {
//   movieId, roomIds: [..], dateFrom: "YYYY-MM-DD", dateTo: "YYYY-MM-DD",
//   times: ["09:00", "12:30", ...],       // giờ bắt đầu (giờ Việt Nam)
//   daysOfWeek?: [0..6],                  // chỉ tạo vào các thứ này (0 = CN); bỏ trống = mọi ngày
//   price?, vipPrice?, couplePrice?,      // bỏ trống = tự tính theo bảng giá
//   dryRun?: true                         // chỉ xem trước, không ghi vào DB
// }
// Suất bị trùng giờ / đã qua giờ sẽ được BỎ QUA (kèm lý do), các suất còn lại vẫn được tạo.
const HH_MM = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

const vnDateKey = (ms) => new Date(ms + 7 * 60 * MINUTE).toISOString().slice(0, 10);

const overlapsRange = (list, start, end) => {
  const buffer = CLEANING_BUFFER_MINUTES * MINUTE;
  return list.some(
    (item) =>
      item.startTime.getTime() < end.getTime() + buffer &&
      item.endTime.getTime() > start.getTime() - buffer
  );
};

const createShowtimesBulk = async (req, res) => {
  try {
    const {
      movieId,
      roomIds,
      dateFrom,
      dateTo,
      times,
      daysOfWeek,
      price,
      vipPrice,
      couplePrice,
      duration,
      dryRun,
    } = req.body || {};

    if (!isValidId(movieId)) return fail(res, 400, "movieId không hợp lệ");

    const roomIdList = Array.isArray(roomIds) ? [...new Set(roomIds.map(String))] : [];
    if (roomIdList.length === 0) return fail(res, 400, "Vui lòng chọn ít nhất 1 phòng chiếu");
    if (roomIdList.length > 20 || !roomIdList.every(isValidId)) {
      return fail(res, 400, "Danh sách phòng không hợp lệ");
    }

    for (const [key, value] of Object.entries({ dateFrom, dateTo })) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ""))) {
        return fail(res, 400, `${key} phải có dạng YYYY-MM-DD`);
      }
    }
    const rangeStart = new Date(`${dateFrom}T00:00:00${VN_OFFSET}`);
    const rangeEnd = new Date(`${dateTo}T00:00:00${VN_OFFSET}`);
    if (Number.isNaN(rangeStart.getTime()) || Number.isNaN(rangeEnd.getTime())) {
      return fail(res, 400, "Ngày không hợp lệ");
    }
    const dayCount = Math.round((rangeEnd - rangeStart) / DAY_MS) + 1;
    if (dayCount < 1) return fail(res, 400, "Ngày kết thúc phải sau hoặc bằng ngày bắt đầu");
    if (dayCount > MAX_BULK_DAYS) return fail(res, 400, `Chỉ được tạo tối đa ${MAX_BULK_DAYS} ngày một lần`);

    const timeList = Array.isArray(times) ? [...new Set(times.map(String))].sort() : [];
    if (timeList.length === 0) return fail(res, 400, "Vui lòng nhập ít nhất 1 giờ chiếu");
    if (timeList.length > 20 || !timeList.every((t) => HH_MM.test(t))) {
      return fail(res, 400, "Giờ chiếu phải có dạng HH:mm (tối đa 20 giờ)");
    }

    let dayFilter = null;
    if (Array.isArray(daysOfWeek) && daysOfWeek.length > 0) {
      dayFilter = new Set(daysOfWeek.map(Number));
      if ([...dayFilter].some((d) => !Number.isInteger(d) || d < 0 || d > 6)) {
        return fail(res, 400, "daysOfWeek chỉ nhận số từ 0 (CN) đến 6 (T7)");
      }
    }

    const hasPrice = price !== undefined && price !== null && price !== "";
    const basePrice = hasPrice ? parsePrice(price) : null;
    if (hasPrice && !basePrice) return fail(res, 400, "Giá vé phải là số lớn hơn 0");
    for (const [label, value] of [["VIP", vipPrice], ["đôi", couplePrice]]) {
      if (value !== undefined && value !== null && value !== "" && !parsePrice(value)) {
        return fail(res, 400, `Giá ghế ${label} phải là số lớn hơn 0`);
      }
    }

    // Phòng
    const rooms = await Room.find({ _id: { $in: roomIdList } });
    if (rooms.length !== roomIdList.length) return fail(res, 404, "Có phòng chiếu không tồn tại");
    for (const room of rooms) {
      if (room.status !== "active") return fail(res, 400, `Phòng ${room.name} đang ngừng hoạt động`);
      if (room.seats.length === 0) return fail(res, 400, `Phòng ${room.name} chưa có sơ đồ ghế`);
    }

    // Phim + thời lượng
    const resolved = await resolveMovie(movieId, duration);
    if (resolved.error) return fail(res, resolved.error.status, resolved.error.message);
    if (!resolved.duration) return fail(res, 400, "Không xác định được thời lượng phim");

    // Các suất đang có trong khoảng ngày này của những phòng đã chọn (để kiểm tra trùng giờ, 1 truy vấn)
    const buffer = CLEANING_BUFFER_MINUTES * MINUTE;
    const existing = await Showtime.find({
      roomId: { $in: roomIdList },
      status: "active",
      startTime: { $lt: new Date(rangeEnd.getTime() + DAY_MS + buffer) },
      endTime: { $gt: new Date(rangeStart.getTime() - buffer) },
    }).select("roomId startTime endTime");

    const busy = new Map(roomIdList.map((id) => [id, []]));
    existing.forEach((item) => busy.get(String(item.roomId))?.push(item));

    const rules = basePrice ? [] : await loadActiveRules();
    const now = Date.now();
    const planned = [];
    const skipped = [];

    for (let d = 0; d < dayCount; d += 1) {
      const dateKey = vnDateKey(rangeStart.getTime() + d * DAY_MS);

      for (const room of rooms) {
        for (const time of timeList) {
          const start = new Date(`${dateKey}T${time}:00${VN_OFFSET}`);
          if (dayFilter && !dayFilter.has(vnParts(start).day)) continue; // không thuộc thứ đã chọn: bỏ qua im lặng

          const end = new Date(start.getTime() + resolved.duration * MINUTE);
          const base = { roomId: String(room._id), roomName: room.name, startTime: start, endTime: end };

          if (start.getTime() < now - MINUTE) {
            skipped.push({ ...base, reason: "Đã qua giờ chiếu" });
            continue;
          }
          const list = busy.get(String(room._id));
          if (overlapsRange(list, start, end)) {
            skipped.push({ ...base, reason: "Trùng giờ với suất chiếu khác trong phòng" });
            continue;
          }

          let prices;
          if (basePrice) {
            prices = { standard: basePrice, vip: vipPrice, couple: couplePrice };
          } else {
            const quoted = resolvePrices(rules, {
              cinemaId: room.cinemaId,
              roomType: room.roomType,
              startTime: start,
            });
            prices = {
              standard: quoted.standard,
              vip: parsePrice(vipPrice) || quoted.vip,
              couple: parsePrice(couplePrice) || quoted.couple,
            };
          }

          list.push({ startTime: start, endTime: end }); // để các suất sau trong lượt này không đè lên
          planned.push({ ...base, room, prices });
        }
      }
    }

    if (planned.length > MAX_BULK_SHOWTIMES) {
      return fail(
        res,
        400,
        `Sẽ tạo ${planned.length} suất, vượt giới hạn ${MAX_BULK_SHOWTIMES} suất mỗi lần. Hãy chia nhỏ khoảng ngày.`
      );
    }

    const summarize = (items) =>
      items.map(({ roomId, roomName, startTime, endTime, reason, prices }) => ({
        roomId,
        roomName,
        startTime,
        endTime,
        ...(reason ? { reason } : {}),
        ...(prices ? { price: prices.standard } : {}),
      }));

    if (dryRun === true || dryRun === "true") {
      return ok(res, "Xem trước tạo suất chiếu hàng loạt", {
        dryRun: true,
        created: 0,
        plannedCount: planned.length,
        skippedCount: skipped.length,
        planned: summarize(planned),
        skipped: summarize(skipped),
      });
    }

    if (planned.length === 0) {
      return ok(res, "Không có suất chiếu nào được tạo", {
        dryRun: false,
        created: 0,
        plannedCount: 0,
        skippedCount: skipped.length,
        skipped: summarize(skipped),
      });
    }

    const docs = planned.map(({ room, startTime, endTime, prices }) => ({
      movieId,
      cinemaId: room.cinemaId,
      roomId: room._id,
      startTime,
      endTime,
      price: prices.standard,
      seats: buildShowtimeSeats(room.seats, prices.standard, prices.vip, prices.couple),
    }));
    await Showtime.insertMany(docs);

    return ok(
      res,
      `Đã tạo ${docs.length} suất chiếu`,
      {
        dryRun: false,
        created: docs.length,
        plannedCount: planned.length,
        skippedCount: skipped.length,
        skipped: summarize(skipped),
      },
      201
    );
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

    const { movieId, roomId, startTime, price, vipPrice, couplePrice, status } = req.body;
    const statusSnapshot = showtime.status; // để biết có đổi trạng thái hủy/mở lại không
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
    if (vipPrice !== undefined && vipPrice !== "" && vipPrice !== null) {
      newVipPrice = parsePrice(vipPrice);
      if (!newVipPrice) return fail(res, 400, "Giá ghế VIP phải là số lớn hơn 0");
    } else if (priceChanged) {
      newVipPrice = roundPrice(showtime.price * VIP_MULTIPLIER);
    }
    let newCouplePrice = null;
    if (couplePrice !== undefined && couplePrice !== "" && couplePrice !== null) {
      newCouplePrice = parsePrice(couplePrice);
      if (!newCouplePrice) return fail(res, 400, "Giá ghế đôi phải là số lớn hơn 0");
    } else if (priceChanged) {
      newCouplePrice = roundPrice(showtime.price * COUPLE_MULTIPLIER);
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
        newVipPrice !== null ? newVipPrice : undefined,
        newCouplePrice !== null ? newCouplePrice : undefined
      );
    } else if (priceChanged || newVipPrice !== null || newCouplePrice !== null) {
      // Chỉ cập nhật giá cho ghế còn trống, ghế đã đặt/giữ giữ nguyên giá cũ
      showtime.seats.forEach((seat) => {
        if (seat.status !== "available") return;
        if (seat.type === "vip") {
          if (newVipPrice !== null) seat.price = newVipPrice;
        } else if (seat.type === "couple") {
          if (newCouplePrice !== null) seat.price = newCouplePrice;
        } else if (priceChanged) {
          seat.price = showtime.price;
        }
      });
    }

    const statusBefore = statusSnapshot;
    await showtime.save();
    if (showtime.status !== statusBefore) realtime.emitShowtimeStatus(showtime._id, showtime.status);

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
    realtime.emitShowtimeStatus(showtime._id, "cancelled"); // người đang xem sơ đồ ghế bị khóa lại ngay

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
  createShowtimesBulk,
  updateShowtime,
  deleteShowtime,
};
