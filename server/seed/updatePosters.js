// Đổi posterUrl của 2 phim sang file webp trong client/public/poster/
// Chạy:  cd server && node seed/updatePosters.js
const dotenv = require("dotenv");
const mongoose = require("mongoose");

dotenv.config();

const Movie = require("../models/Movie");

const POSTERS = {
  "Nhà Bà Nữ": "/poster/nha-ba-nu.webp",
  "Đào, Phở và Piano": "/poster/dao-pho-piano.webp",
};

(async () => {
  await mongoose.connect(process.env.MONGO_URI);
  for (const [title, posterUrl] of Object.entries(POSTERS)) {
    const r = await Movie.updateMany({ title }, { $set: { posterUrl } });
    console.log(`${title}: ${r.modifiedCount} phim -> ${posterUrl}`);
  }
  await mongoose.disconnect();
})().catch((err) => {
  console.error(err);
  process.exit(1);
});