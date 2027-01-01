// 총소리 섞기 계산(화면도 소리 장치도 쓰지 않아 node 로 바로 확인한다)
// 층: 파열(own) · 몸통(bod) · 저역(sub) · 노리쇠(cyc) · 꼬리(tail) · 먼 총성(far30, far60)
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = (x) => x * x * (3 - 2 * x);

// 갈래: r 소총, m 기관단총, p 권총, s 산탄총, d 저격, g 기관총, l 유탄
const KIND = { rifle: 'r', smg: 'm', pistol: 'p', shot: 's', shotgun: 's', dmr: 'd', sniper: 'd', mg: 'g', lmg: 'g', gl: 'l' };
// 총마다 [갈래, 파열, 몸통, 저역, 꼬리, 노리쇠, 남이 쏠 때, 소음기 때, 소음기 갈래, 소음기 때 노리쇠, 먼 총성, 소음기 단 남의 총]. 값은 게임 길을 흉내 낸 계산으로 예전 크기에 맞췄다
export const GSND = {
  mk18: ['r', 1.653, 0.93, 0.761, 1.405, 0.265, 0.677, 1.632, 'r', 0.686, 0.745, 0.229],
  ak: ['r', 1.437, 0.647, 0.661, 1.221, 0.23, 0.585, 2.168, 'k', 0.911, 0.861, 0.197],
  g19: ['p', 1.105, 1.381, 0.332, 0.423, 0.177, 0.42, 1.674, 'p', 0.703, 0.94, 0.193],
  m1014: ['s', 2.046, 1.604, 1.268, 1.739, 0.327, 0.965, 1.234, 's', 0.518, 0.876, 0.303],
  m870: ['s', 1.352, 0.946, 0.838, 1.321, 0, 0.755, 1.018, 's', 0, 1.192, 0.395],
  hk416: ['r', 1.121, 1.401, 0.516, 0.953, 0.179, 0.511, 1.834, 'r', 0.77, 1.256, 0.208],
  marsl: ['r', 1.249, 1.186, 0.574, 1.167, 0.2, 0.395, 1.596, 'r', 0.67, 1.537, 0.248],
  ak74m: ['r', 1.357, 0.611, 0.624, 1.154, 0.217, 0.589, 2.034, 'k', 0.854, 0.891, 0.195],
  ak105: ['r', 1.51, 0.68, 0.695, 1.284, 0.242, 0.884, 2.061, 'k', 0.866, 0.611, 0.194],
  ak12: ['r', 1.328, 0.93, 0.611, 1.129, 0.212, 0.646, 1.672, 'k', 0.702, 0.796, 0.234],
  aksu: ['r', 1.215, 0.851, 0.559, 1.188, 0.194, 0.525, 2.361, 'k', 0.991, 1.073, 0.176],
  mpx: ['m', 1.047, 1.308, 0.209, 0.356, 0.167, 0.393, 1.619, 'p', 0.68, 0.902, 0.189],
  uzi: ['m', 1.307, 0.588, 0.261, 0.611, 0.209, 0.576, 1.529, 'p', 0.642, 0.65, 0.213],
  mp7: ['m', 1.406, 1.336, 0.281, 0.359, 0.225, 0.403, 1.435, 'm', 0.603, 0.878, 0.224],
  mk17: ['r', 1.402, 0.631, 0.645, 1.192, 0.224, 0.638, 1.559, 'd', 0.655, 0.985, 0.249],
  svd: ['d', 1.269, 1.586, 0.863, 1.24, 0.203, 0.44, 1.557, 'd', 0.654, 1.384, 0.257],
  spr4: ['d', 0.927, 1.158, 0.63, 0.984, 0, 0.489, 1.687, 'd', 0, 1.874, 0.288],
  m249: ['g', 1.489, 1.042, 0.744, 1.265, 0.238, 0.676, 1.818, 'r', 0.763, 0.949, 0.21],
  vhs: ['r', 1.625, 1.138, 0.748, 1.381, 0.26, 0.847, 1.792, 'r', 0.753, 0.598, 0.209],
  vec: ['m', 1.285, 1.221, 0.257, 0.437, 0.206, 0.445, 1.617, 'p', 0.679, 0.794, 0.189],
  pp19: ['m', 1.01, 1.262, 0.202, 0.429, 0.162, 0.436, 1.695, 'p', 0.712, 0.855, 0.193],
  s12: ['s', 1.874, 0.843, 1.162, 1.593, 0.3, 1.805, 1.412, 's', 0.593, 0.482, 0.286],
  de50: ['p', 1.06, 0.477, 0.318, 0.631, 0.17, 0.331, 1.539, 'p', 0.646, 1.196, 0.21],
  rsh: ['p', 1.09, 0.49, 0.327, 0.741, 0, 0.339, 1.847, 'p', 0, 1.168, 0.174],
  aps: ['p', 1.699, 1.189, 0.51, 0.578, 0.272, 0.593, 1.62, 'p', 0.68, 0.661, 0.199],
  gl06: ['l', 0.947, 0.426, 0.521, 0.805, 0, 0.525, 1.65, 's', 0, 0.705, 0.168],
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
const KN = [0, 4, 8, 12, 16, 20, 25, 30, 40, 60], KG = [1.02, 1.006, 0.977, 0.966, 0.943, 0.962, 1.0, 1.0, 1.0, 1.0];
export function trim(d) { let i = 1; while (i < KN.length - 1 && d > KN[i]) i++; const t = clamp((d - KN[i - 1]) / (KN[i] - KN[i - 1]), 0, 1); return KG[i - 1] + (KG[i] - KG[i - 1]) * t; }
// 거리마다 층의 비율. 가까우면 파열과 몸통, 30m 쯤이면 먼 총성, 60m 로 가면 더 둔하고 울림이 큰 것으로 넘어간다
export function mixOf(d, { muffled = false, vol = 1, sup = false } = {}) {
  const x = sup ? 0 : ease(clamp((d - 12) / 16, 0, 1)), y = sup ? 0 : ease(clamp((d - 34) / 22, 0, 1)), near = Math.cos(x * Math.PI / 2), f = Math.sin(x * Math.PI / 2);
  return { near, body: near, far30: f * Math.cos(y * Math.PI / 2), far60: f * Math.sin(y * Math.PI / 2), sub: d < 9 ? 1 - d / 9 : 0, cyc: d < 7 ? 1 - d / 7 : 0, tail: 0.5 + 1.3 * ease(clamp(d / 45, 0, 1)), lp: airCut(d, muffled, vol), farLp: muffled ? 650 + vol * 800 : 0, k: trim(d), delay: delayOf(d) };
}
// 한 번에 나는 총소리 수. 모자라면 먼 총부터 끊고, 새로 온 것이 가장 멀면 그 층을 줄인다
export class Voices {
  constructor(max = 40) { this.max = max; this.L = []; }
  sweep(t) { this.L = this.L.filter((v) => v.end > t); }
  used(t) { this.sweep(t); return this.L.reduce((n, v) => n + v.n, 0); }
  admit(t, d, n) {
    let free = this.max - this.used(t); if (free < n) for (const v of this.L.filter((q) => q.d > d + 0.5).sort((a, b) => b.d - a.d)) { if (free >= n) break; free += v.n; this.L.splice(this.L.indexOf(v), 1); if (v.cut) v.cut(); }
    return clamp(free, 0, n);
  }
  add(t, d, n, dur, cut) { if (n > 0) this.L.push({ d, n, end: t + dur, cut }); }
}
