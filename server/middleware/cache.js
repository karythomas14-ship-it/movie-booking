const redis = require("../config/redis");

/**
 * Cache theo "namespace + version".
 * - Mỗi namespace (movies, cinemas) có 1 số version trong Redis.
 * - Khi admin thêm/sửa/xóa -> tăng version -> toàn bộ cache cũ tự vô hiệu (hết TTL Redis tự xóa).
 * Chỉ dùng cho API PUBLIC (kết quả giống nhau với mọi người).
 */
const verKey = (ns) => `cache:ver:${ns}`;

const cacheResponse = (ns, ttlSeconds = 60) => async (req, res, next) => {
  if (!redis || req.method !== "GET") return next();

  let key;
  try {
    const ver = (await redis.get(verKey(ns))) || "0";
    key = `cache:${ns}:${ver}:${req.originalUrl}`;
    const hit = await redis.get(key);
    if (hit) {
      res.set("X-Cache", "HIT");
      return res.status(200).type("application/json").send(hit);
    }
  } catch (err) {
    return next(); // Redis lỗi thì bỏ qua cache
  }

  const originalJson = res.json.bind(res);
  res.json = (body) => {
    res.set("X-Cache", "MISS");
    if (res.statusCode === 200 && body && body.success === true) {
      redis.set(key, JSON.stringify(body), "EX", ttlSeconds).catch(() => {});
    }
    return originalJson(body);
  };
  next();
};

// Đặt TRƯỚC controller ghi dữ liệu (POST/PUT/DELETE). Chỉ xóa cache khi request thành công.
const invalidateCache = (...namespaces) => (req, res, next) => {
  if (redis) {
    res.on("finish", () => {
      if (res.statusCode < 400) {
        namespaces.forEach((ns) => redis.incr(verKey(ns)).catch(() => {}));
      }
    });
  }
  next();
};

module.exports = { cacheResponse, invalidateCache };
