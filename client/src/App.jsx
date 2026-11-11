import React from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import MainLayout from "./layouts/MainLayout";
import AdminLayout from "./layouts/AdminLayout";

// --- CÁC COMPONENT TẠM THỜI (HIỂN THỊ NỘI DUNG) ---

// 1. Trang chủ User
function HomePage() {
  return (
    <div className="page-container">
      <h1>Chào mừng đến với Movie Booking</h1>
      <p>Hệ thống đặt vé xem phim trực tuyến hàng đầu.</p>
      <div className="welcome-section">
        <h2>Khám phá phim hay mỗi ngày</h2>
        <p>Lựa chọn rạp chiếu, suất chiếu và đặt ghế ngồi nhanh chóng, tiện lợi.</p>
      </div>
    </div>
  );
}

// 2. Trang chung cho các mục đang phát triển
function ComingSoon({ title }) {
  return (
    <div className="page-container">
      <div className="coming-soon">
        <h1>{title}</h1>
        <p>Chức năng này đang được các thành viên trong nhóm phát triển.</p>
      </div>
    </div>
  );
}

// 3. Trang chủ Admin (Dashboard)
function AdminDashboard() {
  return (
    <div className="page-container">
      <h1>Dashboard Quản Trị</h1>
      <p>Chào mừng bạn đến với khu vực quản lý hệ thống Movie Booking.</p>
    </div>
  );
}

// --- ĐIỀU HƯỚNG ROUTES CHÍNH ---
function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* ================= GIAO DIỆN KHÁCH HÀNG (USER) ================= */}
        <Route element={<MainLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/movies" element={<ComingSoon title="Danh sách phim" />} />
          <Route path="/cinemas" element={<ComingSoon title="Hệ thống rạp" />} />
          <Route path="/showtimes" element={<ComingSoon title="Lịch chiếu" />} />
          <Route path="/login" element={<ComingSoon title="Đăng nhập" />} />
          <Route path="/register" element={<ComingSoon title="Đăng ký tài khoản" />} />
          <Route path="/profile" element={<ComingSoon title="Hồ sơ cá nhân" />} />
          <Route path="/booking" element={<ComingSoon title="Đặt vé xem phim" />} />
          <Route path="/booking-history" element={<ComingSoon title="Lịch sử đặt vé" />} />
        </Route>

        {/* ================= GIAO DIỆN QUẢN TRỊ (ADMIN) ================= */}
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<AdminDashboard />} />
          <Route path="movies" element={<ComingSoon title="Quản lý phim (Admin)" />} />
          <Route path="cinemas" element={<ComingSoon title="Quản lý rạp (Admin)" />} />
          <Route path="rooms" element={<ComingSoon title="Quản lý phòng chiếu (Admin)" />} />
          <Route path="showtimes" element={<ComingSoon title="Quản lý lịch chiếu (Admin)" />} />
          <Route path="bookings" element={<ComingSoon title="Quản lý đơn vé (Admin)" />} />
          <Route path="users" element={<ComingSoon title="Quản lý người dùng (Admin)" />} />
        </Route>

        {/* Trang 404 */}
        <Route path="*" element={<div className="page-container"><h1>404 - Không tìm thấy trang</h1></div>} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;