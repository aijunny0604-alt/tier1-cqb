// 운송 작전의 글, 길, 조건, 보답. 그림과 움직임은 convoy.js, 차는 truck_mesh.js
import { KINDS } from './kinds.js';
// 저장(rpg 안, 모두 없어도 열린다): cv 지금 하는 일 { id, r 길, s 앞바퀴가 온 거리, L 남은 상자 종류, n0 처음 상자 수, dm 다음 상자가 부서지기까지 쌓인 충격, ev 지나온 사건 수, st } / cvd 끝낸 횟수 { id: n } / cvc 마지막으로 끝냈을 때의 해결 수
const hyp = Math.hypot, PI = Math.PI;
export const TR = { w: 2.06, f: 2.62, b: 2.98, wb: 3.3, fa: 1.72, H: 2.55 }; // 차 크기: 너비, 가운데에서 앞끝과 뒤끝까지, 앞뒤 바퀴 사이, 가운데에서 앞바퀴까지, 높이
// 길: 꺾이는 점들. 모서리는 r 만큼 둥글게 돈다. from 에서 출발해 to 에서 멈춘다(앞바퀴 기준 거리)
// ev: 길 위의 사건. at 에 앞바퀴가 다가가면 깨어난다. k 는 wall 막힌 길, amb 매복, zed 무리
export const ROADS = {
  main: { n: '큰길', t: '짧다. 매복이 두 번 있다', c: KINDS.quest.c, from: 6, P: [[86, 32.5], [43, 32.5], [43, 15]], r: 3.8, ev: [{ k: 'amb', at: 19, n: 3 }, { k: 'wall', at: 27.5 }, { k: 'zed', at: 36, n: 8 }, { k: 'amb', at: 45, n: 4 }] },
  back: { n: '뒷길', t: '한참 돌아간다. 무장한 적은 없다', c: '#8cc09d', from: 6, P: [[86, 32.5], [67.72, 32.5], [67.72, 15], [67.85, 9.5], [67.85, 4.85], [46.4, 4.85], [46.4, 9.6], [43, 14.6], [43, 27.5]], r: 3.6, ev: [{ k: 'zed', at: 30, n: 5 }, { k: 'zed', at: 49, n: 6 }, { k: 'wall', at: 69 }] },
  pier: { n: '부두 길', t: '', c: '#e0705a', from: 5.2, P: [[134.5, 27.55], [113.2, 27.55], [113.2, 38.1], [99.5, 38.1]], r: 3.8, ev: [] },
};
function build(R) { // 점 사이를 0.1m 간격으로 잘게 나눈다
  const P = R.P, O = [[...P[0]]]; for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], c = P[i + 1]; if (!c) { O.push([...b]); break; } const l1 = hyp(b[0] - a[0], b[1] - a[1]), l2 = hyp(c[0] - b[0], c[1] - b[1]), u = [(a[0] - b[0]) / l1, (a[1] - b[1]) / l1], v = [(c[0] - b[0]) / l2, (c[1] - b[1]) / l2], k = Math.acos(Math.max(-1, Math.min(1, u[0] * v[0] + u[1] * v[1]))), d = Math.min(R.r / Math.tan(k / 2), l1 * 0.49 + (i === 1 ? l1 * 0.4 : 0), l2 * 0.49 + (i === P.length - 2 ? l2 * 0.4 : 0)); const s = [b[0] + u[0] * d, b[1] + u[1] * d], e = [b[0] + v[0] * d, b[1] + v[1] * d]; for (let q = 0; q <= 16; q++) { const t = q / 16, m = 1 - t, w = Math.sin(k / 2), D = m * m + 2 * m * t * w + t * t; O.push([(s[0] * m * m + b[0] * 2 * m * t * w + e[0] * t * t) / D, (s[1] * m * m + b[1] * 2 * m * t * w + e[1] * t * t) / D]); } } // 원호(유리 이차 곡선)
  const Q = []; let left = 0; for (let i = 1; i < O.length; i++) { const [ax, az] = O[i - 1], [bx, bz] = O[i], l = hyp(bx - ax, bz - az); for (; left <= l; left += 0.1) Q.push([ax + (bx - ax) * left / (l || 1), az + (bz - az) * left / (l || 1)]); left -= l; } return Q;
}
for (const k in ROADS) { const R = ROADS[k]; R.Q = build(R); R.len = (R.Q.length - 1) * 0.1; R.to = R.len - 1.2; R.k = k; }
export function at(R, s, o = {}) { const k = Math.max(0, Math.min(R.Q.length - 1.001, s * 10)), i = k | 0, f = k - i, a = R.Q[i], b = R.Q[i + 1]; o.x = a[0] + (b[0] - a[0]) * f; o.z = a[1] + (b[1] - a[1]) * f; return o; }
const _f = {}, _b = {};
export function pose(R, s, o = {}) { // 앞바퀴 거리 s 일 때 차의 가운데, 방향, 앞바퀴가 꺾인 각
  at(R, s, _f); at(R, s - TR.wb, _b); const dx = _f.x - _b.x, dz = _f.z - _b.z, l = hyp(dx, dz) || 1, ux = dx / l, uz = dz / l; o.a = Math.atan2(ux, uz); o.x = _f.x - ux * TR.fa; o.z = _f.z - uz * TR.fa; at(R, s + 0.4, _b); const w = Math.atan2(_b.x - _f.x, _b.z - _f.z) - o.a; o.st = Math.atan2(Math.sin(w), Math.cos(w)); return o;
}
// 점 (x, z) 가 차 테두리에서 떨어진 거리(안이면 음수). m 은 앞으로 더 보는 길이
export function gapTo(o, x, z, m = 0) { const dx = x - o.x, dz = z - o.z, s = Math.sin(o.a), c = Math.cos(o.a), lz = dx * s + dz * c, lx = dx * c - dz * s, a = Math.abs(lx) - TR.w / 2, b = lz > 0 ? lz - TR.f - m : -lz - TR.b; return a > 0 && b > 0 ? hyp(a, b) : Math.max(a, b); }
export const local = (o, x, z) => { const dx = x - o.x, dz = z - o.z, s = Math.sin(o.a), c = Math.cos(o.a); return [dx * c - dz * s, dx * s + dz * c]; }; // [왼쪽, 앞쪽]
export const world = (o, lx, lz) => { const s = Math.sin(o.a), c = Math.cos(o.a); return [o.x + lx * c + lz * s, o.z - lx * s + lz * c]; };
// ───────── 일감 ─────────
// k: go 호송, cut 차단. L 실은 상자, per 온전한 상자마다 더 받는 돈, keep 창고로 들어오는 상자 수(온전한 것 가운데)
export const JOBS = [
  { id: 'cv1', cv: 1, k: 'go', main: 1, need: 'q5', lv: 4, th: 3, n: '약이 지나갈 길', w: ['문정아', '의무대 의사'], L: ['m', 'm', 'f', 'm', 'p', 'a'], keep: 2, pl: 'clinic', to: '의무대 앞', xp: 420, m: 900, per: 90, gift: [{ k: 'plate', n: 2 }, { k: 'med', n: 3 }],
    ask: ['봉쇄선에 약을 실은 트럭이 한 대 서 있어요. 운전하는 분은 이틀째 차에서 자고 있고요.', '길만 열리면 십 분이면 옵니다. 곁에서 걸어 줄 사람이 없을 뿐이에요.'], hi: ['기사', '정말 왔군요. 차는 제가 몰 테니 앞만 치워 주세요. 막히면 바로 서겠습니다.'], end: '트럭 소리를 듣고 환자들이 창문을 열었어요. 차가 들어온 건 봉쇄 뒤로 처음이에요.', tale: ['한서윤', '길 하나가 열렸어요. 이제 차가 다닐 수 있다는 걸 다들 압니다.'] },
  { id: 'cv2', cv: 1, k: 'go', re: 1, after: 'cv1', need: 'q5', lv: 4, th: 3, n: '다시 오는 트럭', w: ['기사', '물자 트럭'], L: ['m', 'f', 'a', 'f', 'p', 'm'], keep: 2, pl: 'clinic', to: '의무대 앞', xp: 210, m: 420, per: 60, gift: [], ask: ['한 차 더 실었습니다. 지난번처럼만 걸어 주시면 돼요.', '어느 길로 갈지는 정해 주세요. 저는 따라가겠습니다.'], hi: ['기사', '시동 걸어 뒀습니다. 신호만 주세요.'], end: '한 차 더 들어왔네요. 이제 다음 트럭을 기다리게 됐어요.' },
  { id: 'ct1', cv: 1, k: 'cut', re: 1, need: 'q8', lv: 5, th: 4, n: '검은 부두의 짐칸', w: ['백만호', '항구 상점'], L: ['a', 'p', 'f'], to: '항구 진입로', xp: 260, m: 620, per: 0, gift: [], ask: ['부두에서 트럭이 한 대 나오네. 사람들한테서 걷은 물건을 싣고 봉쇄선으로 빠져나가지.', '차를 세우고 도로 가져오게. 앞을 막아서거나 모는 놈을 막으면 서네.'], hi: ['백만호', '저기 나오는구먼. 짐칸에 실린 건 다 우리 동네 물건일세.'], end: '세웠구먼. 짐칸을 열어 보게. 들고 갈 만큼은 있을 걸세.' },
];
export const jobOf = (id) => JOBS.find((j) => j.id === id);
// 5번 의뢰 뒤에 한 번 들려오는 무전. 이미 끝까지 간 저장에서도 들린다
export const CVSAY = [['문정아', '약을 실은 트럭이 봉쇄선에 이틀째 서 있어요. 길이 막혀서 못 들어온대요.'], ['문정아', '급한 일이 끝나면 게시판을 봐 주세요. 곁에서 걸어 줄 사람이 필요해요.']];
for (const j of JOBS) { [j.who, j.r] = j.w; j.b = []; }
// 저장을 연다: 모르는 값은 버린다
export function cvOf(R) { const v = R.cv, j = v && jobOf(v.id), r = v && ROADS[v.r]; R.cvd = R.cvd || {}; if (!j || !r || !Array.isArray(v.L)) { R.cv = null; return R; } v.s = Math.max(r.from, Math.min(r.to, +v.s || r.from)); v.ev = v.ev | 0; v.dm = +v.dm || 0; v.n0 = v.n0 | 0 || j.L.length; v.L = v.L.filter((k) => 'amfp'.includes(k)).slice(0, 6); return R; }
