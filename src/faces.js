// 대원 얼굴·머리·체격: 헬멧과 복면이 한 덩어리인 머리 메시에서 헬멧만 남기고, 그 아래에 저마다 다른 실제 얼굴을 넣는다
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { A } from './assets.js';
import { fabric } from './fabric.js';
import { eyewear, nvgOver } from './eyewear.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const FACE = [['o1', '1번'], ['o2', '2번'], ['o3', '3번'], ['o4', '4번'], ['o5', '5번'], ['o6', '6번'], ['o7', '7번'], ['o8', '8번']];
export const SKIN = { o1: 0x9a765c, o2: 0x93705a, o3: 0x86604c, o4: 0x9c7863, o5: 0x865d45, o6: 0x8f6853, o7: 0x8a6643, o8: 0x8c6856 }; // 걷은 소매 아래 살색
export const BODY = { std: ['보통', 1, 1, 1], slim: ['날렵한', 0.94, 1, 0.95], big: ['우람한', 1.08, 1.03, 1.08], tall: ['키 큰', 1, 1.045, 1], stout: ['다부진', 1.07, 0.965, 1.07] };
// 헬멧만: 테두리보다 위에 있고 머리통 바깥에 있는 면
const helmGeo = new WeakMap();
function helmOnly(g) {
  if (helmGeo.has(g)) return helmGeo.get(g); const p = g.attributes.position, n = Math.min(g.index.count, g.drawRange.count), a = g.index.array, r = [];
  const keep = (i) => { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), rim = z > 0.09 ? 1.7215 : z > 0.05 ? 1.688 + (z - 0.05) * 0.84 : z < -0.05 ? 1.694 : 1.686; return y > rim && (y > 1.8 || (x / 0.086) ** 2 + ((z - 0.012) / (z > 0.012 && y < 1.74 ? 0.122 : 0.112)) ** 2 > 1); };
  for (let i = 0; i < n; i += 3) if (keep(a[i]) && keep(a[i + 1]) && keep(a[i + 2])) r.push(a[i], a[i + 1], a[i + 2]);
  const h = new THREE.BufferGeometry(); for (const k in g.attributes) h.setAttribute(k, g.attributes[k]); h.setIndex(r); h.boundingSphere = g.boundingSphere; h.boundingBox = g.boundingBox; h.userData = { own: g }; helmGeo.set(g, h); return h;
}
const UP = 0.036, TONE = { o7: [0.9, 0.93, 1.12] }; const parts = {}; // 얼굴 하나 = 살갗 + (있으면) 머리카락. 목과 머리 두 뼈에 나눠 붙인다
function facePart(id, squash) {
  const key = id + (squash || ''); if (parts[key]) return parts[key]; const src = A.chars.heads && A.chars.heads.scene.getObjectByName(id); if (!src) return null; const out = []; src.updateWorldMatrix(true, true);
  src.traverse((o) => { if (!o.isMesh) return; const hair = /opacity/.test(o.material.name); if (squash && hair) return; const g = o.geometry.clone().applyMatrix4(o.matrixWorld).translate(0, UP, 0), p = g.attributes.position, n = p.count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); if (squash) { const k = squash === 'c' ? sm(1.742, 1.768, y) : sm(1.722, 1.75, y), cp = squash === 'c', q = Math.hypot(x / (cp ? 0.078 : 0.08), (z - 0.018) / (cp ? 0.097 : 0.106)); if (q > 1) { const f = 1 + (1 / q - 1) * k; x *= f; z = 0.018 + (z - 0.018) * f; } if (cp && y > 1.79) y = 1.79 + (y - 1.79) * 0.6; p.setXYZ(i, x, y, z); } const w = sm(1.59, 1.67, y), c = sm(1.58, 1.52, y); si.set([0, 1, 2, 0], i * 4); sw.set([c, (1 - c) * (1 - w), (1 - c) * w, 0], i * 4); }
    g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); const m = o.material.clone(); m.envMapIntensity = 0.3; m.metalness = 0; if (TONE[id]) m.color.setRGB(...TONE[id]); m.name = (hair ? 'hair' : 'face') + '_real'; if (hair) { m.side = THREE.DoubleSide; m.alphaTest = 0.42; m.transparent = false; m.roughness = 0.75; } else m.roughness = 0.62; out.push({ g, m }); });
  return (parts[key] = out);
}
// 머리에 쓰는 것: 야구 모자(여섯 폭 + 휜 챙)와 통신 헤드셋. 머리 뼈 하나에 붙는다
const onHead = (g) => { const n = g.attributes.position.count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4); for (let i = 0; i < n; i++) { si[i * 4] = 2; sw[i * 4] = 1; } g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); return g; };
let capG = null; const setG = {}; const capM = {};
function capGeo() {
  if (capG) return capG; const pos = [], col = [], idx = [], N = 72, R = 14, cy = 1.768, cz = 0.016, RX = 0.0885, RZ = 0.1085, vert = (x, y, z, k = 1) => { pos.push(x, y, z); col.push(k, k, k); return pos.length / 3 - 1; };
  const rim = (c) => 0.012 * c - 0.004, rows = [];
  for (let j = 0; j <= R; j++) { const t = j / R, row = [], e = Math.cos(t * Math.PI / 2) ** 0.78, yy = Math.sin(t * Math.PI / 2); for (let i = 0; i <= N; i++) { const a = (i / N) * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a), q = (i % 12) / 12, seam = Math.min(q, 1 - q) < 0.05, f = 1 + (c > 0 ? 0.05 * c * Math.sin(t * Math.PI) : 0); row.push(vert(s * RX * e * (seam ? 0.988 : 1), cy + rim(c) * (1 - t) + 0.086 * yy, cz + c * RZ * e * f * (seam ? 0.988 : 1), (seam ? 0.55 : 1) * (j === 1 ? 0.72 : 1))); } rows.push(row); }
  for (let j = 0; j < R; j++) for (let i = 0; i < N; i++) { const a = rows[j][i], b = rows[j][i + 1], c = rows[j + 1][i + 1], d = rows[j + 1][i]; idx.push(a, b, c, a, c, d); }
  for (const dy of [0, -0.0035]) { const br = []; for (let j = 0; j <= 8; j++) { const t = j / 8, row = []; for (let i = 0; i <= 24; i++) { const u = i / 24 * 2 - 1, a = u * 1.05, c = Math.cos(a), x0 = Math.sin(a) * (RX - 0.003), z0 = cz + c * (RZ - 0.003), l = 0.072 * Math.max(0, 1 - Math.abs(u) ** 2.4) ** 0.6; row.push(vert(x0 * (1 - 0.06 * t), cy + rim(c) + 0.003 + dy - t * 0.014 * (l / 0.072) - 0.011 * u * u * t, z0 + l * t, dy ? 0.5 : j === 6 || j === 4 ? 0.8 : 1)); } br.push(row); } for (let j = 0; j < 8; j++) for (let i = 0; i < 24; i++) { const a = br[j][i], b = br[j][i + 1], c = br[j + 1][i + 1], d = br[j + 1][i]; dy ? idx.push(a, b, c, a, c, d) : idx.push(a, c, b, a, d, c); } }
  { const o = vert(0, cy + 0.0895, cz, 0.7); for (let i = 0; i <= 12; i++) { const a = i / 12 * 2 * Math.PI; vert(Math.sin(a) * 0.007, cy + 0.0862, cz + Math.cos(a) * 0.007, 0.6); if (i) idx.push(o, o + i, o + i + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return (capG = onHead(g));
}
function setGeo(k) { // 귀덮개·머리띠·마이크
  if (setG[k]) return setG[k]; const L = [], add = (g, k, m) => { g = g.index ? g.toNonIndexed() : g; g.applyMatrix4(m); g.deleteAttribute('uv'); const n = g.attributes.position.count; g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(k), 3)); L.push(g); }, M = (x, y, z, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(1, 1, 1));
  for (const s of [-1, 1]) { add(new RoundedBoxGeometry(0.018, 0.07, 0.056, 4, 0.009), 0.35, M(s * 0.083, 1.722, 0.008, 0, 0, s * 0.06)); add(new RoundedBoxGeometry(0.02, 0.06, 0.046, 4, 0.009), 1, M(s * 0.096, 1.723, 0.008, 0, 0, s * 0.06)); add(new RoundedBoxGeometry(0.004, 0.034, 0.008, 2, 0.002), 0.5, M(s * 0.107, 1.725, 0.008, 0, 0, s * 0.06)); }
  const arc = []; for (let i = 0; i <= 24; i++) { const a = i / 24 * Math.PI; arc.push(V(Math.cos(a) * (0.1 - (k ? 0 : 0.012) * Math.sin(2 * a) ** 2), 1.752 + Math.sin(a) ** 0.8 * (k ? 0.111 : 0.09), 0.008 - 0.006 * Math.sin(a))); }
  { const cv = new THREE.CatmullRomCurve3(arc), g = new THREE.TubeGeometry(cv, 40, 0.0052, 8); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i); p.setZ(i, 0.004 + (z - 0.004) * 1.9); } g.computeVertexNormals(); add(g, 0.7, M(0, 0, 0)); }
  add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0.1, 1.71, 0.03), V(0.097, 1.682, 0.075), V(0.07, 1.664, 0.12), V(0.036, 1.66, 0.144)]), 24, 0.0021, 6), 0.5, M(0, 0, 0)); add(new RoundedBoxGeometry(0.022, 0.012, 0.012, 3, 0.005), 0.4, M(0.028, 1.66, 0.147, 0, -0.5, 0));
  return (setG[k] = onHead(mergeGeometries(L)));
}
const capMat = (c) => capM[c] || (capM[c] = Object.assign(fabric(new THREE.MeshStandardMaterial({ color: c, roughness: 0.95, metalness: 0, envMapIntensity: 0.22, side: THREE.DoubleSide, vertexColors: true }), { weave: 3 }), { name: 'cap' }));
let setM = null; const setMat = () => setM || (setM = new THREE.MeshStandardMaterial({ color: 0x33362f, roughness: 0.62, metalness: 0.05, envMapIntensity: 0.4, vertexColors: true, name: 'headset' }));
const noGog = new WeakMap(); // 모델에 붙은 검은 띠 고글의 테두리는 늘 뺀다(보안경은 eyewear.js)
function noGoggle(g) { if (noGog.has(g)) return noGog.get(g); const p = g.attributes.position, n = Math.min(g.index.count, g.drawRange.count), a = g.index.array, r = []; for (let i = 0; i < n; i += 3) if (p.getY(a[i]) < 1.68) r.push(a[i], a[i + 1], a[i + 2]); const h = new THREE.BufferGeometry(); for (const k in g.attributes) h.setAttribute(k, g.attributes[k]); h.setIndex(r); h.boundingSphere = g.boundingSphere; h.boundingBox = g.boundingBox; h.userData = { own: g }; noGog.set(g, h); return h; }
export function setHead(mesh, rig, L, { hd = false, night = false, cap = 0x3d4233 } = {}) {
  const ud = mesh.userData; for (const m of ud.face || []) m.parent && m.parent.remove(m); ud.face = []; const helm = hd || night || L.top === 'helm', half = helm && L.cover === 'half', F = half ? null : facePart(L.who, helm ? 'h' : L.top === 'cap' ? 'c' : ''), B = BODY[L.bod] || BODY.std; mesh.scale.set(B[1], B[2], B[3]);
  const eye = L.eye === 'on' && !/bite|heavy/.test(hd); let headG = null; mesh.traverse((o) => { const n = o.isMesh && ((o.userData.lk0 || o.material).name || ''); if (!n) return;
    if (/^head_op/.test(n)) { const full = (o.geometry.userData && o.geometry.userData.own) || o.geometry; headG = full; o.geometry = F && helm ? helmOnly(full) : full; o.visible = !F || helm; }
    else if (/^lens_op/.test(n)) o.visible = false; else if (/^gearhard__all/.test(n)) { const full = (o.geometry.userData && o.geometry.userData.own) || o.geometry; o.geometry = noGoggle(full); } else if (/^nvg/.test(n)) { if (!helm) o.visible = false; else if (eye) o.material = nvgOver(o.material); } });
  if (!F && !eye) return; const P = rig.P0, K = ['chest', 'neck', 'head'], sk = new THREE.Skeleton(K.map((k) => rig.B[k]), K.map((k) => new THREE.Matrix4().compose(P[k], rig.R.q[k], V(1, 1, 1)).invert()));
  const put = (g, m, sh) => { const q = new THREE.SkinnedMesh(g, m); q.bind(sk, new THREE.Matrix4()); q.frustumCulled = false; q.castShadow = sh; q.receiveShadow = true; mesh.add(q); ud.face.push(q); };
  if (eye) { const f = F ? F.map((p) => p.g) : [headG]; for (const [g, m, sh] of eyewear(L.who, helm, half, L.gear, f, helm && F ? [helmOnly(headG)] : [])) put(g, m, sh); }
  if (!F) return; for (const p of F) put(p.g, p.m, true); if (!helm) { if (L.top === 'cap') put(capGeo(), capMat(cap), true); put(setGeo(L.top === 'cap' ? 1 : 0), setMat(), true); }
}
import { share } from './mem_free.js'; share(() => [parts, capG, setG, capM, setM]); /* 한 번 만들어 계속 쓰는 것(판이 끝나도 풀지 않는다) */
