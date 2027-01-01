// 가방 화면 부품: 물건 칸, 설명 풍선(장착품과 비교), 끌어 놓기, 대원 칸, 무기 칸. 작전 중 가방과 기지 장비가 함께 쓴다
import { ic } from './icons.js';
import { WEAPONS, TECH } from './data.js';
import { slotsFor } from './gunmods.js';
import { STATS, frac } from './gunstat.js';
import { info, sell, RAR, RCOL, kin, AMMO, AMMOS, CLS, CLSN, arOf, gearStat, isGear, setCount, SETS, PARTN, GSLOT, weaponOf, fits, ammoKey, cnt, tierOf, TIERS } from './rpg.js';
import { DOLL } from './doll.js';
import { sfx } from './audio.js';
import { gunSrc } from './gunpic.js';
import { quickable } from './quick.js';
import { sym } from './kinds.js';
export const U = 'assets/ui/';
export const iconOf = (e) => { const [t, a, b] = e.k.split(':'); if (t === 'gun') return gunSrc(e); if (t === 'note') return `${U}i_note.webp`; if (t === 'p') { const im = info(e).im; return im && !/std|^fh$|^mbusr$/.test(im) ? `${U}p_${im === 'pmag40' ? 'pmag' : im}.webp` : `${U}i_p.webp`; } return `${U}i_${isGear(e.k) ? `${t}_${a}` : e.k.replace(/:/g, '_')}.webp`; };
export const CATN = { gun: '총', am: '탄창', use: '소모품', part: '부품', ar: '방어구', mat: '강화 재료', val: '팔 물건', quest: '의뢰 물품' }, ORD = Object.keys(CATN);
export const sorted = (L) => L.map((e, i) => [e, i]).sort((a, b) => ORD.indexOf(info(a[0]).cat) - ORD.indexOf(info(b[0]).cat) || (info(b[0]).q || 0) - (info(a[0]).q || 0));
const noPart = (w) => w === 'ak' || w === 'uzi', real = (id) => id && !['std', 'none', 'iron'].includes(id);
const OWN = { med: 'H', pill: 'Z', fl: 'G', fr: 'T' }; // 늘 듣는 전용 키
const REG = new Map(); let rid = 0; // 화면에 놓인 칸 → 물건 (설명 풍선용)
export const hold = (e, o) => { if (rid > 4000) { REG.clear(); rid = 0; } REG.set('' + ++rid, [e, o]); return rid; };
export function tile(e, src, i, o = {}) { const f = info(e), q = f.q || 0, K = kin(e); return `<button class="tl q${q}${K.k === 'quest' ? ' qt' : ''}${f.cat === 'gun' ? ' w2' : ''}${o.on ? ' on' : ''}${o.dim ? ' dim' : ''}${e.f || (src === 'st' && e.nw) ? ' nw' : ''}" ${src ? `data-s="${src}" ` : ''}data-i="${i}" data-r="${hold(e, src ? { ...o, src } : o)}" style="--q:${K.c}">${sym(K.k)}<img src="${iconOf(e)}" alt="" draggable="false"><span>${f.n}</span>${src === 'bag' && OWN[e.k] ? `<kbd>${OWN[e.k]}</kbd>` : ''}${e.n > 1 ? `<b>${e.n}</b>` : ''}${f.u ? `<s>+${f.u}</s>` : ''}${o.on ? '<em>장착 중</em>' : ''}${o.up ? '<u class="up"></u>' : ''}</button>`; }
// 가방 분류: 위쪽 단추로 한 종류만 보거나, 전부 볼 때는 종류마다 칸을 나눈다
export const FL = { bag: '', st: '', n: 0, pt: false }; // pt: 총의 빈 부품 자리까지 펼쳤나
const FLT = [['gun', '총'], ['am', '탄창'], ['use', '소모품'], ['ar', '방어구'], ['part', '부품'], ['etc', '재료·기타']], catOf = (e) => { const c = info(e).cat; return FLT.some(([k]) => k === c) ? c : 'etc'; };
export const chips = (L, src) => { const n = {}; for (const e of L) { const c = catOf(e); n[c] = (n[c] || 0) + 1; } if (FL[src] && !n[FL[src]]) FL[src] = ''; return `<div class="fls">${[['', '전체'], ...FLT.filter(([k]) => n[k])].map(([k, t]) => `<button class="${FL[src] === k ? 'on' : ''}" data-fl="${k}" data-fs="${src}">${t}${k ? `<i>${n[k]}</i>` : ''}</button>`).join('')}</div>`; };
const slotI = (e) => { const [t, a] = e.k.split(':'); return isGear(e.k) ? GSLOT.indexOf(t) : t === 'p' ? ['optic', 'cover', 'muzzle', 'brl', 'hg', 'grip', 'laser', 'mag', 'pgrip', 'trig', 'gas', 'stock'].indexOf(a) : 0; };
export const questBox = (L) => (L.length ? `<div class="gh gc gq">의뢰 물품<small>끝내면 넘긴다 · 버릴 수 없음</small></div><div class="tg">${L.join('')}</div>` : '');
export const grid = (L, src, o = () => ({})) => {
  const G = {}; for (const [e, i] of sorted(L)) { const c = catOf(e); (G[c] = G[c] || []).push([e, i]); } if (G.ar) G.ar.sort((a, b) => slotI(a[0]) - slotI(b[0])); if (G.part) G.part.sort((a, b) => slotI(a[0]) - slotI(b[0]));
  const Q = (G.etc || []).filter(([e]) => info(e).cat === 'quest'); if (Q.length) G.etc = G.etc.filter((x) => !Q.includes(x)); if (G.etc && !G.etc.length) delete G.etc; // 의뢰 물품은 늘 맨 앞
  return questBox(Q.map(([e, i]) => tile(e, src, i, o(e)))) + FLT.filter(([k]) => G[k] && (!FL[src] || FL[src] === k)).map(([k, t]) => `<div class="gh gc">${t}</div><div class="tg">${G[k].map(([e, i]) => tile(e, src, i, o(e))).join('')}</div>`).join('');
};
// ───────── 대원 칸 ─────────
const vit = (n, v, m, c) => `<div class="vt ${c}"><span>${n}</span><i><i style="width:${m ? Math.max(0, Math.min(100, v / m * 100)) : 0}%"></i></i><b>${Math.max(0, v | 0)}<small>/${m | 0}</small></b></div>`;
// 세트 효과: 모은 수와 켜진 효과
const setRows = (eq, only) => { const c = setCount(eq); return Object.keys(SETS).filter((s) => (only ? s === only : c[s] >= 2)).map((s) => `<div class="sets"><b>${SETS[s].n} 세트<em>${c[s] || 0}/5</em></b>${[3, 5].map((n) => `<span class="${c[s] >= n ? 'on' : ''}">${n}개 · ${SETS[s][n][0]}</span>`).join('')}</div>`).join(''); };
export function dollPanel(o, eq, v, head = '', foot = '') {
  const slot = (e, n, s, sub) => `<div class="ds q${e ? info(e).q || 0 : 0}${e ? ' f' : ''}" data-slot="${s}" style="--q:${e ? RCOL[info(e).q || 0] : 'transparent'}" ${e ? `data-r="${hold(e, { eq: 1 })}"` : ''}><small>${n}</small>${e ? `<img src="${iconOf(e)}" alt="" draggable="false">${info(e).u ? `<s>+${info(e).u}</s>` : ''}` : `<u>${ic('plus')}</u>`}<span>${sub}</span></div>`;
  return `<section class="bp dl"><div class="dh"><b>${o.name}</b><span>${o.role}</span><em class="t${tierOf(o)}">${TIERS[tierOf(o)].n}<small>레벨 ${o.lvl}</small></em></div>${head}<div class="dm"><div id="doll" data-z="eq"></div><div class="dsl">${GSLOT.map((s) => (eq[s] ? slot({ k: `${s}:${eq[s]}`, n: 1 }, PARTN[s], s, SETS[eq[s].split(':')[0]].n) : slot(null, PARTN[s], s, ''))).join('')}</div></div><div class="vts">${setRows(eq)}${v ? vit('체력', v.hp, v.maxHp, 'h') + vit('방호', v.ar, v.maxAr, 'a') : vit('방호', arOf(eq).armor, arOf(eq).armor, 'a')}${foot}</div></section>`;
}
// ───────── 무기 칸 ─────────
export function gunPanel(eq, bag, mate) {
  const g = eq.gun, w = weaponOf(g, eq.am), q = g.q || 0, SL = noPart(g.w) ? [] : slotsFor(g.w).filter((s) => !/color/.test(s.k)), pi = WEAPONS.g19, k = CLS[g.w], fit = (s) => { const id = (g.m || {})[s.k]; return real(id) && s.opts.some((x) => x.id === id); }, has = SL.filter(fit), show = FL.pt ? SL : has;
  return `<div class="gp" data-z="eq" data-slot="gun" style="--q:${RCOL[q]}"><div class="gph" data-r="${hold(g, { eq: 1 })}"><i>1</i><b>${info(g).n}</b><small>${RAR[q]}</small></div><div class="gpi" data-r="${hold(g, { eq: 1 })}"><img src="${gunSrc(g)}" alt="" draggable="false"></div>${mate ? '<p class="nt">분대원은 보통탄을 스스로 챙깁니다.</p>' : `<div class="ams">${AMMOS[k].map((t) => { const n = cnt(bag, ammoKey(g.w, t)); return `<button class="${eq.am === t ? 'on' : ''}${n ? '' : ' no'}" data-am="${t}" data-r="${hold({ k: `am:${k}:${t}`, n: 1 }, {})}" style="--a:${AMMO[t].c}"><i></i>${AMMO[t].n}<b>${n}</b></button>`; }).join('')}</div>`}
    ${SL.length ? `<div class="pth"><span>부품 <b>${has.length}/${SL.length}</b></span><button class="lk2" data-pts="1">${FL.pt ? '접기' : '바꾸기'}</button></div>${FL.pt ? '<p class="nt">맞는 부품을 총으로 끌어다 놓으면 끼웁니다.</p>' : ''}${show.length ? '<div class="pts">' : ''}${show.map((s) => { const id = (g.m || {})[s.k], on = fit(s), u = (g.pu || {})[s.k], e = on ? { k: `p:${s.k}:${id}${u ? ':' + u : ''}`, n: 1 } : null; return `<div class="pt${on ? ' f' : ''}" data-slot="p:${s.k}" ${on ? `data-s="part" data-i="${s.k}" data-r="${hold(e, { eq: 1, off: 1 })}" style="--q:${RCOL[info(e).q || 0]}"` : ''}>${on ? `<img src="${iconOf(e)}" alt="" draggable="false">` : ic(s.k)}${on && u ? `<s>+${u}</s>` : ''}<span>${s.name.replace('·', '·<wbr>')}</span></div>`; }).join('')}${show.length ? '</div>' : ''}` : '<p class="nt">노획한 총은 부품을 달 수 없습니다</p>'}
    <div class="gnv"><span><b>${w.dmg}${w.pellets ? '×' + w.pellets : ''}</b>피해</span><span><b>${w.mag}</b>장탄</span><span><b>${Math.round(w.range)}m</b>사거리</span><span><b>${Math.round(w.noise)}m</b>소음</span></div><div class="gsv">${STATS.filter((q) => ['rpm', 'acc', 'rec', 'aim', 'mob', 'rl'].includes(q.k)).map((q) => `<span>${q.n}<b>${q.g(w)}${q.u}</b><i><i style="width:${frac(q, q.g(w)) * 100}%"></i></i></span>`).join('')}</div></div>
    ${mate ? '' : `<div class="gp sm"><div class="gph"><i>2</i><b>${pi.name}</b><small>기본 권총</small></div><div class="gpi"><img src="${U}w_g19.webp" alt="" draggable="false"></div></div>`}`;
}
// ───────── 설명 풍선 ─────────
let tip = null; const el = (id) => document.getElementById(id) || document.body.appendChild(Object.assign(document.createElement('div'), { id }));
const cmp = (n, a, b, u = '', low, ar) => { const d = Math.round((a - b) * 10) / 10, g = low ? d < 0 : d > 0; if (ar) return `<div class="ar"><span>${n}</span><b>${Math.round(b * 10) / 10}${u}${d ? ` → <i class="${g ? 'up' : 'dn'}">${Math.round(a * 10) / 10}${u}</i>` : ''}</b></div>`; return `<div><span>${n}</span><b>${Math.round(a * 10) / 10}${u}</b>${d ? `<em class="${g ? 'up' : 'dn'}">${d > 0 ? '+' : ''}${d}</em>` : '<em></em>'}</div>`; };
const WS = STATS.map((q) => [q.n, q.g, q.u, q.lo]); // 무기고와 같은 능력치 숫자
// 두 차림의 차이 (세트 효과까지 셈한 값)
export const gearCmp = (A, B, ar) => { const x = arOf(A), y = arOf(B); return cmp('방호', x.armor, y.armor, '', 0, ar) + [['이동', 'speed'], ['재장전 시간', 'reload', 1], ['탄 퍼짐', 'spread', 1], ['감염자에게 받는 피해', 'zed', 1]].filter(([, k]) => x[k] !== 1 || y[k] !== 1).map(([n, k, l]) => cmp(n, x[k] * 100, y[k] * 100, '%', l, ar)).join(''); };
export const gunCmp = (A, B, ar) => { const x = weaponOf(A), y = weaponOf(B); return WS.filter(([, g]) => Math.abs(g(x) - g(y)) > 0.02).map(([n, g, u, l]) => cmp(n, g(x), g(y), u, l, ar)).join(''); };
// 그 자리에서 실제로 되는 것만 적는다 (base.js 의 use/out, field.js 의 act.use 와 맞춘다)
function hint(e, o, H) {
  if (o.tip) return o.tip; if (o.off) return '끌어내면 뗀다'; const s = o.src, [t, a] = e.k.split(':'), g = H.eq().gun.w; if (!s) return t === 'am' && !o.eq ? '왼쪽 클릭 이 탄으로 바꾸기' : ''; if (s === 'gnd') return '왼쪽 클릭 줍기 · 끌어서 옮기기'; if (s !== 'st' && s !== 'bag') return '';
  const on = t === 'gun' ? '장착' : isGear(e.k) ? '입기' : t === 'p' && fits(g, e.k) ? '끼우기' : t === 'am' && a === CLS[g] && s === 'bag' && (!H.home || H.lead) ? '장전' : '', to = s === 'st' ? '가방으로' : H.home ? '보관함으로' : info(e).cat === 'quest' ? '' : '버리기';
  const l = on || (H.home ? (t === 'p' && s === 'st' ? '' : to) : /^(med|mre|pill|plate)$/.test(t) ? '사용' : t === 'fl' || t === 'fr' ? '던질 것으로 고르기' : TECH[t] ? '꺼내기' : '');
  return [l && `왼쪽 클릭 ${l}`, to && to !== l && `오른쪽 클릭 ${to}`, '끌어서 옮기기'].filter(Boolean).join(' · ');
}
function tipHTML(e, o, H) {
  const eq = H.eq(), hn = hint(e, o, H);
  const f = info(e), q = f.q || 0, [t, a, b, c] = e.k.split(':'); let s = '', note = '';
  if (eq && t === 'gun') { const x = weaponOf(e), y = weaponOf(eq.gun); s = WS.map(([n, g, u, l]) => cmp(n, g(x), g(y), u, l)).join(''); if (!o.eq) note = '숫자 옆은 지금 총과의 차이'; const P = Object.entries(e.m || {}).filter(([, v]) => real(v)).map(([k, v]) => info({ k: `p:${k}:${v}${(e.pu || {})[k] ? ':' + e.pu[k] : ''}`, n: 1 }).n); if (P.length) s += `<p>부품 · ${P.join(', ')}</p>`; if (e.a != null) s += `<p>남은 탄 ${e.a}발 · ${CLSN[CLS[e.w]]} 탄창 사용</p>`; }
  else if (eq && t === 'p') { if (!fits(eq.gun.w, e.k)) note = '지금 총에는 달 수 없음'; else { const x = weaponOf({ ...eq.gun, m: { ...eq.gun.m, [a]: b }, pu: { ...eq.gun.pu, [a]: +c || 0 } }), y = weaponOf({ ...eq.gun, m: { ...eq.gun.m, [a]: o.off ? undefined : eq.gun.m[a] } }); s = WS.filter(([, g]) => Math.abs(g(x) - g(y)) > 0.04).map(([n, g, u, l]) => cmp(n, g(x), g(y), u, l)).join(''); } }
  else if (eq && isGear(e.k)) { if (!o.eq) { s = gearCmp({ ...eq, [t]: e.k.slice(t.length + 1) }, eq); note = '숫자 옆은 지금 차림과의 차이'; } s += setRows({ ...eq, [t]: e.k.slice(t.length + 1) }, a); } else if (t === 'am' && eq && a !== CLS[eq.gun.w]) note = '지금 총에는 맞지 않음';
  return `<header style="--q:${kin(e).c}"><b>${sym(kin(e).k)}${f.n}</b><small>${f.cat === 'quest' ? '' : RAR[q] + ' · '}${CATN[f.cat]}${f.slot ? ` · ${f.slot}` : ''}</small></header>${f.d ? `<p class="d">${f.d}</p>` : ''}${s ? `<div class="st">${s}</div>` : ''}${note ? `<p class="n">${note}</p>` : ''}<footer><span></span><span>${f.cat === 'quest' ? '팔거나 버릴 수 없음' : `판매 $${(sell(e) * (e.n || 1)).toLocaleString('en-US')}`}</span></footer>${(o.eq && !o.off) || !hn ? '' : `<small class="k">${hn}</small>`}`;
}
export const hideTip = () => { if (tip) tip.style.display = 'none'; };
// ───────── 누르기 · 끌어 놓기 · 대원 돌려 보기 ─────────
export const drag = { on: false };
export function bindBag(root, H) { // H: { eq(), use(src,i,ev), out(src,i,ev), move(src,i,zone,ev), ammo(t) }
  const item = (t) => t.closest && t.closest('[data-s]'), place = (e) => { const w = tip.offsetWidth, h = tip.offsetHeight; tip.style.left = Math.min(innerWidth - w - 10, e.clientX + 18) + 'px'; tip.style.top = Math.max(10, Math.min(innerHeight - h - 10, e.clientY + 14)) + 'px'; };
  root.onpointerover = (e) => { const t = e.target.closest('[data-r]'); if (!t || drag.on) return hideTip(); const r = REG.get(t.dataset.r); if (!r) return hideTip(); tip = el('itip'); tip.innerHTML = tipHTML(r[0], r[1], H); tip.style.display = 'block'; place(e); }; root.onpointermove = (e) => { if (tip && tip.style.display === 'block') place(e); }; root.onpointerleave = hideTip; root.oncontextmenu = (e) => e.preventDefault(); root.ondragstart = (e) => e.preventDefault();
  root.onpointerdown = (e) => { if (e.button > 2) return; // 마우스 옆 단추는 단축 키가 받는다
    const fl = e.target.closest('[data-fl]'); if (fl) { hideTip(); if (!fl.classList.contains('no')) { FL[fl.dataset.fs] = fl.dataset.fl; FL.n++; sfx.click(); H.redraw(); } return; }
    if (e.target.closest('[data-pts]')) { hideTip(); FL.pt = !FL.pt; FL.st = FL.bag = FL.pt ? 'part' : ''; FL.n++; sfx.click(); H.redraw(); return; }
    const qb = e.target.closest('[data-qk]'); if (qb) { if (H.slot && !e.button) { hideTip(); H.slot(+qb.dataset.qk); } return; } const am = e.target.closest('[data-am]'); if (am) { hideTip(); H.ammo(am.dataset.am); return; }
    const t = item(e.target); if (!t) { if (e.target.id === 'doll') { let x = e.clientX; const mv = (v) => { DOLL.yaw -= (v.clientX - x) * 0.011; x = v.clientX; }, up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); }; addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up); } return; }
    e.preventDefault(); const src = t.dataset.s, i = t.dataset.i, r = REG.get(t.dataset.r), x0 = e.clientX, y0 = e.clientY; if (e.button === 2) { hideTip(); return H.out(src, i, e); } if (e.button) return; let g = null, over = null;
    const zone = (v) => { const z = document.elementFromPoint(v.clientX, v.clientY); return z && z.closest('[data-z]'); }, mark = (z) => { if (over === z) return; if (over) over.classList.remove('zo'); over = z; if (z) z.classList.add('zo'); };
    const mv = (v) => { if (!g) { if (Math.hypot(v.clientX - x0, v.clientY - y0) < 6) return; drag.on = true; hideTip(); g = el('idrag'); g.innerHTML = `<img src="${iconOf(r[0])}" alt="">`; g.className = r[0].k === 'gun' ? 'w2' : ''; g.style.display = 'flex'; t.classList.add('lift'); const [k, a] = r[0].k.split(':'), key = k === 'p' ? 'p:' + a : k; if (!(k === 'p' && !fits(H.eq().gun.w, r[0].k))) { const q = root.querySelectorAll(`[data-slot="${key}"]`); for (const s of q.length ? q : k === 'p' ? root.querySelectorAll('[data-slot="gun"]') : []) s.classList.add('can'); } if (quickable(r[0].k)) for (const s of root.querySelectorAll('.qs')) s.classList.add('can'); } g.style.transform = `translate(${v.clientX}px,${v.clientY}px) translate(-50%,-50%)`; mark(zone(v)); };
    const end = (v, ok) => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', cx); removeEventListener('blur', cx); const was = !!g; if (g) { g.style.display = 'none'; t.classList.remove('lift'); root.querySelectorAll('.can').forEach((s) => s.classList.remove('can')); } const z = over; mark(null); drag.on = false; if (was) { const sw = (c) => c.stopPropagation(); addEventListener('click', sw, true); setTimeout(() => removeEventListener('click', sw, true)); } /* 끌어 놓은 뒤 따라오는 클릭이 바깥 누르기로 읽혀 창이 닫히지 않게 */ if (!ok) return; if (!was) { hideTip(); H.use(src, i, v); } else if (z && z.dataset.z !== src) H.move(src, i, z.dataset.z, v); }, up = (v) => end(v, true), cx = (v) => end(v, false);
    addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', cx); addEventListener('blur', cx);
  };
}
