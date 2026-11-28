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

          <NavLink to="/news">
            Tin tức
          </NavLink>

          <NavLink to="/about">
            Giới thiệu
          </NavLink>

          <NavLink to="/contact">
            Liên hệ
          </NavLink>

          <NavLink to="/faq">
            FAQ
          </NavLink>
        </div>

      </div>
    </nav>
  );
}

export default Navbar;