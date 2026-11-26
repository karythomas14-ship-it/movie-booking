const mongoose = require("mongoose");
const User = require("../models/User");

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

const isValidPhone = (phone) => {
  if (!phone) return true;
  const cleaned = String(phone).trim();
  return /^(0|\+84|\+?[1-9]\d{0,2})?[0-9]{8,12}$/.test(cleaned);
};

/**
 * @desc    Cập nhật hồ sơ cá nhân (chỉ cho phép fullName và phone)
 * @route   PUT /api/users/me
 * @access  Private (User/Admin)
 */
const updateProfile = async (req, res) => {
  try {
    const body = req.body || {};

    // Kiểm tra và từ chối nếu client cố tình gửi các trường nhạy cảm
    const forbiddenFields = ["role", "status", "password", "_id", "id", "email"];
    const attemptedForbidden = forbiddenFields.filter((field) =>
      Object.prototype.hasOwnProperty.call(body, field)
    );

    if (attemptedForbidden.length > 0) {
      return res.status(400).json({
        success: false,
        message: `Không được phép chỉnh sửa trường: ${attemptedForbidden.join(", ")}`,
      });
    }

    const { fullName, phone } = body;

    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy người dùng",
      });
    }

    if (fullName !== undefined) {
      const trimmedName = String(fullName).trim();
      if (!trimmedName || trimmedName.length < 2 || trimmedName.length > 100) {
        return res.status(400).json({
          success: false,
          message: "Họ và tên phải từ 2 đến 100 ký tự",
        });
      }
      user.fullName = trimmedName;
    }

    if (phone !== undefined) {
      const trimmedPhone = String(phone).trim();
      if (trimmedPhone && !isValidPhone(trimmedPhone)) {
        return res.status(400).json({
          success: false,
          message: "Số điện thoại không hợp lệ (gồm 9-12 chữ số)",
        });
      }
      user.phone = trimmedPhone;
    }

    await user.save();

    return res.status(200).json({
      success: true,
      message: "Cập nhật hồ sơ cá nhân thành công",
      data: {
        user: formatUserResponse(user),
      },
    });
  } catch (error) {
    if (error.name === "ValidationError") {
      const messages = Object.values(error.errors).map((val) => val.message);
      return res.status(400).json({
        success: false,
        message: messages[0] || "Dữ liệu cập nhật không hợp lệ",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Lỗi máy chủ khi cập nhật hồ sơ",
    });
  }
};

/**
 * @desc    Đổi mật khẩu người dùng
 * @route   PUT /api/users/change-password
 * @access  Private (User/Admin)
 */
const changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword, confirmPassword } = req.body || {};

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: "Vui lòng nhập đầy đủ mật khẩu hiện tại và mật khẩu mới",
      });
    }

    if (typeof newPassword !== "string" || newPassword.length < 8) {
      return res.status(400).json({
        success: false,
        message: "Mật khẩu mới phải có ít nhất 8 ký tự",
      });
    }

    if (confirmPassword !== undefined && newPassword !== confirmPassword) {
      return res.status(400).json({
        success: false,
        message: "Xác nhận mật khẩu mới không trùng khớp",
      });
    }

    if (currentPassword === newPassword) {
      return res.status(400).json({
        success: false,
        message: "Mật khẩu mới không được trùng với mật khẩu hiện tại",
      });
    }

    const user = await User.findById(req.user._id).select("+password");
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy người dùng",
      });
    }

    const isMatched = await user.matchPassword(String(currentPassword));
    if (!isMatched) {
      return res.status(400).json({
        success: false,
        message: "Mật khẩu hiện tại không chính xác",
      });
    }

    // Kiểm tra bằng bcrypt xem mật khẩu mới có trùng mật khẩu cũ đã hash không
    const isSameAsOld = await user.matchPassword(String(newPassword));
    if (isSameAsOld) {
      return res.status(400).json({
        success: false,
        message: "Mật khẩu mới không được trùng với mật khẩu hiện tại",
      });
    }

    user.password = newPassword;
    await user.save();

    return res.status(200).json({
      success: true,
      message: "Đổi mật khẩu thành công",
      data: {},
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Lỗi máy chủ khi đổi mật khẩu",
    });
  }
};

