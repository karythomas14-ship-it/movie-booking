const mongoose = require("mongoose");

const bannerSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, "Vui lòng nhập tiêu đề banner"],
      trim: true,
      maxlength: [150, "Tiêu đề banner không vượt quá 150 ký tự"],
    },
    subtitle: {
      type: String,
      default: "",
      trim: true,
      maxlength: [300, "Mô tả ngắn không vượt quá 300 ký tự"],
    },
    badge: {
      type: String,
      default: "★ SUẤT CHIẾU ĐẶC BIỆT",
      trim: true,
    },
    imageUrl: {
      type: String,
      required: [true, "Vui lòng nhập đường dẫn hình ảnh banner"],
      trim: true,
    },
    imagePublicId: {
      type: String,
      default: "",
      trim: true,
    },
    linkUrl: {
      type: String,
      default: "/movies",
      trim: true,
    },
    ctaText: {
      type: String,
      default: "Đặt vé ngay",
      trim: true,
    },
    order: {
      type: Number,
      default: 1,
      min: 0,
    },
    isActive: {
      type: Boolean,
      default: true,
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

module.exports =
  mongoose.models.Banner || mongoose.model("Banner", bannerSchema);
