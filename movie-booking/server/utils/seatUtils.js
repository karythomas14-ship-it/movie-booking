// =====================================================
// TV3 - Các hàm tiện ích xử lý ghế (không phụ thuộc MongoDB)
// TV4 có thể dùng lại: isSeatAvailable, hasActiveSeats...
//
// Mô hình sơ đồ ghế (dạng LƯỚI):
//   - Mỗi ghế có: row (chữ cái hàng), col (cột bắt đầu trên lưới, tính từ 1),
//     number (số thứ tự ghế trong hàng, tự đánh lại theo thứ tự cột), type.
//   - type = "standard" | "vip" | "couple".
//   - Ghế ĐÔI (couple) chiếm 2 cột liền nhau (col và col + 1) nhưng chỉ là 1 mã ghế.
//   - Cột nào không có ghế = lối đi.
// =====================================================

const MAX_ROWS = 26; // A -> Z
const MAX_SEATS_PER_ROW = 30; // số cột tối đa của lưới
const MAX_SEATS_PER_ROOM = 500;
const VIP_MULTIPLIER = 1.25; // Giá ghế VIP mặc định = giá cơ bản x 1.25
const COUPLE_MULTIPLIER = 2.2; // Giá ghế đôi mặc định = giá cơ bản x 2.2 (cho cả 2 người)
const SEAT_TYPES = ["standard", "vip", "couple"];
const SEAT_CODE_REGEX = /^([A-Z]+)(\d+)$/;
const ROW_REGEX = /^[A-Z]{1,2}$/;

// Làm tròn giá về bội số của 1.000đ
const roundPrice = (value) => Math.round(Number(value) / 1000) * 1000;

// Số cột mà một ghế chiếm trên lưới (ghế đôi = 2)
const seatSpan = (type) => (type === "couple" ? 2 : 1);

// Cột bắt đầu của ghế (dữ liệu cũ chưa có col thì dùng số ghế)
const seatCol = (seat) => (Number.isInteger(seat.col) && seat.col > 0 ? seat.col : seat.number);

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

// So sánh tên hàng: A < B < ... < Z < AA
const compareRows = (a, b) => a.length - b.length || a.localeCompare(b);

// "A12" -> { row: "A", number: 12 }
const parseSeatCode = (seatCode) => {
  const match = SEAT_CODE_REGEX.exec(String(seatCode).toUpperCase());
  if (!match) return { row: String(seatCode), number: 0 };
  return { row: match[1], number: Number(match[2]) };
};

// Sinh sơ đồ ghế dạng lưới: rows hàng, mỗi hàng seatsPerRow cột.
// vipRows: hàng ghế VIP, ví dụ ["D", "E"]
// coupleRows: hàng ghế đôi, ví dụ ["H"] (mỗi ghế đôi chiếm 2 cột)
const generateSeats = ({ rows, seatsPerRow, vipRows = [], coupleRows = [] }) => {
  const vipSet = new Set(vipRows.map((r) => String(r).trim().toUpperCase()));
  const coupleSet = new Set(coupleRows.map((r) => String(r).trim().toUpperCase()));
  const seats = [];

  for (let r = 0; r < rows; r += 1) {
    const row = rowLabel(r);

    if (coupleSet.has(row)) {
      const pairs = Math.floor(seatsPerRow / 2);
      for (let i = 0; i < pairs; i += 1) {
        seats.push({ seatCode: `${row}${i + 1}`, row, number: i + 1, type: "couple", col: i * 2 + 1 });
      }
      continue;
    }

    for (let n = 1; n <= seatsPerRow; n += 1) {
      seats.push({
        seatCode: `${row}${n}`,
        row,
        number: n,
        type: vipSet.has(row) ? "vip" : "standard",
        col: n,
      });
    }
  }
  return seats;
};

// Dựng sơ đồ ghế từ các chuỗi mẫu - mỗi chuỗi là một hàng:
//   "s" ghế thường | "v" ghế VIP | "c" ghế đôi (chiếm 2 cột) | "." lối đi
// Ví dụ: layoutFromPattern(["ss.ssssss.ss", "vv.vvvvvv.vv", "ccc.ccc"])
const layoutFromPattern = (patterns) => {
  const seats = [];
  patterns.forEach((pattern, rowIndex) => {
    const row = rowLabel(rowIndex);
    let col = 1;
    let number = 0;
    for (const token of String(pattern).toLowerCase()) {
      if (token === "s" || token === "v") {
        number += 1;
        seats.push({
          seatCode: `${row}${number}`,
          row,
          number,
          type: token === "v" ? "vip" : "standard",
          col,
        });
        col += 1;
      } else if (token === "c") {
        number += 1;
        seats.push({ seatCode: `${row}${number}`, row, number, type: "couple", col });
        col += 2;
      } else {
        col += 1; // "." hoặc ký tự khác = lối đi
      }
    }
  });
  return seats;
};

