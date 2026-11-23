const express = require("express");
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
app.use(express.json()); // Đọc dữ liệu dạng JSON client gửi lên

// Định nghĩa các Route cơ bản (Sau này gộp route của TV1, TV2, TV3, TV4 vào đây)
app.get("/", (req, res) => {
  res.send("API Movie Booking ADSTORMS SCEW is running...");
});

// ----- Các route API -----
app.use("/api/auth", require("./routes/authRoutes"));
app.use("/api/users", require("./routes/userRoutes"));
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