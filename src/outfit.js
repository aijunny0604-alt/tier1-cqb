// 무장 세력 복장: 같은 몸에 옷을 여러 벌 만들어 입힌다. 색·무늬는 바인드 포즈 위치로 나눠 셰이더에서 칠하고,
// 두건·조끼·후드·목도리는 몸 표면에 광선을 쏴 두께만큼 띄운 천을 만들어 몸의 뼈 가중치를 그대로 물려받는다(움직여도 붙어 다님)
import * as THREE from 'three';
import { fabric } from './fabric.js';
import { runNow } from './entry.js';
const PI = Math.PI, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rad = (d) => d * PI / 180, C = (h) => { const c = new THREE.Color(h), m = (c.r + c.g + c.b) / 3, k = 0.62, s = 0.26; return new THREE.Vector3(...[c.r, c.g, c.b].map((q) => (q + (m - q) * s) * k)); }; // 오래 입어 바랜 색
// top 상의(소매) · shirt 앞섶 사이로 보이는 속옷 · pant 바지 · mask 복면 · skin 피부색 배율 · plaid 체크 두 번째 색 · roll 소매 걷음 · hand 맨손 · denim 청바지 물빠짐 · line 바지 옆줄
export const FITS = [
  { top: 0x8a7a5c, shirt: 0x2b2d30, pant: 0x33465f, denim: 1, mask: 0x1c1d1f, hand: 1, vest: 0x6d5a3c, wrap: ['kef', 0xb9b2a4, 0x7d2620], rig: 0x4a3a26 }, // 붉은 체크 두건, 카키 재킷, 청바지
  { top: 0x74302a, plaid: 0x1f2024, shirt: 0x8d8a82, pant: 0x26344a, denim: 1, mask: 0x17181a, hand: 1, roll: 1, rig: 0x39402c }, // 체크 셔츠 걷어 입고 복면
  { top: 0x4a4f38, shirt: 0x9a968c, pant: 0x86775a, mask: 0x3a3d2e, vest: 0x4a4f38, scarf: ['kef', 0xb4b0a6, 0x202226], rig: 0x5d5238, pack: 1 }, // 올리브 야전 재킷, 흑백 두건을 목에
  { top: 0x5a5d62, shirt: 0x5a5d62, pant: 0x1b1d22, line: 0xb8b8b4, mask: 0x141517, hand: 1, hood: 0x5a5d62, rig: 0x6b5b3e }, // 회색 후드, 옆줄 운동복 바지
  { top: 0xa8a49a, shirt: 0xa8a49a, pant: 0x4d4b45, mask: 0x202124, hand: 1, roll: 1, vest: 0x3b2618, wrap: ['plain', 0x2c2e2f, 0x2c2e2f], rig: 0x2b2a24, skin: 0.72 }, // 걷은 셔츠에 가죽 조끼, 검은 두건
  { top: 0x2b3a52, shirt: 0xa09c92, pant: 0x6a5f4a, mask: 0x4b3a2a, hand: 1, vest: 0x2b3a52, scarf: ['plain', 0x7a6a4a, 0x7a6a4a], rig: 0x3a3528, skin: 0.85 }, // 남색 작업복, 모래색 목도리
  { top: 0x1d1e20, shirt: 0x1d1e20, pant: 0x3d3f3a, mask: 0x121314, scarf: ['kef', 0x9f9a8c, 0x26282a], armor: 1, rig: 0x24261f }, // 중장갑: 검은 방탄판을 덧댄 자
  { top: 0x3a2417, shirt: 0xb5b0a4, pant: 0x24262b, mask: 0x3f1518, hand: 1, vest: 0x3a2417, scarf: ['plain', 0x5e1c1c, 0x5e1c1c], rig: 0x2b1d12, lead: 1 }, // 우두머리: 가죽 재킷, 진홍 복면
  { top: 0x4b4636, shirt: 0x4b4636, pant: 0x2f322c, mask: 0x1b1c1a, scarf: ['plain', 0x33362c, 0x33362c], armor: 1, rig: 0x3b3a2c }, // 고참: 흙색 전투복에 방탄판
  { top: 0x39424a, shirt: 0x39424a, pant: 0x4c463a, mask: 0x202326, wrap: ['plain', 0x22282c, 0x22282c], armor: 1, rig: 0x2a2d2c }, // 고참: 청회색 전투복에 방탄판
  { top: 0x2f3a3c, shirt: 0x2f3a3c, pant: 0x24282b, mask: 0x15171a, wrap: ['plain', 0x1e2224, 0x1e2224], rig: 0x2a2c28, pads: 1 }, // 방패 든 자: 어두운 작업복에 무릎 보호대
  { top: 0x57523f, shirt: 0x7d776a, pant: 0x3a3529, mask: 0x1d1b18, hand: 1, roll: 1, vest: 0xa4551c, scarf: ['kef', 0xc2b692, 0x5a2f16], rig: 0x54452c, nade: 1 }, // 투척병: 녹슨 주황 작업 조끼, 탄띠와 큰 자루
  { top: 0x25272b, shirt: 0xa39d90, pant: 0x1d1f24, mask: 0x23262a, coat: 0x1f1a18, fur: 0x857860, rig: 0x3a2a1a, hat: 0xa89e84, lead: 1 }, // 류건: 긴 가죽 외투, 털 깃, 부두 반장 시절의 안전모
];
export const HEAVY = 6, LEAD = 7, VET = [8, 9], SHIELD = 10, TOSS = 11, BOSS = 12;
const ARM = /shoulder|arm|elbow|wrist|thumb|index|middle|ring|pinky|finger|hand/i, BD = {}, cache = {};
// ── 몸 데이터: 삼각형을 몸통/머리로 나눠 담는다
function bodyOf(ch) {
  if (BD[ch.name]) return BD[ch.name]; const T = [], H = []; let ref = null;
  ch.root.traverse((o) => { if (!o.isSkinnedMesh) return; ref = ref || o; const g = o.geometry, p = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, ix = g.index, n = ix ? (g.userData.n0 || ix.count) : p.count, head = /face|head/i.test(o.material.name), bones = o.skeleton.bones;
    const vt = []; for (let i = 0; i < p.count; i++) { let b = 0; const s = [], w = []; for (let k = 0; k < 4; k++) { s.push(si.getComponent(i, k)); w.push(sw.getComponent(i, k)); if (w[k] > w[b]) b = k; } vt.push({ p: [p.getX(i), p.getY(i), p.getZ(i)], s, w, arm: ARM.test(bones[s[b]].name) }); }
    for (let i = 0; i < n; i += 3) { const a = vt[ix ? ix.getX(i) : i], b = vt[ix ? ix.getX(i + 1) : i + 1], c = vt[ix ? ix.getX(i + 2) : i + 2]; if (head) H.push([a, b, c]); else if (!(a.arm || b.arm || c.arm) && a.p[1] > 0.75) T.push([a, b, c]); } });
  return (BD[ch.name] = { T, H, A: T.concat(H), ref });
}
function cast(tris, o, d) { // o에서 바깥으로 나가며 가장 먼 표면
  let best = 0; for (const [A, B, D] of tris) { const a = A.p, e1x = B.p[0] - a[0], e1y = B.p[1] - a[1], e1z = B.p[2] - a[2], e2x = D.p[0] - a[0], e2y = D.p[1] - a[1], e2z = D.p[2] - a[2], px = d.y * e2z - d.z * e2y, py = d.z * e2x - d.x * e2z, pz = d.x * e2y - d.y * e2x, det = e1x * px + e1y * py + e1z * pz; if (Math.abs(det) < 1e-12) continue;
    const iv = 1 / det, tx = o.x - a[0], ty = o.y - a[1], tz = o.z - a[2], u = (tx * px + ty * py + tz * pz) * iv; if (u < 0 || u > 1) continue; const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x, v = (d.x * qx + d.y * qy + d.z * qz) * iv; if (v < 0 || u + v > 1) continue; const t = (e2x * qx + e2y * qy + e2z * qz) * iv; if (t > best) best = t; }
  return best;
}
const hash = (i) => { const s = Math.sin(i * 127.1) * 43758.5453; return s - Math.floor(s); }, noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, s = f * f * (3 - 2 * f), t = g * g * (3 - 2 * g), h = (a, b) => hash(a + b * 57.3); return (h(i, j) * (1 - s) + h(i + 1, j) * s) * (1 - t) + (h(i, j + 1) * (1 - s) + h(i + 1, j + 1) * s) * t; };
// 천 한 장: phi(둘레)×v(세로) 격자. org(v)=광선 원점, el(v)=올려보는 각, off=두께, hole=뚫린 곳
function* sheet(tris, near, { nu = 56, nv = 20, p0 = -PI, p1 = PI, org, el, off, hole = () => false, taut = 3, rim = 0.014 }) {
  const closed = p1 - p0 > 2 * PI - 0.01, U = closed ? nu : nu + 1, R = [], O = [], D = [], ph = (i) => p0 + (p1 - p0) * i / nu;
  for (let j = 0; j <= nv; j++, yield) for (let i = 0; i < U; i++) { const v = j / nv, e = el(v), p = ph(i), d = V(Math.sin(p) * Math.cos(e), Math.sin(e), Math.cos(p) * Math.cos(e)), o = org(v); O.push(o); D.push(d); R.push(cast(tris, o, d)); }
  const id = (i, j) => j * U + (closed ? (i + U) % U : Math.max(0, Math.min(U - 1, i)));
  for (let k = 0; k < 12; k++) for (let j = 0; j <= nv; j++) for (let i = 0; i < U; i++) if (!R[id(i, j)]) { const q = [R[id(i - 1, j)], R[id(i + 1, j)], R[id(i, Math.max(0, j - 1))], R[id(i, Math.min(nv, j + 1))]].filter(Boolean); if (q.length) R[id(i, j)] = q.reduce((a, b) => a + b) / q.length; }
  for (let k = 0; k < taut; k++) { const S = R.slice(); for (let j = 0; j <= nv; j++) for (let i = 0; i < U; i++) R[id(i, j)] = Math.max(S[id(i, j)], (S[id(i - 1, j)] + S[id(i + 1, j)] + S[id(i, Math.max(0, j - 1))] + S[id(i, Math.min(nv, j + 1))]) / 4); } // 팽팽한 천은 오목한 데를 건너뛴다
  const pos = [], base = []; for (let j = 0; j <= nv; j++) for (let i = 0; i < U; i++) { const k = id(i, j), q = O[k].clone().addScaledVector(D[k], R[k] + off(ph(i), j / nv)); pos.push(q); base.push(O[k].clone().addScaledVector(D[k], R[k])); }
  const idx = [], edge = new Map(), E = (a, b) => { const r = b + '_' + a; if (edge.has(r)) edge.delete(r); else edge.set(a + '_' + b, [a, b]); };
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { if (hole(ph(i + 0.5), (j + 0.5) / nv)) continue; const a = id(i, j), b = closed ? id(i + 1, j) : j * U + i + 1, c = a + U, d = b + U; idx.push(a, b, d, a, d, c); E(a, b); E(b, d); E(d, c); E(c, a); }
  const nb = new Map(); for (const [a, b] of edge.values()) for (const [p, q] of [[a, b], [b, a]]) nb.set(p, [...(nb.get(p) || []), q]); // 뚫린 가장자리를 매끈한 곡선으로
  for (let k = 0; k < 10; k++) { const nx = new Map(); for (const [p, q] of nb) { const m = V(), c = V(); for (const i of q) { m.add(pos[i]); c.add(base[i]); } nx.set(p, [pos[p].clone().lerp(m.divideScalar(q.length), 0.6), base[p].clone().lerp(c.divideScalar(q.length), 0.6)]); } for (const [p, [a, b]] of nx) { pos[p].copy(a); base[p] = b; } }
  const dir = D; for (const [a, b] of edge.values()) { const n = pos.length; for (const k of [a, b]) { const kk = k; pos.push(pos[kk].clone(), pos[kk].clone().addScaledVector(dir[kk], -rim)); base.push(base[kk], base[kk]); } idx.push(n, n + 1, n + 3, n, n + 3, n + 2); } // 접힌 가장자리 두께
  return { pos, idx, base };
}
function* skinned(parts, near) { // 가까운 몸 정점의 가중치를 물려받아 하나로 합친다
  const N = parts.reduce((a, p) => a + p.pos.length, 0), P = new Float32Array(N * 3), S = new Uint16Array(N * 4), W = new Float32Array(N * 4), I = []; let o = 0; const vs = [...new Set(near.flat())];
  for (const p of parts) { for (const [i, q] of p.pos.entries()) { if (i % 64 === 63) yield; P.set([q.x, q.y, q.z], (o + i) * 3); const b = p.base[i]; let bv = null, bd = 9; for (const v of vs) { const d = (v.p[0] - b.x) ** 2 + (v.p[1] - b.y) ** 2 + (v.p[2] - b.z) ** 2; if (d < bd) { bd = d; bv = v; } } S.set(bv.s, (o + i) * 4); W.set(bv.w, (o + i) * 4); } for (const k of p.idx) I.push(k + o); o += p.pos.length; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('skinIndex', new THREE.BufferAttribute(S, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4)); g.setIndex(I); g.computeVertexNormals(); return g;
}
const lerp = (a, b, t) => a + (b - a) * t, inFront = (p, a) => Math.abs(p) < a;
const headO = () => V(0, 1.7, -0.01);
function* wrapHead(B) { // 머리와 얼굴을 감은 두건: 눈만 남긴다
  const el = (v) => rad(lerp(-58, 89, v)), fold = (p, v) => { const a = v * 13 + Math.sin(p) * 1.9 + noise(p * 2 + 9, v * 5) * 1.6, r = Math.abs((a % 1 + 1) % 1 - 0.5) * 2; return 0.011 + 0.0085 * r * r + 0.005 * noise(p * 5 + 3, v * 11) + (v < 0.22 ? (0.22 - v) * 0.07 : 0); };
  return [yield* sheet(B.H, B.A, { nu: 64, nv: 34, org: headO, el, off: fold, taut: 6, hole: (p, v) => { const e = lerp(-58, 89, v); return inFront(p, rad(50)) && e > -4 + 3 * Math.abs(p) && e < 17; } }), ...scarf(B, 0.8), yield* tail(B, PI - 0.32, 0.5, 1.12, 0.03)];
}
function scarf(B, k = 1) { // 목에 두른 천: 어깨와 턱 사이를 채우고 앞은 역삼각형으로 처진다
  const nu = 60, nv = 14, pos = [], base = [], idx = []; for (let i = 0; i < nu; i++) { const p = i / nu * 2 * PI - PI, f = Math.pow(Math.max(0, Math.cos(p)), 3), o = V(0, 1.47, -0.005), d = V(Math.sin(p), 0.55, Math.cos(p)).normalize(), r = cast(B.T, o, d) || 0.12, c = o.clone().addScaledVector(d, Math.min(r, 0.15) + 0.016 * k), out = V(Math.sin(p), 0, Math.cos(p)); c.y += 0.012 - 0.03 * f;
    for (let j = 0; j < nv; j++) { const a = j / nv * 2 * PI, fr = 1 + 0.32 * Math.sin(a * 3 + p * 2.2 + noise(p * 3, 4) * 5) * (0.5 + 0.5 * noise(p * 4 + 20, a)), rr = (0.034 + 0.012 * noise(p * 2.3 + 40, 1) + 0.012 * f) * k * fr; const q = c.clone().addScaledVector(out, Math.cos(a) * rr * 1.05); q.y += Math.sin(a) * rr * 1.25 - (Math.sin(a) < 0 ? f * 0.045 * k * -Math.sin(a) : 0); pos.push(q); base.push(o.clone().addScaledVector(d, Math.min(r, 0.15))); const a0 = i * nv + j, a1 = i * nv + (j + 1) % nv, b0 = ((i + 1) % nu) * nv + j, b1 = ((i + 1) % nu) * nv + (j + 1) % nv; idx.push(a0, b0, b1, a0, b1, a1); } }
  return [{ pos, base, idx }];
}
const tail = (B, p0, w, y0, off) => sheet(B.T, B.T, { nu: 8, nv: 16, p0: p0 - w / 2, p1: p0 + w / 2, org: (v) => V(0, lerp(y0, 1.5, v), 0), el: () => 0, taut: 2, rim: 0.005, off: (p, v) => off + 0.016 * Math.abs(Math.sin((p - p0) * 13 + v * 3)) + 0.012 * noise(p * 6, v * 6), hole: (p, v) => Math.abs(p - p0) > w * (0.24 + 0.3 * v) });
function* vest(B, open, hem) { // 앞이 열린 조끼·재킷 몸판
  const K = 0.74; return [yield* sheet(B.T, B.T, { nu: 60, nv: 24, org: (v) => V(0, v < K ? lerp(hem, 1.38, v / K) : 1.38, 0), el: (v) => (v < K ? 0 : rad(lerp(0, 58, (v - K) / (1 - K)))), taut: 4, off: (p, v) => 0.013 + (v < 0.3 ? (0.3 - v) * 0.05 : 0) + 0.007 * Math.abs(Math.sin(p * 4 + v * 5 + noise(p * 2, v * 4) * 3)) + 0.004 * noise(p * 7, v * 9), hole: (p, v) => inFront(p, open * (0.5 + 0.9 * v)) || (v > 0.52 && v < 0.93 && Math.abs(Math.abs(p) - PI / 2) < 0.42) })];
}
function* hood(B, up) { // 후드: 머리를 덮고 어깨로 이어진다
  const el = (v) => rad(lerp(-62, 89, v)); return [yield* sheet(B.H, B.A, { nu: 56, nv: 26, org: headO, el, taut: 10, rim: 0.024, off: (p, v) => { const e = lerp(-62, 89, v), b = Math.max(0, -Math.cos(p)); return 0.02 + 0.016 * b + 0.012 * Math.max(0, Math.cos(p)) + (e > 40 ? 0.012 : 0) + 0.006 * Math.abs(Math.sin(p * 3 + v * 9)) + (v < 0.2 ? (0.2 - v) * 0.16 : 0); }, hole: (p, v) => { const e = lerp(-62, 89, v); return (p / rad(56)) ** 2 + ((e - 2) / 46) ** 2 < 1; } }), ...scarf(B, 0.95)];
}
function* plates(B) { // 덧댄 방탄판: 앞뒤 판과 옆구리 끈
  const mk = (c, w) => sheet(B.T, B.T, { nu: 14, nv: 14, p0: c - w, p1: c + w, org: (v) => V(0, lerp(1.1, 1.45, v), 0), el: () => 0, taut: 8, rim: 0.04, off: (p, v) => 0.034 + 0.003 * noise(p * 5, v * 7), hole: (p, v) => v > 0.84 && Math.abs(p - c) > w * 0.62 });
  return [yield* mk(0, 0.95), yield* mk(PI, 0.95), yield* sheet(B.T, B.T, { nu: 60, nv: 3, org: (v) => V(0, lerp(1.14, 1.22, v), 0), el: () => 0, taut: 4, rim: 0.01, off: () => 0.018 })];
}
function strap(B, x, off) { // 체스트 리그 멜빵: 앞 주머니에서 어깨를 넘어 등까지
  const n = 30, pos = [], base = [], idx = [], o = V(x, 1.2, 0), R = []; for (let i = 0; i <= n; i++) { const a = lerp(-0.12, PI + 0.12, i / n); R.push(cast(B.T, V(x * lerp(1, 0.72, Math.sin(Math.max(0, Math.min(PI, a)))), 1.2, 0), V(0, Math.sin(a), Math.cos(a)))); }
  for (let k = 0; k < 6; k++) for (let i = 1; i < n; i++) R[i] = Math.max(R[i], (R[i - 1] + R[i + 1]) / 2);
  for (let i = 0; i <= n; i++) { const a = lerp(-0.12, PI + 0.12, i / n), sx = x * lerp(1, 0.72, Math.sin(Math.max(0, Math.min(PI, a)))), d = V(0, Math.sin(a), Math.cos(a)); for (const [w, h] of [[-0.018, 0], [-0.018, 0.007], [0.018, 0.007], [0.018, 0]]) { const q = V(sx + w, 1.2, 0).addScaledVector(d, R[i] + off + h); pos.push(q); base.push(V(sx, 1.2, 0).addScaledVector(d, R[i])); } if (i < n) for (let j = 0; j < 3; j++) { const p = i * 4 + j; idx.push(p, p + 4, p + 5, p, p + 5, p + 1); } }
  return { pos, base, idx };
}
function coat(B, hem = 0.42) { // 긴 외투 자락: 허리에서 퍼지며 내려간다. 앞이 열리고 뒤가 트여 다리를 따라 갈라진다
  const nu = 22, nv = 16, y0 = 1.06, out = []; for (const s of [-1, 1]) { const pos = [], base = [], idx = [], a0 = 0.36, a1 = PI - 0.05; for (let j = 0; j <= nv; j++) { const v = j / nv, y = lerp(y0, hem, v); for (let i = 0; i <= nu; i++) { const p = s * lerp(a0 + 0.12 * v, a1 - 0.04 * v, i / nu), d = V(Math.sin(p), 0, Math.cos(p)), r0 = cast(B.T, V(0, Math.max(0.86, y), 0), d) || 0.16, fold = 0.013 * Math.sin(p * 9 + 1.3 * v) * v + 0.008 * Math.sin(p * 17) * v, r = Math.max(r0, 0.165 - 0.02 * Math.abs(Math.cos(p))) + 0.022 + 0.15 * v * (0.72 + 0.28 * Math.abs(Math.sin(p))) + fold; pos.push(V(d.x * r, y, d.z * r)); const w = Math.min(1, v * 2.4); base.push(V(lerp(d.x * r0, s * 0.11, w), lerp(y, 0.79, w), lerp(d.z * r0, d.z * 0.07, w))); } }
    const n = nu + 1; for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * n + i; if (s > 0) idx.push(a, a + n, a + n + 1, a, a + n + 1, a + 1); else idx.push(a, a + n + 1, a + n, a, a + 1, a + n + 1); } out.push({ pos, base, idx }); }
  return out;
}
const matC = {}; const cloth = (key, o, u, fit = 'cloth', weave = 1) => matC[key] || (matC[key] = Object.assign(fabric(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.94, metalness: 0, side: THREE.DoubleSide, envMapIntensity: 0.2, ...o }), { weave, fit, u }), { name: 'fit_' + key }));
const Z = V();
function* build(ch, k) {
  const B = bodyOf(ch), f = FITS[k], out = [], add = function* (parts, m) { yield; out.push({ geo: yield* skinned(parts, B.A), mat: m }); yield; }; yield;
  const pat = (p) => cloth(p.join(), {}, { uA: { value: C(p[1]) }, uB: { value: C(p[2]) }, uK: { value: p[0] === 'kef' ? 1 : 0 } }, 'cloth', 4), solid = (h, w = 1) => pat(['plain' + w, h, h]);
  if (f.vest) yield* add(yield* vest(B, f.lead ? 0.34 : 0.42, f.lead ? 0.96 : 1.0), f.lead || k === 4 ? cloth('lth' + f.vest, { roughness: 0.55, envMapIntensity: 0.55 }, { uA: { value: C(f.vest) }, uB: { value: C(f.vest) }, uK: { value: 0 } }, 'cloth', 3) : solid(f.vest));
  if (f.coat) { yield* add([...yield* vest(B, 0.3, 0.98), ...coat(B)], cloth('lth' + f.coat, { roughness: 0.5, envMapIntensity: 0.7 }, { uA: { value: C(f.coat) }, uB: { value: C(f.coat) }, uK: { value: 0 } }, 'cloth', 3)); yield* add(scarf(B, 1.2), cloth('fur' + f.fur, { roughness: 1 }, { uA: { value: C(f.fur).multiplyScalar(1.15) }, uB: { value: C(f.fur) }, uK: { value: 0 } }, 'cloth', 2)); }
  if (f.wrap) yield* add(yield* wrapHead(B), pat(f.wrap)); if (f.scarf) yield* add([...scarf(B), yield* tail(B, 0.38, 0.42, 1.24, 0.03)], pat(f.scarf)); if (f.hood) yield* add(yield* hood(B), solid(f.hood)); if (f.armor) yield* add(yield* plates(B), cloth('plate', {}, { uA: { value: C(0x1b1c1a) }, uB: { value: C(0x1b1c1a) }, uK: { value: 0 } }, 'cloth', 3));
  yield* add([-1, 1].map((s) => strap(B, s * 0.105, f.vest || f.coat ? 0.024 : f.armor ? 0.04 : 0.004)), cloth('rig' + f.rig, {}, { uA: { value: C(f.rig).multiplyScalar(1.1) }, uB: { value: Z }, uK: { value: 0 } }, 'cloth', 3));
  const u = { uTop: { value: C(f.top) }, uTop2: { value: f.plaid ? C(f.plaid) : Z }, uShirt: { value: C(f.shirt) }, uPant: { value: C(f.pant) }, uLine: { value: f.line ? C(f.line) : Z }, uMask: { value: C(f.mask) }, uSkin: { value: f.skin || 1 }, uFl: { value: new THREE.Vector4(f.plaid ? 1 : 0, f.roll ? 1 : 0, f.hand ? 1 : 0, f.denim ? 1 : 0) }, uOpen: { value: f.vest || f.coat ? 1 : 0 }, uLn: { value: f.line ? 1 : 0 } };
  return { list: out, u, mats: {} };
}
// 옷 한 벌을 조금씩 나눠 미리 만든다
export function* fitSteps(ch, k) { const key = ch.name + k; if (!cache[key]) cache[key] = yield* build(ch, k); }
// 입히기. 같은 옷은 형상·재질을 한 번만 만든다
export function wear(mesh, k) {
  const ch = mesh.userData.ch, key = ch.name + k, c = cache[key] || (cache[key] = runNow(build(ch, k))); for (const m of mesh.userData.cloth || []) m.parent && m.parent.remove(m); mesh.userData.cloth = []; mesh.userData.fit = k; let ref = null;
  ch.root.traverse((o) => { if (!o.isSkinnedMesh || o.userData.cl) return; ref = ref || o; const src = o.userData.m0 || (o.userData.m0 = o.material), head = /face|head/i.test(src.name), t = head ? 'fithead' : 'fitbody'; o.material = c.mats[t] || (c.mats[t] = fabric(Object.assign(src.clone(), { roughness: 0.94, roughnessMap: null, metalness: 0, metalnessMap: null, envMapIntensity: 0.22 }), { weave: head ? 2 : 1, fit: t.slice(3), u: c.u })); });
  for (const p of c.list) { const m = new THREE.SkinnedMesh(p.geo, p.mat); m.userData.cl = 1; m.position.copy(ref.position); m.quaternion.copy(ref.quaternion); m.scale.copy(ref.scale); ref.parent.add(m); m.bind(ref.skeleton, ref.bindMatrix); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; mesh.userData.cloth.push(m); }
  return FITS[k];
}
import { share } from './mem_free.js'; share(() => [BD, cache, matC]); /* 한 번 만들어 계속 쓰는 것(판이 끝나도 풀지 않는다) */
