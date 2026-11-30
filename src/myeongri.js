// 명리 세부 계산 (십이운성·12신살·귀인·오행 비율·신강신약·용신). 계산은 모두 코드가 하고 AI는 이 값을 근거로 글만 쓴다.
// 표는 널리 쓰이는 일반 기준을 따른다. 유파마다 다를 수 있는 값(용신 등)은 '억부 기준'임을 함께 표시한다.

const STEMS = ['갑', '을', '병', '정', '무', '기', '경', '신', '임', '계'];
const BRANCHES = ['자', '축', '인', '묘', '진', '사', '오', '미', '신', '유', '술', '해'];
const STEM_EL = { 갑: '목', 을: '목', 병: '화', 정: '화', 무: '토', 기: '토', 경: '금', 신: '금', 임: '수', 계: '수' };
const BRANCH_EL = { 자: '수', 축: '토', 인: '목', 묘: '목', 진: '토', 사: '화', 오: '화', 미: '토', 신: '금', 유: '금', 술: '토', 해: '수' };
const YANG = new Set(['갑', '병', '무', '경', '임']);
const GEN = { 목: '화', 화: '토', 토: '금', 금: '수', 수: '목' }; // 생하는 쪽
const CTRL = { 목: '토', 화: '금', 토: '수', 금: '목', 수: '화' }; // 극하는 쪽
const ELS = ['목', '화', '토', '금', '수'];
export const HANJA = {
  갑: '甲', 을: '乙', 병: '丙', 정: '丁', 무: '戊', 기: '己', 경: '庚', 신: '辛', 임: '壬', 계: '癸',
  자: '子', 축: '丑', 인: '寅', 묘: '卯', 진: '辰', 사: '巳', 오: '午', 미: '未', 신지: '申', 유: '酉', 술: '戌', 해: '亥',
};

// 지장간 (여기·중기·정기, 일수 비율)
const HIDDEN = {
  자: [['임', 10], ['계', 20]], 축: [['계', 9], ['신', 3], ['기', 18]], 인: [['무', 7], ['병', 7], ['갑', 16]],
  묘: [['갑', 10], ['을', 20]], 진: [['을', 9], ['계', 3], ['무', 18]], 사: [['무', 7], ['경', 7], ['병', 16]],
  오: [['병', 10], ['기', 9], ['정', 11]], 미: [['정', 9], ['을', 3], ['기', 18]], 신: [['무', 7], ['임', 7], ['경', 16]],
  유: [['경', 10], ['신', 20]], 술: [['신', 9], ['정', 3], ['무', 18]], 해: [['무', 7], ['갑', 7], ['임', 16]],
};

// 십성
export function tenGod(dayStem, otherStem) {
  const a = STEM_EL[dayStem], b = STEM_EL[otherStem];
  const same = YANG.has(dayStem) === YANG.has(otherStem);
  if (a === b) return same ? '비견' : '겁재';
  if (GEN[a] === b) return same ? '식신' : '상관';
  if (CTRL[a] === b) return same ? '편재' : '정재';
  if (CTRL[b] === a) return same ? '편관' : '정관';
  return same ? '편인' : '정인'; // GEN[b] === a
}
// 지지 십성은 정기(본기) 기준
export const branchTenGod = (dayStem, branch) => tenGod(dayStem, HIDDEN[branch][HIDDEN[branch].length - 1][0]);

// 십이운성 (일간 기준, 양간 순행·음간 역행)
const STAGES = ['장생', '목욕', '관대', '건록', '제왕', '쇠', '병', '사', '묘', '절', '태', '양'];
const BIRTH = { 갑: '해', 병: '인', 무: '인', 경: '사', 임: '신', 을: '오', 정: '유', 기: '유', 신: '자', 계: '묘' };
export function twelveStage(dayStem, branch) {
  const start = BRANCHES.indexOf(BIRTH[dayStem]);
  const i = BRANCHES.indexOf(branch);
  const d = YANG.has(dayStem) ? (i - start + 12) % 12 : (start - i + 12) % 12;
  return STAGES[d];
}

// 12신살 (일지 기준 삼합으로 겁살 자리를 정한다)
const SAL = ['겁살', '재살', '천살', '지살', '년살', '월살', '망신살', '장성살', '반안살', '역마살', '육해살', '화개살'];
const GROUP_START = { 인: '해', 오: '해', 술: '해', 신: '사', 자: '사', 진: '사', 사: '인', 유: '인', 축: '인', 해: '신', 묘: '신', 미: '신' };
export function twelveSal(baseBranch, branch) {
  const start = BRANCHES.indexOf(GROUP_START[baseBranch]);
  return SAL[(BRANCHES.indexOf(branch) - start + 12) % 12];
}

