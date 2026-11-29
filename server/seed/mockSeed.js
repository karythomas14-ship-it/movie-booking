// [DỮ LIỆU MẪU] Chạy:  cd server && node seed/mockSeed.js
// Tạo 1 rạp, 3 phim, 2 phòng (có ghế VIP) và các suất chiếu 3 ngày tới.
// Chạy lại nhiều lần vẫn an toàn: chỉ làm mới dữ liệu mẫu, không xóa dữ liệu khác.
const dotenv = require("dotenv");
const mongoose = require("mongoose");

dotenv.config();

const Cinema = require("../models/Cinema");
const Movie = require("../models/Movie");
const Room = require("../models/Room");
const Showtime = require("../models/Showtime");
const { generateSeats, buildShowtimeSeats } = require("../utils/seatUtils");

const MOVIES = [
  {
    title: "Mai", duration: 131, genre: ["Drama", "Romance"], director: "Tran Thanh", ageRating: "T18",
    description: "Câu chuyện về Mai, người phụ nữ ngoài 30 tuổi với quá khứ nhiều biến cố, và cuộc gặp gỡ định mệnh thay đổi cuộc đời cô.",
    posterUrl: "https://placehold.co/300x450/111/e50914?text=Mai",
    releaseDate: new Date("2026-10-20"),
  },
  {
    title: "Đào, Phở và Piano", duration: 100, genre: ["War", "History"], director: "Phi Tien Son", ageRating: "P",
    description: "Hà Nội những ngày cuối năm 1946, câu chuyện về lòng yêu nước và tình yêu của một chàng trai trẻ.",
    posterUrl: "/poster/dao-pho-piano.webp",
    releaseDate: new Date("2026-10-25"),
  },
  {
    title: "Nhà Bà Nữ", duration: 102, genre: ["Comedy", "Family"], director: "Tran Thanh", ageRating: "T16",
    description: "Bộ phim hài gia đình về những xung đột và sự gắn kết giữa các thế hệ trong một ngôi nhà ở Sài Gòn.",
    posterUrl: "/poster/nha-ba-nu.webp",
    releaseDate: new Date("2026-11-01"),
  },
];

const ROOMS = [
  { name: "Room 01", roomType: "2D", rows: 8, seatsPerRow: 10, vipRows: ["E", "F"] },
  { name: "Room 02", roomType: "IMAX", rows: 6, seatsPerRow: 8, vipRows: ["D"] },
];

const START_HOURS = [[10, 0], [13, 30], [17, 0], [20, 30]];

(async () => {
  await mongoose.connect(process.env.MONGO_URI);

  const cinema =
    (await Cinema.findOne({ name: "CGV Vincom (mẫu)" })) ||
    (await Cinema.create({ name: "CGV Vincom (mẫu)", address: "191 Bà Triệu", city: "Hà Nội", phone: "0241234567" }));

  const movies = [];
  for (const m of MOVIES) {
    let movie = await Movie.findOne({ title: m.title });
    if (!movie) movie = await Movie.create({ ...m, status: "now_showing" });
    else if (movie.posterUrl !== m.posterUrl) { movie.posterUrl = m.posterUrl; await movie.save(); } // đồng bộ poster
    movies.push(movie);
  }

  const rooms = [];
  for (const r of ROOMS) {
    let room = await Room.findOne({ cinemaId: cinema._id, name: r.name });
    if (!room) {
      room = await Room.create({
        cinemaId: cinema._id,
        name: r.name,
        roomType: r.roomType,
        seats: generateSeats(r),
      });
    }
    rooms.push(room);
  }

  // Làm mới suất chiếu của các phòng mẫu
  await Showtime.deleteMany({ roomId: { $in: rooms.map((r) => r._id) } });

  let count = 0;
  for (let day = 0; day < 3; day += 1) {
    rooms.forEach((room, ri) => {
      START_HOURS.forEach(([h, min], si) => {
        const movie = movies[(ri + si + day) % movies.length];
        const start = new Date();
        start.setDate(start.getDate() + day);
        start.setHours(h, min, 0, 0);
        if (start.getTime() < Date.now()) return; // bỏ suất đã qua

        room._pending = room._pending || [];
        room._pending.push({
          movieId: movie._id,
          cinemaId: cinema._id,
          roomId: room._id,
          startTime: start,
          endTime: new Date(start.getTime() + movie.duration * 60000),
          price: 80000,
          seats: buildShowtimeSeats(room.seats, 80000),
        });
      });
    });
  }

  const docs = rooms.flatMap((r) => r._pending || []);

  // Demo: một vài ghế đã đặt / đang giữ ở suất đầu tiên
  if (docs[0]) {
    docs[0].seats[2].status = "booked";
    docs[0].seats[3].status = "booked";
    docs[0].seats[12].status = "booked";
    docs[0].seats[13].status = "held";
    docs[0].seats[13].holdExpiresAt = new Date(Date.now() + 10 * 60000);
  }

  for (const d of docs) {
    await Showtime.create(d);
    count += 1;
  }

  console.log(`Xong: 1 rạp, ${movies.length} phim, ${rooms.length} phòng, ${count} suất chiếu.`);
  await mongoose.disconnect();
})().catch((err) => {
  console.error("Seed lỗi:", err.message);
  process.exit(1);
});