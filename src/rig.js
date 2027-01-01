// 절차적 전신 리그: 모캡 보행 클립(하체) + 조준 상체 + 총 견착 + 양손/양발 IK
// 모든 계산은 캐릭터 모델 공간(+Z 전방, +X 왼쪽, +Y 위)에서 하고, 본의 바인드 자세를 기준으로 회전을 만들어 어떤 뼈대에도 같은 자세가 나온다
import { ragStart, ragStep, ragWake } from './ragdoll.js';
import { newReel, reelHit, reelDuck, reelStep } from './reel.js';
import { swayStep, swayRest, swaySling } from './sway.js';
import * as THREE from 'three';
import { gait, mkGait } from './gait.js';
import { plant, newFeet, FT } from './weight.js';
import { tuck } from './tuck.js';
import { glide, swivel, untwist, limit } from './smooth.js';
import { ACT, actShot, updateAction, recoilOf, recoilHit, recoilStep, newRecoil } from './action.js';
import { measureHand, handAxes, solveGrip, gripKey, fingers as fingerPose, POLE } from './grip.js';
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), qt = () => new THREE.Quaternion(), PI = Math.PI;
const cl = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, sm = (t) => { t = cl(t, 0, 1); return t * t * (3 - 2 * t); }, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const NAMES = {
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

const CLIPS = ['Idle', 'Walk', 'Run', 'Sprint'], gaitCache = {}, soleCache = {};
export function warmGrip(ud, gun, pro) { const r = ud.rig, g = gun || ud.gun; if (r && g && g.userData.v2) solveGrip(r, g, g.userData.wid, pro ? 'c' : 'o', magAt(g, g.userData.wid)); } // 작전 불러올 때 파지를 미리 계산
export function createRig(ch, name) {
  const root = ch.root, B = {}; root.traverse((o) => { if (o.isBone) for (const k in NAMES) if (!B[k] && NAMES[k].includes(o.name)) B[k] = o; });
  for (const k in NAMES) if (!B[k] && k !== 'spine1') { console.warn('리그 본 없음', name, k); return null; }
  if (CLIPS.some((c) => !ch.acts[c]) || !ch.acts.Death) return null;
  const P0 = {}; for (const k in B) P0[k] = mp(B[k], root, v3()); // 장비 부착용 원래 관절 위치
  let armP; // 팔이 인체 비율보다 짧은 모델은 뼈 길이를 늘려 총열덮개까지 손이 닿게 한다 (키 1.8 m 기준 위팔+아래팔 약 0.5 m)
  { const L = (a, b) => mp(B[a], root, v3()).distanceTo(mp(B[b], root, v3())), k = cl((ch.name === 'operator_t2' ? 0.553 : 0.485) / (L('uaL', 'faL') + L('faL', 'haL')), 1, 1.18); for (const b of ['faL', 'haL', 'faR', 'haR']) B[b].position.multiplyScalar(k); armP = ['faL', 'haL', 'faR', 'haR'].map((b) => [B[b], B[b].position.clone()]); }
  // 바인드 자세
  const R = { q: {}, p: {} }; for (const k in B) { R.q[k] = mq(B[k], root, qt()); R.p[k] = mp(B[k], root, v3()); }
  const limb = (a, b, c, pole) => { const d0 = R.p[b].clone().sub(R.p[a]), d1 = R.p[c].clone().sub(R.p[b]); return { l1: d0.length(), l2: d1.length(), u: basis(d0, pole, qt()).invert(), f: basis(d1, pole, qt()).invert(), fd: d1.clone().normalize() }; };
  const back = v3(0, 0, -1), fwd = v3(0, 0, 1);
  const LM = { armL: limb('uaL', 'faL', 'haL', back), armR: limb('uaR', 'faR', 'haR', back), legL: limb('thL', 'caL', 'ftL', fwd), legR: limb('thR', 'caR', 'ftR', fwd) };
  // 손: 손가락 방향과 손바닥 방향을 뼈대에서 찾아 기준틀로 삼는다
  const hand = (h, left) => {
    const fb = []; h.traverse((o) => { if (o.isBone && o !== h) fb.push(o); }); const find = (re) => fb.find((o) => re.test(o.name) && !/thumb/i.test(o.name));
    const wrist = mp(h, root, v3()), idx = find(/index|point/i), pk = find(/pink|little/i) || find(/ring/i), md = find(/middle/i) || idx; if (!md) return null;
    const f = mp(md, root, v3()).sub(wrist).normalize(), side = idx && pk ? mp(idx, root, v3()).sub(mp(pk, root, v3())).normalize() : v3(0, 0, 1);
    const palm = v3().crossVectors(f, side).normalize(); if (!left) palm.negate();
    const axis = v3().crossVectors(f, palm).normalize(), fingers = [];
    // 엄지는 손바닥 쪽으로 따로 접힌다: 총열덮개를 쥐면 위로 넘어가 감싼다
    const tb = fb.filter((o) => /thumb/i.test(o.name)), td = tb.length > 1 ? mp(tb[tb.length - 1], root, v3()).sub(mp(tb[0], root, v3())).normalize() : f, thA = v3().crossVectors(td, palm).addScaledVector(v3().crossVectors(td, f), 1.1).normalize();
    for (const b of fb) { if (/_end|leaf|4$|End/i.test(b.name)) continue; const th = /thumb/i.test(b.name), a = (th ? thA : axis).clone().applyQuaternion(mq(b, root, qt()).invert()); fingers.push({ b, r: b.quaternion.clone(), a, th, ix: /index|point/i.test(b.name) }); }
    const H = { inv: basis(f, palm, qt()).invert(), fingers, len: mp(md, root, v3()).distanceTo(wrist) }; H.inv0 = mq(h, root, qt()).invert().multiply(basis(f, palm, qt())); const c0 = fingers.find((k) => !k.th && k.b.parent === h && k.b.position.lengthSq() > 0); if (c0 && measureHand(H, h, mp(c0.b, root, v3()).distanceTo(wrist) / c0.b.position.length(), root, left)) handAxes(H); else H.F = null; return H;
  };
  const HL = hand(B.haL, true), HR = hand(B.haR, false); if (!HL || !HR) return null;
  const rig = { root, B, R, P0, LM, HL, HR, ch, steps: [], w: { Idle: 1, Walk: 0, Run: 0, Sprint: 0 }, ph: Math.random(), legYaw: 0, stepYaw: 0, back: false, move: 0, aim: 1, crouch: 0, kneel: 0, kick: 0, reel: newReel(), hitA: 0, stun: 0, feet: null, rt: 0, rl: 0, dead: 0, snap: null, t: Math.random() * 10, lastYaw: 0, turn: 0, gpos: v3(), grot: qt(), init: false, off: R.p.ftL.y, rc: 0, kn1: 0, pump: 1, ev: [], ges: null, armP, rcl: newRecoil(), rdy: null };
  root.updateWorldMatrix(true, true); rig.sole = soleCache[name] ?? (soleCache[name] = (() => { let mn = 9; const v = v3(); root.traverse((o) => { if (!o.isSkinnedMesh) return; const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i += 2) { v.fromBufferAttribute(p, i).applyMatrix4(o.bindMatrix); const j = o.geometry.attributes.skinIndex.getX(i), b = o.skeleton.bones[j]; if (b && (b === B.ftL || b.parent === B.ftL)) { o.getVertexPosition(i, v); o.updateWorldMatrix(true, false); root.updateWorldMatrix(true, false); v.applyMatrix4(o.matrixWorld).applyMatrix4(_m4.copy(root.matrixWorld).invert()); mn = Math.min(mn, v.y); } } }); return mn < 1 ? cl(mn, -0.08, 0.08) : 0; })());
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
const _bn = v3(), _by = v3(), _a = v3(), _b = v3(), _c = v3(), _n = v3(), _pl = v3(), _t = v3(), _e = v3(), _q = qt(), _q2 = qt(), _q3 = qt(), _d1 = qt(), _d2 = qt(), _tw = qt(), ID = qt();
// 2관절 IK. ka/kb/kc 본, tgt=끝점, pole=팔꿈치·무릎이 향할 방향. endQ 가 있으면 끝 본의 방향과 전완 비틀림까지 맞춘다
function ik(rig, ka, kb, kc, L, tgt, pole, endQ) {
  const { B, R, root } = rig; mp(B[ka], root, _a); _n.copy(tgt).sub(_a); const max = (L.l1 + L.l2) * 0.997, d = cl(_n.length(), 0.08, max); _n.normalize();
  const x = cl((L.l1 * L.l1 - L.l2 * L.l2 + d * d) / (2 * d), -L.l1, L.l1), h = Math.sqrt(Math.max(0, L.l1 * L.l1 - x * x));
  _pl.copy(pole).addScaledVector(_n, -_n.dot(pole)).normalize(); swivel(rig, kc, _n, _pl, 0.3); _e.copy(_n).multiplyScalar(x).addScaledVector(_pl, h); // 어깨→팔꿈치
  _t.copy(_n).multiplyScalar(d).sub(_e);
  _bn.crossVectors(_n, _pl); _by.crossVectors(_bn, _e); basis(_e, _by, _q).multiply(L.u).multiply(R.q[ka]); setMQ(B[ka], root, _q);
  _by.crossVectors(_bn, _t); basis(_t, _by, _d1).multiply(L.f); // 굽힌 면의 법선을 함께 써서 깊게 굽혀도 뒤집히지 않는다
  if (endQ) { _d2.copy(endQ).multiply(_q2.copy(R.q[kc]).invert()); _tw.copy(_d1).invert().multiply(_d2); const k = _tw.x * L.fd.x + _tw.y * L.fd.y + _tw.z * L.fd.z; _tw.set(L.fd.x * k, L.fd.y * k, L.fd.z * k, _tw.w); if (_tw.lengthSq() > 1e-5) { const l = Math.hypot(k, _tw.w), a = untwist(rig, kc, wrap(2 * Math.atan2(k / l, _tw.w / l))) * 0.55; _d1.multiply(_q3.setFromAxisAngle(L.fd, a)); } }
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
const BH = [0, 0, 0]; // AK 장전손잡이 끝에서 손을 두는 자리까지
function KD(gun, wid) { // 앞 손잡이를 달면 왼손이 그것을 쥔다
  const k = GR[wid || gun.userData.wid] || GR.mk18, h = gun && gun.userData.hold, b = gun && gun.userData.hgb; if (!h && b == null) return k; const ud = gun.userData; if (ud.kd && ud.kdh === h && ud.kdb === b && ud.kd0 === k) return ud.kd; ud.kdh = h; ud.kdb = b; ud.kd0 = k; const bh = ud.bh;
  return (ud.kd = { ...k, bolt: bh ? { ...BOLT.ak, at: v3(bh[0] + BH[0], bh[1] + BH[1], bh[2] + BH[2]) } : k.bolt, L: h ? { at: v3(0, h[1], h[0]), z0: h[0], f: v3(-0.2, -0.05, 0.97), p: v3(-1, 0, 0) } : { ...k.L, at: v3(k.L.at.x, k.shell ? k.L.at.y : b - 0.004, k.L.at.z) } }); }
const _hq = qt(), _hp = v3(), _hf = v3(), _hn = v3();
function handPose(H, gp, gq, at, f, p, outP, outQ, restQ) { // 총 기준 → 모델 공간 손목 위치·방향
  _hf.copy(f).normalize().applyQuaternion(gq); _hn.copy(p).normalize().applyQuaternion(gq); outP.copy(at).applyQuaternion(gq).add(gp).addScaledVector(_hf, -H.len * 0.85).addScaledVector(_hn, -0.03);
  basis(_hf, _hn, outQ).multiply(H.inv).multiply(restQ);
}
function curl(H, amt, trig) { if (H.F) return fingerPose(H, null, 0, trig ? amt * 0.95 : amt); for (const k of H.fingers) { const a = k.th ? 0.68 * amt : k.ix && trig ? amt * 0.45 : amt; k.b.quaternion.copy(k.r).multiply(_hq.setFromAxisAngle(k.a, a)); } }
const magAt = (g, wid) => { const k = KD(g, wid); return k.shell ? null : k.mag; }; // 탄창을 쥘 자리
const NOC = [1, 1], sprC = (rig, k, h) => { const c = rig.sc || (rig.sc = { L: 1, R: 1 }), b = rig.scb || (rig.scb = [1, 1]); c[k] = c[k] ? (h < 0.055 ? 1 : 0) : h < 0.03 ? 1 : 0; b[0] = c.L; b[1] = c.R; return c[k]; }; // 전력질주 클립: 발 높이로 디딤을 안다
const _hipQ = qt(), _dh = qt(), _dc = qt(), _sp = v3(), _wp = v3(), _wq = qt(), _wpL = v3(), _wqL = qt(), _wpB = v3(), _wqB = qt(), _fl = v3(), _fr = v3(), _flq = qt(), _frq = qt(), _pole = v3(), _gp = v3(), _gq = qt(), _k = v3();
const STANCE = { L: v3(0.13, 0, 0.17), R: v3(-0.15, 0, -0.17) }, SQUARE = { L: v3(0.16, 0, 0.13), R: v3(-0.17, 0, -0.14) }; // 숙련자: 어깨너비로 정면을 보고 왼발만 조금 앞
const _gsp = v3(), _gsq = qt();
function gripAt(S, gp, gq, z, P, Q) { P.copy(S.at); P.z += z; P.applyQuaternion(gq).add(gp); Q.copy(gq).multiply(S.q); } // 계산해 둔 손목 자리 → 모델 공간
// ───────── 전술 동작 데이터 ─────────
// 왼손 목표. s: 'g'=총 기준(at=쥐는 점), 'c'=가슴, 'h'=골반, 'm'=머리 기준(캐릭터 좌표, 바인드 자세 위치). f=손가락, p=손바닥 방향
const N3 = (a) => v3(...a).normalize();
const T = (s, at, f, p) => ({ s, at: v3(...at), f: N3(f), p: N3(p) });
const SEATF = [-0.15, 0.75, 0.55], SEATP = [-0.8, 0.1, 0.55];
const TG = {
  chest: T('c', [0.07, 1.335, 0.245], [-0.72, -0.68, 0.05], [0, -0.05, -1]), chestUp: T('c', [0.12, 1.27, 0.36], [-0.75, 0.25, 0.6], [-0.5, 0.2, -0.75]),
  belt: T('h', [0.13, 1.05, 0.2], [-0.35, -0.92, 0.05], [-0.4, 0, -0.9]), dump: T('h', [0.2, 1.02, -0.1], [0, -0.97, -0.2], [-1, 0, 0.1]), belt0: T('h', [0.02, 1.045, 0.215], [-0.75, -0.6, 0], [0, 0.1, -1]),
  bpouch: T('c', [0.185, 1.27, 0.06], [-0.3, -0.92, 0.1], [-1, 0, -0.1]), pin: T('c', [-0.02, 1.3, 0.34], [-0.7, 0.45, 0.35], [-0.2, 0.1, -1]), cock: T('m', [0.3, 1.66, -0.2], [0.1, 0.75, -0.6], [-0.2, 0.55, 0.8]), rel: T('m', [0.17, 1.72, 0.42], [-0.05, 0.55, 0.84], [0, -0.8, 0.6]), foll: T('c', [-0.02, 1.2, 0.46], [-0.3, -0.55, 0.78], [-0.3, -0.75, -0.55]),
  armR: T('c', [-0.2, 1.24, 0.17], [-0.85, 0.1, -0.3], [-0.2, 0, -1]), armR2: T('c', [-0.13, 1.17, 0.25], [-0.9, -0.25, 0.1], [-0.1, 0.5, -0.85]),
  fist: T('m', [0.27, 1.72, 0.12], [0, 1, 0.05], [0, 0, 1]), rally: T('m', [0.22, 1.86, 0.08], [0.1, 0.98, 0.1], [0, -0.1, 1]), point: T('c', [0.12, 1.46, 0.62], [-0.05, 0.02, 1], [-1, 0, 0]), push: T('c', [0.08, 1.3, 0.5], [0, 0.8, 0.6], [0, -0.5, 0.86]), pill: T('m', [0.03, 1.6, 0.17], [-0.5, 0.75, -0.3], [0, 0.1, -1]), grab: T('c', [0.02, 1.02, 0.5], [-0.2, -0.45, 0.87], [-0.7, -0.7, 0]),
};
const GES = { fist: { d: 1.1, c: 1.5 }, rally: { d: 1.2, c: 0.1, wave: 1 }, point: { d: 0.95, c: 0.12 }, push: { d: 0.6, c: 0.1, push: 1 }, tap: { d: 0.62, c: 0.35 }, grab: { d: 0.9, c: 0.8 }, pill: { d: 1.0, c: 0.9 } };
// 키프레임: [시점, 목표, 손 쥠, 경로 휨(앞·아래로)]. 'L'=총열덮개
const KEYS = {
  rempty: [[0, 'L', 1], [0.06, 'L', 0.5], [0.27, 'chest', 0.35, 0.05], [0.34, 'chest', 0.95], [0.42, 'chestUp', 0.95], [0.52, 'below', 0.95, 0.02], [0.6, 'mag', 0.95], [0.66, 'tapA', 0.3], [0.7, 'mag', 0.25], [0.8, 'bolt', 0.4, 0.03], [0.86, 'boltB', 0.4], [1, 'L', 1, 0.03]],
  rrack: [[0, 'L', 1], [0.06, 'L', 0.5], [0.25, 'chest', 0.35, 0.05], [0.31, 'chest', 0.95], [0.39, 'chestUp', 0.95], [0.49, 'below', 0.95, 0.02], [0.57, 'mag', 0.95], [0.62, 'tapA', 0.3], [0.66, 'mag', 0.25], [0.76, 'bolt', 0.5, 0.03], [0.79, 'bolt', 1.05], [0.87, 'boltB', 1.05], [0.885, 'boltB', 0.35], [1, 'L', 1, 0.03]],
  ready: [[0, 'L', 1], [0.06, 'L', 0.5], [0.3, 'ch', 0.5, 0.03], [0.36, 'ch', 1.05], [0.54, 'chB', 1.05], [0.57, 'chB', 0.35], [0.9, 'L', 1, 0.03], [1, 'L', 1]],
  rkeep: [[0, 'L', 1], [0.13, 'mag', 0.95, 0.04], [0.21, 'below', 0.95], [0.38, 'dump', 0.95, 0.06], [0.42, 'dump', 0.2], [0.57, 'chest', 0.35, 0.06], [0.62, 'chest', 0.95], [0.69, 'chestUp', 0.95], [0.77, 'below', 0.95, 0.02], [0.83, 'mag', 0.95], [0.87, 'tug', 0.95], [0.9, 'mag', 0.9], [1, 'L', 1, 0.03]],
  pempty: [[0, 'L', 1], [0.05, 'L', 0.5], [0.27, 'belt', 0.35, 0.05], [0.34, 'belt', 0.95], [0.44, 'chestUp', 0.95], [0.54, 'below', 0.95, 0.06], [0.63, 'mag', 0.8], [0.67, 'mag', 0.3], [0.76, 'bolt', 0.5, 0.05], [0.79, 'bolt', 1.05], [0.87, 'boltB', 1.05], [0.885, 'boltB', 0.3], [1, 'L', 1, 0.02]],
  pkeep: [[0, 'L', 1], [0.12, 'mag', 0.9], [0.2, 'below', 0.95], [0.38, 'dump', 0.95, 0.05], [0.42, 'dump', 0.2], [0.55, 'belt', 0.35, 0.05], [0.61, 'belt', 0.95], [0.69, 'chestUp', 0.95], [0.78, 'below', 0.95, 0.06], [0.86, 'mag', 0.8], [1, 'L', 1]],
  shell: [[0, 'belt0', 0.4], [0.14, 'belt0', 1.0], [0.55, 'belowS', 1.0, 0.05], [0.78, 'mag', 0.9], [0.86, 'mag', 0.6], [1, 'belt0', 0.4, 0.04]],
  heal: [[0, 'L', 1], [0.12, 'dump', 0.4, 0.05], [0.2, 'dump', 1], [0.34, 'chestUp', 1, 0.04], [0.42, 'armR', 0.8], [0.5, 'armR2', 0.8, 0.05], [0.58, 'armR', 0.8, -0.05], [0.66, 'armR2', 0.8, 0.05], [0.74, 'armR', 0.8, -0.05], [0.86, 'armR', 1.1], [1, 'L', 1, 0.04]],
  throw: [[0, 'L', 1], [0.16, 'bpouch', 0.4, 0.04], [0.22, 'bpouch', 1.1], [0.36, 'pin', 1.1, 0.05], [0.41, 'pin', 1.1], [0.5, 'cock', 1.1, -0.05], [0.65, 'rel', 0.9], [0.78, 'foll', 0.2], [1, 'L', 1, 0.03]],
};
// 소리·물리 효과 시점
const EV = {
  empty: [[0.07, 'magdrop'], [0.32, 'grab'], [0.6, 'magin'], [0.7, 'tap'], [0.86, 'bfwd']], rack: [[0.07, 'magdrop'], [0.3, 'grab'], [0.57, 'magin'], [0.66, 'tap'], [0.81, 'bback'], [0.885, 'bfwd']], rackO: [[0.07, 'magdrop'], [0.32, 'grab'], [0.62, 'magin'], [0.885, 'bfwd']], keep: [[0.17, 'magout'], [0.4, 'stash'], [0.6, 'grab'], [0.83, 'magin']],
  shell: [[0.06, 'grab']], shellO: [[0.06, 'grab'], [0.95, 'bfwd']], draw: [[0.08, 'grab'], [0.36, 'draw']], stow: [[0.42, 'stow'], [0.7, 'grab']],
};
const _tp = v3(), _tq = qt(), _up = v3(), _uq = qt(), _slp = v3(), _slq = qt(), _hop = v3(), _hoq = qt(), _cpp = v3(), _cpq = qt(), _chp = v3(), _hpp = v3(), _hdp = v3(), _tk = v3(), _sf = v3(...SEATF).normalize(), _spm = v3(...SEATP).normalize();
function slingPose(rig, M, g2, P, Q) { // 총구를 왼쪽 아래로 늘어뜨린 소총 (가슴 뼈 기준, 걸음에 맞춰 흔들림)
  P.set(-0.035, 1.17, 0.275).sub(rig.R.p.chest).applyQuaternion(_dc).add(_chp); _x.set(0.36, -0.93, 0.02 + 0.05 * g2 * M).normalize(); _y.set(0.93, 0.36, 0).addScaledVector(_x, -(0.93 * _x.x + 0.36 * _x.y)).normalize(); _z.crossVectors(_y, _x); Q.setFromRotationMatrix(_m4.makeBasis(_z, _y, _x)).premultiply(_dc); swaySling(rig, P, Q, _chp); }
function target(rig, n, kd, P, Q) {
  const R = rig.R; let g = null;
  if (n === 'mag' || n === 'below' || n === 'tapA' || n === 'tug' || n === 'belowS') { _tk.copy(kd.mag); if (n === 'below') { _tk.y -= 0.17; _tk.z += 0.025; } else if (n === 'belowS') { _tk.y -= 0.09; } else if (n === 'tapA') _tk.y -= 0.06; else if (n === 'tug') _tk.y -= 0.012; const M = rig.sg && rig.sg.M; if (M && n !== 'tapA') { _tk.sub(kd.mag); _tk.y -= M.up; P.copy(M.at).add(_tk).applyQuaternion(_gq).add(_gp); Q.copy(_gq).multiply(M.q); return; } return handPose(rig.HL, _gp, _gq, _tk, _sf, _spm, P, Q, R.q.haL); }
  if (n === 'bolt' || n === 'boltB' || n === 'ch' || n === 'chB') { const c = n[0] === 'c', b = (c && kd.ch) || kd.bolt || BOLT.ar; _tk.copy(b.at); if (n === 'boltB' || n === 'chB' || (!c && rig.lkd)) _tk.add(b.d); if (n === 'boltB' && rig.lkd) _tk.z -= 0.006; return handPose(rig.HL, _gp, _gq, _tk, b.f, b.p, P, Q, R.q.haL); }
  g = TG[n]; const d = g.s === 'h' ? _dh : _dc, c = g.s === 'h' ? 'hips' : 'chest', cp = g.s === 'h' ? _hpp : _chp; _hf.copy(g.f).applyQuaternion(d); _hn.copy(g.p).applyQuaternion(d);
  P.copy(g.at).sub(R.p[c]).applyQuaternion(d).add(cp).addScaledVector(_hf, -rig.HL.len * 0.85).addScaledVector(_hn, -0.03); basis(_hf, _hn, Q).multiply(rig.HL.inv).multiply(R.q.haL);
}
const HOLDM = { mag: 1, below: 1, tug: 1, chest: 1, chestUp: 1, dump: 1, belt: 1 }, _st = qt(); const slq = (a, b, t) => b.copy(_st.copy(a).slerp(b, t)); // 결과를 b에 덮어쓴다(원본 slerpQuaternions 는 a·결과가 같은 변수면 틀린다)
function keyed(rig, K, u, kd, P, Q) { // P·Q에는 기본 왼손 자세('L')가 들어 있고 결과로 덮어쓴다
  let i = 0; while (i < K.length - 2 && u >= K[i + 1][0]) i++; const a = K[i], b = K[i + 1], e = sm((u - a[0]) / (b[0] - a[0]));
  if (a[1] === 'L') { _up.copy(P); _uq.copy(Q); } else target(rig, a[1], kd, _up, _uq); if (b[1] !== 'L') target(rig, b[1], kd, P, Q);
  P.lerpVectors(_up, P, e); slq(_uq, Q, e); if (b[3]) { const h = Math.sin(e * PI) * b[3]; P.y -= h; P.z += h * 0.8; P.x += Math.abs(h) * 0.7; } rig.gw = lerp(a[1] === 'L' ? Math.min(1, a[2]) : 0, b[1] === 'L' ? Math.min(1, b[2]) : 0, e); const mk = (k) => (HOLDM[k[1]] ? cl((k[2] - 0.3) / 0.6, 0, 1) : 0); rig.gm = lerp(mk(a), mk(b), e); return lerp(a[2], b[2], e);
}
const _g4 = new THREE.Matrix4(), _d4 = new THREE.Matrix4(), _i4 = new THREE.Matrix4(), _one = v3(1, 1, 1), _hp4 = new THREE.Matrix4();
const RACK = [0.79, 0.87, 0.885], RDY = [0.36, 0.54, 0.57]; // 장전손잡이: 잡음 → 끝까지 당김 → 놓음
const pull = (u, K) => (u < K[0] || u >= K[2] ? 0 : u < K[1] ? sm((u - K[0]) / (K[1] - K[0])) : 1);
function magHome(ud) { for (const m of ud.mags) { m.o.matrix.copy(m.m0); m.o.visible = true; } if (ud.magx) ud.magx.visible = true; ud.mags.moved = false; }
function magHand(rig, ud, seq, rl, kd) { // 탄창: 총에 꽂힘 → 손에 들림 → 사라짐(낙하·주머니) → 새 탄창 손에 들림 → 꽂힘
  let st = 'in'; if (seq === 'empty') st = rl < 0.07 ? 'in' : rl < 0.32 ? 'none' : rl < 0.6 ? 'hand' : 'in'; else if (seq === 'keep') st = rl < 0.14 ? 'in' : rl < 0.4 ? 'hand' : rl < 0.6 ? 'none' : rl < 0.83 ? 'hand' : 'in'; else return;
  if (ud.magx) ud.magx.visible = st === 'in'; ud.mags.moved = true; ud.magOut = st !== 'in';
  if (st === 'hand') { if (rig.sg && rig.sg.M) { const M = rig.sg.M; gripAt(M, _gp, _gq, 0, _tp, _tq); if (M.up) _tp.add(_k.set(0, -M.up * (1 - (seq === 'empty' ? sm((0.6 - rl) / 0.07) : rl < 0.5 ? sm((rl - 0.14) / 0.07) : sm((0.83 - rl) / 0.06))), 0).applyQuaternion(_gq)); } else handPose(rig.HL, _gp, _gq, kd.mag, _sf, _spm, _tp, _tq, rig.R.q.haL); _d4.compose(_tp, _tq, _one).invert().premultiply(_hp4.compose(_wpL, _wqL, _one)); }
  for (const m of ud.mags) { m.o.visible = st !== 'none'; if (st !== 'hand') { m.o.matrix.copy(m.m0); continue; } _g4.compose(_gp, _gq, _one).multiply(m.pm); _i4.copy(_g4).invert(); m.o.matrix.copy(_i4).multiply(_d4).multiply(_g4).multiply(m.m0); }
}
// 손에 든 소품: 산탄, 섬광탄
let bangG = null; export function bangModel() { // 섬광탄: 육각 캡 + 구멍 뚫린 몸통 + 신관 + 안전 레버
  if (!bangG) { const steel = new THREE.MeshStandardMaterial({ color: 0x4a4f50, roughness: 0.5, metalness: 0.6 }), dark = new THREE.MeshStandardMaterial({ color: 0x0b0c0c, roughness: 0.9 }), brass = new THREE.MeshStandardMaterial({ color: 0x9c9a90, roughness: 0.4, metalness: 0.8 }); bangG = new THREE.Group(); const A = (g, m, x, y, z, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); bangG.add(o); };
    A(new THREE.CylinderGeometry(0.02, 0.02, 0.1, 18), steel, 0, 0, 0); for (const y of [-0.05, 0.05]) A(new THREE.CylinderGeometry(0.025, 0.025, 0.014, 6), dark, 0, y, 0); for (let r = 0; r < 3; r++) for (let i = 0; i < 6; i++) { const a = i / 6 * 2 * PI + r * 0.5; A(new THREE.CylinderGeometry(0.0055, 0.0055, 0.003, 8), dark, Math.sin(a) * 0.02, -0.026 + r * 0.026, Math.cos(a) * 0.02, PI / 2, a, 0); bangG.children[bangG.children.length - 1].rotation.set(PI / 2, 0, -a); }
    A(new THREE.CylinderGeometry(0.009, 0.011, 0.026, 10), brass, 0, 0.068, 0); A(new THREE.BoxGeometry(0.011, 0.085, 0.003), brass, 0, 0.04, 0.029, 0.08); }
  const g = bangG.clone(); return g; }
const shellGeo = [new THREE.CylinderGeometry(0.0105, 0.0105, 0.05, 12), new THREE.CylinderGeometry(0.0112, 0.0112, 0.014, 12)], shellMat = [new THREE.MeshStandardMaterial({ color: 0x9c1410, roughness: 0.55 }), new THREE.MeshStandardMaterial({ color: 0xb08a3a, roughness: 0.35, metalness: 0.8 })];
export function shellModel() { const o = new THREE.Group(), a = new THREE.Mesh(shellGeo[0], shellMat[0]), b = new THREE.Mesh(shellGeo[1], shellMat[1]); a.position.y = 0.006; b.position.y = -0.024; o.add(a, b); return o; }
function hold(rig, gun, n, P, Q) {
  if (n && !rig.props) rig.props = {}; if (rig.props) for (const k in rig.props) rig.props[k].visible = k === n; if (!n) return;
  let o = rig.props[n]; if (!o) { if (n === 'bang') o = bangModel(); else if (n === 'wrap') o = wrapModel(); else o = shellModel(); gun.parent.add(o); rig.props[n] = o; }
  // 손바닥 안쪽 위치: 손가락 축은 손목→중지, 물건은 손바닥을 가로질러 잡는다
  _q.copy(Q).multiply(_q2.copy(rig.R.q.haL).invert()).multiply(_q3.copy(rig.HL.inv).invert()); o.position.set(rig.HL.len * 0.8, 0.04, 0).applyQuaternion(_q).add(P); o.quaternion.copy(_q).multiply(n === 'shell' ? _sh1 : _sh2);
}
let wrapG = null; function wrapModel() { if (!wrapG) { const c = new THREE.MeshStandardMaterial({ color: 0xcfc7b0, roughness: 0.95 }), d = new THREE.MeshStandardMaterial({ color: 0x5c5a4e, roughness: 0.9 }); wrapG = new THREE.Group(); const a = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.07, 20), c), b = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.072, 12), d); wrapG.add(a, b); } return wrapG.clone(); } // 압박 붕대
let knG = null; function knife(rig, gun, on, P, Q) { // 결박 절단용 칼
  if (!on) { if (rig.kn0) rig.kn0.visible = false; return; }
  if (!rig.kn0) { if (!knG) { knG = new THREE.Group(); const s = new THREE.Shape([[0, -0.012], [0.085, -0.012], [0.108, 0.004], [0.08, 0.012], [0, 0.012]].map(([x, y]) => new THREE.Vector2(x, y))), b = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.003, bevelSize: 0.0015, bevelThickness: 0.001, bevelSegments: 1 }), new THREE.MeshStandardMaterial({ color: 0x9da1a3, metalness: 0.9, roughness: 0.28 })), h = new THREE.Mesh(new THREE.CapsuleGeometry(0.0125, 0.09, 4, 10).rotateZ(PI / 2), new THREE.MeshStandardMaterial({ color: 0x191a1b, roughness: 0.85 })); h.position.x = -0.055; knG.add(b, h); } rig.kn0 = knG.clone(); gun.parent.add(rig.kn0); }
  rig.kn0.visible = true; _q.copy(Q).multiply(_q2.copy(rig.R.q.haR).invert()).multiply(_q3.copy(rig.HR.inv).invert()); rig.kn0.position.set(rig.HR.len * 0.8, 0.035, 0).applyQuaternion(_q).add(P); rig.kn0.quaternion.copy(_q).multiply(_sh2); }
