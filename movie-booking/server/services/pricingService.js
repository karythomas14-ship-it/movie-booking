// =====================================================
// TV3 - Tính giá vé theo bảng giá (PriceRule)
//
// Phần đầu file là các hàm THUẦN (không cần MongoDB) nên test được bằng node --test.
// Phần cuối là hàm đọc DB.
//
// Mọi tính toán ngày/giờ dùng giờ Việt Nam (UTC+7).
// =====================================================

const { completePrices } = require("../utils/seatUtils");

const DEFAULT_STANDARD_PRICE = 80000; // dùng khi chưa có bảng giá nào khớp
const VN_OFFSET_MS = 7 * 60 * 60 * 1000;

// "08:30" -> 510 ; "24:00" -> 1440
const toMinutes = (hhmm) => {
  const [h, m] = String(hhmm).split(":").map(Number);
  return h * 60 + m;
};

// Date -> { day: 0-6 (0 = CN), minutes: số phút từ 00:00, dateKey: "YYYY-MM-DD" } theo giờ VN
const vnParts = (date) => {
  const shifted = new Date(new Date(date).getTime() + VN_OFFSET_MS);
  return {
    day: shifted.getUTCDay(),
    minutes: shifted.getUTCHours() * 60 + shifted.getUTCMinutes(),
    dateKey: shifted.toISOString().slice(0, 10),
  };
};

const sameId = (a, b) => String(a) === String(b);

// Rule có áp dụng cho suất chiếu này không?
// ctx = { cinemaId, roomType, startTime }
const ruleMatches = (rule, ctx) => {
  if (rule.status && rule.status !== "active") return false;
  if (rule.cinemaId && !sameId(rule.cinemaId, ctx.cinemaId)) return false;
  if (rule.roomType && String(rule.roomType).toLowerCase() !== String(ctx.roomType || "").toLowerCase()) {
    return false;
  }

  const { day, minutes } = vnParts(ctx.startTime);
  if (Array.isArray(rule.daysOfWeek) && rule.daysOfWeek.length > 0 && !rule.daysOfWeek.includes(day)) {
    return false;
  }

  const from = toMinutes(rule.timeFrom || "00:00");
  const to = toMinutes(rule.timeTo || "24:00");
  if (from === to) return true;
  // Khung qua đêm, ví dụ 22:00 -> 02:00
  if (from > to) return minutes >= from || minutes < to;
  return minutes >= from && minutes < to;
};

// Rule càng "cụ thể" (có rạp, có loại phòng, có ngày) càng được ưu tiên khi cùng priority
const specificity = (rule) =>
  (rule.cinemaId ? 4 : 0) +
  (rule.roomType ? 2 : 0) +
  (Array.isArray(rule.daysOfWeek) && rule.daysOfWeek.length > 0 ? 1 : 0);

// Chọn rule thắng: priority cao nhất -> cụ thể nhất -> mới cập nhật nhất
const pickRule = (rules, ctx) => {
  const matched = rules.filter((rule) => ruleMatches(rule, ctx));
  if (matched.length === 0) return null;

  matched.sort((a, b) => {
    const byPriority = (b.priority || 0) - (a.priority || 0);
    if (byPriority !== 0) return byPriority;
    const bySpecific = specificity(b) - specificity(a);
    if (bySpecific !== 0) return bySpecific;
    return new Date(b.updatedAt || 0).getTime() - new Date(a.updatedAt || 0).getTime();
  });
  return matched[0];
};

// Trả về { standard, vip, couple, rule: { _id, name } | null }
const resolvePrices = (rules, ctx, fallbackStandard = DEFAULT_STANDARD_PRICE) => {
  const rule = pickRule(rules, ctx);
  if (!rule) {
    return { ...completePrices({ standard: fallbackStandard }), rule: null };
  }
  return {
    ...completePrices({
      standard: rule.standardPrice,
      vip: rule.vipPrice,
      couple: rule.couplePrice,
    }),
    rule: { _id: String(rule._id), name: rule.name },
  };
};

// ---------- Phần đọc DB ----------

// Tải các rule đang hoạt động (có thể giới hạn theo rạp: rule chung + rule của rạp đó)
const loadActiveRules = async (cinemaId) => {
  const PriceRule = require("../models/PriceRule");
  const filter = { status: "active" };
  if (cinemaId) filter.$or = [{ cinemaId: null }, { cinemaId }];
  return PriceRule.find(filter).lean();
};

module.exports = {
  DEFAULT_STANDARD_PRICE,
  toMinutes,
  vnParts,
  ruleMatches,
  pickRule,
  resolvePrices,
  loadActiveRules,
};
