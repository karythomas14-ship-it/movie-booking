// =====================================================
// [NHÓM TRƯỞNG] KHUNG hàm cộng điểm thành viên.
//
//  - TV1 : ĐIỀN NỘI DUNG hàm (thêm trường `points` vào models/User.js,
//          tăng điểm cho user, có thể tính hạng thành viên...).
//  - TV4 : GỌI hàm này khi đặt vé thành công (thanh toán xong), rồi lưu
//          kết quả vào booking.pointsEarned.
//
// Chữ ký hàm đã chốt, KHÔNG đổi:
//   addPoints(userId, amount)  ->  Promise<{ added: number, total: number | null }>
//
// Ví dụ TV4 gọi:
//   const { addPoints } = require("../services/pointsService");
//   const points = Math.floor(booking.totalAmount / 10000); // quy tắc do nhóm thống nhất
//   await addPoints(booking.userId, points);
//   booking.pointsEarned = points;
// =====================================================

/**
 * Cộng điểm thành viên cho người dùng.
 * @param {string|import("mongoose").Types.ObjectId} userId
 * @param {number} amount số điểm cần cộng (>= 0)
 * @returns {Promise<{ added: number, total: number | null }>}
 */
const addPoints = async (userId, amount) => {
  // TODO (TV1): thay phần tạm này bằng code thật, ví dụ:
  //   const user = await User.findByIdAndUpdate(userId, { $inc: { points: amount } }, { new: true });
  //   return { added: amount, total: user.points };
  console.warn(`[addPoints] CHƯA CÀI ĐẶT (TV1): userId=${userId}, amount=${amount}`);
  return { added: 0, total: null };
};

module.exports = { addPoints };
