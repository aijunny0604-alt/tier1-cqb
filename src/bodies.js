// 물건 강체 계산: 상자와 원통. 고정 간격으로 돌리고 화면은 두 상태 사이를 이어 그린다. 멈춘 것은 재워 계산하지 않는다
// 닿는 점을 모아 충격량을 여러 번 나눠 푸는 방식. 바닥·벽(격자)·가구 상자·다른 물건과 닿는다. 사람은 물건을 밀 뿐, 물건이 사람을 막지 않는다
import * as THREE from 'three';
const H = 1 / 90, ITER = 6, SLOP = 0.003, hyp = Math.hypot;
const _q = new THREE.Quaternion(), _q0 = new THREE.Quaternion();
let uid = 0;
export class Body {
  // hx,hy,hz 반 크기, cyl 이면 y 축이 둘레 축(hx 반지름)
  constructor(o) { Object.assign(this, { id: uid++, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0, qx: 0, qy: 0, qz: 0, qw: 1, e: 0.18, mu: 0.55, roll: 0, cyl: false, still: 0, sleep: false, hits: 0, age: 0, R: new Float64Array(9) }, o); const { hx, hy, hz } = this, m = this.m = Math.max(0.05, this.m || 1), a = Math.max(hx, 0.035) ** 2, b = Math.max(hy, 0.035) ** 2, c = Math.max(hz, 0.035) ** 2; this.im = 1 / m; this.ix = 3 / (m * (b + c)); this.iy = 3 / (m * (a + c)); this.iz = 3 / (m * (a + b)); this.rad = hyp(hx, hy, hz); this.keep(); this.rot(); this.gx = this.x; this.gz = this.z; }
  keep() { this.ox = this.x; this.oy = this.y; this.oz = this.z; this.o1 = this.qx; this.o2 = this.qy; this.o3 = this.qz; this.o4 = this.qw; }
  rot() { const { qx: x, qy: y, qz: z, qw: w, R } = this; R[0] = 1 - 2 * (y * y + z * z); R[1] = 2 * (x * y - w * z); R[2] = 2 * (x * z + w * y); R[3] = 2 * (x * y + w * z); R[4] = 1 - 2 * (x * x + z * z); R[5] = 2 * (y * z - w * x); R[6] = 2 * (x * z - w * y); R[7] = 2 * (y * z + w * x); R[8] = 1 - 2 * (x * x + y * y); }
  wake() { this.still = 0; if (this.sleep) { this.sleep = false; this.keep(); } }
  // 세상 좌표의 점에 충격량을 준다
  push(px, py, pz, jx, jy, jz) { this.wake(); this.vx += jx * this.im; this.vy += jy * this.im; this.vz += jz * this.im; const rx = px - this.x, ry = py - this.y, rz = pz - this.z; this.spin(ry * jz - rz * jy, rz * jx - rx * jz, rx * jy - ry * jx); this.cap(); }
  // 각충격량 → 각속도 (물건 축의 관성을 쓴다)
  spin(tx, ty, tz) { const R = this.R, a = (R[0] * tx + R[3] * ty + R[6] * tz) * this.ix, b = (R[1] * tx + R[4] * ty + R[7] * tz) * this.iy, c = (R[2] * tx + R[5] * ty + R[8] * tz) * this.iz; this.wx += R[0] * a + R[1] * b + R[2] * c; this.wy += R[3] * a + R[4] * b + R[5] * c; this.wz += R[6] * a + R[7] * b + R[8] * c; }
  cap(v = 11, w = 20) { const s = hyp(this.vx, this.vy, this.vz), t = hyp(this.wx, this.wy, this.wz); if (s > v) { const k = v / s; this.vx *= k; this.vy *= k; this.vz *= k; } if (t > w) { const k = w / t; this.wx *= k; this.wy *= k; this.wz *= k; } }
  // 세상에서 차지하는 반 크기
  half(i) { const R = this.R, k = i * 3; return Math.abs(R[k]) * this.hx + Math.abs(R[k + 1]) * this.hy + Math.abs(R[k + 2]) * this.hz; }
}
// X: { solid(x, z) 벽인가, boxes(x, z, r) 둘레의 멈춘 상자들 [x0,x1,y0,y1,z0,z1], hit(b, 속력, 아래에 부딪혔나) }
export class Bodies {
  constructor(X) { this.X = X; this.L = []; this.acc = 0; this.C = []; this.nc = 0; this.moving = 0; }
  add(b) { this.L.push(b); return b; }
  drop(b) { const i = this.L.indexOf(b); if (i >= 0) this.L.splice(i, 1); }
  con(a, b, px, py, pz, nx, ny, nz, d) {
    let c = this.C[this.nc]; if (!c) c = this.C[this.nc] = {}; this.nc++; c.a = a; c.b = b; c.nx = nx; c.ny = ny; c.nz = nz; c.d = d; c.rx = px - a.x; c.ry = py - a.y; c.rz = pz - a.z; if (b) { c.sx = px - b.x; c.sy = py - b.y; c.sz = pz - b.z; } c.jn = c.jt = c.ju = 0;
    c.kn = 1 / (this.inv(a, c.rx, c.ry, c.rz, nx, ny, nz) + (b ? this.inv(b, c.sx, c.sy, c.sz, nx, ny, nz) : 0));
    let tx, ty, tz; if (Math.abs(ny) > 0.7) { tx = 1; ty = 0; tz = 0; } else { tx = 0; ty = 1; tz = 0; } const q = tx * nx + ty * ny + tz * nz; tx -= nx * q; ty -= ny * q; tz -= nz * q; const l = hyp(tx, ty, tz); tx /= l; ty /= l; tz /= l; c.tx = tx; c.ty = ty; c.tz = tz; c.ux = ny * tz - nz * ty; c.uy = nz * tx - nx * tz; c.uz = nx * ty - ny * tx;
    c.kt = 1 / (this.inv(a, c.rx, c.ry, c.rz, tx, ty, tz) + (b ? this.inv(b, c.sx, c.sy, c.sz, tx, ty, tz) : 0)); c.ku = 1 / (this.inv(a, c.rx, c.ry, c.rz, c.ux, c.uy, c.uz) + (b ? this.inv(b, c.sx, c.sy, c.sz, c.ux, c.uy, c.uz) : 0));
    const vn = this.rel(c, nx, ny, nz), e = b ? Math.min(a.e, b.e) : a.e; c.bn = vn < -0.7 ? -e * vn : 0; c.mu = b ? Math.min(a.mu, b.mu) : a.mu; if (-vn > a.hits) { a.hits = -vn; a.hy1 = ny > 0.5; } if (b && -vn > b.hits) { b.hits = -vn; b.hy1 = false; }
  }
  inv(b, rx, ry, rz, nx, ny, nz) { const x = ry * nz - rz * ny, y = rz * nx - rx * nz, z = rx * ny - ry * nx, R = b.R, p = R[0] * x + R[3] * y + R[6] * z, q = R[1] * x + R[4] * y + R[7] * z, r = R[2] * x + R[5] * y + R[8] * z; return b.im + p * p * b.ix + q * q * b.iy + r * r * b.iz; }
  rel(c, nx, ny, nz) { const a = c.a, b = c.b; let v = (a.vx + a.wy * c.rz - a.wz * c.ry) * nx + (a.vy + a.wz * c.rx - a.wx * c.rz) * ny + (a.vz + a.wx * c.ry - a.wy * c.rx) * nz; if (b) v -= (b.vx + b.wy * c.sz - b.wz * c.sy) * nx + (b.vy + b.wz * c.sx - b.wx * c.sz) * ny + (b.vz + b.wx * c.sy - b.wy * c.sx) * nz; return v; }
  imp(c, nx, ny, nz, j) { const a = c.a, b = c.b, x = nx * j, y = ny * j, z = nz * j; a.vx += x * a.im; a.vy += y * a.im; a.vz += z * a.im; a.spin(c.ry * z - c.rz * y, c.rz * x - c.rx * z, c.rx * y - c.ry * x); if (b) { b.vx -= x * b.im; b.vy -= y * b.im; b.vz -= z * b.im; b.spin(-(c.sy * z - c.sz * y), -(c.sz * x - c.sx * z), -(c.sx * y - c.sy * x)); } }
  // 물건 표면의 대표 점들
  pts(b, f) {
    if (b.ball) { const r = b.hx; f(b.x, b.y - r, b.z); f(b.x + r, b.y, b.z); f(b.x - r, b.y, b.z); f(b.x, b.y, b.z + r); f(b.x, b.y, b.z - r); return; }
    const R = b.R; if (!b.cyl) { for (let i = 0; i < 8; i++) { const x = i & 1 ? b.hx : -b.hx, y = i & 2 ? b.hy : -b.hy, z = i & 4 ? b.hz : -b.hz; f(b.x + R[0] * x + R[1] * y + R[2] * z, b.y + R[3] * x + R[4] * y + R[5] * z, b.z + R[6] * x + R[7] * y + R[8] * z); } return; }
    // 원통: 양 끝 테에서 가장 낮은 점, 서 있으면 둘레 네 점, 벽에 닿을 옆 점
    const ax = R[1], ay = R[4], az = R[7], s = Math.sqrt(Math.max(0, 1 - ay * ay)); let dx, dy, dz; if (s > 1e-3) { dx = ay * ax / s; dy = -(1 - ay * ay) / s; dz = ay * az / s; } else { dx = R[0]; dy = R[3]; dz = R[6]; }
    const ex = ay * dz - az * dy, ey = az * dx - ax * dz, ez = ax * dy - ay * dx, r = b.hx, flat = Math.abs(ay) > 0.35;
    for (const k of [-1, 1]) { const cx = b.x + ax * b.hy * k, cy = b.y + ay * b.hy * k, cz = b.z + az * b.hy * k; f(cx + dx * r, cy + dy * r, cz + dz * r); f(cx + ex * r, cy + ey * r, cz + ez * r); f(cx - ex * r, cy - ey * r, cz - ez * r); if (flat) f(cx - dx * r, cy - dy * r, cz - dz * r); }
  }
  gather(b) {
    const X = this.X, far = b.rad + 0.02, S = X.boxes(b.x, b.z, far); const wall = X.solid(b.x - far, b.z - far) || X.solid(b.x + far, b.z - far) || X.solid(b.x - far, b.z + far) || X.solid(b.x + far, b.z + far) || X.solid(b.x, b.z - far) || X.solid(b.x, b.z + far) || X.solid(b.x - far, b.z) || X.solid(b.x + far, b.z); let n = 0;
    this.pts(b, (x, y, z) => {
      if (y < 0 && n < 10) { this.con(b, null, x, y, z, 0, 1, 0, -y); n++; }
      if (wall && X.solid(x, z)) { // 막히지 않은 가장 가까운 쪽으로 나간다
        const fx = x - Math.floor(x), fz = z - Math.floor(z), sx = b.x < x ? -1 : 1, sz = b.z < z ? -1 : 1, px = sx < 0 ? fx : 1 - fx, pz = sz < 0 ? fz : 1 - fz, ox = !X.solid(x + sx * (px + 0.02), z), oz = !X.solid(x, z + sz * (pz + 0.02)); if (ox && (!oz || px <= pz)) this.con(b, null, x, y, z, sx, 0, 0, Math.min(0.3, px)); else if (oz) this.con(b, null, x, y, z, 0, 0, sz, Math.min(0.3, pz)); }
      for (const q of S) { if (q.own === b.own && b.own) continue; if (x <= q[0] || x >= q[1] || y <= q[2] || y >= q[3] || z <= q[4] || z >= q[5]) continue; const up = q[3] - y, a = x - q[0], c = q[1] - x, d = z - q[4], e = q[5] - z, m = Math.min(a, c, d, e); if (up < 0.05 + Math.max(0, -b.vy) * H * 2 || up < m) this.con(b, null, x, y, z, 0, 1, 0, up); else if (m < 0.3) { if (m === a) this.con(b, null, x, y, z, -1, 0, 0, a); else if (m === c) this.con(b, null, x, y, z, 1, 0, 0, c); else if (m === d) this.con(b, null, x, y, z, 0, 0, -1, d); else this.con(b, null, x, y, z, 0, 0, 1, e); } }
    });
    // 가구 모서리가 물건 안에 들어온 경우(넓은 판이 좁은 가구에 걸침): 가운데 아래를 받친다
    for (const q of S) { if (q.own === b.own && b.own) continue; const cx = Math.max(q[0], Math.min(q[1], b.x)), cz = Math.max(q[4], Math.min(q[5], b.z)); if (b.y > q[3] && b.y - b.half(1) < q[3] - 0.004 && Math.abs(cx - b.x) < b.half(0) * 0.9 && Math.abs(cz - b.z) < b.half(2) * 0.9) { const d = q[3] - (b.y - b.half(1)); if (d < 0.12 && this.in(b, cx, q[3] - 0.004, cz)) this.con(b, null, cx, q[3], cz, 0, 1, 0, Math.min(d, 0.03)); } }
  }
  in(b, x, y, z) { const R = b.R, dx = x - b.x, dy = y - b.y, dz = z - b.z; const a = R[0] * dx + R[3] * dy + R[6] * dz, c = R[1] * dx + R[4] * dy + R[7] * dz, d = R[2] * dx + R[5] * dy + R[8] * dz; if (Math.abs(c) >= b.hy) return false; return b.cyl ? a * a + d * d < b.hx * b.hx : Math.abs(a) < b.hx && Math.abs(d) < b.hz; }
  // a 의 점이 b 안에 들어갔는가
  poke(a, b) {
    const R = b.R; let n = 0; this.pts(a, (x, y, z) => { if (n > 3) return; const dx = x - b.x, dy = y - b.y, dz = z - b.z, p = R[0] * dx + R[3] * dy + R[6] * dz, q = R[1] * dx + R[4] * dy + R[7] * dz, r = R[2] * dx + R[5] * dy + R[8] * dz, q1 = b.hy - Math.abs(q); if (q1 <= 0) return;
      let k, s, d; if (b.cyl) { const l = hyp(p, r), w = b.hx - l; if (w <= 0) return; if (q1 < w) { k = 1; s = q < 0 ? -1 : 1; d = q1; } else { if (l < 1e-4) return; n++; const u = p / l, v = r / l; this.con(a, b, x, y, z, R[0] * u + R[2] * v, R[3] * u + R[5] * v, R[6] * u + R[8] * v, w); return; } }
      else { const p1 = b.hx - Math.abs(p), r1 = b.hz - Math.abs(r); if (p1 <= 0 || r1 <= 0) return; if (p1 < q1 && p1 < r1) { k = 0; s = p < 0 ? -1 : 1; d = p1; } else if (q1 < r1) { k = 1; s = q < 0 ? -1 : 1; d = q1; } else { k = 2; s = r < 0 ? -1 : 1; d = r1; } }
      n++; this.con(a, b, x, y, z, R[k] * s, R[3 + k] * s, R[6 + k] * s, d); });
  }
  step(dt) { // 화면 한 장만큼. 밀리면 계산을 버린다(느려져도 날아가지 않게)
    this.acc = Math.min(this.acc + dt, H * 4); while (this.acc >= H) { this.acc -= H; this.sub(); }
    const k = this.acc / H; for (const b of this.L) if (!b.sleep && b.mesh) this.show(b, k); 
  }
  show(b, k) { const o = b.mesh; o.position.set(b.ox + (b.x - b.ox) * k, b.oy + (b.y - b.oy) * k, b.oz + (b.z - b.oz) * k); _q0.set(b.o1, b.o2, b.o3, b.o4); _q.set(b.qx, b.qy, b.qz, b.qw); o.quaternion.copy(_q0.slerp(_q, k)); o.updateMatrix(); o.matrixWorldNeedsUpdate = true; if (b.onMove) b.onMove(b); }
  sub() {
    const L = this.L, A = []; for (const b of L) if (!b.sleep) A.push(b); this.moving = A.length; if (!A.length) return; this.nc = 0;
    for (const b of A) { b.keep(); b.age += H; if (b.force) b.force(b, H); b.vy -= 9.8 * H; const k = 1 - 0.12 * H, w = 1 - (b.roll ? 0.9 : 0.5) * H; b.vx *= k; b.vz *= k; b.wx *= w; b.wy *= w; b.wz *= w; b.hits = 0; b.rot(); }
    for (const b of A) { const c0 = this.nc; this.gather(b); b.gr = this.nc > c0; if (b.nob) continue; for (const o of L) { if (o === b || o.nob || (!o.sleep && o.id < b.id) || (b.grp && b.grp === o.grp && b.age < 0.28)) continue; /* 방금 갈라진 조각끼리는 잠깐 서로를 붙들지 않는다 */ const dx = o.x - b.x, dy = o.y - b.y, dz = o.z - b.z, r = b.rad + o.rad; if (dx * dx + dy * dy + dz * dz > r * r) continue; const c1 = this.nc; this.poke(b, o); this.poke(o, b); if (this.nc > c1) { b.gr = true; if (o.sleep && hyp(b.vx, b.vy, b.vz) > 0.35 * Math.max(1, o.m / b.m)) { o.wake(); o.rot(); } } } }
    const C = this.C, n = this.nc; for (let i = 0; i < n; i++) if (C[i].b && C[i].b.sleep) C[i].b = null; // 자는 것은 바닥처럼 버틴다
    for (let t = 0; t < ITER; t++) for (let i = 0; i < n; i++) { const c = C[i];
      let j = (c.bn - this.rel(c, c.nx, c.ny, c.nz)) * c.kn, o = c.jn; c.jn = Math.max(0, o + j); j = c.jn - o; if (j) this.imp(c, c.nx, c.ny, c.nz, j); const mx = c.mu * c.jn;
      j = -this.rel(c, c.tx, c.ty, c.tz) * c.kt; o = c.jt; c.jt = Math.max(-mx, Math.min(mx, o + j)); j = c.jt - o; if (j) this.imp(c, c.tx, c.ty, c.tz, j);
      j = -this.rel(c, c.ux, c.uy, c.uz) * c.ku; o = c.ju; c.ju = Math.max(-mx, Math.min(mx, o + j)); j = c.ju - o; if (j) this.imp(c, c.ux, c.uy, c.uz, j); }
    for (const b of A) { b.dx = b.dy = b.dz = 0; }
    for (let i = 0; i < n; i++) { const c = C[i], a = c.a, b = c.b, d = c.d - SLOP; if (d <= 0) continue; const had = a.dx * c.nx + a.dy * c.ny + a.dz * c.nz, g = Math.min(0.05, d * 0.35) - Math.max(0, had); if (g <= 0) continue; const w = b ? a.im / (a.im + b.im) : 1; a.dx += c.nx * g * w; a.dy += c.ny * g * w; a.dz += c.nz * g * w; if (b) { b.dx -= c.nx * g * (1 - w); b.dy -= c.ny * g * (1 - w); b.dz -= c.nz * g * (1 - w); } }
    for (const b of A) {
      b.cap(); b.x += b.vx * H + b.dx; b.y += b.vy * H + b.dy; b.z += b.vz * H + b.dz; const h = H * 0.5, { qx, qy, qz, qw, wx, wy, wz } = b; let x = qx + h * (wx * qw + wy * qz - wz * qy), y = qy + h * (wy * qw + wz * qx - wx * qz), z = qz + h * (wz * qw + wx * qy - wy * qx), w = qw - h * (wx * qx + wy * qy + wz * qz); const l = hyp(x, y, z, w); b.qx = x / l; b.qy = y / l; b.qz = z / l; b.qw = w / l;
      if (this.X.solid(b.x, b.z)) { b.x = b.gx; b.z = b.gz; b.vx *= -0.2; b.vz *= -0.2; } else { b.gx = b.x; b.gz = b.z; } if (b.y < 0.005) { b.y = 0.01; b.vy = Math.max(0, b.vy); } // 벽 속·바닥 밑에는 있을 수 없다
      if (b.hits > 0.9) this.X.hit(b, b.hits, b.hy1); const e = b.vx * b.vx + b.vy * b.vy + b.vz * b.vz + (wx * wx + wy * wy + wz * wz) * b.rad * b.rad; const lz = b.age > 1.6; if (b.gr && e < (lz ? 0.09 : 0.02)) { b.still += H; const k = lz ? 0.86 : 0.94; b.vx *= k; b.vz *= k; b.wx *= k; b.wy *= k; b.wz *= k; } else b.still = Math.max(0, b.still - H * 2); if (b.still > 0.4 || b.age > 5 && e < 0.3 && b.gr) { b.sleep = true; b.age = 0; b.vx = b.vy = b.vz = b.wx = b.wy = b.wz = 0; b.rot(); b.keep(); if (b.mesh) this.show(b, 1); if (b.onRest) b.onRest(b); } }
  }
  // 안에 든 점이면 광선이 들어간 거리. 없으면 -1
  ray(b, ox, oy, oz, dx, dy, dz, max) {
    const px = b.x - ox, py = b.y - oy, pz = b.z - oz, t = px * dx + py * dy + pz * dz; if (t < -b.rad || t > max + b.rad) return -1; const q = px * px + py * py + pz * pz - t * t; if (q > b.rad * b.rad) return -1;
    const R = b.R, a = -(R[0] * px + R[3] * py + R[6] * pz), c = -(R[1] * px + R[4] * py + R[7] * pz), e = -(R[2] * px + R[5] * py + R[8] * pz), u = R[0] * dx + R[3] * dy + R[6] * dz, v = R[1] * dx + R[4] * dy + R[7] * dz, w = R[2] * dx + R[5] * dy + R[8] * dz; let t0 = 0, t1 = max; const G = 0.012; for (const [p, d, h] of [[a, u, b.hx + G], [c, v, b.hy + G], [e, w, b.hz + G]]) { if (Math.abs(d) < 1e-6) { if (Math.abs(p) > h) return -1; continue; } let m = (-h - p) / d, n = (h - p) / d; if (m > n) [m, n] = [n, m]; t0 = Math.max(t0, m); t1 = Math.min(t1, n); if (t0 > t1) return -1; } return t0;
  }
}
