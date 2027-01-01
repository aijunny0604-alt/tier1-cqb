// 단축칸 다섯: 쓸 수 있는 물건·드론·로봇을 원하는 키에 건다. 가방 아래 칸에서 정하고, 화면 오른쪽 아래에 같은 줄이 보인다. 전투 식량의 회복도 여기서 센다
import { TECH, TECHK, HANDK, saveGame } from './data.js';
import { info, cnt } from './rpg.js';
import { hold, iconOf, drag } from './bag.js';
import { techUI } from './drone_ui.js';
import { ic } from './icons.js';
import { hud } from './ui.js';
import { sfx } from './audio.js';
export const QK = ['med', 'pill', 'mre', 'plate', 'fl', 'fr', 'ch', ...TECHK, ...HANDK], quickable = (k) => QK.includes(k);
const DEF = () => ({ s: ['med', 'fl', 'fr', 'scout', 'rover'], k: ['Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0'] });
export const quick = { cur: null }; // 지금 판의 단축칸 (가방·장비 화면이 함께 쓴다)
const SHORT = { plate: '방탄판', ch: '문 폭약', scout: '정찰 드론', rover: '정찰 로봇', fpv: '자폭 드론', dog: '네발 로봇', ugv: '무장 로봇', jam: '방해총', radar: '투시 레이더' };
export const shortName = (k) => SHORT[k] || info({ k, n: 1 }).n; // 칸 밑에 적는 짧은 이름
const HAND = ['jam', 'radar'], MEAL = { h: 40, t: 8 };
// 이미 다른 일에 쓰는 키
const USED = { KeyW: '이동', KeyA: '이동', KeyS: '이동', KeyD: '이동', Space: '앉기', ShiftLeft: '질주', ShiftRight: '질주', KeyR: '재장전', KeyQ: '무기 교체', KeyF: '상호작용', KeyV: '투항 권고', KeyG: '섬광탄', KeyT: '수류탄', KeyH: '구급 키트', KeyZ: '진통제', KeyN: '야간 투시경', KeyE: '전술 라이트', KeyB: '레이저', KeyX: '대기 · 집결', KeyC: '팀 명령', KeyK: '드론 화면 창', KeyM: '지도', KeyI: '가방', Tab: '가방', Enter: '작전 마치기', Digit1: '분대 지시', Digit2: '분대 지시', Digit3: '분대 지시', Digit4: '분대 지시', Digit5: '문 밑 미러', Equal: '미니맵 확대', NumpadAdd: '미니맵 확대', Minus: '미니맵 축소', NumpadSubtract: '미니맵 축소' };
const PUNC = { BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backquote: '`' };
const okKey = (c) => /^(Key[A-Z]|Digit\d|Numpad\d|Mouse[34])$/.test(c) || c in PUNC;
export const keyName = (c, long) => (/^Key|^Digit/.test(c) ? c.slice(-1) : /^Numpad/.test(c) ? (long ? '숫자판 ' : '판') + c.slice(-1) : /^Mouse/.test(c) ? (long ? '마우스 옆 ' : '옆') + (c.slice(-1) - 2) : PUNC[c] || c);

