// HUD · 메뉴 · 결과 화면 (DOM)
import { lookOf, lookRows } from './looks.js';
import { pic } from './doll.js';
import { GFX, setGfx, setFlash, setView } from './post.js';
import { getRumble, setRumble } from './rumble.js';
import { UI as SC, applyScale, cvDpr, cvFont } from './scale.js';
import { NV, setPhos } from './nvg.js';
import { getVolume, setVolume, getMusicVol, setMusicVol, getVoiceVol, setVoiceVol, getRadioNoise, setRadioNoise, getChatter, setChatter, voice, sfx } from './audio.js';
import { WEAPONS, ARMORS, PRIMARIES, ROLE_PERK, ROLES, squadOf, squadLimit, squadToggle, UNLOCK, xpNeed, resetSave } from './data.js';
import { modsOf } from './gunmods.js';
import { gunsmith } from './gunsmith.js';
import { ic } from './icons.js';
import { RW } from './reward.js';
import { camp, picked, pointsLeft, supportOf, toggleSupport, injured, treat, leadTo } from './camp.js';
import { player } from './replay.js';
import './ui.css';
import { miniMarks } from './marks.js';
import { miniTown, miniPlan, arrow } from './opmap.js';
import { opsMapHTML, opsMap, opThumb, miniOps } from './opsmap.js';
import { retHit } from './reticle.js';
import { gradeTag, gradeBox, gradeRow } from './names.js';
import { CMD, DOWN, shown } from './words.js';
import './ui2.css';
const UI = 'assets/ui/', wimg = (id) => `<img src="${UI}w_${id}.webp" alt="" draggable="false">`, oimg = (i) => `<img data-pt="op${i}" src="${pic('op', i)}" alt="" draggable="false">`, himg = (i) => `<img data-pt="hd${i}" src="${pic('hd', i)}" alt="" draggable="false">`;
const $ = (s) => document.querySelector(s);
// 미니맵 배율: + - 키(숫자판도). 도시는 플레이어 둘레 넓이, 작전은 전체 보기에서 확대. 고른 배율은 기억한다
const MZ = { fd: [0.6, 0.78, 1, 1.4, 2], ms: [1, 1.5, 2.2, 3], k: { fd: 2, ms: 0 }, on: '' }; try { Object.assign(MZ.k, JSON.parse(localStorage.getItem('tier1cqb.mz') || '{}')); } catch (e) { /* */ }
export function miniZoom(d) { const L = MZ[MZ.on], k = L && Math.max(0, Math.min(L.length - 1, MZ.k[MZ.on] + d)); if (!L) return; const e = $('#mzl'); if (k !== MZ.k[MZ.on]) { MZ.k[MZ.on] = k; sfx.click(); try { localStorage.setItem('tier1cqb.mz', JSON.stringify(MZ.k)); } catch (x) { /* */ } } e.innerHTML = `<i${k === 0 ? ' class="no"' : ''}>−</i>${L.map((q, i) => `<u class="${i === k ? 'on' : ''}"></u>`).join('')}<i${k === L.length - 1 ? ' class="no"' : ''}>+</i>`; e.classList.add('on'); clearTimeout(e._t); e._t = setTimeout(() => e.classList.remove('on'), 1400); }
addEventListener('keydown', (e) => { const d = /^(Equal|NumpadAdd)$/.test(e.code) ? 1 : /^(Minus|NumpadSubtract)$/.test(e.code) ? -1 : 0; if (!d || e.ctrlKey || e.metaKey || e.altKey || /INPUT|TEXTAREA/.test(e.target.tagName) || bnHid()) return; miniZoom(d); });
// 조작표: 설정 화면과 일시 정지 창이 함께 쓴다
const KEYS = [['WASD', '이동'], ['마우스', '조준 · 사격'], ['우클릭', '멀리 보기'], ['휠', '줌'], ['휠 누르고 끌기', '카메라 회전 · 기울기'], ['휠 두 번 누르기', '카메라 원래대로'], ['Shift', '질주'], ['Space', '앉기 · 엄폐'], ['Space 길게', '엎드리기'], ['R', '재장전'], ['Q', '무기 교체'], ['F', '상호작용'], ['V', '투항 권고'], ['G', '섬광탄 (누르면 조준, 떼면 투척)'], ['T', '수류탄 (도시 · 좀비)'], ['우클릭', '투척 취소'], ['H', '구급 키트 (나 · 옆 대원)'], ['Z', '진통제'], ['N', '야간 투시경'], ['E', '전술 라이트 켜기 · 끄기'], ['B', '레이저 켜기 · 끄기'], ['X', '대기 · 집결'], ['C', '팀 이동 (누르고 있으면 명령판)'], ['5', '문 밑 미러'], ['6 ~ 0', '단축칸 (가방에서 물건을 끌어 등록)'], ['C 길게 → 장비', '드론 · 정찰 로봇 고르기'], ['드론 조종', 'WASD 이동 · 마우스 방향 · 휠 높이'], ['오른쪽 누르기', '드론 조종 끝내기'], ['1~4', '문 앞 분대 지시'], ['I · Tab', '가방 (도시)'], ['M', '지도 (도시)'], ['K', '드론 화면 창 켜기 · 끄기'], ['+ −', '미니맵 확대 · 축소'], ['Esc', '일시 정지']], keysHTML = () => KEYS.map(([k, d]) => `<div><kbd>${k}</kbd>${d}</div>`).join('');
// 가운데 큰 글자는 덮어쓰지 않고 차례로 보여 준다. p: 2 의뢰·사건 결과(먼저) · 3 작전 끝(바로). d: 보이는 시간, m: 뒤에 기다리는 글이 있어도 지키는 시간
const BN = { q: [], cur: null, t: 0, gap: 0, last: 0, iv: 0 }, bnHid = () => { const c = $('#hud').classList; return c.contains('bagon') || c.contains('hqon') || c.contains('eod') || $('#hud').style.display === 'none' || $('#pause').style.display === 'flex' || c.contains('ldr') || !!document.querySelector('.story:not(.off)'); };
const bnParts = () => { const b = $('#banner'); if (!b.firstChild) b.innerHTML = '<div class="bb"></div><div class="nb"></div>'; return [b, b.firstChild, b.lastChild]; };
function bnShow(o) {
  const [b, a, n] = bnParts(), R = o.rew; BN.cur = o; BN.t = 0; o.g0 = hud.clock(); RW.clear(1);
  if (!R || !hud.war) { const h = $('#hint'); if (h.classList.contains('on')) { h._w = h.textContent; h.classList.remove('on'); } $('#plt').classList.remove('on'); } // 위쪽 가운데는 한 번에 하나: 안내는 기다렸다 나온다
  if (R) { b.classList.add('on'); a.className = 'bb rwh on'; o.sh = Math.max(hud.shot, o.g0 + 0.5); RW.show(a, o.big, R, hud.war, (h) => { n.style.top = `calc(6.625rem - 20vh + ${h}px)`; }); return; } // 보상은 reward.js 가 차례로 보여 준다
  a.innerHTML = `<h2>${o.big}</h2>` + (o.small ? `<p>${o.small}</p>` : ''); a.className = 'bb on'; b.classList.add('on'); n.style.top = a.offsetTop + a.offsetHeight + 8 + 'px';
}
// 완료 판이 떠 있는 동안 도움말은 기다렸다가 나온다. 싸움 때문에 줄인 판이 못 보여 준 다음 할 일도 여기로
const bnHint = (lv) => { const h = $('#hint'), t = [h._w, lv && lv.replace(/<\/b><small>/g, ' · ').replace(/<[^>]+>/g, '')].filter(Boolean).join(' · '); h._w = ''; if (t) hud.hint(t); };
const bnOff = () => { const [b, a, n] = bnParts(), c = BN.cur, cut = RW.cut; a.classList.remove('on'); b.classList.remove('on'); n.style.top = ''; BN.cur = null; RW.off(); bnHint(cut && c && c.rew && c.rew.lv); };
// 가방 따위에 가려진 동안에도 게임은 흐른다: 예사 글은 게임 시간으로 재서 제때 지우고, 의뢰·사건 결과는 남겨 둔다
function bnTick() {
  const now = performance.now(), dt = Math.min(0.4, (now - BN.last) / 1000); BN.last = now; const c = BN.cur, w = BN.q[0], hid = bnHid(); RW.pause(hid); if (hid) { if (c && !c.p && hud.clock() - c.g0 > c.d) bnOff(); return; }
  if (c && c.rew) { if (hud.shot > c.sh && !RW.cut) { RW.quick(); bnHint(); } RW.rush(w && w.rew); if (RW.done) { bnOff(); BN.gap = 0.4; } return; }
  if (c) { BN.t += dt; if (BN.t >= c.d || (w && BN.t >= (w.rew ? 0.2 : w.p > c.p ? 1.1 : c.m))) { bnOff(); BN.gap = 0.35; } return; }
  if ((BN.gap -= dt) > 0) return; while (BN.q.length) { const o = BN.q.shift(); if (o.p || hud.clock() - o.g < 9) { bnShow(o); return; } }
  clearInterval(BN.iv); BN.iv = 0;
}
const bnClear = () => { RW.clear(); $('#hint')._w = ''; BN.q.length = 0; BN.cur = null; BN.gap = 0; const [b, a, n] = bnParts(); b.classList.remove('on'); a.classList.remove('on'); n.classList.remove('on'); n.style.top = ''; };

