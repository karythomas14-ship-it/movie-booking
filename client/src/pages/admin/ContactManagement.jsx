import { useState, useEffect, useCallback } from "react";
import DataTable from "../../components/admin/DataTable";
import {
  getContactsAdmin,
  updateContactAdmin,
  deleteContactAdmin,
} from "../../services/contentService";
import "../../styles/tv1-theme.css";
import "../../styles/tv1-profile.css";
import "../../styles/tv1-admin.css";
import "../../styles/tv1-content.css";

const STATUS_META = {
  pending: { label: "● Chờ xử lý", badgeClass: "tv1-badge-blocked" },
  processing: { label: "● Đang xử lý", badgeClass: "tv1-badge-staff" },
  resolved: { label: "● Đã giải quyết", badgeClass: "tv1-badge-active" },
};

function ContactManagement() {
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 8,
    total: 0,
    totalPages: 1,
  });
  const [stats, setStats] = useState({
    totalContacts: 0,
    pendingCount: 0,
    processingCount: 0,
    resolvedCount: 0,
  });
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Modal Chi tiết & Phản hồi
  const [detailModal, setDetailModal] = useState({
    open: false,
    contact: null,
    status: "pending",
    adminReply: "",
    sendEmail: false,
  });
  const [savingReply, setSavingReply] = useState(false);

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
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  const loadContacts = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await getContactsAdmin({
        search,
        status: statusFilter,
        page,
        limit: 8,
      });
      const data = res?.data || {};
      setRows(Array.isArray(data.items) ? data.items : []);
      if (data.pagination) setPagination(data.pagination);
      if (data.stats) setStats(data.stats);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Không thể tải danh sách yêu cầu liên hệ"
      );
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, page]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadContacts();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadContacts]);

  const formatDateTime = (dateStr) => {
    if (!dateStr) return "—";
    try {
      return new Date(dateStr).toLocaleString("vi-VN", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return "—";
    }
  };

  const openDetailModal = (contact) => {
    setDetailModal({
      open: true,
      contact,
      status: contact.status || "pending",
      adminReply: contact.adminReply || "",
      sendEmail: false,
    });
  };

  const handleQuickStatus = async (contact, nextStatus) => {
    try {
      const res = await updateContactAdmin(contact._id, { status: nextStatus });
      showToast("success", res?.message || "Đã cập nhật trạng thái liên hệ");
      loadContacts();
    } catch (err) {
      showToast(
        "error",
        err.response?.data?.message || "Không thể cập nhật trạng thái"
      );
    }
  };

  const handleSaveDetailReply = async (e) => {
    e.preventDefault();
    if (!detailModal.contact || savingReply) return;

    setSavingReply(true);
    try {
      const res = await updateContactAdmin(detailModal.contact._id, {
        status: detailModal.status,
        adminReply: detailModal.adminReply,
        sendEmail: detailModal.sendEmail,
      });
      showToast("success", res?.message || "Đã lưu phản hồi thành công!");
      setDetailModal({
        open: false,
        contact: null,
        status: "pending",
        adminReply: "",
        sendEmail: false,
      });
      loadContacts();
    } catch (err) {
      showToast(
        "error",
        err.response?.data?.message || "Không thể lưu nội dung phản hồi"
      );
    } finally {
      setSavingReply(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      await deleteContactAdmin(deleteTarget._id);
      showToast("success", "Đã xóa yêu cầu liên hệ");
      setDeleteTarget(null);
      loadContacts();
    } catch (err) {
      showToast(
        "error",
        err.response?.data?.message || "Không thể xóa yêu cầu liên hệ"
      );
    } finally {
      setDeleting(false);
    }
  };

  const columns = [
    {
      key: "customer",
      header: "Người gửi",
      width: "210px",
      render: (r) => (
        <div>
          <strong style={{ display: "block", color: "#fff" }}>
            {r.fullName}
          </strong>
          <small style={{ display: "block", color: "#a1a1aa" }}>
            {r.email}
          </small>
          {r.phone && (
            <small style={{ color: "#ff7a82" }}>📞 {r.phone}</small>
          )}
        </div>
      ),
    },
    {
      key: "subject",
      header: "Chủ đề & Nội dung",
      render: (r) => (
        <div>
          <strong style={{ display: "block", color: "#fff" }}>
            {r.subject}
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
            {r.message}
          </small>
          {r.adminReply && (
            <span
              style={{
                display: "inline-block",
                marginTop: 4,
                fontSize: 11.5,
                color: r.emailSent ? "#4ade80" : "#60a5fa",
                fontWeight: 600,
              }}
            >
              {r.emailSent
                ? "✓ Đã phản hồi & gửi email SMTP"
                : "✓ Đã lưu phản hồi trên hệ thống"}
            </span>
          )}
        </div>
      ),
    },
    {
      key: "createdAt",
      header: "Thời gian gửi",
      width: "145px",
      render: (r) => (
        <span style={{ fontSize: 12.5 }}>{formatDateTime(r.createdAt)}</span>
      ),
    },
    {
      key: "status",
      header: "Trạng thái",
      width: "140px",
      render: (r) => {
        const meta = STATUS_META[r.status] || STATUS_META.pending;
        return (
          <span className={`tv1-badge ${meta.badgeClass}`}>{meta.label}</span>
        );
      },
    },
    {
      key: "actions",
      header: "Thao tác",
      align: "right",
      width: "280px",
      render: (r) => (
        <div
          className="tv1-action-group"
          style={{ justifyContent: "flex-end" }}
        >
          <button
            type="button"
            className="tv1-action-btn tv1-action-role"
            onClick={() => openDetailModal(r)}
          >
            Chi tiết / Phản hồi
          </button>
          {r.status === "pending" && (
            <button
              type="button"
              className="tv1-action-btn tv1-action-role"
              onClick={() => handleQuickStatus(r, "processing")}
            >
              Đang xử lý
            </button>
          )}
          {r.status !== "resolved" && (
            <button
              type="button"
              className="tv1-action-btn tv1-action-unlock"
              onClick={() => handleQuickStatus(r, "resolved")}
            >
              Đã giải quyết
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
          <span className="tv1-admin-kicker">Chăm sóc khách hàng &amp; Hỗ trợ</span>
          <h2 className="tv1-admin-title">Quản lý Yêu cầu Liên hệ</h2>
          <p className="tv1-admin-subtitle">
            Tiếp nhận, phân loại trạng thái xử lý và lưu phản hồi cho các yêu
            cầu hỗ trợ từ khách hàng.
          </p>
        </div>
        <button
          type="button"
          className="tv1-btn-secondary"
          onClick={loadContacts}
          disabled={loading}
        >
          <span>↻ Làm mới dữ liệu</span>
        </button>
      </div>

      {/* 4 THẺ THỐNG KÊ LIÊN HỆ */}
      <div className="tv1-admin-stats-grid">
        <div className="tv1-stat-box">
          <span className="tv1-stat-label">Tổng yêu cầu</span>
          <strong className="tv1-stat-number">{stats.totalContacts}</strong>
        </div>
        <div className="tv1-stat-box tv1-stat-blocked">
          <span className="tv1-stat-label">Chờ xử lý (Pending)</span>
          <strong className="tv1-stat-number">{stats.pendingCount}</strong>
        </div>
        <div className="tv1-stat-box tv1-stat-admin">
          <span className="tv1-stat-label">Đang xử lý (Processing)</span>
          <strong className="tv1-stat-number">{stats.processingCount}</strong>
        </div>
        <div className="tv1-stat-box tv1-stat-active">
          <span className="tv1-stat-label">Đã giải quyết (Resolved)</span>
          <strong className="tv1-stat-number">{stats.resolvedCount}</strong>
        </div>
      </div>

      <DataTable
        columns={columns}
        rows={rows}
        loading={loading}
        error={error}
        pagination={pagination}
        onPageChange={setPage}
        search={{
          placeholder: "Tìm theo tên, email, SĐT hoặc chủ đề liên hệ...",
          onSearch: (t) => {
            setSearch(t);
            setPage(1);
          },
        }}
        filters={
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">Tất cả trạng thái</option>
            <option value="pending">Chờ xử lý (Pending)</option>
            <option value="processing">Đang xử lý (Processing)</option>
            <option value="resolved">Đã giải quyết (Resolved)</option>
          </select>
        }
        emptyText="Hiện chưa có yêu cầu liên hệ nào từ khách hàng."
      />

      {/* Modal Chi tiết & Viết phản hồi */}
      {detailModal.open && detailModal.contact && (
        <div
          className="tv1-modal-overlay"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget && !savingReply) {
              setDetailModal((prev) => ({ ...prev, open: false }));
            }
          }}
        >
          <div className="tv1-modal-card" style={{ maxWidth: 620 }}>
            <div className="tv1-modal-header">
              <span className="tv1-modal-badge is-danger">
                Chi tiết yêu cầu hỗ trợ
              </span>
              <h3>{detailModal.contact.subject}</h3>
            </div>

            <form onSubmit={handleSaveDetailReply}>
              <div
                className="tv1-modal-body"
                style={{ maxHeight: "72vh", overflowY: "auto" }}
              >
                <div className="tv1-modal-user-summary">
                  <div>
                    <span>Khách hàng:</span>
                    <strong>{detailModal.contact.fullName}</strong>
                  </div>
                  <div>
                    <span>Email liên hệ:</span>
                    <strong>{detailModal.contact.email}</strong>
                  </div>
                  <div>
                    <span>Số điện thoại:</span>
                    <strong>{detailModal.contact.phone || "Không cung cấp"}</strong>
                  </div>
                  <div>
                    <span>Thời gian gửi:</span>
                    <strong>
                      {formatDateTime(detailModal.contact.createdAt)}
                    </strong>
                  </div>
                </div>

                <div className="tv1-field">
                  <label>Nội dung khách hàng gửi:</label>
                  <div
                    style={{
                      padding: "14px 16px",
                      borderRadius: 10,
                      background: "#101014",
                      border: "1px solid rgba(255,255,255,0.12)",
                      color: "#f4f4f5",
                      whiteSpace: "pre-line",
                      lineHeight: 1.65,
                    }}
                  >
                    {detailModal.contact.message}
                  </div>
                </div>

                <div className="tv1-field">
                  <label htmlFor="contact-admin-status">
                    Trạng thái xử lý
                  </label>
                  <select
                    id="contact-admin-status"
                    className="tv1-role-select"
                    value={detailModal.status}
                    onChange={(e) =>
                      setDetailModal((prev) => ({
                        ...prev,
                        status: e.target.value,
                      }))
                    }
                  >
                    <option value="pending">Chờ xử lý (Pending)</option>
                    <option value="processing">Đang xử lý (Processing)</option>
                    <option value="resolved">Đã giải quyết (Resolved)</option>
                  </select>
                </div>

                <div className="tv1-field">
                  <label htmlFor="contact-admin-reply">
                    Nội dung phản hồi / Ghi chú xử lý của Admin
                  </label>
                  <textarea
                    id="contact-admin-reply"
                    className="tv1-textarea"
                    placeholder="Nhập nội dung phản hồi hoặc hướng giải quyết cho yêu cầu này..."
                    value={detailModal.adminReply}
                    onChange={(e) =>
                      setDetailModal((prev) => ({
                        ...prev,
                        adminReply: e.target.value,
                      }))
                    }
                  />
                </div>

                <label
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    fontSize: 13.5,
                    color: "#d4d4d8",
                    cursor: "pointer",
                  }}
                >
                  <input
                    type="checkbox"
                    checked={detailModal.sendEmail}
                    onChange={(e) =>
                      setDetailModal((prev) => ({
                        ...prev,
                        sendEmail: e.target.checked,
                      }))
                    }
                  />
                  <span>
                    Đồng thời gửi email phản hồi tới{" "}
                    <strong>{detailModal.contact.email}</strong> (nếu máy chủ đã
                    cấu hình SMTP)
                  </span>
                </label>

                {detailModal.contact.repliedAt && (
                  <p className="tv1-modal-note">
                    Cập nhật phản hồi gần nhất:{" "}
                    {formatDateTime(detailModal.contact.repliedAt)} • Trạng thái
                    email:{" "}
                    <strong>
                      {detailModal.contact.emailSent
                        ? "Đã gửi email SMTP thật"
                        : "Chỉ lưu phản hồi trên hệ thống"}
                    </strong>
                  </p>
                )}
              </div>

              <div className="tv1-modal-footer">
                <button
                  type="button"
                  className="tv1-btn-cancel"
                  onClick={() =>
                    setDetailModal((prev) => ({ ...prev, open: false }))
                  }
                  disabled={savingReply}
                >
                  Đóng
                </button>
                <button
                  type="submit"
                  className="tv1-btn-primary"
                  disabled={savingReply}
                >
                  {savingReply ? "Đang lưu..." : "Lưu cập nhật & Phản hồi"}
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
              <h3>Xóa yêu cầu liên hệ này?</h3>
            </div>
            <div className="tv1-modal-body">
              <p>
                Bạn có chắc chắn muốn xóa yêu cầu{" "}
                <strong>{deleteTarget.subject}</strong> của khách hàng{" "}
                <strong>{deleteTarget.fullName}</strong>?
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

export default ContactManagement;
