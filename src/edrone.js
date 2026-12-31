// 적 드론: 정찰형(위에서 비추고 적을 부른다)과 자폭형(소리·경고음·붉은 등으로 충분히 알린 뒤 들이받는다).
//  소리로 먼저 알 수 있고, 자폭형은 겨눈 뒤 2.3초 동안 멈춰 서서 경고음을 낸다. 벽·문·엄폐물 뒤로 숨으면 겨눔이 풀리거나 거기에 부딪혀 터진다.
//  모델과 소리는 나타나기 직전에만 불러오고, 한 대도 없으면 아무 계산도 하지 않는다.
import * as THREE from 'three';
import { sfx, techAt } from './audio.js';
import { hud } from './ui.js';
const PI = Math.PI, hyp = Math.hypot, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), rnd = (a, b) => a + Math.random() * (b - a);
export const EDR = {
  espy: { n: '적 정찰 드론', hp: 95, sp: 6.5, bat: 150, ear: 30, r: 0.34 },
  ekam: { n: '적 자폭 드론', hp: 45, sp: 6, bat: 95, ear: 28, r: 0.26, lock: 2.3, blast: 2.8, dmg: 62 },
};
export const ED_SND = ['ed-spy', 'ed-kam', 'ed-dive', 'ed-fall', 'ed-warn', 'ed-lamp'];
const DIR = ['남', '남동', '동', '북동', '북', '북서', '서', '남서'];
let beamT = null; function glowTex() { if (beamT) return beamT; const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 4, 64, 64, 63); g.addColorStop(0, 'rgba(255,250,235,.85)'); g.addColorStop(0.62, 'rgba(255,247,228,.55)'); g.addColorStop(0.8, 'rgba(255,246,226,.2)'); g.addColorStop(1, 'rgba(255,246,226,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); beamT = new THREE.CanvasTexture(c); beamT.colorSpace = THREE.SRGBColorSpace; return beamT; }

let dotT = null; function dotTex() { if (dotT) return dotT; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 31); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.14, 'rgba(255,220,210,.85)'); g.addColorStop(0.4, 'rgba(255,190,180,.2)'); g.addColorStop(1, 'rgba(255,180,170,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); dotT = new THREE.CanvasTexture(c); dotT.colorSpace = THREE.SRGBColorSpace; return dotT; }
export function makeEnemyDrones(T, X, I) {
  const { S, G, scene } = X, { hitAt, covered, see, step, body, extra, skill, compile } = I, town = !!S.town, P = () => S.player, E = { list: [], n: 0, aimD: null }, Q = [], pool = { espy: [], ekam: [] }, rdy = {}, up = [];
  const EN = S.mission.edr || (S.mission.hard && { terminal: 2, device: 1 }[S.mission.id.replace('_h', '')]) || 0; // 하드 난이도 후반 작전에는 자폭형이 뒤따라 들어온다
  let uid = 0, sayT = -99, lockT = -99, dir = null;
  const dirN = (x, z) => DIR[Math.round(((Math.atan2(x - P().x, z - P().z) + PI * 2) % (PI * 2)) / (PI / 4)) % 8];
  const mate = () => S.mates.filter((m) => m.alive && !m.down).sort((a, b) => hyp(a.x - P().x, a.z - P().z) - hyp(b.x - P().x, b.z - P().z))[0], say = (t, pri = 2) => { const m = mate(); if (m) T.say(m.call, t, pri); else hud.banner('', t); };
  const los = (u, b) => (town ? !(covered(b.x, b.z) && u.y > 1.4) && see(u.x, u.y, u.z, b.x, b.pr ? 0.35 : 1.1, b.z) : G.los(u.x, u.z, b.x, b.z));

  // ───────── 미리 준비: 모델·소리·셰이더·그림·꼭짓점을 여러 화면에 나눠 올린다 ─────────
  const cmp = new Set(), nap = (t) => new Promise((r) => setTimeout(r, t)); let line = Promise.resolve();
  E.warm = (L = ['espy', 'ekam']) => Promise.all(L.map((k) => rdy[k] || (rdy[k] = line = line.then(() => extra(k, ED_SND, 1)).then(async () => { for (let i = 0; i < 2; i++) { if (T.off) return; const o = mk(k); const seen = new Set(); for (const g of o.L) { const mt = [].concat(g.material)[0], key = mt.type + mt.name + mt.transparent + !!mt.emissiveMap + !!mt.normalMap + !!mt.map + mt.side + mt.blending + g.isSprite + mt.vertexColors; if (seen.has(key) || cmp.has(key)) continue; seen.add(key); cmp.add(key); await compile(g); await nap(90); if (T.off) return; } if (T.off) return; pool[k].push(o.b); up.push(o); await new Promise((r) => setTimeout(r, 60)); } }))));
  function mk(k) {
    const b = body(k), L = []; b.kind = k; b.lamp = []; b.glass = null; b.g.traverse((o) => { if (!o.isMesh) return; for (const m of [].concat(o.material)) if (m.name === 'lamp' && !b.lamp.includes(m)) { const q = m.clone(); q.name = 'lampx'; q.emissive = new THREE.Color(0xff2a14); q.emissiveIntensity = 0; o.material = q; b.lamp.push(q); } else if (m.emissive && !m.userData.lit) { m.userData.lit = 1; m.emissive.copy(m.color); m.emissiveMap = m.map; m.emissiveIntensity = 0.05; } if ([].concat(o.material)[0].name === 'beam') { const m = o.material; const q = m.clone(); q.name = 'beamx'; q.emissive = new THREE.Color(0xfff2d8); q.emissiveIntensity = 0; o.material = q; b.glass = q; } L.push(o); });
    if (k === 'espy') { // 탐조등: 옅은 빛기둥과 바닥의 빛 자리. 조명을 새로 만들지 않아 멈칫하지 않는다
      const cg = new THREE.ConeGeometry(1, 1, 40, 6, true).translate(0, -0.5, 0), cp = cg.attributes.position, cc = new Float32Array(cp.count * 3); for (let i = 0; i < cp.count; i++) cc.fill(Math.pow(1 + cp.getY(i), 1.4) + 0.12, i * 3, i * 3 + 3); cg.setAttribute('color', new THREE.BufferAttribute(cc, 3)); const cone = new THREE.Mesh(cg, new THREE.MeshBasicMaterial({ color: 0xfff0d2, vertexColors: true, transparent: true, opacity: 0.045, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })), spot = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ map: glowTex(), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); cone.renderOrder = 8; spot.renderOrder = 6; b.cone = cone; b.spot = spot; scene.add(cone, spot); L.push(cone, spot);
    } else { const r = new THREE.Mesh(new THREE.RingGeometry(0.975, 1, 72).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: 0xff4a30, transparent: true, opacity: 0, depthWrite: false, depthTest: false })); r.renderOrder = 29; b.ring = r; scene.add(r); L.push(r); }
    b.dots = []; for (const r of k === 'espy' ? [0, 2, 3, 5] : [0, 1]) { const q = b.g.getObjectByName('rotor' + r), s = new THREE.Sprite(b.dotM || (b.dotM = new THREE.SpriteMaterial({ map: dotTex(), color: 0xff3a20, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }))); if (!q) continue; s.position.copy(q.position); s.position.y += k === 'espy' ? 0.075 : 0.06; s.scale.setScalar(k === 'espy' ? 0.2 : 0.17); q.parent.add(s); L.push(s); }
    b.g.position.y = -60; for (const q of [b.cone, b.spot, b.ring]) if (q) q.position.y = -60; scene.add(b.g); for (const o of L) { o.visible = false; o.frustumCulled = false; } return { b, L, i: 0 };
  }
  function upload() { const o = up[0]; for (let j = 1; j <= 3; j++) if (o.i - j >= 0 && o.L[o.i - j]) o.L[o.i - j].visible = false; for (let j = 0; j < 3 && o.i < o.L.length; j++) o.L[o.i++].visible = true; if (o.i >= o.L.length && o.done) { for (const m of o.L) { m.frustumCulled = true; m.visible = m !== o.b.cone && m !== o.b.spot && m !== o.b.ring; } o.b.g.visible = false; o.b.ok = 1; up.shift(); } else if (o.i >= o.L.length) o.done = 1; }

  // ───────── 나타나기와 사라지기 ─────────
  E.spawn = (k, x, z, o = {}) => { if (E.list.length + Q.length >= 4) return false; E.warm([k]); Q.push({ k, x, z, o }); E.n = E.list.length + Q.length; return true; };
  function born(q) {
    const b = pool[q.k].find((c) => c.ok && !c.use); if (!b) return false; const D = EDR[q.k], o = q.o, y = o.y ?? (town ? 6 : 1.75); b.use = 1; b.g.visible = false; const u = { k: q.k, D, id: 'ed' + (uid++ % 8), x: q.x, y, z: q.z, yaw: Math.atan2(P().x - q.x, P().z - q.z), vx: 0, vy: 0, vz: 0, roll: 0, hp: D.hp, st: 'fly', t: 0, hx: o.hx ?? q.x, hz: o.hz ?? q.z, bat: o.bat || D.bat, by: o.by || null, tag: o.tag, b, det: 0, jam: 0, cd: 1.5, lost: 9, orb: Math.random() * 6, out: { x: q.x, z: q.z }, kx: null };
    u.px = { x: u.x, z: u.z, alive: true, team: 'drone', state: 'engage', r: 0.3, hp: 1, drone: u, stun: 0 }; E.list.push(u); return true;
  }
  function gone(u) { u.px.alive = false; u.st = 'gone'; const b = u.b; b.g.visible = false; b.use = 0; for (const q of [b.cone, b.spot, b.ring]) if (q) q.visible = false; for (const m of b.lamp) m.emissiveIntensity = 0; techAt(u.id, null, 0); const i = E.list.indexOf(u); if (i >= 0) E.list.splice(i, 1); E.n = E.list.length + Q.length; if (E.aimD === u) E.aimD = null; for (const m of S.mates) if (m.target === u.px) m.target = null; }
  E.clear = () => { Q.length = 0; for (const u of E.list.slice()) gone(u); E.n = 0; };
  E.dispose = () => { E.clear(); };
  E.drop = (tag) => { let n = 0; for (const u of E.list) if (u.tag === tag && u.st !== 'dead') { fallDown(u, 1); n++; } for (let i = Q.length - 1; i >= 0; i--) if (Q[i].o.tag === tag) Q.splice(i, 1); return n; }; // 조종사를 잡으면 모두 떨어진다
  E.leave = (tag) => { for (const u of E.list) if ((!tag || u.tag === tag) && u.st !== 'dead') u.st = 'leave'; };

  // ───────── 맞히기 ─────────
  function snd(n, u, v = 0.6, r = 1) { const h = X.hear(u.x, u.z); sfx.any(['t:' + n], v * Math.max(0.05, 1 - hyp(h.d, u.y) / 30), r, { pan: h.pan, rev: 0.2, lp: h.los || u.y > 2 ? 0 : 1300 }); }
  function hurt(u, d, by) {
    if (u.st === 'dead') return; u.hp -= d; u.hitT = S.time; S.FX.gun.wall(u.x, u.y + 0.05, u.z, 0, 0, true); if (by && by.isPlayer) hud.hitmark(0, 0, u.hp <= 0, 0); if (S.time - (u.piT || -9) > 0.05) { u.piT = S.time; sfx.impact(0.4, 'metal', X.hear(u.x, u.z)); } u.roll += rnd(-0.3, 0.3); u.vx += rnd(-1, 1); u.vz += rnd(-1, 1);
    if (u.hp > 0) { if (u.st === 'fly' && u.k === 'espy') { u.kx = P().x; u.kz = P().z; } return; }
    if (u.k === 'ekam' && !S.blues.some((b) => !b.down && hyp(b.x - u.x, b.z - u.z) < 3.4)) boom(u); else fallDown(u); if (by) { say(`${u.k === 'espy' ? '정찰' : '자폭'} 드론 격추.`, 1); if (S.fd && S.fd.onDrone) S.fd.onDrone(u); }
  }
  function fallDown(u, soft) { if (u.st === 'dead') return; u.px.alive = false; u.st = 'dead'; u.t = 0; u.soft = soft; u.vy = soft ? -0.6 : 0.4; snd('ed-fall', u, 0.7); techAt(u.id, null, 0); u.over = town && covered(u.x, u.z) && u.y > 1.5; }
  // 총알: 낮게 날면 몸에 맞듯이, 높이 날면 그 드론을 겨눈 사람의 탄만 닿는다. 산탄은 넓게 퍼져 잘 맞는다
  E.hit = (u, dx, dz, bt, w, k) => {
    let B = null, t0 = 1e9, sky = null; for (const d of E.list) { if (d.st === 'dead') continue; const px = d.x - u.x, pz = d.z - u.z, t = px * dx + pz * dz, hi = d.y > 2.1; if (hi && covered(u.x, u.z)) continue; /* 지붕 아래에서는 높이 뜬 드론을 못 맞힌다 */ const tg = u.isPlayer ? E.aimD === d : u.target === d.px; if (hi && tg) sky = d; if (t < 0.3 || t > w.range || t > t0 || (hi ? !tg : t > bt)) continue; if (Math.abs(px * dz - pz * dx) < (w.pellets ? d.D.r + 0.1 : tg ? 0.15 : 0.1)) { B = d; t0 = t; } }
    const q = B || sky; if (!q) return false; const l = B ? t0 : hyp(q.x - u.x, q.z - u.z) * 1.6; S.FX.gun.tracer(u.x + dx * 0.9, 1.35, u.z + dz * 0.9, u.x + dx * l, B ? q.y : q.y * 1.5, u.z + dz * l, k % 3 === 0); if (B) hurt(B, w.dmg * (w.pellets ? 1.15 : 0.6) * (u.isPlayer ? 1 : 0.4), u); return true;
  };
  // 커서가 드론 그림에 닿으면 조준을 그 드론에 맞춘다(높이 떠 있어 바닥 조준점과 어긋나기 때문)
  const _v = new THREE.Vector3(); E.snap = (mx, my) => { let b = null, bd = 1e9; const rf = covered(P().x, P().z); if (!T.ctl && !P().down) for (const d of E.list) { if (d.st === 'dead' || !d.b.g.visible || (rf && d.y > 2.1)) continue; _v.set(d.x, d.y, d.z).project(X.camera()); if (_v.z >= 1) continue; const q = hyp((_v.x + 1) / 2 * innerWidth - mx, (1 - _v.y) / 2 * innerHeight - my) / (innerHeight / 900); if (q < (P().w.pellets ? 62 : 40) && q < bd) { bd = q; b = d; } } E.aimD = b; if (b) { const t = hyp(b.x - P().x, b.z - P().z) / 60; S.aim.x = b.x + b.vx * t; S.aim.z = b.z + b.vz * t; } return b; };
  E.pick = (m, best, bd) => { if (best && bd < 9) return best; let b = null, q = best ? bd * 0.7 : 14; for (const d of E.list) { if (d.st === 'dead' || d.st === 'leave' || (S.hf && !d.hot && d.st !== 'lock')) continue; const l = hyp(d.x - m.x, d.z - m.z) * (d.st === 'lock' || d.st === 'dive' ? 0.5 : 1); if (l < q && (d.y > 2.1 ? !covered(m.x, m.z) : G.los(m.x, m.z, d.x, d.z))) { q = l; b = d; } } if (!b) return best; if (m.target !== b.px) { S.contactT = S.time; if (!b.sT) b.sT = S.time + rnd(0.7, 1.3); } if (S.time < b.sT) return best; return b.px; };
  E.bang = (x, z) => { for (const u of E.list) if (u.st !== 'dead' && hyp(u.x - x, u.z - z) < 8) { u.blind = S.time + 3.6; if (u.st === 'lock' || u.st === 'dive') { if (u.st === 'dive') u.nohome = 1; else { u.st = 'fly'; u.cd = 3; } } u.det = 0; } }; // 섬광과 연기에 눈이 먼다
  E.blast = (x, z, R, d) => { for (const u of E.list.slice()) { const l = hyp(u.x - x, u.z - z, u.y > 2 ? u.y - 1.2 : 0); if (u.st !== 'dead' && !u.bm && l < R) hurt(u, d * (1 - 0.6 * l / R), null); } };
  // 전파 방해: 겨누고 있는 동안 게이지가 차고, 다 차면 정찰형은 내려앉고 자폭형은 불발로 떨어진다
  E.jam = (p, a, dt, rg, ac, k) => { let b = null, bd = 1e9; for (const u of E.list) { if (u.st === 'dead') continue; const d = hyp(u.x - p.x, u.z - p.z), w = Math.abs(wrap(Math.atan2(u.x - p.x, u.z - p.z) - a)); if (d > rg || w > ac + 0.35 / Math.max(1, d) || (u.y < 2 ? !G.los(p.x, p.z, u.x, u.z) : covered(p.x, p.z))) continue; if (d + w * 12 < bd) { bd = d + w * 12; b = u; } } if (!b) return null; b.jT = S.time; if (b.st === 'lock') { b.st = 'fly'; b.cd = 1.6; } if (b.st === 'dive') b.nohome = 1; if ((b.jam += dt * k) >= 1) { fallDown(b, b.k === 'espy' ? 2 : 1); b.jd = 1; if (S.fd && S.fd.onDrone) S.fd.onDrone(b); } return b; };
  function boom(u, hx, hz) {
    const x = u.x, z = u.z, p = P(), R = u.D.blast; u.bm = 1; const src = { x, z, call: '', kills: 0, isPlayer: false }; for (const d of G.doors) if (!d.gone && !d.open && !d.free && !d.home && hyp(d.x + 0.5 - (hx ?? x), d.z + 0.5 - (hz ?? z)) < 1.5 && !(S.z && S.z.safe && S.z.safe.has(d.id))) { X.destroyDoor(d, false); d.brT = S.time + 25; }
    if (u.y < 2.4) { X.blast(x, z, 0xffc27a, 1.6); X.decal(x, z, 0x0c0b0a, 1.2); } else { S.FX.gun.wall(x, u.y, z, 0, 0, true); for (let i = 0; i < 7; i++) S.FX.puff(x + rnd(-0.4, 0.4), u.y + rnd(-0.3, 0.3), z + rnd(-0.4, 0.4), 0x2a2724, 1.3, 1.1); S.FX.gun.muzzle(_v.set(x, u.y, z), 0, 1, 0, 2.2, { big: true }); } sfx.boom(X.hear(x, z)); X.noise(x, z, 20, null);
    if (u.y < 2.4) { T.bblast(x, z, R, 140); if (S.z) for (const e of S.z.list.slice()) { const d = hyp(e.x - x, e.z - z) || 1; if (e.alive && d < R && G.los(x, z, e.x, e.z)) S.z.hurt(e, 150 * (1 - 0.6 * d / R), src, (e.x - x) / d, (e.z - z) / d, 2); }
      for (const e of S.units.slice()) { if (!e.alive || e.down) continue; const d = hyp(e.x - x, e.z - z); if (d > R || !G.los(x, z, e.x, e.z)) continue; e.hitA = Math.atan2(e.x - x, e.z - z); e.imp = 5; if (e.team === 'blue') { const l = d || 1, cov = e.cr && G.t[Math.floor(e.x + (x - e.x) / l * 0.8) + Math.floor(e.z + (z - e.z) / l * 0.8) * G.W] === 2; let q = u.D.dmg * (1 - 0.85 * d / R) * (cov ? 0.25 : e.pr ? 0.6 : 1); if (e.hp > e.maxHp * 0.3) q = Math.min(q, Math.max(0, e.hp - 6)); X.damage(e, q, src, 1); } else if (e.team === 'red') { e.stun = Math.max(e.stun, 1.6); X.damage(e, 80 * (1 - 0.6 * d / R), src, 1); } } }
    gone(u);
  }

  // ───────── 날기 ─────────
  const SZ = 0.18; function move(u, tx, ty, tz, sp, dt, ac = 2.6) { const dx = tx - u.x, dz = tz - u.z, l = hyp(dx, dz), v = Math.min(sp, l * 2.2), a = 1 - Math.exp(-dt * ac), jw = u.jT > S.time - 0.2 || u.blind > S.time ? 1 : 0; u.vx += ((l > 0.05 ? dx / l * v : 0) + (jw ? Math.sin(S.time * 9 + u.orb) * 1.6 : 0) - u.vx) * a; u.vz += ((l > 0.05 ? dz / l * v : 0) + (jw ? Math.cos(S.time * 7.3) * 1.6 : 0) - u.vz) * a; u.vy += (clamp((ty - u.y) * 2.2, -2.6, 2.6) - u.vy) * a; return step(u, dt, SZ, true); }
  const face = (u, x, z, dt, r = 4) => { const d = wrap(Math.atan2(x - u.x, z - u.z) - u.yaw); u.yaw = wrap(u.yaw + clamp(d, -r * dt, r * dt)); };
  function closed(u, w) { const d = G.doorAt(w.x, w.z); return d && !d.open && !d.gone; }
  // 사람을 쫓는다: 밖에서는 담장 위로, 건물 안에서는 열린 문을 따라 낮게. 닫힌 문은 지나가지 못한다
  function chase(u, t, dt) {
    const inn = !town || covered(t.x, t.z), low = town ? 1.08 : 1.75, cv = covered(u.x, u.z), here = !cv && G.free(Math.floor(u.x), Math.floor(u.z)); if (here) { u.out.x = u.x; u.out.z = u.z; }
    if (!inn) { if (cv && u.y < 1.5) return walk(u, u.out, low, dt); const d = hyp(t.x - u.x, t.z - u.z), k = d > 7.5 ? 1 : d < 5.5 ? -0.6 : 0; u.stk = 0; const l = d || 1; move(u, u.x + (t.x - u.x) / l * 4 * k + Math.cos(u.orb + S.time * 0.5) * 0.8, d > 13 ? 4.1 : 2.7, u.z + (t.z - u.z) / l * 4 * k + Math.sin(u.orb + S.time * 0.5) * 0.8, u.D.sp, dt); return; }
    if (town && u.y > 1.35) { move(u, u.out.x, here && hyp(u.vx, u.vz) < 1.6 ? low : 4.1, u.out.z, here ? 1.2 : 4, dt); return; } walk(u, t, low, dt);
  }
  function walk(u, t, y, dt) {
    if (!u.path || (u.pt -= dt) <= 0) { u.path = G.path(u.x, u.z, t.x, t.z, true) || []; u.pt = 0.9; } const L = u.path; while (L.length > 1 && hyp(L[0].x - u.x, L[0].z - u.z) < 0.4) L.shift(); const w = L[0]; if (!w || closed(u, w) || (L[1] && closed(u, L[1]) && hyp(w.x - u.x, w.z - u.z) < 0.5)) { u.stk = (u.stk || 0) + dt; move(u, u.x + Math.cos(S.time * 0.9 + u.orb) * 0.15, y, u.z + Math.sin(S.time * 0.9 + u.orb) * 0.15, 0.6, dt); if (w) face(u, w.x, w.z, dt); if (u.stk > (town ? 16 : 40)) u.st = 'leave'; return; } u.stk = 0; const h = move(u, w.x, y, w.z, 2.9, dt, 5); face(u, w.x, w.z, dt); if (h && hyp(u.vx, u.vz) < 0.4) { u.jt = (u.jt || 0) + dt; if (u.jt > 1.5) { u.jt = 0; u.x += (Math.floor(u.x) + 0.5 - u.x) * 0.6; u.z += (Math.floor(u.z) + 0.5 - u.z) * 0.6; u.path = null; } } else u.jt = 0;
  }
  function target(u) { let b = null, bd = 1e9; for (const q of S.tech.bait ? S.tech.bait(S.blues) : S.blues) { if (q.down) continue; const d = hyp(q.x - u.x, q.z - u.z) * (q.isPlayer ? 1 : 1.35) * (q === u.tg ? 0.8 : 1) * (q.wt || 1); if (d < bd) { bd = d; b = q; } } return b; }
  const quiet = () => (S.fd && S.fd.inBase) || (S.z && S.z.quiet);

  function kam(u, dt) {
    const t = u.st === 'dive' || u.st === 'lock' ? u.tg : (u.tg = target(u)); if (!t) { u.st = 'leave'; return; } u.cd -= dt; const d = hyp(t.x - u.x, t.z - u.z), blind = u.blind > S.time || u.jT > S.time - 0.4;
    if (u.st === 'fly') { chase(u, t, dt); if (d < 13) face(u, t.x, t.z, dt); if (u.cd <= 0 && !blind && d < 9.5 && d > 1.4 && S.time - lockT > 5.5 && los(u, t)) { u.st = 'lock'; u.t = 0; u.bp = 0; u.lost = 0; lockT = S.time; const me = t.isPlayer; say(me ? `자폭 드론! ${dirN(u.x, u.z)}쪽! 엄폐해!` : `자폭 드론! ${dirN(u.x, u.z)}쪽!`, 3); if (!E.told) { E.told = 1; hud.hint('자폭 드론 — 벽이나 문 뒤로 숨거나 쏴서 떨어뜨린다 · 산탄총이 잘 맞는다'); } } return; }
    if (u.st === 'lock') { // 멈춰 서서 겨눈다: 경고음이 점점 빨라진다
      u.t += dt; lockT = S.time; const k = u.t / u.D.lock; move(u, u.x + Math.sin(S.time * 3) * 0.1, u.y > 1.4 ? (town ? 2.4 : 1.75) : u.y, u.z + Math.cos(S.time * 2.6) * 0.1, 0.5, dt, 5); face(u, t.x, t.z, dt, 6); u.lost = los(u, t) && d < 13 ? 0 : u.lost + dt; if (u.lost > 0.55 || t.down) { u.st = 'fly'; u.cd = 2.6; return; }
      if ((u.bp -= dt) <= 0) { u.bp = 0.46 - 0.34 * Math.min(1, k); snd('ed-warn', u, 0.42 + 0.2 * k, 1 + 0.12 * k); u.fl = S.time; } if (u.t >= u.D.lock) { u.st = 'dive'; u.t = 0; u.v = 3; const l = hyp(d, 0.9 - u.y) || 1; u.dx = (t.x - u.x) / l; u.dy = (0.8 - u.y) / l; u.dz = (t.z - u.z) / l; u.nohome = 0; snd('ed-dive', u, 0.85); } return; }
    // 돌진: 방향을 조금씩만 틀 수 있어 옆으로 뛰면 비껴간다
    u.t += dt; lockT = S.time; u.v = Math.min(8.6, u.v + dt * 14); if (!u.nohome && u.t < 0.3 && d > 1.2 && los(u, t)) { const a = Math.atan2(u.dx, u.dz), w = clamp(wrap(Math.atan2(t.x - u.x, t.z - u.z) - a), -0.5 * dt, 0.5 * dt), h = hyp(u.dx, u.dz); u.dx = Math.sin(a + w) * h; u.dz = Math.cos(a + w) * h; }
    u.vx = u.dx * u.v; u.vy = u.dy * u.v; u.vz = u.dz * u.v; u.yaw = Math.atan2(u.dx, u.dz); const h = step(u, dt, 0.14, true); if (S.time - (u.fl || 0) > 0.09) u.fl = S.time; if (h || u.y < 0.3 || u.t > 2.4) return boom(u, h && h !== 'floor' ? u.hx : null, h && h !== 'floor' ? u.hz : null); for (const b of S.tech.bait ? S.tech.bait(S.blues) : S.blues) if (!b.down && u.y < 1.9 && hyp(b.x - u.x, b.z - u.z) < 0.55) return boom(u);
  }
  function spy(u, dt) {
    const p = P(), blind = u.blind > S.time || u.jT > S.time - 0.4, d = hyp(p.x - u.x, p.z - u.z), sees = !blind && !p.down && d < 15 && los(u, p) && u.t > 1.5; const slow = S.mission.night && !p.ltOn && !p.moving && !(S.time - (p.fireT ?? -9) < 1.4) ? 0.45 : p.pr ? 0.6 : 1;
    if (sees) { u.lost = 0; u.det = Math.min(1.6, u.det + dt * slow * (d < 8 ? 1.3 : 0.9)); if (u.det > 0.3) { u.kx = p.x; u.kz = p.z; } } else { u.lost += dt; u.det = Math.max(0, u.det - dt * 0.5); }
    if (!u.hot && u.det >= 1.2) { u.hot = 1; u.aT = 0; snd('ed-lamp', u, 0.7); say(`정찰 드론에 걸렸다! ${dirN(u.x, u.z)}쪽 위!`, 3); if (!E.told2) { E.told2 = 1; hud.hint('정찰 드론이 적을 부른다 — 지붕 아래로 숨거나 쏴서 떨어뜨린다'); } } if (u.hot && u.lost > 4.5) { u.hot = 0; u.det = 0; u.sr = S.time + 9; say('드론이 놓쳤다.', 1); }
    if (u.hot && (u.aT -= dt) <= 0) { u.aT = 1.6; let n = 0; for (const e of S.reds) if (e.alive && !e.zed && e.state !== 'surrender' && !e.cuffed && !(e.stun > 0) && !e.pilot && hyp(e.x - u.kx, e.z - u.kz) < 30) { if (e.state === 'idle') { e.state = 'alert'; e.coverT = rnd(0.5, 2); n++; } if (!e.sees) { e.lkx = u.kx; e.lkz = u.kz; } } if (n && !u.rp) { u.rp = 1; say('놈들이 이쪽으로 온다!', 2); } }
    const on = u.kx != null && (u.hot || u.det > 0.3 || S.time < (u.sr || 0)), cx = on ? u.kx : u.hx, cz = on ? u.kz : u.hz, r = on ? 5.2 : 9, w = on ? 0.42 : 0.3; u.orb += dt * w * (u.rv || (u.rv = Math.random() < 0.5 ? 1 : -1)); move(u, cx + Math.cos(u.orb) * r, on ? 3.7 : 4.6, cz + Math.sin(u.orb) * r, on ? 4.6 : u.D.sp * 0.75, dt, 2); face(u, on ? u.kx : u.x + u.vx, on ? u.kz : u.z + u.vz, dt, 2.4); if (!on) u.kx = u.det > 0 ? u.kx : null;
    // 빛 자리: 천천히 따라온다. 옆으로 뛰면 잠깐 벗어난다
    const bx = on ? u.kx : u.x + Math.sin(u.yaw) * 2.6 + Math.sin(S.time * 0.8) * 1.2, bz = on ? u.kz : u.z + Math.cos(u.yaw) * 2.6 + Math.cos(S.time * 0.63) * 1.2, a = 1 - Math.exp(-dt * (u.hot ? 3.4 : 1.8)); u.bx = u.bx == null ? bx : u.bx + (bx - u.bx) * a; u.bz = u.bz == null ? bz : u.bz + (bz - u.bz) * a;
  }

  const _q = new THREE.Quaternion(), _d = new THREE.Vector3(), DN = new THREE.Vector3(0, -1, 0);
  function pose(u, dt) {
    const b = u.b, g = b.g, vis = town ? u.y > 1.5 || S.blues.some((m) => !m.down && G.los(m.x, m.z, u.x, u.z)) : S.blues.some((m) => !m.down && G.los(m.x, m.z, u.x, u.z)); g.visible = vis; const on = u.st !== 'dead', f = (u.vx * Math.sin(u.yaw) + u.vz * Math.cos(u.yaw)) * (u.k === 'espy' ? 0.05 : 0.06), sd = (u.vx * Math.cos(u.yaw) - u.vz * Math.sin(u.yaw)) * 0.05; u.roll += ((on ? clamp(sd, -0.35, 0.35) : u.roll) - u.roll) * (1 - Math.exp(-dt * 5)); u.pi = (u.pi || 0) + (clamp(f, -0.3, 0.5) - (u.pi || 0)) * (1 - Math.exp(-dt * 6)); g.rotation.order = 'YXZ'; g.rotation.set(on ? u.pi : u.dn ? 0.12 : u.pi, u.yaw, on ? -u.roll : u.roll * (u.soft === 2 ? 0.2 : 1)); g.position.set(u.x, u.y - (u.k === 'espy' ? 0.14 : 0.08) + (u.y < 0.1 ? b.lift + 0.1 : 0) + Math.sin(S.time * 2.3 + u.orb) * (on ? 0.02 : 0), u.z);
    b.spin += ((on ? 1 : 0) - b.spin) * (1 - Math.exp(-dt * (on ? 6 : 2.4))); const s = b.spin; b.dm.opacity = s; for (const m of b.bm) m.opacity = 1 - 0.7 * s; for (const r of b.R) { r.rotation.y += r.userData.dir * dt * 44 * s; r.userData.disc.rotation.y += r.userData.dir * dt * 9; r.userData.disc.visible = s > 0.05; }
    const hot = u.st === 'lock' || u.st === 'dive', bl = !on ? 0 : hot ? (S.time - (u.fl || 0) < 0.07 ? 3.2 : 0.5) : (S.time * 1.1 + u.orb) % 1 < 0.16 ? 1.7 : 0.12; for (const m of b.lamp) m.emissiveIntensity = bl; if (b.dotM) b.dotM.opacity = Math.min(1, bl * 0.42);
    if (b.ring) { const r = b.ring, t = u.tg; r.visible = u.st === 'lock' && !!t && vis; if (r.visible) { const k = clamp(u.t / u.D.lock, 0, 1); r.position.set(t.x, 0.05, t.z); r.scale.setScalar(u.D.blast - (u.D.blast - 0.55) * k); r.material.opacity = 0.35 + 0.5 * (S.time - (u.fl || 0) < 0.09 ? 1 : 0); } }
    if (b.cone) { const lit = on && !(u.blind > S.time) && !(u.jT > S.time - 0.2 && Math.sin(S.time * 40) > 0), want = lit ? (u.hot ? 1 : 0.5) : 0; b.lk = (b.lk || 0) + (want - (b.lk || 0)) * (1 - Math.exp(-dt * 9)); if (b.glass) b.glass.emissiveIntensity = b.lk * 2.6; const v = b.lk > 0.02 && u.bx != null && vis; b.cone.visible = b.spot.visible = v; if (v) { const y = u.y - 0.2, dx = u.bx - u.x, dz = u.bz - u.z, l = hyp(dx, y, dz), r = l * 0.27; const rf = covered(u.bx, u.bz) ? 1.55 : 0; b.cone.position.set(u.x, y, u.z); b.cone.quaternion.copy(_q.setFromUnitVectors(DN, _d.set(dx / l, -y / l, dz / l))); b.cone.scale.set(r, l * (1 - rf / y), r); b.cone.material.opacity = 0.085 * b.lk; b.spot.position.set(u.bx, rf + 0.045, u.bz); b.spot.scale.set(r * 1.25, 1, r * 1.25); b.spot.material.opacity = (S.mission.night ? 0.34 : 0.22) * b.lk; const c = g.getObjectByName('cam'); if (c) { c.rotation.order = 'YXZ'; c.rotation.set(Math.atan2(y, hyp(dx, dz)) - (u.pi || 0), wrap(Math.atan2(dx, dz) - u.yaw), 0); const ln = g.getObjectByName('lens'); if (ln) ln.rotation.copy(c.rotation); } } }
  }
  E.dyn = (D) => { for (const u of E.list) if (u.b.cone && u.b.lk > 0.05 && u.bx != null && hyp(u.bx - P().x, u.bz - P().z) < 20 && !covered(u.bx, u.bz)) { const k = 2.1 * u.b.lk; D.push({ x: u.bx, z: u.bz, h: 2.4, r: 4.6, c: [k, k * 0.96, k * 0.84] }); } }; // 빛 자리가 주변 벽과 사람을 밝힌다

  // ───────── 소리와 방향 표시 ─────────
  const ear = (u) => u.D.ear * (skill('dearly') ? 1.4 : 1);
  function sound(u) {
    const h = X.hear(u.x, u.z), d = hyp(h.d, Math.max(0, u.y - 1.5)), op = h.los || (u.y > 2 && !covered(P().x, P().z)), on = u.st !== 'dead'; const v = on ? (u.k === 'espy' ? 0.5 : 0.52) * Math.pow(Math.max(0, 1 - d / 32), 1.35) * (u.st === 'dive' ? 0.4 : 1) : 0; techAt(u.id, u.k === 'espy' ? 't:ed-spy' : 't:ed-kam', v, (u.st === 'lock' ? 1.07 : 0.97) + Math.min(0.12, hyp(u.vx, u.vz) * 0.014), h.pan, op ? 9000 : 1100);
    if (on && !u.heard && d < ear(u)) { u.heard = 1; if (S.time - sayT > 9) { sayT = S.time; say(`드론 소리다. ${dirN(u.x, u.z)}쪽.`, 2); } }
  }
  E.marks = () => { const L = []; for (const u of E.list) if (u.heard && u.st !== 'dead' && u.st !== 'leave') { const hot = u.st === 'lock' || u.st === 'dive' || !!u.hot; L.push({ x: u.x, y: u.y, z: u.z, d: Math.round(hyp(u.x - P().x, u.z - P().z)), hot, fire: hot && S.time - (u.fl || 0) < 0.12, dr: u.k === 'ekam' ? '자폭' : '정찰' }); } return L; };
  E.alarm = () => { for (const u of E.list) { if ((u.st === 'lock' || u.st === 'dive') && u.tg && u.tg.isPlayer) return [2, `자폭 드론이 내 몸을 겨눔 — ${dirN(u.x, u.z)}쪽`]; if (u.heard && u.k === 'ekam' && u.st === 'fly' && hyp(u.x - P().x, u.z - P().z) < 12) return [1, `자폭 드론 접근 — ${dirN(u.x, u.z)}쪽`]; } return null; };
  E.mini = (x, s, ox, oy) => { for (const u of E.list) { if (!u.heard || u.st === 'dead') continue; const a = ox + u.x * s, b = oy + u.z * s, hot = u.st === 'lock' || u.st === 'dive' || u.hot; x.strokeStyle = 'rgba(5,8,10,.85)'; x.lineWidth = 3.4; for (let i = 0; i < 2; i++) { x.beginPath(); x.moveTo(a - 4, b - 4); x.lineTo(a + 4, b + 4); x.moveTo(a + 4, b - 4); x.lineTo(a - 4, b + 4); x.stroke(); x.strokeStyle = hot ? '#ff5a3c' : '#e8b04a'; x.lineWidth = 1.7; } } };

  // ───────── 건물 작전: 뒤쪽 입구로 들어와 열린 문을 따라 쫓아온다 ─────────
  function direct(dt) {
    const m = EN; if (!m || S.mission.world || S.state !== 'play') return; if (!dir) { dir = { n: m, t: 55, x: P().x, z: P().z }; } if (!S.fired) return; if ((dir.t -= dt) > 0 || dir.n <= 0) { if (dir.t < 25 && dir.n > 0) E.warm(['ekam']); return; }
    const p = P(); if (hyp(p.x - dir.x, p.z - dir.z) > 9 && !S.blues.some((b) => !b.down && G.los(b.x, b.z, dir.x, dir.z))) { E.spawn('ekam', dir.x, dir.z); dir.n--; dir.t = 80; } else dir.t = 3;
  }
  E.update = (dt) => {
    if (EN) direct(dt); if (up.length) upload(); if (!E.list.length && !Q.length) { E.aimD = null; return; }
    if (Q.length && !up.length) { if (quiet()) Q.length = 0; else if (born(Q[0])) Q.shift(); E.n = E.list.length + Q.length; }
    for (const u of E.list.slice()) {
      if (u.st === 'dead') { // 떨어지기: 부드럽게 내려앉거나 빙글 돌며 떨어진다
        u.t += dt; const fl = u.over ? 1.5 : 0; if (u.y > fl + 0.02) { u.vy = u.soft === 2 ? Math.max(-1.9, u.vy - 3 * dt) : u.vy - 9.8 * dt; const nx = u.x + u.vx * dt, nz = u.z + u.vz * dt; u.vx *= Math.exp(-dt * 0.8); u.vz *= Math.exp(-dt * 0.8); if (!hitAt(nx, nz, Math.max(0.4, u.y), 0.12, false)) { u.x = nx; u.z = nz; } if (!u.over && town && covered(u.x, u.z) && u.y > 1.5) u.over = 1; u.y = Math.max(fl, u.y + u.vy * dt); if (u.soft !== 2) { u.roll += dt * 6; u.yaw += dt * 5; } } else if (!u.dn) { u.dn = 1; u.y = fl; u.roll = u.soft === 2 ? 0.05 : rnd(0.3, 0.8); u.vx = u.vz = 0; snd(u.soft === 2 ? 'land' : 'crash', u, 0.8); if (u.soft !== 2) for (let i = 0; i < 4; i++) S.FX.puff(u.x, fl + 0.2, u.z, 0x3a3733, 0.8, 0.9); if (S.fd && S.fd.wreck && !u.over) S.fd.wreck(u); } pose(u, dt); if (u.t > 26 && hyp(u.x - P().x, u.z - P().z) > 9) gone(u); else if (u.t > 60) gone(u); continue;
      }
      u.t += u.st === 'fly' ? dt : 0; u.bat -= dt; if (!(u.jT > S.time - 0.3)) u.jam = Math.max(0, u.jam - dt * 0.6); if (u.by && (!u.by.alive || u.by.state === 'surrender' || u.by.cuffed)) { fallDown(u, 1); continue; } if (quiet() || (u.bat <= 0 && u.st === 'fly')) u.st = 'leave';
      if (u.st === 'leave') { if (!town) { fallDown(u, 2); continue; } u.lt = (u.lt || 0) + dt; const a = Math.atan2(u.x - P().x, u.z - P().z), uc = u.y < 1.5 && covered(u.x, u.z); if (uc) walk(u, u.out, 1.08, dt); else move(u, u.x + Math.sin(a) * 8, 8, u.z + Math.cos(a) * 8, 7, dt); if (u.st !== 'leave') u.st = 'leave'; face(u, u.x + u.vx, u.z + u.vz, dt); u.hot = 0; if (hyp(u.x - P().x, u.z - P().z) > 34 || u.lt > 14) { gone(u); continue; } } else if (u.k === 'espy') spy(u, dt); else { kam(u, dt); if (u.st === 'gone') continue; }
      u.px.x = u.x; u.px.z = u.z; pose(u, dt); sound(u);
    }
  };
  E.dbg = { pool, Q, up, rdy, hurt, boom, fallDown, los };
  return E;
}
import { share } from './mem_free.js'; share(() => [beamT, dotT]); /* 한 번 만들어 계속 쓰는 것(판이 끝나도 풀지 않는다) */
