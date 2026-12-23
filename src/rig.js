// 절차적 전신 리그: 모캡 보행 클립(하체) + 조준 상체 + 총 견착 + 양손/양발 IK
// 모든 계산은 캐릭터 모델 공간(+Z 전방, +X 왼쪽, +Y 위)에서 하고, 본의 바인드 자세를 기준으로 회전을 만들어 어떤 뼈대에도 같은 자세가 나온다
import * as THREE from 'three';
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), qt = () => new THREE.Quaternion(), PI = Math.PI;
const cl = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, sm = (t) => { t = cl(t, 0, 1); return t * t * (3 - 2 * t); }, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const NAMES = {
  hips: ['mixamorigHips', 'hips', 'Hips'], spine: ['mixamorigSpine', 'spine', 'Spine'], spine1: ['mixamorigSpine1', 'Spine_1', 'Spine1'], chest: ['mixamorigSpine2', 'chest', 'Chest'], neck: ['mixamorigNeck', 'neck', 'Neck'], head: ['mixamorigHead', 'head', 'Head'],
  clL: ['mixamorigLeftShoulder', 'L_shoulder', 'Clavicle_L'], clR: ['mixamorigRightShoulder', 'R_shoulder', 'Clavicle_R'],
  uaL: ['mixamorigLeftArm', 'L_arm', 'Upper_Arm_L'], uaR: ['mixamorigRightArm', 'R_arm', 'Upper_Arm_R'], faL: ['mixamorigLeftForeArm', 'L_elbow', 'Lower_Arm_L'], faR: ['mixamorigRightForeArm', 'R_elbow', 'Lower_Arm_R'],
  haL: ['mixamorigLeftHand', 'L_wrist', 'Hand_L'], haR: ['mixamorigRightHand', 'R_wrist', 'Hand_R'],
  thL: ['mixamorigLeftUpLeg', 'L_leg', 'Upper_Leg_L'], thR: ['mixamorigRightUpLeg', 'R_leg', 'Upper_Leg_R'], caL: ['mixamorigLeftLeg', 'L_knee', 'Lower_Leg_L'], caR: ['mixamorigRightLeg', 'R_knee', 'Lower_Leg_R'], ftL: ['mixamorigLeftFoot', 'L_ankle', 'Foot_L'], ftR: ['mixamorigRightFoot', 'R_ankle', 'Foot_R'],
};
// ── 모델 공간 변환 (행렬 갱신 없이 부모 사슬만 따라간다) ──
function mq(b, root, out) { out.copy(b.quaternion); for (let p = b.parent; p && p !== root; p = p.parent) out.premultiply(p.quaternion); return out; }
function mp(b, root, out) { out.copy(b.position); for (let p = b.parent; p && p !== root; p = p.parent) out.multiply(p.scale).applyQuaternion(p.quaternion).add(p.position); return out; }
const _i = qt(), _b1 = qt(), _b2 = qt(), _m4 = new THREE.Matrix4(), _x = v3(), _y = v3(), _z = v3();
function setMQ(b, root, q) { if (b.parent === root) { b.quaternion.copy(q); return; } mq(b.parent, root, _i).invert(); b.quaternion.copy(_i.multiply(q)); }
function basis(d, p, out) { _x.copy(d).normalize(); _y.copy(p).addScaledVector(_x, -_x.dot(p)); if (_y.lengthSq() < 1e-6) _y.set(_x.y, -_x.x, 0.01); _y.normalize(); _z.crossVectors(_x, _y); return out.setFromRotationMatrix(_m4.makeBasis(_x, _y, _z)); }
const euler = new THREE.Euler();
const eq = (x, y, z, out) => out.setFromEuler(euler.set(x, y, z, 'YXZ'));

