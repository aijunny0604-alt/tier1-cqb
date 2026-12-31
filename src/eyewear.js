// 보안경: 헬멧에는 스펀지 테두리와 넓은 끈이 달린 고글, 모자·맨머리에는 다리가 귀로 가는 안경형 보안경
// 얼굴마다 광대·콧등·관자놀이까지의 거리를 재서 테 뒤쪽과 끈을 거기에 맞춘다. 그래서 살이 뚫고 나오거나 뜨지 않는다
import * as THREE from 'three';
import { injectGI } from './gi.js';
import { nvgMat } from './nvg.js';
import { share } from './mem_free.js';
const { sin, cos, abs, max, min, hypot, sign, PI } = Math, clamp = (x, a, b) => max(a, min(b, x)), mix = (a, b, t) => a + (b - a) * t, sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
// 대원마다 하나씩: 짙은 회색(햇빛), 호박색(어둑한 곳에서 또렷하게), 투명
const TINT = { smoke: [0x0b1217, 0.9], dim: [0x0d1215, 0.66], amber: [0x7d4812, 0.52], clear: [0x9fb0b2, 0.06] }, LENS = { o1: 'smoke', o2: 'smoke', o3: 'amber', o4: 'clear', o5: 'amber', o6: 'smoke', o7: 'clear', o8: 'smoke' };
const FRAME = { green: [0x2b2e27, 0x3b412f], multi: [0x3a352a, 0x5a513d], coyote: [0x4a3f2e, 0x68573c], black: [0x1c1e20, 0x24272a], grey: [0x2c2f32, 0x484d51], same: [0x232628, 0x34383a] };

