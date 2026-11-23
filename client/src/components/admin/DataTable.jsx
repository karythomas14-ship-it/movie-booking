import { useEffect, useState } from "react";
import "./DataTable.css";

/**
 * [NHÓM TRƯỞNG] Bảng dữ liệu dùng chung cho MỌI trang admin.
 * Có sẵn: ô tìm kiếm (tự chờ 350ms), chỗ đặt bộ lọc, phân trang, trạng thái đang tải / rỗng / lỗi.
 * Bảng KHÔNG tự gọi API: trang của bạn giữ state, gọi API, rồi truyền dữ liệu vào.
 *
 * Props:
 *  - columns   : [{ key, header, render?(row), width?, align? }]
 *                  render không có -> hiện row[key]
 *  - rows      : mảng dữ liệu của trang hiện tại
 *  - rowKey    : tên trường làm khóa (mặc định "_id")
 *  - loading   : true khi đang tải
 *  - error     : chuỗi lỗi (nếu có) -> hiện thay cho bảng
 *  - pagination: { page, limit, total, totalPages } (đúng dạng API trả về)
 *  - onPageChange(page)
 *  - search    : { placeholder?, onSearch(text) }  -> bỏ prop này nếu không cần tìm kiếm
 *  - filters   : nội dung React đặt cạnh ô tìm kiếm (vd các thẻ <select> lọc)
 *  - actions   : nội dung React đặt bên phải thanh công cụ (vd nút "+ Thêm mới")
 *  - emptyText : câu hiển thị khi không có dữ liệu
 *
 * Ví dụ: xem docs/LEADER-GUIDE.md, mục "Bảng dữ liệu dùng chung".
 */
function DataTable({
  columns,
  rows = [],
  rowKey = "_id",
  loading = false,
  error = "",
  pagination,
  onPageChange,
  search,
  filters,
  actions,
  emptyText = "Không có dữ liệu",
}) {
  const [searchText, setSearchText] = useState("");
  const onSearch = search?.onSearch;

  // Chờ người dùng ngừng gõ 350ms rồi mới báo cho trang cha
  useEffect(() => {
    if (!onSearch) return undefined;
    const timer = setTimeout(() => onSearch(searchText.trim()), 350);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchText]);

  const page = pagination?.page || 1;
  const totalPages = pagination?.totalPages || 1;
  const hasToolbar = search || filters || actions;

  return (
    <div className="dt-wrap">
      {hasToolbar && (
        <div className="dt-toolbar">
          {search && (
            <input
              className="dt-search"
              type="search"
              value={searchText}
              placeholder={search.placeholder || "Tìm kiếm..."}
              onChange={(e) => setSearchText(e.target.value)}
            />
          )}
          {filters && <div className="dt-filters">{filters}</div>}
          {actions && <div className="dt-actions">{actions}</div>}
        </div>
      )}

      {error ? (
        <div className="dt-state dt-error">{error}</div>
      ) : (
        <div className={`dt-scroll ${loading ? "dt-loading" : ""}`}>
          <table className="dt-table">
            <thead>
              <tr>
                {columns.map((col) => (
                  <th key={col.key} style={{ width: col.width, textAlign: col.align }}>
                    {col.header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row[rowKey]}>
                  {columns.map((col) => (
                    <td key={col.key} style={{ textAlign: col.align }}>
                      {col.render ? col.render(row) : row[col.key]}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          {!loading && rows.length === 0 && <div className="dt-state">{emptyText}</div>}
          {loading && rows.length === 0 && <div className="dt-state">Đang tải...</div>}
        </div>
      )}

      {pagination && !error && (
        <div className="dt-pagination">
          <span className="dt-total">Tổng: {pagination.total ?? rows.length}</span>
          <div className="dt-pager">
            <button type="button" disabled={page <= 1} onClick={() => onPageChange?.(page - 1)}>
              ‹ Trước
            </button>
            <span>
              Trang {page} / {totalPages}
            </span>
            <button type="button" disabled={page >= totalPages} onClick={() => onPageChange?.(page + 1)}>
              Sau ›
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default DataTable;