// 귀인 (일간·월지 기준)
const CHEONEUL = { 갑: ['축', '미'], 무: ['축', '미'], 경: ['축', '미'], 을: ['자', '신'], 기: ['자', '신'], 병: ['해', '유'], 정: ['해', '유'], 임: ['사', '묘'], 계: ['사', '묘'], 신: ['인', '오'] };
const MUNCHANG = { 갑: '사', 을: '오', 병: '신', 정: '유', 무: '신', 기: '유', 경: '해', 신: '자', 임: '인', 계: '묘' };
const TAEGEUK = { 갑: ['자', '오'], 을: ['자', '오'], 병: ['묘', '유'], 정: ['묘', '유'], 무: ['진', '술', '축', '미'], 기: ['진', '술', '축', '미'], 경: ['인', '해'], 신: ['인', '해'], 임: ['사', '신'], 계: ['사', '신'] };
const CHEONJU = { 갑: '사', 을: '오', 병: '사', 정: '오', 무: '신', 기: '유', 경: '해', 신: '자', 임: '인', 계: '묘' };
const WOLDEOK = { 인: '병', 오: '병', 술: '병', 신: '임', 자: '임', 진: '임', 해: '갑', 묘: '갑', 미: '갑', 사: '경', 유: '경', 축: '경' };
function nobles(dayStem, monthBranch, stem, branch) {
  const r = [];
  if (CHEONEUL[dayStem].includes(branch)) r.push('천을귀인');
  if (WOLDEOK[monthBranch] === stem) r.push('월덕귀인');
  if (MUNCHANG[dayStem] === branch) r.push('문창귀인');
  if (TAEGEUK[dayStem].includes(branch)) r.push('태극귀인');
  if (CHEONJU[dayStem] === branch) r.push('천주귀인');
  return r;
}

const split = (p) => ({ stem: p[0], branch: p[1] });

// 오행 비율: 천간 1, 지지는 지장간 일수 비율로 나누고 월지는 2배 (계절의 힘)
function elementRatio(pillars) {
  const w = { 목: 0, 화: 0, 토: 0, 금: 0, 수: 0 };
  for (const [k, p] of Object.entries(pillars)) {
    if (!p) continue;
    const { stem, branch } = split(p);
    w[STEM_EL[stem]] += 1;
    const bw = k === 'month' ? 2 : 1;
    const total = HIDDEN[branch].reduce((s, [, d]) => s + d, 0);
    for (const [s, d] of HIDDEN[branch]) w[STEM_EL[s]] += (bw * d) / total;
  }
  const sum = ELS.reduce((s, e) => s + w[e], 0);
  const pct = {};
  for (const e of ELS) pct[e] = Math.round((w[e] / sum) * 1000) / 10;
  return pct;
}
const ratioLabel = (v) => (v >= 35 ? '과다' : v >= 25 ? '발달' : v >= 12 ? '적정' : v > 0 ? '부족' : '없음');

// 신강신약 7단계: 나를 돕는 기운(비겁+인성) 비율로 판단
const LEVELS = ['극약', '태약', '신약', '중화', '신강', '태강', '극왕'];
function strength(dayEl, pct) {
  const help = pct[dayEl] + pct[Object.keys(GEN).find((e) => GEN[e] === dayEl)];
  const cut = [20, 30, 43, 57, 67, 80];
  const idx = cut.findIndex((c) => help < c);
  return { level: LEVELS[idx === -1 ? 6 : idx], helpPct: Math.round(help * 10) / 10, levels: LEVELS };
}

