import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { getCinemas } from "../../services/cinemaService";
import useUserLocation from "../../hooks/useUserLocation";
import { distanceKm, formatDistance, getMapUrl } from "../showtimes/showtimeUtils";
import "./CinemaList.css";

const STATUS_LABEL = {
  active: "Đang hoạt động",
  inactive: "Ngừng hoạt động",
};

function isAbortError(err) {
  const name = err?.name;
  return (
    name === "CanceledError" ||
    name === "AbortError" ||
    name === "Canceled" ||
    err?.code === "ERR_CANCELED"
  );
}

function displayText(value, fallback = "Đang cập nhật") {
  const text = String(value ?? "").trim();
  return text || fallback;
}

function phoneHref(phone) {
  const raw = String(phone ?? "").trim();
  if (!raw) return null;
  const compact = raw.replace(/[^\d+]/g, "");
  return compact ? `tel:${compact}` : null;
}

function PinIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
      <circle cx="12" cy="10" r="3" />
    </svg>
  );
}

function PhoneIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.35 1.9.67 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.32 1.85.54 2.81.67A2 2 0 0 1 22 16.92Z" />
    </svg>
  );
}

function BuildingIcon() {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18" />
      <path d="M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2" />
      <path d="M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2" />
      <path d="M10 6h4M10 10h4M10 14h4M10 18h4" />
    </svg>
  );
}

function AlertIcon() {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="10" />
      <path d="M12 8v4M12 16h.01" />
    </svg>
  );
}

function CinemaCard({ cinema, position }) {
  const city = displayText(cinema?.city);
  const name = displayText(cinema?.name, "Chưa có tên rạp");
  const address = displayText(cinema?.address);
  const phone = String(cinema?.phone ?? "").trim();
  const tel = phoneHref(phone);
  const statusKey = cinema?.status;
  const statusLabel = STATUS_LABEL[statusKey];
  const km = distanceKm(position, cinema);

  return (
    <article className="cl-card">
      <div className="cl-card-accent" aria-hidden="true" />
      <div className="cl-card-top">
        <p className="cl-card-city">
          <PinIcon />
          <span>{city}</span>
        </p>
        {statusLabel && (
          <span className={`cl-badge cl-badge--${statusKey}`}>{statusLabel}</span>
        )}
      </div>
      <h2 className="cl-card-name">{name}</h2>
      <p className="cl-card-address">{address}</p>
      {km !== null && <p className="cl-card-distance">Cách bạn {formatDistance(km)}</p>}
      <div className="cl-card-phone">
        <PhoneIcon />
        {tel ? (
          <a href={tel}>{phone}</a>
        ) : (
          <span>{phone || "Đang cập nhật"}</span>
        )}
      </div>
      <div className="cl-card-actions">
        <Link to={`/showtimes?cinemaId=${cinema?._id}`} className="cl-btn cl-btn--primary">
          Xem lịch chiếu
        </Link>
        <a
          href={getMapUrl(cinema)}
          target="_blank"
          rel="noopener noreferrer"
          className="cl-btn cl-btn--ghost"
        >
          Xem bản đồ
        </a>
      </div>
    </article>
  );
}

function LoadingState() {
  return (
    <div
      className="cl-grid"
      aria-busy="true"
      aria-label="Đang tải danh sách rạp"
    >
      {Array.from({ length: 6 }).map((_, i) => (
        <div className="cl-card cl-card--skeleton" key={i}>
          <div className="cl-skeleton cl-skeleton-kicker" />
          <div className="cl-skeleton cl-skeleton-title" />
          <div className="cl-skeleton cl-skeleton-line" />
          <div className="cl-skeleton cl-skeleton-line cl-skeleton-line--short" />
        </div>
      ))}
    </div>
  );
}

function ErrorState({ message, onRetry }) {
  return (
    <div className="cl-state" role="alert">
      <div className="cl-state-icon">
        <AlertIcon />
      </div>
      <h2 className="cl-state-title">Không tải được danh sách rạp</h2>
      <p className="cl-state-text">{message}</p>
      <button type="button" className="cl-state-btn" onClick={onRetry}>
        Thử lại
      </button>
    </div>
  );
}

function EmptyState({ filtered, city, onClear }) {
  if (filtered) {
    return (
      <div className="cl-state">
        <div className="cl-state-icon">
          <BuildingIcon />
        </div>
        <h2 className="cl-state-title">Không có rạp tại thành phố này</h2>
        <p className="cl-state-text">
          Hiện chưa có rạp đang hoạt động ở <strong>{city}</strong>.
        </p>
        <button type="button" className="cl-state-btn" onClick={onClear}>
          Xem tất cả thành phố
        </button>
      </div>
    );
  }

  return (
    <div className="cl-state">
      <div className="cl-state-icon">
        <BuildingIcon />
      </div>
      <h2 className="cl-state-title">Chưa có rạp đang hoạt động</h2>
      <p className="cl-state-text">
        Hệ thống chưa có rạp nào ở trạng thái hoạt động. Vui lòng quay lại sau.
      </p>
    </div>
  );
}

