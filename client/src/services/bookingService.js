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

export const createBooking = async ({ showtimeId, seats }) => {
  const res = await api.post("/bookings", { showtimeId, seats }, authConfig());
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

export const cancelBooking = async (id) => {
  const res = await api.put(`/bookings/${id}/cancel`, {}, authConfig());
  return res.data.data;
};

export const getAllBookings = async (params) => {
  const res = await api.get("/bookings", authConfig(cleanParams(params)));
  return res.data.data;
};

