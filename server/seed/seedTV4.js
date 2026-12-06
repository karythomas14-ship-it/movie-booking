// TV4
// Nạp dữ liệu mẫu (combo, voucher, đơn mẫu) để demo có số liệu ngay
const dns = require("node:dns");
const dotenv = require("dotenv");
const mongoose = require("mongoose");

dotenv.config();
try {
  dns.setServers(["8.8.8.8", "1.1.1.1"]);
} catch {
  // Bỏ qua nếu hệ điều hành không cho phép đổi DNS cục bộ
}

const Combo = require("../models/Combo");
const Voucher = require("../models/Voucher");
const Booking = require("../models/Booking");
const Payment = require("../models/Payment");
const Showtime = require("../models/Showtime");
const User = require("../models/User");
const { releaseSeats } = require("../services/bookingService");
const { calculateDiscount } = require("../services/voucherService");

const DAY_MS = 24 * 60 * 60 * 1000;
const POINTS_AMOUNT_UNIT = Number(process.env.POINTS_AMOUNT_UNIT) || 10000;
const SEED_ID_PREFIX = "6a7e5d4e0000000000000";
const SEED_TXN_PREFIX = "SEED-TXN-";

const COMBOS = [
  { name: "Combo Solo", description: "1 bắp ngọt vừa + 1 nước ngọt vừa", price: 79000, category: "combo", sortOrder: 1 },
  { name: "Combo Couple", description: "1 bắp ngọt lớn + 2 nước ngọt vừa", price: 129000, category: "combo", sortOrder: 2 },
  { name: "Combo Family", description: "2 bắp ngọt lớn + 4 nước ngọt vừa", price: 229000, category: "combo", sortOrder: 3 },
  { name: "Bắp Phô Mai", description: "Bắp rang bơ vị phô mai size lớn", price: 69000, category: "popcorn", sortOrder: 4 },
  { name: "Bắp Ngọt Lớn", description: "Bắp rang bơ vị ngọt size lớn", price: 59000, category: "popcorn", sortOrder: 5 },
  { name: "Nước Ngọt Lớn", description: "Pepsi / 7Up / Mirinda size lớn", price: 39000, category: "drink", sortOrder: 6 },
  { name: "Trà Đào Cam Sả", description: "Trà đào cam sả mát lạnh", price: 49000, category: "drink", sortOrder: 7 },
  { name: "Snack Khoai Tây", description: "Khoai tây chiên giòn", price: 35000, category: "snack", sortOrder: 8 },
];

const now = Date.now();

const VOUCHERS = [
  {
    code: "WELCOME10",
    description: "Giảm 10% tối đa 30.000đ cho đơn từ 100.000đ",
    discountType: "percent",
    discountValue: 10,
    maxDiscount: 30000,
    minOrderAmount: 100000,
    startsAt: new Date(now - 30 * DAY_MS),
    expiresAt: new Date(now + 180 * DAY_MS),
    usageLimit: 0,
    perUserLimit: 1,
    isActive: true,
  },
  {
    code: "GIAM20K",
    description: "Giảm 20.000đ cho đơn từ 120.000đ",
    discountType: "fixed",
    discountValue: 20000,
    maxDiscount: 0,
    minOrderAmount: 120000,
    startsAt: new Date(now - 30 * DAY_MS),
    expiresAt: new Date(now + 90 * DAY_MS),
    usageLimit: 0,
    perUserLimit: 0,
    isActive: true,
  },
  {
    code: "WEEKEND15",
    description: "Giảm 15% tối đa 50.000đ cho đơn từ 150.000đ",
    discountType: "percent",
    discountValue: 15,
    maxDiscount: 50000,
    minOrderAmount: 150000,
    startsAt: new Date(now - 7 * DAY_MS),
    expiresAt: new Date(now + 60 * DAY_MS),
    usageLimit: 200,
    perUserLimit: 3,
    isActive: true,
  },
  {
    code: "VIP50K",
    description: "Giảm 50.000đ cho đơn từ 300.000đ (số lượng có hạn)",
    discountType: "fixed",
    discountValue: 50000,
    maxDiscount: 0,
    minOrderAmount: 300000,
    startsAt: new Date(now - 7 * DAY_MS),
    expiresAt: new Date(now + 30 * DAY_MS),
    usageLimit: 100,
    perUserLimit: 1,
    isActive: true,
  },
  {
    code: "HETHAN05",
    description: "Mã mẫu đã hết hạn để thử trạng thái hết hạn",
    discountType: "percent",
    discountValue: 5,
    maxDiscount: 10000,
    minOrderAmount: 0,
    startsAt: new Date(now - 90 * DAY_MS),
    expiresAt: new Date(now - 10 * DAY_MS),
    usageLimit: 0,
    perUserLimit: 1,
    isActive: true,
  },
  {
    code: "TAMNGUNG",
    description: "Mã mẫu đang tắt để thử trạng thái ngừng áp dụng",
    discountType: "fixed",
    discountValue: 10000,
    maxDiscount: 0,
    minOrderAmount: 0,
    startsAt: null,
    expiresAt: null,
    usageLimit: 0,
    perUserLimit: 1,
    isActive: false,
  },
];

