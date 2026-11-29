// Test các hàm thuần của TV3 (không cần MongoDB / không cần cài thêm package).
// Chạy:  cd server && npm test
const test = require("node:test");
const assert = require("node:assert/strict");

const {
  generateSeats,
  layoutFromPattern,
  normalizeLayout,
  completePrices,
  buildShowtimeSeats,
  effectiveSeatStatus,
  seatSpan,
} = require("../utils/seatUtils");
const { ruleMatches, pickRule, resolvePrices, vnParts } = require("../services/pricingService");
const { SeatLockStore } = require("../utils/seatLocks");

// ---------------- Sơ đồ ghế ----------------

test("generateSeats: hàng thường, VIP và ghế đôi", () => {
  const seats = generateSeats({ rows: 3, seatsPerRow: 6, vipRows: ["B"], coupleRows: ["C"] });
  assert.equal(seats.filter((s) => s.row === "A").length, 6);
  assert.ok(seats.filter((s) => s.row === "B").every((s) => s.type === "vip"));

  const couples = seats.filter((s) => s.row === "C");
  assert.equal(couples.length, 3); // 6 cột -> 3 ghế đôi
  assert.deepEqual(couples.map((s) => s.col), [1, 3, 5]);
  assert.ok(couples.every((s) => s.type === "couple"));
});

test("layoutFromPattern: lối đi và ghế đôi chiếm 2 cột", () => {
  const seats = layoutFromPattern(["ss.ss", "vv.vv", "cc"]);
  assert.deepEqual(
    seats.filter((s) => s.row === "A").map((s) => [s.seatCode, s.col]),
    [["A1", 1], ["A2", 2], ["A3", 4], ["A4", 5]]
  );
  const rowC = seats.filter((s) => s.row === "C");
  assert.deepEqual(rowC.map((s) => [s.seatCode, s.col, s.type]), [["C1", 1, "couple"], ["C2", 3, "couple"]]);
});

test("normalizeLayout: tự đánh số lại theo cột, giữ lối đi", () => {
  const { seats, error } = normalizeLayout([
    { row: "A", col: 5, type: "standard" },
    { row: "A", col: 1, type: "vip" },
    { row: "A", col: 2, type: "standard" },
    { row: "B", col: 1, type: "couple" },
    { row: "B", col: 3, type: "couple" },
  ]);
  assert.equal(error, undefined);
  assert.deepEqual(
    seats.filter((s) => s.row === "A").map((s) => [s.seatCode, s.col, s.type]),
    [["A1", 1, "vip"], ["A2", 2, "standard"], ["A3", 5, "standard"]]
  );
  assert.deepEqual(seats.filter((s) => s.row === "B").map((s) => s.seatCode), ["B1", "B2"]);
});

test("normalizeLayout: báo lỗi khi ghế chồng nhau / sai dữ liệu", () => {
  // Ghế đôi ở cột 1 chiếm cột 1-2, ghế thường ở cột 2 là chồng lên
  assert.match(
    normalizeLayout([{ row: "A", col: 1, type: "couple" }, { row: "A", col: 2, type: "standard" }]).error,
    /chồng/
  );
  assert.ok(normalizeLayout([]).error);
  assert.ok(normalizeLayout([{ row: "1", col: 1 }]).error);
  assert.ok(normalizeLayout([{ row: "A", col: 0 }]).error);
  assert.ok(normalizeLayout([{ row: "A", col: 30, type: "couple" }]).error); // vượt cột tối đa
});

test("seatSpan: ghế đôi = 2 cột", () => {
  assert.equal(seatSpan("couple"), 2);
  assert.equal(seatSpan("vip"), 1);
});

test("completePrices + buildShowtimeSeats: giá theo loại ghế", () => {
  assert.deepEqual(completePrices({ standard: 80000 }), { standard: 80000, vip: 100000, couple: 176000 });
  assert.deepEqual(completePrices({ standard: 80000, vip: 120000, couple: 200000 }), {
    standard: 80000,
    vip: 120000,
    couple: 200000,
  });

  const seats = buildShowtimeSeats(layoutFromPattern(["sv", "c"]), 80000);
  assert.deepEqual(seats.map((s) => s.price), [80000, 100000, 176000]);
  assert.ok(seats.every((s) => s.status === "available" && s.col >= 1));
});

test("effectiveSeatStatus: ghế giữ quá hạn coi như trống", () => {
  const now = new Date("2026-01-01T10:00:00Z");
  assert.equal(effectiveSeatStatus({ status: "held", holdExpiresAt: new Date("2026-01-01T09:59:00Z") }, now), "available");
  assert.equal(effectiveSeatStatus({ status: "held", holdExpiresAt: new Date("2026-01-01T10:05:00Z") }, now), "held");
});

// ---------------- Bảng giá ----------------

// 2026-11-24 là Thứ Ba (VN). 19:00 VN = 12:00 UTC
const at = (dateKey, hhmm) => new Date(`${dateKey}T${hhmm}:00+07:00`);

test("vnParts: tính thứ/giờ theo giờ Việt Nam", () => {
  const parts = vnParts(at("2026-11-24", "23:30")); // 16:30 UTC nhưng vẫn là ngày 24 ở VN
  assert.equal(parts.day, 2); // Thứ Ba
  assert.equal(parts.minutes, 23 * 60 + 30);
  assert.equal(parts.dateKey, "2026-11-24");
});

