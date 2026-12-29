import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/server.js';

async function start(env = {}) {
  const server = createApp({ env });
  await new Promise((r) => server.listen(0, r));
  const base = `http://localhost:${server.address().port}`;
  const call = async (method, path, body) => {
    const res = await fetch(base + path, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    });
    return { status: res.status, json: await res.json() };
  };
  return { call, close: () => new Promise((r) => server.close(r)) };
}

const birth = { year: 1995, month: 10, day: 6, hour: 9, minute: 30 };

test('주문 생성 시 사주 여덟 글자는 미리보기로 나오고 풀이는 없다', async () => {
  const s = await start();
  const r = await s.call('POST', '/api/orders', { product: 'basic', birth });
  assert.equal(r.status, 201);
  assert.equal(r.json.status, 'pending');
  assert.equal(r.json.pillars.year, '을해');
  assert.equal(r.json.reading, undefined);
  await s.close();
});

test('결제 전에는 풀이를 내주지 않는다 (402)', async () => {
  const s = await start({ ALLOW_MOCK_PAY: '1' });
  const o = await s.call('POST', '/api/orders', { product: 'deep', birth });
  const r = await s.call('GET', `/api/orders/${o.json.orderId}/reading`);
  assert.equal(r.status, 402);
  await s.close();
});

test('가짜 결제가 꺼져 있으면 결제 처리가 거절된다 (403)', async () => {
  const s = await start({});
  const o = await s.call('POST', '/api/orders', { product: 'basic', birth });
  const r = await s.call('POST', `/api/orders/${o.json.orderId}/mock-pay`);
  assert.equal(r.status, 403);
  const again = await s.call('GET', `/api/orders/${o.json.orderId}/reading`);
  assert.equal(again.status, 402);
  await s.close();
});

test('결제 후에는 풀이가 나온다', async () => {
  const s = await start({ ALLOW_MOCK_PAY: '1' });
  const o = await s.call('POST', '/api/orders', { product: 'newyear', birth });
  const pay = await s.call('POST', `/api/orders/${o.json.orderId}/mock-pay`);
  assert.equal(pay.json.status, 'generating');
  let r;
  for (let i = 0; i < 50; i++) { r = await s.call('GET', `/api/orders/${o.json.orderId}/reading`); if (r.status !== 202) break; await new Promise((z) => setTimeout(z, 20)); }
  assert.equal(r.status, 200);
  assert.ok(r.json.reading.sections.length > 0);
  await s.close();
});

test('태어난 시간을 모르면 시주 없이 계산한다', async () => {
  const s = await start();
  const r = await s.call('POST', '/api/orders', { product: 'basic', birth: { year: 1995, month: 10, day: 6, hour: null } });
  assert.equal(r.status, 201);
  assert.equal(r.json.pillars.hour, null);
  assert.equal(r.json.pillars.day, '경오');
  await s.close();
});

test('잘못된 입력은 거절한다 (400)', async () => {
  const s = await start();
  const bad = [
    { product: 'basic', birth: { year: 2023, month: 2, day: 30, hour: 1 } },
    { product: 'basic', birth: { year: 1850, month: 1, day: 1, hour: 1 } },
    { product: 'basic', birth: { year: 2000, month: 1, day: 1, hour: 25 } },
    { product: 'nope', birth },
    { product: 'basic' },
  ];
  for (const b of bad) assert.equal((await s.call('POST', '/api/orders', b)).status, 400);
  await s.close();
});

test('없는 주문은 404', async () => {
  const s = await start();
  const r = await s.call('GET', '/api/orders/00000000-0000-0000-0000-000000000000/reading');
  assert.equal(r.status, 404);
  await s.close();
});

test('연애운은 상대방 정보가 없으면 400, 있으면 두 사람 원국으로 주문된다', async () => {
  const s = await start();
  const no = await s.call('POST', '/api/orders', { product: 'love', birth });
  assert.equal(no.status, 400);
  const ok = await s.call('POST', '/api/orders', {
    product: 'love', birth, profile: { name: '광규', gender: 'male' },
    partner: { name: '상대', gender: 'female', birth: { year: 1996, month: 3, day: 2, sijin: 'o' } },
  });
  assert.equal(ok.status, 201);
  assert.equal(ok.json.amount, 9900);
  await s.close();
});

test('하고 싶은 말은 300자까지만 받는다', async () => {
  const s = await start();
  const ok = await s.call('POST', '/api/orders', { product: 'basic', birth, message: '가'.repeat(300) });
  assert.equal(ok.status, 201);
  const long = await s.call('POST', '/api/orders', { product: 'basic', birth, message: '가'.repeat(301) });
  assert.equal(long.status, 400);
  const bad = await s.call('POST', '/api/orders', { product: 'basic', birth, profile: { gender: 'x' } });
  assert.equal(bad.status, 400);
  const m1 = await s.call('POST', '/api/orders', { product: 'basic', birth, profile: { mbti: 'estj' } });
  assert.equal(m1.status, 201);
  const m2 = await s.call('POST', '/api/orders', { product: 'basic', birth, profile: { mbti: 'ABCD' } });
  assert.equal(m2.status, 400);
  await s.close();
});

test('결혼운은 1인 주문이며 연애운과 가격이 다르다', async (t) => {
  const s = await start();
  t.after(s.close);
  const { products } = (await s.call('GET', '/api/products')).json;
  for (const [id, list, price] of [['marriage', 9800, 4900], ['love', 19800, 9900]]) {
    const p = products.find(x => x.id === id);
    assert.deepEqual([p.listPrice, p.price], [list, price]);
  }
  const r = await s.call('POST', '/api/orders', { product: 'marriage', birth });
  assert.equal(r.status, 201);
  assert.equal(r.json.amount, 4900);
});

test('연애운+2인궁합 주문은 상대방 원국도 돌려준다 (리포트 화면에 두 사람 표를 그리기 위해)', async () => {
  const s = await start();
  const birth = { year: 1995, month: 10, day: 6, hour: 9, minute: 30 };
  const o = await s.call('POST', '/api/orders', { product: 'love', birth, profile: { name: '광규', gender: 'male' }, partner: { name: '도영', gender: 'female', birth: { year: 2000, month: 9, day: 9, hour: 9, minute: 20 } } });
  assert.equal(o.status, 201);
  const g = await s.call('GET', '/api/orders/' + o.json.orderId);
  assert.equal(g.json.partnerName, '도영');
  assert.equal(g.json.partnerPillars.day, '경오');
  const b = await s.call('POST', '/api/orders', { product: 'basic', birth });
  const g2 = await s.call('GET', '/api/orders/' + b.json.orderId);
  assert.equal(g2.json.partnerPillars, undefined);
  await s.close();
});
