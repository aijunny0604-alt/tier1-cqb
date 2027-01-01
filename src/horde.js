// 군중 렌더러: 모캡(100STYLE, CC BY 4.0)·물리 쓰러짐을 텍스처에 구워 두고 GPU에서 뼈대를 움직인다.
// 한 몸 종류당 그리기 몇 번으로 백 명 넘게 그린다. 인스턴스마다 옷·머리색·때가 다르다
import * as THREE from 'three';
import Z from './zmo.json';
import { NAMES, RH_ } from './rig.js';
import { ragStart, ragStep } from './ragdoll.js';
import { makeChar } from './assets.js';
import { wear, fitSteps } from './outfit.js';
import { runNow } from './entry.js';
import { fabric } from './fabric.js';
import { injectGI } from './gi.js';
import { lodify } from './lod.js';
const { mq, mp, setMQ } = RH_, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), PI = Math.PI;
const BN = ['hips', 'spine', 'spine1', 'chest', 'neck', 'head', 'clL', 'uaL', 'faL', 'haL', 'clR', 'uaR', 'faR', 'haR', 'thL', 'caL', 'ftL', 'thR', 'caR', 'ftR'], NB = BN.length;
const SRC = { hips: 'Hips', spine1: 'Chest2', chest: 'Chest4', neck: 'Neck', head: 'Head', clL: 'LeftCollar', clR: 'RightCollar', uaL: 'LeftShoulder', uaR: 'RightShoulder', faL: 'LeftElbow', faR: 'RightElbow', haL: 'LeftWrist', haR: 'RightWrist', thL: 'LeftHip', thR: 'RightHip', caL: 'LeftKnee', caR: 'RightKnee', ftL: 'LeftAnkle', ftR: 'RightAnkle' };
const TDIR = { uaL: [1, 0, 0], faL: [1, 0, 0], uaR: [-1, 0, 0], faR: [-1, 0, 0], thL: [0, -1, 0], caL: [0, -1, 0], thR: [0, -1, 0], caR: [0, -1, 0] }, KID = { uaL: 'faL', faL: 'haL', uaR: 'faR', faR: 'haR', thL: 'caL', caL: 'ftL', thR: 'caR', caR: 'ftR' };
export const CLIP = {}; // 이름 → { r0 첫 줄, n 줄 수, fps, loop, v 원래 이동 속도 }
const FPS = 20, FALL_N = 46, FALLS = [[0, 2.8], [PI, 2.8], [PI / 2, 2.8], [-PI / 2, 2.8], [PI, 6.2], [0, 6.2]];

