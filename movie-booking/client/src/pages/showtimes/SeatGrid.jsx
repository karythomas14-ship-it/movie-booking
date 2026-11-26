// =====================================================
// TV3 - Lưới ghế (dùng cho trang chọn ghế)
// Mỗi ghế có: row, number, col (cột bắt đầu), span (số cột chiếm - ghế đôi = 2), type, price, state.
// Cột không có ghế hiện thành lối đi; hàng bị bỏ trống giữa chừng hiện thành lối đi ngang.
// state: available | selected | held | booked | locked (người khác đang chọn)
// =====================================================
import React, { useMemo } from "react";
import { SEAT_TYPE_LABEL, formatPrice } from "./showtimeUtils";

// "A" -> 0, "B" -> 1, ..., "AA" -> 26
const rowIndex = (row) =>
  row.split("").reduce((n, ch) => n * 26 + (ch.charCodeAt(0) - 64), 0) - 1;

const STATE_LABEL = {
  selected: "Đang chọn",
  held: "Đang được giữ",
  locked: "Người khác đang chọn",
  booked: "Đã bán",
};

const SeatGrid = ({ seats, onSeatClick }) => {
  const { rows, cols } = useMemo(() => {
    const map = new Map();
    let maxCol = 0;
    seats.forEach((seat) => {
      maxCol = Math.max(maxCol, seat.col + (seat.span || 1) - 1);
      if (!map.has(seat.row)) map.set(seat.row, []);
      map.get(seat.row).push(seat);
    });
    const list = [...map.entries()]
      .map(([row, items]) => ({ row, index: rowIndex(row), seats: items }))
      .sort((a, b) => a.index - b.index);
    return { rows: list, cols: maxCol };
  }, [seats]);

  return (
    <div className="tv3-seat-grid">
      {rows.map((r, i) => {
        const gap = i > 0 ? r.index - rows[i - 1].index - 1 : 0;
        return (
          <React.Fragment key={r.row}>
            {gap > 0 && (
              <div
                className="tv3-row-gap"
                style={{ height: `calc(${gap} * (var(--seat-h) + var(--seat-gap)))` }}
              />
            )}
            <div className="tv3-seat-row">
              <span className="tv3-row-label">{r.row}</span>
              <div
                className="tv3-seat-cells"
                style={{ gridTemplateColumns: `repeat(${cols}, var(--seat-w))` }}
              >
                {r.seats.map((seat) => {
                  const clickable = seat.state === "available" || seat.state === "selected";
                  const title = [
                    `${seat.seatCode} • ${SEAT_TYPE_LABEL[seat.type] || seat.type}`,
                    formatPrice(seat.price),
                    STATE_LABEL[seat.state],
                  ]
                    .filter(Boolean)
                    .join(" • ");
                  return (
                    <button
                      key={seat.seatCode}
                      type="button"
                      className={`tv3-seat ${seat.type} ${seat.state}`}
                      style={{ gridColumn: `${seat.col} / span ${seat.span || 1}` }}
                      disabled={!clickable}
                      title={title}
                      aria-label={title}
                      aria-pressed={seat.state === "selected"}
                      onClick={() => onSeatClick(seat)}
                    >
                      {seat.type === "couple" ? seat.seatCode : seat.number}
                    </button>
                  );
                })}
              </div>
              <span className="tv3-row-label">{r.row}</span>
            </div>
          </React.Fragment>
        );
      })}
    </div>
  );
};

export default SeatGrid;
