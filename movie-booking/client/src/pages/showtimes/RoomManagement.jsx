import React, { useCallback, useEffect, useMemo, useState } from "react";

import DataTable from "../../components/admin/DataTable";
import {
  createRoom,
  deactivateRoom,
  fetchCinemaOptions,
  getErrorMessage,
  getRoomById,
  getRooms,
  updateRoom,
} from "../../services/showtimeService";
import SeatLayoutEditor from "./SeatLayoutEditor";
import { gridFromPattern, gridFromSeats, PRESETS, seatsFromGrid } from "./seatLayoutUtils";
import useLocalTable from "./useLocalTable";
import "../../styles/tv3.css";

const ROOM_TYPES = ["2D", "3D", "IMAX", "4DX"];

const newForm = (cinemaId = "") => ({
  cinemaId,
  name: "",
  roomType: "2D",
  status: "active",
  grid: gridFromPattern(PRESETS[0].patterns), // mặc định: mẫu phòng nhỏ, admin sửa tiếp
  initialSig: "", // chữ ký sơ đồ ban đầu: không đổi thì khi sửa không gửi lại ghế
});

const roomSearchText = (room) => `${room.name} ${room.roomType} ${room.cinema?.name || ""}`;

function RoomManagement() {
  const [rooms, setRooms] = useState([]);
  const [cinemas, setCinemas] = useState([]);
  const [filters, setFilters] = useState({ cinemaId: "", status: "all" });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(newForm());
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

  const table = useLocalTable(rooms, {
    pageSize: 10,
    placeholder: "Tìm theo tên phòng, rạp...",
    getSearchText: roomSearchText,
  });

  const setField = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const setGrid = (updater) => setForm((current) => ({ ...current, grid: updater(current.grid) }));

  const openCreate = () => {
    setEditingId(null);
    setForm(newForm(filters.cinemaId || cinemas[0]?._id || ""));
    setFormError("");
    setModalOpen(true);
  };

  const openEdit = async (room) => {
    setEditingId(room._id);
    setFormError("");
    setForm(newForm(room.cinemaId));
    setModalOpen(true);
    try {
      const detail = await getRoomById(room._id);
      const grid = gridFromSeats(detail.seats);
      setForm({
        cinemaId: detail.cinemaId,
        name: detail.name,
        roomType: detail.roomType,
        status: detail.status,
        grid,
        initialSig: JSON.stringify(seatsFromGrid(grid)),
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

    const seats = seatsFromGrid(form.grid);
    if (seats.length === 0) return setFormError("Sơ đồ ghế đang trống, hãy vẽ ít nhất 1 ghế");

    const payload = { name: form.name.trim(), roomType: form.roomType };
    if (editingId) payload.status = form.status;
    // Khi sửa: chỉ gửi ghế nếu sơ đồ có thay đổi (server sẽ chặn đổi ghế nếu còn suất chiếu sắp tới)
    if (!editingId || JSON.stringify(seats) !== form.initialSig) payload.seats = seats;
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

  const columns = [
    { key: "cinema", header: "Rạp", render: (room) => room.cinema?.name || cinemaName[room.cinemaId] || room.cinemaId },
    { key: "name", header: "Tên phòng" },
    { key: "roomType", header: "Loại" },
    { key: "totalSeats", header: "Số chỗ" },
    {
      key: "status",
      header: "Trạng thái",
      render: (room) => (
        <span className={`tv3-badge tv3-badge-${room.status}`}>
          {room.status === "active" ? "Hoạt động" : "Ngừng"}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Thao tác",
      render: (room) => (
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
      ),
    },
  ];

  return (
    <div>
      <div className="tv3-admin-head">
        <h1>Quản lý phòng chiếu</h1>
      </div>

      {error && <div className="tv3-alert tv3-alert-error">{error}</div>}
      {success && <div className="tv3-alert tv3-alert-success">{success}</div>}

      <DataTable
        columns={columns}
        rows={table.rows}
        loading={loading}
        pagination={table.pagination}
        onPageChange={table.onPageChange}
        search={table.search}
        emptyText="Chưa có phòng chiếu nào."
        filters={
          <>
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
          </>
        }
        actions={
          <button type="button" className="btn btn-primary" onClick={openCreate}>
            + Thêm phòng
          </button>
        }
      />

      {modalOpen && (
        <div className="tv3-modal-backdrop" onClick={closeModal}>
          <form className="tv3-modal wide" onClick={(e) => e.stopPropagation()} onSubmit={handleSubmit}>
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
                <div className="tv3-field">
                  <label>Trạng thái</label>
                  <select value={form.status} onChange={(e) => setField("status", e.target.value)}>
                    <option value="active">Hoạt động</option>
                    <option value="inactive">Ngừng hoạt động</option>
                  </select>
                </div>
              )}

              <div className="tv3-field full">
                <label>Sơ đồ ghế</label>
                <SeatLayoutEditor grid={form.grid} onChange={setGrid} />
                {editingId && (
                  <small>
                    Nếu phòng còn suất chiếu sắp tới có người đặt/giữ ghế thì server sẽ không cho đổi sơ đồ ghế.
                  </small>
                )}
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
