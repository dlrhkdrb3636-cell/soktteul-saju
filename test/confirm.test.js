import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/server.js';

async function start(verify, env = { PORTONE_API_SECRET: 'x' }) {
  const server = createApp({ env, verifyPayment: verify });
  await new Promise((r) => server.listen(0, r));
  const base = `http://localhost:${server.address().port}`;
  const call = async (method, path, body, headers = {}) => {
    const res = await fetch(base + path, { method, headers: { 'Content-Type': 'application/json', ...headers }, body: body ? JSON.stringify(body) : undefined });
    return { status: res.status, json: res.status === 204 ? null : await res.json(), headers: res.headers };
  };
  return { call, close: () => new Promise((r) => server.close(r)) };
}
const order = { product: 'newyear', birth: { year: 1995, month: 10, day: 6, hour: 9, minute: 30 } };

test('포트원 조회 결과가 PAID·금액·주문번호 모두 맞을 때만 풀이를 시작한다', async () => {
  let ret;
  const s = await start(async () => ret);
  const o = await s.call('POST', '/api/orders', order);
  assert.equal(o.json.amount, 29900);
  const id = o.json.orderId;
  ret = { ok: true, status: 'PAID', total: 100, orderId: id };
  assert.equal((await s.call('POST', `/api/orders/${id}/confirm`, { paymentId: 'pay_12345678' })).status, 409);
  ret = { ok: true, status: 'READY', total: 29900, orderId: id };
  assert.equal((await s.call('POST', `/api/orders/${id}/confirm`, { paymentId: 'pay_12345678' })).status, 402);
  ret = { ok: true, status: 'PAID', total: 29900, orderId: 'other' };
  assert.equal((await s.call('POST', `/api/orders/${id}/confirm`, { paymentId: 'pay_12345678' })).status, 409);
  // 서버가 정해 준 결제 번호면 결제에 주문번호가 안 담겨 있어도 맞는 주문으로 본다
  assert.ok(o.json.paymentId.startsWith('sd'));
  ret = { ok: true, status: 'PAID', total: 100, orderId: null };
  assert.equal((await s.call('POST', `/api/orders/${id}/confirm`, { paymentId: o.json.paymentId })).status, 409);
  ret = { ok: true, status: 'PAID', total: 29900, orderId: id };
  const ok = await s.call('POST', `/api/orders/${id}/confirm`, { paymentId: 'pay_12345678' });
  assert.equal(ok.json.status, 'generating');
  let r;
  for (let i = 0; i < 50; i++) { r = await s.call('GET', `/api/orders/${id}/reading`); if (r.status !== 202) break; await new Promise((z) => setTimeout(z, 20)); }
  assert.equal(r.status, 200);
  await s.close();
});

test('결제 확인 키가 없으면 결제를 확인하지 않는다', async () => {
  const s = await start(async () => ({ ok: true, status: 'PAID', total: 29900 }), {});
  const o = await s.call('POST', '/api/orders', order);
  assert.equal((await s.call('POST', `/api/orders/${o.json.orderId}/confirm`, { paymentId: 'pay_12345678' })).status, 503);
  await s.close();
});

test('우리 도메인에서 온 요청만 브라우저 호출을 허용한다', async () => {
  const s = await start(async () => ({}));
  const a = await s.call('GET', '/api/health', null, { Origin: 'https://soktteul.shop' });
  assert.equal(a.headers.get('access-control-allow-origin'), 'https://soktteul.shop');
  const b = await s.call('GET', '/api/health', null, { Origin: 'https://evil.example' });
  assert.equal(b.headers.get('access-control-allow-origin'), null);
  await s.close();
});

test('무통장입금은 입금 전엔 계좌를 알려 주고, 입금 뒤 다시 확인하면 풀이를 시작한다', async () => {
  let ret;
  const s = await start(async () => ret);
  const o = await s.call('POST', '/api/orders', order);
  const id = o.json.orderId;
  const va = { bank: 'KOOKMIN', accountNumber: '12345678901234', remitteeName: '에디프라', expiredAt: '2026-12-04T14:59:59Z' };
  ret = { ok: true, status: 'VIRTUAL_ACCOUNT_ISSUED', total: 29900, orderId: id, virtualAccount: va };
  const w = await s.call('POST', `/api/orders/${id}/confirm`, { paymentId: o.json.paymentId });
  assert.equal(w.status, 202);
  assert.equal(w.json.status, 'awaiting_deposit');
  assert.equal(w.json.virtualAccount.accountNumber, '12345678901234');
  assert.equal((await s.call('GET', `/api/orders/${id}/reading`)).status, 402);
  // 금액이 다르면 계좌 정보도 주지 않는다
  ret = { ok: true, status: 'VIRTUAL_ACCOUNT_ISSUED', total: 100, orderId: id, virtualAccount: va };
  assert.equal((await s.call('POST', `/api/orders/${id}/confirm`, { paymentId: o.json.paymentId })).status, 402);
  ret = { ok: true, status: 'PAID', total: 29900, orderId: id };
  const ok = await s.call('POST', `/api/orders/${id}/confirm`, { paymentId: o.json.paymentId });
  assert.equal(ok.json.status, 'generating');
  await s.close();
});

