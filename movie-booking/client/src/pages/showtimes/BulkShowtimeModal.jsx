// =====================================================
// TV3 - Tạo suất chiếu hàng loạt (admin)
// Chọn phim + (các) phòng + khoảng ngày + các giờ chiếu -> "Xem trước" -> "Tạo".
// Suất trùng giờ / đã qua giờ tự bị bỏ qua và được liệt kê lý do.
// =====================================================
import React, { useEffect, useMemo, useState } from "react";

import { createShowtimesBulk, getErrorMessage, getRooms } from "../../services/showtimeService";
import { WEEKDAY_SHORT, addDays, buildTimeSlots, formatDateTime, toDateKey } from "./showtimeUtils";

const ALL_DAYS = [1, 2, 3, 4, 5, 6, 0]; // hiển thị T2 -> CN

function BulkShowtimeModal({ movies, cinemas, defaultCinemaId, onClose, onDone }) {
  const today = new Date();
  const [form, setForm] = useState({
    movieId: "",
    cinemaId: defaultCinemaId || cinemas[0]?._id || "",
    dateFrom: toDateKey(today),
    dateTo: toDateKey(addDays(today, 6)),
    price: "",
    vipPrice: "",
    couplePrice: "",
  });
  const [roomIds, setRoomIds] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [days, setDays] = useState(ALL_DAYS);
  const [times, setTimes] = useState([]);
  const [timeInput, setTimeInput] = useState("09:00");
  const [auto, setAuto] = useState({ first: "09:00", last: "22:00", gap: 20 });

  const [preview, setPreview] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const movie = useMemo(() => movies.find((m) => m._id === form.movieId), [movies, form.movieId]);

  // Đổi rạp -> tải các phòng của rạp, mặc định chọn tất cả
  useEffect(() => {
    if (!form.cinemaId) return undefined;
    let cancelled = false;
    getRooms({ cinemaId: form.cinemaId, status: "active" })
      .then((data) => {
        if (cancelled) return;
        setRooms(data);
        setRoomIds(data.map((r) => r._id));
      })
      .catch(() => {
        if (!cancelled) setRooms([]);
      });
    return () => {
      cancelled = true;
    };
  }, [form.cinemaId]);

  // Mọi thay đổi form đều làm kết quả xem trước cũ hết hiệu lực
  const touch = () => setPreview(null);
  const setField = (key, value) => {
    setForm((f) => ({ ...f, [key]: value }));
    touch();
  };

  const toggleRoom = (id) => {
    setRoomIds((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]));
    touch();
  };
  const toggleDay = (d) => {
    setDays((list) => (list.includes(d) ? list.filter((x) => x !== d) : [...list, d]));
    touch();
  };
  const addTime = (value) => {
    if (!/^\d{2}:\d{2}$/.test(value)) return;
    setTimes((list) => (list.includes(value) ? list : [...list, value].sort()));
    touch();
  };
  const removeTime = (value) => {
    setTimes((list) => list.filter((t) => t !== value));
    touch();
  };

  const generateTimes = () => {
    if (!movie?.duration) return setError("Hãy chọn phim trước để biết thời lượng.");
    setError("");
    setTimes(buildTimeSlots(auto.first, auto.last, movie.duration, Number(auto.gap) || 20));
    touch();
  };

  const buildPayload = (dryRun) => {
    const payload = {
      movieId: form.movieId,
      roomIds,
      dateFrom: form.dateFrom,
      dateTo: form.dateTo,
      times,
      daysOfWeek: days.length === 7 ? [] : days,
      dryRun,
    };
    if (Number(form.price) > 0) payload.price = Number(form.price);
    if (Number(form.vipPrice) > 0) payload.vipPrice = Number(form.vipPrice);
    if (Number(form.couplePrice) > 0) payload.couplePrice = Number(form.couplePrice);
    return payload;
  };

  const validate = () => {
    if (!form.movieId) return "Vui lòng chọn phim";
    if (roomIds.length === 0) return "Vui lòng chọn ít nhất 1 phòng";
    if (!form.dateFrom || !form.dateTo) return "Vui lòng chọn khoảng ngày";
    if (form.dateTo < form.dateFrom) return "Ngày kết thúc phải sau ngày bắt đầu";
    if (days.length === 0) return "Vui lòng chọn ít nhất 1 thứ trong tuần";
    if (times.length === 0) return "Vui lòng thêm ít nhất 1 giờ chiếu";
    return "";
  };

  const run = async (dryRun) => {
    const problem = validate();
    if (problem) return setError(problem);

    setError("");
    setBusy(true);
    try {
      const result = await createShowtimesBulk(buildPayload(dryRun));
      if (dryRun) setPreview(result);
      else onDone(result);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="tv3-modal-backdrop" onClick={() => !busy && onClose()}>
      <div className="tv3-modal wide" onClick={(e) => e.stopPropagation()}>
        <h2>Tạo suất chiếu hàng loạt</h2>
        {error && <div className="tv3-alert tv3-alert-error">{error}</div>}

        <div className="tv3-form-grid">
          <div className="tv3-field">
            <label>Phim</label>
            <select value={form.movieId} onChange={(e) => setField("movieId", e.target.value)}>
              <option value="">-- Chọn phim --</option>
              {movies.map((m) => (
                <option key={m._id} value={m._id}>
                  {m.title}{m.duration ? ` (${m.duration} phút)` : ""}
                </option>
              ))}
            </select>
          </div>

          <div className="tv3-field">
            <label>Rạp</label>
            <select value={form.cinemaId} onChange={(e) => setField("cinemaId", e.target.value)}>
              {cinemas.map((c) => (
                <option key={c._id} value={c._id}>{c.name}</option>
              ))}
            </select>
          </div>

          <div className="tv3-field full">
            <label>Phòng chiếu</label>
            <div className="tv3-chips">
              {rooms.length === 0 && <span className="tv3-muted">Rạp này chưa có phòng hoạt động.</span>}
              {rooms.map((room) => (
                <button
                  key={room._id}
                  type="button"
                  className={`tv3-chip-btn ${roomIds.includes(room._id) ? "active" : ""}`}
                  onClick={() => toggleRoom(room._id)}
                >
                  {room.name} ({room.roomType})
                </button>
              ))}
            </div>
          </div>

          <div className="tv3-field">
            <label>Từ ngày</label>
            <input type="date" value={form.dateFrom} onChange={(e) => setField("dateFrom", e.target.value)} />
          </div>
          <div className="tv3-field">
            <label>Đến ngày</label>
            <input type="date" value={form.dateTo} onChange={(e) => setField("dateTo", e.target.value)} />
          </div>

          <div className="tv3-field full">
            <label>Chỉ tạo vào các thứ</label>
            <div className="tv3-chips">
              {ALL_DAYS.map((d) => (
                <button
                  key={d}
                  type="button"
                  className={`tv3-chip-btn ${days.includes(d) ? "active" : ""}`}
                  onClick={() => toggleDay(d)}
                >
                  {WEEKDAY_SHORT[d]}
                </button>
              ))}
            </div>
          </div>

          <div className="tv3-field full">
            <label>Giờ chiếu ({times.length})</label>
            <div className="tv3-chips" style={{ marginBottom: 10 }}>
              {times.length === 0 && <span className="tv3-muted">Chưa có giờ nào.</span>}
              {times.map((t) => (
                <span key={t} className="tv3-time-chip">
                  {t}
                  <button type="button" onClick={() => removeTime(t)} aria-label={`Xóa ${t}`}>×</button>
                </span>
              ))}
            </div>

            <div className="tv3-inline">
              <input type="time" value={timeInput} onChange={(e) => setTimeInput(e.target.value)} />
              <button type="button" className="btn btn-outline tv3-btn-sm" onClick={() => addTime(timeInput)}>
                + Thêm giờ
              </button>
              <span className="tv3-muted">hoặc tự xếp liên tiếp:</span>
              <input type="time" value={auto.first} onChange={(e) => setAuto((a) => ({ ...a, first: e.target.value }))} />
              <span>→</span>
              <input type="time" value={auto.last} onChange={(e) => setAuto((a) => ({ ...a, last: e.target.value }))} />
              <input
                type="number"
                min="15"
                max="60"
                style={{ width: 70 }}
                value={auto.gap}
                title="Phút nghỉ giữa 2 suất"
                onChange={(e) => setAuto((a) => ({ ...a, gap: e.target.value }))}
              />
              <span className="tv3-muted">phút nghỉ</span>
              <button type="button" className="btn btn-outline tv3-btn-sm" onClick={generateTimes}>
                Tự xếp giờ
              </button>
            </div>
          </div>

          <div className="tv3-field">
            <label>Giá thường (đ)</label>
            <input
              type="number"
              min="1000"
              step="1000"
              value={form.price}
              onChange={(e) => setField("price", e.target.value)}
              placeholder="Để trống = theo bảng giá"
            />
          </div>
          <div className="tv3-field">
            <label>Giá VIP (đ)</label>
            <input
              type="number"
              min="1000"
              step="1000"
              value={form.vipPrice}
              onChange={(e) => setField("vipPrice", e.target.value)}
              placeholder="Để trống = theo bảng giá"
            />
          </div>
          <div className="tv3-field">
            <label>Giá ghế đôi (đ)</label>
            <input
              type="number"
              min="1000"
              step="1000"
              value={form.couplePrice}
              onChange={(e) => setField("couplePrice", e.target.value)}
              placeholder="Để trống = theo bảng giá"
            />
          </div>
        </div>

        {preview && (
          <div className="tv3-bulk-result">
            <strong>
              Sẽ tạo {preview.plannedCount} suất chiếu
              {preview.skippedCount > 0 ? `, bỏ qua ${preview.skippedCount} suất` : ""}.
            </strong>
            {preview.skippedCount > 0 && (
              <ul>
                {preview.skipped.slice(0, 50).map((s, i) => (
                  <li key={i}>
                    {s.roomName} • {formatDateTime(s.startTime)} — {s.reason}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <div className="tv3-modal-actions">
          <button type="button" className="btn btn-outline" onClick={onClose} disabled={busy}>
            Đóng
          </button>
          <button type="button" className="btn btn-outline" onClick={() => run(true)} disabled={busy}>
            {busy ? "Đang xử lý..." : "Xem trước"}
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => run(false)}
            disabled={busy || !preview || preview.plannedCount === 0}
            title={preview ? "" : "Hãy bấm Xem trước trước khi tạo"}
          >
            Tạo {preview ? preview.plannedCount : ""} suất chiếu
          </button>
        </div>
      </div>
    </div>
  );
}

export default BulkShowtimeModal;
