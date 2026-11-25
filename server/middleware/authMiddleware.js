const jwt = require("jsonwebtoken");
const User = require("../models/User");

/**
 * Middleware xác thực người dùng bằng JWT Bearer Token
 */
const protect = async (req, res, next) => {
  try {
    let token;

    if (
      req.headers.authorization &&
      req.headers.authorization.startsWith("Bearer ")
    ) {
      token = req.headers.authorization.split(" ")[1];
    }

    if (!token) {
      return res.status(401).json({
        success: false,
        message: "Vui lòng đăng nhập để tiếp tục",
      });
    }

    const secret = process.env.JWT_SECRET;
    if (!secret) {
      return res.status(500).json({
        success: false,
        message: "Lỗi cấu hình xác thực máy chủ",
      });
    }

    let decoded;
    try {
      decoded = jwt.verify(token, secret);
    } catch (err) {
      if (err.name === "TokenExpiredError") {
        return res.status(401).json({
          success: false,
          message: "Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại",
        });
      }
      return res.status(401).json({
        success: false,
        message: "Token xác thực không hợp lệ",
      });
    }

    const user = await User.findById(decoded.id).select("-password");

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Tài khoản không tồn tại hoặc đã bị xóa",
      });
    }

    if (user.status === "blocked") {
      return res.status(403).json({
        success: false,
        message: "Tài khoản của bạn đã bị khóa. Vui lòng liên hệ quản trị viên.",
      });
    }

    // Vô hiệu hóa token cũ nếu mật khẩu đã được thay đổi sau thời điểm cấp token
    if (user.passwordChangedAt && decoded.iat) {
      const changedTimestamp = Math.floor(
        new Date(user.passwordChangedAt).getTime() / 1000
      );
      if (decoded.iat < changedTimestamp) {
        return res.status(401).json({
          success: false,
          message: "Mật khẩu đã được thay đổi. Vui lòng đăng nhập lại.",
        });
      }
    }

    req.user = user;
    next();
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Lỗi xác thực người dùng",
    });
  }
};

module.exports = {
  protect,
  authMiddleware: protect,
};

