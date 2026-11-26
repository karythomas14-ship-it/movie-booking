import { useState } from "react";
import "../styles/tv2.css";

/**
 * - Chỉ xem:  <StarRating value={4.3} />            (hỗ trợ số lẻ)
 * - Chọn sao: <StarRating value={rating} onChange={setRating} />
 */
export default function StarRating({ value = 0, onChange, size = 18 }) {
  const [hover, setHover] = useState(0);

  if (!onChange) {
    return (
      <span className="tv2-stars" style={{ fontSize: size }} role="img" aria-label={`${value} trên 5 sao`}>
        <span className="tv2-stars__base" aria-hidden="true">★★★★★</span>
        <span
          className="tv2-stars__fill"
          style={{ width: `${Math.max(0, Math.min(5, Number(value) || 0)) * 20}%` }}
          aria-hidden="true"
        >★★★★★</span>
      </span>
    );
  }

  const shown = hover || value;
  return (
    <div className="tv2-star-input" role="radiogroup" aria-label="Chọn số sao" onMouseLeave={() => setHover(0)}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n - 0.5 || value === n}
          aria-label={`${n - 0.5} hoặc ${n} sao`}
          className="tv2-star-btn"
          data-on={shown >= n}
          style={{ fontSize: size + 8 }}
          onMouseMove={(event) => {
            const rect = event.currentTarget.getBoundingClientRect();
            const half = event.clientX - rect.left < rect.width / 2 ? 0.5 : 1;
            setHover(n - 1 + half);
          }}
          onClick={(event) => {
            const rect = event.currentTarget.getBoundingClientRect();
            const half = event.clientX - rect.left < rect.width / 2 ? 0.5 : 1;
            onChange(n - 1 + half);
          }}
          onKeyDown={(event) => {
            if (event.key === "ArrowLeft" || event.key === "ArrowDown") {
              event.preventDefault();
              onChange(Math.max(0.5, (value || 0) - 0.5));
            } else if (event.key === "ArrowRight" || event.key === "ArrowUp") {
              event.preventDefault();
              onChange(Math.min(5, (value || 0) + 0.5));
            }
          }}
        >
          <span className="tv2-star-btn__base" aria-hidden="true">★</span>
          <span
            className="tv2-star-btn__fill"
            aria-hidden="true"
            style={{ width: `${shown >= n ? 100 : shown === n - 0.5 ? 50 : 0}%` }}
          >★</span>
        </button>
      ))}
    </div>
  );
}
