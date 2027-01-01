// 디딘 발과 몸무게: 자세 계산이 "여기쯤 디디고 싶다"고 낸 발 자리(D)를 받아, 바닥에 닿은 점을 세계에 못 박아 둔 실제 발(A)로 바꾼다
// 닿은 점(뒤꿈치 또는 앞꿈치)은 떼기 전까지 움직이지 않는다. 어긋남은 발이 떠 있는 동안에만 없앤다
import * as THREE from 'three';
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), qt = () => new THREE.Quaternion(), PI = Math.PI;
const cl = (v, a, b) => Math.max(a, Math.min(b, v)), sm = (t) => { t = cl(t, 0, 1); return t * t * (3 - 2 * t); }, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const UP = v3(0, 1, 0), RT = v3(1, 0, 0), _a = v3(), _b = v3(), _h = v3(), _q = qt(), _r = qt(), KS = ['L', 'R'];

const newFoot = () => ({ p: v3(), y: 0, t: 1, h: 0, init: 0, on: true, own: 0, st: 9, dur: 0.26, sw: 0, ax: 0, ay: 0, az: 0, ox: 0, oz: 0, ly: 0, oy: 0, pv: 0, px: 0, pz: 0, hs: 0, lx: 0, lz: 0, sx: [], sz: [], q: qt(), bx: null, bz: 0, lift: 0, hp: 0, hl: 0, oh: 0, dx: 0, dz: 0, dv: 0, dj: 0, os: 0, e: 0, kn: null });
export const newFeet = () => ({ L: newFoot(), R: newFoot() });
// 신발 바닥의 옆모습: 실제 겉모양에서 뒤꿈치, 앞꿈치, 코끝까지 바닥에 먼저 닿는 점만 골라 발목 뼈 좌표로 둔다(사람 모델마다 한 번). 발은 이 점들을 차례로 짚으며 구른다
const SHAPE = {};
function shape(rig) {
  rig.root.updateWorldMatrix(true, false); rig.root.updateMatrixWorld(true); const B = rig.B.ftL, R = rig.R, A = [], v = v3(), W = B.getWorldPosition(v3()), q = R.q.ftL.clone().multiply(B.getWorldQuaternion(qt()).invert());
  rig.root.traverse((m) => { if (!m.isSkinnedMesh) return; m.skeleton.update(); const I = m.geometry.attributes.skinIndex, w = m.geometry.attributes.skinWeight, is = m.skeleton.bones.map((b) => { for (; b; b = b.parent) if (b === B) return 1; return 0; }); for (let i = 0; i < I.count; i++) { let k = 0; for (let j = 0; j < 4; j++) if (is[I.getComponent(i, j)]) k += w.getComponent(i, j); if (k < 0.7) continue; m.getVertexPosition(i, v); m.localToWorld(v).sub(W).applyQuaternion(q); A.push([v.z, v.y]); } });
  let lo = 9; for (const a of A) lo = Math.min(lo, a[1]); const H = []; for (const a of A.filter((a) => a[1] < lo + 0.06).sort((a, b) => a[0] - b[0] || a[1] - b[1])) { while (H.length > 1) { const [p, c] = [H[H.length - 2], H[H.length - 1]]; if ((c[0] - p[0]) * (a[1] - p[1]) - (c[1] - p[1]) * (a[0] - p[0]) <= 0) H.pop(); else break; } H.push(a); }
  const y0 = rig.sole - R.p.ftL.y, P = []; for (const a of H) { const e = [a[0], y0 + a[1] - lo], l = P[P.length - 1]; if (!l || a[0] - l[0] > 0.022) P.push(e); else if (e[1] < l[1]) P[P.length - 1] = e; } return P.length > 1 ? P : [[-0.055, y0], [0.13, y0]];
}
const sole = (rig) => rig.spt || (rig.spt = KS.map((k) => { const iq = rig.R.q['ft' + k].clone().invert(); return { p: (SHAPE[rig.ch.name] || (SHAPE[rig.ch.name] = shape(rig))).map(([z, y]) => v3(0, y, z).applyQuaternion(iq)), f: v3(0, 0, 1).applyQuaternion(iq) }; }));
export const solePts = (rig, k) => sole(rig)[k === 'ftL' ? 0 : 1].p;
const low = (s, Q) => { let m = 0; for (let i = 0; i < s.p.length; i++) { LY[i] = _b.copy(s.p[i]).applyQuaternion(Q).y; if (LY[i] < LY[m]) m = i; } return m; }, LY = []; // 지금 방향에서 가장 낮은 점
export const FT = { P: [null, null], Q: [null, null], c: [1, 1], M: 0, SP: 0, spd: 0, dph: 1, PR: 0, VW: 0, KN: 0, hip: null, hipQ: null, L: 0 };
/* D.P 발목 자리(캐릭터 좌표), D.Q 발목 방향, D.c 디딤 정도 0~1 를 받아 P·Q·골반 높이를 고쳐 쓴다 */
// K: 사람마다 다른 체격(그림을 키우거나 줄인 비율). 발은 줄이기 전 크기로 세어야 줄인 뒤에도 바닥에 붙어 있다
export function plant(rig, dt, o, D) {
  const F = rig.feet, S = sole(rig), sy = Math.sin(o.yaw), cy = Math.cos(o.yaw), sk = rig.root.parent ? rig.root.parent.parent || rig.root.parent : rig.root, K = (sk.scale.x + sk.scale.z) / 2 || 1, ox = o.x / K, oz = o.z / K, vx = o.vx / K, vz = o.vz / K, M = D.M, free = D.VW > 0;
  if (rig.fx != null && Math.hypot(ox - rig.fx, oz - rig.fz) > 0.7) { F.L.init = F.R.init = 0; rig.fn += 2; rig.sp = {}; } rig.fx = ox; rig.fz = oz; let drop = 0;
  for (let n = 0; n < 2; n++) { const k = KS[n], f = F[k], g = F[KS[1 - n]], P = D.P[n], Q = D.Q[n], s = S[n];
    const dx = ox + P.x * cy + P.z * sy, dz = oz - P.x * sy + P.z * cy; _a.copy(s.f).applyQuaternion(Q); const ym = Math.atan2(_a.x, _a.z), dy = o.yaw + ym; // D 의 세계 자리와 발끝 방향
    if (!f.init) { f.init = 1; f.nq = 0; f.kn = null; f.on = true; f.own = 0; f.st = 9; f.sw = 9; f.ly = dy; f.oy = 0; f.ox = f.oz = f.hs = 0; f.hp = f.hl = 0; for (let i = 0; i < s.p.length; i++) { _b.copy(s.p[i]).applyQuaternion(Q); f.sx[i] = dx + _b.x * cy + _b.z * sy; f.sz[i] = dz - _b.x * sy + _b.z * cy; } f.pv = low(s, Q); f.px = f.sx[f.pv]; f.pz = f.sz[f.pv]; f.ax = dx; f.az = dz; f.ay = P.y; }
    const lo0 = P.y + LY[low(s, Q)]; f.dj = Math.hypot(dx - f.dx, dz - f.dz); f.dv = f.dj / dt; f.dx = dx; f.dz = dz; // lo0: 원하는 발의 가장 낮은 점 높이
    f.st += dt; const c = D.c[n], on = f.on ? c > 0.5 && !(lo0 > 0.045 && M > 0.6) : (c > 0.5 && !(lo0 > 0.045 && M > 0.6)) || (f.sw > 0.1 && (lo0 < 0.013 || (lo0 < 0.032 && f.dv < 1.1))); let e = Math.hypot(f.ax - dx, f.az - dz), ey = wrap(f.ly - dy); f.e = f.on ? e : 0;
    if (free) { if (f.on || f.own) { f.on = false; f.own = 0; f.sw = f.os = 0; f.ox = f.ax - dx; f.oz = f.az - dz; f.oy = ey; f.oh = f.hs - lo0; } }
    else if (f.on) { // 디딘 상태에서 떼는 때: 보행이 떼라고 하거나, 몸이 너무 멀어졌거나, 발목이 너무 틀어졌을 때
      const mvK = M > 0.5 || D.mv, lim = D.PR > 0.4 ? 0.14 : mvK ? 0.34 : 0.15, ly = mvK ? 1 : 0.55, gOK = g.on && g.st > 0.03 && (g.e < e + 0.02 || g.e < lim || M < 0.5 && D.PR < 0.4) || (g.own && g.st > g.dur * 0.8);
      if (!on && f.st > 0.06) { f.on = false; f.own = 0; f.sw = f.os = 0; f.ox = f.ax - dx; f.oz = f.az - dz; f.oy = ey; f.lx = f.ax; f.lz = f.az; f.oh = f.hs - lo0; }
      else if (((e > lim || Math.abs(ey) > ly || Math.abs(f.hl) > 0.42) && gOK && f.st > 0.09) || e > lim * 1.7 + 0.06 || Math.abs(f.hl) > 0.6) { const far = cl((e - 0.2) / 0.5, 0, 1); f.on = false; f.own = 1; f.st = 0; f.lx = f.ax; f.lz = f.az; f.oy = ey; f.dur = D.PR > 0.05 ? (e > 0.6 ? 0.32 : 0.22) : mvK ? 0.17 : f.hp > 0.09 || g.own ? 0.18 : 0.27 - 0.03 * far; f.lift = D.PR > 0.4 ? 0.035 : 0.055 + 0.04 * far; }
    }
    if (f.own && M > 0.6 && D.PR < 0.05 && c < 0.5 && lo0 > 0.045 && f.st > f.dur * 0.3) { f.own = 0; f.sw = 0.06; f.os = 0; f.ox = f.ax - dx; f.oz = f.az - dz; f.oy = ey; f.oh = f.hs - lo0; } // 옮겨 딛던 발이 보행 주기로는 뜰 차례면 디디지 않고 그대로 이어 간다
    let ay, yaw;
    if (f.on) { // ── 못 박힌 발 ──
      const tw = 0.62; if (Math.abs(ey) > tw) { f.ly = dy + Math.sign(ey) * tw; ey = Math.sign(ey) * tw; f.hp = Math.max(0.05, damp(f.hp, 0.2, 25, dt)); if (!f.pv && f.hl > -0.02) { f.pv = s.p.length - 1; f.px = f.sx[f.pv]; f.pz = f.sz[f.pv]; } } else f.hp = damp(f.hp, 0, 9, dt); yaw = ey; // 몸을 확 돌리면 앞꿈치로 돈다
      f.hs *= Math.exp(-34 * dt); ay = 0;
    } else if (f.own) { // ── 스스로 옮겨 딛는 한 걸음 ──
      const t = Math.min(1, f.st / f.dur), w = sm((t - 0.06) / 0.76), ld = Math.min(0.1, Math.max(0, 0.82 - t) * f.dur) + (D.PR > 0.4 ? 0.26 : 0), tx = dx + vx * ld, tz = dz + vz * ld; let X = f.lx + (tx - f.lx) * w, Z = f.lz + (tz - f.lz) * w;
      { const rx = X - ox, rz = Z - oz, mx = rx * cy - rz * sy, mn = (D.PR > 0.02 && Math.hypot(tx - f.lx, tz - f.lz) > 0.45 ? 0.38 : Math.min(0.07, Math.abs(P.x))) * Math.sin(t * PI), sg = n ? -1 : 1; if (mx * sg < mn) { const a = (sg * mn - mx) * sm(t * 2.6); X += a * cy; Z -= a * sy; } } // 두 다리가 겹치지 않게 바깥으로 돌아간다
      if (t < 0.84) { f.ax = X; f.az = Z; } yaw = f.oy * (1 - w); f.ly = dy + yaw; f.hs = Math.sin(Math.pow(t, 0.85) * PI) * f.lift; f.hp = damp(f.hp, 0, 14, dt); ay = 1;
      if (t >= 1) { f.on = true; f.own = 0; f.st = 0; f.land = 1; f.hs = 0; rig.sf = k; rig.steps.push(-1); }
    } else { // ── 보행 주기의 뜬 발: 어긋남을 공중에서 없앤다 ──
      f.sw += dt; f.os += dt; if (!free && f.sw > dt * 1.5 && f.dj > 0.06 * rig.dts + 1.1 * D.spd * dt * 3) { f.ox = f.ax - dx; f.oz = f.az - dz; f.oy = wrap(f.ly - dy); f.oh = f.hs - lo0; f.os = dt; } // 가려던 자리가 갑자기 바뀌면(방향 전환) 지금 발에서부터 다시 이어 간다
      const T = cl(0.3 / Math.max(0.6, D.dph), 0.1, 0.24), w = 1 - sm(f.os / T), ax0 = f.ax, az0 = f.az; f.ax = dx + f.ox * w; f.az = dz + f.oz * w; yaw = f.oy * w; f.ly = dy + yaw; f.hp = damp(f.hp, 0, 14, dt); ay = 1;
      { const go = Math.hypot(f.ax - f.lx, f.az - f.lz), w2 = 1 - sm(f.os / 0.13); f.hs = Math.max(lo0 + f.oh * w2, free ? -1 : Math.min(0.032, Math.max(0.7 * go, f.sw < 0.1 ? 1.3 * f.sw : 0))); if (!free && f.sw < 0.05 && f.hs < 0.023) { f.ax = ax0; f.az = az0; f.ox = ax0 - dx; f.oz = az0 - dz; f.os = 0; } } // 바닥에서 떨어질 때까지는 위로만 든다
      if (!free && on && f.sw > 0.05) { f.on = true; f.st = 0; f.land = 1; f.ax = ax0; f.az = az0; }
    }
    if (yaw) Q.premultiply(_q.setFromAxisAngle(UP, yaw)); { const a = f.hp + f.hl; if (Math.abs(a) > 0.003) Q.premultiply(_q.setFromAxisAngle(_h.set(Math.cos(ym + yaw), 0, -Math.sin(ym + yaw)), a)); }
    { _q.setFromAxisAngle(UP, o.yaw).multiply(Q); if (f.nq) f.q.rotateTowards(_q, 15 * 60 / 57.3 * dt); else f.q.copy(_q); f.nq = 1; Q.copy(_q.setFromAxisAngle(UP, -o.yaw)).multiply(f.q); } // 발목은 한순간에 꺾이지 않는다
    const lw = low(s, Q), lo = LY[lw];
    if (f.on) { if (f.land) { f.land = 0; f.pv = lw; _b.copy(s.p[lw]).applyQuaternion(Q); f.px = f.ax + _b.x * cy + _b.z * sy; f.pz = f.az - _b.x * sy + _b.z * cy; } else if (LY[f.pv] > lo + 0.002) { f.pv = lw; f.px = f.sx[lw]; f.pz = f.sz[lw]; }
      _b.copy(s.p[f.pv]).applyQuaternion(Q); f.ax = f.px - (_b.x * cy + _b.z * sy); f.az = f.pz - (-_b.x * sy + _b.z * cy); }
    f.ay = f.hs - lo; const rx = f.ax - ox, rz = f.az - oz; P.set(rx * cy - rz * sy, f.ay, rx * sy + rz * cy);
    // 다리가 모자라면 먼저 골반을 낮추고, 그래도 모자라면 뒤꿈치(앞으로 뻗은 발은 앞꿈치)를 든다
    if (!free) { const J = hipJ(rig, D, n), hx = P.x - J.x, hz = P.z - J.z, h2 = hx * hx + hz * hz, L = D.L * 0.994, vy = Math.sqrt(Math.max(0.01, L * L - h2)), over = J.y - P.y - vy; if (over > 0 && (f.on || f.own)) drop = Math.max(drop, over); }
  }
  rig.hd = drop > (rig.hd || 0) ? damp(rig.hd || 0, Math.min(0.09, drop), 22, dt) : damp(rig.hd || 0, Math.min(0.09, drop), 9, dt); if (!free) D.hip.y -= rig.hd;
  for (let n = 0; n < 2; n++) { const f = F[KS[n]], P = D.P[n], Q = D.Q[n], s = S[n], rt = 9 * dt; let w = 0; // 그래도 모자란 만큼 다음 순간 발을 굴린다(뒤로 간 발은 뒤꿈치, 앞에 둔 발은 앞꿈치를 든다)
    if (f.on && !free) { const J = hipJ(rig, D, n), ov = P.distanceTo(J) - D.L * 0.994; _a.copy(s.f).applyQuaternion(Q); const bk = (P.x - J.x) * _a.x + (P.z - J.z) * _a.z < 0 ? 1 : -1; w = ov > -0.002 ? cl(f.hl + bk * Math.min(rt, ov * 7 + 0.014), -0.45, 0.85) : Math.sign(f.hl) * Math.max(0, Math.abs(f.hl) - Math.min(rt, -ov * 3)); } f.hl += cl(w - f.hl, -rt, rt);
    { const J = hipJ(rig, D, n), A = rig.LM['leg' + KS[n]], a = A.l1, b = A.l2, d0 = cl(P.distanceTo(J), 0.08, (a + b) * 0.997), th = Math.acos(cl((a * a + b * b - d0 * d0) / (2 * a * b), -1, 1)), m = 0.33 * rig.dts; // 뜬 다리의 무릎은 한순간에 펴지거나 접히지 않는다
      let t = f.kn == null || free ? th : cl(th, f.kn - m, f.kn + m); if (!f.on && !free && f.hs > 0.03 && Math.abs(t - th) > 0.004) { const d = Math.sqrt(Math.max(0.0064, a * a + b * b - 2 * a * b * Math.cos(t))), k = d / d0, y0 = P.y; P.sub(J).multiplyScalar(k).add(J); if (P.y < y0) P.y = Math.max(P.y, y0 - Math.max(0, f.hs - 0.055)); f.hs += P.y - y0; f.ax = ox + P.x * cy + P.z * sy; f.az = oz - P.x * sy + P.z * cy; } f.kn = f.hs > 0.03 || f.on ? t : th; }
    for (let i = 0; i < s.p.length; i++) { _b.copy(s.p[i]).applyQuaternion(Q); const X = P.x + _b.x, Z = P.z + _b.z; f.sx[i] = ox + X * cy + Z * sy; f.sz[i] = oz - X * sy + Z * cy; }
    f.p.set(f.ax * K, f.own ? f.hs : 0, f.az * K); f.y = f.ly; f.h = f.on ? 0 : Math.max(0, f.hs); f.t = f.own ? f.st / f.dur : 1; }
}
const hipJ = (rig, D, n) => { const k = n ? 'thR' : 'thL'; return _r.copy(D.hipQ).multiply(rig.hqi || (rig.hqi = rig.R.q.hips.clone().invert())), _h2.copy(rig.R.p[k]).sub(rig.R.p.hips).applyQuaternion(_r).add(D.hip); }, _h2 = v3();
