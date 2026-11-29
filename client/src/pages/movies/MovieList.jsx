import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { getMoviesByStatus, searchMovies } from "../../services/movieService";
import GenreFilter from "../../components/GenreFilter";
import "./MovieList.css";

const TABS = [
  { key: "now_showing", label: "PHIM ĐANG CHIẾU" },
  { key: "upcoming", label: "PHIM SẮP CHIẾU" },
];

/** Nhận diện lỗi do AbortController — không phải lỗi thật, component bỏ qua. */
function isAbortError(err) {
  return err?.name === "CanceledError" || err?.code === "ERR_CANCELED";
}

/* ---------- Icons (inline SVG — không cần thư viện) ---------- */


function FilmIcon() {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <path d="M7 3v18M17 3v18M3 7h4M3 17h4M17 7h4M17 17h4" />
    </svg>
  );
}

function AlertIcon() {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="10" />
      <path d="M12 8v4M12 16h.01" />
    </svg>
  );
}

/* ---------- Sub-components ---------- */

function MovieCard({ movie }) {
  const [posterFailed, setPosterFailed] = useState(false);
  const genres = Array.isArray(movie?.genre) ? movie.genre.slice(0, 2) : [];
  const initial = (movie?.title || "?").trim().charAt(0).toUpperCase() || "?";

  return (
    <Link
      to={`/movies/${movie._id}`}
      className="ml-card"
      aria-label={`Xem chi tiết phim ${movie?.title || ""}`}
    >
      <div className="ml-card-poster">
        {posterFailed || !movie?.posterUrl ? (
          <div className="ml-card-poster-fallback" aria-hidden="true">
            {initial}
          </div>
        ) : (
          <img
            src={movie.posterUrl}
            alt={`Poster phim ${movie.title}`}
            loading="lazy"
            onError={() => setPosterFailed(true)}
          />
        )}
        {movie?.ageRating && (
          <span className="ml-card-age">{movie.ageRating}</span>
        )}
      </div>

      <div className="ml-card-body">
        <h3 className="ml-card-title">{movie?.title || "Chưa có tên"}</h3>

        <div className="ml-card-meta">
          {genres.length > 0 && <span>{genres.join(" · ")}</span>}
          {Number(movie?.duration) > 0 && <span>{movie.duration} phút</span>}
        </div>

        <span className="ml-card-btn">Xem chi tiết</span>
      </div>
    </Link>
  );
}

/** Khung poster trong banner — có poster thì hiển thị, lỗi/thiếu ảnh thì giữ khung gradient + chữ cái đầu. */
function HeroFrame({ movie, index }) {
  const [failed, setFailed] = useState(false);
  const hasPoster = movie?.posterUrl && !failed;
  const className = `ml-hero-frame ml-hero-frame--${index + 1}`;

  if (!movie) return <div className={className} />;

  return (
    <Link
      to={`/movies/${movie._id}`}
      className={className}
      aria-label={`Xem chi tiết phim ${movie.title || ""}`}
      tabIndex={-1}
    >
      {hasPoster ? (
        <img
          src={movie.posterUrl}
          alt=""
          onError={() => setFailed(true)}
        />
      ) : (
        <span className="ml-hero-frame-fallback">
          {(movie.title || "?").trim().charAt(0).toUpperCase()}
        </span>
      )}
    </Link>
  );
}

function LoadingState() {
  return (
    <div
      className="ml-grid"
      aria-busy="true"
      aria-label="Đang tải danh sách phim"
    >
      {Array.from({ length: 10 }).map((_, i) => (
        <div className="ml-card ml-card--skeleton" key={i}>
          <div className="ml-skeleton ml-skeleton-poster" />
          <div className="ml-card-body">
            <div className="ml-skeleton ml-skeleton-line" />
            <div className="ml-skeleton ml-skeleton-line ml-skeleton-line--short" />
          </div>
        </div>
      ))}
    </div>
  );
}

function ErrorState({ message, onRetry }) {
  return (
    <div className="ml-state" role="alert">
      <div className="ml-state-icon">
        <AlertIcon />
      </div>
      <h3 className="ml-state-title">Không tải được dữ liệu</h3>
      <p className="ml-state-text">{message}</p>
      <button type="button" className="ml-state-btn" onClick={onRetry}>
        Thử lại
      </button>
    </div>
  );
}

