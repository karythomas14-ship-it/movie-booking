// TV4
// Lịch sử đặt vé, lọc theo trạng thái, hủy đơn
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";

import Loading from "../../components/Loading";
import {
  cancelBooking,
  getErrorMessage,
  getMyBookings,
} from "../../services/bookingService";
import Notice from "./Notice";
import {
  CANCEL_BEFORE_HOURS,
  PAYMENT_STATUS_LABEL,
  STATUS_LABEL,
  canCancelBooking,
  formatDateTime,
  formatPrice,
} from "./bookingUtils";
import "../../styles/tv4.css";

const FILTERS = [
  { value: "", label: "Tất cả" },
  { value: "pending_payment", label: "Chờ thanh toán" },
  { value: "confirmed", label: "Đã xác nhận" },
  { value: "cancelled", label: "Đã hủy" },
  { value: "expired", label: "Hết hạn" },
];

function BookingHistory() {
  const [bookings, setBookings] = useState([]);
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setBookings(await getMyBookings({ status }));
    } catch (err) {
      setNotice({ type: "error", text: getErrorMessage(err, "Không tải được lịch sử đặt vé") });
    } finally {
      setLoading(false);
    }
  }, [status]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCancel = async (booking) => {
    const warning =
      booking.status === "confirmed"
        ? `Hủy vé ${booking.ticketCode} và hoàn tiền? Chỉ hủy được trước giờ chiếu ít nhất ${CANCEL_BEFORE_HOURS} giờ.`
        : `Hủy đơn ${booking.ticketCode}?`;
    if (!window.confirm(warning)) return;

    setBusyId(booking._id);
    setNotice(null);
    try {
      const res = await cancelBooking(booking._id);
      setNotice({ type: "success", text: `${res.message} (${booking.ticketCode}).` });
      await load();
    } catch (err) {
      setNotice({ type: "error", text: getErrorMessage(err, "Không hủy được đơn") });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="page-container">
      <h1 className="page-title">Lịch sử đặt vé</h1>

      <div className="tv4-tabs">
        {FILTERS.map((item) => (
          <button
            key={item.value}
            type="button"
            className={`tv4-tab ${status === item.value ? "active" : ""}`}
            onClick={() => setStatus(item.value)}
          >
            {item.label}
          </button>
        ))}
      </div>

      {notice && <Notice type={notice.type} onClose={() => setNotice(null)}>{notice.text}</Notice>}

      {loading ? (
        <Loading text="Đang tải lịch sử đặt vé..." />
      ) : bookings.length === 0 ? (
        <div className="tv4-empty">
          Bạn chưa có đơn đặt vé nào. <Link to="/showtimes">Xem lịch chiếu</Link>
        </div>
      ) : (
        <div className="tv4-list">
          {bookings.map((booking) => {
            const showtime = booking.showtime || {};
            const refunded = booking.payment?.status === "refunded";
            return (
              <div key={booking._id} className="tv4-card tv4-history-item">
                <div className="tv4-card-head">
                  <div>
                    <h2 className="tv4-card-title">{showtime.movie?.title || "Suất chiếu"}</h2>
                    <p className="tv4-muted">
                      {showtime.cinema?.name ? `${showtime.cinema.name} • ` : ""}
                      {showtime.room?.name || ""}
                    </p>
                  </div>
                  <span className={`tv4-badge tv4-badge-${booking.status}`}>
                    {STATUS_LABEL[booking.status] || booking.status}
                  </span>
                </div>

                <div className="tv4-row">
                  <span className="tv4-muted">Mã vé</span>
                  <strong>{booking.ticketCode}</strong>
                </div>
                <div className="tv4-row">
                  <span className="tv4-muted">Giờ chiếu</span>
                  <span>{showtime.startTime ? formatDateTime(showtime.startTime) : "—"}</span>
                </div>
                <div className="tv4-row">
                  <span className="tv4-muted">Ghế</span>
                  <span className="tv4-chips">
                    {booking.seats.map((code) => (
                      <span key={code} className="tv4-chip">{code}</span>
                    ))}
                  </span>
                </div>
                {booking.combos.length > 0 && (
                  <div className="tv4-row">
                    <span className="tv4-muted">Combo</span>
                    <span>{booking.combos.map((c) => `${c.name} × ${c.quantity}`).join(", ")}</span>
                  </div>
                )}
                {booking.discountAmount > 0 && (
                  <div className="tv4-row">
                    <span className="tv4-muted">Mã {booking.voucherCode}</span>
                    <span className="tv4-discount">-{formatPrice(booking.discountAmount)}</span>
                  </div>
                )}
                <div className="tv4-row">
                  <span className="tv4-muted">Ngày đặt</span>
                  <span>{formatDateTime(booking.createdAt)}</span>
                </div>
                {booking.payment && (
                  <div className="tv4-row">
                    <span className="tv4-muted">Thanh toán</span>
                    <span>{PAYMENT_STATUS_LABEL[booking.payment.status] || booking.payment.status}</span>
                  </div>
                )}
                {booking.pointsEarned > 0 && (
                  <div className="tv4-row">
                    <span className="tv4-muted">Điểm tích lũy</span>
                    <span>+{booking.pointsEarned} điểm</span>
                  </div>
                )}
                {refunded && (
                  <div className="tv4-row">
                    <span className="tv4-muted">Đã hoàn tiền</span>
                    <strong>{formatPrice(booking.refundedAmount)}</strong>
                  </div>
                )}
                <div className="tv4-row tv4-total">
                  <span>Tổng tiền</span>
                  <strong>{formatPrice(booking.totalAmount)}</strong>
                </div>

                <div className="tv4-actions">
                  {booking.status === "confirmed" && (
                    <Link to={`/tickets/${booking._id}`} className="btn btn-primary">
                      Xem vé / QR
                    </Link>
                  )}
                  {booking.status === "pending_payment" && (
                    <Link to={`/payment/${booking._id}`} className="btn btn-primary">
                      Thanh toán
                    </Link>
                  )}
                  {canCancelBooking(booking) && (
                    <button
                      type="button"
                      className="btn btn-outline"
                      disabled={busyId === booking._id}
                      onClick={() => handleCancel(booking)}
                    >
                      {busyId === booking._id ? "Đang hủy..." : "Hủy đơn"}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default BookingHistory;
