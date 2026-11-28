const http = require("http");
const path = require("path");
const express = require("express");
const dotenv = require("dotenv");
const cors = require("cors");
const connectDB = require("./config/db");
const { notFound, errorHandler } = require("./middleware/errorHandler");
const { startExpirySweeper } = require("./services/bookingService");

dotenv.config();

connectDB();

const app = express();

app.use(cors({ origin: process.env.CLIENT_URL || true }));
app.use(express.json({ limit: "2mb" })); // TV1: hỗ trợ ảnh đại diện base64
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

app.get("/", (req, res) => {
  res.send("API Movie Booking ADSTORMS SCEW is running...");
});

app.use("/api/auth", require("./routes/authRoutes"));
app.use("/api/users", require("./routes/userRoutes"));
app.use("/api/movies", require("./routes/movieRoutes"));
app.use("/api/cinemas", require("./routes/cinemaRoutes"));
app.use("/api/reviews", require("./routes/reviewRoutes"));
app.use("/api/upload", require("./routes/uploadRoutes"));
// ----- TV1 -----
app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Movie Booking API is healthy",
    data: { uptime: Math.floor(process.uptime()), timestamp: new Date().toISOString() },
  });
});
app.use("/api/uploads", require("./routes/adminImageUploadRoutes")); // upload ảnh Banner/Khuyến mãi/Tin tức
app.use("/api/banners", require("./routes/bannerRoutes"));
app.use("/api/promotions", require("./routes/promotionRoutes"));
app.use("/api/news", require("./routes/newsRoutes"));
app.use("/api/contacts", require("./routes/contactRoutes"));
app.use("/api/faqs", require("./routes/faqRoutes"));
const roomRoutes = require("./routes/roomRoutes");
app.use("/api/cinemas", roomRoutes.cinemaRoomsRouter);
app.use("/api/rooms", roomRoutes);
app.use("/api/showtimes", require("./routes/showtimeRoutes"));
app.use("/api/pricing", require("./routes/pricingRoutes"));
app.use("/api/bookings", require("./routes/bookingRoutes"));
app.use("/api/payments", require("./routes/paymentRoutes"));
app.use("/api/combos", require("./routes/comboRoutes"));
app.use("/api/vouchers", require("./routes/voucherRoutes"));
app.use("/api/admin", require("./routes/statsRoutes"));

app.use(notFound);
app.use(errorHandler);

const server = http.createServer(app);
require("./realtime").initRealtime(server, { origin: process.env.CLIENT_URL || true });

startExpirySweeper(30 * 1000);

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`[Server] Server đang chạy trên cổng ${PORT}`);
});
