import React from "react";
import { Link, NavLink, Outlet } from "react-router-dom";

function AdminLayout() {
  return (
    <div className="admin-layout">
      {/* SIDEBAR BÊN TRÁI */}
      <aside className="admin-sidebar">
        <Link to="/admin" className="admin-brand">
          <div className="admin-brand-icon">★</div>
          <div>
            <h2>MOVIE BOOKING</h2>
            <span>ADMIN PANEL</span>
          </div>
        </Link>

        <div className="admin-user">
          <div className="admin-avatar">A</div>
          <div className="admin-user-info">
            <strong>Administrator</strong>
            <span>Quản trị viên</span>
          </div>
        </div>

        <nav className="admin-navigation">
          <p className="admin-menu-title">TỔNG QUAN</p>
          <NavLink to="/admin" end className="admin-menu-link">
            <span className="admin-menu-icon">▦</span>
            <span>Dashboard</span>
          </NavLink>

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
          <NavLink to="/admin/bookings" className="admin-menu-link">
            <span className="admin-menu-icon">🎟️</span>
            <span>Quản lý đơn vé</span>
          </NavLink>
        </nav>

        <div className="admin-sidebar-footer">
          <Link to="/" className="admin-back-home">← Về trang chủ</Link>
        </div>
      </aside>

      {/* KHU VỰC NỘI DUNG BÊN PHẢI */}
      <div className="admin-main">
        <header className="admin-topbar">
          <h1>HỆ THỐNG QUẢN TRỊ</h1>
          <span>Xin chào, Admin</span>
        </header>

        <main className="admin-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export default AdminLayout;