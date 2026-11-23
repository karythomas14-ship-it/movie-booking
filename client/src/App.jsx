import React from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import MainLayout from "./layouts/MainLayout";
import AdminLayout from "./layouts/AdminLayout";
import ProtectedRoute from "./components/ProtectedRoute";

// --- CÁC TRANG THUỘC TV1 (AUTHENTICATION & USER MANAGEMENT) ---
import Login from "./pages/auth/Login";
import Register from "./pages/auth/Register";
import Profile from "./pages/auth/Profile";
import UserManagement from "./pages/admin/UserManagement";

// --- Trang của TV3 ---
import ShowtimeList from "./pages/showtimes/ShowtimeList";
import SeatMap from "./pages/showtimes/SeatMap";
import ShowtimeManagement from "./pages/showtimes/ShowtimeManagement";
import RoomManagement from "./pages/showtimes/RoomManagement";

// --- Trang của TV2 ---
import MovieList from "./pages/movies/MovieList";
import MovieDetail from "./pages/movies/MovieDetail";
import MovieManagement from "./pages/movies/MovieManagement";
import CinemaList from "./pages/cinemas/CinemaList";
import CinemaManagement from "./pages/cinemas/CinemaManagement";

// --- Trang của TV4 ---
import Booking from "./pages/bookings/Booking";
import Payment from "./pages/bookings/Payment";
import Ticket from "./pages/bookings/Ticket";
import BookingHistory from "./pages/bookings/BookingHistory";
import BookingManagement from "./pages/bookings/BookingManagement";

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
          <Route path="/movies" element={<MovieList />} />
          <Route path="/movies/:id" element={<MovieDetail />} />
          <Route path="/cinemas" element={<CinemaList />} />
          <Route path="/showtimes" element={<ShowtimeList />} />
          <Route path="/showtimes/:id/seats" element={<SeatMap />} />

          {/* Các trang thông tin chưa phát triển (tránh 404 từ menu/footer) */}
          {[
            ["promotions", "Khuyến mãi"], ["events", "Tổ chức sự kiện"],
            ["services", "Dịch vụ giải trí"], ["about", "Giới thiệu"],
            ["contact", "Liên hệ"], ["careers", "Tuyển dụng"],
            ["terms", "Điều khoản sử dụng"], ["privacy", "Chính sách bảo mật"],
            ["payment-policy", "Chính sách thanh toán"], ["faq", "Câu hỏi thường gặp"],
          ].map(([path, title]) => (
            <Route key={path} path={`/${path}`} element={<ComingSoon title={title} />} />
          ))}
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route element={<ProtectedRoute />}>
            <Route path="/profile" element={<Profile />} />
          </Route>
          <Route element={<ProtectedRoute />}>
            <Route path="/booking" element={<Booking />} />
            <Route path="/payment/:bookingId" element={<Payment />} />
            <Route path="/tickets/:id" element={<Ticket />} />
            <Route path="/booking-history" element={<BookingHistory />} />
          </Route>
        </Route>

        {/* ================= GIAO DIỆN QUẢN TRỊ (ADMIN) ================= */}
        <Route element={<ProtectedRoute allowedRoles={["admin"]} />}>
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<AdminDashboard />} />
            <Route path="movies" element={<MovieManagement />} />
            <Route path="cinemas" element={<CinemaManagement />} />
            <Route path="rooms" element={<RoomManagement />} />
            <Route path="showtimes" element={<ShowtimeManagement />} />
            <Route path="bookings" element={<BookingManagement />} />
            <Route path="users" element={<UserManagement />} />
            {/* --- Route admin mới: mỗi người thêm vào khối của mình --- */}
            {/* TV1: ... */}
            {/* TV2: ... */}
            {/* TV3: ... */}
            {/* TV4: ... */}
          </Route>
        </Route>

        {/* Trang 404 */}
        <Route path="*" element={<div className="page-container"><h1>404 - Không tìm thấy trang</h1></div>} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;