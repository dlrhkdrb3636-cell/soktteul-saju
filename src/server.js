// 풀이 서버 뼈대 (의존성 없이 Node 기본 http만 사용).
// 핵심 규칙: 결제가 확인되기 전에는 풀이를 절대 내주지 않는다.
import http from 'node:http';
import { randomUUID, timingSafeEqual, createHash } from 'node:crypto';
import { getChart, getYearFlow } from './pillars.js';
import { validateBirth } from './validate.js';
import { PRODUCTS, isProduct } from './products.js';
import { mockReader, MBTI_TYPES } from './reader.js';
import { memberSecret, memberFromReq, memberToken, stateToken, verify, safeBack, authorizeUrl, exchangeCode } from './member.js';
import { FREE_RE, checkFreeCode, loadFreeCodes } from './freecode.js';
import { createMemoryReviews, parseReview, maskName, newCouponCode, discounted, couponUsable, COUPON_PERCENT, COUPON_DAYS } from './reviews.js';

const MAX_BODY = 10 * 1024;

// 카페24 쇼핑몰 화면에서 이 서버를 부르므로, 우리 도메인만 허용한다.
const ORIGINS = new Set(['https://soktteul.shop', 'https://www.soktteul.shop', 'https://bnm3628.cafe24.com', 'https://m.soktteul.shop']);