// 자세 그림: 서기 · 앉기 · 엎드리기
const STN = ['<circle cx="12" cy="4" r="2.2"/><path d="M12 7.5v7M12 9l5 2.2M12 14.5l-3 7M12 14.5l3 7"/>', '<circle cx="11" cy="7" r="2.2"/><path d="M11 10.5l-1 5.5M11 12l6 1.4M10 16l5.5.6V21.5M10 16l-1.6 5.5H4.5"/>', '<circle cx="17" cy="13" r="2.2"/><path d="M14.4 15.4L8 18.4 2 19.6M14.4 15.4l2 4 5-.6"/>'];
// 일시 정지 창 안에서 음량 자리와 조작표를 바꿔 보여 준다
function pauseKeys(v) { const p = $('#pause .pp'), k = $('#pk'); p.classList.toggle('kv', v); if (v && !k.firstChild) k.innerHTML = keysHTML(); $('[data-p=keys]').textContent = v ? '소리 설정' : '조작'; }
export const hud = {
  onCmd: null,
  show(v) { $('#hud').style.display = v ? 'block' : 'none'; hud._pk = ''; bnClear(); if (v) RW.load(); if (v) { $('#radio').innerHTML = ''; hud._rq = null; hud.fight = false; hud._seen = new Set(); hud.over(false); hud.leader(null); hud.clk(null); hud.low(false); } },
  objective(html) { const o = $('#obj'); if (o._h !== html) { o._h = html; o.innerHTML = html.replace(/<em>(?=[가-힣])/g, '<em class="k">'); } },
  // 무전: 평온할 때 세 줄, 교전 중 두 줄. 대원은 카드와 같은 번호와 이름. 이야기 인물의 말은 오래 두고, 도시에서 교전 중이면 끝난 뒤에 보인다
  radio(who, msg) {
    const sq = typeof who === 'object', o = { h: sq ? `<i>${who.n}</i><b>${who.name}</b>` : `<b>${who}</b>`, t: shown(msg), sq, ms: sq ? 4500 : Math.max(4500, 2200 + msg.length * 110) };
    if (!sq && hud.fight && hud.city) { const Q = hud._rq || (hud._rq = []); if (!Q.some((q) => q.t === o.t)) Q.push(o); if (Q.length > 4) Q.shift(); return; } hud.say(o);
  },
  say(o) {
    const r = $('#radio'), L = () => [...r.children].filter((d) => !d._x), off = (d) => { if (d._x) return; d._x = 1; d.classList.add('out'); setTimeout(() => d.remove(), 300); }, life = (d) => { clearTimeout(d._tm); d._tm = setTimeout(() => off(d), o.ms); };
    const same = L().find((d) => d._t === o.t); if (same) { life(same); return; } const d = document.createElement('div'); d._t = o.t; d._sq = o.sq; d.innerHTML = `${o.h} ${o.t}`; r.appendChild(d); life(d); hud.trim();
  },
  trim() { const r = $('#radio'), L = [...r.children].filter((d) => !d._x), n = hud.fight ? 2 : 3; while (L.length > n) { let i = L.findIndex((d) => d._sq); if (i < 0 || i === L.length - 1) i = 0; L.splice(i, 1)[0].remove(); } },
  // 교전 중인지. 달라질 때 무전 줄 수와 안내를 정리하고, 끝나면 미뤄 둔 이야기 무전을 하나씩 보인다
  fight: false, setFight(v, city) {
    hud.city = city; if (hud.fight !== v) { hud.fight = v; hud.trim(); if (v) { const h = $('#hint'); if (h._lo) h.classList.remove('on'); $('#plt').classList.remove('on'); } }
    const Q = hud._rq; if (!v && Q && Q.length && performance.now() > (hud._rt || 0)) { const o = Q.shift(); hud._rt = performance.now() + Math.min(3500, o.ms * 0.6); hud.say(o); }
  },
  over(v) { if (hud._ov === v) return; hud._ov = v; $('#hud').classList.toggle('over', v); if (v) { $('#hint').classList.remove('on'); $('#hint')._w = ''; hud.leader(null); hud.clk(null); } }, // 판이 끝나면 명령 줄과 안내를 거둔다
  low(v, hp) { if (hud._lw !== v) { hud._lw = v; $('#hud').classList.toggle('low', v); } const n = v && hp ? Math.ceil(hp) : 0; if (n && hud._lh !== n) $('#hud').dataset.hp = hud._lh = n; }, // 내 체력이 바닥: 가장자리에 옅은 붉은 테(고정)
  leader(t) { // 내가 쓰러진 동안 위쪽 가운데를 혼자 쓴다
    if (hud._ld === t) return; hud._ld = t; let e = $('#ldn'); if (!e) { e = document.createElement('div'); e.id = 'ldn'; $('#hud').appendChild(e); } $('#hud').classList.toggle('ldr', t != null); if (t != null) { e.innerHTML = `<b>리더 쓰러짐</b><span>${t}</span>`; $('#hint').classList.remove('on'); $('#hint')._w = ''; }
  },
  clk(t) { // 폭발물 남은 시간: 나침반 아래 가운데 한 곳에만
    const s = t == null ? null : Math.max(0, Math.floor(t)); if (hud._ck === s) return; hud._ck = s; let e = $('#clk'); if (!e) { e = document.createElement('div'); e.id = 'clk'; e.innerHTML = '<span>폭발까지</span><b></b>'; $('#hud').appendChild(e); } $('#hud').classList.toggle('ck', s != null); if (s == null) return;
    e.className = s < 30 ? 'r' : s < 120 ? 'y' : ''; e.lastChild.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  },
  tags(list) {
    const box = $('#tags'); while (box.children.length < list.length) { const d = document.createElement('div'); d.className = 'tag'; d.innerHTML = '<span><b></b><em></em></span><div class="h"><i></i></div><div class="a"><i></i></div>'; box.appendChild(d); }
    const put = []; [...list.keys()].sort((p, q) => list[q].y - list[p].y).forEach((i) => { const o = list[i], d = box.children[i], c = d._c || (d._c = {}); let y = o.y; for (let k = 0; k < put.length; k++) for (const q of put) if (Math.abs(q.x - o.x) < 78 * SC.u && Math.abs(q.y - y) < 31 * SC.u) y = q.y - 31 * SC.u; put.push({ x: o.x, y }); c.off = (c.off || 0) + (y - o.y - (c.off || 0)) * 0.18; }); // 겹치면 위로 비켜선다
    hud._tg = list.map((o, i) => { const y = o.y + (box.children[i]._c.off || 0), w = 44 * SC.u; return [o.x - w, y - 36 * SC.u, o.x + w, y + 2]; });
    list.forEach((o, i) => { const d = box.children[i], c = d._c; d.style.transform = `translate(${Math.round(o.x)}px,${Math.round(o.y + c.off)}px) translate(-50%,-100%)`;
      const key = o.name + '|' + o.n + '|' + (o.hp * 50 | 0) + '|' + (o.ar * 25 | 0) + '|' + o.down + '|' + o.me; if (c.key === key) return; c.key = key;
      d.className = 'tag' + (o.me ? ' me' : '') + (o.down ? ' down' : o.hp < 0.35 ? ' low' : ''); d.querySelector('b').textContent = o.n; d.querySelector('em').textContent = o.name; d.querySelector('.h i').style.width = o.hp * 100 + '%'; d.querySelector('.a i').style.width = o.ar * 100 + '%'; });
    for (let i = list.length; i < box.children.length; i++) box.children[i].style.transform = 'translate(-999px,-999px)';
  },
  compass(deg) { // 상단 나침반: 3px/도, 15도 눈금
    const c = $('#cmp .cs'); if (!c) return;
    if (!c._b) { c._b = 1; const N = { 0: '북', 45: '북동', 90: '동', 135: '남동', 180: '남', 225: '남서', 270: '서', 315: '북서' }; let h = '';
      for (let d = -360; d <= 720; d += 15) { const x = d * 0.1875, a = ((d % 360) + 360) % 360; h += N[a] ? `<span class="${a % 90 ? '' : 'c'}${a === 0 ? ' n' : ''}" style="left:${x}rem">${N[a]}</span><s class="l" style="left:${x}rem"></s>` : `<s style="left:${x}rem"></s>`; } c.innerHTML = h; }
    c.style.transform = `translateX(${13.125 - (((deg % 360) + 360) % 360) * 0.1875}rem)`;
  },
  threats(list) { // 화면 밖 적 방향 화살표 (풀링)
    const box = $('#thr'); while (box.children.length < list.length) { const d = document.createElement('div'); d.className = 'thr'; d.innerHTML = '<i></i><b></b>'; box.appendChild(d); }
    list.forEach((o, i) => { const d = box.children[i]; d.style.transform = `translate(${Math.round(o.x)}px,${Math.round(o.y)}px)`; d.firstChild.style.transform = `translate(-50%,-50%) rotate(${o.a}rad)`;
      const cls = 'thr' + (o.dr ? ' dr' : '') + (o.fire ? ' fire' : o.hot ? ' hot' : ''); if (d.className !== cls) d.className = cls; const t = (o.dr ? o.dr + ' 드론 ' : '') + o.d + 'm' + (o.n > 1 ? ' ×' + o.n : ''); if (d.lastChild.textContent !== t) d.lastChild.textContent = t; });
    for (let i = list.length; i < box.children.length; i++) box.children[i].style.transform = 'translate(-999px,-999px)';
  },
  squad(list) { // 한 번만 만들고 바뀐 값만 갱신 (이미지 재생성 방지)
    const box = $('#squad'); if (box.children.length !== list.length) { box.innerHTML = list.map((o, i) => `<div class="card">${himg(o.img ?? i)}<u>${i + 1}</u><div class="top"><b></b><em></em></div><div class="st"></div><div class="hb"><i></i></div><div class="ab"><i></i></div></div>`).join(''); [...box.children].forEach((d) => { d._q = ['.top b', '.top em', '.st', '.hb i', '.ab i'].map((q) => d.querySelector(q)); }); box.className = list.length > 4 ? 'many' : ''; }
    list.forEach((o, i) => { const d = box.children[i], st = o.down ? o.help || DOWN : o.help === 'H' ? '<kbd>H</kbd>구급 키트' : o.help || `${o.role}${o.status ? ' · ' + o.status : ''}`, key = [o.name, o.hpN, (o.hp * 100) | 0, (o.ar * 50) | 0, st, o.me].join('|'); if (d._k === key) return; d._k = key;
      const [n, h, t, a, b] = d._q; n.textContent = o.name || o.call; h.textContent = o.down ? '0' : o.hpN; t.innerHTML = st; a.style.width = o.hp * 100 + '%'; b.style.width = o.ar * 100 + '%'; d.className = 'card' + (o.me ? ' me' : '') + (o.down ? ' down' : o.hp < 0.35 ? ' low' : ''); });
  },
  weapon(o) { // 총 실루엣 · 잔탄 · 탄환 눈금 · 장비
    const el = $('#weapon'), key = Object.values(o).join('|'); if (el._k === key) return; el._k = key; const hg = o.hg && o.hg.split(','); if (hg) { if (el._id !== hg[0]) { el._id = hg[0]; el.innerHTML = `<img class="wi" src="${UI}i_${hg[0]}.webp" alt="" style="object-fit:contain"><span class="wn"></span><span class="am"></span><div class="rd"></div><div class="gr"><div class="qkr"></div><div class="tcr"></div></div>`; } } else if (el._id !== o.id) { el._id = o.id; el._pic = o.pic; el.innerHTML = `<img class="wi" src="${o.pic || `${UI}w_${o.id}.webp`}" alt=""><span class="wn"></span><span class="am"></span><div class="rd"></div><div class="gr"><div class="qkr"></div><div class="tcr"></div></div>`; }
    if (!hg && o.pic && o.pic !== el._pic && !o.pic.includes('#')) { el._pic = o.pic; el.querySelector('.wi').src = o.pic; } // 새 그림이 다 찍힐 때까지는 앞 그림을 둔다
    el.querySelector('.wn').textContent = o.name; const am = el.querySelector('.am'); am.className = 'am' + (o.reload ? ' rl' : o.ammo <= o.mag * 0.25 ? ' lo' : ''); am.innerHTML = o.reload ? '재장전' : `${o.ammo}<small><u>탄창</u>${o.mags}</small>`; if (hg) { am.className = 'am' + (hg[2] < 25 ? ' lo' : ''); am.innerHTML = `<small><u>배터리</u></small>${hg[2]}<small>%</small>`; el.querySelector('.wn').textContent = hg[1]; }
    const n = Math.min(o.mag, 45); el.querySelector('.rd').innerHTML = hg ? '' : Array.from({ length: n }, (_, i) => `<i${i < n - Math.round((o.reload ? 0 : o.ammo) / o.mag * n) ? ' class="x"' : ''}></i>`).join('');
    el.querySelector('.tcr').innerHTML = `<span class="tac${o.lt ? ' on' : ''}">${ic('tlight')}라이트<kbd>E</kbd></span>${o.lz < 0 ? '' : `<span class="tac lz${o.lz ? ' on' : ''}">${ic('tlaser')}레이저<kbd>B</kbd></span>`}<span class="nv${o.nv ? ' on' : ''}">${ic('nvg')}야간 투시경<kbd>N</kbd></span>`;
    let s = $('#stance'); if (!s) { s = document.createElement('div'); s.id = 'stance'; el.parentNode.insertBefore(s, el.nextSibling); } const sk = o.st + '|' + o.ex; if (s._k !== sk) { s._k = sk; s.className = 'x' + (o.ex || 0); s.innerHTML = '<b>자세</b>' + STN.map((d, i) => `<i class="${i === o.st ? 'on' : ''}"><svg viewBox="0 0 24 24">${d}</svg><u>${['서기', '앉기', '엎드리기'][i]}</u></i>`).join('') + `<kbd>Space</kbd>${o.ex ? `<em>${['', '은폐', '들킬 위험', '발각', '엄폐'][o.ex]}</em>` : ''}`; }
  },
  perk(o) { // 강화 선택: 문 명령 줄 자리를 함께 쓴다
    const el = $('#door'), k = o ? o.map((p) => p.id).join() : ''; if ((hud._pk || '') === k) return; hud._pk = k; el.dataset.k = ''; if (!o) { el.style.display = 'none'; return; }
    el.style.display = 'flex'; el.innerHTML = '<span class="ttl">강화 선택</span>' + o.map((p, i) => `<button data-c="${i + 1}"><kbd>${i + 1}</kbd><b>${p.n}</b><small>${p.d}</small></button>`).join('');
  },
  // 문 줄. chip: F 하나짜리 칩, f: 지금 F 가 이 문에 먹는가
  door(d) {
    if (hud._pk) return; const el = $('#door'); if (!d) { if (el.style.display !== 'none') el.style.display = 'none'; return; }
    el.style.display = 'flex'; const key = d.chip ? 'c' + d.chip + (d.lk ? d.charges : '') : `${d.f}${d.locked}${d.open}${d.bangs}${d.charges}${d.act || 0}`; if (el.dataset.k === key) return; el.dataset.k = key; if (d.lk) { el.innerHTML = `<span class="ttl lk">${d.chip}</span>` + (d.charges > 0 ? `<button data-c="4"><kbd>4</kbd>${CMD.breach[0]}</button>` : '<button disabled>폭약 없음</button>'); return; } if (d.chip) { el.innerHTML = `<button data-c="0"><kbd>F</kbd>${d.chip}</button>`; return; }
    const b = (i, k, x = '') => `<button data-c="${i}"${d.act === i ? ' class="on"' : ''}><kbd>${i}</kbd><b>${CMD[k][0].replace('&', '&amp;')}</b><small>${CMD[k][1]}${x}</small></button>`;
    el.innerHTML = `<span class="ttl${d.locked ? ' lk' : ''}">${d.locked ? '잠긴 문' : d.open ? '열린 문' : '닫힌 문'}</span>${d.f ? `<button data-c="0"><kbd>F</kbd><b>${d.open ? '문 닫기' : '문 열기'}</b><small>내가 직접</small></button>` : ''}${b(1, 'stack')}${b(2, 'open')}${b(3, 'bang', ` <em>×${d.bangs}</em>`)}${b(4, 'breach', ` <em>×${d.charges}</em>`)}${d.open ? '' : b(5, 'mirror')}`;
  },
  order(o, mode, pill) { // 분대 표시줄: 명령 중에는 명령 이름과 진행 단계, 대형은 바뀐 뒤 잠깐만
    const m = $('#mode'), k = o ? [o.n, o.cur, o.sub, o.bad, o.done, o.wait].join('|') : pill ? '분대 · ' + mode : ''; if (m._k === k) return; m._k = k; m.style.display = k ? '' : 'none'; if (!k) return;
    m.className = o ? (o.bad ? 'bad' : o.done ? 'od ok' : 'od') : ''; if (!o) { m.textContent = k; return; } if (o.bad) { m.innerHTML = `<b>실행 불가</b>${o.bad}`; return; }
    m.innerHTML = `<b>${o.n.replace('&', '&amp;')}</b>` + o.st.map((s, i) => `<i class="${i < o.cur ? 'd' : i === o.cur ? 'c' : ''}">${s}${i === o.cur && o.sub ? o.sub : ''}</i>`).join('') + (o.wait ? `<em>${o.wait}</em>` : '');
  },
  pause(v, world) { $('#pause').style.display = v ? 'flex' : 'none'; pauseKeys(false); $('[data-p=restart]').style.display = world ? 'none' : ''; $('[data-p=abort]').textContent = world ? '저장하고 메인 화면으로' : '작전 포기 · 기지 복귀'; if (v) { $('#vol').value = getVolume(); if ($('#mus')) $('#mus').value = getMusicVol(); $('#vov').value = getVoiceVol(); $('#nzv').value = getRadioNoise(); $('#chat').value = getChatter(); } },
  boss(o) { // 화면 위의 가는 체력 줄: 이름, 체력, 토막이 바뀌는 두 자리, 남은 대치 시간
    let d = this._bs; if (!o) { if (d && d._on) { d._on = 0; d.classList.remove('on'); $('#hud').classList.remove('bs'); } return; }
    if (!d) { d = this._bs = document.createElement('div'); d.id = 'boss'; d.innerHTML = '<b></b><em></em><div><u></u><i></i><s></s><s></s><q></q></div>'; $('#hud').appendChild(d); d._q = ['b', 'em', 'u', 'i', 'q'].map((k) => d.querySelector(k)); }
    if (!d._on) { d._on = 1; d.classList.add('on'); $('#hud').classList.add('bs'); } const [b, e, u, i, q] = d._q, w = Math.max(0, Math.min(1, o.hp)) * 100, k = `${w.toFixed(1)}|${o.s}|${o.k == null ? '' : o.k.toFixed(3)}`; if (d._k === k) return; d._k = k; b.textContent = o.n; e.textContent = o.s || ''; u.style.width = i.style.width = w + '%'; q.style.display = o.k == null ? 'none' : ''; q.style.width = (o.k || 0) * 100 + '%'; },
  hint(t, lo) { // lo: 차례 안내(교전이 시작되면 거둔다). 위쪽 가운데에 다른 글이 있으면 그 뒤에 나온다
    const h = $('#hint'), w = (hud._pe || 0) - performance.now(); if ((BN.cur && !(BN.cur.rew && RW.cut)) || hud._ld != null) { h._w = t; return; } if (w > 0) { h._w = t; clearTimeout(h._r); h._r = setTimeout(() => { if (h._w && !BN.cur) { const q = h._w; h._w = ''; hud.hint(q, lo); } }, w); return; }
    h._lo = !!lo; h.textContent = t; h.classList.add('on'); clearTimeout(h._t); h._t = setTimeout(() => h.classList.remove('on'), 6500); },
  // 지금 있는 곳: 미니맵 아래에 늘 보이고, 새 방·구역에 들어서면 위쪽에 잠깐 뜬다
  place(n, pin = '') {
    const e = $('#plc'); if (!e._b) { e.innerHTML = '<p></p><em></em>'; e._b = e.firstChild; } if (e._p !== pin) { e._p = pin; e.lastChild.textContent = pin; } if (!n) return; const [a, b] = n;
    const k = a + '|' + b; if (e._k === k) { e._n = null; return; } if (e._n !== k) { e._n = k; return; } const first = !e._k, S0 = hud._seen || (hud._seen = new Set()), old = S0.has(k); e._k = k; e._n = null; S0.add(k); e._b.innerHTML = b ? `<span>${a}</span><b>${b}</b>` : `<b>${a}</b>`;
    const t = $('#plt'); if (first || old || hud.fight || hud._ld != null || BN.cur || BN.q.length || $('#hint').classList.contains('on')) return; t.innerHTML = b ? `<small>${a}</small><b>${b}</b>` : `<b>${a}</b>`; t.classList.remove('on'); void t.offsetWidth; t.classList.add('on'); hud._pe = performance.now() + 2400;
  },
  // 전술 미니맵: 확인된 구역만 표시
  mini(G, S) {
    const cv = $('#mini'), x = cv.getContext('2d', { willReadFrequently: true }), fd = !!S.fd, p0 = (S.tech && S.tech.eye) || S.player, zk = MZ.on = fd ? 'fd' : 'ms', s = (fd ? 7 : Math.min(cv.width / G.W, cv.height / G.H)) * (MZ[zk][MZ.k[zk]] || 1), mv = fd || MZ.k.ms > 0, fit = (w, q, a) => (w <= q ? (q - w) / 2 : Math.round(Math.min(0, Math.max(q - w, q / 2 - a)))), ox = fit(G.W * s, cv.width, p0.x * s), oy = fit(G.H * s, cv.height, p0.z * s);
    x.clearRect(0, 0, cv.width, cv.height);
    if (!miniTown(x, G, s, ox, oy, cv.width, cv.height)) { { const key = G.rooms.map((r) => (r.revealed ? (r.cleared ? 2 : 1) : 0)).join('') + cv.width + '|' + s; let b = G._mb; if (!b || G._mk !== key) { G._mk = key; b = G._mb || (G._mb = document.createElement('canvas')); b.width = mv ? G.W * s : cv.width; b.height = mv ? G.H * s : cv.height; miniPlan(b.getContext('2d'), G, s, mv ? 0 : ox, mv ? 0 : oy, (y, a, c) => !S.mission.world && !G.town && miniOps(y, G, s, a, c, S.mission)); } x.drawImage(b, mv ? ox : 0, mv ? oy : 0); } }
    for (const d of G.doors) { if (!d.rooms.some((id) => id >= 0 && G.rooms[id].revealed)) continue; x.fillStyle = d.gone || d.open ? '#59625f' : d.locked ? '#e4594c' : '#e9e6dd'; x.fillRect(ox + d.x * s, oy + d.z * s, s + 0.4, s + 0.4); }
    const dot = (u, c, r) => { x.fillStyle = 'rgba(5,8,10,.8)'; x.beginPath(); x.arc(ox + u.x * s, oy + u.z * s, r + 1.6, 0, 7); x.fill(); x.fillStyle = c; x.beginPath(); x.arc(ox + u.x * s, oy + u.z * s, r, 0, 7); x.fill(); };
    for (const u of S.units) { if (u.team === 'blue' || u.team === 'npc' || !u.mesh.visible || !u.alive) continue; dot(u, u.cuffed ? '#d9c15a' : u.team === 'civ' ? '#6fb7ff' : u.state === 'surrender' ? '#d9c15a' : '#f0604f', 4); }
    if (S.recon) { x.strokeStyle = '#e0554a'; x.lineWidth = 1.3; for (const e of S.recon) { if (e.r && e.r.revealed) continue; const a = ox + e.x * s, b = oy + e.z * s, q = e.h ? 4 : 2.8; x.beginPath(); x.moveTo(a, b - q); x.lineTo(a + q, b); x.lineTo(a, b + q); x.lineTo(a - q, b); x.closePath(); x.stroke(); } } // 적 배치도: 진입 전 위치
    if (S.z) S.z.mini(x, s, ox, oy); if (S.fd) S.fd.mini(x, s, ox, oy); if (S.tech) S.tech.mini(x, s, ox, oy); miniMarks(x, s, ox, oy, S);
    for (const bm of (S.obj && S.obj.bombs) || []) if (bm.hint && !bm.done) { x.strokeStyle = `rgba(255,90,60,${0.45 + 0.4 * Math.sin(S.time * 5)})`; x.lineWidth = 1.5; x.beginPath(); x.arc(ox + bm.hint.x * s, oy + bm.hint.z * s, 4 * s, 0, 7); x.stroke(); }
    for (const b of S.blues) if (!b.isPlayer) dot(b, b.down ? '#a0483f' : '#8cc09d', 4); if (S.fd) S.fd.miniPin(x, s, ox, oy); arrow(x, ox + p0.x * s, oy + p0.z * s, p0.ang, 1.35, p0.down ? '#a0483f' : '#fff');
  },
  flash(a) { const f = $('#flash'); f.style.transition = 'none'; f.style.opacity = Math.max(0, Math.min(1, a)); requestAnimationFrame(() => requestAnimationFrame(() => { f.style.transition = `opacity ${a > 0.9 ? 2.4 : 1.4}s cubic-bezier(.25,.5,.35,1)`; f.style.opacity = 0; })); },
  hurt() { const f = $('#hurt'); f.style.transition = 'none'; f.style.opacity = 0.55; requestAnimationFrame(() => requestAnimationFrame(() => { f.style.transition = 'opacity .6s'; f.style.opacity = 0; })); },
  hitmark(x, y, k, ar) { retHit(k, ar); },
  dmgDir(x, y, deg) { const f = $('#dmg'); f.style.left = x + 'px'; f.style.top = y + 'px'; f.style.transform = `rotate(${deg}deg)`; f.style.transition = 'none'; f.style.opacity = 1; requestAnimationFrame(() => requestAnimationFrame(() => { f.style.transition = 'opacity .9s'; f.style.opacity = 0; })); },
  prog(fr, label, x, y) { const f = $('#pg'); if (fr == null) { if (f.style.display !== 'none') f.style.display = 'none'; return; } f.style.display = 'block'; f.style.left = x + 'px'; f.style.top = y + 'px'; f.firstChild.textContent = label; f.lastChild.style.width = Math.max(0, Math.min(1, fr)) * 100 + '%'; },
  // 브라우저는 HUD 효과를 처음 그리는 순간 전용 셰이더를 만들며 0.1~0.2초 멈춘다 → 시작 가림막 뒤에서 모든 상태를 한 번씩 그려 둔다
  async warm(alive) {
    const cv = document.createElement('div'); cv.style.cssText = 'position:fixed;inset:0;z-index:59;background:#07090a;opacity:.985;pointer-events:none'; document.body.appendChild(cv);
    const nap = (ms) => new Promise((r) => { let k = 0, t = performance.now(); const f = () => (++k >= 3 && performance.now() - t >= ms ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); setTimeout(r, ms + 1500); });
    const X = innerWidth / 2, Y = innerHeight / 2, R = [], pg = { fr: 0.5 };
    const men = (k) => [0, 1, 2, 3].map((i) => ({ name: '대원', call: '알파', role: '리더', n: i + 1, me: i === 0, down: i === k, hp: i === 1 || (k > 1 && !i) ? 0.2 : 0.8, hpN: 80, help: k > 1 && !i ? 'H' : '', ar: 0.6, status: i ? '이동' : '', x: X - 200 + i * 130, y: Y }));
    for (let k = 0; k < 4 && alive(); k++) {
      hud.squad(men(k)); hud.tags(men(3 - k)); hud.threats([{ x: 80, y: 200, a: 1 + k, d: 12, n: 1, fire: k & 1 }, { x: 200, y: 90, a: 2, d: 9, n: 3, hot: 1 }, { x: 300, y: 90, a: 3, d: 21, n: 1 }]); hud.compass(40 + k * 80);
      hud.weapon({ id: k & 1 ? 'g19' : 'mk18', name: '소총', ammo: k === 2 ? 3 : 24, mag: 30, mags: 4, reload: k === 1, bangs: k, team: 2, charges: 1, meds: 0, pills: k });
      hud.door(k === 3 ? { chip: '문 열기' } : k === 1 ? { chip: '잠긴 문', lk: 1, charges: 1 } : { f: 1, locked: k & 1, open: k === 2, bangs: 2, charges: 1, act: k }); hud.low(k > 1); hud.clk([200, 100, 20, 19][k]); hud.leader(k === 3 ? '교신 점검' : null); hud.order([{ n: '교신 & 점검', st: ['이동', '투척', '돌입'], cur: 1, sub: ' 1/3' }, { bad: '교신 점검' }, { n: '교신', st: ['이동', '완료'], cur: 2, done: true }, null][k], '따라오는 중', true); hud.prog(pg.fr, '해체', X, Y + 60);
      hud.radio(k & 1 ? '알파' : { n: 1, name: '대원' }, '교신 점검 ' + k); const d = $('#radio').lastChild; R.push(d); if (k) R[k - 1].classList.add('out');
      hud.banner(k & 1 ? '' : '교신 점검', '교신 점검'); hud.hint('교신 점검'); hud.hitmark(X + 40, Y, k & 1); hud.dmgDir(X, Y, 40 * k); hud.hurt(); hud.flash(k & 1 ? 0.5 : 1);
      await nap(230);
    }
    for (const d of R) d.remove(); for (const q of ['#flash', '#hurt', '#dmg']) { $(q).style.transition = 'none'; $(q).style.opacity = 0; }
    $('#hint').classList.remove('on'); bnClear(); hud.prog(null); hud.door(null); hud.low(false); hud.clk(null); hud.leader(null); hud.order(null, '', false); hud.tags([]); hud.threats([]); $('#squad').innerHTML = ''; $('#weapon')._k = null;
    await new Promise((r) => setTimeout(() => { cv.style.transition = 'opacity .35s'; cv.style.opacity = 0; setTimeout(() => { cv.remove(); r(); }, 400); }, 450)); // 실제 HUD가 가림막 뒤에서 한 번 그려진 다음 걷는다
  },
  eod(on) { $('#hud').classList.toggle('eod', on); },
  clock: () => performance.now() / 1000, cut: bnClear, // 쓰러지면 떠 있던 완료 판과 밀린 글을 지운다
  // 큰 글자가 없는 짧은 알림은 큰 글자 아래에 따로 뜬다
  banner(big, small, o = {}) {
    if (!big) { const n = bnParts()[2]; n.innerHTML = `<p>${small}</p>`; n.classList.add('on'); clearTimeout(n._t); n._t = setTimeout(() => n.classList.remove('on'), 1600); return; }
    const e = { big, small, p: 0, d: 3.2, m: o.p ? 2.8 : 1.8, g: hud.clock(), ...o }, c = BN.cur;
    if (e.p > 2) { BN.q.length = 0; bnShow(e); } else if (c && c.big === big && !c.rew && !e.rew) bnShow(e);
    else { const k = BN.q.findIndex((x) => x.big === big && !x.rew && !e.rew); if (k >= 0) BN.q[k] = e; else { const j = BN.q.findIndex((x) => x.p < e.p); BN.q.splice(j < 0 ? BN.q.length : j, 0, e); } if (!c && BN.gap <= 0 && !bnHid()) bnShow(BN.q.shift()); }
    if (!BN.iv) { BN.last = performance.now(); BN.iv = setInterval(bnTick, 80); }
  },
  // 이름표가 비켜야 할 자리: 대원 이름, 가운데 글자, 문 명령 줄, 위쪽 안내. 자리는 0.2초마다 잰다
  zones() {
    const now = performance.now(), Z = hud._z || (hud._z = { t: 0, l: [] });
    if (now - Z.t > 200) {
      Z.t = now; Z.l = []; const add = (e, big) => { if (!e) return; const r = e.getBoundingClientRect(); if (r.width > 4 && r.height > 4) Z.l.push(Object.assign([r.left - 6, r.top - 4, r.right + 6, r.bottom + 4], { big })); }, [, a, n] = bnParts();
      if (BN.cur) add(a, 1); if (n.classList.contains('on')) add(n, 1); add($('#door')); add($('#stance')); if ($('#hint').classList.contains('on')) add($('#hint'), 1); add($('#mode')); add($('#radio'), 1); add($('#ldn'), 1); add($('#clk'), 1); if ($('#plt').classList.contains('on') && now < (hud._pe || 0)) add($('#plt'), 1);
    }
    return Z.l.concat(hud._tg || []);
  },
};
document.addEventListener('input', (e) => { if (e.target.id === 'vol') setVolume(+e.target.value); if (e.target.id === 'mus') setMusicVol(+e.target.value); if (e.target.id === 'vov') setVoiceVol(+e.target.value); if (e.target.id === 'nzv') setRadioNoise(+e.target.value); if (e.target.id === 'chat') setChatter(+e.target.value); });
document.addEventListener('change', (e) => { if (e.target.id === 'vov' || e.target.id === 'nzv') voice('room-clear', '알파-2', true); }); // 조절 후 미리듣기
document.addEventListener('click', (e) => {
  const pb = e.target.closest('#pause button'); if (pb && pb.dataset.p === 'keys') { sfx.click(); pauseKeys(!$('#pause .pp').classList.contains('kv')); return; } if (pb && hud.onPause) { hud.onPause(pb.dataset.p); return; }
  const b = e.target.closest('#door button'); if (!b || !hud.onCmd) return;
  const c = +b.dataset.c; if (c === 0) dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyF' })), dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyF' })); else hud.onCmd(c);
});

