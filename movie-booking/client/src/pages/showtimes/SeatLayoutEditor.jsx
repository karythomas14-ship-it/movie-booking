// =====================================================
// TV3 - Trình dựng sơ đồ ghế bằng cách bấm chọn (admin)
// Chọn công cụ (ghế thường / VIP / ghế đôi / xóa) rồi bấm hoặc rê chuột lên các ô.
// Bấm chữ cái đầu hàng để tô cả hàng. Ô trống = lối đi.
// Props: grid (xem seatLayoutUtils.js), onChange(updater) - updater là hàm (grid) => grid mới.
// =====================================================
import React, { useEffect, useRef, useState } from "react";
import {
  MAX_COLS,
  MAX_ROWS,
  PRESETS,
  countGrid,
  emptyGrid,
  fillRow,
  gridFromPattern,
  paintCell,
  resizeGrid,
  rowLabel,
} from "./seatLayoutUtils";

const TOOLS = [
  { key: "s", label: "Ghế thường", cls: "" },
  { key: "v", label: "Ghế VIP", cls: "vip" },
  { key: "c", label: "Ghế đôi", cls: "couple" },
  { key: "erase", label: "Lối đi / xóa", cls: "erase" },
];

function SeatLayoutEditor({ grid, onChange }) {
  const [tool, setTool] = useState("s");
  const painting = useRef(false);

  const rows = grid.length;
  const cols = grid[0]?.length || 0;

  // Ô nhập kích thước: chỉ áp dụng khi bấm nút (tránh mất ghế khi đang gõ dở)
  const [size, setSize] = useState({ rows: String(rows), cols: String(cols) });
  const [seen, setSeen] = useState({ rows, cols });
  if (seen.rows !== rows || seen.cols !== cols) {
    setSeen({ rows, cols });
    setSize({ rows: String(rows), cols: String(cols) });
  }

  useEffect(() => {
    const stop = () => {
      painting.current = false;
    };
    window.addEventListener("mouseup", stop);
    return () => window.removeEventListener("mouseup", stop);
  }, []);

  const applySize = () => {
    const r = Math.min(MAX_ROWS, Math.max(1, parseInt(size.rows, 10) || rows));
    const c = Math.min(MAX_COLS, Math.max(1, parseInt(size.cols, 10) || cols));
    onChange((g) => resizeGrid(g, r, c));
  };

  const paint = (r, c) => onChange((g) => paintCell(g, r, c, tool));

  const count = countGrid(grid);

  return (
    <div className="tv3-editor">
      <div className="tv3-editor-bar">
        <div className="tv3-field">
          <label>Số hàng</label>
          <input
            type="number"
            min="1"
            max={MAX_ROWS}
            value={size.rows}
            onChange={(e) => setSize((s) => ({ ...s, rows: e.target.value }))}
            onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), applySize())}
          />
        </div>
        <div className="tv3-field">
          <label>Số cột</label>
          <input
            type="number"
            min="1"
            max={MAX_COLS}
            value={size.cols}
            onChange={(e) => setSize((s) => ({ ...s, cols: e.target.value }))}
            onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), applySize())}
          />
        </div>
        <button type="button" className="btn btn-outline tv3-btn-sm" onClick={applySize}>
          Áp dụng kích thước
        </button>

        <div className="tv3-tools" style={{ marginLeft: "auto" }}>
          {PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              className="btn btn-outline tv3-btn-sm"
              onClick={() => onChange(() => gridFromPattern(preset.patterns))}
            >
              {preset.label}
            </button>
          ))}
          <button
            type="button"
            className="tv3-btn-danger tv3-btn-sm"
            onClick={() => onChange((g) => emptyGrid(g.length, g[0]?.length || 1))}
          >
            Xóa hết
          </button>
        </div>
      </div>

      <div className="tv3-tools">
        {TOOLS.map((t) => (
          <button
            key={t.key}
            type="button"
            className={`tv3-tool ${tool === t.key ? "active" : ""}`}
            onClick={() => setTool(t.key)}
          >
            <i className={t.cls} /> {t.label}
          </button>
        ))}
      </div>

      <div className="tv3-editor-stage">
        <div className="tv3-editor-screen" />
        <div className="tv3-editor-grid">
          {grid.map((cells, r) => {
            let number = 0;
            return (
              <div key={r} className="tv3-editor-row">
                <button
                  type="button"
                  className="tv3-editor-rowlabel"
                  title={`Tô cả hàng ${rowLabel(r)} bằng công cụ đang chọn`}
                  onClick={() => onChange((g) => fillRow(g, r, tool))}
                >
                  {rowLabel(r)}
                </button>
                <div className="tv3-editor-cells" style={{ gridTemplateColumns: `repeat(${cols}, 26px)` }}>
                  {cells.map((cell, c) => {
                    if (cell === "x") return null; // đuôi ghế đôi đã nằm trong ô "c"
                    if (cell) number += 1;
                    return (
                      <button
                        key={c}
                        type="button"
                        className={`tv3-cell ${cell}`}
                        style={{ gridColumn: `${c + 1} / span ${cell === "c" ? 2 : 1}` }}
                        onMouseDown={(e) => {
                          e.preventDefault();
                          painting.current = true;
                          paint(r, c);
                        }}
                        onMouseEnter={() => painting.current && paint(r, c)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            paint(r, c);
                          }
                        }}
                        aria-label={`Hàng ${rowLabel(r)} cột ${c + 1}`}
                      >
                        {cell ? number : ""}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <p className="tv3-editor-stats">
        Tổng <strong>{count.total}</strong> chỗ: {count.standard} thường • {count.vip} VIP • {count.couple} ghế đôi.
        &nbsp;Bấm hoặc rê chuột để vẽ; ô trống là lối đi. Mã ghế (A1, A2...) được đánh số tự động theo thứ tự cột.
      </p>
    </div>
  );
}

export default SeatLayoutEditor;
