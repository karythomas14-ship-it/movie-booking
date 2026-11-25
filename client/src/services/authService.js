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

  /**
   * Yêu cầu gửi email đặt lại mật khẩu
   * @param {string} email
   */
  forgotPassword: async (email) => {
    const response = await api.post("/auth/forgot-password", { email });
    return response.data;
  },

  /**
   * Đặt lại mật khẩu mới bằng token
   * @param {{ token: string, password: string, confirmPassword?: string }} payload
   */
  resetPassword: async (payload) => {
    const response = await api.post("/auth/reset-password", payload);
    return response.data;
  },
};

export default authService;
