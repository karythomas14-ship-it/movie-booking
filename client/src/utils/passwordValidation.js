export const PASSWORD_MIN_LENGTH = 8;

export function hasLetterAndNumber(password) {
  return (
    typeof password === "string" &&
    /[a-zA-Z]/.test(password) &&
    /[0-9]/.test(password)
  );
}

export function getPasswordChecks(password = "", confirmPassword = "") {
  const value = typeof password === "string" ? password : "";
  const confirm = typeof confirmPassword === "string" ? confirmPassword : "";

  return {
    minLength: value.length >= PASSWORD_MIN_LENGTH,
    hasLetterAndNumber: hasLetterAndNumber(value),
    matchesConfirm: confirm.length > 0 && value === confirm,
  };
}

export function validatePasswordStrength(password, label = "Mật khẩu") {
  if (!password || typeof password !== "string") {
    return `Vui lòng nhập ${label.toLowerCase()}`;
  }
  if (password.length < PASSWORD_MIN_LENGTH) {
    return `${label} phải có ít nhất ${PASSWORD_MIN_LENGTH} ký tự`;
  }
  if (!hasLetterAndNumber(password)) {
    return `${label} phải bao gồm cả chữ cái và chữ số`;
  }
  return "";
}

export function validatePasswordMatch(
  password = "",
  confirmPassword = "",
  emptyMessage = "Vui lòng xác nhận lại mật khẩu"
) {
  if (!confirmPassword) {
    return emptyMessage;
  }
  if (confirmPassword !== password) {
    return "Mật khẩu xác nhận không trùng khớp";
  }
  return "";
}
