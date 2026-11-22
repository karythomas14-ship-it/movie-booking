import React, { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";

import { createBooking, getErrorMessage } from "../../services/bookingService";
import { formatDateTime, formatPrice } from "./bookingUtils";
import "../../styles/tv4.css";

function Booking() {
  const navigate = useNavigate();
  const { state } = useLocation();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const showtimeId = state?.showtimeId;
  const seats = state?.seats || [];
  const showtime = state?.showtime || {};

  if (!showtimeId || seats.length === 0) {
    return (
      <div className="page-container tv4-narrow">
        <h1 className="page-title">Đặt vé xem phim</h1>
        <div className="tv4-alert">Bạn chưa chọn ghế nào. Hãy chọn suất chiếu và ghế trước.</div>
        <Link to="/showtimes" className="btn btn-primary">Chọn suất chiếu</Link>
      </div>
    );
  }

  const handleConfirm = async () => {
    setSubmitting(true);
    setError("");
    try {
      const booking = await createBooking({ showtimeId, seats });
      navigate(`/payment/${booking.bookingId}`, { replace: true });
    } catch (err) {
      setError(
        err?.response?.status === 409
          ? "Một hoặc nhiều ghế vừa có người khác đặt. Vui lòng quay lại chọn ghế khác."
          : getErrorMessage(err, "Không tạo được đơn đặt vé")
      );
      setSubmitting(false);
    }
  };

  return (
    <div className="page-container tv4-narrow">
      <h1 className="page-title">Xác nhận đặt vé</h1>

      {error && <div className="tv4-alert tv4-alert-error">{error}</div>}

      <div className="tv4-card">
        <h2 className="tv4-card-title">{showtime.movie?.title || "Suất chiếu"}</h2>
        {showtime.cinema?.name && <p className="tv4-muted">{showtime.cinema.name}</p>}

        <div className="tv4-row">
          <span className="tv4-muted">Phòng</span>
          <span>
            {showtime.room?.name || "—"}
            {showtime.room?.roomType ? ` (${showtime.room.roomType})` : ""}
          </span>
        </div>
        <div className="tv4-row">
          <span className="tv4-muted">Giờ chiếu</span>
          <span>{showtime.startTime ? formatDateTime(showtime.startTime) : "—"}</span>
        </div>
        <div className="tv4-row">
          <span className="tv4-muted">Ghế ({seats.length})</span>
          <span className="tv4-chips">
            {seats.map((code) => (
              <span key={code} className="tv4-chip">{code}</span>
            ))}
          </span>
        </div>
        <div className="tv4-row tv4-total">
          <span>Tạm tính</span>
          <strong>{formatPrice(state.totalAmount)}</strong>
        </div>
        <p className="tv4-hint">
          Giá cuối cùng do hệ thống tính lại khi tạo đơn. Ghế được giữ trong 10 phút để bạn
          thanh toán.
        </p>

        <div className="tv4-actions">
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => navigate(`/showtimes/${showtimeId}/seats`)}
            disabled={submitting}
          >
            ← Chọn lại ghế
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleConfirm}
            disabled={submitting}
          >
            {submitting ? "Đang giữ ghế..." : "Xác nhận & giữ ghế"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default Booking;
