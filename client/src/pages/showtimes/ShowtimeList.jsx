// =====================================================
// TV3 - Trang Lịch chiếu (kiểu CineStar)
// - Tab "Theo phim": mỗi phim một thẻ (poster + thông tin) -> các rạp đang chiếu -> định dạng phòng -> giờ chiếu
// - Tab "Theo rạp": mỗi rạp một khối (địa chỉ, bản đồ, khoảng cách) -> các phim -> định dạng phòng -> giờ chiếu
// - Mỗi nút giờ hiện giờ bắt đầu + giờ kết thúc; suất đã qua giờ hoặc hết vé bị mờ.
// =====================================================
import React, { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";

import Loading from "../../components/Loading";
import useUserLocation from "../../hooks/useUserLocation";
import {
  fetchCinemaOptions,
  fetchMovieOptions,
  getErrorMessage,
  getShowtimes,
} from "../../services/showtimeService";
import {
  WEEKDAY_LONG,
  WEEKDAY_SHORT,
  addDays,
  distanceKm,
  formatDistance,
  formatPrice,
  formatTime,
  getId,
  getMapUrl,
  toDateKey,
} from "./showtimeUtils";
import "../../styles/cs-showtimes.css";

const DAYS_AHEAD = 7;

const buildDays = () =>
  Array.from({ length: DAYS_AHEAD }, (_, i) => {
    const date = addDays(new Date(), i);
    return {
      key: toDateKey(date),
      weekday: i === 0 ? "Hôm nay" : WEEKDAY_SHORT[date.getDay()],
      longLabel: `${WEEKDAY_LONG[date.getDay()]}, ${String(date.getDate()).padStart(2, "0")}/${String(
        date.getMonth() + 1
      ).padStart(2, "0")}/${date.getFullYear()}`,
      day: String(date.getDate()).padStart(2, "0"),
      month: `Th${date.getMonth() + 1}`,
    };
  });

// Gom suất chiếu thành 3 tầng. mode "movie": phim -> rạp -> định dạng; mode "cinema": rạp -> phim -> định dạng
const groupShowtimes = (showtimes, mode) => {
  const outer = new Map();

  [...showtimes]
    .sort((a, b) => new Date(a.startTime) - new Date(b.startTime))
    .forEach((showtime) => {
      const movieKey = getId(showtime.movieId);
      const cinemaKey = getId(showtime.cinemaId);
      const [oKey, oData, iKey, iData] =
        mode === "movie"
          ? [movieKey, { movie: showtime.movie }, cinemaKey, { cinema: showtime.cinema }]
          : [cinemaKey, { cinema: showtime.cinema }, movieKey, { movie: showtime.movie }];

      if (!outer.has(oKey)) outer.set(oKey, { key: oKey, ...oData, children: new Map() });
      const group = outer.get(oKey);
      if (!group.children.has(iKey)) group.children.set(iKey, { key: iKey, ...iData, formats: new Map() });
      const child = group.children.get(iKey);

      const format = showtime.room?.roomType || "2D";
      if (!child.formats.has(format)) child.formats.set(format, []);
      child.formats.get(format).push(showtime);
    });

  return [...outer.values()].map((group) => ({ ...group, children: [...group.children.values()] }));
};

// Mức độ còn chỗ: full (hết) | low (sắp hết, <= 15% hoặc <= 10 ghế) | ok
const seatLevel = (showtime) => {
  if (showtime.availableSeats === 0) return "full";
  const ratio = showtime.totalSeats ? showtime.availableSeats / showtime.totalSeats : 1;
  return ratio <= 0.15 || showtime.availableSeats <= 10 ? "low" : "ok";
};

// Địa chỉ + nút xem bản đồ + khoảng cách
function CinemaLocation({ cinema, position }) {
  if (!cinema) return null;
  const km = distanceKm(position, cinema);
  return (
    <p className="cs-location">
      <span aria-hidden="true">📍</span>
      <span className="cs-location-text">
        {[cinema.address, cinema.city].filter(Boolean).join(", ") || "Đang cập nhật địa chỉ"}
      </span>
      <a href={getMapUrl(cinema)} target="_blank" rel="noopener noreferrer" className="cs-link">
        Xem bản đồ
      </a>
      {km !== null && <span className="cs-distance">Cách bạn {formatDistance(km)}</span>}
    </p>
  );
}

// Các hàng "định dạng phòng + nút giờ chiếu"
function FormatRows({ formats, now, onPick }) {
  return [...formats.entries()].map(([format, items]) => (
    <div key={format} className="cs-format">
      <span className="cs-format-tag">{format}</span>
      <div className="cs-times">
        {items.map((showtime) => {
          const past = new Date(showtime.startTime).getTime() <= now;
          const level = seatLevel(showtime);
          const disabled = past || level === "full";
          return (
            <button
              key={showtime._id}
              type="button"
              className={`cs-time ${past ? "full" : level}`}
              disabled={disabled}
              onClick={() => onPick(showtime._id)}
              title={`${showtime.room?.name || ""} • ${formatPrice(showtime.price)} • ${
                level === "full" ? "hết vé" : `còn ${showtime.availableSeats} ghế`
              }`}
            >
              <strong>{formatTime(showtime.startTime)}</strong>
              <small>
                {showtime.endTime ? `→ ${formatTime(showtime.endTime)}` : ""}
                {" · "}
                {past ? "Đã chiếu" : level === "full" ? "Hết vé" : `${showtime.availableSeats} ghế`}
              </small>
            </button>
          );
        })}
      </div>
    </div>
  ));
}

function MovieMeta({ movie }) {
  const genres = Array.isArray(movie?.genre) ? movie.genre.join(", ") : "";
  return (
    <p className="cs-movie-meta">
      {movie?.duration ? <span>⏱ {movie.duration} phút</span> : null}
      {genres ? <span>🎭 {genres}</span> : null}
    </p>
  );
}

function Poster({ movie, small }) {
  const cls = `cs-poster${small ? " cs-poster--small" : ""}`;
  return movie?.posterUrl ? (
    <img className={cls} src={movie.posterUrl} alt={movie.title} loading="lazy" />
  ) : (
    <div className={`${cls} cs-poster--empty`}>🎬</div>
  );
}

function ShowtimeList() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { position, status: locStatus, request: requestLocation } = useUserLocation();

  const days = useMemo(buildDays, []);
  const [date, setDate] = useState(days[0].key);
  const [view, setView] = useState("movie"); // movie | cinema
  const movieId = searchParams.get("movieId") || "";
  const cinemaId = searchParams.get("cinemaId") || "";

  const [movies, setMovies] = useState([]);
  const [cinemas, setCinemas] = useState([]);
  const [showtimes, setShowtimes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [now, setNow] = useState(() => Date.now());

  // Cập nhật mỗi phút để nút giờ đã qua tự mờ đi
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(timer);
  }, []);

  // Danh sách phim, rạp cho ô lọc (của TV2, nếu lỗi thì bỏ qua ô lọc)
  useEffect(() => {
    fetchMovieOptions().then(setMovies).catch(() => setMovies([]));
    fetchCinemaOptions().then(setCinemas).catch(() => setCinemas([]));
  }, []);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      setError("");
      try {
        // Không lọc "upcoming" để vẫn thấy các suất đã qua (hiện mờ) giống CineStar
        const data = await getShowtimes({ date, movieId, cinemaId });
        if (!cancelled) setShowtimes(data);
      } catch (err) {
        if (!cancelled) setError(getErrorMessage(err, "Không tải được lịch chiếu"));
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [date, movieId, cinemaId]);

  const updateFilter = (key, value) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    setSearchParams(next);
  };

  const groups = useMemo(() => {
    const list = groupShowtimes(showtimes, view);
    if (!position) return list;
    const dist = (cinema) => distanceKm(position, cinema) ?? Infinity;
    if (view === "cinema") return list.sort((a, b) => dist(a.cinema) - dist(b.cinema));
    return list.map((g) => ({ ...g, children: [...g.children].sort((a, b) => dist(a.cinema) - dist(b.cinema)) }));
  }, [showtimes, view, position]);

  const selectedCinema = cinemas.find((c) => c._id === cinemaId) || null;
  const pickShowtime = (id) => navigate(`/showtimes/${id}/seats`);
  const dayLabel = days.find((d) => d.key === date)?.longLabel;

  return (
    <div className="cs-page">
      <h1 className="cs-title">Lịch chiếu</h1>

      <div className="cs-tabs" role="tablist">
        {[
          ["movie", "Theo phim"],
          ["cinema", "Theo rạp"],
        ].map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={view === key}
            className={`cs-tab${view === key ? " active" : ""}`}
            onClick={() => setView(key)}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="cs-dates">
        {days.map((day) => (
          <button
            key={day.key}
            type="button"
            className={`cs-date${date === day.key ? " active" : ""}`}
            onClick={() => setDate(day.key)}
          >
            <small>{day.month}</small>
            <strong>{day.day}</strong>
            <span>{day.weekday}</span>
          </button>
        ))}
      </div>

      <div className="cs-filters">
        <select value={movieId} onChange={(e) => updateFilter("movieId", e.target.value)} aria-label="Chọn phim">
          <option value="">Tất cả phim</option>
          {movies.map((movie) => (
            <option key={movie._id} value={movie._id}>
              {movie.title}
            </option>
          ))}
        </select>

        <select value={cinemaId} onChange={(e) => updateFilter("cinemaId", e.target.value)} aria-label="Chọn rạp">
          <option value="">Tất cả rạp</option>
          {cinemas.map((cinema) => (
            <option key={cinema._id} value={cinema._id}>
              {cinema.name}
            </option>
          ))}
        </select>

        <button
          type="button"
          className={`cs-near${position ? " active" : ""}`}
          onClick={requestLocation}
          disabled={locStatus === "loading"}
        >
          {locStatus === "loading" ? "Đang định vị..." : position ? "📍 Đã sắp xếp theo rạp gần bạn" : "📍 Rạp gần tôi"}
        </button>

        <div className="cs-legend">
          <span><i className="cs-dot ok" /> Còn nhiều chỗ</span>
          <span><i className="cs-dot low" /> Sắp hết chỗ</span>
          <span><i className="cs-dot full" /> Hết vé / đã chiếu</span>
        </div>
      </div>

      {(locStatus === "denied" || locStatus === "unsupported") && (
        <div className="cs-alert">
          {locStatus === "denied"
            ? "Bạn chưa cho phép truy cập vị trí nên chưa thể sắp xếp theo khoảng cách."
            : "Trình duyệt này không hỗ trợ định vị."}
        </div>
      )}

      {selectedCinema && (
        <section className="cs-cinema-banner">
          <div>
            <h2>{selectedCinema.name}</h2>
            <CinemaLocation cinema={selectedCinema} position={position} />
            {selectedCinema.phone && <p className="cs-phone">📞 {selectedCinema.phone}</p>}
          </div>
          <button type="button" className="cs-clear" onClick={() => updateFilter("cinemaId", "")}>
            Xem tất cả rạp
          </button>
        </section>
      )}

      {dayLabel && <p className="cs-day-label">Suất chiếu {dayLabel}</p>}

      {error && <div className="cs-alert cs-alert--error">{error}</div>}

      {loading ? (
        <Loading text="Đang tải lịch chiếu..." />
      ) : groups.length === 0 ? (
        <div className="cs-empty">Không có suất chiếu nào trong ngày này.</div>
      ) : view === "movie" ? (
        <div className="cs-list">
          {groups.map((group) => (
            <section key={group.key} className="cs-movie-card">
              <Poster movie={group.movie} />
              <div className="cs-movie-body">
                <div className="cs-movie-title">
                  <h3>{group.movie?.title || "Phim"}</h3>
                  {group.movie?.ageRating && <span className="cs-age">{group.movie.ageRating}</span>}
                </div>
                <MovieMeta movie={group.movie} />

                {group.children.map((child) => (
                  <div key={child.key} className="cs-block">
                    <h4>{child.cinema?.name || "Rạp chiếu"}</h4>
                    <CinemaLocation cinema={child.cinema} position={position} />
                    <FormatRows formats={child.formats} now={now} onPick={pickShowtime} />
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <div className="cs-list">
          {groups.map((group) => (
            <section key={group.key} className="cs-cinema-card">
              <header className="cs-cinema-head">
                <h3>{group.cinema?.name || "Rạp chiếu"}</h3>
                <CinemaLocation cinema={group.cinema} position={position} />
              </header>

              {group.children.map((child) => (
                <div key={child.key} className="cs-cinema-movie">
                  <Poster movie={child.movie} small />
                  <div className="cs-cinema-movie-body">
                    <div className="cs-movie-title">
                      <h4>{child.movie?.title || "Phim"}</h4>
                      {child.movie?.ageRating && <span className="cs-age">{child.movie.ageRating}</span>}
                    </div>
                    <MovieMeta movie={child.movie} />
                    <FormatRows formats={child.formats} now={now} onPick={pickShowtime} />
                  </div>
                </div>
              ))}
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

export default ShowtimeList;
