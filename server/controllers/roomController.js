// =====================================================
// TV3 - Controller Phòng chiếu (Rooms)
// =====================================================

const mongoose = require("mongoose");
const Room = require("../models/Room");
const Showtime = require("../models/Showtime");
const {
  MAX_ROWS,
  MAX_SEATS_PER_ROW,
  generateSeats,
  normalizeLayout,
  seatCol,
} = require("../utils/seatUtils");
const { sendSuccess, sendError } = require("../utils/apiResponse");

// ---------- Helper chung ----------
// Mọi API trả cùng dạng { success, message, data } (quy ước của nhóm trưởng, xem utils/apiResponse.js)

const ok = (res, message, data, status = 200) => sendSuccess(res, data, message, status);

const fail = (res, status, message, errors = []) =>
  sendError(res, message, status, errors && errors.length ? errors : null);

const isValidId = (id) => mongoose.isValidObjectId(id);

// Cinema do TV2 làm: chỉ dùng khi model đã được đăng ký
const getOptionalModel = (name) => mongoose.models[name] || null;

const handleError = (res, error) => {
  if (error.code === 11000) {
    return fail(res, 409, "Tên phòng đã tồn tại trong rạp này");
  }
  if (error.name === "ValidationError") {
    const errors = Object.values(error.errors).map((e) => e.message);
    return fail(res, 400, "Dữ liệu không hợp lệ", errors);
  }
  console.error("[roomController]", error);
  return fail(res, 500, "Lỗi máy chủ");
};

const cinemaPopulate = () =>
  getOptionalModel("Cinema")
    ? [{ path: "cinemaId", select: "name address city" }]
    : [];

// Đổi cinemaId đã populate thành field `cinema`, giữ cinemaId là chuỗi id
const serializeRoom = (room) => {
  const obj = room.toObject ? room.toObject() : room;
  const populated = obj.cinemaId && !mongoose.isObjectIdOrHexString(obj.cinemaId);
  // Phòng cũ chưa có col thì col = số ghế; thêm span để FE biết ghế đôi chiếm 2 cột
  const withCol = obj.seats ? { seats: obj.seats.map((seat) => ({ ...seat, col: seatCol(seat) })) } : {};
  return {
    ...obj,
    ...withCol,
    cinemaId: populated ? String(obj.cinemaId._id) : String(obj.cinemaId),
    cinema: populated ? obj.cinemaId : null,
  };
};

// Còn suất chiếu đang hoạt động trong tương lai của phòng này không?
const countFutureShowtimes = (roomId) =>
  Showtime.countDocuments({
    roomId,
    status: "active",
    endTime: { $gt: new Date() },
  });

// Đọc sơ đồ ghế từ body, có 2 cách:
//   1) `seats`: [{ row, col, type }]  - sơ đồ do admin tự dựng bằng cách bấm chọn
//      (type: standard | vip | couple; ghế đôi chiếm 2 cột; mã ghế do server đánh lại)
//   2) `rows` + `seatsPerRow` (+ `vipRows`, `coupleRows`) - sinh nhanh dạng lưới đều
// Trả về { seats } hoặc { error }; trả { seats: null } nếu body không có thông tin ghế
const readSeatLayout = (body) => {
  if (Array.isArray(body.seats)) return normalizeLayout(body.seats);

  if (body.rows !== undefined || body.seatsPerRow !== undefined) {
    const rows = Number(body.rows);
    const seatsPerRow = Number(body.seatsPerRow);

    if (!Number.isInteger(rows) || rows < 1 || rows > MAX_ROWS) {
      return { error: `Số hàng phải từ 1 đến ${MAX_ROWS}` };
    }
    if (
      !Number.isInteger(seatsPerRow) ||
      seatsPerRow < 1 ||
      seatsPerRow > MAX_SEATS_PER_ROW
    ) {
      return { error: `Số ghế mỗi hàng phải từ 1 đến ${MAX_SEATS_PER_ROW}` };
    }

    let vipRows = body.vipRows || [];
    if (typeof vipRows === "string") vipRows = vipRows.split(",");
    if (!Array.isArray(vipRows)) return { error: "vipRows phải là mảng hoặc chuỗi" };
    vipRows = vipRows.map((r) => String(r).trim().toUpperCase()).filter(Boolean);

    let coupleRows = body.coupleRows || [];
    if (typeof coupleRows === "string") coupleRows = coupleRows.split(",");
    if (!Array.isArray(coupleRows)) return { error: "coupleRows phải là mảng hoặc chuỗi" };
    coupleRows = coupleRows.map((r) => String(r).trim().toUpperCase()).filter(Boolean);

    return { seats: generateSeats({ rows, seatsPerRow, vipRows, coupleRows }) };
  }

  return { seats: null };
};

