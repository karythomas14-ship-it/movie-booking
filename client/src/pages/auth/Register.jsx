import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import "../../styles/tv1-theme.css";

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
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));

    if (errors[name]) {
      setErrors((prev) => ({
        ...prev,
        [name]: "",
      }));
    }
  };

  // Kiểm tra các tiêu chí mật khẩu trực quan
  const passwordChecks = {
    minLength: formData.password.length >= 8,
    hasLetterAndNumber:
      /[a-zA-Z]/.test(formData.password) && /[0-9]/.test(formData.password),
    matchesConfirm:
      formData.confirmPassword.length > 0 &&
      formData.password === formData.confirmPassword,
  };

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

    if (!formData.password) {
      newErrors.password = "Vui lòng nhập mật khẩu";
    } else if (formData.password.length < 8) {
      newErrors.password = "Mật khẩu phải có ít nhất 8 ký tự";
    }

    if (!formData.confirmPassword) {
      newErrors.confirmPassword = "Vui lòng xác nhận lại mật khẩu";
    } else if (formData.confirmPassword !== formData.password) {
      newErrors.confirmPassword = "Mật khẩu xác nhận không trùng khớp";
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
      // Chỉ gửi đúng 4 trường cho phép, tuyệt đối không gửi role hay status
      const payload = {
        fullName: formData.fullName.trim(),
        email: formData.email.trim().toLowerCase(),
        phone: formData.phone.trim(),
        password: formData.password,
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
            <span className="tv1-hero-kicker">Thẻ thành viên trực tuyến</span>
            <h1 className="tv1-hero-heading">
              Gia nhập cộng đồng <span>mê điện ảnh</span>
            </h1>
            <p className="tv1-hero-subtitle">
              Đăng ký thành viên miễn phí để không bỏ lỡ các suất chiếu sớm
              (Sneak Show), chủ động chọn ghế trung tâm phòng chiếu và nhận vé
              điện tử ngay trên điện thoại.
            </p>

            {/* Quyền lợi thành viên rạp phim thực tế */}
            <div className="tv1-cinema-perks">
              <div className="tv1-perk-row">
                <span className="tv1-perk-num">01</span>
                <div className="tv1-perk-content">
                  <strong>Đặt trước suất chiếu sớm & phim bom tấn</strong>
                  <span>
                    Cập nhật lịch chiếu theo từng cụm rạp và giữ ghế ngay từ khi
                    mở bán.
                  </span>
                </div>
              </div>

              <div className="tv1-perk-row">
                <span className="tv1-perk-num">02</span>
                <div className="tv1-perk-content">
                  <strong>Tự do chọn vị trí ghế ngồi yêu thích</strong>
                  <span>
                    Sơ đồ ghế trực quan theo từng phòng chiếu: ghế thường, ghế
                    VIP tầm nhìn chuẩn và ghế đôi.
                  </span>
                </div>
              </div>

              <div className="tv1-perk-row">
                <span className="tv1-perk-num">03</span>
                <div className="tv1-perk-content">
                  <strong>Lưu trữ vé đã đặt trong hồ sơ cá nhân</strong>
                  <span>
                    Dễ dàng kiểm tra lại thông tin rạp, phòng chiếu, giờ chiếu
                    và mã đặt vé bất cứ lúc nào.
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

        {/* CỘT PHẢI - BIỂU MẪU ĐĂNG KÝ */}
        <div className="tv1-form-panel">
          <div className="tv1-form-card">
            <div className="tv1-form-header">
              <span className="tv1-form-badge">Tạo tài khoản mới</span>
              <h2>Đăng ký</h2>
              <p>Điền đầy đủ thông tin bên dưới để đăng ký thành viên</p>
            </div>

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
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                      <circle cx="12" cy="7" r="4" />
                    </svg>
                  </span>
                  <input
                    id="reg-fullName"
                    type="text"
                    name="fullName"
                    placeholder="Ví dụ: Nguyễn Quang Tuấn Anh"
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

              {/* Email & Số điện thoại trên 2 cột ở màn hình rộng */}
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
                      ✉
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
                      📞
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
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                    </svg>
                  </span>
                  <input
                    id="reg-password"
                    type={showPassword ? "text" : "password"}
                    name="password"
                    placeholder="Tối thiểu 8 ký tự"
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
                    🛡️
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
                className="tv1-btn-primary tv1-btn-full"
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <>
                    <span className="tv1-btn-spinner" aria-hidden="true" />
                    <span>Đang tạo tài khoản...</span>
                  </>
                ) : (
                  <>
                    <span>Đăng ký tài khoản</span>
                    <span aria-hidden="true">→</span>
                  </>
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
        </div>
      </div>
    </section>
  );
}

export default Register;
