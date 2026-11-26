// =====================================================
// TV3 - Lịch chiếu dạng lịch tuần (admin)
// Cột = 7 ngày (T2 -> CN), trục dọc = giờ trong ngày. Mỗi suất chiếu là một khối màu theo phim;
// các phòng của rạp đứng cạnh nhau trong mỗi ngày. Bấm khối để sửa, bấm vào chỗ trống để tạo suất mới.
// =====================================================
import React, { useEffect, useMemo, useState } from "react";

import { getErrorMessage, getRooms, getShowtimes } from "../../services/showtimeService";
import {
  WEEKDAY_SHORT,
  addDays,
  formatTime,
  getId,
  startOfWeek,
  toDateKey,
  toLocalInputValue,
} from "./showtimeUtils";

const START_HOUR = 8;
const END_HOUR = 24;
const HOUR_PX = 48;

// Mỗi phim một màu cố định theo id
const movieColor = (movieId) => {
  let hash = 0;
  String(movieId).split("").forEach((ch) => {
    hash = (hash * 31 + ch.charCodeAt(0)) % 360;
  });
  return `hsl(${hash} 55% 36%)`;
};

const minutesOfDay = (date) => date.getHours() * 60 + date.getMinutes();

function WeekCalendar({ cinemas, refreshKey, onEdit, onCreate }) {
  const [cinemaId, setCinemaId] = useState("");
  const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date()));
  const [rooms, setRooms] = useState([]);
  const [showtimes, setShowtimes] = useState([]);
  const [error, setError] = useState("");

  // Mặc định chọn rạp đầu tiên khi danh sách rạp tải xong
  const activeCinemaId = cinemaId || cinemas[0]?._id || "";

  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)), [weekStart]);
  const from = toDateKey(days[0]);
  const to = toDateKey(days[6]);

  useEffect(() => {
    if (!activeCinemaId) return undefined;
    let cancelled = false;

    Promise.all([
      getRooms({ cinemaId: activeCinemaId, status: "active" }),
      getShowtimes({ cinemaId: activeCinemaId, from, to }),
    ])
      .then(([roomData, showtimeData]) => {
        if (cancelled) return;
        setRooms(roomData);
        setShowtimes(showtimeData);
        setError("");
      })
      .catch((err) => {
        if (!cancelled) setError(getErrorMessage(err, "Không tải được lịch tuần"));
      });

    return () => {
      cancelled = true;
    };
  }, [activeCinemaId, from, to, refreshKey]);

  const roomIndex = useMemo(() => new Map(rooms.map((r, i) => [r._id, i])), [rooms]);

  const byDay = useMemo(() => {
    const map = new Map(days.map((d) => [toDateKey(d), []]));
    showtimes.forEach((st) => {
      map.get(toDateKey(new Date(st.startTime)))?.push(st);
    });
    return map;
  }, [showtimes, days]);

  const hours = Array.from({ length: END_HOUR - START_HOUR + 1 }, (_, i) => START_HOUR + i);
  const bodyHeight = (END_HOUR - START_HOUR) * HOUR_PX;
  const todayKey = toDateKey(new Date());
  const laneCount = Math.max(1, rooms.length);

  // Bấm vào chỗ trống: tính giờ (làm tròn 15 phút) + phòng theo vị trí chuột
  const handleDayClick = (event, day) => {
    if (event.target !== event.currentTarget || rooms.length === 0) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const minutes = START_HOUR * 60 + Math.round(((event.clientY - rect.top) / HOUR_PX) * 4) * 15;
    const lane = Math.min(rooms.length - 1, Math.floor(((event.clientX - rect.left) / rect.width) * rooms.length));

    const start = new Date(day);
    start.setHours(0, minutes, 0, 0);
    onCreate({
      cinemaId: activeCinemaId,
      roomId: rooms[lane]._id,
      startTime: toLocalInputValue(start.toISOString()),
    });
  };

  const rangeLabel = `${days[0].getDate()}/${days[0].getMonth() + 1} – ${days[6].getDate()}/${days[6].getMonth() + 1}/${days[6].getFullYear()}`;

  return (
    <div>
      <div className="tv3-cal-toolbar">
        <select value={activeCinemaId} onChange={(e) => setCinemaId(e.target.value)}>
          {cinemas.map((c) => (
            <option key={c._id} value={c._id}>{c.name}</option>
          ))}
        </select>

        <button type="button" className="btn btn-outline tv3-btn-sm" onClick={() => setWeekStart((w) => addDays(w, -7))}>
          ‹ Tuần trước
        </button>
        <span className="tv3-cal-title">{rangeLabel}</span>
        <button type="button" className="btn btn-outline tv3-btn-sm" onClick={() => setWeekStart((w) => addDays(w, 7))}>
          Tuần sau ›
        </button>
        <button type="button" className="btn btn-outline tv3-btn-sm" onClick={() => setWeekStart(startOfWeek(new Date()))}>
          Tuần này
        </button>

        <div className="tv3-cal-rooms">
          {rooms.map((room, i) => (
            <span key={room._id}>
              {i + 1}. {room.name} ({room.roomType})
            </span>
          ))}
        </div>
      </div>

      {error && <div className="tv3-alert tv3-alert-error">{error}</div>}
      {cinemas.length === 0 && <div className="tv3-empty">Chưa có rạp nào.</div>}

      {cinemas.length > 0 && (
        <div className="tv3-cal">
          <div className="tv3-cal-inner">
            <div className="tv3-cal-corner" />
            {days.map((day) => (
              <div key={day.toISOString()} className={`tv3-cal-dayhead ${toDateKey(day) === todayKey ? "today" : ""}`}>
                {WEEKDAY_SHORT[day.getDay()]} {day.getDate()}/{day.getMonth() + 1}
              </div>
            ))}

            <div className="tv3-cal-axis" style={{ height: bodyHeight }}>
              {hours.map((h) => (
                <span key={h} style={{ top: (h - START_HOUR) * HOUR_PX }}>{String(h % 24).padStart(2, "0")}:00</span>
              ))}
            </div>

            {days.map((day) => {
              const key = toDateKey(day);
              return (
                <div
                  key={key}
                  className={`tv3-cal-day ${key === todayKey ? "today" : ""}`}
                  style={{ height: bodyHeight, backgroundSize: `100% ${HOUR_PX}px` }}
                  onClick={(e) => handleDayClick(e, day)}
                  title="Bấm vào chỗ trống để tạo suất chiếu"
                >
                  {(byDay.get(key) || []).map((st) => {
                    const start = new Date(st.startTime);
                    const end = new Date(st.endTime);
                    const lane = roomIndex.get(getId(st.roomId)) ?? 0;
                    const top = ((minutesOfDay(start) - START_HOUR * 60) / 60) * HOUR_PX;
                    // Suất qua nửa đêm bị cắt ở 24:00
                    const endMin = end.getDate() === start.getDate() ? minutesOfDay(end) : END_HOUR * 60;
                    const height = Math.max(20, ((endMin - minutesOfDay(start)) / 60) * HOUR_PX - 2);
                    if (top < 0 || top > bodyHeight) return null;

                    return (
                      <button
                        key={st._id}
                        type="button"
                        className={`tv3-cal-block ${st.status}`}
                        style={{
                          top,
                          height,
                          left: `calc(${(lane / laneCount) * 100}% + 1px)`,
                          width: `calc(${100 / laneCount}% - 3px)`,
                          background: movieColor(getId(st.movieId)),
                        }}
                        title={`${st.movie?.title || ""}\n${st.room?.name || ""} • ${formatTime(st.startTime)} – ${formatTime(st.endTime)}\nCòn ${st.availableSeats}/${st.totalSeats} ghế`}
                        onClick={(e) => {
                          e.stopPropagation();
                          onEdit(st);
                        }}
                      >
                        <strong>{formatTime(st.startTime)} {st.movie?.title}</strong>
                        {height > 36 && <span>{st.room?.name}</span>}
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export default WeekCalendar;
