// 도시 임무 진행: 사건 배치·판정, 떨어진 물건, 가방과 장착, 복귀 지점, 정산 자료
import * as THREE from 'three';
import { TOWN } from './town.js';
import { sfx } from './audio.js';
import { hud } from './ui.js';
import { invUI } from './base.js';
import { rpg, issue, plan, info, add, take, cnt, weight, cap, ammoKey, AMMO, CLS, AR, PACK, TIERS, tierOf, BLD, weaponOf, fits, rollKill, rollRoom, rollRich, avgLv, newGun, GUNS } from './rpg.js';
const rnd = (a, b) => a + Math.random() * (b - a), hyp = Math.hypot, W = TOWN.W;
export const EXIT = { x: 7.5, z: 32.5 };
const inR = (r, x, z, p = 0) => x >= r[0] - p && x < r[2] + 1 + p && z >= r[1] - p && z < r[3] + 1 + p;
// 의뢰 → 작전 하나. 무장 인원·인질은 지도 문자로 심는다
export function fieldMission(save, q) {
  const R = rpg(save); R.issued = issue(R); const ev = plan(R, q), rows = TOWN.rows.map((r) => r.split('')), put = {};
  if (!q.z) for (const s of ev) {
    const r = BLD[s.b].r, cells = []; for (let z = r[1]; z <= r[3]; z++) for (let x = r[0]; x <= r[2]; x++) if (rows[z][x] === '.' && ![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => /[DLO]/.test(rows[z + b][x + a]))) cells.push([x, z]);
    const far = (c) => !Object.keys(put).some((k) => { const [x, z] = k.split(',').map(Number); return hyp(x - c[0], z - c[1]) < 2.4; }), spot = () => { for (let i = 0; i < 60; i++) { const c = cells[(Math.random() * cells.length) | 0]; if (c && far(c)) return c; } return cells[0]; };
    for (const [ch, n] of [['H', s.h], ['A', s.heavy], ['E', s.e - s.heavy]]) for (let i = 0; i < n; i++) { const c = spot(); rows[c[1]][c[0]] = ch; put[c] = s.id; }
  }
  return { id: 'field', field: q, ev, put, town: true, zombie: !!q.z, open: true, rows: rows.map((r) => r.join('')), name: q.n, brief: q.d, diff: 0.62 + q.th * 0.07 + Math.min(0.3, (R.done[q.id] || 0) * 0.06) };
}
export function fieldOp(save, i) { const R = rpg(save), e = R.eq[i], o = save.ops[i]; return { ...o, weapon: e.gun.w, armor: AR[e.ar].look, eq: e, tier: TIERS[tierOf(o)] }; }

