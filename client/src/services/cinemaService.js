import axios from 'axios';

/**
 * Base URL API lấy từ biến môi trường Vite.
 * Fallback: http://localhost:5000/api (môi trường dev mặc định của nhóm).
 *
 * LƯU Ý: Nếu Leader cấu hình Vite proxy '/api' → đặt VITE_API_URL=/api
 * và KHÔNG để fallback trỏ thẳng http://localhost:5000/api.
 * Khi có instance dùng chung (VD: src/services/api.js), thay instance này.
 */
const API_BASE_URL =
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_URL) ||
  'http://localhost:5000/api';

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' },
});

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
   PUBLIC — Dành cho trang khách hàng (CinemaList)
   ====================================================================== */

/**
 * Lấy danh sách rạp đang hoạt động — GET /cinemas
 * Backend đã lọc status: active. Lọc lại ở client để phòng response lệch.
 *
 * @param {{ signal?: AbortSignal }} [options]
 * @returns {Promise<Array<Object>>}
 */
export async function getCinemas({ signal } = {}) {
  const response = await apiClient.get('/cinemas', { signal });
  const list = assertArrayPayload(response?.data?.data, '/cinemas');
  return list.filter((cinema) => cinema?.status === 'active');
}

/**
 * Lấy chi tiết một rạp — GET /cinemas/:id
 *
 * @param {string} id — ID rạp
 * @param {{ signal?: AbortSignal }} [options]
 * @returns {Promise<Object>}
 */
export async function getCinemaById(id, { signal } = {}) {
  if (!id || typeof id !== 'string' || !id.trim()) {
    throw new Error('Mã rạp không hợp lệ.');
  }

  const response = await apiClient.get(
    `/cinemas/${encodeURIComponent(id.trim())}`,
    { signal }
  );

  const cinema = response?.data?.data;

  if (!cinema || typeof cinema !== 'object' || Array.isArray(cinema)) {
    const err = new Error('Dữ liệu chi tiết rạp không đúng định dạng.');
    err.status = null;
    err.errors = [];
    err.isNetworkError = false;
    err.isInvalidPayload = true;
    throw err;
  }

  return cinema;
}

/* ======================================================================
   ADMIN — Dành cho trang quản trị (CinemaManagement)
   ====================================================================== */

/**
 * Thêm rạp mới — POST /cinemas
 *
 * @param {Object} cinemaData — Dữ liệu rạp cần tạo
 * @returns {Promise<Object>} — Rạp vừa tạo
 */
export async function createCinema(cinemaData) {
  const response = await apiClient.post('/cinemas', cinemaData);
  return response?.data?.data;
}

/**
 * Cập nhật rạp — PUT /cinemas/:id
 *
 * @param {string} id — ID rạp
 * @param {Object} cinemaData — Dữ liệu cần cập nhật
 * @returns {Promise<Object>} — Rạp sau cập nhật
 */
export async function updateCinema(id, cinemaData) {
  const response = await apiClient.put(
    `/cinemas/${encodeURIComponent(id)}`,
    cinemaData
  );
  return response?.data?.data;
}

/**
 * Ngừng hoạt động rạp (soft delete) — DELETE /cinemas/:id
 * Backend chuyển status → 'inactive'.
 *
 * @param {string} id — ID rạp
 * @returns {Promise<Object>} — Rạp sau khi ngừng hoạt động
 */
export async function deleteCinema(id) {
  const response = await apiClient.delete(
    `/cinemas/${encodeURIComponent(id)}`
  );
  return response?.data?.data;
}

export default {
  getCinemas,
  getCinemaById,
  createCinema,
  updateCinema,
  deleteCinema,
};

