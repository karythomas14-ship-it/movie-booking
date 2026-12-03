const crypto = require("node:crypto");
const User = require("../models/User");
const generateToken = require("../utils/generateToken");
const { validatePasswordStrength } = require("../utils/passwordValidator");
const {
  sendPasswordResetEmail,
  verifySmtpConnection,
} = require("../utils/emailService");

// Bộ giới hạn tần suất (Rate Limiter) cho chức năng Quên mật khẩu (tối đa 5 yêu cầu / 15 phút mỗi IP/email)
const forgotPasswordAttempts = new Map();
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const RATE_LIMIT_MAX = 5;

const checkRateLimit = (key) => {
  const now = Date.now();
  const entry = forgotPasswordAttempts.get(key);
  if (!entry || now - entry.windowStart > RATE_LIMIT_WINDOW_MS) {
    forgotPasswordAttempts.set(key, { count: 1, windowStart: now });
    return true;
  }
  if (entry.count >= RATE_LIMIT_MAX) {
    return false;
  }
  entry.count += 1;
  return true;
};

// Chuẩn hóa dữ liệu user trả về client (không chứa password hay token reset)
const formatUserResponse = (user) => ({
  _id: user._id,
  id: user._id,
  fullName: user.fullName,
  email: user.email,
  phone: user.phone || "",
  avatar: user.avatar || "",
  role: user.role,
  status: user.status,
  points: Math.max(0, Number(user.points) || 0),
  createdAt: user.createdAt,
  updatedAt: user.updatedAt,
});

// Kiểm tra định dạng email
const isValidEmail = (email) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email).trim());

// Chuẩn hóa số điện thoại Việt Nam (chuyển +84 / 84 ở đầu thành 0, loại bỏ khoảng trắng, dấu gạch ngang, dấu chấm)
const normalizeVietnamPhone = (phone) => {
  if (!phone) return "";
  let cleaned = String(phone).trim().replace(/[\s.-]+/g, "");
  if (cleaned.startsWith("+84") && cleaned.length >= 11) {
    cleaned = "0" + cleaned.slice(3);
  } else if (cleaned.startsWith("84") && cleaned.length === 11) {
    cleaned = "0" + cleaned.slice(2);
  }
  return cleaned;
};

// Kiểm tra định dạng số điện thoại hợp lệ (9-12 chữ số sau khi chuẩn hóa)
const isValidPhone = (phone) => {
  if (!phone) return true;
  const normalized = normalizeVietnamPhone(phone);
  return /^(0|\+?[1-9]\d{0,2})?[0-9]{8,12}$/.test(normalized);
};

/**
 * @desc    Đăng ký tài khoản mới (chặn trùng email và trùng số điện thoại)
 * @route   POST /api/auth/register
 * @access  Public
 */
