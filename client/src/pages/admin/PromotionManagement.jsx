import { useState, useEffect, useCallback } from "react";
import DataTable from "../../components/admin/DataTable";
import ImageUploadField from "../../components/admin/ImageUploadField";
import {
  getPromotionsAdmin,
  createPromotionAdmin,
  updatePromotionAdmin,
  togglePromotionAdmin,
  deletePromotionAdmin,
} from "../../services/contentService";
import "../../styles/tv1-theme.css";
import "../../styles/tv1-profile.css";
import "../../styles/tv1-admin.css";
import "../../styles/tv1-content.css";

const INITIAL_FORM = {
  title: "",
  summary: "",
  content: "",
  imageUrl: "",
  imagePublicId: "",
  tag: "Ưu đãi thành viên",
  startDate: "2026-01-01",
  endDate: "2027-12-31",
  isActive: true,
};

const PROMO_FALLBACK_IMG =
  "https://placehold.co/640x360/16080b/e50914?text=PROMOTION+DEAL";

function PromotionManagement() {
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

  const loadPromotions = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await getPromotionsAdmin({ search, status, page, limit: 8 });
      const data = res?.data || {};
      setRows(Array.isArray(data.items) ? data.items : []);
      if (data.pagination) setPagination(data.pagination);
    } catch (err) {
      setError(
        err.response?.data?.message || "Không tải được danh sách khuyến mãi"
      );
    } finally {
      setLoading(false);
    }
  }, [search, status, page]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadPromotions();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadPromotions]);

  const formatDate = (dateStr) => {
    if (!dateStr) return "—";
    try {
      return new Date(dateStr).toLocaleDateString("vi-VN");
    } catch {
      return "—";
    }
  };

  const toDateInput = (dateStr) => {
    if (!dateStr) return "2026-01-01";
    try {
      return new Date(dateStr).toISOString().slice(0, 10);
    } catch {
      return "2026-01-01";
    }
  };

  const openCreateModal = () => {
    setFormData(INITIAL_FORM);
    setFormError("");
    setFormModal({ open: true, editing: null });
  };

  const openEditModal = (promo) => {
    setFormData({
      title: promo.title || "",
      summary: promo.summary || "",
      content: promo.content || "",
      imageUrl: promo.imageUrl || "",
      imagePublicId: promo.imagePublicId || "",
      tag: promo.tag || "Ưu đãi thành viên",
      startDate: toDateInput(promo.startDate),
      endDate: toDateInput(promo.endDate),
      isActive: Boolean(promo.isActive),
    });
    setFormError("");
    setFormModal({ open: true, editing: promo });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (saving) return;

    if (
      !formData.title.trim() ||
      !formData.summary.trim() ||
      !formData.content.trim() ||
      !formData.imageUrl.trim()
    ) {
      setFormError(
        "Vui lòng điền đầy đủ Tiêu đề, Tóm tắt, Nội dung và tải lên Hình ảnh khuyến mãi"
      );
      return;
    }

    setSaving(true);
    setFormError("");
    try {
      if (formModal.editing) {
        await updatePromotionAdmin(formModal.editing._id, formData);
        showToast("success", "Cập nhật chương trình khuyến mãi thành công!");
      } else {
        await createPromotionAdmin(formData);
        showToast("success", "Thêm chương trình khuyến mãi mới thành công!");
      }
      setFormModal({ open: false, editing: null });
      loadPromotions();
    } catch (err) {
      setFormError(
        err.response?.data?.message || "Không thể lưu chương trình khuyến mãi"
      );
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (promo) => {
    try {
      const res = await togglePromotionAdmin(promo._id);
      showToast("success", res?.message || "Đã đổi trạng thái khuyến mãi");
      loadPromotions();
    } catch (err) {
      showToast(
        "error",
        err.response?.data?.message || "Không thể đổi trạng thái"
      );
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      await deletePromotionAdmin(deleteTarget._id);
      showToast("success", "Đã xóa chương trình khuyến mãi");
      setDeleteTarget(null);
      loadPromotions();
    } catch (err) {
      showToast(
        "error",
        err.response?.data?.message || "Không thể xóa chương trình khuyến mãi"
      );
    } finally {
      setDeleting(false);
    }
  };

  const columns = [
    {
      key: "imageUrl",
      header: "Hình ảnh",
      width: "130px",
      render: (r) => (
        <img
          src={r.imageUrl || PROMO_FALLBACK_IMG}
          alt={r.title}
          onError={(e) => {
            e.currentTarget.onerror = null;
            e.currentTarget.src = PROMO_FALLBACK_IMG;
          }}
          style={{
            width: 100,
            height: 56,
            objectFit: "cover",
            borderRadius: 8,
            border: "1px solid rgba(255,255,255,0.12)",
          }}
        />
      ),
    },
    {
      key: "title",
      header: "Chương trình khuyến mãi",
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
            {r.tag}
          </span>
          <strong style={{ display: "block", color: "#fff" }}>{r.title}</strong>
          <small style={{ color: "#a1a1aa" }}>{r.summary}</small>
        </div>
      ),
    },
    {
      key: "validity",
      header: "Thời gian hiệu lực",
      width: "190px",
      render: (r) => (
        <span style={{ fontSize: 13 }}>
          {formatDate(r.startDate)} – {formatDate(r.endDate)}
        </span>
      ),
    },
    {
      key: "isActive",
      header: "Trạng thái",
      width: "130px",
      render: (r) => (
        <span
          className={`tv1-badge ${
            r.isActive ? "tv1-badge-active" : "tv1-badge-blocked"
          }`}
        >
          {r.isActive ? "● Đang áp dụng" : "● Tạm ngưng"}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Thao tác",
      align: "right",
      width: "220px",
      render: (r) => (
        <div
          className="tv1-action-group"
          style={{ justifyContent: "flex-end" }}
        >
          <button
            type="button"
            className="tv1-action-btn tv1-action-role"
            onClick={() => openEditModal(r)}
          >
            Sửa
          </button>
          <button
            type="button"
            className={`tv1-action-btn ${
              r.isActive ? "tv1-action-lock" : "tv1-action-unlock"
            }`}
            onClick={() => handleToggle(r)}
          >
            {r.isActive ? "Tắt" : "Bật"}
          </button>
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
          <span className="tv1-admin-kicker">Quản trị chương trình ưu đãi</span>
          <h2 className="tv1-admin-title">Quản lý Khuyến mãi</h2>
          <p className="tv1-admin-subtitle">
            Tải ảnh khuyến mãi từ máy tính (tối đa 3MB), thiết lập thời gian
            hiệu lực và trạng thái hiển thị trên trang Khuyến mãi.
          </p>
        </div>
        <button
          type="button"
          className="tv1-btn-neon"
          onClick={openCreateModal}
        >
          <span>+ Thêm Khuyến mãi</span>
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
          placeholder: "Tìm theo tên chương trình hoặc nhãn ưu đãi...",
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
            <option value="active">Đang áp dụng</option>
            <option value="inactive">Tạm ngưng</option>
          </select>
        }
        actions={
          <button
            type="button"
            className="tv1-btn-secondary"
            style={{ minHeight: 38, padding: "6px 14px", fontSize: 13 }}
            onClick={loadPromotions}
          >
            ↻ Làm mới
          </button>
        }
        emptyText="Chưa có chương trình khuyến mãi nào. Hãy chọn Thêm Khuyến mãi để tạo ưu đãi mới."
      />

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
          <div className="tv1-modal-card" style={{ maxWidth: 600 }}>
            <div className="tv1-modal-header">
              <span className="tv1-modal-badge is-danger">Khuyến mãi</span>
              <h3>
                {formModal.editing
                  ? "Chỉnh sửa Khuyến mãi"
                  : "Thêm Khuyến mãi mới"}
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
                    Tiêu đề chương trình <span className="tv1-required">*</span>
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
                    Mô tả tóm tắt <span className="tv1-required">*</span>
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

                {/* KHU VỰC UPLOAD ẢNH KHUYẾN MÃI TỪ MÁY TÍNH (TỐI ĐA 3MB) */}
                <ImageUploadField
                  label="Hình ảnh Khuyến mãi"
                  category="promotion"
                  maxSizeMB={3}
                  aspectHint="16:9 (Card ưu đãi)"
                  imageUrl={formData.imageUrl}
                  imagePublicId={formData.imagePublicId}
                  onChange={({ imageUrl, imagePublicId }) =>
                    setFormData((prev) => ({
                      ...prev,
                      imageUrl,
                      imagePublicId,
                    }))
                  }
                />

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1fr 1fr 1fr",
                    gap: 10,
                  }}
                >
                  <div className="tv1-field">
                    <label>Nhãn phân loại</label>
                    <div className="tv1-input-wrap">
                      <input
                        type="text"
                        value={formData.tag}
                        onChange={(e) =>
                          setFormData({ ...formData, tag: e.target.value })
                        }
                      />
                    </div>
                  </div>
                  <div className="tv1-field">
                    <label>Từ ngày *</label>
                    <div className="tv1-input-wrap">
                      <input
                        type="date"
                        value={formData.startDate}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            startDate: e.target.value,
                          })
                        }
                      />
                    </div>
                  </div>
                  <div className="tv1-field">
                    <label>Đến ngày *</label>
                    <div className="tv1-input-wrap">
                      <input
                        type="date"
                        value={formData.endDate}
                        onChange={(e) =>
                          setFormData({ ...formData, endDate: e.target.value })
                        }
                      />
                    </div>
                  </div>
                </div>

                <div className="tv1-field">
                  <label>
                    Nội dung &amp; Thể lệ chi tiết{" "}
                    <span className="tv1-required">*</span>
                  </label>
                  <textarea
                    className="tv1-textarea"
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
                  {saving ? "Đang lưu..." : "Lưu chương trình"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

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
              <h3>Xóa chương trình khuyến mãi?</h3>
            </div>
            <div className="tv1-modal-body">
              <p>
                Bạn có chắc chắn muốn xóa chương trình{" "}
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

export default PromotionManagement;
