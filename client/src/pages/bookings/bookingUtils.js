// TV4
// Hàm nhỏ dùng chung: định dạng tiền, ngày giờ, nhãn trạng thái, luật hủy vé
export { formatPrice, formatDateTime, formatTime } from "../showtimes/showtimeUtils";

export const STATUS_LABEL = {
  pending_payment: "Chờ thanh toán",
  confirmed: "Đã xác nhận",
  cancelled: "Đã hủy",
  expired: "Hết hạn thanh toán",
};

export const METHOD_LABEL = {
  mock: "Thanh toán mô phỏng",
  momo: "Ví MoMo (mô phỏng)",
  vnpay: "VNPay",
  card: "Thẻ ngân hàng (mô phỏng)",
};

export const PAYMENT_STATUS_LABEL = {
  pending: "Đang chờ",
  success: "Đã thanh toán",
  failed: "Thất bại",
  refunded: "Đã hoàn tiền",
};

export const COMBO_CATEGORY_LABEL = {
  combo: "Combo",
  popcorn: "Bắp rang",
  drink: "Nước uống",
  snack: "Đồ ăn nhẹ",
};

export const VNPAY_RESPONSE_MESSAGE = {
  "07": "Giao dịch bị nghi ngờ gian lận",
  "09": "Thẻ/Tài khoản chưa đăng ký Internet Banking",
  "10": "Xác thực thông tin thẻ/tài khoản quá 3 lần",
  "11": "Đã hết hạn chờ thanh toán",
  "12": "Thẻ/Tài khoản bị khóa",
  "13": "Sai mật khẩu xác thực giao dịch (OTP)",
  "24": "Bạn đã hủy giao dịch",
  "51": "Tài khoản không đủ số dư",
  "65": "Tài khoản vượt hạn mức giao dịch trong ngày",
  "75": "Ngân hàng thanh toán đang bảo trì",
  "79": "Nhập sai mật khẩu thanh toán quá số lần quy định",
  "99": "Lỗi không xác định từ cổng thanh toán",
};

export const CANCEL_BEFORE_HOURS = 2;

export const canCancelBooking = (booking) => {
  if (booking.checkedInAt) return false;
  if (booking.status === "pending_payment") return true;
  if (booking.status !== "confirmed") return false;
  const start = booking.showtime?.startTime;
  if (!start) return false;
  return new Date(start).getTime() - Date.now() >= CANCEL_BEFORE_HOURS * 3600 * 1000;
};

export const secondsUntil = (iso) =>
  Math.max(0, Math.floor((new Date(iso).getTime() - Date.now()) / 1000));

export const formatCountdown = (totalSeconds) => {
  const m = String(Math.floor(totalSeconds / 60)).padStart(2, "0");
  const s = String(totalSeconds % 60).padStart(2, "0");
  return `${m}:${s}`;
};

export const describeVoucherBenefit = (voucher) => {
  const base =
    voucher.discountType === "percent"
      ? `Giảm ${voucher.discountValue}%${
          voucher.maxDiscount > 0 ? ` (tối đa ${voucher.maxDiscount.toLocaleString("vi-VN")}đ)` : ""
        }`
      : `Giảm ${voucher.discountValue.toLocaleString("vi-VN")}đ`;
  return voucher.minOrderAmount > 0
    ? `${base}, đơn từ ${voucher.minOrderAmount.toLocaleString("vi-VN")}đ`
    : base;
};

export const sumCombos = (selection, combos) =>
  combos.reduce((sum, combo) => sum + combo.price * (selection[combo._id] || 0), 0);

export const selectionToItems = (selection) =>
  Object.entries(selection)
    .filter(([, quantity]) => quantity > 0)
    .map(([comboId, quantity]) => ({ comboId, quantity }));

export const BOOKING_STEPS = ["Chọn ghế", "Combo bắp nước", "Mã giảm giá", "Thanh toán"];

export const toDateInputValue = (date) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};
