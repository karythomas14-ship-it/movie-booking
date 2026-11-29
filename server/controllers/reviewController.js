const mongoose = require("mongoose");
const Review = require("../models/Review");
const Movie = require("../models/Movie");
const User = require("../models/User");
const { escapeRegex, buildLooseRegex } = require("../utils/searchUtils");

// ---- helper trả response đúng chuẩn nhóm: { success, message, data } / { success:false, message, errors } ----
const ok = (res, data, message = "Success", status = 200, extra = {}) =>
  res.status(status).json({ success: true, message, data, ...extra });
const fail = (res, status, message, errors = []) =>
  res.status(status).json({ success: false, message, errors });

const isId = (v) => /^[a-f\d]{24}$/i.test(String(v));
const refId = (v) => (v && v._id ? v._id : v);
const clampInt = (v, def, min, max) => Math.min(Math.max(parseInt(v, 10) || def, min), max);

const shape = (r) => ({
  id: r._id,
  movieId: refId(r.movieId),
  movie: r.movieId && r.movieId.title ? { id: r.movieId._id, title: r.movieId.title } : undefined,
  user: r.userId && r.userId.fullName !== undefined
    ? { id: r.userId._id, fullName: r.userId.fullName, email: r.userId.email }
    : { id: refId(r.userId) },
  rating: r.rating,
  comment: r.comment,
  status: r.status,
  hiddenReason: r.hiddenReason || "",
  createdAt: r.createdAt,
  updatedAt: r.updatedAt,
});

const validateRating = (value) => {
  const n = Number(value);
  return n >= 0.5 && n <= 5 && Number.isInteger(n * 2) ? n : null;
};
const normalizeComment = (value) => (typeof value === "string" ? value.trim() : "");

// ================== PUBLIC ==================

// GET /api/reviews/movie/:movieId?page=1&limit=5
exports.listByMovie = async (req, res, next) => {
  try {
    const { movieId } = req.params;
    if (!isId(movieId)) return fail(res, 400, "Invalid movie id");
    if (!(await Movie.exists({ _id: movieId }))) return fail(res, 404, "Movie not found");

    const page = clampInt(req.query.page, 1, 1, 100000);
    const limit = clampInt(req.query.limit, 5, 1, 50);
    const filter = { movieId, status: "visible" };

    const [rows, dist] = await Promise.all([
      Review.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate("userId", "fullName")
        .lean(),
      Review.aggregate([
        { $match: { movieId: new mongoose.Types.ObjectId(movieId), status: "visible" } },
        { $group: { _id: "$rating", count: { $sum: 1 } } },
      ]),
    ]);

    const distribution = {
      0.5: 0, 1: 0, 1.5: 0, 2: 0, 2.5: 0,
      3: 0, 3.5: 0, 4: 0, 4.5: 0, 5: 0,
    };
    let count = 0;
    let sum = 0;
    dist.forEach(({ _id, count: c }) => {
      distribution[_id] = c;
      count += c;
      sum += _id * c;
    });
    const average = count ? Math.round((sum / count) * 10) / 10 : 0;

    return ok(res, {
      reviews: rows.map(shape),
      stats: { average, count, distribution },
      pagination: { page, limit, total: count, totalPages: Math.max(1, Math.ceil(count / limit)) },
    }, "Get reviews successfully");
  } catch (err) {
    next(err);
  }
};

// ================== USER ==================

// GET /api/reviews/movie/:movieId/mine -> đánh giá của chính mình (hoặc null)
exports.getMine = async (req, res, next) => {
  try {
    const { movieId } = req.params;
    if (!isId(movieId)) return fail(res, 400, "Invalid movie id");
    const review = await Review.findOne({ movieId, userId: req.user._id }).lean();
    return ok(res, review ? shape(review) : null, "Get my review successfully");
  } catch (err) {
    next(err);
  }
};

// POST /api/reviews/movie/:movieId  { rating, comment }
exports.createReview = async (req, res, next) => {
  try {
    const { movieId } = req.params;
    if (!isId(movieId)) return fail(res, 400, "Invalid movie id");

    const rating = validateRating(req.body.rating);
    if (!rating) return fail(res, 400, "Rating must be increments of 0.5 from 0.5 to 5");
    const comment = normalizeComment(req.body.comment);
    if (comment.length > 1000) return fail(res, 400, "Comment must be at most 1000 characters");

    const movie = await Movie.findById(movieId).select("status").lean();
    if (!movie) return fail(res, 404, "Movie not found");
    // Phim chưa khởi chiếu thì chưa ai xem được -> chưa cho đánh giá (xóa 3 dòng này nếu nhóm không cần)
    if (movie.status === "upcoming") return fail(res, 400, "Movie has not been released yet");

    try {
      const review = await Review.create({ movieId, userId: req.user._id, rating, comment });
      return ok(res, shape(review.toObject()), "Review created successfully", 201);
    } catch (err) {
      if (err && err.code === 11000) {
        return fail(res, 409, "You have already reviewed this movie. Please edit your review instead.");
      }
      throw err;
    }
  } catch (err) {
    next(err);
  }
};

