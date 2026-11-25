import { useState, useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { searchMovies } from "../services/movieService";
import "../styles/tv1-content.css";

function Header() {
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const navigate = useNavigate();

  // Phối hợp TV1 + TV2: Ô tìm kiếm phim trực tiếp trên thanh Header
  const [searchKeyword, setSearchKeyword] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const searchBoxRef = useRef(null);

  useEffect(() => {
    const kw = searchKeyword.trim();
    if (!kw) {
      return undefined;
    }

    let cancelled = false;
    const timer = setTimeout(() => {
      setIsSearching(true);
      searchMovies(kw)
        .then((list) => {
          if (!cancelled) {
            setSearchResults(Array.isArray(list) ? list.slice(0, 6) : []);
          }
        })
        .catch(() => {
          if (!cancelled) setSearchResults([]);
        })
        .finally(() => {
          if (!cancelled) setIsSearching(false);
        });
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [searchKeyword]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSearchSubmit = () => {
    setShowDropdown(false);
    navigate("/movies");
  };

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <header className="main-header">
      {/* Thanh thông báo phía trên */}
      <div className="topbar">
        <div className="topbar-content">
          <span>🎬 MOVIE BOOKING – Đặt vé nhanh chóng</span>

          <Link to="/movies" className="topbar-button">
            Khám phá ngay
          </Link>
        </div>
      </div>

      {/* Khu vực Header chính */}
      <div className="header-container">
        {/* Logo */}
        <Link to="/" className="header-logo">
          <span className="header-logo-icon">★</span>
          <span className="header-logo-text">
            MOVIE<span>BOOKING</span>
          </span>
        </Link>

        {/* Thanh tìm kiếm phim (Phối hợp TV1 & TV2) */}
        <div className="header-search" ref={searchBoxRef}>
          <input
            type="text"
            placeholder="Tìm phim theo tên..."
            aria-label="Tìm phim hoặc rạp"
            value={searchKeyword}
            onFocus={() => setShowDropdown(true)}
            onChange={(e) => {
              setSearchKeyword(e.target.value);
              setShowDropdown(true);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") handleSearchSubmit();
            }}
          />

          <button
            type="button"
            aria-label="Tìm kiếm"
            onClick={handleSearchSubmit}
          >
            🔍
          </button>

          {showDropdown && searchKeyword.trim() && (
            <div className="header-search-dropdown" role="listbox">
              {isSearching ? (
                <div style={{ padding: "10px 12px", fontSize: 13, color: "#a1a1aa" }}>
                  Đang tìm phim...
                </div>
              ) : searchResults.length === 0 ? (
                <div style={{ padding: "10px 12px", fontSize: 13, color: "#a1a1aa" }}>
                  Không tìm thấy phim khớp với &ldquo;{searchKeyword.trim()}&rdquo;
                </div>
              ) : (
                searchResults.map((movie) => (
                  <Link
                    key={movie._id}
                    to={`/movies/${movie._id}`}
                    className="header-search-item"
                    onClick={() => {
                      setShowDropdown(false);
                      setSearchKeyword("");
                    }}
                  >
                    <img
                      src={
                        movie.posterUrl ||
                        "https://placehold.co/80x120/111/e50914?text=M"
                      }
                      alt={movie.title}
                      className="header-search-thumb"
                    />
                    <div className="header-search-meta">
                      <strong>{movie.title}</strong>
                      <span>
                        {movie.ageRating ? `${movie.ageRating} • ` : ""}
                        {movie.duration ? `${movie.duration} phút` : "Xem chi tiết"}
                      </span>
                    </div>
                  </Link>
                ))
              )}
            </div>
          )}
        </div>

        {/* Các nút tài khoản */}
        <div className="header-actions">
          {isAuthenticated ? (
            <>
              <Link to="/profile" className="header-user-pill">
                <span className="header-user-avatar">
                  {user?.avatar ? (
                    <img
                      src={user.avatar}
                      alt={user?.fullName || "Avatar"}
                      style={{
                        width: "100%",
                        height: "100%",
                        borderRadius: "50%",
                        objectFit: "cover",
                      }}
                    />
                  ) : (
                    (user?.fullName || "U").charAt(0).toUpperCase()
                  )}
                </span>
                <span className="header-user-name">
                  {user?.fullName || "Tài khoản"}
                </span>
              </Link>

              {isAdmin && (
                <Link to="/admin/users" className="header-admin">
                  Quản trị
                </Link>
              )}

              <button
                type="button"
                onClick={handleLogout}
                className="header-logout-btn"
              >
                Đăng xuất
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="header-login">
                Đăng nhập
              </Link>

              <Link to="/register" className="header-register">
                Đăng ký
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

export default Header;
