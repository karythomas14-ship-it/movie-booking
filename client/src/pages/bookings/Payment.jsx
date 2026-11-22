import React, { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

import Loading from "../../components/Loading";
import { getBookingById, getErrorMessage } from "../../services/bookingService";
import { payMock } from "../../services/paymentService";
import {
  METHOD_LABEL,
  STATUS_LABEL,
  formatCountdown,
  formatDateTime,
  formatPrice,
  secondsUntil,
} from "./bookingUtils";
import "../../styles/tv4.css";

const METHODS = ["mock", "momo", "vnpay", "card"];

function Payment() {
  const { bookingId } = useParams();
  const navigate = useNavigate();

  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [method, setMethod] = useState("mock");
  const [paying, setPaying] = useState(false);
  const [failedInfo, setFailedInfo] = useState(null);
  const [secondsLeft, setSecondsLeft] = useState(0);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const data = await getBookingById(bookingId);
        if (!active) return;
        setBooking(data);
        setSecondsLeft(secondsUntil(data.expiresAt));
      } catch (err) {
        if (active) setError(getErrorMessage(err, "Không tải được đơn đặt vé"));
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [bookingId]);

  useEffect(() => {
    if (!booking || booking.status !== "pending_payment") return undefined;
    const timer = setInterval(() => setSecondsLeft(secondsUntil(booking.expiresAt)), 1000);
    return () => clearInterval(timer);
  }, [booking]);

  const handlePay = async (result) => {
    setPaying(true);
    setError("");
    try {
      const payment = await payMock({ bookingId, method, result });
      if (payment.status === "success") {
        navigate(`/tickets/${bookingId}`, { replace: true });
      } else {
        setFailedInfo(payment);
      }
    } catch (err) {
      setError(getErrorMessage(err, "Thanh toán không thành công"));
      try {
        setBooking(await getBookingById(bookingId));
      } catch {
      }
    } finally {
      setPaying(false);
    }
  };

  if (loading) return <Loading text="Đang tải đơn đặt vé..." />;

  if (!booking) {
    return (
      <div className="page-container tv4-narrow">
        <div className="tv4-alert tv4-alert-error">{error || "Không tìm thấy đơn đặt vé"}</div>
        <Link to="/booking-history" className="btn btn-outline">Lịch sử đặt vé</Link>
      </div>
    );
  }

  const showtime = booking.showtime || {};
  const expired = booking.status === "pending_payment" && secondsLeft <= 0;

  if (failedInfo) {
    return (
      <div className="page-container tv4-narrow">
        <h1 className="page-title">Thanh toán thất bại</h1>
        <div className="tv4-alert tv4-alert-error">
          Giao dịch {failedInfo.transactionCode} không thành công. Đơn đã được hủy và ghế đã được
          nhả lại.
        </div>
        <div className="tv4-actions">
          <Link to="/showtimes" className="btn btn-primary">Đặt lại vé</Link>
          <Link to="/booking-history" className="btn btn-outline">Lịch sử đặt vé</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="page-container tv4-narrow">
      <h1 className="page-title">Thanh toán</h1>

      {error && <div className="tv4-alert tv4-alert-error">{error}</div>}

      <div className="tv4-card">
        <div className="tv4-card-head">
          <h2 className="tv4-card-title">{showtime.movie?.title || "Đơn đặt vé"}</h2>
          <span className={`tv4-badge tv4-badge-${booking.status}`}>
            {STATUS_LABEL[booking.status] || booking.status}
          </span>
        </div>
        {showtime.cinema?.name && <p className="tv4-muted">{showtime.cinema.name}</p>}

        <div className="tv4-row">
          <span className="tv4-muted">Mã vé</span>
          <strong>{booking.ticketCode}</strong>
        </div>
        <div className="tv4-row">
          <span className="tv4-muted">Giờ chiếu</span>
          <span>{showtime.startTime ? formatDateTime(showtime.startTime) : "—"}</span>
        </div>
        <div className="tv4-row">
          <span className="tv4-muted">Phòng</span>
          <span>{showtime.room?.name || "—"}</span>
        </div>
        <div className="tv4-row">
          <span className="tv4-muted">Ghế</span>
          <span className="tv4-chips">
            {booking.seats.map((code) => (
              <span key={code} className="tv4-chip">{code}</span>
            ))}
          </span>
        </div>
        <div className="tv4-row tv4-total">
          <span>Tổng thanh toán</span>
          <strong>{formatPrice(booking.totalAmount)}</strong>
        </div>
      </div>

      {booking.status === "confirmed" && (
        <div className="tv4-card">
          <div className="tv4-alert tv4-alert-success">Đơn này đã được thanh toán.</div>
          <Link to={`/tickets/${booking._id}`} className="btn btn-primary">Xem vé điện tử</Link>
        </div>
      )}

      {(booking.status === "cancelled" || booking.status === "expired" || expired) && (
        <div className="tv4-card">
          <div className="tv4-alert tv4-alert-error">
            {booking.status === "cancelled"
              ? "Đơn này đã bị hủy."
              : "Đơn đã hết hạn thanh toán, ghế đã được nhả lại."}
          </div>
          <Link to="/showtimes" className="btn btn-primary">Đặt lại vé</Link>
        </div>
      )}

      {booking.status === "pending_payment" && !expired && (
        <div className="tv4-card">
          <div className={`tv4-countdown ${secondsLeft <= 60 ? "tv4-countdown-warning" : ""}`}>
            Ghế được giữ còn <strong>{formatCountdown(secondsLeft)}</strong>
          </div>

          <h3 className="tv4-section-title">Phương thức thanh toán (mô phỏng)</h3>
          <div className="tv4-methods">
            {METHODS.map((m) => (
              <label key={m} className={`tv4-method ${method === m ? "active" : ""}`}>
                <input
                  type="radio"
                  name="method"
                  value={m}
                  checked={method === m}
                  onChange={() => setMethod(m)}
                  disabled={paying}
                />
                {METHOD_LABEL[m]}
              </label>
            ))}
          </div>

          <div className="tv4-actions">
            <button
              type="button"
              className="btn btn-primary"
              disabled={paying}
              onClick={() => handlePay("success")}
            >
              {paying ? "Đang xử lý..." : `Thanh toán ${formatPrice(booking.totalAmount)}`}
            </button>
            <button
              type="button"
              className="btn btn-outline"
              disabled={paying}
              onClick={() => handlePay("failed")}
            >
              Giả lập thất bại
            </button>
          </div>
          <p className="tv4-hint">
            Đây là thanh toán mô phỏng, không trừ tiền thật. Nút “Giả lập thất bại” dùng để thử
            luồng thanh toán lỗi.
          </p>
        </div>
      )}
    </div>
  );
}

export default Payment;

