// 첨단 장비: 정찰 드론 · 투척 정찰 로봇 · FPV 자폭 드론.
// 조종하는 동안에만 화면이 기체 카메라로 바뀌고, 몸은 그 자리에 남아 맞을 수 있다. 이름·수치는 data.js 의 TECH 한 곳에 있다.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { TECH, TECHK, HANDK, TECH_KIT } from './data.js';
import { texMat } from './assets.js';
import { sfx, loadSounds, techLoop } from './audio.js';
import { techUI as UI } from './drone_ui.js';
import { hud } from './ui.js';
import { Feed, noseKit, lensOut, screenLike, soak } from './dronecam.js';
import { GFX, postScene, miniMat } from './post.js';
import { cnt } from './rpg.js';
import { makeMates } from './drone_mate.js';
import { weldRotors } from './weld.js';
import { Dog, Ugv, loadBot, botReady } from './robot_rig.js';
import { makeBots } from './robot.js';
import { makeEnemyDrones } from './edrone.js';
import { makeHand } from './handgear.js';
import { makeThermal } from './thermal.js';
const PI = Math.PI, B = import.meta.env.BASE_URL + 'assets/', hyp = Math.hypot, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rnd = (a, b) => a + Math.random() * (b - a);
const WH = 1.5, BIG = 3.3, ROOF = 1.5; // 벽·둘레 건물·지붕 높이(게임 건물은 허리 위를 잘라 보여 준다)
const FD = {}, feedOf = (k) => FD[k] || (FD[k] = new Feed(k)); // 조종 화면 영상은 기종마다 하나를 두고두고 쓴다
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// ───────── 모델과 소리: 작전에 처음 들어갈 때 뒤에서 불러온다. 없으면 임시 모양으로 돈다 ─────────
const M = {}; let asked = null;
const SND = ['scout-loop', 'fpv-loop', 'rover-loop', 'launch', 'land', 'crash', 'rover-throw', 'rover-land', 'static-loop', 'batt', 'dog-loop', 'ugv-loop', 'dog-step1', 'dog-step2', 'dog-step3', 'dog-pop', 'dog-arm', 'dog-fall'];
export function loadTech() {
  if (asked) return asked; const gl = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const one = (k) => fetch(`${B}models/tech/${k}.glb`).then((r) => (r.ok && !/html/.test(r.headers.get('content-type') || '') ? r.arrayBuffer() : null)).then((b) => b && gl.parseAsync(b, '')).then((g) => { if (g) { g.scene.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); M[k] = g.scene; } }).catch(() => {});
  asked = Promise.all([...TECHK.filter((k) => !TECH[k].bot).map(one), loadSounds(SND.map((n) => ({ name: 't:' + n, url: `${B}audio/tech/${n}.ogg` })))]); return asked;
}
// 적 드론처럼 필요할 때만 쓰는 모델과 소리
const EX = {}; const extraLoad = (k, L = []) => EX[k] || (EX[k] = Promise.all([fetch(`${B}models/tech/${k}.glb`).then((r) => (r.ok && !/html/.test(r.headers.get('content-type') || '') ? r.arrayBuffer() : null)).then((b) => b && new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(b, '')).then((g) => { if (g) { if (k === 'espy' || k === 'ekam') weldRotors(g.scene); g.scene.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); M[k] = g.scene; } }).catch(() => {}), loadSounds(L.map((n) => ({ name: 't:' + n, url: `${B}audio/tech/${n}.ogg` })))]));
const std = (c, r = 0.6, m = 0.2) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
const FB = { // 임시 모양(모델 파일이 없을 때만)
  scout() { const g = new THREE.Group(), a = (geo, m, x, y, z, n) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); if (n) o.name = n; o.castShadow = true; g.add(o); return o; }, D = std(0x2b2f31), K = std(0x141617, 0.4, 0.4); a(new THREE.CapsuleGeometry(0.045, 0.1, 6, 14).rotateX(PI / 2), D, 0, 0.05, 0); a(new THREE.SphereGeometry(0.022, 14, 10), K, 0, 0.035, 0.1, 'cam'); [[1, 1], [-1, 1], [1, -1], [-1, -1]].forEach(([x, z], i) => { const r = a(new THREE.CylinderGeometry(0.008, 0.008, 0.17, 8).rotateZ(PI / 2), D, x * 0.075, 0.055, z * 0.07); r.rotation.y = -x * z * 0.75; a(new THREE.CylinderGeometry(0.016, 0.016, 0.03, 12), K, x * 0.14, 0.065, z * 0.13); a(new THREE.BoxGeometry(0.15, 0.003, 0.013), K, x * 0.14, 0.085, z * 0.13, 'rotor' + i); }); return g; },
  fpv() { const g = FB.scout(), o = new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.13, 6, 14).rotateX(PI / 2), std(0x5a5a34, 0.7, 0.1)); o.position.set(0, 0.01, 0.03); o.castShadow = true; g.add(o); return g; },
  rover() { const g = new THREE.Group(), a = (geo, m, x, y, z, n) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); if (n) o.name = n; o.castShadow = true; g.add(o); }, D = std(0x2a2e2c), T = std(0x111213, 0.95, 0); a(new THREE.CylinderGeometry(0.035, 0.035, 0.16, 20).rotateZ(PI / 2), D, 0, 0.06, 0); a(new THREE.BoxGeometry(0.05, 0.03, 0.02), std(0x0c0d0e, 0.2, 0.5), 0, 0.075, 0.035, 'cam'); for (const [x, n] of [[-0.1, 'wheelR'], [0.1, 'wheelL']]) a(new THREE.CylinderGeometry(0.06, 0.06, 0.035, 26).rotateZ(PI / 2), T, x, 0.06, 0, n); return g; },
};
FB.espy = FB.ekam = FB.fpv; FB.jam = FB.radar = FB.rover;
export const techMesh = (k) => { if (TECH[k] && TECH[k].bot) { if (!botReady(k)) { loadBot(k); return FB.rover(); } const b = k === 'dog' ? new Dog('') : new Ugv(); b.update(0.016, { x: 0, z: 0, yaw: 0, pose: 'lie' }); for (let i = 0; i < 90 && k === 'dog'; i++) b.update(0.03, { x: 0, z: 0, yaw: 0, pose: 'lie' }); return b.g; } const g = (M[k] || FB[k]()).clone(true); if (!M[k]) TECH[k] && TECH[k].hand ? extraLoad(k) : loadTech(); return g; };
// 회전 날개가 도는 원판: 가장자리로 갈수록 옅은 줄무늬
let discT = null; function discTex() {
  if (discT) return discT; const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), im = x.createImageData(128, 128);
  for (let j = 0; j < 128; j++) for (let i = 0; i < 128; i++) { const dx = i - 63.5, dy = j - 63.5, r = hyp(dx, dy) / 62, a = Math.atan2(dy, dx), q = (j * 128 + i) * 4; im.data[q] = im.data[q + 1] = im.data[q + 2] = 40; im.data[q + 3] = r > 1 ? 0 : 255 * (0.1 + 0.16 * Math.pow(Math.abs(Math.cos(a)), 7) + (r > 0.94 ? 0.1 : 0)) * Math.min(1, r * 4) * Math.min(1, (1 - r) * 14); }
  x.putImageData(im, 0, 0); discT = new THREE.CanvasTexture(c); return discT;
}
function body(k) {
  const g = new THREE.Group(), m = techMesh(k), R = [], Wh = []; let cam = null; g.add(m); m.updateMatrixWorld(true);
  m.traverse((o) => { if (/^rotor\d$/.test(o.name)) R.push(o); else if (/^wheel[LR]$/.test(o.name)) Wh.push(o); else if (o.name === 'cam') cam = o; });
  const bx = new THREE.Box3(), v = new THREE.Vector3(), dm = R.length ? new THREE.MeshBasicMaterial({ map: discTex(), transparent: true, depthWrite: false, side: THREE.DoubleSide, opacity: 0 }) : null, bm = [];
  R.forEach((o, i) => { bx.setFromObject(o); bx.getSize(v); const d = new THREE.Mesh(new THREE.CircleGeometry(Math.max(v.x, v.z) / 2, 40).rotateX(-PI / 2), dm); bx.getCenter(v); d.position.copy(v); d.renderOrder = 7; m.add(d); o.userData.dir = i === 0 || i === 3 ? 1 : -1; o.userData.disc = d; o.traverse((q) => { if (q.isMesh) { q.material = q.material.clone(); q.material.transparent = true; bm.push(q.material); q.castShadow = false; } }); });
  const c = cam ? cam.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3(0, 0.05, 0.1); let wr = 0.06; if (Wh[0]) { bx.setFromObject(Wh[0]); wr = Math.max(0.03, bx.getSize(v).y / 2); } bx.setFromObject(m); const box = bx.clone();
  return { g, R, Wh, dm, bm, cam: c, h: box.max.y, lift: -box.min.y, wr, spin: 0 };
}

