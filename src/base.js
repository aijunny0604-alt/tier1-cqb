// 도시 임무 화면: 작전 중 가방(Tab), 기지(의뢰·장비·상점·대원), 복귀 보고
import { ic } from './icons.js';
import { sfx } from './audio.js';
import { ROLE_PERK, xpNeed, squadOf, squadToggle } from './data.js';
import { slotsFor, statBars } from './gunmods.js';
import { TOWN } from './town.js';
import { rpg, info, sell, add, take, weight, cap, RAR, RCOL, TIERS, tierOf, AMMO, AMMOS, CLS, AR, PACK, BLD, QUESTS, openQ, weaponOf, fits, shop, newGun, ammoKey, cnt } from './rpg.js';
const U = 'assets/ui/', $ = (s) => document.querySelector(s), won = (n) => '$' + Math.round(n).toLocaleString('en-US');
// ───────── 물건 그림 ─────────
export const iconOf = (e) => { const [t, a, b] = e.k.split(':'); if (t === 'gun') return `${U}w_${e.w}.webp`; if (t === 'p') { const im = info(e).im; return im && !/std|^fh$|^mbusr$/.test(im) ? `${U}p_${im === 'pmag40' ? 'pmag' : im}.webp` : `${U}i_p.webp`; } return `${U}i_${e.k.replace(/:/g, '_')}.webp`; };
const CATN = { gun: '총', am: '탄창', use: '소모품', part: '부품', ar: '방호구', pk: '배낭', val: '팔 물건', quest: '의뢰 물품' }, ORD = Object.keys(CATN);
const gunSub = (e) => { const n = Object.values(e.m || {}).filter((v) => !['std', 'none', 'iron'].includes(v)).length; return `${RAR[e.q || 0]}${n ? ` · 부품 ${n}` : ''}`; };
function row(e, attr, right, o = {}) { const i = info(e), q = i.q || 0; return `<button class="it q${q}${o.cls ? ' ' + o.cls : ''}" ${attr} style="--q:${RCOL[q]}" title="${i.d || ''}"><span class="im${i.cat === 'gun' ? ' g' : ''}"><img src="${iconOf(e)}" alt="" draggable="false" loading="lazy"></span><span class="tx"><b>${i.n}${e.n > 1 ? `<u>×${e.n}</u>` : ''}</b><small>${o.sub || (i.cat === 'gun' ? gunSub(e) : i.cat === 'part' ? `${i.slot} · ${i.d}` : i.d)}</small></span><em>${right ?? ''}</em></button>`; }
const sorted = (L) => L.map((e, i) => [e, i]).sort((a, b) => ORD.indexOf(info(a[0]).cat) - ORD.indexOf(info(b[0]).cat) || (info(b[0]).q || 0) - (info(a[0]).q || 0));
const grp = (L, f) => { let c = ''; return sorted(L).map(([e, i]) => { const k = info(e).cat, h = k !== c ? `<div class="gh">${CATN[k]}</div>` : ''; c = k; return h + f(e, i); }).join(''); };
const wbar = (w, m) => `<div class="wbr${w > m ? ' ov' : ''}"><i style="width:${Math.min(100, w / m * 100)}%"></i><span>${w.toFixed(1)} / ${m}kg</span></div>`;
function gunCard(eq, act) { // 장착 총: 부품 자리와 능력치
  const g = eq.gun, w = weaponOf(g, eq.am), SL = CLS[g.w] === 'ak' || g.w === 'uzi' ? [] : slotsFor(g.w).filter((s) => !/color/.test(s.k)), q = g.q || 0;
  return `<div class="gcard" style="--q:${RCOL[q]}"><div class="gt"><b>${info(g).n}</b><small>${RAR[q]} · ${AMMO[eq.am].n}</small></div><img src="${U}w_${g.w}.webp" alt=""><div class="gsl">${SL.map((s) => { const id = (g.m || {})[s.k] || (s.k === 'laser' ? 'none' : s.opts[0].id), x = s.opts.find((o) => o.id === id) || s.opts[0], e = !['std', 'none', 'iron'].includes(id); return `<button class="${e ? 'f' : ''}" ${e && act ? `data-b="off" data-v="${s.k}"` : 'tabindex="-1"'} title="${e && act ? '누르면 떼어 냅니다' : ''}">${ic(s.k)}<span>${s.name}<b>${x.name}</b></span></button>`; }).join('') || '<p class="nt">노획한 총은 부품을 달 수 없습니다</p>'}</div>
    <div class="gsv">${statBars(w).map(([n, v]) => `<span>${n}<i><i style="width:${v * 100}%"></i></i></span>`).join('')}</div><div class="gnv"><span><b>${w.dmg}${w.pellets ? '×' + w.pellets : ''}</b>위력</span><span><b>${w.mag}</b>장탄</span><span><b>${Math.round(w.range)}m</b>사거리</span><span><b>${Math.round(w.noise)}m</b>소음</span></div></div>`;
}
const arCard = (ar, pack) => `<div class="sl2"><div class="it q${AR[ar].q}" style="--q:${RCOL[AR[ar].q]}"><span class="im"><img src="${U}i_ar_${ar}.webp" alt=""></span><span class="tx"><b>${AR[ar].name}</b><small>${AR[ar].desc}</small></span></div>${pack == null ? '' : `<div class="it q${PACK[pack].q || 0}" style="--q:${RCOL[PACK[pack].q || 0]}"><span class="im">${pack ? `<img src="${U}i_pk_${pack}.webp" alt="">` : ''}</span><span class="tx"><b>${PACK[pack].n}</b><small>${PACK[pack].cap}kg까지</small></span></div>`}</div>`;

