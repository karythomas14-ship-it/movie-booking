// =====================================================
// TV3 - Hàm xử lý "lưới ghế" của trình dựng sơ đồ phòng chiếu (admin)
//
// Lưới = mảng các hàng, mỗi hàng là mảng ô. Mỗi ô là một trong:
//   ""  : trống (lối đi)      "s" : ghế thường      "v" : ghế VIP
//   "c" : ĐẦU ghế đôi (chiếm 2 ô)                    "x" : ĐUÔI ghế đôi (ô thứ 2 của ghế đôi)
// Hàng thứ i có tên chữ cái A, B, C... Mã ghế do server đánh số lại theo thứ tự cột.
// =====================================================

export const MAX_ROWS = 26;
export const MAX_COLS = 30;

export const rowLabel = (index) => String.fromCharCode(65 + index);

export const emptyGrid = (rows, cols) => Array.from({ length: rows }, () => Array(cols).fill(""));

// Sửa các ghế đôi bị "mồ côi" (có đầu mà thiếu đuôi hoặc ngược lại)
export const normalizeGrid = (grid) =>
  grid.map((row) =>
    row.map((cell, c) => {
      if (cell === "c" && row[c + 1] !== "x") return "s";
      if (cell === "x" && row[c - 1] !== "c") return "";
      return cell;
    })
  );

// Đổi kích thước lưới, giữ lại phần ghế còn nằm trong kích thước mới
export const resizeGrid = (grid, rows, cols) =>
  normalizeGrid(
    Array.from({ length: rows }, (_, r) =>
      Array.from({ length: cols }, (_, c) => grid[r]?.[c] ?? "")
    )
  );

// Xóa ô (nếu là một phần của ghế đôi thì xóa cả đôi). Sửa trực tiếp mảng `row`.
const clearAt = (row, c) => {
  if (row[c] === "c") {
    row[c] = "";
    if (row[c + 1] === "x") row[c + 1] = "";
  } else if (row[c] === "x") {
    row[c] = "";
    if (row[c - 1] === "c") row[c - 1] = "";
  } else {
    row[c] = "";
  }
};

// Vẽ một ô bằng công cụ: "s" | "v" | "c" | "erase". Trả về lưới mới (không sửa lưới cũ).
export const paintCell = (grid, r, c, tool) => {
  const cols = grid[r].length;
  const row = [...grid[r]];

  if (tool === "erase") {
    clearAt(row, c);
  } else if (tool === "c") {
    // Ghế đôi cần 2 ô liền nhau; ở cột cuối thì lùi sang trái 1 ô
    const start = c + 1 < cols ? c : c - 1;
    if (start < 0) return grid;
    clearAt(row, start);
    clearAt(row, start + 1);
    row[start] = "c";
    row[start + 1] = "x";
  } else {
    clearAt(row, c);
    row[c] = tool;
  }

  const next = [...grid];
  next[r] = row;
  return next;
};

// Tô cả một hàng bằng công cụ đang chọn
export const fillRow = (grid, r, tool) => {
  const cols = grid[r].length;
  let row = Array(cols).fill("");
  if (tool === "c") {
    for (let c = 0; c + 1 < cols; c += 2) {
      row[c] = "c";
      row[c + 1] = "x";
    }
  } else if (tool === "s" || tool === "v") {
    row = Array(cols).fill(tool);
  }
  const next = [...grid];
  next[r] = row;
  return next;
};

