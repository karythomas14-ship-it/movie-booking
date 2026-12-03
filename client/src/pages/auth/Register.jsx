import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import {
  getPasswordChecks,
  validatePasswordMatch,
  validatePasswordStrength,
} from "../../utils/passwordValidation";
import "../../styles/tv1-theme.css";
import "../../styles/tv1-auth.css";

function Register() {
  const { register, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    fullName: "",
    email: "",
    phone: "",
    password: "",
    confirmPassword: "",
  });

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState("");
  const [apiSuccess, setApiSuccess] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  React.useEffect(() => {
    if (isAuthenticated) {
      navigate("/profile", { replace: true });
    }
  }, [isAuthenticated, navigate]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    const nextFormData = {
      ...formData,
      [name]: value,
    };
    setFormData(nextFormData);

    if (errors[name] || (name === "password" && errors.confirmPassword)) {
      setErrors((prev) => ({
        ...prev,
        [name]: "",
        ...(name === "password" &&
        nextFormData.confirmPassword &&
        nextFormData.password === nextFormData.confirmPassword
          ? { confirmPassword: "" }
          : {}),
      }));
    }
  };

  // Kiểm tra các tiêu chí mật khẩu trực quan
  const passwordChecks = getPasswordChecks(
    formData.password,
    formData.confirmPassword
  );

  const validateForm = () => {
    const newErrors = {};
    const trimmedName = formData.fullName.trim();
    const trimmedEmail = formData.email.trim();
    const trimmedPhone = formData.phone.trim();

    if (!trimmedName) {
      newErrors.fullName = "Vui lòng nhập họ và tên";
    } else if (trimmedName.length < 2) {
      newErrors.fullName = "Họ và tên phải có ít nhất 2 ký tự";
    }

    if (!trimmedEmail) {
      newErrors.email = "Vui lòng nhập địa chỉ email";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      newErrors.email = "Địa chỉ email không đúng định dạng";
    }

    if (!trimmedPhone) {
      newErrors.phone = "Vui lòng nhập số điện thoại";
    } else if (!/^(0|\+84|\+?[1-9]\d{0,2})?[0-9]{8,12}$/.test(trimmedPhone)) {
      newErrors.phone = "Số điện thoại không hợp lệ (gồm 9–12 chữ số)";
    }

    const passwordError = validatePasswordStrength(formData.password, "Mật khẩu");
    if (passwordError) {
      newErrors.password = passwordError;
    }

    const confirmError = validatePasswordMatch(
      formData.password,
      formData.confirmPassword
    );
    if (confirmError) {
      newErrors.confirmPassword = confirmError;
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    setApiError("");
    setApiSuccess("");

    if (!validateForm()) return;

    setIsSubmitting(true);
    try {
      // Chỉ gửi đúng các trường cho phép, tuyệt đối không gửi role hay status
      const payload = {
        fullName: formData.fullName.trim(),
        email: formData.email.trim().toLowerCase(),
        phone: formData.phone.trim(),
        password: formData.password,
        confirmPassword: formData.confirmPassword,
      };

      const res = await register(payload);
      const msg =
        res?.message ||
        "Đăng ký tài khoản thành công! Vui lòng đăng nhập để tiếp tục.";

      setApiSuccess(msg);

      setTimeout(() => {
        navigate("/login", {
          replace: true,
          state: { registeredMessage: msg },
        });
      }, 1200);
    } catch (error) {
      const message =
        error.response?.data?.message ||
        error.message ||
        "Đăng ký thất bại. Vui lòng thử lại sau.";
      setApiError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section className="tv1-cinema-page">
      <div className="tv1-neon-auth-card">
        {/* CỘT TRÁI: FORM ĐĂNG KÝ TRÊN NỀN ĐEN SÂU + TAB CHUYỂN ĐỔI */}
        <div className="tv1-neon-form-side">
          <div className="tv1-auth-tabs" role="tablist">
            <Link
              to="/login"
              className="tv1-auth-tab"
              role="tab"
              aria-selected="false"
            >
              Đăng nhập
            </Link>
            <Link
              to="/register"
              className="tv1-auth-tab is-active"
              role="tab"
              aria-selected="true"
            >
              Đăng ký
            </Link>
          </div>

          <h1 className="tv1-neon-form-title">Đăng ký thành viên</h1>
          <p className="tv1-neon-form-desc">
            Điền thông tin cá nhân để tạo tài khoản đặt vé trực tuyến
          </p>

          {apiSuccess && (
            <div className="tv1-alert tv1-alert-success" role="status">
              <span className="tv1-alert-icon">✓</span>
              <span>{apiSuccess}</span>
            </div>
          )}

          {apiError && (
            <div className="tv1-alert tv1-alert-error" role="alert">
              <span className="tv1-alert-icon">⚠</span>
              <span>{apiError}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="tv1-form" noValidate>
            {/* Họ và tên */}
            <div className="tv1-field">
              <label htmlFor="reg-fullName">
                Họ và tên <span className="tv1-required">*</span>
              </label>
              <div
                className={`tv1-input-wrap ${
                  errors.fullName ? "tv1-input-error" : ""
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
                  id="reg-fullName"
                  type="text"
                  name="fullName"
                  placeholder="Ví dụ: Nguyễn Văn A"
                  value={formData.fullName}
                  onChange={handleChange}
                  autoComplete="name"
                  disabled={isSubmitting}
                />
              </div>
              {errors.fullName && (
                <p className="tv1-field-error" role="alert">
                  {errors.fullName}
                </p>
              )}
            </div>

            {/* Email & Số điện thoại */}
            <div className="tv1-form-row">
              <div className="tv1-field">
                <label htmlFor="reg-email">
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
                      <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
                      <polyline points="22,6 12,13 2,6" />
                    </svg>
                  </span>
                  <input
                    id="reg-email"
                    type="email"
                    name="email"
                    placeholder="user@gmail.com"
                    value={formData.email}
                    onChange={handleChange}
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

              <div className="tv1-field">
                <label htmlFor="reg-phone">
                  Số điện thoại <span className="tv1-required">*</span>
                </label>
                <div
                  className={`tv1-input-wrap ${
                    errors.phone ? "tv1-input-error" : ""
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
                      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                    </svg>
                  </span>
                  <input
                    id="reg-phone"
                    type="tel"
                    name="phone"
                    placeholder="0987654321"
                    value={formData.phone}
                    onChange={handleChange}
                    autoComplete="tel"
                    disabled={isSubmitting}
                  />
                </div>
                {errors.phone && (
                  <p className="tv1-field-error" role="alert">
                    {errors.phone}
                  </p>
                )}
              </div>
            </div>

            {/* Mật khẩu */}
            <div className="tv1-field">
              <label htmlFor="reg-password">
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
                  id="reg-password"
                  type={showPassword ? "text" : "password"}
                  name="password"
                  placeholder="Tối thiểu 8 ký tự, gồm chữ và số"
                  value={formData.password}
                  onChange={handleChange}
                  autoComplete="new-password"
                  disabled={isSubmitting}
                />
                <button
                  type="button"
                  className="tv1-toggle-pw"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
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

            {/* Xác nhận mật khẩu */}
            <div className="tv1-field">
              <label htmlFor="reg-confirmPassword">
                Xác nhận mật khẩu <span className="tv1-required">*</span>
              </label>
              <div
                className={`tv1-input-wrap ${
                  errors.confirmPassword ? "tv1-input-error" : ""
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
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                  </svg>
                </span>
                <input
                  id="reg-confirmPassword"
                  type={showConfirmPassword ? "text" : "password"}
                  name="confirmPassword"
                  placeholder="Nhập lại mật khẩu"
                  value={formData.confirmPassword}
                  onChange={handleChange}
                  autoComplete="new-password"
                  disabled={isSubmitting}
                />
                <button
                  type="button"
                  className="tv1-toggle-pw"
                  onClick={() => setShowConfirmPassword((prev) => !prev)}
                  aria-label={
                    showConfirmPassword
                      ? "Ẩn mật khẩu xác nhận"
                      : "Hiện mật khẩu xác nhận"
                  }
                >
                  {showConfirmPassword ? "Ẩn" : "Hiện"}
                </button>
              </div>
              {errors.confirmPassword && (
                <p className="tv1-field-error" role="alert">
                  {errors.confirmPassword}
                </p>
              )}
            </div>

            {/* Chỉ báo yêu cầu mật khẩu */}
            <div className="tv1-pw-hints" aria-live="polite">
              <span
                className={`tv1-pw-hint ${
                  passwordChecks.minLength ? "is-valid" : ""
                }`}
              >
                {passwordChecks.minLength ? "✓" : "○"} Tối thiểu 8 ký tự
              </span>
              <span
                className={`tv1-pw-hint ${
                  passwordChecks.hasLetterAndNumber ? "is-valid" : ""
                }`}
              >
                {passwordChecks.hasLetterAndNumber ? "✓" : "○"} Gồm chữ và số
              </span>
              <span
                className={`tv1-pw-hint ${
                  passwordChecks.matchesConfirm ? "is-valid" : ""
                }`}
              >
                {passwordChecks.matchesConfirm ? "✓" : "○"} Khớp xác nhận
              </span>
            </div>

            <button
              type="submit"
              className="tv1-btn-neon tv1-btn-full"
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <>
                  <span className="tv1-btn-spinner" aria-hidden="true" />
                  <span>Đang tạo tài khoản...</span>
                </>
              ) : (
                <span>Đăng ký tài khoản</span>
              )}
            </button>
          </form>

          <div className="tv1-form-footer">
            <p>
              Đã có tài khoản thành viên?{" "}
              <Link to="/login" className="tv1-red-link">
                Quay lại đăng nhập
              </Link>
            </p>
          </div>
        </div>

        {/* CỘT PHẢI: KHỐI CẮT CHÉO ĐỎ NEON */}
        <div className="tv1-neon-visual-side">
          <span className="tv1-visual-badge">★ Thẻ Thành Viên Điện Ảnh</span>
          <h2 className="tv1-visual-heading">
            Gia nhập <br />
            M&apos;Friends!
          </h2>
          <p className="tv1-visual-subtext">
            Đăng ký tài khoản thành viên miễn phí để đặt trước các suất chiếu
            bom tấn, chủ động chọn ghế trung tâm rạp và lưu trữ vé điện tử tiện
            lợi.
          </p>

          <div className="tv1-visual-tags">
            <span className="tv1-visual-tag">Đặt vé sớm</span>
            <span className="tv1-visual-tag">Chọn ghế trực quan</span>
            <span className="tv1-visual-tag">Vé QR tiện lợi</span>
          </div>
        </div>
      </div>
    </section>
  );
}

export default Register;
