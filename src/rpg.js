// 도시 임무: 물건·등급·의뢰·사건·성장 규칙과 저장. 화면이나 3D에 기대지 않는 순수한 규칙만 둔다
import { KINDS, TIER, kindOf } from './kinds.js';
import { WEAPONS, ARMORS, xpNeed, TECH, TECHK, HANDK } from './data.js';
import { NOTES, CHAP, STEPS, chapOf, nextMain, stepOf } from './story.js';
import { SLOTS, slotsFor, applyMods, modsOf } from './gunmods.js';
import { KV } from './gunkit.js';
const rnd = Math.random, ri = (a, b) => a + Math.floor(rnd() * (b - a + 1)), pick = (a) => a[Math.floor(rnd() * a.length)];

// ───────── 등급 · 티어 ─────────
export const RAR = ['일반', '정예', '특수', '티어 원'], RCOL = TIER;
export const TIERS = { 4: { lv: 1, n: '신입 대원', hp: 0, sp: 1, mv: 1, rl: 1 }, 3: { lv: 5, n: '숙련 대원', hp: 10, sp: 0.95, mv: 1.02, rl: 0.96 }, 2: { lv: 10, n: '정예 대원', hp: 22, sp: 0.9, mv: 1.04, rl: 0.92 }, 1: { lv: 16, n: '티어 원', hp: 36, sp: 0.84, mv: 1.07, rl: 0.87 } };
export const tierOf = (o) => (o.lvl >= 16 ? 1 : o.lvl >= 10 ? 2 : o.lvl >= 5 ? 3 : 4);

// ───────── 탄 ─────────
export const CLS = { mk18: 'rifle', hk416: 'rifle', marsl: 'rifle', mpx: 'smg', mp7: 'smg', uzi: 'smg', m870: 'shot', m1014: 'shot', ak: 'ak', ak74m: 'ak', ak105: 'ak', ak12: 'ak', aksu: 'ak', g19: 'pistol' };
export const CLSN = { rifle: '소총', smg: '기관단총', shot: '산탄총', ak: 'AK', pistol: '권총' };
export const AMMO = {
  std: { n: '보통탄', d: '기본 탄', v: 1, c: '#b9b59f', q: 0 },
  ap: { n: '철갑탄', d: '방탄복을 뚫는다 · 맨몸 위력 약간↓', v: 2.6, c: '#86b4dd', q: 2, ap: 0.75, flesh: 0.94, zed: 0.9 },
  hp: { n: '할로포인트', d: '맨몸·감염자 위력↑ · 방탄복에 약함', v: 1.9, c: '#c98a5e', q: 1, ap: -0.35, flesh: 1.32, zed: 1.4 },
  sub: { n: '아음속탄', d: '총소리 절반 · 위력 약간↓', v: 1.7, c: '#8f86b8', q: 1, noise: 0.5, flesh: 0.92, zed: 0.92, ap: 0 },
  inc: { n: '소이 산탄', d: '맞은 감염자가 3초 동안 불탄다', v: 2.8, c: '#e4794c', q: 2, zed: 1.15, burn: 1, ap: 0, flesh: 1.1 },
  slug: { n: '슬러그탄', d: '굵은 탄 한 발 · 멀리, 정확하게', v: 2.2, c: '#d9d6cc', q: 1, slug: 1, ap: 0.4 },
};
export const AMMOS = { rifle: ['std', 'ap', 'hp', 'sub'], smg: ['std', 'hp', 'ap', 'sub'], shot: ['std', 'slug', 'inc'], ak: ['std', 'ap'], pistol: ['std', 'hp'] };
const AV = { rifle: 32, smg: 24, shot: 26, ak: 26, pistol: 14 };
export const ammoKey = (wid, t = 'std') => `am:${CLS[wid]}:${t}`;

// ───────── 총 · 방호구 · 배낭 · 물건 ─────────
const GV = { mk18: 900, hk416: 1500, marsl: 2100, mpx: 800, mp7: 1100, uzi: 320, m870: 700, m1014: 1700, ak: 480, aksu: 640, ak74m: 1000, ak105: 1350, ak12: 1850, g19: 200 }, GW = { mk18: 3.2, hk416: 3.6, marsl: 3.8, mpx: 2.6, mp7: 2.2, uzi: 2.6, m870: 3.4, m1014: 3.8, ak: 3.6, aksu: 2.7, ak74m: 3.4, ak105: 3.2, ak12: 3.5, g19: 0.8 };
export const GUNS = Object.keys(GV).filter((k) => k !== 'g19');
const BASE = { ak: { ...WEAPONS.ak, desc: '노획한 자동소총 · 탄창을 구하기 쉽다', dmg: 42, spread: 0.038 }, uzi: { ...WEAPONS.uzi, desc: '노획한 기관단총 · 연사↑ 정확↓', dmg: 23, spread: 0.055, range: 25 } };
export const baseGun = (wid) => BASE[wid] || WEAPONS[wid];
export const AR = {
  light: { ...ARMORS.light, v: 400, w: 4, q: 0, look: 'light', short: '경량 조끼' }, bite: { name: '물림 방호복', short: '물림 방호복', desc: '방호 90 · 기동 103% · 감염자 피해 -40%', armor: 90, speed: 1.03, zed: 0.6, v: 950, w: 4, q: 1, look: 'light' },
  heavy: { ...ARMORS.heavy, v: 1100, w: 8, q: 1, look: 'heavy', short: '중장갑' }, elite: { name: '티어 원 캐리어', short: '티어 원 캐리어', desc: '방호 165 · 기동 100%', armor: 165, speed: 1, v: 3200, w: 5, q: 3, look: 'heavy' },
};
// 부위별 방어구. 계열 넷(경량·방역·돌파·티어 원)이 다섯 부위에 하나씩 있고, 같은 계열을 모으면 세트 효과가 붙는다
// armor 방호, speed 이동, reload·spread 재장전·탄 퍼짐 배율, zed 감염자에게 받는 피해 배율
export const PARTN = { hd: '헬멧', ar: '방탄복', gl: '장갑', kn: '무릎 보호대', bt: '군화' }, GSLOT = Object.keys(PARTN), isGear = (k) => k.split(':')[0] in PARTN;
const GEAR = { ar: AR,
  hd: { light: { name: '경량 헬멧', armor: 12, v: 260, q: 0 }, bite: { name: '방역 헬멧', armor: 14, zed: 0.94, v: 520, q: 1 }, heavy: { name: '돌파 헬멧', armor: 28, speed: 0.99, v: 700, q: 1 }, elite: { name: '티어 원 헬멧', armor: 26, spread: 0.97, v: 1900, q: 3 } },
  gl: { light: { name: '경량 장갑', reload: 0.96, v: 180, q: 0 }, bite: { name: '방역 장갑', reload: 0.97, zed: 0.94, v: 380, q: 1 }, heavy: { name: '돌파 장갑', armor: 6, reload: 0.97, spread: 0.97, v: 460, q: 1 }, elite: { name: '티어 원 장갑', reload: 0.9, spread: 0.95, v: 1500, q: 3 } },
  kn: { light: { name: '경량 무릎 보호대', armor: 6, v: 160, q: 0 }, bite: { name: '방역 무릎 보호대', armor: 8, zed: 0.95, v: 340, q: 1 }, heavy: { name: '돌파 무릎 보호대', armor: 16, v: 480, q: 1 }, elite: { name: '티어 원 무릎 보호대', armor: 14, speed: 1.01, v: 1400, q: 3 } },
  bt: { light: { name: '경량 군화', speed: 1.03, v: 220, q: 0 }, bite: { name: '방역 군화', speed: 1.02, zed: 0.95, v: 420, q: 1 }, heavy: { name: '돌파 군화', armor: 6, speed: 1.01, v: 460, q: 1 }, elite: { name: '티어 원 군화', speed: 1.05, v: 1600, q: 3 } } };
