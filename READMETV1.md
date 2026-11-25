# TÀI LIỆU KỸ THUẬT & HƯỚNG DẪN CHỨC NĂNG THÀNH VIÊN 1 (TV1)
## Dự án: Movie Booking System (`feature/tv1-auth-update`)

Tài liệu này tổng hợp toàn bộ phạm vi chức năng, kiến trúc API, giao diện, biến môi trường và hướng dẫn kiểm thử của **Thành viên 1 (TV1)** trong dự án hệ thống đặt vé xem phim trực tuyến **Movie Booking System**.

---

## 1. Phạm vi phụ trách của TV1

1. **Xác thực & Tài khoản người dùng (Authentication & Account):**
   - Đăng ký tài khoản (`/register`) kèm chuẩn hóa số điện thoại Việt Nam (`+84`/`84` -> `0...`) và kiểm tra chống trùng số điện thoại (`HTTP 409`).
   - Đăng nhập (`/login`) với JWT, kiểm tra trạng thái khóa tài khoản (`blocked`).
   - Quên mật khẩu (`/forgot-password`) và Đặt lại mật khẩu (`/reset-password?token=...`) qua **Gmail SMTP thật** (Nodemailer cổng `465`, `secure: true`, mã hóa token bằng SHA-256 trong MongoDB, hiệu lực 15 phút, dùng 1 lần, tự động thu hồi JWT cũ sau khi đổi mật khẩu).
   - Hồ sơ cá nhân (`/profile`): Cập nhật thông tin, **Upload & lưu ảnh đại diện (Avatar) vào MongoDB**, đổi mật khẩu, xem thẻ thành viên **M'Friends** (`M'Member`, `M'VIP`, `M'Diamond`), tiến độ điểm tích lũy và lịch sử vé đã đặt.
2. **Phân quyền (RBAC) & Vai trò Nhân viên (`staff`):**
   - Hỗ trợ 3 vai trò: `user`, `staff` (Nhân viên soát vé/vận hành), `admin` (Quản trị viên).
   - Middleware `protect`, `adminOnly`, `staffOrAdmin` bảo vệ chặt chẽ từng nhóm API.
3. **Hệ thống Điểm thành viên (`pointsService.js`):**
   - Hàm `addPoints(userId, amount, options)` cộng `1 điểm` cho mỗi `10.000đ` thanh toán thực tế (`Math.floor(amount / 10000)`), chống cộng trùng theo `bookingId`.
4. **Trang chủ & Tìm kiếm nhanh trên Header:**
   - Trang chủ (`/`) phong cách **Black & Red Neon Cinema**: Hero Banner Slider lấy dữ liệu thật từ MongoDB, Thanh tiện ích đặt vé nhanh, tích hợp danh sách *Phim Đang Chiếu* & *Phim Sắp Chiếu* từ API của TV2, *Khuyến Mãi Nổi Bật* và *Tin Tức Điện Ảnh*.
   - Ô tìm kiếm phim trực tiếp trên `Header` có debounce 300ms và dropdown gợi ý phim theo thời gian thực.
5. **Các trang nội dung dành cho Khách hàng:**
   - Khuyến mãi (`/promotions`), Tin tức & Chi tiết bài viết (`/news`, `/news/:id`), Giới thiệu hệ thống (`/about`), Liên hệ & Gửi yêu cầu hỗ trợ (`/contact`), Câu hỏi thường gặp (`/faq`).
   - Toàn bộ Banner, Tin tức, Khuyến mãi và FAQ đều lấy **100% dữ liệu thật từ MongoDB**, phân biệt rõ 5 trạng thái: `Loading`, `Success + Data`, `Success + Empty State`, `Network Error` và `Server Error` (có nút **Thử lại**).
6. **Hệ thống Quản trị Admin CMS & Upload ảnh trực tiếp từ máy tính:**
   - Quản lý Người dùng (`/admin/users`): Tìm kiếm, lọc, khóa/mở khóa tài khoản, đổi vai trò (`user` / `staff` / `admin`), chặn tự khóa hoặc tự hạ quyền chính mình.
   - Quản lý Banner (`/admin/banners`), Quản lý Khuyến mãi (`/admin/promotions`), Quản lý Tin tức (`/admin/news`): Tích hợp component `<ImageUploadField />` cho phép **tải ảnh trực tiếp từ máy tính** (kéo-thả, kiểm tra chữ ký nhị phân Magic Bytes JPEG/PNG/WebP, xem trước đúng tỉ lệ) hoặc nhập URL ảnh, tự động dọn dẹp ảnh cũ khi thay/xóa.
   - Quản lý Liên hệ (`/admin/contacts`): Thống kê, lọc trạng thái (`pending`, `processing`, `resolved`), lưu nội dung phản hồi của Admin và gửi email phản hồi trực tiếp tới khách hàng qua Gmail SMTP.
   - Quản lý FAQ (`/admin/faqs`): Thêm/sửa/xóa câu hỏi thường gặp, phân loại danh mục, sắp xếp thứ tự ưu tiên hiển thị (`displayOrder`), bật/tắt hiển thị và xem trước (Preview).

---

## 2. Cấu hình Biến môi trường (`server/.env` & `client/.env`)

### A. Backend (`server/.env`)
Sao chép từ `server/.env.example` sang `server/.env` và cấu hình:

```env
PORT=5000
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_secret_key
CLIENT_URL=http://localhost:5173

