// =====================================================
// TV3 - Quản lý bảng giá vé theo giờ / ngày / loại phòng / loại ghế (admin)
// Khi tạo suất chiếu mà không nhập giá, server chọn dòng bảng giá khớp nhất:
// priority cao nhất thắng; cùng priority thì dòng cụ thể hơn (có rạp > có loại phòng > có thứ) thắng.
// =====================================================
import React, { useCallback, useEffect, useState } from "react";

import DataTable from "../../components/admin/DataTable";
import {
  createPriceRule,
  deletePriceRule,
  fetchCinemaOptions,
  getErrorMessage,
  getPriceRules,
  updatePriceRule,
} from "../../services/showtimeService";
import { WEEKDAY_SHORT, formatPrice } from "./showtimeUtils";
import "../../styles/tv3.css";

const ROOM_TYPES = ["2D", "3D", "IMAX", "4DX"];
const ALL_DAYS = [1, 2, 3, 4, 5, 6, 0];
const PAGE_SIZE = 10;

const EMPTY_FORM = {
  name: "",
  cinemaId: "",
  roomType: "",
  daysOfWeek: [], // rỗng = mọi ngày
  timeFrom: "00:00",
  timeTo: "24:00",
  standardPrice: "",
  vipPrice: "",
  couplePrice: "",
  priority: 0,
  status: "active",
};

const describeDays = (days) =>
  !days?.length || days.length === 7 ? "Mọi ngày" : ALL_DAYS.filter((d) => days.includes(d)).map((d) => WEEKDAY_SHORT[d]).join(", ");

