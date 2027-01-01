// 지상 로봇의 행동: 네발 로봇(방탄판·섬광 발사기·문 여는 팔)과 무장 로봇.
//  조종·대원 맡기기·고르기 칸은 drone.js / drone_mate.js 의 길을 그대로 쓰고, 여기서는 걷고 막고 쏘는 일만 한다.
//  무장 로봇은 사람이 방아쇠를 쥔다: 내가 누르거나 조종하는 대원이 표적을 확인해야 쏘고, 사선에 투항자·시민·인질·아군이 있으면 잠긴다.
import * as THREE from 'three';
import { TECH, WEAPONS } from './data.js';
import { sfx } from './audio.js';
import { hud } from './ui.js';
import { Dog, Ugv, ATT, loadBot, botReady, botTex, weldSlow } from './robot_rig.js';
const PI = Math.PI, hyp = Math.hypot, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rnd = (a, b) => a + Math.random() * (b - a), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), ease = (r, dt) => 1 - Math.exp(-dt * r);
export const BOTS = ['dog', 'ugv'], ATTK = Object.keys(ATT);
const RG = new THREE.RingGeometry(0.93, 1, 48).rotateX(-PI / 2), RM = new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.5, depthWrite: false }); // 대원 발밑 고리와 같은 표시(탑뷰에서만)
const KEYA = 'tier1cqb.dogatt', SH = 0.62, SW = 0.47; // 방탄판: 몸 앞 거리와 반폭

