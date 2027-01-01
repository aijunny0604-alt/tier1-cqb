// 상점 규칙: 종류 나누기, 정렬, 사기·팔기·되사기·한 번에 팔기·사서 끼기, 낀 것과 견주기. 화면에 기대지 않는다
// pr(물건) 은 지금 상점의 값. 물자가 들어와 내린 값까지 부르는 쪽이 셈해 넘긴다
import { WEAPONS, TECH } from './data.js';
import { SLOTS } from './gunmods.js';
import { info, sell, add, take, cnt, fits, GUNS, baseGun, CLS, CLSN, AMMOS, ammoKey, PARTN, isGear, arOf, weaponOf, partKey, SETS, setCount } from './rpg.js';
import { STATS, frac, signed } from './gunstat.js';

// ───────── 종류 ─────────
// 총의 갈래는 data.js 의 WEAPONS 에 kind 를 적으면 그대로 따른다(dmr, mg 처럼). 없으면 쓰는 탄으로 정한다
export const KINDS = { rifle: '소총', smg: '기관단총', shot: '산탄총', dmr: '저격·지정사수', mg: '기관총', pistol: '권총' };
const USE = { med: 'aid', pill: 'aid', mre: 'aid', plate: 'aid', fl: 'thr', fr: 'thr', ch: 'thr' }, MINE = ['mine', '내 총에 맞는 것'];
export const TABS = [
  { k: 'gun', n: '총', subs: Object.entries(KINDS) },
  { k: 'am', n: '탄약', subs: [MINE, ...Object.entries(CLSN)] },
  { k: 'ar', n: '방어구', subs: Object.entries(PARTN) },
  { k: 'part', n: '부품', subs: [MINE, ...SLOTS.filter((s) => !/color/.test(s.k)).map((s) => [s.k, s.name])] },
  { k: 'use', n: '소모품', subs: [['aid', '치료·보급'], ['thr', '투척·폭약'], ['etc', '기타']] },
  { k: 'tech', n: '드론·로봇', subs: [['fly', '드론'], ['bot', '로봇'], ['hand', '손 장비'], ['broke', '고장 난 장비']] },
  { k: 'etc', n: '재료·기타', subs: [['val', '팔 물건'], ['mat', '강화 재료'], ['etc', '기타']] },
];
export const SORTS = [['rec', '추천순'], ['lo', '값 낮은 순'], ['hi', '값 높은 순']];
export const kindOf = (w) => { const k = (WEAPONS[w] || {}).kind, c = CLS[w]; return KINDS[k] ? k : KINDS[c] ? c : 'rifle'; };
// 물건 하나가 놓일 자리: [탭, 갈래]
export function placeOf(e) {
  const c = info(e).cat, [t, a] = e.k.split(':'), b = t.endsWith('x') && TECH[t.slice(0, -1)], T = TECH[t];
  if (b) return ['tech', 'broke']; if (T && T.v) return ['tech', T.hand ? 'hand' : T.bot || T.gnd ? 'bot' : 'fly'];
  if (c === 'gun') return ['gun', kindOf(e.w)]; if (c === 'am' || c === 'part') return [c, a]; if (c === 'ar') return ['ar', t];
  return c === 'use' ? ['use', USE[t] || 'etc'] : ['etc', c === 'val' || c === 'mat' ? c : 'etc'];
}
export const mine = (E, e) => { const [t, a] = e.k.split(':'); return t === 'am' ? a === CLS[E.gun.w] : t === 'p' ? fits(E.gun.w, e.k) : false; };