export const SETS = { light: { n: '경량', 3: ['이동 4% 빠름', { speed: 1.04 }], 5: ['총소리 20% 작음', { noise: 0.8 }] }, bite: { n: '방역', 3: ['감염자에게 받는 피해 12% 감소', { zed: 0.88 }], 5: ['감염자에게 주는 피해 15% 증가', { zd: 1.15 }] }, heavy: { n: '돌파', 3: ['방호 +25', { armor: 25 }], 5: ['받는 피해 10% 감소', { cut: 0.9 }] }, elite: { n: '티어 원', 3: ['재장전 10% 빠름', { reload: 0.9 }], 5: ['위력 6% 증가 · 방호 +20', { dm: 1.06, armor: 20 }] } };
const ST0 = { armor: 0, speed: 1, reload: 1, spread: 1, zed: 1, cut: 1, noise: 1, zd: 1, dm: 1 }, mix = (o, s) => { for (const k in ST0) if (s[k] != null) o[k] = k === 'armor' ? o[k] + s[k] : o[k] * s[k]; return o; };
export const MAXU = 5;
export function gearStat(t, str) { const [a, u0] = str.split(':'), G = GEAR[t][a], u = +u0 || 0, o = {}, k = 1 + 0.2 * u; if (G.armor) o.armor = Math.round(G.armor * (1 + 0.07 * u) + (G.armor < 30 ? 0.6 * u : 0)); for (const s of ['speed', 'reload', 'spread', 'zed']) if (G[s]) o[s] = s === 'speed' ? (G[s] >= 1 ? 1 + (G[s] - 1) * k : G[s] + 0.004 * u) : 1 - (1 - G[s]) * (1 + (k - 1) * (t === 'ar' ? 0.4 : 1)); return o; }
export const setCount = (eq) => { const c = {}; for (const t of GSLOT) if (eq[t]) { const a = eq[t].split(':')[0]; c[a] = (c[a] || 0) + 1; } return c; };
export function arOf(eq) { const o = { ...ST0 }; for (const t of GSLOT) if (eq[t]) mix(o, gearStat(t, eq[t])); const c = setCount(eq); for (const s in c) for (const n of [3, 5]) if (c[s] >= n) mix(o, SETS[s][n][1]); const A = AR[eq.ar.split(':')[0]]; o.look = A.look; o.short = A.short; return o; }
const pct = (x) => Math.round(Math.abs(x - 1) * 1000) / 10;
export const gearText = (s) => [s.armor ? `방호 +${s.armor}` : '', s.speed && s.speed !== 1 ? `이동 ${s.speed > 1 ? '+' : '-'}${pct(s.speed)}%` : '', s.reload ? `재장전 -${pct(s.reload)}%` : '', s.spread ? `탄 퍼짐 -${pct(s.spread)}%` : '', s.zed ? `감염자 피해 -${pct(s.zed)}%` : ''].filter(Boolean);
const plus = (u) => (u ? ` +${u}` : ''), upv = (v, u) => Math.round(v * (1 + 0.25 * (u || 0)));
const IT = {
  med: { n: '구급 키트', d: '체력 회복 · 쓰러진 대원 소생', v: 90, w: 0.8, cat: 'use' }, pill: { n: '진통제', d: '8초 동안 피해 감소', v: 35, w: 0.1, cat: 'use' }, mre: { n: '전투 식량', d: '교전이 멎었을 때 먹는다 · 8초 동안 체력 40 회복 · 맞거나 쏘면 중단', v: 30, w: 0.6, cat: 'use' }, plate: { n: '방탄판', d: '방호 80 회복 · 방어구 강화 재료', v: 110, w: 1.6, cat: 'use' },
  scout: { n: TECH.scout.n, d: TECH.scout.d, v: TECH.scout.v, w: TECH.scout.w, cat: 'use' }, rover: { n: TECH.rover.n, d: TECH.rover.d, v: TECH.rover.v, w: TECH.rover.w, cat: 'use' }, fpv: { n: TECH.fpv.n, d: TECH.fpv.d, v: TECH.fpv.v, w: TECH.fpv.w, cat: 'use' }, ...Object.fromEntries(HANDK.map((k) => [k, { n: TECH[k].n, d: TECH[k].d, v: TECH[k].v, w: TECH[k].w, cat: 'use' }])), ...Object.fromEntries(['dog', 'ugv'].flatMap((k) => [[k, { n: TECH[k].n, d: TECH[k].d, v: TECH[k].v, w: TECH[k].w, cat: 'use' }], [k + 'x', { n: `고장 난 ${TECH[k].n.split(' ').pop()}`, d: '은신처 상점에서 돈과 부품으로 고친다', v: Math.round(TECH[k].v * 0.2), w: TECH[k].w, cat: 'mat' }]])),
  fl: { n: '섬광탄', d: '무장 조직 상대', v: 45, w: 0.4, cat: 'use' }, fr: { n: '수류탄', d: '감염자 무리 상대 · 사람도 다친다', v: 70, w: 0.5, cat: 'use' }, ch: { n: '문 폭약', d: '잠긴 문을 날린다', v: 80, w: 0.6, cat: 'use' },
  cash: { n: '현금 다발', d: '은신처에 가면 돈이 된다', v: 100, w: 0.1, cat: 'val', full: 1 }, watch: { n: '손목시계', d: '팔 물건', v: 220, w: 0.1, cat: 'val', q: 1 }, chip: { n: '회로 기판', d: '조준경·레이저 강화 재료', v: 160, w: 0.3, cat: 'mat' }, tool: { n: '공구 세트', d: '총·부품 강화 재료', v: 140, w: 1.8, cat: 'mat' },
  data: { n: '암호화 저장장치', d: '정보과가 비싸게 산다', v: 600, w: 0.2, cat: 'val', q: 2 }, gold: { n: '금괴', d: '무겁지만 값지다', v: 1500, w: 2.5, cat: 'val', q: 3 }, samp: { n: '감염 조직 표본', d: '연구소가 산다', v: 190, w: 0.3, cat: 'val', q: 1 },
  crate: { n: '의약품 상자', d: '의뢰 물품', v: 0, w: 2, cat: 'quest', q: 1 }, note: { n: '기록', d: '누군가 남긴 글', v: 0, w: 0, cat: 'quest', q: 3 },
};
const PV = { reddot: 180, holo: 320, holo3: 520, x25: 560, lpvo: 780, comp: 160, suppk: 380, supp: 520, ris: 220, quad: 180, mlok: 260, vert: 110, angle: 120, dd: 90, a2: 40, moe: 60, ergo: 90, skel: 130, slim: 120, sopmod: 170, prs: 340, pmag: 70, ext: 240, laser: 260, light: 200, combo: 420, ...KV };
export const PARTS = SLOTS.filter((s) => !/color/.test(s.k)).flatMap((s) => s.opts.filter((o) => PV[o.id] && GUNS.some((w) => slotsFor(w).some((q) => q.k === s.k && q.opts.some((x) => x.id === o.id)))).map((o) => ({ k: `p:${s.k}:${o.id}`, slot: s, o })));
const PM = Object.fromEntries(PARTS.map((p) => [p.k, p]));
const pq = (v) => (v >= 500 ? 2 : v >= 220 ? 1 : 0);
// 물건 하나의 이름·값·무게·등급. e = {k, n, f, (총이면) w, q, m, a}
export const kin = (e, need) => KINDS[kindOf(e, info(e), need)]; // 물건의 갈래: 색과 기호
export function info(e) {
  const [t, a, b, c] = e.k.split(':');
  if (t === 'gun') { const g = baseGun(e.w), q = e.q || 0; return { n: g.name + plus(e.u), u: e.u || 0, d: g.desc, v: upv(GV[e.w] * [1, 1.5, 2.4, 4][q], e.u), w: GW[e.w], q, cat: 'gun' }; }
  if (t === 'am') { const A = AMMO[b]; return { n: `${CLSN[a]} ${A.n}`, d: A.d, v: Math.round(AV[a] * A.v), w: a === 'shot' ? 0.5 : a === 'pistol' ? 0.25 : 0.42, q: A.q, cat: 'am', unit: '탄창' }; }
  if (t in PARTN) { const A = GEAR[t][a], u = +b || 0; return { n: A.name + plus(u), u, d: gearText(gearStat(t, `${a}:${u}`)).join(' · '), v: upv(A.v, u), q: A.q, cat: 'ar', slot: PARTN[t], set: a }; }
  if (t === 'p') { const p = PM[`p:${a}:${b}`], v = PV[b], u = +c || 0; return { n: p.o.name + plus(u), u, d: p.o.d + (u ? ` · ${partText(a, u)}` : ''), v: upv(v, u), w: 0.3, q: pq(v), cat: 'part', slot: p.slot.name, im: p.o.im }; }
  if (t === 'note') return { ...IT.note, n: (NOTES.find((x) => x.id === a) || IT.note).n }; return { q: 0, ...IT[e.k], ...(e.nm ? { n: e.nm } : {}) };
}
export const sell = (e) => { const i = info(e); if (i.cat === 'quest' || e.k.endsWith(':std')) return i.cat === 'am' ? 2 : 0; return Math.max(1, Math.round(i.v * (i.cat === 'val' || i.cat === 'mat' ? 1 : 0.4))); };
export const fits = (wid, k) => { const [, s, id] = k.split(':'), sl = slotsFor(wid).find((x) => x.k === s); return wid !== 'ak' && wid !== 'uzi' && !!sl && sl.opts.some((o) => o.id === id); };
export const DEFM = { laser: 'none' };
export const newGun = (w, q = 0, m = {}) => ({ k: 'gun', n: 1, w, q, m: { ...m } });
// 강화한 부품은 자리마다 다른 능력이 오른다
const PUP = { optic: [['탄 퍼짐', 'spread', 0.03]], muzzle: [['총소리', 'noise', 0.04], ['탄 퍼짐', 'spread', 0.015]], grip: [['탄 퍼짐', 'spread', 0.025]], stock: [['탄 퍼짐', 'spread', 0.02]], mag: [['재장전', 'reload', 0.03]], laser: [['이동 중 퍼짐', 'moveSp', 0.05]], cover: [['탄 퍼짐', 'spread', 0.015]], brl: [['사거리', 'range', 0.03]], trig: [['탄 퍼짐', 'spread', 0.015]], gas: [['탄 퍼짐', 'spread', 0.015]] };
export const partText = (s, u) => (PUP[s] || PUP.grip).map(([n, , k]) => `${n} -${Math.round(k * u * 1000) / 10}%`).join(' · ');
export const partKey = (g, s) => `p:${s}:${g.m[s]}${g.pu && g.pu[s] ? ':' + g.pu[s] : ''}`;
export function setPart(g, s, id, u) { g.m = { ...g.m }; g.pu = { ...(g.pu || {}) }; delete g.pu[s]; if (id) { g.m[s] = id; if (+u) g.pu[s] = +u; } else delete g.m[s]; }
// 강화: 실패가 없다. 돈과 재료만 있으면 +5까지 오른다
export const matOf = (k) => { const [t, a] = k.split(':'); return t in PARTN ? 'plate' : t === 'p' && (a === 'optic' || a === 'laser') ? 'chip' : 'tool'; };
export function upCost(e) { const i = info(e), u = i.u || 0; if (!['gun', 'ar', 'part'].includes(i.cat) || u >= MAXU) return null; const v = i.v / (1 + 0.25 * u); return { u, mat: matOf(e.k), n: [1, 1, 2, 2, 3][u], m: Math.round((v * 0.15 + 90) * [1, 1.5, 2.2, 3, 4][u] / 10) * 10 }; }
export const upKey = (k, u) => { const p = k.split(':'), n = p[0] === 'p' ? 3 : 2; return `${p.slice(0, n).join(':')}:${u}`; };
// 몸에 걸친 세트까지 반영한 무기
export function armed(eq, am) { const w = weaponOf(eq.gun, am), A = arOf(eq); w.noise = Math.max(4, w.noise * A.noise); w.zed *= A.zd; w.dmg = Math.round(w.dmg * A.dm); return w; }
// 총 + 등급 + 부품 + 탄 → 실제로 쏘는 무기
export function weaponOf(g, ammo = 'std') {
  const b = baseGun(g.w), noMod = g.w === 'ak' || g.w === 'uzi', w = noMod ? applyMods(b, { laser: 'none' }) : applyMods(b, modsOf({ mods: { [g.w]: { ...DEFM, ...g.m } } }, g.w)), q = g.q || 0, A = AMMO[ammo] || AMMO.std;
  w.dmg = Math.round(w.dmg * (1 + 0.08 * q)); w.spread *= 1 - 0.05 * q; w.reload *= 1 - 0.03 * q; if (g.u) { w.dmg = Math.round(w.dmg * (1 + 0.05 * g.u)); w.reload *= 1 - 0.02 * g.u; } if (g.pu && !noMod) for (const s in g.pu) if (g.m[s]) for (const [, k, n] of PUP[s] || PUP.grip) w[k] *= 1 - n * g.pu[s]; if (A.noise) w.noise = Math.max(4, w.noise * A.noise);
  if (A.slug) { w.dmg = Math.round(w.dmg * w.pellets * 0.62); w.pellets = 0; w.spread *= 0.32; w.range *= 1.9; } w.ap = A.ap || 0; w.flesh = A.flesh || 1; w.zed = A.zed || 1; w.burn = A.burn || 0; w.am = ammo; return w;
}