const statName = { aim: '사격', react: '반응', vit: '체력' };
const statDesc = { aim: '탄 퍼짐 감소', react: '반응·재장전 속도', vit: '최대 체력 +10' };
const bar = (v) => `<i class="sb" style="display:block"><i style="width:${Math.round(Math.max(0.06, Math.min(1, v)) * 100)}%"></i></i>`;
// 작전 복기용 평면도: 빗금 벽 · 문 · 엄폐물 (작전 탭의 지도는 opsmap.js)
function drawMap(cv, rows) {
  const dpr = cvDpr(cv), bw = cv.clientWidth || 86, bh = cv.clientHeight || 56; cv.width = bw * dpr; cv.height = bh * dpr;
  const x = cv.getContext('2d'); x.scale(dpr, dpr); const at = (c, z) => (rows[z] && rows[z][c]) || '#', H = rows.length, W = Math.max(...rows.map((r) => r.length)); let x0 = W, x1 = 0, z0 = H, z1 = 0;
  for (let z = 0; z < H; z++) for (let c = 0; c < W; c++) if (at(c, z) !== '#') { x0 = Math.min(x0, c); x1 = Math.max(x1, c); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  const pad = 34 * SC.u; if (bw <= pad * 2 || bh <= pad * 2) return; const s = Math.min((bw - pad * 2) / (x1 - x0 + 1), (bh - pad * 2) / (z1 - z0 + 1)), ox = (bw - (x1 - x0 + 1) * s) / 2 - x0 * s, oy = (bh - (z1 - z0 + 1) * s) / 2 - z0 * s, X = (c) => ox + c * s, Z = (z) => oy + z * s;
  const each = (f) => { for (let z = -1; z <= H; z++) for (let c = -1; c <= W; c++) f(c, z, at(c, z)); };
  each((c, z, ch) => { if (ch === '#') return; x.fillStyle = (c + z) % 2 ? '#1d2325' : '#1f2528'; x.fillRect(X(c), Z(z), s + 0.5, s + 0.5); });
  const near = (c, z) => { for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) if (at(c + a, z + b) !== '#') return true; return false; };
  x.save(); x.beginPath(); each((c, z, ch) => { if (ch === '#' && near(c, z)) x.rect(X(c), Z(z), s + 0.4, s + 0.4); }); x.fillStyle = '#3a4245'; x.fill(); x.clip(); x.strokeStyle = 'rgba(236,234,228,.17)'; x.lineWidth = SC.u; x.beginPath(); for (let k = -bh; k < bw + bh; k += 5 * SC.u) { x.moveTo(k, bh); x.lineTo(k + bh, 0); } x.stroke(); x.restore();
  x.strokeStyle = 'rgba(236,234,228,.8)'; x.lineWidth = 1.2 * SC.u; x.beginPath(); each((c, z, ch) => { if (ch === '#') return; if (at(c - 1, z) === '#') { x.moveTo(X(c), Z(z)); x.lineTo(X(c), Z(z + 1)); } if (at(c + 1, z) === '#') { x.moveTo(X(c + 1), Z(z)); x.lineTo(X(c + 1), Z(z + 1)); } if (at(c, z - 1) === '#') { x.moveTo(X(c), Z(z)); x.lineTo(X(c + 1), Z(z)); } if (at(c, z + 1) === '#') { x.moveTo(X(c), Z(z + 1)); x.lineTo(X(c + 1), Z(z + 1)); } }); x.stroke();
  each((c, z, ch) => {
    if (ch === 'c') { x.fillStyle = '#4b5457'; x.fillRect(X(c) + 1, Z(z) + 1, s - 2, s - 2); }
    if (ch === 'D' || ch === 'L') { const v = at(c, z - 1) === '#' && at(c, z + 1) === '#', col = ch === 'L' ? '#e4594c' : '#ec9a5e'; x.strokeStyle = col; x.fillStyle = col; x.lineWidth = 2 * SC.u; x.beginPath(); const hx = v ? X(c + 0.5) : X(c), hz = v ? Z(z) : Z(z + 0.5); x.moveTo(hx, hz); v ? x.lineTo(hx, Z(z + 1)) : x.lineTo(X(c + 1), hz); x.stroke(); x.globalAlpha = 0.45; x.lineWidth = SC.u; x.beginPath(); v ? x.arc(hx, hz, s, 0, Math.PI / 2) : x.arc(hx, hz, s, 0, Math.PI / 2); x.stroke(); x.globalAlpha = 1; }
  });
  return { X, Z, s };
}
let menuKey = null, booted = false;
// 작전 목표 · 교전 수칙 (브리핑·로딩 화면 공용)
export function objectivesOf(m) {
  if (m.field) return [['doc', '의뢰 게시판', '일감을 고르고 장비를 맞춘다'], ['target', '도시 순찰', '무전으로 들어오는 사건, 갈지 말지는 자유'], ['arrow', '은신처로 복귀', '주운 물건이 저장되고 모두 회복한다']];
  if (m.zombie) return [['star', '물자 세 가지 확보', '연료통 · 발전기 · 무전기 (순서 자유)'], ['target', '장갑 밴 방어', '예열 60초 동안 무리를 막아라'], ['arrow', '전원 탈출', '밴에 모여 탑승']];
  const c = (ch) => m.rows.join('').split(ch).length - 1, ex = m.extra || [], o = [];
  if (c('H')) o.push(['hostage', '인질 구출', `인질 ${c('H')}명 확보 후 안전 확보`]);
  o.push(['target', '적대 세력 무력화', '투항 권고 우선 · 체포 시 가산점']);
  if (ex.includes('hvt')) o.push(['star', '핵심 인물 생포', '사살 시 감점 · 반드시 생포']);
  if (ex.includes('intel')) o.push(['doc', '증거물 회수', '현장 내 문서·장비 확보']);
  if (ex.includes('bomb')) o.push(['bomb', m.bombs > 1 ? `폭발물 ${m.bombs}개 해체` : '폭발물 해체', `제한 시간 ${Math.floor(m.bombTime / 60)}분 ${m.bombTime % 60}초`]);
  return o;
}
const obl = (ob) => ob.map(([i, a, b]) => `<div class="lob" data-ob="${i}">${ic(i)}<span><b>${a}</b><small>${b}</small></span></div>`).join('');
const ROE = ['무기를 든 상대만 사격', '투항자·민간인 사격 금지', '부상 대원은 반드시 회수'];
const TIPS = ['휠 버튼을 누른 채 끌면 카메라를 돌리고 기울일 수 있습니다.', '어두운 작전에서 라이트(E)를 끄면 적이 늦게 알아챕니다.', '레이저(B)를 켜면 움직이며 쏠 때 더 잘 맞습니다.', '닫힌 문 앞에서 1~4로 분대 진입 방식을 지시하세요.', 'G를 톡 누르면 마우스 자리로 섬광탄을 던집니다. 누르고 있으면 떨어질 곳이 보입니다.', 'V 투항 권고: 겁먹은 적은 무기를 버립니다.', '화면 밖 빨간 화살표는 사격 중인 적의 방향입니다.', '우클릭을 누르고 있으면 조준 방향으로 멀리 봅니다.', '5로 문 밑을 미러로 확인하면 방 안이 보입니다.'];
const LTAG = { safehouse: '새벽 급습', terminal: '화물 구역 소탕', ward: '병동 인질 구출', bunker: '지하 시설 돌입', blackout: '전력 차단 야간 작전', outbreak: '봉쇄 도시 탈출', device: '폭발물 처리' };
export function loading(m, save) { // 배치 화면: 작전 현장 그림 위로 목표·투입 대원·진행 상황. 돌려주는 값: { shown, done(f) }
  const el = $('#load'), id = m.field ? 'outbreak' : m.id.replace('_h', ''), sq = save ? squadOf(save, m) : [], t0 = performance.now(), nm = m.name.replace(/^작전 \d+ — /, '');
  el.innerHTML = `<div class="lda" style="background-image:url(assets/ui/load/${id}.webp)"></div><div class="lds"></div>
    <div class="ldc"><em>${m.field ? '열린 도시' : LTAG[id] || '작전 배치'}</em><h1>${nm}</h1><p>${m.brief}</p>${obl(objectivesOf(m))}</div>
    <div class="ldq">${sq.map((i) => { const o = save.ops[i]; return `<div>${himg(i)}<b>${o.name}</b><small>${o.role}</small></div>`; }).join('')}</div>
    <div class="ldf"><span class="ltip">${TIPS[(Math.random() * TIPS.length) | 0]}</span><span class="ldn"><b id="ldst">장비 점검</b><i id="ldpc">0%</i></span></div><div class="ldb"><i></i></div>`;
  el.style.display = 'block'; el.classList.remove('out'); const bar = el.querySelector('.ldb i'); let tgt = 0.12, cur = 0, on = true;
  const ST = [[0, '장비 점검'], [0.3, '현장 도면 수신'], [0.55, '투입 지점 이동'], [0.85, '진입 준비']], tick = () => { if (!on) return; cur += (tgt - cur) * 0.09; bar.style.width = (cur * 100).toFixed(1) + '%'; $('#ldpc').textContent = Math.round(cur * 100) + '%'; $('#ldst').textContent = ST.filter((s) => cur >= s[0] - 0.01).pop()[1]; requestAnimationFrame(tick); }; tick();
  sfx.any(['x:steel-slam'], 0.25, 0.7); sfx.loop('x:heli-loop', 0.16);
  const img = new Image(), ready = new Promise((r) => { img.onload = img.onerror = r; img.src = `assets/ui/load/${id}.webp`; setTimeout(r, 900); });
  const shown = ready.then(() => new Promise((r) => { requestAnimationFrame(() => el.classList.add('go')); const t1 = performance.now(), ck = () => { if (+getComputedStyle(el).opacity > 0.98 || performance.now() - t1 > 1600) requestAnimationFrame(() => requestAnimationFrame(r)); else requestAnimationFrame(ck); }; requestAnimationFrame(ck); })); // 완전히 밝아진 화면이 그려진 뒤에 무거운 준비를 시작한다
  return { shown, set: (f) => { tgt = Math.max(tgt, f); }, done: () => new Promise((res) => { tgt = 1; const wait = Math.max(500, 2600 - (performance.now() - t0)); setTimeout(() => { sfx.loop('x:heli-loop', 0); res(); el.classList.add('out'); setTimeout(() => { on = false; el.style.display = 'none'; el.classList.remove('go', 'out'); }, 700); }, wait); }) };
}
let last = null; // 직전 작전: 실패했거나 다시 한 작전이면 그대로 골라 둔다
export function menu(save, missions, onStart, onChange, hooks = {}) {
  const el = $('#menu'); el.style.display = 'block'; el.className = 'lobby';
  let sel = 0, mi = 0, gv = false, scr = booted || location.search.includes('bot') ? 'ops' : 'title', prev = 'team'; booted = true;
  if (last && last.base) { scr = 'title'; last = null; } if (last && !last.first) mi = Math.max(0, missions.findIndex((m) => m.id === last.id)); else if (last && !save.best[last.id]) mi = missions.findIndex((m) => m.id === last.id); else { const f = missions.findIndex((m, i) => !save.best[m.id] && !(i > 0 && !m.open && !save.best[missions[i - 1].id])); mi = f < 0 ? 0 : f; }
  const pxOn = () => !!(hooks.px && hooks.px.get());
  const count = (rows, ch) => rows.join('').split(ch).length - 1;
  const locked = (i) => i > 0 && !missions[i].open && !save.best[missions[i - 1].id];
  const avg = () => (save.ops.reduce((a, b) => a + b.lvl, 0) / save.ops.length).toFixed(1), done = () => missions.filter((m) => save.best[m.id]).length;
  const go = (s) => { if (s === 'armory') { prev = scr === 'armory' ? prev : scr; gv = true; } else gv = false; scr = s; hooks.view && hooks.view(s === 'title' ? 'title' : s === 'ops' || s === 'settings' || s === 'credits' ? 'ops' : 'team'); gvSync(); sfx.click && sfx.click(); draw(); };
  const gvSync = () => gs.sync(gv);
  const nav = (meta = '') => `<div class="tnav"><div class="tlg">TIER ONE</div>
    <div class="ttabs">${[['base', '도시 임무'], ['ops', '작전'], ['team', '대원'], ['armory', '무기고'], ['settings', '설정']].map(([k, a]) => `<button class="${scr === k ? 'on' : ''}" data-go="${k}">${a}</button>`).join('')}</div>
    <div class="tmeta">${meta || `<span>팀 레벨<b>${avg()}</b></span><span>완료 작전<b>${done()}/${missions.length}</b></span><span>누적 제압<b>${save.ops.reduce((a, b) => a + (b.kills || 0), 0)}</b></span>`}<button data-go="title">메인 화면 <kbd>Esc</kbd></button></div></div>`;
  const drawTitle = () => {
    el.innerHTML = `<div class="ttl-l"><div class="tlogo">TIER ONE<small>모두 들어가, 모두 나온다.</small></div>
      <nav class="tmenu">${[['base', '도시 임무', '의뢰 · 파밍 · 티어 원까지'], ['ops', '작전 개시', `${done()}/${missions.length} 완료`], ['team', '대원 편성', `팀 레벨 ${avg()}`], ['armory', '무기고', '총기 커스텀'], ['settings', '설정', ''], ['px', '그래픽', pxOn() ? '2D 픽셀' : '3D'], ['credits', '크레딧', '']].map(([k, a, c]) => `<button ${k === 'px' ? 'data-px="1"' : `data-go="${k}"`}>${a}<em>${c}</em></button>`).join('')}</nav>
      <div class="tfoot">Enter 키로 바로 시작</div></div>`;
  };
  const drawOps = () => {
    const m = missions[mi], ld = leadTo(save, m), sup = picked(save, m), pt = pointsLeft(save, m), sq = squadOf(save, m), lim = squadLimit(m), th = Math.min(5, Math.round((m.diff || 1) * 3)), nm = (x) => x.name.replace(/^작전 \d+ — /, '');
    el.innerHTML = nav() + `<div class="board"><section class="opl"><div class="ph"><b>작전 목록</b><span>${done()}/${missions.length} 완료</span></div>
      ${missions.map((x, i) => { const lk = locked(i), g = save.best[x.id]; return `<button class="opc${i === mi ? ' on' : ''}${lk ? ' lk' : ''}" data-mi="${i}">${opThumb(x)}<span><b>${nm(x)}</b><small>${lk ? '이전 작전 완료 필요' : g ? '완료' : '신규 작전'}</small></span><em>${lk ? ic('lock') : g ? gradeTag(g) : ''}</em></button>`; }).join('')}</section>
      <section class="opm">${opsMapHTML(m, m.name.split(' — ')[0], nm(m), LTAG[m.id.replace('_h', '')] || '', { recon: sup.includes('recon'), inside: sup.includes('inside') })}
        <p>${m.brief}</p>${ld ? `<p class="lead"><b>${ld[0]}</b>${ld[1]}</p>` : ''}</section>
      <section class="opr"><div class="scr"><div class="intel">${m.zombie ? '<div><b>200+</b>감염자</div><div><b>3</b>필수 물자</div>' : `<div><b>${count(m.rows, 'E') + count(m.rows, 'A')}</b>적대 추정</div><div><b>${count(m.rows, 'H')}</b>인질</div>`}<div><b>${count(m.rows, 'D') + count(m.rows, 'L')}</b>출입문</div><div><span class="dg">${Array.from({ length: 5 }, (_, i) => `<i class="${i < th ? 'x' : ''}"></i>`).join('')}</span>위협도 ${th}/5</div></div>
        <div class="sec">투입 분대<em>${sq.length}/${lim[1]}명 · 권장 ${lim[0]}</em></div><div class="sqd">${save.ops.map((p, i) => { const on = sq.includes(i); return `<button class="${on ? 'on' : sq.length >= lim[1] ? 'full' : ''}" data-sq="${i}" data-tt="${p.role} · ${ROLE_PERK[p.role]}">${himg(i)}<span>${p.name}<small>${injured(save, i) ? '<u>부상</u>' : p.role}</small></span></button>`; }).join('')}</div>${save.ops.map((p, i) => (injured(save, i) ? `<div class="inj"><span><b>${p.name}</b>${i ? '쉬면 회복' : '작전 뒤 회복'} · 출동 시 능력 감소</span><button data-tr="${i}"${pt < 1 ? ' class="off"' : ''}>치료 · 정보 1</button></div>` : '')).join('')}
        <div class="sqn">${sq.length > 4 && !m.zombie ? '인원이 늘면 적 증원도 늘어난다' : m.zombie ? '인원이 늘면 무리도 커진다' : '얼굴을 눌러 투입·대기'}<button class="lk2" data-go="team">포지션·장비 ${ic('arrow')}</button></div>
        <div class="sec">정보 지원<em>보유 정보 ${pt}</em></div><div class="sup">${supportOf(m).map((s) => { const on = sup.includes(s.k); return `<button class="${on ? 'on' : pt < s.c ? 'off' : ''}" data-sup="${s.k}"><span><b>${s.n}</b><small>${s.d}</small></span><em><small>정보</small>${s.c}</em></button>`; }).join('')}</div>${camp(save).pts || sup.length ? '' : '<div class="sqn">증거물·체포·핵심 인물 생포로 정보를 얻습니다</div>'}
        <div class="sec">작전 목표</div>${obl(objectivesOf(m))}
        <div class="sec">교전 수칙</div>${(m.zombie ? ['자유 사격', '빨간 드럼통은 무리째 날린다', '부상 대원은 반드시 회수'] : ROE).map((r) => `<div class="lroe">${r}</div>`).join('')}
        <button class="hdb${save.hard ? ' on' : ''}${save.best[m.id] ? '' : ' off'}" data-hard="1"><span><b>하드 난이도</b><small>${save.best[m.id] ? '적 반응·명중·체력 증가, 경험치 1.5배' + (save.best[m.id + '_h'] ? ' (최고 ' + save.best[m.id + '_h'] + ')' : '') : '이 작전을 한 번 완료하면 열립니다'}</small></span><i></i></button></div>
        ${locked(mi) ? '<button class="cta deploy off">이전 작전을 먼저 완료하세요</button>' : `<button class="cta deploy" data-start="${mi}">작전 개시${ic('arrow')}</button>`}</section></div>`;
    opsMap(el.querySelector('.opm'), m, { team: sq.length, recon: sup.includes('recon'), inside: sup.includes('inside') });
  };
  let tmt = 'gear'; // 분대 화면 오른쪽: 능력·장비 / 의상
  const lookHTML = (o) => lookRows(o, sel, (k, v) => `data-lk="${k}" data-lv="${v}"`) + `<div class="lkb"><button class="sbtn" data-lall="1">분대 전체에 같은 전투복 · 장비</button><button class="sbtn" data-lrst="1">기본으로</button></div>`;
  const drawTeam = () => {
    const o = save.ops[sel];
    el.innerHTML = nav() + `<section class="pn left ros"><div class="ph"><b>분대 명단</b><span>숫자 1~8로 선택</span></div>
      ${save.ops.map((p, i) => `<button class="rrow${i === sel ? ' on' : ''}" data-op="${i}">${oimg(i)}<span><b>${p.name}</b><small>${p.role}</small><small>${WEAPONS[p.weapon].name.split(' ')[0]} · ${ARMORS[p.armor].name.split(' ').pop()}</small></span><em>${p.lvl}${p.sp ? `<i>포인트 ${p.sp}</i>` : ''}</em><div class="rxp"><i style="width:${(p.xp / xpNeed(p.lvl)) * 100}%"></i></div></button>`).join('')}</section>
    <section class="pn right tm"><h2>${o.name}</h2><div class="lv"><span>${o.call} · ${o.role}</span><span>레벨 <b>${o.lvl}</b>　경험치 <b>${o.xp}/${xpNeed(o.lvl)}</b></span></div><div class="rxp"><i style="width:${(o.xp / xpNeed(o.lvl)) * 100}%"></i></div><div class="tabs">${[['gear', '능력 · 장비'], ['look', '의상']].map(([v, n]) => `<button class="${tmt === v ? 'on' : ''}" data-tmt="${v}">${n}</button>`).join('')}</div>${tmt === 'look' ? lookHTML(o) + '</section>' : `<div class="sec">포지션${sel ? '' : '<em>팀 리더 고정</em>'}</div><div class="rls">${(sel ? ROLES : ['팀 리더']).map((r) => `<button class="${o.role === r ? 'on' : ''}" data-rl="${r}">${r}</button>`).join('')}</div><p class="rlp">${ROLE_PERK[o.role]}</p>
      <div class="sec">능력치${o.sp ? `<em>${o.sp}포인트 배분 가능</em>` : ''}</div>
      ${['aim', 'react', 'vit'].map((k) => `<div class="stat"><span>${statName[k]}<small>${statDesc[k]}</small></span><div class="pips">${Array.from({ length: 8 }, (_, n) => `<i class="${n < o[k] ? 'on' : ''}"></i>`).join('')}</div>${o.sp > 0 && o[k] < 8 ? `<button data-up="${k}" aria-label="${statName[k]} 올리기">${ic('plus')}</button>` : '<s></s>'}</div>`).join('')}
      <div class="sec">주무기<button class="lk2" data-go="armory">무기 커스텀 ${ic('arrow')}</button></div><div class="tiles">${PRIMARIES.map((id) => { const x = WEAPONS[id]; const lk = o.weapon !== id && o.lvl < (UNLOCK[id] || 0); return `<button class="tile${o.weapon === id ? ' on' : ''}${lk ? ' lock' : ''}" ${lk ? '' : `data-w="${id}"`}>${wimg(id)}<b>${x.name}</b><small>${lk ? '레벨 ' + UNLOCK[id] + '에 해금' : x.desc}</small>${lk ? ic('lock') : ''}<div class="wb"><span>위력</span>${bar(x.dmg * (x.pellets || 1) / 160)}<span>연사</span>${bar(x.rpm / 950)}<span>정확</span>${bar(1 - x.spread / 0.12)}<span>정숙</span>${bar(1 - x.noise / 28)}</div></button>`; }).join('')}</div>
      <div class="sec">방호구</div><div class="tiles two">${Object.keys(ARMORS).map((id) => { const lk = o.armor !== id && o.lvl < (UNLOCK[id] || 0); return `<button class="tile${o.armor === id ? ' on' : ''}${lk ? ' lock' : ''}" ${lk ? '' : `data-a="${id}"`}><b>${ARMORS[id].name}</b><small>${lk ? '레벨 ' + UNLOCK[id] + '에 해금' : ARMORS[id].desc}</small></button>`; }).join('')}</div></section>`}
    <div class="fl"><button class="cta deploy" data-go="ops">작전 선택${ic('arrow')}</button></div>`;
  };
  const drawSettings = () => {
    const row = (id, name, v) => `<label class="srow"><span>${name}</span><input id="s-${id}" type="range" min="0" max="1" step="0.05" value="${v}"><b>${Math.round(v * 100)}</b></label>`;
    el.innerHTML = nav() + `<section class="cpn"><div class="ph"><b>설정</b></div>
      <div class="srow"><span>화면 방식</span><div class="pxt"><button class="${pxOn() ? '' : 'on'}" data-pxv="0">3D</button><button class="${pxOn() ? 'on' : ''}" data-pxv="1">2D 픽셀아트</button></div></div>
      <div class="srow"><span>3D 품질</span><div class="pxt">${[[2, '최고'], [1, '보통'], [0, '성능']].map(([v, n]) => `<button class="${GFX.q === v ? 'on' : ''}" data-gfx="${v}">${n}</button>`).join('')}</div></div>
      <div class="srow"><span>글자 크기</span><div class="pxt">${[[0.9, '작게'], [1, '보통'], [1.15, '크게']].map(([v, n]) => `<button class="${GFX.txt === v ? 'on' : ''}" data-view="txt" data-vv="${v}">${n}</button>`).join('')}</div></div>
      <div class="srow"><span>피 표현</span><div class="pxt">${[[1, '켬'], [0, '끔']].map(([v, n]) => `<button class="${GFX.gore === v ? 'on' : ''}" data-gore="${v}">${n}</button>`).join('')}</div></div>
      <div class="srow"><span>총구 섬광</span><div class="pxt">${[[1, '실제'], [0.35, '약하게']].map(([v, n]) => `<button class="${GFX.flash === v ? 'on' : ''}" data-flash="${v}">${n}</button>`).join('')}</div></div>
      <div class="srow"><span>드론 화면 잡음</span><div class="pxt">${[[1, '보통'], [0.4, '약하게']].map(([v, n]) => `<button class="${GFX.dnz === v ? 'on' : ''}" data-view="dnz" data-vv="${v}">${n}</button>`).join('')}</div></div>
      <div class="srow"><span>적 이름과 체력</span><div class="pxt">${[[2, '보이는 적 모두'], [1, '겨누거나 맞힌 적'], [0, '끄기']].map(([v, n]) => `<button class="${GFX.foe === v ? 'on' : ''}" data-view="foe" data-vv="${v}">${n}</button>`).join('')}</div></div>
      <div class="srow"><span>교전 시야 자동 확대</span><div class="pxt">${[[1, '켜기'], [0, '끄기']].map(([v, n]) => `<button class="${GFX.auto === v ? 'on' : ''}" data-view="auto" data-vv="${v}">${n}</button>`).join('')}</div></div>
      <div class="srow"><span>화면 흔들림</span><div class="pxt">${[[1, '강하게'], [0.6, '보통'], [0.25, '약하게'], [0, '끄기']].map(([v, n]) => `<button class="${GFX.shake === v ? 'on' : ''}" data-view="shake" data-vv="${v}">${n}</button>`).join('')}</div></div>
      <div class="srow"><span>게임패드 진동</span><div class="pxt">${[[1, '강하게'], [0.5, '약하게'], [0, '끄기']].map(([v, n]) => `<button class="${getRumble() === v ? 'on' : ''}" data-pad="${v}">${n}</button>`).join('')}</div></div>
      <div class="srow"><span>화면 밝기</span><div class="pxt">${[[0.85, '어둡게'], [1, '보통'], [1.25, '밝게'], [1.55, '아주 밝게']].map(([v, n]) => `<button class="${GFX.bri === v ? 'on' : ''}" data-view="bri" data-vv="${v}">${n}</button>`).join('')}</div></div>
      <div class="srow"><span>투시경 화면</span><div class="pxt">${[[0, '녹색'], [1, '백색']].map(([v, n]) => `<button class="${NV.white.value === v ? 'on' : ''}" data-nvp="${v}">${n}</button>`).join('')}</div></div>
      <div class="sec">소리</div>${row('vol', '전체 음량', getVolume())}${row('mus', '음악', getMusicVol())}${row('vov', '무전 음성', getVoiceVol())}${row('nzv', '무전 잡음', getRadioNoise())}
      <label class="srow"><span>무전 대사</span><select id="s-chat">${[['2', '전부'], ['1', '핵심만'], ['0', '끔']].map(([v, n]) => `<option value="${v}" ${String(getChatter()) === v ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      <div class="sec">조작</div><div class="keys">${keysHTML()}</div>
      <div class="sec">데이터</div><button class="sbtn" data-reset="1">진행 상황 초기화</button></section>`;
  };
  const drawCredits = () => {
    el.innerHTML = nav() + `<section class="cpn"><div class="ph"><b>크레딧</b></div><pre class="crd">불러오는 중…</pre></section>`;
    fetch('CREDITS.txt').then((r) => r.text()).then((t) => { const p = el.querySelector('.crd'); if (p) p.textContent = t; }).catch(() => {});
  };
  // 무기고 화면은 gunsmith.js
  const gs = gunsmith({ el, save, hooks, himg, wimg, sel: () => sel, prev: () => prev, nav: () => nav(), change: () => onChange(), draw: () => draw() });
  const draw = () => { const st = [...el.querySelectorAll('.pn,.opl,.scr,.cpn,.base .ls')].map((x) => x.scrollTop), ps = el._s === scr; el._s = scr;
    el.className = 'lobby s-' + scr + (gv ? ' gvmode' : '');
    ({ title: drawTitle, ops: drawOps, team: drawTeam, armory: gs.draw, settings: drawSettings, credits: drawCredits })[scr](); if (ps) el.querySelectorAll('.pn,.opl,.scr,.cpn,.base .ls').forEach((x, i) => { x.scrollTop = st[i] || 0; });
  };
  const close = () => { el.style.display = 'none'; el.className = ''; removeEventListener('keydown', menuKey); };
  const pick = (i) => { sfx.click(); sel = i; hooks.focus && hooks.focus(i); if (gv) gvSync(); draw(); };
  hooks.view && hooks.view(scr === 'title' ? 'title' : 'ops'); draw(); hooks.focus && hooks.focus(0);
  const start = (i) => { if (locked(i)) return; last = { id: missions[i].id, first: !save.best[missions[i].id] }; close(); onStart(i); };
  el.onclick = (e) => {
    const t = e.target.closest('button'); if (!t || t.disabled) return; const d = t.dataset, o = save.ops[sel];
    if (d.go === 'base') { last = { base: 1 }; sfx.confirm(); close(); return onStart('world'); }
    if (d.start !== undefined) { if (locked(+d.start)) sfx.fx('err'); } else if (d.go !== undefined) sfx.fx(d.go === 'title' || /back|bk/.test(t.className) ? 'back' : 'click'); else if (d.up) sfx.fx(o.sp > 0 ? 'level' : 'err'); else if (d.w) sfx.foley('draw', d.w, 0.7); else if (d.a) { sfx.kit('pouch', 0.4); sfx.kit('kneel', 0.35); } else if (d.op !== undefined || d.hard) sfx.click();
    if (d.start !== undefined) return start(+d.start);
    if (d.op !== undefined) { sel = +d.op; hooks.focus && hooks.focus(sel); if (gv) gvSync(); if (d.go === undefined) return draw(); }
    if (d.nvp !== undefined) { setPhos(+d.nvp); sfx.click && sfx.click(); return draw(); }
    if (d.view) { setView(d.view, +d.vv); if (d.view === 'txt') applyScale(); sfx.click && sfx.click(); return draw(); }
    if (d.pad !== undefined) { setRumble(+d.pad); sfx.click && sfx.click(); return draw(); }
    if (d.gore !== undefined) { setView('gore', +d.gore); sfx.click && sfx.click(); return draw(); } if (d.flash !== undefined) { setFlash(+d.flash); sfx.click && sfx.click(); return draw(); }
    if (d.gfx !== undefined) { setGfx(+d.gfx); sfx.click && sfx.click(); return draw(); }
    if (d.px || d.pxv !== undefined) { hooks.px && hooks.px.set(d.px ? !pxOn() : d.pxv === '1'); sfx.click && sfx.click(); return draw(); }
    if (d.go) return go(d.go);
    if (d.mi !== undefined) { mi = +d.mi; sfx.click && sfx.click(); return draw(); }
    if (d.reset) { if (confirm('모든 진행 상황(레벨·등급·장비)을 초기화할까요?')) { resetSave(); location.reload(); } return; }
    if (gv && gs.click(d)) return;
    if (d.sq !== undefined) { if (!squadToggle(save, missions[mi], +d.sq)) return; sfx.click && sfx.click(); onChange(); return draw(); }
    if (d.sup) { if (toggleSupport(save, missions[mi], d.sup)) { sfx.click && sfx.click(); onChange(); } else sfx.fx('err'); return draw(); }
    if (d.tr !== undefined) { if (treat(save, missions[mi], +d.tr)) { sfx.kit && sfx.kit('pouch', 0.5); onChange(); } else sfx.fx('err'); return draw(); }
    if (d.tmt) { tmt = d.tmt; sfx.click && sfx.click(); hooks.look && hooks.look(tmt === 'look'); return draw(); }
    if (d.lk) { o.look = { ...lookOf(o, sel), [d.lk]: d.lv }; hooks.armor && hooks.armor(sel, o); sfx.kit && sfx.kit('pouch', 0.3); }
    if (d.lall) { const L = lookOf(o, sel); save.ops.forEach((p, i) => { p.look = { ...lookOf(p, i), uni: L.uni, gear: L.gear, helm: L.helm }; hooks.armor && hooks.armor(i, p); }); sfx.kit && sfx.kit('pouch', 0.4); }
    if (d.lrst) { delete o.look; hooks.armor && hooks.armor(sel, o); sfx.click && sfx.click(); }
    if (d.rl) { if (sel && o.role !== d.rl) { o.role = d.rl; hooks.armor && hooks.armor(sel, o); sfx.click && sfx.click(); } }
    if (d.hard) { if (!save.best[missions[mi].id]) return; save.hard = !save.hard; }
    if (d.up && o.sp > 0) { o.sp--; o[d.up]++; }
    if (d.w) { gs.primary(); o.weapon = d.w; hooks.gun && hooks.gun(sel, d.w, modsOf(o, d.w)); if (gv) gvSync(); }
    if (d.a) { o.armor = d.a; hooks.armor && hooks.armor(sel, o); }
    onChange(); draw();
  };
  let hov = null; el.onpointerover = (e) => { const b = e.target.closest('button'); if (b !== hov) { hov = b; if (b && !b.disabled) sfx.fx('hover'); } };
  el.oninput = (e) => { const id = e.target.id; if (!id.startsWith('s-')) return; const v = +e.target.value; ({ vol: setVolume, mus: setMusicVol, vov: setVoiceVol, nzv: setRadioNoise, chat: setChatter })[id.slice(2)]?.(v); const b = e.target.parentNode.querySelector('b'); if (b) b.textContent = Math.round(v * 100); };
  el.onchange = (e) => { if (e.target.id === 's-vov' || e.target.id === 's-nzv') voice('room-clear', '알파-2', true); if (e.target.id === 's-chat') setChatter(+e.target.value); };
  removeEventListener('keydown', menuKey);
  menuKey = (e) => {
    if (e.code === 'Escape') { sfx.fx('back'); if (scr === 'armory' && gs.esc()) return; if (scr === 'armory') return go(prev === 'armory' ? 'team' : prev); if (scr !== 'title') return go('title'); return; }
    if (e.code === 'Enter') { if (scr === 'title') return go('ops'); if (scr === 'ops') return start(mi); if (scr === 'team') return go('ops'); return; }
    if (scr === 'team' && /^Digit[1-8]$/.test(e.code)) pick(+e.code[5] - 1);
    if (scr === 'ops' && (e.code === 'ArrowUp' || e.code === 'ArrowDown')) { mi = (mi + (e.code === 'ArrowDown' ? 1 : -1) + missions.length) % missions.length; draw(); }
  };
  addEventListener('keydown', menuKey);
}

export function debrief(res, rep, save, onBack) {
  const el = $('#debrief'); el.style.display = 'flex';
  const s = res.stats, mm = Math.floor(res.time / 60), ss = String(Math.floor(res.time % 60)).padStart(2, '0');
  const row = (k, v, cls = '') => `<div class="dr ${cls}"><span>${k}</span><b>${v}</b></div>`;
  const good = res.z ? [['제압', res.z.kills], ['최고 연속 제압', '×' + res.z.best], ['확보 물자', res.z.items + '/4'], ['얻은 강화', res.z.perks]] : [['사살', s.kills], ['체포', s.arrests], ['인질 구출', s.rescued], s.intel ? ['증거물 회수', s.intel] : null, s.hvt ? ['핵심 인물 생포', '완료'] : null, s.defused ? ['폭발물 해체', '완료'] : null].filter(Boolean);
  const C = rep.camp, onm = (i) => save.ops[i].name;
  const bad = [s.civKilled ? ['인질 사망', s.civKilled] : null, s.badKills ? ['교전 수칙 위반', s.badKills] : null, s.downs ? ['아군 부상', s.downs] : null, s.hvtKilled ? ['핵심 인물 사살', '감점'] : null].filter(Boolean);
  el.innerHTML = `<div class="dbw"><div class="dbh">${gradeBox(res.grade)}<div><h2>${res.win ? '임무 완료' : '임무 실패'}</h2><p>${res.z ? (res.win ? '밴이 도심을 빠져나왔습니다.' : '무리에 막혀 탈출하지 못했습니다.') : bad.length ? '감점 요인이 있습니다.' : '교전 수칙 위반과 아군 피해가 없습니다.'}</p>${gradeRow(res.grade)}</div><div class="dsc"><b>${mm}:${ss}</b>소요 시간</div><div class="dsc"><b>${res.score}</b>점수</div></div>
    <div class="dbg"><div><h3>작전 성과</h3>${good.map(([k, v]) => row(k, v)).join('')}${bad.length ? '<h3>감점 요인</h3>' + bad.map(([k, v]) => row(k, v, 'bad')).join('') : ''}${C.gain.length ? `<h3>얻은 정보</h3>${C.gain.map(([k, v]) => row(k, '+' + v)).join('')}<p class="dnt">보유 정보 ${C.pts} · 다음 작전 준비에 씁니다</p>` : ''}</div>
    <div><h3>분대 보고</h3><div class="dops">${res.ops.map((r, i) => { const o = save.ops[r.idx]; return `<div class="dop${res.ops[i].down ? ' dn' : ''}">${oimg(r.idx)}<div><b>${o.name}</b><small>${res.ops[i].down ? '부상 · ' : ''}사살 ${res.ops[i].kills} · 체포 ${res.ops[i].arrests}</small><small>${rep[i].ups ? `<em>레벨 ${o.lvl} 달성</em>` : '레벨 ' + o.lvl} · 경험치 +${rep[i].gain}</small></div><div class="rxp"><i style="width:${(o.xp / xpNeed(o.lvl)) * 100}%"></i></div></div>`; }).join('')}</div>${C.hurt.length ? `<p class="dnt w">${C.hurt.map(onm).join(', ')} 부상. 다음 작전을 쉬면 회복합니다.</p>` : ''}${C.healed.length ? `<p class="dnt">${C.healed.map(onm).join(', ')} 복귀 가능.</p>` : ''}${C.clue ? `<div class="clue"><h3>${C.clue[0]}</h3><p>${C.clue[1]}</p></div>` : ''}</div></div>
    <div class="rpb" hidden></div>
    <div class="dbf">${res.rec && res.rec.f.length > 10 ? `<button class="cta2" id="rpo">작전 복기</button>` : ''}<button class="cta" id="back">기지 복귀${ic('arrow')}</button></div></div>`;
  let rp = null; const bx = el.querySelector('.rpb'), ro = $('#rpo'), tgl = () => { if (rp) { rp.stop(); rp = null; } else { bx.hidden = false; rp = player(bx, res.rec, (c) => drawMap(c, res.rows)); } bx.hidden = !rp; el.querySelector('.dbg').hidden = !!rp; ro.textContent = rp ? '결과 보기' : '작전 복기'; };
  if (ro) ro.onclick = () => { sfx.click && sfx.click(); tgl(); };
  const back = () => { if (rp) rp.stop(); removeEventListener('keydown', k); el.style.display = 'none'; onBack(); };
  const k = (e) => { if (e.code === 'Enter' || e.code === 'Escape') back(); }; addEventListener('keydown', k);
  $('#back').onclick = back;
}
