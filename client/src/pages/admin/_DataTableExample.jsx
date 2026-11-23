// [NHÓM TRƯỞNG] Trang MẪU cách dùng <DataTable>. KHÔNG gắn vào route - chỉ để copy.
// Copy file này sang trang của bạn, đổi API + cột. Đổi tên file bỏ dấu "_" nếu muốn xem thử.
import { useEffect, useState } from "react";
import DataTable from "../../components/admin/DataTable";
import api from "../../services/api";

export default function ExamplePage() {
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    api
      .get("/movies", { params: { search, status, page, limit: 10 } }) // đổi thành API của bạn
      .then((res) => {
        if (cancelled) return;
        // API chuẩn: { success, message, data: { items, pagination } }
        setRows(res.data.data.items);
        setPagination(res.data.data.pagination);
        setError("");
      })
      .catch((err) => !cancelled && setError(err.response?.data?.message || "Không tải được dữ liệu"))
      .finally(() => !cancelled && setLoading(false));
    return () => { cancelled = true; };
  }, [search, status, page]);

  return (
    <DataTable
      columns={[
        { key: "title", header: "Tên phim" },
        { key: "status", header: "Trạng thái", render: (r) => <b>{r.status}</b> },
        { key: "actions", header: "", align: "right", render: (r) => <button>Sửa {r._id}</button> },
      ]}
      rows={rows}
      loading={loading}
      error={error}
      pagination={pagination}
      onPageChange={setPage}
      search={{ placeholder: "Tìm theo tên phim...", onSearch: (t) => { setSearch(t); setPage(1); } }}
      filters={
        <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
          <option value="">Tất cả trạng thái</option>
          <option value="showing">Đang chiếu</option>
        </select>
      }
      actions={<button>+ Thêm mới</button>}
    />
  );
}
