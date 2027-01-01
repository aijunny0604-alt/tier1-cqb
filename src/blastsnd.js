// 폭발 소리: 날카로운 첫 타격 → 몸통 → 가슴을 누르는 저역 → 조각이 떨어지는 소리 → 장소의 울림 → 먹먹해졌다 낮게 돌아오는 귀
// 있는 CC0 녹음을 겹치고 저역만 계산으로 더한다. 멀면 늦고 둔하다(343m/s). audio.js 는 부르기만 한다
const rnd = (a, b) => a + Math.random() * (b - a), cl = (v, a, b) => Math.max(a, Math.min(b, v)), pick = (L) => L[(Math.random() * L.length) | 0];
const S3 = (g, n) => Array.from({ length: n }, (_, i) => `${g}-${i + 1}`), FB = S3('fbang', 3), BL = S3('blast', 2), ROCK = S3('debris-rock', 5), WOOD = S3('debris-wood', 6);
// 떨어지는 조각: [소리 묶음, 크기, 빠르기 낮음, 높음, 아래를 깎는 주파수]
const FALL = {
  hard: [[ROCK, 0.5, 1.1, 1.7, 110], [S3('b:knock', 4), 0.4, 1, 1.6, 180], [S3('b:gritw', 4), 0.34, 0.9, 1.2, 300]],
  tile: [[ROCK, 0.42, 1.2, 1.8, 120], [S3('b:plate', 3), 0.32, 1, 1.5, 250], [S3('b:gritg', 4), 0.34, 0.9, 1.2, 400]],
  wood: [[WOOD, 0.5, 0.85, 1.15, 120], [S3('b:wood', 4), 0.45, 0.9, 1.3, 120], [S3('b:knock', 4), 0.3, 0.9, 1.3, 150]],
  metal: [[S3('b:tin', 4), 0.4, 0.8, 1.2, 150], [S3('b:metal', 3), 0.34, 0.9, 1.2, 150], [S3('b:knock', 4), 0.3, 1, 1.4, 150]],
  soft: [[S3('b:soft', 4), 0.5, 0.8, 1.2, 80], [ROCK, 0.2, 1, 1.4, 120]],
};
const GROUND = { concrete: 'hard', road: 'hard', asphalt: 'hard', wet: 'hard', tile: 'tile', wood: 'wood', metal: 'metal', steel: 'metal', carpet: 'soft', grass: 'soft', leaf: 'soft', puddle: 'soft', dirt: 'soft' };
// 세기: crack 첫 타격, body 몸통 [묶음, 크기, 빠르기], low 녹음 저역 [크기, 빠르기], sub 계산한 저역 [크기, 시작 Hz, 끝 Hz, 길이], n 조각 수, T 조각이 떨어지는 동안, ear 먹먹함
const KIND = {
  bang: { crack: 0.62, body: [FB, 1, 1], low: null, sub: [0.28, 120, 52, 0.16], n: 2, T: 0.5, ear: 1, room: 0.5 },
  frag: { crack: 0.5, body: [BL, 0.95, 1.06], low: [0.5, 1.12], sub: [0.85, 74, 33, 0.42], n: 9, T: 1.1, ear: 0.8, room: 0.45 },
  breach: { crack: 0.55, body: [BL, 0.9, 1.14], low: [0.35, 1.3], sub: [0.6, 88, 40, 0.3], n: 10, T: 0.9, ear: 0.7, room: 0.5, wood: 1 },
  big: { crack: 0.62, body: [BL, 1.1, 0.8], low: [1, 0.78], sub: [1.25, 58, 24, 0.95], n: 17, T: 2.1, ear: 1.3, room: 0.55 },
};
export function makeBlastSnd(A) { // A: { ac, buf, held(), play, duck(k), deaf(), rev(), revL(), at() → { s 바닥, in 실내 } 를 주는 함수 }
  let sum = null, low = null, grit = null, lately = [];
  const bus = (c) => { // 몸통과 저역은 따로 눌러 서로 뭉개지지 않게 한다
    if (sum && sum.context === c) return; const lim = (thr, r) => { const l = c.createDynamicsCompressor(); l.threshold.value = thr; l.ratio.value = r; l.attack.value = 0.001; l.release.value = 0.12; return l; }, g = (v) => { const q = c.createGain(); q.gain.value = v; return q; };
    sum = g(1); const sh = c.createWaveShaper(), cv = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const x = i / 511.5 - 1; cv[i] = Math.tanh(x * 1.6) / Math.tanh(1.6); } sh.curve = cv; sh.oversample = '2x'; sum.connect(sh).connect(lim(-5, 12)).connect(g(0.84)).connect(A.deaf());
    low = g(1); low.connect(lim(-8, 8)).connect(g(0.9)).connect(A.deaf());
    const n = (c.sampleRate * 2.2) | 0; grit = c.createBuffer(2, n, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = grit.getChannelData(ch); for (let k = 0; k < 900; k++) { const t = Math.pow(Math.random(), 1.7), i0 = (t * (n - 400)) | 0, a = rnd(0.08, 0.5) * (1 - t) * (Math.random() < 0.1 ? 1.8 : 1), q = rnd(10, 90); let y = 0; for (let i = 0; i < 380; i++) { const w = (Math.random() * 2 - 1) * Math.exp(-i / q); y += (w - y) * 0.6; d[i0 + i] += y * a; } } } // 모래와 부스러기: 낱알 하나하나가 튀는 소리
  };
  // o: at 시각, v 크기, r 빠르기, lp, hp, pan, rev, tail, off 앞을 건너뜀, to 나가는 곳, env [[시각, 값]…]
  function one(c, b, o) {
    if (typeof b === 'string') { if (window.__snd) window.__snd.push([performance.now() | 0, b, +o.v.toFixed(3), o.lp || 0, +((o.at - c.currentTime) * 1000).toFixed(0)]); b = A.buf[b]; } if (!b || o.v < 0.004) return null; const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.playbackRate.value = o.r || 1; let n = s;
    for (const [t, f] of [['highpass', o.hp], ['lowpass', o.lp]]) if (f) { const q = c.createBiquadFilter(); q.type = t; q.frequency.value = f; q.Q.value = 0.5; n = n.connect(q); } if (o.pan) { const p = c.createStereoPanner(); p.pan.value = cl(o.pan, -1, 1); n = n.connect(p); }
    if (o.env) { g.gain.setValueAtTime(0, o.at); for (const [t, v] of o.env) g.gain.linearRampToValueAtTime(v * o.v, o.at + t); } else g.gain.value = o.v; n.connect(g); g.connect(o.to || sum); for (const [k, d] of [[o.rev, A.rev()], [o.tail, A.revL()]]) if (k && d) { const w = c.createGain(); w.gain.value = k; g.connect(w).connect(d); } s.start(o.at, o.off || 0); return s;
  }
  const has = (L) => L.filter((n) => A.buf[n]), any = (L) => pick(has(L));
  function sub(c, t, v, f0, f1, dur) { // 압력이 몸을 미는 저역. 작은 스피커에서도 느껴지게 한 옥타브 위를 조금 섞는다
    for (const [m, k] of [[1, 1], [2.02, 0.3]]) { const o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(f0 * m, t); o.frequency.exponentialRampToValueAtTime(f1 * m, t + dur * 0.7); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * k, t + 0.007); g.gain.exponentialRampToValueAtTime(v * k * 0.35, t + dur * 0.4); g.gain.exponentialRampToValueAtTime(0.001, t + dur); o.connect(g).connect(low); o.start(t); o.stop(t + dur + 0.02); }
  }
  // h: { d 거리, los 직선으로 들리는지, pan, x, z, kind }
  return function blastSnd(h = {}) {
    if (A.held()) return; const c = A.ac(); bus(c); const K = KIND[h.kind] || KIND.frag, now = c.currentTime, d = h.d ?? 5, los = h.los !== false, t = now + 0.004 + d / 343, pan = (h.pan || 0) * 0.8, E = (A.at && h.x != null && A.at(h.x, h.z)) || { s: 'concrete', in: true };
    lately = lately.filter((q) => now - q < 0.5); const crowd = lately.length; lately.push(now); const big = h.kind === 'big', bang = h.kind === 'bang', reach = big ? 52 : 34, v = cl(1.12 - d / reach, big ? 0.34 : 0.22, 1.1) * (los ? 1 : 0.72) * (crowd > 1 ? 0.8 : 1), nr = cl(1 - d / 20, 0, 1);
    const lp = Math.max(bang ? 900 : 480, (los ? 19000 : 1500) * Math.exp(-d / (los ? 15 : 24))), wet = E.in ? K.room : 0.14, tail = E.in ? 0.35 : 0.22;
    const b = any(K.body[0]); if (!b) return;
    if (los && nr > 0.1) one(c, any(FB), { at: t, v: K.crack * v * nr, r: big ? 0.86 : 1.06, hp: 1700, lp: lp > 15000 ? 0 : lp, pan, rev: wet * 0.5, env: [[0.001, 1], [0.016, 0.75], [0.07, 0]] });
    one(c, b, { at: t + 0.001, v: K.body[1] * v, r: K.body[2] * rnd(0.97, 1.03), lp: lp > 15000 ? 0 : lp, pan, rev: wet, tail });
    if (bang && los && nr > 0.55) one(c, any(['flashbang-bang-1']), { at: t, v: 0.34 * v, r: 1.1, hp: 200, pan, rev: 0.3 });
    if (h.kind === 'breach') one(c, any(['door-break-1', 'door-break-2']), { at: t + 0.006, v: 0.7 * v, r: 0.9, lp, pan, rev: wet });
    sub(c, t, K.sub[0] * v * (0.45 + 0.55 * nr), K.sub[1] * (1 - 0.2 * (1 - nr)), K.sub[2], K.sub[3] * (1 + 0.5 * (1 - nr))); if (K.low) one(c, 'explosion-low', { at: t + 0.01, off: 0.07, v: K.low[0] * v * 0.8, r: K.low[1], pan: pan * 0.4, to: low });
    if (!E.in || d > 16 || big) one(c, 'x:boom-far', { at: t + 0.07 + d * 0.002, v: (big ? 0.75 : 0.42) * cl(v + 0.15, 0.3, 1), r: big ? 0.82 : rnd(0.96, 1.08), lp: Math.max(900, lp), pan, env: [[0.05, 1], [2.2, 1], [3.2, 0]] });
    if (!E.in && !bang) for (const [q, g] of [[0.21, 0.2], [0.37, 0.12]]) one(c, b, { at: t + q + rnd(0, 0.05), v: g * v, r: K.body[2] * 0.94, lp: 1500, pan: -pan + rnd(-0.5, 0.5) }); // 건물에 부딪혀 돌아오는 소리
    if (nr > 0.05 && los && crowd < 2) { const F = FALL[K.wood ? 'wood' : GROUND[E.s] || 'hard'], F2 = FALL[GROUND[E.s] || 'hard'], T = K.T; for (let i = 0; i < K.n; i++) { const [L, a, r0, r1, hp] = pick(i & 1 ? F2 : F), q = Math.pow(Math.random(), 1.35), nm = any(L); if (nm) one(c, nm, { at: t + 0.2 + q * T, v: a * v * nr * rnd(0.35, 1) * (1 - 0.65 * q) * 0.8, r: rnd(r0, r1), hp, lp: Math.min(lp, 9000), pan: pan + rnd(-0.6, 0.6), rev: wet * 0.6 }); } if (!bang) one(c, grit, { at: t + 0.16, v: (big ? 0.5 : 0.3) * v * nr, hp: 900, lp: Math.min(lp, 7500), pan: pan * 0.5, rev: wet * 0.3, r: big ? 0.9 : 1.15 }); }
    // 귀: 가까우면 먹먹했다가 낮은 소리부터 돌아온다. 삐 소리는 작고 짧게
    const near = los ? cl(1.25 - d / 7, 0, 1) * K.ear : 0; A.duck(near > 0.3 ? 0.15 : 0.5);
    const f = A.deaf().frequency; if (near > 0.15 || d < 14 && los) { const lo = near > 0.15 ? 2200 * Math.pow(0.17, Math.min(1, near)) : 4200, hold = 0.12 + 0.35 * near, back = 0.7 + 2.3 * near; f.cancelScheduledValues(now); f.setValueAtTime(20000, now); f.setValueAtTime(20000, t + 0.09); f.exponentialRampToValueAtTime(lo, t + 0.16); f.setValueAtTime(lo, t + 0.16 + hold); f.exponentialRampToValueAtTime(Math.min(20000, lo * 5), t + 0.16 + hold + back * 0.7); f.exponentialRampToValueAtTime(20000, t + 0.16 + hold + back); }
    if (near > 0.55) { const s = one(c, 'ear-ring', { at: t + 0.12, off: 0.4, v: 0.1 * Math.min(1.2, near), to: A.dry(), env: [[0.12, 1], [0.6, 0.8], [1.5, 0]] }); if (s) s.stop(t + 1.8); }
  };
}
