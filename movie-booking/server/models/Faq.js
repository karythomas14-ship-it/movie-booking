const mongoose = require("mongoose");

const faqSchema = new mongoose.Schema(
  {
    question: {
      type: String,
      required: [true, "Vui lòng nhập câu hỏi thường gặp"],
      trim: true,
      maxlength: [300, "Câu hỏi không vượt quá 300 ký tự"],
    },
    answer: {
      type: String,
      required: [true, "Vui lòng nhập nội dung câu trả lời"],
      trim: true,
      maxlength: [3000, "Câu trả lời không vượt quá 3000 ký tự"],
    },
    category: {
      type: String,
      default: "Đặt vé & Giữ ghế",
      trim: true,
      maxlength: [100, "Danh mục không vượt quá 100 ký tự"],
    },
    displayOrder: {
      type: Number,
      default: 1,
      min: 0,
    },
    isPublished: {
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

module.exports = mongoose.models.Faq || mongoose.model("Faq", faqSchema);
