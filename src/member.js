// 카페24 회원 연결: 손님이 카페24에 로그인하면, 카페24가 확인해 준 회원 아이디로 리포트를 묶는다.
// 왜: 화면이 보내는 회원 아이디는 꾸밀 수 있다. 카페24 OAuth(회원 인증)로 받은 아이디만 믿는다.
import { createHmac, createHash, randomBytes, timingSafeEqual } from 'node:crypto';

export const MEMBER_DAYS = 30; // 우리 서버 로그인 표(토큰) 유효 기간
const STATE_MS = 10 * 60 * 1000; // 카페24 로그인 화면을 다녀오는 데 쓰는 확인값 유효 시간

const b64 = (s) => Buffer.from(s).toString('base64url');
const unb64 = (s) => Buffer.from(s, 'base64url').toString();
const mac = (data, secret) => createHmac('sha256', secret).update(data).digest('base64url');

export function memberSecret(env) {
  if (env.MEMBER_SECRET) return env.MEMBER_SECRET;
  if (env.CAFE24_CLIENT_SECRET) return createHash('sha256').update(`${env.CAFE24_CLIENT_SECRET}:member`).digest('hex');
  return null;
}

export function sign(payload, secret) {
  const data = b64(JSON.stringify(payload));
  return `${data}.${mac(data, secret)}`;
}

export function verify(token, secret, now = Date.now()) {
  if (typeof token !== 'string' || !secret) return null;
  const [data, sig] = token.split('.');
  if (!data || !sig) return null;
  const want = Buffer.from(mac(data, secret));
  const got = Buffer.from(sig);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null;
  try {
    const p = JSON.parse(unb64(data));
    if (typeof p.e !== 'number' || p.e < now) return null;
    return p;
  } catch { return null; }
}

export const memberToken = (memberId, secret, now = Date.now()) => sign({ m: memberId, e: now + MEMBER_DAYS * 864e5 }, secret);
export const stateToken = (back, secret, now = Date.now()) => sign({ b: back, n: randomBytes(8).toString('hex'), e: now + STATE_MS }, secret);

// 돌아갈 곳은 우리 사이트 안의 경로만 (다른 사이트로 빼돌리는 것을 막는다)
export function safeBack(v) {
  return typeof v === 'string' && /^\/[A-Za-z0-9/_\-.?=&%]*$/.test(v) && !v.startsWith('//') ? v.slice(0, 200) : '/saju/result.html';
}

// 요청 헤더의 로그인 표에서 회원 아이디를 꺼낸다. 없거나 틀리면 null
export function memberFromReq(req, secret) {
  const h = req.headers.authorization || '';
  const t = h.startsWith('Bearer ') ? h.slice(7).trim() : '';
  const p = verify(t, secret);
  return p && typeof p.m === 'string' && p.m ? p.m : null;
}

export function authorizeUrl({ mall, clientId, redirectUri, state }) {
  const q = new URLSearchParams({ response_type: 'code', client_id: clientId, state, redirect_uri: redirectUri, scope: 'mall.read_customer_identifier' });
  return `https://${mall}/api/v2/oauth/authorize?${q}`;
}

// 인증 코드 → 액세스 토큰. 응답의 user_id가 카페24가 확인한 회원 아이디다.
export async function exchangeCode({ mall, clientId, clientSecret, code, redirectUri, fetchImpl = fetch }) {
  const r = await fetchImpl(`https://${mall}/api/v2/oauth/token`, {
    method: 'POST',
    headers: { Authorization: `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString('base64')}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'authorization_code', code, redirect_uri: redirectUri }).toString(),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || typeof j.user_id !== 'string' || !j.user_id) throw new Error(j.error_description || j.error || `토큰 발급 실패 (${r.status})`);
  return j.user_id;
}
