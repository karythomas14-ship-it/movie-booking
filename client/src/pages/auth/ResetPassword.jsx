import { useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import authService from "../../services/authService";
import {
  getPasswordChecks,
  validatePasswordMatch,
  validatePasswordStrength,
} from "../../utils/passwordValidation";
import "../../styles/tv1-theme.css";
import "../../styles/tv1-auth.css";

function ResetPassword() {
  const { token: paramToken } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const initialToken = paramToken || searchParams.get("token") || "";

  const [tokenInput, setTokenInput] = useState(initialToken);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState("");
  const [apiSuccess, setApiSuccess] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const passwordChecks = getPasswordChecks(password, confirmPassword);

  const validateForm = () => {
    const newErrors = {};
    if (!tokenInput.trim()) {
      newErrors.token = "Thiếu mã xác thực đặt lại mật khẩu";
    }
    const passwordError = validatePasswordStrength(password, "Mật khẩu mới");
    if (passwordError) {
      newErrors.password = passwordError;
    }
    const confirmError = validatePasswordMatch(
      password,
      confirmPassword,
      "Vui lòng xác nhận lại mật khẩu mới"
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
      const response = await authService.resetPassword({
        token: tokenInput.trim(),
        password,
        confirmPassword,
      });

      const msg =
        response?.message ||
        "Đặt lại mật khẩu thành công! Vui lòng đăng nhập bằng mật khẩu mới.";
      setApiSuccess(msg);

      setTimeout(() => {
        navigate("/login", {
          replace: true,
          state: { registeredMessage: msg },
        });
      }, 1400);
    } catch (error) {
      setApiError(
        error.response?.data?.message ||
          "Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section className="tv1-cinema-page">
      <div className="tv1-neon-auth-card">
        {/* CỘT TRÁI: FORM ĐẶT LẠI MẬT KHẨU */}
        <div className="tv1-neon-form-side">
          <h1 className="tv1-neon-form-title">Đặt lại mật khẩu</h1>
          <p className="tv1-neon-form-desc">
            Thiết lập mật khẩu mới an toàn cho tài khoản Movie Booking của bạn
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
            {!initialToken && (
              <div className="tv1-field">
                <label htmlFor="reset-token">
                  Mã xác thực (Token) <span className="tv1-required">*</span>
                </label>
                <div
                  className={`tv1-input-wrap ${
                    errors.token ? "tv1-input-error" : ""
                  }`}
                >
                  <input
                    id="reset-token"
                    type="text"
                    placeholder="Dán mã token từ liên kết email"
                    value={tokenInput}
                    onChange={(e) => {
                      setTokenInput(e.target.value);
                      if (errors.token) setErrors({ ...errors, token: "" });
                    }}
                    disabled={isSubmitting}
                  />
                </div>
                {errors.token && (
                  <p className="tv1-field-error" role="alert">
                    {errors.token}
                  </p>
                )}
              </div>
            )}

            {/* Mật khẩu mới */}
            <div className="tv1-field">
              <label htmlFor="reset-password">
                Mật khẩu mới <span className="tv1-required">*</span>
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
                  id="reset-password"
                  type={showPw ? "text" : "password"}
                  placeholder="Tối thiểu 8 ký tự, gồm chữ và số"
                  value={password}
                  onChange={(e) => {
                    const nextPassword = e.target.value;
                    setPassword(nextPassword);
                    if (
                      errors.password ||
                      (errors.confirmPassword &&
                        confirmPassword &&
                        nextPassword === confirmPassword)
                    ) {
                      setErrors((prev) => ({
                        ...prev,
                        password: "",
                        ...(confirmPassword && nextPassword === confirmPassword
                          ? { confirmPassword: "" }
                          : {}),
                      }));
                    }
                  }}
                  autoComplete="new-password"
                  disabled={isSubmitting}
                />
                <button
                  type="button"
                  className="tv1-toggle-pw"
                  onClick={() => setShowPw((prev) => !prev)}
                >
                  {showPw ? "Ẩn" : "Hiện"}
                </button>
              </div>
              {errors.password && (
                <p className="tv1-field-error" role="alert">
                  {errors.password}
                </p>
              )}
            </div>

            {/* Xác nhận mật khẩu mới */}
            <div className="tv1-field">
              <label htmlFor="reset-confirm-password">
                Xác nhận mật khẩu mới <span className="tv1-required">*</span>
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
                  id="reset-confirm-password"
                  type={showConfirmPw ? "text" : "password"}
                  placeholder="Nhập lại mật khẩu mới"
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    if (errors.confirmPassword) {
                      setErrors({ ...errors, confirmPassword: "" });
                    }
                  }}
                  autoComplete="new-password"
                  disabled={isSubmitting}
                />
                <button
                  type="button"
                  className="tv1-toggle-pw"
                  onClick={() => setShowConfirmPw((prev) => !prev)}
                >
                  {showConfirmPw ? "Ẩn" : "Hiện"}
                </button>
              </div>
              {errors.confirmPassword && (
                <p className="tv1-field-error" role="alert">
                  {errors.confirmPassword}
                </p>
              )}
            </div>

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
                  <span>Đang cập nhật mật khẩu...</span>
                </>
              ) : (
                <span>Xác nhận mật khẩu mới</span>
              )}
            </button>
          </form>

          <div className="tv1-form-footer">
            <p>
              <Link to="/forgot-password" className="tv1-red-link">
                Yêu cầu gửi lại liên kết mới
              </Link>{" "}
              hoặc{" "}
              <Link to="/login" className="tv1-red-link">
                Đăng nhập
              </Link>
            </p>
          </div>
        </div>

        {/* CỘT PHẢI: KHỐI CẮT CHÉO ĐỎ NEON */}
        <div className="tv1-neon-visual-side">
          <span className="tv1-visual-badge">★ Thiết Lập Mật Khẩu Mới</span>
          <h2 className="tv1-visual-heading">
            An toàn <br />
            &amp; Bảo mật!
          </h2>
          <p className="tv1-visual-subtext">
            Sau khi đặt lại mật khẩu thành công, toàn bộ các phiên đăng nhập cũ
            trên thiết bị khác sẽ tự động bị thu hồi để bảo vệ tài khoản của
            bạn.
          </p>

          <div className="tv1-visual-tags">
            <span className="tv1-visual-tag">Mã hóa Bcrypt</span>
            <span className="tv1-visual-tag">Thu hồi phiên cũ</span>
          </div>
        </div>
      </div>
    </section>
  );
}

export default ResetPassword;