// ── 굽기: 자세마다 관절 위치 + 회전 변화량을 한 줄에 쓴다 ──
function* bake(ch) {
  const root = ch.root, B = {}; root.position.set(0, 0, 0); root.rotation.set(0, 0, 0); root.traverse((o) => { if (o.isBone) for (const k in NAMES) if (!B[k] && NAMES[k].includes(o.name)) B[k] = o; }); root.updateWorldMatrix(true, true);
  const names = BN.map((k) => (B[k] ? k : 'spine')), R = { q: {}, p: {} }; for (const k in B) { R.q[k] = mq(B[k], root, Q()); R.p[k] = mp(B[k], root, V()); }
  const T = {}; for (const k in B) { T[k] = R.q[k].clone(); if (KID[k]) T[k].premultiply(Q().setFromUnitVectors(R.p[KID[k]].clone().sub(R.p[k]).normalize(), V(...TDIR[k]))); } // 기준 자세를 T자로
  for (const [h, f] of [['haL', 'faL'], ['haR', 'faR']]) T[h] = T[f].clone().multiply(R.q[f].clone().invert()).multiply(R.q[h]);
  const legS = R.p.hips.y, legM = 0.965, k0 = legS / legM, L0 = {}; for (const k in B) L0[k] = B[k].position.clone();
  const rows = [], q = Q(), q2 = Q(), v = V(), g = {}, put = () => { const r = new Float32Array(NB * 8); names.forEach((k, i) => { mq(B[k], root, q).multiply(q2.copy(R.q[k]).invert()); mp(B[k], root, v); r.set([q.x, q.y, q.z, q.w, v.x, v.y, v.z, 1], i * 8); }); rows.push(r); };
  const hipTo = (x, y, z) => B.hips.position.copy(B.hips.parent.worldToLocal(root.localToWorld(v.set(x, y, z))));
  const load = (c, f) => { for (const k in SRC) if (B[k]) g[k] = (g[k] || Q()).fromArray(c.q[SRC[k]], f * 4).normalize(); if (B.spine) g.spine = (g.spine || Q()).copy(g.hips).slerp(g.spine1 || g.chest, 0.5); }, apply = (H) => { hipTo(H[0], H[1], H[2]); for (const k of BN) if (B[k]) setMQ(B[k], root, q.copy(g[k]).multiply(T[k])); };
  const hp = (c, f) => [c.p.Hips[f * 3] * k0, c.p.Hips[f * 3 + 1] * k0, c.p.Hips[f * 3 + 2] * k0], E = new THREE.Euler(), d = V(), W = 2 * PI, sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, tq = Q(), aq = Q();
  // 감염자다운 상체: hu 굽은 등, tw 비틀림, ro 기운 몸, hx/hy/hz 꺾인 목, L/R = 팔 [위팔 방향, 아래팔 방향, 세기, 손목 꺾임]
  const turnG = (ks, x, y, z) => { tq.setFromEuler(E.set(x, y, z)); for (const k of ks) if (g[k]) g[k].premultiply(tq); }, UP = ['chest', 'neck', 'head', 'clL', 'clR', 'uaL', 'uaR', 'faL', 'faR', 'haL', 'haR'];
  const style = (m) => { const x = m.hu || 0, y = m.tw || 0, z = m.ro || 0; turnG(['spine', 'spine1', ...UP], x * 0.35, y * 0.35, z * 0.45); turnG(UP, x * 0.65, y * 0.65, z * 0.55); turnG(['neck', 'head'], (m.hx || 0) * 0.45, (m.hy || 0) * 0.4, (m.hz || 0) * 0.45); turnG(['head'], (m.hx || 0) * 0.55, (m.hy || 0) * 0.6, (m.hz || 0) * 0.55);
    for (const s of ['L', 'R']) { const A = m[s]; if (!A) continue; const sx = s === 'L' ? 1 : -1, [u, f, w, wr = 0.5] = A; aq.setFromUnitVectors(V(sx, 0, 0), d.set(u[0] * sx, u[1], u[2]).normalize()); g['ua' + s].slerp(aq, w); aq.setFromUnitVectors(V(sx, 0, 0), d.set(f[0] * sx, f[1], f[2]).normalize()); g['fa' + s].slerp(aq, w); g['ha' + s].slerp(tq.setFromEuler(E.set(wr, 0, 0)).multiply(aq), w); }
    if (m.px) turnG(['hips'], m.px, 0, 0); if (m.lg) for (const s of ['L', 'R']) { const [a, b] = m.lg[s]; aq.setFromUnitVectors(V(0, -1, 0), d.set(s === 'L' ? 0.1 : -0.1, a[0], a[1]).normalize()); g['th' + s].slerp(aq, m.lw); aq.setFromUnitVectors(V(0, -1, 0), d.set(0, b[0], b[1]).normalize()); g['ca' + s].slerp(aq, m.lw); g['ft' + s].slerp(aq, m.lw * 0.8); } };
  const S_ = (t, k = 1, o = 0) => Math.sin(W * (k * t + o)), jerk = (t, at, w = 0.05) => Math.exp(-((((t - at + 1.5) % 1 - 0.5) / w) ** 2)); // 반복 구간에서 이어지는 흔들림 · 순간 경련
  const put0 = (n, c, o, fn, rep = 1) => { const N = c.n * rep; CLIP[n] = { r0: rows.length, n: N, fps: FPS, loop: 1, v: c.v * k0, ...o }; for (let f = 0; f < N; f++) { load(c, f % c.n); const h = hp(c, f % c.n), m = fn && fn(f / N, h); if (m) style(m); apply(h); put(); } };
  const Fw = [0.22, -0.12, 1], Fu = [-0.02, 0.18, 1], Dn = [0.16, -1, 0.12], Df = [0.02, -0.92, 0.34];
  const WK = [
    (t) => ({ hu: 0.16, ro: 0.06 * S_(t, 2), hz: 0.3 + 0.08 * S_(t, 3) + 0.25 * jerk(t, 0.6), hx: -0.12 }), // 목이 한쪽으로 꺾인 채 두 팔을 뻗음
    (t) => ({ hu: 0.3, tw: 0.14 * S_(t, 1), hz: -0.22, hx: -0.3 + 0.1 * S_(t, 4), R: [Dn, Df, 0.85, 0.7] }), // 굽은 등, 한 팔은 축 처짐
    (t) => ({ hu: 0.08, ro: -0.1, hx: 0.34 + 0.1 * S_(t, 2), hz: 0.12 * S_(t, 1), hy: 0.25 * S_(t, 1, 0.3), L: [Fw, Fu, 0.35] }), // 고개를 떨군 채 비척거림
    (t) => ({ hu: 0.34, ro: 0.14, hz: -0.34, hx: -0.34, L: [Dn, Df, 0.8, 0.8], R: [[0.15, -0.05 + 0.1 * S_(t, 2), 1], [-0.1, 0.25, 1], 0.9, 0.9] }), // 왼다리를 끌며 한 손을 뻗음
    (t) => ({ hu: 0.26, ro: -0.16, hz: 0.38, hx: -0.2 + 0.3 * jerk(t, 0.3, 0.07), R: [Dn, Df, 0.75, 0.8], L: [[0.3, -0.25, 1], [-0.1, 0.1 + 0.12 * S_(t, 2), 1], 0.8, 0.9] }), // 오른다리를 끎
    (t) => ({ hu: 0.42, tw: 0.2, hx: -0.5, hz: 0.16 * S_(t, 1), L: [[0.25, -0.75, 0.75], [0, -0.35, 1], 0.7, 1], R: [[0.3, -0.85, 0.5], [0, -0.55, 0.9], 0.7, 1] }), // 절뚝이며 바닥으로 숙인 채 노려봄
    (t) => ({ hu: 0.12, ro: 0.1 * S_(t, 1), hx: 0.2 * S_(t, 1, 0.2), hz: 0.34 * S_(t, 1), L: [Dn, Df, 0.45, 0.6], R: [Dn, Df, 0.45, 0.6] }), // 휘청휘청
    (t) => ({ hu: 0.22, ro: 0.08 * S_(t, 1), hz: -0.28 + 0.2 * jerk(t, 0.45), hx: -0.3, L: [Fw, Fu, 0.85, 0.8], R: [[0.3, -0.3, 1], [0, 0, 1], 0.75, 0.9] })]; // 비틀대며 두 팔을 뻗음
  yield; for (const [i, c] of Z.walk.entries()) { put0('walk' + i, c, null, WK[i], c.n < 40 ? 2 : 1); yield; }
  const RN = [(t) => ({ hu: 0.3, hx: -0.34, hz: 0.12 * S_(t, 1), L: [[0.24, 0.02 + 0.12 * S_(t, 2), 1], [-0.05, 0.22, 1], 0.8, 0.7], R: [[0.24, 0.02 + 0.12 * S_(t, 2, 0.5), 1], [-0.05, 0.22, 1], 0.8, 0.7] }), // 두 팔을 앞으로 던지며 돌진
    (t) => ({ hu: 0.5, tw: 0.12 * S_(t, 2), hx: -0.62, hz: 0.2 }), // 몸을 앞으로 쏟으며 달림
    (t) => ({ hu: 0.22, tw: 0.3 * S_(t, 2), ro: 0.12, hx: -0.2, hz: -0.3, L: [[0.5, -0.5, -0.6], [0.2, -0.7, -0.5], 0.75, -0.3], R: [[0.2, 0.1, 1], [-0.1, 0.3, 1], 0.85, 0.8] }), // 한 팔은 뒤로 흘리고 한 손으로 움켜쥐려 함
    (t) => ({ hu: 0.36, ro: 0.1 * S_(t, 2), hx: -0.4, hy: 0.3 * S_(t, 1), L: [Dn, [0.1, -0.7, -0.5], 0.8, 0], R: [Dn, [0.1, -0.7, -0.5], 0.8, 0] })]; // 팔을 늘어뜨린 채 달림
  for (const [i, fn] of RN.entries()) { put0('run' + i, Z.run[i % 2], null, fn, 2); yield; }
  put0('idle', Z.idle[0], { v: 0 }, (t, h) => { h[0] += 0.03 * S_(t, 1); return { hu: 0.2, ro: 0.07 * S_(t, 1), hx: 0.3 + 0.08 * S_(t, 2), hz: 0.18 * S_(t, 1, 0.2), L: [Dn, Df, 0.8, 0.5], R: [Dn, Df, 0.8, 0.5] }; }); // 고개를 떨군 채 흔들흔들
  yield; put0('idle1', Z.idle[0], { v: 0 }, (t, h) => { h[0] -= 0.04 * S_(t, 1); return { hu: 0.05, ro: -0.12 - 0.04 * S_(t, 1), hz: 0.5 + 0.25 * jerk(t, 0.35, 0.03) - 0.2 * jerk(t, 0.41, 0.03), hx: -0.1, hy: 0.35 * S_(t, 1), L: [Dn, Df, 0.85, 0.7], R: [[0.2, -0.6, 0.8], [0, -0.1, 1], 0.6, 1.1] }; }); // 목을 꺾고 경련
  yield; put0('idle2', Z.idle[0], { v: 0 }, (t, h) => { h[1] -= 0.02; return { hu: 0.5 + 0.03 * S_(t, 2), tw: 0.22 * S_(t, 1), hx: 0.1, hz: -0.2, hy: 0.3 * S_(t, 1, 0.1), L: [[0.1, -1, 0.35], [0, -1, 0.3], 0.9, 0.4], R: [[0.1, -1, 0.35], [0, -1, 0.3], 0.9, 0.4] }; }); // 허리를 접고 두리번
  yield; const one = (n, N, fn) => { CLIP[n] = { r0: rows.length, n: N, fps: FPS, loop: 0, v: 0 }; for (let f = 0; f < N; f++) { const t = f / (N - 1), h = hp(Z.idle[0], 0); load(Z.idle[0], 0); const m = fn(t, h); style(m); apply(h); put(); } };
  // 공격: 두 팔 내려찍기 · 한 팔 후려치기(좌우) · 덮쳐 움켜쥐기
  const arm = (up, dn, bk) => [[0.3, -0.3 + 1.35 * up - 1.5 * dn, 0.95 - 0.35 * up * (1 - dn)], [-0.06, -0.1 + 1.25 * up - 1.6 * dn, 0.85 - 0.6 * up * (1 - dn)], 1 - 0.7 * bk, 0.6 - 0.9 * up * (1 - dn)];
  one('atk0', 20, (t, h) => { const up = sm(0, 0.32, t), dn = sm(0.4, 0.56, t), bk = sm(0.72, 1, t), k = 1 - bk; h[2] += (0.24 * dn - 0.06 * up * (1 - dn)) * k; h[1] -= 0.06 * dn * k; return { hu: 0.2 + (0.5 * dn - 0.32 * up * (1 - dn)) * k, hx: -0.3 - 0.2 * up * k, hz: 0.12, L: arm(up, dn, bk), R: arm(up, dn, bk) }; });
  for (const [n, sd] of [['atk1', 'R'], ['atk2', 'L']]) one(n, 20, (t, h) => { const sg = sd === 'R' ? 1 : -1, up = sm(0, 0.36, t), dn = sm(0.42, 0.6, t), bk = sm(0.74, 1, t), k = 1 - bk, o = sd === 'R' ? 'L' : 'R'; h[2] += 0.2 * dn * k; return { hu: 0.22 + 0.2 * dn * k, tw: sg * (-0.7 * up * (1 - dn) + 0.75 * dn) * k, hx: -0.25, hz: sg * 0.2, hy: sg * (0.4 * up * (1 - dn) - 0.3 * dn) * k, [sd]: [[1 - 0.55 * up - 0.9 * dn, 0.25 * up - 0.4 * dn, -0.35 * up + 1.2 * dn + 0.2], [0.8 - 1.9 * dn, 0.35 * up - 0.5 * dn, -0.2 * up + 1.1 * dn + 0.3], 1 - 0.7 * bk, 0.3], [o]: [Fw, Fu, 0.6, 0.9] }; });
  one('atk3', 20, (t, h) => { const go = sm(0.05, 0.5, t), bk = sm(0.72, 1, t), k = go * (1 - bk), q = 0.5 - 0.42 * sm(0.42, 0.6, t); h[2] += 0.32 * k; h[1] -= 0.05 * k; return { hu: 0.2 + 0.34 * k, hx: -0.35 - 0.15 * k, hz: 0.25 * S_(t, 3) * k, L: [[q, 0.05, 1], [q - 0.45, 0.18, 1], 0.9 - 0.4 * bk, 0.2], R: [[q, 0.05, 1], [q - 0.45, 0.18, 1], 0.9 - 0.4 * bk, 0.2] }; });
  // 담 넘기: 두 팔을 걸치고 배로 기어올라 앞으로 쏟아진 뒤 일어난다 (담 높이 0.9 기준, 높이 차이는 몸을 올려 맞춘다)
  { const K = (t, L) => { let i = 0; while (i < L.length - 2 && t > L[i + 1][0]) i++; const [a, u] = L[i], [b, w] = L[i + 1], e = sm(a, b, t); return Array.isArray(u) ? u.map((x, j) => x + (w[j] - x) * e) : u + (w - u) * e; };
    one('climb', 62, (t, h) => { h[1] = K(t, [[0, h[1]], [0.14, h[1] - 0.04], [0.34, 1.0], [0.5, 1.13], [0.6, 1.17], [0.69, 1.12], [0.78, 0.68], [0.85, 0.5], [1, h[1]]]); h[2] = 0; const px = K(t, [[0, 0], [0.14, 0.35], [0.34, 1.05], [0.5, 1.35], [0.66, 1.6], [0.77, 1.3], [0.86, 0.95], [1, 0]]), lw = Math.min(1, t / 0.2, (1 - t) / 0.12);
      const leg = (o) => { const u = Math.max(0, Math.min(1, t - o)); return [K(u, [[0.1, [-1, 0.05]], [0.24, [-0.75, 0.7]], [0.38, [-0.8, -0.6]], [0.52, [-0.2, -1]], [0.6, [0.12, -1]], [0.69, [0.12, -1]], [0.75, [-0.7, -0.5]], [0.8, [-0.6, 0.7]], [0.86, [-0.35, 0.9]], [1, [-1, 0.05]]]), K(u, [[0.1, [-1, -0.1]], [0.24, [-0.9, -0.5]], [0.38, [-0.85, -0.5]], [0.5, [-0.7, -0.7]], [0.58, [0.15, -1]], [0.67, [0.4, -1]], [0.74, [1, -0.1]], [0.79, [0.1, -1]], [0.84, [-0.8, -0.6]], [0.88, [-0.9, -0.45]], [1, [-1, -0.05]]])]; };
      const arm2 = (o) => { const u = t - o, a = K(u, [[0, [0.15, -0.9, 0.4]], [0.12, [0.2, -0.35, 0.9]], [0.24, [0.3, -0.75, 0.65]], [0.34, [0.35, -0.9, 0.45]], [0.5, [0.25, -1, 0.4]], [0.64, [0.2, -1, 0.5]], [0.8, [0.2, -1, 0.25]], [1, [0.16, -1, 0.12]]]), b = K(u, [[0, [0, -0.5, 1]], [0.12, [-0.05, -0.3, 1]], [0.24, [-0.2, -0.05, 1]], [0.34, [-0.2, -0.3, 1]], [0.5, [0, -0.95, 0.5]], [0.64, [0, -1, 0.6]], [0.8, [0, -1, 0.3]], [1, [0.02, -0.92, 0.34]]]); return [a, b, 0.95, u < 0.55 ? -0.2 : -0.9]; };
      return { hu: px * 0.92 + 0.15, px, hx: -0.25 - px * 0.35, hz: 0.18 * S_(t, 2), ro: 0.08 * S_(t, 2), L: arm2(0), R: arm2(0.05), lg: { L: leg(0), R: leg(0.06) }, lw }; }); }
  // 알아챔: 고개가 번쩍 들리고 팔이 올라온다
  one('wake', 16, (t, h) => { const a = sm(0.05, 0.3, t), b = sm(0.3, 0.8, t), j = Math.exp(-(((t - 0.34) / 0.07) ** 2)); h[1] += 0.015 * a; return { hu: 0.3 - 0.34 * a + 0.26 * b, hx: 0.35 - 0.8 * a + 0.2 * b, hz: 0.3 * j + 0.15, L: [Fw, Fu, b * 0.85, 0.7], R: [Fw, Fu, b * 0.7, 0.8] }; });
  // 피격: 맞은 쪽 어깨가 뒤로 젖혀지며 비틀 (정면 왼쪽·오른쪽·등)
  for (const [n, sg, bk0] of [['hit0', 1, 1], ['hit1', -1, 1], ['hit2', 0.4, -1]]) one(n, 11, (t, h) => { const a = sm(0, 0.16, t) * (1 - sm(0.3, 1, t)); h[2] -= 0.12 * a * bk0; h[1] -= 0.03 * a; return { hu: 0.2 - 0.62 * a * bk0, tw: 0.75 * sg * a, ro: 0.16 * sg * a, hx: -0.2 + (bk0 > 0 ? 0.5 : -0.6) * a, hz: -0.4 * sg * a, L: [[0.6 + 0.5 * a, 0.1 + 0.3 * a, 0.7 - 0.9 * a], [0.3, 0.3 * a, 1 - 0.6 * a], 0.75, 0.6 - a], R: [[0.6 + 0.5 * a, 0.1 + 0.2 * a, 0.7 - 0.7 * a], [0.3, 0.4 * a, 1 - 0.7 * a], 0.75, 0.6 - a] }; });
  // 쓰러짐: 걷던 자세에서 방향·힘별로 물리 계산을 한 번 돌려 기록한다
  yield; for (const [i, [a, F]] of FALLS.entries()) { const c = Z.walk[i % 3]; for (const k in B) B[k].position.copy(L0[k]); load(c, (i * 13) % c.n); style({ hu: 0.18, hx: -0.15 }); apply(hp(c, (i * 13) % c.n)); root.updateWorldMatrix(true, true); const rig = { B, root, hitA: a }, o = { yaw: 0, vx: 0, vz: 0.5, x: 0, z: 0, imp: F }; ragStart(rig, RH_, o); CLIP['fall' + i] = { r0: rows.length, n: FALL_N, fps: FPS, loop: 0, v: 0 }; for (let f = 0; f < FALL_N; f++) { put(); for (let s = 0; s < 3; s++) ragStep(rig, RH_, 1 / 60, o); if (f % 12 === 11) yield; } yield; }
  for (const k in B) { B[k].position.copy(L0[k]); setMQ(B[k], root, R.q[k]); }
  for (const k of BN) if (B[k]) setMQ(B[k], root, R.q[k]); root.updateWorldMatrix(true, true);
  const data = new Float32Array(rows.length * NB * 8); rows.forEach((r, i) => data.set(r, i * NB * 8)); const tex = new THREE.DataTexture(data, NB * 2, rows.length, THREE.RGBAFormat, THREE.FloatType); tex.needsUpdate = true;
  let lo = 9; for (let f = 0; f < CLIP.walk0.n; f++) for (const k of ['ftL', 'ftR']) lo = Math.min(lo, rows[CLIP.walk0.r0 + f][BN.indexOf(k) * 8 + 5]); lo += 0.028; // 디딘 발목의 높이
  { const fl = BN.indexOf('ftL') * 8, fr = BN.indexOf('ftR') * 8; for (const n in CLIP) { const c = CLIP[n]; if (!c.loop || !c.v || c.fv) continue; const raw = []; for (let f = 0; f < c.n; f++) { const a = rows[c.r0 + f], b = rows[c.r0 + ((f + 1) % c.n)], i = a[fl + 5] + b[fl + 5] < a[fr + 5] + b[fr + 5] ? fl : fr; { const v = (a[i + 6] - b[i + 6]) * c.fps; raw.push(a[i + 5] < lo && v > 0.55 * c.v ? v : 0.92 * c.v); } } c.fv = raw.map((x, f) => Math.max(0.6, Math.min(1.3, (raw[(f + c.n - 1) % c.n] + 2 * x + raw[(f + 1) % c.n]) / 4 / c.v)) * c.v); } } // 걷는 동작마다 디딘 발이 뒤로 가는 속도(프레임별): 실제 나아간 거리에 맞춰 돌리면 발이 바닥에서 밀리지 않는다
  // 형상: 기준 자세의 모델 공간 좌표로 펴고 뼈 번호를 20개로 줄인다
  const idx = new Map(); names.forEach((k, i) => { if (B[k] && !idx.has(B[k])) idx.set(B[k], i); }); const find = (b) => { for (let p = b; p; p = p.parent) if (idx.has(p)) return idx.get(p); return 0; }, parts = [], inv = root.matrixWorld.clone().invert();
  const SM = []; root.traverse((o) => { if (o.isSkinnedMesh) SM.push(o); }); for (const o of SM) { yield; o.updateWorldMatrix(true, false); o.skeleton.update(); const s = o.geometry, n = s.attributes.position.count, P = new Float32Array(n * 3), N = new Float32Array(n * 3), F = new Float32Array(n * 3), I = new Uint8Array(n * 4), W = new Float32Array(n * 4), m = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld), a = V(), b = V(), mp_ = o.skeleton.bones.map(find);
    for (let i = 0; i < n; i++) { if (i % 1500 === 1499) yield; o.getVertexPosition(i, a); a.applyMatrix4(m); a.toArray(P, i * 3); b.fromBufferAttribute(s.attributes.position, i).addScaledVector(d.fromBufferAttribute(s.attributes.normal, i), 0.01); o.applyBoneTransform(i, b); b.applyMatrix4(m).sub(a).normalize().toArray(N, i * 3); F[i * 3] = s.attributes.position.getX(i); F[i * 3 + 1] = s.attributes.position.getY(i); F[i * 3 + 2] = s.attributes.position.getZ(i);
      const w = {}; for (let k = 0; k < 4; k++) { const x = s.attributes.skinWeight.getComponent(i, k); if (x > 0) { const j = mp_[s.attributes.skinIndex.getComponent(i, k)]; w[j] = (w[j] || 0) + x; } } let t = 0; const e = Object.entries(w).sort((x, y) => y[1] - x[1]).slice(0, 4); for (const x of e) t += x[1]; e.forEach(([j, x], k) => { I[i * 4 + k] = +j; W[i * 4 + k] = x / t; }); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('aF', new THREE.BufferAttribute(F, 3)); if (s.attributes.uv) g.setAttribute('uv', s.attributes.uv); g.setAttribute('hI', new THREE.BufferAttribute(I, 4)); g.setAttribute('hW', new THREE.BufferAttribute(W, 4));
    const ix = s.index, cnt = s.userData.n0 || (ix ? ix.count : n); g.setIndex(ix ? Array.from(ix.array.slice(0, Math.min(cnt, s.drawRange.count === Infinity ? cnt : s.drawRange.count))) : Array.from({ length: n }, (_, i) => i)); parts.push({ geo: g, mat: o.userData.m0 || o.material, cl: !!o.userData.cl }); }
  return { lo, tex, parts, rest: names.map((k) => R.p[k].clone()) };
}
// ── 셰이더: 인스턴스별 두 동작을 섞어 뼈대를 적용 ──
const VSH = `uniform highp sampler2D hT; uniform vec3 hR[${NB}]; attribute vec4 hI, hW, iP, iQ; 
  vec3 hrot(vec4 q, vec3 v){ return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
  void hget(int b, vec4 r, out vec4 q, out vec3 p){ vec4 a = texelFetch(hT, ivec2(b * 2, int(r.x + .5)), 0), c = texelFetch(hT, ivec2(b * 2, int(r.y + .5)), 0); q = mix(a, dot(a, c) < 0. ? -c : c, r.z); p = mix(texelFetch(hT, ivec2(b * 2 + 1, int(r.x + .5)), 0).xyz, texelFetch(hT, ivec2(b * 2 + 1, int(r.y + .5)), 0).xyz, r.z); }
  void hskin(inout vec3 P, inout vec3 N){ vec3 v = vec3(0.), n = vec3(0.); for (int k = 0; k < 4; k++) { float w = hW[k]; if (w < .001) continue; int b = int(hI[k] + .5); vec4 q; vec3 p; hget(b, iP, q, p); if (iP.w > .001) { vec4 q2; vec3 p2; hget(b, iQ, q2, p2); q = mix(q, dot(q, q2) < 0. ? -q2 : q2, iP.w); p = mix(p, p2, iP.w); } q = normalize(q); v += w * (hrot(q, P - hR[b]) + p); n += w * hrot(q, N); } P = v; N = normalize(n); }`;
