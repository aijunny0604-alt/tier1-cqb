// 폭발·섬광탄·연기·파편 파티클 (재질은 시작할 때 한 번만 만들어 셰이더 재컴파일 없음)
import * as THREE from 'three';
import { Streaks } from './volfx.js';
import { Smoke, lowMat, lowStep } from './smoke.js';
import { GFX } from './post.js';
import { share } from './mem_free.js';
import { shardGeo } from './chips.js';

const rnd = (a, b) => a + Math.random() * (b - a);
function canvasTex(draw, n = 128) { const c = document.createElement('canvas'); c.width = c.height = n; draw(c.getContext('2d'), n); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
const scorchTex = canvasTex((x, n) => { const c = n / 2;
  for (let i = 0; i < 90; i++) { const a = rnd(0, 6.28), l = rnd(0, 0.24) * n, r = rnd(0.05, 0.2) * n, px = c + Math.cos(a) * l, py = c + Math.sin(a) * l, g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, `rgba(6,5,4,${rnd(0.08, 0.22)})`); g.addColorStop(1, 'rgba(6,5,4,0)'); x.fillStyle = g; x.fillRect(0, 0, n, n); }
  for (let i = 0; i < 130; i++) { const a = rnd(0, 6.28), l0 = rnd(0.1, 0.25) * n, l1 = l0 + rnd(0.05, 0.24) * n, g = x.createLinearGradient(c + Math.cos(a) * l0, c + Math.sin(a) * l0, c + Math.cos(a) * l1, c + Math.sin(a) * l1); g.addColorStop(0, `rgba(8,6,5,${rnd(0.1, 0.35)})`); g.addColorStop(1, 'rgba(8,6,5,0)'); x.strokeStyle = g; x.lineWidth = rnd(1, 7); x.beginPath(); x.moveTo(c + Math.cos(a) * l0, c + Math.sin(a) * l0); x.lineTo(c + Math.cos(a) * l1, c + Math.sin(a) * l1); x.stroke(); }
  for (let i = 0; i < 160; i++) { const a = rnd(0, 6.28), l = rnd(0.15, 0.48) * n; x.fillStyle = `rgba(10,8,6,${rnd(0.15, 0.5)})`; x.fillRect(c + Math.cos(a) * l, c + Math.sin(a) * l, rnd(1, 3), rnd(1, 3)); }
}, 512);