const register = async (req, res) => {
  try {
    const { fullName, email, password, confirmPassword, phone } =
      req.body || {};

    // 1. Kiểm tra các trường bắt buộc
    if (!fullName || !String(fullName).trim()) {
      return res.status(400).json({
        success: false,
        message: "Vui lòng nhập họ và tên",
      });
    }

    const trimmedName = String(fullName).trim();
    if (trimmedName.length < 2 || trimmedName.length > 100) {
      return res.status(400).json({
        success: false,
        message: "Họ và tên phải từ 2 đến 100 ký tự",
      });
    }

    if (!email || !String(email).trim()) {
      return res.status(400).json({
        success: false,
        message: "Vui lòng nhập địa chỉ email",
      });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    if (!isValidEmail(normalizedEmail)) {
      return res.status(400).json({
        success: false,
        message: "Địa chỉ email không đúng định dạng",
      });
    }

    const passwordError = validatePasswordStrength(password, "Mật khẩu");
    if (passwordError) {
      return res.status(400).json({
        success: false,
        message: passwordError,
      });
    }

    if (confirmPassword !== undefined && password !== confirmPassword) {
      return res.status(400).json({
        success: false,
        message: "Mật khẩu xác nhận không trùng khớp",
      });
    }

    const rawPhone =
      phone !== undefined && phone !== null ? String(phone).trim() : "";
    if (rawPhone && !isValidPhone(rawPhone)) {
      return res.status(400).json({
        success: false,
        message: "Số điện thoại không hợp lệ (gồm 9-12 chữ số)",
      });
    }
    const normalizedPhone = normalizeVietnamPhone(rawPhone);

    // 2. Kiểm tra email đã tồn tại chưa
    const existingEmail = await User.findOne({ email: normalizedEmail });
    if (existingEmail) {
      return res.status(409).json({
        success: false,
        message: "Email này đã được đăng ký. Vui lòng sử dụng email khác.",
      });
    }

    // 3. Kiểm tra số điện thoại đã tồn tại chưa (nếu có cung cấp số điện thoại)
    if (normalizedPhone) {
      const existingPhone = await User.findOne({
        phone: { $in: [normalizedPhone, rawPhone] },
      });
      if (existingPhone) {
        return res.status(409).json({
          success: false,
          message:
            "Số điện thoại này đã được đăng ký bởi một tài khoản khác.",
        });
      }
    }

    // 4. Tạo người dùng mới (luôn ép role="user", status="active", points=0, không cho tự đăng ký staff/admin)
    const newUser = await User.create({
      fullName: trimmedName,
      email: normalizedEmail,
      password,
      phone: normalizedPhone,
      role: "user",
      status: "active",
      points: 0,
    });

    return res.status(201).json({
      success: true,
      message: "Đăng ký tài khoản thành công",
      data: {
        user: formatUserResponse(newUser),
      },
    });
  } catch (error) {
    // Xử lý lỗi trùng lặp MongoDB E11000
    if (error.code === 11000) {
      const isPhoneDup =
        error.keyPattern?.phone ||
        String(error.message || "").includes("phone");
      return res.status(409).json({
        success: false,
        message: isPhoneDup
          ? "Số điện thoại này đã được đăng ký bởi một tài khoản khác."
          : "Email này đã được đăng ký. Vui lòng sử dụng email khác.",
      });
    }

    if (error.name === "ValidationError") {
      const messages = Object.values(error.errors).map((val) => val.message);
      return res.status(400).json({
        success: false,
        message: messages[0] || "Dữ liệu đăng ký không hợp lệ",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Lỗi máy chủ khi đăng ký tài khoản",
    });
  }
};

/**
 * @desc    Đăng nhập
 * @route   POST /api/auth/login
 * @access  Public
 */
const login = async (req, res) => {
  try {
    const { email, password } = req.body || {};

    if (!email || !String(email).trim() || !password) {
      return res.status(400).json({
        success: false,
        message: "Vui lòng nhập đầy đủ email và mật khẩu",
      });
    }

    const normalizedEmail = String(email).trim().toLowerCase();

    // Tìm user và lấy cả trường password để đối chiếu
    const user = await User.findOne({ email: normalizedEmail }).select(
      "+password"
    );

    // Không tiết lộ tài khoản có tồn tại hay không
    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Email hoặc mật khẩu không chính xác",
      });
    }

    const isPasswordMatched = await user.matchPassword(String(password));
    if (!isPasswordMatched) {
      return res.status(401).json({
        success: false,
        message: "Email hoặc mật khẩu không chính xác",
      });
    }

    // Kiểm tra trạng thái khóa tài khoản
    if (user.status === "blocked") {
      return res.status(403).json({
        success: false,
        message:
          "Tài khoản của bạn đã bị khóa. Vui lòng liên hệ quản trị viên.",
      });
    }

    const token = generateToken(user._id, user.role);

    return res.status(200).json({
      success: true,
      message: "Đăng nhập thành công",
      data: {
        token,
        user: formatUserResponse(user),
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Lỗi máy chủ khi đăng nhập",
    });
  }
};

/**
 * @desc    Lấy thông tin người dùng hiện tại
 * @route   GET /api/auth/me
 * @access  Private
 */
const getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select("-password");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy thông tin người dùng",
      });
    }

    if (user.status === "blocked") {
      return res.status(403).json({
        success: false,
        message: "Tài khoản của bạn đã bị khóa",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Lấy thông tin người dùng thành công",
      data: {
        user: formatUserResponse(user),
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Lỗi máy chủ khi lấy thông tin người dùng",
    });
  }
};

/**
 * @desc    Yêu cầu đặt lại mật khẩu qua Email
 * @route   POST /api/auth/forgot-password
 * @access  Public
 */
