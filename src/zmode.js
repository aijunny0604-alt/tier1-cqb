// 도시 탈출(좀비) 진행: 군중 이동·공격, 무리 연출, 물자 회수 → 밴 수리 → 버티기 → 탈출, 강화 선택
import { KINDS } from './kinds.js';
import { skillHit } from './skills.js';
import * as THREE from 'three';
import { TOWN, SITES, prop } from './town.js';
import { fireDrum } from './streetlife.js';
import { getHorde, CLIP, fallFit } from './horde.js';
import { sfx, music } from './audio.js';
import { hud } from './ui.js';
const PI = Math.PI, rnd = (a, b) => a + Math.random() * (b - a), hyp = Math.hypot, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), pick = (a) => a[(Math.random() * a.length) | 0];
const MAXA = 95, KIND = { walk: { hp: 98, sp: [0.72, 1.18], sc: [0.95, 1.04], dmg: [11, 16] }, run: { hp: 72, sp: [2.4, 3.0], sc: [0.94, 1.0], dmg: [10, 14] }, big: { hp: 430, sp: [0.8, 1.0], sc: [1.2, 1.26], dmg: [26, 34] } };
const ITEMN = { fuel: '연료통', gen: '발전기', radio: '무전기', med: '의료 상자' }, MODEL = { fuel: 'metal_jerrycan_green', gen: 'portable_generator', radio: 'vintage_radio_transceiver', med: 'medical_box' };
const PERKS = [
  { id: 'dmg', n: '강화탄', d: '위력 +25%' }, { id: 'pen', n: '관통탄', d: '한 명 더 꿰뚫음' }, { id: 'rl', n: '신속 장전', d: '재장전 30% 단축' }, { id: 'rpm', n: '사격 통제', d: '분산 -25%' }, { id: 'sp', n: '경량 장비', d: '이동 +10%' },
  { id: 'arm', n: '방탄 보강', d: '방호 전량 회복, 피해 -15%', }, { id: 'nade', n: '수류탄 3발', d: '즉시 보급', once: 0 }, { id: 'med', n: '구급 보급', d: '키트 2 · 전원 회복' }, { id: 'boom', n: '고폭 장약', d: '폭발 범위·위력 +35%' }];
