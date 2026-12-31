// 분대 전술: 대장의 행동(이동·정지·조준·교전·재장전·부상)을 읽고 대원마다 자리와 맡을 방향을 정한다
//  이동 중 — 복도는 벽을 번갈아 탄 종대, 넓은 곳은 쐐기. 맨 뒤는 후방을 돌아본다. 지나치는 문은 가까운 대원이 겨눠 막는다
//  정지    — 열린 문·미확보 문·긴 복도를 하나씩 나눠 맡고, 벽이나 엄폐물에 붙어 문 정면을 피한다
//  교전    — 엄폐 뒤 사격 자리로 한 명씩 이동(나머지는 사격), 각을 벌려 측면을 잡고, 대장이 재장전·치료·부상이면 한 명이 앞을 막아선다
const PI = Math.PI, hyp = Math.hypot, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), D8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]], D4 = D8.slice(0, 4);
export function makeTactics(X) { // X: { S(), G(), live(), trail(d), gest(u,n), say(u,t) }
  const wall = (x, z) => { const G = X.G(), i = x + z * G.W; return G.t[i] === 1; }, prop = (x, z) => X.G().t[x + z * X.G().W] === 2;
  // 경계할 곳: 문(미확보 > 열린 문), 긴 통로, 최근 적을 본 자리
  function axes(x, z, face) {
    const S = X.S(), G = X.G(), out = [], add = (ax, az, w, door) => { const a = Math.atan2(ax - x, az - z), o = out.find((q) => Math.abs(wrap(q.a - a)) < 0.35); if (o) { if (w > o.w) Object.assign(o, { x: ax, z: az, w, a, door }); return; } out.push({ x: ax, z: az, w, a, door }); };
    if (S.ct && S.time - S.ct.t < 9) add(S.ct.x, S.ct.z, 6); if (S.tech) for (const q of S.tech.axes) { const b = Math.atan2(q.x - x, q.z - z), l = Math.min(hyp(q.x - x, q.z - z), Math.max(2.4, G.ray(x, z, Math.sin(b), Math.cos(b), 14) - 0.2)); add(x + Math.sin(b) * l, z + Math.cos(b) * l, 5.5); } // 드론·로봇이 찾아낸 적 쪽
    for (const d of G.doors) { const dx = d.x + 0.5, dz = d.z + 0.5, l = hyp(dx - x, dz - z); if (l > 11 || l < 0.4) continue; const ux = (x - dx) / l, uz = (z - dz) / l; if (!G.los(x, z, dx + ux * 0.75, dz + uz * 0.75)) continue; // 문짝 바로 앞까지 보이면 된다
      const un = d.rooms.some((id) => id >= 0 && !G.rooms[id].cleared && !G.rooms[id].corridor), op = d.open || d.gone; add(dx, dz, (un ? (op ? 4.5 : 3) : op ? 1.3 : 0.5) - l * 0.12, d); }
    for (let i = 0; i < 16; i++) { const a = i / 16 * PI * 2, l = G.ray(x, z, Math.sin(a), Math.cos(a), 14); if (l > 5.5) add(x + Math.sin(a) * l, z + Math.cos(a) * l, 0.6 + l * 0.11); }
    if (face != null) for (const o of out) if (Math.abs(wrap(o.a - face)) < 0.5) o.w *= 0.35; // 대장이 겨누는 방향은 대장이 맡는다
    return out.sort((p, q) => q.w - p.w);
  }
  // 자리 고르기: 축(ax)을 볼 수 있고, 벽·엄폐에 붙고, 문 정면과 대장 사선을 피하고, 서로 떨어진 칸
  function spot(m, c, R, ax, taken, o = {}) {
    const S = X.S(), G = X.G(), p = S.player, fx = Math.sin(p.ang), fz = Math.cos(p.ang), rm = o.room, x0 = Math.floor(c.x), z0 = Math.floor(c.z); let best = null, bs = -1e9;
    for (let dz = -R; dz <= R; dz++) for (let dx = -R; dx <= R; dx++) { const cx = x0 + dx, cz = z0 + dz; if (!G.free(cx, cz) || G.doorAt(cx, cz)) continue; const x = cx + 0.5, z = cz + 0.5, dc = hyp(x - c.x, z - c.z); if (dc > R + 0.3) continue;
      const r = G.roomAt(x, z); if (r && !r.cleared && !r.corridor && r !== rm) continue; // 확보 안 된 방으로는 혼자 들어가지 않는다
      let s = -0.45 * hyp(x - m.x, z - m.z) - 0.18 * dc; const px = x - p.x, pz = z - p.z, dp = hyp(px, pz); if (dp < 0.95) s -= 5;
      if (dp > 1 && !G.los(x, z, p.x, p.z)) s -= 6; if (o.fight && r !== rm) s -= 5; const al = px * fx + pz * fz, la = Math.abs(px * fz - pz * fx); if (al > 0.2 && la < 0.75) s -= 7; // 대장 사선
      for (const t of taken) { const d = hyp(t.x - x, t.z - z); if (d < 1.2) s -= 7; else if (d < 1.9) s -= 1.2; }
      if (m.goal && hyp(m.goal.x - x, m.goal.z - z) < 0.3) s += 1.4; // 자리를 자주 바꾸지 않는다
      let nb = 0; for (const [a, b] of D4) if (wall(cx + a, cz + b)) nb = 1; s += nb * 1.6;
      if (ax) { const ex = ax.x - x, ez = ax.z - z, l = hyp(ex, ez) || 1, ux = ex / l, uz = ez / l; if (l < 1.3) continue; const see = G.los(x, z, ax.x - ux * 0.75, ax.z - uz * 0.75); if (o.hide ? see : !see) s -= 9;
        for (const [a, b] of D4) if (prop(cx + a, cz + b) && a * ux + b * uz > 0.5) s += 2.6; else if (wall(cx + a, cz + b) && a * ux + b * uz > 0.5 && !o.hide) s -= 0.6;
        if (ax.door) { const D = ax.door, lat = D.ns ? Math.abs(ex) : Math.abs(ez), dep = D.ns ? Math.abs(ez) : Math.abs(ex); if (lat < 0.8 && dep < 4.5) s -= 3; else if (lat < dep * 0.35) s -= 0.8; } // 문 정면(죽음의 깔때기)
        if (l < 2.4) s -= 1.5; if (o.flank != null) { const g = Math.abs(wrap(Math.atan2(x - ax.x, z - ax.z) - o.flank)); s += Math.min(1, g / 0.8) * 1.6; } if (o.want) s -= Math.abs(l - o.want) * 0.25; }
      if (s > bs) { bs = s; best = { x, z, s }; } }
    if (best && bs > -6) { const w = [[0, 0]]; const i = Math.floor(best.x), k = Math.floor(best.z); for (const [a, b] of D4) if (wall(i + a, k + b)) { best.x += a * 0.13; best.z += b * 0.13; } return best; } return null;
  }
  // 정지·대기: 축을 하나씩 나눠 맡는다
  function secure(c, face, R = 4) {
    const S = X.S(), G = X.G(), ms = X.live(), A = axes(c.x, c.z, face), taken = [], rm = G.roomAt(c.x, c.z), left = ms.slice(); let n = 0;
    while (left.length) { const ax = A[n % Math.max(1, A.length)] || { x: c.x - Math.sin(face) * 6, z: c.z - Math.cos(face) * 6 }; n++; let bm = null, bp = null; for (const m of left) { const q = spot(m, c, R, ax, taken, { room: rm }); if (q && (!bp || q.s > bp.s)) { bp = q; bm = m; } }
      if (!bm) { if (n > A.length + 2) { for (const m of left) { m.sec = null; } break; } continue; }
      left.splice(left.indexOf(bm), 1); taken.push(bp); bm.goal = { x: bp.x, z: bp.z }; bm.sec = ax; bm.faceAng = Math.atan2(ax.x - bp.x, ax.z - bp.z); bm.fast = false; bm.tst = ax.door ? '문 경계' : '구역 경계'; }
    return taken.length;
  }
  const vuln = (p) => p.reload > 0 || p.heal || p.act || p.stun > 0 || p.swT > 0 || p.hp < p.maxHp * 0.35;
  // 교전: 자리 이동은 한 번에 한 명, 나머지는 멈춰서 쏜다
  function fight(dt) {
    const S = X.S(), G = X.G(), p = S.player, ms = X.live(), T = S.ct, f = S.fight || (S.fight = { t: 0, mover: null, mt: 0 }); f.t -= dt; if (f.mover) { const m = f.mover; f.mt -= dt; if (m.down || f.mt <= 0 || !m.goal || hyp(m.goal.x - m.x, m.goal.z - m.z) < 0.35) f.mover = null; }
    const cov = vuln(p) && ms.length ? ms.slice().sort((a, b) => hyp(a.x - p.x, a.z - p.z) - hyp(b.x - p.x, b.z - p.z)).find((m) => !(m.reload > 0) && !m.act && m.hp > m.maxHp * 0.3) : null;
    if (cov && f.cov !== cov) { f.cov = cov; cov.tac = 0; X.say(cov, 'cover'); } else if (!cov) f.cov = null;
    for (const m of ms) { m.sec = null; if (m.act) continue; m.faceAng = Math.atan2(T.x - m.x, T.z - m.z); m.tac = (m.tac || 0) - dt; if (m.tac > 0) continue;
      if (f.mover && f.mover !== m && m !== cov) { if (!m.goal || hyp(m.goal.x - m.x, m.goal.z - m.z) > 0.4) m.goal = { x: m.x, z: m.z }; m.tst = m.target ? null : '엄호'; continue; }
      const taken = ms.filter((q) => q !== m).map((q) => q.goal || q); let q = null, st = null; const rm = G.roomAt(p.x, p.z), weak = m.reload > 0 || m.hp < m.maxHp * 0.3;
      if (m === cov) { // 대장과 적 사이, 한 걸음 옆에서 막아선다
        const l = hyp(T.x - p.x, T.z - p.z) || 1, ux = (T.x - p.x) / l, uz = (T.z - p.z) / l, sd = (m.x - p.x) * uz - (m.z - p.z) * ux > 0 ? 1 : -1; for (const [a, b] of [[0.9, 0.75], [0.6, 0.9], [0.9, -0.75], [0.2, 1], [0.2, -1]]) { const x = p.x + ux * a + uz * b * sd, z = p.z + uz * a - ux * b * sd; if (!G.circleBlocked(x, z, 0.3) && G.walkLine(p.x, p.z, x, z)) { q = { x, z }; break; } } st = '대장 엄호'; m.fast = true; m.tac = 0.5; }
      else if (weak) { q = spot(m, m, 3, T, taken, { hide: true, fight: 1, room: rm }); st = m.reload > 0 ? '엄폐 재장전' : '엄폐'; m.fast = true; m.tac = 1.2; }
      else { const other = ms.find((o) => o !== m && o.target) || p; q = spot(m, { x: (m.x + p.x) / 2, z: (m.z + p.z) / 2 }, 4, T, taken, { room: rm, fight: 1, flank: Math.atan2(other.x - T.x, other.z - T.z), want: 6 }); st = '사격 위치'; m.fast = true; m.tac = 1.6 + Math.random() * 1.2; }
      if (q) { if (hyp(q.x - m.x, q.z - m.z) > 0.6 && m !== cov) { f.mover = m; f.mt = 1.8; X.say(m, 'move'); } m.goal = { x: q.x, z: q.z }; m.tst = m.target ? null : st; } else m.goal = { x: m.x, z: m.z };
    }
  }
  // 이동 대형
  function travel(dt) {
    const S = X.S(), G = X.G(), p = S.player, ms = X.live(), r = G.roomAt(p.x, p.z), v = hyp(p.svx || 0, p.svz || 0), T = S.tv || (S.tv = { a: p.ang }); if (v > 0.8) T.a += wrap(Math.atan2(p.svx, p.svz) - T.a) * Math.min(1, dt * 5);
    const wide = r && (r.outdoor || (!r.corridor && Math.min(r.maxX - r.minX, r.maxZ - r.minZ) >= 4)) && !p.sprint, dx = Math.sin(T.a), dz = Math.cos(T.a), W = [[-1.35, -1.0], [1.35, -1.0], [0.1, -2.3], [-2.6, -2.1], [2.6, -2.1], [-1.35, -3.4], [1.45, -3.4]];
    ms.forEach((m, k) => { m.sec = null; m.tst = null; let g = null; const last = k === ms.length - 1 && ms.length > 1;
      if (wide) { const ws = r.outdoor || r === G.rooms[0] ? 1.5 : 1, a = W[k % 7][0] * ws, b = W[k % 7][1] * ws, x = p.x + dz * a + dx * b, z = p.z - dx * a + dz * b; if (!G.circleBlocked(x, z, 0.32) && G.walkLine(p.x, p.z, x, z)) g = { x, z }; }
      if (!g) { const sp = p.sprint ? 1.15 : 1.3, tp = X.trail(sp * (k + 1)); if (tp) { g = { x: tp.x, z: tp.z }; if (!p.sprint) { const s = k % 2 ? -1 : 1; for (const w of [1.05, 0.8, 0.5]) { const x = tp.x + tp.dz * s * w, z = tp.z - tp.dx * s * w; if (!G.circleBlocked(x, z, 0.34) && G.walkLine(tp.x, tp.z, x, z)) { g = { x, z }; break; } } } } else { const x = p.x - Math.sin(p.ang) * 1.3 * (k + 1), z = p.z - Math.cos(p.ang) * 1.3 * (k + 1); g = G.free(Math.floor(x), Math.floor(z)) ? { x, z } : { x: p.x, z: p.z }; } }
      if (G.doorAt(g.x, g.z)) { const q = X.trail(1.3 * (k + 1) + 0.95); if (q && !G.doorAt(q.x, q.z)) g = { x: q.x, z: q.z }; } // 문간에서 멈추지 않는다
      if (r && !r.outdoor && r !== G.rooms[0] && G.roomAt(m.x, m.z) === r && G.roomAt(g.x, g.z) !== r && hyp(m.x - p.x, m.z - p.z) < 7) g = m.goal && G.roomAt(m.goal.x, m.goal.z) === r && hyp(m.goal.x - m.x, m.goal.z - m.z) < 1 ? m.goal : { x: m.x, z: m.z }; // 대장이 들어온 방에 이미 있으면 도로 나가지 않는다
      if (!m.goal || hyp(g.x - m.goal.x, g.z - m.goal.z) > 0.22) m.goal = g; m.fast = false; m.sector = true;
      const base = T.a; m.faceAng = p.sprint ? base : last ? base + (Math.sin(S.time * 0.95 + k) > 0.1 ? PI - 0.25 : 0.5) : base + (k % 2 ? -0.6 : 0.6); m.look = !p.sprint; });
    if (!p.sprint) for (const d of G.doors) { const x = d.x + 0.5, z = d.z + 0.5; if (hyp(x - p.x, z - p.z) > 5) continue; const un = d.rooms.some((id) => id >= 0 && !G.rooms[id].cleared && !G.rooms[id].corridor); if (!un && !(d.open || d.gone)) continue; // 지나가는 문은 가장 가까운 대원이 겨눠 막는다
      let b = null, bd = 3.4; for (const m of ms) { const l = hyp(x - m.x, z - m.z); if (l < bd && l > 0.8 && !m.dr) { const ux = (m.x - x) / l, uz = (m.z - z) / l; if (G.los(m.x, m.z, x + ux * 0.75, z + uz * 0.75)) { bd = l; b = m; } } } if (b) { b.dr = d; b.faceAng = Math.atan2(x - b.x, z - b.z); b.tst = '문 견제'; } }
    for (const m of ms) m.dr = null;
  }
  // ───────── 드론 조종자 엄호: 근거는 공개 교범의 정지 경계(전방위, 사격 구역을 나누고 서로 겹치게)와 문·복도 처리 원칙 ─────────
  const D16 = Array.from({ length: 16 }, (_, i) => i / 16 * PI * 2), clampA = (v, a, b) => Math.max(a, Math.min(b, v));
  const relN = (p, q) => { const a = wrap(Math.atan2(q.x - p.x, q.z - p.z) - (p.va ?? p.ang)); return Math.abs(a) < 0.8 ? '전방' : Math.abs(a) > 2.35 ? '후방' : a < 0 ? '우측' : '좌측'; };
  // 조종자가 붙을 자리: 벽이나 엄폐물에 등을 대고, 문·창 정면과 긴 통로에서 보이지 않는 칸. 확보하지 않은 방으로는 가지 않는다
  function nook(u, R, av) {
    const S = X.S(), G = X.G(), A = axes(u.x, u.z, null).slice(0, 7), x0 = Math.floor(u.x), z0 = Math.floor(u.z), rm = G.roomAt(u.x, u.z), N = Math.ceil(R), O = S.blues.filter((b) => b !== u && !b.down).map((b) => (b.fly && b.fly.post) || b); let best = null, bs = -1e9;
    for (let dz = -N; dz <= N; dz++) for (let dx = -N; dx <= N; dx++) { const cx = x0 + dx, cz = z0 + dz; if (!G.free(cx, cz) || G.doorAt(cx, cz)) continue; const x = cx + 0.5, z = cz + 0.5, d = hyp(x - u.x, z - u.z); if (d > R) continue; const r = G.roomAt(x, z); if (d > 0.7 && !(av && r === rm) && !G.walkLine(u.x, u.z, x, z)) continue; if (r && !r.cleared && !r.corridor && r !== rm) continue;
      let s = -0.5 * d, wx = 0, wz = 0, n = 0; if (av) { const q = hyp(x - av.x, z - av.z); if (q < av.r) s -= 12 + (av.r - q) * 4; } // 폭발할 자리에서는 떨어진다
      for (const [a, b] of D4) if (wall(cx + a, cz + b) || prop(cx + a, cz + b)) { const k = wall(cx + a, cz + b) ? 1 : 0.8; wx += a * k; wz += b * k; n++; } if (n) s += 1.8 + Math.min(1, n - 1) * 0.8;
      for (const q of A) { const l = hyp(q.x - x, q.z - z) || 1; if (G.los(x, z, q.x - (q.x - x) / l * 0.75, q.z - (q.z - z) / l * 0.75)) s -= 0.3 + 0.16 * Math.max(0, q.w); }
      for (const q of G.doors) { const ex = q.x + 0.5 - x, ez = q.z + 0.5 - z, lat = q.ns ? Math.abs(ex) : Math.abs(ez), dep = q.ns ? Math.abs(ez) : Math.abs(ex); if (lat < 0.9 && dep < 5) s -= 2.6; } for (const o of O) if (hyp(o.x - x, o.z - z) < 0.95) s -= 6;
      if (s > bs) { bs = s; best = { x: x + (n && wx ? Math.sign(wx) * 0.1 : 0), z: z + (n && wz ? Math.sign(wz) * 0.1 : 0), a: hyp(wx, wz) > 0.1 ? Math.atan2(-wx, -wz) : null }; } }
    if (!best) best = { x: u.x, z: u.z, a: null }; if (best.a == null) best.a = A[0] ? wrap(A[0].a + PI) : u.ang; return best;
  }
  // 경계 방향 나누기: 위험한 길부터 고르되 이미 맡은 방향과 겹치면 뒤로 미룬다
  function share(A, n, used) { const out = [], T = used.slice(), L = A.slice(), gap = PI * 2 / Math.max(2, n + used.length) * 0.9; while (out.length < n && L.length) { let b = 0, bv = -1; L.forEach((q, i) => { let f = 1; for (const a of T) f = Math.min(f, Math.abs(wrap(q.a - a)) / gap); const v = Math.max(0.25, q.w) * f * f; if (v > bv) { bv = v; b = i; } }); const q = L.splice(b, 1)[0]; out.push(q); T.push(q.a); } return out; }
  const lane = (o, ax, q, w, far = 9) => { const dx = ax.x - o.x, dz = ax.z - o.z, l = hyp(dx, dz) || 1, px = q.x - o.x, pz = q.z - o.z, t = (px * dx + pz * dz) / l; return t > 0.15 && t < Math.min(far, l + 0.5) && Math.abs(px * dz - pz * dx) / l < w; }; // q 가 o 에서 ax 로 뻗는 사선 위에 있는가
  // 바깥 경계 자리: 조종자와 그 길 사이, 벽·엄폐에 붙고, 문은 문틀 옆에서 비스듬히, 서로의 사선 밖
  function gspot(m, p, ax, taken, near) {
    const G = X.G(), rm = G.roomAt(p.x, p.z), R = near ? 2 : 4, x0 = Math.floor(p.x), z0 = Math.floor(p.z), ux0 = Math.sin(ax.a), uz0 = Math.cos(ax.a); let best = null, bs = -1e9;
    for (let dz = -R; dz <= R; dz++) for (let dx = -R; dx <= R; dx++) { const cx = x0 + dx, cz = z0 + dz; if (!G.free(cx, cz) || G.doorAt(cx, cz)) continue; const x = cx + 0.5, z = cz + 0.5, px = x - p.x, pz = z - p.z, dp = hyp(px, pz); if (dp < 0.85 || dp > R + 0.2 || !G.los(x, z, p.x, p.z)) continue; const r = G.roomAt(x, z); if (r && !r.cleared && !r.corridor && r !== rm) continue;
      const ex = ax.x - x, ez = ax.z - z, l = hyp(ex, ez) || 1, ux = ex / l, uz = ez / l; if (l < 1.2) continue; let s = -0.22 * hyp(x - m.x, z - m.z); const av = p.fly && p.fly.av; if (av && hyp(x - av.x, z - av.z) < av.r) s -= 12; const al = px * ux0 + pz * uz0, la = Math.abs(px * uz0 - pz * ux0);
      if (near) s += (al > -0.2 ? 0.8 : -1.5) - Math.abs(dp - 1.1) * 1.6; else s += Math.min(2.6, al) * 0.9 - (al < 0.3 ? 3 : 0) - Math.max(0, la - 1.1) * 0.7 - Math.max(0, dp - 3.4) * 0.8;
      if (!G.los(x, z, ax.x - ux * 0.75, ax.z - uz * 0.75)) s -= near ? 3 : 9; if (lane({ x, z }, ax, p, 0.6)) s -= 9;
      for (const t of taken) { const d = hyp(t.x - x, t.z - z); if (d < 1.15) s -= 8; else if (d < 1.8) s -= 1.2; if (lane({ x, z }, ax, t, 0.55)) s -= 5; if (lane(t, t.ax, { x, z }, 0.55)) s -= 5; }
      if (m.goal && hyp(m.goal.x - x, m.goal.z - z) < 0.3) s += 1.4; for (const [a, b] of D4) { const f = a * ux + b * uz; if (prop(cx + a, cz + b)) s += f > 0.5 ? 2.4 : 0.4; else if (wall(cx + a, cz + b)) s += f > 0.5 ? -0.8 : 0.8; }
      if (ax.door) { const D = ax.door, lat = D.ns ? Math.abs(ex) : Math.abs(ez), dep = D.ns ? Math.abs(ez) : Math.abs(ex); if (lat < 0.8 && dep < 5) s -= 3.5; else if (lat < dep * 0.35) s -= 0.9; if (l < 1.7) s -= 1; }
      if (s > bs) { bs = s; best = { x, z, s }; } }
    if (best) { const i = Math.floor(best.x), k = Math.floor(best.z); for (const [a, b] of D4) if (wall(i + a, k + b)) { best.x += a * 0.13; best.z += b * 0.13; } } return best;
  }
  const doorSig = () => X.G().doors.reduce((n, d) => n + (d.open || d.gone ? 1 : 0), 0);
  function plan(K, ms, stay) {
    const S = X.S(), G = X.G(), p = K.p, A = axes(p.x, p.z, null); for (let i = 0; i < 4; i++) { const a = p.ang + i * PI / 2, l = Math.max(1.6, G.ray(p.x, p.z, Math.sin(a), Math.cos(a), 12) - 0.2); if (!A.some((q) => Math.abs(wrap(q.a - a)) < 0.6)) A.push({ x: p.x + Math.sin(a) * l, z: p.z + Math.cos(a) * l, a: wrap(a), w: l > 2.5 ? 0.3 : 0.05 }); }
    const n = ms.length, cl = n >= 3 ? 1 : 0, O = share(A, n - cl, []), left = ms.slice(), taken = []; K.n = n; K.c = { x: p.x, z: p.z }; K.d = doorSig(); K.tg = S.tech ? S.tech.sig : 0; K.A = A;
    if (stay) { const O2 = share(A, n, []); for (const ax of O2) { let b = null, bv = 9; for (const m of left) { const v = Math.abs(wrap(Math.atan2(m.x - p.x, m.z - p.z) - ax.a)) + (G.los(m.x, m.z, p.x + (ax.x - p.x) * 0.8, p.z + (ax.z - p.z) * 0.8) ? 0 : 2) + (lane(m, ax, p, 0.6) ? 4 : 0); if (v < bv) { bv = v; b = m; } } if (!b) break; if (bv > 3.5) continue; left.splice(left.indexOf(b), 1); b.gx = ax; b.sec = ax; b.tst = '조종자 엄호'; } return; }
    for (const ax of O) { let bm = null, bp = null; for (const m of left) { const q = gspot(m, p, ax, taken); if (q && (!bp || q.s > bp.s)) { bp = q; bm = m; } } if (!bm) break; left.splice(left.indexOf(bm), 1); taken.push({ x: bp.x, z: bp.z, ax }); put(bm, bp, ax, ax.door ? '문 경계' : '구역 경계'); }
    if (left.length) { const ax = share(A, left.length, taken.map((t) => t.ax.a)); left.forEach((m, i) => { const q = ax[i] || A[0], b = gspot(m, p, q, taken, 1); m.close = 1; if (b) { taken.push({ x: b.x, z: b.z, ax: q }); put(m, b, q, '근접 경호'); } else { m.sec = m.gx = q; m.tst = '근접 경호'; } }); K.close = left[0]; } else K.close = null;
  }
  function put(m, b, ax, st) { m.goal = { x: b.x, z: b.z }; m.post = m.goal; m.sec = m.gx = ax; m.fast = hyp(b.x - m.x, b.z - m.z) > 1.5; m.look = false; m.tst = st; m.close = 0; }
  const foes = () => X.S().reds.filter((e) => e.alive && !e.cuffed && e.state !== 'surrender');
  function guard(p, dt) { // p 가 드론을 조종하는 동안 매 프레임 부른다
    const S = X.S(), G = X.G(), ms = X.live(), T = S.time, md = S.squad.mode, stay = md !== 'follow'; let K = S.gd; if (!K || K.p !== p || K.md !== md) { if (K) unguard(true); K = S.gd = { p, md, t0: T, t: 0, hot: -99, rd: {}, fa: stay ? ms.map((m) => [m, m.faceAng, m.sec, m.tst]) : null }; for (const m of ms) { m.look = false; m.eas = 0; m.eg = 0; } }
    if ((K.t -= dt) <= 0) { K.t = 0.4; if (!K.c || K.n !== ms.length || hyp(K.c.x - p.x, K.c.z - p.z) > 0.6 || K.d !== doorSig() || (K.tg !== (S.tech ? S.tech.sig : 0) && S.tech.axes.some((q) => q.d < 12 && !ms.some((m) => m.gx && Math.abs(wrap(m.gx.a - q.a)) < 0.7)))) { if (ms.length) plan(K, ms, stay); }
      K.near = foes().filter((e) => hyp(e.x - p.x, e.z - p.z) < 14 && !e.hide && ((!e.zed && e.mesh?.visible) || ms.some((m) => m.target === e) || G.los(p.x, p.z, e.x, e.z))); if (K.near.some((e) => hyp(e.x - p.x, e.z - p.z) < 11) || S.reds.some((e) => e.alive && T - (e.fireT ?? -99) < 1.2 && hyp(e.x - p.x, e.z - p.z) < 24)) K.hot = T; }
    if (!K.said && T - K.t0 > 0.5 && ms.length) { const r = G.roomAt(p.x, p.z), safe = !r || r.cleared || r.corridor || r.outdoor; if (safe || ms.every((m) => !m.goal || hyp(m.goal.x - m.x, m.goal.z - m.z) < 0.5) || T - K.t0 > 5) { K.said = 1; S.tech.say((K.close || ms[0]).call, safe ? (S.tech.ctl && S.tech.ctl.D.gnd ? '엄호한다. 로봇 내보내.' : '엄호한다. 드론 띄워.') : '자리 확보. 엄호한다.', 1); } }
    // 조종자를 노리는 적: 가장 가까운 한 명이 그 사이를 막고 돌아선다
    const at = foes().filter((e) => !e.zed && e.sees && e.target === p).sort((a, b) => hyp(a.x - p.x, a.z - p.z) - hyp(b.x - p.x, b.z - p.z))[0] || (K.near || []).filter((e) => e.zed && e.alive && hyp(e.x - p.x, e.z - p.z) < 3.4).sort((a, b) => hyp(a.x - p.x, a.z - p.z) - hyp(b.x - p.x, b.z - p.z))[0]; if (at) { K.at = { x: at.x, z: at.z }; K.atT = T; K.hot = T; }
    const sh = !stay && K.at && T - K.atT < 2.5 && ms.length ? (K.sh && ms.includes(K.sh) ? K.sh : (K.sh = ms.slice().sort((a, b) => hyp(a.x - p.x, a.z - p.z) - hyp(b.x - p.x, b.z - p.z))[0])) : (K.sh = null);
    // 접촉: 본 사람이 알리고 쏜다. 나머지는 자기 구역을 지키고, 가장 가까운 한 명만 돕는다
    const eng = ms.filter((m) => m.target && m.target.alive); for (const m of ms) m.eg = m.target ? (m.eg || 0) + dt : 0;
    const need = eng.filter((m) => m.reload > 0 || m.hp < m.maxHp * 0.4 || m.eg > 1.4).sort((a, b) => (b.reload > 0) - (a.reload > 0) || b.eg - a.eg)[0] || ms.find((m) => m.reload > 0), free = need && ms.filter((m) => m !== need && m !== sh && !m.target && !(m.reload > 0)).sort((a, b) => hyp(a.x - need.x, a.z - need.z) - hyp(b.x - need.x, b.z - need.z)); const help = free && free.length ? (free.includes(K.help) ? K.help : free[0]) : null; K.help = help;
    ms.forEach((m, i) => { if (m.act) return; const ax = m.gx; if (!ax) return; if (!stay && m.post) { m.goal = m.post; if (hyp(m.goal.x - m.x, m.goal.z - m.z) < 0.4) m.fast = false; } m.tst = m.close ? '근접 경호' : stay ? '조종자 엄호' : ax.door ? '문 경계' : '구역 경계';
      let a = Math.atan2(ax.x - m.x, ax.z - m.z) + Math.sin(T * 0.55 + i * 2.1) * 0.2; m.eas = T - K.hot > 4 && T - K.t0 > 5 ? 1 : 0; // 오래 조용하면 총을 낮추고 살피다가 소리가 나면 다시 겨눈다
      if (m === help) { const q = need.target || need.gx; if (q) { a = Math.atan2(q.x - m.x, q.z - m.z); m.tst = '지원'; m.eas = 0; } }
      if (m === sh) { const l = hyp(K.at.x - p.x, K.at.z - p.z) || 1, ux = (K.at.x - p.x) / l, uz = (K.at.z - p.z) / l; for (const [f, s] of [[0.9, 0], [0.9, 0.35], [0.9, -0.35], [0.7, 0.6], [0.7, -0.6]]) { const x = p.x + ux * f + uz * s, z = p.z + uz * f - ux * s; if (!G.circleBlocked(x, z, 0.28)) { m.goal = { x, z }; break; } } m.fast = true; m.tst = '막아섬'; m.eas = 0; a = Math.atan2(K.at.x - m.x, K.at.z - m.z); }
      m.faceAng = a; });
    const q = (K.near || []).filter((e) => e.alive).sort((a, b) => hyp(a.x - p.x, a.z - p.z) - hyp(b.x - p.x, b.z - p.z))[0]; if (q && ms.length) { const d = hyp(q.x - p.x, q.z - p.z), r = relN(p, q); if (d < 9 && T - (K.rd[r] ?? -99) > 7 && (eng.length || G.los(p.x, p.z, q.x, q.z))) { K.rd[r] = T; const w = eng.find((m) => m.target === q) || eng[0] || ms[0]; S.tech.say(w.call, `${r} 접근! ${Math.round(d)}미터.`, 2); } }
    const nz = (K.near || []).filter((e) => e.alive && hyp(e.x - p.x, e.z - p.z) < 8 && G.los(p.x, p.z, e.x, e.z)), wt = nz.reduce((n, e) => n + (e.zed ? 0.4 : 1), 0), hp = ms.reduce((n, m) => n + m.hp / m.maxHp, 0) / Math.max(1, ms.length); K.bad = wt > 1 && (wt > ms.length * 1.5 + 1 || hp < 0.4); if (K.bad && ms.length && T - (K.bt ?? -99) > 12) { K.bt = T; S.tech.say(ms[0].call, '버티기 어렵다. 자리를 옮기자.', 3); }
  }
  // 조종이 끝나면 원래 명령으로. 쫓기는 중이면 한 명씩 번갈아 엄호하며 물러난다
  function unguard(quiet) { const S = X.S(), K = S.gd; if (!K) return; S.gd = null; if (K.fa) for (const [m, a, s, t] of K.fa) { m.faceAng = a; m.sec = s; m.tst = t; } else if (S.tk) { S.tk.mode = ''; S.tk.c = null; } for (const m of S.mates) { m.gx = m.post = null; m.close = m.eas = 0; m.eg = 0; } if (!quiet && !K.fa && S.time - K.hot < 4 && K.near && K.near.some((e) => e.alive)) S.bd = { t: S.time + 9, m: null, mt: 0 }; }
  function bound(dt) {
    const S = X.S(), p = S.player, B = S.bd, ms = X.live(); if (S.time > B.t || ms.length < 2) { S.bd = null; return; } const q = S.ct || (foes().sort((a, b) => hyp(a.x - p.x, a.z - p.z) - hyp(b.x - p.x, b.z - p.z))[0]); if (!q) { S.bd = null; return; }
    B.mt -= dt; if (!B.m || !ms.includes(B.m) || B.mt <= 0 || hyp(B.m.x - p.x, B.m.z - p.z) < 2.2) { const o = B.m; B.m = ms.filter((m) => m !== o && hyp(m.x - p.x, m.z - p.z) > 2.2).sort((a, b) => hyp(b.x - p.x, b.z - p.z) - hyp(a.x - p.x, a.z - p.z))[0] || null; B.mt = 1.7; if (B.m) X.say(B.m, 'move'); }
    for (const m of ms) { m.faceAng = Math.atan2(q.x - m.x, q.z - m.z); if (m === B.m) { m.fast = true; m.tst = '이탈'; } else if (hyp(m.x - p.x, m.z - p.z) < 7) { m.goal = { x: m.x, z: m.z }; m.tst = '엄호 사격'; } else { m.fast = true; m.tst = '이탈'; } }
  }
  // 대원이 조종할 때 곁에 남는 한 명: 가장 위험한 길을 막아선다
  function escort(m, c, dt) { const S = X.S(), G = X.G(); if ((m.esT = (m.esT || 0) - dt) <= 0 || !m.post) { m.esT = 1; const A = axes(c.x, c.z, null), ax = share(A, 1, [])[0] || { x: c.x + Math.sin(c.ang) * 4, z: c.z + Math.cos(c.ang) * 4, a: c.ang }, same = m.gx && m.post && Math.abs(wrap(m.gx.a - ax.a)) < 0.7 && hyp(m.post.x - c.x, m.post.z - c.z) < 2.6; if (!same) { const b = gspot(m, c, ax, [], 1) || { x: m.x, z: m.z }; put(m, b, ax, '근접 경호'); } }
    const e = foes().find((q) => (q.sees && q.target === c) || (q.zed && hyp(q.x - c.x, q.z - c.z) < 3.4)); if (e) { const l = hyp(e.x - c.x, e.z - c.z) || 1, x = c.x + (e.x - c.x) / l * 0.9, z = c.z + (e.z - c.z) / l * 0.9; if (!G.circleBlocked(x, z, 0.28)) m.goal = { x, z }; m.fast = true; m.faceAng = Math.atan2(e.x - m.x, e.z - m.z); } else { m.goal = m.post; m.fast = false; m.faceAng = Math.atan2(m.gx.x - m.x, m.gx.z - m.z) + Math.sin(S.time * 0.55) * 0.2; } m.sec = m.gx; m.tst = '근접 경호'; }
  // 폭파 대기 자리: 폭발 범위 밖이면서 문에서 가깝고, 터질 때 파편이 바로 오지 않는 칸
  function brace(d, ms, near, R) {
    const G = X.G(), dx = d.x + 0.5, dz = d.z + 0.5, taken = [], rm = G.roomAt(near.x + 0.5, near.z + 0.5); for (const m of ms) { let b = null, bs = -1e9; for (let j = -10; j <= 10; j++) for (let i = -10; i <= 10; i++) { const cx = d.x + i, cz = d.z + j; if (!G.free(cx, cz) || G.doorAt(cx, cz)) continue; const x = cx + 0.5, z = cz + 0.5, l = hyp(x - dx, z - dz); if (l < R || l > R + 4) continue; const r = G.roomAt(x, z); if (r !== rm && r && !r.cleared && !r.corridor) continue; if (hyp(x - m.x, z - m.z) > 14) continue;
        let s = -(l - R) * 0.5 - hyp(x - m.x, z - m.z) * 0.12 + (G.los(x, z, dx, dz) ? 0 : 1.5); const lat = d.ns ? Math.abs(x - dx) : Math.abs(z - dz); if (lat < 1) s -= 2; for (const [a, c] of D4) if (wall(cx + a, cz + c) || prop(cx + a, cz + c)) s += 0.5; for (const t of taken) { const q = hyp(t.x - x, t.z - z); if (q < 0.9) s -= 9; else if (q > 3) s -= 0.6; } if (s > bs) { bs = s; b = { x, z }; } }
      if (b) { taken.push(b); m.goal = b; m.fast = true; m.sec = null; m.look = false; m.tst = '폭파 대기'; const k = taken.length; m.faceAng = Math.atan2(dx - b.x, dz - b.z) + (k === ms.length && k > 1 ? PI : 0); } }
    return taken.length;
  }
  return {
    secure, nook, guard, unguard, escort, brace, relN, axes,
    follow(dt) {
      const S = X.S(), p = S.player, ms = X.live(), K = S.tk || (S.tk = { mode: '', t: 0 }); // 적을 본 마지막 자리
      const e = (ms.find((m) => m.target && m.target.alive) || {}).target; if (e) S.ct = { x: e.x, z: e.z, t: S.time }; else if (S.time - (p.fireT ?? -9) < 0.2) { const q = X.S().reds.filter((r) => r.alive && r.state !== 'surrender' && X.G().los(p.x, p.z, r.x, r.z)).sort((a, b) => hyp(a.x - p.x, a.z - p.z) - hyp(b.x - p.x, b.z - p.z))[0]; if (q) S.ct = { x: q.x, z: q.z, t: S.time }; }
      const hot = S.ct && S.time - S.ct.t < 3 && hyp(S.ct.x - p.x, S.ct.z - p.z) < 20, still = p.still > 0.45;
      const far = ms.some((m) => hyp(m.x - p.x, m.z - p.z) > 8);
      const mode = hot && !p.sprint && !far ? 'fight' : still ? 'secure' : 'travel'; if (mode !== K.mode) { K.mode = mode; K.t = 0; for (const m of ms) { m.tac = Math.random() * 0.25; m.look = false; m.tst = null; } }
      if (S.bd && mode === 'travel') { travel(dt); bound(dt); return; } if (mode === 'fight') fight(dt); else if (mode === 'travel') travel(dt);
      else if ((K.t -= dt) <= 0) { const tg = S.tech ? S.tech.sig : 0, moved = K.tg === tg && K.c && hyp(K.c.x - p.x, K.c.z - p.z) < 0.6 && Math.abs(wrap(K.c.a - p.ang)) < 0.7 && K.n === ms.length && K.d === X.G().doors.reduce((n, d) => n + (d.open || d.gone ? 1 : 0), 0); K.t = 0.5; if (!moved) { K.tg = tg; K.c = { x: p.x, z: p.z, a: p.ang }; K.n = ms.length; K.d = X.G().doors.reduce((n, d) => n + (d.open || d.gone ? 1 : 0), 0); if (secure(p, p.ang)) K.say = 1; } else if (K.say && ms.length && ms.every((m) => m.goal && hyp(m.goal.x - m.x, m.goal.z - m.z) < 0.4)) { K.say = 0; X.say(ms[ms.length - 1], 'set'); } }
    },
  };
}
