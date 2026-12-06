// TV4
// Tính số liệu cho Dashboard: doanh thu, vé bán ra, phim bán chạy
const Booking = require("../models/Booking");
const Showtime = require("../models/Showtime");
const Movie = require("../models/Movie");
const { sendSuccess, sendError } = require("../utils/apiResponse");

const VIETNAM_OFFSET_MS = 7 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_RANGE_DAYS = 366;
const DEFAULT_RANGE_DAYS = 30;
const TOP_MOVIES_LIMIT = 5;

const dayKey = (date) => new Date(date.getTime() + VIETNAM_OFFSET_MS).toISOString().slice(0, 10);

const startOfVietnamDay = (date) => {
  const key = dayKey(date);
  return new Date(`${key}T00:00:00.000+07:00`);
};

const parseRange = (query) => {
  const now = new Date();
  const toDate = /^\d{4}-\d{2}-\d{2}$/.test(query.to || "")
    ? new Date(`${query.to}T23:59:59.999+07:00`)
    : now;
  const fromDate = /^\d{4}-\d{2}-\d{2}$/.test(query.from || "")
    ? new Date(`${query.from}T00:00:00.000+07:00`)
    : new Date(startOfVietnamDay(toDate).getTime() - (DEFAULT_RANGE_DAYS - 1) * DAY_MS);

  if (Number.isNaN(fromDate.getTime()) || Number.isNaN(toDate.getTime())) {
    return { error: "Khoảng thời gian không hợp lệ" };
  }
  if (fromDate > toDate) return { error: "Ngày bắt đầu phải trước ngày kết thúc" };
  if ((toDate - fromDate) / DAY_MS > MAX_RANGE_DAYS) {
    return { error: `Chỉ thống kê tối đa ${MAX_RANGE_DAYS} ngày` };
  }
  return { fromDate, toDate };
};

const fillDays = (fromDate, toDate, rows) => {
  const byDate = new Map(rows.map((row) => [row._id, row]));
  const result = [];
  let cursor = startOfVietnamDay(fromDate).getTime();
  const end = toDate.getTime();
  while (cursor <= end) {
    const key = dayKey(new Date(cursor));
    const row = byDate.get(key);
    result.push({
      date: key,
      revenue: row ? row.revenue : 0,
      tickets: row ? row.tickets : 0,
      bookings: row ? row.bookings : 0,
    });
    cursor += DAY_MS;
  }
  return result;
};