const flameMat = () => new THREE.ShaderMaterial({ uniforms: { t: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `uniform float t; varying vec2 v; float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + 1.), f.x), f.y); }
  void main(){ vec2 p = vec2((v.x - .5) * 2., v.y); float q = n(vec2(p.x * 3., p.y * 2.6 - t * 2.6)) * .6 + n(vec2(p.x * 7., p.y * 6. - t * 4.6)) * .4; p.x += (q - .5) * .7 * p.y; float w = mix(.62, .05, p.y) + (q - .5) * .28, a = smoothstep(w, w * .35, abs(p.x)) * smoothstep(1., .55, p.y + (q - .5) * .5) * smoothstep(0., .08, p.y); vec3 c = mix(vec3(.8, .16, .02), vec3(1.5, .72, .2), smoothstep(.35, .95, a * (1.15 - p.y * .6))); gl_FragColor = vec4(c, a * .85); #include <tonemapping_fragment>\n #include <colorspace_fragment> }`.replace(' #include <tone', '\n#include <tone') });

const ZV = 34; // 감염자가 담을 넘는 값(걸음 일곱 칸쯤)
export function makeZ(X) { // X: { S, G, scene, hear, damage, destroyDoor, blast, radio, gest, end, supDrop, shotFx, move, decal, camera }
  const S = X.S, G = X.G, ZR = [], world = !!S.mission.world, safe = new Set(), W = G.W, H = G.H, N = W * H, HD = getHorde(X.scene), free = [], bucket = Array.from({ length: 64 }, () => []);
  const Zm = { phase: 'collect', kills: 0, combo: 0, best: 0, comboT: 0, wave: 0, queue: 0, qk: 0.3, qt: 0, trickle: 7, hold: 0, items: [], perks: {}, offer: null, next: 0, pen: 0, dmg: 1, bk: 1, guard: 1, flow: new Int32Array(N), ft: 0, lure: null, fires: [], amb: rnd(8, 16), groan: 2, drops: 0, seed: null };
  for (let i = 0; i < N; i++) if (G.t[i] === 0) free.push(i);
  // ── 길찾기: 살아 있는 대원으로부터의 거리장(모두가 함께 쓴다) ──
  function flood(src, out) {
    out.fill(1e8); let left = 0, d = 0; for (const b of bucket) b.length = 0; for (const u of src) { const i = Math.floor(u.x) + Math.floor(u.z) * W; if (out[i] !== 0) { out[i] = 0; bucket[0].push(i); left++; } }
    while (left > 0) { const b = bucket[d & 63]; while (b.length) { const i = b.pop(); left--; if (out[i] !== d) continue; const x = i % W, z = (i / W) | 0;
      for (let k = 0; k < 8; k++) { const dx = DX[k], dz = DZ[k], nx = x + dx, nz = z + dz; if (nx < 0 || nz < 0 || nx >= W || nz >= H) continue; const j = nx + nz * W; if (G.t[j] !== 0 || (G.dyn && G.dyn[j])) continue; const id = G.door[j]; if (id >= 0 && safe.has(id)) continue; if (k > 3 && (G.t[x + nz * W] !== 0 || G.t[nx + z * W] !== 0 || id >= 0 || G.door[i] >= 0)) continue;
        const D = id >= 0 && G.doors[id], c = d + (k > 3 ? 7 : 5) + (D && !D.gone && !D.open ? 30 : 0) + (near[j] ? 2 : 0); if (c < out[j]) { out[j] = c; bucket[c & 63].push(j); left++; } }
      const vl = G.vl && G.vl.get(i); if (vl) for (const L of vl) { if (!G.vlOk(L.back, true)) continue; const j = L.b; if (G.dyn && G.dyn[j]) continue; const c = d + ZV + (near[j] ? 2 : 0); if (c < out[j]) { out[j] = c; bucket[c & 63].push(j); left++; } } } d++; }
    return out;
  }
  const near = new Uint8Array(N); for (let z = 1; z < H - 1; z++) for (let x = 1; x < W - 1; x++) { const i = x + z * W; if (G.t[i - 1] || G.t[i + 1] || G.t[i - W] || G.t[i + W]) near[i] = 1; }
  const alive = () => S.blues.filter((b) => !b.down), nAlive = () => { let n = 0; for (const e of ZR) if (e.alive) n++; return n; };
  // ── 등장 ──
  function spawn(x, z, kind, idle) {
    const K = KIND[kind], sc = rnd(...K.sc), e = { zed: true, team: 'red', alive: true, shouted: true, state: idle ? 'idle' : 'engage', kind, x, z, ang: rnd(0, 6.28), r: 0.3, hp: K.hp * (1 + 0.04 * Math.min(10, Zm.wave)) * (1 + 1.2 * (Zm.hard || 0)), maxHp: K.hp * (1 + 1.2 * (Zm.hard || 0)), sp: rnd(...K.sp) * (1 + 0.03 * Zm.wave + 0.16 * (Zm.hard || 0)), dmg: K.dmg.map((d) => d * (1 + 0.6 * (Zm.hard || 0))), sc, fat: kind === 'big' ? 1.16 : rnd(0.95, 1.06), lx: 0, lz: 0, stag: 0, stun: 0, at: -1, cd: rnd(0, 0.6), sen: rnd(0, 0.4), mesh: { visible: true, userData: {} }, clip: kind === 'run' ? 'run' + ((Math.random() * 4) | 0) : kind === 'big' ? pick(['walk1', 'walk3', 'walk4']) : 'walk' + ((Math.random() * 8) | 0), idc: pick(['idle', 'idle', 'idle1', 'idle2']), wv: rnd(0, 6.28), wf: rnd(0.7, 1.5), lu: rnd(0.15, 0.42), wt: rnd(1, 6), rate: 1, armor: 0, resolve: 9 };
    e.va = e.ang; HD.look(e); ZR.push(e); S.reds.push(e); return e;
  }
  function remove(e) { let i = ZR.indexOf(e); if (i >= 0) ZR.splice(i, 1); i = S.reds.indexOf(e); if (i >= 0) S.reds.splice(i, 1); e.alive = false; }
  const offscreen = (x, z) => { const p = S.player, v = X.view(), k = Math.max(1, v.k / 0.7); return hyp(x - p.x, z - p.z) > 10 && (Math.abs(x - v.x) > 15 * k || z - v.z > 10.5 * k || v.z - z > 12 * k); };
  function spot(a, b) { for (let k = 0; k < 60; k++) { const i = pick(free), f = Zm.flow[i]; if (f < a * 5 || f > b * 5) continue; const x = (i % W) + 0.5, z = ((i / W) | 0) + 0.5; if (!offscreen(x, z)) continue; const r = G.roomAt(x, z); if (!r || (!r.outdoor && r.revealed)) continue; return { x, z }; } return null; }
  const mixK = (q) => { const r = Math.random(); return r < q ? 'run' : r > 0.965 - Math.min(0.03, Zm.wave * 0.008) ? 'big' : 'walk'; };
  const F0 = Math.max(0.7, 1 + 0.12 * (S.blues.length - 4)); // 투입 인원에 맞춘 무리 크기
  function horde(n, runs, say) { Zm.queue += Math.round(n * F0); Zm.qk = runs; Zm.qt = 0; Zm.seed = null; if (!world) Zm.wave++; if (say) { hud.banner('무리 접근', say); sfx.any(['z:siren-far'], 0.35, 1, { rev: 0.4 }); } music.heat(); }
  // ── 피해 ──
  function die(e, src, dx, dz, hard) {
    e.alive = false; e.dt = 0; e.lx = e.lz = 0; e.state = 'dead'; S.stats.kills++; Zm.kills++; if (src) src.kills++; const q = wrap(Math.atan2(dx, dz) - e.va), a = Math.abs(q);
    HD.play(e, 'fall' + fallFit(e, hard ? (a < PI / 2 ? 5 : 4) : a < PI / 4 ? 0 : a > PI * 0.75 ? 1 : q > 0 ? 2 : 3, (x, z) => X.solid(x, z) || !!(G.box && G.box(x, z, 0.02)), S.pr && S.pr.boxes), 0, 9); e.rate = 1; if (Math.random() < 0.4) vo('zdie', e, 0.12); const h = X.hear(e.x, e.z); if (h.d < 16) sfx.fall(Math.max(0.05, 0.36 - h.d / 40), h, 'concrete');
    Zm.combo = Zm.comboT > 0 ? Zm.combo + 1 : 1; Zm.comboT = 2.6; Zm.best = Math.max(Zm.best, Zm.combo); if (Zm.combo % 15 === 0) { hud.banner('', `연속 제압 ${Zm.combo}`); sfx.fx('combo'); Zm.score = (Zm.score || 0) + Zm.combo * 4; }
    if (X.fd()) { X.fd().onKill(e); return; }
    if ((e.kind === 'big' || Math.random() < 0.075) && S.sup.filter((s) => !s.got).length < 14) X.supDrop(e.kind === 'big' ? pick(['nade', 'plate', 'med']) : pick(['ammo', 'ammo', 'ammo', 'nade', 'pill', 'plate', 'med']), e.x, e.z);
    tryOffer();
  }
  function hurt(e, dmg, src, dx, dz, hard) {
    if (!e.alive) return; if (src && src.sk) dmg *= skillHit(src, e); const crit = Math.random() < 0.14; e.hp -= dmg * (crit ? 2 : 1); if (X.blood()) { X.blood().hit(e.x, (crit ? rnd(1.4, 1.55) : rnd(0.9, 1.35)) * e.sc, e.z, dx, dz, crit || hard ? 1.5 : 0.8, true); if (e.hp <= 0) X.blood().pool(() => e, true); } if (hard !== 2 && src && src.w && src.w.burn && !e.brT) { e.brT = 3; e.brS = src; } const m = e.kind === 'big' ? 0.3 : 1; if (hard || S.time > (e.sgT || 0)) { e.stag = Math.max(e.stag, (hard ? 0.34 : 0.22) * m); e.sgT = S.time + 0.75; } // 연사로 제자리에 묶어 두지 못한다
    e.lx = -Math.cos(wrap(Math.atan2(dx, dz) - e.va + PI)) * 0.22 * m; if (e.state === 'idle') wake(e, true); e.wk = 0; if (e.stag > 0.1 && e.at < 0 && !e.vl && !(e.hT > S.time)) { const q = wrap(Math.atan2(dx, dz) - e.va); e.hT = S.time + 0.5; e.hc = Math.abs(q) < PI / 2 ? 'hit2' : q > 0 ? 'hit0' : 'hit1'; HD.play(e, e.hc, 0, 14); e.rate = 1.1; } X.move(e, dx * 0.09 * m, dz * 0.09 * m);
    if (src && src.isPlayer) { e.fhT = S.time; hud.hitmark(X.mouse.x, X.mouse.y, e.hp <= 0); X.feel(e.hp <= 0, crit || hard); } S.FX.gun.cloth(e.x - dx * 0.15, rnd(1.05, 1.4) * e.sc, e.z - dz * 0.15, dx, dz); if (e.hp <= 0) { X.move(e, dx * 0.2, dz * 0.2); die(e, src, dx, dz, hard); }
  }
  function wake(e, hit) { if (e.state !== 'idle') return; e.state = 'engage'; vo(e.kind === 'big' ? 'zbig' : 'zwake', e, 0.8); e.wk = hit ? 0 : rnd(0.55, 0.75); for (const o of ZR) if (o.alive && o.state === 'idle' && hyp(o.x - e.x, o.z - e.z) < 4.5 + 4 * (Zm.hard || 0)) { o.state = 'engage'; o.wk = rnd(0.6, 1.1); } }
  function boom(x, z, R, D, src) { // 수류탄·드럼통
    R *= Math.sqrt(Zm.bk); D *= Zm.bk; if (S.tech) S.tech.bblast(x, z, R, 260); X.blast(x, z, 0xffc27a, 2); sfx.boom({ ...X.hear(x, z), out: true }); X.decal(x, z, 0x0c0b0a, 1.5);
    for (const e of ZR.slice()) { if (!e.alive) continue; const d = hyp(e.x - x, e.z - z); if (d < R && G.los(x, z, e.x, e.z)) { const l = d || 1; hurt(e, D * (1 - 0.65 * d / R), src, (e.x - x) / l, (e.z - z) / l, 2); } else if (d < 24) wake(e); }
    for (const u of S.units.slice()) if (u.team !== 'blue' && u.alive) { const d = hyp(u.x - x, u.z - z); if (d < R && G.los(x, z, u.x, u.z)) { u.imp = 6; u.hitA = Math.atan2(u.x - x, u.z - z); u.stun = Math.max(u.stun, 1.2); X.damage(u, Math.min(150, D * 0.6) * (1 - 0.6 * d / R), src || S.player, 1); } } // 사람도 폭발에 다친다
    for (const b of S.blues) { const d = hyp(b.x - x, b.z - z); if (!b.down && d < R * 0.75 && G.los(x, z, b.x, b.z)) X.damage(b, 42 * (1 - d / (R * 0.75)), src || b, 1); }
    for (const q of S.town.barrels) if (q.on && hyp(q.x - x, q.z - z) < R) setTimeout(() => { if (X.live()) barrel(q, src); }, 90 + 120 * Math.random());
  }
  function barrel(q, src) { if (!q.on) return; q.on = false; q.mesh.visible = false; G.t[q.i] = 0; boom(q.x, q.z, 4.6, 330, src); }
  const carIdx = (x, z) => { const i = Math.floor(x) + Math.floor(z) * W; return i >= 0 && i < N ? TOWN.car[i] : -1; };
  const lureCells = (l) => { const o = []; for (let i = 0; i < N; i++) if (TOWN.car[i] === l.ci) for (const j of [i - 1, i + 1, i - W, i + W]) if (j >= 0 && j < N && G.t[j] === 0) o.push({ x: j % W + 0.5, z: ((j / W) | 0) + 0.5 }); return o.length ? o : [l]; }; // 차는 막힌 칸이라 둘레 칸에서 길을 푼다
  function alarm(ci) { const c = S.town.cars[ci]; if (!c || c.al || c.k === 'covered_car' || c.k === 'van') return; c.al = 1; Zm.lure = { x: c.x, z: c.z, t: 9, flow: null, ci }; const h = X.hear(c.x, c.z); sfx.any(['z:car-alarm'], Math.max(0.12, 0.6 - h.d / 40), 1, { rev: 0.3, pan: h.pan }); hud.banner('', '차량 경보 — 무리가 소리를 쫓는다'); for (const e of ZR) if (e.alive && hyp(e.x - c.x, e.z - c.z) < 26) wake(e); }
  // 이 사선에서 dW 안에 감염자나 드럼통이 먼저 걸리는가 (사람과 섞여 있을 때)
  const hits = (u, dx, dz, dW) => { const on = (o, r) => { const px = o.x - u.x, pz = o.z - u.z, t = px * dx + pz * dz; return t > 0 && t < dW && Math.abs(px * dz - pz * dx) < r; }; return ZR.some((e) => e.alive && on(e, 0.33 * e.sc + 0.06)) || (u.isPlayer && S.town.barrels.some((q) => q.on && on(q, 0.34))); };
  // 사격 판정: 관통, 드럼통, 자동차
  function shoot(u, dx, dz, dW, w, k, n) {
    const hits = []; for (const e of ZR) { if (!e.alive) continue; const px = e.x - u.x, pz = e.z - u.z, t = px * dx + pz * dz; if (t < 0 || t > dW) continue; if (Math.abs(px * dz - pz * dx) < 0.33 * e.sc + 0.06) hits.push({ e, t }); }
    for (const q of S.town.barrels) if (q.on) { const px = q.x - u.x, pz = q.z - u.z, t = px * dx + pz * dz; if (t > 1.2 && t < dW && Math.abs(px * dz - pz * dx) < 0.34 && (u.isPlayer || hits.some((h) => h.e && hyp(h.e.x - q.x, h.e.z - q.z) < 3))) hits.push({ q, t }); }
    hits.sort((a, b) => a.t - b.t); let pen = (w.pellets || w.noise < 10 || w.id === 'g19' ? 1 : 2) + Zm.pen, dk = Zm.dmg * (u.isPlayer ? 1.45 : 0.46), bt = dW, stop = null;
    for (const h of hits) { if (h.q) { bt = h.t; stop = h.q; const hd = X.hear(h.q.x, h.q.z); sfx.impact(Math.max(0.05, 0.4 - hd.d / 40), 'metal', hd); if (u.isPlayer || hyp(u.x - h.q.x, u.z - h.q.z) > 6) barrel(h.q, u); break; }
      if (k < 2) sfx.hit(Math.max(0.05, 0.34 - h.t / 50), { ...X.hear(h.e.x, h.e.z), zed: 1 }); hurt(h.e, w.dmg * dk * (w.zed || 1), u, dx, dz, !!w.pellets && h.t < 6); dk *= 0.7; if (--pen <= 0) { bt = h.t; stop = h.e; break; } }
    if (!hits.length && !k) for (let t = 1; t < bt; t += 0.5) { const c = carIdx(u.x + dx * t, u.z + dz * t); if (c < 0) continue; if (Math.random() < 0.45) { bt = t; stop = S.town.cars[c]; const x = u.x + dx * t, z = u.z + dz * t, h = X.hear(x, z); sfx.impact(Math.max(0.05, 0.4 - h.d / 40), 'metal', h); S.FX.gun.wall(x, rnd(0.6, 1.1), z, -dx, -dz, true); if (u.isPlayer && Math.random() < 0.1) alarm(c); } break; }
    X.shotFx(u, dx, dz, bt, stop, k, n);
  }
  // ── 강화 ──
  function offer() { const L = PERKS.slice(), o = []; while (o.length < 3) o.push(L.splice((Math.random() * L.length) | 0, 1)[0]); Zm.offer = o; Zm.ot = 14; sfx.confirm(); }
  const tryOffer = () => { if (!Zm.offer && Zm.kills >= [18, 45, 80, 125, 180, 245, 320, 400][Zm.next]) { Zm.next++; offer(); } }; // 고르는 중에 다음 기준을 넘으면 차례로 이어진다
  function choose(i) {
    const p = Zm.offer && Zm.offer[i]; if (!p) return false; Zm.offer = null; Zm.perks[p.id] = (Zm.perks[p.id] || 0) + 1; sfx.fx('perk'); sfx.kit('pouch', 0.35); hud.banner('', `${p.n} · ${p.d}`);
    if (p.id === 'dmg') Zm.dmg *= 1.25; else if (p.id === 'pen') Zm.pen++; else if (p.id === 'boom') Zm.bk *= 1.35; else if (p.id === 'nade') S.bangCount += 3; else if (p.id === 'med') { S.medkits += 2; for (const b of S.blues) if (!b.down) b.hp = b.maxHp; }
    for (const b of S.blues) { if (p.id === 'rl') b.reloadMul *= 0.7; if (p.id === 'rpm') b.spreadMul *= 0.75; if (p.id === 'sp') b.speedMul *= 1.1; if (p.id === 'arm') b.armor = b.maxArmor; } if (p.id === 'arm') Zm.guard *= 0.85; tryOffer(); return true;
  }
  // ── 물건·밴 ──
  function setup() {
    for (const k of X.fd() ? [] : ['fuel', 'gen', 'radio', 'med']) { const [x, z, name] = pick(SITES[k]), m = prop(MODEL[k]), g = new THREE.Group(), ring = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.53, 40), new THREE.MeshBasicMaterial({ color: KINDS[k === 'med' ? 'med' : 'quest'].c, transparent: true, opacity: 0.7, depthWrite: false })), tag = X.label('F', '#e9e6dd'); m.scale.setScalar(k === 'med' ? 1.6 : 1.25); ring.rotation.x = -PI / 2; ring.position.y = 0.03; tag.position.y = 1.15; tag.scale.set(0.24, 0.24, 1); m.rotation.y = rnd(0, 6); g.add(m, ring, tag); g.position.set(x + 0.5, 0, z + 0.5); X.scene.add(g); const r = G.roomAt(x + 0.5, z + 0.5); g.visible = !r || r.revealed; if (r && !r.outdoor) (r.props = r.props || []).push(g); Zm.items.push({ k, x: x + 0.5, z: z + 0.5, name, mesh: g, tag, got: false }); G.t[x + z * W] = 0; }
    flood(alive(), Zm.flow); let n = 0; for (let k = 0; k < 900 && n < (world ? 9 : 46); k++) { const i = pick(free), x = i % W + 0.5, z = ((i / W) | 0) + 0.5, r = G.roomAt(x, z); if ((world ? hyp(x - S.player.x, z - S.player.z) < 24 : Zm.flow[i] < 65) || !r || (X.fd() && !r.outdoor) || (r.outdoor ? 0 : (r.zn = r.zn || 0) >= Math.min(4, r.cells.length / 9))) continue; if (!r.outdoor) r.zn++; const c = r.outdoor && Math.random() < 0.35 ? (world ? 2 : 3) : 1; for (let q = 0; q < c; q++) { const px = x + (q ? rnd(-1.4, 1.4) : 0), pz = z + (q ? rnd(-1.4, 1.4) : 0); if (!G.circleBlocked(px, pz, 0.3)) { spawn(px, pz, Math.random() < 0.2 ? 'run' : 'walk', true); n++; } } }
    { const fm = flameMat(); Zm.fm = fm; for (const [x, z] of [[37.4, 24.3], [51.7, 25.2], [20.4, 26.2]]) { const d = fireDrum(); d.position.set(x, 0, z); d.rotation.y = x; X.scene.add(d); (Zm.drums = Zm.drums || []).push(d); const f = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 1.0).translate(0, 0.5, 0), fm); f.position.set(x, 0.78, z); f.renderOrder = 6; X.scene.add(f); Zm.fires.push(f); } }
    sfx.loop('z:wind-loop', 0.16); sfx.loop('z:fire-loop', 0);
  }
  const need = () => Zm.items.filter((i) => i.k !== 'med' && !i.got);
  function what() { // use 가 할 일(같은 순서)
    if (X.fd()) return null; const p = S.player, it = Zm.items.find((i) => !i.got && i.mesh.visible && hyp(i.x - p.x, i.z - p.z) < 1.8); if (it) return { k: 'z', x: it.x, z: it.z, n: `${ITEMN[it.k]} 챙기기`, y: 1 };
    const v = TOWN.van; return Math.abs(p.x - v.x) < 3.2 && Math.abs(p.z - v.z) < 5.7 && Zm.phase !== 'done' ? { k: Zm.phase === 'hold' ? 'busy' : 'van', x: v.x, z: v.z, n: Zm.phase === 'board' ? '밴 타고 탈출' : need().length ? '장갑 밴 살펴보기' : '밴 시동 걸기', y: 1.6 } : null;
  }
  function use() { // F
    if (X.fd()) return false;
    const p = S.player, it = Zm.items.find((i) => !i.got && i.mesh.visible && hyp(i.x - p.x, i.z - p.z) < 1.8);
    if (it) { it.got = true; it.mesh.visible = false; it.mesh.userData.gone = true; X.gest(p, 'grab'); sfx.fx({ fuel: 'fuel', gen: 'gen', radio: 'radio', power: 'gen', med: 'revive' }[it.k] || 'gen');
      if (it.k === 'med') { S.medkits += 3; S.pills += 2; for (const b of S.blues) if (!b.down) b.hp = Math.min(b.maxHp, b.hp + 50); hud.banner('의료 상자 확보', '구급 키트 3 · 진통제 2'); return true; }
      const n = need().length; p.slots[0].mags = Math.min(14, p.slots[0].mags + 3); S.bangCount++; X.radio(p.call, `${ITEMN[it.k]} 확보.`); if (n) horde(34 + (3 - n) * 14, 0.42, `${ITEMN[it.k]} 확보 · 남은 물자 ${n}개`); else { horde(66, 0.5, '물자 확보 완료 · 장갑 밴으로 이동'); } return true; }
    const v = TOWN.van; if (Math.abs(p.x - v.x) < 3.2 && Math.abs(p.z - v.z) < 5.7) {
      if (Zm.phase === 'collect') { if (need().length) { hud.banner('', '필요: ' + need().map((i) => ITEMN[i.k]).join(' · ')); return true; } Zm.phase = 'hold'; Zm.hold = 60; Zm.hw = 0; p.slots[0].mags = Math.min(14, p.slots[0].mags + 8); p.slots[1].mags = Math.min(9, p.slots[1].mags + 3); S.bangCount += 3; X.gest(p, 'push'); sfx.fx('refuel'); sfx.any(['z:car-start'], 0.35, 0.9); X.radio(p.call, '연료 주입, 전원 연결. 1분만 버텨라!'); hud.banner('밴을 지켜라', '밴 적재함에서 탄약 보급 · 멀어지면 예열이 멈춘다'); return true; }
      if (Zm.phase === 'board') { const far = alive().filter((b) => hyp(b.x - v.x, b.z - v.z) > 9); if (far.length && Zm.warn !== 1) { Zm.warn = 1; hud.banner('', `${far.length}명이 멀리 있다 — 다시 F: 바로 출발`); return true; } win(); return true; }
      if (Zm.phase === 'hold') { hud.banner('', `예열 중 — ${Math.ceil(Zm.hold)}초`); return true; } }
    return false;
  }
  function win() { Zm.phase = 'done'; sfx.loop('x:engine-idle', 0); sfx.fx('drive'); X.end(true); }
  const vo = (n, e, gap) => { if (S.state !== 'play' || (Zm.vt || 0) > S.time) return; const h = X.hear(e.x, e.z); if (h.d > 17) return; Zm.vt = S.time + gap; sfx.fx(n, { h, r: e.kind === 'big' ? 0.72 : undefined }); }; // 감염자 목소리: 동시에 몰리지 않게
  // ── 매 프레임 ──
  const cell = new Map(), key = (x, z) => (x / 0.8 | 0) + (z / 0.8 | 0) * 256;
  const drawH = (dt) => { const v = X.view(); HD.update(dt, ZR, v.x, v.z, Math.max(22, 31 * v.k)); }; // 화면 중심 기준으로 그린다
  function update(dt) {
    const p = S.player, bl = alive(), play = S.state === 'play'; if (!bl.length) { drawH(dt); return; }
    if ((Zm.ft -= dt) <= 0) { Zm.ft = 0.3; flood(bl, Zm.flow); }
    if (Zm.lure) { if (!Zm.lure.flow) Zm.lure.flow = flood(lureCells(Zm.lure), new Int32Array(N)); if ((Zm.lure.t -= dt) <= 0) Zm.lure = null; }
    cell.clear(); for (const e of ZR) if (e.alive) { const k = key(e.x, e.z), a = cell.get(k); if (a) a.push(e); else cell.set(k, [e]); }
    for (let i = ZR.length - 1; i >= 0; i--) { const e = ZR[i];
      if (!e.alive) { if (e.dt < 0.5 && (e.fx || e.fz)) { const k = Math.min(dt, 0.5 - e.dt) * 2; e.x += e.fx * k; e.z += e.fz * k; } e.dt += dt; if (e.dt > 14) { e.y = -(e.dt - 14) * 0.3; if (e.dt > 15.6) remove(e); } continue; }
      const r = G.roomAt(e.x, e.z), hid = r && !r.outdoor && !r.revealed && !(r.peek > S.time); e.hide = hid; e.mesh.visible = !hid; e.stag = Math.max(0, e.stag - dt); e.lx *= Math.exp(-dt * 7); e.cd -= dt;
      if (e.brT > 0) { e.brT -= dt; e.hp -= dt * 26; if (Math.random() < dt * 14) S.FX.puff(e.x + rnd(-0.15, 0.15), rnd(0.7, 1.5), e.z + rnd(-0.15, 0.15), Math.random() < 0.6 ? 0xd9782e : 0x3a3632, 0.2, 0.35); if (e.hp <= 0) { die(e, e.brS, 0, 1, false); continue; } }
      if (e.vl) { const V = e.vl, t = V.t / V.Q.dur; if (e.an.n !== 'climb') HD.play(e, 'climb', 0, 6); e.an.t = V.t; e.rate = 0; e.y = (V.L.top - 0.9) * Math.max(0, Math.min(1, (t - 0.12) / 0.2, (0.92 - t) / 0.2)); continue; }
      if (e.stun > 0) { e.stun -= dt; HD.play(e, 'idle', rnd(0, 2)); e.rate = 1.6; e.lz = Math.sin(S.time * 5 + i) * 0.08; continue; } e.lz *= 0.9;
      if ((e.sen -= dt) <= 0) { e.sen = rnd(0.25, 0.4); let b = null, bd = 1e9; for (const q of S.tech ? S.tech.bait(bl) : bl) { const d = hyp(q.x - e.x, q.z - e.z); if (d < bd) { bd = d; b = q; } } e.tg = b; e.td = bd; e.see = bd < 13 && G.los(e.x, e.z, b.x, b.z); if (e.state === 'idle' && ((e.see && bd < (Math.abs(wrap(Math.atan2(b.x - e.x, b.z - e.z) - e.va)) < 1.4 ? 10 : 5) * (b.pr ? 0.45 : b.cr ? 0.7 : 1)) || bd < (b.pr ? 1.6 : 2.5))) wake(e); else if (e.state === 'alert') e.state = 'engage'; }
      if (e.state === 'idle') { if ((e.wt -= dt) <= 0) { e.wt = rnd(3, 9); e.wa = Math.random() < 0.45 ? rnd(-PI, PI) : null; } if (e.wa != null) { step(e, Math.sin(e.wa), Math.cos(e.wa), 0.42, dt); if (e.blk) e.wa = null; } else { HD.play(e, e.idc, rnd(0, 3)); e.rate = 1; } continue; }
      if (e.wk > 0) { e.wk -= dt; if (e.tg) turn(e, Math.atan2(e.tg.x - e.x, e.tg.z - e.z), 3, dt); if (e.an.n !== 'wake') HD.play(e, 'wake', 0, 8); e.rate = 1.15; continue; }
      // 공격
      const b = e.tg, d = b ? hyp(b.x - e.x, b.z - e.z) : 99, reach = 1.02 * e.sc + 0.12;
      if (e.at >= 0) { e.at += dt; if (b) turn(e, Math.atan2(b.x - e.x, b.z - e.z), 5, dt); if (!e.hit && e.at > 0.5) { e.hit = 1; if (b && !b.down && d < reach + 0.4 && e.stag <= 0 && play) { Zm.bites = (Zm.bites | 0) + 1; X.damage(b, rnd(...e.dmg) * Zm.guard, e); } } if (e.at > 0.98) { e.at = -1; e.cd = rnd(0.35, 0.8); } continue; }
      if (b && !b.down && d < reach && e.cd <= 0 && e.stag <= 0 && G.los(e.x, e.z, b.x, b.z)) { e.at = 0; e.hit = 0; HD.play(e, 'atk' + ((Math.random() * 4) | 0), 0, 7); e.rate = 1; vo('zatk', e, 0.35); continue; }
      if (e.hT > S.time + 0.05 && e.an.n === e.hc) continue; // 맞고 휘청이는 동안은 못 움직인다
      let dx = 0, dz = 0; const F = Zm.lure && !(e.see && e.td < 7) && hyp(Zm.lure.x - e.x, Zm.lure.z - e.z) < 30 ? Zm.lure.flow : Zm.flow;
      if (F === Zm.flow && b && d < 8 && e.see && G.walkLine(e.x, e.z, b.x, b.z, 0.26)) { dx = (b.x - e.x) / d; dz = (b.z - e.z) / d; if (d < reach * 0.8) { HD.play(e, 'idle', rnd(0, 2)); e.rate = 1; turn(e, Math.atan2(dx, dz), 5, dt); continue; } }
      else { const cx = Math.floor(e.x), cz = Math.floor(e.z), c0 = F[cx + cz * W]; let bi = -1, bv = c0; for (let k = 0; k < 8; k++) { const nx = cx + DX[k], nz = cz + DZ[k]; if (nx < 0 || nz < 0 || nx >= W || nz >= H) continue; const j = nx + nz * W, v = F[j]; if (v < bv && (k < 4 || (G.t[nx + cz * W] === 0 && G.t[cx + nz * W] === 0))) { bv = v; bi = j; } }
        const vl = G.vl && G.vl.get(cx + cz * W); if (vl) { const L = vl.find((q) => F[q.b] + ZV <= c0 && G.vlOk(q, true)); if (L) { const tx = L.x - L.fx * 0.36, tz = L.z - L.fz * 0.36, l = hyp(tx - e.x, tz - e.z); if (l < 0.24 || (l < 0.5 && e.blk)) { if (!S.vt.start(e, L)) { HD.play(e, 'idle', rnd(0, 2)); e.rate = 1; turn(e, Math.atan2(L.fx, L.fz), 4, dt); } } else step(e, (tx - e.x) / l, (tz - e.z) / l, e.sp * (e.stag > 0 ? 0.12 : 1), dt); continue; } } // 담을 기어 넘는다
        if (bi < 0) { HD.play(e, 'idle'); e.rate = 1; continue; } const tx = (bi % W) + 0.5, tz = ((bi / W) | 0) + 0.5, l = hyp(tx - e.x, tz - e.z) || 1; dx = (tx - e.x) / l; dz = (tz - e.z) / l;
        const D = G.door[bi] >= 0 && G.doors[G.door[bi]]; if (D && !D.open && !D.gone && l < 1.05) { // 문을 두드려 부순다
          turn(e, Math.atan2(dx, dz), 6, dt); D.hp = (D.hp ?? (D.locked ? 170 : 90)) - dt * 11; if (e.at < 0 && e.cd <= 0) { e.at = 0; e.hit = 1; HD.play(e, 'atk0', 0, 7); e.rate = 1; const h = X.hear(e.x, e.z); if (h.d < 18 && S.state === 'play') sfx.any(['door-kick-1', 'door-kick-2'], Math.max(0.04, 0.3 - h.d / 60), 0.8, { lp: h.los ? 0 : 800, pan: h.pan, rev: 0.3 }); } if (D.hp <= 0) X.destroyDoor(D, false); continue; } }
      step(e, dx, dz, e.sp * (e.stag > 0 ? 0.12 : 1), dt);
    }
    // 겹치지 않게 밀어내기
    for (const e of ZR) { if (!e.alive) continue; const cx = e.x / 0.8 | 0, cz = e.z / 0.8 | 0; for (let a = -1; a <= 1; a++) for (let q = -1; q <= 1; q++) { const L = cell.get(cx + a + (cz + q) * 256); if (L) for (const o of L) { if (o === e || !o.alive) continue; const x = e.x - o.x, z = e.z - o.z, d = hyp(x, z), m = 0.58; if (d < m && d > 1e-3) { const k = (m - d) / d * 0.28; X.move(e, x * k, z * k); } } }
      for (const b of bl) { const x = e.x - b.x, z = e.z - b.z, d = hyp(x, z); if (d < 0.68 && d > 1e-3) X.move(e, x / d * (0.68 - d), z / d * (0.68 - d)); } }
    if (play) { direct(dt); ambience(dt); } Zm.fm.uniforms.t.value = S.time; for (const f of Zm.fires) f.quaternion.copy(X.camera().quaternion);
    if (Zm.comboT > 0 && (Zm.comboT -= dt) <= 0) Zm.combo = 0; if (Zm.offer && (Zm.ot -= dt) <= 0) choose(0);
    for (const e of ZR) { const vx = (e.x - (e.bx ?? e.x)) / (dt || 1), vz = (e.z - (e.bz ?? e.z)) / (dt || 1); e.bx = e.x; e.bz = e.z; if (e.alive && Math.abs(e.x - p.x) < 9 && Math.abs(e.z - p.z) < 9 && Math.random() < 0.4) { const a = Math.atan2(vx, vz), s = Math.random() < 0.5 ? 0.11 : -0.11; S.FX.gun.foot(e.x + Math.cos(a) * s, e.z - Math.sin(a) * s, a, vx * 1.3, vz * 1.3); } } // 감염자 무리의 발에도 탄피가 차인다
    drawH(dt);
  }
  function turn(e, a, r, dt) { const d = wrap(a - e.va), m = r * dt; e.va += Math.abs(d) < m ? d : Math.sign(d) * m; e.ang = e.va; }
  // 걸음: 발을 끄는 박자에 맞춰 울컥울컥 나아가고, 멀리 있을 때는 좌우로 비틀거린다
  function step(e, dx, dz, v, dt) {
    const run = e.kind === 'run', far = Math.min(1, Math.max(0, ((e.td ?? 9) - 2.5) / 3)), n = v < 0.6 && run ? 'walk1' : e.clip, c = CLIP[n], ph = e.an.c === c ? (e.gt ?? e.an.t) * c.fps / c.n : 0;
    if (e.stT > 0) e.stT -= dt; else if (!run && Math.random() < dt * 0.05) e.stT = 0.5; const tr = e.stT > 0 ? Math.sin(e.stT / 0.5 * PI) : 0; e.lx += (tr * 0.2 - e.lx) * Math.min(1, dt * 9) * (tr > 0 ? 1 : 0); // 가끔 발이 걸린다
    const a = Math.atan2(dx, dz) + Math.sin(S.time * e.wf * (run ? 2 : 1) + e.wv) * (run ? 0.16 : 0.34) * far, su = 1 + e.lu * (run ? 0.4 : 1) * Math.sin(ph * 4 * PI + 0.6);
    turn(e, a, run ? 6 : 3.4, dt); const x0 = e.x, z0 = e.z, f = Math.max(0.35, Math.cos(wrap(Math.atan2(dx, dz) - e.va))), s = v * f * su * (1 - 0.6 * tr), w = 0.55 * far; X.move(e, (dx * (1 - w) + Math.sin(e.va) * w) * s * dt, (dz * (1 - w) + Math.cos(e.va) * w) * s * dt); e.blk = hyp(e.x - x0, e.z - z0) < v * dt * 0.15;
    const same = e.an.c === c; HD.play(e, n, rnd(0, 2)); const rt = Math.max(0.6, Math.min(run ? 2.1 : 1.75, v * (0.75 + 0.25 * su) / Math.max(0.2, c.v * e.sc))); e.gt = (same && e.gt != null ? e.gt : e.an.t) + dt * rt; // 울컥거리는 박자는 그대로 두고, 다리는 실제로 나아간 만큼 돌린다
    { const go = Math.min(4.5, hyp(e.x - (e.qx ?? x0), e.z - (e.qz ?? z0)) / (dt || 1)); e.qv = same && e.qv != null ? e.qv + (go - e.qv) * Math.min(1, dt * 22) : v; e.qx = e.x; e.qz = e.z; const f = Math.floor(e.an.t * c.fps) % c.n; e.rate = c.fv ? Math.max(0.25, Math.min(3, e.qv / (c.fv[f < 0 ? f + c.n : f] * e.sc))) : rt; }
  }
  function direct(dt) { // 무리 연출
    const n = nAlive(), T = S.time; if (Zm.queue > 0 && (Zm.qt -= dt) <= 0) { Zm.qt = 0.3; if (n < MAXA) { const sd = Zm.seed || (Zm.seed = [null, null]), q = (Zm.qi = (Zm.qi | 0) ^ 1); if (!sd[q] || Math.random() < 0.1) sd[q] = spot(14, 32); const s = sd[q]; // 두 방향에서 번갈아 온다
      if (s) for (let k = 0; k < 3 && Zm.queue > 0; k++) { const x = s.x + rnd(-2.2, 2.2), z = s.z + rnd(-2.2, 2.2); if (G.circleBlocked(x, z, 0.3)) continue; Zm.queue--; spawn(x, z, mixK(Zm.qk), false); } if (s && !offscreen(s.x, s.z)) sd[q] = null; } }
    if ((Zm.trickle -= dt) <= 0) { Zm.trickle = rnd(4, 7); if (world) { if (n < 26 && !Zm.quiet && ZR.filter((e) => e.alive && e.state === 'idle' && G.roomAt(e.x, e.z)?.outdoor).length < 9) { const s = spot(24, 60); if (s && G.roomAt(s.x, s.z).outdoor) spawn(s.x, s.z, Math.random() < 0.15 ? 'run' : 'walk', true); } } else if (n < 40 * F0 && T > 12) for (let k = 0, c = 3 + Math.min(5, T / 70); k < c; k++) { const s = spot(16, 34); if (s) spawn(s.x, s.z, mixK(0.36), false); } }
    if (Zm.phase === 'hold' || Zm.phase === 'board') { const p = S.player, v = TOWN.van, a = p.slots[0], b = p.slots[1]; Zm.sup = (Zm.sup ?? 10) - dt; // 밴 적재함 탄약: 곁에 있으면 10초마다 채운다
      if (Zm.sup <= 0 && !p.down && Math.abs(p.x - v.x) < 3.2 && Math.abs(p.z - v.z) < 5.7 && (a.mags < 8 || b.mags < 4)) { Zm.sup = 10; a.mags = Math.max(a.mags, Math.min(8, a.mags + 3)); b.mags = Math.max(b.mags, Math.min(4, b.mags + 1)); sfx.kit('pouch', 0.45); hud.banner('', '탄약 보급'); } }
    if (Zm.phase === 'hold') { const v = TOWN.van, in_ = alive().some((b) => hyp(b.x - v.x, b.z - v.z) < 13); if (in_) { const h0 = Zm.hold; Zm.hold -= dt; if ((Zm.hw -= dt) <= 0) { Zm.hw = 10; Zm.queue += Math.round(32 * F0); Zm.qk = 0.35 + (60 - Zm.hold) / 200; Zm.seed = null; Zm.wave++; } if (h0 > 30 && Zm.hold <= 30) X.radio('본부', '절반 지났다. 자리를 지켜라.'); if (h0 > 10 && Zm.hold <= 10) X.radio('본부', '10초! 탑승 준비!'); }
      if (Zm.hold <= 0) { Zm.phase = 'board'; Zm.queue = Math.min(Zm.queue, 10); sfx.any(['z:car-start'], 0.7, 1); hud.banner('시동 완료', '밴에 붙어 F — 탈출'); X.radio(S.player.call, '시동 걸렸다! 전원 탑승!'); } }
  }
  function ambience(dt) {
    const p = S.player; if ((Zm.groan -= dt) <= 0) { Zm.groan = rnd(0.9, 2.6); const L = ZR.filter((e) => e.alive && !e.hide && hyp(e.x - p.x, e.z - p.z) < 13); if (L.length) { const e = pick(L), h = X.hear(e.x, e.z); sfx.any(GR, Math.max(0.03, 0.2 - h.d / 75), e.kind === 'big' ? 0.78 : rnd(0.94, 1.12), { pan: h.pan, rev: 0.2, lp: h.los ? 5200 : 900 }); } }
    if ((Zm.amb -= dt) <= 0) { Zm.amb = rnd(22, 46); sfx.any([Math.random() < 0.6 ? 'z:crow' : 'z:siren-far'], rnd(0.07, 0.13), 1, { pan: rnd(-0.8, 0.8), rev: 0.5 }); }
    let fd = 99; for (const f of Zm.fires) fd = Math.min(fd, hyp(f.position.x - p.x, f.position.z - p.z)); sfx.loop('z:fire-loop', Math.max(0, 0.3 * (1 - fd / 11))); { const vd = hyp(TOWN.van.x - p.x, TOWN.van.z - p.z), on = Zm.phase === 'board' ? 1 : Zm.phase === 'hold' ? 0.55 : 0; if (on || Zm.phase === 'done') sfx.loop('x:engine-idle', on * Math.max(0.03, 0.5 * (1 - vd / 26))); }
  }
  const near2 = () => { const p = S.player, L = Zm.phase === 'collect' && need().length ? need() : [{ x: TOWN.van.x, z: TOWN.van.z + 4, k: 'van' }]; return L.slice().sort((a, b) => hyp(a.x - p.x, a.z - p.z) - hyp(b.x - p.x, b.z - p.z))[0]; };
  function objective() {
    if (X.fd()) return X.fd().objective();
    const R = []; if (Zm.phase === 'collect') { const M = Zm.items.filter((i) => i.k !== 'med'), g = M.length - need().length; R.push(need().length ? `물자 ${M.length}개를 모아 밴으로 탈출 <em>${g}/${M.length}</em>` : '장갑 밴으로 이동 · 경찰서 옆'); if (need().length) for (const i of M) R.push(`<span class="sub">${ITEMN[i.k]} · ${i.name}</span>${i.got ? '<em>확보</em>' : ''}`); for (const i of Zm.items) if (i.k === 'med' && !i.got) R.push('<span class="sub">의료 상자 (안 해도 됨)</span>'); }
    else if (Zm.phase === 'hold') R.push(`밴 예열 <em class="${Zm.hold < 15 ? '' : 'warn'}">0:${String(Math.ceil(Math.max(0, Zm.hold))).padStart(2, '0')}</em>`); else R.push('밴 탑승 <em>F</em>');
    R.push(`제압 <em>${Zm.kills}</em>`); if (Zm.combo >= 5) R.push(`연속 제압 <em>×${Zm.combo}</em>`); hud.objective(`<div class="on">도시 탈출</div>${R.map((t) => `<div class="ob">${t}</div>`).join('')}`);
    for (const i of Zm.items) i.tag.visible = false; hud.perk(Zm.offer);
  }
  function mini(x, s, ox, oy) {
    const p = S.player; x.fillStyle = '#d8503f'; for (const e of ZR) if (e.alive && !e.hide && hyp(e.x - p.x, e.z - p.z) < 24) x.fillRect(ox + e.x * s - 1, oy + e.z * s - 1, 2, 2);
    if (X.fd()) return; const k = 0.6 + 0.4 * Math.sin(S.time * 4); x.strokeStyle = need().length ? '#c9c5b8' : `rgba(255,181,46,${k})`; x.lineWidth = 1.5; x.strokeRect(ox + TOWN.van.x * s - 3, oy + TOWN.van.z * s - 5, 6, 10);
  }
  const noise = (x, z, R) => { for (const e of ZR) if (e.alive && e.state === 'idle' && hyp(e.x - x, e.z - z) < R) wake(e); };
  // 은신처에 들어오면 쫓던 무리가 흥미를 잃는다
  const calm = () => { Zm.queue = 0; for (const e of ZR) if (e.alive && e.state !== 'idle' && !(e.see && e.td < 6)) { e.state = 'idle'; e.wt = rnd(1, 4); e.at = -1; } };
  return Object.assign(Zm, { list: ZR, safe, hits, remove, calm, setup, update, shoot, boom, hurt, use, what, choose, objective, mini, noise, goal: () => (X.fd() ? X.fd().goal() : near2()), horde, spawn, nAlive, result: () => ({ kills: Zm.kills, best: Zm.best, items: Zm.items.filter((i) => i.got).length, perks: Object.values(Zm.perks).reduce((a, b) => a + b, 0), bonus: Zm.score || 0 }), stop() { sfx.loop(null); } });
}
const DX = [1, -1, 0, 0, 1, 1, -1, -1], DZ = [0, 0, 1, -1, 1, -1, 1, -1], GR = Array.from({ length: 11 }, (_, i) => `z:groan-${i + 1}`);
