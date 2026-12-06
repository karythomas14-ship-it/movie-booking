# Movie Booking Website

Web đặt vé xem phim (React + Vite ở `client/`, Node.js + Express + MongoDB ở `server/`).

## Chạy dự án

### 1. Backend
```bash
cd server
npm install
cp .env.example .env      # Windows: copy .env.example .env  -> rồi điền giá trị thật
npm run seed              # nạp dữ liệu mẫu (tùy chọn)
npm run dev               # chạy tại http://localhost:5000
```

### 2. Frontend
```bash
cd client
npm install
cp .env.example .env      # VITE_API_URL=http://localhost:5000/api
npm run dev               # chạy tại http://localhost:5173
```

## Quy ước chung của nhóm
- **Dạng trả về của mọi API:** `{ success, message, data }` — dùng `server/utils/apiResponse.js`.
- **Bảng admin:** dùng `client/src/components/admin/DataTable.jsx`.
- **Không đẩy file `.env` lên git** (chỉ commit `.env.example`).
- Mỗi người làm trên nhánh riêng (`feature/tv1-...`), không commit thẳng vào `main`. Nhóm trưởng là người merge.
- Tài liệu: `docs/API.md` (danh sách API), `docs/Assignment.md` (phân công), `docs/LEADER-GUIDE.md` (hướng dẫn nhóm trưởng).

## Tài liệu
- `docs/API.md`: danh sách API
- `docs/Database.md`: các collection
- `docs/Assignment.md`: phân công nhiệm vụ
- `docs/PROJECT-STRUCTURE.md`: cấu trúc thư mục

## Triển khai trực tuyến
- **Frontend:** https://movie-booking-web.onrender.com
- **Backend API:** https://movie-booking-api-y7uh.onrender.com