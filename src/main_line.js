// 메인 줄기: 의뢰 사이의 단계(만나기 · 살피기 · 전하기), '지금 할 일'과 길 안내, 장마다 달라지는 도시
import * as THREE from 'three';
import { hangCloth } from './cloth.js';
import { TOWN, prop, squash } from './town.js';
import { fitProp } from './assets.js';
import { hangarProp } from './hangar.js';
import { hud } from './ui.js';
import { sfx } from './audio.js';
import { STATIONS, BASES } from './hq.js';
import { ro } from './words.js';
import { talkUI } from './base.js';
import { CVSAY } from './convoy_data.js';
import { CHAP, MAINQ, TALK, STEPS, NOTES, NEXT, FOLKS, chapOf, nextMain, stepNote } from './story.js';
import { rpg, QUESTS, BLD, openQ, add, isMain, mainState } from './rpg.js';
const hyp = Math.hypot, W = TOWN.W, PI = Math.PI, qOf = (id) => QUESTS.find((q) => q.id === id);
const SIDE = ['q6', 'q7', 'q14', 'q15'];
// 장마다 켜지는 불. 들어갈 때 한 번 정해지는 벽·바닥 조명에 보탠다
export function cityLamps(save) {
  const c = chapOf(rpg(save)), w = (x, z, h, r, k, col = 0xffd2a0) => ({ x, z, h, r, c: new THREE.Color(col).multiplyScalar(k) });
  return [w(35.4, 20.4, 2.1, 7, 1.15), ...(c >= 1 ? [w(10.6, 22.8, 2.3, 8, 1.3), w(17.6, 23.4, 2.3, 8, 1.3)] : []), ...(c >= 2 ? [w(101.6, 42.6, 2.2, 7, 1.1)] : [])];
}

