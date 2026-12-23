// 총기 커스텀: 부착물 정의 · 능력치 반영 · 3D 부착물 메시
import * as THREE from 'three';
import { injectGI } from './gi.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// 각 슬롯 옵션: s = 능력치 배수/가산 (spread·aim·mob·range·reload 배수, noise 배수, mag 비율 가산, flash 배수, moveSp 배수)
export const SLOTS = [
  { k: 'optic', name: '조준경', opts: [
    { id: 'iron', name: '아이언 사이트', d: '기본 가늠자' },
    { id: 'reddot', name: '레드닷', d: '근거리 조준 빠름', s: { spread: 0.93, aim: 1.04 } },
    { id: 'holo', name: '홀로그래픽', d: '넓은 시야 · 정확도↑', s: { spread: 0.9, aim: 1.0 } },
    { id: 'x25', name: '2.5배 배율경', d: '원거리 정밀 · 조준 느림', s: { spread: 0.8, range: 1.3, aim: 0.86, mob: 0.98 } } ] },
  { k: 'muzzle', name: '총구', opts: [
    { id: 'std', name: '기본 소염기', d: '표준' },
    { id: 'comp', name: '보정기', d: '반동↓ · 화염·소음↑', s: { spread: 0.9, noise: 1.08, flash: 1.25 } },
    { id: 'supp', name: '소음기', d: '소음·화염 크게↓ · 무게', s: { noise: 0.38, flash: 0.2, range: 0.95, mob: 0.98, sup: 1 } } ] },
  { k: 'grip', name: '손잡이', opts: [
    { id: 'none', name: '없음', d: '가볍다' },
    { id: 'vert', name: '수직 손잡이', d: '반동 제어↑', s: { spread: 0.87, aim: 0.96 } },
    { id: 'angle', name: '앵글 손잡이', d: '조준 속도↑', s: { spread: 0.94, aim: 1.06 } } ] },
  { k: 'laser', name: '레이저·라이트', opts: [
    { id: 'none', name: '없음', d: '' },
    { id: 'laser', name: '레이저', d: '이동 사격 정확도↑', s: { moveSp: 0.72 } },
    { id: 'light', name: '전술 라이트', d: '시야 조명 밝고 멀리', s: { light: 1.8 } },
    { id: 'combo', name: '레이저+라이트', d: '둘 다 · 약간 무거움', s: { moveSp: 0.78, light: 1.6, mob: 0.99 } } ] },
  { k: 'mag', name: '탄창', opts: [
    { id: 'std', name: '표준 탄창', d: '' },
    { id: 'ext', name: '확장 탄창', d: '장탄↑ · 재장전 느림', s: { mag: 0.34, reload: 1.15, mob: 0.98 } } ] },
  { k: 'color', name: '도색', opts: [
    { id: 'black', name: '블랙', d: '' }, { id: 'tan', name: '탄', d: '' }, { id: 'od', name: 'OD 그린', d: '' }, { id: 'gray', name: '울프 그레이', d: '' } ] },
];
export const DEF_MODS = { optic: 'iron', muzzle: 'std', grip: 'none', laser: 'none', mag: 'std', color: 'black' };
const opt = (k, id) => { const s = SLOTS.find((x) => x.k === k); return s.opts.find((o) => o.id === id) || s.opts[0]; };
export const modsOf = (op, wid) => ({ ...DEF_MODS, ...((op.mods && op.mods[wid]) || {}) });

// 기본 무기 + 부착물 → 실제 작전에 쓰는 무기 (원본은 건드리지 않음)
export function applyMods(w, mods) {
  const r = { ...w, mods: { ...DEF_MODS, ...(mods || {}) }, aim: 1, mob: 1, flash: w.noise < 10 ? 0.5 : 1, moveSp: 1.5, light: 1 };
  let magK = 0;
  for (const sl of SLOTS) { const s = opt(sl.k, r.mods[sl.k]).s; if (!s) continue;
    if (s.spread) r.spread *= s.spread; if (s.aim) r.aim *= s.aim; if (s.mob) r.mob *= s.mob; if (s.range) r.range *= s.range; if (s.reload) r.reload *= s.reload;
    if (s.noise) r.noise = Math.max(5, r.noise * s.noise); if (s.flash) r.flash *= s.flash; if (s.moveSp) r.moveSp *= s.moveSp; if (s.light) r.light *= s.light; if (s.mag) magK += s.mag; if (s.sup) r.sup = true; }
  if (magK) r.mag = w.mag + Math.max(2, Math.round(w.mag * magK));
  if (r.mods.muzzle === 'supp') r.dmg = Math.round(w.dmg * 0.96);
  return r;
}
// 화면 표시용 능력치 (0~1)
export function statBars(w) {
  return [
    ['반동 제어', 1 - w.spread / 0.12], ['조준 속도', (w.aim - 0.75) / 0.4], ['정숙성', 1 - w.noise / 28],
    ['장탄수', w.mag / 50], ['이동 속도', (w.mob - 0.9) / 0.12], ['유효 사거리', w.range / 55],
  ].map(([n, v]) => [n, Math.max(0.03, Math.min(1, v))]);
}

