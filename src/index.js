import dns from 'node:dns';
import { createApp } from './server.js';

// Render 서버는 IPv6로는 밖에 나갈 수 없으므로, 데이터베이스 주소를 IPv4로 먼저 찾게 한다 (ENETUNREACH 방지)
dns.setDefaultResultOrder('ipv4first');
import { mockReader, createAiReader } from './reader.js';
import { createDb } from './db.js';

// 서버 환경변수에 ANTHROPIC_API_KEY가 있으면 실제 AI 풀이, 없으면 가짜 풀이로 돈다.
// 키는 코드나 저장소에 절대 적지 않는다.
const env = process.env;
// 이름이 ANTHROPIC_API_KEY가 아니게 저장돼도(호스팅 화면에서 이름이 바뀌는 경우) 값이 sk-ant- 로 시작하면 찾아 쓴다.
const keyName = env.ANTHROPIC_API_KEY ? 'ANTHROPIC_API_KEY'
  : Object.keys(env).find((k) => typeof env[k] === 'string' && env[k].trim().startsWith('sk-ant-'));
const apiKey = keyName ? env[keyName].trim() : '';
const reader = apiKey
  ? createAiReader({ apiKey, ...(env.ANTHROPIC_MODEL ? { model: env.ANTHROPIC_MODEL } : {}), ...(env.AI_CONCURRENCY ? { concurrency: Number(env.AI_CONCURRENCY) } : {}) })
  : mockReader;
if (keyName) console.log(`AI 키 사용: 환경변수 이름 ${keyName}`); // 이름만 찍고 값은 절대 찍지 않는다.

// DATABASE_URL이 있으면 주문을 영구 저장, 없으면 메모리에만 (재시작 시 사라짐)
let db = null;
if (env.DATABASE_URL) {
  db = createDb(env.DATABASE_URL.trim());
  await db.init();
  console.log('주문 저장소: 데이터베이스');
  // 하루 한 번 보관 기간이 지난 주문을 지운다 (서버 시작 직후 1번 + 24시간마다)
  const purge = () => db.purgeExpired().then((n) => n && console.log(`기간 지난 주문 ${n}건 삭제`)).catch((e) => console.error('주문 삭제 실패:', e.message));
  purge();
  setInterval(purge, 24 * 60 * 60 * 1000).unref();
} else {
  console.log('주문 저장소: 메모리 (재시작하면 사라짐)');
}

const port = Number(env.PORT ?? 3000);
createApp({ reader, db }).listen(port, () =>
  console.log(`속뜰사주 서버 시작: http://localhost:${port} (풀이: ${reader === mockReader ? '가짜' : 'AI'})`),
);