function PricingManagement() {
  const [rules, setRules] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [cinemas, setCinemas] = useState([]);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState({ cinemaId: "", status: "all" });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const loadRules = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await getPriceRules({ page, limit: PAGE_SIZE, q: search, ...filters });
      setRules(data.items);
      setPagination(data.pagination);
    } catch (err) {
      setError(getErrorMessage(err, "Không tải được bảng giá"));
    } finally {
      setLoading(false);
    }
  }, [page, search, filters]);

  useEffect(() => {
    fetchCinemaOptions().then(setCinemas).catch(() => setCinemas([]));
  }, []);

  useEffect(() => {
    loadRules();
  }, [loadRules]);

  const setField = (key, value) => setForm((f) => ({ ...f, [key]: value }));
  const toggleDay = (d) =>
    setForm((f) => ({
      ...f,
      daysOfWeek: f.daysOfWeek.includes(d) ? f.daysOfWeek.filter((x) => x !== d) : [...f.daysOfWeek, d],
    }));

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFormError("");
    setModalOpen(true);
  };

  const openEdit = (rule) => {
    setEditingId(rule._id);
    setForm({
      name: rule.name,
      cinemaId: rule.cinemaId || "",
      roomType: rule.roomType || "",
      daysOfWeek: rule.daysOfWeek || [],
      timeFrom: rule.timeFrom,
      timeTo: rule.timeTo,
      standardPrice: rule.standardPrice,
      vipPrice: rule.vipPrice || "",
      couplePrice: rule.couplePrice || "",
      priority: rule.priority,
      status: rule.status,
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

    if (!form.name.trim()) return setFormError("Vui lòng nhập tên bảng giá");
    if (!(Number(form.standardPrice) >= 1000)) return setFormError("Giá ghế thường phải từ 1.000đ");

    const payload = {
      name: form.name.trim(),
      cinemaId: form.cinemaId || null,
      roomType: form.roomType,
      daysOfWeek: form.daysOfWeek,
      timeFrom: form.timeFrom,
      timeTo: form.timeTo,
      standardPrice: Number(form.standardPrice),
      vipPrice: Number(form.vipPrice) || 0,
      couplePrice: Number(form.couplePrice) || 0,
      priority: Number(form.priority) || 0,
      status: form.status,
    };

    setSaving(true);
    try {
      if (editingId) await updatePriceRule(editingId, payload);
      else await createPriceRule(payload);
      setModalOpen(false);
      setSuccess(editingId ? "Đã cập nhật bảng giá" : "Đã thêm bảng giá");
      await loadRules();
    } catch (err) {
      setFormError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (rule) => {
    if (!window.confirm(`Xóa bảng giá "${rule.name}"? Các suất chiếu đã tạo không bị ảnh hưởng.`)) return;
    setError("");
    setSuccess("");
    try {
      await deletePriceRule(rule._id);
      setSuccess("Đã xóa bảng giá");
      await loadRules();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const columns = [
    { key: "name", header: "Tên" },
    { key: "scope", header: "Phạm vi", render: (r) => `${r.cinema?.name || "Mọi rạp"} • ${r.roomType || "Mọi loại phòng"}` },
    { key: "days", header: "Ngày", render: (r) => describeDays(r.daysOfWeek) },
    { key: "time", header: "Giờ chiếu", render: (r) => `${r.timeFrom} – ${r.timeTo}` },
    { key: "standardPrice", header: "Thường", render: (r) => formatPrice(r.standardPrice) },
    { key: "vipPrice", header: "VIP", render: (r) => (r.vipPrice ? formatPrice(r.vipPrice) : "Tự tính") },
    { key: "couplePrice", header: "Đôi", render: (r) => (r.couplePrice ? formatPrice(r.couplePrice) : "Tự tính") },
    { key: "priority", header: "Ưu tiên" },
    {
      key: "status",
      header: "Trạng thái",
      render: (r) => (
        <span className={`tv3-badge tv3-badge-${r.status}`}>{r.status === "active" ? "Áp dụng" : "Tắt"}</span>
      ),
    },
    {
      key: "actions",
      header: "Thao tác",
      render: (r) => (
        <div className="tv3-actions">
          <button type="button" className="btn btn-outline tv3-btn-sm" onClick={() => openEdit(r)}>
            Sửa
          </button>
          <button type="button" className="tv3-btn-danger tv3-btn-sm" onClick={() => handleDelete(r)}>
            Xóa
          </button>
        </div>
      ),
    },
  ];

  return (
    <div>
      <div className="tv3-admin-head">
        <h1>Bảng giá vé</h1>
      </div>

      <div className="tv3-alert">
        Khi tạo suất chiếu mà không nhập giá, hệ thống chọn dòng bảng giá khớp (rạp, loại phòng, thứ, giờ bắt đầu).
        Dòng có <strong>độ ưu tiên cao hơn</strong> sẽ thắng; ghế VIP / ghế đôi để trống thì tự tính từ giá thường.
      </div>

      {error && <div className="tv3-alert tv3-alert-error">{error}</div>}
      {success && <div className="tv3-alert tv3-alert-success">{success}</div>}

      <DataTable
        columns={columns}
        rows={rules}
        loading={loading}
        pagination={pagination}
        onPageChange={setPage}
        search={{
          placeholder: "Tìm theo tên bảng giá...",
          onSearch: (text) => {
            setSearch(text);
            setPage(1);
          },
        }}
        emptyText="Chưa có bảng giá nào. Suất chiếu sẽ dùng giá mặc định 80.000đ."
        filters={
          <>
            <select
              value={filters.cinemaId}
              onChange={(e) => {
                setFilters((f) => ({ ...f, cinemaId: e.target.value }));
                setPage(1);
              }}
            >
              <option value="">Tất cả rạp</option>
              {cinemas.map((c) => (
                <option key={c._id} value={c._id}>{c.name}</option>
              ))}
            </select>
            <select
              value={filters.status}
              onChange={(e) => {
                setFilters((f) => ({ ...f, status: e.target.value }));
                setPage(1);
              }}
            >
              <option value="all">Mọi trạng thái</option>
              <option value="active">Đang áp dụng</option>
              <option value="inactive">Đã tắt</option>
            </select>
          </>
        }
        actions={
          <button type="button" className="btn btn-primary" onClick={openCreate}>
            + Thêm bảng giá
          </button>
        }
      />

      {modalOpen && (
        <div className="tv3-modal-backdrop" onClick={closeModal}>
          <form className="tv3-modal" onClick={(e) => e.stopPropagation()} onSubmit={handleSubmit}>
            <h2>{editingId ? "Sửa bảng giá" : "Thêm bảng giá"}</h2>
            {formError && <div className="tv3-alert tv3-alert-error">{formError}</div>}

            <div className="tv3-form-grid">
              <div className="tv3-field full">
                <label>Tên</label>
                <input
                  value={form.name}
                  onChange={(e) => setField("name", e.target.value)}
                  placeholder="Ví dụ: Cuối tuần - suất tối"
                />
              </div>

              <div className="tv3-field">
                <label>Rạp</label>
                <select value={form.cinemaId} onChange={(e) => setField("cinemaId", e.target.value)}>
                  <option value="">Mọi rạp</option>
                  {cinemas.map((c) => (
                    <option key={c._id} value={c._id}>{c.name}</option>
                  ))}
                </select>
              </div>

              <div className="tv3-field">
                <label>Loại phòng</label>
                <select value={form.roomType} onChange={(e) => setField("roomType", e.target.value)}>
                  <option value="">Mọi loại phòng</option>
                  {ROOM_TYPES.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>

              <div className="tv3-field full">
                <label>Áp dụng vào các thứ (không chọn = mọi ngày)</label>
                <div className="tv3-chips">
                  {ALL_DAYS.map((d) => (
                    <button
                      key={d}
                      type="button"
                      className={`tv3-chip-btn ${form.daysOfWeek.includes(d) ? "active" : ""}`}
                      onClick={() => toggleDay(d)}
                    >
                      {WEEKDAY_SHORT[d]}
                    </button>
                  ))}
                </div>
              </div>

              <div className="tv3-field">
                <label>Giờ bắt đầu suất từ</label>
                <input type="time" value={form.timeFrom} onChange={(e) => setField("timeFrom", e.target.value)} />
              </div>
              <div className="tv3-field">
                <label>đến (không tính)</label>
                <input
                  type="time"
                  value={form.timeTo === "24:00" ? "23:59" : form.timeTo}
                  onChange={(e) => setField("timeTo", e.target.value)}
                />
                <small>
                  <button
                    type="button"
                    className="tv3-chip-btn"
                    onClick={() => setField("timeTo", "24:00")}
                  >
                    Đến hết ngày (24:00){form.timeTo === "24:00" ? " ✓" : ""}
                  </button>
                </small>
              </div>

              <div className="tv3-field">
                <label>Giá ghế thường (đ)</label>
                <input
                  type="number"
                  min="1000"
                  step="1000"
                  value={form.standardPrice}
                  onChange={(e) => setField("standardPrice", e.target.value)}
                />
              </div>
              <div className="tv3-field">
                <label>Giá ghế VIP (đ)</label>
                <input
                  type="number"
                  min="0"
                  step="1000"
                  value={form.vipPrice}
                  onChange={(e) => setField("vipPrice", e.target.value)}
                  placeholder="Để trống = thường x 1.25"
                />
              </div>
              <div className="tv3-field">
                <label>Giá ghế đôi (đ)</label>
                <input
                  type="number"
                  min="0"
                  step="1000"
                  value={form.couplePrice}
                  onChange={(e) => setField("couplePrice", e.target.value)}
                  placeholder="Để trống = thường x 2.2"
                />
              </div>
              <div className="tv3-field">
                <label>Độ ưu tiên</label>
                <input type="number" value={form.priority} onChange={(e) => setField("priority", e.target.value)} />
                <small>Số lớn hơn thắng khi nhiều dòng cùng khớp.</small>
              </div>

              <div className="tv3-field">
                <label>Trạng thái</label>
                <select value={form.status} onChange={(e) => setField("status", e.target.value)}>
                  <option value="active">Đang áp dụng</option>
                  <option value="inactive">Tắt</option>
                </select>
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

export default PricingManagement;
