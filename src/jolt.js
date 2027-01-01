// 폭발에 밀리는 카메라: 첫 충격은 폭발 반대쪽으로 한 번 크게, 그 뒤 낮은 떨림이 짧게 잦아든다
// 시간으로만 계산해 60·143Hz 가 같고, 연달아 터져도 쌓이지 않는다. 조준과 읽는 글자는 흔들리지 않은 카메라(camA)를 쓴다
import * as THREE from 'three';
const W = 25, Z = 0.42, PK = 0.591, H = 1 / 240, TAU = 0.155, LIM = 1.9 * Math.PI / 180, hyp = Math.hypot; // 되돌아오는 빠르기·감쇠·속도 1 이 만드는 가장 먼 자리의 몫
export const POW = { bang: 0.5, air: 0.55, frag: 1, breach: 1.05, big: 1.75 }, SOUND = 343; // 소리와 충격이 닿는 빠르기(m/s)
export const camA = new THREE.PerspectiveCamera(); // 흔들리기 전 카메라
const J = { q: [], x: 0, z: 0, d: 0, vx: 0, vz: 0, vd: 0, r: 0, t: 0, px: 0, pz: 0, roll: 0, pit: 0 };
// 거리와 벽에 따라 약해진다. 벽 너머는 땅으로만 온다
export const feelAt = (kind, d, los) => (POW[kind] || 1) * (los ? 1 : 0.6) / (1 + Math.pow(d / 6, 1.6)) * Math.max(0, Math.min(1, (44 - d) / 12));
export function jolt(kind, x, z, p, los) { const dx = p.x - x, dz = p.z - z, d = hyp(dx, dz), a = feelAt(kind, d, los); if (a < 0.02) return 0; J.q.push({ t: J.t + d / SOUND, a, x: d > 0.05 ? dx / d : 0, z: d > 0.05 ? dz / d : 1 }); if (J.q.length > 8) J.q.shift(); return a; }
export function joltClear() { J.q.length = 0; J.x = J.z = J.d = J.vx = J.vz = J.vd = J.r = J.roll = J.pit = 0; camA.userData.ok = false; }
function hit(e) {
  const v0 = Math.min(0.85, 0.72 * e.a) * W / PK, d0 = Math.min(0.05, 0.03 * e.a) * W / PK, cap = (x, z, v, w) => { const q = W / PK * hyp(x, z), lim = Math.max(hyp(q, hyp(v, w)), v0), m = Math.sqrt(Math.max(0, lim * lim - q * q)), n = hyp(v + e.x * v0, w + e.z * v0) || 1, k = Math.min(1, m / n); return [(v + e.x * v0) * k, (w + e.z * v0) * k]; };
  [J.vx, J.vz] = cap(J.x, J.z, J.vx, J.vz); const q = W / PK * J.d, o = Math.max(hyp(q, J.vd), d0); J.vd = Math.min(J.vd + d0, Math.sqrt(Math.max(0, o * o - q * q))); J.r = Math.max(J.r, Math.min(1.5, e.a));
}
// dt 는 눌린 시간이 아니라 실제 시간
export function joltStep(dt, yaw) {
  let n = Math.ceil(dt / H) || 0; const h = n ? dt / n : 0;
  while (n-- > 0) { J.t += h; for (let i = J.q.length - 1; i >= 0; i--) if (J.q[i].t <= J.t) hit(J.q.splice(i, 1)[0]); for (const k of ['x', 'z', 'd']) { J['v' + k] += (-W * W * J[k] - 2 * Z * W * J['v' + k]) * h; J[k] += J['v' + k] * h; } J.r *= Math.exp(-h / TAU); }
  if (J.r < 0.004) J.r = 0; if (!J.r && hyp(J.x, J.z) < 4e-4 && hyp(J.vx, J.vz) < 0.01) { J.x = J.z = J.vx = J.vz = J.d = J.vd = 0; }
  const t = J.t, r = J.r, c = Math.cos(yaw), s = Math.sin(yaw), side = J.x * c - J.z * s, back = J.x * s + J.z * c; // 화면 오른쪽·화면 아래쪽으로 밀린 몫
  J.px = J.x + r * 0.075 * Math.sin(t * 71); J.pz = J.z + r * 0.075 * Math.sin(t * 59 + 1.3);
  const roll = -side * 0.03 + r * 0.018 * Math.sin(t * 67 + 0.6), pit = back * 0.02 + r * 0.011 * Math.sin(t * 83 + 2.1), m = hyp(roll, pit), k = m > LIM ? LIM / m : 1; J.roll = roll * k; J.pit = pit * k; return J;
}
// 카메라 자세가 다 정해진 뒤에 부른다
export function joltCam(cam, dt, yaw, k) {
  camA.position.copy(cam.position); camA.quaternion.copy(cam.quaternion); camA.projectionMatrix.copy(cam.projectionMatrix); camA.projectionMatrixInverse.copy(cam.projectionMatrixInverse); camA.updateMatrixWorld(true); camA.userData.ok = true;
  joltStep(dt, yaw); if (!k || !J.r && !J.x && !J.z) return; cam.position.x += J.px * k; cam.position.z += J.pz * k; cam.translateZ(J.d * k * cam.position.y); cam.rotateZ(J.roll * k); cam.rotateX(J.pit * k);
}
export const joltNow = J;
