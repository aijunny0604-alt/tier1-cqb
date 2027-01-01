// 담·창문 넘기. 지도가 다 놓인 뒤 막힌 칸의 실제 모양을 재서 넘을 수 있는 자리(길)를 찾아 두고, 사람이 그 길을 따라 넘는 자세를 만든다
// 낮은 것은 손을 짚고 옆으로 넘고, 높거나 두꺼운 것은 올라탔다 내려온다. 창문은 벽 한 칸을 낮춘 자리이고 닫힌 유리는 깨고 들어간다
// 길 좌표: s 는 앞 칸 경계에서 넘는 쪽으로 간 거리(m), x 는 넘는 사람의 왼쪽
import * as THREE from 'three';
import { TOWN } from './town.js';
import { brk } from './breaksnd.js';
import { MATP } from './spec.js';
import { Kit } from './theme.js';
const hyp = Math.hypot, PI = Math.PI, cl = (v, a, b) => Math.max(a, Math.min(b, v)), sm = (t) => { t = cl(t, 0, 1); return t * t * (3 - 2 * t); }, rnd = (a, b) => a + Math.random() * (b - a), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const SILL = 0.88, COST = { blue: 9, red: 3.5, rush: 1.2, zed: 34 };
// 도시 건물의 진짜 창문 칸. 방과 길 사이의 한 겹 벽만 쓴다
const WCELL = [[22, 20], [27, 19], [63, 22], [52, 19], [94, 22], [82, 22], [9, 56], [15, 42], [79, 49], [70, 49], [83, 52], [129, 21], [109, 22]];
// 넘을 만한 것만 고른다: 바퀴 달린 것, 쉽게 넘어가는 것, 위에 물건이 놓인 것은 뺀다
const GOOD = /barrier|^\+pal|^pallets$|crate|^bench$|^rxdesk$|^front|[Ss]ofa|^\+bed$|generator|side_table/, BADK = /plastic|barrel|television|cardboard/;

export function openWindows(G) { // 벽을 세우기 전에: 창문이 될 벽 칸을 낮은 칸으로 바꾼다
  G.win = null; if (!G.town) return; const M = new Map(), W = G.W, room = (i) => G.rooms[G.room[i]];
  for (const [x, z] of WCELL) { const i = x + z * W; if (G.t[i] !== 1 || G.big[i]) continue; for (const [a, b] of [[1, 0], [0, 1]]) { const p = i - a - b * W, q = i + a + b * W, l = a ? W : 1; if (G.t[p] || G.t[q] || G.door[p] >= 0 || G.door[q] >= 0 || G.t[i - l] !== 1 || G.t[i + l] !== 1) continue; const A = room(p), B = room(q); if (!A || !B || !!A.outdoor === !!B.outdoor || A.hq || B.hq) continue; M.set(i, { i, x, z, ns: b === 1, o: A.outdoor ? -1 : 1, open: false }); break; } }
  for (const i of M.keys()) G.t[i] = 2; G.win = M; G.winN = 0;
}
// 낮춘 벽·창틀·유리. paint(x, z): 벽면 도장 번호 넷
export function windowMeshes(scene, G, WALLH, wSide, paint) {
  if (!G.win || !G.win.size) return; const L = [...G.win.values()], n = L.length, g = new THREE.BoxGeometry(1, 1, 1), aP = new Float32Array(n * 4), o = new THREE.Object3D(); L.forEach((w, k) => aP.set(paint(w.x, w.z), k * 4)); g.setAttribute('aP', new THREE.InstancedBufferAttribute(aP, 4));
  const cap = new THREE.MeshStandardMaterial({ color: 0x77736a, roughness: 0.9 }), m = new THREE.InstancedMesh(g, [wSide, wSide, cap, wSide, wSide, wSide], n); L.forEach((w, k) => { o.position.set(w.x + 0.5, (SILL - 0.05) / 2, w.z + 0.5); o.scale.set(1, SILL - 0.05, 1); o.updateMatrix(); m.setMatrixAt(k, o.matrix); }); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.userData.noLod = true; scene.add(m);
  const met = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0.12 }), glass = new THREE.MeshStandardMaterial({ color: 0x8fa5a6, roughness: 0.42, metalness: 0.05, transparent: true, opacity: 0.72, emissive: 0x4a3a22, emissiveIntensity: 0.22, side: THREE.DoubleSide }), sh = new THREE.MeshStandardMaterial({ color: 0xb4c8ca, roughness: 0.15, transparent: true, opacity: 0.55, side: THREE.DoubleSide });
  for (const w of L) { // 창틀은 바깥쪽 가까이 선다. y 0 은 창턱
    const r = new THREE.Group(), k = new Kit(), H = WALLH - SILL, FR = 0x35312b, T = 0x8b867a; r.position.set(w.x + 0.5, SILL, w.z + 0.5); r.rotation.y = w.ns ? (w.o > 0 ? 0 : PI) : w.o > 0 ? PI / 2 : -PI / 2; // +z 가 바깥
    k.b('p', 1.0, 0.05, 1.0, T, 0, -0.026, 0, 0.004); k.b('p', 1.08, 0.055, 0.12, 0x9a9588, 0, -0.026, 0.54, 0.006); k.b('p', 1.04, 0.045, 0.1, 0x9a9588, 0, -0.024, -0.53, 0.006);
    for (const s of [-1, 1]) k.b('p', 0.05, H, 0.09, FR, s * 0.475, H / 2, 0.28, 0.004); k.b('p', 1.0, 0.035, 0.09, FR, 0, 0.018, 0.28, 0.004);
    for (const mt in k.q) for (const q of k.q[mt]) { const e = new THREE.Mesh(q, met); e.castShadow = e.receiveShadow = true; e.userData.noLod = true; r.add(e); }
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.04, 0.07), new THREE.MeshStandardMaterial({ color: FR, roughness: 0.6 })), mid = new THREE.Mesh(new THREE.BoxGeometry(0.03, H - 0.05, 0.05), top.material), pane = new THREE.Mesh(new THREE.PlaneGeometry(0.9, H - 0.06), glass); top.position.set(0, H - 0.02, 0.28); mid.position.set(0, H / 2, 0.28); pane.position.set(0, H / 2 + 0.005, 0.28); pane.renderOrder = 3; r.add(top, mid, pane);
    const P = [], tooth = (x, y, a, l, b) => { const c = Math.cos(a), s = Math.sin(a); P.push(x - s * b, y + c * b, 0, x + s * b, y - c * b, 0, x + c * l, y + s * l, rnd(-0.004, 0.004)); }; for (let y = 0.06; y < H - 0.05; y += 0.07) for (const s of [-1, 1]) tooth(s * 0.45, y + rnd(-0.02, 0.02), s > 0 ? PI + rnd(-0.5, 0.5) : rnd(-0.5, 0.5), rnd(0.03, 0.13), 0.045); for (const s of [-1, 1]) for (let x = 0.3; x < 0.45; x += 0.05) tooth(s * x, 0.035, PI / 2 + rnd(-0.4, 0.4), rnd(0.03, 0.09), 0.03);
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); sg.computeVertexNormals(); const jag = new THREE.Mesh(sg, sh); jag.position.z = 0.28; jag.visible = false; jag.renderOrder = 3; r.add(jag); w.pane = pane; w.jag = jag; w.fr = [top, mid]; r.traverse((q) => { q.updateMatrix(); q.matrixAutoUpdate = false; }); scene.add(r);
  }
}