const PLAN = [
  { slot: 0, seats: 2, daysAgo: 0, combos: [["Combo Couple", 1]], voucher: "WELCOME10", status: "confirmed", method: "vnpay" },
  { slot: 0, seats: 3, daysAgo: 1, combos: [["Combo Family", 1]], voucher: "", status: "confirmed", method: "vnpay" },
  { slot: 1, seats: 2, daysAgo: 1, combos: [["Combo Solo", 2]], voucher: "GIAM20K", status: "confirmed", method: "mock" },
  { slot: 0, seats: 4, daysAgo: 2, combos: [["Combo Family", 1], ["Nước Ngọt Lớn", 2]], voucher: "WEEKEND15", status: "confirmed", method: "vnpay" },
  { slot: 2, seats: 2, daysAgo: 3, combos: [], voucher: "", status: "confirmed", method: "mock" },
  { slot: 1, seats: 2, daysAgo: 4, combos: [["Combo Couple", 1]], voucher: "", status: "confirmed", method: "vnpay" },
  { slot: 3, seats: 1, daysAgo: 5, combos: [["Bắp Phô Mai", 1]], voucher: "", status: "confirmed", method: "mock" },
  { slot: 0, seats: 2, daysAgo: 6, combos: [["Snack Khoai Tây", 2]], voucher: "", status: "confirmed", method: "vnpay" },
  { slot: 2, seats: 3, daysAgo: 8, combos: [["Combo Family", 1]], voucher: "VIP50K", status: "confirmed", method: "vnpay" },
  { slot: 1, seats: 2, daysAgo: 10, combos: [["Trà Đào Cam Sả", 2]], voucher: "", status: "confirmed", method: "mock" },
  { slot: 0, seats: 2, daysAgo: 0, combos: [["Combo Solo", 1]], voucher: "", status: "confirmed", method: "vnpay", checkedIn: true },
  { slot: 1, seats: 2, daysAgo: 2, combos: [["Combo Couple", 1]], voucher: "", status: "cancelled", method: "vnpay", refunded: true },
  { slot: 0, seats: 3, daysAgo: 7, combos: [], voucher: "", status: "cancelled", method: "mock", refunded: true },
  { slot: 2, seats: 2, daysAgo: 3, combos: [["Bắp Ngọt Lớn", 1]], voucher: "", status: "expired", method: "vnpay" },
];

const seedId = (index) => new mongoose.Types.ObjectId(`${SEED_ID_PREFIX}${String(index + 1).padStart(3, "0")}`);

const clearPreviousSeed = async () => {
  const ids = PLAN.map((_, index) => seedId(index));
  const previous = await Booking.find({ _id: { $in: ids } }).select("_id showtimeId seats");
  for (const booking of previous) await releaseSeats(booking);
  await Booking.deleteMany({ _id: { $in: ids } });
  await Payment.deleteMany({ transactionCode: new RegExp(`^${SEED_TXN_PREFIX}`) });
};