const forgotPassword = async (req, res) => {
  try {
    const { email } = req.body || {};

    if (!email || !String(email).trim()) {
      return res.status(400).json({
        success: false,
        message: "Vui lòng nhập địa chỉ email của bạn",
      });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    if (!isValidEmail(normalizedEmail)) {
      return res.status(400).json({
        success: false,
        message: "Địa chỉ email không đúng định dạng",
      });
    }

    const clientIp = req.ip || req.headers["x-forwarded-for"] || "unknown";
    if (
      !checkRateLimit(`ip:${clientIp}`) ||
      !checkRateLimit(`email:${normalizedEmail}`)
    ) {
      return res.status(429).json({
        success: false,
        message:
          "Bạn đã gửi quá nhiều yêu cầu đặt lại mật khẩu. Vui lòng thử lại sau 15 phút.",
      });
    }

    // Kiểm tra dịch vụ SMTP trước để không trả thông báo thành công giả nếu SMTP gặp lỗi,
    // đồng thời không làm lộ việc email có tồn tại trong hệ thống hay không khi SMTP lỗi.
    const smtpStatus = await verifySmtpConnection();
    if (!smtpStatus.ok) {
      if (process.env.NODE_ENV !== "test") {
        console.error(
          `[ForgotPassword] Dịch vụ SMTP chưa sẵn sàng (code=${smtpStatus.code}, responseCode=${smtpStatus.responseCode || "N/A"})`
        );
      }
      return res.status(500).json({
        success: false,
        message:
          "Không thể gửi email đặt lại mật khẩu lúc này do lỗi dịch vụ email. Vui lòng thử lại sau.",
      });
    }

    // Phản hồi chung để không tiết lộ email có tồn tại trong hệ thống hay không
    const genericMessage =
      "Nếu địa chỉ email tồn tại trong hệ thống, liên kết đặt lại mật khẩu đã được gửi vào hộp thư của bạn.";

    const user = await User.findOne({ email: normalizedEmail }).select(
      "+resetPasswordToken +resetPasswordExpires"
    );

    if (!user || user.status === "blocked") {
      return res.status(200).json({
        success: true,
        message: genericMessage,
        data: null,
      });
    }

    // Tạo token ngẫu nhiên 32 bytes và chỉ lưu bản băm SHA-256 vào DB
    const rawToken = crypto.randomBytes(32).toString("hex");
    const hashedToken = crypto
      .createHash("sha256")
      .update(rawToken)
      .digest("hex");

    const expiresInMinutes = 15;
    user.resetPasswordToken = hashedToken;
    user.resetPasswordExpires = new Date(
      Date.now() + expiresInMinutes * 60 * 1000
    );
    await user.save({ validateBeforeSave: false });

    const clientBaseUrl = (
      process.env.CLIENT_URL || "http://localhost:5173"
    ).replace(/\/+$/, "");
    const resetUrl = `${clientBaseUrl}/reset-password?token=${rawToken}`;

    try {
      const sendResult = await sendPasswordResetEmail({
        to: user.email,
        fullName: user.fullName,
        resetUrl,
        expiresInMinutes,
      });

      if (!sendResult || !sendResult.sent) {
        const err = new Error("Dịch vụ SMTP không xác nhận đã gửi email.");
        err.code = "SMTP_SEND_NOT_CONFIRMED";
        throw err;
      }
    } catch (mailErr) {
      if (process.env.NODE_ENV !== "test") {
        console.error(
          `[ForgotPassword] Lỗi gửi email SMTP (code=${mailErr.code || "SMTP_SEND_ERROR"}, responseCode=${mailErr.responseCode || "N/A"})`
        );
      }
      user.resetPasswordToken = null;
      user.resetPasswordExpires = null;
      await user.save({ validateBeforeSave: false });

      return res.status(500).json({
        success: false,
        message:
          "Không thể gửi email đặt lại mật khẩu lúc này. Vui lòng thử lại sau.",
      });
    }

    // Tuyệt đối không trả rawToken trong API response
    return res.status(200).json({
      success: true,
      message: genericMessage,
      data: null,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Lỗi máy chủ khi xử lý yêu cầu quên mật khẩu",
    });
  }
};

/**
 * @desc    Xác nhận đặt lại mật khẩu bằng token một lần
 * @route   POST /api/auth/reset-password (hoặc POST /api/auth/reset-password/:token)
 * @access  Public
 */
const resetPassword = async (req, res) => {
  try {
    const rawToken =
      req.body?.token || req.params?.token || req.query?.token || "";
    const { password, confirmPassword } = req.body || {};

    if (!rawToken || !String(rawToken).trim()) {
      return res.status(400).json({
        success: false,
        message: "Mã xác thực đặt lại mật khẩu không hợp lệ hoặc bị thiếu",
      });
    }

    const passwordError = validatePasswordStrength(password, "Mật khẩu mới");
    if (passwordError) {
      return res.status(400).json({
        success: false,
        message: passwordError,
      });
    }

    if (confirmPassword !== undefined && password !== confirmPassword) {
      return res.status(400).json({
        success: false,
        message: "Xác nhận mật khẩu mới không trùng khớp",
      });
    }

    const hashedToken = crypto
      .createHash("sha256")
      .update(String(rawToken).trim())
      .digest("hex");

    const user = await User.findOne({
      resetPasswordToken: hashedToken,
      resetPasswordExpires: { $gt: new Date() },
    }).select("+password +resetPasswordToken +resetPasswordExpires");

    if (!user) {
      return res.status(400).json({
        success: false,
        message:
          "Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn. Vui lòng yêu cầu liên kết mới.",
      });
    }

    if (user.status === "blocked") {
      return res.status(403).json({
        success: false,
        message: "Tài khoản của bạn đã bị khóa. Vui lòng liên hệ quản trị viên.",
      });
    }

    // Cập nhật mật khẩu mới, xóa token 1 lần và đánh dấu thời điểm đổi mật khẩu để thu hồi các JWT cũ
    user.password = password;
    user.resetPasswordToken = null;
    user.resetPasswordExpires = null;
    user.passwordChangedAt = new Date();
    await user.save();

    return res.status(200).json({
      success: true,
      message:
        "Đặt lại mật khẩu thành công! Vui lòng đăng nhập bằng mật khẩu mới.",
      data: null,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Lỗi máy chủ khi đặt lại mật khẩu",
    });
  }
};

module.exports = {
  register,
  login,
  getMe,
  forgotPassword,
  resetPassword,
  normalizeVietnamPhone,
};
