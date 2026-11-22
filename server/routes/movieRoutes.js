const express = require('express');
const router = express.Router();

const {
  getAllMovies,
  searchMovies,
  getMovieById,
  createMovie,
  updateMovie,
  deleteMovie,
} = require('../controllers/movieController');

/**
 * ⚠️ MIDDLEWARE ĐANG DÙNG LÀ MOCK — chỉ để TV2 kiểm thử độc lập.
 * Khi tích hợp Leader, thay 1 dòng require dưới đây thành middleware TV1
 * (xem hướng dẫn mục 6).
 */
const { protect: auth, adminOnly: admin } = require('../utils/guards');

/* ================= PUBLIC ================= */
// /search PHẢI đứng trước /:id để không bị match nhầm
router.get('/search', searchMovies);
router.get('/', getAllMovies);
router.get('/:id', getMovieById);

/* ================= ADMIN ================= */
router.post('/', auth, admin, createMovie);
router.put('/:id', auth, admin, updateMovie);
router.delete('/:id', auth, admin, deleteMovie);

module.exports = router;