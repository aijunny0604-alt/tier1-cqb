// 총기 작동부: 실물 모델에서 노리쇠·장전손잡이·슬라이드·펌프를 덩어리째 떼어 내 움직인다.
// 상자는 총 좌표(x 왼쪽+, y 위, z 총구) mm: [x0,x1,y0,y1,z0,z1] — 부품 덩어리의 크기와 일치하는 것만 고른다
import * as THREE from 'three';
import { KMASS, KHOLD, KMZR, KGASJ, KGUN } from './gunkit.js';

// tb·tc: 노리쇠·장전손잡이가 움직이는 거리(m), cy: 한 발 왕복 시간(초), open: 마지막 발에서 열린 채 멈춤, rack: 재장전 때 손으로 당기는 총
export const ACT = {
  mk18: { ch: [[-41, 41, 139, 150, -48, -17], [-15, 15, 137, 153, -37, -4]], cover: [[-22, -7, 97, 127, 80, 186]], hinge: [-0.0205, 0.0985], tb: 0.062, tc: 0.065, cy: 0.062, open: 1 },
  hk416: { bolt: [[-14, 13, 94, 121, 71, 167], [-11, 14, 109, 127, 115, 151]], ch: [[-22, 22, 127, 138, -36, -23], [9, 31, 128, 137, -33, -2]], tb: 0.066, tc: 0.065, cy: 0.066, open: 1 },
  marsl: { bolt: [[-10, 12, 108, 130, 57, 156]], ch: [[-29, 31, 135, 144, -30, 51], [-28, -6, 137, 141, -27, -9], [9, 30, 137, 141, -27, -9], [-31, -16, 136, 145, -14, -6], [19, 34, 136, 145, -14, -6]], tb: 0.06, tc: 0.065, cy: 0.066, open: 1 },
  mpx: { bolt: [[-10, 10, 72, 87, 87, 157]], ch: [[4, 32, 85, 93, -47, -26], [-31, -3, 85, 93, -47, -26]], tb: 0.045, tc: 0.055, cy: 0.056, open: 1 },
  m1014: { bolt: [[-5, 3, 78, 104, 129, 208], [-29, -1, 78, 89, 179, 190]], tb: 0.07, cy: 0.09, open: 1 },
  ak: { bolt: [[-29, 9, 109, 129, 111, 206]], tb: 0.085, cy: 0.078, rack: 1 },
  ak74m: { tb: 0.085, cy: 0.076, rack: 1 }, ak105: { tb: 0.085, cy: 0.074, rack: 1 }, ak12: { tb: 0.085, cy: 0.074, rack: 1 }, aksu: { tb: 0.08, cy: 0.07, rack: 1 },
  mp7: { ch: [[-20, 8, 95, 113, -148, -138]], tb: 0.04, tc: 0.055, cy: 0.05, open: 1, rack: 1 },
  uzi: { ch: [[-12, 9, 111, 133, 103, 124]], bolt: [[-17, 16, 81, 107, -17, 107]], tb: 0.05, tc: 0.07, cy: 0.075, rack: 1 },
  g19: { bolt: [[-11, 12, 57, 89, -31, 156], [-8, 8, 68, 83, -31, -21], [-8, 9, 88, 93, -23, -17], [-2, 2, 88, 94, 145, 152], [-11, -9, 81, 85, 34, 44], [-11, -10, 80, 85, 31, 34]], tb: 0.041, cy: 0.07, open: 1, rack: 1 },
  m870: { bolt: [[-15, 11, 99, 123, 109, 188], [-14, -9, 109, 112, 181, 193]], pump: [[-21, 21, 58, 105, 304, 479]], tb: 0.08, cy: 0 },
};
const KIND = ['bolt', 'ch', 'cover', 'pump'];

