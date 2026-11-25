const express = require("express");
const path = require("node:path");
const dotenv = require("dotenv");
const cors = require("cors");
const connectDB = require("./config/db");
const { notFound, errorHandler } = require("./middleware/errorHandler");

// Load biến môi trường từ file .env
dotenv.config();

// Kết nối cơ sở dữ liệu MongoDB
connectDB();

const app = express();

// Middleware cơ bản
app.use(cors({ origin: process.env.CLIENT_URL || true })); // Cho phép Frontend gọi API sang
app.use(express.json({ limit: "2mb" })); // Đọc dữ liệu dạng JSON client gửi lên (hỗ trợ cả ảnh đại diện base64)
app.use("/uploads", express.static(path.join(__dirname, "uploads"))); // Phục vụ ảnh upload trong môi trường dev/local server

// Định nghĩa các Route cơ bản (Sau này gộp route của TV1, TV2, TV3, TV4 vào đây)
app.get("/", (req, res) => {
  res.send("API Movie Booking ADSTORMS SCEW is running...");
});

// Health Check Endpoint cho môi trường Production / Render / Railway (TV1)
app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Movie Booking API is healthy",
    data: {
      uptime: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
    },
  });
});

// ----- Các route API -----
app.use("/api/auth", require("./routes/authRoutes"));
app.use("/api/users", require("./routes/userRoutes"));
app.use("/api/uploads", require("./routes/uploadRoutes"));
app.use("/api/banners", require("./routes/bannerRoutes"));
app.use("/api/promotions", require("./routes/promotionRoutes"));
app.use("/api/news", require("./routes/newsRoutes"));
app.use("/api/contacts", require("./routes/contactRoutes"));
app.use("/api/faqs", require("./routes/faqRoutes"));
app.use("/api/movies", require("./routes/movieRoutes"));
app.use("/api/cinemas", require("./routes/cinemaRoutes"));
const roomRoutes = require("./routes/roomRoutes");
app.use("/api/cinemas", roomRoutes.cinemaRoomsRouter); // GET /api/cinemas/:cinemaId/rooms
app.use("/api/rooms", roomRoutes);
app.use("/api/showtimes", require("./routes/showtimeRoutes"));
app.use("/api/bookings", require("./routes/bookingRoutes"));
app.use("/api/payments", require("./routes/paymentRoutes"));

// Xử lý route không tồn tại + lỗi chung (PHẢI đặt SAU tất cả route)
app.use(notFound);
app.use(errorHandler);

// Lắng nghe cổng PORT
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`[Server] Server đang chạy trên cổng ${PORT}`);
});