import api from "./api";
import {
  validatePasswordMatch,
  validatePasswordStrength,
} from "../utils/passwordValidation";

/**
 * Lấy danh sách người dùng dành cho Admin (có tìm kiếm, lọc, phân trang, sắp xếp)
 * @param {{ search?: string, role?: string, status?: string, page?: number, limit?: number, sortBy?: string, sortOrder?: string }} params
 */
export const getUsers = async (params = {}) => {
  const response = await api.get("/users", { params });
  return response.data;
};

/**
 * Khóa hoặc mở khóa tài khoản người dùng (Admin)
 * @param {string} userId
 * @param {"active" | "blocked"} status
 */
export const updateUserStatus = async (userId, status) => {
  const response = await api.put(`/users/${userId}/status`, { status });
  return response.data;
};

/**
 * Đổi vai trò tài khoản người dùng (Admin)
 * @param {string} userId
 * @param {"user" | "staff" | "admin"} role
 */
export const updateUserRole = async (userId, role) => {
  const response = await api.put(`/users/${userId}/role`, { role });
  return response.data;
};

/**
 * Cập nhật hồ sơ cá nhân của người dùng đang đăng nhập
 * @param {{ fullName?: string, phone?: string, avatar?: string }} profileData
 */
export const updateMyProfile = async (profileData) => {
  const response = await api.put("/users/me", profileData);
  return response.data;
};

/**
 * Đổi mật khẩu của người dùng đang đăng nhập
 * @param {{ currentPassword: string, newPassword: string, confirmPassword?: string }} passwordData
 */
export const changeMyPassword = async (passwordData) => {
  const passwordError = validatePasswordStrength(
    passwordData?.newPassword,
    "Mật khẩu mới"
  );
  if (passwordError) {
    throw new Error(passwordError);
  }
  if (passwordData?.confirmPassword !== undefined) {
    const matchError = validatePasswordMatch(
      passwordData.newPassword,
      passwordData.confirmPassword,
      "Vui lòng xác nhận mật khẩu mới"
    );
    if (matchError) {
      throw new Error(matchError);
    }
  }
  const response = await api.put("/users/change-password", passwordData);
  return response.data;
};

const userService = {
  getUsers,
  updateUserStatus,
  updateUserRole,
  updateMyProfile,
  changeMyPassword,
};

export default userService;
