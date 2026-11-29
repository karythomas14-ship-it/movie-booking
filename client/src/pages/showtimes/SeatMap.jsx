import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";

import Loading from "../../components/Loading";
import { useAuth } from "../../contexts/AuthContext";
import { getErrorMessage, getShowtimeSeats } from "../../services/showtimeService";
import SeatGrid from "./SeatGrid";
import useSeatRealtime from "./useSeatRealtime";
import { SEAT_TYPE_LABEL, formatCountdown, formatDateTime, formatPrice } from "./showtimeUtils";
import "../../styles/tv3.css";

const MAX_SELECTED_SEATS = 8;
const POLL_OFFLINE_MS = 15000; // chưa có realtime: tải lại mỗi 15 giây
const POLL_ONLINE_MS = 60000; // có realtime: chỉ tải lại thỉnh thoảng để đồng bộ phòng hờ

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

  // Đếm ngược thời gian giữ ghế tạm: bắt đầu khi chọn ghế đầu tiên, hết giờ thì bỏ chọn
  const [deadline, setDeadline] = useState(null);
  const [now, setNow] = useState(() => Date.now());

  const selectedRef = useRef(selected);
  const ttlRef = useRef(300);
  useEffect(() => {
    selectedRef.current = selected;
  }, [selected]);

  // Cập nhật danh sách ghế chọn + đồng bộ bộ đếm ngược
  const updateSelection = useCallback((next) => {
    setSelected(next);
    selectedRef.current = next;
    const t = Date.now();
    setNow(t);
    setDeadline((current) => (next.length === 0 ? null : current ?? t + ttlRef.current * 1000));
  }, []);

  // Ghế đổi trạng thái thật (từ Socket.IO)
  const handleStatus = useCallback(
    (seatCodes, status) => {
      const codes = new Set(seatCodes);
      setData((prev) =>
        prev
          ? { ...prev, seats: prev.seats.map((s) => (codes.has(s.seatCode) ? { ...s, status } : s)) }
          : prev
      );
      if (status !== "available") {
        const kept = selectedRef.current.filter((c) => !codes.has(c));
        if (kept.length !== selectedRef.current.length) {
          updateSelection(kept);
          setNotice("Một số ghế bạn chọn vừa có người khác đặt, vui lòng chọn lại.");
        }
      }
    },
    [updateSelection]
  );

  const handleShowtimeStatus = useCallback(
    (status) => {
      setData((prev) => (prev ? { ...prev, status } : prev));
      if (status !== "active") {
        updateSelection([]);
        setNotice("Suất chiếu này vừa bị hủy.");
      }
    },
    [updateSelection]
  );

  const handleLockRejected = useCallback(
    (seatCode, message) => {
      updateSelection(selectedRef.current.filter((c) => c !== seatCode));
      setNotice(message || `Ghế ${seatCode} đang được người khác chọn.`);
    },
    [updateSelection]
  );

  const { connected, lockedByOthers, ttlSeconds, lockSeat, unlockSeat } = useSeatRealtime(id, {
    selected,
    onStatus: handleStatus,
    onShowtimeStatus: handleShowtimeStatus,
    onLockRejected: handleLockRejected,
  });

  useEffect(() => {
    ttlRef.current = ttlSeconds;
  }, [ttlSeconds]);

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
        const kept = selectedRef.current.filter((code) => availableCodes.has(code));
        if (kept.length !== selectedRef.current.length) {
          updateSelection(kept);
          setNotice("Một số ghế bạn chọn vừa có người khác đặt, vui lòng chọn lại.");
        }
      } catch (err) {
        setError(getErrorMessage(err, "Không tải được sơ đồ ghế"));
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [id, updateSelection]
  );

  useEffect(() => {
    loadSeats();
  }, [loadSeats]);

  useEffect(() => {
    const timer = setInterval(() => loadSeats(true), connected ? POLL_ONLINE_MS : POLL_OFFLINE_MS);
    return () => clearInterval(timer);
  }, [loadSeats, connected]);

  // Bộ đếm ngược mỗi giây; hết giờ thì nhả hết ghế đang chọn
  useEffect(() => {
    if (!deadline) return undefined;
    const timer = setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (t >= deadline) {
        selectedRef.current.forEach((code) => unlockSeat(code));
        updateSelection([]);
        setNotice("Đã hết thời gian giữ ghế tạm thời, vui lòng chọn lại ghế.");
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [deadline, unlockSeat, updateSelection]);

  const secondsLeft = deadline ? Math.max(0, Math.ceil((deadline - now) / 1000)) : 0;

  const selectedSet = useMemo(() => new Set(selected), [selected]);

  // Ghế kèm trạng thái hiển thị: đã chọn > đã đặt/giữ > người khác đang chọn > trống
  const gridSeats = useMemo(
    () =>
      (data?.seats || []).map((seat) => {
        let state = seat.status;
        if (selectedSet.has(seat.seatCode)) state = "selected";
        else if (seat.status === "available" && lockedByOthers.has(seat.seatCode)) state = "locked";
        return { ...seat, state };
      }),
    [data, selectedSet, lockedByOthers]
  );

  const seatByCode = useMemo(
    () => new Map((data?.seats || []).map((seat) => [seat.seatCode, seat])),
    [data]
  );

  // Giá thấp nhất của từng loại ghế để hiện ở chú thích
  const priceByType = useMemo(() => {
    const result = {};
    (data?.seats || []).forEach((s) => {
      result[s.type] = Math.min(result[s.type] ?? Infinity, s.price);
    });
    return result;
  }, [data]);

  const summary = useMemo(() => {
    const seats = data?.seats || [];
    return { total: seats.length, available: seats.filter((s) => s.status === "available").length };
  }, [data]);

  const totalAmount = selected.reduce((sum, code) => sum + (seatByCode.get(code)?.price || 0), 0);

  const bookable =
    data && data.status === "active" && new Date(data.startTime).getTime() > Date.now();

  const toggleSeat = async (seat) => {
    if (!bookable) return;
    const code = seat.seatCode;

    // Bỏ chọn
    if (selectedRef.current.includes(code)) {
      unlockSeat(code);
      updateSelection(selectedRef.current.filter((c) => c !== code));
      setNotice("");
      return;
    }

    if (seat.status !== "available") return;
    if (lockedByOthers.has(code)) {
      setNotice(`Ghế ${code} đang được người khác chọn.`);
      return;
    }
    if (selectedRef.current.length >= MAX_SELECTED_SEATS) {
      setNotice(`Bạn chỉ được chọn tối đa ${MAX_SELECTED_SEATS} ghế.`);
      return;
    }

    setNotice("");
    const result = await lockSeat(code); // báo cho người khác biết bạn đang chọn ghế này
    if (!result.ok) {
      setNotice(result.message || `Ghế ${code} đang được người khác chọn.`);
      return;
    }
    if (!selectedRef.current.includes(code)) {
      updateSelection([...selectedRef.current, code]);
    }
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

  const lowTime = deadline && secondsLeft <= 60;

  return (
    <div className="page-container">
      <div className="tv3-seat-head">
        <h1 className="page-title">Chọn ghế</h1>
        <span className={`tv3-live ${connected ? "on" : ""}`}>
          <i /> {connected ? "Cập nhật trực tiếp" : "Tự làm mới mỗi 15 giây"}
        </span>
      </div>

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
            <SeatGrid seats={gridSeats} onSeatClick={toggleSeat} />
          </div>

          <div className="tv3-legend">
            <span><i className="tv3-seat tv3-legend-seat" /> Thường{priceByType.standard ? ` ${formatPrice(priceByType.standard)}` : ""}</span>
            {priceByType.vip && (
              <span><i className="tv3-seat vip tv3-legend-seat" /> VIP {formatPrice(priceByType.vip)}</span>
            )}
            {priceByType.couple && (
              <span><i className="tv3-seat couple tv3-legend-seat wide" /> Đôi {formatPrice(priceByType.couple)}</span>
            )}
            <span><i className="tv3-seat selected tv3-legend-seat" /> Đang chọn</span>
            <span><i className="tv3-seat locked tv3-legend-seat" /> Người khác chọn</span>
            <span><i className="tv3-seat held tv3-legend-seat" /> Đang giữ</span>
            <span><i className="tv3-seat booked tv3-legend-seat" /> Đã bán</span>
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
            <span>{summary.available}/{summary.total}</span>
          </div>

          {deadline && (
            <div className={`tv3-hold ${lowTime ? "low" : ""}`}>
              <span>Thời gian giữ ghế tạm thời</span>
              <strong>{formatCountdown(secondsLeft)}</strong>
              <div className="tv3-hold-bar">
                <i style={{ width: `${Math.min(100, (secondsLeft / ttlSeconds) * 100)}%` }} />
              </div>
            </div>
          )}

          <div className="tv3-summary-row">
            <span className="tv3-muted">Ghế đã chọn</span>
            <span>{selected.length}/{MAX_SELECTED_SEATS}</span>
          </div>
          <div className="tv3-chosen-seats">
            {selected.length === 0 ? (
              <span className="tv3-muted">Chưa chọn ghế nào</span>
            ) : (
              selected.map((code) => {
                const seat = seatByCode.get(code);
                return (
                  <span key={code} className={`tv3-chip ${seat?.type || ""}`}>
                    {code}
                    {seat && seat.type !== "standard" ? ` · ${SEAT_TYPE_LABEL[seat.type]}` : ""}
                  </span>
                );
              })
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
