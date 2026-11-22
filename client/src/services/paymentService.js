import api from "./api";
import { authConfig } from "./bookingService";

export const payMock = async ({ bookingId, method = "mock", result }) => {
  const res = await api.post("/payments/mock", { bookingId, method, result }, authConfig());
  return res.data.data;
};

export const getPaymentById = async (id) => {
  const res = await api.get(`/payments/${id}`, authConfig());
  return res.data.data;
};

