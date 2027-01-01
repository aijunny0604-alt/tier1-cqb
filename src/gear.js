// 전투 장비: 몸 표면에 광선을 쏴 실제 두께에 맞춰 붙인다. 이름+역할별로 형상을 한 번만 만들고 뼈대에 부착
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { fabric } from './fabric.js';
import { makeGun } from './assets.js';
import { addHelpers } from './rig.js';
import { wear, fitSteps, FITS } from './outfit.js';
import { runNow } from './entry.js';
import { dress, lookOf } from './looks.js';
import { piece, LOOKS } from './worn.js';
import { plateMat } from './opmat.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), PI = Math.PI, C = (h) => new THREE.Color(h);
let MAT = null; const mats = () => MAT || (MAT = {
  cloth: fabric(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.93, metalness: 0, side: THREE.DoubleSide, envMapIntensity: 0.25 }), { weave: 3 }),
  camo: fabric(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.93, metalness: 0, envMapIntensity: 0.22 }), { camo: 'multi', k: 0.28 }),
  hard: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0.02, envMapIntensity: 0.38 }),
  metal: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.34, metalness: 0.85, envMapIntensity: 0.9 }),
});
const rb = (w, h, d, r = 0.008) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), cy = (r1, r2, h, n = 14) => new THREE.CylinderGeometry(r1, r2, h, n);
// 속이 찬 천 주머니: 모서리를 둥글리고 가운데를 부풀린 뒤 잔주름을 준다
const soft = (w, h, d, r = 0.014, puff = 0.16) => { const g = new THREE.BoxGeometry(w, h, d, 9, 9, 4), p = g.attributes.position; r = Math.min(r, w * 0.45, h * 0.45, d * 0.45); const a = V(0, 0, 0), b = V(0, 0, 0);
  for (let i = 0; i < p.count; i++) { a.fromBufferAttribute(p, i); b.set(Math.max(-w / 2 + r, Math.min(w / 2 - r, a.x)), Math.max(-h / 2 + r, Math.min(h / 2 - r, a.y)), Math.max(-d / 2 + r, Math.min(d / 2 - r, a.z))); const e = a.clone().sub(b); if (e.lengthSq() > 1e-12) a.copy(b).addScaledVector(e.normalize(), r);
    const u = a.x / w * 2, v = a.y / h * 2, t = a.z / d + 0.5; a.z += d * puff * (1 - u * u) * (1 - v * v * 0.8) * t; a.x *= 1 - 0.05 * v * v; a.z += Math.sin(a.x * 90 + a.y * 47) * Math.sin(a.y * 71 - a.x * 22) * 0.0016 * t; p.setXYZ(i, a.x, a.y, a.z); }
  g.deleteAttribute('uv'); g.deleteAttribute('normal'); const m = mergeVertices(g, 1e-5); m.computeVertexNormals(); return m; };
const pad = (w, h, d) => { const g = new THREE.SphereGeometry(1, 26, 12, 0, 2 * PI, 0, PI * 0.5), p = g.attributes.position; g.rotateX(PI / 2); for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), k = 1 / Math.max(0.001, Math.pow(Math.pow(Math.abs(x), 3.2) + Math.pow(Math.abs(y), 3.2), 1 / 3.2) / Math.max(0.001, Math.hypot(x, y))); p.setXYZ(i, x * k * w / 2, y * k * h / 2 , Math.pow(p.getZ(i), 0.6) * d - (x * x) * 0.016); } g.computeVertexNormals(); return g; };
const M = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(1, 1, 1));

