const mongoose = require("mongoose");

// =====================================================
// TV3 - Bảng giá vé theo giờ / ngày / loại ghế
//
// Mỗi dòng (rule) nói: "suất chiếu nào" thì "giá bao nhiêu".
//   - cinemaId   : null = áp dụng mọi rạp
//   - roomType   : "" = mọi loại phòng (2D, 3D, IMAX...)
//   - daysOfWeek : [] = mọi ngày; 0 = Chủ nhật, 1 = Thứ 2 ... 6 = Thứ 7
//   - timeFrom/timeTo : khung giờ BẮT ĐẦU suất chiếu, dạng "HH:mm" (timeTo "24:00" = hết ngày)
//   - standardPrice / vipPrice / couplePrice : giá theo loại ghế
//       (vipPrice, couplePrice = 0 thì tự tính từ giá thường x hệ số)
//   - priority   : số lớn hơn thắng khi nhiều dòng cùng khớp
// =====================================================

const TIME_REGEX = /^(?:[01]\d|2[0-3]):[0-5]\d$|^24:00$/;

const priceRuleSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Tên bảng giá là bắt buộc"],
      trim: true,
      maxlength: 100,
    },
    cinemaId: { type: mongoose.Schema.Types.ObjectId, ref: "Cinema", default: null, index: true },
    roomType: { type: String, trim: true, default: "" },
    daysOfWeek: {
      type: [{ type: Number, min: 0, max: 6 }],
      default: [],
    },
    timeFrom: {
      type: String,
      default: "00:00",
      match: [TIME_REGEX, "Giờ bắt đầu khung giá phải có dạng HH:mm"],
    },
    timeTo: {
      type: String,
      default: "24:00",
      match: [TIME_REGEX, "Giờ kết thúc khung giá phải có dạng HH:mm"],
    },
    standardPrice: {
      type: Number,
      required: [true, "Giá ghế thường là bắt buộc"],
      min: [1000, "Giá ghế thường phải từ 1.000đ"],
    },
    vipPrice: { type: Number, default: 0, min: 0 },
    couplePrice: { type: Number, default: 0, min: 0 },
    priority: { type: Number, default: 0 },
    status: { type: String, enum: ["active", "inactive"], default: "active" },
  },
  { timestamps: true }
);

priceRuleSchema.index({ status: 1, cinemaId: 1 });

module.exports = mongoose.models.PriceRule || mongoose.model("PriceRule", priceRuleSchema);
module.exports.TIME_REGEX = TIME_REGEX;