// 도형을 이어진 덩어리로 나눠 상자와 맞는 것만 떼어 낸다. toGun = 도형 → 총 좌표 행렬. 결과 { rest, bolt, ch, … }
export function splitGeo(g, wid, toGun) {
  const A = ACT[wid]; if (!A) return null; const p = g.attributes.position, n = p.count, ix = g.index ? g.index.array : Uint32Array.from({ length: n }, (_, i) => i), P = new Float32Array(n * 3), id = new Int32Array(n), key = new Map(), v = new THREE.Vector3();
  for (let i = 0; i < n; i++) { v.fromBufferAttribute(p, i).applyMatrix4(toGun); P[i * 3] = v.x; P[i * 3 + 1] = v.y; P[i * 3 + 2] = v.z; const k = ((Math.round(v.x * 2e4) + 32768) * 65536 + Math.round(v.y * 2e4) + 32768) * 65536 + Math.round(v.z * 2e4) + 32768, q = key.get(k); if (q === undefined) { key.set(k, i); id[i] = i; } else id[i] = q; }
  const f = (a) => { while (id[a] !== a) { id[a] = id[id[a]]; a = id[a]; } return a; }; for (let i = 0; i < ix.length; i += 3) { const a = f(ix[i]); id[f(ix[i + 1])] = a; id[f(ix[i + 2])] = f(a); }
  const B = new Map(); for (let t = 0; t < ix.length; t++) { const i = ix[t], r = f(i); let b = B.get(r); if (!b) B.set(r, b = [9, -9, 9, -9, 9, -9]); for (let k = 0; k < 3; k++) { const c = P[i * 3 + k]; if (c < b[k * 2]) b[k * 2] = c; if (c > b[k * 2 + 1]) b[k * 2 + 1] = c; } }
  const L = new Map(); let any = false; for (const [r, b] of B) for (const k of KIND) if ((A[k] || []).some((q) => q.every((c, i) => Math.abs(c / 1000 - b[i]) < 0.0022))) { L.set(r, k); any = true; }
  if (!any) return null; const I = { rest: [] }; for (let i = 0; i < ix.length; i += 3) { const k = L.get(f(ix[i])) || 'rest'; (I[k] || (I[k] = [])).push(ix[i], ix[i + 1], ix[i + 2]); }
  const out = {}; for (const k in I) { const q = new THREE.BufferGeometry(); for (const a in g.attributes) q.setAttribute(a, g.attributes[a]); q.setIndex(n > 65535 ? new THREE.Uint32BufferAttribute(I[k], 1) : new THREE.Uint16BufferAttribute(I[k], 1)); q.boundingSphere = g.boundingSphere; q.boundingBox = g.boundingBox; out[k] = q; } return out;
}
const _m = new THREE.Matrix4(), _r = new THREE.Matrix4(), _z = new THREE.Vector3();
// 떼어 낸 메시를 등록한다. pm = 메시의 부모 → 총 좌표 행렬
export function addPiece(ud, o, k, pm) { o.updateMatrix(); o.matrixAutoUpdate = false; const inv = pm.clone().invert(); _z.set(0, 0, 0).applyMatrix4(inv); const d = new THREE.Vector3(0, 0, -1).applyMatrix4(inv).sub(_z); (ud.act || (ud.act = [])).push({ o, k, m0: o.matrix.clone(), d, pm: pm.clone(), inv, x: 0 }); }
export function splitScene(root, wid) { // 한 덩어리로 된 실사 모델(원본 좌표 x 총구): 작동부를 형제 메시로 떼어 낸다
  if (root.userData.actDone || !ACT[wid]) return; root.userData.actDone = true; root.updateMatrixWorld(true); const R = new THREE.Matrix4().makeRotationY(-Math.PI / 2), inv = root.matrixWorld.clone().invert(), ms = []; root.traverse((o) => { if (o.isMesh && o.name !== 'MAG') ms.push(o); });
  for (const o of ms) { const S = splitGeo(o.geometry, wid, R.clone().multiply(inv).multiply(o.matrixWorld)); if (!S) continue; for (const k of KIND) if (S[k]) { const m = new THREE.Mesh(S[k], o.material); m.name = 'ACT_' + k; m.castShadow = m.receiveShadow = true; m.position.copy(o.position); m.quaternion.copy(o.quaternion); m.scale.copy(o.scale); o.parent.add(m); } o.geometry = S.rest; }
}
const sm = (t) => { t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); };
export function actShot(ud) { const s = ud.as || (ud.as = { t: 9, b: 0, h: 0, cov: 0 }); s.t = 0; }
// h 손이 당긴 정도 0~1, lock 열린 채 멈춤, pump 펌프 위치 0~1
export function updateAction(ud, wid, dt, h, lock, pump) {
  const P = ud.act, A = ACT[wid]; if (!P || !A) return; const s = ud.as || (ud.as = { t: 9, b: 0, h: 0, cov: 0 });
  // 발사 왕복: 앞 35%는 가스압으로 빠르게 뒤로, 나머지는 복좌 용수철로 전진
  let c = 0; if (A.cy && s.t < A.cy) { const x = s.t / A.cy; c = x < 0.35 ? Math.sin((x / 0.35) * Math.PI / 2) : 1 - ((x - 0.35) / 0.65) ** 2; } s.t += dt; if (dt > 0 && s.t - dt === 0) c = Math.max(c, 0.75);
  s.h = h > s.h ? h : Math.max(h, s.h - dt / 0.035); const want = Math.max(c, lock ? 1 : 0, s.h, A.cy ? 0 : pump); s.b = want > s.b ? want : Math.max(want, s.b - dt / 0.03); if (s.b > 0.3) s.cov = Math.min(1, s.cov + dt / 0.06);
  for (const q of P) { const x = q.k === 'bolt' ? s.b * A.tb : q.k === 'ch' ? s.h * (A.tc || A.tb) : q.k === 'pump' ? pump * 0.085 : s.cov; if (Math.abs(x - q.x) < 1e-5) continue; q.x = x;
    if (q.k === 'cover') { _m.makeTranslation(A.hinge[0], A.hinge[1], 0).multiply(_r.makeRotationZ(2.5 * sm(x))).multiply(_r.makeTranslation(-A.hinge[0], -A.hinge[1], 0)); q.o.matrix.copy(q.inv).multiply(_m).multiply(q.pm).multiply(q.m0); }
    else { q.o.matrix.copy(q.m0); q.o.matrix.elements[12] += q.d.x * x; q.o.matrix.elements[13] += q.d.y * x; q.o.matrix.elements[14] += q.d.z * x; }
    q.o.matrixWorldNeedsUpdate = true; }
}

