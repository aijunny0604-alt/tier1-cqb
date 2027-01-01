// 총소리 섞기 계산(화면도 소리 장치도 쓰지 않아 node 로 바로 확인한다)
// 파일을 재는 법: 첫 타격 = 최고점의 10%에서 처음 50%를 넘기까지 2ms 아래 · 늦은 타격 = 10~50ms 의 가장 큰 2ms 가 첫 8ms 보다 크지 않게 · 벌 사이 크기 = 천장을 지난 첫 200ms 의 귀 가중 크기 2dB 안 · 벌끼리 상관 = 첫 100ms 평균 0.6 아래 · 갈래 차이 = 1/3옥타브 평균 모양의 제곱평균 4dB 이상
// 층: 파열(own) · 몸통(bod) · 저역(sub) · 노리쇠(cyc) · 꼬리(tail) · 먼 총성(far30, far60)
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = (x) => x * x * (3 - 2 * x);

// 갈래: r 소총, m 기관단총, p 권총, s 산탄총, d 저격, g 기관총, l 유탄
const KIND = { rifle: 'r', smg: 'm', pistol: 'p', shot: 's', shotgun: 's', dmr: 'd', sniper: 'd', mg: 'g', lmg: 'g', gl: 'l' };
// 총마다 [갈래, 파열, 몸통, 저역, 꼬리, 노리쇠, 남이 쏠 때, 소음기 때, 소음기 갈래, 소음기 때 노리쇠, 먼 총성, 소음기 단 남의 총]. 값은 게임 길을 흉내 낸 계산으로 예전 크기에 맞췄다
export const GSND = {
  mk18: ['r', 2.317, 0.913, 0.761, 1.405, 0.265, 0.582, 1.823, 'r', 0.766, 0.865, 0.179],
  ak: ['r', 2.036, 0.847, 0.661, 1.221, 0.23, 0.642, 2.549, 'k', 1.07, 0.797, 0.165],
  g19: ['p', 2.157, 1.348, 0.332, 0.423, 0.177, 0.456, 1.958, 'p', 0.822, 0.867, 0.163],
  m1014: ['s', 2.747, 1.065, 1.268, 1.739, 0.327, 0.871, 1.266, 's', 0.532, 0.984, 0.248],
  m870: ['s', 1.76, 1.083, 0.838, 1.321, 0, 0.654, 1.048, 's', 0, 1.397, 0.323],
  hk416: ['r', 1.581, 1.604, 0.516, 0.953, 0.179, 0.552, 2.053, 'r', 0.862, 1.165, 0.163],
  marsl: ['r', 2.08, 2.023, 0.574, 1.167, 0.2, 0.492, 1.772, 'r', 0.744, 1.228, 0.195],
  ak74m: ['r', 1.834, 0.676, 0.624, 1.154, 0.217, 0.592, 2.344, 'k', 0.984, 0.88, 0.165],
  ak105: ['r', 2.062, 0.77, 0.695, 1.284, 0.242, 0.969, 2.428, 'k', 1.02, 0.55, 0.161],
  ak12: ['r', 1.973, 0.948, 0.611, 1.129, 0.212, 0.759, 1.893, 'k', 0.795, 0.675, 0.202],
  aksu: ['r', 1.815, 0.923, 0.559, 1.188, 0.194, 0.55, 2.796, 'k', 1.174, 1.023, 0.146],
  mpx: ['m', 1.553, 1.397, 0.209, 0.356, 0.167, 0.417, 1.904, 'p', 0.799, 0.848, 0.159],
  uzi: ['m', 1.727, 0.713, 0.261, 0.611, 0.209, 0.597, 1.796, 'p', 0.754, 0.628, 0.18],
  mp7: ['m', 1.406, 1.336, 0.281, 0.359, 0.225, 0.403, 1.459, 'm', 0.613, 0.878, 0.197],
  mk17: ['r', 2.685, 0.615, 0.645, 1.192, 0.224, 0.624, 1.505, 'd', 0.632, 1.035, 0.181],
  svd: ['d', 1.662, 1.419, 0.863, 1.24, 0.203, 0.458, 1.539, 'd', 0.646, 1.323, 0.184],
  spr4: ['d', 2.861, 1.305, 0.63, 0.984, 0, 0.492, 1.636, 'd', 0, 1.863, 0.209],
  m249: ['g', 3.042, 0.846, 0.744, 1.265, 0.238, 0.887, 2.065, 'r', 0.867, 0.717, 0.162],
  vhs: ['r', 1.974, 1.237, 0.748, 1.381, 0.26, 0.891, 2.03, 'r', 0.853, 0.574, 0.161],
  vec: ['m', 1.885, 1.26, 0.257, 0.437, 0.206, 0.493, 1.895, 'p', 0.796, 0.719, 0.16],
  pp19: ['m', 1.284, 1.683, 0.202, 0.429, 0.162, 0.456, 2.022, 'p', 0.849, 0.819, 0.16],
  s12: ['s', 2.041, 0.648, 1.162, 1.593, 0.3, 1.769, 1.464, 's', 0.615, 0.513, 0.231],
  de50: ['p', 1.237, 0.511, 0.318, 0.631, 0.17, 0.397, 1.779, 'p', 0.747, 1.0, 0.18],
  rsh: ['p', 1.191, 0.633, 0.327, 0.741, 0, 0.398, 2.306, 'p', 0, 0.996, 0.139],
  aps: ['p', 2.304, 1.263, 0.51, 0.578, 0.272, 0.559, 1.919, 'p', 0.806, 0.709, 0.167],
  gl06: ['l', 1.571, 0.689, 0.521, 0.805, 0, 0.587, 1.716, 's', 0, 0.641, 0.136],
};
export const FIRST = ['mk18', 'hk416', 'marsl', 'ak', 'ak74m', 'ak105', 'ak12', 'aksu', 'mpx', 'uzi', 'mp7', 'g19', 'm870', 'm1014']; // 처음부터 받는 총. 나머지는 필요할 때 받는다
const LEAD = { r: 'mk18', m: 'mpx', p: 'g19', s: 'm870', d: 'marsl', g: 'hk416', l: 'm870' }; // 제 소리가 아직 없을 때 대신 낼 총
const SUBC = { r: 'r', m: 'p', p: 'p', s: 's', d: 'd', g: 'r', l: 's' }, TAILC = { r: 'r', m: 'p', p: 'p', s: 's', d: 'r', g: 'r', l: 's' }, FARC = { r: 'r', m: 'p', p: 'p', s: 's', d: 'd', g: 'r', l: 's' };
const OUTT = { r: 1.1, m: 0.84, p: 1.05, s: 1.3, d: 1.2, g: 1.1, l: 1 }; // 바깥 꼬리 크기는 갈래끼리 함께 쓴다
export const FAR = {r30: 2.026, r60: 1.66, p30: 1.742, p60: 2.038, s30: 1.37, s60: 1.479, d30: 1.514, d60: 1.458}; // 먼 총성 파일마다의 크기 맞춤
export const count = { own: 6, bod: 3, cyc: 3, sub: 2, far: 3, sup: 6, al: 3 };

