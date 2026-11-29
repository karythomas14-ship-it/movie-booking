// client/src/pages/movies/MovieDetail.jsx
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { getMovieById } from "../../services/movieService";
import TrailerButton from "../../components/TrailerButton";
import ReviewSection from "../../components/ReviewSection";
import "./MovieDetail.css";

const STATUS_META = {
  now_showing: { label: "Đang chiếu", tone: "now" },
  upcoming: { label: "Sắp chiếu", tone: "upcoming" },
  ended: { label: "Ngừng chiếu", tone: "ended" },
};

function formatDate(iso) {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(d);
}

function formatDuration(min) {
  if (!min || typeof min !== "number" || min <= 0) return null;
  return `${min}'`;
}

const AGE_DESC = {
  P: "P: Phim dành cho mọi đối tượng",
  K: "K: Phim dành cho khán giả dưới 13 tuổi và có người bảo hộ đi cùng",
  T13: "T13: Phim dành cho khán giả từ đủ 13 tuổi trở lên (13+)",
  T16: "T16: Phim dành cho khán giả từ đủ 16 tuổi trở lên (16+)",
  T18: "T18: Phim dành cho khán giả từ đủ 18 tuổi trở lên (18+)",
};

function getAgeText(age) {
  if (!age) return null;
  const key = String(age).trim().toUpperCase();
  return AGE_DESC[key] || String(age);
}

// "Thứ Sáu, 27/11/2026"
function formatReleaseLong(iso) {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const weekday = ["Chủ Nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"][d.getDay()];
  return `${weekday}, ${formatDate(iso)}`;
}

function getStatusMeta(status) {
  return (
    STATUS_META[status] || { label: status || "Đang cập nhật", tone: "unknown" }
  );
}