// 재는 자: 삼각형을 높이 5 mm 칸으로 나눠 두고, 수평으로 쏜 선이 처음 닿는 거리를 돌려준다
function ruler(list) {
  const Y0 = 1.6, H = 0.005, B = Array.from({ length: 60 }, () => []);
  for (const g of list) { const p = g.attributes.position, a = g.index ? g.index.array : null, n = min(a ? a.length : p.count, g.drawRange.count); for (let i = 0; i < n; i += 3) { const t = [0, 1, 2].map((k) => { const q = a ? a[i + k] : i + k; return [p.getX(q), p.getY(q), p.getZ(q)]; }), lo = min(t[0][1], t[1][1], t[2][1]), hi = max(t[0][1], t[1][1], t[2][1]); for (let b = max(0, Math.floor((lo - Y0) / H)); b <= min(59, Math.floor((hi - Y0) / H)); b++) B[b].push(t); } }
  return (ox, y, oz, dx, dz) => { let best = Infinity; for (const t of B[clamp(Math.floor((y - Y0) / H), 0, 59)]) { // 삼각형을 이 높이로 자른 선분과 만나는 곳
    const s = []; for (let k = 0; k < 3; k++) { const a = t[k], b = t[(k + 1) % 3]; if ((a[1] > y) !== (b[1] > y)) { const q = (y - a[1]) / (b[1] - a[1]); s.push(a[0] + (b[0] - a[0]) * q - ox, a[2] + (b[2] - a[2]) * q - oz); } } if (s.length < 4) continue;
    const ex = s[2] - s[0], ez = s[3] - s[1], d = dx * ez - dz * ex; if (abs(d) < 1e-12) continue; const u = (s[0] * ez - s[1] * ex) / d, v = (s[0] * dz - s[1] * dx) / d; if (u > 0 && u < best && v >= -0.01 && v <= 1.01) best = u; } return best; };
}
// 점을 모으는 통. e = 종류(0 테, 1 스펀지, 2 끈, 3 버클, 4 코받침), 길이 방향 m, 단면 방향, 밝기
const pot = () => { const P = [], E = [], I = []; return { P, E, I, v: (x, y, z, k, u, w, s = 1) => { P.push(x, y, z); E.push(k, u, w, s); return P.length / 3 - 1; }, q: (a, b, c, d) => I.push(a, b, c, a, c, d),
  geo() { const g = new THREE.BufferGeometry(), n = P.length / 3, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4); for (let i = 0; i < n; i++) { si[i * 4] = 2; sw[i * 4] = 1; } g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aE', new THREE.Float32BufferAttribute(E, 4)); g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); g.setIndex(I); g.computeVertexNormals(); return g; } }; };
// 모서리를 깎은 상자. m = 자리와 방향
function block(b, m, w, h, d, k, s = 1, c = 0.0012) {
  const p = new THREE.Vector3(), F = (ax, sg) => { const D = [w / 2, h / 2, d / 2], u = (ax + 1) % 3, v = (ax + 2) % 3, id = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, e]) => { const q = [0, 0, 0]; q[ax] = sg * D[ax]; q[u] = a * (D[u] - c) * sg; q[v] = e * (D[v] - c); p.set(...q).applyMatrix4(m); return b.v(p.x, p.y, p.z, k, q[u], q[v], s); }); b.q(...id); return id; }, f = {}; for (const a of [0, 1, 2]) for (const s1 of [1, -1]) f[a + '_' + s1] = F(a, s1);
  const bev = (a, s1, e, s2) => { const A = f[a + '_' + s1], B2 = f[e + '_' + s2], P3 = (i) => b.P.slice(i * 3, i * 3 + 3), near = (L, M) => L.map((i) => [i, M.reduce((r, j) => { const x = P3(i), y = P3(j), l = hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]); return l < r[1] ? [j, l] : r; }, [0, 9])]).sort((x, y) => x[1][1] - y[1][1]).slice(0, 2); const [[i0, [j0]], [i1, [j1]]] = near(A, B2), x0 = P3(i0), x1 = P3(i1), y0 = P3(j0), n = new THREE.Vector3().crossVectors(new THREE.Vector3(x1[0] - x0[0], x1[1] - x0[1], x1[2] - x0[2]), new THREE.Vector3(y0[0] - x0[0], y0[1] - x0[1], y0[2] - x0[2])), o = new THREE.Vector3().setFromMatrixPosition(m).sub(new THREE.Vector3(...x0)); n.dot(o) < 0 ? b.q(i0, i1, j1, j0) : b.q(i0, j0, j1, i1); };
  for (const [a, e] of [[0, 1], [1, 2], [2, 0]]) for (const s1 of [1, -1]) for (const s2 of [1, -1]) bev(a, s1, e, s2);
}
const N = 60, HW = 2 / 3.3;
const SPEC = { // W 반폭, D 앞뒤 깊이, z 앞뒤 자리, am 감싸는 각, y 가운데 높이, up·dn 위아래 높이, nb 코 자리 높이, nw 코 자리 폭
  gog: { W: 0.0815, D: 0.114, z: 0.055, am: 1.30, y: 1.7085, up: 0.0325, dn: 0.0350, nb: 0.0215, nw: 0.0190, p: 0.92, clr: 0.007 },
  spec: { W: 0.0785, D: 0.11, z: 0.046, am: 1.24, y: 1.708, up: 0.0245, dn: 0.0245, nb: 0.0225, nw: 0.0135, p: 0.86, clr: 0.0045 },
};
// 렌즈 면 위의 점과 바깥쪽 방향
function sheet(S) {
  const at = (U, V) => { const a = U * S.am, k = 1 - 0.04 * V * V, x = S.W * sin(a) * k, r = 1 - abs(U) ** 3 * (V > 0 ? 0.14 : 0.3), nb = V < 0 ? S.nb * Math.exp(-(abs(x / S.nw) ** 2.2)) * abs(V) ** 0.8 : 0; return [x, S.y + (V > 0 ? S.up : S.dn) * V * r + nb, S.z + S.D * max(0, cos(a)) ** S.p * k]; };
  const nor = (U) => { const a = clamp(U, -0.97, 0.97), p = at(a + 0.01, 0), q = at(a - 0.01, 0), l = hypot(p[0] - q[0], p[2] - q[2]); return [-(p[2] - q[2]) / l, (p[0] - q[0]) / l]; }; // 수평 바깥쪽 (x, z)
  const Q = [], M = 1440, ring = [], L = [0]; for (let i = 0; i <= M; i++) { const t = i / M * 2 * PI, c = cos(t), s = sin(t), U = sign(c) * abs(c) ** HW, V = sign(s) * abs(s) ** HW, p = at(U, V); Q.push([U, V, p]); if (i) { const q = Q[i - 1][2]; L.push(L[i - 1] + hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) * (V < 0 && abs(p[0]) < S.nw * 1.7 ? 1.9 : 1)); } } // 같은 간격으로, 코 자리는 더 촘촘하게
  for (let i = 0, k = 0; i < N; i++) { const l = L[M] * i / N; while (L[k + 1] < l) k++; ring.push(Q[k + (l - L[k] > L[k + 1] - l ? 1 : 0)].slice(0, 2)); } return { at, nor, ring };
}
// 끈과 다리: 위에서 본 볼록한 둘레를 따라 팽팽하게 당긴 길. row(θ) 마다 바깥에서 재서 물체 위에 얹는다
function taut(hit, sg, p0, a1, n, yOf, off, wide) {
  const cz = 0.008, a0 = Math.atan2(abs(p0[0]), p0[2] - cz), pt = [[abs(p0[0]), p0[2] - cz]]; for (let i = 1; i <= 60; i++) { const a = a0 + (a1 - a0) * i / 60, y = yOf(i / 60), r = 0.35 - min(...(wide ? [-0.006, -0.003, 0, 0.003, 0.006] : [0]).map((e) => hit(sg * sin(a) * 0.35, y + e, cz + cos(a) * 0.35, -sg * sin(a), -cos(a)))); if (r > 0.04 && r < 0.3 && (wide || a < 1.22)) pt.push([sin(a) * (r + off), cos(a) * (r + off)]); else if (i === 60) pt.push([sin(a) * 0.081, cos(a) * 0.081]); }
  const h = []; for (const p of pt) { while (h.length > 1) { const a = h[h.length - 2], b = h[h.length - 1]; if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) >= 0) h.pop(); else break; } h.push(p); }
  const L = [0]; for (let i = 1; i < h.length; i++) L.push(L[i - 1] + hypot(h[i][0] - h[i - 1][0], h[i][1] - h[i - 1][1])); const out = []; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n, dx = sin(a), dz = cos(a); let r = hypot(...h[0]), l = 0; for (let k = 1; k < h.length; k++) { const A = h[k - 1], B = h[k], ex = B[0] - A[0], ez = B[1] - A[1], d = dx * ez - dz * ex; if (abs(d) < 1e-9) continue; const u = (A[0] * ez - A[1] * ex) / d, v = (A[0] * dz - A[1] * dx) / d; if (v >= -1e-4 && v <= 1.0001 && u > 0) { r = u; l = L[k - 1] + v * (L[k] - L[k - 1]); break; } } out.push({ x: sg * dx * r, z: cz + dz * r, y: yOf(i / n), l }); } return out;
}
const frameAt = (o, n, up) => { const Z = new THREE.Vector3(...n).normalize(), X = new THREE.Vector3().crossVectors(new THREE.Vector3(...up), Z).normalize(), Y = new THREE.Vector3().crossVectors(Z, X); return new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(...o); };
function build(kind, face, head) { // face = 얼굴 살갗(과 머리카락), head = 끈이 얹히는 것까지 모두
  const S = { ...SPEC[kind] }, hF = ruler(face), hA = head === face ? hF : ruler([...face, ...head]), gog = kind === 'gog'; if (gog && face.half) { S.y += 0.007; S.dn += 0.003; }
  // 렌즈 안쪽에 코와 눈썹이 닿지 않을 만큼 앞으로 뺀다
  const lens = (s) => { const { at, nor, ring } = s; let g = 1; for (const [U, V] of ring) for (const r of [0.35, 0.7, 0.96]) { const p = at(U * r, V * r), n = nor(U * r); g = min(g, hF(p[0] + n[0] * 0.06, p[1], p[2] + n[1] * 0.06, -n[0], -n[1]) - 0.06); } return g; };
  let sh = sheet(S); for (let k = 0; k < 8; k++) { const g = lens(sh); S.gap = g; if (g >= S.clr) break; S.z += min(0.004, S.clr - g + 0.0003); sh = sheet(S); }
  const { at, nor, ring } = sh, b = pot(), L = pot(), P = ring.map(([U, V]) => at(U, V)), arc = [0]; for (let i = 1; i <= N; i++) { const p = P[i % N], q = P[i - 1]; arc.push(arc[i - 1] + hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])); }
  // 렌즈: 가운데에서 테두리로 퍼지는 고리
  { const R = [0.4, 0.72, 0.92, 1.012], c = at(0, 0); let o = L.v(...c, 0, 0, 0), prev = null; for (const r of R) { const row = ring.map(([U, V]) => L.v(...at(U * r, V * r), 0, V * r, r)); for (let i = 0; i < N; i++) { const j = (i + 1) % N; prev ? L.q(prev[i], row[i], row[j], prev[j]) : L.I.push(o, row[i], row[j]); } prev = row; } }
  // 테: 단면을 둘레로 한 바퀴 돌린다. 바깥 방향 o, 렌즈에서 얼굴 쪽으로 n
  const O = P.map((p, i) => { const a = P[(i + N - 1) % N], c = P[(i + 1) % N], n = nor(ring[i][0]), T = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], M = [n[0], 0, n[1]], o = [T[1] * M[2] - T[2] * M[1], T[2] * M[0] - T[0] * M[2], T[0] * M[1] - T[1] * M[0]], l = hypot(...o); return o.map((x) => x / l); }), Nn = ring.map(([U]) => nor(U));
  const dep = P.map((p, i) => { let d = 9; for (const e of [0.0015, 0.0045]) { const x = p[0] + O[i][0] * e, y = p[1] + O[i][1] * e, z = p[2] + O[i][2] * e; const h = hF(x + Nn[i][0] * 0.02, y, z + Nn[i][1] * 0.02, -Nn[i][0], -Nn[i][1]) - 0.02; if (h < d) d = h; } return clamp(d, 0.002, 0.048); });
  let D = dep; for (let k = 0; k < (gog ? 1 : 10); k++) D = D.map((d, i) => (D[(i + N - 1) % N] + 2 * d + D[(i + 1) % N]) / 4); const rows = [];
  for (let i = 0; i <= N; i++) { const q = i % N, [U, V] = ring[q], d = D[q]; let pr; if (gog) { const k = min(1, max(0.25, (d - 0.002) / 0.018)), w = 1 + 0.22 * sm(0.55, 1, abs(U)); pr = [[-0.0022, 0.0006, 0, 0.6], [-0.0016, 0.0026, 0, 1], [0.0016, 0.0036, 0, 1.15], [0.0052 * w, 0.0018, 0, 1.1], [0.0066 * w, -0.0016 * k, 0, 1], [0.0066 * w, -0.0092 * k, 0, 0.92], [0.0046 * w, -0.0108 * k, 0, 0.45], [0.0064 * w, -0.0132 * k, 0, 0.95], [0.0072, -0.0158 * k - 0.0004, 1, 0.8], [0.0084, -mix(0.0158 * k, d, 0.55), 1, 1], [0.0062, -d - 0.0022, 1, 0.7], [-0.0015, -d - 0.0012, 1, 0.5], [-0.003, -0.003 * k, 1, 0.4]]; }
    else { const u = sm(-0.55, 0.35, V), e = max(u, sm(0.75, 0.98, abs(U)) * 0.8); pr = [[-0.0012 * mix(0.5, 1, e), 0.0004, 0, 0.8], [-0.0006, mix(0.0005, 0.0016, e), 0, 1], [mix(0.0006, 0.0022, e), mix(0.0004, 0.0021, e), 0, 1.15], [mix(0.0011, 0.0042, e), mix(-0.0002, 0.0004, e), 0, 1.05], [mix(0.0011, 0.0044, e), -mix(0.0016, min(0.0058, max(0.002, d - 0.001)), e), 0, 0.9], [mix(0.0004, 0.002, e), -mix(0.002, min(0.0066, max(0.0022, d - 0.0008)), e), 0, 0.6], [-0.0014, -mix(0.0016, 0.0032, e), 0, 0.5]]; }
    rows.push(pr.map(([o, n, k, s], j) => b.v(P[q][0] + O[q][0] * o + Nn[q][0] * n, P[q][1] + O[q][1] * o, P[q][2] + O[q][2] * o + Nn[q][1] * n, k, arc[i], gog ? j : 30, s))); }
  for (let i = 0; i < N; i++) for (let j = 0; j + 1 < rows[0].length; j++) b.q(rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j]);
  for (const sg of [1, -1]) { const e = at(sg, 0), n = nor(sg), mX = [e[0], e[1], e[2]];
    if (gog) { // 끈 고리(테 옆 날개) → 끈 → 길이 조절 버클
      const o = [mX[0] + sg * 0.0068, mX[1] + 0.0015, mX[2] - 0.004], nx = [sg * 0.93, 0, 0.37]; block(b, frameAt(o, nx, [0, 1, 0]), 0.017, 0.036, 0.0055, 0, 1.05); block(b, frameAt([o[0] + sg * 0.0025, o[1], o[2] - 0.0065], nx, [0, 1, 0]), 0.0035, 0.034, 0.006, 3, 1.1, 0.0009);
      const st = [o[0] + sg * 0.0015, 0, o[2] - 0.008], y0 = o[1], M = 28, W = 0.0145, yc = (t) => mix(y0, 1.784, sm(0.1, 0.78, t)), R = [1, 0, -1].map((k) => taut(hA, sg, st, PI, M, (t) => yc(t) + k * W, 0.0026, true)), id = [];
      for (let i = 0; i <= M; i++) { const c = R.map((r) => r[i]), l = c[1].l, a = Math.atan2(c[1].x, c[1].z - 0.008), ix = -sin(a) * 0.0022, iz = -cos(a) * 0.0022; id.push([b.v(c[0].x + ix, c[0].y, c[0].z + iz, 2, l, -1.15, 0.6), b.v(c[0].x, c[0].y, c[0].z, 2, l, -1, 1), b.v(c[1].x, c[1].y, c[1].z, 2, l, 0, 1), b.v(c[2].x, c[2].y, c[2].z, 2, l, 1, 1), b.v(c[2].x + ix, c[2].y, c[2].z + iz, 2, l, 1.15, 0.6)]); }
      for (let i = 0; i < M; i++) for (let j = 0; j < 4; j++) sg > 0 ? b.q(id[i][j], id[i][j + 1], id[i + 1][j + 1], id[i + 1][j]) : b.q(id[i][j], id[i + 1][j], id[i + 1][j + 1], id[i][j + 1]);
      const k = 7, A = R[0][k], B = R[2][k], C2 = R[1][k], C3 = R[1][k + 1], T = new THREE.Vector3(C3.x - C2.x, C3.y - C2.y, C3.z - C2.z).normalize(), UPV = new THREE.Vector3(A.x - B.x, A.y - B.y, A.z - B.z).normalize(), ZV = new THREE.Vector3().crossVectors(UPV, T).normalize(); if (ZV.x * sg < 0) ZV.negate(); const ctr = [(A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2], put = (dx, dy, w, h) => { const m = frameAt(ctr, ZV.toArray(), UPV.toArray()); m.multiply(new THREE.Matrix4().makeTranslation(dx, dy, 0.0024)); block(b, m, w, h, 0.0034, 3, 1, 0.0008); };
      for (const dx of [-0.0075, 0, 0.0075]) put(dx, 0, 0.0032, 0.030); for (const dy of [0.0150, -0.0150]) put(0, dy, 0.0185, 0.0036);
    } else { // 경첩 → 귀로 가는 다리(끝은 헤드셋 귀덮개 밑으로) → 코받침
      const hy = S.y + 0.0105, st = [mX[0] + sg * 0.0035, 0, mX[2] - 0.001]; block(b, frameAt([st[0] - sg * 0.0008, hy, st[2] + 0.001], [sg * 0.95, 0, 0.3], [0, 1, 0]), 0.012, 0.0115, 0.0048, 0, 1.1, 0.001);
      const M = 14, tp = taut(hA, sg, st, 1.62, M, (t) => mix(hy, 1.724, t), 0.0012), id = []; for (let i = 0; i <= M; i++) { const c = tp[i], t = i / M, h = mix(0.0052, 0.0028, sm(0, 0.7, t)), a = Math.atan2(c.x, c.z - 0.008), nx = sin(a), nz = cos(a), q = 0.0026; id.push([b.v(c.x, c.y + h * 0.8, c.z, 0, c.l, 20, 0.8), b.v(c.x + nx * q, c.y + h, c.z + nz * q, 0, c.l, 21, 1.1), b.v(c.x + nx * (q + 0.0006), c.y, c.z + nz * (q + 0.0006), 0, c.l, 22, 1), b.v(c.x + nx * q, c.y - h, c.z + nz * q, 0, c.l, 23, 0.9), b.v(c.x, c.y - h * 0.8, c.z, 0, c.l, 24, 0.7)]); }
      for (let i = 0; i < M; i++) for (let j = 0; j < 5; j++) { const f = (j + 1) % 5; sg > 0 ? b.q(id[i][j], id[i][f], id[i + 1][f], id[i + 1][j]) : b.q(id[i][j], id[i + 1][j], id[i + 1][f], id[i][f]); }
      // 코받침: 렌즈의 코 자리 가장자리를 따라 붙은 말랑한 판이 콧등 옆에 닿는다
      const n0 = P.map((p, i) => [i, abs(p[0] - sg * 0.0085) + (ring[i][1] < 0 ? 0 : 9)]).sort((x, y) => x[1] - y[1])[0][0], K = 2, pad = []; for (let k = -K; k <= K; k++) { const q = (n0 + k + N) % N, p = P[q], t = 1 - (k / (K + 0.35)) ** 2, zf = 0.3 - hF(p[0] + O[q][0] * -0.0012, p[1] + O[q][1] * -0.0012, 0.3, 0, -1), dz = clamp(p[2] - zf + 0.0012, 0.0015, 0.016) * mix(0.15, 1, t), th = 0.0013 * mix(0.5, 1, t);
        pad.push([[-0.0016 - th, -0.0006], [-0.0016 - th * 1.4, -dz], [-0.0008, -dz - 0.0006], [-0.0002, -dz * 0.9], [-0.0004, -0.0006]].map(([o, z], j) => b.v(p[0] + O[q][0] * o, p[1] + O[q][1] * o, p[2] + O[q][2] * o + z, 4, 0, j, 1))); }
      for (let i = 0; i < 2 * K; i++) for (let j = 0; j < 5; j++) { const f = (j + 1) % 5; b.q(pad[i][j], pad[i + 1][j], pad[i + 1][f], pad[i][f]); } for (const [e, f] of [[pad[0], 0], [pad[2 * K], 1]]) for (let j = 1; j < 4; j++) f ? b.I.push(e[0], e[j + 1], e[j]) : b.I.push(e[0], e[j], e[j + 1]);
    } }
  const g = b.geo(), l = L.geo(); { const n = g.attributes.normal; for (let j = 0; j < rows[0].length; j++) { const a = rows[0][j], c = rows[N][j], v = [0, 1, 2].map((k) => n.getComponent(a, k) + n.getComponent(c, k)), q = hypot(...v) || 1; for (const i of [a, c]) n.setXYZ(i, v[0] / q, v[1] / q, v[2] / q); } } // 이음매
  g.userData.fit = l.userData.fit = { gap: S.gap, z: S.z }; return [g, l];
}
const HEAD = (s) => s.replace('#include <common>', '#include <common>\nattribute vec4 aE; varying vec4 vE; varying vec3 vEp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvE = aE; vEp = position;');
const NOI = 'float eh(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); } float en(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(eh(i), eh(i + vec3(1,0,0)), f.x), mix(eh(i + vec3(0,1,0)), eh(i + vec3(1,1,0)), f.x), f.y), mix(mix(eh(i + vec3(0,0,1)), eh(i + vec3(1,0,1)), f.x), mix(eh(i + vec3(0,1,1)), eh(i + vec3(1,1,1)), f.x), f.y), f.z); }';
const mats = {}, geos = {};
const hard = (id) => mats[id] || (mats[id] = (() => { const c = FRAME[id] || FRAME.same, m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, metalness: 0.02, envMapIntensity: 0.55, name: 'eyewear' }); m.customProgramCacheKey = () => 'eyewear';
  m.onBeforeCompile = (sh) => { injectGI(sh); sh.uniforms.uEf = { value: new THREE.Color(c[0]) }; sh.uniforms.uEs = { value: new THREE.Color(c[1]) }; sh.vertexShader = HEAD(sh.vertexShader);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vE; varying vec3 vEp; uniform vec3 uEf, uEs; float eR; ${NOI}`).replace('#include <color_fragment>', `#include <color_fragment>
      { float k = vE.x, n = en(vEp * 900.), g = en(vEp * 160.), fw = fwidth(vE.y); vec3 c = uEf * (.9 + .16 * g + .1 * n); eR = .5 + .14 * g;
        if (k > .5 && k < 1.5) { float q = smoothstep(.35, .75, en(vEp * 1300.) * .6 + en(vEp * 620.) * .4); c = mix(vec3(.012), vec3(.034), q); eR = .98; }
        else if (k > 1.5 && k < 2.5) { float r = mix(.5 + .5 * sin(vE.y * 6283. / 2.6), .5, smoothstep(.0006, .0016, fw)), e = smoothstep(.74, .80, abs(vE.z)) * smoothstep(.95, .90, abs(vE.z)), m = smoothstep(.26, .22, abs(vE.z)); c = uEs * (.74 + .3 * r) * (1. - .34 * e) * (1. - .22 * m) * (.88 + .24 * g); eR = .95; }
        else if (k > 2.5 && k < 3.5) { c = uEf * .72 + .004; eR = .42; } else if (k > 3.5) { c = vec3(.10, .104, .108); eR = .45; }
        if (k < .5 && vE.z > 3.95 && vE.z < 5.05) { float s = abs(fract(vE.y / .0105) - .5), t = vE.z - 4.; c = mix(c, vec3(.006), smoothstep(.36, .33, s) * smoothstep(.24, .3, t) * smoothstep(.78, .72, t)); }
        diffuseColor.rgb = c * vE.w; }`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = eR;'); }; return m; })());
const glass = (id) => mats['l' + id] || (mats['l' + id] = (() => { const [c, op] = TINT[id], m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.13, metalness: 0, envMapIntensity: 0.8, transparent: true, depthWrite: false, name: 'eyewear_lens' }); m.customProgramCacheKey = () => 'eyelens';
  m.onBeforeCompile = (sh) => { injectGI(sh); sh.uniforms.uOp = { value: op }; sh.vertexShader = HEAD(sh.vertexShader); // 비친 빛은 렌즈가 투명해도 그대로 남는다. 가장자리로 갈수록, 위로 갈수록 조금 짙다
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vE; varying vec3 vEp; uniform float uOp;').replace('#include <opaque_fragment>', `{ float f = pow(1. - clamp(abs(dot(normal, normalize(vViewPosition))), 0., 1.), 3.), o = clamp(uOp + (1. - uOp) * (.42 * smoothstep(.80, 1., vE.z) + .35 * f) + .10 * uOp * vE.y, 0., .96); vec3 sp = min(totalSpecular, vec3(.8)), df = totalDiffuse; float a = clamp(o + max(sp.r, max(sp.g, sp.b)), .001, 1.); outgoingLight = (df * o + sp) / a; diffuseColor.a = a; }
#include <opaque_fragment>`); }; return m; })());
// 얼굴 하나에 맞춘 보안경 한 벌: [형상, 재질, 그림자] 목록
export function eyewear(who, helm, half, gear, face, head) {
  const k = (helm ? 'g' : 's') + (half ? 'half' : who) + (helm ? '' : face.length); if (!geos[k]) { const f = face.slice(); f.half = half; geos[k] = build(helm ? 'gog' : 'spec', f, head); }
  return [[geos[k][0], hard(FRAME[gear] ? gear : 'same'), true], [geos[k][1], glass(half ? 'dim' : LENS[who] || 'smoke'), false]];
}
// 고글 위로 내리는 투시경: 렌즈에 닿지 않게 비켜 내린다
export const nvgOver = (m) => mats['n' + m.uuid] || (mats['n' + m.uuid] = Object.assign(nvgMat(m.clone(), 1), { name: m.name, userData: { ...m.userData } }));
// 진입 준비 때 셰이더를 만들어 두는 견본(뼈 하나짜리)
let demo = null;
export function eyeWarm() { if (!demo) { const b = new THREE.Bone(), sk = new THREE.Skeleton([b, b, b]); demo = [hard('black'), glass('smoke')].map((m) => { const p = pot(); p.I.push(p.v(0, 0, 0, 0, 0, 0), p.v(0.01, 0, 0, 0, 0, 0), p.v(0, 0.01, 0, 0, 0, 0)); const s = new THREE.SkinnedMesh(p.geo(), m); s.add(b); s.bind(sk, new THREE.Matrix4()); s.frustumCulled = false; s.castShadow = s.receiveShadow = true; return s; }); } return demo; }
share(() => [mats, geos, demo]); /* 한 번 만들어 계속 쓰는 것(판이 끝나도 풀지 않는다) */
