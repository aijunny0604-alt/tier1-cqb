// 보급품: 물자 창고, 상자 들기, 부탁, 회수, 작전 중 보급 요청. S.fd.cargo 로 쓴다(만드는 곳은 field.js)
// ── 이어 쓰는 법 ──
//   창고: C.have(k) 남은 상자 수, C.put(k, n) 넣기, C.spend({ a: 1, m: 1 }) 모자라면 아무것도 빼지 않고 false. k 는 a 탄약, m 의약품, f 식량, p 부품
//   상자: const w = C.spawn(k, x, z, tag) 도시에 놓기(저장까지 된다. tag 로 어느 일의 상자인지 구분), C.list 모든 상자, C.byTag(tag), C.gone(w) 없애기
//         w.c 저장되는 값 { i, k, t, x, z }, w.u 든 사람(없으면 null). 들고 있는 동안 w.c.x·z 가 따라오므로 언제 저장해도 수가 맞는다
//   들기: C.grab(w, 유닛) / C.drop(유닛). 플레이어와 대원 모두 된다. 유닛.cg 가 든 상자. 총은 내려놓을 때 저절로 돌아온다
//   받는 자리 더하기: C.sinks.push({ x, z, n, ok: (w, u) => 참, take: (w, u) => { … } }). take 를 부르기 전에 상자는 이미 사라진다. 트럭 짐칸도 이것으로 하면 F 와 대원 전하기가 그대로 된다
//   표식 더하기: C.extra = (goal, L) => { … } (marks.js 의 goal 과 같다)
// 글과 조건은 cargo_asks.js, 그림은 cargo_mesh.js, 화면은 cargo_ui.js
import { KINDS } from './kinds.js';
import * as THREE from 'three';
import { sfx, techLoop } from './audio.js';
import { hud } from './ui.js';
import { bonePos } from './rig.js';
import { techMesh } from './drone.js';
import { stow } from './rpg.js';
import { KIND, KS, CAP, LVM, SHELF, SPOT, SALV, ASKS, askOf, toOf, supOf, lvOf } from './cargo_asks.js';
import { crateMesh, makeRack, makePlaces, CH, CW } from './cargo_mesh.js';
import { shelfUI } from './cargo_ui.js';
import { makeConvoy } from './convoy.js';
const PI = Math.PI, hyp = Math.hypot, rnd = (a, b) => a + Math.random() * (b - a), cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), sm = (t) => { t = cl(t); return t * t * (3 - 2 * t); };
const SLOW = 0.84, REACH = 1.55, MAXA = 2, MAXC = 14; // 든 사람의 걸음, 손이 닿는 거리, 한꺼번에 맡는 부탁, 도시에 저절로 놓이는 상자의 한도
export function makeCargo({ S, G, F, X, R, save, lv, drop, ak, lvUp, lvLine, opened, rewards, saveGame }) {
  const p = S.player, L = []; supOf(R); const near = (a, x, z) => hyp(a.x - x, a.z - z), C = { R, list: L, sinks: [], extra: null };
  let look = null, racks = [], T1 = 0, T2 = 0, air = null, svT = 0, own = [], rv = [], guardM = null; const told = {}, seen = {}, zdone = {};
  // ───────── 창고와 상자 ─────────
  C.have = (k) => R.sup[k]; C.put = (k, n = 1) => { R.sup[k] += n; sync(); }; C.spend = (q) => { for (const k in q) if (R.sup[k] < q[k]) return false; for (const k in q) R.sup[k] -= q[k]; sync(); return true; };
  function wrap(c) { const m = crateMesh(c.k), w = { c, m, u: null, k: 0 }; c.a = c.a ?? rnd(0, 6.28); m.position.set(c.x, 0, c.z); m.rotation.y = c.a; X.scene.add(m); L.push(w); return w; }
  C.spawn = (k, x, z, t = '') => { const c = { i: (R.cgi = (R.cgi || 0) + 1), k, t, x: +x.toFixed(2), z: +z.toFixed(2) }; R.cg.push(c); return wrap(c); };
  C.byTag = (t) => L.filter((w) => w.c.t === t); C.gone = (w) => { if (w.u) letGo(w.u); w.m.removeFromParent(); const i = L.indexOf(w), j = R.cg.indexOf(w.c); if (i >= 0) L.splice(i, 1); if (j >= 0) R.cg.splice(j, 1); };
  const open = (x, z, r = 0.3) => !G.circleBlocked(x, z, r) && !G.doorAt(x, z), clear = (x, z, d = 0.62) => !L.some((w) => !w.u && near(w.c, x, z) < d);
  C.aside = (w) => { const s = w.c.t === 'sv' && R.sv && SPOT[SALV[R.sv.n % SALV.length]]; for (const see of [1, 0]) for (let r = 0.3; r < 7; r += 0.25) for (let i = 0; i < 20; i++) { const x = w.c.x + Math.sin(i * PI / 10) * r, z = w.c.z + Math.cos(i * PI / 10) * r; if (!open(x, z, 0.4) || (see && !G.walkLine(w.c.x, w.c.z, x, z, 0.1)) || C.cv.onRoad(x, z) || (s && near(s, x, z) > 5.6) || L.some((q) => q !== w && !q.u && near(q.c, x, z) < 0.8)) continue; w.c.x = +x.toFixed(2); w.c.z = +z.toFixed(2); if (near(p, x, z) < 30) w.fly = { t: 0, p: w.m.position.clone(), q: w.m.quaternion.clone(), T: 0.6, h: 0 }; else w.m.position.set(w.c.x, 0, w.c.z); return true; } return false; };
  function around(x, z, n, r0 = 1.2, box) { const O = []; for (let r = r0; r < (box ? 5.6 : 4.5) && O.length < n; r += 0.35) for (let i = 0; i < 16 && O.length < n; i++) { const a = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * PI / 8 + rnd(-0.12, 0.12), u = x + Math.sin(a) * r, v = z + Math.cos(a) * r; if (open(u, v, 0.42) && clear(u, v, 0.8) && !(box && C.cv.onRoad(u, v)) && !O.some((q) => hyp(q[0] - u, q[1] - v) < 0.85)) O.push([u, v]); } return O; }
  // ───────── 들고 내려놓기 ─────────
  function flip() { const s = p.slots[p.slot]; s.ammo = p.ammo; if (p.reload > 0) s.mags++; p.reload = 0; p.th = p.gCh = null; p.slot ^= 1; const n = p.slots[p.slot]; p.w = n.w; p.ammo = n.ammo; X.swap(p, p.w.id); }
  C.grab = (w, u) => {
    if (!w || w.u || u.cg || u.down) return false; w.u = u; u.cg = w; u.cgo = null; w.k = 0; w.fly = null; const b = u.mesh.userData.body || u.mesh, q = new THREE.Vector3(); w.m.getWorldPosition(q); b.attach(w.m); w.in = -0.7; w.p0 = w.m.position.clone(); w.q0 = w.m.quaternion.clone();
    if (u.isPlayer) { p.pr = false; w.sl = p.slot; if (p.slot === 0) flip(); } else hold(u); sfx.hand({ k: 'crate' }, 'off', 0); if (u.isPlayer) hud.banner('', `${KIND[w.c.k].n} 상자`); picked(w); return true;
  };
  const hold = (m) => { m.cgW = { w: m.w, a: m.ammo }; m.w = p.slots[1].w; m.ammo = m.w.mag; m.reload = 0; X.swap(m, m.w.id); m.cgS = m.speedMul; m.speedMul *= SLOW; };
  function letGo(u) { const w = u.cg; u.cg = null; u.cgk = 0; if (w) w.u = null; if (u.isPlayer) { if (w && w.sl === 0 && p.slot === 1 && !p.down) flip(); else if (w && w.sl === 0 && p.slot === 1) C.back = 1; } else if (u.cgW) { if (u.w === p.slots[1].w) { u.w = u.cgW.w; u.ammo = u.cgW.a; u.reload = 0; X.swap(u, u.w.id); } if (u.cgS) u.speedMul = u.cgS; u.cgW = u.cgS = null; u.tst = null; } return w; }
  C.drop = (u, quiet) => { // 앞쪽 빈자리에 내려놓는다. 막혀 있으면 옆으로, 그래도 없으면 발밑
    const w = u.cg; if (!w) return null; const a0 = u.va ?? u.ang; let x = u.x, z = u.z; if (!u.down) f: for (const r of [0.66, 0.5, 0.8]) for (const d of [0, 0.5, -0.5, 1, -1, 1.7, -1.7, 2.5, -2.5]) { const s = u.x + Math.sin(a0 + d) * r, v = u.z + Math.cos(a0 + d) * r; if (open(s, v, 0.3) && clear(s, v) && G.walkLine(u.x, u.z, s, v, 0.12)) { x = s; z = v; break f; } }
    letGo(u); X.scene.attach(w.m); w.c.x = +x.toFixed(2); w.c.z = +z.toFixed(2); w.c.a = a0; w.fly = { t: 0, p: w.m.position.clone(), q: w.m.quaternion.clone(), T: u.down ? 0.3 : 0.36, h: u.down ? 0.1 : 0 }; if (!quiet) w.fly.s = 1; return w;
  };
  // 받는 자리: 부탁 먼저, 그다음 창고 선반
  const sinkOf = (w, u, r = 2) => { const k = w.c.k, D = []; for (const o of R.ask.on) { const q = askOf(o.id), t = toOf(q); if (q.k === k && near(u, t.x, t.z) < r) D.push({ ...t, d: near(u, t.x, t.z), q, o }); } for (const s of C.sinks) if (near(u, s.x, s.z) < r && s.ok(w, u)) D.push({ ...s, d: near(u, s.x, s.z), s }); if (D.length) return D.sort((a, b) => a.d - b.d)[0]; for (const s of SHELF) if (near(u, s.x, s.z) < r) return { ...s, d: near(u, s.x, s.z), shelf: 1, full: R.sup[k] >= CAP }; return null; };
  function deliver(w, D, u) {
    if (D.full) { if (u.isPlayer) hud.banner('', `${KIND[w.c.k].n} 줄이 가득 찼다`); return false; } const k = w.c.k; X.gest(u, 'grab'); C.gone(w); sfx.hand({ k: 'crate' }, 'drop', 0);
    if (D.shelf) { R.sup[k]++; hud.banner('', `${KIND[k].n} 상자를 창고에 넣었다 · ${R.sup[k]}/${CAP}`); } else if (D.s) D.s.take(w, u); else { const { q, o } = D; o.n = (o.n || 0) + 1; if (q.pl) R.dl[q.pl] = Math.min(LVM, R.dl[q.pl] + 1); if (o.n >= q.c) paid(q); else hud.banner('', `${q.n} · ${o.n}/${q.c}`); } sync(); saveGame(save); T1 = 0; return true;
  }
  // ───────── 부탁 ─────────
  const st = C.st = (q) => (R.ask.on.some((o) => o.id === q.id) ? 'on' : !q.re && R.ask.done[q.id] ? 'done' : 'new'), onOf = (q) => R.ask.on.find((o) => o.id === q.id);
  const can = (q) => q.lv <= Math.max(1, lv()) && st(q) === 'new' && (!q.after || !!R.ask.done[q.after]) && !(q.pl && ASKS.some((o) => o !== q && o.pl === q.pl && (st(o) === 'on' || (st(o) === 'new' && ASKS.indexOf(o) < ASKS.indexOf(q) && o.lv <= Math.max(1, lv()) && !o.re)))); // 한 곳에서 한 번에 하나씩
  C.asks = () => ({ on: R.ask.on.map((o) => askOf(o.id)), nw: ASKS.filter(can), done: ASKS.filter((q) => !q.re && R.ask.done[q.id]) }); C.full = () => R.ask.on.length >= MAXA; C.n = (q) => (onOf(q) || { n: (R.ask.part || {})[q.id] || 0 }).n || 0; C.ask = askOf;
  C.take = (id) => {
    const q = askOf(id); if (!q || !can(q) || C.full()) return false; R.ask.on.push({ id, n: (R.ask.part || {})[id] || 0 });
    if (q.s != null && !R.ask.seed[id]) { R.ask.seed[id] = 1; const s = SPOT[q.s]; for (const [x, z] of around(s.x, s.z, q.c, 1.2, 1)) C.spawn(q.k, x, z, 'a:' + id); } saveGame(save); route(q); return true; // 물건은 부탁마다 딱 한 번만 놓인다
  };
  C.quitAsk = (id) => { const o = onOf(askOf(id)); if (!o) return; R.ask.on = R.ask.on.filter((x) => x !== o); if (o.n) (R.ask.part = R.ask.part || {})[id] = o.n; if (F.pin && F.pin.key === 'sup:' + id) F.pinTo(null); saveGame(save); };
  // 길 안내: 상자를 들었거나 창고에서 가져갈 것이면 받는 곳으로, 아니면 물건이 있는 곳으로
  const srcOf = (q) => { const A = C.byTag('a:' + q.id).filter((w) => !w.u); if (A.length) return A.sort((a, b) => near(a.c, p.x, p.z) - near(b.c, p.x, p.z))[0].c; return null; }, held = (k) => S.blues.some((b) => b.cg && b.cg.c.k === k);
  const route = C.route = (q) => { const s = held(q.k) ? null : srcOf(q), t = s || toOf(q); F.pinTo({ k: 'pt', x: t.x, z: t.z, n: s ? `${KIND[q.k].n} 상자` : toOf(q).n, key: 'sup:' + q.id }); };
  function picked(w) { for (const o of R.ask.on) { const q = askOf(o.id); if (q.k === w.c.k && (!F.pin || String(F.pin.key || '').startsWith('sup:'))) { route(q); return; } } }
  function paid(q) {
    const o0 = opened(); R.ask.on = R.ask.on.filter((o) => o.id !== q.id); R.ask.done[q.id] = (R.ask.done[q.id] || 0) + 1; if (R.ask.part) delete R.ask.part[q.id]; R.money += q.m; const U = lvUp(q.xp); for (const g of q.gift) stow(R, { ...g }); R.ask.w[q.pl || q.id] = q.id; F.tq.push([q.who, q.end]); F.tk = 1.6;
    hud.banner('부탁 해결', '', { p: 2, rew: { n: q.n, it: rewards(q.gift), m: q.m, xp: q.xp, cuffs: 0, lv: lvLine(U, o0, false), w: R.money, ...F.gain } }); if (F.pin && F.pin.key === 'sup:' + q.id) F.pinTo(null);
  }
  const unitOf = (q) => (q.pl === 'clinic' ? F.line && F.line.city.unit('doc') : q.pl === 'shop' ? F.keeper : q.pl === 'post' ? F.trader : (own.find((o) => o.q === q) || {}).u);
  C.askers = () => ASKS.filter((q) => st(q) === 'on' || can(q)).map((q) => ({ q, u: unitOf(q) })).filter((t) => t.u);
  C.atShop = (k) => { const t = k === 'shop' && C.askers().find((a) => a.q.pl === (F.at.i ? 'post' : 'shop') && st(a.q) === 'new' && !seen[a.q.id]); if (t) seen[t.q.id] = 1; return t; }; // 계산대에 처음 갔을 때는 할 말부터
  C.word = (pl) => { const q = askOf(R.ask.w[pl]); return q ? q.say : null; };
  // ───────── 회수 ─────────
  const siteOf = () => R.sv && SPOT[SALV[R.sv.n % SALV.length]], left = () => { const s = siteOf(); return C.byTag('sv').filter((w) => !w.u && near(w.c, s.x, s.z) < 6); };
  const farOK = (s) => !s.far || lv() >= 5;
  function salvage() { // 앞의 일이 끝나고 다른 사건을 하나 해결해야 다음 소식이 온다
    const v = R.sv; if (!v || v.d) { if (!R.done.q1 || !F.calm || F.outT < 25 || S.time < svT || (v && (R.solved || 0) <= v.c) || L.length >= MAXC) return; let n = v ? v.n + 1 : 0; for (let i = 0; i < SALV.length; i++, n++) { const s = SPOT[SALV[n % SALV.length]]; if (farOK(s) && near(p, s.x, s.z) > 18 && !(s.far && p.x < 80) && !ASKS.some((q) => q.s === SALV[n % SALV.length] && (st(q) === 'on' || can(q))) && !L.some((w) => near(w.c, s.x, s.z) < 7)) break; if (i === SALV.length - 1) return; }
      const s = SPOT[SALV[n % SALV.length]], c = lv() >= 8 ? 3 : 2, lo = KS.slice().sort((a, b) => R.sup[a] - R.sup[b] || Math.random() - 0.5); R.sv = { n, c: R.solved || 0 }; around(s.x, s.z, c, 1.2, 1).forEach(([x, z], i) => C.spawn(lo[i % 3], x, z, 'sv')); C.sv = 0; saveGame(save); X.radio('본부', `${s.n}에 물자가 실린 채 버려져 있다. 무전을 들은 건 우리만이 아니다.`); hud.hint(`버려진 물자 · ${s.n} — 먼저 가면 조용히 실어 올 수 있다`); return; }
    const s = siteOf(), n = left().length; if (!n) { v.d = 1; v.c = R.solved || 0; const o0 = opened(), t = lvLine(lvUp(30), o0); X.radio('본부', rv.some((e) => e.alive && !e.cuffed) ? '물자를 뺐다. 놈들과 더 싸울 필요는 없다.' : '물자 회수 확인. 잘했다.'); if (t) hud.hint(t); svT = S.time + 60; saveGame(save); return; }
    C.sv = (C.sv || 0) + 0.5; if (C.sv > 75 && !C.svh && !v.r) { C.svh = 1; X.radio('본부', '다른 무전이 잡힌다. 놈들도 그 차를 찾고 있다.'); }
    if (C.sv > 140 && !v.r) { v.r = 1; C.svh = 0; const far = near(p, s.x, s.z) > 45, n2 = 3 + (lv() >= 6 ? 1 : 0) + (lv() >= 12 ? 1 : 0), O = []; for (let i = 0; i < 400 && O.length < n2; i++) { const a = rnd(0, 6.28), r = far ? rnd(2, 5) : rnd(17, 27), x = Math.floor(s.x + Math.sin(a) * r), z = Math.floor(s.z + Math.cos(a) * r), q = G.roomAt(x + 0.5, z + 0.5); if (!G.free(x, z) || (q && !q.outdoor) || G.circleBlocked(x + 0.5, z + 0.5, 0.35) || near(p, x, z) < 17 || (G.los(p.x, p.z, x + 0.5, z + 0.5) && near(p, x, z) < 26) || O.some((o) => hyp(o.x - x, o.z - z) < 1.5)) continue; O.push({ x, z }); }
      const cells = []; for (let z = -5; z <= 5; z++) for (let x = -5; x <= 5; x++) { const a = Math.floor(s.x) + x, b = Math.floor(s.z) + z; if (G.free(a, b)) cells.push({ x: a, z: b }); } const t = cl((lv() - 3) / 11, 0, 1.25); O.forEach((c, i) => F.q.push(() => { if (R.sv !== v || v.d) return; const e = X.makeRed(c, i, { home: { cells }, t, diff: 0.68 + Math.min(0.46, lv() * 0.031), heavy: lv() >= 9 && i === 0 }); e.state = 'alert'; e.lkx = s.x; e.lkz = s.z; const g = cells[(Math.random() * cells.length) | 0]; if (g) { e.goal = { x: g.x + 0.5, z: g.z + 0.5 }; e.coverDone = true; e.coverT = 6; } rv.push(e); })); if (O.length) { X.radio('본부', far ? '놈들이 먼저 닿았다. 물자는 아직 그 자리에 있다.' : '놈들이 그쪽으로 간다. 부딪칠 준비를 해라.'); F.rvN = O.length; } saveGame(save); }
  }
  const tidyRv = (all) => { if (all) { rv.forEach((e) => X.dropUnit(e)); rv = []; } else if (!R.sv || R.sv.d) rv = rv.filter((e) => { if (hyp(e.x - p.x, e.z - p.z) < 28) return true; X.dropUnit(e); return false; }); };
  // ───────── 작전 중 보급 요청 ─────────
  const key = () => (R.cur ? `${R.cur}:${R.done[R.cur] || 0}` : ''), isOut = (x, z) => { const r = G.roomAt(x, z); return !r || r.outdoor; };
  function pad() { const ok = (x, z) => { if (!isOut(x, z) || !open(x, z, 0.5)) return false; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (G.t[Math.floor(x) + a + (Math.floor(z) + b) * G.W] === 1) return false; return clear(x, z, 0.9); }; for (const los of [1, 0]) for (let r = 2; r < 15; r += 0.7) for (let i = 0; i < 14; i++) { const a = p.ang + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * PI / 7, x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r; if (ok(x, z) && (!los || G.los(p.x, p.z, x, z))) return { x, z }; } return null; }
  C.callNo = () => (F.inBase ? '거점 밖에서만' : !R.cur ? '의뢰 중에만' : R.air && R.air.k === key() ? '이번 의뢰에서 이미 불렀다' : air ? '드론이 아직 돌아가지 않았다' : !(R.sup.a || R.sup.m) ? '창고에 탄약·의약품이 없다' : '');
  C.call = () => {
    const no = C.callNo(); if (no) { hud.banner('', no); sfx.fx('err'); return false; } const q = pad(); if (!q) { hud.banner('', '트인 곳에서만 부를 수 있다'); sfx.fx('err'); return false; } const a = R.sup.a ? 1 : 0, m = R.sup.m ? 1 : 0; R.sup.a -= a; R.sup.m -= m; R.air = { k: key(), a, m }; sync(); saveGame(save);
    const g = new THREE.Group(), d = techMesh('scout'), w = crateMesh(a ? 'a' : 'm'), rope = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 1, 6).translate(0, -0.5, 0), new THREE.MeshStandardMaterial({ color: 0x1c1f1e, roughness: 0.9 })); const bb = new THREE.Box3().setFromObject(d), s = 1.15 / Math.max(0.1, bb.max.x - bb.min.x); d.scale.multiplyScalar(s); d.traverse((o) => { if (o.isMesh) o.castShadow = true; }); w.scale.setScalar(1.25); g.add(d, w, rope); X.scene.add(g); const an = rnd(0, 6.28); air = { ...q, g, d, w, rope, t: 0, a: an, land: 0 }; X.gest(p, 'point'); sfx.confirm(); X.radio(p.call, '보급 요청. 위치 보낸다.'); F.tq.push(['본부', '드론을 띄웠다. 소리가 나니 주변을 살펴라.']); F.tk = 1.5; return true;
  };
  const refund = () => { const r = R.air; if (r && (r.a || r.m)) { R.sup.a += r.a || 0; R.sup.m += r.m || 0; r.a = r.m = 0; r.k = ''; } if (air) { X.scene.remove(air.g); techLoop('t:scout-loop', 0); air = null; } sync(); };
  function stepAir(dt) {
    const A = air; if (!A) return; A.t += dt; const H = 7.2, t = A.t, inn = sm(t / 4), low = sm((t - 4) / 3.2), out = cl((t - 8.2) / 4), dx = Math.sin(A.a), dz = Math.cos(A.a), fly = (1 - inn) * 30 - out * out * 34, y = H + (1 - inn) * 3 + out * out * 8 + Math.sin(t * 2.1) * 0.05, X0 = A.x + dx * fly + Math.sin(t * 1.3) * 0.05, Z0 = A.z + dz * fly;
    if (A.d.visible) { A.d.position.set(X0, y, Z0); A.d.rotation.set(Math.cos(A.a) * (inn < 1 ? -0.22 * Math.sin(PI * inn) : out * 0.25), A.a, 0); const len = inn < 1 ? 0.7 : 0.7 + (H - 0.7 - CH * 1.25) * low; if (!A.land) A.w.position.set(X0, y - len - CH * 1.25, Z0); const ln = A.land ? Math.max(0.3, (y - 0.6) * (1 - cl((t - 7.6) / 0.6)) + 0.3) : len; A.rope.position.set(X0, y, Z0); A.rope.scale.y = ln; const h = X.hear(X0, Z0); if (!(A.sv > 0)) { A.sv = 0.12; techLoop('t:scout-loop', 0.42 * Math.max(0, 1 - hyp(h.d, y) / 30), 0.78); } else A.sv -= dt; }
    if (t > 4 && !A.n1) { A.n1 = 1; X.noise(A.x, A.z, 20, { x: A.x, z: A.z }); S.z.horde(Math.round(5 + Math.min(5, lv() * 0.4)), 0.25); }
    if (low >= 1 && !A.land) { A.land = 1; A.w.position.set(A.x, 0, A.z); sfx.any(['x:steel-slam'], 0.3 * Math.max(0.1, 1 - X.hear(A.x, A.z).d / 26), 1.3, { rev: 0.1 }); hud.hint('보급 상자가 내려왔다 — F 열기'); }
    if (t > 12.4 && A.d.visible) { A.d.visible = A.rope.visible = false; techLoop('t:scout-loop', 0); } if (A.open && !A.d.visible && near(p, A.x, A.z) > 20) { X.scene.remove(A.g); air = null; }
  }
  function openAir() { const r = R.air, A = air, L2 = []; if (r.a) L2.push({ k: ak(), n: 3 }, { k: F.thr, n: 1 }); if (r.m) L2.push({ k: 'med', n: 2 }, { k: 'pill', n: 1 }); r.a = r.m = 0; A.open = 1; X.gest(p, 'grab'); sfx.any(['x:ratchet'], 0.35, 1, { rev: 0.05 }); const a0 = Math.atan2(p.x - A.x, p.z - A.z); L2.forEach((e, i) => { const a = a0 + (i - (L2.length - 1) / 2) * 0.55; drop(e, A.x + Math.sin(a) * 1.05, A.z + Math.cos(a) * 1.05, true, { x: A.x, y: 0.45, z: A.z, w: 0.1 + i * 0.09 }); }); saveGame(save); }
  const airNear = () => air && air.land && !air.open && near(p, air.x, air.z) < 1.7;
  // ───────── F 키 ─────────  참: 했다, 거짓: 문이 먼저, null: 할 일 없음
  const loose = () => L.filter((w) => !w.u && !w.fly && w.m.visible && near(w.c, p.x, p.z) < REACH && G.los(p.x, p.z, w.c.x, w.c.z)).sort((a, b) => near(a.c, p.x, p.z) - near(b.c, p.x, p.z))[0];
  C.what = (than = 1e9) => { // use 가 할 일(같은 순서)
    if (p.down || p.act || p.heal) return null; const cv = C.cv.what(than); if (cv) return cv; if (p.cg) { const D = sinkOf(p.cg, p), n = KIND[p.cg.c.k].n; if (D && !D.full) return D.x == null ? { k: 'chip', n: `${n} 상자 넘기기` } : { k: 'cargo', x: D.x, z: D.z, n: `${n} 상자 넘기기`, y: 1.5 }; const d = S.ctxDoor; if (d && !d.open && !d.gone && hyp(d.x + 0.5 - p.x, d.z + 0.5 - p.z) < 1.9) return false; return { k: 'chip', n: `${n} 상자 내려놓기` }; }
    if (airNear() && near(p, air.x, air.z) < than) return { k: 'cargo', x: air.x, z: air.z, n: '보급 상자 열기', y: 0.9 }; const w = loose(); if (!w) return null; const d = near(w.c, p.x, p.z); if (d > than) return null; const s = F.station(); return s && s.d < d ? null : { k: 'cargo', x: w.c.x, z: w.c.z, n: `${KIND[w.c.k].n} 상자 들기`, y: 0.9 };
  };
  C.use = (than = 1e9) => {
    if (p.down || p.act || p.heal) return null; const cv = C.cv.use(than); if (cv != null) return cv; if (p.cg) { const D = sinkOf(p.cg, p); if (D && !D.full) { deliver(p.cg, D, p); return true; } const d = S.ctxDoor; if (d && !d.open && !d.gone && hyp(d.x + 0.5 - p.x, d.z + 0.5 - p.z) < 1.9) return false; if (D) hud.banner('', `${KIND[p.cg.c.k].n} 줄이 가득 찼다`); C.drop(p); return true; }
    if (airNear() && near(p, air.x, air.z) < than) { openAir(); return true; } const w = loose(); if (!w) return null; const d = near(w.c, p.x, p.z); if (d > than) return null; const s = F.station(); if (s && s.d < d) return null; X.gest(p, 'grab'); C.grab(w, p); return true;
  };
  // ───────── 대원에게 맡기기 ─────────
  const free = () => S.mates.filter((m) => !m.down && !m.fly && !m.gdk && !m.cg && !m.cgo && !m.act), bearer = () => S.mates.find((m) => m.cg || m.cgo), aimed = (k) => { const O = L.filter((w) => !w.u && w.m.visible && near(w.c, p.x, p.z) < 11); return O.sort((a, b) => hyp(a.c.x - k.x, a.c.z - k.z) - hyp(b.c.x - k.x, b.c.z - k.z))[0]; };
  C.orderInfo = (k) => { const b = bearer(), w = p.cg || aimed(k), n = free().length; return b && !w ? { n: '상자 내리기', s: `${b.call}가 내려놓는다`, on: true } : { n: '상자 맡기기', s: w ? `${KIND[w.c.k].n} · 대원이 들고 따라온다` : '', no: !w ? '가까이에 상자가 없다' : !n ? '맡길 대원이 없다' : '', on: !!b }; };
  C.order = (k) => { const w = p.cg ? C.drop(p) : aimed(k), b = bearer(); if (!w) { if (b) { b.cgo = null; b.cg && C.drop(b); X.radio(b.call, '내려놨다.'); } return; } const m = free().sort((a, c) => near(a, w.c.x, w.c.z) - near(c, w.c.x, w.c.z))[0]; if (!m) return; m.cgo = w; m.cgT = 0; m.path = null; X.gest(p, 'point'); X.radio(m.call, `${KIND[w.c.k].n} 상자, 내가 든다.`); };
  C.busy = (m) => !!(m.cg || m.cgo); // liveMates 에서 빠진다: 돌입과 엄호는 두 손이 빈 대원이 한다
  function carrier(m, dt) {
    m.sec = null; m.fast = false; m.tst = '상자 운반'; const w = m.cg || m.cgo; m.way = null; m.pod = null; m.job = null;
    if (!m.cg) { // 상자 앞으로 가서 든다
      m.cgT += dt; if (w.u || !L.includes(w) || m.down) { m.cgo = null; m.tst = null; return; } const d = near(m, w.c.x, w.c.z); if (d > 0.98) { m.cgA = 0; if (!m.goal || m.cgG !== w || m.cgT % 3 < dt) { m.cgG = w; let b = null, bd = 99; for (let i = 0; i < 12; i++) { const a = i * PI / 6, x = w.c.x + Math.sin(a) * 0.72, z = w.c.z + Math.cos(a) * 0.72; if (G.circleBlocked(x, z, 0.3) || !G.walkLine(x, z, w.c.x, w.c.z, 0.08)) continue; const P = near(m, x, z) < 0.6 ? [] : G.path(m.x, m.z, x, z, true), q = P ? near(m, x, z) + P.length * 0.6 : 99; if (q < bd) { bd = q; b = { x, z }; } } m.goal = b || { x: w.c.x, z: w.c.z }; } if (m.cgT > 18) { m.cgo = null; m.tst = null; X.radio(m.call, '상자까지 갈 수 없다.'); } else stuck(m, dt); return; }
      m.goal = { x: m.x, z: m.z }; m.faceAng = Math.atan2(w.c.x - m.x, w.c.z - m.z); if (!m.cgA) X.gest(m, 'grab'); if ((m.cgA = (m.cgA || 0) + dt) > 0.45) { m.cgA = 0; C.grab(w, m); X.radio(m.call, '들었다. 앞장서.'); } return; }
    if (m.w !== p.slots[1].w) hold(m); const D = near(m, p.x, p.z) < 12 && [...R.ask.on.map((o) => ({ q: askOf(o.id), ...toOf(askOf(o.id)) })).filter((t) => t.q.k === w.c.k), ...C.sinks.filter((s) => s.ok(w, m)), ...(R.sup[w.c.k] < CAP ? SHELF.map((s) => ({ ...s, lo: 1 })) : [])].filter((t) => near(p, t.x, t.z) < 7 && near(m, t.x, t.z) < 12).sort((a, b) => (a.lo || 0) - (b.lo || 0) || near(m, a.x, a.z) - near(m, b.x, b.z))[0]; // 받는 곳 가까이에 오면 알아서 가져다 놓는다
    if (D && !m.target) { const k = sinkOf(w, m, 1.7); if (k && !k.full) { deliver(w, k, m); m.tst = null; m.goal = { x: m.x, z: m.z }; return; } m.goal = D; m.faceAng = Math.atan2(D.x - m.x, D.z - m.z); stuck(m, dt); return; }
    const sq = S.squad.mode, d = near(m, p.x, p.z); if (sq === 'hold') { if (m.cgm !== 'hold') m.goal = { x: m.x, z: m.z }; m.cgm = 'hold'; stuck(m, dt); return; } m.cgm = sq; const fight = sq === 'stack' || sq === 'entry' || (S.ct && S.time - S.ct.t < 3), still = p.still > 0.45;
    if (still && d < 2.9 && d > 1.1 && !(m.goal && G.doorAt(m.goal.x, m.goal.z))) { if (!m.cgs) { m.cgs = 1; m.goal = { x: m.x, z: m.z }; } m.faceAng = p.ang; return; } m.cgs = 0; if ((m.cgN = (m.cgN || 0) - dt) > 0 && m.goal) { stuck(m, dt); return; } m.cgN = 0.16;
    const want = fight ? 3.4 : 1.9; let t = X.trail(want); if (t && (G.doorAt(t.x, t.z) || G.circleBlocked(t.x, t.z, 0.3))) t = X.trail(want + 1) || t; if (sq === 'entry' && !(G.roomAt(p.x, p.z) || { cleared: 1 }).cleared && d < 9) { if (!m.goal) m.goal = { x: m.x, z: m.z }; return; } m.goal = t ? { x: t.x, z: t.z } : { x: p.x - Math.sin(p.ang) * 1.6, z: p.z - Math.cos(p.ang) * 1.6 }; m.faceAng = t ? Math.atan2(t.dx, t.dz) : p.ang; stuck(m, dt);
  }
  // 막힘 살피기: 갈 곳이 남았는데 두 걸음도 못 가면 길을 다시 찾고, 그래도 안 되면 조금 앞의 발자국을 밟는다
  function stuck(m, dt) { const q = m.cgq || (m.cgq = { x: m.x, z: m.z, t: 0, n: 0 }); if (!m.goal || near(m, m.goal.x, m.goal.z) < 0.7 || near(m, q.x, q.z) > 0.4) { q.x = m.x; q.z = m.z; q.t = 0; q.n = 0; return; } q.t += dt; if (q.t > 0.5) m.slT = m.cgp = S.time + 0.8; if (q.t < 1.6) return; q.t = 0; q.n++; C.stuckN = Math.max(C.stuckN || 0, q.n); m.path = null; m.goal = null; m.cgN = 0; if (q.n > 1) { const t = X.trail(0.9) || p, a = around(t.x, t.z, 1, 0.1)[0]; if (a) m.goal = { x: a[0], z: a[1] }; m.cgN = 1.2; } }
  // 둘러싸 지키기: 걷는 동안 맨 뒤 대원은 상자 든 대원의 뒤를 본다
  C.guard = () => { if (C.cv.guard()) return; const b = bearer(); if (!b || !b.cg || !S.tk || S.tk.mode !== 'travel') { guardM = null; return; } const ms = S.mates.filter((m) => !m.down && !m.fly && !m.gdk && !C.busy(m)); if (ms.length < 2) return; const m = guardM && ms.includes(guardM) ? guardM : (guardM = ms[ms.length - 1]), a = b.mvA ?? b.ang; for (const [s, r] of [[0.35, 1.5], [-0.6, 1.3], [0, 1.1]]) { const x = b.x - Math.sin(a) * r + Math.cos(a) * s, z = b.z - Math.cos(a) * r - Math.sin(a) * s; if (!G.circleBlocked(x, z, 0.32) && G.walkLine(b.x, b.z, x, z)) { if (!m.goal || near(m.goal, x, z) > 0.25) m.goal = { x, z }; break; } } m.tst = '상자 엄호'; if (!m.moving) m.faceAng = a + PI; };
  // ───────── 자세 ─────────  걸을 때는 두 손으로 앞에 안고, 쏠 때는 왼 어깨에 올리고 오른손으로 권총을 든다
  const _c = new THREE.Vector3(), _f = new THREE.Vector3(), _s = new THREE.Vector3(), _q = new THREE.Quaternion(), Q0 = new THREE.Quaternion(), Q1 = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.12, PI / 2, 0, 'YXZ')), _m = new THREE.Matrix4(), _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3();
  C.pose = (u, dt, o) => {
    const w = u.cg, ud = u.mesh.userData, rig = ud.rig; if (!w || !rig || !w.m.parent) return; const fire = u.isPlayer ? X.mouse.down || X.mouse.look || S.time - (u.fireT ?? -99) < 1.3 || u.reload > 0 : (u.target && u.target.alive) || S.time - (u.fireT ?? -99) < 1.3 || u.reload > 0, up = fire || w.tight > 0;
    w.k = cl(w.k + (up ? dt : -dt) / 0.28); if (w.k < 0.8 && fire) u.fireCd = Math.max(u.fireCd || 0, 0.07); w.in = Math.min(1, (w.in || 0) + dt / 0.34); const e = sm(w.k), it = sm(w.in), rc = sm((w.in + 0.7) / 0.6), dn = rc * (1 - sm((w.in - 0.1) / 0.9)); bonePos(rig, 'chest', _c); _f.set(_c.x * 0.6, _c.y - 0.35, _c.z + 0.37); _s.set(_c.x + 0.33, _c.y + 0.16, _c.z + 0.0); // 이음 자리: 가슴 뼈 기준
    const P = w.m.position; P.lerpVectors(_f, _s, e); P.z += Math.sin(e * PI) * 0.12; P.x += Math.sin(e * PI) * 0.06; w.m.quaternion.slerpQuaternions(Q0, Q1, e); if (it < 1) { P.lerp(w.p0, 1 - it); w.m.quaternion.slerp(w.q0, 1 - it); }
    // 모서리가 벽 칸에 들어가면 들어간 만큼 되민다(손은 상자를 따라간다)
    { const M = w.m.parent.matrixWorld.elements; let gx = 0, gz = 0; if (it === 1) for (const a of [-0.43, 0.43]) for (const b of [-0.4, 0.42]) { _x.set(a, 0.15, b).applyQuaternion(w.m.quaternion).add(P).applyMatrix4(w.m.parent.matrixWorld); const i = Math.floor(_x.x), j = Math.floor(_x.z); if (G.t[i + j * G.W] !== 1) continue; const dx = u.x < i ? i - _x.x : u.x > i + 1 ? i + 1 - _x.x : 9, dz = u.z < j ? j - _x.z : u.z > j + 1 ? j + 1 - _x.z : 9; if (Math.abs(dx) < Math.abs(dz)) { if (Math.abs(dx) > Math.abs(gx)) gx = dx; } else if (dz !== 9 && Math.abs(dz) > Math.abs(gz)) gz = dz; }
      const s2 = M[0] * M[0] + M[1] * M[1] + M[2] * M[2] || 1, lx = (M[0] * gx + M[2] * gz) / s2, lz = (M[8] * gx + M[10] * gz) / s2, N = w.nb || (w.nb = [0, 0]), f = (v, t) => v + (t - v) * Math.min(1, dt * (Math.abs(t) > Math.abs(v) ? 60 : 5)); N[0] = f(N[0], cl(lx, -0.18, 0.18)); N[1] = f(N[1], cl(lz, -0.16, 0.05)); P.x += N[0]; P.z += N[1]; }
    const A = w.act || (w.act = { L: new THREE.Vector3(), R: new THREE.Vector3(), kn: 0, bend: 0, k: 0, kind: 'crate' }); A.w = Math.max(0.001, (1 - sm(w.k / 0.62)) * rc); A.bend = -0.35 + 1.45 * dn; A.kn = dn; A.L.set(CW / 2 + 0.015, CH * 0.42, 0.02).applyQuaternion(w.m.quaternion).add(P); A.R.set(-CW / 2 - 0.015, CH * 0.42, 0.02).applyQuaternion(w.m.quaternion).add(P);
    if (w.k < 0.62) o.act = A; else o.act = null; if (w.k > 0.02) { const H = w.shd || (w.shd = { L: new THREE.Vector3() }); H.L.set(P.x + 0.03, P.y + 0.05, P.z + CW / 2 + 0.01); o.shd = H; }
    o.aim = w.k > 0.3 ? 1 : 0; o.kn1 = 0; o.hi = 0; o.hv = 0; o.prone = 0; o.brace = 0; if (o.act) o.look = 0; o.crouch = u.cr ? Math.max(0.75, Math.min(1.1, o.crouch)) : o.act ? 0.12 + 0.98 * dn : Math.min(o.crouch, 0.3); o.sling = null;
    if (ud.sling) { const g = ud.sling; _x.set(-0.46, -0.88, 0).normalize(); _y.set(0.88, -0.46, 0).normalize(); _z.crossVectors(_y, _x); g.quaternion.setFromRotationMatrix(_m.makeBasis(_z, _y, _x)); g.position.set(_c.x + 0.05, _c.y + 0.02, _c.z - 0.24); } // 소총은 등에 멘다
  };
  // 상자 모서리가 벽에 닿으면 몸이 물러난다. 물러날 자리가 없으면 어깨로 올린다
  function press(u, dt) {
    const w = u.cg, a = u.va ?? u.ang, s = Math.sin(a), c = Math.cos(a), k = w.k; if (w.tight > 0) w.tight -= dt; if (G.doorAt(u.x, u.z)) return; let mx = 0, mz = 0; const P = k < 0.5 ? [[0.25, 0.56], [-0.25, 0.56], [0, 0.56]] : [[0.5, 0.2], [0.5, -0.2]];
    for (const [l, f] of P) { const x = u.x + c * l + s * f, z = u.z - s * l + c * f, i = Math.floor(x), j = Math.floor(z), t = G.t[i + j * G.W], d = G.doorAt(x, z); if (!(t === 1 || t === 2 || (d && !d.open && !d.gone))) continue; const fx = x - i, fz = z - j, ex = u.x < i ? fx : u.x > i + 1 ? 1 - fx : 9, ez = u.z < j ? fz : u.z > j + 1 ? 1 - fz : 9; if (ex < ez) mx = Math.abs(ex) > Math.abs(mx) ? (u.x < i ? -ex : ex) : mx; else if (ez < 9) mz = Math.abs(ez) > Math.abs(mz) ? (u.z < j ? -ez : ez) : mz; }
    if (!mx && !mz) return; const m = u.isPlayer ? 0.05 : 0.022, l = hyp(mx, mz), q = Math.min(m, l) / l, x = u.x + mx * q, z = u.z + mz * q; if (!G.circleBlocked(x, z, u.r || 0.3)) { u.x = x; u.z = z; } else if (l > 0.1 && k < 0.5) w.tight = 0.35;
  }
  // ───────── 매 순간 ─────────
  C.step = (dt) => {
    C.cv.step(dt);
    if (C.back && !p.down && !p.cg) { C.back = 0; if (p.slot === 1 && !(p.swT > 0)) flip(); }
    if (p.cg) { const w = p.cg; if (p.slot === 0) { if (p.swT > 0) { w.sl = 1; C.drop(p); } else { flip(); w.sl = 0; } } if (p.cg && (p.down || p.heal || p.th != null || p.gCh != null || p.act || p.hg || p.pad > 0.05 || (S.tech && S.tech.ctl) || S.bleed)) C.drop(p); if (p.cg) { p.speedMul *= p.cg.in < 0.1 ? 0.3 : SLOW; p.pr = false; } }
    for (const w of L.slice()) { const u = w.u; if (!u) continue; if (!S.blues.includes(u)) { u.cg = null; w.u = null; X.scene.add(w.m); w.fly = null; w.m.position.set(w.c.x, 0, w.c.z); w.m.quaternion.identity(); continue; } if (u.down || !u.alive || (u !== p && S.bleed)) { C.drop(u); continue; } const b = u.mesh.userData.body || u.mesh; if (w.m.parent !== b) b.add(w.m); w.c.x = +u.x.toFixed(2); w.c.z = +u.z.toFixed(2); press(u, dt); }
    for (const m of S.mates) if (m.cg || m.cgo) { if (m.down) m.cgo = null; else carrier(m, dt); }
    for (const w of L) if (w.fly) { const f = w.fly; f.t += dt; const k = cl(f.t / f.T), y = f.p.y * (1 - k * k); w.m.position.set(f.p.x + (w.c.x - f.p.x) * sm(k), Math.max(0, y), f.p.z + (w.c.z - f.p.z) * sm(k)); w.m.quaternion.copy(f.q).slerp(_q.setFromAxisAngle(_y.set(0, 1, 0), w.c.a), sm(k)); if (k >= 1) { w.m.position.set(w.c.x, 0, w.c.z); w.fly = null; sfx.hand({ k: 'crate' }, 'drop', 0); } } else if (!w.u && near(w.c, p.x, p.z) < 13) for (const u of S.units) { if (!u.alive || u.down || u.team === 'npc' || u.team === 'civ' || u.act) continue; const dx = u.x - w.c.x, dz = u.z - w.c.z, d = hyp(dx, dz); if (d > 0.52 || d < 0.01) continue; const q = Math.min(0.045, 0.52 - d), s = (u.idx || 0) % 2 ? 1 : -1, x = u.x + (dx / d) * q + (dz / d) * q * s * 0.7, z = u.z + (dz / d) * q - (dx / d) * q * s * 0.7; if (!G.circleBlocked(x, z, u.r || 0.3)) { u.x = x; u.z = z; } }
    stepAir(dt); if ((T1 -= dt) > 0) return; T1 = 0.5; for (const w of L) if (!w.u) { const r = G.roomAt(w.c.x, w.c.z); w.m.visible = !r || r.revealed !== false; }
    for (const o of own) o.u.spot = near(o.u, p.x, p.z) < 26 ? 1e9 : -1; for (const r of racks) r.g.visible = near(p, r.x, r.z) < 26; people(); if (!F.inBase && !F.hq) { salvage(); lurk(); chat(); } tidyRv();
  };
  // 물건이 있는 자리에는 서성이는 감염자가 몇 있다(자리마다 한 번)
  function lurk() { for (const o of R.ask.on) { const q = askOf(o.id); if (q.s == null || zdone[q.id]) continue; const s = SPOT[q.s], d = near(p, s.x, s.z); if (d > 34 || !srcOf(q)) continue; zdone[q.id] = 1; if (d < 18) continue; for (let i = 0, n = 0; i < 60 && n < 2 + q.th; i++) { const a = rnd(0, 6.28), r = rnd(1.5, 6), x = s.x + Math.sin(a) * r, z = s.z + Math.cos(a) * r; if (G.circleBlocked(x, z, 0.35) || !isOut(x, z)) continue; S.z.spawn(x, z, n > 2 ? 'run' : 'walk', true); n++; } } }
  const calm = () => !S.reds.some((e) => e.alive && (e.zed || e.state === 'engage') && near(e, p.x, p.z) < 10);
  function chat() { if (F.tq.length || !calm()) return; for (const { q, u } of own) if (q && R.ask.done[q.id] && !(S.time < (told[q.id] || 0)) && near(u, p.x, p.z) < 2.6) { told[q.id] = S.time + 160; F.tq.push([q.who, q.say]); F.tk = 0.1; return; } for (const { u, t } of own) if (t && !(S.time < (told[t] || 0)) && near(u, p.x, p.z) < 2.2) { told[t] = S.time + 200; F.tq.push(['의무대', t]); F.tk = 0.1; return; } }
  // ───────── 쌓인 물자의 모습 ─────────
  function sync() { for (const r of racks) r.set(R.sup); T2 = 1; }
  const clr = (c) => !S.units.some((u) => u.alive && u.team !== 'npc' && c.some(([x, z]) => hyp(u.x - x - 0.5, u.z - z - 0.5) < 1.2));
  function people(now) { // 부탁하는 사람과 진료소에 새로 온 사람은 멀리 있을 때 한 명씩
    for (const s of look) if (!s.on && lvOf(R, s.pl) >= s.min && clr(s.cells)) { s.on = s.g.visible = true; for (const [x, z] of s.cells) if (G.t[x + z * G.W] === 0) G.t[x + z * G.W] = 2; }
    const far = (a) => now || near(p, a[0], a[1]) > 4; for (const q of ASKS) if (q.at && q.lv <= Math.max(1, lv()) && !own.some((o) => o.q === q) && far(q.at)) { const u = X.npc(...q.at, q.look); u.spot = -1; own.push({ q, u }); if (!now) return; }
    const SAY = { clerk: '침대가 하나 늘었어요. 이제 바닥에 눕히지 않아도 돼요.', student: '줄이 짧아졌어요. 어제는 해 질 때까지 섰거든요.', lady: '불이 켜져 있어서 찾아왔어요.' }; for (const s of look) if (s.on && s.npc) for (const a of s.npc) if (!own.some((o) => o.a === a) && far(a)) { const u = X.npc(...a); u.spot = -1; own.push({ a, u, t: SAY[a[3]] }); if (!now) return; }
  }
  C.lights = (D) => { C.cv.lights(D); if (!look) return; for (const s of look) if (s.on && s.lamps) for (const [x, z] of s.lamps) if (near(p, x, z) < 24 && D.length < 15) D.push({ x, z, h: 2.1, r: 6.5, c: [1.5, 1.08, 0.62] }); };
  // ───────── 화면 ─────────
  C.rows = () => C.cv.rows().concat(R.ask.on.map((o) => { const q = askOf(o.id), h = held(q.k); return `<span class="sub rq">${q.n} · ${h ? toOf(q).n : KIND[q.k].n + ' 상자'}</span><em>${o.n || 0}/${q.c}</em>`; }), R.sv && !R.sv.d && !F.inBase ? [`<span class="sub">버려진 물자 · ${siteOf().n}</span><em>${left().length}상자</em>`] : []);
  C.marks = (goal, O) => {
    C.cv.marks(goal, O);
    const hold = p.cg && p.cg.c.k; for (const w of L) if (!w.u && w.m.visible) { const d = near(w.c, p.x, p.z), n = KIND[w.c.k].n + ' 상자', act = R.ask.on.some((o) => 'a:' + o.id === w.c.t); if (hold && !act) continue; if (act && !hold) goal(w.c.x, w.c.z, n, KINDS.quest.c, REACH, 0.55, 'quest'); else if (d < 12) O.push({ x: w.c.x, z: w.c.z, n, c: KIND[w.c.k].c, r: hold ? 0 : REACH, y: 0.55, q: 5 }); }
    for (const o of R.ask.on) { const q = askOf(o.id), t = toOf(q); if (held(q.k)) goal(t.x, t.z, t.n + (near(p, t.x, t.z) < 2 && hold === q.k ? ' · 전하기' : ''), F.pin && F.pin.key === 'sup:' + q.id ? '#9fd0ff' : KINDS.quest.c, hold === q.k ? 2 : 0, 1.7); }
    if (hold && F.inBase) for (const s of SHELF) if (near(p, s.x, s.z) < 14) goal(s.rack[0], s.z - 0.9, R.sup[hold] >= CAP ? `${KIND[hold].n} 줄이 가득 참` : '선반에 넣기', '#8cc09d', 2.6, 1.4);
    if (R.sv && !R.sv.d && !F.inBase && !hold) { const s = siteOf(); if (near(p, s.x, s.z) > 12) goal(s.x, s.z, '버려진 물자', '#cfcbbd', 0, 1.5); } if (air && air.land && !air.open) goal(air.x, air.z, '보급 상자', '#e4e2d8', 1.7, 0.7); if (C.extra) C.extra(goal, O);
  };
  C.places = () => { const O = C.cv.places().concat(R.ask.on.map((o) => { const q = askOf(o.id), s = held(q.k) ? null : srcOf(q), t = s || toOf(q); return { t: { k: 'pt', x: t.x, z: t.z, n: q.n, at: s ? `${KIND[q.k].n} 상자` : toOf(q).n, key: 'sup:' + q.id }, l: '부탁' }; })); if (R.sv && !R.sv.d) { const s = siteOf(); O.push({ t: { k: 'pt', x: s.x, z: s.z, n: '버려진 물자', at: s.n }, l: '회수' }); } return O; };
  // ───────── 선반 창 ─────────
  C.openShelf = () => { if (F.open) F.toggle(false); F.hq = 'sup'; S.hold = true; X.freeze(); sfx.click(); shelfUI.show({ R, close: C.closeShelf, take: (k) => { if (R.sup[k] < 1 || p.cg) { sfx.fx('err'); return; } R.sup[k]--; sync(); C.closeShelf(); const w = C.spawn(k, p.x, p.z); w.m.position.set(p.x + Math.sin(p.ang) * 0.6, 0.6, p.z + Math.cos(p.ang) * 0.6); C.grab(w, p); saveGame(save); } }); };
  C.closeShelf = () => { if (F.hq !== 'sup') return; F.hq = null; S.hold = false; shelfUI.hide(); X.freeze(); };
  C.fromBox = (s) => { if (!s.bx || L.length >= MAXC) return; const k = KS.slice().sort((a, b) => R.sup[a] - R.sup[b] || Math.random() - 0.5)[Math.random() < 0.6 ? 0 : 1], q = around(s.bx.x, s.bx.z, 1, 1.5, 1)[0]; if (!q) return; C.spawn(k, q[0], q[1], 'box'); hud.hint(`${KIND[k].n} 상자가 하나 남아 있다 — 들고 가면 창고에 쌓인다`); };
  C.fall = () => { C.cv.fall(); for (const u of S.blues) if (u.cg) { const w = C.drop(u, 1); w.fly = null; w.m.position.set(w.c.x, 0, w.c.z); w.m.rotation.set(0, w.c.a, 0); } refund(); tidyRv(1); for (const m of S.mates) m.cgo = null; C.sv = 0; }; C.quit = () => { C.cv.leave(); for (const u of S.blues) if (u.cg) C.drop(u, 1); if (F.hq === 'sup') C.closeShelf(); refund(); };
  C.setup = function* () {
    refund(); for (const s of SHELF) { const r = makeRack(X.scene, s.rack); r.x = s.x; r.z = s.z; racks.push(r); for (const dx of [-0.5, 0.5]) { const i = Math.floor(s.rack[0] + dx) + Math.floor(s.rack[1]) * G.W; if (G.t[i] === 0) G.t[i] = 2; } yield; } look = makePlaces(X.scene); yield; sync(); for (const c of R.cg) wrap(c); yield;
    { const g = new THREE.Group(); for (const k of KS) { const m = crateMesh(k); m.scale.setScalar(0.04); m.traverse((o) => { o.frustumCulled = false; }); g.add(m); } g.position.set(p.x, 0.02, p.z); X.scene.add(g); C.wm = g; } yield; yield* C.cv.setup(); people(1); yield; svT = S.time + 30;
  };
  C.warmed = () => { C.cv.warmed(); if (C.wm) { X.scene.remove(C.wm); C.wm = null; } };
  C.cv = makeConvoy({ S, G, F, X, R, save, C, lv, lvUp, lvLine, opened, rewards, saveGame, sync, maxc: MAXC }); Object.defineProperty(C, 'air', { get: () => air }); Object.defineProperty(C, 'rivals', { get: () => rv }); return C;
}