const upsertCombos = async () => {
  const byName = new Map();
  for (const combo of COMBOS) {
    const saved = await Combo.findOneAndUpdate(
      { name: combo.name },
      { $set: { ...combo, isActive: true } },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    byName.set(saved.name, saved);
  }
  return byName;
};

const upsertVouchers = async (usageByCode) => {
  const byCode = new Map();
  for (const voucher of VOUCHERS) {
    const saved = await Voucher.findOneAndUpdate(
      { code: voucher.code },
      { $set: { ...voucher, usedCount: usageByCode.get(voucher.code) || 0 } },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    byCode.set(saved.code, saved);
  }
  return byCode;
};

const findCustomers = async () => {
  const customers = await User.find({ role: "user", status: "active" }).limit(5);
  if (customers.length > 0) return customers;
  const created = await User.create({
    fullName: "Khách Hàng Mẫu TV4",
    email: "khachhang.tv4@example.com",
    password: process.env.SEED_USER_PASSWORD || "Password123",
    phone: "0900000004",
  }).catch(() => User.findOne({ email: "khachhang.tv4@example.com" }));
  return created ? [created] : [];
};

const pickShowtimeSlots = async () => {
  const showtimes = await Showtime.find({ status: "active", startTime: { $gt: new Date() } })
    .sort({ startTime: 1 })
    .limit(300);
  const byMovie = new Map();
  showtimes.forEach((showtime) => {
    const key = String(showtime.movieId);
    if (!byMovie.has(key)) byMovie.set(key, []);
    byMovie.get(key).push(showtime);
  });
  const slots = [...byMovie.values()].slice(0, 6);
  return slots;
};

const takeSeats = (showtime, count, usedCodes) => {
  const picked = [];
  for (const seat of showtime.seats) {
    if (picked.length === count) break;
    if (seat.status !== "available" || usedCodes.has(seat.seatCode)) continue;
    picked.push(seat);
  }
  picked.forEach((seat) => usedCodes.add(seat.seatCode));
  return picked;
};

const buildBookings = ({ plan, slots, customers, comboMap, voucherMap }) => {
  const usedByShowtime = new Map();
  const drafts = [];

  plan.forEach((entry, index) => {
    const slot = slots[entry.slot % slots.length];
    const showtime = slot[(index + entry.slot) % slot.length];
    const key = String(showtime._id);
    if (!usedByShowtime.has(key)) usedByShowtime.set(key, new Set());

    const seats = takeSeats(showtime, entry.seats, usedByShowtime.get(key));
    if (seats.length === 0) return;

    const comboLines = entry.combos
      .map(([name, quantity]) => {
        const combo = comboMap.get(name);
        return combo ? { comboId: combo._id, name: combo.name, price: combo.price, quantity } : null;
      })
      .filter(Boolean);

    const seatTotal = seats.reduce((sum, seat) => sum + seat.price, 0);
    const comboTotal = comboLines.reduce((sum, line) => sum + line.price * line.quantity, 0);
    const subtotal = seatTotal + comboTotal;

    const voucher = entry.voucher ? voucherMap.get(entry.voucher) : null;
    const applicable = voucher && subtotal >= voucher.minOrderAmount;
    const discountAmount = applicable ? calculateDiscount(voucher, subtotal) : 0;
    const totalAmount = subtotal - discountAmount;

    const createdAt = new Date(Date.now() - entry.daysAgo * DAY_MS - (index % 5) * 37 * 60 * 1000);
    const customer = customers[index % customers.length];
    const confirmed = entry.status === "confirmed";
    const refunded = Boolean(entry.refunded);

    drafts.push({
      entry,
      showtime,
      seatCodes: seats.map((seat) => seat.seatCode),
      booking: {
        _id: seedId(index),
        userId: customer._id,
        showtimeId: showtime._id,
        seats: seats.map((seat) => seat.seatCode),
        totalAmount,
        combos: comboLines,
        voucherCode: applicable ? voucher.code : "",
        discountAmount,
        pointsEarned: confirmed ? Math.floor(totalAmount / POINTS_AMOUNT_UNIT) : 0,
        status: entry.status,
        expiresAt: new Date(createdAt.getTime() + 10 * 60 * 1000),
        checkedInAt: entry.checkedIn ? new Date(createdAt.getTime() + 60 * 60 * 1000) : null,
        cancelReason: entry.status === "cancelled" ? "Khách yêu cầu hủy vé" : "",
        cancelledAt: entry.status === "cancelled" ? new Date(createdAt.getTime() + 3 * 60 * 60 * 1000) : null,
        refundedAmount: refunded ? totalAmount : 0,
        refundedAt: refunded ? new Date(createdAt.getTime() + 3 * 60 * 60 * 1000) : null,
        createdAt,
        updatedAt: createdAt,
      },
      payment:
        confirmed || refunded
          ? {
              bookingId: seedId(index),
              userId: customer._id,
              amount: totalAmount,
              method: entry.method,
              status: refunded ? "refunded" : "success",
              transactionCode: `${SEED_TXN_PREFIX}${String(index + 1).padStart(4, "0")}`,
              gatewayTransactionNo: entry.method === "vnpay" ? `1400${String(index + 1).padStart(4, "0")}` : "",
              bankCode: entry.method === "vnpay" ? "NCB" : "",
              responseCode: entry.method === "vnpay" ? "00" : "",
              paidAt: new Date(createdAt.getTime() + 2 * 60 * 1000),
              refundedAt: refunded ? new Date(createdAt.getTime() + 3 * 60 * 60 * 1000) : null,
              createdAt: new Date(createdAt.getTime() + 60 * 1000),
              updatedAt: new Date(createdAt.getTime() + 2 * 60 * 1000),
            }
          : null,
    });
  });

  return drafts;
};

const countVoucherUsage = (drafts) => {
  const usage = new Map();
  drafts.forEach(({ booking }) => {
    if (!booking.voucherCode || booking.status !== "confirmed") return;
    usage.set(booking.voucherCode, (usage.get(booking.voucherCode) || 0) + 1);
  });
  return usage;
};

(async () => {
  await mongoose.connect(process.env.MONGO_URI);

  await clearPreviousSeed();
  const comboMap = await upsertCombos();
  let voucherMap = await upsertVouchers(new Map());

  const customers = await findCustomers();
  const slots = await pickShowtimeSlots();

  let drafts = [];
  if (customers.length === 0 || slots.length === 0) {
    console.warn(
      "Bỏ qua đơn đặt vé mẫu vì chưa có người dùng hoặc suất chiếu (hãy chạy seed của TV1, TV2, TV3 trước)"
    );
  } else {
    drafts = buildBookings({ plan: PLAN, slots, customers, comboMap, voucherMap });
    voucherMap = await upsertVouchers(countVoucherUsage(drafts));

    for (const draft of drafts) {
      await Booking.collection.insertOne(draft.booking);
      if (draft.payment) await Payment.collection.insertOne(draft.payment);
      if (draft.booking.status === "confirmed") {
        await Showtime.updateOne(
          { _id: draft.showtime._id },
          {
            $set: {
              "seats.$[s].status": "booked",
              "seats.$[s].bookingId": draft.booking._id,
              "seats.$[s].holdExpiresAt": null,
            },
          },
          { arrayFilters: [{ "s.seatCode": { $in: draft.seatCodes } }] }
        );
      }
    }
  }

  const confirmedCount = drafts.filter((d) => d.booking.status === "confirmed").length;
  console.log(
    `Xong TV4: ${comboMap.size} combo, ${VOUCHERS.length} mã giảm giá, ${drafts.length} đơn đặt vé mẫu (${confirmedCount} đơn đã thanh toán).`
  );
  await mongoose.disconnect();
})().catch((error) => {
  console.error("Seed TV4 lỗi:", error.message);
  process.exit(1);
});