export function makeQuick(X) { // X: { S, keys, mouse, kit, pill, throwKey, door, breach, busy, gest }
  const { S, keys } = X, sv = S.save, D = DEF(), q0 = sv.quick || {}, Q = sv.quick = { s: D.s.map((d, i) => (Array.isArray(q0.s) ? (quickable(q0.s[i]) ? q0.s[i] : null) : d)), k: D.k.map((d, i) => (Array.isArray(q0.k) && okKey(q0.k[i]) && !USED[q0.k[i]] ? q0.k[i] : d)), tip: q0.tip || 0 };
  if (new Set(Q.k).size < 5) Q.k = D.k; if (!S.fd) S.mre = 1; const T = quick.cur = { v: 0, cap: -1, msg: '', first: false, redraw: null }; let mt = 0, warmT = 3, was = false;
  const P = () => S.player, bump = () => { T.v++; if (S.fd) { S.fd.dirty = 1; if (S.fd.hq && T.redraw && !drag.on && document.getElementById('gearv')) T.redraw(); } }, put = () => { saveGame(sv); bump(); }, nm = shortName;
  const say = (t) => { T.msg = t; clearTimeout(mt); mt = setTimeout(() => { T.msg = ''; bump(); }, 3600); bump(); }, no = (t) => { sfx.fx('err'); hud.banner('', t); return true; };
  // 지금 쓸 수 있는 수. 도시는 가방에서, 다른 작전은 지급품에서 센다
  const n = (k) => (TECH[k] ? S.tech.count(k) : S.fd && S.fd.tcount ? S.fd.tcount(k) : k === 'med' ? S.medkits : k === 'pill' ? S.pills : k === 'ch' ? S.charges : k === 'fl' ? (S.z ? 0 : S.bangCount) : k === 'fr' ? (S.z ? S.bangCount : 0) : k === 'mre' ? S.mre || 0 : 0);
  const fix = (k) => (k === 'med' ? 'H' : k === 'pill' ? 'Z' : k === 'fl' ? (S.fd || !S.z ? 'G' : '') : k === 'fr' ? (S.fd ? 'T' : S.z ? 'G' : '') : '');
  // ── 전투 식량: 싸움이 멎은 틈에 먹으면 몇 초에 걸쳐 체력이 돌아온다. 맞거나 쏘면 거기서 끝난다 ──
  const near = () => { const p = P(); return S.time - (p.hurtT ?? -99) < 5 || S.time - (p.fireT ?? -99) < 3 || S.reds.some((e) => e.alive && !e.cuffed && e.state !== 'surrender' && (e.zed ? Math.hypot(e.x - p.x, e.z - p.z) < 7 : e.state === 'engage' && Math.hypot(e.x - p.x, e.z - p.z) < 26)); };
  T.eat = () => {
    const p = P(); if (p.down || p.act || p.th != null || p.heal || p.swT > 0) return; if (!(n('mre') > 0)) return no('전투 식량 없음'); if (p.meal) return; if (p.hp >= p.maxHp - 3) { hud.banner('', '체력이 충분합니다'); return; } if (near()) return no('교전 중에는 먹을 수 없다');
    if (S.fd && S.fd.tset) S.fd.tset('mre', n('mre') - 1); else S.mre--; p.meal = { t0: S.time, h: MEAL.h }; X.gest(p, 'pill'); sfx.any(['x:tape'], 0.3, 1.15, { rev: 0 }); setTimeout(() => sfx.kit('pouch', 0.3), 420); hud.banner('', `전투 식량 · ${MEAL.t}초 동안 체력 회복`);
  };
  T.step = (dt) => {
    const p = P(), m = p.meal, op = !!S.fd && (S.fd.open || !!S.fd.hq); if (was && !op) { T.cap = -1; T.msg = ''; T.first = false; } was = op; if (m) { if (p.down || (p.hurtT ?? -99) > m.t0 || (p.fireT ?? -99) > m.t0) { p.meal = null; hud.banner('', '식사 중단'); } else { const g = Math.min(m.h, dt * MEAL.h / MEAL.t); m.h -= g; p.hp = Math.min(p.maxHp, p.hp + g); if (m.h <= 0.001 || p.hp >= p.maxHp) p.meal = null; } }
    if (warmT > 0 && S.time > 1 && (warmT -= dt) <= 0) for (const k of HAND) if (Q.s.includes(k) && n(k) > 0) S.tech.hand.warm(k); // 손장비는 처음 들 때 멈칫하지 않게 미리 준비한다
  };
  // ── 쓰기: 물건마다 원래 있던 길로 보낸다 ──
  T.use = (k, c) => {
    const p = P(), H = S.tech; if (H.aim) { const same = H.aim.q === c; H.cancel(); if (same) return; } if (p.act || p.gCh != null || p.th != null) return;
    if (TECH[k]) { if (p.swT > 0) return; H.choose(k); if (H.aim && !H.aim.m) { H.aim.q = c; techUI.tip('놓으면 던지기 · 오른쪽 누르기 취소'); } return; }
    if (!(n(k) > 0)) return no(`${nm(k)} 없음`);
    if (k === 'med') X.kit(); else if (k === 'pill') X.pill(); else if (k === 'mre') T.eat(); else if (k === 'plate') { const i = S.fd ? S.fd.bag.findIndex((e) => e.k === k) : -1; if (i >= 0) S.fd.act.use(i); }
    else if (k === 'ch') X.breach(); else { if (H.hand.k) H.hand.put(1); keys[c] = true; X.throwKey(c, k === 'fr'); }
  };
  // ── 등록 ──
  T.set = (i, k) => { if (!quickable(k)) { sfx.fx('err'); say('단축칸에 넣을 수 없는 물건입니다'); return false; } const j = Q.s.indexOf(k); if (j === i) return true; if (j >= 0) Q.s[j] = Q.s[i]; Q.s[i] = k; if (HAND.includes(k) && n(k) > 0) S.tech.hand.warm(k); sfx.kit('pouch', 0.3); say(`${nm(k)} · ${keyName(Q.k[i], 1)}${S.fd && S.fd.hq && !(n(k) > 0) ? ' · 가방에 없음' : ''}`); put(); return true; };
  T.clear = (i) => { if (!Q.s[i]) return; say(`${nm(Q.s[i])} 비움`); Q.s[i] = null; sfx.kit('pouch', 0.2); put(); };
  T.swap = (i, j) => { T.msg = ''; [Q.s[i], Q.s[j]] = [Q.s[j], Q.s[i]]; sfx.kit('pouch', 0.3); put(); };
  T.grab = (i) => { T.cap = T.cap === i ? -1 : i; T.msg = ''; sfx.click(); bump(); };
  const bind = (c) => { const i = T.cap; if (c === 'Escape') { T.cap = -1; T.msg = ''; bump(); return; } const o = Q.k.indexOf(c); if (o === i) { T.cap = -1; bump(); return; } if (USED[c]) { sfx.fx('err'); say(`이미 ${USED[c]}에 쓰는 키입니다`); return; } if (o >= 0) { sfx.fx('err'); say(`이미 ${o + 1}번째 칸에 쓰는 키입니다`); return; } if (!okKey(c)) { sfx.fx('err'); say('쓸 수 없는 키입니다'); return; } Q.k[i] = c; T.cap = -1; sfx.confirm(); say(`${i + 1}번째 칸 · ${keyName(c, 1)}`); put(); };
  const hov = (s) => document.querySelector(s);
  // 가방과 은신처 장비 화면의 끌어 놓기에 단축칸을 끼운다. keyOf: 끌어온 물건의 이름표
  T.wire = (H, keyOf) => ({ ...H, slot: T.grab, use: (s, i, e) => (s === 'q' ? sfx.click() : H.use(s, i, e)), out: (s, i, e) => (s === 'q' ? T.clear(+i) : H.out(s, i, e)), move: (s, i, z, e) => { const q = /^q\d$/.test(z) ? +z[1] : -1; if (s === 'q') return q >= 0 ? T.swap(+i, q) : T.clear(+i); if (q < 0) return H.move(s, i, z, e); const k = keyOf(s, i); if (k) T.set(q, k); } });
  // ── 입력: 먹은 입력은 true ──
  T.hqKey = (c, rep) => { if (!document.getElementById('gearv')) return false; if (T.cap >= 0) { if (!rep) bind(c); return true; } const i = Q.k.indexOf(c), t = i >= 0 && hov('#gearv [data-s="bag"]:hover,#gearv [data-s="st"]:hover'); if (!t || rep) return false; const R = sv.rpg, e = (t.dataset.s === 'st' ? R.stash : R.bag)[t.dataset.i]; if (e) T.set(i, e.k); return true; };
  T.key = (c, rep) => {
    const F = S.fd, H = S.tech; if (F && F.open) { if (T.cap >= 0) { if (!rep) bind(c); return true; } const i = Q.k.indexOf(c); if (i < 0) return false; if (rep || X.mouse.down) return true; const t = hov('#inv [data-s="bag"]:hover'); if (t && F.bag[t.dataset.i]) T.set(i, F.bag[t.dataset.i].k); return true; }
    const i = Q.k.indexOf(c); if (i < 0 || S.state !== 'play') return false; if (H.ctl) return false;
    if (H.pick) { const m = /^Digit([1-7])$/.exec(c); if (m && +m[1] <= document.querySelectorAll('#techpick .c').length) return false; if (!rep) T.reg(c); return true; } // 장비 판에 있는 번호는 고르기가 먼저다
    if (rep) return true; const p = P(); if (p.down || S.hold || S.cine || H.fin || X.busy()) return true; if (Q.s[i]) T.use(Q.s[i], c); return true;
  };
  T.reg = (c) => { const i = Q.k.indexOf(c), t = i >= 0 && hov('#techpick .c:hover'); if (!t || !T.set(i, t.dataset.k)) return false; techUI.note(`${nm(t.dataset.k)} · ${keyName(c, 1)} 키에 등록`); return true; };
  T.keyOf = (k) => { const i = Q.s.indexOf(k); return i < 0 ? '' : keyName(Q.k[i]); };
  T.up = (c) => { const A = S.tech && S.tech.aim; if (A && A.q === c && !S.paused) S.tech.toss(); };
  // ── 가방 아래 칸 ──
  T.bar = (bag) => {
    if (!Q.tip) { Q.tip = 1; T.first = true; saveGame(sv); } const t = T.msg || (T.cap >= 0 ? '원하는 키를 누르세요 · Esc 취소' : T.first ? (S.fd && S.fd.hq ? '물건을 아래로 끌면 단축 키로 씁니다' : '물건을 아래 칸으로 끌면 단축 키로 씁니다') : '');
    return `<div class="qbar"><div class="gh"><span>단축칸</span><em class="${T.cap >= 0 || T.msg ? 'on' : ''}">${t}</em></div><div class="qrow">${Q.s.map((k, i) => { const e = k && { k, n: 1 }, c = k ? (bag ? cnt(bag, k) : n(k)) : 0; return `<div class="qc"><div class="qs${k ? (c ? '' : ' no') : ' e'}" data-z="q${i}" ${k ? `data-s="q" data-i="${i}" data-r="${hold(e, { tip: '끌어서 자리 바꾸기 · 오른쪽 클릭 비우기' })}"` : ''}>${k ? `<img src="${iconOf(e)}" alt="" draggable="false">${c ? `<b>${c}</b>` : '<em>없음</em>'}<span>${nm(k)}</span>` : '<span>비었음</span>'}</div><button class="qkb${T.cap === i ? ' on' : ''}" data-qk="${i}">${T.cap === i ? '···' : keyName(Q.k[i], 1)}</button></div>`; }).join('')}</div></div>`;
  };
  // ── 화면 줄: 바뀐 때만 다시 그린다 ──
  T.hud = () => {
    const el = hov('#weapon .qkr'); if (!el) return; const L = [], p = P(); Q.s.forEach((k, i) => { if (!k) return; const u = TECH[k] && S.tech.list.find((q) => q.k === k && q.mode !== 'dead' && q.mode !== 'fall'), c = n(k), b = TECH[k] ? (u ? u.bat : S.tech.bat[k] ?? 1) : k === 'mre' && p.meal ? 1 - p.meal.h / MEAL.h : 1; L.push([k, keyName(Q.k[i]), c, fix(k), (c > 0 || u) && b < 0.99 ? Math.round(b * 25) * 4 : -1, u || S.tech.hand.k === k || (k === 'mre' && p.meal) || (k === 'med' && p.heal) ? 1 : 0, u ? (u.mode === 'back' ? '복귀 중' : u.mode === 'ctl' || (u.by && u.mode === 'auto') ? '조종 중' : u.fol ? '동행 중' : u.mode === 'toss' ? '던짐' : '감시 중') : S.tech.hand.k === k ? '사용 중' : k === 'mre' && p.meal ? '먹는 중' : k === 'med' && p.heal ? '치료 중' : TECH[k] && c > 0 && b < 0.99 ? '충전 중' : '']); });
    const E = S.fd ? [] : ['med', 'pill', S.z ? 'fr' : 'fl'].filter((k) => !Q.s.includes(k)).map((k) => [k, fix(k), n(k), '', -1, k === 'med' && p.heal ? 1 : 0, k === 'med' && p.heal ? '치료 중' : '']); // 가방이 없는 작전: 칸에 없는 기본 물건은 왼쪽에 같은 모양으로 덧붙인다
    const h = JSON.stringify([L, E]); if (el._k === h) return; el._k = h;
    el.innerHTML = [...E, ...L].map(([k, key, c, f, b, on, t], i) => `<div class="q${c || on ? '' : ' no'}${on ? ' on' : ''}${i < E.length ? ' x' : ''}${k === 'med' || k === 'pill' || k === 'fl' ? ' lt' : k === 'plate' ? ' dk' : /^(scout|rover|fpv|dog|ugv)$/.test(k) ? ' dv' : ''}"><div class="bx"><img src="${iconOf({ k })}" alt=""><kbd>${key}</kbd>${f && f !== key ? `<u>${f}</u>` : ''}${t ? `<em>${t}</em>` : c ? `<b>×${c}</b>` : '<b>없음</b>'}${b >= 0 ? `<i><i style="width:${b}%"></i></i>` : ''}</div><p>${nm(k)}</p></div>`).join('');
  };
  return T;
}
// 마우스 옆 단추를 키처럼 넘긴다. 브라우저의 뒤로 가기는 막는다
export function sideButtons(live, down, up) {
  const f = (h) => (e) => { if (e.button !== 3 && e.button !== 4) return; e.preventDefault(); if (live()) h('Mouse' + e.button); };
  addEventListener('mousedown', f(down), true); addEventListener('mouseup', f(up), true); addEventListener('auxclick', f(() => {}), true);
}
