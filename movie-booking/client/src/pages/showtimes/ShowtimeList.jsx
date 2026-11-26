// =====================================================
// TV3 - Trang Lịch chiếu (kiểu CineStar)
// Chọn ngày ở trên -> mỗi phim là một thẻ -> trong thẻ gom theo rạp -> theo định dạng phòng (2D/3D/IMAX)
// -> các nút giờ chiếu. Suất đã qua giờ bị mờ; màu nút cho biết còn nhiều hay sắp hết chỗ.
// =====================================================
import React, { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";

import Loading from "../../components/Loading";
import {
  fetchCinemaOptions,
  fetchMovieOptions,
  getErrorMessage,
  getShowtimes,
} from "../../services/showtimeService";
import { WEEKDAY_SHORT, addDays, formatPrice, formatTime, getId, toDateKey } from "./showtimeUtils";
import "../../styles/tv3.css";

const DAYS_AHEAD = 7;

const buildDays = () =>
  Array.from({ length: DAYS_AHEAD }, (_, i) => {
    const date = addDays(new Date(), i);
    return {
      key: toDateKey(date),
      weekday: i === 0 ? "Hôm nay" : WEEKDAY_SHORT[date.getDay()],
      day: String(date.getDate()).padStart(2, "0"),
      month: `Th${date.getMonth() + 1}`,
    };
  });

// Gom suất chiếu: phim -> rạp -> định dạng phòng -> danh sách suất (đã sắp theo giờ)
const groupShowtimes = (showtimes) => {
  const movies = new Map();

  [...showtimes]
    .sort((a, b) => new Date(a.startTime) - new Date(b.startTime))
    .forEach((showtime) => {
      const movieKey = getId(showtime.movieId);
      if (!movies.has(movieKey)) {
        movies.set(movieKey, { movie: showtime.movie, movieId: movieKey, cinemas: new Map() });
      }
      const group = movies.get(movieKey);

      const cinemaKey = getId(showtime.cinemaId);
      if (!group.cinemas.has(cinemaKey)) {
        group.cinemas.set(cinemaKey, { cinema: showtime.cinema, formats: new Map() });
      }
      const cinemaGroup = group.cinemas.get(cinemaKey);

      const format = showtime.room?.roomType || "2D";
      if (!cinemaGroup.formats.has(format)) cinemaGroup.formats.set(format, []);
      cinemaGroup.formats.get(format).push(showtime);
    });

  return [...movies.values()];
};

// Mức độ còn chỗ: full (hết) | low (sắp hết, <= 15% hoặc <= 10 ghế) | ok
const seatLevel = (showtime) => {
  if (showtime.availableSeats === 0) return "full";
  const ratio = showtime.totalSeats ? showtime.availableSeats / showtime.totalSeats : 1;
  return ratio <= 0.15 || showtime.availableSeats <= 10 ? "low" : "ok";
};

function ShowtimeList() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const days = useMemo(buildDays, []);
  const [date, setDate] = useState(days[0].key);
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

  const groups = useMemo(() => groupShowtimes(showtimes), [showtimes]);

  return (
    <div className="page-container">
      <h1 className="page-title">Lịch chiếu</h1>

      <div className="tv3-date-strip">
        {days.map((day) => (
          <button
            key={day.key}
            type="button"
            className={`tv3-date ${date === day.key ? "active" : ""}`}
            onClick={() => setDate(day.key)}
          >
            <small>{day.month}</small>
            <strong>{day.day}</strong>
            <span>{day.weekday}</span>
          </button>
        ))}
      </div>

      <div className="tv3-filters">
        <select value={movieId} onChange={(e) => updateFilter("movieId", e.target.value)}>
          <option value="">Tất cả phim</option>
          {movies.map((movie) => (
            <option key={movie._id} value={movie._id}>
              {movie.title}
            </option>
          ))}
        </select>

        <select value={cinemaId} onChange={(e) => updateFilter("cinemaId", e.target.value)}>
          <option value="">Tất cả rạp</option>
          {cinemas.map((cinema) => (
            <option key={cinema._id} value={cinema._id}>
              {cinema.name}
            </option>
          ))}
        </select>

        <div className="tv3-legend tv3-legend-inline">
          <span><i className="tv3-dot ok" /> Còn nhiều chỗ</span>
          <span><i className="tv3-dot low" /> Sắp hết chỗ</span>
          <span><i className="tv3-dot full" /> Hết vé / đã chiếu</span>
        </div>
      </div>

      {error && <div className="tv3-alert tv3-alert-error">{error}</div>}

      {loading ? (
        <Loading text="Đang tải lịch chiếu..." />
      ) : groups.length === 0 ? (
        <div className="tv3-empty">Không có suất chiếu nào trong ngày này.</div>
      ) : (
        groups.map((group) => (
          <section key={group.movieId} className="tv3-movie-card">
            {group.movie?.posterUrl ? (
              <img className="tv3-movie-poster" src={group.movie.posterUrl} alt={group.movie.title} />
            ) : (
              <div className="tv3-movie-poster tv3-poster-empty">🎬</div>
            )}

            <div className="tv3-movie-body">
              <div className="tv3-movie-title">
                <h3>{group.movie?.title || "Phim"}</h3>
                {group.movie?.ageRating && <span className="tv3-age">{group.movie.ageRating}</span>}
              </div>
              <p className="tv3-movie-meta">
                {group.movie?.duration ? `⏱ ${group.movie.duration} phút` : ""}
                {Array.isArray(group.movie?.genre) && group.movie.genre.length > 0
                  ? ` • ${group.movie.genre.join(", ")}`
                  : ""}
              </p>

              {[...group.cinemas.entries()].map(([key, cinemaGroup]) => (
                <div key={key} className="tv3-cinema-block">
                  <div className="tv3-cinema-head">
                    <h4>{cinemaGroup.cinema?.name || "Rạp chiếu"}</h4>
                    {cinemaGroup.cinema?.address && <span>{cinemaGroup.cinema.address}</span>}
                  </div>

                  {[...cinemaGroup.formats.entries()].map(([format, items]) => (
                    <div key={format} className="tv3-format-row">
                      <span className="tv3-format-tag">{format}</span>
                      <div className="tv3-time-list">
                        {items.map((showtime) => {
                          const past = new Date(showtime.startTime).getTime() <= now;
                          const level = seatLevel(showtime);
                          const disabled = past || level === "full";
                          return (
                            <button
                              key={showtime._id}
                              type="button"
                              className={`tv3-pill ${past ? "full" : level}`}
                              disabled={disabled}
                              onClick={() => navigate(`/showtimes/${showtime._id}/seats`)}
                              title={`${showtime.room?.name || ""} • ${formatPrice(showtime.price)} • ${
                                level === "full" ? "hết vé" : `còn ${showtime.availableSeats} ghế`
                              }`}
                            >
                              <strong>{formatTime(showtime.startTime)}</strong>
                              <small>
                                {past
                                  ? "Đã chiếu"
                                  : level === "full"
                                    ? "Hết vé"
                                    : `${showtime.availableSeats} ghế trống`}
                              </small>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </section>
        ))
      )}
    </div>
  );
}

export default ShowtimeList;
