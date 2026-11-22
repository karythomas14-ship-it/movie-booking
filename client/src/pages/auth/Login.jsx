import React, { useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import "../../styles/tv1-theme.css";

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
      <div className="tv1-auth-split">
        {/* CỘT TRÁI - KHU VỰC GIỚI THIỆU ĐIỆN ẢNH */}
        <div className="tv1-hero-panel">
          <div className="tv1-hero-top">
            <div className="tv1-brand-badge">
              <span className="tv1-brand-star">★</span>
              <span>Movie Booking Cinema</span>
            </div>
          </div>

          <div className="tv1-hero-body">
            <span className="tv1-hero-kicker">C&apos;Member Cinema Club</span>
            <h1 className="tv1-hero-heading">
              Chào mừng <span>trở lại</span>
            </h1>
            <p className="tv1-hero-subtitle">
              Đăng nhập tài khoản thành viên để đặt vé sớm các suất chiếu bom tấn,
              chọn trước vị trí ghế đẹp nhất trong rạp và lưu giữ vé điện tử tiện
              lợi mỗi lần ra rạp.
            </p>

            {/* Quyền lợi thành viên rạp phim thực tế */}
            <div className="tv1-cinema-perks">
              <div className="tv1-perk-row">
                <span className="tv1-perk-num">01</span>
                <div className="tv1-perk-content">
                  <strong>Chọn ghế đẹp & giữ chỗ tức thì</strong>
                  <span>
                    Xem sơ đồ phòng chiếu trực quan, chủ động chọn ghế VIP hoặc
                    Sweetbox ngay khi mở bán.
                  </span>
                </div>
              </div>

              <div className="tv1-perk-row">
                <span className="tv1-perk-num">02</span>
                <div className="tv1-perk-content">
                  <strong>Vé điện tử QR – Vào rạp không cần xếp hàng</strong>
                  <span>
                    Nhận mã vé ngay sau khi đặt, xuất trình nhanh tại quầy soát
                    vé tại mọi cụm rạp.
                  </span>
                </div>
              </div>

              <div className="tv1-perk-row">
                <span className="tv1-perk-num">03</span>
                <div className="tv1-perk-content">
                  <strong>Quản lý lịch sử xem phim & ưu đãi</strong>
                  <span>
                    Tra cứu lại toàn bộ vé đã đặt và cập nhật lịch chiếu sớm
                    nhất mỗi tuần.
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="tv1-hero-footer">
            <div className="tv1-cinema-formats">
              <span>2D Digital</span>
              <span>•</span>
              <span>3D Cinema</span>
              <span>•</span>
              <span>Dolby Atmos</span>
              <span>•</span>
              <span>Sweetbox</span>
            </div>
          </div>
        </div>

        {/* CỘT PHẢI - BIỂU MẪU ĐĂNG NHẬP */}
        <div className="tv1-form-panel">
          <div className="tv1-form-card">
            <div className="tv1-form-header">
              <span className="tv1-form-badge">Tài khoản thành viên</span>
              <h2>Đăng nhập</h2>
              <p>Nhập địa chỉ email và mật khẩu để truy cập hệ thống</p>
            </div>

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
                    ✉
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
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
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
                      if (errors.password)
                        setErrors({ ...errors, password: "" });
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
              </div>

              <button
                type="submit"
                className="tv1-btn-primary tv1-btn-full"
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <>
                    <span className="tv1-btn-spinner" aria-hidden="true" />
                    <span>Đang xử lý...</span>
                  </>
                ) : (
                  <>
                    <span>Đăng nhập</span>
                    <span aria-hidden="true">→</span>
                  </>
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
        </div>
      </div>
    </section>
  );
}

export default Login;
