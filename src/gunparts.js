// 실제 장비 기반 총기 부품: 불러오기 · 재질(코팅 마모·도색) · 조립. 좌표: x=총구 방향, y=위, z=오른쪽, 원점=권총손잡이, 미터
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { injectGI } from './gi.js';
import { splitGeo, addPiece } from './action.js';
import { KHOST, KIT_FILES, BARREL, BRL, KHG, KGR, KST, KADJ, KMG, KCV, CRAIL, KMZ, KOP, KGP, FAM } from './gunkit.js';

export const PARTS = {}; // 이름 → { BODY|HG|STOCK|GRIP|MAG: { o: 형상, g: 유리, bb } }
export const PART_FILES = ['mk18', 'hk416a5', 'marsl', 'mpx', 'm1014', 'holo', 'mag3', 'acog', 'rds', 'lpvo', 'peq', 'wlight', 'supk', 'supp', 'comp', 'mbusf', 'mbusr', 'pmag', 'vgrip', 'mlok', 'prs', 'ga2', 'gmoe', 'gergo', 'gskel'];
const f32 = (a) => { const k = a.itemSize, n = a.count, r = new Float32Array(n * k); for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) r[i * k + j] = a.getComponent(i, j); return new THREE.BufferAttribute(r, k); };
const late = new Set(); let kitP = null; // 새 부품은 첫 화면을 늦추지 않게 뒤에서 받고, 그 전에 조립된 총은 다 받은 뒤 다시 조립한다
export const kitReady = () => kitP;
export async function loadParts(gl, base) {
  await loadSet(gl, base, PART_FILES); kitP = loadSet(gl, base, KIT_FILES).then(() => { const L = [...late]; late.clear(); kitP = null; for (const f of L) { try { f(); } catch (e) { console.warn('부품 다시 조립', e); } } });
}
export const whenKit = (f) => { if (kitP) late.add(f); };
async function loadSet(gl, base, files) {
  await Promise.all(files.map((n) => gl.loadAsync(`${base}models/v2/mods/${n}.glb`).then((g) => {
    const P = PARTS[n] = {}; g.scene.updateMatrixWorld(true);
    g.scene.traverse((o) => { if (!o.isMesh) return; let q = o; while (q && !/^(BODY|HG|STOCK|GRIP|MAG|COVER|BOLT|MZ|VG|SUP)/.test(q.name)) q = q.parent; const k = q ? q.name.match(/^[A-Z]+/)[0] : 'BODY', src = o.geometry, geo = new THREE.BufferGeometry(); // 압축된 정점을 풀어 미터 단위로 굽는다
      for (const [a, b] of [['position', 'position'], ['normal', 'normal'], ['uv', 'uv'], ['color', 'aV']]) if (src.attributes[a]) geo.setAttribute(b, f32(src.attributes[a])); geo.setIndex(new THREE.BufferAttribute(src.attributes.position.count > 65535 ? Uint32Array.from(src.index.array) : Uint16Array.from(src.index.array), 1)); geo.applyMatrix4(o.matrixWorld); if (n === 'mk18' && k === 'GRIP') { const p = geo.attributes.position, s = geo.index.array; geo.setIndex([...s].filter((_, i) => Math.min(...[0, 1, 2].map((j) => p.getX(s[i - (i % 3) + j]))) < 0.028)); }
      const S = P[k] || (P[k] = { bb: new THREE.Box3() }); geo.computeBoundingBox(); geo.computeBoundingSphere(); S.bb.union(geo.boundingBox);
      if (/glass/.test(o.material.name)) S.g = geo; else { S.o = geo; S.m = /gunv/.test(o.material.name) ? gunv : o.material; if (S.m !== gunv && !S.m.userData.ok) { S.m.userData.ok = 1; S.m.envMapIntensity = 0.7; S.m.side = n === 'mk18' ? THREE.DoubleSide : THREE.FrontSide; for (const t of [S.m.map, S.m.normalMap, S.m.roughnessMap]) if (t) t.anisotropy = 8; } } });
  }).catch((e) => console.warn('부품 로드 실패', n, e))));
  for (const wid in HOST) { const H = HOST[wid], S = H.f && files.includes(H.f) && PARTS[H.f] && PARTS[H.f].BODY; if (!S || S.act) continue; const r = splitGeo(S.o, wid, new THREE.Matrix4().makeRotationY(-Math.PI / 2).multiply(new THREE.Matrix4().makeTranslation(H.o[0], H.o[1], 0))); S.act = r || {}; if (r) S.o = r.rest; } // 노리쇠·장전손잡이를 떼어 따로 움직인다
}
// ───── 재질 ─────
const NOISE = 'float gh(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}\nfloat gn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(gh(i),gh(i+vec3(1,0,0)),f.x),mix(gh(i+vec3(0,1,0)),gh(i+vec3(1,1,0)),f.x),f.y),mix(mix(gh(i+vec3(0,0,1)),gh(i+vec3(1,0,1)),f.x),mix(gh(i+vec3(0,1,1)),gh(i+vec3(1,1,1)),f.x),f.y),f.z);}\n';
const CAMO = 'vec3 camoC(vec3 p){float a=gn(p*vec3(21.,34.,20.)+3.)+.35*gn(p*vec3(70.,95.,70.)),b=gn(p*vec3(26.,40.,26.)+19.)+.3*gn(p*vec3(80.,110.,80.)+7.);vec3 c=vec3(.33,.25,.155);if(a>.78)c=vec3(.105,.125,.06);if(b>.84)c=vec3(.085,.055,.035);return c;}\n';
export const COLORS = { black: 0x1b1c1e, tan: 0xa88d66, od: 0x565d3f, gray: 0x6d7073, camo: 0xffffff, bake: 0x3a180a };
const BAKE = 'mix(uTint*.42,mix(uTint*1.1,vec3(.17,.062,.016),smoothstep(.5,.85,gn(vOP*vec3(90.,38.,90.)+9.))),smoothstep(.25,.7,.65*gn(vOP*vec3(75.,26.,80.))+.35*gn(vOP*vec3(230.,90.,230.))))*(.84+.32*gn(vOP*vec3(620.,300.,620.)))'; // 적갈색 수지: 섬유가 눌려 생긴 얼룩
const gunv = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 1, envMapIntensity: 0.8 }); gunv.name = 'gunv'; // 정점색: r=틈새 그늘, g=모서리 마모, a=재질 번호(알루미늄·폴리머·고무·강철)
function hookV(m, col) {
  const cm = col === 'camo', on = col && col !== 'black' && col !== 'orig';
  m.onBeforeCompile = (sh) => { injectGI(sh); sh.uniforms.uTint = { value: new THREE.Color(COLORS[col] || 0) };
    sh.vertexShader = 'attribute vec4 aV; varying vec4 vV; varying vec3 vOP;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vV=aV; vOP=position;');
    sh.fragmentShader = 'varying vec4 vV; varying vec3 vOP; uniform vec3 uTint; float gR, gM, gS;\n' + NOISE + CAMO + sh.fragmentShader.replace('#include <map_fragment>', `
      float gi=floor(vV.a*3.+.5), gf=clamp(1.6-fwidth(vOP.x)*1800.,0.,1.), n1=gn(vOP*vec3(60.,90.,90.)), n2=mix(.5,gn(vOP*900.),gf);
      vec3 gb= gi<.5?vec3(.026,.027,.030):gi<1.5?vec3(.017,.017,.018):gi<2.5?vec3(.010):vec3(.036,.036,.039);
      gR= gi<.5?.56:gi<1.5?.84:gi<2.5?.92:.42; gM= gi<.5?.35:gi<2.5?0.:.6;
      ${on ? `if(gi<2.5){ vec3 tc=${cm ? 'camoC(vOP)' : col === 'bake' ? BAKE : 'uTint'}; gb=tc*(gi>1.5?.4:gi>.5?.5:.56)*(.86+.22*n1); gM*=.15; gR=max(gR,.6); }` : ''}
      float ew=smoothstep(.10,.55,vV.g+(n1-.5)*.34); vec3 wc=${on ? 'mix(gb*.45,vec3(.10,.10,.105),.5)' : '(gi<.5?vec3(.105,.105,.11):gb*1.7)'}; gb=mix(gb,wc,ew*(gi<.5?.62:gi<2.5?.1:.3)); gR=mix(gR,gR*.72,ew);
      gb*=mix(.38,1.,vV.r)*(1.-.35*vV.b); gR=clamp(gR+(n2-.5)*.16+(n1-.5)*.14,.12,1.); { vec3 dn=fwidth(normalize(vNormal)); gR=mix(gR,1.,clamp(dot(dn,dn)*1.6,0.,.85)); } gS=mix(.18,1.,vV.r*vV.r)*(gi<.5?.85:gi<2.5?.5:1.); diffuseColor.rgb=gb;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gR;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=gM;')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.specularColor*=gS; material.specularF90*=gS;') // 틈새·폴리머는 덜 번쩍인다
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n { vec3 e=vec3(.0006,0.,0.); vec3 q=vOP*vec3(1.); float c0=gn(q*1100.); normal=normalize(normal+(vec3(gn((q+e.xyy)*1100.),gn((q+e.yxy)*1100.),gn((q+e.yyx)*1100.))-c0)*(gi>.5&&gi<2.5?.13:.05)*gf); }'); };
  m.customProgramCacheKey = () => 'gunv2' + (on ? (cm ? 'c' : col === 'bake' ? 'k' : 't') : '');
}
hookV(gunv, 'black');
const skins = new Map();
export function skin(m, col) { // 도색(세라코트·위장 스프레이). black/orig = 원래 마감
  if (!col || col === 'orig' || (m === gunv && col === 'black')) return m; const k = m.uuid + col; if (skins.has(k)) return skins.get(k); let r;
  if (m === gunv) { r = m.clone(); r.userData = {}; hookV(r, col); }
  else { r = m.clone(); const c = new THREE.Color(COLORS[col]), cm = col === 'camo', bl = col === 'black'; r.metalness = bl ? 0.6 : 0.25;
    r.onBeforeCompile = (sh) => { injectGI(sh); sh.uniforms.uTint = { value: c }; sh.vertexShader = 'varying vec3 vOP;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vOP=position;');
      sh.fragmentShader = 'uniform vec3 uTint; varying vec3 vOP;\n' + NOISE + CAMO + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>\n{ float lu=dot(diffuseColor.rgb,vec3(.299,.587,.114)); ${bl ? 'diffuseColor.rgb=mix(vec3(lu),diffuseColor.rgb,.1)*min(1.,.05/max(lu,.02))*(.55+1.6*lu);' : `vec3 tc=${cm ? 'camoC(vOP)' : col === 'bake' ? BAKE : 'uTint'}; float d=clamp(lu*7.,0.,1.); diffuseColor.rgb=mix(diffuseColor.rgb,tc*(.5+.55*d),.88);`} }`); };
    r.customProgramCacheKey = () => 'modskin' + (bl ? 'b' : cm ? 'c' : col === 'bake' ? 'k' : 't'); if (col === 'bake') { r.roughness = 0.55; r.metalness = 0; } }
  skins.set(k, r); return r;
}
const glassM = new THREE.MeshStandardMaterial({ color: 0x1a2c30, roughness: 0.06, metalness: 0.2, transparent: true, opacity: 0.42, envMapIntensity: 1.4, depthWrite: false }); glassM.name = 'lens';
const redM = new THREE.MeshBasicMaterial({ color: 0xff3a22, toneMapped: false }), lampM = new THREE.MeshStandardMaterial({ color: 0x8f9aa6, roughness: 0.1, metalness: 0.4, emissive: 0xf2f6ff, emissiveIntensity: 0 }); export const lampOn = (k) => { lampM.emissiveIntensity = 1.6 * k; };
// ───── 총별 기준점 ─────
// f=파일, o=원점 이동, rail=상부 레일 윗면, bore=총열 중심, rx=[뒤,앞] 광학 장착 구간, hx=총열덮개 뒤·앞, hb=총열덮개 아랫면, hw=반폭, mz=총구, g=권총손잡이 [x,y], s=개머리판 관 [x,y], mg=탄창 삽입구 [x,y]
export const HOST = {
  mk18: { f: 'mk18', o: [0, 0], rail: 0.152, bore: 0.1106, rx: [-0.03, 0.16], hx: [0.194, 0.551], hb: 0.081, hw: 0.041, mz: 0.598, g: [0.022, 0.028], s: [-0.059, 0.11], mg: [0.146, 0.035], std: { hg: 'ris', stock: 'dd', pgrip: 'dd', mag: 'own' } },
  hk416: { f: 'hk416a5', o: [0, 0], rail: 0.147, bore: 0.1069, rx: [-0.02, 0.15], hx: [0.1765, 0.451], hb: 0.072, hw: 0.027, mz: 0.509, g: [0.03, 0.028], s: [-0.021, 0.105], mg: [0.13, 0.045], std: { hg: 'quad', stock: 'slim', pgrip: 'hk', mag: 'pmag' } },
  marsl: { f: 'marsl', o: [0.19, 0.03], rail: 0.149, bore: 0.1222, rx: [-0.02, 0.15], hx: [0.17, 0.46], hb: 0.094, hw: 0.029, mz: 0.649, g: [0.025, 0.03], s: [-0.036, 0.11], mg: [0.13, 0.04], std: { hg: null, stock: 'sopmod', pgrip: 'lmt', mag: 'own' } },
  mpx: { f: 'mpx', o: [0.06, 0.0], rail: 0.098, bore: 0.058, rx: [-0.02, 0.12], hx: [0.17, 0.31], hb: 0.03, hw: 0.03, mz: 0.37, std: {} },
  m1014: { f: 'm1014', o: [0.17, 0.03, 0.0082], rail: 0.108, bore: 0.0868, rx: [0.085, 0.185], hx: [0.2, 0.5], hb: 0.05, hw: 0.024, mz: 0.66, std: {} },
  // 기존 모델에 부착물만 얹는 총
  mp7: { rail: 0.12, bore: 0.065, rx: [-0.04, 0.06], hx: [0.06, 0.17], hb: 0.034, hw: 0.026, mz: 0.283 },
  m870: { rail: 0.1363, bore: 0.1115, rx: [0.07, 0.16], hx: [0.3, 0.46], hb: 0.06, hw: 0.024, mz: 0.658 },
  ...KHOST,
};
// 교체 부품의 원본 기준점(그 부품 파일 좌표): 총열덮개 [뒤 x, 윗면 y, 아랫면 y, 길이], 손잡이·개머리판·탄창 [x, y]
const HGS = { ris: ['mk18', 'HG'], quad: ['hk416a5', 'HG'], mlok: ['mlok', 'BODY'], ...KHG };
const GRS = { dd: ['mk18', 'GRIP', 0.022, 0.028], hk: ['hk416a5', 'GRIP', 0.03, 0.028], lmt: ['marsl', 'GRIP', -0.165, 0.0], a2: ['ga2', 'BODY', 0.036, -0.02], moe: ['gmoe', 'BODY', 0.036, -0.02], ergo: ['gergo', 'BODY', 0.036, -0.02], skel: ['gskel', 'BODY', 0.03, -0.026], ...KGR };
const STS = { dd: ['mk18', 'STOCK', -0.059, 0.11], slim: ['hk416a5', 'STOCK', -0.021, 0.105], sopmod: ['marsl', 'STOCK', -0.226, 0.08], prs: ['prs', 'BODY', 0.128, 0.035], ...KST };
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
// 총열 길이·소염기 분리: 몸통에서 맨 총열 구간만 늘이거나 줄이고, 새 총구 장치를 달 때는 원래 소염기를 걷어 낸다
const bodies = new Map();
function bodyGeo(wid, g, dx, bare, hg, st, pg) { const B = BARREL[wid], nh = B && B.hg && hg !== B.hg, ns = B && B.st && st !== B.st, np = wid === 'hk416' && pg !== 'hk'; if (!B || (!dx && !bare && !nh && !ns && !np)) return g; const key = `${wid}|${dx}|${bare ? 1 : 0}${nh ? 1 : 0}${ns ? 1 : 0}${np ? 1 : 0}`; if (bodies.has(key)) return bodies.get(key); const o = HOST[wid].o[0], [a, b] = B.bl, k = (b - a + dx) / (b - a), th = B.th, p = g.attributes.position, n = p.count, P = new Float32Array(n * 3), X = new Float32Array(n);
  for (let i = 0; i < n; i++) { let x = p.getX(i) + o; X[i] = x; if (bare && x > th) x = th; x = x < a ? x : x < b ? a + (x - a) * k : x + dx; P[i * 3] = x - o; P[i * 3 + 1] = p.getY(i); P[i * 3 + 2] = p.getZ(i); }
  const q = new THREE.BufferGeometry(); for (const t in g.attributes) if (t !== 'position') q.setAttribute(t, g.attributes[t]); q.setAttribute('position', new THREE.BufferAttribute(P, 3)); let ix = g.index; if (g.drawRange.count < ix.count) ix = new THREE.BufferAttribute(ix.array.slice(0, g.drawRange.count), 1); /* 간략화 번호표가 뒤에 붙어 있으면 원본만 쓴다 */ if (bare || nh || ns || np) { const stub = (a, b, c) => Math.max(X[a], X[b], X[c]) < 0.0335 && Math.min(p.getY(a), p.getY(b), p.getY(c)) < 0.046 && [a, b, c].every((j) => p.getY(j) < 0.06 && Math.abs(p.getZ(j)) < 0.0083), s = ix.array, L = [], oy = HOST[wid].o[1] - HOST[wid].bore, out = (j) => X[j] > B.hx && Math.hypot(p.getY(j) + oy, p.getZ(j)) > 0.0172; for (let i = 0; i < s.length; i += 3) if (!(np && stub(s[i], s[i + 1], s[i + 2])) && !(nh && B.all && Math.min(X[s[i]], X[s[i + 1]], X[s[i + 2]]) > B.all && Math.min(X[s[i]], X[s[i + 1]], X[s[i + 2]]) < th - 0.0004) && !(bare && Math.min(X[s[i]], X[s[i + 1]], X[s[i + 2]]) > th - 0.0004) && !(nh && (out(s[i]) || out(s[i + 1]) || out(s[i + 2])) && Math.min(X[s[i]], X[s[i + 1]], X[s[i + 2]]) > B.hx - 0.006 && Math.min(X[s[i]], X[s[i + 1]], X[s[i + 2]]) < th - 0.006) && !(ns && Math.min(X[s[i]], X[s[i + 1]], X[s[i + 2]]) < B.sx)) L.push(s[i], s[i + 1], s[i + 2]); ix = n > 65535 ? new THREE.Uint32BufferAttribute(L, 1) : new THREE.Uint16BufferAttribute(L, 1); } q.setIndex(ix); q.computeBoundingBox(); q.computeBoundingSphere(); bodies.set(key, q); return q; }