// ───── 3D 부착물 (총 로컬: 원점 = 권총손잡이, +Z = 총구, 미터) ─────
// 무기별 기준점: rail = 상부 레일(y,z), bore = 총열 중심 높이, hg = 총열덮개 하단(y), mag = 탄창 하단(y,z)
// (정점 측정값: 총구 끝 평균 높이 = bore, 상부 평면 = rail, 총열덮개 하단 = hg)
const FIT = {
  mk18: { rail: [0.136, 0.1], bore: 0.107, hg: 0.074, hgz: 0.34, side: 0.03, mag: [-0.133, 0.18], noGrip: false },
  hk416: { rail: [0.135, 0.1], bore: 0.109, hg: 0.075, hgz: 0.32, side: 0.03, mag: [-0.069, 0.14] },
  mp7: { rail: [0.12, 0.02], bore: 0.065, hg: 0.034, hgz: 0.1, side: 0.03, mag: [-0.164, -0.04], noGrip: true },
  m870: { rail: [0.114, 0.08], bore: 0.1, hg: 0.06, hgz: 0.4, side: 0.024, mag: [0.07, 0.6], noGrip: true },
};
const M = {}; const mat = (k, c, r = 0.55, m = 0.6) => M[k] || (M[k] = new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m }));
// 부착물 조립기: 부품을 재질별로 모아 한 덩어리로 합친다 (부착물 하나당 그리기 호출 1~4번)
const PI = Math.PI, _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _eu = new THREE.Euler(), _v1 = new THREE.Vector3(), _one = new THREE.Vector3(1, 1, 1);
class Asm { constructor() { this.b = new Map(); }
  add(m, g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { g = g.index ? g.toNonIndexed() : g; for (const k in g.attributes) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); g.applyMatrix4(_m.compose(_v1.set(x, y, z), _q.setFromEuler(_eu.set(rx, ry, rz)), _one)); if (!this.b.has(m)) this.b.set(m, []); this.b.get(m).push(g); return this; }
  build() { const G = new THREE.Group(); for (const [m, l] of this.b) { const o = new THREE.Mesh(mergeGeometries(l), m); o.castShadow = o.receiveShadow = true; G.add(o); } return G; } }
