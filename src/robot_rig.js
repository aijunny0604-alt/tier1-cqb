// 지상 로봇의 몸: 네발 로봇(dog)과 무장 로봇(ugv)의 뼈대와 움직임.
//  모델 파일의 부품 노드를 뼈 하나씩으로 삼아 재질별로 한 덩이로 합친다(그리기 호출을 줄인다).
//  네발 걸음: 디딘 발은 세계 좌표에 박아 두고, 발을 드는 동안에만 옮긴다. 그래서 어떤 속도·회전에서도 발이 미끄러지지 않는다.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const PI = Math.PI, hyp = Math.hypot, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k, ez = (t) => t * t * (3 - 2 * t), ease = (r, dt) => 1 - Math.exp(-dt * r), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const SRC = {}, ASK = {}, GEO = {};
export const botReady = (k) => !!SRC[k];
export function loadBot(k) { // 필요할 때 한 번만 받는다
  if (ASK[k]) return ASK[k]; const gl = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  return (ASK[k] = gl.loadAsync(`${import.meta.env.BASE_URL}assets/models/tech/${k}.glb`).then((g) => { SRC[k] = g.scene; return g.scene; }).catch(() => { ASK[k] = null; }));
}
export const botTex = (k) => { const Q = new Set(); if (SRC[k]) SRC[k].traverse((o) => { if (o.isMesh) for (const i in o.material) if (o.material[i] && o.material[i].isTexture) Q.add(o.material[i]); }); return [...Q]; };
// 부품 → 뼈 번호. defs = [뼈 이름, 노드 이름]
function* welder(k, tag, defs) {
  const id = k + ':' + tag; if (GEO[id]) return GEO[id]; const by = new Map();
  for (let bi = 0; bi < defs.length; bi++) { const nd = defs[bi][1], n = nd && SRC[k].getObjectByName(nd); if (!n) continue; const Q = []; for (const c of n.children) c.traverse((o) => { if (o.isMesh) Q.push(o); }); for (const o of Q) { const s = o.geometry, g = new THREE.BufferGeometry(), c0 = s.attributes.position.count; for (const a of ['position', 'normal', 'uv', 'color']) { const q = s.attributes[a], w = a === 'color' ? 3 : q ? q.itemSize : a === 'uv' ? 2 : 3, f = new Float32Array(c0 * w); for (let i = 0; i < c0; i++) { if (!(i & 2047)) yield; for (let j = 0; j < w; j++) f[i * w + j] = q ? q.getComponent(i, j) : a === 'color' ? 1 : 0; } g.setAttribute(a, new THREE.BufferAttribute(f, w)); } const si = new Uint8Array(c0 * 4), sw = new Float32Array(c0 * 4); for (let i = 0; i < c0; i++) { si[i * 4] = bi; sw[i * 4] = 1; } g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); g.setIndex(s.index ? Array.from(s.index.array) : [...Array(c0).keys()]); if (!by.has(o.material)) by.set(o.material, []); by.get(o.material).push(g); } }
  const R = []; for (const [m, L] of by) { yield; R.push([m, mergeGeometries(L)]); } return (GEO[id] = R);
}
function weld(k, tag, defs) { const w = welder(k, tag, defs); let r; do r = w.next(); while (!r.done); return r.value; }
// 합치는 일을 여러 화면에 나눠 미리 해 둔다
export async function weldSlow(k, a, nap) { for (const w of k === 'dog' ? [welder('dog', a || 'none', dogDefs(a))] : [welder('ugv', 'all', ugvDefs()), welder('ugv', 'link', LINK)]) { let t = performance.now(); while (!w.next().done) if (performance.now() - t > 3) { await nap(16); t = performance.now(); } } }
function skin(k, tag, defs, root) {
  const bones = defs.map(([n]) => { const b = new THREE.Bone(); b.name = n; return b; }), B = Object.fromEntries(bones.map((b) => [b.name, b])), sk = new THREE.Skeleton(bones, bones.map(() => new THREE.Matrix4())), M = [], id = new THREE.Matrix4(), sp = new THREE.Sphere(new THREE.Vector3(0, 0.6, 0.1), 1.5);
  for (const [m, g] of weld(k, tag, defs)) { const o = new THREE.SkinnedMesh(g, m); o.bind(sk, id); o.castShadow = o.receiveShadow = true; o.boundingSphere = sp; root.add(o); M.push(o); } return { B, M, sk };
}
// 용수철: 맞거나 멈출 때 몸이 밀렸다 돌아온다
class Spring { constructor(w, z) { this.w = w; this.z = z; this.x = this.v = 0; } step(dt, t = 0) { const n = Math.max(1, Math.ceil(dt / 0.012)), h = dt / n; for (let i = 0; i < n; i++) { this.v += (-(this.x - t) * this.w * this.w - 2 * this.z * this.w * this.v) * h; this.x += this.v * h; } return this.x; } }

