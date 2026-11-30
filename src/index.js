import { createApp } from './server.js';
import { mockReader, createAiReader } from './reader.js';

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

const port = Number(env.PORT ?? 3000);
createApp({ reader }).listen(port, () =>
  console.log(`속뜰사주 서버 시작: http://localhost:${port} (풀이: ${reader === mockReader ? '가짜' : 'AI'})`),
);
