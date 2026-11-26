import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { reviewService, errMsg } from "../services/reviewService";
import StarRating from "./StarRating";
import "../styles/tv2.css";

const PAGE_SIZE = 5;
const EMPTY_STATS = { average: 0, count: 0, distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 } };
const fmtDate = (d) => new Date(d).toLocaleDateString("vi-VN");

/** Khối đánh giá & bình luận. Đặt cuối trang MovieDetail: <ReviewSection movieId={movie._id} /> */
export default function ReviewSection({ movieId }) {
  const auth = useAuth();
  const user = auth?.user;
  const myId = user?.id || user?._id;

  const [reviews, setReviews] = useState([]);
  const [stats, setStats] = useState(EMPTY_STATS);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");

  const [mine, setMine] = useState(null);
  const [editing, setEditing] = useState(false);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState(null);

  const loadFirst = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await reviewService.listByMovie(movieId, { page: 1, limit: PAGE_SIZE });
      setReviews(res.data.reviews);
      setStats(res.data.stats);
      setPagination(res.data.pagination);
    } catch (err) {
      setError(errMsg(err, "Không tải được đánh giá"));
    } finally {
      setLoading(false);
    }
  }, [movieId]);

  const loadMine = useCallback(async () => {
    if (!myId) {
      setMine(null);
      return;
    }
    try {
      const res = await reviewService.getMine(movieId);
      setMine(res.data || null);
    } catch {
      setMine(null);
    }
  }, [movieId, myId]);

  useEffect(() => { loadFirst(); }, [loadFirst]);
  useEffect(() => { loadMine(); }, [loadMine]);

  // Đồng bộ form theo đánh giá hiện có của mình
  useEffect(() => {
    setRating(mine ? mine.rating : 0);
    setComment(mine ? mine.comment || "" : "");
    setEditing(false);
  }, [mine]);

  const loadMore = async () => {
    setLoadingMore(true);
    try {
      const res = await reviewService.listByMovie(movieId, { page: pagination.page + 1, limit: PAGE_SIZE });
      setReviews((prev) => [...prev, ...res.data.reviews]);
      setPagination(res.data.pagination);
    } catch (err) {
      setNotice({ type: "error", text: errMsg(err, "Không tải thêm được đánh giá") });
    } finally {
      setLoadingMore(false);
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!rating) {
      setNotice({ type: "error", text: "Vui lòng chọn số sao trước khi gửi." });
      return;
    }
    setSaving(true);
    setNotice(null);
    try {
      if (mine) await reviewService.update(mine.id, { rating, comment });
      else await reviewService.create(movieId, { rating, comment });
      setNotice({ type: "ok", text: mine ? "Đã cập nhật đánh giá của bạn." : "Cảm ơn bạn đã đánh giá phim!" });
      await Promise.all([loadFirst(), loadMine()]);
    } catch (err) {
      setNotice({ type: "error", text: errMsg(err, "Không gửi được đánh giá") });
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!mine || !window.confirm("Bạn chắc chắn muốn xóa đánh giá này?")) return;
    setSaving(true);
    setNotice(null);
    try {
      await reviewService.remove(mine.id);
      setMine(null);
      setNotice({ type: "ok", text: "Đã xóa đánh giá của bạn." });
      await loadFirst();
    } catch (err) {
      setNotice({ type: "error", text: errMsg(err, "Không xóa được đánh giá") });
    } finally {
      setSaving(false);
    }
  };

  const showForm = !!myId && (!mine || editing);

  return (
    <section className="tv2-reviews" aria-labelledby="tv2-reviews-title">
      <h2 id="tv2-reviews-title" className="tv2-reviews__title">Đánh giá từ khán giả</h2>

      <div className="tv2-reviews__summary">
        <div className="tv2-reviews__avg">
          <strong>{stats.count ? stats.average.toFixed(1) : "–"}</strong>
          <StarRating value={stats.average} size={18} />
          <span>{stats.count ? `${stats.count} đánh giá` : "Chưa có đánh giá"}</span>
        </div>
        <div className="tv2-bars">
          {[5, 4, 3, 2, 1].map((s) => (
            <div className="tv2-bar" key={s}>
              <span>{s} ★</span>
              <div className="tv2-bar__track"><div className="tv2-bar__fill" style={{ width: `${stats.count ? (stats.distribution[s] / stats.count) * 100 : 0}%` }} /></div>
              <span>{stats.distribution[s]}</span>
            </div>
          ))}
        </div>
      </div>

      {!myId && (
        <p className="tv2-note tv2-note--warn">
          <Link to="/login" style={{ color: "inherit", fontWeight: 700 }}>Đăng nhập</Link> để viết đánh giá cho phim này.
        </p>
      )}

      {showForm && (
        <form className="tv2-review-form" onSubmit={submit}>
          <h3>{mine ? "Sửa đánh giá của bạn" : "Viết đánh giá của bạn"}</h3>
          <div className="tv2-review-form__row">
            <StarRating value={rating} onChange={setRating} size={22} />
            <textarea className="tv2-field" value={comment} maxLength={1000} placeholder="Bạn thấy bộ phim này thế nào? (không bắt buộc)" aria-label="Nội dung bình luận" onChange={(e) => setComment(e.target.value)} />
            <div className="tv2-review-form__actions">
              <button type="submit" className="tv2-btn tv2-btn--primary" disabled={saving}>{saving ? "Đang gửi..." : mine ? "Lưu thay đổi" : "Gửi đánh giá"}</button>
              {mine && <button type="button" className="tv2-btn" disabled={saving} onClick={() => setEditing(false)}>Hủy</button>}
            </div>
          </div>
        </form>
      )}

      {myId && mine && !editing && (
        <div className="tv2-review-mine">
          <h3>Đánh giá của bạn</h3>
          <StarRating value={mine.rating} size={18} />
          {mine.comment && <p className="tv2-review__text">{mine.comment}</p>}
          {mine.status === "hidden" && <p className="tv2-note tv2-note--warn">Đánh giá này đang bị quản trị viên ẩn nên người khác không nhìn thấy.</p>}
          <div className="tv2-review-form__actions" style={{ marginTop: 12 }}>
            <button type="button" className="tv2-btn tv2-btn--sm" onClick={() => setEditing(true)}>Sửa</button>
            <button type="button" className="tv2-btn tv2-btn--sm tv2-btn--danger" disabled={saving} onClick={remove}>Xóa</button>
          </div>
        </div>
      )}

      {notice && <p className={`tv2-note tv2-note--${notice.type}`} role="status">{notice.text}</p>}

      <div className="tv2-reviews__list">
        {loading && <p className="tv2-empty">Đang tải đánh giá...</p>}
        {!loading && error && (
          <div className="tv2-note tv2-note--error" role="alert">
            {error} <button type="button" className="tv2-btn tv2-btn--sm" onClick={loadFirst}>Thử lại</button>
          </div>
        )}
        {!loading && !error && reviews.length === 0 && <p className="tv2-empty">Chưa có đánh giá nào. Hãy là người đầu tiên chia sẻ cảm nhận về phim này.</p>}
        {reviews.map((r) => (
          <article className="tv2-review" key={r.id}>
            <div className="tv2-review__head">
              <div className="tv2-avatar" aria-hidden="true">{(r.user?.fullName || "?").trim().charAt(0).toUpperCase()}</div>
              <div>
                <p className="tv2-review__name">{r.user?.fullName || "Người dùng"}{r.user?.id === myId ? " (Bạn)" : ""}</p>
                <p className="tv2-review__date">{fmtDate(r.createdAt)}</p>
              </div>
              <div style={{ marginLeft: "auto" }}><StarRating value={r.rating} size={16} /></div>
            </div>
            {r.comment && <p className="tv2-review__text">{r.comment}</p>}
          </article>
        ))}
      </div>

      {pagination.page < pagination.totalPages && (
        <div style={{ textAlign: "center", marginTop: 16 }}>
          <button type="button" className="tv2-btn" disabled={loadingMore} onClick={loadMore}>{loadingMore ? "Đang tải..." : "Xem thêm đánh giá"}</button>
        </div>
      )}
    </section>
  );
}
