/**
 * Dữ liệu mẫu TV2: 10 phim có poster trong client/public/poster, 5 rạp, vài đánh giá.
 * - Chạy riêng:   node seed/tv2Seed.js            (thêm/cập nhật, KHÔNG xóa dữ liệu của người khác)
 * - Gộp vào seed chung của nhóm trưởng:  const { seedTV2 } = require("./tv2Seed"); await seedTV2();
 * Chạy lại nhiều lần vẫn an toàn (upsert theo title / name).
 */
const mongoose = require("mongoose");
const Movie = require("../models/Movie");
const Cinema = require("../models/Cinema");
const Review = require("../models/Review");

const DAY = 24 * 60 * 60 * 1000;
const daysFromNow = (n) => new Date(Date.now() + n * DAY);
const trailerSearch = (title) =>
  `https://www.youtube.com/results?search_query=${encodeURIComponent(`${title} official trailer`)}`;

const RAW_MOVIES = [
  { title: "Deadpool & Wolverine", posterFile: "deadpool.webp", genre: ["Hành động", "Hài", "Khoa học viễn tưởng"], duration: 127, ageRating: "T18", status: "now_showing", offset: -12, director: "Shawn Levy", actors: ["Ryan Reynolds", "Hugh Jackman", "Emma Corrin"], description: "Deadpool hợp tác với Wolverine trong một chuyến phiêu lưu xuyên đa vũ trụ." },
  { title: "Gladiator II", posterFile: "gladiator.webp", genre: ["Hành động", "Chính kịch", "Phiêu lưu"], duration: 148, ageRating: "T18", status: "now_showing", offset: -20, director: "Ridley Scott", actors: ["Paul Mescal", "Pedro Pascal", "Denzel Washington"], description: "Lucius trở lại đấu trường Colosseum để chiến đấu vì tương lai của Rome." },
  { title: "Godzilla x Kong: The New Empire", posterFile: "godzilla.webp", genre: ["Hành động", "Khoa học viễn tưởng", "Phiêu lưu"], duration: 115, ageRating: "T13", status: "now_showing", offset: -8, director: "Adam Wingard", actors: ["Rebecca Hall", "Brian Tyree Henry", "Dan Stevens"], description: "Godzilla và Kong hợp sức đối mặt với mối đe dọa khổng lồ ẩn sâu trong lòng Trái Đất." },
  { title: "Inside Out 2", posterFile: "insideout.webp", genre: ["Hoạt hình", "Gia đình", "Phiêu lưu"], duration: 96, ageRating: "P", status: "now_showing", offset: -15, director: "Kelsey Mann", actors: ["Amy Poehler", "Maya Hawke", "Kensington Tallman"], description: "Riley bước vào tuổi mới lớn và chào đón những cảm xúc mới trong tâm trí mình." },
  { title: "Kung Fu Panda 4", posterFile: "kungfu.webp", genre: ["Hoạt hình", "Hài", "Phiêu lưu"], duration: 94, ageRating: "P", status: "now_showing", offset: -30, director: "Mike Mitchell", actors: ["Jack Black", "Awkwafina", "Viola Davis"], description: "Po tìm người kế nhiệm và đối đầu với phù thủy biến hình Chameleon." },
  { title: "Mai", posterFile: "mai.webp", genre: ["Tâm lý", "Tình cảm"], duration: 131, ageRating: "T18", status: "now_showing", offset: -5, director: "Trấn Thành", actors: ["Phương Anh Đào", "Tuấn Trần"], description: "Mai, một người phụ nữ làm nghề massage, gặp gỡ Dương và tìm cách làm lại cuộc đời." },
  { title: "Mufasa: The Lion King", posterFile: "mufasa.webp", genre: ["Phiêu lưu", "Gia đình", "Chính kịch"], duration: 118, ageRating: "P", status: "now_showing", offset: -25, director: "Barry Jenkins", actors: ["Aaron Pierre", "Kelvin Harrison Jr.", "Tiffany Boone"], description: "Rafiki kể lại hành trình từ chú sư tử mồ côi đến vị vua Mufasa." },
  { title: "Oppenheimer", posterFile: "oppenheimer.webp", genre: ["Chính kịch", "Lịch sử", "Tiểu sử"], duration: 180, ageRating: "T16", status: "now_showing", offset: -18, director: "Christopher Nolan", actors: ["Cillian Murphy", "Emily Blunt", "Robert Downey Jr."], description: "Câu chuyện về nhà vật lý J. Robert Oppenheimer và quá trình phát triển bom nguyên tử." },
  { title: "Transformers: Rise of the Beasts", posterFile: "transformer.webp", genre: ["Hành động", "Khoa học viễn tưởng", "Phiêu lưu"], duration: 127, ageRating: "T13", status: "upcoming", offset: 10, director: "Steven Caple Jr.", actors: ["Anthony Ramos", "Dominique Fishback", "Peter Cullen"], description: "Autobot hợp sức cùng Maximal để ngăn chặn mối đe dọa có thể hủy diệt Trái Đất." },
  { title: "Wonka", posterFile: "wonkar.webp", genre: ["Gia đình", "Hài", "Phiêu lưu"], duration: 116, ageRating: "P", status: "ended", offset: -120, director: "Paul King", actors: ["Timothée Chalamet", "Calah Lane", "Olivia Colman"], description: "Chàng thợ làm sô-cô-la Willy Wonka trẻ tuổi tìm cách mở cửa hàng của riêng mình." },
];

