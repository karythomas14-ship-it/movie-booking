const path = require("path");
const fs = require("fs");
const crypto = require("crypto");
const multer = require("multer");

const UPLOAD_ROOT = path.join(__dirname, "..", "uploads");

const TYPES = {
  poster: {
    dir: "posters",
    maxBytes: 5 * 1024 * 1024,
    mimes: { "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp" },
    hint: "JPG, PNG or WEBP up to 5MB",
  },
  trailer: {
    dir: "trailers",
    maxBytes: 100 * 1024 * 1024,
    mimes: { "video/mp4": ".mp4", "video/webm": ".webm" },
    hint: "MP4 or WEBM up to 100MB",
  },
};

const fail = (res, status, message, errors = []) =>
  res.status(status).json({ success: false, message, errors });

const makeUploader = (type) => {
  const cfg = TYPES[type];
  return multer({
    storage: multer.diskStorage({
      destination: (req, file, cb) => {
        const dir = path.join(UPLOAD_ROOT, cfg.dir);
        fs.mkdirSync(dir, { recursive: true });
        cb(null, dir);
      },
      // Tên file do server tự sinh (không dùng tên gốc) -> tránh ghi đè và path traversal
      filename: (req, file, cb) =>
        cb(null, `${Date.now()}-${crypto.randomBytes(6).toString("hex")}${cfg.mimes[file.mimetype]}`),
    }),
    limits: { fileSize: cfg.maxBytes, files: 1 },
    fileFilter: (req, file, cb) => {
      if (cfg.mimes[file.mimetype]) return cb(null, true);
      const err = new Error(`Invalid file type. Allowed: ${cfg.hint}`);
      err.code = "INVALID_FILE_TYPE";
      cb(err);
    },
  });
};

const uploaders = { poster: makeUploader("poster"), trailer: makeUploader("trailer") };

// POST /api/upload/:type   (type = poster | trailer, form-data field "file")
exports.uploadMedia = (req, res, next) => {
  const { type } = req.params;
  if (!TYPES[type]) return fail(res, 400, "Type must be poster or trailer");

  uploaders[type].single("file")(req, res, (err) => {
    if (err) {
      if (err instanceof multer.MulterError) {
        const msg = err.code === "LIMIT_FILE_SIZE" ? `File too large. ${TYPES[type].hint}` : err.message;
        return fail(res, 400, msg);
      }
      if (err.code === "INVALID_FILE_TYPE") return fail(res, 400, err.message);
      return next(err);
    }
    if (!req.file) return fail(res, 400, "No file uploaded (field name must be \"file\")");

    const base = (process.env.SERVER_URL || `${req.protocol}://${req.get("host")}`).replace(/\/$/, "");
    return res.status(201).json({
      success: true,
      message: "Upload successfully",
      data: {
        url: `${base}/uploads/${TYPES[type].dir}/${req.file.filename}`,
        filename: req.file.filename,
        size: req.file.size,
      },
    });
  });
};
