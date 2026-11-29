import { useState, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import { getPublishedFaqs } from "../../services/contentService";
import "../../styles/tv1-theme.css";
import "../../styles/tv1-content.css";

function Faq() {
  const [faqs, setFaqs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchKeyword, setSearchKeyword] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [openId, setOpenId] = useState("");

  useEffect(() => {
    let isMounted = true;
    const timer = setTimeout(() => {
      if (!isMounted) return;
      setLoading(true);
      setError("");

      getPublishedFaqs()
        .then((list) => {
          if (!isMounted) return;
          const publishedOnly = Array.isArray(list)
            ? list.filter((item) => item?.isPublished !== false)
            : [];
          setFaqs(publishedOnly);
          if (publishedOnly.length > 0) {
            setOpenId(String(publishedOnly[0]._id || publishedOnly[0].id));
          }
        })
        .catch(() => {
          if (!isMounted) return;
          setFaqs([]);
          setError("Không thể tải danh sách câu hỏi thường gặp từ máy chủ.");
        })
        .finally(() => {
          if (isMounted) setLoading(false);
        });
    }, 0);

    return () => {
      isMounted = false;
      clearTimeout(timer);
    };
  }, []);

  const categories = useMemo(() => {
    const set = new Set();
    faqs.forEach((f) => {
      if (f.category) set.add(f.category);
    });
    return Array.from(set);
  }, [faqs]);

  const filteredFaqs = useMemo(() => {
    const kw = searchKeyword.trim().toLowerCase();
    return faqs.filter((item) => {
      if (categoryFilter && item.category !== categoryFilter) {
        return false;
      }
      if (!kw) return true;
      return (
        String(item.question || "")
          .toLowerCase()
          .includes(kw) ||
        String(item.answer || "")
          .toLowerCase()
          .includes(kw) ||
        String(item.category || "")
          .toLowerCase()
          .includes(kw)
      );
    });
  }, [faqs, searchKeyword, categoryFilter]);

  return (
    <div className="tv1-content-page">
      <div className="tv1-subpage-hero">
        <div className="tv1-container">
          <span className="tv1-section-kicker">★ TRUNG TÂM TRỢ GIÚP</span>
          <h1 className="tv1-subpage-title">Câu Hỏi Thường Gặp (FAQ)</h1>
          <p className="tv1-subpage-desc">
            Giải đáp nhanh các thắc mắc về quy trình đặt vé, giữ ghế thời gian
            thực, sử dụng vé điện tử QR và tích điểm thành viên M&apos;Friends.
          </p>
        </div>
      </div>

      <div className="tv1-container" style={{ maxWidth: 880 }}>
        {/* Ô tìm kiếm FAQ */}
        <div
          className="tv1-search-box"
          style={{ marginBottom: 16, height: 50 }}
        >
          <span className="tv1-search-icon" aria-hidden="true">
            🔍
          </span>
          <input
            type="search"
            placeholder="Tìm câu hỏi theo từ khóa (VD: điểm thành viên, vé QR, giữ ghế, quên mật khẩu)..."
            value={searchKeyword}
            onChange={(e) => setSearchKeyword(e.target.value)}
            aria-label="Tìm kiếm câu hỏi thường gặp"
          />
        </div>

        {/* Bộ lọc danh mục */}
        {categories.length > 0 && (
          <div
            style={{
              display: "flex",
              gap: 8,
              flexWrap: "wrap",
              marginBottom: 22,
            }}
          >
            <button
              type="button"
              className={
                categoryFilter === "" ? "tv1-btn-neon" : "tv1-btn-secondary"
              }
              style={{ minHeight: 36, padding: "5px 14px", fontSize: 13 }}
              onClick={() => setCategoryFilter("")}
            >
              Tất cả ({faqs.length})
            </button>
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                className={
                  categoryFilter === cat ? "tv1-btn-neon" : "tv1-btn-secondary"
                }
                style={{ minHeight: 36, padding: "5px 14px", fontSize: 13 }}
                onClick={() => setCategoryFilter(cat)}
              >
                {cat}
              </button>
            ))}
          </div>
        )}

        {/* Trạng thái Loading / Lỗi / Rỗng / Danh sách Accordion */}
        {loading ? (
          <div style={{ display: "grid", gap: 12 }}>
            {Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={idx}
                className="tv1-skeleton-box"
                style={{ height: 74 }}
              />
            ))}
          </div>
        ) : error ? (
          <div className="tv1-account-card" style={{ textAlign: "center" }}>
            <p style={{ color: "#f87171", margin: 0 }}>{error}</p>
          </div>
        ) : filteredFaqs.length === 0 ? (
          <div className="tv1-account-card" style={{ textAlign: "center" }}>
            <h3 style={{ color: "#fff", marginTop: 0 }}>
              {faqs.length === 0
                ? "Hiện chưa có câu hỏi thường gặp nào được xuất bản"
                : "Không tìm thấy câu hỏi phù hợp với từ khóa"}
            </h3>
            <p style={{ color: "#a1a1aa", marginBottom: 0 }}>
              {faqs.length === 0
                ? "Quản trị viên có thể bổ sung và xuất bản câu hỏi tại mục Quản lý FAQ (/admin/faqs)."
                : "Hãy thử tìm kiếm bằng từ khóa khác hoặc gửi trực tiếp câu hỏi cho chúng tôi."}
            </p>
          </div>
        ) : (
          <div className="tv1-faq-list">
            {filteredFaqs.map((item) => {
              const itemId = String(item._id || item.id);
              const isOpen = openId === itemId;
              return (
                <div
                  key={itemId}
                  className={`tv1-faq-item ${isOpen ? "is-open" : ""}`}
                >
                  <button
                    type="button"
                    className="tv1-faq-question"
                    onClick={() => setOpenId(isOpen ? "" : itemId)}
                    aria-expanded={isOpen}
                  >
                    <span>
                      <small
                        style={{
                          display: "block",
                          fontSize: 12,
                          color: "#ff5c66",
                          marginBottom: 4,
                        }}
                      >
                        {item.category}
                      </small>
                      {item.question}
                    </span>
                    <span style={{ color: "#ff5c66", fontSize: 20 }}>
                      {isOpen ? "−" : "+"}
                    </span>
                  </button>
                  {isOpen && (
                    <div
                      className="tv1-faq-answer"
                      style={{ whiteSpace: "pre-line" }}
                    >
                      {item.answer}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        <div
          className="tv1-account-card"
          style={{ marginTop: 30, textAlign: "center" }}
        >
          <p style={{ margin: "0 0 12px", color: "#d4d4d8" }}>
            Chưa tìm thấy câu trả lời bạn cần?
          </p>
          <Link to="/contact" className="tv1-btn-neon">
            Gửi câu hỏi tới bộ phận Hỗ trợ
          </Link>
        </div>
      </div>
    </div>
  );
}

export default Faq;