// Danh sách ghế từ API (mỗi ghế có row, col|number, type) -> lưới
export const gridFromSeats = (seats = [], fallback = { rows: 8, cols: 12 }) => {
  if (!seats.length) return emptyGrid(fallback.rows, fallback.cols);

  const rowIdx = (row) => row.charCodeAt(0) - 65;
  const rows = Math.min(MAX_ROWS, Math.max(...seats.map((s) => rowIdx(s.row))) + 1);
  const spanOf = (s) => (s.type === "couple" ? 2 : 1);
  const colOf = (s) => (Number.isInteger(s.col) && s.col > 0 ? s.col : s.number);
  const cols = Math.min(MAX_COLS, Math.max(...seats.map((s) => colOf(s) + spanOf(s) - 1)));

  const grid = emptyGrid(Math.max(1, rows), Math.max(1, cols));
  seats.forEach((s) => {
    const r = rowIdx(s.row);
    const c = colOf(s) - 1;
    if (r < 0 || r >= grid.length || c < 0 || c >= cols) return;
    if (s.type === "couple") {
      grid[r][c] = "c";
      if (c + 1 < cols) grid[r][c + 1] = "x";
    } else {
      grid[r][c] = s.type === "vip" ? "v" : "s";
    }
  });
  return normalizeGrid(grid);
};

// Lưới -> danh sách ghế gửi lên server: [{ row, col, type }]
export const seatsFromGrid = (grid) => {
  const seats = [];
  grid.forEach((cells, r) => {
    cells.forEach((cell, c) => {
      if (cell === "s") seats.push({ row: rowLabel(r), col: c + 1, type: "standard" });
      else if (cell === "v") seats.push({ row: rowLabel(r), col: c + 1, type: "vip" });
      else if (cell === "c") seats.push({ row: rowLabel(r), col: c + 1, type: "couple" });
    });
  });
  return seats;
};

export const countGrid = (grid) => {
  const count = { standard: 0, vip: 0, couple: 0, total: 0 };
  grid.forEach((cells) =>
    cells.forEach((cell) => {
      if (cell === "s") count.standard += 1;
      else if (cell === "v") count.vip += 1;
      else if (cell === "c") count.couple += 1;
    })
  );
  count.total = count.standard + count.vip + count.couple;
  return count;
};

// Dựng lưới từ chuỗi mẫu: s = thường, v = VIP, c = ghế đôi (2 ô), "." = lối đi
export const gridFromPattern = (patterns) => {
  const width = (pattern) => [...pattern].reduce((n, ch) => n + (ch === "c" ? 2 : 1), 0);
  const cols = Math.max(...patterns.map(width));
  const grid = emptyGrid(patterns.length, cols);
  patterns.forEach((pattern, r) => {
    let c = 0;
    [...pattern].forEach((ch) => {
      if (ch === "s" || ch === "v") grid[r][c] = ch;
      if (ch === "c") {
        grid[r][c] = "c";
        grid[r][c + 1] = "x";
        c += 1;
      }
      c += 1;
    });
  });
  return grid;
};

export const PRESETS = [
  {
    label: "Phòng nhỏ",
    patterns: ["ssssss.ssssss", "ssssss.ssssss", "ssssss.ssssss", "ssssss.ssssss", "vvvvvv.vvvvvv", "vvvvvv.vvvvvv", "ccc.ccc"],
  },
  {
    label: "Phòng vừa",
    patterns: [
      "sss.ssssssss.sss",
      "sss.ssssssss.sss",
      "sss.ssssssss.sss",
      "sss.ssssssss.sss",
      "sss.ssssssss.sss",
      "vvv.vvvvvvvv.vvv",
      "vvv.vvvvvvvv.vvv",
      "cc.ccc.cc",
    ],
  },
  {
    label: "Phòng lớn",
    patterns: [
      "ssss.ssssssss.ssss",
      "ssss.ssssssss.ssss",
      "ssss.ssssssss.ssss",
      "ssss.ssssssss.ssss",
      "ssss.ssssssss.ssss",
      "vvvv.vvvvvvvv.vvvv",
      "vvvv.vvvvvvvv.vvvv",
      "vvvv.vvvvvvvv.vvvv",
      "ssss.ssssssss.ssss",
      "ssss.ssssssss.ssss",
      "cc.cccc.cc",
    ],
  },
];
