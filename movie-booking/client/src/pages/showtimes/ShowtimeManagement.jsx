import React, { useCallback, useEffect, useState } from "react";

import DataTable from "../../components/admin/DataTable";
import {
  cancelShowtime,
  createShowtime,
  fetchCinemaOptions,
  fetchMovieOptions,
  getErrorMessage,
  getRooms,
  getShowtimes,
  quotePrice,
  updateShowtime,
} from "../../services/showtimeService";
import BulkShowtimeModal from "./BulkShowtimeModal";
import WeekCalendar from "./WeekCalendar";
import useLocalTable from "./useLocalTable";
import {
  formatDateTime,
  formatPrice,
  fromLocalInputValue,
  getId,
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
  couplePrice: "",
};

const showtimeSearchText = (st) => `${st.movie?.title || ""} ${st.cinema?.name || ""} ${st.room?.name || ""}`;

function ShowtimeManagement() {
  const [tab, setTab] = useState("list"); // list | calendar
  const [showtimes, setShowtimes] = useState([]);
  const [movies, setMovies] = useState([]);
  const [cinemas, setCinemas] = useState([]);
  const [rooms, setRooms] = useState([]); // phòng của rạp đang chọn trong form
  const [refreshKey, setRefreshKey] = useState(0); // báo lịch tuần tải lại sau khi thay đổi

  const [filters, setFilters] = useState({ cinemaId: "", date: "", status: "active" });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [editing, setEditing] = useState(null); // suất chiếu đang sửa
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [quote, setQuote] = useState(null); // { key, data } giá gợi ý theo bảng giá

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

  const reloadAll = async () => {
    setRefreshKey((k) => k + 1);
    await loadShowtimes();
  };

  useEffect(() => {
    fetchMovieOptions().then(setMovies).catch(() => setMovies([]));
    fetchCinemaOptions().then(setCinemas).catch(() => setCinemas([]));
  }, []);

  useEffect(() => {
    loadShowtimes();
  }, [loadShowtimes]);

  // Khi đổi rạp trong form thì tải lại danh sách phòng
  useEffect(() => {
    if (!modalOpen || !form.cinemaId) return undefined;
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

  // Hỏi bảng giá khi đã chọn phòng + giờ (chỉ khi tạo mới)
  const quoteKey = !editing && form.roomId && form.startTime ? `${form.roomId}|${form.startTime}` : "";
  useEffect(() => {
    if (!modalOpen || !quoteKey) return undefined;
    let cancelled = false;
    quotePrice({ roomId: form.roomId, startTime: fromLocalInputValue(form.startTime) })
      .then((data) => {
        if (!cancelled) setQuote({ key: quoteKey, data });
      })
      .catch(() => {
        if (!cancelled) setQuote(null);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modalOpen, quoteKey]);
  const activeQuote = quote && quote.key === quoteKey ? quote.data : null;

  const table = useLocalTable(showtimes, {
    pageSize: 10,
    placeholder: "Tìm theo phim, rạp, phòng...",
    getSearchText: showtimeSearchText,
  });

  const setField = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  // prefill: { cinemaId, roomId, startTime } khi bấm vào chỗ trống trên lịch tuần
  const openCreate = (prefill = {}) => {
    setEditing(null);
    setQuote(null);
    setForm({ ...EMPTY_FORM, cinemaId: filters.cinemaId, ...prefill });
    setFormError("");
    setModalOpen(true);
  };

  const openEdit = (showtime) => {
    setEditing(showtime);
    setForm({
      movieId: getId(showtime.movieId),
      cinemaId: getId(showtime.cinemaId),
      roomId: getId(showtime.roomId),
      startTime: toLocalInputValue(showtime.startTime),
      price: showtime.price,
      vipPrice: showtime.vipPrice || "",
      couplePrice: showtime.couplePrice || "",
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
    if (editing && !(Number(form.price) > 0)) return setFormError("Giá vé phải lớn hơn 0");

    // Giá để trống khi tạo mới -> server tự tính theo bảng giá
    const payload = {
      movieId: form.movieId,
      roomId: form.roomId,
      startTime: fromLocalInputValue(form.startTime),
    };
    if (Number(form.price) > 0) payload.price = Number(form.price);
    if (Number(form.vipPrice) > 0) payload.vipPrice = Number(form.vipPrice);
    if (Number(form.couplePrice) > 0) payload.couplePrice = Number(form.couplePrice);

    setSaving(true);
    try {
      if (editing) {
        // Khi đã khóa chỉ gửi giá, tránh bị server từ chối vì đổi phim/phòng/giờ
        await updateShowtime(
          editing._id,
          locked
            ? { price: payload.price, vipPrice: payload.vipPrice, couplePrice: payload.couplePrice }
            : payload
        );
      } else {
        await createShowtime(payload);
      }
      setModalOpen(false);
      setSuccess(editing ? "Đã cập nhật suất chiếu" : "Đã tạo suất chiếu");
      await reloadAll();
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
      await reloadAll();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const handleBulkDone = async (result) => {
    setBulkOpen(false);
    setSuccess(
      `Đã tạo ${result.created} suất chiếu${result.skippedCount ? `, bỏ qua ${result.skippedCount} suất trùng/đã qua giờ` : ""}.`
    );
    await reloadAll();
  };

  const columns = [
    { key: "movie", header: "Phim", render: (st) => st.movie?.title || st.movieId },
    { key: "room", header: "Rạp / Phòng", render: (st) => `${st.cinema?.name || "—"} / ${st.room?.name || "—"}` },
    { key: "startTime", header: "Bắt đầu", render: (st) => formatDateTime(st.startTime) },
    { key: "endTime", header: "Kết thúc", render: (st) => formatDateTime(st.endTime) },
    { key: "price", header: "Giá", render: (st) => formatPrice(st.price) },
    { key: "seats", header: "Ghế trống", render: (st) => `${st.availableSeats}/${st.totalSeats}` },
    {
      key: "status",
      header: "Trạng thái",
      render: (st) => (
        <span className={`tv3-badge tv3-badge-${st.status}`}>
          {st.status === "active" ? "Hoạt động" : "Đã hủy"}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Thao tác",
      render: (st) => (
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
      ),
    },
  ];

  return (
    <div>
      <div className="tv3-admin-head">
        <h1>Quản lý lịch chiếu</h1>
        <div className="tv3-actions">
          <button type="button" className="btn btn-outline" onClick={() => setBulkOpen(true)}>
            Tạo hàng loạt
          </button>
          <button type="button" className="btn btn-primary" onClick={() => openCreate()}>
            + Tạo suất chiếu
          </button>
        </div>
      </div>

      <div className="tv3-tabs">
        <button type="button" className={`tv3-tab ${tab === "list" ? "active" : ""}`} onClick={() => setTab("list")}>
          Danh sách
        </button>
        <button
          type="button"
          className={`tv3-tab ${tab === "calendar" ? "active" : ""}`}
          onClick={() => setTab("calendar")}
        >
          Lịch tuần
        </button>
      </div>

      {error && <div className="tv3-alert tv3-alert-error">{error}</div>}
      {success && <div className="tv3-alert tv3-alert-success">{success}</div>}

      {tab === "list" ? (
        <DataTable
          columns={columns}
          rows={table.rows}
          loading={loading}
          pagination={table.pagination}
          onPageChange={table.onPageChange}
          search={table.search}
          emptyText="Không có suất chiếu nào."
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
            </>
          }
        />
      ) : (
        <WeekCalendar cinemas={cinemas} refreshKey={refreshKey} onEdit={openEdit} onCreate={openCreate} />
      )}

      {bulkOpen && (
        <BulkShowtimeModal
          movies={movies}
          cinemas={cinemas}
          defaultCinemaId={filters.cinemaId}
          onClose={() => setBulkOpen(false)}
          onDone={handleBulkDone}
        />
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
                      {r.name} ({r.roomType}, {r.totalSeats} chỗ)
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
                <label>Giá ghế thường (đ)</label>
                <input
                  type="number"
                  min="1000"
                  step="1000"
                  value={form.price}
                  onChange={(e) => setField("price", e.target.value)}
                  placeholder={editing ? "" : "Để trống = theo bảng giá"}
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
                  placeholder="Để trống = tự tính"
                />
              </div>

              <div className="tv3-field">
                <label>Giá ghế đôi (đ)</label>
                <input
                  type="number"
                  min="1000"
                  step="1000"
                  value={form.couplePrice}
                  onChange={(e) => setField("couplePrice", e.target.value)}
                  placeholder="Để trống = tự tính"
                />
              </div>

              {activeQuote && (
                <div className="tv3-field full">
                  <div className="tv3-quote">
                    Theo bảng giá{activeQuote.rule ? ` "${activeQuote.rule.name}"` : " mặc định"}: thường{" "}
                    {formatPrice(activeQuote.standard)} • VIP {formatPrice(activeQuote.vip)} • đôi{" "}
                    {formatPrice(activeQuote.couple)}
                  </div>
                </div>
              )}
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
