const {
  CATEGORY_MAX_BYTES,
  ALLOWED_MIMES,
  detectImageSignature,
  parseMultipartRequest,
} = require("../utils/multipartParser");
const { storeVerifiedImage } = require("../utils/imageStorage");
const { sendSuccess, sendError } = require("../utils/apiResponse");

// Giới hạn tần suất upload: tối đa 30 lần upload / 15 phút cho mỗi Admin
const uploadRateMap = new Map();
const UPLOAD_WINDOW_MS = 15 * 60 * 1000;
const UPLOAD_MAX_REQUESTS = 30;

const checkUploadRateLimit = (adminId) => {
  const now = Date.now();
  const key = String(adminId || "admin");
  const entry = uploadRateMap.get(key);

  if (!entry || now - entry.start > UPLOAD_WINDOW_MS) {
    uploadRateMap.set(key, { count: 1, start: now });
    return true;
  }
  if (entry.count >= UPLOAD_MAX_REQUESTS) {
    return false;
  }
  entry.count += 1;
  return true;
};

/**
 * @desc    Upload 1 hình ảnh cho Banner / Khuyến mãi / Tin tức
 * @route   POST /api/uploads/image
 * @access  Private/Admin
 */
const uploadAdminImage = async (req, res) => {
  try {
    if (!checkUploadRateLimit(req.user?._id)) {
      return sendError(
        res,
        "Bạn đã tải lên quá nhiều ảnh trong thời gian ngắn. Vui lòng thử lại sau ít phút.",
        429
      );
    }

    // Đọc stream multipart (cho phép trần đọc stream tối đa 6MB để kiểm tra chính xác từng loại)
    let parsed;
    try {
      parsed = await parseMultipartRequest(req, 6 * 1024 * 1024);
    } catch (parseErr) {
      if (parseErr.message === "LIMIT_FILE_SIZE") {
        return sendError(
          res,
          "Dung lượng file vượt quá giới hạn tối đa cho phép (5MB).",
          413
        );
      }
      return sendError(
        res,
        parseErr.message || "Không thể đọc dữ liệu file tải lên",
        400
      );
    }

    const { fields, files } = parsed;

    if (!files || files.length === 0) {
      return sendError(res, "Vui lòng chọn một file hình ảnh để tải lên", 400);
    }

    if (files.length > 1) {
      return sendError(
        res,
        "Mỗi yêu cầu chỉ được phép tải lên tối đa 1 file hình ảnh",
        400
      );
    }

    const uploadedFile = files[0];
    const rawCategory = (
      fields.category ||
      fields.folder ||
      req.query.category ||
      "banner"
    )
      .toLowerCase()
      .trim();

    const category = ["banner", "promotion", "news"].includes(rawCategory)
      ? rawCategory
      : "banner";

    const maxAllowedBytes =
      CATEGORY_MAX_BYTES[category] || CATEGORY_MAX_BYTES.banner;
    const maxAllowedMB = Math.round(maxAllowedBytes / (1024 * 1024));

    // 1. Kiểm tra dung lượng theo từng loại (Banner: 5MB, Promotion: 3MB, News: 3MB)
    if (uploadedFile.buffer.length > maxAllowedBytes) {
      return sendError(
        res,
        `Dung lượng ảnh quá lớn. Mục ${
          category === "banner"
            ? "Banner"
            : category === "promotion"
            ? "Khuyến mãi"
            : "Tin tức"
        } chỉ cho phép tối đa ${maxAllowedMB}MB.`,
        413
      );
    }

    // 2. Kiểm tra MIME type khai báo
    if (!ALLOWED_MIMES.includes(uploadedFile.mimeType)) {
      return sendError(
        res,
        "Định dạng file không được hỗ trợ. Chỉ chấp nhận ảnh JPEG, PNG hoặc WebP.",
        400
      );
    }

    // 3. Kiểm tra chữ ký nhị phân thực tế (Magic Bytes) để chống giả mạo phần mở rộng
    const sig = detectImageSignature(uploadedFile.buffer);
    if (!sig.valid) {
      return sendError(
        res,
        "Nội dung file không phải là hình ảnh JPEG, PNG hoặc WebP hợp lệ.",
        400
      );
    }

    const baseUrl = `${req.protocol}://${req.get("host")}`;
    const stored = await storeVerifiedImage({
      buffer: uploadedFile.buffer,
      mime: sig.mime,
      ext: sig.ext,
      format: sig.format,
      category,
      baseUrl,
    });

    return sendSuccess(
      res,
      {
        url: stored.url,
        publicId: stored.publicId,
        provider: stored.provider,
        format: stored.format,
        bytes: stored.bytes,
        category,
      },
      "Upload ảnh thành công",
      201
    );
  } catch (error) {
    return sendError(
      res,
      error.message || "Lỗi máy chủ khi tải ảnh lên",
      500
    );
  }
};

module.exports = {
  uploadAdminImage,
};
