import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import GlobalSearch from "./GlobalSearch";
import "../styles/tv1-content.css";

function Header() {
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const isStaff = user?.role === "staff";
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <header className="main-header">
      {/* Thanh thông báo phía trên */}
      <div className="topbar">
        <div className="topbar-content">
          <span>🎬 MOVIE BOOKING – Đặt vé nhanh chóng</span>

          <Link to="/movies" className="topbar-button">
            Khám phá ngay
          </Link>
        </div>
      </div>

      {/* Khu vực Header chính */}
      <div className="header-container">
        {/* Logo */}
        <Link to="/" className="header-logo">
          <span className="header-logo-icon">★</span>
          <span className="header-logo-text">
            MOVIE<span>BOOKING</span>
          </span>
        </Link>

        <div className="header-search-wrap">
          <GlobalSearch />
        </div>

        {/* Các nút tài khoản */}
        <div className="header-actions">
          {isAuthenticated ? (
            <>
              <Link to="/profile" className="header-user-pill">
                <span className="header-user-avatar">
                  {user?.avatar ? (
                    <img
                      src={user.avatar}
                      alt={user?.fullName || "Avatar"}
                      style={{ width: "100%", height: "100%", borderRadius: "50%", objectFit: "cover" }}
                    />
                  ) : (
                    (user?.fullName || "U").charAt(0).toUpperCase()
                  )}
                </span>
                <span className="header-user-name">
                  {user?.fullName || "Tài khoản"}
                </span>
              </Link>

              {isAdmin && (
                <Link to="/admin/users" className="header-admin">
                  Quản trị
                </Link>
              )}

              {isStaff && (
                <Link to="/admin/check-in" className="header-admin">
                  Soát vé
                </Link>
              )}

              <button
                type="button"
                onClick={handleLogout}
                className="header-logout-btn"
              >
                Đăng xuất
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="header-login">
                Đăng nhập
              </Link>

              <Link to="/register" className="header-register">
                Đăng ký
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

export default Header;