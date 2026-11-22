import React, { useCallback, useEffect, useState } from "react";

import Loading from "../../components/Loading";
import {
  cancelShowtime,
  createShowtime,
  fetchCinemaOptions,
  fetchMovieOptions,
  getErrorMessage,
  getRooms,
  getShowtimes,
  updateShowtime,
} from "../../services/showtimeService";
import {
  formatDateTime,
  formatPrice,
  fromLocalInputValue,
  toLocalInputValue,
} from "./showtimeUtils";
import "../../styles/tv3.css";

const EMPTY_FORM = {
  movieId: "",
  cinemaId: "",
  roomId: "",
  startTime: "",
  price: "",
  vipPrice: "",
};

function ShowtimeManagement() {
  const [showtimes, setShowtimes] = useState([]);
  const [movies, setMovies] = useState([]);
  const [cinemas, setCinemas] = useState([]);
  const [rooms, setRooms] = useState([]); // phòng của rạp đang chọn trong form

  const [filters, setFilters] = useState({ cinemaId: "", date: "", status: "active" });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null); // suất chiếu đang sửa
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  // Đã có ghế giữ/đặt thì không được đổi phim, phòng, giờ chiếu
  const locked = Boolean(editing && editing.totalSeats - editing.availableSeats > 0);

  const loadShowtimes = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setShowtimes(await getShowtimes(filters));
    } catch (err) {
      setError(getErrorMessage(err, "Không tải được danh sách suất chiếu"));
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    fetchMovieOptions().then(setMovies).catch(() => setMovies([]));
    fetchCinemaOptions().then(setCinemas).catch(() => setCinemas([]));
  }, []);

  useEffect(() => {
    loadShowtimes();
  }, [loadShowtimes]);

  // Khi đổi rạp trong form thì tải lại danh sách phòng
  useEffect(() => {
    if (!modalOpen || !form.cinemaId) {
      setRooms([]);
      return;
    }
    let cancelled = false;
    getRooms({ cinemaId: form.cinemaId, status: "active" })
      .then((data) => {
        if (!cancelled) setRooms(data);
      })
      .catch(() => {
        if (!cancelled) setRooms([]);
      });
    return () => {
      cancelled = true;
    };
  }, [modalOpen, form.cinemaId]);

  const setField = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  const openCreate = () => {
    setEditing(null);
    setForm({ ...EMPTY_FORM, cinemaId: filters.cinemaId });
    setFormError("");
    setModalOpen(true);
  };

  const openEdit = (showtime) => {
    const vipSeat = showtime.vipPrice;
    setEditing(showtime);
    setForm({
      movieId: showtime.movieId,
      cinemaId: showtime.cinemaId,
      roomId: showtime.roomId,
      startTime: toLocalInputValue(showtime.startTime),
      price: showtime.price,
      vipPrice: vipSeat || "",
    });
    setFormError("");
    setModalOpen(true);
  };

  const closeModal = () => {
    if (!saving) setModalOpen(false);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setFormError("");

    if (!form.movieId) return setFormError("Vui lòng chọn phim");
    if (!form.roomId) return setFormError("Vui lòng chọn phòng chiếu");
    if (!form.startTime) return setFormError("Vui lòng chọn giờ bắt đầu");
    if (!(Number(form.price) > 0)) return setFormError("Giá vé phải lớn hơn 0");

    const payload = {
      movieId: form.movieId,
      roomId: form.roomId,
      startTime: fromLocalInputValue(form.startTime),
      price: Number(form.price),
    };
    if (Number(form.vipPrice) > 0) payload.vipPrice = Number(form.vipPrice);

    setSaving(true);
    try {
      if (editing) {
        // Khi đã khóa chỉ gửi giá, tránh bị server từ chối vì đổi phim/phòng/giờ
        await updateShowtime(
          editing._id,
          locked ? { price: payload.price, vipPrice: payload.vipPrice } : payload
        );
      } else {
        await createShowtime(payload);
      }
      setModalOpen(false);
      setSuccess(editing ? "Đã cập nhật suất chiếu" : "Đã tạo suất chiếu");
      await loadShowtimes();
    } catch (err) {
      setFormError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = async (showtime) => {
    const sold = showtime.bookedSeats + showtime.heldSeats;
    const warning = sold
      ? `Suất chiếu này đã có ${sold} ghế được đặt/giữ. Vẫn hủy?`
      : "Hủy suất chiếu này?";
    if (!window.confirm(warning)) return;

    setError("");
    setSuccess("");
    try {
      await cancelShowtime(showtime._id);
      setSuccess("Đã hủy suất chiếu");
      await loadShowtimes();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  return (
    <div>
      <div className="tv3-admin-head">
        <h1>Quản lý lịch chiếu</h1>
        <button type="button" className="btn btn-primary" onClick={openCreate}>
          + Tạo suất chiếu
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
        <input
          type="date"
          value={filters.date}
          onChange={(e) => setFilters((f) => ({ ...f, date: e.target.value }))}
        />
        <select
          value={filters.status}
          onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))}
        >
          <option value="active">Đang hoạt động</option>
          <option value="cancelled">Đã hủy</option>
          <option value="all">Tất cả</option>
        </select>
      </div>

      {error && <div className="tv3-alert tv3-alert-error">{error}</div>}
      {success && <div className="tv3-alert tv3-alert-success">{success}</div>}

      {loading ? (
        <Loading text="Đang tải suất chiếu..." />
      ) : showtimes.length === 0 ? (
        <div className="tv3-empty">Không có suất chiếu nào.</div>
      ) : (
        <div className="admin-table-container">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Phim</th>
                <th>Rạp / Phòng</th>
                <th>Bắt đầu</th>
                <th>Kết thúc</th>
                <th>Giá</th>
                <th>Ghế trống</th>
                <th>Trạng thái</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {showtimes.map((st) => (
                <tr key={st._id}>
                  <td>{st.movie?.title || st.movieId}</td>
                  <td>{st.cinema?.name || "—"} / {st.room?.name || "—"}</td>
                  <td>{formatDateTime(st.startTime)}</td>
                  <td>{formatDateTime(st.endTime)}</td>
                  <td>{formatPrice(st.price)}</td>
                  <td>{st.availableSeats}/{st.totalSeats}</td>
                  <td>
                    <span className={`tv3-badge tv3-badge-${st.status}`}>
                      {st.status === "active" ? "Hoạt động" : "Đã hủy"}
                    </span>
                  </td>
                  <td>
                    <div className="tv3-actions">
                      <button
                        type="button"
                        className="btn btn-outline tv3-btn-sm"
                        disabled={st.status === "cancelled"}
                        onClick={() => openEdit(st)}
                      >
                        Sửa
                      </button>
                      <button
                        type="button"
                        className="tv3-btn-danger tv3-btn-sm"
                        disabled={st.status === "cancelled"}
                        onClick={() => handleCancel(st)}
                      >
                        Hủy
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
            <h2>{editing ? "Sửa suất chiếu" : "Tạo suất chiếu"}</h2>

            {locked && (
              <div className="tv3-alert">
                Suất chiếu đã có ghế được đặt/giữ, chỉ có thể đổi giá vé.
              </div>
            )}
            {formError && <div className="tv3-alert tv3-alert-error">{formError}</div>}

            <div className="tv3-form-grid">
              <div className="tv3-field full">
                <label>Phim</label>
                <select
                  value={form.movieId}
                  disabled={locked}
                  onChange={(e) => setField("movieId", e.target.value)}
                >
                  <option value="">-- Chọn phim --</option>
                  {movies.map((m) => (
                    <option key={m._id} value={m._id}>
                      {m.title}{m.duration ? ` (${m.duration} phút)` : ""}
                    </option>
                  ))}
                </select>
              </div>

              <div className="tv3-field">
                <label>Rạp</label>
                <select
                  value={form.cinemaId}
                  disabled={locked}
                  onChange={(e) => setForm((f) => ({ ...f, cinemaId: e.target.value, roomId: "" }))}
                >
                  <option value="">-- Chọn rạp --</option>
                  {cinemas.map((c) => (
                    <option key={c._id} value={c._id}>{c.name}</option>
                  ))}
                </select>
              </div>

              <div className="tv3-field">
                <label>Phòng chiếu</label>
                <select
                  value={form.roomId}
                  disabled={locked || !form.cinemaId}
                  onChange={(e) => setField("roomId", e.target.value)}
                >
                  <option value="">-- Chọn phòng --</option>
                  {rooms.map((r) => (
                    <option key={r._id} value={r._id}>
                      {r.name} ({r.roomType}, {r.totalSeats} ghế)
                    </option>
                  ))}
                </select>
              </div>

              <div className="tv3-field full">
                <label>Giờ bắt đầu</label>
                <input
                  type="datetime-local"
                  value={form.startTime}
                  disabled={locked}
                  onChange={(e) => setField("startTime", e.target.value)}
                />
                <small>Giờ kết thúc tự tính theo thời lượng phim.</small>
              </div>

              <div className="tv3-field">
                <label>Giá vé thường (đ)</label>
                <input
                  type="number"
                  min="1000"
                  step="1000"
                  value={form.price}
                  onChange={(e) => setField("price", e.target.value)}
                />
              </div>

              <div className="tv3-field">
                <label>Giá ghế VIP (đ)</label>
                <input
                  type="number"
                  min="1000"
                  step="1000"
                  value={form.vipPrice}
                  onChange={(e) => setField("vipPrice", e.target.value)}
                  placeholder="Để trống = giá thường x 1.25"
                />
              </div>
            </div>

            <div className="tv3-modal-actions">
              <button type="button" className="btn btn-outline" onClick={closeModal} disabled={saving}>
                Đóng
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

export default ShowtimeManagement;