// 사주 네 기둥 계산. 날짜 계산은 라이브러리(코드)가 하고, AI는 풀이만 쓴다.
import { calculateFourPillars } from 'manseryeok';

const fmt = (p) => `${p.heavenlyStem}${p.earthlyBranch}`;

// hour가 null이면 태어난 시간을 모르는 경우: 시주는 null로 돌려준다 (년·월·일주는 시간과 무관하게 계산)
// isLunar/isLeapMonth: 음력 생일이면 계산기가 양력으로 바꿔 계산한다. 없는 음력 날짜면 계산기가 오류를 던진다.
export function getPillars({ year, month, day, hour, minute = 0, isLunar = false, isLeapMonth = false }) {
  const unknownHour = hour === null || hour === undefined;
  // 자시(23시대)는 야자시: 일주는 당일, 시주 천간은 당일 일간 기준으로 계산한다 (서비스 정책)
  // 시간을 모를 때는 정오로 계산해 절기 경계 영향을 최소화하고 시주만 버린다
  const r = calculateFourPillars({
    year,
    month,
    day,
    hour: unknownHour ? 12 : hour,
    minute: unknownHour ? 0 : minute,
    isLunar,
    isLeapMonth,
    dayBoundary: 'midnight',
  });
  return {
    year: fmt(r.year),
    month: fmt(r.month),
    day: fmt(r.day),
    hour: unknownHour ? null : fmt(r.hour),
  };
}