export function makeField(X) { // X: { S, G, scene, save, mission, label, gun, sup, radio, gest, end, setGun, useKit, usePill, live }
  const { S, G, save, mission } = X, q = mission.field, R = rpg(save), p = S.player, z = !!q.z, lk = Math.min(2, avgLv(save, S.blues.map((b) => b.idx)) / 6 + (q.th - 1) * 0.15), F = { op: save.ops[p.idx], ev: mission.ev, bag: R.bag.map((e) => ({ ...e, f: 0 })), eq: { ...R.eq[0], gun: { ...R.eq[0].gun, m: { ...R.eq[0].gun.m }, f: 0 }, arF: 0 }, pack: R.pack || 0, items: [], back: [], xp: 0, money: 0, done: false, open: false, lk, warn: -9 };
  const count = (k) => cnt(F.bag, k), setN = (k, v) => { const d = Math.round(v) - count(k); if (d > 0) add(F.bag, { k, n: d, f: d }); else if (d < 0) take(F.bag, { k }, -d); F.dirty = 1; };
  const link = (o, name, key) => Object.defineProperty(o, name, { configurable: true, enumerable: true, get: () => count(key()), set: (v) => setN(key(), v) });
  const ak = () => ammoKey(F.eq.gun.w, F.eq.am);
  // ── 가방과 게임 수치를 하나로 잇는다: 쓰면 가방에서 빠진다 ──
  function bind() { const have = (t) => count(ammoKey(F.eq.gun.w, t)) > 0; if (!have(F.eq.am)) F.eq.am = Object.keys(AMMO).find(have) || 'std'; link(S, 'medkits', () => 'med'); link(S, 'pills', () => 'pill'); link(S, 'bangCount', () => (z ? 'fr' : 'fl')); link(S, 'charges', () => 'ch'); link(p.slots[0], 'mags', ak); p.slots[1].mags = 4; p.sp0 = p.speedMul; rearm(p.w.mag); }
  function rearm(ammo) { const w = weaponOf(F.eq.gun, F.eq.am); w.id = F.eq.gun.w; const tr = TIERS[tierOf(save.ops[p.idx])]; p.slots[0].w = w; p.slots[0].ammo = Math.min(ammo, w.mag); if (p.slot === 0) { p.w = w; p.ammo = p.slots[0].ammo; } p.sp0 = AR[F.eq.ar].speed * w.mob * tr.mv; F.dirty = 1; }
  const loaded = () => (p.slot === 0 ? p.ammo : p.slots[0].ammo);
  function unload() { if (p.reload > 0) { p.reload = 0; p.slots[p.slot].mags++; } }
  // ── 바닥 물건 ──
  function drop(e, x, z2, fresh) {
    let px = x, pz = z2; for (let i = 0; i < 14; i++) { const a = rnd(0, 6.28), d = i ? rnd(0.25, 0.9) : fresh ? 0.35 : 0.1, nx = x + Math.cos(a) * d, nz = z2 + Math.sin(a) * d; if (!G.circleBlocked(nx, nz, 0.15) && !F.items.some((o) => !o.got && hyp(o.x - nx, o.z - nz) < 0.42)) { px = nx; pz = nz; break; } }
    const m = new THREE.Group(), body = X.mesh(e), tag = X.label('F', '#d9d6cc'), r = G.roomAt(px, pz); body.rotation.y = rnd(0, 6.28); tag.position.y = 0.6; tag.scale.set(0.2, 0.2, 1); tag.visible = false; m.add(body, X.ring(e), tag); m.position.set(px, 0, pz); m.visible = !r || r.revealed; X.scene.add(m); if (r && !r.outdoor) (r.props = r.props || []).push(m); const it = { e, x: px, z: pz, m, tag, got: false, born: S.time }; F.items.push(it); return it;
  }
  const near = (R2 = 2.3) => F.items.filter((i) => !i.got && i.m.visible && hyp(i.x - p.x, i.z - p.z) < R2 && G.los(p.x, p.z, i.x, i.z)).sort((a, b) => hyp(a.x - p.x, a.z - p.z) - hyp(b.x - p.x, b.z - p.z));
  const load = () => weight(F.bag), maxW = () => PACK[F.pack].cap;
  const nm = (e) => info(e).n + (e.n > 1 ? ` ×${e.n}` : '');
  function pick(it, wear) {
    if (it.got) return false; const e = it.e, w = info(e).w * e.n; if (e.k.startsWith('pk:') && +e.k[3] > F.pack) { const old = F.pack; F.pack = +e.k[3]; gone(it); if (old) add(F.bag, { k: 'pk:' + old, n: 1, f: 1 }); hud.banner('', `${info(e).n} 착용 · 가방 ${maxW()}kg`); return true; }
    if (!wear && load() + w > maxW() * 1.25) { hud.banner('', '가방이 무겁다 — Tab으로 정리'); sfx.fx('err'); return false; }
    if (e.k === 'crate') { F.crates = (F.crates || 0) + 1; X.radio(p.call, '의약품 상자 확보.'); if (F.crates === 2) S.z && S.z.horde(16, 0.35, '소리를 듣고 무리가 몰려온다'); }
    add(F.bag, { ...e, f: e.f0 ? e.f || 0 : e.n }); gone(it); hud.banner('', nm(e)); F.dirty = 1; return true;
  }
  function gone(it) { it.got = true; it.m.visible = false; it.m.userData.gone = true; X.gest(p, 'grab'); sfx.kit('pouch', 0.35); sfx.foley('grab', null, 0.35); F.dirty = 1; }
  // ── 가방 화면에서 부르는 동작 ──
  const toBag = (e) => { const x = { ...e, n: 1 }; if (!x.f) { x.org = 1; F.bag.push(x); } else add(F.bag, x); }; // 처음부터 갖고 있던 것은 표시해 둔다 (쓰러져도 돌아온다)
  const brought = (e) => { if (!e.f && !e.org) F.back.push({ ...e, n: 1 }); };
  const act = {
    take(i, wear) { const it = F.items[i]; return !!it && near(2.6).includes(it) && pick(it, wear); }, off(s, out) { const g = F.eq.gun, c = g.m[s]; if (!c || p.down) return; const e = { k: `p:${s}:${c}`, n: 1, f: (g.pf || {})[s] || 0 }; g.m = { ...g.m }; delete g.m[s]; g.pf = { ...(g.pf || {}), [s]: 0 }; if (out) drop({ ...e, f0: 1, org: e.f ? 0 : 1 }, p.x, p.z, true); else toBag(e); rearm(loaded()); X.setGun(p, g); p.fireCd = Math.max(p.fireCd, 0.6); sfx.kit('pouch', 0.35); F.dirty = 1; }, all() { for (const it of near(2.6)) if (!pick(it)) break; },
    drop(i) { const e = F.bag[i]; if (!e || info(e).cat === 'quest') return; const n = e.n > 5 ? Math.ceil(e.n / 2) : e.n, o = take(F.bag, e, n); if (o) { drop({ ...o, f0: 1 }, p.x, p.z, true); sfx.kit('pouch', 0.3); F.dirty = 1; } },
    use(i) {
      const e = F.bag[i]; if (!e || p.down || p.act) return; const [t, a, b] = e.k.split(':');
      if (t === 'med') X.useKit(); else if (t === 'pill') X.usePill();
      else if (t === 'plate') { if (p.armor >= p.maxArmor - 5) return hud.banner('', '방탄판이 온전합니다'); take(F.bag, e); p.armor = Math.min(p.maxArmor, p.armor + 80); X.gest(p, 'grab'); sfx.kit('kneel', 0.4); }
      else if (t === 'am') { if (CLS[F.eq.gun.w] !== a) return hud.banner('', `지금 총에는 맞지 않는 탄창`); if (F.eq.am === b) return; unload(); if (loaded() > 0) add(F.bag, { k: ak(), n: 1, f: 0 }); F.eq.am = b; take(F.bag, { k: e.k }); rearm(999); p.fireCd = Math.max(p.fireCd, 0.9); sfx.foley('draw', F.eq.gun.w, 0.6); hud.banner('', `${AMMO[b].n} 장전`); }
      else if (t === 'gun') { unload(); const old = { ...F.eq.gun, a: loaded() }, g = F.bag.splice(F.bag.indexOf(e), 1)[0]; brought(g); F.eq.gun = { ...g, m: { ...g.m } }; toBag(old); F.eq.am = 'std'; const w = g.w; const best = Object.keys(AMMO).find((x) => count(ammoKey(w, x)) > 0); if (best) F.eq.am = best; p.slot = 0; rearm(g.a ?? 0); X.setGun(p, F.eq.gun); p.fireCd = 0.8; sfx.foley('draw', w, 0.8); hud.banner('', `${info(g).n} 장착`); }
      else if (t === 'ar') { const o = take(F.bag, e); brought(o); const k = p.maxArmor ? p.armor / p.maxArmor : 1; toBag({ k: 'ar:' + F.eq.ar, n: 1, f: F.eq.arF }); F.eq.ar = a; F.eq.arF = o.f; p.maxArmor = AR[a].armor; p.armor = Math.max(p.maxArmor * Math.max(k, 0.5), 20); p.bite = AR[a].zed || 1; rearm(loaded()); sfx.kit('kneel', 0.45); hud.banner('', `${AR[a].short} 착용`); }
      else if (t === 'pk') { const n = +a; if (n > F.pack) { take(F.bag, e); if (F.pack) add(F.bag, { k: 'pk:' + F.pack, n: 1, f: 0 }); F.pack = n; hud.banner('', `${PACK[n].n} 착용`); } }
      else if (t === 'p') { if (!fits(F.eq.gun.w, e.k)) return hud.banner('', '지금 총에는 달 수 없는 부품'); const o = take(F.bag, e), cur = F.eq.gun.m[a]; brought(o); F.eq.gun.pf = { ...(F.eq.gun.pf || {}) }; if (cur && cur !== 'std' && cur !== 'none' && cur !== 'iron') toBag({ k: `p:${a}:${cur}`, n: 1, f: F.eq.gun.pf[a] || 0 }); F.eq.gun.pf[a] = o.f; F.eq.gun.m = { ...F.eq.gun.m, [a]: b }; rearm(loaded()); X.setGun(p, F.eq.gun); if (p.slot) { p.slot = 0; p.w = p.slots[0].w; p.ammo = p.slots[0].ammo; } p.fireCd = 1; sfx.fx('perk'); hud.banner('', `${info(o).n} 장착`); }
      else hud.banner('', info(e).d); F.dirty = 1;
    },
  };
  // ── 사건 ──
  function setup() {
    warm(); bind(); p.bite = AR[F.eq.ar].zed || 1; for (const s of F.ev) { s.state = 'open'; s.u = []; s.c = []; s.r = BLD[s.b].r; s.x = (s.r[0] + s.r[2] + 1) / 2; s.z = (s.r[1] + s.r[3] + 1) / 2; s.know = s.main; }
    for (const u of S.units) if (u.team !== 'blue') { const id = mission.put[Math.floor(u.x) + ',' + Math.floor(u.z)]; if (id != null) (u.team === 'civ' ? F.ev[id].c : F.ev[id].u).push(u); }
    const free = (r) => r.cells.filter((c) => G.t[c.x + c.z * W] === 0 && !G.doors.some((d) => Math.abs(d.x - c.x) <= 1 && Math.abs(d.z - c.z) <= 1)), at = (r) => { const A = free(r), B = A.filter((c) => G.t[c.x + (c.z + 1) * W] !== 1), L = B.length ? B : A; return L[(Math.random() * L.length) | 0]; };
    for (const b in BLD) { const rs = G.rooms.filter((r) => !r.outdoor && inR(BLD[b].r, r.cx, r.cz)), ev = F.ev.find((s) => s.b === b); for (const r of rs) for (let i = 0, n = 1 + (r.cells.length > 34 ? 1 : 0) + (Math.random() < 0.35 ? 1 : 0); i < n; i++) { const c = at(r); if (c) drop(rollRoom(b, lk, z), c.x + 0.5, c.z + 0.5); }
      if (ev) { ev.rooms = rs; const big = rs.slice().sort((a, c) => c.cells.length - a.cells.length), sp = (i) => at(big[i % big.length]); for (let i = 0; i < (ev.rich || 0) + (ev.main ? 1 : 0); i++) { const c = sp(i + 1); if (c) drop(rollRich(lk, z), c.x + 0.5, c.z + 0.5); } for (let i = 0; i < (ev.crate || 0); i++) { const c = sp(i); if (c) { const it = drop({ k: 'crate', n: 1 }, c.x + 0.5, c.z + 0.5); it.quest = 1; } } } }
    if (S.z) for (const s of F.ev) for (let i = 0; i < s.e; i++) { const r = s.rooms[i % s.rooms.length], c = at(r); if (!c) continue; const e = S.z.spawn(c.x + 0.5, c.z + 0.5, i < s.big ? 'big' : Math.random() < 0.22 ? 'run' : 'walk', true); s.u.push(e); }
    const g = new THREE.Group(), gm = new THREE.MeshBasicMaterial({ color: 0x8cc09d, transparent: true, opacity: 0.5, depthWrite: false }), rg = new THREE.Mesh(new THREE.RingGeometry(2.3, 2.38, 72), gm); rg.rotation.x = -Math.PI / 2; g.add(rg); g.position.set(EXIT.x, 0.03, EXIT.z); X.scene.add(g); F.exit = rg; F.t1 = 22; F.t2 = 60;
  }
  // 물건이 처음 떨어지는 순간 멈칫하지 않도록, 가림막 뒤에서 모든 종류를 한 번씩 그려 둔다
  function warm() { const g = new THREE.Group(), K = ['med', 'pill', 'plate', 'fl', 'fr', 'ch', 'cash', 'watch', 'chip', 'tool', 'data', 'gold', 'samp', 'crate', 'p:optic:holo', 'ar:light', 'ar:bite', 'ar:heavy', 'ar:elite', 'pk:1', 'pk:2', 'am:rifle:std', 'am:shot:std', 'am:ak:std', 'am:smg:std'].map((k) => ({ k, n: 1 })).concat(['ak', 'uzi', ...GUNS].map((w) => newGun(w))); K.forEach((e, i) => { const m = X.mesh(e); m.scale.multiplyScalar(0.04); m.position.set((i % 8) * 0.05, 0.02, (i >> 3) * 0.05); m.traverse((o) => { o.frustumCulled = false; }); g.add(m); }); for (let q = 0; q < 4; q++) { const r = X.ring({ k: 'gun', w: 'ak', q }); r.scale.setScalar(0.02); g.add(r); } const t = X.label('F', '#d9d6cc'); t.scale.setScalar(0.01); g.add(t); g.position.set(p.x, 0, p.z); X.scene.add(g); F.wm = g; }
  const alive = (s) => s.u.filter((u) => u.alive && !u.cuffed && u.state !== 'surrender').length;
  function judge() { for (const s of F.ev) { if (s.state !== 'open') continue; if (s.c.some((c) => !c.alive)) { s.state = 'fail'; s.know = true; X.radio('본부', s.main ? '민간인 사망. 의뢰는 실패다. 복귀하라.' : '민간인 사망. 사건 종결.'); hud.banner(s.main ? '의뢰 실패' : '사건 실패', '복귀 지점으로 돌아가세요'); continue; }
      const seen = S.blues.some((b) => !b.down && inR(s.r, b.x, b.z)); if (seen) s.in = 1; if (alive(s) || s.c.some((c) => !c.cuffed) || (s.crate && (F.crates || 0) < s.crate)) continue; if (!s.in && !s.u.some((u) => !u.alive || u.cuffed)) continue;
      s.state = 'done'; s.know = true; F.xp += s.xp; F.money += s.m; if (s.main) F.done = true; sfx.confirm(); hud.banner(s.main ? '의뢰 완료' : s.ok, `경험치 +${s.xp} · $${s.m}`); X.radio('본부', s.main ? '확인했다. 물건을 챙겨 복귀 지점으로 와라.' : '사건 종결 확인.'); if (s.main && S.z) S.z.horde(20 + q.th * 4, 0.4, '총소리를 들은 무리가 다가온다'); } }
  const goalOf = () => { const s = F.ev[0]; if (s.state !== 'open') return EXIT; if (s.crate) { const c = F.items.filter((i) => i.quest && !i.got).sort((a, b) => hyp(a.x - p.x, a.z - p.z) - hyp(b.x - p.x, b.z - p.z))[0]; if (c) return c; } const u = s.u.filter((e) => e.alive && !e.cuffed).concat(s.c.filter((c) => c.alive && !c.cuffed))[0]; return u || s; };
  function objective() {
    judge(); if (S.state !== 'play') return; const m = F.ev[0], dd = (o) => `${Math.round(hyp(o.x - p.x, o.z - p.z))}m`, R2 = []; const left = alive(m), hs = m.c.filter((c) => c.alive && !c.cuffed).length;
    if (m.state === 'open') { if (m.crate) R2.push(`${BLD[m.b].n} · 의약품 상자 <em>${F.crates || 0}/${m.crate}</em>`); if (left) R2.push(`${BLD[m.b].n} · ${z ? '감염자' : '무장 인원'} <em>${m.in ? left : dd(m)}</em>`); if (hs) R2.push(`인질 <em>${hs}명</em>`); } else R2.push(`복귀 지점 <em>${dd(EXIT)}</em>`);
    for (const s of F.ev.slice(1)) if (s.know) R2.push(`<i class="sub">${s.n}</i> · ${BLD[s.b].n} <em>${s.state === 'done' ? '해결' : s.state === 'fail' ? '실패' : dd(s)}</em>`);
    const w = load(), mx = maxW(); R2.push(`가방 <em class="${w > mx ? 'warn' : ''}">${w.toFixed(1)}/${mx}kg</em> · Tab`); hud.objective(`<div class="on">${m.n}</div>${R2.map((t) => `<div class="ob">${t}</div>`).join('')}`);
  }
  function use() { // F: 가까운 물건 → 복귀 지점
    const it = near(1.6)[0]; if (it) return pick(it), true; if (hyp(p.x - EXIT.x, p.z - EXIT.z) > 2.6) return false; const s = F.ev[0], far = S.mates.filter((m) => !m.down && hyp(m.x - EXIT.x, m.z - EXIT.z) > 12).length, hot = S.reds.some((e) => e.alive && e.state === 'engage' && !e.cuffed && hyp(e.x - p.x, e.z - p.z) < 9);
    if (hot) return hud.banner('', '교전 중에는 복귀할 수 없다'), true; if ((s.state === 'open' || far) && S.time - F.warn > 4) { F.warn = S.time; hud.banner('', s.state === 'open' ? '의뢰를 끝내지 못했다 — 다시 F: 이대로 복귀' : `${far}명이 멀리 있다 — 다시 F: 복귀`); return true; } X.end(true); return true;
  }
  function update(dt) {
    if (F.wm && S.time > 0.4) { X.scene.remove(F.wm); F.wm = null; }
    const over = load() / maxW(); p.speedMul = p.sp0 * (over > 1 ? Math.max(0.68, 1 - (over - 1) * 1.3) : 1);
    F.exit.material.opacity = 0.35 + 0.25 * Math.sin(S.time * 2.4); for (const [k, i] of [['t1', 1], ['t2', 2]]) if (F[k] > 0 && (F[k] -= dt) <= 0) { const s = F.ev[i]; if (s && !s.know && s.state === 'open') { s.know = true; X.radio('본부', `알파, 신고 접수. ${s.text}`); hud.hint(`새 사건 · ${s.n} (${BLD[s.b].n}) — 갈지 말지는 자유`); } }
    if (F.open) { F.rt = (F.rt || 0) - dt; if (F.dirty || F.rt <= 0) { F.rt = 0.3; F.dirty = 0; invUI.draw(F, S, near(2.6)); } }
  }
  function toggle(v = !F.open) { if (v === F.open) return; F.open = v; if (v) { F.dirty = 0; invUI.show(F, S, act, () => toggle(false)); invUI.draw(F, S, near(2.6)); } else invUI.hide(); sfx.kit('pouch', 0.3); }
  function onKill(e) { for (const d of rollKill(e, lk)) drop(d, e.x, e.z, true); }
  function mini(x, s, ox, oy) { const k = 0.6 + 0.4 * Math.sin(S.time * 4); for (const v of F.ev) if (v.know && v.state === 'open') { x.strokeStyle = v.main ? `rgba(236,160,90,${k})` : 'rgba(233,230,221,.55)'; x.lineWidth = v.main ? 2 : 1.2; x.strokeRect(ox + (v.r[0] - 1) * s, oy + (v.r[1] - 1) * s, (v.r[2] - v.r[0] + 3) * s, (v.r[3] - v.r[1] + 3) * s); } x.strokeStyle = '#8cc09d'; x.lineWidth = 1.6; x.beginPath(); x.arc(ox + EXIT.x * s, oy + EXIT.z * s, 4.5, 0, 7); x.stroke(); for (const i of F.items) if (!i.got && i.quest && i.m.visible) { x.fillStyle = '#8cc09d'; x.fillRect(ox + i.x * s - 2, oy + i.z * s - 2, 4, 4); } }
  function result(win) { return { field: q, win, bag: F.bag, eq0: { ...F.eq }, pack: F.pack, back: F.back, xp: F.xp, money: F.money, done: F.done, ev: F.ev.map((s) => ({ n: s.n, b: BLD[s.b].n, state: s.state, main: s.main, xp: s.xp, m: s.m })), time: S.time, stats: S.stats, ops: S.blues.map((b) => ({ idx: b.idx, kills: b.kills, arrests: b.arrests, down: b.down })) }; }
  return Object.assign(F, { setup, update, objective, use, onKill, mini, result, toggle, act, near, drop, goal: goalOf, load, maxW, pick, EXIT });
}
