// 배경음악과 환경음 감독.
// 음악: 상황(은신처·순찰·긴장·교전·무리·두목·이야기)을 읽어 곡을 고르고, 긴장과 교전은 같은 곡의 두 층을 같은 시계로 함께 틀어 박자가 어긋나지 않게 오간다.
// 환경음: 넓게 깔리는 바탕(여러 층) + 실제 물건 자리에서 나는 소리 + 가끔 들리는 먼 소리. 총성과 무전이 나오면 음악과 환경음이 스스로 물러난다.
import { core, loadSounds } from './audio.js';
import { A as KIT } from './assets.js';
import { FURN, WALLS, MARKS, foot } from './rooms.js';
import { STYLE } from './theme.js';
const DIR = 'assets/audio/', now = () => performance.now(), rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), hyp = Math.hypot, pick = (a) => a[(Math.random() * a.length) | 0];
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const ramp = (p, v, tau) => { const t = core.ctx().currentTime; p.setTargetAtTime(v, t, tau); };

// ───────── 소리 파일: 쓸 때 받아서 풀고, 한참 안 쓰면 놓아 준다 ─────────
const bank = {};
async function pull(url, ms) { // ms 동안 한 조각도 오지 않으면 끊는다. 느려도 오고 있으면 기다린다
  const ab = new AbortController(); let w = 0; const kick = () => { clearTimeout(w); w = setTimeout(() => ab.abort(), ms); }; kick();
  try { const r = await fetch(url, { signal: ab.signal }); if (!r.ok) throw new Error(r.status); const rd = r.body.getReader(), L = []; let n = 0; for (;;) { const q = await rd.read(); if (q.done) break; kick(); L.push(q.value); n += q.value.length; } const a = new Uint8Array(n); n = 0; for (const c of L) { a.set(c, n); n += c.length; } return a.buffer; } finally { clearTimeout(w); }
}
const within = (p, ms) => { let w; return Promise.race([p, new Promise((_, no) => { w = setTimeout(() => no(new Error('응답 없음')), ms); })]).finally(() => clearTimeout(w)); };
function need(k, url) { // 풀린 버퍼 또는 null. 음악은 32kHz 로 풀어 메모리를 아낀다. 실패하면 쉬었다가 다시 받는다
  const b = bank[k] || (bank[k] = { buf: null, t: 0, busy: false, bad: 0, at: 0 }); b.t = now(); if (b.buf || b.busy || b.t < b.at) return b.buf; b.busy = true;
  pull(DIR + url + '.ogg', /win|fail/.test(url) ? 40000 : 10000).then((a) => within(new OfflineAudioContext(2, 1, 32000).decodeAudioData(a), 15000)).then((x) => { b.buf = x; b.busy = false; b.bad = 0; }).catch(() => { b.bad++; b.busy = false; b.at = now() + Math.min(30000, 500 * 2 ** b.bad); }); return null;
}
const sweep = () => { const t = now(); keep(); for (const k in bank) if (bank[k].buf && t - bank[k].t > 90000) delete bank[k]; };

// ───────── 음악 ─────────
// 곡마다 층 목록. 같은 곡의 층은 같은 순간에 시작한다. v 크기, on·off 들리는 시간과 쉬는 시간(초)
const CUE = {
  menu: { L: ['menu'], v: 0.8 }, base: { L: ['base'], v: 0.3, on: [100, 150], off: [60, 100] }, patrol: { L: ['patrol'], v: 0.4, on: [60, 95], off: [70, 130] }, story: { L: ['story'], v: 0.62 },
  ops: { L: ['ops-a', 'ops-b'], v: 0.78, f: 1.36, on: [110, 150], off: [30, 55] }, city: { L: ['city-a', 'city-b'], v: 0.78, f: 1.36, on: [110, 150], off: [30, 55] }, horde: { L: ['horde'], v: 1.12 }, boss: { L: ['boss'], v: 1.18 },
  win: { sting: 'win', v: 0.42 }, fail: { sting: 'fail', v: 0.85 },
};
const M = { want: null, cue: null, sub: 0, live: {}, H: 0, heatT: -1e9, since: 0, rest: 0, restN: null, combatT: -1e9, bossT: -1e9, hordeT: -1e9, stingT: -1e9 };
function start(name) { // 층 버퍼가 다 있으면 튼다
  const q = CUE[name], c = core.ctx(); if (M.live[name]) return M.live[name]; const bs = q.L.map((n) => need('m:' + n, 'score/' + n)); if (bs.some((b) => !b)) return null;
  const g = c.createGain(), t = c.currentTime + 0.06; g.gain.value = 0; g.connect(core.bus.music); const L = bs.map((b, i) => { const s = c.createBufferSource(), lg = c.createGain(), f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 16000; f.Q.value = 0.3; s.buffer = b; s.loop = true; lg.gain.value = i ? 0 : 1; s.connect(f).connect(lg).connect(g); s.start(t); return { s, g: lg, f }; });
  return (M.live[name] = { g, L, out: 0 });
}
function stop(name, tau) { const e = M.live[name]; if (!e || e.out) return; e.out = now() + tau * 6000; e.v = -1; ramp(e.g.gain, 0, tau); }
function reap() { for (const k in M.live) { const e = M.live[k]; if (e.out && now() > e.out) { for (const l of e.L) { try { l.s.stop(); } catch (_) { /* */ } l.s.disconnect(); l.g.disconnect(); l.f.disconnect(); } e.g.disconnect(); delete M.live[k]; } } }
const STING = { win: 'music/win', fail: 'music/fail' };
function sting(name) { const b = need('m:' + name, STING[name]); if (!b) return false; const c = core.ctx(), s = c.createBufferSource(), g = c.createGain(); s.buffer = b; g.gain.value = CUE[name].v; s.connect(g).connect(core.bus.music); s.onended = () => { s.disconnect(); g.disconnect(); }; s.start(); M.stingT = now(); return true; }

