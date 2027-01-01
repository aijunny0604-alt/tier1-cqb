// 총 손질 화면: 총을 돌려 보며 부위를 눌러 고르고, 그림 카드에 마우스를 올리면 달아 본 모습과 능력치 차이가 바로 보인다
import { WEAPONS, PRIMARIES, UNLOCK } from './data.js';
import { slotsFor, SLOTS, applyMods, modsOf, DEF_MODS } from './gunmods.js';
import { FAM, isAk, whyNot } from './gunkit.js';
import { STATS, frac, signed, diffs } from './gunstat.js';
import { ic } from './icons.js';
import { sfx } from './audio.js';
import './gunsmith.css';

const TOP = ['stock', 'cover', 'optic', 'laser', 'gas', 'brl', 'muzzle'], BOT = ['pgrip', 'trig', 'mag', 'hg', 'grip'], SHORT = { laser: '레이저 · 라이트', brl: '총열 길이', gas: '가스', pgrip: '권총 손잡이', hg: '총열덮개' };
const ORDER = ['mk18', 'hk416', 'marsl', 'aksu', 'ak74m', 'ak105', 'ak12', 'mpx', 'mp7', 'm870', 'm1014']; // 새 총이 늘면 뒤에 이어 붙는다
const GUNS = [...ORDER.filter((w) => PRIMARIES.includes(w)), ...PRIMARIES.filter((w) => !ORDER.includes(w))], gname = (w) => WEAPONS[w].name.replace(' CQBR', '').replace(' 브리처', '').replace(' 소음기', '').replace(' 5.56', '').replace(' 9mm', '').replace(' A5', '');
// 종류별 묶음: [이름, 들어가는 부품]. 어디에도 없으면 마지막 묶음
const KIND = {
  optic: [['기계식', ['iron']], ['도트 · 홀로', ['reddot', 'holo', 'okp', 'rus', 'micro', 'uh', 'rmr']], ['배율', ['holo3', 'x25', 'lpvo', 'prism', 'spec']], ['열화상', ['therm']]],
  muzzle: [['소염기 · 제퇴기', ['std', 'comp', 'cage', 'chm', 'slit', 'fhr', 'brk3', 'bst', 'brch']], ['소음기', ['suppk', 'supp', 'salvo', 'kcan', 'kpbs', 'tir', 'ins']]],
  grip: [['수직', ['vert', 'kvert', 'rvg', 'barrel']], ['경사 · 기타', ['none', 'angle', 'afg', 'stop']]],
  mag: [['기본 장탄', ['std', 'pmag', 'stanag', 'm20', 'bake', 'k12m', 'sad']], ['대용량', ['ext', 'drum', 'k60', 'kdrum', 'gext']]],
  laser: [['레이저', ['none', 'laser', 'mini', 'dual']], ['라이트', ['light', 'lamp', 'plamp', 'combo', 'pcom']]],
  stock: [['신축 · 접이식', ['std', 'slim', 'ctr', 'm4s', 'pdw', 'k74s', 'ktel', 'kzh', 'ktac', 'ktri']], ['고정 · 정밀', ['dd', 'sopmod', 'prs', 'kfix']]],
};
// 추천 조합: 부위마다 앞에서부터 이 총에 맞는 첫 부품을 단다
const REC = [
  { id: 'cqb', n: '근접', d: '빠른 조준과 가벼운 몸', m: { optic: ['micro', 'reddot', 'rmr'], muzzle: ['cage', 'std'], hg: ['mlok', 'slimr', 'kr2', 'std'], cover: ['crail', 'std'], grip: ['angle', 'none'], pgrip: ['thin', 'kgsu', 'std'], stock: ['slim', 'ktel', 'std'], mag: ['pmag', 'k12m', 'sad', 'std'], laser: ['combo', 'pcom', 'laser'], brl: ['short', 'std'], trig: ['flat', 'std'] } },
  { id: 'quiet', n: '조용히', d: '소음을 가장 낮게', m: { optic: ['holo', 'rmr'], muzzle: ['salvo', 'kpbs', 'ins', 'supp', 'std'], hg: ['slimr', 'kr2', 'std'], cover: ['crail', 'std'], grip: ['rvg', 'none'], pgrip: ['tac', 'kgtx', 'std'], stock: ['sopmod', 'ktel', 'std'], mag: ['pmag', 'k12m', 'sad', 'std'], laser: ['dual', 'laser', 'none'], trig: ['two', 'std'], gas: ['sup', 'std'] } },
  { id: 'far', n: '장거리', d: '사거리와 정확도 우선', m: { optic: ['lpvo', 'rmr'], muzzle: ['chm', 'comp', 'std'], hg: ['ris', 'kr3', 'std'], cover: ['crail', 'std'], grip: ['kvert', 'none'], pgrip: ['tac', 'kgup', 'std'], stock: ['prs', 'kfix', 'std'], mag: ['pmag', 'bake', 'std'], laser: ['laser', 'none'], brl: ['long', 'std'], trig: ['two', 'comb', 'std'], gas: ['low', 'std'] } },
];
const isCol = (k) => k === 'color' || k === 'pcolor';
const keepCol = (md) => { const r = { color: md.color, pcolor: md.pcolor }; if (md.cols) r.cols = { ...md.cols }; return r; };
export function recMods(wid, id, md = DEF_MODS) { const R = REC.find((r) => r.id === id), out = { ...DEF_MODS, ...keepCol(md) }; for (const s of slotsFor(wid)) { if (isCol(s.k)) continue; const p = (R.m[s.k] || []).find((x) => s.opts.some((o) => o.id === x)); if (p) out[s.k] = p; } return modsOf({ mods: { [wid]: out } }, wid); }
const plain = (md, wid) => modsOf({ mods: { [wid]: keepCol(md) } }, wid);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const same = (a, b, wid) => slotsFor(wid).every((s) => isCol(s.k) || a[s.k] === b[s.k]);
const partN = (md, wid) => { const z = plain(md, wid); return slotsFor(wid).filter((s) => !isCol(s.k) && md[s.k] !== z[s.k]).length; };

