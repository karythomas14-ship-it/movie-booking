// TV4
// Kết quả sau khi VNPay trả khách về; tự hỏi lại server vài lần nếu kết quả chưa về kịp
import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";

import Loading from "../../components/Loading";
import { getBookingById, getErrorMessage } from "../../services/bookingService";
import BookingSteps from "./BookingSteps";
import Notice from "./Notice";
import { VNPAY_RESPONSE_MESSAGE, formatPrice } from "./bookingUtils";
import "../../styles/tv4.css";

const POLL_INTERVAL_MS = 2000;
const MAX_POLLS = 5;

function PaymentResult() {
  const { bookingId } = useParams();
  const [searchParams] = useSearchParams();
  const status = searchParams.get("status") || "";
  const code = searchParams.get("code") || "";

  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    let polls = 0;
    let timer = null;

    const load = async () => {
      try {
        const data = await getBookingById(bookingId);
        if (!active) return;
        setBooking(data);
        setError("");
        const waiting = status === "success" && data.status === "pending_payment";
        if (waiting && polls < MAX_POLLS) {
          polls += 1;
          timer = setTimeout(load, POLL_INTERVAL_MS);
        }
      } catch (err) {
        if (active) setError(getErrorMessage(err, "Không tải được thông tin đơn đặt vé"));
      } finally {
        if (active) setLoading(false);
      }
    };

    load();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [bookingId, status]);

  if (loading) return <Loading text="Đang xác nhận kết quả thanh toán..." />;

  if (!booking) {
    return (
      <div className="page-container tv4-narrow">
        <Notice type="error">{error || "Không tìm thấy đơn đặt vé"}</Notice>
        <Link to="/booking-history" className="btn btn-outline">Lịch sử đặt vé</Link>
      </div>
    );
  }

  const confirmed = booking.status === "confirmed";
  const canRetry = booking.status === "pending_payment";
  const failureMessage =
    status === "invalid"
      ? "Chữ ký giao dịch không hợp lệ, giao dịch bị từ chối."
      : status === "unavailable"
        ? "Giao dịch đã thanh toán nhưng đơn không còn hiệu lực. Vui lòng liên hệ rạp để được hoàn tiền."
        : VNPAY_RESPONSE_MESSAGE[code] || "Thanh toán không thành công.";

  return (
    <div className="page-container tv4-narrow">
      <h1 className="page-title">{confirmed ? "Thanh toán thành công" : "Kết quả thanh toán"}</h1>
      <BookingSteps current={confirmed ? 5 : 4} />

      {confirmed ? (
        <div className="tv4-card">
          <Notice type="success">
            Đơn {booking.ticketCode} đã được thanh toán {formatPrice(booking.totalAmount)}. Vé điện
            tử đã sẵn sàng và email xác nhận đang được gửi tới bạn.
          </Notice>
          {booking.pointsEarned > 0 && (
            <p className="tv4-muted">Bạn nhận được {booking.pointsEarned} điểm thành viên.</p>
          )}
          <div className="tv4-actions">
            <Link to={`/tickets/${booking._id}`} className="btn btn-primary">Xem vé điện tử</Link>
            <Link to="/booking-history" className="btn btn-outline">Lịch sử đặt vé</Link>
          </div>
        </div>
      ) : (
        <div className="tv4-card">
          <Notice type="error">
            {status === "success" && canRetry
              ? "Đang chờ cổng thanh toán xác nhận giao dịch, vui lòng tải lại trang sau ít giây."
              : failureMessage}
          </Notice>
          <div className="tv4-actions">
            {canRetry && (
              <Link to={`/payment/${booking._id}`} className="btn btn-primary">Thử thanh toán lại</Link>
            )}
            <Link to="/booking-history" className="btn btn-outline">Lịch sử đặt vé</Link>
          </div>
        </div>
      )}
    </div>
  );
}

export default PaymentResult;