const HX = 0.08, HZ = 0.285, D = 0.092, LT = 0.3, LS = 0.296;
export const ATT = { shield: '방탄판', flash: '섬광 발사기', arm: '문 여는 팔' };
const LEG = [['L', 1, 1], ['R', -1, 1], ['L', 1, -1], ['R', -1, -1]]; // 왼앞 · 오른앞 · 왼뒤 · 오른뒤
const _m = new THREE.Matrix4(), _i = new THREE.Matrix4(), _p = new THREE.Vector3(), _q = new THREE.Vector3(), _e = new THREE.Euler();

const dogDefs = (att) => { const defs = [['body', 'body']]; LEG.forEach(([s], i) => { for (const n of ['hip', 'thigh', 'shank', 'cyl', 'rod']) defs.push([n + i, n + s]); }); const A = { shield: ['shield'], flash: ['flP', 'flT'], arm: ['armA', 'armB', 'armC', 'armD'] }[att] || []; for (const n of A) defs.push([n, n]); return defs; };
export class Dog {
  constructor(att) {
    this.att = att; this.g = new THREE.Group(); const defs = dogDefs(att);
    Object.assign(this, skin('dog', att || 'none', defs, this.g)); const B = this.B; this.g.add(B.body); LEG.forEach(([, sx, sz], i) => { const h = B['hip' + i], t = B['thigh' + i]; B.body.add(h); h.position.set(sx * HX, 0, sz * HZ); h.add(t); t.position.set(sx * D, 0, 0); t.add(B['shank' + i], B['cyl' + i], B['rod' + i]); B['shank' + i].position.set(0, -LT, 0); B['cyl' + i].position.set(0, -0.066, -0.052); });
    if (B.shield) { B.body.add(B.shield); } if (B.flP) { B.body.add(B.flP); B.flP.position.set(0, 0.089, 0.03); B.flP.add(B.flT); B.flT.position.set(0, 0.085, 0); } if (B.armA) { B.body.add(B.armA); B.armA.position.set(0, 0.089, 0.1); B.armA.add(B.armB); B.armB.position.set(0, 0.097, 0); B.armB.add(B.armC); B.armC.position.set(0, 0.36, 0); B.armC.add(B.armD); B.armD.position.set(0, 0.36, 0); }
    this.F = LEG.map(() => ({ x: 0, y: 0, z: 0, p: -1 })); this.ph = 0; this.h = 0.17; this.fall = 0; this.lim = 0; this.sway = new Spring(13, 0.42); this.lean = new Spring(12, 0.45); this.dip = new Spring(15, 0.5); this.yw = new Spring(12, 0.6); this.v = 0; this.vx = this.vz = 0; this.wy = 0; this.up = 1; this.side = 1; this.look = { y: 0, p: 0 }; this.R = { r: 0 }; this.ak = 0; this.at = new THREE.Vector3(0, 0.6, 0.6); this.on = null; this.t = Math.random() * 9;
  }
  rest(i, x, z, yaw, k = 1) { const [, sx, sz] = LEG[i], a = sx * (HX + D + 0.012) * k, b = sz * HZ - 0.012, s = Math.sin(yaw), c = Math.cos(yaw); return [x + a * c + b * s, z - a * s + b * c]; }
  place(x, z, yaw) { this.x = x; this.z = z; this.yaw = yaw; this.F.forEach((f, i) => { const q = this.rest(i, x, z, yaw); f.x = q[0]; f.z = q[1]; f.y = 0; f.p = -1; }); }
  hit(ax, az, k = 1) { const s = Math.sin(this.yaw), c = Math.cos(this.yaw), r = ax * c - az * s, f = ax * s + az * c; this.sway.v += r * 2.6 * k; this.lean.v += f * 2 * k; this.dip.v -= 0.5 * k; this.yw.v += (Math.random() - 0.5) * 2.4 * k; } // 총알이 온 방향으로 밀린다
  // st: x z yaw 자리, pose: 'stand' 'low' 'lie' 'down' 'dead', plant 방탄판을 바닥에 댄다
  update(dt, st) {
    this.t += dt; if (this.x == null) this.place(st.x, st.z, st.yaw); const ix = 1 / Math.max(dt, 1e-3); if (hyp(st.x - this.x, st.z - this.z) > 1.2) this.place(st.x, st.z, st.yaw);
    const vx = (st.x - this.x) * ix, vz = (st.z - this.z) * ix, wy = wrap(st.yaw - this.yaw) * ix, a = ease(9, dt), v0 = this.v; this.vx += (vx - this.vx) * a; this.vz += (vz - this.vz) * a; this.wy += (wy - this.wy) * a; this.x = st.x; this.z = st.z; this.yaw = st.yaw; const v = (this.v = hyp(this.vx, this.vz)), P = st.pose || 'stand', dn = P === 'down' || P === 'dead';
    // 넘어지고 일어나기: 옆으로 눕고, 다리를 휘저은 뒤 몸을 굴려 다시 선다
    this.fall = clamp(this.fall + (dn ? dt / 0.42 : -dt / 0.85), 0, 1); const fk = dn ? 1 - (1 - this.fall) * (1 - this.fall) : ez(this.fall); this.lim = clamp(this.lim + (dn ? dt / 0.3 : this.fall < 0.3 ? -dt / 0.5 : 0), 0, 1); if (dn || this.fall > 0.02) this.gu = 1; else if (this.gu) { this.gu = 0; this.h = 0.17; this.F.forEach((f, i) => { const q = this.rest(i, st.x, st.z, st.yaw); f.x = q[0]; f.z = q[1]; f.y = 0; f.p = -1; }); }
    const H = this.gu ? 0.2 : P === 'lie' ? 0.165 : P === 'low' ? 0.40 : 0.485 - Math.min(0.02, v * 0.012); this.h += (H - this.h) * ease(P === 'lie' || this.h < 0.3 ? 3.6 : 6, dt);
    // ── 발 디딤
    const fast = clamp((v - 0.75) / 0.3, 0, 1) > 0.5, turn = Math.abs(this.wy) * 0.33, sp = Math.max(v, turn), OFF = fast || v < 0.12 ? [0, 0.5, 0.5, 0] : [0.25, 0.75, 0, 0.5], duty = fast ? 0.56 : v < 0.12 ? 0.6 : 0.73, f = clamp((fast ? 1.25 : 0.95) + sp * (fast ? 0.52 : 0.8), 1.1, 2.9), Ts = (1 - duty) / f, moving = sp > 0.06; let far = 0; const er = this.F.map((q, i) => { const r = this.rest(i, st.x, st.z, st.yaw); return hyp(q.x - r[0], q.z - r[1]); }); far = Math.max(...er); const go = !this.gu && (moving || far > 0.045); if (go) this.ph = (this.ph + dt * f) % 1;
    this.F.forEach((q, i) => {
      if (this.gu) return; const s = (this.ph + OFF[i]) % 1; if (q.p < 0 && go && ((s < 1 - duty && s < 0.16 && (moving || er[i] > 0.028)) || er[i] > 0.24)) { const nb = this.F[i ^ 1]; if (nb.p < 0 || nb.p > 0.85 || er[i] > 0.24) { q.p = 0; q.sx = q.x; q.sz = q.z; } }
      if (q.p >= 0) { q.p += dt / Math.max(0.15, Ts); const left = Math.max(0, 1 - q.p) * Ts, st2 = duty / f * 0.5, w = clamp(this.wy, -3, 3), r = this.rest(i, st.x + this.vx * (left + st2 * 0.9), st.z + this.vz * (left + st2 * 0.9), st.yaw + w * (left + st2 * 0.7)), k = ez(clamp(q.p, 0, 1)); q.x = mix(q.sx, r[0], k); q.z = mix(q.sz, r[1], k); q.y = Math.sin(PI * Math.pow(clamp(q.p, 0, 1), 0.85)) * (0.045 + Math.min(0.055, sp * 0.03)); if (q.p >= 1) { q.p = -1; q.y = 0; if (this.on) this.on(i, sp); } }
    });
    // ── 몸통: 디딘 발 쪽으로 무게를 옮기고, 가속하면 고개가 들린다
    const acc = clamp((v - v0) * ix, -6, 6), s0 = Math.sin(st.yaw), c0 = Math.cos(st.yaw); let sx = 0, n = 0, pf = 0; this.F.forEach((q, i) => { if (q.p < 0) { sx += LEG[i][1]; pf += LEG[i][2]; n++; } }); this.R.x = mix(this.R.x || 0, n ? sx / n : 0, ease(7, dt)); this.R.z = mix(this.R.z || 0, n ? pf / n : 0, ease(7, dt)); const w1 = Math.min(1, sp * 1.4), sw = this.sway.step(dt), ln = this.lean.step(dt, acc * 0.008), dp = this.dip.step(dt), yw = this.yw.step(dt), br = (1 - w1) * Math.sin(this.t * 1.7) * 0.0025;
    const g = this.g, b = this.B.body, side = this.side; g.position.set(st.x, st.y || 0, st.z); g.rotation.y = st.yaw; const roll = fk * side * -1.36 + sw * 0.16 - this.R.x * 0.022 * w1 - clamp(this.wy * v * 0.03, -0.07, 0.07), y = mix(this.h + br - Math.cos(this.ph * 4 * PI) * 0.007 * w1 + dp * 0.06, 0.205, fk);
    b.position.set(sw * 0.07 + this.R.x * 0.014 * w1 + fk * side * 0.13, Math.max(0.15, y), ln * 0.05); b.rotation.set(-ln * 0.13 + this.R.z * 0.014 * w1 + (P === 'lie' ? 0 : 0) + (st.nod || 0) * (1 - fk), yw * 0.05, roll, 'YXZ'); b.updateMatrix(); _i.copy(b.matrix).invert();
    // ── 다리 역기구
    this.F.forEach((q, i) => {
      const [, sx, sz] = LEG[i], dx = q.x - st.x, dz = q.z - st.z; _p.set(dx * c0 - dz * s0, q.y + 0.024 - (st.fy || 0), dx * s0 + dz * c0).applyMatrix4(_i); if (this.lim > 0) { const pd = dn && P === 'down' ? Math.sin(this.t * 9 + i * 1.7) * 0.06 * this.fall : 0, dd = P === 'dead' ? 1 : 0; _q.set(sx * (0.19 + 0.03 * dd * (i & 1)), -0.3 + (dd ? [0.04, -0.12, 0.1, -0.05][i] : 0.05) + pd, sz * HZ + 0.06 + (dd ? [0.12, -0.05, -0.1, 0.09][i] : 0) + pd); _p.lerp(_q, ez(this.lim)); }
      const px = _p.x - sx * HX, py = _p.y, pz = _p.z - sz * HZ, L1 = Math.sqrt(Math.max(0.0025, px * px + py * py - D * D)), hq = wrap(Math.atan2(py, px) - Math.atan2(-L1, sx * D)), l = clamp(hyp(L1, pz), 0.1, LT + LS - 0.004), al = Math.acos(clamp((LT * LT + l * l - LS * LS) / (2 * LT * l), -1, 1)), K = Math.acos(clamp((LT * LT + LS * LS - l * l) / (2 * LT * LS), -1, 1)), ts = -(PI - K), B = this.B;
      B['hip' + i].rotation.z = hq; B['thigh' + i].rotation.x = al - Math.atan2(pz, L1); B['shank' + i].rotation.x = ts; const c = Math.cos(ts), s = Math.sin(ts), ry = -LT + 0.0225 * c + 0.0575 * s, rz = 0.0225 * s - 0.0575 * c, vy = ry + 0.066, vz = rz + 0.052, th = Math.atan2(-vz, -vy); B['cyl' + i].rotation.x = th; const r = B['rod' + i]; r.position.set(0, ry, rz); r.rotation.x = th;
    });
    this.gear(dt, st, fk);
  }
  gear(dt, st, fk) { // 부착 장비: 방탄판은 걸을 때 살짝 들고 서면 바닥에 댄다. 발사기는 겨눈 쪽을 본다. 팔은 접혀 있다가 문손잡이로 뻗는다
    const B = this.B; if (B.shield) { this.pl = mix(this.pl || 0, st.plant ? 1 : 0, ease(7, dt)); const k = this.pl * (1 - fk); B.shield.position.set(0, clamp(mix(0.075, 0.012, k) + 0.53 - this.h, -0.1, 0.34), 0.62); B.shield.rotation.set(mix(-0.13, -0.05, k), 0, 0); }
    if (B.flP) { const a = st.aim; this.fy = mix(this.fy || 0, a ? clamp(wrap(a[0] - st.yaw), -1.6, 1.6) : 0, ease(9, dt)); this.fp = mix(this.fp || 0, a ? a[1] : 0.12, ease(9, dt)); this.rk = Math.max(0, (this.rk || 0) - dt * 5); B.flP.rotation.y = this.fy; B.flT.rotation.x = -this.fp - this.rk * 0.16; B.flT.position.z = -this.rk * 0.02; }
    if (B.armA) { this.ak = clamp(this.ak + (st.reach ? dt / 0.8 : -dt / 0.8), 0, 1); const k = ez(this.ak); if (st.reach) { const s = Math.sin(st.yaw), c = Math.cos(st.yaw), dx = st.reach[0] - st.x, dz = st.reach[2] - st.z; this.at.set(dx * c - dz * s, st.reach[1], dx * s + dz * c); } const T = _p.copy(this.at).applyMatrix4(_i), x = T.x, z = T.z - 0.1, y = T.y - 0.186, yw = Math.atan2(x, Math.max(0.05, z)), h = hyp(x, z), l = clamp(hyp(h - 0.14, y), 0.16, 0.715), al = Math.acos(clamp(l / 0.72, -1, 1)), el = Math.atan2(y, h - 0.14), b = PI / 2 - el - al, c = 2 * al; B.armA.rotation.y = mix(0, clamp(yw, -1.3, 1.3), k); B.armB.rotation.x = mix(-1.32, b, k); B.armC.rotation.x = mix(2.72, c, k); B.armD.rotation.set(mix(-0.95, PI / 2 - b - c, k), 0, (st.twist || 0) * k, 'XYZ'); }
  }
  kick() { this.rk = 1; }
  head(v) { return v.set(0, 0.08, 0.49).applyMatrix4(this.B.body.matrixWorld); }
  dispose() { this.sk.dispose(); }
}