const STDIM = { mk18: { hgstd: 'ris', gstd: 'dd', sstd: 'sdd', mstd: 'mmk' }, hk416: { hgstd: 'quad', gstd: 'ghk', sstd: 'sslim', mstd: 'pmag' }, marsl: { gstd: 'glmt', sstd: 'ssop', mstd: 'mlmt' }, ak74m: { hgstd: 'kpol', gstd: 'kg74', sstd: 'k74s', mstd: 'kpmag', cstd: 'cv74', fh: 'mz74' }, ak105: { hgstd: 'kr1', gstd: 'kgtx', sstd: 'ktel', mstd: 'kpmag', fh: 'mz105' }, ak12: { gstd: 'kg12', sstd: 'ktac', mstd: 'k12m', fh: 'mz12' }, aksu: { gstd: 'kgsu', sstd: 'kzh', mstd: 'kpmag', fh: 'bst' }, g19: { mbusr: 'std' } }; for (const k of ['ak74m', 'ak105', 'aksu', 'm1014', 'mpx', 'mp7', 'm870']) (STDIM[k] = STDIM[k] || {}).mbusr = 'std';
const pim = (x, wid, k) => { const n = (STDIM[wid] || {})[x.im] || ({ pmag40: 'pmag' })[x.im] || x.im; return n && !/std$|^fh$/.test(n) ? `<img src="assets/ui/p_${n}.webp" alt="" draggable="false">` : `<span class="noi">${ic(k)}</span>`; };
const SW = [['black', '흑색'], ['tan', '사막색'], ['od', '국방 녹색'], ['gray', '회색'], ['camo', '위장']];
// 이 총에서 따로 칠할 수 있는 부위 (몸통과 한 덩어리인 부위는 뺀다)
const paintable = (wid, md) => { const own = FAM[wid] === 'ar' || isAk(wid), ak = isAk(wid); return SLOTS.filter((s) => { const v = md[s.k], fit = slotsFor(wid).some((x) => x.k === s.k); if (s.k === 'optic') return fit && v !== 'iron' || (wid === 'ak12' || FAM[wid] === 'ar') && v === 'iron'; if (s.k === 'laser') return fit && v !== 'none'; if (s.k === 'grip') return fit && v !== 'none'; if (s.k === 'muzzle') return fit && (ak || v !== 'std'); if (s.k === 'cover') return ak; if (s.k === 'hg') return own && (fit || ak); return (s.k === 'pgrip' || s.k === 'stock' || s.k === 'mag') && own; }); };

