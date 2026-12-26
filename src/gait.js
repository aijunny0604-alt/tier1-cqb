// 방향별 실측 보행(100STYLE 모션캡처, CC BY 4.0)을 이동 방향·속도에 맞춰 섞는다. 위상 0=왼발 착지, 0.5=오른발 착지
import * as THREE from 'three';
import RAW from './gait.json';
const N = 32, DIR = { F: [0, 1], B: [0, -1], L: [1, 0], R: [-1, 0] };
const qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
const devQ = (a) => { let m = [0, 0, 0, 0]; for (let i = 0; i < a.length; i++) m[i % 4] += a[i]; const mi = new THREE.Quaternion(...m).normalize().invert(), o = new Float32Array(a.length); for (let i = 0; i < N; i++) { qa.fromArray(a, i * 4).multiply(mi); if (qa.w < 0) qa.set(-qa.x, -qa.y, -qa.z, -qa.w); qa.toArray(o, i * 4); } return o; };
// 녹화한 한 걸음의 끝과 처음은 조금 어긋나 있다 → 어긋난 만큼을 한 바퀴에 고르게 나눠 이음매를 없애고, 이음매 근처만 살짝 고른다
function closeLoop(a, n) {
  const o = Float64Array.from(a), at = (i, k) => o[i * n + k];
  if (n === 4) for (let i = 1; i < N; i++) { let d = 0; for (let k = 0; k < 4; k++) d += at(i, k) * at(i - 1, k); if (d < 0) for (let k = 0; k < 4; k++) o[i * 4 + k] *= -1; }
  let sg = 1; if (n === 4) { let d = 0; for (let k = 0; k < 4; k++) d += at(0, k) * at(N - 1, k); if (d < 0) sg = -1; }
  for (let k = 0; k < n; k++) { const end = at(N - 1, k) + (at(N - 1, k) - at(N - 2, k) + sg * (at(1, k) - at(0, k))) / 2, e = end - sg * at(0, k); for (let i = 0; i < N; i++) o[i * n + k] -= e * ((i + 0.5) / N - 0.5); }
  const c = o.slice(), g = (i, k) => (i < 0 ? sg * c[(i + N) * n + k] : i >= N ? sg * c[(i - N) * n + k] : c[i * n + k]);
  for (let i = -3; i <= 3; i++) { const j = (i + N) % N, w = 1 - Math.abs(i) / 4; for (let k = 0; k < n; k++) o[j * n + k] = c[j * n + k] * (1 - w * 0.5) + (g(j - 1, k) + g(j + 1, k)) * w * 0.25; }
  if (n === 4) for (let i = 0; i < N; i++) { const l = Math.hypot(at(i, 0), at(i, 1), at(i, 2), at(i, 3)) || 1; for (let k = 0; k < 4; k++) o[i * 4 + k] /= l; }
  return Array.from(o);
}
const SET = {};
for (const st in RAW) { SET[st] = {}; for (const k in RAW[st]) { const c = { ...RAW[st][k] }; for (const [q, n] of [['H', 3], ['qh', 4], ['qc', 4], ['qhd', 4], ['qfl', 4], ['qfr', 4], ['kl', 2], ['kr', 2]]) c[q] = closeLoop(c[q], n); for (const q of ['kl', 'kr']) for (let n = 0; n < 4; n++) { const v = c[q]; c[q] = v.map((x, i) => x * 0.5 + (v[(i + 2) % 64] + v[(i + 62) % 64]) * 0.25); } /* 다리를 거의 폈을 때 무릎 방향이 홱 돌지 않게 */ const d = DIR[k[1]], o = { T: c.T, st: c.st, d, cl: c.cl, cr: c.cr, kl: c.kl, kr: c.kr, H: c.H, qh: c.qh, qfl: c.qfl, qfr: c.qfr, dc: devQ(c.qc), dhd: devQ(c.qhd) };
  for (const s of ['L', 'R']) { const a = c['a' + s], m = a.reduce((x, y) => x + y, 0) / N; o['a' + s] = a.map((x) => x - m); const p = c['p' + s].slice(); for (let i = 0; i < N; i++) { p[i * 3] += m * c.st * d[0]; p[i * 3 + 2] += m * c.st * d[1]; } o['p' + s] = p; }
  SET[st][k] = o; } }
