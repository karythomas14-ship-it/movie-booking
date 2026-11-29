import { useState } from "react";
import { Link } from "react-router-dom";
import authService from "../../services/authService";
import "../../styles/tv1-theme.css";
import "../../styles/tv1-auth.css";

function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [fieldError, setFieldError] = useState("");
  const [apiError, setApiError] = useState("");
  const [apiSuccess, setApiSuccess] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const validateEmail = () => {
    const trimmed = email.trim();
    if (!trimmed) {
      setFieldError("Vui lòng nhập địa chỉ email đã đăng ký");
      return false;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setFieldError("Địa chỉ email không đúng định dạng");
      return false;
    }
    setFieldError("");
    return true;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    setApiError("");
    setApiSuccess("");
    if (!validateEmail()) return;

    setIsSubmitting(true);
    try {
      const response = await authService.forgotPassword(email.trim().toLowerCase());
      setApiSuccess(
        response?.message ||
          "Nếu địa chỉ email tồn tại trong hệ thống, liên kết đặt lại mật khẩu đã được gửi vào hộp thư của bạn."
      );
    } catch (error) {
      setApiError(
        error.response?.data?.message ||
          "Không thể xử lý yêu cầu lúc này. Vui lòng thử lại sau."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section className="tv1-cinema-page">
      <div className="tv1-neon-auth-card">
        {/* CỘT TRÁI: FORM QUÊN MẬT KHẨU */}
        <div className="tv1-neon-form-side">
          <div className="tv1-auth-tabs" role="tablist">
            <Link to="/login" className="tv1-auth-tab" role="tab" aria-selected="false">
              Đăng nhập
            </Link>
            <Link to="/register" className="tv1-auth-tab" role="tab" aria-selected="false">
              Đăng ký
            </Link>
          </div>

          <h1 className="tv1-neon-form-title">Quên mật khẩu?</h1>
          <p className="tv1-neon-form-desc">
            Nhập địa chỉ email tài khoản thành viên để nhận liên kết đặt lại mật khẩu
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
            <div className="tv1-field">
              <label htmlFor="forgot-email">
                Địa chỉ Email <span className="tv1-required">*</span>
              </label>
              <div
                className={`tv1-input-wrap ${
                  fieldError ? "tv1-input-error" : ""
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
                  id="forgot-email"
                  type="email"
                  name="email"
                  placeholder="nhapemail@example.com"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (fieldError) setFieldError("");
                  }}
                  autoComplete="email"
                  disabled={isSubmitting}
                />
              </div>
              {fieldError && (
                <p className="tv1-field-error" role="alert">
                  {fieldError}
                </p>
              )}
            </div>

            <button
              type="submit"
              className="tv1-btn-neon tv1-btn-full"
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <>
                  <span className="tv1-btn-spinner" aria-hidden="true" />
                  <span>Đang gửi yêu cầu...</span>
                </>
              ) : (
                <span>Gửi liên kết đặt lại mật khẩu</span>
              )}
            </button>
          </form>

          <div className="tv1-form-footer">
            <p>
              Đã nhớ mật khẩu?{" "}
              <Link to="/login" className="tv1-red-link">
                Quay lại đăng nhập
              </Link>
            </p>
          </div>
        </div>

        {/* CỘT PHẢI: KHỐI CẮT CHÉO ĐỎ NEON */}
        <div className="tv1-neon-visual-side">
          <span className="tv1-visual-badge">★ Bảo Mật Tài Khoản</span>
          <h2 className="tv1-visual-heading">
            Khôi phục <br />
            quyền truy cập!
          </h2>
          <p className="tv1-visual-subtext">
            Hệ thống sẽ gửi liên kết xác thực dùng một lần (có hiệu lực trong
            15 phút) tới hộp thư của bạn để đảm bảo an toàn tuyệt đối cho tài
            khoản và điểm thành viên.
          </p>

          <div className="tv1-visual-tags">
            <span className="tv1-visual-tag">Token 1 lần</span>
            <span className="tv1-visual-tag">Hiệu lực 15 phút</span>
            <span className="tv1-visual-tag">Bảo mật SHA-256</span>
          </div>
        </div>
      </div>
    </section>
  );
}

export default ForgotPassword;
