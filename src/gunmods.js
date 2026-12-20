// 총기 커스텀: 부착물 정의 · 능력치 반영 · 3D 부착물 메시
import * as THREE from 'three';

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
const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
const cyl = (r1, r2, h, m, n = 14) => { const g = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, n), m); g.rotation.x = Math.PI / 2; return g; };
const COLORS = { black: 0x1b1c1e, tan: 0xb59a72, od: 0x5b6243, gray: 0x6d7073 };

export function attachMods(gun, wid, mods) {
  if (!gun || !gun.userData.v2) return;
  const ud = gun.userData; if (ud.modG) gun.remove(ud.modG);
  const g = new THREE.Group(); g.name = 'mods'; ud.modG = g; gun.add(g);
  const md = { ...DEF_MODS, ...(mods || {}) }, F = FIT[wid] || FIT.mk18, mz = ud.mz || 0.5;
  const blk = mat('blk', 0x18191b, 0.5, 0.55); // 부착물은 실제처럼 무광 블랙 (도색은 총 본체만)
  const dark = mat('dark', 0x202224, 0.62, 0.45), glass = mat('glass', 0x355f73, 0.08, 0.9), red = mat('red', 0xff3020, 0.4, 0), lensM = mat('lens', 0xe8f0ff, 0.05, 0.2);
  gun.traverse((o) => { if (o.isMesh && o.material && /optic/i.test(o.material.name || '')) o.visible = false; }); // 모델 기본 ACOG는 숨기고 슬롯으로 교체
  const [ry, rz] = F.rail;
  const rail = (len) => { const r = box(0.022, 0.008, len, dark); r.position.y = 0.004; return r; };
  if (md.optic === 'reddot') { const o = new THREE.Group(); o.add(rail(0.05)); const bs = box(0.026, 0.016, 0.045, blk); bs.position.y = 0.016; o.add(bs); const t = cyl(0.016, 0.016, 0.05, blk, 18); t.position.y = 0.036; o.add(t); const l = cyl(0.012, 0.012, 0.052, glass, 18); l.position.y = 0.036; o.add(l); o.position.set(0, ry, rz); g.add(o); }
  if (md.optic === 'holo') { const o = new THREE.Group(); o.add(rail(0.09)); const b = box(0.034, 0.018, 0.09, blk); b.position.y = 0.017; o.add(b); for (const z of [0.038, -0.028]) { const h = box(0.036, 0.042, 0.01, blk); h.position.set(0, 0.046, z); o.add(h); } const gl = box(0.028, 0.03, 0.002, glass); gl.position.set(0, 0.047, 0.038); o.add(gl); const tp = box(0.036, 0.006, 0.076, blk); tp.position.set(0, 0.07, 0.005); o.add(tp); o.position.set(0, ry, rz); g.add(o); }
  if (md.optic === 'x25') { const o = new THREE.Group(); o.add(rail(0.07)); for (const z of [-0.035, 0.035]) { const ri = box(0.026, 0.028, 0.014, blk); ri.position.set(0, 0.018, z); o.add(ri); } const b = cyl(0.015, 0.015, 0.15, blk, 20); b.position.y = 0.045; o.add(b); const f = cyl(0.021, 0.016, 0.04, blk, 20); f.position.set(0, 0.045, 0.085); o.add(f); const e = cyl(0.016, 0.019, 0.035, blk, 20); e.position.set(0, 0.045, -0.08); o.add(e); const fl = cyl(0.018, 0.018, 0.002, glass, 20); fl.position.set(0, 0.045, 0.106); o.add(fl); const tu = cyl(0.008, 0.008, 0.022, dark, 10); tu.rotation.x = 0; tu.position.set(0, 0.066, 0); o.add(tu); o.position.set(0, ry, rz); g.add(o); }
  if (md.muzzle === 'supp') { const s = cyl(0.019, 0.019, 0.17, dark, 20); s.position.set(0, F.bore, mz + 0.083); g.add(s); const c = cyl(0.0195, 0.0195, 0.012, blk, 20); c.position.set(0, F.bore, mz + 0.004); g.add(c); }
  if (md.muzzle === 'comp') { const c = cyl(0.013, 0.013, 0.05, blk, 8); c.position.set(0, F.bore, mz + 0.022); g.add(c); }
  if (md.grip !== 'none' && !F.noGrip) { const z = F.hgz; if (md.grip === 'vert') { const v = cyl(0.013, 0.015, 0.08, blk, 14); v.rotation.x = 0; v.position.set(0, F.hg - 0.04, z); g.add(v); const cl = box(0.022, 0.01, 0.03, dark); cl.position.set(0, F.hg - 0.003, z); g.add(cl); } else { const a = box(0.022, 0.026, 0.07, blk); a.rotation.x = -0.5; a.position.set(0, F.hg - 0.012, z - 0.02); g.add(a); } }
  if (md.laser !== 'none') { const o = new THREE.Group(); o.position.set(-F.side - 0.013, F.bore - 0.006, (F.hgz || 0.25) + 0.05); g.add(o);
    if (md.laser !== 'light') { const b = box(0.02, 0.026, 0.052, md.laser === 'combo' ? blk : mat('peq', 0x8a7c5e, 0.7, 0.1)); o.add(b); const e = box(0.006, 0.006, 0.002, red); e.position.set(0, 0.006, 0.027); o.add(e); }
    if (md.laser !== 'laser') { const yy = md.laser === 'combo' ? -0.028 : 0; const l = cyl(0.012, 0.012, 0.085, blk, 16); l.position.set(0, yy, 0.005); o.add(l); const hd = cyl(0.015, 0.015, 0.02, blk, 16); hd.position.set(0, yy, 0.045); o.add(hd); const lens = cyl(0.013, 0.013, 0.002, lensM, 16); lens.position.set(0, yy, 0.056); o.add(lens); } }
  if (md.mag === 'ext') { const [my, mzz] = F.mag; if (wid === 'm870') { const t = cyl(0.013, 0.013, 0.09, blk, 14); t.position.set(0, my, mz + 0.02); g.add(t); } else { const e = box(0.03, 0.05, 0.066, blk); e.position.set(0, my - 0.022, mzz); e.rotation.x = wid === 'mp7' ? 0 : 0.1; g.add(e); const pl = box(0.034, 0.008, 0.07, dark); pl.position.set(0, my - 0.05, mzz + (wid === 'mp7' ? 0 : 0.003)); pl.rotation.x = e.rotation.x; g.add(pl); } }
  tint(gun, md.color);
}
function tint(gun, col) { // 총 본체 도색(세라코트 느낌): 원본 재질 복제 후 색 곱 — 탄·유리·광학 부품은 제외
  const ud = gun.userData;
  gun.traverse((o) => { if (!o.isMesh || (ud.modG && isIn(o, ud.modG))) return;
    if (!o.userData.m0) o.userData.m0 = o.material; const m0 = o.userData.m0;
    if (col === 'black' || /bullet|optic|glass|sight/i.test(m0.name || '')) { o.material = m0; return; }
    if (o.userData.mtc !== col) { // 검은 텍스처는 곱셈으로 색이 안 나오므로: 원본 명암(디테일)만 살리고 색은 도색으로 교체
      const m = m0.clone(), tc = new THREE.Color(COLORS[col]); m.metalness = Math.min(m.metalness ?? 0.5, 0.3); m.roughness = Math.max(m.roughness ?? 0.5, 0.55);
      m.onBeforeCompile = (sh) => { sh.uniforms.uTint = { value: tc }; sh.fragmentShader = 'uniform vec3 uTint;\n' + sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n{ float lu = dot(diffuseColor.rgb, vec3(0.299,0.587,0.114)); diffuseColor.rgb = mix(diffuseColor.rgb, uTint * (0.32 + 1.25 * lu), 0.82); }'); };
      m.customProgramCacheKey = () => 'guntint'; o.userData.mt = m; o.userData.mtc = col; }
    o.material = o.userData.mt; });
}
function isIn(o, p) { for (let x = o; x; x = x.parent) if (x === p) return true; return false; }
