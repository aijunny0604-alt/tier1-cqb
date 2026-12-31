// 오픈소스(CC0) 에셋 로더: 캐릭터·총기·소품 GLB, PBR 텍스처. 출처는 public/assets/manifest.json
import * as THREE from 'three';
import { nvgMat } from './nvg.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { loadSounds, registerMusic, music } from './audio.js';
import { foleyList } from './foley.js';
import { VO } from './vo.js';
import { lodReady, lodSet } from './lod.js';
import { loadVol } from './volfx.js';
import { loadBlood } from './blood.js';
import { fabric, loadFabric } from './fabric.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { HOST, PARTS, loadParts } from './gunparts.js';
import { attachMods } from './gunmods.js';
import { splitScene, addPiece } from './action.js';

export const A = { ready: false, chars: {}, guns: {}, guns2: {}, props: {}, tex: {} };
const B = 'assets/';
const CHARS = ['swat', 'punk', 'hoodie', 'civilian-casual', 'civilian-suit'];
const GUNS = ['rifle-m4', 'rifle-ak', 'smg', 'shotgun', 'pistol'];
const PROPS = ['crate-wood', 'oil-drum', 'pallet', 'cardboard-box', 'barrel-explosive', 'shelf-tall', 'sofa', 'armchair', 'table-coffee', 'television', 'desk', 'bookcase-open', 'side-table-drawers', 'chair-desk', 'bed-single', 'fridge', 'kitchen-cabinet', 'table', 'trashcan'];
const TEX = { 'concrete-floor': 3, 'wood-floor': 1.7, 'tile-floor': 3, carpet: 0.6, 'concrete-wall': 2.71, 'plaster-wall': 1 };
const SND = {
  guns: ['ar-1', 'ar-2', 'ar-3', 'ar-4', 'akm-1', 'akm-2', 'akm-3', 'akm-4', 'smg-1', 'smg-2', 'smg-3', 'pist-1', 'pist-2', 'pist-3', 'sg-1', 'sg-2', 'sg-3', 'imp-con-1', 'imp-con-2', 'imp-con-3', 'imp-con-4', 'imp-con-5', 'imp-con-6', 'imp-met-1', 'imp-met-2', 'imp-met-3', 'imp-met-4', 'imp-wood-1', 'imp-wood-2', 'imp-wood-3', 'imp-wood-4', 'crack-1', 'crack-2', 'crack-3', 'supr-1', 'supr-2', 'supr-3', 'supr-4', 'supp7-1', 'supp7-2', 'supp7-3', 'supp7-4', 'r-magout', 'r-magin', 'r-bolt', 'p-magout', 'p-magin', 'p-slide', 'ak-bolt', 'sg-pump', 'shell-in-1', 'shell-in-2', 'act-r-back-1', 'act-r-back-2', 'act-r-fwd-1', 'act-r-fwd-2', 'act-p-back-1', 'act-p-fwd-1', 'act-s-back-1', 'act-s-fwd-1', 'act-shell-1', 'act-shell-2', 'act-shell-3', 'act-shell-4', 'act-shell-5', 'act-cyc-r-1', 'act-cyc-r-2', 'act-cyc-r-3', 'act-cyc-p-1', 'act-cyc-p-2'],
  explosions: ['flashbang-bang-1', 'flashbang-bang-2', 'bang-heavy', 'explosion-crunch', 'explosion-low', 'blast-1', 'blast-2', 'fbang-1', 'fbang-2', 'fbang-3'],
  doors: ['door-open-1', 'door-open-2', 'door-close-1', 'door-close-2', 'door-break-1', 'door-break-2', 'door-kick-1', 'door-kick-2', 'door-metal-slam'],
  footsteps: ['footstep-concrete-1', 'footstep-concrete-2', 'footstep-concrete-3', 'footstep-concrete-4', 'footstep-carpet-1', 'footstep-carpet-2', 'footstep-carpet-3', 'footstep-wood-1', 'footstep-wood-2', 'footstep-wood-3'],
  impacts: ['body-hit-1', 'body-hit-2', 'body-hit-3', 'body-fall', 'bullet-impact-wood-1', 'bullet-impact-wood-2', 'bullet-impact-metal-1', 'bullet-impact-metal-2', 'bullet-impact-glass-1', 'bullet-impact-glass-2', 'shell-casing-1', 'shell-casing-2', 'shell-casing-3'],
};

