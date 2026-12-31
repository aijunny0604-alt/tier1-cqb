// 물건마다 다른 습득 소리: 집기 → 재질 → 마무리를 한 녹음에 담아 두고(public/assets/audio/fo/pu-*), 짧게 쓸 때는 그 가운데 재질이 드러나는 구간만 낸다.
// 손은 하나다: 새 소리가 나면 앞 소리는 바로 물러난다. 희귀한 물건은 같은 재질을 더 묵직하고 또렷하게 낸다
export const PUN = { 'pu-ar': 3, 'pu-ak': 3, 'pu-smg': 3, 'pu-pump': 3, 'pu-auto': 3, 'pu-pis': 3, ...Object.fromEntries('optic supp muz brl rail grip stock mag laser spring rifle akm smgm pism hull frag flash charge vest plate helm glove knee boot med crate pill samp cash gold watch chip data tool note evid scout fpv rover batt fit forge'.split(' ').map((k) => ['pu-' + k, 2])) };
const GUN = { g19: 'pis', mpx: 'smg', mp7: 'smg', uzi: 'smg', m870: 'pump', m1014: 'auto' }, GR = { marsl: 0.95, hk416: 0.97, aksu: 1.07, ak12: 0.96, ak105: 1.02, mp7: 1.07, uzi: 0.9 };
const ONE = { med: 'med', pill: 'pill', mre: 'note', plate: 'plate', fl: 'flash', fr: 'frag', ch: 'charge', cash: 'cash', watch: 'watch', gold: 'gold', chip: 'chip', data: 'data', tool: 'tool', samp: 'samp', crate: 'crate', ar: 'vest', hd: 'helm', gl: 'glove', kn: 'knee', bt: 'boot', scout: 'scout', rover: 'rover', fpv: 'fpv', jam: 'charge', radar: 'batt', dog: 'rover', ugv: 'crate', dogx: 'rover', ugvx: 'crate', batt: 'batt', ammo: 'rifle', nade: 'frag' };
const AM = { rifle: 'rifle', ak: 'akm', smg: 'smgm', pistol: 'pism', shot: 'hull' }, AR = { ap: 0.93, slug: 0.91, inc: 0.96, sub: 0.96, hp: 1.04 };
const PT = { optic: 'optic', muzzle: 'muz', hg: 'rail', cover: 'rail', grip: 'grip', pgrip: 'grip', stock: 'stock', mag: 'mag', laser: 'laser', brl: 'brl', trig: 'spring', gas: 'spring' };
const PX = { supp: 'supp', suppk: 'supp', salvo: 'supp', kcan: 'supp', kpbs: 'supp', tir: 'supp', ins: 'supp', poly: 'grip', kpol: 'grip', drum: 'rifle', k60: 'rifle', kdrum: 'rifle', sad: 'hull', ktri: 'rail' }; // 같은 자리라도 재질이 다른 부품
const PR = { lpvo: 0.9, x25: 0.94, prism: 0.95, spec: 0.92, holo3: 0.93, rus: 0.93, reddot: 1.08, micro: 1.1, rmr: 1.12, supp: 0.95, suppk: 1.06, tir: 1.08, kpbs: 0.93, prs: 0.93, slim: 1.06, pdw: 1.08, poly: 0.86, kpol: 0.84, drum: 0.86, k60: 0.92, kdrum: 0.82, ext: 0.94, m20: 1.08, stanag: 0.95, mini: 1.08, plamp: 1.08, combo: 0.94, dual: 0.94, short: 1.1, long: 0.92, stop: 1.1 };
const NT = { n3: 'evid', n8: 'evid', n9: 'evid', n12: 'evid' }, CR = [[/무전기/, 'batt', 0.9], [/변압기|금고/, 'tool', 0.88], [/쌀자루/, 'vest', 0.88], [/가방/, 'med', 0.94], [/장부/, 'note', 0.94], [/증거/, 'evid', 0.94], [/표본/, 'samp', 0.94]];
// 물건 → [소리 갈래, 음높이]. 모르는 물건은 null (부르는 쪽이 가방 뒤지는 소리로 대신한다)
export function pickClass(it) {
  const e = typeof it === 'string' ? { k: it } : it || {}, [t, a, b] = (e.k || '').split(':');
  if (t === 'gun') return [GUN[e.w] || (/^ak/.test(e.w || '') ? 'ak' : 'ar'), GR[e.w] || 1]; if (t === 'am') return AM[a] ? [AM[a], AR[b] || 1] : null; if (t === 'p') { const c = PX[b] || PT[a]; return c ? [c, PR[b] || 1] : null; }
  if (t === 'note') return [NT[a] || 'note', 1]; if (t === 'crate') { const c = CR.find((x) => x[0].test(e.nm || '')); return c ? [c[1], c[2]] : ['crate', 1]; } return ONE[t] ? [ONE[t], a === 'heavy' ? 0.93 : a === 'light' ? 1.05 : 1] : null;
}
// 짧게 쓸 때 들려줄 구간 [시작, 길이]초. 총은 약실 확인, 나머지는 처음 손에 잡히는 순간
const CUT = { ar: [0.4, 0.36], ak: [0.39, 0.36], smg: [0.26, 0.32], pump: [0.37, 0.42], auto: [0.4, 0.38], pis: [0.17, 0.24], optic: [0, 0.27], supp: [0, 0.24], stock: [0, 0.29], spring: [0, 0.3], vest: [0, 0.3], cash: [0, 0.3], glove: [0, 0.26], boot: [0, 0.26], med: [0.02, 0.3], samp: [0, 0.26], scout: [0, 0.24], rover: [0, 0.24], tool: [0, 0.27], note: [0.1, 0.28] }, C0 = [0, 0.23];

