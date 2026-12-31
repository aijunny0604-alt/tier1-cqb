// 물건을 조각낸다: 실제 모양의 삼각형을 부재(판·다리·서랍) 단위로 나누고, 긴 부재는 비스듬히 끊어 부러진 면과 나뭇결 가시를 붙인다
// 꼭짓점 하나 = 숫자 10개 [자리 3, 방향 3, 값 3, 종류]. 코드 가구는 값이 색, 모델은 그림 좌표와 재질 번호
import * as THREE from 'three';
export const ST = 10, K = { p: 0, c: 1, m: 2, e: 3, wood: 4, card: 5 };
const rnd = (a, b) => a + Math.random() * (b - a), hyp = Math.hypot;
export const boxOf = (a) => { const b = [9e9, -9e9, 9e9, -9e9, 9e9, -9e9]; for (let i = 0; i < a.length; i += ST) for (let k = 0; k < 3; k++) { const v = a[i + k]; if (v < b[k * 2]) b[k * 2] = v; if (v > b[k * 2 + 1]) b[k * 2 + 1] = v; } return b; };
const dims = (b) => [b[1] - b[0], b[3] - b[2], b[5] - b[4]];
const V = (o, p, n, c, k) => o.push(p[0], p[1], p[2], n[0], n[1], n[2], c[0], c[1], c[2], k);
const tri = (o, a, b, c, col, k) => { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]; let n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; const l = hyp(...n) || 1; n = n.map((v) => v / l); V(o, a, n, col, k); V(o, b, n, col, k); V(o, c, n, col, k); };
// 나무가 뜯긴 면에 결 방향으로 솟은 가시들
function spikes(out, poly, n, col, big) {
  let cx = 0, cy = 0, cz = 0; for (const p of poly) { cx += p[0]; cy += p[1]; cz += p[2]; } cx /= poly.length; cy /= poly.length; cz /= poly.length; let per = 0; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length]; per += hyp(a[0] - b[0], a[1] - b[1], a[2] - b[2]); } if (per < 0.03) return;
  const N = Math.min(26, Math.max(4, Math.round(per * 26))), u = [n[1] - n[2], n[2] - n[0], n[0] - n[1]]; { const l = hyp(...u) || 1; for (let k = 0; k < 3; k++) u[k] /= l; } const w = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]];
  for (let i = 0; i < N; i++) { const a = poly[(Math.random() * poly.length) | 0], b = poly[(poly.indexOf(a) + 1) % poly.length], t = Math.random(), s = Math.sqrt(Math.random()) * 0.96, p = [0, 1, 2].map((k) => { const c = k ? k === 1 ? cy : cz : cx; return c + (a[k] + (b[k] - a[k]) * t - c) * s; }), r = rnd(0.004, 0.011) * big, L = rnd(0.02, 0.1) * big * (Math.random() < 0.2 ? 1.6 : 1), q = rnd(0, 6.28), ti = [0, 1, 2].map((k) => p[k] + n[k] * L + u[k] * rnd(-0.012, 0.012) + w[k] * rnd(-0.012, 0.012)), B = [0, 2.1, 4.2].map((o) => [0, 1, 2].map((k) => p[k] - n[k] * 0.004 + (u[k] * Math.cos(q + o) + w[k] * Math.sin(q + o) * 0.6) * r)), g = rnd(0.72, 1.18), c = col.map((v) => v * g); for (let j = 0; j < 3; j++) tri(out, B[j], B[(j + 1) % 3], ti, c, K.wood); }
}
// 평면(n·p = d)으로 둘로 나눈다. cap: 끊긴 면을 막는 종류(null 이면 열린 채), 색
export function split(P, n, d, cap, col, big = 1) {
  const A = { s: [], c: [] }, B = { s: [], c: [] }, seg = [];
  const cut = (S, a, b, sg) => { const lerp = (i, j, t) => { const o = new Array(ST); for (let k = 0; k < ST; k++) o[k] = S[i + k] + (S[j + k] - S[i + k]) * t; o[9] = S[i + 9]; return o; }, put = (o, i) => { for (let k = 0; k < ST; k++) o.push(S[i + k]); };
    for (let i = 0; i < S.length; i += ST * 3) { const I = [i, i + ST, i + ST * 2], D = I.map((q) => S[q] * n[0] + S[q + 1] * n[1] + S[q + 2] * n[2] - d), m = (D[0] >= 0) + (D[1] >= 0) + (D[2] >= 0); if (m === 3) { for (const q of I) put(a, q); continue; } if (!m) { for (const q of I) put(b, q); continue; }
      const one = m === 1, k = D.findIndex((v) => v >= 0 === one), i0 = I[k], i1 = I[(k + 1) % 3], i2 = I[(k + 2) % 3], x = lerp(i0, i1, D[k] / (D[k] - D[(k + 1) % 3])), y = lerp(i0, i2, D[k] / (D[k] - D[(k + 2) % 3])), s1 = one ? a : b, s2 = one ? b : a; put(s1, i0); s1.push(...x, ...y); s2.push(...x); put(s2, i1); put(s2, i2); s2.push(...x); put(s2, i2); s2.push(...y); if (sg) one ? seg.push([x, y]) : seg.push([y, x]); } };
  cut(P.s, A.s, B.s, cap != null); cut(P.c, A.c, B.c, false); if (cap == null || !seg.length) return [A, B];
  // 끊긴 선분을 이어 고리로 만들고 막는다
  const key = (p) => Math.round(p[0] * 4000) + ',' + Math.round(p[1] * 4000) + ',' + Math.round(p[2] * 4000), M = new Map(); for (const s of seg) { const k = key(s[0]); if (k === key(s[1])) continue; (M.get(k) || M.set(k, []).get(k)).push(s); }
  const u = Math.abs(n[1]) < 0.9 ? [n[2], 0, -n[0]] : [1, 0, 0]; { const q = u[0] * n[0] + u[1] * n[1] + u[2] * n[2]; for (let k = 0; k < 3; k++) u[k] -= n[k] * q; const l = hyp(...u); for (let k = 0; k < 3; k++) u[k] /= l; } const w = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]], dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2]; let loops = 0;
  for (const [, L] of M) while (L.length && loops < 60) { const s0 = L.pop(), poly = [s0[0]], end = key(s0[0]); let c = s0[1], ok = false; for (let g = 0; g < 400; g++) { const k = key(c); if (k === end) { ok = true; break; } poly.push(c); const N = M.get(k); if (!N || !N.length) break; c = N.pop()[1]; } if (!ok && poly.length < 4 || poly.length < 3) continue; loops++;
    const Q = poly.map((p) => new THREE.Vector2(dot(p, u), dot(p, w))); let F; try { F = THREE.ShapeUtils.triangulateShape(Q, []); } catch { continue; } const nn = n.map((v) => -v), g = cap === K.wood ? 1 : 0.8, cc = col.map((v) => v * g); for (const f of F) { const [a, b, e] = f.map((i) => poly[i]); for (const [o, N] of [[A.c, nn], [B.c, n]]) { V(o, a, N, cc, cap); V(o, b, N, cc, cap); V(o, e, N, cc, cap); } }
    if (cap === K.wood) { spikes(A.c, poly, nn, col, big); spikes(B.c, poly, n, col, big); } }
  return [A, B];
}
// 이어진 덩어리로 나눈다(모델)
export function shells(S) {
  const n = S.length / ST, id = new Int32Array(n), M = new Map(), f = (a) => { while (id[a] !== a) { id[a] = id[id[a]]; a = id[a]; } return a; }; for (let i = 0; i < n; i++) { const o = i * ST, k = (Math.round(S[o] * 3000) * 73856093) ^ (Math.round(S[o + 1] * 3000) * 19349663) ^ (Math.round(S[o + 2] * 3000) * 83492791), q = M.get(k); if (q === undefined) { M.set(k, i); id[i] = i; } else id[i] = q; }
  for (let i = 0; i < n; i += 3) { const a = f(i); id[f(i + 1)] = a; id[f(i + 2)] = f(a); } const G = new Map(); for (let i = 0; i < n; i += 3) { const r = f(i); let g = G.get(r); if (!g) G.set(r, g = []); for (let k = i * ST; k < (i + 3) * ST; k++) g.push(S[k]); } return [...G.values()];
}
// 두툼한 덩어리(서랍장 몸통 따위)를 얇은 판 여섯 장으로 바꾼다. 속이 꽉 찬 나무토막으로 보이지 않게
export function panels(b, col, k) {
  const T = Math.min(0.022, Math.min(...dims(b)) * 0.3), out = [], put = (x0, x1, y0, y1, z0, z1) => { const g = rnd(0.86, 1.1), c = col.map((v) => v * g), P = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], o = []; for (const [i, j, l, m] of [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [3, 7, 6, 2], [1, 2, 6, 5], [0, 4, 7, 3]]) { tri(o, P[i], P[j], P[l], c, k); tri(o, P[i], P[l], P[m], c, k); } out.push(o); }; const [a, B, c, d, e, f] = b; put(a, B, d - T, d, e, f); put(a, B, c, c + T, e, f); put(a, B, c + T, d - T, e, e + T); put(a, B, c + T, d - T, f - T, f); put(a, a + T, c + T, d - T, e + T, f - T); put(B - T, B, c + T, d - T, e + T, f - T); return out;
}
// 조각 목록을 만든다. o: { units 부재들, max 조각 수, wood 나무인가, card 종이 상자인가, col 속살 색, glb 모델인가 }
export function* shatter(o) {
  let U = o.units.map((s) => ({ s, c: [] })); for (const u of U) { u.b = boxOf(u.s); u.d = dims(u.b); u.v = (u.d[0] + 0.01) * (u.d[1] + 0.01) * (u.d[2] + 0.01); }
  U.sort((a, b) => b.v - a.v); yield; const cap = o.wood ? K.wood : o.card ? null : o.solid ? K.wood : null, main = [], rest = []; for (const u of U) (Math.max(...u.d) > 0.2 && main.length < Math.max(1, Math.round(o.max * (o.main || 0.66))) ? main : rest).push(u);
  if (!main.length && rest.length) main.push(rest.shift());
  // 작은 부품은 가장 가까운 큰 부재에 붙어 다닌다
  for (const r of rest) { const c = [0, 2, 4].map((k) => (r.b[k] + r.b[k + 1]) / 2); let best = null, bd = 9; for (const m of main) { const d = hyp(...[0, 1, 2].map((k) => Math.max(0, m.b[k * 2] - c[k], c[k] - m.b[k * 2 + 1]))); if (d < bd) { bd = d; best = m; } } if (best && bd < 0.3) for (const v of r.s) best.s.push(v); } yield;
  // 긴 것부터 끊는다
  let guard = 0; const size = (m) => { const q = m.s.length ? m.s : m.c; m.b = boxOf(q); m.d = dims(m.b); m.l = Math.max(...m.d); return m; }; main.forEach(size);
  const key = (m) => m.l < (o.min || 0.34) || m.s[9] === K.m && !o.solid ? -1 : m.l + (m.d[0] + m.d[1] + m.d[2] - m.l) * 0.6; /* 길고 두툼한 것부터 */ while (guard++ < 24) { main.sort((a, b) => key(b) - key(a)); const m = main[0]; if (key(m) < 0 || main.length >= o.max + (Math.min(...m.d) > 0.18 ? 4 : 0)) break; const k = m.d.indexOf(m.l), n = [rnd(-0.32, 0.32), rnd(-0.32, 0.32), rnd(-0.32, 0.32)]; n[k] = 1; const l = hyp(...n); for (let i = 0; i < 3; i++) n[i] /= l; const t = rnd(0.32, 0.68), c = [0, 1, 2].map((i) => m.b[i * 2] + m.d[i] * (i === k ? t : 0.5)), [A, B] = split(m, n, c[0] * n[0] + c[1] * n[1] + c[2] * n[2], cap, o.col, Math.min(1.4, 0.7 + m.l * 0.5)); main.shift(); for (const p of [A, B]) if (p.s.length + p.c.length > 12 * ST) main.push(size(p)); yield; }
  return main;
}
