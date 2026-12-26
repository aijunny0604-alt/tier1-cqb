// 길 안내: 지도에서 찍은 곳까지 걸어갈 길을 구한다.
// 목적지에서 거꾸로 거리표를 한 번만 만들어 두고, 걷는 동안에는 그 표를 따라 내려가기만 한다 (매번 길을 새로 찾지 않는다)
export const PIN = '#7fd3e6';
const hyp = Math.hypot, D8 = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
export function makeGuide(G) {
  const W = G.W, H = G.H, N = W * H, ok = (x, z) => x >= 0 && z >= 0 && x < W && z < H && G.t[x + z * W] === 0, dr = (x, z) => G.door[x + z * W] >= 0;
  // 대각선은 양옆이 비고 문이 아닐 때만
  const step = (x, z, dx, dz) => ok(x + dx, z + dz) && (!dx || !dz || (ok(x + dx, z) && ok(x, z + dz) && !dr(x, z) && !dr(x + dx, z + dz) && !dr(x + dx, z) && !dr(x, z + dz)));
  const cost = new Float32Array(N); let D = null;
  function price() { // 벽에 붙은 자리와 남의 건물 안은 조금 비싸게: 길 가운데로, 되도록 바깥으로 간다
    for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) { const i = x + z * W; if (G.t[i] !== 0) continue; const r = G.rooms[G.room[i]], d = G.door[i] >= 0 ? G.doors[G.door[i]] : null; cost[i] = (ok(x + 1, z) && ok(x - 1, z) && ok(x, z + 1) && ok(x, z - 1) ? 0 : 0.5) + (r && !r.outdoor ? 1.6 : 0) + (d ? (d.locked && !d.gone && !d.open ? 14 : 1.5) : 0); }
  }
  function reach(px, pz) { const s = near(px, pz, (i) => G.t[i] === 0), R = new Uint8Array(N); if (s < 0) return R; const q = [s]; R[s] = 1; for (let k = 0; k < q.length; k++) { const x = q[k] % W, z = (q[k] / W) | 0; for (const [dx, dz] of D8) if (step(x, z, dx, dz)) { const j = x + dx + (z + dz) * W; if (!R[j]) { R[j] = 1; q.push(j); } } } return R; }
  function near(x, z, f, max = 999) { let b = -1, bd = max; for (let i = 0; i < N; i++) if (f(i)) { const d = hyp((i % W) + 0.5 - x, ((i / W) | 0) + 0.5 - z); if (d < bd) { bd = d; b = i; } } return b; }
  function spread(L) { // 목적지 칸들에서 퍼져 나가는 거리표
    D = new Float32Array(N).fill(1e9); const Q = [], F = [], push = (i, f) => { let k = Q.length; Q.push(i); F.push(f); while (k > 0) { const p = (k - 1) >> 1; if (F[p] <= f) break; Q[k] = Q[p]; F[k] = F[p]; k = p; } Q[k] = i; F[k] = f; };
    const pop = () => { const r = Q[0], i = Q.pop(), f = F.pop(), n = Q.length; if (n) { let k = 0; for (;;) { let c = k * 2 + 1; if (c >= n) break; if (c + 1 < n && F[c + 1] < F[c]) c++; if (F[c] >= f) break; Q[k] = Q[c]; F[k] = F[c]; k = c; } Q[k] = i; F[k] = f; } return r; };
    for (const i of L) { D[i] = 0; push(i, 0); }
    while (Q.length) { const f = F[0], i = pop(); if (f > D[i] + 1e-4) continue; const x = i % W, z = (i / W) | 0; for (const [dx, dz, l] of D8) { if (!step(x, z, dx, dz)) continue; const j = x + dx + (z + dz) * W, v = D[i] + l + (cost[i] + cost[j]) / 2 * l; if (v < D[j] - 1e-4) { D[j] = v; push(j, v); } } }
  }
  const g = { path: [], len: 0,
    set(o, p) { // o: { x, z, r 건물 범위 }. 갈 수 없는 곳을 찍으면 가장 가까운 갈 수 있는 자리로 옮긴다
      price(); const R = reach(p.x, p.z), L = []; if (o.r) for (let z = o.r[1]; z <= o.r[3]; z++) for (let x = o.r[0]; x <= o.r[2]; x++) if (R[x + z * W]) L.push(x + z * W);
      if (!L.length) { const i = near(o.x, o.z, (j) => R[j]); if (i < 0) return false; L.push(i); if (!o.r) { o.x = (i % W) + 0.5; o.z = ((i / W) | 0) + 0.5; } }
      spread(L); g.walk(p); return true; },
    clear() { D = null; g.path = []; g.len = 0; },
    walk(p) { // 지금 자리에서 표를 따라 내려간 길. path 는 매끈하게 다듬은 점, len 은 남은 거리(m)
      g.path = []; g.len = 0; if (!D) return; let i = Math.floor(p.x) + Math.floor(p.z) * W; if (!(D[i] < 1e8)) i = near(p.x, p.z, (j) => D[j] < 1e8, 4); if (i < 0) return;
      const P = [[p.x, p.z]]; for (let n = 0; n < 900 && D[i] > 0; n++) { const x = i % W, z = (i / W) | 0; let b = -1, bv = D[i], bl = 0; for (const [dx, dz, l] of D8) { if (!step(x, z, dx, dz)) continue; const j = x + dx + (z + dz) * W, v = D[j] + l * 1e-3; if (v < bv) { bv = v; b = j; bl = l; } } if (b < 0) break; i = b; g.len += bl; P.push([(i % W) + 0.5, ((i / W) | 0) + 0.5]); }
      for (let k = 0; k < 2; k++) { const Q = P.map((q) => q.slice()); for (let n = 1; n < P.length - 1; n++) for (const c of [0, 1]) P[n][c] = (Q[n - 1][c] + 2 * Q[n][c] + Q[n + 1][c]) / 4; } // 모서리를 부드럽게
      g.path = P; } };
  return g;
}
// 핀 모양: 끝이 (x, y)를 가리킨다. k 크기
export function drawPin(x, px, py, k, c = PIN) {
  x.save(); x.translate(px, py); x.scale(k, k); x.fillStyle = 'rgba(0,0,0,.45)'; x.beginPath(); x.ellipse(0, 0, 4.6, 1.9, 0, 0, 7); x.fill();
  x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(-2.2, -5.4, -7, -7.6, -7, -13); x.arc(0, -13, 7, Math.PI, 0); x.bezierCurveTo(7, -7.6, 2.2, -5.4, 0, 0); x.closePath(); x.lineJoin = 'round'; x.strokeStyle = 'rgba(6,10,12,.9)'; x.lineWidth = 2.6; x.stroke(); x.fillStyle = c; x.fill(); x.fillStyle = '#0c1518'; x.beginPath(); x.arc(0, -13, 2.7, 0, 7); x.fill(); x.restore();
}
// 길: 어두운 바탕 줄 위에 옅은 줄, 그 위로 가는 방향으로 흐르는 점선
export function drawRoute(x, P, s, ox, oy, w, t, c = PIN) {
  if (P.length < 2) return; x.save(); x.lineJoin = x.lineCap = 'round'; x.beginPath(); P.forEach(([a, b], i) => (i ? x.lineTo(ox + a * s, oy + b * s) : x.moveTo(ox + a * s, oy + b * s)));
  x.strokeStyle = 'rgba(4,9,11,.75)'; x.lineWidth = w * 2.1; x.stroke(); x.globalAlpha = 0.42; x.strokeStyle = c; x.lineWidth = w; x.stroke(); x.globalAlpha = 1; x.setLineDash([w * 2.2, w * 2.6]); x.lineDashOffset = -t * w * 5; x.stroke(); x.restore();
}
