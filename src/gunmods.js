// 총기 커스텀: 부착물 정의 · 능력치 반영 · 3D 부착물 메시
import * as THREE from 'three';
import { HOST, PARTS, buildParts, skin, whenKit } from './gunparts.js';
import { NEW, ORDER, fitsGun } from './gunkit.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// 각 슬롯 옵션: s = 능력치 배수/가산 (spread·aim·mob·range·reload 배수, noise 배수, mag 비율 가산, flash 배수, moveSp 배수), im = 그림 이름
export const SLOTS = [
  { k: 'optic', name: '조준경', opts: [
    { id: 'iron', name: '기계식 조준기', d: '접이식 가늠자·가늠쇠 · 가장 가볍다', im: 'mbusr', s: { mob: 1.005 } },
    { id: 'reddot', name: '리플렉스', d: '넓은 창 · 근거리 조준 가장 빠름', im: 'rds', s: { spread: 0.94, aim: 1.05 } },
    { id: 'holo', name: '홀로그래픽 SU-231', d: '원형 조준점 · 근·중거리 만능', im: 'holo', s: { spread: 0.9 } },
    { id: 'holo3', name: '홀로 + 3배 확대경', d: '확대경 젖혀 쓰기 · 무겁다', im: 'mag3', s: { spread: 0.85, range: 1.18, aim: 0.93, mob: 0.985 } },
    { id: 'x25', name: 'M150 4배 조준경', d: '전투용 고정 배율 · 중거리 정밀', im: 'acog', s: { spread: 0.8, range: 1.3, aim: 0.87, mob: 0.985 } },
    { id: 'lpvo', name: '1-6배 가변 조준경', d: '원거리 최고 정밀 · 가장 무겁다', im: 'lpvo', s: { spread: 0.74, range: 1.42, aim: 0.82, mob: 0.97 } } ] },
  { k: 'muzzle', name: '총구', opts: [
    { id: 'std', name: '기본 소염기', d: '표준 새장형 소염기', im: 'fh' },
    { id: 'comp', name: '보정기', d: '반동↓ · 화염·소음↑', im: 'comp', s: { spread: 0.9, noise: 1.08, flash: 1.25 } },
    { id: 'suppk', name: '단축 소음기', d: '짧고 가벼운 실내용', im: 'supk', s: { noise: 0.48, flash: 0.3, range: 0.97, sup: 1 } },
    { id: 'supp', name: '소음기 SOCOM', d: '소음·화염 크게↓ · 무게', im: 'supp', s: { noise: 0.36, flash: 0.18, range: 0.95, mob: 0.98, sup: 1 } } ] },
  { k: 'hg', name: '총열덮개', opts: [
    { id: 'std', name: '순정', d: '총에 원래 달린 총열덮개', im: 'hgstd' },
    { id: 'ris', name: '4면 레일 RIS II', d: '단단하고 부착물이 안정적', im: 'ris', s: { spread: 0.96, mob: 0.99 } },
    { id: 'quad', name: '단축 4면 레일', d: '짧고 튼튼 · 근접전용', im: 'quad', s: { spread: 0.98, aim: 1.01 } },
    { id: 'mlok', name: '경량 엠록', d: '뼈대형 알루미늄 · 총 돌리기 빠름', im: 'mlok', s: { aim: 1.04, mob: 1.01 } } ] },
  { k: 'grip', name: '앞 손잡이', opts: [
    { id: 'none', name: '없음', d: '총열덮개를 직접 쥔다', im: '' },
    { id: 'vert', name: '수직 손잡이', d: '반동 제어↑', im: 'vgrip', s: { spread: 0.87, aim: 0.96 } },
    { id: 'angle', name: '앵글 손잡이', d: '조준 속도↑', im: 'angle', s: { spread: 0.94, aim: 1.06 } } ] },
  { k: 'pgrip', name: '권총 손잡이', opts: [
    { id: 'std', name: '순정', d: '총에 원래 달린 손잡이', im: 'gstd' },
    { id: 'dd', name: '고무 무늬 손잡이', d: '미끄럼 방지 · 근접전 표준', im: 'dd', s: { spread: 0.98 } },
    { id: 'a2', name: 'A2 손잡이', d: '손가락 턱 하나 · 군 표준', im: 'ga2' },
    { id: 'moe', name: '폴리머 손잡이', d: '손에 붙는 질감', im: 'gmoe', s: { aim: 1.015 } },
    { id: 'ergo', name: '손가락 홈 손잡이', d: '반동 제어↑', im: 'gergo', s: { spread: 0.97 } },
    { id: 'skel', name: '뼈대형 손잡이', d: '가장 가볍다 · 조준 속도↑', im: 'gskel', s: { aim: 1.03, spread: 1.02 } } ] },
  { k: 'stock', name: '개머리판', opts: [
    { id: 'std', name: '순정', d: '총에 원래 달린 개머리판', im: 'sstd' },
    { id: 'dd', name: '일체형 전투', d: '뺨 받침 고무 · 흔들림↓', im: 'sdd', s: { spread: 0.97 } },
    { id: 'slim', name: '슬림', d: '좁은 실내에서 빠른 견착', im: 'sslim', s: { aim: 1.03 } },
    { id: 'sopmod', name: 'SOPMOD', d: '넓은 뺨 받침 · 안정 견착', im: 'ssop', s: { spread: 0.95, aim: 0.99 } },
    { id: 'prs', name: '정밀 조절식', d: '정확도 최고 · 무겁다', im: 'prs', s: { spread: 0.88, aim: 0.93, mob: 0.98 } } ] },
  { k: 'mag', name: '탄창', opts: [
    { id: 'std', name: '순정 탄창', d: '표준 장탄', im: 'mstd' },
    { id: 'pmag', name: '폴리머 탄창', d: '창 달린 경량 · 재장전 빠름', im: 'pmag', s: { reload: 0.95 } },
    { id: 'ext', name: '확장 탄창', d: '장탄↑ · 재장전 느림', im: 'pmag40', s: { mag: 0.34, reload: 1.13, mob: 0.98 } } ] },
  { k: 'laser', name: '레이저·라이트', opts: [
    { id: 'none', name: '없음', d: '레이저 없음 · 기본 소형 라이트만', im: '' },
    { id: 'laser', name: '레이저 AN/PEQ', d: 'B로 켜기 · 켜면 이동 사격 정확도↑ · 투시경에선 IR', im: 'peq', s: { moveSp: 0.72 } },
    { id: 'light', name: '전술 라이트 M952', d: 'E로 켜기 · 밝고 멀리 비춤 · 눈부심', im: 'wlight', s: { light: 1.8 } },
    { id: 'combo', name: '레이저+라이트', d: 'E 라이트 · B 레이저 · 약간 무거움', im: 'peq', s: { moveSp: 0.78, light: 1.6, mob: 0.99 } } ] },
  { k: 'color', name: '총몸 색', opts: [
    { id: 'black', name: '순정 흑색', d: '' }, { id: 'tan', name: '사막색', d: '' }, { id: 'od', name: '국방 녹색', d: '' }, { id: 'gray', name: '회색', d: '' }, { id: 'camo', name: '위장 스프레이', d: '' } ] },
  { k: 'pcolor', name: '부속 색', opts: [
    { id: 'orig', name: '원래 색', d: '' }, { id: 'black', name: '흑색', d: '' }, { id: 'tan', name: '사막색', d: '' }, { id: 'od', name: '국방 녹색', d: '' }, { id: 'camo', name: '위장 스프레이', d: '' } ] },
];
for (const [k, name, af] of ORDER) SLOTS.splice(SLOTS.findIndex((s) => s.k === af) + 1, 0, { k, name, opts: [] });
for (const k in NEW) SLOTS.find((s) => s.k === k).opts.push(...NEW[k]); // 새 부품(gunkit.js)을 같은 목록에 잇는다
export const DEF_MODS = { cover: 'std', brl: 'std', trig: 'std', gas: 'std', optic: 'iron', muzzle: 'std', hg: 'std', grip: 'none', pgrip: 'std', stock: 'std', mag: 'std', laser: 'laser', color: 'black', pcolor: 'orig' };
const NOT = { marsl: { hg: 1 }, mpx: { hg: 1, pgrip: 1, stock: 1, pcolor: 1, mag: ['pmag', 'ext'] }, m1014: { hg: 1, pgrip: 1, stock: 1, pcolor: 1, grip: 1, mag: ['pmag', 'ext'], muzzle: ['suppk', 'comp'] }, mp7: { hg: 1, pgrip: 1, stock: 1, pcolor: 1, grip: 1, muzzle: 1, mag: ['pmag'] }, m870: { hg: 1, pgrip: 1, stock: 1, pcolor: 1, grip: 1, mag: ['pmag'], muzzle: ['suppk', 'comp'] }, ak12: { hg: 1 }, aksu: { hg: 1 }, g19: { pcolor: 1 } };
const OWN = { mk18: { hg: 'ris', stock: 'dd', pgrip: 'dd' }, hk416: { hg: 'quad', stock: 'slim' }, marsl: { stock: 'sopmod' } }; // 순정과 같은 부품은 목록에서 뺀다
export const slotsFor = (wid) => { const N = NOT[wid] || {}, W = OWN[wid] || {}; return SLOTS.filter((s) => N[s.k] !== 1).map((s) => ({ ...s, opts: s.opts.filter((o) => !(Array.isArray(N[s.k]) && N[s.k].includes(o.id)) && W[s.k] !== o.id && fitsGun(s.k, o, wid)) })).filter((s) => s.opts.length > 1); };
const opt = (k, id) => { const s = SLOTS.find((x) => x.k === k); return s.opts.find((o) => o.id === id) || s.opts[0]; };
export const modsOf = (op, wid) => { const r = { ...DEF_MODS, ...((op.mods && op.mods[wid]) || {}) }; for (const s of SLOTS) { const f = slotsFor(wid).find((x) => x.k === s.k); if (!f || !f.opts.some((o) => o.id === r[s.k])) r[s.k] = f && !f.opts.some((o) => o.id === DEF_MODS[s.k]) ? f.opts[0].id : DEF_MODS[s.k]; } return r; };

