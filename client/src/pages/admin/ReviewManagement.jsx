import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { reviewService, errMsg } from "../../services/reviewService";
import StarRating from "../../components/StarRating";
import "../../styles/tv2.css";

const fmt = (d) => new Date(d).toLocaleString("vi-VN", { dateStyle: "short", timeStyle: "short" });

/** Admin: quản lý đánh giá — ẩn/hiện bình luận xấu, xóa. Route gợi ý: /admin/reviews */
export default function ReviewManagement() {
  const [rows, setRows] = useState([]);
  const [counts, setCounts] = useState({ total: 0, visible: 0, hidden: 0 });
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [status, setStatus] = useState("");
  const [q, setQ] = useState("");
  const [debouncedQ, setDebouncedQ] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [toast, setToast] = useState(null);

  const notify = (type, text) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 3000);
  };

  useEffect(() => {
    const t = setTimeout(() => { setDebouncedQ(q.trim()); setPage(1); }, 350);
    return () => clearTimeout(t);
  }, [q]);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await reviewService.adminList({ status: status || undefined, q: debouncedQ || undefined, page, limit: 10 });
      setRows(res.data.reviews);
      setCounts(res.data.counts);
      setPagination(res.data.pagination);
    } catch (err) {
      setError(errMsg(err, "Không tải được danh sách đánh giá"));
    } finally {
      setLoading(false);
    }
  }, [status, debouncedQ, page]);

  useEffect(() => { load(); }, [load]);

  const toggle = async (review) => {
    const hide = review.status === "visible";
    let reason = "";
    if (hide) {
      reason = window.prompt("Lý do ẩn bình luận (không bắt buộc):", "");
      if (reason === null) return; // bấm Cancel
    } else if (!window.confirm("Hiển thị lại đánh giá này?")) {
      return;
    }
    setBusyId(review.id);
    try {
      await reviewService.setStatus(review.id, { status: hide ? "hidden" : "visible", reason });
      notify("success", hide ? "Đã ẩn đánh giá" : "Đã hiển thị lại đánh giá");
      await load();
    } catch (err) {
      notify("error", errMsg(err, "Không đổi được trạng thái"));
    } finally {
      setBusyId(null);
    }
  };

  const remove = async (review) => {
    if (!window.confirm("Xóa vĩnh viễn đánh giá này? Hành động này không thể hoàn tác.")) return;
    setBusyId(review.id);
    try {
      await reviewService.remove(review.id);
      notify("success", "Đã xóa đánh giá");
      if (rows.length === 1 && page > 1) setPage(page - 1);
      else await load();
    } catch (err) {
      notify("error", errMsg(err, "Không xóa được đánh giá"));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="tv2-admin">
      <h1>Quản lý đánh giá</h1>
      <p className="tv2-muted">Ẩn các bình luận không phù hợp. Đánh giá bị ẩn sẽ không còn hiển thị trên trang phim.</p>

      <div className="tv2-stats">
        <div className="tv2-stat"><strong>{counts.total}</strong><span>Tổng đánh giá</span></div>
        <div className="tv2-stat"><strong>{counts.visible}</strong><span>Đang hiển thị</span></div>
        <div className="tv2-stat"><strong>{counts.hidden}</strong><span>Đã ẩn</span></div>
      </div>

      <div className="tv2-filters">
        <input className="tv2-field" type="search" value={q} placeholder="Tìm theo nội dung, tên phim, người dùng" aria-label="Tìm đánh giá" onChange={(e) => setQ(e.target.value)} />
        <select className="tv2-field" value={status} aria-label="Lọc theo trạng thái" onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
          <option value="">Tất cả trạng thái</option>
          <option value="visible">Đang hiển thị</option>
          <option value="hidden">Đã ẩn</option>
        </select>
      </div>

      {error && <div className="tv2-note tv2-note--error" role="alert">{error} <button type="button" className="tv2-btn tv2-btn--sm" onClick={load}>Thử lại</button></div>}

      <div className="tv2-table-wrap">
        <table className="tv2-table">
          <thead>
            <tr><th>Phim</th><th>Người dùng</th><th>Điểm</th><th>Nội dung</th><th>Ngày</th><th>Trạng thái</th><th>Thao tác</th></tr>
          </thead>
          <tbody>
            {loading && <tr><td colSpan={7} className="tv2-empty">Đang tải...</td></tr>}
            {!loading && rows.length === 0 && <tr><td colSpan={7} className="tv2-empty">Không có đánh giá nào khớp bộ lọc.</td></tr>}
            {!loading && rows.map((r) => (
              <tr key={r.id} data-hidden={r.status === "hidden"}>
                <td>{r.movie ? <Link to={`/movies/${r.movie.id}`} style={{ color: "inherit" }}>{r.movie.title}</Link> : "—"}</td>
                <td>{r.user?.fullName || "—"}<br /><span className="tv2-muted" style={{ fontSize: 12 }}>{r.user?.email}</span></td>
                <td><StarRating value={r.rating} size={14} /></td>
                <td className="tv2-comment">{r.comment || <span className="tv2-muted">(không có bình luận)</span>}{r.status === "hidden" && r.hiddenReason && <><br /><span className="tv2-muted" style={{ fontSize: 12 }}>Lý do ẩn: {r.hiddenReason}</span></>}</td>
                <td style={{ whiteSpace: "nowrap" }}>{fmt(r.createdAt)}</td>
                <td><span className={`tv2-badge tv2-badge--${r.status}`}>{r.status === "visible" ? "Hiển thị" : "Đã ẩn"}</span></td>
                <td>
                  <div className="tv2-row-actions">
                    <button type="button" className="tv2-btn tv2-btn--sm" disabled={busyId === r.id} onClick={() => toggle(r)}>{r.status === "visible" ? "Ẩn" : "Hiện lại"}</button>
                    <button type="button" className="tv2-btn tv2-btn--sm tv2-btn--danger" disabled={busyId === r.id} onClick={() => remove(r)}>Xóa</button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="tv2-pager">
        <span>Trang {pagination.page}/{pagination.totalPages} • {pagination.total} kết quả</span>
        <button type="button" className="tv2-btn tv2-btn--sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Trước</button>
        <button type="button" className="tv2-btn tv2-btn--sm" disabled={page >= pagination.totalPages} onClick={() => setPage(page + 1)}>Sau</button>
      </div>

      {toast && <div className="tv2-toast" data-type={toast.type} role="status">{toast.text}</div>}
    </div>
  );
}
