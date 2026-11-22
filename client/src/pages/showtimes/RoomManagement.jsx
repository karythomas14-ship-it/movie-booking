import React, { useCallback, useEffect, useMemo, useState } from "react";

import Loading from "../../components/Loading";
import {
  createRoom,
  deactivateRoom,
  fetchCinemaOptions,
  getErrorMessage,
  getRoomById,
  getRooms,
  updateRoom,
} from "../../services/showtimeService";
import "../../styles/tv3.css";

const ROOM_TYPES = ["2D", "3D", "IMAX", "4DX"];
const MAX_ROWS = 26;
const MAX_SEATS_PER_ROW = 30;

const EMPTY_FORM = {
  cinemaId: "",
  name: "",
  roomType: "2D",
  rows: 8,
  seatsPerRow: 10,
  vipRows: "",
  status: "active",
  regenerate: true, // khi tạo mới luôn gửi sơ đồ ghế
};

const rowLabel = (index) => String.fromCharCode(65 + index);

// Suy ra rows / seatsPerRow / vipRows từ danh sách ghế của phòng đang sửa
const deriveLayout = (seats = []) => {
  const rows = [...new Set(seats.map((s) => s.row))];
  const vipRows = rows.filter((row) =>
    seats.filter((s) => s.row === row).every((s) => s.type === "vip")
  );
  return {
    rows: rows.length || EMPTY_FORM.rows,
    seatsPerRow: Math.max(0, ...seats.map((s) => s.number)) || EMPTY_FORM.seatsPerRow,
    vipRows: vipRows.join(","),
  };
};