// 팔 자세가 바뀔 때(총 → 항복 → 결박 → 자유) 끊기지 않게 직전 손 위치에서 이어 간다
function armSave(rig, pl, ql, pr, qr) { const a = rig.aw || (rig.aw = { L: { p: v3(), q: qt() }, R: { p: v3(), q: qt() } }); a.L.p.copy(pl); a.L.q.copy(ql); a.R.p.copy(pr); a.R.q.copy(qr); }
function armEase(rig, k, P, Q, dt, sp = 9) { const a = rig.aw || (rig.aw = {}), s = a[k]; if (!s) { a[k] = { p: P.clone(), q: Q.clone() }; return; } const e = 1 - Math.exp(-sp * dt); s.p.lerp(P, e); s.q.slerp(Q, e); P.copy(s.p); Q.copy(s.q); }
const _sh1 = qt().setFromEuler(new THREE.Euler(0, 0, -PI / 2)), _sh2 = qt().setFromEuler(new THREE.Euler(-PI / 2, 0, 0.2));
const B1 = (at, f, p, d) => ({ at: v3(...at), f: N3(f), p: N3(p), d: v3(...d) });
const BOLT = { ar: B1([0.03, 0.075, 0.09], [-0.1, 0.3, 0.95], [-1, 0, 0], [-0.012, 0, 0]), ak: B1([-0.045, 0.1, 0.16], [-0.92, 0.3, 0.2], [0.1, -0.15, -1], [0, 0, -0.085]), top: B1([0.0, 0.115, 0.0], [-0.9, 0, 0.45], [0, -1, 0], [0, 0, -0.06]), slide: B1([0.0, 0.085, 0.0], [-0.85, -0.1, 0.5], [0, -1, 0.05], [0, 0, -0.041]),
  mp7: B1([0, 0.104, -0.143], [-0.95, 0, 0.3], [0, -0.9, 0.35], [0, 0, -0.055]), uzi: B1([0, 0.135, 0.113], [-0.9, 0, 0.45], [0, -1, 0], [0, 0, -0.07]), chAR: B1([0.012, 0.145, -0.036], [-0.95, 0, 0.25], [0, -0.75, 0.65], [0, 0, -0.065]), chHK: B1([0.012, 0.133, -0.03], [-0.95, 0, 0.25], [0, -0.75, 0.65], [0, 0, -0.065]), chMPX: B1([0.012, 0.09, -0.037], [-0.95, 0, 0.25], [0, -0.75, 0.65], [0, 0, -0.055]), m1014: B1([-0.028, 0.084, 0.185], [-0.92, 0.2, 0.3], [0.1, -0.15, -1], [0, 0, -0.07]) };
