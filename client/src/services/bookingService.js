// TV4
// File bọc các lệnh gọi API server cho phần Booking để React gọi
import api from "./api";
import { getErrorMessage } from "./showtimeService";

export { getErrorMessage };

const TOKEN_KEY = "token";

export const authConfig = (params) => {
  const token = localStorage.getItem(TOKEN_KEY);
  return {
    params,
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  };
};

const cleanParams = (params = {}) =>
  Object.fromEntries(
    Object.entries(params).filter(
      ([, value]) => value !== undefined && value !== null && value !== ""
    )
  );

const toComboPayload = (combos = []) =>
  combos
    .filter((item) => item.quantity > 0)
    .map(({ comboId, quantity }) => ({ comboId, quantity }));

export const quoteBooking = async ({ showtimeId, seats, combos, voucherCode }) => {
  const res = await api.post(
    "/bookings/quote",
    { showtimeId, seats, combos: toComboPayload(combos), voucherCode },
    authConfig()
  );
  return res.data.data;
};

export const createBooking = async ({ showtimeId, seats, combos, voucherCode }) => {
  const res = await api.post(
    "/bookings",
    { showtimeId, seats, combos: toComboPayload(combos), voucherCode },
    authConfig()
  );
  return res.data.data;
};

export const getMyBookings = async (params) => {
  const res = await api.get("/bookings/my-bookings", authConfig(cleanParams(params)));
  return res.data.data;
};

export const getBookingById = async (id) => {
  const res = await api.get(`/bookings/${id}`, authConfig());
  return res.data.data;
};

export const cancelBooking = async (id, reason = "") => {
  const res = await api.put(`/bookings/${id}/cancel`, { reason }, authConfig());
  return res.data;
};

export const getAllBookings = async (params) => {
  const res = await api.get("/bookings", authConfig(cleanParams(params)));
  return res.data.data;
};

export const verifyTicket = async (code) => {
  const res = await api.post("/bookings/verify-ticket", { code }, authConfig());
  return res.data.data;
};

export const checkInTicket = async (code) => {
  const res = await api.post("/bookings/check-in", { code }, authConfig());
  return res.data.data;
};

export const resendTicketEmail = async (id) => {
  const res = await api.post(`/bookings/${id}/resend-email`, {}, authConfig());
  return res.data;
};