// ───────── 진열 ─────────
const ID = new WeakMap(); let idn = 0; // 물건마다 붙는 번호: 줄이 밀려도 누른 물건이 바뀌지 않는다
export const idOf = (o) => { let i = ID.get(o); if (!i) ID.set(o, (i = ++idn)); return i; };
const row = (p, o, x, v, n) => { const [tab, sub] = placeOf(x); return { id: p + idOf(o), p, o, x, v, n, tab, sub, one: !!x.one, q: info(x).q || 0 }; };
export const canSell = (x) => !x.lock && x.n > 0 && sell(x) > 0; // 낀 물건은 보관함에 없다. 잠근 물건과 의뢰 물품은 못 판다
export const rowsOf = (R, page, pr) => (page === 'sell' ? R.stash.filter(canSell).map((x) => row('s', x, x, sell(x), x.n)) : ((R.shop && R.shop.l) || []).map((x) => row('b', x, x, pr(x), 0)));
export const backRows = (R) => (R.sold || []).map((q) => row('r', q, q.e, q.v, q.e.n));
export const newView = () => ({ page: 'buy', tab: 'gun', sub: {}, sort: 'rec', sel: '', qty: 1, gone: 0, msg: '', t: -1e9, ck: '', ct: -1e9, ht: -1e9, hid: '', hx: 0, hy: 0 });
// 지금 보이는 것 한 벌. V 는 보는 상태, E 는 리더가 낀 것
export function look(R, V, pr) {
  const E = R.eq[0], all = rowsOf(R, V.page, pr), back = V.page === 'sell' ? backRows(R) : [], T = TABS.find((t) => t.k === V.tab) || TABS[0], here = all.filter((r) => r.tab === T.k);
  const tabs = TABS.map((t) => ({ k: t.k, n: t.n, c: all.reduce((a, r) => a + (r.tab === t.k), 0) })), fit = new Map(here.map((r) => [r, mine(E, r.x)]));
  const num = (k) => here.reduce((a, r) => a + (k === 'mine' ? fit.get(r) : r.sub === k), 0), subs = T.subs.map(([k, n]) => ({ k, n, c: num(k) })).filter((s) => s.c), sub = subs.some((s) => s.k === V.sub[T.k]) ? V.sub[T.k] : '';
  const L = here.filter((r) => !sub || (sub === 'mine' ? fit.get(r) : r.sub === sub)), ix = new Map(all.map((r, i) => [r, i]));
  L.sort(V.sort === 'rec' ? (a, b) => fit.get(b) - fit.get(a) || b.one - a.one || b.q - a.q || ix.get(a) - ix.get(b) : (a, b) => (V.sort === 'lo' ? a.v - b.v : b.v - a.v) || ix.get(a) - ix.get(b));
  let groups = [['', L]];
  if (V.sort === 'rec' && !sub) { const G = new Map(), m = T.k === 'part'; if (m) G.set('mine', []); else if (T.k === 'am') G.set(CLS[E.gun.w], []); for (const s of T.subs) if (!G.has(s[0])) G.set(s[0], []); for (const r of L) { const k = m && fit.get(r) ? 'mine' : r.sub; if (!G.has(k)) G.set(k, []); G.get(k).push(r); } groups = [...G].filter(([, l]) => l.length).map(([k, l]) => [(T.subs.find((s) => s[0] === k) || [0, '기타'])[1], l]); if (!groups.length) groups = [['', []]]; }
  const flat = groups.flatMap((g) => g[1]); let sel = flat.find((r) => r.id === V.sel) || back.find((r) => r.id === V.sel) || null; if (!sel && !V.gone) sel = flat[0] || null; V.sel = sel ? sel.id : '';
  const max = sel ? maxOf(R, sel) : 0; if (V.qty === 5 && max < 5) V.qty = 1; const n = V.qty === 'm' ? Math.max(1, max) : V.qty;
  return { T, tabs, subs, sub, groups, back, sel, max, n: sel && many(sel) ? n : 1, bulk: V.page !== 'sell' ? null : T.k === 'etc' ? bulkOf(R, sub === 'mat' ? 'mat' : 'val') : WARE.includes(T.k) && sub !== 'mine' ? bulkOf(R, T.k + (sub ? '/' + sub : '')) : null };
}
// 수량을 고를 수 있는가: 총·방어구·특가는 한 번에 하나
export const many = (r) => (r.p === 'b' ? !r.one && ['am', 'use', 'etc'].includes(r.tab) : r.n > 1);
export const MAXN = 99;
export const maxOf = (R, r) => { const m = r.p === 's' ? r.n : Math.floor(R.money / Math.max(1, r.v)); return r.p === 's' ? m : Math.max(0, Math.min(m, r.p === 'r' ? r.n : many(r) ? MAXN : 1)); };
export const own = (R, x) => { const [t, a] = x.k.split(':'), f = x.k === 'gun' ? (y) => y.k === 'gun' && y.w === x.w : isGear(x.k) ? (y) => y.k.startsWith(`${t}:${a}`) : (y) => y.k === x.k, s = (L) => L.reduce((c, y) => c + (f(y) ? y.n : 0), 0), E = R.eq[0]; return { bag: s(R.bag), st: s(R.stash), on: x.k === 'gun' ? E.gun.w === x.w && (E.gun.q || 0) === (x.q || 0) && (E.gun.u || 0) === (x.u || 0) : isGear(x.k) && !!E[t] && E[t].split(':')[0] === a }; };

