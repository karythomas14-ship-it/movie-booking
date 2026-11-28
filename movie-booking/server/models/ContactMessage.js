const mongoose = require("mongoose");

const contactMessageSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: [true, "Vui lòng nhập họ và tên"],
      trim: true,
      maxlength: [100, "Họ và tên không vượt quá 100 ký tự"],
    },
    email: {
      type: String,
      required: [true, "Vui lòng nhập địa chỉ email"],
      trim: true,
      lowercase: true,
    },
    phone: {
      type: String,
      default: "",
      trim: true,
    },
    subject: {
      type: String,
      required: [true, "Vui lòng nhập chủ đề liên hệ"],
      trim: true,
      maxlength: [180, "Chủ đề không vượt quá 180 ký tự"],
    },
    message: {
      type: String,
      required: [true, "Vui lòng nhập nội dung liên hệ"],
      trim: true,
      maxlength: [2000, "Nội dung không vượt quá 2000 ký tự"],
    },
    status: {
      type: String,
      enum: ["pending", "processing", "resolved", "new"],
      default: "pending",
    },
    adminReply: {
      type: String,
      default: "",
      trim: true,
    },
    repliedAt: {
      type: Date,
      default: null,
    },
    repliedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    emailSent: {
      type: Boolean,
      default: false,
    },
    emailMode: {
      type: String,
      enum: ["none", "saved_only", "smtp_sent", "mock_not_sent"],
      default: "none",
    },
  },
  {
    timestamps: true,
    autoCreate: false,
    autoIndex: false,
  }
);

module.exports =
  mongoose.models.ContactMessage ||
  mongoose.model("ContactMessage", contactMessageSchema);