// ---------- GET /api/rooms (Admin) ----------
const getRooms = async (req, res) => {
  try {
    const { cinemaId, status } = req.query;
    const filter = {};

    if (cinemaId) {
      if (!isValidId(cinemaId)) return fail(res, 400, "cinemaId không hợp lệ");
      filter.cinemaId = cinemaId;
    }
    if (status && status !== "all") {
      if (!["active", "inactive"].includes(status)) {
        return fail(res, 400, "status phải là active, inactive hoặc all");
      }
      filter.status = status;
    }

    const rooms = await Room.find(filter)
      .select("-seats")
      .populate(cinemaPopulate())
      .sort({ cinemaId: 1, name: 1 });

    return ok(res, "Get rooms successfully", rooms.map(serializeRoom));
  } catch (error) {
    return handleError(res, error);
  }
};

// ---------- GET /api/rooms/:id (Admin) ----------
const getRoomById = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) return fail(res, 400, "ID phòng không hợp lệ");

    const room = await Room.findById(req.params.id).populate(cinemaPopulate());
    if (!room) return fail(res, 404, "Không tìm thấy phòng chiếu");

    return ok(res, "Get room successfully", serializeRoom(room));
  } catch (error) {
    return handleError(res, error);
  }
};

// ---------- GET /api/cinemas/:cinemaId/rooms (Public) ----------
const getRoomsByCinema = async (req, res) => {
  try {
    const { cinemaId } = req.params;
    if (!isValidId(cinemaId)) return fail(res, 400, "ID rạp không hợp lệ");

    // Người dùng chỉ thấy phòng đang hoạt động
    const rooms = await Room.find({ cinemaId, status: "active" })
      .select("-seats")
      .sort({ name: 1 });

    return ok(res, "Get rooms by cinema successfully", rooms);
  } catch (error) {
    return handleError(res, error);
  }
};

// ---------- POST /api/rooms (Admin) ----------
const createRoom = async (req, res) => {
  try {
    const { cinemaId, name, roomType } = req.body;

    if (!isValidId(cinemaId)) return fail(res, 400, "cinemaId không hợp lệ");
    if (!name || !String(name).trim()) return fail(res, 400, "Tên phòng là bắt buộc");

    const Cinema = getOptionalModel("Cinema");
    if (Cinema && !(await Cinema.exists({ _id: cinemaId }))) {
      return fail(res, 404, "Không tìm thấy rạp");
    }

    const layout = readSeatLayout(req.body);
    if (layout.error) return fail(res, 400, layout.error);
    if (!layout.seats) {
      return fail(res, 400, "Cần cung cấp seats hoặc rows + seatsPerRow");
    }

    const room = await Room.create({
      cinemaId,
      name: String(name).trim(),
      roomType: roomType ? String(roomType).trim() : "2D",
      seats: layout.seats,
    });

    return ok(res, "Room created successfully", serializeRoom(room), 201);
  } catch (error) {
    return handleError(res, error);
  }
};

// ---------- PUT /api/rooms/:id (Admin) ----------
const updateRoom = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) return fail(res, 400, "ID phòng không hợp lệ");

    const room = await Room.findById(req.params.id);
    if (!room) return fail(res, 404, "Không tìm thấy phòng chiếu");

    const { name, roomType, status } = req.body;
    const layout = readSeatLayout(req.body);
    if (layout.error) return fail(res, 400, layout.error);

    // Đổi sơ đồ ghế hoặc ngừng phòng khi còn suất chiếu sắp tới sẽ làm hỏng dữ liệu đặt vé
    const deactivating = status === "inactive" && room.status !== "inactive";
    if (layout.seats || deactivating) {
      const upcoming = await countFutureShowtimes(room._id);
      if (upcoming > 0) {
        return fail(
          res,
          409,
          `Phòng còn ${upcoming} suất chiếu sắp tới, hãy hủy các suất đó trước khi ${
            layout.seats ? "đổi sơ đồ ghế" : "ngừng hoạt động phòng"
          }`
        );
      }
    }

    if (name !== undefined) {
      if (!String(name).trim()) return fail(res, 400, "Tên phòng không được rỗng");
      room.name = String(name).trim();
    }
    if (roomType !== undefined) room.roomType = String(roomType).trim() || "2D";
    if (status !== undefined) {
      if (!["active", "inactive"].includes(status)) {
        return fail(res, 400, "status phải là active hoặc inactive");
      }
      room.status = status;
    }
    if (layout.seats) room.seats = layout.seats;

    await room.save();
    return ok(res, "Room updated successfully", serializeRoom(room));
  } catch (error) {
    return handleError(res, error);
  }
};

// ---------- DELETE /api/rooms/:id (Admin) ----------
// Không xóa cứng: chỉ chuyển sang inactive để giữ lịch sử vé
const deleteRoom = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) return fail(res, 400, "ID phòng không hợp lệ");

    const room = await Room.findById(req.params.id);
    if (!room) return fail(res, 404, "Không tìm thấy phòng chiếu");

    const upcoming = await countFutureShowtimes(room._id);
    if (upcoming > 0) {
      return fail(
        res,
        409,
        `Phòng còn ${upcoming} suất chiếu sắp tới, hãy hủy các suất đó trước`
      );
    }

    room.status = "inactive";
    await room.save();
    return ok(res, "Room deactivated successfully", serializeRoom(room));
  } catch (error) {
    return handleError(res, error);
  }
};

module.exports = {
  getRooms,
  getRoomById,
  getRoomsByCinema,
  createRoom,
  updateRoom,
  deleteRoom,
};
