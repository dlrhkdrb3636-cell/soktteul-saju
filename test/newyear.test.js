import test from 'node:test';
import assert from 'node:assert/strict';
import { createAiReader } from '../src/reader.js';
import { getChart, getYearFlow } from '../src/pillars.js';
import { analyze } from '../src/myeongri.js';

test('원국표 계산이 일반 명리 표와 일치한다 (경진·경오·을유·을해)', () => {
  const a = analyze({ year: '을해', month: '을유', day: '경오', hour: '경진' }, null, 1995, 2026);
  const t = a.원국표;
  assert.deepEqual([t.hour.천간십성, t.day.천간십성, t.month.천간십성, t.year.천간십성], ['비견', '일간', '정재', '정재']);
  assert.deepEqual([t.hour.지지십성, t.day.지지십성, t.month.지지십성, t.year.지지십성], ['편인', '정관', '겁재', '식신']);
  assert.deepEqual([t.hour.십이운성, t.day.십이운성, t.month.십이운성, t.year.십이운성], ['양', '목욕', '제왕', '병']);
  assert.deepEqual([t.hour.신살, t.day.신살, t.month.신살, t.year.신살], ['월살', '장성살', '육해살', '겁살']);
  assert.deepEqual(t.year.귀인, ['문창귀인', '태극귀인', '천주귀인']);
  assert.ok(t.hour.귀인.includes('월덕귀인') && t.day.귀인.includes('월덕귀인'));
  assert.equal(a.신강신약.level, '신강');
});

// 요청 내용에 맞춰 부분 JSON을 돌려주는 가짜 API
function partFetch() {
  const calls = [];
  const fn = async (url, init) => {
    calls.push(init);
    const u = JSON.parse(init.body).messages[0].content;
    let out;
    const mm = u.match(/중 (\d+)월과 (\d+)월만/);
    if (mm) out = { months: [+mm[1], +mm[2]].map((m) => ({ month: m, opportunity: 'a', caution: 'b', sentence: { phrase: 'c', reason: 'd' } })) };
    else if (u.includes('프롤로그와 제1장')) out = { prologue: { greeting: 'g', dayMaster: ['x'] }, ch1: { preview: '미리', grade: '소길' } };
    else { const k = u.match(/제(\d)장/)[1]; out = { [`ch${k}`]: { preview: { grade: '길', line: 'l' } } }; }
    return { ok: true, status: 200, json: async () => ({ content: [{ type: 'text', text: JSON.stringify(out) }], stop_reason: 'end_turn', usage: { input_tokens: 10, output_tokens: 20 } }) };
  };
  fn.calls = calls;
  return fn;
}

test('신년운세는 14번에 나눠 쓰고 9장 구성으로 합친다', async () => {
  const f = partFetch();
  const chart = getChart({ year: 1995, month: 10, day: 6, hour: 10, minute: 30 }, 'male');
  const r = await createAiReader({ apiKey: 'k', fetchImpl: f })({ product: 'newyear', chart, profile: { name: '광규', gender: 'male' }, message: '', yearFlow: getYearFlow(2027), birthYear: 1995 });
  assert.equal(f.calls.length, 14);
  assert.equal(r.format, 'newyear-v2');
  assert.deepEqual(r.chapters.ch7.months.map((m) => m.month), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  for (const k of ['ch1', 'ch2', 'ch3', 'ch4', 'ch5', 'ch6', 'ch8', 'ch9']) assert.ok(r.chapters[k], k);
  assert.equal(r.usage.calls, 14);
  assert.equal(r.data.세운.간지, '정미');
  assert.ok(!f.calls.some((c) => c.body.includes('"k"') && c.headers['x-api-key'] !== 'k'));
});

test('신년운세 한 부분이 길이 제한에서 잘리면 다시 요청한다', async () => {
  let n = 0;
  const base = partFetch();
  const f = async (url, init) => {
    n++;
    if (n === 1) return { ok: true, status: 200, json: async () => ({ content: [{ type: 'text', text: '{"pro' }], stop_reason: 'max_tokens', usage: {} }) };
    return base(url, init);
  };
  const chart = getChart({ year: 1995, month: 10, day: 6, hour: 10, minute: 30 }, 'male');
  const r = await createAiReader({ apiKey: 'k', fetchImpl: f, concurrency: 1 })({ product: 'newyear', chart, profile: {}, message: '', yearFlow: getYearFlow(2027), birthYear: 1995 });
  assert.ok(r.chapters.ch1);
});

test('모든 풀이 지시문에 공감 먼저 말투가 들어간다', async () => {
  const f = partFetch();
  const chart = getChart({ year: 1995, month: 10, day: 6, hour: 10, minute: 30 }, 'male');
  await createAiReader({ apiKey: 'k', fetchImpl: f })({ product: 'newyear', chart, profile: {}, message: '', yearFlow: getYearFlow(2027), birthYear: 1995 });
  assert.ok(f.calls.every((c) => JSON.parse(c.body).system.includes('가면 쓰고 사느라 얼마나 힘드셨어요')));
  const g = partFetch();
  await createAiReader({ apiKey: 'k', fetchImpl: async (u, i) => { g.calls.push(i); return { ok: true, status: 200, json: async () => ({ content: [{ type: 'text', text: '{"summary":"s","sections":[],"answer":""}' }], stop_reason: 'end_turn', usage: {} }) }; } })({ product: 'basic', chart, profile: {}, message: '' }).catch(() => {});
  assert.ok(JSON.parse(g.calls[0].body).system.includes('가면 쓰고 사느라 얼마나 힘드셨어요'));
});
