// TV4
// Bọc các lệnh gọi API server cho phần Voucher để React gọi
import api from "./api";
import { authConfig } from "./bookingService";

const cleanParams = (params = {}) =>
  Object.fromEntries(
    Object.entries(params).filter(
      ([, value]) => value !== undefined && value !== null && value !== ""
    )
  );

export const getAvailableVouchers = async () => {
  const res = await api.get("/vouchers/available", authConfig());
  return res.data.data;
};

export const getManagedVouchers = async (params) => {
  const res = await api.get("/vouchers", authConfig(cleanParams(params)));
  return res.data.data;
};

export const createVoucher = async (payload) => {
  const res = await api.post("/vouchers", payload, authConfig());
  return res.data;
};

export const updateVoucher = async (id, payload) => {
  const res = await api.put(`/vouchers/${id}`, payload, authConfig());
  return res.data;
};

export const deleteVoucher = async (id) => {
  const res = await api.delete(`/vouchers/${id}`, authConfig());
  return res.data;
};
