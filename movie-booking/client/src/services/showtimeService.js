// =====================================================
// TV3 - Gọi API Suất chiếu + Phòng chiếu
// =====================================================

import api from "./api";

const TOKEN_KEY = "token";

// Gửi kèm JWT cho các API cần đăng nhập
const authConfig = (params) => {
  const token = localStorage.getItem(TOKEN_KEY);
  return {
    params,
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  };
};

// Bỏ các tham số rỗng khỏi query
const cleanParams = (params = {}) =>
  Object.fromEntries(
    Object.entries(params).filter(
      ([, value]) => value !== undefined && value !== null && value !== ""
    )
  );

// Lấy thông báo lỗi dễ đọc từ response của backend
// Backend trả { success, message, data }; khi lỗi, data có thể là mảng chi tiết lỗi.
export const getErrorMessage = (error, fallback = "Đã có lỗi xảy ra") => {
  const body = error?.response?.data;
  const detail = Array.isArray(body?.data) ? body.data[0] : body?.errors?.[0];
  // message chung chung thì ưu tiên chi tiết lỗi cụ thể
  if (body?.message && body.message !== "Dữ liệu không hợp lệ") return body.message;
  return detail || body?.message || error?.message || fallback;
};

// Dữ liệu danh sách có thể là mảng hoặc { movies: [...] } tùy TV2 viết
const toArray = (data) => {
  if (Array.isArray(data)) return data;
  if (!data || typeof data !== "object") return [];
  return data.items || data.movies || data.cinemas || data.rooms || [];
};

// ---------------- SUẤT CHIẾU ----------------

// params: movieId, cinemaId, roomId, date (YYYY-MM-DD), upcoming, status
export const getShowtimes = async (params) => {
  const res = await api.get("/showtimes", { params: cleanParams(params) });
  return res.data.data;
};

export const getShowtimeById = async (id) => {
  const res = await api.get(`/showtimes/${id}`);
  return res.data.data;
};

// Sơ đồ ghế + trạng thái từng ghế của suất chiếu
export const getShowtimeSeats = async (id) => {
  const res = await api.get(`/showtimes/${id}/seats`);
  return res.data.data;
};

export const createShowtime = async (payload) => {
  const res = await api.post("/showtimes", payload, authConfig());
  return res.data.data;
};

export const updateShowtime = async (id, payload) => {
  const res = await api.put(`/showtimes/${id}`, payload, authConfig());
  return res.data.data;
};

export const cancelShowtime = async (id) => {
  const res = await api.delete(`/showtimes/${id}`, authConfig());
  return res.data.data;
};

// Tạo hàng loạt. payload.dryRun = true -> chỉ xem trước, không ghi DB
export const createShowtimesBulk = async (payload) => {
  const res = await api.post("/showtimes/bulk", payload, authConfig());
  return res.data.data;
};

// ---------------- BẢNG GIÁ ----------------

// Trả { items, pagination } (phân trang kiểu apiResponse của nhóm trưởng)
export const getPriceRules = async (params) => {
  const res = await api.get("/pricing", authConfig(cleanParams(params)));
  return res.data.data;
};

export const createPriceRule = async (payload) => {
  const res = await api.post("/pricing", payload, authConfig());
  return res.data.data;
};

export const updatePriceRule = async (id, payload) => {
  const res = await api.put(`/pricing/${id}`, payload, authConfig());
  return res.data.data;
};

export const deletePriceRule = async (id) => {
  const res = await api.delete(`/pricing/${id}`, authConfig());
  return res.data.data;
};

// Giá theo bảng giá cho 1 phòng + giờ chiếu: { standard, vip, couple, rule }
export const quotePrice = async (params) => {
  const res = await api.get("/pricing/quote", authConfig(cleanParams(params)));
  return res.data.data;
};

// ---------------- PHÒNG CHIẾU ----------------

// Admin: params gồm cinemaId, status
export const getRooms = async (params) => {
  const res = await api.get("/rooms", authConfig(cleanParams(params)));
  return res.data.data;
};

export const getRoomById = async (id) => {
  const res = await api.get(`/rooms/${id}`, authConfig());
  return res.data.data;
};

// Public: các phòng đang hoạt động của một rạp
export const getRoomsByCinema = async (cinemaId) => {
  const res = await api.get(`/cinemas/${cinemaId}/rooms`);
  return res.data.data;
};

export const createRoom = async (payload) => {
  const res = await api.post("/rooms", payload, authConfig());
  return res.data.data;
};

export const updateRoom = async (id, payload) => {
  const res = await api.put(`/rooms/${id}`, payload, authConfig());
  return res.data.data;
};

export const deactivateRoom = async (id) => {
  const res = await api.delete(`/rooms/${id}`, authConfig());
  return res.data.data;
};

// ---------------- DỮ LIỆU CỦA TV2 (dùng cho ô chọn) ----------------

export const fetchMovieOptions = async () => {
  const res = await api.get("/movies");
  return toArray(res.data.data);
};

export const fetchCinemaOptions = async () => {
  const res = await api.get("/cinemas");
  return toArray(res.data.data);
};
