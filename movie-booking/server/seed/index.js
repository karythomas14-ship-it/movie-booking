// =====================================================
// [NHÓM TRƯỞNG] Nạp TOÀN BỘ dữ liệu mẫu bằng 1 lệnh:
//
//     cd server && npm run seed
//
// Mỗi thành viên tạo file seed của mình trong thư mục này (cùng cấp file này),
// rồi nhóm trưởng thêm tên file vào mảng SEED_FILES bên dưới theo đúng thứ tự.
// File nào chưa có sẽ được bỏ qua (có cảnh báo), không làm hỏng cả quá trình.
//
// Quy ước mỗi file seed: tự kết nối DB, làm mới dữ liệu của mình, rồi tự ngắt kết nối
// (giống seed/mockSeed.js), và chạy lại nhiều lần vẫn an toàn.
// =====================================================
const path = require("path");
const fs = require("fs");
const { spawnSync } = require("child_process");

// Thứ tự quan trọng: dữ liệu phía sau cần dữ liệu phía trước.
const SEED_FILES = [
  "seedTV1.js", // TV1: tài khoản admin/staff/user mẫu, banner, khuyến mãi, tin tức
  "seedTV2.js", // TV2: 3-5 rạp, 10-15 phim (poster + trailer)
  "seedTV3.js", // TV3: 2-3 phòng mỗi rạp, suất chiếu 7 ngày tới (cần rạp + phim của TV2)
  "seedTV4.js", // TV4: combo bắp nước, mã giảm giá
  // "mockSeed.js", // dữ liệu mẫu tạm thời lúc đầu - bỏ comment nếu chưa có seedTV2/TV3
];

let failed = false;
for (const file of SEED_FILES) {
  const full = path.join(__dirname, file);
  if (!fs.existsSync(full)) {
    console.warn(`⚠ Bỏ qua ${file} (chưa có file)`);
    continue;
  }
  console.log(`\n▶ Đang chạy ${file} ...`);
  const result = spawnSync(process.execPath, [full], { stdio: "inherit", cwd: path.join(__dirname, "..") });
  if (result.status !== 0) {
    console.error(`✖ ${file} bị lỗi - dừng nạp dữ liệu.`);
    failed = true;
    break;
  }
}
console.log(failed ? "\nNạp dữ liệu THẤT BẠI." : "\n✔ Nạp dữ liệu mẫu xong.");
process.exit(failed ? 1 : 0);