// ───────── 가방 연산 ─────────
export const same = (a, b) => a.k === b.k && a.k !== 'gun';
export function add(L, e) { const h = same(e, e) && L.find((x) => same(x, e)); if (h) { h.n += e.n; h.f = (h.f || 0) + (e.f || 0); return h; } const c = { ...e }; if (e.m) c.m = { ...e.m }; L.push(c); return c; }
export const cnt = (L, k) => { const h = L.find((x) => x.k === k); return h ? h.n : 0; };
export const stow = (R, e) => { const c = add(R.stash, e); c.nw = 1; return c; }; // 보관함에 새로 들어온 물건(주황 점)
export function take(L, e, n = 1) { // 꺼내기: 이번에 주운 것부터 쓴다. 꺼낸 묶음을 돌려준다
  const h = e.k === 'gun' ? e : L.find((x) => x.k === e.k), i = L.indexOf(h); if (i < 0) return null; n = Math.min(n, h.n); const f = Math.min(h.f || 0, n); h.n -= n; h.f = (h.f || 0) - f; if (h.n <= 0) L.splice(i, 1); const o = { ...h, n, f }; delete o.nw; return o;
}

// ───────── 저장 ─────────
const G0 = ['mk18', 'mpx', 'm870', 'mpx', 'mk18', 'mk18', 'mpx', 'm870'];
export function rpg(save) {
  const R = save.rpg || (save.rpg = { v: 1, money: 1200, stash: [{ k: 'p:optic:reddot', n: 1 }, { k: 'am:smg:hp', n: 3 }], bag: [{ k: 'am:rifle:std', n: 5 }, { k: 'med', n: 2 }, { k: 'pill', n: 2 }, { k: 'mre', n: 1 }, { k: 'fl', n: 3 }, { k: 'fr', n: 3 }, { k: 'ch', n: 1 }], eq: {}, done: {}, runs: 0 });
  save.ops.forEach((o, i) => { R.eq[i] = R.eq[i] || { gun: newGun(G0[i % 8]), ar: 'light', am: 'std' }; }); if (R.pack != null) { R.money += [0, 450, 1300][R.pack] || 0; delete R.pack; } for (const k of ['stash', 'bag']) R[k] = R[k].filter((e) => { if (!e.k.startsWith('pk:')) return true; R.money += (e.k === 'pk:2' ? 1300 : 450) * (e.n || 1); return false; }); if (!R.tk) { R.tk = 1; for (const k of ['scout', 'rover']) add(R.bag, { k, n: 1 }); } SQG = save.ops.map((o, i) => R.eq[i].gun.w); return R; // 중량을 없애면서 배낭은 값대로 돌려준다
}
// 출동 전 기본 보급: 빈손으로 나가는 일이 없도록 모자란 만큼만 채운다
export function issue(R) { const k = ammoKey(R.eq[0].gun.w), L = R.bag, up = (key, n) => { const d = n - cnt(L, key); if (d > 0) add(L, { k: key, n: d }); return Math.max(0, d); }; let all = 0; for (const t of AMMOS[CLS[R.eq[0].gun.w]]) all += cnt(L, `am:${CLS[R.eq[0].gun.w]}:${t}`); return (all < 5 ? up(k, cnt(L, k) + 5 - all) : 0) + up('med', 1); }

