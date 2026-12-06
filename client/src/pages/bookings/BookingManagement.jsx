// TV4
// Admin xem mọi đơn, lọc, tìm, hủy và hoàn tiền
import { useCallback, useEffect, useState } from "react";

import DataTable from "../../components/admin/DataTable";
import {
  cancelBooking,
  getAllBookings,
  getBookingById,
  getErrorMessage,
} from "../../services/bookingService";
import Notice from "./Notice";
import {
  PAYMENT_STATUS_LABEL,
  STATUS_LABEL,
  formatDateTime,
  formatPrice,
} from "./bookingUtils";
import "../../styles/tv4.css";

const PAGE_SIZE = 10;

function BookingManagement() {
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: PAGE_SIZE, total: 0, totalPages: 1 });
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getAllBookings({ search, status, from, to, page, limit: PAGE_SIZE });
      setRows(data.items);
      setPagination(data.pagination);
      setError("");
    } catch (err) {
      setError(getErrorMessage(err, "Không tải được danh sách đơn"));
    } finally {
      setLoading(false);
    }
  }, [search, status, from, to, page]);

  useEffect(() => {
    load();
  }, [load, reloadKey]);

  const openDetail = async (booking) => {
    try {
      setDetail(await getBookingById(booking._id));
    } catch (err) {
      setNotice({ type: "error", text: getErrorMessage(err, "Không tải được chi tiết đơn") });
    }
  };

  const handleCancel = async (booking) => {
    const confirmed = booking.status === "confirmed";
    const message = confirmed
      ? `Hủy vé ${booking.ticketCode} và hoàn ${formatPrice(booking.totalAmount)} cho khách? Ghế sẽ được nhả lại.`
      : `Hủy đơn ${booking.ticketCode}? Ghế sẽ được nhả lại.`;
    if (!window.confirm(message)) return;

    const reason = window.prompt("Lý do hủy (có thể bỏ trống):", "") ?? "";
    setBusyId(booking._id);
    setNotice(null);
    try {
      const res = await cancelBooking(booking._id, reason);
      setNotice({ type: "success", text: `${res.message} (${booking.ticketCode}).` });
      setDetail(null);
      setReloadKey((key) => key + 1);
    } catch (err) {
      setNotice({ type: "error", text: getErrorMessage(err, "Không hủy được đơn") });
    } finally {
      setBusyId(null);
    }
  };

  const resetPage = (setter) => (value) => {
    setter(value);
    setPage(1);
  };

  const columns = [
    { key: "ticketCode", header: "Mã vé", render: (b) => <strong>{b.ticketCode}</strong> },
    {
      key: "user",
      header: "Khách hàng",
      render: (b) => (
        <>
          {b.user?.fullName || b.userId}
          {b.user?.email && <div className="tv4-muted">{b.user.email}</div>}
        </>
      ),
    },
    {
      key: "movie",
      header: "Phim / Suất chiếu",
      render: (b) => (
        <>
          {b.showtime?.movie?.title || "—"}
          <div className="tv4-muted">
            {b.showtime?.startTime ? formatDateTime(b.showtime.startTime) : ""}
          </div>
        </>
      ),
    },
    { key: "seats", header: "Ghế", render: (b) => b.seats.join(", ") },
    {
      key: "totalAmount",
      header: "Tổng tiền",
      render: (b) => (
        <>
          {formatPrice(b.totalAmount)}
          {b.refundedAmount > 0 && <div className="tv4-muted">Đã hoàn {formatPrice(b.refundedAmount)}</div>}
        </>
      ),
    },
    {
      key: "status",
      header: "Trạng thái",
      render: (b) => (
        <>
          <span className={`tv4-badge tv4-badge-${b.status}`}>{STATUS_LABEL[b.status] || b.status}</span>
          {b.checkedInAt && <div className="tv4-muted">Đã soát vé</div>}
        </>
      ),
    },
    { key: "createdAt", header: "Ngày đặt", render: (b) => formatDateTime(b.createdAt) },
    {
      key: "actions",
      header: "",
      align: "right",
      render: (b) => (
        <div className="tv4-row-actions">
          <button type="button" className="btn btn-outline" onClick={() => openDetail(b)}>
            Chi tiết
          </button>
          {["pending_payment", "confirmed"].includes(b.status) && !b.checkedInAt && (
            <button
              type="button"
              className="btn btn-outline"
              disabled={busyId === b._id}
              onClick={() => handleCancel(b)}
            >
              {b.status === "confirmed" ? "Hủy & hoàn tiền" : "Hủy"}
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="page-container">
      <h1 className="page-title">Quản lý đơn đặt vé</h1>

      {notice && <Notice type={notice.type} onClose={() => setNotice(null)}>{notice.text}</Notice>}

      <DataTable
        columns={columns}
        rows={rows}
        loading={loading}
        error={error}
        pagination={pagination}
        onPageChange={setPage}
        emptyText="Không có đơn đặt vé nào"
        search={{
          placeholder: "Tìm theo mã vé, tên, email, SĐT, mã giảm giá...",
          onSearch: resetPage(setSearch),
        }}
        filters={
          <>
            <select value={status} onChange={(e) => resetPage(setStatus)(e.target.value)}>
              <option value="">Tất cả trạng thái</option>
              {Object.entries(STATUS_LABEL).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
            <input type="date" value={from} max={to || undefined} onChange={(e) => resetPage(setFrom)(e.target.value)} />
            <input type="date" value={to} min={from || undefined} onChange={(e) => resetPage(setTo)(e.target.value)} />
          </>
        }
        actions={
          <button type="button" className="btn btn-outline" onClick={() => setReloadKey((k) => k + 1)}>
            Làm mới
          </button>
        }
      />

      {detail && (
        <div className="tv4-modal-backdrop" onClick={() => setDetail(null)}>
          <div className="tv4-modal" onClick={(event) => event.stopPropagation()}>
            <div className="tv4-card-head">
              <h2 className="tv4-card-title">Đơn {detail.ticketCode}</h2>
              <button type="button" className="tv4-notice-close" onClick={() => setDetail(null)} aria-label="Đóng">
                ×
              </button>
            </div>
            <div className="tv4-row">
              <span className="tv4-muted">Trạng thái</span>
              <span className={`tv4-badge tv4-badge-${detail.status}`}>{STATUS_LABEL[detail.status]}</span>
            </div>
            <div className="tv4-row">
              <span className="tv4-muted">Khách hàng</span>
              <span>{detail.user ? `${detail.user.fullName} (${detail.user.email})` : detail.userId}</span>
            </div>
            <div className="tv4-row">
              <span className="tv4-muted">Phim</span>
              <span>{detail.showtime?.movie?.title || "—"}</span>
            </div>
            <div className="tv4-row">
              <span className="tv4-muted">Rạp / Phòng</span>
              <span>{[detail.showtime?.cinema?.name, detail.showtime?.room?.name].filter(Boolean).join(" • ") || "—"}</span>
            </div>
            <div className="tv4-row">
              <span className="tv4-muted">Giờ chiếu</span>
              <span>{detail.showtime?.startTime ? formatDateTime(detail.showtime.startTime) : "—"}</span>
            </div>
            <div className="tv4-row">
              <span className="tv4-muted">Ghế</span>
              <span>{detail.seats.join(", ")} ({formatPrice(detail.seatsAmount)})</span>
            </div>
            {detail.combos.map((combo) => (
              <div key={combo.comboId || combo.name} className="tv4-row">
                <span className="tv4-muted">{combo.name} × {combo.quantity}</span>
                <span>{formatPrice(combo.price * combo.quantity)}</span>
              </div>
            ))}
            {detail.discountAmount > 0 && (
              <div className="tv4-row">
                <span className="tv4-muted">Mã {detail.voucherCode}</span>
                <span className="tv4-discount">-{formatPrice(detail.discountAmount)}</span>
              </div>
            )}
            <div className="tv4-row tv4-total">
              <span>Tổng tiền</span>
              <strong>{formatPrice(detail.totalAmount)}</strong>
            </div>
            {detail.payment && (
              <div className="tv4-row">
                <span className="tv4-muted">Thanh toán</span>
                <span>
                  {PAYMENT_STATUS_LABEL[detail.payment.status] || detail.payment.status} •{" "}
                  <span className="tv4-mono">{detail.payment.transactionCode}</span>
                </span>
              </div>
            )}
            {detail.pointsEarned > 0 && (
              <div className="tv4-row">
                <span className="tv4-muted">Điểm tích lũy</span>
                <span>+{detail.pointsEarned}</span>
              </div>
            )}
            {detail.checkedInAt && (
              <div className="tv4-row">
                <span className="tv4-muted">Soát vé lúc</span>
                <span>{formatDateTime(detail.checkedInAt)}</span>
              </div>
            )}
            {detail.cancelReason && (
              <div className="tv4-row">
                <span className="tv4-muted">Lý do hủy</span>
                <span>{detail.cancelReason}</span>
              </div>
            )}
            {detail.refundedAt && (
              <div className="tv4-row">
                <span className="tv4-muted">Hoàn tiền</span>
                <span>{formatPrice(detail.refundedAmount)} lúc {formatDateTime(detail.refundedAt)}</span>
              </div>
            )}
            <div className="tv4-actions">
              {["pending_payment", "confirmed"].includes(detail.status) && !detail.checkedInAt && (
                <button type="button" className="btn btn-primary" onClick={() => handleCancel(detail)}>
                  {detail.status === "confirmed" ? "Hủy & hoàn tiền" : "Hủy đơn"}
                </button>
              )}
              <button type="button" className="btn btn-outline" onClick={() => setDetail(null)}>Đóng</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default BookingManagement;
