// TV4
// Tích hợp VNPay: tạo đường dẫn thanh toán có chữ ký, kiểm tra chữ ký khi VNPay báo kết quả
const crypto = require("crypto");

const DEFAULT_PAYMENT_URL = "https://sandbox.vnpayment.vn/paymentv2/vpcpay.html";
const VNPAY_MIN_AMOUNT = 10000;
const VNPAY_MAX_AMOUNT = 999999999;
const VIETNAM_OFFSET_MS = 7 * 60 * 60 * 1000;

const RESPONSE_MESSAGES = {
  "00": "Giao dịch thành công",
  "07": "Giao dịch bị nghi ngờ gian lận",
  "09": "Thẻ/Tài khoản chưa đăng ký Internet Banking",
  "10": "Xác thực thông tin thẻ/tài khoản quá 3 lần",
  "11": "Đã hết hạn chờ thanh toán",
  "12": "Thẻ/Tài khoản bị khóa",
  "13": "Sai mật khẩu xác thực giao dịch (OTP)",
  "24": "Bạn đã hủy giao dịch",
  "51": "Tài khoản không đủ số dư",
  "65": "Tài khoản vượt hạn mức giao dịch trong ngày",
  "75": "Ngân hàng thanh toán đang bảo trì",
  "79": "Nhập sai mật khẩu thanh toán quá số lần quy định",
  "99": "Lỗi không xác định từ cổng thanh toán",
};

const getVnpayConfig = () => ({
  tmnCode: process.env.VNPAY_TMN_CODE || "",
  hashSecret: process.env.VNPAY_HASH_SECRET || "",
  paymentUrl: process.env.VNPAY_URL || DEFAULT_PAYMENT_URL,
  returnUrl:
    process.env.VNPAY_RETURN_URL ||
    `http://localhost:${process.env.PORT || 5000}/api/payments/vnpay/return`,
});

const isVnpayConfigured = () => {
  const { tmnCode, hashSecret } = getVnpayConfig();
  return Boolean(tmnCode && hashSecret);
};

const pad = (value) => String(value).padStart(2, "0");

const formatVnpayDate = (date) => {
  const local = new Date(date.getTime() + VIETNAM_OFFSET_MS);
  return (
    `${local.getUTCFullYear()}${pad(local.getUTCMonth() + 1)}${pad(local.getUTCDate())}` +
    `${pad(local.getUTCHours())}${pad(local.getUTCMinutes())}${pad(local.getUTCSeconds())}`
  );
};

const toAscii = (text) =>
  String(text || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .replace(/[^A-Za-z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const buildSignData = (params) =>
  Object.keys(params)
    .sort()
    .map((key) => `${key}=${encodeURIComponent(String(params[key])).replace(/%20/g, "+")}`)
    .join("&");

const signData = (data, secret) =>
  crypto.createHmac("sha512", secret).update(Buffer.from(data, "utf-8")).digest("hex");

const normalizeIp = (ip) => {
  const value = String(ip || "").split(",")[0].trim();
  if (!value || value === "::1") return "127.0.0.1";
  return value.replace(/^::ffff:/, "");
};

const buildPaymentUrl = ({
  amount,
  txnRef,
  orderInfo,
  ipAddress,
  createDate = new Date(),
  expireDate,
  bankCode,
  locale = "vn",
}) => {
  const { tmnCode, hashSecret, paymentUrl, returnUrl } = getVnpayConfig();
  const params = {
    vnp_Version: "2.1.0",
    vnp_Command: "pay",
    vnp_TmnCode: tmnCode,
    vnp_Amount: Math.round(amount) * 100,
    vnp_CreateDate: formatVnpayDate(createDate),
    vnp_CurrCode: "VND",
    vnp_IpAddr: normalizeIp(ipAddress),
    vnp_Locale: locale === "en" ? "en" : "vn",
    vnp_OrderInfo: toAscii(orderInfo),
    vnp_OrderType: "other",
    vnp_ReturnUrl: returnUrl,
    vnp_TxnRef: txnRef,
  };
  if (expireDate) params.vnp_ExpireDate = formatVnpayDate(expireDate);
  if (bankCode) params.vnp_BankCode = bankCode;

  const data = buildSignData(params);
  return `${paymentUrl}?${data}&vnp_SecureHash=${signData(data, hashSecret)}`;
};

const verifyVnpayParams = (query = {}) => {
  const { hashSecret } = getVnpayConfig();
  const received = String(query.vnp_SecureHash || "");
  const params = {};
  Object.keys(query).forEach((key) => {
    if (!key.startsWith("vnp_")) return;
    if (key === "vnp_SecureHash" || key === "vnp_SecureHashType") return;
    params[key] = Array.isArray(query[key]) ? query[key][0] : query[key];
  });

  if (!hashSecret || !received) return { valid: false, params };

  const expected = signData(buildSignData(params), hashSecret);
  const left = Buffer.from(expected.toLowerCase());
  const right = Buffer.from(received.toLowerCase());
  const valid = left.length === right.length && crypto.timingSafeEqual(left, right);
  return { valid, params };
};

const isSuccessResponse = (params) =>
  params.vnp_ResponseCode === "00" && params.vnp_TransactionStatus === "00";

const responseMessage = (code) => RESPONSE_MESSAGES[code] || "Giao dịch không thành công";

module.exports = {
  VNPAY_MIN_AMOUNT,
  VNPAY_MAX_AMOUNT,
  getVnpayConfig,
  isVnpayConfigured,
  formatVnpayDate,
  buildSignData,
  signData,
  normalizeIp,
  buildPaymentUrl,
  verifyVnpayParams,
  isSuccessResponse,
  responseMessage,
};
