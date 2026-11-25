/**
 * [TV1 - DỮ LIỆU MẪU AN TOÀN]
 * File: server/seed/seedTV1.js
 * Tương thích với: server/seed/index.js
 *
 * Nguyên tắc an toàn:
 * 1. KHÔNG sử dụng deleteMany({}) trên bất kỳ collection nào.
 * 2. KHÔNG hardcode mật khẩu trong source code (đọc từ biến môi trường SEED_DEFAULT_PASSWORD).
 * 3. Sử dụng upsert có kiểm soát, chỉ thao tác trên các bản ghi mẫu có email/title định danh riêng và cờ isSeed: true.
 * 4. Kiểm tra cờ xác nhận môi trường (ALLOW_TV1_SEED=true hoặc tham số --confirm) trước khi ghi vào MongoDB Atlas chung.
 * 5. Luôn đóng kết nối mongoose trong khối finally và trả về exit code chuẩn.
 */

const crypto = require("node:crypto");
const dns = require("node:dns");
const dotenv = require("dotenv");
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

dotenv.config();

const User = require("../models/User");
const Banner = require("../models/Banner");
const Promotion = require("../models/Promotion");
const News = require("../models/News");
const Faq = require("../models/Faq");

const DEFAULT_BANNERS = [
  {
    title: "Trải Nghiệm Điện Ảnh Đỉnh Cao Chuẩn Dolby Atmos",
    subtitle:
      "Hệ thống phòng chiếu màn hình cong cực đại, âm thanh vòm sống động và ghế VIP Sweetbox êm ái. Đặt vé trực tuyến chọn ngay vị trí trung tâm rạp.",
    badge: "★ BOM TẤN ĐANG CHIẾU",
    imageUrl:
      "https://placehold.co/1280x560/120709/e50914?text=DOLBY+ATMOS+CINEMA",
    linkUrl: "/movies",
    ctaText: "Khám phá phim ngay",
    order: 1,
    isActive: true,
  },
  {
    title: "Thẻ Thành Viên M'Friends – Tích Điểm Mỗi Lần Ra Rạp",
    subtitle:
      "Đăng ký tài khoản miễn phí, nhận ngay điểm thưởng sau mỗi giao dịch đặt vé thành công và nâng hạng M'VIP / M'Diamond với nhiều quyền lợi ưu tiên.",
    badge: "★ ĐẶC QUYỀN THÀNH VIÊN",
    imageUrl:
      "https://placehold.co/1280x560/0b0b0e/ff1f2d?text=M%27FRIENDS+MEMBERSHIP",
    linkUrl: "/register",
    ctaText: "Đăng ký thành viên",
    order: 2,
    isActive: true,
  },
  {
    title: "Vé Điện Tử QR – Vào Rạp Nhanh Không Cần Xếp Hàng",
    subtitle:
      "Chọn rạp, chọn suất chiếu và giữ ghế trực quan theo thời gian thực. Nhận mã vé QR tức thì trong hồ sơ cá nhân.",
    badge: "★ ĐẶT VÉ TRỰC TUYẾN",
    imageUrl:
      "https://placehold.co/1280x560/14080a/e50914?text=QR+E-TICKET+EXPRESS",
    linkUrl: "/showtimes",
    ctaText: "Xem lịch chiếu hôm nay",
    order: 3,
    isActive: true,
  },
];

