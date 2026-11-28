import api from "./api";

/**
 * Phân loại lỗi API để giao diện phân biệt rõ Network Error, Server Error và dữ liệu trống
 * @param {any} error
 * @param {string} defaultMessage
 */
export const resolveContentError = (
  error,
  defaultMessage = "Không thể tải dữ liệu từ máy chủ."
) => {
  if (!error?.response) {
    return {
      type: "network",
      message:
        "Không thể kết nối tới máy chủ. Vui lòng kiểm tra kết nối mạng và thử lại.",
    };
  }

  const status = error.response.status;
  const serverMsg = error.response?.data?.message;

  if (status >= 500) {
    return {
      type: "server",
      message:
        serverMsg || "Lỗi máy chủ khi tải dữ liệu. Vui lòng thử lại sau.",
    };
  }

  if (status === 404 || status === 400) {
    return {
      type: "not_found",
      message: serverMsg || defaultMessage,
    };
  }

  return {
    type: "api",
    message: serverMsg || defaultMessage,
  };
};

// --- UPLOAD IMAGE API (ADMIN) ---
/**
 * Upload file ảnh từ máy tính lên Backend (/api/uploads/image)
 * @param {File} file
 * @param {"banner" | "promotion" | "news"} category
 * @param {(percent: number) => void} [onProgress]
 */
export const uploadAdminImage = async (file, category = "banner", onProgress) => {
  const formData = new FormData();
  formData.append("category", category);
  formData.append("file", file);

  const res = await api.post("/uploads/image", formData, {
    headers: {
      "Content-Type": "multipart/form-data",
    },
    onUploadProgress: (progressEvent) => {
      if (onProgress && progressEvent.total) {
        const percent = Math.round(
          (progressEvent.loaded * 100) / progressEvent.total
        );
        onProgress(percent);
      }
    },
  });

  return res.data;
};

// --- PUBLIC APIs (CHỈ LẤY DỮ LIỆU THẬT TỪ MONGODB, KHÔNG DÙNG DỮ LIỆU MẶC ĐỊNH) ---
export const getActiveBanners = async () => {
  const res = await api.get("/banners");
  const list = res.data?.data;
  return Array.isArray(list) ? list : [];
};

export const getPublicPromotions = async () => {
  const res = await api.get("/promotions");
  const list = res.data?.data;
  return Array.isArray(list) ? list : [];
};

export const getPromotionDetail = async (id) => {
  const res = await api.get(`/promotions/${id}`);
  return res.data?.data;
};

export const getPublishedNews = async (params = {}) => {
  const res = await api.get("/news", { params });
  const list = res.data?.data;
  return Array.isArray(list) ? list : [];
};

export const getNewsDetail = async (id) => {
  const res = await api.get(`/news/${id}`);
  return res.data?.data;
};

export const sendContactMessage = async (payload) => {
  const res = await api.post("/contacts", payload);
  return res.data;
};

export const getPublishedFaqs = async (params = {}) => {
  const res = await api.get("/faqs", { params });
  return Array.isArray(res.data?.data) ? res.data.data : [];
};

// --- ADMIN APIs: BANNERS ---
export const getBannersAdmin = async (params = {}) => {
  const res = await api.get("/banners/admin", { params });
  return res.data;
};

export const createBannerAdmin = async (payload) => {
  const res = await api.post("/banners", payload);
  return res.data;
};

export const updateBannerAdmin = async (id, payload) => {
  const res = await api.put(`/banners/${id}`, payload);
  return res.data;
};

export const toggleBannerAdmin = async (id) => {
  const res = await api.patch(`/banners/${id}/toggle`);
  return res.data;
};

export const deleteBannerAdmin = async (id) => {
  const res = await api.delete(`/banners/${id}`);
  return res.data;
};

// --- ADMIN APIs: PROMOTIONS ---
export const getPromotionsAdmin = async (params = {}) => {
  const res = await api.get("/promotions/admin", { params });
  return res.data;
};

export const createPromotionAdmin = async (payload) => {
  const res = await api.post("/promotions", payload);
  return res.data;
};

export const updatePromotionAdmin = async (id, payload) => {
  const res = await api.put(`/promotions/${id}`, payload);
  return res.data;
};

export const togglePromotionAdmin = async (id) => {
  const res = await api.patch(`/promotions/${id}/toggle`);
  return res.data;
};

export const deletePromotionAdmin = async (id) => {
  const res = await api.delete(`/promotions/${id}`);
  return res.data;
};

// --- ADMIN APIs: NEWS ---
export const getNewsAdmin = async (params = {}) => {
  const res = await api.get("/news/admin", { params });
  return res.data;
};

export const createNewsAdmin = async (payload) => {
  const res = await api.post("/news", payload);
  return res.data;
};

export const updateNewsAdmin = async (id, payload) => {
  const res = await api.put(`/news/${id}`, payload);
  return res.data;
};

export const updateNewsStatusAdmin = async (id, status) => {
  const res = await api.patch(`/news/${id}/status`, { status });
  return res.data;
};

export const deleteNewsAdmin = async (id) => {
  const res = await api.delete(`/news/${id}`);
  return res.data;
};

// --- ADMIN APIs: CONTACTS ---
export const getContactsAdmin = async (params = {}) => {
  const res = await api.get("/contacts/admin", { params });
  return res.data;
};

export const updateContactAdmin = async (id, payload) => {
  const res = await api.patch(`/contacts/admin/${id}`, payload);
  return res.data;
};

export const deleteContactAdmin = async (id) => {
  const res = await api.delete(`/contacts/admin/${id}`);
  return res.data;
};

// --- ADMIN APIs: FAQS ---
export const getFaqsAdmin = async (params = {}) => {
  const res = await api.get("/faqs/admin", { params });
  return res.data;
};

export const createFaqAdmin = async (payload) => {
  const res = await api.post("/faqs", payload);
  return res.data;
};

export const updateFaqAdmin = async (id, payload) => {
  const res = await api.put(`/faqs/${id}`, payload);
  return res.data;
};

export const toggleFaqAdmin = async (id) => {
  const res = await api.patch(`/faqs/${id}/toggle`);
  return res.data;
};

export const deleteFaqAdmin = async (id) => {
  const res = await api.delete(`/faqs/${id}`);
  return res.data;
};
