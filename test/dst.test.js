import test from 'node:test';
import assert from 'node:assert/strict';
import { getPillars, getChart } from '../src/pillars.js';

// 1988 서머타임: 5/8 02:00 ~ 10/9 03:00. 시계 23:30은 실제로는 22:30(해시)이다.
test('서머타임 기간(1988-05-24 23:30)은 1시간 빼서 해시', () => {
  const p = getPillars({ year: 1988, month: 5, day: 24, hour: 23, minute: 30 });
  assert.equal(p.day, '기묘');
  assert.equal(p.hour, '을해');
});
test('서머타임 기간의 정오 무렵은 시주가 그대로(12:10 -> 11:10 오시)', () => {
  const p = getPillars({ year: 1988, month: 5, day: 24, hour: 12, minute: 10 });
  assert.equal(p.hour, '경오');
});
test('서머타임이 아닌 겨울(1988-12-24 23:30)은 그대로 자시', () => {
  const p = getPillars({ year: 1988, month: 12, day: 24, hour: 23, minute: 30 });
  assert.equal(p.hour.endsWith('자'), true);
});
test('서머타임 시작 전(1988-05-08 00:30)은 보정하지 않는다', () => {
  const p = getPillars({ year: 1988, month: 5, day: 8, hour: 0, minute: 30 });
  assert.equal(p.hour.endsWith('자'), true);
});
test('서머타임이 없던 해(2015)는 23:40도 자시 그대로', () => {
  const p = getPillars({ year: 2015, month: 6, day: 1, hour: 23, minute: 40 });
  assert.equal(p.hour, '임자');
});
test('진태양시 보정은 하지 않는다: 1995-10-06 09:30은 표준시 그대로 사시', () => {
  const p = getPillars({ year: 1995, month: 10, day: 6, hour: 9, minute: 30 });
  assert.equal(p.hour, '신사');
});
test('음력 입력도 같은 보정(음력 1988-04-10 23:30 = 양력 5/25)', () => {
  const p = getPillars({ year: 1988, month: 4, day: 10, hour: 23, minute: 30, isLunar: true });
  assert.equal(p.hour, '정해');
});
test('+8:30 표준시 구간(1957)은 검증 전이라 입력 시각 그대로', () => {
  const p = getPillars({ year: 1957, month: 6, day: 1, hour: 0, minute: 10 });
  assert.equal(p.day, '갑진');
  assert.equal(p.hour.endsWith('자'), true);
});
test('getChart도 같은 보정을 쓴다(시주 일치)', () => {
  const input = { year: 1988, month: 5, day: 24, hour: 23, minute: 30 };
  const c = getChart(input, 'male');
  const p = getPillars(input);
  const h = JSON.stringify(c).includes(p.hour);
  assert.equal(h, true);
});
