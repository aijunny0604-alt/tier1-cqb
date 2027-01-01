// 폭발에 세상이 답한다: 사람은 움츠리고, 문은 덜컹이고, 등은 깜빡이고, 차는 출렁이며 경보가 울리고, 잎과 천장 먼지가 떨어진다
// 그림과 소리만 바꾼다. 피해·시야·지나갈 수 있는지·적이 듣는 것은 건드리지 않는다. 일은 충격이 닿는 때에 맞춰 나눠서 한다
import * as THREE from 'three';
import { SOUND, POW } from './jolt.js';
import { giDim } from './gi.js';
import { rigDuck } from './rig.js';
import { brk } from './breaksnd.js';
import { sfx } from './audio.js';
const hyp = Math.hypot, rnd = (a, b) => a + Math.random() * (b - a), REACH = { bang: 6, air: 7, frag: 11, breach: 10, big: 18 }, _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _o = new THREE.Vector3(1, 1, 1), _b = new THREE.Box3(), _c = new THREE.Color();
const FLK = [[0.03, 0.15], [0.08, 0.8], [0.14, 0.08], [0.2, 0.65], [0.27, 0.3], [0.38, 1]]; // 등이 깜빡이는 차례 [시각, 밝기]
// X: { S, G, FX, pr, lamp(등 목록), hear }
export function makeWave(X) {
  const { S, G } = X, todo = [], cars = new Set(), flk = new Map(), stat = { ppl: 0, door: 0, lamp: 0, car: 0, tree: 0, dust: 0 }; let last = 0;
  const soon = (d, f) => todo.push([S.time + d / SOUND + 0.01, f]), thru = (x, z, a, b) => { const d = hyp(a - x, b - z); return d < 0.8 || G.ray(x, z, (a - x) / d, (b - z) / d, d) > d - 0.75; };
  function hit(kind, x, z) {
    const R = REACH[kind] || 10, P = POW[kind] || 1, soft = kind === 'bang'; last = S.time;
    for (const u of S.units) { if (!u.alive || u.down || !u.mesh || !u.mesh.userData.rig) continue; const d = hyp(u.x - x, u.z - z); if (d > R) continue; const see = G.los(x, z, u.x, u.z), k = P * (1 - d / R) * (see ? 1 : 0.45); if (k < 0.05) continue;
      soon(d, () => { if (!u.alive || u.down) return; stat.ppl++; rigDuck(u.mesh.userData.rig, Math.atan2(u.x - x, u.z - z) - (u.va ?? u.ang ?? 0), Math.min(1.6, 0.35 + 1.3 * k)); }); }
    if (!soft) for (const d of G.doors) { if (d.gone || !d.mesh) continue; const cx = d.x + 0.5, cz = d.z + 0.5, l = hyp(cx - x, cz - z); if (l > R * 0.75 || !thru(x, z, cx, cz)) continue; const k = P * (1 - l / (R * 0.75)); soon(l, () => { if (d.gone) return; stat.door++; d.w = d.open ? -2.2 - 5 * Math.min(1.2, k) : 0.55 + 0.9 * Math.min(1.2, k); d.stuck = false; brk(d.open ? 'wood' : 'knock', X.hear(cx, cz), 0.16 + 0.3 * k, 0.8); }); }
    lamps(x, z, R, P, soft); if (!soft) { dust(x, z, R, P); leaves(x, z, R, P); }
    const T = S.town; if (T && T.cars && !soft) for (const c of T.cars) { if (!c.mesh) continue; const l = hyp(c.x - x, c.z - z); if (l > R * 0.95 + 1) continue; const k = P * Math.max(0, 1 - Math.max(0, l - 1.2) / (R * 0.95)); if (k > 0.04) soon(l, () => rock(c, x, z, k)); }
  }
  // 가까운 등 넷까지: 깨지지 않은 것만 깜빡인다
  function lamps(x, z, R, P, soft) { const L = []; for (const l of X.pr.fix) { if (l.off || l.street || !X.lamp[l.i]) continue; const d = hyp(l.x - x, l.z - z); if (d < (soft ? 3.5 : R * 0.95) && thru(x, z, l.x, l.z)) L.push([d, l]); } L.sort((a, b) => a[0] - b[0]); for (const [d, l] of L.slice(0, 4)) { stat.lamp++; flk.set(l, { t: -d / SOUND - 0.05, i: 0, k: Math.min(1, P * (1.25 - d / R)) }); } }
  const shine = (l, v) => { if (l.off) return; giDim(l.i, v); if (l.im) { l.im.setColorAt(l.n, _c.setRGB(0.25 + 0.75 * v, 0.25 + 0.75 * v, 0.25 + 0.75 * v)); l.im.instanceColor.needsUpdate = true; } };
  // 벽 너머까지: 흔들린 천장에서 먼지가 줄줄이 떨어진다
  function dust(x, z, R, P) { const seen = []; for (const l of X.pr.fix) { if (l.street || seen.length > 5) continue; const d = hyp(l.x - x, l.z - z); if (d < 2.5 || d > R * 1.15) continue; seen.push(l); soon(d + 30, () => { stat.dust++; X.FX.sift(l.x + rnd(-0.6, 0.6), l.z + rnd(-0.6, 0.6), 1.3, Math.round(2 + 5 * P * (1 - d / (R * 1.3)))); }); } }
  function leaves(x, z, R, P) { if (!G.trees) return; let n = 0; for (const [a, b] of G.trees) { const d = hyp(a - x, b - z); if (d > R || n > 3) continue; n++; const k = P * (1 - d / R), ux = (a - x) / (d || 1), uz = (b - z) / (d || 1); for (let i = 0; i < 3; i++) soon(d + 25 * i, () => { stat.tree++; X.pr.chips.burst('leaf', a + rnd(-1, 1), rnd(1.2, 2.2), b + rnd(-1, 1), ux, 0.2, uz, Math.ceil(5 * k), [0x7d5322, 0x94692a, 0x6a3f1c, 0x8b7430], 1.6 + 2 * k, 0.8, 0.85); }); } }
  // ───────── 세워 둔 차 ─────────
  function rock(c, x, z, k) {
    let r = c.rk; if (!r || r.mesh !== c.mesh) { _b.setFromObject(c.mesh); const m0 = c.mesh.matrix.clone(), yaw = Math.atan2(m0.elements[8], m0.elements[10]); r = c.rk = { mesh: c.mesh, m0, yaw, p: 0, r: 0, y: 0, vp: 0, vr: 0, vy: 0, top: Math.min(1, _b.max.y * 0.45), al: -99 }; }
    stat.car++; const dx = c.x - x, dz = c.z - z, d = hyp(dx, dz) || 1, a = Math.atan2(dx, dz) - r.yaw; r.vp += Math.cos(a) * 0.42 * Math.min(1.3, k); r.vr -= Math.sin(a) * 0.62 * Math.min(1.3, k); r.vy += 0.3 * Math.min(1.3, k); cars.add(c);
    if (k > 0.3 && !c.wk && !c.al && !/van|covered_car/.test(c.k) && S.time - r.al > 20 && [...cars].filter((q) => q.rk.al > S.time).length < 2) { r.al = S.time + 5.8; r.bl = S.time + 0.12; const h = X.hear(c.x, c.z); sfx.any(['z:car-alarm'], Math.max(0, 0.34 - h.d / 70), 1, { rev: 0.2, pan: h.pan, lp: h.los ? 0 : 2200 }); }
  }
  const spring = (r, k, v, w, z, lim, dt) => { const n = Math.ceil(dt * 120) || 1, h = dt / n; for (let i = 0; i < n; i++) { r[v] += (-w * w * r[k] - 2 * z * w * r[v]) * h; r[k] += r[v] * h; } if (Math.abs(r[k]) > lim) { r[k] = Math.sign(r[k]) * lim; r[v] *= -0.2; } };
  function carStep(dt) {
    for (const c of cars) { const r = c.rk; if (r.mesh !== c.mesh || c.wk) { cars.delete(c); continue; } spring(r, 'p', 'vp', 9.5, 0.13, 0.05, dt); spring(r, 'r', 'vr', 8.4, 0.12, 0.075, dt); spring(r, 'y', 'vy', 11, 0.16, 0.045, dt); const still = Math.abs(r.p) + Math.abs(r.r) + Math.abs(r.y) < 4e-4 && Math.abs(r.vp) + Math.abs(r.vr) + Math.abs(r.vy) < 4e-3; if (still) r.p = r.r = r.y = r.vp = r.vr = r.vy = 0;
      _m.compose(_v.set(0, r.y, 0), _q.setFromEuler(_e.set(r.p, 0, r.r)), _o); c.mesh.matrix.multiplyMatrices(r.m0, _m); c.mesh.updateMatrixWorld(true);
      if (r.al > S.time) { if (S.time >= r.bl) { r.bl += 0.52; if (!r.cn) corners(c, r); for (const [x, y, z] of r.cn) X.FX.glint(x, y, z); } } else if (still) cars.delete(c); }
  }
  function corners(c, r) { const inv = new THREE.Matrix4().copy(r.m0).invert(), b = new THREE.Box3(); c.mesh.traverse((o) => { if (!o.isMesh) return; if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); b.union(_b.copy(o.geometry.boundingBox).applyMatrix4(_m.multiplyMatrices(inv, o.matrixWorld))); }); r.cn = []; for (const [i, j] of [[0, 0], [0, 1], [1, 0], [1, 1]]) { const p = new THREE.Vector3(i ? b.max.x * 0.84 : b.min.x * 0.84, b.min.y + (b.max.y - b.min.y) * 0.5, j ? b.max.z + 0.02 : b.min.z - 0.02).applyMatrix4(r.m0); r.cn.push([p.x, p.y, p.z]); } }
  return { hit, stat, cars, get todo() { return todo.length; }, step(dt) {
    for (let i = 0, n = 0; i < todo.length && n < 7; i++) if (todo[i][0] <= S.time) { const f = todo[i][1]; todo.splice(i--, 1); n++; f(); } // 한 화면에 일곱 가지까지만
    for (const [l, o] of flk) { o.t += dt; while (o.i < FLK.length && o.t >= FLK[o.i][0]) { const v = FLK[o.i++][1]; if (o.i === FLK.length || o.t < (FLK[o.i] || [9])[0]) shine(l, o.i === FLK.length ? 1 : 1 - (1 - v) * o.k); } if (o.i >= FLK.length || l.off) flk.delete(l); }
    if (cars.size) carStep(dt);
  } };
}