class Pool {
  constructor(scene, n, glow, order) {
    this.n = n; this.dir = new Float32Array(n * 3); this.p = []; const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(n * 3); this.size = new Float32Array(n); this.alpha = new Float32Array(n); this.col = new Float32Array(n * 3); this.rot = new Float32Array(n); this.lit = new Float32Array(n); this.seed = new Float32Array(n); g.setAttribute('aLit', new THREE.BufferAttribute(this.lit, 1).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aSeed', new THREE.BufferAttribute(this.seed, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aAlpha', new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aCol', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aRot', new THREE.BufferAttribute(this.rot, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aDir', new THREE.BufferAttribute(this.dir, 3).setUsage(THREE.DynamicDrawUsage)); this.mat = lowMat(glow); this.u = this.mat.uniforms; // 보통 화질에서는 post.js 가 장면 깊이를 읽는 재료로 바꿔 그린다
    this.pts = new THREE.Points(g, this.mat); this.pts.frustumCulled = false; this.pts.renderOrder = order; g.setDrawRange(0, 0); scene.add(this.pts);
  }
  add(o) { if (this.p.length >= this.n) this.p.shift(); o.t = 0; o.sd = Math.random(); o.rot = o.rot ?? rnd(0, 6.28); o.rv = o.rv ?? rnd(-0.6, 0.6); if (o.st) { const l = Math.hypot(o.vx, o.vy, o.vz) || 1; o.dx = o.vx / l * o.st; o.dy = o.vy / l * o.st; o.dz = o.vz / l * o.st; } this.p.push(o); } // st: 날아가는 쪽으로 늘어난 정도(0~1)
  update(dt, cam, h, solid) {
    this.u.uScale.value = h * cam.projectionMatrix.elements[5] * 0.5;
    let k = 0; for (let i = this.p.length - 1; i >= 0; i--) { const o = this.p[i]; o.t += dt; if (o.t >= o.life) { this.p.splice(i, 1); continue; } }
    for (const o of this.p) {
      const f = o.t / o.life, dr = Math.exp(-(o.drag || 0) * dt);
      o.vx *= dr; o.vz *= dr; o.vy = o.vy * dr - (o.g || 0) * dt + (o.lift || 0) * dt; o.y += o.vy * dt;
      if (solid) { // 벽을 못 뚫고 막히면 벽면을 따라 미끄러진다 (반지름만큼 앞을 검사해 스프라이트가 벽에 덜 겹치게)
        const r = Math.min(0.6, o.s0 * 0.3), nx = o.x + o.vx * dt, nz = o.z + o.vz * dt, sx = Math.sign(o.vx) * r, sz = Math.sign(o.vz) * r;
        if (solid(nx + sx, o.z)) { o.vx *= -0.15; o.vz *= 1.15; } else o.x = nx;
        if (solid(o.x, nz + sz)) { o.vz *= -0.15; o.vx *= 1.15; } else o.z = nz;
      } else { o.x += o.vx * dt; o.z += o.vz * dt; } if (o.y < 0.03) { o.y = 0.03; o.vy = Math.abs(o.vy) * 0.25; o.vx *= 0.6; o.vz *= 0.6; } o.rot += o.rv * dt;
      const fadeIn = o.fin ? Math.min(1, o.t / o.fin) : 1, a = o.a0 * fadeIn * Math.pow(1 - f, o.pow || 1.4);
      this.pos[k * 3] = o.x; this.pos[k * 3 + 1] = o.y; this.pos[k * 3 + 2] = o.z; let sz = o.s0 + (o.s1 - o.s0) * (1 - Math.pow(1 - f, 2.2));
      if (solid) { // 벽 가까이 붙은 연기는 덜 부풀고 벽에서 밀려나 옆방으로 번져 보이지 않게
        const rr = sz * 0.36; let bx = 0, bz = 0;
        if (solid(o.x + rr, o.z)) bx--; if (solid(o.x - rr, o.z)) bx++; if (solid(o.x, o.z + rr)) bz--; if (solid(o.x, o.z - rr)) bz++;
        if (bx || bz) { o.vx += bx * dt * 1.6; o.vz += bz * dt * 1.6; o.k = Math.max(0.5, (o.k ?? 1) - dt * 1.2); } else o.k = Math.min(1, (o.k ?? 1) + dt * 0.25);
        sz *= o.k; }
      this.size[k] = sz; this.alpha[k] = a; this.rot[k] = o.rot; this.lit[k] = o.raw ? 0 : 1; this.seed[k] = o.sd; this.dir[k * 3] = o.dx || 0; this.dir[k * 3 + 1] = o.dy || 0; this.dir[k * 3 + 2] = o.dz || 0;
      const c0 = o.c0, c1 = o.c1 || o.c0, cf = Math.min(1, f * (o.cs || 1)); this.col[k * 3] = c0[0] + (c1[0] - c0[0]) * cf; this.col[k * 3 + 1] = c0[1] + (c1[1] - c0[1]) * cf; this.col[k * 3 + 2] = c0[2] + (c1[2] - c0[2]) * cf; k++;
    }
    const g = this.pts.geometry; g.setDrawRange(0, k); if (k) for (const n of ['position', 'aSize', 'aAlpha', 'aCol', 'aRot', 'aLit', 'aSeed', 'aDir']) g.attributes[n].needsUpdate = true;
  }
}
const C = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };

// ───────── 총기 효과: 화염 · 탄피 · 예광 · 피탄 ─────────
// 총구 화염 아틀라스 4종: 옆으로 새는 가스 제트 + 불규칙한 앞불꽃. 왼쪽 끝이 총구
const flashTex = (() => { const W = 256, H = 128, c = document.createElement('canvas'); c.width = W; c.height = H * 4; const x = c.getContext('2d'); x.globalCompositeOperation = 'lighter'; let sd = 7; const R = (a, b) => { sd = (sd * 16807) % 2147483647; return a + (sd / 2147483647) * (b - a); };
  const blob = (px, py, r, col, a) => { const g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(0.45, `rgba(${col},${a * 0.45})`); g.addColorStop(1, `rgba(${col},0)`); x.fillStyle = g; x.fillRect(px - r, py - r, r * 2, r * 2); };
  for (let k = 0; k < 4; k++) { x.save(); x.beginPath(); x.rect(0, k * H, W, H); x.clip(); const cy = k * H + H / 2, L = R(165, 220); x.globalCompositeOperation = 'source-over'; // 바깥(진한 주황) → 안쪽(노랑) → 심(흰빛) 순서로 덮어 그려 밝은 바닥에서도 색이 남는다
    const body = (n, wd, l0, r0, col, a) => { for (let i = 0; i < n; i++) { const t = Math.pow(R(0, 1), 0.75), w = wd * Math.pow(Math.sin(Math.min(1, t * 0.95 + 0.1) * Math.PI), 0.8); blob(16 + t * l0, cy + R(-1, 1) * w, r0 * R(0.6, 1.15) * (1 - t * 0.5), col, a); } };
    body(70, 34, L, 21, '226,72,8', 0.34); body(60, 27, L * 0.84, 18, '255,128,22', 0.42); body(46, 18, L * 0.62, 15, '255,190,70', 0.5);
    for (let j = 0; j < 4; j++) { const a = R(-0.55, 0.55), l = L * R(0.6, 1); for (let i = 0; i < 22; i++) { const t = i / 22; blob(18 + Math.cos(a) * l * t, cy + Math.sin(a) * l * t * 0.62, 10 * (1 - t) + 2, t < 0.5 ? '255,196,84' : '255,120,24', 0.4); } } // 갈라지는 혀
    for (const s of [-1, 1]) { const l = R(40, 60), a = R(0.85, 1.25); for (let i = 0; i < 16; i++) { const t = i / 16; blob(16 + Math.cos(a) * l * t, cy + s * Math.sin(a) * l * t, 10 * (1 - t) + 1.5, '255,172,64', 0.42); } } // 소염기 옆구멍
    body(26, 8, L * 0.42, 13, '255,238,186', 0.6); blob(20, cy, 19, '255,250,232', 1); x.restore(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
function gunFX(scene, smoke, glow, debris, STR, gnd) {
  // 화염: 총열 축을 따라 3장을 겹쳐 어느 각도에서도 부피가 보이게 한다. 재질을 공유하고 4벌을 미리 만들어 둔다
  const geos = [0, 1, 2, 3].map((k) => { const pos = [], uv = [], ix = []; for (let i = 0; i < 3; i++) { const a = i * Math.PI / 3, cx = Math.cos(a) * 0.25, cy = Math.sin(a) * 0.25, b = pos.length / 3; for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const s = v * 2 - 1; pos.push(cx * s, cy * s, u - 0.07); uv.push(u, 1 - (k + 1 - v) / 4); } ix.push(b, b + 1, b + 2, b, b + 2, b + 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); return g; });
  const FM = [1, 0.5].map((o) => new THREE.MeshBasicMaterial({ map: flashTex, transparent: true, opacity: o, depthWrite: false, side: THREE.DoubleSide, color: new THREE.Color(1.9, 1.6, 1.35) })); // 일반 합성: 밝은 벽 앞에서도 불꽃 색이 묻히지 않는다
  const F = Array.from({ length: 12 }, () => { const m = new THREE.Mesh(geos[0], FM[0]); m.visible = false; m.renderOrder = 11; scene.add(m); return { m, n: 0, t: 0 }; }); let fi = 0;
  // 탄피 3종: 소총(병목) · 권총 · 산탄 (탑뷰에서 보이도록 실물의 약 1.5배)
  const lat = (p) => new THREE.LatheGeometry(p.map(([r, y]) => new THREE.Vector2(r, y)), 9), brass = new THREE.MeshStandardMaterial({ color: 0xb08f55, metalness: 0.82, roughness: 0.36 }), hullM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.15 });
  const hull = lat([[0, -0.045], [0.0165, -0.045], [0.0165, -0.028], [0.0155, -0.028], [0.0155, 0.045], [0, 0.045]]); { const p = hull.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) c.set(p.getY(i) < -0.027 ? [0.55, 0.38, 0.12] : [0.42, 0.03, 0.02], i * 3); hull.setAttribute('color', new THREE.BufferAttribute(c, 3)); }
  const KD = { rifle: { g: lat([[0, -0.034], [0.0078, -0.034], [0.0078, 0.017], [0.0048, 0.024], [0.0048, 0.034], [0.0036, 0.03]]), m: brass, n: 2400, r: 0.0078, h: 0.03, tp: 0.3 }, pistol: { g: lat([[0, -0.016], [0.0078, -0.016], [0.0076, 0.016], [0.006, 0.013]]), m: brass, n: 1200, r: 0.0078, h: 0.012, tp: 2 }, hull: { g: hull, m: hullM, n: 300, r: 0.0165, h: 0.04, tp: 9 } };
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  // 탄피는 바닥에 계속 남는다. 멈춘 것은 0.5m 격자(grid)에 넣어 두고, 발·폭발이 닿으면 다시 움직인다(live). 바뀐 칸만 그래픽카드로 보낸다
  const KL = Object.values(KD), grid = new Map(), live = [], LIVE = 260, gk = (x, z) => Math.floor(x * 2) * 4096 + Math.floor(z * 2);
  KL.forEach((K, id) => { K.id = id; K.im = new THREE.InstancedMesh(K.g, K.m, K.n); K.im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); K.im.frustumCulled = false; K.im.receiveShadow = true; K.im.count = 0; K.next = 0; K.st = new Uint8Array(K.n); K.x = new Float32Array(K.n); K.z = new Float32Array(K.n); K.a = new Float32Array(K.n); K.c = new Int32Array(K.n); K.dirty = new Set(); K.im.onAfterRender = () => K.dirty.clear(); scene.add(K.im); });
  const put = (K, i, x, z, a) => { K.st[i] = 1; K.x[i] = x; K.z[i] = z; K.a[i] = a; const c = K.c[i] = gk(x, z), L = grid.get(c); if (L) L.push(K.id * 1e4 + i); else grid.set(c, [K.id * 1e4 + i]); };
  const take = (K, i) => { const L = grid.get(K.c[i]), j = L ? L.indexOf(K.id * 1e4 + i) : -1; if (j >= 0) { L[j] = L[L.length - 1]; L.pop(); if (!L.length) grid.delete(K.c[i]); } K.st[i] = 0; };
  const show = (o) => { m4.compose(v.set(o.x, o.y, o.z), q.setFromEuler(e.set(o.rx, o.ry, 0, 'YXZ')), one); o.K.im.setMatrixAt(o.i, m4); o.K.dirty.add(o.i); };
  const rest = (o) => { const K = o.K; if (Math.cos(o.rx - Math.PI / 2) < 0) o.ry += Math.PI; o.rx = Math.PI / 2; o.y = K.r; show(o); put(K, o.i, o.x, o.z, o.ry); };
  const wake = (K, i, vx, vy, vz) => { if (live.length >= LIVE) rest(live.shift()); const x = K.x[i], z = K.z[i], a = K.a[i]; take(K, i); K.st[i] = 2; const s = Math.hypot(vx, vz); live.push({ K, i, x, y: K.r, z, vx, vy, vz, rx: Math.PI / 2, ry: a, wx: vy > 0.5 ? rnd(-9, 9) * s : 0, wy: rnd(-3, 3) * s, b: 2, e: K === KD.hull ? 0.22 : 0.36, snd: K.snd, g: vy > 0.35 ? 0 : 1, t: 0, soft: API.soft && API.soft(x, z) }); };
  const dec = (a, d) => (a > d ? a - d : a < -d ? a + d : 0);
  // 바닥에서: 자기 축과 직각으로는 구르고 축 방향으로는 미끄러지다 선다. 병목 탄피는 좁은 쪽으로 휘어 구른다
  const roll = (o, dt, solid) => { const K = o.K, S = o.soft; o.t += dt; let s = Math.sin(o.ry), c = Math.cos(o.ry), al = dec(o.vx * s + o.vz * c, (S ? 9 : 4.5) * dt), pe = dec(o.vx * c - o.vz * s, (S ? 5.5 : 1.25) * dt);
    o.wy *= Math.exp(-(S ? 14 : 5) * dt); o.ry += o.wy * dt - pe * dt / K.tp; s = Math.sin(o.ry); c = Math.cos(o.ry); o.vx = al * s + pe * c; o.vz = al * c - pe * s;
    const nx = o.x + o.vx * dt, nz = o.z + o.vz * dt, sp = Math.abs(al) + Math.abs(pe); let hit = false; if (solid && solid(nx, o.z)) { o.vx *= -0.35; hit = true; } else o.x = nx; if (solid && solid(o.x, nz)) { o.vz *= -0.35; hit = true; } else o.z = nz; if (hit && sp > 0.6 && o.snd) o.snd(2, o.x, o.z, sp);
    const tg = Math.round((o.rx - Math.PI / 2) / Math.PI) * Math.PI + Math.PI / 2; o.rx += (tg - o.rx) * (1 - Math.exp(-18 * dt)); o.y = K.r + Math.abs(Math.cos(o.rx)) * K.h; return (sp < 0.07 && Math.abs(tg - o.rx) < 0.06) || o.t > 5; };
  const around = (x, z, R, f) => { const a0 = Math.floor((x - R) * 2), a1 = Math.floor((x + R) * 2), b0 = Math.floor((z - R) * 2), b1 = Math.floor((z + R) * 2); for (let a = a0; a <= a1; a++) for (let b = b0; b <= b1; b++) { const L = grid.get(a * 4096 + b); if (L) for (let j = L.length - 1; j >= 0; j--) { const id = L[j]; if (id === undefined) continue; f(KL[(id / 1e4) | 0], id % 1e4); } } };
  const FT = { d: 0, nx: 0, nz: 0 }, sole = (x, z, fx, fz, px, pz) => { const rx = px - x, rz = pz - z, t = Math.max(-0.05, Math.min(0.17, rx * fx + rz * fz)), nx = rx - fx * t, nz = rz - fz * t, d = Math.hypot(nx, nz); FT.d = d; FT.nx = d > 1e-4 ? nx / d : fz; FT.nz = d > 1e-4 ? nz / d : -fx; return d; }; // 발바닥(뒤꿈치~발끝 선분)까지의 거리와 밀려날 방향
  // 예광 줄기: 총구에서 표적까지 실제로 날아간다
  const TN = 28, tg = new THREE.BoxGeometry(1, 1, 1).translate(0, 0, -0.5), tm = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.5, 0.6), transparent: true, opacity: 0.6, depthWrite: false }), ti = new THREE.InstancedMesh(tg, tm, TN); ti.instanceMatrix.setUsage(THREE.DynamicDrawUsage); ti.frustumCulled = false; ti.count = 0; ti.renderOrder = 10; scene.add(ti); const tr = [];
  // 떨어진 탄창
  const mags = [];
  const fall = (o, dt, solid, floor) => { o.vy -= 9.8 * dt; const nx = o.x + o.vx * dt, nz = o.z + o.vz * dt; if (solid && solid(nx, o.z)) o.vx *= -0.35; else o.x = nx; if (solid && solid(o.x, nz)) o.vz *= -0.35; else o.z = nz; o.y += o.vy * dt; o.rx += o.wx * dt; o.ry += o.wy * dt; if (o.y < floor && o.vy < 0) { o.y = floor; o.b++; const hard = -o.vy, sf = API.soft && API.soft(o.x, o.z), fr = sf ? 0.34 : 0.62; /* 카펫·풀밭에서는 첫 닿음부터 죽는다 */ o.vy = hard * (o.b > 3 ? 0 : o.e * (sf ? 0.38 : 1) * rnd(0.7, 1.2)); o.vx = o.vx * fr + rnd(-0.25, 0.25) * hard * 0.3; o.vz = o.vz * fr + rnd(-0.25, 0.25) * hard * 0.3; o.wx *= rnd(-0.7, 0.6); o.wy *= 0.6; if (o.snd && o.b <= 2 && hard > 0.5) o.snd(o.b === 2 ? 1 : 0, o.x, o.z, hard); return o.b > 3 || hard < 0.45; } return false; };
  const API = {
    // p 총구 위치, d 총구 방향(단위 벡터), k 크기, o {sup, big}
    muzzle(p, dx, dy, dz, k, o = {}) {
      if (k > 0.12) { const f = F[fi++ % F.length], m = f.m; m.geometry = geos[(Math.random() * 4) | 0]; m.material = FM[0]; m.position.copy(p); m.rotation.set(0, 0, 0); m.lookAt(p.x + dx, p.y + dy, p.z + dz); m.rotateZ(rnd(0, 6.28)); f.k = k; const w = rnd(0.95, 1.35); m.scale.set(k * w, k * w, k * rnd(0.95, 1.4)); m.visible = true; f.n = 0; f.t = 0; }
      const ns = o.sup ? 0 : o.big ? 14 : k > 0.5 ? 5 : 3; for (let i = 0; i < ns; i++) { const s = rnd(5, 15), a = rnd(-0.28, 0.28) * (o.big ? 1.3 : 1); glow.add({ x: p.x, y: p.y, z: p.z, vx: (dx + dz * a) * s, vy: rnd(-0.6, 1.4), vz: (dz - dx * a) * s, g: 7, drag: 5, life: rnd(0.05, 0.16), s0: rnd(0.035, 0.07), s1: 0.02, a0: 0.9, c0: [1, 0.82, 0.45], c1: [0.9, 0.3, 0.05], pow: 0.9 }); } // 타다 남은 화약 알갱이
      const n = o.big ? 6 : o.sup ? 1 : 3; for (let i = 0; i < n; i++) { const s = rnd(1.2, 4.2) * (o.big ? 1.5 : 1), g = rnd(0.34, 0.44); smoke.add({ x: p.x + dx * 0.12 * i, y: p.y, z: p.z + dz * 0.12 * i, vx: dx * s + rnd(-0.35, 0.35), vy: rnd(0.05, 0.3), vz: dz * s + rnd(-0.35, 0.35), drag: 5, lift: 0.35, life: rnd(0.45, 1.0) * (o.big ? 1.5 : 1), s0: 0.14, s1: rnd(0.45, 0.85) * (o.big ? 1.6 : 1), a0: 0.26, c0: [g, g, g], pow: 1.6, st: rnd(0.6, 1) }); }
    },
    wisp(p) { const g = rnd(0.6, 0.72); smoke.add({ x: p.x, y: p.y, z: p.z, vx: rnd(-0.06, 0.06), vy: rnd(0.25, 0.45), vz: rnd(-0.06, 0.06), drag: 0.6, lift: 0.1, life: rnd(0.7, 1.2), s0: 0.05, s1: rnd(0.2, 0.34), a0: 0.2, fin: 0.12, c0: [g, g, g], pow: 1.4 }); }, // 달궈진 총구에서 피어오르는 연기
    eject(kind, p, vx, vy, vz, snd) {
      const K = KD[kind], i = K.next; K.next = (i + 1) % K.n; K.im.count = Math.max(K.im.count, i + 1); K.snd = snd; if (K.st[i] === 1) take(K, i); else if (K.st[i] === 2) { const j = live.findIndex((o) => o.K === K && o.i === i); if (j >= 0) live.splice(j, 1); } if (live.length >= LIVE) rest(live.shift()); K.st[i] = 2;
      live.push({ K, i, x: p.x, y: p.y, z: p.z, vx, vy, vz, rx: rnd(0, 6), ry: rnd(0, 6), wx: rnd(16, 38) * (Math.random() < 0.5 ? -1 : 1), wy: rnd(-14, 14), b: 0, e: kind === 'hull' ? 0.28 : 0.42, snd, g: 0, t: 0, soft: false });
      const g = 0.62; smoke.add({ x: p.x, y: p.y, z: p.z, vx: vx * 0.35, vy: 0.3, vz: vz * 0.35, drag: 4, life: 0.4, s0: 0.05, s1: 0.24, a0: 0.18, c0: [g, g, g], pow: 1.5 });
    },
    tracer(ax, ay, az, bx, by, bz, hot) { if (tr.length >= TN) tr.shift(); const l = Math.hypot(bx - ax, by - ay, bz - az); if (l < 0.6) return; tr.push({ ax, ay, az, dx: (bx - ax) / l, dy: (by - ay) / l, dz: (bz - az) / l, l, s: 0, hot }); },
    mag(srcs, vx, vz, ang, snd) { // 총에서 빠진 탄창 메시를 그대로 떨어뜨린다
      const g = new THREE.Group(); let c = null; for (const s of srcs) { s.updateWorldMatrix(true, false); const m = new THREE.Mesh(s.geometry, s.material); m.matrixAutoUpdate = false; m.castShadow = true; if (!c) { c = new THREE.Vector3(); let n = 0; const ix = s.geometry.index.array, p = s.geometry.attributes.position; for (let i = 0; i < ix.length; i += 31) { c.add(v.fromBufferAttribute(p, ix[i])); n++; } c.multiplyScalar(1 / n).applyMatrix4(s.matrixWorld); } m.matrix.copy(s.matrixWorld).premultiply(m4.makeTranslation(-c.x, -c.y, -c.z)); g.add(m); } if (!c) return;
      g.rotation.y = -ang; g.updateMatrix(); g.matrixAutoUpdate = false; if (mags.length >= 60) scene.remove(mags.shift().g); const sp = new THREE.Group(); sp.add(g); sp.position.copy(c); sp.rotation.set(0, ang, 0, 'YXZ'); scene.add(sp); mags.push({ g: sp, x: c.x, y: c.y, z: c.z, vx, vy: -0.6, vz, rx: 0, ry: ang, rz: 0, side: Math.random() < 0.5 ? -1 : 1, wx: rnd(-3, 3), wy: rnd(-2, 2), b: 0, e: 0.18, snd, live: true, gr: 0, t: 0 });
    },
    // 발이 (vx,vz)로 스치면 그 앞의 탄피·탄창이 차인다. yaw 발끝 방향
    foot(x, z, yaw, vx, vz) {
      const sp = Math.hypot(vx, vz); if (sp < 0.45 || sp > 14) return; const fx = Math.sin(yaw), fz = Math.cos(yaw), ux = vx / sp, uz = vz / sp;
      around(x + fx * 0.06, z + fz * 0.06, 0.22, (K, i) => { const d = sole(x, z, fx, fz, K.x[i], K.z[i]); if (d > 0.055 + K.r || (d > 0.02 && FT.nx * ux + FT.nz * uz < -0.15)) return; const s = Math.min(4.2, sp * rnd(0.4, 1.05)), a = rnd(-0.22, 0.22), kx = ux * 0.8 + FT.nx * 0.45 - uz * a, kz = uz * 0.8 + FT.nz * 0.45 + ux * a; wake(K, i, kx * s, Math.random() < 0.45 ? rnd(0.4, 1.1) * Math.min(1, s / 2.5) : 0, kz * s); if (K.snd) K.snd(2, x, z, s); });
      for (const o of mags) if ((!o.live || o.gr) && o.t2 !== fr && Math.abs(o.x - x) < 0.3 && Math.abs(o.z - z) < 0.3) { const d = sole(x, z, fx, fz, o.x, o.z); if (d > 0.1 || FT.nx * ux + FT.nz * uz < -0.1 || Math.hypot(o.vx, o.vz) > sp * 0.5) continue; const s = Math.min(2.2, sp * rnd(0.3, 0.55)); o.vx = (ux * 0.8 + FT.nx * 0.4) * s; o.vz = (uz * 0.8 + FT.nz * 0.4) * s; o.wy = rnd(-5, 5) * s; o.soft = API.soft && API.soft(o.x, o.z); if (!o.live) { o.live = true; o.gr = 1; o.t = 0; o.g.matrixAutoUpdate = true; } o.t2 = fr; if (o.snd) o.snd(2, o.x, o.z, s); }
    },
    // 발로 내려디딘 순간: 밟힌 탄피 수를 돌려주고, 밟힌 것은 옆으로 삐져나간다
    tread(x, z, yaw) { let n = 0; const fx = Math.sin(yaw), fz = Math.cos(yaw); around(x + fx * 0.06, z + fz * 0.06, 0.26, (K, i) => { if (sole(x, z, fx, fz, K.x[i], K.z[i]) > 0.085) return; n++; if (Math.random() < 0.7) { const s = rnd(0.25, 0.95); wake(K, i, FT.nx * s + rnd(-0.12, 0.12), 0, FT.nz * s + rnd(-0.12, 0.12)); } }); return n; },
    scatter(x, z, R, pw) { let n = 0; around(x, z, R, (K, i) => { const dx = K.x[i] - x, dz = K.z[i] - z, d = Math.hypot(dx, dz); if (d > R || n > 160) return; n++; const s = pw * (1 - d / R) * rnd(0.5, 1.1), k = s / (d + 0.05); wake(K, i, dx * k + rnd(-0.3, 0.3) * s, s * rnd(0.25, 0.6), dz * k + rnd(-0.3, 0.3) * s); }); for (const o of mags) { const dx = o.x - x, dz = o.z - z, d = Math.hypot(dx, dz); if (d < R) { const s = pw * 0.5 * (1 - d / R) / (d + 0.05); o.vx = dx * s; o.vz = dz * s; o.wy = rnd(-8, 8); if (!o.live) { o.live = true; o.gr = 1; o.t = 0; o.g.matrixAutoUpdate = true; } } } }, // 폭압에 흩어진다
    stat: () => ({ n: KL.map((K) => K.im.count), live: live.length, mags: mags.length, K: KL, M: mags }),
    // 피탄: 벽=파편·먼지 원뿔·불꽃, 사람=피 안개 (nx,nz = 튀어나오는 방향)
    wall(x, y, z, nx, nz, metal, pw = 1, mat = 'wall', dx = -nx, dz = -nz) { // pw 탄의 힘, mat 맞은 재질, (dx,dz) 탄이 날아온 방향
      const n = metal ? 10 : 4; for (let i = 0; i < n; i++) { const a = rnd(-1, 1), s = rnd(2, 9); STR.add(x, y, z, (nx - nz * a) * s, rnd(-1, 4), (nz + nx * a) * s, rnd(0.08, 0.3), rnd(0.008, 0.015), rnd(0.6, 1.1), 11, 2.5); }
      if (metal && mat === 'wall') mat = 'metal'; const M = mat === 'wood' ? GROUND.wood : mat === 'metal' ? GROUND.metal : GROUND.concrete, d = dx * nx + dz * nz, rx = dx - 2 * d * nx, rz = dz - 2 * d * nz, hx = nx * 0.75 + rx * 0.5, hz = nz * 0.75 + rz * 0.5; // 비껴 맞으면 먼지도 비껴 난다
      if (mat !== 'metal') { const T = M.t.map((c) => c * rnd(1, 1.2)); // 벽에서 뿜는 가는 줄기 → 그 자리에 남아 흘러내리는 가루
        for (let i = 0; i < 8; i++) { const f = i / 7, a = rnd(-0.3, 0.3), s = (0.8 + 6.5 * f) * pw * rnd(0.8, 1.2); smoke.add({ x: x + hx * 0.05, y, z: z + hz * 0.05, vx: (hx - hz * a) * s, vy: rnd(0, 0.5) + 0.5 * f, vz: (hz + hx * a) * s, drag: 7, g: 0.3, life: rnd(0.5, 0.9) * (1.2 - 0.4 * f), s0: 0.06, s1: rnd(0.34, 0.62) * pw, a0: 0.5, c0: T, pow: 1.4, st: 0.9 }); }
        for (let i = 0; i < 3; i++) smoke.add({ x: x + nx * 0.1, y: y + rnd(-0.05, 0.1), z: z + nz * 0.1, vx: nx * 0.5 + rnd(-0.25, 0.25), vy: rnd(-0.05, 0.2), vz: nz * 0.5 + rnd(-0.25, 0.25), drag: 2.5, g: 0.12, life: rnd(1.2, 2.4), s0: 0.18, s1: rnd(0.7, 1.15) * pw, a0: 0.34, fin: 0.05, c0: T, pow: 1.5 }); }
      else smoke.add({ x, y, z, vx: nx * 0.6, vy: 0.2, vz: nz * 0.6, drag: 4, life: 0.5, s0: 0.05, s1: 0.3 * pw, a0: 0.22, c0: [0.3, 0.3, 0.3], pow: 1.6, st: 0.8 });
      if (Math.random() < 0.8) debris(x + nx * 0.06, y, z + nz * 0.06, Math.round(2 + 2.5 * pw * Math.random()), M.c, 2.2 * pw, 0.03 * pw, nx || nz ? Math.atan2(hx, hz) : null, M.k, { up: 0.5 });
    },
    // 옷에 맞음: 탄이 지나간 쪽으로 길게 튀는 어두운 먼지 세 가닥
    cloth(x, y, z, dx, dz) { for (let i = 0; i < 3; i++) { const a = rnd(-0.7, 0.7), s = (i ? 1 : -0.7) * rnd(1.2, 3), g = rnd(0.13, 0.19); smoke.add({ x, y: y + rnd(-0.05, 0.05), z, vx: (dx - dz * a) * s, vy: rnd(0, 0.7), vz: (dz + dx * a) * s, drag: 6, g: 0.6, life: rnd(0.22, 0.42), s0: 0.07, s1: rnd(0.2, 0.34), a0: 0.42, c0: [g, g * 0.92, g * 0.8], pow: 1.5, st: 1 }); } },
    blood(x, y, z, dx, dz) { for (let i = 0; i < 5; i++) { const a = rnd(-0.45, 0.45), s = rnd(1, 4.2), r = rnd(0.16, 0.27); smoke.add({ x: x + dx * 0.12, y: y + rnd(-0.06, 0.06), z: z + dz * 0.12, vx: (dx - dz * a) * s, vy: rnd(-0.2, 0.9), vz: (dz + dx * a) * s, drag: 5, g: 2.2, life: rnd(0.18, 0.42), s0: 0.06, s1: rnd(0.18, 0.4), a0: 0.6, c0: [r, 0.012, 0.01], raw: 1, pow: 1.2 }); }
      for (let i = 0; i < 5; i++) { const a = rnd(-0.5, 0.5), s = rnd(2, 5); smoke.add({ x, y, z, vx: (dx - dz * a) * s, vy: rnd(0, 1.6), vz: (dz + dx * a) * s, drag: 1.2, g: 9, life: rnd(0.25, 0.5), s0: 0.05, s1: 0.035, a0: 0.95, c0: [0.13, 0.006, 0.005], raw: 1, pow: 0.4 }); } },
    update(dt, solid) {
      for (const f of F) if (f.m.visible) { f.n++; if (f.n > 1) f.t += dt; if (f.n < 9 && f.m.material === FM[0] && f.t > 0.026 && f.n > 2) { f.m.material = FM[1]; f.m.scale.multiplyScalar(0.8); f.m.scale.z *= 1.25; f.n = 9; } else if (f.n > 9 && f.t > 0.058) f.m.visible = false; else if (f.n === 8) f.n = 7; } // 프레임 수가 아니라 시간으로: 주사율이 높아도 똑같이 보인다
      fr++;
      for (let i = live.length - 1; i >= 0; i--) { const o = live[i]; if (!o.g) { if (fall(o, dt, solid, o.K.r + Math.abs(Math.cos(o.rx)) * o.K.h)) { o.g = 1; o.vy = 0; o.soft = API.soft && API.soft(o.x, o.z); } show(o); } else if (roll(o, dt, solid)) { live.splice(i, 1); rest(o); } else show(o); }
      for (const K of KL) if (K.dirty.size) { const A = K.im.instanceMatrix; A.clearUpdateRanges(); for (const i of K.dirty) A.addUpdateRange(i * 16, 16); A.needsUpdate = true; }
      for (const o of mags) if (o.live) { // 탄창: 떨어져 옆으로 눕고, 차이면 돌면서 미끄러진다
        if (!o.gr) { if (fall(o, dt, solid, 0.02 + 0.07 * Math.abs(Math.cos(o.rz)))) { o.gr = 1; o.t = 0; o.wx = 0; o.soft = API.soft && API.soft(o.x, o.z); } }
        else { o.t += dt; const sp = Math.hypot(o.vx, o.vz), k = sp > 1e-4 ? Math.max(0, sp - (o.soft ? 7 : 3.4) * dt) / sp : 0; o.vx *= k; o.vz *= k; o.wy *= Math.exp(-5 * dt); o.ry += o.wy * dt; const nx = o.x + o.vx * dt, nz = o.z + o.vz * dt; if (solid && solid(nx, o.z)) o.vx *= -0.3; else o.x = nx; if (solid && solid(o.x, nz)) o.vz *= -0.3; else o.z = nz;
          const f = 1 - Math.exp(-15 * dt), tx = Math.round(o.rx / Math.PI) * Math.PI, tz = o.side * Math.PI / 2; o.rx += (tx - o.rx) * f; o.rz += (tz - o.rz) * f; o.y = 0.02 + 0.07 * Math.abs(Math.cos(o.rz)); if (sp < 0.04 && o.t > 0.4) o.live = false; }
        o.g.rotation.set(o.rx, o.ry, o.rz, 'YXZ'); o.g.position.set(o.x, o.y, o.z); if (!o.live) { o.g.updateMatrix(); o.g.matrixAutoUpdate = false; } }
      let k = 0; for (let i = tr.length - 1; i >= 0; i--) { const t = tr[i]; t.s += dt * 150; if (t.s - 2.4 > t.l) tr.splice(i, 1); } for (const t of tr) { const h = Math.min(t.s, t.l), l = h - Math.max(0, t.s - (t.hot ? 1.9 : 1.1)); if (l <= 0.01) continue; const w = t.hot ? 0.022 : 0.012; v.set(t.ax + t.dx * h, t.ay + t.dy * h, t.az + t.dz * h); q.setFromUnitVectors(ZP, V2.set(t.dx, t.dy, t.dz)); m4.compose(v, q, V3.set(w, w, l)); ti.setMatrixAt(k++, m4); } ti.count = k; if (k) ti.instanceMatrix.needsUpdate = true;
    },
    warm() { m4.makeTranslation(0, -50, 0); for (const k in KD) { KD[k].im.setMatrixAt(0, m4); KD[k].dirty.add(0); KD[k].im.count = Math.max(1, KD[k].im.count); } ti.setMatrixAt(0, m4); ti.count = 1; for (const f of F) { f.m.visible = true; f.m.position.set(0, -50, 0); f.n = 9; f.t = 1; } F[1].m.material = FM[1]; },
  };
  let fr = 0; return API;
}
const ZP = new THREE.Vector3(0, 0, 1), V2 = new THREE.Vector3(), V3 = new THREE.Vector3();
// 바닥 재질마다: 먼지 색(빛 받는 정도), 파편 색, 조각 모양(0 덩이 1 가시 2 얇은 조각), 젖은 정도
const GROUND = {
  concrete: { t: [0.4, 0.37, 0.33], c: [0x8c8780, 0xa39c90, 0x6d6a64, 0x56534e], k: 0 }, tile: { t: [0.5, 0.49, 0.46], c: [0xb9b6ae, 0xd0ccc2, 0x8d8a84], k: 2 },
  wood: { t: [0.38, 0.3, 0.21], c: [0x7a5636, 0x5a3e26, 0x94714a, 0x3b2a1a], k: 1 }, carpet: { t: [0.33, 0.31, 0.29], c: [0x4a4642, 0x6d6a64, 0x8c8780], k: 0, d: 0.7 },
  grass: { t: [0.2, 0.145, 0.09], c: [0x33251a, 0x4a3524, 0x241a12, 0x3c4a22], k: 0, d: 1.25 }, leaf: { t: [0.21, 0.155, 0.1], c: [0x4a3524, 0x6a4a22, 0x33251a], k: 2 },
  wet: { t: [0.27, 0.26, 0.25], c: [0x5a5853, 0x47453f, 0x6d6a64], k: 0, d: 0.7, w: 0.5 }, puddle: { t: [0.42, 0.44, 0.46], c: [0x5a5853, 0x47453f], k: 0, d: 0.5, w: 1 }, metal: { t: [0.2, 0.19, 0.18], c: [0x3c4044, 0x6a6f74, 0x22262a], k: 2, d: 0.45 },
};
// 바닥 자국: 그을음, 파인 자리, 바깥으로 긁힌 줄, 흩어진 가루
const marks = () => [0, 1, 2].map((k) => { const n = 512, c = document.createElement('canvas'); c.width = c.height = n; const b = document.createElement('canvas'); b.width = b.height = n; const x = c.getContext('2d'), y = b.getContext('2d'), h = n / 2; y.fillStyle = '#808080'; y.fillRect(0, 0, n, n); let sd = 91 + k * 37; const R = (a, e) => { sd = (sd * 16807) % 2147483647; return a + (sd / 2147483647) * (e - a); };
  const dot = (g, px, py, r, col, a) => { const q = g.createRadialGradient(px, py, 0, px, py, r); q.addColorStop(0, `rgba(${col},${a})`); q.addColorStop(1, `rgba(${col},0)`); g.fillStyle = q; g.fillRect(px - r, py - r, r * 2, r * 2); };
  for (let i = 0; i < 130; i++) { const a = R(0, 6.28), l = Math.pow(R(0, 1), 0.7) * 0.3 * n; dot(x, h + Math.cos(a) * l, h + Math.sin(a) * l, R(0.03, 0.14) * n, '12,10,9', R(0.12, 0.3)); }
  for (let i = 0; i < 46; i++) { const a = R(0, 6.28), l0 = R(0.05, 0.14) * n, l1 = R(0.2, 0.47) * n, w = R(1.2, 7), dk = R(0, 1) < 0.72, m = 22; for (let j = 0; j < m; j++) { const t = j / m, l = l0 + (l1 - l0) * t; dot(x, h + Math.cos(a + 0.05 * Math.sin(t * 3 + i)) * l, h + Math.sin(a + 0.05 * Math.sin(t * 3 + i)) * l, w * (1 - t * 0.6) + 2, dk ? '14,12,10' : '150,144,133', (1 - t) * (dk ? 0.7 : 0.42)); } } // 사방으로 긁힌 줄
  for (let i = 0; i < 260; i++) { const a = R(0, 6.28), l = R(0.1, 0.46) * n; dot(x, h + Math.cos(a) * l, h + Math.sin(a) * l, R(1, 3.2), R(0, 1) < 0.6 ? '30,27,24' : '150,144,134', R(0.2, 0.7) * (1 - l / (0.5 * n))); }
  for (let i = 0; i < 34; i++) { const a = R(0, 6.28), l = R(0, 0.075) * n; dot(x, h + Math.cos(a) * l, h + Math.sin(a) * l, R(0.02, 0.055) * n, i % 4 ? '24,21,19' : '92,87,80', 0.42); dot(y, h + Math.cos(a) * l, h + Math.sin(a) * l, R(0.03, 0.06) * n, '0,0,0', 0.22); }
  for (let i = 0; i < 40; i++) { const a = R(0, 6.28), l = R(0.085, 0.12) * n; dot(y, h + Math.cos(a) * l, h + Math.sin(a) * l, R(6, 15), '255,255,255', 0.28); } // 파인 자리 둘레에 밀려 올라온 턱
  const t = new THREE.CanvasTexture(c), u = new THREE.CanvasTexture(b); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return new THREE.MeshStandardMaterial({ map: t, bumpMap: u, bumpScale: 5, roughness: 1, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, vertexColors: true }); });
