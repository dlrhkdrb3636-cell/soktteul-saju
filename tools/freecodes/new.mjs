// 무료 코드 발급: node tools/freecodes/new.mjs <상품id> [개수=1] [유효일수=30] [메모]
// 코드 원문은 화면에만 한 번 출력하고, 저장소(src/freecodes.json)에는 해시·상품·만료일만 추가한다.
import { readFileSync, writeFileSync } from 'node:fs';
import { PRODUCTS } from '../../src/products.js';
import { newFreeCode, hashCode } from '../../src/freecode.js';
const [product, count = '1', days = '30', memo = ''] = process.argv.slice(2);
if (!PRODUCTS[product]) { console.error('상품 id:', Object.keys(PRODUCTS).join(', ')); process.exit(1); }
const file = new URL('../../src/freecodes.json', import.meta.url);
const list = JSON.parse(readFileSync(file, 'utf8'));
const exp = new Date(Date.now() + Number(days) * 864e5).toISOString();
const codes = [];
for (let i = 0; i < Number(count); i++) {
  let c; do { c = newFreeCode(); } while (list.some((x) => x.h === hashCode(c)));
  list.push({ h: hashCode(c), product, exp, issued: new Date().toISOString(), ...(memo ? { memo } : {}) });
  codes.push(c);
}
writeFileSync(file, JSON.stringify(list, null, 1) + '\n');
console.log(`${PRODUCTS[product].name} 무료 코드 ${codes.length}개 (만료 ${exp.slice(0, 10)})`);
for (const c of codes) console.log(c);
