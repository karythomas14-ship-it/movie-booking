const PASSWORD_MIN_LENGTH = 8;

const hasLetterAndNumber = (password) =>
  typeof password === "string" &&
  /[a-zA-Z]/.test(password) &&
  /[0-9]/.test(password);

const validatePasswordStrength = (password, label = "Mật khẩu") => {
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
};

module.exports = {
  PASSWORD_MIN_LENGTH,
  hasLetterAndNumber,
  validatePasswordStrength,
};
