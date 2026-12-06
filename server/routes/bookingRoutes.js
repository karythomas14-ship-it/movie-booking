// TV4
// Chỉ dẫn cho Booking
const express = require("express");
const { protect, adminOnly } = require("../utils/guards");
const { staffOrAdmin } = require("../middleware/staffMiddleware");
const {
  quoteBooking,
  createBooking,
  getMyBookings,
  getBookingById,
  cancelBooking,
  getAllBookings,
  verifyTicket,
  checkInTicket,
  resendTicketEmail,
} = require("../controllers/bookingController");

const router = express.Router();

router.post("/quote", protect, quoteBooking);
router.post("/verify-ticket", protect, staffOrAdmin, verifyTicket);
router.post("/check-in", protect, staffOrAdmin, checkInTicket);
router.post("/", protect, createBooking);
router.get("/my-bookings", protect, getMyBookings);
router.get("/", protect, adminOnly, getAllBookings);
router.get("/:id", protect, getBookingById);
router.post("/:id/resend-email", protect, resendTicketEmail);
router.put("/:id/cancel", protect, cancelBooking);

module.exports = router;