// ───────── 작전 중 가방 ─────────
let inv = null, key = '';
export const invUI = {
  show(F, S, act, close) {
    inv = $('#inv') || document.body.appendChild(Object.assign(document.createElement('div'), { id: 'inv' })); key = ''; inv.style.display = 'grid';
    inv.onmousedown = (e) => { const b = e.target.closest('[data-n],[data-i],[data-all],[data-x]'); if (e.target === inv || (b && b.dataset.x)) return close(); if (!b) return; const d = b.dataset; e.preventDefault(); if (d.all) act.all(); else if (d.n !== undefined) act.take(+d.n); else if (e.button === 2) act.drop(+d.i); else act.use(+d.i); }; inv.oncontextmenu = (e) => e.preventDefault();
  },
  hide() { if (inv) inv.style.display = 'none'; },
  draw(F, S, near) {
    if (!inv) return; const p = S.player, k = JSON.stringify([near.map((i) => F.items.indexOf(i)), F.bag, F.eq, F.pack, p.hp | 0, p.armor | 0, p.pillT > S.time, !!p.heal]); if (k === key) return; key = k; const sc = [...inv.querySelectorAll('.ls')].map((x) => x.scrollTop), g = F.eq.gun.w;
    const verb = (e) => { const [t, a] = e.k.split(':'); return t === 'am' ? (a === CLS[g] ? (e.k === ammoKey(g, F.eq.am) ? '사용 중' : '장전') : '') : t === 'gun' || t === 'ar' || t === 'pk' ? '장착' : t === 'p' ? (fits(g, e.k) ? '달기' : '') : ['med', 'pill', 'plate'].includes(t) ? '사용' : ''; };
    inv.innerHTML = `<section><div class="ph"><b>주변</b>${near.length ? '<button class="lk2" data-all="1">모두 줍기</button>' : ''}</div><div class="ls">${near.map((i) => row(i.e, `data-n="${F.items.indexOf(i)}"`, '줍기')).join('') || '<p class="nt">가까이 떨어진 물건이 없습니다</p>'}</div></section>
      <section><div class="ph"><b>가방</b></div>${wbar(F.load(), F.maxW())}<div class="ls">${grp(F.bag, (e, i) => row(e, `data-i="${i}"`, verb(e), { cls: (verb(e) === '사용 중' ? 'on' : '') + (e.f ? ' nw' : '') }))}</div><div class="ft">왼쪽 클릭 사용·장착 · 오른쪽 클릭 버리기</div></section>
      <section><div class="ph"><b>장착</b><button class="lk2" data-x="1">닫기 <kbd>Tab</kbd></button></div><div class="ls">${gunCard(F.eq)}${arCard(F.eq.ar, F.pack)}<div class="vit"><span>체력</span><i><i style="width:${Math.max(0, p.hp / p.maxHp * 100)}%"></i></i><b>${Math.max(0, p.hp | 0)}/${p.maxHp | 0}</b><span>방호</span><i class="a"><i style="width:${p.maxArmor ? p.armor / p.maxArmor * 100 : 0}%"></i></i><b>${p.armor | 0}/${p.maxArmor | 0}</b></div></div></section>`;
    inv.querySelectorAll('.ls').forEach((x, i) => { x.scrollTop = sc[i] || 0; });
  },
};

// ───────── 기지 ─────────
const SQM = { id: 'field', rows: TOWN.rows }; let tab = 'quest', qi = -1, who = 0, sc = 'buy';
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
  const e = R.eq[who], o = save.ops[who], T = R.stash.filter((x) => x); const useS = (x) => { const [t, a] = x.k.split(':'); return t === 'gun' || t === 'ar' ? '장착' : t === 'p' ? (fits(e.gun.w, x.k) ? '달기' : '안 맞음') : t === 'pk' ? '착용' : '가방에 넣기'; };
  return `<div class="bg3 gr"><section class="bp"><div class="ph"><b>보관함</b><span>${T.length}종</span></div><div class="ls">${grp(R.stash, (x, i) => row(x, `data-b="st" data-v="${i}"`, useS(x), { cls: useS(x) === '안 맞음' ? 'dim' : '' })) || '<p class="nt">비어 있습니다. 도시에서 물건을 가져오세요.</p>'}</div></section>
    <section class="bp"><div class="ph"><b>출동 가방</b><span>${PACK[R.pack].n}</span></div>${wbar(weight(R.bag), cap(R))}<div class="ls">${grp(R.bag, (x, i) => row(x, `data-b="bg" data-v="${i}"`, '빼기'))}</div><div class="ft">한 번 누르면 한 개 · Shift와 함께 누르면 전부</div></section>
    <section class="bp"><div class="ph"><b>${o.name}</b><span>${o.role} · 티어 ${tierOf(o)}</span></div>${opTabs(save)}<div class="ls">${gunCard(e, true)}${arCard(e.ar, who ? null : R.pack)}${who ? '<p class="nt">분대원은 보통탄을 스스로 챙깁니다.</p>' : `<div class="sec">첫 장전 탄</div><div class="rls">${AMMOS[CLS[e.gun.w]].map((t) => { const n = cnt(R.bag, ammoKey(e.gun.w, t)); return `<button class="${e.am === t ? 'on' : ''}${n ? '' : ' off'}" data-b="am" data-v="${t}" title="${AMMO[t].d}">${AMMO[t].n} ${n}</button>`; }).join('')}</div>`}</div></section></div>`;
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
