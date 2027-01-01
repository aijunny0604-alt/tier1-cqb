// 쓰러짐 물리: 관절 14개를 베를레 적분으로 풀고 뼈 방향에 되돌려 쓴다. 맞은 방향·힘·달리던 속도에 따라 매번 다르게 무너진다
import * as THREE from 'three';
import { solePts } from './weight.js';
const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion(), rnd = (a, b) => a + Math.random() * (b - a);
const K = ['thL', 'thR', 'uaL', 'uaR', 'head', 'top', 'caL', 'ftL', 'caR', 'ftR', 'faL', 'haL', 'faR', 'haR'], RAD = [0.125, 0.125, 0.15, 0.15, 0.13, 0.14, 0.085, 0.11, 0.085, 0.11, 0.065, 0.05, 0.065, 0.05], IM = [0.7, 0.7, 0.8, 0.8, 1, 1.1, 1.2, 1.5, 1.2, 1.5, 1.5, 1.9, 1.5, 1.9];
const LINK = [[0, 1], [2, 3], [0, 2], [1, 3], [0, 3], [1, 2], [2, 4], [3, 4], [4, 5], [2, 5], [3, 5], [0, 6], [6, 7], [1, 8], [8, 9], [2, 10], [10, 11], [3, 12], [12, 13]];
const a = V(), b = V(), c = V(), x = V(), y = V(), z = V(), m4 = new THREE.Matrix4(), q1 = Q(), q2 = Q(), q3 = Q();
const THIN = [[-0.1, 0.05]];
const frame = (l, r, up, out) => { x.subVectors(l, r).normalize(); y.copy(up).addScaledVector(x, -x.dot(up)).normalize(); z.crossVectors(x, y); return out.setFromRotationMatrix(m4.makeBasis(x, y, z)); };
// ── 부딪힘: 벽 칸(반지름까지), 가구 상자(윗면에 걸쳐 눕고 옆면에 기댄다), 등짐·앞주머니 두께 ──
const VP = [[0, 6, 0.085], [6, 7, 0.06], [1, 8, 0.085], [8, 9, 0.06], [2, 10, 0.06], [10, 11, 0.05], [3, 12, 0.06], [12, 13, 0.05], [0, 2, 0.11], [1, 3, 0.11]], N = V(), bn = V(), mid = V();
const near = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
function touch(G, o, v, r, sy, cy) { // v(몸 좌표) 가 파고든 만큼을 N 에 적는다. 0: 안 닿음, 1: 옆, 2: 위에 얹힘
  const wx = o.x + v.x * cy + v.z * sy, wz = o.z - v.x * sy + v.z * cy; let px = 0, py = 0, pz = 0, k = 0;
  if (o.solid) {
    const ix = Math.floor(wx), iz = Math.floor(wz), fx = wx - ix, fz = wz - iz;
    if (o.solid(wx, wz)) { const e = [fx, 1 - fx, fz, 1 - fz], hx = o.x + G.hx * cy + G.hz * sy, hz = o.z - G.hx * sy + G.hz * cy; let b = -1, bs = 9; for (let i = 0; i < 4; i++) { const sx = i === 0 ? -1 : i === 1 ? 1 : 0, sz = i === 2 ? -1 : i === 3 ? 1 : 0; if (o.solid(ix + 0.5 + sx, iz + 0.5 + sz)) continue; const s = e[i] - 0.5 * Math.sign(sx * (hx - wx) + sz * (hz - wz)); if (s < bs) { bs = s; b = i; } } if (b >= 0) { const d = Math.min(0.03, e[b] + r); if (b < 2) px = b ? d : -d; else pz = b === 3 ? d : -d; } else { const d = Math.hypot(hx - wx, hz - wz) || 1; px = (hx - wx) / d * 0.03; pz = (hz - wz) / d * 0.03; } k = 1; G.in = 1; }
    else { if (fx < r && o.solid(wx - r, wz)) { px = r - fx; k = 1; } else if (fx > 1 - r && o.solid(wx + r, wz)) { px = 1 - r - fx; k = 1; } if (fz < r && o.solid(wx, wz - r)) { pz = r - fz; k = 1; } else if (fz > 1 - r && o.solid(wx, wz + r)) { pz = 1 - r - fz; k = 1; } }
  }
  if (G.in) { G.in = 0; if (k) N.set(px * cy - pz * sy, py, px * sy + pz * cy); return k; }
  if (o.car) { const g = o.car.gap(wx, wz); if (g < r) { const gx = o.car.gap(wx + 0.02, wz) - o.car.gap(wx - 0.02, wz), gz = o.car.gap(wx, wz + 0.02) - o.car.gap(wx, wz - 0.02), l = Math.hypot(gx, gz), s = Math.min(0.03, r - g); if (l > 1e-6) { px += gx / l * s; pz += gz / l * s; k = 1; } } } // 세워 둔 트럭: 가까운 옆면 밖으로 민다
  for (const B of G.bx) {
    const qx = near(wx, B[0], B[1]), qy = near(v.y, B[2], B[3]), qz = near(wz, B[4], B[5]), dx = wx - qx, dy = v.y - qy, dz = wz - qz, d2 = dx * dx + dy * dy + dz * dz; if (d2 > r * r) continue;
    if (d2 > 1e-8) { const d = Math.sqrt(d2), s = Math.min(0.04, r - d) / d; px += dx * s; py += dy * s; pz += dz * s; k = Math.max(k, dy > d * 0.5 ? 2 : 1); if (G.on.indexOf(B) < 0) G.on.push(B); continue; }
    const t = B[3] - v.y, l = wx - B[0], m = B[1] - wx, f = wz - B[4], g = B[5] - wz, s = Math.min(l, m, f, g); if (t < 0.22 || t < s) { py += Math.min(0.03, t + r); k = 2; } else if (s === l) { px -= Math.min(0.03, l + r); k = Math.max(k, 1); } else if (s === m) { px += Math.min(0.03, m + r); k = Math.max(k, 1); } else if (s === f) { pz -= Math.min(0.03, f + r); k = Math.max(k, 1); } else { pz += Math.min(0.03, g + r); k = Math.max(k, 1); } if (G.on.indexOf(B) < 0) G.on.push(B);
  }
  if (k) N.set(px * cy - pz * sy, py, px * sy + pz * cy); return k;
}
const shift = (G, i, w, f) => { const v = G.p[i], q = G.prev[i]; v.addScaledVector(N, w); q.addScaledVector(N, w * 0.92); q.x += (v.x - q.x) * f; q.y += (v.y - q.y) * f; q.z += (v.z - q.z) * f; };
function collide(G, o, sy, cy, last) {
  const p = G.p; G.hx = (p[0].x + p[1].x) / 2; G.hz = (p[0].z + p[1].z) / 2; if (o.solid && o.solid(o.x + G.hx * cy + G.hz * sy, o.z - G.hx * sy + G.hz * cy)) G.hx = G.hz = 0;
  for (let i = 0; i < 14; i++) { const k = touch(G, o, p[i], RAD[i], sy, cy); if (k) shift(G, i, 1, last ? (k > 1 ? 0.12 : 0.015) : 0); }
  for (const [i, j, r] of VP) { mid.addVectors(p[i], p[j]).multiplyScalar(0.5); const k = touch(G, o, mid, r, sy, cy); if (k) { const f = last ? (k > 1 ? 0.06 : 0.01) : 0; shift(G, i, 1, f); shift(G, j, 1, f); } }
  // 등짐과 앞주머니: 가슴 앞뒤로 두께가 있는 것처럼 바닥과 가구에 얹힌다
  x.subVectors(p[2], p[3]); y.addVectors(p[2], p[3]).sub(p[0]).sub(p[1]); bn.crossVectors(x, y).normalize();
  for (const [d, r] of G.thick) { mid.addVectors(p[2], p[3]).multiplyScalar(0.36).addScaledVector(p[0], 0.14).addScaledVector(p[1], 0.14).addScaledVector(bn, d); let k = touch(G, o, mid, r, sy, cy); if (!k) N.set(0, 0, 0); if (mid.y + N.y < r) { N.y = Math.min(0.03, r - mid.y); k = 2; } if (k) for (let i = 2; i < 4; i++) shift(G, i, 1.36, last ? (k > 1 ? 0.3 : 0.02) : 0); }
}
const nameOf = (b) => b.name || (b.parent && b.parent.name) || ''; // 등짐이 매달린 보조뼈는 이름이 없다 → 달린 뼈 이름으로
// 등짐 두께: 입은 것에서 가슴·등에 붙은 점을 조금 뽑아 앞뒤로 얼마나 나왔는지 잰다 (한 사람에 한 번)
function thickOf(rig, p) {
  if (rig.thick) return rig.thick; x.subVectors(p[2], p[3]); y.addVectors(p[2], p[3]).sub(p[0]).sub(p[1]); bn.crossVectors(x, y).normalize(); mid.addVectors(p[2], p[3]).multiplyScalar(0.36).addScaledVector(p[0], 0.14).addScaledVector(p[1], 0.14); let lo = -0.13, hi = 0.13;
  let top = rig.root; for (let i = 0; i < 2 && top.parent && top.userData.rig !== rig; i++) top = top.parent; /* 적의 주머니·배낭은 몸통 묶음 밖, 사람 묶음에 달려 있다 */ top.updateWorldMatrix(true, false); top.updateMatrixWorld(true); /* 안 그려진 사이 옛 방향으로 남은 뼈로 재면 등짐이 앞에 있는 것으로 나온다 */ top.traverse((m) => { if (!m.isSkinnedMesh || !m.visible) return; const P = m.geometry.attributes.position, I = m.geometry.attributes.skinIndex, w = m.geometry.attributes.skinWeight, st = Math.max(1, (P.count / 90) | 0); m.skeleton.update(); for (let i = 0; i < P.count; i += st) { if (w.getX(i) < 0.6 || !/chest|spine/i.test(nameOf(m.skeleton.bones[I.getX(i)]))) continue; m.applyBoneTransform(i, a.fromBufferAttribute(P, i)); rig.root.worldToLocal(m.localToWorld(a)); const d = a.sub(mid).dot(bn); if (d < lo) lo = d; if (d > hi) hi = d; } });
  return rig.thick = [[Math.max(-0.31, lo) + 0.06, 0.08], [Math.min(0.21, hi) - 0.06, 0.08]];
}
const grab = (G, o) => { G.bx.length = 0; G.on.length = 0; if (o.boxes) for (const b of o.boxes(o.x, o.z, 2.4)) if (b[3] > 0.07 && b[2] < 1.9) G.bx.push(b); G.fresh = 1; };
// 얹혀 있던 가구가 부서지면 곧바로 다시 떨어진다. 아직 멎지 않은 몸도, 멎은 몸도 0.1초마다 살핀다
function lost(G, dt, o) { if (!G.on.length || !o.boxes || (G.wk = (G.wk || 0) + dt) < 0.1) return false; G.wk = 0; const L = o.boxes(o.x, o.z, 2.4); let k = 0; for (const b of G.on) if (!L.includes(b)) k = 1; if (!k) return false; G.done = false; G.still = G.calm = 0; G.t = Math.min(G.t, 0.8); grab(G, o); return true; }
export const ragWake = (rig, dt, o) => lost(rig.rag, dt, o);
export function ragStart(rig, H, o) {
  const { B, root } = rig, p = K.map((k) => (k === 'top' ? V() : H.mp(B[k], root, V()))); H.mq(B.head, root, q1); if (rig.R) b.set(0, 1, 0.18).applyQuaternion(q1.multiply(q2.copy(rig.R.q.head).invert())); else b.addVectors(p[2], p[3]).multiplyScalar(-0.5).add(p[4]); p[5].copy(p[4]).add(b.normalize().multiplyScalar(0.2)); // 머리통이 실제로 향한 쪽
  const L = LINK.map(([i, j]) => p[i].distanceTo(p[j])), S = {}; for (const k in B) S[k] = H.mq(B[k], root, Q()); const hip = H.mp(B.hips, root, V());
  const sy = Math.sin(o.yaw), cy = Math.cos(o.yaw), vx = o.vx * cy - o.vz * sy, vz = o.vx * sy + o.vz * cy, F = o.imp || 2.2, dx = Math.sin(rig.hitA), dz = Math.cos(rig.hitA), side = rnd(-1, 1), low = Math.random(), h = 1 / 120;
  const prev = p.map((v, i) => { const up = Math.max(0, (v.y - 0.5) / 1.1), k = F * up * (i === 2 ? 1 + 0.5 * side : i === 3 ? 1 - 0.5 * side : i > 9 ? 0.6 : 1); let X = vx + dx * k, Y = F > 4 ? (F - 3) * 0.55 : 0, Z = vz + dz * k; if (i === 6 || i === 8) { Z += low * 1.5 + (i === 6 ? 0.4 : -0.2) * side; Y -= 0.4; } if (i === 7 || i === 9) { X -= dx * 0.4; Z -= dz * 0.4 + low * 0.5; } return v.clone().sub(a.set(X, Y, Z).multiplyScalar(h)); });
  const mid = (i, j) => p[i].clone().add(p[j]).multiplyScalar(0.5), up0 = mid(2, 3).sub(mid(0, 1)), dir = (i, j) => p[j].clone().sub(p[i]).normalize();
  rig.rag = { p, prev, L, S, t: 0, acc: 0, still: 0, hipOff: hip.sub(mid(0, 1)), pel: frame(p[0], p[1], up0, Q()).invert(), chs: frame(p[2], p[3], up0, Q()).invert(), d: { thL: dir(0, 6), caL: dir(6, 7), thR: dir(1, 8), caR: dir(8, 9), uaL: dir(2, 10), faL: dir(10, 11), uaR: dir(3, 12), faR: dir(12, 13), head: dir(4, 5) }, yaw: o.yaw, land: 0, calm: 0, tip: rnd(0, 6.28), bx: [], on: [], fresh: 0, hx: 0, hz: 0, thick: o.boxes ? thickOf(rig, p) : THIN };
}
export function ragKick(rig, ang, F) { const G = rig && rig.rag; if (!G) return; G.still = G.calm = 0; G.done = false; G.fresh = 0; G.t = Math.min(G.t, 0.8); const A = ang - G.yaw, h = 1 / 120; G.p.forEach((v, i) => { const k = F * rnd(0.6, 1.2); G.prev[i].copy(v).sub(a.set(Math.sin(A) * k, F * rnd(0.3, 0.7), Math.cos(A) * k).multiplyScalar(h)); }); }
export function ragStep(rig, H, dt, o) {
  const G = rig.rag; if (!G || G.done) return; const { p, prev, L } = G, h = 1 / 120, sy = Math.sin(G.yaw), cy = Math.cos(G.yaw); if (!G.fresh) grab(G, o); else lost(G, dt, o); const damp = G.t < 1.3 ? 0.9965 : Math.max(0.94, 0.9965 - (G.t - 1.3) * 0.03); G.acc = Math.min(G.acc + dt, 0.06); G.t += dt; let mv = 0;
  while (G.acc >= h) { G.acc -= h;
    for (let i = 0; i < 14; i++) { const v = p[i], o1 = prev[i], g = G.t < 0.18 ? 6.5 : 9.8, k = damp; const X = v.x + (v.x - o1.x) * k, Y = v.y + (v.y - o1.y) * k - g * h * h, Z = v.z + (v.z - o1.z) * k; o1.copy(v); v.set(X, Y, Z); }
    if (G.t > 1 && p[5].y > 1.1) for (let i = 2; i < 6; i++) { prev[i].x -= Math.sin(G.tip) * 0.00035; prev[i].z -= Math.cos(G.tip) * 0.00035; } // 가구 사이에 끼어 선 채로 멎지 않게 한쪽으로 기울인다
    if (G.t > 0.9 && !G.on.length && p[0].y + p[1].y > 0.8) for (const i of [0, 1, 6, 8]) { prev[i].x -= Math.sin(G.tip) * 0.00045; prev[i].z -= Math.cos(G.tip) * 0.00045; } // 받친 것도 없이 엉덩이를 든 채 멎지 않게 옆으로 넘긴다
    for (let n = 0; n < 7; n++) {
      LINK.forEach(([i, j], k) => { a.subVectors(p[j], p[i]); const l = a.length() || 1e-4, w = IM[i] + IM[j], s = (l - L[k]) / l / w * (k === 4 || k === 5 ? 0.55 : 1); p[i].addScaledVector(a, s * IM[i]); p[j].addScaledVector(a, -s * IM[j]); });
      const min = (i, j, d) => { a.subVectors(p[j], p[i]); const l = a.length() || 1e-4; if (l < d) { const s = (l - d) / l * 0.5; p[i].addScaledVector(a, s); p[j].addScaledVector(a, -s); } };
      const ex = Math.min(1, G.t / 1.1); min(0, 7, 0.36 + 0.24 * ex); min(1, 9, 0.36 + 0.3 * ex); min(2, 11, 0.24); min(3, 13, 0.24); min(6, 8, 0.15); min(7, 9, 0.15); min(2, 6, 0.42 + 0.24 * ex); min(3, 8, 0.42 + 0.28 * ex); min(5, 0, 0.55); min(5, 1, 0.55); min(10, 0, 0.2); min(12, 1, 0.2); min(11, 1, 0.16); min(13, 0, 0.16);
      // 무릎은 앞으로, 팔꿈치는 뒤로만 굽는다
      const bend = (i, j, k, l, r, u, w, s) => { x.subVectors(p[l], p[r]); y.subVectors(p[u], p[w]); z.crossVectors(x, y).normalize().multiplyScalar(s); a.subVectors(p[k], p[i]); b.subVectors(p[j], p[i]); a.multiplyScalar(a.dot(b) / Math.max(1e-4, a.lengthSq())); b.sub(a); const d = b.dot(z); if (d < 0) { p[j].addScaledVector(z, -d * 0.4); p[i].addScaledVector(z, d * 0.2); p[k].addScaledVector(z, d * 0.2); } };
      bend(0, 6, 7, 0, 1, 2, 0, 1); bend(1, 8, 9, 0, 1, 3, 1, 1); bend(2, 10, 11, 2, 3, 2, 0, -1); bend(3, 12, 13, 2, 3, 3, 1, -1);
      for (let i = 0; i < 14; i++) if (p[i].y < RAD[i]) p[i].y = RAD[i]; if (n === 2 || n === 6) collide(G, o, sy, cy, n === 6);
    }
    const sl = 1 - 0.92 * Math.min(1, Math.max(0, G.calm - 0.35) / 0.9); let q = 0; // 거의 멎었으면 남은 떨림을 서서히 죽인다
    for (let i = 0; i < 14; i++) { const v = p[i], o1 = prev[i]; q = Math.max(q, v.distanceToSquared(o1)); if (sl < 1) v.sub(o1).multiplyScalar(sl).add(o1); if (v.y <= RAD[i] + 0.004) { if (i < 6 && !G.land && o1.y - v.y > 0.004) G.land = 1; const f = (i < 6 ? 0.2 : 0.13) * (1 - 0.55 * Math.min(1, G.t)); o1.x += (v.x - o1.x) * f; o1.z += (v.z - o1.z) * f; o1.y = v.y + (v.y - o1.y) * 0.12; } mv = Math.max(mv, v.distanceToSquared(o1)); }
    G.calm = q < 2e-5 && G.t > 0.7 ? G.calm + h : 0;
  }
  if (mv < 1.1e-6 && G.t > 0.8) G.still += dt; else G.still = 0; if (G.still > 0.25 || G.t > 4.5) G.done = true;
  // 점 → 뼈
  const { B, root } = rig, S = G.S; c.addVectors(p[2], p[3]).sub(p[0]).sub(p[1]); frame(p[0], p[1], c, q1).multiply(G.pel); frame(p[2], p[3], c, q2).multiply(G.chs);
  b.addVectors(p[0], p[1]).multiplyScalar(0.5).add(a.copy(G.hipOff).applyQuaternion(q1)); root.updateWorldMatrix(true, false); B.hips.position.copy(B.hips.parent.worldToLocal(root.localToWorld(b))); H.setMQ(B.hips, root, q3.copy(q1).multiply(S.hips));
  for (const [k, w] of [['spine', 0.35], ['spine1', 0.7], ['chest', 1]]) if (B[k]) H.setMQ(B[k], root, q3.copy(q1).slerp(q2, w).multiply(S[k]));
  const lim = (k, i, j, base, end) => { a.copy(G.d[k]).applyQuaternion(base); b.subVectors(p[j], p[i]).normalize(); q3.setFromUnitVectors(a, b).multiply(base); H.setMQ(B[k], root, Q3.copy(q3).multiply(S[k])); if (end) H.setMQ(B[end], root, Q3.copy(q3).multiply(S[end])); return q3; };
  // 발끝·손끝이 바닥을 뚫으면 그만큼만 젖힌다
  const tip = (k, i, d, len, r) => { H.mq(B[k], root, q3); a.copy(d).applyQuaternion(q3); const ty = p[i].y + a.y * len; if (ty >= r) return; const ny = Math.max(-1, Math.min(1, (r - p[i].y) / len)), h = Math.hypot(a.x, a.z) || 1e-4, s = Math.sqrt(1 - ny * ny) / h; b.set(a.x * s, ny, a.z * s); H.setMQ(B[k], root, Q3.setFromUnitVectors(a, b).multiply(q3)); };
  if (B.neck) { H.mp(B.neck, root, c); H.mp(B.head, root, a).sub(c).normalize(); b.subVectors(p[4], c).normalize(); H.mq(B.neck, root, q3); H.setMQ(B.neck, root, Q3.setFromUnitVectors(a, b).multiply(q3)); } /* 목을 기울여 머리가 계산한 자리에 오게 한다 */ lim('head', 4, 5, q2); lim('thL', 0, 6, q1); lim('caL', 6, 7, Q4.copy(q3), 'ftL'); lim('thR', 1, 8, q1); lim('caR', 8, 9, Q4.copy(q3), 'ftR'); lim('uaL', 2, 10, q2); lim('faL', 10, 11, Q4.copy(q3), 'haL'); lim('uaR', 3, 12, q2); lim('faR', 12, 13, Q4.copy(q3), 'haR');
  if (rig.R) { const E = G.ends || (G.ends = ends(rig, H)); for (let n = 0; n < 3; n++) for (const [k, i, L] of E) for (const e of L) tip(k, i, e[0], e[1], e[2]); }
}
const Q3 = Q(), Q4 = Q();
// 손끝·엄지끝·신발 모서리: 쓰러지기 시작할 때 실제 뼈와 신발 모양에서 잰다. [뼈 좌표의 방향, 길이, 살 두께]
function ends(rig, H) {
  const { B, R, root } = rig, out = [], w = V(), t = V(), q = Q();
  for (const [k, i] of [['ftL', 7], ['ftR', 9]]) { const L = []; for (const s of solePts(rig, k)) for (const x of [-0.045, 0.05]) { const d = V().set(x, 0, 0).applyQuaternion(q.copy(R.q[k]).invert()).add(s), l = d.length(); L.push([d.divideScalar(l), l, 0.004]); } out.push([k, i, L]); }
  for (const [k, i] of [['haL', 11], ['haR', 13]]) { const L = []; H.mp(B[k], root, w); H.mq(B[k], root, q).invert(); B[k].traverse((b) => { if (!b.isBone || b === B[k] || b.children.some((c) => c.isBone && c.children.some((d) => d.isBone))) return; const d = H.mp(b, root, t).clone().sub(w).applyQuaternion(q), l = d.length(); if (l > 0.05) L.push([d.divideScalar(l), l + 0.008, 0.012]); }); out.push([k, i, L]); }
  return out;
}
