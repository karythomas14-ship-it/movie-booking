const mongoose = require("mongoose");

const reviewSchema = new mongoose.Schema(
  {
    movieId: { type: mongoose.Schema.Types.ObjectId, ref: "Movie", required: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    rating: {
      type: Number,
      required: true,
      min: 0.5,
      max: 5,
      validate: {
        validator: (value) => value >= 0.5 && value <= 5 && Number.isInteger(value * 2),
        message: "rating must be increments of 0.5 from 0.5 to 5",
      },
    },
    comment: { type: String, trim: true, maxlength: 1000, default: "" },
    // Admin ẩn bình luận xấu: không xóa cứng, chỉ chuyển sang hidden
    status: { type: String, enum: ["visible", "hidden"], default: "visible" },
    hiddenReason: { type: String, trim: true, maxlength: 300, default: "" },
    hiddenAt: { type: Date, default: null },
    hiddenBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true }
);

// Mỗi người chỉ đánh giá 1 lần cho 1 phim (muốn đổi thì sửa đánh giá cũ)
reviewSchema.index({ movieId: 1, userId: 1 }, { unique: true });
reviewSchema.index({ movieId: 1, status: 1, createdAt: -1 });
reviewSchema.index({ status: 1, createdAt: -1 });

module.exports = mongoose.models.Review || mongoose.model("Review", reviewSchema);
