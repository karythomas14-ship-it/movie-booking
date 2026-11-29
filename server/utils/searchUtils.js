const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Nhóm ký tự tiếng Việt: gõ "mai" vẫn tìm được "Mái", "Mãi"...
const GROUPS = {
  a: "aàáạảãâầấậẩẫăằắặẳẵ",
  e: "eèéẹẻẽêềếệểễ",
  i: "iìíịỉĩ",
  o: "oòóọỏõôồốộổỗơờớợởỡ",
  u: "uùúụủũưừứựửữ",
  y: "yỳýỵỷỹ",
  d: "dđ",
};

const stripAccents = (s) =>
  String(s)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D");

// Regex tìm "gần đúng": không phân biệt hoa/thường và dấu tiếng Việt, đã escape ký tự đặc biệt.
const buildLooseRegex = (input) => {
  const base = stripAccents(String(input).trim().toLowerCase());
  const source = [...base]
    .map((ch) => {
      const group = GROUPS[ch];
      return group ? `[${group}${group.toUpperCase()}]` : escapeRegex(ch);
    })
    .join("");
  return new RegExp(source, "i");
};

module.exports = { escapeRegex, stripAccents, buildLooseRegex };
