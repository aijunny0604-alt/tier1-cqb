// 오디오: CC0 녹음 샘플 + 실내 잔향(컨볼루션) + 거리/벽 차폐 + 무전 음성 큐 + 상황별 BGM. 샘플이 없으면 합성음으로 대체.
import { installFoley } from './foley.js';
import { music } from './atmos.js';
import { Voices, GSND, FAR, FIRST, count, distOf, kindOf, mixOf, soundOf, supOf } from './gunmix.js';
export { music };
let ctx = null, nbuf = null, master = null, out = null, rev = null, revL = null, deaf = null, duckG = null, musG = null, voG = null, gun = null; const bus = { music: null, musD: null, amb: null, ambD: null, gunA: null }; let lastMile = null; /* 끝단(음성 따로 보내기, 넘침 방지)을 잇는 함수. 첫 소리보다 먼저 부른다 */
let vol0 = +(localStorage.getItem('tier1cqb.vol') ?? 0.8), mus0 = +(localStorage.getItem('tier1cqb.mus') ?? 0.5);
export const getVolume = () => vol0;
export function setVolume(v) { vol0 = v; localStorage.setItem('tier1cqb.vol', v); if (out) out.gain.value = v; }
let vo0 = +(localStorage.getItem('tier1cqb.vo') ?? 0.55), nz0 = +(localStorage.getItem('tier1cqb.nz') ?? 0.25), chat0 = +(localStorage.getItem('tier1cqb.chat') ?? 1);
export const getVoiceVol = () => vo0;
export function setVoiceVol(v) { vo0 = v; localStorage.setItem('tier1cqb.vo', v); if (voG) voG.gain.value = v; }
export const getRadioNoise = () => nz0;
export function setRadioNoise(v) { nz0 = v; localStorage.setItem('tier1cqb.nz', v); }
export const getChatter = () => chat0; // 2 전부 · 1 핵심만 · 0 끔
export function setChatter(v) { chat0 = v; localStorage.setItem('tier1cqb.chat', v); }
export const getMusicVol = () => mus0;
export function setMusicVol(v) { mus0 = v; localStorage.setItem('tier1cqb.mus', v); if (musG) musG.gain.value = v; }
const buf = {}, lastPick = {};
const has = (n) => !!buf[n];
function impulse(c, dur, decay, cut) { // 콘크리트 실내 잔향: 감쇠 노이즈 + 초기 반사
  const n = Math.floor(c.sampleRate * dur), b = c.createBuffer(2, n, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = b.getChannelData(ch); let lp = 0;
    for (let i = 0; i < n; i++) { const t = i / n; lp += ((Math.random() * 2 - 1) - lp) * cut; d[i] = lp * Math.pow(1 - t, decay) * (i < 400 ? i / 400 : 1); }
    for (const [ms, g] of [[11, 0.5], [19, 0.36], [31, 0.28], [47, 0.2]]) { const k = Math.floor((ms + ch * 3) * c.sampleRate / 1000); if (k < n) d[k] += g; }
  }
  return b;
}
let held = false; // 일시정지 중에는 새 소리가 문맥을 되살리지 못한다
const ac = () => {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createDynamicsCompressor(); master.threshold.value = -16; master.ratio.value = 5; master.attack.value = 0.002; master.release.value = 0.18;
    out = ctx.createGain(); out.gain.value = vol0; deaf = ctx.createBiquadFilter(); deaf.type = 'lowpass'; deaf.frequency.value = 20000; deaf.Q.value = 0.3; duckG = ctx.createGain(); master.connect(duckG).connect(deaf).connect(out).connect(ctx.destination); /* deaf: 섬광탄·폭발 직후 먹먹해지는 귀 */
    rev = ctx.createConvolver(); rev.buffer = impulse(ctx, 1.25, 3.2, 0.34); const rg = ctx.createGain(); rg.gain.value = 0.55; rev.connect(rg).connect(master);
    revL = ctx.createConvolver(); revL.buffer = impulse(ctx, 2.4, 2.4, 0.16); const rl = ctx.createGain(); rl.gain.value = 0.3; revL.connect(rl).connect(master); /* 총성 긴 꼬리(복도·건물 울림) */
    musG = ctx.createGain(); musG.gain.value = mus0; bus.music = musG; bus.musD = ctx.createGain(); musG.connect(bus.musD).connect(out); bus.amb = ctx.createGain(); bus.ambD = ctx.createGain(); bus.amb.connect(bus.ambD).connect(deaf); /* 음악과 환경음은 저마다 물러나는 손잡이(musD, ambD)를 거친다. atmos.js 가 움직인다 */
    // 총성 전용 버스: 마스터 컴프에 눌리지 않게 따로 보내고, 살짝 포화시켜 두껍게 + 벽 반사음(슬랩백) 2개
    gun = ctx.createGain(); gun.gain.value = 1; const sh = ctx.createWaveShaper(), cv = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const x = (i / 511.5) - 1; cv[i] = Math.tanh(x * 1.5) / Math.tanh(1.5); } sh.curve = cv; sh.oversample = '2x';
    const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -5; lim.ratio.value = 12; lim.attack.value = 0.001; lim.release.value = 0.09; const gg = ctx.createGain(); gg.gain.value = 0.8;
    bus.gunA = ctx.createAnalyser(); bus.gunA.fftSize = 2048; gun.connect(bus.gunA); gun.connect(sh).connect(lim).connect(gg).connect(deaf);
    for (const [t, g, f] of [[0.047, 0.2, 2600], [0.109, 0.12, 1500]]) { const dl = ctx.createDelay(0.3), dg = ctx.createGain(), df = ctx.createBiquadFilter(); dl.delayTime.value = t; dg.gain.value = g; df.type = 'lowpass'; df.frequency.value = f; gun.connect(dl).connect(df).connect(dg).connect(deaf); }
    voG = ctx.createGain(); voG.gain.value = vo0; voG.connect(master);
    nbuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = nbuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === 'suspended' && !held) ctx.resume().catch(() => {});
  return ctx;
};
export async function loadSounds(list) {
  const c = ac(); if (lastMile) lastMile();
  await Promise.all(list.map(async (s) => { try { const r = await fetch(s.url); if (!r.ok) return; buf[s.name] = await c.decodeAudioData(await r.arrayBuffer()); } catch (e) { /* 샘플 없으면 합성음 사용 */ } }));
}
// o: { rev 잔향 비율, lp 저역 통과(Hz, 벽 너머·원거리), pan, dest }
function play(names, vol = 1, rate = 1, o = {}) {
  const list = (Array.isArray(names) ? names : [names]).filter(has); if (!list.length || held) return null;
  const c = ac(), s = c.createBufferSource(), g = c.createGain(); const lk = list.join(); let pi = (Math.random() * list.length) | 0; if (list.length > 1 && lastPick[lk] === pi) pi = (pi + 1) % list.length; lastPick[lk] = pi; s.buffer = buf[list[pi]]; /* 같은 샘플 연속 재생 방지 */
  s.playbackRate.value = rate * (o.exact ? 1 : o.tight ? 0.975 + Math.random() * 0.05 : 0.95 + Math.random() * 0.1); g.gain.value = vol; let node = s;
  if (o.lp) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; f.Q.value = 0.4; node.connect(f); node = f; }
  if (o.pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, o.pan)); node.connect(p); node = p; }
  node.connect(g); g.connect(o.dest || master);
  if (o.rev !== 0 && (!o.dest || o.dest === gun || o.wet)) { const sg = c.createGain(); sg.gain.value = vol * (o.rev ?? 0.22); node.connect(sg).connect(rev); }
  if (o.tail && revL) { const tg = c.createGain(); tg.gain.value = vol * o.tail; node.connect(tg).connect(revL); }
  s.start(o.delay ? c.currentTime + o.delay : 0, o.at || 0); s.g = g; if (window.__snd) window.__snd.push([performance.now() | 0, list[pi], +vol.toFixed(3), o.lp || 0]); return s;
}
function noise(dur, freq, vol, type = 'lowpass', wet = 0) {
  if (held) return; const c = ac(), s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  s.buffer = nbuf; f.type = type; f.frequency.value = freq;
  g.gain.setValueAtTime(vol, c.currentTime); g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
  s.connect(f).connect(g).connect(master); if (wet) { const w = c.createGain(); w.gain.value = wet; g.connect(w).connect(rev); } s.start(c.currentTime, Math.random() * 0.5, dur);
}
function noiseTo(dest, dur, freq, vol, type) {
  if (held) return; const c = ac(), s2 = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s2.buffer = nbuf; f.type = type; f.frequency.value = freq; f.Q.value = type === 'bandpass' ? 0.8 : 0.5;
  g.gain.setValueAtTime(vol, c.currentTime); g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur); s2.connect(f).connect(g).connect(dest); s2.start(c.currentTime, Math.random() * 0.5, dur + 0.02);
}
function tone(freq, dur, vol, type = 'sine', to = freq, dest) {
  if (held) return; const c = ac(), o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, c.currentTime); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), c.currentTime + dur);
  g.gain.setValueAtTime(vol, c.currentTime); g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
  o.connect(g).connect(dest || master); o.start(); o.stop(c.currentTime + dur);
}
const safe = (fn) => (...a) => { try { return fn(...a); } catch (e) { if (window.__snd) (window.__sfxErr || (window.__sfxErr = [])).push(String(e)); } };
// 총마다의 녹음(audio/own). 처음부터 쓰는 총은 foley.js 가 받고, 새 총은 모델을 만들 때(assets.js makeGun: 들 때·무기고에서 볼 때·작전에 누가 들고 나올 때) needGun 으로 받는다
const gunNames = (id) => [...Array.from({ length: id === 'mp7' ? 0 : count.own }, (_, i) => `own-${id}-${i + 1}`), ...Array.from({ length: id === 'mp7' ? 0 : count.bod }, (_, i) => `bod-${id}-${i + 1}`), ...Array.from({ length: GSND[id][5] ? count.cyc : 0 }, (_, i) => `cyc-${id}-${i + 1}`), ...(id === 'spr4' ? ['blt-spr4-1', 'blt-spr4-2', 'blt-spr4-3', 'blt-spr4-4'] : [])], asked = {};
const full = new Set(), pend = new Set(); let first = false;
export const hasGun = (id) => full.has(id) || (!!GSND[id] && gunNames(id).every((n) => has('f:' + n)) && (id !== 'mp7' || has('f:own-supm-1')) && !!full.add(id)); // 그 총의 파일이 모두 있어야 제 소리로 낸다
export const firstGuns = () => { first = true; }; // 처음 받는 묶음이 끝났다. 그 전에는 처음부터 쓰는 총을 따로 받지 않는다
export const gunsReady = (ms = 4000) => (pend.size ? Promise.race([Promise.all(pend), new Promise((r) => setTimeout(r, ms))]) : Promise.resolve()); // 작전 준비 화면이 받고 있는 총소리를 잠깐 기다린다
export async function needGun(ids) { // 못 받으면 같은 갈래 총의 소리로 나고, 5초 뒤부터 다시 받아 본다
  await Promise.all([].concat(ids).filter((id) => GSND[id] && !hasGun(id) && !(asked[id] > performance.now()) && (first || !FIRST.includes(id))).map(async (id) => { asked[id] = performance.now() + 5000; const p = loadSounds(gunNames(id).filter((n) => !has('f:' + n)).map((n) => ({ name: 'f:' + n, url: `${import.meta.env.BASE_URL}assets/audio/own/${n}.ogg` }))); pend.add(p); try { await p; } finally { pend.delete(p); } }));
}
export const voices = new Voices(40); // 총소리 층이 한 번에 나는 수의 한도(내 총과 남의 총을 함께 센다)
const V = (g, n) => SS('f:' + g, n);
// 남의 총 한 발: 거리마다 층을 섞고, 소리가 오는 만큼 늦게 낸다. 여럿이 쏘면 앞 발의 울림과 먼 총의 곁 층부터 줄이고, 첫 타격 한 층은 늘 낸다
function shotFar(w, vol, o) {
  const sup = supOf(w), q = soundOf(w, hasGun), d = distOf(vol, o), m = mixOf(d, { muffled: o.muffled, vol, sup }), c = ac(), t = c.currentTime, lv = (o.muffled ? 0.5 : 1) * vol * 0.9 * (0.94 + Math.random() * 0.12) * (sup ? q.ms : q.m) * m.k;
  if (!q.own && GSND[w.id]) needGun(w.id); const wet = sup ? 0.1 : o.muffled ? 0.8 : 0.16 + (1 - vol) * 0.5, X = { lp: m.lp, rev: wet, pan: o.pan, dest: o.bus || gun, wet: true, tight: true, delay: m.delay }, L = [];
  if (sup) { L.push([V('own-sup' + q.sup, count.sup), q.sg, X]); if (q.sc && m.cyc > 0.05) L.push([V('cyc-' + q.id, count.cyc), q.sc * m.cyc, { ...X, rev: 0.04 }]); }
  else {
    if (m.near > 0.05) { L.push([V('own-' + q.id, count.own), q.a * m.near, { ...X, tail: o.muffled ? 0 : 0.22 }]); L.push([V('bod-' + q.id, count.bod), q.b * m.body, X]); }
    if (m.far30 > 0.05) L.push([V('far30-' + q.far, count.far), q.fl * FAR[q.far + '30'] * m.far30, { ...X, lp: m.farLp }]); if (m.far60 > 0.05) L.push([V('far60-' + q.far, count.far), q.fl * FAR[q.far + '60'] * m.far60, { ...X, lp: m.farLp }]);
    if (m.sub > 0.1 && !o.muffled) L.push([V('sub-' + q.sub, count.sub), q.s * m.sub, { ...X, rev: 0 }]); if (q.c && m.cyc > 0.1 && !o.muffled) L.push([V('cyc-' + q.id, count.cyc), q.c * m.cyc, { ...X, rev: 0.04 }]);
  }
  if (!sup && m.far30 + m.far60 > m.near) L.sort((a, b) => b[0][0].startsWith('f:far') - a[0][0].startsWith('f:far')); // 먼 총은 먼 총성이 첫 타격이다
  const n = voices.admit(t, d, L.length); let got = 0;
  for (const [names, g, x] of L.slice(0, n)) { const s = play(names, lv * g, 1, x); if (!s) continue; voices.add(t, d, m.delay + (names[0].startsWith('f:far') ? 1.2 : 0.5), { hit: t + m.delay, first: !got++, cut: () => { const e = c.currentTime; try { s.g.gain.cancelScheduledValues(e); s.g.gain.setTargetAtTime(0, e, 0.025); s.stop(e + 0.13); } catch (q) { /* 이미 끝난 소리 */ } } }); }
  return n === 0 || got > 0;
}
// 총성: CC0 실사격 녹음(근거리 크랙 + 다른 거리 마이크의 몸통·꼬리 + 저역)을 총마다 3~4벌씩 겹쳐 만든 샘플 (guns/)
const SHOT = { mk18: ['ar-1', 'ar-2', 'ar-3', 'ar-4'], hk416: ['ar-3', 'ar-4', 'ar-1', 'ar-2'], mp7: ['supp7-1', 'supp7-2', 'supp7-3', 'supp7-4'], sup: ['supr-1', 'supr-2', 'supr-3', 'supr-4'], marsl: ['ar-4', 'ar-1', 'ar-3', 'ar-2'], mpx: ['smg-1', 'smg-2', 'smg-3'], m1014: ['sg-2', 'sg-3', 'sg-1'], m870: ['sg-1', 'sg-2', 'sg-3'], g19: ['pist-1', 'pist-2', 'pist-3'], ak: ['akm-1', 'akm-2', 'akm-3', 'akm-4'], uzi: ['smg-1', 'smg-2', 'smg-3'], ak74m: ['akm-2', 'akm-3', 'akm-4', 'akm-1'], ak105: ['akm-3', 'akm-1', 'akm-2', 'akm-4'], ak12: ['akm-4', 'akm-2', 'akm-1', 'akm-3'], aksu: ['akm-1', 'akm-4', 'akm-3', 'akm-2'] };
const PITCH = { marsl: 0.92, mpx: 1.08, m1014: 1.03, mk18: 1.0, hk416: 0.95, m870: 0.96, g19: 1.02, ak: 0.97, uzi: 1.0, ak74m: 1.08, ak105: 1.12, ak12: 1.05, aksu: 1.17 }, LEV = { marsl: 0.84, mpx: 0.7, m1014: 1.0, mk18: 0.82, hk416: 0.82, m870: 1.05, g19: 0.72, ak: 0.88, uzi: 0.72, mp7: 0.7, ak74m: 0.85, ak105: 0.87, ak12: 0.83, aksu: 0.92 };
let heartT = null; const _ss = {}, SS = (g, n) => _ss[g] || (_ss[g] = Array.from({ length: n }, (_, i) => `${g}-${i + 1}`));
const GEAR = ['gear-1', 'gear-2', 'gear-3', 'gear-4', 'gear-5', 'gear-6', 'gear-7', 'gear-8'];
function deafen(f, t) { const c = ac(); deaf.frequency.cancelScheduledValues(c.currentTime); deaf.frequency.setValueAtTime(f, c.currentTime); deaf.frequency.exponentialRampToValueAtTime(20000, c.currentTime + t); }
function later(list, ts, vol) { ts.forEach((t, i) => setTimeout(() => { try { play(list, vol * (1 - i / ts.length * 0.6), 1, { rev: 0.5, pan: Math.random() * 1.4 - 0.7 }); } catch (e) { /* */ } }, t + Math.random() * 90)); }
function duck(k) { const c = ac(), g = duckG.gain, t = c.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(k, t); g.linearRampToValueAtTime(1, t + 0.16); }
const loops = {}, GRN = Array.from({ length: 11 }, (_, i) => `z:groan-${i + 1}`);
export const sfx = {
  any: safe((n, vol = 0.3, rate = 1, o = {}) => play(n, vol, rate, o)),
  loop: safe((n, vol = 0) => { if (n != null && /sea-loop|wind-loop/.test(n)) vol *= n[2] === 's' ? 0.28 : 0.5; if (n == null) { for (const k in loops) { try { loops[k].s.stop(); } catch (e) { /* */ } delete loops[k]; } return; } let L = loops[n]; const c = ac(); if (!L) { if (!has(n) || vol <= 0.002) return; const s = c.createBufferSource(), g = c.createGain(); s.buffer = buf[n]; s.loop = true; g.gain.value = 0; s.connect(g).connect(/engine|heli/.test(n) ? out : bus.amb); s.start(); L = loops[n] = { s, g }; } L.g.gain.setTargetAtTime(vol, c.currentTime, 0.4); }), // 바람·불 같은 이어지는 소리
  // 전투·작전 효과음 묶음. o: { h: hear() 결과(거리·벽·방향), v 음량 }
  fx: safe((n, o = {}) => { const h = o.h, v = (o.v ?? 1) * (h ? Math.max(0.05, 1 - h.d / 26) * (h.los ? 1 : 0.6) : 1), lp = h && !h.los ? 850 : h && h.d > 10 ? 6000 : 0, P = (l, k, r = 1, t = 0, rev = 0.18) => { const f = () => { try { play(l, k * v, r, { rev, lp, pan: h ? h.pan : 0 }); } catch (e) { /* */ } }; if (t) setTimeout(f, t); else f(); }, X = (g, c) => SS('x:' + g, c), M = (g, c) => SS(g, c);
    switch (n) {
      case 'dry': P(['mag-click-2'], 0.55, 1.9, 0, 0.05); P(['p-magout'], 0.12, 1.9, 12, 0.05); break; // 빈 약실에 공이가 떨어지는 소리
      case 'pain': P(X('pain', 8), 0.5, o.r || 1); break;
      case 'death': P(X('death', 4), 0.55, o.r || 1); break;
      case 'effort': P(X('effort', 4), 0.32, o.r || 1); break;
      case 'breath': P(X('breath', 3), 0.4, 1, 0, 0); break;
      case 'whimper': P(X('whimper', 2), 0.4); break;
      case 'plate': P(M('imp-met', 4), 0.4, 0.62); P(M('body-hit', 3), 0.55, 0.8); break; // 방탄판에 맞는 둔탁한 소리
      case 'gundrop': P(['bullet-impact-metal-1', 'bullet-impact-metal-2'], 0.22, 0.62); P(['mag-click-1'], 0.6, 0.62, 40); P(M('kit-equip', 3), 0.5, 0.9, 20); P(['mag-click-2'], 0.35, 0.75, 170); break;
      case 'arm': P(['mag-click-1'], 0.5, 0.9); P(M('kit-equip', 3), 0.4); P(['p-magin'], 0.4, 0.9, 260); break;
      case 'throw': P(['x:throw'], 0.5); P(M('kit-cloth', 10), 0.4, 1.15); P(['x:spoon'], 0.35, 1.1, 170); break; // 휘두르는 소리 → 안전 손잡이가 튕겨 나감
      case 'snap': P(['x:snap'], 0.45, 1.1, 0, 0.05); P(M('kit-cloth', 10), 0.3); break;
      case 'plant': P(['x:tape'], 0.5, 0.95); P(M('kit-velcro', 2), 0.4, 0.9, 380); P(['mag-click-1'], 0.55, 1.1, 640); break;
      case 'tacon': P(['mag-click-1'], 0.42, 1.75, 0, 0.03); break; // 라이트·레이저 고무 스위치
      case 'tacoff': P(['mag-click-1'], 0.36, 1.5, 0, 0.03); break;
      case 'click': P(['ui-click'], 0.4, 1, 0, 0); break;
      case 'arming': [0, 190, 380].forEach((t) => P(['radio-beep'], 0.16, 1.9, t, 0.1)); break;
      case 'mirror': P(M('kit-velcro', 2), 0.35); P(['mag-click-1'], 0.35, 1.5, 200); P(M('kit-cloth', 10), 0.4, 0.9, 330); break;
      case 'nvon': P(['mag-click-1'], 0.5, 1.35, 0, 0); P(M('kit-clip', 10), 0.4, 1, 60, 0); P(['x:nv-on'], 0.4, 1, 90, 0); break;
      case 'nvoff': P(['mag-click-1'], 0.45, 1.15, 0, 0); P(M('kit-clip', 10), 0.35, 0.9, 40, 0); break;
      case 'blackout': P(['x:shed-door'], 0.6, 0.7, 0, 0.6); P(['x:power-down'], 0.7, 1, 60, 0.4); break;
      case 'pills': P(['x:pills'], 0.5, 1, 0, 0.05); P(M('kit-velcro', 2), 0.3, 1.1); break;
      case 'revive': P(M('kit-velcro', 2), 0.45); P(M('kit-cloth', 10), 0.5, 1, 220); P(M('kit-equip', 3), 0.5, 1, 480); break;
      case 'fuel': P(['x:slosh'], 0.6, 0.95); P(['x:spoon'], 0.2, 0.6); break;
      case 'gen': P(['x:shed-door'], 0.4, 1.1); P(['x:ratchet'], 0.45, 1, 260); break;
      case 'radio': P(['radio-static', 'radio-in'], 0.35, 1, 0, 0); P(M('kit-clip', 10), 0.5); break;
      case 'refuel': P(['x:slosh'], 0.5, 1); P(['x:slosh'], 0.45, 0.9, 1500); P(['x:ratchet'], 0.4, 0.9, 900); break;
      case 'ratchet': P(['x:ratchet'], 0.45, o.r || 1, 0, 0.1); break;
      case 'snip': P(['x:snip'], 0.8, o.r || 1, 0, 0.08); P(['mag-click-2'], 0.4, 1.6, 20, 0.05); break;
      case 'steel': P(['x:steel-slam'], 0.6, o.r || 1, 0, 0.5); break;
      case 'far': P(['x:boom-far'], 0.8, o.r || 1, 0, 0.3); break;
      case 'lights': P(['x:shed-door'], 0.3, 0.8, 0, 0.6); P(['x:lights-up'], 0.35, 1, 40, 0.4); break;
      case 'riser': P(['x:riser'], 0.4, 1, 0, 0.2); break;
      case 'airbrake': P(['x:airbrake'], 0.4); break;
      case 'drive': P(['x:engine-go'], 0.8, 1, 0, 0.1); P(['x:airbrake'], 0.3); break;
      case 'combo': P(['ui-confirm'], 0.35, 1.18, 0, 0); P(['x:boom-far'], 0.18, 1.6, 0, 0.1); break;
      case 'perk': P(['ui-confirm'], 0.4, 0.84, 0, 0); P(['ui-confirm'], 0.3, 1.26, 130, 0); break;
      case 'level': [1, 1.26, 1.5].forEach((r, i) => P(['ui-confirm'], 0.35, r, i * 120, 0)); break;
      case 'deploy': P(['ui-confirm'], 0.35, 0.8, 0, 0); P(['x:steel-slam'], 0.4, 0.8, 60, 0.5); break;
      case 'err': P(['ui-error'], 0.35, 1, 0, 0); break;
      case 'hover': P(['ui-hover'], 0.1, 1, 0, 0); break;
      case 'back': P(['ui-back'], 0.3, 1, 0, 0); break;
      case 'zwake': P(GRN, 0.32, 1.12); break;
      case 'zatk': P(GRN, 0.42, o.r || 1.28); P(['x:throw'], 0.25, 0.8, 260); break;
      case 'zdie': P(GRN, 0.26, 0.8); break;
      case 'zbig': P(GRN, 0.7, 0.6, 0, 0.4); break;
      default: P([n], 0.4);
    } }),
  suspend: safe((on) => { const c = ac(); held = !!on; if (on) c.suspend(); else c.resume(); }), // 일시정지 동안 이어지는 소리까지 멈춘다
  // vol: 거리 감쇠(0~1), o.muffled: 벽 너머, o.own: 플레이어 본인 사격
  shot: safe((w, vol = 1, o = {}) => {
    if (!o.own && has('f:own-mk18-1') && has('f:far30-r-1') && (!supOf(w) || has('f:own-supr-1')) && shotFar(w, vol, o)) return;
    const sup = supOf(w), own = !!o.own, far = vol < 0.6, sid = SHOT[w.id] ? w.id : { r: 'mk18', m: 'mpx', p: 'g19', s: 'm870', d: 'marsl', g: 'hk416', l: 'm870' }[kindOf(w)], lp = o.muffled ? 650 + vol * 800 : far ? 2600 + vol * 11000 : 0; // 멀수록 고역이 먼저 사라진다
    const lv = (o.muffled ? 0.5 : 1) * vol * (own ? 1.1 : 0.9) * (0.94 + Math.random() * 0.12) * (LEV[sid] || 0.8), wet = sup ? 0.1 : o.muffled ? 0.8 : 0.16 + (1 - vol) * 0.5;
    if (!play(sup ? (w.id === 'mp7' ? SHOT.mp7 : SHOT.sup) : SHOT[sid], lv, PITCH[sid] || 1, { lp, rev: wet, pan: o.pan, delay: distOf(vol, o) / 343, dest: o.bus || gun, wet: true, tight: true, tail: o.muffled || sup ? 0 : 0.22 })) { if (w.noise < 10) noise(0.07, 2600, 0.12 * vol, 'bandpass'); else { noise(0.14, 1800, 0.42 * vol, 'lowpass', 0.5); tone(160, 0.09, 0.3 * vol, 'square', 50); } return; }
    if (own) { noiseTo(gun, 0.022, 5200, sup ? 0.05 : 0.1, 'highpass');  if (!sup) duck(w.pellets ? 0.4 : 0.62); } if ((!w.pellets || w.semi) && !o.muffled && (own || (sup && vol > 0.6))) play(w.pistol || w.id === 'g19' ? ['act-cyc-p-1', 'act-cyc-p-2'] : ['act-cyc-r-1', 'act-cyc-r-2', 'act-cyc-r-3'], own ? (sup ? 0.34 : 0.17) : 0.16 * vol, /^ak/.test(w.id) || w.semi ? 0.88 : w.noise < 13 ? 1.12 : 1, { rev: 0.04, dest: o.bus || gun, wet: true, pan: o.pan }); // 본인 총: 노리쇠 왕복음 + 주변 소리가 순간 눌린다
  }),
  // 총기 조작음: 애니메이션 키프레임과 같은 순간에 재생
  foley: safe((n, wid, vol = 0.6, o = {}) => {
    const P = wid === 'g19', S = wid === 'm870' || wid === 'm1014', K = /^ak/.test(wid) || wid === 'm1014' ? 0.88 : wid === 'mp7' || wid === 'mpx' ? 1.1 : wid === 'uzi' ? 0.95 : 1, X = (l, v = 1, r = 1) => play(l, vol * v, r, { rev: 0.12, pan: o.pan, lp: o.lp });
    if (n === 'magout') X([P ? 'p-magout' : 'r-magout'], 0.8); else if (n === 'magdrop') X([P ? 'p-magout' : 'r-magout'], 0.75, 1.05); else if (n === 'magin') { X([P ? 'p-magin' : 'r-magin'], 1); X(GEAR, 0.25); } else if (n === 'tap') X(['mag-click-2'], 0.5, 0.75);
    else if (n === 'bback') X(P ? ['act-p-back-1'] : ['act-r-back-1', 'act-r-back-2'], 0.95, K); else if (n === 'bfwd') X(P ? ['act-p-fwd-1'] : ['act-r-fwd-1', 'act-r-fwd-2'], 1, K); else if (n === 'sback') X(['act-s-back-1'], 1); else if (n === 'sfwd') X(['act-s-fwd-1'], 1); else if (n === 'pump') return; else if (n === 'shell') X(['act-shell-1', 'act-shell-2', 'act-shell-3', 'act-shell-4', 'act-shell-5'], 0.85); else if (n === 'grab') X(GEAR, 0.55); else if (n === 'stash') X(GEAR, 0.5, 0.85); else if (n === 'draw') { X(['mag-click-1'], 0.55, 1.2); X(GEAR, 0.5, 1.1); } else if (n === 'stow') { X(['mag-click-1'], 0.7, 0.85); X(GEAR, 0.4); }
    else if (n === 'bangdrop') { X(['bullet-impact-metal-1', 'bullet-impact-metal-2'], 0.5, 0.62); X(['shell-casing-1', 'shell-casing-2'], 0.9, 0.5); } else if (n === 'pin') X(['p-magout', 'mag-click-1'], 0.5, 1.5); else if (n === 'floor') { X(['mag-click-1', 'mag-click-2'], 0.8, 0.62); X(['casing-soft-1', 'casing-soft-2'], 0.6, 0.7); } else if (S) X(GEAR, 0.3);
  }),
  tink: safe((vol, kind, surf, n, pan = 0) => { // 탄피가 실제로 바닥에 닿는 순간: n 0 첫 충돌(튀고 구르는 소리까지 실제 녹음), 1 두 번째 튐, 2 발에 차이거나 벽에 부딪힘
    const soft = surf === 'carpet', wood = surf === 'wood', r = (wood ? 0.88 : 1) * (kind === 'pistol' ? 1.12 : 1), lp = wood ? 6500 : 0;
    if (kind === 'hull') { if (n !== 1) play(['casing-soft-1', 'casing-soft-2', 'casing-soft-3'], vol * (n ? 0.45 : 0.7), n ? 1.15 : 1, { rev: 0.1, pan }); return; }
    if (soft) { if (n !== 1) play(['casing-soft-1', 'casing-soft-2', 'casing-soft-3'], vol * 0.35, 1.5, { rev: 0.1, pan }); return; }
    if (!has('br-drop-1')) { play(['shell-casing-1', 'shell-casing-2', 'shell-casing-3'], vol * (n ? 0.4 : 1), r * (n ? 1.18 : 1), { rev: 0.3, pan }); return; }
    if (n === 0) play(SS('br-drop', 8), vol, r, { rev: 0.25, pan, lp }); else if (n === 2) play(SS('br-tick', 10), vol * 0.8, r, { rev: 0.2, pan, lp }); // 두 번째 튐은 첫 녹음에 들어 있다
  }),
  brass: safe((n, vol, surf, o = {}) => { // 바닥에 깔린 탄피를 밟는 소리. n 밟힌 개수
    const soft = surf === 'carpet', lp = o.lp || (soft ? 1500 : surf === 'wood' ? 6000 : 0), X = { pan: o.pan, lp, rev: soft ? 0.04 : 0.18 };
    if (n > 1) play(SS('br-step', 8), vol * (soft ? 0.45 : Math.min(1.25, 0.75 + n * 0.08)), 0.92, X); else play(SS('br-tick', 10), vol * (soft ? 0.4 : 0.75), 0.86, X);
    if (!soft) play(SS('st-grit', 8), vol * Math.min(1, 0.35 + n * 0.1), 1.1, { ...X, rev: 0.08 });
  }),
  casing: safe((vol = 0.2, surf = 'concrete') => { // 탄피: 바닥 재질에 따라 다르게, 한 번 더 튀는 소리
    if (surf === 'carpet') { play(['casing-soft-1', 'casing-soft-2', 'casing-soft-3'], vol * 0.35, 1.5, { rev: 0.05 }); return; }
    const L = ['shell-casing-1', 'shell-casing-2', 'shell-casing-3'], r = surf === 'wood' ? 0.86 : 1, pan = Math.random() * 0.8 - 0.4;
    play(L, vol, r, { rev: 0.35, pan }); setTimeout(() => { try { play(L, vol * 0.4, r * 1.18, { rev: 0.35, pan }); } catch (e) { /* */ } }, 110 + Math.random() * 110);
  }),
  locked: safe(() => { play(['door-locked-1', 'door-locked-2'], 0.5, 1, { rev: 0.25 }); setTimeout(() => { try { play(['door-locked-1'], 0.35, 1.1, { rev: 0.25 }); } catch (e) { /* */ } }, 140); }), // 잠긴 문 손잡이(녹음)
  // 섬광탄: 찢어지는 파열음 → 실내 반사 → 귀울림. o: { d 거리, los 직선으로 들리는지 }
  bang: safe((o = {}) => { const d = o.d ?? 6, los = o.los !== false, near = los && d < 5.5, v = Math.max(0.35, 1.15 - d / 26) * (los ? 1 : 0.7), lp = los ? (d > 9 ? 7000 : 0) : 1100;
    if (!play(['fbang-1', 'fbang-2', 'fbang-3'], v, 1, { rev: los ? 0.5 : 0.9, lp, pan: o.pan, dest: gun, tail: 0.3 })) noise(0.6, 5000, 0.9, 'lowpass', 0.8); if (near) { play(['flashbang-bang-1', 'flashbang-bang-2'], 0.4, 1.1, { rev: 0.4 }); tone(120, 0.22, 0.5, 'sine', 45, gun); }
    duck(near ? 0.12 : 0.45); if (near) { setTimeout(() => { try { deafen(380, 5); if (!play('ear-ring', 0.5, 1, { rev: 0 })) tone(3400, 2.6, 0.1); } catch (e) { /* */ } }, 130); } else if (los) deafen(3800, 0.9); later(['debris-rock-1', 'debris-rock-3'], [220, 480], 0.16 * v); }),
  // 폭약: 압력파 → 묵직한 몸통과 저역 → 문 조각·잔해가 떨어지는 소리
  boom: safe((o = {}) => { const d = o.d ?? 5, los = o.los !== false, v = Math.max(0.5, 1.25 - d / 34), lp = los ? 0 : 1500;
    if (!play(['blast-1', 'blast-2'], v, 1, { rev: 0.45, lp, pan: o.pan, dest: gun, tail: 0.5 })) noise(0.9, 500, 1.0, 'lowpass', 0.8); play(['door-break-1', 'door-break-2'], 0.75 * v, 0.9, { lp }); tone(74, 0.5, 0.55 * v, 'sine', 30, gun); play(['explosion-low'], 0.4 * v, 0.9, { rev: 0.5 });
    if (o.out) play(['x:boom-far'], 0.7 * v, 1, { rev: 0.35, pan: o.pan });
    duck(0.15); setTimeout(() => { try { deafen(d < 5 ? 520 : 1300, d < 5 ? 3.6 : 2); if (d < 4) play('ear-ring', 0.28, 1, { rev: 0 }); } catch (e) { /* */ } }, 170);
    later(['debris-wood-1', 'debris-wood-2', 'debris-wood-3', 'debris-wood-4', 'debris-wood-5', 'debris-wood-6', 'debris-rock-1', 'debris-rock-3'], [190, 300, 420, 560, 760, 1050, 1500], 0.34 * v); }),
  // 문: 거리·방향·벽 차폐 반영. 철문은 낮고 묵직하게, 가끔 경첩 소리
  door: safe((close, o = {}, steel) => { const d = o.d ?? 2, far = o.los === false && d > 3, v = Math.max(0.05, 0.6 - d / 24) * (far ? 0.6 : 1), X = { rev: far ? 0.5 : 0.3, lp: far ? 700 : 0, pan: o.pan }, r = steel ? 0.82 : 1;
    if (!play(close ? ['door-close-1', 'door-close-2'] : ['door-open-1', 'door-open-2'], v, r, X)) noise(0.12, 400, 0.35); if (steel) play(['bullet-impact-metal-1', 'bullet-impact-metal-2'], v * 0.16, 0.5, X); if (!close && Math.random() < 0.4) setTimeout(() => { try { play(['door-creak-1', 'door-creak-2'], v * 0.35, r, X); } catch (e) { /* */ } }, 90); }),
  doorBreak: safe((o = {}) => { if (!play(['door-kick-1', 'door-kick-2'], Math.max(0.35, 1 - (o.d ?? 2) / 30), 1, { rev: 0.6, pan: o.pan })) noise(0.2, 300, 0.6, 'lowpass', 0.6); play(['debris-wood-2', 'debris-wood-4'], 0.3, 1, { rev: 0.4 }); }),
  attach: safe((k) => { const X = { rev: 0.05 }; if (/color/.test(k)) { play(['kit-velcro-1'], 0.3, 1.5, X); return; } // 부품 끼우기: 밀어 넣는 소리 → 잠기는 소리
    if (k === 'mag') { play(['r-magin'], 0.6, 1, X); return; } play(['kit-equip-1', 'kit-equip-2', 'kit-equip-3'], 0.35, 1.1, X); setTimeout(() => { try { play([k === 'muzzle' ? 'r-bolt' : 'mag-click-2'], k === 'muzzle' ? 0.35 : 0.5, k === 'optic' || k === 'laser' ? 1.25 : 0.95, X); } catch (e) { /* */ } }, 130); }),
  click: safe(() => { if (!play(['ui-click'], 0.4, 1, { rev: 0 })) noise(0.03, 3000, 0.2, 'highpass'); }),
  confirm: safe(() => { if (!play(['ui-confirm', 'ui-click'], 0.25, 1, { rev: 0 })) tone(880, 0.08, 0.12, 'triangle', 1320); }),
  radio: safe(() => { if (!play(['radio-in'], 0.14, 1, { rev: 0, dest: voG })) { tone(1250, 0.05, 0.05, 'square'); noise(0.06, 3200, 0.05, 'bandpass'); } }),
  shout: safe(() => { voice('hands-up', '알파-1', true); }),
  cut: safe(() => { play(['zip-tie'], 0.45, 1.5, { rev: 0.1 }); play(['mag-click-1'], 0.35, 1.5, { rev: 0.1 }); }), // 케이블 타이 절단
  cuff: safe(() => { if (!play(['handcuff-ratchet', 'zip-tie', 'handcuff-click'], 0.7, 1, { rev: 0.15 })) { noise(0.04, 4200, 0.25, 'highpass'); setTimeout(() => noise(0.03, 5200, 0.2, 'highpass'), 90); } }),
  punch: safe((k = 1) => { play(['body-hit-1', 'body-hit-2', 'body-hit-3'], 0.55 * k, 0.7, { rev: 0.08 }); noise(0.07 + 0.03 * k, 170, 0.34 * k); }), // 내가 맞힌 탄의 묵직한 울림
  hit: safe((vol = 0.6, o = {}) => { if (!play(['body-hit-1', 'body-hit-2', 'body-hit-3'], vol, 1, { rev: 0.15, pan: o.pan, lp: o.los === false ? 900 : 0 })) noise(0.08, 700, 0.3); }),
  // 발이 바닥에 닿는 순간 호출. o: { run 0~1, shoe 구두(상대편), grit 부스러기, scuff 고쳐 디딤, kit 장비 무게, lp, pan }
  step: safe((vol = 0.12, surf = 'concrete', o = {}) => {
    const k = { concrete: 'con', wood: 'wood', tile: 'tile', carpet: 'carpet' }[surf] || 'con', soft = k === 'carpet', wet = soft ? 0.05 : k === 'tile' ? 0.42 : k === 'con' ? 0.36 : 0.24, run = o.run > 0.55, X = { lp: o.lp, pan: o.pan }, P = (g, n, v, r, w) => play(SS(g, n), v, r, { ...X, rev: w });
    if (!has('st-con-r-1')) { play(['footstep-concrete-1', 'footstep-concrete-2', 'footstep-concrete-3'], vol, 1, { rev: wet, ...X }); return; }
    if (o.scuff) { P('st-scuff', 6, vol * (soft ? 0.5 : 0.8), k === 'tile' ? 1.12 : 1, wet * 0.5); if (o.kit) P('kit-cloth', 10, vol * 0.5 * o.kit, 1, 0.05); return; }
    P(o.shoe && !soft ? 'st-shoe' : `st-${k}-${run ? 'r' : 'w'}`, o.shoe && !soft ? 8 : soft && run ? 6 : 8, vol * (0.88 + Math.random() * 0.24), (o.shoe ? 1.05 : 0.97) * (k === 'wood' && o.shoe ? 0.93 : 1), wet);
    if (o.grit > 0.05 && !soft) P('st-grit', 8, vol * o.grit, 1, 0.1);
    if (o.kit) { // 몸이 흔들리며 나는 소리: 옷감은 매 걸음, 클립·버클은 뛸 때 주로
      setTimeout(() => { try { P('kit-cloth', 10, vol * o.kit * (run ? 0.62 : 0.4), run ? 1.08 : 0.95, 0.05); } catch (e) { /* */ } }, 30 + Math.random() * 40);
      if (Math.random() < (run ? 0.75 : 0.28)) setTimeout(() => { try { P('kit-clip', 10, vol * o.kit * (run ? 0.6 : 0.3), 0.92, 0.08); } catch (e) { /* */ } }, 20 + Math.random() * 90); }
  }),
  // 걷지 않을 때의 장구류 소리: turn 몸 돌리기, kneel 무릎 꿇기·일어서기, stop 급정지, aim 견착
  kit: safe((n, vol = 0.15, o = {}) => { const P = (g, c, v, r = 1) => play(SS(g, c), vol * v, r, { rev: 0.08, lp: o.lp, pan: o.pan });
    if (n === 'turn') { P('kit-cloth', 10, 0.8, 1.05); if (Math.random() < 0.4) P('kit-clip', 10, 0.4); } else if (n === 'kneel') { P('kit-equip', 3, 0.8, 0.9); P('kit-clip', 10, 0.7, 0.85); } else if (n === 'stop') { P('kit-cloth', 10, 1); P('kit-clip', 10, 0.75, 0.9); } else if (n === 'pouch') { P('kit-velcro', 2, 0.8); P('kit-cloth', 10, 0.6); } else P('kit-cloth', 10, 0.6); }),
  fall: safe((vol = 0.5, o = {}, surf) => { const X = { rev: surf === 'carpet' ? 0.12 : 0.3, pan: o.pan, lp: o.los === false ? 700 : surf === 'carpet' ? 2600 : 0 }; play(surf === 'wood' ? ['body-fall-wood', 'body-fall'] : ['body-fall'], vol, surf === 'wood' ? 1 : 0.95, X); setTimeout(() => { try { play(SS('kit-equip', 3), vol * 0.5, 0.85, X); play(SS('kit-clip', 10), vol * 0.45, 0.85, X); } catch (e) { /* */ } }, 40); }), // 쓰러질 때 바닥 재질 + 장비가 부딪히는 소리
  impact: safe((vol = 0.3, mat = 'wall', o = {}) => { // 피탄: 충격이 0ms에 시작해 0.05초 안에 끝나는 짧은 '탁·퍽'(tools/imp_build.py). 음이 미끄러지는 소리(피슝)는 어디에도 쓰지 않는다
    const pan = o.pan ?? Math.random() * 1.2 - 0.6, r = 0.93 + Math.random() * 0.14, K = mat === 'wood' ? ['imp-wood', 4] : mat === 'metal' ? ['imp-met', 4] : ['imp-con', 6]; play(SS(K[0], K[1]), vol * 1.1, r, { rev: 0.16, pan, tight: true });
  }),
  whiz: safe((vol = 0.3) => { play(SS('crack', 3), vol * 0.8, 0.95 + Math.random() * 0.1, { rev: 0.12, pan: Math.random() * 1.6 - 0.8, tight: true }); }), // 탄이 스칠 때: 휘파람 없이 채찍 같은 '딱' 한 번
  beep: safe((vol = 0.3) => { if (!play('radio-beep', vol * 0.5, 1.6, { rev: 0.2, exact: true })) tone(1900, 0.07, vol * 0.4, 'square'); }),
  heart: safe((on) => { // 체력 위험 시 심장 박동
    if (!on) { clearInterval(heartT); heartT = null; return; } if (heartT) return;
    const beat = () => { if (!play('heartbeat', 0.5, 1, { rev: 0, exact: true })) { tone(58, 0.14, 0.5, 'sine', 38); setTimeout(() => tone(52, 0.12, 0.35, 'sine', 34), 190); } };
    beat(); heartT = setInterval(beat, has('heartbeat') ? Math.max(700, buf.heartbeat.duration * 1000) : 820);
  }),
};

