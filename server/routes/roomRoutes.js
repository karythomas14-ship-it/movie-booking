const express = require("express");
const { protect, adminOnly } = require("../utils/guards");
const {
  getRooms,
  getRoomById,
  getRoomsByCinema,
  createRoom,
  updateRoom,
  deleteRoom,
} = require("../controllers/roomController");

// Gắn tại /api/rooms
const router = express.Router();

router.get("/", protect, adminOnly, getRooms);
router.get("/:id", protect, adminOnly, getRoomById);
router.post("/", protect, adminOnly, createRoom);
router.put("/:id", protect, adminOnly, updateRoom);
router.delete("/:id", protect, adminOnly, deleteRoom);

// Gắn tại /api/cinemas  ->  GET /api/cinemas/:cinemaId/rooms (Public)
const cinemaRoomsRouter = express.Router();
cinemaRoomsRouter.get("/:cinemaId/rooms", getRoomsByCinema);

module.exports = router;
module.exports.cinemaRoomsRouter = cinemaRoomsRouter;
