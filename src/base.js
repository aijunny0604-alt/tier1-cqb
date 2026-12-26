// 도시 임무 화면: 작전 중 가방(Tab), 기지(의뢰·장비·상점·대원), 복귀 보고
import { ic } from './icons.js';
import { sfx } from './audio.js';
import { ROLE_PERK, xpNeed, squadOf, squadToggle } from './data.js';
import { U, iconOf, CATN, sorted, tile, grid, wbar, dollPanel, gunPanel, bindBag, hideTip, drag } from './bag.js';
import { DOLL } from './doll.js';
import { TOWN } from './town.js';
import { rpg, info, sell, add, take, weight, cap, RAR, RCOL, TIERS, tierOf, AMMO, AMMOS, CLS, AR, PACK, BLD, QUESTS, openQ, weaponOf, fits, shop, newGun, ammoKey, cnt } from './rpg.js';
const $ = (s) => document.querySelector(s), won = (n) => '$' + Math.round(n).toLocaleString('en-US');
const gunSub = (e) => { const n = Object.values(e.m || {}).filter((v) => !['std', 'none', 'iron'].includes(v)).length; return `${RAR[e.q || 0]}${n ? ` · 부품 ${n}` : ''}`; };
function row(e, attr, right, o = {}) { const i = info(e), q = i.q || 0; return `<button class="it q${q}${o.cls ? ' ' + o.cls : ''}" ${attr} style="--q:${RCOL[q]}" title="${i.d || ''}"><span class="im${i.cat === 'gun' ? ' g' : ''}"><img src="${iconOf(e)}" alt="" draggable="false" loading="lazy"></span><span class="tx"><b>${i.n}${e.n > 1 ? `<u>×${e.n}</u>` : ''}</b><small>${o.sub || (i.cat === 'gun' ? gunSub(e) : i.cat === 'part' ? `${i.slot} · ${i.d}` : i.d)}</small></span><em>${right ?? ''}</em></button>`; }
const grp = (L, f) => { let c = ''; return sorted(L).map(([e, i]) => { const k = info(e).cat, h = k !== c ? `<div class="gh">${CATN[k]}</div>` : ''; c = k; return h + f(e, i); }).join(''); };
// ───────── 작전 중 가방 ─────────
let inv = null, key = '';
export const invUI = {
  show(F, S, act, close) {
    inv = $('#inv') || document.body.appendChild(Object.assign(document.createElement('div'), { id: 'inv' })); key = ''; inv.style.display = 'grid'; $('#hud').classList.add('bagon'); this.fit(); addEventListener('resize', this.fit);
    inv.onclick = (e) => { const b = e.target.closest('[data-all],[data-x]'); if (e.target === inv || (b && b.dataset.x)) return close(); if (b) act.all(); };
    const grab = (i, then) => { const e = F.items[i] && F.items[i].e, n = F.bag.length, w = F.pack; const eqp = then && (e.k === 'gun' || e.k.startsWith('ar:')); if (!act.take(+i, eqp) || F.pack !== w) return; const j = e.k === 'gun' ? F.bag.length - 1 : F.bag.findIndex((x) => x.k === e.k); if (j >= 0 && then && F.bag.length >= n) act.use(j); };
    bindBag(inv, { eq: () => F.eq, ammo: (t) => { const i = F.bag.findIndex((x) => x.k === ammoKey(F.eq.gun.w, t)); if (i >= 0) act.use(i); else sfx.fx('err'); },
      use: (s, i) => { if (s === 'gnd') act.take(+i); else if (s === 'bag') act.use(+i); else sfx.click(); }, out: (s, i) => { if (s === 'gnd') act.take(+i); else if (s === 'bag') act.drop(+i); else act.off(i); },
      move: (s, i, z) => { if (s === 'gnd') grab(i, z === 'eq'); else if (s === 'bag') z === 'gnd' ? act.drop(+i) : z === 'eq' && act.use(+i); else if (z !== 'eq') act.off(i, z === 'gnd'); } });
  },
  fit() { if (inv) inv.style.zoom = Math.min(1.25, innerWidth / 1600, innerHeight / 860); },
  hide() { if (inv) { inv.style.display = 'none'; inv.innerHTML = ''; } $('#hud').classList.remove('bagon'); removeEventListener('resize', this.fit); hideTip(); },
  draw(F, S, near) {
    if (!inv || drag.on) return; const p = S.player, k = JSON.stringify([near.map((i) => F.items.indexOf(i)), F.bag, F.eq, F.pack, p.hp | 0, p.armor | 0]); if (k === key) return; key = k; const sc = [...inv.querySelectorAll('.ls')].map((x) => x.scrollTop), g = F.eq.gun.w, cur = ammoKey(g, F.eq.am); hideTip();
    const mark = (e) => { const [t, a] = e.k.split(':'); return { on: e.k === cur, dim: (t === 'am' && a !== CLS[g]) || (t === 'p' && !fits(g, e.k)) }; };
    inv.innerHTML = `<section class="gnd" data-z="gnd"><div class="ph"><b>주변</b>${near.length ? '<button class="lk2" data-all="1">모두 줍기</button>' : ''}</div><div class="ls">${near.length ? `<div class="tg">${near.map((i) => tile(i.e, 'gnd', F.items.indexOf(i), { dim: mark(i.e).dim })).join('')}</div>` : '<p class="nt">가까이 떨어진 물건이 없습니다.<br>여기로 끌어 놓으면 버립니다.</p>'}</div></section>
      <section data-z="bag"><div class="ph"><b>가방</b><span>${PACK[F.pack].n}</span></div>${wbar(F.load(), F.maxW())}<div class="ls"><div class="tg">${grid(F.bag, 'bag', mark)}</div></div></section>
      ${dollPanel(F.op, F.eq, F.pack, F.bag, { hp: p.hp, maxHp: p.maxHp, ar: p.armor, maxAr: p.maxArmor })}
      <section class="wp"><div class="ph"><b>무기</b><button class="lk2" data-x="1">닫기 <kbd>Tab</kbd></button></div><div class="ls">${gunPanel(F.eq, F.bag)}</div></section>`;
    inv.querySelectorAll('.ls').forEach((x, i) => { x.scrollTop = sc[i] || 0; });
  },
};

