// 오디오: CC0 녹음 샘플 + 실내 잔향(컨볼루션) + 거리/벽 차폐 + 무전 음성 큐 + 상황별 BGM. 샘플이 없으면 합성음으로 대체.
let ctx = null, nbuf = null, master = null, out = null, rev = null, revL = null, deaf = null, musG = null, voG = null, gun = null;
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
const ac = () => {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createDynamicsCompressor(); master.threshold.value = -16; master.ratio.value = 5; master.attack.value = 0.002; master.release.value = 0.18;
    out = ctx.createGain(); out.gain.value = vol0; deaf = ctx.createBiquadFilter(); deaf.type = 'lowpass'; deaf.frequency.value = 20000; deaf.Q.value = 0.3; master.connect(deaf).connect(out).connect(ctx.destination); /* deaf: 섬광탄·폭발 직후 먹먹해지는 귀 */
    rev = ctx.createConvolver(); rev.buffer = impulse(ctx, 1.25, 3.2, 0.34); const rg = ctx.createGain(); rg.gain.value = 0.55; rev.connect(rg).connect(master);
    revL = ctx.createConvolver(); revL.buffer = impulse(ctx, 2.4, 2.4, 0.16); const rl = ctx.createGain(); rl.gain.value = 0.3; revL.connect(rl).connect(master); /* 총성 긴 꼬리(복도·건물 울림) */
    musG = ctx.createGain(); musG.gain.value = mus0; musG.connect(out);
    // 총성 전용 버스: 마스터 컴프에 눌리지 않게 따로 보내고, 살짝 포화시켜 두껍게 + 벽 반사음(슬랩백) 2개
    gun = ctx.createGain(); gun.gain.value = 1; const sh = ctx.createWaveShaper(), cv = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const x = (i / 511.5) - 1; cv[i] = Math.tanh(x * 2.2) / Math.tanh(2.2); } sh.curve = cv; sh.oversample = '2x';
    const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -5; lim.ratio.value = 12; lim.attack.value = 0.001; lim.release.value = 0.09; const gg = ctx.createGain(); gg.gain.value = 0.8;
    gun.connect(sh).connect(lim).connect(gg).connect(deaf);
    for (const [t, g, f] of [[0.052, 0.3, 2600], [0.117, 0.17, 1500]]) { const dl = ctx.createDelay(0.3), dg = ctx.createGain(), df = ctx.createBiquadFilter(); dl.delayTime.value = t; dg.gain.value = g; df.type = 'lowpass'; df.frequency.value = f; gun.connect(dl).connect(df).connect(dg).connect(deaf); }
    voG = ctx.createGain(); voG.gain.value = vo0; voG.connect(master);
    nbuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = nbuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
};
export async function loadSounds(list) {
  const c = ac();
  await Promise.all(list.map(async (s) => { try { const r = await fetch(s.url); if (!r.ok) return; buf[s.name] = await c.decodeAudioData(await r.arrayBuffer()); } catch (e) { /* 샘플 없으면 합성음 사용 */ } }));
}
// o: { rev 잔향 비율, lp 저역 통과(Hz, 벽 너머·원거리), pan, dest }
function play(names, vol = 1, rate = 1, o = {}) {
  const list = (Array.isArray(names) ? names : [names]).filter(has); if (!list.length) return null;
  const c = ac(), s = c.createBufferSource(), g = c.createGain(); const lk = list.join(); let pi = (Math.random() * list.length) | 0; if (list.length > 1 && lastPick[lk] === pi) pi = (pi + 1) % list.length; lastPick[lk] = pi; s.buffer = buf[list[pi]]; /* 같은 샘플 연속 재생 방지 */
  s.playbackRate.value = rate * (o.exact ? 1 : o.tight ? 0.975 + Math.random() * 0.05 : 0.95 + Math.random() * 0.1); g.gain.value = vol; let node = s;
  if (o.lp) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; f.Q.value = 0.4; node.connect(f); node = f; }
  if (o.pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, o.pan)); node.connect(p); node = p; }
  node.connect(g); g.connect(o.dest || master);
  if (o.rev !== 0 && (!o.dest || o.dest === gun)) { const sg = c.createGain(); sg.gain.value = vol * (o.rev ?? 0.22); node.connect(sg).connect(rev); }
  if (o.tail && revL) { const tg = c.createGain(); tg.gain.value = vol * o.tail; node.connect(tg).connect(revL); }
  s.start(); return s;
}
function noise(dur, freq, vol, type = 'lowpass', wet = 0) {
  const c = ac(), s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  s.buffer = nbuf; f.type = type; f.frequency.value = freq;
  g.gain.setValueAtTime(vol, c.currentTime); g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
  s.connect(f).connect(g).connect(master); if (wet) { const w = c.createGain(); w.gain.value = wet; g.connect(w).connect(rev); } s.start(c.currentTime, Math.random() * 0.5, dur);
}
function noiseTo(dest, dur, freq, vol, type) {
  const c = ac(), s2 = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s2.buffer = nbuf; f.type = type; f.frequency.value = freq; f.Q.value = type === 'bandpass' ? 0.8 : 0.5;
  g.gain.setValueAtTime(vol, c.currentTime); g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur); s2.connect(f).connect(g).connect(dest); s2.start(c.currentTime, Math.random() * 0.5, dur + 0.02);
}
function tone(freq, dur, vol, type = 'sine', to = freq, dest) {
  const c = ac(), o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, c.currentTime); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), c.currentTime + dur);
  g.gain.setValueAtTime(vol, c.currentTime); g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
  o.connect(g).connect(dest || master); o.start(); o.stop(c.currentTime + dur);
}
const safe = (fn) => (...a) => { try { return fn(...a); } catch (e) { /* 오디오 불가 환경 무시 */ } };
const SHOT = { mk18: ['rifle-shot-1', 'rifle-shot-2'], hk416: ['rifle-shot-1', 'rifle-shot-2'], mp7: ['suppressed-shot-1', 'suppressed-shot-2', 'suppressed-shot-3'], m870: ['shotgun-shot-1', 'shotgun-shot-2'], g19: ['pistol-shot-1', 'pistol-shot-2'], ak: ['ak-shot-1', 'ak-shot-2', 'ak-shot-3'], uzi: ['smg-shot-1', 'smg-shot-2'] };
const BODY = { mk18: [150, 0.5], hk416: [140, 0.5], m870: [95, 0.85], g19: [210, 0.3], ak: [115, 0.65], uzi: [190, 0.35] }; // 총성 저역 타격감 [Hz, 세기]
let heartT = null;
const GEAR = ['gear-1', 'gear-2', 'gear-3', 'gear-4', 'gear-5', 'gear-6', 'gear-7', 'gear-8'];
function deafen(f, t) { const c = ac(); deaf.frequency.cancelScheduledValues(c.currentTime); deaf.frequency.setValueAtTime(f, c.currentTime); deaf.frequency.exponentialRampToValueAtTime(20000, c.currentTime + t); }
export const sfx = {
  // vol: 거리 감쇠(0~1), o.muffled: 벽 너머, o.own: 플레이어 본인 사격
  shot: safe((w, vol = 1, o = {}) => {
    const c = ac(), sup = w.id === 'mp7', far = vol < 0.45, lp = o.muffled ? 700 + vol * 900 : far ? 2200 + vol * 9000 : 0, own = !!o.own;
    const direct = (o.muffled ? 0.45 : 1) * vol * (own ? 1.15 : 1) * (0.92 + Math.random() * 0.16), wet = sup ? 0.12 : o.muffled ? 0.9 : 0.3 + (1 - vol) * 0.45;
    if (!play(SHOT[w.id], 0.8 * direct, 1, { lp, rev: wet, pan: o.pan, dest: gun, tight: true, tail: o.muffled || sup ? 0 : 0.35 })) { if (w.noise < 10) noise(0.07, 2600, 0.12 * vol, 'bandpass'); else { noise(0.14, 1800, 0.42 * vol, 'lowpass', 0.5); tone(160, 0.09, 0.3 * vol, 'square', 50); } return; }
    const b = BODY[w.id];
    if (b && !sup) play(SHOT[w.id], b[1] * 1.5 * direct, 0.56, { lp: 380 + b[0], rev: o.muffled ? 0.5 : 0.25, pan: o.pan, dest: gun, tight: true, tail: o.muffled ? 0 : 0.5 }); // 같은 녹음을 낮게 겹쳐 저역 몸통 보강(합성음 없음)
  }),
  casing: safe((vol = 0.2, surf = 'concrete') => { // 탄피: 바닥 재질에 따라 다르게, 한 번 더 튀는 소리
    if (surf === 'carpet') { play(['casing-soft-1', 'casing-soft-2', 'casing-soft-3'], vol * 0.35, 1.5, { rev: 0.05 }); return; }
    const L = ['shell-casing-1', 'shell-casing-2', 'shell-casing-3', 'casing-floor-1', 'casing-floor-2'], r = surf === 'wood' ? 0.86 : 1, pan = Math.random() * 0.8 - 0.4;
    play(L, vol, r, { rev: 0.35, pan }); setTimeout(() => { try { play(L, vol * 0.4, r * 1.18, { rev: 0.35, pan }); } catch (e) { /* */ } }, 110 + Math.random() * 110);
  }),
  locked: safe(() => { play(['door-locked-1', 'door-locked-2'], 0.5, 1, { rev: 0.25 }); setTimeout(() => { try { play(['door-locked-1'], 0.35, 1.1, { rev: 0.25 }); } catch (e) { /* */ } }, 140); }), // 잠긴 문 손잡이(녹음)
  reload: safe((w, vol = 0.6, total = 0) => { // 시작: 탄창 멈치·장비 소리 / 본 녹음은 노리쇠 소리가 재장전 완료 시점에 맞게 늦춰 재생
    const n = w.id === 'g19' ? (Math.random() < 0.5 && buf['reload-pistol-2'] ? 'reload-pistol-2' : 'reload-pistol') : w.id === 'm870' ? 'shotgun-pump' : 'reload-rifle', d = buf[n] ? buf[n].duration : 0, wait = Math.max(0, total - d - 0.05);
    if (wait > 0.15) { play(['mag-click-1', 'mag-click-2'], vol * 0.55, 1, { rev: 0.12 }); play(GEAR, vol * 0.35, 1, { rev: 0.1 }); }
    setTimeout(() => { try { if (!play(n, vol, 1, { rev: 0.12 })) play(['mag-click-1'], vol, 1, { rev: 0.12 }); } catch (e) { /* */ } }, wait * 1000);
  }),
  bang: safe((near) => { if (!play(['flashbang-bang-1', 'flashbang-bang-2'], 1, 1, { rev: 0.9 })) noise(0.6, 5000, 0.9, 'lowpass', 0.8); play(['explosion-low'], 0.5, 1.25, { rev: 0.6 }); if (near) { deafen(420, 5.5); if (!play('ear-ring', 0.5, 1, { rev: 0 })) tone(3400, 2.6, 0.1); } else deafen(2600, 1.2); }),
  boom: safe(() => { if (!play(['bang-heavy', 'explosion-crunch'], 1, 1, { rev: 0.9 })) noise(0.9, 500, 1.0, 'lowpass', 0.8); play(['explosion-low'], 0.8, 1, { rev: 0.7 }); play(['door-break-1', 'door-break-2', 'wood-break'], 0.8); deafen(1100, 2.4); for (const t of [160, 330, 520]) setTimeout(() => { try { play(['debris-wood-1', 'debris-wood-2', 'debris-wood-3', 'debris-wood-4', 'debris-wood-5', 'debris-wood-6', 'debris-rock-1', 'debris-rock-3'], 0.3, 1, { rev: 0.5, pan: Math.random() * 1.2 - 0.6 }); } catch (e) { /* */ } }, t + Math.random() * 80); }), // 파편 떨어지는 소리
  door: safe((close) => { if (!play(close ? ['door-close-1', 'door-close-2'] : ['door-open-1', 'door-open-2', 'door-creak-1'], 0.55, 1, { rev: 0.3 })) noise(0.12, 400, 0.35); }),
  doorBreak: safe(() => { if (!play(['door-kick-1', 'door-kick-2'], 0.95, 1, { rev: 0.6 })) noise(0.2, 300, 0.6, 'lowpass', 0.6); play(['debris-wood-2', 'debris-wood-4'], 0.3, 1, { rev: 0.4 }); }),
  click: safe(() => { if (!play(['ui-click'], 0.4, 1, { rev: 0 })) noise(0.03, 3000, 0.2, 'highpass'); }),
  confirm: safe(() => { if (!play(['ui-confirm', 'ui-click'], 0.25, 1, { rev: 0 })) tone(880, 0.08, 0.12, 'triangle', 1320); }),
  radio: safe(() => { if (!play(['radio-in'], 0.14, 1, { rev: 0, dest: voG })) { tone(1250, 0.05, 0.05, 'square'); noise(0.06, 3200, 0.05, 'bandpass'); } }),
  shout: safe(() => { voice('hands-up', '알파-1', true); }),
  cuff: safe(() => { if (!play(['handcuff-ratchet', 'zip-tie', 'handcuff-click'], 0.7, 1, { rev: 0.15 })) { noise(0.04, 4200, 0.25, 'highpass'); setTimeout(() => noise(0.03, 5200, 0.2, 'highpass'), 90); } }),
  hit: safe((vol = 0.6) => { if (!play(['body-hit-1', 'body-hit-2', 'body-hit-3'], vol, 1, { rev: 0.15 })) noise(0.08, 700, 0.3); }),
  step: safe((vol = 0.12, surf = 'concrete', o = {}) => { // 바닥 재질별 발소리 + 장비 스치는 소리
    const L = surf === 'carpet' ? ['footstep-carpet-1', 'footstep-carpet-2', 'footstep-carpet-3'] : surf === 'wood' ? ['footstep-wood-1', 'footstep-wood-2', 'footstep-wood-3'] : ['footstep-concrete-1', 'footstep-concrete-2', 'footstep-concrete-3', 'footstep-concrete-4'];
    play(L, vol * (surf === 'carpet' ? 1.25 : 1), surf === 'tile' ? 1.08 : 1, { rev: surf === 'carpet' ? 0.1 : 0.35, lp: o.lp, pan: o.pan });
    if (o.gear && Math.random() < 0.3 + o.gear * 0.4) play(GEAR, vol * o.gear * 0.55, 1, { rev: 0.1 }); // 장비·옷 스치는 소리(녹음)
  }),
  fall: safe((vol = 0.5) => { play(['body-fall', 'body-fall-wood'], vol, 1, { rev: 0.3 }); }),
  impact: safe((vol = 0.3, mat = 'wall') => { // 재질별 피탄음. 도비탄 소리는 가끔만
    const ric = mat !== 'wood' && Math.random() < 0.14, pan = Math.random() * 1.2 - 0.6;
    play(ric ? ['ricochet-1', 'ricochet-2', 'ricochet-3'] : mat === 'wood' ? ['bullet-impact-wood-1', 'bullet-impact-wood-2'] : mat === 'metal' ? ['bullet-impact-metal-1', 'bullet-impact-metal-2'] : ['bullet-impact-wall-1', 'bullet-impact-wall-2'], vol * (ric ? 0.75 : 1), 1, { rev: 0.4, pan });
    if (!ric && Math.random() < 0.6) setTimeout(() => { try { play(mat === 'wood' ? ['debris-wood-3', 'debris-wood-4'] : ['debris-rock-1', 'debris-rock-2', 'debris-rock-3', 'debris-rock-4', 'debris-rock-5'], vol * 0.35, 1.2, { rev: 0.3, pan }); } catch (e) { /* */ } }, 60); // 부스러기(녹음)
  }),
  whiz: safe((vol = 0.3) => { if (!play(['bullet-whiz', 'bullet-whiz-1', 'bullet-whiz-2'], vol, 1, { rev: 0.1, pan: Math.random() * 1.6 - 0.8 })) { const c = ac(), s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = nbuf; f.type = 'bandpass'; f.Q.value = 6; f.frequency.setValueAtTime(5200, c.currentTime); f.frequency.exponentialRampToValueAtTime(1400, c.currentTime + 0.12); g.gain.setValueAtTime(vol * 0.5, c.currentTime); g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.13); s.connect(f).connect(g).connect(master); s.start(c.currentTime, Math.random() * 0.5, 0.14); } }),
  beep: safe((vol = 0.3) => { if (!play('radio-beep', vol * 0.5, 1.6, { rev: 0.2, exact: true })) tone(1900, 0.07, vol * 0.4, 'square'); }),
  heart: safe((on) => { // 체력 위험 시 심장 박동
    if (!on) { clearInterval(heartT); heartT = null; return; } if (heartT) return;
    const beat = () => { if (!play('heartbeat', 0.5, 1, { rev: 0, exact: true })) { tone(58, 0.14, 0.5, 'sine', 38); setTimeout(() => tone(52, 0.12, 0.35, 'sine', 34), 190); } };
    beat(); heartT = setInterval(beat, has('heartbeat') ? Math.max(700, buf.heartbeat.duration * 1000) : 820);
  }),
};

