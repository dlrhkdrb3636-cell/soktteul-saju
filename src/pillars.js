// 사주 네 기둥 계산. 날짜 계산은 라이브러리(코드)가 하고, AI는 풀이만 쓴다.
import { calculateFourPillars } from 'manseryeok';

const fmt = (p) => `${p.heavenlyStem}${p.earthlyBranch}`;

export function getPillars({ year, month, day, hour, minute = 0 }) {
  // 자시(23시대)는 야자시: 일주는 당일, 시주 천간은 당일 일간 기준으로 계산한다 (서비스 정책)
  const r = calculateFourPillars({ year, month, day, hour, minute, dayBoundary: 'midnight' });
  return { year: fmt(r.year), month: fmt(r.month), day: fmt(r.day), hour: fmt(r.hour) };
}