const S = [], push = (c, w) => { if (w > 0.004) S.push(c, w); };
// 네 점 곡선 보간(Catmull-Rom): 표본 사이에서 속도가 꺾이지 않는다
const C4 = [0, 0, 0, 0], I4 = [0, 0, 0, 0], at4 = (i, f) => { const f2 = f * f, f3 = f2 * f; C4[0] = -0.5 * f3 + f2 - 0.5 * f; C4[1] = 1.5 * f3 - 2.5 * f2 + 1; C4[2] = -1.5 * f3 + 2 * f2 + 0.5 * f; C4[3] = 0.5 * f3 - 0.5 * f2; for (let k = 0; k < 4; k++) I4[k] = (i + k - 1 + N) % N; };
const Q = (key, out) => { let x = 0, y = 0, z = 0, w = 0, rx = 0, ry = 0, rz = 0, rw = 0; for (let n = 0; n < S.length; n += 2) { const a = S[n][key], k = S[n + 1], b = I4[1] * 4; if (!n) { rx = a[b]; ry = a[b + 1]; rz = a[b + 2]; rw = a[b + 3]; } for (let c = 0; c < 4; c++) { const p = I4[c] * 4, s = (a[p] * rx + a[p + 1] * ry + a[p + 2] * rz + a[p + 3] * rw < 0 ? -k : k) * C4[c]; x += a[p] * s; y += a[p + 1] * s; z += a[p + 2] * s; w += a[p + 3] * s; } } return out.set(x, y, z, w).normalize(); };
const V = (key, out) => { let x = 0, y = 0, z = 0; for (let n = 0; n < S.length; n += 2) { const a = S[n][key], k = S[n + 1]; for (let c = 0; c < 4; c++) { const p = I4[c] * 3, s = C4[c] * k; x += a[p] * s; y += a[p + 1] * s; z += a[p + 2] * s; } } return out.set(x, y, z); };
const A = (key) => { let x = 0; for (let n = 0; n < S.length; n += 2) { const a = S[n][key]; for (let c = 0; c < 4; c++) x += a[I4[c]] * C4[c] * S[n + 1]; } return x; };
const K = (key, out) => { let x = 0, z = 0; for (let n = 0; n < S.length; n += 2) { const a = S[n][key], k = S[n + 1]; for (let c = 0; c < 4; c++) { const p = I4[c] * 2, s = C4[c] * k; x += a[p] * s; z += a[p + 1] * s; } } return out.set(x, 0, z); };
export const mkGait = () => ({ L: new THREE.Vector3(), R: new THREE.Vector3(), H: new THREE.Vector3(), qh: new THREE.Quaternion(), qfl: new THREE.Quaternion(), qfr: new THREE.Quaternion(), dc: new THREE.Quaternion(), dhd: new THREE.Quaternion(), kl: new THREE.Vector3(), kr: new THREE.Vector3(), cl: 0, cr: 0, dph: 0, k: 1, run: 0 });
// dx,dz: 골반 기준 이동 방향(단위) · spd: m/s · tac 0~1: 낮은 전투 보행 비율 · leg: 다리 길이 · ph: 위상
export function gait(g, dx, dz, spd, tac, leg, ph) {
  S.length = 0; const run = g.run = THREE.MathUtils.smoothstep(spd, 1.35, 2.3), w = { F: dz > 0 ? dz * dz : 0, B: dz < 0 ? dz * dz : 0, L: dx > 0 ? dx * dx : 0, R: dx < 0 ? dx * dx : 0 }; let W = 0; for (const k in w) W += w[k]; if (W < 1e-4) { w.F = W = 1; }
  for (const k in w) { const x = w[k] / W; if (x <= 0) continue; push(SET.tac['w' + k], x * (1 - run) * tac); push(SET.tac['r' + k], x * run * tac); push(SET.nor['w' + k], x * (1 - run) * (1 - tac)); push(SET.nor['r' + k], x * run * (1 - tac)); }
  let st = 0, T = 0, n = 0; for (let i = 0; i < S.length; i += 2) { st += S[i].st * S[i + 1]; T += S[i].T * S[i + 1]; n += S[i + 1]; } for (let i = 1; i < S.length; i += 2) S[i] /= n; st = st / n * leg; T /= n;
  const r = Math.max(0.25, spd / (st / T)), cad = Math.min(1.95, Math.pow(r, 0.45) / T), len = spd / cad; g.dph = cad; g.k = len / st; // 빨라지면 보폭과 발 구름을 함께 키운다
  const x = (((ph % 1) + 1) % 1) * N, i = Math.floor(x) % N, f = x - Math.floor(x), lift = leg * Math.min(1.15, 0.55 + 0.45 * g.k), b = leg; at4(i, f);
  for (const s of ['L', 'R']) { const p = V('p' + s, g[s]), a = A('a' + s) * len; p.x = p.x * b + dx * a; p.z = p.z * b + dz * a; p.y *= lift; }
  V('H', g.H).multiplyScalar(leg); Q('qh', g.qh); Q('qfl', g.qfl); Q('qfr', g.qfr); Q('dc', g.dc); Q('dhd', g.dhd); K('kl', g.kl); K('kr', g.kr); g.cl = A('cl'); g.cr = A('cr'); return g;
}
