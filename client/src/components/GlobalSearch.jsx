import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { catalogService } from "../services/catalogService";
import "../styles/tv2.css";

const STATUS_LABEL = { now_showing: "Đang chiếu", upcoming: "Sắp chiếu", ended: "Ngừng chiếu" };

/**
 * Ô tìm kiếm chung trên thanh menu: gõ tên phim -> hiện kết quả -> bấm vào là sang trang phim.
 * Dùng trong Header.jsx thay cho form tìm kiếm cũ: <GlobalSearch />
 */
export default function GlobalSearch({ placeholder = "Tìm tên phim..." }) {
  const navigate = useNavigate();
  const boxRef = useRef(null);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [active, setActive] = useState(-1);
  const keyword = query.trim();

  // Gọi API sau 250ms ngừng gõ, hủy request cũ khi gõ tiếp
  useEffect(() => {
    if (!keyword) {
      setResults([]);
      setLoading(false);
      return undefined;
    }
    const controller = new AbortController();
    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        const res = await catalogService.searchMovies(keyword, { signal: controller.signal });
        setResults(Array.isArray(res?.data) ? res.data : []);
        setActive(-1);
        setLoading(false);
      } catch (err) {
        if (controller.signal.aborted) return;
        setResults([]);
        setLoading(false);
      }
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [keyword]);

  // Bấm ra ngoài thì đóng danh sách
  useEffect(() => {
    const onDown = (e) => {
      if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);

  const goToMovie = (movie) => {
    setOpen(false);
    setQuery("");
    navigate(`/movies/${movie._id}`);
  };

  const onSubmit = (e) => {
    e.preventDefault();
    if (active >= 0 && results[active]) return goToMovie(results[active]);
    if (!keyword) return undefined;
    setOpen(false);
    return navigate(`/movies?q=${encodeURIComponent(keyword)}`);
  };

  const onKeyDown = (e) => {
    if (e.key === "Escape") {
      setOpen(false);
    } else if (e.key === "ArrowDown" && results.length) {
      e.preventDefault();
      setOpen(true);
      setActive((i) => (i + 1) % results.length);
    } else if (e.key === "ArrowUp" && results.length) {
      e.preventDefault();
      setActive((i) => (i <= 0 ? results.length - 1 : i - 1));
    }
  };

  return (
    <div className="tv2-search" ref={boxRef} role="search">
      <form className="tv2-search__form" onSubmit={onSubmit}>
        <input
          className="tv2-search__input"
          type="text"
          value={query}
          placeholder={placeholder}
          autoComplete="off"
          maxLength={100}
          role="combobox"
          aria-label="Tìm kiếm phim"
          aria-expanded={open && !!keyword}
          aria-controls="tv2-search-list"
          aria-autocomplete="list"
          aria-activedescendant={active >= 0 ? `tv2-search-opt-${active}` : undefined}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
        />
        {query && (
          <button type="button" className="tv2-search__clear" aria-label="Xóa từ khóa" onClick={() => { setQuery(""); setResults([]); }}>
            ×
          </button>
        )}
        <button type="submit" className="tv2-search__btn" aria-label="Tìm kiếm">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
        </button>
      </form>

      {open && keyword && (
        <ul id="tv2-search-list" className="tv2-search__panel" role="listbox" aria-label="Kết quả tìm kiếm">
          {loading && <li className="tv2-search__state">Đang tìm...</li>}
          {!loading && results.length === 0 && <li className="tv2-search__state">Không tìm thấy phim nào khớp với “{keyword}”</li>}
          {!loading &&
            results.map((movie, i) => (
              <li
                key={movie._id}
                id={`tv2-search-opt-${i}`}
                role="option"
                aria-selected={i === active}
                className="tv2-search__item"
                onMouseEnter={() => setActive(i)}
                onClick={() => goToMovie(movie)}
              >
                <img className="tv2-search__thumb" src={movie.posterUrl} alt="" loading="lazy" />
                <div>
                  <p className="tv2-search__title">{movie.title}</p>
                  <p className="tv2-search__meta">
                    {[movie.ageRating, (movie.genre || []).slice(0, 2).join(", "), STATUS_LABEL[movie.status]].filter(Boolean).join(" • ")}
                  </p>
                </div>
              </li>
            ))}
        </ul>
      )}
    </div>
  );
}
