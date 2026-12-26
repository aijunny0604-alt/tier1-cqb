// 실제 장비 기반 총기 부품: 불러오기 · 재질(코팅 마모·도색) · 조립. 좌표: x=총구 방향, y=위, z=오른쪽, 원점=권총손잡이, 미터
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { injectGI } from './gi.js';
import { splitGeo, addPiece } from './action.js';

export const PARTS = {}; // 이름 → { BODY|HG|STOCK|GRIP|MAG: { o: 형상, g: 유리, bb } }
export const PART_FILES = ['mk18', 'hk416a5', 'marsl', 'mpx', 'm1014', 'holo', 'mag3', 'acog', 'rds', 'lpvo', 'peq', 'wlight', 'supk', 'supp', 'comp', 'mbusf', 'mbusr', 'pmag', 'vgrip', 'mlok', 'prs', 'ga2', 'gmoe', 'gergo', 'gskel'];
const f32 = (a) => { const k = a.itemSize, n = a.count, r = new Float32Array(n * k); for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) r[i * k + j] = a.getComponent(i, j); return new THREE.BufferAttribute(r, k); };
export async function loadParts(gl, base) {
  await Promise.all(PART_FILES.map((n) => gl.loadAsync(`${base}models/v2/mods/${n}.glb`).then((g) => {
    const P = PARTS[n] = {}; g.scene.updateMatrixWorld(true);
    g.scene.traverse((o) => { if (!o.isMesh) return; let q = o; while (q && !/^(BODY|HG|STOCK|GRIP|MAG)/.test(q.name)) q = q.parent; const k = q ? q.name.match(/^[A-Z]+/)[0] : 'BODY', src = o.geometry, geo = new THREE.BufferGeometry(); // 압축된 정점을 풀어 미터 단위로 굽는다
      for (const [a, b] of [['position', 'position'], ['normal', 'normal'], ['uv', 'uv'], ['color', 'aV']]) if (src.attributes[a]) geo.setAttribute(b, f32(src.attributes[a])); geo.setIndex(new THREE.BufferAttribute(src.attributes.position.count > 65535 ? Uint32Array.from(src.index.array) : Uint16Array.from(src.index.array), 1)); geo.applyMatrix4(o.matrixWorld);
      const S = P[k] || (P[k] = { bb: new THREE.Box3() }); geo.computeBoundingBox(); geo.computeBoundingSphere(); S.bb.union(geo.boundingBox);
      if (/glass/.test(o.material.name)) S.g = geo; else { S.o = geo; S.m = /gunv/.test(o.material.name) ? gunv : o.material; if (S.m !== gunv && !S.m.userData.ok) { S.m.userData.ok = 1; S.m.envMapIntensity = 0.7; S.m.side = THREE.FrontSide; for (const t of [S.m.map, S.m.normalMap, S.m.roughnessMap]) if (t) t.anisotropy = 8; } } });
  }).catch((e) => console.warn('부품 로드 실패', n, e))));
  for (const wid in HOST) { const H = HOST[wid], S = H.f && PARTS[H.f] && PARTS[H.f].BODY; if (!S || S.act) continue; const r = splitGeo(S.o, wid, new THREE.Matrix4().makeRotationY(-Math.PI / 2).multiply(new THREE.Matrix4().makeTranslation(H.o[0], H.o[1], 0))); S.act = r || {}; if (r) S.o = r.rest; } // 노리쇠·장전손잡이를 떼어 따로 움직인다
}
// ───── 재질 ─────
const NOISE = 'float gh(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}\nfloat gn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(gh(i),gh(i+vec3(1,0,0)),f.x),mix(gh(i+vec3(0,1,0)),gh(i+vec3(1,1,0)),f.x),f.y),mix(mix(gh(i+vec3(0,0,1)),gh(i+vec3(1,0,1)),f.x),mix(gh(i+vec3(0,1,1)),gh(i+vec3(1,1,1)),f.x),f.y),f.z);}\n';
const CAMO = 'vec3 camoC(vec3 p){float a=gn(p*vec3(21.,34.,20.)+3.)+.35*gn(p*vec3(70.,95.,70.)),b=gn(p*vec3(26.,40.,26.)+19.)+.3*gn(p*vec3(80.,110.,80.)+7.);vec3 c=vec3(.33,.25,.155);if(a>.78)c=vec3(.105,.125,.06);if(b>.84)c=vec3(.085,.055,.035);return c;}\n';
export const COLORS = { black: 0x1b1c1e, tan: 0xa88d66, od: 0x565d3f, gray: 0x6d7073, camo: 0xffffff };
const gunv = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 1, envMapIntensity: 0.8 }); gunv.name = 'gunv'; // 정점색: r=틈새 그늘, g=모서리 마모, a=재질 번호(알루미늄·폴리머·고무·강철)
function hookV(m, col) {
  const cm = col === 'camo', on = col && col !== 'black' && col !== 'orig';
  m.onBeforeCompile = (sh) => { injectGI(sh); sh.uniforms.uTint = { value: new THREE.Color(COLORS[col] || 0) };
    sh.vertexShader = 'attribute vec4 aV; varying vec4 vV; varying vec3 vOP;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vV=aV; vOP=position;');
    sh.fragmentShader = 'varying vec4 vV; varying vec3 vOP; uniform vec3 uTint; float gR, gM, gS;\n' + NOISE + CAMO + sh.fragmentShader.replace('#include <map_fragment>', `
      float gi=floor(vV.a*3.+.5), gf=clamp(1.6-fwidth(vOP.x)*1800.,0.,1.), n1=gn(vOP*vec3(60.,90.,90.)), n2=mix(.5,gn(vOP*900.),gf);
      vec3 gb= gi<.5?vec3(.026,.027,.030):gi<1.5?vec3(.017,.017,.018):gi<2.5?vec3(.010):vec3(.036,.036,.039);
      gR= gi<.5?.56:gi<1.5?.84:gi<2.5?.92:.42; gM= gi<.5?.35:gi<2.5?0.:.6;
      ${on ? `if(gi<2.5){ vec3 tc=${cm ? 'camoC(vOP)' : 'uTint'}; gb=tc*(gi>1.5?.62:gi>.5?.82:.95)*(.86+.22*n1); gM*=.15; gR=max(gR,.6); }` : ''}
      float ew=smoothstep(.10,.55,vV.g+(n1-.5)*.34); vec3 wc=${on ? 'mix(gb*.45,vec3(.10,.10,.105),.5)' : '(gi<.5?vec3(.105,.105,.11):gb*1.7)'}; gb=mix(gb,wc,ew*(gi<.5?.62:gi<2.5?.1:.3)); gR=mix(gR,gR*.72,ew);
      gb*=mix(.38,1.,vV.r)*(1.-.35*vV.b); gR=clamp(gR+(n2-.5)*.16+(n1-.5)*.14,.12,1.); { vec3 dn=fwidth(normalize(vNormal)); gR=mix(gR,1.,clamp(dot(dn,dn)*1.6,0.,.85)); } gS=mix(.18,1.,vV.r*vV.r)*(gi<.5?.85:gi<2.5?.5:1.); diffuseColor.rgb=gb;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gR;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=gM;')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.specularColor*=gS; material.specularF90*=gS;') // 틈새·폴리머는 덜 번쩍인다
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n { vec3 e=vec3(.0006,0.,0.); vec3 q=vOP*vec3(1.); float c0=gn(q*1100.); normal=normalize(normal+(vec3(gn((q+e.xyy)*1100.),gn((q+e.yxy)*1100.),gn((q+e.yyx)*1100.))-c0)*(gi>.5&&gi<2.5?.13:.05)*gf); }'); };
  m.customProgramCacheKey = () => 'gunv2' + (on ? (cm ? 'c' : 't') : '');
}
hookV(gunv, 'black');
const skins = new Map();
export function skin(m, col) { // 도색(세라코트·위장 스프레이). black/orig = 원래 마감
  if (!col || col === 'orig' || (m === gunv && col === 'black')) return m; const k = m.uuid + col; if (skins.has(k)) return skins.get(k); let r;
  if (m === gunv) { r = m.clone(); r.userData = {}; hookV(r, col); }
  else { r = m.clone(); const c = new THREE.Color(COLORS[col]), cm = col === 'camo', bl = col === 'black'; r.metalness = bl ? 0.6 : 0.25;
    r.onBeforeCompile = (sh) => { injectGI(sh); sh.uniforms.uTint = { value: c }; sh.vertexShader = 'varying vec3 vOP;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vOP=position;');
      sh.fragmentShader = 'uniform vec3 uTint; varying vec3 vOP;\n' + NOISE + CAMO + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>\n{ float lu=dot(diffuseColor.rgb,vec3(.299,.587,.114)); ${bl ? 'diffuseColor.rgb=mix(vec3(lu),diffuseColor.rgb,.1)*min(1.,.05/max(lu,.02))*(.55+1.6*lu);' : `vec3 tc=${cm ? 'camoC(vOP)' : 'uTint'}; float d=clamp(lu*7.,0.,1.); diffuseColor.rgb=mix(diffuseColor.rgb,tc*(.5+.55*d),.88);`} }`); };
    r.customProgramCacheKey = () => 'modskin' + (bl ? 'b' : cm ? 'c' : 't'); }
  skins.set(k, r); return r;
}
const glassM = new THREE.MeshStandardMaterial({ color: 0x1a2c30, roughness: 0.06, metalness: 0.2, transparent: true, opacity: 0.42, envMapIntensity: 1.4, depthWrite: false }); glassM.name = 'lens';
const redM = new THREE.MeshBasicMaterial({ color: 0xff3a22, toneMapped: false }), lampM = new THREE.MeshStandardMaterial({ color: 0xeef4ff, roughness: 0.1, metalness: 0.4, emissive: 0xf2f6ff, emissiveIntensity: 0 }); export const lampOn = (k) => { lampM.emissiveIntensity = 1.6 * k; };
// ───── 총별 기준점 ─────
// f=파일, o=원점 이동, rail=상부 레일 윗면, bore=총열 중심, rx=[뒤,앞] 광학 장착 구간, hx=총열덮개 뒤·앞, hb=총열덮개 아랫면, hw=반폭, mz=총구, g=권총손잡이 [x,y], s=개머리판 관 [x,y], mg=탄창 삽입구 [x,y]
export const HOST = {
  mk18: { f: 'mk18', o: [0, 0], rail: 0.152, bore: 0.117, rx: [-0.03, 0.16], hx: [0.194, 0.551], hb: 0.081, hw: 0.041, mz: 0.598, g: [0.022, 0.028], s: [-0.059, 0.11], mg: [0.146, 0.035], std: { hg: 'ris', stock: 'dd', pgrip: 'dd', mag: 'own' } },
  hk416: { f: 'hk416a5', o: [0, 0], rail: 0.147, bore: 0.11, rx: [-0.02, 0.15], hx: [0.1765, 0.451], hb: 0.072, hw: 0.027, mz: 0.509, g: [0.03, 0.028], s: [-0.021, 0.105], mg: [0.13, 0.045], std: { hg: 'quad', stock: 'slim', pgrip: 'hk', mag: 'pmag' } },
  marsl: { f: 'marsl', o: [0.19, 0.03], rail: 0.149, bore: 0.112, rx: [-0.02, 0.15], hx: [0.17, 0.46], hb: 0.078, hw: 0.034, mz: 0.649, g: [0.025, 0.03], s: [-0.036, 0.11], mg: [0.13, 0.04], std: { hg: null, stock: 'sopmod', pgrip: 'lmt', mag: 'own' } },
  mpx: { f: 'mpx', o: [0.06, 0.0], rail: 0.098, bore: 0.07, rx: [-0.02, 0.12], hx: [0.17, 0.31], hb: 0.03, hw: 0.03, mz: 0.37, std: {} },
  m1014: { f: 'm1014', o: [0.17, 0.03], rail: 0.108, bore: 0.09, rx: [-0.01, 0.1], hx: [0.2, 0.5], hb: 0.05, hw: 0.024, mz: 0.66, std: {} },
  // 기존 모델에 부착물만 얹는 총
  mp7: { rail: 0.12, bore: 0.065, rx: [-0.04, 0.06], hx: [0.06, 0.17], hb: 0.034, hw: 0.026, mz: 0.283 },
  m870: { rail: 0.114, bore: 0.1, rx: [-0.01, 0.1], hx: [0.3, 0.46], hb: 0.06, hw: 0.024, mz: 0.658 },
};
// 교체 부품의 원본 기준점(그 부품 파일 좌표): 총열덮개 [뒤 x, 윗면 y, 아랫면 y, 길이], 손잡이·개머리판·탄창 [x, y]
const HGS = { ris: ['mk18', 'HG'], quad: ['hk416a5', 'HG'], mlok: ['mlok', 'BODY'] };
const GRS = { dd: ['mk18', 'GRIP', 0.022, 0.028], hk: ['hk416a5', 'GRIP', 0.03, 0.028], lmt: ['marsl', 'GRIP', -0.165, 0.0], a2: ['ga2', 'BODY', 0.036, -0.02], moe: ['gmoe', 'BODY', 0.036, -0.02], ergo: ['gergo', 'BODY', 0.036, -0.02], skel: ['gskel', 'BODY', 0.03, -0.026] };
const STS = { dd: ['mk18', 'STOCK', -0.059, 0.11], slim: ['hk416a5', 'STOCK', -0.021, 0.105], sopmod: ['marsl', 'STOCK', -0.226, 0.08], prs: ['prs', 'BODY', 0.128, 0.035] };
export const LAB = { HOST, HGS, GRS, STS }; // 조정용
// 도트 사이트 받침: 가운데를 파낸 기둥형 마운트 + 레일 집게 + 육각 볼트
const boltM = new THREE.MeshStandardMaterial({ color: 0x3a3b3d, roughness: 0.32, metalness: 0.85 }); let RIS = null; const PADG = new RoundedBoxGeometry(0.046, 0.0065, 0.013, 2, 0.0025);
function riser() {
  if (RIS) return RIS; const L = 0.046, S = new THREE.Shape(); S.moveTo(-L / 2, 0); S.lineTo(L / 2, 0); S.lineTo(L / 2, 0.0045); S.lineTo(L / 2 - 0.005, 0.0075); S.lineTo(L / 2 - 0.003, 0.0165); S.lineTo(L / 2, 0.019); S.lineTo(L / 2 - 0.001, 0.02); S.lineTo(-L / 2 + 0.001, 0.02); S.lineTo(-L / 2, 0.019); S.lineTo(-L / 2 + 0.003, 0.0165); S.lineTo(-L / 2 + 0.005, 0.0075); S.lineTo(-L / 2, 0.0045);
  for (const [a, b] of [[-0.0145, -0.002], [0.002, 0.0145]]) { const h = new THREE.Path(); h.moveTo(a + 0.002, 0.0065); h.lineTo(b - 0.002, 0.0065); h.lineTo(b, 0.0085); h.lineTo(b, 0.0135); h.lineTo(b - 0.002, 0.0155); h.lineTo(a + 0.002, 0.0155); h.lineTo(a, 0.0135); h.lineTo(a, 0.0085); S.holes.push(h); }
  const g = new THREE.ExtrudeGeometry(S, { depth: 0.0185, bevelEnabled: true, bevelSize: 0.0009, bevelThickness: 0.0009, bevelSegments: 2 }).translate(0, 0, -0.00925); const jaw = new THREE.BoxGeometry(0.04, 0.0085, 0.0042).translate(0, -0.001, 0.0128), jaw2 = new THREE.BoxGeometry(0.046, 0.006, 0.003).translate(0, -0.0005, -0.0112), B = [];
  for (const x of [-0.011, 0.011]) B.push(new THREE.CylinderGeometry(0.0034, 0.0034, 0.0035, 6).rotateX(Math.PI / 2).translate(x, 0, 0.0162)); RIS = [[g, 1], [jaw, 1], [jaw2, 1], ...B.map((b) => [b, 0])]; return RIS;
}
// 레이저에서 총열덮개 위로 이어지는 압력 스위치와 전선
const cableM = new THREE.MeshStandardMaterial({ color: 0x121314, roughness: 0.75, metalness: 0 });
function cable(pts, r = 0.0013) { return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 22, r, 6); }
export function buildParts(gun, wid, md) { // 총 전체를 부품으로 조립. gun: 바깥 그룹(+Z 총구)
  const H = HOST[wid], ud = gun.userData; let C = ud.C; if (!C) { C = ud.C = new THREE.Group(); C.rotation.y = -Math.PI / 2; gun.add(C); } for (const c of [...C.children]) C.remove(c);
  const bc = md.color, pc = md.pcolor, slots = ud.slots = {}; ud.act = []; C.updateMatrix();
  const put = (file, part, x, y, z, o = {}) => { const S = PARTS[file] && PARTS[file][part]; if (!S) return null; const G = new THREE.Group(); G.position.set(x, y, z || 0); if (o.rx) G.rotation.x = o.rx; if (o.rz) G.rotation.z = o.rz; if (o.s) G.scale.set(...o.s); const m = new THREE.Mesh(S.o, skin(S.m, o.col)); m.castShadow = m.receiveShadow = true; G.add(m); if (S.g) { const q = new THREE.Mesh(S.g, glassM); q.userData.noLod = true; q.renderOrder = 2; G.add(q); } if (o.slot) { (slots[o.slot] || (slots[o.slot] = [])).push(G); } C.add(G); G.userData.bb = S.bb; return G; };
  const prop = (geo, mat, x, y, z, slot) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.userData.noLod = true; C.add(m); return m; };
  let hb = H.hb, hf = H.hx[1], hw = H.hw; const std = H.std || {}, own = !!H.f, pick = (k, v) => (!v || v === 'std' ? std[k] : v);
  if (own) {
    const BG = put(H.f, 'BODY', H.o[0], H.o[1], 0, { col: bc, slot: 'color' }), BS = PARTS[H.f] && PARTS[H.f].BODY; if (BG) { BG.updateMatrix(); const pm = C.matrix.clone().multiply(BG.matrix); for (const k of ['bolt', 'ch', 'cover']) if (BS.act && BS.act[k]) { const m = new THREE.Mesh(BS.act[k], skin(BS.m, k === 'bolt' ? 'orig' : bc)); m.castShadow = m.receiveShadow = true; m.userData.noLod = true; BG.add(m); addPiece(ud, m, k, pm); } }
    if (wid === 'mk18') { const m = prop(carrier(), carM, 0.133, H.bore - 0.004, 0.003); addPiece(ud, m, 'bolt', C.matrix); prop(liner(), cableM, 0.132, 0.1, -0.0105); } // 이 모델에는 노리쇠가 없어 배출구 안쪽에 만들어 넣는다
    const hg = pick('hg', md.hg); if (hg) { const [f, p] = HGS[hg], b = PARTS[f]?.[p]?.bb; if (b) { const len = b.max.x - b.min.x, mx = H.mz - 0.045 - H.hx[0], s = Math.min(1, mx / len); put(f, p, H.hx[0] - (hg === 'ris' && wid !== 'mk18' ? 0.01 : 0) - b.min.x * s, H.rail - b.max.y, 0, { col: bc, slot: 'hg', s: [s, 1, 1] }); hb = H.rail - (b.max.y - b.min.y) + (hg === 'mlok' ? 0.011 : 0); hf = H.hx[0] + len * s; hw = (b.max.z - b.min.z) / 2; } }
    const gr = pick('pgrip', md.pgrip); if (gr) { const [f, p, x, y] = GRS[gr]; put(f, p, H.g[0] - x, H.g[1] - y, 0, { col: pc, slot: 'pgrip' }); }
    const st = pick('stock', md.stock); if (st) { const [f, p, x, y] = STS[st]; put(f, p, H.s[0] - x, H.s[1] - y, 0, { col: pc, slot: 'stock' }); }
    const mg = md.mag === 'ext' ? 'ext' : pick('mag', md.mag); if (mg) { const G = mg === 'own' ? put(H.f, 'MAG', H.o[0], H.o[1], 0, { col: pc, slot: 'mag' }) : put('pmag', 'BODY', H.mg[0], H.mg[1], 0, { col: pc, slot: 'mag', s: mg === 'ext' ? [1.02, 1.26, 1.05] : null }); if (G) G.children[0].name = 'MAG'; }
  }
  // 조준경: 기계식은 앞뒤 가늠자, 확대경은 홀로 뒤
  const ry = H.rail - 0.005, mid = (H.rx[0] + H.rx[1]) / 2;
  if (md.optic === 'iron') { if (own && wid !== 'mpx' && wid !== 'm1014') { put('mbusr', 'BODY', H.rx[0] + 0.002, ry, 0, { col: pc === 'orig' ? 'black' : pc, slot: 'optic' }); put('mbusf', 'BODY', hf - 0.024, ry, 0, { col: pc === 'orig' ? 'black' : pc, slot: 'optic' }); } }
  else if (md.optic === 'reddot') { const r = 0.02; riser().forEach(([g, mt]) => { const q = prop(g, mt ? skin(gunBox, bc) : boltM, mid + 0.02, ry + 0.003, 0); q.castShadow = true; }); put('rds', 'BODY', mid + 0.02, ry + r + 0.002, 0, { slot: 'optic', s: [1.12, 1.12, 1.12] }); prop(dotG, redM, mid + 0.034, ry + r + 0.026, 0); }
  else if (md.optic === 'holo') { put('holo', 'BODY', mid + 0.02, ry, 0, { slot: 'optic' }); prop(ringG, redM, mid - 0.002, ry + 0.052, 0).rotation.y = Math.PI / 2; prop(dotG, redM, mid - 0.002, ry + 0.052, 0); }
  else if (md.optic === 'holo3') { put('holo', 'BODY', H.rx[1] - 0.028, ry, 0, { slot: 'optic' }); prop(ringG, redM, H.rx[1] - 0.05, ry + 0.052, 0).rotation.y = Math.PI / 2; put('mag3', 'BODY', H.rx[1] - 0.132, ry - 0.008, 0, { slot: 'optic' }); }
  else if (md.optic === 'x25') put('acog', 'BODY', mid + 0.01, ry, 0, { slot: 'optic' });
  else if (md.optic === 'lpvo') put('lpvo', 'BODY', mid + 0.005, ry, 0, { slot: 'optic' });
  // 총구
  let mz = H.mz; if (md.muzzle === 'supp') { put('supp', 'BODY', mz - 0.05, H.bore, 0, { slot: 'muzzle' }); mz += 0.113; } else if (md.muzzle === 'suppk') { put('supk', 'BODY', mz - 0.05, H.bore, 0, { slot: 'muzzle' }); mz += 0.078; } else if (md.muzzle === 'comp') { put('comp', 'BODY', mz - 0.05, H.bore, 0, { slot: 'muzzle', s: [1.05, 1.12, 1.12] }); mz += 0.01; }
  // 앞 손잡이
  let hold = null; const gx = Math.min(hf - 0.1, H.hx[0] + 0.14); if (md.grip === 'vert') { put('vgrip', 'BODY', gx, hb + 0.004, 0, { slot: 'grip', col: pc === 'orig' ? null : pc }); hold = [gx, hb - 0.052]; } else if (md.grip === 'angle') { const m = new THREE.Mesh(angG(), skin(gunBox, pc)); m.position.set(gx + 0.02, hb + 0.002, 0); m.castShadow = true; C.add(m); slots.grip = [m]; }
  // 레이저·라이트: 표적 지시기는 윗면 앞쪽(기계식 조준기면 오른쪽), 라이트는 왼쪽
  const by = (H.rail + hb) / 2; if (md.laser === 'laser' || md.laser === 'combo') { if (md.optic === 'iron') put('peq', 'BODY', hf - 0.075, by, hw - 0.005, { slot: 'laser', rx: Math.PI / 2 }); else put('peq', 'BODY', hf - 0.065, ry, 0, { slot: 'laser' }); }
  if (md.laser === 'light' || md.laser === 'combo') { const lx = hf - 0.03; put('wlight', 'BODY', lx, by, -hw + 0.004, { slot: 'laser', rx: -Math.PI / 2 }); prop(lampG, lampM, lx + 0.0635, by, -hw - 0.0225).rotation.y = Math.PI / 2; }
  if (own && md.laser !== 'none' && hf - H.hx[0] > 0.14) { const lz = md.laser === 'light', x0 = lz ? hf - 0.075 : md.optic === 'iron' ? hf - 0.12 : hf - 0.105, y0 = lz ? by : md.optic === 'iron' ? by : ry + 0.014, z0 = lz ? -hw - 0.012 : md.optic === 'iron' ? hw + 0.012 : -0.012, sx = Math.max(H.hx[0] + 0.05, x0 - 0.085), sz = -hw * 0.62; // 스위치는 왼손 엄지 자리
    const q = prop(cable([[x0, y0, z0], [x0 - 0.018, y0 + 0.006, z0 * 1.12], [x0 - 0.04, ry + 0.004, (z0 + sz) / 2 - 0.004], [sx + 0.03, ry + 0.001, sz - 0.001], [sx + 0.02, ry - 0.0015, sz]]), cableM, 0, 0, 0); q.castShadow = true; const pd = prop(PADG, cableM, sx, ry - 0.0005, sz); pd.castShadow = true; }
  ud.mz = mz; ud.boreY = H.bore; ud.hold = hold; ud.hgb = hb;
  ud.hgd = { x0: H.hx[0], x1: hf, top: H.rail, bot: hb, hw };
  ud.host = H;
}
const carM = new THREE.MeshStandardMaterial({ color: 0x55575a, roughness: 0.4, metalness: 0.6 });
let _lin = null; function liner() { return _lin || (_lin = new THREE.PlaneGeometry(0.1, 0.056)); }
let _car = null; function carrier() { return _car || (_car = new THREE.CylinderGeometry(0.0112, 0.0112, 0.096, 20).rotateZ(Math.PI / 2)); }
const gunBox = new THREE.MeshStandardMaterial({ color: 0x17181a, roughness: 0.6, metalness: 0.3 }), dotG = new THREE.SphereGeometry(0.0007, 8, 6), ringG = new THREE.TorusGeometry(0.0052, 0.00022, 5, 32), lampG = new THREE.CircleGeometry(0.0125, 24);
let _ang = null; function angG() { if (_ang) return _ang; const s = new THREE.Shape(); s.moveTo(-0.05, 0); s.lineTo(0.045, 0); s.quadraticCurveTo(0.05, -0.006, 0.036, -0.012); s.quadraticCurveTo(0, -0.017, -0.02, -0.036); s.quadraticCurveTo(-0.032, -0.044, -0.042, -0.036); s.quadraticCurveTo(-0.048, -0.02, -0.05, 0); _ang = new THREE.ExtrudeGeometry(s, { depth: 0.018, bevelEnabled: true, bevelSize: 0.003, bevelThickness: 0.004, bevelSegments: 4, curveSegments: 16 }).translate(0, -0.003, -0.009); return _ang; }

// 무기고 안내선용: 부착 위치(조립 좌표). 비어 있는 자리도 돌려준다
const _bb = new THREE.Box3();
export function slotAnchor(gun, k, out) {
  const ud = gun.userData, H = ud.host; if (!H || !ud.C) return null; const L = ud.slots[k]; if (k === 'color' || k === 'pcolor') return null;
  if (L && L.length && L[0].userData.bb) { const G = L[0]; _bb.copy(G.userData.bb).getCenter(out); if (k === 'hg') out.x = _bb.min.x + 0.05; G.updateMatrix(); out.applyMatrix4(G.matrix); }
  else if (k === 'muzzle') out.set(H.mz - 0.01, H.bore, 0); else if (k === 'optic') out.set((H.rx[0] + H.rx[1]) / 2, H.rail + 0.01, 0); else if (k === 'grip') out.set(H.hx[0] + 0.14, ud.hgb, 0); else if (k === 'laser') out.set(ud.mz ? H.hx[1] - 0.05 : 0.3, H.rail, 0); else if (k === 'mag') out.set(H.mg ? H.mg[0] : 0.1, 0.0, 0); else return null;
  return ud.C.localToWorld(out);
}
