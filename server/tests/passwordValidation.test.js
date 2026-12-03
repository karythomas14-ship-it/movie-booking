// Test quy tắc kiểm tra mật khẩu ở Backend (không cần kết nối MongoDB).
// Chạy: cd server && node --test tests/passwordValidation.test.js
const test = require("node:test");
const assert = require("node:assert/strict");

const {
  PASSWORD_MIN_LENGTH,
  hasLetterAndNumber,
  validatePasswordStrength,
} = require("../utils/passwordValidator");
const User = require("../models/User");
const { register, resetPassword } = require("../controllers/authController");
const { changePassword } = require("../controllers/userController");

const createMockRes = () => {
  const res = {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
  return res;
};

test("validatePasswordStrength: từ chối mật khẩu không hợp lệ và chấp nhận mật khẩu đủ chuẩn", () => {
  assert.equal(PASSWORD_MIN_LENGTH, 8);

  // Các trường hợp không hợp lệ
  assert.notEqual(validatePasswordStrength("12345678"), "");
  assert.notEqual(validatePasswordStrength("abcdefgh"), "");
  assert.notEqual(validatePasswordStrength("abc123"), "");
  assert.notEqual(validatePasswordStrength(""), "");
  assert.notEqual(validatePasswordStrength(null), "");
  assert.notEqual(validatePasswordStrength("!@#$%^&*"), "");
  assert.notEqual(validatePasswordStrength("1234567!"), "");
  assert.notEqual(validatePasswordStrength("abcdefg!"), "");

  assert.equal(hasLetterAndNumber("12345678"), false);
  assert.equal(hasLetterAndNumber("abcdefgh"), false);

  // Các trường hợp hợp lệ
  assert.equal(validatePasswordStrength("abc12345"), "");
  assert.equal(validatePasswordStrength("Movie2026"), "");
  assert.equal(validatePasswordStrength("Movie@2026"), "");
  assert.equal(hasLetterAndNumber("abc12345"), true);
  assert.equal(hasLetterAndNumber("Movie2026"), true);
});

test("User schema validation: chặn mật khẩu yếu khi tạo mới và vẫn tương thích tài khoản cũ", async () => {
  const baseUser = {
    fullName: "Nguyen Van A",
    email: "user@example.com",
  };

  for (const weakPw of ["12345678", "abcdefgh", "abc123"]) {
    const doc = new User({ ...baseUser, password: weakPw });
    await assert.rejects(
      () => doc.validate(),
      (err) => Boolean(err?.errors?.password),
      `Phải từ chối mật khẩu "${weakPw}"`
    );
  }

  for (const strongPw of ["abc12345", "Movie2026"]) {
    const doc = new User({ ...baseUser, password: strongPw });
    await doc.validate();
  }

  // Giả lập tài khoản cũ được lấy từ DB (select: false) và chỉ cập nhật fullName
  const existingDoc = User.hydrate(
    {
      _id: "507f1f77bcf86cd799439011",
      fullName: "Old User",
      email: "old@example.com",
    },
    { password: 0 }
  );
  existingDoc.fullName = "Old User Updated";
  await existingDoc.validate();

  // Giả lập tài khoản cũ được lấy với +password (hash không sửa đổi)
  const existingWithHash = User.hydrate({
    _id: "507f1f77bcf86cd799439011",
    fullName: "Old User",
    email: "old@example.com",
    password: "$2b$10$legacyhashwithoutmodifyingpasswordfield",
  });
  existingWithHash.fullName = "Old User Updated";
  await existingWithHash.validate();
});

test("authController.register: từ chối mật khẩu yếu / lệch xác nhận trước khi truy vấn DB", async (t) => {
  const origFindOne = User.findOne;
  const origCreate = User.create;
  let dbCalled = false;

  User.findOne = async () => {
    dbCalled = true;
    return null;
  };
  User.create = async (payload) => {
    dbCalled = true;
    return { _id: "u1", ...payload, points: 0, createdAt: new Date(), updatedAt: new Date() };
  };

  t.after(() => {
    User.findOne = origFindOne;
    User.create = origCreate;
  });

  const invalidCases = [
    { password: "12345678", confirmPassword: "12345678" },
    { password: "abcdefgh", confirmPassword: "abcdefgh" },
    { password: "abc123", confirmPassword: "abc123" },
    { password: "abc12345", confirmPassword: "abc12346" },
  ];

  for (const item of invalidCases) {
    dbCalled = false;
    const res = createMockRes();
    await register(
      {
        body: {
          fullName: "Tester",
          email: "tester@example.com",
          phone: "0987654321",
          ...item,
        },
      },
      res
    );
    assert.equal(res.statusCode, 400);
    assert.equal(res.body.success, false);
    assert.equal(dbCalled, false, "Không được gọi DB khi mật khẩu/xác nhận không hợp lệ");
  }

  for (const validPw of ["abc12345", "Movie2026"]) {
    const res = createMockRes();
    await register(
      {
        body: {
          fullName: "Tester",
          email: "tester@example.com",
          phone: "0987654321",
          password: validPw,
          confirmPassword: validPw,
        },
      },
      res
    );
    assert.equal(res.statusCode, 201);
    assert.equal(res.body.success, true);
  }
});

test("authController.resetPassword & userController.changePassword: áp dụng cùng quy tắc mật khẩu", async (t) => {
  const origFindOne = User.findOne;
  const origFindById = User.findById;
  let dbCalled = false;

  User.findOne = () => {
    dbCalled = true;
    return { select: async () => null };
  };
  User.findById = () => {
    dbCalled = true;
    return { select: async () => null };
  };

  t.after(() => {
    User.findOne = origFindOne;
    User.findById = origFindById;
  });

  for (const weakPw of ["12345678", "abcdefgh", "abc123"]) {
    dbCalled = false;
    const resetRes = createMockRes();
    await resetPassword(
      {
        body: {
          token: "some-token",
          password: weakPw,
          confirmPassword: weakPw,
        },
      },
      resetRes
    );
    assert.equal(resetRes.statusCode, 400);
    assert.equal(resetRes.body.success, false);
    assert.equal(dbCalled, false);

    dbCalled = false;
    const changeRes = createMockRes();
    await changePassword(
      {
        user: { _id: "507f1f77bcf86cd799439011" },
        body: {
          currentPassword: "OldPassword1",
          newPassword: weakPw,
          confirmPassword: weakPw,
        },
      },
      changeRes
    );
    assert.equal(changeRes.statusCode, 400);
    assert.equal(changeRes.body.success, false);
    assert.equal(dbCalled, false);
  }
});
