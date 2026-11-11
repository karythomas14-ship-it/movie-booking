import React from "react";
import { Link, NavLink, Outlet } from "react-router-dom";

function AdminLayout() {
  const menuGroups = [
    {
      title: "TỔNG QUAN",
      items: [
        { name: "Dashboard", path: "/admin", icon: "▦", end: true },
      ],
    },
    {
      title: "QUẢN LÝ",
      items: [
        { name: "Quản lý người dùng", path: "/admin/users", icon: "👥" },
        { name: "Quản lý phim", path: "/admin/movies", icon: "🎬" },
        { name: "Quản lý rạp", path: "/admin/cinemas", icon: "🏢" },
        { name: "Quản lý phòng chiếu", path: "/admin/rooms", icon: "🎞️" },
        { name: "Quản lý lịch chiếu", path: "/admin/showtimes", icon: "📅" },
        { name: "Quản lý đơn vé", path: "/admin/bookings", icon: "🎟️" },
      ],
    },
  ];

  return (
    <div className="admin-layout">

      {/* SIDEBAR */}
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
          {menuGroups.map((group) => (
            <div className="admin-menu-group" key={group.title}>
              <p className="admin-menu-title">{group.title}</p>

              {group.items.map((item) => (
                <NavLink
                  key={item.path}
                  to={item.path}
                  end={item.end}
                  className={({ isActive }) =>
                    `admin-menu-link ${isActive ? "active" : ""}`
                  }
                >
                  <span className="admin-menu-icon">{item.icon}</span>
                  <span>{item.name}</span>
                </NavLink>
              ))}
            </div>
          ))}
        </nav>

        <div className="admin-sidebar-footer">
          <Link to="/" className="admin-back-home">
            ← Về trang chủ
          </Link>

          <Link to="/login" className="admin-logout">
            ↪ Đăng xuất
          </Link>
        </div>

      </aside>

      {/* MAIN */}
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