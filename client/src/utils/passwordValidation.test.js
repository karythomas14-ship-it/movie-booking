// Test hàm kiểm tra mật khẩu Frontend (ESM).
// Chạy: cd client && node --test src/utils/passwordValidation.test.js
import test from "node:test";
import assert from "node:assert/strict";

import {
  getPasswordChecks,
  validatePasswordMatch,
  validatePasswordStrength,
} from "./passwordValidation.js";

test("getPasswordChecks: cập nhật trực tiếp trạng thái các tiêu chí khi người dùng nhập", () => {
  assert.deepEqual(getPasswordChecks("12345678", "12345678"), {
    minLength: true,
    hasLetterAndNumber: false,
    matchesConfirm: true,
  });

  assert.deepEqual(getPasswordChecks("abcdefgh", "abcdefgh"), {
    minLength: true,
    hasLetterAndNumber: false,
    matchesConfirm: true,
  });

  assert.deepEqual(getPasswordChecks("abc123", "abc123"), {
    minLength: false,
    hasLetterAndNumber: true,
    matchesConfirm: true,
  });

  assert.deepEqual(getPasswordChecks("abc12345", "abc12346"), {
    minLength: true,
    hasLetterAndNumber: true,
    matchesConfirm: false,
  });

  assert.deepEqual(getPasswordChecks("Movie2026", "Movie2026"), {
    minLength: true,
    hasLetterAndNumber: true,
    matchesConfirm: true,
  });
});

test("validatePasswordStrength & validatePasswordMatch: từ chối mật khẩu yếu / lệch xác nhận, chấp nhận mật khẩu đạt chuẩn", () => {
  assert.notEqual(validatePasswordStrength("12345678"), "");
  assert.notEqual(validatePasswordStrength("abcdefgh"), "");
  assert.notEqual(validatePasswordStrength("abc123"), "");
  assert.equal(validatePasswordStrength("abc12345"), "");
  assert.equal(validatePasswordStrength("Movie2026"), "");

  assert.notEqual(validatePasswordMatch("Movie2026", ""), "");
  assert.notEqual(validatePasswordMatch("Movie2026", "Movie2025"), "");
  assert.equal(validatePasswordMatch("Movie2026", "Movie2026"), "");
});
