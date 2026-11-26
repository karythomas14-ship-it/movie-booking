// Truy vấn danh sách phim / rạp (lọc thể loại, tìm kiếm nhanh, rạp theo khu vực).
// Thay thế handler getAllMovies, searchMovies, getAllCinemas cũ — xem INTEGRATION.md.
// Cố ý GIỮ NGUYÊN dạng response: data là MẢNG (như FE hiện tại đang đọc). Phân trang chỉ bật khi có ?page hoặc ?limit.
const Movie = require("../models/Movie");
const Cinema = require("../models/Cinema");
const { escapeRegex, stripAccents, buildLooseRegex } = require("../utils/searchUtils");

const MOVIE_STATUSES = ["now_showing", "upcoming", "ended"];

const ok = (res, data, message = "Success", extra = {}) =>
  res.status(200).json({ success: true, message, data, ...extra });
const fail = (res, status, message, errors = []) =>
  res.status(status).json({ success: false, message, errors });
const clampInt = (v, def, min, max) => Math.min(Math.max(parseInt(v, 10) || def, min), max);

// GET /api/movies?status=now_showing&genre=Hài,Tình cảm&q=mai&sort=newest|oldest|title&page=1&limit=12
exports.getMovies = async (req, res, next) => {
  try {
    const { status, genre, q, sort = "newest" } = req.query;
    const filter = {};

    if (status && status !== "all") {
      if (!MOVIE_STATUSES.includes(status)) return fail(res, 400, "Invalid status");
      filter.status = status;
    }
    if (genre) {
      const list = String(genre).split(",").map((s) => s.trim()).filter(Boolean).slice(0, 5);
      if (list.length) filter.genre = { $in: list.map((g) => new RegExp(`^${escapeRegex(g)}$`, "i")) };
    }
    if (q && String(q).trim()) filter.title = buildLooseRegex(String(q).slice(0, 100));

    const sorts = {
      newest: { releaseDate: -1, _id: -1 },
      oldest: { releaseDate: 1, _id: 1 },
      title: { title: 1 },
    };
    const sortBy = sorts[sort] || sorts.newest;

    const paginated = req.query.page !== undefined || req.query.limit !== undefined;
    if (!paginated) {
      const movies = await Movie.find(filter).sort(sortBy).lean();
      return ok(res, movies, "Get movies successfully");
    }

    const page = clampInt(req.query.page, 1, 1, 100000);
    const limit = clampInt(req.query.limit, 12, 1, 100);
    const [movies, total] = await Promise.all([
      Movie.find(filter).sort(sortBy).skip((page - 1) * limit).limit(limit).lean(),
      Movie.countDocuments(filter),
    ]);
    return ok(res, movies, "Get movies successfully", {
      meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/movies/search?q=mai&limit=8[&includeEnded=true]
// Dùng cho ô tìm kiếm trên menu: không phân biệt hoa/thường/dấu, ưu tiên tên bắt đầu bằng từ khóa, trả dữ liệu gọn.
exports.searchMovies = async (req, res, next) => {
  try {
    const q = String(req.query.q ?? "").trim().slice(0, 100);
    const limit = clampInt(req.query.limit, 8, 1, 20);
    if (!q) return ok(res, [], "Search movies successfully");

    const filter = { title: buildLooseRegex(q) };
    if (req.query.includeEnded !== "true") filter.status = { $ne: "ended" };

    const rows = await Movie.find(filter)
      .select("title posterUrl ageRating status releaseDate genre duration")
      .limit(50)
      .lean();

    const base = stripAccents(q.toLowerCase());
    const score = (title) => {
      const t = stripAccents(title.toLowerCase());
      if (t.startsWith(base)) return 0;
      return t.split(/\s+/).some((w) => w.startsWith(base)) ? 1 : 2;
    };
    rows.sort((a, b) => score(a.title) - score(b.title) || a.title.localeCompare(b.title, "vi"));

    return ok(res, rows.slice(0, limit), "Search movies successfully");
  } catch (err) {
    next(err);
  }
};

// GET /api/cinemas?city=Hà Nội&q=cầu giấy  (chỉ trả rạp đang hoạt động — giống hành vi cũ)
exports.getCinemas = async (req, res, next) => {
  try {
    const { city, q } = req.query;
    const filter = { status: "active" };
    if (city && String(city).trim()) {
      filter.city = new RegExp(`^${escapeRegex(String(city).trim())}$`, "i");
    }
    if (q && String(q).trim()) {
      const loose = buildLooseRegex(String(q).slice(0, 100));
      filter.$or = [{ name: loose }, { address: loose }];
    }
    const cinemas = await Cinema.find(filter).sort({ city: 1, name: 1 }).lean();
    return ok(res, cinemas, "Get cinemas successfully");
  } catch (err) {
    next(err);
  }
};
