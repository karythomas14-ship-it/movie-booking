// =====================================================
// [TV3] Dữ liệu mẫu: phòng chiếu, bảng giá, suất chiếu trải đều 7 ngày tới
//
// Chạy riêng:      cd server && npm run seed:tv3
// Hoặc cùng cả nhóm: cd server && npm run seed   (seed/index.js sẽ gọi file này sau seedTV2)
//
// Làm gì:
//   1. Mỗi rạp có 2-3 phòng (Room 01 = 2D, Room 02 = 3D, Room 03 = IMAX cho rạp thứ 1, 3, 5...)
//      Sơ đồ ghế có lối đi, hàng VIP và hàng ghế đôi.
//   2. Nạp lại bảng giá mẫu (giá theo giờ / ngày / loại phòng / loại ghế).
//   3. Tạo suất chiếu cho 7 ngày tới (hôm nay -> hôm nay + 6) của MỌI phòng, xoay vòng các phim.
//   4. Đánh dấu vài ghế "đã đặt" ở một số suất để nhìn sơ đồ ghế cho sinh động.
//
// Cần có rạp + phim của TV2 (seedTV2). Nếu DB chưa có thì tự tạo vài rạp/phim mẫu để vẫn chạy được.
// Chạy lại nhiều lần vẫn an toàn: chỉ làm mới phòng/suất chiếu/bảng giá, không đụng dữ liệu khác.
// =====================================================
const dns = require("node:dns");
const dotenv = require("dotenv");
const mongoose = require("mongoose");

dotenv.config();
try {
  dns.setServers(["8.8.8.8", "1.1.1.1"]);
} catch {
  // Bỏ qua nếu hệ điều hành không cho phép đổi DNS cục bộ
}

const Cinema = require("../models/Cinema");
const Movie = require("../models/Movie");
const Room = require("../models/Room");
const Showtime = require("../models/Showtime");
const PriceRule = require("../models/PriceRule");
const { layoutFromPattern, buildShowtimeSeats } = require("../utils/seatUtils");
const { resolvePrices } = require("../services/pricingService");

const DAYS_AHEAD = 7;
const FIRST_START = 9 * 60; // suất đầu tiên 09:00
const LAST_START = 22 * 60 + 30; // suất cuối bắt đầu muộn nhất 22:30
const GAP_MINUTES = 20; // quảng cáo + dọn phòng giữa 2 suất (server yêu cầu tối thiểu 15)
const VN_OFFSET = "+07:00";

// s = ghế thường | v = ghế VIP | c = ghế đôi (chiếm 2 cột) | . = lối đi
const ROOM_TEMPLATES = [
  {
    name: "Room 01",
    roomType: "2D",
    pattern: [
      "ssssss.ssssss",
      "ssssss.ssssss",
      "ssssss.ssssss",
      "ssssss.ssssss",
      "vvvvvv.vvvvvv",
      "vvvvvv.vvvvvv",
      "ccc.ccc",
    ],
  },
  {
    name: "Room 02",
    roomType: "3D",
    pattern: [
      "sss.ssssssss.sss",
      "sss.ssssssss.sss",
      "sss.ssssssss.sss",
      "sss.ssssssss.sss",
      "sss.ssssssss.sss",
      "vvv.vvvvvvvv.vvv",
      "vvv.vvvvvvvv.vvv",
      "cc.ccc.cc",
    ],
  },
  {
    name: "Room 03",
    roomType: "IMAX",
    pattern: [
      "ssss.ssssssss.ssss",
      "ssss.ssssssss.ssss",
      "ssss.ssssssss.ssss",
      "ssss.ssssssss.ssss",
      "ssss.ssssssss.ssss",
      "vvvv.vvvvvvvv.vvvv",
      "vvvv.vvvvvvvv.vvvv",
      "vvvv.vvvvvvvv.vvvv",
      "ssss.ssssssss.ssss",
      "ssss.ssssssss.ssss",
      "cc.cccc.cc",
    ],
  },
];

// Bảng giá mẫu (số priority lớn hơn thắng; 0 = vip/couple tự tính theo hệ số)
const PRICE_RULES = [
  { name: "Giá chuẩn", standardPrice: 80000, priority: 0 },
  { name: "Suất sớm T2-T5 (trước 12:00)", daysOfWeek: [1, 2, 3, 4], timeFrom: "00:00", timeTo: "12:00", standardPrice: 60000, priority: 20 },
  { name: "Suất tối T2-T5 (từ 18:00)", daysOfWeek: [1, 2, 3, 4], timeFrom: "18:00", timeTo: "24:00", standardPrice: 90000, priority: 10 },
  { name: "Cuối tuần T6-CN", daysOfWeek: [5, 6, 0], standardPrice: 100000, priority: 15 },
  { name: "Cuối tuần - suất sáng", daysOfWeek: [5, 6, 0], timeFrom: "00:00", timeTo: "12:00", standardPrice: 85000, priority: 25 },
  { name: "Phòng 3D", roomType: "3D", standardPrice: 95000, priority: 12 },
  { name: "Phòng IMAX", roomType: "IMAX", standardPrice: 130000, vipPrice: 160000, couplePrice: 300000, priority: 30 },
];

const FALLBACK_CINEMAS = [
  { name: "CGV Vincom (mẫu)", address: "191 Bà Triệu", city: "Hà Nội", phone: "0241234567", latitude: 21.0115, longitude: 105.8497, status: "active" },
  { name: "Galaxy Nguyễn Du (mẫu)", address: "116 Nguyễn Du, Quận 1", city: "TP. Hồ Chí Minh", phone: "0281234567", latitude: 10.774, longitude: 106.693, status: "active" },
];

