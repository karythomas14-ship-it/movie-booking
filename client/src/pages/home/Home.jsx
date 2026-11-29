import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import { getMoviesByStatus } from "../../services/movieService";
import {
  getActiveBanners,
  getPublicPromotions,
  getPublishedNews,
  resolveContentError,
} from "../../services/contentService";
import { useAuth } from "../../contexts/AuthContext";
import "../../styles/tv1-theme.css";
import "../../styles/tv1-content.css";

function HomeMovieCard({ movie }) {
  const [imgError, setImgError] = useState(false);
  const movieId = movie?._id || movie?.id;
  const genres = Array.isArray(movie?.genre)
    ? movie.genre.slice(0, 2).join(" • ")
    : movie?.genre || "Điện ảnh";
  const initial = (movie?.title || "M").trim().charAt(0).toUpperCase();

  return (
    <article className="tv1-home-movie-card">
      <Link
        to={movieId ? `/movies/${movieId}` : "/movies"}
        className="tv1-home-movie-poster"
      >
        {!imgError && movie?.posterUrl ? (
          <img
            src={movie.posterUrl}
            alt={movie.title}
            loading="lazy"
            onError={() => setImgError(true)}
          />
        ) : (
          <div className="tv1-home-movie-fallback" aria-hidden="true">
            {initial}
          </div>
        )}
        {movie?.ageRating && (
          <span className="tv1-age-badge">{movie.ageRating}</span>
        )}
      </Link>

      <div className="tv1-home-movie-body">
        <Link
          to={movieId ? `/movies/${movieId}` : "/movies"}
          className="tv1-home-movie-title"
        >
          {movie?.title || "Phim điện ảnh"}
        </Link>

        <div className="tv1-home-movie-meta">
          <span>{genres}</span>
          {movie?.duration ? <span>⏱ {movie.duration} phút</span> : null}
        </div>

        <div className="tv1-home-movie-actions">
          <Link
            to={movieId ? `/movies/${movieId}` : "/movies"}
            className="tv1-movie-btn-detail"
          >
            Chi tiết
          </Link>
          <Link
            to={movieId ? `/showtimes?movieId=${movieId}` : "/showtimes"}
            className="tv1-movie-btn-book"
          >
            Đặt vé
          </Link>
        </div>
      </div>
    </article>
  );
}