const GN = { ar: 1.29, glove: 1.29, knee: 1.29, ak: 1.59, smg: 1.70, pump: 1.55, auto: 1.48, pis: 1.55, optic: 1.12, supp: 0.88, muz: 1.15, brl: 0.83, rail: 1.20, laser: 1.14, spring: 1.22, akm: 0.84, smgm: 1.12, pism: 1.23, hull: 0.90, flash: 1.03, charge: 0.81, vest: 0.97, plate: 1.08, helm: 1.19, boot: 1.04, med: 0.82, crate: 0.75, pill: 1.36, samp: 1.35, cash: 1.36, watch: 1.62, chip: 1.12, note: 1.36, evid: 1.24, scout: 1.08, fpv: 1.15 }; // 게임 안에서 잰 크기로 맞춘 갈래별 음량. 총과 방어구는 몸집만큼 2dB 남짓 크다
const POCKET = ['f:rum-1', 'f:rum-2']; // 주머니를 뒤지는 가벼운 천 소리만(여행 가방 녹음은 저음이 재질을 덮는다)

const BARE = { '': 1, std: 1, none: 1, iron: 1 }; // 따로 달린 것이 없는 상태

export function installPick({ sfx, old, safe, play, has, net, voiceOn, F, R }) {
  let cur = [], tok = 0, lastT = -9, wait = [];
  const ok = (c) => c && has(`f:pu-${c[0]}-1`), later = (ms, f) => { const k = tok; setTimeout(() => { if (k === tok) try { f(); } catch (e) { /* 소리 하나 빠져도 그만 */ } }, ms); };
  const cut = () => { const t = net().c.currentTime; tok++; for (const g of cur) g.gain.setTargetAtTime(0, t, 0.014); cur = []; };
  // 총성 뒤에 물러난 손 소리 음량을 반쯤 되돌려 전투 중에도 들리고, 고요할 때는 지나치게 커지지 않게 한다
  const level = (n) => Math.max(0.86, Math.min(1.6, Math.pow(1.4 / Math.max(0.2, n.near.gain.value), 0.55))) * (voiceOn() ? 0.75 : 1);
  function one(list, vol, rate, { seat = 'hand', win, q = 0, lp } = {}) { // win: [시작, 길이] 구간만 낸다
    const n = net(), c = n.c, t = c.currentTime, G = c.createGain(); let top; G.connect(n.seat[seat] || n.soft);
    const hi = c.createBiquadFilter(); hi.type = 'highshelf'; hi.frequency.value = 2600; hi.gain.value = q > 2 ? 6 : q > 1 ? 5 : 3; hi.connect(G); top = hi;
    if (q > 1) { const lo = c.createBiquadFilter(); lo.type = 'lowshelf'; lo.frequency.value = 260; lo.gain.value = q > 2 ? 3 : 2.5; hi.disconnect(); hi.connect(lo).connect(G); rate *= q > 2 ? 0.93 : 0.96; vol *= q > 2 ? 0.97 : 0.98; }
    if (win) { const E = c.createGain(), end = t + win[1] / rate; E.gain.setValueAtTime(win[0] ? 0 : 1, t); if (win[0]) E.gain.linearRampToValueAtTime(1, t + 0.005); E.gain.setValueAtTime(1, end - 0.07); E.gain.linearRampToValueAtTime(0, end); E.connect(top); top = E; }
    const s = play(list, vol * (GN[(/^f:pu-(\w+)-/.exec(list[0]) || [])[1]] || 1) * level(n), rate * (0.985 + R() * 0.03), { dest: top, rev: 0, exact: true, at: win ? win[0] : 0, lp }); if (!s) { G.disconnect(); return null; } if (win) s.stop(t + win[1] / rate + 0.02); s.onended = () => { G.disconnect(); cur = cur.filter((x) => x !== G); }; cur.push(G); return s;
  }
  const brief = (c, vol, o) => one(F['pu-' + c[0]], vol, c[1], { win: CUT[c[0]] || C0, ...o });
  // 줍기. o.q 등급. 한꺼번에 여러 개를 주우면 겹치지 않고 차례로 짧게 이어진다(서로 다른 것 세 개까지)
  function next() { const w = wait.shift(); if (!w) return; cut(); brief(w.c, w.vol * 0.85, { q: w.q }); if (wait.length) later(170, next); }
  sfx.pick = safe((it, vol = 0.4, o = {}) => {
    const c = pickClass(it), key = typeof it === 'string' ? it : (it && it.k) || ''; if (!ok(c)) return old.pick(key, vol); const n = net(), t = n.c.currentTime;
    if (o.pan != null || o.lp || o.d != null) { const v = vol * 0.9 * Math.max(0, 1 - (o.d || 0) / 15); if (v > 0.02) play(F['pu-' + c[0]], v * (GN[c[0]] || 1), c[1], { dest: n.soft, rev: 0.12, wet: 1, exact: true, pan: o.pan || 0, lp: o.lp || 9000 - (o.d || 0) * 380 }); return; } // 남이 줍는 소리: 멀수록 작고 둔하다. 내 손 소리를 끊지 않는다
    if (t - lastT < 0.05) { if (wait.length < 3 && !wait.some((w) => w.c[0] === c[0]) && sfx.pick.last !== c[0]) { wait.push({ c, vol, q: o.q }); if (wait.length === 1) later(210, next); } return; }
    wait = []; cut(); lastT = t; sfx.pick.last = c[0]; const s = one(F['pu-' + c[0]], vol, c[1], { q: o.q }); if (s && !/^(ar|ak|smg|pump|auto|pis|vest|note|evid|med)$/.test(c[0])) later(s.buffer.duration * 800, () => { if (!wait.length) one(POCKET, vol * 0.24, 1.04, { seat: 'bag' }); }); // 마지막에 가방으로 들어간다
  });
  // 총기 작업대에서 자리 k 를 v 로 바꾼다. was 는 달려 있던 부품: 순정이나 없음으로 되돌리면 그 부품을 떼는 소리가 난다
  sfx.attach = safe((k, v = '', was = '') => (/color/.test(k) || !has('f:pu-fit-1') ? old.attach(k) : (was && was !== v && (v === 'none' || (v in BARE && !(was in BARE)))) ? sfx.hand(`p:${k}:${was}`, 'off') : sfx.hand(`p:${k}:${v}`, 'on')));
  // 가방·보관함·상점에서 다루기: move 옮기기, on 끼우기·입기, off 떼기, buy 사기, sell 팔기, up 강화, drop 내려놓기
  sfx.hand = safe((it, how = 'move', q = 0) => {
    const c = pickClass(it), part = !!it && /^(p|am):/.test(it.k || it); if (!ok(c)) { if (how === 'buy' || how === 'sell') return sfx.confirm(); if (how === 'on' && it && it.k === 'gun') return sfx.foley('draw', it.w, 0.7); return old.kit(how === 'on' ? 'kneel' : 'pouch', 0.35); }
    wait = []; cut(); const o = { q };
    if (how === 'on') { if (part) { brief(c, 0.36, o); later(170, () => one(F['pu-fit'], 0.4, 1)); } else one(F['pu-' + c[0]], 0.42, c[1], c[0] in { ar: 1, ak: 1, smg: 1, pump: 1, auto: 1, pis: 1 } ? { q, win: [CUT[c[0]][0], 0.7] } : o); }
    else if (how === 'off') { one(F['pu-fit'], 0.32, 1.06); later(120, () => brief(c, 0.34, o)); } else if (how === 'up') { brief(c, 0.36, o); later(200, () => one(F['pu-forge'], 0.42, 1, o)); }
    else if (how === 'buy' || how === 'sell') { brief(c, how === 'buy' ? 0.38 : 0.3, o); if (c[0] !== 'cash') later(220, () => one(F['pu-cash'], how === 'buy' ? 0.17 : 0.27, 1, { win: [0.04, 0.32] })); }
    else if (how === 'drop') brief([c[0], c[1] * 0.93], 0.36, { seat: 'footR', lp: 5500, ...o }); else brief(c, 0.36, o);
  });
}