const bodyCache = {}, cache = {}, texCache = {};
import { weld } from './lod.js';
const PK = ['unit', 'med', 'b1', 'b2', 'b3', 'b4', 'b5', 'b6', 'b7', 'b8', 'shield', 'bolt', 'wing', 'num']; let PMAT = null; // 천 패치: 한 장의 아틀라스(3x2칸)
function patchMat() {
  if (PMAT) return PMAT; const c = document.createElement('canvas'); c.width = 768; c.height = 1280; const x = c.getContext('2d');
  PK.forEach((kind, i) => { const W = 256, H = 256; x.save(); x.translate((i % 3) * 256, (i / 3 | 0) * 256); x.beginPath(); x.rect(0, 0, W, H); x.clip();
    const seam = (col, k) => { x.strokeStyle = col; x.lineWidth = 7; x.setLineDash([6, 3]); x.save(); x.scale(1, k); x.strokeRect(9, 9 / k, W - 18, H / k - 18 / k); x.restore(); x.setLineDash([]); };
    if (kind === 'unit') { x.fillStyle = '#2b2e25'; x.fillRect(0, 0, W, H); seam('#6d6a50', 1); x.fillStyle = '#b3a57c'; for (const y of [58, 98]) { x.beginPath(); x.moveTo(48, y + 48); x.lineTo(128, y); x.lineTo(208, y + 48); x.lineTo(208, y + 72); x.lineTo(128, y + 24); x.lineTo(48, y + 72); x.fill(); } x.fillRect(120, 32, 16, 26); x.font = '700 36px sans-serif'; x.textAlign = 'center'; x.fillText('ALPHA', 128, 224); }
    else if (/shield|bolt|wing|num/.test(kind)) { x.fillStyle = kind === 'bolt' ? '#1f2224' : kind === 'wing' ? '#3a3328' : '#2b2e25'; x.fillRect(0, 0, W, H); seam('#6d6a50', 1); x.fillStyle = x.strokeStyle = kind === 'bolt' ? '#a8a28c' : '#b3a57c'; x.lineWidth = 11; x.textAlign = 'center';
      if (kind === 'shield') { x.beginPath(); x.moveTo(128, 34); x.lineTo(204, 60); x.quadraticCurveTo(204, 170, 128, 222); x.quadraticCurveTo(52, 170, 52, 60); x.closePath(); x.stroke(); x.fillRect(120, 66, 16, 118); x.beginPath(); x.moveTo(128, 200); x.lineTo(108, 172); x.lineTo(148, 172); x.fill(); x.fillRect(100, 92, 56, 12); }
      else if (kind === 'bolt') { x.beginPath(); x.moveTo(150, 28); x.lineTo(70, 142); x.lineTo(120, 142); x.lineTo(100, 228); x.lineTo(188, 104); x.lineTo(136, 104); x.closePath(); x.fill(); }
      else if (kind === 'wing') { for (const s of [-1, 1]) for (let j = 0; j < 4; j++) { x.beginPath(); x.moveTo(128 + s * 14, 96 + j * 20); x.quadraticCurveTo(128 + s * 70, 70 + j * 24, 128 + s * (104 - j * 16), 74 + j * 30); x.quadraticCurveTo(128 + s * 60, 104 + j * 22, 128 + s * 14, 112 + j * 20); x.fill(); } x.fillRect(120, 58, 16, 140); }
      else { x.font = '800 150px sans-serif'; x.textBaseline = 'middle'; x.fillText('01', 128, 136); } }
    else { const T = kind === 'med' ? ['MED', '#d9d6c6', '#3d4a35'] : ['A-' + kind[1], '#b3a57c', '#2b2e25']; x.fillStyle = T[2]; x.fillRect(0, 0, W, H); seam('#77735a', 1); x.fillStyle = T[1]; x.scale(1, 2); x.font = '800 76px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(T[0], W / 2, H / 4 + 4); }
    x.restore(); });
  x.globalAlpha = 0.14; for (let i = 0; i < 1280; i += 3) { x.fillStyle = i % 2 ? '#000' : '#fff'; x.fillRect(0, i, 768, 1); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return (PMAT = new THREE.MeshStandardMaterial({ map: t, roughness: 0.95, metalness: 0, envMapIntensity: 0.2 }));
}
const BN = ['hips', 'spine', 'chest', 'head', 'uaL', 'uaR', 'faL', 'faR', 'haL', 'haR', 'thL', 'thR', 'caL', 'caR', 'ftL', 'ftR', 'knL', 'knR', 'elL', 'elR', 'swB', 'swF', 'swH'], HANG = { chest: 'swB', spine: 'swF', hips: 'swH' }; // 매단 주머니는 흔들리는 보조뼈에 붙인다
const HELP = { knL: 'caL', knR: 'caR', elL: 'faL', elR: 'faR', swB: 'chest', swF: 'spine', swH: 'hips' }; // 관절 보조뼈: 무릎·팔꿈치가 굽을 때 절반만 회전
// 몸 표면을 12cm 구역으로 나눈다: 광선이 스치는 구역의 면만 검사하므로 장비를 훨씬 빨리 맞춘다
function chunks(m) {
  const g = m.geometry, P = g.attributes.position, I = g.index, by = new Map(), n = Math.min(g.drawRange.count, I ? I.count : P.count), ix = (i) => (I ? I.getX(i) : i), S = 1 / 0.12, a = V(0, 0, 0), b = V(0, 0, 0), c = V(0, 0, 0);
  for (let i = 0; i < n; i += 3) { a.fromBufferAttribute(P, ix(i)); const k = `${Math.floor(a.x * S)},${Math.floor(a.y * S)},${Math.floor(a.z * S)}`; if (!by.has(k)) by.set(k, { i: [], b: new THREE.Box3() }); const q = by.get(k); q.i.push(ix(i), ix(i + 1), ix(i + 2)); q.b.expandByPoint(a).expandByPoint(b.fromBufferAttribute(P, ix(i + 1))).expandByPoint(c.fromBufferAttribute(P, ix(i + 2))); }
  return [...by.values()].map((q) => { const h = new THREE.BufferGeometry(); for (const k of ['position', 'skinIndex', 'skinWeight']) h.setAttribute(k, g.attributes[k]); h.setIndex(q.i); h.boundingBox = q.b; h.boundingSphere = q.b.getBoundingSphere(new THREE.Sphere()); const o = new THREE.Mesh(h, m.material); o.userData.arm = m.userData.arm; return o; });
}
class Kit {
  constructor(name, rig, heavy = false) {
    this.rig = rig; this.parts = {}; this.pat = [];
    const op = name === 'operator_t2', bk = name + (heavy ? 'Y' : ''); if (!bodyCache[bk]) { const g = []; rig.root.updateMatrixWorld(true); rig.root.traverse((o) => { const mn = op && o.isMesh && (o.userData.lk0 || o.material).name || ''; if (o.isSkinnedMesh && !o.userData.cl && (!op || SKIN0.test(mn) || heavy && mn === 'gear__heavy')) { const m = new THREE.Mesh(o.geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); m.updateMatrixWorld(); m.userData.arm = o.skeleton.bones.map((b) => { for (let q = b; q; q = q.parent) if (q === rig.B.uaL || q === rig.B.uaR) return true; return false; }); const l = chunks(m); for (const c of l) c.userData.nm = mn; g.push(...l); } }); bodyCache[bk] = g; }
    this.body = bodyCache[bk].concat(this.extra(rig)); this.rc = new THREE.Raycaster();
  }
  extra(rig) { const r = []; rig.root.traverse((o) => { if (o.userData.cl) { const m = new THREE.Mesh(o.geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); m.userData.arm = o.skeleton.bones.map(() => false); r.push(m); } }); return r; } // 겉옷 위에 장비를 멘다
  hit(o, d) { /* skip = 걷은 소매일 때 빼는 긴소매 */ this.rc.set(o, d.clone().normalize()); const h = this.rc.intersectObjects(this.body, false).find((i) => { if (this.skip && i.object.userData.nm === this.skip) return false; if (this.only ? i.object.userData.nm !== this.only : i.object.userData.nm === 'mask_op') return false; const g = i.object.geometry.attributes, w = g.skinWeight, s = g.skinIndex, v = i.face.a; let b = 0; for (let k = 1; k < 4; k++) if (w.getComponent(v, k) > w.getComponent(v, b)) b = k; return !!i.object.userData.arm[s.getComponent(v, b)] === !!this.arm; }); return h ? { p: h.point, n: h.face.normal.clone().multiplyScalar(h.face.normal.dot(d) > 0 ? -1 : 1) } : null; }
  at(o, d, { up = V(0, 1, 0), mix = 0.5, off = 0 } = {}) { // 표면 좌표계: z=바깥, y=위
    const h = this.hit(o, d) || { p: o.clone().addScaledVector(d, 0.8), n: d.clone().negate() }, z = d.clone().normalize().negate().lerp(h.n, mix).normalize(), x = up.clone().cross(z).normalize(), y = z.clone().cross(x);
    return new THREE.Matrix4().makeBasis(x, y, z).setPosition(h.p.clone().addScaledVector(z, off));
  }
  add(bone, base, kind, geo, col, local) {
    let g = geo.index ? geo.toNonIndexed() : geo; for (const k in g.attributes) if (!['position', 'normal'].includes(k) && !(kind === 'op' && /^a[UW]$/.test(k))) g.deleteAttribute(k);
    if (local) g.applyMatrix4(local); const pz = g.attributes.position, n = pz.count, a = new Float32Array(n * 3), c = C(col), cl = kind === 'cloth' || kind === 'camo';
    for (let i = 0; i < n; i++) { const k = base && cl ? 0.5 + 0.5 * Math.min(1, Math.max(0, pz.getZ(i) / 0.03)) : 1; a.set([c.r * k, c.g * k, c.b * k], i * 3); } // 몸에 닿는 쪽은 그늘
    g.applyMatrix4(this.inv(bone).multiply(base || new THREE.Matrix4())); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); (this.parts[bone + '|' + kind] = this.parts[bone + '|' + kind] || []).push(g);
  }
  inv(bone) { bone = HELP[bone] || bone; return new THREE.Matrix4().compose(this.rig.P0[bone], this.rig.R.q[bone], V(1, 1, 1)).invert(); }
  patch(bone, base, w, h, kind, z = 0.004) { this.pat.push([bone, new THREE.PlaneGeometry(w, h).applyMatrix4(this.inv(bone).multiply(base).multiply(M(0, 0, z))), kind]); }
  band(bone, c, axis, h, col, { r = 0.17, off = 0.004, n = 26 } = {}) { // 팔·다리를 실제 둘레대로 감는 끈
    const ax = axis.clone().normalize(), u = Math.abs(ax.y) > 0.8 ? V(1, 0, 0) : V(0, 1, 0); u.addScaledVector(ax, -u.dot(ax)).normalize(); const w = ax.clone().cross(u), rad = [];
    for (let i = 0; i < n; i++) { const a = (i / n) * 2 * PI, d = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(w, Math.sin(a)), H = this.hit(c.clone().addScaledVector(d, r), d.clone().negate()); rad.push(H ? H.p.distanceTo(c) : 0.06); }
    const s = [...rad].sort((a, b) => a - b), md = s[n >> 1]; for (let i = 0; i < n; i++) rad[i] = Math.min(rad[i], md * 1.35); const R = rad.map((x, i) => Math.max(x, (rad[(i + 1) % n] + rad[(i + n - 1) % n]) / 2) + off), pos = [];
    const P = (i, y, o) => { const a = ((i % n) / n) * 2 * PI; return c.clone().addScaledVector(u, Math.cos(a) * (R[i % n] + o)).addScaledVector(w, Math.sin(a) * (R[i % n] + o)).addScaledVector(ax, y); }, q = (a, b, c2, d) => pos.push(...a, ...b, ...c2, ...a, ...c2, ...d);
    for (let i = 0; i < n; i++) { const A = P(i, -h / 2, 0), B = P(i + 1, -h / 2, 0), D = P(i, h / 2, 0), E = P(i + 1, h / 2, 0), a0 = P(i, -h / 2, -0.012), b0 = P(i + 1, -h / 2, -0.012), d0 = P(i, h / 2, -0.012), e0 = P(i + 1, h / 2, -0.012); q(A, B, E, D); q(a0, b0, B, A); q(D, E, e0, d0); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos.flatMap((p) => (p.isVector3 ? [p.x, p.y, p.z] : p)), 3)); g.computeVertexNormals(); this.add(bone, null, 'cloth', g, col);
  }
  pouch(bone, b, w, h, d, col, { flap = 0.4, web = 0, tab = true, kind = 'cloth' } = {}) { // 본체 + 덮개 + 버클 + 몰리 웨빙
    bone = HANG[bone] || bone;    const cc = kind === 'camo' ? 0xffffff : col; this.add(bone, b, kind, soft(w, h, d), cc, M(0, 0, d / 2)); const f = h * flap, dk = C(col).multiplyScalar(0.8).getHex(), lt = C(col).multiplyScalar(1.12).getHex();
    if (flap) this.add(bone, b, kind, soft(w * 1.04, f, d * 1.1, 0.012, 0.18), kind === 'camo' ? 0xf0f0f0 : lt, M(0, h / 2 - f / 2 + 0.004, d / 2 + 0.002)); if (tab) { this.add(bone, b, 'cloth', rb(w * 0.3, f * 1.15, 0.004, 0.002), dk, M(0, h / 2 - f * 0.62, d * 1.23)); this.add(bone, b, 'hard', rb(Math.min(0.03, w * 0.24), 0.014, 0.008, 0.003), 0x17181a, M(0, h / 2 - f * 1.05, d * 1.2)); }
    for (let i = 0; i < web; i++) this.add(bone, b, 'cloth', rb(w * 0.96, 0.018, 0.004, 0.002), dk, M(0, -h / 2 + 0.028 + i * 0.034, d * 1.17));
  }
  mags(bone, b, col, n, pitch = 0.076) { bone = HANG[bone] || bone; for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * pitch; this.add(bone, b, 'cloth', rb(0.07, 0.115, 0.034, 0.008), col, M(x, -0.015, 0.018)); this.add(bone, b, 'hard', rb(0.058, 0.09, 0.023, 0.005), 0x1c1d1f, M(x, 0.055, 0.018, 0, 0, 0)); this.add(bone, b, 'hard', rb(0.062, 0.012, 0.027, 0.004), 0x111214, M(x, 0.1, 0.018)); this.add(bone, b, 'cloth', rb(0.018, 0.075, 0.003, 0.0015), C(col).multiplyScalar(0.72).getHex(), M(x, 0.03, 0.037)); } }
  bang(bone, b, x = 0) { // 섬광탄
    bone = HANG[bone] || bone;    this.add(bone, b, 'cloth', rb(0.05, 0.06, 0.05, 0.01), 0x2f3427, M(x, -0.035, 0.028)); this.add(bone, b, 'metal', cy(0.019, 0.019, 0.105, 18), 0x3c4146, M(x, 0.02, 0.03)); for (const y of [0.068, -0.02]) this.add(bone, b, 'metal', cy(0.0225, 0.0225, 0.014, 6), 0x2a2d30, M(x, y, 0.03));
    for (let r = 0; r < 2; r++) for (let i = 0; i < 6; i++) { const a = (i / 6) * 2 * PI; this.add(bone, b, 'hard', cy(0.0042, 0.0042, 0.003, 8), 0x050505, M(x, 0.028 + r * 0.02, 0.03).multiply(M(0, 0, 0, 0, a, 0)).multiply(M(0, 0, 0.0188, PI / 2, 0, 0))); }
    this.add(bone, b, 'metal', cy(0.009, 0.011, 0.02, 10), 0x8c8f92, M(x, 0.084, 0.03)); this.add(bone, b, 'metal', rb(0.01, 0.075, 0.003, 0.001), 0x7c8084, M(x, 0.055, 0.056, 0.08, 0, 0)); this.add(bone, b, 'metal', new THREE.TorusGeometry(0.011, 0.0012, 6, 16), 0xb9bcc0, M(x - 0.02, 0.085, 0.03, 0, PI / 2, 0));
  }
  radio(bone, b, col, len = 0.3) {
    bone = HANG[bone] || bone;    this.add(bone, b, 'cloth', rb(0.068, 0.12, 0.042, 0.01), col, M(0, -0.012, 0.022)); this.add(bone, b, 'hard', rb(0.058, 0.13, 0.034, 0.005), 0x1d1f20, M(0, 0.018, 0.022)); for (const [x, r] of [[-0.016, 0.007], [0.002, 0.006]]) this.add(bone, b, 'hard', cy(r, r, 0.014, 12), 0x0f1011, M(x, 0.09, 0.022));
    this.add(bone, b, 'hard', cy(0.006, 0.007, 0.03, 10), 0x121314, M(0.02, 0.097, 0.022)); this.add(bone, b, 'hard', cy(0.0018, 0.0032, len, 8), 0x17181a, M(0.02, 0.11 + len / 2, 0.022, -0.06, 0, -0.05)); this.add(bone, b, 'cloth', rb(0.07, 0.014, 0.046, 0.003), 0x2b2d28, M(0, 0.03, 0.022));
  }
  tube(bone, pts, r, col, kind = 'hard') { this.add(bone, null, kind, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, r, 6), col); }
  plates(bone, base, list) { for (const g of list) this.add(bone, base, 'op', g, g.userData.col); }
  knee(k, col, s = 1, hc = 0x1c1d1e, dk = 0x0e0f10) { const p = this.rig.P0['ca' + k].clone(), b = this.at(V(p.x, p.y, 0.6), V(0, 0, -1), { mix: 0.15 }), bn = 'kn' + k, ax = p.clone().sub(this.rig.P0['ft' + k]);
    this.add(bn, b, 'cloth', pad(0.128 * s, 0.17 * s, 0.02), col, M(0, 0, -0.006)); this.add(bn, b, 'hard', pad(0.098 * s, 0.128 * s, 0.022), hc, M(0, 0.004, 0.006)); this.add(bn, b, 'hard', pad(0.066 * s, 0.05 * s, 0.012), hc === 0x1c1d1e ? 0x27292b : dk, M(0, 0.022, 0.02));
    for (const y of [-0.018, -0.032, -0.046]) this.add(bn, b, 'hard', rb(0.056 * s, 0.006, 0.008, 0.003), dk, M(0, y, 0.024)); if (s >= 0.96) for (const y of [0.052, -0.058]) this.band(bn, p.clone().addScaledVector(ax.clone().normalize(), y * s), ax, 0.022, 0x1d1f1a, { r: 0.15, off: 0.002 }); }
  elbow(k, col) { this.arm = true; const e = this.rig.P0['fa' + k].clone(), h = this.rig.P0['ha' + k], ax = e.clone().sub(h).normalize(), b = this.at(e.clone().add(V(0, 0, -0.4)), V(0, 0, 1), { up: ax, mix: 0.15 }), bn = 'el' + k;
    this.add(bn, b, 'cloth', pad(0.092, 0.122, 0.016), col, M(0, 0, -0.005)); this.add(bn, b, 'hard', pad(0.07, 0.092, 0.018), 0x1c1d1e, M(0, 0, 0.004)); this.band(bn, e.clone().addScaledVector(ax, -0.045), ax, 0.018, 0x1d1f1a, { r: 0.13, off: 0.002 }); this.arm = false; }
  build() { return runNow(this.steps()); }
  *steps() { // 뼈 번호를 정점에 심어 재질별로 한 덩어리 (뼈 로컬 좌표 그대로, 역바인드=단위행렬)
    const by = {}, tagB = (g, bone) => { const n = g.attributes.position.count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), b = BN.indexOf(bone); for (let i = 0; i < n; i++) { si[i * 4] = b; sw[i * 4] = 1; } g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4)); return g; };
    for (const k in this.parts) { const [bone, kind] = k.split('|'); for (const g of this.parts[k]) (by[kind] = by[kind] || []).push(tagB(g, bone)); } yield;
    const out = []; for (const k in by) { const g = mergeGeometries(by[k]); yield; const w = weld(g); if (k === 'op') w.userData.lo = 0.06; /* 촘촘한 판은 멀리서 더 줄인다 */ out.push({ mat: k === 'op' ? plateMat() : mats()[k], geo: w, sh: k !== 'metal' }); yield; }
    if (this.pat.length) out.push({ mat: patchMat(), sh: false, geo: mergeGeometries(this.pat.map(([bone, g, kind]) => { const u = g.attributes.uv, i = PK.indexOf(kind); for (let q = 0; q < u.count; q++) u.setXY(q, (i % 3 + 0.01 + u.getX(q) * 0.98) / 3, 1 - ((i / 3 | 0) + 0.01 + (1 - u.getY(q)) * 0.98) / 5); return tagB(g, bone); })) });
    return out; }
}
const F = V(0, 0, -1), BK = V(0, 0, 1);
function thug(K, v) { // 적: AK 탄창 체스트 리그 + 어깨끈 + (변형) 무릎 보호대·배낭
  const f = FITS[v], col = f.rig, P = K.rig.P0, y0 = (P.chest.y + P.hips.y) / 2 + 0.02, b = K.at(V(0, y0, 0.8), F, { mix: 0.1 });
  K.add('spine', b, 'cloth', rb(0.3, 0.17, 0.02, 0.008), col, M(0, 0, 0.004)); for (let i = 0; i < 3; i++) { const p = K.at(V((i - 1) * 0.095, y0 - 0.005, 0.8), F, { mix: 0.25 }); K.pouch('spine', p.multiply(M(0, 0, 0.012)), 0.088, 0.17, 0.042, col, { flap: 0.34 }); }
  for (const s of [-1, 1]) { K.pouch('spine', K.at(V(s * 0.155, y0, 0.8), F, { mix: 0.7 }), 0.06, 0.1, 0.035, col, { flap: 0.4 }); }
  if (f.pads) { for (const s of ['L', 'R']) { K.knee(s, 0x24282a, 0.95); K.elbow(s, 0x24282a); } }
  if (f.nade) { // 투척병: 어깨에서 허리로 두른 섬광탄 띠, 옆구리의 큰 자루, 등의 여분
    for (let i = 0; i < 5; i++) { const t = i / 4, x = 0.115 - 0.23 * t, y = P.chest.y + 0.13 - 0.24 * t, p = K.at(V(x, y, 0.8), F, { mix: 0.45, up: V(-0.55, 1, 0).normalize() }); K.bang(t < 0.6 ? 'chest' : 'spine', p.multiply(M(0, 0, 0.014))); }
    const sd = K.at(V(0.8, P.hips.y - 0.03, P.hips.z - 0.02), V(-1, 0, 0), { mix: 0.25, off: 0.012 }); K.pouch('hips', sd, 0.25, 0.27, 0.12, 0x6f6140, { flap: 0.42, web: 0 }); const bk = K.at(V(0, P.chest.y - 0.02, -0.8), BK, { mix: 0.2 }); K.pouch('chest', bk.clone().multiply(M(0, 0.0, 0.0)), 0.27, 0.22, 0.09, 0x5d5236, { flap: 0.3, web: 0 }); for (const x of [-0.09, -0.03, 0.03, 0.09]) K.bang('chest', bk.clone().multiply(M(x, 0.13, 0.05)));
  }
  if (f.hat) { // 부두 하역 반장의 낡은 안전모: 둥근 갓, 가운데 골, 짙은 붉은 띠
    let top = 0; for (const [x, z] of [[0, 0], [0, 0.05], [0, -0.05]]) { const h = K.hit(V(x, P.head.y + 0.9, P.head.z + z), V(0, -1, 0)); if (h) top = Math.max(top, h.p.y); } top = top || P.head.y + 0.2; const c = f.hat, y = top - 0.088, z = P.head.z + 0.014, dome = (r, h, t0 = 0, t1 = PI / 2) => { const g = new THREE.SphereGeometry(1, 34, 14, 0, 2 * PI, t0, t1 - t0); g.scale(r, h, r * 1.16); return g; };
    K.add('head', null, 'hard', dome(0.119, 0.115), c, M(0, y, z, -0.06)); const br = new THREE.TorusGeometry(0.121, 0.0075, 8, 40); br.rotateX(PI / 2); br.scale(1, 1, 1.16); K.add('head', null, 'hard', br, c, M(0, y + 0.002, z, -0.06));
    const vis = new THREE.CylinderGeometry(0.158, 0.162, 0.007, 30, 1, false, -0.95, 1.9); vis.scale(0.94, 1, 1.08); K.add('head', null, 'hard', vis, c, M(0, y + 0.002, z + 0.012, 0.1)); for (const [w, x, k] of [[0.03, 0, 0x7a1f1c], [0.012, 0.034, c], [0.012, -0.034, c]]) { const g = new THREE.TorusGeometry(0.119, 0.006, 6, 30, PI); g.scale(1, 0.985, w / 0.012); g.rotateY(PI / 2); g.scale(1, 1, 1.16); K.add('head', null, 'hard', g, k, M(x, y, z, -0.06)); }
    const bnd = new THREE.CylinderGeometry(0.1205, 0.1215, 0.02, 36, 1, true); bnd.scale(1, 1, 1.16); K.add('head', null, 'hard', bnd, 0x7a1f1c, M(0, y + 0.018, z, -0.06));
    K.band('uaL', P.uaL.clone().lerp(P.faL, 0.45), P.uaL.clone().sub(P.faL), 0.075, 0x8a2420, { r: 0.2, off: 0.012 });
  }
  if (f.armor) { K.knee('L', 0x2c2d28, 0.95); K.knee('R', 0x2c2d28, 0.95); } if (f.pack) K.pouch('chest', K.at(V(0, P.chest.y + 0.02, -0.8), BK, { mix: 0.2 }), 0.25, 0.3, 0.1, 0x3d3a2e, { flap: 0.3, web: 2 }); if (f.lead || v === 1) K.radio('spine', K.at(V(0.7, P.hips.y + 0.08, P.hips.z), V(-1, 0, 0), { mix: 0.3 }), col, 0.16);
}
const PACK = { '팀 리더': ['f_point', 'b_lead'], '포인트맨': ['f_point', 'b_point'], '브리처': ['f_breach', 'b_breach'], '메딕': ['f_medic', 'b_medic'], '지정사수': ['f_point', 'b_point'], '지원사수': ['f_support', 'b_support'], '드론병': ['f_medic', 'b_medic'] }; // [앞 주머니, 등 짐]
const SKIN0 = /^(uniform_op|uniform_long_op|skin_op|boots_op|glove_op|helm_op|hset_op|mask_op|gear__all)$/; // 장비를 붙일 때 재는 겉면(골라 쓰는 부위는 뺀다)
const HOL = [-0.2325, 0.934, -0.0515]; // 총집 속 권총: 방아쇠까지 총집에 들고 손잡이와 슬라이드 뒤가 나온다
function operator(K, idx, role, patch) { // 천 패치: 어깨 부대 마크 + 등 식별표
  const P = K.rig.P0; K.arm = true;
  if (!K.noP) for (const [k, s] of [['L', 1], ['R', -1]]) { const a = P['ua' + k], e = P['fa' + k], ax = a.clone().sub(e).normalize(), out = V(s, 0, 0).addScaledVector(ax, -ax.x * s).normalize(), b = K.at(a.clone().lerp(e, 0.3).addScaledVector(out, 0.35), out.clone().negate(), { up: ax, mix: 0.7 }); K.add('ua' + k, b, 'cloth', rb(0.066, 0.074, 0.005, 0.002), 0x23261e, M(0, 0, 0.002)); K.patch('ua' + k, b, 0.058, 0.066, patch, 0.0055); }
  K.arm = false; const b = K.at(V(0, P.head.y + 0.1, -0.8), BK, { mix: 0.8 }); if (K.helm) K.patch('head', b, 0.05, 0.025, 'b' + idx, 0.006);
  const m = new THREE.Matrix4().makeBasis(V(1, 0, 0), V(0, 0, 1), V(0, -1, 0)).setPosition(...HOL); K.gun = { bone: 'thR', m: K.inv('thR').multiply(m) }; // 허벅지 권총집: 총구 아래, 손잡이 뒤
}
// 방어구 한 점의 형상은 한 번만 만들고, 갖춰 입은 조합대로 합친다
const pieces = {}; function wornPart(rig, slot, id, roll = false) { const r = roll && slot === 'gl', k = rig.ch.name + slot + id + (r ? 'r' : ''); if (!pieces[k]) { const K = new Kit(rig.ch.name, rig); if (r) K.skip = 'uniform_long_op'; try { piece(K, slot, id, { V, M, rb, cy, pad, soft, PI }); } catch (e) { console.warn('방어구 형상 실패', k, e); } pieces[k] = K.parts; } return pieces[k]; }
export function warmWorn(rig, n = 99) { if (!rig || !rig.P0) return 0; if (!rig.help) addHelpers(rig); let c = 0; for (const s of ['hd', 'ar', 'gl', 'kn', 'bt']) for (const a of ['light', 'bite', 'heavy', 'elite']) if (c < n && !pieces[rig.ch.name + s + a]) { wornPart(rig, s, a); c++; } return c; }
// 적의 옷과 장비를 조금씩 나눠 미리 만든다. ch·rig 는 만들기에만 쓰고 버리는 몸이다
export function* thugSteps(ch, rig, L) {
  const mesh = { userData: { ch } }; if (!rig || !rig.P0) return; if (!rig.help) addHelpers(rig);
  for (const v of L) { const key = rig.ch.name + 'v' + v; if (cache[key]) continue; yield* fitSteps(ch, v); wear(mesh, v); yield; const K = new Kit(rig.ch.name, rig); yield; try { thug(K, v); } catch (e) { console.warn('장비 생성 실패', key, e); } yield; const list = yield* K.steps(); cache[key] = { list, gun: K.gun }; yield; }
}
export function attachGear(mesh, { role, idx = 1, armor, variant, look = null, night = false, eq = null }) { // look: 저장된 의상 (looks.js)
  const ud = mesh.userData, rig = ud.rig; if (!rig || !rig.P0) return; for (const m of ud.gear || []) m.parent && m.parent.remove(m); ud.gear = []; if (!rig.help) addHelpers(rig);
  let LK = null; if (!role) wear(mesh, variant); let key; const heavy = armor === 'heavy' || !!(eq && eq.ar && eq.ar.startsWith('heavy')), E = eq ? Object.keys(LOOKS).concat('kn').filter((s) => eq[s]).map((s) => [s, eq[s].split(':')[0]]) : []; key = rig.ch.name + (role ? 'op' + idx + (LK = lookOf({ look }, idx - 1)).patch : 'v' + variant) + E.join('|'); const HM = LK && (night || (eq && eq.hd) || LK.top === 'helm'); if (LK && eq && eq.gl && /roll/.test(LK.cut)) key += 'R'; if (HM) key += 'H'; if (role && heavy) key += 'Y'; if (LK) for (const [s, a] of E) Object.assign(LK, LOOKS[s] && LOOKS[s][a]);
  if (role) mesh.traverse((o) => { const t = o.isMesh && o.material && /__(\w+)$/.exec(o.material.name || ''); if (!t) return; const pk = PACK[role] || PACK['포인트맨']; o.visible = t[1] === 'all' || (t[1] === 'heavy' && heavy) || t[1] === pk[0] || (t[1] === pk[1] && LK.pack !== 'off'); o.castShadow = !/^f_/.test(t[1]); }); let c = cache[key];
  if (!c) { const K = new Kit(rig.ch.name, rig, !!role && heavy); K.helm = HM; K.noP = E.some(([s, a]) => s === 'ar' && /bite|elite/.test(a)); /* 어깨판 밑에 깔리는 마크는 뺀다 */ try { if (role) operator(K, idx, role, LK.patch === 'arrow' ? 'unit' : LK.patch); else thug(K, variant); for (const [s, a] of E) { const q = wornPart(rig, s, a, LK && /roll/.test(LK.cut)); for (const k in q) (K.parts[k] = K.parts[k] || []).push(...q[k].map((g) => g.clone())); } } catch (e) { console.warn('장비 생성 실패', key, e); } c = cache[key] = { list: K.build(), gun: K.gun }; }
  if (role) dress(mesh, LK, rig, night, eq && eq.hd ? eq.hd.split(':')[0] : false);
  const bones = BN.map((n) => rig.B[n] || rig.help[n] || rig.B.hips), sk = new THREE.Skeleton(bones, bones.map(() => new THREE.Matrix4()));
  for (const p of c.list) { const m = new THREE.SkinnedMesh(p.geo, p.mat); m.bind(sk, new THREE.Matrix4()); m.frustumCulled = false; m.castShadow = p.sh; m.receiveShadow = true; mesh.add(m); ud.gear.push(m); }
  if (c.gun) { const g = makeGun('g19'); if (g) { const h = new THREE.Group(); h.add(g); g.traverse((o) => { if (o.isMesh) o.castShadow = false; }); h.matrixAutoUpdate = false; h.matrix.copy(c.gun.m); rig.B[c.gun.bone].add(h); ud.gear.push(h); ud.holG = h; h.visible = !(ud.gun && ud.gun.userData.wid === 'g19'); const w = new THREE.Matrix4().compose(rig.P0[c.gun.bone], rig.R.q[c.gun.bone], V(1, 1, 1)).multiply(c.gun.m); rig.hol = { b: c.gun.bone, p: new THREE.Vector3().setFromMatrixPosition(w), q: new THREE.Quaternion().setFromRotationMatrix(w) }; } }
}
import { share } from './mem_free.js'; share(() => [bodyCache, cache, texCache, PMAT, pieces]); /* 한 번 만들어 계속 쓰는 것(판이 끝나도 풀지 않는다) */
