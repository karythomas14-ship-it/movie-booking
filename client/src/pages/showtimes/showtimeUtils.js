// Hàm định dạng dùng chung cho các trang của TV3

export const formatPrice = (value) =>
  `${Number(value || 0).toLocaleString("vi-VN")}đ`;

export const formatTime = (iso) =>
  new Date(iso).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });

export const formatDateTime = (iso) =>
  new Date(iso).toLocaleString("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });

// Date -> "YYYY-MM-DD" theo giờ máy người dùng
export const toDateKey = (date) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

// ISO -> giá trị cho <input type="datetime-local">
export const toLocalInputValue = (iso) => {
  if (!iso) return "";
  const date = new Date(iso);
  return `${toDateKey(date)}T${String(date.getHours()).padStart(2, "0")}:${String(
    date.getMinutes()
  ).padStart(2, "0")}`;
};

// Giá trị <input type="datetime-local"> -> ISO (UTC) để gửi lên server
export const fromLocalInputValue = (value) => new Date(value).toISOString();

// Chuẩn hóa id: object populate hoặc chuỗi đều trả về chuỗi id
export const getId = (value) => (value && typeof value === "object" ? value._id : value);

// ---------------- Thêm cho lịch chiếu / sơ đồ ghế / lịch tuần ----------------

export const WEEKDAY_SHORT = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
export const WEEKDAY_LONG = ["Chủ nhật", "Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7"];
export const SEAT_TYPE_LABEL = { standard: "Thường", vip: "VIP", couple: "Đôi" };

export const addDays = (date, n) => {
  const d = new Date(date);
  d.setDate(d.getDate() + n);
  return d;
};

// Thứ Hai đầu tuần của một ngày
export const startOfWeek = (date) => {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d;
};

// 125 (giây) -> "02:05"
export const formatCountdown = (seconds) => {
  const s = Math.max(0, Math.floor(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};

// "09:30" + phút -> "11:41" (không qua nửa đêm sẽ cuộn về 00:00)
export const addMinutesToTime = (hhmm, minutes) => {
  const [h, m] = hhmm.split(":").map(Number);
  const total = (h * 60 + m + minutes) % (24 * 60);
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
};

// Tự xếp các giờ chiếu nối tiếp nhau: từ firstTime đến lastTime, mỗi suất cách nhau
// (thời lượng phim + nghỉ), làm tròn lên bội số của 5 phút. Trả về mảng "HH:mm".
export const buildTimeSlots = (firstTime, lastTime, durationMinutes, gapMinutes = 20) => {
  const toMin = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
  const slots = [];
  let cursor = toMin(firstTime);
  const last = toMin(lastTime);
  const step = Math.max(30, Number(durationMinutes) + gapMinutes);
  while (cursor <= last && slots.length < 20) {
    slots.push(`${String(Math.floor(cursor / 60)).padStart(2, "0")}:${String(cursor % 60).padStart(2, "0")}`);
    cursor = Math.ceil((cursor + step) / 5) * 5;
  }
  return slots;
};

// ---------------- Giờ chiếu + vị trí rạp (trang Lịch chiếu / Chọn rạp) ----------------

// "16:40 - 18:47"
export const formatTimeRange = (start, end) =>
  end ? `${formatTime(start)} - ${formatTime(end)}` : formatTime(start);

const hasCoords = (cinema) =>
  Number.isFinite(Number(cinema?.latitude)) &&
  Number.isFinite(Number(cinema?.longitude)) &&
  cinema?.latitude !== null &&
  cinema?.longitude !== null;

// Link mở Google Maps: ưu tiên toạ độ, không có thì tìm theo địa chỉ
export const getMapUrl = (cinema) => {
  const query = hasCoords(cinema)
    ? `${cinema.latitude},${cinema.longitude}`
    : encodeURIComponent([cinema?.name, cinema?.address, cinema?.city].filter(Boolean).join(", "));
  return `https://www.google.com/maps/search/?api=1&query=${query}`;
};

// Khoảng cách đường chim bay (km) từ vị trí người dùng đến rạp; null nếu thiếu toạ độ
export const distanceKm = (from, cinema) => {
  if (!from || !hasCoords(cinema)) return null;
  const rad = (v) => (Number(v) * Math.PI) / 180;
  const dLat = rad(cinema.latitude) - rad(from.latitude);
  const dLng = rad(cinema.longitude) - rad(from.longitude);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(from.latitude)) * Math.cos(rad(cinema.latitude)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

export const formatDistance = (km) =>
  km === null || km === undefined ? "" : km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(1)} km`;
