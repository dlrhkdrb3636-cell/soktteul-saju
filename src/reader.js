// 풀이 생성기. 지금은 가짜(mock)만 있다.
// 진짜 AI 연결은 API 키가 생긴 뒤 createAiReader()를 채워서 index.js에서 바꿔 끼운다.
import { PRODUCTS } from './products.js';

export async function mockReader({ product, pillars }) {
  const p = pillars;
  return {
    product: PRODUCTS[product].name,
    notice: '이 풀이는 테스트용 가짜 내용입니다. 실제 AI 풀이로 교체 예정입니다.',
    sections: [
      { title: '나의 사주 여덟 글자', body: `${p.year}년 ${p.month}월 ${p.day}일 ${p.hour ?? '(시간 모름)'}시` },
      { title: '풀이 (테스트)', body: '여기에 AI가 쓴 풀이가 들어갑니다.' },
    ],
  };
}

export function createAiReader() {
  throw new Error('AI 풀이는 API 키 연결 후 구현합니다.');
}
