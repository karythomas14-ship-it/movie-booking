// TV4
// Admin xem biểu đồ doanh thu, phim bán chạy, đơn theo trạng thái
import { useCallback, useEffect, useMemo, useState } from "react";

import Loading from "../../components/Loading";
import { getErrorMessage } from "../../services/bookingService";
import { getDashboardStats } from "../../services/statsService";
import Notice from "../bookings/Notice";
import { STATUS_LABEL, formatPrice, toDateInputValue } from "../bookings/bookingUtils";
import "../../styles/tv4.css";

const DAY_MS = 24 * 60 * 60 * 1000;

const PRESETS = [
  { key: "7", label: "7 ngày", days: 7 },
  { key: "30", label: "30 ngày", days: 30 },
  { key: "90", label: "90 ngày", days: 90 },
  { key: "month", label: "Tháng này" },
];

const presetRange = (key) => {
  const today = new Date();
  if (key === "month") {
    return {
      from: toDateInputValue(new Date(today.getFullYear(), today.getMonth(), 1)),
      to: toDateInputValue(today),
    };
  }
  const preset = PRESETS.find((item) => item.key === key);
  return {
    from: toDateInputValue(new Date(today.getTime() - (preset.days - 1) * DAY_MS)),
    to: toDateInputValue(today),
  };
};

const shortDate = (key) => `${key.slice(8, 10)}/${key.slice(5, 7)}`;

function StatCard({ label, value, hint }) {
  return (
    <div className="tv4-stat">
      <span className="tv4-muted">{label}</span>
      <strong>{value}</strong>
      {hint && <span className="tv4-muted">{hint}</span>}
    </div>
  );
}

function Dashboard() {
  const [preset, setPreset] = useState("30");
  const [range, setRange] = useState(() => presetRange("30"));
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(await getDashboardStats(range));
      setError("");
    } catch (err) {
      setError(getErrorMessage(err, "Không tải được thống kê"));
    } finally {
      setLoading(false);
    }
  }, [range]);

  useEffect(() => {
    load();
  }, [load]);

  const choosePreset = (key) => {
    setPreset(key);
    setRange(presetRange(key));
  };

  const changeDate = (field) => (event) => {
    setPreset("");
    setRange((current) => ({ ...current, [field]: event.target.value }));
  };

  const maxRevenue = useMemo(
    () => Math.max(1, ...(data?.revenueByDay || []).map((day) => day.revenue)),
    [data]
  );
  const maxTickets = useMemo(
    () => Math.max(1, ...(data?.topMovies || []).map((movie) => movie.tickets)),
    [data]
  );

  const summary = data?.summary;
  const days = data?.revenueByDay || [];
  const labelStep = Math.max(1, Math.ceil(days.length / 10));

  return (
    <div className="page-container">
      <h1 className="page-title">Dashboard</h1>

      <div className="tv4-filters">
        <div className="tv4-tabs tv4-tabs-inline">
          {PRESETS.map((item) => (
            <button
              key={item.key}
              type="button"
              className={`tv4-tab ${preset === item.key ? "active" : ""}`}
              onClick={() => choosePreset(item.key)}
            >
              {item.label}
            </button>
          ))}
        </div>
        <input type="date" className="tv4-input tv4-date" value={range.from} max={range.to} onChange={changeDate("from")} />
        <input type="date" className="tv4-input tv4-date" value={range.to} min={range.from} onChange={changeDate("to")} />
        <button type="button" className="btn btn-outline" onClick={load}>Làm mới</button>
      </div>

      {error && <Notice type="error" onClose={() => setError("")}>{error}</Notice>}
      {loading && !data && <Loading text="Đang tải thống kê..." />}

      {summary && (
        <div className={loading ? "tv4-dim" : ""}>
          <div className="tv4-stats">
            <StatCard label="Doanh thu" value={formatPrice(summary.revenue)} hint={`${summary.bookings} đơn đã thanh toán`} />
            <StatCard label="Vé bán ra" value={summary.ticketsSold.toLocaleString("vi-VN")} hint={`${summary.checkedIn} đơn đã soát vé`} />
            <StatCard label="Giá trị đơn trung bình" value={formatPrice(summary.averageOrderValue)} />
            <StatCard label="Doanh thu combo" value={formatPrice(summary.comboRevenue)} />
            <StatCard label="Đã giảm giá" value={formatPrice(summary.discountGiven)} />
            <StatCard label="Đã hoàn tiền" value={formatPrice(summary.refundedAmount)} hint={`${summary.refundedBookings} đơn`} />
          </div>

          <div className="tv4-card">
            <h2 className="tv4-card-title">Doanh thu theo ngày</h2>
            {days.every((day) => day.revenue === 0) ? (
              <div className="tv4-empty">Chưa có doanh thu trong khoảng thời gian này.</div>
            ) : (
              <div className="tv4-chart" role="img" aria-label="Biểu đồ doanh thu theo ngày">
                {days.map((day, index) => (
                  <div key={day.date} className="tv4-chart-col" title={`${shortDate(day.date)}: ${formatPrice(day.revenue)} • ${day.tickets} vé`}>
                    <div className="tv4-chart-bar-wrap">
                      <div className="tv4-chart-bar" style={{ height: `${(day.revenue / maxRevenue) * 100}%` }} />
                    </div>
                    <span className="tv4-chart-label">{index % labelStep === 0 ? shortDate(day.date) : ""}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="tv4-dashboard-grid">
            <div className="tv4-card">
              <h2 className="tv4-card-title">Phim bán chạy</h2>
              {data.topMovies.length === 0 ? (
                <div className="tv4-empty">Chưa có dữ liệu.</div>
              ) : (
                <ol className="tv4-top-list">
                  {data.topMovies.map((movie, index) => (
                    <li key={String(movie.movieId)}>
                      <div className="tv4-top-head">
                        <span>
                          <b>{index + 1}.</b> {movie.title}
                        </span>
                        <span className="tv4-muted">
                          {movie.tickets} vé • {formatPrice(movie.revenue)}
                        </span>
                      </div>
                      <div className="tv4-progress">
                        <div style={{ width: `${(movie.tickets / maxTickets) * 100}%` }} />
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </div>

            <div className="tv4-card">
              <h2 className="tv4-card-title">Đơn theo trạng thái</h2>
              {data.statusBreakdown.length === 0 ? (
                <div className="tv4-empty">Chưa có dữ liệu.</div>
              ) : (
                data.statusBreakdown.map((row) => (
                  <div key={row.status} className="tv4-row">
                    <span className={`tv4-badge tv4-badge-${row.status}`}>{STATUS_LABEL[row.status] || row.status}</span>
                    <strong>{row.count}</strong>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Dashboard;
