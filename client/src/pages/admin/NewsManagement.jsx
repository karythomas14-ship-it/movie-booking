import { useState, useEffect, useCallback } from "react";
import DataTable from "../../components/admin/DataTable";
import ImageUploadField from "../../components/admin/ImageUploadField";
import {
  getNewsAdmin,
  createNewsAdmin,
  updateNewsAdmin,
  updateNewsStatusAdmin,
  deleteNewsAdmin,
} from "../../services/contentService";
import "../../styles/tv1-theme.css";
import "../../styles/tv1-profile.css";
import "../../styles/tv1-admin.css";
import "../../styles/tv1-content.css";

const INITIAL_FORM = {
  title: "",
  summary: "",
  content: "",
  thumbnail: "",
  imagePublicId: "",
  category: "Công nghệ rạp",
  author: "Ban biên tập Movie Booking",
  status: "published",
};

const NEWS_FALLBACK_IMG =
  "https://placehold.co/640x380/140709/e50914?text=CINEMA+NEWS";

function NewsManagement() {
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 8,
    total: 0,
    totalPages: 1,
  });
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [formModal, setFormModal] = useState({ open: false, editing: null });
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const [previewArticle, setPreviewArticle] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [toast, setToast] = useState(null);

  const showToast = useCallback((type, text) => {
    setToast({ type, text });
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(null), 3800);
    return () => clearTimeout(t);
  }, [toast]);

  const loadNews = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await getNewsAdmin({ search, status, page, limit: 8 });
      const data = res?.data || {};
      setRows(Array.isArray(data.items) ? data.items : []);
      if (data.pagination) setPagination(data.pagination);
    } catch (err) {
      setError(
        err.response?.data?.message || "Không tải được danh sách bài viết"
      );
    } finally {
      setLoading(false);
    }
  }, [search, status, page]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadNews();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadNews]);

  const formatDate = (dateStr) => {
    if (!dateStr) return "—";
    try {
      return new Date(dateStr).toLocaleDateString("vi-VN");
    } catch {
      return "—";
    }
  };

  const openCreateModal = () => {
    setFormData(INITIAL_FORM);
    setFormError("");
    setFormModal({ open: true, editing: null });
  };

  const openEditModal = (article) => {
    setFormData({
      title: article.title || "",
      summary: article.summary || "",
      content: article.content || "",
      thumbnail: article.thumbnail || "",
      imagePublicId: article.imagePublicId || "",
      category: article.category || "Điện ảnh",
      author: article.author || "Ban biên tập Movie Booking",
      status: article.status || "published",
    });
    setFormError("");
    setFormModal({ open: true, editing: article });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (saving) return;

    if (
      !formData.title.trim() ||
      !formData.summary.trim() ||
      !formData.content.trim() ||
      !formData.thumbnail.trim()
    ) {
      setFormError(
        "Vui lòng nhập đầy đủ Tiêu đề, Tóm tắt, Nội dung và tải lên Ảnh đại diện bài viết"
      );
      return;
    }

    setSaving(true);
    setFormError("");
    try {
      if (formModal.editing) {
        await updateNewsAdmin(formModal.editing._id, formData);
        showToast("success", "Cập nhật bài viết thành công!");
      } else {
        await createNewsAdmin(formData);
        showToast("success", "Thêm bài viết mới thành công!");
      }
      setFormModal({ open: false, editing: null });
      loadNews();
    } catch (err) {
      setFormError(err.response?.data?.message || "Không thể lưu bài viết");
    } finally {
      setSaving(false);
    }
  };

  const handleQuickStatus = async (article, nextStatus) => {
    try {
      await updateNewsStatusAdmin(article._id, nextStatus);
      showToast("success", "Đã cập nhật trạng thái xuất bản bài viết");
      loadNews();
    } catch (err) {
      showToast(
        "error",
        err.response?.data?.message || "Không thể đổi trạng thái bài viết"
      );
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      await deleteNewsAdmin(deleteTarget._id);
      showToast("success", "Đã xóa bài viết");
      setDeleteTarget(null);
      loadNews();
    } catch (err) {
      showToast("error", err.response?.data?.message || "Không thể xóa bài viết");
    } finally {
      setDeleting(false);
    }
  };

  const columns = [
    {
      key: "thumbnail",
      header: "Ảnh bìa",
      width: "130px",
      render: (r) => (
        <img
          src={r.thumbnail || NEWS_FALLBACK_IMG}
          alt={r.title}
          onError={(e) => {
            e.currentTarget.onerror = null;
            e.currentTarget.src = NEWS_FALLBACK_IMG;
          }}
          style={{
            width: 100,
            height: 58,
            objectFit: "cover",
            borderRadius: 8,
            border: "1px solid rgba(255,255,255,0.12)",
          }}
        />
      ),
    },
    {
      key: "title",
      header: "Bài viết tin tức",
      render: (r) => (
        <div>
          <span
            style={{
              display: "inline-block",
              fontSize: 11,
              color: "#ff5c66",
              fontWeight: 700,
            }}
          >
            {r.category}
          </span>
          <strong style={{ display: "block", color: "#fff" }}>{r.title}</strong>
          <small style={{ color: "#a1a1aa" }}>{r.summary}</small>
        </div>
      ),
    },
    {
      key: "publishedAt",
      header: "Ngày đăng",
      width: "120px",
      render: (r) => <span>{formatDate(r.publishedAt || r.createdAt)}</span>,
    },
    {
      key: "status",
      header: "Trạng thái",
      width: "135px",
      render: (r) => {
        const badgeCls =
          r.status === "published"
            ? "tv1-badge-active"
            : r.status === "draft"
            ? "tv1-badge-user"
            : "tv1-badge-blocked";
        const label =
          r.status === "published"
            ? "● Đã xuất bản"
            : r.status === "draft"
            ? "● Bản nháp"
            : "● Đang ẩn";
        return <span className={`tv1-badge ${badgeCls}`}>{label}</span>;
      },
    },
    {
      key: "actions",
      header: "Thao tác",
      align: "right",
      width: "260px",
      render: (r) => (
        <div
          className="tv1-action-group"
          style={{ justifyContent: "flex-end" }}
        >
          <button
            type="button"
            className="tv1-action-btn tv1-action-role"
            onClick={() => setPreviewArticle(r)}
          >
            Xem
          </button>
          <button
            type="button"
            className="tv1-action-btn tv1-action-role"
            onClick={() => openEditModal(r)}
          >
            Sửa
          </button>
          {r.status !== "published" ? (
            <button
              type="button"
              className="tv1-action-btn tv1-action-unlock"
              onClick={() => handleQuickStatus(r, "published")}
            >
              Xuất bản
            </button>
          ) : (
            <button
              type="button"
              className="tv1-action-btn tv1-action-lock"
              onClick={() => handleQuickStatus(r, "hidden")}
            >
              Ẩn
            </button>
          )}
          <button
            type="button"
            className="tv1-action-btn tv1-action-lock"
            onClick={() => setDeleteTarget(r)}
          >
            Xóa
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="tv1-admin-users">
      {toast && (
        <div
          className={`tv1-toast ${
            toast.type === "success" ? "tv1-toast-success" : "tv1-toast-error"
          }`}
          role="status"
        >
          <span>{toast.type === "success" ? "✓" : "⚠"}</span>
          <span>{toast.text}</span>
        </div>
      )}

      <div className="tv1-admin-header">
        <div>
          <span className="tv1-admin-kicker">Quản trị chuyên mục điện ảnh</span>
          <h2 className="tv1-admin-title">Quản lý Tin tức</h2>
          <p className="tv1-admin-subtitle">
            Tải ảnh đại diện bài viết từ máy tính (tối đa 3MB), soạn thảo nội
            dung, lưu bản nháp hoặc xuất bản tin tức điện ảnh.
          </p>
        </div>
        <button
          type="button"
          className="tv1-btn-neon"
          onClick={openCreateModal}
        >
          <span>+ Viết bài mới</span>
        </button>
      </div>

      <DataTable
        columns={columns}
        rows={rows}
        loading={loading}
        error={error}
        pagination={pagination}
        onPageChange={setPage}
        search={{
          placeholder: "Tìm theo tiêu đề hoặc chuyên mục bài viết...",
          onSearch: (t) => {
            setSearch(t);
            setPage(1);
          },
        }}
        filters={
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
          >
            <option value="">Tất cả trạng thái</option>
            <option value="published">Đã xuất bản</option>
            <option value="draft">Bản nháp</option>
            <option value="hidden">Đang ẩn</option>
          </select>
        }
        actions={
          <button
            type="button"
            className="tv1-btn-secondary"
            style={{ minHeight: 38, padding: "6px 14px", fontSize: 13 }}
            onClick={loadNews}
          >
            ↻ Làm mới
          </button>
        }
        emptyText="Chưa có bài viết nào. Hãy chọn Viết bài mới để đăng tin tức."
      />

      {/* Modal Thêm / Sửa bài viết (Có Upload ảnh đại diện từ máy tính) */}
      {formModal.open && (
        <div
          className="tv1-modal-overlay"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget && !saving) {
              setFormModal({ open: false, editing: null });
            }
          }}
        >
          <div className="tv1-modal-card" style={{ maxWidth: 620 }}>
            <div className="tv1-modal-header">
              <span className="tv1-modal-badge is-danger">Tin tức điện ảnh</span>
              <h3>
                {formModal.editing ? "Chỉnh sửa bài viết" : "Thêm bài viết mới"}
              </h3>
            </div>

            <form onSubmit={handleSave}>
              <div
                className="tv1-modal-body"
                style={{ maxHeight: "72vh", overflowY: "auto" }}
              >
                {formError && (
                  <div className="tv1-alert tv1-alert-error">{formError}</div>
                )}

                <div className="tv1-field">
                  <label>
                    Tiêu đề bài viết <span className="tv1-required">*</span>
                  </label>
                  <div className="tv1-input-wrap">
                    <input
                      type="text"
                      value={formData.title}
                      onChange={(e) =>
                        setFormData({ ...formData, title: e.target.value })
                      }
                    />
                  </div>
                </div>

                <div className="tv1-field">
                  <label>
                    Tóm tắt ngắn (Summary) <span className="tv1-required">*</span>
                  </label>
                  <div className="tv1-input-wrap">
                    <input
                      type="text"
                      value={formData.summary}
                      onChange={(e) =>
                        setFormData({ ...formData, summary: e.target.value })
                      }
                    />
                  </div>
                </div>

                {/* KHU VỰC UPLOAD ẢNH ĐẠI DIỆN BÀI VIẾT TỪ MÁY TÍNH (TỐI ĐA 3MB) */}
                <ImageUploadField
                  label="Ảnh đại diện bài viết (Thumbnail)"
                  category="news"
                  maxSizeMB={3}
                  aspectHint="16:9 (Ảnh bìa tin tức)"
                  imageUrl={formData.thumbnail}
                  imagePublicId={formData.imagePublicId}
                  onChange={({ imageUrl, imagePublicId }) =>
                    setFormData((prev) => ({
                      ...prev,
                      thumbnail: imageUrl,
                      imagePublicId,
                    }))
                  }
                />

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1fr 1fr",
                    gap: 12,
                  }}
                >
                  <div className="tv1-field">
                    <label>Chuyên mục</label>
                    <div className="tv1-input-wrap">
                      <input
                        type="text"
                        value={formData.category}
                        onChange={(e) =>
                          setFormData({ ...formData, category: e.target.value })
                        }
                      />
                    </div>
                  </div>
                  <div className="tv1-field">
                    <label>Trạng thái xuất bản</label>
                    <select
                      className="tv1-role-select"
                      value={formData.status}
                      onChange={(e) =>
                        setFormData({ ...formData, status: e.target.value })
                      }
                    >
                      <option value="published">Xuất bản ngay</option>
                      <option value="draft">Lưu bản nháp</option>
                      <option value="hidden">Tạm ẩn</option>
                    </select>
                  </div>
                </div>

                <div className="tv1-field">
                  <label>
                    Nội dung bài viết <span className="tv1-required">*</span>
                  </label>
                  <textarea
                    className="tv1-textarea"
                    style={{ minHeight: 160 }}
                    value={formData.content}
                    onChange={(e) =>
                      setFormData({ ...formData, content: e.target.value })
                    }
                  />
                </div>
              </div>

              <div className="tv1-modal-footer">
                <button
                  type="button"
                  className="tv1-btn-cancel"
                  onClick={() => setFormModal({ open: false, editing: null })}
                  disabled={saving}
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="tv1-btn-primary"
                  disabled={saving}
                >
                  {saving ? "Đang lưu..." : "Lưu bài viết"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Xem trước bài viết */}
      {previewArticle && (
        <div
          className="tv1-modal-overlay"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPreviewArticle(null);
          }}
        >
          <div className="tv1-modal-card" style={{ maxWidth: 640 }}>
            <div className="tv1-modal-header">
              <span className="tv1-modal-badge is-danger">
                {previewArticle.category}
              </span>
              <h3>{previewArticle.title}</h3>
            </div>
            <div
              className="tv1-modal-body"
              style={{ maxHeight: "70vh", overflowY: "auto" }}
            >
              <img
                src={previewArticle.thumbnail || NEWS_FALLBACK_IMG}
                alt={previewArticle.title}
                onError={(e) => {
                  e.currentTarget.onerror = null;
                  e.currentTarget.src = NEWS_FALLBACK_IMG;
                }}
                style={{
                  width: "100%",
                  maxHeight: 240,
                  objectFit: "cover",
                  borderRadius: 10,
                }}
              />
              <p style={{ fontWeight: 600, color: "#fff", margin: 0 }}>
                {previewArticle.summary}
              </p>
              <div style={{ whiteSpace: "pre-line", lineHeight: 1.7 }}>
                {previewArticle.content}
              </div>
            </div>
            <div className="tv1-modal-footer">
              <button
                type="button"
                className="tv1-btn-cancel"
                onClick={() => setPreviewArticle(null)}
              >
                Đóng xem trước
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Xác nhận xóa */}
      {deleteTarget && (
        <div
          className="tv1-modal-overlay"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget && !deleting) setDeleteTarget(null);
          }}
        >
          <div className="tv1-modal-card">
            <div className="tv1-modal-header">
              <span className="tv1-modal-badge is-danger">Xác nhận xóa</span>
              <h3>Xóa bài viết này?</h3>
            </div>
            <div className="tv1-modal-body">
              <p>
                Bạn có chắc chắn muốn xóa bài viết{" "}
                <strong>{deleteTarget.title}</strong>?
              </p>
            </div>
            <div className="tv1-modal-footer">
              <button
                type="button"
                className="tv1-btn-cancel"
                onClick={() => setDeleteTarget(null)}
                disabled={deleting}
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                className="tv1-btn-danger"
                onClick={handleConfirmDelete}
                disabled={deleting}
              >
                {deleting ? "Đang xóa..." : "Xác nhận xóa"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default NewsManagement;