const DEFAULT_PROMOTIONS = [
  {
    title: "Thứ 3 Vui Vẻ – Happy Tuesday Đồng Giá Vé 2D",
    summary:
      "Ưu đãi đặc biệt mỗi Thứ 3 hàng tuần dành cho mọi thành viên M'Friends khi đặt vé trực tuyến trên hệ thống Movie Booking.",
    content:
      "Áp dụng cho tất cả các suất chiếu 2D tiêu chuẩn vào ngày Thứ 3 hàng tuần tại toàn bộ cụm rạp trên hệ thống. Thành viên đăng nhập tài khoản trước khi chọn ghế để được hưởng quyền lợi tích điểm M'Friends.",
    imageUrl:
      "https://placehold.co/640x360/16080b/e50914?text=HAPPY+TUESDAY+2D",
    tag: "Ưu đãi hàng tuần",
    startDate: "2026-01-01T00:00:00.000Z",
    endDate: "2027-12-31T23:59:59.000Z",
    isActive: true,
  },
  {
    title: "Đặc Quyền Học Sinh – Sinh Viên U22",
    summary:
      "Giá vé ưu đãi cho khán giả dưới 22 tuổi hoặc xuất trình thẻ Học sinh – Sinh viên khi vào rạp các ngày Thứ 2 đến Thứ 6.",
    content:
      "Chương trình dành riêng cho khán giả U22 và học sinh, sinh viên. Vui lòng mang theo CCCD hoặc thẻ HSSV còn hiệu lực khi soát vé QR tại quầy để nhân viên xác nhận.",
    imageUrl:
      "https://placehold.co/640x360/101014/ff1f2d?text=U22+STUDENT+DEAL",
    tag: "U22 / Sinh viên",
    startDate: "2026-01-01T00:00:00.000Z",
    endDate: "2027-12-31T23:59:59.000Z",
    isActive: true,
  },
  {
    title: "Tích Điểm M'Friends – Nâng Hạng M'VIP & M'Diamond",
    summary:
      "Mỗi giao dịch đặt vé trực tuyến thành công đều được cộng điểm tự động vào hồ sơ cá nhân để nâng hạng thẻ thành viên.",
    content:
      "Thành viên đăng ký tài khoản miễn phí trên website sẽ tự động sở hữu thẻ M'Friends. Khi đạt mốc 100 điểm sẽ nâng hạng M'VIP và đạt 500 điểm nâng hạng M'Diamond.",
    imageUrl:
      "https://placehold.co/640x360/180a0d/e50914?text=M%27VIP+REWARDS",
    tag: "Thành viên M'Friends",
    startDate: "2026-01-01T00:00:00.000Z",
    endDate: "2027-12-31T23:59:59.000Z",
    isActive: true,
  },
];

const DEFAULT_NEWS = [
  {
    title: "Công Nghệ Phòng Chiếu Dolby Atmos & Màn Hình Laser 4K Thế Hệ Mới",
    summary:
      "Tìm hiểu cách hệ thống âm thanh vòm đa chiều Dolby Atmos kết hợp máy chiếu Laser 4K mang lại chiều sâu hình ảnh và âm thanh chân thực tại rạp.",
    content:
      "Hệ thống phòng chiếu tiêu chuẩn quốc tế tại Movie Booking được trang bị âm thanh Dolby Atmos với hàng chục kênh loa độc lập bố trí quanh khán phòng và trên trần.\n\nKhi kết hợp cùng máy chiếu Laser 4K có độ tương phản cao, từng khung hình hành động và hiệu ứng ánh sáng đều trở nên sắc nét ở mọi vị trí ghế ngồi trong rạp.",
    thumbnail:
      "https://placehold.co/640x380/140709/e50914?text=DOLBY+ATMOS+4K+LASER",
    category: "Công nghệ rạp",
    author: "Ban biên tập Movie Booking",
    status: "published",
    publishedAt: "2026-11-15T09:00:00.000Z",
  },
  {
    title: "Bí Quyết Chọn Vị Trí Ghế Đẹp Nhất Trong Phòng Chiếu IMAX & 2D",
    summary:
      "Vị trí trung tâm cách màn hình khoảng 2/3 chiều sâu phòng chiếu luôn là tọa độ vàng để thưởng thức trọn vẹn cả hình ảnh lẫn âm thanh vòm.",
    content:
      "Khi đặt vé trực tuyến trên Movie Booking, sơ đồ ghế theo thời gian thực giúp bạn dễ dàng quan sát toàn bộ bố cục phòng chiếu.\n\nCác hàng ghế trung tâm (thường là hàng E, F, G) nằm trên trục hội tụ âm thanh chính, mang lại góc nhìn tự nhiên không cần ngước cổ và cảm nhận hiệu ứng âm thanh cân bằng nhất.",
    thumbnail:
      "https://placehold.co/640x380/101014/ff1f2d?text=BEST+CINEMA+SEATS",
    category: "Kinh nghiệm xem phim",
    author: "Ban biên tập Movie Booking",
    status: "published",
    publishedAt: "2026-11-18T14:30:00.000Z",
  },
  {
    title: "Hướng Dẫn Sử Dụng Vé Điện Tử QR & Tích Điểm Thành Viên M'Friends",
    summary:
      "Không cần in vé giấy tại quầy: xuất trình mã QR ngay trên điện thoại để qua cửa soát vé nhanh chóng và tích điểm tự động vào hồ sơ.",
    content:
      "Sau khi hoàn tất chọn ghế và thanh toán trên hệ thống, mỗi đơn vé sẽ được cấp một mã QR định danh duy nhất trong mục Lịch sử đặt vé.\n\nKhi tới rạp, bạn chỉ cần mở mã vé QR để nhân viên soát vé quét xác nhận. Đồng thời, điểm thưởng từ giao dịch sẽ tự động cộng vào tài khoản M'Friends của bạn.",
    thumbnail:
      "https://placehold.co/640x380/180a0c/e50914?text=QR+TICKET+GUIDE",
    category: "Hướng dẫn thành viên",
    author: "Ban biên tập Movie Booking",
    status: "published",
    publishedAt: "2026-11-20T10:15:00.000Z",
  },
];

