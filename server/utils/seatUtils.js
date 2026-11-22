// =====================================================
// TV3 - Các hàm tiện ích xử lý ghế (không phụ thuộc MongoDB)
// TV4 có thể dùng lại: isSeatAvailable, hasActiveSeats...
// =====================================================

const MAX_ROWS = 26; // A -> Z
const MAX_SEATS_PER_ROW = 30;
const VIP_MULTIPLIER = 1.25; // Giá ghế VIP mặc định = giá cơ bản x 1.25
const SEAT_CODE_REGEX = /^([A-Z]+)(\d+)$/;

// Làm tròn giá về bội số của 1.000đ
const roundPrice = (value) => Math.round(Number(value) / 1000) * 1000;

// 0 -> "A", 1 -> "B", ... 25 -> "Z"
const rowLabel = (index) => {
  let n = index;
  let label = "";
  do {
    label = String.fromCharCode(65 + (n % 26)) + label;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return label;
};

// "A12" -> { row: "A", number: 12 }
const parseSeatCode = (seatCode) => {
  const match = SEAT_CODE_REGEX.exec(String(seatCode).toUpperCase());
  if (!match) return { row: String(seatCode), number: 0 };
  return { row: match[1], number: Number(match[2]) };
};

// Sinh sơ đồ ghế dạng lưới: rows hàng, mỗi hàng seatsPerRow ghế.
// vipRows: mảng tên hàng là ghế VIP, ví dụ ["D", "E"]
const generateSeats = ({ rows, seatsPerRow, vipRows = [] }) => {
  const vipSet = new Set(vipRows.map((r) => String(r).trim().toUpperCase()));
  const seats = [];

  for (let r = 0; r < rows; r += 1) {
    const row = rowLabel(r);
    for (let n = 1; n <= seatsPerRow; n += 1) {
      seats.push({
        seatCode: `${row}${n}`,
        row,
        number: n,
        type: vipSet.has(row) ? "vip" : "standard",
      });
    }
  }
  return seats;
};

// Sao chép ghế của phòng sang suất chiếu, gắn giá và trạng thái ban đầu
const buildShowtimeSeats = (roomSeats, price, vipPrice) => {
  const standardPrice = Number(price);
  const premiumPrice =
    vipPrice !== undefined && vipPrice !== null && vipPrice !== ""
      ? Number(vipPrice)
      : roundPrice(standardPrice * VIP_MULTIPLIER);

  return roomSeats.map((seat) => ({
    seatCode: seat.seatCode,
    type: seat.type,
    price: seat.type === "vip" ? premiumPrice : standardPrice,
    status: "available",
    bookingId: null,
    holdExpiresAt: null,
  }));
};

// Trạng thái thực tế của ghế: ghế "held" đã quá hạn giữ được coi là trống
const effectiveSeatStatus = (seat, now = new Date()) => {
  if (
    seat.status === "held" &&
    seat.holdExpiresAt &&
    new Date(seat.holdExpiresAt).getTime() <= now.getTime()
  ) {
    return "available";
  }
  return seat.status;
};

const isSeatAvailable = (seat, now = new Date()) =>
  effectiveSeatStatus(seat, now) === "available";

const summarizeSeats = (seats, now = new Date()) => {
  const summary = { total: seats.length, available: 0, held: 0, booked: 0 };
  seats.forEach((seat) => {
    summary[effectiveSeatStatus(seat, now)] += 1;
  });
  return summary;
};

// Suất chiếu đã có ghế được đặt hoặc đang được giữ (chưa hết hạn)?
const hasActiveSeats = (seats, now = new Date()) =>
  seats.some((seat) => effectiveSeatStatus(seat, now) !== "available");

module.exports = {
  MAX_ROWS,
  MAX_SEATS_PER_ROW,
  VIP_MULTIPLIER,
  roundPrice,
  rowLabel,
  parseSeatCode,
  generateSeats,
  buildShowtimeSeats,
  effectiveSeatStatus,
  isSeatAvailable,
  summarizeSeats,
  hasActiveSeats,
};
