import axios from 'axios';

/**
 * Base URL API lấy từ biến môi trường Vite.
 * Fallback: http://localhost:5000/api (môi trường dev mặc định của nhóm).
 *
 * LƯU Ý: Nếu Leader cấu hình Vite proxy '/api' → đặt VITE_API_URL=/api
 * và KHÔNG để fallback trỏ thẳng http://localhost:5000/api (tránh vừa proxy vừa gọi URL tuyệt đối).
 */
const API_BASE_URL =
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_URL) ||
  'http://localhost:5000/api';

const VALID_STATUSES = ['now_showing', 'upcoming', 'ended'];

/**
 * Axios instance dùng riêng cho module Movie.
 * Khi Leader có instance dùng chung (VD: src/services/api.js),
 * thay instance này bằng instance đó — logic còn lại giữ nguyên.
 */
const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' },
});

/**
 * Interceptor chuẩn hoá lỗi:
 * - Giữ HTTP status (error.status)
 * - Giữ mảng lỗi chi tiết (error.errors)
 * - Đánh dấu lỗi mất kết nối (error.isNetworkError)
 * - Thứ tự ưu tiên message:
 *     1) Message từ Backend (error.response.data.message)
 *     2) Mất kết nối (không có error.response)
 *     3) HTTP error không có message → thông báo lỗi máy chủ
 * - Bỏ qua lỗi do AbortController (giữ nguyên CanceledError cho component xử lý)
 */
// Gắn JWT (nếu đã đăng nhập) để gọi được API admin
apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    // Request bị component chủ động hủy → trả nguyên CanceledError
    // để component dùng isAbortError() nhận diện và bỏ qua.
    if (error?.code === 'ERR_CANCELED' || error?.name === 'CanceledError') {
      return Promise.reject(error);
    }

    const backendMessage = error?.response?.data?.message;
    const hasResponse = Boolean(error?.response);

    let message;
    if (backendMessage) {
      message = backendMessage;
    } else if (!hasResponse) {
      message = 'Không thể kết nối máy chủ, vui lòng kiểm tra kết nối mạng.';
    } else {
      message = 'Máy chủ trả về lỗi, vui lòng thử lại.';
    }

    const enriched = new Error(message);
    enriched.status = error?.response?.status ?? null;
    enriched.errors = Array.isArray(error?.response?.data?.errors)
      ? error.response.data.errors
      : [];
    enriched.isNetworkError = !hasResponse;
    return Promise.reject(enriched);
  }
);

/**
 * Kiểm tra response.data.data có phải array không.
 * Nếu không → ném lỗi rõ ràng thay vì âm thầm trả về [].
 */
function assertArrayPayload(payload, endpoint) {
  if (!Array.isArray(payload)) {
    const err = new Error(
      `Dữ liệu trả về từ ${endpoint} không đúng định dạng (mong đợi mảng).`
    );
    err.status = null;
    err.errors = [];
    err.isNetworkError = false;
    err.isInvalidPayload = true;
    throw err;
  }
  return payload;
}

/* ======================================================================
   PUBLIC — Dành cho trang khách hàng (MovieList, MovieDetail)
   ====================================================================== */

/**
 * Lấy danh sách phim theo trạng thái.
 *
 * @param {'now_showing'|'upcoming'|'ended'} status
 * @param {{ signal?: AbortSignal }} [options]
 * @returns {Promise<Array<Object>>}
 */
export async function getMoviesByStatus(status, { signal } = {}) {
  if (!VALID_STATUSES.includes(status)) {
    throw new Error(
      `Trạng thái phim không hợp lệ: "${status}". Chỉ chấp nhận: ${VALID_STATUSES.join(', ')}.`
    );
  }
  const response = await apiClient.get('/movies', { params: { status }, signal });
  const list = assertArrayPayload(response?.data?.data, '/movies');
  // Phòng trường hợp Backend bỏ qua query `status` → vẫn lọc lại ở client.
  return list.filter((movie) => movie?.status === status);
}

/**
 * Tìm kiếm phim theo tên — GET /movies/search?q=
 * Đã lọc bỏ `ended` để không hiển thị ở danh sách công khai.
 *
 * @param {string} keyword
 * @param {{ signal?: AbortSignal }} [options]
 * @returns {Promise<Array<Object>>}
 */
export async function searchMovies(keyword, { signal } = {}) {
  const q = (keyword || '').trim();
  if (!q) return [];

  const response = await apiClient.get('/movies/search', { params: { q }, signal });
  const list = assertArrayPayload(response?.data?.data, '/movies/search');
  return list.filter((movie) => movie?.status !== 'ended');
}

/**
 * Lấy thông tin chi tiết một phim.
 *
 * @param {string} id
 * @param {{ signal?: AbortSignal }} [options]
 * @returns {Promise<Object>}
 */
export async function getMovieById(id, { signal } = {}) {
  if (!id || typeof id !== 'string' || !id.trim()) {
    throw new Error('Mã phim không hợp lệ.');
  }

  const response = await apiClient.get(
    `/movies/${encodeURIComponent(id.trim())}`,
    { signal }
  );

  const movie = response?.data?.data;

  if (!movie || typeof movie !== 'object' || Array.isArray(movie)) {
    const err = new Error('Dữ liệu chi tiết phim không đúng định dạng.');
    err.status = null;
    err.errors = [];
    err.isNetworkError = false;
    err.isInvalidPayload = true;
    throw err;
  }

  return movie;
}

/* ======================================================================
   ADMIN — Dành cho trang quản trị (MovieManagement)
   ====================================================================== */

/**
 * Lấy tất cả phim (không lọc status) — dùng cho bảng quản trị.
 * GET /movies (không truyền query status)
 *
 * @param {{ signal?: AbortSignal }} [options]
 * @returns {Promise<Array<Object>>}
 */
export async function getAllMoviesAdmin({ signal } = {}) {
  const response = await apiClient.get('/movies', { signal });
  return assertArrayPayload(response?.data?.data, '/movies');
}

/**
 * Thêm phim mới — POST /movies
 *
 * @param {Object} movieData — Dữ liệu phim cần tạo
 * @returns {Promise<Object>} — Phim vừa tạo
 */
export async function createMovie(movieData) {
  const response = await apiClient.post('/movies', movieData);
  return response?.data?.data;
}

/**
 * Cập nhật phim — PUT /movies/:id
 *
 * @param {string} id — ID phim
 * @param {Object} movieData — Dữ liệu cần cập nhật
 * @returns {Promise<Object>} — Phim sau cập nhật
 */
export async function updateMovie(id, movieData) {
  const response = await apiClient.put(
    `/movies/${encodeURIComponent(id)}`,
    movieData
  );
  return response?.data?.data;
}

/**
 * Ngừng chiếu phim (soft delete) — DELETE /movies/:id
 * Backend chuyển status → 'ended'.
 *
 * @param {string} id — ID phim
 * @returns {Promise<Object>} — Phim sau khi ngừng chiếu
 */
export async function deleteMovie(id) {
  const response = await apiClient.delete(
    `/movies/${encodeURIComponent(id)}`
  );
  return response?.data?.data;
}

export default {
  getMoviesByStatus,
  searchMovies,
  getMovieById,
  getAllMoviesAdmin,
  createMovie,
  updateMovie,
  deleteMovie,
};

