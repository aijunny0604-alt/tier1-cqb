// 도시 임무 화면: 가방(Tab)과 은신처에서 여는 화면(의뢰·장비·상점·대원)
import { ic } from './icons.js';
import { sfx } from './audio.js';
import { ROLE_PERK, xpNeed, squadOf, squadToggle, TECH } from './data.js';
import { U, iconOf, sorted, tile, grid, questBox, chips, FL, dollPanel, gunPanel, bindBag, hideTip, drag, gearCmp, gunCmp } from './bag.js';
import { DOLL, pic } from './doll.js';
import { quick } from './quick.js';
import { sym } from './kinds.js';
import { offer, hiPay, hiTh, better, bestOf } from './farm.js';
import { forgeFx } from './forge_fx.js';
import { lookOf, lookRows } from './looks.js';
import { TOWN } from './town.js';
import { NOTES, CHAP, WHO, KEEP, TALK, RECAP, NEXT, chapOf, nextMain } from './story.js';
import { shopUI } from './shop_ui.js';
import './shop.css';
import { skillRows, freePicks, pickSkill } from './skills.js';
import { REQS, reqOf, siteOf } from './folk.js';
import { BASES } from './hq.js';
import { askRows, askPane, askMap, askLine } from './cargo_ui.js';
import { jobRows, jobPane, jobMap, roadPick } from './convoy_ui.js';
import { jobOf } from './convoy_data.js';
import { priceOf, stockUp, askOf, lvOf } from './cargo_asks.js';
import { UI, fitBox } from './scale.js';
import { drawOp, drawSpot, loadMap, gridRef, placeAt } from './opmap.js';
import { makeGuide } from './guide.js';
import './hq.css';
import { growAll, isAuto, lockWhy, rpg, info, add, take, RAR, RCOL, kin, TIERS, tierOf, AMMO, AMMOS, CLS, PARTN, GSLOT, SETS, isGear, partKey, setPart, partText, upCost, upKey, MAXU, BLD, often, QUESTS, openQ, mainState, weaponOf, fits, shop, newGun, ammoKey, cnt } from './rpg.js';
const $ = (s) => document.querySelector(s), won = (n) => '$' + Math.round(n).toLocaleString('en-US');
const gunSub = (e) => { const n = Object.values(e.m || {}).filter((v) => !['std', 'none', 'iron'].includes(v)).length; return `${RAR[e.q || 0]}${n ? ` · 부품 ${n}` : ''}`; };
function row(e, attr, right, o = {}) { const i = info(e), q = i.q || 0; return `<button class="it q${q}${o.cls ? ' ' + o.cls : ''}" ${attr} style="--q:${kin(e).c}" title="${i.d || ''}"><span class="im${i.cat === 'gun' ? ' g' : ''}"><img src="${iconOf(e)}" alt="" draggable="false" loading="lazy"></span><span class="tx"><b>${sym(kin(e).k)}${i.n}${e.n > 1 ? `<u>×${e.n}</u>` : ''}</b><small>${o.sub || (i.cat === 'gun' ? gunSub(e) : i.cat === 'part' ? `${i.slot} · ${i.d}` : i.d)}</small></span><em>${right ?? ''}</em></button>`; }
// ───────── 작전 중 가방 ─────────
let inv = null, key = '', got = '';
export const invUI = {
  show(F, S, act, close) {
    inv = $('#inv') || document.body.appendChild(Object.assign(document.createElement('div'), { id: 'inv' })); key = ''; inv.style.display = 'grid'; $('#hud').classList.add('bagon'); this.fit(); addEventListener('resize', this.fit);
    inv.onclick = (e) => { const b = e.target.closest('[data-all],[data-x]'); if (e.target === inv || e.target.classList.contains('base') || (b && b.dataset.x)) return close(); if (b) act.all(); };
    const grab = (i, then) => { const e = F.items[i] && F.items[i].e, n = F.bag.length; const eqp = then && (e.k === 'gun' || isGear(e.k)); if (!act.take(+i, eqp)) return; const j = e.k === 'gun' ? F.bag.length - 1 : F.bag.findIndex((x) => x.k === e.k); if (j >= 0 && then && F.bag.length >= n) act.use(j); };
    bindBag(inv, S.qk.wire({ redraw: () => { F.dirty = 1; }, eq: () => F.eq, ammo: (t) => { const i = F.bag.findIndex((x) => x.k === ammoKey(F.eq.gun.w, t)); if (i >= 0) act.use(i); else sfx.fx('err'); },
      use: (s, i) => { if (s === 'gnd') act.take(+i); else if (s === 'bag') act.use(+i); else sfx.click(); }, out: (s, i) => { if (s === 'gnd') act.take(+i); else if (s === 'bag') act.drop(+i); else act.off(i); },
      move: (s, i, z) => { if (s === 'gnd') grab(i, z === 'eq'); else if (s === 'bag') z === 'gnd' ? act.drop(+i) : z === 'eq' && act.use(+i); else if (z !== 'eq') act.off(i, z === 'gnd'); } }, (s, i) => { const e = s === 'gnd' ? F.items[i] && F.items[i].e : s === 'bag' ? F.bag[+i] : null, k = e && e.k; if (s === 'gnd' && k) act.take(+i); return k || (sfx.fx('err'), ''); }));
  },
  fit() { fitBox(inv); },
  hide() { if (inv) { inv.style.display = 'none'; inv.innerHTML = ''; } $('#hud').classList.remove('bagon'); removeEventListener('resize', this.fit); hideTip(); },
  draw(F, S, near) {
    if (!inv || drag.on) return; const p = S.player, held = F.ev.filter((s) => s.crate && s.got && s.state === 'open').map((s) => ({ k: 'crate', n: s.got, nm: s.cn || '의약품 상자' })), k = JSON.stringify([held, FL.n, S.qk.v, near.map((i) => F.items.indexOf(i)), F.bag, F.eq, p.hp | 0, p.armor | 0]); if (k === key) return; key = k; const sc = [...inv.querySelectorAll('.ls')].map((x) => x.scrollTop), g = F.eq.gun.w, cur = ammoKey(g, F.eq.am); hideTip();
    const mark = (e) => { const [t, a] = e.k.split(':'); return { on: e.k === cur, dim: (t === 'am' && a !== CLS[g]) || (t === 'p' && !fits(g, e.k)) }; };
    inv.innerHTML = `<div class="base"><div class="btabs"><h1>가방</h1><span class="mny">${won(S.save.rpg.money)}</span><button class="lk2" data-x="1">닫기 <kbd>Esc</kbd></button></div><div class="bg4 inb${near.length ? '' : ' em'}">
      <section class="bp gnd" data-z="gnd"><div class="ph"><b>주변</b>${near.length ? '<button class="lk2" data-all="1">모두 줍기</button>' : ''}</div><div class="ls">${near.length ? `<div class="tg">${near.map((i) => tile(i.e, 'gnd', F.items.indexOf(i), { dim: mark(i.e).dim })).join('')}</div>` : '<p class="nt">여기에 놓으면 버리기</p>'}</div></section>
      <section class="bp" data-z="bag"><div class="ph"><b>가진 물건</b><span>${F.bag.length}종</span></div>${chips(F.bag, 'bag')}<div class="ls">${questBox(held.map((e) => tile(e, '', 0, { eq: 1, tip: '의뢰가 끝나면 저절로 넘긴다' })))}${grid(F.bag, 'bag', mark)}</div>${S.qk.bar(F.bag)}</section>
      ${dollPanel(F.op, F.eq, { hp: p.hp, maxHp: p.maxHp, ar: p.armor, maxAr: p.maxArmor })}
      <section class="bp wp"><div class="ph"><b>무기</b></div><div class="ls">${gunPanel(F.eq, F.bag)}</div></section></div></div>`;
    inv.querySelectorAll('.ls').forEach((x, i) => { x.scrollTop = sc[i] || 0; });
  },
};