function Home() {
  const { isAuthenticated } = useAuth();

  // 1. State Banner Slider (chỉ lấy từ MongoDB qua API)
  const [banners, setBanners] = useState([]);
  const [loadingBanners, setLoadingBanners] = useState(true);
  const [bannerError, setBannerError] = useState("");
  const [activeSlide, setActiveSlide] = useState(0);

  // 2. State Phim đang chiếu & sắp chiếu (Gọi qua API của TV2)
  const [nowShowing, setNowShowing] = useState([]);
  const [upcoming, setUpcoming] = useState([]);
  const [loadingMovies, setLoadingMovies] = useState(true);

  // 3. State Khuyến mãi (chỉ lấy từ MongoDB qua API)
  const [promotions, setPromotions] = useState([]);
  const [loadingPromotions, setLoadingPromotions] = useState(true);
  const [promoError, setPromoError] = useState("");

  // 4. State Tin tức (chỉ lấy từ MongoDB qua API)
  const [newsList, setNewsList] = useState([]);
  const [loadingNews, setLoadingNews] = useState(true);
  const [newsError, setNewsError] = useState("");

  const fetchBanners = useCallback(async () => {
    setLoadingBanners(true);
    setBannerError("");
    try {
      const list = await getActiveBanners();
      setBanners(Array.isArray(list) ? list : []);
      setActiveSlide(0);
    } catch (err) {
      const resolved = resolveContentError(
        err,
        "Không thể tải banner nổi bật."
      );
      setBannerError(resolved.message);
      setBanners([]);
    } finally {
      setLoadingBanners(false);
    }
  }, []);

  const fetchPromotions = useCallback(async () => {
    setLoadingPromotions(true);
    setPromoError("");
    try {
      const list = await getPublicPromotions();
      setPromotions(Array.isArray(list) ? list.slice(0, 3) : []);
    } catch (err) {
      const resolved = resolveContentError(
        err,
        "Không thể tải danh sách chương trình khuyến mãi."
      );
      setPromoError(resolved.message);
      setPromotions([]);
    } finally {
      setLoadingPromotions(false);
    }
  }, []);

  const fetchNews = useCallback(async () => {
    setLoadingNews(true);
    setNewsError("");
    try {
      const list = await getPublishedNews();
      setNewsList(Array.isArray(list) ? list.slice(0, 3) : []);
    } catch (err) {
      const resolved = resolveContentError(
        err,
        "Không thể tải danh sách tin tức điện ảnh."
      );
      setNewsError(resolved.message);
      setNewsList([]);
    } finally {
      setLoadingNews(false);
    }
  }, []);

  useEffect(() => {
    let isMounted = true;
    const timer = setTimeout(() => {
      if (!isMounted) return;
      fetchBanners();
      fetchPromotions();
      fetchNews();
    }, 0);

    // Tải Phim đang chiếu & sắp chiếu từ service của TV2 (giữ nguyên logic TV2)
    Promise.allSettled([
      getMoviesByStatus("now_showing"),
      getMoviesByStatus("upcoming"),
    ]).then(([nowRes, upRes]) => {
      if (!isMounted) return;
      if (nowRes.status === "fulfilled" && Array.isArray(nowRes.value)) {
        setNowShowing(nowRes.value.slice(0, 8));
      }
      if (upRes.status === "fulfilled" && Array.isArray(upRes.value)) {
        setUpcoming(upRes.value.slice(0, 4));
      }
      setLoadingMovies(false);
    });

    return () => {
      isMounted = false;
      clearTimeout(timer);
    };
  }, [fetchBanners, fetchPromotions, fetchNews]);

  // Tự động chuyển slide mỗi 6 giây khi có từ 2 banner thật trở lên
  useEffect(() => {
    if (banners.length <= 1) return undefined;
    const timer = setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % banners.length);
    }, 6000);
    return () => clearInterval(timer);
  }, [banners.length]);

  const currentBanner = banners[activeSlide] || banners[0] || null;

  const formatDate = (dateStr) => {
    if (!dateStr) return "";
    try {
      return new Date(dateStr).toLocaleDateString("vi-VN", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      });
    } catch {
      return "";
    }
  };

  return (
    <div className="tv1-home-page">
      {/* 1. HERO BANNER SLIDER: Chỉ hiển thị khi đang tải, có lỗi cần báo, hoặc có banner thật từ DB */}
      {loadingBanners ? (
        <section className="tv1-hero-slider" aria-label="Đang tải banner">
          <div className="tv1-container">
            <div
              className="tv1-skeleton-box"
              style={{ height: 340, borderRadius: 20 }}
            />
          </div>
        </section>
      ) : bannerError ? (
        <section className="tv1-hero-slider" aria-label="Lỗi tải banner">
          <div className="tv1-container">
            <div className="tv1-account-card" style={{ textAlign: "center" }}>
              <p style={{ color: "#ff7a82", marginBottom: 12 }}>
                ⚠ {bannerError}
              </p>
              <button
                type="button"
                className="tv1-btn-secondary"
                onClick={fetchBanners}
              >
                ↻ Thử lại
              </button>
            </div>
          </div>
        </section>
      ) : currentBanner ? (
        <section className="tv1-hero-slider" aria-label="Banner nổi bật">
          <div className="tv1-container">
            <div className="tv1-hero-slide-card">
              <div className="tv1-hero-slide-info">
                <span className="tv1-hero-pill">
                  {currentBanner.badge || "★ MOVIE BOOKING CINEMA"}
                </span>
                <h1 className="tv1-hero-slide-title">{currentBanner.title}</h1>
                <p className="tv1-hero-slide-desc">{currentBanner.subtitle}</p>

                <div className="tv1-hero-cta-group">
                  <Link
                    to={currentBanner.linkUrl || "/movies"}
                    className="tv1-btn-neon"
                  >
                    <span>{currentBanner.ctaText || "Đặt vé ngay"}</span>
                    <span aria-hidden="true">→</span>
                  </Link>
                  <Link to="/showtimes" className="tv1-btn-secondary">
                    <span>📅 Xem lịch chiếu</span>
                  </Link>
                </div>
              </div>

              <div className="tv1-hero-slide-media">
                <img
                  src={currentBanner.imageUrl}
                  alt={currentBanner.title}
                  onError={(e) => {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src =
                      "https://placehold.co/1280x560/120709/e50914?text=MOVIE+BOOKING";
                  }}
                />
              </div>
            </div>

            {banners.length > 1 && (
              <div className="tv1-hero-controls">
                <div className="tv1-hero-dots" role="tablist">
                  {banners.map((b, idx) => (
                    <button
                      key={b._id || idx}
                      type="button"
                      className={`tv1-hero-dot ${
                        idx === activeSlide ? "is-active" : ""
                      }`}
                      onClick={() => setActiveSlide(idx)}
                      aria-label={`Chuyển tới banner ${idx + 1}`}
                    />
                  ))}
                </div>

                <div className="tv1-hero-arrows">
                  <button
                    type="button"
                    className="tv1-hero-arrow"
                    onClick={() =>
                      setActiveSlide(
                        (prev) => (prev - 1 + banners.length) % banners.length
                      )
                    }
                    aria-label="Banner trước"
                  >
                    ‹
                  </button>
                  <button
                    type="button"
                    className="tv1-hero-arrow"
                    onClick={() =>
                      setActiveSlide((prev) => (prev + 1) % banners.length)
                    }
                    aria-label="Banner tiếp theo"
                  >
                    ›
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>
      ) : null}

      {/* 2. THANH ĐIỀU HƯỚNG ĐẶT VÉ NHANH */}
      <section className="tv1-quick-strip" aria-label="Tiện ích đặt vé nhanh">
        <div className="tv1-container">
          <div className="tv1-quick-strip-inner">
            <Link to="/movies" className="tv1-quick-card">
              <div className="tv1-quick-icon" aria-hidden="true">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <rect x="2.5" y="4" width="19" height="16" rx="2.5" />
                  <path d="M7 4v16M17 4v16M2.5 9h4.5M17 9h4.5M2.5 15h4.5M17 15h4.5" />
                  <polygon
                    points="10.5 9.5 15 12 10.5 14.5 10.5 9.5"
                    fill="currentColor"
                  />
                </svg>
              </div>
              <div>
                <strong>Chọn Phim Đang Chiếu</strong>
                <span>Khám phá bom tấn mới nhất</span>
              </div>
            </Link>

            <Link to="/cinemas" className="tv1-quick-card">
              <div className="tv1-quick-icon" aria-hidden="true">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M12 21s-7-5.6-7-11.2A7 7 0 0 1 19 9.8C19 15.4 12 21 12 21Z" />
                  <circle cx="12" cy="9.8" r="2.6" fill="currentColor" />
                </svg>
              </div>
              <div>
                <strong>Hệ Thống Rạp Chiếu</strong>
                <span>Tìm cụm rạp gần bạn nhất</span>
              </div>
            </Link>

            <Link to="/showtimes" className="tv1-quick-card">
              <div className="tv1-quick-icon" aria-hidden="true">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M3 8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2.2a2.2 2.2 0 0 0 0 3.6V16a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2.2a2.2 2.2 0 0 0 0-3.6V8Z" />
                  <path d="M10 6v12" strokeDasharray="2 2.5" />
                  <path d="m14.8 10.2.7 1.3 1.4.2-1 1 .2 1.4-1.3-.7-1.3.7.2-1.4-1-1 1.4-.2.7-1.3Z" fill="currentColor" />
                </svg>
              </div>
              <div>
                <strong>Lịch Chiếu &amp; Giữ Ghế</strong>
                <span>Chọn ghế VIP &amp; Sweetbox</span>
              </div>
            </Link>

            <Link
              to={isAuthenticated ? "/profile" : "/register"}
              className="tv1-quick-card"
            >
              <div className="tv1-quick-icon" aria-hidden="true">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="m3.5 17 1.6-9 4.5 3.6L12 5l2.4 6.6 4.5-3.6 1.6 9H3.5Z" />
                  <path d="M4 20h16" />
                </svg>
              </div>
              <div>
                <strong>Thẻ Thành Viên M&apos;Friends</strong>
                <span>Tích điểm mỗi lần đặt vé</span>
              </div>
            </Link>
          </div>
        </div>
      </section>

      {/* 3. PHIM ĐANG CHIẾU (TÍCH HỢP API CỦA TV2) */}
      <section className="tv1-section" aria-labelledby="home-now-showing-title">
        <div className="tv1-container">
          <div className="tv1-section-head">
            <div>
              <span className="tv1-section-kicker">Tại rạp hôm nay</span>
              <h2 id="home-now-showing-title" className="tv1-section-title">
                Phim Đang Chiếu
              </h2>
            </div>
            <Link to="/movies" className="tv1-view-all-link">
              <span>Xem tất cả phim</span>
              <span aria-hidden="true">→</span>
            </Link>
          </div>

          {loadingMovies ? (
            <div className="tv1-movie-grid" aria-busy="true">
              {Array.from({ length: 4 }).map((_, i) => (
                <div
                  key={i}
                  className="tv1-skeleton-box"
                  style={{ height: 410 }}
                />
              ))}
            </div>
          ) : nowShowing.length === 0 ? (
            <div className="tv1-account-card" style={{ textAlign: "center" }}>
              <p style={{ color: "#a1a1aa", marginBottom: 14 }}>
                Danh sách phim đang chiếu đang được cập nhật từ hệ thống rạp.
              </p>
              <Link to="/movies" className="tv1-btn-secondary">
                Mở trang Danh sách phim
              </Link>
            </div>
          ) : (
            <div className="tv1-movie-grid">
              {nowShowing.map((movie) => (
                <HomeMovieCard key={movie._id || movie.id} movie={movie} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 4. PHIM SẮP CHIẾU (TÍCH HỢP API CỦA TV2) */}
      <section className="tv1-section" aria-labelledby="home-upcoming-title">
        <div className="tv1-container">
          <div className="tv1-section-head">
            <div>
              <span className="tv1-section-kicker">Sắp ra mắt</span>
              <h2 id="home-upcoming-title" className="tv1-section-title">
                Phim Sắp Chiếu
              </h2>
            </div>
            <Link to="/movies" className="tv1-view-all-link">
              <span>Khám phá thêm</span>
              <span aria-hidden="true">→</span>
            </Link>
          </div>

          {loadingMovies ? (
            <div className="tv1-movie-grid" aria-busy="true">
              {Array.from({ length: 4 }).map((_, i) => (
                <div
                  key={i}
                  className="tv1-skeleton-box"
                  style={{ height: 410 }}
                />
              ))}
            </div>
          ) : upcoming.length === 0 ? (
            <div className="tv1-account-card" style={{ textAlign: "center" }}>
              <p style={{ color: "#a1a1aa", margin: 0 }}>
                Các suất chiếu sớm (Sneak Show) và phim sắp khởi chiếu sẽ sớm
                được mở bán.
              </p>
            </div>
          ) : (
            <div className="tv1-movie-grid">
              {upcoming.map((movie) => (
                <HomeMovieCard key={movie._id || movie.id} movie={movie} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 5. KHUYẾN MÃI NỔI BẬT (DỮ LIỆU THẬT TỪ MONGODB) */}
      <section className="tv1-section" aria-labelledby="home-promo-title">
        <div className="tv1-container">
          <div className="tv1-section-head">
            <div>
              <span className="tv1-section-kicker">Đặc quyền rạp phim</span>
              <h2 id="home-promo-title" className="tv1-section-title">
                Khuyến Mãi Nổi Bật
              </h2>
            </div>
            <Link to="/promotions" className="tv1-view-all-link">
              <span>Tất cả ưu đãi</span>
              <span aria-hidden="true">→</span>
            </Link>
          </div>

          {loadingPromotions ? (
            <div className="tv1-content-grid-3" aria-busy="true">
              {Array.from({ length: 3 }).map((_, idx) => (
                <div
                  key={idx}
                  className="tv1-skeleton-box"
                  style={{ height: 320 }}
                />
              ))}
            </div>
          ) : promoError ? (
            <div className="tv1-account-card" style={{ textAlign: "center" }}>
              <p style={{ color: "#ff7a82", marginBottom: 12 }}>
                ⚠ {promoError}
              </p>
              <button
                type="button"
                className="tv1-btn-secondary"
                onClick={fetchPromotions}
              >
                ↻ Thử lại
              </button>
            </div>
          ) : promotions.length === 0 ? (
            <div className="tv1-account-card" style={{ textAlign: "center" }}>
              <p style={{ color: "#a1a1aa", margin: 0 }}>
                Hiện chưa có chương trình khuyến mãi nào.
              </p>
            </div>
          ) : (
            <div className="tv1-content-grid-3">
              {promotions.map((promo) => (
                <article key={promo._id} className="tv1-content-card">
                  <div className="tv1-content-thumb">
                    <img
                      src={promo.imageUrl}
                      alt={promo.title}
                      loading="lazy"
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src =
                          "https://placehold.co/640x360/16080b/e50914?text=PROMOTION";
                      }}
                    />
                    <span className="tv1-content-tag">
                      {promo.tag || "Khuyến mãi"}
                    </span>
                  </div>
                  <div className="tv1-content-body">
                    <span className="tv1-content-date">
                      Hiệu lực: {formatDate(promo.startDate)} –{" "}
                      {formatDate(promo.endDate)}
                    </span>
                    <h3 className="tv1-content-title">{promo.title}</h3>
                    <p className="tv1-content-summary">{promo.summary}</p>
                    <Link
                      to={`/promotions?highlight=${promo._id}`}
                      className="tv1-red-link"
                      style={{ fontSize: "13.5px" }}
                    >
                      Xem chi tiết chương trình →
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 6. TIN TỨC ĐIỆN ẢNH (DỮ LIỆU THẬT TỪ MONGODB) */}
      <section className="tv1-section" aria-labelledby="home-news-title">
        <div className="tv1-container">
          <div className="tv1-section-head">
            <div>
              <span className="tv1-section-kicker">Góc điện ảnh</span>
              <h2 id="home-news-title" className="tv1-section-title">
                Tin Tức Điện Ảnh
              </h2>
            </div>
            <Link to="/news" className="tv1-view-all-link">
              <span>Xem tất cả tin tức</span>
              <span aria-hidden="true">→</span>
            </Link>
          </div>

          {loadingNews ? (
            <div className="tv1-content-grid-3" aria-busy="true">
              {Array.from({ length: 3 }).map((_, idx) => (
                <div
                  key={idx}
                  className="tv1-skeleton-box"
                  style={{ height: 320 }}
                />
              ))}
            </div>
          ) : newsError ? (
            <div className="tv1-account-card" style={{ textAlign: "center" }}>
              <p style={{ color: "#ff7a82", marginBottom: 12 }}>
                ⚠ {newsError}
              </p>
              <button
                type="button"
                className="tv1-btn-secondary"
                onClick={fetchNews}
              >
                ↻ Thử lại
              </button>
            </div>
          ) : newsList.length === 0 ? (
            <div className="tv1-account-card" style={{ textAlign: "center" }}>
              <p style={{ color: "#a1a1aa", margin: 0 }}>
                Hiện chưa có bài viết tin tức nào.
              </p>
            </div>
          ) : (
            <div className="tv1-content-grid-3">
              {newsList.map((article) => (
                <article key={article._id} className="tv1-content-card">
                  <div className="tv1-content-thumb">
                    <img
                      src={article.thumbnail}
                      alt={article.title}
                      loading="lazy"
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src =
                          "https://placehold.co/640x380/140709/e50914?text=CINEMA+NEWS";
                      }}
                    />
                    <span className="tv1-content-tag">
                      {article.category || "Điện ảnh"}
                    </span>
                  </div>
                  <div className="tv1-content-body">
                    <span className="tv1-content-date">
                      Ngày đăng: {formatDate(article.publishedAt)}
                    </span>
                    <h3 className="tv1-content-title">{article.title}</h3>
                    <p className="tv1-content-summary">{article.summary}</p>
                    <Link
                      to={`/news/${article._id}`}
                      className="tv1-red-link"
                      style={{ fontSize: "13.5px" }}
                    >
                      Đọc bài viết →
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

export default Home;
