import { Link } from "react-router-dom";
import "../../styles/tv1-theme.css";
import "../../styles/tv1-content.css";

function About() {
  return (
    <div className="tv1-content-page">
      <div className="tv1-subpage-hero">
        <div className="tv1-container">
          <span className="tv1-section-kicker">★ VỀ HỆ THỐNG CỦA CHÚNG TÔI</span>
          <h1 className="tv1-subpage-title">Giới Thiệu Movie Booking Cinema</h1>
          <p className="tv1-subpage-desc">
            Nền tảng đặt vé xem phim trực tuyến hiện đại, kết nối khán giả yêu
            điện ảnh với hệ thống rạp chiếu, sơ đồ ghế trực quan theo thời gian
            thực và thẻ thành viên tích điểm tiện lợi.
          </p>
        </div>
      </div>

      <div className="tv1-container">
        <div className="tv1-two-col-grid" style={{ marginBottom: 32 }}>
          <div className="tv1-account-card">
            <span className="tv1-section-kicker">Tầm nhìn &amp; Sứ mệnh</span>
            <h2 style={{ fontSize: 24, margin: "6px 0 14px", color: "#fff" }}>
              Trải Nghiệm Đặt Vé Nhanh – Không Cần Xếp Hàng
            </h2>
            <p style={{ color: "#cfcfd6", lineHeight: 1.7, marginBottom: 14 }}>
              Movie Booking System được xây dựng nhằm số hóa trọn vẹn hành trình
              ra rạp của khán giả: từ việc tra cứu phim đang chiếu, xem trailer,
              lọc rạp theo khu vực cho tới việc chọn ghế trực tiếp trên sơ đồ
              phòng chiếu.
            </p>
            <p style={{ color: "#a1a1aa", lineHeight: 1.7, margin: 0 }}>
              Mỗi giao dịch đặt vé thành công đều cấp mã vé điện tử QR tức thì
              và tự động cộng điểm thưởng vào hồ sơ thành viên M&apos;Friends.
            </p>
          </div>

          <div className="tv1-account-card">
            <span className="tv1-section-kicker">Tiêu chuẩn phòng chiếu</span>
            <h2 style={{ fontSize: 24, margin: "6px 0 14px", color: "#fff" }}>
              Công Nghệ Hình Ảnh &amp; Âm Thanh Điện Ảnh
            </h2>
            <div style={{ display: "grid", gap: 12 }}>
              <div style={{ padding: 12, borderRadius: 10, background: "#18181c" }}>
                <strong style={{ color: "#ff5c66", display: "block" }}>
                  🎬 Màn hình Digital 2D / 3D &amp; IMAX sắc nét
                </strong>
                <span style={{ fontSize: 13.5, color: "#a1a1aa" }}>
                  Độ sáng và độ tương phản cao, tái hiện màu sắc chuẩn điện ảnh.
                </span>
              </div>
              <div style={{ padding: 12, borderRadius: 10, background: "#18181c" }}>
                <strong style={{ color: "#ff5c66", display: "block" }}>
                  🔊 Âm thanh vòm đa chiều Dolby Atmos
                </strong>
                <span style={{ fontSize: 13.5, color: "#a1a1aa" }}>
                  Hiệu ứng âm thanh sống động bao phủ mọi vị trí ghế ngồi.
                </span>
              </div>
              <div style={{ padding: 12, borderRadius: 10, background: "#18181c" }}>
                <strong style={{ color: "#ff5c66", display: "block" }}>
                  💺 Đa dạng hạng ghế: Thường, VIP &amp; Ghế đôi Sweetbox
                </strong>
                <span style={{ fontSize: 13.5, color: "#a1a1aa" }}>
                  Sơ đồ ghế trực quan cập nhật trạng thái giữ ghế theo thời gian thực.
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="tv1-account-card" style={{ textAlign: "center" }}>
          <h2 style={{ fontSize: 22, color: "#fff", marginBottom: 10 }}>
            Sẵn sàng thưởng thức bộ phim yêu thích của bạn?
          </h2>
          <p style={{ color: "#a1a1aa", marginBottom: 20 }}>
            Khám phá danh sách phim đang chiếu hoặc đăng ký thẻ thành viên
            M&apos;Friends hoàn toàn miễn phí.
          </p>
          <div
            style={{
              display: "flex",
              justifyContent: "center",
              gap: 14,
              flexWrap: "wrap",
            }}
          >
            <Link to="/movies" className="tv1-btn-neon">
              Xem Phim Đang Chiếu
            </Link>
            <Link to="/showtimes" className="tv1-btn-secondary">
              Tra Cứu Lịch Chiếu
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export default About;
