// 구매자 후기와 후기 보상 쿠폰(다음 구매 10% 할인).
// 데이터베이스가 없을 때(개발·테스트)는 메모리에 둔다. 운영에서는 db.js의 같은 이름 함수가 Postgres에 저장한다.
import { randomBytes } from 'node:crypto';

export const COUPON_PERCENT = 10;
export const COUPON_DAYS = 30;
const MIN_BODY = 10;
const MAX_BODY = 500;

// 이름 가리기: 김재희 → 김*희, 지은 → 지*, 한 글자는 그대로
export function maskName(name) {
  const s = [...String(name || '').trim()];
  if (s.length === 0) return '구매자';
  if (s.length === 1) return s[0];
  if (s.length === 2) return `${s[0]}*`;
  return s[0] + '*'.repeat(s.length - 2) + s[s.length - 1];
}

// 후기 내용 검사: 별점 1~5, 10~500자, 주소·전화번호·이메일은 받지 않는다 (광고·개인정보 노출 방지)
export function parseReview(body) {
  const rating = Number(body && body.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return { ok: false, error: '별점을 골라 주세요.' };
  if (typeof body.body !== 'string') return { ok: false, error: '후기 내용을 적어 주세요.' };
  const text = body.body.replace(/\s+\n/g, '\n').trim();
  const len = [...text].length;
  if (len < MIN_BODY) return { ok: false, error: `후기는 ${MIN_BODY}자 이상 적어 주세요.` };
  if (len > MAX_BODY) return { ok: false, error: `후기는 ${MAX_BODY}자까지 적을 수 있어요.` };
  if (/https?:\/\/|www\.|\.(com|kr|net)\b/i.test(text)) return { ok: false, error: '후기에는 인터넷 주소를 넣을 수 없어요.' };
  if (/01[016789][-\s.]?\d{3,4}[-\s.]?\d{4}/.test(text)) return { ok: false, error: '후기에는 전화번호를 넣을 수 없어요.' };
  if (/[\w.+-]+@[\w-]+\.[\w.]+/.test(text)) return { ok: false, error: '후기에는 이메일을 넣을 수 없어요.' };
  return { ok: true, value: { rating, body: text } };
}

export function newCouponCode() {
  // 헷갈리는 글자(0/O, 1/I) 없이 8자리
  const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const b = randomBytes(8);
  let s = '';
  for (let i = 0; i < 8; i++) s += abc[b[i] % abc.length];
  return `SD${s}`;
}

// 10% 할인 금액 (10원 단위 버림)
export function discounted(price, percent) {
  return Math.floor((price * (100 - percent)) / 100 / 10) * 10;
}

// 쿠폰이 지금 쓸 수 있는지
export function couponUsable(c, now = Date.now()) {
  if (!c) return { ok: false, error: '없는 쿠폰 번호예요.' };
  if (c.usedBy) return { ok: false, error: '이미 사용한 쿠폰이에요.' };
  if (new Date(c.expiresAt).getTime() < now) return { ok: false, error: '사용 기한이 지난 쿠폰이에요.' };
  return { ok: true };
}

export function createMemoryReviews() {
  const reviews = [];
  const coupons = new Map();
  const freeUsed = new Map();
  let seq = 0;
  return {
    async addReview(r) {
      if (reviews.some((x) => x.orderId === r.orderId)) return null;
      const row = { id: ++seq, hidden: false, createdAt: new Date().toISOString(), ...r };
      reviews.push(row);
      return row;
    },
    async getReviewByOrder(orderId) { return reviews.find((x) => x.orderId === orderId) ?? null; },
    async listReviews(limit = 50) { return reviews.filter((x) => !x.hidden).slice(-limit).reverse(); },
    async hideReview(id) { const r = reviews.find((x) => x.id === id); if (r) r.hidden = true; return !!r; },
    async addCoupon(c) { coupons.set(c.code, { usedBy: null, usedAt: null, ...c }); return coupons.get(c.code); },
    async getCoupon(code) { return coupons.get(code) ?? null; },
    async getCouponByOrder(orderId) { return [...coupons.values()].find((c) => c.orderId === orderId) ?? null; },
    async isFreeCodeUsed(hash) { return freeUsed.has(hash); },
    async useFreeCode(hash, orderId) { if (freeUsed.has(hash)) return false; freeUsed.set(hash, { orderId, usedAt: new Date().toISOString() }); return true; },
    async listFreeCodeUses() { return [...freeUsed].map(([hash, u]) => ({ hash, ...u })).reverse(); },
    async useCoupon(code, orderId) {
      const c = coupons.get(code);
      if (!c || c.usedBy) return false;
      c.usedBy = orderId; c.usedAt = new Date().toISOString();
      return true;
    },
  };
}
