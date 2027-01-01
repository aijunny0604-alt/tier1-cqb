// 타일 그리드: 벽·문·방 분할, 시야(LOS), 경로 탐색
export class Grid {
  constructor(rows) {
    const W = this.W = Math.max(...rows.map((r) => r.length)), H = this.H = rows.length;
    this.t = new Uint8Array(W * H); // 0 바닥, 1 벽, 2 엄폐물
    this.door = new Int16Array(W * H).fill(-1);
    this.room = new Int16Array(W * H).fill(-1);
    this.dyn = null; this.box = null; this.cut = null; // 움직이는 차: dyn 은 길찾기가 피할 칸, box(x, z, r) 는 몸이 닿는지 (convoy.js)
    this.doors = []; this.rooms = []; this.spawn = { P: null, E: [], H: [] };
    for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
      const ch = rows[z][x] || '#', i = x + z * W;
      if (ch === '#' || ch === ' ') this.t[i] = 1;
      else if (ch === 'c' || ch === 'v') this.t[i] = 2;
      else if (ch === 'O') { this.door[i] = this.doors.length; this.doors.push({ id: this.doors.length, x, z, open: true, locked: false, gone: true, free: true, swing: 1 }); } // 문짝 없는 출입구
      else if (ch === 'D' || ch === 'L') { this.door[i] = this.doors.length; this.doors.push({ id: this.doors.length, x, z, open: false, locked: ch === 'L', gone: false, swing: 0 }); }
      else if (ch === 'P') this.spawn.P = { x, z };
      else if (ch === 'E' || ch === 'A') this.spawn.E.push({ x, z, heavy: ch === 'A' });
      else if (ch === 'H') this.spawn.H.push({ x, z });
    }
    // 방 분할 (벽·문으로 나뉜 영역)
    for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
      const i = x + z * W;
      if (this.t[i] === 1 || this.door[i] >= 0 || this.room[i] >= 0) continue;
      const r = { id: this.rooms.length, cells: [], doors: [], revealed: false, cleared: false, minX: x, maxX: x, minZ: z, maxZ: z };
      const st = [i]; this.room[i] = r.id;
      while (st.length) {
        const c = st.pop(), cx = c % W, cz = (c / W) | 0;
        r.cells.push({ x: cx, z: cz });
        r.minX = Math.min(r.minX, cx); r.maxX = Math.max(r.maxX, cx); r.minZ = Math.min(r.minZ, cz); r.maxZ = Math.max(r.maxZ, cz);
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = cx + dx, nz = cz + dz; if (nx < 0 || nz < 0 || nx >= W || nz >= H) continue;
          const ni = nx + nz * W;
          if (this.t[ni] !== 1 && this.door[ni] < 0 && this.room[ni] < 0) { this.room[ni] = r.id; st.push(ni); }
        }
      }
      r.cx = (r.minX + r.maxX + 1) / 2; r.cz = (r.minZ + r.maxZ + 1) / 2;
      r.corridor = Math.min(r.maxX - r.minX, r.maxZ - r.minZ) < 3 || r.cells.length < 0.55 * (r.maxX - r.minX + 1) * (r.maxZ - r.minZ + 1); // 좁은 통로·순환 복도
      this.rooms.push(r);
    }
    for (const d of this.doors) {
      d.ns = this.t[d.x - 1 + d.z * W] === 1 && this.t[d.x + 1 + d.z * W] === 1; // 남북으로 통과하는 문
      const a = d.ns ? this.room[d.x + (d.z - 1) * W] : this.room[d.x - 1 + d.z * W];
      const b = d.ns ? this.room[d.x + (d.z + 1) * W] : this.room[d.x + 1 + d.z * W];
      d.rooms = [a, b];
      for (const id of d.rooms) if (id >= 0) this.rooms[id].doors.push(d);
    }
  }
  roomAt(x, z) { const cx = Math.floor(x), cz = Math.floor(z); if (cx < 0 || cz < 0 || cx >= this.W || cz >= this.H) return null; const id = this.room[cx + cz * this.W]; return id >= 0 ? this.rooms[id] : null; }
  doorAt(x, z) { const cx = Math.floor(x), cz = Math.floor(z); if (cx < 0 || cz < 0 || cx >= this.W || cz >= this.H) return null; const id = this.door[cx + cz * this.W]; return id >= 0 ? this.doors[id] : null; }
  opaque(cx, cz) {
    if (cx < 0 || cz < 0 || cx >= this.W || cz >= this.H) return true;
    const i = cx + cz * this.W; if (this.t[i] === 1) return true; if (this.win && this.t[i] === 2) { const w = this.win.get(i); if (w && !w.open) return true; } // 닫힌 창은 벽과 같다
    const d = this.door[i]; if (d < 0) return false;
    const D = this.doors[d]; return !D.open && !D.gone;
  }
  walkBlocked(cx, cz) { return this.opaque(cx, cz) || this.t[cx + cz * this.W] === 2; }
  free(cx, cz) { return !this.walkBlocked(cx, cz); }
  circleBlocked(x, z, r) {
    for (let cz = Math.floor(z - r); cz <= Math.floor(z + r); cz++) for (let cx = Math.floor(x - r); cx <= Math.floor(x + r); cx++) if (this.walkBlocked(cx, cz)) return true;
    return !!this.box && this.box(x, z, r);
  }
  // DDA 광선: 처음 막히는 지점까지의 거리
  ray(x, z, dx, dz, max) {
    let cx = Math.floor(x), cz = Math.floor(z);
    const sx = dx > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1;
    const tdx = dx !== 0 ? Math.abs(1 / dx) : 1e9, tdz = dz !== 0 ? Math.abs(1 / dz) : 1e9;
    let tx = dx !== 0 ? (dx > 0 ? cx + 1 - x : x - cx) * tdx : 1e9, tz = dz !== 0 ? (dz > 0 ? cz + 1 - z : z - cz) * tdz : 1e9, t = 0;
    while (t < max) {
      if (tx < tz) { t = tx; tx += tdx; cx += sx; } else { t = tz; tz += tdz; cz += sz; }
      if (t >= max) break;
      if (this.opaque(cx, cz)) return t;
    }
    return max;
  }
  los(ax, az, bx, bz) { const d = Math.hypot(bx - ax, bz - az); if (d < 0.01) return true; return this.ray(ax, az, (bx - ax) / d, (bz - az) / d, d) >= d - 0.001 && !(this.cut && this.cut(ax, az, (bx - ax) / d, (bz - az) / d, d) < d); }
  walkLine(ax, az, bx, bz, r = 0.3) {
    const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / 0.3);
    for (let i = 1; i <= n; i++) { const f = i / n; if (this.circleBlocked(ax + (bx - ax) * f, az + (bz - az) * f, r)) return false; }
    return true;
  }
  path(ax, az, bx, bz, doorsOk, vault = 0) { // vault: 담을 한 번 넘는 값(0이면 넘지 않는다)
    const W = this.W, H = this.H, sx = Math.floor(ax), sz = Math.floor(az), tx = Math.floor(bx), tz = Math.floor(bz);
    const pass = (x, z) => {
      if (x < 0 || z < 0 || x >= W || z >= H) return false;
      const i = x + z * W; if (this.t[i] !== 0 || (this.dyn && this.dyn[i] && (x !== tx || z !== tz))) return false;
      const d = this.door[i]; if (d < 0) return true;
      const D = this.doors[d]; return D.open || D.gone || (doorsOk && !D.locked);
    };
    const isDoor = (x, z) => this.door[x + z * W] >= 0;
    if (!pass(tx, tz)) return null;
    const N = W * H, g = new Float32Array(N).fill(1e9), from = new Int32Array(N).fill(-1), closed = new Uint8Array(N), s0 = sx + sz * W, open = [s0], F = [0]; // 이진 힙
    const push = (i, f) => { let k = open.length; open.push(i); F.push(f); while (k > 0) { const p = (k - 1) >> 1; if (F[p] <= f) break; open[k] = open[p]; F[k] = F[p]; k = p; } open[k] = i; F[k] = f; };
    const pop = () => { const r = open[0], i = open.pop(), f = F.pop(), n = open.length; if (n) { let k = 0; for (;;) { let c = k * 2 + 1; if (c >= n) break; if (c + 1 < n && F[c + 1] < F[c]) c++; if (F[c] >= f) break; open[k] = open[c]; F[k] = F[c]; k = c; } open[k] = i; F[k] = f; } return r; };
    g[s0] = 0;
    const h = (x, z) => { const dx = Math.abs(x - tx), dz = Math.abs(z - tz); return Math.max(dx, dz) + 0.41 * Math.min(dx, dz); };
    while (open.length) {
      const cur = pop(); if (closed[cur]) continue; closed[cur] = 1;
      const cx = cur % W, cz = (cur / W) | 0;
      if (cx === tx && cz === tz) { const out = []; let i = cur; while (i !== s0 && i >= 0) { const p = from[i], n = { x: (i % W) + 0.5, z: ((i / W) | 0) + 0.5 }; if (vault && p >= 0 && Math.abs((p % W) - (i % W)) + Math.abs(((p / W) | 0) - ((i / W) | 0)) > 1 && ((p % W) === (i % W) || ((p / W) | 0) === ((i / W) | 0))) n.v = (this.vl.get(p) || []).find((L) => L.b === i); out.push(n); i = p; } return out.reverse(); }
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dz) continue;
        const nx = cx + dx, nz = cz + dz; if (!pass(nx, nz)) continue;
        if (dx && dz && (!pass(cx + dx, cz) || !pass(cx, cz + dz) || isDoor(nx, nz) || isDoor(cx, cz) || isDoor(cx + dx, cz) || isDoor(cx, cz + dz))) continue;
        const ni = nx + nz * W; if (closed[ni]) continue;
        const c = g[cur] + (dx && dz ? 1.41 : 1) + (isDoor(nx, nz) ? 2 : 0);
        if (c < g[ni]) { g[ni] = c; from[ni] = cur; push(ni, c + h(nx, nz)); }
      }
      const V = vault && this.vl && this.vl.get(cur); if (V) for (const L of V) { if (closed[L.b] || !this.vlOk(L)) continue; const c = g[cur] + vault + L.k; if (c < g[L.b]) { g[L.b] = c; from[L.b] = cur; push(L.b, c + h(L.b % W, (L.b / W) | 0)); } }
    }
    return null;
  }
}