// ── 자세 곡선: 단조 3차 보간(지나쳐 담을 뚫지 않는다) ──
const track = (K) => { const n = K.length, d = [], m = []; for (let i = 0; i < n - 1; i++) d.push((K[i + 1][1] - K[i][1]) / (K[i + 1][0] - K[i][0])); for (let i = 0; i < n; i++) m.push(i === 0 || i === n - 1 ? 0 : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i])); return (t) => { if (t <= K[0][0]) return K[0][1]; if (t >= K[n - 1][0]) return K[n - 1][1]; let i = 0; while (t > K[i + 1][0]) i++; const h = K[i + 1][0] - K[i][0], u = (t - K[i][0]) / h, u2 = u * u, u3 = u2 * u; return K[i][1] * (2 * u3 - 3 * u2 + 1) + m[i] * h * (u3 - 2 * u2 + u) + K[i + 1][1] * (3 * u2 - 2 * u3) + m[i + 1] * h * (u3 - u2); }; };
// 침대처럼 낮고 넓은 것: 짚지 않고 두 손으로 총을 든 채 밟고 올라가 건넌다. 발은 앞 모서리에 닿기 전에 윗면보다 높이 든다
function step2(L, s0, st, FL, FR, x0) {
  const { N, F, top: T, E } = L, H = Math.max(L.h, T), up = H + 0.12, P = Math.min(N + 0.24, (N + F) / 2), G = Math.max(P + 0.02, F - 0.2), hy = T + 0.66, Q = { dur: 1.2, hand: [2, 3, 4, 5], land: [0.84, 0.94], hs: P, hx: 0.27, low: 1 }, Y = (k, v) => { Q[k] = track(v); };
  Y('s', [[0, s0], [0.12, N - 0.44], [0.24, N - 0.32], [0.38, N + 0.02], [0.52, P + 0.12], [0.66, G - 0.02], [0.8, F + 0.22], [0.92, E - 0.04], [1, E]]); Y('y', [[0, st], [0.12, st - 0.03], [0.24, st + 0.02], [0.38, hy - 0.04], [0.52, hy + 0.02], [0.66, hy - 0.02], [0.8, (hy + st) / 2 - 0.14], [0.9, st - 0.12], [1, st]]);
  Y('cp', [[0, 0.2], [0.2, 0.42], [0.4, 0.5], [0.66, 0.38], [0.88, 0.42], [1, 0.2]]); Y('cr', [[0, 0], [1, 0]]); Y('hp', [[0, 0.05], [0.3, 0.3], [0.66, 0.2], [1, 0.05]]); Y('hr', [[0, 0], [1, 0]]);
  Y('Rs', [[0, FR[0]], [0.08, N - 0.38], [0.18, N - 0.26], [0.29, P], [0.56, P], [0.66, (P + F) / 2 + 0.1], [0.74, F + 0.2], [0.84, E + 0.02], [1, E + 0.03]]); Y('Ry', [[0, 0], [0.08, 0.05], [0.18, up], [0.29, T], [0.56, T], [0.66, up + 0.04], [0.74, up - 0.04], [0.84, 0], [1, 0]]); Y('Rx', [[0, FR[1]], [0.18, -0.15], [1, -0.13]]); Y('Rp', [[0, 0], [0.12, 0.3], [0.29, 0], [0.54, 0.1], [0.62, 0.5], [0.76, 0.2], [0.84, 0], [1, 0]]);
  Y('Ls', [[0, FL[0]], [0.12, N - 0.42], [0.28, N - 0.42], [0.39, N - 0.38], [0.47, N - 0.12], [0.58, G], [0.74, G], [0.83, F + 0.2], [0.94, E - 0.08], [1, E - 0.06]]); Y('Ly', [[0, 0], [0.06, 0.05], [0.12, 0], [0.28, 0.03], [0.39, up], [0.47, up + 0.04], [0.58, T], [0.74, T], [0.83, up], [0.94, 0], [1, 0]]); Y('Lx', [[0, FL[1]], [0.12, 0.12], [1, 0.12]]); Y('Lp', [[0, 0], [0.24, 0.3], [0.36, 1.1], [0.47, 0.5], [0.58, 0], [0.72, 0.2], [0.8, 0.5], [0.94, 0], [1, 0]]); Y('rx', [[0, x0], [0.22, 0], [1, 0]]); return Q;
}
function motion(L, s0, x0, st, FL, FR) { // st 선 골반 높이, FL·FR 지금 발 자리 [s, x]
  if (L.big && L.top < 0.68) return step2(L, s0, st, FL, FR, x0); const N = L.N, F = L.F, T = L.top, H = Math.max(L.h, T), M = (N + F) / 2, E = L.E, Q = {}, hs = Math.min(L.t0 + 0.17, (L.t0 + L.t1) / 2), Y = (k, v) => { Q[k] = track(v); };
  if (!L.big) { const hy = Math.max(T + 0.24, st), up = H + 0.13; Q.dur = L.soft ? 0.95 : 0.88; Q.hand = [0.08, 0.2, 0.47, 0.62]; Q.hs = hs; Q.hx = 0.27; Q.land = [0.76, 0.86];
    Y('s', [[0, s0], [0.2, N - 0.43], [0.32, N - 0.28], [0.52, M], [0.66, F + 0.18], [0.8, E - 0.08], [1, E]]); Y('y', [[0, st], [0.16, st - 0.08], [0.35, hy], [0.5, hy + 0.05], [0.63, hy - 0.06], [0.8, st - 0.2], [1, st]]);
    Y('cp', [[0, 0.2], [0.2, 0.55], [0.36, 0.95], [0.55, 0.88], [0.78, 0.55], [1, 0.2]]); Y('cr', [[0, 0], [0.2, -0.08], [0.42, -0.34], [0.58, -0.28], [0.8, 0], [1, 0]]); Y('hp', [[0, 0.05], [0.36, 0.45], [0.55, 0.35], [0.8, 0.3], [1, 0.05]]); Y('hr', [[0, 0], [0.4, -0.3], [0.56, -0.25], [0.8, 0], [1, 0]]);
    Y('Rs', [[0, FR[0]], [0.16, N - 0.36], [0.29, N - 0.3], [0.42, M - 0.1], [0.54, F + 0.2], [0.63, F + 0.29], [0.76, E + 0.06], [1, E + 0.03]]); Y('Ry', [[0, 0], [0.16, 0.02], [0.29, up], [0.42, up + 0.07], [0.54, up + 0.02], [0.63, H * 0.55], [0.76, 0], [1, 0]]); Y('Rx', [[0, FR[1]], [0.16, -0.18], [0.42, -0.4], [0.58, -0.36], [0.76, -0.15], [1, -0.13]]); Y('Rp', [[0, 0], [0.16, 0.5], [0.3, 0.3], [0.45, -0.15], [0.63, 0.35], [0.76, 0], [1, 0]]);
    Y('Ls', [[0, FL[0]], [0.12, N - 0.32], [0.24, N - 0.32], [0.37, N - 0.3], [0.51, M - 0.06], [0.63, F + 0.2], [0.73, F + 0.29], [0.86, E - 0.08], [1, E - 0.06]]); Y('Ly', [[0, 0], [0.06, 0.05], [0.12, 0], [0.24, 0.02], [0.37, up], [0.51, up + 0.06], [0.63, up], [0.73, H * 0.5], [0.86, 0], [1, 0]]); Y('Lx', [[0, FL[1]], [0.12, 0.1], [0.24, 0.1], [0.4, -0.12], [0.6, -0.12], [0.86, 0.1], [1, 0.12]]); Y('Lp', [[0, 0], [0.18, 0.1], [0.27, 0.8], [0.4, 0.4], [0.54, 0], [0.73, 0.35], [0.86, 0], [1, 0]]);
  } else { const P = cl(M - 0.04, N + 0.16, N + 0.36), up = H + 0.1, tk = Math.max(T + 0.4, H + 0.36); Q.dur = L.win ? 1.2 : 1.12; Q.hand = [0.05, 0.15, 0.4, 0.53]; Q.hs = hs; Q.hx = 0.29; Q.land = [0.8, 0.91]; Q.P = P;
    Y('s', [[0, s0], [0.15, N - 0.45], [0.29, N - 0.33], [0.43, P - 0.06], [0.58, Math.max(P + 0.1, F - 0.2)], [0.72, F + 0.2], [0.85, E - 0.07], [1, E]]); Y('y', [[0, st], [0.14, st - 0.08], [0.29, Math.max(st + 0.05, T + 0.08)], [0.43, tk], [0.58, tk], [0.71, T * 0.62 + 0.42], [0.85, st - 0.24], [1, st]]);
    Y('cp', [[0, 0.2], [0.15, 0.5], [0.3, 0.98], [0.46, 1.05], [0.6, 0.75], [0.74, 0.5], [0.86, 0.62], [1, 0.2]]); Y('cr', [[0, 0], [0.3, -0.12], [0.5, -0.06], [0.8, 0], [1, 0]]); Y('hp', [[0, 0.05], [0.3, 0.4], [0.46, 0.6], [0.6, 0.4], [0.85, 0.35], [1, 0.05]]); Y('hr', [[0, 0], [0.3, 0.12], [0.5, 0], [1, 0]]);
    Y('Rs', [[0, FR[0]], [0.13, N - 0.34], [0.25, N - 0.28], [0.36, P], [0.64, P], [0.72, Math.min(P + 0.3, F)], [0.78, F + 0.22], [0.91, E + 0.02], [1, E + 0.03]]); Y('Ry', [[0, 0], [0.13, 0.02], [0.25, up], [0.36, T], [0.64, T], [0.72, up + 0.03], [0.78, up - 0.04], [0.91, 0], [1, 0]]); Y('Rx', [[0, FR[1]], [0.13, -0.17], [0.36, -0.17], [0.7, -0.17], [1, -0.13]]); Y('Rp', [[0, 0], [0.13, 0.4], [0.25, 0.1], [0.36, 0], [0.6, 0.1], [0.7, 0.7], [0.8, 0.3], [0.91, 0], [1, 0]]);
    Y('Ls', [[0, FL[0]], [0.1, N - 0.33], [0.31, N - 0.33], [0.42, N - 0.27], [0.53, P + 0.05], [0.62, F + 0.21], [0.69, F + 0.28], [0.8, E - 0.06], [1, E - 0.06]]); Y('Ly', [[0, 0], [0.05, 0.05], [0.1, 0], [0.31, 0.03], [0.42, up], [0.53, up + 0.07], [0.62, up], [0.69, T * 0.5], [0.8, 0], [1, 0]]); Y('Lx', [[0, FL[1]], [0.1, 0.12], [0.31, 0.12], [0.53, 0.14], [0.8, 0.12], [1, 0.12]]); Y('Lp', [[0, 0], [0.2, 0.1], [0.33, 0.8], [0.44, 0.5], [0.58, 0], [0.7, 0.35], [0.8, 0], [1, 0]]);
  } Y('rx', [[0, x0], [0.22, 0], [1, 0]]); return Q;
}

