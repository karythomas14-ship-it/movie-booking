// TV4
// Trang đặt vé 3 bước: xác nhận ghế, chọn combo, nhập voucher
import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";

import { createBooking, getErrorMessage, quoteBooking } from "../../services/bookingService";
import { getActiveCombos } from "../../services/comboService";
import { getAvailableVouchers } from "../../services/voucherService";
import BookingSteps from "./BookingSteps";
import Notice from "./Notice";
import OrderSummary from "./OrderSummary";
import {
  COMBO_CATEGORY_LABEL,
  describeVoucherBenefit,
  formatDateTime,
  formatPrice,
  selectionToItems,
} from "./bookingUtils";
import "../../styles/tv4.css";

const MAX_PER_COMBO = 10;
const MAX_TOTAL_COMBO = 20;
const LAST_WIZARD_STEP = 3;

function Booking() {
  const navigate = useNavigate();
  const { state } = useLocation();

  const showtimeId = state?.showtimeId;
  const seats = useMemo(() => state?.seats || [], [state]);
  const showtime = state?.showtime || {};
  const hasSelection = Boolean(showtimeId) && seats.length > 0;

  const [step, setStep] = useState(1);
  const [combos, setCombos] = useState([]);
  const [combosLoading, setCombosLoading] = useState(true);
  const [selection, setSelection] = useState({});
  const [voucherInput, setVoucherInput] = useState("");
  const [appliedCode, setAppliedCode] = useState("");
  const [voucherError, setVoucherError] = useState("");
  const [availableVouchers, setAvailableVouchers] = useState([]);
  const [quote, setQuote] = useState(null);
  const [quoting, setQuoting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const items = useMemo(() => selectionToItems(selection), [selection]);
  const totalComboItems = items.reduce((sum, item) => sum + item.quantity, 0);

  useEffect(() => {
    if (!hasSelection) return undefined;
    let active = true;
    getActiveCombos()
      .then((data) => active && setCombos(data))
      .catch(() => active && setCombos([]))
      .finally(() => active && setCombosLoading(false));
    getAvailableVouchers()
      .then((data) => active && setAvailableVouchers(data))
      .catch(() => active && setAvailableVouchers([]));
    return () => {
      active = false;
    };
  }, [hasSelection]);

  useEffect(() => {
    if (!hasSelection) return undefined;
    let active = true;
    const timer = setTimeout(async () => {
      setQuoting(true);
      try {
        const data = await quoteBooking({
          showtimeId,
          seats,
          combos: items,
          voucherCode: appliedCode,
        });
        if (!active) return;
        setQuote(data);
        setError("");
      } catch (err) {
        if (!active) return;
        if (appliedCode) {
          setVoucherError(getErrorMessage(err, "Mã giảm giá không hợp lệ"));
          setAppliedCode("");
        } else {
          setError(getErrorMessage(err, "Không tính được giá đơn hàng"));
        }
      } finally {
        if (active) setQuoting(false);
      }
    }, 250);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [hasSelection, showtimeId, seats, items, appliedCode]);

  if (!hasSelection) {
    return (
      <div className="page-container tv4-narrow">
        <h1 className="page-title">Đặt vé xem phim</h1>
        <div className="tv4-alert">Bạn chưa chọn ghế nào. Hãy chọn suất chiếu và ghế trước.</div>
        <Link to="/showtimes" className="btn btn-primary">Chọn suất chiếu</Link>
      </div>
    );
  }

  const changeQuantity = (comboId, delta) => {
    setSelection((current) => {
      const next = Math.max(0, Math.min(MAX_PER_COMBO, (current[comboId] || 0) + delta));
      if (delta > 0 && totalComboItems >= MAX_TOTAL_COMBO) return current;
      return { ...current, [comboId]: next };
    });
  };

  const applyVoucher = (code) => {
    const normalized = String(code || "").trim().toUpperCase();
    if (!normalized) {
      setVoucherError("Vui lòng nhập mã giảm giá");
      return;
    }
    setVoucherError("");
    setVoucherInput(normalized);
    setAppliedCode(normalized);
  };

  const removeVoucher = () => {
    setAppliedCode("");
    setVoucherInput("");
    setVoucherError("");
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    setError("");
    try {
      const booking = await createBooking({
        showtimeId,
        seats,
        combos: items,
        voucherCode: appliedCode,
      });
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

  const voucherApplied = Boolean(quote?.voucher) && appliedCode === quote.voucher.code;

  return (
    <div className="page-container">
      <h1 className="page-title">Đặt vé xem phim</h1>
      <BookingSteps current={step} />

      {error && <Notice type="error" onClose={() => setError("")}>{error}</Notice>}

      <div className="tv4-wizard">
        <div className="tv4-wizard-main">
          {step === 1 && (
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
              <p className="tv4-hint">
                Ghế chỉ được giữ trong 10 phút sau khi bạn bấm “Tiếp tục thanh toán” ở bước cuối.
              </p>
              <div className="tv4-actions">
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => navigate(`/showtimes/${showtimeId}/seats`)}
                >
                  ← Chọn lại ghế
                </button>
                <button type="button" className="btn btn-primary" onClick={() => setStep(2)}>
                  Tiếp tục chọn combo →
                </button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="tv4-card">
              <h2 className="tv4-card-title">Combo bắp nước</h2>
              <p className="tv4-muted">Chọn thêm bắp nước cho buổi xem phim (có thể bỏ qua).</p>
              {combosLoading ? (
                <div className="tv4-empty">Đang tải danh sách combo...</div>
              ) : combos.length === 0 ? (
                <div className="tv4-empty">Hiện chưa có combo nào được bán.</div>
              ) : (
                <div className="tv4-combo-grid">
                  {combos.map((combo) => {
                    const quantity = selection[combo._id] || 0;
                    return (
                      <div key={combo._id} className={`tv4-combo ${quantity > 0 ? "active" : ""}`}>
                        {combo.imageUrl && (
                          <img src={combo.imageUrl} alt={combo.name} className="tv4-combo-image" />
                        )}
                        <div className="tv4-combo-body">
                          <span className="tv4-combo-tag">
                            {COMBO_CATEGORY_LABEL[combo.category] || combo.category}
                          </span>
                          <strong>{combo.name}</strong>
                          {combo.description && <span className="tv4-muted">{combo.description}</span>}
                          <span className="tv4-combo-price">{formatPrice(combo.price)}</span>
                        </div>
                        <div className="tv4-qty">
                          <button
                            type="button"
                            onClick={() => changeQuantity(combo._id, -1)}
                            disabled={quantity === 0}
                            aria-label={`Giảm ${combo.name}`}
                          >
                            −
                          </button>
                          <span>{quantity}</span>
                          <button
                            type="button"
                            onClick={() => changeQuantity(combo._id, 1)}
                            disabled={quantity >= MAX_PER_COMBO || totalComboItems >= MAX_TOTAL_COMBO}
                            aria-label={`Tăng ${combo.name}`}
                          >
                            +
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
              <div className="tv4-actions">
                <button type="button" className="btn btn-outline" onClick={() => setStep(1)}>
                  ← Quay lại
                </button>
                <button type="button" className="btn btn-primary" onClick={() => setStep(3)}>
                  {items.length === 0 ? "Bỏ qua, nhập mã giảm giá →" : "Tiếp tục →"}
                </button>
              </div>
            </div>
          )}

          {step === LAST_WIZARD_STEP && (
            <div className="tv4-card">
              <h2 className="tv4-card-title">Mã giảm giá</h2>
              <p className="tv4-muted">Nhập mã hoặc chọn một mã khả dụng bên dưới.</p>

              <div className="tv4-voucher-form">
                <input
                  type="text"
                  className="tv4-input"
                  placeholder="Nhập mã giảm giá"
                  value={voucherInput}
                  maxLength={30}
                  onChange={(event) => setVoucherInput(event.target.value.toUpperCase())}
                  onKeyDown={(event) => event.key === "Enter" && applyVoucher(voucherInput)}
                  disabled={voucherApplied}
                />
                {voucherApplied ? (
                  <button type="button" className="btn btn-outline" onClick={removeVoucher}>
                    Bỏ mã
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => applyVoucher(voucherInput)}
                    disabled={quoting}
                  >
                    Áp dụng
                  </button>
                )}
              </div>

              {voucherError && <div className="tv4-alert tv4-alert-error">{voucherError}</div>}
              {voucherApplied && (
                <div className="tv4-alert tv4-alert-success">
                  Đã áp dụng mã {quote.voucher.code}: giảm {formatPrice(quote.discountAmount)}.
                </div>
              )}

              {availableVouchers.length > 0 && (
                <>
                  <h3 className="tv4-section-title">Mã khả dụng</h3>
                  <div className="tv4-voucher-list">
                    {availableVouchers.map((voucher) => (
                      <button
                        type="button"
                        key={voucher._id}
                        className={`tv4-voucher ${appliedCode === voucher.code ? "active" : ""}`}
                        onClick={() => applyVoucher(voucher.code)}
                        disabled={voucherApplied && appliedCode !== voucher.code}
                      >
                        <strong>{voucher.code}</strong>
                        <span>{voucher.description || describeVoucherBenefit(voucher)}</span>
                        <span className="tv4-muted">{describeVoucherBenefit(voucher)}</span>
                      </button>
                    ))}
                  </div>
                </>
              )}

              <div className="tv4-actions">
                <button type="button" className="btn btn-outline" onClick={() => setStep(2)} disabled={submitting}>
                  ← Quay lại
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleSubmit}
                  disabled={submitting || quoting || !quote}
                >
                  {submitting ? "Đang giữ ghế..." : "Tiếp tục thanh toán →"}
                </button>
              </div>
            </div>
          )}
        </div>

        <OrderSummary
          seats={seats}
          seatsAmount={quote?.seatTotal}
          combos={quote?.combos || []}
          voucherCode={quote?.voucher?.code}
          discountAmount={quote?.discountAmount || 0}
          totalAmount={quote?.totalAmount}
          loading={quoting && !quote}
        />
      </div>
    </div>
  );
}

export default Booking;
