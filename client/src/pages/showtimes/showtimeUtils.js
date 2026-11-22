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