// 용신 (억부 기준): 강하면 가장 센 쪽을 누르거나 빼는 기운, 약하면 돕는 기운
function yongsin(dayEl, level, pct) {
  const resource = Object.keys(GEN).find((e) => GEN[e] === dayEl);
  const strong = ['신강', '태강', '극왕'].includes(level) || (level === '중화' && pct[dayEl] + pct[resource] >= 50);
  let yong;
  if (strong) {
    // 비겁이 무거우면 관성으로 누르고, 인성이 무거우면 재성으로 인성을 덜어낸다
    yong = pct[dayEl] >= pct[resource] ? Object.keys(CTRL).find((e) => CTRL[e] === dayEl) : CTRL[dayEl];
  } else {
    // 약할 때 관성이 세면 인성으로 통관, 아니면 비겁으로 버틴다
    const officer = Object.keys(CTRL).find((e) => CTRL[e] === dayEl);
    yong = pct[officer] >= pct[CTRL[dayEl]] ? resource : dayEl;
  }
  const hee = Object.keys(GEN).find((e) => GEN[e] === yong); // 용신을 생하는 기운
  const gi = Object.keys(CTRL).find((e) => CTRL[e] === yong); // 용신을 극하는 기운
  return { 용신: yong, 희신: hee, 기신: gi, 기준: '억부' };
}

// 원국 상세 표 (청월당식 원국표와 같은 항목)
export function analyze(pillars, luck, birthYear, targetYear) {
  const day = split(pillars.day);
  const month = split(pillars.month);
  const order = ['hour', 'day', 'month', 'year'];
  const table = {};
  for (const k of order) {
    const p = pillars[k];
    if (!p) { table[k] = null; continue; }
    const { stem, branch } = split(p);
    table[k] = {
      천간: stem, 지지: branch,
      천간십성: k === 'day' ? '일간' : tenGod(day.stem, stem),
      지지십성: branchTenGod(day.stem, branch),
      십이운성: twelveStage(day.stem, branch),
      신살: k === 'day' ? null : twelveSal(day.branch, branch),
      귀인: nobles(day.stem, month.branch, stem, branch),
      지장간: HIDDEN[branch].map(([s]) => s),
    };
  }
  // 일주의 신살은 일지 자신 기준이라 장성살 고정 (일지 삼합의 왕지일 때) → 일반 표기대로 일지도 같은 규칙으로 계산
  table.day.신살 = twelveSal(day.branch, day.branch);
  const pct = elementRatio(pillars);
  const dayEl = STEM_EL[day.stem];
  const st = strength(dayEl, pct);
  const age = targetYear - birthYear + 1; // 세는 나이
  const curLuck = luck ? [...luck].reverse().find((l) => l.age <= age) || null : null;
  return {
    원국표: table,
    오행비율: Object.fromEntries(ELS.map((e) => [e, { 비율: pct[e], 판정: ratioLabel(pct[e]) }])),
    신강신약: st,
    용신: yongsin(dayEl, st.level, pct),
    올해_대운: curLuck ? { ...curLuck, 세는나이: age } : null,
  };
}

// 세운·월운 글자가 원국과 맺는 관계 (십성·십이운성·신살) — 월별 풀이 근거
export function flowRelations(pillars, flowPillar) {
  const day = split(pillars.day);
  const { stem, branch } = split(flowPillar);
  return {
    간지: flowPillar,
    천간십성: tenGod(day.stem, stem),
    지지십성: branchTenGod(day.stem, branch),
    십이운성: twelveStage(day.stem, branch),
    신살: twelveSal(day.branch, branch),
    합충: relations(pillars, branch),
  };
}

// 지지 합·충·형·원진 (원국 지지와 들어오는 지지)
const CHUNG = ['자오', '축미', '인신', '묘유', '진술', '사해'];
const YUKHAP = ['자축', '인해', '묘술', '진유', '사신', '오미'];
const WONJIN = ['자미', '축오', '인유', '묘신', '진해', '사술'];
const HYUNG = ['인사', '사신', '인신', '축술', '술미', '축미', '자묘'];
const SELF = ['진', '오', '유', '해'];
const has = (list, a, b) => list.includes(a + b) || list.includes(b + a);
function relations(pillars, b) {
  const names = { year: '년지', month: '월지', day: '일지', hour: '시지' };
  const out = [];
  for (const [k, p] of Object.entries(pillars)) {
    if (!p) continue;
    const x = p[1];
    if (has(YUKHAP, x, b)) out.push(`${names[k]} ${x}${b} 육합`);
    if (has(CHUNG, x, b)) out.push(`${names[k]} ${x}${b} 충`);
    if (has(WONJIN, x, b)) out.push(`${names[k]} ${x}${b} 원진`);
    if (has(HYUNG, x, b)) out.push(`${names[k]} ${x}${b} 형`);
    if (x === b && SELF.includes(b)) out.push(`${names[k]} ${x}${b} 자형`);
  }
  return out;
}

export { STEMS, BRANCHES, STEM_EL, BRANCH_EL };