// PUT /api/reviews/:id  { rating?, comment? } -> chỉ chủ đánh giá được sửa
exports.updateReview = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isId(id)) return fail(res, 400, "Invalid review id");

    const review = await Review.findById(id);
    if (!review) return fail(res, 404, "Review not found");
    if (String(review.userId) !== String(req.user._id)) return fail(res, 403, "You can only edit your own review");

    if (req.body.rating === undefined && req.body.comment === undefined) {
      return fail(res, 400, "Nothing to update");
    }
    if (req.body.rating !== undefined) {
      const rating = validateRating(req.body.rating);
      if (!rating) return fail(res, 400, "Rating must be increments of 0.5 from 0.5 to 5");
      review.rating = rating;
    }
    if (req.body.comment !== undefined) {
      const comment = normalizeComment(req.body.comment);
      if (comment.length > 1000) return fail(res, 400, "Comment must be at most 1000 characters");
      review.comment = comment;
    }
    // status giữ nguyên: bình luận đang bị admin ẩn thì sửa xong vẫn bị ẩn
    await review.save();
    return ok(res, shape(review.toObject()), "Review updated successfully");
  } catch (err) {
    next(err);
  }
};

// DELETE /api/reviews/:id -> chủ đánh giá hoặc admin
exports.deleteReview = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isId(id)) return fail(res, 400, "Invalid review id");

    const review = await Review.findById(id);
    if (!review) return fail(res, 404, "Review not found");

    const isOwner = String(review.userId) === String(req.user._id);
    if (!isOwner && req.user.role !== "admin") return fail(res, 403, "You do not have permission to delete this review");

    await review.deleteOne();
    return ok(res, { id }, "Review deleted successfully");
  } catch (err) {
    next(err);
  }
};

// ================== ADMIN ==================

// GET /api/reviews?status=visible|hidden&movieId=&q=&page=&limit=
exports.adminList = async (req, res, next) => {
  try {
    const { status, movieId, q } = req.query;
    const page = clampInt(req.query.page, 1, 1, 100000);
    const limit = clampInt(req.query.limit, 10, 1, 100);

    const filter = {};
    if (status) {
      if (!["visible", "hidden"].includes(status)) return fail(res, 400, "Invalid status");
      filter.status = status;
    }
    if (movieId) {
      if (!isId(movieId)) return fail(res, 400, "Invalid movie id");
      filter.movieId = movieId;
    }
    if (q && String(q).trim()) {
      // tìm theo nội dung bình luận, tên phim, tên/email người dùng
      const keyword = String(q).trim().slice(0, 100);
      const plain = new RegExp(escapeRegex(keyword), "i");
      const loose = buildLooseRegex(keyword);
      const [movieIds, userIds] = await Promise.all([
        Movie.distinct("_id", { title: loose }),
        User.distinct("_id", { $or: [{ fullName: loose }, { email: plain }] }),
      ]);
      filter.$or = [{ comment: plain }, { movieId: { $in: movieIds } }, { userId: { $in: userIds } }];
    }

    const [rows, total, grouped] = await Promise.all([
      Review.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate("userId", "fullName email")
        .populate("movieId", "title")
        .lean(),
      Review.countDocuments(filter),
      Review.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
    ]);

    const counts = { total: 0, visible: 0, hidden: 0 };
    grouped.forEach(({ _id, count }) => {
      counts[_id] = count;
      counts.total += count;
    });

    return ok(res, {
      reviews: rows.map(shape),
      counts,
      pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    }, "Get reviews successfully");
  } catch (err) {
    next(err);
  }
};

// PUT /api/reviews/:id/status  { status: "hidden" | "visible", reason? }
exports.setStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status, reason } = req.body;
    if (!isId(id)) return fail(res, 400, "Invalid review id");
    if (!["visible", "hidden"].includes(status)) return fail(res, 400, "Status must be visible or hidden");

    const review = await Review.findById(id);
    if (!review) return fail(res, 404, "Review not found");

    review.status = status;
    if (status === "hidden") {
      review.hiddenReason = typeof reason === "string" ? reason.trim().slice(0, 300) : "";
      review.hiddenAt = new Date();
      review.hiddenBy = req.user._id;
    } else {
      review.hiddenReason = "";
      review.hiddenAt = null;
      review.hiddenBy = null;
    }
    await review.save();
    await review.populate([{ path: "userId", select: "fullName email" }, { path: "movieId", select: "title" }]);
    return ok(res, shape(review.toObject()), status === "hidden" ? "Review hidden successfully" : "Review is visible again");
  } catch (err) {
    next(err);
  }
};
