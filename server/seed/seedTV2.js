/**
 * Dữ liệu mẫu TV2: 19 phim hay nhất 2026 (đủ thể loại, poster trong client/public/poster), 5 rạp, vài đánh giá.
 * - Chạy riêng:   node seed/tv2Seed.js            (thêm/cập nhật, KHÔNG xóa dữ liệu của người khác)
 * - Gộp vào seed chung của nhóm trưởng:  const { seedTV2 } = require("./tv2Seed"); await seedTV2();
 * Chạy lại nhiều lần vẫn an toàn (upsert theo title / name).
 */
const mongoose = require("mongoose");
const Movie = require("../models/Movie");
const Cinema = require("../models/Cinema");
const Review = require("../models/Review");

const trailerSearch = (title) =>
  `https://www.youtube.com/results?search_query=${encodeURIComponent(`${title} official trailer`)}`;

const RAW_MOVIES = [
  // ===== ĐANG CHIẾU: những phim hay nhất 2026 (đủ thể loại) =====
  { title: "Project Hail Mary", country: "Mỹ", language: "Phụ đề", posterFile: "project-hail-mary.webp",trailerUrl: "https://youtu.be/m08TxIsFTRI?si=HMOTDN6SN-8PZkui"  , genre: ["Khoa học viễn tưởng", "Phiêu lưu", "Chính kịch"], duration: 156, ageRating: "T13", status: "now_showing", releaseDate: "2026-03-20", director: "Phil Lord, Christopher Miller", actors: ["Ryan Gosling", "Sandra Hüller", "James Ortiz", "Lionel Boyce"], description: "Ryland Grace, một thầy giáo từng là nhà sinh học phân tử, tỉnh dậy một mình trên con tàu vũ trụ cách Trái Đất nhiều năm ánh sáng, không còn nhớ vì sao mình ở đó. Khi ký ức dần trở lại, anh nhận ra mình đang thực hiện sứ mệnh cuối cùng để ngăn chất “astrophage” làm mặt trời lụi tàn. Giữa hành trình đơn độc, anh gặp một sinh vật ngoài hành tinh cùng mang sứ mệnh giống mình và hình thành tình bạn bất ngờ. Chuyển thể từ tiểu thuyết của Andy Weir." },
  { title: "The Odyssey", country: "Mỹ", language: "Phụ đề", posterFile: "the-odyssey.webp", trailerUrl:"https://youtu.be/f_bKjZeJBBI?si=SYJouu9ZuhhS3bT8", genre: ["Sử thi", "Phiêu lưu", "Hành động"], duration: 170, ageRating: "T16", status: "now_showing", releaseDate: "2026-07-17", director: "Christopher Nolan", actors: ["Matt Damon", "Tom Holland", "Anne Hathaway", "Zendaya", "Robert Pattinson"], description: "Christopher Nolan kể lại thiên sử thi của Homer: hành trình mười năm trở về quê nhà Ithaca của Odysseus sau cuộc chiến thành Troy, đối mặt với quái vật, thần linh và cái giá của chiến tranh. Phim quay bằng kỹ xảo thực tế quy mô lớn, nhạc nền của Ludwig Göransson." },
  { title: "Toy Story 5", country: "Mỹ", language: "Phụ đề", posterFile: "toy-story-5.webp",trailerUrl:"https://youtu.be/c51ND9Hdbw0?si=e8dzEI7LhbF4uL0K", genre: ["Hoạt hình", "Gia đình", "Hài"], duration: 100, ageRating: "P", status: "now_showing", releaseDate: "2026-06-19", director: "Andrew Stanton", actors: ["Tom Hanks", "Tim Allen", "Joan Cusack", "Greta Lee"], description: "Jessie giờ là người đứng đầu nhóm đồ chơi của Bonnie. Mọi chuyện đảo lộn khi Lilypad, chiếc máy tính bảng hình chú ếch xuất hiện và thu hút hoàn toàn cô bé. Các món đồ chơi truyền thống phải tìm cách chứng minh giá trị của mình trong thế giới của màn hình và công nghệ." },
  { title: "Hoppers", country: "Mỹ", language: "Phụ đề", posterFile: "hoppers.webp",trailerUrl:"https://youtu.be/PypDSyIRRSs?si=locxb7q9gQGrRjnv", genre: ["Hoạt hình", "Phiêu lưu", "Hài"], duration: 105, ageRating: "P", status: "now_showing", releaseDate: "2026-03-06", director: "Daniel Chong", actors: ["Piper Curda", "Bobby Moynihan", "Jon Hamm", "Kathy Najimy", "Dave Franco"], description: "Phim gốc của Pixar về một công nghệ cho phép con người “nhập” vào cơ thể động vật để thâm nhập thế giới thiên nhiên. Hài hước, bất ngờ và đầy cảm xúc, phim mang thông điệp về bảo vệ môi trường và dám đứng lên vì điều mình tin tưởng." },
  { title: "Obsession", country: "Mỹ", language: "Phụ đề", posterFile: "obsession.webp",trailerUrl:"https://youtu.be/gMC8kkwbIQQ?si=YrZ4u77OALELcyaX", genre: ["Kinh dị", "Tâm lý"], duration: 108, ageRating: "T18", status: "now_showing", releaseDate: "2026-05-15", director: "Curry Barker", actors: ["Michael Johnston", "Inde Navarrette", "Cooper Tomlinson", "Megan Lawless", "Andy Richter"], description: "Bear thầm thương đồng nghiệp Nikki nhưng không đủ dũng khí nói ra, nên anh dùng “One Wish Willow”, món quà lưu niệm hứa hẹn biến điều ước thành sự thật, để ước Nikki yêu mình hơn bất kỳ ai. Điều ước thành hiện thực, nhưng tình yêu của Nikki nhanh chóng trở nên đáng sợ. Hiện tượng phòng vé của kinh dị độc lập năm 2026." },
  { title: "Disclosure Day", country: "Mỹ", language: "Phụ đề", posterFile: "disclosure-day.webp",trailerUrl:"https://youtu.be/SCYT8vb2siQ?si=g5G8frxarx2WnPpV", genre: ["Khoa học viễn tưởng", "Giật gân", "Bí ẩn"], duration: 125, ageRating: "T13", status: "now_showing", releaseDate: "2026-06-12", director: "Steven Spielberg", actors: ["Emily Blunt", "Josh O'Connor", "Colin Firth", "Eve Hewson", "Colman Domingo"], description: "Khi lượng thông tin khổng lồ về người ngoài hành tinh bị che giấu bấy lâu sắp bị công bố, Margaret Fairchild (Emily Blunt), người từng gặp sự cố trong buổi truyền hình trực tiếp, bị cuốn vào cuộc truy đuổi thay đổi cuộc đời. Spielberg trở lại với đề tài những gì ở ngoài kia." },
  { title: "The Drama", country: "Mỹ", language: "Phụ đề", posterFile: "the-drama.webp",trailerUrl:"https://youtu.be/6zmKcUa4Xxk?si=wMxzGY9be1yKLA4M", genre: ["Tình cảm", "Hài", "Chính kịch"], duration: 106, ageRating: "T16", status: "now_showing", releaseDate: "2026-04-03", director: "Kristoffer Borgli", actors: ["Zendaya", "Robert Pattinson", "Alana Haim", "Mamoudou Athie", "Hailey Benton Gates"], description: "Emma và Charlie chỉ còn vài ngày nữa là cưới. Trong một bữa tối cùng bạn bè, trò chơi “kể điều điên rồ nhất bạn từng làm” khiến Emma tiết lộ một bí mật làm Charlie hoang mang, đẩy cả hai vào chuỗi tình huống ngượng ngùng, hài hước và khó xử." },
  { title: "Spider-Man: Brand New Day", country: "Mỹ", language: "Phụ đề", posterFile: "spider-man-brand-new-day.webp",trailerUrl:"https://youtu.be/62bIsvRcPv0?si=_kw9zBg2qSaGKTKS", genre: ["Siêu anh hùng", "Hành động", "Phiêu lưu"], duration: 130, ageRating: "T13", status: "now_showing", releaseDate: "2026-07-31", director: "Destin Daniel Cretton", actors: ["Tom Holland", "Zendaya", "Jacob Batalon", "Jon Bernthal"], description: "Peter Parker chiến đấu chống tội phạm toàn thời gian trong một thế giới không còn ai nhớ đến anh. Nhìn bạn bè cũ bước tiếp cuộc sống, Peter thay đổi theo cách chính anh cũng không kiểm soát nổi, đúng lúc một mối đe dọa mới nguy hiểm xuất hiện ở thành phố." },
  { title: "Send Help", country: "Mỹ", language: "Phụ đề", posterFile: "send-help.webp",trailerUrl:"https://youtu.be/R4wiXj9NmEE?si=Vr9xashFXz3CgbBT", genre: ["Kinh dị", "Hài", "Sinh tồn"], duration: 113, ageRating: "T18", status: "now_showing", releaseDate: "2026-01-30", director: "Sam Raimi", actors: ["Rachel McAdams", "Dylan O'Brien", "Edyll Ismail", "Xavier Samuel", "Dennis Haysbert"], description: "Một cô trợ lý bị ông sếp độc đoán chèn ép bấy lâu cùng ông sống sót sau vụ rơi máy bay và mắc kẹt trên hoang đảo. Khi vai vế bị đảo ngược, trò chơi quyền lực trở thành cuộc chiến sinh tồn vừa hài hước vừa rợn người. Phim gốc đầu tiên của Sam Raimi kể từ Drag Me to Hell." },
  { title: "Wuthering Heights", country: "Mỹ, Anh", language: "Phụ đề", posterFile: "wuthering-heights.webp",trailerUrl:"https://youtu.be/3fLCdIYShEQ?si=ih7KU4RGD84B5Xkx", genre: ["Tình cảm", "Chính kịch"], duration: 136, ageRating: "T18", status: "now_showing", releaseDate: "2026-02-13", director: "Emerald Fennell", actors: ["Margot Robbie", "Jacob Elordi"], description: "Phiên bản điện ảnh đầy phong cách của tiểu thuyết kinh điển Wuthering Heights (Đồi gió hú) của Emily Brontë: mối tình dữ dội, ám ảnh và đầy tổn thương giữa Catherine và Heathcliff trên những cánh đồng hoang xứ Yorkshire." },
  { title: "The Furious", country: "Quốc tế", language: "Phụ đề", posterFile: "the-furious.webp",trailerUrl:"https://youtu.be/Avky8dVaqAI?si=KczmUkMkEoKOyGKr", genre: ["Hành động", "Võ thuật"], duration: 107, ageRating: "T18", status: "now_showing", releaseDate: "2026-08-14", director: "Kenji Tanigaki", actors: ["Xie Miao", "Joe Taslim"], description: "Sau khi con gái bị bọn buôn người bắt cóc, Wang, người đàn ông câm nhưng là cao thủ chiến đấu, bắt đầu hành trình đẫm máu để cứu con. Anh kết hợp với Navin, cảnh sát có vợ mất tích khi điều tra chính băng nhóm đó, tạo nên chuỗi màn đấu võ dồn dập được xem là xuất sắc nhất năm." },
  { title: "Thỏ Ơi!!", country: "Việt Nam", language: "Tiếng Việt", posterFile: "tho-oi.webp",trailerUrl:"https://youtu.be/0H368WGBb_I?si=9ofBOiE1XW8Xn-7I", genre: ["Tâm lý", "Chính kịch", "Giật gân"], duration: 127, ageRating: "T18", status: "now_showing", releaseDate: "2026-02-17", director: "Trấn Thành", actors: ["Trấn Thành", "LyLy", "Pháo", "Văn Mai Hương", "Quốc Anh", "Vĩnh Đam"], description: "Phim Tết 2026 của Trấn Thành, rẽ hướng sang thể loại tâm lý – bí ẩn với gam màu u ám, xoay quanh ba cặp đôi và những mối quan hệ nhiều ẩn số. Bộ phim cán mốc hơn 440 tỷ đồng và là phim Việt có doanh thu cao nhất mùa Tết 2026." },
  { title: "Paper Tiger", country: "Mỹ", language: "Phụ đề", posterFile: "paper-tiger.webp",trailerUrl:"https://youtu.be/MLwTyQOhBkw?si=StcgnnAkT3kiBsxz", genre: ["Tội phạm", "Chính kịch", "Giật gân"], duration: 135, ageRating: "T16", status: "now_showing", releaseDate: "2026-11-13", director: "James Gray", actors: ["Adam Driver", "Miles Teller", "Scarlett Johansson", "Lily-Rose Depp", "Willem Dafoe"], description: "Gary, cựu cảnh sát lọc lõi, kéo người em trai thợ thuyền Irwin vào một thương vụ không mấy trong sạch. Mọi thứ đi chệch hướng vì một chuỗi vận rủi, đẩy cả hai vào hiểm nguy trong khi vợ Irwin giấu cả nhà một biến cố sức khỏe. Phim tội phạm mang màu sắc bi kịch Hy Lạp." },
  { title: "The Further Mis-Adventures of Cliff Booth", country: "Mỹ", language: "Phụ đề", posterFile: "further-mis-adventures-of-cliff-booth.webp",trailerUrl:"https://youtu.be/RjEZaUBbUvU?si=6Du8awFB0aOi91kV", genre: ["Tội phạm", "Hài", "Chính kịch"], duration: 130, ageRating: "T18", status: "now_showing", releaseDate: "2026-11-25", director: "David Fincher", actors: ["Brad Pitt", "Scott Caan", "Elizabeth Debicki"], description: "Phần tiếp nối nhân vật Cliff Booth trong Once Upon a Time in Hollywood, kịch bản của Quentin Tarantino và do David Fincher đạo diễn. Cựu diễn viên đóng thế kiêm thợ bar, người chiếu phim, tay đua demolition derby tiếp tục lang thang trong bầu không khí noir đầy châm biếm của Los Angeles." },
  { title: "The Hunger Games: Sunrise on the Reaping", country: "Mỹ", language: "Phụ đề", posterFile: "hunger-games-sunrise-on-the-reaping.webp",trailerUrl:"https://youtu.be/CINFIAohu4U?si=icd4Q5e8Mv9NnWM-", genre: ["Hành động", "Phiêu lưu", "Khoa học viễn tưởng"], duration: 140, ageRating: "T13", status: "now_showing", releaseDate: "2026-11-20", director: "Francis Lawrence", actors: ["Joseph Zada", "Whitney Peak", "Mckenna Grace"], description: "Phần tiền truyện của loạt Hunger Games, kể về cuộc thi sinh tử lần thứ 50, nơi chàng trai Haymitch Abernathy bị buộc phải bước vào đấu trường và những lựa chọn định hình nên con người anh." },

  // ===== SẮP CHIẾU: tháng 12/2026 =====
  { title: "Avengers: Doomsday", country: "Mỹ", language: "Phụ đề", posterFile: "avengers-doomsday.webp",trailerUrl:"https://youtu.be/irVNGjRFZGk?si=0i5fpJ7yBYwC81vL", genre: ["Siêu anh hùng", "Hành động", "Khoa học viễn tưởng"], duration: 150, ageRating: "T13", status: "upcoming", releaseDate: "2026-12-18", director: "Anthony Russo, Joe Russo", actors: ["Robert Downey Jr.", "Pedro Pascal"], description: "Các anh em nhà Russo trở lại với siêu phẩm Avengers mới của Marvel, quy tụ những siêu anh hùng đối đầu với mối đe dọa lớn nhất vũ trụ điện ảnh Marvel." },
  { title: "Dune: Part Three", country: "Mỹ", language: "Phụ đề", posterFile: "dune-part-three.webp",trailerUrl:"https://youtu.be/mWjLTxrXsxk?si=pBczXSsPXN79heU0", genre: ["Khoa học viễn tưởng", "Phiêu lưu", "Chính kịch"], duration: 155, ageRating: "T13", status: "upcoming", releaseDate: "2026-12-18", director: "Denis Villeneuve", actors: ["Timothée Chalamet", "Zendaya"], description: "Phần kết của bộ ba Dune, tiếp tục hành trình của Paul Atreides sau khi lên nắm quyền trên Arrakis, trong khi Chani bị cuốn vào những biến cố có thể thay đổi tương lai của dòng họ Atreides." },
  { title: "Jumanji: Open World", country: "Mỹ", language: "Phụ đề", posterFile: "jumanji-open-world.webp",trailerUrl:"https://youtu.be/zhApeaHMvfs?si=WNOzwW8zVKNg6aws", genre: ["Phiêu lưu", "Hài", "Giả tưởng"], duration: 115, ageRating: "T13", status: "upcoming", releaseDate: "2026-12-25", director: "Jake Kasdan", actors: ["Dwayne Johnson", "Jack Black", "Karen Gillan", "Danny DeVito"], description: "Nhóm bạn lại bị cuốn vào thế giới trò chơi Jumanji, lần này với một thế giới mở rộng lớn hơn và những thử thách bất ngờ. Phim chiếu dịp Giáng sinh." },
  { title: "Violent Night 2", country: "Mỹ", language: "Phụ đề", posterFile: "violent-night-2.webp",trailerUrl:"https://youtu.be/FmM2giDwLAE?si=q9VePTIHIH412dmS", genre: ["Hành động", "Hài"], duration: 105, ageRating: "T18", status: "upcoming", releaseDate: "2026-12-04", director: "Tommy Wirkola", actors: ["David Harbour", "Kristen Bell", "Jared Harris"], description: "Phần tiếp theo của phim hành động – hài Giáng sinh đẫm máu, nơi ông già Noel (David Harbour) lại phải xắn tay áo chiến đấu để bảo vệ mùa lễ hội." },
];