// unlit·단색 재질을 조명 받는 표준 재질로 통일
function fixMats(root, rough = 0.8) {
  root.traverse((o) => {
    if (!o.isMesh) return; o.castShadow = true; o.receiveShadow = true;
    const conv = (m) => new THREE.MeshStandardMaterial({ color: m.color ? m.color.clone() : 0xffffff, map: m.map || null, roughness: rough, metalness: 0.05 });
    o.material = Array.isArray(o.material) ? o.material.map(conv) : conv(o.material);
  });
}
export async function loadAssets(onProg) {
  music.warm();
  const gl0 = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), tl = new THREE.TextureLoader(), jobs = [];
  // 굴절(transmission) 재질은 장면 전체를 한 번 더 그리게 만들어 프레임이 반토막 난다 → 끈다
  const gl = { loadAsync: (u) => gl0.loadAsync(u).then((g) => { g.scene.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) if (m && m.transmission) { m.transmission = 0; m.thickness = 0; } }); return g; }) };
  let done = 0; const tick = () => onProg && onProg(++done / jobs.length);
  const glb = (dir, n, store, rough) => jobs.push(gl.loadAsync(`${B}models/${dir}/${n}.glb`).then((g) => { fixMats(g.scene, rough); store[n] = g; }).catch((e) => console.warn('에셋 로드 실패', n, e)).then(tick));
  // Poly Haven 실사 PBR 소품 (index.json 기준, 한 파일에 2개가 든 모델은 제외)
  jobs.push(fetch(`${B}models/ph/index.json`).then((r) => r.json()).then((list) => Promise.all(list.filter((e) => !['metal_trash_can', 'old_military_crate', 'GothicBed_01', 'SchoolChair_01', 'vintage_microwave'].includes(e.id)).map((e) => gl.loadAsync(B + e.gltf.replace(/^assets\//, '')).then((g) => { g.scene.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } }); A.props[e.id] = g; }).catch((err) => console.warn('PH 로드 실패', e.id, err))))).catch(() => {}).then(tick));
  // v2: 실사 PBR 총기·캐릭터 (CC-BY 4.0, 출처는 models/v2/index.json). 실패하면 기존 모델로 대체
  const v2 = fetch(`${B}models/v2/index.json`).then((r) => r.json()).then((list) => Promise.all(list.filter((e) => e.path).map((e) => gl.loadAsync(B + e.path.replace(/^(public\/)?assets\//, '')).then(async (g) => { if (e.kind === 'operator') await bodyLod(g); const key = e.path.split('/').pop().replace('.glb', ''); g.scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = e.kind === 'gun'; if (e.kind !== 'gun') o.frustumCulled = false; } }); if (e.kind === 'person') g.scene.traverse((o) => { if (o.isMesh && /opacity/.test(o.material.name)) { o.material.alphaTest = 0.42; o.material.transparent = false; o.material.side = THREE.DoubleSide; } }); (e.kind === 'gun' ? A.guns2 : A.chars)[key] = g; }).catch((err) => console.warn('v2 로드 실패', e.path, err))))).catch(() => {}); jobs.push(v2.then(tick)); const pt = loadParts(gl, B); jobs.push(pt.then(tick));
  const old = (dir, n, store, rough) => gl.loadAsync(`${B}models/${dir}/${n}.glb`).then((g) => { fixMats(g.scene, rough); store[n] = g; }).catch((e) => console.warn('에셋 로드 실패', n, e));
  jobs.push(Promise.all([v2, pt]).then(() => { const need = []; if (!['operator_t2', 'enemy_thug', 'civilian_suit'].every((k) => A.chars[k])) need.push(...CHARS.map((n) => old('characters', n, A.chars, 0.85))); if (!Object.values(GUN2).every((k) => A.guns2[k]) || !Object.keys(PARTS).length) need.push(...GUNS.map((n) => old('weapons', n, A.guns, 0.5))); return Promise.all(need); }).then(tick)); // 옛 모델은 새 모델이 빠졌을 때만 받는다
  PROPS.forEach((n) => glb('props', n, A.props, 0.8));
  for (const n in TEX) {
    const t = A.tex[n] = { size: TEX[n] };
    for (const k of ['color', 'normal', 'roughness', 'ao']) jobs.push(tl.loadAsync(`${B}textures/${n}/${n}-${k}.jpg`).then((x) => { x.wrapS = x.wrapT = THREE.RepeatWrapping; x.anisotropy = 16; if (k === 'color') x.colorSpace = THREE.SRGBColorSpace; t[k] = x; }).catch(() => {}).then(tick));
  }
  const list = []; for (const d in SND) for (const n of SND[d]) list.push({ name: n, url: `${B}audio/${d}/${n}.ogg` });
  for (const [g, n] of Object.entries({ 'st-con-r': 8, 'st-con-w': 8, 'st-wood-r': 8, 'st-wood-w': 8, 'st-tile-r': 8, 'st-tile-w': 8, 'st-carpet-r': 6, 'st-carpet-w': 8, 'st-shoe': 8, 'st-grit': 8, 'br-drop': 8, 'br-tick': 10, 'br-step': 8, 'st-scuff': 6, 'kit-cloth': 10, 'kit-clip': 10, 'kit-velcro': 2, 'kit-equip': 3 })) for (let i = 1; i <= n; i++) list.push({ name: `${g}-${i}`, url: `${B}audio/steps/${g}-${i}.ogg` }); // 발소리·장구류(FSD50K CC0)
  for (const [g, n] of Object.entries({ 'pain': 8, 'death': 4, 'effort': 4, 'breath': 3, 'whimper': 2 })) for (let i = 1; i <= n; i++) list.push({ name: `x:${g}-${i}`, url: `${B}audio/x/${g}-${i}.ogg` });
  for (const n of ['nv-on', 'pills', 'slosh', 'snip', 'tape', 'throw', 'spoon', 'snap', 'ratchet', 'steel-slam', 'shed-door', 'boom-far', 'riser', 'power-down', 'lights-up', 'airbrake', 'engine-idle', 'heli-loop', 'engine-go', 'sea-loop', 'hull-1', 'hull-2', 'hull-3', 'horn-far']) list.push({ name: 'x:' + n, url: `${B}audio/x/${n}.ogg` }); // 작전·임무 효과음
  for (const k of new Set(Object.values(VO))) list.push({ name: 'vo:' + k, url: `${B}audio/voice/ko/${k}.ogg` }); // 무전 음성
  // 추가 음원 목록(audio-index.json): 효과음은 버퍼로, 음악·환경음은 스트리밍 등록
  jobs.push(fetch(`${B}audio/audio-index.json`).then((r) => r.json()).then((idx) => { const extra = []; for (const e of idx) { const url = B + e.path.replace(/^assets\//, ''); if (e.kind === 'music' || e.kind === 'ambience') registerMusic(e.name, url); else if (e.kind === 'sfx') extra.push({ name: e.name, url }); } return loadSounds(extra); }).catch(() => {}).then(tick));
  jobs.push(loadSounds(list).then(tick).then(() => { loadSounds(foleyList(B)); })); /* 가까운 소리 묶음은 뒤에서 받는다(그동안은 원래 소리) */
  jobs.push(lodReady, loadVol(B), loadBlood(B), loadFabric(B), import('./hangar.js').then((m) => m.loadHangar())); await Promise.all(jobs); A.ready = true;
}
// 작전 테마 전용: 필요한 작전에 들어갈 때만 받는다
export const loadProps = (names) => { const gl = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder); return Promise.all(names.filter((n) => !A.props[n]).map((n) => gl.loadAsync(`${B}models/theme/${n}.glb`).then((g) => { g.scene.traverse((o) => { if (!o.isMesh) return; o.castShadow = o.receiveShadow = true; for (const m of [].concat(o.material)) if (m.transmission) { m.transmission = 0; m.thickness = 0; } }); A.props[n] = g; }).catch((e) => console.warn('소품 로드 실패', n, e)))); };
// 폭발물 해체 화면 전용 모델·질감(그 작전에 들어갈 때만)
export const loadEod = async () => { if (A.eod) return; try { const tl = new THREE.TextureLoader(), t = {}, [g] = await Promise.all([new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`${B}eod/eod.glb`), ...['color', 'normal', 'roughness'].map((k) => tl.loadAsync(`${B}eod/case-${k}.webp`).then((x) => { x.wrapS = x.wrapT = THREE.RepeatWrapping; x.anisotropy = 8; if (k === 'color') x.colorSpace = THREE.SRGBColorSpace; t[k] = x; }))]); const m = {}; for (const o of g.scene.children) m[o.name] = o; A.eod = { g: m, tex: t }; } catch (e) { console.warn('해체 화면 모델 로드 실패', e); } };
const TSZ = { parquet: 2, plate: 1.4, slab: 2.4, granite: 2.4 };
export const loadTex = (n) => { if (A.tex[n]) return 0; const t = { size: TSZ[n] || 2 }, tl = new THREE.TextureLoader(); return Promise.all(['color', 'normal', 'roughness', 'ao'].map((k) => tl.loadAsync(`${B}textures/${n}/${n}-${k}.webp`).then((x) => { x.wrapS = x.wrapT = THREE.RepeatWrapping; x.anisotropy = 16; if (k === 'color') x.colorSpace = THREE.SRGBColorSpace; t[k] = x; }).catch((e) => console.warn('바닥 재질 로드 실패', n, e)))).then(() => { A.tex[n] = t; }); };
export function texMat(name, tint = 0xffffff) {
  const t = A.tex[name]; if (!t || !t.color) return new THREE.MeshStandardMaterial({ color: tint, roughness: 0.9 });
  return new THREE.MeshStandardMaterial({ map: t.color, normalMap: t.normal || null, roughnessMap: t.roughness || null, aoMap: t.ao || null, aoMapIntensity: 1, color: tint, roughness: 1, envMapIntensity: 0.35 });
}
// 대원 몸: 파일에 든 번호표 세 벌(가까이 | 게임 화면 | 그림자)을 lod.js 가 쓰는 꼴로 이어 붙인다
// 헬멧 끈에 눌린 자국이 남은 복면 뒤통수를 둥글게 편다
function smoothBack(g) {
  const p = g.attributes.position, nr = g.attributes.normal, ix = g.index.array, id = new Map(), rep = [], N = new Map(); for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => Math.round(v * 5e3)).join(); if (!id.has(k)) id.set(k, i); rep[i] = id.get(k); }
  const P = (i) => new THREE.Vector3().fromBufferAttribute(p, i), X = new Map(), st = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }; for (const i of id.values()) { X.set(i, P(i)); N.set(i, new Set()); } for (let i = 0; i < ix.length; i += 3) for (let j = 0; j < 3; j++) { const a = rep[ix[i + j]], b = rep[ix[i + (j + 1) % 3]]; if (a !== b) { N.get(a).add(b); N.get(b).add(a); } }
  const w = (v) => st(0, -0.03, v.z) * st(1.625, 1.65, v.y) * st(1.85, 1.81, v.y); for (let k = 0; k < 30; k++) { const Y = new Map(); for (const [i, v] of X) { const q = w(v), c = new THREE.Vector3(), n = N.get(i); if (!q || !n.size) continue; for (const j of n) c.add(X.get(j)); c.divideScalar(n.size); const s = k % 2 ? -0.52 : 0.5; Y.set(i, v.clone().lerp(c, q * s)); } for (const [i, v] of Y) X.set(i, v); }
  const F = new Map(); for (const i of X.keys()) F.set(i, new THREE.Vector3()); for (let i = 0; i < ix.length; i += 3) { const q = [0, 1, 2].map((j) => rep[ix[i + j]]), [a, b, c] = q.map((j) => X.get(j)), f = b.clone().sub(a).cross(c.clone().sub(a)); for (const j of q) F.get(j).add(f); }
  const n = new THREE.Vector3(); const Q = new Float32Array(p.count * 3), M = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const v = X.get(rep[i]), q = Math.min(1, w(v) * 2); n.fromBufferAttribute(nr, i).lerp(F.get(rep[i]).clone().normalize(), q).normalize(); Q.set([v.x, v.y, v.z], i * 3); M.set([n.x, n.y, n.z], i * 3); } g.setAttribute('position', new THREE.BufferAttribute(Q, 3)); g.setAttribute('normal', new THREE.BufferAttribute(M, 3));
}
// 복면 뒤통수의 뚫린 데를 메운다: 가장 큰 두 구멍(눈, 목)만 남기고 가장자리를 이어 면을 채운다
function patchHoles(g, ix) {
  const p = g.attributes.position, id = new Map(), rep = [], key = (i) => { const k = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => Math.round(v * 5e3)).join(); if (!id.has(k)) id.set(k, i); return id.get(k); }, E = new Map(); for (let i = 0; i < p.count; i++) rep[i] = key(i);
  for (let i = 0; i < ix.length; i += 3) for (let j = 0; j < 3; j++) { const a = rep[ix[i + j]], b = rep[ix[i + (j + 1) % 3]]; if (a === b) continue; const r = b + '_' + a; if (E.has(r)) E.delete(r); else E.set(a + '_' + b, [a, b]); }
  const nx = new Map(); for (const [a, b] of E.values()) nx.set(b, a); const loops = []; while (nx.size) { const s = nx.keys().next().value, l = []; let c = s; while (nx.has(c)) { l.push(c); const n = nx.get(c); nx.delete(c); c = n; } if (l.length > 2 && c === s) loops.push(l); }
  const len = (l) => l.reduce((a, q, i) => { const r = l[(i + 1) % l.length]; return a + Math.hypot(p.getX(q) - p.getX(r), p.getY(q) - p.getY(r), p.getZ(q) - p.getZ(r)); }, 0); loops.sort((a, b) => len(b) - len(a)); const out = Array.from(ix);
  for (const l of loops.slice(2)) { const q = l.slice(); while (q.length > 3) { let b = 0, bd = 9; for (let i = 0; i < q.length; i++) { const a = q[(i + q.length - 1) % q.length], c = q[(i + 1) % q.length], d = Math.hypot(p.getX(a) - p.getX(c), p.getY(a) - p.getY(c), p.getZ(a) - p.getZ(c)); if (d < bd) { bd = d; b = i; } } out.push(q[(b + q.length - 1) % q.length], q[b], q[(b + 1) % q.length]); q.splice(b, 1); } out.push(...q); } return out;
}
const bodyLod = async (g) => { const L = []; g.scene.traverse((o) => { if (o.isMesh && o.geometry.userData.lod) L.push([o.geometry, o.material.name]); }); for (const [q, name] of L) { const d = q.userData.lod, [a, b] = await Promise.all([d.far, d.shadow].map((i) => g.parser.getDependency('accessor', i))); if (name === 'mask_op') { const f = patchHoles(q, a.array); q.setIndex(patchHoles(q, q.index.array)); smoothBack(q); lodSet(q, f, b.array); } else lodSet(q, a.array, b.array); if (name === 'hsetband_op') { const p = q.attributes.position; for (let i = 0; i < p.count; i++) { const t = Math.max(0, Math.min(1, (p.getY(i) - 1.76) / 0.1)); p.setY(i, p.getY(i) - 0.01 * t * t * (3 - 2 * t)); } } } };
// 리깅 캐릭터 인스턴스 (스켈레톤 복제 + 애니메이션 믹서)
const tintCache = {};
// 실사 군인 리그: 조준·사망 클립이 없어 팔 자세와 쓰러짐은 코드로 처리한다
// 한 몸을 나눠 그리는 메시들이 뼈대 하나를 같이 쓰게 한다 (뼈 텍스처 업로드 1회)
function shareSkel(root) { const by = {}; root.traverse((o) => { if (o.isSkinnedMesh) { const k = o.skeleton.bones.length + o.skeleton.bones[0].uuid; if (by[k]) o.skeleton = by[k]; else by[k] = o.skeleton; } }); return root; }
export function makeChar(name, tint) {
  const g = A.chars[name]; if (!g) return null;
  const root = shareSkel(SkeletonUtils.clone(g.scene)), mixer = new THREE.AnimationMixer(root), acts = {};
  if (tint) root.traverse((o) => { if (!o.isMesh) return; const k = o.material.uuid + tint; o.material = tintCache[k] || (tintCache[k] = Object.assign(o.material.clone(), { color: new THREE.Color(tint) })); });
  for (const c of g.animations) acts[c.name.split('|').pop()] = mixer.clipAction(c);
  const bones = {}, find = (...ns) => { let r = null; root.traverse((o) => { if (!r && o.isBone && ns.includes(o.name)) r = o; }); return r; }; // 리그별 팔 본 이름
  bones.RightArm = find('mixamorigRightArm', 'R_arm', 'Upper_Arm_R'); bones.RightForeArm = find('mixamorigRightForeArm', 'R_elbow', 'Lower_Arm_R');
  bones.LeftArm = find('mixamorigLeftArm', 'L_arm', 'Upper_Arm_L'); bones.LeftForeArm = find('mixamorigLeftForeArm', 'L_elbow', 'Lower_Arm_L');
  const kid = (b) => (b && b.children.find((c) => c.isBone)) || null; bones.RightHand = kid(bones.RightForeArm); bones.LeftHand = kid(bones.LeftForeArm);
  bones.fingers = []; for (const h of [bones.RightHand, bones.LeftHand]) if (h) h.traverse((o) => { if (o.isBone && o !== h && !/4$|_end/i.test(o.name)) bones.fingers.push({ b: o, thumb: /thumb/i.test(o.name), left: h === bones.LeftHand }); });
  root.traverse((o) => { if (o.isMesh && o.material && !o.material.userData.env) { o.material = tintCache[o.material.uuid + 'env'] || (tintCache[o.material.uuid + 'env'] = o.material.clone()); o.material.userData.env = 1; o.material.envMapIntensity = 0.35; o.material.metalness = Math.min(o.material.metalness, 0.3); } }); // 천·피부는 반사를 줄인다
  // 천 재질: 대원은 looks.js 에서 칠한다, 적=니트·코듀라 (fabric.js)
  const FAB = { enemy_thug: [[/./, { weave: 2 }]], civilian_suit: [[/./, { weave: 4, suit: 1 }]] }[name];
  if (FAB || name === 'operator_t2') root.traverse((o) => { if (!o.isMesh || !o.material) return; const m = o.material, f = FAB && FAB.find(([re]) => re.test(m.name || '')); if (name === 'operator_t2') { if (/^(boots|glove)/.test(m.name)) m.envMapIntensity = 0.25; if (/^nvg/.test(m.name)) m.envMapIntensity = 0.8; if (/^nvg/.test(m.name) && !m.userData.fl) { m.userData.fl = 1; nvgMat(m); m.needsUpdate = true; } } if (!f || m.userData.fab) { return; } o.material = tintCache[m.uuid + 'fab'] || (tintCache[m.uuid + 'fab'] = (() => { const c = fabric(m.clone(), f[1]); c.userData.fab = 1; c.roughness = 0.94; c.roughnessMap = null; c.metalness = 0; c.metalnessMap = null; c.envMapIntensity = 0.22; if (f[1].camo) c.color.setRGB(1, 1, 1); if (f[1].dim) c.color.multiplyScalar(f[1].dim); return c; })()); });
  return { name, root, mixer, acts, cur: null, bones, arms: !!(bones.RightArm && bones.RightForeArm && bones.LeftArm && bones.LeftForeArm) };
}
// 시민 옷 색 바꾸기. 셰이더는 그대로 쓰고 색만 다르다
export function suitTint(root, c) { const v = { value: new THREE.Vector3(...c) }; root.traverse((o) => { const m = o.isMesh && o.material; if (!m || !m.userData.fab) return; const k = m.uuid + c; o.material = tintCache[k] || (tintCache[k] = Object.assign(fabric(m.clone(), { weave: 4, suit: 1, u: { uWl: v } }), {})); }); }
export function playAnim(ch, name, { once = false, fade = 0.15, speed = 1 } = {}) {
  const a = ch.acts[(ch.alias && ch.alias[name]) || name]; if (!a) return; a.timeScale = speed;
  if (ch.cur === a) return;
  a.reset(); a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity); a.clampWhenFinished = once;
  if (ch.cur) a.crossFadeFrom(ch.cur, fade, false); a.play(); ch.cur = a;
}
// 소품을 지정한 바닥 면적(가로×세로, m)에 맞춰 축소·정렬. 원점은 바닥 중심.
export function fitProp(name, w, d, maxH = 1.7, keep = false) { // keep: 모델의 앞면(+z)을 그대로 둔다
  if (Array.isArray(name)) { for (const n of name) { const r = fitProp(n, w, d, maxH, keep); if (r) return r; } return null; }
  const g = A.props[name]; if (!g) return null;
  const m = g.scene.clone(true), wrap = new THREE.Group(); let box = new THREE.Box3().setFromObject(m), s = box.getSize(new THREE.Vector3());
  if (!keep && (s.z > s.x) !== (d > w)) { m.rotation.y = Math.PI / 2; m.updateMatrixWorld(true); box = new THREE.Box3().setFromObject(m); s = box.getSize(new THREE.Vector3()); }
  const k = Math.min(w / s.x, d / s.z, maxH / s.y, g.parser ? 1.3 : 99), c = box.getCenter(new THREE.Vector3());
  m.position.set(-c.x * k, -box.min.y * k, -c.z * k); m.scale.multiplyScalar(k); wrap.add(m); wrap.userData.h = s.y * k; return wrap;
}
const GUN_LEN = { 'rifle-m4': 0.8, 'rifle-ak': 0.88, smg: 0.5, shotgun: 0.95, pistol: 0.2 };
export const GUN_OF = { marsl: 'rifle-m4', mpx: 'smg', m1014: 'shotgun', mk18: 'rifle-m4', hk416: 'rifle-m4', mp7: 'smg', m870: 'shotgun', g19: 'pistol', ak: 'rifle-ak', ak74m: 'rifle-ak', ak105: 'rifle-ak', ak12: 'rifle-ak', aksu: 'rifle-ak', uzi: 'smg' };
const GUN2 = { mp7: 'mp7', m870: 'shotgun_870', g19: 'pistol_9mm', ak: 'ak47', uzi: 'uzi' };
// 탄창 분리: 실사 총 메시에서 탄창 삼각형만 떼어 따로 움직일 수 있는 메시로 만든다 (원본 좌표: x 총구, y 위)
const MAGBOX = { ak: { c: [0.117, 0.262, -0.116, 0.079] }, uzi: { c: [-0.007, 0.034, -0.096, 0.062], w: 0.0168 }, mp7: { c: [-0.025, 0.055, -0.168, 0.011] }, g19: { c: [-0.046, 0.03, -0.045, 0.0705], w: 0.0095, y: 0.06 } };
function splitMag(root, wid) {
  if (root.userData.magDone) return; root.userData.magDone = true; const M = MAGBOX[wid]; if (!M) return; root.updateMatrixWorld(true); const inv = root.matrixWorld.clone().invert(), ms = []; root.traverse((o) => { if (o.isMesh) ms.push(o); });
  for (const o of ms) {
    const g = o.geometry, p = g.attributes.position, n = p.count, xf = inv.clone().multiply(o.matrixWorld), X = new Float32Array(n), Y = new Float32Array(n), Z = new Float32Array(n), v = new THREE.Vector3(), ix = g.index ? g.index.array : Uint32Array.from({ length: n }, (_, i) => i), id = new Int32Array(n), key = new Map();
    for (let i = 0; i < n; i++) { v.fromBufferAttribute(p, i).applyMatrix4(xf); X[i] = v.x; Y[i] = v.y; Z[i] = Math.abs(v.z); const k = Math.round(v.x * 5e4) + ',' + Math.round(v.y * 5e4) + ',' + Math.round(v.z * 5e4); let q = key.get(k); if (q === undefined) key.set(k, q = i); id[i] = q; }
    let inMag;
    if (M.c) { const f = (a) => { while (id[a] !== a) { id[a] = id[id[a]]; a = id[a]; } return a; }; for (let i = 0; i < ix.length; i += 3) { const a = f(ix[i]), b = f(ix[i + 1]), c = f(ix[i + 2]); id[b] = a; id[f(c)] = f(a); }
      const bx = new Map(); for (let i = 0; i < n; i++) { const r = f(i); let b = bx.get(r); if (!b) bx.set(r, b = [9, -9, 9, -9, 0]); b[0] = Math.min(b[0], X[i]); b[1] = Math.max(b[1], X[i]); b[2] = Math.min(b[2], Y[i]); b[3] = Math.max(b[3], Y[i]); b[4] = Math.max(b[4], Z[i]); }
      inMag = (a) => { const b = bx.get(f(a)); return b[0] >= M.c[0] && b[1] <= M.c[1] && b[2] >= M.c[2] && b[3] <= M.c[3] && !(b[4] > M.w) && !(b[2] > M.y); }; // y: 이보다 위에서 시작하는 조각은 슬라이드 쪽, w: 이보다 바깥에 있는 조각은 손잡이 옆판·멈치라 탄창이 아니다
    } else inMag = (a, b, c) => { const x = (X[a] + X[b] + X[c]) / 3, y = (Y[a] + Y[b] + Y[c]) / 3; return x > M.t[0] && x < M.t[1] && y > M.t[2] && y < M.t[3]; };
    const A1 = [], B1 = []; for (let i = 0; i < ix.length; i += 3) (inMag(ix[i], ix[i + 1], ix[i + 2]) ? B1 : A1).push(ix[i], ix[i + 1], ix[i + 2]);
    if (!B1.length) continue; const part = (l) => { const q = new THREE.BufferGeometry(); for (const k in g.attributes) q.setAttribute(k, g.attributes[k]); q.setIndex(n > 65535 ? new THREE.Uint32BufferAttribute(l, 1) : new THREE.Uint16BufferAttribute(l, 1)); q.boundingSphere = g.boundingSphere; q.boundingBox = g.boundingBox; return q; };
    const mg = new THREE.Mesh(part(B1), o.material); mg.name = 'MAG'; mg.castShadow = true; mg.receiveShadow = true; mg.position.copy(o.position); mg.quaternion.copy(o.quaternion); mg.scale.copy(o.scale); o.parent.add(mg); o.geometry = part(A1);
  }
}
export function makeGun(wid) {
  if (HOST[wid] && HOST[wid].f && PARTS[HOST[wid].f]) { const w = new THREE.Group(); w.userData.v2 = true; w.userData.wid = wid; w.userData.mags = []; attachMods(w, wid, null); return w; } // 조립식 실물 총
  const g2 = A.guns2[GUN2[wid]]; // 실사 모델: 미터 단위, 원점 = 권총손잡이, 총구 +X
  if (g2) { splitMag(g2.scene, wid); splitScene(g2.scene, wid); const m2 = g2.scene.clone(true), w2 = new THREE.Group(); m2.rotation.y = -Math.PI / 2; w2.add(m2); w2.userData.v2 = true; w2.userData.wid = wid; const bb = new THREE.Box3().setFromObject(w2); w2.userData.mz = bb.max.z; w2.userData.bz = bb.min.z; w2.userData.top = bb.max.y; w2.updateMatrixWorld(true); w2.userData.mags = []; w2.traverse((o) => { if (o.name === 'MAG') { o.updateMatrix(); o.matrixAutoUpdate = false; w2.userData.mags.push({ o, m0: o.matrix.clone(), pm: w2.matrixWorld.clone().invert().multiply(o.parent.matrixWorld) }); } else if (o.name.startsWith('ACT_')) { o.userData.noLod = true; addPiece(w2.userData, o, o.name.slice(4), w2.matrixWorld.clone().invert().multiply(o.parent.matrixWorld)); } }); return w2; }
  const n = GUN_OF[wid], g = A.guns[n]; if (!g) return null;
  const m = g.scene.clone(true), box = new THREE.Box3().setFromObject(m), k = GUN_LEN[n] / (box.max.x - box.min.x), wrap = new THREE.Group();
  m.scale.multiplyScalar(k); m.rotation.y = -Math.PI / 2; wrap.add(m); return wrap; // 총구 +X → +Z(전방)
}

// 본의 길이 축(로컬 Y)을 월드 방향 dir 로 향하게 한다 (부모부터 순서대로 호출)
const _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion(), _va = new THREE.Vector3(), _vb = new THREE.Vector3();
function aimBone(bone, dir) {
  bone.updateWorldMatrix(true, false); bone.getWorldQuaternion(_qa); _va.set(0, 1, 0).applyQuaternion(_qa);
  _qb.setFromUnitVectors(_va, dir).multiply(_qa); bone.parent.getWorldQuaternion(_qa); bone.quaternion.copy(_qa.invert().multiply(_qb));
}
const POSES = { // 유닛 기준(+Z 전방, 오른손 = -X) 방향: [윗팔R, 아랫팔R, 윗팔L, 아랫팔L]
  ready: [[-0.25, -0.8, 0.45], [0.55, 0.05, 0.85], [0.2, -0.5, 0.85], [-0.6, 0.2, 0.75]],
  low: [[-0.2, -0.95, 0.2], [0.6, -0.45, 0.65], [0.25, -0.8, 0.55], [-0.6, -0.25, 0.75]],
  hands: [[-0.55, 0.75, 0.2], [0.1, 1, 0.1], [0.55, 0.75, 0.2], [-0.1, 1, 0.1]],
};
// 2관절 IK: 양손(손목)을 총의 손잡이·총열덮개에 실제로 붙인다
const _s = new THREE.Vector3(), _e = new THREE.Vector3(), _h = new THREE.Vector3(), _t = new THREE.Vector3(), _n = new THREE.Vector3(), _p = new THREE.Vector3();
const GRIP = { // 총 로컬(+Z 총구) 기준 손목 위치 [오른손, 왼손]
  rifle: [[-0.01, -0.05, -0.015], [0.05, 0.005, 0.4]], smg: [[-0.01, -0.05, -0.015], [0.045, -0.01, 0.2]],
  shotgun: [[-0.01, -0.04, -0.03], [0.045, -0.02, 0.4]], pistol: [[-0.01, -0.05, -0.01], [0.03, -0.06, 0.0]],
};
const GRIP_OF = { marsl: 'rifle', mpx: 'smg', m1014: 'shotgun', mk18: 'rifle', hk416: 'rifle', ak: 'rifle', ak74m: 'rifle', ak105: 'rifle', ak12: 'rifle', aksu: 'rifle', mp7: 'smg', uzi: 'smg', m870: 'shotgun', g19: 'pistol' };
function ik2(up, fore, hand, target, pole) {
  up.updateWorldMatrix(true, false); up.getWorldPosition(_s); fore.getWorldPosition(_e); hand.getWorldPosition(_h);
  const l1 = _e.distanceTo(_s), l2 = _h.distanceTo(_e) + 0.085; /* 손바닥 중심이 목표에 닿도록 */ _n.copy(target).sub(_s); const d = Math.max(0.05, Math.min(l1 + l2 - 0.004, _n.length())); _n.normalize();
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), hh = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  _p.copy(pole).addScaledVector(_n, -_n.dot(pole)).normalize(); _e.copy(_s).addScaledVector(_n, a).addScaledVector(_p, hh); // 팔꿈치
  _t.copy(_s).addScaledVector(_n, d);
  aimBone(up, _va2.copy(_e).sub(_s).normalize()); aimBone(fore, _va2.copy(_t).sub(_e).normalize());
}
const _va2 = new THREE.Vector3(), _tg = new THREE.Vector3(), _pl = new THREE.Vector3();
export function gripArms(ch, gun, unitQuat) {
  const b = ch.bones; if (!b.RightHand || !b.LeftHand) return false; const G2 = GRIP[GRIP_OF[gun.userData.wid] || 'rifle'];
  gun.updateWorldMatrix(true, false);
  ik2(b.RightArm, b.RightForeArm, b.RightHand, gun.localToWorld(_tg.set(G2[0][0], G2[0][1], G2[0][2])), _pl.set(-0.75, -1, -0.35).applyQuaternion(unitQuat));
  const lz = GRIP_OF[gun.userData.wid] === 'pistol' ? G2[1][2] : Math.min(G2[1][2], (gun.userData.mz || 0.5) - 0.1); // C클램프: 총구 바로 뒤까지 뻗는다
  ik2(b.LeftArm, b.LeftForeArm, b.LeftHand, gun.localToWorld(_tg.set(G2[1][0], G2[1][1], lz)), _pl.set(1, -0.35, -0.15).applyQuaternion(unitQuat));
  const F = (typeof window !== 'undefined' && window.__fc) || FC; // 손가락을 말아 쥔다
  for (const f of b.fingers) { const r = (f.thumb ? F.t : F.r) * (f.left ? F.l : 1); _qf.setFromAxisAngle(F.axis === 'x' ? _ax : _az, r); f.b.quaternion.multiply(_qf); }
  return true;
}
const FC = { axis: 'x', r: 0.9, t: 0.3, l: 1 }, _qf = new THREE.Quaternion(), _ax = new THREE.Vector3(1, 0, 0), _az = new THREE.Vector3(0, 0, 1);
export function poseArms(ch, unitQuat, pose) {
  const b = ch.bones, P = POSES[pose]; if (!b || !P || !b.RightArm) return;
  [b.RightArm, b.RightForeArm, b.LeftArm, b.LeftForeArm].forEach((bone, i) => { if (bone) aimBone(bone, _vb.set(P[i][0], P[i][1], P[i][2]).normalize().applyQuaternion(unitQuat)); });
}
import { share } from './mem_free.js'; share(() => [A, tintCache]); /* 한 번 만들어 계속 쓰는 것(판이 끝나도 풀지 않는다) */