const MOVIES = RAW_MOVIES.map(({ offset, posterFile, ...m }) => ({
  ...m,
  posterUrl: `/poster/${posterFile}`,
  trailerUrl: trailerSearch(m.title),
  releaseDate: daysFromNow(offset),
}));

const CINEMAS = [
  { name: "Movie Booking Cầu Giấy", address: "Tầng 5, TTTM Cầu Giấy Center, 99 Cầu Giấy", city: "Hà Nội", phone: "0241234501", status: "active" },
  { name: "Movie Booking Long Biên", address: "Tầng 4, TTTM Long Biên Plaza, 27 Nguyễn Văn Cừ", city: "Hà Nội", phone: "0241234502", status: "active" },
  { name: "Movie Booking Quận 1", address: "Tầng 7, TTTM Nguyễn Huệ Square, 45 Nguyễn Huệ", city: "TP. Hồ Chí Minh", phone: "0281234503", status: "active" },
  { name: "Movie Booking Thủ Đức", address: "Tầng 3, TTTM Thủ Đức Mall, 120 Võ Văn Ngân", city: "TP. Hồ Chí Minh", phone: "0281234504", status: "active" },
  { name: "Movie Booking Hải Châu", address: "Tầng 3, TTTM Hải Châu Plaza, 255 Hùng Vương", city: "Đà Nẵng", phone: "0236123450", status: "active" },
];

const SAMPLE_COMMENTS = [
  [5, "Phim hay, diễn viên diễn rất tự nhiên. Mình xem xong vẫn còn nghĩ mãi."],
  [4, "Nội dung cuốn, nhạc phim hay. Đoạn giữa hơi chậm một chút."],
  [3, "Tạm ổn, hợp đi xem cuối tuần cùng bạn bè."],
  [5, "Hình ảnh đẹp, âm thanh tốt, đáng tiền vé."],
  [2, "Kịch bản chưa thật sự thuyết phục, kết phim hơi vội."],
];

async function seedTV2() {
  for (const m of MOVIES) {
    await Movie.updateOne({ title: m.title }, { $set: m }, { upsert: true });
  }
  for (const c of CINEMAS) {
    await Cinema.updateOne({ name: c.name }, { $set: c }, { upsert: true });
  }

  // Đánh giá mẫu: chỉ tạo nếu đã có user (chạy seed của TV1 trước)
  let reviewCount = 0;
  const User = mongoose.models.User;
  const users = User ? await User.find({ role: "user" }).limit(5).select("_id").lean() : [];
  if (users.length) {
    const showing = await Movie.find({ status: "now_showing" }).select("_id").limit(4).lean();
    for (const movie of showing) {
      for (let i = 0; i < users.length; i++) {
        const [rating, comment] = SAMPLE_COMMENTS[(i + reviewCount) % SAMPLE_COMMENTS.length];
        await Review.updateOne(
          { movieId: movie._id, userId: users[i]._id },
          { $setOnInsert: { movieId: movie._id, userId: users[i]._id, rating, comment, status: "visible" } },
          { upsert: true }
        );
        reviewCount++;
      }
    }
  }

  console.log(`[seed TV2] ${MOVIES.length} phim, ${CINEMAS.length} rạp, ${reviewCount} đánh giá mẫu`);
}

module.exports = { seedTV2 };

if (require.main === module) {
  require("dotenv").config();
  const uri = process.env.MONGO_URI || process.env.MONGODB_URI;
  if (!uri) {
    console.error("Thiếu MONGO_URI (hoặc MONGODB_URI) trong .env");
    process.exit(1);
  }
  mongoose
    .connect(uri)
    .then(seedTV2)
    .then(() => mongoose.disconnect())
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
