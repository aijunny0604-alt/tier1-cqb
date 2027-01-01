// 도시 임무: 은신처에서 시작해 걸어서 돌아다니는 도시. 사건 생성·판정·정리, 떨어진 물건, 가방과 장착, 은신처 저장, 후송
import * as THREE from 'three';
import { TOWN } from './town.js';
import { sfx, music } from './audio.js';
import { hud } from './ui.js';
import { makeGuide, drawPin, drawRoute, PIN } from './guide.js';
import { symbol, gridRef, GOLD, GREEN, PAPER } from './opmap.js';
import { sym } from './kinds.js';
import { invUI, hqUI, mapUI, talkUI, card, fallCard, fieldSquad, iconOf } from './base.js';
import { INTRO, TALK, ENDING, NOTES, FOLKS, chapOf } from './story.js';
import { makeLine } from './main_line.js';
import { saveGame, TECH } from './data.js';
import { skillMul, skillsOf, freePicks } from './skills.js';
import { REQS, reqEv, FOLK, reqOf, THANKS, LOOKS } from './folk.js';
import { buildHQ, STATIONS, BASES, inHQ } from './hq.js';
import { ro } from './words.js';
import { boxLoot, offer, claim, hiEv, bossTop, isTop, stock, ripe, left, newStock, FARD, BOSSTOP } from './farm.js';
import { makeSupply, supplyMesh } from './supply.js';
import { makeCargo } from './cargo.js';
import { stow, growAll, rpg, issue, questEv, sideEv, grant, bank, info, add, take, cnt, ammoKey, AMMO, CLS, arOf, armed, isGear, partKey, setPart, TIERS, tierOf, FARX, FARLV, BLD, QUESTS, fits, openQ, kin, rollKill, rollRoom, rollRich, isMain, avgLv, newGun, GUNS } from './rpg.js';
const SCI = FOLKS.find((f) => f.id === 'sci').look;
const rnd = (a, b) => a + Math.random() * (b - a), hyp = Math.hypot, W = TOWN.W, pickOf = (a) => a[(Math.random() * a.length) | 0];
const inR = (r, x, z, p = 0) => x >= r[0] - p && x < r[2] + 1 + p && z >= r[1] - p && z < r[3] + 1 + p;
export function worldMission(save) {
  const rows = TOWN.rows.map((r) => r.replace('P', ',')); const [x, z] = BASES[(save.rpg && save.rpg.home) || 0].start; rows[z] = rows[z].slice(0, x) + 'P' + rows[z].slice(x + 1);
  return { id: 'field', field: 1, world: true, town: true, open: true, rows, name: '도시 임무', brief: '은신처를 나서면 도시다. 의뢰를 받거나, 무전으로 들어오는 사건을 따라가라.', diff: 0.7 };
}
export function fieldOp(save, i) { const R = rpg(save), e = R.eq[i], o = save.ops[i]; return { ...o, weapon: e.gun.w, armor: arOf(e).look, eq: e, tier: TIERS[tierOf(o)] }; }

