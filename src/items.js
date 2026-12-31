// 아이템 실물 모델(출처는 CREDITS.txt). 물건마다 자세·크기·색만 정하고, 형상과 재질은 모두 나눠 쓴다
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { AMMO } from './rpg.js';
const PI = Math.PI, SRC = {}, OUT = {}, B = 'assets/models/'; let ready = null;
const F = ['med', 'pill', 'plate', 'fl', 'fr', 'ch', 'cash', 'watch', 'chip', 'tool', 'data', 'gold', 'note', 'vest', 'rig', 'helm', 'cap', 'glove', 'boot', 'knee', 'shell', 'akmag', 'smgmag'];
export function loadItems() { return ready || (ready = Promise.all([...F.map((n) => [n, `${B}items/${n}.glb`]), ['pmag', `${B}v2/mods/pmag.glb`]].map(([n, u]) => new Promise((r) => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).load(u, (g) => { SRC[n] = g.scene; if (n === 'glove') cut(g.scene, 0.3); if (GRAY[n]) gray(g.scene, GRAY[n]); r(); }, undefined, () => r()))))); }
// 색을 뺀 무늬로 바꾼다: 평균 밝기를 맞춰 두면 덧칠 색이 그대로 장비 색이 된다
const GRAY = { knee: 0.5, boot: 0.5, glove: 0.5, fr: 0.5 };
function gray(o, to) { const seen = new Map(); o.traverse((m) => { const t = m.isMesh && m.material.map, im = t && t.image; if (!im) return; if (!seen.has(t)) { const c = document.createElement('canvas'); c.width = Math.min(1024, im.width); c.height = Math.min(1024, im.height); const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, c.width, c.height); const d = x.getImageData(0, 0, c.width, c.height), D = d.data, U = m.geometry.attributes.uv; let a = 0, n = 0; const L = (i) => 0.3 * D[i] + 0.59 * D[i + 1] + 0.11 * D[i + 2], fr = (v2) => ((v2 % 1) + 1) % 1; for (let i = 0; i < U.count; i += 3) { a += L((Math.floor(fr(U.getY(i)) * c.height) * c.width + Math.floor(fr(U.getX(i)) * c.width)) * 4); n++; } const mean = a / n, k = to * 255 / Math.max(12, mean); for (let i = 0; i < D.length; i += 4) { const l = L(i) * k; D[i] = D[i + 1] = D[i + 2] = Math.min(255, l < 160 ? l : 160 + (l - 160) * 0.45); } x.putImageData(d, 0, 0); const q = new THREE.CanvasTexture(c); q.colorSpace = t.colorSpace; q.flipY = t.flipY; q.wrapS = t.wrapS; q.wrapT = t.wrapT; q.channel = t.channel; q.anisotropy = 4; seen.set(t, q); } m.material = m.material.clone(); m.material.map = seen.get(t); m.material.metalness = Math.min(m.material.metalness, 0.4); }); }
function cut(o, f) { // 팔 부분을 잘라 장갑만 남긴다 (아래쪽 f 만큼)
  o.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(o), lim = b.min.y + (b.max.y - b.min.y) * f, q = new THREE.Vector3();
  o.traverse((m) => { if (!m.isMesh) return; const g = m.geometry, P = g.attributes.position, I = g.index, out = [], hi = (i) => q.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld).y > lim; for (let i = 0; i < I.count; i += 3) { const a = I.getX(i), c = I.getX(i + 1), d = I.getX(i + 2); if (!hi(a) && !hi(c) && !hi(d)) out.push(a, c, d); } const keep = [...new Set(out)], mp = new Map(keep.map((v2, i) => [v2, i])), n = new THREE.BufferGeometry(); for (const k in g.attributes) { const A = g.attributes[k], z = A.itemSize, arr = new Float32Array(keep.length * z); keep.forEach((s, i) => { for (let j = 0; j < z; j++) arr[i * z + j] = A.getComponent(s, j); }); n.setAttribute(k, new THREE.BufferAttribute(arr, z)); } n.setIndex(out.map((x) => mp.get(x))); m.geometry = n; near2(m); m.material.side = THREE.DoubleSide; });
}
// 좌우 한 켤레가 멀리 떨어진 모델을 가운데로 모은다
function near2(m) { const P = m.geometry.attributes.position, q = new THREE.Vector3(), I = m.matrixWorld.clone().invert(); let lo = 9e9, hi = -9e9; for (let i = 0; i < P.count; i++) { const x = q.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld).x; lo = Math.min(lo, x); hi = Math.max(hi, x); } const c = (lo + hi) / 2; let g = 9e9; for (let i = 0; i < P.count; i++) g = Math.min(g, Math.abs(q.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld).x - c)); g *= 0.93; for (let i = 0; i < P.count; i++) { q.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld); q.x -= Math.sign(q.x - c) * g; q.applyMatrix4(I); P.setXYZ(i, q.x, q.y, q.z); } }
// f 모델, s 가장 긴 변(m), r 회전, t 덧칠 색, two 겹쳐 놓기, band 탄종 띠
const V = {
  med: { f: 'med', s: 0.4, r: [PI / 2, 0, 0] }, pill: { f: 'pill', s: 0.24, r: [0, -1.9, 0] }, plate: { f: 'plate', s: 0.42, r: [0, 0, PI / 2] }, fl: { f: 'fl', s: 0.3, r: [0, 0, PI / 2] }, fr: { f: 'fr', s: 0.24, r: [0, 0, 1.25], t: 0x7f8462 }, ch: { f: 'ch', s: 0.38 },
  cash: { f: 'cash', s: 0.32, two: [0.02, 0.3] }, watch: { f: 'watch', s: 0.36 }, chip: { f: 'chip', s: 0.32 }, tool: { f: 'tool', s: 0.46 }, data: { f: 'data', s: 0.32 }, gold: { f: 'gold', s: 0.32 }, note: { f: 'note', s: 0.44 },
  'ar:light': { f: 'vest', s: 0.5, r: [-PI / 2, 0, 0], t: [2, 1.6, 1.1] }, 'ar:bite': { f: 'vest', s: 0.5, r: [-PI / 2, 0, 0], t: [0.8, 1.2, 1.5] }, 'ar:heavy': { f: 'rig', s: 0.56, r: [-PI / 2, 0, 0], t: [0.62, 0.64, 0.5] }, 'ar:elite': { f: 'vest', s: 0.52, r: [-PI / 2, 0, 0], t: 0x9a9da4 },
  'hd:light': { f: 'cap', s: 0.36 }, 'hd:bite': { f: 'helm', s: 0.4, t: [1.4, 2.1, 2.7] }, 'hd:heavy': { f: 'helm', s: 0.4, t: [1.9, 1.7, 1.2] }, 'hd:elite': { f: 'helm', s: 0.4, t: [0.85, 0.88, 0.95] },
  'gl:light': { f: 'glove', s: 0.34, r: [-PI / 2, 0, 0], t: 0xa8906a }, 'gl:bite': { f: 'glove', s: 0.34, r: [-PI / 2, 0, 0], t: 0x6c808b }, 'gl:heavy': { f: 'glove', s: 0.34, r: [-PI / 2, 0, 0], t: 0x74755f }, 'gl:elite': { f: 'glove', s: 0.34, r: [-PI / 2, 0, 0], t: 0x54585d },
  'bt:light': { f: 'boot', s: 0.4, t: 0xa8906a }, 'bt:bite': { f: 'boot', s: 0.4, t: 0x6c808b }, 'bt:heavy': { f: 'boot', s: 0.4, t: 0x74755f }, 'bt:elite': { f: 'boot', s: 0.4, t: 0x54585d },
  'kn:light': { f: 'knee', s: 0.3, r: [-PI / 2, 0, 0], pair: 1, t: 0xa8906a }, 'kn:bite': { f: 'knee', s: 0.3, r: [-PI / 2, 0, 0], pair: 1, t: 0x6c808b }, 'kn:heavy': { f: 'knee', s: 0.32, r: [-PI / 2, 0, 0], pair: 1, t: 0x74755f }, 'kn:elite': { f: 'knee', s: 0.32, r: [-PI / 2, 0, 0], pair: 1, t: 0x54585d },
  'am:rifle': { f: 'pmag', s: 0.36, flat: 1, two: [0.03, 0.42] }, 'am:ak': { f: 'akmag', s: 0.4, flat: 1, two: [0.03, 0.42] }, 'am:smg': { f: 'smgmag', s: 0.38, flat: 1, two: [0.03, 0.34] }, 'am:pistol': { f: 'smgmag', s: 0.26, flat: 1, two: [0.02, 0.34] }, 'am:shot': { f: 'shell', s: 0.12, box: 1 },
};
const bx = new THREE.Box3(), v = new THREE.Vector3(), tint = {};
function fit(g, s) { bx.setFromObject(g).getSize(v); g.scale.multiplyScalar(s / Math.max(v.x, v.y, v.z)); g.updateMatrixWorld(true); bx.setFromObject(g).getCenter(v); g.position.x -= v.x; g.position.z -= v.z; g.position.y -= bx.min.y; g.updateMatrixWorld(true); }
function shade(o, c, k) { o.traverse((m) => { if (!m.isMesh) return; m.castShadow = m.receiveShadow = true; if (c == null) return; const id = m.material.uuid + k; if (!tint[id]) { tint[id] = m.material.clone(); const q = new THREE.Color(); Array.isArray(c) ? q.setRGB(...c) : q.set(c); tint[id].color.multiply(q); } m.material = tint[id]; }); }
const spec = (k) => V[k] || V[k.split(':').slice(0, 2).join(':')] || V[k.split(':')[0]];
export function itemMesh(k) {
  if (OUT[k]) return OUT[k].clone(true); const S = spec(k); if (!S || !SRC[S.f]) return null; const one = new THREE.Group(), src = SRC[S.f].clone(true), a = k.split(':'), am = a[0] === 'am' ? a[2] : '';
  shade(src, S.f === 'shell' ? { slug: 0xc8ccd0, inc: 0xffa050 }[am] ?? null : S.t ?? null, k);
  const T = new THREE.Group(); T.add(src); if (S.flat) { bx.setFromObject(src).getSize(v); const L = [v.x, v.y, v.z], i = L.indexOf(Math.min(...L)); if (i === 0) T.rotation.z = PI / 2; else if (i === 2) T.rotation.x = -PI / 2; } else if (S.r) T.rotation.set(...S.r); one.add(T); fit(one, S.s); // flat: 가장 얇은 쪽이 위로 오게 눕힌다
  if (S.flat && am) { // 탄종 색 띠: 그 자리의 실제 굵기를 재서 감는다
    const W = new THREE.Group(); W.add(one); W.updateMatrixWorld(true); bx.setFromObject(W).getSize(v); const lx = v.x > v.z, lo = [9, 9], hi = [-9, -9], q = new THREE.Vector3(); W.traverse((m) => { if (!m.isMesh) return; const P = m.geometry.attributes.position; for (let i = 0; i < P.count; i++) { q.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld); if (Math.abs(lx ? q.x : q.z) > 0.06) continue; const s = lx ? q.z : q.x; lo[0] = Math.min(lo[0], s); hi[0] = Math.max(hi[0], s); lo[1] = Math.min(lo[1], q.y); hi[1] = Math.max(hi[1], q.y); } });
    if (S.f === 'smgmag') { lo[0] = -(hi[0] = (lx ? v.z : v.x) * 0.4); lo[1] = v.y * 0.06; hi[1] = v.y * 0.92; } if (hi[0] > lo[0]) { const w = (hi[0] - lo[0]) * 1.04, h = (hi[1] - lo[1]) * 1.06, b = new THREE.Mesh(new THREE.BoxGeometry(lx ? 0.026 : w, h, lx ? w : 0.026), new THREE.MeshStandardMaterial({ color: new THREE.Color(AMMO[am].c).multiplyScalar(0.62), roughness: 0.85 })); b.position.set(lx ? 0 : (lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, lx ? (lo[0] + hi[0]) / 2 : 0); W.add(b); } return done(k, W, S);
  }
  if (S.box) { // 산탄: 뚜껑 열린 종이 상자에 세워 담고 몇 발은 밖에
    const W = new THREE.Group(), pap = new THREE.MeshStandardMaterial({ color: new THREE.Color(AMMO[am].c).multiplyScalar(0.5), roughness: 0.92 }), wall = (w, h, d, x, y, z, rx = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), pap); m.position.set(x, y, z); m.rotation.x = rx; m.castShadow = m.receiveShadow = true; W.add(m); };
    wall(0.27, 0.004, 0.2, 0, 0.002, 0); wall(0.27, 0.085, 0.004, 0, 0.043, 0.1); wall(0.27, 0.085, 0.004, 0, 0.043, -0.1); wall(0.004, 0.085, 0.2, 0.135, 0.043, 0); wall(0.004, 0.085, 0.2, -0.135, 0.043, 0); wall(0.27, 0.11, 0.004, 0, 0.115, -0.135, -0.75);
    bx.setFromObject(one).getSize(v); const ax = v.x > v.y && v.x > v.z ? 0 : v.z > v.y ? 2 : 1, up = new THREE.Group(); up.add(one); if (ax === 0) one.rotation.z = PI / 2; else if (ax === 2) one.rotation.x = -PI / 2; const h = new THREE.Group(); h.add(up); fit(h, 0.115);
    for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) { const o = h.clone(true); o.position.x += -0.105 + i * 0.0525; o.position.z += -0.075 + j * 0.05; W.add(o); }
    for (const [x, z, a2] of [[0.19, 0.06, 0.5], [0.2, -0.04, -0.8]]) { const o = new THREE.Group(); o.add(h.clone(true)); o.rotation.set(PI / 2, 0, a2); o.position.set(x, 0.022, z); W.add(o); } return done(k, W, S);
  }
  return done(k, one, S);
}
function done(k, one, S) {
  const g = new THREE.Group(); g.add(one);
  if (S.two) { const o = one.clone(true), q = new THREE.Group(); bx.setFromObject(one).getSize(v); q.add(o); q.position.set(0.02, v.y * 0.98, 0.02); q.rotation.y = S.two[1]; g.add(q); }
  if (S.pair) { bx.setFromObject(one).getSize(v); const q = new THREE.Group(), w = v.x * 0.54; q.add(one.clone(true)); one.position.x -= w; q.position.x = w; q.scale.x = -1; g.add(q); }
  const p = pack(g); p.traverse((m) => { if (m.isMesh) { m.castShadow = S.s >= 0.44; m.receiveShadow = true; } }); OUT[k] = p; return p.clone(true);
}
// 재질이 같은 조각을 한 덩어리로 합쳐 그리는 횟수를 줄인다
function pack(g) {
  g.updateMatrixWorld(true); const by = new Map(), out = new THREE.Group(); g.traverse((m) => { if (!m.isMesh) return; if (!by.has(m.material)) by.set(m.material, []); by.get(m.material).push(m); });
  for (const [mt, L] of by) { const keys = ['position', 'normal', 'uv'].filter((k) => L.every((m) => m.geometry.attributes[k])), G = L.map((m) => { const s = m.geometry, q = new THREE.BufferGeometry(); for (const k of keys) { const A = s.attributes[k], z = A.itemSize, f = new Float32Array(A.count * z); for (let i = 0; i < A.count; i++) for (let j = 0; j < z; j++) f[i * z + j] = A.getComponent(i, j); q.setAttribute(k, new THREE.BufferAttribute(f, z)); } const n = s.attributes.position.count, I = s.index ? Array.from(s.index.array) : Array.from({ length: n }, (_, i) => i); if (m.matrixWorld.determinant() < 0) for (let i = 0; i < I.length; i += 3) { const t = I[i]; I[i] = I[i + 1]; I[i + 1] = t; } q.setIndex(I); q.applyMatrix4(m.matrixWorld); return q; }); const j = mergeGeometries(G); if (!j) return g; out.add(new THREE.Mesh(j, mt)); }
  return out;
}
import { share } from './mem_free.js'; share(() => [SRC, OUT, tint]); /* 한 번 만들어 계속 쓰는 것(판이 끝나도 풀지 않는다) */
