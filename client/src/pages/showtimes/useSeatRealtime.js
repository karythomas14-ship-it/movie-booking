// =====================================================
// TV3 - Hook Socket.IO cho trang chọn ghế
//
// - Vào phòng của suất chiếu, nhận: ghế người khác đang chọn, ghế đổi trạng thái thật (đã giữ / đã đặt / trống),
//   suất chiếu bị hủy.
// - lockSeat(code)   : báo "tôi đang chọn ghế này" -> người khác thấy ghế đổi màu ngay.
// - unlockSeat(code) : bỏ chọn.
// Nếu mất kết nối thì trang vẫn dùng được (connected = false, trang tự tải lại định kỳ).
// =====================================================
import { useCallback, useEffect, useRef, useState } from "react";
import { getSocket } from "../../services/socket";

const DEFAULT_TTL_SECONDS = 300;

export default function useSeatRealtime(showtimeId, { selected, onStatus, onShowtimeStatus, onLockRejected }) {
  const [connected, setConnected] = useState(false);
  const [lockedByOthers, setLockedByOthers] = useState(() => new Set());
  const [ttlSeconds, setTtlSeconds] = useState(DEFAULT_TTL_SECONDS);

  // Luôn đọc được giá trị mới nhất trong các callback của socket mà không phải đăng ký lại
  const latest = useRef({});
  useEffect(() => {
    latest.current = { selected, onStatus, onShowtimeStatus, onLockRejected };
  });

  useEffect(() => {
    if (!showtimeId) return undefined;
    const socket = getSocket();
    let active = true;

    const join = () => {
      socket.emit("showtime:join", { showtimeId }, (res) => {
        if (!active || !res?.ok) return;
        setLockedByOthers(new Set(res.locked || []));
        if (res.ttlSeconds) setTtlSeconds(res.ttlSeconds);

        // Mất mạng rồi kết nối lại: báo lại các ghế mình đang chọn
        (latest.current.selected || []).forEach((seatCode) => {
          socket.emit("seat:select", { showtimeId, seatCode }, (r) => {
            if (active && !r?.ok) latest.current.onLockRejected?.(seatCode, r?.message);
          });
        });
      });
    };

    const onConnect = () => {
      setConnected(true);
      join();
    };
    const onDisconnect = () => {
      setConnected(false);
      setLockedByOthers(new Set());
    };
    const sameShowtime = (p) => String(p?.showtimeId) === String(showtimeId);

    const onLocked = (p) => {
      if (!sameShowtime(p)) return;
      setLockedByOthers((prev) => new Set([...prev, ...p.seatCodes]));
    };
    const onUnlocked = (p) => {
      if (!sameShowtime(p)) return;
      setLockedByOthers((prev) => {
        const next = new Set(prev);
        p.seatCodes.forEach((c) => next.delete(c));
        return next;
      });
    };
    const onSeatStatus = (p) => {
      if (!sameShowtime(p)) return;
      setLockedByOthers((prev) => {
        const next = new Set(prev);
        p.seatCodes.forEach((c) => next.delete(c));
        return next;
      });
      latest.current.onStatus?.(p.seatCodes, p.status);
    };
    const onShowtime = (p) => {
      if (sameShowtime(p)) latest.current.onShowtimeStatus?.(p.status);
    };

    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);
    socket.on("seats:locked", onLocked);
    socket.on("seats:unlocked", onUnlocked);
    socket.on("seats:status", onSeatStatus);
    socket.on("showtime:status", onShowtime);

    if (socket.connected) onConnect();
    else socket.connect();

    return () => {
      active = false;
      socket.off("connect", onConnect);
      socket.off("disconnect", onDisconnect);
      socket.off("seats:locked", onLocked);
      socket.off("seats:unlocked", onUnlocked);
      socket.off("seats:status", onSeatStatus);
      socket.off("showtime:status", onShowtime);
      // Ngắt kết nối -> server tự nhả mọi ghế mình đang chọn
      socket.disconnect();
    };
  }, [showtimeId]);

  // Khóa tạm ghế. Mất kết nối / quá 3 giây không phản hồi thì coi như ổn (vẫn chọn được, chỉ không realtime).
  const lockSeat = useCallback(
    (seatCode) =>
      new Promise((resolve) => {
        const socket = getSocket();
        if (!socket.connected) return resolve({ ok: true, offline: true });
        return socket.timeout(3000).emit("seat:select", { showtimeId, seatCode }, (err, res) => {
          if (err) resolve({ ok: true, offline: true });
          else resolve(res || { ok: true });
        });
      }),
    [showtimeId]
  );

  const unlockSeat = useCallback(
    (seatCode) => {
      const socket = getSocket();
      if (socket.connected) socket.emit("seat:deselect", { showtimeId, seatCode });
    },
    [showtimeId]
  );

  return { connected, lockedByOthers, ttlSeconds, lockSeat, unlockSeat };
}
