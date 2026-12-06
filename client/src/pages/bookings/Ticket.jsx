// TV4
// Vé điện tử có mã QR, in vé, gửi lại email
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";

import Loading from "../../components/Loading";
import { getBookingById, getErrorMessage, resendTicketEmail } from "../../services/bookingService";
import Notice from "./Notice";
import { METHOD_LABEL, formatDateTime, formatPrice } from "./bookingUtils";
import "../../styles/tv4.css";

function Ticket() {
  const { id } = useParams();
  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState(null);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const data = await getBookingById(id);
        if (active) setBooking(data);
      } catch (err) {
        if (active) setError(getErrorMessage(err, "Không tải được vé"));
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [id]);

  const handleResend = async () => {
    setSending(true);
    setNotice(null);
    try {
      const res = await resendTicketEmail(id);
      setNotice({ type: "success", text: res.message });
    } catch (err) {
      setNotice({ type: "error", text: getErrorMessage(err, "Không gửi được email") });
    } finally {
      setSending(false);
    }
  };

  if (loading) return <Loading text="Đang tải vé điện tử..." />;

  if (!booking) {
    return (
      <div className="page-container tv4-narrow">
        <Notice type="error">{error || "Không tìm thấy vé"}</Notice>
        <Link to="/booking-history" className="btn btn-outline">Lịch sử đặt vé</Link>
      </div>
    );
  }

  if (booking.status !== "confirmed") {
    return (
      <div className="page-container tv4-narrow">
        <h1 className="page-title">Vé điện tử</h1>
        <Notice type="error">
          {booking.status === "pending_payment"
            ? "Đơn này chưa được thanh toán nên chưa có vé điện tử."
            : "Đơn này đã bị hủy hoặc hết hạn nên không có vé điện tử."}
        </Notice>
        <div className="tv4-actions">
          {booking.status === "pending_payment" && (
            <Link to={`/payment/${booking._id}`} className="btn btn-primary">Thanh toán ngay</Link>
          )}
          <Link to="/booking-history" className="btn btn-outline">Lịch sử đặt vé</Link>
        </div>
      </div>
    );
  }

  const showtime = booking.showtime || {};
  const payment = booking.payment;

  return (
    <div className="page-container tv4-narrow">
      <h1 className="page-title tv4-no-print">Vé điện tử</h1>
      <div className="tv4-no-print">
        <Notice type="success">
          Thanh toán thành công! Hãy đưa mã QR này cho nhân viên khi vào rạp.
        </Notice>
        {notice && <Notice type={notice.type} onClose={() => setNotice(null)}>{notice.text}</Notice>}
      </div>

      <div className="tv4-ticket">
        <div className="tv4-ticket-top">
          <span className="tv4-ticket-brand">★ MOVIE BOOKING</span>
          <h2 className="tv4-ticket-title">{showtime.movie?.title || "Vé xem phim"}</h2>
          {showtime.cinema?.name && <p>{showtime.cinema.name}</p>}
        </div>

        <div className="tv4-ticket-grid">
          <div>
            <span className="tv4-muted">Giờ chiếu</span>
            <strong>{showtime.startTime ? formatDateTime(showtime.startTime) : "—"}</strong>
          </div>
          <div>
            <span className="tv4-muted">Phòng</span>
            <strong>
              {showtime.room?.name || "—"}
              {showtime.room?.roomType ? ` (${showtime.room.roomType})` : ""}
            </strong>
          </div>
          <div>
            <span className="tv4-muted">Ghế</span>
            <strong>{booking.seats.join(", ")}</strong>
          </div>
          <div>
            <span className="tv4-muted">Tổng tiền</span>
            <strong>{formatPrice(booking.totalAmount)}</strong>
          </div>
          {booking.combos.length > 0 && (
            <div className="tv4-ticket-wide">
              <span className="tv4-muted">Combo</span>
              <strong>{booking.combos.map((c) => `${c.name} × ${c.quantity}`).join(", ")}</strong>
            </div>
          )}
          {booking.discountAmount > 0 && (
            <div>
              <span className="tv4-muted">Mã giảm giá</span>
              <strong>{booking.voucherCode} (-{formatPrice(booking.discountAmount)})</strong>
            </div>
          )}
          {booking.pointsEarned > 0 && (
            <div>
              <span className="tv4-muted">Điểm tích lũy</span>
              <strong>+{booking.pointsEarned} điểm</strong>
            </div>
          )}
          {payment && (
            <>
              <div>
                <span className="tv4-muted">Phương thức</span>
                <strong>{METHOD_LABEL[payment.method] || payment.method}</strong>
              </div>
              <div>
                <span className="tv4-muted">Mã giao dịch</span>
                <strong className="tv4-mono">{payment.transactionCode}</strong>
              </div>
            </>
          )}
        </div>

        <div className="tv4-ticket-code">
          {booking.qrCode && (
            <img src={booking.qrCode} alt={`Mã QR vé ${booking.ticketCode}`} className="tv4-qr" />
          )}
          <span className="tv4-muted">Mã vé</span>
          <strong>{booking.ticketCode}</strong>
          {booking.checkedInAt && (
            <span className="tv4-badge tv4-badge-cancelled">
              Đã soát vé lúc {formatDateTime(booking.checkedInAt)}
            </span>
          )}
        </div>
      </div>

      <div className="tv4-actions tv4-no-print">
        <button type="button" className="btn btn-primary" onClick={() => window.print()}>
          🖨 In vé
        </button>
        <button type="button" className="btn btn-outline" onClick={handleResend} disabled={sending}>
          {sending ? "Đang gửi..." : "✉ Gửi lại email vé"}
        </button>
        <Link to="/booking-history" className="btn btn-outline">Lịch sử đặt vé</Link>
      </div>
    </div>
  );
}

export default Ticket;
