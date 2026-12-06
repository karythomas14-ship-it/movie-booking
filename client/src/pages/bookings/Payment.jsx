// TV4
// Trang thanh toán: đếm ngược 10 phút, chọn VNPay hay mock
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

import Loading from "../../components/Loading";
import { getBookingById, getErrorMessage } from "../../services/bookingService";
import { createVnpayPayment, getPaymentConfig, payMock } from "../../services/paymentService";
import BookingSteps from "./BookingSteps";
import Notice from "./Notice";
import {
  METHOD_LABEL,
  STATUS_LABEL,
  formatCountdown,
  formatDateTime,
  formatPrice,
  secondsUntil,
} from "./bookingUtils";
import "../../styles/tv4.css";

const MOCK_METHODS = ["mock", "momo", "card"];

const VNPAY_BANKS = [
  { value: "", label: "Chọn phương thức tại cổng VNPay" },
  { value: "VNPAYQR", label: "Quét mã QR bằng ứng dụng ngân hàng" },
  { value: "VNBANK", label: "Thẻ ATM / Tài khoản nội địa" },
  { value: "INTCARD", label: "Thẻ quốc tế (Visa, Master, JCB)" },
];

function Payment() {
  const { bookingId } = useParams();
  const navigate = useNavigate();

  const [booking, setBooking] = useState(null);
  const [config, setConfig] = useState({ vnpayEnabled: false, mockEnabled: true });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [method, setMethod] = useState("vnpay");
  const [bankCode, setBankCode] = useState("");
  const [paying, setPaying] = useState(false);
  const [failedInfo, setFailedInfo] = useState(null);
  const [secondsLeft, setSecondsLeft] = useState(0);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [data, paymentConfig] = await Promise.all([
          getBookingById(bookingId),
          getPaymentConfig().catch(() => ({ vnpayEnabled: false, mockEnabled: true })),
        ]);
        if (!active) return;
        setBooking(data);
        setConfig(paymentConfig);
        setMethod(paymentConfig.vnpayEnabled ? "vnpay" : "mock");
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

  const refreshBooking = async () => {
    try {
      setBooking(await getBookingById(bookingId));
    } catch {
      return;
    }
  };

  const handleVnpay = async () => {
    setPaying(true);
    setError("");
    try {
      const { paymentUrl } = await createVnpayPayment({ bookingId, bankCode });
      window.location.assign(paymentUrl);
    } catch (err) {
      setError(getErrorMessage(err, "Không tạo được liên kết thanh toán VNPay"));
      await refreshBooking();
      setPaying(false);
    }
  };

  const handleMock = async (result) => {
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
      await refreshBooking();
    } finally {
      setPaying(false);
    }
  };

  if (loading) return <Loading text="Đang tải đơn đặt vé..." />;

  if (!booking) {
    return (
      <div className="page-container tv4-narrow">
        <Notice type="error">{error || "Không tìm thấy đơn đặt vé"}</Notice>
        <Link to="/booking-history" className="btn btn-outline">Lịch sử đặt vé</Link>
      </div>
    );
  }

  const showtime = booking.showtime || {};
  const expired = booking.status === "pending_payment" && secondsLeft <= 0;
  const noMethodAvailable = !config.vnpayEnabled && !config.mockEnabled;

  if (failedInfo) {
    return (
      <div className="page-container tv4-narrow">
        <h1 className="page-title">Thanh toán thất bại</h1>
        <Notice type="error">
          Giao dịch {failedInfo.transactionCode} không thành công. Đơn đã được hủy và ghế đã được
          nhả lại.
        </Notice>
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
      <BookingSteps current={4} />

      {error && <Notice type="error" onClose={() => setError("")}>{error}</Notice>}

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
        <div className="tv4-row">
          <span className="tv4-muted">Tiền ghế</span>
          <span>{formatPrice(booking.seatsAmount)}</span>
        </div>
        {booking.combos.map((combo) => (
          <div key={combo.comboId || combo.name} className="tv4-row">
            <span className="tv4-muted">{combo.name} × {combo.quantity}</span>
            <span>{formatPrice(combo.price * combo.quantity)}</span>
          </div>
        ))}
        {booking.discountAmount > 0 && (
          <div className="tv4-row">
            <span className="tv4-muted">Mã giảm giá {booking.voucherCode}</span>
            <span className="tv4-discount">-{formatPrice(booking.discountAmount)}</span>
          </div>
        )}
        <div className="tv4-row tv4-total">
          <span>Tổng thanh toán</span>
          <strong>{formatPrice(booking.totalAmount)}</strong>
        </div>
      </div>

      {booking.status === "confirmed" && (
        <div className="tv4-card">
          <Notice type="success">Đơn này đã được thanh toán.</Notice>
          <Link to={`/tickets/${booking._id}`} className="btn btn-primary">Xem vé điện tử</Link>
        </div>
      )}

      {(booking.status === "cancelled" || booking.status === "expired" || expired) && (
        <div className="tv4-card">
          <Notice type="error">
            {booking.status === "cancelled"
              ? "Đơn này đã bị hủy."
              : "Đơn đã hết hạn thanh toán, ghế đã được nhả lại."}
          </Notice>
          <Link to="/showtimes" className="btn btn-primary">Đặt lại vé</Link>
        </div>
      )}

      {booking.status === "pending_payment" && !expired && (
        <div className="tv4-card">
          <div className={`tv4-countdown ${secondsLeft <= 60 ? "tv4-countdown-warning" : ""}`}>
            Ghế được giữ còn <strong>{formatCountdown(secondsLeft)}</strong>
          </div>

          {noMethodAvailable && (
            <Notice type="error">Hiện chưa có phương thức thanh toán nào khả dụng.</Notice>
          )}

          <h3 className="tv4-section-title">Phương thức thanh toán</h3>
          <div className="tv4-methods">
            {config.vnpayEnabled && (
              <label className={`tv4-method ${method === "vnpay" ? "active" : ""}`}>
                <input
                  type="radio"
                  name="method"
                  value="vnpay"
                  checked={method === "vnpay"}
                  onChange={() => setMethod("vnpay")}
                  disabled={paying}
                />
                {METHOD_LABEL.vnpay} (môi trường thử nghiệm)
              </label>
            )}
            {config.mockEnabled &&
              MOCK_METHODS.map((m) => (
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

          {method === "vnpay" && config.vnpayEnabled && (
            <>
              <select
                className="tv4-input tv4-select"
                value={bankCode}
                onChange={(event) => setBankCode(event.target.value)}
                disabled={paying}
              >
                {VNPAY_BANKS.map((bank) => (
                  <option key={bank.value} value={bank.value}>{bank.label}</option>
                ))}
              </select>
              <div className="tv4-actions">
                <button type="button" className="btn btn-primary" disabled={paying} onClick={handleVnpay}>
                  {paying ? "Đang chuyển tới VNPay..." : `Thanh toán ${formatPrice(booking.totalAmount)} qua VNPay`}
                </button>
              </div>
              <p className="tv4-hint">
                Bạn sẽ được chuyển sang cổng thanh toán thử nghiệm của VNPay. Không dùng thẻ thật.
              </p>
            </>
          )}

          {method !== "vnpay" && config.mockEnabled && (
            <>
              <div className="tv4-actions">
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={paying}
                  onClick={() => handleMock("success")}
                >
                  {paying ? "Đang xử lý..." : `Thanh toán ${formatPrice(booking.totalAmount)}`}
                </button>
                <button
                  type="button"
                  className="btn btn-outline"
                  disabled={paying}
                  onClick={() => handleMock("failed")}
                >
                  Giả lập thất bại
                </button>
              </div>
              <p className="tv4-hint">
                Đây là thanh toán mô phỏng, không trừ tiền thật. Nút “Giả lập thất bại” dùng để thử
                luồng thanh toán lỗi.
              </p>
            </>
          )}
        </div>
      )}
    </div>
  );
}

export default Payment;
