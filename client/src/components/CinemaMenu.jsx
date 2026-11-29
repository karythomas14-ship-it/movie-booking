// Menu thả xuống "Chọn rạp" (kiểu CineStar): danh sách rạp chia 3 cột, bấm vào để xem lịch chiếu của rạp đó
import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { fetchCinemaOptions } from "../services/showtimeService";
import "../styles/cs-showtimes.css";

const cityShort = (city) => {
  const text = String(city || "").trim();
  return text ? ` (${text})` : "";
};

export default function CinemaMenu() {
  const [open, setOpen] = useState(false);
  const [cinemas, setCinemas] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const wrapRef = useRef(null);
  const closeTimer = useRef(null);
  const location = useLocation();

  // Đóng menu khi chuyển trang
  useEffect(() => setOpen(false), [location.pathname, location.search]);

  // Tải danh sách rạp lần đầu mở menu
  useEffect(() => {
    if (!open || loaded) return;
    fetchCinemaOptions()
      .then((list) => setCinemas(list.filter((c) => c.status !== "inactive")))
      .catch(() => setCinemas([]))
      .finally(() => setLoaded(true));
  }, [open, loaded]);

  // Bấm ra ngoài hoặc nhấn Esc để đóng
  useEffect(() => {
    if (!open) return undefined;
    const onClick = (e) => !wrapRef.current?.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const openNow = () => {
    clearTimeout(closeTimer.current);
    setOpen(true);
  };
  const closeSoon = () => {
    clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(() => setOpen(false), 160);
  };

  return (
    <div className="cs-menu" ref={wrapRef} onMouseEnter={openNow} onMouseLeave={closeSoon}>
      <button
        type="button"
        className={`cs-menu-btn${open ? " is-open" : ""}`}
        aria-expanded={open}
        aria-haspopup="true"
        onClick={() => setOpen((v) => !v)}
      >
        📍 Chọn rạp
      </button>

      {open && (
        <div className="cs-menu-panel" role="menu">
          {!loaded ? (
            <p className="cs-menu-note">Đang tải danh sách rạp...</p>
          ) : cinemas.length === 0 ? (
            <p className="cs-menu-note">Chưa có rạp đang hoạt động.</p>
          ) : (
            <ul className="cs-menu-grid">
              {cinemas.map((cinema) => (
                <li key={cinema._id}>
                  <Link role="menuitem" to={`/showtimes?cinemaId=${cinema._id}`} title={cinema.address}>
                    {cinema.name}
                    <span>{cityShort(cinema.city)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <Link to="/cinemas" className="cs-menu-all">
            Xem tất cả rạp &amp; bản đồ →
          </Link>
        </div>
      )}
    </div>
  );
}
