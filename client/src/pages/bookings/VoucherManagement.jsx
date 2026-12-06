// TV4
// Admin quản lý voucher
import { useCallback, useEffect, useState } from "react";

import DataTable from "../../components/admin/DataTable";
import { getErrorMessage } from "../../services/bookingService";
import {
  createVoucher,
  deleteVoucher,
  getManagedVouchers,
  updateVoucher,
} from "../../services/voucherService";
import Notice from "./Notice";
import { describeVoucherBenefit, formatDateTime, toDateInputValue } from "./bookingUtils";
import "../../styles/tv4.css";

const PAGE_SIZE = 10;

const EMPTY_FORM = {
  code: "",
  description: "",
  discountType: "percent",
  discountValue: "",
  maxDiscount: 0,
  minOrderAmount: 0,
  startsAt: "",
  expiresAt: "",
  usageLimit: 0,
  perUserLimit: 1,
  isActive: true,
};

const toInputDate = (value) => (value ? toDateInputValue(new Date(value)) : "");

const toEndOfDayIso = (value) => (value ? new Date(`${value}T23:59:59`).toISOString() : null);

const toStartOfDayIso = (value) => (value ? new Date(`${value}T00:00:00`).toISOString() : null);

const voucherState = (voucher) => {
  if (!voucher.isActive) return { label: "Đã tắt", className: "tv4-badge-cancelled" };
  if (voucher.expiresAt && new Date(voucher.expiresAt).getTime() <= Date.now()) {
    return { label: "Hết hạn", className: "tv4-badge-expired" };
  }
  if (voucher.usageLimit > 0 && voucher.usedCount >= voucher.usageLimit) {
    return { label: "Hết lượt", className: "tv4-badge-expired" };
  }
  return { label: "Đang áp dụng", className: "tv4-badge-confirmed" };
};

