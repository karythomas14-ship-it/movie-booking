import { BrowserRouter, Routes, Route } from "react-router-dom";
import MainLayout from "./layouts/MainLayout";
import AdminLayout from "./layouts/AdminLayout";
import ProtectedRoute from "./components/ProtectedRoute";

// --- CÁC TRANG THUỘC TV1 (AUTHENTICATION, HOME, CONTENT & ADMIN) ---
import Login from "./pages/auth/Login";
import Register from "./pages/auth/Register";
import Profile from "./pages/auth/Profile";
import ForgotPassword from "./pages/auth/ForgotPassword";
import ResetPassword from "./pages/auth/ResetPassword";
import Home from "./pages/home/Home";
import Promotions from "./pages/content/Promotions";
import News from "./pages/content/News";
import About from "./pages/content/About";
import Contact from "./pages/content/Contact";
import Faq from "./pages/content/Faq";
import UserManagement from "./pages/admin/UserManagement";
import BannerManagement from "./pages/admin/BannerManagement";
import PromotionManagement from "./pages/admin/PromotionManagement";
import NewsManagement from "./pages/admin/NewsManagement";
import ContactManagement from "./pages/admin/ContactManagement";
import FaqManagement from "./pages/admin/FaqManagement";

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

// 1. Trang chung cho các mục đang phát triển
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
          <Route path="/" element={<Home />} />
          <Route path="/movies" element={<MovieList />} />
          <Route path="/movies/:id" element={<MovieDetail />} />
          <Route path="/cinemas" element={<CinemaList />} />
          <Route path="/showtimes" element={<ShowtimeList />} />
          <Route path="/showtimes/:id/seats" element={<SeatMap />} />

          {/* Các trang khách hàng thuộc TV1 */}
          <Route path="/promotions" element={<Promotions />} />
          <Route path="/news" element={<News />} />
          <Route path="/news/:id" element={<News />} />
          <Route path="/about" element={<About />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/faq" element={<Faq />} />

          {/* Các trang thông tin chưa phát triển (tránh 404 từ menu/footer) */}
          {[
            ["events", "Tổ chức sự kiện"],
            ["services", "Dịch vụ giải trí"],
            ["careers", "Tuyển dụng"],
            ["terms", "Điều khoản sử dụng"],
            ["privacy", "Chính sách bảo mật"],
            ["payment-policy", "Chính sách thanh toán"],
          ].map(([path, title]) => (
            <Route key={path} path={`/${path}`} element={<ComingSoon title={title} />} />
          ))}
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/reset-password/:token" element={<ResetPassword />} />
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
            <Route path="banners" element={<BannerManagement />} />
            <Route path="promotions" element={<PromotionManagement />} />
            <Route path="news" element={<NewsManagement />} />
            <Route path="contacts" element={<ContactManagement />} />
            <Route path="faqs" element={<FaqManagement />} />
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