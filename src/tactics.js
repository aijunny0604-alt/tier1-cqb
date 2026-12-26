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
    for (const o of out) if (Math.abs(wrap(o.a - face)) < 0.5) o.w *= 0.35; // 대장이 겨누는 방향은 대장이 맡는다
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
      if (wide) { const [a, b] = W[k % 7], x = p.x + dz * a + dx * b, z = p.z - dx * a + dz * b; if (!G.circleBlocked(x, z, 0.32) && G.walkLine(p.x, p.z, x, z)) g = { x, z }; }
      if (!g) { const sp = p.sprint ? 1.15 : 1.3, tp = X.trail(sp * (k + 1)); if (tp) { g = { x: tp.x, z: tp.z }; if (!p.sprint) { const s = k % 2 ? -1 : 1; for (const w of [1.05, 0.8, 0.5]) { const x = tp.x + tp.dz * s * w, z = tp.z - tp.dx * s * w; if (!G.circleBlocked(x, z, 0.34) && G.walkLine(tp.x, tp.z, x, z)) { g = { x, z }; break; } } } } else { const x = p.x - Math.sin(p.ang) * 1.3 * (k + 1), z = p.z - Math.cos(p.ang) * 1.3 * (k + 1); g = G.free(Math.floor(x), Math.floor(z)) ? { x, z } : { x: p.x, z: p.z }; } }
      if (!m.goal || hyp(g.x - m.goal.x, g.z - m.goal.z) > 0.22) m.goal = g; m.fast = false; m.sector = true;
      const base = T.a; m.faceAng = p.sprint ? base : last ? base + (Math.sin(S.time * 0.95 + k) > 0.1 ? PI - 0.25 : 0.5) : base + (k % 2 ? -0.6 : 0.6); m.look = !p.sprint; });
    if (!p.sprint) for (const d of G.doors) { const x = d.x + 0.5, z = d.z + 0.5; if (hyp(x - p.x, z - p.z) > 5) continue; const un = d.rooms.some((id) => id >= 0 && !G.rooms[id].cleared && !G.rooms[id].corridor); if (!un && !(d.open || d.gone)) continue; // 지나가는 문은 가장 가까운 대원이 겨눠 막는다
      let b = null, bd = 3.4; for (const m of ms) { const l = hyp(x - m.x, z - m.z); if (l < bd && l > 0.8 && !m.dr) { const ux = (m.x - x) / l, uz = (m.z - z) / l; if (G.los(m.x, m.z, x + ux * 0.75, z + uz * 0.75)) { bd = l; b = m; } } } if (b) { b.dr = d; b.faceAng = Math.atan2(x - b.x, z - b.z); b.tst = '문 견제'; } }
    for (const m of ms) m.dr = null;
  }
  return {
    secure,
    follow(dt) {
      const S = X.S(), p = S.player, ms = X.live(), K = S.tk || (S.tk = { mode: '', t: 0 }); // 적을 본 마지막 자리
      const e = (ms.find((m) => m.target && m.target.alive) || {}).target; if (e) S.ct = { x: e.x, z: e.z, t: S.time }; else if (S.time - (p.fireT ?? -9) < 0.2) { const q = X.S().reds.filter((r) => r.alive && r.state !== 'surrender' && X.G().los(p.x, p.z, r.x, r.z)).sort((a, b) => hyp(a.x - p.x, a.z - p.z) - hyp(b.x - p.x, b.z - p.z))[0]; if (q) S.ct = { x: q.x, z: q.z, t: S.time }; }
      const hot = S.ct && S.time - S.ct.t < 3 && hyp(S.ct.x - p.x, S.ct.z - p.z) < 20, still = p.still > 0.45;
      const far = ms.some((m) => hyp(m.x - p.x, m.z - p.z) > 8);
      const mode = hot && !p.sprint && !far ? 'fight' : still ? 'secure' : 'travel'; if (mode !== K.mode) { K.mode = mode; K.t = 0; for (const m of ms) { m.tac = Math.random() * 0.25; m.look = false; m.tst = null; } }
      if (mode === 'fight') fight(dt); else if (mode === 'travel') travel(dt);
      else if ((K.t -= dt) <= 0) { const tg = S.tech ? S.tech.sig : 0, moved = K.tg === tg && K.c && hyp(K.c.x - p.x, K.c.z - p.z) < 0.6 && Math.abs(wrap(K.c.a - p.ang)) < 0.7 && K.n === ms.length && K.d === X.G().doors.reduce((n, d) => n + (d.open || d.gone ? 1 : 0), 0); K.t = 0.5; if (!moved) { K.tg = tg; K.c = { x: p.x, z: p.z, a: p.ang }; K.n = ms.length; K.d = X.G().doors.reduce((n, d) => n + (d.open || d.gone ? 1 : 0), 0); if (secure(p, p.ang)) K.say = 1; } else if (K.say && ms.length && ms.every((m) => m.goal && hyp(m.goal.x - m.x, m.goal.z - m.z) < 0.4)) { K.say = 0; X.say(ms[ms.length - 1], 'set'); } }
    },
  };
}
