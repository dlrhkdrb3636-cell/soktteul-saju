// 입력 검증. 잘못된 날짜를 계산기에 넘기면 엉뚱한 사주가 나오므로 여기서 먼저 걸러낸다.
const isInt = (v) => Number.isInteger(v);

function daysInMonth(year, month) {
  return new Date(year, month, 0).getDate();
}

// 입력 화면의 시진 드롭다운 값 → 계산에 쓸 대표 시각(구간의 가운데).
// 화면은 국내 관례대로 30분 경계(예: 진시 07:30~09:29)를 쓰고, 계산기는 정각 경계(진시 07:00~08:59)를 쓴다.
// 가운데 시각(X시 30분)은 두 기준에서 같은 시진에 들어가므로, 손님이 고른 시진이 그대로 시주가 된다.
// 야자시(23:30~23:59)는 일주를 당일로 두는 서비스 정책에 맞춰 23:45로 계산한다.
export const SIJIN = {
  joja: { hour: 0, minute: 30, label: '조자시 (00:00 ~ 01:29)' },
  chuk: { hour: 2, minute: 30, label: '축시 (01:30 ~ 03:29)' },
  in: { hour: 4, minute: 30, label: '인시 (03:30 ~ 05:29)' },
  myo: { hour: 6, minute: 30, label: '묘시 (05:30 ~ 07:29)' },
  jin: { hour: 8, minute: 30, label: '진시 (07:30 ~ 09:29)' },
  sa: { hour: 10, minute: 30, label: '사시 (09:30 ~ 11:29)' },
  o: { hour: 12, minute: 30, label: '오시 (11:30 ~ 13:29)' },
  mi: { hour: 14, minute: 30, label: '미시 (13:30 ~ 15:29)' },
  sin: { hour: 16, minute: 30, label: '신시 (15:30 ~ 17:29)' },
  yu: { hour: 18, minute: 30, label: '유시 (17:30 ~ 19:29)' },
  sul: { hour: 20, minute: 30, label: '술시 (19:30 ~ 21:29)' },
  hae: { hour: 22, minute: 30, label: '해시 (21:30 ~ 23:29)' },
  yaja: { hour: 23, minute: 45, label: '야자시 (23:30 ~ 23:59)' },
};

export function validateBirth(b) {
  if (!b || typeof b !== 'object') return { ok: false, error: '생년월일시 정보가 필요합니다.' };
  const { year, month, day } = b;
  if (![year, month, day].every(isInt)) return { ok: false, error: '생년월일은 숫자여야 합니다.' };
  if (year < 1900 || year > 2050) return { ok: false, error: '1900~2050년생만 지원합니다.' };
  if (month < 1 || month > 12) return { ok: false, error: '월은 1~12 사이여야 합니다.' };

  // 음력 여부. 음력 날짜가 실제로 있는지(윤달 존재, 30일 유무)는 계산기가 확인하고, 없으면 서버가 400으로 돌려준다.
  if (b.isLunar !== undefined && typeof b.isLunar !== 'boolean') return { ok: false, error: '음력 여부가 올바르지 않습니다.' };
  if (b.isLeapMonth !== undefined && typeof b.isLeapMonth !== 'boolean') return { ok: false, error: '윤달 여부가 올바르지 않습니다.' };
  const isLunar = b.isLunar === true;
  const isLeapMonth = b.isLeapMonth === true;
  if (isLeapMonth && !isLunar) return { ok: false, error: '윤달은 음력일 때만 선택할 수 있습니다.' };
  if (isLunar) {
    if (day < 1 || day > 30) return { ok: false, error: '음력 일은 1~30 사이여야 합니다.' };
  } else if (day < 1 || day > daysInMonth(year, month)) {
    return { ok: false, error: '존재하지 않는 날짜입니다.' };
  }
  const base = { year, month, day, isLunar, isLeapMonth };

  // 시진으로 받은 경우(입력 화면 기본 방식)
  if (b.sijin !== undefined && b.sijin !== null) {
    const s = Object.hasOwn(SIJIN, b.sijin) ? SIJIN[b.sijin] : null;
    if (!s) return { ok: false, error: '태어난 시간 선택이 올바르지 않습니다.' };
    return { ok: true, value: { ...base, hour: s.hour, minute: s.minute } };
  }

  // 태어난 시간을 모르면 hour를 null로 보낸다 (시주 없이 풀이)
  const hourUnknown = b.hour === null || b.hour === undefined;
  if (!hourUnknown) {
    if (!isInt(b.hour) || b.hour < 0 || b.hour > 23) return { ok: false, error: '시는 0~23 사이여야 합니다.' };
    const minute = b.minute ?? 0;
    if (!isInt(minute) || minute < 0 || minute > 59) return { ok: false, error: '분은 0~59 사이여야 합니다.' };
  }
  return {
    ok: true,
    value: { ...base, hour: hourUnknown ? null : b.hour, minute: hourUnknown ? 0 : (b.minute ?? 0) },
  };
}
