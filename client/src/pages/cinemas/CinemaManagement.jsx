/**
 * CinemaManagement.jsx
 * Trang quản trị danh sách rạp chiếu phim.
 * - CRUD rạp (thêm / sửa / ngừng hoạt động)
 * - API chỉ trả rạp active; ngừng hoạt động = soft-delete (status → inactive)
 */

import React, { useState, useEffect, useCallback } from "react";
import {
  getCinemas,
  createCinema,
  updateCinema,
  deleteCinema,
} from "../../services/cinemaService";
import "./CinemaManagement.css";

/* ================================================================
   SVG Icons (inline – không dùng thư viện icon)
   ================================================================ */
const IconPlus = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <path d="M8 3v10M3 8h10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

const IconEdit = () => (
  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path
      d="M16.474 5.408l2.118 2.118m-.756-3.982L12.109 9.27a2.118 2.118 0 00-.58 1.082l-.634 2.97 2.97-.634a2.118 2.118 0 001.082-.58l5.727-5.727a1.853 1.853 0 00-2.621-2.621z"
      stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"
    />
    <path
      d="M19 15v3a2 2 0 01-2 2H5a2 2 0 01-2-2V6a2 2 0 012-2h3"
      stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"
    />
  </svg>
);

const IconPowerOff = () => (
  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M12 2v6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    <path
      d="M17.66 6.34A8 8 0 1 1 6.34 6.34"
      stroke="currentColor" strokeWidth="2" strokeLinecap="round"
    />
  </svg>
);

const IconClose = () => (
  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M18 6L6 18M6 6l12 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

const IconWarning = () => (
  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path
      d="M12 9v4m0 4h.01M10.615 3.892L2.39 18.098a1.6 1.6 0 001.385 2.402h16.45a1.6 1.6 0 001.384-2.402L13.385 3.892a1.6 1.6 0 00-2.77 0z"
      stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"
    />
  </svg>
);

const IconCheckCircle = () => (
  <svg className="cm-toast__icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path
      d="M9 12l2 2 4-4m6 2a10 10 0 11-20 0 10 10 0 0120 0z"
      stroke="#22C55E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
    />
  </svg>
);

const IconXCircle = () => (
  <svg className="cm-toast__icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path
      d="M15 9l-6 6m0-6l6 6m7-3a10 10 0 11-20 0 10 10 0 0120 0z"
      stroke="#E50914" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
    />
  </svg>
);

const IconEmpty = () => (
  <svg className="cm-state__icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <rect x="3" y="7" width="18" height="13" rx="2" stroke="currentColor" strokeWidth="1.5" />
    <path d="M3 11h18" stroke="currentColor" strokeWidth="1.5" />
    <path d="M8 4h8l2 3H6l2-3z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
  </svg>
);

const IconError = () => (
  <svg className="cm-state__icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="1.5" />
    <path d="M12 8v4m0 4h.01" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

/* ================================================================
   Toast Component
   ================================================================ */
function Toast({ toasts }) {
  if (!toasts.length) return null;
  return (
    <div className="cm-toast-container" aria-live="polite" aria-label="Thông báo">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`cm-toast cm-toast--${t.type}${t.exiting ? " cm-toast--exiting" : ""}`}
          role="alert"
        >
          {t.type === "success" ? <IconCheckCircle /> : <IconXCircle />}
          <span>{t.message}</span>
        </div>
      ))}
    </div>
  );
}

/* ================================================================
   useToast hook
   ================================================================ */
function useToast() {
  const [toasts, setToasts] = useState([]);

  const showToast = useCallback((message, type = "success") => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message, type, exiting: false }]);

    // Bắt đầu exit animation sau 2.7s, xóa sau 3s
    setTimeout(() => {
      setToasts((prev) =>
        prev.map((t) => (t.id === id ? { ...t, exiting: true } : t))
      );
    }, 2700);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3000);
  }, []);

  return { toasts, showToast };
}

/* ================================================================
   Form validation
   ================================================================ */
const REQUIRED_FIELDS = [
  { key: "name", label: "Tên rạp" },
  { key: "address", label: "Địa chỉ" },
  { key: "city", label: "Thành phố" },
  { key: "phone", label: "Số điện thoại" },
  { key: "status", label: "Trạng thái" },
];

