import React from "react";
import { NavLink } from "react-router-dom";
import CinemaMenu from "./CinemaMenu";

function Navbar() {
  return (
    <nav className="navbar">
      <div className="navbar-container">

        {/* Menu bên trái */}
        <div className="nav-left">
          <NavLink to="/movies">
            🎬 Phim
          </NavLink>

          <CinemaMenu />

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