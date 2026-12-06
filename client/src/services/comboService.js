// TV4
// File bọc các lệnh gọi API server cho phần Combo để React gọi
import api from "./api";
import { authConfig } from "./bookingService";

const cleanParams = (params = {}) =>
  Object.fromEntries(
    Object.entries(params).filter(
      ([, value]) => value !== undefined && value !== null && value !== ""
    )
  );

export const getActiveCombos = async () => {
  const res = await api.get("/combos");
  return res.data.data;
};

export const getManagedCombos = async (params) => {
  const res = await api.get("/combos/manage", authConfig(cleanParams(params)));
  return res.data.data;
};

export const createCombo = async (payload) => {
  const res = await api.post("/combos", payload, authConfig());
  return res.data;
};

export const updateCombo = async (id, payload) => {
  const res = await api.put(`/combos/${id}`, payload, authConfig());
  return res.data;
};

export const deleteCombo = async (id) => {
  const res = await api.delete(`/combos/${id}`, authConfig());
  return res.data;
};
