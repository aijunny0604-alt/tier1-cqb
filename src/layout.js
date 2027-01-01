// 작전 배치: 가구 자리는 작전마다 고정(위에서 찍은 작전 지도 사진과 같다), 적과 인질은 판마다 새로 뽑는다.
// 뽑기의 씨를 투입 전에 정해 두어 작전 탭의 '적 배치도'와 실제 판이 같은 배치를 쓴다
const D4 = [[1, 0], [-1, 0], [0, 1], [0, -1]], PLAN = {};
// 작전을 알아보는 값: 문 자리는 작전마다 다르고 하드 난이도에서도 같다
const keyOf = (G) => G.doors.reduce((a, d) => (a * 31 + d.x * 97 + d.z) | 0, G.W);
const rng = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const mix = (R) => (a) => { for (let i = a.length - 1; i > 0; i--) { const j = (R() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const nearDoor = (G, x, z, r) => G.doors.some((d) => Math.abs(d.x - x) <= r && Math.abs(d.z - z) <= r);
const away = (G, c, d) => Math.hypot(c.x - G.spawn.P.x, c.z - G.spawn.P.z) > d;

// 다음 판의 씨. 판이 시작되면 nextPlan 으로 새로 뽑는다
export const planOf = (G) => (PLAN[keyOf(G)] ??= (Math.random() * 2147483647) | 0);
export const nextPlan = (G) => { delete PLAN[keyOf(G)]; };

// 벽에 붙은 칸에만 놓는 가구. 문 주변과 진입 지점은 비우고, 길이 막히지 않는지 매번 본다
const PASS = /복도|로비|진입로|하역장|입구|통로/; // 지나는 곳은 비워 둔다. 길쭉해도 이름 있는 방(병실, 통신실, 문서고)은 채운다
export function furnish(G) { // nameRooms 다음에 부른다
  const W = G.W, H = G.H, P = G.spawn.P, pr = G.roomAt(P.x + 0.5, P.z + 0.5), sh = mix(rng(keyOf(G)));
  const reach = () => { const seen = new Uint8Array(W * H), q = [P.x + P.z * W]; seen[q[0]] = 1; let n = 0; while (q.length) { const c = q.pop(), cx = c % W, cz = (c / W) | 0; n++; for (const [dx, dz] of D4) { const nx = cx + dx, nz = cz + dz; if (nx < 0 || nz < 0 || nx >= W || nz >= H) continue; const ni = nx + nz * W; if (!seen[ni] && G.t[ni] === 0) { seen[ni] = 1; q.push(ni); } } } return n; };
  const keep = new Set([...G.spawn.E, ...G.spawn.H].map((c) => c.x + c.z * W)); let base = reach();
  for (const r of G.rooms) {
    if (r === pr || (r.corridor && (!(r.sub || r.name) || PASS.test(r.sub || r.name)))) continue; let want = Math.floor(r.cells.length / 15) + 1;
    const cand = sh(r.cells.filter((c) => G.t[c.x + c.z * W] === 0 && !keep.has(c.x + c.z * W) && !nearDoor(G, c.x, c.z, 2) && away(G, c, 3) && D4.some(([dx, dz]) => G.t[c.x + dx + (c.z + dz) * W] === 1)));
    for (const c of cand) { if (want <= 0) break; const i = c.x + c.z * W; G.t[i] = 2; if (reach() === base - 1) { base--; want--; } else G.t[i] = 0; }
  }
}

// 인질과 적의 자리. 중장갑은 지키는 방에 그대로 선다. more: 4명을 넘긴 인원만큼의 증원(앞서 뽑은 자리는 바뀌지 않는다)
export function deploy(G, more = 0) {
  const W = G.W, P = G.spawn.P, pr = G.roomAt(P.x + 0.5, P.z + 0.5), R = rng(planOf(G)), taken = new Set(), cap = new Map(), rooms = G.rooms.filter((r) => r !== pr && !r.corridor), corr = G.rooms.filter((r) => r !== pr && r.corridor);
  const place = (pool, minD) => { for (let k = 0; k < 60 && pool.length; k++) { const r = pool[(R() * pool.length) | 0]; if ((cap.get(r) || 0) >= Math.max(1, Math.ceil(r.cells.length / 9))) continue; const cs = r.cells.filter((c) => G.t[c.x + c.z * W] === 0 && !taken.has(c.x + c.z * W) && !nearDoor(G, c.x, c.z, 1) && away(G, c, minD)); if (!cs.length) continue; const c = cs[(R() * cs.length) | 0]; taken.add(c.x + c.z * W); cap.set(r, (cap.get(r) || 0) + 1); return c; } return null; };
  G.spawn.H = G.spawn.H.map((h) => place(rooms, 9) || h); for (const r of cap.keys()) cap.set(r, 0);
  const E = mix(R)(G.spawn.E.slice()); for (let k = 0; k < more; k++) E.push({ add: 1 });
  G.spawn.E = E.map((e) => { if (e.heavy) return e; const c = R() < 0.12 ? place(corr, 15) || place(rooms, 7) : place(rooms, 7); return c ? { x: c.x, z: c.z, heavy: e.heavy } : e.add ? null : e; }).filter(Boolean);
}
