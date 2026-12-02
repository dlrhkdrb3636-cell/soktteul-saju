import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/server.js';

// 가짜 DB: 저장된 내용을 JSON으로 복사해 둔다 (실제 DB처럼 객체가 공유되지 않게)
function fakeDb() {
  const rows = new Map();
  return { rows, save: async (o) => { rows.set(o.id, JSON.parse(JSON.stringify(o))); }, load: async (id) => (rows.has(id) ? JSON.parse(JSON.stringify(rows.get(id))) : null) };
}
async function start(db) {
  const server = createApp({ db, env: { ALLOW_MOCK_PAY: '1' } });
  await new Promise((r) => server.listen(0, r));
  const base = `http://localhost:${server.address().port}`;
  const call = async (method, path, body) => {
    const res = await fetch(base + path, { method, headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
    return { status: res.status, json: await res.json() };
  };
  return { call, close: () => new Promise((r) => server.close(r)) };
}
const order = { product: 'basic', birth: { year: 1995, month: 10, day: 6, sijin: 'sa' } };

test('서버가 재시작돼도 DB에 남은 주문과 풀이를 다시 볼 수 있다', async () => {
  const db = fakeDb();
  const a = await start(db);
  const o = await a.call('POST', '/api/orders', order);
  await a.call('POST', `/api/orders/${o.json.orderId}/mock-pay`);
  for (let i = 0; i < 50; i++) { if (db.rows.get(o.json.orderId)?.status === 'done') break; await new Promise((z) => setTimeout(z, 20)); }
  await a.close();
  const b = await start(db); // 새 서버(메모리 비어 있음)
  const r = await b.call('GET', `/api/orders/${o.json.orderId}/reading`);
  assert.equal(r.status, 200);
  assert.ok(r.json.reading.sections.length > 0);
  await b.close();
});

test('재시작으로 중단된 생성은 실패로 바뀌어 다시 시도할 수 있다', async () => {
  const db = fakeDb();
  const a = await start(db);
  const o = await a.call('POST', '/api/orders', order);
  const saved = db.rows.get(o.json.orderId);
  db.rows.set(o.json.orderId, { ...saved, status: 'generating', paidAt: Date.now() });
  await a.close();
  const b = await start(db);
  const r = await b.call('GET', `/api/orders/${o.json.orderId}/reading`);
  assert.equal(r.status, 500);
  const retry = await b.call('POST', `/api/orders/${o.json.orderId}/retry`);
  assert.equal(retry.json.status, 'generating');
  await b.close();
});

test('접속 주소에서 드라이버와 충돌하는 옵션만 뺀다', async () => {
  const { cleanUrl } = await import('../src/db.js');
  const u = cleanUrl('postgresql://u:p@host.neon.tech/neondb?sslmode=require&channel_binding=require');
  assert.equal(u, 'postgresql://u:p@host.neon.tech/neondb');
});

test('보관 기간 삭제 쿼리: 결제 주문 1년, 미결제 7일', async () => {
  const { createDb } = await import('../src/db.js');
  let sql = '';
  class P { constructor() {} async query(q) { sql = q; return { rowCount: 3, rows: [] }; } }
  const db = createDb('postgresql://u:p@h/db', { PoolImpl: P });
  assert.equal(await db.purgeExpired(), 3);
  assert.match(sql, /interval '1 year'/);
  assert.match(sql, /interval '7 days'/);
});