// ───────── 건물 · 사건 · 의뢰 ─────────
export const BLD = { police: { n: '경찰서', r: [7, 6, 26, 19] }, pharm: { n: '약국', r: [53, 9, 64, 21] }, radio: { n: '전파상', r: [71, 7, 83, 21] }, garage: { n: '정비소', r: [6, 43, 17, 55] }, north: { n: '북쪽 주택', r: [70, 41, 83, 48] }, south: { n: '남쪽 주택', r: [70, 53, 83, 59] },
  // 길거리 장소 (out: 지붕 없는 곳)
  cross: { n: '중앙 사거리', r: [41, 27, 47, 36], out: 1 }, park: { n: '공원', r: [53, 42, 64, 57], out: 1 }, west: { n: '서쪽 대로', r: [9, 29, 26, 35], out: 1 }, east: { n: '동쪽 대로', r: [62, 29, 80, 35], out: 1 }, yard: { n: '경찰서 앞마당', r: [8, 22, 26, 26], out: 1 }, ave: { n: '북쪽 큰길', r: [41, 6, 47, 20], out: 1 },
  // 항구 구역 (far: 봉쇄선 너머)
  ware: { n: '3번 창고', r: [93, 6, 111, 21], far: 1 }, cold: { n: '세관 검사장', r: [118, 6, 130, 20], far: 1 }, office: { n: '오스렌 물류', r: [119, 43, 131, 56], far: 1 }, ship: { n: '화물선 선실', r: [145, 9, 151, 17], far: 1 },
  gate: { n: '봉쇄선', r: [89, 28, 99, 36], out: 1, far: 1 }, cont: { n: '컨테이너 야적장', r: [102, 39, 116, 60], out: 1, far: 1 }, quay: { n: '부두', r: [134, 6, 139, 56], out: 1, far: 1 }, deck: { n: '화물선 갑판', r: [143, 19, 153, 52], out: 1, far: 1 } };