// ── 무전 음성: 겹치지 않게 큐로 재생, 호출 부호별로 음색을 조금씩 달리함
const RATE = { '알파-1': 1.0, '알파-2': 1.03, '알파-3': 0.97, '알파-4': 1.045, '알파': 1.0, '본부': 1.0 }; // 음높이가 인위적으로 들리지 않게 차이는 작게
const vq = []; let vBusy = false; const said = {};
const ESS = new Set(['leader-down', 'man-down', 'leader-up', 'revived', 'surrender', 'hvt-id', 'locked', 'no-charge', 'no-bang', 'bomb-found', 'defused', 'pistol-switch', 'hands-up', 'go-go', 'fire-hole', 'room-clear', 'mirror']); // '핵심만'에서 들리는 분대 대사
function vNext() {
  const it = vq.shift(); if (!it) { vBusy = false; return; } vBusy = true;
  const c = ac(), b = buf['vo:' + it.key]; if (!b) { vBusy = false; return vNext(); }
  play(['radio-in'], 0.06 + 0.12 * nz0, 1, { rev: 0, dest: voG });
  setTimeout(() => { try {
    const s = play('vo:' + it.key, 1, RATE[it.who] || 1, { rev: 0, dest: voG, exact: true }); if (!s) { vBusy = false; return vNext(); }
    if (nz0 > 0.01) { const n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); n.buffer = buf['radio-static'] || nbuf; n.loop = true; f.type = 'bandpass'; f.frequency.value = 1900; f.Q.value = 0.6; g.gain.value = (buf['radio-static'] ? 0.3 : 0.09) * nz0; n.connect(f).connect(g).connect(voG); n.start(c.currentTime, Math.random() * 0.5); n.stop(c.currentTime + b.duration + 0.05); } // 무전 잡음(옵션)
    s.onended = () => { try { if (nz0 > 0.01) play('radio-out-2', 0.05 + 0.2 * nz0, 1, { rev: 0, dest: voG }); } catch (e) { /* 무시 */ } setTimeout(vNext, 140); };
  } catch (e) { vBusy = false; } }, 70);
}
export const voice = safe((key, who, urgent) => {
  if (!key || !has('vo:' + key)) return false;
  if (chat0 <= 0 || (chat0 < 2 && !key.startsWith('hq-') && !ESS.has(key))) return false; // 대사 빈도 옵션
  const now = performance.now(); if (!urgent && now - (said[key] || -1e9) < 7000) return false; said[key] = now; // 같은 대사 연속 방지
  if (vq.some((q) => q.key === key)) return false;
  if (urgent) vq.unshift({ key, who }); else { if (vq.length >= 2) vq.shift(); vq.push({ key, who }); }
  if (!vBusy) vNext(); return true;
});

