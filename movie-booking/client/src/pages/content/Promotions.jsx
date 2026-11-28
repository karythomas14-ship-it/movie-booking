import { useState, useEffect, useCallback } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  getPublicPromotions,
  resolveContentError,
} from "../../services/contentService";
import "../../styles/tv1-theme.css";
import "../../styles/tv1-content.css";

function Promotions() {
  const [searchParams] = useSearchParams();
  const highlightId = searchParams.get("highlight") || "";

  const [promotions, setPromotions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorState, setErrorState] = useState(null);
  const [selectedPromo, setSelectedPromo] = useState(null);

  const fetchPromotions = useCallback(async () => {
    setLoading(true);
    setErrorState(null);
    try {
      const list = await getPublicPromotions();
      const safeList = Array.isArray(list) ? list : [];
      setPromotions(safeList);
      if (highlightId) {
        const found = safeList.find(
          (p) => String(p._id) === String(highlightId)
        );
        if (found) setSelectedPromo(found);
      }
    } catch (err) {
      setPromotions([]);
      setErrorState(
        resolveContentError(
          err,
          "Không thể tải danh sách chương trình khuyến mãi."
        )
      );
    } finally {
      setLoading(false);
    }
  }, [highlightId]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchPromotions();
    }, 0);
    return () => clearTimeout(timer);
  }, [fetchPromotions]);

  const formatDate = (dateStr) => {
    if (!dateStr) return "Đang cập nhật";
    try {
      return new Date(dateStr).toLocaleDateString("vi-VN", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      });
    } catch {
      return "Đang cập nhật";
    }
  };

  return (
    <div className="tv1-content-page">
      <div className="tv1-subpage-hero">
        <div className="tv1-container">
          <span className="tv1-section-kicker">★ ƯU ĐÃI &amp; ĐẶC QUYỀN</span>
          <h1 className="tv1-subpage-title">Chương Trình Khuyến Mãi</h1>
          <p className="tv1-subpage-desc">
            Tổng hợp các chương trình ưu đãi giá vé, quyền lợi tích điểm thẻ
            thành viên M&apos;Friends và sự kiện đặc biệt tại hệ thống rạp Movie
            Booking.
          </p>
        </div>
      </div>

      <div className="tv1-container">
        {loading ? (
          <div className="tv1-content-grid-3" aria-busy="true">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div
                key={idx}
                className="tv1-skeleton-box"
                style={{ height: 340 }}
              />
            ))}
          </div>
        ) : errorState ? (
          <div className="tv1-account-card" style={{ textAlign: "center" }}>
            <h3 style={{ color: "#ff7a82", marginBottom: 8 }}>
              ⚠{" "}
              {errorState.type === "network"
                ? "Không thể kết nối máy chủ"
                : "Lỗi tải chương trình khuyến mãi"}
            </h3>
            <p style={{ color: "#a1a1aa", marginBottom: 16 }}>
              {errorState.message}
            </p>
            <button
              type="button"
              className="tv1-btn-neon"
              onClick={fetchPromotions}
            >
              ↻ Thử lại
            </button>
          </div>
        ) : promotions.length === 0 ? (
          <div className="tv1-account-card" style={{ textAlign: "center" }}>
            <h3 style={{ marginBottom: 8 }}>
              Hiện chưa có chương trình khuyến mãi nào.
            </h3>
            <p style={{ color: "#a1a1aa", margin: 0 }}>
              Vui lòng quay lại sau để cập nhật những ưu đãi mới nhất.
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
                    {promo.tag || "Ưu đãi"}
                  </span>
                </div>

                <div className="tv1-content-body">
                  <span className="tv1-content-date">
                    Thời gian: {formatDate(promo.startDate)} –{" "}
                    {formatDate(promo.endDate)}
                  </span>
                  <h2 className="tv1-content-title">{promo.title}</h2>
                  <p className="tv1-content-summary">{promo.summary}</p>

                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      marginTop: 8,
                    }}
                  >
                    <button
                      type="button"
                      className="tv1-btn-secondary"
                      style={{
                        minHeight: 38,
                        padding: "6px 14px",
                        fontSize: 13,
                      }}
                      onClick={() => setSelectedPromo(promo)}
                    >
                      Xem thể lệ
                    </button>
                    <Link to="/showtimes" className="tv1-red-link">
                      Đặt vé ngay →
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      {/* Modal chi tiết chương trình khuyến mãi */}
      {selectedPromo && (
        <div
          className="tv1-modal-overlay"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedPromo(null);
          }}
        >
          <div className="tv1-modal-card" style={{ maxWidth: 560 }}>
            <div className="tv1-modal-header">
              <span className="tv1-modal-badge is-danger">
                {selectedPromo.tag || "Khuyến mãi"}
              </span>
              <h3>{selectedPromo.title}</h3>
            </div>
            <div className="tv1-modal-body">
              <img
                src={selectedPromo.imageUrl}
                alt={selectedPromo.title}
                onError={(e) => {
                  e.currentTarget.onerror = null;
                  e.currentTarget.src =
                    "https://placehold.co/640x360/16080b/e50914?text=PROMOTION";
                }}
                style={{
                  width: "100%",
                  borderRadius: 10,
                  maxHeight: 220,
                  objectFit: "cover",
                }}
              />
              <p style={{ fontSize: 13, color: "#a1a1aa", margin: 0 }}>
                Thời gian áp dụng:{" "}
                <strong style={{ color: "#fff" }}>
                  {formatDate(selectedPromo.startDate)} –{" "}
                  {formatDate(selectedPromo.endDate)}
                </strong>
              </p>
              <p style={{ lineHeight: 1.65, margin: 0 }}>
                {selectedPromo.content || selectedPromo.summary}
              </p>
            </div>
            <div className="tv1-modal-footer">
              <button
                type="button"
                className="tv1-btn-cancel"
                onClick={() => setSelectedPromo(null)}
              >
                Đóng
              </button>
              <Link to="/showtimes" className="tv1-btn-neon">
                Chọn suất chiếu
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Promotions;
