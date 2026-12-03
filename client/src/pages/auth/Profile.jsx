import { useState, useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import { updateMyProfile, changeMyPassword } from "../../services/userService";
import {
  getPasswordChecks,
  validatePasswordMatch,
  validatePasswordStrength,
} from "../../utils/passwordValidation";
import "../../styles/tv1-theme.css";
import "../../styles/tv1-auth.css";
import "../../styles/tv1-profile.css";

function Profile() {
  const { user, updateUser, logout, refreshUser } = useAuth();
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  // State cho Form Cập nhật hồ sơ
  const [profileForm, setProfileForm] = useState(() => ({
    fullName: user?.fullName || "",
    phone: user?.phone || "",
  }));
  const [profileErrors, setProfileErrors] = useState({});
  const [profileMessage, setProfileMessage] = useState({ type: "", text: "" });
  const [isUpdatingProfile, setIsUpdatingProfile] = useState(false);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);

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

  // Nén & cắt ảnh vuông 240x240 bằng HTML5 Canvas trước khi gửi lên server
  const resizeImageToBase64 = (file) =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (event) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement("canvas");
          const size = 240;
          canvas.width = size;
          canvas.height = size;
          const ctx = canvas.getContext("2d");

          // Crop chính giữa ảnh theo hình vuông
          const minSide = Math.min(img.width, img.height);
          const sx = (img.width - minSide) / 2;
          const sy = (img.height - minSide) / 2;

          ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
          const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
          resolve(dataUrl);
        };
        img.onerror = () => reject(new Error("Không thể đọc định dạng ảnh này"));
        img.src = event.target.result;
      };
      reader.onerror = () => reject(new Error("Lỗi khi đọc file ảnh"));
      reader.readAsDataURL(file);
    });

  // Xử lý khi người dùng chọn ảnh đại diện mới
  const handleAvatarFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Reset input để có thể chọn lại cùng 1 file nếu muốn
    e.target.value = "";

    if (!file.type.startsWith("image/")) {
      setProfileMessage({
        type: "error",
        text: "Vui lòng chọn file hình ảnh hợp lệ (JPG, PNG, WEBP...)",
      });
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setProfileMessage({
        type: "error",
        text: "Dung lượng ảnh gốc không được vượt quá 5MB",
      });
      return;
    }

    setIsUploadingAvatar(true);
    setProfileMessage({ type: "", text: "" });

    try {
      const compressedBase64 = await resizeImageToBase64(file);
      const response = await updateMyProfile({
        avatar: compressedBase64,
      });

      const updated = response?.data?.user || response?.data;
      if (updated) {
        updateUser(updated);
      }

      setProfileMessage({
        type: "success",
        text: "Đã cập nhật ảnh đại diện thành công!",
      });
    } catch (error) {
      setProfileMessage({
        type: "error",
        text:
          error.response?.data?.message ||
          error.message ||
          "Không thể cập nhật ảnh đại diện. Vui lòng thử lại.",
      });
    } finally {
      setIsUploadingAvatar(false);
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

  const passwordChecks = getPasswordChecks(
    passwordForm.newPassword,
    passwordForm.confirmPassword
  );

  // Xử lý đổi mật khẩu
  const validatePassword = () => {
    const errs = {};

    if (!passwordForm.currentPassword) {
      errs.currentPassword = "Vui lòng nhập mật khẩu hiện tại";
    }

    const newPasswordError = validatePasswordStrength(
      passwordForm.newPassword,
      "Mật khẩu mới"
    );
    if (newPasswordError) {
      errs.newPassword = newPasswordError;
    } else if (passwordForm.newPassword === passwordForm.currentPassword) {
      errs.newPassword = "Mật khẩu mới không được trùng với mật khẩu hiện tại";
    }

    const confirmError = validatePasswordMatch(
      passwordForm.newPassword,
      passwordForm.confirmPassword,
      "Vui lòng xác nhận mật khẩu mới"
    );
    if (confirmError) {
      errs.confirmPassword = confirmError;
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

  // Tính toán điểm thành viên & hạng thẻ
  const currentPoints = Math.max(0, Number(user?.points) || 0);
  const memberTier =
    currentPoints >= 500
      ? {
          name: "M'Diamond",
          nextName: null,
          nextGoal: 500,
          percent: 100,
          benefit: "Ưu tiên giữ ghế VIP & tích điểm nhân đôi mỗi vé đặt thành công.",
        }
      : currentPoints >= 100
      ? {
          name: "M'VIP",
          nextName: "M'Diamond",
          nextGoal: 500,
          percent: Math.min(100, Math.round((currentPoints / 500) * 100)),
          benefit: "Thành viên thân thiết – Tích điểm tự động sau mỗi giao dịch đặt vé.",
        }
      : {
          name: "M'Friends",
          nextName: "M'VIP",
          nextGoal: 100,
          percent: Math.min(100, Math.round((currentPoints / 100) * 100)),
          benefit: "Đặt vé trực tuyến để tích lũy điểm thưởng và nâng hạng M'VIP.",
        };

  const getRoleLabel = (role) => {
    if (role === "admin") return "★ Quản trị viên";
    if (role === "staff") return "🎫 Nhân viên soát vé";
    return "Thành viên";
  };

  return (
    <section className="tv1-cinema-page tv1-profile-page">
      <div className="tv1-account-layout">
        {/* CỘT TRÁI: SIDEBAR TÀI KHOẢN THÀNH VIÊN (TÔNG ĐEN ĐỎ NEON) */}
        <aside className="tv1-account-sidebar">
          <div className="tv1-sidebar-user">
            <div
              className="tv1-sidebar-avatar"
              onClick={() => !isUploadingAvatar && fileInputRef.current?.click()}
              style={{ cursor: "pointer" }}
              title="Nhấn để thay đổi ảnh đại diện"
            >
              {user?.avatar ? (
                <img src={user.avatar} alt={user?.fullName || "Avatar"} />
              ) : (
                getAvatarInitials(user?.fullName)
              )}
            </div>

            <div className="tv1-sidebar-user-meta">
              <strong className="tv1-sidebar-name">
                {user?.fullName || "Thành viên"}
              </strong>
              <span className="tv1-sidebar-email">{user?.email}</span>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleAvatarFileChange}
                style={{ display: "none" }}
              />

              <button
                type="button"
                className="tv1-change-avatar-btn"
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploadingAvatar}
              >
                {isUploadingAvatar
                  ? "Đang tải ảnh lên..."
                  : "Thay đổi ảnh đại diện"}
              </button>
            </div>
          </div>

          <div className="tv1-member-tier-box">
            <div className="tv1-tier-ribbon">
              {user?.role === "admin"
                ? "★ Quản trị viên hệ thống"
                : user?.role === "staff"
                ? "🎫 Nhân viên rạp phim"
                : `★ Thành viên ${memberTier.name}`}
            </div>
            <div className="tv1-tier-status-row">
              <span>Điểm tích lũy hiện tại</span>
              <strong style={{ color: "#ff5c66", fontSize: "15px" }}>
                {currentPoints.toLocaleString("vi-VN")} điểm
              </strong>
            </div>
            <div className="tv1-tier-status-row">
              <span>Trạng thái tài khoản</span>
              <strong
                style={{
                  color: user?.status === "blocked" ? "#f87171" : "#4ade80",
                }}
              >
                {user?.status === "blocked" ? "Đã khóa" : "Đang hoạt động"}
              </strong>
            </div>
            <div className="tv1-tier-bar" aria-hidden="true">
              <div
                className="tv1-tier-bar-fill"
                style={{ width: `${Math.max(8, memberTier.percent)}%` }}
              />
            </div>
            <span className="tv1-tier-next-hint">
              {memberTier.nextName
                ? `Còn ${Math.max(0, memberTier.nextGoal - currentPoints)} điểm để đạt hạng ${memberTier.nextName}`
                : "Bạn đã đạt hạng thành viên cao nhất"}
            </span>
          </div>

          <nav className="tv1-sidebar-nav" aria-label="Điều hướng tài khoản">
            <a href="#thong-tin-ca-nhan" className="tv1-sidebar-link is-active">
              <svg
                width="17"
                height="17"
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
              <span>Thông tin khách hàng</span>
            </a>

            <a href="#doi-mat-khau" className="tv1-sidebar-link">
              <svg
                width="17"
                height="17"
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
              <span>Đổi mật khẩu bảo mật</span>
            </a>

            <Link to="/booking-history" className="tv1-sidebar-link">
              <svg
                width="17"
                height="17"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="12" cy="12" r="10" />
                <polyline points="12 6 12 12 16 14" />
              </svg>
              <span>Lịch sử đặt vé</span>
            </Link>

            {user?.role === "admin" && (
              <Link to="/admin/users" className="tv1-sidebar-link">
                <svg
                  width="17"
                  height="17"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                  <circle cx="9" cy="7" r="4" />
                  <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                  <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                </svg>
                <span>Quản lý người dùng (Admin)</span>
              </Link>
            )}
          </nav>

          <div className="tv1-sidebar-footer">
            <button
              type="button"
              onClick={handleLogout}
              className="tv1-sidebar-logout"
            >
              <svg
                width="17"
                height="17"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <polyline points="16 17 21 12 16 7" />
                <line x1="21" y1="12" x2="9" y2="12" />
              </svg>
              <span>Đăng xuất tài khoản</span>
            </button>
          </div>
        </aside>

        {/* CỘT PHẢI: NỘI DUNG CHÍNH (THÔNG TIN CÁ NHÂN & ĐỔI MẬT KHẨU XẾP DỌC) */}
        <div className="tv1-account-content">
          <div className="tv1-account-page-header">
            <h1 className="tv1-account-page-title">Thông tin khách hàng</h1>

            <div className="tv1-account-badges">
              <span
                className={`tv1-badge ${
                  user?.role === "admin"
                    ? "tv1-badge-admin"
                    : user?.role === "staff"
                    ? "tv1-badge-staff"
                    : "tv1-badge-user"
                }`}
              >
                {getRoleLabel(user?.role)}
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
                  : "● Trạng thái hoạt động"}
              </span>
            </div>
          </div>

          {/* CARD ĐIỂM THÀNH VIÊN (MEMBERSHIP POINTS) */}
          <div className="tv1-points-card">
            <div className="tv1-points-main">
              <span className="tv1-points-kicker">THẺ THÀNH VIÊN ĐIỆN ẢNH</span>
              <div className="tv1-points-score-row">
                <strong className="tv1-points-number">
                  {currentPoints.toLocaleString("vi-VN")}
                </strong>
                <span className="tv1-points-unit">điểm tích lũy</span>
                <span className="tv1-points-tier-pill">Hạng {memberTier.name}</span>
              </div>
              <p className="tv1-points-desc">{memberTier.benefit}</p>
            </div>

            <div className="tv1-points-progress-box">
              <div className="tv1-points-progress-labels">
                <span>Tiến độ nâng hạng</span>
                <strong>
                  {memberTier.nextName
                    ? `${currentPoints} / ${memberTier.nextGoal} điểm (${memberTier.nextName})`
                    : "Hạng tối đa (M'Diamond)"}
                </strong>
              </div>
              <div className="tv1-tier-bar">
                <div
                  className="tv1-tier-bar-fill"
                  style={{ width: `${Math.max(6, memberTier.percent)}%` }}
                />
              </div>
              <span className="tv1-points-rule-note">
                Điểm thưởng được cộng tự động khi đơn đặt vé thanh toán thành công.
              </span>
            </div>
          </div>

          {/* CARD 1: THÔNG TIN CÁ NHÂN (GRID 2 CỘT) */}
          <div id="thong-tin-ca-nhan" className="tv1-account-card">
            <div className="tv1-account-card-header">
              <h2>Thông tin cá nhân</h2>
              <span>Cập nhật họ tên và số điện thoại liên hệ</span>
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

            <form onSubmit={handleProfileSubmit} noValidate>
              <div className="tv1-profile-grid-2col">
                {/* Họ và tên */}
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
                      id="profile-fullName"
                      type="text"
                      placeholder="Nhập họ và tên của bạn"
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

                {/* Ngày tham gia (Readonly) */}
                <div className="tv1-field">
                  <label htmlFor="profile-createdAt">
                    Ngày đăng ký thành viên
                  </label>
                  <div className="tv1-input-wrap tv1-input-disabled">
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
                        <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                        <line x1="16" y1="2" x2="16" y2="6" />
                        <line x1="8" y1="2" x2="8" y2="6" />
                        <line x1="3" y1="10" x2="21" y2="10" />
                      </svg>
                    </span>
                    <input
                      id="profile-createdAt"
                      type="text"
                      value={formatDate(user?.createdAt)}
                      disabled
                      readOnly
                    />
                  </div>
                </div>

                {/* Số điện thoại */}
                <div className="tv1-field">
                  <label htmlFor="profile-phone">Số điện thoại</label>
                  <div
                    className={`tv1-input-wrap ${
                      profileErrors.phone ? "tv1-input-error" : ""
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

                {/* Email (Readonly) */}
                <div className="tv1-field">
                  <label htmlFor="profile-email-readonly">Địa chỉ Email</label>
                  <div className="tv1-input-wrap tv1-input-disabled">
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
                      id="profile-email-readonly"
                      type="email"
                      value={user?.email || ""}
                      disabled
                      readOnly
                    />
                  </div>
                </div>
              </div>

              <div className="tv1-account-actions-left">
                <button
                  type="submit"
                  className="tv1-btn-neon"
                  disabled={isUpdatingProfile}
                >
                  {isUpdatingProfile ? (
                    <>
                      <span className="tv1-btn-spinner" aria-hidden="true" />
                      <span>Đang lưu thông tin...</span>
                    </>
                  ) : (
                    <span>Lưu thông tin</span>
                  )}
                </button>
              </div>
            </form>
          </div>

          {/* CARD 2: ĐỔI MẬT KHẨU (XẾP DỌC PHÍA DƯỚI) */}
          <div id="doi-mat-khau" className="tv1-account-card">
            <div className="tv1-account-card-header">
              <h2>Đổi mật khẩu</h2>
              <span>
                Sử dụng mật khẩu tối thiểu 8 ký tự, bao gồm cả chữ cái và chữ số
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
              {/* Mật khẩu cũ */}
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

              <div className="tv1-profile-grid-2col" style={{ marginBottom: 4 }}>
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
                      id="pw-new"
                      type={showPw.new ? "text" : "password"}
                      placeholder="Tối thiểu 8 ký tự, gồm chữ và số"
                      value={passwordForm.newPassword}
                      onChange={(e) => {
                        const nextNewPassword = e.target.value;
                        setPasswordForm({
                          ...passwordForm,
                          newPassword: nextNewPassword,
                        });
                        if (
                          passwordErrors.newPassword ||
                          (passwordErrors.confirmPassword &&
                            passwordForm.confirmPassword &&
                            nextNewPassword === passwordForm.confirmPassword)
                        ) {
                          setPasswordErrors((prev) => ({
                            ...prev,
                            newPassword: "",
                            ...(passwordForm.confirmPassword &&
                            nextNewPassword === passwordForm.confirmPassword
                              ? { confirmPassword: "" }
                              : {}),
                          }));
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
              </div>

              <div
                className="tv1-pw-hints"
                aria-live="polite"
                style={{ marginBottom: 14 }}
              >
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

              <div className="tv1-account-actions-left">
                <button
                  type="submit"
                  className="tv1-btn-secondary"
                  disabled={isChangingPassword}
                >
                  {isChangingPassword ? (
                    <>
                      <span className="tv1-btn-spinner" aria-hidden="true" />
                      <span>Đang đổi mật khẩu...</span>
                    </>
                  ) : (
                    <span>Đổi mật khẩu</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
}

export default Profile;
