// 입력 검증. 잘못된 날짜를 계산기에 넘기면 엉뚱한 사주가 나오므로 여기서 먼저 걸러낸다.
const isInt = (v) => Number.isInteger(v);

function daysInMonth(year, month) {
  return new Date(year, month, 0).getDate();
}

export function validateBirth(b) {
  if (!b || typeof b !== 'object') return { ok: false, error: '생년월일시 정보가 필요합니다.' };
  const { year, month, day } = b;
  if (![year, month, day].every(isInt)) return { ok: false, error: '생년월일은 숫자여야 합니다.' };
  if (year < 1900 || year > 2050) return { ok: false, error: '1900~2050년생만 지원합니다.' };
  if (month < 1 || month > 12) return { ok: false, error: '월은 1~12 사이여야 합니다.' };
  if (day < 1 || day > daysInMonth(year, month)) return { ok: false, error: '존재하지 않는 날짜입니다.' };

  // 태어난 시간을 모르면 hour를 null로 보낸다 (시주 없이 풀이)
  const hourUnknown = b.hour === null || b.hour === undefined;
  if (!hourUnknown) {
    if (!isInt(b.hour) || b.hour < 0 || b.hour > 23) return { ok: false, error: '시는 0~23 사이여야 합니다.' };
    const minute = b.minute ?? 0;
    if (!isInt(minute) || minute < 0 || minute > 59) return { ok: false, error: '분은 0~59 사이여야 합니다.' };
  }
  return {
    ok: true,
    value: { year, month, day, hour: hourUnknown ? null : b.hour, minute: hourUnknown ? 0 : (b.minute ?? 0) },
  };
}
