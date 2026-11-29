const mongoose = require('mongoose');

const cinemaSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Tên rạp là bắt buộc'],
      trim: true,
    },
    address: {
      type: String,
      required: [true, 'Địa chỉ rạp là bắt buộc'],
      trim: true,
    },
    city: {
      type: String,
      required: [true, 'Thành phố là bắt buộc'],
      trim: true,
    },
    phone: {
      type: String,
      required: [true, 'Số điện thoại là bắt buộc'],
      trim: true,
    },
    // Vị trí rạp (tuỳ chọn) - dùng để mở bản đồ và tính khoảng cách "Gần tôi"
    latitude: { type: Number, min: -90, max: 90, default: null },
    longitude: { type: Number, min: -180, max: 180, default: null },
    status: {
      type: String,
      required: [true, 'Trạng thái rạp là bắt buộc'],
      enum: {
        values: ['active', 'inactive'],
        message: '{VALUE} không phải là trạng thái hợp lệ',
      },
      default: 'inactive',
      trim: true,
    },
  },
  {
    timestamps: true,
  }
);

const Cinema = mongoose.model('Cinema', cinemaSchema);

module.exports = Cinema;