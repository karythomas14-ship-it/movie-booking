// TV4
// Tạo mã vé ngắn, tạo và kiểm tra mã QR có chữ ký để chống làm giả
const crypto = require("crypto");
const QRCode = require("qrcode");

const QR_PREFIX = "MBK1";
const OBJECT_ID_REGEX = /^[a-f0-9]{24}$/i;
const TICKET_CODE_REGEX = /^MB[A-F0-9]{8}$/;

const ticketCodeOf = (id) => `MB${String(id).slice(-8).toUpperCase()}`;

const getQrSecret = () => {
  const secret = process.env.TICKET_QR_SECRET || process.env.JWT_SECRET;
  if (!secret) throw new Error("Thiếu TICKET_QR_SECRET hoặc JWT_SECRET để ký mã QR");
  return secret;
};

const signBookingId = (id) =>
  crypto.createHmac("sha256", getQrSecret()).update(String(id)).digest("hex").slice(0, 16);

const safeEqual = (a, b) => {
  const left = Buffer.from(String(a));
  const right = Buffer.from(String(b));
  return left.length === right.length && crypto.timingSafeEqual(left, right);
};

const buildQrPayload = (id) => `${QR_PREFIX}.${id}.${signBookingId(id)}`;

const parseTicketInput = (raw) => {
  const text = String(raw || "").trim();
  if (!text) return { kind: "invalid", reason: "Vui lòng nhập hoặc quét mã vé" };

  const parts = text.split(".");
  if (parts[0] === QR_PREFIX) {
    const [, bookingId, signature] = parts;
    if (parts.length !== 3 || !OBJECT_ID_REGEX.test(bookingId || "")) {
      return { kind: "invalid", reason: "Mã QR không đúng định dạng" };
    }
    if (!safeEqual(signature || "", signBookingId(bookingId))) {
      return { kind: "invalid", reason: "Mã QR không hợp lệ hoặc đã bị chỉnh sửa" };
    }
    return { kind: "qr", bookingId: bookingId.toLowerCase() };
  }

  const code = text.toUpperCase();
  if (TICKET_CODE_REGEX.test(code)) {
    return { kind: "code", suffix: code.slice(2).toLowerCase() };
  }
  return { kind: "invalid", reason: "Mã vé không đúng định dạng" };
};

const QR_OPTIONS = { errorCorrectionLevel: "M", margin: 1, width: 320 };

const generateQrDataUrl = (bookingId) => QRCode.toDataURL(buildQrPayload(bookingId), QR_OPTIONS);

const generateQrBuffer = (bookingId) => QRCode.toBuffer(buildQrPayload(bookingId), QR_OPTIONS);

module.exports = {
  ticketCodeOf,
  buildQrPayload,
  parseTicketInput,
  generateQrDataUrl,
  generateQrBuffer,
};
