const express = require('express');
const router = express.Router();

const {
  getAllCinemas,
  getCinemaById,
  createCinema,
  updateCinema,
  deleteCinema,
} = require('../controllers/cinemaController');

/**
 * ⚠️ MIDDLEWARE MOCK — chỉ dùng kiểm thử độc lập.
 * Khi tích hợp Leader, thay bằng middleware TV1 (xem ghi chú cuối).
 */
const { protect: auth, adminOnly: admin } = require('../utils/guards');

/* ================= PUBLIC ================= */
router.get('/', getAllCinemas);
router.get('/:id', getCinemaById);

/* ================= ADMIN ================= */
router.post('/', auth, admin, createCinema);
router.put('/:id', auth, admin, updateCinema);
router.delete('/:id', auth, admin, deleteCinema);

module.exports = router;