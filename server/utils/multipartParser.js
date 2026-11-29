/**
 * Bộ phân tích Multipart/Form-Data & Kiểm tra Chữ ký File nhị phân (Magic Bytes)
 * Không phụ thuộc thư viện bên ngoài, bảo mật cho API Upload ảnh Admin TV1.
 *
 * Bảo mật:
 * 1. Giới hạn chỉ 1 file ảnh mỗi request.
 * 2. Giới hạn dung lượng tối đa theo loại nội dung:
 *    - banner: tối đa 5 MB
 *    - promotion: tối đa 3 MB
 *    - news: tối đa 3 MB
 * 3. Đối chiếu cả MIME type lẫn Magic Bytes thực tế đầu buffer (JPEG, PNG, WebP).
 * 4. Chặn tuyệt đối file thực thi, script hoặc phần mở rộng giả mạo.
 */

const CATEGORY_MAX_BYTES = {
  banner: 5 * 1024 * 1024, // 5 MB
  promotion: 3 * 1024 * 1024, // 3 MB
  news: 3 * 1024 * 1024, // 3 MB
  general: 5 * 1024 * 1024,
};

const ALLOWED_MIMES = ["image/jpeg", "image/jpg", "image/png", "image/webp"];

/**
 * Kiểm tra Magic Bytes thực tế của buffer ảnh
 * @param {Buffer} buffer
 * @returns {{ valid: boolean, format: string | null, mime: string | null, ext: string | null }}
 */
const detectImageSignature = (buffer) => {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) {
    return { valid: false, format: null, mime: null, ext: null };
  }

  // 1. JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return {
      valid: true,
      format: "jpeg",
      mime: "image/jpeg",
      ext: "jpg",
    };
  }

  // 2. PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return {
      valid: true,
      format: "png",
      mime: "image/png",
      ext: "png",
    };
  }

  // 3. WebP: "RIFF" (0..3) + "WEBP" (8..11)
  const riff = buffer.subarray(0, 4).toString("ascii");
  const webp = buffer.subarray(8, 12).toString("ascii");
  if (riff === "RIFF" && webp === "WEBP") {
    return {
      valid: true,
      format: "webp",
      mime: "image/webp",
      ext: "webp",
    };
  }

  return { valid: false, format: null, mime: null, ext: null };
};

/**
 * Đọc và tách dữ liệu multipart/form-data từ request stream
 * @param {import("http").IncomingMessage} req
 * @param {number} maxRequestBytes
 * @returns {Promise<{ fields: Record<string, string>, files: Array<{ fieldName: string, originalName: string, mimeType: string, buffer: Buffer }> }>}
 */
const parseMultipartRequest = (req, maxRequestBytes = 6 * 1024 * 1024) =>
  new Promise((resolve, reject) => {
    const contentType = req.headers["content-type"] || "";
    const boundaryMatch = contentType.match(/boundary=(?:"([^"]+)"|([^;]+))/i);
    if (!contentType.includes("multipart/form-data") || !boundaryMatch) {
      return reject(
        new Error("Yêu cầu phải sử dụng định dạng multipart/form-data")
      );
    }

    const boundary = boundaryMatch[1] || boundaryMatch[2];
    const chunks = [];
    let totalBytes = 0;
    let aborted = false;

    req.on("data", (chunk) => {
      if (aborted) return;
      totalBytes += chunk.length;
      if (totalBytes > maxRequestBytes) {
        aborted = true;
        reject(new Error("LIMIT_FILE_SIZE"));
        return;
      }
      chunks.push(chunk);
    });

    req.on("error", (err) => {
      if (!aborted) reject(err);
    });

    req.on("end", () => {
      if (aborted) return;
      try {
        const fullBuffer = Buffer.concat(chunks);
        const boundaryBuffer = Buffer.from(`--${boundary}`);
        const fields = {};
        const files = [];

        let start = fullBuffer.indexOf(boundaryBuffer);
        while (start !== -1) {
          start += boundaryBuffer.length;
          // Kiểm tra kết thúc "--"
          if (
            fullBuffer[start] === 0x2d &&
            fullBuffer[start + 1] === 0x2d
          ) {
            break;
          }

          // Bỏ qua CRLF đầu part
          if (
            fullBuffer[start] === 0x0d &&
            fullBuffer[start + 1] === 0x0a
          ) {
            start += 2;
          }

          const nextBoundary = fullBuffer.indexOf(boundaryBuffer, start);
          if (nextBoundary === -1) break;

          // Kết thúc part là trước CRLF của nextBoundary
          let partEnd = nextBoundary;
          if (
            fullBuffer[partEnd - 2] === 0x0d &&
            fullBuffer[partEnd - 1] === 0x0a
          ) {
            partEnd -= 2;
          }

          const partBuffer = fullBuffer.subarray(start, partEnd);
          const headerSeparator = Buffer.from("\r\n\r\n");
          const headerEndIndex = partBuffer.indexOf(headerSeparator);

          if (headerEndIndex !== -1) {
            const headerText = partBuffer
              .subarray(0, headerEndIndex)
              .toString("utf8");
            const bodyBuffer = partBuffer.subarray(
              headerEndIndex + headerSeparator.length
            );

            const nameMatch = headerText.match(/name="([^"]+)"/i);
            const filenameMatch = headerText.match(/filename="([^"]*)"/i);
            const typeMatch = headerText.match(/Content-Type:\s*([^\r\n]+)/i);

            const fieldName = nameMatch ? nameMatch[1] : "";

            if (filenameMatch) {
              const originalName = filenameMatch[1] || "upload";
              const mimeType = typeMatch
                ? typeMatch[1].trim().toLowerCase()
                : "application/octet-stream";

              if (bodyBuffer.length > 0) {
                files.push({
                  fieldName,
                  originalName,
                  mimeType,
                  buffer: bodyBuffer,
                });
              }
            } else if (fieldName) {
              fields[fieldName] = bodyBuffer.toString("utf8").trim();
            }
          }

          start = nextBoundary;
        }

        resolve({ fields, files });
      } catch (err) {
        reject(new Error("Không thể đọc dữ liệu file tải lên"));
      }
    });
  });

module.exports = {
  CATEGORY_MAX_BYTES,
  ALLOWED_MIMES,
  detectImageSignature,
  parseMultipartRequest,
};
