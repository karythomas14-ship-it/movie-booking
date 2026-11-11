import React from "react";
import { Link, Outlet } from "react-router-dom";

function AdminLayout() {
  return (
    <div className="admin-layout">

      <aside className="admin-sidebar">

        <div className="admin-logo">
          <span>★</span>
          <div>
            <h2>MOVIE BOOKING</h2>
            <small>ADMIN PANEL</small>
          </div>
        </div>

        <nav className="admin-menu">
          <p className="admin-menu-title">QUẢN LÝ</p>

          <Link to="/admin">Dashboard</Link>
          <Link to="/admin/users">Người dùng</Link>
          <Link to="/admin/movies">Phim</Link>
          <Link to="/admin/cinemas">Rạp chiếu</Link>
          <Link to="/admin/rooms">Phòng chiếu</Link>
          <Link to="/admin/showtimes">Lịch chiếu</Link>
          <Link to="/admin/bookings">Đơn vé</Link>
        </nav>

        <div className="admin-sidebar-bottom">
          <Link to="/">← Quay về trang chủ</Link>
        </div>

      </aside>

      <main className="admin-main">

        <header className="admin-topbar">
          <h2>Hệ thống quản trị</h2>
          <span>Movie Booking</span>
        </header>

        <section className="admin-content">
          <Outlet />
        </section>

      </main>

    </div>
  );
}

export default AdminLayout;