// ── 무전 음성: 겹치지 않게 큐로 재생, 호출 부호별로 음색을 조금씩 달리함
const RATE = { '알파-1': 1.0, '알파-2': 1.03, '알파-3': 0.97, '알파-4': 1.045, '알파-5': 0.985, '알파-6': 0.955, '알파-7': 1.055, '알파-8': 1.015, '알파': 1.0, '본부': 1.0 }; // 음높이가 인위적으로 들리지 않게 차이는 작게
const vq = []; let vBusy = false, vCur = null; const said = {};
const ESS = new Set(['leader-down', 'man-down', 'leader-up', 'revived', 'surrender', 'hvt-id', 'locked', 'no-charge', 'no-bang', 'bomb-found', 'defused', 'pistol-switch', 'hands-up', 'go-go', 'fire-hole', 'room-clear', 'mirror']); // '핵심만'에서 들리는 분대 대사
function vNext() {
  const it = vq.shift(); if (!it) { vBusy = false; return; } vBusy = true;
  const c = ac(), b = buf['vo:' + it.key]; if (!b) { vBusy = false; return vNext(); }
  play(['radio-in'], 0.06 + 0.12 * nz0, 1, { rev: 0, dest: voG });
  setTimeout(() => { try {
    const s = play('vo:' + it.key, it.q > 0 ? 0.6 : it.q < 0 ? 1.12 : 1, (RATE[it.who] || 1) * (it.q > 0 ? 0.985 : 1), { rev: 0, dest: voG, exact: true, lp: it.q > 0 ? 3600 : 0 }); if (!s) { vBusy = false; return vNext(); } vCur = { s, key: it.key };
    if (nz0 > 0.01) { const n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); n.buffer = buf['radio-static'] || nbuf; n.loop = true; f.type = 'bandpass'; f.frequency.value = 1900; f.Q.value = 0.6; g.gain.value = (buf['radio-static'] ? 0.3 : 0.09) * nz0; n.connect(f).connect(g).connect(voG); n.start(c.currentTime, Math.random() * 0.5); n.stop(c.currentTime + b.duration + 0.05); } // 무전 잡음(옵션)
    s.onended = () => { vCur = null; try { if (nz0 > 0.01) play('radio-out-2', 0.05 + 0.2 * nz0, 1, { rev: 0, dest: voG }); } catch (e) { /* 무시 */ } setTimeout(vNext, 140); };
  } catch (e) { vBusy = false; } }, 70);
}
// 작전 흐름 대사: 대장 명령(ord-)·복창(ack-)·실행 보고. 플레이어가 명령이 먹혔는지 아는 데 필요하므로 '핵심만'에서도 들린다
const FLOW = /^(ord|ack)-|^(bang-ready|bang-out|charge-on|fire-in|stack-set|stack-ready|left-clear|right-clear|no-door|covering|sec-set|moving|cuff-cmd|free-cmd|heal-me|aid-on|plate-out)$/;
let vMood = 0; export const voTone = (q) => { vMood = q; }; // 1 들키기 전: 낮은 목소리, 0 보통, -1 교전: 크게
export const voice = safe((key, who, urgent) => {
  if (!key || !has('vo:' + key)) return false;
  if (chat0 <= 0 || (chat0 < 2 && !key.startsWith('hq-') && !ESS.has(key) && !FLOW.test(key))) return false; // 대사 빈도 옵션
  const now = performance.now(); if (!urgent && now - (said[key] || -1e9) < (FLOW.test(key) ? 700 : key === 'go-go' ? 2500 : 7000)) return false; said[key] = now; // 같은 대사 연속 방지
  if (key.startsWith('ord-')) { for (let i = vq.length - 1; i >= 0; i--) if (!vq[i].key.startsWith('hq-')) vq.splice(i, 1); vq.unshift({ key, who, q: vMood }); if (vCur && !/^(ord-|leader-down|man-down)/.test(vCur.key)) try { vCur.s.stop(); } catch (e) { /* */ } if (!vBusy) vNext(); return true; } // 새 명령이 나오면 밀린 대사는 버린다
  if (/^(bang-out|fire-in|go-go)$/.test(key)) { for (let i = vq.length - 1; i >= 0; i--) if (FLOW.test(vq[i].key) && !vq[i].key.startsWith('ord-')) vq.splice(i, 1); vq.push({ key, who, q: vMood }); if (!vBusy) vNext(); return true; } // 순간이 중요한 신호는 밀린 복창보다 먼저
  if (vq.some((q) => q.key === key)) return false;
  if (urgent) vq.unshift({ key, who, q: vMood }); else { if (vq.length >= 2) vq.shift(); vq.push({ key, who, q: vMood }); }
  if (!vBusy) vNext(); return true;
});

