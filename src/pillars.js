// 사주 네 기둥 계산. 날짜 계산은 라이브러리(코드)가 하고, AI는 풀이만 쓴다.
import { calculateFourPillars } from 'manseryeok';

const fmt = (p) => `${p.heavenlyStem}${p.earthlyBranch}`;

// 과거 서머타임(1948~51, 1955~60, 1987~88)에 태어난 사람은 시계 시각에서 1시간을 뺀 시각으로 계산한다.
// 진태양시(경도·균시차) 보정은 하지 않는다: 이용자가 보는 일반 만세력 앱과 결과가 같도록 표준시 기준 유지 (서비스 정책).
// longitude 135 = 한국 표준시 자오선이라 경도 보정이 0이 되고, 균시차도 끈다.
const DST_ONLY = { longitude: 135, applyEquationOfTime: false, applyHistoricalDst: true };
// 라이브러리의 과거 시각 보정은 1954~61년 +8:30 표준시 구간도 함께 바꾸는데, 그 구간 규칙은 검증하지 못했다.
// 그래서 +8:30 구간과 겹치지 않는 서머타임 해(1948~51, 1987~88)에만 적용하고 나머지는 입력 시각 그대로 쓴다.
const DST_YEARS = new Set([1948, 1949, 1950, 1951, 1987, 1988]);
// 음력 입력도 라이브러리가 양력으로 바꾼 날짜 기준으로 보정한다(서머타임은 5~10월이라 음력·양력 해가 같다).
const solarOpt = (year) => (DST_YEARS.has(year) ? { trueSolarTime: DST_ONLY } : {});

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
    ...solarOpt(year),
  });
  return {
    year: fmt(r.year),
    month: fmt(r.month),
    day: fmt(r.day),
    hour: unknownHour ? null : fmt(r.hour),
  };
}

// ---- 풀이용 상세 정보 (AI에 넘기는 근거) ----
const ELEMENT = {
  갑: '목', 을: '목', 병: '화', 정: '화', 무: '토', 기: '토', 경: '금', 신: '금', 임: '수', 계: '수',
  인: '목', 묘: '목', 사: '화', 오: '화', 진: '토', 술: '토', 축: '토', 미: '토', 신지: '금', 유: '금', 해: '수', 자: '수',
};
const stemEl = (s) => ELEMENT[s];
const branchEl = (b) => (b === '신' ? ELEMENT['신지'] : ELEMENT[b]);

// 원국·십신·오행 개수·대운(성별이 있을 때)을 한 번에 계산한다. 계산은 모두 코드, AI는 이 값을 근거로 글만 쓴다.
export function getChart({ year, month, day, hour, minute = 0, isLunar = false, isLeapMonth = false }, gender) {
  const unknownHour = hour === null || hour === undefined;
  const r = calculateFourPillars({
    year, month, day,
    hour: unknownHour ? 12 : hour,
    minute: unknownHour ? 0 : minute,
    isLunar, isLeapMonth,
    dayBoundary: 'midnight',
    ...solarOpt(year),
    ...(gender ? { gender } : {}),
  });
  const keys = unknownHour ? ['year', 'month', 'day'] : ['year', 'month', 'day', 'hour'];
  const elements = { 목: 0, 화: 0, 토: 0, 금: 0, 수: 0 };
  for (const k of keys) {
    elements[stemEl(r[k].heavenlyStem)] += 1;
    elements[branchEl(r[k].earthlyBranch)] += 1;
  }
  const tenGods = {};
  for (const k of keys) tenGods[k] = r.tenGods[k];
  const luck = r.luckPillars
    ? r.luckPillars.pillars.slice(0, 8).map((l) => ({ age: l.age, pillar: l.korean }))
    : null;
  return {
    pillars: { year: fmt(r.year), month: fmt(r.month), day: fmt(r.day), hour: unknownHour ? null : fmt(r.hour) },
    dayMaster: `${r.day.heavenlyStem}(${stemEl(r.day.heavenlyStem)})`,
    tenGods,
    elements,
    luck,
  };
}

// 신년운세용: 그 해의 세운과 양력 1~12월의 월운
export function getYearFlow(targetYear) {
  const at = (m) => calculateFourPillars({ year: targetYear, month: m, day: 15, hour: 12, minute: 0, dayBoundary: 'midnight' });
  return {
    year: targetYear,
    yearPillar: fmt(at(6).year),
    months: Array.from({ length: 12 }, (_, i) => ({ month: i + 1, pillar: fmt(at(i + 1).month) })),
  };
}
