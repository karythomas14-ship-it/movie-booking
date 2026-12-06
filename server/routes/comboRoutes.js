// TV4
// Chỉ dẫn cho Combo
const express = require("express");
const { protect, adminOnly } = require("../utils/guards");
const {
  listActiveCombos,
  listCombos,
  createCombo,
  updateCombo,
  deleteCombo,
} = require("../controllers/comboController");

const router = express.Router();

router.get("/", listActiveCombos);
router.get("/manage", protect, adminOnly, listCombos);
router.post("/", protect, adminOnly, createCombo);
router.put("/:id", protect, adminOnly, updateCombo);
router.delete("/:id", protect, adminOnly, deleteCombo);

module.exports = router;
