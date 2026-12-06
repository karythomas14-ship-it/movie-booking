// TV4
// Bọc các lệnh gọi API server cho phần Stats để React gọi
import api from "./api";
import { authConfig } from "./bookingService";

export const getDashboardStats = async ({ from, to } = {}) => {
  const params = {};
  if (from) params.from = from;
  if (to) params.to = to;
  const res = await api.get("/admin/dashboard", authConfig(params));
  return res.data.data;
};
