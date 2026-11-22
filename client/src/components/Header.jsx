import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";

function Header() {
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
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

        {/* Thanh tìm kiếm */}
        <div className="header-search">
          <input
            type="text"
            placeholder="Tìm phim, rạp..."
            aria-label="Tìm phim hoặc rạp"
          />

          <button type="button" aria-label="Tìm kiếm">
            🔍
          </button>
        </div>

        {/* Các nút tài khoản */}
        <div className="header-actions">
          {isAuthenticated ? (
            <>
              <Link to="/profile" className="header-user-pill">
                <span className="header-user-avatar">
                  {(user?.fullName || "U").charAt(0).toUpperCase()}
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