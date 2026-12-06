// TV4
// Model Món bắp nước: tên, giá, loại, đang bán hay không
const mongoose = require("mongoose");

const COMBO_CATEGORIES = ["combo", "popcorn", "drink", "snack"];

const comboSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Tên combo là bắt buộc"],
      trim: true,
      maxlength: [100, "Tên combo không được vượt quá 100 ký tự"],
    },
    description: { type: String, trim: true, default: "", maxlength: 300 },
    price: {
      type: Number,
      required: [true, "Giá combo là bắt buộc"],
      min: [0, "Giá combo không được âm"],
    },
    category: {
      type: String,
      enum: { values: COMBO_CATEGORIES, message: "Loại combo không hợp lệ" },
      default: "combo",
    },
    imageUrl: { type: String, trim: true, default: "" },
    sortOrder: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

comboSchema.index({ isActive: 1, sortOrder: 1 });
comboSchema.index({ name: 1 });

comboSchema.statics.CATEGORIES = COMBO_CATEGORIES;

module.exports = mongoose.models.Combo || mongoose.model("Combo", comboSchema);
