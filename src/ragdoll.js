// 쓰러짐 물리: 관절 14개를 베를레 적분으로 풀고 뼈 방향에 되돌려 쓴다. 맞은 방향·힘·달리던 속도에 따라 매번 다르게 무너진다
import * as THREE from 'three';
const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion(), rnd = (a, b) => a + Math.random() * (b - a);
const K = ['thL', 'thR', 'uaL', 'uaR', 'head', 'top', 'caL', 'ftL', 'caR', 'ftR', 'faL', 'haL', 'faR', 'haR'], RAD = [0.12, 0.12, 0.13, 0.13, 0.12, 0.11, 0.07, 0.07, 0.07, 0.07, 0.055, 0.045, 0.055, 0.045], IM = [0.7, 0.7, 0.8, 0.8, 1, 1.1, 1.2, 1.5, 1.2, 1.5, 1.5, 1.9, 1.5, 1.9];
const LINK = [[0, 1], [2, 3], [0, 2], [1, 3], [0, 3], [1, 2], [2, 4], [3, 4], [4, 5], [2, 5], [3, 5], [0, 6], [6, 7], [1, 8], [8, 9], [2, 10], [10, 11], [3, 12], [12, 13]];
const a = V(), b = V(), c = V(), x = V(), y = V(), z = V(), m4 = new THREE.Matrix4(), q1 = Q(), q2 = Q(), q3 = Q();
const frame = (l, r, up, out) => { x.subVectors(l, r).normalize(); y.copy(up).addScaledVector(x, -x.dot(up)).normalize(); z.crossVectors(x, y); return out.setFromRotationMatrix(m4.makeBasis(x, y, z)); };
export function ragStart(rig, H, o) {
  const { B, root } = rig, p = K.map((k) => (k === 'top' ? V() : H.mp(B[k], root, V()))); H.mq(B.head, root, q1); p[5].copy(p[4]).add(b.addVectors(p[2], p[3]).multiplyScalar(-0.5).add(p[4]).normalize().multiplyScalar(0.2));
  const L = LINK.map(([i, j]) => p[i].distanceTo(p[j])), S = {}; for (const k in B) S[k] = H.mq(B[k], root, Q()); const hip = H.mp(B.hips, root, V());
  const sy = Math.sin(o.yaw), cy = Math.cos(o.yaw), vx = o.vx * cy - o.vz * sy, vz = o.vx * sy + o.vz * cy, F = o.imp || 2.2, dx = Math.sin(rig.hitA), dz = Math.cos(rig.hitA), side = rnd(-1, 1), low = Math.random(), h = 1 / 120;
  const prev = p.map((v, i) => { const up = Math.max(0, (v.y - 0.5) / 1.1), k = F * up * (i === 2 ? 1 + 0.5 * side : i === 3 ? 1 - 0.5 * side : i > 9 ? 0.6 : 1); let X = vx + dx * k, Y = F > 4 ? (F - 3) * 0.55 : 0, Z = vz + dz * k; if (i === 6 || i === 8) { Z += low * 1.5 + (i === 6 ? 0.4 : -0.2) * side; Y -= 0.4; } if (i === 7 || i === 9) { X -= dx * 0.4; Z -= dz * 0.4 + low * 0.5; } return v.clone().sub(a.set(X, Y, Z).multiplyScalar(h)); });
  const mid = (i, j) => p[i].clone().add(p[j]).multiplyScalar(0.5), up0 = mid(2, 3).sub(mid(0, 1)), dir = (i, j) => p[j].clone().sub(p[i]).normalize();
  rig.rag = { p, prev, L, S, t: 0, acc: 0, still: 0, hipOff: hip.sub(mid(0, 1)), pel: frame(p[0], p[1], up0, Q()).invert(), chs: frame(p[2], p[3], up0, Q()).invert(), d: { thL: dir(0, 6), caL: dir(6, 7), thR: dir(1, 8), caR: dir(8, 9), uaL: dir(2, 10), faL: dir(10, 11), uaR: dir(3, 12), faR: dir(12, 13), head: dir(4, 5) }, yaw: o.yaw, land: 0 };
}
export function ragKick(rig, ang, F) { const G = rig && rig.rag; if (!G) return; G.still = 0; G.done = false; G.t = Math.min(G.t, 0.8); const A = ang - G.yaw, h = 1 / 120; G.p.forEach((v, i) => { const k = F * rnd(0.6, 1.2); G.prev[i].copy(v).sub(a.set(Math.sin(A) * k, F * rnd(0.3, 0.7), Math.cos(A) * k).multiplyScalar(h)); }); }
export function ragStep(rig, H, dt, o) {
  const G = rig.rag; if (!G || G.done) return; const { p, prev, L } = G, h = 1 / 120, sy = Math.sin(G.yaw), cy = Math.cos(G.yaw), wall = (v) => o.solid && o.solid(o.x + v.x * cy + v.z * sy, o.z - v.x * sy + v.z * cy); G.acc = Math.min(G.acc + dt, 0.06); G.t += dt; let mv = 0;
  while (G.acc >= h) { G.acc -= h;
    for (let i = 0; i < 14; i++) { const v = p[i], o1 = prev[i], g = G.t < 0.18 ? 6.5 : 9.8, k = 0.9965; const X = v.x + (v.x - o1.x) * k, Y = v.y + (v.y - o1.y) * k - g * h * h, Z = v.z + (v.z - o1.z) * k; o1.copy(v); v.set(X, Y, Z); }
    for (let n = 0; n < 7; n++) {
      LINK.forEach(([i, j], k) => { a.subVectors(p[j], p[i]); const l = a.length() || 1e-4, w = IM[i] + IM[j], s = (l - L[k]) / l / w * (k === 4 || k === 5 ? 0.55 : 1); p[i].addScaledVector(a, s * IM[i]); p[j].addScaledVector(a, -s * IM[j]); });
      const min = (i, j, d) => { a.subVectors(p[j], p[i]); const l = a.length() || 1e-4; if (l < d) { const s = (l - d) / l * 0.5; p[i].addScaledVector(a, s); p[j].addScaledVector(a, -s); } };
      const ex = Math.min(1, G.t / 1.1); min(0, 7, 0.36 + 0.24 * ex); min(1, 9, 0.36 + 0.3 * ex); min(2, 11, 0.24); min(3, 13, 0.24); min(6, 8, 0.15); min(7, 9, 0.15); min(2, 6, 0.42 + 0.24 * ex); min(3, 8, 0.42 + 0.28 * ex); min(5, 0, 0.55); min(5, 1, 0.55); min(10, 0, 0.2); min(12, 1, 0.2); min(11, 1, 0.16); min(13, 0, 0.16);
      // 무릎은 앞으로, 팔꿈치는 뒤로만 굽는다
      const bend = (i, j, k, l, r, u, w, s) => { x.subVectors(p[l], p[r]); y.subVectors(p[u], p[w]); z.crossVectors(x, y).normalize().multiplyScalar(s); a.subVectors(p[k], p[i]); b.subVectors(p[j], p[i]); a.multiplyScalar(a.dot(b) / Math.max(1e-4, a.lengthSq())); b.sub(a); const d = b.dot(z); if (d < 0) { p[j].addScaledVector(z, -d * 0.4); p[i].addScaledVector(z, d * 0.2); p[k].addScaledVector(z, d * 0.2); } };
      bend(0, 6, 7, 0, 1, 2, 0, 1); bend(1, 8, 9, 0, 1, 3, 1, 1); bend(2, 10, 11, 2, 3, 2, 0, -1); bend(3, 12, 13, 2, 3, 3, 1, -1);
      for (let i = 0; i < 14; i++) if (p[i].y < RAD[i]) p[i].y = RAD[i];
    }
    for (let i = 0; i < 14; i++) { const v = p[i], o1 = prev[i]; if (v.y <= RAD[i] + 0.004) { if (i < 6 && !G.land && o1.y - v.y > 0.004) G.land = 1; const f = (i < 6 ? 0.2 : 0.13) * (1 - 0.55 * Math.min(1, G.t)); o1.x += (v.x - o1.x) * f; o1.z += (v.z - o1.z) * f; o1.y = v.y + (v.y - o1.y) * 0.12; } if (wall(v)) { a.set(o1.x, v.y, o1.z); v.x = o1.x; v.z = o1.z; if (wall(a)) { b.addVectors(p[0], p[1]).multiplyScalar(0.5); v.x += (b.x - v.x) * 0.06; v.z += (b.z - v.z) * 0.06; } o1.x = v.x; o1.z = v.z; } mv = Math.max(mv, v.distanceToSquared(o1)); }
  }
  if (mv < 1.1e-6 && G.t > 0.8) G.still += dt; else G.still = 0; if (G.still > 0.25 || G.t > 4) G.done = true;
  // 점 → 뼈
  const { B, root } = rig, S = G.S; c.addVectors(p[2], p[3]).sub(p[0]).sub(p[1]); frame(p[0], p[1], c, q1).multiply(G.pel); frame(p[2], p[3], c, q2).multiply(G.chs);
  b.addVectors(p[0], p[1]).multiplyScalar(0.5).add(a.copy(G.hipOff).applyQuaternion(q1)); root.updateWorldMatrix(true, false); B.hips.position.copy(B.hips.parent.worldToLocal(root.localToWorld(b))); H.setMQ(B.hips, root, q3.copy(q1).multiply(S.hips));
  for (const [k, w] of [['spine', 0.35], ['spine1', 0.7], ['chest', 1]]) if (B[k]) H.setMQ(B[k], root, q3.copy(q1).slerp(q2, w).multiply(S[k]));
  const lim = (k, i, j, base, end) => { a.copy(G.d[k]).applyQuaternion(base); b.subVectors(p[j], p[i]).normalize(); q3.setFromUnitVectors(a, b).multiply(base); H.setMQ(B[k], root, Q3.copy(q3).multiply(S[k])); if (end) H.setMQ(B[end], root, Q3.copy(q3).multiply(S[end])); return q3; };
  lim('head', 4, 5, q2); lim('thL', 0, 6, q1); lim('caL', 6, 7, Q4.copy(q3), 'ftL'); lim('thR', 1, 8, q1); lim('caR', 8, 9, Q4.copy(q3), 'ftR'); lim('uaL', 2, 10, q2); lim('faL', 10, 11, Q4.copy(q3), 'haL'); lim('uaR', 3, 12, q2); lim('faR', 12, 13, Q4.copy(q3), 'haR');
}
const Q3 = Q(), Q4 = Q();