function VoucherManagement() {
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: PAGE_SIZE, total: 0, totalPages: 1 });
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState(null);
  const [form, setForm] = useState(null);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getManagedVouchers({ search, status, page, limit: PAGE_SIZE });
      setRows(data.items);
      setPagination(data.pagination);
      setError("");
    } catch (err) {
      setError(getErrorMessage(err, "Không tải được danh sách mã giảm giá"));
    } finally {
      setLoading(false);
    }
  }, [search, status, page]);

  useEffect(() => {
    load();
  }, [load, reloadKey]);

  const openCreate = () => {
    setEditing(null);
    setForm({ ...EMPTY_FORM });
    setFormError("");
  };

  const openEdit = (voucher) => {
    setEditing(voucher);
    setForm({
      code: voucher.code,
      description: voucher.description || "",
      discountType: voucher.discountType,
      discountValue: voucher.discountValue,
      maxDiscount: voucher.maxDiscount || 0,
      minOrderAmount: voucher.minOrderAmount || 0,
      startsAt: toInputDate(voucher.startsAt),
      expiresAt: toInputDate(voucher.expiresAt),
      usageLimit: voucher.usageLimit || 0,
      perUserLimit: voucher.perUserLimit ?? 1,
      isActive: voucher.isActive,
    });
    setFormError("");
  };

  const setField = (field) => (event) => {
    const value = event.target.type === "checkbox" ? event.target.checked : event.target.value;
    setForm((current) => ({ ...current, [field]: value }));
  };

  const handleSave = async (event) => {
    event.preventDefault();
    if (!form.code.trim()) return setFormError("Vui lòng nhập mã giảm giá");
    if (!form.discountValue || Number(form.discountValue) <= 0) {
      return setFormError("Giá trị giảm phải lớn hơn 0");
    }
    if (form.discountType === "percent" && Number(form.discountValue) > 100) {
      return setFormError("Giảm theo phần trăm không được vượt quá 100%");
    }
    if (form.startsAt && form.expiresAt && form.expiresAt < form.startsAt) {
      return setFormError("Hạn dùng phải sau ngày bắt đầu");
    }

    setSaving(true);
    setFormError("");
    try {
      const payload = {
        ...form,
        code: form.code.trim().toUpperCase(),
        discountValue: Number(form.discountValue),
        maxDiscount: Number(form.maxDiscount) || 0,
        minOrderAmount: Number(form.minOrderAmount) || 0,
        usageLimit: Number(form.usageLimit) || 0,
        perUserLimit: Number(form.perUserLimit) || 0,
        startsAt: toStartOfDayIso(form.startsAt),
        expiresAt: toEndOfDayIso(form.expiresAt),
      };
      const res = editing ? await updateVoucher(editing._id, payload) : await createVoucher(payload);
      setNotice({ type: "success", text: res.message });
      setForm(null);
      setReloadKey((key) => key + 1);
    } catch (err) {
      setFormError(getErrorMessage(err, "Không lưu được mã giảm giá"));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (voucher) => {
    if (!window.confirm(`Xóa mã giảm giá ${voucher.code}?`)) return;
    setNotice(null);
    try {
      const res = await deleteVoucher(voucher._id);
      setNotice({ type: "success", text: res.message });
      setReloadKey((key) => key + 1);
    } catch (err) {
      setNotice({ type: "error", text: getErrorMessage(err, "Không xóa được mã giảm giá") });
    }
  };

  const handleToggle = async (voucher) => {
    setNotice(null);
    try {
      await updateVoucher(voucher._id, { isActive: !voucher.isActive });
      setNotice({ type: "success", text: voucher.isActive ? `Đã tắt mã ${voucher.code}` : `Đã bật mã ${voucher.code}` });
      setReloadKey((key) => key + 1);
    } catch (err) {
      setNotice({ type: "error", text: getErrorMessage(err, "Không cập nhật được mã giảm giá") });
    }
  };

  const columns = [
    {
      key: "code",
      header: "Mã",
      render: (v) => (
        <>
          <strong>{v.code}</strong>
          {v.description && <div className="tv4-muted">{v.description}</div>}
        </>
      ),
    },
    { key: "benefit", header: "Ưu đãi", render: (v) => describeVoucherBenefit(v) },
    {
      key: "time",
      header: "Hiệu lực",
      render: (v) => (
        <>
          <div>{v.startsAt ? formatDateTime(v.startsAt) : "Ngay lập tức"}</div>
          <div className="tv4-muted">{v.expiresAt ? `đến ${formatDateTime(v.expiresAt)}` : "Không giới hạn"}</div>
        </>
      ),
    },
    {
      key: "usage",
      header: "Đã dùng",
      render: (v) => (v.usageLimit > 0 ? `${v.usedCount} / ${v.usageLimit}` : `${v.usedCount} / ∞`),
    },
    {
      key: "state",
      header: "Trạng thái",
      render: (v) => {
        const state = voucherState(v);
        return <span className={`tv4-badge ${state.className}`}>{state.label}</span>;
      },
    },
    {
      key: "actions",
      header: "",
      align: "right",
      render: (v) => (
        <div className="tv4-row-actions">
          <button type="button" className="btn btn-outline" onClick={() => openEdit(v)}>Sửa</button>
          <button type="button" className="btn btn-outline" onClick={() => handleToggle(v)}>
            {v.isActive ? "Tắt" : "Bật"}
          </button>
          <button type="button" className="btn btn-outline" onClick={() => handleDelete(v)}>Xóa</button>
        </div>
      ),
    },
  ];

  return (
    <div className="page-container">
      <h1 className="page-title">Quản lý mã giảm giá</h1>

      {notice && <Notice type={notice.type} onClose={() => setNotice(null)}>{notice.text}</Notice>}

      <DataTable
        columns={columns}
        rows={rows}
        loading={loading}
        error={error}
        pagination={pagination}
        onPageChange={setPage}
        emptyText="Chưa có mã giảm giá nào"
        search={{
          placeholder: "Tìm theo mã hoặc mô tả...",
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
            <option value="active">Đang áp dụng</option>
            <option value="inactive">Đã tắt</option>
            <option value="expired">Hết hạn</option>
          </select>
        }
        actions={
          <button type="button" className="btn btn-primary" onClick={openCreate}>
            + Thêm mã
          </button>
        }
      />

      {form && (
        <div className="tv4-modal-backdrop" onClick={() => !saving && setForm(null)}>
          <form className="tv4-modal" onClick={(event) => event.stopPropagation()} onSubmit={handleSave}>
            <h2 className="tv4-card-title">{editing ? `Sửa mã ${editing.code}` : "Thêm mã giảm giá"}</h2>
            {formError && <Notice type="error">{formError}</Notice>}

            <div className="tv4-field-grid">
              <label className="tv4-field">
                <span>Mã *</span>
                <input
                  className="tv4-input"
                  value={form.code}
                  maxLength={30}
                  onChange={(e) => setForm((c) => ({ ...c, code: e.target.value.toUpperCase() }))}
                  disabled={Boolean(editing && editing.usedCount > 0)}
                />
              </label>
              <label className="tv4-field">
                <span>Loại giảm giá</span>
                <select className="tv4-input" value={form.discountType} onChange={setField("discountType")}>
                  <option value="percent">Phần trăm (%)</option>
                  <option value="fixed">Số tiền cố định (VNĐ)</option>
                </select>
              </label>
              <label className="tv4-field">
                <span>Giá trị giảm *</span>
                <input className="tv4-input" type="number" min="1" value={form.discountValue} onChange={setField("discountValue")} />
              </label>
            </div>
            <label className="tv4-field">
              <span>Mô tả</span>
              <input className="tv4-input" value={form.description} onChange={setField("description")} maxLength={300} />
            </label>
            <div className="tv4-field-grid">
              <label className="tv4-field">
                <span>Giảm tối đa (VNĐ, chỉ với %)</span>
                <input className="tv4-input" type="number" min="0" value={form.maxDiscount} onChange={setField("maxDiscount")} disabled={form.discountType !== "percent"} />
              </label>
              <label className="tv4-field">
                <span>Đơn tối thiểu (VNĐ)</span>
                <input className="tv4-input" type="number" min="0" value={form.minOrderAmount} onChange={setField("minOrderAmount")} />
              </label>
              <label className="tv4-field">
                <span>Tổng lượt dùng (0 = không giới hạn)</span>
                <input className="tv4-input" type="number" min="0" value={form.usageLimit} onChange={setField("usageLimit")} />
              </label>
              <label className="tv4-field">
                <span>Lượt dùng mỗi khách (0 = không giới hạn)</span>
                <input className="tv4-input" type="number" min="0" value={form.perUserLimit} onChange={setField("perUserLimit")} />
              </label>
              <label className="tv4-field">
                <span>Bắt đầu</span>
                <input className="tv4-input" type="date" value={form.startsAt} onChange={setField("startsAt")} />
              </label>
              <label className="tv4-field">
                <span>Hết hạn</span>
                <input className="tv4-input" type="date" value={form.expiresAt} onChange={setField("expiresAt")} />
              </label>
            </div>
            <label className="tv4-check">
              <input type="checkbox" checked={form.isActive} onChange={setField("isActive")} />
              Đang bật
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

export default VoucherManagement;
