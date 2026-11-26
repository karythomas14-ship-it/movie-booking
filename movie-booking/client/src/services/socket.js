// =====================================================
// TV3 - Kết nối Socket.IO dùng chung (ghế cập nhật realtime)
// Địa chỉ lấy từ VITE_SOCKET_URL, nếu không có thì suy ra từ VITE_API_URL (bỏ đuôi /api).
// =====================================================
import { io } from "socket.io-client";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || API_URL.replace(/\/api\/?$/, "");

let socket = null;

// autoConnect = false: chỉ kết nối khi một trang gọi socket.connect() (vd trang chọn ghế)
export const getSocket = () => {
  if (!socket) {
    socket = io(SOCKET_URL, {
      autoConnect: false,
      transports: ["websocket", "polling"],
      reconnectionDelayMax: 5000,
    });
  }
  return socket;
};
