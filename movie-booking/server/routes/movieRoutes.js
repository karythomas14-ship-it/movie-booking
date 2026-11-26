const express = require('express');
const router = express.Router();

const {
  getMovieById,
  createMovie,
  updateMovie,
  deleteMovie,
} = require('../controllers/movieController');
const { getMovies, searchMovies } = require('../controllers/catalogController');
const { cacheResponse, invalidateCache } = require('../middleware/cache');

/**
 * ⚠️ MIDDLEWARE ĐANG DÙNG LÀ MOCK — chỉ để TV2 kiểm thử độc lập.
 * Khi tích hợp Leader, thay 1 dòng require dưới đây thành middleware TV1
 * (xem hướng dẫn mục 6).
 */
const { protect: auth, adminOnly: admin } = require('../utils/guards');

/* ================= PUBLIC ================= */
// /search PHẢI đứng trước /:id để không bị match nhầm
router.get('/search', cacheResponse('movies', 60), searchMovies);
router.get('/', cacheResponse('movies', 60), getMovies);
router.get('/:id', cacheResponse('movies', 60), getMovieById);

/* ================= ADMIN ================= */
router.post('/', auth, admin, invalidateCache('movies'), createMovie);
router.put('/:id', auth, admin, invalidateCache('movies'), updateMovie);
router.delete('/:id', auth, admin, invalidateCache('movies'), deleteMovie);

module.exports = router;