// ───────── 기지 ─────────
const SQM = { id: 'field', rows: TOWN.rows }; let tab = 'quest', qi = -1, who = 0, sc = 'buy';
export { iconOf };
export const fieldSquad = (save) => squadOf(save, SQM);
export function baseHTML(save) {
  const R = rpg(save), lead = save.ops[0], sq = fieldSquad(save); if (qi < 0) { qi = QUESTS.findIndex((q) => openQ(save, q) && !R.done[q.id]); if (qi < 0) qi = 0; }
  const tabs = `<div class="btabs">${[['quest', '의뢰'], ['gear', '장비'], ['shop', '상점'], ['team', '대원 · 티어']].map(([k, n]) => `<button class="${tab === k ? 'on' : ''}" data-b="tab" data-v="${k}">${n}</button>`).join('')}<span class="mny">${won(R.money)}</span></div>`;
  return `<div class="base">${tabs}${{ quest, gear, shop: store, team }[tab](save, R, sq, lead)}</div>`;
}
function quest(save, R, sq) {
  const q = QUESTS[qi], b = BLD[q.b], n = R.done[q.id] || 0, ok = openQ(save, q), ak = CLS[R.eq[0].gun.w], mags = AMMOS[ak].reduce((a, t) => a + cnt(R.bag, `am:${ak}:${t}`), 0), w = weight(R.bag);
  const tip = [q.z ? '감염 구역입니다. 수류탄을 챙기고, 산탄총·할로포인트·물림 방호복이 유리합니다.' : q.heavy ? '중장갑 경비가 있습니다. 철갑탄이 유리합니다.' : '실내 교전입니다. 섬광탄과 문 폭약을 챙기세요.'];
  return `<div class="bg3"><section class="bp"><div class="ph"><b>의뢰</b><span>${QUESTS.filter((x) => R.done[x.id]).length}/${QUESTS.length}</span></div><div class="ls">${QUESTS.map((x, i) => { const o = openQ(save, x); return `<button class="qr${i === qi ? ' on' : ''}${o ? '' : ' lk'}" data-b="q" data-v="${i}"><i class="${x.z ? 'z' : ''}"></i><span><b>${x.n}</b><small>${o ? `${x.who} · ${BLD[x.b].n}` : `팀 리더 레벨 ${x.lv}에 열림`}</small></span><em>${R.done[x.id] ? `완료${R.done[x.id] > 1 ? ' ×' + R.done[x.id] : ''}` : o ? '신규' : ic('lock')}</em></button>`; }).join('')}</div></section>
    <section class="bp mid"><canvas id="qmap" data-q="${qi}"></canvas><h2>${q.n}</h2><p>${q.d}</p><div class="qn"><span>${q.z ? '감염 구역' : '무장 조직'}</span><span>${b.n}</span><span class="dg">${Array.from({ length: 5 }, (_, i) => `<i class="${i < q.th ? 'x' : ''}"></i>`).join('')}</span></div><p class="nt">의뢰 말고도 도시에서 다른 사건이 들어옵니다. 갈지 말지는 현장에서 정하면 됩니다.</p></section>
    <section class="bp"><div class="ls"><div class="sec" style="margin-top:0">보상${n ? '<em>재출동 · 더 어렵고 보상은 줄어듦</em>' : ''}</div><div class="rw"><span><b>${won(q.m * (n ? 0.55 : 1))}</b>돈</span><span><b>+${Math.round(q.xp * (n ? 0.7 : 1))}</b>전원 경험치</span></div>${n ? '' : q.gift.map((e) => row(e, 'tabindex="-1"', '첫 완료')).join('')}
      <div class="sec">투입 분대<em>${sq.length}명</em></div><div class="sqd">${save.ops.map((o, i) => `<button class="${sq.includes(i) ? 'on' : sq.length >= 4 ? 'full' : ''}" data-b="sq" data-v="${i}"><img src="${U}hd_${i}.webp" alt=""><span>${o.name}<small>티어 ${tierOf(o)} · 레벨 ${o.lvl}</small></span></button>`).join('')}</div>
      <div class="sec">출동 준비</div><div class="chk"><span class="${mags >= 4 ? 'ok' : ''}">탄창 ${mags}개</span><span class="${cnt(R.bag, 'med') ? 'ok' : ''}">구급 키트 ${cnt(R.bag, 'med')}개</span><span class="${w <= cap(R) ? 'ok' : ''}">가방 ${w.toFixed(1)}/${cap(R)}kg</span></div><p class="nt">${tip}</p><p class="nt">쓰러지면 이번에 주운 것만 잃습니다. 가져간 장비는 돌아옵니다.</p></div>${ok ? `<button class="cta deploy" data-b="go" data-v="${qi}">출동${ic('arrow')}</button>` : '<button class="cta off">아직 열리지 않은 의뢰</button>'}</section></div>`;
}
const opTabs = (save) => `<div class="ops8">${save.ops.map((o, i) => `<button class="${who === i ? 'on' : ''}" data-b="who" data-v="${i}" title="${o.name}"><img src="${U}hd_${i}.webp" alt=""><small>${o.name}</small></button>`).join('')}</div>`;
function gear(save, R) {
  const e = R.eq[who], o = save.ops[who], g = e.gun.w, mark = (x) => { const [t, a] = x.k.split(':'); return { on: !who && x.k === ammoKey(g, e.am), dim: (t === 'am' && a !== CLS[g]) || (t === 'p' && !fits(g, x.k)) }; }; DOLL.who = who;
  return `<div class="bg4" id="gearv"><section class="bp" data-z="st"><div class="ph"><b>보관함</b><span>${R.stash.length}종</span></div><div class="ls">${R.stash.length ? `<div class="tg">${grid(R.stash, 'st', mark)}</div>` : '<p class="nt">비어 있습니다. 도시에서 물건을 가져오세요.</p>'}</div></section>
    <section class="bp" data-z="bag"><div class="ph"><b>출동 가방</b><span>${PACK[R.pack].n}</span></div>${wbar(weight(R.bag), cap(R))}<div class="ls"><div class="tg">${grid(R.bag, 'bag', mark)}</div></div><div class="ft">Shift와 함께 누르면 묶음 전부</div></section>
    ${dollPanel(o, e, who ? null : R.pack, R.bag, null, opTabs(save)).replace('class="dl"', 'class="bp dl"')}
    <section class="bp wp"><div class="ph"><b>무기</b></div><div class="ls">${gunPanel(e, R.bag, who > 0)}</div></section></div>`;
}
// 장비 화면이 그려진 뒤: 끌어 놓기를 잇고, 대원 모델에 지금 장비를 입힌다
export function baseBind(save, redraw, dress) {
  const root = $('#gearv'), R = rpg(save); if (!root) { dress && dress(null); hideTip(); return; } const e = R.eq[who]; dress && dress(who, { ar: AR[e.ar].look, w: e.gun.w, m: e.gun.m });
  const go = (d, ev) => { baseClick(save, d, ev); hideTip(); redraw(); }, wear = (x) => /^(gun|ar|pk|p)$/.test(x.k.split(':')[0]);
  const stash = (i, ev) => { const x = R.bag[+i], n = R.stash.length; if (!x) return -1; baseClick(save, { b: 'bg', v: i }, ev); return x.k === 'gun' ? R.stash.length - 1 : R.stash.findIndex((y) => y.k === x.k); };
  bindBag(root, { eq: () => R.eq[who], ammo: (t) => go({ b: 'am', v: t }, {}),
    use: (s, i, ev) => { if (s === 'part') return sfx.click(); const x = (s === 'st' ? R.stash : R.bag)[+i]; if (!x) return; if (s === 'st') return go({ b: 'st', v: i }, ev); if (wear(x)) return go({ b: 'st', v: stash(i, {}) }, ev); if (x.k.startsWith('am:') && !who && x.k.split(':')[1] === CLS[e.gun.w]) return go({ b: 'am', v: x.k.split(':')[2] }, ev); go({ b: 'bg', v: i }, ev); },
    out: (s, i, ev) => go(s === 'part' ? { b: 'off', v: i } : s === 'bag' ? { b: 'bg', v: i } : { b: 'mv', v: i }, ev),
    move: (s, i, z, ev) => { const all = { shiftKey: true }; if (s === 'part') { const c = e.gun.m[i]; if (z === 'eq') return; if (z === 'bag') { baseClick(save, { b: 'off', v: i }, {}); return go({ b: 'mv', v: R.stash.findIndex((y) => y.k === `p:${i}:${c}`) }, {}); } return go({ b: 'off', v: i }, ev); }
      if (s === 'st') return z === 'bag' ? go({ b: 'mv', v: i }, all) : wear(R.stash[+i] || { k: '' }) ? go({ b: 'st', v: i }, ev) : (sfx.fx('err'), 0); if (z === 'st') return go({ b: 'bg', v: i }, all); const x = R.bag[+i]; if (x && wear(x)) go({ b: 'st', v: stash(i, {}) }, ev); else if (x && x.k.startsWith('am:') && x.k.split(':')[1] === CLS[e.gun.w] && !who) go({ b: 'am', v: x.k.split(':')[2] }, ev); } });
}
function store(save, R, sq, lead) {
  const L = shop(R, lead.lvl);
  return `<div class="bg2"><section class="bp"><div class="ph"><b>상점</b><span>특가 물건은 출동할 때마다 바뀝니다</span></div><div class="ls two">${grp(L, (x, i) => { const v = info(x).v; return row(x, `data-b="buy" data-v="${i}"`, won(v), { cls: v > R.money ? 'dim' : x.one ? 'hot' : '' }); })}</div></section>
    <section class="bp"><div class="ph"><b>팔기</b>${R.stash.some((x) => info(x).cat === 'val') ? `<button class="lk2" data-b="sellv">팔 물건 모두 팔기 ${won(R.stash.filter((x) => info(x).cat === 'val').reduce((a, x) => a + sell(x) * x.n, 0))}</button>` : ''}</div><div class="ls">${grp(R.stash, (x, i) => row(x, `data-b="sell" data-v="${i}"`, won(sell(x)))) || '<p class="nt">보관함이 비어 있습니다</p>'}</div><div class="ft">보관함에 있는 물건만 팔 수 있습니다</div></section></div>`;
}
function team(save, R) {
  const o = save.ops[who], t = tierOf(o), nx = t > 1 ? TIERS[t - 1] : null, st = (T) => [`체력 +${T.hp}`, `정확도 +${Math.round((1 - T.sp) * 100)}%`, `이동 +${Math.round((T.mv - 1) * 100)}%`, `재장전 +${Math.round((1 - T.rl) * 100)}%`];
  return `<div class="bg2 tm2"><section class="bp"><div class="ph"><b>대원</b><span>티어 원까지</span></div><div class="ls">${save.ops.map((p, i) => `<button class="tr${i === who ? ' on' : ''}" data-b="who" data-v="${i}"><img src="${U}op_${i}.webp" alt=""><span><b>${p.name}</b><small>${p.role} · 레벨 ${p.lvl}</small><i class="pg"><i style="width:${p.xp / xpNeed(p.lvl) * 100}%"></i></i></span><em class="t${tierOf(p)}">${tierOf(p)}<small>티어</small></em></button>`).join('')}</div></section>
    <section class="bp"><h2>${o.name}</h2><p>${o.role} · ${ROLE_PERK[o.role]}</p><div class="road">${[4, 3, 2, 1].map((k) => `<div class="${k === t ? 'on' : k > t ? 'ok' : ''}"><b>${k}</b><span>${TIERS[k].n}</span><small>레벨 ${TIERS[k].lv}</small></div>`).join('')}</div><div class="rl2"><i style="width:${Math.min(100, (t === 1 ? 3 : 4 - t + (o.lvl - TIERS[t].lv + o.xp / xpNeed(o.lvl)) / (nx.lv - TIERS[t].lv)) / 3 * 100)}%"></i></div>
      <div class="tcs"><div><div class="sec">지금 티어 능력</div>${st(TIERS[t]).map((x) => `<span>${x}</span>`).join('')}</div>${nx ? `<div class="nx"><div class="sec">${nx.n} 승급 시</div>${st(nx).map((x) => `<span>${x}</span>`).join('')}</div>` : ''}</div>
      <div class="sec">능력치${o.sp ? `<em>${o.sp}포인트 배분 가능</em>` : ''}</div>${[['aim', '사격', '탄 퍼짐 감소'], ['react', '반응', '반응·재장전 속도'], ['vit', '체력', '최대 체력 +10']].map(([k, n, d]) => `<div class="stat"><span>${n}<small>${d}</small></span><div class="pips">${Array.from({ length: 8 }, (_, i) => `<i class="${i < o[k] ? 'on' : ''}"></i>`).join('')}</div>${o.sp > 0 && o[k] < 8 ? `<button data-b="up" data-v="${k}" aria-label="${n} 올리기">${ic('plus')}</button>` : '<s></s>'}</div>`).join('')}<p class="nt">티어 능력은 도시 임무에서 적용됩니다. 능력치는 모든 작전에 적용됩니다.</p></section></div>`;
}
// 버튼 처리. 다시 그려야 하면 true, 출동이면 의뢰를 돌려준다
export function baseClick(save, d, ev) {
  const R = rpg(save), v = d.v, e = R.eq[who], err = () => { sfx.fx('err'); return true; }, all = ev.shiftKey; const plain = { k: '', std: 1, none: 1, iron: 1 };
  if (d.b === 'tab') { tab = v; sfx.click(); } else if (d.b === 'q') { qi = +v; sfx.click(); } else if (d.b === 'who') { who = +v; sfx.click(); } else if (d.b === 'sq') { if (!squadToggle(save, SQM, +v)) return err(); sfx.click(); }
  else if (d.b === 'go') return openQ(save, QUESTS[+v]) ? QUESTS[+v] : err(); else if (d.b === 'up') { const o = save.ops[who]; if (o.sp > 0 && o[v] < 8) { o[v]++; o.sp--; sfx.fx('level'); } } else if (d.b === 'am') { if (!cnt(R.bag, ammoKey(e.gun.w, v))) return err(); e.am = v; sfx.foley('draw', e.gun.w, 0.5); }
  else if (d.b === 'st') { const x = R.stash[+v]; if (!x) return true; const [t, a, b] = x.k.split(':');
    if (t === 'gun') { R.stash.splice(+v, 1); R.stash.push(e.gun); e.gun = x; delete x.a; const have = AMMOS[CLS[x.w]].find((q) => cnt(R.bag, ammoKey(x.w, q))); e.am = who ? 'std' : have || 'std'; sfx.foley('draw', x.w, 0.7); } else if (t === 'ar') { take(R.stash, x); add(R.stash, { k: 'ar:' + e.ar, n: 1 }); e.ar = a; sfx.kit('kneel', 0.4); }
    else if (t === 'p') { if (!fits(e.gun.w, x.k)) return err(); take(R.stash, x); const c = e.gun.m[a]; if (c && !plain[c]) add(R.stash, { k: `p:${a}:${c}`, n: 1 }); e.gun.m[a] = b; sfx.fx('perk'); } else if (t === 'pk') { take(R.stash, x); if (R.pack) add(R.stash, { k: 'pk:' + R.pack, n: 1 }); R.pack = +a; sfx.kit('pouch', 0.4); }
    else { const n = all ? x.n : 1; if (weight(R.bag) + info(x).w * n > cap(R) * 1.25) return err(); add(R.bag, { ...take(R.stash, x, n), f: 0 }); sfx.kit('pouch', 0.3); } }
  else if (d.b === 'mv') { const x = R.stash[+v]; if (!x) return err(); let n = all ? x.n : 1; const u = info(x).w; while (n > 0 && weight(R.bag) + u * n > cap(R) * 1.25) n--; if (!n) return err(); if (x.k === 'gun') { R.stash.splice(+v, 1); R.bag.push({ ...x, f: 0 }); } else add(R.bag, { ...take(R.stash, x, n), f: 0 }); sfx.kit('pouch', 0.3); }
  else if (d.b === 'off') { const c = e.gun.m[v]; if (c && !plain[c]) { add(R.stash, { k: `p:${v}:${c}`, n: 1 }); delete e.gun.m[v]; sfx.kit('pouch', 0.3); } }
  else if (d.b === 'bg') { const x = R.bag[+v]; if (x) { add(R.stash, { ...take(R.bag, x, all ? x.n : 1), f: 0 }); sfx.kit('pouch', 0.3); } }
  else if (d.b === 'buy') { const L = R.shop.l, x = L[+v], c = info(x).v; if (R.money < c) return err(); R.money -= c; const it = { ...x, m: x.m && { ...x.m } }; if (!it.m) delete it.m; delete it.one; add(R.stash, it); if (x.one) L.splice(+v, 1); sfx.fx('perk'); }
  else if (d.b === 'sell') { const x = R.stash[+v]; if (!x || !sell(x)) return err(); const o = take(R.stash, x, all ? x.n : 1); R.money += sell(o) * o.n; sfx.confirm(); }
  else if (d.b === 'sellv') { for (const x of R.stash.slice()) if (info(x).cat === 'val') { R.money += sell(x) * x.n; take(R.stash, x, x.n); } sfx.confirm(); }
  return true;
}
export function drawQMap(cv) { // 의뢰 건물을 밝힌 도시 지도
  if (!cv) return; const q = QUESTS[+cv.dataset.q], r = BLD[q.b].r, W = TOWN.W, H = TOWN.H, dpr = Math.min(2, devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight; cv.width = w * dpr; cv.height = h * dpr; const x = cv.getContext('2d'), s = Math.min(cv.width / W, cv.height / H), ox = (cv.width - W * s) / 2, oy = (cv.height - H * s) / 2;
  for (let z = 0; z < H; z++) for (let i = 0; i < W; i++) { const c = TOWN.rows[z][i], g = TOWN.g[i + z * W], inn = i >= r[0] - 1 && i <= r[2] + 1 && z >= r[1] - 1 && z <= r[3] + 1; x.fillStyle = TOWN.big[i + z * W] ? '#0f1214' : c === '#' ? (inn ? '#f0b48f' : '#7c8583') : c === 'v' ? '#3c4446' : g === 0 ? (inn ? '#7a4129' : '#30383a') : ['#30383a', '#1d2224', '#262c2e', '#22302a', '#24292b'][g] || '#24292b'; x.fillRect(ox + i * s, oy + z * s, s + 0.6, s + 0.6); }
  x.font = `600 ${Math.round(13 * dpr)}px "Pretendard Variable",sans-serif`; x.textAlign = 'center'; for (const k in BLD) { const b = BLD[k].r, cx = ox + (b[0] + b[2] + 1) / 2 * s, cy = oy + (b[1] + b[3] + 1) / 2 * s, m = k === q.b, t = BLD[k].n, tw = x.measureText(t).width; x.fillStyle = m ? '#ec6f3e' : 'rgba(10,12,14,.72)'; x.fillRect(cx - tw / 2 - 7 * dpr, cy - 11 * dpr, tw + 14 * dpr, 21 * dpr); x.fillStyle = m ? '#1a0d06' : '#d5d8d3'; x.fillText(t, cx, cy + 4.5 * dpr); }
  const ex = ox + 7.5 * s, ey = oy + 32.5 * s; x.strokeStyle = '#8cc09d'; x.lineWidth = 2.5 * dpr; x.beginPath(); x.arc(ex, ey, 6 * dpr, 0, 7); x.stroke(); x.fillStyle = '#8cc09d'; x.textAlign = 'left'; x.fillText('출발 · 복귀', ex + 12 * dpr, ey + 5 * dpr);
}
// ───────── 복귀 보고 ─────────
export function fieldReport(save, res, out, onBack) {
  const el = $('#debrief'), mm = Math.floor(res.time / 60), ss = String(Math.floor(res.time % 60)).padStart(2, '0'), v = out.got.reduce((a, e) => a + sell(e) * e.n, 0); el.style.display = 'flex'; tab = res.win && out.got.length ? 'gear' : 'quest'; qi = -1;
  const head = res.win ? (out.done ? '의뢰 완료' : '기지 복귀') : res.quit ? '작전 포기' : '팀 리더 후송', sub = res.win ? (out.done ? '물건과 함께 모두 돌아왔습니다.' : '의뢰는 남았지만 물건은 지켰습니다.') : '주운 물건은 잃었습니다. 가져간 장비는 돌아왔습니다.';
  el.innerHTML = `<div class="dbw frp"><div class="dbh"><div><h2>${head}</h2><p>${sub}</p></div><div class="dsc"><b>${mm}:${ss}</b>소요 시간</div><div class="dsc"><b>${won(out.money)}</b>받은 돈</div><div class="dsc"><b>${won(v)}</b>${res.win ? '물건 값' : '-'}</div></div><div class="dbg"><div><h3>사건</h3>${res.ev.filter((e) => e.main || e.state !== 'open').map((e) => `<div class="dr${e.state === 'done' ? '' : ' bad'}"><span>${e.main ? e.n : `${e.n} · ${e.b}`}</span><b>${e.state === 'done' ? `+${e.xp} · $${e.m}` : e.state === 'fail' ? '실패' : '미완료'}</b></div>`).join('')}
    <h3>대원</h3><div class="dops">${out.xp.map((r) => { const o = save.ops[r.idx]; return `<div class="dop"><img src="${U}op_${r.idx}.webp" alt=""><div><b>${o.name}</b><small>${r.up ? `<em>티어 ${r.tier} 승급</em>` : r.ups ? `<em>레벨 ${o.lvl} 달성</em>` : `티어 ${r.tier} · 레벨 ${o.lvl}`}</small><small>경험치 +${r.gain}</small></div><div class="rxp"><i style="width:${o.xp / xpNeed(o.lvl) * 100}%"></i></div></div>`; }).join('')}</div></div>
    <div><h3>${res.win ? '가져온 물건' : '잃은 물건'}</h3><div class="ls">${grp(res.win ? out.got : out.lost, (e) => row(e, 'tabindex="-1"', res.win ? won(sell(e) * e.n) : '')) || '<p class="nt">없음</p>'}${out.gift.length ? `<div class="gh">첫 완료 보상</div>${out.gift.map((e) => row(e, 'tabindex="-1"', '보상')).join('')}` : ''}</div></div></div><div class="dbf"><button class="cta" id="back">기지로${ic('arrow')}</button></div></div>`;
  const back = () => { removeEventListener('keydown', k); el.style.display = 'none'; onBack(); }, k = (e) => { if (e.code === 'Enter' || e.code === 'Escape') back(); }; addEventListener('keydown', k); $('#back').onclick = back;
}
