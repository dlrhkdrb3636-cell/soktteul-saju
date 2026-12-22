import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/server.js';
import { sign, verify, memberToken, safeBack } from '../src/member.js';

const ENV = { ALLOW_MOCK_PAY: '1', CAFE24_CLIENT_ID: 'cid', CAFE24_CLIENT_SECRET: 'csecret', MEMBER_SECRET: 'msecret' };
const birth = { year: 1995, month: 10, day: 6, hour: 9, minute: 30 };

async function start(env = ENV, opts = {}) {
  const server = createApp({ env, ...opts });
  await new Promise((r) => server.listen(0, r));
  const base = `http://localhost:${server.address().port}`;
  const call = async (method, path, body, token) => {
    const res = await fetch(base + path, { method, redirect: 'manual', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
    const text = await res.text();
    let json = null; try { json = JSON.parse(text); } catch {}
    return { status: res.status, json, location: res.headers.get('location') };
  };
  return { call, close: () => new Promise((r) => server.close(r)) };
}
const paid = async (s, token) => {
  const o = await s.call('POST', '/api/orders', { product: 'basic', birth }, token);
  await s.call('POST', `/api/orders/${o.json.orderId}/mock-pay`);
  return o.json.orderId;
};

test('로그인 표: 위조·만료를 거른다', () => {
  const t = memberToken('kim', 's');
  assert.equal(verify(t, 's').m, 'kim');
  assert.equal(verify(t, 'other'), null);
  assert.equal(verify(t.replace(/.$/, (c) => (c === 'A' ? 'B' : 'A')), 's'), null);
  assert.equal(verify(sign({ m: 'kim', e: Date.now() - 1 }, 's'), 's'), null);
  assert.equal(safeBack('//evil.com'), '/saju/result.html');
  assert.equal(safeBack('https://evil.com'), '/saju/result.html');
  assert.equal(safeBack('/saju/result.html'), '/saju/result.html');
});

test('설정이 없으면 회원 로그인은 꺼져 있다', async (t) => {
  const s = await start({});
  t.after(s.close);
  assert.equal((await s.call('GET', '/api/member/login')).status, 503);
  assert.equal((await s.call('GET', '/api/member/orders', null, 'x.y')).status, 401);
});

test('카페24 로그인 → 콜백 → 내 리포트 목록과 계정 붙이기', async (t) => {
  let got = null;
  const s = await start(ENV, { cafe24Exchange: async (a) => { got = a; return 'bnm3628'; } });
  t.after(s.close);
  const login = await s.call('GET', '/api/member/login?back=/saju/result.html');
  assert.equal(login.status, 302);
  const u = new URL(login.location);
  assert.equal(u.host, 'soktteul.shop');
  assert.equal(u.searchParams.get('scope'), 'mall.read_customer_identifier');
  const state = u.searchParams.get('state');

  // 확인값이 틀리면 실패로 돌려보낸다
  const bad = await s.call('GET', `/api/cafe24/callback?code=c1&state=forged.x`);
  assert.match(bad.location, /#sdmErr=1$/);

  const cb = await s.call('GET', `/api/cafe24/callback?code=c1&state=${encodeURIComponent(state)}`);
  assert.equal(got.code, 'c1');
  const m = /^https:\/\/soktteul\.shop\/saju\/result\.html#sdm=(.+)$/.exec(cb.location);
  assert.ok(m, cb.location);
  const token = m[1];

  // 로그인한 채 결제한 주문은 자동으로 계정에 붙는다
  const a = await paid(s, token);
  // 이 기기에 있던(로그인 없이 결제한) 주문은 붙이기로 계정에 넣는다
  const b = await paid(s);
  const unpaid = (await s.call('POST', '/api/orders', { product: 'basic', birth })).json.orderId;
  const c = await s.call('POST', '/api/member/claim', { orderIds: [b, unpaid, 'nope'] }, token);
  assert.equal(c.json.added, 1);

  const list = await s.call('GET', '/api/member/orders', null, token);
  assert.deepEqual(new Set(list.json.orders.map((o) => o.id)), new Set([a, b]));
  assert.equal(list.json.orders[0].productName, '기본 사주');

  // 다른 회원은 남의 주문을 못 보고, 이미 붙은 주문을 뺏어 갈 수도 없다
  const other = memberToken('other', 'msecret');
  assert.equal((await s.call('GET', '/api/member/orders', null, other)).json.orders.length, 0);
  assert.equal((await s.call('POST', '/api/member/claim', { orderIds: [a, b] }, other)).json.added, 0);
  // 위조한 표는 거절
  assert.equal((await s.call('GET', '/api/member/orders', null, memberToken('bnm3628', 'wrong'))).status, 401);
});