const W = { S: null, G: null, id: '', t: 0 }; // 지금 장면
const foe = { near: 0, eng: 0, z: 0, boss: 0, big: 0 };
const keep = () => { const S = W.S; if (M.want === 'menu') need('m:menu', 'score/menu'); if (!S) return; need('m:win', STING.win); need('m:fail', STING.fail); for (const k of S.z ? ['city', 'horde', 'patrol'] : ['ops']) for (const n of CUE[k].L) need('m:' + n, 'score/' + n); }; // 이 장면에서 갑자기 필요해질 곡은 미리 받아 둔다
function look() { // 0.25초마다 둘레의 적을 센다
  const S = W.S; foe.near = foe.eng = foe.z = foe.boss = foe.big = 0; if (!S || S.state !== 'play' || !S.player) return; const p = S.player;
  for (const e of S.reds) { if (!e.alive || e.zed || e.cuffed || e.state === 'surrender') continue; const d = hyp(e.x - p.x, e.z - p.z); if (e.state === 'engage' && d < 22) foe.eng++; if (e.state !== 'idle' && d < 26) foe.near++; if (e.boss && e.state !== 'idle' && d < 26) foe.boss = 1; }
  if (S.z) for (const e of S.z.list) if (e.alive && !e.hide && e.state !== 'idle' && (e.td ?? 99) < 15) { foe.z++; if (e.kind === 'big') foe.big = 1; }
}
function cueNow() { // 어떤 곡이어야 하나: [곡, 교전 층 세기]
  const S = W.S, t = now(), w = M.want; if (!w) return [null, 0]; if (w === 'win' || w === 'fail') return [w, 0];
  if (!S) return [w === 'menu' ? 'menu' : null, 0]; const fd = S.fd; if (fd && fd.hq === 'card') return ['story', 0]; if (fd && fd.inBase) return ['base', 0]; if (w === 'menu' && !fd) return ['menu', 0];
  const world = !!S.z, pair = world ? 'city' : 'ops'; if (foe.boss || foe.big) M.bossT = t; if (foe.z >= 9 || (M.cue === 'horde' && foe.z >= 4)) M.hordeT = t;
  if (t - M.bossT < 7000) return ['boss', 1]; if (t - M.hordeT < 6000) return ['horde', 1];
  if (M.H > 0.22 || foe.eng) M.combatT = t; if (t - M.combatT < 8000) return [pair, 1];
  if (!world || foe.near || foe.z >= 3) return [pair, 0]; const ev = fd ? fd.ev.some((s) => s.state === 'open' && s.know && hyp(s.x - S.player.x, s.z - S.player.z) < 17) : S.z.phase === 'hold' || S.z.phase === 'board'; if (ev || (M.cue === pair && t - M.since < 14000)) return [pair, 0]; return ['patrol', 0];
}
function score(dt) {
  M.H *= Math.exp(-dt / 7); const [k, fight] = cueNow(), t = now();
  if (k !== M.cue) { const old = M.cue, urgent = /^(boss|horde|win|fail)$/.test(k || ''); if (k && CUE[k].sting) { if (!sting(k)) return; } else if (k && !start(k)) return; /* 다 받을 때까지는 앞 곡이 이어진다 */
    if (old) stop(old, urgent ? 0.45 : fight ? 0.35 : 1.5); M.cue = k; M.since = t; M.sub = 0; const q = k && CUE[k]; M.rest = 0; M.restN = q && q.on ? t + rnd(...q.on) * 1000 : null; }
  const q = M.cue && CUE[M.cue], e = q && q.L && start(M.cue); if (!e) return; if (e.out) { e.out = 0; }
  if (fight) { M.rest = 0; if (q.on) M.restN = t + rnd(...q.on) * 1000; } else if (M.restN && t > M.restN) { M.rest = M.rest ? 0 : 1; M.restN = t + rnd(...(M.rest ? q.off : q.on)) * 1000; } // 귀가 쉬는 시간: 음악이 비고 환경음만 남는다
  const v = M.rest ? 0 : q.v * (fight && q.f ? q.f : 1), tau = M.rest ? 3.5 : t - M.since < 3000 && !fight ? 1.6 : fight ? 0.35 : 1.4; if (Math.abs((e.v ?? -1) - v) > 0.004) { ramp(e.g.gain, v, tau); e.v = v; }
  if (e.L.length > 1) { const s = fight ? 0.68 + 0.32 * clamp(M.H * 1.3) : 0, up = s > (e.s || 0); if (Math.abs((e.s ?? 0) - s) > 0.02) { ramp(e.L[1].g.gain, s, up ? 0.22 : 1.6); ramp(e.L[0].g.gain, 1 - 0.75 * s, up ? 0.3 : 1.2); e.s = s; } ramp(e.L[1].f.frequency, fight ? 3200 + 12800 * clamp(M.H * 1.6) : 1400, fight ? 0.4 : 1.5); } // 교전이 거셀수록 층이 열린다
}