export const FARX = 88, FARLV = 5; // 항구 구역이 시작되는 자리와 권장 레벨
export const EV = {
  den: { n: '조직 아지트', t: (b) => `${b}에 무장한 자들이 드나든다는 신고.`, e: [3, 4], xp: 70, m: 180, ok: '은신처 소탕' },
  deal: { n: '밀거래', t: (b) => `${b}에서 거래가 열린다. 물건이 남아 있을 것이다.`, e: [3, 4], xp: 65, m: 120, rich: 2, ok: '밀거래 차단' },
  hostage: { n: '인질극', t: (b) => `${b}에 민간인이 붙잡혀 있다. 사격에 주의하라.`, e: [3, 3], h: 1, xp: 110, m: 260, ok: '인질 구출' },
  trap: { n: '두고 간 사람', z: 1, h: 1, t: (b) => `조직이 시민을 묶어 둔 채 ${b}에서 달아났다. 감염자들이 문 앞에 모인다.`, e: [6, 9], xp: 100, m: 230, ok: '시민 구출' },
  grab: { n: '길거리 납치', out: 1, h: 1, t: (b) => `${b}에서 무장한 자들이 시민을 끌고 간다. 사격에 주의하라.`, e: [3, 4], xp: 105, m: 240, ok: '시민 구출' },
  nest: { n: '감염 둥지', z: 1, t: (b) => `${b} 안에서 감염자 무리의 소리가 난다.`, e: [9, 13], big: 1, xp: 80, m: 200, ok: '둥지 제거' },
  cache: { n: '버려진 보급품', z: 1, t: (b) => `철수한 부대가 ${b}에 보급 상자를 두고 갔다.`, e: [5, 7], box: 1, xp: 50, m: 80, ok: '보급품 확보' },
  road: { n: '무장 검문소', out: 1, t: (b) => `${b}에 무장한 자들이 길을 막고 사람들을 털고 있다.`, e: [3, 4], rich: 1, xp: 75, m: 210, ok: '검문소 제거' },
  drop: { n: '보급 투하', out: 1, z: 1, t: (b) => `낙하산을 단 보급 상자가 ${b}에 떨어졌다. 감염자들이 소리를 듣고 모인다.`, e: [7, 9], box: 2, xp: 60, m: 90, ok: '보급품 확보' },
  sky: { n: '드론 순찰대', out: 1, lv: 6, dr: 2, t: (b) => `${b} 위로 드론이 난다. 조종하는 자를 막으면 모두 떨어진다.`, e: [3, 4], xp: 115, m: 290, ok: '드론 순찰대 제압' },
  swarm: { n: '거리 무리', out: 1, z: 1, t: (b) => `${b}에 감염자 무리가 모여 길이 막혔다.`, e: [12, 16], big: 1, xp: 85, m: 230, ok: '무리 해산' },
};
export const QUESTS = [
  { id: 'q1', b: 'radio', lv: 1, th: 1, n: '전파상 소탕', who: '정보과', d: '무장 조직이 전파상을 통신 거점으로 쓴다. 안의 무장 인원을 모두 무력화하라.', e: 5, xp: 170, m: 500, gift: [{ k: 'p:optic:holo', n: 1 }, { k: 'hd:light', n: 1 }] },
  { id: 'q2', b: 'pharm', lv: 1, th: 2, z: 1, n: '약품 회수', who: '의무대', d: '감염 구역 안의 약국에 의약품 상자 3개가 남아 있다. 찾아서 가지고 나와라.', e: 14, crate: 3, xp: 190, m: 620, gift: [{ k: 'ar:bite', n: 1 }, { k: 'gl:bite', n: 1 }] },
  { id: 'q3', b: 'garage', lv: 2, th: 3, n: '정비소 인질', who: '정보과', d: '정비사 두 명이 붙잡혀 차량 개조를 강요당한다. 두 사람 모두 살려서 풀어 주어라.', e: 6, h: 2, xp: 260, m: 850, gift: [{ k: 'bt:light', n: 1 }, { k: 'am:rifle:ap', n: 4 }, { k: 'tool', n: 2 }] },
  { id: 'q4', b: 'north', lv: 3, th: 4, z: 1, n: '둥지 청소', who: '방역대', d: '북쪽 주택이 감염 둥지가 됐다. 덩치 큰 개체까지 모두 제거하라. 산탄총과 소이탄을 권한다.', e: 24, big: 3, xp: 320, m: 1100, gift: [{ k: 'gun', n: 1, w: 'm1014', q: 1, m: {} }, { k: 'hd:bite', n: 1 }, { k: 'am:shot:inc', n: 4 }] },
  { id: 'q5', b: 'police', lv: 4, th: 5, n: '경찰서 탈환', who: '작전 본부', d: '조직의 간부가 경찰서를 차지했다. 중장갑 경비를 뚫고 들어가 건물을 되찾아라. 철갑탄을 준비하라.', e: 11, heavy: 2, sp: 'shield', xp: 480, m: 2200, gift: [{ k: 'gun', n: 1, w: 'hk416', q: 2, m: { optic: 'holo', muzzle: 'suppk' } }, { k: 'hd:heavy', n: 1 }] },
  { id: 'q6', b: 'cross', lv: 5, th: 4, n: '사거리 봉쇄 해제', who: '작전 본부', d: '남은 조직원들이 중앙 사거리를 틀어막고 통행료를 걷는다. 차 뒤에 숨은 자들까지 모두 몰아내라.', e: 5, heavy: 1, xp: 520, m: 1900, gift: [{ k: 'ar:heavy', n: 1 }, { k: 'kn:heavy', n: 1 }] },
  { id: 'q7', b: 'park', lv: 6, th: 5, z: 1, n: '공원 투하물', who: '의무대', d: '수송기가 의약품 상자 4개를 공원에 떨어뜨렸다. 소리를 들은 무리가 이미 몰려 있다. 상자를 모두 회수하라.', e: 26, big: 3, crate: 4, xp: 600, m: 2300, gift: [{ k: 'gl:heavy:2', n: 1 }, { k: 'plate', n: 3 }] },
  { id: 'q8', need: 'q5', b: 'gate', lv: 5, th: 4, n: '봉쇄선 돌파', who: '한서윤', d: '군이 버리고 간 동쪽 봉쇄선을 검은 부두가 차지했다. 모래주머니 뒤의 경비를 몰아내고 항구로 가는 길을 열어라.', e: 8, heavy: 1, sp: 'toss', xp: 560, m: 2300, gift: [{ k: 'bt:elite', n: 1 }, { k: 'am:rifle:ap', n: 6 }, { k: 'plate', n: 2 }] },
  { id: 'q9', need: 'q8', b: 'ware', lv: 6, th: 4, n: '3번 창고의 장부', who: '백만호', d: '밤마다 불이 켜지는 3번 창고에 거래 장부가 있다. 무장 인원을 정리하고 장부 상자 2개를 찾아라.', e: 10, heavy: 1, crate: 2, cn: '장부 상자', xp: 640, m: 2600, gift: [{ k: 'gun', n: 1, w: 'marsl', q: 1, m: { optic: 'lpvo' } }] },
  { id: 'q10', need: 'q9', b: 'cold', lv: 7, th: 5, z: 1, n: '얼지 않은 것', who: '문정아', d: '세관 냉동고에 첫 컨테이너의 표본이 남아 있다. 안의 감염자를 뚫고 표본 상자 3개를 가져와라.', e: 26, big: 3, crate: 3, cn: '표본 상자', xp: 720, m: 2900, gift: [{ k: 'hd:heavy:3', n: 1 }, { k: 'am:shot:inc', n: 6 }, { k: 'chip', n: 3 }] },
  { id: 'q11', need: 'q10', b: 'office', lv: 8, th: 5, n: '사라진 연구원', who: '한서윤', d: '표본의 정체를 아는 연구원 서재윤이 오스렌 물류 사무소에 갇혀 있다. 류건이 배에 태우기 전에 살려서 데려와라.', e: 10, heavy: 2, h: 1, sp: 'shield', xp: 800, m: 3300, gift: [{ k: 'ar:elite', n: 1 }] },
  { id: 'q12', need: 'q11', b: 'deck', lv: 9, th: 5, n: '갑판을 비워라', who: '백만호', d: '화물선이 떠날 준비를 마쳤다. 연결 다리를 건너 갑판의 경비를 모두 무력화하라. 컨테이너 사이를 조심하라.', e: 8, heavy: 2, sp: 'toss', xp: 1060, m: 3800, gift: [{ k: 'kn:heavy:3', n: 1 }, { k: 'data', n: 2 }, { k: 'am:rifle:ap', n: 6 }] },
  { id: 'q13', need: 'q12', b: 'ship', lv: 10, th: 5, n: '마지막 배', who: '한서윤', d: '류건이 표본을 들고 선실에 있다. 류건을 막고 표본 상자를 되찾아라. 살려서 데려올지는 현장에서 판단한다.', e: 6, heavy: 2, boss: 1, crate: 1, cn: '원본 표본', xp: 1300, m: 7000, gift: [{ k: 'gun', n: 1, w: 'hk416', q: 3, m: { optic: 'holo3', muzzle: 'supp' } }] },
  { id: 'q14', need: 'q8', b: 'garage', lv: 7, th: 4, n: '보고 들어가라', who: '한서윤', d: '검은 부두의 남은 조가 정비소 문 뒤에서 기다린다. 들어가기 전에 안의 네 명을 먼저 확인하면 보상이 늘어난다. 드론 · 로봇 · 벽 투시 레이더 · 문 밑 거울 어느 것이든 좋고, 그냥 들어가도 된다.', e: 9, heavy: 1, sn: 4, xp: 660, m: 2500, gift: [{ k: 'radar', n: 1 }, { k: 'scout', n: 1 }, { k: 'am:rifle:ap', n: 4 }] },
  { id: 'q15', need: 'q14', b: 'cont', lv: 8, th: 5, n: '하늘의 눈', who: '백만호', d: '컨테이너 야적장에 숨은 조종사가 항구의 드론을 모두 띄운다. 머리 위 소리를 듣고 지붕이나 벽 옆으로 움직여라. 조종사를 막으면 드론은 모두 떨어진다. 살려서 데려오면 보상이 늘어난다.', e: 7, heavy: 1, dr: 5, xp: 780, m: 3000, gift: [{ k: 'jam', n: 1 }, { k: 'p:optic:therm', n: 1 }, { k: 'chip', n: 2 }] },
];
export const avgLv = (save, sq) => sq.reduce((a, i) => a + save.ops[i].lvl, 0) / Math.max(1, sq.length);
// 메인 의뢰 앞에 남은 단계(만나기 · 살피기 · 전하기). 그 단계를 지나야 의뢰가 열린다
const waitStep = (save, q) => { const R = rpg(save); return R.cur !== q.id && nextMain(R) === q.id ? stepOf(R, q.id) : null; };
export const openQ = (save, q) => q.lv <= save.ops[0].lvl && (!q.need || !!rpg(save).done[q.need]) && !waitStep(save, q);
export const lockWhy = (save, q) => (q.need && !rpg(save).done[q.need] ? `${QUESTS.find((x) => x.id === q.need).n} 완료 후 열림` : q.lv > save.ops[0].lvl ? `팀 리더 레벨 ${q.lv}에 열림` : `먼저: ${(waitStep(save, q) || { t: '' }).t}`);
export const isMain = (id) => CHAP.some((c) => c.q.includes(id));
export const xpTo = (o, lv) => { let n = -o.xp; for (let l = o.lvl; l < lv; l++) n += xpNeed(l); return Math.max(0, n); };
// 지금 메인이 어디까지 왔나. k: on 의뢰 중, step 단계, lv 레벨 모자람, go 바로 시작, end 끝. busy: 다른 의뢰를 하는 중
export function mainState(save) {
  const R = rpg(save), id = nextMain(R), busy = !!R.cur && R.cur !== id; if (!id) return { k: 'end', busy };
  const q = QUESTS.find((x) => x.id === id), ch = chapOf(R), o = save.ops[0], s = stepOf(R, id), b = { q, ch, busy };
  if (R.cur === id) return { ...b, k: 'on' }; if (s) return { ...b, k: 'step', s, ch: CHAP.findIndex((c) => c.q.includes(s.after)) }; // 단계는 앞 의뢰의 장에 속한다
  return q.lv > o.lvl ? { ...b, k: 'lv', xp: xpTo(o, q.lv) } : { ...b, k: 'go', off: !!R.ml && R.ml.off === id };
}
// 의뢰 → 주 사건. 끝낸 의뢰를 다시 받으면 farm.js 의 hiEv 가 이것을 고위험으로 바꾼다
export function questEv(R, q) { const again = R.done[q.id] || 0, k = 1 + Math.min(0.6, again * 0.15); return { main: true, q, t: 'main', b: q.b, z: !!q.z, n: q.n, text: q.d, e: Math.round(q.e * k), heavy: (q.heavy || 0) + (again > 1 ? 1 : 0), big: q.big || 0, h: q.h || 0, crate: q.crate || 0, cn: q.cn, boss: q.boss, sn: q.sn || 0, dr: q.dr || 0, sp: q.sp || 0, rich: 1, xp: q.xp, m: q.m, ok: q.n }; }
// 저절로 생기는 사건 열 번에 서너 번만 새 적이 한 명 섞인다: 레벨 4부터 방패, 5부터 투척
export const mixIn = (lv) => (lv >= 4 && rnd() < 0.35 ? (lv >= 5 && rnd() < 0.5 ? 'toss' : 'shield') : 0);
// 저절로 생기는 사건: 비어 있는 곳 하나를 골라 레벨에 맞게 키운다. not: 지금 있거나 방금 나온 종류
export function sideEv(places, lv, not = []) {
  const T = Object.keys(EV).filter((t) => !(EV[t].lv > lv) && !not.includes(t) && places.some((b) => !!BLD[b].out === !!EV[t].out)); if (!T.length) return null; const t = pick(T), E = EV[t], b = pick(places.filter((p) => !!BLD[p].out === !!E.out)), far = BLD[b].far ? 1 : 0, up = (1 + 0.09 * (lv - 1)) * (far ? 1.4 : 1);
  return { t, b, z: !!E.z, n: E.n, text: E.t(BLD[b].n), e: ri(...E.e) + far * (E.z ? 3 : 1) + Math.floor((lv - 1) / (E.z ? 2 : 4)), heavy: !E.z && (lv >= 5 || far) && rnd() < 0.35 + far * 0.2 ? 1 : 0, big: E.big || 0, h: E.h || 0, crate: 0, rich: E.rich || 0, box: E.box || 0, dr: E.dr || 0, sp: E.z ? 0 : mixIn(lv), xp: Math.round(E.xp * up), m: Math.round(E.m * up), ok: E.ok };
}
// 경험치를 나눠 준다. 레벨이 오른 대원을 돌려준다
export function grant(save, ids, xp) { return ids.map((i) => { const o = save.ops[i], t0 = tierOf(o); let ups = 0; o.xp += xp; while (o.xp >= xpNeed(o.lvl)) { o.xp -= xpNeed(o.lvl); o.lvl++; o.sp++; ups++; } return { idx: i, name: o.name, ups, lvl: o.lvl, tier: tierOf(o), up: tierOf(o) < t0 }; }).filter((r) => r.ups); }
// ── 스스로 관리하는 대원: 능력치를 역할에 맞게 올리고, 보관함에 남는 더 좋은 장비로 갈아입는다. 리더 것보다 좋은 물건은 리더 몫으로 남긴다 ──
const GROW = { '포인트맨': [1.4, 2, 1], '브리처': [1, 1.2, 2], '메딕': [1, 1.4, 2], '지정사수': [2, 1.4, 1], '지원사수': [1.6, 1, 1.7], '드론병': [1.2, 1.7, 1.4] };
export const isAuto = (R, i) => i > 0 && !(R.man || {})[i];
const gScore = (t, s) => { const g = gearStat(t, s); return (g.armor || 0) + ((g.speed || 1) - 1) * 200 + (1 - (g.reload || 1)) * 100 + (1 - (g.spread || 1)) * 100 + (1 - (g.zed || 1)) * 60; };
const dps = (g) => { const w = weaponOf(g); return w.dmg * (w.pellets || 1) * w.rpm / Math.max(0.02, w.spread) ** 0.25; };
export function growAll(save, first = []) {
  const R = rpg(save), out = [], ids = save.ops.map((_, i) => i).filter((i) => isAuto(R, i)).sort((a, b) => first.includes(b) - first.includes(a) || a - b), L = R.eq[0];
  for (const i of ids) {
    const o = save.ops[i], W = GROW[o.role] || [1, 1, 1], K = ['aim', 'react', 'vit'], E = R.eq[i]; let ch = 0;
    while (o.sp > 0) { const k = K.map((s, j) => [s, (o[s] + 1) / W[j]]).filter(([s]) => o[s] < 8).sort((a, b) => a[1] - b[1])[0]; if (!k) break; o[k[0]]++; o.sp--; }
    for (const t of GSLOT) { const now = E[t] ? gScore(t, E[t]) : 0, top = L[t] ? gScore(t, L[t]) : 0, c = R.stash.filter((e) => e.k.startsWith(t + ':')).map((e) => [e, gScore(t, e.k.slice(t.length + 1))]).filter(([e, s]) => s > now + 0.5 && (s <= top + 0.01 || e.n > 1)).sort((a, b) => b[1] - a[1])[0]; if (!c) continue; take(R.stash, c[0]); if (E[t]) add(R.stash, { k: `${t}:${E[t]}`, n: 1 }); E[t] = c[0].k.slice(t.length + 1); ch++; }
    { const cl = CLS[E.gun.w], top = CLS[L.gun.w] === cl ? dps(L.gun) : 1e9, now = dps(E.gun), c = R.stash.filter((e) => e.k === 'gun' && CLS[e.w] === cl).map((e) => [e, dps(e)]).filter(([, s]) => s > now * 1.02 && s <= top * 1.001).sort((a, b) => b[1] - a[1])[0]; if (c) { R.stash.splice(R.stash.indexOf(c[0]), 1); R.stash.push(E.gun); E.gun = { ...c[0] }; delete E.gun.a; ch++; } }
    if (ch) out.push({ name: o.name, n: ch });
  }
  return out;
}
// 은신처에 도착: 소모품은 가방에 두고, 나머지 새 물건은 보관함으로, 현금은 돈으로
export function bank(save, F) {
  const R = rpg(save), out = { n: 0, cash: 0, v: 0 }, cls = CLS[F.eq.gun.w], bag = []; for (const e of F.bag) { const i = info(e), f = Math.min(e.f || 0, e.n), old = e.n - f; if (i.cat === 'quest') continue; const mine = i.cat === 'use' || (i.cat === 'am' && e.k.split(':')[1] === cls);
    if (e.k === 'cash') { out.cash += e.n * 100; continue; } if (f) { out.n += f; out.v += sell(e) * f; } const x = { ...e, f: 0 }; if (mine) { add(bag, x); continue; } if (old > 0) add(bag, { ...x, n: old }); if (f > 0) stow(R, { ...x, n: f }); }
  R.bag = bag; R.money += out.cash; const g = { ...F.eq.gun, f: 0 }; delete g.pf; R.eq[0] = { am: F.eq.am, gun: g }; for (const s of GSLOT) if (F.eq[s]) R.eq[0][s] = F.eq[s]; out.up = issue(R); return out;
}

