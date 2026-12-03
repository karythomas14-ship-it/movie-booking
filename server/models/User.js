const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const { validatePasswordStrength } = require("../utils/passwordValidator");

const userSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: [true, "Vui lòng nhập họ và tên"],
      trim: true,
      minlength: [2, "Họ và tên phải có ít nhất 2 ký tự"],
      maxlength: [100, "Họ và tên không được vượt quá 100 ký tự"],
    },
    email: {
      type: String,
      required: [true, "Vui lòng nhập địa chỉ email"],
      unique: true,
      trim: true,
      lowercase: true,
      match: [
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
        "Địa chỉ email không hợp lệ",
      ],
    },
    password: {
      type: String,
      required: [true, "Vui lòng nhập mật khẩu"],
      minlength: [8, "Mật khẩu phải có ít nhất 8 ký tự"],
      validate: {
        validator: function (value) {
          // Chỉ kiểm tra độ mạnh khi tạo mới hoặc khi mật khẩu thực sự được gán mới (trước bước bcrypt hash),
          // giữ nguyên khả năng lưu các trường khác cho tài khoản hiện có.
          if (!this.isNew && !this.isModified("password")) {
            return true;
          }
          return validatePasswordStrength(value) === "";
        },
        message: (props) =>
          validatePasswordStrength(props.value) ||
          "Mật khẩu phải có ít nhất 8 ký tự, bao gồm cả chữ cái và chữ số",
      },
      select: false,
    },
    phone: {
      type: String,
      default: "",
      trim: true,
    },
    avatar: {
      type: String,
      default: "",
    },
    role: {
      type: String,
      enum: {
        values: ["user", "staff", "admin"],
        message: "Vai trò không hợp lệ (chỉ chấp nhận user, staff, admin)",
      },
      default: "user",
    },
    status: {
      type: String,
      enum: {
        values: ["active", "blocked"],
        message: "Trạng thái không hợp lệ",
      },
      default: "active",
    },
    points: {
      type: Number,
      default: 0,
      min: [0, "Điểm thành viên không được nhỏ hơn 0"],
    },
    rewardedBookingIds: {
      type: [String],
      default: [],
      select: false,
    },
    resetPasswordToken: {
      type: String,
      default: null,
      select: false,
    },
    resetPasswordExpires: {
      type: Date,
      default: null,
      select: false,
    },
    passwordChangedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Hash password trước khi lưu nếu password có thay đổi
userSchema.pre("save", async function () {
  if (!this.isModified("password")) {
    return;
  }

  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
});

// Phương thức kiểm tra mật khẩu
userSchema.methods.matchPassword = async function (enteredPassword) {
  return bcrypt.compare(enteredPassword, this.password);
};

// Bảo đảm không bao giờ trả về password hash hoặc token reset trong JSON / Object
userSchema.methods.toJSON = function () {
  const userObject = this.toObject();
  delete userObject.password;
  delete userObject.resetPasswordToken;
  delete userObject.resetPasswordExpires;
  delete userObject.rewardedBookingIds;
  delete userObject.__v;
  return userObject;
};

const User = mongoose.model("User", userSchema);

module.exports = User;