// ───────── 환경음: 바탕 ─────────
const beds = {};
function bed(name, v, lp = 16000) { // 한 녹음을 시작점을 달리해 왼쪽·오른쪽에 하나씩 깔아 넓게 만든다
  let b = beds[name]; if (!b) { if (v < 0.004) return; const f0 = name === 'room' ? 'ambience/room-tone' : 'amb/b-' + name, x = need('b:' + name, f0); if (!x) return; const c = core.ctx(), g = c.createGain(), f = c.createBiquadFilter(); g.gain.value = 0; f.type = 'lowpass'; f.Q.value = 0.3; f.frequency.value = lp; f.connect(g).connect(core.bus.amb); const ss = [-0.8, 0.8].map((p, i) => { const s = c.createBufferSource(), n = c.createStereoPanner(); s.buffer = x; s.loop = true; s.playbackRate.value = i ? 0.981 : 1; n.pan.value = p; s.connect(n).connect(f); s.start(0, x.duration * (i ? 0.47 : Math.random() * 0.3)); return s; }); b = beds[name] = { g, f, ss, v: 0, lp, dead: 0 }; }
  if (bank['b:' + name]) bank['b:' + name].t = now(); if (Math.abs(b.v - v) > 0.003) { ramp(b.g.gain, v, v > b.v ? 1.1 : 0.9); b.v = v; } if (Math.abs(b.lp - lp) > 40) { ramp(b.f.frequency, lp, 0.35); b.lp = lp; }
  if (v < 0.004) { if (!b.dead) b.dead = now() + 7000; else if (now() > b.dead) { for (const s of b.ss) { s.stop(); s.disconnect(); } b.f.disconnect(); b.g.disconnect(); delete beds[name]; } } else b.dead = 0;
}
// ───────── 물건 자리에서 나는 소리 ─────────
let spots = [], live = new Map();
const P = (k, r, v, L, o = {}) => L.map(([x, z]) => ({ k, r, v, x, z, ...o }));
const SIGNS = [[55.2, 23.4], [73.8, 23.4], [54.5, 3.4], [63.5, 3.4], [74, 3.4], [16.6, 21.4], [19.4, 51], [97.5, 23.4], [121.6, 22.4], [87.4, 27.4]], TREES = [[7.5, 27.5], [20.5, 27.5], [56.5, 27.5], [73.5, 27.5], [16.5, 37.5], [33.5, 37.5], [39.5, 18.5], [39.5, 46.5], [49.5, 14.5], [49.5, 57.5], [54.5, 43.5], [63.5, 43.5], [53.5, 55.5], [61.5, 56.5], [73.5, 38.5]], ROPES = [[138.5, 10.4], [138.5, 18.3], [138.6, 26.2], [138.5, 38.2], [138.5, 46.3], [138.6, 54.2]];
const townSpots = () => [
  ...P('ac', 8, 0.5, [[57, 3.3], [66, 3.3], [77, 3.3], [80.5, 3.3], [10, 3.3], [18, 3.3], [26, 3.3]]), // 뒷골목 실외기
  ...P('fridge', 4.5, 0.42, [[64.5, 23.4], [71.5, 23.4]]), // 음료 자판기
  ...P('wire', 6.5, 0.2, [[3.5, 37.5], [22.5, 37.5], [38.5, 37.5], [56.5, 37.5], [73.5, 37.5], [85.5, 37.5]]), // 전봇대 변압기
  ...P('buzz', 4, 0.2, [[10.5, 29.7], [24.5, 35.3], [35.9, 29.7], [52.4, 35.3], [64.5, 29.7], [78.5, 35.3], [41.8, 12.5], [47.2, 52.5], [96.5, 29.5], [110.5, 35.5], [124.5, 29.5], [135.7, 12], [135.7, 26.5], [135.7, 41], [135.7, 55]]), // 가로등
  ...P('rustle', 6.5, 0.4, TREES), ...P('cricket', 8, 0.16, [[53, 57], [64, 42], [80.5, 38.8], [5, 40]], { life: 1 }),
  ...P('radio-static', 5.5, 0.075, [[25.6, 48.6], [92.6, 42.6]], { raw: 1 }), ...P('buzz', 5, 0.2, [[35.6, 51.2]]), // 은신처와 초소: 책상 위 무전기, 무기고 등
  ...P('hull', 14, 0.4, [[146, 12], [148, 26], [148, 42]]),
];
// 방 안의 물건 소리는 자리를 따로 적지 않고 실제로 놓인 가구와 벽 장식에서 뽑는다. [소리, 들리는 거리, 크기]
const FSND = { fridge: ['fridge', 5, 0.5], fridgeB: ['fridge', 5, 0.55], fridgeG: ['fridge', 5, 0.42], coldbox: ['fridge', 4.5, 0.4], freezer: ['ac', 6.5, 0.42], cooler: ['fridge', 3.2, 0.24], vend: ['fridge', 4.5, 0.42], cafe: ['coffee', 6, 1], radioS: ['radio-static', 3.4, 0.05, { raw: 1 }] }, WSND = { clock: ['clock', 5.5, 0.6], fan: ['vent', 6, 0.4] };
const HOME = new Set([30, 31, 32, 33, 34, 8]), wallAt = ([, x, z, f]) => [x + [0, 0.3, 0, -0.3][f], z + [0.3, 0, -0.3, 0][f]];
function roomSpots(G) { // 은신처와 초소는 방이 조용하니 시계와 커피 소리가 방 끝까지 닿는다
  const L = [], put = (q, x, z) => { const r = G.roomAt(x, z); if (r && !r.outdoor) L.push({ k: q[0], r: q[1] + (r.hq ? 2.5 : 0), v: q[2] * (r.hq && q[0] === 'clock' ? 1.4 : 1), x, z, ...q[3] }); };
  for (const e of FURN) if (FSND[e[0]]) { const [x, z, w, d] = foot(e); put(FSND[e[0]], x + w / 2, z + d / 2); }
  for (const e of WALLS) if (WSND[e[0]]) put(WSND[e[0]], ...wallAt(e));
  for (const r of G.rooms) if (!r.outdoor && !r.hq && !r.corridor && r.theme != null && !HOME.has(r.theme)) put(['buzz', 5.5, 0.22], r.cx, r.cz); // 천장등: 등은 방 한가운데 달린다
  return L.concat(wallBox(G));
}
const wallBox = (G) => { const L = []; for (const [k, x, z] of G.fix || []) { const rm = G.roomAt(x, z); if (rm && rm.hq) continue; const q = k === 4 ? ['vent', 4.5, 0.26] : k === 8 ? ['buzz', 3.6, 0.16] : 0; if (q && !L.some((e) => e.k === q[0] && hyp(e.x - x, e.z - z) < 3.5)) L.push({ k: q[0], r: q[1], v: q[2], x, z }); } return L; }; // 벽 환기구와 배전함(dress.js 가 붙인 자리). 은신처는 시계·커피 소리가 앞에 오게 비워 둔다
// 실내 작전: 방에 놓인 소품의 모델을 알아보고 소리를 붙인다
const PSND = { '+rack': ['vent', 5, 0.34], '+rack2': ['vent', 6, 0.42], '+hood': ['vent', 5, 0.34], '+vitals': ['buzz', 3.6, 0.18], vintage_radio_transceiver: ['radio-static', 3.4, 0.05, { raw: 1 }], fridge: ['fridge', 5, 0.45] }, meshOf = (o) => { let g = null; if (o) o.traverse((m) => { if (!g && m.isMesh) g = m.geometry; }); return g; };
function propSpots(S, G) {
  const L = [], by = new Map(), st = STYLE[S.mission.id.replace('_h', '')], lit = st && !/safehouse|blackout/.test(S.mission.id); if (S.mission.night) return L; /* 전기가 끊긴 작전: 도는 기계가 없다 */
  for (const k in PSND) { const g = meshOf(KIT.props[k] && KIT.props[k].scene); if (g) by.set(g, PSND[k]); }
  for (const r of G.rooms) { if (r.outdoor) continue; for (const m of r.props || []) { const q = by.get(meshOf(m)); if (q) L.push({ k: q[0], r: q[1], v: q[2], x: m.position.x, z: m.position.z, ...q[3] }); } if (lit && !r.corridor && r.id % st.dark !== st.dark - 1) L.push({ k: 'buzz', r: 5.5, v: 0.24, x: r.cx, z: r.cz }); } // 켜진 천장등
  return L.concat(wallBox(G));
}
function build() { // 장면이 바뀔 때 한 번
  const S = W.S, G = W.G; spots = []; if (!S || !G) return; if (G.town) { spots = townSpots().concat(roomSpots(G)); if (S.z) for (const f of S.z.fires || []) spots.push({ k: 'fire', r: 11, v: 0.8, x: f.position.x, z: f.position.z }); loadShots(); return; }
  spots = propSpots(S, G); if (/bunker|terminal/.test(S.mission.id)) for (const e of (G.fix || []).filter((q) => q[0] === 4).filter((_, i) => i % 3 === 0)) drips.push([e[1], e[2]]); loadShots(); // 물방울은 벽 환기구 끝에서 맺힌다
}
let drips = [];
function emit(quiet) {
  const S = W.S, G = W.G, c = core.ctx(), p = S && S.player, on = new Set(); if (p && G) { const L = []; for (const e of spots) { const d = hyp(e.x - p.x, e.z - p.z); if (d < e.r) { let g = Math.pow(1 - d / e.r, 1.4) * e.v; if (e.life) g *= quiet; L.push([g, d, e]); } } L.sort((a, b) => b[0] - a[0]);
    for (const [g0, d, e] of L.slice(0, 6)) { if (g0 < 0.004) continue; const los = d < 0.8 || G.los(p.x, p.z, e.x, e.z) || G.los(p.x + 0.4, p.z, e.x + 0.4, e.z + 0.4), g = g0 * (los ? 1 : 0.42), lp = los ? 15000 - 9000 * (d / e.r) : 750, pan = clamp((e.x - p.x) / 6, -0.8, 0.8); on.add(e); let v = live.get(e);
      if (!v) { const x = e.raw ? core.buf[e.k] : need('b:' + e.k, 'amb/b-' + e.k); if (!x) continue; const s = c.createBufferSource(), f = c.createBiquadFilter(), n = c.createStereoPanner(), a = c.createGain(); s.buffer = x; s.loop = true; s.playbackRate.value = 0.95 + ((e.x * 7 + e.z * 13) % 10) / 100; f.type = 'lowpass'; f.Q.value = 0.3; f.frequency.value = lp; n.pan.value = pan; a.gain.value = 0; s.connect(f).connect(n).connect(a).connect(core.bus.amb); s.start(0, Math.random() * x.duration); v = { s, f, n, a, off: 0 }; live.set(e, v); }
      if (bank['b:' + e.k]) bank['b:' + e.k].t = now(); v.off = 0; ramp(v.a.gain, g, 0.3); ramp(v.f.frequency, lp, 0.18); ramp(v.n.pan, pan, 0.2); } }
  for (const [e, v] of live) if (!on.has(e)) { if (!v.off) { v.off = now() + 1800; ramp(v.a.gain, 0, 0.35); } else if (now() > v.off) { v.s.stop(); v.s.disconnect(); v.f.disconnect(); v.n.disconnect(); v.a.disconnect(); live.delete(e); } }
}
// ───────── 가끔 들리는 소리 ─────────
const SHOTS = ['dog-1', 'dog-2', 'dog-3', 'siren', 'bell', 'train-1', 'train-2', 'owl-1', 'owl-2', 'gull-1', 'gull-2', 'gull-3', 'rig-1', 'rig-2', 'rig-3', 'rig-4', 'sign-1', 'sign-2', 'car-1', 'car-2', 'car-3', 'heli', 'paper-1', 'paper-2', 'cup-1', 'cup-2', 'drip-1', 'drip-2', 'drip-3', 'shipbell', 'bag']; let shotsOn = false;
function loadShots() { if (shotsOn) return; shotsOn = true; loadSounds(SHOTS.map((n) => ({ name: 'amb:' + n, url: `${DIR}amb/${n}.ogg` }))); }
const N = (g, c) => Array.from({ length: c }, (_, i) => `amb:${g}-${i + 1}`);
// k 소리, e 몇 초마다, v 크기, w 장면 조건(세기 0~1), at 물건 자리(없으면 먼 곳), life 총소리가 나면 숨는 동물
const EV = [
  { k: N('dog', 3), e: [24, 60], v: 0.2, w: (z) => z.out * (1 - z.sea), life: 1 }, { k: ['amb:siren'], e: [70, 150], v: 0.1, w: (z) => z.out * (1 - 0.7 * z.sea) }, { k: ['amb:bell'], e: [200, 360], v: 0.13, w: (z) => z.out }, { k: N('train', 2), e: [120, 240], v: 0.12, w: (z) => z.out }, { k: N('car', 3), e: [28, 70], v: 0.16, w: (z) => z.out * (1 - 0.8 * z.sea) }, { k: ['amb:heli'], e: [180, 330], v: 0.13, w: (z) => z.out },
  { k: N('owl', 2), e: [20, 50], v: 0.17, w: (z) => z.park, life: 1 }, { k: N('gull', 3), e: [9, 26], v: 0.2, w: (z) => z.sea, life: 1 }, { k: ['amb:shipbell'], e: [45, 100], v: 0.13, w: (z) => z.sea },
  { k: N('rig', 4), e: [4, 11], v: 0.42, w: (z) => z.sea, at: ROPES, r: 14 }, { k: N('sign', 2), e: [7, 18], v: 0.34, w: (z) => z.out, at: SIGNS, r: 10 }, { k: ['amb:bag'], e: [14, 40], v: 0.3, w: (z) => z.out, at: [[51.4, 21.4], [69.2, 9.6], [66.5, 20.8], [28.6, 20.6], [19.4, 43.5], [68.4, 50.6], [48.7, 28.2], [4.6, 27.4]], r: 9 },
  { k: N('paper', 2), e: [8, 20], v: 0.44, w: (z) => z.base, at: [[28.5, 48.6], [29, 51.4], [93.4, 42.5]], r: 8 }, { k: N('cup', 2), e: [12, 30], v: 0.4, w: (z) => z.base, at: [[30.4, 56.5], [25.5, 55.5], [94.4, 47.5], [95.5, 49.5]], r: 8 }, { k: ['kit-cloth-3', 'kit-cloth-7', 'mag-click-2'], e: [11, 26], v: 0.26, w: (z) => z.base, at: [[35.3, 49], [98.6, 43]], r: 9 },
  { k: N('drip', 3), e: [1.6, 5], v: 0.3, w: (z) => 1 - z.base, at: MARKS.filter((m) => m[4] === 4).map((m) => [(m[0] + m[2]) / 2, (m[1] + m[3]) / 2]).concat(FURN.filter((f) => f[0] === 'sinkC').map((f) => [f[1] + 0.5, f[2] + 0.5])), r: 9, drip: 1 },
  { k: N('cup', 2), e: [26, 60], v: 0.12, w: (z) => z.lobby, at: 0 }, { k: ['x:steel-slam', 'x:shed-door'], e: [35, 80], v: 0.05, w: (z) => z.lobby }, { k: N('train', 2), e: [80, 160], v: 0.07, w: (z) => z.lobby }, { k: ['x:hull-1', 'x:hull-2', 'x:hull-3'], e: [10, 24], v: 0.16, w: (z) => z.ship },
];
function wander(dt, z, quiet) {
  const S = W.S, G = W.G, p = S && S.player; for (const e of EV) { const w = e.w(z) * (e.life ? quiet : 1); if (w < 0.15) { e.t = Math.min(e.t ?? 1e9, e.e[1]); if (e.t === undefined || e.t === 1e9) e.t = rnd(...e.e) * 0.5; continue; } if (e.t === undefined || e.t > 1e8) e.t = rnd(...e.e) * 0.6; if ((e.t -= dt) > 0) continue; e.t = rnd(...e.e);
    let v = e.v * w, lp = 0, pan = rnd(-0.85, 0.85), tail = 0.5; const at = e.drip && G && !G.town ? drips : e.at; if (at && at.length && p) { const L = at.map(([x, y]) => [hyp(x - p.x, y - p.z), x, y]).filter((a) => a[0] < e.r); if (!L.length) { e.t = 2; continue; } const [d, x, y] = pick(L), los = d < 1 || G.los(p.x, p.z, x, y); v *= Math.pow(1 - d / e.r, 1.2) * (los ? 1 : 0.45); lp = los ? 0 : 800; pan = clamp((x - p.x) / 6, -0.8, 0.8); tail = 0.12; } else if (at && at.length === 0) continue; else if (e.at) continue; else if (z.ins > 0.5 && !z.lobby) { v *= 0.4; lp = 650; }
    core.play(e.k, v, rnd(0.95, 1.05), { rev: 0, tail, pan, lp, dest: core.bus.amb }); }
}
// ───────── 장소 읽기 ─────────
const Z = { out: 0, ins: 0, sea: 0, park: 0, alley: 0, road: 0, base: 0, ship: 0, lobby: 0 };
function place() {
  const S = W.S, G = W.G; for (const k in Z) Z[k] = 0; if (!S) { Z.lobby = M.want === 'menu' ? 1 : 0; return; } const p = S.player, rm = G.roomAt(p.x, p.z); if (rm) W.rm = rm; const r = W.rm; Z.ins = r && !r.outdoor ? 1 : 0;
  if (!G.town) return; const x = p.x, z = p.z, o = 1 - Z.ins; Z.sea = smooth(112, 138, x); Z.road = Math.max(smooth(9, 3, Math.abs(z - 32)) * smooth(140, 128, x), smooth(9, 3, Math.abs(x - 44.5))); Z.park = smooth(47, 53, x) * smooth(68, 63, x) * smooth(36, 42, z); Z.alley = smooth(27, 20, z) * smooth(90, 86, x) * (1 - 0.7 * Z.road); Z.out = o; Z.base = S.fd && S.fd.inBase ? 1 : 0; Z.ship = smooth(140.5, 143.5, x); if (Z.ins) { Z.park *= 0; Z.alley *= 0; }
}
const BEDS = ['city', 'alley', 'leaf', 'rustle', 'wind', 'marina', 'hull', 'vent', 'room'];
const INNER = { safehouse: { room: 0.15, city: 0.1 }, terminal: { room: 0.17, wind: 0.13, vent: 0.08 }, ward: { room: 0.15, vent: 0.09 }, bunker: { room: 0.1, vent: 0.2 }, blackout: { room: 0.13, city: 0.13 }, device: { room: 0.12, vent: 0.16 } };
let gust = 0;
function floorNoise(t) { // 바탕 층 섞기. 바람은 천천히 일었다 잦아든다
  gust = 0.5 + 0.5 * Math.sin(t * 0.09) * Math.sin(t * 0.037 + 1.3); const T = {}, z = Z, lp = {}; const S = W.S;
  if (z.lobby) { T.wind = 0.1; T.vent = 0.12; T.city = 0.08; lp.wind = 1200; lp.vent = 1600; lp.city = 700; }
  else if (S && W.G.town) { const o = 1 - z.ins, ml = o ? 1 : 0.25, k = o ? 1 : z.base ? 0.3 : 0.42; T.city = (0.15 + 0.1 * z.road) * (1 - 0.65 * z.sea) * k; T.alley = 0.15 * z.alley; T.leaf = (0.26 * z.park + 0.02 * o * (1 - z.sea)) * (0.6 + 0.5 * gust); T.rustle = 0.3 * z.park * gust * gust; T.wind = (0.05 + 0.13 * gust + 0.07 * z.sea) * k; T.marina = 0.21 * z.sea * k * (1 - 0.4 * z.ship); T.hull = z.ship * (z.ins ? 0.15 : 0.06); T.room = z.ins * (z.base ? 0.07 : 0.14); lp.leaf = 7500; lp.rustle = 8000; lp.city = 2000 * ml; lp.wind = 1500 * ml; lp.marina = 7000 * (o ? 1 : 0.08); lp.alley = 3200; }
  else if (S && S.mission) { Object.assign(T, INNER[S.mission.id.replace('_h', '')] || { room: 0.15, vent: 0.1 }); lp.city = 520; lp.wind = 900; lp.vent = 2400; if (!z.ins) { T.city = 0.18; T.wind = 0.12; lp.city = 2000; lp.wind = 1500; T.room = 0.05; } }
  const calm = M.rest || !M.cue ? 1.25 : 1; for (const n of BEDS) bed(n, A.on ? Math.min(1, (T[n] || 0) * calm) : 0, lp[n]);
}

