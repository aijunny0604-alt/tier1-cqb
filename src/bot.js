// 플레이테스트 봇 (?bot 로 접속했을 때만 로드). window.__bot.run({mission, arrest}) → window.__bot.rep()
import { QUESTS as Q } from './rpg.js';
const c = () => window.__cqb, key = (code) => window.dispatchEvent(new KeyboardEvent('keydown', { code }));
const B = window.__bot = { err: [], log: [], timer: 0, fps: [], opts: {} };
addEventListener('error', (e) => B.err.push(e.message + ' @' + (e.filename || '').split('/').pop() + ':' + e.lineno));
addEventListener('unhandledrejection', (e) => B.err.push('rej ' + (e.reason && e.reason.message)));
let lf = performance.now(), fc = 0; (function f() { fc++; const n = performance.now(); if (n - lf > 1000) { B.fps.push(fc); if (B.fps.length > 300) B.fps.shift(); fc = 0; lf = n; } requestAnimationFrame(f); })();
B.run = async (opts = {}) => {
  B.opts = opts; clearInterval(B.timer); B.stuck = 0; B.exT = 0; B.lastPos = null; B.cmdT = 0; B.shoutT = 0;
  for (let i = 0; i < 80 && !document.querySelector('.deploy'); i++) await new Promise((r) => setTimeout(r, 250));
  { const mb = document.querySelector(`[data-mi="${opts.mission || 0}"]`); if (mb) mb.click(); else for (let i = 0; i < (opts.mission || 0); i++) key('ArrowRight'); await new Promise((r) => setTimeout(r, 100)); }
  await new Promise((r) => setTimeout(r, 200)); document.querySelector('.deploy').click();
  c().manual = true; clearInterval(B.sim); let n = 0; B.sim = setInterval(() => { for (let k = 0; k < (B.opts.speed || 2); k++) { c().step(1 / 60); if (++n % 6 === 0) step(); } }, 1000 / 60); return 'started'; // 고정 시간 간격 시뮬레이션
};
B.field = async (q, opts = {}) => { B.opts = opts; clearInterval(B.sim); B.stuck = 0; B.lastPos = null; B.gl = null; B.cmdT = 0; B.shoutT = 0; const w = (t) => new Promise((r) => setTimeout(r, t)); if (!(c().S && c().S.fd && c().S.fd.goal)) { document.querySelector('[data-go=base]').click(); for (let i = 0; i < 600 && !(c().S && c().S.fd && c().S.fd.goal && !c().S.hold && !c().S.ldHold); i++) await w(100); } if (q !== undefined && q !== null) c().S.fd.accept(Q[q]); c().manual = true; let n = 0; B.sim = setInterval(() => { for (let k = 0; k < (opts.speed || 2); k++) { c().step(1 / 60); if (++n % 6 === 0) step(); } }, 1000 / 60); return 'started'; };
function step() {
  const { S, G, keys: K, mouse } = c(); if (!S || S.state !== 'play') return;
  const p = S.player, now = performance.now(), Zm = S.z; if (Zm && Zm.offer) key('Digit' + (1 + (Math.random() * 3 | 0))); K.KeyW = K.KeyA = K.KeyS = K.KeyD = false; mouse.down = false;
  const vis = S.reds.filter((e) => e.alive && e.state !== 'surrender' && G.los(p.x, p.z, e.x, e.z) && Math.hypot(e.x - p.x, e.z - p.z) < 20).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z));
  const O = S.obj || { intel: [] }, bomb = O.bomb && !O.bomb.done ? O.bomb : null, unseen = (o) => !o.mesh.visible;
  if (bomb && bomb.defusing) return; // 해체 중에는 제자리
  if (Zm && Zm.phase === 'board') { const g = Zm.goal(); if (Math.abs(g.x - p.x) < 3 && Math.abs(g.z - p.z) < 5) { key('KeyF'); return; } }
  const items = O.intel.filter((i) => !i.got).map((i) => ({ x: i.x, z: i.z, item: true, hid: unseen(i) })); if (bomb) items.push({ x: bomb.x, z: bomb.z, item: true, hid: unseen(bomb) });
  if (Zm) { const g = Zm.goal(); items.push({ x: g.x, z: g.z, item: true, hid: false }); if (Zm.phase === 'hold' && Math.hypot(g.x - p.x, g.z - p.z) < 5 && !vis.length) return; }
  const units = S.units.filter((u) => u.team !== 'blue' && u.alive && !u.cuffed), byD = (a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z);
  let goal = (bomb && bomb.armed && (!unseen(bomb) || bomb.hint) ? items[items.length - 1] : null) || units.concat(items.filter((i) => !i.hid)).sort(byD)[0] || items.sort(byD)[0]; if (!goal && !S.fd) return;
  const fd = S.fd; if (fd) { const it = fd.near(2)[0]; if (it && !B.opts.nopick && (it.quest || !vis.length)) { fd.pick(it); } const g = fd.goal(); goal = g; if (g.start && fd.inBase && !fd.main()) { B.home = true; if (B.opts.auto) { const R = S.save.rpg, q = Q.find((x) => !R.done[x.id] && S.save.ops[0].lvl >= x.lv && (!x.need || R.done[x.need])) || Q[(Math.random() * 3) | 0]; fd.accept(q); } return; } B.home = false; }
  // 목표 고정: 두 목표 사이를 왕복하지 않도록 살아 있는 유닛 목표는 20초간 유지
  if (!fd && B.gl && B.gl.alive && !B.gl.cuffed && B.gl.team && S.units.includes(B.gl) && S.time - B.glT < 20 && goal.team) goal = B.gl; else { B.gl = goal; B.glT = S.time; }
  if (S.canExfil && (B.exT = B.exT || S.time) && S.time - B.exT > 90) { key('Enter'); return; } // 증거물을 못 찾으면 철수
  if (B.opts.god) { p.hp = p.maxHp; for (const m of S.mates) if (!m.down) m.hp = m.maxHp; } // 흐름 검증용 무적
  if (p.act) return; if (p.hp < 65 && vis.length && !(p.pillT > S.time)) key('KeyZ'); if (p.hp < 60 && !vis.length && !p.heal) key('KeyH');
  const down = S.medkits > 0 && S.mates.find((m) => m.down && Math.hypot(m.x - p.x, m.z - p.z) < 1.6); if (down && !vis.length) { key('KeyF'); return; }
  if (p.ammo <= 0 && p.slots[p.slot].mags <= 0 && p.reload <= 0) { if (p.slots[p.slot ^ 1].ammo + p.slots[p.slot ^ 1].mags > 0) key('KeyQ'); else key('KeyR'); }
  if (vis.length && !(Zm && Math.hypot(vis[0].x - p.x, vis[0].z - p.z) > 9)) {
    window.__aimT = vis[0]; if (Zm) { const e = vis[0], d = Math.hypot(e.x - p.x, e.z - p.z); if (d < 2.6) { if (e.x > p.x) K.KeyA = true; else K.KeyD = true; if (e.z > p.z) K.KeyW = true; else K.KeyS = true; } }
    if (B.opts.arrest && now - B.shoutT > 900) { B.shoutT = now; key('KeyV'); }
    if (!B.opts.arrest || now - (vis[0].__seen || (vis[0].__seen = now)) > 700) mouse.down = true; // 체포 모드: 권고 후 불응 시 사격
    if (!Zm || S.time % 7 < 3.5) return; K.KeyW = K.KeyA = K.KeyS = K.KeyD = false; // 좀비 모드: 쏘면서 전진하는 구간을 섞는다
  }
  if (!mouse.down) window.__aimT = goal;
  // 끼임 감지
  if (B.lastPos && Math.hypot(B.lastPos.x - p.x, B.lastPos.z - p.z) < 0.02) B.stuck++; else B.stuck = 0; B.lastPos = { x: p.x, z: p.z };
  let path = G.path(p.x, p.z, goal.x, goal.z, true);
  if (!path) {
    const lk = G.doors.filter((d) => d.locked && !d.gone).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
    if (lk) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { path = G.path(p.x, p.z, lk.x + dx + 0.5, lk.z + dz + 0.5, true); if (path) { if (path.length <= 1 && now - B.cmdT > 6000) { B.cmdT = now; key('Digit4'); B.log.push('breach'); } break; } }
  }
  if (!path || !path.length) return;
  const wp = path[0], own = G.doorAt(p.x, p.z), d = G.doorAt(wp.x, wp.z);
  if (own && !own.open && !own.gone && now - B.cmdT > 700) { B.cmdT = now; key('KeyF'); return; }
  if (d && !d.open && !d.gone && Math.hypot(wp.x - p.x, wp.z - p.z) < 1.6) { if (now - B.cmdT > (d.home ? 700 : fd ? 16000 / (B.opts.speed || 2) : 8000)) { B.cmdT = now; key(d.home ? 'KeyF' : !S.mates.some((m) => !m.down) ? (d.locked ? 'Digit4' : 'KeyF') : B.opts.cmd || 'Digit3'); } return; }
  if (Math.hypot(goal.x - p.x, goal.z - p.z) < 1.4 && (goal.item || goal.team === 'civ' || goal.state === 'surrender')) { key('KeyF'); return; }
  const dx = wp.x - p.x, dz = wp.z - p.z; if (dx > 0.15) K.KeyD = true; if (dx < -0.15) K.KeyA = true; if (dz > 0.15) K.KeyS = true; if (dz < -0.15) K.KeyW = true;
}
B.rep = () => {
  const S = c().S, f = B.fps.slice(-20);
  const base = { err: B.err, fpsAvg: f.length ? Math.round(f.reduce((a, b) => a + b, 0) / f.length) : 0, fpsMin: f.length ? Math.min(...f) : 0, stuck: B.stuck, log: B.log.slice(-5) };
  if (!S) return { ...base, none: 1, deb: document.querySelector('#debrief').innerText.replace(/\s+/g, ' ').slice(0, 260) };
  const pl = S.player, sl = pl.slots[pl.slot]; base.ammo = pl.ammo + '/' + sl.mags + ' alt ' + pl.slots[pl.slot ^ 1].ammo + '/' + pl.slots[pl.slot ^ 1].mags; base.aim = window.__aimT && (window.__aimT.hvt ? 'HVT ' : '') + (window.__aimT.state || window.__aimT.team || 'item') + '@' + (window.__aimT.x | 0) + ',' + (window.__aimT.z | 0);
  return { ...base, state: S.state, time: S.time | 0, mode: S.squad.mode, hp: S.player.hp | 0, ar: S.player.armor | 0, p: [+S.player.x.toFixed(1), +S.player.z.toFixed(1)], mates: S.mates.map((m) => m.status + ':' + (m.hp | 0)).join(' '), st: S.stats, reds: S.reds.filter((e) => e.alive && !e.cuffed).map((e) => e.state + '@' + (e.x | 0) + ',' + (e.z | 0)).join(' '), civ: S.civs.filter((x) => x.alive && !x.cuffed).length, ...(S.z ? { reds: S.z.nAlive(), z: S.z.phase + ' items ' + S.z.items.filter((i) => i.got).length + ' kills ' + S.z.kills + ' hold ' + (S.z.hold | 0) + ' perks ' + JSON.stringify(S.z.perks) } : {}) };
};
B.tick = step; // 촬영 도구가 한 박자씩 직접 진행할 때
B.wait = async (sec) => { for (let i = 0; i < sec * 2; i++) { await new Promise((r) => setTimeout(r, 500)); const S = c().S; if (!S || S.state !== 'play') break; } await new Promise((r) => setTimeout(r, 2300)); return B.rep(); };
B.frail = () => { const p = c().S.player; p.hp = 1; p.armor = 0; };
// 연속 플레이: 같은 작전을 n번 돌려 승률·소요 시간·피해를 요약한다
B.series = async (mission, n = 3, opts = {}) => {
  const out = [];
  for (let i = 0; i < n; i++) {
    await B.run({ mission, speed: 8, ...opts });
    for (let k = 0; k < 400; k++) { await new Promise((r) => setTimeout(r, 500)); const S = c().S; if (!S || S.state !== 'play' || S.time > (opts.maxT || 900)) break; }
    const S = c().S, r = B.rep(); out.push({ win: /완료/.test(document.querySelector('#banner')?.innerText || '') || (S && S.state === 'end' && !S.failWhy && S.player && !S.player.down), t: r.time, why: (S && S.failWhy) || (r.state === 'play' ? 'TIMEOUT ' + r.aim + ' ammo ' + r.ammo + ' p ' + r.p + ' stuck ' + B.stuck + ' sq ' + S.squad.mode + ' hp ' + (S.player.hp | 0) + (S.player.down ? ' DOWN' : '') + (S.bleed ? ' BLEED' : '') + ' path ' + (window.__aimT ? (c().G.path(S.player.x, S.player.z, window.__aimT.x, window.__aimT.z, true) || []).length : -1) + ' log ' + B.log.slice(-4).join(',') + ' doors ' + c().G.doors.filter((d) => d.locked && !d.gone).length + ' ch ' + S.charges : ''), k: r.st && r.st.kills, a: r.st && r.st.arrests, dn: r.st && r.st.downs, civ: r.st && r.st.civKilled, by: r.st && r.st.by, left: String(r.reds || '').split(' ').filter(Boolean).length, rev: !!(S && S.revived), err: r.err.length });
    clearInterval(B.sim); if (S && S.state === 'play') { c().manual = false; key('Escape'); }
    for (let k = 0; k < 20 && !document.querySelector('#back'); k++) await new Promise((r) => setTimeout(r, 300));
    const b = document.querySelector('#back'); if (b) b.click(); else { const ab = document.querySelector('[data-p="abort"],[data-p="menu"],[data-p="quit"]'); if (ab) ab.click(); }
    c().manual = false; await new Promise((r) => setTimeout(r, 800));
  }
  return out;
};