let MARK = null; share(() => [MARK]);
export function createFX(scene) {
  const smoke = new Pool(scene, 520, false, 9), glow = new Pool(scene, 380, true, 10), STR = new Streaks(scene), SMK = new Smoke(), GUN = gunFX(scene, smoke, glow, (...a) => debris(...a), STR, (x, z) => gnd(x, z)); SMK.pool(smoke.pts, glow.pts);
  let surf = () => 'concrete', roof = null, px = () => false, AMB = null; const lite = () => GFX.q === 0 || px(), gnd = (x, z) => GROUND[surf(x, z)] || GROUND.concrete;
  // 파편: 튀고 구르다 멈추면 그 자리에 남는다(오래된 것부터 새 조각으로 바뀐다)
  const DN = 700, deb = new THREE.InstancedMesh(shardGeo(), new THREE.MeshStandardMaterial({ roughness: 0.9, side: THREE.DoubleSide }), DN); deb.instanceMatrix.setUsage(THREE.DynamicDrawUsage); deb.castShadow = true; deb.frustumCulled = false; deb.count = 0; scene.add(deb);
  deb.setColorAt(0, new THREE.Color(1, 1, 1)); const D = [], m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3(), col = new THREE.Color(); let dn = 0;
  const SHP = [[1, 0.75, 0.8], [2.6, 0.32, 0.38], [1.25, 0.2, 1]];
  const scorch = []; if (!MARK) MARK = marks();
  // 자국은 벽을 넘지 않는다: 가운데에서 막힘없이 닿는 자리에만 그린다
  function addScorch(x, z, s, solid) { let m; const g = new THREE.PlaneGeometry(1, 1, 18, 18).rotateX(-Math.PI / 2), p = g.attributes.position, c = new Float32Array(p.count * 4), a = rnd(0, 6.28), ca = Math.cos(a), sa = Math.sin(a), br = rnd(0.8, 1.05);
    for (let i = 0; i < p.count; i++) { const X = p.getX(i) * s, Z = p.getZ(i) * s, wx = x + X * ca + Z * sa, wz = z - X * sa + Z * ca; let k = 1; if (solid) for (let j = 1; j <= 10; j++) if (solid(x + (wx - x) * j / 10, z + (wz - z) * j / 10)) { k = 0; break; } c.set([br, br, br, k], i * 4); } g.setAttribute('color', new THREE.BufferAttribute(c, 4));
    if (scorch.length >= 30) { m = scorch.shift(); m.geometry.dispose(); m.geometry = g; } else { m = new THREE.Mesh(g); m.renderOrder = 1; m.receiveShadow = true; scene.add(m); } m.material = MARK[(Math.random() * 3) | 0]; m.position.set(x, 0.025, z); m.rotation.y = a; m.scale.set(s, 1, s); m.updateMatrix(); m.matrixAutoUpdate = false; scorch.push(m); }
  function dustFall(x, z, R, n, solid) { for (let i = 0; i < n * 1.7; i++) { const a = rnd(0, 6.28), l = Math.sqrt(Math.random()) * R, px = x + Math.cos(a) * l, pz = z + Math.sin(a) * l, g = rnd(0.34, 0.46); if (solid && solid(px, pz)) continue; smoke.add({ x: px, y: rnd(1.9, 2.5), z: pz, vx: rnd(-0.1, 0.1), vy: -0.2, vz: rnd(-0.1, 0.1), g: 1.1, drag: 1.4, life: rnd(1.2, 2.4), s0: 0.035, s1: rnd(0.09, 0.22), a0: 0.17, fin: rnd(0.1, 0.4), c0: [g, g * 0.96, g * 0.88], pow: 1.2 }); } } // 충격으로 천장에서 떨어지는 먼지
  const drop = (o) => { const j = D.indexOf(o); if (j >= 0) D.splice(j, 1); };
  function debris(x, y, z, n, colors, speed, size, dir, kind = 0, o = {}) { for (let i = 0; i < n; i++) { const id = dn; dn = (dn + 1) % DN; deb.count = Math.max(deb.count, id + 1); const old = D.find((w) => w.id === id); if (old) drop(old); let a = rnd(0, 6.28); if (dir != null && Math.random() < 0.7) a = Math.PI / 2 - dir + rnd(-0.55, 0.55); const sp = rnd(0.3, 1) * speed, S = SHP[kind]; deb.setColorAt(id, col.setHex(colors[(Math.random() * colors.length) | 0]).multiplyScalar(rnd(0.75, 1.1)));
    D.push({ id, x, y, z, vx: Math.cos(a) * sp, vy: rnd(1.5, 5.5) * (o.up || 1), vz: Math.sin(a) * sp, rx: rnd(0, 6), ry: rnd(0, 6), rv: rnd(-14, 14), s: rnd(0.4, 1) * size, a: S[0] * rnd(0.7, 1.2), b: S[1] * rnd(0.6, 1.2), c: S[2], dr: o.drag || 0.35, t: 0, tr: o.trail ? rnd(0.25, 0.6) : 0, tc: o.tint, te: 0, ox: x, oz: z, r0: o.r0 || 0 }); } }
  const put = (o) => { m4.compose(v.set(o.x, o.y, o.z), q.setFromEuler(e.set(o.rx, o.ry, 0)), sc.set(o.s * o.a, o.s * o.b, o.s * o.c)); deb.setMatrixAt(o.id, m4); };
  // 가벼운 연기: 가장 낮은 화질이거나 흐르는 연기 자리가 다 찼을 때. 땅을 훑는 먼지와 솟는 연기를 작은 덩이 여럿으로 나눈다
  function lumps(kind, x, z, K, T, solid, dir, y = 0.25) { const bg = kind === 'bang', br = kind === 'breach', n = Math.round((bg ? 10 : 20) * Math.min(1.8, K)), air = y > 2;
    const one = (a, r, s, vy, o) => { const px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r, b = rnd(0.55, 1.2); if (solid && solid(px, pz)) return; smoke.add({ x: px, z: pz, vx: Math.sin(a) * s, vy, vz: Math.cos(a) * s, c0: o.c.map((c) => c * b), fin: 0.03, pow: 1.4, ...o }); };
    for (let i = 0; i < n; i++) { const a = br && dir != null ? dir + rnd(-1, 1) : (i + rnd(-0.4, 0.4)) / n * 6.28, s = rnd(br ? 5 : 4, bg ? 7 : br ? 16 : 17) * Math.sqrt(K); one(a, rnd(0.1, 0.5) * K, s, rnd(0, 0.5), { y: air ? y : rnd(0.12, 0.45), drag: rnd(3, 4.6), lift: 0.1, life: rnd(1.3, 3.2), s0: (bg ? 0.55 : 0.6) * K, s1: rnd(1.2, 2.4) * K, a0: rnd(0.28, 0.5), st: 0.3, c: T }); }
    for (let i = 0; i < n * 0.8; i++) { const c = bg ? T : T.map((v, j) => v * 0.3 + [0.06, 0.054, 0.048][j]); one(br && dir != null ? dir + rnd(-0.5, 0.5) : rnd(0, 6.28), rnd(0, 0.35) * K, rnd(0.2, br ? 7 : 2.4), air ? rnd(-0.5, 0.8) : rnd(0.5, bg ? 1.5 : 3.6) * Math.sqrt(K), { y: air ? y : rnd(0.2, 0.7), drag: 2.4, lift: 0.3, life: rnd(1.8, 4.4), s0: (bg ? 0.7 : 1.05) * K, s1: rnd(1.7, 2.9) * K, a0: bg ? 0.38 : rnd(0.5, 0.75), c }); } }
  const splash = (x, z, k) => { for (let i = 0; i < 46 * k; i++) { const a = rnd(0, 6.28), sp = rnd(1, 5.5); smoke.add({ x, y: 0.1, z, vx: Math.cos(a) * sp, vy: rnd(3, 8.5), vz: Math.sin(a) * sp, drag: 0.5, g: 9.8, life: rnd(0.6, 1.3), s0: rnd(0.05, 0.16), s1: rnd(0.1, 0.3), a0: 0.6, c0: [0.5, 0.54, 0.58], pow: 0.6 }); } }; // 고인 물이 솟았다 쏟아진다
  const sparks = (x, y, z, n, v0, v1, up, l0, l1, dir) => { for (let i = 0; i < n; i++) { let a = rnd(0, 6.28); if (dir != null && Math.random() < 0.6) a = dir + rnd(-0.6, 0.6); const sp = rnd(v0, v1); STR.add(x, y + rnd(0, 0.3), z, Math.sin(a) * sp, rnd(0, up), Math.cos(a) * sp, rnd(l0, l1), rnd(0.01, 0.022), rnd(0.5, 1.2), 9.5, 2.2); } };

  return {
    gun: GUN, smoke: (o) => smoke.add(o), env(a, b, c) { surf = a; roof = b; px = c; },
    // 섬광탄: 아주 짧은 흰 번쩍임 + 마그네슘 불티 + 옅은 흰 연기. 바닥을 파지 않고 작은 그을음만 남긴다
    flashbang(x, z, solid) {
      const L = lite(); glow.add({ x, y: 0.4, z, vx: 0, vy: 0, vz: 0, life: 0.06, s0: 2.6, s1: 3.6, a0: 1, c0: [2.6, 2.7, 2.9], pow: 1, rv: 0 }); glow.add({ x, y: 0.3, z, vx: 0, vy: 0, vz: 0, life: 0.16, s0: 0.7, s1: 1.1, a0: 0.9, c0: [2.4, 2.2, 1.9], c1: [1.2, 0.6, 0.25], pow: 2 });
      if (L || !SMK.blast('bang', x, z, { solid, roof, tint: [0.56, 0.57, 0.58], soot: [0.5, 0.5, 0.5], dust: 1 })) lumps('bang', x, z, 0.8, [0.5, 0.51, 0.52], solid);
      for (let i = 0; i < 60; i++) { const a = rnd(0, 6.28), sp = rnd(5, 19); STR.add(x, rnd(0.08, 0.35), z, Math.cos(a) * sp, rnd(0.5, 7), Math.sin(a) * sp, rnd(0.14, 0.5), rnd(0.01, 0.022), rnd(0.7, 1.4), 9, 3); }
      debris(x, 0.1, z, 7, [0x2a2d30, 0x4a4e52, 0x8c8780], 4, 0.035); if (roof && roof(x, z)) dustFall(x, z, 3.2, 7, solid); addScorch(x, z, 0.9, solid);
    },
    // kind: frag 수류탄·자폭 드론 / breach 문 폭파 / big 폭발물. 한두 프레임 번쩍 → 땅을 훑는 먼지 고리 → 솟는 연기 기둥 → 조각과 가루 → 옅은 연무
    explosion(x, z, size = 1, kind = 'frag', solid, dir, y = 0.25) {
      const L = lite(), B = kind === 'big', K = B ? 1.9 : size, g = gnd(x, z), br = kind === 'breach', air = y > 2, W = br ? GROUND.wood : g;
      glow.add({ x, y: Math.max(0.5, y), z, vx: 0, vy: 0, vz: 0, life: B ? 0.06 : 0.05, s0: 2.5 * K, s1: 3.6 * K, a0: 0.9, c0: [2.4, 1.9, 1.3], pow: 1 });
      const T = (br ? [0.42, 0.37, 0.3] : g.t).map((c) => c * 0.72); if (L || !SMK.blast(kind, x, z, { size: B ? 1 : size, solid, roof, dir, y, tint: T, dust: g.d || 1, wet: (g.w || 0) > 0.8 })) lumps(kind, x, z, K, T, solid, dir, y);
      sparks(x, air ? y : 0.3, z, Math.round((B ? 90 : 34) * (br ? 0.8 : 1)), 5, B ? 26 : 19, B ? 11 : 7, 0.15, B ? 1.1 : 0.6, dir);
      if (air) { debris(x, y, z, 22, GROUND.metal.c, 8, 0.05, null, 2, { up: 0.3 }); return; }
      const up = B ? 1.9 : 1.35, t = { trail: 1, tint: W.t.map((c) => c * 0.6), up, r0: B ? 3.4 : 1.5 }; debris(x, 0.25, z, B ? 26 : 9, W.c, B ? 11 : 7.5, B ? 0.3 : 0.2, dir, W.k, t); // 꼬리를 끌며 날아가는 큰 조각
      debris(x, 0.2, z, B ? 90 : 34, W.c, B ? 14 : 9, B ? 0.16 : 0.11, dir, W.k, { up: up * 0.9 }); debris(x, 0.2, z, B ? 120 : 52, g.c, B ? 15 : 10, 0.062, dir, g.k, { up }); if (br) debris(x, 1.1, z, 16, [0x6a6f74, 0x3c4044, 0x8c8780], 9, 0.04, dir, 2);
      if ((g.w || 0) > 0.8) splash(x, z, B ? 2 : 1); dustFall(x, z, B ? 9 : 5, B ? 34 : 16, roof && roof(x, z) ? solid : () => true); addScorch(x, z, B ? 6.4 : (br ? 2.4 : 3.5) * size, solid);
    },
    puff(x, y, z, hex, size, life) { const c = C(hex).map((k) => k * 1.5), R = 0.24 * (1 + 3 * size); for (let i = 0; i < 3; i++) { const b = rnd(0.75, 1.1), a = rnd(0, 6.28), s = rnd(0.2, 0.7); smoke.add({ x: x + Math.sin(a) * R * 0.18, y: y + rnd(-0.05, 0.08), z: z + Math.cos(a) * R * 0.18, vx: Math.sin(a) * s, vy: rnd(0.05, 0.35), vz: Math.cos(a) * s, drag: 2, life: life * rnd(1.2, 1.7), s0: 0.16, s1: R * rnd(0.6, 1), a0: 0.36, c0: c.map((k) => k * b), pow: 1.5, st: 0.5 }); } },
    update(dt, cam, h, solid, units, drones, p) {
      if (!AMB) { AMB = { h: new THREE.Vector3(), s: new THREE.Vector3() }; for (const l of scene.children) if (l.isHemisphereLight) AMB.h.set(l.color.r * 0.7 + l.groundColor.r * 0.3, l.color.g * 0.7 + l.groundColor.g * 0.3, l.color.b * 0.7 + l.groundColor.b * 0.3).multiplyScalar(l.intensity / 3.14 * 1.6); else if (l.isDirectionalLight && !AMB.s.x) AMB.s.set(l.color.r, l.color.g, l.color.b).multiplyScalar(l.intensity / 3.14); }
      if (!AMB.g) { AMB.g = 1; for (const a of [AMB.h, AMB.s]) { const y = a.x * 0.3 + a.y * 0.59 + a.z * 0.11; a.lerp(v.set(y, y, y), 0.72); } } let sp = null; if (p && p.alive && !p.down && p.ltK > 0.02 && solid) { const dx = Math.sin(p.ang), dz = Math.cos(p.ang); let r = 0.4; while (r < 12 && !solid(p.x + dx * r, p.z + dz * r)) r += 0.3; sp = { x: p.x + dx * 0.4, y: 1.35, z: p.z + dz * 0.4, r, dx, dy: -0.03, dz, k: 0.75 * p.ltK * (p.wlight || 1) * (p.dk ?? 1) }; } // 손전등이 연기를 비춘다
      SMK.light(AMB.h, AMB.s, sp); SMK.update(dt, units, drones); if (lite()) lowStep(cam);
      GUN.update(dt, solid); STR.update(dt, cam, solid);
      const live = D.length; for (let i = D.length - 1; i >= 0; i--) { const o = D[i]; o.t += dt;
        const dr = Math.exp(-o.dr * dt); o.vx *= dr; o.vz *= dr; o.vy -= 12 * dt; const nx = o.x + o.vx * dt, nz = o.z + o.vz * dt; if (solid && solid(nx, nz)) { o.vx *= -0.35; o.vz *= -0.35; } else { o.x = nx; o.z = nz; } o.y += o.vy * dt; o.rx += o.rv * dt; o.ry += o.rv * 0.7 * dt;
        if (o.tr > 0 && o.t < o.tr && !lite() && Math.hypot(o.x - o.ox, o.z - o.oz) > o.r0) { o.te += dt; while (o.te > 0.022) { o.te -= 0.022; const f = 1 - o.t / o.tr, T = o.tc; smoke.add({ x: o.x, y: Math.max(0.05, o.y), z: o.z, vx: o.vx * 0.08, vy: 0.15, vz: o.vz * 0.08, drag: 2, life: rnd(0.5, 1.1), s0: 0.07 + o.s * 0.6, s1: 0.3 + 0.35 * f, a0: 0.3 * f, c0: T, pow: 1.5 }); } }
        const fl = o.s * o.b * 0.45; if (o.y < fl) { o.y = fl; o.vy = -o.vy * 0.3; o.vx *= 0.55; o.vz *= 0.55; o.rv *= 0.5; if ((Math.abs(o.vy) < 0.45 && Math.hypot(o.vx, o.vz) < 0.3) || o.t > 5) { o.rx = Math.round(o.rx / Math.PI) * Math.PI + rnd(-0.12, 0.12); put(o); D.splice(i, 1); continue; } } put(o); }
      if (live) { deb.instanceMatrix.needsUpdate = true; deb.instanceColor.needsUpdate = true; }
      smoke.update(dt, cam, h, solid); glow.update(dt, cam, h, solid);
    },
    sift(x, z, R, n) { dustFall(x, z, R, n); }, // 흔들린 천장에서 떨어지는 가루
    glint(x, y, z) { glow.add({ x, y, z, vx: 0, vy: 0, vz: 0, life: 0.26, s0: 0.15, s1: 0.18, a0: 0.9, c0: [1.5, 0.72, 0.14], pow: 0.7, rv: 0 }); }, // 경보가 울리는 차의 깜빡이
    clear() { SMK.clear(); STR.p.length = 0; smoke.p.length = 0; glow.p.length = 0; D.length = 0; deb.count = 0; dn = 0; for (const m of scorch) { scene.remove(m); m.geometry.dispose(); } scorch.length = 0; },
    warm() { STR.add(0, -50, 0, 1, 0, 0, 0.05, 0.02); GUN.warm(); smoke.add({ x: 0, y: -50, z: 0, vx: 0, vy: 0, vz: 0, life: 0.05, s0: 1, s1: 1, a0: 0.01, c0: [1, 1, 1] }); glow.add({ x: 0, y: -50, z: 0, vx: 0, vy: 0, vz: 0, life: 0.05, s0: 1, s1: 1, a0: 0.01, c0: [1, 1, 1] }); debris(0, -50, 0, 1, [0x888888], 0, 0.1); for (let i = 0; i < 3; i++) { addScorch(0, -50, 0.1); scorch[i].material = MARK[i]; } },
  };
}
