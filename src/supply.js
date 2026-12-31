// 큰 보급 상자: 뚜껑이 열리는 군용 수송 상자, 걸쳐진 낙하산, 여는 동안 다가오는 무리, 튀어나오는 물건
// 상자 원본은 로비의 군용 상자(출처는 CREDITS.txt)이고, 이음매에서 잘라 뚜껑과 몸통으로 나눈다
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { lobbyProp } from './hangar.js';
import { sfx } from './audio.js';
import { hud } from './ui.js';
const PI = Math.PI, hyp = Math.hypot, KIT = {}, cl = (v, a, b) => Math.max(a, Math.min(b, v)), ease = (t) => t * t * (3 - 2 * t);
export const OPEN = 2.8, REACH = 1.95; // 여는 데 걸리는 시간(초), 손이 닿는 거리
const SEAM = 0.62; // 뚜껑과 몸통이 나뉘는 높이(비율)
// 평면 y = h 로 잘라 한쪽만 남긴다. 자른 자리의 결과 무늬 좌표도 이어 준다
function slice(g, h, top) {
  const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, I = g.index, n = I ? I.count : P.count, out = [], at = (k) => { const i = I ? I.getX(k) : k; return [P.getX(i), P.getY(i), P.getZ(i), N.getX(i), N.getY(i), N.getZ(i), U.getX(i), U.getY(i)]; }, inn = (v) => (top ? v[1] >= h : v[1] <= h);
  for (let k = 0; k < n; k += 3) { const T = [at(k), at(k + 1), at(k + 2)], Q = []; for (let i = 0; i < 3; i++) { const a = T[i], b = T[(i + 1) % 3], x = inn(a), y = inn(b); if (x) Q.push(a); if (x !== y) { const t = (h - a[1]) / (b[1] - a[1]); Q.push(a.map((v, j) => v + (b[j] - v) * t)); } } for (let i = 1; i + 1 < Q.length; i++) out.push(Q[0], Q[i], Q[i + 1]); }
  const q = new THREE.BufferGeometry(), set = (nm, a, s) => q.setAttribute(nm, new THREE.Float32BufferAttribute(out.flatMap((v) => v.slice(a, a + s)), s)); set('position', 0, 3); set('normal', 3, 3); set('uv', 6, 2); return q;
}
function cloth() { // 낙하산 천: 열두 폭, 격자 올, 박음질, 흙 얼룩
  const c = document.createElement('canvas'), W = (c.width = 1024), H = (c.height = 512), x = c.getContext('2d'); let s = 11; const R = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < 12; i++) { x.fillStyle = i === 3 || i === 9 ? '#74422a' : ['#7d7a62', '#76735c', '#83806a'][i % 3]; x.fillRect((i * W) / 12, 0, W / 12 + 1, H); }
  x.globalAlpha = 0.1; x.strokeStyle = '#3c3a30'; x.lineWidth = 1; for (let i = 0; i < W; i += 7) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, H); x.stroke(); } for (let i = 0; i < H; i += 7) { x.beginPath(); x.moveTo(0, i); x.lineTo(W, i); x.stroke(); }
  for (let i = 0; i < 60; i++) { x.globalAlpha = 0.04 + R() * 0.08; x.fillStyle = R() < 0.7 ? '#4a4335' : '#d6d0ba'; x.beginPath(); x.ellipse(R() * W, R() * H, 14 + R() * 70, 8 + R() * 34, R() * 3, 0, 7); x.fill(); }
  x.globalAlpha = 0.75; for (let i = 0; i < 12; i++) { const a = (i * W) / 12; x.fillStyle = '#6d6856'; x.fillRect(a - 3, 0, 6, H); x.strokeStyle = '#d9d3bd'; x.lineWidth = 1; x.setLineDash([5, 4]); x.beginPath(); x.moveTo(a - 1, 0); x.lineTo(a - 1, H); x.stroke(); } x.setLineDash([]); x.fillStyle = '#6d6856'; x.fillRect(0, H - 12, W, 12); x.globalAlpha = 1;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = THREE.RepeatWrapping; return t;
}
export function supplyKit() { // 한 번 만들어 계속 쓴다
  if (KIT.k) return KIT.k; const src = lobbyProp('crate'); if (!src) return null; src.scale.multiplyScalar(1.36); src.updateMatrixWorld(true); const box = new THREE.Box3().setFromObject(src, true), z = box.getSize(new THREE.Vector3()), h = z.y * SEAM, lo = [], hi = []; let mat = null;
  src.traverse((m) => { if (!m.isMesh) return; const g = m.geometry, q = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'uv']) { const A = g.attributes[k], s = A.itemSize, f = new Float32Array(A.count * s); for (let i = 0; i < A.count; i++) for (let j = 0; j < s; j++) f[i * s + j] = A.getComponent(i, j); q.setAttribute(k, new THREE.BufferAttribute(f, s)); } if (g.index) q.setIndex(Array.from(g.index.array)); q.applyMatrix4(m.matrixWorld); lo.push(slice(q, h, false)); hi.push(slice(q, h, true)); mat = mat || [].concat(m.material)[0]; });
  const M = (o) => new THREE.MeshStandardMaterial(o), shell = mat.clone(); shell.color.setHex(0xd2d0b8); shell.side = THREE.DoubleSide; const rim = M({ color: 0x23251f, roughness: 0.55, metalness: 0.2 }), foam = M({ color: 0x34352f, roughness: 0.98 }), web = M({ color: 0x4d4a38, roughness: 0.95 }), steel = M({ color: 0x8c8f8b, roughness: 0.4, metalness: 0.8 });
  const w = z.x - 0.21, d = z.z - 0.21, q = 0.085, bx = (a, b, c, x, y, v) => new THREE.BoxGeometry(a, b, c).translate(x, y, v), fy = h * 0.5; // 안쪽: 네 벽, 완충재 바닥과 칸막이
  const liner = mergeGeometries([bx(w, 0.02, d, 0, fy, 0), bx(w, h - fy, 0.03, 0, (h + fy) / 2, d / 2), bx(w, h - fy, 0.03, 0, (h + fy) / 2, -d / 2), bx(0.03, h - fy, d, w / 2, (h + fy) / 2, 0), bx(0.03, h - fy, d, -w / 2, (h + fy) / 2, 0), bx(0.035, 0.13, d, -w * 0.17, fy + 0.07, 0), bx(w * 0.66, 0.13, 0.035, w * 0.16, fy + 0.07, 0.02)]);
  const ring = mergeGeometries([bx(w + q * 2, 0.02, q, 0, h - 0.004, d / 2 + q / 2 - 0.01), bx(w + q * 2, 0.02, q, 0, h - 0.004, -d / 2 - q / 2 + 0.01), bx(q, 0.02, d, w / 2 + q / 2 - 0.01, h - 0.004, 0), bx(q, 0.02, d, -w / 2 - q / 2 + 0.01, h - 0.004, 0)]), cap = bx(w + 0.12, 0.02, d + 0.12, 0, h + 0.022, 0);
  // 멜빵 띠: 상자를 두 줄로 감고 위에서 고리로 모인다
  const strap = [], bk = []; for (const x of [-z.x * 0.3, z.x * 0.3]) { strap.push(bx(0.05, 0.008, z.z + 0.02, x, z.y + 0.004, 0), bx(0.05, z.y, 0.008, x, z.y / 2, z.z / 2 + 0.008), bx(0.05, z.y, 0.008, x, z.y / 2, -z.z / 2 - 0.008)); bk.push(new RoundedBoxGeometry(0.075, 0.016, 0.06, 2, 0.006).translate(x, z.y + 0.012, z.z * 0.2)); }
  const chute = M({ map: cloth(), roughness: 0.82, side: THREE.DoubleSide }), cord = M({ color: 0xc9c3ae, roughness: 0.9 });
  return (KIT.k = { z, h, lo: mergeGeometries(lo), hi: mergeGeometries(hi), liner, ring, cap, strapS: mergeGeometries(strap), strapB: mergeGeometries(bk), shell, rim, foam, web, steel, chute, cord });
}
// 부드러운 잡음: 천의 구김과 들쭉날쭉한 가장자리에 쓴다
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }, vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), a = ease(x - i), b = ease(y - j); return (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) + (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b; }, fold = (x, y) => 1 - Math.abs(vn(x, y) * 2 - 1);
// 낙하산: 바람이 빠져 길게 쓰러진 천. 한쪽 끝이 상자에 걸쳐진 모양과, 상자가 열리며 미끄러져 내린 모양 두 벌
function canopy(K) {
  const NU = 96, NV = 72, z = K.z, P0 = [], P1 = [], U = [], I = [], x0 = -z.x * 0.08;
  const lay = (A, u, v, k) => {
    const len = 3.1, half = (0.3 + 0.82 * Math.sin(PI * Math.pow(cl(u * 0.93 + 0.035, 0, 1), 0.72))) * (0.88 + 0.3 * vn(u * 5, v > 0 ? 3 : 9)), end = 0.22 * (vn(v * 3 + 5, 2) - 0.5);
    let x = x0 - u * len * (1 + end * u) - (1 - k) * 0.8, q = 0.1 + v * half + 0.34 * Math.sin(u * 2.6 + 0.4) * u + (1 - k) * 0.1;
    const wx = u * 3.2 + vn(u * 3, v * 2) * 0.9, wy = v * 4.6 + vn(u * 4 + 7, v * 3) * 1.1, puff = Math.sin(PI * u) * (1 - v * v), rim = cl((1 - Math.abs(v)) * 3.2, 0, 1) * cl((1 - u) * 14, 0, 1);
    const h = (Math.pow(fold(wx * 0.55, wy), 2.4) * 0.2 + Math.pow(fold(wx * 1.3 + 4, wy * 1.9), 2) * 0.07 + puff * 0.1) * (0.18 + 0.82 * rim) * (0.7 + 0.3 * k), dx = Math.max(0, Math.abs(x) - z.x / 2), dz = Math.max(0, Math.abs(q) - z.z / 2), d = hyp(dx, dz), on = k * (z.y + 0.035) * (d < 0.01 ? 1 : Math.exp(-((d / 0.17) ** 2) * 0.5));
    A.push(x + 0.05 * (vn(u * 9, v * 7) - 0.5), 0.014 + h * (on > 0.3 ? 0.45 : 1) + on, q + 0.05 * (vn(u * 8 + 3, v * 9) - 0.5));
  };
  for (let i = 0; i <= NU; i++) for (let j = 0; j <= NV; j++) { const u = i / NU, v = (j / NV) * 2 - 1; lay(P0, u, v, 1); lay(P1, u, v, 0); U.push(j / NV, u); }
  for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) { const a = i * (NV + 1) + j; I.push(a, a + 1, a + NV + 2, a, a + NV + 2, a + NV + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P0.slice(), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals();
  const m = new THREE.Mesh(g, K.chute); m.castShadow = m.receiveShadow = true; m.userData.slide = (t) => { const A = g.attributes.position.array, s = Math.sin(t * PI) * 0.05; for (let i = 0; i < A.length; i++) A[i] = P0[i] + (P1[i] - P0[i]) * t + (i % 3 === 1 ? s : 0); g.attributes.position.needsUpdate = true; if (t >= 1 || !(m.userData.n = ((m.userData.n || 0) + 1) % 3)) g.computeVertexNormals(); }; return m;
}
function cords(K) { // 산줄: 상자 멜빵에서 천 끝까지 바닥으로 늘어진다
  const L = []; for (let i = 0; i < 8; i++) { const f = i / 7, ex = -1.5 - f * 1.7, ez = 1.0 - f * 0.25 + 0.12 * Math.sin(i * 3), y = K.z.z / 2, c = new THREE.CatmullRomCurve3([[-K.z.x * 0.3, K.z.y * 0.7, y + 0.015], [-K.z.x * 0.3 - 0.05, 0.05, y + 0.09 + (i % 3) * 0.03], [-K.z.x * 0.45 - f * 0.2, 0.014, y + 0.3 + (i % 4) * 0.1], [ex * 0.72, 0.014, ez + 0.2 + 0.14 * Math.sin(i * 2.3)], [ex, 0.05, ez - 0.12]].map((v) => new THREE.Vector3(...v))); L.push(new THREE.TubeGeometry(c, 30, 0.006, 5)); }
  return new THREE.Mesh(mergeGeometries(L), K.cord);
}
export function supplyMesh(air) { // { g, lid(0..1), slide(0..1) }
  const K = supplyKit(); if (!K) return null; const g = new THREE.Group(), lid = new THREE.Group(), add = (to, a, b, sh = true) => { const m = new THREE.Mesh(a, b); m.castShadow = sh; m.receiveShadow = true; to.add(m); return m; };
  add(g, K.lo, K.shell); add(g, K.liner, K.foam, false); add(g, K.ring, K.rim, false); add(lid, K.hi, K.shell); add(lid, K.cap, K.foam, false); g.add(lid); let ch = null, st = null;
  if (air) { st = new THREE.Group(); add(st, K.strapS, K.web, false); add(st, K.strapB, K.steel, false); g.add(st); ch = canopy(K); g.add(ch); const c = cords(K); c.castShadow = false; c.receiveShadow = true; g.add(c); }
  // 뚜껑: 살짝 들렸다가 뒤로 넘어가 상자 뒷면에 기대어 선다
  const H = K.h, D = K.z.z, pose = (t) => { const a = ease(cl(t / 0.3, 0, 1)), b = ease(cl((t - 0.22) / 0.78, 0, 1)), an = -b * 1.93; const oy = -H, oz = D / 2, c = Math.cos(an), s = Math.sin(an); lid.rotation.x = an; const y0 = H + a * 0.07 + Math.sin(b * PI) * 0.16 - b * (H - 0.13), z0 = -D / 2 - b * 0.2; lid.position.set(0, y0 + oy * c - oz * s, z0 + oy * s + oz * c); };
  pose(0); return { g, pose, slide: (t) => { if (ch) ch.userData.slide(ease(cl(t, 0, 1))); if (st) st.visible = t <= 0; }, K };
}
// ───────── 도시에서 쓰는 부분 ─────────
export function makeSupply({ S, G, F, X, drop, hard, purgeAt }) {
  const p = S.player, W = G.W, all = []; let cur = null; // cur: 여는 중 { s, t }
  const cellOK = (c) => { for (let z = -1; z <= 1; z++) for (let x = -1; x <= 2; x++) if (G.t[c.x + x + (c.z + z) * W] !== 0) return false; const o = [c.x + 1, c.z + 0.5]; return !G.doors.some((d) => hyp(d.x - c.x - 0.5, d.z - c.z) < 2.6) && !S.units.some((u) => u.alive && hyp(u.x - o[0], u.z - o[1]) < 1.4); };
  // 사건에 상자를 놓는다. 둘레가 트인 칸을 고르고, 그 두 칸은 낮은 엄폐물이 된다
  function place(s, C) {
    const air = s.box > 1, L = C.filter(cellOK), mid = (c) => hyp(c.x + 1 - s.x, c.z + 0.5 - s.z), c = (L.length ? L.sort((a, b) => mid(a) - mid(b)).slice(0, 14) : C)[(Math.random() * Math.min(14, L.length || C.length)) | 0], m = supplyMesh(air); if (!c || !m) { s.box = 0; return false; }
    const x = c.x + 1, z = c.z + 0.5, r = G.roomAt(x, z), i = c.x + c.z * W, cells = L.length ? [i, i + 1] : []; m.g.position.set(x, 0, z); m.g.rotation.y = (Math.random() - 0.5) * 0.24; m.g.visible = !r || r.revealed; X.scene.add(m.g); if (r && !r.outdoor) (r.props = r.props || []).push(m.g); purgeAt(x, z); for (const k of cells) G.t[k] = 2;
    s.bx = { x, z, cells, m, r, air, t: 0, open: false, ot: -1 }; all.push(s.bx); return true;
  }
  function remove(s) { const b = s.bx; if (!b) return; if (cur && cur.s === s) cur = null; X.scene.remove(b.m.g); b.m.g.userData.gone = true; for (const k of b.cells) G.t[k] = 0; const L = b.r && b.r.props, k = L ? L.indexOf(b.m.g) : -1; if (k >= 0) L.splice(k, 1); all.splice(all.indexOf(b), 1); s.bx = null; }
  const dist = (b) => hyp(b.x - p.x, b.z - p.z), near = () => F.ev.filter((s) => s.bx && !s.bx.open && s.state === 'open' && s.bx.m.g.visible && dist(s.bx) < REACH).sort((a, b) => dist(a.bx) - dist(b.bx))[0];
  function use(than = 1e9) { // 더 가까운 물건이 있으면 물건이 먼저
    if (cur) return true; const s = near(); if (!s || dist(s.bx) - 0.55 > than || p.down || p.act || p.heal) return false; const b = s.bx; cur = { s }; X.gest(p, 'grab'); sfx.any(['x:ratchet'], 0.4, 0.9, { rev: 0.05 });
    if (!b.call) { b.call = 1; const T = hard(s); S.z.horde(Math.round(8 + 12 * T), 0.3 + 0.35 * T, '걸쇠 소리를 듣고 무리가 다가온다'); } return true;
  }
  function burst(s) { // 물건이 하나씩 튀어나와 둘레에 내려앉는다
    const b = s.bx; b.open = true; b.ot = 0; const n = s.L.length, a0 = Math.atan2(p.x - b.x, p.z - b.z); sfx.any(['x:steel-slam'], 0.35, 1.25, { rev: 0.15 }); s.L.slice().forEach((e, i) => { const a = a0 + (i - (n - 1) / 2) * 0.62; drop(e, b.x + Math.sin(a) * 1.6, b.z + Math.cos(a) * 1.4, true, { x: b.x, y: 0.5, z: b.z, w: 0.12 + i * 0.11, src: s.L }); });
  }
  function step(dt) {
    if (cur) { const b = cur.s.bx; if (p.down || dist(b) > REACH + 0.5 || cur.s.state !== 'open') { if (!p.down) hud.banner('', '상자에서 멀어져 멈췄다'); cur = null; } else { const t0 = b.t; b.t += dt; const k = (q) => t0 < q && b.t >= q; if (k(0.9) || k(1.8)) { sfx.any(['x:ratchet'], 0.4, k(0.9) ? 1 : 1.1, { rev: 0.05 }); X.gest(p, 'grab'); } if (b.t >= OPEN) { const s = cur.s; cur = null; burst(s); } } }
    for (const b of all) { if (b.air && b.t > 0 && b.sl !== 1) { b.sl = Math.min(1, (b.sl || 0) + dt / 0.9); b.m.slide(b.sl); } if (b.open && b.ot < 1) { b.ot = Math.min(1, b.ot + dt / 0.62); b.m.pose(b.ot); } else if (!b.open && b.t > 0) b.m.pose(0.02 * Math.abs(Math.sin(b.t * 9)) * (cur && cur.s.bx === b ? 1 : 0)); }
  }
  return { place, remove, use, step, prog: () => (cur ? cur.s.bx.t / OPEN : -1), near };
}
import { share } from './mem_free.js'; share(() => [KIT]); /* 한 번 만들어 계속 쓰는 것(판이 끝나도 풀지 않는다) */
