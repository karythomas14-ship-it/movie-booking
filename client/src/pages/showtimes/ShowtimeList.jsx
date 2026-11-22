import React, { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";

import Loading from "../../components/Loading";
import {
  fetchCinemaOptions,
  fetchMovieOptions,
  getErrorMessage,
  getShowtimes,
} from "../../services/showtimeService";
import { formatPrice, formatTime, toDateKey } from "./showtimeUtils";
import "../../styles/tv3.css";

const WEEKDAYS = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
const DAYS_AHEAD = 7;

// Danh sách 7 ngày tính từ hôm nay
const buildDays = () =>
  Array.from({ length: DAYS_AHEAD }, (_, i) => {
    const date = new Date();
    date.setDate(date.getDate() + i);
    return {
      key: toDateKey(date),
      weekday: i === 0 ? "Hôm nay" : WEEKDAYS[date.getDay()],
      label: `${date.getDate()}/${date.getMonth() + 1}`,
    };
  });

// Gom suất chiếu: phim -> rạp -> danh sách suất
const groupShowtimes = (showtimes) => {
  const movies = new Map();

  showtimes.forEach((showtime) => {
    const movieKey = showtime.movieId;
    if (!movies.has(movieKey)) {
      movies.set(movieKey, { movie: showtime.movie, movieId: movieKey, cinemas: new Map() });
    }
    const group = movies.get(movieKey);
    const cinemaKey = showtime.cinemaId;
    if (!group.cinemas.has(cinemaKey)) {
      group.cinemas.set(cinemaKey, { cinema: showtime.cinema, items: [] });
    }
    group.cinemas.get(cinemaKey).items.push(showtime);
  });

  return [...movies.values()];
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
        const data = await getShowtimes({ date, movieId, cinemaId, upcoming: true });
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
            <span>{day.weekday}</span>
            <strong>{day.label}</strong>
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
      </div>

      {error && <div className="tv3-alert tv3-alert-error">{error}</div>}

      {loading ? (
        <Loading text="Đang tải lịch chiếu..." />
      ) : groups.length === 0 ? (
        <div className="tv3-empty">Không có suất chiếu nào trong ngày này.</div>
      ) : (
        groups.map((group) => (
          <section key={group.movieId} className="tv3-movie-block">
            {group.movie?.posterUrl && (
              <img className="tv3-movie-poster" src={group.movie.posterUrl} alt={group.movie.title} />
            )}

            <div className="tv3-movie-body">
              <h3>{group.movie?.title || "Phim"}</h3>
              <p className="tv3-movie-meta">
                {group.movie?.duration ? `${group.movie.duration} phút` : ""}
                {group.movie?.ageRating ? ` • ${group.movie.ageRating}` : ""}
              </p>

              {[...group.cinemas.entries()].map(([key, cinemaGroup]) => (
                <div key={key} className="tv3-cinema-group">
                  <h4>{cinemaGroup.cinema?.name || "Rạp chiếu"}</h4>
                  <div className="tv3-time-list">
                    {cinemaGroup.items.map((showtime) => {
                      const soldOut = showtime.availableSeats === 0;
                      return (
                        <button
                          key={showtime._id}
                          type="button"
                          className="tv3-time-btn"
                          disabled={soldOut}
                          onClick={() => navigate(`/showtimes/${showtime._id}/seats`)}
                          title={`${showtime.room?.name || ""} • còn ${showtime.availableSeats} ghế`}
                        >
                          <strong>{formatTime(showtime.startTime)}</strong>
                          <small>
                            {soldOut ? "Hết vé" : `${formatPrice(showtime.price)} • ${showtime.room?.name || ""}`}
                          </small>
                        </button>
                      );
                    })}
                  </div>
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