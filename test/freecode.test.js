import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/server.js';
import { hashCode, checkFreeCode } from '../src/freecode.js';

const birth = { year: 1995, month: 10, day: 6, hour: 9, minute: 30 };
const CODE = 'SFTEST2345', OLD = 'SFOLDCODE2';
const list = [
  { h: hashCode(CODE), product: 'newyear', exp: new Date(Date.now() + 864e5).toISOString() },
  { h: hashCode(OLD), product: 'basic', exp: new Date(Date.now() - 1000).toISOString() },
];
async function start() {
  const server = createApp({ env: {}, freeCodes: list });
  await new Promise((r) => server.listen(0, r));
  const base = `http://localhost:${server.address().port}`;
  const call = async (m, p, b) => { const r = await fetch(base + p, { method: m, headers: { 'Content-Type': 'application/json' }, body: b ? JSON.stringify(b) : undefined }); return { status: r.status, json: await r.json() }; };
  return { call, close: () => new Promise((r) => server.close(r)) };
}

test('무료 코드 확인: 상품·기한·형식', () => {
  assert.equal(checkFreeCode(CODE, 'newyear', list).ok, true);
  assert.equal(checkFreeCode(CODE, 'basic', list).error, '이 상품에 쓸 수 없는 코드예요.');
  assert.equal(checkFreeCode(OLD, 'basic', list).error, '기간이 지난 코드예요.');
  assert.equal(checkFreeCode('SFNOPE2345', 'basic', list).error, '없는 코드예요.');
});

test('무료 코드: 결제 없이 바로 풀이, 한 번만 쓸 수 있다', async (t) => {
  const s = await start();
  t.after(s.close);
  const chk = await s.call('POST', '/api/coupons/check', { product: 'newyear', code: CODE.toLowerCase() });
  assert.equal(chk.status, 200);
  assert.equal(chk.json.amount, 0);
  const o = await s.call('POST', '/api/orders', { product: 'newyear', birth, coupon: CODE });
  assert.equal(o.status, 201);
  assert.equal(o.json.amount, 0);
  assert.equal(o.json.free, true);
  assert.notEqual(o.json.status, 'pending');
  // 다른 상품에는 못 쓴다
  assert.equal((await s.call('POST', '/api/orders', { product: 'basic', birth, coupon: CODE })).status, 400);
  // 두 번째 사용은 막힌다
  const again = await s.call('POST', '/api/orders', { product: 'newyear', birth, coupon: CODE });
  assert.equal(again.status, 400);
  assert.equal(again.json.error, '이미 사용한 코드예요.');
  assert.equal((await s.call('POST', '/api/coupons/check', { product: 'newyear', code: CODE })).json.error, '이미 사용한 코드예요.');
  // 풀이가 결제 없이 완료된다
  let r;
  for (let i = 0; i < 50; i++) { r = await s.call('GET', `/api/orders/${o.json.orderId}/reading`); if (r.status === 200) break; await new Promise((z) => setTimeout(z, 20)); }
  assert.equal(r.status, 200);
});
