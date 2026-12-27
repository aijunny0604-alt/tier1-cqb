// 적 드론의 회전 날개 하나는 재질 네댓 가지의 작은 조각이다. 돌 때는 거의 투명해서 재질 차이가 보이지 않으므로
//  색을 꼭짓점에 옮겨 날개마다 한 덩이로 합친다(드론 두 대의 그리기 호출 87번 → 절반 아래). 몸통은 그대로 둔다.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
export function weldRotors(root) {
  root.updateMatrixWorld(true); const M = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.52, metalness: 0.35, side: THREE.DoubleSide, name: 'rotorall' }), R = [], inv = new THREE.Matrix4(), mt = new THREE.Matrix4(), nm = new THREE.Matrix3(), v = new THREE.Vector3(); M.userData.lit = 1;
  root.traverse((o) => { if (/^rotor\d$/.test(o.name)) R.push(o); });
  for (const r of R) {
    const G = []; inv.copy(r.matrixWorld).invert(); r.traverse((o) => {
      if (!o.isMesh) return; const s = o.geometry, n = s.attributes.position.count, p = new Float32Array(n * 3), q = new Float32Array(n * 3), c = new Float32Array(n * 3), k = o.material.color; mt.multiplyMatrices(inv, o.matrixWorld); nm.getNormalMatrix(mt);
      for (let i = 0; i < n; i++) { v.fromBufferAttribute(s.attributes.position, i).applyMatrix4(mt).toArray(p, i * 3); v.fromBufferAttribute(s.attributes.normal, i).applyMatrix3(nm).normalize().toArray(q, i * 3); k.toArray(c, i * 3); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(q, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setIndex(s.index ? Array.from(s.index.array) : [...Array(n).keys()]); G.push(g);
    });
    const g = G.length > 1 && mergeGeometries(G); if (!g) continue; r.clear(); const m = new THREE.Mesh(g, M); m.name = r.name + '_all'; r.add(m);
  }
  return root;
}
