import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/server.js';
import { maskName, parseReview, discounted } from '../src/reviews.js';

async function start(verify, env = { PORTONE_API_SECRET: 'x', ALLOW_MOCK_PAY: '1', ADMIN_TOKEN: 'adm' }) {
  const server = createApp({ env, verifyPayment: verify });
  await new Promise((r) => server.listen(0, r));
  const base = `http://localhost:${server.address().port}`;
  const call = async (method, path, body) => {
    const res = await fetch(base + path, { method, headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
    return { status: res.status, json: await res.json() };
  };
  return { call, close: () => new Promise((r) => server.close(r)) };
}
const basic = { product: 'basic', birth: { year: 1995, month: 10, day: 6, hour: 9, minute: 30 }, profile: { name: '김재희', gender: 'female' } };
const good = { rating: 5, body: '생각보다 훨씬 자세하고 따뜻하게 풀어 줘서 좋았어요.' };

test('이름 가리기와 후기 검사', () => {
  assert.equal(maskName('김재희'), '김xx');
  assert.equal(maskName('지은'), '지xx');
  assert.equal(maskName(''), '구매자');
  assert.equal(parseReview({ rating: 0, body: good.body }).ok, false);
  assert.equal(parseReview({ rating: 5, body: '짧아요' }).ok, false);
  assert.equal(parseReview({ rating: 5, body: '연락주세요 010-1234-5678 꼭이요' }).ok, false);
  assert.equal(parseReview({ rating: 5, body: '여기 보세요 https://spam.example 좋아요' }).ok, false);
  assert.equal(parseReview(good).ok, true);
  assert.equal(discounted(4900, 10), 4410);
  assert.equal(discounted(29900, 10), 26910);
});

test('결제 전에는 후기를 못 쓰고, 결제 후 한 번 쓰면 바로 공개되고 10% 쿠폰을 받는다', async () => {
  const s = await start(async () => ({ ok: true }));
  const o = await s.call('POST', '/api/orders', basic);
  const id = o.json.orderId;
  assert.equal((await s.call('POST', `/api/orders/${id}/review`, good)).status, 403);
  await s.call('POST', `/api/orders/${id}/mock-pay`);
  const r = await s.call('POST', `/api/orders/${id}/review`, good);
  assert.equal(r.status, 201);
  assert.equal(r.json.review.name, '김xx');
  assert.equal(r.json.coupon.percent, 10);
  assert.match(r.json.coupon.code, /^SD[A-Z0-9]{8}$/);
  assert.equal((await s.call('POST', `/api/orders/${id}/review`, good)).status, 409);
  const mine = await s.call('GET', `/api/orders/${id}/review`);
  assert.equal(mine.json.coupon.code, r.json.coupon.code);
  const list = await s.call('GET', '/api/reviews');
  assert.equal(list.json.reviews.length, 1);
  assert.equal(list.json.reviews[0].productName.length > 0, true);
  assert.equal(list.json.reviews[0].orderId, undefined); // 주문번호는 공개하지 않는다
  // 관리자 숨기기
  assert.equal((await s.call('POST', `/api/admin/reviews/${list.json.reviews[0].id}/hide`, { token: 'no' })).status, 403);
  assert.equal((await s.call('POST', `/api/admin/reviews/${list.json.reviews[0].id}/hide`, { token: 'adm' })).json.ok, true);
  assert.equal((await s.call('GET', '/api/reviews')).json.reviews.length, 0);
  await s.close();
});

test('쿠폰을 쓰면 할인된 금액으로 주문되고, 결제 확인 때 사용 처리돼 다시 못 쓴다', async () => {
  let ret;
  const s = await start(async () => ret);
  const o1 = await s.call('POST', '/api/orders', basic);
  await s.call('POST', `/api/orders/${o1.json.orderId}/mock-pay`);
  const code = (await s.call('POST', `/api/orders/${o1.json.orderId}/review`, good)).json.coupon.code;

  assert.equal((await s.call('POST', '/api/coupons/check', { product: 'newyear', code })).json.amount, 13410);
  assert.equal((await s.call('POST', '/api/coupons/check', { product: 'basic', code: 'SDAAAAAAAA' })).status, 400);
  assert.equal((await s.call('POST', '/api/orders', { ...basic, coupon: 'SDZZZZZZZZ' })).status, 400);

  const o2 = await s.call('POST', '/api/orders', { ...basic, product: 'newyear', coupon: code.toLowerCase() });
  assert.equal(o2.status, 201);
  assert.equal(o2.json.amount, 13410);
  assert.equal(o2.json.listPrice, 14900);
  const id2 = o2.json.orderId;
  // 정가로 결제된 건 금액 불일치
  ret = { ok: true, status: 'PAID', total: 14900, orderId: id2 };
  assert.equal((await s.call('POST', `/api/orders/${id2}/confirm`, { paymentId: o2.json.paymentId })).status, 409);
  ret = { ok: true, status: 'PAID', total: 13410, orderId: id2 };
  assert.equal((await s.call('POST', `/api/orders/${id2}/confirm`, { paymentId: o2.json.paymentId })).status, 200);
  // 사용한 쿠폰은 다시 못 쓴다
  assert.equal((await s.call('POST', '/api/orders', { ...basic, coupon: code })).status, 400);
  await s.close();
});