export default function CinemaList() {
  const [cinemas, setCinemas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [cityFilter, setCityFilter] = useState("all");
  const { position, status: locStatus, request: requestLocation } = useUserLocation();

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;

    setLoading(true);
    setError("");

    getCinemas({ signal: controller.signal })
      .then((data) => {
        if (cancelled) return;
        setCinemas(Array.isArray(data) ? data : []);
      })
      .catch((err) => {
        if (cancelled || isAbortError(err)) return;
        setCinemas([]);
        setError(err?.message || "Đã có lỗi xảy ra, vui lòng thử lại.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [reloadKey]);

  const handleRetry = useCallback(() => setReloadKey((k) => k + 1), []);

  const cities = useMemo(() => {
    const unique = new Set();
    cinemas.forEach((cinema) => {
      const city = String(cinema?.city ?? "").trim();
      if (city) unique.add(city);
    });
    return Array.from(unique).sort((a, b) =>
      a.localeCompare(b, "vi", { sensitivity: "base" }),
    );
  }, [cinemas]);

  useEffect(() => {
    if (cityFilter === "all") return;
    if (!cities.includes(cityFilter)) setCityFilter("all");
  }, [cities, cityFilter]);

  const visibleCinemas = useMemo(() => {
    const list =
      cityFilter === "all"
        ? cinemas
        : cinemas.filter(
            (cinema) => String(cinema?.city ?? "").trim() === cityFilter,
          );

    return [...list].sort((a, b) => {
      if (position) {
        const da = distanceKm(position, a) ?? Infinity;
        const db = distanceKm(position, b) ?? Infinity;
        if (da !== db) return da - db;
      }
      const byCity = String(a?.city ?? "").localeCompare(
        String(b?.city ?? ""),
        "vi",
        { sensitivity: "base" },
      );
      if (byCity !== 0) return byCity;
      return String(a?.name ?? "").localeCompare(String(b?.name ?? ""), "vi", {
        sensitivity: "base",
      });
    });
  }, [cinemas, cityFilter, position]);

  const showFilters = !loading && !error && cinemas.length > 0;

  return (
    <div className="cl-page">
      <section className="cl-hero" aria-label="Giới thiệu hệ thống rạp">
        <div className="cl-container cl-hero-inner">
          <div className="cl-hero-content">
            <span className="cl-hero-badge">Hệ thống rạp</span>
            <h1 className="cl-hero-title">Rạp đang mở cửa</h1>
            <p className="cl-hero-subtitle">
              Xem địa chỉ, số điện thoại, vị trí trên bản đồ và lịch chiếu của các rạp
              đang hoạt động để dễ dàng tìm rạp gần bạn.
            </p>
          </div>
          <div className="cl-hero-visual" aria-hidden="true">
            <div className="cl-screen">
              <svg className="cl-screen-icon" viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="4" width="18" height="16" rx="2" />
                <path d="M3 9h18M8 4v5M16 4v5M10 13l5 2.5-5 2.5z" />
              </svg>
              <strong className="cl-screen-num">{cinemas.length || "—"}</strong>
              <span className="cl-screen-label">rạp · {new Set(cinemas.map((c) => c?.city).filter(Boolean)).size || "—"} thành phố</span>
            </div>
            <div className="cl-seats">
              {Array.from({ length: 24 }, (_, i) => <i key={i} />)}
            </div>
          </div>
        </div>
      </section>

      <main className="cl-container cl-main">
        {showFilters && (
          <div className="cl-toolbar">
            {cities.length > 1 ? (
            <div
              className="cl-chips"
              role="group"
              aria-label="Lọc rạp theo thành phố"
            >
              <button
                type="button"
                className={`cl-chip${cityFilter === "all" ? " cl-chip--active" : ""}`}
                aria-pressed={cityFilter === "all"}
                onClick={() => setCityFilter("all")}
              >
                Tất cả
              </button>
              {cities.map((city) => {
                const active = cityFilter === city;
                return (
                  <button
                    key={city}
                    type="button"
                    className={`cl-chip${active ? " cl-chip--active" : ""}`}
                    aria-pressed={active}
                    onClick={() => setCityFilter(city)}
                  >
                    {city}
                  </button>
                );
              })}
            </div>
            ) : (
              <div />
            )}
            <div className="cl-toolbar-right">
              <button
                type="button"
                className={`cl-near${position ? " cl-near--active" : ""}`}
                onClick={requestLocation}
                disabled={locStatus === "loading"}
              >
                {locStatus === "loading"
                  ? "Đang định vị..."
                  : position
                    ? "Đã sắp xếp theo rạp gần bạn"
                    : "Rạp gần tôi"}
              </button>
              <p className="cl-count">{visibleCinemas.length} rạp đang hoạt động</p>
            </div>
            {(locStatus === "denied" || locStatus === "unsupported") && (
              <p className="cl-loc-note">
                {locStatus === "denied"
                  ? "Bạn chưa cho phép truy cập vị trí nên chưa thể tính khoảng cách."
                  : "Trình duyệt này không hỗ trợ định vị."}
              </p>
            )}
          </div>
        )}

        {loading && <LoadingState />}

        {!loading && error && (
          <ErrorState message={error} onRetry={handleRetry} />
        )}

        {!loading && !error && visibleCinemas.length === 0 && (
          <EmptyState
            filtered={cityFilter !== "all" && cinemas.length > 0}
            city={cityFilter}
            onClear={() => setCityFilter("all")}
          />
        )}

        {!loading && !error && visibleCinemas.length > 0 && (
          <div className="cl-grid">
            {visibleCinemas.map((cinema, index) => (
              <CinemaCard
                key={cinema._id || `cinema-${index}`}
                cinema={cinema}
                position={position}
              />
            ))}
          </div>
        )}
      </main>
    </div>
  );
}