import test from 'node:test';
import assert from 'node:assert/strict';
import { getPillars } from '../src/pillars.js';
import { validateBirth, SIJIN } from '../src/validate.js';

const calc = (birth) => {
  const v = validateBirth(birth);
  assert.ok(v.ok, v.error);
  return getPillars(v.value);
};

// 입력 화면의 시진을 고르면 그 시진이 그대로 시주의 지지가 되어야 한다
const expected = {
  joja: '자', chuk: '축', in: '인', myo: '묘', jin: '진', sa: '사',
  o: '오', mi: '미', sin: '신', yu: '유', sul: '술', hae: '해', yaja: '자',
};
for (const [code, branch] of Object.entries(expected)) {
  test(`시진 ${SIJIN[code].label} → 시주 지지 ${branch}`, () => {
    const p = calc({ year: 1995, month: 10, day: 6, sijin: code });
    assert.equal(p.hour.slice(-1), branch);
  });
}

test('시진 13개가 빠짐없이 정의되어 있다', () => {
  assert.deepEqual(Object.keys(SIJIN).sort(), Object.keys(expected).sort());
});

test('야자시는 일주가 당일, 조자시는 같은 날짜의 자정 이후', () => {
  const yaja = calc({ year: 2024, month: 3, day: 10, sijin: 'yaja' });
  assert.equal(yaja.day, '계유');
  assert.equal(yaja.hour, '임자');
  const joja = calc({ year: 2024, month: 3, day: 11, sijin: 'joja' });
  assert.equal(joja.day, '갑술');
  assert.equal(joja.hour, '갑자');
});

test('없는 시진 값은 거절', () => {
  assert.equal(validateBirth({ year: 1995, month: 10, day: 6, sijin: 'xx' }).ok, false);
  assert.equal(validateBirth({ year: 1995, month: 10, day: 6, sijin: 'toString' }).ok, false);
});

test('음력 생일은 같은 날의 양력과 같은 사주', () => {
  const lunar = calc({ year: 1992, month: 9, day: 29, isLunar: true, sijin: 'o' });
  const solar = calc({ year: 1992, month: 10, day: 24, sijin: 'o' });
  assert.deepEqual(lunar, solar);
});

test('윤달 여부에 따라 다른 날로 계산된다 (2023년 윤2월)', () => {
  const leap = calc({ year: 2023, month: 2, day: 1, isLunar: true, isLeapMonth: true, sijin: 'o' });
  const normal = calc({ year: 2023, month: 2, day: 1, isLunar: true, sijin: 'o' });
  assert.notEqual(leap.day, normal.day);
});

test('윤달은 음력일 때만 허용', () => {
  assert.equal(validateBirth({ year: 2023, month: 2, day: 1, isLeapMonth: true }).ok, false);
});

test('존재하지 않는 윤달은 계산 단계에서 오류', () => {
  const v = validateBirth({ year: 2024, month: 3, day: 1, isLunar: true, isLeapMonth: true, sijin: 'o' });
  assert.ok(v.ok);
  assert.throws(() => getPillars(v.value));
});

test('음력 30일은 입력 검증을 통과하고, 양력 2월 30일은 거절', () => {
  assert.equal(validateBirth({ year: 2023, month: 1, day: 30, isLunar: true }).ok, true);
  assert.equal(validateBirth({ year: 2023, month: 2, day: 30 }).ok, false);
});