// 가방에 있어 지금은 못 파는 수
export const inBag = (R, tab) => R.bag.reduce((a, x) => a + (placeOf(x)[0] === tab && canSell(x) ? x.n : 0), 0);

// ───────── 사고팔기 ─────────
// 돌려주는 값: null 이면 아무것도 바뀌지 않았다
const whole = (n) => Number.isInteger(n) && n > 0;
export const wearable = (x) => x.k === 'gun' || isGear(x.k);
function wear(R, it) { // 리더가 바로 낀다. 끼고 있던 것은 보관함으로
  const E = R.eq[0], [t] = it.k.split(':');
  if (t === 'gun') { R.stash.push(E.gun); E.gun = it; const have = AMMOS[CLS[it.w]].find((q) => cnt(R.bag, ammoKey(it.w, q))); E.am = have || 'std'; return have ? '' : ' · 맞는 탄창이 가방에 없습니다'; }
  if (E[t]) add(R.stash, { k: `${t}:${E[t]}`, n: 1 }); E[t] = it.k.slice(t.length + 1); return '';
}
export function buy(R, x, n, pr, on) {
  const L = R.shop.l, i = L.indexOf(x); if (i < 0 || !whole(n) || (n > 1 && !many(row('b', x, x, 0, 0))) || (on && !wearable(x))) return null; const c = pr(x) * n; if (!(R.money >= c)) return null;
  R.money -= c; const it = { ...x, n }; delete it.one; if (x.m) it.m = { ...x.m }; if (x.pu) it.pu = { ...x.pu }; if (x.one) L.splice(i, 1); const name = `<b>${info(x).n}</b>${n > 1 ? ` ${n}개` : ''}`;
  if (on) return { it, c, msg: `${name} — 사서 바로 꼈습니다${wear(R, it)}` };
  const T = TECH[x.k], inB = /^(gun|am|use)$/.test(info(x).cat), b = !inB ? 0 : T ? Math.max(0, Math.min(n, T.cap - cnt(R.bag, x.k))) : n; // 드론과 로봇은 가방 한도까지만 가방에
  if (b && it.k === 'gun') R.bag.push({ ...it, f: 0 }); else if (b) add(R.bag, { ...it, n: b, f: 0 }); if (n > b) add(R.stash, { ...it, n: n - b });
  return { it, c, msg: `${name} — ${b ? '가방' : '보관함'}에 넣음${T ? ` · 가방 ${cnt(R.bag, x.k)}/${T.cap}대, 보관함 ${cnt(R.stash, x.k)}대` : ''}` };
}
function soldOne(R, o) { const L = R.sold || (R.sold = []), v = sell(o), h = L.find((q) => q.v === v && q.e.k === o.k && o.k !== 'gun'); if (h) { h.e.n += o.n; L.splice(L.indexOf(h), 1); L.unshift(h); } else L.unshift({ e: { ...o, f: 0 }, v }); }
export const trimSold = (R) => { if (R.sold && R.sold.length > 8) R.sold.length = 8; }; // 상점을 닫으면 최근 여덟 가지만 남긴다
export function sellOut(R, x, n) {
  if (!R.stash.includes(x) || !canSell(x) || !whole(n) || n > x.n) return null; const o = take(R.stash, x, n); if (!o) return null; const c = sell(o) * o.n; R.money += c; soldOne(R, o); return { it: o, c, msg: `<b>${info(o).n}</b>${o.n > 1 ? ` ${o.n}개` : ''} — 팔았습니다` };
}
export function buyBack(R, q, n) {
  const L = R.sold || [], i = L.indexOf(q); if (i < 0 || !whole(n) || n > q.e.n || !(R.money >= q.v * n)) return null; R.money -= q.v * n; const o = { ...q.e, n, f: 0 }; q.e = { ...q.e, n: q.e.n - n }; if (q.e.n < 1) L.splice(i, 1); add(R.stash, o); return { it: o, c: q.v * n, msg: `<b>${info(o).n}</b>${n > 1 ? ` ${n}개` : ''} — 되사서 보관함에 넣음` };
}
// 총에 달린 부품의 열쇠. 값 규칙에서 총값에 들어가지 않는다
export const fitted = (x) => (x.k === 'gun' ? Object.entries(x.m || {}).filter(([k, v]) => v && !/color/.test(k) && !['std', 'none', 'iron'].includes(v)).map(([k]) => partKey(x, k)) : []);
// 한 번에 팔기: 팔 물건(val), 강화 재료(mat), 일반 등급 총·방어구·부품(gun, 갈래까지면 gun/smg). 고장 난 장비, 잠근 것, 강화한 것, 부품 달린 총은 빠진다
const WARE = ['gun', 'ar', 'part'], plain = (x) => { const i = info(x); return !i.q && !i.u && !fitted(x).length; };
export function bulkOf(R, sub) {
  const [t, a] = sub.split('/'), ware = WARE.includes(t), L = R.stash.filter((x) => { if (!canSell(x)) return false; const [p, q] = placeOf(x); return ware ? p === t && (!a || q === a) && plain(x) : p === 'etc' && q === sub; }), N = new Map(); for (const x of L) { const n = info(x).n; N.set(n, (N.get(n) || 0) + x.n); }
  return { sub, L, names: [...N], n: L.reduce((a, x) => a + x.n, 0), v: L.reduce((a, x) => a + sell(x) * x.n, 0) };
}
export function sellBulk(R, sub) { const B = bulkOf(R, sub); if (!B.n) return null; for (const x of B.L) sellOut(R, x, x.n); return { it: B.L[0], c: B.v, msg: `<b>${B.names.length}종 ${B.n}개</b> — 모두 팔았습니다` }; }
// 누른 것 처리: 300밀리초 안의 두 번째 거래는 손이 떨린 것으로 보고 넘긴다
// 거래 뒤에는 카드가 밀려온다. 마우스가 그 자리면 HOLD 만큼 쉴 때까지 다른 물건은 고르기만 된다
export const GAP = 300, DBL = 380, HOLD = 600;
export function trade(R, V, how, id, pr, now, all) {
  if (now - V.t < GAP) return 0; let r = null; if (how === 'bulk') r = sellBulk(R, id); else {
    const c = [...rowsOf(R, V.page, pr), ...(V.page === 'sell' ? backRows(R) : [])].find((x) => x.id === id); if (!c) return null; const m = maxOf(R, c), n = all && c.p !== 'b' ? m : !many(c) ? 1 : V.qty === 'm' ? m : V.qty;
    r = c.p === 'b' ? buy(R, c.o, n, pr, how === 'wear') : c.p === 's' ? sellOut(R, c.o, n) : buyBack(R, c.o, n);
    if (r && !(c.p === 'b' ? R.shop.l : c.p === 's' ? R.stash : R.sold).includes(c.o)) { V.sel = ''; V.gone = 1; }
  } if (r) { V.t = now; V.msg = r.msg; V.ck = ''; } return r;
}

