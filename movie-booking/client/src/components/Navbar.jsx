import React from "react";
import { NavLink } from "react-router-dom";

function Navbar() {
  return (
    <nav className="navbar">
      <div className="navbar-container">

        {/* Menu bên trái */}
        <div className="nav-left">
          <NavLink to="/movies">
            🎬 Phim
          </NavLink>

          <NavLink to="/cinemas">
            📍 Chọn rạp
          </NavLink>

          <NavLink to="/showtimes">
            📅 Lịch chiếu
          </NavLink>
        </div>

        {/* Menu bên phải */}
        <div className="nav-right">
          <NavLink to="/promotions">
            Khuyến mãi
          </NavLink>

          <NavLink to="/events">
            Tổ chức sự kiện
          </NavLink>

          <NavLink to="/services">
            Dịch vụ giải trí
          </NavLink>

          <NavLink to="/about">
            Giới thiệu
          </NavLink>
        </div>

      </div>
    </nav>
  );
}

export default Navbar;