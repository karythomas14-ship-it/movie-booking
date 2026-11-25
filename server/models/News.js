const mongoose = require("mongoose");

const newsSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, "Vui lòng nhập tiêu đề bài viết"],
      trim: true,
      maxlength: [200, "Tiêu đề bài viết không vượt quá 200 ký tự"],
    },
    summary: {
      type: String,
      required: [true, "Vui lòng nhập tóm tắt bài viết"],
      trim: true,
      maxlength: [400, "Tóm tắt bài viết không vượt quá 400 ký tự"],
    },
    content: {
      type: String,
      required: [true, "Vui lòng nhập nội dung bài viết"],
      trim: true,
    },
    thumbnail: {
      type: String,
      required: [true, "Vui lòng nhập ảnh đại diện bài viết"],
      trim: true,
    },
    imagePublicId: {
      type: String,
      default: "",
      trim: true,
    },
    category: {
      type: String,
      default: "Điện ảnh",
      trim: true,
    },
    author: {
      type: String,
      default: "Ban biên tập Movie Booking",
      trim: true,
    },
    status: {
      type: String,
      enum: ["draft", "published", "hidden"],
      default: "published",
    },
    publishedAt: {
      type: Date,
      default: Date.now,
    },
    isSeed: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
    autoCreate: false,
    autoIndex: false,
  }
);

module.exports = mongoose.models.News || mongoose.model("News", newsSchema);
