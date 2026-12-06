// TV4
// Admin quản lý combo
import { useCallback, useEffect, useState } from "react";

import DataTable from "../../components/admin/DataTable";
import { getErrorMessage } from "../../services/bookingService";
import {
  createCombo,
  deleteCombo,
  getManagedCombos,
  updateCombo,
} from "../../services/comboService";
import Notice from "./Notice";
import { COMBO_CATEGORY_LABEL, formatPrice } from "./bookingUtils";
import "../../styles/tv4.css";

const PAGE_SIZE = 10;

const EMPTY_FORM = {
  name: "",
  description: "",
  price: "",
  category: "combo",
  imageUrl: "",
  sortOrder: 0,
  isActive: true,
};

function ComboManagement() {
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: PAGE_SIZE, total: 0, totalPages: 1 });
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState(null);
  const [form, setForm] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getManagedCombos({ search, status, page, limit: PAGE_SIZE });
      setRows(data.items);
      setPagination(data.pagination);
      setError("");
    } catch (err) {
      setError(getErrorMessage(err, "Không tải được danh sách combo"));
    } finally {
      setLoading(false);
    }
  }, [search, status, page]);

  useEffect(() => {
    load();
  }, [load, reloadKey]);

  const openCreate = () => {
    setEditingId(null);
    setForm({ ...EMPTY_FORM });
    setFormError("");
  };

  const openEdit = (combo) => {
    setEditingId(combo._id);
    setForm({
      name: combo.name,
      description: combo.description || "",
      price: combo.price,
      category: combo.category,
      imageUrl: combo.imageUrl || "",
      sortOrder: combo.sortOrder || 0,
      isActive: combo.isActive,
    });
    setFormError("");
  };

  const setField = (field) => (event) => {
    const value = event.target.type === "checkbox" ? event.target.checked : event.target.value;
    setForm((current) => ({ ...current, [field]: value }));
  };

  const handleSave = async (event) => {
    event.preventDefault();
    if (!form.name.trim()) return setFormError("Vui lòng nhập tên combo");
    if (form.price === "" || Number(form.price) < 0) return setFormError("Giá combo không hợp lệ");

    setSaving(true);
    setFormError("");
    try {
      const payload = { ...form, name: form.name.trim(), price: Number(form.price), sortOrder: Number(form.sortOrder) || 0 };
      const res = editingId ? await updateCombo(editingId, payload) : await createCombo(payload);
      setNotice({ type: "success", text: res.message });
      setForm(null);
      setReloadKey((key) => key + 1);
    } catch (err) {
      setFormError(getErrorMessage(err, "Không lưu được combo"));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (combo) => {
    if (!window.confirm(`Xóa combo "${combo.name}"? Các đơn cũ vẫn giữ nguyên thông tin.`)) return;
    setNotice(null);
    try {
      const res = await deleteCombo(combo._id);
      setNotice({ type: "success", text: res.message });
      setReloadKey((key) => key + 1);
    } catch (err) {
      setNotice({ type: "error", text: getErrorMessage(err, "Không xóa được combo") });
    }
  };

  const handleToggle = async (combo) => {
    setNotice(null);
    try {
      await updateCombo(combo._id, { isActive: !combo.isActive });
      setNotice({ type: "success", text: combo.isActive ? "Đã ngừng bán combo" : "Đã mở bán lại combo" });
      setReloadKey((key) => key + 1);
    } catch (err) {
      setNotice({ type: "error", text: getErrorMessage(err, "Không cập nhật được combo") });
    }
  };

  const columns = [
    {
      key: "name",
      header: "Combo",
      render: (c) => (
        <div className="tv4-cell-with-image">
          {c.imageUrl && <img src={c.imageUrl} alt={c.name} className="tv4-thumb" />}
          <div>
            <strong>{c.name}</strong>
            {c.description && <div className="tv4-muted">{c.description}</div>}
          </div>
        </div>
      ),
    },
    { key: "category", header: "Loại", render: (c) => COMBO_CATEGORY_LABEL[c.category] || c.category },
    { key: "price", header: "Giá", render: (c) => formatPrice(c.price) },
    { key: "sortOrder", header: "Thứ tự" },
    {
      key: "isActive",
      header: "Trạng thái",
      render: (c) => (
        <span className={`tv4-badge ${c.isActive ? "tv4-badge-confirmed" : "tv4-badge-cancelled"}`}>
          {c.isActive ? "Đang bán" : "Ngừng bán"}
        </span>
      ),
    },
    {
      key: "actions",
      header: "",
      align: "right",
      render: (c) => (
        <div className="tv4-row-actions">
          <button type="button" className="btn btn-outline" onClick={() => openEdit(c)}>Sửa</button>
          <button type="button" className="btn btn-outline" onClick={() => handleToggle(c)}>
            {c.isActive ? "Ngừng bán" : "Mở bán"}
          </button>
          <button type="button" className="btn btn-outline" onClick={() => handleDelete(c)}>Xóa</button>
        </div>
      ),
    },
  ];

  return (
    <div className="page-container">
      <h1 className="page-title">Quản lý combo bắp nước</h1>

      {notice && <Notice type={notice.type} onClose={() => setNotice(null)}>{notice.text}</Notice>}

      <DataTable
        columns={columns}
        rows={rows}
        loading={loading}
        error={error}
        pagination={pagination}
        onPageChange={setPage}
        emptyText="Chưa có combo nào"
        search={{
          placeholder: "Tìm theo tên combo...",
          onSearch: (text) => {
            setSearch(text);
            setPage(1);
          },
        }}
        filters={
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
          >
            <option value="">Tất cả trạng thái</option>
            <option value="active">Đang bán</option>
            <option value="inactive">Ngừng bán</option>
          </select>
        }
        actions={
          <button type="button" className="btn btn-primary" onClick={openCreate}>
            + Thêm combo
          </button>
        }
      />

      {form && (
        <div className="tv4-modal-backdrop" onClick={() => !saving && setForm(null)}>
          <form className="tv4-modal" onClick={(event) => event.stopPropagation()} onSubmit={handleSave}>
            <h2 className="tv4-card-title">{editingId ? "Sửa combo" : "Thêm combo"}</h2>
            {formError && <Notice type="error">{formError}</Notice>}

            <label className="tv4-field">
              <span>Tên combo *</span>
              <input className="tv4-input" value={form.name} onChange={setField("name")} maxLength={100} />
            </label>
            <label className="tv4-field">
              <span>Mô tả</span>
              <input className="tv4-input" value={form.description} onChange={setField("description")} maxLength={300} />
            </label>
            <div className="tv4-field-grid">
              <label className="tv4-field">
                <span>Giá (VNĐ) *</span>
                <input className="tv4-input" type="number" min="0" step="1000" value={form.price} onChange={setField("price")} />
              </label>
              <label className="tv4-field">
                <span>Loại</span>
                <select className="tv4-input" value={form.category} onChange={setField("category")}>
                  {Object.entries(COMBO_CATEGORY_LABEL).map(([value, label]) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </select>
              </label>
              <label className="tv4-field">
                <span>Thứ tự hiển thị</span>
                <input className="tv4-input" type="number" value={form.sortOrder} onChange={setField("sortOrder")} />
              </label>
            </div>
            <label className="tv4-field">
              <span>Link ảnh</span>
              <input className="tv4-input" value={form.imageUrl} onChange={setField("imageUrl")} placeholder="https://..." />
            </label>
            <label className="tv4-check">
              <input type="checkbox" checked={form.isActive} onChange={setField("isActive")} />
              Đang bán
            </label>

            <div className="tv4-actions">
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? "Đang lưu..." : "Lưu"}
              </button>
              <button type="button" className="btn btn-outline" onClick={() => setForm(null)} disabled={saving}>
                Hủy
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export default ComboManagement;
