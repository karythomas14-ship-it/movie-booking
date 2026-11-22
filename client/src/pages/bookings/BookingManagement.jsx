import React, { useCallback, useEffect, useState } from "react";

import Loading from "../../components/Loading";
import {
  cancelBooking,
  getAllBookings,
  getErrorMessage,
} from "../../services/bookingService";
import { STATUS_LABEL, formatDateTime, formatPrice } from "./bookingUtils";
import "../../styles/tv4.css";

function BookingManagement() {
  const [bookings, setBookings] = useState([]);
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setBookings(await getAllBookings({ status }));
      setError("");
    } catch (err) {
      setError(getErrorMessage(err, "Không tải được danh sách đơn"));
    } finally {
      setLoading(false);
    }
  }, [status]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCancel = async (booking) => {
    if (!window.confirm(`Hủy đơn ${booking.ticketCode}? Ghế sẽ được nhả lại.`)) return;
    setBusyId(booking._id);
    setError("");
    setMessage("");
    try {
      await cancelBooking(booking._id);
      setMessage(`Đã hủy đơn ${booking.ticketCode}.`);
      await load();
    } catch (err) {
      setError(getErrorMessage(err, "Không hủy được đơn"));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="page-container">
      <h1 className="page-title">Quản lý đơn đặt vé</h1>

      <div className="tv4-filters">
        <select value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">Tất cả trạng thái</option>
          {Object.entries(STATUS_LABEL).map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
        <button type="button" className="btn btn-outline" onClick={load}>Làm mới</button>
      </div>

      {error && <div className="tv4-alert tv4-alert-error">{error}</div>}
      {message && <div className="tv4-alert tv4-alert-success">{message}</div>}

      {loading ? (
        <Loading text="Đang tải danh sách đơn..." />
      ) : bookings.length === 0 ? (
        <div className="tv4-empty">Không có đơn đặt vé nào.</div>
      ) : (
        <div className="tv4-table-wrap">
          <table className="tv4-table">
            <thead>
              <tr>
                <th>Mã vé</th>
                <th>Khách hàng</th>
                <th>Phim / Suất chiếu</th>
                <th>Ghế</th>
                <th>Tổng tiền</th>
                <th>Trạng thái</th>
                <th>Ngày đặt</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {bookings.map((booking) => {
                const showtime = booking.showtime || {};
                const cancellable = ["pending_payment", "confirmed"].includes(booking.status);
                return (
                  <tr key={booking._id}>
                    <td><strong>{booking.ticketCode}</strong></td>
                    <td>
                      {booking.user?.fullName || booking.userId}
                      {booking.user?.email && <div className="tv4-muted">{booking.user.email}</div>}
                    </td>
                    <td>
                      {showtime.movie?.title || "—"}
                      <div className="tv4-muted">
                        {showtime.startTime ? formatDateTime(showtime.startTime) : ""}
                      </div>
                    </td>
                    <td>{booking.seats.join(", ")}</td>
                    <td>{formatPrice(booking.totalAmount)}</td>
                    <td>
                      <span className={`tv4-badge tv4-badge-${booking.status}`}>
                        {STATUS_LABEL[booking.status] || booking.status}
                      </span>
                    </td>
                    <td>{formatDateTime(booking.createdAt)}</td>
                    <td>
                      {cancellable && (
                        <button
                          type="button"
                          className="btn btn-outline"
                          disabled={busyId === booking._id}
                          onClick={() => handleCancel(booking)}
                        >
                          Hủy
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default BookingManagement;

