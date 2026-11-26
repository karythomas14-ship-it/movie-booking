// =====================================================
// TV3 - Tìm kiếm + phân trang phía trình duyệt cho DataTable dùng chung
// (API phòng / suất chiếu trả cả danh sách, không phân trang phía server)
// getSearchText phải là hàm cố định (khai báo ngoài component).
// =====================================================
import { useCallback, useMemo, useState } from "react";

export default function useLocalTable(rows, { pageSize = 10, placeholder, getSearchText }) {
  const [searchText, setSearchText] = useState("");
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const q = searchText.toLowerCase();
    return q ? rows.filter((row) => getSearchText(row).toLowerCase().includes(q)) : rows;
  }, [rows, searchText, getSearchText]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);

  const onSearch = useCallback((text) => {
    setSearchText(text);
    setPage(1);
  }, []);

  return {
    rows: filtered.slice((safePage - 1) * pageSize, safePage * pageSize),
    pagination: { page: safePage, limit: pageSize, total: filtered.length, totalPages },
    onPageChange: setPage,
    search: { placeholder, onSearch },
  };
}
