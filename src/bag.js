// 가방 화면 부품: 물건 칸, 설명 풍선(장착품과 비교), 끌어 놓기, 대원 칸, 무기 칸. 작전 중 가방과 기지 장비가 함께 쓴다
import { ic } from './icons.js';
import { WEAPONS } from './data.js';
import { slotsFor, statBars } from './gunmods.js';
import { info, sell, RAR, RCOL, AMMO, AMMOS, CLS, CLSN, AR, PACK, weaponOf, fits, ammoKey, cnt, tierOf } from './rpg.js';
import { DOLL } from './doll.js';
export const U = 'assets/ui/';
export const iconOf = (e) => { const [t, a, b] = e.k.split(':'); if (t === 'gun') return `${U}w_${e.w}.webp`; if (t === 'note') return `${U}i_note.webp`; if (t === 'p') { const im = info(e).im; return im && !/std|^fh$|^mbusr$/.test(im) ? `${U}p_${im === 'pmag40' ? 'pmag' : im}.webp` : `${U}i_p.webp`; } return `${U}i_${e.k.replace(/:/g, '_')}.webp`; };
export const CATN = { gun: '총', am: '탄창', use: '소모품', part: '부품', ar: '방호구', pk: '배낭', val: '팔 물건', quest: '의뢰 물품' }, ORD = Object.keys(CATN);
export const sorted = (L) => L.map((e, i) => [e, i]).sort((a, b) => ORD.indexOf(info(a[0]).cat) - ORD.indexOf(info(b[0]).cat) || (info(b[0]).q || 0) - (info(a[0]).q || 0));
const noPart = (w) => CLS[w] === 'ak' || w === 'uzi', real = (id) => id && !['std', 'none', 'iron'].includes(id);
const REG = new Map(); let rid = 0; // 화면에 놓인 칸 → 물건 (설명 풍선용)
const hold = (e, o) => { if (rid > 4000) { REG.clear(); rid = 0; } REG.set('' + ++rid, [e, o]); return rid; };
export function tile(e, src, i, o = {}) { const f = info(e), q = f.q || 0; return `<button class="tl q${q}${f.cat === 'gun' ? ' w2' : ''}${o.on ? ' on' : ''}${o.dim ? ' dim' : ''}${e.f ? ' nw' : ''}" data-s="${src}" data-i="${i}" data-r="${hold(e, o)}" style="--q:${RCOL[q]}"><img src="${iconOf(e)}" alt="" draggable="false"><span>${f.n}</span>${e.n > 1 ? `<b>${e.n}</b>` : ''}${o.on ? '<em>사용 중</em>' : ''}</button>`; }
export const grid = (L, src, o = () => ({})) => sorted(L).map(([e, i]) => tile(e, src, i, o(e))).join('');
export const wbar = (w, m) => `<div class="wbr${w > m ? ' ov' : ''}"><i style="width:${Math.min(100, w / m * 100)}%"></i><span>${w.toFixed(1)} / ${m}kg</span></div>`;
// ───────── 대원 칸 ─────────
const vit = (n, v, m, c) => `<div class="vt ${c}"><span>${n}</span><i><i style="width:${m ? Math.max(0, Math.min(100, v / m * 100)) : 0}%"></i></i><b>${Math.max(0, v | 0)}<small>/${m | 0}</small></b></div>`;
export function dollPanel(o, eq, pack, bag, v, head = '') {
  const slot = (e, n, s, sub) => `<div class="ds q${e ? info(e).q || 0 : 0}${e ? ' f' : ''}" data-slot="${s}" style="--q:${e ? RCOL[info(e).q || 0] : 'transparent'}" ${e ? `data-r="${hold(e, { eq: 1 })}"` : ''}><small>${n}</small>${e ? `<img src="${iconOf(e)}" alt="" draggable="false">` : `<u>${ic('plus')}</u>`}<span>${sub}</span></div>`;
  const quick = pack == null ? '' : [['med', 'H'], ['pill', 'Z'], ['plate', ''], ['fl', 'G'], ['fr', 'G'], ['ch', '']].map(([k, key]) => { const n = cnt(bag, k), i = bag.findIndex((x) => x.k === k); return `<button class="qk${n ? '' : ' no'}" ${n ? `data-s="bag" data-i="${i}" data-r="${hold(bag[i], {})}"` : 'tabindex="-1"'}><img src="${U}i_${k}.webp" alt="" draggable="false"><b>${n}</b>${key ? `<kbd>${key}</kbd>` : ''}</button>`; }).join('');
  return `<section class="dl"><div class="dh"><b>${o.name}</b><span>${o.role}</span><em class="t${tierOf(o)}">티어 ${tierOf(o)}<small>레벨 ${o.lvl}</small></em></div>${head}<div class="dm"><div id="doll" data-z="eq"></div><div class="dsl">${slot({ k: 'ar:' + eq.ar, n: 1 }, '방호구', 'ar', AR[eq.ar].short)}${pack == null ? '' : slot(pack ? { k: 'pk:' + pack, n: 1 } : null, '배낭', 'pk', pack ? PACK[pack].n : '없음')}</div><div class="dsr">${quick}</div></div>${v ? `<div class="vts">${vit('체력', v.hp, v.maxHp, 'h')}${vit('방호', v.ar, v.maxAr, 'a')}</div>` : `<div class="vts">${vit('방호', AR[eq.ar].armor, 170, 'a')}</div>`}</section>`;
}
// ───────── 무기 칸 ─────────
export function gunPanel(eq, bag, mate) {
  const g = eq.gun, w = weaponOf(g, eq.am), q = g.q || 0, SL = noPart(g.w) ? [] : slotsFor(g.w).filter((s) => !/color/.test(s.k)), pi = WEAPONS.g19, k = CLS[g.w];
  return `<div class="gp" data-z="eq" data-slot="gun" style="--q:${RCOL[q]}"><div class="gph" data-r="${hold(g, { eq: 1 })}"><i>1</i><b>${info(g).n}</b><small>${RAR[q]}</small></div><div class="gpi" data-r="${hold(g, { eq: 1 })}"><img src="${U}w_${g.w}.webp" alt="" draggable="false"></div>
    ${SL.length ? `<div class="pts">${SL.map((s) => { const id = (g.m || {})[s.k], on = real(id) && s.opts.some((x) => x.id === id), e = on ? { k: `p:${s.k}:${id}`, n: 1 } : null; return `<div class="pt${on ? ' f' : ''}" data-slot="p:${s.k}" ${on ? `data-s="part" data-i="${s.k}" data-r="${hold(e, { eq: 1, off: 1 })}" style="--q:${RCOL[info(e).q || 0]}"` : ''}>${on ? `<img src="${iconOf(e)}" alt="" draggable="false">` : ic(s.k)}<span>${s.name}</span></div>`; }).join('')}</div>` : '<p class="nt">노획한 총은 부품을 달 수 없습니다</p>'}
    <div class="gnv"><span><b>${w.dmg}${w.pellets ? '×' + w.pellets : ''}</b>위력</span><span><b>${w.mag}</b>장탄</span><span><b>${Math.round(w.range)}m</b>사거리</span><span><b>${Math.round(w.noise)}m</b>소음</span></div><div class="gsv">${statBars(w).map(([n, v]) => `<span>${n}<i><i style="width:${v * 100}%"></i></i></span>`).join('')}</div>
    ${mate ? '<p class="nt">분대원은 보통탄을 스스로 챙깁니다.</p>' : `<div class="ams">${AMMOS[k].map((t) => { const n = cnt(bag, ammoKey(g.w, t)); return `<button class="${eq.am === t ? 'on' : ''}${n ? '' : ' no'}" data-am="${t}" data-r="${hold({ k: `am:${k}:${t}`, n: 1 }, {})}" style="--a:${AMMO[t].c}"><i></i>${AMMO[t].n}<b>${n}</b></button>`; }).join('')}</div>`}</div>
    ${mate ? '' : `<div class="gp sm"><div class="gph"><i>2</i><b>${pi.name}</b><small>기본 권총</small></div><div class="gpi"><img src="${U}w_g19.webp" alt="" draggable="false"></div></div>`}`;
}
// ───────── 설명 풍선 ─────────
let tip = null; const el = (id) => document.getElementById(id) || document.body.appendChild(Object.assign(document.createElement('div'), { id }));
const cmp = (n, a, b, u = '', low) => { const d = Math.round((a - b) * 10) / 10, g = low ? d < 0 : d > 0; return `<div><span>${n}</span><b>${Math.round(a * 10) / 10}${u}</b>${d ? `<em class="${g ? 'up' : 'dn'}">${d > 0 ? '+' : ''}${d}</em>` : '<em></em>'}</div>`; };
const WS = [['위력', (w) => w.dmg * (w.pellets || 1)], ['장탄', (w) => w.mag], ['분당 발사', (w) => w.rpm], ['사거리', (w) => w.range, 'm'], ['정확도', (w) => 100 - w.spread * 1000], ['재장전', (w) => w.reload, '초', 1], ['소음', (w) => w.noise, 'm', 1]];
function tipHTML(e, o, eq) {
  const f = info(e), q = f.q || 0, [t, a, b] = e.k.split(':'); let s = '', note = '';
  if (eq && t === 'gun') { const x = weaponOf(e), y = weaponOf(eq.gun); s = WS.map(([n, g, u, l]) => cmp(n, g(x), g(y), u, l)).join(''); if (!o.eq) note = '숫자 옆은 지금 총과의 차이'; const P = Object.entries(e.m || {}).filter(([, v]) => real(v)).map(([k, v]) => info({ k: `p:${k}:${v}`, n: 1 }).n); if (P.length) s += `<p>부품 · ${P.join(', ')}</p>`; if (e.a != null) s += `<p>남은 탄 ${e.a}발 · ${CLSN[CLS[e.w]]} 탄창 사용</p>`; }
  else if (eq && t === 'p') { if (!fits(eq.gun.w, e.k)) note = '지금 총에는 달 수 없음'; else { const x = weaponOf({ ...eq.gun, m: { ...eq.gun.m, [a]: b } }), y = weaponOf({ ...eq.gun, m: { ...eq.gun.m, [a]: o.off ? undefined : eq.gun.m[a] } }); s = WS.filter(([, g]) => Math.abs(g(x) - g(y)) > 0.04).map(([n, g, u, l]) => cmp(n, g(x), g(y), u, l)).join(''); } }
  else if (eq && t === 'ar') { const x = AR[a], y = AR[eq.ar]; s = cmp('방호', x.armor, y.armor) + cmp('기동', x.speed * 100, y.speed * 100, '%'); if (x.zed) s += `<p>감염자에게 받는 피해 ${Math.round((1 - x.zed) * 100)}% 감소</p>`; } else if (t === 'am' && eq && a !== CLS[eq.gun.w]) note = '지금 총에는 맞지 않음';
  return `<header style="--q:${RCOL[q]}"><b>${f.n}</b><small>${RAR[q]} · ${CATN[f.cat]}${f.slot ? ` · ${f.slot}` : ''}</small></header>${f.d ? `<p class="d">${f.d}</p>` : ''}${s ? `<div class="st">${s}</div>` : ''}${note ? `<p class="n">${note}</p>` : ''}<footer><span>${(f.w * (e.n || 1)).toFixed(1)}kg</span><span>판매 $${(sell(e) * (e.n || 1)).toLocaleString('en-US')}</span></footer>${o.eq && !o.off ? '' : `<small class="k">${o.off ? '끌어내면 뗀다' : '클릭 사용 · 끌어서 옮기기 · 오른쪽 클릭 빼기'}</small>`}`;
}
export const hideTip = () => { if (tip) tip.style.display = 'none'; };
// ───────── 누르기 · 끌어 놓기 · 대원 돌려 보기 ─────────
export const drag = { on: false };
export function bindBag(root, H) { // H: { eq(), use(src,i,ev), out(src,i,ev), move(src,i,zone,ev), ammo(t) }
  const item = (t) => t.closest && t.closest('[data-s]'), place = (e) => { const w = tip.offsetWidth, h = tip.offsetHeight; tip.style.left = Math.min(innerWidth - w - 10, e.clientX + 18) + 'px'; tip.style.top = Math.max(10, Math.min(innerHeight - h - 10, e.clientY + 14)) + 'px'; };
  root.onpointerover = (e) => { const t = e.target.closest('[data-r]'); if (!t || drag.on) return hideTip(); const r = REG.get(t.dataset.r); if (!r) return hideTip(); tip = el('itip'); tip.innerHTML = tipHTML(r[0], r[1], H.eq()); tip.style.display = 'block'; place(e); }; root.onpointermove = (e) => { if (tip && tip.style.display === 'block') place(e); }; root.onpointerleave = hideTip; root.oncontextmenu = (e) => e.preventDefault(); root.ondragstart = (e) => e.preventDefault();
  root.onpointerdown = (e) => {
    const am = e.target.closest('[data-am]'); if (am) { hideTip(); H.ammo(am.dataset.am); return; }
    const t = item(e.target); if (!t) { if (e.target.id === 'doll') { let x = e.clientX; const mv = (v) => { DOLL.yaw -= (v.clientX - x) * 0.011; x = v.clientX; }, up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); }; addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up); } return; }
    e.preventDefault(); const src = t.dataset.s, i = t.dataset.i, r = REG.get(t.dataset.r), x0 = e.clientX, y0 = e.clientY; if (e.button === 2) { hideTip(); return H.out(src, i, e); } if (e.button) return; let g = null, over = null;
    const zone = (v) => { const z = document.elementFromPoint(v.clientX, v.clientY); return z && z.closest('[data-z]'); }, mark = (z) => { if (over === z) return; if (over) over.classList.remove('zo'); over = z; if (z) z.classList.add('zo'); };
    const mv = (v) => { if (!g) { if (Math.hypot(v.clientX - x0, v.clientY - y0) < 6) return; drag.on = true; hideTip(); g = el('idrag'); g.innerHTML = `<img src="${iconOf(r[0])}" alt="">`; g.className = r[0].k === 'gun' ? 'w2' : ''; g.style.display = 'flex'; t.classList.add('lift'); const [k, a] = r[0].k.split(':'), key = k === 'p' ? 'p:' + a : k; if (!(k === 'p' && !fits(H.eq().gun.w, r[0].k))) for (const s of root.querySelectorAll(`[data-slot="${key}"]`)) s.classList.add('can'); } g.style.transform = `translate(${v.clientX}px,${v.clientY}px) translate(-50%,-50%)`; mark(zone(v)); };
    const end = (v, ok) => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', cx); removeEventListener('blur', cx); const was = !!g; if (g) { g.style.display = 'none'; t.classList.remove('lift'); root.querySelectorAll('.can').forEach((s) => s.classList.remove('can')); } const z = over; mark(null); drag.on = false; if (!ok) return; if (!was) { hideTip(); H.use(src, i, v); } else if (z && z.dataset.z !== src) H.move(src, i, z.dataset.z, v); }, up = (v) => end(v, true), cx = (v) => end(v, false);
    addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', cx); addEventListener('blur', cx);
  };
}
