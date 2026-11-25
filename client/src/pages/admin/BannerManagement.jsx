import { useState, useEffect, useCallback } from "react";
import DataTable from "../../components/admin/DataTable";
import ImageUploadField from "../../components/admin/ImageUploadField";
import {
  getBannersAdmin,
  createBannerAdmin,
  updateBannerAdmin,
  toggleBannerAdmin,
  deleteBannerAdmin,
} from "../../services/contentService";
import "../../styles/tv1-theme.css";
import "../../styles/tv1-profile.css";
import "../../styles/tv1-admin.css";

const INITIAL_FORM = {
  title: "",
  subtitle: "",
  badge: "★ SUẤT CHIẾU ĐẶC BIỆT",
  imageUrl: "",
  imagePublicId: "",
  linkUrl: "/movies",
  ctaText: "Đặt vé ngay",
  order: 1,
  isActive: true,
};

const BANNER_FALLBACK_IMG =
  "https://placehold.co/1280x560/120709/e50914?text=BANNER+CINEMA";

function BannerManagement() {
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

  // Modal Thêm / Sửa
  const [formModal, setFormModal] = useState({ open: false, editing: null });
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  // Modal Xác nhận xóa
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // Toast
  const [toast, setToast] = useState(null);

  const showToast = useCallback((type, text) => {
    setToast({ type, text });
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(null), 3800);
    return () => clearTimeout(t);
  }, [toast]);

  const loadBanners = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await getBannersAdmin({ search, status, page, limit: 8 });
      const data = res?.data || {};
      setRows(Array.isArray(data.items) ? data.items : []);
      if (data.pagination) setPagination(data.pagination);
    } catch (err) {
      setError(err.response?.data?.message || "Không tải được danh sách banner");
    } finally {
      setLoading(false);
    }
  }, [search, status, page]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadBanners();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadBanners]);

  const openCreateModal = () => {
    setFormData(INITIAL_FORM);
    setFormError("");
    setFormModal({ open: true, editing: null });
  };

  const openEditModal = (banner) => {
    setFormData({
      title: banner.title || "",
      subtitle: banner.subtitle || "",
      badge: banner.badge || "★ SUẤT CHIẾU ĐẶC BIỆT",
      imageUrl: banner.imageUrl || "",
      imagePublicId: banner.imagePublicId || "",
      linkUrl: banner.linkUrl || "/movies",
      ctaText: banner.ctaText || "Đặt vé ngay",
      order: banner.order ?? 1,
      isActive: Boolean(banner.isActive),
    });
    setFormError("");
    setFormModal({ open: true, editing: banner });
  };

  const handleSaveBanner = async (e) => {
    e.preventDefault();
    if (saving) return;

    if (!formData.title.trim()) {
      setFormError("Vui lòng nhập tiêu đề banner");
      return;
    }
    if (!formData.imageUrl.trim()) {
      setFormError(
        "Vui lòng tải ảnh banner từ máy tính hoặc nhập đường dẫn URL ảnh"
      );
      return;
    }

    setSaving(true);
    setFormError("");
    try {
      if (formModal.editing) {
        await updateBannerAdmin(formModal.editing._id, formData);
        showToast("success", "Cập nhật banner thành công!");
      } else {
        await createBannerAdmin(formData);
        showToast("success", "Thêm banner mới thành công!");
      }
      setFormModal({ open: false, editing: null });
      loadBanners();
    } catch (err) {
      setFormError(
        err.response?.data?.message || "Không thể lưu thông tin banner"
      );
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (banner) => {
    try {
      const res = await toggleBannerAdmin(banner._id);
      showToast("success", res?.message || "Đã đổi trạng thái hiển thị banner");
      loadBanners();
    } catch (err) {
      showToast(
        "error",
        err.response?.data?.message || "Không thể đổi trạng thái banner"
      );
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      await deleteBannerAdmin(deleteTarget._id);
      showToast("success", "Đã xóa banner thành công");
      setDeleteTarget(null);
      loadBanners();
    } catch (err) {
      showToast(
        "error",
        err.response?.data?.message || "Không thể xóa banner"
      );
    } finally {
      setDeleting(false);
    }
  };

  const columns = [
    {
      key: "order",
      header: "Thứ tự",
      width: "80px",
      render: (r) => <strong>#{r.order ?? 1}</strong>,
    },
    {
      key: "imageUrl",
      header: "Hình ảnh",
      width: "140px",
      render: (r) => (
        <img
          src={r.imageUrl || BANNER_FALLBACK_IMG}
          alt={r.title}
          onError={(e) => {
            e.currentTarget.onerror = null;
            e.currentTarget.src = BANNER_FALLBACK_IMG;
          }}
          style={{
            width: 110,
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
      header: "Tiêu đề & Nhãn",
      render: (r) => (
        <div>
          <span
            style={{
              display: "inline-block",
              fontSize: 11,
              color: "#ff5c66",
              fontWeight: 700,
              marginBottom: 2,
            }}
          >
            {r.badge}
          </span>
          <strong style={{ display: "block", color: "#fff" }}>{r.title}</strong>
          <small style={{ color: "#a1a1aa" }}>{r.subtitle}</small>
        </div>
      ),
    },
    {
      key: "linkUrl",
      header: "Điều hướng",
      width: "130px",
      render: (r) => <code style={{ color: "#ff7a82" }}>{r.linkUrl}</code>,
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
          {r.isActive ? "● Đang hiển thị" : "● Đang ẩn"}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Thao tác",
      align: "right",
      width: "230px",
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
            {r.isActive ? "Ẩn" : "Bật"}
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
          <span className="tv1-admin-kicker">Quản trị nội dung Trang chủ</span>
          <h2 className="tv1-admin-title">Quản lý Banner Slider</h2>
          <p className="tv1-admin-subtitle">
            Tải ảnh banner trực tiếp từ máy tính (JPEG, PNG, WebP tối đa 5MB),
            sắp xếp thứ tự hiển thị và bật/tắt trên Trang chủ Movie Booking.
          </p>
        </div>
        <button
          type="button"
          className="tv1-btn-neon"
          onClick={openCreateModal}
        >
          <span>+ Thêm Banner mới</span>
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
          placeholder: "Tìm theo tiêu đề hoặc nhãn banner...",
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
            <option value="active">Đang hiển thị</option>
            <option value="inactive">Đang ẩn</option>
          </select>
        }
        actions={
          <button
            type="button"
            className="tv1-btn-secondary"
            style={{ minHeight: 38, padding: "6px 14px", fontSize: 13 }}
            onClick={loadBanners}
          >
            ↻ Làm mới
          </button>
        }
        emptyText="Chưa có banner nào. Hãy chọn Thêm Banner mới để hiển thị trên Trang chủ."
      />

      {/* Modal Thêm / Sửa Banner (Có Upload ảnh từ máy tính) */}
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
              <span className="tv1-modal-badge is-danger">Banner Slider</span>
              <h3>
                {formModal.editing ? "Chỉnh sửa Banner" : "Thêm Banner mới"}
              </h3>
            </div>

            <form onSubmit={handleSaveBanner}>
              <div
                className="tv1-modal-body"
                style={{ maxHeight: "72vh", overflowY: "auto" }}
              >
                {formError && (
                  <div className="tv1-alert tv1-alert-error">{formError}</div>
                )}

                <div className="tv1-field">
                  <label>
                    Tiêu đề Banner <span className="tv1-required">*</span>
                  </label>
                  <div className="tv1-input-wrap">
                    <input
                      type="text"
                      placeholder="Nhập tiêu đề chính..."
                      value={formData.title}
                      onChange={(e) =>
                        setFormData({ ...formData, title: e.target.value })
                      }
                    />
                  </div>
                </div>

                <div className="tv1-field">
                  <label>Mô tả phụ (Subtitle)</label>
                  <div className="tv1-input-wrap">
                    <input
                      type="text"
                      placeholder="Mô tả ngắn hiển thị dưới tiêu đề..."
                      value={formData.subtitle}
                      onChange={(e) =>
                        setFormData({ ...formData, subtitle: e.target.value })
                      }
                    />
                  </div>
                </div>

                {/* KHU VỰC QUẢN LÝ & UPLOAD ẢNH BANNER TỪ MÁY TÍNH */}
                <ImageUploadField
                  label="Hình ảnh Banner"
                  category="banner"
                  maxSizeMB={5}
                  aspectHint="16:9 (Desktop Slider)"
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
                    gridTemplateColumns: "1fr 1fr",
                    gap: 12,
                  }}
                >
                  <div className="tv1-field">
                    <label>Nhãn nổi bật (Badge)</label>
                    <div className="tv1-input-wrap">
                      <input
                        type="text"
                        value={formData.badge}
                        onChange={(e) =>
                          setFormData({ ...formData, badge: e.target.value })
                        }
                      />
                    </div>
                  </div>

                  <div className="tv1-field">
                    <label>Thứ tự hiển thị</label>
                    <div className="tv1-input-wrap">
                      <input
                        type="number"
                        min="1"
                        value={formData.order}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            order: Number(e.target.value) || 1,
                          })
                        }
                      />
                    </div>
                  </div>
                </div>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1fr 1fr",
                    gap: 12,
                  }}
                >
                  <div className="tv1-field">
                    <label>Đường dẫn đích (Link URL)</label>
                    <div className="tv1-input-wrap">
                      <input
                        type="text"
                        value={formData.linkUrl}
                        onChange={(e) =>
                          setFormData({ ...formData, linkUrl: e.target.value })
                        }
                      />
                    </div>
                  </div>

                  <div className="tv1-field">
                    <label>Chữ trên nút CTA</label>
                    <div className="tv1-input-wrap">
                      <input
                        type="text"
                        value={formData.ctaText}
                        onChange={(e) =>
                          setFormData({ ...formData, ctaText: e.target.value })
                        }
                      />
                    </div>
                  </div>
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
                  {saving ? "Đang lưu..." : "Lưu Banner"}
                </button>
              </div>
            </form>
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
              <h3>Xóa Banner này?</h3>
            </div>
            <div className="tv1-modal-body">
              <p>
                Bạn có chắc chắn muốn xóa banner{" "}
                <strong>{deleteTarget.title}</strong> khỏi hệ thống?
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

export default BannerManagement;
