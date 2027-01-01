// 자세 이어 붙이기: 목표가 한순간에 뛰면 뛴 만큼을 어긋남으로 떠안고 짧게 풀어 준다. 평소에는 아무것도 늦추지 않는다
import * as THREE from 'three';
const v3 = () => new THREE.Vector3(), qt = () => new THREE.Quaternion(), ID = qt(), _q = qt(), _p = v3(), _a = v3(), _b = v3();
const cl = (v, a, b) => Math.max(a, Math.min(b, v));
/* 총·손목처럼 자리와 방향이 있는 목표. key 마다 상태를 하나씩 두고, 물건이 바뀌면(id) 새로 시작한다 */
export function glide(rig, key, P, Q, dt, id, dp = 0.03, da = 0.14, k = 17) {
  const G = rig.gld || (rig.gld = {}), s = G[key] || (G[key] = { p: v3(), q: qt(), op: v3(), oq: qt(), lp: v3(), lq: qt(), v: v3(), g: 0, id: null, n: -9 }), n = rig.fn;
  if (s.id !== id || s.n < n - 1) { s.id = id; s.op.set(0, 0, 0); s.oq.copy(ID); s.v.set(0, 0, 0); s.g = 0; } else {
    const h = Math.max(1, dt * 60), r = Math.max(0.2, dt * 60); /* h: 뛴 것을 가려내는 문턱, r: 화면 박자와 상관없이 초당 같은 빠르기로 푸는 몫 */ _p.copy(P).sub(s.p); if (_a.copy(_p).sub(s.v).length() > dp * h) { s.op.copy(s.lp).add(s.v.clampLength(0, 0.05 * r)).sub(P); s.v.set(0, 0, 0); } else s.v.copy(_p); const g = s.q.angleTo(Q); if (Math.abs(g - s.g) > da * h) { s.oq.copy(s.lq).multiply(_q.copy(Q).invert()); s.g = 0; } else s.g = g; // 빠른 것과 뛴 것을 가른다: 속도가 한순간에 바뀔 때만 뛴 것으로 본다
    const e = Math.exp(-k * dt), l = s.op.length(); if (l > 1e-4) { s.op.multiplyScalar(Math.max(e, 1 - (0.075 * r) / l)); } const w = Math.abs(s.oq.w); if (w < 0.999999) { const a = 2 * Math.acos(Math.min(1, w)); s.oq.slerp(ID, Math.min(1 - e, (0.33 * r) / a)); } }
  s.p.copy(P); s.q.copy(Q); s.n = n; P.add(s.op); Q.premultiply(s.oq); s.lp.copy(P); s.lq.copy(Q);
}
/* 무릎·팔꿈치가 향하는 쪽: 축 둘레로 갑자기 뒤집히지 않게 한 번에 도는 각을 묶는다. pl 은 n 에 수직인 단위 벡터 */
export function swivel(rig, key, n, pl, max) {
  const G = rig.swv || (rig.swv = {}), s = G[key] || (G[key] = { v: v3(), n: -9 }); if (s.n >= rig.fn - 1) { _a.copy(s.v).addScaledVector(n, -n.dot(s.v)); if (_a.lengthSq() > 0.04) { _a.normalize(); const c = cl(_a.dot(pl), -1, 1), a = Math.acos(c), m = max * rig.dts; if (a > m) { _b.crossVectors(n, _a); const sg = _b.dot(pl) >= 0 ? 1 : -1; pl.copy(_a).multiplyScalar(Math.cos(m)).addScaledVector(_b, sg * Math.sin(m)); } } } s.v.copy(pl); s.n = rig.fn;
}
/* 아래팔 비틀림: 반 바퀴를 넘나들 때 반대쪽으로 튀지 않게 이어 센다 */
export function untwist(rig, key, a) {
  const G = rig.twa || (rig.twa = {}), s = G[key] || (G[key] = { a: 0, n: -9 }); if (s.n < rig.fn - 1) s.a = a; else { const T = Math.PI * 2; let b = a + T * Math.round((s.a - a) / T); if (Math.abs(b) > 4) b = a; const m = 0.3 * rig.dts; s.a += cl(b - s.a, -m, m); } s.n = rig.fn; return s.a;
}
/* 마지막 안전망: 팔·몸통 관절이 한 프레임(1/60초)에 도는 각을 묶는다 */
const LEG = ['thL', 'caL', 'ftL', 'thR', 'caR', 'ftR'], ARM = ['spine', 'spine1', 'chest', 'neck', 'head', 'clL', 'clR', 'uaL', 'uaR', 'faL', 'faR', 'haL', 'haR'];
export function limit(rig) { turn(rig, ARM, 0.38 * rig.dts); turn(rig, LEG, 0.42 * rig.dts); }
function turn(rig, ks, m) {
  const L = rig.lim || (rig.lim = {}); for (const k of ks) { const b = rig.B[k]; if (!b) continue; const s = L[k]; if (!s) { L[k] = { q: b.quaternion.clone(), n: rig.fn }; continue; } if (s.n === rig.fn - 1) { const a = s.q.angleTo(b.quaternion); if (a > m) { _q.copy(b.quaternion); b.quaternion.copy(s.q).slerp(_q, m / a); } } s.q.copy(b.quaternion); s.n = rig.fn; }
}
