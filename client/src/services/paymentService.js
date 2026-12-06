// TV4
// File bọc các lệnh gọi API server cho phần Payment để React gọi
import api from "./api";
import { authConfig } from "./bookingService";

export const getPaymentConfig = async () => {
  const res = await api.get("/payments/config", authConfig());
  return res.data.data;
};

export const payMock = async ({ bookingId, method = "mock", result }) => {
  const res = await api.post("/payments/mock", { bookingId, method, result }, authConfig());
  return res.data.data;
};

export const createVnpayPayment = async ({ bookingId, bankCode = "" }) => {
  const res = await api.post("/payments/vnpay/create", { bookingId, bankCode }, authConfig());
  return res.data.data;
};

export const getPaymentById = async (id) => {
  const res = await api.get(`/payments/${id}`, authConfig());
  return res.data.data;
};
