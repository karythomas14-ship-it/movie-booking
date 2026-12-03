const mongoose = require("mongoose");
const User = require("../models/User");
const { normalizeVietnamPhone } = require("./authController");
const { validatePasswordStrength } = require("../utils/passwordValidator");

const VALID_ROLES = ["user", "staff", "admin"];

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

const isValidPhone = (phone) => {
  if (!phone) return true;
  const normalized = normalizeVietnamPhone(phone);
  return /^(0|\+?[1-9]\d{0,2})?[0-9]{8,12}$/.test(normalized);
};

/**
 * @desc    Cập nhật hồ sơ cá nhân (chỉ cho phép fullName, phone, avatar; chặn trùng số điện thoại)
 * @route   PUT /api/users/me
 * @access  Private (User/Staff/Admin)
 */
const updateProfile = async (req, res) => {
  try {
    const body = req.body || {};

    // Kiểm tra và từ chối nếu client cố tình gửi các trường nhạy cảm
    const forbiddenFields = [
      "role",
      "status",
      "password",
      "_id",
      "id",
      "email",
      "points",
      "rewardedBookingIds",
      "resetPasswordToken",
      "resetPasswordExpires",
    ];
    const attemptedForbidden = forbiddenFields.filter((field) =>
      Object.prototype.hasOwnProperty.call(body, field)
    );

    if (attemptedForbidden.length > 0) {
      return res.status(400).json({
        success: false,
        message: `Không được phép chỉnh sửa trường: ${attemptedForbidden.join(", ")}`,
      });
    }

    const { fullName, phone, avatar } = body;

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
      const rawPhone = String(phone).trim();
      if (rawPhone && !isValidPhone(rawPhone)) {
        return res.status(400).json({
          success: false,
          message: "Số điện thoại không hợp lệ (gồm 9-12 chữ số)",
        });
      }

      const normalizedPhone = normalizeVietnamPhone(rawPhone);
      if (normalizedPhone) {
        const duplicatePhoneUser = await User.findOne({
          phone: { $in: [normalizedPhone, rawPhone] },
          _id: { $ne: user._id },
        });
        if (duplicatePhoneUser) {
          return res.status(409).json({
            success: false,
            message:
              "Số điện thoại này đã được liên kết với một tài khoản khác.",
          });
        }
      }
      user.phone = normalizedPhone;
    }

    if (avatar !== undefined) {
      const avatarStr = String(avatar).trim();
      // Giới hạn kích thước chuỗi ảnh base64 / URL tối đa ~1.5MB
      if (avatarStr.length > 1500000) {
        return res.status(400).json({
          success: false,
          message: "Kích thước ảnh đại diện quá lớn",
        });
      }
      user.avatar = avatarStr;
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
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Số điện thoại này đã được liên kết với một tài khoản khác.",
      });
    }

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
 * @access  Private (User/Staff/Admin)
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

    const newPasswordError = validatePasswordStrength(
      newPassword,
      "Mật khẩu mới"
    );
    if (newPasswordError) {
      return res.status(400).json({
        success: false,
        message: newPasswordError,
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
    user.passwordChangedAt = new Date();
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

    // Tìm kiếm theo họ tên, email hoặc số điện thoại (escape ký tự regex đặc biệt để chống ReDoS)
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

    // Lọc theo role (user, staff, admin)
    if (role && VALID_ROLES.includes(String(role).toLowerCase())) {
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
    const allowedSortFields = [
      "createdAt",
      "fullName",
      "email",
      "role",
      "status",
      "points",
    ];
    const sortField = allowedSortFields.includes(sortBy) ? sortBy : "createdAt";
    const order = String(sortOrder).toLowerCase() === "asc" ? 1 : -1;

    const [
      users,
      total,
      activeCount,
      blockedCount,
      adminCount,
      staffCount,
    ] = await Promise.all([
      User.find(query)
        .select("-password")
        .sort({ [sortField]: order })
        .skip(skip)
        .limit(limitNum),
      User.countDocuments(query),
      User.countDocuments({ status: "active" }),
      User.countDocuments({ status: "blocked" }),
      User.countDocuments({ role: "admin" }),
      User.countDocuments({ role: "staff" }),
    ]);

    const totalPages = Math.max(1, Math.ceil(total / limitNum));
    const formattedUsers = users.map(formatUserResponse);

    return res.status(200).json({
      success: true,
      message: "Lấy danh sách người dùng thành công",
      data: {
        users: formattedUsers,
        items: formattedUsers,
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
          staffCount,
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

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "ID người dùng không hợp lệ",
      });
    }

    if (!status || !["active", "blocked"].includes(status)) {
      return res.status(400).json({
        success: false,
        message:
          "Trạng thái không hợp lệ. Chỉ chấp nhận 'active' hoặc 'blocked'.",
      });
    }

    if (String(req.user._id) === String(id)) {
      return res.status(400).json({
        success: false,
        message:
          "Bạn không thể tự thay đổi trạng thái khóa của chính tài khoản đang đăng nhập",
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

/**
 * @desc    Đổi vai trò tài khoản người dùng (user / staff / admin)
 * @route   PUT /api/users/:id/role
 * @access  Private/Admin
 */
const updateUserRole = async (req, res) => {
  try {
    const { id } = req.params;
    const { role } = req.body || {};

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "ID người dùng không hợp lệ",
      });
    }

    const normalizedRole = role ? String(role).trim().toLowerCase() : "";
    if (!VALID_ROLES.includes(normalizedRole)) {
      return res.status(400).json({
        success: false,
        message:
          "Vai trò không hợp lệ. Chỉ chấp nhận 'user', 'staff' hoặc 'admin'.",
      });
    }

    // Chặn Admin tự hạ quyền của chính mình
    if (String(req.user._id) === String(id)) {
      return res.status(400).json({
        success: false,
        message:
          "Bạn không thể tự thay đổi vai trò của chính tài khoản đang đăng nhập",
      });
    }

    const targetUser = await User.findById(id).select("-password");
    if (!targetUser) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy tài khoản người dùng",
      });
    }

    // Bảo vệ không cho phép hạ quyền Admin hoạt động cuối cùng của hệ thống
    if (targetUser.role === "admin" && normalizedRole !== "admin") {
      const otherActiveAdmins = await User.countDocuments({
        role: "admin",
        status: "active",
        _id: { $ne: targetUser._id },
      });
      if (otherActiveAdmins === 0) {
        return res.status(400).json({
          success: false,
          message:
            "Không thể hạ quyền Quản trị viên hoạt động cuối cùng của hệ thống",
        });
      }
    }

    const roleLabels = {
      user: "Thành viên (User)",
      staff: "Nhân viên (Staff)",
      admin: "Quản trị viên (Admin)",
    };

    targetUser.role = normalizedRole;
    await targetUser.save();

    return res.status(200).json({
      success: true,
      message: `Đã chuyển vai trò của ${targetUser.email} thành ${roleLabels[normalizedRole]}`,
      data: {
        user: formatUserResponse(targetUser),
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Lỗi máy chủ khi cập nhật vai trò người dùng",
    });
  }
};

module.exports = {
  updateProfile,
  changePassword,
  getUsers,
  updateUserStatus,
  updateUserRole,
};