function validateForm(data) {
  const errors = {};
  REQUIRED_FIELDS.forEach(({ key, label }) => {
    if (!data[key] || !data[key].trim()) {
      errors[key] = `${label} không được để trống`;
    }
  });
  return errors;
}

/* ================================================================
   INITIAL FORM STATE
   ================================================================ */
const INITIAL_FORM = {
  name: "",
  address: "",
  city: "",
  phone: "",
  latitude: "",
  longitude: "",
  status: "active",
};

/* ================================================================
   CinemaManagement – Main Component
   ================================================================ */
export default function CinemaManagement() {
  // --- State ---
  const [cinemas, setCinemas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Modal thêm / sửa
  const [showFormModal, setShowFormModal] = useState(false);
  const [editingCinema, setEditingCinema] = useState(null); // null = thêm mới
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [formErrors, setFormErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  // Modal xác nhận ngừng hoạt động
  const [confirmCinema, setConfirmCinema] = useState(null);
  const [deactivating, setDeactivating] = useState(false);

  const { toasts, showToast } = useToast();

  /* ── Fetch danh sách rạp ──────────────────────────────────── */
  const fetchCinemas = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getCinemas();
      setCinemas(res);
    } catch (err) {
      setError(err?.response?.data?.message || err.message || "Không thể tải danh sách rạp");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCinemas();
  }, [fetchCinemas]);

  /* ── Mở modal thêm rạp ────────────────────────────────────── */
  const handleOpenAdd = useCallback(() => {
    setEditingCinema(null);
    setFormData(INITIAL_FORM);
    setFormErrors({});
    setShowFormModal(true);
  }, []);

  /* ── Mở modal sửa rạp ─────────────────────────────────────── */
  const handleOpenEdit = useCallback((cinema) => {
    setEditingCinema(cinema);
    setFormData({
      name: cinema.name || "",
      address: cinema.address || "",
      city: cinema.city || "",
      phone: cinema.phone || "",
      latitude: cinema.latitude ?? "",
      longitude: cinema.longitude ?? "",
      status: cinema.status || "active",
    });
    setFormErrors({});
    setShowFormModal(true);
  }, []);

  /* ── Đóng modal form ───────────────────────────────────────── */
  const handleCloseFormModal = useCallback(() => {
    if (submitting) return; // Không cho đóng khi đang lưu
    setShowFormModal(false);
    setEditingCinema(null);
    setFormData(INITIAL_FORM);
    setFormErrors({});
  }, [submitting]);

  /* ── Thay đổi field form ───────────────────────────────────── */
  const handleFieldChange = useCallback((field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    // Xóa lỗi field khi user sửa
    setFormErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }, []);

  /* ── Submit form (thêm / sửa) ──────────────────────────────── */
  const handleSubmit = useCallback(
    async (e) => {
      e.preventDefault();
      const errors = validateForm(formData);
      if (Object.keys(errors).length) {
        setFormErrors(errors);
        return;
      }

      setSubmitting(true);
      try {
        const payload = {
          name: formData.name.trim(),
          address: formData.address.trim(),
          city: formData.city.trim(),
          phone: formData.phone.trim(),
          latitude: formData.latitude === "" ? null : Number(formData.latitude),
          longitude: formData.longitude === "" ? null : Number(formData.longitude),
          status: formData.status,
        };

        if (editingCinema) {
          await updateCinema(editingCinema._id, payload);
          showToast("Cập nhật rạp thành công!");
        } else {
          await createCinema(payload);
          showToast("Thêm rạp mới thành công!");
        }

        setShowFormModal(false);
        setEditingCinema(null);
        setFormData(INITIAL_FORM);
        setFormErrors({});
        await fetchCinemas(); // Reload danh sách
      } catch (err) {
        showToast(
          err?.response?.data?.message || err.message || "Có lỗi xảy ra, vui lòng thử lại",
          "error"
        );
      } finally {
        setSubmitting(false);
      }
    },
    [formData, editingCinema, fetchCinemas, showToast]
  );

  /* ── Mở modal xác nhận ngừng hoạt động ─────────────────────── */
  const handleOpenDeactivate = useCallback((cinema) => {
    setConfirmCinema(cinema);
  }, []);

  /* ── Xác nhận ngừng hoạt động ──────────────────────────────── */
  const handleConfirmDeactivate = useCallback(async () => {
    if (!confirmCinema) return;
    setDeactivating(true);
    try {
      await deleteCinema(confirmCinema._id);
      showToast(`Đã ngừng hoạt động rạp "${confirmCinema.name}"`);
      setConfirmCinema(null);
      await fetchCinemas();
    } catch (err) {
      showToast(
        err?.response?.data?.message || err.message || "Không thể ngừng hoạt động rạp",
        "error"
      );
    } finally {
      setDeactivating(false);
    }
  }, [confirmCinema, fetchCinemas, showToast]);

  /* ── Đóng modal xác nhận ───────────────────────────────────── */
  const handleCloseConfirm = useCallback(() => {
    if (deactivating) return;
    setConfirmCinema(null);
  }, [deactivating]);

  /* ================================================================
     RENDER
     ================================================================ */
  return (
    <div className="cm-page">
      {/* ── Toast notifications ─────────────────────────────── */}
      <Toast toasts={toasts} />

      {/* ── Page header ─────────────────────────────────────── */}
      <header className="cm-header">
        <h1 className="cm-header__title">Quản lý rạp chiếu</h1>
        <button
          type="button"
          className="cm-btn cm-btn--primary"
          onClick={handleOpenAdd}
          aria-label="Thêm rạp mới"
        >
          <IconPlus />
          Thêm rạp mới
        </button>
      </header>

      {/* ── Content area ────────────────────────────────────── */}
      {loading ? (
        /* Skeleton loading */
        <div className="cm-table-wrap" role="status" aria-label="Đang tải dữ liệu">
          <table className="cm-table">
            <thead>
              <tr>
                <th>Tên rạp</th>
                <th>Thành phố</th>
                <th>Địa chỉ</th>
                <th>Số điện thoại</th>
                <th>Trạng thái</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {[...Array(5)].map((_, i) => (
                <tr key={i} className="cm-skeleton-row">
                  <td><div className="cm-skeleton cm-skeleton--w60" /></td>
                  <td><div className="cm-skeleton cm-skeleton--w40" /></td>
                  <td><div className="cm-skeleton cm-skeleton--w50" /></td>
                  <td><div className="cm-skeleton cm-skeleton--w30" /></td>
                  <td><div className="cm-skeleton cm-skeleton--badge" /></td>
                  <td><div className="cm-skeleton cm-skeleton--w30" /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : error ? (
        /* Error state */
        <div className="cm-table-wrap">
          <div className="cm-state" role="alert">
            <IconError />
            <p className="cm-state__title">Đã xảy ra lỗi</p>
            <p className="cm-state__desc">{error}</p>
            <button
              type="button"
              className="cm-btn cm-btn--primary"
              onClick={fetchCinemas}
            >
              Thử lại
            </button>
          </div>
        </div>
      ) : cinemas.length === 0 ? (
        /* Empty state */
        <div className="cm-table-wrap">
          <div className="cm-state">
            <IconEmpty />
            <p className="cm-state__title">Chưa có rạp nào đang hoạt động</p>
            <p className="cm-state__desc">
              Hãy thêm rạp mới để bắt đầu quản lý.
            </p>
            <button
              type="button"
              className="cm-btn cm-btn--primary"
              onClick={handleOpenAdd}
            >
              <IconPlus />
              Thêm rạp mới
            </button>
          </div>
        </div>
      ) : (
        /* Data table */
        <div className="cm-table-wrap">
          <table className="cm-table" aria-label="Danh sách rạp chiếu">
            <thead>
              <tr>
                <th scope="col">Tên rạp</th>
                <th scope="col">Thành phố</th>
                <th scope="col">Địa chỉ</th>
                <th scope="col">Số điện thoại</th>
                <th scope="col">Trạng thái</th>
                <th scope="col">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {cinemas.map((cinema) => (
                <tr key={cinema._id}>
                  <td className="cm-cell--name">{cinema.name}</td>
                  <td className="cm-cell--muted">{cinema.city}</td>
                  <td className="cm-cell--muted cm-cell--address" title={cinema.address}>
                    {cinema.address}
                  </td>
                  <td className="cm-cell--phone">{cinema.phone}</td>
                  <td>
                    <span
                      className={`cm-badge cm-badge--${cinema.status === "active" ? "active" : "inactive"}`}
                    >
                      <span className="cm-badge__dot" />
                      {cinema.status === "active" ? "Hoạt động" : "Ngừng"}
                    </span>
                  </td>
                  <td>
                    <div className="cm-actions">
                      <button
                        type="button"
                        className="cm-icon-btn"
                        onClick={() => handleOpenEdit(cinema)}
                        aria-label={`Sửa rạp ${cinema.name}`}
                        title="Sửa thông tin"
                      >
                        <IconEdit />
                      </button>
                      {cinema.status === "active" && (
                        <button
                          type="button"
                          className="cm-icon-btn cm-icon-btn--danger"
                          onClick={() => handleOpenDeactivate(cinema)}
                          aria-label={`Ngừng hoạt động rạp ${cinema.name}`}
                          title="Ngừng hoạt động"
                        >
                          <IconPowerOff />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="cm-table-note">
            Lưu ý: Bảng chỉ hiển thị các rạp đang hoạt động.
          </div>
        </div>
      )}

      {/* ── Modal thêm / sửa rạp ───────────────────────────── */}
      {showFormModal && (
        <div
          className="cm-overlay"
          onClick={handleCloseFormModal}
          role="dialog"
          aria-modal="true"
          aria-label={editingCinema ? "Sửa thông tin rạp" : "Thêm rạp mới"}
        >
          <div className="cm-modal" onClick={(e) => e.stopPropagation()}>
            <div className="cm-modal__header">
              <h2 className="cm-modal__title">
                {editingCinema ? "Sửa thông tin rạp" : "Thêm rạp mới"}
              </h2>
              <button
                type="button"
                className="cm-modal__close"
                onClick={handleCloseFormModal}
                aria-label="Đóng"
              >
                <IconClose />
              </button>
            </div>

            <form onSubmit={handleSubmit} noValidate>
              <div className="cm-modal__body">
                {/* Tên rạp */}
                <div className="cm-form-group">
                  <label className="cm-label" htmlFor="cm-name">
                    Tên rạp *
                  </label>
                  <input
                    id="cm-name"
                    type="text"
                    className={`cm-input${formErrors.name ? " cm-input--error" : ""}`}
                    placeholder="VD: CGV Vincom Bà Triệu"
                    value={formData.name}
                    onChange={(e) => handleFieldChange("name", e.target.value)}
                    autoFocus
                    aria-required="true"
                    aria-invalid={!!formErrors.name}
                  />
                  {formErrors.name && (
                    <p className="cm-field-error" role="alert">{formErrors.name}</p>
                  )}
                </div>

                {/* Địa chỉ */}
                <div className="cm-form-group">
                  <label className="cm-label" htmlFor="cm-address">
                    Địa chỉ *
                  </label>
                  <input
                    id="cm-address"
                    type="text"
                    className={`cm-input${formErrors.address ? " cm-input--error" : ""}`}
                    placeholder="VD: Tầng 6, Vincom Center Bà Triệu"
                    value={formData.address}
                    onChange={(e) => handleFieldChange("address", e.target.value)}
                    aria-required="true"
                    aria-invalid={!!formErrors.address}
                  />
                  {formErrors.address && (
                    <p className="cm-field-error" role="alert">{formErrors.address}</p>
                  )}
                </div>

                {/* Thành phố */}
                <div className="cm-form-group">
                  <label className="cm-label" htmlFor="cm-city">
                    Thành phố *
                  </label>
                  <input
                    id="cm-city"
                    type="text"
                    className={`cm-input${formErrors.city ? " cm-input--error" : ""}`}
                    placeholder="VD: Hà Nội"
                    value={formData.city}
                    onChange={(e) => handleFieldChange("city", e.target.value)}
                    aria-required="true"
                    aria-invalid={!!formErrors.city}
                  />
                  {formErrors.city && (
                    <p className="cm-field-error" role="alert">{formErrors.city}</p>
                  )}
                </div>

                {/* Số điện thoại */}
                <div className="cm-form-group">
                  <label className="cm-label" htmlFor="cm-phone">
                    Số điện thoại *
                  </label>
                  <input
                    id="cm-phone"
                    type="text"
                    className={`cm-input${formErrors.phone ? " cm-input--error" : ""}`}
                    placeholder="VD: 024 3974 3333"
                    value={formData.phone}
                    onChange={(e) => handleFieldChange("phone", e.target.value)}
                    aria-required="true"
                    aria-invalid={!!formErrors.phone}
                  />
                  {formErrors.phone && (
                    <p className="cm-field-error" role="alert">{formErrors.phone}</p>
                  )}
                </div>

                {/* Vị trí (tuỳ chọn) */}
                <div className="cm-form-group">
                  <label className="cm-label" htmlFor="cm-lat">Vĩ độ (tuỳ chọn)</label>
                  <input
                    id="cm-lat"
                    type="number"
                    step="any"
                    className="cm-input"
                    placeholder="VD: 21.0334"
                    value={formData.latitude}
                    onChange={(e) => handleFieldChange("latitude", e.target.value)}
                  />
                </div>
                <div className="cm-form-group">
                  <label className="cm-label" htmlFor="cm-lng">Kinh độ (tuỳ chọn)</label>
                  <input
                    id="cm-lng"
                    type="number"
                    step="any"
                    className="cm-input"
                    placeholder="VD: 105.7983"
                    value={formData.longitude}
                    onChange={(e) => handleFieldChange("longitude", e.target.value)}
                  />
                </div>

                {/* Trạng thái */}
                <div className="cm-form-group">
                  <label className="cm-label" htmlFor="cm-status">
                    Trạng thái *
                  </label>
                  <select
                    id="cm-status"
                    className={`cm-select${formErrors.status ? " cm-select--error" : ""}`}
                    value={formData.status}
                    onChange={(e) => handleFieldChange("status", e.target.value)}
                    aria-required="true"
                    aria-invalid={!!formErrors.status}
                  >
                    <option value="active">Hoạt động</option>
                    <option value="inactive">Ngừng hoạt động</option>
                  </select>
                  {formErrors.status && (
                    <p className="cm-field-error" role="alert">{formErrors.status}</p>
                  )}
                </div>
              </div>

              <div className="cm-modal__footer">
                <button
                  type="button"
                  className="cm-btn cm-btn--ghost"
                  onClick={handleCloseFormModal}
                  disabled={submitting}
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="cm-btn cm-btn--primary"
                  disabled={submitting}
                >
                  {submitting ? "Đang lưu..." : "Lưu"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Modal xác nhận ngừng hoạt động ──────────────────── */}
      {confirmCinema && (
        <div
          className="cm-overlay"
          onClick={handleCloseConfirm}
          role="dialog"
          aria-modal="true"
          aria-label="Xác nhận ngừng hoạt động rạp"
        >
          <div className="cm-modal cm-modal--sm" onClick={(e) => e.stopPropagation()}>
            <div className="cm-modal__header">
              <h2 className="cm-modal__title">Xác nhận</h2>
              <button
                type="button"
                className="cm-modal__close"
                onClick={handleCloseConfirm}
                aria-label="Đóng"
              >
                <IconClose />
              </button>
            </div>

            <div className="cm-modal__body">
              <div className="cm-confirm__icon">
                <IconWarning />
              </div>
              <p className="cm-confirm__text">
                Bạn có chắc muốn ngừng hoạt động rạp{" "}
                <strong>"{confirmCinema.name}"</strong>?
              </p>
              <p className="cm-confirm__note">
                Rạp sẽ không còn hiển thị cho khách hàng.
              </p>
            </div>

            <div className="cm-modal__footer">
              <button
                type="button"
                className="cm-btn cm-btn--ghost"
                onClick={handleCloseConfirm}
                disabled={deactivating}
              >
                Hủy
              </button>
              <button
                type="button"
                className="cm-btn cm-btn--primary"
                onClick={handleConfirmDeactivate}
                disabled={deactivating}
              >
                {deactivating ? "Đang xử lý..." : "Ngừng hoạt động"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