/**
 * @desc    Lấy danh sách tài khoản người dùng (Tìm kiếm, Lọc, Phân trang, Sắp xếp)
 * @route   GET /api/users
 * @access  Private/Admin
 */
const getUsers = async (req, res) => {
  try {
    const {
      search = "",
      role = "",
      status = "",
      page = 1,
      limit = 10,
      sortBy = "createdAt",
      sortOrder = "desc",
    } = req.query;

    const query = {};

    // Tìm kiếm theo họ tên hoặc email (escape ký tự regex đặc biệt để chống ReDoS)
    if (search && String(search).trim()) {
      const escapedSearch = String(search)
        .trim()
        .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      query.$or = [
        { fullName: { $regex: escapedSearch, $options: "i" } },
        { email: { $regex: escapedSearch, $options: "i" } },
        { phone: { $regex: escapedSearch, $options: "i" } },
      ];
    }

    // Lọc theo role
    if (role && ["user", "admin"].includes(String(role).toLowerCase())) {
      query.role = String(role).toLowerCase();
    }

    // Lọc theo status
    if (status && ["active", "blocked"].includes(String(status).toLowerCase())) {
      query.status = String(status).toLowerCase();
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 10));
    const skip = (pageNum - 1) * limitNum;

    // Xác định trường sắp xếp hợp lệ
    const allowedSortFields = ["createdAt", "fullName", "email", "role", "status"];
    const sortField = allowedSortFields.includes(sortBy) ? sortBy : "createdAt";
    const order = String(sortOrder).toLowerCase() === "asc" ? 1 : -1;

    const [users, total, activeCount, blockedCount, adminCount] = await Promise.all([
      User.find(query)
        .select("-password")
        .sort({ [sortField]: order })
        .skip(skip)
        .limit(limitNum),
      User.countDocuments(query),
      User.countDocuments({ status: "active" }),
      User.countDocuments({ status: "blocked" }),
      User.countDocuments({ role: "admin" }),
    ]);

    const totalPages = Math.max(1, Math.ceil(total / limitNum));

    return res.status(200).json({
      success: true,
      message: "Lấy danh sách người dùng thành công",
      data: {
        users: users.map(formatUserResponse),
        pagination: {
          total,
          page: pageNum,
          limit: limitNum,
          totalPages,
        },
        stats: {
          totalUsers: activeCount + blockedCount,
          activeCount,
          blockedCount,
          adminCount,
        },
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Lỗi máy chủ khi lấy danh sách người dùng",
    });
  }
};

/**
 * @desc    Khóa / Mở khóa tài khoản người dùng
 * @route   PUT /api/users/:id/status
 * @access  Private/Admin
 */
const updateUserStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body || {};

    // 1. Kiểm tra ObjectId hợp lệ
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "ID người dùng không hợp lệ",
      });
    }

    // 2. Kiểm tra giá trị status hợp lệ
    if (!status || !["active", "blocked"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Trạng thái không hợp lệ. Chỉ chấp nhận 'active' hoặc 'blocked'.",
      });
    }

    // 3. Không cho phép Admin tự khóa chính mình
    if (String(req.user._id) === String(id)) {
      return res.status(400).json({
        success: false,
        message: "Bạn không thể tự thay đổi trạng thái khóa của chính tài khoản đang đăng nhập",
      });
    }

    const targetUser = await User.findById(id).select("-password");
    if (!targetUser) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy tài khoản người dùng",
      });
    }

    targetUser.status = status;
    await targetUser.save();

    return res.status(200).json({
      success: true,
      message:
        status === "blocked"
          ? `Đã khóa tài khoản ${targetUser.email} thành công`
          : `Đã mở khóa tài khoản ${targetUser.email} thành công`,
      data: {
        user: formatUserResponse(targetUser),
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Lỗi máy chủ khi cập nhật trạng thái tài khoản",
    });
  }
};

module.exports = {
  updateProfile,
  changePassword,
  getUsers,
  updateUserStatus,
};