// Các phim mẫu cũ (trước khi cập nhật phim 2026) — xóa để không lẫn với danh sách mới.
const OLD_DEMO_TITLES = [
  "Deadpool & Wolverine", "Gladiator II", "Godzilla x Kong: The New Empire", "Inside Out 2",
  "Kung Fu Panda 4", "Mai", "Mufasa: The Lion King", "Oppenheimer",
  "Transformers: Rise of the Beasts", "Wonka",
];

const LEGACY_POSTERS = {
  "Nhà Bà Nữ": "/poster/nha-ba-nu.webp",
  "Đào, Phở và Piano": "/poster/dao-pho-piano.webp",
};

const MOVIES = RAW_MOVIES.map(({ releaseDate, posterFile, ...m }) => ({
  ...m,
  posterUrl: `/poster/${posterFile}`,
  trailerUrl: m.trailerUrl || trailerSearch(m.title),
  releaseDate: new Date(`${releaseDate}T00:00:00+07:00`),
}));

const CINEMAS = [
  { name: "Movie Booking Cầu Giấy", address: "Tầng 5, TTTM Cầu Giấy Center, 99 Cầu Giấy", city: "Hà Nội", phone: "0241234501", latitude: 21.0334, longitude: 105.7983, status: "active" },
  { name: "Movie Booking Long Biên", address: "Tầng 4, TTTM Long Biên Plaza, 27 Nguyễn Văn Cừ", city: "Hà Nội", phone: "0241234502", latitude: 21.0455, longitude: 105.8648, status: "active" },
  { name: "Movie Booking Quận 1", address: "Tầng 7, TTTM Nguyễn Huệ Square, 45 Nguyễn Huệ", city: "TP. Hồ Chí Minh", phone: "0281234503", latitude: 10.7743, longitude: 106.704, status: "active" },
  { name: "Movie Booking Thủ Đức", address: "Tầng 3, TTTM Thủ Đức Mall, 120 Võ Văn Ngân", city: "TP. Hồ Chí Minh", phone: "0281234504", latitude: 10.8506, longitude: 106.7657, status: "active" },
  { name: "Movie Booking Hải Châu", address: "Tầng 3, TTTM Hải Châu Plaza, 255 Hùng Vương", city: "Đà Nẵng", phone: "0236123450", latitude: 16.0678, longitude: 108.2166, status: "active" },
];