// 관리자 비밀값 비교 (길이가 달라도 시간 차이로 새지 않게 해시끼리 비교)
function adminOk(secret, given) {
  if (!secret || typeof given !== 'string' || !given) return false;
  const a = createHash('sha256').update(secret).digest(), b = createHash('sha256').update(given).digest();
  return timingSafeEqual(a, b);
}
const ADMIN_PAGE = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>무료 코드 조회</title>
<style>body{font-family:system-ui,sans-serif;background:#0f1626;color:#eee;margin:0;padding:20px;max-width:900px;margin:auto}input,button{font-size:16px;padding:10px;border-radius:8px;border:1px solid #445}button{background:#d0483c;color:#fff;border:0}table{width:100%;border-collapse:collapse;margin-top:16px;font-size:14px}td,th{padding:8px;border-bottom:1px solid #334;text-align:left}a{color:#f3cf8e}.n{color:#889}</style></head><body>
<h2>무료 코드 사용 현황</h2><form id="f"><input id="t" type="password" placeholder="관리자 비밀값" autocomplete="off"> <button>조회</button></form><p id="e" class="n"></p><table id="tb"></table>
<script>const f=document.getElementById('f'),t=document.getElementById('t'),e=document.getElementById('e'),tb=document.getElementById('tb');
try{t.value=sessionStorage.getItem('sdAdm')||''}catch(x){}
const d=s=>s?new Date(s).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'}):'';const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
f.onsubmit=async ev=>{ev.preventDefault();e.textContent='불러오는 중…';const r=await fetch('/api/admin/freecodes',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({token:t.value})});const j=await r.json();if(!r.ok){e.textContent=j.error;return}try{sessionStorage.setItem('sdAdm',t.value)}catch(x){}
e.textContent='코드 '+j.rows.length+'개 · 사용 '+j.rows.filter(x=>x.usedAt).length+'개';
tb.innerHTML='<tr><th>상품</th><th>메모</th><th>사용</th><th>이름</th><th>상태</th><th>리포트</th></tr>'+j.rows.map(x=>'<tr><td>'+esc(x.product)+'</td><td>'+esc(x.memo)+'</td><td>'+(x.usedAt?d(x.usedAt):'<span class=n>미사용 · '+d(x.exp).slice(0,12)+' 만료</span>')+'</td><td>'+esc(x.name)+'</td><td>'+esc(x.status)+'</td><td>'+(x.orderId?'<a target=_blank href="https://soktteul.shop/saju/result.html?id='+x.orderId+'">열기</a>':'')+'</td></tr>').join('')}</script></body></html>`;

function send(res, status, data) {
  const h = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' };
  if (res.corsOrigin) Object.assign(h, { 'Access-Control-Allow-Origin': res.corsOrigin, Vary: 'Origin' });
  res.writeHead(status, h);
  res.end(JSON.stringify(data));
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > MAX_BODY) {
        reject(Object.assign(new Error('요청이 너무 큽니다.'), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => {
      try {
        resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {});
      } catch {
        reject(Object.assign(new Error('JSON 형식이 올바르지 않습니다.'), { status: 400 }));
      }
    });
    req.on('error', reject);
  });
}

// 이름·성별 검증. 둘 다 선택 항목이지만, 보내면 형식을 확인한다.
function parseProfile(p) {
  if (p === undefined || p === null) return { ok: true, value: { name: '', gender: null, mbti: null } };
  if (typeof p !== 'object') return { ok: false, error: '손님 정보가 올바르지 않습니다.' };
  const name = typeof p.name === 'string' ? p.name.trim() : '';
  if ([...name].length > 20) return { ok: false, error: '이름은 20자까지 입력할 수 있습니다.' };
  if (p.gender !== undefined && p.gender !== null && p.gender !== 'male' && p.gender !== 'female') {
    return { ok: false, error: '성별이 올바르지 않습니다.' };
  }
  let mbti = null;
  if (p.mbti !== undefined && p.mbti !== null && p.mbti !== '') {
    mbti = typeof p.mbti === 'string' ? p.mbti.trim().toUpperCase() : '';
    if (!MBTI_TYPES.includes(mbti)) return { ok: false, error: 'MBTI가 올바르지 않습니다.' };
  }
  return { ok: true, value: { name, gender: p.gender ?? null, mbti } };
}

// store: 주문 저장소. 지금은 메모리(서버 재시작 시 사라짐). 출시 전에 DB로 교체해야 한다.
// 포트원(V2)에 결제 건을 직접 물어봐서, 우리 주문 금액만큼 실제로 결제됐는지 확인한다.
// 손님 브라우저가 보내는 '결제됐어요'는 믿지 않는다 (금액·상태 위조 방지).
export async function verifyPortonePayment({ paymentId, secret, fetchImpl = fetch }) {
  const r = await fetchImpl(`https://api.portone.io/payments/${encodeURIComponent(paymentId)}`, {
    headers: { Authorization: `PortOne ${secret}` },
  });
  if (!r.ok) return { ok: false, error: `결제 조회 실패 (${r.status})` };
  const p = await r.json();
  // 무통장입금(가상계좌)은 입금 전까지 '발급됨' 상태라서, 손님에게 보여 줄 계좌 정보만 골라 둔다
  const va = p.method && p.method.accountNumber ? { bank: p.method.bank ?? null, accountNumber: p.method.accountNumber, remitteeName: p.method.remitteeName ?? null, expiredAt: p.method.expiredAt ?? null } : null;
  return { ok: true, id: p.id, status: p.status, total: p.amount?.total, orderId: p.customData ? safeJson(p.customData)?.orderId ?? null : null, virtualAccount: va };
}
// 무통장입금: 이니시스 결제창 없이 서버가 포트원에 가상계좌를 바로 발급 요청한다.
// 손님은 우리 화면에서 은행만 고르고, 입금되면 포트원 웹훅으로 자동 확인된다.
export async function issuePortoneVirtualAccount({ paymentId, secret, channelKey, orderName, amount, bank, customer, orderId, fetchImpl = fetch }) {
  const r = await fetchImpl(`https://api.portone.io/payments/${encodeURIComponent(paymentId)}/instant`, {
    method: 'POST',
    headers: { Authorization: `PortOne ${secret}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      channelKey, orderName, currency: 'KRW', amount: { total: amount },
      method: { virtualAccount: { bank, expiry: { validHours: 24 }, option: { type: 'NORMAL' } } },
      customer, customData: JSON.stringify({ orderId }), productType: 'DIGITAL',
    }),
  });
  if (r.ok) return { ok: true };
  const e = await r.json().catch(() => ({}));
  return { ok: false, error: e.message || `가상계좌 발급 실패 (${r.status})`, type: e.type ?? null };
}
const VBANKS = new Set(['KOOKMIN', 'SHINHAN', 'WOORI', 'HANA', 'NONGHYUP', 'IBK', 'BUSAN', 'DAEGU', 'KYONGNAM', 'KWANGJU', 'POST', 'STANDARD_CHARTERED', 'SUHYUP', 'JEONBUK']);
const LIVE_CHANNEL_KEY = 'channel-key-b9129d06-ffe6-4fd0-8424-36b5ca75f721';
const safeJson = (t) => { try { return typeof t === 'string' ? JSON.parse(t) : t; } catch { return null; } };

export function createApp({ store = new Map(), reader = mockReader, env = process.env, verifyPayment = verifyPortonePayment, issueVbank = issuePortoneVirtualAccount, db = null, cafe24Exchange = exchangeCode, freeCodes = loadFreeCodes() } = {}) {
  // 카페24 회원 연결 설정 (CAFE24_CLIENT_ID·CAFE24_CLIENT_SECRET을 넣어야 켜진다)
  const MSECRET = memberSecret(env);
  const MALL = env.CAFE24_MALL_DOMAIN || 'soktteul.shop';
  const SITE = env.SITE_ORIGIN || 'https://soktteul.shop';
  const CALLBACK = env.CAFE24_REDIRECT_URI || 'https://soktteul-saju.onrender.com/api/cafe24/callback';
  const memberOn = () => Boolean(env.CAFE24_CLIENT_ID && env.CAFE24_CLIENT_SECRET && MSECRET);
  const brief = (o) => ({ id: o.id, product: o.product, productName: PRODUCTS[o.product]?.name ?? '', status: o.status, createdAt: o.createdAt });
  // 주문이 바뀔 때마다 DB에도 저장한다. DB가 잠깐 안 돼도 손님 화면은 멈추지 않게 오류만 기록한다.
  // 후기·쿠폰 저장소: DB가 후기 기능을 갖고 있으면 DB, 아니면 메모리
  const rv = db && typeof db.addReview === 'function' ? db : createMemoryReviews();
  // 주문 금액: 쿠폰을 쓴 주문은 할인된 금액, 아니면 상품 정가 (예전 주문에는 amount가 없다)
  const amountOf = (o) => o.amount ?? PRODUCTS[o.product].price;
  const persist = (order) => (db ? db.save(order).catch((e) => console.error('DB 저장 실패:', e.message)) : Promise.resolve());
  // 메모리에 없으면(서버 재시작 후) DB에서 불러온다. 재시작 때문에 중단된 생성은 '실패'로 바꿔 다시 시도할 수 있게 한다.
  async function getOrder(id) {
    let o = store.get(id);
    if (!o && db) {
      o = await db.load(id).catch((e) => { console.error('DB 조회 실패:', e.message); return null; });
      if (o) {
        if (o.status === 'generating') o.status = 'failed';
        store.set(id, o);
      }
    }
    return o ?? null;
  }

  // 결제 확인 후 풀이를 뒤에서 만든다. 신년운세는 몇 분 걸리므로 요청을 붙잡고 있지 않는다.
  function startReading(order) {
    if (order.status === 'generating' || order.status === 'done') return;
    order.status = 'generating';
    order.paidAt = order.paidAt ?? Date.now();
    reader({
      product: order.product, chart: order.chart, partnerChart: order.partnerChart,
      profile: order.profile, partner: order.partner, message: order.message,
      yearFlow: order.product === 'newyear' ? getYearFlow(2027) : null,
      birthYear: order.birthYear,
    }).then((reading) => { order.reading = reading; order.status = 'done'; })
      .catch((e) => { console.error('풀이 생성 실패:', e.message); order.status = 'failed'; })
      .finally(() => persist(order));
    persist(order);
  }

  // 결제 확인: 포트원에 결제 건을 직접 조회해 상태(PAID)·금액·주문번호가 모두 맞을 때만 풀이를 시작한다.
  // 손님 화면(confirm)과 포트원 웹훅이 같은 검사를 쓴다. 웹훅 내용은 믿지 않고 항상 포트원에 다시 물어본다.
  async function confirmOrder(order, paymentId) {
    if (order.status !== 'pending' && order.status !== 'failed') return { code: 200, body: { orderId: order.id, status: order.status } };
    if (!/^[A-Za-z0-9_-]{8,64}$/.test(paymentId)) return { code: 400, body: { error: '결제 번호가 올바르지 않습니다.' } };
    if (!env.PORTONE_API_SECRET) return { code: 503, body: { error: '결제 확인 설정이 아직 안 되어 있습니다.' } };
    const v = await verifyPayment({ paymentId, secret: env.PORTONE_API_SECRET });
    const price = amountOf(order);
    if (!v.ok) return { code: 502, body: { error: v.error } };
    // 결제 번호가 이 주문 것이고(서버가 정해 준 번호, 또는 결제에 담긴 주문번호가 일치) 금액이 맞아야 한다
    const sameOrder = paymentId === order.paymentId || v.orderId === order.id;
    // 무통장입금: 계좌만 발급되고 아직 입금 전. 주문은 그대로 두고 입금할 계좌를 알려 준다 (입금 뒤 다시 확인하면 풀이 시작)
    if (v.status === 'VIRTUAL_ACCOUNT_ISSUED' && sameOrder && v.total === price) {
      return { code: 202, body: { orderId: order.id, status: 'awaiting_deposit', amount: price, virtualAccount: v.virtualAccount } };
    }
    if (v.status !== 'PAID') return { code: 402, body: { error: '결제가 완료되지 않았습니다.' } };
    if (v.total !== price || !sameOrder) {
      console.error('결제 불일치:', JSON.stringify({ total: v.total, price, idMatch: paymentId === order.paymentId, orderIdMatch: v.orderId === order.id, hasOrderId: v.orderId != null }));
      return { code: 409, body: { error: '결제 금액 또는 주문 정보가 맞지 않습니다.' } };
    }
    order.paymentId = paymentId;
    // 쿠폰은 결제가 확인된 순간 사용 처리한다 (결제 전에 창을 닫으면 쿠폰은 그대로 남는다)
    if (order.coupon) await rv.useCoupon(order.coupon, order.id).catch((e) => console.error('쿠폰 사용 처리 실패:', e.message));
    startReading(order);
    return { code: 200, body: { orderId: order.id, status: order.status } };
  }

  return http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost');
      const path = url.pathname;
      const currentOrigin = ORIGINS.has(req.headers.origin) ? req.headers.origin : null;
      res.corsOrigin = currentOrigin; // 요청마다 따로 기억 (동시 요청끼리 섞이지 않게)
      if (req.method === 'OPTIONS') {
        res.writeHead(204, currentOrigin ? { 'Access-Control-Allow-Origin': currentOrigin, 'Access-Control-Allow-Methods': 'GET,POST', 'Access-Control-Allow-Headers': 'Content-Type, Authorization', 'Access-Control-Max-Age': '86400', Vary: 'Origin' } : {});
        return res.end();
      }

      if (req.method === 'GET' && path === '/api/health') return send(res, 200, { ok: true });

      // 포트원 웹훅: 무통장(가상계좌) 입금처럼 손님이 화면을 닫은 뒤에 결제가 끝나도 바로 풀이를 시작한다.
      // 보낸 내용은 결제 번호만 쓰고, 실제 결제 여부는 confirmOrder가 포트원에 다시 조회해 확인한다.
      if (req.method === 'POST' && path === '/api/portone/webhook') {
        const body = await readJson(req).catch(() => ({}));
        const pid = body && body.data && typeof body.data.paymentId === 'string' ? body.data.paymentId : '';
        const hex = /^sd([0-9a-f]{32})$/.exec(pid);
        if (!hex) return send(res, 200, { ok: true, skipped: true });
        const h = hex[1];
        const id = `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
        const order = await getOrder(id);
        if (!order) return send(res, 200, { ok: true, skipped: true });
        const r = await confirmOrder(order, pid);
        console.log('웹훅 결제 확인:', JSON.stringify({ type: body.type, code: r.code, status: r.body.status ?? null }));
        return send(res, 200, { ok: true, status: r.body.status ?? null });
      }

      // ── 카페24 회원 연결 ──
      // 1) 손님을 카페24 회원 인증 화면으로 보낸다
      if (req.method === 'GET' && path === '/api/member/login') {
        if (!memberOn()) return send(res, 503, { error: '회원 연결 설정이 아직 안 되어 있습니다.' });
        const loc = authorizeUrl({ mall: MALL, clientId: env.CAFE24_CLIENT_ID, redirectUri: CALLBACK, state: stateToken(safeBack(url.searchParams.get('back')), MSECRET) });
        res.writeHead(302, { Location: loc, 'Cache-Control': 'no-store' });
        return res.end();
      }
      // 2) 카페24가 돌려보낸 인증 코드로 회원 아이디를 확인하고, 우리 로그인 표를 붙여 사이트로 돌려보낸다
      if (req.method === 'GET' && path === '/api/cafe24/callback') {
        const st = verify(url.searchParams.get('state') || '', MSECRET);
        const back = st ? safeBack(st.b) : '/saju/result.html';
        const fail = (why) => { console.error('회원 연결 실패:', why); res.writeHead(302, { Location: `${SITE}${back}#sdmErr=1`, 'Cache-Control': 'no-store' }); return res.end(); };
        if (!memberOn() || !st) return fail('설정 없음 또는 확인값 불일치');
        const code = url.searchParams.get('code');
        if (!code) return fail(url.searchParams.get('error') || '코드 없음');
        try {
          const memberId = await cafe24Exchange({ mall: MALL, clientId: env.CAFE24_CLIENT_ID, clientSecret: env.CAFE24_CLIENT_SECRET, code, redirectUri: CALLBACK });
          res.writeHead(302, { Location: `${SITE}${back}#sdm=${memberToken(memberId, MSECRET)}`, 'Cache-Control': 'no-store' });
          return res.end();
        } catch (e) { return fail(e.message); }
      }
      // 3) 내 리포트 목록: 로그인 표의 회원에게 묶인 결제 완료 주문
      if (req.method === 'GET' && path === '/api/member/orders') {
        const mid = MSECRET ? memberFromReq(req, MSECRET) : null;
        if (!mid) return send(res, 401, { error: '로그인이 필요합니다.' });
        const map = new Map();
        if (db && typeof db.listByMember === 'function') for (const o of await db.listByMember(mid).catch(() => [])) map.set(o.id, o);
        for (const o of store.values()) if (o.memberId === mid && o.paidAt) map.set(o.id, o);
        const list = [...map.values()].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)).map(brief);
        return send(res, 200, { orders: list });
      }
      // 4) 이 기기에 있던 결제 주문을 내 계정에 붙이기 (주문 번호를 아는 사람만 붙일 수 있다)
      if (req.method === 'POST' && path === '/api/member/claim') {
        const mid = MSECRET ? memberFromReq(req, MSECRET) : null;
        if (!mid) return send(res, 401, { error: '로그인이 필요합니다.' });
        const body = await readJson(req);
        const ids = Array.isArray(body.orderIds) ? body.orderIds.filter((x) => typeof x === 'string' && /^[0-9a-f-]{36}$/.test(x)).slice(0, 30) : [];
        let added = 0;
        for (const id of ids) {
          const o = await getOrder(id);
          if (o && o.paidAt && !o.memberId) { o.memberId = mid; await persist(o); added += 1; }
        }
        return send(res, 200, { added });
      }

      if (req.method === 'GET' && path === '/api/products') return send(res, 200, { products: Object.values(PRODUCTS) });

      // 주문 생성: 사주 여덟 글자는 무료 미리보기로 바로 돌려준다 (풀이 본문은 결제 후)
      if (req.method === 'POST' && path === '/api/orders') {
        const body = await readJson(req);
        if (!isProduct(body.product)) return send(res, 400, { error: '알 수 없는 상품입니다.' });
        const v = validateBirth(body.birth);
        if (!v.ok) return send(res, 400, { error: v.error });

        // 손님 정보: 이름(닉네임)·성별은 풀이 문장과 대운 계산에, '하고 싶은 말'은 300자까지만 받는다
        const pr = parseProfile(body.profile);
        if (!pr.ok) return send(res, 400, { error: pr.error });
        if (body.message !== undefined && typeof body.message !== 'string') return send(res, 400, { error: '하고 싶은 말이 올바르지 않습니다.' });
        const message = (body.message || '').trim();
        if ([...message].length > 300) return send(res, 400, { error: '하고 싶은 말은 300자까지 적을 수 있습니다.' });

        // 연애운+2인궁합은 상대방 정보가 꼭 필요하다
        let partner = null;
        let pv = null;
        if (body.product === 'love') {
          if (!body.partner || typeof body.partner !== 'object') return send(res, 400, { error: '상대방 정보가 필요합니다.' });
          pv = validateBirth(body.partner.birth);
          if (!pv.ok) return send(res, 400, { error: `상대방 ${pv.error}` });
          const pp = parseProfile(body.partner);
          if (!pp.ok) return send(res, 400, { error: `상대방 ${pp.error}` });
          partner = pp.value;
        }

        let chart;
        let partnerChart = null;
        try {
          chart = getChart(v.value, pr.value.gender);
          if (pv) partnerChart = getChart(pv.value, partner.gender);
        } catch {
          // 존재하지 않는 음력 날짜(없는 윤달, 29일까지인 달의 30일 등)
          return send(res, 400, { error: '존재하지 않는 음력 날짜입니다. 음력·윤달 여부를 확인해 주세요.' });
        }
        // 후기 쿠폰: 있으면 확인하고 할인된 금액으로 주문을 만든다 (사용 처리는 결제 확인 때)
        let coupon = null;
        let free = null;
        const rawCode = typeof body.coupon === 'string' ? body.coupon.trim().toUpperCase() : '';
        if (FREE_RE.test(rawCode)) {
          const f = checkFreeCode(rawCode, body.product, freeCodes);
          if (!f.ok) return send(res, 400, { error: f.error });
          if (await rv.isFreeCodeUsed(f.hash)) return send(res, 400, { error: '이미 사용한 코드예요.' });
          free = f;
        } else if (body.coupon !== undefined && body.coupon !== null && body.coupon !== '') {
          const code = rawCode;
          const c = /^SD[A-Z0-9]{8}$/.test(code) ? await rv.getCoupon(code) : null;
          const u = couponUsable(c);
          if (!u.ok) return send(res, 400, { error: u.error });
          coupon = c;
        }
        const pillars = chart.pillars;
        const id = randomUUID(); // 추측 불가능한 값이라 주문 열람 열쇠로도 쓴다
        store.set(id, {
          id, product: body.product, pillars, chart, partnerChart,
          profile: pr.value, partner, message, birthYear: v.value.year,
          status: 'pending', reading: null, createdAt: Date.now(),
          amount: free ? 0 : coupon ? discounted(PRODUCTS[body.product].price, coupon.percent) : PRODUCTS[body.product].price,
          free: free ? true : undefined,
          coupon: coupon ? coupon.code : null,
          memberId: MSECRET ? memberFromReq(req, MSECRET) : null,
        });
        const prod = PRODUCTS[body.product];
        // 결제 번호를 서버가 미리 정해 준다. 결제 확인 때 이 번호의 결제인지로 주문을 맞춘다.
        const paymentId = `sd${id.replace(/-/g, '')}`;
        store.get(id).paymentId = paymentId;
        // 무료 코드: 처음 쓰는 경우에만 사용 처리하고 결제 없이 바로 풀이를 시작한다
        if (free) {
          if (!(await rv.useFreeCode(free.hash, id))) { store.delete(id); return send(res, 400, { error: '이미 사용한 코드예요.' }); }
          startReading(store.get(id));
          return send(res, 201, { orderId: id, status: store.get(id).status, pillars, product: prod.id, orderName: prod.name, amount: 0, listPrice: prod.price, free: true });
        }
        await persist(store.get(id));
        return send(res, 201, { orderId: id, status: 'pending', pillars, product: prod.id, orderName: prod.name, amount: store.get(id).amount, listPrice: prod.price, coupon: coupon ? { code: coupon.code, percent: coupon.percent } : null, paymentId });
      }

      // 공개 후기 목록 (최신순, 숨긴 후기 제외)
      if (req.method === 'GET' && path === '/api/reviews') {
        const list = await rv.listReviews(50);
        return send(res, 200, { reviews: list.map((r) => ({ id: r.id, product: r.product, productName: PRODUCTS[r.product]?.name ?? '', rating: r.rating, body: r.body, name: maskName(r.name), createdAt: r.createdAt })) });
      }

      // 주문 화면에서 쿠폰 미리 확인 (할인 금액 보여 주기용. 실제 적용은 주문 만들 때 다시 확인)
      if (req.method === 'POST' && path === '/api/coupons/check') {
        const body = await readJson(req);
        if (!isProduct(body.product)) return send(res, 400, { error: '알 수 없는 상품입니다.' });
        const code = typeof body.code === 'string' ? body.code.trim().toUpperCase() : '';
        if (FREE_RE.test(code)) {
          const f = checkFreeCode(code, body.product, freeCodes);
          if (!f.ok) return send(res, 400, { error: f.error });
          if (await rv.isFreeCodeUsed(f.hash)) return send(res, 400, { error: '이미 사용한 코드예요.' });
          return send(res, 200, { code, percent: 100, listPrice: PRODUCTS[body.product].price, amount: 0, free: true });
        }
        const c = /^SD[A-Z0-9]{8}$/.test(code) ? await rv.getCoupon(code) : null;
        const u = couponUsable(c);
        if (!u.ok) return send(res, 400, { error: u.error });
        const price = PRODUCTS[body.product].price;
        return send(res, 200, { code, percent: c.percent, listPrice: price, amount: discounted(price, c.percent), expiresAt: c.expiresAt });
      }

      // 관리자: 무료 코드(테스트·지인용)로 만든 주문만 조회한다. 전화번호·이메일은 내보내지 않는다.
      if (req.method === 'GET' && path === '/admin/freecodes') {
        res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' });
        return res.end(ADMIN_PAGE);
      }
      if (req.method === 'POST' && path === '/api/admin/freecodes') {
        const body = await readJson(req);
        if (!adminOk(env.ADMIN_TOKEN, body.token)) return send(res, 403, { error: '권한이 없습니다.' });
        const uses = new Map((await rv.listFreeCodeUses()).map((u) => [u.hash, u]));
        const rows = [];
        for (const c of freeCodes) {
          const u = uses.get(c.h);
          const o = u ? await getOrder(u.orderId) : null;
          rows.push({ product: PRODUCTS[c.product]?.name ?? c.product, memo: c.memo || '', issued: c.issued, exp: c.exp,
            usedAt: u?.usedAt ?? null, orderId: u?.orderId ?? null, name: o?.profile?.name ?? null, status: o?.status ?? null });
        }
        rows.sort((a, b) => String(b.usedAt || b.issued).localeCompare(String(a.usedAt || a.issued)));
        return send(res, 200, { rows });
      }

      // 관리자: 부적절한 후기 숨기기. 환경변수 ADMIN_TOKEN을 넣어야만 켜진다.
      const hm = path.match(/^\/api\/admin\/reviews\/(\d+)\/hide$/);
      if (req.method === 'POST' && hm) {
        const body = await readJson(req);
        if (!env.ADMIN_TOKEN || body.token !== env.ADMIN_TOKEN) return send(res, 403, { error: '권한이 없습니다.' });
        return send(res, 200, { ok: await rv.hideReview(Number(hm[1])) });
      }

      const m = path.match(/^\/api\/orders\/([0-9a-f-]{36})(\/(reading|mock-pay|confirm|retry|vbank|review))?$/);
      if (m) {
        const order = await getOrder(m[1]);
        if (!order) return send(res, 404, { error: '주문을 찾을 수 없습니다.' });

        if (req.method === 'GET' && !m[2]) {
          return send(res, 200, { orderId: order.id, status: order.status, product: order.product, pillars: order.pillars, name: order.profile.name, ...(order.partnerChart ? { partnerPillars: order.partnerChart.pillars, partnerName: order.partner?.name || '상대방' } : {}) });
        }

        // 실제 결제 확인: 포트원에 결제 건을 조회해 상태(PAID)·금액·주문번호가 모두 맞을 때만 풀이를 시작한다.
        if (req.method === 'POST' && m[3] === 'confirm') {
          const body = await readJson(req);
          const r = await confirmOrder(order, typeof body.paymentId === 'string' ? body.paymentId : '');
          return send(res, r.code, r.body);
        }

        // 무통장입금 계좌 바로 발급. 끄려면 환경변수 VBANK_DIRECT=0 (그러면 손님 화면이 기존 이니시스 창으로 넘어간다)
        if (req.method === 'POST' && m[3] === 'vbank') {
          if (env.VBANK_DIRECT === '0') return send(res, 503, { error: '바로 발급이 꺼져 있습니다.' });
          if (!env.PORTONE_API_SECRET) return send(res, 503, { error: '결제 설정이 아직 안 되어 있습니다.' });
          const body = await readJson(req);
          if (!VBANKS.has(body.bank)) return send(res, 400, { error: '입금할 은행을 골라 주세요.' });
          // 이미 발급된 계좌가 있으면 새로 만들지 않고 그 계좌를 다시 보여 준다
          const pre = await confirmOrder(order, order.paymentId);
          if (pre.code === 200 || pre.code === 202) return send(res, pre.code, pre.body);
          const c = body.customer && typeof body.customer === 'object' ? body.customer : {};
          const str = (v, n) => (typeof v === 'string' ? v.trim().slice(0, n) : undefined);
          const customer = { name: { full: str(c.name, 30) || order.profile.name || '고객' }, phoneNumber: str(c.phone, 20)?.replace(/\D/g, '') || undefined, email: str(c.email, 100) || undefined };
          const prod = PRODUCTS[order.product];
          const r = await issueVbank({ paymentId: order.paymentId, secret: env.PORTONE_API_SECRET, channelKey: env.PORTONE_CHANNEL_KEY || LIVE_CHANNEL_KEY, orderName: prod.name, amount: amountOf(order), bank: body.bank, customer, orderId: order.id });
          if (!r.ok) { console.error('가상계좌 발급 실패:', JSON.stringify({ type: r.type, error: r.error })); return send(res, 502, { error: r.error }); }
          const after = await confirmOrder(order, order.paymentId);
          return send(res, after.code, after.body);
        }

        // 내 후기 + 받은 쿠폰 보기 (리포트 화면에서 이미 썼는지 확인)
        if (req.method === 'GET' && m[3] === 'review') {
          const review = await rv.getReviewByOrder(order.id);
          const coupon = review ? await rv.getCouponByOrder(order.id) : null;
          return send(res, 200, { review: review ? { rating: review.rating, body: review.body, name: review.name, createdAt: review.createdAt } : null, coupon: coupon ? { code: coupon.code, percent: coupon.percent, expiresAt: coupon.expiresAt, used: !!coupon.usedBy } : null });
        }

        // 후기 쓰기: 결제가 확인된 주문만, 주문 하나에 한 번. 쓰자마자 공개하고 다음 구매 10% 쿠폰을 준다.
        if (req.method === 'POST' && m[3] === 'review') {
          if (!order.paidAt) return send(res, 403, { error: '결제한 주문만 후기를 쓸 수 있어요.' });
          const body = await readJson(req);
          const p = parseReview(body);
          if (!p.ok) return send(res, 400, { error: p.error });
          const review = await rv.addReview({ orderId: order.id, product: order.product, rating: p.value.rating, body: p.value.body, name: maskName(order.profile && order.profile.name) });
          if (!review) return send(res, 409, { error: '이 주문은 이미 후기를 남겼어요.' });
          const expiresAt = new Date(Date.now() + COUPON_DAYS * 24 * 60 * 60 * 1000).toISOString();
          const coupon = await rv.addCoupon({ code: newCouponCode(), orderId: order.id, percent: COUPON_PERCENT, expiresAt });
          return send(res, 201, { review: { rating: review.rating, body: review.body, name: review.name }, coupon: { code: coupon.code, percent: coupon.percent, expiresAt: coupon.expiresAt } });
        }

        // 풀이 생성이 실패했을 때 다시 시도 (결제는 이미 확인된 주문만)
        if (req.method === 'POST' && m[3] === 'retry') {
          if (order.status !== 'failed' || !order.paidAt) return send(res, 409, { error: '다시 시도할 수 없는 주문입니다.' });
          startReading(order);
          return send(res, 200, { orderId: order.id, status: order.status });
        }

        // 테스트용 가짜 결제. 실제 결제(포트원) 검증이 붙기 전까지만 켠다. 운영에서는 꺼야 한다.
        if (req.method === 'POST' && m[3] === 'mock-pay') {
          if (env.ALLOW_MOCK_PAY !== '1') return send(res, 403, { error: '가짜 결제는 꺼져 있습니다.' });
          startReading(order);
          return send(res, 200, { orderId: order.id, status: order.status });
        }

        if (req.method === 'GET' && m[3] === 'reading') {
          if (order.status === 'generating') return send(res, 202, { status: 'generating' });
          if (order.status === 'failed') return send(res, 500, { status: 'failed', error: '풀이를 만드는 중 문제가 생겼습니다. 다시 시도해 주세요.' });
          if (order.status !== 'done') return send(res, 402, { error: '결제 후에 확인할 수 있습니다.' });
          return send(res, 200, { orderId: order.id, reading: order.reading });
        }
      }

      return send(res, 404, { error: '없는 주소입니다.' });
    } catch (e) {
      const status = e.status ?? 500;
      // 생년월일 같은 개인정보가 로그에 남지 않도록 메시지만 기록한다
      if (status === 500) console.error('서버 오류:', e.message);
      return send(res, status, { error: status === 500 ? '서버 오류가 발생했습니다.' : e.message });
    }
  });
}