GR.marsl = { R: RH, L: cup(0.08, 0.34, 0.24), mag: v3(0, -0.05, 0.16) }; GR.mpx = { R: RH, L: cup(0.03, 0.24, 0.2), mag: v3(0, -0.08, 0.13) }; GR.m1014 = { R: RH, L: cup(0.05, 0.36, 0.28), mag: v3(0, 0.045, 0.12), shell: 1, semi: 1 };
GR.ak.bolt = BOLT.ak; GR.mp7.bolt = BOLT.mp7; GR.uzi.bolt = BOLT.uzi; GR.mk18.ch = GR.marsl.ch = BOLT.chAR; GR.hk416.ch = BOLT.chHK; GR.mpx.ch = BOLT.chMPX; GR.m1014.ch = BOLT.m1014; GR.g19.bolt = BOLT.slide; GR.ak74m = GR.ak105 = GR.ak12 = GR.aksu = GR.ak;
export const bonePos = (rig, n, out) => mp(rig.B[n], rig.root, out); // 모델 공간 뼈 위치
TG.tap = TG.point; // 앞사람 어깨를 잡는 준비 신호
export function gesture(rig, n) { if (rig && GES[n]) rig.ges = { n, t: 0 }; }

/* o: { vx, vz 월드속도, yaw 월드방향, aim 0~1, crouch, kneel, hands:'gun'|'up'|'tied'|'free', reload 0~1|null, stun, dead, gun, wid, lobby } */
// 관절 보조뼈: 무릎·팔꿈치 장비는 굽힘의 절반만 따라가고, 피부가 접히며 줄어드는 만큼 안으로 당긴다
const _hd = new THREE.Quaternion(), _hi = new THREE.Quaternion();
export function addHelpers(rig) {
  rig.help = {}; rig.hb = [];
  for (const [h, c, p] of [['knL', 'caL', 'thL'], ['knR', 'caR', 'thR'], ['elL', 'faL', 'uaL'], ['elR', 'faR', 'uaR']]) { const g = new THREE.Group(); rig.B[c].add(g); rig.help[h] = g; rig.hb.push([g, rig.B[c], rig.B[p], rig.R.q[p].clone().invert().multiply(rig.R.q[c]).invert()]); }
  for (const [h, b] of [['swB', 'chest'], ['swF', 'spine'], ['swH', 'hips']]) { const g = new THREE.Group(); rig.B[b].add(g); rig.help[h] = g; } // 등짐·앞주머니·허리 주머니 (sway.js 가 흔든다)
}
const _hw1 = new THREE.Quaternion();
// 안 보이다가 다시 보이는 첫 프레임: 숨기 전 자세에서 이어 오지 않게 이어 붙이던 기억을 모두 지운다
function fresh(rig, o) {
  rig.feet = null; rig.fn += 2; rig.hy0 = null; rig.hyl = rig.hd = rig.st = rig.turn = 0; rig.lastYaw = o.yaw; rig.sp = {}; rig.fx = rig.tk = null; swayRest(rig);
  const s = Math.sin(o.yaw), c = Math.cos(o.yaw); rig.pvx = o.vx * c - o.vz * s; rig.pvz = o.vx * s + o.vz * c; rig.mvd = o.vx * o.vx + o.vz * o.vz > 0.1225;
}
export function updateRig(rig, dt, o) {
  if (rig.hid) { if (rig.hid > 0.1) fresh(rig, o); else dt += rig.hid; rig.hid = 0; } // 잠깐(0.1초 안) 가려졌다 보이면 그동안 흐른 시간만큼 이어 가고, 오래 숨었으면 새로 시작한다
  poseRig(rig, dt, o); if (!rig.dead) limit(rig); if (rig.dead && rig.rag && rig.rag.done) swayRest(rig); else swayStep(rig, Math.min(dt, 0.05), o.x, o.z, o.yaw); if (!rig.hb) return;
  for (const [g, c, p, bi] of rig.hb) { _hd.copy(bi).multiply(c.parent === p ? c.quaternion : (_hw1.copy(c.quaternion))); if (_hd.w < 0) _hd.set(-_hd.x, -_hd.y, -_hd.z, -_hd.w); const w = _hd.w; g.quaternion.copy(_hi.identity().slerp(_hd.invert(), 0.5)); const s = Math.max(0.72, Math.sqrt((1 + w) / 2) * Math.sqrt((1 + w) / 2)); g.scale.setScalar(s); }
}
// 몸통 비틀기: 던질 때 왼쪽으로 감았다 풀고, 주머니에 넣을 때 살짝 돌린다
function twist(rig, o, dt) { let t = 0; if (o.th != null) t = o.th < 1 ? 0.55 * sm((o.th - 0.6) / 0.4) : o.th < 1.35 ? lerp(0.55, -0.35, sm((o.th - 1) / 0.35)) : -0.35 * (1 - sm((o.th - 1.4) / 0.6)); else if (o.reload != null && !o.rlE) t = 0.16 * Math.sin(cl((o.reload - 0.2) / 0.3, 0, 1) * PI); rig.tw = damp(rig.tw || 0, t, 22, dt); return rig.tw; }
export function rigKick(rig, w, gun) { // 한 발: 총 무게·탄·총구 장치·부착물로 계산한 충격을 어깨와 두 손이 받는다
  const c = recoilOf(w); rig.trT = 0; recoilHit(rig.rcl, c); rig.rc = Math.min(1, rig.rc + c.J * 0.029); rig.rdy = null; if (w.pellets && !w.semi) { rig.pump = 0; rig.pumpE = true; } if (gun) actShot(gun.userData); rig.aim = Math.max(rig.aim, 0.92); }