// Xem trước sơ đồ ghế theo cấu hình đang nhập
function SeatPreview({ rows, seatsPerRow, vipRows }) {
  const r = Number(rows);
  const n = Number(seatsPerRow);
  if (!Number.isInteger(r) || !Number.isInteger(n) || r < 1 || n < 1 || r > MAX_ROWS || n > MAX_SEATS_PER_ROW) {
    return <p className="tv3-muted">Nhập số hàng (1-{MAX_ROWS}) và số ghế mỗi hàng (1-{MAX_SEATS_PER_ROW}) để xem trước.</p>;
  }
  const vipSet = new Set(vipRows.split(",").map((v) => v.trim().toUpperCase()).filter(Boolean));

  return (
    <div className="tv3-preview">
      <div className="tv3-seat-grid">
        {Array.from({ length: r }, (_, i) => (
          <div key={i} className="tv3-seat-row">
            <span className="tv3-row-label">{rowLabel(i)}</span>
            {Array.from({ length: n }, (_, j) => (
              <span
                key={j}
                className={`tv3-seat mini ${vipSet.has(rowLabel(i)) ? "vip" : ""}`}
                style={{ display: "inline-block" }}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

function RoomManagement() {
  const [rooms, setRooms] = useState([]);
  const [cinemas, setCinemas] = useState([]);
  const [filters, setFilters] = useState({ cinemaId: "", status: "all" });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const cinemaName = useMemo(
    () => Object.fromEntries(cinemas.map((c) => [c._id, c.name])),
    [cinemas]
  );

  const loadRooms = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setRooms(await getRooms(filters));
    } catch (err) {
      setError(getErrorMessage(err, "Không tải được danh sách phòng"));
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    fetchCinemaOptions().then(setCinemas).catch(() => setCinemas([]));
  }, []);

  useEffect(() => {
    loadRooms();
  }, [loadRooms]);

  const setField = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  const openCreate = () => {
    setEditingId(null);
    setForm({ ...EMPTY_FORM, cinemaId: filters.cinemaId || cinemas[0]?._id || "" });
    setFormError("");
    setModalOpen(true);
  };

  const openEdit = async (room) => {
    setEditingId(room._id);
    setFormError("");
    setModalOpen(true);
    try {
      const detail = await getRoomById(room._id);
      setForm({
        cinemaId: detail.cinemaId,
        name: detail.name,
        roomType: detail.roomType,
        status: detail.status,
        regenerate: false,
        ...deriveLayout(detail.seats),
      });
    } catch (err) {
      setFormError(getErrorMessage(err, "Không tải được chi tiết phòng"));
    }
  };

  const closeModal = () => {
    if (!saving) setModalOpen(false);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setFormError("");

    if (!form.name.trim()) return setFormError("Vui lòng nhập tên phòng");
    if (!editingId && !form.cinemaId) return setFormError("Vui lòng chọn rạp");

    const payload = { name: form.name.trim(), roomType: form.roomType };
    if (editingId) payload.status = form.status;
    if (!editingId || form.regenerate) {
      payload.rows = Number(form.rows);
      payload.seatsPerRow = Number(form.seatsPerRow);
      payload.vipRows = form.vipRows;
    }
    if (!editingId) payload.cinemaId = form.cinemaId;

    setSaving(true);
    try {
      if (editingId) await updateRoom(editingId, payload);
      else await createRoom(payload);
      setModalOpen(false);
      setSuccess(editingId ? "Đã cập nhật phòng chiếu" : "Đã thêm phòng chiếu");
      await loadRooms();
    } catch (err) {
      setFormError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDeactivate = async (room) => {
    if (!window.confirm(`Ngừng hoạt động phòng "${room.name}"?`)) return;
    setError("");
    setSuccess("");
    try {
      await deactivateRoom(room._id);
      setSuccess(`Đã ngừng hoạt động phòng ${room.name}`);
      await loadRooms();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const layoutEditable = !editingId || form.regenerate;

  return (
    <div>
      <div className="tv3-admin-head">
        <h1>Quản lý phòng chiếu</h1>
        <button type="button" className="btn btn-primary" onClick={openCreate}>
          + Thêm phòng
        </button>
      </div>

      <div className="tv3-filters">
        <select
          value={filters.cinemaId}
          onChange={(e) => setFilters((f) => ({ ...f, cinemaId: e.target.value }))}
        >
          <option value="">Tất cả rạp</option>
          {cinemas.map((c) => (
            <option key={c._id} value={c._id}>{c.name}</option>
          ))}
        </select>
        <select
          value={filters.status}
          onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))}
        >
          <option value="all">Mọi trạng thái</option>
          <option value="active">Đang hoạt động</option>
          <option value="inactive">Ngừng hoạt động</option>
        </select>
      </div>

      {error && <div className="tv3-alert tv3-alert-error">{error}</div>}
      {success && <div className="tv3-alert tv3-alert-success">{success}</div>}

      {loading ? (
        <Loading text="Đang tải phòng chiếu..." />
      ) : rooms.length === 0 ? (
        <div className="tv3-empty">Chưa có phòng chiếu nào.</div>
      ) : (
        <div className="admin-table-container">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Rạp</th>
                <th>Tên phòng</th>
                <th>Loại</th>
                <th>Số ghế</th>
                <th>Trạng thái</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {rooms.map((room) => (
                <tr key={room._id}>
                  <td>{room.cinema?.name || cinemaName[room.cinemaId] || room.cinemaId}</td>
                  <td>{room.name}</td>
                  <td>{room.roomType}</td>
                  <td>{room.totalSeats}</td>
                  <td>
                    <span className={`tv3-badge tv3-badge-${room.status}`}>
                      {room.status === "active" ? "Hoạt động" : "Ngừng"}
                    </span>
                  </td>
                  <td>
                    <div className="tv3-actions">
                      <button type="button" className="btn btn-outline tv3-btn-sm" onClick={() => openEdit(room)}>
                        Sửa
                      </button>
                      <button
                        type="button"
                        className="tv3-btn-danger tv3-btn-sm"
                        disabled={room.status === "inactive"}
                        onClick={() => handleDeactivate(room)}
                      >
                        Ngừng
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {modalOpen && (
        <div className="tv3-modal-backdrop" onClick={closeModal}>
          <form className="tv3-modal" onClick={(e) => e.stopPropagation()} onSubmit={handleSubmit}>
            <h2>{editingId ? "Sửa phòng chiếu" : "Thêm phòng chiếu"}</h2>

            {formError && <div className="tv3-alert tv3-alert-error">{formError}</div>}

            <div className="tv3-form-grid">
              <div className="tv3-field full">
                <label>Rạp</label>
                <select
                  value={form.cinemaId}
                  disabled={Boolean(editingId)}
                  onChange={(e) => setField("cinemaId", e.target.value)}
                >
                  <option value="">-- Chọn rạp --</option>
                  {cinemas.map((c) => (
                    <option key={c._id} value={c._id}>{c.name}</option>
                  ))}
                </select>
                {editingId && <small>Không thể đổi rạp của phòng đã tạo.</small>}
              </div>

              <div className="tv3-field">
                <label>Tên phòng</label>
                <input value={form.name} onChange={(e) => setField("name", e.target.value)} placeholder="Room 01" />
              </div>

              <div className="tv3-field">
                <label>Loại phòng</label>
                <select value={form.roomType} onChange={(e) => setField("roomType", e.target.value)}>
                  {ROOM_TYPES.map((type) => (
                    <option key={type} value={type}>{type}</option>
                  ))}
                </select>
              </div>

              {editingId && (
                <>
                  <div className="tv3-field">
                    <label>Trạng thái</label>
                    <select value={form.status} onChange={(e) => setField("status", e.target.value)}>
                      <option value="active">Hoạt động</option>
                      <option value="inactive">Ngừng hoạt động</option>
                    </select>
                  </div>
                  <div className="tv3-field tv3-check">
                    <input
                      id="regenerate"
                      type="checkbox"
                      checked={form.regenerate}
                      onChange={(e) => setField("regenerate", e.target.checked)}
                    />
                    <label htmlFor="regenerate" style={{ margin: 0 }}>Tạo lại sơ đồ ghế</label>
                  </div>
                </>
              )}

              <div className="tv3-field">
                <label>Số hàng ghế</label>
                <input
                  type="number"
                  min="1"
                  max={MAX_ROWS}
                  disabled={!layoutEditable}
                  value={form.rows}
                  onChange={(e) => setField("rows", e.target.value)}
                />
              </div>

              <div className="tv3-field">
                <label>Số ghế mỗi hàng</label>
                <input
                  type="number"
                  min="1"
                  max={MAX_SEATS_PER_ROW}
                  disabled={!layoutEditable}
                  value={form.seatsPerRow}
                  onChange={(e) => setField("seatsPerRow", e.target.value)}
                />
              </div>

              <div className="tv3-field full">
                <label>Hàng ghế VIP</label>
                <input
                  disabled={!layoutEditable}
                  value={form.vipRows}
                  onChange={(e) => setField("vipRows", e.target.value)}
                  placeholder="Ví dụ: D,E"
                />
                <small>Nhập chữ cái các hàng VIP, cách nhau bằng dấu phẩy.</small>
              </div>

              <div className="tv3-field full">
                <label>Xem trước sơ đồ ({Number(form.rows) * Number(form.seatsPerRow) || 0} ghế)</label>
                <SeatPreview rows={form.rows} seatsPerRow={form.seatsPerRow} vipRows={form.vipRows} />
              </div>
            </div>

            <div className="tv3-modal-actions">
              <button type="button" className="btn btn-outline" onClick={closeModal} disabled={saving}>
                Hủy
              </button>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? "Đang lưu..." : "Lưu"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export default RoomManagement;