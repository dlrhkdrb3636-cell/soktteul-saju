// 무료 코드: 대표가 달라고 할 때 상품별로 발급하는 1인 1회용 코드 (SF + 8자리).
// 코드 원문은 저장소에 두지 않고, 해시(SHA-256)와 상품·만료일만 src/freecodes.json에 둔다.
// 왜: 저장소를 누가 보더라도 코드를 알아낼 수 없게. 사용 여부는 DB에 기록해 두 번 못 쓰게 한다.
import { createHash, randomInt } from 'node:crypto';
import { readFileSync } from 'node:fs';

export const FREE_RE = /^SF[A-Z0-9]{8}$/;
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 헷갈리는 0·O·1·I 제외
export const hashCode = (code) => createHash('sha256').update(code).digest('hex');
export const newFreeCode = () => 'SF' + Array.from({ length: 8 }, () => ABC[randomInt(ABC.length)]).join('');

export function loadFreeCodes(file = new URL('./freecodes.json', import.meta.url)) {
  try { return JSON.parse(readFileSync(file, 'utf8')); } catch { return []; }
}

// 코드 확인: 목록에 있고, 그 상품용이고, 기한이 남았는지 (사용 여부는 저장소가 따로 확인)
export function checkFreeCode(code, product, list, now = Date.now()) {
  if (!FREE_RE.test(code)) return { ok: false, error: '없는 코드예요.' };
  const h = hashCode(code);
  const e = list.find((x) => x.h === h);
  if (!e) return { ok: false, error: '없는 코드예요.' };
  if (e.product !== product) return { ok: false, error: '이 상품에 쓸 수 없는 코드예요.' };
  if (new Date(e.exp).getTime() < now) return { ok: false, error: '기간이 지난 코드예요.' };
  return { ok: true, hash: h };
}
