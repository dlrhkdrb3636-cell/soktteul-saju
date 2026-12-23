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

test('관리자 무료 코드 조회: 비밀값이 맞을 때만, 연락처는 빼고', async (t) => {
  const server = createApp({ env: { ADMIN_TOKEN: 'adm-secret' }, freeCodes: [{ h: hashCode('SFADMN2345'), product: 'basic', exp: new Date(Date.now() + 864e5).toISOString(), memo: '점검' }] });
  await new Promise((r) => server.listen(0, r));
  t.after(() => new Promise((r) => server.close(r)));
  const base = `http://localhost:${server.address().port}`;
  const post = async (p, b) => { const r = await fetch(base + p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }); return { status: r.status, json: await r.json() }; };
  assert.equal((await post('/api/admin/freecodes', { token: 'wrong' })).status, 403);
  assert.equal((await post('/api/admin/freecodes', {})).status, 403);
  const o = await post('/api/orders', { product: 'basic', birth, profile: { name: '홍길동', gender: 'male' }, customer: { phone: '01012345678', email: 'a@b.co' }, coupon: 'SFADMN2345' });
  assert.equal(o.status, 201);
  const r = await post('/api/admin/freecodes', { token: 'adm-secret' });
  assert.equal(r.status, 200);
  assert.equal(r.json.rows.length, 1);
  assert.equal(r.json.rows[0].orderId, o.json.orderId);
  assert.equal(r.json.rows[0].memo, '점검');
  assert.equal(r.json.rows[0].name, '홍길동');
  assert.ok(!JSON.stringify(r.json).includes('01012345678') && !JSON.stringify(r.json).includes('a@b.co'));
  const page = await fetch(base + '/admin/freecodes');
  assert.equal(page.status, 200);
  assert.match(await page.text(), /무료 코드 사용 현황/);
});

test('관리자 비밀값이 없으면 조회가 꺼져 있다', async (t) => {
  const server = createApp({ env: {}, freeCodes: [] });
  await new Promise((r) => server.listen(0, r));
  t.after(() => new Promise((r) => server.close(r)));
  const r = await fetch(`http://localhost:${server.address().port}/api/admin/freecodes`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: '' }) });
  assert.equal(r.status, 403);
});
