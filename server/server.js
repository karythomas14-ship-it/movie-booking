const express = require("express");
const dotenv = require("dotenv");
const cors = require("cors");
const connectDB = require("./config/db");

// Load biến môi trường từ file .env
dotenv.config();

// Kết nối cơ sở dữ liệu MongoDB
connectDB();

const app = express();

// Middleware cơ bản
app.use(cors()); // Cho phép Frontend gọi API sang
app.use(express.json()); // Đọc dữ liệu dạng JSON client gửi lên

// Định nghĩa các Route cơ bản (Sau này gộp route của TV1, TV2, TV3, TV4 vào đây)
app.get("/", (req, res) => {
  res.send("API Movie Booking ADSTORMS SCEW is running...");
});

// Lắng nghe cổng PORT
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`[Server] Server đang chạy trên cổng ${PORT}`);
});