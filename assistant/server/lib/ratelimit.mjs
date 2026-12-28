// Small in-memory limiter: per visitor (short and daily windows) and a global daily cap that
// bounds spend. Per instance only; with several Cloud Run instances the effective limit scales
// with the instance count, which the README notes.
export class RateLimiter {
  constructor({ perWindow = 20, windowMs = 10 * 60 * 1000, perDay = 100, globalPerDay = 2000 } = {}) {
    Object.assign(this, { perWindow, windowMs, perDay, globalPerDay });
    this.visitors = new Map();
    this.globalDay = null;
    this.globalCount = 0;
  }

  // Returns null when allowed, or a reason string.
  check(key, now = Date.now()) {
    const day = Math.floor(now / 86_400_000);
    if (this.globalDay !== day) {
      this.globalDay = day;
      this.globalCount = 0;
      this.visitors.clear();
    }
    if (this.globalCount >= this.globalPerDay) return "global";
    let v = this.visitors.get(key);
    if (!v) {
      v = { windowStart: now, windowCount: 0, dayCount: 0 };
      this.visitors.set(key, v);
    }
    if (now - v.windowStart >= this.windowMs) {
      v.windowStart = now;
      v.windowCount = 0;
    }
    if (v.windowCount >= this.perWindow || v.dayCount >= this.perDay) return "visitor";
    v.windowCount++;
    v.dayCount++;
    this.globalCount++;
    return null;
  }
}