// ───────── 드롭 ─────────
const W = (t) => { let s = 0; for (const x of t) s += x[1]; let r = rnd() * s; for (const x of t) if ((r -= x[1]) <= 0) return x[0]; return t[0][0]; };
const rq = (lk) => { const r = rnd(); return r < 0.02 + lk * 0.02 ? 3 : r < 0.1 + lk * 0.05 ? 2 : r < 0.34 + lk * 0.08 ? 1 : 0; };
const ST = (k, a = 1, b = a) => ({ k, n: ri(a, b) });
let SQG = []; // 분대가 든 총. 떨어지는 부품의 절반은 이 가운데 하나에 맞는 것으로 고른다
export const rollPart = (lk = 0, w = SQG.length ? pick(SQG) : '') => { let c = PARTS.filter((p) => pq(PV[p.o.id]) <= (rnd() < 0.3 + lk * 0.15 ? 2 : 1)); if (w && rnd() < 0.5) { const f = c.filter((p) => fits(w, p.k)); if (f.length) c = f; } return { k: pick(c).k, n: 1 }; };
export const rollGun = (lk = 0) => { const w = W([['mk18', 4], ['mpx', 4], ['m870', 4], ['mp7', 2], ['hk416', 2], ['m1014', 1], ['marsl', 1], ['aksu', 2], ['ak74m', 2], ['ak105', 1], ['ak12', 0.7]]), q = rq(lk), m = {}; if (q) for (let i = 0; i < q; i++) { const p = rollPart(q, w); if (fits(w, p.k)) { const [, s, o] = p.k.split(':'); m[s] = o; } } return { ...newGun(w, q, m), ...(rnd() < 0.12 + lk * 0.06 ? { u: rnd() < 0.25 ? 2 : 1 } : {}), a: ri(4, 18) }; };
export const rollAmmo = (lk = 0, z) => { const c = W([['rifle', 5], ['smg', 4], ['ak', 2.5], ['shot', z ? 5 : 3]]), t = rnd() < 0.55 - lk * 0.1 ? 'std' : pick(AMMOS[c].slice(1).filter((x) => (z ? x !== 'ap' : x !== 'inc')).concat('std')); return ST(`am:${c}:${t}`, 1, 2); };
// 방어구: 부위·계열을 뽑고, 가끔 이미 손본 물건이 나온다. 티어 원 방어구는 여기서 나오지 않는다(고위험 의뢰, 보급 투하, 류건에서만)
export const rollGear = (lk = 0, z) => { const s = W([['hd', 2], ['ar', 1.6], ['gl', 2], ['kn', 2], ['bt', 2]]), a = W([['light', 4 - lk], ['bite', z ? 4 : 2], ['heavy', (z ? 1.5 : 3) + lk * 0.4]]), r = rnd(), u = r < 0.04 + lk * 0.02 ? 2 : r < 0.18 + lk * 0.05 ? 1 : 0; return { k: `${s}:${a}${u ? ':' + u : ''}`, n: 1 }; };
// 방 수색: 건물마다 나오는 물건이 다르다
const ROOM = {
  police: [['radar', 0.3], ['rover', 0.6], ['scout', 0.4], ['ammo', 8], ['gun', 2], ['part', 1.5], ['plate', 3.5], ['fl', 2], ['data', 0.5], ['ar', 3.4], ['med', 0.6]], pharm: [['med', 6], ['pill', 7], ['cash', 1], ['plate', 0.5]], radio: [['jam', 0.45], ['radar', 0.3], ['scout', 0.9], ['rover', 0.8], ['chip', 6], ['part', 4], ['data', 1], ['cash', 1.5], ['watch', 1]],
  garage: [['tool', 6], ['chip', 1.6], ['ch', 2.4], ['ammo', 1.6], ['plate', 1], ['part', 4]], north: [['cash', 5], ['watch', 2.6], ['mre', 5], ['pill', 1], ['ammo', 1], ['gold', 0.35], ['gun', 0.5], ['part', 0.4], ['ar', 0.7]], south: [['mre', 5], ['cash', 5], ['watch', 2.6], ['med', 0.8], ['ammo', 1], ['gold', 0.35], ['part', 0.6], ['ar', 0.7]],
  ware: [['jam', 0.3], ['fpv', 0.8], ['tool', 4], ['chip', 2.4], ['part', 6], ['ammo', 3], ['gun', 1.8], ['plate', 1], ['ch', 1], ['ar', 1.4]], cold: [['chip', 3.4], ['tool', 2.6], ['part', 4], ['samp', 3], ['med', 1.6], ['pill', 1.2], ['watch', 0.8], ['gold', 0.4]], office: [['scout', 0.5], ['chip', 5], ['tool', 1], ['part', 4], ['data', 2], ['cash', 2], ['watch', 1]], ship: [['fpv', 0.8], ['rover', 0.5], ['part', 5], ['tool', 2.4], ['chip', 2.4], ['gun', 2.4], ['gold', 1], ['ammo', 1.6], ['data', 1], ['ar', 1.6]],
};
// 장소마다 '자주 나오는 것': 위 표에서 비중이 큰 갈래 셋까지
const OFT = { ammo: '탄창', ar: '방탄 장비', plate: '방탄 장비', gun: '총', part: '총 부품', tool: '강화 재료', chip: '강화 재료', med: '약', pill: '약', mre: '식량', cash: '돈과 귀중품', watch: '돈과 귀중품', gold: '돈과 귀중품', data: '저장장치', samp: '감염 표본', ch: '폭약', fl: '섬광탄' };
export function often(b) { const g = {}, T = ROOM[b]; if (!T) return ''; let s = 0; for (const [k, w] of T) { s += w; if (OFT[k]) g[OFT[k]] = (g[OFT[k]] || 0) + w; } return Object.entries(g).filter(([, w]) => w / s > 0.17).sort((a, c) => c[1] - a[1]).slice(0, 3).map(([n]) => n).join(' · '); }
const make = (t, lk, z) => (t === 'ammo' ? rollAmmo(lk, z) : t === 'gun' ? rollGun(lk) : t === 'part' ? rollPart(lk) : t === 'ar' ? rollGear(lk, z) : t === 'cash' ? ST('cash', 1, 2) : t === 'pill' ? ST('pill', 1, 2) : ST(t));
export const rollRoom = (b, lk, z) => { const e = make(W(ROOM[b] || ROOM.south), lk, z); return e.k === 'fl' && z ? { ...e, k: 'fr' } : e; };
// 보급 상자 속: 좋은 물건 셋과 소모품 하나. 하늘에서 떨어진 상자에는 가끔 티어 원 방어구가 든다(고르는 일은 farm.js)
export const rollBox = (lk, z) => [rollRich(lk, z), rollRich(lk, z), rollRich(lk, z), rnd() < 0.5 ? ST('plate', 1, 2) : ST('med', 1, 2)];
export const rollTop = (w = SQG.length ? pick(SQG) : 'mk18', hi = 0) => { // 특수 등급 이상이 확실한 총이나 부품
  if (!hi && rnd() < 0.4) { const c = PARTS.filter((p) => pq(PV[p.o.id]) >= 2), f = c.filter((p) => fits(w, p.k)); return { k: pick(f.length && rnd() < 0.8 ? f : c).k, n: 1 }; }
  const g = W([['mk18', 3], ['mpx', 2], ['mp7', 3], ['hk416', 3], ['m1014', 2], ['marsl', 3], ['ak74m', 2], ['ak105', 2], ['ak12', 2]]), q = hi || rnd() < 0.14 ? 3 : 2, m = {}; for (let i = 0; i < 12 && Object.keys(m).length < q; i++) { const p = rollPart(2, g); if (fits(g, p.k)) { const [, s, o] = p.k.split(':'); m[s] = o; } } return newGun(g, q, m);
};
export const rollRich = (lk, z) => make(W([['gun', 4], ['part', 4], ['ammo', 2], ['ar', 3], ['data', 1.2], ['gold', 0.6], ['part', 1]]), lk + 1, z);
// 쓰러진 적이 떨구는 것
export function rollKill(e, lk) {
  if (e.loot) e = { ...e, w: { id: e.loot } }; const o = []; if (e.zed) { if (e.kind === 'big') return [ST('samp', 1, 2), make(W([['part', 3], ['gun', 2], ['ar', 3], ['ammo', 3], ['med', 2]]), lk + 1, 1)]; if (rnd() < 0.2) o.push(make(W([['ammo', 6], ['samp', 3], ['cash', 2], ['pill', 2], ['watch', 0.6], ['fr', 1], ['part', 0.4], ['ar', 1.5], ['tool', 1.2], ['chip', 0.8]]), lk, 1)); return o; }
  if (rnd() < 0.7) o.push(ST(`am:${(e.w && CLS[e.w.id]) || 'smg'}:std`)); if (e.heavy) o.push(ST('plate'), rollAmmo(2), rnd() < 0.5 ? rollGun(lk + 1) : rnd() < 0.6 ? rollGear(lk + 1) : rollPart(lk + 1)); else { if (rnd() < (e.vet ? 0.14 : 0.3)) o.push({ ...newGun((e.w && e.w.id) || 'ak', rnd() < 0.2 ? 1 : 0), a: ri(3, 16) }); if (e.vet && rnd() < 0.35) o.push(rnd() < 0.5 ? ST('plate') : rollAmmo(lk)); if (rnd() < 0.5) o.push(make(W([['cash', 5], ['ammo', 3], ['pill', 2], ['med', 1], ['mre', 1], ['part', 1.2], ['ar', 3.2], ['tool', 2], ['chip', 1.6], ['watch', 0.6]]), lk)); } return o;
}

