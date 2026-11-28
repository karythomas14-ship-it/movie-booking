import { useState, useEffect, useCallback } from "react";
import { Link, useParams } from "react-router-dom";
import {
  getPublishedNews,
  getNewsDetail,
  resolveContentError,
} from "../../services/contentService";
import "../../styles/tv1-theme.css";
import "../../styles/tv1-content.css";

function News() {
  const { id } = useParams();

  const [articles, setArticles] = useState([]);
  const [selectedArticle, setSelectedArticle] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorState, setErrorState] = useState(null);
  const [categoryFilter, setCategoryFilter] = useState("");

  const fetchNewsData = useCallback(async () => {
    setLoading(true);
    setErrorState(null);

    if (id) {
      try {
        const article = await getNewsDetail(id);
        setSelectedArticle(article || null);
      } catch (err) {
        setSelectedArticle(null);
        setErrorState(
          resolveContentError(err, "Không tìm thấy bài viết tin tức.")
        );
      } finally {
        setLoading(false);
      }
      return;
    }

    setSelectedArticle(null);
    try {
      const list = await getPublishedNews(
        categoryFilter ? { category: categoryFilter } : {}
      );
      setArticles(Array.isArray(list) ? list : []);
    } catch (err) {
      setArticles([]);
      setErrorState(
        resolveContentError(err, "Không thể tải danh sách bài viết tin tức.")
      );
    } finally {
      setLoading(false);
    }
  }, [id, categoryFilter]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchNewsData();
    }, 0);
    return () => clearTimeout(timer);
  }, [fetchNewsData]);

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

  if (id) {
    return (
      <div className="tv1-content-page">
        <div className="tv1-subpage-hero">
          <div className="tv1-container">
            <Link to="/news" className="tv1-red-link">
              ← Quay lại danh sách tin tức
            </Link>
            <h1 className="tv1-subpage-title" style={{ marginTop: 12 }}>
              {selectedArticle?.title || "Chi tiết bài viết"}
            </h1>
            {selectedArticle && (
              <p className="tv1-subpage-desc">
                Chuyên mục: <strong>{selectedArticle.category}</strong> • Ngày
                đăng: {formatDate(selectedArticle.publishedAt)} •{" "}
                {selectedArticle.author}
              </p>
            )}
          </div>
        </div>

        <div className="tv1-container">
          {loading ? (
            <div className="tv1-skeleton-box" style={{ height: 320 }} />
          ) : errorState && errorState.type !== "not_found" ? (
            <div className="tv1-account-card" style={{ textAlign: "center" }}>
              <h3 style={{ color: "#ff7a82", marginBottom: 10 }}>
                ⚠ Không thể tải bài viết
              </h3>
              <p style={{ color: "#a1a1aa", marginBottom: 16 }}>
                {errorState.message}
              </p>
              <div
                style={{
                  display: "flex",
                  gap: 12,
                  justifyContent: "center",
                  flexWrap: "wrap",
                }}
              >
                <button
                  type="button"
                  className="tv1-btn-neon"
                  onClick={fetchNewsData}
                >
                  ↻ Thử lại
                </button>
                <Link to="/news" className="tv1-btn-secondary">
                  Quay lại danh sách
                </Link>
              </div>
            </div>
          ) : !selectedArticle ? (
            <div className="tv1-account-card" style={{ textAlign: "center" }}>
              <h3>Không tìm thấy bài viết</h3>
              <p style={{ color: "#a1a1aa", marginBottom: 16 }}>
                Bài viết này không tồn tại hoặc chưa được xuất bản.
              </p>
              <Link to="/news" className="tv1-btn-secondary">
                Xem các tin tức khác
              </Link>
            </div>
          ) : (
            <article
              className="tv1-account-card"
              style={{ maxWidth: 860, margin: "0 auto" }}
            >
              <img
                src={selectedArticle.thumbnail}
                alt={selectedArticle.title}
                onError={(e) => {
                  e.currentTarget.onerror = null;
                  e.currentTarget.src =
                    "https://placehold.co/640x380/140709/e50914?text=CINEMA+NEWS";
                }}
                style={{
                  width: "100%",
                  maxHeight: 420,
                  objectFit: "cover",
                  borderRadius: 12,
                  marginBottom: 24,
                }}
              />
              <p
                style={{
                  fontSize: 17,
                  fontWeight: 600,
                  color: "#ffffff",
                  lineHeight: 1.65,
                  marginBottom: 18,
                }}
              >
                {selectedArticle.summary}
              </p>
              <div
                style={{
                  fontSize: 15.5,
                  lineHeight: 1.8,
                  color: "#d4d4d8",
                  whiteSpace: "pre-line",
                }}
              >
                {selectedArticle.content}
              </div>
            </article>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="tv1-content-page">
      <div className="tv1-subpage-hero">
        <div className="tv1-container">
          <span className="tv1-section-kicker">★ BẢN TIN ĐIỆN ẢNH</span>
          <h1 className="tv1-subpage-title">Tin Tức &amp; Góc Điện Ảnh</h1>
          <p className="tv1-subpage-desc">
            Cập nhật thông tin công nghệ phòng chiếu, kinh nghiệm chọn ghế đẹp
            và hướng dẫn sử dụng các tiện ích đặt vé trực tuyến.
          </p>
        </div>
      </div>

      <div className="tv1-container">
        <div
          style={{
            display: "flex",
            gap: 10,
            flexWrap: "wrap",
            marginBottom: 24,
          }}
        >
          {[
            "",
            "Công nghệ rạp",
            "Kinh nghiệm xem phim",
            "Hướng dẫn thành viên",
          ].map((cat) => (
            <button
              key={cat || "all"}
              type="button"
              className={
                categoryFilter === cat ? "tv1-btn-neon" : "tv1-btn-secondary"
              }
              style={{ minHeight: 38, padding: "6px 16px", fontSize: 13.5 }}
              onClick={() => setCategoryFilter(cat)}
            >
              {cat || "Tất cả chuyên mục"}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="tv1-content-grid-3" aria-busy="true">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div
                key={idx}
                className="tv1-skeleton-box"
                style={{ height: 350 }}
              />
            ))}
          </div>
        ) : errorState ? (
          <div className="tv1-account-card" style={{ textAlign: "center" }}>
            <h3 style={{ color: "#ff7a82", marginBottom: 8 }}>
              ⚠{" "}
              {errorState.type === "network"
                ? "Không thể kết nối máy chủ"
                : "Lỗi tải danh sách tin tức"}
            </h3>
            <p style={{ color: "#a1a1aa", marginBottom: 16 }}>
              {errorState.message}
            </p>
            <button
              type="button"
              className="tv1-btn-neon"
              onClick={fetchNewsData}
            >
              ↻ Thử lại
            </button>
          </div>
        ) : articles.length === 0 ? (
          <div className="tv1-account-card" style={{ textAlign: "center" }}>
            <h3 style={{ marginBottom: 8 }}>
              Hiện chưa có bài viết tin tức nào.
            </h3>
            {categoryFilter && (
              <button
                type="button"
                className="tv1-btn-secondary"
                style={{ marginTop: 8 }}
                onClick={() => setCategoryFilter("")}
              >
                Xem tất cả chuyên mục
              </button>
            )}
          </div>
        ) : (
          <div className="tv1-content-grid-3">
            {articles.map((article) => (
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
                  <h2 className="tv1-content-title">{article.title}</h2>
                  <p className="tv1-content-summary">{article.summary}</p>
                  <Link
                    to={`/news/${article._id}`}
                    className="tv1-red-link"
                    style={{ fontSize: 14, marginTop: 6 }}
                  >
                    Đọc chi tiết bài viết →
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default News;