const RULES = [
  { _id: "r1", name: "Giá mặc định", standardPrice: 80000, priority: 0 },
  { _id: "r2", name: "Cuối tuần", daysOfWeek: [0, 5, 6], standardPrice: 100000, priority: 5 },
  { _id: "r3", name: "Sáng sớm", timeFrom: "00:00", timeTo: "12:00", standardPrice: 60000, priority: 10 },
  { _id: "r4", name: "IMAX", roomType: "IMAX", standardPrice: 150000, priority: 10 },
  { _id: "r5", name: "Rạp A cuối tuần", cinemaId: "cinemaA", daysOfWeek: [6], standardPrice: 120000, priority: 5 },
];

test("pickRule: ưu tiên priority rồi tới rule cụ thể hơn", () => {
  const base = { cinemaId: "cinemaB", roomType: "2D" };

  // Thứ Ba 19:00 -> chỉ khớp "Giá mặc định"
  assert.equal(pickRule(RULES, { ...base, startTime: at("2026-11-24", "19:00") }).name, "Giá mặc định");
  // Thứ Bảy 19:00 -> "Cuối tuần" (priority 5) thắng "Giá mặc định"
  assert.equal(pickRule(RULES, { ...base, startTime: at("2026-11-28", "19:00") }).name, "Cuối tuần");
  // Thứ Bảy 09:00 -> "Sáng sớm" (priority 10) thắng "Cuối tuần" (5)
  assert.equal(pickRule(RULES, { ...base, startTime: at("2026-11-28", "09:00") }).name, "Sáng sớm");
  // Phòng IMAX thứ Ba 19:00 -> "IMAX"
  assert.equal(pickRule(RULES, { ...base, roomType: "IMAX", startTime: at("2026-11-24", "19:00") }).name, "IMAX");
  // Cùng priority 5: rule của rạp A (cụ thể hơn) thắng rule chung "Cuối tuần"
  assert.equal(
    pickRule(RULES, { cinemaId: "cinemaA", roomType: "2D", startTime: at("2026-11-28", "19:00") }).name,
    "Rạp A cuối tuần"
  );
});

test("ruleMatches: khung giờ [from, to) và khung qua đêm", () => {
  const rule = { timeFrom: "10:00", timeTo: "12:00" };
  const ctx = (hhmm) => ({ startTime: at("2026-11-24", hhmm) });
  assert.equal(ruleMatches(rule, ctx("10:00")), true);
  assert.equal(ruleMatches(rule, ctx("11:59")), true);
  assert.equal(ruleMatches(rule, ctx("12:00")), false);

  const night = { timeFrom: "22:00", timeTo: "02:00" };
  assert.equal(ruleMatches(night, ctx("23:00")), true);
  assert.equal(ruleMatches(night, ctx("01:00")), true);
  assert.equal(ruleMatches(night, ctx("12:00")), false);

  assert.equal(ruleMatches({ status: "inactive" }, ctx("11:00")), false);
});

test("resolvePrices: có rule thì dùng, không thì giá mặc định", () => {
  const withRule = resolvePrices(RULES, { cinemaId: "x", roomType: "2D", startTime: at("2026-11-28", "19:00") });
  assert.equal(withRule.standard, 100000);
  assert.equal(withRule.vip, 125000);
  assert.equal(withRule.couple, 220000);
  assert.equal(withRule.rule.name, "Cuối tuần");

  const none = resolvePrices([], { cinemaId: "x", roomType: "2D", startTime: at("2026-11-24", "19:00") });
  assert.equal(none.standard, 80000);
  assert.equal(none.rule, null);
});

// ---------------- Khóa ghế tạm (Socket.IO) ----------------

test("SeatLockStore: người khác không khóa được ghế đang bị khóa", () => {
  const store = new SeatLockStore({ ttlMs: 1000 });
  assert.equal(store.lock("st1", "A1", "u1").ok, true);
  assert.equal(store.lock("st1", "A1", "u2").ok, false);
  assert.equal(store.lock("st1", "A1", "u1").ok, true); // chính chủ khóa lại vẫn ok
  assert.deepEqual(store.list("st1", "u2"), ["A1"]);
  assert.deepEqual(store.list("st1", "u1"), []); // không tính khóa của chính mình

  assert.equal(store.unlock("st1", "A1", "u2"), false); // người khác không nhả hộ được
  assert.equal(store.unlock("st1", "A1", "u1"), true);
  assert.equal(store.lock("st1", "A1", "u2").ok, true);
});

test("SeatLockStore: tự hết hạn, nhả theo owner, forceUnlock", () => {
  let time = 0;
  const store = new SeatLockStore({ ttlMs: 1000, now: () => time });

  store.lock("st1", "A1", "u1");
  store.lock("st1", "A2", "u1");
  store.lock("st2", "B1", "u1");
  store.lock("st1", "A3", "u2");
  assert.equal(store.countByOwner("u1", "st1"), 2);

  // nhả theo owner trong 1 suất
  assert.deepEqual(store.releaseOwner("u1", "st1").map((x) => x.seatCode).sort(), ["A1", "A2"]);
  assert.deepEqual(store.list("st2"), ["B1"]);

  // forceUnlock khi ghế đã được giữ thật
  assert.deepEqual(store.forceUnlock("st1", ["A3", "A9"]), ["A3"]);

  // hết hạn
  time = 1500;
  assert.deepEqual(store.sweep(), [{ showtimeId: "st2", seatCode: "B1" }]);
  assert.equal(store.lock("st2", "B1", "u3").ok, true);
});
