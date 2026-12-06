// TV4
// Khung tóm tắt đơn bên cạnh: ghế, combo, giảm giá, tổng tiền
import { formatPrice } from "./bookingUtils";

function OrderSummary({ seats = [], seatsAmount, combos = [], voucherCode, discountAmount = 0, totalAmount, loading = false }) {
  return (
    <div className="tv4-card tv4-summary">
      <h3 className="tv4-section-title">Tóm tắt đơn hàng</h3>
      <div className="tv4-row">
        <span className="tv4-muted">Ghế ({seats.length})</span>
        <span>{seatsAmount === undefined ? "—" : formatPrice(seatsAmount)}</span>
      </div>
      {combos.map((combo) => (
        <div key={combo.comboId} className="tv4-row">
          <span className="tv4-muted">
            {combo.name} × {combo.quantity}
          </span>
          <span>{formatPrice(combo.price * combo.quantity)}</span>
        </div>
      ))}
      {discountAmount > 0 && (
        <div className="tv4-row">
          <span className="tv4-muted">Mã {voucherCode}</span>
          <span className="tv4-discount">-{formatPrice(discountAmount)}</span>
        </div>
      )}
      <div className="tv4-row tv4-total">
        <span>Tổng cộng</span>
        <strong>{loading || totalAmount === undefined ? "..." : formatPrice(totalAmount)}</strong>
      </div>
    </div>
  );
}

export default OrderSummary;