function EmptyState({
  isSearch,
  keyword,
  onClearSearch,
  onSwitchTab,
  currentTab,
}) {
  if (isSearch) {
    const otherTab = currentTab === "now_showing" ? "upcoming" : "now_showing";
    const otherLabel =
      otherTab === "now_showing" ? "Phim đang chiếu" : "Phim sắp chiếu";

    return (
      <div className="ml-state">
        <div className="ml-state-icon">
          <FilmIcon />
        </div>
        <h3 className="ml-state-title">Không có kết quả trong mục này</h3>
        <p className="ml-state-text">
          Không tìm thấy phim nào khớp với từ khoá <strong>"{keyword}"</strong>{" "}
          ở mục{" "}
          {currentTab === "now_showing" ? "Phim đang chiếu" : "Phim sắp chiếu"}.
        </p>
        <div className="ml-state-actions">
          <button
            type="button"
            className="ml-state-btn"
            onClick={() => onSwitchTab(otherTab)}
          >
            Tìm trong {otherLabel}
          </button>
          <button
            type="button"
            className="ml-state-btn ml-state-btn--ghost"
            onClick={onClearSearch}
          >
            Xoá tìm kiếm
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="ml-state">
      <div className="ml-state-icon">
        <FilmIcon />
      </div>
      <h3 className="ml-state-title">Chưa có phim</h3>
      <p className="ml-state-text">
        Hiện tại chưa có phim nào trong mục này. Vui lòng quay lại sau.
      </p>
    </div>
  );
}

/* ---------- Main component ---------- */

export default function MovieList() {
  const [activeTab, setActiveTab] = useState("now_showing");
  const [genre, setGenre] = useState("");
  // Từ khóa lấy từ URL (?q=...) — do thanh tìm kiếm trên Header điều khiển.
  const [searchParams, setSearchParams] = useSearchParams();
  const submittedKeyword = (searchParams.get("q") || "").trim();
  const [movies, setMovies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Cache kết quả theo tab — tránh gọi lại API khi user đổi tab qua lại.
  const cacheRef = useRef({ now_showing: null, upcoming: null });
  // AbortController hiện tại — hủy request cũ khi có request mới.
  const abortRef = useRef(null);
  // Token chống race condition — request cũ về muộn không ghi đè kết quả mới.
  const requestIdRef = useRef(0);

  const isSearchMode = submittedKeyword.length > 0;

  const fetchTab = useCallback(async (tab, { force = false } = {}) => {
    // ---- Nhánh cache: hủy request đang chạy + vô hiệu hóa request cũ ----
    if (!force && cacheRef.current[tab]) {
      abortRef.current?.abort();
      abortRef.current = null;
      requestIdRef.current += 1;
      setMovies(cacheRef.current[tab]);
      setError("");
      setLoading(false);
      return;
    }

    // ---- Nhánh fetch mới ----
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const reqId = ++requestIdRef.current;

    setLoading(true);
    setError("");
    try {
      const data = await getMoviesByStatus(tab, { signal: controller.signal });
      if (reqId !== requestIdRef.current) return;
      cacheRef.current[tab] = data;
      setMovies(data);
    } catch (err) {
      if (isAbortError(err)) return;
      if (reqId !== requestIdRef.current) return;
      setMovies([]);
      setError(err?.message || "Đã có lỗi xảy ra.");
    } finally {
      if (reqId === requestIdRef.current) setLoading(false);
    }
  }, []);

  const fetchSearch = useCallback(async (kw) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const reqId = ++requestIdRef.current;

    setLoading(true);
    setError("");
    try {
      const data = await searchMovies(kw, { signal: controller.signal });
      if (reqId !== requestIdRef.current) return;
      setMovies(data);
    } catch (err) {
      if (isAbortError(err)) return;
      if (reqId !== requestIdRef.current) return;
      setMovies([]);
      setError(err?.message || "Đã có lỗi xảy ra.");
    } finally {
      if (reqId === requestIdRef.current) setLoading(false);
    }
  }, []);

  // Poster nổi bật cho banner — tải 1 lần, độc lập với tab/tìm kiếm.
  const [heroMovies, setHeroMovies] = useState([]);
  useEffect(() => {
    const controller = new AbortController();
    getMoviesByStatus("now_showing", { signal: controller.signal })
      .then((data) => {
        const list = (Array.isArray(data) ? data : []).filter((m) => m?.posterUrl);
        setHeroMovies(list.slice(0, 3));
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);

  // Cleanup khi unmount — hủy request đang chạy.
  useEffect(() => () => abortRef.current?.abort(), []);

  // Effect 1: tải dữ liệu tab khi KHÔNG ở chế độ tìm kiếm.
  useEffect(() => {
    if (isSearchMode) return;
    fetchTab(activeTab);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, isSearchMode]);

  // Effect 2: chạy tìm kiếm khi có keyword submit.
  useEffect(() => {
    if (!isSearchMode) return;
    fetchSearch(submittedKeyword);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [submittedKeyword, isSearchMode]);

  // Lọc theo tab đang chọn (chế độ search backend trả nhiều status → lọc ở client).
  const tabMovies = useMemo(
    () => movies.filter((m) => m?.status === activeTab),
    [movies, activeTab],
  );

  const genres = useMemo(() => {
    const unique = new Set();
    tabMovies.forEach((m) =>
      (Array.isArray(m?.genre) ? m.genre : []).forEach((g) => g && unique.add(g)),
    );
    return [...unique].sort((a, b) => a.localeCompare(b, "vi"));
  }, [tabMovies]);

  const activeGenre = genres.includes(genre) ? genre : "";

  const visibleMovies = useMemo(
    () =>
      activeGenre
        ? tabMovies.filter((m) => Array.isArray(m?.genre) && m.genre.includes(activeGenre))
        : tabMovies,
    [tabMovies, activeGenre],
  );

  const handleClearSearch = () => {
    // Hủy request đang chạy + vô hiệu hóa request cũ
    abortRef.current?.abort();
    abortRef.current = null;
    requestIdRef.current += 1;

    setSearchParams({}, { replace: true });
    setError("");
    // Không setLoading(false) ở đây vì Effect 1 sẽ tự fetchTab(activeTab)
    // và setLoading tương ứng (cache hit → false ngay; chưa có cache → true).
  };

  const handleTabChange = (key) => {
    if (key === activeTab) return;
    setActiveTab(key);
    setError("");
  };

  const handleRetry = () => {
    if (isSearchMode) {
      fetchSearch(submittedKeyword);
    } else {
      cacheRef.current = { now_showing: null, upcoming: null };
      fetchTab(activeTab, { force: true });
    }
  };

  return (
    <div className="ml-page">
      {/* Header demo — khi Leader tích hợp Layout/Header chung, XOÁ block <header> này */}
      <header className="ml-header">
        <div className="ml-container ml-header-inner">
          <Link to="/movies" className="ml-logo">
            <span className="ml-logo-mark">C</span>
            <span className="ml-logo-text">CineVerse</span>
          </Link>
          <nav className="ml-nav" aria-label="Điều hướng chính">
            <Link to="/movies" className="ml-nav-link ml-nav-link--active">
              Phim
            </Link>
            <Link to="/cinemas" className="ml-nav-link">
              Rạp
            </Link>
          </nav>
        </div>
      </header>

      {/* Banner — CSS thuần, không phụ thuộc ảnh giả */}
      <section className="ml-hero" aria-label="Giới thiệu">
        <div className="ml-container ml-hero-inner">
          <div className="ml-hero-content">
            <span className="ml-hero-badge">★ Đặt vé trực tuyến</span>
            <h1 className="ml-hero-title">Trải nghiệm điện ảnh đỉnh cao</h1>
            <p className="ml-hero-subtitle">
              Khám phá những bộ phim đang chiếu và sắp ra mắt — chọn phim yêu
              thích của bạn ngay hôm nay.
            </p>
          </div>
          <div className="ml-hero-visual">
            {[0, 1, 2].map((i) => (
              <HeroFrame key={heroMovies[i]?._id || `empty-${i}`} movie={heroMovies[i]} index={i} />
            ))}
          </div>
        </div>
      </section>

      <main className="ml-container ml-main">
        <div className="ml-toolbar">
          <div className="ml-tabs" role="tablist" aria-label="Phân loại phim">
            {TABS.map((tab) => {
              const active = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  id={`ml-tab-${tab.key}`}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-controls="ml-movie-panel"
                  className={`ml-tab${active ? " ml-tab--active" : ""}`}
                  onClick={() => handleTabChange(tab.key)}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {isSearchMode && (
          <p className="ml-search-note">
            Kết quả cho: <strong>"{submittedKeyword}"</strong>
            {" "}
            <button type="button" className="ml-search-clear" onClick={handleClearSearch}>
              Xoá tìm kiếm
            </button>
          </p>
        )}

        <GenreFilter genres={genres} value={activeGenre} onChange={setGenre} />

        <div
          id="ml-movie-panel"
          role="tabpanel"
          aria-labelledby={`ml-tab-${activeTab}`}
        >
          {loading && <LoadingState />}

          {!loading && error && (
            <ErrorState message={error} onRetry={handleRetry} />
          )}

          {!loading && !error && visibleMovies.length === 0 && (
            <EmptyState
              isSearch={isSearchMode}
              keyword={submittedKeyword}
              currentTab={activeTab}
              onClearSearch={handleClearSearch}
              onSwitchTab={handleTabChange}
            />
          )}

          {!loading && !error && visibleMovies.length > 0 && (
            <div className="ml-grid">
              {visibleMovies.map((movie) => (
                <MovieCard key={movie._id} movie={movie} />
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