# Cấu hình Gmail SMTP gửi mail Quên mật khẩu & Phản hồi Liên hệ
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_USER=your_gmail@gmail.com
SMTP_PASS=your_16_char_google_app_password
SMTP_FROM="Movie Booking Cinema <your_gmail@gmail.com>"

# Cấu hình Cloudinary (Tùy chọn - Nếu để trống sẽ tự lưu ảnh vào server/uploads/ và phục vụ qua /uploads/...)
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
```

> **Hướng dẫn lấy `SMTP_PASS` (Google App Password 16 ký tự):**
> 1. Bật **Xác minh 2 bước (2-Step Verification)** trên tài khoản Gmail.
> 2. Truy cập https://myaccount.google.com/apppasswords -> Tạo mật khẩu ứng dụng mới -> Sao chép mã 16 ký tự điền vào `SMTP_PASS`.

### B. Frontend (`client/.env`)
```env
VITE_API_URL=http://localhost:5000/api
```

---

## 3. Danh sách API của TV1

| Nhóm | Phương thức & Endpoint | Quyền hạn | Mô tả |
|---|---|---|---|
| **Auth** | `POST /api/auth/register` | Public | Đăng ký tài khoản mới (`role: "user"`). |
| **Auth** | `POST /api/auth/login` | Public | Đăng nhập nhận JWT token. |
| **Auth** | `GET /api/auth/me` | `protect` | Lấy thông tin người dùng hiện tại. |
| **Auth** | `POST /api/auth/forgot-password` | Public | Gửi email đặt lại mật khẩu qua Gmail SMTP. |
| **Auth** | `POST /api/auth/reset-password` | Public | Đặt lại mật khẩu mới bằng token 1 lần. |
| **Users** | `PUT /api/users/profile` | `protect` | Cập nhật họ tên, SĐT, ảnh đại diện (Avatar). |
| **Users** | `PUT /api/users/change-password` | `protect` | Đổi mật khẩu trong trang Hồ sơ. |
| **Users (Admin)** | `GET /api/users` | `protect, adminOnly` | Danh sách người dùng (tìm kiếm, lọc, phân trang). |
| **Users (Admin)** | `PUT /api/users/:id/status` | `protect, adminOnly` | Khóa / Mở khóa tài khoản (`active` / `blocked`). |
| **Users (Admin)** | `PUT /api/users/:id/role` | `protect, adminOnly` | Đổi vai trò (`user` / `staff` / `admin`). |
| **Upload** | `POST /api/uploads/image` | `protect, adminOnly` | Upload file ảnh (`banner` max 5MB, `promotion`/`news` max 3MB), kiểm tra Magic Bytes JPEG/PNG/WebP. |
| **Banners** | `GET /api/banners` | Public | Lấy danh sách banner đang bật (`isActive: true`). |
| **Banners (Admin)** | `GET /api/banners/admin`, `POST /api/banners`, `PUT /api/banners/:id`, `PATCH /api/banners/:id/toggle`, `DELETE /api/banners/:id` | `protect, adminOnly` | CRUD & bật/tắt hiển thị Banner. |
| **Promotions** | `GET /api/promotions`, `GET /api/promotions/:id` | Public | Lấy khuyến mãi đang bật và còn hiệu lực. |
| **Promotions (Admin)** | `GET /api/promotions/admin`, `POST /api/promotions`, `PUT /api/promotions/:id`, `PATCH /api/promotions/:id/toggle`, `DELETE /api/promotions/:id` | `protect, adminOnly` | CRUD & bật/tắt chương trình Khuyến mãi. |
| **News** | `GET /api/news`, `GET /api/news/:id` | Public | Lấy bài viết tin tức đã xuất bản (`published`). |
| **News (Admin)** | `GET /api/news/admin`, `POST /api/news`, `PUT /api/news/:id`, `PATCH /api/news/:id/status`, `DELETE /api/news/:id` | `protect, adminOnly` | CRUD & đổi trạng thái (`published` / `draft` / `hidden`) bài viết Tin tức. |
| **Contacts** | `POST /api/contacts` | Public | Khách hàng gửi yêu cầu liên hệ hỗ trợ. |
| **Contacts (Admin)** | `GET /api/contacts/admin`, `PATCH /api/contacts/admin/:id`, `DELETE /api/contacts/admin/:id` | `protect, adminOnly` | Xử lý liên hệ, lưu phản hồi & gửi email SMTP cho khách hàng. |
| **FAQs** | `GET /api/faqs` | Public | Lấy danh sách FAQ đang hiển thị. |
| **FAQs (Admin)** | `GET /api/faqs/admin`, `POST /api/faqs`, `PUT /api/faqs/:id`, `PATCH /api/faqs/:id/toggle`, `DELETE /api/faqs/:id` | `protect, adminOnly` | CRUD & bật/tắt hiển thị câu hỏi FAQ. |

---

## 4. Cấu trúc các file chính của TV1

```text
movie-booking/
├── client/src/
│   ├── components/
│   │   ├── Header.jsx                        # Header Cinema + Tìm kiếm phim nhanh + Menu tài khoản
│   │   └── admin/ImageUploadField.jsx        # Component Upload ảnh từ máy tính (Kéo-thả, Preview, URL)
│   ├── pages/
│   │   ├── home/Home.jsx                     # Trang chủ (Hero Slider, Quick Strip, Phim, Khuyến mãi, Tin tức)
│   │   ├── auth/
│   │   │   ├── Login.jsx                     # Đăng nhập
│   │   │   ├── Register.jsx                  # Đăng ký
│   │   │   ├── ForgotPassword.jsx            # Quên mật khẩu
│   │   │   ├── ResetPassword.jsx             # Đặt lại mật khẩu
│   │   │   └── Profile.jsx                   # Hồ sơ, Avatar, Hạng thẻ & Điểm M'Friends, Lịch sử vé
│   │   ├── content/
│   │   │   ├── Promotions.jsx                # Trang Khuyến mãi khách hàng
│   │   │   ├── News.jsx                      # Trang Tin tức & Chi tiết bài viết
│   │   │   ├── About.jsx                     # Trang Giới thiệu
│   │   │   ├── Contact.jsx                   # Trang Liên hệ & Gửi yêu cầu
│   │   │   └── Faq.jsx                       # Trang Câu hỏi thường gặp (FAQ)
│   │   └── admin/
│   │       ├── UserManagement.jsx            # Quản lý Người dùng & Phân quyền
│   │       ├── BannerManagement.jsx          # Quản lý Banner Slider (có Upload ảnh)
│   │       ├── PromotionManagement.jsx       # Quản lý Khuyến mãi (có Upload ảnh)
│   │       ├── NewsManagement.jsx            # Quản lý Tin tức (có Upload ảnh)
│   │       ├── ContactManagement.jsx         # Quản lý & Phản hồi Liên hệ
│   │       └── FaqManagement.jsx             # Quản lý FAQ
│   ├── services/
│   │   ├── authService.js
│   │   ├── userService.js
│   │   └── contentService.js
│   └── styles/
│       ├── tv1-theme.css                     # Biến màu & nền tảng Black & Red Neon Cinema
│       ├── tv1-auth.css                      # Giao diện Login / Register / Forgot / Reset cắt chéo
│       ├── tv1-profile.css                   # Giao diện Hồ sơ & Thẻ thành viên
│       ├── tv1-content.css                   # Giao diện Trang chủ & các trang nội dung
│       └── tv1-admin.css                     # Giao diện Admin CMS & Upload ảnh
└── server/
    ├── controllers/
    │   ├── authController.js
    │   ├── userController.js
    │   ├── uploadController.js
    │   ├── bannerController.js
    │   ├── promotionController.js
    │   ├── newsController.js
    │   ├── contactController.js
    │   └── faqController.js
    ├── models/
    │   ├── User.js
    │   ├── Banner.js
    │   ├── Promotion.js
    │   ├── News.js
    │   ├── ContactMessage.js
    │   └── Faq.js
    ├── services/pointsService.js             # Tích điểm thành viên M'Friends
    ├── seed/seedTV1.js                       # Seed dữ liệu mẫu TV1 an toàn (Upsert có cờ --confirm)
    └── utils/
        ├── emailService.js                   # Dịch vụ gửi email qua Nodemailer Gmail SMTP
        ├── multipartParser.js                # Bộ đọc stream multipart/form-data & kiểm tra Magic Bytes
        └── imageStorage.js                   # Lưu trữ ảnh (Cloudinary / Local Static /uploads) & dọn ảnh rác
```

---

## 5. Hướng dẫn chạy dự án & Nạp dữ liệu mẫu an toàn

### Chạy Backend & Frontend ở môi trường Local
```bash
# Terminal 1 - Chạy Backend (cổng 5000)
cd server
npm install
npm run dev

# Terminal 2 - Chạy Frontend (cổng 5173)
cd client
npm install
npm run dev
```

### Nạp dữ liệu mẫu TV1 (Tùy chọn - Không xóa dữ liệu cũ)
File `server/seed/seedTV1.js` sử dụng cơ chế `upsert` an toàn (tuyệt đối không gọi `deleteMany({})`) và chỉ thực thi khi có cờ `--confirm` hoặc `ALLOW_TV1_SEED=true`:

```bash
cd server
node seed/seedTV1.js --confirm
```