// ───────── 상점 ─────────
// 상점 진열: 늘 파는 것 + 출동할 때마다 바뀌는 것
export function shop(R, lv) {
  if (R.shop && R.shop.run === R.runs) { if (!R.shop.l.some((e) => e.k === 'mre')) R.shop.l.splice(2, 0, { k: 'mre', n: 1 }); for (const k of [...TECHK, ...HANDK]) if (!(TECH[k].lv > lv) && !R.shop.l.some((e) => e.k === k)) R.shop.l.push({ k, n: 1 }); return R.shop.l; } const l = [...['med', 'pill', 'mre', 'plate', 'fl', 'fr', 'ch', ...[...TECHK, ...HANDK].filter((k) => !(TECH[k].lv > lv)), 'tool', 'chip'].map((k) => ({ k, n: 1 })), ...['rifle', 'smg', 'shot', 'ak'].flatMap((c) => AMMOS[c].map((t) => ({ k: `am:${c}:${t}`, n: 1 }))), ...GSLOT.map((s) => ({ k: s + ':light', n: 1 })), { k: 'ar:bite', n: 1 }, { k: 'ar:heavy', n: 1 }];
  if (lv >= 5) l.push({ k: 'p:optic:therm', n: 1 }); if (lv >= 10) l.push({ k: 'ar:elite', n: 1 }); for (const w of ['mk18', 'mpx', 'm870']) l.push(newGun(w)); const lk = Math.min(2, lv / 6), seen = new Set(); for (const gs = new Set(); gs.size < 3;) { const g = rollGun(lk); if (!gs.has(g.w) && (g.q || !['mk18', 'mpx', 'm870'].includes(g.w))) { gs.add(g.w); l.push({ ...g, one: 1 }); } } for (const gs = new Set(['ar:bite', 'ar:heavy']); gs.size < 7;) { const g = rollGear(lk); if (gs.has(g.k) || /:light$/.test(g.k)) continue; gs.add(g.k); l.push({ ...g, one: 1 }); } while (seen.size < 6) { const p = rollPart(lk); if (!seen.has(p.k)) { seen.add(p.k); l.push({ ...p, one: 1 }); } }
  for (const e of l) delete e.a; R.shop = { run: R.runs, l }; return l;
}