const AXHG = new Set(['slimr', 'vent', 'poly']); // 관 모양 덮개: 총마다 다른 레일-총열 간격에 맞춰 축을 총열에 맞춘다
const DK = new Set(['kfix', 'kgup', 'ctr']); // 원본이 밝은 회색이라 검게 맞추는 부품
const TOPR = new Set(['kr1', 'kr3', 'k12h', 'ksuh']); // 윗면에 레일이 있는 AK 덮개
export function buildParts(gun, wid, md) { // 총 전체를 부품으로 조립. gun: 바깥 그룹(+Z 총구)
  let H = HOST[wid]; const ud = gun.userData; let C = ud.C; if (!C) { C = ud.C = new THREE.Group(); C.rotation.y = -Math.PI / 2; gun.add(C); } for (const c of [...C.children]) C.remove(c);
  const bc = md.color, pc = md.pcolor, slots = ud.slots = {}; ud.act = H.f ? [] : (ud.act0 || (ud.act0 = ud.act || [])).slice(); C.updateMatrix();
  const put = (file, part, x, y, z, o = {}) => { const S = PARTS[file] && PARTS[file][part]; if (!S) return null; const G = new THREE.Group(); G.position.set(x, y, z || 0); if (o.rx) G.rotation.x = o.rx; if (o.rz) G.rotation.z = o.rz; if (o.s) G.scale.set(...o.s); const m = new THREE.Mesh(o.geo || S.o, skin(S.m, (o.slot && o.slot !== 'color' && md.cols && md.cols[o.slot]) || o.col)); m.castShadow = m.receiveShadow = true; G.add(m); if (S.g) { const q = new THREE.Mesh(S.g, glassM); q.userData.noLod = true; q.renderOrder = 2; G.add(q); } if (o.slot) { (slots[o.slot] || (slots[o.slot] = [])).push(G); } C.add(G); G.userData.bb = S.bb; PSRC.set(G, S); return G; };
  const prop = (geo, mat, x, y, z, slot) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.userData.noLod = true; C.add(m); return m; };
  const steel = (k, pr, y) => { const m = new THREE.Mesh(barrelG(k, pr), steelM); m.position.y = y; m.castShadow = m.receiveShadow = true; C.add(m); return m; };
  let hb = H.hb, hf = H.hx[1], hw = H.hw; const std = H.std || {}, own = !!H.f, ak = H.fam === 'ak', sg = FAM[wid] === 'sg', dx = BARREL[wid] ? BRL[md.brl] || 0 : 0, kz = KMZ[md.muzzle], mz0 = H.mz + dx, pick = (k, v) => (!v || v === 'std' ? std[k] : v);
  if (own) {
    const BG = put(H.f, 'BODY', H.o[0], H.o[1], H.o[2] || 0, { col: bc, slot: 'color', geo: PARTS[H.f]?.BODY && bodyGeo(wid, PARTS[H.f].BODY.o, dx, !!kz, pick('hg', md.hg), pick('stock', md.stock), pick('pgrip', md.pgrip)) }), BS = PARTS[H.f] && PARTS[H.f].BODY; if (BG) { BG.updateMatrix(); const pm = C.matrix.clone().multiply(BG.matrix); for (const k of ['bolt', 'ch', 'cover']) if (BS.act && BS.act[k]) { const m = new THREE.Mesh(BS.act[k], skin(BS.m, k === 'bolt' ? 'orig' : bc)); m.castShadow = m.receiveShadow = true; m.userData.noLod = true; BG.add(m); addPiece(ud, m, k, pm); } }
    if (wid === 'mk18') { const m = prop(carrier(), carM, 0.133, 0.113, 0.003); addPiece(ud, m, 'bolt', C.matrix); prop(liner(), cableM, 0.132, 0.1, -0.0105); } // 이 모델에는 노리쇠가 없어 배출구 안쪽에 만들어 넣는다
    if (ak) { // AK: 부품이 모두 같은 좌표라 그대로 얹는다
      const B = PARTS[H.f]?.BOLT, cv = md.cover === 'std' || md.cover === 'cside' && std.cover !== 'smooth' ? std.cover : md.cover === 'cside' ? 'smooth' : md.cover; if (B) { const G = put(H.f, 'BOLT', 0, 0, 0, { col: 'orig' }); if (G) { G.updateMatrix(); const m = G.children[0]; m.userData.noLod = true; addPiece(ud, m, 'bolt', C.matrix.clone().multiply(G.matrix)); ud.bh = handleAt(B); } }
      const cy = cv === 'crail' && H.f === 'ak74m' ? -0.0025 : 0; put(...KCV[cv], 0, cy, 0, { col: bc, slot: 'cover' }); const h = pick('hg', md.hg), [f, p] = KHG[h], b = PARTS[f]?.[p]?.bb; put(f, p, 0, 0, 0, { col: h === 'kpol' ? pc : bc, slot: 'hg' }); if (b) { hb = b.min.y; hf = b.max.x; hw = Math.min(0.024, (b.max.z - b.min.z) / 2); H = { ...H, rail: b.max.y, hx: [b.min.x, hf], hg: h, cr: CRAIL[cv] ? CRAIL[cv] + cy : 0 }; } else H = { ...H, hg: h, cr: CRAIL[cv] ? CRAIL[cv] + cy : 0 };
      const mk = pick('mag', md.mag), M = KMG[mk], aj = KADJ[wid]?.m[mk], G = M && put(M[0], M[1], M[2], M[3] + (aj ? aj[0] : 0), 0, { s: aj && aj[1] !== 1 ? [1, 1, aj[1]] : null, col: pc === 'orig' ? (mk === 'bake' ? 'bake' : mk === 'k60' ? 'black' : pc) : pc, slot: 'mag' }); if (G) G.children[0].name = 'MAG';
    }
    const hg = ak ? null : pick('hg', md.hg); if (hg) { const [f, p] = HGS[hg], b = PARTS[f]?.[p]?.bb; if (b) { const len = b.max.x - b.min.x, mx = mz0 - 0.045 - H.hx[0], s = Math.min(1, mx / len), sy = AXHG.has(hg) ? (H.rail - H.bore) / 0.0355 : 1; put(f, p, H.hx[0] - (hg === 'ris' && wid !== 'mk18' ? 0.01 : 0) - b.min.x * s, H.rail - b.max.y * sy, 0, { col: bc, slot: 'hg', s: [s, sy, 1] }); hb = H.rail - (b.max.y - b.min.y) * sy + (hg === 'mlok' ? 0.011 : 0); hf = H.hx[0] + len * s; hw = (b.max.z - b.min.z) / 2; } }
    const gr = pick('pgrip', md.pgrip); if (gr) { const [f, p, x, y] = GRS[gr], a = KADJ[wid]?.g[gr]; put(f, p, H.g[0] - x + (a ? a[0] : 0), H.g[1] - y + (a ? a[1] : 0) + (wid === 'marsl' && gr !== 'lmt' ? 0.0148 : 0), 0, { col: pc === 'orig' && DK.has(gr) ? 'black' : pc, slot: 'pgrip' }); }
    const st = pick('stock', md.stock); if (st) { const [f, p, x, y] = STS[st]; put(f, p, H.s[0] - x + (KADJ[wid]?.s[st] || 0), H.s[1] - y, 0, { col: pc === 'orig' && DK.has(st) ? 'black' : pc, slot: 'stock' }); }
    const mg = ak ? null : md.mag === 'ext' ? 'ext' : pick('mag', md.mag); if (mg && H.mg) { const K = KMG[mg], G = K ? put(K[0], K[1], H.mg[0] + (K[2] || 0), H.mg[1] + K[3], 0, { col: pc, slot: 'mag', s: K[4] }) : mg === 'own' ? put(H.f, 'MAG', H.o[0], H.o[1], 0, { col: pc, slot: 'mag' }) : put('pmag', 'BODY', H.mg[0], H.mg[1], 0, { col: pc, slot: 'mag', s: mg === 'ext' ? [1.02, 1.26, 1.05] : null }); if (G) G.children[0].name = 'MAG'; }
  }
  // 조준경: 기계식은 앞뒤 가늠자, 확대경은 홀로 뒤
  if (ak && md.optic !== 'iron' && !H.cr) { H.cr = SIDE.y; put('ksm', 'BODY', SIDE.x, SIDE.y, SIDE.z, { col: bc, slot: 'cover' }); } else if (ak && md.cover === 'cside') put('ksm', 'BODY', SIDE.x, SIDE.y, SIDE.z, { col: bc, slot: 'cover' });
  const ry = (ak ? H.cr || H.rail : H.rail) - 0.005, mid = (H.rx[0] + H.rx[1]) / 2;
  if (md.optic === 'iron') { if (ak) { if (wid === 'ak12') put('mbusr', 'BODY', H.rx[0] + 0.004, ry, 0, { col: 'black', slot: 'optic' }); } else if (own && wid !== 'mpx' && wid !== 'm1014') { put('mbusr', 'BODY', H.rx[0] + 0.002, ry, 0, { col: pc === 'orig' ? 'black' : pc, slot: 'optic' }); put('mbusf', 'BODY', hf - 0.024, ry, 0, { col: pc === 'orig' ? 'black' : pc, slot: 'optic' }); } }
  else if (md.optic === 'reddot') { const r = 0.02; riser().forEach(([g, mt]) => { const q = prop(g, mt ? skin(gunBox, bc) : boltM, mid + 0.02, ry + 0.003, 0); q.castShadow = true; }); put('rds', 'BODY', mid + 0.02, ry + r + 0.002, 0, { slot: 'optic', s: [1.12, 1.12, 1.12] }); prop(dotG, redM, mid + 0.034, ry + r + 0.026, 0); }
  else if (md.optic === 'holo') { put('holo', 'BODY', mid + 0.02, ry, 0, { slot: 'optic' }); prop(ringG, redM, mid - 0.002, ry + 0.052, 0).rotation.y = Math.PI / 2; prop(dotG, redM, mid - 0.002, ry + 0.052, 0); }
  else if (md.optic === 'holo3') { put('holo', 'BODY', H.rx[1] - 0.028, ry, 0, { slot: 'optic' }); prop(ringG, redM, H.rx[1] - 0.05, ry + 0.052, 0).rotation.y = Math.PI / 2; put('mag3', 'BODY', H.rx[1] - 0.132, ry - 0.008, 0, { slot: 'optic' }); }
  else if (md.optic === 'x25') put('acog', 'BODY', mid + 0.01, ry, 0, { slot: 'optic' });
  else if (md.optic === 'lpvo') put('lpvo', 'BODY', mid + 0.005, ry, 0, { slot: 'optic' });
  else if (md.optic === 'rmr') { const G = put('rmr', 'BODY', -0.012, H.rail - 0.0015, 0, { slot: 'optic' }), q = prop(dotG, redM, 0.004, H.rail + 0.0155, 0); if (G) for (const o of [...G.children, q]) { o.userData.noLod = true; const P = o.parent; P.updateMatrix(); addPiece(ud, o, 'bolt', P === C ? C.matrix : C.matrix.clone().multiply(P.matrix)); } }
  else if (KOP[md.optic]) { const [f, x, dxo, dy, dz] = KOP[md.optic]; put(f, 'BODY', mid + x, ry, 0, { slot: 'optic' }); if (dy) prop(dotG, redM, mid + x + dxo, ry + dy, dz || 0); }
  if (ak && H.f === 'ak74m' && H.hg !== 'kpol') { // 순정 덮개에만 안쪽이 있는 모델이라 총열과 가스관을 이어 준다
    steel('akb', [[0.212, 0.0112], [0.236, 0.0112], [0.24, 0.0088], [0.262, 0.0082], [0.366, 0.0079], [0.374, 0.0088], [0.3835, 0.0088]], H.bore); steel('akg', [[0.246, 0.0125], [0.266, 0.0125], [0.2675, 0.0096], [0.378, 0.0096], [0.3792, 0.0119], [0.3885, 0.0119]], 0.1303);
  }
  if (wid === 'mk18' && pick('hg', md.hg) !== 'ris') { const e = BARREL.mk18.th + dx + 0.004; // 순정 덮개를 벗기면 총열 전체를 새로 끼운다
    steel('arb' + dx, [[0.186, 0.0128], [0.211, 0.0128], [0.2125, 0.0098], [0.3, 0.0095], [0.3015, 0.0084], [0.372, 0.0084], [0.3722, 0.0104], [0.374, 0.0108], [0.394, 0.0108], [0.3958, 0.0104], [0.396, 0.0088], [e - 0.013, 0.0088], [e - 0.0125, 0.0079], [e, 0.0079]], H.bore); steel('arg', [[0.186, 0.0024], [0.385, 0.0024]], H.bore + 0.0195); const q = prop(gasB(), steelM, 0.384, H.bore + 0.0095, 0); q.castShadow = true; }
  if (wid === 'g19' && kz) prop(thrG(), carM, 0.158, H.bore, 0);
  // 총구
  let mz = mz0; const K = kz || (ak ? KMZ[std.muzzle] : null); if (K) { const S = PARTS[K[0]]?.[K[1]], x0 = (H.th ?? (BARREL[wid] ? BARREL[wid].th + dx : H.mz - 0.02)) - 0.004, s = K[3] || 1; if (S) put(K[0], K[1], K[2] ? x0 - S.bb.min.x * s : 0, K[2] ? H.bore - (FAM[K[0]] === 'ak' || K[0] === 'akup' ? 0.107 : 0) : 0, 0, { slot: 'muzzle', col: md.muzzle === 'kcan' || md.muzzle === 'salvo' ? 'black' : null, s: s === 1 ? null : [1, s, s] }); mz = K[2] ? x0 + K[2] : H.mz; } else if (md.muzzle === 'supp') { put('supp', 'BODY', mz - 0.05, H.bore, 0, { slot: 'muzzle' }); mz += 0.113; } else if (md.muzzle === 'suppk') { put('supk', 'BODY', mz - 0.05, H.bore, 0, { slot: 'muzzle' }); mz += 0.078; } else if (md.muzzle === 'comp') { put('comp', 'BODY', mz - 0.05, H.bore, 0, { slot: 'muzzle', s: [1.05, 1.12, 1.12] }); mz += 0.01; }
  if (md.mag === 'sad') { const x = 0.1, y = H.bore - (wid === 'm870' ? 0.006 : 0.004), z = wid === 'm870' ? -0.0165 : -0.0175, r = { slot: 'mag' }; put('sad', 'BODY', x, y, z, r); const h = put('sadh', 'BODY', x, y, z, r), b = put('sadb', 'BODY', x, y, z, r); if (h) h.children[0].material = hullM; if (b) b.children[0].material = brassM; }
  // 앞 손잡이
  if (ak && H.hg === 'kpol' && md.grip !== 'none') { put('krail', 'BODY', Math.min(hf - 0.1, H.hx[0] + 0.14), hb + 0.0085, 0, { col: bc }); hb -= 0.004; }
  let hold = null; const gx = Math.min(hf - 0.1, H.hx[0] + 0.14); if (md.grip === 'vert') { put('vgrip', 'BODY', gx, hb + 0.004, 0, { slot: 'grip', col: pc === 'orig' ? null : pc }); hold = [gx, hb - 0.052]; } else if (KGP[md.grip]) { const [f, p, x, y, d] = KGP[md.grip]; put(f, p, gx - x, hb - y + 0.004, 0, { slot: 'grip', col: pc === 'orig' ? null : pc }); hold = d > 0.03 ? [gx, hb - d] : null; } else if (md.grip === 'angle') { const m = new THREE.Mesh(angG(), skin(gunBox, (md.cols && md.cols.grip) || pc)); m.position.set(gx + 0.02, hb + 0.002, 0); m.castShadow = true; C.add(m); slots.grip = [m]; }
  // 레이저·라이트: 표적 지시기는 윗면 앞쪽(기계식 조준기면 오른쪽), 라이트는 왼쪽
  if (sg && md.optic !== 'iron' && wid === 'm870') put('sgr', 'BODY', mid, H.rail, 0, { col: bc });
  if (sg && md.laser !== 'none') { hf = wid === 'm870' ? 0.585 : 0.5; hw = 0.0238; put('sgc', 'BODY', hf - 0.058, H.bore, 0, { col: bc }); }
  let by = sg ? H.bore : ak ? H.bore - 0.012 : (H.rail + hb) / 2; const side = md.optic === 'iron' || (ak && !TOPR.has(H.hg)), isL = md.laser === 'laser' || md.laser === 'combo' || md.laser === 'mini' || md.laser === 'dual', isT = md.laser === 'light' || md.laser === 'combo' || md.laser === 'lamp';
  if (ak && H.hg === 'kpol') { if (isL && side) { put('krail', 'BODY', hf - 0.06, by, hw - 0.004, { col: bc, rx: -Math.PI / 2 }); hw += 0.008; } if (isT) put('krail', 'BODY', hf - 0.045, by, -H.hw + 0.004, { col: bc, rx: Math.PI / 2 }); }
  const ly = sg ? H.bore + 0.0175 : ry; // 산탄총은 총열 물림쇠의 윗레일
  if (md.laser === 'mini') put('lz2', 'BODY', hf - 0.05, side ? by : ly + 0.005, side ? hw : 0, { slot: 'laser', rx: side ? Math.PI / 2 : 0 }); else if (md.laser === 'dual') put('dlaser', 'BODY', hf - 0.062, side ? by : ly + 0.0275, side ? hw + 0.0225 : 0, { slot: 'laser', rx: side ? -Math.PI / 2 : Math.PI });
  if (md.laser === 'plamp') { put('x300', 'BODY', 0.112, H.hb - 0.012, 0, { slot: 'laser' }); { const q = prop(lampG, lampM, 0.1482, H.hb - 0.0135, 0); q.rotation.y = Math.PI / 2; q.scale.setScalar(0.86); } } else if (md.laser === 'pcom') { put('sbal', 'BODY', 0.11, H.hb - 0.040, 0, { slot: 'laser' }); prop(lampG, lampM, 0.149, H.hb - 0.028, 0).rotation.y = Math.PI / 2; }
  if (md.laser === 'lamp') { const lx = hf - 0.045, z = -(ak && H.hg === 'kpol' ? H.hw + 0.008 : hw) + 0.002; put('lt2', 'BODY', lx, by, z, { slot: 'laser', rx: Math.PI / 2 }); prop(lampG, lampM, lx + 0.0432, by, z - 0.0185).rotation.y = Math.PI / 2; }
  if (md.laser === 'laser' || md.laser === 'combo') { if (side) put('peq', 'BODY', hf - 0.075, by, hw - 0.005, { slot: 'laser', rx: Math.PI / 2 }); else put('peq', 'BODY', hf - 0.065, ly, 0, { slot: 'laser' }); }
  if (md.laser === 'light' || md.laser === 'combo') { const lx = hf - 0.03, lz1 = -(ak && H.hg === 'kpol' ? H.hw + 0.008 : hw) + 0.004; put('wlight', 'BODY', lx, by, lz1, { slot: 'laser', rx: -Math.PI / 2 }); prop(lampG, lampM, lx + 0.0635, by, lz1 - 0.0265).rotation.y = Math.PI / 2; }
  if (own && !ak && !sg && md.laser !== 'none' && md.laser !== 'mini' && hf - H.hx[0] > 0.14) { const lz = md.laser === 'light' || md.laser === 'lamp', x0 = lz ? hf - 0.075 : md.optic === 'iron' ? hf - 0.12 : hf - 0.105, y0 = lz ? by : md.optic === 'iron' ? by : ry + 0.014, z0 = lz ? -hw - 0.012 : md.optic === 'iron' ? hw + 0.012 : -0.012, sx = Math.max(H.hx[0] + 0.05, x0 - 0.085), sz = -hw * 0.62; // 스위치는 왼손 엄지 자리
    const q = prop(cable([[x0, y0, z0], [x0 - 0.018, y0 + 0.006, z0 * 1.12], [x0 - 0.04, ry + 0.004, (z0 + sz) / 2 - 0.004], [sx + 0.03, ry + 0.001, sz - 0.001], [sx + 0.02, ry - 0.0015, sz]]), cableM, 0, 0, 0); q.castShadow = true; const pd = prop(PADG, cableM, sx, ry - 0.0005, sz); pd.castShadow = true; }
  ud.mz = mz; ud.boreY = H.bore; ud.hold = hold; ud.hgb = hb; ud.hgf = hf; ud.hgd = { x0: H.hx[0], x1: hf, top: H.rail, bot: hb, hw }; ud.host = H;
}
const carM = new THREE.MeshStandardMaterial({ color: 0x55575a, roughness: 0.4, metalness: 0.6 });
const steelM = new THREE.MeshStandardMaterial({ color: 0x1d1e20, roughness: 0.42, metalness: 0.7 }), turned = new Map(); // 깎은 총열·가스관: [앞뒤 자리, 반지름] 윤곽을 돌려 만든다
function barrelG(k, pr) { if (!turned.has(k)) { const P = [[pr[0][0], 0.0008], ...pr, [pr[pr.length - 1][0], 0.0008]], Q = []; for (const [x, r] of P) Q.push(new THREE.Vector2(r, x), new THREE.Vector2(r, x)); turned.set(k, new THREE.LatheGeometry(Q, 28).rotateZ(-Math.PI / 2)); } return turned.get(k); }
let _gb = null; function gasB() { return _gb || (_gb = new RoundedBoxGeometry(0.021, 0.0235, 0.0155, 2, 0.003)); }
let _thr = null; function thrG() { return _thr || (_thr = new THREE.CylinderGeometry(0.0062, 0.0062, 0.014, 20).rotateZ(Math.PI / 2)); }
let _lin = null; function liner() { return _lin || (_lin = new THREE.PlaneGeometry(0.1, 0.056)); }
let _car = null; function carrier() { return _car || (_car = new THREE.CylinderGeometry(0.0112, 0.0112, 0.096, 20).rotateZ(Math.PI / 2)); }
const SIDE = { x: 0.062, y: 0.158, z: 0 }; LAB.SIDE = SIDE;
const hullM = new THREE.MeshStandardMaterial({ color: 0x360c0a, roughness: 0.8 }), brassM = new THREE.MeshStandardMaterial({ color: 0x574320, roughness: 0.52, metalness: 0.75 });
const gunBox = new THREE.MeshStandardMaterial({ color: 0x17181a, roughness: 0.6, metalness: 0.3 }), dotG = new THREE.SphereGeometry(0.0007, 8, 6), ringG = new THREE.TorusGeometry(0.0052, 0.00022, 5, 32), lampG = new THREE.CircleGeometry(0.0125, 24);
let _ang = null; function angG() { if (_ang) return _ang; const s = new THREE.Shape(); s.moveTo(-0.05, 0); s.lineTo(0.045, 0); s.quadraticCurveTo(0.05, -0.006, 0.036, -0.012); s.quadraticCurveTo(0, -0.017, -0.02, -0.036); s.quadraticCurveTo(-0.032, -0.044, -0.042, -0.036); s.quadraticCurveTo(-0.048, -0.02, -0.05, 0); _ang = new THREE.ExtrudeGeometry(s, { depth: 0.018, bevelEnabled: true, bevelSize: 0.003, bevelThickness: 0.004, bevelSegments: 4, curveSegments: 16 }).translate(0, -0.003, -0.009); return _ang; }

