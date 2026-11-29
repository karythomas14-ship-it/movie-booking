import api from "./api";

// Chấp nhận cả 2 kiểu api.js: trả nguyên response axios, hoặc đã unwrap sẵn trong interceptor
const body = (res) => (res && res.config ? res.data : res);

export const errMsg = (err, fallback = "Đã có lỗi xảy ra, vui lòng thử lại") =>
  err?.response?.data?.message || err?.message || fallback;

export const catalogService = {
  // Ô tìm kiếm trên menu. Trả { success, message, data: [movie gọn] }
  searchMovies: (q, { limit = 6, signal } = {}) =>
    api.get("/movies/search", { params: { q, limit }, signal }).then(body),

  // params: { status, genre, q, sort, page, limit }
  getMovies: (params) => api.get("/movies", { params }).then(body),

  // params: { city, q }
  getCinemas: (params) => api.get("/cinemas", { params }).then(body),
};
