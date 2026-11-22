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
  vnpay: "VNPay (mô phỏng)",
  card: "Thẻ ngân hàng (mô phỏng)",
};

export const CANCEL_BEFORE_HOURS = 2;

export const canCancelBooking = (booking) => {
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