export function makeLine(F, K) { // K: { S, G, save, X, lv, dist2, away, busy, opened, lvUp, lvLine, rewards, saveGame, folkNew }
  const { S, G, save, X } = K, R = rpg(save), p = S.player; let t = 0, wait = 0, mute = null, sug = null, calmT = 0;
  const old = !R.ml, ml = R.ml = R.ml || { d: {}, card: chapOf(R) }; ml.d = ml.d || {}; if (R.cur && R.cur === nextMain(R)) ml.d[R.cur] = 1;
  if (old) { const id = nextMain(R), s = STEPS[id]; if (s && s.k === 'give' && !s.pick) ml.d[id] = 1; } // 메인 줄기가 없던 때의 저장: 고맙다는 무전까지 이미 들은 심부름은 지난 것으로 친다
  const st = () => mainState(save), C = city(X, G, S, R, F);
  const desk = () => { const b = F.homeB(), s = STATIONS.find((q) => q.k === 'quest' && (b.i ? q.x > 60 : q.x < 60)); return { k: 'pt', x: s.x, z: s.z + 0.5, n: s.n }; };
  const noteAt = (s) => { const n = NOTES.find((x) => x.id === s.note), it = F.items.find((i) => !i.got && i.e.k === 'note:' + s.note); return it || { x: n.at[0], z: n.at[1] }; };
  // 레벨이 모자랄 때 지금 할 만한 일 하나: 가까운 사건 → 옆 의뢰 → 거리에서 기다리는 사람 → 신고 기다리기
  function suggest() {
    if (sug && sug.ok()) return sug; const e = F.ev.filter((s) => s.know && s.state === 'open' && !s.main).sort((a, b) => K.dist2(a) - K.dist2(b))[0];
    if (e) return (sug = { t: `${e.n} · ${BLD[e.b].n}`, d: () => K.dist2(e), pin: { k: 'ev', b: e.b }, key: 'e' + e.id, ok: () => e.state === 'open' && !e.off });
    const j = cvj(); if (j) { const go = cvOn() || j; const D = R.cv ? F.cargo.cv.pt() || desk() : desk(); return (sug = { t: `운송 '${go.n}'`, d: () => hyp(D.x - p.x, D.z - p.z), pin: { k: 'pt', x: D.x, z: D.z, n: D.n || '물자 트럭' }, key: 'v' + (R.cv ? 1 : 0) + D.x, ok: () => cvj() === j && !(F.ev.some((s) => s.know && !s.main && s.state === 'open') && !R.cv) && (R.cv ? sug.key[1] === '1' && R.cv.st === 0 : sug.key[1] === '0' && desk().x === D.x) }); }
    const q = SIDE.map(qOf).find((x) => openQ(save, x) && !R.done[x.id]), f = !q && K.folkNew();
    if (q) { const D = desk(); return (sug = { t: `의뢰 '${q.n}'`, d: () => hyp(D.x - p.x, D.z - p.z), pin: D, key: 's' + q.id + D.x, ok: () => openQ(save, q) && !R.done[q.id] && !F.ev.some((s) => s.know && !s.main && s.state === 'open') && desk().x === D.x }); }
    if (f) return (sug = { t: `${f.q.who}의 부탁 · ${f.q.where}`, d: () => hyp(f.u.x - p.x, f.u.z - p.z), pin: { k: 'pt', x: f.u.x, z: f.u.z, n: f.q.who }, key: 'f' + f.q.id, ok: () => K.folkNew() === f });
    F.next = Math.min(F.next, 6); sug = null; return { t: F.inBase ? '거리로 나가 신고 받기' : '거리에서 새 신고 기다리기', d: () => -1, pin: null, key: 'w' };
  }
  const cvOn = () => (R.cv ? F.cargo.cv.jobs().on : null);
  const cvj = () => (F.cargo && F.cargo.cv ? F.cargo.cv.main() : null); // 메인 줄기에 걸린 운송 작전(convoy_data.js)
  // 길 안내가 가리킬 곳
  function target() {
    const m = st(); if (R.cur) { const s = F.main(); return s ? { key: 'c' + R.cur, k: 'ev', b: s.b, m: 1 } : null; }
    if (m.k === 'step') { const s = m.s, a = s.k === 'look' ? noteAt(s) : { x: s.at[0], z: s.at[1] }; return { key: 's' + m.q.id + (a.x | 0) + ',' + (a.z | 0), k: 'pt', x: a.x, z: a.z, n: s.who || '기록' }; }
    if (m.k === 'go') return m.off || (F.inBase && m.q.id === 'q1') ? { key: 'b' + desk().x, ...desk() } : place(m.q);
    if (m.k === 'lv') { const g = suggest(); return g.pin ? { key: g.key, ...g.pin } : null; } return null;
  }
  const place = (q) => { const r = BLD[q.b].r; return { key: 'p' + q.id, k: 'bld', b: q.b, n: BLD[q.b].n, x: (r[0] + r[2] + 1) / 2, z: (r[1] + r[3] + 1) / 2 }; };
  function pin() { // 손으로 꽂은 핀이 먼저다. 우리가 꽂은 것만 바꾼다
    const P = F.pin; if (P && !P.auto && !P.m) return; const w = target(); if (!w) { if (P && P.auto) F.pinTo(null); mute = null; return; }
    if (P && P.key === w.key) return; if (!P && mute === w.key) return; if (mute !== w.key) mute = null; F.pinTo({ ...w, auto: 1 });
  }
  const userPin = (P) => { mute = P ? null : (target() || {}).key || null; F.pinTo(P); if (!P) mute = mute || 'x'; };
  // ── 단계 ──
  const spot = () => { const m = st(); return m.k === 'step' && m.s.at && !R.cur ? m : null; };
  const near = () => { const m = spot(); return m && hyp(m.s.at[0] - p.x, m.s.at[1] - p.z) < m.s.r ? m : null; };
  const face = () => { const m = spot(); if (!m) return null; const u = C.unit(m.s.npc) || { x: m.s.at[0], z: m.s.at[1] }; return { s: m.s, x: u.x, z: u.z, d: hyp(u.x - p.x, u.z - p.z), on: !!near() }; };
  function use() {
    const m = near(); if (!m || p.down) return false; if (S.reds.some((e) => e.alive && e.state === 'engage' && hyp(e.x - p.x, e.z - p.z) < 9)) { hud.banner('', '주변부터 정리해야 한다'); return true; }
    const s = m.s, u = C.unit(s.npc), done = (o) => { F.closeTalk(); finish(m.q.id, s, o); }; if (F.open) F.toggle(false); F.hq = 'talk'; S.hold = true; X.freeze(); sfx.kit('turn', 0.3);
    if (u && s.npc !== 'post') { u.ang = Math.atan2(p.x - u.x, p.z - u.z); u.mesh.rotation.y = u.ang; }
    talkUI.show({ u, main: { ...s, L: [...s.L, ...(s.by && s.by[ml.v] ? [s.by[ml.v]] : [])], ch: m.ch }, done, close: F.closeTalk }); return true;
  }
  function finish(id, s, o) {
    ml.d[id] = 1; if (s.npc) C.hush(s.npc); if (s.a) ml.said = id; const z = (TALK[s.after] || {}).z || [], L = s.k === 'look' ? z.slice(s.hold) : s.last ? z.slice(s.last) : [];
    if (o) { ml.v = o.v; for (const g of o.gift) add(R.stash, JSON.parse(JSON.stringify(g))).nw = 1; L.push(...z, o.say); }
    const was = K.opened(), U = K.lvUp(s.xp); F.tq.push(...L); F.tk = 0.7; wait = 1.4; K.saveGame(save); card(s, s.xp, U, was, o && o.gift);
  }
  // 이야기 한 단계를 마쳤다: 작은 완료 판
  function card(s, xp, U, was, gift) { hud.banner('이야기 진행', '', { p: 2, rew: { kind: 'step', n: s.t, it: K.rewards(gift), m: 0, xp, cuffs: 0, lv: K.lvLine(U, was, true), ...F.gain } }); }
  const clue = () => { const m = st(); return m.k === 'step' && m.s.note && !R.cur ? 'note:' + m.s.note : null; };
  // 기록을 주웠다. 돌려주는 값: 덤으로 줄 경험치
  function noted(id) { const q = stepNote(id), s = q && STEPS[q]; if (!s || R.done[q]) return 0; if (R.done[s.after]) { F.tq.push(...((TALK[s.after] || {}).z || []).slice(s.hold)); F.tk = 0.7; wait = 1.4; } return s.xp; }
  // 의뢰를 처음 끝냈다: 다음 단계에서 들을 말은 남겨 두고 나머지만 무전으로
  function ended(id) { const m = st(), z = (TALK[id] || {}).z || []; F.tq.push(...(m.k === 'step' && m.s.after === id ? z.slice(0, m.s.hold) : z)); F.tk = 4; wait = 3; }
  const calm = () => !F.hq && !F.open && !p.down && S.state === 'play' && !K.busy();
  // ── 매 순간 ──
  function tick(dt) {
    C.live(dt); if (F.tk > 0 && F.tq.length) wait = Math.max(wait, 0.8); if ((wait -= dt) < 0) wait = 0; if ((t -= dt) > 0) return; t = 0.4; const m = st(), ok = calm() && !F.tq.length && !wait; calmT = ok ? calmT + 0.4 : 0;
    C.sync(ml, F.inBase); if (calmT > 0.7) {
      // 새 장 이야기: 앞 장의 마지막 이야기까지 들은 다음
      if (m.ch > ml.card) { ml.card = m.ch; K.saveGame(save); calmT = -0.6; const c = CHAP[m.ch]; F.story(`${m.ch + 1}장`, c.n, [c.d]); return; }
      if (m.k === 'end' && R.end && !ml.tail && !R.cur) { ml.tail = 1; F.tq.push(...NEXT.say); F.tk = 1; K.saveGame(save); }
      if (cvj() && !ml.cvs && !R.cv && !R.cur && (m.k !== 'end' || ml.tail)) { ml.cvs = 1; F.tq.push(...CVSAY); F.tk = 1; hud.hint('운송 작전 · 게시판에서 받을 수 있다'); K.saveGame(save); }
      if (m.k === 'go' && !m.off && !R.cur && !(F.inBase && m.q.id === 'q1')) { const B = BLD[m.q.b]; if (K.away(B.r, ml.re === m.q.id ? (B.out ? 24 : 12) : B.out ? 10 : 4)) { ml.re = 0; F.accept(m.q, 1); } }
      else if (calmT > 2) C.chat(p, ml, R, chapOf(R), m.k === 'step' && m.s.npc, (n, x) => { F.tq.push([n, x]); F.tk = 0.1; });
    }
    pin();
  }
  // ── 글 ──
  const tag = (m) => `<small class="mlt">메인 · ${m.ch + 1}장</small>`;
  // 목표 칸: 다른 의뢰를 하는 동안에는 비운다
  function panel() {
    const m = st(), j = m.k === 'end' && cvj(); if (R.cur || (m.k === 'end' && !j)) return null; if (j) { const on = cvOn(); if (on && on !== j) return { t: `<small class="mlt">운송</small>${on.n}`, L: '' }; return { t: `<small class="mlt">${NEXT.n}</small>${j.n}`, L: R.cv ? '' : `<div class="ob"><span>게시판에서 운송 받기</span></div>` }; } const ob = (a, b, c = '') => `<div class="ob"><span class="${c}">${a}</span>${b ? `<em>${b}</em>` : ''}</div>`;
    if (m.k === 'step') { const s = m.s; return { t: tag(m) + s.n, L: ob(s.t) }; }
    if (m.k === 'lv') { const g = suggest(); return { t: tag(m) + m.q.n, L: ob(`레벨 ${m.q.lv}에 시작`, `경험치 ${m.xp} 남음`) + ob(`지금 할 일: ${g.t}`), ev: g.pin && g.pin.k === 'ev' ? g.pin.b : 0 }; }
    if (m.off || (F.inBase && m.q.id === 'q1')) return { t: tag(m) + m.q.n, L: ob('게시판에서 의뢰 받기') };
    const B = BLD[m.q.b]; return { t: tag(m) + m.q.n, L: ob(ml.re === m.q.id ? `${B.n}에서 물러나면 다시 시작` : `${ro(B.n)} 이동`) };
  }
  // 게시판과 지도에 쓰는 한 줄. 다른 의뢰를 하는 동안에는 그 의뢰가 지금 할 일이고 메인은 다음(nx)이다
  function todo() { const q = R.cur && qOf(R.cur), m = st(); if (!q || (m.k !== 'end' && m.q.id === q.id)) return mainTodo(); const t = m.k === 'end' ? null : mainTodo(); return { n: q.n, t: `${ro(BLD[q.b].n)} 이동`, b: q.b, nx: t && (m.k === 'lv' ? `${t.n} · 레벨 ${m.q.lv}에 시작` : m.k === 'step' ? m.s.t : t.n) }; }
  function mainTodo() { const m = st(); if (m.k === 'end') { const j = cvj(); return j ? { n: (cvOn() || j).n, t: R.cv && R.cv.id !== j.id ? '검은 부두 트럭을 세운다' : R.cv ? '물자 트럭을 의무대까지' : '게시판에서 운송 받기' } : null; } if (m.k === 'step') return { n: m.s.n, t: m.s.t }; if (m.k === 'lv') return { n: m.q.n, t: `레벨 ${m.q.lv}에 시작 · 경험치 ${m.xp} 남음 · 지금 할 일: ${suggest().t}` }; const at = BLD[m.q.b].n; return !R.cur && (m.off || (F.inBase && m.q.id === 'q1')) ? { n: `게시판에서 ${m.q.n} 받기`, t: `받은 뒤 ${ro(at)} 이동`, b: m.q.b } : { n: m.q.n, t: at, b: m.q.b }; }
  // 지도의 가는 곳 목록에 넣을 메인 자리(진행 중인 의뢰는 사건 목록에 이미 있다)
  const spotPin = () => { const m = st(), j = m.k === 'end' && !R.cv && !R.cur && cvj(); if (j) return { key: 'cvb', ...desk(), at: j.n }; if (R.cur || m.k === 'end' || m.k === 'lv') return null; const w = target(); return w && { ...w, at: m.k === 'step' ? m.s.n : m.q.n }; };
  const fail = (id) => { if (isMain(id)) ml.re = id; }, off = (id) => { if (id && id === nextMain(R)) ml.off = id; }, took = (id) => { ml.d[id] = 1; if (ml.off === id) ml.off = 0; ml.re = 0; const s = ml.said === id; ml.said = 0; return s; };
  // 메인이 곧 쓸 곳(지금 의뢰와 그다음 의뢰, 그 앞에서 살필 기록)과 류건의 배에는 새 사건을 만들지 않는다
  const block = (b) => { const m = st(); if (m.k === 'end') return false; if (b === 'deck' || b === 'ship') return true; const i = MAINQ.indexOf(m.q.id); return MAINQ.slice(i, i + 2).some((id) => { const s = STEPS[id]; return qOf(id).b === b || !!(s && s.note) && NOTES.find((n) => n.id === s.note).b === b; }); };
  // 의뢰를 받을 때의 무전: 앞에서 고른 쪽에 따라 한마디가 먼저 붙는다
  const brief = (id) => { const o = STEPS[id] && (STEPS[id].pick || []).find((x) => x.v === ml.v), a = (TALK[id] || {}).a || []; return o && o.lead ? [o.lead, ...a] : a; };
  return { state: st, resume: () => { mute = null; if (F.pin && !F.pin.auto) F.pinTo(null); pin(); }, target, todo, panel, use, near, spot, face, tick, clue, noted, noteCard: (id, xp, U, was) => card(STEPS[stepNote(id)], xp, U, was), ended, userPin, spotPin, fail, off, took, brief, block, city: C, ml, setup: () => C.setup(ml) };
}

