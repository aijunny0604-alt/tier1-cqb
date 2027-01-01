// 딸린 것의 흔들림: 배낭·파우치·헬멧에 단 것·멜빵에 걸린 총이 몸의 가속을 늦게 따라온다. 멈추면 가라앉는다
import * as THREE from 'three';
const V = () => new THREE.Vector3(), E = new THREE.Euler(), M1 = new THREE.Matrix4(), M2 = new THREE.Matrix4(), M3 = new THREE.Matrix4(), q0 = new THREE.Quaternion(), v1 = V(), v2 = V();
// 한 덩어리: 세기(k)·감쇠(c)·가속을 받는 정도(g)·가장 크게(lim, 라디안)·매단 자리(가슴 뼈 기준이 아니라 몸 기준의 높이와 앞뒤)
const KIND = { b: { k: 210, c: 10.5, g: 1.05, v: 0.8, lim: 0.1, y: 0.13, z: -0.15 }, f: { k: 300, c: 13, g: 0.8, v: 0.6, lim: 0.085, y: 0.06, z: 0.13 }, h: { k: 260, c: 11, g: 0.9, v: 0.5, lim: 0.1, y: 0.05, z: 0 }, n: { k: 620, c: 16, g: 1.1, v: 1, lim: 0.055, y: 0.2, z: 0.06 }, s: { k: 62, c: 5.2, g: 0.95, v: 0.35, lim: 0.3, y: 0, z: 0 } }, KS = Object.keys(KIND);
const proto = THREE.SkinnedMesh.prototype.updateMatrixWorld;
function hang(mesh, s) { // 통째로 흔들리는 장비: 뼈대는 그대로 두고 그릴 때 한 번 더 돌린다
  if (mesh.userData.sway) { mesh.userData.sway = s; return; } mesh.userData.sway = s;
  mesh.updateMatrixWorld = function (f) { proto.call(this, f); const w = this.userData.sway; if (w && w.live) this.bindMatrixInverse.multiply(w.S); };
}
function scan(rig, W) { // 입은 것이 바뀌면 다시 찾는다
  const top = rig.root.parent || rig.root; W.kids = top.children.length; W.seen = 0;
  top.traverse((o) => { if (!o.isSkinnedMesh) return; const n = (o.userData.lk0 || o.material).name || ''; if (/^gear__b_/.test(n)) hang(o, W.b); else if (/^gear__f_/.test(n)) hang(o, W.f); else if (/^nvg/.test(n)) hang(o, W.n); });
}
const make = (rig) => { const W = { p: V(), v: V(), a: V(), lv: 0, init: 0, t: 0, kids: -1, hold: 0 }; for (const k of KS) W[k] = { x: 0, z: 0, vx: 0, vz: 0, live: 0, S: new THREE.Matrix4() }; return rig.sway = W; };
// dt 마다 한 번. ox·oz·yaw: 사람이 선 자리와 방향
export function swayStep(rig, dt, ox, oz, yaw) {
  const W = rig.sway || make(rig), { B } = rig; if (dt <= 0) return; if (rig.fn % 90 === 0 || W.kids !== (rig.root.parent || rig.root).children.length) scan(rig, W);
  // 가슴이 움직인 빠르기와 그 변화 (몸 기준으로 돌려서). 숨쉬기 같은 작은 떨림은 거른다
  v1.setFromMatrixPosition(M1.multiplyMatrices(rig.root.matrix, chain(B.chest, rig.root))); const sy = Math.sin(yaw), cy = Math.cos(yaw), wx = ox + v1.x * cy + v1.z * sy, wy = v1.y, wz = oz - v1.x * sy + v1.z * cy;
  if (!W.init || Math.abs(wx - W.p.x) + Math.abs(wz - W.p.z) > 0.6) { W.init = 1; W.p.set(wx, wy, wz); W.v.set(0, 0, 0); W.a.set(0, 0, 0); W.lv = 0; W.yaw = yaw; return; }
  const e = 1 - Math.exp(-28 * dt), vx = W.v.x + ((wx - W.p.x) / dt - W.v.x) * e, vy = W.v.y + ((wy - W.p.y) / dt - W.v.y) * e, vz = W.v.z + ((wz - W.p.z) / dt - W.v.z) * e, cl = (x, m) => (x > m ? m : x < -m ? -m : x); let yr = yaw - W.yaw; yr = Math.atan2(Math.sin(yr), Math.cos(yr)) / dt; W.yaw = yaw;
  const gx = cl((vx - W.v.x) / dt, 22), gy = cl((vy - W.v.y) / dt, 22), gz = cl((vz - W.v.z) / dt, 22), ax = gx * cy - gz * sy, az = gx * sy + gz * cy, ya = cl((yr - W.lv) / dt * 0.14, 9); W.lv = yr; W.p.set(wx, wy, wz); W.v.set(vx, vy, vz);
    for (const k of KS) {
    const K = KIND[k], s = W[k], h = dt / 2; for (let i = 0; i < 2; i++) { s.vx += (-K.k * s.x - K.c * s.vx + (az * K.g + gy * K.v * (k === 'b' ? -1 : 1)) * 1.15) * h; s.vz += (-K.k * s.z - K.c * s.vz - (ax * K.g + ya) * 1.15) * h; s.x += s.vx * h; s.z += s.vz * h; }
    if (s.x > K.lim) { s.x = K.lim; s.vx *= 0.3; } else if (s.x < -K.lim) { s.x = -K.lim; s.vx *= 0.3; } if (s.z > K.lim) { s.z = K.lim; s.vz *= 0.3; } else if (s.z < -K.lim) { s.z = -K.lim; s.vz *= 0.3; }
    s.live = Math.abs(s.x) + Math.abs(s.z) + (Math.abs(s.vx) + Math.abs(s.vz)) * 0.05 > 0.0016 ? 1 : 0;
  }
  // 배낭·앞주머니·야시경: 몸 좌표에서 매단 자리를 축으로 돌린 행렬 → 화면 좌표로
  rig.root.updateWorldMatrix(true, false); const rw = rig.root.matrixWorld;
  for (const k of BFN) { const s = W[k]; if (!s.live) continue; const K = KIND[k]; v2.set(0, K.y, K.z); pivot(k === 'n' ? B.head : B.chest, rig, v2, v1); turn(s, v1, M2); s.S.multiplyMatrices(rw, M2).multiply(M3.copy(rw).invert()); }
  // 얹은 장비(허리 주머니·등짐): 뼈에 매단 보조뼈를 돌린다
  const H = rig.help; if (H && H.swB) for (const [n, k, b] of HS) { const s = W[k], g = H[n]; if (!s.live) { if (g.matrixAutoUpdate || g.userData.on) { g.matrixAutoUpdate = false; g.matrix.identity(); g.matrixWorldNeedsUpdate = true; g.userData.on = 0; } continue; } g.matrixAutoUpdate = false; g.userData.on = 1; const K = KIND[k]; v2.set(0, K.y, K.z); pivot(B[b], rig, v2, v1); turn(s, v1, M2); const c = chain(B[b], rig.root); M3.copy(c).invert(); g.matrix.multiplyMatrices(M3, M2).multiply(c); g.matrixWorldNeedsUpdate = true; }
}
const BFN = ['b', 'f', 'n'], HS = [['swB', 'b', 'chest'], ['swF', 'f', 'spine'], ['swH', 'h', 'hips']];
const C = [new THREE.Matrix4(), new THREE.Matrix4()]; let ci = 0;
function chain(b, root) { const m = C[ci ^= 1]; m.copy(b.matrix.compose(b.position, b.quaternion, b.scale)); for (let p = b.parent; p && p !== root; p = p.parent) m.premultiply(p.matrix.compose(p.position, p.quaternion, p.scale)); return m; } // 뼈 → 몸 좌표
function pivot(b, rig, off, out) { out.setFromMatrixPosition(chain(b, rig.root)).add(off); }
function turn(s, p, out) { out.makeRotationFromEuler(E.set(s.x, 0, s.z)); v2.copy(p).applyMatrix4(out); out.setPosition(p.x - v2.x, p.y - v2.y, p.z - v2.z); }
export function swayRest(rig) { const W = rig.sway; if (!W || !W.init) return; W.init = 0; for (const k of KS) { const s = W[k]; s.x = s.z = s.vx = s.vz = s.live = 0; } } // 쓰러져 멎은 뒤
// 멜빵에 걸린 총: 쇄골 쪽 끈 자리를 축으로 흔들린다. 몸 안쪽으로는 거의 못 들어간다
export function swaySling(rig, P, Q, chest) { const s = rig.sway && rig.sway.s; if (!s || !s.live) return; q0.setFromEuler(E.set(Math.min(0.05, s.x), 0, s.z)); v1.set(chest.x, chest.y + 0.14, chest.z + 0.1); P.sub(v1).applyQuaternion(q0).add(v1); Q.premultiply(q0); }
