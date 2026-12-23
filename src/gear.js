// 전투 장비: 몸 표면에 광선을 쏴 실제 두께에 맞춰 붙인다. 이름+역할별로 형상을 한 번만 만들고 뼈대에 부착
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { fabric } from './fabric.js';
import { makeGun } from './assets.js';
import { addHelpers } from './rig.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), PI = Math.PI, C = (h) => new THREE.Color(h);
let MAT = null; const mats = () => MAT || (MAT = {
  cloth: fabric(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.93, metalness: 0, side: THREE.DoubleSide, envMapIntensity: 0.25 }), { weave: 3 }),
  camo: fabric(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.93, metalness: 0, envMapIntensity: 0.22 }), { camo: 'multi', k: 0.28 }),
  hard: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.52, metalness: 0.05, envMapIntensity: 0.6 }),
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
const PK = ['unit', 'med', 'b1', 'b2', 'b3', 'b4']; let PMAT = null; // 천 패치: 한 장의 아틀라스(3x2칸)
function patchMat() {
  if (PMAT) return PMAT; const c = document.createElement('canvas'); c.width = 768; c.height = 512; const x = c.getContext('2d');
  PK.forEach((kind, i) => { const W = 256, H = 256; x.save(); x.translate((i % 3) * 256, (i / 3 | 0) * 256); x.beginPath(); x.rect(0, 0, W, H); x.clip();
    const seam = (col, k) => { x.strokeStyle = col; x.lineWidth = 7; x.setLineDash([6, 3]); x.save(); x.scale(1, k); x.strokeRect(9, 9 / k, W - 18, H / k - 18 / k); x.restore(); x.setLineDash([]); };
    if (kind === 'unit') { x.fillStyle = '#2b2e25'; x.fillRect(0, 0, W, H); seam('#6d6a50', 1); x.fillStyle = '#b3a57c'; for (const y of [58, 98]) { x.beginPath(); x.moveTo(48, y + 48); x.lineTo(128, y); x.lineTo(208, y + 48); x.lineTo(208, y + 72); x.lineTo(128, y + 24); x.lineTo(48, y + 72); x.fill(); } x.fillRect(120, 32, 16, 26); x.font = '700 36px sans-serif'; x.textAlign = 'center'; x.fillText('ALPHA', 128, 224); }
    else { const T = kind === 'med' ? ['MED', '#d9d6c6', '#3d4a35'] : ['A-' + kind[1], '#b3a57c', '#2b2e25']; x.fillStyle = T[2]; x.fillRect(0, 0, W, H); seam('#77735a', 1); x.fillStyle = T[1]; x.scale(1, 2); x.font = '800 76px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(T[0], W / 2, H / 4 + 4); }
    x.restore(); });
  x.globalAlpha = 0.14; for (let i = 0; i < 512; i += 3) { x.fillStyle = i % 2 ? '#000' : '#fff'; x.fillRect(0, i, 768, 1); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return (PMAT = new THREE.MeshStandardMaterial({ map: t, roughness: 0.95, metalness: 0, envMapIntensity: 0.2 }));
}
const BN = ['hips', 'spine', 'chest', 'head', 'uaL', 'uaR', 'faL', 'faR', 'haL', 'haR', 'thL', 'thR', 'caL', 'caR', 'ftL', 'ftR', 'knL', 'knR', 'elL', 'elR'];
const HELP = { knL: 'caL', knR: 'caR', elL: 'faL', elR: 'faR' }; // 관절 보조뼈: 무릎·팔꿈치가 굽을 때 절반만 회전
class Kit {
  constructor(name, rig) {
    this.rig = rig; this.parts = {}; this.pat = [];
    if (!bodyCache[name]) { const g = []; rig.root.updateMatrixWorld(true); rig.root.traverse((o) => { if (o.isSkinnedMesh) { const m = new THREE.Mesh(o.geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); m.updateMatrixWorld(); m.userData.arm = o.skeleton.bones.map((b) => { for (let q = b; q; q = q.parent) if (q === rig.B.uaL || q === rig.B.uaR) return true; return false; }); g.push(m); } }); bodyCache[name] = g; }
    this.body = bodyCache[name]; this.rc = new THREE.Raycaster();
  }
  hit(o, d) { this.rc.set(o, d.clone().normalize()); const h = this.rc.intersectObjects(this.body, false).find((i) => { const g = i.object.geometry.attributes, w = g.skinWeight, s = g.skinIndex, v = i.face.a; let b = 0; for (let k = 1; k < 4; k++) if (w.getComponent(v, k) > w.getComponent(v, b)) b = k; return !!i.object.userData.arm[s.getComponent(v, b)] === !!this.arm; }); return h ? { p: h.point, n: h.face.normal.clone().multiplyScalar(h.face.normal.dot(d) > 0 ? -1 : 1) } : null; }
  at(o, d, { up = V(0, 1, 0), mix = 0.5, off = 0 } = {}) { // 표면 좌표계: z=바깥, y=위
    const h = this.hit(o, d) || { p: o.clone().addScaledVector(d, 0.8), n: d.clone().negate() }, z = d.clone().normalize().negate().lerp(h.n, mix).normalize(), x = up.clone().cross(z).normalize(), y = z.clone().cross(x);
    return new THREE.Matrix4().makeBasis(x, y, z).setPosition(h.p.clone().addScaledVector(z, off));
  }
  add(bone, base, kind, geo, col, local) {
    let g = geo.index ? geo.toNonIndexed() : geo; for (const k in g.attributes) if (!['position', 'normal'].includes(k)) g.deleteAttribute(k);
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
    const cc = kind === 'camo' ? 0xffffff : col; this.add(bone, b, kind, soft(w, h, d), cc, M(0, 0, d / 2)); const f = h * flap, dk = C(col).multiplyScalar(0.8).getHex(), lt = C(col).multiplyScalar(1.12).getHex();
    if (flap) this.add(bone, b, kind, soft(w * 1.04, f, d * 1.1, 0.012, 0.18), kind === 'camo' ? 0xf0f0f0 : lt, M(0, h / 2 - f / 2 + 0.004, d / 2 + 0.002)); if (tab) { this.add(bone, b, 'cloth', rb(w * 0.3, f * 1.15, 0.004, 0.002), dk, M(0, h / 2 - f * 0.62, d * 1.23)); this.add(bone, b, 'hard', rb(Math.min(0.03, w * 0.24), 0.014, 0.008, 0.003), 0x17181a, M(0, h / 2 - f * 1.05, d * 1.2)); }
    for (let i = 0; i < web; i++) this.add(bone, b, 'cloth', rb(w * 0.96, 0.018, 0.004, 0.002), dk, M(0, -h / 2 + 0.028 + i * 0.034, d * 1.17));
  }
  mags(bone, b, col, n, pitch = 0.076) { for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * pitch; this.add(bone, b, 'cloth', rb(0.07, 0.115, 0.034, 0.008), col, M(x, -0.015, 0.018)); this.add(bone, b, 'hard', rb(0.058, 0.09, 0.023, 0.005), 0x1c1d1f, M(x, 0.055, 0.018, 0, 0, 0)); this.add(bone, b, 'hard', rb(0.062, 0.012, 0.027, 0.004), 0x111214, M(x, 0.1, 0.018)); this.add(bone, b, 'cloth', rb(0.018, 0.075, 0.003, 0.0015), C(col).multiplyScalar(0.72).getHex(), M(x, 0.03, 0.037)); } }
  bang(bone, b, x = 0) { // 섬광탄
    this.add(bone, b, 'cloth', rb(0.05, 0.06, 0.05, 0.01), 0x2f3427, M(x, -0.035, 0.028)); this.add(bone, b, 'metal', cy(0.019, 0.019, 0.105, 18), 0x3c4146, M(x, 0.02, 0.03)); for (const y of [0.068, -0.02]) this.add(bone, b, 'metal', cy(0.0225, 0.0225, 0.014, 6), 0x2a2d30, M(x, y, 0.03));
    for (let r = 0; r < 2; r++) for (let i = 0; i < 6; i++) { const a = (i / 6) * 2 * PI; this.add(bone, b, 'hard', cy(0.0042, 0.0042, 0.003, 8), 0x050505, M(x, 0.028 + r * 0.02, 0.03).multiply(M(0, 0, 0, 0, a, 0)).multiply(M(0, 0, 0.0188, PI / 2, 0, 0))); }
    this.add(bone, b, 'metal', cy(0.009, 0.011, 0.02, 10), 0x8c8f92, M(x, 0.084, 0.03)); this.add(bone, b, 'metal', rb(0.01, 0.075, 0.003, 0.001), 0x7c8084, M(x, 0.055, 0.056, 0.08, 0, 0)); this.add(bone, b, 'metal', new THREE.TorusGeometry(0.011, 0.0012, 6, 16), 0xb9bcc0, M(x - 0.02, 0.085, 0.03, 0, PI / 2, 0));
  }
  radio(bone, b, col, len = 0.3) {
    this.add(bone, b, 'cloth', rb(0.068, 0.12, 0.042, 0.01), col, M(0, -0.012, 0.022)); this.add(bone, b, 'hard', rb(0.058, 0.13, 0.034, 0.005), 0x1d1f20, M(0, 0.018, 0.022)); for (const [x, r] of [[-0.016, 0.007], [0.002, 0.006]]) this.add(bone, b, 'hard', cy(r, r, 0.014, 12), 0x0f1011, M(x, 0.09, 0.022));
    this.add(bone, b, 'hard', cy(0.006, 0.007, 0.03, 10), 0x121314, M(0.02, 0.097, 0.022)); this.add(bone, b, 'hard', cy(0.0018, 0.0032, len, 8), 0x17181a, M(0.02, 0.11 + len / 2, 0.022, -0.06, 0, -0.05)); this.add(bone, b, 'cloth', rb(0.07, 0.014, 0.046, 0.003), 0x2b2d28, M(0, 0.03, 0.022));
  }
  tube(bone, pts, r, col, kind = 'hard') { this.add(bone, null, kind, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, r, 6), col); }
  knee(k, col, s = 1) { const p = this.rig.P0['ca' + k].clone(), b = this.at(V(p.x, p.y, 0.6), V(0, 0, -1), { mix: 0.15 }), bn = 'kn' + k, ax = p.clone().sub(this.rig.P0['ft' + k]);
    this.add(bn, b, 'cloth', pad(0.128 * s, 0.17 * s, 0.02), col, M(0, 0, -0.006)); this.add(bn, b, 'hard', pad(0.098 * s, 0.128 * s, 0.022), 0x1c1d1e, M(0, 0.004, 0.006)); this.add(bn, b, 'hard', pad(0.066 * s, 0.05 * s, 0.012), 0x27292b, M(0, 0.022, 0.02));
    for (const y of [-0.018, -0.032, -0.046]) this.add(bn, b, 'hard', rb(0.056 * s, 0.006, 0.008, 0.003), 0x0e0f10, M(0, y, 0.024)); if (s === 1) for (const y of [0.052, -0.058]) this.band(bn, p.clone().addScaledVector(ax.clone().normalize(), y * s), ax, 0.022, 0x1d1f1a, { r: 0.15, off: 0.002 }); }
  elbow(k, col) { this.arm = true; const e = this.rig.P0['fa' + k].clone(), h = this.rig.P0['ha' + k], ax = e.clone().sub(h).normalize(), b = this.at(e.clone().add(V(0, 0, -0.4)), V(0, 0, 1), { up: ax, mix: 0.15 }), bn = 'el' + k;
    this.add(bn, b, 'cloth', pad(0.092, 0.122, 0.016), col, M(0, 0, -0.005)); this.add(bn, b, 'hard', pad(0.07, 0.092, 0.018), 0x1c1d1e, M(0, 0, 0.004)); this.band(bn, e.clone().addScaledVector(ax, -0.045), ax, 0.018, 0x1d1f1a, { r: 0.13, off: 0.002 }); this.arm = false; }
  build() { // 뼈 번호를 정점에 심어 재질별로 한 덩어리 (뼈 로컬 좌표 그대로, 역바인드=단위행렬)
    const by = {}, tagB = (g, bone) => { const n = g.attributes.position.count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), b = BN.indexOf(bone); for (let i = 0; i < n; i++) { si[i * 4] = b; sw[i * 4] = 1; } g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4)); return g; };
    for (const k in this.parts) { const [bone, kind] = k.split('|'); for (const g of this.parts[k]) (by[kind] = by[kind] || []).push(tagB(g, bone)); }
    const out = Object.keys(by).map((k) => ({ mat: mats()[k], geo: mergeGeometries(by[k]), sh: k !== 'metal' }));
    if (this.pat.length) out.push({ mat: patchMat(), sh: false, geo: mergeGeometries(this.pat.map(([bone, g, kind]) => { const u = g.attributes.uv, i = PK.indexOf(kind); for (let q = 0; q < u.count; q++) u.setXY(q, (i % 3 + 0.01 + u.getX(q) * 0.98) / 3, 1 - ((i / 3 | 0) + 0.01 + (1 - u.getY(q)) * 0.98) / 2); return tagB(g, bone); })) });
    return out; }
}
const F = V(0, 0, -1), BK = V(0, 0, 1);
function operator(K, role, idx, heavy) {
  const RG = 0x2f3427, CY = 0x463a29, DK = 0x1c1e18, P = K.rig.P0, front = (x, y, o) => K.at(V(x, y, 0.8), F, { mix: 0.35, ...o }), rear = (x, y, o) => K.at(V(x, y, -0.8), BK, { mix: 0.3, ...o });
  // 헬멧: IR 스트로브, 후면 배터리 팩, 측면 라이트, 붐 마이크
  const hy = P.head.y; let b = K.at(V(0, 2.4, P.head.z - 0.03), V(0, -1, 0), { up: V(0, 0, 1), mix: 0.6 }); K.add('head', b, 'hard', rb(0.034, 0.052, 0.018, 0.006), 0x3c4033, M(0, 0, 0.008)); K.add('head', b, 'hard', cy(0.009, 0.01, 0.01, 14), 0xc8d2c8, M(0, 0.008, 0.02, PI / 2, 0, 0));
  b = K.at(V(0, hy + 0.12, -0.8), BK, { mix: 0.6 }); K.pouch('head', b, 0.085, 0.05, 0.026, RG, { flap: 0, tab: false }); K.patch('head', b, 0.066, 0.033, 'b' + idx, 0.033);
  b = K.at(V(0.6, hy + 0.13, P.head.z + 0.05), V(-1, 0, 0), { mix: 0.4 }); K.add('head', b, 'hard', cy(0.0115, 0.0115, 0.062, 16), 0x17181a, M(0, 0, 0.016, 0, 0, PI / 2)); K.add('head', b, 'metal', cy(0.0135, 0.0135, 0.014, 16), 0x3a3d40, M(-0.036, 0, 0.016, 0, 0, PI / 2)); K.add('head', b, 'hard', rb(0.03, 0.016, 0.014, 0.003), 0x101112, M(0.004, 0, 0.005));
  { const m = K.hit(V(0.012, hy + 0.012, 0.8), F), e = K.hit(V(0.6, hy + 0.05, P.head.z + 0.02), V(-1, 0, 0)); if (m && e) { const a = e.p, c = m.p.clone().add(V(0.012, 0, 0.014)); K.tube('head', [a, a.clone().add(V(0.006, -0.03, 0.03)), V(a.x * 0.85, c.y - 0.006, (a.z + c.z) / 2 + 0.03), c], 0.0026, 0x141516); K.add('head', null, 'hard', rb(0.022, 0.013, 0.012, 0.005), 0x0d0e0f, M(c.x, c.y, c.z)); } }
  // 가슴: 관리 파우치, 무전 PTT, 케미라이트, 지혈대, 개인 표식
  b = front(-0.075, 1.36); K.pouch('chest', b, 0.115, 0.075, 0.026, RG, { flap: 0.5 }); K.patch('chest', b, 0.07, 0.035, 'b' + idx, 0.043); for (let i = 0; i < 2; i++) { K.add('chest', b, 'hard', cy(0.0055, 0.0055, 0.1, 10), i ? 0x6f9c3f : 0xb5622a, M(0.066 + i * 0.014, 0.0, 0.016)); K.add('chest', b, 'cloth', rb(0.016, 0.012, 0.018, 0.003), DK, M(0.066 + i * 0.014, 0.01, 0.014)); }
  b = front(0.12, 1.405); K.add('chest', b, 'hard', rb(0.042, 0.056, 0.02, 0.008), 0x1a1b1c, M(0, 0, 0.012)); K.add('chest', b, 'hard', cy(0.0135, 0.0135, 0.008, 18), 0x2f3234, M(0, 0.004, 0.024, PI / 2, 0, 0)); { const s = V(0.12, 1.43, 0).applyMatrix4(M()), q = new THREE.Vector3().setFromMatrixPosition(b); K.tube('chest', [q.clone().add(V(0, 0.026, 0.012)), q.clone().add(V(0.012, 0.075, 0.004)), V(0.115, s.y + 0.07, P.chest.z + 0.03), V(0.09, 1.5, P.chest.z - 0.02)], 0.0028, 0x141516); }
  // 등: 무전기 + 안테나
  b = rear(0.155, 1.27); K.radio('chest', b, RG, role === '팀 리더' ? 0.46 : 0.32);
  if (role === '팀 리더') { b = rear(0, 1.3); K.pouch('chest', b, 0.2, 0.25, 0.085, RG, { flap: 0.3, web: 3, kind: 'camo' }); K.radio('chest', rear(-0.15, 1.28), RG, 0.36); b = front(0.075, 1.27, { mix: 0.2 }); K.add('chest', b, 'hard', rb(0.13, 0.082, 0.014, 0.006), 0x1b1d1e, M(0, 0, 0.012)); K.add('chest', b, 'metal', rb(0.112, 0.064, 0.002, 0.0008), 0x0c1a20, M(0, 0, 0.0195)); }
  if (role === '메딕') { b = rear(0, 1.28); K.pouch('chest', b, 0.26, 0.33, 0.1, 0x343a2b, { flap: 0.25, web: 4, kind: 'camo' }); K.patch('chest', b.clone().multiply(M(0, 0.025, 0)), 0.11, 0.055, 'med', 0.118); for (const x of [-0.152, 0.152]) K.pouch('chest', b.clone().multiply(M(x, -0.06, 0.02, 0, x > 0 ? 1.2 : -1.2, 0)), 0.075, 0.16, 0.04, 0x343a2b, { flap: 0.35 }); K.add('chest', b, 'cloth', rb(0.05, 0.02, 0.02, 0.006), DK, M(0, 0.182, 0.05)); }
  if (role === '브리처') { b = rear(0, 1.3); K.pouch('chest', b, 0.23, 0.27, 0.07, CY, { flap: 0.25, web: 3, kind: 'camo' }); const t = b.clone().multiply(M(0, 0.02, 0.1, 0, 0, 0.5)); for (const s of [-1, 1]) { K.add('chest', t, 'metal', cy(0.008, 0.008, 0.3, 12), 0x33373b, M(s * 0.017, -0.05, 0, 0, 0, s * 0.03)); K.add('chest', t, 'hard', cy(0.0125, 0.0125, 0.13, 14), 0x7c2a20, M(s * 0.022, -0.21, 0, 0, 0, s * 0.03)); K.add('chest', t, 'metal', rb(0.024, 0.085, 0.014, 0.004), 0x4a4f54, M(s * 0.012, 0.13, 0, 0, 0, -s * 0.1)); K.add('chest', t, 'metal', rb(0.018, 0.055, 0.011, 0.004), 0x7e848a, M(s * 0.009, 0.19, 0, 0, 0, s * 0.16)); } K.add('chest', t, 'metal', cy(0.007, 0.007, 0.022, 12), 0x9a9fa4, M(0, 0.1, 0, PI / 2, 0, 0));
    b = front(0.07, 1.275); K.add('chest', b, 'cloth', rb(0.15, 0.062, 0.008, 0.003), CY, M(0, 0, 0.004)); for (let i = 0; i < 6; i++) { const x = (i - 2.5) * 0.0235; K.add('chest', b, 'hard', cy(0.0102, 0.0102, 0.05, 14), 0x8e2a22, M(x, 0.008, 0.018)); K.add('chest', b, 'metal', cy(0.0108, 0.0108, 0.014, 14), 0xb8924a, M(x, -0.024, 0.018)); K.add('chest', b, 'cloth', rb(0.0235, 0.022, 0.012, 0.004), CY, M(x, 0.0, 0.0235)); } }
  if (role === '포인트맨') { b = rear(0, 1.3); K.pouch('chest', b, 0.16, 0.3, 0.05, DK, { flap: 0.12, web: 4, tab: false }); { const o = new THREE.Vector3().setFromMatrixPosition(b); K.tube('chest', [o.clone().add(V(-0.05, 0.14, -0.05)), V(-0.1, 1.5, P.chest.z - 0.06), V(-0.115, 1.49, P.chest.z + 0.08), V(-0.1, 1.42, P.chest.z + 0.17)], 0.0062, 0x3b3f33); } for (let i = 0; i < 3; i++) K.add('chest', b, 'hard', rb(0.012, 0.24, 0.004, 0.002), 0x4a4a44, M(0.05 + i * 0.012, 0.01, 0.054, 0, 0, 0.04 * (i - 1))); K.mags('chest', front(0.075, 1.255), RG, 2); }
  if (role === '메딕') { b = front(0.08, 1.275); K.pouch('chest', b, 0.13, 0.09, 0.034, 0x343a2b, { flap: 0.4 }); K.add('chest', b, 'cloth', rb(0.03, 0.11, 0.018, 0.005), 0x1c1d1e, M(0.082, 0.01, 0.012)); K.add('chest', b, 'cloth', rb(0.031, 0.024, 0.019, 0.005), 0xc0561f, M(0.082, 0.056, 0.012)); }
  // 허리: 섬광탄 2발, 허벅지 권총집, 탄창 회수 주머니
  const side = K.at(V(0.7, 1.08, P.hips.z + 0.03), V(-1, 0, 0), { mix: 0.3 }); K.bang('spine', side, -0.03); K.bang('spine', side, 0.03);
  { const t = P.thR, k = P.caR, ax = t.clone().sub(k).normalize(), c = t.clone().lerp(k, 0.34); b = K.at(V(-0.7, c.y, c.z + 0.02), V(1, 0, 0), { mix: 0.15, off: -0.026 }); K.add('thR', b, 'hard', rb(0.1, 0.17, 0.012, 0.005), 0x2a2c26, M(0, 0, 0.008)); K.add('thR', b, 'hard', rb(0.056, 0.15, 0.036, 0.01), 0x1b1c1d, M(0.004, -0.02, 0.032)); K.add('thR', b, 'hard', rb(0.07, 0.04, 0.042, 0.01), 0x1b1c1d, M(0.004, 0.036, 0.032));
    K.gun = { bone: 'thR', m: K.inv('thR').multiply(b).multiply(M(0.004, 0.058, 0.032)).multiply(new THREE.Matrix4().makeBasis(V(0, 0, 1), V(-1, 0, 0), V(0, -1, 0))) }; for (const y of [0.05, -0.055]) K.band('thR', c.clone().addScaledVector(ax, y), ax, 0.03, DK, { r: 0.16 }); K.add('thR', b, 'cloth', rb(0.036, 0.16, 0.006, 0.002), DK, M(0, 0.14, 0.004, 0.06)); }
  { const t = P.thL, k = P.caL, c = t.clone().lerp(k, 0.22); b = K.at(V(0.7, c.y, c.z - 0.02), V(-1, 0, 0), { mix: 0.2 }); K.pouch('thL', b, 0.13, 0.17, 0.05, RG, { flap: 0.22, web: 2, tab: false }); K.band('thL', c.clone().add(V(0, -0.02, 0)), t.clone().sub(k), 0.028, DK, { r: 0.17 }); }
  K.knee('L', RG); K.knee('R', RG); K.elbow('L', RG); K.elbow('R', RG);
  // 어깨 부대 마크 · 손목시계
  K.arm = true;
  for (const [k, s] of [['L', 1], ['R', -1]]) { const a = P['ua' + k], e = P['fa' + k], ax = a.clone().sub(e).normalize(), c = a.clone().lerp(e, 0.42), out = V(s, 0, 0).addScaledVector(ax, -ax.x * s).normalize(); b = K.at(c.clone().addScaledVector(out, 0.35), out.clone().negate(), { up: ax, mix: 0.5 }); K.add('ua' + k, b, 'cloth', rb(0.07, 0.078, 0.006, 0.002), 0x23261e, M(0, 0, 0.002)); K.patch('ua' + k, b, 0.062, 0.07, 'unit', 0.006);
    if (heavy) { const d = K.at(a.clone().lerp(e, 0.2).addScaledVector(out, 0.35), out.clone().negate(), { up: ax, mix: 0.3 }); K.add('ua' + k, d, 'cloth', pad(0.125, 0.12, 0.028), RG, M(0, 0, -0.012)); K.add('ua' + k, d, 'cloth', pad(0.118, 0.08, 0.025), C(RG).multiplyScalar(0.8).getHex(), M(0, -0.05, -0.008)); } }
  { const w = P.haL.clone().lerp(P.faL, 0.2), ax = P.faL.clone().sub(P.haL).normalize(); K.band('faL', w, ax, 0.02, 0x161718, { r: 0.1 }); b = K.at(w.clone().add(V(0.2, 0.1, 0)), V(-0.9, -0.45, 0), { up: V(0, 0, 1), mix: 0.6 }); K.add('faL', b, 'hard', cy(0.02, 0.021, 0.011, 20), 0x1c1d1e, M(0, 0, 0.007, PI / 2, 0, 0)); K.add('faL', b, 'metal', cy(0.0155, 0.0155, 0.002, 20), 0x0b1114, M(0, 0, 0.0135, PI / 2, 0, 0)); }
  K.arm = false;
}
function thug(K, v) { // 적: AK 탄창 체스트 리그 + 어깨끈 + (변형) 무릎 보호대·배낭
  const col = [0x2f2c20, 0x23261f, 0x35291b][v % 3], P = K.rig.P0, y0 = (P.chest.y + P.hips.y) / 2 + 0.02, b = K.at(V(0, y0, 0.8), F, { mix: 0.1 });
  K.add('spine', b, 'cloth', rb(0.3, 0.17, 0.02, 0.008), col, M(0, 0, 0.004)); for (let i = 0; i < 3; i++) { const p = K.at(V((i - 1) * 0.095, y0 - 0.005, 0.8), F, { mix: 0.25 }); K.pouch('spine', p.multiply(M(0, 0, 0.012)), 0.088, 0.17, 0.042, col, { flap: 0.34 }); }
  for (const s of [-1, 1]) { K.pouch('spine', K.at(V(s * 0.155, y0, 0.8), F, { mix: 0.7 }), 0.06, 0.1, 0.035, col, { flap: 0.4 }); const pts = []; for (let i = 0; i <= 5; i++) { const t = i / 5, h = K.hit(V(s * (0.12 - 0.025 * Math.sin(t * PI)), y0 + 0.07 + t * (P.uaL.y + 0.0 - y0 - 0.07), 0.8), F); if (h) pts.push(h.p.add(V(0, 0, 0.004))); } if (pts.length > 2) { const c = new THREE.CatmullRomCurve3(pts), g = []; for (let i = 0; i < 14; i++) { const a = c.getPoint(i / 14), e = c.getPoint((i + 1) / 14); g.push([a, e]); } for (const [a, e] of g) { const z = V(0, 0, 1), y = e.clone().sub(a), L = y.length(); y.normalize(); const x = y.clone().cross(z).normalize(), m = new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y)).setPosition(a.clone().lerp(e, 0.5)); K.add('chest', m, 'cloth', rb(0.034, L * 1.25, 0.006, 0.002), 0x2b2a22); } } }
  if (v % 3 !== 1) { K.knee('L', 0x2c2d28, 0.95); K.knee('R', 0x2c2d28, 0.95); } if (v % 3 === 2) K.pouch('chest', K.at(V(0, P.chest.y + 0.02, -0.8), BK, { mix: 0.2 }), 0.25, 0.3, 0.1, 0x3d3a2e, { flap: 0.3, web: 2 }); if (v % 3 === 1) K.radio('spine', K.at(V(0.7, P.hips.y + 0.08, P.hips.z), V(-1, 0, 0), { mix: 0.3 }), col, 0.16);
}
export function attachGear(mesh, { role, idx = 1, armor, variant }) {
  const ud = mesh.userData, rig = ud.rig; if (!rig || !rig.P0) return; for (const m of ud.gear || []) m.parent && m.parent.remove(m); ud.gear = []; if (!rig.help) addHelpers(rig);
  const heavy = armor === 'heavy', key = rig.ch.name + (role ? role + idx + heavy : 'v' + variant); let c = cache[key];
  if (!c) { const K = new Kit(rig.ch.name, rig); try { if (role) operator(K, role, idx, heavy); else thug(K, variant); } catch (e) { console.warn('장비 생성 실패', key, e); } c = cache[key] = { list: K.build(), gun: K.gun }; }
  const bones = BN.map((n) => rig.B[n] || rig.help[n] || rig.B.hips), sk = new THREE.Skeleton(bones, bones.map(() => new THREE.Matrix4()));
  for (const p of c.list) { const m = new THREE.SkinnedMesh(p.geo, p.mat); m.bind(sk, new THREE.Matrix4()); m.frustumCulled = false; m.castShadow = p.sh; m.receiveShadow = true; mesh.add(m); ud.gear.push(m); }
  if (c.gun) { const g = makeGun('g19'); if (g) { const h = new THREE.Group(); h.add(g); g.traverse((o) => { if (o.isMesh) o.castShadow = false; }); h.matrixAutoUpdate = false; h.matrix.copy(c.gun.m); rig.B[c.gun.bone].add(h); ud.gear.push(h); } }
}
