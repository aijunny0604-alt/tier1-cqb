// 벽·문틀·옆 사람 앞에서 총을 당겨 든다: 어깨에서 총구까지 막힌 데가 있으면 옆으로 비키고, 뒤로 당기고, 그래도 모자라면 총구를 세운다
// 보이는 자세만 바꾼다. 조준선과 총알이 나가는 규칙은 그대로다
import * as THREE from 'three';
const v3 = () => new THREE.Vector3(), PI = Math.PI, cl = (v, a, b) => Math.max(a, Math.min(b, v)), damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const _f = v3(), _p = v3(), _q = new THREE.Quaternion(), _x = v3(), UP = v3().set(0, 1, 0);
let O = null, SY = 0, CY = 1, NEAR = null;
const bad = (x, z) => { const X = O.x + x * CY + z * SY, Z = O.z - x * SY + z * CY; if (O.solid(X, Z) || (O.car && O.car(X, Z, 0.02))) return true; if (NEAR) for (let i = 0; i < NEAR.n; i++) { const a = X - NEAR.x[i], b = Z - NEAR.z[i]; if (a * a + b * b < 0.035) return true; } return false; };
// 몸 가운데 앞(x0,z0)에서 (x1,z1)까지 막히지 않은 거리
const clear = (x0, z0, x1, z1) => { const dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz), n = Math.ceil(l / 0.045); for (let i = 0; i <= n; i++) if (bad(x0 + (dx * i) / n, z0 + (dz * i) / n)) return (l * Math.max(0, i - 1)) / n; return l; };
const SIDE = [0.1, -0.1, 0.19], run = (x0, z0, x, z, dx, dz, L) => { const a = clear(x0, z0, x, z), A = Math.hypot(x - x0, z - z0); return a < A - 0.02 ? a - A : clear(x, z, x + dx * L, z + dz * L); };
export const crowd = { x: new Float32Array(8), z: new Float32Array(8), n: 0 }; // 곁에 선 사람 자리(game.js 가 채운다)
/* P,Q 총 자리와 방향(캐릭터 좌표), mz 총구까지 길이, bz 개머리판 끝(음수), hot 방금 쏘았는가 */
export function tuck(rig, dt, o, P, Q, mz, bz, hot, near) {
  const T = rig.tk || (rig.tk = { b: 0, u: 0, x: 0, yw: 0, n: 0, wb: 0, wu: 0, wx: 0, wy: 0 }); if (!o.solid) return 0; O = o; SY = Math.sin(o.yaw); CY = Math.cos(o.yaw); NEAR = near && near.n ? near : null;
  _f.set(0, 0, 1).applyQuaternion(Q); const p0 = Math.asin(cl(_f.y, -1, 1)), h = Math.hypot(_f.x, _f.z), L = (mz + 0.09 + Math.min(0.12, Math.hypot(o.vx, o.vz) * 0.035)) * h, dx = h > 0.01 ? _f.x / h : 0, dz = h > 0.01 ? _f.z / h : 1;
  let wb = 0, wu = 0, wx = 0, wy = 0; const gx = P.x, gz = P.z, x0 = gx * 0.5, z0 = Math.min(gz, 0.1); if (L > 0.03) { // 몸에서 손잡이까지, 손잡이에서 총구까지
    let r = run(x0, z0, gx, gz, dx, dz, L); if (r < L - 0.03) { for (const s of SIDE) { const q = run(x0, z0, gx + s, gz, dx, dz, L); if (q > r + 0.05 || q >= L - 0.03) { r = q; wx = s; if (q >= L - 0.03) break; } } const need = L - r; if (need > 0.03) { wb = Math.min(need, hot ? 0.3 : 0.17); { const ax = gx + wx - x0, az = gz - z0, A = Math.hypot(ax, az), a = clear(x0, z0, gx + wx + dx * 0.07, gz + dz * 0.07); if (a < A + 0.05) wb = Math.max(wb, Math.min(0.36, A + 0.09 - a)); } const left = need - Math.min(wb, damp(T.b, wb, 34, dt)); if (left > 0) { const c = cl((L - left - 0.03) / (mz + 0.05), 0.02, 1); wu = Math.min((hot ? 0.5 : 1.4) - p0, Math.acos(c) + 0.05 - p0); } } } }
  T.b = damp(T.b, wb, wb > T.b ? 34 : 8, dt); T.u = damp(T.u, wu, wu > T.u ? 45 : 7, dt); T.x = damp(T.x, wx, 16, dt);
  const w = Math.max(T.b, T.u, Math.abs(T.x)); if (w < 0.004) return 0;
  _p.set(T.x, -0.05 * Math.min(1, T.b / 0.17) - 0.2 * Math.min(1, T.u), 0); P.x += _p.x; P.y += _p.y; P.x -= dx * T.b; P.z -= dz * T.b; if (T.u > 0.004) { _x.crossVectors(UP, _f.set(dx, 0, dz)); Q.premultiply(_q.setFromAxisAngle(_x, -T.u)); P.x -= dx * 0.1 * Math.sin(T.u); P.z -= dz * 0.1 * Math.sin(T.u); } return Math.min(1, w * 4);
}
