import api from "./api";

const authService = {
  /**
   * Đăng ký tài khoản mới
   * @param {{ fullName: string, email: string, password: string, phone?: string }} payload
   */
  register: async (payload) => {
    const response = await api.post("/auth/register", payload);
    return response.data;
  },

  /**
   * Đăng nhập
   * @param {{ email: string, password: string }} payload
   */
  login: async (payload) => {
    const response = await api.post("/auth/login", payload);
    return response.data;
  },

  /**
   * Lấy thông tin người dùng hiện tại
   */
  getMe: async () => {
    const response = await api.get("/auth/me");
    return response.data;
  },
};

export default authService;