export function kindOf(w) {
  if (!w) return 'r'; if (GSND[w.id]) return GSND[w.id][0]; if (KIND[w.kind]) return KIND[w.kind];
  if (w.pellets) return 's'; if (w.blast) return 'l'; if (w.pistol) return 'p';
  if ((w.mag || 0) >= 60) return 'g'; if (w.auto === false && (w.range || 0) >= 55) return 'd'; if (w.auto !== false && (w.noise || 99) <= 20 && (w.range || 99) <= 34) return 'm'; return w.auto === false && (w.range || 99) <= 30 ? 'p' : 'r';
}
// 어느 파일로 낼지: 제 소리가 있으면 그것, 없으면 같은 갈래 총의 소리. has(id) 는 그 총의 소리를 받았는지
export function soundOf(w, has = () => true) {
  const k = kindOf(w), own = w && GSND[w.id] && has(w.id), id = own ? w.id : LEAD[k], g = GSND[id];
  return { id, k, own: !!own, sub: SUBC[k], tail: TAILC[k], far: FARC[k], a: g[1], b: g[2], s: g[3], t: g[4], to: OUTT[k], c: g[5], m: g[6], sg: g[7], sup: g[8], sc: g[9], fl: g[10], ms: g[11] };
}
export const supOf = (w) => !!w && (w.id === 'mp7' || !!w.sup);