// ── BGM / 환경음: 스트리밍 재생 + 크로스페이드. combat은 교전이 식으면 tension으로 복귀
const tracks = {}, els = {}; let curM = null, wantM = null, heatT = 0, amb = false;
export function registerMusic(name, url) { tracks[name] = url; }
function mEl(name) {
  if (els[name] || !tracks[name]) return els[name];
  const c = ac(), a = new Audio(tracks[name]); a.loop = !/^(win|fail)$/.test(name); a.preload = 'auto';
  const g = c.createGain(); g.gain.value = 0; c.createMediaElementSource(a).connect(g).connect(name === 'room-tone' ? out : musG); return (els[name] = { a, g, name });
}
const fade = (e, to, t = 1.6) => { const c = ac(); e.g.gain.cancelScheduledValues(c.currentTime); e.g.gain.setValueAtTime(e.g.gain.value, c.currentTime); e.g.gain.linearRampToValueAtTime(to, c.currentTime + t); };
const GAIN = { menu: 0.55, tension: 1.0, combat: 0.6, win: 0.8, fail: 0.9 }; // 원본 음량 차이 보정
export const music = {
  set: safe((name) => {
    wantM = name; ac();
    if (curM === name) return;
    if (curM && els[curM]) { const old = els[curM]; fade(old, 0, 1.4); setTimeout(() => { if (curM !== old.name) old.a.pause(); }, 1600); }
    curM = name; const e = name && mEl(name); if (!e) return;
    if (!e.a.loop) e.a.currentTime = 0; e.a.play().catch(() => {}); fade(e, GAIN[name] ?? 0.7, name === 'combat' ? 0.5 : 1.8);
  }),
  heat: safe(() => { heatT = performance.now(); if (curM === 'tension') music.set('combat'); }), // 교전 발생
  tick: safe(() => { if (curM === 'combat' && performance.now() - heatT > 9000) music.set('tension'); }),
  ambience: safe((on) => { amb = on; const e = mEl('room-tone'); if (!e) return; if (on) { e.a.play().catch(() => {}); fade(e, 0.35, 2); } else { fade(e, 0, 1); setTimeout(() => { if (!amb) e.a.pause(); }, 1100); } }),
};
// 브라우저 자동재생 제한: 첫 입력 때 컨텍스트를 깨우고 대기 중인 곡을 시작
const wake = () => { try { ac(); const w = wantM; if (w) { curM = null; music.set(w); } if (amb) music.ambience(true); } catch (e) { /* 무시 */ } };
addEventListener('pointerdown', wake, { once: true }); addEventListener('keydown', wake, { once: true });
export const audioDebug = () => ({ tracks: Object.keys(tracks), els: Object.keys(els).map((k) => k + ':' + els[k].a.readyState + (els[k].a.paused ? 'p' : 'r') + (els[k].a.error ? 'E' + els[k].a.error.code : '')), curM, wantM, ctx: ctx && ctx.state, bufs: Object.keys(buf).length, names: Object.keys(buf), vo: Object.keys(buf).filter((k) => k.startsWith('vo:')).length });
