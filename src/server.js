// 풀이 서버 뼈대 (의존성 없이 Node 기본 http만 사용).
// 핵심 규칙: 결제가 확인되기 전에는 풀이를 절대 내주지 않는다.
import http from 'node:http';
import { randomUUID } from 'node:crypto';
import { getChart, getYearFlow } from './pillars.js';
import { validateBirth } from './validate.js';
import { PRODUCTS, isProduct } from './products.js';
import { mockReader } from './reader.js';

const MAX_BODY = 10 * 1024;

function send(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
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
  if (p === undefined || p === null) return { ok: true, value: { name: '', gender: null } };
  if (typeof p !== 'object') return { ok: false, error: '손님 정보가 올바르지 않습니다.' };
  const name = typeof p.name === 'string' ? p.name.trim() : '';
  if ([...name].length > 20) return { ok: false, error: '이름은 20자까지 입력할 수 있습니다.' };
  if (p.gender !== undefined && p.gender !== null && p.gender !== 'male' && p.gender !== 'female') {
    return { ok: false, error: '성별이 올바르지 않습니다.' };
  }
  return { ok: true, value: { name, gender: p.gender ?? null } };
}

// store: 주문 저장소. 지금은 메모리(서버 재시작 시 사라짐). 출시 전에 DB로 교체해야 한다.
export function createApp({ store = new Map(), reader = mockReader, env = process.env } = {}) {
  return http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost');
      const path = url.pathname;

      if (req.method === 'GET' && path === '/api/health') return send(res, 200, { ok: true });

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
        const pillars = chart.pillars;
        const id = randomUUID(); // 추측 불가능한 값이라 주문 열람 열쇠로도 쓴다
        store.set(id, {
          id, product: body.product, pillars, chart, partnerChart,
          profile: pr.value, partner, message, birthYear: v.value.year,
          status: 'pending', reading: null, createdAt: Date.now(),
        });
        return send(res, 201, { orderId: id, status: 'pending', pillars });
      }

      const m = path.match(/^\/api\/orders\/([0-9a-f-]{36})(\/(reading|mock-pay))?$/);
      if (m) {
        const order = store.get(m[1]);
        if (!order) return send(res, 404, { error: '주문을 찾을 수 없습니다.' });

        if (req.method === 'GET' && !m[2]) {
          return send(res, 200, { orderId: order.id, status: order.status, product: order.product, pillars: order.pillars });
        }

        // 테스트용 가짜 결제. 실제 결제(포트원) 검증이 붙기 전까지만 켠다. 운영에서는 꺼야 한다.
        if (req.method === 'POST' && m[3] === 'mock-pay') {
          if (env.ALLOW_MOCK_PAY !== '1') return send(res, 403, { error: '가짜 결제는 꺼져 있습니다.' });
          if (order.status !== 'paid') {
            order.reading = await reader({
              product: order.product, chart: order.chart, partnerChart: order.partnerChart,
              profile: order.profile, partner: order.partner, message: order.message,
              yearFlow: order.product === 'newyear' ? getYearFlow(2027) : null,
              birthYear: order.birthYear,
            });
            order.status = 'paid';
          }
          return send(res, 200, { orderId: order.id, status: order.status });
        }

        if (req.method === 'GET' && m[3] === 'reading') {
          if (order.status !== 'paid') return send(res, 402, { error: '결제 후에 확인할 수 있습니다.' });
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