// ───── 반동 ─────
// J 사수가 받는 운동량(N·s: 탄두+화약가스), m 총 무게(kg, 장전), h 총열이 견착점보다 높은 정도(m), I 총이 들리는 데 대한 관성(kg·m², 손·팔 포함)
const GUN = {
  mk18: [5.2, 3.4, 0.036, 0.17], hk416: [5.0, 4.0, 0.034, 0.2], marsl: [5.5, 3.9, 0.034, 0.22], mpx: [3.2, 3.0, 0.034, 0.13], mp7: [2.6, 2.2, 0.034, 0.1], uzi: [3.3, 4.0, 0.045, 0.13], ak: [7.7, 4.1, 0.052, 0.2],
  m870: [15.8, 3.8, 0.048, 0.25], m1014: [13.6, 4.2, 0.045, 0.27], g19: [3.3, 0.85, 0.046, 0.0135],
};
const MZ = { comp: [0.84, 0.05, 0.58, 1], suppk: [0.95, 0.33, 0.94, 1.2], supp: [0.93, 0.5, 0.92, 1.35] }; // 총구 장치: 운동량 배수, 무게, 들림 배수, 관성 배수
const MASS = { optic: { reddot: 0.14, holo: 0.3, holo3: 0.62, x25: 0.45, lpvo: 0.65 }, stock: { prs: 0.45, dd: 0.1, slim: -0.12 }, mag: { ext: 0.28 }, laser: { laser: 0.2, light: 0.13, combo: 0.33 }, hg: { ris: 0.12, mlok: -0.12 } };
const HOLD = { grip: { vert: 1.22, angle: 1.1 }, stock: { sopmod: 1.08, prs: 1.12, dd: 1.06 }, pgrip: { ergo: 1.05, dd: 1.03 } }; // 버티는 힘
Object.assign(GUN, KGUN); Object.assign(MZ, KMZR); for (const [A, B] of [[MASS, KMASS], [HOLD, KHOLD]]) for (const k in B) A[k] = { ...(A[k] || {}), ...B[k] };
// 부품을 겹칠수록 덜 준다: 아무리 겹쳐도 순정 반동의 58% 밑으로는 내려가지 않는다. 늘어나는 쪽은 그대로
const CUT = 0.42, BASE = {}, force = (c) => (c.v * 6 + c.up * (c.pistol ? 2.5 : 8)) / Math.sqrt(c.hold);
export function recoilOf(w) {
  if (w.rc) return w.rc; const c = rawRecoil(w), b = BASE[w.id] || (BASE[w.id] = force(rawRecoil({ id: w.id, mods: {} }))), q = 1 - force(c) / b;
  if (q > 0) { const k = (1 - CUT * (1 - Math.exp(-q / CUT))) / (1 - q); c.v *= k; c.up *= k; } return (w.rc = c);
}
function rawRecoil(w) { // 총·부착물로 정해지는 한 발의 충격
  const G = GUN[w.id] || GUN.mk18, M = w.mods || {}; let [J, m, h, I] = G, hold = 1, up = 1; const z = MZ[M.muzzle]; if (z) { J *= z[0]; m += z[1]; up *= z[2]; I *= z[3]; }
  for (const k in MASS) m += MASS[k][M[k]] || 0; for (const k in HOLD) hold *= HOLD[k][M[k]] || 1; J *= KGASJ[M.gas] || 1; I *= m / G[1];
  return { J, m, v: (J / (w.id === 'g19' ? m + 0.75 : m)) * 1.45, up: (J * h / I) * up * 1.45, hold, pistol: w.id === 'g19' }; // 1.45: 위에서 내려다보는 거리에서 보이도록 키운 값
}
export function recoilHit(R, c) { const a = Math.random() * 2 - 1; R.vz += c.v; R.vp += c.up * (0.88 + Math.random() * 0.24); R.vy += c.up * (0.12 + 0.34 * a); R.vr += c.up * (0.25 + 0.5 * a); R.c = c; }
export function recoilStep(R, dt) { // 어깨(뒤로 밀림)와 두 손(들림·좌우)이 용수철·감쇠기로 버틴다. 연사하면 덜 돌아온 채 다음 충격이 쌓인다
  if (Math.abs(R.z) + Math.abs(R.p) + Math.abs(R.vz) * 0.02 + Math.abs(R.vp) * 0.02 < 2e-4) { R.z = R.p = R.y = R.r = R.vz = R.vp = R.vy = R.vr = 0; return; }
  const c = R.c || { hold: 1 }, H = Math.sqrt(c.hold), wz = (c.pistol ? 36 : 44) * H, wp = (c.pistol ? 30 : 24) * H, wy = 27 * H, n = Math.max(1, Math.ceil(dt * 300)), h = dt / n;
  for (let i = 0; i < n; i++) { R.vz += (-wz * wz * R.z - 1.05 * wz * R.vz) * h; R.z += R.vz * h; R.vp += (-wp * wp * R.p - 0.95 * wp * R.vp) * h; R.p += R.vp * h; R.vy += (-wy * wy * R.y - 1.1 * wy * R.vy) * h; R.y += R.vy * h; R.vr += (-900 * R.r - 34 * R.vr) * h; R.r += R.vr * h; }
  if (R.z > 0.085) { R.z = 0.085; if (R.vz > 0) R.vz *= 0.3; } if (R.p > 0.42) { R.p = 0.42; if (R.vp > 0) R.vp *= 0.3; }
}
export const newRecoil = () => ({ z: 0, p: 0, y: 0, r: 0, vz: 0, vp: 0, vy: 0, vr: 0, c: null });
