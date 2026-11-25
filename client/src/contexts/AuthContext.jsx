/* eslint-disable react-refresh/only-export-components */
import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
} from "react";

import api from "../services/api";

// Tạo Context
const AuthContext = createContext(null);

// Tên key lưu token
const TOKEN_KEY = "token";

// Provider
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // Đăng xuất
  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    setUser(null);
  }, []);

  // Làm mới thông tin người dùng hiện tại từ Backend
  const refreshUser = useCallback(async () => {
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) {
      setUser(null);
      return null;
    }

    try {
      const response = await api.get("/auth/me", {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const result = response.data?.data;
      const currentUser = result?.user || result;

      if (!currentUser) {
        throw new Error("Không tìm thấy thông tin người dùng");
      }

      setUser(currentUser);
      return currentUser;
    } catch {
      localStorage.removeItem(TOKEN_KEY);
      setUser(null);
      return null;
    }
  }, []);

  // Kiểm tra trạng thái đăng nhập khi mở website
  useEffect(() => {
    const checkAuth = async () => {
      const token = localStorage.getItem(TOKEN_KEY);

      if (!token) {
        setLoading(false);
        return;
      }

      try {
        await refreshUser();
      } finally {
        setLoading(false);
      }
    };

    checkAuth();
  }, [refreshUser]);

  // Lắng nghe sự kiện token hết hạn hoặc đồng bộ giữa các tab
  useEffect(() => {
    const handleUnauthorized = () => {
      logout();
    };

    const handleStorageChange = (event) => {
      if (event.key === TOKEN_KEY) {
        if (!event.newValue) {
          setUser(null);
        } else {
          refreshUser();
        }
      }
    };

    window.addEventListener("auth:unauthorized", handleUnauthorized);
    window.addEventListener("storage", handleStorageChange);

    return () => {
      window.removeEventListener("auth:unauthorized", handleUnauthorized);
      window.removeEventListener("storage", handleStorageChange);
    };
  }, [logout, refreshUser]);

  // Đăng nhập
  const login = async (email, password) => {
    const response = await api.post("/auth/login", {
      email,
      password,
    });

    const result = response.data?.data;
    const token = result?.token;
    const loggedInUser = result?.user;

    if (!token || !loggedInUser) {
      throw new Error("Dữ liệu đăng nhập không hợp lệ");
    }

    localStorage.setItem(TOKEN_KEY, token);
    setUser(loggedInUser);

    return loggedInUser;
  };

  // Đăng ký
  const register = async (userData) => {
    const response = await api.post("/auth/register", userData);
    return response.data;
  };

  // Cập nhật thông tin người dùng trong state
  const updateUser = (updatedUser) => {
    setUser((currentUser) => ({
      ...currentUser,
      ...updatedUser,
    }));
  };

  // Kiểm tra quyền admin và staff
  const isAdmin = user?.role === "admin";
  const isStaff = user?.role === "staff";
  const isStaffOrAdmin = user?.role === "admin" || user?.role === "staff";

  // Kiểm tra đăng nhập
  const isAuthenticated = Boolean(user);

  const value = {
    user,
    loading,
    isAuthenticated,
    isAdmin,
    isStaff,
    isStaffOrAdmin,
    login,
    register,
    logout,
    updateUser,
    refreshUser,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// Custom Hook
export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth phải được sử dụng bên trong AuthProvider");
  }

  return context;
}

export default AuthContext;
