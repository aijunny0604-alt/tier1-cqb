// 대원 얼굴·머리·체격: 몸 모델에는 얼굴이 없다. 저마다 다른 얼굴을 목과 머리 뼈에 붙이고, 쓰개(헬멧·모자·복면·목토시·헤드셋)는 몸 모델의 부위를 켜고 끈다
import * as THREE from 'three';
import { A } from './assets.js';
import { LOD, lodSame, lodShadow } from './lod.js';
import { injectGI } from './gi.js';
import { eyewear } from './eyewear.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const FACE = [['o1', '1번'], ['o2', '2번'], ['o3', '3번'], ['o4', '4번'], ['o5', '5번'], ['o6', '6번'], ['o7', '7번'], ['o8', '8번']];
export const SKIN = { o1: [0.407, 0.175, 0.1], o2: [0.413, 0.188, 0.114], o3: [0.352, 0.147, 0.08], o4: [0.352, 0.153, 0.089], o5: [0.202, 0.078, 0.044], o6: [0.397, 0.168, 0.109], o7: [0.292, 0.114, 0.063], o8: [0.381, 0.153, 0.1] }; // 걷은 소매 아래 살색(얼굴 그림에서 잰 선형 값)
export const SKK = 0.85; // 얼굴과 팔에 함께 곱하는 밝기
export const BODY = { std: ['보통', 1, 1, 1], slim: ['날렵한', 0.94, 1, 0.95], big: ['우람한', 1.08, 1.03, 1.08], tall: ['키 큰', 1, 1.045, 1], stout: ['다부진', 1.07, 0.965, 1.07] };
const UP = 0.036, parts = {}, tuned = new WeakSet();
// 재질은 여덟 얼굴이 나눠 쓰는 것이 많으므로 복제하지 않고 파일에서 온 것을 한 번만 다듬는다
function tune(m) {
  if (tuned.has(m)) return m; tuned.add(m); m.metalness = 0; m.envMapIntensity = 0.3; m.color.setScalar(/face$/.test(m.name) ? SKK : 0.8); if (/^hair/.test(m.name)) { m.side = THREE.DoubleSide; m.transparent = false; m.roughness = 0.7; m.envMapIntensity = 0.25; m.onBeforeCompile = (sh) => { injectGI(sh); sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0')); }; m.customProgramCacheKey = () => 'hairN'; /* 가닥 뒷면이 새까맣게 뒤집히지 않게 */ } else if (m.name === 'eye') { m.roughness = 0.09; m.envMapIntensity = 0.6; m.side = THREE.FrontSide; } else { m.roughness = 1; m.side = THREE.FrontSide; } return m;
}
// 옷깃 속으로 들어가는 목살은 옷깃 안쪽 타원보다 밖으로 나오지 않게 한다(목 굵기는 얼굴마다 다르다)
function collarIn(p) { for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i) - 0.0165, r = Math.hypot(x, z) || 1, f = z / r, top = 1.617 - 0.014 * Math.max(0, f) ** 2 + 0.012 * Math.max(0, -f), w = sm(top + 0.004, top - 0.008, y), e = Math.hypot(x / 0.0675, z / 0.0695); if (w && e > 1 && e < 1.6) { const k = 1 + (1 / e - 1) * w * sm(1.4, 1.15, e); p.setX(i, x * k); p.setZ(i, p.getZ(i) + z * (k - 1)); } } }
// 그림 이음매에서 갈라진 점들의 법선을 같게 한다: 살을 안으로 들일 때 벌어지지 않는다
function seam(g) { const p = g.attributes.position, n = g.attributes.normal, M = new Map(); for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => Math.round(v * 2e4)).join(); (M.get(k) || M.set(k, []).get(k)).push(i); } for (const l of M.values()) if (l.length > 1) { const v = V(), q = V(); for (const i of l) v.add(q.fromBufferAttribute(n, i)); v.normalize(); for (const i of l) n.setXYZ(i, v.x, v.y, v.z); } }
// 얼굴 하나 = 가까이용(살갗, 옆머리, 윗머리, 수염, 눈, 속눈썹) + 게임 화면용(얼굴, 윗머리). 목과 머리 두 뼈에 나눠 붙인다. 가까이용은 늦게 받으므로 아직 없으면 비어 있다
function facePart(id) {
  const S = A.chars.heads && A.chars.heads.scene, H = A.chars.headsHi && A.chars.headsHi.scene; if (!S || !S.getObjectByName(id + '_lodface')) return null; if (parts[id] && (parts[id].hi || !H)) return parts[id];
  const one = (src, n) => { const o = src.getObjectByName(n); if (!o) return null; o.updateWorldMatrix(true, false); const g = o.geometry.clone().applyMatrix4(o.matrixWorld).translate(0, UP, 0); collarIn(g.attributes.position); if (!/^hair/.test(o.material.name)) seam(g); return { g, m: tune(o.material) }; };
  const shd = one(S, id + '_shadow'), bind = (g) => { const p = g.attributes.position, n = p.count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const y = p.getY(i) + 1.4 * Math.max(0, p.getZ(i) - 0.045), w = sm(1.59, 1.67, y), c = sm(1.58, 1.52, y); si.set([0, 1, 2, 0], i * 4); sw.set([c, (1 - c) * (1 - w), (1 - c) * w, 0], i * 4); } g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); return g; };
  const get = (src, L) => L.map((k) => { const nm = id + '_' + k, q = one(src, nm); if (!q) return null; const body = /skin|lodface/.test(k); return { g: bind(body && shd ? lodShadow(q.g, shd.g) : q.g), m: q.m, n: nm, top: /hairtop|lodtop/.test(k), side: k === 'hairside', beard: k === 'beard', skin: /skin|hairside/.test(k), sh: body || k === 'hairside' }; }).filter(Boolean);
  const far = get(S, ['lodface', 'lodtop']), near = H ? get(H, ['skin', 'hairside', 'hairtop', 'beard', 'eye', 'lash']) : []; for (const p of near) if (/skin$/.test(p.n)) { p.m.roughnessMap = p.m.metalnessMap = p.m.aoMap = far[0].m.roughnessMap; p.m.needsUpdate = true; } // 거칠기 그림은 게임용과 함께 쓴다
  for (const c of ['half', 'gaiter']) delete under[id + c]; return (parts[id] = { near, far, hi: !!H });
}
// 화면마다 카메라까지의 거리를 보고 가까이용과 게임 화면용 가운데 하나만 그린다
const moved = (g, f) => { const h = new THREE.BufferGeometry(), p = g.attributes.position, q = new Float32Array(p.count * 3), v = V(), n = V(); for (const k in g.attributes) h.setAttribute(k, g.attributes[k]); for (let i = 0; i < p.count; i++) { f(v.fromBufferAttribute(p, i), n.fromBufferAttribute(g.attributes.normal, i)); q.set([v.x, v.y, v.z], i * 3); } h.setAttribute('position', new THREE.BufferAttribute(q, 3)); return h; };
// 복면·목토시 밑의 살은 천을 뚫지 않게 조금 안으로 들인다
const under = {}; const tuck = (id, F, cover) => under[id + cover] || (under[id + cover] = Object.fromEntries(['near', 'far'].map((k) => [k, F[k].map((p) => { if (/eye|lash/.test(p.n)) return p; const g = moved(p.g, (v, n) => { const eye = sm(0.04, 0.06, v.z) * sm(1.68, 1.692, v.y) * sm(1.768, 1.756, v.y) * sm(0.058, 0.05, Math.abs(v.x)), w = cover === 'half' ? 1 - eye : sm(1.705, 1.685, v.y); v.addScaledVector(n, -0.007 * w); }); lodSame(p.g, g); return { ...p, g }; })])));
// 마이크: 천을 두르면 조금 앞으로 나온다
const mics = new WeakMap(); function micOut(g) { if (!mics.has(g)) { const h = moved(g, (v) => { const w = sm(0.075, 0.115, v.z); v.z += 0.011 * w; v.x += 0.007 * sm(0.05, 0.09, v.z) * Math.sign(v.x) * sm(0.02, 0.05, Math.abs(v.x)); }); lodSame(g, h); h.userData.own = g; mics.set(g, h); } return mics.get(g); }
const maskIn = new WeakMap(); function underCap(g) { if (!maskIn.has(g)) { const h = moved(g, (v, n) => v.addScaledVector(n, -0.011 * sm(1.755, 1.775, v.y))); lodSame(g, h); h.userData.own = g; maskIn.set(g, h); } return maskIn.get(g); }
class FaceLod extends THREE.Object3D { constructor(bone, near, far) { super(); this.isLOD = true; this.autoUpdate = true; this.bone = bone; this.near = near; this.far = far; } update(cam) { const e = this.bone.matrixWorld.elements, c = cam.matrixWorld.elements, n = this.near.length && (!LOD.on || Math.hypot(e[12] - c[12], e[13] - c[13], e[14] - c[14]) < LOD.near) || !this.far.length; for (const m of this.near) m.visible = n; for (const m of this.far) m.visible = !n; } }
// 가까이용 얼굴을 다 받은 뒤: 이미 서 있는 대원의 얼굴을 바꿔 단다
export const faceRefresh = (root) => { const L = []; root.traverse((o) => { if (o.userData.headArgs && o.userData.face && !o.userData.headHi) L.push(o); }); for (const o of L) setHead(o, ...o.userData.headArgs); return L.length; };
const WEAR = { helm_op: (k) => k.helm, hset_op: () => true, hsetarm_op: (k) => k.helm, hsetband_op: (k) => !k.helm && !k.cap, hsetbandcap_op: (k) => k.cap, cap_op: (k) => k.cap, mask_op: (k) => k.cover === 'half', gaiter_op: (k) => k.cover === 'gaiter', gaiterneck_op: (k) => k.cover === 'neck' };
export function setHead(mesh, rig, L, { hd = false, night = false } = {}) {
  const ud = mesh.userData; ud.headArgs = [rig, L, { hd, night }]; for (const m of ud.face || []) m.parent && m.parent.remove(m); ud.face = []; const k = { helm: hd || night || L.top === 'helm', cover: L.cover }; k.cap = !k.helm && L.top === 'cap'; let F = facePart(L.who); const B = BODY[L.bod] || BODY.std, half = k.cover === 'half'; mesh.scale.set(B[1], B[2], B[3]);
  const eye = L.eye === 'on' && !/bite|heavy/.test(hd), G = {}; mesh.traverse((o) => { const n = o.isMesh && ((o.userData.lk0 || o.material).name || ''); if (!n) return; if (WEAR[n]) { o.visible = !!WEAR[n](k); if (n === 'helm_op') { const g = o.geometry.userData.own || o.geometry, a = g.userData.altG || {}; o.geometry = a[half ? 'mask' : k.cover === 'gaiter' ? 'gaiter' : k.cover === 'neck' ? 'neck' : L.who] || g; } /* 턱끈: 얼굴과 천에 맞춘 모양을 고른다 */ if (n === 'mask_op') { const g = o.geometry.userData.own || o.geometry; o.geometry = k.cap || k.helm ? underCap(g) : g; } if (n === 'hset_op') { const g = o.geometry.userData.own || o.geometry; o.geometry = half || k.cover === 'gaiter' ? micOut(g) : g; } if (o.visible) G[n] = o.geometry; } else if (/^nvg/.test(n)) { if (!k.helm) o.visible = false; } });
  if (!F) return; ud.headHi = F.hi; if (half || k.cover === 'gaiter') F = tuck(L.who, F, k.cover); const P = rig.P0, K = ['chest', 'neck', 'head'], sk = new THREE.Skeleton(K.map((q) => rig.B[q]), K.map((q) => new THREE.Matrix4().compose(P[q], rig.R.q[q], V(1, 1, 1)).invert())), hide = (p) => p.top && (k.helm || k.cap || half) || p.side && half || p.beard && (half || k.cover === 'gaiter');
  const put = (to, g, m, sh) => { const q = new THREE.SkinnedMesh(g, m); q.bind(sk, new THREE.Matrix4()); q.frustumCulled = false; q.castShadow = sh; q.receiveShadow = true; to.add(q); return q; };
  const lod = new FaceLod(rig.B.head, [], []); for (const [l, r] of [[F.near, lod.near], [F.far, lod.far]]) for (const p of l) if (!hide(p)) r.push(put(lod, p.g, p.m, p.sh)); for (const m of lod.near) m.visible = false; mesh.add(lod); ud.face.push(lod);
  if (eye) { const f = F.near.filter((p) => p.skin).map((p) => p.g), on = []; if (half) f.push(G.mask_op); for (const n of ['helm_op', 'cap_op']) if (G[n]) on.push(G[n]); for (const [g, m, sh] of eyewear(L.who, k.helm, half, L.gear, f, on)) ud.face.push(put(mesh, g, m, sh)); }
}
// 작전에 들어갈 때 안 쓰는 얼굴의 큰 그림을 그래픽 카드에서 푼다(다시 쓰면 저절로 올라간다)
export const faceFree = () => { for (const k in parts) for (const p of parts[k].near) if (/skin$/.test(p.n)) { p.m.map.dispose(); p.m.normalMap.dispose(); } };
import { share } from './mem_free.js'; share(() => [parts, under]); /* 한 번 만들어 계속 쓰는 것(판이 끝나도 풀지 않는다) */