// ───────── 장마다 달라지는 도시 ─────────
const M = (color, roughness = 0.85, metalness = 0, o = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...o });
const sheet = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
function city(X, G, S, R, F) {
  const LV = [], ppl = {}, all = new THREE.Group(); let beam = null, lens = null, ct = 0; const said = {};
  const blk = (L, on) => { for (const [x, z] of L) { const i = x + z * W; if (on && G.t[i] === 0) G.t[i] = 2; } }, clear = (L) => !S.units.some((u) => u.alive && L.some(([x, z]) => hyp(u.x - x - 0.5, u.z - z - 0.5) < 1.5));
  const stageOn = { 0: () => true, 1: () => chapOf(R) >= 1, 2: () => chapOf(R) >= 2, open: (m) => chapOf(R) >= 1 && m.v === 'open', close: (m) => chapOf(R) >= 1 && m.v === 'close' };
  function set(k, cells, f) { const g = new THREE.Group(), box = []; const o = { g, put(m, x, z, a = 0, y = 0) { if (!m) return null; m.position.set(x, y, z); m.rotation.y = a; m.traverse((q) => { if (q.isMesh) q.castShadow = q.receiveShadow = true; }); g.add(m); return m; }, box(w, h, d, m, x, y, z, rx = 0, ry = 0) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.rotation.set(rx, ry, 0); box.push(b); return b; } }; f(o); if (box.length) { const s = new THREE.Group(); s.add(...box); g.add(squash(s)); } g.visible = false; all.add(g); LV.push({ k, g, cells, on: false }); }
  const plate = (t, w, c = '#e7e2d2', bg = '#28332c') => new THREE.Mesh(new THREE.PlaneGeometry(w, w / 4), new THREE.MeshStandardMaterial({ roughness: 0.8, map: sheet(512, 128, (x, a, b) => { x.fillStyle = bg; x.fillRect(0, 0, a, b); x.strokeStyle = c; x.globalAlpha = 0.5; x.lineWidth = 4; x.strokeRect(9, 9, a - 18, b - 18); x.globalAlpha = 1; x.fillStyle = c; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '700 68px "Pretendard Variable",sans-serif'; x.fillText(t, a / 2, b / 2 + 4, a - 50); }) }));
  let glow = null; const pool = (o, x, z, r) => { glow = glow || new THREE.MeshBasicMaterial({ color: 0xffc58a, transparent: true, opacity: 0.16, depthWrite: false, blending: THREE.AdditiveBlending, map: sheet(128, 128, (c) => { const q = c.createRadialGradient(64, 64, 4, 64, 64, 63); q.addColorStop(0, '#fff'); q.addColorStop(0.5, '#666'); q.addColorStop(1, '#000'); c.fillStyle = q; c.fillRect(0, 0, 128, 128); }) }); const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2).rotateX(-PI / 2), glow); m.position.set(x, 0.03, z); o.g.add(m); };
  const cot = () => fitProp(['vintage_day_bed'], 1.8, 0.85, 0.8, true), card = (s = 0.5) => fitProp(['cardboard_box_01'], s, s, s), wood = () => fitProp(['wooden_crate_02'], 0.75, 0.75, 0.75);
  function build() {
    const steel = M(0x3a4042, 0.6, 0.5), tarp = M(0x59604a, 0.95), trim = M(0x474d3b, 0.95), bulb = new THREE.MeshBasicMaterial({ color: 0xffdcae });
    // 의무 천막: 뒤쪽 침대 위로만 천을 쳐서 위에서도 사람이 보인다
    set(0, [[33, 18], [34, 18], [36, 18], [37, 18], [37, 19]], (o) => { for (const x of [32.9, 35.5, 38.1]) { o.box(0.06, 2.1, 0.06, steel, x, 1.05, 17.6); o.box(0.06, 1.75, 0.06, steel, x, 0.87, 19.3); } o.box(5.4, 0.035, 1.85, tarp, 35.5, 1.95, 18.42, 0.19); for (const x of [32.85, 35.5, 38.15]) o.box(0.09, 0.05, 1.87, trim, x, 1.965, 18.42, 0.19); for (const [w, h, d, m, y, z, k] of [[5.4, 0.2, 0.03, trim, 1.68, 19.34, 'flap'], [5.3, 1.2, 0.03, tarp, 1.2, 17.58, 'drape']]) { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, d, 30, k === 'flap' ? 1 : 5, 1), m); o.put(q, 35.5, z, 0, y); hangCloth(q, k); }
      o.put(cot(), 33.9, 18.55, 0); o.put(sc(hangarProp('crate'), 0.8), 37.3, 18.6, 0.1); o.put(card(0.5), 37.4, 19.5, 0.3); o.put(card(0.42), 37.25, 18.55, -0.3, 0.52); const s = plate('의무대', 1.7); s.rotation.x = -0.62; s.position.set(35.5, 1.86, 19.42); o.g.add(s); o.box(0.1, 0.12, 0.1, bulb, 34.3, 1.6, 19.3); o.box(0.1, 0.12, 0.1, bulb, 36.7, 1.6, 19.3); pool(o, 35.5, 20.3, 2.8); });
    // 1장 뒤: 경찰서 앞 등과 초소
    set(1, [[10, 22], [17, 23], [12, 24], [13, 24], [16, 24]], (o) => { for (const [x, z, a] of [[10.5, 22.5, 0.5], [17.5, 23.5, -0.5]]) { o.box(0.07, 2.2, 0.07, steel, x, 1.1, z); for (const r of [0, PI / 2]) o.box(0.7, 0.05, 0.07, steel, x, 0.04, z, 0, r); o.box(0.62, 0.26, 0.12, steel, x, 2.2, z, 0.5, a); o.box(0.52, 0.18, 0.02, bulb, x + Math.sin(a) * 0.07, 2.17, z + 0.07, 0.5, a); pool(o, x + Math.sin(a) * 0.9, z + 0.9, 2.6); }
      const b = prop('concrete_road_barrier_02'); o.put(b, 13, 24.5, 0); const s = plate('신고 받습니다', 1.5, '#e7e2d2', '#1d2c3c'); s.rotation.x = -0.75; s.position.set(13, 0.98, 24.8); o.g.add(s); o.put(wood(), 16.5, 24.5, 0.2); o.put(sc(hangarProp('radio'), 0.95), 16.5, 24.45, 0.2, 0.75); });
    // 2장 뒤: 천막에 침대와 물자, 항구 초소 앞에 물자
    set(2, [[39, 20], [39, 21], [33, 20], [101, 41], [102, 41], [103, 42]], (o) => { o.put(cot(), 33.4, 20.4, PI / 2); o.put(wood(), 39.45, 20.5, 0.1); o.put(card(0.55), 39.5, 21.4, 0.4); o.put(card(0.45), 39.45, 20.5, 0.6, 0.76); o.put(sc(hangarProp('crate'), 0.8), 101.6, 41.5, 0.05); o.put(wood(), 102.6, 41.5, -0.2); o.put(card(0.5), 101.6, 41.5, 0.5, 0.5); o.put(card(0.55), 103.5, 42.5, 0.2); o.box(0.07, 2.1, 0.07, steel, 101.05, 1.05, 41.1); o.box(0.3, 0.14, 0.3, bulb, 101.05, 2.1, 41.1); pool(o, 101.9, 42.7, 2.6); });
    // 고른 쪽: 방송이면 벽보와 모아 온 물건, 한서윤에게만이면 초소로 온 보급 상자
    set('open', [[50, 40], [37, 27]], (o) => { for (const [x, z] of [[50.5, 40.4], [37.5, 27.4]]) { for (const q of [-0.6, 0.6]) o.box(0.05, 1.3, 0.05, steel, x + q, 0.65, z); const s = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.9), M(0xffffff, 0.95, 0, { map: sheet(416, 288, (c, a, b) => { c.fillStyle = '#e6dfca'; c.fillRect(0, 0, a, b); c.fillStyle = '#a8321f'; c.font = '800 46px "Pretendard Variable",sans-serif'; c.textAlign = 'center'; c.fillText('우리는 안다', a / 2, 66); c.fillStyle = '#23211b'; c.font = '700 34px "Pretendard Variable",sans-serif'; c.fillText('오스렌 바이오', a / 2, 122); c.fillText('냉동 컨테이너 한 개', a / 2, 170); c.fillText('봉쇄 나흘 전', a / 2, 218); }) })); s.rotation.x = -0.7; s.position.set(x, 1.05, z); o.g.add(s); s.castShadow = true; } });
    set('close', [[97, 38], [98, 38]], (o) => { o.put(sc(hangarProp('crate'), 0.9), 97.6, 38.5, 0); o.put(sc(hangarProp('crate'), 0.9), 98.6, 38.5, 0.08); o.put(sc(hangarProp('ammo'), 1.1), 97.6, 38.5, 0.3, 0.58); o.put(sc(hangarProp('ammo'), 1.1), 98.5, 38.5, -0.2, 0.58); });
    // 등대: 부두 남쪽 끝. 배를 치는 동안만 꺼진다
    set('sea', [[136, 60], [137, 60], [136, 61], [137, 61]], (o) => { const cyl = (r0, r1, h, y, m) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, 28), m); c.castShadow = c.receiveShadow = true; c.position.set(137, y, 61); o.g.add(c); return c; }, wh = M(0xc9c4b6, 0.85), rd = M(0x8e2a1c, 0.7); cyl(0.98, 1.05, 0.35, 0.17, M(0x5a5a55, 0.95)); cyl(0.78, 0.9, 1.3, 1, wh); cyl(0.7, 0.78, 1, 2.15, rd); cyl(0.62, 0.7, 1.2, 3.25, wh); cyl(0.86, 0.86, 0.07, 3.88, steel); lens = cyl(0.36, 0.36, 0.5, 4.17, new THREE.MeshBasicMaterial({ color: 0x23282a })); for (let i = 0; i < 6; i++) o.box(0.04, 0.54, 0.04, steel, 137 + Math.cos(i * PI / 3) * 0.44, 4.17, 61 + Math.sin(i * PI / 3) * 0.44); cyl(0.05, 0.52, 0.3, 4.58, rd);
      const g = new THREE.BufferGeometry(), P = [], C = [], I = [], row = [[0.4, 0.3, 1], [5, 0.75, 0.62], [13, 1.6, 0.25], [24, 2.7, 0]]; row.forEach(([x, w, k], i) => { P.push(x, 0, -w, x, 0, 0, x, 0, w); C.push(0, 0, 0, 0.15 * k, 0.125 * k, 0.08 * k, 0, 0, 0); if (i) { const a = i * 3, b = a - 3; for (const q of [0, 1]) I.push(b + q, b + q + 1, a + q, a + q, b + q + 1, a + q + 1); } }); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I);
      beam = new THREE.Group(); for (const a of [0, PI]) { const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); m.rotation.y = a; m.frustumCulled = false; beam.add(m); } beam.position.set(137, 4.17, 61); o.g.add(beam); });
    stageOn.sea = () => true;
  }
  const sc = (m, k) => { if (m) m.scale.multiplyScalar(k); return m; };
  const want = (f, ml) => (f.v ? ml.v === f.v : true) && (f.after ? !!R.done[f.after] : chapOf(R) >= f.from);
  function person(f) { const u = X.npc(...f.at, f.look); u.spot = -1; ppl[f.id] = { f, u }; }
  function setup(ml) { build(); X.scene.add(all); for (const s of LV) if (stageOn[s.k](ml)) { s.on = s.g.visible = true; blk(s.cells, true); } for (const f of FOLKS) if (want(f, ml)) person(f); lit(); }
  const lit = () => { const on = !(R.done.q11 && !R.done.q13 && (R.done.q12 || R.cur === 'q12')); if (beam && beam.visible !== on || lens && !lens.userData.k) { lens.userData.k = 1; beam.visible = on; lens.material.color.setHex(on ? 0xffe6b8 : 0x23282a); } };
  // 한 번에 하나씩, 아무도 그 자리에 없을 때만 놓는다
  function sync(ml) { lit(); for (const s of LV) if (!s.on && stageOn[s.k](ml) && clear(s.cells)) { s.on = s.g.visible = true; blk(s.cells, true); return; } const p = S.player, f = FOLKS.find((x) => !ppl[x.id] && want(x, ml) && hyp(x.at[0] - p.x, x.at[1] - p.z) > 5); if (f) person(f); }
  function live(dt) { if (beam && beam.visible) beam.rotation.y -= dt * 0.5; if ((ct -= dt) > 0) return; ct = 0.5; const p = S.player; for (const k in ppl) { const u = ppl[k].u; u.spot = hyp(u.x - p.x, u.z - p.z) < 26 ? 1e9 : -1; } }
  function chat(p, ml, R, ch, skip, out) { for (const k in ppl) { if (k === skip) continue; const { f, u } = ppl[k]; if (S.time < (said[k] || 0) || hyp(u.x - p.x, u.z - p.z) > 2.6) continue; let x = (k === 'doc' && F.cargo && (said.n = !said.n) && F.cargo.word('clinic')) || f.say[Math.min(ch, 3)]; if (x && typeof x === 'object') x = x[ch > 2 ? R.end : ml.v] || 0; said[k] = S.time + 150; if (x) { out(f.n, x); return; } } }
  return { setup, sync, live, chat, hush: (k) => { said[k] = S.time + 120; }, ppl, sets: LV, unit: (k) => (k === 'post' ? F.trader : ppl[k] && ppl[k].u) };
}
