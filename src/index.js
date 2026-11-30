import { createApp } from './server.js';
import { mockReader, createAiReader } from './reader.js';

// 서버 환경변수에 ANTHROPIC_API_KEY가 있으면 실제 AI 풀이, 없으면 가짜 풀이로 돈다.
// 키는 코드나 저장소에 절대 적지 않는다.
const env = process.env;
const reader = env.ANTHROPIC_API_KEY
  ? createAiReader({ apiKey: env.ANTHROPIC_API_KEY, ...(env.ANTHROPIC_MODEL ? { model: env.ANTHROPIC_MODEL } : {}) })
  : mockReader;

const port = Number(env.PORT ?? 3000);
createApp({ reader }).listen(port, () =>
  console.log(`속뜰사주 서버 시작: http://localhost:${port} (풀이: ${reader === mockReader ? '가짜' : 'AI'})`),
);