// ───────── 기지 ─────────
const SQM = { id: 'field', rows: TOWN.rows }; let at = 0, tab = 'quest', qi = -1, who = 0, fs = 'e:gun', qf = '', qr = null, tm = 'sk', swp = false, live = () => [], todo = () => null, sup = null; const sq0 = (save) => fieldSquad(save);
export { iconOf };
export const fieldSquad = (save) => squadOf(save, SQM);
function baseHTML(save) {
  const R = rpg(save), lead = save.ops[0], sq = fieldSquad(save); if (qi < 0) { qi = R0(save); }
  const tabs = `<div class="btabs"><h1>${{ quest: '의뢰 게시판', gear: '장비 보관함', forge: '정비대', team: '대원 관리' }[tab]}</h1>${tab === 'gear' || tab === 'forge' ? `<div class="gtb"><button class="${tab === 'gear' ? 'on' : ''}" data-b="tab" data-v="gear">장비</button><button class="${tab === 'forge' ? 'on' : ''}" data-b="tab" data-v="forge">강화</button></div>` : ''}<span class="mny">${won(R.money)}</span><button class="lk2" data-b="close">닫기 <kbd>Esc</kbd></button></div>`;
  return `<div class="base">${tabs}${{ quest, gear, forge, team }[tab](save, R, sq, lead)}</div>`;
}
// 의뢰 하나를 목표·적·준비물로 풀어 쓴다. 의뢰와 시민 부탁이 함께 쓴다
function brief(q, R, ev) {
  const z = !!q.z, got = ev ? ev.got || 0 : 0, G = [], E = [], P = [], cls = CLS[R.eq[0].gun.w], has = (k) => cnt(R.bag, k), am = (t) => cnt(R.bag, `am:${cls}:${t}`), left = ev && ev.in && !ev.wait ? ev.u.filter((u) => u.alive && !u.cuffed && u.state !== 'surrender').length : -1;
  if (q.crate) G.push([`${q.cn || '의약품 상자'} 회수`, `${got}/${q.crate}`, got >= q.crate]); if (q.h) { const f = ev ? ev.c.filter((c) => c.cuffed).length : 0; G.push([z ? '갇힌 사람 구출' : '인질 구출', `${f}/${q.h}`, f >= q.h]); } if (q.boss) G.push(['류건 저지', '생포 또는 사살', false]);
  G.push([z ? '감염자 제거' : '무장 인원 제압', left >= 0 ? `${left} 남음` : '전원', left === 0]); if (q.h) G.push(['구출할 사람이 다치면 실패', '', null]);
  const hi = !ev && !q.ask && R.done[q.id]; E.push([z ? '감염자' : '무장 인원', `약 ${hi ? Math.round(q.e * 1.25) : q.e}`]); if (hi && !z) E.push(['방패 · 투척', '섞여 있음']); if (q.heavy || (hi && !z)) E.push(['중장갑 경비', hi ? `${(q.heavy || 0) + 1}명 안팎` : q.heavy]); if (q.big) E.push(['덩치 큰 개체', q.big]); if (q.boss) E.push(['우두머리', 1]);
  if (z) { P.push(['fr', '수류탄', has('fr'), 2]); if (cls === 'shot') P.push(['am:shot:inc', '소이탄', am('inc'), 2]); else if (AMMOS[cls].includes('hp')) P.push([`am:${cls}:hp`, '할로포인트', am('hp'), 2]); } else { P.push(['fl', '섬광탄', has('fl'), 2]); if (BLD[q.b] && !BLD[q.b].out) P.push(['ch', '문 폭약', has('ch'), 1]); if (q.heavy && AMMOS[cls].includes('ap')) P.push([`am:${cls}:ap`, '철갑탄', am('ap'), 2]); }
  P.push(['med', '구급 키트', has('med'), 2]); P.push([ammoKey(R.eq[0].gun.w, R.eq[0].am), '탄창', AMMOS[cls].reduce((a, k) => a + am(k), 0), 5]); return { G, E, P };
}
const stars = (n) => `<span class="dg">${Array.from({ length: 5 }, (_, i) => `<i class="${i < n ? 'x' : ''}"></i>`).join('')}</span>`;
const gifts = (L) => `<div class="tg gf">${L.map((e) => tile(e, 'gift', 0)).join('')}</div>`;
// 메인 자리: 장, 지금까지의 줄거리, 다음 임무 하나
function mainSlot(save, R, line) {
  const m = mainState(save), c = CHAP[m.ch], t = todo(), cv = sup && sup.cv.main(); if (!c) return `<div class="mq end"><div class="mqh"><b>메인</b><span>이야기 끝 · 도시는 계속된다</span></div><p>${R.fin === 'cuff' || R.end === 'cuff' ? '배는 멈췄고 류건은 이름을 말하기 시작했다.' : '배는 부두를 떠나지 못했다.'}</p>${cv ? `<button class="mqs" data-b="xq" data-v="${cv.id}"><small>${NEXT.n}</small><b>${cv.n}</b><u>${R.cv ? '진행 중' : '살펴보기'}</u></button>` : `<p class="nx"><b>${NEXT.n}</b>${NEXT.d}</p>`}</div>`;
  return `<div class="mq"><div class="mqh"><b>메인</b><span>${m.ch + 1}장 · ${c.n}</span><em>${c.q.filter((id) => R.done[id]).length}/${c.q.length}</em></div><p>${m.s ? m.s.w : RECAP[m.q.id]}</p>${R.cur && R.cur !== m.q.id ? (m.k === 'step' ? `<div class="mqs"><small>다음 메인</small><b>${m.s.t}</b></div>` : '') : m.k === 'step' || m.k === 'lv' ? `<button class="mqs" data-b="mlgo"><small>지금 할 일</small><b>${t ? t.t.replace(/^.*지금 할 일: /, '') : m.s ? m.s.t : ''}</b><u>길 안내</u></button>` : ''}${line(m.q)}</div>`;
}
function quest(save, R, sq) {
  const SV = sup && qr && jobOf(qr), VR = sup && jobRows(sup.cv, qr), SP = !SV && sup && qr && askOf(qr), SR = sup && askRows(sup, qr), rq = qr && reqOf(qr), q0 = QUESTS[qi], q = rq ? { ...rq, b: (live().find((s) => s.req === rq) || { b: rq.b[0] }).b } : q0, n = rq ? 0 : R.done[q.id] || 0, ok = rq || openQ(save, q), on = rq ? R.req.includes(q.id) : R.cur === q.id, ev = live().find((s) => (rq ? s.req === rq : s.main && s.q.id === q.id)), B = brief(q, R, on ? ev : null), pay = n ? hiPay(q, save.ops[0].lvl) : q, T = rq ? [`${rq.who} · ${rq.r}`, rq.ask.join('<br>')] : (TALK[q.id] || { a: [] }).a[0], fin = rq && R.folk[q.id], met = REQS.filter((r) => R.req.includes(r.id) || R.folk[r.id]);
  const line = (x) => { const i = QUESTS.indexOf(x), o = openQ(save, x), c = R.cur === x.id; return `<button class="qr${!rq && !SP && !SV && i === qi ? ' on' : ''}${o ? '' : ' lk'}${c ? ' cur' : R.done[x.id] ? ' hq' : ''}" data-b="q" data-v="${i}"><span><b>${x.n}</b><small>${o ? `${x.who} · ${BLD[x.b].n}` : lockWhy(save, x)}</small></span><em>${c ? '진행 중' : R.done[x.id] ? '고위험' : o ? '' : ic('lock')}</em></button>`; };
  const rl = (r) => `<button class="qr${rq === r ? ' on' : ''}${R.folk[r.id] ? '' : ' cur'}" data-b="rq" data-v="${r.id}"><span><b>${r.n}</b><small>${r.who} · ${r.r.replace('구출한 시민 · ', '')}</small></span><em>${R.folk[r.id] ? '완료' : '진행 중'}</em></button>`;
  const near = REQS.filter((r) => r.at && !met.includes(r) && r.lv <= save.ops[0].lvl), st = !qf || qf === 'st', ci = !qf || qf === 'ci', ch = CHAP.findIndex((c) => c.q.includes(q.id)), m0 = mainState(save);
  return `<div class="bg3 q3"><section class="bp"><div class="fls q">${[['', '전체'], ['mn', '메인'], ['st', '옆 의뢰'], ['ci', '부탁']].map(([k, t]) => `<button class="${qf === k ? 'on' : ''}" data-b="qf" data-v="${k}">${t}</button>`).join('')}</div><div class="ls">
      ${!qf || qf === 'mn' ? mainSlot(save, R, line) : ''}
      ${!qf && ((R.cur && R.cur !== nextMain(R)) || R.req.length || (SR && SR.on) || (VR && VR.on)) ? `<div class="gh gq"><span>진행 중</span></div>${R.cur && R.cur !== nextMain(R) ? line(QUESTS.find((x) => x.id === R.cur)) : ''}${R.req.map((id) => rl(reqOf(id))).join('')}${VR ? VR.on : ''}${SR ? SR.on : ''}` : ''}
      ${VR && ci && (qf === 'ci' ? VR.on + VR.nw + VR.rest : VR.nw) ? `<div class="gh gq"><span>운송</span></div>${qf === 'ci' ? VR.on + VR.nw + VR.rest : VR.nw}` : ''}
      ${st ? `<div class="gh gq"><span>옆 의뢰</span></div>` + ['q6', 'q7', 'q14', 'q15'].filter((id) => qf || id !== R.cur).map((id) => line(QUESTS.find((x) => x.id === id))).join('') : ''}
      ${ci && SR && (qf === 'ci' ? SR.on + SR.nw + SR.done : SR.nw) ? `<div class="gh gq"><span>물자 부탁</span>${qf === 'ci' ? `<em>${SR.n}/8</em>` : ''}</div>${qf === 'ci' ? SR.on + SR.nw + SR.done : SR.nw}` : ''}
      ${ci ? `<div class="gh gq"><span>시민 부탁</span><em>${Object.keys(R.folk).length}/${REQS.length}</em></div>${met.map(rl).join('')}${near.map((r) => `<div class="qr hint"><span><b>${r.who}</b><small>${r.where}에서 도움을 찾는다</small></span></div>`).join('')}<p class="nt">거리에서 만난 사람이나 구출한 시민에게 말을 걸면 부탁을 받습니다.</p>` : ''}
      ${!qf || qf === 'mn' ? CHAP.map((c, i) => { const D = c.q.filter((id) => R.done[id]); return D.length ? `<div class="gh gq"><span>지난 메인 · ${i + 1}장 ${c.n}</span><em>${D.length}/${c.q.length}</em></div>${D.filter((id) => qf || id !== R.cur).map((id) => line(QUESTS.find((x) => x.id === id))).join('')}` : ''; }).join('') : ''}</div></section>
    ${SV ? jobPane(sup, SV.id, { stars, gifts, ic }) : SP ? askPane(sup, SP.id, { stars, gifts, ic }) : `<section class="bp mid"><div class="qh"><small>${rq ? '시민 부탁' : ch >= 0 ? `${ch + 1}장 · ${CHAP[ch].n}` : '옆 의뢰'}</small><h2>${q.n}</h2><div class="qn"><span class="${q.z ? 'z' : 'a'}">${q.z ? '감염 구역' : '무장 조직'}</span><span>${BLD[q.b].n}</span><span>위험도</span>${stars(n ? hiTh(q.th) : q.th)}</div></div>
      ${ok ? `${rq ? '' : `<p class="qd">${q.d}</p>`}${T ? `<blockquote>${T[1]}<cite>${T[0]}</cite></blockquote>` : ''}` : `<p class="qd">${lockWhy(save, q)}</p>`}
      <div class="q3c"><div><div class="sec">목표</div>${B.G.map(([t, v, d]) => `<div class="gl${d ? ' ok' : d === null ? ' wn' : ''}"><u></u><span>${t}</span><b>${v}</b></div>`).join('')}</div><div><div class="sec">예상 적</div>${B.E.map(([t, v]) => `<div class="gl e"><span>${t}</span><b>${v}</b></div>`).join('')}</div></div>
      <canvas id="qmap" data-k="${q.b}"></canvas></section>
    <section class="bp"><div class="ls"><div class="sec" style="margin-top:0">보상${n ? '<em class="hi">고위험 · 적이 늘고 매번 바뀜</em>' : ''}</div><div class="rw"><span><b>${won(pay.m)}</b>돈</span><span><b>+${pay.xp}</b>경험치</span></div>${n ? `<div class="hio"><small>끝내면 확정</small>${gifts([offer(R)])}<b style="color:${RCOL[info(offer(R)).q || 0]}">${info(offer(R)).n}<em>${RAR[info(offer(R)).q || 0]}</em></b></div>` : gifts(q.gift)}
      <div class="sec">챙길 물건<em>가방 기준</em></div><div class="pk">${B.P.map(([k, t, v, w]) => `<div class="${v >= w ? 'ok' : 'no'}"><img src="${iconOf({ k, n: 1 })}" alt=""><span>${t}${v >= w ? '' : '<u>부족</u>'}</span><b>보유 ${v}</b><small>/ 권장 ${w}</small></div>`).join('')}</div>
      <div class="sec">투입 분대 ${sq.length}명<button class="lk2" data-b="swap">${swp ? '접기' : '대원 교체'}</button></div>${swp ? '<p class="nt">눌러서 넣고 뺍니다. 네 명까지.</p>' : ''}<div class="sqd">${save.ops.map((o, i) => (!swp && !sq.includes(i) ? '' : `<button class="${sq.includes(i) ? 'on' : sq.length >= 4 ? 'full' : ''}" data-b="${swp ? 'sq' : 'swap'}" data-v="${i}"><img data-pt="hd${i}" src="${pic('hd', i)}" alt=""><span>${o.name}<small>${o.role} · ${o.lvl}</small></span></button>`)).join('')}</div></div>${fin ? '<button class="cta off">끝낸 부탁</button>' : rq ? `<button class="cta off2" data-b="rdrop" data-v="${q.id}">부탁 그만두기</button>` : on ? '<button class="cta off2" data-b="quit">진행 중 · 의뢰 포기</button>' : ok ? `<button class="cta deploy" data-b="go" data-v="${qi}">${n ? '고위험 의뢰 받기' : '의뢰 받기'}${ic('arrow')}</button>` : m0.q === q && m0.k !== 'on' && !R.cur ? '<button class="cta deploy" data-b="mlgo">지금 할 일로 길 안내' + ic('arrow') + '</button>' : '<button class="cta off">아직 열리지 않은 의뢰</button>'}</section></div>`}`;
}
const opTabs = (save) => `<div class="ops8">${save.ops.map((o, i) => `<button class="${who === i ? 'on' : ''}" data-b="who" data-v="${i}" title="${o.name}"><img data-pt="hd${i}" src="${pic('hd', i)}" alt=""><small>${o.name}</small></button>`).join('')}</div>`;
// 보관함 → 가방. 첨단 장비는 들 수 있는 대수까지만 옮기고 까닭을 한 줄로 알린다
// 고장 난 로봇 수리: 돈과 부품 하나
const broke = (R) => ['dog', 'ugv'].filter((k) => cnt(R.stash, k + 'x') + cnt(R.bag, k + 'x') > 0), fixRows = (R) => { const L = broke(R); return L.length ? `<div class="ls" style="flex:none">${L.map((k) => { const [m, p] = TECH[k].fix, h = cnt(R.stash, p) + cnt(R.bag, p); return row({ k: k + 'x', n: cnt(R.stash, k + 'x') + cnt(R.bag, k + 'x') }, `data-b="mend" data-v="${k}"`, `수리 ${won(m)}`, { cls: R.money < m || !h ? 'dim' : 'hot', sub: `${info({ k: p }).n} 1개 필요 (${h}개 있음)` }); }).join('')}</div>` : ''; };
function mend(R, k) { const [m, p] = TECH[k].fix, x = { k: k + 'x' }, A = [R.stash, R.bag].find((q) => cnt(q, x.k)), C = [R.stash, R.bag].find((q) => cnt(q, p)); if (!A || !C || R.money < m) return false; R.money -= m; take(A, x, 1); take(C, { k: p }, 1); add(R.stash, { k, n: 1 }); got = `<b>${TECH[k].n}</b> — 수리해서 보관함에 넣음`; return true; }
function toBag(R, x, all) { const T = TECH[x.k], m = T ? T.cap - cnt(R.bag, x.k) : 1e9, n = Math.min(m, all ? x.n : 1); if (T && (m < 1 || n < (all ? x.n : 1))) got = `${T.n}: 가방에는 최대 ${T.cap}대까지 넣는다`; if (n < 1) return false; add(R.bag, { ...take(R.stash, x, n), f: 0 }); hand(x, 'move'); return true; }
function gear(save, R) {
  sawGear = true;
  const e = R.eq[who], o = save.ops[who], g = e.gun.w, mark = (x) => { const [t, a] = x.k.split(':'); return { on: !who && x.k === ammoKey(g, e.am), dim: (t === 'am' && a !== CLS[g]) || (t === 'p' && !fits(g, x.k)), up: better(e, x) }; }; DOLL.who = who;
  return `<div class="bg4" id="gearv"><section class="bp" data-z="st"><div class="ph"><b>보관함</b><span>${R.stash.length}종</span></div>${chips(R.stash, 'st')}<div class="ls">${R.stash.length ? grid(R.stash, 'st', mark) : '<p class="nt">비어 있습니다. 도시에서 물건을 가져오세요.</p>'}</div></section>
    <section class="bp" data-z="bag"><div class="ph"><b>가방</b><span>${R.bag.length}종</span></div>${chips(R.bag, 'bag')}<div class="ls">${grid(R.bag, 'bag', mark)}</div>${quick.cur.bar(R.bag)}<div class="ft">${got || 'Shift와 함께 누르면 묶음 전부'}</div></section>
    ${dollPanel(o, e, null, opTabs(save), bestOf(e, R.stash) ? '<button class="cta off2 bst" data-b="best">더 좋은 장비 입기</button>' : '')}
    <section class="bp wp"><div class="ph"><b>무기</b></div><div class="ls">${gunPanel(e, R.bag, who > 0)}</div></section></div>`;
}
// ───────── 강화 ─────────
// 고른 물건: e:부위 / e:gun 몸에 걸친 것, p:자리 총에 단 부품, s:번호 보관함
const upItem = (R, s) => { const E = R.eq[who], [t, a] = [s[0], s.slice(2)]; if (t === 's') return R.stash[+a]; if (t === 'p') return E.gun.m[a] && !['std', 'none', 'iron'].includes(E.gun.m[a]) ? { k: partKey(E.gun, a), n: 1 } : null; return a === 'gun' ? E.gun : E[a] ? { k: `${a}:${E[a]}`, n: 1 } : null; };
const matN = (R, k) => cnt(R.stash, k) + cnt(R.bag, k);
function forge(save, R) {
  const E = R.eq[who], on = ['e:gun', ...Object.keys(E.gun.m).map((s) => 'p:' + s), ...GSLOT.map((s) => 'e:' + s)].filter((s) => upItem(R, s) && upCost({ ...upItem(R, s), u: 0, k: base0(upItem(R, s)) })); let e = upItem(R, fs); if (!e || !['gun', 'ar', 'part'].includes(info(e).cat)) { fs = 'e:gun'; e = E.gun; }
  const it = (s, x) => { const i = info(x); return `<button class="it q${i.q || 0}${s === fs ? ' on' : ''}" data-b="fs" data-v="${s}" style="--q:${RCOL[i.q || 0]}"><span class="im${i.cat === 'gun' ? ' g' : ''}"><img src="${iconOf(x)}" alt="" draggable="false"></span><span class="tx"><b>${i.n}${x.n > 1 ? `<u>×${x.n}</u>` : ''}</b><small>${i.cat === 'gun' ? gunSub(x) : i.slot}</small></span><em class="ulv">${i.u ? '+' + i.u : ''}</em></button>`; };
  const rest = sorted(R.stash).filter(([x]) => ['gun', 'ar', 'part'].includes(info(x).cat)), i = info(e), u = i.u || 0, c = upCost(e), [t, a, b] = e.k.split(':'), nx = u + 1; let st = '';
  if (c) { if (t === 'gun') st = gunCmp({ ...e, u: nx }, e, 1); else if (t === 'p') st = `<p class="nt">${partText(a, u) && u ? `${partText(a, u)} → ` : ''}<b>${partText(a, nx)}</b></p>`; else { const A = { ...E, [t]: `${a}:${u}` }; st = gearCmp({ ...A, [t]: `${a}:${nx}` }, A, 1); } }
  const have = c && matN(R, c.mat), ok = c && R.money >= c.m && have >= c.n;
  return `<div class="bgf"><section class="bp"><div class="ph"><b>장착 중</b><span>${save.ops[who].name}</span></div>${opTabs(save)}<div class="ls">${on.map((s) => it(s, upItem(R, s))).join('')}</div></section>
    <section class="bp"><div class="ph"><b>보관함</b></div><div class="ls">${rest.length ? rest.map(([x, j]) => it('s:' + j, x)).join('') : '<p class="nt">강화할 물건이 없습니다.</p>'}</div></section>
    <section class="bp fg${forgeFx.pop() ? ' pop' : ''}"><div class="fgi" style="--q:${RCOL[i.q || 0]}"><img class="${t === 'gun' ? 'g' : ''}" src="${iconOf(e)}" alt="">${forgeFx.jaws}${forgeFx.gain()}</div><h2>${i.n}</h2><div class="upp big">${Array.from({ length: MAXU }, (_, j) => `<i class="${j < u ? 'on' : j === u && c ? 'nx' : ''}${j === u - 1 ? ' last' : ''}"></i>`).join('')}</div>
      <div class="ls">${c ? `<div class="sec">+${nx} 강화하면</div><div class="st">${st}</div><div class="sec">필요한 것</div><div class="need"><span class="${R.money >= c.m ? 'ok' : ''}">돈<b>${won(c.m)}</b><small>보유 ${won(R.money)}</small></span><span class="${have >= c.n ? 'ok' : ''}"><img src="${U}i_${c.mat}.webp" alt="">${info({ k: c.mat, n: 1 }).n}<b>필요 ${c.n}</b><small>보유 ${have}</small></span></div><p class="nt">강화는 실패하지 않습니다. 재료는 도시에서 줍거나 상점에서 삽니다.</p>` : '<p class="nt">끝까지 강화했습니다.</p>'}</div>${c ? `<button class="cta${ok ? ' deploy' : ' off'}" style="justify-content:center" data-b="${ok ? 'forge' : 'no'}">${ok ? '강화' : R.money < c.m ? '돈이 부족합니다' : '재료가 부족합니다'}</button>` : ''}</section></div>`;
}
const base0 = (e) => (e.k === 'gun' ? 'gun' : upKey(e.k, 0));
// 돈과 재료를 쓰고 한 단계 올린다. 재료는 보관함 것부터 쓴다
function upgrade(R) {
  const e = upItem(R, fs), c = e && upCost(e), E = R.eq[who]; if (!c || R.money < c.m || matN(R, c.mat) < c.n) return false; R.money -= c.m; const s = fs[0], a = fs.slice(2), k = upKey(e.k, c.u + 1), same = s === 's' ? e.k : '';
  if (e.k === 'gun') e.u = c.u + 1; else if (s === 'p') setPart(E.gun, a, E.gun.m[a], c.u + 1); else if (s === 'e') E[a] = k.slice(a.length + 1); else { take(R.stash, e); add(R.stash, { k, n: 1 }); }
  const n = Math.min(c.n, cnt(R.stash, c.mat)); if (n) take(R.stash, { k: c.mat }, n); if (c.n > n) take(R.bag, { k: c.mat }, c.n - n); if (s === 's') fs = 's:' + (same === 'gun' ? R.stash.indexOf(e) : R.stash.findIndex((x) => x.k === k)); return true;
}
// 장비 화면이 그려진 뒤: 끌어 놓기를 잇고, 대원 모델에 지금 장비를 입힌다
function baseBind(save, redraw) {
  const root = $('#gearv'), R = rpg(save); if (!root) { hideTip(); return; } const e = R.eq[who]; if (!fieldSquad(save).includes(who)) { const q = $('#doll'); if (q) { q.classList.add('pic'); q.style.backgroundImage = `url(${pic('op', who)})`; } }
  const go = (d, ev) => { baseClick(save, d, ev); hideTip(); redraw(); }, wear = (x) => /^(gun|p)$/.test(x.k.split(':')[0]) || isGear(x.k);
  const stash = (i, ev) => { const x = R.bag[+i], n = R.stash.length; if (!x) return -1; baseClick(save, { b: 'bg', v: i }, ev); return x.k === 'gun' ? R.stash.length - 1 : R.stash.findIndex((y) => y.k === x.k); };
  quick.cur.redraw = redraw; bindBag(root, quick.cur.wire({ redraw, home: 1, lead: !who, eq: () => R.eq[who], ammo: (t) => go({ b: 'am', v: t }, {}),
    use: (s, i, ev) => { if (s === 'part') return sfx.click(); const x = (s === 'st' ? R.stash : R.bag)[+i]; if (!x) return; if (s === 'st') return go({ b: 'st', v: i }, ev); if (wear(x)) return go({ b: 'st', v: stash(i, {}) }, ev); if (x.k.startsWith('am:') && !who && x.k.split(':')[1] === CLS[e.gun.w]) return go({ b: 'am', v: x.k.split(':')[2] }, ev); go({ b: 'bg', v: i }, ev); },
    out: (s, i, ev) => go(s === 'part' ? { b: 'off', v: i } : s === 'bag' ? { b: 'bg', v: i } : { b: 'mv', v: i }, ev),
    move: (s, i, z, ev) => { const all = { shiftKey: true }; if (s === 'part') { const c = partKey(e.gun, i); if (z === 'eq') return; if (z === 'bag') { baseClick(save, { b: 'off', v: i }, {}); return go({ b: 'mv', v: R.stash.findIndex((y) => y.k === c) }, {}); } return go({ b: 'off', v: i }, ev); }
      if (s === 'st') return z === 'bag' ? go({ b: 'mv', v: i }, all) : wear(R.stash[+i] || { k: '' }) ? go({ b: 'st', v: i }, ev) : (sfx.fx('err'), 0); if (z === 'st') return go({ b: 'bg', v: i }, all); const x = R.bag[+i]; if (x && wear(x)) go({ b: 'st', v: stash(i, {}) }, ev); else if (x && x.k.startsWith('am:') && x.k.split(':')[1] === CLS[e.gun.w] && !who) go({ b: 'am', v: x.k.split(':')[2] }, ev); } }, (s, i) => { const x = s === 'st' ? R.stash[+i] : s === 'bag' ? R.bag[+i] : null; return x ? x.k : (sfx.fx('err'), ''); }));
}
// 상점은 shop.js(규칙)와 shop_ui.js(화면)가 맡는다
const priceIn = (R) => (x) => priceOf(R, x, at);
function shopCtx(save) {
  const R = rpg(save), lead = save.ops[0]; if (sup) stockUp(R, shop(R, lead.lvl)); else shop(R, lead.lvl); const cut = sup ? lvOf(R, at ? 'post' : 'shop') : 0, told = cut && sup.word(at ? 'post' : 'shop');
  return { R, pr: priceIn(R), icon: iconOf, name: `상점 · ${KEEP[at][0]}`, say: told || KEEP[at][1][chapOf(R)], note: cut ? `들여온 물자로 값 ${Math.round(cut * 1.5)}% 내림` : '이번에만 파는 물건은 밖에 다녀올 때마다 바뀝니다', fix: fixRows(R) };
}
function team(save, R) {
  DOLL.who = who; const o = save.ops[who], t = tierOf(o), nx = t > 1 ? TIERS[t - 1] : null, st = (T) => [['체력', `+${T.hp}`], ['정확도', `+${Math.round((1 - T.sp) * 100)}%`], ['이동', `+${Math.round((T.mv - 1) * 100)}%`], ['재장전', `+${Math.round((1 - T.rl) * 100)}%`]], au = isAuto(R, who), sq = fieldSquad(save), A = st(TIERS[t]), N = nx && st(nx), todoN = (p, i) => freePicks(p) || (p.sp > 0 && !isAuto(R, i));
  return `<div class="bg2 tm2"><section class="bp"><div class="ph"><b>대원</b><span>투입 ${sq.length}명</span></div><div class="ls">${save.ops.map((p, i) => `<button class="tr${i === who ? ' on' : ''}" data-b="who" data-v="${i}"><img data-pt="op${i}" src="${pic('op', i)}" alt=""><span><b>${p.name}${todoN(p, i) ? '<u title="고를 기술이나 나눌 포인트가 있습니다"></u>' : ''}</b><small>${TIERS[tierOf(p)].n} · ${p.role}</small><i class="pg"><i style="width:${p.xp / xpNeed(p.lvl) * 100}%"></i></i></span><em>레벨 <b>${p.lvl}</b>${sq.includes(i) ? '<small>투입</small>' : ''}</em></button>`).join('')}</div><p class="nt">쉬는 대원도 경험치를 절반 받습니다.</p></section>
    ${tm === 'lk' ? `<section class="bp lkd"><div id="doll"></div><span class="hp">끌어서 돌려 보기</span></section><section class="bp">${tmT(o)}<div class="ls">${R.eq[who].hd ? '<p class="nt">지금은 머리 보호구를 걸치고 있어 모자와 맨머리가 보이지 않습니다.</p>' : ''}${lookRows(o, who, (k, v) => `data-b="lk" data-k="${k}" data-v="${v}"`)}<button class="lk2 rst" data-b="lk0">처음 모습으로</button></div></section></div>` : `<section class="bp"><h2>${o.name}</h2><p><b class="rk">${TIERS[t].n}</b>${o.role} · ${ROLE_PERK[o.role]}</p><div class="road">${[4, 3, 2, 1].map((k) => `<div class="${k === t ? 'on' : k > t ? 'ok' : ''}"><i></i><span>${TIERS[k].n}</span><small>레벨 ${TIERS[k].lv}</small></div>`).join('')}</div>
      <div class="sec">등급 효과<em>${nx ? `레벨 ${o.lvl} · ${nx.n.replace(' 대원', '')}까지 ${nx.lv - o.lvl}` : `레벨 ${o.lvl} · 가장 높은 등급`}</em></div><div class="tcs">${A.map(([n, v], i) => `<div><span>${n}</span><b>${v}</b>${N ? `<i>→</i><b class="up">${N[i][1]}</b>` : ''}</div>`).join('')}</div>
      <div class="sec">능력치${o.sp ? `<em class="hi">${o.sp}포인트 배분 가능</em>` : ''}</div>${[['aim', '사격', '탄 퍼짐 감소'], ['react', '반응', '반응·재장전 속도'], ['vit', '체력', '최대 체력 +10']].map(([k, n, d]) => `<div class="stat"><span>${n}<small>${d}</small></span><div class="pips">${Array.from({ length: 8 }, (_, i) => `<i class="${i < o[k] ? 'on' : ''}"></i>`).join('')}</div>${o.sp > 0 && o[k] < 8 ? `<button data-b="up" data-v="${k}" aria-label="${n} 올리기">${ic('plus')}</button>` : '<s></s>'}</div>`).join('')}
      ${who ? `<button class="aut${au ? ' on' : ''}" data-b="auto"><i></i><span><b>스스로 관리</b><small>${au ? '능력치를 알아서 올리고, 남는 더 좋은 장비로 갈아입습니다' : '능력치와 장비를 직접 정합니다'}</small></span></button>` : '<p class="nt">팀 리더는 당신입니다. 장비와 능력치를 직접 정하세요.</p>'}</section>
    <section class="bp">${tmT(o)}<div class="ls">${skillRows(o).map((r, i) => `<div class="skr${r.open ? '' : ' lk'}"><div class="sec">레벨 ${r.lv}${!r.open ? `<em>${ic('lock')}</em>` : r.cur ? '' : '<em class="hi">하나를 고르세요</em>'}</div>${r.opts.map((s) => `<button class="${r.cur === s.id ? 'on' : ''}" ${r.open ? `data-b="sk" data-v="${i}:${s.id}"` : 'disabled'}><b>${s.n}</b><small>${s.d}</small></button>`).join('')}</div>`).join('')}</div></section></div>`}`;
}
const tmT = (o) => `<div class="tabs tmt"><button class="${tm === 'sk' ? 'on' : ''}" data-b="tm" data-v="sk">${o.role} 기술</button><button class="${tm === 'lk' ? 'on' : ''}" data-b="tm" data-v="lk">모습</button></div>`;
// 물건마다 다른 손 소리(옮기기·끼우기·떼기·사고팔기·강화)
const hand = (e, how) => sfx.hand(e, how, e.k === 'crate' ? 0 : info(e).q || 0);
const don = (R, e, x) => { const t = x.k.split(':')[0]; take(R.stash, x); if (e[t]) add(R.stash, { k: `${t}:${e[t]}`, n: 1 }); e[t] = x.k.slice(t.length + 1); }; // 보관함에서 꺼내 입고, 입던 것은 넣는다
// 버튼 처리. 다시 그려야 하면 true, 출동이면 의뢰를 돌려준다
function baseClick(save, d, ev) {
  const R = rpg(save), v = d.v, e = R.eq[who], err = () => { sfx.fx('err'); return true; }, all = ev.shiftKey; got = ''; const plain = { k: '', std: 1, none: 1, iron: 1 };
  if (d.b === 'tab') { tab = v; sfx.click(); } else if (d.b === 'q') { qi = +v; qr = null; sfx.click(); } else if (d.b === 'rq') { qr = v; sfx.click(); } else if (d.b === 'who') { who = +v; sfx.click(); } else if (d.b === 'sq') { if (!squadToggle(save, SQM, +v)) return err(); sfx.click(); }
  else if (d.b === 'swap') { swp = !swp; sfx.click(); } else if (d.b === 'tm') { tm = v; sfx.click(); } else if (d.b === 'lk') { const o = save.ops[who]; o.look = { ...lookOf(o, who), [d.k]: v }; sfx.kit('pouch', 0.3); } else if (d.b === 'lk0') { delete save.ops[who].look; sfx.click(); }
  else if (d.b === 'go') return openQ(save, QUESTS[+v]) ? QUESTS[+v] : err(); else if (d.b === 'up') { const o = save.ops[who]; if (o.sp > 0 && o[v] < 8) { o[v]++; o.sp--; sfx.fx('level'); } } else if (d.b === 'am') { if (!cnt(R.bag, ammoKey(e.gun.w, v))) return err(); e.am = v; hand({ k: ammoKey(e.gun.w, v) }, 'on'); }
  else if (d.b === 'st') { const x = R.stash[+v]; if (!x) return true; const [t, a, b, c0] = x.k.split(':');
    if (t === 'gun') { R.stash.splice(+v, 1); R.stash.push(e.gun); e.gun = x; delete x.a; const have = AMMOS[CLS[x.w]].find((q) => cnt(R.bag, ammoKey(x.w, q))); e.am = who ? 'std' : have || 'std'; hand(x, 'on'); } else if (isGear(x.k)) { don(R, e, x); hand(x, 'on'); }
    else if (t === 'p') { if (!fits(e.gun.w, x.k)) return err(); take(R.stash, x); const c = e.gun.m[a]; if (c && !plain[c]) add(R.stash, { k: partKey(e.gun, a), n: 1 }); setPart(e.gun, a, b, c0); hand(x, 'on'); }
    else if (!toBag(R, x, all)) return err(); }
  else if (d.b === 'best') { let x, n = 0, y = null; while (n < 20 && (x = bestOf(e, R.stash))) { don(R, e, x); y = x; n++; } if (!y) return err(); hand(y, 'on'); got = `더 좋은 장비 ${n}개를 입었다`; }
  else if (d.b === 'sk') { const [i, id] = v.split(':'); if (!pickSkill(save.ops[who], +i, id)) return err(); sfx.fx('perk'); } else if (d.b === 'auto') { R.man = R.man || {}; R.man[who] = !R.man[who]; if (!R.man[who]) growAll(save, sq0(save)); sfx.click(); } else if (d.b === 'qf') { qf = v; sfx.click(); }
  else if (d.b === 'fs') { fs = v; sfx.click(); } else if (d.b === 'no') return err(); else if (d.b === 'forge') { const x = upItem(R, fs), y = x && { ...x }; if (!upgrade(R)) return err(); hand(y, 'up'); const z = upItem(R, fs), [t, a] = y.k.split(':'), u = info(z).u; forgeFx.set(t === 'gun' ? gunCmp(z, y) : t === 'p' ? `<div><span>${partText(a, u).replace(/ -[^ ]+%$/, '')}</span><b>${partText(a, u).match(/-[^ ]+%$/) || ''}</b></div>` : gearCmp({ ...e, [t]: z.k.slice(t.length + 1) }, { ...e, [t]: y.k.slice(t.length + 1) })); }
  else if (d.b === 'mv') { const x = R.stash[+v]; if (!x) return err(); if (x.k === 'gun') { R.stash.splice(+v, 1); R.bag.push({ ...x, f: 0 }); hand(x, 'move'); } else if (!toBag(R, x, all)) return err(); }
  else if (d.b === 'off') { const c = e.gun.m[v]; if (c && !plain[c]) { const x = { k: partKey(e.gun, v), n: 1 }; add(R.stash, x); setPart(e.gun, v); hand(x, 'off'); } }
  else if (d.b === 'bg') { const x = R.bag[+v]; if (x) { add(R.stash, { ...take(R.bag, x, all ? x.n : 1), f: 0 }); hand(x, 'move'); } }
  else if (d.b === 'mend') { if (!mend(R, v)) return err(); shopUI.say(got); sfx.fx('perk'); }
  return true;
}
// ───────── 지도 · 사건 파일 (M) ─────────
const box0 = () => (hq = $('#hq') || document.body.appendChild(Object.assign(document.createElement('div'), { id: 'hq' })));
export const mapUI = {
  show(save, o) {
    const R = rpg(save), e = box0(), F = o.F, view = { k: 1, x: TOWN.W / 2, z: TOWN.H / 2 }; let note = o.note || null, miss = false, M = null, LEN = {}, soft = R.cur || !o.todo ? '' : o.todo.b || '', hov = null, drag = null, raf = 0; e.style.display = 'block'; $('#hud').classList.add('hqon'); addEventListener('resize', hqUI.fit); hqUI.fit();
    const evs = () => F.ev.filter((s) => s.know && s.state === 'open'), key = (t) => (t ? t.k + (t.k === 'pt' ? '' : t.b ?? t.i) : ''), map = () => { const cv = $('#wmap'); if (cv) { const q = 38 * UI.u, b = Math.round((cv.clientWidth - q) * TOWN.H / TOWN.W + q) + 'px'; if (cv.clientWidth && cv.style.flexBasis !== b) cv.style.flexBasis = b; } if (cv) M = drawOp(cv, { soft, G: o.G, p: o.p, blues: o.blues, spots: o.spots, ev: evs(), items: F.items.filter((i) => !i.got && i.m.visible && (i.quest || i.e.k.startsWith('note:'))).map((i) => ({ x: i.x, z: i.z, k: kin(i.e, i.quest || (F.line && F.line.clue() === i.e.k)).k })).sort((a) => (a.k === 'quest' ? 1 : -1)), pin: F.pin, path: F.pin ? F.guide.path : null, t: performance.now() / 1000, hov: key(hov), view }); };
    const spin = (t = 0) => { if (!e.isConnected || this.cur !== o) return; raf = requestAnimationFrame(spin); if (F.pin && t - (spin.t || 0) > 33) { spin.t = t; map(); } };
    const ofEv = (s) => ({ k: 'ev', b: s.b, n: s.n, at: BLD[s.b].n, x: s.x, z: s.z }), ofBase = (b) => ({ k: 'base', i: b.i, n: b.n, at: '거점', x: b.x, z: b.z });
    const hit = (v) => { const cv = $('#wmap'); if (!cv || !M) return null; const r = cv.getBoundingClientRect(), a = (v.clientX - r.left) / r.width * cv.width, b = (v.clientY - r.top) / r.height * cv.height; if (a < M.L || b < M.T || a > M.L + M.vw || b > M.T + M.vh) return null; const x = (a - M.ox) / M.s, z = (b - M.oy) / M.s, g = 1.2, on = (q) => x >= q[0] - g && x < q[2] + 1 + g && z >= q[1] - g && z < q[3] + 1 + g;
      const s = evs().filter((q) => on(q.r)).sort((q, w) => (q.r[2] - q.r[0]) * (q.r[3] - q.r[1]) - (w.r[2] - w.r[0]) * (w.r[3] - w.r[1]))[0]; if (s) return ofEv(s); const h = BASES.find((q) => on(q.r)); if (h) return ofBase(h); const k = Object.keys(BLD).find((q) => !BLD[q].out && on(BLD[q].r)); if (k) { const q = BLD[k].r; return { k: 'bld', b: k, n: BLD[k].n, at: gridRef((q[0] + q[2]) / 2, (q[1] + q[3]) / 2), x: (q[0] + q[2] + 1) / 2, z: (q[1] + q[3] + 1) / 2 }; } const c = placeAt(x, z); return { k: 'pt', n: c ? BLD[c].n : '지정한 곳', at: gridRef(x, z), x, z }; };
    const oft = (t) => { const o = t.b && BLD[t.b] ? often(t.b) : ''; return o ? `<small class="oft">자주 나오는 것 · ${o}</small>` : ''; };
    const tip = () => { const el = $('#mtip'); if (!el) return; const P = F.pin; el.className = 'mtip' + (P ? ' on' : ''); el.innerHTML = P ? `<i></i><span><b>${P.n}</b>${P.at ? ` ${P.at}` : ''}${oft(P)}</span><em>${F.guide.len ? Math.round(F.guide.len) + 'm' : '도착'}</em><button class="lk2" data-m="off">안내 끄기</button>` : `<span>${hov ? `<b>${hov.n}</b> ${hov.at || ''}${oft(hov)}` : '갈 곳을 누르면 그곳까지 길을 안내합니다'}</span><small>휠 확대 · 끌어서 이동</small>`; };
    const gd = makeGuide(o.G), far = (t) => { const k = key(t) + (t.k === 'pt' ? `${t.x | 0},${t.z | 0}` : ''); if (LEN[k] == null) { const r = t.b && BLD[t.b] ? BLD[t.b].r : t.k === 'base' ? BASES.find((b) => b.i === t.i).r : null; LEN[k] = gd.set({ x: t.x, z: t.z, r }, o.p) ? Math.round(gd.len) : 0; } return LEN[k]; }; // 걷는 길의 거리. 지도를 연 자리에서 한 번만 잰다
    const list = () => { const el = $('#mgo'); if (!el) return; const d = (t) => Math.round(Math.hypot(t.x - o.p.x, t.z - o.p.z)), L = evs().sort((a, b) => !!b.main - !!a.main || !!b.req - !!a.req || d(a) - d(b)).slice(0, 5).map((s) => [ofEv(s), s.main ? 'm' : '', s.main ? '의뢰' : s.req ? '부탁' : '사건']).concat(F.cargo ? F.cargo.places().map((q) => [q.t, '', q.l]) : [], BASES.map((b) => [ofBase(b), 'b', '거점'])); if (o.main) L.unshift([{ ...o.main, at: soft && !o.main.b ? o.main.at + ' 받기' : o.main.at }, 'm', '메인 · 지금 갈 곳']); this.go = L.map((q) => q[0]);
      el.innerHTML = L.map(([t, c, l], i) => `<button class="${c}${key(F.pin) === key(t) ? ' on' : ''}" data-m="go" data-v="${i}"><small>${l}</small><b>${t.n}</b><span>${t.at === l ? '' : t.at + ' · '}${far(t) > 1 ? far(t) + 'm' : '여기'}</span></button>`).join(''); };
    const pin = (t) => { const P = F.pin, same = t && P && key(P) === key(t) && (t.k !== 'pt' || Math.hypot(P.x - t.x, P.z - t.z) < 2.5); F.setPin(same ? null : t); if (same || !t) sfx.click(); else sfx.confirm(); hov = null; map(); tip(); list(); };
    const draw = () => {
      const ch = mainState(save).ch ?? chapOf(R), c = CHAP[ch], n = note && NOTES.find((x) => x.id === note), st = e.querySelector('.ls') ? e.querySelector('.ls').scrollTop : 0, qs = c ? c.q.map((id) => QUESTS.find((q) => q.id === id)) : []; e.className = 'lobby h-map';
      e.innerHTML = `<div class="base"><div class="btabs"><h1>작전 지도</h1><span class="mny">${won(R.money)}</span><button class="lk2" data-m="x">닫기 <kbd>Esc</kbd></button></div><div class="bgm"><section class="bp mp">${n ? `<article class="paper"><small>${n.w}</small><h2>${n.n}</h2>${n.x.map((t) => `<p>${t}</p>`).join('')}<button class="lk2" data-m="map">지도 보기</button></article>` : '<canvas id="wmap"></canvas><div id="mtip"></div><div id="mgo"></div><div class="ppl">' + WHO.filter((x) => x.ch <= ch).map((x) => `<div><b>${x.n}</b><small>${x.r}</small><p>${x.d}</p></div>`).join('') + '</div>'}</section>
        <section class="bp"><div class="ls"><div class="sec" style="margin-top:0">${c ? `${ch + 1}장<em>${qs.filter((q) => R.done[q.id]).length}/${qs.length}</em>` : '이야기 끝'}</div><h2>${c ? c.n : '도시는 계속된다'}</h2><p>${c ? c.d : `화물선은 멈췄다. 남은 의뢰와 새로 들어오는 사건은 계속된다. ${NEXT.d}`}</p>${o.todo ? `<div class="mqs fix"><small>지금 할 일</small><b>${o.todo.n}</b><span>${o.todo.t}</span></div>${o.todo.nx ? `<p class="nxm">다음 메인: ${o.todo.nx}</p>` : ''}` : ''}<div class="stp">${qs.map((q) => `<span class="${R.done[q.id] ? 'ok' : R.cur === q.id ? 'on' : ''}">${R.done[q.id] || R.cur === q.id || openQ(save, q) ? q.n : '아직 모름'}</span>`).join('')}</div>
        <div class="sec">기록 ${R.notes.length}/${NOTES.length}${R.notes.length < NOTES.length ? `<button class="lk2" data-m="miss">${miss ? '접기' : '남은 곳 보기'}</button>` : ''}</div>${miss ? `<p class="nt">${[...new Set(NOTES.filter((x) => !R.notes.includes(x.id)).map((x) => BLD[x.b].n))].join(' · ')}</p>` : ''}<div class="nts">${NOTES.filter((x) => R.notes.includes(x.id)).map((x) => `<button class="${note === x.id ? 'on' : ''}" data-m="n" data-v="${x.id}" title="${x.w}"><b>${x.n}</b></button>`).join('')}</div></div></section></div></div>`;
      e.querySelector('.bp:last-child .ls').scrollTop = st; tip(); list(); map();
    };
    this.cur = o; loadMap(() => { if (this.cur === o) map(); });
    e.onclick = (v) => { const t = v.target.closest('[data-m]'); if (!t) return; const m = t.dataset.m; if (m === 'x') return o.close(); if (m === 'go') return pin(this.go[+t.dataset.v]); if (m === 'off') return pin(null); if (m === 'miss') { miss = !miss; sfx.click(); return draw(); } note = m === 'n' ? t.dataset.v : null; sfx.click(); draw(); };
    e.onpointerdown = (v) => { if (v.target.id !== 'wmap') return; if (v.button === 2) return pin(null); drag = { x: v.clientX, y: v.clientY, vx: view.x, vz: view.z, m: 0 }; v.target.setPointerCapture(v.pointerId); };
    e.onpointermove = (v) => { if (v.target.id !== 'wmap') { if (hov) { hov = null; map(); tip(); } return; } if (drag) { const r = v.target.getBoundingClientRect(), k = v.target.width / r.width / M.s, dx = v.clientX - drag.x, dy = v.clientY - drag.y; if (Math.hypot(dx, dy) > 5) drag.m = 1; if (drag.m) { view.x = drag.vx - dx * k; view.z = drag.vz - dy * k; map(); } return; } const t = hit(v), a = key(t) + (t ? t.n + t.at : ''); if (a !== (hov ? key(hov) + hov.n + hov.at : '')) { hov = t; map(); tip(); } };
    e.onpointerup = (v) => { const d = drag; drag = null; if (d && !d.m && v.target.id === 'wmap') { const t = hit(v); if (t) pin(t); } }; e.oncontextmenu = (v) => v.preventDefault();
    e.onwheel = (v) => { if (v.target.id !== 'wmap' || !M) return; v.preventDefault(); const cv = v.target, r = cv.getBoundingClientRect(), a = (v.clientX - r.left) / r.width * cv.width, b = (v.clientY - r.top) / r.height * cv.height, x = (a - M.ox) / M.s, z = (b - M.oy) / M.s, k = Math.max(1, Math.min(4, view.k * (v.deltaY < 0 ? 1.25 : 0.8))); if (k === view.k) return; const q = view.k / k; view.x = x + (view.x - x) * q; view.z = z + (view.z - z) * q; view.k = k; map(); };
    draw(); spin();
  },
  hide() { this.cur = null; const e = $('#hq'); if (e) e.onpointerdown = e.onpointermove = e.onpointerup = e.onwheel = e.oncontextmenu = null; hqUI.hide(); },
};
// ───────── 시민과 대화 ─────────
export const talkUI = { // o: { q, u, on, full, take, close }
  show(o) {
    const q = o.q, e = box0(); this.o = o; DOLL.unit = o.u; DOLL.yaw = 0.18; e.className = 'lobby h-talk'; e.style.display = 'block'; $('#hud').classList.add('hqon'); addEventListener('resize', hqUI.fit); hqUI.fit(); this.t0 = performance.now(); if (o.main) return this.line(o); const can = !o.on && !o.full;
    e.innerHTML = `<div class="tk"><div id="doll" class="face"></div><section><div class="tkh"><b>${q.who}</b><small>${q.r}</small></div>${(o.on ? [q.wait] : q.ask).map((t) => `<p>${t}</p>`).join('')}
      <div class="tkq"><div><small>부탁</small><b>${q.n}</b><span>${q.sup ? askLine(q) : siteOf(q) + ' · ' + (q.z ? '감염자' : '무장 조직')}${q.crate ? ` · ${q.cn} ${q.crate}개` : ''}${q.h ? ` · ${q.h}명 구출` : ''}</span>${stars(q.th)}</div><div class="tkr"><small>보답</small><span><b>${won(q.m)}</b>경험치 +${q.xp}</span></div>${gifts(q.gift)}</div>
      ${o.full ? '<p class="nt">맡은 부탁이 이미 두 개입니다. 하나를 끝내고 다시 오세요.</p>' : ''}<div class="tkb">${can ? '<button class="cta deploy" data-t="y">맡겠다 <kbd>F</kbd></button>' : ''}<button class="cta off2" data-t="n">${can ? '다음에' : '대화 끝'} <kbd>${can ? 'Esc' : 'F'}</kbd></button></div></section></div>`;
    this.t0 = performance.now(); e.onclick = (v) => { const t = v.target.closest('[data-t]'); if (t) (t.dataset.t === 'y' ? o.take : o.close)(); };
  },
  // 메인 단계: 두세 마디와 단추 하나. 고를 것이 있으면 단추가 둘
  line(o) {
    const s = o.main, e = box0(), w = WHO.find((x) => x.n === s.who); e.className = 'lobby h-talk h-line'; o.yes = (i) => o.done(s.pick ? s.pick[i] : null);
    e.innerHTML = `<div class="tk"><div id="doll" class="face"></div><section><div class="tkh"><b>${s.who}</b><small>${w ? w.r : ''}</small><em>메인 · ${s.ch + 1}장</em></div>${s.L.map((t) => `<p>${t}</p>`).join('')}
      ${s.pick ? `<div class="tpk">${s.pick.map((x, i) => `<button data-t="${i}"><b><kbd>${i + 1}</kbd>${x.n}</b><span>${x.d}</span></button>`).join('')}</div><p class="nt">어느 쪽을 골라도 이야기는 이어집니다.</p>` : ''}<div class="tkb">${s.pick ? '' : `<button class="cta deploy" data-t="0">${s.ok} <kbd>F</kbd></button>`}<button class="cta off2" data-t="n">다음에 <kbd>Esc</kbd></button></div></section></div>`;
    e.onclick = (v) => { const t = v.target.closest('[data-t]'); if (t) (t.dataset.t === 'n' ? o.close() : o.yes(+t.dataset.t)); };
  },
  key(c) { if (performance.now() - this.t0 < 350) return; if (this.o.main) { const k = this.o.main.pick; if (k ? /^Digit[12]$/.test(c) : c === 'KeyF') this.o.yes(k ? +c[5] - 1 : 0); return; } if (c !== 'KeyF') return; (!this.o.on && !this.o.full ? this.o.take : this.o.close)(); },
  hide() { DOLL.unit = null; DOLL.yaw = 0.42; hqUI.hide(); },
};
// 후송 카드: 잃은 물건과 그대로 남은 것. 키를 누를 때까지 떠 있다
export const fallCard = (o) => `<div class="fcd"><h2>팀 리더 후송</h2><p>${o.home}에서 다시 시작합니다.</p><section><h3>잃은 물건</h3>${o.lost.length ? `<div class="fl">${o.lost.slice(0, 10).map((e) => `<span><img src="${iconOf(e)}" alt=""><b>${info(e).n}</b>${e.n > 1 ? `<em>×${e.n}</em>` : ''}</span>`).join('')}</div>${o.lost.length > 10 ? `<p>그 밖에 ${o.lost.length - 10}가지</p>` : ''}` : '<p>없습니다. 나설 때 챙긴 것은 그대로입니다.</p>'}</section><section><h3>그대로 남은 것</h3><dl><dt>장비</dt><dd>${o.gun} · 나설 때의 가방 ${o.kinds}종</dd><dt>돈</dt><dd class="m">${won(o.money)}</dd><dt>의뢰</dt><dd>${o.jobs.length ? o.jobs.join(' · ') : '받은 의뢰 없음'}</dd></dl></section><footer>아무 키나 누르면 계속</footer></div>`;
// 이야기 카드: 장이 바뀔 때와 끝날 때
export function card(small, big, L, done) { const e = document.createElement('div'); e.className = 'story'; e.innerHTML = `<div><small>${small}</small><h1>${big}</h1>${L.map((t, i) => `<p style="animation-delay:${0.5 + i * 0.7}s">${t}</p>`).join('')}<button class="lk2">계속 <kbd>Enter</kbd></button></div>`; document.body.appendChild(e); const t0 = performance.now(); card.close = () => { if (performance.now() - t0 < 500) return; card.close = () => {}; e.classList.add('off'); setTimeout(() => e.remove(), 600); done(); }; e.onclick = () => card.close(); }
card.close = () => {};
// ───────── 은신처 화면 ─────────
let hq = null, sawGear = false;
export const hqUI = { // api: { close, accept(q), drop(), sync() }
  seen(R) { if (sawGear) for (const e of R.stash) delete e.nw; sawGear = false; }, // 보관함을 보고 닫으면 새 물건 점을 지운다
  show(save, k, api) {
    at = api.at || 0; tab = k; swp = false; got = ''; qi = R0(save); qr = null; live = api.live || (() => []); todo = api.todo || (() => null); sup = api.sup || null; if (k === 'gear' && !fieldSquad(save).includes(who)) who = 0; hq = $('#hq') || document.body.appendChild(Object.assign(document.createElement('div'), { id: 'hq' })); hq.style.display = 'block'; $('#hud').classList.add('hqon');
    const draw = () => { if (tab === 'shop') { hq.className = 'lobby h-shop'; return shopUI.draw(hq, shopCtx(save)); } const st = [...hq.querySelectorAll('.ls')].map((x) => x.scrollTop); hq.className = 'lobby h-' + tab + (tab === 'team' && tm === 'lk' ? ' h-look' : ''); hq.innerHTML = baseHTML(save); { const c = $('#qmap'); if (c) drawSpot(c, c.dataset.k); } if (sup) { askMap(sup); jobMap(); } baseBind(save, () => { api.sync(); draw(); }); const dl = tab === 'team' && $('#doll'); if (dl) dl.onpointerdown = (e) => { let x = e.clientX; dl.setPointerCapture(e.pointerId); dl.onpointermove = (v) => { DOLL.yaw -= (v.clientX - x) * 0.011; x = v.clientX; }; dl.onpointerup = dl.onpointercancel = () => { dl.onpointermove = null; }; }; hq.querySelectorAll('.ls').forEach((x, i) => { x.scrollTop = st[i] || 0; }); };
    hq.onclick = (e) => { const t = e.target.closest('[data-b]'); if (!t) return; const d = t.dataset; if (d.b === 'forge' && forgeFx.busy()) return; if (d.b === 'close') return api.close(); if (d.b === 'mlgo') { sfx.confirm(); return api.guide ? api.guide() : api.close(); } if (d.b === 'rdrop') { api.dropReq(d.v); sfx.fx('back'); return draw(); } if (d.b === 'quit') { api.drop(); sfx.fx('back'); return draw(); } if (d.b === 'xq') { qr = d.v; sfx.click(); return draw(); } if (d.b === 'vr') { roadPick(d.v); sfx.click(); return draw(); } if (d.b === 'vgo') { if (sup.cv.take(d.v, roadPick())) { sfx.confirm(); return api.close(); } sfx.fx('err'); return; } if (d.b === 'vdrop') { sup.cv.quit(); sfx.fx('back'); return draw(); } if (d.b === 'vpin') { sup.cv.route(); sfx.confirm(); return api.close(); } if (d.b === 'xgo') { if (sup.take(d.v)) { sfx.confirm(); draw(); } else sfx.fx('err'); return; } if (d.b === 'xdrop') { sup.quitAsk(d.v); sfx.fx('back'); return draw(); } if (d.b === 'xpin') { sup.route(askOf(d.v)); sfx.confirm(); return api.close(); } if (tab === 'shop' && shopUI.click(rpg(save), d, priceIn(rpg(save)), e, { hand, err: () => sfx.fx('err'), click: () => sfx.click(), sync: () => api.sync() })) return draw(); const r = baseClick(save, d, e); if (r && r.id) { api.accept(r); sfx.confirm(); return api.close(); } api.sync(); if (d.b === 'forge' && forgeFx.start(hq, () => { if (hq && hq.style.display !== 'none' && tab === 'forge') draw(); })) return; forgeFx.stop(); draw(); if (/^lk0?$/.test(d.b) && api.look) api.look(who); };
    if (k === 'shop') { shopUI.open(rpg(save)); this.shopR = rpg(save); } this.fit(); addEventListener('resize', this.fit); draw();
  },
  fit() { fitBox(hq); },
  hide() { forgeFx.stop(); if (this.shopR) { shopUI.close(this.shopR); this.shopR = null; } if (hq) { hq.style.display = 'none'; hq.innerHTML = ''; } $('#hud').classList.remove('hqon'); removeEventListener('resize', this.fit); hideTip(); },
};
const R0 = (save) => { const R = rpg(save), i = QUESTS.findIndex((q) => q.id === R.cur), m = QUESTS.findIndex((q) => q.id === nextMain(R)), n = QUESTS.findIndex((q) => openQ(save, q) && !R.done[q.id]); return i >= 0 ? i : m >= 0 ? m : n >= 0 ? n : 0; };