function hordeMat(src, U, kind) {
  const m = Object.assign(src.clone(), { roughness: 0.94, roughnessMap: null, metalness: 0, metalnessMap: null, normalMap: null, envMapIntensity: 0.22 }); const zero = V();
  if (kind === 'cloth') { m.onBeforeCompile = injectGI; m.color.set(0xffffff); m.map = null; m.side = THREE.DoubleSide; } else fabric(m, { weave: kind === 'zciv' ? 4 : kind === 'head' ? 2 : 1, fit: kind, u: { uTop2: { value: zero }, uLine: { value: zero }, uSkin: { value: 1 }, uFl: { value: new THREE.Vector4(0, 0, 1, 0) }, uOpen: { value: 0 }, uLn: { value: 0 } } });
  const base = m.onBeforeCompile, VR = 'varying vec3 vTop, vPant, vHair; varying vec4 vS;';
  m.onBeforeCompile = (sh) => { base(sh); Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('void main() {', `${VSH}\nattribute vec3 aF, iT, iB, iH; attribute vec4 iS; ${VR}\nvoid main() { vec3 hP = position, hN = normal; hskin(hP, hN); vTop = iT; vPant = iB; vHair = iH; vS = iS;`).replace('#include <beginnormal_vertex>', 'vec3 objectNormal = hN;').replace('#include <begin_vertex>', 'vec3 transformed = hP;').replace('vFp = position; vFn = normal;', 'vFp = aF; vFn = normal;')
      .replace('#include <skinnormal_vertex>', '').replace('vFm = normalMatrix;', 'vFm = normalMatrix * mat3(instanceMatrix);');
    let f = sh.fragmentShader.replace('uniform vec3 uTop, uTop2, uShirt, uPant, uLine;', '\n#define uTop vTop\n#define uPant vPant\n#define uShirt (vTop * .5 + .05)\nuniform vec3 uTop2, uLine;').replace('uniform vec3 uMask;', '\n#define uMask (vec3(.30, .225, .175) * vS.y)\n').replace('vec3(.33, .185, .118) * uSkin', 'vec3(.30, .225, .175) * vS.y').replace('fn3(vFp * vec3(7., 5., 7.) + 3.)', 'fn3(vFp * vec3(7., 5., 7.) + vS.x * 31.)');
    if (kind === 'cloth') f = f.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb = vTop * .92;');
    if (kind === 'head') f = f.replace('clamp(pow(max(l, 1e-4) / .012, .6), .45, 1.7)', 'clamp(pow(max(l, 1e-4) / .012, .3), .72, 1.25)').replace('c0 * uSkin * .85, sk);', `c0 * vec3(.92, .9, .86) * uSkin * .85, sk); fMk = 0.;
      { float cap = smoothstep(-.006, .006, vFp.y - 1.742 + vFp.z * .10 + (fn3(vFp * 60.) - .5) * .014) + smoothstep(.01, -.01, vFp.z + .012) * step(1.635, vFp.y); diffuseColor.rgb = mix(diffuseColor.rgb, vHair * (.55 + .9 * fn3(vFp * vec3(170., 60., 170.))), clamp(cap, 0., 1.)); }`);
    f = f.replace('#include <opaque_fragment>', '#include <opaque_fragment>\n if (vS.z > .01) { float ht = smoothstep(.12, .95, abs(dot(normalize(normal), normalize(vViewPosition)))); gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(vec3(.13, .04, .025), mix(vec3(.42, .13, .04), vec3(.66, .45, .24), smoothstep(.62, 1., ht)), smoothstep(0., .55, ht)), vS.z * .7); }'); // 열화상 조준경으로 겨눈 감염자
    sh.fragmentShader = f.replace('void main() {', `${VR}\nvoid main() {`); };
  const key = 'horde' + kind; m.customProgramCacheKey = () => key; return m;
}
function depthMat(U) { const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); m.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, U); sh.vertexShader = sh.vertexShader.replace('void main() {', `${VSH}\nvoid main() { vec3 hP = position, hN = vec3(0., 1., 0.); hskin(hP, hN);`).replace('#include <begin_vertex>', 'vec3 transformed = hP;'); }; m.customProgramCacheKey = () => 'hordeD'; return m; }

