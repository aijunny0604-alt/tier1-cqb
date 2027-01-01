// 매달린 천과 줄: 병실 커튼·가게 차양 끝단·의무 천막·전깃줄이 바람, 총알, 폭발, 지나가는 사람, 드론 바람에 흔들린다.
// 이미 한 덩어리로 합친 모양에서 그 조각의 꼭짓점만 고쳐 쓴다(새 셰이더 없음). 가까이 있고 움직일 때만 고친다
import * as THREE from 'three';
const KIND = { // h 흔들리는 길이(0 이면 줄), k 되돌아오는 힘, c 가라앉는 빠르기, w 바람을 타는 정도, lim 가장 크게(라디안), rip 잔물결
  curtain: { h: 1.24, k: 13, c: 1.9, w: 0, lim: 0.5, rip: 0.05, f: 9 }, awn: { h: 0.1, k: 30, c: 2.4, w: 7, lim: 0.9, rip: 0.02, f: 2.6 }, drape: { h: 1.2, k: 11, c: 1.5, w: 0.9, lim: 0.4, rip: 0.05, f: 5 }, flap: { h: 0.2, k: 24, c: 2.2, w: 3.4, lim: 0.7, rip: 0.02, f: 4 }, wire: { h: 0, k: 9, c: 0.5, w: 1.1, lim: 0.45, rip: 0, f: 0 },
};
let wait = []; const _p = new THREE.Vector3(), hyp = Math.hypot, rnd = (a, b) => a + Math.random() * (b - a);
// 흔들릴 조각을 맡긴다. s·n: 합친 모양에서의 차례(없으면 통째로)
export function hangCloth(mesh, kind, s = 0, n = 0, e = null) { wait.push([mesh, kind, s, n, e]); }
export function makeCloth({ S, G, chips, lampPush, papers, trees }) {
  const L = [], flies = []; let t = 0, washT = 0, leafN = 0, due = 0;
  function take([mesh, kind, s, n, E]) {
    if (!mesh.parent) return; if (kind === 'curtain' && !mesh.userData.own1) { mesh.userData.own1 = true; mesh.geometry = mesh.geometry.clone(); } const g = mesh.geometry, P = g.attributes.position, ix = g.index, K = KIND[kind]; let lo = 1e9, hi = -1; if (!n) { lo = 0; hi = P.count - 1; } else for (let i = s; i < s + n; i++) { const v = ix ? ix.getX(i) : i; if (v < lo) lo = v; if (v > hi) hi = v; }
    const m = hi - lo + 1, base = P.array.slice(lo * 3, (hi + 1) * 3), b = [9e9, -9e9, 9e9, -9e9, 9e9, -9e9]; for (let i = 0; i < m * 3; i++) { const a = (i % 3) * 2, v = base[i]; if (v < b[a]) b[a] = v; if (v > b[a + 1]) b[a + 1] = v; }
    const dx = b[1] - b[0], dz = b[5] - b[4], len = hyp(dx, dz) || 1, line = kind === 'wire', first = [base[0], base[1], base[2]], fl = line && (first[0] - b[0] < 0.1) === (first[2] - b[4] < 0.1) ? 1 : -1, ux = line ? dx / len : dx >= dz ? 1 : 0, uz = line ? fl * dz / len : dx >= dz ? 0 : 1, w = new Float32Array(m), u = new Float32Array(m), cx = (b[0] + b[1]) / 2, cz = (b[4] + b[5]) / 2;
    for (let i = 0; i < m; i++) { u[i] = (base[i * 3] - cx) * ux + (base[i * 3 + 2] - cz) * uz; if (line) { const q = u[i] / len + 0.5; w[i] = Math.max(0, 4 * q * (1 - q)); } else w[i] = Math.min(1, (b[3] - base[i * 3 + 1]) / (b[3] - b[2] || 1)); }
    mesh.updateWorldMatrix(true, false); _p.set(cx, (b[2] + b[3]) / 2, cz).applyMatrix4(mesh.matrixWorld); const e = mesh.matrixWorld.elements, nx = -uz, nz = ux, wx = e[0] * nx + e[8] * nz, wz = e[2] * nx + e[10] * nz, wl = hyp(wx, wz) || 1, r = G.roomAt(_p.x, _p.z);
    L.push({ mesh, E, lo, m, base, w, u, nx, nz, x: _p.x, y: _p.y, z: _p.z, wx: wx / wl, wz: wz / wl, K, H: line ? 0.9 : b[3] - b[2], R: len / 2, out: !r || r.outdoor || r.hq ? 1 : 0, a: 0, v: 0, p: rnd(0, 6), on: 0, rg: { start: 0, count: 0 } });
  }
  const push = (o, fx, fz) => { const f = fx * o.wx + fz * o.wz; o.v += f; if (Math.abs(f) > 0.02) o.on = 1; };
  // 터진 자리에서 바깥으로 민다
  function blast(x, z, size, fb) { const R = fb ? 4 : 7.5 + size; for (const o of L) { const dx = o.x - x, dz = o.z - z, d = hyp(dx, dz); if (d < R) { const op = d < 0.8 || G.ray(x, z, dx / d, dz / d, d) > d - 0.75, k = (op ? 1 : 0.18) * (fb ? 3 : 9) * (1 - d / R) / (d + 0.3); push(o, dx * k, dz * k); } } }
  // 총알이 천을 스치고 지나갔나
  function shot(x0, z0, x1, z1) { const dx = x1 - x0, dz = z1 - z0, l = hyp(dx, dz) || 1, ux = dx / l, uz = dz / l; for (const o of L) { if (o.K.h < 0.15) continue; const px = o.x - x0, pz = o.z - z0, q = px * ux + pz * uz; if (q < 0 || q > l + 0.4) continue; if (Math.abs(px * uz - pz * ux) < o.R * Math.abs(ux * o.wx + uz * o.wz) + 0.1) push(o, ux * 1.15, uz * 1.15); } }
  function wash(dt) { // 프로펠러 바람: 아래의 종이·잎을 밀어내고 천과 등을 흔든다
    if ((washT -= dt) > 0) return; washT = 0.1; flies.length = 0; if (S.tech) for (const u of S.tech.list) if (!u.D.bot && u.mode !== 'idle' && u.mode !== 'dead') flies.push(u); if (S.tech && S.tech.ed && S.tech.ed.list) for (const u of S.tech.ed.list) if (u.st !== 'dead' && u.st !== 'fall') flies.push(u);
    for (const u of flies) { const h = Math.max(0.3, u.y), g = Math.max(0, 1 - h / 3.4); if (g <= 0) continue; const R = 0.75 + h * 0.5; chips.shove(u.x, u.z, R, (u.vx || 0) * 0.12, 0.55 * g, (u.vz || 0) * 0.12, 1.7 * g, 16, true); if (h < 1.9) papers(u.x, u.z, R * 0.8, g); lampPush(u.x, u.z, 1.3, 0.22 * g);
      for (const o of L) { const dx = o.x - u.x, dz = o.z - u.z, d = hyp(dx, dz); if (d < 1.9 + o.R * 0.5 && Math.abs(o.y - u.y) < 2.4) { const k = 0.7 * (1 - d / (2 + o.R * 0.5)) / (d + 0.3); push(o, dx * k + rnd(-0.12, 0.12), dz * k + rnd(-0.12, 0.12)); } }
      if (trees && leafN < 36 && Math.random() < 0.7 * g) { const T = trees(u.x, u.z); if (T) { leafN++; const a = rnd(0, 6.28); chips.burst('leaf', u.x + Math.cos(a) * R * 0.5, 0.03, u.z + Math.sin(a) * R * 0.5, Math.cos(a), 0.4, Math.sin(a), 1, [0x7d5322, 0x94692a, 0x6a3f1c, 0x8b7430], 1.3 * g, 0.05, 0.85); } } }
  }
  function step(dt) {
    t += dt; if (wait.length && (due -= dt) <= 0) { due = 0.5; const q = wait; wait = []; for (const w of q) take(w); } if (dt <= 0) return; wash(dt); const P = S.player; if (!P || !L.length) return;
    for (const o of L) {
      const K = o.K, px = o.x - P.x, pz = o.z - P.z; if (px > 19 || px < -19 || pz > 19 || pz < -19) { if (o.a) { o.a = o.v = 0; o.on = 1; } else continue; }
      if (K.h > 0.15 && o.y < 2) for (const u of S.units) { if (!u.alive || u.down) continue; const dx = o.x - u.x, dz = o.z - u.z, n = dx * o.wx + dz * o.wz; if (n > 0.55 || n < -0.55 || hyp(dx, dz) > o.R + 0.45) continue; const s = ((u.svx || 0) * o.wx + (u.svz || 0) * o.wz) * 2.6 + ((u.svx || 0) ** 2 + (u.svz || 0) ** 2) * 0.12 * (n > 0 ? 1 : -1); if (s > 0.05 || s < -0.05) { o.v += s * dt * (1.3 - Math.abs(n)); o.on = 1; } }
      if (K.w && o.out) { o.v += K.w * (0.5 + Math.sin(t * 0.43 + o.x * 0.2) * 0.5) * (Math.sin(t * 1.3 + o.p + o.x * 0.7) + 0.6 * Math.sin(t * 2.9 + o.p * 2)) * 0.35 * dt; o.on = 1; }
      if (!o.on) continue; o.v += (-K.k * o.a - K.c * o.v) * dt; o.a += o.v * dt; if (o.a > K.lim) { o.a = K.lim; o.v *= -0.2; } else if (o.a < -K.lim) { o.a = -K.lim; o.v *= -0.2; } if (Math.abs(o.a) + Math.abs(o.v) * 0.3 < 0.002) { o.a = o.v = 0; o.on = 0; }
      if (o.E && o.E.cut) { L.splice(L.indexOf(o), 1); break; } if (!vis(o.mesh)) continue; const P2 = o.mesh.geometry.attributes.position, A = P2.array, B = o.base, s = Math.sin(o.a) * o.H, up = (1 - Math.cos(o.a)) * o.H, e = Math.min(1, Math.abs(o.a) * 2.5 + Math.abs(o.v) * 0.25) * K.rip; let j = o.lo * 3;
      for (let i = 0; i < o.m; i++, j += 3) { const w = o.w[i], d = w * s + (e ? w * e * Math.sin(o.u[i] * K.f - t * 6.5 + w * 2) : 0); A[j] = B[i * 3] + o.nx * d; A[j + 1] = B[i * 3 + 1] + w * up; A[j + 2] = B[i * 3 + 2] + o.nz * d; }
      o.rg.start = o.lo * 3; o.rg.count = o.m * 3; if (!P2.updateRanges.includes(o.rg)) P2.updateRanges.push(o.rg); P2.needsUpdate = true; /* 화면 밖이라 아직 올리지 않은 범위는 다시 쌓지 않는다 */
    }
  }
  const vis = (m) => { for (let q = m; q; q = q.parent) if (!q.visible) return false; return true; };
  return { L, step, blast, shot };
}
