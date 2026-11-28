import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";

function AdminLayout() {
  const { user, logout } = useAuth();
  const isStaff = user?.role === "staff";
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <div className="admin-layout">
      <aside className="admin-sidebar">
        <Link to={isStaff ? "/admin/check-in" : "/admin"} className="admin-brand">
          <div className="admin-brand-icon">★</div>
          <div>
            <h2>MOVIE BOOKING</h2>
            <span>ADMIN PANEL</span>
          </div>
        </Link>

        <div className="admin-user">
          <div className="admin-avatar">
            {(user?.fullName || "A").charAt(0).toUpperCase()}
          </div>
          <div className="admin-user-info">
            <strong>{user?.fullName || "Administrator"}</strong>
            <span>{isStaff ? "Nhân viên" : "Quản trị viên"}</span>
          </div>
        </div>

        <nav className="admin-navigation">
          {!isStaff && (
            <>
              <p className="admin-menu-title">TỔNG QUAN</p>
              <NavLink to="/admin" end className="admin-menu-link">
                <span className="admin-menu-icon">▦</span>
                <span>Dashboard</span>
              </NavLink>
            </>
          )}

          {!isStaff && (
            <>
            <p className="admin-menu-title">QUẢN LÝ</p>
            <NavLink to="/admin/users" className="admin-menu-link">
              <span className="admin-menu-icon">👥</span>
              <span>Quản lý người dùng</span>
            </NavLink>
            <NavLink to="/admin/movies" className="admin-menu-link">
              <span className="admin-menu-icon">🎬</span>
              <span>Quản lý phim</span>
            </NavLink>
            <NavLink to="/admin/cinemas" className="admin-menu-link">
              <span className="admin-menu-icon">🏢</span>
              <span>Quản lý rạp</span>
            </NavLink>
            <NavLink to="/admin/rooms" className="admin-menu-link">
              <span className="admin-menu-icon">🎞️</span>
              <span>Quản lý phòng chiếu</span>
            </NavLink>
            <NavLink to="/admin/showtimes" className="admin-menu-link">
              <span className="admin-menu-icon">📅</span>
              <span>Quản lý lịch chiếu</span>
            </NavLink>
            <NavLink to="/admin/pricing" className="admin-menu-link">
              <span className="admin-menu-icon">💰</span>
              <span>Bảng giá vé</span>
            </NavLink>
            <NavLink to="/admin/reviews" className="admin-menu-link">
              <span className="admin-menu-icon">⭐</span>
              <span>Quản lý đánh giá</span>
            </NavLink>
            <NavLink to="/admin/bookings" className="admin-menu-link">
              <span className="admin-menu-icon">🎟️</span>
              <span>Quản lý đơn vé</span>
            </NavLink>
              <NavLink to="/admin/combos" className="admin-menu-link">
                <span className="admin-menu-icon">🍿</span>
                <span>Quản lý combo</span>
              </NavLink>
              <NavLink to="/admin/vouchers" className="admin-menu-link">
                <span className="admin-menu-icon">🏷️</span>
                <span>Quản lý mã giảm giá</span>
              </NavLink>

              <p className="admin-menu-title">NỘI DUNG</p>
              <NavLink to="/admin/banners" className="admin-menu-link">
                <span className="admin-menu-icon">🖼️</span>
                <span>Quản lý banner</span>
              </NavLink>
              <NavLink to="/admin/promotions" className="admin-menu-link">
                <span className="admin-menu-icon">🎁</span>
                <span>Quản lý khuyến mãi</span>
              </NavLink>
              <NavLink to="/admin/news" className="admin-menu-link">
                <span className="admin-menu-icon">📰</span>
                <span>Quản lý tin tức</span>
              </NavLink>
              <NavLink to="/admin/contacts" className="admin-menu-link">
                <span className="admin-menu-icon">✉️</span>
                <span>Quản lý liên hệ</span>
              </NavLink>
              <NavLink to="/admin/faqs" className="admin-menu-link">
                <span className="admin-menu-icon">❓</span>
                <span>Quản lý FAQ</span>
              </NavLink>
            </>
          )}

          <p className="admin-menu-title">VẬN HÀNH</p>
          <NavLink to="/admin/check-in" className="admin-menu-link">
            <span className="admin-menu-icon">📷</span>
            <span>Soát vé</span>
          </NavLink>
        </nav>

        <div className="admin-sidebar-footer">
          <Link to="/profile" className="admin-back-home">
            👤 Hồ sơ cá nhân
          </Link>
          <Link to="/" className="admin-back-home">
            ← Về trang chủ
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="admin-logout"
            style={{ background: "transparent", border: "none", textAlign: "left" }}
          >
            ⎋ Đăng xuất
          </button>
        </div>
      </aside>

      <div className="admin-main">
        <header className="admin-topbar">
          <h1>HỆ THỐNG QUẢN TRỊ</h1>
          <span>Xin chào, {user?.fullName || "Admin"}</span>
        </header>

        <main className="admin-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export default AdminLayout;