const rb = (w, h, d, r = 0.0025) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.02, h / 2.02, d / 2.02)), cz = (r1, r2, h, n = 24) => new THREE.CylinderGeometry(r1, r2, h, n).rotateX(PI / 2), cx = (r, h, n = 18) => new THREE.CylinderGeometry(r, r, h, n).rotateZ(PI / 2), cyy = (r1, r2, h, n = 18) => new THREE.CylinderGeometry(r1, r2, h, n);
const lathe = (pts, n = 32) => new THREE.LatheGeometry(pts.map(([r, z]) => new THREE.Vector2(r, z)), n).rotateX(PI / 2); // 회전체, 축=+Z
const magFit = {}; // 탄창 바닥면을 실제 정점에서 잰다: 중심 z, 길이, 기울기, 높이
function magBottom(gun, wid, F) {
  if (magFit[wid]) return magFit[wid]; const P = [], v = new THREE.Vector3(), inv = new THREE.Matrix4(); gun.updateWorldMatrix(true, true); inv.copy(gun.matrixWorld).invert(); const modG = gun.userData.modG;
  gun.traverse((o) => { if (!o.isMesh || (modG && isIn(o, modG))) return; const a = o.geometry.attributes.position; for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i).applyMatrix4(o.matrixWorld).applyMatrix4(inv); if (Math.abs(v.x) < 0.03 && Math.abs(v.z - F.mag[1]) < 0.09 && v.y < F.mag[0] + 0.05) P.push([v.x, v.y, v.z]); } });
  if (P.length < 8) return (magFit[wid] = { y: F.mag[0], z: F.mag[1], d: 0.06, w: 0.026, a: 0 });
  const B = new Map(); for (const [, y, z] of P) { const k = Math.round(z / 0.006); if (!B.has(k) || B.get(k) > y) B.set(k, y); } const lo = Math.min(...B.values()); const e = [...B].filter(([, y]) => y < lo + 0.024).map(([k, y]) => [k * 0.006, y]);
  const mz = e.reduce((a, q) => a + q[0], 0) / e.length, my = e.reduce((a, q) => a + q[1], 0) / e.length; let n = 0, d = 0; for (const [z, y] of e) { n += (z - mz) * (y - my); d += (z - mz) ** 2; } const sl = d ? n / d : 0, zs = e.map((q) => q[0]), xs = P.filter((q) => q[1] < lo + 0.03).map((q) => Math.abs(q[0]));
  const z0 = Math.min(...zs), z1 = Math.max(...zs); return (magFit[wid] = { y: my, z: (z0 + z1) / 2, d: Math.min(0.08, (z1 - z0) * Math.hypot(1, sl)), w: Math.max(...xs) * 2, a: Math.atan(sl) });
}
const COLORS = { black: 0x1b1c1e, tan: 0xb59a72, od: 0x5b6243, gray: 0x6d7073 };

