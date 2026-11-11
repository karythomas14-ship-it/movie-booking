import React from "react";
import { Link } from "react-router-dom";

function Footer() {
  return (
    <footer className="footer">

      <div className="footer-container">

        {/* Cột 1: Logo */}
        <div className="footer-brand">

          <Link to="/" className="footer-logo">
            <span>★</span>
            MOVIE<span>BOOKING</span>
          </Link>

          <p>
            Trải nghiệm điện ảnh tuyệt vời,
            nơi cảm xúc bắt đầu.
          </p>

          <div className="footer-social">
            <a href="https://facebook.com">f</a>
            <a href="https://instagram.com">◎</a>
            <a href="https://youtube.com">▶</a>
            <a href="https://tiktok.com">♪</a>
          </div>

        </div>

        {/* Cột 2 */}
        <div className="footer-column">
          <h3>VỀ CHÚNG TÔI</h3>

          <Link to="/about">Giới thiệu</Link>
          <Link to="/cinemas">Hệ thống rạp</Link>
          <Link to="/contact">Liên hệ</Link>
          <Link to="/careers">Tuyển dụng</Link>
        </div>

        {/* Cột 3 */}
        <div className="footer-column">
          <h3>QUY ĐỊNH</h3>

          <Link to="/terms">Điều khoản sử dụng</Link>
          <Link to="/privacy">Chính sách bảo mật</Link>
          <Link to="/payment-policy">Chính sách thanh toán</Link>
          <Link to="/faq">Câu hỏi thường gặp</Link>
        </div>

        {/* Cột 4 */}
        <div className="footer-column">
          <h3>DỊCH VỤ</h3>

          <Link to="/movies">Phim đang chiếu</Link>
          <Link to="/showtimes">Lịch chiếu</Link>
          <Link to="/bookings">Đặt vé xem phim</Link>
          <Link to="/promotions">Khuyến mãi</Link>
        </div>

        {/* Cột 5 */}
        <div className="footer-column footer-contact">
          <h3>LIÊN HỆ</h3>

          <p>📍 Hà Nội, Việt Nam</p>
          <p>☎ Hotline: 1900 xxxx</p>
          <p>✉ Email: support@moviebooking.vn</p>
          <p>🕒 08:00 - 23:00</p>
        </div>

      </div>

      {/* Bản quyền */}
      <div className="footer-bottom">
        <p>
          © 2026 MOVIE BOOKING. All rights reserved.
        </p>

        <p>
          Designed for movie lovers ♥
        </p>
      </div>

    </footer>
  );
}

export default Footer;