const PSRC = new WeakMap(); // 붙인 부품 → 원본
// 장전손잡이 자리: 노리쇠에서 오른쪽 끝 1cm 의 가운데 (총 좌표 x 왼쪽, y 위, z 총구)
function handleAt(S) { if (S.bh) return S.bh; const p = S.o.attributes.position, mz = S.bb.max.z - 0.01, b = new THREE.Box3(), v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); if (v.z > mz) b.expandByPoint(v); } b.getCenter(v); return (S.bh = [-S.bb.max.z, v.y, v.x]); }
// 속이 빈 개머리판은 상자 가운데가 허공이라, 옆에서 봤을 때 실제로 살이 있는 가장 가까운 자리를 쓴다
function solidAt(S) {
  if (S.sa) return S.sa; const p = S.o.attributes.position, ix = S.o.index, n = Math.min(S.o.drawRange.count, ix ? ix.count : p.count), c = S.bb.getCenter(new THREE.Vector3()), I = (i) => (ix ? ix.getX(i) : i); let bd = 9, bx = c.x, by = c.y;
  for (let i = 0; i < n && bd > 0; i += 3) { const P = [0, 1, 2].map((k) => [p.getX(I(i + k)) - c.x, p.getY(I(i + k)) - c.y]), s = P.map((a, k) => { const b = P[(k + 1) % 3]; return a[0] * b[1] - a[1] * b[0]; }), ar = Math.abs(s[0] + s[1] + s[2]); if (ar < 1e-9) continue; if (s.every((q) => q >= 0) || s.every((q) => q <= 0)) { bd = 0; bx = c.x; by = c.y; break; } const mx = (P[0][0] + P[1][0] + P[2][0]) / 3, my = (P[0][1] + P[1][1] + P[2][1]) / 3, d = Math.hypot(mx, my); if (d < bd) { bd = d; bx = c.x + mx; by = c.y + my; } }
  const q = bd > 0 && bd < 9 ? 1 + 0.012 / bd : 1; return (S.sa = new THREE.Vector3(c.x + (bx - c.x) * q, c.y + (by - c.y) * q, c.z));
}
// 무기고 안내선용: 부착 위치(조립 좌표). 비어 있는 자리도 돌려준다
const _bb = new THREE.Box3();
export function slotAnchor(gun, k, out) {
  const ud = gun.userData, H = ud.host; if (!H || !ud.C) return null; const sg = H === HOST.m870 || H === HOST.m1014; const L = ud.slots[k]; if (k === 'color' || k === 'pcolor') return null;
  if (L && L.length && L[0].userData.bb) { const G = L[k === 'cover' ? L.length - 1 : 0]; _bb.copy(G.userData.bb).getCenter(out); if (k === 'hg') out.x = _bb.min.x + 0.05; if (k === 'stock' && PSRC.has(G)) out.copy(solidAt(PSRC.get(G))); G.updateMatrix(); out.applyMatrix4(G.matrix); }
  else if (k === 'muzzle') out.set(H.mz - 0.01, H.bore, 0); else if (k === 'optic') out.set((H.rx[0] + H.rx[1]) / 2, H.rail + 0.01, 0); else if (k === 'grip') out.set(H.hx[0] + 0.14, ud.hgb, 0); else if (k === 'laser') out.set(ud.mz ? H.hx[1] - 0.05 : 0.3, H.rail, 0); else if (k === 'brl') out.set(ud.hgf + 0.03, H.bore, 0); else if (k === 'trig') out.set(0.055, H.fam === 'ak' ? 0.055 : H.fam === 'pi' ? 0.037 : sg ? 0.052 : 0.02, 0); else if (k === 'gas') out.set(H.fam === 'ak' ? 0.4 : H.hx[1] - 0.02, H.bore + 0.025, 0); else if (k === 'mag') H === HOST.mp7 ? out.set(0.02, -0.08, 0) : out.set(H.mg ? H.mg[0] : H.fam === 'pi' ? -0.022 : 0.1, H.fam === 'pi' ? -0.03 : sg ? 0.07 : 0.0, 0); else return null;
  return ud.C.localToWorld(out);
}
import { share } from './mem_free.js'; share(() => [PARTS, skins, bodies, turned]); /* 한 번 만들어 계속 쓰는 것(판이 끝나도 풀지 않는다) */