const getDashboardStats = async (req, res) => {
  const range = parseRange(req.query);
  if (range.error) return sendError(res, range.error, 400);
  const { fromDate, toDate } = range;

  const inRange = { createdAt: { $gte: fromDate, $lte: toDate } };
  const confirmed = { ...inRange, status: "confirmed" };

  const [summaryRows, dailyRows, topRows, statusRows, refundRows] = await Promise.all([
    Booking.aggregate([
      { $match: confirmed },
      {
        $group: {
          _id: null,
          revenue: { $sum: "$totalAmount" },
          tickets: { $sum: { $size: "$seats" } },
          bookings: { $sum: 1 },
          discount: { $sum: "$discountAmount" },
          comboRevenue: {
            $sum: {
              $sum: {
                $map: {
                  input: "$combos",
                  as: "combo",
                  in: { $multiply: ["$$combo.price", "$$combo.quantity"] },
                },
              },
            },
          },
          checkedIn: { $sum: { $cond: [{ $ne: [{ $ifNull: ["$checkedInAt", null] }, null] }, 1, 0] } },
          points: { $sum: "$pointsEarned" },
        },
      },
    ]),
    Booking.aggregate([
      { $match: confirmed },
      {
        $group: {
          _id: {
            $dateToString: { format: "%Y-%m-%d", date: "$createdAt", timezone: "Asia/Ho_Chi_Minh" },
          },
          revenue: { $sum: "$totalAmount" },
          tickets: { $sum: { $size: "$seats" } },
          bookings: { $sum: 1 },
        },
      },
    ]),
    Booking.aggregate([
      { $match: confirmed },
      {
        $lookup: {
          from: Showtime.collection.name,
          let: { showtimeId: "$showtimeId" },
          pipeline: [
            { $match: { $expr: { $eq: ["$_id", "$$showtimeId"] } } },
            { $project: { movieId: 1 } },
          ],
          as: "showtime",
        },
      },
      { $unwind: "$showtime" },
      {
        $group: {
          _id: "$showtime.movieId",
          tickets: { $sum: { $size: "$seats" } },
          revenue: { $sum: "$totalAmount" },
          bookings: { $sum: 1 },
        },
      },
      { $sort: { tickets: -1, revenue: -1 } },
      { $limit: TOP_MOVIES_LIMIT },
      {
        $lookup: {
          from: Movie.collection.name,
          let: { movieId: "$_id" },
          pipeline: [
            { $match: { $expr: { $eq: ["$_id", "$$movieId"] } } },
            { $project: { title: 1, posterUrl: 1 } },
          ],
          as: "movie",
        },
      },
      { $unwind: { path: "$movie", preserveNullAndEmptyArrays: true } },
      {
        $project: {
          _id: 0,
          movieId: "$_id",
          title: { $ifNull: ["$movie.title", "Phim đã bị xóa"] },
          posterUrl: "$movie.posterUrl",
          tickets: 1,
          revenue: 1,
          bookings: 1,
        },
      },
    ]),
    Booking.aggregate([
      { $match: inRange },
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]),
    Booking.aggregate([
      { $match: { ...inRange, status: "cancelled", refundedAmount: { $gt: 0 } } },
      { $group: { _id: null, amount: { $sum: "$refundedAmount" }, count: { $sum: 1 } } },
    ]),
  ]);

  const summary = summaryRows[0] || {};
  const refund = refundRows[0] || {};
  const bookings = summary.bookings || 0;
  const revenue = summary.revenue || 0;

  return sendSuccess(
    res,
    {
      range: { from: fromDate, to: toDate },
      summary: {
        revenue,
        ticketsSold: summary.tickets || 0,
        bookings,
        averageOrderValue: bookings > 0 ? Math.round(revenue / bookings) : 0,
        comboRevenue: summary.comboRevenue || 0,
        discountGiven: summary.discount || 0,
        checkedIn: summary.checkedIn || 0,
        pointsGranted: summary.points || 0,
        refundedAmount: refund.amount || 0,
        refundedBookings: refund.count || 0,
      },
      revenueByDay: fillDays(fromDate, toDate, dailyRows),
      topMovies: topRows,
      statusBreakdown: statusRows.map((row) => ({ status: row._id, count: row.count })),
    },
    "Lấy thống kê thành công"
  );
};

const getRevenueStats = async (req, res) => {
  const range = parseRange(req.query);
  if (range.error) return sendError(res, range.error, 400);
  const { fromDate, toDate } = range;

  const rows = await Booking.aggregate([
    { $match: { createdAt: { $gte: fromDate, $lte: toDate }, status: "confirmed" } },
    {
      $group: {
        _id: {
          $dateToString: { format: "%Y-%m-%d", date: "$createdAt", timezone: "Asia/Ho_Chi_Minh" },
        },
        revenue: { $sum: "$totalAmount" },
        tickets: { $sum: { $size: "$seats" } },
        bookings: { $sum: 1 },
      },
    },
  ]);

  const revenueByDay = fillDays(fromDate, toDate, rows);
  const totals = revenueByDay.reduce(
    (sum, day) => ({
      revenue: sum.revenue + day.revenue,
      tickets: sum.tickets + day.tickets,
      bookings: sum.bookings + day.bookings,
    }),
    { revenue: 0, tickets: 0, bookings: 0 }
  );

  return sendSuccess(
    res,
    {
      range: { from: fromDate, to: toDate },
      totalRevenue: totals.revenue,
      totalTickets: totals.tickets,
      totalBookings: totals.bookings,
      revenueByDay,
    },
    "Lấy thống kê doanh thu thành công"
  );
};

module.exports = { getDashboardStats, getRevenueStats };