export function makeTech(X) { // X: { S, G, scene, camera(), camT, keys, mouse, canvas, radio, gest, hear, noise, damage, destroyDoor, blast, decal, shootAt, throwAim, secure, walls, label }
  const { S, G, scene } = X, W = G.W, H = G.H, town = !!S.town, T = { list: [], ctl: null, pick: false, aim: null, bat: {}, eye: null, axes: [], sig: 0, fin: null, have: { ...TECH_KIT[S.mission.world ? 'world' : S.mission.zombie ? 'zombie' : 'room'] }, lv: S.save && S.save.ops ? S.save.ops[0].lvl : 1, spots: 0 };
  for (const k of [...TECHK, ...HANDK]) if ((TECH[k].lv || 0) > T.lv) T.have[k] = 0; let B = null;
  const P = () => S.player, own = (u) => u.by || S.player, inB = (x, z) => x >= 0 && z >= 0 && x < W && z < H, cell = (x, z) => Math.floor(x) + Math.floor(z) * W, covered = (x, z) => { if (!town || !inB(x, z)) return false; const r = G.roomAt(x, z); if (r) return !r.outdoor; const d = G.doorAt(x, z); return !!d && !d.rooms.some((id) => id >= 0 && G.rooms[id].outdoor); };
  // 기체 재질의 셰이더를 뒤에서 미리 만든다. 장면과 같은 조명·그리기 대상으로 맞춰야 나중에 다시 만들지 않는다
  let prT = null; const prep = (k) => { const g = body(k).g; if (k === 'fpv') g.add(noseKit()); return stage(g); };
  // 셰이더가 다 만들어진 뒤, 땅 밑에서 한 화면에 한 조각씩 실제로 그려 본다. 그래야 꼭짓점·그림자·그림까지 올라가 처음 나타날 때 멈칫하지 않는다
  let sqW = 0, sqT = 0, sqF = -1; const SQ = [], nap = (t) => new Promise((r) => setTimeout(r, t)); const stage = async (g, keep) => {
    const L = [], seen = new Set(); g.traverse((o) => { if (o.isMesh || o.isSprite) L.push(o); }); for (const o of L) { const key = [].concat(o.material).map((m) => m.uuid).join() + !!o.isSkinnedMesh + !!o.isInstancedMesh; if (seen.has(key)) continue; seen.add(key); await Promise.race([compile(o, L.length > 1), nap(5000)]); await nap(40); if (T.off) return; }
    return new Promise((ok) => { const q = { g, keep, y: g.position.y, i: 0, L: L.map((o) => [o, o.visible, o.frustumCulled]), ok }; for (const o of L) { o.visible = false; o.frustumCulled = false; } if (keep) g.visible = true; g.position.y = -60; if (!g.parent) scene.add(g); SQ.push(q); }); }, unstage = (q) => { for (const [o, v, f] of q.L) { o.visible = v; o.frustumCulled = f; } q.g.position.y = q.y; if (q.keep) q.g.visible = false; else scene.remove(q.g); SQ.splice(SQ.indexOf(q), 1); q.ok(); }, stageStep = () => { const t = performance.now(), dt = t - sqT, f = X.R.info.render.frame; if (dt < 4 || f === sqF) return; sqT = t; sqF = f; const ld = S.hold || S.ldHold; /* 배치 화면 뒤에서는 쉬지 않는다 */ if (!ld && dt > 30 && SQ[0].i) sqW = 7; if (sqW-- > 0 && !ld) return; const q = SQ[0]; /* 한 조각이 무거웠으면 몇 화면 쉰다 */ if (q.i) q.L[q.i - 1][0].visible = false; if (q.i >= q.L.length) unstage(q); else q.L[q.i++][0].visible = true; };
  // 첫 기체를 꺼낼 때 멈칫하지 않게 그림을 한 장씩 나눠 미리 올린다
  loadTech().then(() => { const Q = new Set(); for (const k of TECHK) if (M[k]) M[k].traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) for (const i in m) if (m[i] && m[i].isTexture && m[i].image) Q.add(m[i]); }); const L = [...Q], go = () => { const t = !T.off && L.shift(); if (!t) return; X.R.initTexture(t); setTimeout(go, 90); }; go(); let i = 0; const wm = () => { if (T.off || i >= TECHK.length) return; if (!T.ctl && !S.bld && !S.ldHold) { const k = TECHK[i++]; if (!TECH[k].bot) { feedOf(k).warm(X.R).then(() => prep(k)).then(() => setTimeout(wm, 300)); return; } T.botWarm(); } setTimeout(wm, 700); }; const w0 = () => { if (T.off) return; if (S.bld || S.ldHold) { setTimeout(w0, 300); return; } soak(X.R, miniMat(), screenLike()).then(() => T.padWarm()).then(wm, wm); }; setTimeout(w0, 1200); });
  // 창문: 창이 붙은 벽 칸은 창 높이에서 들여다볼 수 있다
  const WIN = new Map(); if (town) for (const [x, z, w, a] of S.town.wins || []) { if (a) continue; for (let i = Math.floor(x - w / 2 + 0.3); i <= Math.floor(x + w / 2 - 0.3); i++) { const c = i + (Math.round(z) - 1) * W; if ((G.t[c] === 1 || (G.win && G.win.has(c))) && !(G.big && G.big[c])) WIN.set(c, { x: i + 0.5, z: Math.round(z), in: G.room[c - W] }); } }

  // ───────── 개수: 도시에서는 가방, 다른 작전에서는 작전마다 정해진 지급품 ─────────
  const n = (k) => (S.fd && S.fd.tcount ? S.fd.tcount(k) : T.have[k] || 0), set = (k, v) => { if (S.fd && S.fd.tset) S.fd.tset(k, v); else T.have[k] = v; }, out = (k) => (k === 'fpv' ? (n(k) > 0 ? undefined : T.list.filter((u) => u.k === k && u.mode === 'idle').sort((a, b) => b.bat - a.bat)[0]) : T.list.find((u) => u.k === k && u.mode !== 'dead' && !u.by)); // 자폭 드론은 가진 것을 먼저 띄우고, 다 떨어지면 내려놓은 것에 다시 연결한다
  T.count = n; T.total = (k) => n(k) + T.list.filter((u) => u.k === k && u.mode !== 'dead').length;
  T.room = (k) => T.total(k) < TECH[k].cap;
  // ───────── 막힘과 시선 ─────────
  const wallH = (x, z) => { if (!inB(x, z)) return 99; const i = cell(x, z); if (G.t[i] === 1 || (G.win && G.win.has(i) && !G.win.get(i).open)) return town && G.big[i] ? BIG : town ? WH : 99; const d = G.door[i]; if (d >= 0) { const D = G.doors[d]; if (!D.open && !D.gone && !T.thru) return town ? WH : 99; } return 0; };
  const coverH = (x, z) => { if (!inB(x, z)) return 0; const i = cell(x, z); if (G.t[i] !== 2) return 0; return town && S.town.carAt && S.town.carAt(i) >= 0 ? 1.4 : 0.82; };
  function hitAt(x, z, y, r, fly) { // 기체가 이 자리에 있을 수 없으면 까닭을 돌려준다
    for (let j = Math.floor(z - r); j <= Math.floor(z + r); j++) for (let i = Math.floor(x - r); i <= Math.floor(x + r); i++) { const cx = i + 0.5, cz = j + 0.5, h = wallH(cx, cz); if (y < h + (fly ? 0.12 : 0)) return 'wall'; if (y < coverH(cx, cz)) return 'cover'; if (fly && covered(cx, cz) && y > ROOF - 0.14 && y < ROOF + 0.2) return 'roof'; }
    return null;
  }
  // (x,y,z) → (a,b,c) 가 눈으로 보이는가. 창이 난 벽은 창 높이에서 통과한다
  function see(x, y, z, a, b, c) {
    const d = hyp(a - x, c - z), k = Math.max(1, Math.ceil(d / 0.3)); let py = y, cw = -1;
    for (let i = 1; i < k; i++) { const f = i / k, px = x + (a - x) * f, pz = z + (c - z) * f, qy = y + (b - y) * f; if (!inB(px, pz)) { py = qy; continue; } const ci = cell(px, pz); if (qy < wallH(px, pz)) { if (WIN.has(ci) && qy > 0.35 && qy < 1.32 && (cw < 0 || cw === ci)) cw = ci; else return false; }
      if (town && (py - ROOF) * (qy - ROOF) < 0) { const r = G.roomAt(px, pz); if (r && !r.outdoor && !r.revealed) return false; } py = qy; }
    if (town && (py - ROOF) * (b - ROOF) < 0) { const r = G.roomAt(a, c); if (r && !r.outdoor && !r.revealed) return false; }
    return true;
  }
  const _v = new THREE.Vector3(), onCam = (x, y, z, m = 1.02, c = X.camera(), k = T.ctl && T.ctl.k) => { _v.set(x, y, z).project(c); if (_v.z >= 1) return false; const q = k ? lensOut(k, _v.x, _v.y) : [_v.x, _v.y]; return Math.abs(q[0]) < m && Math.abs(q[1]) < m; };
  // ───────── 고르기 ─────────
  const why = (k) => { const u = out(k); if (!u && !(n(k) > 0) && T.list.some((q) => q.k === k && q.by && q.mode !== 'dead')) return '대원이 조종 중'; if (u) return u.mode === 'back' ? '돌아오는 중' : ''; if (TECH[k].bot && n(k) > 0 && B.no(k)) return B.no(k); if (!(n(k) > 0)) { if (!S.mission.world) return '다 썼다'; const R = S.save.rpg, c = (q) => cnt(R.stash, q); return c(k) ? '보관함에 있음' : TECH[k].bot && (c(k + 'x') || n(k + 'x')) ? '상점에서 수리' : '상점에서 구입'; } if ((T.bat[k] ?? 1) < 0.15) return '충전 중'; return ''; };
  T.open = (x, y, w) => { if (T.ctl) return; const p = P(); if (S.state !== 'play' || p.down || p.act) return; T.aim = null; T.pick = true; X.mouse.down = false; T.botWarm(); for (const k of HANDK) if (n(k) > 0) T.hand.warm(k); T.pkL = null; const L = cards(); T.pkL = JSON.stringify(L); UI.pick(L, x, y, { choose: T.choose, cancel: T.cancel, att: T.att }); sfx.kit('pouch', 0.4); };
  const cards = () => ([...TECHK, ...HANDK].filter((k) => !TECH[k].lv || TECH[k].lv <= T.lv || T.total(k) > 0).map((k) => ({ k, att: k === 'dog' ? T.att() : '', lock: k === 'dog' && !!out(k), ...TECH[k], use: T.hand.k === k, qk: S.qk ? S.qk.keyOf(k) : '', c: n(k), re: !!out(k), no: why(k), bat: out(k) ? out(k).bat : T.bat[k] ?? 1, mno: n(k) > 0 || (TECH[k].bot && out(k)) ? (TECH[k].bot && why(k)) || T.mateNo() : '가진 것 없음' })));
  T.cancel = () => { T.pick = false; UI.pick(null); if (T.aim) { T.aim = null; line(false); hud.banner('', '던지기 취소'); } };
  T.choose = (k, mate) => {
    held = null; T.pick = false; UI.pick(null); const p = P(); if (S.state !== 'play' || S.paused || p.down || p.act || T.ctl) return false; const w = why(k); if (w) { sfx.fx('err'); hud.banner('', `${TECH[k].n} · ${w}`); return false; }
    if (TECH[k].hand) return T.hand.take(k); T.hand.put(1);
    if (mate) { if (!(n(k) > 0) && !(TECH[k].bot && out(k))) { sfx.fx('err'); return false; } return T.sendAim(k); }
    const u = out(k); if (u) { if (u.bat <= 0.02) { hud.banner('', '배터리가 떨어졌다 — 가서 F 로 회수'); return false; } start(u); return true; }
    if (k === 'rover') { T.aim = { k }; UI.tip('왼쪽 누르기 던지기 · 오른쪽 누르기 취소'); return true; }
    const a = p.ang, q = seat(p, a, TECH[k].bot ? 0 : 1.25), u2 = add(k, q.x, TECH[k].bot ? 0 : 1.25, q.z, a); set(k, n(k) - 1); if (u2.D.bot) { X.gest(p, 'grab'); snd('dog-arm', u2, 0.5); start(u2); return true; } X.gest(p, 'grab'); snd('launch', u2, 0.7); start(u2); return true;
  };
  // 띄울 자리: 앞쪽 빈 곳 가운데 대원과 겹치지 않고 앞이 트인 데를 고른다
  function seat(p, a, y = 1.25) {
    let b = { x: p.x, z: p.z }, bs = -1e9; const L = S.units.filter((m) => m.alive && !m.isPlayer && m.mesh.visible), fx = Math.sin(a), fz = Math.cos(a);
    for (const w of [0, 0.35, -0.35, 0.7, -0.7, 1.1, -1.1, 1.6, -1.6]) for (const d of [0.45, 0.8, 1.2]) { const x = p.x + Math.sin(a + w) * d, z = p.z + Math.cos(a + w) * d; if (hitAt(x, z, y, y ? 0.18 : 0.24, !!y) || !G.los(p.x, p.z, x, z)) continue; let s = -Math.abs(w) * 0.5 - d * 0.2; for (const t of [0, 0.5, 1, 1.5]) if (coverH(x + fx * t, z + fz * t)) s -= 0.7; for (const m of L) { const mx = m.x - x, mz = m.z - z, q = hyp(mx, mz), f = mx * fx + mz * fz, l = Math.abs(mx * fz - mz * fx); if (q < 0.85) s -= 1 + 4 * (0.85 - q); if (f > 0 && f < 2.4 && l < 0.35 + f * 0.45) s -= 1.6 * (1 - f / 3); } if (s > bs) { bs = s; b = { x, z }; } }
    return b;
  }
  function add(k, x, y, z, yaw) { const b = TECH[k].bot ? B.body(k) : body(k), D = TECH[k], u = { k, D, x, y, z, yaw, pitch: k === 'scout' ? -0.35 : 0, vx: 0, vy: 0, vz: 0, roll: 0, bat: T.bat[k] ?? 1, hp: D.hp, mode: 'air', b, wantY: k === 'scout' ? (covered(x, z) || !town ? 1.12 : 5) : 1.3, t0: S.time, ns: 0, ev: {} }; b.g.position.set(x, y, z); b.g.rotation.y = yaw; scene.add(b.g); T.list.push(u); return D.bot ? B.init(u) : u; }
  function drop(u) { scene.remove(u.b.g); if (u.b.r) u.b.r.dispose(); if (u.kit) { scene.remove(u.kit); u.kit.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); u.kit = null; } const i = T.list.indexOf(u); if (i >= 0) T.list.splice(i, 1); techLoop('t:' + u.k + '-loop', 0); }
  function stow(u) { T.bat[u.k] = u.bat; if (u.D.bot) B.stow(u); drop(u); set(u.k, n(u.k) + 1); sfx.pick({ k: u.k }, 0.4); }
  const snd = (nm, u, v = 0.6) => { const h = X.hear(u.x, u.z), own = T.ctl === u; sfx.any(['t:' + nm], own ? v : v * Math.max(0.04, 1 - h.d / 26), 1, own ? { rev: 0.05 } : { pan: h.pan, rev: 0.2, lp: h.los ? 0 : 1100 }); };

  // ───────── 던지기 (정찰 로봇) ─────────
  let ring = null; function line(on) { const L = S.thr.line; L.visible = on; if (!ring) { ring = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.25, 40).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.8, depthTest: false, depthWrite: false })); ring.renderOrder = 30; scene.add(ring); } ring.visible = on; if (!on) UI.tip(''); }
  const rgb = new THREE.Color(); function ringAt(on, x, z, c, s) { if (!on) { line(false); return; } line(true); S.thr.line.visible = false; ring.position.set(x, 0.05, z); ring.scale.setScalar(s); ring.material.color.copy(rgb.setHex(c)); }
  function aimStep() { if (T.aim.m) { T.aimMate(); return; } const p = P(), a = X.throwAim(p), L = S.thr.line, q = L.geometry.attributes.position, c = q.count; for (let i = 0; i < c; i++) { const f = i / (c - 1); q.setXYZ(i, p.x + (a.tx - p.x) * f, 1.2 + Math.sin(f * PI) * 0.8 - f * 1.1, p.z + (a.tz - p.z) * f); } q.needsUpdate = true; line(true); ring.scale.setScalar(1); ring.material.color.setHex(0xffd27a); ring.position.set(a.tx, 0.05, a.tz); T.aim.a = a; }
  function toss() { const a = T.aim.a, p = P(), k = T.aim.k; T.aim = null; line(false); if (!a || !(n(k) > 0)) return; const yaw = Math.atan2(a.tx - p.x, a.tz - p.z), u = add(k, p.x + Math.sin(yaw) * 0.4, 1.4, p.z + Math.cos(yaw) * 0.4, yaw); set(k, n(k) - 1); u.mode = 'toss'; u.f = [u.x, 1.4, u.z, a.tx, a.tz, 0]; X.gest(p, 'grab'); p.fireCd = Math.max(p.fireCd, 0.5); snd('rover-throw', u, 0.7); X.radio(p.call, '정찰 로봇 투입.'); }

  // ───────── 조종 시작과 끝 ─────────
  // 카메라에 붙은 대원은 그림만 감춘다. 몸에 달린 총 라이트까지 끄면 조명 수가 바뀌어 셰이더를 전부 다시 만드느라 화면이 멈춘다
  const nearB = new Map(), ghost = (m) => { const L = []; m.mesh.traverse((o) => { if (o.isMesh || o.isSprite) { L.push([o, o.layers.mask]); o.layers.mask = 0; } }); nearB.set(m, L); }, unghost = (m) => { for (const [o, k] of nearB.get(m)) o.layers.mask = k; nearB.delete(m); };
  const hid = new Set(); let lockT = 0, lk = false, capB = null, tops = null, spotN = null;
  function start(u) {
    const p = P(); if (!u.D.gnd) { if (u.y < 0.5) u.vy = 2.4; u.y = Math.max(u.y, 0.35); u.wantY = Math.max(u.wantY, 1.12); } u.land = null; u.push = 0; loose(u, u.D.bot ? 0.2 : u.D.gnd ? 0.14 : 0.18, !u.D.gnd); if (u.D.bot) { u.fol = 0; u.post = 1; u.lie = false; u.wk = null; u.vh = null; } T.ctl = u; u.mode = 'ctl'; u.t0 = S.time; u.hurt = p.hurtT ?? -99; spotN = new Set(); X.freeze(); p.gCh = null; p.heal = null; endT = 0; if (!p.fp) { p.fp = { ...X.tac().nook(p, 1.7), t: 0, cr: p.cr, pr: p.pr }; p.cr = true; p.pr = false; sfx.kit('kneel', 0.4); } T.mx = T.my = 0; T.edge = null; lk = false; T.wantMark = 0;
    T.eye = { x: u.x, z: u.z, ang: u.yaw, down: false, isPlayer: true, tech: 1 }; finEnd(); { const f = feedOf(u.k); f.first = true; f.end = null; f.jolt = 0; f.lastO = -1; f.t = Math.random() * 20; } u.zoom = u.zm = 1; u.vy2 = u.yaw; u.vp2 = u.pitch; u.lean = u.k === 'fpv' ? 0.14 : 0; u.alt2 = !!(u.D.gnd && (S.mission.night || S.mission.zombie || town)); u.say = null; u.wn = null; document.getElementById('hud').classList.add('tech'); UI.show(u.k, u.D, u.att); X.canvas.style.cursor = 'none';
    try { const q = X.canvas.requestPointerLock(); if (q && q.catch) q.catch(() => {}); } catch (e) { /* 잠금이 안 되면 마우스 이동만으로 조종한다 */ }
    lockT = performance.now(); sfx.fx('nvon'); u.cnt = counts();
  }
  let endT = 0; const p0h = () => P().hurtT ?? -99;
  // 부딪힘·격추·끊김은 화면이 멈췄다가 잡음으로 끝난다. 그동안에도 게임은 흐르고 몸은 이미 움직일 수 있다
  function finEnd() { if (!T.fin) return; T.fin = null; const h = document.getElementById('hud'); if (h && !T.ctl) h.classList.remove('tech'); }
  // 어떤 까닭으로든 조종이 끝나면 여기로 온다: 화면·커서·키를 바로 원래대로
  function stop(why2) {
    const u = T.ctl; if (!u) return; { const p = P(); if (p.fp) { p.cr = p.fp.cr; p.pr = false; p.fp = null; p.moving = false; } } T.ctl = null; T.eye = null; endT = performance.now(); X.freeze(); lk = false; try { if (document.pointerLockElement) document.exitPointerLock(); } catch (e) { /* */ }
    X.canvas.style.cursor = ''; UI.hide(); if (/^(blow|dead|sig|bat)$/.test(why2) && S.state === 'play' && T.src) { T.fin = feedOf(u.k); T.fin.finish(why2); T.fin.hurt = p0h(); } else { const h = document.getElementById('hud'); if (h) h.classList.remove('tech'); } cabin(false); if (u.kit) u.kit.visible = false; for (const o of hid) o.visible = true; hid.clear(); for (const m of [...nearB.keys()]) unghost(m); const c = X.camera(), p = P(); c.rotation.order = 'XYZ'; c.aspect = innerWidth / innerHeight; c.updateProjectionMatrix(); X.camT.set(p.x, 0, p.z); techLoop('t:static-loop', 0); if (X.mouse.rx != null) { X.mouse.x = X.mouse.rx; X.mouse.y = X.mouse.ry; } S.fv = null;
    for (const r of G.rooms) if (r.peek > S.time && !r.revealed && !r.outdoor) { r.peek = S.time + (T.mk || TECH.mark); if (r.top) r.top.visible = false; r.fog.material.opacity = 0.45; if (r.props) for (const m of r.props) m.visible = true; }
    if (S.state !== 'play') return; if (why2 === 'hit') hud.banner('피격', '조종을 멈췄다'); else if (why2 === 'bat') hud.banner('', '배터리 소진'); else if (why2 === 'sig') hud.banner('', '신호 끊김');
    const live = [...spotN].filter((e) => e.alive), rd = live.filter((e) => e.team === 'red' && !e.zed && e.state !== 'surrender').length, cv = live.filter((e) => e.team === 'civ').length, zd = live.filter((e) => e.zed).length; if (u.k !== 'fpv' && (rd || cv || zd) && !p.down) X.radio(p.call, `정찰 확인 — ${[rd ? `무장 ${rd}명` : '', cv ? `인질 ${cv}명` : '', zd ? `감염자 ${zd}` : ''].filter(Boolean).join(', ')}.`);
    if (u.mode === 'ctl') { u.mode = u.k === 'scout' ? (u.bat > 0 ? 'back' : 'fall') : u.k === 'fpv' ? 'fall' : 'idle'; u.path = null; u.bt = 0; u.vx = u.vz = 0; if (u.k === 'fpv' && !why2) hud.banner('', `${u.D.n} 내려앉음 — F 로 회수`); }
  }
  T.stop = stop; T.toss = () => { if (T.aim && !T.aim.m) { if (!T.aim.a) aimStep(); toss(); } };
  T.guard = () => { if (SQ.length && !T.ctl) stageStep(); const F = S.fd, p = P(); if (T.fin && (S.state !== 'play' || S.paused || S.hold || S.eod || S.cine || p.down || (F && (F.open || F.hq)) || (p.hurtT ?? -99) > (T.fin.hurt ?? 1e9))) finEnd(); if ((T.ctl || T.pick || T.aim) && (S.state !== 'play' || S.paused || S.hold || S.eod || S.cine || p.down || p.act || (F && (F.open || F.hq)))) { const c = T.ctl; if (c) stop(p.down ? 'hit' : 'win'); if (T.pick || T.aim) { T.pick = false; UI.pick(null); T.aim = null; line(false); } } T.camGuard(); };
  document.addEventListener('pointerlockchange', T.plc = () => { if (document.pointerLockElement === X.canvas) lk = true; else if (T.ctl && lk) { lk = false; stop(); } });

  // ───────── 입력: 먹은 입력은 true ─────────
  // 1~3: 짧게 누르면 내가, 길게 누르면 대원이 조종한다
  let held = null; document.addEventListener('keyup', T.kup = (e) => { if (!held || e.code !== held.c) return; const h = held; held = null; if (T.pick && !h.done) UI.choose(h.i); });
  T.key = (c) => {
    if (c === 'KeyK' && !T.pick && !T.aim && S.state === 'play' && !(S.fd && (S.fd.open || S.fd.hq))) return T.camKey();
    if (T.pick) { if (c === 'Escape' || c === 'KeyC') T.cancel(); else if (/^Digit[1-7]$/.test(c)) { if (!held) held = { c, i: +c[5] - 1, t: performance.now() }; } else if (c === 'Tab' || c === 'KeyM' || c === 'KeyI') { T.cancel(); return false; } return !/^Key[WASD]$|^Shift/.test(c); }
    if (T.aim) { if (c === 'Escape') { T.cancel(); return true; } return false; }
    if (T.ctl) { if (c === 'Escape') { stop(); return true; } if (c === 'Tab' || c === 'KeyM' || c === 'KeyI') { stop(); return false; } if (c === 'KeyN' && T.ctl.k !== 'fpv') { T.ctl.alt2 = !T.ctl.alt2; feedOf(T.ctl.k).first = true; sfx.fx('nvon'); return true; } if (!/^Key[WASD]$|^Shift|^Space$/.test(c)) return true; X.keys[c] = true; return true; }
    if (T.hand.key(c)) return true; return c === 'Escape' && performance.now() - endT < 260;
  };
  T.move = (e) => { if (!T.ctl) return false; if (performance.now() - lockT > 60) { T.mx += clamp(e.movementX || 0, -260, 260); T.my += clamp(e.movementY || 0, -260, 260); } T.edge = lk ? null : [e.clientX / innerWidth, e.clientY / innerHeight]; X.mouse.rx = X.mouse.rx ?? e.clientX; return true; };
  T.down = (e) => { if (T.pick) { if (e.button === 2) T.cancel(); return true; } if (T.aim) { if (e.button === 0) { if (T.aim.m) T.send(); else toss(); } else if (e.button === 2) T.cancel(); return e.button !== 1; } if (T.ctl) { if (e.button === 2) stop(); else if (e.button === 0 && T.ctl.D.bot) B.trigger(T.ctl); else if (e.button === 0 && T.ctl.k === 'fpv') blow(T.ctl, true); return true; } return !!T.fin || T.hand.down(e); };
  T.wheel = (e) => { const u = T.ctl; if (!u) { if (T.pick) UI.att(e.deltaY > 0 ? 1 : -1); return T.pick; } if (u.k === 'scout') u.zoom = clamp(u.zoom * (e.deltaY < 0 ? 1.25 : 0.8), 1, 8); return true; };

  // ───────── 비행과 주행 ─────────
  function step(u, dt, r, fly) { // 축마다 따로 움직여 벽을 따라 미끄러진다
    let hit = null; u.hv = 0; const k = Math.max(1, Math.ceil(hyp(u.vx, u.vy, u.vz) * dt / 0.12)), h = dt / k;
    for (let i = 0; i < k; i++) { let q = hitAt(u.x + u.vx * h, u.z, u.y, r, fly); if (q) { hit = q; u.hT = S.time; u.hv = Math.max(u.hv, Math.abs(u.vx)); u.hx = u.x + Math.sign(u.vx) * 0.6; u.hz = u.z; u.vx *= 0.2; } else u.x += u.vx * h; q = hitAt(u.x, u.z + u.vz * h, u.y, r, fly); if (q) { hit = q; u.hT = S.time; u.hv = Math.max(u.hv, Math.abs(u.vz)); u.hz = u.z + Math.sign(u.vz) * 0.6; u.hx = u.x; u.vz *= 0.2; } else u.z += u.vz * h; if (fly) { const ny = u.y + u.vy * h; q = ny < 0.12 ? 'floor' : hitAt(u.x, u.z, ny, r, fly); if (q) { if (q !== 'floor') { u.hT = S.time; u.hv = Math.max(u.hv, Math.abs(u.vy)); u.hx = u.x; u.hz = u.z; } hit = hit || q; u.vy = 0; } else u.y = ny; } }
    return hit;
  }
  function loose(u, r, fly) { // 벽이나 가구에 살짝 물린 자리에서 빼낸다 (끼어서 못 움직이는 일이 없게)
    if (!hitAt(u.x, u.z, u.y, r, fly)) return; for (let d = 0.06; d < 1.6; d += 0.06) for (let a = 0; a < 16; a++) { const x = u.x + Math.sin(a * PI / 8) * d, z = u.z + Math.cos(a * PI / 8) * d; if (!hitAt(x, z, u.y, r, fly) && G.los(P().x, P().z, x, z)) { u.x = x; u.z = z; return; } }
    u.x = P().x; u.z = P().z;
  }
  const signal = (u) => { const p = own(u), d = hyp(u.x - p.x, u.z - p.z); return clamp(1 - Math.pow(d / u.D.range, 3), 0, 1); };
  function fly(u, dt) {
    const K = X.keys, D = u.D, p = P(), f = (K.KeyW ? 1 : 0) - (K.KeyS ? 1 : 0), r = (K.KeyD ? 1 : 0) - (K.KeyA ? 1 : 0), sy = Math.sin(u.yaw), cy = Math.cos(u.yaw), q = signal(u); u.in = !town || (covered(u.x, u.z) && u.y < ROOF);
    if (u.k === 'scout') {
      if (K.Space) u.wantY = Math.min(D.top, u.wantY + dt * (u.in ? 0.8 : 4)); if (K.ShiftLeft || K.ShiftRight) u.wantY = Math.max(0.45, u.wantY - dt * (u.in ? 0.8 : 4)); if (u.in) u.wantY = Math.min(u.wantY, 1.26); else if (covered(u.x, u.z)) u.wantY = Math.max(u.wantY, ROOF + 0.35);
      const l = hyp(f, r) || 1, sp = u.in ? D.slow : D.sp * (0.55 + 0.45 * Math.min(1, u.y / 4)); let tx = (sy * f - cy * r) / l * sp, tz = (cy * f + sy * r) / l * sp; const dx = u.x - p.x, dz = u.z - p.z, d = hyp(dx, dz); if (d > D.range * 0.97 && tx * dx + tz * dz > 0) tx = tz = 0;
      const a = 1 - Math.exp(-dt * 3.4); u.vx += (tx - u.vx) * a; u.vz += (tz - u.vz) * a; const vy = clamp((u.wantY - u.y) * 3, -4, 4); u.vy += (vy - u.vy) * (1 - Math.exp(-dt * 6)); const h = step(u, dt, 0.17, true); if (h && hyp(u.vx, u.vz) > 1.4 && S.time > (u.bump || 0)) { u.bump = S.time + 0.6; sfx.impact(0.12, 'wall', { d: 1, los: true, pan: 0 }); }
      const side = -u.vx * cy + u.vz * sy; u.roll += (clamp(-side / 9, -0.05, 0.05) - u.roll) * (1 - Math.exp(-dt * 5));
    } else {
      const max = u.in ? D.slow : D.sp, fw = f > 0 ? max : f < 0 ? -2 : 0, cp = Math.cos(u.pitch), a = 1 - Math.exp(-dt * 2.6), tx = sy * cp * fw - cy * r * 4, tz = cy * cp * fw + sy * r * 4, ty = f < 0 ? 0 : Math.sin(u.pitch) * fw + (K.Space ? 3 : 0) - (K.ShiftLeft ? 3 : 0); u.vx += (tx - u.vx) * a; u.vz += (tz - u.vz) * a; u.vy += (ty - u.vy) * a; if (u.y > D.top && u.vy > 0) u.vy = 0;
      u.roll += (clamp((T.yv || 0) * -0.14 - r * 0.16, -0.5, 0.5) - u.roll) * (1 - Math.exp(-dt * 6)); const sp = hyp(u.vx, u.vy, u.vz), h = step(u, dt, 0.13, true); const wl = h && h !== 'floor'; u.push = wl && f > 0 ? (u.push || 0) + dt : 0; if ((wl && (u.hv > 2 || u.push > 0.35)) || (h === 'floor' && sp > 5)) { if (blow(u, false)) return; }
      for (const e of foes()) if (hyp(e.x - u.x, e.z - u.z) < 0.6 && u.y < 1.95 * (e.sc || 1)) { if (blow(u, false)) return; break; }
      if (q <= 0.02) { stop('sig'); return; }
    }
    u.q = q; if (u.k === 'scout') u.bat -= dt / (D.bat * T.bk) * (1 + 0.35 * Math.min(1, hyp(u.vx, u.vz) / D.sp)); else u.bat -= dt / (D.bat * T.bk);
    if (u.bat <= 0) { u.bat = 0; stop('bat'); }
  }
  function drive(u, dt) {
    const K = X.keys, D = u.D, f = (K.KeyW ? 1 : 0) - (K.KeyS ? 0.7 : 0), r = (K.KeyD ? 1 : 0) - (K.KeyA ? 1 : 0); u.yaw = wrap(u.yaw - r * 2.1 * dt); u.sp = (u.sp || 0) + (f * D.sp - (u.sp || 0)) * (1 - Math.exp(-dt * 5)); u.vx = Math.sin(u.yaw) * u.sp; u.vz = Math.cos(u.yaw) * u.sp; u.vy = 0; const x0 = u.x, z0 = u.z, h = step(u, dt, 0.13, false); if (h) u.sp *= 0.6; if (h && Math.abs(f) && S.time > (u.bump || 0)) { u.bump = S.time + 0.7; sfx.impact(0.1, 'wall', { d: 1, los: true, pan: 0 }); }
    u.run = (u.run || 0) + hyp(u.x - x0, u.z - z0) * Math.sign(u.sp); u.y = 0; u.q = signal(u); u.in = true; u.bat -= dt / (D.bat * T.bk); if (u.q <= 0.02) return stop('sig'); if (u.bat <= 0) { u.bat = 0; stop('bat'); }
  }
  const foes = () => { const L = S.reds.filter((e) => e.alive && !e.cuffed && e.state !== 'surrender' && !e.zed); if (S.z) for (const e of S.z.list) if (e.alive && !e.hide) L.push(e); return L; };

  // ───────── 돌아오기 · 내려앉기 · 떨어지기 ─────────
  function back(u, dt) {
    const p = own(u); u.bt += dt; if (u.by) { u.sg = signal(u); u.in = !town || (covered(u.x, u.z) && u.y < ROOF); } u.bat = Math.max(0, u.bat - dt / (u.D.bat * T.bk) * 0.5); const d = hyp(p.x - u.x, p.z - u.z); if (d < 0.75 && u.y < 1.7 && !p.down) { X.gest(p, 'grab'); snd('land', u, 0.5); if (T.stowed) T.stowed(u); stow(u); hud.banner('', `${u.D.n} 회수`); return; } if (u.bt > 40 || u.bat <= 0) { u.mode = 'fall'; return; }
    const ins = !town || covered(u.x, u.z) && u.y < ROOF, pin = town && covered(p.x, p.z); let tx = p.x, tz = p.z, ty = d < 2.2 ? 1.25 : 4.4;
    if (ins || pin) { ty = 1.1; if (!ins && u.y > 1.6 && d > 1) { if (covered(u.x, u.z)) ty = 4.4; else if (!u.path) ty = 1.1; } if (u.y < 1.5 || ins) { if (!u.path || (u.pt -= dt) <= 0) { u.path = G.path(u.x, u.z, p.x, p.z, true) || []; u.pt = 1.2; } if (!u.path.length && d > 1.2) { u.mode = 'fall'; return; } while (u.path.length > 1 && hyp(u.path[0].x - u.x, u.path[0].z - u.z) < 0.35) u.path.shift(); if (u.path.length && d > 1) { tx = u.path[0].x; tz = u.path[0].z; } const D = G.doorAt(tx, tz); if (D && !D.open && !D.gone) { u.mode = 'fall'; hud.banner('', `${u.D.n} — 닫힌 문에 막혀 내려앉음`); return; } } else tx = u.x, tz = u.z; }
    else if (u.y < 1.7 && d > 2.2 && u.y < ty - 0.6) { tx = u.x; tz = u.z; } // 먼저 지붕 위로 오른다
    const dx = tx - u.x, dz = tz - u.z, l = hyp(dx, dz) || 1, sp = Math.min(ins || pin ? 3 : 9, l * 3), a = 1 - Math.exp(-dt * 4); u.vx += (dx / l * sp - u.vx) * a; u.vz += (dz / l * sp - u.vz) * a; u.vy += (clamp((ty - u.y) * 3, -4, 4) - u.vy) * a; if (l > 0.4) u.yaw += wrap(Math.atan2(dx, dz) - u.yaw) * a; step(u, dt, 0.13, true);
  }
  // 정찰 로봇: 방에 적이 있으면 그 자리에서 지켜보고, 볼일이 끝나면 굴러 돌아온다. 닫힌 문에 막히면 기다렸다 다시 온다
  function sentry(u, dt) {
    if (u.by || u.bat <= 0 || T.ctl === u || S.state !== 'play') return; const p = P(), rm = G.roomAt(u.x, u.z), hot = S.units.some((e) => e.alive && e.team === 'red' && !e.cuffed && e.state !== 'surrender' && hyp(e.x - u.x, e.z - u.z) < 14 && G.roomAt(e.x, e.z) === rm);
    u.wt = hot && u.bat > 0.2 ? 0 : (u.wt || 0) + dt; if (u.wt < 5 || p.down) return; u.wt = 2; const L = G.path(u.x, u.z, p.x, p.z, false); if (!L || !L.length && hyp(p.x - u.x, p.z - u.z) > 1.4) return; u.mode = 'back'; u.path = null; u.pt = 0; hud.banner('', `${u.D.n} 돌아오는 중`);
  }
  function rollBack(u, dt) {
    const p = P(), d = hyp(p.x - u.x, p.z - u.z), stay = () => { u.mode = 'idle'; u.wt = 0; u.vx = u.vz = 0; u.path = null; }; u.bat = Math.max(0, u.bat - dt / (u.D.bat * T.bk) * 0.5); if (u.bat <= 0) { stay(); hud.banner('', `${u.D.n} 배터리 끝 — F 로 회수`); return; }
    if (d < 1.1 && !p.down && G.los(u.x, u.z, p.x, p.z)) { X.gest(p, 'grab'); stow(u); hud.banner('', `${u.D.n} 회수`); return; }
    if (!u.path || (u.pt -= dt) <= 0) { u.path = G.path(u.x, u.z, p.x, p.z, false) || []; u.pt = 1; } while (u.path.length && hyp(u.path[0].x - u.x, u.path[0].z - u.z) < 0.3) u.path.shift(); if (!u.path.length && d > 1.6) return stay();
    const q = u.path[0] || p, dx = q.x - u.x, dz = q.z - u.z, l = hyp(dx, dz) || 1, a = 1 - Math.exp(-dt * 6), x0 = u.x, z0 = u.z; u.vx += (dx / l * 2.9 - u.vx) * a; u.vz += (dz / l * 2.9 - u.vz) * a; u.yaw += wrap(Math.atan2(dx, dz) - u.yaw) * a; step(u, dt, 0.13, false); u.y = 0; u.run = (u.run || 0) + hyp(u.x - x0, u.z - z0);
  }
  function fall(u, dt) { // 가까운 빈 바닥으로 내려앉는다
    if (u.by) T.settled(u);
    if (!u.land) { let b = null, bd = 1e9; const cx = Math.floor(u.x), cz = Math.floor(u.z); for (let j = -7; j <= 7; j++) for (let i = -7; i <= 7; i++) { const x = cx + i, z = cz + j; if (!inB(x + 0.5, z + 0.5) || !G.free(x, z)) continue; const d = hyp(i, j) + (covered(x + 0.5, z + 0.5) && u.y > ROOF ? 6 : 0) + (!G.los(u.x, u.z, x + 0.5, z + 0.5) && !(u.y > ROOF) ? 9 : 0); if (d < bd) { bd = d; b = { x: x + 0.5, z: z + 0.5 }; } } u.land = b || { x: P().x, z: P().z }; if (hyp(u.land.x - u.x, u.land.z - u.z) < 0.7 && !hitAt(u.x, u.z, 0.9, 0.15, false)) u.land = { x: u.x, z: u.z }; }
    const L = u.land, dx = L.x - u.x, dz = L.z - u.z, a = 1 - Math.exp(-dt * 3); u.x += dx * a; u.z += dz * a; if (hyp(dx, dz) < 0.5 || u.y > 1.7) u.y = Math.max(0, u.y - dt * (u.y > 1.7 ? 3.4 : 1.6)); if (u.y <= 0) { u.mode = 'idle'; u.land = null; u.roll = 0; snd('land', u, 0.5); }
  }
  function wreckFall(u, dt) { u.vy -= 9.8 * dt; u.dt = (u.dt || 0) + dt; if (u.y > 0) { u.vx *= Math.exp(-dt); u.vz *= Math.exp(-dt); if (!hitAt(u.x + u.vx * dt, u.z + u.vz * dt, 9, 0.1, false)) { u.x += u.vx * dt; u.z += u.vz * dt; } u.y = Math.max(0, u.y + u.vy * dt); u.roll += dt * 7; if (covered(u.x, u.z) && u.y < ROOF + 0.05 && u.wy) u.y = ROOF; if (u.y <= (u.wy ? ROOF : 0)) { u.y = u.wy ? ROOF : 0.02; if (!u.dn) { u.dn = 1; u.roll = 0.6; snd('crash', u, 0.8); S.FX.gun.wall(u.x, u.y + 0.1, u.z, 0, 0, true); } u.vy = 0; } } }
  function kill(u) { const c = T.ctl === u; u.wy = town && covered(u.x, u.z) && u.y > ROOF; u.mode = 'dead'; u.vy = 0.6; u.vx = (u.vx || 0) * 0.6; u.vz = (u.vz || 0) * 0.6; snd('crash', u, 0.7); techLoop('t:' + u.k + '-loop', 0); if (u.k === 'rover') { u.y = 0.02; u.dn = 1; u.roll = 1.2; } if (u.by) T.lost(u); if (c) { stop('dead'); hud.banner(`${u.D.n} 격추`, '적이 소리를 듣고 쏘아 떨어뜨렸다'); } else hud.banner('', `${u.D.n} 격추됨`); }

  // ───────── 폭발 ─────────
  const R2 = TECH.fpv.blast; // blow: 터졌으면 true, 기폭이 잠겨 계속 날면 false
  function blow(u, hand) {
    const p = P(); if (T.ctl !== u) return true; if (hyp(u.x - p.x, u.z - p.z) < u.D.arm) { // 안전거리 안: 터지지도 끝나지도 않고 톡 튕긴다
      u.say = ['안전거리 안 — 기폭 잠김', S.time + 1.1]; if (hand) { sfx.fx('err'); return false; } if (S.time > (u.bump || 0)) { u.bump = S.time + 0.5; sfx.impact(0.14, 'wall', { d: 1, los: true, pan: 0 }); if (S.time - (u.hT ?? -9) < 0.1) { const dx = u.x - u.hx, dz = u.z - u.hz, l = hyp(dx, dz) || 1; u.vx += dx / l * 1.1; u.vz += dz / l * 1.1; } } return false;
    }
    feedOf(u.k).hit(1); stop('blow'); drop(u); bang(u, p); return true;
  }
  function bang(u, p) { // 폭발: p 는 터뜨린 사람
    const x = u.x, z = u.z, ht = S.time - (u.hT ?? -9) < 0.3, hx = ht ? u.hx : x, hz = ht ? u.hz : z;
    for (const d of G.doors) if (!d.gone && !d.free && !d.home && hyp(d.x + 0.5 - x, d.z + 0.5 - z) < 2.5 && !(S.z && S.z.safe && S.z.safe.has(d.id))) { X.destroyDoor(d, false); d.brT = S.time + 25; }
    T.bblast(x, z, R2, 260); if (S.z) S.z.boom(x, z, R2, u.D.dmg, p); else {
      X.blast(x, z, 0xffc27a, 2); sfx.boom(X.hear(x, z)); X.decal(x, z, 0x0c0b0a, 1.5); X.noise(x, z, 26, null);
      for (const e of S.units.slice()) { if (!e.alive || e.down) continue; const d = hyp(e.x - x, e.z - z); if (d > R2 || !G.los(x, z, e.x, e.z)) continue; e.imp = 6; e.hitA = Math.atan2(e.x - x, e.z - z); if (e.team === 'blue') { if (d < R2 * 0.75) X.damage(e, 42 * (1 - d / (R2 * 0.75)), p, 1); } else { e.stun = Math.max(e.stun, 1.6); X.damage(e, Math.min(150, u.D.dmg * 0.6) * (1 - 0.6 * d / R2), p, 1); } }
    }
    if (town) { const C = new Set(); for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) for (const [a, b] of [[x, z], [hx, hz]]) { const px = a + i * 0.5, pz = b + j * 0.5; if (inB(px, pz) && S.town.carAt(cell(px, pz)) >= 0) C.add(S.town.carAt(cell(px, pz))); } for (const c of C) wreck(c); bags(hx, hz); }
  }
  function wreck(ci) { // 차량: 까맣게 그을리고 주저앉아 한동안 연기가 난다
    const c = S.town.cars[ci]; if (!c || c.wk || c.k === 'van') return; c.wk = S.time; c.al = 1; const cc = new Map(); c.mesh.traverse((o) => { if (!o.isMesh) return; const f = (m) => { let q = cc.get(m); if (!q) { q = m.clone(); q.onBeforeCompile = m.onBeforeCompile; q.customProgramCacheKey = m.customProgramCacheKey; if (q.color) q.color.multiplyScalar(0.13); if (q.emissive) q.emissive.setHex(0); q.roughness = 1; q.metalness = Math.min(q.metalness || 0, 0.15); if (q.transparent) q.opacity *= 0.35; cc.set(m, q); } return q; }; o.material = Array.isArray(o.material) ? o.material.map(f) : f(o.material); });
    c.mesh.position.y -= 0.07; c.mesh.rotation.z += rnd(-0.035, 0.035); c.mesh.rotation.x += rnd(-0.02, 0.02); c.mesh.updateMatrix(); c.mesh.updateMatrixWorld(true); X.decal(c.x, c.z, 0x0b0a09, 2.2); T.wk = T.wk || []; T.wk.push({ x: c.x, z: c.z, t: S.time + 26, s: 0 }); hud.banner('', '차량 파괴');
  }
  function bags(x, z) { const Q = S.town.bags; if (!Q) return; let k = 0; const o = new THREE.Matrix4().makeScale(0, 0, 0); Q.L.forEach(([a, b], i) => { if (Q.dead[i] || hyp(a - x, b - z) > 1.9) return; Q.dead[i] = 1; k++; for (let j = 0; j < 8; j++) Q.m.setMatrixAt(i * 8 + j, o); G.t[cell(a, b)] = 0; for (let j = 0; j < 5; j++) S.FX.puff(a + rnd(-0.4, 0.4), rnd(0.2, 0.7), b + rnd(-0.4, 0.4), 0x8a7a5c, 1.1, 1.2); }); if (k) { Q.m.instanceMatrix.needsUpdate = true; hud.banner('', '모래주머니 진지 파괴'); } }
  // 폭발 반경 경고: 지금 자리와 부딪힐 자리 둘 다 본다. 아직 보지 못한 사람은 위치를 알려 주지 않는다
  function danger(u) {
    const c = Math.cos(u.pitch), dx = Math.sin(u.yaw) * c, dy = Math.sin(u.pitch), dz = Math.cos(u.yaw) * c; let d = 0, x = u.x, y = u.y, z = u.z; while (d < 16) { d += 0.35; x = u.x + dx * d; y = u.y + dy * d; z = u.z + dz * d; if (y < 0.1 || hitAt(x, z, y, 0.05, true)) break; }
    const N = { h: 0, c: 0, b: 0, s: 0, me: 0, d: 99 }, p = P(); for (const e of S.units) { const gv = e.team === 'red' && !e.zed && (e.state === 'surrender' || e.cuffed); if (!e.alive || (e.team !== 'civ' && e.team !== 'npc' && e.team !== 'blue' && !gv)) continue; if ((gv || e.team === 'civ') && !(e.mesh.visible || e.ever || e.spot > S.time)) continue; const q = Math.min(d < 16 ? hyp(e.x - x, e.z - z) : 99, hyp(e.x - u.x, e.z - u.z)); if (q > R2 + 0.4) continue; if (e.isPlayer) N.me = 1; else N[gv ? 's' : e.team === 'blue' ? 'b' : S.mission.world && !e.cuffed ? 'h' : e.team === 'npc' ? 'c' : 'h']++; N.d = Math.min(N.d, q); }
    const L = [N.h ? `인질 ${N.h}명` : '', N.c ? `시민 ${N.c}명` : '', N.b ? `대원 ${N.b}명` : '', N.s ? `투항자 ${N.s}명` : '', N.me ? '나' : ''].filter(Boolean); if (L.length) return [2, `폭발 반경 안 — ${L.join(' · ')}`]; const r = d < 16 && G.roomAt(clamp(x, 0, W - 0.01), clamp(z, 0, H - 0.01)); if (r && !r.outdoor && !r.revealed && !(r.peek > S.time) && S.civs.some((e) => e.alive && !e.cuffed)) return [1, '확인하지 않은 방 — 인질이 있을 수 있다']; return null;
  }

  // ───────── 찾아낸 것 표시 ─────────
  const F2 = Math.cos(1.0); let lookT = 0, peekT = 0;
  function look(u, cam, lk) {
    const cx = u.x, cy = u.D.bot ? 0.6 : u.y + (u.k === 'rover' ? 0.09 : 0.03), cz = u.z, T1 = S.time + (T.mk || TECH.mark), R = u.D.see;
    // 열린 문·창 너머 방: 가까이서 들여다보면 그 방을 본 것으로 친다
    const pk = (id) => { const r = id >= 0 && G.rooms[id]; if (!r || r.outdoor || r.revealed) return; if (!(r.peek > S.time) && r.props) for (const m of r.props) m.visible = true; r.peek = S.time + (T.mk || TECH.mark); if (!town) r.fog.material.opacity = 0; };
    const own = G.roomAt(u.x, u.z); if (own && (u.in || u.D.gnd)) pk(own.id);
    if (u.y < ROOF) { for (const d of G.doors) { if (!(d.open || d.gone)) continue; const x = d.x + 0.5, z = d.z + 0.5, q = hyp(x - cx, z - cz); if (q < 10 && (q < 1 || (onCam(x, 0.8, z, 1.1, cam, lk) && see(cx, cy, cz, x, 0.8, z)))) for (const id of d.rooms) pk(id); } for (const w of WIN.values()) { const q = hyp(w.x - cx, w.z - cz); if (q < 6 && cz > w.z && onCam(w.x, 0.8, w.z, 1.1, cam, lk) && see(cx, cy, cz, w.x, 0.8, w.z + 0.05)) { pk(w.in); T.win = S.time; } } }
    const hit = (e) => { const d = hyp(e.x - cx, e.z - cz, 1 - cy); return d < R && onCam(e.x, 1, e.z, 1.02, cam, lk) && (see(cx, cy, cz, e.x, 1.2, e.z) || see(cx, cy, cz, e.x, 0.6, e.z)); };
    for (const e of S.units) { if (e.team === 'blue' || e.team === 'npc' || !e.alive || !hit(e)) continue; if (!(e.spot > S.time)) { e.popT = S.time; if (e.team === 'red' && T.ctl === u) sfx.beep(0.1); } e.eyT = S.time; e.spot = Math.max(e.spot || 0, T1); e.tk1 = 1; e.sx = e.kx = e.x; e.sz = e.kz = e.z; e.kT = S.time; const N = u.seen || spotN; if (N && !N.has(e)) { N.add(e); if (u.by) T.found(u, e); } }
    if (S.z) for (const e of S.z.list) { if (!e.alive) continue; if (hit(e)) { e.eyT = S.time; e.spot = T1; const N = u.seen || spotN; if (N && !N.has(e)) { N.add(e); if (u.by) T.found(u, e); } } }
  }
  const spotted = (e) => e.alive && e.spot > S.time && e.spot < 1e8;
  // 대원들이 보는 쪽: 찾아낸 적을 방향별로 묶는다
  function guide() {
    const p = P(), L = []; const put = (e, w) => { const a = Math.atan2(e.x - p.x, e.z - p.z), o = L.find((q) => Math.abs(wrap(q.a - a)) < 0.6); if (o) { o.w += w; if (hyp(e.x - p.x, e.z - p.z) < o.d) Object.assign(o, { x: e.x, z: e.z, d: hyp(e.x - p.x, e.z - p.z) }); } else L.push({ x: e.x, z: e.z, a, w, d: hyp(e.x - p.x, e.z - p.z) }); };
    for (const e of S.reds) if (!e.zed && spotted(e) && e.tk1 && !e.cuffed && e.state !== 'surrender' && hyp(e.x - p.x, e.z - p.z) < 26) put(e, 2); if (S.z) for (const e of S.z.list) if (spotted(e) && hyp(e.x - p.x, e.z - p.z) < 20) put(e, 0.4);
    L.sort((a, b) => b.w / (4 + b.d) - a.w / (4 + a.d)); L.length = Math.min(L.length, 3); T.axes = L; const sig = L.reduce((s, q) => s * 31 + 1 + Math.round((wrap(q.a) + PI) / 0.5), L.length); if (sig === T.sig) return; const had = T.sig; T.sig = sig; if (!L.length) return;
    const ms = S.mates.filter((m) => !m.down && !m.act && !m.target && !m.fly); if (!ms.length) return; if (S.squad.mode === 'hold') { const free = ms.slice(); for (const q of L) { if (!free.length) break; free.sort((a, b) => hyp(a.x - q.x, a.z - q.z) - hyp(b.x - q.x, b.z - q.z)); const m = free.shift(); m.faceAng = Math.atan2(q.x - m.x, q.z - m.z); m.tkA = 1; } }
    if (!(S.time < (T.sayT || 0)) && had !== sig) { T.sayT = S.time + 18; X.radio(ms[0].call, `표시 확인. ${dirN(L[0].a)}쪽 경계한다.`); }
  }
  const dirN = (a) => ['남', '남동', '동', '북동', '북', '북서', '서', '남서'][Math.round(((a + PI * 2) % (PI * 2)) / (PI / 4)) % 8];

  // ───────── 적의 반응: 소리를 듣고, 보이면 쏜다 ─────────
  function threats(u, dt) {
    if (u.D.bot) return;
    const on = u.mode === 'ctl' || u.mode === 'back' || u.mode === 'auto', mv = hyp(u.vx, u.vz) > 0.4; if ((u.ns -= dt) <= 0 && on) { u.ns = 0.8; const v = u.k === 'rover' ? (mv ? u.D.noise : 0) : Math.max(2, u.D.noise - Math.max(0, u.y - 1.5) * 1.1); if (v) X.noise(u.x, u.z, v * T.nk, u); }
    if (!on && u.k !== 'rover') return; for (const e of S.reds) { if (!e.alive || e.zed || e.state === 'surrender' || e.cuffed || e.stun > 0 || e.sees) continue; const d = hyp(e.x - u.x, e.z - u.z, u.y - 1.3); if (d > 17 || e.state === 'idle') continue;
      const vis = (u.k !== 'rover' || mv || d < 3) && see(e.x, 1.45, e.z, u.x, u.y + 0.06, u.z); if (!vis) { e.dvT = Math.max(0, (e.dvT || 0) - dt); continue; } e.dvT = (e.dvT || 0) + dt; e.lkx = u.x; e.lkz = u.z; e.goal = null; if (e.dvT < (u.k === 'rover' ? 1.5 : 1)) continue; if ((e.dvC = (e.dvC || 0) - dt) > 0 || e.reload > 0) continue;
      e.dvN = (e.dvN || 0) + 1; e.dvC = e.dvN % 4 ? 0.13 : rnd(0.7, 1.2); const sp = hyp(u.vx, u.vy, u.vz), ch = clamp((u.k === 'rover' ? 0.16 : 0.3) - d * 0.012 - sp * 0.016, 0.035, 0.3), ok = Math.random() < ch, m = ok ? 0 : 0.35; X.shootAt(e, u.x + rnd(-m, m), u.y + rnd(-m, m), u.z + rnd(-m, m)); if (ok) { u.hp -= T.dk; S.FX.gun.wall(u.x, u.y, u.z, 0, 0, true); if (u.view) u.feed.hit(0.8); if (T.ctl === u) { feedOf(u.k).hit(0.8); sfx.impact(0.5, 'metal', { d: 0, los: true, pan: 0 }); u.roll += rnd(-0.25, 0.25); } if (u.hp <= 0) { kill(u); return; } } else if (T.ctl === u) sfx.whiz(0.3); }
  }

  // ───────── 실내 화면: 허리에서 잘린 벽 위를 천장까지 이어 준다(조종 중 실내에서만 보인다) ─────────
  // 게임의 벽은 허리에서 잘려 있어 옆방 불빛이 벽을 넘어 위쪽만 하얗게 비춘다. 위쪽 벽과 천장은 바로 아래 벽 높이의 그림자를 그대로 쓴다
  function lowLit(q) { const n = q.clone(), f = q.onBeforeCompile; n.onBeforeCompile = (sh, r) => { f.call(q, sh, r); sh.vertexShader = sh.vertexShader.replace('#include <shadowmap_vertex>', '#ifdef USE_SHADOWMAP\nworldPosition.y = min(worldPosition.y, 1.36);\n#endif\n#include <shadowmap_vertex>'); }; const key = q.customProgramCacheKey(); n.customProgramCacheKey = () => 'low' + key; return n; }
  function cabin(on) {
    T.cab = !!on; for (const q of SQ.slice()) if (q.g === capB) unstage(q); if (on) cabBuild();
    if (capB) capB.visible = !!on; if (!town || !!tops === !!on) return;
    if (on) { tops = []; for (const r of G.rooms) { if (r.outdoor) continue; for (const o of [r.top, r.fog]) if (o && o.visible) { tops.push([o, r]); o.visible = false; } } } else { for (const [o, r] of tops) if (!r.revealed) o.visible = true; tops = null; }
  }
  let cabW = 0; const cabWarm = () => { if (cabW || T.ctl) return null; cabW = 1; cabBuild(); capB.visible = false; return stage(capB, 1); };
  function cabBuild() {
    if (!capB) { const o = new THREE.Object3D(), w = X.walls(), g = new THREE.Group(), y = 0.86, ds = G.doors, nw = w.count, wg = w.geometry.clone(), at = new Map(), wm = new Map(), m = new THREE.InstancedMesh(wg, w.material.map((q) => { if (!wm.has(q)) wm.set(q, lowLit(q)); return wm.get(q); }), nw + ds.length), mt = new THREE.Matrix4(), v = new THREE.Vector3();
      for (const n of ['aP', 'aN', 'aO', 'aK']) { const a = w.geometry.attributes[n]; if (!a) continue; const k = a.itemSize, b = new Float32Array((nw + ds.length) * k); b.set(a.array.subarray(0, nw * k)); wg.setAttribute(n, new THREE.InstancedBufferAttribute(b, k)); }
      for (let i = 0; i < nw; i++) { w.getMatrixAt(i, mt); v.setFromMatrixPosition(mt); at.set(Math.floor(v.x) + Math.floor(v.z) * W, i); o.position.set(v.x, WH + y / 2, v.z); o.scale.set(1, y / WH, 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }
      ds.forEach((d, i) => { // 문 위 벽: 옆 벽과 같은 재질과 벽지를 이어 쓴다
        const h = y + 0.06, n = nw + i, P = wg.attributes.aP, sd = d.ns ? [d.x - 1 + d.z * W, d.x + 1 + d.z * W] : [d.x + (d.z - 1) * W, d.x + (d.z + 1) * W], j = at.get(sd[0]) ?? at.get(sd[1]); o.position.set(d.x + 0.5, WH - 0.06 + h / 2, d.z + 0.5); o.scale.set(d.ns ? 1 : 0.99, h / WH, d.ns ? 0.99 : 1); o.updateMatrix(); m.setMatrixAt(n, o.matrix); if (P && j != null) for (let k = 0; k < 4; k++) P.array[n * 4 + k] = P.array[j * 4 + (d.ns ? 2 + (k & 1) : k & 1)]; }); m.receiveShadow = true; m.frustumCulled = false; g.add(m);
      const pos = [], idx = [], nor = [], uv = []; let k = 0; for (const r of G.rooms) { if (r.outdoor) continue; for (const c of r.cells) { const h = WH + y; pos.push(c.x, h, c.z, c.x + 1, h, c.z, c.x + 1, h, c.z + 1, c.x, h, c.z + 1); for (let i = 0; i < 4; i++) nor.push(0, -1, 0); uv.push(c.x / 2, c.z / 2, c.x / 2 + 0.5, c.z / 2, c.x / 2 + 0.5, c.z / 2 + 0.5, c.x / 2, c.z / 2 + 0.5); idx.push(k, k + 1, k + 2, k, k + 2, k + 3); k += 4; } } const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); cg.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); cg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); cg.setIndex(idx); const cm = texMat('plaster-wall', 0x8e8a80); cm.map = null; { const c = new THREE.Mesh(cg, lowLit(cm)); c.receiveShadow = true; g.add(c); } capB = g; scene.add(g); g.updateMatrixWorld(true); }
  }
  // 조종 화면에서는 사람 발밑 고리·머리 위 숫자·시야 부채꼴 같은 게임 표시를 숨긴다
  function clean() { const nc = T.ctl; for (const m of S.units) { if (m.team !== 'blue') continue; const on = nearB.has(m), q = nc.y < 2.3 && hyp(m.x - nc.x, m.z - nc.z) < (on ? 1.05 : 0.9); if (q && !on) ghost(m); else if (!q && on) unghost(m); } const h = (o) => { if (o && o.visible) { hid.add(o); o.visible = false; } }; for (const u of S.units) { for (const c of u.mesh.children) if (c.isSprite || (c.geometry && c.geometry.type === 'RingGeometry')) h(c); if (u.cone) u.cone.visible = false; if (u.gh) u.gh.visible = false; } if (S.gm) for (const m of S.gm) m.visible = false; if (S.cvArc) S.cvArc.visible = false; if (S.z) for (const i of S.z.items || []) if (i.tag) i.tag.visible = false; }
  const E = new THREE.Euler(0, 0, 0, 'YXZ');
  const Q1 = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), V1 = new THREE.Vector3(), AX = new THREE.Vector3(1, 0, 0), AY = new THREE.Vector3(0, 1, 0);
  // 기체 상태로 카메라를 놓는다: 자폭 드론은 위로 기운 카메라(속도를 내면 고개가 숙는다), 정찰 드론은 수평을 지키는 짐벌, 로봇은 덜컹거리는 바닥 시점
  T.view = (u, c, dt, F = feedOf(u.k), nb) => {
    if (u.D.bot) return B.view(u, c, dt, F);
    const o = u.b.cam, rv = u.k === 'rover', sc = u.k === 'scout', sy = Math.sin(u.yaw), cy = Math.cos(u.yaw), e = (r) => 1 - Math.exp(-dt * r), t = S.time; let pit = u.pitch, yaw = u.yaw, rol = u.roll, yo = u.y + 0.03;
    if (sc) { u.vy2 += wrap(u.yaw - u.vy2) * e(11); u.vp2 += (u.pitch - u.vp2) * e(11); yaw = u.vy2; pit = u.vp2; rol = 0; yo += Math.sin(t * 1.3) * 0.006; u.zm += (u.zoom - u.zm) * e(9); u.thr = 0.4; }
    else if (rv) { const s = Math.min(1, Math.abs(u.sp || 0) / 1.6), r = u.run || 0, n = (a, b) => Math.sin(r * a) * 0.6 + Math.sin(r * a * 2.3 + b) * 0.4; u.sv = (u.sv || 0) + ((u.sp || 0) - (u.sv || 0)) * e(4); const kick = clamp(((u.sp || 0) - u.sv) * 0.05, -0.07, 0.07); pit += n(17, 1) * 0.011 * s + kick; u.rl = n(13, 4) * 0.012 * s; rol = u.rl; yo = Math.max(0.13, o.y) + u.y + n(23, 2) * 0.0035 * s; }
    else { const mx = u.in ? u.D.slow : u.D.sp, f = clamp((u.vx * sy + u.vz * cy) / mx, -0.6, 1), g = X.keys.KeyW && T.ctl === u ? 0.3 : X.keys.KeyS && T.ctl === u ? -0.25 : 0, K = u.in ? 0.2 : 0.34; u.lean += (K * (1 - 0.8 * clamp(f + g, -0.5, 1.15)) - u.lean) * e(5); pit += u.lean + Math.sin(t * 2.3) * 0.006 + Math.sin(t * 5.1) * 0.003; yaw += Math.sin(t * 1.9) * 0.004; rol += Math.sin(t * 1.7) * 0.012 + Math.sin(t * 4.3) * 0.004; yo += Math.sin(t * 2.1) * 0.014; u.thr = (u.thr ?? 0.35) + (clamp(0.34 + Math.abs(f) * 0.24 + (u.vy || 0) * 0.07 + Math.abs(g) * 0.35, 0.12, 0.96) - (u.thr ?? 0.35)) * e(6); }
    const fw = rv ? Math.min(0.05, o.z + 0.02) : 0; c.position.set(u.x + sy * fw, yo, u.z + cy * fw); E.set(pit, yaw + PI, rol); c.quaternion.setFromEuler(E); F.aim(c, u.zm); c.updateMatrixWorld(true); u.seenC = 1; if (nb) return;
    if (sc) { u.b.g.visible = false; return; } // 날개 끝과 묶인 탄두가 화면 가장자리에 걸린다: 카메라에 단단히 붙은 자기 몸
    const g = u.b.g; Q1.setFromAxisAngle(AX, rv ? 0 : -0.3); Q2.setFromAxisAngle(AY, PI); g.quaternion.copy(c.quaternion).multiply(Q1).multiply(Q2); g.position.copy(c.position).sub(V1.copy(o).applyQuaternion(g.quaternion)); if (rv) g.position.addScaledVector(V1.set(0, 0, 1).applyQuaternion(c.quaternion), 0.02); g.visible = true; g.updateMatrixWorld(true);
    if (!rv) { if (!u.kit) { u.kit = noseKit(); scene.add(u.kit); } const k = u.kit; k.visible = true; k.quaternion.copy(c.quaternion).multiply(Q1.setFromAxisAngle(AX, -0.12)).multiply(Q2); k.position.copy(c.position).add(V1.set(0.004, -0.074, -0.05).applyQuaternion(c.quaternion)); k.updateMatrixWorld(true); }
  };
  T.cam = (dt) => { // 화면 계산의 맨 끝에서 부른다
    T.pads(dt);
    const u = T.ctl; if (!u) return; const c = X.camera(); T.view(u, c, dt); { const l = !town && G.los(P().x, P().z, u.x, u.z) ? 1 : town && u.y > 2 ? 1 : G.los(P().x, P().z, u.x, u.z) ? 1 : 0.86; u.fade = (u.fade ?? 1) + (l - (u.fade ?? 1)) * (1 - Math.exp(-dt * 2)); } X.camT.set(u.x, 0, u.z); cabin((u.D.gnd || u.in) && (!town || covered(u.x, u.z))); clean(); S.doorMark.set(null);
  };
  T.reach = () => (T.ctl ? 2.2 : 1);

  function pose(u, dt) {
    if (u.D.bot) return B.pose(u, dt);
    const g = u.b.g, on = u.k !== 'rover' && /air|ctl|back|fall|auto/.test(u.mode); g.visible = T.ctl !== u; g.position.set(u.x, u.y + (u.y < 0.3 ? u.b.lift : 0), u.z); if (u.k === 'rover') { for (const w of u.b.Wh) w.rotation.x = (u.run || 0) / u.b.wr; g.rotation.set(u.mode === 'dead' ? 0.3 : 0, u.yaw, u.mode === 'dead' ? 1.2 : 0); } else { const f = (u.vx * Math.sin(u.yaw) + u.vz * Math.cos(u.yaw)) * 0.03; g.rotation.order = 'YXZ'; g.rotation.set(clamp(f, -0.35, 0.45), u.yaw, -u.roll); }
    u.b.spin += ((on ? 1 : 0) - u.b.spin) * (1 - Math.exp(-dt * 4)); const s = u.b.spin; if (u.b.dm) { u.b.dm.opacity = s; for (const m of u.b.bm) m.opacity = 1 - 0.72 * s; for (const r of u.b.R) { r.rotation.y += r.userData.dir * dt * 46 * s; r.userData.disc.rotation.y += r.userData.dir * dt * 9; r.userData.disc.visible = s > 0.05; } }
  }
  const LV = {}; function sound(u) { if (u.D.bot) return B.sound(u, LV); const on = u.mode === 'ctl' || u.mode === 'auto' || u.mode === 'back' || (u.mode === 'fall' && u.k !== 'rover'), own = T.ctl === u, sp = hyp(u.vx, u.vy, u.vz), h = own ? null : X.hear(u.x, u.z), v = !on ? 0 : u.k === 'rover' ? Math.min(1, sp) * (own ? 0.34 : 0.3 * Math.max(0, 1 - h.d / 9)) : own ? 0.3 : 0.42 * Math.max(0, 1 - hyp(h.d, u.y) / 26); const o = LV[u.k]; if (o && o[0] >= v) return; LV[u.k] = [v, u.k === 'rover' ? 0.8 + sp * 0.12 : 0.92 + Math.min(0.32, sp * 0.02) + Math.min(0.1, Math.max(0, u.vy) * 0.04)]; }
  const counts = () => { const L = spotN ? [...spotN].filter((e) => spotted(e)) : []; return { red: L.filter((e) => e.team === 'red' && !e.zed && !e.cuffed).length, civ: L.filter((e) => e.team === 'civ').length, zed: L.filter((e) => e.zed).length }; };
  // 조종하는 동안 내 몸 가까이에 온 적: 화면은 드론이지만 몸은 여기 있다
  function alarm() { const ea = T.ed && T.ed.n ? T.ed.alarm() : null; if (ea) return ea; const p = P(); let b = null; for (const e of foes()) { const d = hyp(e.x - p.x, e.z - p.z); if (d < 7 && (e.zed || e.mesh?.visible || !e.mesh) && G.los(p.x, p.z, e.x, e.z)) { if (!b || d < b[1]) b = [e, d]; } } if (b) return [1, `내 몸 ${X.tac().relN(p, b[0])} ${Math.round(b[1])}m — 적 접근`]; return S.gd && S.gd.bad ? [1, '버티기 어렵다 — 자리를 옮긴다'] : null; }
  // 화면에 얹을 기체 상태. 조종 중인 기체와 대원이 날리는 기체가 같은 값을 쓴다(c = 그 기체의 카메라)
  T.tele = (u, c, k = GFX.dnz) => {
    const p = own(u), dx = p.x - u.x, dz = p.z - u.z, sy = Math.sin(u.yaw), cy = Math.cos(u.yaw), d = hyp(dx, dz), thr = u.thr ?? 0.4, cell = 3.36 + 0.82 * Math.pow(u.bat, 0.8) - 0.17 * (thr - 0.3), o = { ...(u.cnt || {}), hs: S.mission.world ? '' : '인질', name: u.D.n, bat: u.bat, lq: clamp((u.by ? u.sg ?? 1 : u.q ?? 1) * (u.fade ?? 1), 0, 1), cell, volt: cell * 6, amp: u.k === 'fpv' ? 5 + thr * thr * 92 : 9, mah: (1 - u.bat) * 1500, ft: S.time - u.t0, d, home: Math.atan2(-dx * cy + dz * sy, dx * sy + dz * cy), alt: u.y, sp: hyp(u.vx, u.vy, u.vz), thr, hd: Math.atan2(sy, -cy), pitch: u.pitch + (u.lean || 0), roll: u.roll + (u.rl || 0), gim: u.pitch, zoom: u.zm || 1, me: p.hp / p.maxHp, gain: k, vib: u.k === 'fpv' ? 0.3 + thr : 0, warn: u.say && u.say[1] > S.time ? [1, u.say[0]] : u.wn, arm: u.k === 'fpv' ? (u.by ? (u.q && u.q[0] && u.q[0].op === 'dive' && u.q[0].on ? 1 : 0) : d < u.D.arm ? 0 : 1) : null, ir: u.k === 'rover' && u.alt2, therm: u.k === 'scout' && u.alt2 }; if (u.D.bot) T.bot.tele(u, o);
    if (u.k === 'fpv') return o; const at = (x, y, z) => { _v.set(x, y, z).project(c); if (_v.z >= 1) return null; return lensOut(u.k, _v.x, _v.y); }, B = (o.boxes = []); for (const e of S.units.concat(S.z ? S.z.list : [])) { if ((e.team !== 'red' && e.team !== 'civ' && !e.zed) || !spotted(e) || e.cuffed || B.length > 19 || B.some((b) => b.e === e)) continue; const h = 1.82 * (e.sc || 1) * (e.cr ? 0.72 : 1), cd = Math.max(0.5, hyp(u.x - e.x, u.z - e.z)), nf = 0.32 / cd, a = at(e.x + (u.x - e.x) * nf, 0, e.z + (u.z - e.z) * nf), b = a && at(e.x, h, e.z); /* 아래쪽은 카메라 쪽으로 내디딘 발까지 감싼다 */ if (!b || Math.abs(b[0]) > 1 || (a[1] + b[1]) / 2 > 1 || (a[1] + b[1]) / 2 < -1) continue; const q = hyp(b[0] - a[0], b[1] - a[1]) / 2 + 0.008; B.push({ e, x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, h: q, w: q * 0.27, see: S.time - (e.eyT ?? -9) < 0.3, c: e.team === 'civ', n: e.zed ? '감염자' : e.team === 'civ' ? (S.mission.world ? '민간인' : '인질') : '무장', d: Math.round(hyp(e.x - u.x, e.z - u.z, u.y - 1)), a: Math.min(1, (e.spot - S.time) / 1.5) }); }
    if (u.k === 'scout') { const cp2 = Math.cos(u.pitch), ax = sy * cp2, ay = Math.sin(u.pitch), az = cy * cp2; let t = 0.3; while (t < 60) { const y = u.y + ay * t; if (y < 0.03 || hitAt(u.x + ax * t, u.z + az * t, y, 0.02, true)) break; t += 0.15; } o.rng = t < 60 ? t : 0; } return o;
  };
  T.warmth = (u) => { const nr = (o, r) => hyp(o.position.x - u.x, o.position.z - u.z) < r, C = S.town && S.town.cars; return { fl: S.z && S.z.fires ? S.z.fires.filter((f) => nr(f, 60)) : [], dr: S.z && S.z.drums ? S.z.drums.filter((f) => nr(f, 60)) : [], wr: C ? C.filter((c) => c.wk && c.mesh && S.time - c.wk < 90).map((c) => [c.mesh, 0.35 + 0.55 * Math.exp(-(S.time - c.wk) / 35)]) : [] }; }; // 열화상에서 뜨거운 물건
  // 조종 화면을 그린다. 그렸으면 true (게임 화면은 이번 프레임에 그리지 않으므로 장면은 한 번만 그려진다)
  T.draw = (dt) => {
    const R = X.R, w = innerWidth, h = innerHeight, u = T.ctl; if (T.fin) { if (T.fin.done || !T.src || T.src.w0 !== w || T.src.h0 !== h || T.src.q !== GFX.q) { finEnd(); return false; } T.fin.draw(R, T.src, { gain: GFX.dnz, lq: 0.75, vib: 0.3 }, null, w, h, S.paused ? 0 : dt); return true; }
    if (!u || !u.seenC) { T.src = null; return false; } const c = X.camera(), f = feedOf(u.k), o = T.tele(u, c); T.src = { ...postScene(R, scene, c), w0: w, h0: h, q: GFX.q };
    if (o.therm) f.heat(R, c, S.units.filter((e) => e.mesh && e.mesh.visible && hyp(e.x - u.x, e.z - u.z) < 60).map((e) => e.mesh), scene.children.filter((m) => m.isInstancedMesh && m.visible && m.customDepthMaterial), 960, 540, T.warmth(u)); f.draw(R, T.src, o, null, w, h, S.paused ? 0 : dt); return true;
  };

  T.update = (dt) => {
    T.ed.update(dt); T.hand.update(dt); T.therm.update(dt); if ((bkT -= dt) <= 0) { bkT = 1; boost(); if (S.time > 2) T.botWarm(); } if (T.pick && !held && (pkT -= dt) <= 0) { pkT = 0.3; const L = cards(), s = JSON.stringify(L); if (s !== T.pkL) { T.pkL = s; UI.pick(L); } } /* 준비가 끝나거나 충전되면 열린 카드도 바로 바뀐다 */ T.guard(); const u = T.ctl, p = P(); T.mateStep(dt); if (T.aim) aimStep(); if (held && !held.done && T.pick && performance.now() - held.t > 340) { held.done = 1; if (!(held.i > 4 && S.qk && S.qk.reg(held.c))) UI.choose(held.i, 1); } for (const k of TECHK) LV[k] = null;
    if (u && p.fp && !p.down) { const f = p.fp; f.t += dt; if (f.t < 1.6 && hyp(f.x - p.x, f.z - p.z) > 0.12) X.nav(p, f.x, f.z, dt, 2.2); else { p.moving = false; X.turn(p, f.a, 5, dt); } }
    for (const k of TECHK) if (T.bat[k] < 1) T.bat[k] = Math.min(1, T.bat[k] + dt / 75);
    if (u) {
      if ((p.hurtT ?? -99) > u.hurt) { stop('hit'); }
      else { let mz = 0.0022 / (u.zm || 1), mx = T.mx * mz, my = T.my * mz; T.mx = T.my = 0; if (T.edge) { const [a, b] = T.edge, q = (v) => (v < 0.1 ? (v - 0.1) * 10 : v > 0.9 ? (v - 0.9) * 10 : 0); mx += q(a) * dt * 2.4; my += q(b) * dt * 1.2; } u.yaw = wrap(u.yaw - mx); T.yv = (T.yv || 0) + (mx / Math.max(dt, 0.004) - (T.yv || 0)) * (1 - Math.exp(-dt * 8)); u.pitch = clamp(u.pitch - my, u.D.pit[0], u.D.pit[1]); if (u.D.bot) B.drive(u, dt); else if (u.k === 'rover') drive(u, dt); else fly(u, dt); }
    }
    for (const q of T.list.slice()) {
      if (q.D.bot) { B.step(q, dt); if (T.list.includes(q)) { sound(q); pose(q, dt); } continue; }
      if (q.mode === 'toss') { const f = q.f; f[5] += dt; const t = Math.min(1, f[5] / 0.62), b = t < 0.72 ? t / 0.72 : 1, c = t < 0.72 ? 0 : (t - 0.72) / 0.28; q.x = f[0] + (f[3] - f[0]) * (t < 0.72 ? b * 0.86 : 0.86 + c * 0.14); q.z = f[2] + (f[4] - f[2]) * (t < 0.72 ? b * 0.86 : 0.86 + c * 0.14); q.y = t < 0.72 ? f[1] * (1 - b) + Math.sin(b * PI) * 0.5 * (1 - b * 0.4) : Math.sin(c * PI) * 0.18; q.run = (q.run || 0) + dt * 2; if (t >= 0.72 && !q.b1) { q.b1 = 1; snd('rover-land', q, 0.6); X.noise(q.x, q.z, 5, null); } if (t >= 1) { q.y = 0; q.mode = 'idle'; if (q.by) T.landed(q); else if (!p.down && !p.act && !T.ctl && !T.pick) start(q); } }
      else if (q.mode === 'auto') T.auto(q, dt); else if (q.mode === 'back') (q.k === 'rover' ? rollBack : back)(q, dt); else if (q.k === 'rover' && q.mode === 'idle') sentry(q, dt); else if (q.mode === 'fall') fall(q, dt); else if (q.mode === 'dead') wreckFall(q, dt); else if (q.mode === 'air') q.mode = 'idle';
      if (!T.list.includes(q)) continue; if (q.mode !== 'dead') threats(q, dt); if (!T.list.includes(q)) continue; sound(q); pose(q, dt); if (q.k === 'rover' && q.mode === 'idle' && q.bat > 0) q.bat = Math.max(0, q.bat - dt / (q.D.bat * T.bk) * 0.12);
    }
    for (const k of TECHK) if (LV[k]) techLoop('t:' + k + '-loop', LV[k][0], LV[k][1]);
    const c = T.ctl; if (c) { Object.assign(T.eye, { x: c.x, z: c.z, ang: c.yaw }); T.bz = (T.bz || 0) - dt; if (c.bat < 0.22 && T.bz <= 0) { T.bz = 1.3; sfx.any(['t:batt'], 0.4, 1, { rev: 0 }); } techLoop('t:static-loop', 0.02 + 0.3 * Math.pow(1 - (c.q ?? 1), 1.5)); if ((T.st = (T.st || 0) - dt) <= 0) { T.st = 0.1; c.cnt = counts(); const w = c.k === 'fpv' ? danger(c) : null; c.wn = w || alarm(); if (w && w[0] === 2 && S.time > (T.wb || 0)) { T.wb = S.time + 0.45; sfx.beep(0.28); } } }
    if ((lookT -= dt) <= 0) { lookT = 0.12; for (const q of T.list) if (q.by) T.mateSee(q); else if (q === c || (q.D.gnd && q.mode === 'idle' && q.bat > 0 && S.time - (q.lt || 0) > 0.9 && (q.lt = S.time))) { if (q === c) look(q); else { const own = G.roomAt(q.x, q.z); for (const e of S.units) if (e.alive && (e.team === 'red' || e.team === 'civ') && G.roomAt(e.x, e.z) === own && hyp(e.x - q.x, e.z - q.z) < 7 && G.los(q.x, q.z, e.x, e.z)) { e.spot = Math.max(e.spot || 0, S.time + 1.6); e.tk1 = 1; } } } }
    if ((peekT -= dt) <= 0) { peekT = 0.4; guide(); const sr = S.fd && S.save && S.save.rpg; if (sr && !sr.th && !T.ctl && S.fd.outT > 20 && P().still > 1 && !S.mates.some((m) => m.target) && TECHK.some((k) => n(k))) { if (T.list.length) sr.th = 1; else { sr.th = 1; hud.hint('C 길게 → 장비 — 정찰 드론과 로봇으로 먼저 살펴볼 수 있다'); } } const i = !T.ctl && (B.pickable() || near()); if (i && S.time > (i.tip || 0)) { i.tip = S.time + 6; hud.hint(`F ${i.D.n}${i.mode === 'dead' ? ' 잔해' : ''} 회수`); } }
    if (T.wk) for (const w of T.wk) if (S.time < w.t && (w.s -= dt) <= 0) { w.s = 0.16; const f = (w.t - S.time) / 26; S.FX.puff(w.x + rnd(-0.6, 0.6), 1 + Math.random() * 0.5, w.z + rnd(-0.9, 0.9), 0x1a1816, 1.2 + f, 1.4 + f); }
    marks();
  };
  // 벽·지붕 너머로 찾아낸 적의 자리 (조종 중과 돌아온 뒤 모두)
  function marks() { const L = [], c = X.camera(), ctl = !!T.ctl; if (ctl || T.fin) return UI.marks(L); for (const e of S.units) { if ((e.team !== 'red' && e.team !== 'civ') || !spotted(e) || !e.tk1 || e.cuffed || e.state === 'surrender') continue; if (!ctl && S.time - (e.seenT ?? -9) < 0.4) continue; _v.set(e.x, ctl ? 1.95 : 2.15, e.z).project(c); if (_v.z >= 1 || Math.abs(_v.x) > 1 || Math.abs(_v.y) > 1) continue; L.push({ x: (_v.x + 1) / 2 * innerWidth, y: (1 - _v.y) / 2 * innerHeight, c: e.team === 'civ', a: Math.min(1, (e.spot - S.time) / 1.5), d: ctl ? Math.round(hyp(e.x - T.ctl.x, e.z - T.ctl.z)) : 0 }); if (L.length >= 24) break; } UI.marks(L); }
  T.mini = (x, s, ox, oy) => { // 미니맵과 작전 지도: 찾아낸 적·감염자, 내 기체
    if (T.ed.n) T.ed.mini(x, s, ox, oy);
    if (S.z) { x.fillStyle = '#f0604f'; for (const e of S.z.list) if (spotted(e)) x.fillRect(ox + e.x * s - 1.4, oy + e.z * s - 1.4, 2.8, 2.8); }
    for (const e of S.reds) if (!e.zed && spotted(e) && !e.mesh.visible) { x.fillStyle = '#f0604f'; x.beginPath(); x.arc(ox + e.x * s, oy + e.z * s, 4, 0, 7); x.fill(); }
    for (const u of T.list) { if (u.mode === 'dead' || T.ctl === u) continue; const a = ox + u.x * s, b = oy + u.z * s; x.strokeStyle = 'rgba(5,8,10,.9)'; x.lineWidth = 3; x.strokeRect(a - 3, b - 3, 6, 6); x.fillStyle = '#ffd27a'; x.fillRect(a - 3, b - 3, 6, 6); }
    if (T.ctl) { const p = P(); x.beginPath(); x.arc(ox + p.x * s, oy + p.z * s, 5, 0, 7); x.fillStyle = 'rgba(5,8,10,.9)'; x.fill(); x.beginPath(); x.arc(ox + p.x * s, oy + p.z * s, 3.6, 0, 7); x.fillStyle = '#fff'; x.fill(); }
  };
  T.spotsAt = () => [...S.reds.filter((e) => !e.zed && spotted(e)), ...(S.z ? S.z.list.filter(spotted) : [])].map((e) => ({ x: e.x, z: e.z, z0: !!e.zed || !S.reds.includes(e) }));
  const near = () => { const p = P(); return p.down ? null : T.list.find((u) => !u.D.bot && (u.mode === 'idle' || u.k === 'rover' && u.mode === 'back') && hyp(u.x - p.x, u.z - p.z) < 1.35 && G.los(u.x, u.z, p.x, p.z)); };
  T.can = () => !!(B.pickable() || near());
  T.what = () => { const u = B.pickable() || near(); return u ? { k: 'tech', u, x: u.x, z: u.z, n: u.mode === 'dead' ? `${u.D.n} 부품 떼기` : `${u.D.n} 챙기기`, y: 0.8 } : null; };
  T.use = () => { const u = B.pickable() || near(); if (!u) return false; if (u.mode === 'dead') { T.salvage(u, drop); return true; } X.gest(P(), 'grab'); stow(u); hud.banner('', `${u.D.n} 회수`); return true; };
  T.recall = () => { stop('win'); T.mateReset(); for (const u of T.list.slice()) if (u.mode !== 'dead') { drop(u); set(u.k, n(u.k) + 1); T.bat[u.k] = 1; } T.botReset(); T.ed.clear(); T.hand.put(1); T.bat.jam = T.bat.radar = 1; };
  T.clear = () => { stop('win'); T.cancel(); T.mateReset(); for (const u of T.list.slice()) drop(u); T.hand.put(1); T.bat = {}; T.botReset(); T.ed.clear(); };
  T.dispose = () => { T.off = 1; if (prT) prT.dispose(); T.ed.dispose(); T.hand.dispose(); T.therm.clear(); T.mateReset(1); document.removeEventListener('keyup', T.kup); document.removeEventListener('mouseup', T.mup); for (const u of T.list) if (u.b.r) u.b.r.dispose(); finEnd(); document.removeEventListener('pointerlockchange', T.plc); T.ctl = T.ctl && (stop('win'), null); UI.reset(); for (const k of TECHK) techLoop('t:' + k + '-loop', 0); techLoop('t:static-loop', 0); };
  // 벽이나 지붕에 가려 안 보이는 로봇만 대원과 같은 이름표를 띄운다
  T.hidBots = (scr) => { if (T.ctl || T.fin || !T.list.length || S.state !== 'play') return []; const c = X.camera().position, L = []; for (const u of T.list) { if (!u.D.bot) continue; const r = G.roomAt(u.x, u.z), l = hyp(c.x - u.x, c.y - 0.35, c.z - u.z), top = town ? BIG : WH; let hd = !!(r && r.top && r.top.visible); for (let i = 1; i < 60 && !hd; i++) { const f = i * 0.15 / l, y = 0.35 + (c.y - 0.35) * f; if (y > top || f > 1) break; const w = wallH(u.x + (c.x - u.x) * f, u.z + (c.z - u.z) * f); hd = y < (w > 90 ? WH : w); } if (!hd) { u.hdT = S.time; continue; } if (S.time - (u.hdT ?? -9) < 0.25) continue; const q = scr(u.x, u.z, 0.9); L.push({ x: q.x, y: q.y, n: '◆', name: u.D.n.split(' ').pop() + (u.mode === 'dead' ? ' 잔해' : ''), hp: Math.max(0, u.hp / u.D.hp), ar: u.sh > 0 && u.mode !== 'dead' ? u.sh / u.D.sh : 0, down: u.mode === 'dead' }); } return L; };
  T.chips = () => [...TECHK, ...HANDK].map((k) => [k, n(k)]).filter(([, c]) => c > 0);
  T.dbg = { SQ, Dog, Ugv, loadBot, Feed, feedOf, see, hitAt, covered, WIN, wreck, blow, start, add };
  B = T.bot = makeBots(T, X, { hitAt, covered, see, foes, snd, step, loose, signal, add, seat, stage, nap, feedWarm: (k) => feedOf(k).warm(X.R), cabWarm });
  makeMates(T, X, { hitAt, covered, see, WIN, foes, add, drop, stow, snd, seat, step, signal, look, bang, loose, set, cabin, nearB, ghost, unghost, ring: ringAt, ringO: () => ring, stage });
  // 적 드론: 재질과 그림을 나눠 올려 처음 나타날 때 멈칫하지 않게 한다
  const extra = async (k, L, own) => { await extraLoad(k, L); if (!M[k] || T.off) return; const Q = new Set(); M[k].traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) for (const i in m) if (m[i] && m[i].isTexture && m[i].image) Q.add(m[i]); }); for (const t of Q) { if (T.off) return; X.R.initTexture(t); await new Promise((r) => setTimeout(r, 40)); } if (own) return; prep(k); await new Promise((r) => setTimeout(r, 700)); }, skill = (id) => S.blues.some((b) => !b.down && b.sk && b.sk[id]);
  const compile = (g, one) => { if (one && g.children.length) { const h = g; g = h.clone(false); g.matrixWorld = h.matrixWorld; } const R = X.R, o = R.getRenderTarget(); prT = prT || new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }); let q = null; try { R.setRenderTarget(prT); q = R.compileAsync(g, X.camera(), scene).catch(() => {}); } catch (e) { /* 처음 들 때 만든다 */ } R.setRenderTarget(o); const L = new Set(); g.traverse((m) => { if (m.isMesh) for (const i in m.material) if (m.material[i] && m.material[i].isTexture && m.material[i].image) L.add(m.material[i]); }); for (const t of L) R.initTexture(t); return q; };
  T.bk = T.nk = T.dk = 1; let bkT = 0, pkT = 0; const boost = () => { T.bk = (skill('dbat') ? 1.3 : 1) * (S.blues.some((b) => b.role === '드론병') ? 1.25 : 1); T.nk = skill('dhush') ? 0.65 : 1; T.dk = skill('dhard') ? 0.6 : 1; T.mk = skill('dmark') ? 10 : TECH.mark; };
  T.therm = makeThermal(T, X, { compile });
  // 불러오는 화면이 떠 있는 동안 기체·로봇·실내 벽·조종 화면의 셰이더를 한꺼번에 맡긴다. 들어간 뒤의 나눠 그리기(stage)는 이미 만들어진 것을 쓴다
  const preM = Promise.all([loadTech(), ...['dog', 'ugv'].filter((k) => T.count(k) > 0).map((k) => loadBot(k))]).catch(() => {});
  T.pre = function* () {
    let t0 = performance.now(); yield Promise.race([preM, nap(1000)]); T.preT = Math.max(0, 1000 - (performance.now() - t0)); t0 = performance.now(); /* 기다림은 여기와 prewarm 끝을 합쳐 1초까지. 남은 것은 들어간 뒤 나눠 그린다 */ const full = () => performance.now() - t0 > 12 && (t0 = performance.now(), true), P = [], keep = T.preK = [], put = (g) => { keep.push(g); P.push(compile(g)); };
    for (const m of TECHK.filter((k) => !TECH[k].bot || T.count(k) > 0)) { for (const [q, t] of feedOf(m).soaks()) P.push(soak(X.R, q, t)); if (full()) yield; } P.push(soak(X.R, miniMat(), screenLike()));
    for (const k of TECHK) { if (TECH[k].bot || !M[k]) continue; const g = body(k).g; if (k === 'fpv') g.add(noseKit()); put(g); if (full()) yield; }
    for (const g of T.bot.shapes()) { if (g.then) yield g; else { put(g); if (full()) yield; } } if (!capB) { cabBuild(); capB.visible = false; } P.push(compile(capB)); P.push(compile(T.padMesh())); T.preW = Promise.all(P);
  };
  T.hand = makeHand(T, X, { extra, compile, techMesh, skill });
  T.ed = makeEnemyDrones(T, X, { hitAt, covered, see, step, body, extra, skill, compile }); { const bb = T.bblast; T.bblast = (x, z, R, d) => { bb(x, z, R, d); if (T.ed.n) T.ed.blast(x, z, R, d); }; }
  UI.reset(); return T;
}
import { share } from './mem_free.js'; share(() => [M, discT, Object.values(FD).map((f) => [f.m, f.ae])]); /* 한 번 만들어 계속 쓰는 것(판이 끝나도 풀지 않는다) */
