import { useState, useEffect, useCallback } from "react";
import { useAuth } from "../../contexts/AuthContext";
import {
  getUsers,
  updateUserStatus,
  updateUserRole,
} from "../../services/userService";
import "../../styles/tv1-theme.css";
import "../../styles/tv1-profile.css";
import "../../styles/tv1-admin.css";

const ROLE_OPTIONS = [
  { value: "user", label: "Thành viên (User)" },
  { value: "staff", label: "Nhân viên (Staff)" },
  { value: "admin", label: "Quản trị viên (Admin)" },
];

const getRoleBadgeClass = (role) => {
  if (role === "admin") return "tv1-badge-admin";
  if (role === "staff") return "tv1-badge-staff";
  return "tv1-badge-user";
};

const getRoleDisplay = (role) => {
  if (role === "admin") return "★ Quản trị viên";
  if (role === "staff") return "🎫 Nhân viên";
  return "Thành viên";
};

function UserManagement() {
  const { user: currentUser } = useAuth();

  // Danh sách người dùng & thống kê
  const [users, setUsers] = useState([]);
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    limit: 8,
    totalPages: 1,
  });
  const [stats, setStats] = useState({
    totalUsers: 0,
    activeCount: 0,
    blockedCount: 0,
    adminCount: 0,
    staffCount: 0,
  });

  // Bộ lọc & tìm kiếm
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [sortBy, setSortBy] = useState("createdAt");
  const [sortOrder, setSortOrder] = useState("desc");
  const [currentPage, setCurrentPage] = useState(1);

  // Trạng thái tải & lỗi
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  // Modal xác nhận khóa/mở khóa
  const [confirmModal, setConfirmModal] = useState({
    open: false,
    targetUser: null,
    nextStatus: "",
  });
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);

  // Modal xác nhận đổi vai trò (user / staff / admin)
  const [roleModal, setRoleModal] = useState({
    open: false,
    targetUser: null,
    nextRole: "",
  });
  const [isUpdatingRole, setIsUpdatingRole] = useState(false);

  // Toast thông báo
  const [toast, setToast] = useState(null);

  const showToast = useCallback((type, text) => {
    setToast({ type, text });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => {
      setToast(null);
    }, 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  // Debounce tìm kiếm 350ms
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setCurrentPage(1);
    }, 350);

    return () => clearTimeout(timer);
  }, [searchInput]);

  // Gọi API lấy danh sách người dùng
  const fetchUserList = useCallback(async () => {
    setLoading(true);
    setErrorMessage("");
    try {
      const response = await getUsers({
        search: debouncedSearch,
        role: roleFilter,
        status: statusFilter,
        page: currentPage,
        limit: pagination.limit,
        sortBy,
        sortOrder,
      });

      const data = response?.data || {};
      setUsers(Array.isArray(data.users) ? data.users : []);
      if (data.pagination) {
        setPagination((prev) => ({
          ...prev,
          ...data.pagination,
        }));
      }
      if (data.stats) {
        setStats((prev) => ({
          ...prev,
          ...data.stats,
        }));
      }
    } catch (error) {
      const msg =
        error.response?.data?.message ||
        "Không thể tải danh sách người dùng. Vui lòng thử lại.";
      setErrorMessage(msg);
    } finally {
      setLoading(false);
    }
  }, [
    debouncedSearch,
    roleFilter,
    statusFilter,
    currentPage,
    pagination.limit,
    sortBy,
    sortOrder,
  ]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchUserList();
    }, 0);
    return () => clearTimeout(timer);
  }, [fetchUserList]);

  // Mở modal xác nhận khóa/mở khóa
  const handleOpenConfirmModal = (targetUser) => {
    const currentId = currentUser?._id || currentUser?.id;
    const targetId = targetUser?._id || targetUser?.id;

    if (String(currentId) === String(targetId)) {
      showToast(
        "error",
        "Bạn không thể tự khóa tài khoản Quản trị viên đang đăng nhập!"
      );
      return;
    }

    const nextStatus = targetUser.status === "active" ? "blocked" : "active";
    setConfirmModal({
      open: true,
      targetUser,
      nextStatus,
    });
  };

  const handleCloseConfirmModal = useCallback(() => {
    if (isUpdatingStatus) return;
    setConfirmModal({
      open: false,
      targetUser: null,
      nextStatus: "",
    });
  }, [isUpdatingStatus]);

  // Mở modal xác nhận đổi vai trò
  const handleOpenRoleModal = (targetUser, nextRoleValue) => {
    const currentId = currentUser?._id || currentUser?.id;
    const targetId = targetUser?._id || targetUser?.id;

    if (String(currentId) === String(targetId)) {
      showToast(
        "error",
        "Bạn không thể tự thay đổi vai trò của chính tài khoản đang đăng nhập!"
      );
      return;
    }

    const initialNextRole =
      nextRoleValue && nextRoleValue !== targetUser.role
        ? nextRoleValue
        : targetUser.role === "user"
        ? "staff"
        : "user";

    setRoleModal({
      open: true,
      targetUser,
      nextRole: initialNextRole,
    });
  };

  const handleCloseRoleModal = useCallback(() => {
    if (isUpdatingRole) return;
    setRoleModal({
      open: false,
      targetUser: null,
      nextRole: "",
    });
  }, [isUpdatingRole]);

  // Hỗ trợ đóng Modal bằng phím Escape
  useEffect(() => {
    if (!confirmModal.open && !roleModal.open) return;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        if (confirmModal.open) handleCloseConfirmModal();
        if (roleModal.open) handleCloseRoleModal();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    confirmModal.open,
    roleModal.open,
    handleCloseConfirmModal,
    handleCloseRoleModal,
  ]);

  // Xác nhận gọi API cập nhật status
  const handleConfirmStatusUpdate = async () => {
    const { targetUser, nextStatus } = confirmModal;
    if (!targetUser || !nextStatus || isUpdatingStatus) return;

    const targetId = targetUser._id || targetUser.id;
    setIsUpdatingStatus(true);

    try {
      const response = await updateUserStatus(targetId, nextStatus);
      const updatedUser = response?.data?.user;

      setUsers((prevUsers) =>
        prevUsers.map((u) => {
          const uid = u._id || u.id;
          if (String(uid) === String(targetId)) {
            return updatedUser
              ? { ...u, ...updatedUser }
              : { ...u, status: nextStatus };
          }
          return u;
        })
      );

      setStats((prev) => {
        const deltaActive = nextStatus === "active" ? 1 : -1;
        return {
          ...prev,
          activeCount: Math.max(0, prev.activeCount + deltaActive),
          blockedCount: Math.max(0, prev.blockedCount - deltaActive),
        };
      });

      showToast(
        "success",
        response?.message ||
          (nextStatus === "blocked"
            ? `Đã khóa tài khoản ${targetUser.email}`
            : `Đã mở khóa tài khoản ${targetUser.email}`)
      );

      setConfirmModal({
        open: false,
        targetUser: null,
        nextStatus: "",
      });
    } catch (error) {
      const errMsg =
        error.response?.data?.message ||
        "Không thể thay đổi trạng thái tài khoản. Vui lòng thử lại.";
      showToast("error", errMsg);
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  // Xác nhận gọi API đổi vai trò (user / staff / admin)
  const handleConfirmRoleUpdate = async () => {
    const { targetUser, nextRole } = roleModal;
    if (!targetUser || !nextRole || isUpdatingRole) return;

    if (nextRole === targetUser.role) {
      handleCloseRoleModal();
      return;
    }

    const targetId = targetUser._id || targetUser.id;
    const prevRole = targetUser.role;
    setIsUpdatingRole(true);

    try {
      const response = await updateUserRole(targetId, nextRole);
      const updatedUser = response?.data?.user;

      setUsers((prevUsers) =>
        prevUsers.map((u) => {
          const uid = u._id || u.id;
          if (String(uid) === String(targetId)) {
            return updatedUser
              ? { ...u, ...updatedUser }
              : { ...u, role: nextRole };
          }
          return u;
        })
      );

      setStats((prev) => {
        let adminCount = prev.adminCount || 0;
        let staffCount = prev.staffCount || 0;
        if (prevRole === "admin") adminCount = Math.max(0, adminCount - 1);
        if (prevRole === "staff") staffCount = Math.max(0, staffCount - 1);
        if (nextRole === "admin") adminCount += 1;
        if (nextRole === "staff") staffCount += 1;
        return {
          ...prev,
          adminCount,
          staffCount,
        };
      });

      showToast(
        "success",
        response?.message ||
          `Đã đổi vai trò tài khoản ${targetUser.email} thành công`
      );

      setRoleModal({
        open: false,
        targetUser: null,
        nextRole: "",
      });
    } catch (error) {
      const errMsg =
        error.response?.data?.message ||
        "Không thể thay đổi vai trò tài khoản. Vui lòng thử lại.";
      showToast("error", errMsg);
    } finally {
      setIsUpdatingRole(false);
    }
  };

  const handleResetFilters = () => {
    setSearchInput("");
    setDebouncedSearch("");
    setRoleFilter("");
    setStatusFilter("");
    setSortBy("createdAt");
    setSortOrder("desc");
    setCurrentPage(1);
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return "—";
    try {
      return new Date(dateStr).toLocaleDateString("vi-VN", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      });
    } catch {
      return "—";
    }
  };

  const currentAdminId = currentUser?._id || currentUser?.id;

  return (
    <div className="tv1-admin-users">
      {/* TOAST NOTIFICATION */}
      {toast && (
        <div
          className={`tv1-toast ${
            toast.type === "success" ? "tv1-toast-success" : "tv1-toast-error"
          }`}
          role="status"
          aria-live="polite"
        >
          <span className="tv1-toast-icon">
            {toast.type === "success" ? "✓" : "⚠"}
          </span>
          <span className="tv1-toast-text">{toast.text}</span>
          <button
            type="button"
            className="tv1-toast-close"
            onClick={() => setToast(null)}
            aria-label="Đóng thông báo"
          >
            ✕
          </button>
        </div>
      )}

      {/* 1. HEADER QUẢN LÝ NGƯỜI DÙNG */}
      <div className="tv1-admin-header">
        <div>
          <span className="tv1-admin-kicker">
            Hệ thống phân quyền RBAC (User / Staff / Admin)
          </span>
          <h2 className="tv1-admin-title">Quản lý người dùng</h2>
          <p className="tv1-admin-subtitle">
            Tra cứu danh sách thành viên, phân quyền nhân viên soát vé (Staff),
            quản trị viên (Admin) và kiểm soát trạng thái hoạt động.
          </p>
        </div>

        <button
          type="button"
          className="tv1-btn-secondary"
          onClick={fetchUserList}
          disabled={loading}
        >
          <span>↻ Làm mới dữ liệu</span>
        </button>
      </div>

      {/* THẺ THỐNG KÊ NHANH */}
      <div className="tv1-admin-stats-grid">
        <div className="tv1-stat-box">
          <span className="tv1-stat-label">Tổng tài khoản</span>
          <strong className="tv1-stat-number">{stats.totalUsers}</strong>
        </div>
        <div className="tv1-stat-box tv1-stat-active">
          <span className="tv1-stat-label">Đang hoạt động</span>
          <strong className="tv1-stat-number">{stats.activeCount}</strong>
        </div>
        <div className="tv1-stat-box tv1-stat-blocked">
          <span className="tv1-stat-label">Đang bị khóa</span>
          <strong className="tv1-stat-number">{stats.blockedCount}</strong>
        </div>
        <div className="tv1-stat-box tv1-stat-admin">
          <span className="tv1-stat-label">Admin / Nhân viên Staff</span>
          <strong className="tv1-stat-number">
            {stats.adminCount} / {stats.staffCount || 0}
          </strong>
        </div>
      </div>

      {/* 2, 3, 4. KHU VỰC TÌM KIẾM & BỘ LỌC */}
      <div className="tv1-filter-bar">
        <div className="tv1-search-box">
          <span className="tv1-search-icon" aria-hidden="true">
            🔍
          </span>
          <input
            type="text"
            placeholder="Tìm theo họ tên, email hoặc số điện thoại..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            aria-label="Tìm kiếm người dùng"
          />
          {searchInput && (
            <button
              type="button"
              className="tv1-clear-search"
              onClick={() => setSearchInput("")}
              aria-label="Xóa từ khóa tìm kiếm"
            >
              ✕
            </button>
          )}
        </div>

        <div className="tv1-filter-controls">
          {/* Bộ lọc vai trò */}
          <select
            value={roleFilter}
            onChange={(e) => {
              setRoleFilter(e.target.value);
              setCurrentPage(1);
            }}
            aria-label="Lọc theo vai trò"
          >
            <option value="">Tất cả vai trò</option>
            <option value="user">Thành viên (User)</option>
            <option value="staff">Nhân viên (Staff)</option>
            <option value="admin">Quản trị viên (Admin)</option>
          </select>

          {/* Bộ lọc trạng thái */}
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setCurrentPage(1);
            }}
            aria-label="Lọc theo trạng thái"
          >
            <option value="">Tất cả trạng thái</option>
            <option value="active">Đang hoạt động</option>
            <option value="blocked">Đã khóa</option>
          </select>

          {/* Sắp xếp */}
          <select
            value={`${sortBy}:${sortOrder}`}
            onChange={(e) => {
              const [field, order] = e.target.value.split(":");
              setSortBy(field);
              setSortOrder(order);
              setCurrentPage(1);
            }}
            aria-label="Sắp xếp danh sách"
          >
            <option value="createdAt:desc">Mới nhất trước</option>
            <option value="createdAt:asc">Cũ nhất trước</option>
            <option value="fullName:asc">Tên A → Z</option>
            <option value="fullName:desc">Tên Z → A</option>
            <option value="points:desc">Điểm cao nhất</option>
          </select>

          {(searchInput ||
            roleFilter ||
            statusFilter ||
            sortBy !== "createdAt" ||
            sortOrder !== "desc") && (
            <button
              type="button"
              className="tv1-btn-reset"
              onClick={handleResetFilters}
            >
              Đặt lại
            </button>
          )}
        </div>
      </div>

      {/* 5. BẢNG DỮ LIỆU NGƯỜI DÙNG */}
      <div className="tv1-table-card">
        {loading ? (
          <div className="tv1-state-box">
            <div className="tv1-btn-spinner tv1-spinner-lg" />
            <p>Đang tải danh sách tài khoản...</p>
          </div>
        ) : errorMessage ? (
          <div className="tv1-state-box tv1-state-error" role="alert">
            <span className="tv1-state-icon">⚠</span>
            <h3>Không thể tải dữ liệu</h3>
            <p>{errorMessage}</p>
            <button
              type="button"
              className="tv1-btn-primary"
              onClick={fetchUserList}
            >
              Thử lại ngay
            </button>
          </div>
        ) : users.length === 0 ? (
          <div className="tv1-state-box">
            <span className="tv1-state-icon">👥</span>
            <h3>Không tìm thấy tài khoản nào</h3>
            <p>
              Không có người dùng nào khớp với điều kiện tìm kiếm hoặc bộ lọc
              hiện tại.
            </p>
            <button
              type="button"
              className="tv1-btn-secondary"
              onClick={handleResetFilters}
            >
              Xóa bộ lọc tìm kiếm
            </button>
          </div>
        ) : (
          <>
            {/* BẢNG DESKTOP & TABLET */}
            <div className="tv1-table-responsive">
              <table className="tv1-table">
                <thead>
                  <tr>
                    <th>STT</th>
                    <th>Họ và tên</th>
                    <th>Địa chỉ Email</th>
                    <th>Số điện thoại</th>
                    <th>Điểm</th>
                    <th>Vai trò</th>
                    <th>Trạng thái</th>
                    <th>Ngày tạo</th>
                    <th>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((item, index) => {
                    const itemId = item._id || item.id;
                    const isSelf = String(itemId) === String(currentAdminId);
                    const stt =
                      (pagination.page - 1) * pagination.limit + index + 1;

                    return (
                      <tr
                        key={itemId}
                        className={
                          item.status === "blocked" ? "tv1-row-blocked" : ""
                        }
                      >
                        <td className="tv1-td-stt">{stt}</td>
                        <td>
                          <div className="tv1-user-cell">
                            <span className="tv1-user-mini-avatar">
                              {item.avatar ? (
                                <img
                                  src={item.avatar}
                                  alt={item.fullName}
                                  style={{
                                    width: "100%",
                                    height: "100%",
                                    borderRadius: "50%",
                                    objectFit: "cover",
                                  }}
                                />
                              ) : (
                                (item.fullName || "U").charAt(0).toUpperCase()
                              )}
                            </span>
                            <div>
                              <strong className="tv1-user-cell-name">
                                {item.fullName}
                              </strong>
                              {isSelf && (
                                <span className="tv1-self-tag">Bạn</span>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="tv1-td-email">{item.email}</td>
                        <td>{item.phone ? item.phone : "—"}</td>
                        <td>
                          <strong style={{ color: "#ff5c66" }}>
                            {Math.max(0, Number(item.points) || 0)}
                          </strong>
                        </td>
                        <td>
                          <span
                            className={`tv1-badge ${getRoleBadgeClass(
                              item.role
                            )}`}
                          >
                            {getRoleDisplay(item.role)}
                          </span>
                        </td>
                        <td>
                          <span
                            className={`tv1-badge ${
                              item.status === "blocked"
                                ? "tv1-badge-blocked"
                                : "tv1-badge-active"
                            }`}
                          >
                            {item.status === "blocked"
                              ? "● Đã khóa"
                              : "● Đang hoạt động"}
                          </span>
                        </td>
                        <td>{formatDate(item.createdAt)}</td>
                        <td>
                          {isSelf ? (
                            <span
                              className="tv1-action-disabled"
                              title="Không thể tự khóa hoặc tự hạ quyền tài khoản đang đăng nhập"
                            >
                              Đang sử dụng
                            </span>
                          ) : (
                            <div className="tv1-action-group">
                              <button
                                type="button"
                                className="tv1-action-btn tv1-action-role"
                                onClick={() => handleOpenRoleModal(item)}
                                title="Đổi vai trò User / Staff / Admin"
                              >
                                Đổi vai trò
                              </button>
                              <button
                                type="button"
                                className={`tv1-action-btn ${
                                  item.status === "active"
                                    ? "tv1-action-lock"
                                    : "tv1-action-unlock"
                                }`}
                                onClick={() => handleOpenConfirmModal(item)}
                              >
                                {item.status === "active" ? "Khóa" : "Mở khóa"}
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* DANH SÁCH CARD DÀNH CHO MOBILE (< 768px) */}
            <div className="tv1-mobile-user-list">
              {users.map((item) => {
                const itemId = item._id || item.id;
                const isSelf = String(itemId) === String(currentAdminId);

                return (
                  <div key={itemId} className="tv1-mobile-user-card">
                    <div className="tv1-mobile-user-top">
                      <div className="tv1-user-cell">
                        <span className="tv1-user-mini-avatar">
                          {item.avatar ? (
                            <img
                              src={item.avatar}
                              alt={item.fullName}
                              style={{
                                width: "100%",
                                height: "100%",
                                borderRadius: "50%",
                                objectFit: "cover",
                              }}
                            />
                          ) : (
                            (item.fullName || "U").charAt(0).toUpperCase()
                          )}
                        </span>
                        <div>
                          <strong className="tv1-user-cell-name">
                            {item.fullName}
                          </strong>
                          {isSelf && <span className="tv1-self-tag">Bạn</span>}
                          <div className="tv1-td-email" style={{ fontSize: 13 }}>
                            {item.email}
                          </div>
                        </div>
                      </div>

                      <span
                        className={`tv1-badge ${
                          item.status === "blocked"
                            ? "tv1-badge-blocked"
                            : "tv1-badge-active"
                        }`}
                      >
                        {item.status === "blocked"
                          ? "● Đã khóa"
                          : "● Hoạt động"}
                      </span>
                    </div>

                    <div className="tv1-mobile-user-meta">
                      <div>
                        <span>Điện thoại: </span>
                        <strong>{item.phone || "—"}</strong>
                      </div>
                      <div>
                        <span>Vai trò: </span>
                        <strong>{getRoleDisplay(item.role)}</strong>
                      </div>
                      <div>
                        <span>Điểm thưởng: </span>
                        <strong>{Math.max(0, Number(item.points) || 0)}</strong>
                      </div>
                      <div>
                        <span>Ngày tạo: </span>
                        <strong>{formatDate(item.createdAt)}</strong>
                      </div>
                    </div>

                    <div>
                      {isSelf ? (
                        <span className="tv1-action-disabled">
                          Tài khoản đang đăng nhập
                        </span>
                      ) : (
                        <div className="tv1-action-group">
                          <button
                            type="button"
                            style={{ flex: 1 }}
                            className="tv1-action-btn tv1-action-role"
                            onClick={() => handleOpenRoleModal(item)}
                          >
                            ⇄ Đổi vai trò
                          </button>
                          <button
                            type="button"
                            style={{ flex: 1 }}
                            className={`tv1-action-btn ${
                              item.status === "active"
                                ? "tv1-action-lock"
                                : "tv1-action-unlock"
                            }`}
                            onClick={() => handleOpenConfirmModal(item)}
                          >
                            {item.status === "active"
                              ? "🔒 Khóa"
                              : "🔓 Mở khóa"}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* 6. PHÂN TRANG */}
            <div className="tv1-pagination-bar">
              <p className="tv1-pagination-info">
                Hiển thị{" "}
                <strong>
                  {(pagination.page - 1) * pagination.limit + 1}–
                  {Math.min(
                    pagination.page * pagination.limit,
                    pagination.total
                  )}
                </strong>{" "}
                trên tổng số <strong>{pagination.total}</strong> tài khoản
              </p>

              <div className="tv1-pagination-buttons">
                <button
                  type="button"
                  className="tv1-page-btn"
                  disabled={pagination.page <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                >
                  ← Trước
                </button>

                {Array.from(
                  { length: pagination.totalPages },
                  (_, idx) => idx + 1
                ).map((pageNumber) => (
                  <button
                    key={pageNumber}
                    type="button"
                    className={`tv1-page-btn ${
                      pageNumber === pagination.page ? "is-active" : ""
                    }`}
                    onClick={() => setCurrentPage(pageNumber)}
                  >
                    {pageNumber}
                  </button>
                ))}

                <button
                  type="button"
                  className="tv1-page-btn"
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() =>
                    setCurrentPage((p) =>
                      Math.min(pagination.totalPages, p + 1)
                    )
                  }
                >
                  Sau →
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* 7. MODAL XÁC NHẬN KHÓA / MỞ KHÓA */}
      {confirmModal.open && confirmModal.targetUser && (
        <div
          className="tv1-modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="tv1-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) handleCloseConfirmModal();
          }}
        >
          <div className="tv1-modal-card">
            <div className="tv1-modal-header">
              <span
                className={`tv1-modal-badge ${
                  confirmModal.nextStatus === "blocked"
                    ? "is-danger"
                    : "is-success"
                }`}
              >
                {confirmModal.nextStatus === "blocked"
                  ? "Xác nhận khóa tài khoản"
                  : "Xác nhận mở khóa tài khoản"}
              </span>
              <h3 id="tv1-modal-title">
                {confirmModal.nextStatus === "blocked"
                  ? "Khóa tài khoản người dùng?"
                  : "Mở khóa tài khoản người dùng?"}
              </h3>
            </div>

            <div className="tv1-modal-body">
              <p>
                Bạn đang thực hiện thao tác{" "}
                <strong>
                  {confirmModal.nextStatus === "blocked"
                    ? "Khóa tài khoản"
                    : "Mở khóa tài khoản"}
                </strong>{" "}
                đối với thành viên:
              </p>

              <div className="tv1-modal-user-summary">
                <div>
                  <span>Họ và tên:</span>
                  <strong>{confirmModal.targetUser.fullName}</strong>
                </div>
                <div>
                  <span>Địa chỉ Email:</span>
                  <strong>{confirmModal.targetUser.email}</strong>
                </div>
                <div>
                  <span>Vai trò:</span>
                  <strong>{getRoleDisplay(confirmModal.targetUser.role)}</strong>
                </div>
              </div>

              <p className="tv1-modal-note">
                {confirmModal.nextStatus === "blocked"
                  ? "Lưu ý: Sau khi bị khóa, người dùng này sẽ không thể đăng nhập hoặc tiếp tục sử dụng các tính năng yêu cầu xác thực."
                  : "Lưu ý: Sau khi mở khóa, người dùng có thể đăng nhập và đặt vé bình thường trở lại."}
              </p>
            </div>

            <div className="tv1-modal-footer">
              <button
                type="button"
                className="tv1-btn-cancel"
                onClick={handleCloseConfirmModal}
                disabled={isUpdatingStatus}
              >
                Hủy bỏ
              </button>

              <button
                type="button"
                className={
                  confirmModal.nextStatus === "blocked"
                    ? "tv1-btn-danger"
                    : "tv1-btn-primary"
                }
                onClick={handleConfirmStatusUpdate}
                disabled={isUpdatingStatus}
              >
                {isUpdatingStatus ? (
                  <>
                    <span className="tv1-btn-spinner" aria-hidden="true" />
                    <span>Đang xử lý...</span>
                  </>
                ) : confirmModal.nextStatus === "blocked" ? (
                  "Khóa tài khoản"
                ) : (
                  "Mở khóa tài khoản"
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 8. MODAL XÁC NHẬN ĐỔI VAI TRÒ (USER / STAFF / ADMIN) */}
      {roleModal.open && roleModal.targetUser && (
        <div
          className="tv1-modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="tv1-role-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) handleCloseRoleModal();
          }}
        >
          <div className="tv1-modal-card">
            <div className="tv1-modal-header">
              <span className="tv1-modal-badge is-danger">
                Phân quyền hệ thống (RBAC)
              </span>
              <h3 id="tv1-role-modal-title">Thay đổi vai trò tài khoản</h3>
            </div>

            <div className="tv1-modal-body">
              <div className="tv1-modal-user-summary">
                <div>
                  <span>Họ và tên:</span>
                  <strong>{roleModal.targetUser.fullName}</strong>
                </div>
                <div>
                  <span>Địa chỉ Email:</span>
                  <strong>{roleModal.targetUser.email}</strong>
                </div>
                <div>
                  <span>Vai trò hiện tại:</span>
                  <strong>{getRoleDisplay(roleModal.targetUser.role)}</strong>
                </div>
              </div>

              <div className="tv1-field">
                <label htmlFor="tv1-select-next-role">
                  Chọn vai trò mới cần cấp:
                </label>
                <select
                  id="tv1-select-next-role"
                  className="tv1-role-select"
                  value={roleModal.nextRole}
                  onChange={(e) =>
                    setRoleModal((prev) => ({
                      ...prev,
                      nextRole: e.target.value,
                    }))
                  }
                  disabled={isUpdatingRole}
                >
                  {ROLE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <p className="tv1-modal-note">
                {roleModal.nextRole === "staff"
                  ? "Vai trò Nhân viên (Staff): Được phép truy cập chức năng Soát vé QR, không được xem Dashboard doanh thu và không được quản lý tài khoản."
                  : roleModal.nextRole === "admin"
                  ? "Vai trò Quản trị viên (Admin): Có toàn quyền quản lý người dùng, nội dung và hệ thống."
                  : "Vai trò Thành viên (User): Sử dụng các chức năng đặt vé, xem hồ sơ và tích điểm khách hàng."}
              </p>
            </div>

            <div className="tv1-modal-footer">
              <button
                type="button"
                className="tv1-btn-cancel"
                onClick={handleCloseRoleModal}
                disabled={isUpdatingRole}
              >
                Hủy bỏ
              </button>

              <button
                type="button"
                className="tv1-btn-primary"
                onClick={handleConfirmRoleUpdate}
                disabled={
                  isUpdatingRole ||
                  roleModal.nextRole === roleModal.targetUser.role
                }
              >
                {isUpdatingRole ? (
                  <>
                    <span className="tv1-btn-spinner" aria-hidden="true" />
                    <span>Đang lưu...</span>
                  </>
                ) : (
                  "Xác nhận đổi vai trò"
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default UserManagement;
