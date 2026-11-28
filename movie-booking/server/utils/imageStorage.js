/**
 * Dịch vụ lưu trữ hình ảnh cho Admin TV1 (Banner, Khuyến mãi, Tin tức)
 *
 * Cơ chế hoạt động 2 lớp:
 * 1. Cloudinary Cloud Storage (Ưu tiên khi cấu hình đủ CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET).
 *    - Ký chữ ký SHA-1 bảo mật ở phía Backend, gọi REST API chính thức của Cloudinary.
 *    - Không bao giờ để lộ CLOUDINARY_API_SECRET ra Frontend.
 * 2. Local Static Storage (Khi môi trường dev/test chưa cấu hình tài khoản Cloudinary):
 *    - Lưu file nhị phân với tên định danh ngẫu nhiên an toàn vào thư mục `server/uploads/<category>/`.
 *    - Phục vụ qua HTTP static route `/uploads/<category>/<file>` (không bao giờ dùng đường dẫn ổ đĩa C:\Users\...).
 * 3. Cơ chế dọn ảnh không còn sử dụng (Orphan Image Cleanup):
 *    - Trước khi xóa ảnh cũ, kiểm tra chéo cả 3 bảng Banner, Promotion, News.
 *    - Chỉ xóa file khỏi Cloudinary / thư mục uploads nếu không còn bất kỳ tài liệu nào tham chiếu tới `publicId` đó.
 */

const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const Banner = require("../models/Banner");
const Promotion = require("../models/Promotion");
const News = require("../models/News");

const UPLOADS_ROOT = path.join(__dirname, "..", "uploads");
const VALID_CATEGORIES = ["banner", "promotion", "news"];

const isCloudinaryConfigured = () =>
  Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET
  );

/**
 * Tạo chữ ký SHA-1 theo chuẩn Cloudinary
 * @param {Record<string, string|number>} params
 * @param {string} apiSecret
 */
const signCloudinaryParams = (params, apiSecret) => {
  const serialized = Object.keys(params)
    .sort()
    .map((key) => `${key}=${params[key]}`)
    .join("&");

  return crypto
    .createHash("sha1")
    .update(serialized + apiSecret)
    .digest("hex");
};

/**
 * Upload buffer ảnh lên Cloudinary qua HTTPS REST API
 */
const uploadToCloudinary = async ({ buffer, mime, category }) => {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  const baseFolder = process.env.CLOUDINARY_FOLDER || "movie-booking/tv1";
  const folder = `${baseFolder}/${category}`;
  const timestamp = Math.floor(Date.now() / 1000);
  const publicIdName = `${category}_${Date.now()}_${crypto
    .randomBytes(6)
    .toString("hex")}`;

  const paramsToSign = {
    folder,
    public_id: publicIdName,
    timestamp,
  };
  const signature = signCloudinaryParams(paramsToSign, apiSecret);

  const dataUri = `data:${mime};base64,${buffer.toString("base64")}`;
  const formData = new FormData();
  formData.append("file", dataUri);
  formData.append("api_key", apiKey);
  formData.append("timestamp", String(timestamp));
  formData.append("folder", folder);
  formData.append("public_id", publicIdName);
  formData.append("signature", signature);

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
    {
      method: "POST",
      body: formData,
    }
  );

  const result = await response.json();
  if (!response.ok || !result.secure_url) {
    throw new Error(
      result?.error?.message || "Không thể tải ảnh lên Cloudinary"
    );
  }

  return {
    url: result.secure_url,
    publicId: result.public_id,
    provider: "cloudinary",
    format: result.format,
    bytes: result.bytes,
    width: result.width || null,
    height: result.height || null,
  };
};

/**
 * Lưu buffer ảnh vào thư mục static của máy chủ (Development / Mock Storage)
 */