test('포트원 웹훅이 오면 포트원에 다시 확인한 뒤 결제된 주문만 풀이를 시작한다', async () => {
  let ret;
  const s = await start(async () => ret);
  const o = await s.call('POST', '/api/orders', order);
  const id = o.json.orderId;
  const pid = o.json.paymentId;
  // 아직 입금 전(가상계좌 발급)이면 풀이를 시작하지 않는다
  ret = { ok: true, status: 'VIRTUAL_ACCOUNT_ISSUED', total: 29900, orderId: id, virtualAccount: { accountNumber: '1' } };
  let w = await s.call('POST', '/api/portone/webhook', { type: 'Transaction.VirtualAccountIssued', data: { paymentId: pid } });
  assert.equal(w.status, 200);
  assert.equal((await s.call('GET', `/api/orders/${id}`)).json.status, 'pending');
  // 모르는 결제 번호·이상한 내용은 무시하고 200
  assert.equal((await s.call('POST', '/api/portone/webhook', { data: { paymentId: 'other_123456' } })).json.skipped, true);
  assert.equal((await s.call('POST', '/api/portone/webhook', { nope: 1 })).json.skipped, true);
  // 입금되어 PAID가 되면 웹훅만으로 풀이 시작
  ret = { ok: true, status: 'PAID', total: 29900, orderId: id };
  w = await s.call('POST', '/api/portone/webhook', { type: 'Transaction.Paid', data: { paymentId: pid } });
  assert.equal(w.json.status, 'generating');
  await s.close();
});

test('무통장입금: 은행만 고르면 서버가 가상계좌를 바로 발급하고 계좌를 돌려준다', async () => {
  let ret = { ok: false, error: '없음' };
  const calls = [];
  const issue = async (a) => { calls.push(a); ret = { ok: true, status: 'VIRTUAL_ACCOUNT_ISSUED', total: 29900, orderId: a.orderId, virtualAccount: { bank: a.bank, accountNumber: '123' } }; return issueRet; };
  let issueRet = { ok: true };
  const server = createApp({ env: { PORTONE_API_SECRET: 'x' }, verifyPayment: async () => ret, issueVbank: issue });
  await new Promise((r) => server.listen(0, r));
  const base = `http://localhost:${server.address().port}`;
  const call = async (path, body) => { const r = await fetch(base + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); return { status: r.status, json: await r.json() }; };
  const o = await call('/api/orders', order);
  const id = o.json.orderId;
  assert.equal((await call(`/api/orders/${id}/vbank`, { bank: 'NOPE' })).status, 400);
  const v = await call(`/api/orders/${id}/vbank`, { bank: 'KOOKMIN', customer: { name: '지은', phone: '010-1234-5678' } });
  assert.equal(v.status, 202);
  assert.equal(v.json.virtualAccount.accountNumber, '123');
  assert.equal(calls[0].amount, 29900);
  assert.equal(calls[0].paymentId, o.json.paymentId);
  assert.equal(calls[0].customer.phoneNumber, '01012345678');
  // 다시 눌러도 새로 발급하지 않고 같은 계좌를 돌려준다
  assert.equal((await call(`/api/orders/${id}/vbank`, { bank: 'SHINHAN' })).status, 202);
  assert.equal(calls.length, 1);
  await new Promise((r) => server.close(r));
});

test('무통장입금 바로 발급이 실패하거나 꺼져 있으면 오류를 돌려준다 (화면은 기존 결제창으로 넘어감)', async () => {
  const server = createApp({ env: { PORTONE_API_SECRET: 'x' }, verifyPayment: async () => ({ ok: false, error: 'x' }), issueVbank: async () => ({ ok: false, error: '계약 안 됨' }) });
  await new Promise((r) => server.listen(0, r));
  const base = `http://localhost:${server.address().port}`;
  const call = async (path, body) => { const r = await fetch(base + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); return { status: r.status, json: await r.json() }; };
  const id = (await call('/api/orders', order)).json.orderId;
  assert.equal((await call(`/api/orders/${id}/vbank`, { bank: 'KOOKMIN' })).status, 502);
  await new Promise((r) => server.close(r));
  const off = createApp({ env: { PORTONE_API_SECRET: 'x', VBANK_DIRECT: '0' } });
  await new Promise((r) => off.listen(0, r));
  const b2 = `http://localhost:${off.address().port}`;
  const id2 = (await (await fetch(b2 + '/api/orders', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(order) })).json()).orderId;
  assert.equal((await fetch(`${b2}/api/orders/${id2}/vbank`, { method: 'POST', body: '{"bank":"KOOKMIN"}' })).status, 503);
  await new Promise((r) => off.close(r));
});
