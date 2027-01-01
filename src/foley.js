// 손끝의 소리: 내 총(타격·노리쇠·공간 꼬리), 장비와 발소리(머리 둘레의 제자리에서), 맞힌 소리, 고요할 때 살아나는 음량.
// audio.js 가 끝에서 installFoley 로 넘겨주는 재생기를 그대로 쓴다. 새 녹음이 아직 안 왔으면 원래 소리가 난다
import { PUN, installPick } from './pickup.js';
import { FIRST, GSND, SOUND_SPEED, count, distOf, kindOf, mixOf, soundOf, supOf } from './gunmix.js';
const R = Math.random, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const FO = { 'fs-puddle': 6, 'fs-wet': 8, 'fs-grass': 8, 'fs-leaf': 7, 'fs-deck': 8, 'br-wood': 5, 'br-deck': 5, 'br-wet': 5, 'mg-out-r': 2, 'mg-in-r': 2, 'mg-out-k': 2, 'mg-in-k': 2, 'mg-out-p': 2, 'mg-in-p': 2, 'mg-out-s': 2, 'mg-in-s': 2, 'mg-tap': 3, sel: 3, 'bl-back': 2, 'bl-fwd': 2, 'bl-fwd-p': 1, grip: 4, cloth: 6, vel: 4, zip: 3, buck: 5, rum: 4, 'pk-mag': 2, 'pk-shell': 2, 'pk-cash': 2, 'pk-metal': 2, 'pk-elec': 2, 'pk-tool': 2, 'pk-paper': 2, 'pk-armor': 2, 'pk-helm': 1, 'pk-med': 2, 'pk-pill': 2, 'pk-gun': 2, 'pk-nade': 1, 'pill-open': 1, band: 3, 'hit-flesh': 5, 'hit-plate': 4, 'hit-helm': 4, 'hit-zed': 5, 'hit-kill': 4, ...PUN };
const OWN = { ...Object.fromEntries(FIRST.filter((g) => g !== 'mp7').flatMap((g) => [['own-' + g, count.own], ['bod-' + g, count.bod]])), ...Object.fromEntries(FIRST.filter((g) => GSND[g][5]).map((g) => ['cyc-' + g, count.cyc])), ...Object.fromEntries(['r', 'k', 'd', 'p', 'm', 's'].map((c) => ['own-sup' + c, count.sup])), ...Object.fromEntries(['in', 'out', 'hb', 'al'].flatMap((e) => ['r', 'p', 's'].map((c) => [`tail-${e}-${c}`, { in: 2, out: 4, hb: 3, al: count.al }[e]]))), ...Object.fromEntries(['r', 'p', 's', 'd'].flatMap((c) => [['sub-' + c, count.sub], ['far30-' + c, count.far], ['far60-' + c, count.far]])) };
const list = (g, n) => Array.from({ length: n }, (_, i) => `${g}-${i + 1}`), F = {}; for (const g in FO) F[g] = list('f:' + g, FO[g]); for (const g in OWN) F[g] = list('f:' + g, OWN[g]); for (const g in GSND) { F['own-' + g] = list('f:own-' + g, count.own); F['bod-' + g] = list('f:bod-' + g, count.bod); F['cyc-' + g] = list('f:cyc-' + g, count.cyc); }
export const foleyList = (B) => [...Object.keys(OWN).flatMap((g) => list(g, OWN[g]).map((n) => ({ name: 'f:' + n, url: `${B}audio/own/${n}.ogg` }))), ...Object.keys(FO).flatMap((g) => list(g, FO[g]).map((n) => ({ name: 'f:' + n, url: `${B}audio/fo/${n}.ogg` })))];