const CLIPS = ['Idle', 'Walk', 'Run', 'Sprint'], gaitCache = {};
export function createRig(ch, name) {
  const root = ch.root, B = {}; root.traverse((o) => { if (o.isBone) for (const k in NAMES) if (!B[k] && NAMES[k].includes(o.name)) B[k] = o; });
  for (const k in NAMES) if (!B[k] && k !== 'spine1') { console.warn('리그 본 없음', name, k); return null; }
  if (CLIPS.some((c) => !ch.acts[c]) || !ch.acts.Death) return null;
  const P0 = {}; for (const k in B) P0[k] = mp(B[k], root, v3()); // 장비 부착용 원래 관절 위치
  // 팔이 인체 비율보다 짧은 모델은 뼈 길이를 늘려 총열덮개까지 손이 닿게 한다 (키 1.8 m 기준 위팔+아래팔 약 0.5 m)
  { const L = (a, b) => mp(B[a], root, v3()).distanceTo(mp(B[b], root, v3())), k = cl(0.485 / (L('uaL', 'faL') + L('faL', 'haL')), 1, 1.18); for (const b of ['faL', 'haL', 'faR', 'haR']) B[b].position.multiplyScalar(k); }
  // 바인드 자세
  const R = { q: {}, p: {} }; for (const k in B) { R.q[k] = mq(B[k], root, qt()); R.p[k] = mp(B[k], root, v3()); }
  const limb = (a, b, c, pole) => { const d0 = R.p[b].clone().sub(R.p[a]), d1 = R.p[c].clone().sub(R.p[b]); return { l1: d0.length(), l2: d1.length(), u: basis(d0, pole, qt()).invert(), f: basis(d1, pole, qt()).invert(), fd: d1.clone().normalize() }; };
  const back = v3(0, 0, -1), fwd = v3(0, 0, 1);
  const LM = { armL: limb('uaL', 'faL', 'haL', back), armR: limb('uaR', 'faR', 'haR', back), legL: limb('thL', 'caL', 'ftL', fwd), legR: limb('thR', 'caR', 'ftR', fwd) };
  // 손: 손가락 방향과 손바닥 방향을 뼈대에서 찾아 기준틀로 삼는다
  const hand = (h, left) => {
    const fb = []; h.traverse((o) => { if (o.isBone && o !== h) fb.push(o); }); const find = (re) => fb.find((o) => re.test(o.name) && !/thumb/i.test(o.name));
    const wrist = mp(h, root, v3()), idx = find(/index/i), pk = find(/pinky|little|ring/i), md = find(/middle/i) || idx; if (!md) return null;
    const f = mp(md, root, v3()).sub(wrist).normalize(), side = idx && pk ? mp(idx, root, v3()).sub(mp(pk, root, v3())).normalize() : v3(0, 0, 1);
    const palm = v3().crossVectors(f, side).normalize(); if (!left) palm.negate();
    const axis = v3().crossVectors(f, palm).normalize(), fingers = [];
    for (const b of fb) { if (/_end|leaf|4$|End/i.test(b.name)) continue; const th = /thumb/i.test(b.name), a = axis.clone().applyQuaternion(mq(b, root, qt()).invert()); fingers.push({ b, r: b.quaternion.clone(), a, th, ix: /index/i.test(b.name) }); }
    return { inv: basis(f, palm, qt()).invert(), fingers, len: mp(md, root, v3()).distanceTo(wrist) };
  };
  const HL = hand(B.haL, true), HR = hand(B.haR, false); if (!HL || !HR) return null;
  const rig = { root, B, R, P0, LM, HL, HR, ch, w: { Idle: 1, Walk: 0, Run: 0, Sprint: 0 }, ph: Math.random(), legYaw: 0, stepYaw: 0, back: false, move: 0, aim: 1, crouch: 0, kneel: 0, kick: 0, hit: 0, hitA: 0, stun: 0, feet: null, rt: 0, rl: 0, dead: 0, snap: null, t: Math.random() * 10, lastYaw: 0, turn: 0, gpos: v3(), grot: qt(), init: false, off: R.p.ftL.y };
  for (const c of CLIPS) { const a = ch.acts[c]; a.reset(); a.setLoop(THREE.LoopRepeat, Infinity); a.play(); a.timeScale = 0; a.setEffectiveWeight(c === 'Idle' ? 1 : 0); }
  // 클립별 보폭 실측: 디딘 발이 뒤로 밀리는 속도 = 실제 이동 속도 → 발이 미끄러지지 않는다
  rig.gait = gaitCache[name] || (gaitCache[name] = (() => { const g = {};
    for (const c of CLIPS.slice(1)) {
      for (const k of CLIPS) ch.acts[k].setEffectiveWeight(k === c ? 1 : 0); const N = 48, fz = [], fy = [], d = ch.acts[c].getClip().duration;
      for (let i = 0; i < N; i++) { ch.acts[c].time = (i / N) * d; ch.mixer.update(0); const p = mp(B.ftL, root, v3()); fz.push(p.z); fy.push(p.y); }
      const mn = Math.min(...fy), mx = Math.max(...fy); let s = 0, n = 0; for (let i = 0; i < N; i++) { const v = fz[i] - fz[(i + 1) % N]; if (v > 0 && fy[i] < mn + (mx - mn) * 0.1) { s += v; n++; } }
      g[c] = { dist: n ? (s / n) * N : 1.5, off: fz.indexOf(Math.max(...fz)) / N, d };
    }
    for (const k of CLIPS) ch.acts[k].setEffectiveWeight(k === 'Idle' ? 1 : 0); return g; })());
  return rig;
}
const _a = v3(), _b = v3(), _c = v3(), _n = v3(), _pl = v3(), _t = v3(), _e = v3(), _q = qt(), _q2 = qt(), _q3 = qt(), _d1 = qt(), _d2 = qt(), _tw = qt(), ID = qt();
// 2관절 IK. ka/kb/kc 본, tgt=끝점, pole=팔꿈치·무릎이 향할 방향. endQ 가 있으면 끝 본의 방향과 전완 비틀림까지 맞춘다
function ik(rig, ka, kb, kc, L, tgt, pole, endQ) {
  const { B, R, root } = rig; mp(B[ka], root, _a); _n.copy(tgt).sub(_a); const max = (L.l1 + L.l2) * 0.997, d = cl(_n.length(), 0.08, max); _n.normalize();
  const x = cl((L.l1 * L.l1 - L.l2 * L.l2 + d * d) / (2 * d), -L.l1, L.l1), h = Math.sqrt(Math.max(0, L.l1 * L.l1 - x * x));
  _pl.copy(pole).addScaledVector(_n, -_n.dot(pole)).normalize(); _e.copy(_n).multiplyScalar(x).addScaledVector(_pl, h); // 어깨→팔꿈치
  _t.copy(_n).multiplyScalar(d).sub(_e);
  basis(_e, _pl, _q).multiply(L.u).multiply(R.q[ka]); setMQ(B[ka], root, _q);
  basis(_t, _pl, _d1).multiply(L.f);
  if (endQ) { _d2.copy(endQ).multiply(_q2.copy(R.q[kc]).invert()); _tw.copy(_d1).invert().multiply(_d2); const k = _tw.x * L.fd.x + _tw.y * L.fd.y + _tw.z * L.fd.z; _tw.set(L.fd.x * k, L.fd.y * k, L.fd.z * k, _tw.w); if (_tw.lengthSq() > 1e-5) { _tw.normalize(); if (_tw.w < 0) _tw.set(-_tw.x, -_tw.y, -_tw.z, -_tw.w); _d1.multiply(_q3.copy(ID).slerp(_tw, 0.55)); } }
  setMQ(B[kb], root, _q.copy(_d1).multiply(R.q[kb]));
  if (endQ) setMQ(B[kc], root, endQ);
}
// 총 로컬 좌표(+Z 총구, +X 왼쪽)의 손 자세: at=쥐는 점, f=손가락 방향, p=손바닥 방향
const RH = { at: v3(0, 0.018, 0.018), f: v3(0.12, -0.3, 0.94), p: v3(1, 0, 0) }; // 권총손잡이를 감싼 오른손
const cup = (y, z, z0) => ({ at: v3(0.004, y, z), z0, f: v3(-0.5, 0.16, 0.85), p: v3(-0.5, 0.86, 0) }); // 총열덮개를 아래·왼쪽에서 받친 왼손
const GR = {
  mk18: { R: RH, L: cup(0.076, 0.33, 0.25), mag: v3(0, -0.07, 0.19) }, hk416: { R: RH, L: cup(0.078, 0.33, 0.21), mag: v3(0, -0.04, 0.17) }, ak: { R: RH, L: cup(0.07, 0.32, 0.24), mag: v3(0, -0.06, 0.2) },
  m870: { R: RH, L: cup(0.055, 0.39, 0.32), mag: v3(0, 0.045, 0.12), shell: 1 }, uzi: { R: RH, L: cup(0.05, 0.16, 0.1), mag: v3(0, -0.09, 0.015) },
  mp7: { R: RH, L: { at: v3(0, 0.0, 0.205), z0: 0.205, f: v3(-0.2, -0.05, 0.97), p: v3(-1, 0, 0) }, mag: v3(0, -0.13, 0.015) },
  g19: { R: RH, L: { at: v3(0.022, -0.004, 0.026), z0: 0.026, f: v3(-0.22, -0.42, 0.88), p: v3(-1, 0, 0) }, mag: v3(0, -0.06, -0.01) },
};
const _hq = qt(), _hp = v3(), _hf = v3(), _hn = v3();
function handPose(H, gp, gq, at, f, p, outP, outQ, restQ) { // 총 기준 → 모델 공간 손목 위치·방향
  _hf.copy(f).normalize().applyQuaternion(gq); _hn.copy(p).normalize().applyQuaternion(gq); outP.copy(at).applyQuaternion(gq).add(gp).addScaledVector(_hf, -H.len * 0.85).addScaledVector(_hn, -0.03);
  basis(_hf, _hn, outQ).multiply(H.inv).multiply(restQ);
}
function curl(H, amt, trig) { for (const k of H.fingers) { const a = k.th ? 0.25 * amt : k.ix && trig ? amt * 0.45 : amt; k.b.quaternion.copy(k.r).multiply(_hq.setFromAxisAngle(k.a, a)); } }
const _hipQ = qt(), _dh = qt(), _dc = qt(), _sp = v3(), _wp = v3(), _wq = qt(), _wpL = v3(), _wqL = qt(), _wpB = v3(), _wqB = qt(), _fl = v3(), _fr = v3(), _flq = qt(), _frq = qt(), _pole = v3(), _gp = v3(), _gq = qt(), _k = v3();
const STANCE = { L: v3(0.13, 0, 0.17), R: v3(-0.15, 0, -0.17) };

