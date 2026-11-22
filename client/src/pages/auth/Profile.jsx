import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import { updateMyProfile, changeMyPassword } from "../../services/userService";
import "../../styles/tv1-theme.css";

function Profile() {
  const { user, updateUser, logout, refreshUser } = useAuth();
  const navigate = useNavigate();

  // State cho Form Cập nhật hồ sơ
  const [profileForm, setProfileForm] = useState(() => ({
    fullName: user?.fullName || "",
    phone: user?.phone || "",
  }));
  const [profileErrors, setProfileErrors] = useState({});
  const [profileMessage, setProfileMessage] = useState({ type: "", text: "" });
  const [isUpdatingProfile, setIsUpdatingProfile] = useState(false);

  // State cho Form Đổi mật khẩu
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [showPw, setShowPw] = useState({
    current: false,
    new: false,
    confirm: false,
  });
  const [passwordErrors, setPasswordErrors] = useState({});
  const [passwordMessage, setPasswordMessage] = useState({
    type: "",
    text: "",
  });
  const [isChangingPassword, setIsChangingPassword] = useState(false);

  // Lấy dữ liệu mới nhất từ server khi mở trang Profile và đồng bộ vào form
  useEffect(() => {
    let isMounted = true;
    refreshUser().then((freshUser) => {
      if (isMounted && freshUser) {
        setProfileForm({
          fullName: freshUser.fullName || "",
          phone: freshUser.phone || "",
        });
      }
    });
    return () => {
      isMounted = false;
    };
  }, [refreshUser]);

  // Lấy chữ cái đầu tên làm Avatar
  const getAvatarInitials = (name) => {
    if (!name || !String(name).trim()) return "U";
    const parts = String(name).trim().split(/\s+/);
    if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
    return (
      parts[0].charAt(0) + parts[parts.length - 1].charAt(0)
    ).toUpperCase();
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return "Đang cập nhật";
    try {
      return new Date(dateStr).toLocaleDateString("vi-VN", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      });
    } catch {
      return "Đang cập nhật";
    }
  };

  // Xử lý cập nhật hồ sơ
  const validateProfile = () => {
    const errs = {};
    const trimmedName = profileForm.fullName.trim();
    const trimmedPhone = profileForm.phone.trim();

    if (!trimmedName) {
      errs.fullName = "Họ và tên không được để trống";
    } else if (trimmedName.length < 2 || trimmedName.length > 100) {
      errs.fullName = "Họ và tên phải từ 2 đến 100 ký tự";
    }

    if (
      trimmedPhone &&
      !/^(0|\+84|\+?[1-9]\d{0,2})?[0-9]{8,12}$/.test(trimmedPhone)
    ) {
      errs.phone = "Số điện thoại không hợp lệ (gồm 9–12 chữ số)";
    }

    setProfileErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    if (isUpdatingProfile) return;

    setProfileMessage({ type: "", text: "" });
    if (!validateProfile()) return;

    setIsUpdatingProfile(true);
    try {
      const response = await updateMyProfile({
        fullName: profileForm.fullName.trim(),
        phone: profileForm.phone.trim(),
      });

      const updated = response?.data?.user || response?.data;
      if (updated) {
        updateUser(updated);
      }

      setProfileMessage({
        type: "success",
        text: response?.message || "Cập nhật thông tin hồ sơ thành công!",
      });
    } catch (error) {
      setProfileMessage({
        type: "error",
        text:
          error.response?.data?.message ||
          "Không thể cập nhật hồ sơ. Vui lòng thử lại.",
      });
    } finally {
      setIsUpdatingProfile(false);
    }
  };

  // Xử lý đổi mật khẩu
  const validatePassword = () => {
    const errs = {};

    if (!passwordForm.currentPassword) {
      errs.currentPassword = "Vui lòng nhập mật khẩu hiện tại";
    }

    if (!passwordForm.newPassword) {
      errs.newPassword = "Vui lòng nhập mật khẩu mới";
    } else if (passwordForm.newPassword.length < 8) {
      errs.newPassword = "Mật khẩu mới phải có ít nhất 8 ký tự";
    } else if (passwordForm.newPassword === passwordForm.currentPassword) {
      errs.newPassword = "Mật khẩu mới không được trùng với mật khẩu hiện tại";
    }

    if (!passwordForm.confirmPassword) {
      errs.confirmPassword = "Vui lòng xác nhận mật khẩu mới";
    } else if (passwordForm.confirmPassword !== passwordForm.newPassword) {
      errs.confirmPassword = "Xác nhận mật khẩu mới không trùng khớp";
    }

    setPasswordErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    if (isChangingPassword) return;

    setPasswordMessage({ type: "", text: "" });
    if (!validatePassword()) return;

    setIsChangingPassword(true);
    try {
      const response = await changeMyPassword({
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword,
        confirmPassword: passwordForm.confirmPassword,
      });

      setPasswordForm({
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
      });

      setPasswordMessage({
        type: "success",
        text: response?.message || "Đổi mật khẩu thành công!",
      });
    } catch (error) {
      setPasswordMessage({
        type: "error",
        text:
          error.response?.data?.message ||
          "Đổi mật khẩu thất bại. Vui lòng kiểm tra lại mật khẩu hiện tại.",
      });
    } finally {
      setIsChangingPassword(false);
    }
  };

  const handleLogout = () => {
    logout();
    navigate("/login", { replace: true });
  };

  return (
    <section className="tv1-cinema-page tv1-profile-page">
      <div className="tv1-profile-container">
        {/* 1. HEADER HỒ SƠ CÁ NHÂN */}
        <div className="tv1-profile-banner">
          <div className="tv1-profile-banner-main">
            <div className="tv1-profile-avatar" aria-hidden="true">
              {getAvatarInitials(user?.fullName)}
            </div>

            <div className="tv1-profile-identity">
              <div className="tv1-profile-badges">
                <span
                  className={`tv1-badge ${
                    user?.role === "admin"
                      ? "tv1-badge-admin"
                      : "tv1-badge-user"
                  }`}
                >
                  {user?.role === "admin"
                    ? "★ Quản trị viên"
                    : "🎬 Thành viên"}
                </span>

                <span
                  className={`tv1-badge ${
                    user?.status === "blocked"
                      ? "tv1-badge-blocked"
                      : "tv1-badge-active"
                  }`}
                >
                  {user?.status === "blocked"
                    ? "● Đã khóa"
                    : "● Đang hoạt động"}
                </span>
              </div>

              <h1 className="tv1-profile-name">
                {user?.fullName || "Hồ sơ cá nhân"}
              </h1>
              <p className="tv1-profile-email">{user?.email}</p>
            </div>
          </div>

          <div className="tv1-profile-banner-actions">
            {user?.role === "admin" && (
              <Link to="/admin/users" className="tv1-btn-primary">
                <span>Quản lý người dùng</span>
              </Link>
            )}
            <Link to="/booking-history" className="tv1-btn-secondary">
              <span>🎟️ Lịch sử đặt vé</span>
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="tv1-btn-outline"
            >
              <span>Đăng xuất</span>
            </button>
          </div>
        </div>

        {/* 2. THÔNG TIN TÀI KHOẢN TỔNG QUAN */}
        <div className="tv1-profile-overview-grid">
          <div className="tv1-overview-card">
            <span className="tv1-overview-label">Họ và tên</span>
            <strong className="tv1-overview-value">
              {user?.fullName || "Chưa cập nhật"}
            </strong>
          </div>

          <div className="tv1-overview-card">
            <span className="tv1-overview-label">Địa chỉ Email</span>
            <strong className="tv1-overview-value">
              {user?.email || "Chưa cập nhật"}
            </strong>
          </div>

          <div className="tv1-overview-card">
            <span className="tv1-overview-label">Số điện thoại</span>
            <strong className="tv1-overview-value">
              {user?.phone ? user.phone : "Chưa cung cấp"}
            </strong>
          </div>

          <div className="tv1-overview-card">
            <span className="tv1-overview-label">Ngày tham gia</span>
            <strong className="tv1-overview-value">
              {formatDate(user?.createdAt)}
            </strong>
          </div>
        </div>

        {/* 3. KHU VỰC CHỈNH SỬA HỒ SƠ & ĐỔI MẬT KHẨU (2 CỘT) */}
        <div className="tv1-profile-forms-grid">
          {/* CỘT TRÁI: CHỈNH SỬA HỒ SƠ */}
          <div className="tv1-panel-card">
            <div className="tv1-panel-header">
              <div>
                <span className="tv1-panel-kicker">Hồ sơ cá nhân</span>
                <h2>Chỉnh sửa hồ sơ</h2>
              </div>
              <span className="tv1-panel-icon" aria-hidden="true">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                  <circle cx="12" cy="7" r="4" />
                </svg>
              </span>
            </div>

            {profileMessage.text && (
              <div
                className={`tv1-alert ${
                  profileMessage.type === "success"
                    ? "tv1-alert-success"
                    : "tv1-alert-error"
                }`}
                role="alert"
              >
                <span className="tv1-alert-icon">
                  {profileMessage.type === "success" ? "✓" : "⚠"}
                </span>
                <span>{profileMessage.text}</span>
              </div>
            )}

            <form
              onSubmit={handleProfileSubmit}
              className="tv1-form"
              noValidate
            >
              <div className="tv1-field">
                <label htmlFor="profile-email-readonly">
                  Địa chỉ Email (Không thể thay đổi)
                </label>
                <div className="tv1-input-wrap tv1-input-disabled">
                  <span className="tv1-input-icon" aria-hidden="true">
                    ✉
                  </span>
                  <input
                    id="profile-email-readonly"
                    type="email"
                    value={user?.email || ""}
                    disabled
                    readOnly
                  />
                </div>
              </div>

              <div className="tv1-field">
                <label htmlFor="profile-fullName">
                  Họ và tên <span className="tv1-required">*</span>
                </label>
                <div
                  className={`tv1-input-wrap ${
                    profileErrors.fullName ? "tv1-input-error" : ""
                  }`}
                >
                  <span className="tv1-input-icon" aria-hidden="true">
                    ✎
                  </span>
                  <input
                    id="profile-fullName"
                    type="text"
                    placeholder="Ví dụ: Nguyễn Quang Tuấn Anh"
                    value={profileForm.fullName}
                    onChange={(e) => {
                      setProfileForm({
                        ...profileForm,
                        fullName: e.target.value,
                      });
                      if (profileErrors.fullName) {
                        setProfileErrors({ ...profileErrors, fullName: "" });
                      }
                    }}
                    disabled={isUpdatingProfile}
                  />
                </div>
                {profileErrors.fullName && (
                  <p className="tv1-field-error" role="alert">
                    {profileErrors.fullName}
                  </p>
                )}
              </div>

              <div className="tv1-field">
                <label htmlFor="profile-phone">Số điện thoại liên hệ</label>
                <div
                  className={`tv1-input-wrap ${
                    profileErrors.phone ? "tv1-input-error" : ""
                  }`}
                >
                  <span className="tv1-input-icon" aria-hidden="true">
                    📞
                  </span>
                  <input
                    id="profile-phone"
                    type="tel"
                    placeholder="Nhập số điện thoại (VD: 0987654321)"
                    value={profileForm.phone}
                    onChange={(e) => {
                      setProfileForm({
                        ...profileForm,
                        phone: e.target.value,
                      });
                      if (profileErrors.phone) {
                        setProfileErrors({ ...profileErrors, phone: "" });
                      }
                    }}
                    disabled={isUpdatingProfile}
                  />
                </div>
                {profileErrors.phone && (
                  <p className="tv1-field-error" role="alert">
                    {profileErrors.phone}
                  </p>
                )}
              </div>

              <div className="tv1-field-row-readonly">
                <div className="tv1-readonly-pill">
                  <span>Vai trò:</span>
                  <strong>
                    {user?.role === "admin" ? "Quản trị viên" : "Thành viên"}
                  </strong>
                </div>
                <div className="tv1-readonly-pill">
                  <span>Trạng thái:</span>
                  <strong>
                    {user?.status === "blocked" ? "Đã khóa" : "Đang hoạt động"}
                  </strong>
                </div>
              </div>

              <button
                type="submit"
                className="tv1-btn-primary tv1-btn-full"
                disabled={isUpdatingProfile}
              >
                {isUpdatingProfile ? (
                  <>
                    <span className="tv1-btn-spinner" aria-hidden="true" />
                    <span>Đang lưu thay đổi...</span>
                  </>
                ) : (
                  <span>Lưu thông tin hồ sơ</span>
                )}
              </button>
            </form>
          </div>

          {/* CỘT PHẢI: ĐỔI MẬT KHẨU */}
          <div className="tv1-panel-card">
            <div className="tv1-panel-header">
              <div>
                <span className="tv1-panel-kicker">Bảo mật tài khoản</span>
                <h2>Đổi mật khẩu</h2>
              </div>
              <span className="tv1-panel-icon" aria-hidden="true">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                  <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                </svg>
              </span>
            </div>

            {passwordMessage.text && (
              <div
                className={`tv1-alert ${
                  passwordMessage.type === "success"
                    ? "tv1-alert-success"
                    : "tv1-alert-error"
                }`}
                role="alert"
              >
                <span className="tv1-alert-icon">
                  {passwordMessage.type === "success" ? "✓" : "⚠"}
                </span>
                <span>{passwordMessage.text}</span>
              </div>
            )}

            <form
              onSubmit={handlePasswordSubmit}
              className="tv1-form"
              noValidate
            >
              {/* Mật khẩu hiện tại */}
              <div className="tv1-field">
                <label htmlFor="pw-current">
                  Mật khẩu hiện tại <span className="tv1-required">*</span>
                </label>
                <div
                  className={`tv1-input-wrap ${
                    passwordErrors.currentPassword ? "tv1-input-error" : ""
                  }`}
                >
                  <span className="tv1-input-icon" aria-hidden="true">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                    </svg>
                  </span>
                  <input
                    id="pw-current"
                    type={showPw.current ? "text" : "password"}
                    placeholder="Nhập mật khẩu đang sử dụng"
                    value={passwordForm.currentPassword}
                    onChange={(e) => {
                      setPasswordForm({
                        ...passwordForm,
                        currentPassword: e.target.value,
                      });
                      if (passwordErrors.currentPassword) {
                        setPasswordErrors({
                          ...passwordErrors,
                          currentPassword: "",
                        });
                      }
                    }}
                    autoComplete="current-password"
                    disabled={isChangingPassword}
                  />
                  <button
                    type="button"
                    className="tv1-toggle-pw"
                    onClick={() =>
                      setShowPw((p) => ({ ...p, current: !p.current }))
                    }
                  >
                    {showPw.current ? "Ẩn" : "Hiện"}
                  </button>
                </div>
                {passwordErrors.currentPassword && (
                  <p className="tv1-field-error" role="alert">
                    {passwordErrors.currentPassword}
                  </p>
                )}
              </div>

              {/* Mật khẩu mới */}
              <div className="tv1-field">
                <label htmlFor="pw-new">
                  Mật khẩu mới <span className="tv1-required">*</span>
                </label>
                <div
                  className={`tv1-input-wrap ${
                    passwordErrors.newPassword ? "tv1-input-error" : ""
                  }`}
                >
                  <span className="tv1-input-icon" aria-hidden="true">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                    </svg>
                  </span>
                  <input
                    id="pw-new"
                    type={showPw.new ? "text" : "password"}
                    placeholder="Tối thiểu 8 ký tự, khác mật khẩu cũ"
                    value={passwordForm.newPassword}
                    onChange={(e) => {
                      setPasswordForm({
                        ...passwordForm,
                        newPassword: e.target.value,
                      });
                      if (passwordErrors.newPassword) {
                        setPasswordErrors({
                          ...passwordErrors,
                          newPassword: "",
                        });
                      }
                    }}
                    autoComplete="new-password"
                    disabled={isChangingPassword}
                  />
                  <button
                    type="button"
                    className="tv1-toggle-pw"
                    onClick={() => setShowPw((p) => ({ ...p, new: !p.new }))}
                  >
                    {showPw.new ? "Ẩn" : "Hiện"}
                  </button>
                </div>
                {passwordErrors.newPassword && (
                  <p className="tv1-field-error" role="alert">
                    {passwordErrors.newPassword}
                  </p>
                )}
              </div>

              {/* Xác nhận mật khẩu mới */}
              <div className="tv1-field">
                <label htmlFor="pw-confirm">
                  Xác nhận mật khẩu mới <span className="tv1-required">*</span>
                </label>
                <div
                  className={`tv1-input-wrap ${
                    passwordErrors.confirmPassword ? "tv1-input-error" : ""
                  }`}
                >
                  <span className="tv1-input-icon" aria-hidden="true">
                    🛡️
                  </span>
                  <input
                    id="pw-confirm"
                    type={showPw.confirm ? "text" : "password"}
                    placeholder="Nhập lại mật khẩu mới"
                    value={passwordForm.confirmPassword}
                    onChange={(e) => {
                      setPasswordForm({
                        ...passwordForm,
                        confirmPassword: e.target.value,
                      });
                      if (passwordErrors.confirmPassword) {
                        setPasswordErrors({
                          ...passwordErrors,
                          confirmPassword: "",
                        });
                      }
                    }}
                    autoComplete="new-password"
                    disabled={isChangingPassword}
                  />
                  <button
                    type="button"
                    className="tv1-toggle-pw"
                    onClick={() =>
                      setShowPw((p) => ({ ...p, confirm: !p.confirm }))
                    }
                  >
                    {showPw.confirm ? "Ẩn" : "Hiện"}
                  </button>
                </div>
                {passwordErrors.confirmPassword && (
                  <p className="tv1-field-error" role="alert">
                    {passwordErrors.confirmPassword}
                  </p>
                )}
              </div>

              <button
                type="submit"
                className="tv1-btn-secondary tv1-btn-full"
                disabled={isChangingPassword}
              >
                {isChangingPassword ? (
                  <>
                    <span className="tv1-btn-spinner" aria-hidden="true" />
                    <span>Đang cập nhật mật khẩu...</span>
                  </>
                ) : (
                  <span>Cập nhật mật khẩu mới</span>
                )}
              </button>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
}

export default Profile;