// ───────── 물러나기: 총성·무전의 실제 크기를 재서 음악과 환경음을 낮춘다 ─────────
const A = { on: false, gun: 0, vo: 0, hush: 0, shotT: -1e9, bark: 0 }, tmp = new Float32Array(2048); /* 50ms 마다 재므로 43ms 를 한꺼번에 본다. 짧게 보면 연사의 틈에 걸려 총소리를 놓친다 */
const rms = (an) => { an.getFloatTimeDomainData(tmp); let s = 0; for (let i = 0; i < 2048; i += 2) s += tmp[i] * tmp[i]; return Math.sqrt(s / 1024); };
function duck(dt) {
  const b = core.bus, g = rms(b.gunA), v = core.talking() ? 1 : 0; A.gun = Math.max(g, A.gun * Math.exp(-dt / 0.3)); A.vo += (v - A.vo) * (v > A.vo ? 0.5 : 0.12); const k = smooth(0.02, 0.2, A.gun); if (k > 0.3) { A.shotT = now(); A.hush = Math.min(1, A.hush + dt * 2.4 * k); } else A.hush *= Math.exp(-dt / 4); // hush: 총소리 뒤에는 귀가 돌아오는 데 시간이 걸린다
  const m = Math.max(0.5, (1 - 0.34 * k) * (1 - 0.32 * A.vo)), a = Math.max(0.22, (1 - 0.6 * k) * (1 - 0.42 * A.vo) * (1 - 0.45 * A.hush)); A.m = m; A.a = a; ramp(b.musD.gain, m, m < (A.lm ?? 1) ? 0.03 : 0.28); ramp(b.ambD.gain, a, a < (A.la ?? 1) ? 0.02 : 0.5); A.lm = m; A.la = a;
}

