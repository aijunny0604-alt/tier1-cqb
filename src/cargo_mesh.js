// 보급 상자 넷과 물자가 쌓이는 자리의 그림: 상자(crateMesh), 은신처 선반(makeRack), 진료소·상점(makePlaces)
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { lobbyProp } from './hangar.js';
import { fitProp } from './assets.js';
import { squash } from './town.js';
import { KIND, KS, CAP } from './cargo_asks.js';
export const CW = 0.5, CH = 0.3, CD = 0.35; // 상자 크기(미터)
const PI = Math.PI, hyp = Math.hypot, T = {}, M = (color, roughness = 0.8, metalness = 0, o = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...o });
const sheet = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const flat = (g) => { const q = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'uv']) { const A = g.attributes[k], s = A.itemSize, f = new Float32Array(A.count * s); for (let i = 0; i < A.count; i++) for (let j = 0; j < s; j++) f[i * s + j] = A.getComponent(i, j); q.setAttribute(k, new THREE.BufferAttribute(f, s)); } if (g.index) q.setIndex(Array.from(g.index.array)); return q; };
const LOOK = { a: { shell: 0xe6dfae, band: 0x3a3b2a }, m: { shell: 0xcfccbd, bare: 1, band: 0x2f8c7c }, f: { wood: 1, band: 0x8a5a2c }, p: { shell: 0x55708a, bare: 1, band: 0x20282e } };
// 딱지 그림: 실제 표식이 아닌 간단한 그림
const ICON = {
  a: (x) => { for (const q of [-26, 0, 26]) { x.beginPath(); x.moveTo(q - 9, 30); x.lineTo(q - 9, -8); x.quadraticCurveTo(q - 8, -26, q, -34); x.quadraticCurveTo(q + 8, -26, q + 9, -8); x.lineTo(q + 9, 30); x.closePath(); x.fill(); } },
  m: (x) => { x.save(); x.rotate(-0.7); x.beginPath(); x.roundRect(-36, -15, 72, 30, 15); x.fill(); x.restore(); x.save(); x.rotate(-0.7); x.fillStyle = 'rgba(255,255,255,.75)'; x.beginPath(); x.roundRect(2, -10, 28, 20, 10); x.fill(); x.restore(); },
  f: (x) => { x.beginPath(); x.ellipse(0, 6, 34, 26, 0, 0, PI); x.lineTo(34, 6); x.fill(); x.fillRect(-38, 0, 76, 7); for (const q of [-14, 0, 14]) x.fillRect(q - 2, -28, 4, 20); },
  p: (x) => { for (let i = 0; i < 8; i++) { x.save(); x.rotate(i * PI / 4); x.fillRect(-7, -36, 14, 18); x.restore(); } x.beginPath(); x.arc(0, 0, 25, 0, 7); x.arc(0, 0, 10, 0, 7, true); x.fill(); },
};
const label = (k) => sheet(384, 128, (x, w, h) => { const L = LOOK[k], c = '#' + L.band.toString(16).padStart(6, '0'); x.fillStyle = '#e9e4d2'; x.fillRect(0, 0, w, h); x.fillStyle = c; x.fillRect(0, 0, 118, h); x.save(); x.translate(59, 64); x.fillStyle = '#f2efe4'; ICON[k](x); x.restore(); x.fillStyle = '#23241f'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `800 ${KIND[k].n.length > 2 ? 72 : 84}px "Pretendard Variable",sans-serif`; x.fillText(KIND[k].n, 250, 68); });
function kit(k) { // 종류마다 한 번 만들어 모든 상자가 나눠 쓴다: 몸통, 띠, 딱지
  if (T[k]) return T[k]; const L = LOOK[k], src = L.wood ? fitProp(['wooden_crate_02', 'crate-wood'], CW, CD, CH) : lobbyProp('crate'), geo = []; let mat = null;
  if (src) { src.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(src, true), s = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3()), turn = s.z > s.x; src.traverse((m) => { if (!m.isMesh) return; const q = flat(m.geometry); q.applyMatrix4(m.matrixWorld); q.translate(-c.x, -b.min.y, -c.z); if (turn) q.rotateY(PI / 2); q.scale(CW / (turn ? s.z : s.x), CH / s.y, CD / (turn ? s.x : s.z)); q.computeVertexNormals(); geo.push(q.index ? q.toNonIndexed() : q); mat = mat || [].concat(m.material)[0]; }); }
  const shell = mat ? mat.clone() : M(L.shell || 0x8a6a44); if (L.shell) shell.color.setHex(L.shell); if (L.bare) { shell.map = null; shell.roughness = 0.8; } const bx = (a, b, c, x, y, z) => new THREE.BoxGeometry(a, b, c).translate(x, y, z), band = [], tag = [];
  for (const x of [-CW * 0.36, CW * 0.36]) band.push(bx(0.045, CH + 0.012, CD + 0.012, x, CH / 2, 0)); for (const s of [-1, 1]) band.push(new THREE.TorusGeometry(0.045, 0.009, 6, 14, PI).rotateY(PI / 2).rotateX(PI).rotateZ(0).translate(s * (CW / 2 + 0.004), CH * 0.66, 0)); // 옆 손잡이
  const pl = () => new THREE.PlaneGeometry(0.27, 0.09); tag.push(pl().rotateX(-PI / 2).translate(0, CH + 0.009, 0), pl().translate(0, CH * 0.55, CD / 2 + 0.009), pl().rotateY(PI).translate(0, CH * 0.55, -CD / 2 - 0.009));
  return (T[k] = [[geo.length ? mergeGeometries(geo) : bx(CW, CH, CD, 0, CH / 2, 0), shell, 1], [mergeGeometries(band.map((g) => (g.index ? g.toNonIndexed() : g))), M(L.band, 0.75, 0.05), 0], [mergeGeometries(tag), M(0xffffff, 0.85, 0, { map: label(k) }), 0]]);
}
export function crateMesh(k) { const g = new THREE.Group(); for (const [geo, mat, sh] of kit(k)) { const m = new THREE.Mesh(geo, mat); m.castShadow = !!sh; m.receiveShadow = true; g.add(m); } return g; }
// 은신처 선반: 계단처럼 물러나는 네 줄이라 위에서 내려다봐도 줄마다 몇 상자인지 보인다. 한 줄이 한 종류
const MS = 0.56, ROW = (i) => [0.14 + i * 0.36, 0.3 - i * 0.22]; // 줄마다 높이와 앞뒤 자리
export function makeRack(scene, [x, z]) {
  const g = new THREE.Group(), steel = M(0x3b4246, 0.5, 0.6), wood = M(0x6d5030, 0.8), fr = new THREE.Group(), b = (w, h, d, m, X, Y, Z) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); q.position.set(X, Y, Z); fr.add(q); }, I = {}, m4 = new THREE.Matrix4();
  KS.forEach((k, i) => { const [y, d] = ROW(i); b(1.8, 0.03, 0.25, wood, 0, y - 0.015, d); b(1.8, 0.05, 0.02, steel, 0, y - 0.01, d + 0.13); for (const s of [-0.89, 0.89]) b(0.04, y, 0.04, steel, s, y / 2, d - 0.09); });
  for (const s of [-0.89, 0.89]) b(0.04, 1.62, 0.04, steel, s, 0.81, -0.46); g.add(squash(fr));
  KS.forEach((k, i) => { const [y, d] = ROW(i), t = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.085), new THREE.MeshStandardMaterial({ map: label(k), roughness: 0.85 })); t.position.set(-0.7, y - 0.012, d + 0.142); t.rotation.x = -0.25; g.add(t); I[k] = kit(k).map(([geo, mat, sh]) => { const n = new THREE.InstancedMesh(geo, mat, CAP); for (let j = 0; j < CAP; j++) n.setMatrixAt(j, m4.makeRotationY(((j * 7) % 5 - 2) * 0.03).scale(new THREE.Vector3(MS, MS, MS)).setPosition(-0.735 + j * 0.294, y, d)); n.castShadow = !!sh; n.receiveShadow = true; n.count = 0; n.frustumCulled = false; g.add(n); return n; }); });
  g.position.set(x, 0, z); scene.add(g); return { g, set: (sup) => { for (const k of KS) for (const n of I[k]) { n.count = Math.min(CAP, sup[k]); n.visible = n.count > 0; } } };
}
// 진료소와 두 상점: 보내 준 상자 수(0..6)에 따라 하나씩 켜지고 놓인다. cells 는 길을 막는 칸, npc 는 새로 생기는 사람
export function makePlaces(scene) {
  const L = [], steel = M(0x3a4042, 0.6, 0.5), bulb = new THREE.MeshBasicMaterial({ color: 0xffe2b4 }), sheetM = M(0xd9d5c6, 0.95), pole = M(0x4b4f49, 0.7, 0.3);
  const st = (pl, min, cells, f, o = {}) => { const g = new THREE.Group(), box = new THREE.Group(), put = (m, x, z, a = 0, y = 0) => { if (!m) return; m.position.set(x, y, z); m.rotation.y = a; g.add(m); }, b = (w, h, d, m, x, y, z, rx = 0, ry = 0, rz = 0) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); q.position.set(x, y, z); q.rotation.set(rx, ry, rz); box.add(q); }; f(put, b, g); if (box.children.length) g.add(squash(box)); g.visible = false; scene.add(g); L.push({ pl, min, g, cells, on: false, ...o }); };
  const cr = (put, k, x, z, a, y = 0) => put(crateMesh(k), x, z, a, y);
  let pool = null; const glow = (g, x, z, r) => { pool = pool || new THREE.MeshBasicMaterial({ color: 0xffc58a, transparent: true, opacity: 0.13, depthWrite: false, blending: THREE.AdditiveBlending, map: sheet(128, 128, (c) => { const q = c.createRadialGradient(64, 64, 4, 64, 64, 63); q.addColorStop(0, '#fff'); q.addColorStop(0.5, '#666'); q.addColorStop(1, '#000'); c.fillStyle = q; c.fillRect(0, 0, 128, 128); }) }); const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2).rotateX(-PI / 2), pool); m.position.set(x, 0.032, z); g.add(m); };
  const wire = (b, x0, y0, z0, x1, y1, z1, n) => { let p = null; for (let i = 0; i <= 10; i++) { const t = i / 10, q = [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t - Math.sin(t * PI) * 0.28, z0 + (z1 - z0) * t]; if (p) { const dx = q[0] - p[0], dy = q[1] - p[1], dz = q[2] - p[2], l = hyp(dx, dy, dz), m = new THREE.Vector3(dx, dy, dz).normalize(), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), m)); b(l, 0.012, 0.012, steel, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2, e.x, e.y, e.z); } if (n && i > 0 && i < 10 && i % 2) b(0.07, 0.09, 0.07, bulb, q[0], q[1] - 0.07, q[2]); p = q; } };
  // 의무대 1: 천막 앞으로 전구 줄, 3: 침대와 간호사, 5: 침대 하나 더와 기다리는 사람들
  st('clinic', 1, [[38, 22], [33, 22]], (put, b, g) => { for (const x of [33.5, 38.5]) { b(0.06, 2.3, 0.06, pole, x, 1.15, 22.5); b(0.36, 0.05, 0.36, steel, x, 0.03, 22.5); } wire(b, 32.9, 2.05, 19.3, 33.5, 2.28, 22.5, 1); wire(b, 33.5, 2.28, 22.5, 38.5, 2.28, 22.5, 1); wire(b, 38.5, 2.28, 22.5, 38.1, 2.05, 19.3, 1); glow(g, 36, 21.6, 3.4); }, { lamps: [[34.4, 21.6], [37.4, 21.6]] });
  st('clinic', 1, [[33, 21]], (put) => { cr(put, 'm', 33.45, 21.5, 0.2); });
  st('clinic', 2, [], (put) => { cr(put, 'm', 33.45, 21.5, -0.15, CH + 0.01); });
  st('clinic', 3, [[36, 23], [37, 23]], (put, b) => { const c = fitProp(['vintage_day_bed'], 1.8, 0.85, 0.8, true); put(c, 37, 23.55, 0); b(1.2, 0.05, 0.7, sheetM, 37.15, 0.47, 23.55, 0, 0.02); b(0.05, 1.5, 0.05, steel, 35.95, 0.75, 23.3); b(0.12, 0.2, 0.07, sheetM, 35.95, 1.45, 23.36); }, { npc: [[36.9, 22.55, 0.1, 'clerk']] });
  st('clinic', 4, [[39, 22]], (put) => { cr(put, 'p', 39.5, 22.5, 0.1); cr(put, 'm', 39.5, 22.5, -0.2, CH + 0.01); });
  st('clinic', 5, [[34, 24], [35, 24]], (put, b) => { b(1.5, 0.05, 0.36, M(0x6d5030, 0.8), 34.9, 0.45, 24.5); for (const x of [34.3, 35.5]) b(0.06, 0.44, 0.32, steel, x, 0.22, 24.5); }, { npc: [[34.35, 23.75, PI - 0.3, 'student'], [35.35, 23.7, PI + 0.25, 'lady']] });
  st('clinic', 6, [], (put) => { cr(put, 'm', 39.5, 22.5, 0.05, CH * 2 + 0.02); cr(put, 'm', 33.45, 21.5, 0.1, CH * 2 + 0.02); });
  // 상점: 계산대 뒤 선반과 계산대 위가 찬다. 아래 세 줄이 은신처, 그다음이 항구
  for (const [pl, sx, sz, cx, cz, K, rx] of [['shop', 31.5, 57.6, 30.42, 56.95, 'fafaf', 0.6], ['post', 92.45, 46.45, 94.42, 47.1, 'apapa', 0]]) {
    st(pl, 1, pl === 'post' ? [[92, 46]] : [], (put) => cr(put, K[0], sx, sz, 0.1, rx)); st(pl, 2, [], (put) => { cr(put, K[1], cx, cz - 0.72, PI / 2 + 0.1, 1); }); st(pl, 3, [], (put) => cr(put, K[2], sx, sz, -0.12, rx + CH + 0.01));
    st(pl, 4, [], (put, b) => { for (let i = 0; i < 7; i++) { const q = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.09, 14), M([0x9b4a33, 0xb79045, 0x54705e][i % 3], 0.45, 0.4)); q.castShadow = true; put(q, cx - 0.2 + (i % 2) * 0.09, cz - 0.3 + (i >> 1) * 0.1, 0, 1.045); } }); st(pl, 5, [], (put) => cr(put, K[3], sx, sz, 0.08, rx + CH * 2 + 0.02));
    st(pl, 6, pl === 'post' ? [[92, 45]] : [], (put) => { if (pl === 'post') { cr(put, 'a', 92.45, 45.5, 0.15); cr(put, 'f', 92.45, 45.5, -0.1, CH + 0.01); } else { cr(put, 'f', 31.5, 55.35, 0.05, 1.5); cr(put, 'f', 31.45, 54.35, PI / 2); } });
  }
  return L;
}
import { share } from './mem_free.js'; share(() => [Object.values(T).map((l) => l.map(([g, m]) => [g, m]))]); /* 한 번 만들어 계속 쓰는 것 */
