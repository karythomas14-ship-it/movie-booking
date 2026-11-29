import api from "./api";

const body = (res) => (res && res.config ? res.data : res);

export { errMsg } from "./catalogService";

export const reviewService = {
  listByMovie: (movieId, params) => api.get(`/reviews/movie/${movieId}`, { params }).then(body),
  getMine: (movieId) => api.get(`/reviews/movie/${movieId}/mine`).then(body),
  create: (movieId, payload) => api.post(`/reviews/movie/${movieId}`, payload).then(body),
  update: (id, payload) => api.put(`/reviews/${id}`, payload).then(body),
  remove: (id) => api.delete(`/reviews/${id}`).then(body),

  // Admin
  adminList: (params) => api.get("/reviews", { params }).then(body),
  setStatus: (id, payload) => api.put(`/reviews/${id}/status`, payload).then(body),
};
