const express = require("express");
const { requireAuth, requireAdmin } = require("../middleware/tv2Guards");
const { uploadMedia } = require("../controllers/uploadController");

const router = express.Router();
router.post("/:type", requireAuth, requireAdmin, uploadMedia);

module.exports = router;
