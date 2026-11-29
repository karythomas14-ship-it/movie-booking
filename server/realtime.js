// =====================================================
// TV3 - Socket.IO: ghế cập nhật theo thời gian thực
//
// Mỗi suất chiếu là một "phòng" socket: showtime:<id>. Ai đang xem sơ đồ ghế của suất
// nào thì tham gia phòng đó và nhận các sự kiện bên dưới.
//
// CLIENT -> SERVER (có ack):
//   showtime:join   { showtimeId }                -> { ok, locked: [seatCode], ttlSeconds }
//   showtime:leave  { showtimeId }
//   seat:select     { showtimeId, seatCode }      -> { ok, message? }   (khóa tạm ghế)
//   seat:deselect   { showtimeId, seatCode }      -> { ok }
//
// SERVER -> CLIENT:
//   seats:locked    { showtimeId, seatCodes }     người khác vừa chọn ghế
//   seats:unlocked  { showtimeId, seatCodes }     người khác bỏ chọn / hết hạn / thoát
//   seats:status    { showtimeId, seatCodes, status }  ghế đổi trạng thái THẬT trong DB
//                                                      (status: available | held | booked)
//   showtime:status { showtimeId, status }        suất chiếu bị hủy / mở lại
//
// Nếu chưa cài package socket.io thì server vẫn chạy bình thường (chỉ không có realtime).
// =====================================================

const { SeatLockStore } = require("./utils/seatLocks");

const MAX_LOCKS_PER_SOCKET = 8; // bằng số ghế tối đa mỗi đơn
const SWEEP_INTERVAL_MS = 15 * 1000;
const ID_REGEX = /^[a-f0-9]{24}$/i;
const SEAT_REGEX = /^[A-Z]{1,2}\d{1,3}$/;

const store = new SeatLockStore();
let io = null;

const roomName = (showtimeId) => `showtime:${showtimeId}`;
const ttlSeconds = () => Math.round(store.ttlMs / 1000) - 10; // hiển thị cho client (đã trừ dung sai)

const safeEmit = (showtimeId, event, payload) => {
  if (!io) return;
  try {
    io.to(roomName(showtimeId)).emit(event, { showtimeId: String(showtimeId), ...payload });
  } catch (error) {
    console.error("[realtime] emit lỗi:", error.message);
  }
};

// Gom [{ showtimeId, seatCode }] thành { showtimeId: [seatCode] }
const groupByShowtime = (items) => {
  const grouped = {};
  items.forEach(({ showtimeId, seatCode }) => {
    (grouped[showtimeId] ||= []).push(seatCode);
  });
  return grouped;
};

// Ghế đổi trạng thái THẬT trong DB (gọi từ bookingService)
const emitSeatStatus = (showtimeId, seatCodes, status) => {
  if (!io || !seatCodes?.length) return;
  const id = String(showtimeId);
  store.forceUnlock(id, seatCodes); // đã giữ/đặt thật thì khóa tạm không còn ý nghĩa
  safeEmit(id, "seats:status", { seatCodes, status });
};

// Suất chiếu bị hủy / mở lại (gọi từ showtimeController)
const emitShowtimeStatus = (showtimeId, status) => {
  safeEmit(String(showtimeId), "showtime:status", { status });
};

const broadcastUnlocked = (items) => {
  Object.entries(groupByShowtime(items)).forEach(([showtimeId, seatCodes]) => {
    safeEmit(showtimeId, "seats:unlocked", { seatCodes });
  });
};

const initRealtime = (httpServer, { origin } = {}) => {
  let Server;
  try {
    ({ Server } = require("socket.io"));
  } catch (error) {
    console.warn("[realtime] Chưa cài socket.io (chạy: cd server && npm install). Tạm thời không có realtime.");
    return null;
  }

  io = new Server(httpServer, {
    cors: { origin: origin || true, methods: ["GET", "POST"] },
  });

  io.on("connection", (socket) => {
    socket.on("showtime:join", (payload, ack) => {
      const showtimeId = String(payload?.showtimeId || "");
      if (!ID_REGEX.test(showtimeId)) return ack?.({ ok: false, message: "showtimeId không hợp lệ" });

      socket.join(roomName(showtimeId));
      ack?.({ ok: true, locked: store.list(showtimeId, socket.id), ttlSeconds: ttlSeconds() });
    });

    socket.on("showtime:leave", (payload) => {
      const showtimeId = String(payload?.showtimeId || "");
      if (!ID_REGEX.test(showtimeId)) return;

      socket.leave(roomName(showtimeId));
      broadcastUnlocked(store.releaseOwner(socket.id, showtimeId));
    });

    socket.on("seat:select", (payload, ack) => {
      const showtimeId = String(payload?.showtimeId || "");
      const seatCode = String(payload?.seatCode || "").toUpperCase();
      if (!ID_REGEX.test(showtimeId) || !SEAT_REGEX.test(seatCode)) {
        return ack?.({ ok: false, message: "Dữ liệu không hợp lệ" });
      }
      if (store.countByOwner(socket.id, showtimeId) >= MAX_LOCKS_PER_SOCKET) {
        return ack?.({ ok: false, message: `Chỉ được chọn tối đa ${MAX_LOCKS_PER_SOCKET} ghế` });
      }

      const result = store.lock(showtimeId, seatCode, socket.id);
      if (!result.ok) return ack?.({ ok: false, message: `Ghế ${seatCode} đang được người khác chọn` });

      socket.join(roomName(showtimeId));
      socket.to(roomName(showtimeId)).emit("seats:locked", { showtimeId, seatCodes: [seatCode] });
      return ack?.({ ok: true });
    });

    socket.on("seat:deselect", (payload, ack) => {
      const showtimeId = String(payload?.showtimeId || "");
      const seatCode = String(payload?.seatCode || "").toUpperCase();
      if (!ID_REGEX.test(showtimeId) || !SEAT_REGEX.test(seatCode)) {
        return ack?.({ ok: false });
      }

      if (store.unlock(showtimeId, seatCode, socket.id)) {
        socket.to(roomName(showtimeId)).emit("seats:unlocked", { showtimeId, seatCodes: [seatCode] });
      }
      return ack?.({ ok: true });
    });

    // Mất kết nối (đóng tab, mất mạng) -> nhả mọi ghế đang chọn
    socket.on("disconnect", () => {
      broadcastUnlocked(store.releaseOwner(socket.id));
    });
  });

  // Dọn các khóa tạm hết hạn
  const timer = setInterval(() => broadcastUnlocked(store.sweep()), SWEEP_INTERVAL_MS);
  if (timer.unref) timer.unref();

  console.log("[realtime] Socket.IO đã sẵn sàng");
  return io;
};

module.exports = { initRealtime, emitSeatStatus, emitShowtimeStatus, store };