// ── BGM / 환경음은 atmos.js 가 맡는다. 여기서는 버스와 재생 함수만 빌려 준다
export function registerMusic() { /* 예전 목록(audio-index.json)의 음악·환경음: 필요한 것만 atmos.js 가 직접 받는다 */ }
export const core = { ctx: ac, buf, bus, play, ready: () => !!ctx && ctx.state === 'running', held: () => held, talking: () => !!vCur, get master() { return master; } };
// 브라우저 자동재생 제한: 첫 입력 때 컨텍스트를 깨운다
const wake = () => { try { ac(); } catch (e) { /* 무시 */ } };
addEventListener('pointerdown', wake, { once: true }); addEventListener('keydown', wake, { once: true });
lastMile = installFoley({ sfx, play, has, SS, ac, safe, hasGun, needGun, voices, voiceOn: () => vBusy, nodes: () => ({ out, deaf, duckG, voG, gun, rev, gunA: bus.gunA }) }); // 내 총·장비·발·맞힌 소리는 foley.js 가 이어받는다
if (/[?&]bot/.test(location.search)) { window.__sfx = sfx; window.__voice = voice; }
export const audioDebug = () => ({ ...music.debug(), ctx: ctx && ctx.state, bufs: Object.keys(buf).length, names: Object.keys(buf), vo: Object.keys(buf).filter((k) => k.startsWith('vo:')).length });
// 첨단 장비의 이어지는 소리: 속도에 따라 높이가 달라지고, 크기가 0이 되면 멈춘다
export const techLoop = safe((n, vol = 0, rate = 1) => { let L = loops[n]; const c = ac(); if (!L) { if (!has(n) || vol <= 0.002) return; const s = c.createBufferSource(), g = c.createGain(); s.buffer = buf[n]; s.loop = true; g.gain.value = 0; s.connect(g).connect(out); s.start(); L = loops[n] = { s, g }; } if (vol <= 0.002) { delete loops[n]; L.g.gain.setTargetAtTime(0, c.currentTime, 0.06); L.s.stop(c.currentTime + 0.4); return; } L.g.gain.setTargetAtTime(vol, c.currentTime, 0.09); L.s.playbackRate.setTargetAtTime(rate, c.currentTime, 0.12); });
// 자리가 있는 이어지는 소리: 이름표마다 따로 울리고, 방향과 막힘(높은 소리 깎기)이 이어서 바뀐다
const atL = {};
export const techAt = safe((id, n, vol = 0, rate = 1, pan = 0, lp = 9000) => { let L = atL[id]; const c = ac(); if (!L) { if (!n || !has(n) || vol <= 0.002) return; const s = c.createBufferSource(), f = c.createBiquadFilter(), p = c.createStereoPanner(), g = c.createGain(); s.buffer = buf[n]; s.loop = true; f.type = 'lowpass'; f.frequency.value = lp; p.pan.value = pan; g.gain.value = 0; s.connect(f).connect(p).connect(g).connect(out); s.start(0, Math.random() * s.buffer.duration); L = atL[id] = { s, g, f, p }; } const t = c.currentTime; if (vol <= 0.002) { delete atL[id]; L.g.gain.setTargetAtTime(0, t, 0.05); L.s.stop(t + 0.35); return; } L.g.gain.setTargetAtTime(vol, t, 0.08); L.s.playbackRate.setTargetAtTime(rate, t, 0.1); L.p.pan.setTargetAtTime(pan, t, 0.08); L.f.frequency.setTargetAtTime(lp, t, 0.09); });
