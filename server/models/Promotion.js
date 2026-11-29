const mongoose = require("mongoose");

const promotionSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, "Vui lòng nhập tiêu đề chương trình khuyến mãi"],
      trim: true,
      maxlength: [160, "Tiêu đề khuyến mãi không vượt quá 160 ký tự"],
    },
    summary: {
      type: String,
      required: [true, "Vui lòng nhập mô tả tóm tắt khuyến mãi"],
      trim: true,
      maxlength: [350, "Mô tả tóm tắt không vượt quá 350 ký tự"],
    },
    content: {
      type: String,
      required: [true, "Vui lòng nhập nội dung chi tiết chương trình"],
      trim: true,
    },
    imageUrl: {
      type: String,
      required: [true, "Vui lòng nhập hình ảnh khuyến mãi"],
      trim: true,
    },
    imagePublicId: {
      type: String,
      default: "",
      trim: true,
    },
    tag: {
      type: String,
      default: "Ưu đãi thành viên",
      trim: true,
    },
    startDate: {
      type: Date,
      required: [true, "Vui lòng chọn ngày bắt đầu"],
    },
    endDate: {
      type: Date,
      required: [true, "Vui lòng chọn ngày kết thúc"],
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
  mongoose.models.Promotion || mongoose.model("Promotion", promotionSchema);
