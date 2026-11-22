const User = require("../models/User");
const generateToken = require("../utils/generateToken");

// Chuẩn hóa dữ liệu user trả về client (không chứa password)
const formatUserResponse = (user) => ({
  _id: user._id,
  id: user._id,
  fullName: user.fullName,
  email: user.email,
  phone: user.phone || "",
  role: user.role,
  status: user.status,
  createdAt: user.createdAt,
  updatedAt: user.updatedAt,
});

// Kiểm tra định dạng email
const isValidEmail = (email) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email).trim());

// Kiểm tra định dạng số điện thoại Việt Nam hoặc quốc tế hợp lệ (9-15 chữ số)
const isValidPhone = (phone) => {
  if (!phone) return true; // Cho phép để trống nếu không truyền, hoặc kiểm tra khi truyền
  const cleaned = String(phone).trim();
  return /^(0|\+84|\+?[1-9]\d{0,2})?[0-9]{8,12}$/.test(cleaned);
};

/**
 * @desc    Đăng ký tài khoản mới
 * @route   POST /api/auth/register
 * @access  Public
 */
const register = async (req, res) => {
  try {
    const { fullName, email, password, phone } = req.body || {};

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

    if (!password || typeof password !== "string") {
      return res.status(400).json({
        success: false,
        message: "Vui lòng nhập mật khẩu",
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        success: false,
        message: "Mật khẩu phải có ít nhất 8 ký tự",
      });
    }

    const trimmedPhone = phone !== undefined && phone !== null ? String(phone).trim() : "";
    if (trimmedPhone && !isValidPhone(trimmedPhone)) {
      return res.status(400).json({
        success: false,
        message: "Số điện thoại không hợp lệ (gồm 9-12 chữ số)",
      });
    }

    // 2. Kiểm tra email đã tồn tại chưa
    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "Email này đã được đăng ký. Vui lòng sử dụng email khác.",
      });
    }

    // 3. Tạo người dùng mới (luôn ép role="user", status="active", bỏ qua mọi trường khác từ req.body)
    const newUser = await User.create({
      fullName: trimmedName,
      email: normalizedEmail,
      password,
      phone: trimmedPhone,
      role: "user",
      status: "active",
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
      return res.status(409).json({
        success: false,
        message: "Email này đã được đăng ký. Vui lòng sử dụng email khác.",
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
    const user = await User.findOne({ email: normalizedEmail }).select("+password");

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
        message: "Tài khoản của bạn đã bị khóa. Vui lòng liên hệ quản trị viên.",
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

module.exports = {
  register,
  login,
  getMe,
};