const uploadToLocalServer = async ({ buffer, ext, format, category, baseUrl }) => {
  const safeCategory = VALID_CATEGORIES.includes(category)
    ? category
    : "banner";
  const targetDir = path.join(UPLOADS_ROOT, safeCategory);

  await fs.promises.mkdir(targetDir, { recursive: true });

  const safeFilename = `${safeCategory}_${Date.now()}_${crypto
    .randomBytes(8)
    .toString("hex")}.${ext}`;
  const fullPath = path.join(targetDir, safeFilename);

  await fs.promises.writeFile(fullPath, buffer);

  const cleanBaseUrl = String(baseUrl || "http://localhost:5000").replace(
    /\/+$/,
    ""
  );
  const relativePath = `/uploads/${safeCategory}/${safeFilename}`;

  return {
    url: `${cleanBaseUrl}${relativePath}`,
    publicId: `local/${safeCategory}/${safeFilename}`,
    provider: "local-server",
    format,
    bytes: buffer.length,
  };
};

/**
 * Hàm chính lưu trữ ảnh đã qua kiểm tra
 */
const storeVerifiedImage = async ({
  buffer,
  mime,
  ext,
  format,
  category = "banner",
  baseUrl,
}) => {
  const safeCategory = VALID_CATEGORIES.includes(category)
    ? category
    : "banner";

  if (isCloudinaryConfigured()) {
    return uploadToCloudinary({
      buffer,
      mime,
      category: safeCategory,
    });
  }

  return uploadToLocalServer({
    buffer,
    ext,
    format,
    category: safeCategory,
    baseUrl,
  });
};

/**
 * Kiểm tra xem một `publicId` có đang được tài liệu Banner, Promotion hoặc News nào sử dụng không
 * @param {string} publicId
 */
const isPublicIdInUse = async (publicId) => {
  if (!publicId || typeof publicId !== "string") return false;
  try {
    const [bannerCount, promoCount, newsCount] = await Promise.all([
      Banner.countDocuments({ imagePublicId: publicId }),
      Promotion.countDocuments({ imagePublicId: publicId }),
      News.countDocuments({ imagePublicId: publicId }),
    ]);
    return bannerCount + promoCount + newsCount > 0;
  } catch {
    return false;
  }
};

/**
 * Xóa ảnh không còn sử dụng khỏi Cloudinary hoặc Local Server Storage
 * (Chỉ thực hiện khi không còn document nào tham chiếu tới publicId)
 * @param {string} publicId
 */
const cleanupUnusedImage = async (publicId) => {
  if (!publicId || typeof publicId !== "string") return false;

  try {
    const stillUsed = await isPublicIdInUse(publicId);
    if (stillUsed) {
      return false;
    }

    // 1. Nếu là file lưu trên local server (`local/<category>/<filename>`)
    if (publicId.startsWith("local/")) {
      const parts = publicId.split("/");
      if (parts.length === 3) {
        const category = parts[1];
        const filename = path.basename(parts[2]);
        if (VALID_CATEGORIES.includes(category) && filename) {
          const targetFile = path.join(UPLOADS_ROOT, category, filename);
          const resolvedRoot = path.resolve(UPLOADS_ROOT);
          const resolvedFile = path.resolve(targetFile);

          // Chống Path Traversal tuyệt đối
          if (
            resolvedFile.startsWith(resolvedRoot) &&
            fs.existsSync(resolvedFile)
          ) {
            await fs.promises.unlink(resolvedFile);
            return true;
          }
        }
      }
      return false;
    }

    // 2. Nếu là ảnh trên Cloudinary và đã cấu hình Cloudinary
    if (isCloudinaryConfigured()) {
      const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
      const apiKey = process.env.CLOUDINARY_API_KEY;
      const apiSecret = process.env.CLOUDINARY_API_SECRET;
      const timestamp = Math.floor(Date.now() / 1000);

      const signature = signCloudinaryParams(
        { public_id: publicId, timestamp },
        apiSecret
      );

      const formData = new FormData();
      formData.append("public_id", publicId);
      formData.append("api_key", apiKey);
      formData.append("timestamp", String(timestamp));
      formData.append("signature", signature);

      await fetch(
        `https://api.cloudinary.com/v1_1/${cloudName}/image/destroy`,
        {
          method: "POST",
          body: formData,
        }
      );
      return true;
    }

    return false;
  } catch {
    return false;
  }
};

module.exports = {
  storeVerifiedImage,
  cleanupUnusedImage,
  isPublicIdInUse,
  isCloudinaryConfigured,
  UPLOADS_ROOT,
};