// Kiểm tra + chuẩn hóa danh sách ghế do admin gửi lên: [{ row, col, type }]
// (hoặc { seatCode, type } kiểu cũ - khi đó col = số ghế).
// Mã ghế và số ghế luôn được đánh lại theo thứ tự cột trong từng hàng.
// Trả về { seats } hoặc { error }.
const normalizeLayout = (items) => {
  if (!Array.isArray(items) || items.length === 0) {
    return { error: "Danh sách ghế không được rỗng" };
  }
  if (items.length > MAX_SEATS_PER_ROOM) return { error: "Phòng có quá nhiều ghế" };

  const byRow = new Map();

  for (const item of items) {
    let row = String(item?.row || "").trim().toUpperCase();
    let col = Number(item?.col);

    if (!row && item?.seatCode) {
      const parsed = parseSeatCode(item.seatCode);
      row = parsed.row;
      if (!Number.isFinite(col)) col = parsed.number;
    }

    if (!ROW_REGEX.test(row)) return { error: `Tên hàng không hợp lệ: "${item?.row ?? item?.seatCode}"` };
    if (!Number.isInteger(col) || col < 1 || col > MAX_SEATS_PER_ROW) {
      return { error: `Cột ghế phải từ 1 đến ${MAX_SEATS_PER_ROW} (hàng ${row})` };
    }

    const type = SEAT_TYPES.includes(item?.type) ? item.type : "standard";
    if (col + seatSpan(type) - 1 > MAX_SEATS_PER_ROW) {
      return { error: `Ghế đôi ở hàng ${row} vượt quá số cột tối đa (${MAX_SEATS_PER_ROW})` };
    }

    if (!byRow.has(row)) byRow.set(row, []);
    byRow.get(row).push({ col, type });
  }

  const seats = [];
  const rows = [...byRow.keys()].sort(compareRows);

  for (const row of rows) {
    const list = byRow.get(row).sort((a, b) => a.col - b.col);
    list.forEach((item, index) => {
      seats.push({
        seatCode: `${row}${index + 1}`,
        row,
        number: index + 1,
        type: item.type,
        col: item.col,
      });
    });

    // Kiểm tra ghế chồng lên nhau (ghế đôi chiếm 2 cột)
    let nextFreeCol = 1;
    for (const item of list) {
      if (item.col < nextFreeCol) {
        return { error: `Hàng ${row}: có ghế bị chồng lên nhau ở cột ${item.col}` };
      }
      nextFreeCol = item.col + seatSpan(item.type);
    }
  }

  return { seats };
};

// Giá đầy đủ cho 3 loại ghế. VIP/Đôi để trống thì tự tính theo hệ số.
const completePrices = ({ standard, vip, couple }) => {
  const base = Number(standard);
  const has = (value) =>
    value !== undefined && value !== null && value !== "" && Number(value) > 0;
  return {
    standard: base,
    vip: has(vip) ? Number(vip) : roundPrice(base * VIP_MULTIPLIER),
    couple: has(couple) ? Number(couple) : roundPrice(base * COUPLE_MULTIPLIER),
  };
};

// Sao chép ghế của phòng sang suất chiếu, gắn giá và trạng thái ban đầu
const buildShowtimeSeats = (roomSeats, price, vipPrice, couplePrice) => {
  const prices = completePrices({ standard: price, vip: vipPrice, couple: couplePrice });

  return roomSeats.map((seat) => ({
    seatCode: seat.seatCode,
    type: seat.type,
    col: seatCol(seat),
    price: prices[seat.type] ?? prices.standard,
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
  MAX_SEATS_PER_ROOM,
  VIP_MULTIPLIER,
  COUPLE_MULTIPLIER,
  SEAT_TYPES,
  roundPrice,
  seatSpan,
  seatCol,
  rowLabel,
  compareRows,
  parseSeatCode,
  generateSeats,
  layoutFromPattern,
  normalizeLayout,
  completePrices,
  buildShowtimeSeats,
  effectiveSeatStatus,
  isSeatAvailable,
  summarizeSeats,
  hasActiveSeats,
};
