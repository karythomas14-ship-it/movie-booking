import React, { useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import "../../styles/tv1-theme.css";
import "../../styles/tv1-auth.css";

function Login() {
  const { login, isAuthenticated, isAdmin } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Thông báo chuyển sang từ trang Đăng ký (nếu có)
  const successMessage = location.state?.registeredMessage || "";

  // Nếu đã đăng nhập, điều hướng phù hợp theo quyền
  React.useEffect(() => {
    if (isAuthenticated) {
      const from = location.state?.from?.pathname;
      if (from && from !== "/login" && from !== "/register") {
        navigate(from, { replace: true });
      } else if (isAdmin) {
        navigate("/admin/users", { replace: true });
      } else {
        navigate("/profile", { replace: true });
      }
    }
  }, [isAuthenticated, isAdmin, navigate, location.state]);

  const validateForm = () => {
    const newErrors = {};
    const trimmedEmail = email.trim();

    if (!trimmedEmail) {
      newErrors.email = "Vui lòng nhập địa chỉ email";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      newErrors.email = "Địa chỉ email không đúng định dạng";
    }

    if (!password) {
      newErrors.password = "Vui lòng nhập mật khẩu";
    } else if (password.length < 8) {
      newErrors.password = "Mật khẩu phải có ít nhất 8 ký tự";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    setApiError("");
    if (!validateForm()) return;

    setIsSubmitting(true);
    try {
      const loggedInUser = await login(email.trim(), password);
      const from = location.state?.from?.pathname;

      if (from && from !== "/login" && from !== "/register") {
        navigate(from, { replace: true });
      } else if (loggedInUser?.role === "admin") {
        navigate("/admin/users", { replace: true });
      } else {
        navigate("/", { replace: true });
      }
    } catch (error) {
      const message =
        error.response?.data?.message ||
        error.message ||
        "Đăng nhập thất bại. Vui lòng kiểm tra lại thông tin.";
      setApiError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section className="tv1-cinema-page">
      <div className="tv1-neon-auth-card">
        {/* CỘT TRÁI: FORM ĐĂNG NHẬP TRÊN NỀN ĐEN SÂU + TAB CHUYỂN ĐỔI */}
        <div className="tv1-neon-form-side">
          <div className="tv1-auth-tabs" role="tablist">
            <Link
              to="/login"
              className="tv1-auth-tab is-active"
              role="tab"
              aria-selected="true"
            >
              Đăng nhập
            </Link>
            <Link
              to="/register"
              className="tv1-auth-tab"
              role="tab"
              aria-selected="false"
            >
              Đăng ký
            </Link>
          </div>

          <h1 className="tv1-neon-form-title">Đăng nhập</h1>
          <p className="tv1-neon-form-desc">
            Nhập email và mật khẩu thành viên để truy cập hệ thống đặt vé
          </p>

          {successMessage && !apiError && (
            <div className="tv1-alert tv1-alert-success" role="status">
              <span className="tv1-alert-icon">✓</span>
              <span>{successMessage}</span>
            </div>
          )}

          {apiError && (
            <div className="tv1-alert tv1-alert-error" role="alert">
              <span className="tv1-alert-icon">⚠</span>
              <span>{apiError}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="tv1-form" noValidate>
            {/* Email */}
            <div className="tv1-field">
              <label htmlFor="login-email">
                Địa chỉ Email <span className="tv1-required">*</span>
              </label>
              <div
                className={`tv1-input-wrap ${
                  errors.email ? "tv1-input-error" : ""
                }`}
              >
                <span className="tv1-input-icon" aria-hidden="true">
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                    <circle cx="12" cy="7" r="4" />
                  </svg>
                </span>
                <input
                  id="login-email"
                  type="email"
                  name="email"
                  placeholder="nhapemail@example.com"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (errors.email) setErrors({ ...errors, email: "" });
                  }}
                  autoComplete="email"
                  disabled={isSubmitting}
                />
              </div>
              {errors.email && (
                <p className="tv1-field-error" role="alert">
                  {errors.email}
                </p>
              )}
            </div>

            {/* Mật khẩu */}
            <div className="tv1-field">
              <label htmlFor="login-password">
                Mật khẩu <span className="tv1-required">*</span>
              </label>
              <div
                className={`tv1-input-wrap ${
                  errors.password ? "tv1-input-error" : ""
                }`}
              >
                <span className="tv1-input-icon" aria-hidden="true">
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                  </svg>
                </span>
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  name="password"
                  placeholder="Nhập mật khẩu của bạn"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (errors.password) setErrors({ ...errors, password: "" });
                  }}
                  autoComplete="current-password"
                  disabled={isSubmitting}
                />
                <button
                  type="button"
                  className="tv1-toggle-pw"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                  tabIndex={0}
                >
                  {showPassword ? "Ẩn" : "Hiện"}
                </button>
              </div>
              {errors.password && (
                <p className="tv1-field-error" role="alert">
                  {errors.password}
                </p>
              )}
              <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 2 }}>
                <Link
                  to="/forgot-password"
                  className="tv1-red-link"
                  style={{ fontSize: "13px" }}
                >
                  Quên mật khẩu?
                </Link>
              </div>
            </div>

            <button
              type="submit"
              className="tv1-btn-neon tv1-btn-full"
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <>
                  <span className="tv1-btn-spinner" aria-hidden="true" />
                  <span>Đang đăng nhập...</span>
                </>
              ) : (
                <span>Đăng nhập</span>
              )}
            </button>
          </form>

          <div className="tv1-form-footer">
            <p>
              Chưa có tài khoản thành viên?{" "}
              <Link to="/register" className="tv1-red-link">
                Đăng ký ngay
              </Link>
            </p>
          </div>
        </div>

        {/* CỘT PHẢI: KHỐI CẮT CHÉO ĐỎ NEON */}
        <div className="tv1-neon-visual-side">
          <span className="tv1-visual-badge">★ Movie Booking Cinema</span>
          <h2 className="tv1-visual-heading">
            Chào mừng <br />
            trở lại!
          </h2>
          <p className="tv1-visual-subtext">
            Đã là thành viên của rạp? Đăng nhập ngay để chọn vị trí ghế đẹp
            nhất, nhận vé điện tử QR và theo dõi lịch chiếu mới mỗi ngày.
          </p>

          <div className="tv1-visual-tags">
            <span className="tv1-visual-tag">2D / 3D Digital</span>
            <span className="tv1-visual-tag">Dolby Atmos</span>
            <span className="tv1-visual-tag">Ghế VIP &amp; Sweetbox</span>
          </div>
        </div>
      </div>
    </section>
  );
}

export default Login;
