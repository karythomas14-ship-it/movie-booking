// =====================================================
// TV3 - Kho "ghế đang được người khác chọn" (khóa tạm trong RAM)
//
// Khác với việc GIỮ GHẾ thật (ghi vào DB khi bấm "Xác nhận & giữ ghế"),
// khóa tạm chỉ để người khác nhìn thấy ngay ghế bạn đang chọn (Socket.IO).
//   - Mỗi khóa thuộc về 1 "owner" (id của socket) và tự hết hạn sau ttlMs.
//   - Owner ngắt kết nối thì toàn bộ khóa của owner được nhả.
// Không phụ thuộc thư viện nào nên test được bằng node --test.
// =====================================================

const DEFAULT_TTL_MS = 5 * 60 * 1000 + 10 * 1000; // 5 phút + 10 giây dung sai

class SeatLockStore {
  constructor({ ttlMs = DEFAULT_TTL_MS, now = () => Date.now() } = {}) {
    this.ttlMs = ttlMs;
    this.now = now;
    this.locks = new Map(); // showtimeId -> Map(seatCode -> { ownerId, expiresAt })
  }

  _live(showtimeId, seatCode) {
    const seats = this.locks.get(showtimeId);
    const lock = seats?.get(seatCode);
    if (!lock) return null;
    if (lock.expiresAt <= this.now()) {
      seats.delete(seatCode);
      if (seats.size === 0) this.locks.delete(showtimeId);
      return null;
    }
    return lock;
  }

  // Khóa ghế cho owner. Thất bại nếu người khác đang khóa.
  lock(showtimeId, seatCode, ownerId) {
    const current = this._live(showtimeId, seatCode);
    if (current && current.ownerId !== ownerId) return { ok: false, ownerId: current.ownerId };
    if (current) return { ok: true, expiresAt: current.expiresAt }; // đã là của mình, giữ nguyên hạn

    if (!this.locks.has(showtimeId)) this.locks.set(showtimeId, new Map());
    const expiresAt = this.now() + this.ttlMs;
    this.locks.get(showtimeId).set(seatCode, { ownerId, expiresAt });
    return { ok: true, expiresAt };
  }

  // Nhả khóa (chỉ owner mới nhả được). Trả về true nếu thực sự đã nhả.
  unlock(showtimeId, seatCode, ownerId) {
    const current = this._live(showtimeId, seatCode);
    if (!current || current.ownerId !== ownerId) return false;
    this.locks.get(showtimeId).delete(seatCode);
    if (this.locks.get(showtimeId).size === 0) this.locks.delete(showtimeId);
    return true;
  }

  // Nhả khóa bất kể owner (dùng khi ghế đã được giữ/đặt thật trong DB)
  forceUnlock(showtimeId, seatCodes) {
    const released = [];
    seatCodes.forEach((seatCode) => {
      if (this._live(showtimeId, seatCode)) {
        this.locks.get(showtimeId).delete(seatCode);
        released.push(seatCode);
      }
    });
    if (this.locks.get(showtimeId)?.size === 0) this.locks.delete(showtimeId);
    return released;
  }

  // Nhả hết khóa của owner trong một suất (hoặc mọi suất nếu không truyền showtimeId)
  // Trả về [{ showtimeId, seatCode }]
  releaseOwner(ownerId, showtimeId = null) {
    const released = [];
    for (const [stId, seats] of [...this.locks.entries()]) {
      if (showtimeId && stId !== showtimeId) continue;
      for (const [seatCode, lock] of [...seats.entries()]) {
        if (lock.ownerId === ownerId) {
          seats.delete(seatCode);
          released.push({ showtimeId: stId, seatCode });
        }
      }
      if (seats.size === 0) this.locks.delete(stId);
    }
    return released;
  }

  countByOwner(ownerId, showtimeId) {
    let count = 0;
    this.locks.get(showtimeId)?.forEach((lock) => {
      if (lock.ownerId === ownerId && lock.expiresAt > this.now()) count += 1;
    });
    return count;
  }

  // Danh sách mã ghế đang bị khóa trong suất (không tính khóa của excludeOwnerId)
  list(showtimeId, excludeOwnerId = null) {
    const codes = [];
    this.locks.get(showtimeId)?.forEach((lock, seatCode) => {
      if (lock.expiresAt > this.now() && lock.ownerId !== excludeOwnerId) codes.push(seatCode);
    });
    return codes;
  }

  // Xóa các khóa đã hết hạn. Trả về [{ showtimeId, seatCode }]
  sweep() {
    const expired = [];
    const now = this.now();
    for (const [showtimeId, seats] of [...this.locks.entries()]) {
      for (const [seatCode, lock] of [...seats.entries()]) {
        if (lock.expiresAt <= now) {
          seats.delete(seatCode);
          expired.push({ showtimeId, seatCode });
        }
      }
      if (seats.size === 0) this.locks.delete(showtimeId);
    }
    return expired;
  }
}

module.exports = { SeatLockStore, DEFAULT_TTL_MS };