// X: { scene, G, S, hear, noise(x, z, r, u), sfx, foot(u, sp), radio, busy() }
export function makeVault(X) {
  const { scene, G, S, sfx } = X, W = G.W, H = G.H, by = (G.vl = new Map()), all = [], on = new Set(), stat = { n: 0, ms: 0, glass: 0, jump: {} }; let seenTip = 0;
  // 막힌 칸의 높이 지도: 넘을 만한 줄에 든 칸만, 놓인 그대로의 모양을 0.1 m 간격으로 잰다
  function* scan() {
    const t0 = performance.now(), idx = new Map(), cand = [], fr = (x, z) => x >= 0 && z >= 0 && x < W && z < H && G.t[x + z * W] === 0 && G.door[x + z * W] < 0, near = (x, z) => S.pr.near(x + 0.5, z + 0.5) || [], boom = new Set(); if (G.town) for (const [a, b] of TOWN.BOOM) boom.add(Math.floor(a) + Math.floor(b) * W);
    const main = reach();
    for (let z = 1; z < H - 1; z++) for (let x = 1; x < W - 1; x++) for (const [dx, dz] of [[1, 0], [0, 1]]) {
      if (!fr(x, z)) continue; let k = 1; while (k < 4 && x + dx * k < W && z + dz * k < H && G.t[x + dx * k + (z + dz * k) * W] === 2) k++; k--; if (k < 1 || k > 2 || !fr(x + dx * (k + 1), z + dz * (k + 1))) continue; const a = x + z * W, b = x + dx * (k + 1) + (z + dz * (k + 1)) * W; if (G.town && x > 140) continue; // 배 위는 길이 따로다
      const ra = G.rooms[G.room[a]], rb = G.rooms[G.room[b]]; if (!ra || !rb || ra.hq || rb.hq || !main[a] || !main[b]) continue; const cs = [], nm = new Set(); let bad = false, win = null; for (let i = 1; i <= k; i++) { const c = x + dx * i + (z + dz * i) * W; cs.push(c); if (boom.has(c) || (G.town && S.town.carAt(c) >= 0)) bad = true; if (G.win && G.win.has(c)) win = G.win.get(c); for (const P of near(x + dx * i, z + dz * i)) if (!P.wall && (P.cells || []).includes(c)) nm.add(P.n); }
      if (bad || (win && (k > 1 || win.ns !== (dz === 1)))) continue; let soft = false; if (!win) { const names = [...nm]; if (names.some((n) => !GOOD.test(n) || BADK.test(n))) continue; soft = hedge(x + dx, z + dz); if (!names.length && !soft && !bag(x + dx, z + dz) && G.town && !(x >= 92 && x <= 94)) continue; if (!names.length && !G.town) continue; for (const c of cs) idx.set(c, 0); } idx.set(a, 0); idx.set(b, 0); cand.push({ x, z, dx, dz, k, a, b, cs, win, soft, nm: win ? '창문' : soft ? '생울타리' : bag(x + dx, z + dz) ? '모래주머니' : [...nm].join('+') || '난간' }); }
    let j = 0; for (const c of idx.keys()) idx.set(c, j++); yield; const M = new Float32Array(j * 100); yield* raster(idx, M);
    const at = (x, z) => { const cx = Math.floor(x), cz = Math.floor(z), i = idx.get(cx + cz * W); return i == null ? 0 : M[i * 100 + Math.min(9, ((x - cx) * 10) | 0) + Math.min(9, ((z - cz) * 10) | 0) * 10]; };
    const land = (i, sx, sz, w) => { let n = 0; const e = w && G.rooms[G.room[i]].outdoor ? 0.25 : 0.35; const cx = i % W + 0.5, cz = ((i / W) | 0) + 0.5; for (let s = -e; s < e + 0.05; s += 0.1) for (let p = -0.15; p < 0.16; p += 0.1) if (at(cx + sx * s + sz * p, cz + sz * s + sx * p) > 0.3) n++; return n > 2; }; // 내려설 자리에 선반이나 의자가 있으면 뺀다
    for (const c of cand) { const { x, z, dx, dz, k } = c, n = k * 10; let q; if (land(c.a, dx, dz, c.win) || land(c.b, dx, dz, c.win)) { stat.block = (stat.block || 0) + 1; if (c.win) (stat.wb = stat.wb || []).push(c.win.x + ',' + c.win.z + (land(c.a, dx, dz, 1) ? 'a' : '') + (land(c.b, dx, dz, 1) ? 'b' : '')); continue; } if (c.win) q = { N: 0, F: 1, h: SILL, top: SILL, t0: 0, t1: 1 }; else {
      const C = []; for (let i = 0; i < n; i++) { const s = 0.05 + i * 0.1, r = []; for (let p = -0.25; p < 0.26; p += 0.1) r.push(at(x + 0.5 + dx * (0.5 + s) + dz * p, z + 0.5 + dz * (0.5 + s) + dx * p)); C.push(r); } const mr = C.map((r) => Math.max(...r)), h = Math.max(...mr), P = C.map((r) => r.slice().sort((a, b) => a - b)[2]), top = Math.max(...P), i0 = mr.findIndex((v) => v > 0.25); let i1 = n - 1; while (i1 > 0 && mr[i1] <= 0.25) i1--;
      if (i0 < 0 || h < 0.45 || h > 1.33 || h - top > 0.22 || i1 - i0 > 10) continue; let gap = 9; for (let p = 0; p < 6; p++) gap = Math.min(gap, Math.max(...C.map((r) => r[p]))); if (gap < top - 0.25) continue; let t0 = P.findIndex((v) => v > top - 0.07), t1 = t0; while (t1 + 1 < n && P[t1 + 1] > top - 0.07) t1++; if (t1 - t0 < 1 && c.nm[0] === '+') continue; q = { N: i0 / 10, F: (i1 + 1) / 10, h, top, t0: t0 / 10, t1: (t1 + 1) / 10 }; }
      const big = !!c.win || q.top > 1.0 || q.F - q.N > 0.85, add = (a, b, ox, oz, fx, fz, N, F, t0, t1) => { const L = { a, b, x: ox, z: oz, fx, fz, k, N, F, h: q.h, top: q.top, t0, t1, E: Math.max(F + 0.45, k + 0.34), big: big && !c.soft, soft: c.soft, win: c.win, cs: c.cs, nm: c.nm }; all.push(L); const l = by.get(a); if (l) l.push(L); else by.set(a, [L]); return L; };
      const A = add(c.a, c.b, x + 0.5 + dx * 0.5, z + 0.5 + dz * 0.5, dx, dz, q.N, q.F, q.t0, q.t1), B = add(c.b, c.a, x + 0.5 + dx * (0.5 + k), z + 0.5 + dz * (0.5 + k), -dx, -dz, k - q.F, k - q.N, k - q.t1, k - q.t0); A.back = B; B.back = A; }
    stat.n = all.length / 2; stat.ms = performance.now() - t0; yield;
  }
  const hedge = (x, z) => !!G.town && (((z === 40 || z === 58) && x > 51 && x < 66) || ((x === 51 || x === 65) && z > 41 && z < 58)), bag = (x, z) => !!(G.town && S.town.bags && S.town.bags.L.some(([a, b]) => Math.floor(a) === x && Math.floor(b) === z));
  function reach() { // 잠기지 않은 문으로 걸어갈 수 있는 칸. 갇히는 곳과 잠긴 방으로 들어가는 지름길을 뺀다
    const o = new Uint8Array(W * H), p = G.spawn.P || G.rooms[0].cells[0], q = [p.x + p.z * W]; if (S.player) q[0] = Math.floor(S.player.x) + Math.floor(S.player.z) * W; o[q[0]] = 1; while (q.length) { const i = q.pop(), x = i % W; for (const [j, ok] of [[i - 1, x > 0], [i + 1, x < W - 1], [i - W, i >= W], [i + W, i < W * (H - 1)]]) if (ok && !o[j] && G.t[j] === 0) { const d = G.door[j] >= 0 && G.doors[G.door[j]]; if (d && d.locked && !d.open && !d.gone) continue; o[j] = 1; q.push(j); } } return o;
  }
  function* raster(idx, M) {
    if (!idx.size) return; const skip = new Set(), v = new Float32Array(9), m4 = new THREE.Matrix4(), box = new THREE.Box3(), L = []; for (const u of S.units || []) skip.add(u.mesh); for (const r of G.rooms) { if (r.fog && r.fog.isMesh) skip.add(r.fog); if (r.top) skip.add(r.top); } scene.updateMatrixWorld(true);
    (function go(o) { if (skip.has(o)) return; if (o.isMesh && !o.isSkinnedMesh) { const m = [].concat(o.material)[0]; if (m && m.depthWrite !== false && !m.isShaderMaterial && o.geometry.attributes.position) L.push(o); } for (const c of o.children) go(c); })(scene);
    const any = (b) => { for (let z = Math.max(0, Math.floor(b.min.z)), z1 = Math.min(H - 1, Math.floor(b.max.z)); z <= z1; z++) for (let x = Math.max(0, Math.floor(b.min.x)), x1 = Math.min(W - 1, Math.floor(b.max.x)); x <= x1; x++) if (idx.has(x + z * W)) return true; return false; }; let T = performance.now();
    for (const o of L) { const g = o.geometry, p = g.attributes.position, ix = g.index, n = ix ? ix.count : p.count, cnt = o.isInstancedMesh ? o.count : 1; if (!g.boundingBox) g.computeBoundingBox();
      for (let q = 0; q < cnt; q++) { if (o.isInstancedMesh) { o.getMatrixAt(q, m4); m4.premultiply(o.matrixWorld); } else m4.copy(o.matrixWorld); box.copy(g.boundingBox).applyMatrix4(m4); if (box.min.y > 2 || box.max.y < 0.2 || !any(box)) continue; const e = m4.elements;
        for (let i = 0; i < n; i += 3) { if ((i & 4095) === 0 && performance.now() - T > 9) { yield; T = performance.now(); } for (let k = 0; k < 3; k++) { const j = ix ? ix.getX(i + k) : i + k, x = p.getX(j), y = p.getY(j), z = p.getZ(j); v[k * 3] = e[0] * x + e[4] * y + e[8] * z + e[12]; v[k * 3 + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; v[k * 3 + 2] = e[2] * x + e[6] * y + e[10] * z + e[14]; }
          if (Math.max(v[1], v[4], v[7]) < 0.2 || Math.min(v[1], v[4], v[7]) > 2) continue; const x0 = Math.min(v[0], v[3], v[6]), x1 = Math.max(v[0], v[3], v[6]), z0 = Math.min(v[2], v[5], v[8]), z1 = Math.max(v[2], v[5], v[8]); if (x1 - x0 < 1 && z1 - z0 < 1 && !idx.has(Math.floor(x0) + Math.floor(z0) * W) && !idx.has(Math.floor(x1) + Math.floor(z1) * W) && !idx.has(Math.floor(x0) + Math.floor(z1) * W) && !idx.has(Math.floor(x1) + Math.floor(z0) * W)) continue;
          const R = Math.min(60, Math.max(1, Math.ceil(Math.max(hyp(v[0] - v[3], v[2] - v[5]), hyp(v[6] - v[3], v[8] - v[5]), hyp(v[0] - v[6], v[2] - v[8])) * 16))); for (let a = 0; a <= R; a++) for (let b = 0; b <= R - a; b++) { const s = a / R, t = b / R, r = 1 - s - t, y = v[1] * r + v[4] * s + v[7] * t; if (y > 2.05) continue; const x = v[0] * r + v[3] * s + v[6] * t, z = v[2] * r + v[5] * s + v[8] * t, cx = Math.floor(x), cz = Math.floor(z), c = idx.get(cx + cz * W); if (c == null || cx < 0 || cx >= W) continue; const h = c * 100 + (((x - cx) * 10) | 0) + (((z - cz) * 10) | 0) * 10; if (y > M[h] && (y < 1.25 || G.t[cx + cz * W] === 2)) M[h] = y; } } } }
  }
  // 지금 넘을 수 있나. glass: 닫힌 창도 된다
  const ok = (L, glass) => G.t[L.a] === 0 && G.t[L.b] === 0 && L.cs.every((c) => G.t[c] === 2) && (!L.win || L.win.open || glass) && !(G.box && (G.box(L.x - L.fx * 0.36, L.z - L.fz * 0.36, 0.3) || G.box(L.x + L.fx * L.E, L.z + L.fz * L.E, 0.34))); // 트럭이 앞이나 내려설 자리를 막고 있으면 넘지 않는다
  G.vlOk = ok;
  // ── 유리 ──
  function smash(w, dx, dz, u, loud = 1) {
    if (!w || w.open) return; w.open = true; G.winN++; stat.glass++; const x = w.x + 0.5, z = w.z + 0.5, k = w.ns ? w.o * 0.28 : 0, q = w.ns ? 0 : w.o * 0.28; if (w.pane) { w.pane.visible = false; w.jag.visible = true; for (const m of w.fr) m.visible = false; }
    if (S.pr) { S.pr.chips.burst('glass', x + q, SILL + 0.3, z + k, dx, 0.1, dz, 30, MATP.glass.cols, 2.2, 0.3); S.pr.chips.burst('glass', x + q, SILL + 0.2, z + k, -dx, 0.1, -dz, 9, MATP.glass.cols, 1.1, 0.3); } brk('glass', X.hear(x, z), 0.8 * loud); X.noise(x, z, 13 * loud, u);
  }
  const winAt = (x, z) => G.win && G.win.get(Math.floor(x) + Math.floor(z) * W);
  const pierce = (x, z, dx, dz, u) => { const w = winAt(x, z); if (!w || w.open) return false; smash(w, dx, dz, u, 0.8); return true; };
  function blast(x, z, r) { if (!G.win) return; for (const w of G.win.values()) { const dx = w.x + 0.5 - x, dz = w.z + 0.5 - z, d = hyp(dx, dz); if (!w.open && d < r) smash(w, dx / (d || 1), dz / (d || 1), null, 0.7); } }
  // ── 고르기 ──
  function pick(u, ang, mx = 0, mz = 0) { // 바로 앞의 넘을 자리: 겨눈 쪽이나 걷는 쪽
    const l = by.get(Math.floor(u.x) + Math.floor(u.z) * W); if (!l) return null; let b = null, bs = 0.55; const ax = Math.sin(ang), az = Math.cos(ang), ml = hyp(mx, mz); for (const L of l) { const s = (u.x - L.x) * L.fx + (u.z - L.z) * L.fz; if (s < L.N - 1.0 || !ok(L, true)) continue; let d = ax * L.fx + az * L.fz; if (ml > 0.3) d = Math.max(d, (mx * L.fx + mz * L.fz) / ml); if (d > bs && !taken(L, u)) { bs = d; b = L; } } return b; }
  const taken = (L, u) => { const ex = L.x + L.fx * L.E, ez = L.z + L.fz * L.E; for (const o of on) if (o !== u && o.vl.L.cs[0] === L.cs[0]) return true; for (const o of S.units) if (o !== u && o.alive && !o.down && hyp(o.x - ex, o.z - ez) < 0.4) return true; return false; };
  // ── 넘기 ──
  function start(u, L) {
    if (u.vl || u.cg || !u.alive || u.down || u.act || u.shd || u.th != null || u.swT > 0 || taken(L, u) || !ok(L, true)) return false; const lx = L.fz, lz = -L.fx, dx = u.x - L.x, dz = u.z - L.z, s0 = dx * L.fx + dz * L.fz, x0 = dx * lx + dz * lz; if (s0 < -1.15 || Math.abs(x0) > 0.75) return false;
    if (u.reload > 0) { u.reload = 0; if (u.isPlayer) u.slots[u.slot].mags++; else if (u.mags != null) u.mags++; } u.heal = null; u.pr = false; const V = { L, t: 0, s0, x0, a0: u.va ?? u.ang, a1: Math.atan2(L.fx, L.fz), n: 0, lx, lz };
    const rig = u.mesh.userData.rig, foot = (k, x) => { const f = rig && rig.feet && rig.feet[k]; if (!f) return [s0, x]; const a = f.p.x - L.x, b = f.p.z - L.z; return [cl(a * L.fx + b * L.fz, s0 - 0.4, L.N - 0.16), cl(a * lx + b * lz, -0.5, 0.5)]; };
    V.st = rig ? rig.R.p.hips.y - 0.07 : 0.88; V.Q = motion(L, s0, x0, V.st, foot('L', 0.12), foot('R', -0.13)); if (u.zed) { V.Q.dur = 3.1; V.Q.s = track([[0, s0], [0.14, L.N - 0.3], [0.32, L.N - 0.12], [0.47, (L.N + L.F) / 2], [0.58, L.F + 0.12], [0.67, L.F + 0.38], [0.74, Math.min(L.E, L.F + 0.52)], [0.84, L.E], [1, L.E]]); V.Q.hand = [0.1, 0.16, 0.5, 0.6]; V.Q.land = [0.76, 0.86]; } u.vl = V; on.add(u); u.path = null; u.moving = false; stat.jump[u.zed ? 'zed' : u.isPlayer ? 'me' : u.team] = (stat.jump[u.zed ? 'zed' : u.isPlayer ? 'me' : u.team] || 0) + 1; sfx.kit('kneel', vol(u, 0.4)); return true;
  }
  // 싸우는 적: 돌격하는 적은 자주, 나머지는 가끔 눈앞의 담을 넘어 파고든다. 참이면 이번에는 여기서 움직였다
  function rush(e, dt) {
    if (e.vg) { const g = e.vg, L = g.L, x = L.x - L.fx * 0.36, z = L.z - L.fz * 0.36; if ((g.t -= dt) <= 0 || !ok(L, true) || taken(L, e)) { e.vg = null; return false; } if (hyp(x - e.x, z - e.z) < 0.24) { e.vg = null; return start(e, L); } X.go(e, x, z, dt, 3.2); return true; }
    if (e.nvT > S.time || e.shd || e.role || e.heavy || e.esc) return false; if ((e.vgT = (e.vgT ?? rnd(0.6, 2)) - dt) > 0) return false; e.vgT = rnd(1.6, 3); if (Math.random() > (e.kind === 'rusher' ? 0.85 : 0.3)) return false; for (const o of on) if (o.vl && o.team === 'red') return false;
    const cx = Math.floor(e.x), cz = Math.floor(e.z), dx = e.lkx - e.x, dz = e.lkz - e.z, d = hyp(dx, dz); let b = null, bs = 2.6; if (!(d > 3 && d < 16)) return false;
    for (let a = -2; a <= 2; a++) for (let c = -2; c <= 2; c++) for (const L of by.get(cx + a + (cz + c) * W) || []) { if ((dx * L.fx + dz * L.fz) / d < 0.7 || (e.lkx - L.x) * L.fx + (e.lkz - L.z) * L.fz < L.E + 1.3 || !ok(L, true) || taken(L, e)) continue; const x = L.x - L.fx * 0.36, z = L.z - L.fz * 0.36, l = hyp(x - e.x, z - e.z); if (l < bs && G.walkLine(e.x, e.z, x, z, 0.26)) { bs = l; b = L; } }
    if (!b) return false; e.vg = { L: b, t: 1.8 }; return true;
  }
  const vol = (u, v) => (u.isPlayer ? v : v * Math.max(0, 1 - X.hear(u.x, u.z).d / 14) * 0.7);
  function done(u, s) { const V = u.vl; u.vl = null; on.delete(u); if (s != null) { u.vlx = { x: V.L.x + V.L.fx * s, z: V.L.z + V.L.fz * s, t: 0.3 }; on.add(u); } else { u.cs = 1.2; u.y = 0; u.vlT = S.time; if (u.team === 'red' && !u.zed) u.nvT = S.time + 7; } }
  function step(dt) {
    if (dt <= 0) return; for (const u of on) {
      if (u.vlx) { const q = u.vlx, k = Math.min(1, dt / Math.max(q.t, dt)); u.x += (q.x - u.x) * k; u.z += (q.z - u.z) * k; if (u.y) u.y *= 1 - k; if ((q.t -= dt) <= 0) { u.x = q.x; u.z = q.z; u.vlx = null; on.delete(u); } continue; }
      const V = u.vl; if (!V) { on.delete(u); continue; } const { L, Q } = V; if (!u.alive || u.down) { const s = (u.x - L.x) * L.fx + (u.z - L.z) * L.fz; done(u, s < (L.N + L.F) / 2 ? -0.34 : L.k + 0.34); continue; } // 도중에 쓰러지면 가까운 쪽 바닥으로 미끄러진다
      const t0 = V.t / Q.dur; V.t += dt * (u.speedMul && u.speedMul < 1 ? Math.max(0.8, u.speedMul) : 1); const t = Math.min(1, V.t / Q.dur), at = (k) => t0 < k && t >= k; if (L.win && !L.win.open && t >= 0.12) smash(L.win, L.fx, L.fz, u);
      const s = Q.s(t), x = Q.rx(t); u.x = L.x + L.fx * s + V.lx * x; u.z = L.z + L.fz * s + V.lz * x; u.ang = V.a0 + wrap(V.a1 - V.a0) * sm(t / 0.16); if (u.va != null) u.va = u.ang; u.faceAng = V.a1; u.mvA = V.a1; u.moving = false; u.fireCd = Math.max(u.fireCd || 0, 0.12); if (u.vx != null) u.vx = u.vz = 0;
      if (Q.low && !u.zed) { if (at(0.29) || at(0.58)) { brk('soft', X.hear(u.x, u.z), 0.24, 0.8); X.foot(u, 2.2); } } else if (at(Q.hand[1])) { brk(L.soft ? 'soft' : 'knock', X.hear(u.x, u.z), 0.22, L.soft ? 1.3 : 0.8); sfx.kit('turn', vol(u, 0.4)); } if (!u.zed) for (const k of Q.land) if (at(k)) X.foot(u, 3.4); if (at(Q.land[0])) { sfx.kit('stop', vol(u, 0.55)); X.noise(u.x, u.z, 3.2, u); }
      if (t >= 1) { done(u); if (u.isPlayer) { u.vx = L.fx * 1.4; u.vz = L.fz * 1.4; } }
    }
  }
  // 자세 값(모델 좌표). rig.js 가 골반·다리·가슴·왼손에 쓴다
  const v3 = () => new THREE.Vector3();
  function pose(u, ank) {
    const V = u.vl, Q = V.Q, t = Math.min(1, V.t / Q.dur), o = V.o || (V.o = { c: v3(), fl: v3(), fr: v3(), pl: v3(), pr: v3(), hand: v3() }), rs = Q.s(t), rx = Q.rx(t); o.w = sm(t / 0.1) * (1 - sm((t - 0.93) / 0.07)); o.c.set(0, Q.y(t), 0); o.fl.set(Q.Lx(t) - rx, Q.Ly(t), Q.Ls(t) - rs); o.fr.set(Q.Rx(t) - rx, Q.Ry(t), Q.Rs(t) - rs); o.lp = Q.Lp(t); o.rp = Q.Rp(t); o.cp = Q.cp(t); o.cr = Q.cr(t); o.hp = Q.hp(t); o.hr = Q.hr(t);
    const mid = Q.low ? 0.12 : sm(t / 0.25) * (1 - sm((t - 0.65) / 0.2)); o.pl.set(0.1 + 0.25 * mid, 0.9 * mid, 1); o.pr.set(-0.1 - 0.3 * mid, 0.9 * mid, 1); const [a, b, c, d] = Q.hand; o.hw = Q.low ? 0 : sm((t - a) / (b - a)) * (1 - sm((t - c) / (d - c))); o.gn = Q.low ? 1 : 0; o.hand.set(Q.hx - rx, V.L.top, Q.hs - rs); return o;
  }
  function feet(u, rig) { const F = rig.feet, V = u.vl, o = V && V.o; if (!F || !o || o.w < 0.5) return; const s = Math.sin(u.va), c = Math.cos(u.va); for (const [k, p] of [['L', o.fl], ['R', o.fr]]) { const f = F[k]; f.p.set(u.x + p.x * c + p.z * s, 0, u.z - p.x * s + p.z * c); f.y = u.va; f.t = 1; f.lk = false; } rig.steps.length = 0; } // 디딤 계산이 넘는 발을 따라오게
  // 창문·담 앞에 서면 문과 같은 자리(화면 아래)에 'F 넘기'를 띄운다(game.js 가 near 를 읽는다)
  let near = null;
  function hint(dt) { const p = S.player; near = null; if (p && !p.down && !p.cg && !p.vl && !p.act && !p.pr && S.state === 'play' && !S.cine && !X.busy()) near = pick(p, p.ang, p.vx, p.vz); if (near) { if (!seenTip) { seenTip = 1; if (X.tip) X.tip('F 넘기 — 낮은 담이나 창문 앞에서'); } } }
  function use() { const p = S.player; hint(0); return near ? start(p, near) : false; }
  function table() { const o = {}; for (const L of all) { const q = o[L.nm] || (o[L.nm] = { n: 0, lo: 9, hi: 0, big: 0 }); q.n += 0.5; q.lo = Math.min(q.lo, +L.top.toFixed(2)); q.hi = Math.max(q.hi, +L.top.toFixed(2)); if (L.big) q.big += 0.5; } return o; }
  return { scan, step, pose, feet, start, rush, use, hint, pick, smash, pierce, blast, table, ok, all, by, stat, on, get near() { return near; } };
}
