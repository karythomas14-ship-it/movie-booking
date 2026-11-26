/**
 * ⚠️ MOCK MIDDLEWARE — CHỈ DÙNG KIỂM THỬ ĐỘC LẬP MODULE MOVIE (TV2).
 * KHÔNG DÙNG PRODUCTION. KHÔNG thay thế Auth của TV1.
 *
 * Cách dùng:
 *   Authorization: Bearer mock-admin-token  → role admin
 *   Authorization: Bearer mock-user-token   → role user (403 ở API admin)
 *   (không gửi header)                       → 401
 */

const MOCK_USERS = {
  'mock-admin-token': { _id: 'mock-admin-id', role: 'admin' },
  'mock-user-token': { _id: 'mock-user-id', role: 'user' },
};

const auth = (req, res, next) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  const user = MOCK_USERS[token];

  if (!user) {
    return res.status(401).json({
      success: false,
      message: 'Chưa đăng nhập (mock auth)',
      errors: [],
    });
  }

  req.user = user;
  next();
};

const admin = (req, res, next) => {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({
      success: false,
      message: 'Không đủ quyền (mock admin)',
      errors: [],
    });
  }
  next();
};

module.exports = { auth, admin };