export function attachMods(gun, wid, mods) {
  if (!gun || !gun.userData.v2) return;
  const ud = gun.userData; if (ud.modG) gun.remove(ud.modG);
  const g = new THREE.Group(); g.name = 'mods'; ud.modG = g; gun.add(g);
  const md = { ...DEF_MODS, ...(mods || {}) }, F = FIT[wid] || FIT.mk18, mz = ud.mz || 0.5;
  const blk = mat('blk', 0x17181a, 0.58, 0.35), dark = mat('dark', 0x25282a, 0.42, 0.75), pol = mat('pol', 0x1d1f20, 0.82, 0.02), glass = mat('glass', 0x27506a, 0.06, 0.95), red = mat('red', 0xff3020, 0.4, 0), lensM = mat('lens', 0xe8f0ff, 0.05, 0.2), fde = mat('peq', 0x7d705a, 0.72, 0.05);
  glass.transparent = true; glass.opacity = 0.55; red.emissive.set(0xff2a18); red.emissiveIntensity = 1.2;
  gun.traverse((o) => { if (o.isMesh && o.material && /optic/i.test(o.material.name || '')) o.visible = false; }); // 모델 기본 ACOG는 숨기고 슬롯으로 교체
  const [ry, rz] = F.rail, put = (a, x, y, z) => { const o = a.build(); o.position.set(x, y, z); g.add(o); };
  const mount = (a, len) => { a.add(dark, rb(0.024, 0.009, len, 0.0015), 0, 0.0045, 0); for (let i = 0; i < len / 0.012 - 1; i++) a.add(blk, rb(0.0265, 0.004, 0.006, 0.001), 0, 0.0025, -len / 2 + 0.009 + i * 0.012); a.add(dark, rb(0.005, 0.012, len * 0.6, 0.001), 0.0145, 0.004, 0); for (const z of [-len * 0.2, len * 0.2]) a.add(dark, new THREE.CylinderGeometry(0.0052, 0.0052, 0.007, 6).rotateZ(PI / 2), 0.019, 0.004, z); };
  if (md.optic === 'reddot') { const a = new Asm(); mount(a, 0.046); a.add(blk, rb(0.02, 0.018, 0.034, 0.003), 0, 0.017, 0); a.add(blk, lathe([[0.0145, -0.032], [0.0175, -0.032], [0.018, -0.026], [0.0168, -0.022], [0.0168, 0.02], [0.018, 0.024], [0.0185, 0.034], [0.0155, 0.034], [0.015, 0.03]]), 0, 0.041, 0); a.add(blk, lathe([[0.0142, 0.032], [0.0142, -0.031]]), 0, 0.041, 0);
    a.add(glass, new THREE.CircleGeometry(0.0145, 28), 0, 0.041, 0.028); a.add(glass, new THREE.CircleGeometry(0.0145, 28).rotateY(PI), 0, 0.041, -0.027); a.add(red, new THREE.SphereGeometry(0.0009, 8, 6), 0, 0.041, 0.004); a.add(dark, cx(0.0085, 0.012), -0.021, 0.041, 0.004); for (let i = 0; i < 12; i++) { const t = i / 12 * 2 * PI; a.add(blk, rb(0.009, 0.0016, 0.0016, 0.0005), -0.0215, 0.041 + Math.sin(t) * 0.0087, 0.004 + Math.cos(t) * 0.0087); } a.add(dark, cyy(0.006, 0.006, 0.007), 0, 0.061, 0.002); a.add(blk, rb(0.0014, 0.0015, 0.009, 0.0004), 0, 0.0648, 0.002); put(a, 0, ry, rz); }
  if (md.optic === 'holo') { const a = new Asm(); mount(a, 0.088); a.add(blk, rb(0.036, 0.021, 0.092, 0.004), 0, 0.0195, 0); a.add(pol, rb(0.03, 0.012, 0.03, 0.004), 0, 0.033, -0.026); // 전지실·버튼
    const sh = new THREE.Shape(); const R = (s2, w, h0, h1, r) => { s2.moveTo(-w, h0); s2.lineTo(-w, h1 - r); s2.quadraticCurveTo(-w, h1, -w + r, h1); s2.lineTo(w - r, h1); s2.quadraticCurveTo(w, h1, w, h1 - r); s2.lineTo(w, h0); s2.lineTo(-w, h0); }; R(sh, 0.0215, 0.028, 0.073, 0.008); const hl = new THREE.Path(); R(hl, 0.0165, 0.034, 0.068, 0.005); sh.holes.push(hl);
    a.add(blk, new THREE.ExtrudeGeometry(sh, { depth: 0.034, bevelEnabled: true, bevelSize: 0.0012, bevelThickness: 0.0012, bevelSegments: 2, curveSegments: 8 }), 0, 0, 0.005); a.add(glass, new THREE.PlaneGeometry(0.033, 0.034), 0, 0.051, 0.034); a.add(glass, new THREE.PlaneGeometry(0.033, 0.034).rotateY(PI), 0, 0.051, 0.012); a.add(red, new THREE.TorusGeometry(0.0052, 0.00025, 5, 28), 0, 0.05, 0.02); a.add(red, new THREE.SphereGeometry(0.0006, 6, 5), 0, 0.05, 0.02);
    for (const z of [-0.036, -0.026, -0.016]) a.add(dark, rb(0.012, 0.003, 0.006, 0.001), 0, 0.0395, z); for (const z of [0.014, 0.03]) a.add(dark, new THREE.CylinderGeometry(0.0034, 0.0034, 0.003, 6).rotateZ(PI / 2), -0.0185, 0.021, z); a.add(dark, cx(0.0055, 0.006), 0.02, 0.02, -0.03); put(a, 0, ry, rz); }
  if (md.optic === 'x25') { const a = new Asm(), H = 0.046; mount(a, 0.074); for (const z of [-0.027, 0.027]) { a.add(blk, rb(0.018, 0.026, 0.013, 0.002), 0, 0.02, z); a.add(blk, lathe([[0.0152, -0.0065], [0.0195, -0.0065], [0.0195, 0.0065], [0.0152, 0.0065]]), 0, H, z); for (const x of [-0.0195, 0.0195]) { a.add(blk, rb(0.007, 0.011, 0.012, 0.0015), x, H, z); a.add(dark, cyy(0.0022, 0.0022, 0.0125, 8), x, H, z); } }
    a.add(blk, lathe([[0.0165, -0.108], [0.0205, -0.108], [0.021, -0.1], [0.0198, -0.09], [0.0205, -0.086], [0.0205, -0.074], [0.0185, -0.068], [0.0152, -0.056], [0.0152, 0.05], [0.0175, 0.062], [0.0235, 0.076], [0.0238, 0.118], [0.0215, 0.118], [0.021, 0.1]], 40), 0, H, 0); for (let i = 0; i < 20; i++) { const t = i / 20 * 2 * PI; a.add(dark, rb(0.0016, 0.0016, 0.011, 0.0005), Math.cos(t) * 0.0207, H + Math.sin(t) * 0.0207, -0.08); }
    a.add(glass, new THREE.CircleGeometry(0.0212, 32), 0, H, 0.108); a.add(glass, new THREE.CircleGeometry(0.0168, 32).rotateY(PI), 0, H, -0.104); a.add(blk, rb(0.028, 0.026, 0.026, 0.006), 0, H, 0.0); a.add(dark, cyy(0.0095, 0.0095, 0.012, 24), 0, H + 0.0205, 0); a.add(blk, cyy(0.0085, 0.0085, 0.003, 24), 0, H + 0.0275, 0); a.add(dark, cx(0.0095, 0.012, 24), -0.0205, H, 0); a.add(blk, cx(0.0085, 0.003, 24), -0.0275, H, 0); put(a, 0, ry, rz); }
  if (md.muzzle === 'supp') { const a = new Asm(), p = [[0.009, -0.004], [0.0165, -0.004], [0.0185, 0], [0.0185, 0.03], [0.0195, 0.032]]; for (let i = 0; i < 6; i++) { const z = 0.044 + i * 0.018; p.push([0.0195, z], [0.0178, z + 0.0015], [0.0178, z + 0.0055], [0.0195, z + 0.007]); } p.push([0.0195, 0.164], [0.0175, 0.168], [0.0062, 0.168], [0.0058, 0.15]); a.add(blk, lathe(p, 40)); for (let i = 0; i < 16; i++) { const t = i / 16 * 2 * PI; a.add(dark, rb(0.0022, 0.0022, 0.022, 0.0006), Math.cos(t) * 0.0184, Math.sin(t) * 0.0184, 0.015); } put(a, 0, F.bore, mz - 0.004); }
  if (md.muzzle === 'comp') { const a = new Asm(); a.add(blk, lathe([[0.007, 0], [0.0118, 0], [0.0125, 0.002], [0.0125, 0.052], [0.0115, 0.055], [0.0052, 0.055], [0.005, 0.04]], 28)); for (let i = 0; i < 3; i++) for (const x of [-1, 1]) a.add(dark, rb(0.003, 0.0125, 0.0065, 0.001), x * 0.0122, 0, 0.017 + i * 0.012); for (let i = 0; i < 3; i++) a.add(dark, cyy(0.0018, 0.0018, 0.003, 8), 0, 0.012, 0.018 + i * 0.012); put(a, 0, F.bore, mz - 0.004); }
  if (md.grip !== 'none' && !F.noGrip) { const a = new Asm(), z = F.hgz; a.add(dark, rb(0.025, 0.008, 0.046, 0.002), 0, -0.003, 0); if (md.grip === 'vert') { a.add(pol, lathe([[0.013, 0], [0.0142, 0.006], [0.0135, 0.018], [0.0146, 0.03], [0.0136, 0.044], [0.0148, 0.058], [0.0152, 0.07], [0.0135, 0.076], [0, 0.077]], 24).rotateX(PI / 2), 0, -0.006, 0); for (let i = 0; i < 7; i++) a.add(blk, new THREE.TorusGeometry(0.0142, 0.0009, 5, 24).rotateX(PI / 2), 0, -0.018 - i * 0.0075, 0); }
    else { const sh = new THREE.Shape(); sh.moveTo(-0.045, 0); sh.lineTo(0.04, 0); sh.quadraticCurveTo(0.043, -0.007, 0.03, -0.012); sh.quadraticCurveTo(-0.005, -0.018, -0.022, -0.036); sh.quadraticCurveTo(-0.033, -0.042, -0.04, -0.034); sh.closePath(); a.add(pol, new THREE.ExtrudeGeometry(sh, { depth: 0.016, bevelEnabled: true, bevelSize: 0.0025, bevelThickness: 0.0035, bevelSegments: 3, curveSegments: 10 }).rotateY(-PI / 2), 0.008, -0.006, 0); for (let i = 0; i < 6; i++) a.add(blk, rb(0.0245, 0.0018, 0.003, 0.0006), 0, -0.0215 - i * 0.0032, 0.0075 - i * 0.0052, 0.9); }
    put(a, 0, F.hg, z); }
  if (md.laser !== 'none') { const a = new Asm(); a.add(dark, rb(0.008, 0.016, 0.03, 0.0015), 0.011, 0, 0);
    if (md.laser !== 'light') { const c = md.laser === 'combo' ? blk : fde; a.add(c, rb(0.021, 0.029, 0.06, 0.003)); a.add(c, rb(0.023, 0.012, 0.022, 0.003), 0, 0.006, 0.021); for (const y of [0.007, -0.006]) { a.add(blk, cz(0.0052, 0.0052, 0.004), 0, y, 0.0315); a.add(y > 0 ? red : glass, new THREE.CircleGeometry(0.0033, 16), 0, y, 0.0337); } a.add(dark, cx(0.0042, 0.003), -0.0115, -0.002, -0.014); a.add(blk, rb(0.01, 0.003, 0.012, 0.001), 0, 0.0155, -0.012); }
    if (md.laser !== 'laser') { const yy = md.laser === 'combo' ? -0.029 : 0; a.add(blk, lathe([[0, -0.042], [0.0105, -0.042], [0.0118, -0.038], [0.0118, -0.022], [0.0108, -0.02], [0.0108, 0.022], [0.0125, 0.03], [0.0158, 0.036], [0.0162, 0.056], [0.0138, 0.056], [0.0128, 0.048]], 28), 0, yy, 0); for (let i = 0; i < 4; i++) a.add(dark, new THREE.TorusGeometry(0.0112, 0.0009, 5, 24), 0, yy, 0.0 + i * 0.006); a.add(lensM, new THREE.CircleGeometry(0.0138, 24), 0, yy, 0.0515); a.add(pol, cz(0.006, 0.006, 0.004), 0, yy, -0.043); }
    put(a, -F.side - 0.013, F.bore - 0.006, (F.hgz || 0.25) + 0.05); }
  if (md.mag === 'ext') { if (wid === 'm870') { const a = new Asm(); a.add(blk, cz(0.0135, 0.0135, 0.092)); a.add(dark, lathe([[0.0138, 0], [0.0155, 0.002], [0.0155, 0.012], [0.0125, 0.016], [0, 0.016]]), 0, 0, 0.044); a.add(dark, rb(0.012, 0.036, 0.012, 0.002), 0, 0.014, -0.01); put(a, 0, F.mag[0], mz + 0.02); }
    else { const B = magBottom(gun, wid, F), a = new Asm(), h = 0.036, w = Math.max(0.022, B.w), d = B.d; a.add(pol, rb(w + 0.001, h, d + 0.002, 0.003), 0, -h / 2 + 0.006, 0); for (const y of [-0.006, -0.014, -0.022]) a.add(blk, rb(w + 0.0035, 0.0028, d * 0.8, 0.001), 0, y, 0); a.add(blk, rb(w + 0.006, 0.008, d + 0.008, 0.003), 0, -h + 0.006, 0); const o = a.build(); o.position.set(0, B.y, B.z); o.rotation.x = -B.a; g.add(o); ud.magx = o; } }
  tint(gun, md.color);
}
function tint(gun, col) { // 총 본체 도색(세라코트 느낌): 원본 재질 복제 후 색 곱 — 탄·유리·광학 부품은 제외
  const ud = gun.userData;
  gun.traverse((o) => { if (!o.isMesh || (ud.modG && isIn(o, ud.modG))) return;
    if (!o.userData.m0) o.userData.m0 = o.material; const m0 = o.userData.m0;
    if (col === 'black' || /bullet|optic|glass|sight|lens/i.test(m0.name || '')) { o.material = m0; return; }
    if (o.userData.mtc !== col) { // 검은 텍스처는 곱셈으로 색이 안 나오므로: 원본 명암(디테일)만 살리고 색은 도색으로 교체
      const m = m0.clone(), tc = new THREE.Color(COLORS[col]); m.metalness = Math.min(m.metalness ?? 0.5, 0.3); m.roughness = Math.max(m.roughness ?? 0.5, 0.55);
      m.onBeforeCompile = (sh) => { injectGI(sh); sh.uniforms.uTint = { value: tc }; sh.fragmentShader = 'uniform vec3 uTint;\n' + sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n{ float lu = dot(diffuseColor.rgb, vec3(0.299,0.587,0.114)); diffuseColor.rgb = mix(diffuseColor.rgb, uTint * (0.32 + 1.25 * lu), 0.82); }'); };
      m.customProgramCacheKey = () => 'guntint'; o.userData.mt = m; o.userData.mtc = col; }
    o.material = o.userData.mt; });
}
function isIn(o, p) { for (let x = o; x; x = x.parent) if (x === p) return true; return false; }