const DEFAULT_FAQS = [
  {
    question: "Làm thế nào để đặt vé xem phim trực tuyến trên hệ thống?",
    answer:
      "Bạn chỉ cần đăng nhập tài khoản thành viên, chọn bộ phim yêu thích tại trang chủ hoặc mục Phim, chọn cụm rạp và suất chiếu phù hợp. Tiếp theo, bấm chọn vị trí ghế trống trên sơ đồ phòng chiếu, chọn combo bắp nước hoặc mã giảm giá (nếu có) và xác nhận thanh toán để nhận vé điện tử QR.",
    category: "Đặt vé & Giữ ghế",
    displayOrder: 1,
    isPublished: true,
  },
  {
    question: "Thời gian giữ ghế tối đa khi đang thao tác đặt vé là bao lâu?",
    answer:
      "Khi bạn chọn ghế trên sơ đồ phòng chiếu, hệ thống sẽ tự động khóa tạm thời các ghế đó trong thời gian 10 phút để bạn hoàn tất bước thanh toán. Nếu quá thời gian này mà giao dịch chưa hoàn tất, ghế sẽ tự động được mở lại cho khách hàng khác.",
    category: "Đặt vé & Giữ ghế",
    displayOrder: 2,
    isPublished: true,
  },
  {
    question: "Quy tắc tích điểm thành viên M'Friends hoạt động như thế nào?",
    answer:
      "Sau mỗi giao dịch đặt vé thanh toán thành công (trạng thái Paid), hệ thống tự động cộng 1 điểm cho mỗi 10.000đ giá trị thanh toán thực tế (tính theo công thức làm tròn xuống Math.floor(amount / 10000)). Điểm tích lũy dùng để nâng hạng thẻ M'Member, M'VIP và M'Diamond.",
    category: "Thành viên & Tích điểm",
    displayOrder: 3,
    isPublished: true,
  },
  {
    question: "Tôi sử dụng vé điện tử QR như thế nào khi đến rạp?",
    answer:
      "Sau khi thanh toán thành công, mã vé điện tử QR được lưu trong mục 'Lịch sử đặt vé' tại trang Hồ sơ cá nhân. Khi đến rạp, bạn chỉ cần mở mã QR này trên điện thoại để nhân viên quầy soát vé (Staff) quét mã vào phòng chiếu mà không cần in vé giấy.",
    category: "Vé điện tử & Soát vé",
    displayOrder: 4,
    isPublished: true,
  },
  {
    question: "Nếu quên mật khẩu tài khoản thì tôi phải làm sao?",
    answer:
      "Tại trang Đăng nhập, bạn nhấn vào liên kết 'Quên mật khẩu?' và nhập địa chỉ email đã đăng ký. Hệ thống sẽ gửi đường dẫn đặt lại mật khẩu có hiệu lực trong vòng 15 phút tới hộp thư của bạn.",
    category: "Tài khoản & Bảo mật",
    displayOrder: 5,
    isPublished: true,
  },
];