// 시민 몸에서 목 위만 떼어 낸다
function headOf(b, y0 = 1.53, r = 0.115) { return b.parts.map((p) => { const F = p.geo.attributes.aF, ix = p.geo.index.array, out = []; for (let i = 0; i < ix.length; i += 3) { let ok = true; for (let k = 0; k < 3; k++) if (F.getY(ix[i + k]) < y0 || Math.abs(F.getX(ix[i + k])) > r) ok = false; if (ok) out.push(ix[i], ix[i + 1], ix[i + 2]); } if (!out.length) return null; const g = p.geo.clone(); g.setIndex(out); return { geo: g, mat: p.src, head: true }; }).filter(Boolean); }
const BODY = {}; // 몸 종류는 한 번만 굽는다
function* body(kind) {
  if (BODY[kind]) return BODY[kind]; const ch = makeChar(kind === 'civ' ? 'civilian_suit' : 'enemy_thug'); if (!ch) return null; if (kind === 'hood') { yield* fitSteps(ch, 3); wear({ userData: { ch } }, 3); }
  const b = yield* bake(ch), U = { hT: { value: b.tex }, hR: { value: b.rest } }; b.U = U; b.dm = depthMat(U);
  b.parts = b.parts.filter((p) => !(p.cl && p.geo.attributes.position.count < 600));
  if (kind !== 'civ') { const C0 = yield* body('civ'); if (C0) b.parts = [...b.parts.filter((p) => !/face|head/i.test(p.mat.name)), ...headOf(C0)]; } // 두건 얼굴 대신 평범한 시민 얼굴을 얹는다
  b.parts = b.parts.map((p) => ({ geo: p.geo, src: p.mat, mat: hordeMat(p.mat, U, p.head ? 'zciv' : p.cl ? 'cloth' : kind === 'civ' ? 'zciv' : /face|head/i.test(p.mat.name) ? 'head' : 'body') })); return (BODY[kind] = b);
}
const C = (h) => { const c = new THREE.Color(h); const m = (c.r + c.g + c.b) / 3; return [c.r, c.g, c.b].map((x) => (x * 0.72 + m * 0.28) * 0.62); }, TOPS = [0x7d2f2a, 0x2f4a63, 0x5b6b3f, 0xb09a62, 0x8a8f94, 0x3b3d42, 0x9a5a2e, 0x4a7a78, 0xb5b0a2, 0x6a4a6b, 0x2c5a3c, 0xa8763f, 0x51606e, 0x8c4a4a].map(C), PANTS = [0x2b3a55, 0x3d4a5e, 0x2a2b2f, 0x6a5c46, 0x4b4d50, 0x54483a, 0x39465a].map(C), HAIR = [0x1c1512, 0x2e2018, 0x4a3524, 0x0f0f11, 0x6a5a48, 0x5e3a22].map(C);
const _m = new THREE.Matrix4(), _q = Q(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _p = V(), _s = V();
let ONE = null; export function* hordeSteps() { if (!ONE) { const K = yield* kindsOf(150); if (!ONE) ONE = new Horde(150, K); } } // 처음 한 번 만드는 일을 조금씩 나눠 한다
export const getHorde = (scene) => { if (!ONE) ONE = new Horde(); for (const k of ONE.kinds) for (const m of k.ms) scene.add(m); return ONE; }; // 형상·간략화는 한 번만 만들고 장면만 옮겨 다닌다
function* kindsOf(max) {
  const L = []; for (const k of ['civ', 'hood', 'thug']) { const b = yield* body(k); if (!b) continue; yield; const A = {}; for (const [n, s] of [['iP', 4], ['iQ', 4], ['iT', 3], ['iB', 3], ['iH', 3], ['iS', 4]]) { A[n] = new THREE.InstancedBufferAttribute(new Float32Array(max * s), s); A[n].setUsage(THREE.DynamicDrawUsage); } let im = null; const ms = []; for (const p of b.parts) { const g = p.geo.clone(); for (const n in A) g.setAttribute(n, A[n]); const m = new THREE.InstancedMesh(g, p.mat, max); if (im) m.instanceMatrix = im; else { im = m.instanceMatrix; im.setUsage(THREE.DynamicDrawUsage); } m.customDepthMaterial = b.dm; m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.count = 1; m.matrixAutoUpdate = false; lodify(m, 300); ms.push(m); yield; }
      im.setXYZW(0, 0, 0, 0, 0); L.push({ k, A, ms, im, n: 0, d: b.tex.image.data, lo: b.lo }); }
  return L;
}
// 쓰러질 자리 고르기: 굽힌 쓰러짐 여섯 가지의 마지막 자세를 실제 자리에 놓아 보고, 벽·가구에 덜 묻히는 것을 고른다. 남으면 조금 밀어 낼 거리(e.fx, e.fz)를 적는다
const FK = ['head', 'chest', 'hips', 'ftL', 'ftR', 'caL', 'caR', 'haL', 'haR'].map((k) => BN.indexOf(k) * 8 + 4);
export function fallFit(e, want, solid, boxes) {
  const d = e.look && e.look.k && e.look.k.d; e.fx = e.fz = 0; if (!d || !CLIP.fall0) return want; const L = boxes ? boxes(e.x, e.z, 2.4) : [], sy = Math.sin(e.va), cy = Math.cos(e.va), sc = e.sc || 1;
  const bad = (i, ox, oz) => { const c = CLIP['fall' + i], r = (c.r0 + c.n - 1) * NB * 8; let n = 0; for (const k of FK) { const x = d[r + k] * sc, y = d[r + k + 1] * sc, z = d[r + k + 2] * sc, wx = e.x + ox + x * cy + z * sy, wz = e.z + oz - x * sy + z * cy; if (solid(wx, wz)) { n++; continue; } for (const b of L) if (wx > b[0] && wx < b[1] && wz > b[4] && wz < b[5] && y > b[2] - 0.1 && y < b[3] - 0.02) { n += 0.7; break; } } return n; };
  let best = want, bs = bad(want, 0, 0); if (bs > 0) for (let i = 0; i < FALLS.length; i++) { const s = bad(i, 0, 0) + ((i > 3) === (want > 3) ? 0.3 : 0.9); if (i !== want && s < bs) { bs = s; best = i; } }
  let b0 = bad(best, 0, 0); if (b0 > 0.5) for (const r of [0.2, 0.4, 0.6]) { for (let k = 0; k < 8; k++) { const a = k * PI / 4, ox = Math.sin(a) * r, oz = Math.cos(a) * r; if (solid(e.x + ox, e.z + oz)) continue; const s = bad(best, ox, oz) + r * 0.8; if (s < b0) { b0 = s; e.fx = ox; e.fz = oz; } } if (b0 < 0.9) break; }
  return best;
}
const IL = BN.indexOf('ftL') * 8 + 4, IR = BN.indexOf('ftR') * 8 + 4, SLIP = 0.07;
/* 디딘 발 붙들기: 낮은 쪽 발이 바닥에서 밀린 만큼 그리는 몸을 되돌려 놓고(최대 7cm), 발을 바꿔 디디는 사이에 풀어 준다. 실제 자리(맞는 자리)는 그대로다 */
function pin(z, K, dt) {
  const D = K.d;
  const a = z.an, c = a.c, P = z.pn || (z.pn = { x: 0, z: 0, s: -1, fx: 0, fz: 0, v: 0 }); if (!c.fv || a.w > 0.5 || z.rate <= 0) { P.s = -1; const k = Math.exp(-7 * dt); P.x *= k; P.z *= k; return P; }
  let f = ((a.t * c.fps) % c.n + c.n) % c.n; const i = Math.floor(f), r0 = (c.r0 + i) * NB * 8, r1 = (c.r0 + (i + 1) % c.n) * NB * 8, u = f - i, yl = D[r0 + IL + 1] + (D[r1 + IL + 1] - D[r0 + IL + 1]) * u, yr = D[r0 + IR + 1] + (D[r1 + IR + 1] - D[r0 + IR + 1]) * u, s = yl < yr ? 0 : 1, I = s ? IR : IL;
  const w = z.sc * (z.fat || 1), X = (D[r0 + I] + (D[r1 + I] - D[r0 + I]) * u) * w, Z = (D[r0 + I + 2] + (D[r1 + I + 2] - D[r0 + I + 2]) * u) * w, sy = Math.sin(z.va), cy = Math.cos(z.va), x = z.x + X * cy + Z * sy, q = z.z - X * sy + Z * cy, on = (s ? yr : yl) < K.lo;
  if (!on || s !== P.s) { const k = Math.exp(-(on ? 0 : 16) * dt); P.x *= k; P.z *= k; } else if (Math.abs(x + P.x - P.fx) + Math.abs(q + P.z - P.fz) < 0.12) { P.x = P.fx - x; P.z = P.fz - q; const l = Math.hypot(P.x, P.z); if (l > SLIP) { P.x *= SLIP / l; P.z *= SLIP / l; } }
  P.s = on ? s : -1; P.fx = x + P.x; P.fz = q + P.z; return P;
}
export class Horde {
  constructor(max = 150, K = runNow(kindsOf(max))) { this.max = max; this.kinds = K; }
  look(z) { const r = Math.random; z.look = { k: this.kinds[(r() * this.kinds.length) | 0], t: TOPS[(r() * TOPS.length) | 0], b: PANTS[(r() * PANTS.length) | 0], h: HAIR[(r() * HAIR.length) | 0], s: r(), sk: 0.86 + r() * 0.3 }; z.an = { c: CLIP.idle, t: r() * 4, o: null, ot: 0, w: 0 }; }
  play(z, name, t = 0, fade = 5) { const a = z.an, c = CLIP[name]; if (a.c === c && c.loop) return; a.o = a.c; a.ot = a.t; a.w = 1; a.fd = fade; a.c = c; a.t = t; a.n = name; }
  row(c, t, A, i, w) { let f = t * c.fps, a, b; if (c.loop) { f = ((f % c.n) + c.n) % c.n; a = Math.floor(f); b = (a + 1) % c.n; } else { f = Math.min(c.n - 1.001, Math.max(0, f)); a = Math.floor(f); b = Math.min(c.n - 1, a + 1); } A.setXYZW(i, c.r0 + a, c.r0 + b, f - Math.floor(f), w); }
  // list: { x, z, y, va, sc, an, look, lx, lz(기울기) }
  update(dt, list, cx, cz, R) {
    for (const k of this.kinds) k.n = 0;
    for (const z of list) { const a = z.an; a.t += dt * (z.rate || 1); if (a.w > 0) { a.w = Math.max(0, a.w - dt * a.fd); a.ot += dt; } if (z.hide || Math.abs(z.x - cx) > R || Math.abs(z.z - cz) > R * 0.8) continue; const K = z.look.k, i = K.n; if (i >= this.max) continue; K.n++; const pn = pin(z, K, dt);
      _e.set(z.lx || 0, z.va, z.lz || 0); _m.compose(_p.set(z.x + pn.x, z.y || 0, z.z + pn.z), _q.setFromEuler(_e), _s.set(z.sc * (z.fat || 1), z.sc, z.sc * (z.fat || 1))); _m.toArray(K.im.array, i * 16); this.row(a.c, a.t, K.A.iP, i, a.w > 0 && a.o ? a.w * a.w * (3 - 2 * a.w) : 0); if (a.w > 0 && a.o) this.row(a.o, a.ot, K.A.iQ, i, 0);
      const L = z.look; K.A.iT.set(L.t, i * 3); K.A.iB.set(L.b, i * 3); K.A.iH.set(L.h, i * 3); K.A.iS.setXYZW(i, L.s, L.sk, z.heat || 0, 0); }
    for (const k of this.kinds) { for (const m of k.ms) { m.count = k.n; m.visible = k.n > 0; } k.im.needsUpdate = true; for (const n in k.A) { k.A[n].clearUpdateRanges(); k.A[n].addUpdateRange(0, k.n * k.A[n].itemSize); k.A[n].needsUpdate = true; } }
  }
}
import { share } from './mem_free.js'; share(() => [BODY, ONE]); /* 한 번 만들어 계속 쓰는 것(판이 끝나도 풀지 않는다) */