const SAMPLE_COMMENTS = [
  [5, "Phim hay, diễn viên diễn rất tự nhiên. Mình xem xong vẫn còn nghĩ mãi."],
  [4, "Nội dung cuốn, nhạc phim hay. Đoạn giữa hơi chậm một chút."],
  [3, "Tạm ổn, hợp đi xem cuối tuần cùng bạn bè."],
  [5, "Hình ảnh đẹp, âm thanh tốt, đáng tiền vé."],
  [2, "Kịch bản chưa thật sự thuyết phục, kết phim hơi vội."],
];

async function seedTV2() {
  // Xóa phim mẫu cũ (và đánh giá của chúng) để danh sách chỉ còn phim 2026
  const oldMovies = await Movie.find({ title: { $in: OLD_DEMO_TITLES } }).select("_id").lean();
  if (oldMovies.length) {
    await Review.deleteMany({ movieId: { $in: oldMovies.map((m) => m._id) } });
    await Movie.deleteMany({ _id: { $in: oldMovies.map((m) => m._id) } });
  }
  for (const m of MOVIES) {
    await Movie.updateOne({ title: m.title }, { $set: m }, { upsert: true });
  }
  // 2 phim từ seed cũ (mockSeed) không nằm trong RAW_MOVIES nên posterUrl cũ trong DB không bao giờ
  // được cập nhật -> poster không lên. Đồng bộ lại posterUrl sang file webp trong client/public/poster/.
  for (const [title, posterUrl] of Object.entries(LEGACY_POSTERS)) {
    await Movie.updateMany({ title }, { $set: { posterUrl } });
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
  try {
    require("node:dns").setServers(["8.8.8.8", "1.1.1.1"]);
  } catch {
    // Bỏ qua nếu hệ điều hành không cho phép đổi DNS cục bộ
  }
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



