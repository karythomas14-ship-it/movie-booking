import { useState, useEffect, useCallback } from "react";
import DataTable from "../../components/admin/DataTable";
import {
  getFaqsAdmin,
  createFaqAdmin,
  updateFaqAdmin,
  toggleFaqAdmin,
  deleteFaqAdmin,
} from "../../services/contentService";
import "../../styles/tv1-theme.css";
import "../../styles/tv1-profile.css";
import "../../styles/tv1-admin.css";
import "../../styles/tv1-content.css";

const FAQ_CATEGORIES = [
  "Đặt vé & Giữ ghế",
  "Tài khoản & Điểm thành viên",
  "Vé điện tử QR & Soát vé",
  "Thanh toán & Khuyến mãi",
  "Quy định tại rạp",
];

const INITIAL_FORM = {
  question: "",
  answer: "",
  category: "Đặt vé & Giữ ghế",
  displayOrder: 1,
  isPublished: true,
};

function FaqManagement() {
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 8,
    total: 0,
    totalPages: 1,
  });
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Modal Thêm / Sửa FAQ
  const [formModal, setFormModal] = useState({ open: false, editing: null });
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  // Modal Xem trước FAQ
  const [previewFaq, setPreviewFaq] = useState(null);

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

  const loadFaqs = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await getFaqsAdmin({
        search,
        category: categoryFilter,
        status: statusFilter,
        page,
        limit: 8,
      });
      const data = res?.data || {};
      setRows(Array.isArray(data.items) ? data.items : []);
      if (data.pagination) setPagination(data.pagination);
    } catch (err) {
      setError(
        err.response?.data?.message || "Không thể tải danh sách câu hỏi FAQ"
      );
    } finally {
      setLoading(false);
    }
  }, [search, categoryFilter, statusFilter, page]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadFaqs();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadFaqs]);

  const openCreateModal = () => {
    setFormData({
      ...INITIAL_FORM,
      displayOrder: (pagination.total || rows.length) + 1,
    });
    setFormError("");
    setFormModal({ open: true, editing: null });
  };

  const openEditModal = (faq) => {
    setFormData({
      question: faq.question || "",
      answer: faq.answer || "",
      category: faq.category || "Đặt vé & Giữ ghế",
      displayOrder: faq.displayOrder ?? 1,
      isPublished: Boolean(faq.isPublished),
    });
    setFormError("");
    setFormModal({ open: true, editing: faq });
  };

  const handleSaveFaq = async (e) => {
    e.preventDefault();
    if (saving) return;

    if (!formData.question.trim()) {
      setFormError("Vui lòng nhập nội dung câu hỏi");
      return;
    }
    if (!formData.answer.trim()) {
      setFormError("Vui lòng nhập nội dung câu trả lời");
      return;
    }

    setSaving(true);
    setFormError("");
    try {
      if (formModal.editing) {
        await updateFaqAdmin(formModal.editing._id, formData);
        showToast("success", "Cập nhật câu hỏi FAQ thành công!");
      } else {
        await createFaqAdmin(formData);
        showToast("success", "Thêm câu hỏi FAQ mới thành công!");
      }
      setFormModal({ open: false, editing: null });
      loadFaqs();
    } catch (err) {
      setFormError(
        err.response?.data?.message || "Không thể lưu câu hỏi FAQ"
      );
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (faq) => {
    try {
      const res = await toggleFaqAdmin(faq._id);
      showToast("success", res?.message || "Đã đổi trạng thái hiển thị FAQ");
      loadFaqs();
    } catch (err) {
      showToast(
        "error",
        err.response?.data?.message || "Không thể đổi trạng thái FAQ"
      );
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      await deleteFaqAdmin(deleteTarget._id);
      showToast("success", "Đã xóa câu hỏi FAQ");
      setDeleteTarget(null);
      loadFaqs();
    } catch (err) {
      showToast(
        "error",
        err.response?.data?.message || "Không thể xóa câu hỏi FAQ"
      );
    } finally {
      setDeleting(false);
    }
  };

  const columns = [
    {
      key: "displayOrder",
      header: "Thứ tự",
      width: "80px",
      render: (r) => <strong>#{r.displayOrder ?? 1}</strong>,
    },
    {
      key: "question",
      header: "Câu hỏi & Trả lời",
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
            {r.category}
          </span>
          <strong style={{ display: "block", color: "#fff" }}>
            {r.question}
          </strong>
          <small
            style={{
              display: "-webkit-box",
              WebkitLineClamp: 2,
              WebkitBoxOrient: "vertical",
              overflow: "hidden",
              color: "#a1a1aa",
            }}
          >
            {r.answer}
          </small>
        </div>
      ),
    },
    {
      key: "isPublished",
      header: "Trạng thái",
      width: "135px",
      render: (r) => (
        <span
          className={`tv1-badge ${
            r.isPublished ? "tv1-badge-active" : "tv1-badge-blocked"
          }`}
        >
          {r.isPublished ? "● Đang hiển thị" : "● Đang ẩn"}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Thao tác",
      align: "right",
      width: "255px",
      render: (r) => (
        <div
          className="tv1-action-group"
          style={{ justifyContent: "flex-end" }}
        >
          <button
            type="button"
            className="tv1-action-btn tv1-action-role"
            onClick={() => setPreviewFaq(r)}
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
          <button
            type="button"
            className={`tv1-action-btn ${
              r.isPublished ? "tv1-action-lock" : "tv1-action-unlock"
            }`}
            onClick={() => handleToggle(r)}
          >
            {r.isPublished ? "Ẩn" : "Hiện"}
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
          <span className="tv1-admin-kicker">Trung tâm trợ giúp khách hàng</span>
          <h2 className="tv1-admin-title">Quản lý Câu hỏi thường gặp (FAQ)</h2>
          <p className="tv1-admin-subtitle">
            Thêm mới, chỉnh sửa, sắp xếp thứ tự hiển thị và xuất bản câu hỏi
            lên trang FAQ khách hàng (/faq).
          </p>
        </div>
        <button
          type="button"
          className="tv1-btn-neon"
          onClick={openCreateModal}
        >
          <span>+ Thêm câu hỏi FAQ</span>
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
          placeholder: "Tìm theo nội dung câu hỏi hoặc câu trả lời...",
          onSearch: (t) => {
            setSearch(t);
            setPage(1);
          },
        }}
        filters={
          <>
            <select
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">Tất cả danh mục</option>
              {FAQ_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">Tất cả trạng thái</option>
              <option value="published">Đang hiển thị</option>
              <option value="hidden">Đang ẩn</option>
            </select>
          </>
        }
        actions={
          <button
            type="button"
            className="tv1-btn-secondary"
            style={{ minHeight: 38, padding: "6px 14px", fontSize: 13 }}
            onClick={loadFaqs}
          >
            ↻ Làm mới
          </button>
        }
        emptyText="Chưa có câu hỏi FAQ nào trong cơ sở dữ liệu. Hãy nhấn '+ Thêm câu hỏi FAQ' để tạo mới."
      />

      {/* Modal Thêm / Sửa FAQ */}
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
          <div className="tv1-modal-card" style={{ maxWidth: 580 }}>
            <div className="tv1-modal-header">
              <span className="tv1-modal-badge is-danger">
                Câu hỏi thường gặp (FAQ)
              </span>
              <h3>
                {formModal.editing ? "Chỉnh sửa FAQ" : "Thêm câu hỏi FAQ mới"}
              </h3>
            </div>

            <form onSubmit={handleSaveFaq}>
              <div className="tv1-modal-body">
                {formError && (
                  <div className="tv1-alert tv1-alert-error">{formError}</div>
                )}

                <div className="tv1-field">
                  <label>
                    Câu hỏi <span className="tv1-required">*</span>
                  </label>
                  <div className="tv1-input-wrap">
                    <input
                      type="text"
                      placeholder="Nhập câu hỏi thường gặp..."
                      value={formData.question}
                      onChange={(e) =>
                        setFormData({ ...formData, question: e.target.value })
                      }
                    />
                  </div>
                </div>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1.4fr 0.8fr 1fr",
                    gap: 10,
                  }}
                >
                  <div className="tv1-field">
                    <label>Danh mục</label>
                    <select
                      className="tv1-role-select"
                      value={formData.category}
                      onChange={(e) =>
                        setFormData({ ...formData, category: e.target.value })
                      }
                    >
                      {FAQ_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="tv1-field">
                    <label>Thứ tự hiển thị</label>
                    <div className="tv1-input-wrap">
                      <input
                        type="number"
                        min="1"
                        value={formData.displayOrder}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            displayOrder: Number(e.target.value) || 1,
                          })
                        }
                      />
                    </div>
                  </div>

                  <div className="tv1-field">
                    <label>Trạng thái</label>
                    <select
                      className="tv1-role-select"
                      value={formData.isPublished ? "true" : "false"}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          isPublished: e.target.value === "true",
                        })
                      }
                    >
                      <option value="true">Xuất bản</option>
                      <option value="false">Tạm ẩn</option>
                    </select>
                  </div>
                </div>

                <div className="tv1-field">
                  <label>
                    Nội dung câu trả lời <span className="tv1-required">*</span>
                  </label>
                  <textarea
                    className="tv1-textarea"
                    style={{ minHeight: 150 }}
                    placeholder="Nhập câu trả lời chi tiết..."
                    value={formData.answer}
                    onChange={(e) =>
                      setFormData({ ...formData, answer: e.target.value })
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
                  {saving ? "Đang lưu..." : "Lưu câu hỏi FAQ"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Xem trước (Preview) dạng Accordion */}
      {previewFaq && (
        <div
          className="tv1-modal-overlay"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPreviewFaq(null);
          }}
        >
          <div className="tv1-modal-card" style={{ maxWidth: 580 }}>
            <div className="tv1-modal-header">
              <span className="tv1-modal-badge is-danger">
                Xem trước hiển thị trên trang /faq
              </span>
              <h3>Thứ tự #{previewFaq.displayOrder}</h3>
            </div>
            <div className="tv1-modal-body">
              <div className="tv1-faq-item is-open">
                <div className="tv1-faq-question">
                  <span>
                    <small
                      style={{
                        display: "block",
                        fontSize: 12,
                        color: "#ff5c66",
                        marginBottom: 4,
                      }}
                    >
                      {previewFaq.category}
                    </small>
                    {previewFaq.question}
                  </span>
                  <span style={{ color: "#ff5c66", fontSize: 20 }}>−</span>
                </div>
                <div className="tv1-faq-answer">{previewFaq.answer}</div>
              </div>
            </div>
            <div className="tv1-modal-footer">
              <button
                type="button"
                className="tv1-btn-cancel"
                onClick={() => setPreviewFaq(null)}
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
              <h3>Xóa câu hỏi FAQ này?</h3>
            </div>
            <div className="tv1-modal-body">
              <p>
                Bạn có chắc chắn muốn xóa câu hỏi{" "}
                <strong>{deleteTarget.question}</strong>?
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

export default FaqManagement;
