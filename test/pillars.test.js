import test from 'node:test';
import assert from 'node:assert/strict';
import { getPillars } from '../src/pillars.js';

// 2024 입춘은 한국시간 2월 4일 17시 27분경
test('입춘 직전은 전년 기둥', () => {
  const p = getPillars({ year: 2024, month: 2, day: 4, hour: 17, minute: 25 });
  assert.equal(p.year, '계묘');
  assert.equal(p.month, '을축');
});
test('입춘 직후는 새해 기둥', () => {
  const p = getPillars({ year: 2024, month: 2, day: 4, hour: 17, minute: 27 });
  assert.equal(p.year, '갑진');
  assert.equal(p.month, '병인');
});
test('23시대는 같은 날 임자시, 00시대는 다음 날 갑술일', () => {
  const a = getPillars({ year: 2024, month: 3, day: 10, hour: 23, minute: 30 });
  assert.equal(a.day, '계유');
  assert.equal(a.hour, '임자');
  const b = getPillars({ year: 2024, month: 3, day: 11, hour: 0, minute: 30 });
  assert.equal(b.day, '갑술');
  assert.equal(b.hour, '갑자');
});
// TODO: 시중 만세력 앱 2~3개와 대조한 검증 케이스 20건 추가