export function rigReady(rig) { if (rig && !rig.rdy) rig.rdy = { t: 0 }; } // 작전 시작 전 약실 확인: 장전손잡이(펌프)를 당겼다 놓는다
// 감쇠 스프링: 충격(imp)을 받아 살짝 지나쳤다 돌아온다 → 몸무게·총 무게감
// 놓친 총이 닿을 자리: 벽 속이 아니고, 가구 위라면 통째로 얹히는 곳. 여러 자리를 보고 첫 번째로 맞는 곳을 고른다
export function gunLand(o) {
  const s0 = Math.random() < 0.5 ? 1 : -1, r = Math.random(), sy = Math.sin(o.yaw), cy = Math.cos(o.yaw), g = [o.gun.position.clone(), o.gun.quaternion.clone(), s0, r, new THREE.Vector3(-0.4 - 0.3 * r, 0, 0.3 * s0 + 0.15), 0.045], L = o.boxes ? o.boxes(o.x, o.z, 1.6) : [];
  for (let n = 0; n < 14; n++) {
    const s = n & 1 ? -s0 : s0, a = n < 2 ? 0 : n * 1.9, x = n < 2 ? -0.4 - 0.3 * r : Math.cos(a) * (0.3 + 0.03 * n), z = n < 2 ? 0.3 * s + 0.15 : Math.sin(a) * (0.3 + 0.03 * n), w = 0.9 * s + r; let h = -1, ok = true;
    for (let k = -2; k <= 2 && ok; k++) { const lx = x + Math.sin(w) * 0.2 * k, lz = z + Math.cos(w) * 0.2 * k, wx = o.x + lx * cy + lz * sy, wz = o.z - lx * sy + lz * cy; if ((o.solid && o.solid(wx, wz)) || (o.car && o.car(wx, wz, 0.05))) { ok = false; break; } let t = 0; for (const b of L) if (wx > b[0] - 0.05 && wx < b[1] + 0.05 && wz > b[4] - 0.05 && wz < b[5] + 0.05 && b[2] < 1.2) t = Math.max(t, b[3]); if (h < 0) h = t; else if (Math.abs(h - t) > 0.03) ok = false; }
    if (ok && h < 1.15) { g[2] = s; g[4].set(x, 0, z); g[5] = h + 0.045; g[6] = w; break; }
  }
  return g;
}
const spr = (r, n, imp, k, c, dt, lim) => { const s = r.sp[n] || (r.sp[n] = [0, 0]); s[1] += imp; const h = dt / 2; for (let i = 0; i < 2; i++) { s[1] += (-k * s[0] - c * s[1]) * h; s[0] += s[1] * h; } if (Math.abs(s[0]) > lim) { s[0] = Math.sign(s[0]) * lim; s[1] *= 0.3; } return s[0]; };
const _gd = new THREE.Vector3(), _gf = new THREE.Vector3(), _gy = qt(), _gc = qt();
function poseRig(rig, dt, o) {
  const { B, R, LM, ch, root } = rig, A = ch.acts; dt = Math.min(dt, 0.05); const pro = o.pro ?? ch.name !== 'enemy_thug', ST = pro ? SQUARE : STANCE, yR = pro ? -0.32 : -0.5, yL = pro ? 0.06 : 0.12; rig.t += dt; rig.steps.length = 0; if (o.vx * o.vx + o.vz * o.vz > 150) o.vx = o.vz = 0; rig.fn = (rig.fn || 0) + 1; rig.dts = Math.max(0.2, dt * 60);
  // ── 사망: 현재 자세에서 모캡 쓰러짐으로 이어 붙인다 ──
  if (o.dead) {
    if (!rig.dead) { rig.dead = 1; rig.dt = 0; rig.gd = o.gun ? gunLand(o) : null; root.position.y = 0; curl(rig.HL, 0.4); curl(rig.HR, 0.4); if (rig.props) for (const q in rig.props) rig.props[q].visible = false; if (o.gun && o.gun.userData.mags && o.gun.userData.mags.moved) magHome(o.gun.userData); ragStart(rig, RH_, o); }
    rig.dt += dt; if (rig.rag.done && rig.dt > 1 && !ragWake(rig, dt, o)) return; ragStep(rig, RH_, dt, o);
    if (o.sling) { mp(B.chest, root, _chp); mq(B.chest, root, _dc).multiply(_q.copy(R.q.chest).invert()); slingPose(rig, 0, 0, o.sling.position, o.sling.quaternion); o.sling.position.y = Math.max(0.05, o.sling.position.y); }
    if (o.gun && rig.gd) { const gy = rig.gd[5], T = Math.sqrt(Math.max(0.05, rig.gd[0].y - gy) / 4.9), f = cl(rig.dt / T, 0, 1), h = cl((rig.dt - T) / 0.2, 0, 1); _k.set(rig.gd[4].x, gy, rig.gd[4].z); o.gun.position.lerpVectors(rig.gd[0], _k, f); o.gun.position.y = lerp(rig.gd[0].y, gy, f * f) + 0.16 * h * (1 - h); o.gun.quaternion.slerpQuaternions(rig.gd[1], eq(0, 0.9 * rig.gd[2] + rig.gd[3], PI / 2 * rig.gd[2], _q), sm(f)); }
    return;
  }
  if (rig.dead) { rig.dead = 0; rig.kneel = 1; rig.aw = null; root.position.y = 0; rig.rag = null; rig.feet = null; } // 소생
  // ── 이동: 속도 → 보행 혼합, 방향 → 골반 회전(뒤로 갈 땐 클립을 거꾸로) ──
  const sy = Math.sin(o.yaw), cy = Math.cos(o.yaw), lx = o.vx * cy - o.vz * sy, lz = o.vx * sy + o.vz * cy, spd = Math.hypot(lx, lz), rel = spd > 0.15 ? Math.atan2(lx, lz) : 0;
  const mv = spd > 0.35 ? 1 : 0; rig.move = damp(rig.move, mv, mv ? 11 : 9, dt); const M = sm(rig.move);
  if (mv) { const ar = Math.abs(rel); rig.back = rig.back ? ar > 1.35 : ar > 1.85; const ty = rig.back ? wrap(rel - PI) : rel; rig.legYaw = damp(rig.legYaw, cl(ty * 0.36, -0.42, 0.42), 9, dt); rig.stepYaw += wrap(ty - rig.stepYaw) * (1 - Math.exp(-14 * dt)); } else rig.legYaw = damp(rig.legYaw, 0, 8, dt);
  const s = Math.max(spd, 0.5), wr = sm((s - 2.0) / 2.2) * (1 - 0.45 * rig.aim), ws = sm((s - 3.7) / 0.8) * (rig.back ? 0 : 1), W = rig.w; W.Walk = (1 - wr); W.Run = wr * (1 - ws); W.Sprint = wr * ws;
  const G = rig.gait, stride = W.Walk * G.Walk.dist + W.Run * G.Run.dist + W.Sprint * G.Sprint.dist;
  const cad = Math.min(1.62, 0.62 + 0.25 * s), kS = cl(s / (cad * stride), 0.4, 1.6); // 자연스러운 발 구름 수를 정하고 보폭을 속도에 맞춘다 → 발 미끄러짐 없음
  // 실측 보행: 골반 기준 이동 방향으로 전·후·좌·우 모션캡처를 섞는다 (전력 질주만 기존 달리기 클립)
  if (!rig.gt) { rig.gt = mkGait(); rig.sp = {}; rig.gx = 0; rig.gz = 1; rig.tac = 1; rig.leg = LM.legL.l1 + LM.legL.l2; rig.pvx = lx; rig.pvz = lz; }
  rig.tac = damp(rig.tac, o.hands === 'gun' && (o.aim > 0.3 || o.crouch > 0.1) ? 1 : 0, 4, dt); const SP = ws * (lz > 0 ? 1 : 0) * (1 - rig.aim * 0.8);
  if (mv) { const a = rel - rig.legYaw, e = 1 - Math.exp(-13 * dt); rig.gx += (Math.sin(a) - rig.gx) * e; rig.gz += (Math.cos(a) - rig.gz) * e; }
  const gl = Math.hypot(rig.gx, rig.gz) || 1, GT = gait(rig.gt, rig.gx / gl, rig.gz / gl, s, rig.tac, rig.leg, rig.ph);
  if (mv && !rig.mvd && rig.move < 0.2 && rig.feet && rig.feet.L.init) { const f = rig.feet, b = ((f.L.p.x - f.R.p.x) * o.vx + (f.L.p.z - f.R.p.z) * o.vz) / (spd || 1); rig.ph = b < (rig.sf === 'L' ? -0.06 : 0.06) ? 0.6 : 0.1; } rig.mvd = mv; // 출발: 뒤에 있는 발부터 내딛는다
  if (mv) rig.ph = (rig.ph + lerp(GT.dph * (spd / s), spd / (stride * kS), SP) * dt) % 1;
  const ia = A.Idle.getClip().duration; A.Idle.time = rig.t % ia; A.Idle.setEffectiveWeight(1 - M);
  for (const c of ['Walk', 'Run', 'Sprint']) { A[c].setEffectiveWeight(Math.max(0, W[c] * M)); A[c].time = (((rig.ph + G[c].off) % 1) + 1) % 1 * G[c].d; }
  if (rig.raw) for (const s of rig.raw) { s[0].quaternion.copy(s[1]); s[0].position.copy(s[2]); } // 믹서는 값이 그대로인 본을 다시 쓰지 않는다 → 원본값 복원
  if (rig.raw && M > 0.999 && SP === 0) { /* 걷는 동안에는 골반·다리·상체를 아래에서 모두 새로 쓴다 → 쓰이지 않을 클립 계산을 건너뛴다 */ } else ch.mixer.update(0); if (!rig.raw) rig.raw = Object.values(B).map((b) => [b, b.quaternion.clone(), b.position.clone()]); else for (const s of rig.raw) { s[1].copy(s[0].quaternion); s[2].copy(s[0].position); } for (const a of rig.armP) a[0].position.copy(a[1]); // 모션 클립이 되돌린 팔 길이를 다시 맞춘다
  // ── 골반 ──
  rig.crouch = damp(rig.crouch, o.crouch || 0, 6, dt); rig.kneel = damp(rig.kneel, o.kneel || 0, 5, dt); const KN = sm(rig.kneel);
  const ank = R.p.ftL.y; mq(B.hips, root, _hipQ); eq(0, rig.legYaw, 0, _q); _hipQ.premultiply(_q); if (SP < 1) { _q2.copy(_q).multiply(GT.qh).multiply(R.q.hips); _hipQ.slerp(_q2, (1 - SP) * M); }
  { const d = wrap(o.yaw - (rig.hy0 ?? o.yaw)); rig.hy0 = o.yaw; rig.hyl = cl((rig.hyl || 0) - d * 0.85, -0.8, 0.8) * Math.exp(-10 * dt); } // 확 돌면 골반은 어깨보다 조금 늦게 따라온다
  // 발 목표(클립) 저장: 골반 회전 전 위치를 이동 방향으로 돌린 값
  mp(B.ftL, root, _fl); mp(B.ftR, root, _fr); { const k = lerp(1, kS, M); _fl.z *= k; _fr.z *= k; if (k < 1) { _fl.y = ank + (_fl.y - ank) * (0.35 + 0.65 * k); _fr.y = ank + (_fr.y - ank) * (0.35 + 0.65 * k); } } eq(0, rig.stepYaw, 0, _q2); _fl.applyQuaternion(_q2); _fr.applyQuaternion(_q2); { const k = Math.abs(Math.sin(rig.stepYaw)) * 0.07; _fl.x += k; _fr.x -= k; } // 발 궤적은 실제 이동 방향, 골반은 일부만 돌아간다
  mq(B.ftL, root, _flq).premultiply(_q); mq(B.ftR, root, _frq).premultiply(_q);
  _gy.copy(_q); if (SP < 1) { for (const [P, Q2, src, sq, rq] of [[_fl, _flq, GT.L, GT.qfl, R.q.ftL], [_fr, _frq, GT.R, GT.qfr, R.q.ftR]]) { _q2.copy(_gy).multiply(sq); _gf.set(0, 0, 1).applyQuaternion(_q2); _gd.copy(src).applyQuaternion(_gy); _gd.y += ank + 0.05 * Math.max(0, -_gf.y); P.lerp(_gd, 1 - SP); Q2.slerp(_q2.multiply(rq), 1 - SP); } }
  // ── 제자리 발 자리와 디딤 신호. 실제로 바닥에 못 박는 일은 weight.js 가 맡는다 ──
  const sk = root.parent ? root.parent.parent || root.parent : root, toM = (p, out) => { const x = (p.x - o.x) / (sk.scale.x || 1), z = (p.z - o.z) / (sk.scale.z || 1); return out.set(x * cy - z * sy, p.y, x * sy + z * cy); }; if (!rig.feet) rig.feet = newFeet();
  const F = rig.feet, pw = 1 - M, MC = (mv ? sm(M * 2) : M) * (1 - sm(rig.pr * 3 || 0)), cs = SP > 0.01 ? (sprC(rig, 'L', _fl.y - ank), sprC(rig, 'R', _fr.y - ank), rig.scb) : NOC; FT.c[0] = lerp(1, lerp(GT.cl, cs[0], sm(SP * 2 - 0.5)), MC); FT.c[1] = lerp(1, lerp(GT.cr, cs[1], sm(SP * 2 - 0.5)), MC);
  _fl.lerp(_a.set(ST.L.x, ank, ST.L.z), pw); _fr.lerp(_b.set(ST.R.x, ank, ST.R.z), pw); _flq.slerp(eq(0, yL, 0, _q).multiply(R.q.ftL), pw); _frq.slerp(eq(0, yR, 0, _q).multiply(R.q.ftR), pw);
  if (KN > 0.001) { _a.set(0.13, ank * 0.75, -0.36); _b.set(-0.13, ank * 0.75, -0.36); _fl.lerp(_a, KN); _fr.lerp(_b, KN); eq(0.95, 0, 0, _q); _flq.slerp(_q2.copy(_q).multiply(R.q.ftL), KN); _frq.slerp(_q2.copy(_q).multiply(R.q.ftR), KN); }
  if (o.kn1 != null) { rig.kn1 = damp(rig.kn1, o.kn1, 5.5, dt); const K1 = sm(rig.kn1) * (1 - KN); if (K1 > 0.001) { _a.set(0.12, ank, 0.36); _b.set(-0.12, ank * 0.8, -0.34); _fl.lerp(_a, K1); _fr.lerp(_b, K1); _flq.slerp(eq(0, 0.12, 0, _q).multiply(R.q.ftL), K1); _frq.slerp(eq(0.85, -0.1, 0, _q).multiply(R.q.ftR), K1); } } else rig.kn1 = 0;
  rig.pr = damp(rig.pr || 0, o.prone ? 1 : 0, o.prone ? 5.5 : 6.5, dt); if (rig.pr < 0.002) rig.pr = 0; const PR = sm(rig.pr), cw = Math.sin(rig.ph * 2 * PI) * M; // 엎드리기: 골반을 바닥에 붙이고 다리를 뒤로 뻗는다, 움직이면 무릎을 번갈아 당긴다
  if (PR > 0) { const a = Math.max(0, cw), b = Math.max(0, -cw); _a.set(0.17 + 0.1 * a, ank * 0.9, -1.13 + 0.26 * a); _b.set(-0.2 - 0.1 * b, ank * 0.9, -1.1 + 0.26 * b); _fl.lerp(_a, PR); _fr.lerp(_b, PR); _flq.slerp(eq(1.35, 0.35, 0, _q).multiply(R.q.ftL), PR); _frq.slerp(eq(1.35, -0.4, 0, _q).multiply(R.q.ftR), PR); }
  _fl.y -= rig.sole; _fr.y -= rig.sole;
  // 골반 높이: 서 있을 때도 무릎을 살짝 굽힌 전투 자세
  mp(B.hips, root, _c); const hy = R.p.hips.y, sprint = SP * M, gun = o.hands === 'gun';
  if (SP < 1) { _gd.copy(GT.H); _gd.y += ank + (R.p.hips.y - R.p.thL.y) - 0.035 * Math.max(0, GT.k - 1); _gd.applyQuaternion(_gy); _c.lerp(_gd, (1 - SP) * M); }
  if (rig.hm == null) rig.hm = _c.y; rig.hm = damp(rig.hm, _c.y, 2.5, dt); { const d = (_c.y - rig.hm) * (0.6 * SP + 0.35 * (1 - SP) * rig.aim) * M; _c.y -= d; if (d > 0) { _fl.y = Math.max(ank * 0.9, _fl.y - d); _fr.y = Math.max(ank * 0.9, _fr.y - d); } } // 상하 흔들림 억제(총구 안정)
  if (pw > 0) _c.y = lerp(_c.y, hy, pw * 0.85); // 출발·정지 충격: 속도 변화가 몸을 기울이고 골반을 눌렀다 놓는다
  const dvx = cl(lx - rig.pvx, -3, 3), dvz = cl(lz - rig.pvz, -3, 3), brk = dvx * rig.pvx + dvz * rig.pvz < 0 ? -1 : 0.45, cd = 1 - PR, PX = spr(rig, 'px', dvx * brk * 0.42, 62, 10, dt, 0.075) * cd, PZ = spr(rig, 'pz', dvz * brk * 0.42, 62, 10, dt, 0.075) * cd; rig.pvx = lx; rig.pvz = lz; /* 몸무게: 멈추거나 꺾으면 골반이 가던 쪽으로 쏠렸다 돌아오고, 출발할 땐 먼저 앞으로 실린다 */ const strike = rig.st || 0; rig.st = 0;
  const LZ = spr(rig, 'lz', dvz * 0.8, 80, 9.6, dt, 0.24), LX = spr(rig, 'lx', dvx * 0.68, 80, 9.6, dt, 0.2), HY = spr(rig, 'hy', -(brk < 0 ? 0.19 : 0.1) * Math.hypot(dvx, dvz) - 0.05 * strike, 105, 12, dt, 0.07);
  const idl = pw * (gun ? 1 : 0.7), wsx = (Math.sin(rig.t * 0.43 + rig.ph * 6) + 0.6 * Math.sin(rig.t * 0.27 + 2)) * 0.014 * idl; _c.x += wsx + PX + rig.reel.x * cd; _c.z += PZ + rig.reel.z * cd; _c.y += HY + rig.reel.h * cd; if (gun) _c.z -= (pro ? 0.06 : 0.085) * rig.aim * (1 - KN) * (1 - 0.5 * rig.kn1); // 견착: 골반을 빼고 가슴을 앞으로 싣는다
  let drop = rig.sole + (gun ? lerp(0.055 + (pro ? 0.022 : 0.03) * rig.aim, 0.05 * SP + 0.012, M) : 0.01) * (1 - sprint * 0.6) + rig.crouch * 0.24; _c.y -= drop; _c.x *= 0.8; if (pw > 0) { const i = F.L.init; toM(i ? F.L.p : _k.set(o.x, 0, o.z), _a); toM(i ? F.R.p : _k.set(o.x, 0, o.z), _b); _c.x = lerp(_c.x, cl((_a.x + _b.x) / 2 * 0.6, -0.1, 0.1), pw); _c.z = lerp(_c.z, cl((_a.z + _b.z) / 2 * 0.5, -0.1, 0.1), pw); }
  _c.y += Math.sin(rig.t * 1.7) * 0.004 * pw; { const K1 = sm(rig.kn1) * (1 - KN); if (K1 > 0) _c.lerp(_k.set(0, LM.legL.l1 + 0.1 + (R.p.hips.y - R.p.thL.y), 0.0), K1); } if (KN > 0) _c.lerp(_k.set(0, LM.legL.l1 + 0.07 + (R.p.hips.y - R.p.thL.y), -0.02), KN);
  _hipQ.slerp(eq(0.05 + rig.crouch * 0.25, 0.0, 0, _q).multiply(R.q.hips), pw * 0.85);
  if (PR > 0) { _c.lerp(_k.set(0.03 * cw, 0.17, -0.3), PR); _hipQ.slerp(eq(1.48, 0.14 * cw, 0, _q).multiply(R.q.hips), PR); }
  const V = o.vl, VW = V ? V.w : 0; if (VW > 0) { // 담 넘기(vault.js): 골반과 발이 담을 기준으로 정해진 길을 따라간다
    _c.lerp(V.c, VW); _hipQ.slerp(eq(V.hp, 0, V.hr, _q).multiply(R.q.hips), VW); for (const [P, T, Q, p, r] of [[_fl, V.fl, _flq, V.lp, R.q.ftL], [_fr, V.fr, _frq, V.rp, R.q.ftR]]) { _a.copy(T); _a.y += ank - rig.sole + 0.05 * Math.sin(cl(p, 0, 1.4)); P.lerp(_a, VW); Q.slerp(_q2.copy(eq(p, 0, 0, _q)).multiply(r), VW); } }
  if (Math.abs(rig.hyl) > 0.002 && VW === 0) _hipQ.premultiply(eq(0, rig.hyl * (1 - PR), 0, _q)); FT.P[0] = _fl; FT.P[1] = _fr; FT.Q[0] = _flq; FT.Q[1] = _frq; FT.M = M; FT.mv = mv; FT.SP = SP; FT.spd = spd; FT.dph = GT.dph; FT.PR = PR; FT.VW = VW; FT.hip = _c; FT.hipQ = _hipQ; FT.L = LM.legL.l1 + LM.legL.l2; { const a = F.L.on, b = F.R.on; plant(rig, dt, o, FT); if (M > 0.5) for (let n = 0; n < 2; n++) { const k = n ? 'R' : 'L'; if (!F[k].on || (n ? b : a) || F[k].st) continue; if (rig.steps.length) rig.steps.length = 0; rig.st = Math.min(1, spd / 3); rig.sf = k; rig.steps.push(spd); } }
  { const par = B.hips.parent; _q.identity(); _k.set(0, 0, 0); if (par !== root) { mq(par, root, _q); mp(par, root, _k); let sc = 1; for (let p = par; p && p !== root; p = p.parent) sc *= p.scale.x; B.hips.position.copy(_c).sub(_k).applyQuaternion(_q.invert()).divideScalar(sc); } else B.hips.position.copy(_c); }
  setMQ(B.hips, root, _hipQ); _dh.copy(_hipQ).multiply(_q.copy(R.q.hips).invert());
  // ── 상체: 하체가 어디로 가든 가슴은 조준 방향을 지킨다 ──
  recoilStep(rig.rcl, dt); rig.kick = Math.min(1.7, rig.rcl.z / 0.018); rig.rc = Math.max(0, rig.rc - dt * (0.6 + 2.2 * rig.rc)); reelStep(rig.reel, dt); const RE = rig.reel, rk = 1 - 0.75 * PR; rig.stun = damp(rig.stun, o.stun ? 1 : 0, o.stun ? 14 : 4, dt); const dy = wrap(o.yaw - rig.lastYaw); rig.lastYaw = o.yaw; rig.turn = damp(rig.turn, dt > 0 ? cl(dy / dt, -9, 9) : 0, 10, dt);
  const pistol = o.wid === 'g19', aimT = gun ? cl(o.aim, 0, 1) * (1 - sprint) * (1 - rig.stun) * (o.th != null ? 0.5 : 1) : 0; rig.aim = damp(rig.aim, gun ? Math.max(aimT, o.prone && o.th == null ? 0.9 : 0) : aimT, o.quick ? 20 : 10, dt); const AW = sm(rig.aim), g2 = Math.sin(rig.ph * 2 * PI), g4 = Math.sin(rig.ph * 4 * PI + 0.6);
  const SG = gun && o.gun ? solveGrip(rig, o.gun, o.wid, pro ? 'c' : 'o', magAt(o.gun, o.wid)) : null, xt = SG && SG.L.ext ? SG.L.ext : 0; // xt: 먼 손잡이를 잡으려고 왼쪽 어깨를 더 내민 정도
  rig.sg = SG; const blade = gun ? (pro ? (pistol ? -0.02 : lerp(-0.12, -0.2, AW) - 0.16 * xt) : pistol ? -0.1 : lerp(-0.2, -0.5, AW)) : 0; // 오른쪽 어깨를 뒤로 뺀 견착 자세
  const br = Math.sin(rig.t * (1.5 + 1.1 * M)) * (0.011 + 0.006 * M); const lean = br + LZ + (gun ? 0.13 + (pro ? 0.24 : 0.21) * AW * (1 - 0.6 * KN) : 0.02) + 0.1 * M * wr + 0.14 * sprint + rig.crouch * 0.22 + rig.stun * 0.4 - rig.kick * 0.045 + rig.rc * 0.05 + (o.hands === 'tied' ? 0.16 : 0) + (o.act ? o.act.w * (0.14 + 0.36 * o.act.bend + 0.62 * o.act.kn) : 0) + (o.hL ? 0.16 * o.hL : 0);
  eq(lean + RE.p * rk, blade + g2 * 0.17 * sprint + rig.turn * 0.02 + RE.y * rk + rig.legYaw * M * 0.22 + twist(rig, o, dt) - rig.rcl.z * 1.5, -LX - RE.r * rk - wsx * 1.6 + g2 * 0.02 * M * SP + rig.stun * Math.sin(rig.t * 5) * 0.12, _dc); if (SP < 1 && M > 0.01) { _gc.identity().slerp(GT.dc, M * (1 - SP) * lerp(1, 0.62, AW)); _dc.premultiply(_gc); } // 가슴: 실측 흔들림
  if (PR > 0) _dc.slerp(eq(1.3 + br - rig.rcl.z * 1.5, (gun ? -0.12 : 0) - 0.1 * cw, 0, _q), PR);
  if (!gun && o.hands === 'free') _dc.slerp(_dh, 0.35); if (VW > 0) _dc.slerp(eq(V.cp, gun ? -0.1 : 0, V.cr, _q), VW);
  const chain = B.spine1 ? [['spine', 0.34], ['spine1', 0.7], ['chest', 1]] : [['spine', 0.5], ['chest', 1]];
  for (const [k, t] of chain) setMQ(B[k], root, _q.copy(_dh).slerp(_dc, t).multiply(R.q[k]));
  // 머리: 조준선에 뺨을 붙인다 / 섬광이면 숙인다
  const rlk = o.reload == null ? 0 : sm(Math.min(o.reload / 0.15, (1 - o.reload) / 0.2)); eq(0.05 + (RE.p * 0.3 + RE.n * 0.45) * rk + 0.2 * rlk + 0.14 * AW + rig.stun * 0.5 + (o.hands === 'up' ? 0.12 : 0) + (o.hands === 'tied' ? 0.3 : 0) + (o.hL ? 0.25 * o.hL : 0) + (o.act ? o.act.w * (0.3 + 0.16 * o.act.bend + 0.2 * o.act.kn) : 0), (o.look || 0) + rig.turn * 0.045, 0.17 * AW * (pistol ? 0.2 : 1) - LX * 0.4, _d2); if (M > 0.01) { _gc.identity().slerp(GT.dhd, M * (1 - SP) * lerp(0.6, 0.3, AW)); _d2.premultiply(_gc); } if (PR > 0) _d2.slerp(eq(0.22, (o.look || 0) * 0.6, 0.1, _q), PR); setMQ(B.neck, root, _q.copy(_dc).slerp(_d2, 0.5).multiply(R.q.neck)); setMQ(B.head, root, _q.copy(_d2).multiply(R.q.head));
  // 쇄골: 팔을 앞으로 모은다
  const cf = gun ? 1 : 0; setMQ(B.clL, root, _q.copy(_dc).multiply(eq(0, (pro ? -0.42 - 0.34 * xt : -0.22) * cf, 0.06 * cf, _q2)).multiply(R.q.clL)); setMQ(B.clR, root, _q.copy(_dc).multiply(eq(0, 0.12 * cf, -0.06 * cf, _q2)).multiply(R.q.clR));
  // ── 다리 IK ──
  const ky = rig.legYaw * M + (VW > 0 ? 0 : rig.hyl * (1 - PR)), kw = M * (1 - SP); _pole.set(Math.sin(ky) + 0.1, 0, Math.cos(ky)); if (kw > 0) _pole.lerp(_gd.copy(GT.kl).applyQuaternion(_gy), kw * 0.85); if (PR > 0) _pole.lerp(_gd.set(0.9, 0, 0.55).applyQuaternion(_dh), sm(PR * 2)); if (VW > 0) _pole.lerp(V.pl, VW); ik(rig, 'thL', 'caL', 'ftL', LM.legL, _fl, _pole); setMQ(B.ftL, root, _flq); _pole.set(Math.sin(ky) - 0.18 * (1 + pw), 0, Math.cos(ky)); if (kw > 0) _pole.lerp(_gd.copy(GT.kr).applyQuaternion(_gy), kw * 0.85); if (PR > 0) _pole.lerp(_gd.set(-0.9, 0, 0.55).applyQuaternion(_dh), sm(PR * 2)); if (VW > 0) _pole.lerp(V.pr, VW); ik(rig, 'thR', 'caR', 'ftR', LM.legR, _fr, _pole); setMQ(B.ftR, root, _frq);
  // ── 총 + 팔 ──
  if (gun && o.gun) {
    const ud = o.gun.userData, ac = ACT[o.wid], RC = rig.rcl; mp(B.uaR, root, _sp); mp(B.chest, root, _chp); mp(B.hips, root, _hpp);
    const kd = KD(o.gun, o.wid), bz = ud.bz ?? -0.25, sw = o.sw, sl = o.sling, th = o.th;
    const GYw = spr(rig, 'gy', -dy * 2.6, 150, 15, dt, 0.13), GP = spr(rig, 'gp', dvz * 0.12 + 0.1 * strike, 170, 14, dt, 0.06), GY = spr(rig, 'gh', -0.055 * strike - 0.03 * Math.hypot(dvx, dvz), 190, 14, dt, 0.03);
    const swX = Math.sin(rig.t * 1.3) * 0.006 + g2 * 0.007 * M + GYw, swY = Math.cos(rig.t * 1.7) * 0.006 + br * 0.4 + GP;
    // 견착: 개머리판이 어깨 홈에 닿는다
    if (pistol) { _gp.set(-0.03, _sp.y - 0.01, _sp.z + (pro ? 0.475 : 0.42)); _wp.set(-0.08, _sp.y - 0.24, _sp.z + 0.3); }
    else { _gp.set(_sp.x + 0.075, _sp.y - 0.018, _sp.z + 0.05 - bz); _wp.set(_sp.x + 0.075, _sp.y - (pro ? 0.215 : 0.13), _sp.z + (pro ? 0.075 : 0.1) - bz * 0.85); }
    eq(0.62, pistol ? 0.1 : 0.42, 0.12, _wq); // 로우 레디
    if (sprint > 0.01) { _wp.lerp(_k.set(-0.1, _sp.y - 0.2, 0.2), sprint); _wq.slerp(eq(0.55, 1.05, 0.25, _q), sprint); }
    rig.hi = damp(rig.hi || 0, o.hi ? 1 - sprint : 0, 9, dt); rig.hv = damp(rig.hv || 0, o.hv ? 1 : 0, 12, dt); if (rig.hi > 0.01) { const h = sm(rig.hi); _wp.lerp(pistol ? _k.set(-0.05, _sp.y - 0.12, _sp.z + 0.2) : _k.set(_sp.x + 0.085, _sp.y - 0.235, _sp.z + 0.13 - bz * 0.55), h); _wq.slerp(eq((pistol ? -0.95 : -0.82) - 0.42 * rig.hv, 0.2 * (1 - rig.hv), 0.14, _q), h); } // 하이 레디: 개머리판을 옆구리로 내리고 총구를 눈높이 위로
    if (o.shd && pistol) { _gp.x -= 0.2; _wp.x -= 0.17; } // 방패 오른쪽 옆으로 권총을 내민다
    _gp.lerpVectors(_wp, _gp, AW); if (PR > 0) _gp.y -= 0.05 * PR; _gq.copy(_wq).slerp(eq(swY, swX, -GYw * 0.9 - LX * 0.5, _q), AW); _gp.y += GY;
    // 재장전: 총을 눈앞 작업 공간으로 끌어올려 탄창 삽입구를 몸 안쪽으로 기울인다. 삽입·타격 순간 총이 밀린다
    const rl = o.reload, seq = rl == null ? null : kd.shell ? 'shell' : o.rlE ? 'empty' : 'keep', RL = rl == null ? 0 : sm(Math.min(rl / 0.1, (1 - rl) / 0.13));
    if (rl == null) rig.rlp = 0; else { rig.rdy = null; const p0 = rl < rig.rlp ? 0 : rig.rlp; for (const [t, n] of EV[seq === 'empty' && ac && ac.rack ? (ac.open ? 'rackO' : 'rack') : seq === 'shell' && kd.semi && o.empty ? 'shellO' : seq]) if (p0 < t && rl >= t) { rig.ev.push(n); if (n === 'magin') rig.jolt = 1; else if (n === 'bfwd' || n === 'shell') rig.jolt = 0.5; else if (n === 'bback') rig.jolt = -0.35; else if (n === 'magdrop') rig.jolt = -0.6; } rig.rlp = rl; }
    rig.jolt = (rig.jolt || 0) * Math.exp(-dt * 13); const J = rig.jolt;
    if (RL > 0) { if (pistol) { _gp.y += 0.0 * RL; _gp.z -= 0.13 * RL; _gp.x += 0.02 * RL; } else if (kd.shell) { _gp.y -= 0.07 * RL; _gp.z -= 0.05 * RL; } else { _gp.y -= 0.035 * RL; _gp.z -= 0.05 * RL; _gp.x += 0.035 * RL; } _gq.slerp(eq(kd.shell ? -0.1 : -0.36, kd.shell ? 0.3 : 0.26, kd.shell ? -0.75 : 0.42, _q), RL); }
    if (Math.abs(J) > 0.01) { _gp.y += 0.022 * J; _gq.multiply(eq(-0.07 * J, 0, 0.05 * J, _q)); }
    let ru = null; if (rig.rdy) { const r = rig.rdy, D = pistol ? 0.9 : 1.15; r.t += dt; if (r.t >= D || th != null || sw || o.act || o.heal != null || rl != null) rig.rdy = null; else if (kd.shell && !kd.semi) { rig.rdy = null; rig.pump = 0.1; rig.pumpE = false; } else { ru = r.t / D; const p0 = (r.t - dt) / D; if (p0 < 0.38 && ru >= 0.38) { rig.ev.push('bback'); rig.jolt = -0.3; } if (p0 < 0.57 && ru >= 0.57) { rig.ev.push('bfwd'); rig.jolt = 0.5; } const e = sm(Math.min(ru / 0.25, (1 - ru) / 0.25)); _gp.y -= 0.03 * e; _gp.z += 0.015 * e; _gq.slerp(eq(-0.1, 0.16, 0.3, _q), e * 0.85); } }
    // 투척: 오른손만으로 총을 낮춰 든다
    const TH = th == null ? 0 : sm(Math.min(th / 0.5, (2 - th) / 0.35)); if (TH > 0) { _gp.lerp(_k.set(_sp.x + 0.04, _sp.y - 0.2, _sp.z + 0.12 - bz * 0.7), TH); _gq.slerp(eq(0.5, 0.35, 0.1, _q), TH); }
    // 반동: 뒤로 밀림 + 총구 들림 + 연사할수록 조금씩 떠오르고 좌우로 흔들린다
    if (RC.z || RC.p) { const pv = pistol ? 0.03 : -bz * 0.9; _k.set(-pv * 0.5 * RC.y, pv * RC.p, -RC.z).applyQuaternion(_gq); _gp.add(_k); _gq.multiply(eq(-RC.p, RC.y, RC.r, _q)); } // 소총은 견착점, 권총은 손목을 축으로 들린다
    // 멜빵에 걸린 소총 자세(총구 아래, 가슴 앞)와 권총집 자세
    if (sl || sw) slingPose(rig, M, g2, _slp, _slq); if (rig.hol) { const hb = rig.hol.b; mq(B[hb], root, _hoq).multiply(_q3.copy(R.q[hb]).invert()); _hop.copy(rig.hol.p).sub(R.p[hb]).applyQuaternion(_hoq).add(mp(B[hb], root, _k)); _hoq.multiply(rig.hol.q); }
    if (sw) { const x = sw.k;
      if (!rig.g0) rig.g0 = { p: rig.gl ? rig.gl.p.clone() : _gp.clone(), q: rig.gl ? rig.gl.q.clone() : _gq.clone() };
      if (sw.pistol) { // 소총을 놓아 가슴에 늘어뜨리고, 오른손이 권총집에서 뽑아 가슴 앞에서 왼손과 만나 뻗는다
        const e = sm(x / 0.42); if (sl) { sl.position.lerpVectors(rig.g0.p, _slp, e); sl.quaternion.slerpQuaternions(rig.g0.q, _slq, e); }
        _cpp.set(_sp.x + 0.12, _sp.y - 0.14, _sp.z + 0.2); eq(0.12, 0.1, 0.1, _cpq); const a = sm((x - 0.4) / 0.27), b = sm((x - 0.64) / 0.34);
        _k.copy(_hop); _k.y += 0.2 * sm((x - 0.34) / 0.14); _q3.copy(_hoq); _k.lerp(_cpp, a); _q3.slerp(_cpq, a); _gp.lerpVectors(_k, _gp, b); slq(_q3, _gq, b);
      } else if (sw.prev) { // 권총을 집어넣고 왼손으로 소총을 들어 올려 견착
        const pv = sw.prev, a = sm(x / 0.3), b = sm((x - 0.24) / 0.2); _k.copy(_hop); _k.y += 0.17 * (1 - b); _k.lerpVectors(rig.g0.p, _k, a); pv.position.copy(_k); pv.quaternion.slerpQuaternions(rig.g0.q, _hoq, a);
        const e = sm((x - 0.2) / 0.62); _gp.lerpVectors(_slp, _gp, e); slq(_slq, _gq, e); }
      const t0 = rig.swp ?? 0; for (const [t, n] of sw.pistol ? EV.draw : EV.stow) if (t0 < t && x >= t) rig.ev.push(n); rig.swp = x;
    } else { rig.g0 = null; rig.swp = 0; if (sl) { sl.position.copy(_slp); sl.quaternion.copy(_slq); } (rig.gl || (rig.gl = { p: v3(), q: qt() })).p.copy(_gp); rig.gl.q.copy(_gq); }
    if (VW > 0) { _k.set(-0.03, -0.2, pistol ? 0.24 : 0.1 - bz * 0.45).applyQuaternion(_q2.identity().slerp(_dc, 0.6)).add(_sp); _gp.lerp(_k, VW); _gq.slerp(eq(-0.5, 0.42, 0.3, _q), VW); } // 총은 오른손만으로 가슴 옆에
    const AE = o.act ? o.act.w : 0; if (AE > 0) { if (pistol && rig.hol) { _slp.copy(_hop); _slq.copy(_hoq); } else slingPose(rig, M, g2, _slp, _slq); _gp.lerp(_slp, AE); _gq.slerp(_slq, AE); }
    if (!sw && AE < 0.3 && VW < 0.3) tuck(rig, dt, o, _gp, _gq, ud.mz || 0.45, bz, rig.trT < 0.35, o.near); glide(rig, 'gun', _gp, _gq, dt, o.gun); o.gun.position.copy(_gp); o.gun.quaternion.copy(_gq);
    // 오른손
    const gR = (g, d, P, Q) => { const S = g === o.gun ? SG : solveGrip(rig, g, g.userData.wid, pro ? 'c' : 'o', magAt(g, g.userData.wid)); if (S) return gripAt(S.R, g.position, g.quaternion, 0, P, Q); handPose(rig.HR, g.position, g.quaternion, d.R.at, d.R.f, d.R.p, P, Q, R.q.haR); }; gR(o.gun, kd, _wp, _wq);
    let cr = 1.05; if (sw) { const x = sw.k; if (sw.pistol && sl) { gR(sl, KD(sl), _tp, _tq); const e = sm(x / 0.3); _tp.lerp(_wp, e); _tp.x -= Math.sin(e * PI) * 0.05; _wp.copy(_tp); _wq.copy(_tq.slerp(_wq, e)); cr = 1.05 - 0.7 * Math.sin(cl(x / 0.36, 0, 1) * PI); } else if (sw.prev) { gR(sw.prev, GR.g19, _tp, _tq); const e = sm((x - 0.45) / 0.24); _wp.lerpVectors(_tp, _wp, e); slq(_tq, _wq, e); cr = 1.05 - 0.7 * Math.sin(cl((x - 0.42) / 0.3, 0, 1) * PI); } }
    // 왼손: 총열덮개(팔이 닿는 만큼 뒤로 당겨 쥔다)
    const gL = (g, d, P, Q) => { mp(B.uaL, root, _sp); const reach = (LM.armL.l1 + LM.armL.l2) * 0.965, S = g === o.gun ? SG : solveGrip(rig, g, g.userData.wid, pro ? 'c' : 'o', magAt(g, g.userData.wid)); if (S) { let z = PR > 0 && !S.L.vert && !pistol ? Math.max(Math.min(0, S.L.z0 - S.L.z), -0.09 * PR) : 0; for (let i = 0; i < 4; i++) { gripAt(S.L, g.position, g.quaternion, z, P, Q); const ov = P.distanceTo(_sp) - reach; if (ov <= 0.001 || S.L.z + z <= S.L.z0) break; z = Math.max(S.L.z0 - S.L.z, z - ov * 1.1); } return; } _k.copy(d.L.at); for (let i = 0; i < 3; i++) { handPose(rig.HL, g.position, g.quaternion, _k, d.L.f, d.L.p, P, Q, R.q.haL); const ov = P.distanceTo(_sp) - reach; if (ov <= 0 || _k.z <= d.L.z0) break; _k.z = Math.max(d.L.z0, _k.z - ov * 1.15); } };
    rig.pump = Math.min(9, rig.pump + dt); let pz = 0; if (kd.shell && !kd.semi) { if (rl != null) { rig.pmpR = o.rlE; rig.pump = 1; } else { if (rig.pmpR) { rig.pmpR = false; rig.pump = 0.08; rig.pumpE = false; } const t = rig.pump, t0 = t - dt; pz = t < 0.5 ? sm((t - 0.16) / 0.1) * (1 - sm((t - 0.3) / 0.12)) : 0; if (t0 < 0.19 && t >= 0.19) rig.ev.push('sback'); if (t0 < 0.35 && t >= 0.35) rig.ev.push('sfwd'); if (t >= 0.24 && rig.pumpE) { rig.pumpE = false; rig.ev.push('pump'); } } } // 산탄총: 쏜 뒤 펌프를 당겼다 민다
    gL(o.gun, kd, _wpL, _wqL); if (pz) { _wpL.add(_k.set(0, 0, -0.085 * pz).applyQuaternion(_gq)); }
    let cu = 1, gw = 1; rig.gw = null; rig.gm = 0;
    if (sw) { const x = sw.k; if (sw.pistol && sl) { gL(sl, KD(sl), _tp, _tq); const e = sm((x - 0.36) / 0.34); _wpL.lerpVectors(_tp, _wpL, e); slq(_tq, _wqL, e); cu = 1 - 0.6 * Math.sin(e * PI); gw = e < 0.5 ? 0 : (e - 0.5) * 2; } else if (sw.prev) { gL(sw.prev, GR.g19, _tp, _tq); const e = sm(x / 0.24); gw = sm((x - 0.2) / 0.35); _wpL.lerpVectors(_tp, _wpL, e); slq(_tq, _wqL, e); } }
    // ── 왼손 키프레임 동작: 재장전 · 투척 · 수신호 ──
    let prop = null;
    if (rl != null) { const K = seq === 'shell' ? KEYS.shell : seq === 'empty' && !pistol && ac && ac.rack ? KEYS.rrack : KEYS[(pistol ? 'p' : 'r') + seq]; let u = rl; rig.lkd = !!(ac && ac.open && ac.rack); if (seq === 'shell') { const n = o.rlN || 4, s = cl((rl - 0.06) / 0.86, 0, 0.9999) * n; u = rl < 0.06 ? 0 : rl > 0.92 ? 1 : s % 1; if (rl < 0.06 || rl > 0.92) { const e = rl < 0.06 ? sm(rl / 0.06) : 1 - sm((rl - 0.92) / 0.08); target(rig, 'belt0', kd, _tp, _tq); _wpL.lerp(_tp, e); _wqL.slerp(_tq, e); u = -1; } }
      if (seq === 'shell') { if (u >= 0.8 && !rig.shIn) { rig.shIn = true; rig.ev.push('shell'); rig.jolt = 0.45; } else if (u < 0.5) rig.shIn = false; }
      if (u >= 0) { cu = keyed(rig, K, u, kd, _wpL, _wqL); } prop = seq === 'shell' ? (u > 0.12 && u < 0.86 ? 'shell' : null) : null;
      if (ud.mags) magHand(rig, ud, seq, rl, kd);
    } else if (ud.mags && ud.mags.moved) magHome(ud); else if (ru != null) { rig.lkd = false; cu = keyed(rig, KEYS.ready, ru, kd, _wpL, _wqL); }
    if (ac) { const e = rl != null && seq === 'empty', h = e && ac.rack ? (ac.open ? 0 : pull(rl, RACK)) : ru != null ? pull(ru, RDY) : 0; updateAction(ud, o.wid, dt, h, o.empty && ac.open && !(rl != null && rl >= (seq === 'shell' ? 0.95 : ac.rack ? 0.885 : 0.86)), pz); }
    if (th != null) { cu = keyed(rig, KEYS.throw, th / 2, kd, _wpL, _wqL); prop = th > 0.4 && th < 1.3 ? 'bang' : null; }
    else if (o.heal != null && rl == null && !sw) { cu = keyed(rig, KEYS.heal, o.heal, kd, _wpL, _wqL); prop = o.heal > 0.2 && o.heal < 0.92 ? 'wrap' : null; }
    else if (rig.ges && rl == null && !sw) { const G = rig.ges; G.t += dt; const K = GES[G.n], x = G.t / K.d; if (x >= 1) rig.ges = null; else { target(rig, G.n, kd, _tp, _tq); const e = sm(Math.min(x / 0.24, (1 - x) / 0.26)); if (K.wave) _tp.add(_k.set(Math.sin(G.t * 11) * 0.07, Math.cos(G.t * 11) * 0.04, 0)); if (K.push) _tp.z += 0.12 * sm((x - 0.25) / 0.2) - 0.1; if (G.at) { mp(B.uaL, root, _e); _hf.copy(G.at).sub(_e).normalize(); _hn.set(-0.2, -0.85, 0.3); basis(_hf, _hn, _tq).multiply(rig.HL.inv).multiply(R.q.haL); _tp.copy(G.at).addScaledVector(_hf, -rig.HL.len * 0.8); } _wpL.lerp(_tp, e); _wpL.x += Math.sin(e * PI) * 0.06; _wqL.slerp(_tq, e); cu = lerp(1, K.c, e); gw = 1 - e; } }
    if (rig.stun > 0.02) { mp(B.head, root, _e); _e.add(_k.set(0.1, 0.05, 0.17)); _wpL.lerp(_e, rig.stun); basis(_hf.set(-0.75, 0.6, 0.1), _hn.set(0, -0.1, -1), _q).multiply(rig.HL.inv).multiply(R.q.haL); _wqL.slerp(_q, rig.stun); gw *= 1 - rig.stun; }
    if (o.shd) { _wpL.copy(o.shd.L); basis(_hf.set(-0.62, 0.5, 0.6), _hn.set(-0.35, 0.2, -0.9), _q).multiply(rig.HL.inv).multiply(R.q.haL); _wqL.copy(_q); _k.copy(_hf).normalize(); _wpL.addScaledVector(_k, -rig.HL.len * 0.6); gw = 0; cu = 1.05; prop = null; } // 왼손은 방패 손잡이
    if (AE > 0) for (const [W, P, Q, H, sg, h] of [[o.act.L, _wpL, _wqL, rig.HL, 1, 'haL'], [o.act.R, _wp, _wq, rig.HR, -1, 'haR']]) { // 상대 몸에 손을 댄다: 손목이 닿을 점에서 손 길이만큼 뒤로
      _k.copy(W); mp(B[sg > 0 ? 'uaL' : 'uaR'], root, _e); _hf.copy(_k).sub(_e); _hf.x -= sg * 0.12; _hf.normalize(); _hn.set(-sg * 0.75, o.act.kn ? -0.9 : -0.45, 0.2); basis(_hf, _hn, _tq).multiply(H.inv).multiply(R.q[h]); _k.addScaledVector(_hf, -H.len * 0.8); P.lerp(_k, AE); slq(Q, _tq, AE); Q.copy(_tq); }
    const VH = V ? V.hw : 0; if (VW > 0) { mp(B.uaL, root, _e); _k.copy(_e); _k.x += 0.12; _k.y -= 0.22; _k.z += 0.24; _wpL.lerp(_k, VW * (1 - VH) * (1 - V.gn)); if (VH > 0) { basis(_hf.set(-0.25, 0, 1), _hn.set(0, -1, 0), _tq).multiply(rig.HL.inv).multiply(R.q.haL); _k.copy(V.hand); _k.y += 0.035; _hf.normalize(); _k.addScaledVector(_hf, -rig.HL.len * 0.6); _wpL.lerp(_k, VH); slq(_wqL, _tq, VH); _wqL.copy(_tq); } const vg = VW * (1 - V.gn); gw *= 1 - vg; cu = lerp(cu, 0.12 + 0.5 * (1 - VH), vg); } // 왼손 바닥이 담 위에 닿는다
    if (AE > 0) { cu = lerp(cu, 0.75, AE); cr = lerp(cr, o.act.knife ? 1.15 : 0.75, AE); } knife(rig, o.gun, !!(o.act && o.act.knife), _wp, _wq);
    glide(rig, 'wR', _wp, _wq, dt, 1, 0.035, 0.16); glide(rig, 'wL', _wpL, _wqL, dt, 1, 0.035, 0.16); ik(rig, 'uaR', 'faR', 'haR', LM.armR, _wp, _pole.set(-0.6 + 0.1 * PR, -0.85, -0.25), _wq); ik(rig, 'uaL', 'faL', 'haL', LM.armL, _wpL, pro ? _pole.set(POLE.L.x - 0.45 * PR, th != null && th > 0.8 && th < 1.35 ? 0.2 : POLE.L.y - 0.25 * PR, POLE.L.z) : _pole.set(0.6, th != null && th > 0.8 && th < 1.35 ? 0.2 : -0.9, -0.1), _wqL);
    if (rig.gw != null) gw = Math.min(gw, rig.gw); gw *= 1 - AE; if (seq === 'shell') gw = rl < 0.06 || rl > 0.92 ? gw : 0; rig.trT = (rig.trT ?? 9) + dt; rig.trg = damp(rig.trg || 0, rig.trT < 0.32 && !sprint ? 1 : 0, rig.trT < 0.32 ? 45 : 12, dt); // 검지는 쏠 때만 방아쇠로
    if (SG && rig.HR.F && rig.HL.F) { fingerPose(rig.HR, SG.R, (1 - AE) * cl((cr - 0.35) / 0.65, 0, 1), cr, rig.trg); fingerPose(rig.HL, SG.L, gw, cu, 0, SG.M, rl != null && seq !== 'shell' ? rig.gm : 0); } else { curl(rig.HR, cr, true); curl(rig.HL, cu); } hold(rig, o.gun, prop, _wpL, _wqL); armSave(rig, _wpL, _wqL, _wp, _wq);
  } else if (o.hands === 'up' || o.hands === 'tied') {
    mp(B.hips, root, _hpp); mp(B.head, root, _hdp);
    for (const [k, sg, H, P] of [['L', 1, rig.HL, LM.armL], ['R', -1, rig.HR, LM.armR]]) {
      const T1 = o.hands === 'tied' ? 1 : (k === 'L' ? o.hL : o.hR) || 0, up = T1 < 0.5; _pole.set(sg, 0.0, 0.1);
      if (T1 < 1) { _wp.copy(_hdp).add(_k.set(sg * 0.1, 0.07, -0.05)); basis(_hf.set(-sg * 0.8, 0.35, -0.4), _hn.set(-sg * 0.5, -0.2, 0.7), _wq); if (o.hi > 0) { _k.copy(_hdp); _k.x += sg * 0.33; _k.y += 0.16; _k.z += 0.1; _wp.lerp(_k, sm(o.hi)); basis(_hf.set(sg * 0.12, 1, 0.05), _hn.set(0, 0, 1), _tq); slq(_wq, _tq, sm(o.hi)); _wq.copy(_tq); } } // 두 손 높이 → 뒤통수 깍지
      if (T1 > 0) { _tp.copy(_hpp).add(_k.set(sg * 0.045, 0.1, -0.2).applyQuaternion(_dh)); basis(_hf.set(-sg * 0.45, -0.85, 0), _hn.set(0, 0, -1), _tq); if (T1 >= 1) { _wp.copy(_tp); _wq.copy(_tq); } else { _wp.lerp(_tp, T1); const a = Math.sin(T1 * PI); _wp.x += sg * 0.2 * a; _wp.z -= 0.06 * a; slq(_wq, _tq, T1); _wq.copy(_tq); } _pole.lerp(_k.set(sg * 0.8, 0.1, -0.7), T1); } // 붙잡힌 팔이 옆으로 돌아 등 뒤로
      _wq.multiply(H.inv).multiply(R.q['ha' + k]); armEase(rig, k, _wp, _wq, dt, T1 > 0 && T1 < 1 ? 26 : 9); ik(rig, 'ua' + k, 'fa' + k, 'ha' + k, P, _wp, _pole, _wq); curl(H, up ? 0.35 - 0.25 * (o.hi || 0) : 0.6);
    }
  } else { // 맨손: 팔을 자연스럽게 내리고 걸음에 맞춰 흔든다
    for (const [k, sg, H, P] of [['L', 1, rig.HL, LM.armL], ['R', -1, rig.HR, LM.armR]]) { mp(B['ua' + k], root, _e); const sw = -sg * Math.cos(rig.ph * 2 * PI) * 0.28 * M; _wp.copy(_e).add(_k.set(sg * 0.07, -(P.l1 + P.l2) * 0.95, 0.07 + sw)); basis(_hf.set(0, -1, 0.15 + sw), _hn.set(-sg, 0, 0), _wq); if (o.hands === 'rub') { mp(B.chest, root, _chp); const r = Math.sin(rig.t * 6.5) * 0.025; _wp.set(_chp.x + sg * (0.035 + (sg > 0 ? r : -r)), _chp.y - 0.16, _chp.z + 0.3 + sg * 0.03); basis(_hf.set(-sg * 0.85, 0.3, 0.25), _hn.set(-sg * 0.1, sg > 0 ? -0.8 : 0.8, -0.4), _wq); } /* 풀려난 손목을 문지른다 */ _wq.multiply(H.inv).multiply(R.q['ha' + k]); armEase(rig, k, _wp, _wq, dt, 7); ik(rig, 'ua' + k, 'fa' + k, 'ha' + k, P, _wp, _pole.set(sg * 0.3, 0, -1), _wq); curl(H, 0.35); }
  }
}
export const RH_ = { mp, mq, setMQ };
export function rigHit(rig, a, k = 1) { rig.hitA = a ?? Math.random() * 6.28; reelHit(rig.reel, rig.hitA, k); }
// 내가 맞았을 때: 쓰러지는 방향 기록 없이 몸만 조금 흔들린다 (조작·조준 그대로)
export function rigNudge(rig, a, k) { reelHit(rig.reel, a, k); }
export function rigDuck(rig, a, k) { reelDuck(rig.reel, a, k); } // 폭발에 움츠림
import { share } from './mem_free.js'; share(() => [bangG, wrapG, knG]); /* 한 번 만들어 계속 쓰는 것(판이 끝나도 풀지 않는다) */