/* o: { vx, vz 월드속도, yaw 월드방향, aim 0~1, crouch, kneel, hands:'gun'|'up'|'tied'|'free', reload 0~1|null, stun, dead, gun, wid, lobby } */
// 관절 보조뼈: 무릎·팔꿈치 장비는 굽힘의 절반만 따라가고, 피부가 접히며 줄어드는 만큼 안으로 당긴다
const _hd = new THREE.Quaternion(), _hi = new THREE.Quaternion();
export function addHelpers(rig) {
  rig.help = {}; rig.hb = [];
  for (const [h, c, p] of [['knL', 'caL', 'thL'], ['knR', 'caR', 'thR'], ['elL', 'faL', 'uaL'], ['elR', 'faR', 'uaR']]) { const g = new THREE.Group(); rig.B[c].add(g); rig.help[h] = g; rig.hb.push([g, rig.B[c], rig.B[p], rig.R.q[p].clone().invert().multiply(rig.R.q[c]).invert()]); }
}
const _hw1 = new THREE.Quaternion();
export function updateRig(rig, dt, o) {
  poseRig(rig, dt, o); if (!rig.hb) return;
  for (const [g, c, p, bi] of rig.hb) { _hd.copy(bi).multiply(c.parent === p ? c.quaternion : (_hw1.copy(c.quaternion))); if (_hd.w < 0) _hd.set(-_hd.x, -_hd.y, -_hd.z, -_hd.w); const w = _hd.w; g.quaternion.copy(_hi.identity().slerp(_hd.invert(), 0.5)); const s = Math.max(0.72, Math.sqrt((1 + w) / 2) * Math.sqrt((1 + w) / 2)); g.scale.setScalar(s); }
}
function poseRig(rig, dt, o) {
  const { B, R, LM, ch, root } = rig, A = ch.acts; dt = Math.min(dt, 0.05); rig.t += dt;
  // ── 사망: 현재 자세에서 모캡 쓰러짐으로 이어 붙인다 ──
  if (o.dead) {
    if (!rig.dead) { rig.dead = 1; rig.dt = 0; rig.snap = Object.keys(B).map((k) => [B[k], B[k].quaternion.clone(), B[k].position.clone()]); if (rig.raw) for (const s of rig.raw) { s[0].quaternion.copy(s[1]); s[0].position.copy(s[2]); } rig.gd = o.gun ? [o.gun.position.clone(), o.gun.quaternion.clone()] : null; for (const c of CLIPS) A[c].setEffectiveWeight(0); const d = A.Death; d.reset(); d.setLoop(THREE.LoopOnce, 1); d.clampWhenFinished = true; d.timeScale = 1.35; d.setEffectiveWeight(1); d.play(); }
    rig.dt += dt; if (rig.dt > 5 && rig.done) return; ch.mixer.update(dt); rig.done = rig.dt > 5;
    const k = sm(rig.dt / 0.3); if (k < 1) for (const [b, q, p] of rig.snap) { b.quaternion.slerp(q, 1 - k); if (b === B.hips) b.position.lerp(p, 1 - k); }
    curl(rig.HL, 0.35); curl(rig.HR, 0.35);
    if (o.gun && rig.gd) { const f = cl(rig.dt / 0.55, 0, 1); _k.set(-0.55, 0.045, 0.35); o.gun.position.lerpVectors(rig.gd[0], _k, f); o.gun.position.y = lerp(rig.gd[0].y, 0.045, f * f); o.gun.quaternion.slerpQuaternions(rig.gd[1], eq(0, 0.9, PI / 2, _q), sm(f)); }
    return;
  }
  if (rig.dead) { rig.dead = 0; rig.done = false; A.Death.stop(); rig.feet = null; } // 소생
  // ── 이동: 속도 → 보행 혼합, 방향 → 골반 회전(뒤로 갈 땐 클립을 거꾸로) ──
  const sy = Math.sin(o.yaw), cy = Math.cos(o.yaw), lx = o.vx * cy - o.vz * sy, lz = o.vx * sy + o.vz * cy, spd = Math.hypot(lx, lz), rel = spd > 0.15 ? Math.atan2(lx, lz) : 0;
  const mv = spd > 0.35 ? 1 : 0; rig.move = damp(rig.move, mv, mv ? 11 : 9, dt); const M = sm(rig.move);
  if (mv) { const ar = Math.abs(rel); rig.back = rig.back ? ar > 1.35 : ar > 1.85; const ty = rig.back ? wrap(rel - PI) : rel; rig.legYaw = damp(rig.legYaw, cl(ty * 0.75, -0.8, 0.8), 12, dt); rig.stepYaw += wrap(ty - rig.stepYaw) * (1 - Math.exp(-14 * dt)); } else rig.legYaw = damp(rig.legYaw, 0, 8, dt);
  const s = Math.max(spd, 0.5), wr = sm((s - 2.0) / 2.2) * (1 - 0.45 * rig.aim), ws = sm((s - 3.7) / 0.8) * (rig.back ? 0 : 1), W = rig.w; W.Walk = (1 - wr); W.Run = wr * (1 - ws); W.Sprint = wr * ws;
  const G = rig.gait, stride = W.Walk * G.Walk.dist + W.Run * G.Run.dist + W.Sprint * G.Sprint.dist;
  const cad = Math.min(1.62, 0.62 + 0.25 * s), kS = cl(s / (cad * stride), 0.4, 1.6); // 자연스러운 발 구름 수를 정하고 보폭을 속도에 맞춘다 → 발 미끄러짐 없음
  if (mv) rig.ph = (((rig.ph + (rig.back ? -1 : 1) * (spd / (stride * kS)) * dt) % 1) + 1) % 1;
  const ia = A.Idle.getClip().duration; A.Idle.time = rig.t % ia; A.Idle.setEffectiveWeight(1 - M);
  for (const c of ['Walk', 'Run', 'Sprint']) { A[c].setEffectiveWeight(Math.max(0, W[c] * M)); A[c].time = (((rig.ph + G[c].off) % 1) + 1) % 1 * G[c].d; }
  if (rig.raw) for (const s of rig.raw) { s[0].quaternion.copy(s[1]); s[0].position.copy(s[2]); } // 믹서는 값이 그대로인 본을 다시 쓰지 않는다 → 원본값 복원
  ch.mixer.update(0); if (!rig.raw) rig.raw = Object.values(B).map((b) => [b, b.quaternion.clone(), b.position.clone()]); else for (const s of rig.raw) { s[1].copy(s[0].quaternion); s[2].copy(s[0].position); }
  // ── 골반 ──
  rig.crouch = damp(rig.crouch, o.crouch || 0, 6, dt); rig.kneel = damp(rig.kneel, o.kneel || 0, 5, dt); const KN = sm(rig.kneel);
  const ank = R.p.ftL.y; mq(B.hips, root, _hipQ); eq(0, rig.legYaw, 0, _q); _hipQ.premultiply(_q);
  // 발 목표(클립) 저장: 골반 회전 전 위치를 이동 방향으로 돌린 값
  mp(B.ftL, root, _fl); mp(B.ftR, root, _fr); { const k = lerp(1, kS, M); _fl.z *= k; _fr.z *= k; if (k < 1) { _fl.y = ank + (_fl.y - ank) * (0.35 + 0.65 * k); _fr.y = ank + (_fr.y - ank) * (0.35 + 0.65 * k); } } eq(0, rig.stepYaw, 0, _q2); _fl.applyQuaternion(_q2); _fr.applyQuaternion(_q2); { const k = Math.abs(Math.sin(rig.stepYaw)) * 0.07; _fl.x += k; _fr.x -= k; } // 발 궤적은 실제 이동 방향, 골반은 일부만 돌아간다 mq(B.ftL, root, _flq).premultiply(_q); mq(B.ftR, root, _frq).premultiply(_q);
  // ── 제자리: 발을 바닥에 고정하고, 몸이 많이 돌거나 멀어지면 한 발씩 옮겨 딛는다 ──
  const toW = (p, out) => out.set(o.x + p.x * cy + p.z * sy, p.y, o.z - p.x * sy + p.z * cy), toM = (p, out) => { const x = p.x - o.x, z = p.z - o.z; return out.set(x * cy - z * sy, p.y, x * sy + z * cy); };
  if (!rig.feet) rig.feet = { L: { p: toW(STANCE.L, v3()), y: o.yaw + 0.12, t: 1, a: v3(), ay: 0 }, R: { p: toW(STANCE.R, v3()), y: o.yaw - 0.5, t: 1, a: v3(), ay: 0 } };
  const F = rig.feet;
  for (const [k, other, clipP, yoff] of [['L', 'R', _fl, 0.12], ['R', 'L', _fr, -0.5]]) { const f = F[k];
    if (M > 0.55) { toW(clipP, f.p); f.p.y = 0; f.y = o.yaw + rig.legYaw; f.t = 1; continue; }
    toW(STANCE[k], _k); const far = Math.hypot(_k.x - f.p.x, _k.z - f.p.z), dy = Math.abs(wrap(o.yaw + yoff - f.y));
    if (f.t >= 1 && F[other].t >= 0.75 && (far > 0.16 || dy > 0.55)) { f.t = 0; f.a.copy(f.p); f.ay = f.y; }
    if (f.t < 1) { f.t = Math.min(1, f.t + dt / (far > 0.45 ? 0.2 : 0.28)); const e = sm(f.t); f.p.lerpVectors(f.a, _k, e); f.p.y = Math.sin(f.t * PI) * 0.07; f.y = f.ay + wrap(o.yaw + yoff - f.ay) * e; }
  }
  toM(F.L.p, _a); _a.y += ank; toM(F.R.p, _b); _b.y += ank; const pw = 1 - M;
  _fl.lerp(_a, pw); _fr.lerp(_b, pw); _flq.slerp(eq(0, wrap(F.L.y - o.yaw), 0, _q).multiply(R.q.ftL), pw); _frq.slerp(eq(0, wrap(F.R.y - o.yaw), 0, _q).multiply(R.q.ftR), pw);
  if (KN > 0.001) { _a.set(0.13, ank * 0.75, -0.36); _b.set(-0.13, ank * 0.75, -0.36); _fl.lerp(_a, KN); _fr.lerp(_b, KN); eq(0.95, 0, 0, _q); _flq.slerp(_q2.copy(_q).multiply(R.q.ftL), KN); _frq.slerp(_q2.copy(_q).multiply(R.q.ftR), KN); }
  // 골반 높이: 서 있을 때도 무릎을 살짝 굽힌 전투 자세
  mp(B.hips, root, _c); const hy = R.p.hips.y, sprint = ws * M, gun = o.hands === 'gun';
  if (rig.hm == null) rig.hm = _c.y; rig.hm = damp(rig.hm, _c.y, 2.5, dt); { const d = (_c.y - rig.hm) * 0.6 * M; _c.y -= d; if (d > 0) { _fl.y = Math.max(ank * 0.9, _fl.y - d); _fr.y = Math.max(ank * 0.9, _fr.y - d); } } // 상하 흔들림 억제(총구 안정)
  let drop = (gun ? lerp(0.055, 0.05, M) : 0.01) * (1 - sprint * 0.6) + rig.crouch * 0.24; _c.y -= drop; _c.x *= 0.8; if (pw > 0) { _c.x = lerp(_c.x, (_fl.x + _fr.x) / 2 * 0.6, pw); _c.z = lerp(_c.z, (_fl.z + _fr.z) / 2 * 0.5, pw); }
  _c.y += Math.sin(rig.t * 1.7) * 0.004 * pw; if (KN > 0) _c.lerp(_k.set(0, LM.legL.l1 + 0.07 + (R.p.hips.y - R.p.thL.y), -0.02), KN);
  _hipQ.slerp(eq(0.05 + rig.crouch * 0.25, 0.0, 0, _q).multiply(R.q.hips), pw * 0.85);
  { const par = B.hips.parent; _q.identity(); _k.set(0, 0, 0); if (par !== root) { mq(par, root, _q); mp(par, root, _k); let sc = 1; for (let p = par; p && p !== root; p = p.parent) sc *= p.scale.x; B.hips.position.copy(_c).sub(_k).applyQuaternion(_q.invert()).divideScalar(sc); } else B.hips.position.copy(_c); }
  setMQ(B.hips, root, _hipQ); _dh.copy(_hipQ).multiply(_q.copy(R.q.hips).invert());
  // ── 상체: 하체가 어디로 가든 가슴은 조준 방향을 지킨다 ──
  rig.kick *= Math.exp(-dt * 15); rig.hit *= Math.exp(-dt * 7); rig.stun = damp(rig.stun, o.stun ? 1 : 0, o.stun ? 14 : 4, dt); const dy = wrap(o.yaw - rig.lastYaw); rig.lastYaw = o.yaw; rig.turn = damp(rig.turn, dt > 0 ? cl(dy / dt, -9, 9) : 0, 10, dt);
  const pistol = o.wid === 'g19', aimT = gun ? cl(o.aim, 0, 1) * (1 - sprint) * (1 - rig.stun) : 0; rig.aim = damp(rig.aim, aimT, 10, dt); const AW = sm(rig.aim), g2 = Math.sin(rig.ph * 2 * PI), g4 = Math.sin(rig.ph * 4 * PI + 0.6);
  const blade = gun ? (pistol ? -0.1 : lerp(-0.2, -0.5, AW)) : 0; // 오른쪽 어깨를 뒤로 뺀 견착 자세
  const lean = (gun ? 0.13 : 0.02) + 0.1 * M * wr + 0.14 * sprint + rig.crouch * 0.22 + rig.stun * 0.4 - rig.kick * 0.05 + (o.hands === 'tied' ? 0.16 : 0);
  eq(lean + Math.cos(rig.hitA) * rig.hit * 0.45, blade + g2 * (0.05 + 0.12 * sprint) * M + rig.turn * 0.02 + Math.sin(rig.hitA) * rig.hit * 0.5 + rig.legYaw * M * 0.22, g2 * 0.02 * M + rig.stun * Math.sin(rig.t * 5) * 0.12, _dc);
  if (!gun && o.hands === 'free') _dc.slerp(_dh, 0.35);
  const chain = B.spine1 ? [['spine', 0.34], ['spine1', 0.7], ['chest', 1]] : [['spine', 0.5], ['chest', 1]];
  for (const [k, t] of chain) setMQ(B[k], root, _q.copy(_dh).slerp(_dc, t).multiply(R.q[k]));
  // 머리: 조준선에 뺨을 붙인다 / 섬광이면 숙인다
  eq(0.05 + 0.14 * AW + rig.stun * 0.5 + (o.hands === 'up' ? 0.12 : 0) + (o.hands === 'tied' ? 0.3 : 0), (o.look || 0) - rig.turn * -0.03, 0.17 * AW * (pistol ? 0.2 : 1), _d2); setMQ(B.neck, root, _q.copy(_dc).slerp(_d2, 0.5).multiply(R.q.neck)); setMQ(B.head, root, _q.copy(_d2).multiply(R.q.head));
  // 쇄골: 팔을 앞으로 모은다
  const cf = gun ? 1 : 0; setMQ(B.clL, root, _q.copy(_dc).multiply(eq(0, -0.22 * cf, 0.06 * cf, _q2)).multiply(R.q.clL)); setMQ(B.clR, root, _q.copy(_dc).multiply(eq(0, 0.12 * cf, -0.06 * cf, _q2)).multiply(R.q.clR));
  // ── 다리 IK ──
  const ky = rig.legYaw * M; _pole.set(Math.sin(ky) + 0.1, 0, Math.cos(ky)); ik(rig, 'thL', 'caL', 'ftL', LM.legL, _fl, _pole); setMQ(B.ftL, root, _flq); _pole.set(Math.sin(ky) - 0.18 * (1 + pw), 0, Math.cos(ky)); ik(rig, 'thR', 'caR', 'ftR', LM.legR, _fr, _pole); setMQ(B.ftR, root, _frq);
  // ── 총 + 팔 ──
  if (gun && o.gun) {
    const kd = GR[o.wid] || GR.mk18, ud = o.gun.userData, bz = ud.bz ?? -0.25, k = rig.kick; mp(B.uaR, root, _sp);
    const swX = Math.sin(rig.t * 1.3) * 0.006 + g2 * 0.014 * M, swY = Math.cos(rig.t * 1.7) * 0.006 + g4 * 0.012 * M;
    // 견착: 개머리판이 어깨 홈에 닿는다
    if (pistol) { _gp.set(-0.03, _sp.y - 0.01, _sp.z + 0.42); _wp.set(-0.08, _sp.y - 0.24, _sp.z + 0.3); }
    else { _gp.set(_sp.x + 0.075, _sp.y - 0.018, _sp.z + 0.05 - bz); _wp.set(_sp.x + 0.075, _sp.y - 0.13, _sp.z + 0.1 - bz * 0.85); }
    eq(0.62, pistol ? 0.1 : 0.42, 0.12, _wq); // 로우 레디
    if (sprint > 0.01) { _wp.lerp(_k.set(-0.1, _sp.y - 0.2, 0.2), sprint); _wq.slerp(eq(0.55, 1.05, 0.25, _q), sprint); }
    _gp.lerpVectors(_wp, _gp, AW); _gq.copy(_wq).slerp(eq(swY, swX - rig.turn * 0.012, 0, _q), AW);
    // 재장전 타임라인
    let rl = o.reload; const RL = rl == null ? 0 : sm(Math.min(rl / 0.12, (1 - rl) / 0.12)); if (RL > 0) { _gp.y -= 0.05 * RL; _gp.z -= 0.03 * RL; _gp.x += 0.03 * RL; _gq.multiply(eq(-0.28 * RL, 0.12 * RL, 0.45 * RL, _q)); }
    _k.set(0, 0.01 * k, -0.055 * k).applyQuaternion(_gq); _gp.add(_k); _gq.multiply(eq(-(pistol ? 0.16 : 0.055) * k, 0, 0, _q));
    o.gun.position.copy(_gp); o.gun.quaternion.copy(_gq);
    handPose(rig.HR, _gp, _gq, kd.R.at, kd.R.f, kd.R.p, _wp, _wq, R.q.haR);
    _k.copy(kd.L.at); mp(B.uaL, root, _sp); const reach = (LM.armL.l1 + LM.armL.l2) * 0.95;
    for (let i = 0; i < 3; i++) { handPose(rig.HL, _gp, _gq, _k, kd.L.f, kd.L.p, _wpL, _wqL, R.q.haL); const ov = _wpL.distanceTo(_sp) - reach; if (ov <= 0 || _k.z <= kd.L.z0) break; _k.z = Math.max(kd.L.z0, _k.z - ov * 1.15); }
    let cu = 1;
    if (rl != null) { // 왼손: 탄창 → 뽑기 → 탄입대 → 삽입 → 노리쇠 → 복귀
      const belt = _wpB.set(0.17, 0, 0.13).applyQuaternion(_dh); mp(B.hips, root, _e); belt.add(_e); belt.y += 0.1; basis(_hf.set(-0.1, -0.95, 0.25), _hn.set(-0.6, 0, -0.8), _wqB).multiply(rig.HL.inv).multiply(R.q.haL);
      const P = (at, pp, qq) => handPose(rig.HL, _gp, _gq, at, _c.set(-0.15, 0.75, 0.55), _b.set(-0.8, 0.1, 0.55), pp, qq, R.q.haL), p1 = _rl1, q1 = _rlq1, hx = _rl2; hx.copy(kd.mag);
      const cyc = !!kd.shell, u = cyc ? (rl * 4) % 1 : rl, seg = (a, b) => sm((u - a) / (b - a));
      P(hx, p1, q1); const h0 = v3().copy(_wpL), hq0 = qt().copy(_wqL);
      if (cyc) { const w = sm(Math.min(u / 0.45, (1 - u) / 0.4)); _wpL.lerpVectors(p1, belt, w); _wqL.slerpQuaternions(q1, _wqB, w); const e = sm(Math.min(rl / 0.06, (1 - rl) / 0.06)); _wpL.lerp(h0, 1 - e); _wqL.slerp(hq0, 1 - e); }
      else if (u < 0.14) { _wpL.lerp(p1, seg(0, 0.14)); _wqL.slerp(q1, seg(0, 0.14)); }
      else if (u < 0.42) { const e = seg(0.17, 0.4); _wpL.lerpVectors(p1, belt, e); _wpL.y -= Math.sin(e * PI) * 0.06; _wqL.slerpQuaternions(q1, _wqB, e); }
      else if (u < 0.7) { const e = seg(0.46, 0.68); _wpL.lerpVectors(belt, p1, e); _wpL.y -= Math.sin(e * PI) * 0.08; _wqL.slerpQuaternions(_wqB, q1, e); }
      else if (u < 0.78) { _wpL.copy(p1); _wqL.copy(q1); }
      else { hx.set(0.05, 0.03, 0.02); const c2 = _rl3; P(hx, c2, _wqB); const e = seg(0.78, 0.86), r = seg(0.89, 1); _wpL.lerpVectors(p1, c2, e).lerp(h0, r); _wqL.copy(q1).slerp(_wqB, e).slerp(hq0, r); }
      cu = 0.8; o.gun.userData.magOut = !cyc && u > 0.17 && u < 0.68;
    } else o.gun.userData.magOut = false;
    if (rig.stun > 0.02) { mp(B.head, root, _e); _e.add(_k.set(0.1, 0.05, 0.17)); _wpL.lerp(_e, rig.stun); basis(_hf.set(-0.75, 0.6, 0.1), _hn.set(0, -0.1, -1), _q).multiply(rig.HL.inv).multiply(R.q.haL); _wqL.slerp(_q, rig.stun); }
    ik(rig, 'uaR', 'faR', 'haR', LM.armR, _wp, _pole.set(-0.6, -0.85, -0.25), _wq); ik(rig, 'uaL', 'faL', 'haL', LM.armL, _wpL, _pole.set(0.5, -0.9, 0.0), _wqL);
    curl(rig.HR, 1.05, true); curl(rig.HL, cu);
  } else if (o.hands === 'up' || o.hands === 'tied') {
    const up = o.hands === 'up'; mp(up ? B.head : B.hips, root, _gp);
    for (const [k, sg, H, P] of [['L', 1, rig.HL, LM.armL], ['R', -1, rig.HR, LM.armR]]) {
      if (up) { _wp.copy(_gp).add(_k.set(sg * 0.1, 0.07, -0.05)); basis(_hf.set(-sg * 0.8, 0.35, -0.4), _hn.set(-sg * 0.5, -0.2, 0.7), _wq); _pole.set(sg, 0.0, 0.1); }
      else { _wp.copy(_gp).add(_k.set(sg * 0.045, 0.1, -0.2).applyQuaternion(_dh)); basis(_hf.set(-sg * 0.45, -0.85, 0), _hn.set(0, 0, -1), _wq); _pole.set(sg * 0.8, 0.1, -0.7); }
      _wq.multiply(H.inv).multiply(R.q['ha' + k]); ik(rig, 'ua' + k, 'fa' + k, 'ha' + k, P, _wp, _pole, _wq); curl(H, up ? 0.35 : 0.6);
    }
  } else { // 맨손: 팔을 자연스럽게 내리고 걸음에 맞춰 흔든다
    for (const [k, sg, H, P] of [['L', 1, rig.HL, LM.armL], ['R', -1, rig.HR, LM.armR]]) { mp(B['ua' + k], root, _e); const sw = -sg * Math.cos(rig.ph * 2 * PI) * 0.28 * M; _wp.copy(_e).add(_k.set(sg * 0.07, -(P.l1 + P.l2) * 0.95, 0.07 + sw)); basis(_hf.set(0, -1, 0.15 + sw), _hn.set(-sg, 0, 0), _wq).multiply(H.inv).multiply(R.q['ha' + k]); ik(rig, 'ua' + k, 'fa' + k, 'ha' + k, P, _wp, _pole.set(sg * 0.3, 0, -1), _wq); curl(H, 0.35); }
  }
}
const _rl1 = v3(), _rl2 = v3(), _rl3 = v3(), _rlq1 = qt();
export function rigHit(rig, a) { rig.hit = 1; rig.hitA = a ?? Math.random() * 6.28; }
