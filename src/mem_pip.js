// 드론을 조종할 때 뜨는 '내 몸' 작은 창(세로 360점)을 싸게 찍기.
// 창에 보일 리 없는 것만 그 순간 빼고 바로 되돌린다: (1) 3점도 안 되는 잔 부품 (2) 창 안에 하나도 안 들어오는 묶음 물체(도시 전체에 흩어져 있어 저절로는 안 걸러진다).
import * as THREE from 'three';
const F = new THREE.Frustum(), M = new THREE.Matrix4(), W = new THREE.Matrix4(), B = new THREE.Sphere(), wide = new THREE.PerspectiveCamera(), at = new THREE.Vector3();
let list = [], due = 0, scn = null; const SMALL = 0.04, off = [];
const plain = (m) => !Array.isArray(m) && m.isMeshStandardMaterial && !m.transparent && !(m.emissive && m.emissive.getHex() && m.emissiveIntensity > 0);
// 뺄 목록 만들기. 창을 찍지 않는 화면에서 1초에 한 번 부른다
export function pipPlan(scene, cam, now) {
  if (now < due && scn === scene) return; due = now + 1000; scn = scene; list = []; at.copy(cam.position);
  wide.fov = cam.fov + 12; wide.aspect = cam.aspect * 1.15; wide.near = 0.1; wide.far = cam.far; wide.updateProjectionMatrix(); wide.matrixWorldInverse.copy(cam.matrixWorld).invert(); F.setFromProjectionMatrix(M.multiplyMatrices(wide.projectionMatrix, wide.matrixWorldInverse));
  scene.traverseVisible((o) => {
    if (!o.isMesh || o.children.length || !o.geometry) return; const g = o.geometry; if (!g.boundingSphere) { if (!o.isInstancedMesh) return; g.computeBoundingSphere(); }
    if (!o.isInstancedMesh) { if (!o.isSkinnedMesh && g.boundingSphere.radius * o.matrixWorld.getMaxScaleOnAxis() < SMALL && plain(o.material)) list.push([o, -1, 0]); return; }
    if (o.count > 4000 || o.customDepthMaterial) return; for (let i = 0; i < o.count; i++) { W.fromArray(o.instanceMatrix.array, i * 16).premultiply(o.matrixWorld); if (F.intersectsSphere(B.copy(g.boundingSphere).applyMatrix4(W))) return; }
    list.push([o, o.instanceMatrix.version, o.count]);
  });
}
export function pipHide(scene, cam) { off.length = 0; if (scn !== scene || at.distanceToSquared(cam.position) > 0.09) { due = 0; return; } for (const [o, v, n] of list) if (o.visible && (v < 0 || (o.instanceMatrix.version === v && o.count === n))) { o.visible = false; off.push(o); } }
export function pipShow() { for (const o of off) o.visible = true; off.length = 0; }
export function pipDrop() { list = []; scn = null; due = 0; }
