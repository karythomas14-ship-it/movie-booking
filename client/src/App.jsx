import React from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";

import MainLayout from "./layouts/MainLayout";
import AdminLayout from "./layouts/AdminLayout";

function HomePage() {
  return <h1>Trang chủ Movie Booking</h1>;
}

function ComingSoon({ title }) {
  return (
    <div className="page-container">
      <div className="coming-soon">
        <h1>{title}</h1>
        <p>Chức năng đang được nhóm phát triển.</p>
      </div>
    </div>
  );
}

function App() {
  return (
    <BrowserRouter>
      <Routes>

        {/* GIAO DIỆN KHÁCH HÀNG */}
        <Route element={<MainLayout />}>
          <Route path="/" element={<HomePage />} />

          <Route path="/login" element={<ComingSoon title="Đăng nhập" />} />
          <Route path="/register" element={<ComingSoon title="Đăng ký" />} />
          <Route path="/profile" element={<ComingSoon title="Hồ sơ cá nhân" />} />
          <Route path="/movies" element={<ComingSoon title="Danh sách phim" />} />
          <Route path="/cinemas" element={<ComingSoon title="Danh sách rạp" />} />
          <Route path="/showtimes" element={<ComingSoon title="Lịch chiếu" />} />
          <Route path="/booking" element={<ComingSoon title="Đặt vé" />} />
          <Route path="/booking-history" element={<ComingSoon title="Lịch sử đặt vé" />} />
        </Route>

        {/* GIAO DIỆN ADMIN */}
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<ComingSoon title="Dashboard" />} />

          <Route path="users" element={<ComingSoon title="Quản lý người dùng" />} />
          <Route path="movies" element={<ComingSoon title="Quản lý phim" />} />
          <Route path="cinemas" element={<ComingSoon title="Quản lý rạp" />} />
          <Route path="rooms" element={<ComingSoon title="Quản lý phòng chiếu" />} />
          <Route path="showtimes" element={<ComingSoon title="Quản lý lịch chiếu" />} />
          <Route path="bookings" element={<ComingSoon title="Quản lý đơn vé" />} />
        </Route>

        <Route path="*" element={<ComingSoon title="404 - Không tìm thấy trang" />} />

      </Routes>
    </BrowserRouter>
  );
}

export default App;