// ───────── 견주기 ─────────
const GS = [['방호', 'armor', 0, [0, 320]], ['이동', 'speed', 0, [90, 120]], ['재장전 시간', 'reload', 1, [60, 100]], ['탄 퍼짐', 'spread', 1, [80, 100]], ['감염자 피해', 'zed', 1, [30, 100]], ['받는 피해', 'cut', 1, [80, 100]], ['총소리', 'noise', 1, [70, 100]], ['총 위력', 'dm', 0, [90, 110]], ['감염자 상대 위력', 'zd', 0, [80, 120]]];
const r1 = (v) => Math.round(v * 10) / 10, bar = (v, r) => Math.max(0.02, Math.min(1, (v - r[0]) / (r[1] - r[0]))), line = (n, v, f, f0, d, u, lo) => ({ n, v, f, f0, d: d ? signed(d) + u : '', up: lo ? d < 0 : d > 0 });
const guns = (A, B, only) => STATS.map((s) => { const a = s.g(A), b = s.g(B), d = r1(a - b); return only && !d ? null : line(s.n, (s.t ? s.t(A) : a) + s.u, frac(s, a), frac(s, b), d, s.u, s.lo); }).filter(Boolean);
// { L: 능력치 줄, to: 무엇과 견주었나, no: 맞지 않는 까닭 }
export function compare(R, x) {
  const E = R.eq[0], g = E.gun, [t, a, b, c] = x.k.split(':'), me = info(g).n;
  if (t === 'gun') return { L: guns(weaponOf(x), weaponOf(g)), to: me };
  if (isGear(x.k)) { const A = arOf({ ...E, [t]: x.k.slice(t.length + 1) }), B = arOf(E); return { L: GS.filter(([, k]) => k === 'armor' || r1(A[k] * 100) !== 100 || r1(B[k] * 100) !== 100).map(([n, k, lo, r]) => { const p = k === 'armor' ? 1 : 100, u = p > 1 ? '%' : '', v = r1(A[k] * p), w = r1(B[k] * p); return line(n, v + u, bar(v, r), bar(w, r), r1(v - w), u, lo); }), to: E[t] ? info({ k: `${t}:${E[t]}`, n: 1 }).n : '빈 자리', all: 1 }; }
  if (t === 'p') { if (!fits(g.w, x.k)) return { L: [], no: `지금 낀 ${me}에는 달 수 없습니다` }; return { L: guns(weaponOf({ ...g, m: { ...g.m, [a]: b }, pu: { ...g.pu, [a]: +c || 0 } }), weaponOf(g), 1), to: `${me}에 달린 것` }; }
  if (t === 'am') { if (a !== CLS[g.w]) return { L: [], no: `지금 낀 ${me}에는 맞지 않습니다` }; return { L: guns(weaponOf(g, b), weaponOf(g, E.am), 1), to: `${me}에 넣은 탄` }; }
  return { L: [] };
}
export const forGuns = (R, x) => { const [t, a] = x.k.split(':'), g = R.eq[0].gun.w; return t !== 'am' && t !== 'p' ? [] : GUNS.filter((w) => (t === 'am' ? CLS[w] === a : fits(w, x.k))).sort((p, q) => (q === g) - (p === g)).map((w) => baseGun(w).name); };
export function setInfo(R, x) { if (!isGear(x.k)) return null; const [t, a] = x.k.split(':'), S = SETS[a]; if (!S) return null; const c = setCount({ ...R.eq[0], [t]: a })[a]; return { n: S.n, c, L: [3, 5].map((k) => [k, S[k][0], c >= k]) }; }