// ───────── 무장 로봇: 궤도 판을 바퀴 둘레 길에 하나씩 늘어놓고, 간 거리만큼 돌린다 ─────────
const TX = 0.262, WZ = [-0.225, -0.075, 0.075, 0.225]; let TRK = null;
function trackPath() { // 바퀴들을 감싸는 볼록한 길을 같은 간격으로 나눈다
  if (TRK) return TRK; const P = []; for (const [z, y, r] of [[-0.36, 0.152, 0.08], [0.36, 0.152, 0.08], ...WZ.map((z) => [z, 0.072, 0.064])]) for (let i = 0; i < 96; i++) { const a = i * PI / 48; P.push([z + Math.cos(a) * r, y + Math.sin(a) * r]); }
  P.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const X = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), half = (Q) => { const h = []; for (const p of Q) { while (h.length > 1 && X(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop(); h.push(p); } h.pop(); return h; }, C = [...half(P), ...half(P.slice().reverse())]; C.push(C[0]); let L = 0; const S = C.map((p, i) => (i ? (L += hyp(p[0] - C[i - 1][0], p[1] - C[i - 1][1])) : 0)), n = Math.round(L / 0.042);
  return (TRK = { L, n, at: (s) => { s = ((s % L) + L) % L; let i = 1; while (S[i] < s) i++; const k = (s - S[i - 1]) / (S[i] - S[i - 1] || 1), a = C[i - 1], b = C[i], l = hyp(b[0] - a[0], b[1] - a[1]) || 1; return [mix(a[0], b[0], k), mix(a[1], b[1], k), (b[0] - a[0]) / l, (b[1] - a[1]) / l]; } });
}
const LINK = [['l', 'link']], ugvDefs = () => { const defs = [['body', 'body'], ['turP', 'turP'], ['turT', 'turT'], ['gunR', 'gunR']]; [1, -1].forEach((s, k) => { defs.push(['idle' + k, 'idle'], ['sprk' + k, 'sprk']); WZ.forEach((z, i) => defs.push(['road' + k + i, 'road'])); }); return defs; };
export class Ugv {
  constructor() {
    this.g = new THREE.Group(); const defs = ugvDefs(); Object.assign(this, skin('ugv', 'all', defs, this.g)); const B = this.B; this.g.add(B.body); B.body.add(B.turP); B.turP.position.set(0, 0.308, 0.045); B.turP.add(B.turT); B.turT.position.set(0, 0.192, 0); B.turT.add(B.gunR); [1, -1].forEach((s, k) => { const P = (n, y, z) => { B[n].position.set(s * TX, y, z); this.g.add(B[n]); }; P('idle' + k, 0.152, -0.36); P('sprk' + k, 0.152, 0.36); WZ.forEach((z, i) => P('road' + k + i, 0.072, z)); });
    const T = trackPath(); this.T = [0, 0]; this.I = weld('ugv', 'link', LINK).map(([m, g]) => { const o = new THREE.InstancedMesh(g, m, T.n * 2); o.castShadow = o.receiveShadow = true; o.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.2, 0), 0.8); this.g.add(o); return o; }); this.tracks(); this.rc = new Spring(34, 0.5); this.pt = new Spring(11, 0.45); this.sw = new Spring(12, 0.4); this.ty = 0; this.tp = 0; this.dk = 0; this.t = Math.random() * 9;
  }
  tracks() { const T = trackPath(), e = _m.elements; for (let k = 0; k < 2; k++) for (let i = 0; i < T.n; i++) { const [z, y, tz, ty] = T.at((i + 0.5) * T.L / T.n - this.T[k]); /* 아래쪽 판이 뒤로 흐른다 */ e[0] = 1; e[1] = e[2] = e[3] = 0; e[4] = 0; e[5] = -tz; e[6] = ty; e[7] = 0; e[8] = 0; e[9] = ty; e[10] = tz; e[11] = 0; e[12] = (k ? -1 : 1) * TX; e[13] = y; e[14] = z; e[15] = 1; for (const o of this.I) o.setMatrixAt(k * T.n + i, _m); } for (const o of this.I) o.instanceMatrix.needsUpdate = true; }
  hit(ax, az, k = 1) { const s = Math.sin(this.yaw), c = Math.cos(this.yaw); this.sw.v += (ax * c - az * s) * 0.9 * k; this.pt.v += (ax * s + az * c) * 0.7 * k; }
  kick() { this.rc.v = -1.7; this.pt.v -= 0.16; }
  update(dt, st) {
    this.t += dt; if (this.x == null || hyp(st.x - this.x, st.z - this.z) > 1.2) { this.x = st.x; this.z = st.z; this.yaw = st.yaw; this.v = 0; this.ty = st.yaw; } const ix = 1 / Math.max(dt, 1e-3), dx = st.x - this.x, dz = st.z - this.z, w = wrap(st.yaw - this.yaw), d = dx * Math.sin(st.yaw) + dz * Math.cos(st.yaw), v0 = this.v; this.v += (d * ix - this.v) * ease(8, dt); this.x = st.x; this.z = st.z; this.yaw = st.yaw; const dead = st.pose === 'dead'; this.dk += ((dead ? 1 : 0) - this.dk) * ease(5, dt);
    const go = [d - w * TX, d + w * TX]; if (Math.abs(go[0]) + Math.abs(go[1]) > 1e-5) { for (let k = 0; k < 2; k++) { this.T[k] += go[k]; const a = this.T[k], B = this.B; B['idle' + k].rotation.x = B['sprk' + k].rotation.x = a / 0.08; for (let i = 0; i < 4; i++) B['road' + k + i].rotation.x = a / 0.064; } if (this.g.visible) this.tracks(); }
    const jog = Math.min(1, Math.abs(this.v) + Math.abs(w * ix) * 0.4), p = this.pt.step(dt, clamp((this.v - v0) * ix, -4, 4) * -0.006), s = this.sw.step(dt), B = this.B; this.g.position.set(st.x, 0.011, st.z); this.g.rotation.y = st.yaw; B.body.position.y = (Math.sin(this.t * 31) * 0.0011 + Math.sin(this.t * 19.3) * 0.0014) * jog - this.dk * 0.02; B.body.rotation.set(p * 0.5 + this.dk * 0.05, 0, s * 0.1 + this.dk * 0.07);
    const a = st.aim, ty = dead ? this.ty : a ? a[0] : st.yaw, tp = dead ? -0.3 : a ? a[1] : 0; this.ty = wrap(this.ty + clamp(wrap(ty - this.ty), -2.6 * dt, 2.6 * dt)); this.tp += clamp(tp - this.tp, -1.4 * dt, 1.4 * dt); B.turP.rotation.y = wrap(this.ty - st.yaw) + this.dk * 0.25; B.turT.rotation.x = -this.tp; B.gunR.position.z = clamp(this.rc.step(dt), -0.03, 0.004);
  }
  muzzle(v) { return v.set(0, 0.006, 0.66).applyMatrix4(this.B.gunR.matrixWorld); }
  head(v) { return v.set(-0.11, 0.135, 0.2).applyMatrix4(this.B.turT.matrixWorld); } // 총몸 위 카메라: 총열은 화면 왼쪽 아래에만 걸린다
  dispose() { this.sk.dispose(); for (const o of this.I) o.dispose(); }
}
import { share } from './mem_free.js'; share(() => [SRC, GEO, TRK]); /* 한 번 만들어 계속 쓰는 것(판이 끝나도 풀지 않는다) */