const ROOM = { in: { k: 'in', tail: 0.75, body: 1, lp: 1900, rec: 0.2, rev: 0.05, sub: 1, let: 0.09 }, al: { k: 'al', tail: 1, body: 1.15, lp: 3000, rec: 0.17, rev: 0, sub: 1.2, let: 0.28 }, out: { k: 'out', tail: 1.15, body: 1.35, lp: 3600, rec: 0.15, rev: 0, sub: 1.4, let: 0.5 }, hb: { k: 'hb', tail: 1.15, body: 1.35, lp: 3600, rec: 0.15, rev: 0, sub: 1.4, let: 0.6 } }; // 실내 · 골목 · 바깥 · 항구
// 머리를 가운데 둔 자리(오른쪽 x, 위 y, 뒤 z, 단위 m)
const SEAT = { footL: [-0.24, -1.4, -0.1], footR: [0.24, -1.4, -0.1], gun: [0.3, -0.3, -0.42], mag: [-0.12, -0.42, -0.42], belt: [-0.42, -0.72, -0.06], vestL: [-0.3, -0.4, -0.12], vestR: [0.3, -0.4, -0.12], bag: [0.22, -0.22, 0.4], hand: [0.05, -0.4, -0.4] };

// 부드러운 천장: 0.6 까지는 손대지 않고 1.25 를 넘지 않는다
export const ceil = (x) => { const a = Math.abs(x); return a < 0.6 ? x : Math.sign(x) * (0.6 + 0.65 * Math.tanh((a - 0.6) / 0.65)); };