// ───────── 박자 ─────────
let n = 0, last = 0, errs = 0;
function tick() {
  if (!core.ready()) return; const t = now(), dt = Math.min(0.5, (t - last) / 1000 || 0.05); last = t; if (core.held()) return;
  try { duck(dt); n++; if (n % 2 === 0) { if (n % 4 === 0) look(); place(); score(dt * 2); reap(); const q = smooth(5000, 14000, t - A.shotT); if (A.on) { emit(q); if (n % 4 === 0) wander(dt * 4, Z, q); } else emit(0); if (n % 6 === 0) floorNoise(t / 1000); if (n % 200 === 0) sweep(); } } catch (e) { if (errs++ < 5) console.warn('소리 감독', e); }
}
setInterval(tick, 50);
if (typeof window !== 'undefined') window.__atm = { M, A, Z, W, foe, beds, bank, get live() { return live; }, get spots() { return spots; } };

export const music = {
  warm() { need('m:menu', 'score/menu'); }, // 첫 로딩 때 준비실 곡을 미리 받아 풀어 둔다
  set(name) { M.want = name || null; if (CUE[name] && CUE[name].sting && M.cue === name) M.cue = null; if (name === 'tension' || name === 'menu') { need('m:win', STING.win); need('m:fail', STING.fail); } },
  heat() { M.heatT = now(); M.H = Math.min(1, M.H + 0.09); }, // 교전 발생
  tick(S, G) { if (!S) return; if (W.S !== S) { W.S = S; W.G = G; W.rm = null; keep(); drips = []; M.H = 0; M.combatT = M.bossT = M.hordeT = -1e9; for (const e of EV) e.t = undefined; build(); } },
  ambience(on) { A.on = !!on; if (!on) { W.S = W.G = null; spots = []; } },
  debug: () => ({ want: M.want, cue: M.cue, H: +M.H.toFixed(2), rest: M.rest, live: Object.keys(M.live), beds: Object.fromEntries(Object.entries(beds).map(([k, b]) => [k, +b.v.toFixed(2)])), spots: [...live.keys()].map((e) => e.k), duck: [A.m, A.a].map((v) => +(v ?? 1).toFixed(2)), foe: { ...foe }, z: Object.fromEntries(Object.entries(Z).filter(([, v]) => v > 0.01).map(([k, v]) => [k, +v.toFixed(2)])) }),
};
