const jwt = require("jsonwebtoken");

/**
 * Tạo JWT Token cho người dùng
 * @param {string} userId - ID của người dùng
 * @param {string} role - Vai trò của người dùng
 * @returns {string} JWT token
 */
const generateToken = (userId, role = "user") => {
  const secret = process.env.JWT_SECRET;

  if (!secret) {
    throw new Error("Thiếu cấu hình JWT_SECRET trong biến môi trường");
  }

  return jwt.sign(
    {
      id: userId,
      role,
    },
    secret,
    {
      expiresIn: process.env.JWT_EXPIRES_IN || "7d",
    }
  );
};

module.exports = generateToken;