const FALLBACK_MOVIES = [
  { title: "Mai", duration: 131, genre: ["Drama", "Romance"], director: "Tran Thanh", ageRating: "T18", description: "Câu chuyện về Mai, người phụ nữ ngoài 30 tuổi với quá khứ nhiều biến cố.", posterUrl: "https://placehold.co/300x450/111/e50914?text=Mai" },
  { title: "Đào, Phở và Piano", duration: 100, genre: ["War", "History"], director: "Phi Tien Son", ageRating: "P", description: "Hà Nội những ngày cuối năm 1946, câu chuyện về lòng yêu nước và tình yêu.", posterUrl: "/poster/dao-pho-piano.webp" },
  { title: "Nhà Bà Nữ", duration: 102, genre: ["Comedy", "Family"], director: "Tran Thanh", ageRating: "T16", description: "Phim hài gia đình về những xung đột và sự gắn kết giữa các thế hệ.", posterUrl: "/poster/nha-ba-nu.webp" },
];

// Bộ sinh số ngẫu nhiên cố định (để mỗi lần seed ra cùng một kết quả)
const makeRandom = (seed) => {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
};

const pad = (n) => String(n).padStart(2, "0");

// "YYYY-MM-DD" của ngày (hôm nay + offset) theo giờ Việt Nam
const vnDateKey = (offsetDays) =>
  new Date(Date.now() + 7 * 3600 * 1000 + offsetDays * 86400 * 1000).toISOString().slice(0, 10);

(async () => {
  await mongoose.connect(process.env.MONGO_URI);

  // ---------- Rạp + phim (của TV2) ----------
  let cinemas = await Cinema.find().sort({ createdAt: 1, name: 1 });
  if (cinemas.length === 0) {
    console.warn("⚠ Chưa có rạp nào (seedTV2 chưa chạy) - tạo rạp mẫu tạm.");
    cinemas = await Cinema.insertMany(FALLBACK_CINEMAS);
  }

  let movies = await Movie.find({ status: "now_showing" }).sort({ createdAt: 1, title: 1 });
  if (movies.length === 0) movies = await Movie.find({ status: { $ne: "ended" } }).sort({ createdAt: 1 });
  if (movies.length === 0) {
    console.warn("⚠ Chưa có phim nào (seedTV2 chưa chạy) - tạo phim mẫu tạm.");
    movies = await Movie.insertMany(
      FALLBACK_MOVIES.map((m) => ({ ...m, status: "now_showing", releaseDate: new Date() }))
    );
  }

  // ---------- Bảng giá ----------
  await PriceRule.deleteMany({});
  const rules = await PriceRule.insertMany(PRICE_RULES);
  const ruleDocs = rules.map((r) => r.toObject());

  // ---------- Phòng chiếu ----------
  const rooms = [];
  for (const [ci, cinema] of cinemas.entries()) {
    const templates = ci % 2 === 0 ? ROOM_TEMPLATES : ROOM_TEMPLATES.slice(0, 2); // 3 phòng / 2 phòng xen kẽ
    for (const tpl of templates) {
      const seats = layoutFromPattern(tpl.pattern);
      let room = await Room.findOne({ cinemaId: cinema._id, name: tpl.name });
      if (room) {
        room.roomType = tpl.roomType;
        room.seats = seats;
        room.status = "active";
      } else {
        room = new Room({ cinemaId: cinema._id, name: tpl.name, roomType: tpl.roomType, seats });
      }
      await room.save();
      rooms.push(room);
    }
  }

  // ---------- Suất chiếu: làm mới cho các phòng trên ----------
  await Showtime.deleteMany({ roomId: { $in: rooms.map((r) => r._id) } });

  const random = makeRandom(2026);
  const docs = [];
  const now = Date.now();

  for (let day = 0; day < DAYS_AHEAD; day += 1) {
    const dateKey = vnDateKey(day);

    rooms.forEach((room, roomIndex) => {
      let minutes = FIRST_START;
      let movieCursor = roomIndex + day;

      while (minutes <= LAST_START) {
        const movie = movies[movieCursor % movies.length];
        movieCursor += 1;

        const start = new Date(`${dateKey}T${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}:00${VN_OFFSET}`);
        const end = new Date(start.getTime() + movie.duration * 60000);

        // Suất tiếp theo: sau khi phim kết thúc + khoảng nghỉ, làm tròn lên bội số của 5 phút
        const next = minutes + movie.duration + GAP_MINUTES;
        minutes = Math.ceil(next / 5) * 5;

        if (start.getTime() <= now) continue; // bỏ suất đã qua (của hôm nay)

        const prices = resolvePrices(ruleDocs, {
          cinemaId: room.cinemaId,
          roomType: room.roomType,
          startTime: start,
        });

        const seats = buildShowtimeSeats(room.seats, prices.standard, prices.vip, prices.couple);

        // Cứ 3 suất thì 1 suất có ~15% ghế đã được đặt (demo)
        if (docs.length % 3 === 0) {
          seats.forEach((seat) => {
            if (random() < 0.15) seat.status = "booked";
          });
        }

        docs.push({
          movieId: movie._id,
          cinemaId: room.cinemaId,
          roomId: room._id,
          startTime: start,
          endTime: end,
          price: prices.standard,
          seats,
        });
      }
    });
  }

  await Showtime.insertMany(docs);

  console.log(
    `[TV3] Xong: ${cinemas.length} rạp, ${rooms.length} phòng, ${rules.length} dòng bảng giá, ${docs.length} suất chiếu (${DAYS_AHEAD} ngày tới).`
  );
  await mongoose.disconnect();
})().catch(async (err) => {
  console.error("[TV3] Seed lỗi:", err.message);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});