export function makeBots(T, X, I) { // I: drone.js 안쪽 함수 { hitAt, covered, see, foes, snd, step, loose, signal, add, start }
  const { S, G, scene } = X, town = !!S.town, P = () => S.player, act = () => T.list.filter((u) => u.D.bot && u.mode !== 'dead' && u.mode !== 'toss'), v0 = new THREE.Vector3(), v1 = new THREE.Vector3(), E = new THREE.Euler(0, 0, 0, 'YXZ'), W = { ...WEAPONS.mk18, id: 'mk18' };
  let att = localStorage.getItem(KEYA); if (!ATT[att]) att = 'shield'; T.hpk = {}; T.fl = 3; T.am = TECH.ugv.ammo; T.shk = null;
  T.att = (a) => { if (a && ATT[a]) { att = a; localStorage.setItem(KEYA, a); } return att; };
  T.attNext = (d) => T.att(ATTK[(ATTK.indexOf(att) + d + ATTK.length) % ATTK.length]);
  // ───────── 준비: 가지고 있을 때만 불러오고, 셰이더와 그림을 조금씩 나눠 미리 올린다 ─────────
  const got = {}; function ready(k) {
    if (got[k]) return got[k]; const g = loadBot(k).then(async () => { if (!botReady(k)) { got[k] = null; return; } for (const t of botTex(k)) { if (T.off) return; X.R.initTexture(t); await I.nap(50); } await I.feedWarm(k); const Q = k === 'dog' ? ATTK.slice() : ['']; g.ok = {}; while (Q.length) { const a = Q.splice(Math.max(0, Q.indexOf(att)), 1)[0]; /* 지금 고른 장비부터 */ if (T.off) return; await weldSlow(k, a, I.nap); const b = k === 'dog' ? new Dog(a) : new Ugv(); b.g.add(new THREE.Mesh(RG, RM)); await I.stage(b.g); b.dispose(); if (T.off) return; await I.cabWarm(); g.ok[k === 'dog' ? a : ''] = 1; } }); return (got[k] = g);
  }
  const shapes = function* () { for (const k of BOTS) { if (!botReady(k) || T.count(k) <= 0) continue; for (const a of k === 'dog' ? ATTK : ['']) { yield weldSlow(k, a, () => I.nap(4)); const b = k === 'dog' ? new Dog(a) : new Ugv(); b.g.add(new THREE.Mesh(RG, RM)); yield b.g; } } }; // 셰이더만 미리 만들 몸(그림은 뒤에서 나눠 올린다)
  T.botWarm = () => { for (const k of BOTS) if (T.count(k) > 0 && !got[k]) ready(k); };
  const no = (k) => (got[k] && got[k].ok && got[k].ok[k === 'dog' ? att : ''] ? '' : (ready(k), '준비 중'));

  function body(k) { const r = k === 'dog' ? new Dog(att) : new Ugv(), b = { g: r.g, r, R: [], Wh: [], cam: new THREE.Vector3(0, 0.56, 0.5), h: 0.7, lift: 0, spin: 0, dm: null }; const ring = (b.ring = new THREE.Mesh(RG, RM)); ring.position.y = 0.02; ring.scale.setScalar(k === 'dog' ? 0.5 : 0.62); ring.renderOrder = 2; r.g.add(ring); if (k === 'dog') r.on = (i, sp) => { if (b.u && b.u.mode !== 'dead') step1(b.u, sp); }; return b; }
  function init(u) { // add() 뒤에 상태를 붙인다
    const D = u.D; u.b.u = u; u.hull = u.yaw; u.att = u.k === 'dog' ? att : 'gun'; u.hp = T.hpk[u.k] ?? D.hp; u.sh = u.att === 'shield' ? T.shk ?? D.sh : 0; u.still = 0; u.t1 = 0; u.tk = 0; u.sx = u.x; u.sz = u.z; u.post = 1; u.aim = [u.yaw, 0]; u.cd = 0; u.am = T.am; u.seen0 = null; u.in = true; u.y = 0; u.px = { x: u.x, z: u.z, r: 0.3, team: 'blue', alive: true, down: false, bot: u, ltOn: false, wt: 0.55 }; u.b.r.place ? u.b.r.place(u.x, u.z, u.yaw) : 0; return u;
  }
  function step1(u, sp) { const h = X.hear(u.x, u.z), own = T.ctl === u; if (!own && h.d > 14) return; sfx.any(['t:dog-step1', 't:dog-step2', 't:dog-step3'], (0.1 + Math.min(0.12, sp * 0.05)) * (own ? 1 : Math.max(0.05, 1 - h.d / 14)), rnd(0.93, 1.08), own ? { rev: 0.05 } : { pan: h.pan, rev: 0.15, lp: h.los ? 0 : 900 }); }

  // ───────── 걷기 ─────────
  const RAD = (u) => (u.k === 'dog' ? 0.2 : 0.27), LEN = (u) => (u.att === 'shield' ? 0.62 : u.k === 'ugv' ? 0.42 : 0.48);
  // 코앞이 벽이면 뒤로 물러난다(몸 앞부분이 벽에 박히지 않게)
  function nose(u, dt) { const l = LEN(u), s = Math.sin(u.hull), c = Math.cos(u.hull); if (!I.hitAt(u.x + s * l, u.z + c * l, 0, 0.05, false)) return; const k = Math.min(0.06, dt * 2.6), hx = I.hitAt(u.x + s * l, u.z, 0, 0.05, false), hz = I.hitAt(u.x, u.z + c * l, 0, 0.05, false), x = u.x - (hx || !hz ? Math.sign(s) * k : 0), z = u.z - (hz || !hx ? Math.sign(c) * k : 0); if (!I.hitAt(x, z, 0, 0.16, false)) { u.x = x; u.z = z; } }
  function walk(u, tx, tz, dt, r = RAD(u)) { const a = ease(7, dt); u.vx += (tx - u.vx) * a; u.vz += (tz - u.vz) * a; u.vy = 0; if (hyp(u.vx, u.vz) < 0.02) u.vx = u.vz = 0; const x0 = u.x, z0 = u.z, h = u.vx || u.vz ? I.step(u, dt, r, false) : null, d = hyp(u.x - x0, u.z - z0); u.sp = d / Math.max(dt, 1e-3); u.still = u.sp > 0.12 ? 0 : u.still + dt; return h; }
  const turnTo = (u, a, r, dt) => { const w = wrap(a - u.hull); u.hull = wrap(u.hull + clamp(w, -r * dt, r * dt)); return Math.abs(w); };
  // 가고 싶은 자리로: 몸을 돌리면서 앞으로 걷는다
  function goTo(u, x, z, sp, dt) { const dx = x - u.x, dz = z - u.z, d = hyp(dx, dz), a = Math.atan2(dx, dz), w = turnTo(u, a, u.k === 'dog' ? 3.4 : 1.7, dt), v = Math.min(sp, d * 3 + 0.25) * (u.k === 'dog' ? clamp(1.25 - w * 0.8, 0.12, 1) : w < 0.3 ? 1 : 0); return walk(u, Math.sin(u.k === 'dog' ? a : u.hull) * v, Math.cos(u.k === 'dog' ? a : u.hull) * v, dt); }
  const halt = (u, dt) => walk(u, 0, 0, dt);
  function noise(u, dt) { if ((u.ns -= dt) > 0) return; u.ns = 0.8; if (u.sp > 0.4) X.noise(u.x, u.z, u.D.noise * T.nk, null); }

  // ───────── 내가 조종 ─────────
  function drive(u, dt) {
    const K = X.keys, D = u.D, f = (K.KeyW ? 1 : 0) - (K.KeyS ? 1 : 0), r = (K.KeyD ? 1 : 0) - (K.KeyA ? 1 : 0), run = K.ShiftLeft || K.ShiftRight; u.q = I.signal(u); u.in = true; u.bat -= dt / (D.bat * T.bk); u.cd -= dt; if (u.q <= 0.02) return T.stop('sig'); if (u.bat <= 0) { u.bat = 0; T.stop('bat'); return; }
    if (u.tum > 0) { halt(u, dt); return; } let h;
    if (u.wk) { work(u, dt); halt(u, dt); turnTo(u, u.wk ? u.wk.a : u.yaw, 3, dt); }
    else if (u.k === 'dog') { const s = Math.sin(u.yaw), c = Math.cos(u.yaw), l = hyp(f, r) || 1, v = (run && f > 0 && !r ? D.run : D.sp) * (f < 0 ? 0.6 : f ? 1 : 0.7) * (u.att === 'shield' ? 0.86 : 1); h = walk(u, (s * f - c * r) / l * v, (c * f + s * r) / l * v, dt); turnTo(u, u.yaw, 3.6, dt); }
    else { u.hull = wrap(u.hull - r * (f < 0 ? -1.15 : 1.15) * dt); const v = f * D.sp * (f < 0 ? 0.7 : 1); h = walk(u, Math.sin(u.hull) * v, Math.cos(u.hull) * v, dt); u.aim[0] = u.yaw; u.aim[1] = u.pitch; if (u.trig) { if (u.am <= 0) { u.say = ['탄 없음', S.time + 1]; if (u.cd <= 0) { u.cd = 0.3; sfx.fx('dry'); } } else if (u.cd <= 0) fire(u, P(), true); } }
    if (h && (f || r) && S.time > (u.bump || 0)) { u.bump = S.time + 0.8; sfx.impact(0.09, 'wall', { d: 1, los: true, pan: 0 }); } nose(u, dt); noise(u, dt); if (u.k === 'dog' && u.att === 'flash') { u.aim[0] = u.yaw; u.aim[1] = clamp(u.pitch + 0.25, -0.2, 0.7); }
  }
  function trigger(u) { // 왼쪽 누르기
    if (u.tum > 0) return; if (u.k === 'ugv') { u.trig = 1; return; } if (u.att === 'flash') { const d = u.pitch < -0.06 ? clamp(0.75 / Math.tan(-u.pitch), 2.4, 9) : 9; launch(u, u.yaw, d); return; }
    if (u.att === 'arm') { const d = doorAhead(u, 1.5); if (!d) { u.say = ['닫힌 문 앞에서 쓴다', S.time + 1.2]; sfx.fx('err'); return; } if (!u.wk) grab(u, d); return; }
    u.say = ['멈춰 서면 방탄판을 바닥에 댄다', S.time + 1.4];
  }
  document.addEventListener('mouseup', T.mup = (e) => { if (e.button === 0) for (const u of T.list) u.trig = 0; });

  // ───────── 부착 장비 ─────────
  const shut = (d) => !d.open && !d.gone && !d.free && !d.home, safeD = (d) => !!(S.z && S.z.safe && S.z.safe.has(d.id));
  function doorAhead(u, r) { let b = null, bd = r; for (const d of G.doors) { if (!shut(d) || safeD(d)) continue; const dx = d.x + 0.5 - u.x, dz = d.z + 0.5 - u.z, q = hyp(dx, dz); if (q < bd && Math.abs(wrap(Math.atan2(dx, dz) - u.yaw)) < 0.9) { bd = q; b = d; } } return b; }
  function grab(u, d) { const sd = X.sides(d, u), nx = sd.near.x - d.x, nz = sd.near.z - d.z; u.wk = { d, t: 0, T: d.locked ? 2.9 : 1.35, a: Math.atan2(-nx, -nz), at: [d.x + 0.5 + nx * 0.06 + (d.ns ? 0.3 : 0), 0.95, d.z + 0.5 + nz * 0.06 + (d.ns ? 0 : 0.3)], sx: d.x + 0.5 + nx * 0.82, sz: d.z + 0.5 + nz * 0.82 }; I.snd('dog-arm', u, 0.5); }
  function work(u, dt) { const w = u.wk, d = w.d; if (d.open || d.gone) { u.wk = null; return true; } const l = hyp(w.sx - u.x, w.sz - u.z); if (l > 0.06 && !(w.t > 0.7)) { const k = Math.min(1, dt * 1.4 / l), x = u.x + (w.sx - u.x) * k, z = u.z + (w.sz - u.z) * k; if (!I.hitAt(x, z, 0, 0.12, false)) { u.x = x; u.z = z; } } w.t += dt; if (T.ctl === u) u.say = [d.locked ? '잠긴 문 따는 중' : '문 여는 중', S.time + 0.2]; if (w.t > w.T) { X.openDoor(d); u.wk = null; return true; } return false; }
  function launch(u, a, l, on) { // 섬광탄: 발사기에서 낮게 날아가 바닥을 구른다
    if (u.cd > 0) return false; if (!(T.fl > 0)) { u.say = ['섬광탄 없음', S.time + 1.2]; sfx.fx('err'); return false; } T.fl--; u.cd = 1.5; const dx = Math.sin(a), dz = Math.cos(a); l = Math.max(0.6, Math.min(l, G.ray(u.x, u.z, dx, dz, 9.5) - 0.4)); S.bangs.push({ fx: u.x + dx * 0.2, fz: u.z + dz * 0.2, y0: 0.85, tx: u.x + dx * l, tz: u.z + dz * l, t: 0, m: X.bangMesh(), on }); if (u.b.r.kick) u.b.r.kick(); I.snd('dog-pop', u, 0.75); S.FX.puff(u.x + dx * 0.35, 0.8, u.z + dz * 0.35, 0xb9b6ae, 0.35, 0.5); X.noise(u.x, u.z, 8, null); return true;
  }

  // ───────── 사격 (무장 로봇) ─────────
  // 사선 검사: 표적 앞뒤 어디든 쏘면 안 되는 사람이 걸리면 까닭을 돌려준다
  function foul(u, a) {
    const dx = Math.sin(a), dz = Math.cos(a), L = G.ray(u.x, u.z, dx, dz, 34); for (const e of S.units) { if (!e.alive || e.zed) continue; const giv = e.team === 'red' && (e.state === 'surrender' || e.cuffed); if (e.team === 'red' && !giv) continue; const px = e.x - u.x, pz = e.z - u.z, t = px * dx + pz * dz; if (t < 0.1 || t > L + 0.3 || Math.abs(px * dz - pz * dx) > 0.42 + t * 0.03) continue; const kn = e.team === 'blue' || e.mesh.visible || e.ever || e.spot > S.time; return !kn ? '확인 안 된 사람' : e.isPlayer ? '대장' : e.team === 'blue' ? '아군' : giv ? '투항자' : e.team === 'civ' && !S.mission.world ? '인질' : '시민'; } return '';
  }
  function fire(u, by, mine) {
    const r = u.b.r, a0 = r.ty ?? u.aim[0], bad = foul(u, a0); if (bad) { u.lock = S.time + 0.35; u.say = [`사선에 ${bad} — 발사 잠김`, S.time + 0.5]; if (mine && S.time > (u.lkT || 0)) { u.lkT = S.time + 0.7; sfx.fx('err'); } return false; }
    u.am--; T.am = u.am; u.cd = 60 / 520; r.kick(); u.b.g.updateMatrixWorld(true); r.muzzle(v0); const a = a0 + (Math.random() + Math.random() - 1) * 0.016, dx = Math.sin(a), dz = Math.cos(a); let bt = 0.3, best = null; while (bt < 34 && !I.hitAt(u.x + dx * bt, u.z + dz * bt, 0.56, 0.02, false)) bt += 0.2; const w = G.ray(u.x, u.z, dx, dz, 34); bt = Math.min(bt, w);
    for (const e of I.foes()) { const px = e.x - u.x, pz = e.z - u.z, t = px * dx + pz * dz; if (t > 0 && t < bt && Math.abs(px * dz - pz * dx) < 0.36 * (e.sc || 1)) { bt = t; best = e; } }
    const y = best ? rnd(0.7, 1.25) : clamp(v0.y + Math.tan(r.tp || 0) * bt, 0.05, 1.4), ex = u.x + dx * bt, ez = u.z + dz * bt; S.FX.gun.muzzle(v0, dx, 0.02, dz, mine ? 0.34 : 0.75, {}); S.FX.gun.tracer(v0.x, v0.y, v0.z, ex, y, ez, u.am % 3 === 0); const h = X.hear(u.x, u.z), hb = X.hear(ex, ez); sfx.shot(W, mine ? 0.75 : Math.max(0.12, 0.9 - h.d / 28), { d: mine ? 2 : h.d, muffled: !mine && !h.los && h.d > 2, pan: mine ? 0 : h.pan }); X.noise(u.x, u.z, 20, by);
    if (best && best.zed && S.z) S.z.hurt(best, W.dmg * 0.85 * S.z.dmg, by, dx, dz, false); else if (best && best.shd && S.fo.stop(best, dx, dz)) S.fo.spark(best, dx, dz, !!mine); else if (best) { best.flinch = S.time + 0.22; best.hitA = a; best.hitK = 1; best.imp = 3; S.blood.hit(best.x - dx * 0.06, y, best.z - dz * 0.06, dx, dz, best.armor > 0 ? 0.35 : 1); X.damage(best, W.dmg * 0.85, by); } else if (bt < 33) { S.FX.gun.wall(ex, y, ez, -dx, -dz, Math.random() < 0.2); sfx.impact(Math.max(0.05, 0.34 - hb.d / 45), 'wall', hb); }
    const F = T.ctl === u ? 1 : 0; if (F) u.pitch += rnd(0.001, 0.005); return true;
  }

  // ───────── 맞기 ─────────
  // 적의 총알이 로봇에 먼저 걸리는가. 방탄판은 몸 앞의 판, 몸은 원으로 본다. 막았으면 그림과 피해까지 처리한다
  T.block = (s, dx, dz, bt, w, k, n, best) => {
    let hit = null, ht = bt; for (const u of act()) {
      const aimed = s.target && s.target.bot === u, low = best && best.cr, up = u.lie || u.tum > 0; if (u.sh > 0 && !up) { const fx = Math.sin(u.hull), fz = Math.cos(u.hull), cx = u.x + fx * SH, cz = u.z + fz * SH, den = dx * fx + dz * fz; if (Math.abs(den) > 0.12) { const t = ((cx - s.x) * fx + (cz - s.z) * fz) / den, lat = (s.x + dx * t - cx) * fz - (s.z + dz * t - cz) * fx; if (t > 0.05 && t < ht && Math.abs(lat) < SW && (aimed || low || Math.random() < (best ? 0.7 : 0.6))) { ht = t; hit = [u, 1]; } } }
      const px = u.x - s.x, pz = u.z - s.z, t = px * dx + pz * dz; if (t > 0.1 && t < ht && Math.abs(px * dz - pz * dx) < (u.k === 'dog' ? 0.23 : 0.33) && (aimed || Math.random() < (low ? 0.75 : 0.2))) { ht = t; hit = [u, 0]; }
    }
    if (!hit) return false; const [u, sh] = hit, x = s.x + dx * ht, z = s.z + dz * ht, y = sh ? rnd(0.35, 1) : rnd(0.35, 0.6), h = X.hear(x, z); X.shotFx(s, dx, dz, ht, u, k, n); S.FX.gun.wall(x, y, z, -dx, -dz, true); sfx.impact(T.ctl === u ? 0.5 : Math.max(0.05, 0.45 - h.d / 40), 'metal', h); hurt(u, w.dmg, dx, dz, sh); return true;
  };
  function hurt(u, dmg, dx, dz, sh) {
    if (u.mode === 'dead') return; if (sh) { const s0 = u.sh; u.sh = Math.max(0, u.sh - dmg); T.shk = u.sh; u.b.r.hit(dx, dz, 0.45); if (s0 > 0 && u.sh <= 0) { X.radio(u.by ? u.by.call : P().call, '방탄판이 다 깨졌다!'); if (u.b.r.B.shield) u.b.r.B.shield.scale.setScalar(0.0001); for (let i = 0; i < 6; i++) S.FX.puff(u.x + Math.sin(u.hull) * SH + rnd(-0.3, 0.3), rnd(0.2, 1), u.z + Math.cos(u.hull) * SH + rnd(-0.3, 0.3), 0x3a3b3c, 0.4, 0.7); } }
    else { dmg *= T.dk; u.hp -= dmg; T.hpk[u.k] = u.hp; u.b.r.hit(dx, dz, 1); if (u.k === 'dog' && u.hp > 0 && u.hp < u.D.hp * 0.5 && !u.fell) { u.fell = 1; u.tum = 1.5; u.b.r.side = dx * Math.cos(u.hull) - dz * Math.sin(u.hull) > 0 ? -1 : 1; u.wk = null; I.snd('dog-fall', u, 0.7); } }
    if (T.ctl === u) { T.dbg.feedOf(u.k).hit(sh ? 0.35 : 0.7); } else if (u.view) u.feed.hit(sh ? 0.35 : 0.7); if (u.hp <= 0) kill(u);
  }
  T.bhit = (u, dmg, src) => { const dx = u.x - src.x, dz = u.z - src.z, l = hyp(dx, dz) || 1; const f = (-dx * Math.sin(u.hull) - dz * Math.cos(u.hull)) / l, sh = u.sh > 0 && f > 0.5; hurt(u, dmg * (sh ? 0.8 : 1.3), dx / l, dz / l, sh); const h = X.hear(u.x, u.z); sfx.impact(Math.max(0.04, 0.3 - h.d / 40), 'metal', h); };
  T.bblast = (x, z, R, dmg) => { for (const u of act()) { const d = hyp(u.x - x, u.z - z); if (d < R && G.los(x, z, u.x, u.z)) hurt(u, dmg * (1 - 0.65 * d / R), (u.x - x) / (d || 1), (u.z - z) / (d || 1), 0); } };
  function kill(u) {
    const c = T.ctl === u; u.mode = 'dead'; u.vx = u.vz = 0; u.wk = null; u.trig = 0; u.dt = 0; u.hp = 0; T.hpk[u.k] = undefined; T.shk = null; u.b.r.side = u.b.r.side || 1; I.snd('dog-fall', u, 0.9); I.snd('crash', u, 0.5); for (let i = 0; i < 10; i++) S.FX.gun.wall(u.x + rnd(-0.25, 0.25), rnd(0.3, 0.6), u.z + rnd(-0.25, 0.25), 0, 0, true);
    if (u.by) T.lost(u); if (c) T.stop('dead'); hud.banner(`${u.D.n} 고장`, S.mission.world ? '잔해를 회수하면 은신처에서 고칠 수 있다' : '');
  }
  function dead(u, dt) { u.dt += dt; if (u.dt < 26 && (u.sm = (u.sm || 0) - dt) <= 0) { u.sm = 0.22 + u.dt * 0.02; S.FX.puff(u.x + rnd(-0.1, 0.1), 0.35, u.z + rnd(-0.1, 0.1), 0x24211e, 0.3 + rnd(0, 0.15), 1.5); if (u.dt < 5 && Math.random() < 0.15) S.FX.gun.wall(u.x, 0.35, u.z, 0, 0, true); } }

  // ───────── 시선 끌기: 적과 감염자가 로봇도 표적으로 본다 ─────────
  let bL = null, bT = -1, bS = null; T.bait = (L) => { if (!T.list.length) return L; if (bT === S.time && bS === L) return bL; const A = act(); if (!A.length) return L; bT = S.time; bS = L; for (const u of A) { const p = u.px; p.x = u.x; p.z = u.z; p.moving = u.sp > 0.3; p.cr = !!u.lie; p.pr = false; p.wt = u.seen0 == null || S.time - u.seen0 < 6 ? 0.55 : 1.05; } return (bL = L.concat(A.filter((u) => !(u.lie && u.k === 'dog')).map((u) => u.px))); }; // 엎드려 기다리는 네발 로봇은 표적이 아니다
  function lured(u) { if (u.seen0 == null && S.reds.some((e) => e.target === u.px && e.sees)) u.seen0 = S.time; }

  // ───────── 곁에 두기: 세워 둔 자리를 지키다가 내가 멀어지면 뒤를 따라온다 ─────────
  function idle(u, dt) {
    const p = P(), d = hyp(p.x - u.x, p.z - u.z), far = u.post ? (u.k === 'dog' ? 7.5 : 10) : 3.4; u.lie = false; if (u.bat <= 0 || u.tum > 0) { halt(u, dt); u.lie = u.bat <= 0; return; }
    if (!u.fol && d > far && !p.down) { u.fol = 1; u.post = 0; u.path = null; u.t1 = 0; u.stk = 0; } else if (u.fol && d < 1.9 && (d < 1.5 || G.los(u.x, u.z, p.x, p.z))) { u.fol = 0; u.path = null; }
    if (u.fol) {
      u.bat = Math.max(0, u.bat - dt / (u.D.bat * T.bk) * 0.12); if ((u.t1 -= dt) <= 0 || !u.path) { u.t1 = 0.7; const a = p.ang + PI; let gx = p.x + Math.sin(a) * 1.3, gz = p.z + Math.cos(a) * 1.3; if (I.hitAt(gx, gz, 0, 0.2, false) || !G.los(p.x, p.z, gx, gz)) { gx = p.x; gz = p.z; } u.path = G.path(u.x, u.z, gx, gz, true) || []; if (hyp(u.x - u.sx, u.z - u.sz) < 0.25) { if (++u.stk > 3) { I.loose(u, 0.2, false); } if (u.stk > 9 && d > 9 && u.b.g.visible && !onScreen(u)) { const q = back(p); if (q) { u.x = q.x; u.z = q.z; u.stk = 0; } } } else u.stk = 0; u.sx = u.x; u.sz = u.z; }
      while (u.path.length > 1 && hyp(u.path[0].x - u.x, u.path[0].z - u.z) < 0.4) u.path.shift(); const q = u.path[0]; const D0 = q && G.doorAt(q.x, q.z); if (!q || (D0 && shut(D0))) { halt(u, dt); yieldTo(u, dt); return; } goTo(u, q.x, q.z, d > 6 ? u.D.run : Math.max(u.D.sp, u.k === 'dog' ? 2.6 : 0), dt); noise(u, dt); return;
    }
    if (yieldTo(u, dt)) return; halt(u, dt); if (!u.post) { u.lie = u.still > 1.6 && u.att !== 'shield'; if (u.att === 'shield') turnTo(u, p.ang, 1.6, dt); }
  }
  const onScreen = (u) => { v1.set(u.x, 0.5, u.z).project(X.camera()); return v1.z < 1 && Math.abs(v1.x) < 1.1 && Math.abs(v1.y) < 1.1; }, back = (p) => { for (let i = 0; i < 12; i++) { const a = p.ang + PI + (i & 1 ? 1 : -1) * Math.ceil(i / 2) * 0.4, x = p.x + Math.sin(a) * 1.8, z = p.z + Math.cos(a) * 1.8; if (!I.hitAt(x, z, 0, 0.24, false) && G.los(p.x, p.z, x, z)) return { x, z }; } return null; };
  // 사람이 지나가려 하면 옆으로 비켜 선다. 사람은 로봇에 막히지 않으므로 갇히는 일이 없다
  function yieldTo(u, dt) {
    let bx = 0, bz = 0, n = 0; for (const m of S.blues) { if (m.down || !(m.moving || hyp(m.x - u.x, m.z - u.z) < 0.4)) continue; const dx = u.x - m.x, dz = u.z - m.z, d = hyp(dx, dz); if (d > 0.72 || d < 1e-3) continue; bx += dx / d; bz += dz / d; n++; } if (!n) return false; u.lie = false; const l = hyp(bx, bz) || 1, w = [0, 0.8, -0.8, 1.6, -1.6].map((a) => { const c = Math.cos(a), s = Math.sin(a); return [(bx * c - bz * s) / l, (bx * s + bz * c) / l]; }).find(([x, z]) => !I.hitAt(u.x + x * 0.3, u.z + z * 0.3, 0, 0.2, false)); if (!w) return false; walk(u, w[0] * 1.3, w[1] * 1.3, dt); return true;
  }

  // ───────── 대원에게 맡기기 ─────────
  // 문이나 아직 안 들어간 방을 겨누면: 로봇이 먼저 들어가 문에서 비켜 안쪽에 멈추고, 이어서 대원들이 돌입한다
  const thru = (f) => { T.thru = 1; try { return f(); } finally { T.thru = 0; } };
  T.botJob = (k, m, g) => { const u = T.list.find((q) => q.k === k && q.mode !== 'dead' && !q.by); return { u, att: u ? u.att : k === 'dog' ? att : 'gun' }; };
  function spot(D, ux, uz, room) { const cx = D.x + 0.5, cz = D.z + 0.5; let b = null, bs = 1e9; for (const c of room.cells) { const x = c.x + 0.5, z = c.z + 0.5, dep = (x - cx) * ux + (z - cz) * uz, lat = Math.abs((x - cx) * uz - (z - cz) * ux); if (dep < 1.4 || dep > 4 || lat > 1.7 || I.hitAt(x, z, 0, 0.3, false) || !G.los(cx + ux * 0.6, cz + uz * 0.6, x, z)) continue; const s = Math.abs(dep - 2.1) + lat * 0.7; if (s < bs) { bs = s; b = { x, z }; } } return b; }
  function plan(u, j, route) {
    const g = j.g, Q = []; let rm = G.roomAt(g.x, g.z), D = null; const r = thru(() => route(u.x, u.z, 0, false, (x, z) => hyp(x - g.x, z - g.z) < (g.d ? 0.6 : 0.75), g.x, g.z)); u.miss = r.miss; let L = r.L;
    if (g.d) { D = g.d; const s = X.sides(D, u); rm = s.farRoom; } else if (rm && !rm.outdoor && !rm.corridor && G.roomAt(u.x, u.z) !== rm) { let q = u; for (const p of L) { const d = G.doors.find((o) => o.rooms.includes(rm.id) && !o.free && seg(q, p, o.x + 0.5, o.z + 0.5) < 0.45); if (d) D = d; q = p; } }
    if (D && rm && !rm.outdoor && !rm.corridor) { const s = X.sides(D, D === g.d ? u : { x: 2 * D.x + 1 - rm.cx, z: 2 * D.z + 1 - rm.cz }), nx = s.near.x - D.x, nz = s.near.z - D.z, sp = spot(D, -nx, -nz, rm), cx = D.x + 0.5, cz = D.z + 0.5; if (sp) { const r1 = thru(() => route(u.x, u.z, 0, false, (x, z) => hyp(x - cx - nx * 0.95, z - cz - nz * 0.95) < 0.4, cx + nx, cz + nz)); for (const q of r1.L) Q.push({ op: 'go', x: q.x, z: q.z }); Q.push({ op: 'go', x: cx + nx * 0.95, z: cz + nz * 0.95 }); j.ent = !rm.cleared && !rm.calm; j.rm = rm; if (j.ent) { D.pk = 1; j.pkD = D; } if (shut(D)) Q.push({ op: 'door', d: D }); if (u.att === 'flash' && T.fl > 0 && !rm.cleared) Q.push({ op: 'flash', x: sp.x - nx * 1.1, z: sp.z - nz * 1.1 }); Q.push({ op: 'go', x: cx, z: cz, in: 1 }, { op: 'go', x: sp.x, z: sp.z, in: 1 }, { op: 'set', a: Math.atan2(-nx, -nz), rm, D, t: j.ent ? 14 : 4 }); return Q; } }
    for (const q of L) Q.push({ op: 'go', x: q.x, z: q.z }); const e = L[L.length - 1] || u; Q.push({ op: 'set', a: Math.atan2(g.x - e.x, g.z - e.z) || u.hull, t: u.k === 'ugv' ? 22 : 5 }); return Q;
  }
  const seg = (a, b, x, z) => { const dx = b.x - a.x, dz = b.z - a.z, l = dx * dx + dz * dz || 1, t = clamp(((x - a.x) * dx + (z - a.z) * dz) / l, 0, 1); return hyp(a.x + dx * t - x, a.z + dz * t - z); };
  function send(j, own, route) { // 조종 자세를 잡은 대원이 부른다
    let u = j.u0 && T.list.includes(j.u0) && j.u0.mode !== 'dead' ? j.u0 : null; const m = j.m; if (!u) { const q = I.seat(m, Math.atan2(j.g.x - m.x, j.g.z - m.z), 0); u = I.add(j.k, q.x, 0, q.z, Math.atan2(j.g.x - m.x, j.g.z - m.z)); } u.fol = 0; u.lie = false; u.post = 1; u.path = null; u.rep = 0; u.cf = null; own(u, j); u.mode = 'auto'; u.q = plan(u, j, route); T.say(m.call, u.k === 'dog' ? (j.ent ? '삽사리 먼저 들어간다.' : '삽사리 나간다.') : '무장 로봇 나간다. 확인하고 쏜다.', 1); if (u.miss) T.say(m.call, '길이 막혔다. 앞까지만 간다.', 2);
  }
  function auto(u, dt, H) { // H: { close, done } — 배터리와 신호는 부르는 쪽에서 본다
    const j = u.j, m = u.by, Q = u.q || []; u.cd -= dt; if (u.tum > 0) { halt(u, dt); return; } if (u.k === 'ugv') guard(u, dt); let o = Q[0]; if (!o) { free(u, H); return; } u.lie = false;
    if (o.op === 'go') { const d = hyp(o.x - u.x, o.z - u.z), D = nextDoor(u, o); if (D && !(o.d0 > 2)) { o.d0 = (o.d0 || 0) + 1; Q.unshift({ op: 'door', d: D }); return; } if (d < (Q.length > 1 && Q[1].op === 'go' ? 0.3 : 0.12)) { Q.shift(); return; } const h = goTo(u, o.x, o.z, u.k === 'dog' ? (o.in ? 2.7 : 2.3) : u.D.sp, dt); noise(u, dt); o.t = (o.t || 0) + dt; o.st = u.sp < 0.15 ? (o.st || 0) + dt : 0; if (o.st > 1.1) { o.st = 0; o.n = (o.n || 0) + 1; I.loose(u, 0.2, false); if (o.n > 2) Q.shift(); } }
    else if (o.op === 'door') { const d = o.d; halt(u, dt); if (d.open || d.gone) { Q.shift(); return; } if (u.att === 'arm') { if (!u.wk) grab(u, d); turnTo(u, u.wk.a, 3, dt); work(u, dt); } else { const a = X.sides(d, u); turnTo(u, Math.atan2(d.x + 0.5 - u.x, d.z + 0.5 - u.z), 3, dt); if (d.locked) { T.say(m.call, '잠긴 문이다. 로봇이 못 연다.', 3); u.q = []; return; } const by = S.mates.concat(P()).find((q) => !q.down && hyp(q.x - d.x - 0.5, q.z - d.z - 0.5) < 1.6 && q !== m); o.w = (o.w || 0) + dt; if (by && o.w > 0.4 && !o.g) { o.g = o.w; X.gest(by, 'push'); } if (o.g && o.w > o.g + 0.4) X.openDoor(d); else if (!by && o.w > 1.2) { const c = S.mates.filter((q) => !q.down && !q.fly && !q.target).sort((p, q) => hyp(p.x - d.x, p.z - d.z) - hyp(q.x - d.x, q.z - d.z))[0]; if (c) { c.goal = side(d, a, c); c.fast = true; c.tst = '문 열기'; } if (o.w > 9) { T.say(m.call, '문을 열어 줄 사람이 없다.', 2); u.q = []; } } } }
    else if (o.op === 'flash') { halt(u, dt); const a = Math.atan2(o.x - u.x, o.z - u.z); u.aim[0] = a; u.aim[1] = 0.3; turnTo(u, a, 3.4, dt); o.w = (o.w || 0) + dt; if (!o.on && o.w > 0.55) { u.cd = 0; o.on = 1; T.say(m.call, '섬광 들어간다!', 3); launch(u, a, hyp(o.x - u.x, o.z - u.z), () => { o.b = S.time; }); for (const q of S.blues) q.brace = S.time + 1.6; S.pBrace = S.time + 1.6; } if ((o.b && S.time > o.b + 0.15) || o.w > 3) Q.shift(); }
    else if (o.op === 'set') { halt(u, dt); const e = foe(u, 14), k = o.rm && T.where(o.rm), a = u.k === 'ugv' ? o.a : e ? Math.atan2(e.x - u.x, e.z - u.z) : k ? Math.atan2(k.x - u.x, k.z - u.z) : o.a; turnTo(u, a, 2.6, dt); u.pitch += (0.02 - u.pitch) * ease(3, dt); o.w = (o.w || 0) + dt; if (j.ent && !j.go && o.w > 0.5) { j.go = 1; const q = S.squad, p = P(); if (q.mode !== 'entry' && q.ex == null && hyp(p.x - o.D.x, p.z - o.D.z) < 15 && !p.down) { X.enter(o.rm, o.D, 0.2, q); } } if (j.go && o.w > 3 && S.squad.mode !== 'entry') o.w = 99; if (o.w > o.t) Q.shift(); }
  }
  const side = (d, sd, u) => { const L = [1, -1].map((s) => ({ x: sd.near.x + 0.5 + (d.ns ? s : 0) * 0.95, z: sd.near.z + 0.5 + (d.ns ? 0 : s) * 0.95 })).filter((q) => G.free(Math.floor(q.x), Math.floor(q.z))).sort((a, b) => hyp(a.x - u.x, a.z - u.z) - hyp(b.x - u.x, b.z - u.z)); return L[0] || { x: sd.near.x + 0.5, z: sd.near.z + 0.5 }; };
  function nextDoor(u, o) { const l = hyp(o.x - u.x, o.z - u.z) || 1, x = u.x + (o.x - u.x) / l * Math.min(l, 0.75), z = u.z + (o.z - u.z) / l * Math.min(l, 0.75), d = G.doorAt(x, z); return d && shut(d) ? d : null; }
  function free(u, H) { const j = u.j; if (!u.rep) { u.rep = 1; if (!(j.go && j.rm.cleared)) H.report(u); } H.close(u); u.by = null; u.mode = 'idle'; u.q = null; u.post = 1; H.done(j); }
  const foe = (u, R) => { let b = null, bd = R; for (const e of I.foes()) { const d = hyp(e.x - u.x, e.z - u.z); if (d < bd && I.see(u.x, 0.6, u.z, e.x, 1.1, e.z)) { bd = d; b = e; } } return b; };
  // 무장 로봇의 감시: 보이는 표적을 겨누고, 조종하는 대원이 확인한 다음에만 짧게 끊어 쏜다
  function guard(u, dt) {
    if ((u.gt = (u.gt || 0) - dt) <= 0) { u.gt = 0.14; const e = foe(u, 24); if (e !== u.tg) { u.tg = e; u.cf = e ? S.time + (e.zed ? 0.35 : 1.05) : 0; u.bu = 0; if (e && !e.zed && S.time > (u.sT || 0)) { u.sT = S.time + 7; T.say(u.by.call, '무장 확인. 쏜다.', 2); } } }
    const e = u.tg; if (!e || !e.alive) { u.tg = null; u.aim[0] = u.hull; u.aim[1] = 0; u.yaw = u.aim[0]; return; } const a = Math.atan2(e.x - u.x, e.z - u.z); u.aim[0] = a; u.aim[1] = Math.atan2(0.45, Math.max(1, hyp(e.x - u.x, e.z - u.z))); u.yaw = a; if (u.am <= 0) { if (!u.emp) { u.emp = 1; T.say(u.by.call, '로봇 탄 떨어졌다.', 2); } return; } if (S.time < u.cf || Math.abs(wrap(a - u.b.r.ty)) > 0.04) return;
    if (u.bu > 0) { if (u.cd <= 0) { if (fire(u, u.by, false)) u.bu--; else { u.bu = 0; u.pz = S.time + 0.5; if (S.time > (u.fT || 0)) { u.fT = S.time + 5; T.say(u.by.call, `사선에 ${foul(u, u.b.r.ty) || '사람'}. 안 쏜다.`, 3); } } if (!u.bu) u.pz = S.time + rnd(0.45, 0.8); } } else if (S.time > (u.pz || 0)) u.bu = e.zed ? 4 : 3;
  }

  // ───────── 한 박자 ─────────
  function step(u, dt, H) {
    if (u.tum > 0) u.tum -= dt; if (u.mode === 'dead') dead(u, dt); else if (u.mode === 'auto') T.auto(u, dt); else if (u.mode === 'air') u.mode = 'idle'; else if (u.mode === 'idle') idle(u, dt); if (u.mode !== 'dead') { lured(u); if (u.mode !== 'ctl' && u.k === 'dog') u.yaw = u.hull; u.sit = u.k === 'dog' && u.lie; }
  }
  function pose(u, dt) {
    const r = u.b.r, st = u.st || (u.st = {}), D = u.mode === 'dead'; st.x = u.x; st.z = u.z; st.yaw = u.hull; st.pose = D ? 'dead' : u.tum > 0 ? 'down' : u.lie ? 'lie' : 'stand'; st.plant = u.still > 0.22 && !u.lie; st.aim = u.k === 'ugv' || u.att === 'flash' ? u.aim : null; st.reach = u.wk && u.wk.t < u.wk.T ? u.wk.at : null; st.twist = u.wk && u.wk.t > 0.85 ? Math.sin((u.wk.t - 0.85) * 5) * 0.6 : 0; st.nod = T.ctl === u ? clamp(-u.pitch * 0.25, -0.12, 0.12) : 0; r.update(S.paused ? 0 : dt, st); u.b.g.visible = true; u.b.ring.visible = !D && !T.ctl && !T.fin; if (r.B.shield && u.sh > 0 === (r.B.shield.scale.x < 0.5)) r.B.shield.scale.setScalar(u.sh > 0 ? 1 : 0.0001);
  }
  function sound(u, LV) { const mv = u.mode === 'dead' ? 0 : Math.min(1, u.sp || 0), own = T.ctl === u, h = own ? null : X.hear(u.x, u.z), v = u.k === 'ugv' ? mv * (own ? 0.34 : 0.4 * Math.max(0, 1 - h.d / 16)) : (mv ? 0.35 + 0.65 * mv : 0) * (own ? 0.16 : 0.2 * Math.max(0, 1 - h.d / 9)), o = LV[u.k]; if (!v || (o && o[0] >= v)) return; LV[u.k] = [v, 0.88 + (u.sp || 0) * (u.k === 'ugv' ? 0.14 : 0.05)]; }
  // 조종 화면: 머리(포탑) 카메라. 방탄판을 달면 판 바깥에 붙은 카메라로 본다
  function view(u, c, dt, F) {
    const r = u.b.r, e = ease(14, dt), s = Math.sin(u.hull), k = Math.cos(u.hull); u.b.g.updateMatrixWorld(true); if (u.k === 'ugv') r.head(v0); else if (u.att === 'shield' && u.sh > 0) v0.set(u.x + s * 0.7, 0.8, u.z + k * 0.7); else r.head(v0); const y = v0.y; u.vh = u.vh == null || Math.abs(u.vh - y) > 0.35 ? y : u.vh + (y - u.vh) * e; const t = S.time, m = Math.min(1, (u.sp || 0) / 2), yaw = u.k === 'ugv' ? r.ty : u.by ? u.hull : u.yaw, pit = (u.k === 'ugv' ? r.tp : u.pitch) + Math.sin(t * 13) * 0.004 * m; u.rl = u.tum > 0 || u.mode === 'dead' ? 1.1 * r.fall * r.side : Math.sin(t * 6.5) * 0.007 * m; c.position.set(v0.x, Math.max(0.12, u.vh), v0.z); E.set(pit, yaw + PI, u.rl); c.quaternion.setFromEuler(E); F.aim(c, 1); c.updateMatrixWorld(true); u.seenC = 1;
  }
  const tele = (u, o) => { o.pitch = u.pitch; o.roll = u.rl || 0; o.ir = u.alt2; o.aux = u.k === 'ugv' ? `탄 ${u.am}` : u.att === 'flash' ? `섬광탄 ${T.fl}` : u.att === 'shield' ? `방탄판 ${Math.round(u.sh / u.D.sh * 100)}%` : '문 여는 팔'; o.hull = Math.round(clamp(u.hp / u.D.hp, 0, 1) * 100); o.gun = u.k === 'ugv' ? (u.lock > S.time ? 2 : 1) : 0; if (u.k === 'ugv') o.off = wrap(u.hull - u.yaw); return o; };
  // 회수: 로봇은 커서를 대고 F 를 눌러야 줍는다(곁을 따라다니므로 다른 F 동작을 막지 않게)
  const pickable = () => { const p = P(); return p.down ? null : T.list.find((u) => u.D.bot && (u.mode === 'idle' || u.mode === 'dead') && hyp(u.x - p.x, u.z - p.z) < 1.9 && hyp(u.x - S.aim.x, u.z - S.aim.z) < 0.75 && G.los(u.x, u.z, p.x, p.z)); };
  T.salvage = (u, drop) => { const k = u.k; drop(u); if (S.mission.world && S.fd && S.fd.tset) S.fd.tset(k + 'x', S.fd.tcount(k + 'x') + 1); X.gest(P(), 'grab'); sfx.pick({ k }, 0.4); hud.banner('', S.mission.world ? `${u.D.n} 잔해 회수 — 은신처 상점에서 수리` : `${u.D.n} 잔해 회수`); };
  T.botReset = () => { T.hpk = {}; T.shk = null; T.fl = 3; T.am = TECH.ugv.ammo; };
  T.bdbg = { body, init, walk, goTo, plan, hurt, kill, foul, fire, launch, grab, ready, got, act, thru };
  return { shapes, body, init, drive, trigger, send, auto, step, pose, sound, view, tele, no, pickable, warm: ready, stow: (u) => { T.hpk[u.k] = u.hp; } };
}
import { share } from './mem_free.js'; share(() => [RG, RM]); /* 한 번 만들어 계속 쓰는 것(판이 끝나도 풀지 않는다) */