function getInitials(title) {
  if (!title) return "?";
  const parts = String(title).trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function joinList(list, fallback) {
  if (!Array.isArray(list)) return fallback;
  const clean = list.map((s) => String(s).trim()).filter(Boolean);
  return clean.length ? clean.join(", ") : fallback;
}

function MovieDetailSkeleton() {
  return (
    <div
      className="md-skeleton"
      aria-busy="true"
      aria-label="Đang tải chi tiết phim"
    >
      <div className="md-skeleton-hero">
        <div className="md-skeleton-poster md-shimmer" />
        <div className="md-skeleton-lines">
          <div
            className="md-skeleton-line md-shimmer"
            style={{ width: "28%" }}
          />
          <div className="md-skeleton-line md-skeleton-title md-shimmer" />
          <div
            className="md-skeleton-line md-shimmer"
            style={{ width: "60%" }}
          />
          <div
            className="md-skeleton-line md-shimmer"
            style={{ width: "42%" }}
          />
          <div className="md-skeleton-line md-skeleton-btn md-shimmer" />
        </div>
      </div>
      <div className="md-skeleton-info">
        <div
          className="md-skeleton-line md-shimmer"
          style={{ height: 24, width: "30%" }}
        />
        <div className="md-skeleton-line md-shimmer" />
        <div className="md-skeleton-line md-shimmer" style={{ width: "85%" }} />
        <div className="md-skeleton-line md-shimmer" style={{ width: "70%" }} />
      </div>
    </div>
  );
}

function ErrorState({ title, message, onRetry }) {
  return (
    <div className="md-state" role="alert">
      <div className="md-state-icon" aria-hidden="true">
        ⚠
      </div>
      <h2 className="md-state-title">{title}</h2>
      <p className="md-state-msg">{message}</p>
      <div className="md-state-actions">
        {onRetry && (
          <button
            type="button"
            className="md-btn md-btn-primary"
            onClick={onRetry}
          >
            Thử lại
          </button>
        )}
        <Link to="/movies" className="md-btn md-btn-ghost">
          ← Danh sách phim
        </Link>
      </div>
    </div>
  );
}

export default function MovieDetail() {
  const { id } = useParams();
  const [movie, setMovie] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [posterErrored, setPosterErrored] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!id) {
      setLoading(false);
      setError({ message: "Không tìm thấy mã phim." });
      return undefined;
    }

    const controller = new AbortController();
    let cancelled = false;

    setLoading(true);
    setError(null);
    setMovie(null);
    setPosterErrored(false);

    getMovieById(id, { signal: controller.signal })
      .then((data) => {
        if (cancelled) return;
        if (!data) {
          setError({ message: "Phim không tồn tại hoặc đã bị gỡ." });
          return;
        }
        setMovie(data);
      })
      .catch((err) => {
        if (cancelled) return;
        const name = err?.name;
        if (
          name === "CanceledError" ||
          name === "AbortError" ||
          name === "Canceled"
        )
          return;
        setError(err);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [id, reloadKey]);

  const handleRetry = useCallback(() => setReloadKey((k) => k + 1), []);

  // Derived values — chỉ tính khi có movie
  const statusMeta = useMemo(
    () => getStatusMeta(movie?.status),
    [movie?.status],
  );
  const durationText = useMemo(
    () => formatDuration(movie?.duration),
    [movie?.duration],
  );
  const releaseText = useMemo(
    () => formatReleaseLong(movie?.releaseDate),
    [movie?.releaseDate],
  );
  const ageText = useMemo(() => getAgeText(movie?.ageRating), [movie?.ageRating]);
  const genresList = useMemo(() => {
    if (!Array.isArray(movie?.genre)) return [];
    return movie.genre.map((g) => String(g).trim()).filter(Boolean);
  }, [movie?.genre]);

  return (
    <div className="md-page">
      {!loading && (
        <Link to="/movies" className="md-back-link">
          ← Quay lại danh sách phim
        </Link>
      )}

      {loading && <MovieDetailSkeleton />}

      {!loading && error && (
        <ErrorState
          title="Không thể tải thông tin phim"
          message={error?.message || "Đã có lỗi xảy ra, vui lòng thử lại."}
          onRetry={handleRetry}
        />
      )}

      {!loading && !error && movie && (
        <>
          <section className="md-hero">
            <div
              className="md-hero-backdrop"
              style={
                movie.posterUrl
                  ? { backgroundImage: `url("${movie.posterUrl}")` }
                  : undefined
              }
              aria-hidden="true"
            />
            <div className="md-hero-overlay" aria-hidden="true" />

            <div className="md-hero-inner">
              <div className="md-poster-wrap">
                {movie.posterUrl && !posterErrored ? (
                  <img
                    className="md-poster"
                    src={movie.posterUrl}
                    alt={`Poster phim ${movie.title || ""}`}
                    onError={() => setPosterErrored(true)}
                  />
                ) : (
                  <div
                    className="md-poster md-poster-fallback"
                    role="img"
                    aria-label={`Poster ${movie.title || ""}`}
                  >
                    <span>{getInitials(movie.title)}</span>
                  </div>
                )}
              </div>

              <div className="md-hero-info">
                <div className="md-badge-row">
                  <span className={`md-status md-status-${statusMeta.tone}`}>
                    {statusMeta.label}
                  </span>
                </div>

                <h1 className="md-title">{movie.title || "Đang cập nhật"}</h1>

                <ul className="md-facts">
                  {genresList.length > 0 && (
                    <li><span className="md-fact-icon" aria-hidden="true">🎞</span>{genresList.join(", ")}</li>
                  )}
                  {durationText && (
                    <li><span className="md-fact-icon" aria-hidden="true">🕒</span>{durationText}</li>
                  )}
                  {movie.country && (
                    <li><span className="md-fact-icon" aria-hidden="true">🌐</span>{movie.country}</li>
                  )}
                  {movie.language && (
                    <li><span className="md-fact-icon" aria-hidden="true">💬</span>{movie.language}</li>
                  )}
                  {ageText && (
                    <li>
                      <span className="md-fact-icon" aria-hidden="true">🔞</span>
                      <span className="md-age-text">{ageText}</span>
                    </li>
                  )}
                </ul>

                <section className="md-block" aria-labelledby="md-h-desc">
                  <h2 className="md-block-title" id="md-h-desc">Mô tả</h2>
                  <p className="md-block-line">Đạo diễn: {movie.director?.trim() || "Đang cập nhật"}</p>
                  <p className="md-block-line">Diễn viên: {joinList(movie.actors, "Đang cập nhật")}</p>
                  <p className="md-block-line">Khởi chiếu: {releaseText || "Đang cập nhật"}</p>
                </section>

                <section className="md-block" aria-labelledby="md-h-content">
                  <h2 className="md-block-title" id="md-h-content">Nội dung phim</h2>
                  <p className="md-synopsis">
                    {movie.description?.trim() || "Nội dung phim đang được cập nhật."}
                  </p>
                </section>

                <div className="md-actions">
                  <TrailerButton
                    url={movie.trailerUrl}
                    title={movie.title}
                    className="md-btn md-btn-primary"
                  >
                    <span aria-hidden="true">▶</span> Xem trailer
                  </TrailerButton>
                  <Link to="/movies" className="md-btn md-btn-ghost">
                    ← Danh sách phim
                  </Link>
                </div>
              </div>
            </div>
          </section>

          <ReviewSection movieId={movie._id} />
        </>
      )}
    </div>
  );
}
