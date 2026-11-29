const mongoose = require('mongoose');

const movieSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Tên phim là bắt buộc'],
      trim: true,
    },
    description: {
      type: String,
      required: [true, 'Mô tả phim là bắt buộc'],
      trim: true,
    },
    duration: {
      type: Number,
      required: [true, 'Thời lượng phim là bắt buộc'],
      min: [1, 'Thời lượng phải lớn hơn hoặc bằng 1 phút'],
      validate: {
        validator: function (value) {
          return Number.isInteger(value);
        },
        message: 'Thời lượng phải là số nguyên',
      },
    },
    genre: {
      type: [{ type: String, trim: true }],
      required: [true, 'Thể loại phim là bắt buộc'],
      validate: {
        validator: function (value) {
          return (
            Array.isArray(value) &&
            value.length > 0 &&
            value.every(
                (item) =>
                typeof item === 'string' &&
                item.trim().length > 0
            )
            );
        },
        message: 'Thể loại phải có ít nhất 1 phần tử và không chứa chuỗi rỗng',
      },
    },
    director: {
      type: String,
      required: [true, 'Tên đạo diễn là bắt buộc'],
      trim: true,
    },
    actors: {
      type: [{ type: String, trim: true }],
      default: [],
    },
    country: {
      type: String,
      trim: true,
      default: '',
    },
    language: {
      type: String,
      trim: true,
      default: '',
    },
    posterUrl: {
      type: String,
      required: [true, 'Link poster là bắt buộc'],
      trim: true,
    },
    trailerUrl: {
      type: String,
      trim: true,
    },
    releaseDate: {
      type: Date,
      required: [true, 'Ngày khởi chiếu là bắt buộc'],
    },
    ageRating: {
      type: String,
      required: [true, 'Độ tuổi là bắt buộc'],
      trim: true,
    },
    status: {
      type: String,
      required: [true, 'Trạng thái phim là bắt buộc'],
      enum: {
        values: ['now_showing', 'upcoming', 'ended'],
        message: '{VALUE} không phải là trạng thái hợp lệ',
      },
    },
  },
  {
    timestamps: true,
  }
);

const Movie = mongoose.model('Movie', movieSchema);

module.exports = Movie;