export function makeField(X) { // X: { S, G, scene, save, label, makeRed, makeCiv, dropUnit, veilRoom, mendDoor, syncSquad, npc, jump, freeze, ... }
  const { S, G, save } = X, R = rpg(save), p = S.player, clone = (o) => JSON.parse(JSON.stringify(o));
  const F = { op: save.ops[p.idx], ev: [], bag: [], eq: null, pack: 0, items: [], open: false, hq: null, inBase: true, outT: 0, rm: R.rm ? clone(R.rm) : newStock(), pop: [], thr: 'fl', next: 14, last: {}, seen: {}, q: [], kills: 0, at: BASES[R.home || 0], tq: [], tk: 1 };
  const lv = () => avgLv(save, S.blues.map((b) => b.idx)), luck = () => Math.min(2, lv() / 6), diff = (m) => 0.68 + Math.min(0.46, lv() * 0.031) + (m ? 0.05 : 0), hard = (d) => Math.max(0, Math.min(1.25, (Math.max(lv(), d && d.q ? d.q.lv : 0) + (d && BLD[d.b].far ? 1 : 0) - 3) / 11)); // hard: 레벨 3까지 0, 레벨 14에 1
  const nearB = () => BASES.slice().sort((a, b) => hyp(a.x - p.x, a.z - p.z) - hyp(b.x - p.x, b.z - p.z))[0], homeB = () => (F.back ? BASES[F.back - 1] : p.x <= FARX && lv() < FARLV ? BASES[0] : nearB()), talk = (L) => { if (L) F.tq.push(...L); }, botOn = () => !!window.__bot && !window.__story; R.notes = R.notes || [];
  const count = (k) => cnt(F.bag, k), setN = (k, v) => { const d = Math.round(v) - count(k); if (d > 0) add(F.bag, { k, n: d, f: d }); else if (d < 0) take(F.bag, { k }, -d); F.dirty = 1; };
  const link = (o, name, key) => Object.defineProperty(o, name, { configurable: true, enumerable: true, get: () => count(key()), set: (v) => setN(key(), v) });
  const ak = () => ammoKey(F.eq.gun.w, F.eq.am);
  // ── 가방과 게임 수치를 하나로 잇는다: 쓰면 가방에서 빠진다 ──
  function bind() { link(S, 'medkits', () => 'med'); link(S, 'pills', () => 'pill'); link(S, 'bangCount', () => F.thr); link(S, 'charges', () => 'ch'); link(p.slots[0], 'mags', ak); }
  function bestAm() { const have = (t) => count(ammoKey(F.eq.gun.w, t)) > 0; if (!have(F.eq.am)) F.eq.am = Object.keys(AMMO).find(have) || 'std'; }
  function rearm(ammo) { const w = armed(F.eq, F.eq.am); w.id = F.eq.gun.w; const tr = TIERS[tierOf(save.ops[p.idx])]; p.slots[0].w = w; p.slots[0].ammo = Math.min(ammo, w.mag); if (p.slot === 0) { p.w = w; p.ammo = p.slots[0].ammo; } p.sp0 = arOf(F.eq).speed * w.mob * tr.mv * skillMul(save, p.idx).mv; F.dirty = 1; }
  function dress() { const A = arOf(F.eq), o = save.ops[p.idx], tr = TIERS[tierOf(o)], sk = skillMul(save, p.idx), k = p.maxArmor ? p.armor / p.maxArmor : 1; p.sk = sk.has; p.tk = sk.tk; p.maxArmor = A.armor; p.armor = A.armor * k; p.bite = A.zed; p.cut = A.cut; p.reloadMul = (1 - o.react * 0.04) * tr.rl * A.reload * sk.rl; p.spreadMul = (1.05 - o.aim * 0.07) * tr.sp * A.spread * sk.sp; X.wear(F.eq); }
  // 저장해 둔 장비를 몸에 갖춘다 (은신처를 나설 때의 상태)
  function gearUp() { F.bag = clone(R.bag); F.eq = clone(R.eq[0]); F.op = save.ops[p.idx]; X.syncSquad(fieldSquad(save)); p.slot = 0; p.reload = 0; p.th = p.gCh = null; bestAm(); rearm(999); p.slots[1].mags = 4; p.slots[1].ammo = p.slots[1].w.mag; X.setGun(p, F.eq.gun); dress(); for (const b of S.blues) heal(b); if (!count(F.thr)) F.thr = F.thr === 'fl' ? 'fr' : 'fl'; S.revived = 0; S.teamBangs = p.sk.bangs ? 4 : 2; }
  function heal(b) { b.down = false; b.hp = b.maxHp; b.armor = b.maxArmor; b.stun = 0; if (!b.isPlayer) { b.ammo = b.w.mag; b.mags = 8; } }
  const loaded = () => (p.slot === 0 ? p.ammo : p.slots[0].ammo);
  function unload() { if (p.reload > 0) { p.reload = 0; p.slots[p.slot].mags++; } }
  function useThrow(k) { if (count(k)) F.thr = k; return count(k) > 0; }
  function swapThrow() { const o = F.thr === 'fl' ? 'fr' : 'fl'; if (!count(o)) { hud.banner('', o === 'fr' ? '수류탄 없음' : '섬광탄 없음'); return; } F.thr = o; hud.banner('', o === 'fr' ? '수류탄 준비' : '섬광탄 준비'); sfx.kit('pouch', 0.3); }
  // ── 바닥 물건 ──
  function drop(e, x, z2, fresh, from) { // from: 튀어나온 자리 { x, y, z, w 늦게 뜨는 시간 }
    let px = x, pz = z2; for (let i = 0; i < 14; i++) { const a = rnd(0, 6.28), d = i ? rnd(0.25, 0.9) : fresh ? 0.35 : 0.1, nx = x + Math.cos(a) * d, nz = z2 + Math.sin(a) * d; if (!G.circleBlocked(nx, nz, 0.15) && !F.items.some((o) => !o.got && hyp(o.x - nx, o.z - nz) < 0.42)) { px = nx; pz = nz; break; } }
    const m = new THREE.Group(), body = X.mesh(e), r = G.roomAt(px, pz); body.rotation.y = rnd(0, 6.28); m.add(body, X.ring(e)); m.position.set(px, 0, pz); m.visible = !r || r.revealed; X.scene.add(m); if (r && !r.outdoor) (r.props = r.props || []).push(m); const it = { e, x: px, z: pz, m, got: false, born: S.time }; F.items.push(it); if (from || (fresh && !e.f0 && isTop(e))) { const f = from || { x, y: 0.75, z: z2, w: 0 }; it.src = f.src; it.pop = { f, t: -f.w, T: from ? 0.62 : 0.7, h: from ? 0.85 : 0.95, a: rnd(-5, 5), b: body, r0: body.rotation.y, rg: m.children[1] }; it.pop.rg.visible = false; m.position.set(f.x, f.y, f.z); if (f.w) m.scale.setScalar(0.001); F.pop.push(it); } return it;
  }
  // 튀어 올랐다 내려앉기: 큰 포물선 하나와 작은 되튐 하나
  function stepPop(dt) {
    F.pop = F.pop.filter((it) => { const q = it.pop; if (it.got) return false; q.t += dt; if (q.t < 0) return true; it.m.scale.setScalar(1); const k = Math.min(1, q.t / q.T), f = q.f, j = Math.max(0, Math.min(1, (q.t - q.T) / 0.24)); it.m.position.set(f.x + (it.x - f.x) * k, k < 1 ? f.y * (1 - k) + 4 * q.h * k * (1 - k) : 4 * 0.11 * j * (1 - j), f.z + (it.z - f.z) * k); q.b.rotation.y = q.r0 + q.a * (1 - k); if (k >= 1 && !q.hit) { q.hit = 1; sfx.hand(it.e, 'drop', qOf(it.e)); } if (j < 1) return true; it.m.position.set(it.x, 0, it.z); q.b.rotation.y = q.r0; q.rg.visible = true; it.pop = null; return false; });
  }
  // 집은 물건을 그 장소·사건의 남은 목록에서 지운다
  function took(it) { const L = it.src; if (!L) return; const i = L.findIndex((x) => x === it.e || x[1] === it.e); if (i >= 0) L.splice(i, 1); if (it.rec) { it.rec.c = R.solved || 0; it.rec.far = 0; } }
  const bankRm = () => { R.rm = clone(F.rm); return bank(save, F); }; // 주운 것을 저장할 때만 '비운 곳'도 함께 저장한다
  function purge(it) { it.got = it.dead = true; X.scene.remove(it.m); it.m.userData.gone = true; const r = G.roomAt(it.x, it.z), i = r && r.props ? r.props.indexOf(it.m) : -1; if (i >= 0) r.props.splice(i, 1); }
  const near = (R2 = 2.3) => F.items.filter((i) => !i.got && i.m.visible && hyp(i.x - p.x, i.z - p.z) < R2 && G.los(p.x, p.z, i.x, i.z)).sort((a, b) => (b.quest || 0) - (a.quest || 0) || hyp(a.x - p.x, a.z - p.z) - hyp(b.x - p.x, b.z - p.z));
  const nm = (e) => info(e).n + (e.n > 1 ? ` ×${e.n}` : '');
  const got = (e, t) => { const K = kin(e); hud.banner('', `<span class="gk${K.k === 'quest' ? ' qt' : ''}" style="--c:${K.c}">${sym(K.k)}${t}</span>`); }; // 줍기 알림: 갈래 기호와 색
  function pick(it, wear) {
    if (it.got) return false; const e = it.e; if (e.k.startsWith('note:')) { const id = e.k.slice(5); gone(it); if (!R.notes.includes(id)) { R.notes.push(id); const o0 = opened(), sx = F.line.noted(id), U = lvUp(30 + sx), t = lvLine(U, o0); if (sx) F.line.noteCard(id, 30 + sx, U, o0); else if (t) hud.hint(t); } saveGame(save); if (botOn()) hud.banner('', `기록 · ${info(e).n}`); else openMap(id); return true; }
    if (e.k === 'crate') { const s = it.ev; if (s) { s.got = (s.got || 0) + 1; X.radio(p.call, e.nm ? `${e.nm} 확보.` : '의약품 상자 확보.'); got(e, `${info(e).n} ${s.got}/${s.crate}`); if (s.z0 && s.got === s.crate - 1) S.z.horde(16, 0.35, '소리를 듣고 무리가 몰려온다'); } gone(it); return true; }
    if (TECH[e.k] && S.tech && !S.tech.room(e.k)) { hud.banner('', `${info(e).n} — 더 들 수 없다 (최대 ${TECH[e.k].cap}대)`); return false; }
    add(F.bag, { ...e, f: e.f0 ? e.f || 0 : e.n }); gone(it); got(e, nm(e)); F.dirty = 1; return true;
  }
  const qOf = (e) => (e.k === 'crate' || e.k.startsWith('note') ? 0 : info(e).q || 0), hand = (e, how) => sfx.hand(e, how, qOf(e));
  function gone(it) { took(it); purge(it); X.gest(p, 'grab'); sfx.pick(it.e, 0.4, { q: qOf(it.e) }); F.dirty = 1; }
  // ── 가방 화면에서 부르는 동작 ──
  const toBag = (e) => { const x = { ...e, n: 1 }; if (x.k === 'gun') F.bag.push(x); else add(F.bag, x); };
  const act = {
    take(i, wear) { const it = F.items[i]; return !!it && near(2.6).includes(it) && pick(it, wear); }, off(s, out) { const g = F.eq.gun, c = g.m[s]; if (!c || p.down) return; const e = { k: partKey(g, s), n: 1, f: (g.pf || {})[s] || 0 }; setPart(g, s); g.pf = { ...(g.pf || {}), [s]: 0 }; if (out) drop({ ...e, f0: 1 }, p.x, p.z, true); else toBag(e); rearm(loaded()); X.setGun(p, g); p.fireCd = Math.max(p.fireCd, 0.6); hand(e, out ? 'drop' : 'off'); F.dirty = 1; }, all() { for (const it of near(2.6)) if (!pick(it)) break; },
    drop(i) { const e = F.bag[i]; if (!e || info(e).cat === 'quest') return; const n = e.n > 5 ? Math.ceil(e.n / 2) : e.n, o = take(F.bag, e, n); if (o) { drop({ ...o, f0: 1 }, p.x, p.z, true); hand(o, 'drop'); F.dirty = 1; } },
    use(i) {
      const e = F.bag[i]; if (!e || p.down || p.act) return; const [t, a, b, c] = e.k.split(':');
      if (t === 'med') X.useKit(); else if (t === 'mre') S.qk.eat(); else if (t === 'pill') X.usePill(); else if (t === 'fl' || t === 'fr') { if (F.thr !== t) swapThrow(); }
      else if (TECH[t]) { toggle(false); S.tech.choose(t); return; }
      else if (t === 'plate') { if (p.armor >= p.maxArmor - 5) return hud.banner('', '방탄판이 온전합니다'); take(F.bag, e); p.armor = Math.min(p.maxArmor, p.armor + 80); X.gest(p, 'grab'); hand(e, 'on'); }
      else if (t === 'am') { if (CLS[F.eq.gun.w] !== a) return hud.banner('', `지금 총에는 맞지 않는 탄창`); if (F.eq.am === b) return; unload(); if (loaded() > 0) add(F.bag, { k: ak(), n: 1, f: 0 }); F.eq.am = b; take(F.bag, { k: e.k }); rearm(999); p.fireCd = Math.max(p.fireCd, 0.9); hand(e, 'on'); hud.banner('', `${AMMO[b].n} 장전`); }
      else if (t === 'gun') { unload(); const old = { ...F.eq.gun, a: loaded() }, g = F.bag.splice(F.bag.indexOf(e), 1)[0]; F.eq.gun = { ...g, m: { ...g.m } }; toBag(old); F.eq.am = 'std'; bestAm(); p.slot = 0; rearm(g.a ?? 0); X.setGun(p, F.eq.gun); p.fireCd = 0.8; hand(g, 'on'); hud.banner('', `${info(g).n} 장착`); }
      else if (isGear(e.k)) { const o = take(F.bag, e), fl = F.eq.fl || (F.eq.fl = {}); if (F.eq[t]) toBag({ k: `${t}:${F.eq[t]}`, n: 1, f: fl[t] || 0 }); F.eq[t] = e.k.slice(t.length + 1); fl[t] = o.f; dress(); rearm(loaded()); hand(o, 'on'); hud.banner('', `${info(e).n} 착용`); }
      else if (t === 'p') { if (!fits(F.eq.gun.w, e.k)) return hud.banner('', '지금 총에는 달 수 없는 부품'); const o = take(F.bag, e), cur = F.eq.gun.m[a]; F.eq.gun.pf = { ...(F.eq.gun.pf || {}) }; if (cur && cur !== 'std' && cur !== 'none' && cur !== 'iron') toBag({ k: partKey(F.eq.gun, a), n: 1, f: F.eq.gun.pf[a] || 0 }); F.eq.gun.pf[a] = o.f; setPart(F.eq.gun, a, b, c); rearm(loaded()); X.setGun(p, F.eq.gun); if (p.slot) { p.slot = 0; p.w = p.slots[0].w; p.ammo = p.slots[0].ammo; } p.fireCd = 1; hand(o, 'on'); hud.banner('', `${info(o).n} 장착`); }
      else hud.banner('', info(e).d); F.dirty = 1;
    },
  };
  // ── 장소 ──
  const roomsOf = {}; for (const b in BLD) roomsOf[b] = BLD[b].out ? [] : G.rooms.filter((r) => !r.outdoor && inR(BLD[b].r, r.cx, r.cz));
  const cellsOf = {}; for (const b in BLD) { const L = []; if (BLD[b].out) { const r = BLD[b].r; for (let z = r[1]; z <= r[3]; z++) for (let x = r[0]; x <= r[2]; x++) if (G.t[x + z * W] === 0) L.push({ x, z }); } else for (const r of roomsOf[b]) L.push(...freeOf(r)); cellsOf[b] = L; }
  function freeOf(r) { return r.cells.filter((c) => G.t[c.x + c.z * W] === 0 && !G.doors.some((d) => Math.abs(d.x - c.x) <= 1 && Math.abs(d.z - c.z) <= 1)); }
  const seenCell = (L) => { const B = L.filter((c) => G.t[c.x + (c.z + 1) * W] !== 1); return pickOf(B.length ? B : L); }; // 남쪽 벽 바로 뒤에는 놓지 않는다(화면에서 가려진다)
  const away = (r, d) => !S.blues.some((b) => inR(r, b.x, b.z, d)), dist2 = (s) => hyp(Math.max(s.r[0] - p.x, 0, p.x - s.r[2] - 1), Math.max(s.r[1] - p.z, 0, p.z - s.r[3] - 1));
  // 아무도 보지 않을 때 건물을 처음 상태로: 지붕을 덮고, 문을 고치고, 물건을 새로 놓는다
  function refresh(b, z, idle) {
    const r = BLD[b].r, rec = stock(F.rm, b, roomsOf[b].map((m) => m.cells.length), luck(), z, R.solved || 0); for (const i of F.items) if (!i.got && inR(r, i.x, i.z)) purge(i); for (const e of S.z.list.slice()) if (inR(r, e.x, e.z)) S.z.remove(e);
    for (const m of roomsOf[b]) { const was = m.cleared || m.calm; X.veilRoom(m); m.calm = !!(idle && was); for (const d of m.doors) X.mendDoor(d); const L = freeOf(m); for (const x of rec.L) if (roomsOf[b][x[0]] === m) { const c = seenCell(L); if (c) { const it = drop(x[1], c.x + 0.5, c.z + 0.5); it.src = rec.L; it.rec = rec; } } if (idle && L.length > 8 && Math.random() < 0.4) { const c = pickOf(L); S.z.spawn(c.x + 0.5, c.z + 0.5, 'walk', true); } }
    F.last[b] = S.time; notes(b);
  }
  // 아직 못 읽은 기록을 제자리에 놓는다
  function notes(b) { const ch = chapOf(R); for (const n of NOTES) if (n.b === b && n.ch <= ch && !R.notes.includes(n.id) && !F.items.some((i) => !i.got && i.e.k === 'note:' + n.id)) { const c = n.at ? { x: n.at[0] - 0.5, z: n.at[1] - 0.5 } : BLD[b].out ? pickOf(cellsOf[b]) : seenCell(cellsOf[b]); if (c) drop({ k: 'note:' + n.id, n: 1 }, c.x + 0.5, c.z + 0.5); } }
  // ── 시민과 부탁 ── R.req: 하는 중 [{ id }], R.folk: 끝낸 것
  R.req = (R.req || []).filter((q) => reqOf(q)); R.folk = R.folk || {}; const MAXR = 2, reqS = (q) => F.ev.find((s) => s.req === q && s.state === 'open'), stOf = (q) => (q.sup ? F.cargo.st(q) : R.folk[q.id] ? 'done' : R.req.includes(q.id) ? 'on' : 'new');
  F.folk = [];
  function folks(n = 99) { let c = 0; FOLK.forEach((q, i) => { if (c >= n || q.lv > lv() || F.folk.some((f) => f.q === q)) return; const u = X.npc(...q.at, LOOKS[q.id]); u.spot = -1; F.folk.push({ q, u }); c++; }); return c; }
  // 부탁을 사건으로 만든다. 의뢰 장소와 겹치면 다음 후보로, 모두 차 있으면 나중에 다시
  function openReqs(now) { for (const id of R.req) { const q = reqOf(id); if (reqS(q)) continue; const mq = R.cur && QUESTS.find((x) => x.id === R.cur), b = q.b.find((k) => !(mq && mq.b === k) && !F.ev.some((s) => s.b === k && (s.main || s.req || s.in))); if (!b) continue; const old = F.ev.find((s) => s.b === b); if (old) endEv(old); placed(reqEv(q, b), id, 0, now).know = true; } }
  const nextAsk = (who) => REQS.find((r) => !r.at && r.lv <= Math.max(1, lv()) && stOf(r) === 'new' && (!who || LOOKS[r.id] === who) && !F.ev.some((e) => e.c.some((c) => c.ask === r || (!who && c.who === LOOKS[r.id])))); // who 없이 부르면 다음에 만날 사람
  function onFree(u, by) { R.saved = (R.saved || 0) + 1; const s = F.ev.find((e) => e.c.includes(u)); if (!s || s.main || s.req) return; const q = nextAsk(u.who); if (q && R.req.length < MAXR) { u.ask = q; F.askT = 2.5; } else { F.tq.push(['시민', THANKS[(Math.random() * THANKS.length) | 0]]); F.tk = 1.8; drop({ ...rollRoom(s.b, luck(), false), f: 1 }, u.x, u.z, true); } }
  const talkers = () => [...F.folk.filter((f) => stOf(f.q) !== 'done').map((f) => ({ q: f.q, u: f.u })), ...F.ev.flatMap((s) => s.c.filter((c) => c.ask && c.alive && c.cuffed && stOf(c.ask) !== 'done').map((c) => ({ q: c.ask, u: c }))), ...F.cargo.askers()];
  const talker = () => talkers().filter((t) => hyp(t.u.x - p.x, t.u.z - p.z) < 1.8 && G.los(p.x, p.z, t.u.x, t.u.z)).sort((a, b) => hyp(a.u.x - p.x, a.u.z - p.z) - hyp(b.u.x - p.x, b.u.z - p.z))[0];
  // 문 안내가 떠 있을 때는 문이 먼저. 사람 쪽을 더 똑바로 보고 있을 때만 대화가 앞선다
  function talkTo() { const t = talker(), d = S.ctxDoor; if (!t || !d || hyp(d.x + 0.5 - p.x, d.z + 0.5 - p.z) >= 2.8) return t; const off = (x, z) => { const a = Math.atan2(x - p.x, z - p.z) - p.ang; return Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); }; return off(t.u.x, t.u.z) < off(d.x + 0.5, d.z + 0.5) ? t : undefined; }
  function openTalk(t) {
    if (S.reds.some((e) => e.alive && e.state === 'engage' && hyp(e.x - p.x, e.z - p.z) < 9)) { hud.banner('', '주변부터 정리해야 한다'); return; } if (F.open) toggle(false); F.hq = 'talk'; S.hold = true; X.freeze(); t.u.ang = Math.atan2(p.x - t.u.x, p.z - t.u.z); t.u.mesh.rotation.y = t.u.ang; sfx.kit('turn', 0.3);
    const on = stOf(t.q) === 'on'; talkUI.show({ q: t.q, u: t.u, on, full: !on && (t.q.sup ? F.cargo.full() : R.req.length >= MAXR), take: () => { if (t.q.sup) { closeTalk(); if (F.cargo.take(t.q.id)) { sfx.confirm(); F.tq.push([t.q.who, t.q.ok]); F.tk = 0.6; hud.banner('부탁을 받았다', t.q.n); } return; } R.req.push(t.q.id); saveGame(save); openReqs(); sfx.confirm(); closeTalk(); F.tq.push([t.q.who, t.q.ok]); F.tk = 0.6; hud.banner('부탁을 받았다', t.q.n); }, close: closeTalk });
  }
  function closeTalk() { if (F.hq !== 'talk') return; F.hq = null; S.hold = false; talkUI.hide(); X.freeze(); }
  function dropReq(id) { const s = reqS(reqOf(id)); R.req = R.req.filter((x) => x !== id); if (s) endEv(s); saveGame(save); }
  // ── 사건 ──
  function addEv(d, now) {
    const T = d.z ? Math.min(1.35, Math.max(0, hard(d) + Math.min(0.22, (lv() - 1) * 0.07))) : hard(d); if (d.z) S.z.hard = T; if (d.z && T > 0) d = { ...d, e: Math.round(d.e * (1 + 0.25 * T)), big: (d.big || 0) + Math.round(1.6 * T) }; else if (!d.z && T >= 0.6 && (d.heavy || 0) < 2) d = { ...d, heavy: (d.heavy || 0) + 1, e: d.e + 1 };
    const B = BLD[d.b], s = { ...d, boss: null, id: (F.eid = (F.eid || 0) + 1), r: B.r, x: (B.r[0] + B.r[2] + 1) / 2, z0: d.z, u: [], c: [], state: 'open', know: !!d.main, t0: S.time, wait: 0 }; s.z = (B.r[1] + B.r[3] + 1) / 2; if (B.out) for (const i of F.items) if (!i.got && inR(B.r, i.x, i.z)) purge(i); if (!B.out) refresh(d.b, s.z0); else notes(d.b); F.last[d.b] = S.time;
    const C = cellsOf[d.b], used = [], spot = (gap) => { for (let i = 0; i < 80; i++) { const c = pickOf(C); if (!used.some((o) => hyp(o.x - c.x, o.z - c.z) < gap)) { used.push(c); return c; } } return pickOf(C); }, home = B.out ? { cells: C } : null;
    s.L = d.L || (d.box ? boxLoot(R, luck(), s.z0, d.box > 1) : Array.from({ length: d.rich || 0 }, () => rollRich(luck(), s.z0))); if (d.box && box.place(s, C)) used.push({ x: s.bx.x - 1, z: s.bx.z - 0.5 }, { x: s.bx.x, z: s.bx.z - 0.5 }); else for (const e of s.L) { const c = B.out ? spot(2) : seenCell(C); drop(e, c.x + 0.5, c.z + 0.5).src = s.L; } for (let i = 0; i < d.crate; i++) { const c = B.out ? spot(4) : seenCell(C), it = drop({ k: 'crate', n: 1, ...(d.cn ? { nm: d.cn } : {}) }, c.x + 0.5, c.z + 0.5); it.quest = 1; it.ev = s; }
    if (s.z0) { for (let i = 0; i < d.e; i++) { const c = spot(1.1); s.u.push(S.z.spawn(c.x + rnd(0.3, 0.7), c.z + rnd(0.3, 0.7), i < d.big ? 'big' : Math.random() < 0.22 + 0.33 * T + (d.run || 0) ? 'run' : 'walk', true)); } for (let i = 0; i < d.h; i++) { const c = spot(1.6); s.wait++; F.q.push(() => { s.wait--; if (s.off) return; const u = X.makeCiv(c); X.ties(u); s.c.push(u); }); } if (now) while (F.q.length) F.q.shift()(); }
    else { const L = [...Array(d.h).fill('h'), ...Array(d.heavy).fill('a'), ...Array(Math.max(1, d.e - d.heavy)).fill('e')]; const e0 = L.indexOf('e'), roleOf = (k, i) => (d.boss && i === d.h ? 'boss' : d.sps && i >= e0 && d.sps[i - e0] ? d.sps[i - e0] : d.sp && i === e0 ? d.sp : undefined); L.forEach((k, i) => { const cab = d.boss && i === d.h ? C.filter((q) => q.z > 13 && q.z < 16 && q.x < 149) : [], c = cab.length ? pickOf(cab) : spot(2.4); s.wait++; F.q.push(() => { s.wait--; if (s.off) return; F.face = d.q && d.q.id === 'q11' ? SCI : 0; const u = k === 'h' ? X.makeCiv(c) : X.makeRed(c, i, { role: roleOf(k, i), heavy: k === 'a', home, t: T, diff: diff(d.main) + (B.far ? 0.05 : 0) }); if (d.boss && !s.boss && u.bo) { s.boss = u; u.boss = 1; u.hp = u.maxHp = 300; u.armor = u.maxArmor = 150; u.resolve += 0.2; } if (d.dr && !s.pilot && k !== 'h' && i === L.length - 1) { s.pilot = u; u.pilot = 1; u.resolve -= 0.15; } if (k === 'h') { X.ties(u); s.c.push(u); } else s.u.push(u); }); }); if (now) while (F.q.length) F.q.shift()(); }
    if (d.boss) S.fo.park(s, (i) => { s.wait++; F.q.push(() => { s.wait--; if (s.off) return; const u = X.makeRed({ x: 2 + i, z: 1 }, i, { t: T, diff: diff(d.main) + 0.05 }); S.fo.store(u); s.rs.push(u); }); }); if (now) while (F.q.length) F.q.shift()();
    if (d.main) F.ev.unshift(s); else F.ev.push(s); return s;
  }
  function endEv(s) { s.off = 1; box.remove(s); const i = F.ev.indexOf(s); if (i >= 0) F.ev.splice(i, 1); for (const u of [...s.u, ...s.c, ...(s.rs || [])]) u.zed ? S.z.remove(u) : X.dropUnit(u); for (const it of F.items) if (!it.got && it.ev === s) purge(it); F.last[s.b] = S.time; }
  const box = F.box = makeSupply({ S, G, F, X, drop, hard, purgeAt: (x, z) => { for (const i of F.items) if (!i.got && !i.quest && hyp(i.x - x, i.z - z) < 1.2) { i.z = z + 1.2; i.m.position.z = i.z; } } });
  const main = () => F.ev.find((s) => s.main && s.state === 'open'), cargo = F.cargo = makeCargo({ S, G, F, X, R, save, lv, drop, ak, saveGame, lvUp: (n) => lvUp(n), lvLine: (...a) => lvLine(...a), opened: () => opened(), rewards: (l) => rewards(l) }), alive = (s) => s.u.filter((u) => u.alive && !u.cuffed && u.state !== 'surrender').length + s.wait;
  // 의뢰와 부탁마다 놓인 물건을 따로 기억한다: 그만두고 다시 받거나 번갈아 받아도 이미 주운 것은 다시 나오지 않는다
  function placed(d, id, n, now) { const L = left(F.rm, id, n); if (L) { d.L = L; for (const i of F.items) if (!i.got && i.src === L) purge(i); } const s = addEv(d, now); F.rm.q[id] = { n, L: s.L }; return s; }
  function openQuest(now) { openMain(now); openReqs(now); }
  function openMain(now) { const q = QUESTS.find((x) => x.id === R.cur); if (!q || main()) return; for (const s of F.ev.filter((s) => s.b === q.b || (q.boss && s.b === 'deck'))) { if (!now && s.know && !s.req && s.state === 'open') X.radio('본부', `${BLD[s.b].n} 상황은 다른 팀이 정리했다.`); endEv(s); } const n = R.done[q.id] || 0, d = n ? hiEv(save, q) : questEv(R, q); placed(d, q.id, n, now); }
  // F.gain: 경험치를 주기 전과 뒤(완료 연출의 막대가 쓴다)
  const lvUp = (xp) => { const B = S.blues.map((b) => { const o = save.ops[b.idx]; return { i: b.idx, n: o.name, l: o.lvl, x: o.xp }; }); grant(save, save.ops.map((_, i) => i).filter((i) => !S.blues.some((b) => b.idx === i)), Math.round(xp / 2)); const U = grant(save, S.blues.map((b) => b.idx), xp); for (const r of B) { r.L = save.ops[r.i].lvl; r.X = save.ops[r.i].xp; } F.gain = { me: p.idx, L: B }; return U; };
  // 레벨 상승과 새 의뢰를 한 줄로 묶는다. main 이 있으면(완료 판) 레벨과 승급은 판이 이미 보여 주니 빼고, 다음 할 일을 크게 앞세운다
  const opened = () => QUESTS.filter((q) => openQ(save, q) && !R.done[q.id]).map((q) => q.id);
  function lvLine(U, was, main) {
    const me = U.find((r) => r.idx === p.idx), up = me && me.up, nq = QUESTS.filter((q) => openQ(save, q) && !R.done[q.id] && !was.includes(q.id) && !isMain(q.id)), a = [], rw = main !== undefined;
    if (!rw) { if (me) a.push(`팀 레벨 ${me.lvl}`); else if (U.length) a.push(U.length > 1 ? `대원 ${U.length}명 레벨 상승` : `${U[0].name} 레벨 ${U[0].lvl}`); if (up) a.push(`${TIERS[me.tier].n} 승급`); } if (U.some((r) => freePicks(save.ops[r.idx]))) a.push('새 기술 선택 가능');
    if (nq.length) a.push(nq.length > 2 ? `새 의뢰 ${nq.length}건` : `새 의뢰: ${nq.map((q) => q.n).join(', ')}`); const L = main && F.line.todo(), t = a.join(' · '); return L ? `<b>다음: ${L.n}</b>${t ? `<small>${t}</small>` : ''}` : t;
  }
  const rewards = (L) => (L || []).map((e) => ({ src: iconOf(e), n: info(e).n + (e.n > 1 ? ` ×${e.n}` : ''), c: kin(e).c, k: kin(e).k, g: e.k === 'gun' }));
  function judge() {
    for (const s of F.ev.slice()) { if (s.state !== 'open') continue; const at = S.blues.some((b) => !b.down && inR(s.r, b.x, b.z)); if (at) { s.in = 1; s.know = true; if (s.main && !s.said) { s.said = 1; talk((TALK[s.q.id] || {}).b); } }
      if (s.z0 && s.in && !s.hw && s.u.filter((u) => !u.alive).length > s.u.length * 0.25) { s.hw = 1; const T = hard(s); S.z.horde(Math.round((s.main ? 8 : 2) + 16 * T), 0.35 + 0.35 * T, '총소리에 바깥 무리가 몰려온다'); } // 둥지를 건드리면 바깥에서도 몰려온다
      if (s.c.some((c) => !c.alive)) { s.state = 'fail'; s.end = S.time; X.radio('본부', '민간인 사망. 사건 종결.'); hud.banner(s.main ? '의뢰 실패' : '사건 실패', s.main ? (isMain(s.q.id) && !R.done[s.q.id] ? '물러났다가 다시 할 수 있다' : '게시판에서 다시 받을 수 있다') : s.req ? '다시 찾아가면 맡을 수 있다' : BLD[s.b].n, { p: 2 }); if (s.main) { R.cur = null; if (!R.done[s.q.id]) F.line.fail(s.q.id); } if (s.req) R.req = R.req.filter((x) => x !== s.req.id); saveGame(save); continue; }
      if (s.boss && s.boss.alive && !s.boss.cuffed) continue; // 류건은 묶거나 쓰러뜨려야 끝난다
      if (s.bx) { if (!s.bx.open) continue; } else if (alive(s) || s.wait || s.c.some((c) => !c.cuffed) || (s.crate && (s.got || 0) < s.crate)) continue; if (!s.bx && !s.in && !s.u.some((u) => !u.alive || u.cuffed)) continue;
      const cuffs = s.u.filter((u) => u.cuffed).length, ex = (s.sOk ? 1 : 0) + (s.pilot && s.pilot.cuffed ? 1 : 0), xp = Math.round((s.xp + cuffs * 12) * (1 + 0.2 * ex)), m = Math.round((s.m + cuffs * 25) * (1 + 0.2 * ex)); if (ex) hud.hint(s.sOk ? '먼저 살피고 들어감 · 보상 20% 추가' : '드론 조종사 체포 · 보상 20% 추가'); s.state = 'done'; s.end = S.time; s.know = true; cargo.fromBox(s); R.money += m; R.solved = (R.solved || 0) + 1; music.set('tension'); const o0 = opened(), U = lvUp(xp); let gf = s.req ? s.req.gift : null;
      if (s.main) { const q = s.q, first = !R.done[q.id]; R.done[q.id] = (R.done[q.id] || 0) + 1; R.cur = null; if (first) { gf = q.gift; for (const g of q.gift || []) stow(R, clone(g)); } else { gf = [claim(R)]; for (const g of gf) stow(R, clone(g)); } offer(R); F.back = 0; const hm = homeB(), on = F.line.state().k !== 'end'; if (!on) F.back = hm.i + 1; { const P = F.pin; if (on) { if (P && P.k === 'ev' && P.m) setPin(null); } else if (!P || P.auto || (P.k === 'ev' && P.m)) setPin({ k: 'base', i: hm.i, n: hm.n, at: '거점', x: hm.x, z: hm.z }); } X.radio('본부', `확인했다. ${hm.n}에 보상을 보내 두었다.`); if (first) { F.line.ended(q.id); if (q.boss) { R.fin = s.boss && s.boss.alive ? 'cuff' : 'kill'; F.end = { t: 13, k: R.fin }; } } if (s.z0) F.late = { t: 4, n: 18 + q.th * 4 }; } else if (s.req) { const q = s.req; R.folk[q.id] = 1; R.req = R.req.filter((x) => x !== q.id); for (const g of q.gift) stow(R, clone(g)); F.tq.push([q.who, q.end]); F.tk = 2; } else X.radio('본부', '사건 종결 확인. 수고했다.'); F.rt2 = S.time + 15; F.next = Math.max(F.next, 20); saveGame(save);
      hud.banner(s.main ? '의뢰 완료' : s.ok, '', { p: 2, rew: { kind: s.main ? 'main' : 'side', n: s.n || (s.q && s.q.n), it: rewards(gf), m, xp, cuffs, lv: lvLine(U, o0, s.main), w: R.money, ...F.gain } }); }
  }
  // 새 신고: 멀리 있는 빈 곳 하나를 고른다
  function dispatch() {
    const side = F.ev.filter((s) => !s.main && !s.req && s.state === 'open').length; if (side >= 3) return false; const free = Object.keys(BLD).filter((b) => !(b === 'deck' && R.cur === 'q13') && !F.line.block(b) && !F.ev.some((s) => s.b === b || (BLD[b].out && dist2(s) < 1)) && S.time - (F.last[b] ?? -999) > (BLD[b].out ? 60 : 110) && away(BLD[b].r, BLD[b].out ? 24 : 15)), far = p.x > FARX, open = free.filter((b) => !BLD[b].far || far || lv() >= FARLV), same = open.filter((b) => !!BLD[b].far === far), d = sideEv(same.length && Math.random() < 0.75 ? same : open, Math.round(lv()), [F.lt, ...F.ev.map((s) => s.t)]); if (!d) return false; F.lt = d.t; const s = addEv(d); s.call = 1; return true;
  }
  function tidy() { // 끝났거나 아무도 가지 않은 사건, 오래된 물건 정리
    for (const s of F.ev.slice()) { const D = dist2(s); if (s.state !== 'open') { if (S.time - s.end > 45 && D > 22) endEv(s); } else if (!s.main && !s.req && !s.in && S.time - s.t0 > 420 && D > 30) { if (s.know) X.radio('본부', `${BLD[s.b].n} 상황은 다른 팀이 정리했다.`); endEv(s); } }
    for (const b in F.rm.b) { const q = BLD[b].r; if (hyp((q[0] + q[2] + 1) / 2 - p.x, (q[1] + q[3] + 1) / 2 - p.z) > FARD) F.rm.b[b].far = 1; }
    for (const b in BLD) if (!BLD[b].out && !F.ev.some((s) => s.b === b) && (ripe(F.rm.b[b], R.solved || 0) ? S.time - F.last[b] > 90 : S.time - F.last[b] > 260 && roomsOf[b].some((r) => r.revealed)) && away(BLD[b].r, 24)) refresh(b, false, true);
    if (!F.open) F.items = F.items.filter((i) => { if (!i.got && !i.e.k.startsWith('note:') && S.time - i.born > 600 && G.roomAt(i.x, i.z)?.outdoor && hyp(i.x - p.x, i.z - p.z) > 28) purge(i); return !i.got; });
    for (const q of S.town.barrels) if (!q.on && hyp(q.x - p.x, q.z - p.z) > 36) { q.on = true; q.mesh.visible = true; G.t[q.i] = 2; }
  }
  // ── 은신처 ──
  function enter() { // 들어온 순간: 주운 것을 저장하고 모두 회복
    F.inBase = true; F.at = inHQ(p) || F.at; R.home = F.at.i; if (S.tech) S.tech.recall(); S.z.quiet = 1; S.z.calm(); const out = bankRm(); if (F.outT > 60) R.runs++; F.outT = 0; const gw = growAll(save, fieldSquad(save)); saveGame(save); gearUp(); if (gw.length) hud.hint(`${gw.map((g) => g.name).join(', ')} — 남는 장비로 갈아입었다`); sfx.fx('perk'); S.squad = { mode: 'follow', lastRoom: G.roomAt(p.x, p.z) }; music.set('menu'); if (F.back && F.pin && F.pin.k === 'base' && F.pin.i === F.back - 1 && F.pin.i !== F.at.i) setPin(null); F.back = 0; F.late = null; hud.banner(F.at.n, out.n || out.cash ? `물건 ${out.n}개 보관${out.cash ? ` · 현금 $${out.cash}` : ''} · 전원 회복` : '전원 회복 · 저장됨');
  }
  function leave() { folks(); F.inBase = false; R.sold = []; S.z.quiet = 0; saveGame(save); music.set('tension'); openQuest(); }
  const station = () => (F.inBase ? STATIONS.map((s) => ({ s, d: hyp(s.x - p.x, s.z - p.z) })).filter((o) => o.d < 1.7).sort((a, b) => a.d - b.d)[0] : null);
  function openHQ(tab) { if (F.open) toggle(false); bankRm(); offer(R); saveGame(save); F.hq = tab; X.freeze(); sfx.click(); hqUI.show(save, tab, { at: F.at.i, close: closeHQ, accept, drop: giveUp, dropReq, live: () => F.ev, sup: cargo, todo: () => F.line.todo(), guide: () => { closeHQ(); F.line.resume(); }, look: X.look, sync: () => { saveGame(save); if (tab !== 'shop') gearUp(); } }); }
  function closeHQ() { F.hq = null; hqUI.hide(); hqUI.seen(R); saveGame(save); gearUp(); X.freeze(); }
  function accept(q, auto) { if (R.cur && R.cur !== q.id) giveUp(1); const said = F.line.took(q.id); R.cur = q.id; F.back = 0; saveGame(save); openQuest(); if (!F.pin || F.pin.m || F.pin.auto || F.pin.k === 'base') setPin({ k: 'ev', b: q.b, m: 1 }); const n = (QUESTS.find((x) => x.id === q.id) || q).n; if (auto) { sfx.confirm(); hud.banner(n, BLD[q.b].n); } else { X.radio('본부', '의뢰 접수. 위치를 지도에 표시했다.'); F.tq.length = 0; } if (!R.done[q.id] && !said) { talk(F.line.brief(q.id)); F.tk = auto ? 1.2 : 3; } }
  function giveUp(swap) { const s = main(); if (!swap) F.line.off(R.cur); R.cur = null; if (s) endEv(s); saveGame(save); }
  // ── 지도와 사건 파일(M), 이야기 카드: 보는 동안 시간이 멈춘다 ──
  // ── 길 안내: 지도에서 고른 곳(사건·건물·거점·아무 곳)까지 ──
  const guide = F.guide = makeGuide(G), pinEv = (P) => F.ev.find((s) => s.state === 'open' && s.b === P.b && (!P.m || s.main)); F.pin = null;
  function setPin(t) {
    F.pin = null; guide.clear(); R.pin = null; if (t) { const P = { k: t.k, b: t.b, i: t.i, x: t.x, z: t.z, n: t.n, at: t.at, auto: t.auto, key: t.key }; if (P.k === 'ev') { const s = pinEv(t); if (!s) return; Object.assign(P, { m: s.main ? 1 : 0, q: s.req ? s.req.id : 0, x: s.x, z: s.z, r: s.r, n: s.n, at: BLD[s.b].n }); } else if (P.k === 'base') P.r = BASES[P.i].r; else if (P.k === 'bld') P.r = BLD[P.b].r; else P.at = gridRef(P.x, P.z);
      if (guide.set(P, p)) { F.pin = P; if (!P.auto && (P.k !== 'ev' || P.m || P.q)) R.pin = { k: P.k, b: P.b, i: P.i, m: P.m, x: P.x, z: P.z, n: P.n }; } else if (!t.auto) hud.hint('걸어서 갈 수 없는 곳입니다'); }
    if (!t || !t.auto) saveGame(save);
  }
  function stepPin(dt) {
    const P = F.pin; if (!P || (F.pt = (F.pt || 0) - dt) > 0) return; F.pt = 0.2; const inn = P.r ? inR(P.r, p.x, p.z) : hyp(P.x - p.x, P.z - p.z) < 1.6;
    if (P.k === 'ev' && !pinEv(P)) { if (!(P.m && R.cur) && !(P.q && R.req.includes(P.q))) setPin(null); return; }
    if (inn) { if (P.k === 'ev' || P.auto) { guide.path = []; guide.len = 0; } else { setPin(null); hud.hint(`${P.n} 도착`); sfx.click(); } return; } guide.walk(p);
  }
  const line = F.line = makeLine(F, { S, G, save, X, lv, dist2, away, busy: () => busy(), opened, lvUp, lvLine, rewards, saveGame, folkNew: () => F.folk.find((f) => stOf(f.q) === 'new' && R.req.length < MAXR) });
  function openMap(note) { if (S.state !== 'play') return; if (F.open) toggle(false); F.hq = 'map'; S.hold = true; X.freeze(); sfx.kit('pouch', 0.3); mapUI.show(save, { F, G, p, blues: S.blues, spots: S.tech ? S.tech.spotsAt() : [], note, todo: line.todo(), main: line.spotPin(), close: closeMap }); }
  function closeMap() { if (F.hq !== 'map') return; F.hq = null; S.hold = false; mapUI.hide(); X.freeze(); }
  function story(small, big, L, done) { if (botOn()) return; if (F.open) toggle(false); F.hq = 'card'; S.hold = true; X.freeze(); F.cc = () => { F.hq = null; S.hold = false; F.cc = null; X.freeze(); if (done) done(); }; card(small, big, L, () => F.cc && F.cc()); }
  const hqKey = (c) => { if (F.hq === 'fall' || F.fc) { if (F.fc) F.fc(); return; } if (F.hq === 'sup') { if (/^(Escape|Tab|KeyF)$/.test(c)) cargo.closeShelf(); return; } if (F.hq === 'talk') { if (/^(Escape|Tab)$/.test(c)) closeTalk(); else talkUI.key(c); return; } if (F.hq === 'card') { if (/Enter|Space|Escape|KeyF/.test(c)) card.close(); return; } if (F.hq === 'map') { if (/^(Escape|Tab|KeyF|KeyM)$/.test(c)) closeMap(); return; } if (c === 'Escape' || c === 'Tab' || c === 'KeyF') closeHQ(); };
  // ── 후송: 화면이 어두워졌다가 은신처에서 다시 시작 ──
  function fall() { hud.cut(); if (S.tech) S.tech.clear(); cargo.fall();
    if (F.open) toggle(false); const lost = F.bag.filter((e) => e.f > 0).map((e) => ({ ...e, n: Math.min(e.f, e.n), f: 0 })), jobs = [...(R.cur ? [QUESTS.find((x) => x.id === R.cur).n] : []), ...R.req.map((x) => reqOf(x).n)]; F.hq = 'fall'; sfx.heart(false); music.set('fail'); F.falls = (F.falls || 0) + 1; const el = document.createElement('div'); el.className = 'fade'; el.innerHTML = `${fallCard({ lost, money: R.money, gun: info(R.eq[0].gun).n, kinds: R.bag.length, jobs, home: BASES[R.home || 0].n })}`; document.body.appendChild(el); requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('on')));
    setTimeout(() => { if (!X.live()) return el.remove(); for (const s of F.ev.slice()) endEv(s); F.q.length = 0; F.rm = R.rm ? clone(R.rm) : newStock(); S.z.quiet = 1; S.z.queue = 0; for (const e of S.z.list.slice()) if (!e.alive || inHQ(e) || hyp(e.x - F.at.x, e.z - F.at.z) < 18) S.z.remove(e); for (const d of F.base.doors) X.mendDoor(d); F.at = BASES[R.home || 0]; F.zone = F.at.x > FARX; X.jump(...F.at.start); S.revived = 0; issue(R); gearUp(); F.inBase = true; F.outT = 0; F.next = 14; S.state = 'play'; S.canExfil = false; S.z.calm(); openQuest(); saveGame(save); music.set('menu'); hud.banner(F.at.n, '나설 때의 장비로 다시 준비했다'); S.hold = true; el.classList.add('rdy'); F.fc = () => { F.fc = null; F.hq = null; S.hold = false; X.freeze(); el.classList.remove('on'); setTimeout(() => el.remove(), 900); }; el.onclick = () => F.fc && F.fc(); X.freeze(); if (botOn()) F.fc(); }, 2600);
  }
  function quit() { cargo.quit(); if (S.tech) S.tech.recall(); if (F.open) toggle(false); if (F.hq) { hqUI.hide(); mapUI.hide(); talkUI.hide(); S.hold = false; } bankRm(); saveGame(save); }
  // ── 준비 ──
  function* setup() {
    offer(R); yield* warm(); for (let i = 0; i < 24 && X.warmWorn(1); i++) yield; F.base = buildHQ({ scene: X.scene, G, mesh: X.mesh }); F.keeper = X.npc(31.05, 56.4, -Math.PI / 2, 'keeper'); F.trader = X.npc(93.45, 47.5, Math.PI / 2, 'elder'); F.line.setup(); yield* cargo.setup(); if (R.fin && !R.end && R.done.q13) F.end = { t: 6, k: R.fin }; F.zone = p.x > FARX; for (const d of F.base.doors) d.home = true; for (const d of F.base.doors) if (d.rooms.some((id) => id >= 0 && G.rooms[id].outdoor)) S.z.safe.add(d.id); issue(R); F.eq = clone(R.eq[0]); F.bag = clone(R.bag); bestAm(); bind(); gearUp();
    for (const b in BLD) if (!BLD[b].out) refresh(b, false, true); else notes(b); while (folks(1)) yield; if (R.cur || R.req.length) openQuest(true); else F.q.length = 0; if (R.pin) setPin(R.pin);
    const e0 = R.ev0 && R.ev0.c === (R.solved || 0) ? R.ev0 : null, d = e0 ? (F.ev.some((s) => s.b === e0.d.b) || F.line.block(e0.d.b) ? null : { ...e0.d, L: (F.rm.e0 || {}).c === e0.c ? F.rm.e0.L : e0.d.L }) : sideEv((F.at.i ? ['ware', 'cold', 'office'] : ['radio', 'pharm', 'north', 'south', 'garage']).filter((b) => !F.line.block(b) && !F.ev.some((s) => s.b === b)), Math.round(lv())); if (d) { F.lt = d.t; const s = addEv(d, true); s.call = 1; const c = R.solved || 0; if (!e0) { const o = { ...d, L: s.L }; if (s.bx) o.box = d.box; R.ev0 = { c, d: clone(o) }; } F.rm.e0 = { c, L: s.L }; saveGame(save); } F.next = 40; for (const k in F.last) F.last[k] = -999; music.set('menu');
  }
  // 물건이 처음 떨어지는 순간 멈칫하지 않도록, 가림막 뒤에서 모든 종류를 한 번씩 그려 둔다. 사람 적도 옷 종류별로 하나씩
  function* warm() { const g = new THREE.Group(), K = ['med', 'pill', 'mre', 'plate', 'fl', 'fr', 'ch', 'cash', 'watch', 'chip', 'tool', 'data', 'gold', 'samp', 'crate', 'scout', 'rover', 'fpv', 'note:n1', 'p:optic:holo', 'ar:light', 'ar:bite', 'ar:heavy', 'ar:elite', 'hd:light', 'hd:heavy', 'gl:light', 'kn:light', 'bt:light', 'am:rifle:std', 'am:shot:std', 'am:ak:std', 'am:smg:std'].map((k) => ({ k, n: 1 })).concat(['ak', 'uzi', ...GUNS].map((w) => newGun(w))); for (const [i, e] of K.entries()) { yield; const m = X.mesh(e); m.scale.multiplyScalar(0.04); m.position.set((i % 8) * 0.05, 0.02, (i >> 3) * 0.05); m.traverse((o) => { o.frustumCulled = false; }); g.add(m); } for (const a of [0, 1]) { yield; const m = supplyMesh(a); if (m) { m.g.scale.setScalar(0.03); m.g.traverse((o) => { o.frustumCulled = false; }); g.add(m.g); } } for (let q = 0; q < 4; q++) { const r = X.ring({ k: 'gun', w: 'ak', q }); r.scale.setScalar(0.02); g.add(r); } g.position.set(p.x, 0, p.z); X.scene.add(g); F.wm = g; F.wu = []; for (let i = 0; i < 4; i++) { yield; F.wu.push(X.makeRed({ x: 2 + i, z: 1 }, i, { heavy: i === 3 })); } for (const [i, role] of ['shield', 'toss', 'boss'].entries()) { yield; F.wu.push(X.makeRed({ x: 8 + i, z: 1 }, i, { role })); } yield; const c = X.makeCiv({ x: 7, z: 1 }); X.ties(c); F.wu.push(c); for (const u of F.wu) u.inv = 1e9; }
  // ── 화면 ──
  const goalOf = () => { const m = main(); if (m && m.boss && m.in && S.fo.on(m.boss)) return m.boss; const s = main() || F.ev.filter((e) => e.know && e.state === 'open').sort((a, b) => dist2(a) - dist2(b))[0]; if (!s) return homeB(); if (s.bx && !s.bx.open) return s.bx; if (s.crate) { const c = F.items.filter((i) => i.ev === s && !i.got).sort((a, b) => hyp(a.x - p.x, a.z - p.z) - hyp(b.x - p.x, b.z - p.z))[0]; if (c) return c; } const by = (a, b) => hyp(a.x - p.x, a.z - p.z) - hyp(b.x - p.x, b.z - p.z); return s.u.filter((e) => e.alive && !e.cuffed).concat(s.c.filter((c) => c.alive && !c.cuffed)).sort(by)[0] || s; };
  const s0 = (m) => m.boss && m.boss.alive && !m.boss.cuffed && m.in;
  function objective() {
    judge(); if (S.state !== 'play') return; const m = main(), L = [], got = F.inBase ? 0 : F.bag.reduce((n, e) => n + (e.f && info(e).cat !== 'use' && info(e).cat !== 'am' ? 1 : 0), 0), bag = got ? `<span class="bgi"><svg viewBox="0 0 24 24"><path d="M8 7V5.500a4 4 0 0 1 8 0V7M5.500 10a3 3 0 0 1 3-3h7a3 3 0 0 1 3 3v9.500h-13zM8.500 13.500h7v3.500h-7z"/></svg>주운 물건 ${got}</span>` : '';
    if (m) { const left = alive(m), hs = m.c.filter((c) => c.alive && !c.cuffed).length; if (s0(m)) L.push(`류건 <em>${S.fo.line(m.boss)}</em>`); if (!m.in) L.push(`${ro(BLD[m.b].n)} 이동`); if (m.crate && (m.in || m.got)) L.push(`${m.cn || '의약품 상자'} 챙기기 <em>${m.got || 0}/${m.crate}</em>`); if (left && m.in && !(m.crate && m.z0)) L.push(`<span>${m.z0 ? '감염자' : '무장 인원'} 제압</span><em>${left}${m.z0 ? '마리' : '명'} 남음</em>`); if (hs && m.in) L.push(`인질 구하기 <em>${hs}명</em>`); if (m.sn && !m.in && !m.sOk) L.push(`<span class="sub">들어가기 전에 안쪽 확인</span><em>${m.sc ? m.sc.size : 0}/${m.sn}</em>`); if (m.pilot && m.in && m.pilot.alive && !m.pilot.cuffed) L.push(`<span class="sub">드론 조종사</span><em>${m.pilot.state === 'surrender' ? 'F 체포' : '막으면 드론이 떨어짐'}</em>`); }
    const pl = m ? null : line.panel(); if (!m && !pl && F.inBase) L.push('게시판에서 의뢰를 받거나 문을 나서세요');
    for (const s of F.ev.filter((e) => !e.main && e.know && e.state === 'open' && !(pl && pl.ev === e.b)).sort((a, b) => !!b.req - !!a.req || dist2(a) - dist2(b)).slice(0, 4)) { const n = s.c.filter((c) => c.alive && !c.cuffed).length; L.push(`<span class="sub${s.req ? ' rq' : ''}">${s.n} · ${BLD[s.b].n}</span><em>${!s.in ? '' : s.bx ? '상자 열기' : s.crate && (s.got || 0) < s.crate ? `${s.cn} ${s.got || 0}/${s.crate}` : alive(s) ? alive(s) + (s.z0 ? '마리' : '명') : n ? `시민 ${n}명` : ''}</em>`); }
    if (!m || !m.in) L.push(...cargo.rows()); hud.objective(`${bag}<div class="on">${m ? (isMain(m.q.id) && !R.done[m.q.id] ? `<small class="mlt">메인 · ${chapOf(R) + 1}장</small>` : `<small class="mlt sd">${m.hi ? '고위험' : '옆 의뢰'}</small>`) + m.n : pl ? pl.t : F.inBase ? F.at.n : F.back ? `${homeB().n}로 돌아가 보상 확인` : p.x > FARX ? '항구 구역' : '도시 순찰'}</div>${pl ? pl.L : ''}${L.map((t) => `<div class="ob">${t}</div>`).join('')}`);
  }
  // use 가 할 일을 미리 말해 준다(같은 순서). 거짓: 문이 먼저, null: 없음
  function what() {
    const cl = line.clue(), L = near(1.6), it = (cl && L.find((i) => i.e.k === cl)) || L[0], than = it ? hyp(it.x - p.x, it.z - p.z) : 1e9, cg = cargo.what(than); if (cg != null) return cg;
    if (box.prog() >= 0) return { k: 'busy' }; const b = box.near(); if (b && hyp(b.bx.x - p.x, b.bx.z - p.z) - 0.55 <= than) return { k: 'box', x: b.bx.x, z: b.bx.z, n: '보급 상자 열기', y: 0.9 };
    if (it) return { k: 'it', x: it.x, z: it.z, n: info(it.e).n, it, keep: 1 }; const m = line.near() && line.face(); if (m) return { k: 'story', x: m.x, z: m.z, n: `${m.s.who} · ${m.s.k === 'give' ? '전하기' : '이야기'}`, keep: 1, y: 2.05 };
    const st = station(); if (st) return { k: 'st', x: st.s.x, z: st.s.tz ? (st.s.z + st.s.tz) / 2 : st.s.z - 0.5, n: st.s.n, keep: 1, y: st.s.y };
    const t = talkTo(); return t ? { k: 'talk', u: t.u, x: t.u.x, z: t.u.z, n: `${t.q.who} · 대화`, y: 2.05 } : null;
  }
  // 길 안내의 남은 거리: 미니맵 밑 글과 화면 표식이 같은 값을 쓴다. 길이 없을 때만 직선
  const pinD = () => { const P = F.pin; return !P ? null : guide.len ? Math.round(guide.len) : guide.path.length ? 0 : P.r && inR(P.r, p.x, p.z) ? 0 : Math.round(hyp(P.x - p.x, P.z - p.z)); };
  const pinTxt = () => { const P = F.pin; if (!P) return ''; const d = pinD(); return `${P.k === 'ev' ? P.at : P.n} ${d ? d + 'm' : '도착'}`; };
  function use() { const cl = line.clue(), L = near(1.6), it = (cl && L.find((i) => i.e.k === cl)) || L[0], cg = cargo.use(it ? hyp(it.x - p.x, it.z - p.z) : 1e9); if (cg != null) return cg; if (box.use(it ? hyp(it.x - p.x, it.z - p.z) : 1e9)) return true; if (it) return pick(it), true; if (line.use()) return true; const st = station(); if (st && st.s.k === 'sup') { cargo.openShelf(); return true; } const sa = st && cargo.atShop(st.s.k); if (sa) { openTalk(sa); return true; } if (st) { openHQ(st.s.k); return true; } const t = talkTo(); if (t) { openTalk(t); return true; } return false; }
  // 항구 소리: 물가에 가까울수록 물결이 커지고, 배 옆에서는 선체가 삐걱인다. 건물 안에서는 멀게
  function shore(dt) { const d = Math.max(0, 139 - p.x), rm = G.roomAt(p.x, p.z), ins = rm && !rm.outdoor, k = Math.max(0, 1 - d / 46); sfx.loop('x:sea-loop', 0.5 * k * k * (ins ? 0.35 : 1)); if (k <= 0) return; if ((F.hl = (F.hl ?? 5) - dt) <= 0) { F.hl = rnd(9, 20); if (p.x > 126) sfx.any(['x:hull-1', 'x:hull-2', 'x:hull-3'], (ins ? 0.12 : 0.26) * k, rnd(0.8, 1), { pan: p.x > 146 ? rnd(-0.4, 0.4) : 0.5 }); } if ((F.hn = (F.hn ?? 14) - dt) <= 0) { F.hn = rnd(75, 150); sfx.any(['x:horn-far'], ins ? 0.1 : 0.22, rnd(0.9, 1.02), { pan: 0.6 }); } }
  // 새 신고를 미룰 때: 첫 의뢰가 끝나기 전, 교전 중, 의뢰·사건 건물 안
  const busy = () => S.time - (p.fireT ?? -99) < 6 || S.fo.fight() || F.ev.some((s) => s.state === 'open' && (s.main || s.in) && inR(s.r, p.x, p.z, 1)) || S.reds.some((e) => e.alive && !e.cuffed && (e.zed ? hyp(e.x - p.x, e.z - p.z) < 7 : e.state === 'engage' && hyp(e.x - p.x, e.z - p.z) < 26));
  function update(dt) {
    if (F.wm && S.time > 0.4) { X.scene.remove(F.wm); F.wm = null; cargo.warmed(); for (const u of F.wu) X.dropUnit(u); }
    p.speedMul = p.sp0; box.step(dt); cargo.step(dt); if (F.pop.length) stepPop(dt); shore(dt); if ((F.ft = (F.ft || 0) - dt) <= 0) { F.ft = 0.5; for (const f of F.folk) f.u.spot = hyp(f.u.x - p.x, f.u.z - p.z) < 26 ? 1e9 : -1; } if (F.askT && (F.askT -= dt) <= 0) { F.askT = 0; hud.hint('구한 사람이 할 말이 있는 것 같다 — F 대화'); }
    // 은신처 안팎
    const ins = !!inHQ(p) && !!G.roomAt(p.x, p.z)?.hq, hot = S.reds.some((e) => e.alive && e.state === 'engage' && hyp(e.x - p.x, e.z - p.z) < 5); if (ins !== F.inBase && (!ins || !hot)) (ins ? enter : leave)(); if (!ins) { F.outT += dt; if ((F.keep = (F.keep || 0) - dt) <= 0) { F.keep = 1.5; folks(); openQuest(); if (F.outT > (F.svT || 0) + 4 || F.outT < (F.svT || 0)) { F.svT = F.outT; saveGame(save); } } }
    if ((F.dt = (F.dt || 0) - dt) <= 0) { F.dt = 0.4; for (const d of F.base.doors) if (S.z.safe.has(d.id) && d.open && !d.gone) { const c = { x: d.x + 0.5, z: d.z + 0.5 }; if (S.blues.some((b) => hyp(b.x - c.x, b.z - c.z) < 1.9)) d.cl = 0; else if ((d.cl = (d.cl || 0) + 0.4) > 1.2 && !S.units.concat(S.z.list).some((u) => u.alive && hyp(u.x - c.x, u.z - c.z) < 0.9)) { d.open = false; sfx.door(true, X.hear(c.x, c.z), false); } } if (F.inBase) for (const b of S.mates) if (b.down) heal(b); }
    // 한꺼번에 만들면 화면이 멈칫한다 → 한 명씩 나눠서
    if (F.tq.length && (F.tk -= dt) <= 0) { const [w, t] = F.tq.shift(); X.radio(w, t); F.tk = 2.6 + t.length * 0.075; }
    const calm = !F.hq && !F.open && !p.down && !S.reds.some((e) => e.alive && hyp(e.x - p.x, e.z - p.z) < 12 && (e.zed || e.state === 'engage')); // 창이 열려 있거나 싸우는 중이면 이야기 화면을 미룬다
    if (F.end && (F.end.t -= dt) <= 0 && calm) { const k = F.end.k; F.end = null; R.end = k; saveGame(save); story('이야기 끝 · 도시는 계속된다', '마지막 배', ENDING[k]); }
    line.tick(dt);
    const far = p.x > FARX; if (far !== F.zone) { F.zone = far; hud.banner(far ? '항구 구역' : '도심', far ? (lv() < FARLV ? `위험 · 권장 레벨 ${FARLV}` : '검은 부두의 영역') : '해문시 봉쇄 구역'); }
    if (F.late && (F.late.t -= dt) <= 0) { const n = F.late.n; F.late = null; if (!F.inBase) S.z.horde(n, 0.4, '총소리를 들은 무리가 다가온다'); }
    if ((F.et = (F.et || 0) - dt) <= 0) { F.et = 0.5; F.calm = !!R.done.q1 && !busy(); for (const s of F.ev) if (s.state === 'open') { if (s.dr) sky(s); if (s.sn && !s.in && !s.sOk) peek(s); } }
    if (F.q.length && (F.qt = (F.qt || 0) - dt) <= 0) { F.qt = 0.4; F.q.shift()(); }
    if (!F.inBase) { for (const s of F.ev) if (s.call && !s.know && !s.wait && F.calm && F.outT > 7 && S.time > (F.rt2 || 0)) { s.call = 0; s.know = true; F.rt2 = S.time + 50; F.next = Math.max(F.next, 50); X.radio('본부', `알파, 신고 접수. ${s.text}`); hud.hint(`새 사건 · ${s.n} (${BLD[s.b].n}) — 갈지 말지는 자유`); } if ((F.next -= dt) <= 0) F.next = !F.calm ? 2 : dispatch() ? rnd(50, 85) : 12; }
    stepPin(dt); if ((F.tt = (F.tt || 5) - dt) <= 0) { F.tt = 3; tidy(); }
    if (F.open) { F.rt = (F.rt || 0) - dt; if (F.dirty || F.rt <= 0) { F.rt = 0.3; F.dirty = 0; invUI.draw(F, S, near(2.6)); } }
  }
  function toggle(v = !F.open) { if (v === F.open || F.hq) return; F.open = v; if (v) { F.dirty = 0; invUI.show(F, S, act, () => toggle(false)); invUI.draw(F, S, near(2.6)); } else invUI.hide(); sfx.kit('pouch', 0.3); }
  // 드론을 띄우는 조종사: 가까이 가면 하나씩 띄운다. 모두 띄웠거나 조종사가 막히면 끝난다
  function sky(s) {
    const E = S.tech && S.tech.ed, u = s.pilot; if (!E || !u || !u.alive || u.cuffed || u.state === 'surrender' || F.inBase) return; const D = hyp(u.x - p.x, u.z - p.z); if (D < 70) E.warm(); if (D > 42 || p.down) { return; }
    if (s.dt0 == null) { s.dt0 = S.time + 1.5; s.dn = 0; } if (S.time < s.dt0 || s.dn >= s.dr || E.n >= (s.dr > 2 ? 2 : 1)) return; const k = s.dn % 2 ? 'ekam' : 'espy'; if (E.spawn(k, u.x, u.z, { y: 2.4, hx: s.x, hz: s.z, by: u, tag: 's' + s.id })) { s.dn++; s.dt0 = S.time + (s.dr > 2 ? 22 : 30); }
  }
  // 들어가기 전에 안을 살핀 수
  function peek(s) { s.sc = s.sc || new Set(); const n0 = s.sc.size; for (const u of s.u) if (u.alive && (u.spot > S.time || (u.scT || -99) > S.time - 6)) s.sc.add(u); if (s.sc.size > n0 && s.know) hud.hint(`안쪽 확인 ${Math.min(s.sn, s.sc.size)}/${s.sn}`); if (s.sc.size >= s.sn) { s.sOk = 1; sfx.confirm(); X.radio('본부', '안쪽 위치 확인. 준비되면 들어가라.'); } }
  const onScan = (L) => { for (const u of L) u.scT = S.time; };
  // 떨어진 적 드론: 방해총으로 내려앉힌 것은 온전해서 부품이 더 나온다
  function onDrone() { R.dr = (R.dr || 0) + 1; }
  function wreck(u) { if (u.looted) return; u.looted = 1; const L = u.jd ? [{ k: 'chip', n: 1 }, ...(Math.random() < 0.3 ? [{ k: u.k === 'espy' ? 'scout' : 'fpv', n: 1 }] : [])] : Math.random() < 0.55 ? [{ k: Math.random() < 0.5 ? 'chip' : 'tool', n: 1 }] : []; for (const e of L) drop(e, u.x, u.z, true); }
  function onKill(e) { F.kills++; if (e.boss) { if (Math.random() < BOSSTOP) drop(bossTop(R), e.x, e.z, true); drop(rollRich(2), e.x, e.z, true); drop(rollRich(2), e.x, e.z, true); } for (const d of rollKill(e, luck())) drop(d, e.x, e.z, true); }
  function mini(x, s, ox, oy) { // 미니맵: 길, 사건·거점 외곽, 화면 밖 목표는 가장자리에
    const c = x.canvas, P = F.pin, bot = 0, k = 0.55 + 0.45 * Math.sin(S.time * 4), box = (r, col, w) => { const a = ox + (r[0] - 1) * s, b = oy + (r[1] - 1) * s, u = (r[2] - r[0] + 3) * s, v = (r[3] - r[1] + 3) * s; x.strokeStyle = 'rgba(5,8,10,.7)'; x.lineWidth = w + 2.4; x.strokeRect(a, b, u, v); x.strokeStyle = col; x.lineWidth = w; x.strokeRect(a, b, u, v); };
    const edge = (o, m) => { const a = ox + o.x * s, b = oy + o.z * s, u = Math.max(m, Math.min(c.width - m, a)), v = Math.max(m, Math.min(c.height - m - bot, b)); return [u, v, a !== u || b !== v]; };
    for (const v of F.ev) if (v.know && v.state === 'open') { x.fillStyle = v.main ? `rgba(255,181,46,${0.1 + 0.12 * k})` : 'rgba(228,226,216,.08)'; x.fillRect(ox + (v.r[0] - 1) * s, oy + (v.r[1] - 1) * s, (v.r[2] - v.r[0] + 3) * s, (v.r[3] - v.r[1] + 3) * s); box(v.r, v.main ? GOLD : PAPER, 2); } for (const b of BASES) box(b.r, GREEN, 2);
    if (P && guide.path.length > 1) drawRoute(x, guide.path, s, ox, oy, 4.4, S.time);
    { const [a, b, o] = edge(homeB(), 16); if (o) { x.fillStyle = 'rgba(5,8,10,.85)'; x.fillRect(a - 9, b - 9, 18, 18); x.fillStyle = GREEN; x.fillRect(a - 6, b - 6, 12, 12); } }
    for (const v of F.ev) if (v.know && v.state === 'open') { const [a, b] = edge(v, 18); symbol(x, a, b, v.main ? 1.45 : 1.15, v.main ? GOLD : PAPER, v.z0 ? 'z' : v.crate ? 'c' : 'e', v.main); }
  }
  function miniPin(x, s, ox, oy) { // 핀과 안내 글은 맨 위에
    const P = F.pin, c = x.canvas; if (!P) return; const a = Math.max(18, Math.min(c.width - 18, ox + P.x * s)), b = Math.max(40, Math.min(c.height - 12, oy + P.z * s));  drawPin(x, a, b, 1.55);
  }
  const hello = () => { if (!R.intro) { R.intro = 1; saveGame(save); story('봉쇄 41일째', '해문시', INTRO, () => greet()); if (botOn()) greet(); } else greet(); };
  const greet = () => X.radio('본부', R.runs ? '알파, 여기는 본부. 준비되면 움직여라.' : '알파, 여기는 본부. 게시판에 첫 의뢰를 걸어 두었다.');
  return Object.assign(F, { X, homeB, setPin: (t) => F.line.userPin(t), pinTo: setPin, setup, update, objective, use, what, pinD, pinTxt, onKill, mini, miniPin, toggle, act, near, drop, goal: goalOf, onScan, onDrone, wreck, pick, fall, quit, hqKey, openHQ, closeHQ, accept, giveUp, hello, swapThrow, useThrow, throws: () => [count('fl'), count('fr')], tcount: count, tset: setN, frag: () => F.thr === 'fr', main, station, dispatch, addEv, tidy, endEv, openMap, closeMap, story, onFree, nextLook: () => { if (F.face) return F.face; const q = nextAsk(); return q && LOOKS[q.id]; }, talkers, talkTo, stOf, openTalk, closeTalk, dropReq, folks });
}