// 기본 무기 + 부착물 → 실제 작전에 쓰는 무기 (원본은 건드리지 않음)
export function applyMods(w, mods) {
  const r = { ...w, mods: { ...DEF_MODS, ...(mods || {}) }, aim: 1, mob: 1, flash: w.noise < 10 ? 0.5 : 1, moveSp: 1.5, light: 1, rc: null };
  let magK = 0;
  for (const sl of SLOTS) { const s = opt(sl.k, r.mods[sl.k]).s; if (!s) continue;
    if (s.spread) r.spread *= s.spread; if (s.aim) r.aim *= s.aim; if (s.mob) r.mob *= s.mob; if (s.range) r.range *= s.range; if (s.reload) r.reload *= s.reload;
    if (s.rpm) r.rpm *= s.rpm; if (s.dmg) r.dmg = Math.round(r.dmg * s.dmg); if (s.noise) r.noise = Math.max(5, r.noise * s.noise); if (s.flash) r.flash *= s.flash; if (s.moveSp) { r.moveSp *= s.moveSp; if (sl.k === 'laser') r.lzF = s.moveSp; } if (s.light) r.light *= s.light; if (s.mag) magK += s.mag; if (s.sup) r.sup = true; }
  if (magK) r.mag = w.mag + Math.max(2, Math.round(w.mag * magK));
  if (r.sup) r.dmg = Math.round(r.dmg * 0.96); if (r.rpm !== w.rpm) r.rpm = Math.round(r.rpm);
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
  gun.traverse((o) => { if (!o.isMesh || (modG && isIn(o, modG)) || (gun.userData.C && isIn(o, gun.userData.C))) return; const a = o.geometry.attributes.position; for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i).applyMatrix4(o.matrixWorld).applyMatrix4(inv); if (Math.abs(v.x) < 0.03 && Math.abs(v.z - F.mag[1]) < 0.09 && v.y < F.mag[0] + 0.05) P.push([v.x, v.y, v.z]); } });
  if (P.length < 8) return (magFit[wid] = { y: F.mag[0], z: F.mag[1], d: 0.06, w: 0.026, a: 0 });
  const B = new Map(); for (const [, y, z] of P) { const k = Math.round(z / 0.006); if (!B.has(k) || B.get(k) > y) B.set(k, y); } const lo = Math.min(...B.values()); const e = [...B].filter(([, y]) => y < lo + 0.024).map(([k, y]) => [k * 0.006, y]);
  const mz = e.reduce((a, q) => a + q[0], 0) / e.length, my = e.reduce((a, q) => a + q[1], 0) / e.length; let n = 0, d = 0; for (const [z, y] of e) { n += (z - mz) * (y - my); d += (z - mz) ** 2; } const sl = d ? n / d : 0, zs = e.map((q) => q[0]), xs = P.filter((q) => q[1] < lo + 0.03).map((q) => Math.abs(q[0]));
  const z0 = Math.min(...zs), z1 = Math.max(...zs); return (magFit[wid] = { y: my, z: (z0 + z1) / 2, d: Math.min(0.08, (z1 - z0) * Math.hypot(1, sl)), w: Math.max(...xs) * 2, a: Math.atan(sl) });
}
export function attachMods(gun, wid, mods) {
  if (!gun || !gun.userData.v2 || !HOST[wid]) return; const ud = gun.userData, md = { ...DEF_MODS, ...(mods || {}) }, own = !!HOST[wid].f;
  buildParts(gun, wid, md); ud.md = md; if (!PARTS.gext) whenKit(() => { if (ud.md === md) attachMods(gun, wid, md); });
  if (own) { gun.updateMatrixWorld(true); ud.mags = []; const bb = new THREE.Box3(), inv = gun.matrixWorld.clone().invert(); ud.C.traverse((o) => { if (o.isMesh) bb.union(new THREE.Box3().copy(o.geometry.boundingBox || (o.geometry.computeBoundingBox(), o.geometry.boundingBox)).applyMatrix4(inv.clone().multiply(o.matrixWorld))); if (o.name === 'MAG') { o.updateMatrix(); o.matrixAutoUpdate = false; ud.mags.push({ o, m0: o.matrix.clone(), pm: inv.clone().multiply(o.parent.matrixWorld) }); } }); ud.bz = bb.min.z; ud.top = bb.max.y; return; }
  // 구형 모델(MP7·M870): 기본 조준경은 숨기고, 확장 탄창·도색만 따로
  if (ud.modG) gun.remove(ud.modG); const g = new THREE.Group(); ud.modG = g; gun.add(g); ud.magx = null;
  gun.traverse((o) => { if (o.isMesh && o.material && !isIn(o, ud.C) && /optic/i.test(o.material.name || '')) o.visible = false; });
  if (md.mag === 'ext') { const blk = mat('blk', 0x17181a, 0.58, 0.35), dark = mat('dark', 0x25282a, 0.42, 0.75), pol = mat('pol', 0x1d1f20, 0.82, 0.02), put = (a, x, y, z) => { const o = a.build(); o.position.set(x, y, z); g.add(o); };
    if (wid === 'm870') { const a = new Asm(); a.add(blk, cz(0.0135, 0.0135, 0.092)); a.add(dark, lathe([[0.0138, 0], [0.0155, 0.002], [0.0155, 0.012], [0.0125, 0.016], [0, 0.016]]), 0, 0, 0.044); a.add(dark, rb(0.012, 0.036, 0.012, 0.002), 0, 0.014, -0.01); put(a, 0, 0.07, HOST.m870.mz + 0.02); }
    else { const B = magBottom(gun, wid, { mag: [-0.164, -0.04] }), a = new Asm(), h = 0.036, w = Math.max(0.022, B.w), d = B.d; a.add(pol, rb(w + 0.001, h, d + 0.002, 0.003), 0, -h / 2 + 0.006, 0); for (const y of [-0.006, -0.014, -0.022]) a.add(blk, rb(w + 0.0035, 0.0028, d * 0.8, 0.001), 0, y, 0); a.add(blk, rb(w + 0.006, 0.008, d + 0.008, 0.003), 0, -h + 0.006, 0); const o = a.build(); o.position.set(0, B.y, B.z); o.rotation.x = -B.a; g.add(o); ud.magx = o; } }
  if (wid === 'g19') { ud.mags = ud.mags.filter((m) => !m.ext); const S = PARTS.gext && PARTS.gext.BODY, M0 = ud.mags[0]; if (md.mag === 'gext' && S && M0) { const p = new THREE.Group(), o = new THREE.Mesh(S.o, S.m); p.rotation.y = -PI / 2; g.add(p); p.add(o); p.updateMatrix(); o.position.set(GX.x, GX.y, 0); o.rotation.z = GX.a; o.updateMatrix(); o.matrixAutoUpdate = false; ud.mags.push({ o, m0: o.matrix.clone(), pm: p.matrix.clone(), ext: 1 }); } }
  gun.traverse((o) => { if (!o.isMesh || isIn(o, g) || isIn(o, ud.C)) return; const m0 = o.userData.m0 || (o.userData.m0 = o.material); o.material = md.color === 'black' || /bullet|optic|glass|sight|lens/i.test(m0.name || '') ? m0 : skin(m0, md.color); });
}
export const GX = { x: -0.0165, y: -0.033, a: -0.1 }; // 권총 탄창 바닥 자리
function isIn(o, p) { for (let x = o; x; x = x.parent) if (x === p) return true; return false; }