export const SOUND_SPEED = 343;
export const delayOf = (d, own) => (own ? 0 : Math.max(0, d) / SOUND_SPEED);
export const distOf = (vol, o = {}) => (o.own ? 0 : o.d ?? clamp(1 - vol, 0, 1) * 28);
// 공기가 먹는 윗소리: 멀수록 낮게 자른다. 벽 너머는 더 둔하다
export const airCut = (d, muffled, vol = 1) => (muffled ? 650 + vol * 800 : d < 4 ? 0 : clamp(19000 * Math.exp(-(d - 4) / 17), 1900, 19000));
const KN = [0, 4, 8, 12, 16, 20, 25, 30, 40, 60], KG = [1.028, 1.011, 0.977, 0.963, 0.952, 0.969, 1.0, 1.0, 1.0, 1.0];
export function trim(d) { let i = 1; while (i < KN.length - 1 && d > KN[i]) i++; const t = clamp((d - KN[i - 1]) / (KN[i] - KN[i - 1]), 0, 1); return KG[i - 1] + (KG[i] - KG[i - 1]) * t; }
// 거리마다 층의 비율. 가까우면 파열과 몸통, 30m 쯤이면 먼 총성, 60m 로 가면 더 둔하고 울림이 큰 것으로 넘어간다
export function mixOf(d, { muffled = false, vol = 1, sup = false } = {}) {
  const x = sup ? 0 : ease(clamp((d - 12) / 16, 0, 1)), y = sup ? 0 : ease(clamp((d - 34) / 22, 0, 1)), near = Math.cos(x * Math.PI / 2), f = Math.sin(x * Math.PI / 2);
  return { near, body: near, far30: f * Math.cos(y * Math.PI / 2), far60: f * Math.sin(y * Math.PI / 2), sub: d < 9 ? 1 - d / 9 : 0, cyc: d < 7 ? 1 - d / 7 : 0, tail: 0.5 + 1.3 * ease(clamp(d / 45, 0, 1)), lp: airCut(d, muffled, vol), farLp: muffled ? 650 + vol * 800 : 0, k: trim(d), delay: delayOf(d) };
}
// 한 번에 나는 총소리 층의 한도. 층 하나가 한 자리다. 모자라면 차례로 비운다:
// 1) 첫 타격이 지나고 울림만 남은 남의 소리(오래된 것부터, 거리와 상관없이) 2) 더 먼 총의 곁 층(먼 것부터)
// 3) 그래도 첫 타격 한 층 놓을 자리가 없으면 남의 곁 층, 이미 친 타격. 그래서 새로 쏜 발은 늘 한 층은 난다
export class Voices {
  constructor(max = 40) { this.max = max; this.L = []; }
  sweep(t) { this.L = this.L.filter((v) => v.end > t); }
  used(t) { this.sweep(t); return this.L.length; }
  // d 거리(0 은 내 총), n 바라는 층 수, roll 은 골목 울림처럼 없어도 되는 소리. 돌려주는 값만큼만 낸다
  admit(t, d, n, roll = false) {
    let free = this.max - this.used(t); const old = (a, b) => a.hit - b.hit, far = (a, b) => b.d - a.d || a.hit - b.hit, one = d > 0 ? 1 : n;
    const take = (need, which, order) => { if (free >= need) return; for (const v of this.L.filter((q) => q.d > 0 && which(q)).sort(order)) { if (free >= need) break; free++; this.L.splice(this.L.indexOf(v), 1); if (v.cut) v.cut(); } };
    take(n, (v) => t >= v.hit + TAIL_AT, old); if (roll) return clamp(free, 0, n);
    take(n, (v) => !v.first && v.d > d + 0.5, far); take(one, (v) => !v.first, old); take(one, (v) => t >= v.hit + 0.08, old);
    return clamp(free, 1, n); // 막 친 타격만 가득하면 한도를 한두 층 넘긴다
  }
  // 층 하나를 적는다. hit 첫 타격이 들리는 때, first 그 발의 첫 타격인지, cut 끊는 함수
  add(t, d, dur, { hit = t, first = false, cut } = {}) { const v = { d, hit, first, end: t + dur, cut }; this.L.push(v); return v; }
}
const TAIL_AT = 0.3;
