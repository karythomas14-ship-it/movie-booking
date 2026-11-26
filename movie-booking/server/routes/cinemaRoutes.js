const express = require('express');
const router = express.Router();

const {
  getCinemaById,
  createCinema,
  updateCinema,
  deleteCinema,
} = require('../controllers/cinemaController');
const { getCinemas } = require('../controllers/catalogController');
const { cacheResponse, invalidateCache } = require('../middleware/cache');

/**
 * ⚠️ MIDDLEWARE MOCK — chỉ dùng kiểm thử độc lập.
 * Khi tích hợp Leader, thay bằng middleware TV1 (xem ghi chú cuối).
 */
const { protect: auth, adminOnly: admin } = require('../utils/guards');

/* ================= PUBLIC ================= */
router.get('/', cacheResponse('cinemas', 60), getCinemas);
router.get('/:id', cacheResponse('cinemas', 60), getCinemaById);

/* ================= ADMIN ================= */
router.post('/', auth, admin, invalidateCache('cinemas'), createCinema);
router.put('/:id', auth, admin, invalidateCache('cinemas'), updateCinema);
router.delete('/:id', auth, admin, invalidateCache('cinemas'), deleteCinema);

module.exports = router;