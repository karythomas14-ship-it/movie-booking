// Redis là TÙY CHỌN: không có REDIS_URL thì client = null và cache tự tắt, web vẫn chạy bình thường.
let client = null;

if (process.env.REDIS_URL) {
  try {
    const Redis = require("ioredis");
    client = new Redis(process.env.REDIS_URL, {
      maxRetriesPerRequest: 1,
      enableOfflineQueue: false, // Redis chết -> lệnh lỗi ngay, request vẫn đi xuống MongoDB
      retryStrategy: (times) => Math.min(times * 500, 5000),
    });

    let warned = false;
    client.on("error", (err) => {
      if (!warned) {
        console.warn("[redis] Không kết nối được, tạm chạy không cache:", err.message);
        warned = true;
      }
    });
    client.on("ready", () => {
      warned = false;
      console.log("[redis] Đã kết nối");
    });
  } catch (err) {
    console.warn("[redis] Chưa cài ioredis (npm i ioredis), bỏ qua cache:", err.message);
    client = null;
  }
}

module.exports = client;
