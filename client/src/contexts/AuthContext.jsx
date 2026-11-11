import React, {
  createContext,
  useContext,
  useEffect,
  useState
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

  // Kiểm tra trạng thái đăng nhập khi mở website
  useEffect(() => {

    const checkAuth = async () => {

      const token = localStorage.getItem(TOKEN_KEY);

      if (!token) {
        setLoading(false);
        return;
      }

      try {

        const response = await api.get("/auth/me", {
          headers: {
            Authorization: `Bearer ${token}`
          }
        });

        const result = response.data?.data;

        const currentUser = result?.user || result;

        if (!currentUser) {
          throw new Error("Không tìm thấy thông tin người dùng");
        }

        setUser(currentUser);

      } catch (error) {

        localStorage.removeItem(TOKEN_KEY);
        setUser(null);

      } finally {

        setLoading(false);

      }
    };

    checkAuth();

  }, []);

  // Đăng nhập
  const login = async (email, password) => {

    const response = await api.post("/auth/login", {
      email,
      password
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

  // Đăng xuất
  const logout = () => {

    localStorage.removeItem(TOKEN_KEY);

    setUser(null);
  };

  // Cập nhật thông tin người dùng
  const updateUser = (updatedUser) => {

    setUser((currentUser) => ({
      ...currentUser,
      ...updatedUser
    }));

  };

  // Kiểm tra quyền admin
  const isAdmin = user?.role === "admin";

  // Kiểm tra đăng nhập
  const isAuthenticated = Boolean(user);

  const value = {
    user,
    loading,
    isAuthenticated,
    isAdmin,
    login,
    register,
    logout,
    updateUser
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

// Custom Hook
export function useAuth() {

  const context = useContext(AuthContext);

  if (!context) {
    throw new Error(
      "useAuth phải được sử dụng bên trong AuthProvider"
    );
  }

  return context;
}

export default AuthContext;