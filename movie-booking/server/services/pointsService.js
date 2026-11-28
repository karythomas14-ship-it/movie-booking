// =====================================================
// [NHÓM TRƯỞNG & TV1] Dịch vụ cộng điểm thành viên
//
// Chữ ký hàm đã chốt, KHÔNG đổi:
//   addPoints(userId, amount, options?) -> Promise<{ added: number, total: number | null }>
//
// Đặc điểm an toàn do TV1 triển khai:
// 1. Điểm mặc định là 0, không bao giờ âm.
// 2. Chỉ nhận số điểm hợp lệ (số nguyên dương >= 0).
// 3. Chống cộng trùng giao dịch nếu truyền options.bookingId (lưu trong rewardedBookingIds).
// 4. Hỗ trợ tính hạng thành viên (M'Friends, M'VIP, M'Diamond).
// =====================================================

const mongoose = require("mongoose");
const User = require("../models/User");

/**
 * Xác định hạng thành viên dựa trên tổng điểm tích lũy
 * @param {number} points
 */
const getMemberTier = (points = 0) => {
  const safePoints = Math.max(0, Number(points) || 0);
  if (safePoints >= 500) {
    return {
      code: "DIAMOND",
      name: "M'Diamond",
      nextTierName: null,
      nextTierPoints: 500,
      progressPercent: 100,
    };
  }
  if (safePoints >= 100) {
    return {
      code: "VIP",
      name: "M'VIP",
      nextTierName: "M'Diamond",
      nextTierPoints: 500,
      progressPercent: Math.min(100, Math.round((safePoints / 500) * 100)),
    };
  }
  return {
    code: "FRIENDS",
    name: "M'Friends",
    nextTierName: "M'VIP",
    nextTierPoints: 100,
    progressPercent: Math.min(100, Math.round((safePoints / 100) * 100)),
  };
};

/**
 * Cộng điểm thành viên cho người dùng.
 * @param {string|import("mongoose").Types.ObjectId} userId
 * @param {number} amount số điểm cần cộng (>= 0)
 * @param {{ bookingId?: string|import("mongoose").Types.ObjectId }} [options]
 * @returns {Promise<{ added: number, total: number | null }>}
 */
const addPoints = async (userId, amount, options = {}) => {
  try {
    if (!userId || !mongoose.Types.ObjectId.isValid(String(userId))) {
      return { added: 0, total: null };
    }

    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount < 0) {
      return { added: 0, total: null };
    }

    const pointsToAdd = Math.floor(numericAmount);
    const bookingKey = options?.bookingId ? String(options.bookingId).trim() : "";

    // Nếu số điểm cần cộng bằng 0, chỉ trả về tổng điểm hiện tại
    if (pointsToAdd === 0) {
      const existing = await User.findById(userId).select("points");
      return {
        added: 0,
        total: existing ? Math.max(0, existing.points || 0) : null,
      };
    }

    // Nếu có truyền bookingId, kiểm tra chống cộng điểm trùng cho cùng 1 đơn vé
    if (bookingKey) {
      const updatedWithBooking = await User.findOneAndUpdate(
        {
          _id: userId,
          rewardedBookingIds: { $ne: bookingKey },
        },
        {
          $inc: { points: pointsToAdd },
          $addToSet: { rewardedBookingIds: bookingKey },
        },
        { new: true }
      ).select("points");

      if (!updatedWithBooking) {
        const currentUser = await User.findById(userId).select("points");
        return {
          added: 0,
          total: currentUser ? Math.max(0, currentUser.points || 0) : null,
        };
      }

      return {
        added: pointsToAdd,
        total: Math.max(0, updatedWithBooking.points || 0),
      };
    }

    // Cộng điểm nguyên tử (atomic increment)
    const updatedUser = await User.findByIdAndUpdate(
      userId,
      { $inc: { points: pointsToAdd } },
      { new: true }
    ).select("points");

    if (!updatedUser) {
      return { added: 0, total: null };
    }

    return {
      added: pointsToAdd,
      total: Math.max(0, updatedUser.points || 0),
    };
  } catch (error) {
    console.error("[pointsService.addPoints] Error:", error.message);
    return { added: 0, total: null };
  }
};

module.exports = {
  addPoints,
  getMemberTier,
};
