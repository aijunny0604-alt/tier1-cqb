// 방향별 실측 보행(100STYLE 모션캡처, CC BY 4.0)을 이동 방향·속도에 맞춰 섞는다. 위상 0=왼발 착지, 0.5=오른발 착지
import * as THREE from 'three';
import RAW from './gait.json';
const N = 32, DIR = { F: [0, 1], B: [0, -1], L: [1, 0], R: [-1, 0] };
const qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
const devQ = (a) => { let m = [0, 0, 0, 0]; for (let i = 0; i < a.length; i++) m[i % 4] += a[i]; const mi = new THREE.Quaternion(...m).normalize().invert(), o = new Float32Array(a.length); for (let i = 0; i < N; i++) { qa.fromArray(a, i * 4).multiply(mi); if (qa.w < 0) qa.set(-qa.x, -qa.y, -qa.z, -qa.w); qa.toArray(o, i * 4); } return o; };
const SET = {};
for (const st in RAW) { SET[st] = {}; for (const k in RAW[st]) { const c = RAW[st][k], d = DIR[k[1]], o = { T: c.T, st: c.st, d, cl: c.cl, cr: c.cr, kl: c.kl, kr: c.kr, H: c.H, qh: c.qh, qfl: c.qfl, qfr: c.qfr, dc: devQ(c.qc), dhd: devQ(c.qhd) };
  for (const s of ['L', 'R']) { const a = c['a' + s], m = a.reduce((x, y) => x + y, 0) / N; o['a' + s] = a.map((x) => x - m); const p = c['p' + s].slice(); for (let i = 0; i < N; i++) { p[i * 3] += m * c.st * d[0]; p[i * 3 + 2] += m * c.st * d[1]; } o['p' + s] = p; }
  SET[st][k] = o; } }
const S = [], push = (c, w) => { if (w > 0.004) S.push(c, w); };
const Q = (key, i, j, f, out) => { let x = 0, y = 0, z = 0, w = 0, rx = 0, ry = 0, rz = 0, rw = 1; for (let n = 0; n < S.length; n += 2) { const a = S[n][key], k = S[n + 1]; const px = a[i * 4] + (a[j * 4] - a[i * 4]) * f, py = a[i * 4 + 1] + (a[j * 4 + 1] - a[i * 4 + 1]) * f, pz = a[i * 4 + 2] + (a[j * 4 + 2] - a[i * 4 + 2]) * f, pw = a[i * 4 + 3] + (a[j * 4 + 3] - a[i * 4 + 3]) * f; if (!n) { rx = px; ry = py; rz = pz; rw = pw; } const s = px * rx + py * ry + pz * rz + pw * rw < 0 ? -k : k; x += px * s; y += py * s; z += pz * s; w += pw * s; } return out.set(x, y, z, w).normalize(); };
const V = (key, i, j, f, out) => { let x = 0, y = 0, z = 0; for (let n = 0; n < S.length; n += 2) { const a = S[n][key], k = S[n + 1]; x += (a[i * 3] + (a[j * 3] - a[i * 3]) * f) * k; y += (a[i * 3 + 1] + (a[j * 3 + 1] - a[i * 3 + 1]) * f) * k; z += (a[i * 3 + 2] + (a[j * 3 + 2] - a[i * 3 + 2]) * f) * k; } return out.set(x, y, z); };
const A = (key, i, j, f) => { let x = 0; for (let n = 0; n < S.length; n += 2) { const a = S[n][key]; x += (a[i] + (a[j] - a[i]) * f) * S[n + 1]; } return x; };
const K = (key, i, j, f, out) => { let x = 0, z = 0; for (let n = 0; n < S.length; n += 2) { const a = S[n][key], k = S[n + 1]; x += (a[i * 2] + (a[j * 2] - a[i * 2]) * f) * k; z += (a[i * 2 + 1] + (a[j * 2 + 1] - a[i * 2 + 1]) * f) * k; } return out.set(x, 0, z); };
export const mkGait = () => ({ L: new THREE.Vector3(), R: new THREE.Vector3(), H: new THREE.Vector3(), qh: new THREE.Quaternion(), qfl: new THREE.Quaternion(), qfr: new THREE.Quaternion(), dc: new THREE.Quaternion(), dhd: new THREE.Quaternion(), kl: new THREE.Vector3(), kr: new THREE.Vector3(), cl: 0, cr: 0, dph: 0, k: 1, run: 0 });
// dx,dz: 골반 기준 이동 방향(단위) · spd: m/s · tac 0~1: 낮은 전투 보행 비율 · leg: 다리 길이 · ph: 위상
export function gait(g, dx, dz, spd, tac, leg, ph) {
  S.length = 0; const run = g.run = THREE.MathUtils.smoothstep(spd, 1.35, 2.3), w = { F: dz > 0 ? dz * dz : 0, B: dz < 0 ? dz * dz : 0, L: dx > 0 ? dx * dx : 0, R: dx < 0 ? dx * dx : 0 }; let W = 0; for (const k in w) W += w[k]; if (W < 1e-4) { w.F = W = 1; }
  for (const k in w) { const x = w[k] / W; if (x <= 0) continue; push(SET.tac['w' + k], x * (1 - run) * tac); push(SET.tac['r' + k], x * run * tac); push(SET.nor['w' + k], x * (1 - run) * (1 - tac)); push(SET.nor['r' + k], x * run * (1 - tac)); }
  let st = 0, T = 0, n = 0; for (let i = 0; i < S.length; i += 2) { st += S[i].st * S[i + 1]; T += S[i].T * S[i + 1]; n += S[i + 1]; } for (let i = 1; i < S.length; i += 2) S[i] /= n; st = st / n * leg; T /= n;
  const r = Math.max(0.25, spd / (st / T)), cad = Math.min(1.95, Math.pow(r, 0.45) / T), len = spd / cad; g.dph = cad; g.k = len / st; // 빨라지면 보폭과 발 구름을 함께 키운다
  const x = (((ph % 1) + 1) % 1) * N, i = Math.floor(x) % N, j = (i + 1) % N, f = x - Math.floor(x), lift = leg * Math.min(1.15, 0.55 + 0.45 * g.k), b = leg;
  for (const s of ['L', 'R']) { const p = V('p' + s, i, j, f, g[s]), a = A('a' + s, i, j, f) * len; p.x = p.x * b + dx * a; p.z = p.z * b + dz * a; p.y *= lift; }
  V('H', i, j, f, g.H).multiplyScalar(leg); Q('qh', i, j, f, g.qh); Q('qfl', i, j, f, g.qfl); Q('qfr', i, j, f, g.qfr); Q('dc', i, j, f, g.dc); Q('dhd', i, j, f, g.dhd); K('kl', i, j, f, g.kl); K('kr', i, j, f, g.kr); g.cl = A('cl', i, j, f); g.cr = A('cr', i, j, f); return g;
}
