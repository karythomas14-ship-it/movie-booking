import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";

import Loading from "../../components/Loading";
import { useAuth } from "../../contexts/AuthContext";
import { getErrorMessage, getShowtimeSeats } from "../../services/showtimeService";
import { formatDateTime, formatPrice } from "./showtimeUtils";
import "../../styles/tv3.css";

const MAX_SELECTED_SEATS = 8;
const REFRESH_INTERVAL_MS = 15000;

const STATUS_LABEL = { held: "Đang được giữ", booked: "Đã đặt" };

function SeatMap() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { isAuthenticated } = useAuth();

  const [data, setData] = useState(null);
  const [selected, setSelected] = useState([]); // mảng seatCode
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadSeats = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      try {
        const result = await getShowtimeSeats(id);
        setData(result);
        setError("");

        // Bỏ khỏi danh sách chọn những ghế vừa bị người khác đặt/giữ
        const availableCodes = new Set(
          result.seats.filter((s) => s.status === "available").map((s) => s.seatCode)
        );
        setSelected((current) => {
          const kept = current.filter((code) => availableCodes.has(code));
          if (kept.length !== current.length) {
            setNotice("Một số ghế bạn chọn vừa có người khác đặt, vui lòng chọn lại.");
          }
          return kept;
        });
      } catch (err) {
        setError(getErrorMessage(err, "Không tải được sơ đồ ghế"));
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [id]
  );

  useEffect(() => {
    loadSeats();
    // Tự làm mới định kỳ để thấy ghế người khác vừa đặt
    const timer = setInterval(() => loadSeats(true), REFRESH_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [loadSeats]);

  // Nhóm ghế theo hàng, sắp xếp A -> Z và số ghế tăng dần
  const rows = useMemo(() => {
    if (!data) return [];
    const map = new Map();
    data.seats.forEach((seat) => {
      if (!map.has(seat.row)) map.set(seat.row, []);
      map.get(seat.row).push(seat);
    });
    return [...map.entries()]
      .sort(([a], [b]) => a.length - b.length || a.localeCompare(b))
      .map(([row, seats]) => [row, seats.sort((x, y) => x.number - y.number)]);
  }, [data]);

  const seatByCode = useMemo(
    () => new Map((data?.seats || []).map((seat) => [seat.seatCode, seat])),
    [data]
  );

  const totalAmount = selected.reduce((sum, code) => sum + (seatByCode.get(code)?.price || 0), 0);

  const bookable =
    data && data.status === "active" && new Date(data.startTime).getTime() > Date.now();

  const toggleSeat = (seat) => {
    if (seat.status !== "available" || !bookable) return;
    setNotice("");
    setSelected((current) => {
      if (current.includes(seat.seatCode)) {
        return current.filter((code) => code !== seat.seatCode);
      }
      if (current.length >= MAX_SELECTED_SEATS) {
        setNotice(`Bạn chỉ được chọn tối đa ${MAX_SELECTED_SEATS} ghế.`);
        return current;
      }
      return [...current, seat.seatCode];
    });
  };

  const handleContinue = () => {
    if (selected.length === 0) return;

    if (!isAuthenticated) {
      navigate("/login", { state: { from: location } });
      return;
    }

    // Chuyển sang trang đặt vé của TV4. Giá cuối cùng do server tính lại.
    navigate("/booking", {
      state: {
        showtimeId: id,
        seats: selected,
        totalAmount,
        showtime: {
          movie: data.movie,
          cinema: data.cinema,
          room: data.room,
          startTime: data.startTime,
        },
      },
    });
  };

  if (loading) return <Loading text="Đang tải sơ đồ ghế..." />;

  if (error && !data) {
    return (
      <div className="page-container">
        <div className="tv3-alert tv3-alert-error">{error}</div>
        <button type="button" className="btn btn-outline" onClick={() => navigate("/showtimes")}>
          ← Quay lại lịch chiếu
        </button>
      </div>
    );
  }

  return (
    <div className="page-container">
      <h1 className="page-title">Chọn ghế</h1>

      {error && <div className="tv3-alert tv3-alert-error">{error}</div>}
      {notice && <div className="tv3-alert">{notice}</div>}
      {!bookable && (
        <div className="tv3-alert tv3-alert-error">
          Suất chiếu này đã hủy hoặc đã bắt đầu, không thể đặt vé.
        </div>
      )}

      <div className="tv3-seat-page">
        <div className="tv3-seat-panel">
          <div className="tv3-screen" />
          <p className="tv3-screen-label">MÀN HÌNH</p>

          <div className="tv3-seat-scroll">
            <div className="tv3-seat-grid">
              {rows.map(([row, seats]) => (
                <div key={row} className="tv3-seat-row">
                  <span className="tv3-row-label">{row}</span>
                  {seats.map((seat) => {
                    const isSelected = selected.includes(seat.seatCode);
                    const classes = [
                      "tv3-seat",
                      seat.type === "vip" ? "vip" : "",
                      isSelected ? "selected" : seat.status !== "available" ? seat.status : "",
                    ]
                      .join(" ")
                      .trim();

                    return (
                      <button
                        key={seat.seatCode}
                        type="button"
                        className={classes}
                        disabled={seat.status !== "available" || !bookable}
                        onClick={() => toggleSeat(seat)}
                        aria-pressed={isSelected}
                        title={`${seat.seatCode} • ${seat.type === "vip" ? "VIP" : "Thường"} • ${formatPrice(
                          seat.price
                        )}${STATUS_LABEL[seat.status] ? ` • ${STATUS_LABEL[seat.status]}` : ""}`}
                      >
                        {seat.number}
                      </button>
                    );
                  })}
                  <span className="tv3-row-label">{row}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="tv3-legend">
            <span><button type="button" className="tv3-seat" tabIndex={-1} /> Ghế thường</span>
            <span><button type="button" className="tv3-seat vip" tabIndex={-1} /> Ghế VIP</span>
            <span><button type="button" className="tv3-seat selected" tabIndex={-1} /> Đang chọn</span>
            <span><button type="button" className="tv3-seat held" tabIndex={-1} /> Đang được giữ</span>
            <span><button type="button" className="tv3-seat booked" tabIndex={-1} /> Đã đặt</span>
          </div>
        </div>

        <aside className="tv3-summary">
          <h3>{data.movie?.title || "Suất chiếu"}</h3>
          <p className="tv3-muted">{data.cinema?.name}</p>

          <div className="tv3-summary-row">
            <span className="tv3-muted">Phòng</span>
            <span>{data.room?.name}{data.room?.roomType ? ` (${data.room.roomType})` : ""}</span>
          </div>
          <div className="tv3-summary-row">
            <span className="tv3-muted">Giờ chiếu</span>
            <span>{formatDateTime(data.startTime)}</span>
          </div>
          <div className="tv3-summary-row">
            <span className="tv3-muted">Ghế trống</span>
            <span>{data.summary.available}/{data.summary.total}</span>
          </div>

          <div className="tv3-summary-row">
            <span className="tv3-muted">Ghế đã chọn</span>
            <span>{selected.length}/{MAX_SELECTED_SEATS}</span>
          </div>
          <div className="tv3-chosen-seats">
            {selected.length === 0 ? (
              <span className="tv3-muted">Chưa chọn ghế nào</span>
            ) : (
              selected.map((code) => <span key={code} className="tv3-chip">{code}</span>)
            )}
          </div>

          <div className="tv3-summary-row tv3-summary-total">
            <span>Tạm tính</span>
            <strong>{formatPrice(totalAmount)}</strong>
          </div>

          <button
            type="button"
            className="btn btn-primary"
            style={{ width: "100%", marginTop: 16 }}
            disabled={selected.length === 0 || !bookable}
            onClick={handleContinue}
          >
            {isAuthenticated ? "Tiếp tục đặt vé" : "Đăng nhập để đặt vé"}
          </button>
        </aside>
      </div>
    </div>
  );
}

export default SeatMap;