const mongoose = require("mongoose");

// Trạng thái ghế theo TỪNG suất chiếu
const showtimeSeatSchema = new mongoose.Schema(
  {
    seatCode: { type: String, required: true, trim: true, uppercase: true },
    type: { type: String, enum: ["standard", "vip", "couple"], default: "standard" },
    col: { type: Number, min: 1 }, // cột bắt đầu trên lưới (ghế đôi chiếm 2 cột)
    price: { type: Number, required: true, min: 0 },
    status: {
      type: String,
      enum: ["available", "held", "booked"],
      default: "available",
    },
    bookingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Booking",
      default: null,
    },
    holdExpiresAt: { type: Date, default: null },
  },
  { _id: false }
);

const showtimeSchema = new mongoose.Schema(
  {
    movieId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Movie",
      required: [true, "Phim là bắt buộc"],
    },
    cinemaId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Cinema",
      required: true,
    },
    roomId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Room",
      required: [true, "Phòng chiếu là bắt buộc"],
    },
    startTime: { type: Date, required: [true, "Giờ bắt đầu là bắt buộc"] },
    endTime: { type: Date, required: true },
    price: { type: Number, required: [true, "Giá vé là bắt buộc"], min: 0 },
    status: { type: String, enum: ["active", "cancelled"], default: "active" },
    seats: { type: [showtimeSeatSchema], default: [] },
  },
  { timestamps: true }
);

showtimeSchema.index({ roomId: 1, startTime: 1 });
showtimeSchema.index({ movieId: 1, startTime: 1 });
showtimeSchema.index({ cinemaId: 1, startTime: 1 });

showtimeSchema.pre("validate", function () {
  if (this.startTime && this.endTime && this.endTime <= this.startTime) {
    this.invalidate("endTime", "Giờ kết thúc phải sau giờ bắt đầu");
  }
});

module.exports =
  mongoose.models.Showtime || mongoose.model("Showtime", showtimeSchema);