export function gunsmith(C) { // C: { el, save, sel(), nav(), prev(), himg, wimg, hooks, change(), draw() }
  const { el, save, hooks } = C; let gpi = false, slot = null, bad = false, pvT = 0, pvOn = null;
  const op = () => save.ops[C.sel()], wid = () => (gpi ? 'g19' : op().weapon), mods = () => modsOf(op(), wid());
  const builds = (w) => { const B = save.builds || (save.builds = {}); if (!Array.isArray(B[w])) B[w] = [null, null, null]; return B[w]; };
  const sync = (open, md) => hooks.gunView && hooks.gunView(open, wid(), md || mods(), slot);
  const set = (md) => { const o = op(), w = wid(); o.mods = o.mods || {}; o.mods[w] = md; sync(true); if (!gpi && hooks.gun) hooks.gun(C.sel(), o.weapon, modsOf(o, o.weapon)); C.change(); };
  const live = (md) => applyMods(WEAPONS[wid()], md);
  // ───── 능력치 표: 평소엔 순정과, 카드에 마우스를 올리면 지금 조합과 견준다 ─────
  const table = (md, ref, note) => { const a = live(md), b = live(ref); return `<div class="gsh"><b>능력치</b><span>${note}</span></div>` + STATS.map((s) => { const x = s.g(a), y = s.g(b), d = Math.round((x - y) * 10) / 10, g = s.lo ? d < 0 : d > 0, fx = frac(s, x), fy = frac(s, y), lo = Math.min(fx, fy); return `<div class="gsr"><span>${s.n}</span><i class="g2"><i style="width:${(lo * 100).toFixed(1)}%"></i>${d ? `<i class="${g ? 'up' : 'dn'}" style="left:${(lo * 100).toFixed(1)}%;width:${Math.max(0.8, Math.abs(fx - fy) * 100).toFixed(1)}%"></i>` : ''}</i><b>${s.t ? s.t(a) : x}<small>${s.u}</small></b><em class="${d ? (g ? 'up' : 'dn') : ''}">${d ? signed(d) : ''}</em></div>`; }).join(''); };
  const stats = (md) => { const t = el.querySelector('.gsts'); if (!t) return; t.innerHTML = md ? table(md, mods(), '지금 조합과 비교') : table(mods(), plain(mods(), wid()), '순정과 비교'); t.classList.toggle('pv', !!md); };
  const fxs = (md, cur) => { const L = diffs(live(md), cur); return L.slice(0, 3).map(([s, d, g]) => `<i class="${g ? 'up' : 'dn'}">${s.s} ${signed(d)}${s.u}</i>`).join('') || '<i>변화 없음</i>'; };
  // ───── 오른쪽: 부품 카드 / 조합 / 색 ─────
  const swr = (lab, attr, cur, auto) => `<div class="gcr"><span>${lab}</span><div>${(auto ? [[auto[0], auto[1]]] : []).concat(SW).map(([c, n]) => `<button class="${cur === c ? 'on' : ''}" ${attr}="${c}" title="${n}" aria-label="${lab} ${n}"><i class="swc c-${c}"></i></button>`).join('')}</div></div>`;
  const partsHTML = (S, md, w) => {
    const cur = live(md), G = (KIND[S.k] || [['', null]]).map(([n, l]) => [n, l, []]); for (const x of S.opts) (G.find(([, l]) => !l || l.includes(x.id)) || G[G.length - 1])[2].push(x); const L = G.filter((g) => g[2].length);
    const card = (x) => { const on = md[S.k] === x.id; return `<button class="gpc${on ? ' on' : ''}" data-sk="${S.k}" data-sv="${x.id}">${pim(x, w, S.k)}<b>${x.name}</b><span class="gfx">${on ? '<i class="eq">장착 중</i>' : fxs({ ...md, [S.k]: x.id }, cur)}</span></button>`; };
    const no = whyList(S.k, w, S.opts);
    return `<div class="ph"><b>${S.name}<small>${S.opts.length}종</small></b><button class="gx" data-slot="">전체 보기</button></div><div class="gpl">${L.map(([n, , l]) => `${n && L.length > 1 ? `<div class="gkh">${n}<small>${l.length}</small></div>` : ''}<div class="gpg">${l.map(card).join('')}</div>`).join('')}
      ${no.length ? `<button class="gnf" data-nf="1">이 총에 맞지 않는 부품 ${no.length}종<u>${bad ? '접기' : '보기'}</u></button>${bad ? `<div class="gnl">${no.map(([x, y]) => `<div>${pim(x, '', S.k)}<span><b>${x.name}</b><small>${y}</small></span></div>`).join('')}</div>` : ''}` : ''}</div><p class="gdt">${desc(S.opts.find((x) => x.id === md[S.k]), S.k, w, md)}</p>`;
  };
  const desc = (x, k, w, md) => { let t = x && x.d || ''; if (k === 'optic' && w === 'ak74m' && x && x.id !== 'iron' && md.cover === 'std') t += ' · 측면 받침이 함께 달린다'; if (k === 'gas' && x && x.id === 'sup' && !live(md).sup) t += ' · 지금은 소음기가 없다'; return `<b>${x ? x.name : ''}</b>${t}`; };
  const colorHTML = (md, w) => { const P = paintable(w, md), pc = slotsFor(w).some((s) => s.k === 'pcolor'); return `<div class="ph"><b>색</b><button class="gx" data-slot="">전체 보기</button></div><div class="gpl"><div class="gkh">한꺼번에</div>${swr('총몸', 'data-c0', md.color)}${pc ? swr('부속', 'data-c1', md.pcolor, ['orig', '원래 색']) : ''}${P.length ? `<div class="gkh">부위별</div>${P.map((s) => swr(s.name, `data-k="${s.k}" data-c2`, (md.cols || {})[s.k] || 'auto', ['auto', '위 색을 따름'])).join('')}` : ''}</div><p class="gdt"><b>부위별 색</b>첫 칸을 고르면 위에서 정한 색을 따른다</p>`; };
  const setHTML = (md, w) => {
    const B = builds(w), z = plain(md, w), L = slotsFor(w).filter((s) => !isCol(s.k) && md[s.k] !== z[s.k]);
    return `<div class="ph"><b>조합</b><button class="gx" data-greset="1">순정으로 되돌리기</button></div><div class="gpl"><div class="gkh">추천 조합</div><div class="grc">${REC.map((r) => { const m = recMods(w, r.id, md); return `<button class="${same(m, md, w) ? 'on' : ''}" data-rec="${r.id}"><b>${r.n}</b><small>${r.d}</small></button>`; }).join('')}</div>
      <div class="gkh">내 조합<small>이 총에 3칸</small></div>${B.map((b, i) => (b ? `<div class="gbd${same(modsOf({ mods: { [w]: b.m } }, w), md, w) ? ' on' : ''}"><input class="gbn" maxlength="12" data-bi="${i}" value="${esc(b.n)}" aria-label="조합 이름" spellcheck="false"><small>부품 ${partN(modsOf({ mods: { [w]: b.m } }, w), w)}개</small><button data-bl="${i}">불러오기</button><button data-bs="${i}">덮어쓰기</button></div>` : `<div class="gbd no"><span>빈 칸 ${i + 1}</span><button data-bs="${i}">지금 조합 저장</button></div>`)).join('')}
      <div class="gkh">바꾼 부품<small>${L.length}</small></div>${L.length ? `<div class="glp">${L.map((s) => { const x = s.opts.find((q) => q.id === md[s.k]); return `<button data-slot="${s.k}">${pim(x, w, s.k)}<span><small>${s.name}</small>${x.name.replace(/-/g, '‑')}</span></button>`; }).join('')}</div>` : '<p class="nt">모두 순정이다. 총에서 바꿀 부위를 눌러 고른다.</p>'}</div>`;
  };
  // ───── 전체 화면 ─────
  const draw = () => {
    const o = op(), w = wid(), md = mods(), SL = slotsFor(w); if (slot && slot !== 'color' && !SL.some((s) => s.k === slot)) slot = null; const S = SL.find((s) => s.k === slot), keep = el.querySelector('.gvr .gpl'), sy = keep && keep.dataset.k === (slot || '') + w ? keep.scrollTop : 0, still = keep && keep.dataset.k === (slot || '') + w; pvOn = null; clearTimeout(pvT);
    const zz = plain(md, w), chip = (s) => { const x = s.opts.find((q) => q.id === md[s.k]) || s.opts[0]; return `<button class="gco${slot === s.k ? ' on' : ''}${md[s.k] !== zz[s.k] ? ' md' : ''}" data-slot="${s.k}" title="${x.name}">${pim(x, w, s.k)}<span>${SHORT[s.k] || s.name}</span></button>`; }, row = (l) => SL.filter((s) => l.includes(s.k)).sort((a, b) => l.indexOf(a.k) - l.indexOf(b.k)).map(chip).join('');
    el.innerHTML = `<div class="gv-drag"></div><svg class="gln"></svg>` + C.nav() + `
    <section class="pn left gvl"><div class="ph"><b>${o.name}<small>${o.role}</small></b></div><div class="gops">${save.ops.map((p, i) => `<button class="${i === C.sel() ? 'on' : ''}" data-op="${i}" data-tt="${p.name} · ${p.role}" aria-label="${p.name}">${C.himg(i)}<small>${p.name}</small></button>`).join('')}</div>
      <div class="gvw">${GUNS.map((id) => { const lk = w !== id && o.weapon !== id && o.lvl < (UNLOCK[id] || 0); return `<button class="${w === id ? 'on' : ''}${lk ? ' lock' : ''}" ${lk ? `disabled title="레벨 ${UNLOCK[id]}에 해금"` : `data-w="${id}"`}>${C.wimg(id)}<span>${gname(id)}</span>${lk ? `<em>레벨 ${UNLOCK[id]}</em>` : ''}</button>`; }).join('')}<button class="${gpi ? 'on' : ''}" data-pi="1">${C.wimg('g19')}<span>${WEAPONS.g19.name}</span></button></div>
      <h2>${WEAPONS[w].name}</h2><p class="gde">${WEAPONS[w].desc || ''}</p><div class="gsts"></div><p class="gde" style="margin-top:.75rem">도시 임무에서는 가방에서 고른 총을 쓴다</p></section>
    <div class="gcs top">${row(TOP)}</div><div class="gcs bot">${row(BOT)}<button class="gco${slot === 'color' ? ' on' : ''}${md.color !== 'black' || md.cols || md.pcolor !== 'orig' ? ' md' : ''}" data-slot="color"><span class="noi"><i class="swc c-${md.color}"></i></span><span>색</span></button></div>
    <section class="pn right gvr${still ? ' still' : ''}">${slot === 'color' ? colorHTML(md, w) : S ? partsHTML(S, md, w) : setHTML(md, w)}</section>
    <div class="gbar"><button data-go="${C.prev()}"><kbd>Esc</kbd>돌아가기</button><span>끌어서 돌리기 · 휠로 확대 · 부위를 눌러 고르기</span></div>`;
    const gl = el.querySelector('.gvr .gpl'); if (gl) { gl.dataset.k = (slot || '') + w; gl.scrollTop = sy; } stats(null); bind();
  };
  // ───── 미리 달아 보기 ─────
  const modsAt = (b) => { const d = b.dataset, md = mods(), w = wid(); if (d.sk) return { ...md, [d.sk]: d.sv }; if (d.rec) return recMods(w, d.rec, md); if (d.bl !== undefined) return modsOf({ mods: { [w]: builds(w)[+d.bl].m } }, w); if (d.greset) return plain(md, w); if (d.c0) return { ...md, color: d.c0 }; if (d.c1) return { ...md, pcolor: d.c1 }; if (d.c2) return tint(md, d.k, d.c2); return null; };
  const tint = (md, k, c) => { const cols = { ...(md.cols || {}) }; if (c === 'auto') delete cols[k]; else cols[k] = c; const r = { ...md, cols }; if (!Object.keys(cols).length) delete r.cols; return r; };
  const preview = (b) => {
    if (b === pvOn) return; const had = pvOn; pvOn = b; clearTimeout(pvT); const md = b && modsAt(b), w = wid();
    if (md) { stats(md); const t = el.querySelector('.gdt'), d = b.dataset; if (t && d.sk) { const s = slotsFor(w).find((x) => x.k === d.sk); t.innerHTML = desc(s.opts.find((x) => x.id === d.sv), d.sk, w, md); } pvT = setTimeout(() => sync(true, md), 90); }
    else if (had) { stats(null); const t = el.querySelector('.gdt'), s = slot && slotsFor(w).find((x) => x.k === slot); if (t && s) t.innerHTML = desc(s.opts.find((x) => x.id === mods()[slot]), slot, w, mods()); pvT = setTimeout(() => sync(true), 90); }
  };
  const PV = '[data-sk],[data-rec],[data-bl],[data-greset],[data-c0],[data-c1],[data-c2]';
  function bind() {
    const R = el.querySelector('.gvr'); R.onpointermove = (e) => preview(e.target.closest(PV)); R.onpointerleave = () => preview(null);
    for (const q of el.querySelectorAll('.gbn')) { q.onkeydown = (e) => { e.stopPropagation(); if (e.code === 'Enter' || e.code === 'Escape' || e.code === 'NumpadEnter') q.blur(); }; q.onchange = (e) => { e.stopPropagation(); const b = builds(wid())[+q.dataset.bi]; if (b) { b.n = q.value.trim().slice(0, 12) || `조합 ${+q.dataset.bi + 1}`; q.value = b.n; C.change(); } }; }
    const dz = el.querySelector('.gv-drag'), chips = [...el.querySelectorAll('.gco')], ln = el.querySelector('.gln'), co = chips.filter((c) => c.dataset.slot !== 'color'), ks = co.map((c) => c.dataset.slot); let px = null, py = 0, mv = 0, ht = 0, hk = null;
    const hot = (k) => { if (k === hk) return; hk = k; dz.classList.toggle('hot', !!k); for (const c of chips) c.classList.toggle('hot', c.dataset.slot === k); };
    dz.onpointerdown = (e) => { if (e.button) return; px = e.clientX; py = e.clientY; mv = 0; dz.setPointerCapture(e.pointerId); };
    dz.onpointermove = (e) => { if (px == null) { const t = performance.now(); if (t - ht > 70) { ht = t; hot(hooks.gunPick ? hooks.gunPick(e.clientX, e.clientY, ks) : null); } return; } mv += Math.abs(e.clientX - px) + Math.abs(e.clientY - py); hooks.gunDrag && hooks.gunDrag(e.clientX - px, e.clientY - py); px = e.clientX; py = e.clientY; };
    dz.onpointerup = (e) => { const was = px != null; px = null; if (!was || mv > 5 || !hooks.gunPick) return; const k = hooks.gunPick(e.clientX, e.clientY, ks); if (k && k !== slot) { pickSlot(k); C.draw(); } }; dz.onpointercancel = () => { px = null; }; dz.onpointerleave = () => hot(null);
    dz.onwheel = (e) => { hooks.gunZoom && hooks.gunZoom(e.deltaY); };
    // 안내선: 총이 돌면 따라간다
    const tick = () => { if (!ln.isConnected) return; const A = hooks.anchors && hooks.anchors(ks); if (A) ln.innerHTML = co.map((c, i) => { const p = A[ks[i]]; if (!p) return ''; const r = c.getBoundingClientRect(), t = r.top < innerHeight / 2, x = r.left + r.width / 2, y = t ? r.bottom : r.top, my = y + (t ? 14 : -14), on = slot === ks[i] ? 'on' : hk === ks[i] || c.matches(':hover') ? 'hot' : ''; return `<path class="${on}" d="M${x} ${y}V${my}L${p[0].toFixed(1)} ${p[1].toFixed(1)}"/><circle class="${on}" cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${on ? 4.5 : 3}"/>`; }).join(''); requestAnimationFrame(tick); }; tick();
  }
  const pickSlot = (k) => { slot = k && slot !== k ? k : null; bad = false; sync(true); sfx.click && sfx.click(); };
  // ───── 누름 처리: 이 화면 일이면 true ─────
  const click = (d) => {
    const w = wid();
    if (d.slot !== undefined) { pickSlot(d.slot || null); C.draw(); return true; }
    if (d.nf) { bad = !bad; sfx.click(); C.draw(); return true; }
    if (d.pi) { if (!gpi) { gpi = true; slot = null; sfx.foley('draw', 'g19', 0.7); sync(true); } C.draw(); return true; }
    if (d.bs !== undefined) { const B = builds(w), i = +d.bs, md = mods(); B[i] = { n: B[i] ? B[i].n : `조합 ${i + 1}`, m: md }; sfx.confirm(); C.change(); C.draw(); return true; }
    const b = d.sk || d.rec || d.bl !== undefined || d.greset || d.c0 || d.c1 || d.c2 ? modsAt({ dataset: d }) : null; if (!b) return false;
    if (d.sk && mods()[d.sk] === d.sv) { sfx.click(); return true; } if (d.sk) sfx.attach(d.sk, d.sv, mods()[d.sk]); else if (d.greset) sfx.attach('hg', 'none', 'std'); else sfx.attach(d.c0 || d.c1 || d.c2 ? 'color' : 'hg'); set(b); C.draw(); return true;
  };
  return { draw, click, sync: (open) => { if (!open) { clearTimeout(pvT); pvOn = null; slot = null; } sync(open); }, primary: () => { gpi = false; }, esc: () => { if (!slot) return false; slot = null; sync(true); C.draw(); return true; } };
}
// 맞지 않는 부품과 그 이유
function whyList(k, wid, ok) { return SLOTS.find((s) => s.k === k).opts.filter((o) => !ok.includes(o)).map((o) => [o, whyNot(k, o, wid, (w) => gname(w))]).filter(([, y]) => y); }