export function installFoley(A) {
  const { sfx, play, has, SS, ac } = A, safe = A.safe, O = { ...sfx }; let N = null, room = ROOM.in, big = 0, last = null, cnt = 0, lastT = -9, tailG = null, tailS = null, tailV = null, bodG = null, bodS = null, bodV = null, mateT = -9, farT = -9, live = 0, foot = 0;
  const ready = () => has('f:own-mk18-1') && has('f:hit-kill-4');
  const lane = (g, a, v, tc) => { g.cancelScheduledValues(a); g.setTargetAtTime(v, a, tc); };
  // 소리 길: 세상(master) → 먹먹함(world) → 귀(deaf). 내 총은 세상 압축기를 거치지 않는다. 마지막에 넘침 방지 한 겹
  function net() {
    if (N) return N; const c = ac(), n = A.nodes(), G = (v, to) => { const g = c.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }, world = c.createBiquadFilter(); world.type = 'lowpass'; world.frequency.value = 20000; world.Q.value = 0.2; world.connect(n.deaf);
    n.duckG.disconnect(); n.duckG.connect(world); const lim = c.createDynamicsCompressor(); lim.threshold.value = -2.5; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.001; lim.release.value = 0.07; const trim = G(0.85), clip = c.createWaveShaper(), cc = new Float32Array(4097); for (let i = 0; i < 4097; i++) { const x = i / 2048 - 1, a = Math.abs(x); cc[i] = Math.sign(x) * (a < 0.7 ? a : 0.7 + 0.18 * Math.tanh((a - 0.7) / 0.18)); } clip.curve = cc; n.out.disconnect(); n.out.connect(lim).connect(trim).connect(clip).connect(c.destination); // 0.85: 압축기가 스스로 올리는 만큼 되돌린다. clip: 어떤 때에도 0.88(-1.1dBFS)을 넘지 않는다
    const vc = c.createDynamicsCompressor(); vc.threshold.value = -16; vc.ratio.value = 5; vc.attack.value = 0.002; vc.release.value = 0.18; n.voG.disconnect(); n.voG.connect(vc).connect(n.deaf); // 대원 음성은 총성에 눌리지 않는다
    // 내 총: 녹음에서 이미 고르게 다듬어 두었으므로 세게 눌러 담지 않는다. 0.6 까지는 그대로 지나가고 그 위만 부드럽게 눕힌다
    const sat = c.createWaveShaper(), cv = new Float32Array(4097); for (let i = 0; i < 4097; i++) cv[i] = ceil(3 * (i / 2048 - 1)); sat.curve = cv; sat.oversample = '2x'; const talk = c.createBiquadFilter(); talk.type = 'peaking'; talk.frequency.value = 1900; talk.Q.value = 0.55; talk.gain.value = 0; sat.connect(talk).connect(n.deaf); /* talk: 대원이 말하는 동안 총성의 말소리 음역만 비켜 준다 */
    const strike = G(1), pre = G(1 / 3, sat); strike.connect(pre); strike.connect(G(0.75, n.gunA)); /* 내 총은 gun 버스를 거치지 않으므로 음악·환경음을 물리는 분석기에 따로 알려 준다 */ const air = c.createBiquadFilter(); air.type = 'highshelf'; air.frequency.value = 2200; air.gain.value = 3.5; air.connect(strike); const own = G(1.68, air); // 꼬리는 이 길로
    const near = G(1.4, world), soft = c.createBiquadFilter(); soft.type = 'highshelf'; soft.frequency.value = 6500; soft.gain.value = -2; soft.connect(near); const rs = G(room.rev, n.rev); near.connect(rs); const hits = G(1.5, n.deaf), seat = {};
    for (const k in SEAT) { const p = c.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'linear'; p.rolloffFactor = 0; const [x, y, z] = SEAT[k]; if (p.positionX) { p.positionX.value = x; p.positionY.value = y; p.positionZ.value = z; } else p.setPosition(x, y, z); p.connect(soft); seat[k] = p; }
    const mate = G(0.52, n.gun); /* 남의 총만 한 걸음 뒤. 폭발·섬광탄은 gun 으로 곧장 간다 */ N = { c, strike, mate, talk, own, near, soft, rs, hits, seat, world, duck: n.duckG, gun: n.gun }; lane(near.gain, c.currentTime + 1, 1.8, 3); return N;
  }
  // 자동 음량: 큰 소리가 나면 작은 소리가 바로 물러나고, 고요가 이어지면 천천히 앞으로 나온다
  function loud(k, late = 0) { const n = net(), t = n.c.currentTime + late, g = n.near.gain; if (t - (n.ldT || -9) < 0.05 && k <= n.ldK) return; n.ldT = t; n.ldK = k; g.cancelScheduledValues(t); g.setTargetAtTime(1.4 - 0.85 * k, t, 0.012); g.setTargetAtTime(1.4, t + 0.35 + 0.35 * k, 0.8); g.setTargetAtTime(1.8, t + 6, 3.5); }
  const calm = (p) => (N ? Math.pow(Math.min(1, 1.4 / N.near.gain.value), p) : 1); // 크게 나는 손발 소리는 고요할 때도 더 커지지 않는다
  // 총성 직후의 짧은 먹먹함: 세상 소리만 잠깐 어두워졌다가 돌아온다
  function stun(lp, k, rec) { const n = net(), t = n.c.currentTime, f = n.world.frequency, g = n.duck.gain; f.cancelScheduledValues(t); f.setTargetAtTime(lp, t, 0.004); f.setTargetAtTime(20000, t + 0.07, rec * 1.5); g.cancelScheduledValues(t); g.setTargetAtTime(k, t, 0.004); g.setTargetAtTime(1, t + 0.07, rec); }
  function P(names, vol, rate = 1, seat = 'hand', o = {}) { // 내 몸 가까이의 소리
    if (live > 20) return null; const n = net(), s = play(names, vol * (A.voiceOn() ? 0.72 : 1), rate, { rev: 0, dest: seat ? n.seat[seat] : n.soft, ...o }); if (s) { live++; s.onended = () => { live--; }; } return s;
  }
  const at = (ms, f) => setTimeout(() => { try { f(); } catch (e) { /* 소리 하나 빠져도 그만 */ } }, ms), any = (o) => o[(R() * o.length) | 0];
  const own = (o, vol) => ready() && !o.lp && !o.pan && (vol > 0.45 || !('pan' in o));

  sfx.place = safe((k, size = 0) => { const r = ROOM[k] || ROOM.in; big = size; if (r === room || !N) { room = r; return; } room = r; lane(N.rs.gain, N.c.currentTime, r.rev, 0.2); });
  // 남이 쏜 총도 바깥에서는 건물 사이로 울린다. 멀수록 첫 소리보다 울림이 크게 들리고 둔해진다. 여럿이 한꺼번에 쏘면 솎아 낸다
  function roll(w, vol, o, n, t) {
    if (room === ROOM.in || supOf(w) || t - farT < 0.14) return; farT = t; const q = soundOf(w, A.hasGun), c = q.tail, m = mixOf(o.d ?? distOf(vol, o));
    const d = o.d ?? 20; if (!A.voices.admit(t, d, 1, true)) return;
    const s = play(F[`tail-${room.k}-${c}`], (0.2 + 0.32 * vol) * m.tail * (o.muffled ? 0.6 : 1), 0.94 + R() * 0.08, { dest: n.mate, delay: m.delay, rev: 0, exact: true, pan: (o.pan || 0) * 0.6, lp: (o.muffled ? 1100 : 1700) + vol * 5000 }); if (s) A.voices.add(t, d, m.delay + 1.5, { hit: t + m.delay, cut: () => { const e = n.c.currentTime; try { s.g.gain.cancelScheduledValues(e); s.g.gain.setTargetAtTime(0, e, 0.04); s.stop(e + 0.2); } catch (q) { /* 이미 끝난 울림 */ } } });
  }
  sfx.shot = safe((w, vol = 1, o = {}) => {
    if (!o.own || !ready()) { if (ready()) { const n = net(), t = n.c.currentTime, d = distOf(vol, o), late = o.own ? 0 : d / SOUND_SPEED; if (vol > 0.45 && !supOf(w)) loud(vol * 0.7 * (o.muffled ? 0.4 : 1), late); if (t - lastT < 0.12) vol *= 0.8; if (!o.own) { o = { ...o, d, bus: n.mate }; roll(w, vol, o, n, t); } } return O.shot(w, vol, o); }
    const n = net(), c = n.c, t = c.currentTime, sup = supOf(w), q = soundOf(w, A.hasGun), cls = q.k, heavy = cls === 's' || cls === 'd' || cls === 'l', gap = t - lastT; cnt = last === w.id && gap < 0.24 ? cnt + 1 : 0; last = w.id; lastT = t; pellets = !!w.pellets; if (!q.own) A.needGun(w.id);
    const lv = cnt ? 0.88 + R() * 0.1 : 1, want = sup ? 3 : 5; /* 앞 발의 몸통과 울림은 곧 비켜 주므로 자리도 일찍 내놓는다 */ if (bodV) bodV.end = Math.min(bodV.end, t + 0.06); if (tailV && cnt) tailV.end = Math.min(tailV.end, t + 0.35); A.voices.admit(t, 0, want); const go = (names, g, rate, x, hold) => { const s = g > 0 && play(names, g, rate, { rev: 0, exact: true, ...x }); if (s) s.v = A.voices.add(t, 0, hold); return s; };
    const h = c.createBiquadFilter(); h.type = 'highshelf'; h.frequency.value = 3200; h.gain.value = cnt ? R() * 2 - 1 : 0; h.connect(n.strike); // 연사 때 발마다 밝기·높이·세기가 조금씩 다르다
    go(sup ? F['own-sup' + q.sup] : F['own-' + q.id], lv * (sup ? q.sg : q.a), 1 + (R() - 0.5) * 0.03, { dest: h }, 0.22);
    if (bodG) { bodG.gain.setTargetAtTime(0, t, 0.012); if (bodS) try { bodS.stop(t + 0.06); } catch (e) { /* 이미 끝난 몸통 */ } } bodS = bodV = null; /* 연사 때 앞 발의 몸통은 비켜 주어 발마다 또렷하다 */ if (!sup) { const bg = c.createGain(); bg.connect(h); bodG = bg; n.talk.gain.setTargetAtTime(A.voiceOn() ? -7 : 0, t, 0.02); bodS = go(F['bod-' + q.id], q.b * lv * room.body * (cnt ? 0.9 : 1), 1 + (R() - 0.5) * 0.04, { dest: bg }, 0.5); bodV = bodS ? bodS.v : null; } else bodG = null;
    if (!sup) go(F['sub-' + q.sub], room.sub * q.s * lv * (cnt ? 0.7 : 1), 1 + (R() - 0.5) * 0.05, { dest: n.strike }, 0.16); // 가슴을 치는 저역
    if (q.c) go(F['cyc-' + q.id], (sup ? q.sc : q.c * (cnt ? 0.85 : 1)) * (0.85 + R() * 0.3), 0.97 + R() * 0.06, { dest: n.strike, pan: 0.18 }, 0.16);
    if (tailS) try { tailS.stop(t + (cnt ? 0.35 : room.let * 6)); } catch (e) { /* 이미 끝난 울림 */ } if (tailG) tailG.gain.setTargetAtTime(0, t, cnt ? (room === ROOM.in ? 0.035 : 0.075) : room.let); const tg = c.createGain(); tg.gain.value = 1; tg.connect(n.own); tailG = tg; const key = room.k;
    tailS = go(F[`tail-${key}-${q.tail}`], room.tail * (key === 'in' ? q.t : q.to) * (sup ? 0.06 : cnt ? 0.8 : 1), (key === 'in' && big ? 0.8 : 1) * (0.97 + R() * 0.06) * (cls === 'd' || cls === 'g' ? 0.95 : 1), { dest: tg }, 1.2); tailV = tailS ? tailS.v : null;
    loud(sup ? 0.45 : 1); if (sup) stun(9000, 0.88, 0.1); else stun(heavy ? room.lp * 0.6 : room.lp, heavy ? 0.38 : 0.55, heavy ? room.rec * 1.5 : room.rec);
  });
  for (const k of ['boom', 'bang']) sfx[k] = safe((o = {}) => { if (ready()) loud(clamp(1.1 - (o.d ?? 5) / 30, 0.2, 1)); O[k](o); });

  // ── 총 다루기 ──
  const KIND = { pp19: 'k', svd: 'k', ak: 'k', ak74m: 'k', ak105: 'k', ak12: 'k', aksu: 'k', g19: 'p', mp7: 's', mpx: 's', uzi: 's' };
  sfx.foley = safe((n, wid, vol = 0.6, o = {}) => {
    if (!own(o, vol)) return O.foley(n, wid, vol, o); const k = KIND[wid] || (wid ? { m: 's', p: 'p' }[kindOf({ id: wid })] : 0) || 'r', v = vol * 0.95 * calm(0.8);
    if (n === 'magout' || n === 'magdrop') { P(F['mg-out-' + k], v, 1, 'mag'); at(60, () => P(F.grip, v * 0.5, 1, 'mag')); }
    else if (n === 'magin') { P(F.grip, v * 0.4, 1.05, 'mag'); P(F['mg-in-' + k], v * 1.1, 1, 'mag'); }
    else if (wid === 'spr4' && /^(bup|bback|bfwd|bdown)$/.test(n) && has('f:blt-spr4-1')) P([`f:blt-spr4-${{ bup: 1, bback: 2, bfwd: 3, bdown: 4 }[n]}`], v, 1, 'gun'); // 볼트 네 박자: 들기, 당기기, 밀기, 내리기
    else if (n === 'tap') P(F['mg-tap'], v * 0.95, 1, 'mag');
    else if (n === 'bback') P(F['bl-back'], v, k === 'k' ? 0.85 : k === 'p' ? 1.12 : k === 's' ? 1.08 : 1, 'gun'); else if (n === 'bfwd') P(k === 'p' ? F['bl-fwd-p'] : F['bl-fwd'], v * 1.1, k === 'k' ? 0.85 : k === 's' ? 1.08 : 1, 'gun');
    else if (n === 'sback') P(['act-s-back-1'], v * 0.5, 1, 'gun'); else if (n === 'sfwd') P(['act-s-fwd-1'], v * 0.55, 1, 'gun'); else if (n === 'shell') { P(SS('act-shell', 5), v * 0.55, 1, 'mag'); P(F.grip, v * 0.3, 1.1, 'mag'); }
    else if (n === 'grab') { if (R() < 0.55) P(F.vel, v * 0.55, 1, 'belt'); else P(F.buck, v * 0.5, 1, 'belt'); P(F.cloth, v * 0.6, 1, 'belt'); at(110, () => P(F.grip, v * 0.5, 1, 'belt')); }
    else if (n === 'stash') { P(F.cloth, v * 0.7, 0.95, 'belt'); at(90, () => P(F.buck, v * 0.5, 0.95, 'belt')); }
    else if (n === 'draw') { P(F['pk-gun'], v * 0.7, 1.08, 'gun'); P(F.grip, v * 0.5, 1, 'hand'); at(230, () => P(F.sel, v * 0.8, 1, 'gun')); } else if (n === 'stow') { P(F['pk-gun'], v * 0.7, 0.9, 'gun'); at(120, () => P(F.buck, v * 0.45, 0.9, 'vestR')); }
    else if (n === 'sel') P(F.sel, v, 1, 'gun'); else O.foley(n, wid, vol, o);
  });
  const mates = (o) => 'pan' in o && (!!o.pan || !!o.lp);
  sfx.kit = safe((n, vol = 0.15, o = {}) => {
    if (!ready() || mates(o)) return O.kit(n, vol, o); const v = vol * 1.5, L = R() < 0.5 ? 'vestL' : 'vestR', Q = L === 'vestL' ? 'vestR' : 'vestL';
    if (n === 'turn') { P(SS('kit-cloth', 10), v * 0.75, 1.03, L); if (R() < 0.45) at(40, () => P(F.cloth, v * 0.6, 1, Q)); if (R() < 0.3) at(70, () => P(F.buck, v * 0.4, 1, Q)); }
    else if (n === 'kneel') { P(SS('kit-equip', 3), v * 0.55, 0.9, 'bag'); P(F.cloth, v * 0.9, 0.9, L); at(90, () => P(F.buck, v * 0.5, 0.9, Q)); at(140, () => P(SS('kit-cloth', 10), v * 0.6, 0.85, 'footR')); }
    else if (n === 'stop') { P(F.cloth, v * 0.8, 1, L); P(SS('kit-clip', 10), v * 0.55, 0.9, Q); at(60, () => P(SS('kit-cloth', 10), v * 0.6, 0.95, 'bag')); }
    else if (n === 'pouch') { P(any([F.vel, F.vel, F.zip]), v * 0.6, 1, 'belt'); at(130, () => P(F.rum, v * 0.75, 1, 'belt')); }
    else if (n === 'med') { P(F.vel, v * 0.6, 1, 'belt'); at(170, () => P(F.zip, v * 0.7, 1, 'hand')); at(420, () => P(F.rum, v * 0.7, 1.05, 'hand')); }
    else if (n === 'band') { P(F.band, v * 1.1, 1, 'hand'); at(330, () => P(F.band, v * 0.8, 0.94, 'vestL')); }
    else P(SS('kit-cloth', 10), v * 0.5, 1, L);
  });
  // ── 줍기: 물건마다 손에 잡히는 소리가 다르고, 뒤이어 가방에 넣는다
  const PK = { gun: 'pk-gun', med: 'pk-med', pill: 'pk-pill', cash: 'pk-cash', watch: 'pk-metal', gold: 'pk-metal', chip: 'pk-elec', data: 'pk-elec', tool: 'pk-tool', note: 'pk-paper', plate: 'pk-armor', ar: 'pk-armor', hd: 'pk-helm', gl: 'cloth', bt: 'pk-armor', kn: 'pk-armor', fl: 'pk-nade', fr: 'pk-nade', ch: 'pk-tool', p: 'pk-elec', am: 'pk-mag' };
  sfx.pick = safe((key = '', vol = 0.4) => {
    if (!ready()) { O.kit('pouch', 0.35); O.foley('grab', null, 0.35); return; } const [a, b] = key.split(':'), g = a === 'am' && b === 'shot' ? 'pk-shell' : PK[a] || 'rum'; P(F.grip, vol * 0.55, 1, 'hand'); at(35, () => P(F[g], vol * 1.15, a === 'fr' ? 0.9 : 1, 'hand')); at(330, () => P(a === 'gun' ? F.buck : any([F.rum, F.cloth, F.zip]), vol * 0.7, 1, 'bag'));
  });
  sfx.stow = safe((vol = 0.35) => { if (!ready()) return O.kit('pouch', vol); P(F.rum, vol, 1, 'bag'); at(180, () => P(F.cloth, vol * 0.7, 1, 'bag')); });

  installPick({ sfx, old: { pick: sfx.pick, kit: sfx.kit, attach: O.attach }, safe, play, has, net, voiceOn: A.voiceOn, F, R }); // 물건마다 다른 습득 소리(pickup.js). 새 녹음이 오기 전에는 위의 소리가 난다

  // ── 발소리 ── 새로 녹음한 바닥은 묶음 하나, 원래 바닥은 걷기·뛰기 묶음
  const FL = { puddle: ['fs-puddle', 1.5], wet: ['fs-wet', 1.35], grass: ['fs-grass', 1.05], leaf: ['fs-leaf', 1.2], metal: ['fs-deck', 1.5] }, BK = { concrete: ['con', 1], wood: ['wood', 0.85], tile: ['tile', 1.2], carpet: ['carpet', 1] };
  const base = (s) => (s === 'grass' || s === 'leaf' ? 'carpet' : FL[s] ? 'concrete' : s);
  sfx.step = safe((vol = 0.12, surf = 'concrete', o = {}) => {
    if (!ready()) return O.step(vol, base(surf), o); const n = FL[surf], run = o.run > 0.55;
    if (!o.own) { if (!n || o.scuff) return O.step(vol, base(surf), o); play(F[n[0]], vol * n[1] * 1.3 * (0.88 + R() * 0.24), run ? 1.04 : 0.97, { rev: surf === 'metal' ? 0.2 : 0.06, lp: o.lp, pan: o.pan }); if (o.kit) O.kit('turn', vol * 0.4 * o.kit, { lp: o.lp, pan: o.pan || 0.01 }); return; }
    foot = o.foot ? (o.foot === 'L' ? 0 : 1) : 1 - foot; const S = foot ? 'footR' : 'footL', near = foot ? 'vestR' : 'vestL', v = 0.8 * vol * (run ? calm(1) : 1) * (0.88 + R() * 0.24);
    if (o.scuff) { P(n ? F[n[0]] : SS('st-scuff', 6), v * (n ? 0.45 : 0.9), 1, S); if (o.kit) P(SS('kit-cloth', 10), v * 0.6, 1, near); return; }
    if (n) P(F[n[0]], v * n[1], run ? 1.04 : 0.97, S); else { const [k, g] = BK[surf] || BK.concrete; P(SS(`st-${k}-${run ? 'r' : 'w'}`, k === 'carpet' && run ? 6 : 8), v * g * (run ? 0.75 : 1), 0.97, S); if (o.grit > 0.05 && k !== 'carpet') P(SS('st-grit', 8), v * o.grit, 1, S); }
    if (!o.kit) return; at(30 + R() * 40, () => P(R() < 0.35 ? F.cloth : SS('kit-cloth', 10), v * (run ? 0.75 : 0.5), run ? 1.06 : 0.95, near)); if (R() < (run ? 0.6 : 0.22)) at(20 + R() * 90, () => P(R() < 0.4 ? F.buck : SS('kit-clip', 10), v * (run ? 0.55 : 0.3), 0.92, foot ? 'vestL' : 'bag'));
  });
  // ── 탄피 ──
  sfx.tink = safe((vol, kind, surf, i, pan = 0) => {
    if (!ready()) return O.tink(vol, kind, base(surf), i, pan); const n = net(), r = kind === 'pistol' ? 1.1 : 1, X = (l, v, q, lp) => play(l, v * 1.5, q, { dest: n.soft, pan, lp: lp || 7000, rev: 0 }); // 놋쇠의 귀 따가운 윗소리는 깎는다
    if (kind === 'hull' || surf === 'carpet' || surf === 'grass' || surf === 'leaf') { if (i !== 1) X(['casing-soft-1', 'casing-soft-2', 'casing-soft-3'], vol * (kind === 'hull' ? 0.45 : 0.22), kind === 'hull' ? 1 : 1.5); if (surf === 'leaf' && i === 0) X(F['fs-leaf'], vol * 0.25, 1.5); return; }
    if (i === 1) return; const g = surf === 'wood' ? 'br-wood' : surf === 'metal' ? 'br-deck' : surf === 'puddle' ? 'br-wet' : null; if (g && i === 0) X(F[g], vol * (surf === 'wood' ? 0.65 : 1), r); else X(SS(i ? 'br-tick' : 'br-drop', i ? 10 : 8), vol * 0.75, r * (surf === 'tile' ? 1.06 : 1), surf === 'wood' || surf === 'wet' ? 5000 : 7000);
  });
  sfx.brass = safe((n, vol, surf, o = {}) => O.brass(n, vol, base(surf), o));
  sfx.fall = safe((vol = 0.5, o = {}, surf) => { O.fall(vol, o, base(surf || 'concrete')); if (ready() && FL[surf]) play(F[FL[surf][0]], vol * 0.9, 0.7, { rev: 0.1, pan: o.pan, lp: o.los === false ? 700 : 0 }); });

  // ── 맞힌 소리: 같은 순간에 온 신호(명중·방탄판·급소·처치)를 모아 하나로 낸다
  let q = null, pellets = false;
  const flush = () => { const h = q; q = null; if (!h) return; try {
    const mine = h.p == null ? null : h.m, same = (x) => mine && (x === mine || (x.o.d === mine.o.d && x.o.pan === mine.o.pan)); let left = 4; for (const x of h.hits) if (!same(x) && left-- > 0) { O.hit(x.v, x.o); if (x.plate) O.fx('plate', x.plate); } // 남이 맞힌 것은 원래 소리로 모두 낸다
    if (h.p == null) return; const zed = mine && mine.o.zed, plate = mine && h.hits.some((x) => same(x) && x.plate);
    const kill = h.p > 1.1, head = !pellets && h.p === 1, kind = zed ? 'zed' : plate ? (head ? 'helm' : 'plate') : 'flesh', n = net(), d = 38 + R() * 10; // 총성의 첫 타격이 지나간 틈에 들어온다
    at(d, () => play(F['hit-' + kind], (kind === 'plate' || kind === 'helm' ? 0.62 : 0.6) * (head || kill ? 1.15 : 0.9), (zed ? 0.94 : 0.97) + R() * 0.07, { dest: n.hits, rev: 0, exact: true }));
    if (head && kind === 'flesh') at(d + 4, () => play(F['hit-kill'], 0.3, 1.35, { dest: n.hits, rev: 0 })); if (kill) at(d + 26, () => play(F['hit-kill'], zed ? 0.62 : 0.78, zed ? 0.92 : 1, { dest: n.hits, rev: 0, exact: true }));
  } catch (e) { /* */ } };
  const Q = () => { if (!q) { q = { hits: [] }; queueMicrotask(flush); } return q; };
  sfx.hit = safe((vol = 0.6, o = {}) => { if (!ready()) return O.hit(vol, o); if (!('pan' in o)) { loud(0.6); return O.hit(vol, o); } /* 내가 맞은 소리는 모으지 않고 바로 낸다 */ Q().hits.push({ v: vol, o }); });
  sfx.punch = safe((k = 1) => { if (!ready()) return O.punch(k); const h = Q(); h.p = Math.max(h.p || 0, k); h.m = h.hits[h.hits.length - 1] || null; });
  sfx.fx = safe((n, o = {}) => {
    if (!ready()) return O.fx(n, o); if (n === 'plate' && o.h && q && q.hits.length) { q.hits[q.hits.length - 1].plate = o; return; }
    if (n === 'pills' && !o.h) { P(F['pill-open'], 0.5, 1, 'hand'); at(420, () => P(F.grip, 0.2, 1.1, 'hand')); return; }
    if (n === 'dry') { P(F.sel, 0.55, 0.82, 'gun'); P(['mag-click-2'], 0.2, 1.9, 'gun'); return; }
    O.fx(n, o);
  });
  sfx.near = () => ({ live, gain: N && N.near.gain.value, world: N && N.world.frequency.value, room }); return safe(net);
}
