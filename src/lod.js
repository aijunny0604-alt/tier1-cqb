// 거리별 간략화: 정점은 그대로 두고 삼각형 번호표만 [원본 | 멀리서 볼 때 | 그림자용] 세 벌로 이어 붙인다. 그릴 때 구간만 바꾸므로 재질·뼈대는 그대로
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { MeshoptSimplifier as S } from 'meshoptimizer/simplifier';
import { runNow } from './entry.js';

export const LOD = { near: 6.5, on: true };
const done = new WeakMap(), hooked = new WeakSet();
export const lodReady = S.ready;
const flat = (a, k) => { const n = a.count, r = new Float32Array(n * k); for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) r[i * k + j] = a.getComponent(i, j); return r; };
const build = (g, min) => runNow(steps(g, min));
function* steps(g, min) {
  if (done.has(g)) return done.get(g); done.set(g, null); if (!g.index || g.groups.length > 1 || g.morphAttributes.position || g.drawRange.count !== Infinity) return null;
  const N = g.index.count; if (N / 3 < min) return null;
  const p = flat(g.attributes.position, 3), nr = g.attributes.normal ? flat(g.attributes.normal, 3) : null, ix = Uint32Array.from(g.index.array), T = (r) => Math.max(36, Math.floor(N * r / 3) * 3);
  // 삼각형이 촘촘할수록 더 많이 줄인다
  const r1 = Math.min(0.6, Math.max(g.userData.lo ?? 0.14, 3200 / (N / 3))), r2 = Math.min(0.4, Math.max(0.03, 500 / (N / 3)));
  const a = nr ? S.simplifyWithAttributes(ix, p, 3, nr, 3, [0.25, 0.25, 0.25], null, T(r1), 0.02)[0] : S.simplify(ix, p, 3, T(r1), 0.02)[0]; yield;
  let b = S.simplify(a, p, 3, T(r2), 0.06)[0]; if (b.length > T(r2) * 1.8) b = S.simplifySloppy(a, p, 3, null, T(r2), 0.08)[0] || b; if (b.length < 30) b = a;
  const A = g.attributes.position.count > 65535 ? Uint32Array : Uint16Array, all = new A(N + a.length + b.length); all.set(ix); all.set(a, N); all.set(b, N + a.length);
  g.index = new THREE.BufferAttribute(all, 1); const L = { full: [0, N], far: [N, a.length], sh: [N + a.length, b.length] }; g.setDrawRange(0, N); done.set(g, L); return L;
}
// 파일에서 미리 만들어 온 번호표를 쓴다. keep(a, b, c) 를 주면 그 면만 남긴다
export function lodSet(g, far, sh) { const n = g.index.array, A = g.attributes.position.count > 65535 ? Uint32Array : Uint16Array, all = new A(n.length + far.length + sh.length); all.set(n); all.set(far, n.length); all.set(sh, n.length + far.length); g.index = new THREE.BufferAttribute(all, 1); const L = { full: [0, n.length], far: [n.length, far.length], sh: [n.length + far.length, sh.length] }; g.setDrawRange(0, n.length); done.set(g, L); return g; }
// 그림자용 형상 s 를 g 뒤에 이어 붙인다: 화면에는 g 만, 그림자판에는 s 만 그린다
export function lodShadow(g, s) { const n = g.attributes.position.count, h = new THREE.BufferGeometry(); for (const k in g.attributes) { const a = g.attributes[k], b = s.attributes[k], z = a.itemSize, q = new Float32Array((n + s.attributes.position.count) * z); for (let i = 0; i < n; i++) for (let c = 0; c < z; c++) q[i * z + c] = a.getComponent(i, c); if (b) for (let i = 0; i < b.count; i++) for (let c = 0; c < z; c++) q[(n + i) * z + c] = b.getComponent(i, c); h.setAttribute(k, new THREE.BufferAttribute(q, z)); } const A = g.index.array, B = s.index.array, I = new (n + s.attributes.position.count > 65535 ? Uint32Array : Uint16Array)(A.length + B.length); I.set(A); for (let i = 0; i < B.length; i++) I[A.length + i] = B[i] + n; h.setIndex(new THREE.BufferAttribute(I, 1)); h.setDrawRange(0, A.length); done.set(h, { full: [0, A.length], far: [0, A.length], sh: [A.length, B.length] }); return h; }
export function lodSame(g, h) { const L = done.get(g); h.index = g.index; h.boundingSphere = g.boundingSphere; h.boundingBox = g.boundingBox; if (L) { done.set(h, L); h.setDrawRange(...L.full); } return h; } // 번호표는 그대로 나눠 쓴다
export function lodPick(g, keep) { const a = g.index.array, L = done.get(g), h = new THREE.BufferGeometry(), S = L ? [L.full, L.far, L.sh] : [[0, a.length]], R = S.map(([o, n]) => { const r = []; for (let i = o; i < o + n; i += 3) if (keep(a[i], a[i + 1], a[i + 2])) r.push(a[i], a[i + 1], a[i + 2]); return r; }); for (const k in g.attributes) h.setAttribute(k, g.attributes[k]); h.boundingSphere = g.boundingSphere; h.boundingBox = g.boundingBox; h.setIndex(R[0]); return L ? lodSet(h, R[1], R[2]) : h; }
const v = new THREE.Vector3();
export function* lodPre(o, min = 900) { if (o.isMesh && !o.userData.noLod && !Array.isArray(o.material)) yield* steps(o.geometry, min); } // 그리는 갈고리 없이 번호표만 미리 만든다
export function lodify(root, min = 900) {
  root.traverse((o) => {
    if (!o.isMesh || o.userData.noLod || hooked.has(o) || Array.isArray(o.material)) return; const L = build(o.geometry, min); if (!L) return; hooked.add(o); const g = o.geometry, full = () => g.setDrawRange(L.full[0], L.full[1]);
    const pb = o.onBeforeRender; let cen = null; if (!o.isSkinnedMesh) { if (!g.boundingSphere) g.computeBoundingSphere(); cen = g.boundingSphere.center; }
    o.onBeforeRender = function (r, s, cam, ge, m, gr) { if (pb) pb.call(o, r, s, cam, ge, m, gr); if (cen) v.copy(cen).applyMatrix4(o.matrixWorld); else v.setFromMatrixPosition((o.skeleton.bones[0] || o).matrixWorld); const R = LOD.on && (o.isInstancedMesh || v.distanceTo(cam.position) > LOD.near) ? L.far : L.full; g.setDrawRange(R[0], R[1]); };
    o.onAfterRender = full; o.onBeforeShadow = () => { const R = LOD.on ? L.sh : L.full; g.setDrawRange(R[0], R[1]); }; o.onAfterShadow = full;
  });
}
export const weld = (g) => mergeVertices(g, 1e-5);
export const lodOf = (g) => done.get(g) || null; // breaks.js: 멀리서 볼 때의 삼각형으로 조각을 만든다