const SEED_USERS = [
  {
    fullName: "Quản Trị Viên Demo (TV1)",
    email: "admin.tv1.seed@moviebooking.vn",
    phone: "0901000111",
    role: "admin",
    status: "active",
    points: 250,
  },
  {
    fullName: "Nhân Viên Soát Vé Demo (TV1)",
    email: "staff.tv1.seed@moviebooking.vn",
    phone: "0901000222",
    role: "staff",
    status: "active",
    points: 50,
  },
  {
    fullName: "Thành Viên M'VIP Demo (TV1)",
    email: "user.tv1.seed@moviebooking.vn",
    phone: "0901000333",
    role: "user",
    status: "active",
    points: 140,
  },
];

async function runSeedTV1() {
  const isConfirmed =
    process.env.ALLOW_TV1_SEED === "true" ||
    process.argv.includes("--confirm");

  if (!isConfirmed) {
    console.warn(
      "[seedTV1] Bỏ qua ghi dữ liệu lên MongoDB chung (chưa bật ALLOW_TV1_SEED=true hoặc --confirm)."
    );
    return 0;
  }

  if (!process.env.MONGO_URI) {
    console.error("[seedTV1] Thiếu biến môi trường MONGO_URI.");
    return 1;
  }

  try {
    dns.setServers(["8.8.8.8"]);
  } catch {
    // Bỏ qua nếu hệ điều hành không cho phép đổi DNS cục bộ
  }

  const rawSeedPassword =
    process.env.SEED_DEFAULT_PASSWORD ||
    crypto.randomBytes(12).toString("base64url") + "A1!";

  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log("[seedTV1] Đã kết nối MongoDB.");

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(rawSeedPassword, salt);

    // 1. Upsert có kiểm soát các tài khoản mẫu TV1 (không ghi đè tài khoản thật)
    let userCount = 0;
    for (const u of SEED_USERS) {
      const existing = await User.findOne({ email: u.email });
      if (!existing) {
        await User.collection.insertOne({
          ...u,
          avatar: "",
          password: hashedPassword,
          rewardedBookingIds: [],
          resetPasswordToken: null,
          resetPasswordExpires: null,
          passwordChangedAt: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
        userCount += 1;
      }
    }

    // 2. Upsert Banner mẫu theo title
    let bannerCount = 0;
    for (const b of DEFAULT_BANNERS) {
      const { _id, ...bannerPayload } = b;
      await Banner.findOneAndUpdate(
        { title: bannerPayload.title },
        { $set: { ...bannerPayload, isSeed: true } },
        { upsert: true, new: true }
      );
      bannerCount += 1;
    }

    // 3. Upsert Khuyến mãi mẫu theo title
    let promoCount = 0;
    for (const p of DEFAULT_PROMOTIONS) {
      const { _id, ...promoPayload } = p;
      await Promotion.findOneAndUpdate(
        { title: promoPayload.title },
        {
          $set: {
            ...promoPayload,
            startDate: new Date(promoPayload.startDate),
            endDate: new Date(promoPayload.endDate),
            isSeed: true,
          },
        },
        { upsert: true, new: true }
      );
      promoCount += 1;
    }

    // 4. Upsert Tin tức mẫu theo title
    let newsCount = 0;
    for (const n of DEFAULT_NEWS) {
      const { _id, ...newsPayload } = n;
      await News.findOneAndUpdate(
        { title: newsPayload.title },
        {
          $set: {
            ...newsPayload,
            publishedAt: new Date(newsPayload.publishedAt),
            isSeed: true,
          },
        },
        { upsert: true, new: true }
      );
      newsCount += 1;
    }

    // 5. Upsert FAQ mẫu theo question
    let faqCount = 0;
    for (const f of DEFAULT_FAQS) {
      await Faq.findOneAndUpdate(
        { question: f.question },
        { $set: { ...f, isSeed: true } },
        { upsert: true, new: true }
      );
      faqCount += 1;
    }

    console.log(
      `[seedTV1] Hoàn tất: +${userCount} tài khoản mẫu mới, ${bannerCount} banner, ${promoCount} khuyến mãi, ${newsCount} bài tin tức, ${faqCount} FAQ.`
    );
    return 0;
  } catch (error) {
    console.error("[seedTV1] Lỗi khi nạp dữ liệu mẫu:", error.message);
    return 1;
  } finally {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  }
}

runSeedTV1().then((code) => {
  process.exit(code);
});
