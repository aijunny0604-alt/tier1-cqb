// 상점 화면: 글(HTML)을 만드는 parts 는 화면 없이도 불린다. 바뀐 칸만 갈아 끼워 깜빡이지 않고 스크롤도 그대로다
import { info, sell as worth, RAR, RCOL, kin } from './rpg.js';
import { sym } from './kinds.js';
import { SORTS, TABS, look, newView, trade, own, fitted, inBag, compare, forGuns, setInfo, many, mine, wearable, trimSold, DBL, HOLD } from './shop.js';
export const won = (n) => '$' + Math.round(n).toLocaleString('en-US');
const img = (C, x) => `<span class="im"><img src="${C.icon(x)}" alt="" draggable="false" decoding="sync"></span>`;
function card(C, r) {
  const R = C.R, i = info(r.x), o = own(R, r.x), h = o.bag + o.st, buy = r.p === 'b', T = TABS.find((t) => t.k === r.tab), s = T && T.subs.find((q) => q[0] === r.sub), fitN = buy && !o.on && (r.tab === 'am' || r.tab === 'part') && mine(R.eq[0], r.x);
  return `<button class="sc${r.p !== 's' && r.v > R.money ? ' poor' : ''}" data-b="pick" data-v="${r.id}" style="--q:${kin(r.x).c}">${img(C, r.x)}<b>${sym(kin(r.x).k)}${i.n}</b><small class="gr"><u style="color:${RCOL[r.q]}">${RAR[r.q]}</u>${s ? ` · ${s[1]}` : ''}</small><span class="pr"><em>${won(r.v)}</em><small>${buy ? (h ? `보유 ${h}` : '') : `${r.n}개`}</small></span>${r.one && buy ? '<i class="sp">이번에만</i>' : ''}${buy && o.on ? '<i class="eq">장착 중</i>' : fitN ? '<i class="eq">내 총에 맞음</i>' : ''}</button>`;
}
// 능력치: 총은 피해·정확도·반동·사거리를 크게, 나머지는 작게 두 줄로
const BIG = ['피해', '정확도', '반동', '사거리'], stat = (q) => `<div><span>${q.n}</span><i><i style="width:${(q.f * 100).toFixed(1)}%"></i><u style="left:${(q.f0 * 100).toFixed(1)}%"></u></i><b>${q.v}</b><em class="${q.d ? (q.up ? 'up' : 'dn') : ''}">${q.d}</em></div>`, mini = (q) => `<div><span>${q.n}</span><b>${q.v}</b><em class="${q.d ? (q.up ? 'up' : 'dn') : ''}">${q.d}</em></div>`;
const stats = (L) => { const A = BIG.map((n) => L.find((q) => q.n === n)).filter(Boolean); if (A.length < 4 || L.length < 8) return `<div class="sst">${L.map(stat).join('')}</div>`; return `<div class="sst big">${A.map(stat).join('')}</div><div class="ssm">${L.filter((q) => !A.includes(q)).map(mini).join('')}</div>`; };
// 총·탄약·소모품은 사면 가방으로 간다. 팔려면 보관함으로 옮겨야 한다
const none = (R, W) => { const n = inBag(R, W.T.k); return `보관함에 팔 물건이 없습니다${n ? `<br>가방에 ${n}개 있습니다. 장비 보관함에서 옮기면 팔 수 있습니다` : ''}`; };
function detail(C, V, W) {
  const r = W.sel, R = C.R; if (!r) return `<div class="sno">${V.msg ? '<b>거래를 마쳤습니다</b>' : ''}<span>${W.groups[0][1].length ? '물건을 고르면 여기에 자세히 나옵니다' : V.page === 'sell' ? none(R, W) : '이 종류는 지금 팔지 않습니다'}</span></div>`;
  const x = r.x, i = info(x), o = own(R, x), T = TABS.find((t) => t.k === r.tab), s = T.subs.find((q) => q[0] === r.sub), c = compare(R, x), G = forGuns(R, x), S = setInfo(R, x), mn = many(r), n = W.n, sum = r.v * n, sell = r.p === 's', ok = n <= W.max, P = fitted(x).map((k) => ({ k, n: 1 })), pv = sell ? P.reduce((a, q) => a + worth(q), 0) : 0;
  const word = sell ? '팔기' : r.p === 'r' ? '되사기' : '사기', lack = !sell && R.money < sum, qb = (k, t, no) => `<button class="${V.qty === k ? 'on' : ''}${no ? ' no' : ''}" data-b="qty" data-v="${k}">${t}</button>`;
  return `<div class="sdh" style="--q:${kin(x).c}">${img(C, x)}<h2>${sym(kin(x).k)}${i.n}</h2><small><u style="color:${RCOL[r.q]}">${RAR[r.q]}</u> · ${T.n}${s && s[1] !== T.n ? ` · ${s[1]}` : ''}${r.one && r.p === 'b' ? ' · <em>이번에만</em>' : ''}</small></div><div class="ls">${i.d ? `<p>${i.d}</p>` : ''}
    ${c.L.length ? `<div class="sec">${c.all ? '갈아 꼈을 때' : '능력치'}<em>${c.to} 대비</em></div>${stats(c.L)}` : ''}${c.no ? `<p class="nt">${c.no}</p>` : ''}
    ${S ? `<div class="sec">${S.n} 세트<em>${S.c}/5</em></div>${S.L.map(([k, t, on]) => `<p class="set${on ? ' on' : ''}">${k}개 · ${t}</p>`).join('')}` : ''}${P.length ? `<div class="sec">달린 부품</div><p>${P.map((q) => info(q).n).join(' · ')}</p>${pv ? `<p class="nt">부품값은 들어가지 않습니다. 먼저 떼어 따로 팔면 ${won(pv)}</p>` : ''}` : ''}${G.length ? `<div class="sec">낄 수 있는 총<em>${G.length}정</em></div><p>${G.slice(0, 12).join(' · ')}${G.length > 12 ? ` 외 ${G.length - 12}정` : ''}</p>` : ''}</div>
    <div class="sdf"><div class="own"><span>가방 <b>${o.bag}</b></span><span>보관함 <b>${o.st}</b></span>${o.on ? '<span class="on">장착 중</span>' : ''}</div>${mn ? `<div class="sqt">${qb(1, '1개')}${qb(5, '5개', W.max < 5)}${qb('m', `최대 ${W.max}개`, W.max < 1)}</div><p class="dbh">카드를 두 번 눌러도 고른 수량만큼 ${word}${r.p === 'b' ? '' : ' · Shift와 함께 누르면 전부'}</p>` : ''}<div class="sum"><span>${n > 1 ? `${won(r.v)} × ${n}` : sell ? '받을 돈' : '값'}</span><b class="${lack ? 'lack' : ''}">${won(sum)}</b></div>
    <div class="sbt"><button class="cta${ok ? '' : ' off'}" data-b="${sell ? 'sell' : r.p === 'r' ? 'back' : 'buy'}" data-v="${r.id}">${ok ? `${word}${n > 1 ? ` ${n}개` : ''}` : lack ? `${won(sum - R.money)} 모자람` : '수량이 모자람'}</button>${r.p === 'b' && wearable(x) ? `<button class="cta off2${ok ? '' : ' no'}" data-b="wear" data-v="${r.id}">사서 바로 끼기</button>` : ''}</div></div>`;
}
// 칸마다의 글. list 는 [열쇠, 글] 줄이라 같은 카드는 다시 만들지 않는다. C: { R, pr, name, say, note, fix, icon }
export function parts(C, V) {
  const R = C.R, W = look(R, V, C.pr), sellP = V.page === 'sell', B = W.bulk, names = B ? B.names.slice(0, 4).map(([k, n]) => `${k}${n > 1 ? ` ×${n}` : ''}`).join(' · ') + (B.names.length > 4 ? ` 외 ${B.names.length - 4}종` : '') : '', what = B && (B.sub === 'mat' ? '강화 재료' : B.sub === 'val' ? '팔 물건' : `${RAR[0]} 등급 ${W.sub ? W.subs.find((s) => s.k === W.sub).n : W.T.n}`), btn = (b, k, n, cls, c) => `<button class="${cls}" data-b="${b}" data-v="${k}">${n}${c ? `<i>${c}</i>` : ''}</button>`;
  return { W, sel: V.sel, wide: V.tab === 'gun', key: `${V.page} ${W.T.k} ${W.sub} ${V.sort}`,
    top: `<h1>${C.name}</h1><div class="gtb">${btn('page', 'buy', '사기', sellP ? '' : 'on')}${btn('page', 'sell', '팔기', sellP ? 'on' : '')}</div>`,
    pay: `<span class="mny">${won(R.money)}</span><button class="lk2" data-b="close">닫기 <kbd>Esc</kbd></button>`,
    say: V.msg || `“${C.say}”`,
    tabs: W.tabs.map((t) => btn('cat', t.k, t.n, `${t.k === W.T.k ? 'on' : ''}${t.c ? '' : ' no'}`, t.c)).join(''),
    subs: `<div class="fls">${W.subs.length > 1 ? btn('sub', '', '전체', W.sub ? '' : 'on') + W.subs.map((s) => btn('sub', s.k, s.n, W.sub === s.k ? 'on' : '', s.c)).join('') : ''}</div><div class="srt">${SORTS.map(([k, n]) => btn('sort', k, n, V.sort === k ? 'on' : '')).join('')}</div>`,
    fix: sellP ? '' : C.fix, list: W.groups.flatMap(([, L]) => L.map((r) => [r.id, card(C, r)])).concat(W.groups[0][1].length ? [] : [['none', `<p class="nt">${sellP ? none(R, W) : '이 종류는 지금 팔지 않습니다'}</p>`]]),
    foot: (B && B.n ? `<div class="sbl"><span><b>${what} ${B.names.length}종 ${B.n}개</b><small>${names}</small></span><button data-b="bulk" data-v="${B.sub}">모두 팔기 <em>${won(B.v)}</em></button></div>` : '') + (W.back.length ? `<div class="sec">방금 판 물건<em>판 값에 되사기 · 밖에 나가면 비워짐</em></div><div class="sbr">${W.back.map((r) => card(C, r)).join('')}</div>` : '') + `<p class="sfn">${sellP ? '보관함에 있는 물건만 팔 수 있습니다' : C.note}</p>`,
    det: detail(C, V, W) };
}
const SKEL = '<div class="base shp"><div class="btabs"><div class="ct" data-p="top"></div><p class="kp" data-p="say"></p><div class="ct" data-p="pay"></div></div><div class="bgs"><section class="bp"><div class="stb" data-p="tabs"></div><div class="ssb" data-p="subs"></div><div data-p="fix"></div><div class="ls sgl" data-p="list"></div><div class="sft" data-p="foot"></div></section><section class="bp sdt" data-p="det"></section></div></div>';
let was = null; const V = newView(), SC = {}; // 보던 탭과 스크롤은 상점을 닫아도 남는다
const el = (h) => { const t = document.createElement('template'); t.innerHTML = h; return t.content.firstElementChild; };
export function fill(box, L, M) { // 열쇠가 같고 글이 같은 카드는 그대로 둔다
  const keep = new Set(L.map((q) => q[0])); for (const [k, o] of M) if (!keep.has(k)) { o.e.remove(); M.delete(k); } let at = box.firstElementChild;
  for (const [k, h] of L) { let o = M.get(k); if (!o) M.set(k, (o = { h, e: el(h) })); else if (o.h !== h) { const n = el(h); if (at === o.e) at = n; o.e.replaceWith(n); o.e = n; o.h = h; } if (o.e === at) at = at.nextElementSibling; else box.insertBefore(o.e, at); }
}
export const shopUI = {
  open(R) { trimSold(R); was = null; V.sel = ''; V.gone = 0; V.msg = ''; V.qty = 1; V.ck = ''; V.t = V.ht = -1e9; },
  close(R) { if (was) SC[was.key] = was.box.list.scrollTop; was = null; trimSold(R); },
  say(t) { V.msg = t; },
  draw(hq, C) {
    const P = parts(C, V); if (!was || !hq.contains(was.box.list)) { hq.innerHTML = SKEL; was = { box: Object.fromEntries([...hq.querySelectorAll('[data-p]')].map((e) => [e.dataset.p, e])), M: new Map(), h: {}, key: '' }; }
    const b = was.box; for (const k of ['top', 'pay', 'say', 'tabs', 'subs', 'fix', 'foot', 'det']) if (was.h[k] !== P[k]) { const s = k === 'foot' ? '.sbr' : k === 'det' && was.sel === P.sel ? '.ls' : '', o = s && b[k].querySelector(s), y = o ? o.scrollTop : 0; b[k].innerHTML = was.h[k] = P[k]; const n = y && b[k].querySelector(s); if (n) n.scrollTop = y; }
    const mv = was.key !== P.key; if (mv && was.key) SC[was.key] = b.list.scrollTop; b.list.classList.toggle('w', P.wide); fill(b.list, P.list, was.M); if (mv) { b.list.scrollTop = SC[P.key] || 0; was.key = P.key; }
    was.sel = P.sel; for (const e of hq.querySelectorAll('.sc')) e.classList.toggle('on', e.dataset.v === P.sel);
  },
  // 누르기. 처리했으면 true. H: { hand(it, how), err(), click(), sync() }
  click(R, d, pr, ev, H, now = performance.now()) {
    const v = d.v, go = (how, id) => { const r = trade(R, V, how, id, pr, now, ev.shiftKey); if (r) { V.ht = now; V.hid = how === 'bulk' ? '' : id; V.hx = ev.clientX; V.hy = ev.clientY; H.hand(r.it, id[0] === 's' || how === 'bulk' ? 'sell' : how === 'wear' ? 'on' : 'buy'); H.sync(); } else if (r === null) H.err(); return true; };
    if (d.b === 'pick') { const held = v !== V.hid && now - V.ht < HOLD && !(Math.hypot(ev.clientX - V.hx, ev.clientY - V.hy) > 8), two = !held && V.ck === v && now - V.ct < DBL; if (held) V.ht = now; V.ck = held ? '' : v; V.ct = now; if (two) { V.ck = ''; return go('dbl', v); } if (V.sel !== v) { V.sel = v; V.qty = 1; V.gone = 0; } H.click(); return true; }
    if (['buy', 'wear', 'sell', 'back', 'bulk'].includes(d.b)) return go(d.b, v);
    const set = { page: () => { V.page = v; }, cat: () => { V.tab = v; }, sub: () => { V.sub[V.tab] = v; }, sort: () => { V.sort = v; }, qty: () => { V.qty = v === 'm' ? 'm' : +v; } }[d.b]; if (!set) return false;
    set(); if (d.b !== 'qty') { V.ht = -1e9; V.msg = ''; if (d.b !== 'sort') { V.sel = ''; V.gone = 0; V.qty = 1; } } H.click(); return true;
  },
  V,
};
