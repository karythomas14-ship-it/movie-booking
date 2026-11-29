const mongoose = require("mongoose");

// Ghế cố định của phòng (trạng thái đặt/trống nằm trong Showtime.seats)
// col = cột bắt đầu trên lưới sơ đồ; ghế đôi (couple) chiếm 2 cột: col và col + 1
const roomSeatSchema = new mongoose.Schema(
  {
    seatCode: { type: String, required: true, trim: true, uppercase: true },
    row: { type: String, required: true, trim: true, uppercase: true },
    number: { type: Number, required: true, min: 1 },
    col: { type: Number, min: 1 },
    type: { type: String, enum: ["standard", "vip", "couple"], default: "standard" },
  },
  { _id: false }
);

const roomSchema = new mongoose.Schema(
  {
    cinemaId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Cinema",
      required: [true, "Rạp là bắt buộc"],
      index: true,
    },
    name: {
      type: String,
      required: [true, "Tên phòng là bắt buộc"],
      trim: true,
      maxlength: 50,
    },
    roomType: { type: String, trim: true, default: "2D" }, // 2D, 3D, IMAX, 4DX...
    totalSeats: { type: Number, default: 0, min: 0 },
    seats: { type: [roomSeatSchema], default: [] },
    status: { type: String, enum: ["active", "inactive"], default: "active" },
  },
  { timestamps: true }
);

// Trong một rạp không có hai phòng trùng tên
roomSchema.index({ cinemaId: 1, name: 1 }, { unique: true });

// totalSeats luôn bằng số ghế thực tế
roomSchema.pre("validate", function () {
  this.totalSeats = this.seats.length;
});

module.exports = mongoose.models.Room || mongoose.model("Room", roomSchema);
