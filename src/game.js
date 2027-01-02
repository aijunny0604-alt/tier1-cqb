// TIER ONE CQB — 코어 게임 루프: 월드, 전투, 분대 AI, 적 AI
import { KINDS, kindOf } from './kinds.js';
import { wheel } from './wheel.js';
import { makeTactics } from './tactics.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as THREE from 'three';
import { PRIMARIES, squadOf, roleGun, WEAPONS, ARMORS } from './data.js';
import { openEod, bombModel } from './eod.js';
import { Grid } from './map.js';
import { sfx, music, voice, voTone, audioDebug, gunsReady } from './audio.js';
import { streetSurf, isSoft } from './surf.js';
import { VO } from './vo.js';
import { hud } from './ui.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createFX } from './fx.js';
import { applyMods, attachMods, modsOf, DEF_MODS } from './gunmods.js';
import { lampOn, slotAnchor, PARTS, kitReady } from './gunparts.js';
import { LZ } from './gunkit.js';
import { attachGear, thugSteps, warmWorn } from './gear.js';
import { FITS, HEAVY, LEAD, VET } from './outfit.js';
import { NV, FLIP, nvStep, makeLasers } from './nvg.js';
import { jolt, joltCam, joltClear, joltNow, camA, SOUND } from './jolt.js';
import { rumbleBlast, rumbleShot } from './rumble.js';
import { makeWave } from './blastwave.js'; import { makeShade } from './groundshade.js';
import { giStart, giUpdate, giCompile, giStop, injectGI, giLamp, giDark } from './gi.js';
import { makeBreaks, setMats } from './breaks.js'; import { makeVault, openWindows, windowMeshes, COST } from './vault.js';
import { mats as streetMats } from './streetlife.js';
import { MT as KITM } from './theme.js';
import { canSee, sightStart, sightStop, sightStep, ghostMark } from './sight.js';
import { ragKick } from './ragdoll.js';
import { setGrade, shock, shockStep, GFX, postRender, postTarget, autoRes, gpuBegin, gpuEnd, gpuStat } from './post.js';
import { makeZ } from './zmode.js';
import { getHorde, hordeSteps, CLIP } from './horde.js';
import { TOWN, outWall, townRooms, buildTown } from './town.js';
import { wallTop, capData, coping, topStart, roofMat, roofKind, roomRoofKit } from './rooftop.js';
import { furnish } from './decor.js';
import { STYLE, PLACE, PH2, METAL, doorMesh, floorLines } from './theme.js';
import { buildYard } from './yard.js';
import { picked, injured } from './camp.js';
import { recorder } from './replay.js';
import { dress, wallSide, floorFx, PAL as WPAL } from './dress.js';
import { lodify, lodPre, lodReady, LOD } from './lod.js';
import { runNow, boundSteps, textureSteps, compileSteps, shadowSteps, drawSteps, programsReady, gpuDone } from './entry.js';
import { buildHangar, titleShot, SPOTS } from './hangar.js';
import { recoilOf } from './action.js';
import { crowd } from './tuck.js';
import { warmGrip, createRig, updateRig, rigHit, rigNudge, rigKick, gunLand, rigReady, gesture, bangModel, shellModel, bonePos } from './rig.js';
import { A, makeChar, suitTint, playAnim, fitProp, makeGun, texMat, poseArms, gripArms, loadFaces } from './assets.js';
import { bigTex, bigState, plateWarm } from './opmat.js';
import { faceRefresh, faceFree } from './faces.js';

const WALLH = 1.5, PI = Math.PI;
const rnd = (a, b) => a + Math.random() * (b - a);
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const angDiff = (a, b) => { let d = (a - b) % (PI * 2); if (d > PI) d -= PI * 2; if (d < -PI) d += PI * 2; return d; };
const turnAng = (c, a, m) => { const d = angDiff(a, c); return c + (Math.abs(d) < m ? d : Math.sign(d) * m); };
const turnTo = (u, a, rate, dt) => { const d = angDiff(a, u.ang), m = rate * dt; u.ang += Math.abs(d) < m ? d : Math.sign(d) * m; return Math.abs(d); };

let renderer, scene, camera, S = null, G = null, last = 0;
const keys = {}, mouse = { x: 0, y: 0, down: false };
const rayc = new THREE.Raycaster(), ndc = new THREE.Vector2(), aimPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -1), tmpV = new THREE.Vector3();
const camT = new THREE.Vector3();
let camDist = 1, L = null;
// 카메라: 휠 버튼을 누른 채 끌면 회전·기울기, 휠은 줌. 고른 시점은 다음 작전에도 남는다
const CAM0 = { yaw: 0, pit: 1.179, d: 0.88, v: 2 }, cam = { ...CAM0, y: 0, p: 1.179, z: 0.88 }; try { const c = JSON.parse(localStorage.getItem('tier1cqb.cam') || 'null'); if (c) { Object.assign(cam, c); if (c.v !== 2) { cam.d = Math.max(cam.d, 0.88); cam.v = 2; } } } catch (e) { /* 기본 시점 */ } // v2: 예전 기본값(0.7)은 적이 화면 밖에서 쏘는 일이 잦아 넓혔다
const camSave = () => localStorage.setItem('tier1cqb.cam', JSON.stringify({ yaw: cam.yaw, pit: cam.pit, d: cam.d, v: 2 }));

// ── 2D 픽셀 모드: 3D 장면을 저해상도로 그린 뒤 색 단계·외곽선을 입혀 픽셀아트처럼 확대 (?px 또는 설정) ──
export const PX = { on: /[?&]px\b/.test(location.search) || localStorage.getItem('tier1cqb.px') === '1', k: 5.2 * 0.72, rt: null, q: null, s: 3 };
export function setPixelMode(v) { PX.on = !!v; localStorage.setItem('tier1cqb.px', v ? '1' : '0'); }
const PX_FS = `uniform sampler2D tCol; uniform sampler2D tDep; uniform vec2 uTx; uniform float uN; uniform float uF; varying vec2 vUv;
float lz(vec2 uv){ float d = texture2D(tDep, uv).x; return uN * uF / (uF - d * (uF - uN)); }
void main(){
  vec4 c = texture2D(tCol, vUv); float z = lz(vUv);
  float e = 0.0; e = max(e, lz(vUv + vec2(uTx.x, 0.)) - z); e = max(e, lz(vUv - vec2(uTx.x, 0.)) - z); e = max(e, lz(vUv + vec2(0., uTx.y)) - z); e = max(e, lz(vUv - vec2(0., uTx.y)) - z);
  gl_FragColor = vec4(c.rgb, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  vec3 q = gl_FragColor.rgb; float lu = dot(q, vec3(.299,.587,.114)); q = clamp(mix(vec3(lu), q, 1.22), 0., 1.); q = clamp((q - .5) * 1.08 + .5, 0., 1.); // 채도·대비
  vec2 p = floor(mod(gl_FragCoord.xy, 4.)); float bm = mod(p.x + p.y * 4., 16.); // 4x4 베이어 디더 (띠 무늬 대신 픽셀 디더)
  float b = (bm == 0.?0.:bm==1.?8.:bm==2.?2.:bm==3.?10.:bm==4.?12.:bm==5.?4.:bm==6.?14.:bm==7.?6.:bm==8.?3.:bm==9.?11.:bm==10.?1.:bm==11.?9.:bm==12.?15.:bm==13.?7.:bm==14.?13.:5.) / 16. - .5;
  float L = 14.0; q = floor(q * L + 0.5 + b * 0.9) / L; // 색 단계 줄이기
  q *= 1.0 - 0.5 * smoothstep(0.35, 0.9, e); // 실루엣 외곽선
  gl_FragColor.rgb = q;
}`;
function pxRender() {
  const s = PX.s = Math.max(2, Math.round(innerHeight / 340)), w = Math.ceil(innerWidth / s), h = Math.ceil(innerHeight / s);
  if (!PX.rt) {
    PX.rt = new THREE.WebGLRenderTarget(w, h, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, type: THREE.HalfFloatType, depthTexture: new THREE.DepthTexture(w, h) });
    const m = new THREE.ShaderMaterial({ uniforms: { tCol: { value: PX.rt.texture }, tDep: { value: PX.rt.depthTexture }, uTx: { value: new THREE.Vector2() }, uN: { value: 1 }, uF: { value: 1 } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: PX_FS, toneMapped: true, depthTest: false, depthWrite: false });
    PX.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); PX.q.frustumCulled = false; PX.qs = new THREE.Scene(); PX.qs.add(PX.q); PX.qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }
  if (PX.rt.width !== w || PX.rt.height !== h) PX.rt.setSize(w, h);
  const u = PX.q.material.uniforms; u.uTx.value.set(1 / w, 1 / h); u.uN.value = camera.near; u.uF.value = camera.far;
  renderer.toneMappingExposure = 1.4 * GFX.bri; renderer.setRenderTarget(PX.rt); renderer.render(scene, camera); renderer.setRenderTarget(null); renderer.render(PX.qs, PX.qc); renderer.toneMappingExposure = 1.15 * GFX.bri;
}

const qkIn = (c, rep) => !!S && !!S.qk && !S.bld && !S.ldHold && !S.paused && !S.eod && (S.fd && S.fd.hq ? S.qk.hqKey(c, rep) : S.qk.key(c, rep)); // 단축칸 입력
export function init(canvas) {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  setScale();
  renderer.debug.checkShaderErrors = false; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
  camera = new THREE.PerspectiveCamera(40, 1, 0.5, 200);
  const resize = () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); };
  addEventListener('resize', resize); resize();
  addEventListener('keydown', (e) => {
    if (e.code === 'Tab' || (e.code === 'Space' && S && !S.eod)) e.preventDefault(); if (S && (S.bld || S.ldHold)) return; if (qkIn(e.code, e.repeat)) { e.preventDefault(); return; }
    if (S && S.fd && S.fd.hq) { if (!e.repeat) S.fd.hqKey(e.code); return; }
    if (S && S.eod && !S.paused) { if (!e.repeat) S.eod.key(e.code); return; }
    if (S && S.tech && !S.paused && S.tech.key(e.code)) return;
    if (wheel.on && e.code === 'Escape') { cEnd(); return; }
    if (!e.repeat && S && S.state === 'play' && e.code === 'Escape') { if (S.fd && S.fd.open) { S.fd.toggle(false); return; } if (S.paused && hud.pauseBack()) return; setPause(!S.paused); return; }
    if (!e.repeat && S && S.state === 'play' && !S.paused) onKey(e.code);
    keys[e.code] = true;
  });
  sideButtons(() => !!S && S.state === 'play', (c) => qkIn(c), (c) => { keys[c] = false; if (S.qk) S.qk.up(c); });
  addEventListener('keyup', (e) => { keys[e.code] = false; if (S && S.qk) S.qk.up(e.code); if (e.code === 'KeyC') cUp(); if (e.code === 'Space' && S && S.spK) { const k = S.spK; S.spK = null; if (k.late && !k.off && S.player.cr) { S.player.cr = false; sfx.kit('kneel', 0.4); } } });
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; mouse.down = false; mouse.look = false; cEnd(); if (S && S.tech) S.tech.stop(); });
  document.addEventListener('visibilitychange', () => { // 다른 탭으로 가면 소리까지 멈춘다
    if (window.__cqb.manual || location.search.includes('bot')) return;
    if (document.hidden) { if (S && S.state === 'play' && !S.hold && !S.ldHold && !S.eod && !S.paused) setPause(true); sfx.suspend(true); } else if (!(S && S.paused)) sfx.suspend(false);
  });
  addEventListener('mousemove', (e) => { if (mouse.orb) { const f = 0.0055; cam.yaw -= e.movementX * f; cam.pit = Math.min(1.5, Math.max(0.72, cam.pit + e.movementY * f * 0.7)); return; } if (S && S.tech && S.tech.move(e)) return; mouse.rx = e.clientX; mouse.ry = e.clientY; if (wheel.on) { if (wheel.move(e.clientX, e.clientY)) sfx.kit('pouch', 0.12); return; } if (S && S.fd && (S.fd.open || S.fd.hq)) return; mouse.x = e.clientX; mouse.y = e.clientY; }); // 시점을 돌리는 동안 조준은 그대로
  canvas.addEventListener('mousedown', (e) => { if (e.button !== 1) return; e.preventDefault(); if (S && S.tech && S.tech.ctl) return; const t = performance.now(); if (t - (mouse.orbT || -999) < 320) { Object.assign(cam, CAM0); cam.yaw = 0; camSave(); mouse.orbT = -999; return; } mouse.orbT = t; mouse.orb = true; });
  addEventListener('mouseup', (e) => { if (e.button === 1 && mouse.orb) { mouse.orb = false; cam.yaw = Math.atan2(Math.sin(cam.yaw), Math.cos(cam.yaw)); { const q = cam.y - cam.yaw; cam.y = cam.yaw + Math.atan2(Math.sin(q), Math.cos(q)); } camSave(); } }); addEventListener('blur', () => { mouse.orb = false; });
  canvas.addEventListener('mousedown', (e) => { if (S && S.tech && !S.paused && !wheel.on && S.tech.down(e)) return; if (wheel.on) { if (e.button === 0) cUp(); else if (e.button === 2) cEnd(); return; } if (e.button === 0) mouse.down = true; if (e.button === 2 && S && S.player && S.player.gCh != null) { S.player.gCh = S.player.th = null; hud.banner('', '투척 취소'); return; } if (e.button === 2) mouse.look = true; });
  addEventListener('mouseup', (e) => { if (e.button === 0) mouse.down = false; if (e.button === 2) mouse.look = false; });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); if (S && S.tech && S.tech.wheel(e)) return; cam.d = Math.min(1.9, Math.max(0.28, cam.d * Math.exp(Math.sign(e.deltaY) * 0.1))); camSave(); }, { passive: false });
  hud.onCmd = (c) => { if (S && S.state === 'play' && !S.paused) doorCmd(c); };
  hud.clock = () => (S ? S.time : 0); hud.onPause = (a) => { if (!S) return; const s = S; if (a !== 'resume' && s.fd) { hud.pause(false); hud.show(false); sfx.suspend(false); sfx.loop(null); s.fd.quit(); s.state = 'end'; s.onAbort(); } else if (a === 'resume') setPause(false); else if (a === 'restart') { s.ldHold = true; sfx.suspend(false); sfx.loop(null); sfx.heart(false); hud.pause(false); (hud.onRetry || startMission)(s.mission, s.save, s.onEnd, s.onAbort); } else if (a === 'abort') { hud.pause(false); hud.show(false); s.onAbort && s.onAbort(); } };
  requestAnimationFrame(loop);
  window.__cqb = { memStat, bigState, FLIP, gunPicBusy, lobbyArmor, techMesh, gunEnds: () => lobbyGunEnds(), sync: () => syncSquad(S.blues.map((b) => b.idx)), icon: (e) => lootMesh(e, { sup: supMesh, gun: (g) => newGun(g.w) }), H: { getHorde, CLIP }, gm: { attachMods, DEF_MODS }, gp: { PARTS }, LOD, GFX, gpuStat, newGun: (w) => newGun(w), get S() { return S; }, get G() { return G; }, get L() { return L; }, stepLobby(dt) { updateLobby(dt); }, THREE, makeGun, keys, mouse, manual: false, get cam() { return camera; }, get scene() { return scene; }, get R() { return renderer; }, dbgDrop(e) { dropGun(e); }, dbgBlast(fb, dx = 3, dz = 0, sz = 1.7, dir) { const p = S.player; blast(p.x + dx, p.z + dz, fb ? 0xffffff : 0xffc27a, fb ? 2.4 : sz, dir); const h = hear(p.x + dx, p.z + dz); if (fb) sfx.bang(h); else sfx.boom({ ...h, kind: sz > 4 ? 'big' : dir !== undefined ? 'breach' : 'frag' }); }, jolt: joltNow, camA, dbgDown() { const p = S.player; p.inv = 0; p.armor = 0; damage(p, 999, S.reds[0] || p); }, audio: audioDebug, get GFX() { return GFX; }, shot() { if (S) giUpdate(renderer, giDyn()); postRender(renderer, scene, camera); return renderer.domElement.toDataURL('image/jpeg', 0.85); }, draw() { if (S) { S.mzD = S.mzS > 0.02 ? 1 : (S.mzD || 0) * 0.9; const D = giDyn(); giUpdate(renderer, D, S.mzS > 0.02 ? flashBodies() : [], S.mzS > 0.02 ? 0.06 : S.mzD > 0.15 ? 1 : 0); nvStep(1 / 60, !!S.nv, !!S.mission.night); lasers(); } postRender(renderer, scene, camera); }, step(dt) { if (S && !S.paused) update(dt); } }; // step: 봇이 창 상태와 무관하게 시간을 진행
}

// ───────────────────────── 모델 ─────────────────────────
const PAL = {
  blue: { body: 0x62664a, vest: 0x3b3f2f, skin: 0xc9a182, head: 0x4b4f3b, leg: 0x5a5d44, gun: 0x1b1c1e },
  red: { body: 0x3a3c44, vest: 0x5b3a30, skin: 0xb98f73, head: 0x1a1a1c, leg: 0x2b2d35, gun: 0x2a2018 },
  civ: { body: 0xcbbf8e, vest: 0xcbbf8e, skin: 0xd2a98a, head: 0x3b2c20, leg: 0x4a5670, gun: 0 },
};
function box(w, h, d, c, x, y, z) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color: c, roughness: 0.85 })); m.position.set(x, y, z); m.castShadow = true; return m; }
function label(txt, color) {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  x.fillStyle = color; x.beginPath(); x.arc(32, 32, 26, 0, 7); x.fill();
  x.fillStyle = '#0b0d10'; x.font = 'bold 36px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, 32, 34);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false, transparent: true, opacity: 0.85 })); s.scale.set(0.34, 0.34, 1); s.position.y = 2.25; s.renderOrder = 20; return s;
}
function addMarker(g, tag) {
  const col = tag === '1' ? 0x4aa3ff : 0x63c77b;
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.455, 0.48, 48), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.55, depthWrite: false })); ring.rotation.x = -PI / 2; ring.position.y = 0.03; g.add(ring);
  g.add(label(tag, tag === '1' ? '#4aa3ff' : '#63c77b'));
}
const GUNPOS = { mk18: [-0.14, 1.37, 0.25], hk416: [-0.14, 1.37, 0.25], ak: [-0.14, 1.36, 0.25], ak74m: [-0.14, 1.36, 0.25], ak105: [-0.14, 1.36, 0.25], ak12: [-0.14, 1.36, 0.25], aksu: [-0.14, 1.36, 0.26], mp7: [-0.12, 1.38, 0.28], uzi: [-0.12, 1.37, 0.3], m870: [-0.14, 1.36, 0.24], m1014: [-0.14, 1.36, 0.24], marsl: [-0.14, 1.37, 0.25], mpx: [-0.13, 1.37, 0.27], g19: [-0.03, 1.4, 0.5] }; // 개머리판이 오른쪽 어깨에 닿는 위치
let envTex = null; // 금속(총·헬멧)이 빛을 받도록 반사 환경을 깐다
function setEnv(k) { if (!envTex) envTex = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture; scene.environment = envTex; scene.environmentIntensity = k; }
function newGun(wid) { const gun = makeGun(wid); if (gun) { if (gun.userData.v2) { const B = GUNPOS[wid] || GUNPOS.mk18; gun.position.set(B[0], B[1], B[2]); gun.userData.base = B; } else gun.position.set(0.17, 1.27, 0.32); } return gun; }
function setGun(g, wid) {
  const ud = g.userData; if (!ud.ch) return; if (ud.gun) ud.body.remove(ud.gun); if (ud.guns) for (const k in ud.guns) ud.body.remove(ud.guns[k]);
  const gun = newGun(wid); if (gun) ud.body.add(gun); ud.gun = gun; ud.guns = { [wid]: gun }; ud.sling = ud.prevG = null; if (ud.holG) ud.holG.visible = wid !== 'g19';
}
const SWAP_T = 0.62; // 소총↔권총 전환 시간
function swapGun(u, wid) { // 총 객체를 버리지 않고 멜빵·권총집에 남겨 둔 채 전환한다 (부착물 유지)
  const ud = u.mesh.userData; if (!ud.rig || !ud.gun || !ud.gun.userData.v2) { setGun(u.mesh, wid); return; } if (ud.gun.userData.wid === wid) return;
  const old = ud.gun; let g = ud.guns[wid]; if (!g) { g = ud.guns[wid] = newGun(wid); if (ud.gmods && wid === 'g19') attachMods(g, wid, ud.gmods); ud.body.add(g); g.traverse((o) => { if (o.isMesh) o.castShadow = true; }); }
  g.visible = true; ud.gun = g; if (wid === 'g19') { ud.sling = old; ud.prevG = null; } else { ud.sling = null; ud.prevG = old; } u.swT = SWAP_T; u.fireCd = Math.max(u.fireCd || 0, SWAP_T);
}
let fitN = (Math.random() * HEAVY) | 0; const nextFit = () => (fitN = (fitN + 1) % HEAVY); // 복장은 돌아가며 섞는다
function makeModel(team, tag, wid, force, fit) {
  const ENEMY_TINT = [0xb08a6a, 0x8f8f96, 0xa87868, 0x7d8a70];
  const ch = (force && makeChar(force)) || makeChar(team === 'blue' ? 'operator_t2' : team === 'red' ? 'enemy_thug' : 'civilian_suit') // 실사 모델 우선
    || makeChar(team === 'blue' ? 'swat' : team === 'red' ? (Math.random() < 0.5 ? 'punk' : 'hoodie') : Math.random() < 0.5 ? 'civilian-casual' : 'civilian-suit');
  if (!ch) return makeBoxModel(team, tag);
  const g = new THREE.Group(), body = new THREE.Group(); body.add(ch.root); g.add(body); g.userData = { body, ch };
  if (team !== 'civ') setGun(g, wid);
  if (team === 'blue') addMarker(g, tag);
  g.userData.rig = ch.arms && (team === 'civ' || (g.userData.gun && g.userData.gun.userData.v2)) ? createRig(ch, ch.name) : null;
  if (g.userData.rig && ch.name === 'enemy_thug') attachGear(g, { variant: fit ?? nextFit() });
  if (!g.userData.rig) { playAnim(ch, team === 'civ' ? 'Idle' : 'Idle_Gun_Pointing'); ch.mixer.update(Math.random()); }
  return g;
}
function makeBoxModel(team, tag) {
  const g = new THREE.Group(), p = PAL[team], body = new THREE.Group(); g.add(body); g.userData.body = body;
  const lL = box(0.16, 0.78, 0.2, p.leg, -0.12, 0.39, 0), lR = box(0.16, 0.78, 0.2, p.leg, 0.12, 0.39, 0);
  body.add(lL, lR, box(0.46, 0.62, 0.28, p.body, 0, 1.08, 0));
  if (team !== 'civ') body.add(box(0.5, 0.44, 0.36, p.vest, 0, 1.1, 0));
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), new THREE.MeshStandardMaterial({ roughness: 0.85, color: p.skin })); head.position.y = 1.56; head.castShadow = true; body.add(head);
  if (team === 'blue') {
    const h = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 8, 0, PI * 2, 0, PI * 0.6), new THREE.MeshStandardMaterial({ roughness: 0.85, color: p.head })); h.position.y = 1.59; h.castShadow = true;
    body.add(h, box(0.1, 0.06, 0.12, 0x202224, 0, 1.7, 0.14), box(0.34, 0.36, 0.14, p.vest, 0, 1.12, -0.24));
  } else { const h = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8, 0, PI * 2, 0, PI * 0.55), new THREE.MeshStandardMaterial({ roughness: 0.85, color: p.head })); h.position.y = 1.57; body.add(h); }
  const aL = box(0.12, 0.5, 0.14, p.body, -0.26, 1.2, 0.2), aR = box(0.12, 0.5, 0.14, p.body, 0.28, 1.2, 0.16); aL.rotation.x = aR.rotation.x = -1.15; aL.rotation.z = -0.35; body.add(aL, aR);
  if (team !== 'civ') { const gun = box(0.06, 0.1, 0.72, p.gun, 0.14, 1.24, 0.52); body.add(gun, box(0.045, 0.045, 0.22, 0x0e0e0f, 0.14, 1.25, 0.95)); g.userData.gun = gun; }
  g.userData.legs = [lL, lR];
  if (team === 'blue') {
    const col = tag === '1' ? 0x4aa3ff : 0x63c77b;
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.455, 0.48, 48), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.55, depthWrite: false })); ring.rotation.x = -PI / 2; ring.position.y = 0.03; g.add(ring);
    g.add(label(tag, tag === '1' ? '#4aa3ff' : '#63c77b'));
  }
  return g;
}

// ───────────────────────── 월드 ─────────────────────────
const FLOORS = [0x5b5f63, 0x6b5a45, 0x53606b, 0x66605a, 0x4d5a50];
function* buildWorld() {
  openWindows(G);   const W = G.W, H = G.H, dummy = new THREE.Object3D(), col = new THREE.Color();
  scene.background = new THREE.Color(0x090b0d);
  const ST = STYLE[S.mission.id.replace('_h', '')], NT = !!S.mission.night, TW = !!G.town; setEnv(NT ? 0.045 : TW ? 0.16 : 0.5); scene.add(TW ? new THREE.HemisphereLight(0x7f9ede, 0x2c2b30, 0.62) : new THREE.HemisphereLight(0xa9bcd8, 0x23262c, NT ? 0.03 : 0.34)); S.las = makeLasers(scene); S.tac = { l: true, z: true };
  const sun = new THREE.DirectionalLight(0xb4c8ea, NT ? 0.05 : 0.42); sun.position.set(W / 2 - 9, 26, H / 2 + 10); sun.target.position.set(W / 2, 0, H / 2);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); const sc = sun.shadow.camera, e = Math.max(W, H) / 2 + 3; sc.left = -e; sc.right = e; sc.top = e; sc.bottom = -e; sc.far = 80; sun.shadow.bias = -0.0006;
  if (TW) { sun.color.setHex(0x9fbbf2); sun.intensity = 0.95; sc.left = sc.bottom = -27; sc.right = sc.top = 27; sc.far = 90; sun.shadow.normalBias = 0.03; scene.background.setHex(0x0b0f17); } // 해가 막 진 푸른 밤: 달빛 + 가로등·창문 불빛이 주인공. 그림자는 플레이어 주변만
  scene.add(sun, sun.target); S.sun = sun;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(W + 60, H + 60), new THREE.MeshStandardMaterial({ roughness: 0.85, color: 0x101214 })); ground.rotation.x = -PI / 2; ground.position.set(W / 2, TW ? -3 : -0.02, H / 2); scene.add(ground);
  const FT = { parquet: 0x97938c, plate: 0x8f9490, granite: 0xcfcfcf, slab: 0xb0b0b0, vinyl: 0xffffff, vinyl2: 0xffffff, epoxy: 0xffffff, raised: 0xffffff }; let nW = 0; const crates = [], kinds = {}, KIND = ['wood-floor', 'carpet', 'tile-floor'];
  for (let i = 0; i < W * H; i++) if (G.t[i] === 1 && !(TW && G.big[i])) nW++;
  const wSide = texMat('plaster-wall', 0xffffff); wSide.map = null; wSide.normalScale.set(0.8, 0.8); // 무늬 대신 칠한 석고: 색은 방별 페인트, 질감은 노멀맵으로
  // 벽: 칸마다 텍스처가 반복되지 않도록 월드 좌표로 이어 붙이고, 바닥 쪽은 때·그늘로 어둡게
  wallSide(wSide); const wTop = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 }); wallTop(wTop, ST && ST.top, TW); // 벽면 도장(dress.js)·단면(rooftop.js)
  const wgeo = new THREE.BoxGeometry(1, WALLH, 1), CD = capData(G); const aP = new Float32Array(nW * 4); wgeo.setAttribute('aN', new THREE.InstancedBufferAttribute(CD.N, 1)); wgeo.setAttribute('aO', new THREE.InstancedBufferAttribute(CD.O, 1)); wgeo.setAttribute('aK', new THREE.InstancedBufferAttribute(CD.K, 2)); wgeo.setAttribute('aP', new THREE.InstancedBufferAttribute(aP, 4));
  const wl = new THREE.InstancedMesh(wgeo, [wSide, wSide, wTop, wSide, wSide, wSide], nW); wl.castShadow = wl.receiveShadow = true;
  const open = (x, z) => x >= 0 && z >= 0 && x < W && z < H && G.t[x + z * W] !== 1;
  let wi = 0; const wallCol = {}, lamps = [];
  for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
    const i = x + z * W;
    if (G.t[i] === 1) { if (TW && G.big[i]) { wallCol[i] = [120, 96, 80]; continue; } dummy.position.set(x + 0.5, WALLH / 2, z + 0.5); dummy.updateMatrix(); wl.setMatrixAt(wi, dummy.matrix);
      let paint = 0, k = 0; for (const [ox, oz] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { const nx = x + ox, nz = z + oz, rr = open(nx, nz) ? G.room[nx + nz * W] : -1, q = rr >= 0 && G.rooms[rr].outdoor ? outWall(x, z) : rr >= 0 ? G.rooms[rr].pal ?? (G.rooms[rr].corridor ? 0 : 1 + rr % 6) : 0, ox0 = nx < 0 || nz < 0 || nx >= W || nz >= H; aP[wi * 4 + k++] = ox0 && ST ? ST.out || 0 : q; if (q) paint = q; }
      const pc = WPAL[paint][0]; wallCol[i] = [(pc >> 16) & 255, (pc >> 8) & 255, pc & 255]; wi++; continue; }
    const rid = G.room[i], r = rid >= 0 ? G.rooms[rid] : null, k = r && r.outdoor ? ['asphalt', 'pavement', 'grass', 'concrete-floor'][TOWN.g[i] - 1] || 'pavement' : r && r.floor ? r.floor : !r || r.corridor ? 'concrete-floor' : KIND[rid % 3];
    if (r && r.outdoor && TOWN.g[i] > 4) continue; // 물과 갑판은 harbor.js 가 그린다
    (kinds[k] = kinds[k] || []).push({ x, z });
    if (G.t[i] === 2 && !(G.win && G.win.has(i)) && !(r && (r.outdoor || (r.hq && S.mission.world)))) crates.push({ x, z });
  }
  windowMeshes(scene, G, WALLH, wSide, (x, z) => [[-1, 0], [1, 0], [0, -1], [0, 1]].map(([a, b]) => { const rr = open(x + a, z + b) ? G.room[x + a + (z + b) * W] : -1; return rr >= 0 && G.rooms[rr].outdoor ? outWall(x, z) : rr >= 0 ? G.rooms[rr].pal ?? (G.rooms[rr].corridor ? 0 : 1 + rr % 6) : 0; }));
  S.wl = wl; scene.add(wl); { const c = coping(G, CD, WALLH); if (c) scene.add(c); } yield;
  for (const k in kinds) { // 방 종류별 바닥: 월드 좌표 UV로 타일링
    const sz = (A.tex[k] && A.tex[k].size) || 2, pos = [], uv = [], nor = [], idx = [], fc = [];
    kinds[k].forEach((c, n) => { for (const [dx, dz] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { pos.push(c.x + dx, 0, c.z + dz); uv.push((c.x + dx) / sz, (c.z + dz) / sz); nor.push(0, 1, 0); const vx = c.x + dx, vz = c.z + dz; let wn = 0; for (const [ox, oz] of [[-1, -1], [0, -1], [-1, 0], [0, 0]]) { const tx = vx + ox, tz = vz + oz; if (tx < 0 || tz < 0 || tx >= W || tz >= H || G.t[tx + tz * W] === 1) wn++; } const ao = 1 - 0.2 * wn; fc.push(ao, ao, ao); /* 벽과 맞닿는 바닥 모서리를 어둡게(접지 그늘) */ } idx.push(n * 4, n * 4 + 2, n * 4 + 1, n * 4, n * 4 + 3, n * 4 + 2); });
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(fc, 3)); geo.setIndex(idx);
    const fmat = texMat(k, k === 'asphalt' ? 0x9a9a9a : k === 'grass' ? 0x77806a : k === 'concrete-floor' ? 0xb4b4b4 : k === 'wood-floor' ? 0x9d8a7c : FT[k] || 0xc4c4c4); fmat.vertexColors = true; floorFx(fmat, k === 'asphalt' ? 'concrete-floor' : k); const fm = new THREE.Mesh(geo, fmat); fm.userData.noLod = true; fm.receiveShadow = true; scene.add(fm); yield;
  }
  // 엄폐물 = 방 테마별 가구·화물 (CC0 모델, 칸 크기에 자동 맞춤)
  const THEMES = [{ s: ['crate-wood', 'oil-drum', 'cardboard-box', 'barrel-explosive'], d: ['shelf-tall'] }, { s: ['armchair', 'table-coffee', 'television', 'trashcan'], d: ['sofa'] }, { s: ['side-table-drawers', 'bookcase-open', 'chair-desk'], d: ['desk', 'table'] }, { s: ['fridge', 'kitchen-cabinet', 'cardboard-box'], d: ['bed-single', 'table'] }, { s: ['side-table-drawers', 'cardboard-box'], d: ['bed-single'] }];
  // w1·w2: 벽에 등을 대는 한 칸·두 칸 가구, f1·f2: 방 가운데 두는 것
  const PH = [{ w1: ['metal_tool_chest', 'barrel_03', 'wooden_crate_02'], w2: ['steel_frame_shelves_03'], f1: ['wooden_crate_02', 'cardboard_box_01', 'barrel_03'], f2: ['wooden_crate_02'] }, { w1: ['Television_01', 'wooden_bookshelf_worn', 'ArmChair_01'], w2: ['Sofa_01', 'vintage_wooden_drawer_01'], f1: ['ArmChair_01', 'cardboard_box_01'], f2: ['sofa_03', 'WoodenTable_01'] }, { w1: ['drawer_cabinet', 'wooden_bookshelf_worn'], w2: ['metal_office_desk', 'vintage_wooden_drawer_01'], f1: ['cardboard_box_01', 'ArmChair_01'], f2: ['metal_office_desk', 'WoodenTable_01'] }, { w1: ['electric_stove', 'drawer_cabinet', 'metal_tool_chest', 'wooden_bookshelf_worn'], w2: ['vintage_day_bed', 'vintage_wooden_drawer_01'], f1: ['cardboard_box_01', 'wooden_crate_02'], f2: ['WoodenTable_01'] }, { w1: ['drawer_cabinet', 'metal_tool_chest'], w2: ['vintage_day_bed', 'metal_office_desk'], f1: ['cardboard_box_01', 'ArmChair_01'], f2: ['vintage_day_bed'] }]; Object.assign(PH, PH2);
  const used = TW ? yield* furnish(scene, G, !!S.mission.world) : new Set(), isC = (x, z) => G.t[x + z * W] === 2 && !used.has(x + z * W), pick = (a, n) => a[n % a.length], wall = (x, z) => x >= 0 && z >= 0 && x < W && z < H && G.t[x + z * W] === 1, BK = [[0, -1, 0], [-1, 0, PI / 2], [1, 0, -PI / 2], [0, 1, PI]], _bx = new THREE.Box3(), one = (r, a, n) => { const t = r ? (r.fn = r.fn || {}) : {}; let b = null; for (let i = 0; i < a.length; i++) { const k = a[(n + i) % a.length]; if (b == null || (t[k] || 0) < (t[b] || 0)) b = k; } t[b] = (t[b] || 0) + 1; return b; }; // 한 방에서 같은 가구가 겹치지 않게 덜 쓴 것부터
  for (const c of crates) {
    if (!isC(c.x, c.z)) continue; used.add(c.x + c.z * W);
    const rr = G.roomAt(c.x + 0.5, c.z + 0.5), ti = rr && rr.theme != null ? rr.theme : rr && !rr.corridor ? rr.id % 4 : 0, th = THEMES[ti] || THEMES[0], ph = PH[ti], seed = c.x * 7 + c.z * 3; let m = null, px = c.x + 0.5, pz = c.z + 0.5, ry = [0, PI][seed % 2];
    const ex = seed % 3 !== 0 ? (isC(c.x + 1, c.z) ? 1 : isC(c.x, c.z + 1) ? 2 : 0) : 0, x2 = c.x + (ex === 1), z2 = c.z + (ex === 2), back = BK.find(([a, b]) => (ex === 0 || (ex === 1 ? b : a)) && wall(c.x + a, c.z + b) && wall(x2 + a, z2 + b));
    if (ex) { m = fitProp([one(rr, back ? ph.w2 : ph.f2, seed), pick(th.d, seed)], 1.86, 0.88, 1.6, !!back); if (m) { used.add(x2 + z2 * W); px = (c.x + x2 + 1) / 2; pz = (c.z + z2 + 1) / 2; ry = back ? back[2] : ex === 2 ? PI / 2 : ry; } }
    else m = fitProp([one(rr, back ? ph.w1 : ph.f1, seed), pick(th.s, seed)], 0.86, 0.86, 1.5, !!back), ry = back ? back[2] : ry;
    if (!m) { const h = rnd(0.7, 1.0); m = box(0.9, h, 0.9, 0x6d5b3c, 0, h / 2, 0); }
    m.position.set(px, 0, pz); m.rotation.y = ry + (back ? 0 : rnd(-0.12, 0.12)); if (back) { m.updateMatrixWorld(true); _bx.setFromObject(m); if (back[0] < 0) m.position.x -= _bx.min.x - c.x - 0.02; else if (back[0] > 0) m.position.x += c.x + 0.98 - _bx.max.x; else if (back[1] < 0) m.position.z -= _bx.min.z - c.z - 0.02; else m.position.z += c.z + 0.98 - _bx.max.z; } // 벽에 붙인다
    m.visible = false; scene.add(m);
    if (rr) (rr.props = rr.props || []).push(m); yield;
  }
  // 문
  for (const d of G.doors) {
    if (d.free) continue; const g = ST ? doorMesh(ST.door, d.locked) : new THREE.Group(); if (!ST) { const pn = box(0.92, 1.4, 0.09, d.locked ? 0x4c5157 : 0x7a5a3a, 0.46, 0.7, 0); if (!d.locked) pn.material = texMat('wood-floor', 0x8a6a4c); else pn.material = new THREE.MeshStandardMaterial({ color: 0x4c5157, roughness: 0.45, metalness: 0.7 }); g.add(pn);
    if (d.locked) g.add(box(0.5, 0.12, 0.11, 0xa33a2e, 0.46, 0.95, 0));
    g.add(box(0.06, 0.06, 0.16, 0xc9c9c9, 0.82, 0.72, 0)); }
    if (d.ns) { g.position.set(d.x + 0.04, 0, d.z + 0.5); d.base = 0; } else { g.position.set(d.x + 0.5, 0, d.z + 0.04); d.base = -PI / 2; }
    g.rotation.y = d.base; d.mesh = g; scene.add(g); yield;
  }
  // 미확인 구역 덮개 (전장의 안개)
  const RF = TW ? roofMat() : null; for (const r of G.rooms) {
    if (r.outdoor) { r.fog = { material: {}, visible: false }; continue; } const pos = [], idx = [];
    r.cells.forEach((c, k) => { pos.push(c.x, 0, c.z, c.x + 1, 0, c.z, c.x + 1, 0, c.z + 1, c.x, 0, c.z + 1); idx.push(k * 4, k * 4 + 2, k * 4 + 1, k * 4, k * 4 + 3, k * 4 + 2); });
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx);
    r.fog = new THREE.Mesh(geo, veilMat()); r.fog.position.y = 0.06; { const E = new Float32Array(pos.length / 3), wl0 = (x, z) => x < 0 || z < 0 || x >= W || z >= H || G.t[x + z * W] === 1; for (let i = 0; i < E.length; i++) { const x = pos[i * 3], z = pos[i * 3 + 2]; let d = 3; for (let a = -3; a < 3; a++) for (let b = -3; b < 3; b++) if (wl0(x + a, z + b)) d = Math.min(d, Math.hypot(a < 0 ? -a - 1 : a, b < 0 ? -b - 1 : b)); E[i] = d; } geo.setAttribute('aE', new THREE.BufferAttribute(E, 1)); } r.fog.renderOrder = 10; scene.add(r.fog); if (TW) { geo.computeVertexNormals(); r.fog.material = RF.clone(); r.fog.material.onBeforeCompile = RF.onBeforeCompile; r.fog.material.customProgramCacheKey = RF.customProgramCacheKey; r.fog.position.y = WALLH + 0.002; r.fog.castShadow = false; r.fog.receiveShadow = true; roofKind(geo, r); r.top = roomRoofKit(G, r, WALLH); if (r.top) scene.add(r.top); } yield; // 도심: 들어가기 전에는 지붕이 덮여 있다
  }
  // 방 조명: 일부 방은 소등 상태 → 웨폰 라이트가 중요
  for (const r of G.rooms) {
    if (NT) { if (r.corridor && r.cells.length > 20) lamps.push({ x: r.minX + 1.2, z: r.cz, h: 2.3, r: 7, c: new THREE.Color(0xff2a14).multiplyScalar(0.16) }); else if (r.id % 4 === 1) lamps.push({ x: r.maxX + 0.3, z: r.minZ + 0.7, h: 0.8, r: 4, c: new THREE.Color(0x6fa8ff).multiplyScalar(0.12) }); continue; } // 정전: 비상등과 꺼지지 않은 모니터 불빛만
    if (r.outdoor || r.hq || (!r.corridor && ST && r.id % ST.dark === ST.dark - 1)) continue;
    const n = r.corridor ? Math.max(1, Math.round(Math.max(r.maxX - r.minX, r.maxZ - r.minZ) / 9)) : 1;
    for (let k = 0; k < n; k++) {
      const f = (k + 0.5) / n, lx = r.corridor && r.maxX - r.minX > r.maxZ - r.minZ ? r.minX + (r.maxX - r.minX + 1) * f : r.cx, lz = r.corridor && r.maxX - r.minX <= r.maxZ - r.minZ ? r.minZ + (r.maxZ - r.minZ + 1) * f : r.cz;
      lamps.push({ x: lx, z: lz, h: 2.4, r: 12, c: new THREE.Color(ST ? ST.lamp[r.id % 3 ? 0 : 1] : r.id % 3 ? 0xffd2a0 : 0xd6e4ff).multiplyScalar((r.corridor ? 1.05 : 1.45) * (ST && ST.lk || 1)) });
    }
  }
  if (TW) { S.town = yield* buildTown(scene, G); yield; { const w = (x, z, h, r, k, c = 0xffd9ae) => ({ x, z, h, r, c: new THREE.Color(c).multiplyScalar(k) }); lamps.unshift(...S.town.lamps, ...(S.mission.world ? cityLamps(S.save) : [])); lamps.unshift(w(28.4, 52.6, 2.4, 12, 1.5), w(31.3, 56.2, 1.9, 5, 0.9), w(35.6, 51.2, 2.4, 9, 1.35, 0xe4ecff), w(35.6, 56.2, 2.2, 7, 0.8, 0xffd9ae)); } if (lamps.length > 88) lamps.splice(88); }
  S.yard = ST && !TW ? 1 : null; if (S.yard) scene.background.setHex(0x0a0d12); yield; dress(scene, G, WALLH, ST); yield; if (ST && ST.lines) floorLines(scene, G, ST.lines); giStart(G, lamps, wallCol); if (S.bld) S.giW = giCompile(renderer); yield; { const t = topStart(G, lamps); if (t.mesh) scene.add(t.mesh); wl.onBeforeRender = t.scan; } if (TW) sightStop(); else sightStart(G); yield; if (S.yard) S.yard = buildYard(scene, G, S.mission.id, ST); // 벽에 막히는 실시간 조명
  // 문 선택 표시
  S.doorMark = makeDoorMark(scene, WALLH);
  { const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(20 * 3), 3));
    const line = new THREE.Line(lg, new THREE.LineBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.9, depthTest: false })); line.frustumCulled = false; line.renderOrder = 30; line.visible = false;
    const ring = new THREE.Mesh(new THREE.RingGeometry(4.42, 4.5, 64), new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.5, depthWrite: false, depthTest: false, side: THREE.DoubleSide })); ring.rotation.x = -PI / 2; ring.renderOrder = 30; ring.visible = false;
    const dot = new THREE.Mesh(new THREE.CircleGeometry(0.22, 20), ring.material); ring.add(dot); scene.add(line, ring); S.thr = { line, ring }; }
  yield; S.FX = createFX(scene); yield; S.blood = makeBlood({ scene, G, wallN, smoke: (o) => S.FX.smoke(o) }); S.FX.gun.soft = (x, z) => isSoft(surfAt(x, z)); S.FX.env(surfAt, (x, z) => { const r = G.roomAt(x, z); return r ? (r.outdoor ? 0 : 2.2) : G.town ? 0 : 2.2; }, () => PX.on); yield; setMats(KITM, streetMats()); S.pr = makeBreaks({ scene, G, S, FX: S.FX, hear, lamps, giLamp, giDark, solid: fxSolid, ship: (x) => x > 142.8 && !!S.mission.field, shipSolid, steel: ST ? /steel|blast|lab/.test(ST.door) : false, zeds: () => S.z && S.z.list }); yield* S.pr.scan(); if (G.town) { S.gs = makeShade({ scene, G, lamps, fix: S.pr.fix, sim: S.pr.sim, skip: () => [...S.units.map((u) => u.mesh), ...G.doors.map((d) => d.mesh)], x1: 139.6 }); S.onGone = S.gs.gone; yield* S.gs.prep(renderer); } S.wave = makeWave({ S, G, FX: S.FX, pr: S.pr, lamp: lamps, hear }); S.wave.kick = (k, x, z) => { const p = S.player, a = jolt(k, x, z, p, G.los(x, z, p.x, p.z)); rumbleBlast(a, Math.hypot(p.x - x, p.z - z) / SOUND); }; sfx.blastAt((x, z) => { const r = G.roomAt(x, z); return { s: surfAt(x, z), in: !!r && !r.outdoor }; }); S.vt = makeVault({ go: (e, x, z, dt, sp) => { navTo(e, x, z, dt, sp); if (e.moving) turnTo(e, e.mvA, 7, dt); }, scene, G, S, sfx, hear, label, noise: alertNoise, foot: footfall, busy: fBusy, tip: (t) => { if (S.time > 20) hud.hint(t); } }); yield* S.vt.scan(); // 부서지고 넘어지는 물건(breaks.js)
  S.flashLight = new THREE.PointLight(0xffd9a0, 0, 9, 1.5); S.flashLight.position.y = 1.3; S.mzl = []; S.mzS = 0; // 장면에 넣지 않고 조명맵(gi.js)이 읽는다 → 벽을 통과하지 않음
}
// 미확인 방: 새까만 구멍 대신, 벽 가까이는 바닥이 비치고 안쪽으로 갈수록 어두워지는 장막
function veilMat() {
  const m = new THREE.MeshBasicMaterial({ color: 0x0a0d11, transparent: true, opacity: 0.97, depthWrite: false });
  m.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aE; varying float vE; varying vec2 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvE = aE; vP = position.xz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vE; varying vec2 vP;').replace('#include <color_fragment>', `#include <color_fragment>
      { float w = fwidth(vP.x + vP.y) + .001, h = abs(fract((vP.x + vP.y) * 1.6) - .5) / 1.6; diffuseColor.rgb += vec3(.006, .009, .012) * smoothstep(w, 0., h - .012); diffuseColor.a *= mix(.6, .955, smoothstep(0., 1.9, vE)); }`); };
  m.customProgramCacheKey = () => 'veil'; return m;
}
function makeCone(n, color, op) {
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array((n + 2) * 3), 3));
  const idx = []; for (let i = 1; i <= n; i++) idx.push(0, i, i + 1); geo.setIndex(idx);
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op, depthWrite: false, side: THREE.DoubleSide })); m.frustumCulled = false; m.userData.n = n; m.renderOrder = 2; scene.add(m); return m;
}
function updateCone(m, u, fov, len) {
  const p = m.geometry.attributes.position, n = m.userData.n; p.setXYZ(0, u.x, 0.04, u.z);
  for (let i = 0; i <= n; i++) { const a = u.ang - fov / 2 + (fov * i) / n, sx = Math.sin(a), cz = Math.cos(a), d = G.ray(u.x, u.z, sx, cz, len); p.setXYZ(i + 1, u.x + sx * d, 0.04, u.z + cz * d); }
  p.needsUpdate = true;
}

// ───────────────────────── 유닛 ─────────────────────────
function mkUnit(team, cx, cz, o, tag) {
  const u = { team, x: cx + 0.5, z: cz + 0.5, ang: 0, r: 0.3, hp: 100, maxHp: 100, armor: 0, maxArmor: 0, alive: true, down: false, stun: 0, fireCd: 0, reload: 0, moving: false, walk: 0, spreadMul: 1, reloadMul: 1, speedMul: 1, kills: 0, arrests: 0, senseT: Math.random() * 0.1, target: null, react: 0, burst: 0, pause: 0, path: null, pathT: 0, status: '', ...o };
  u.ammo = u.w ? u.w.mag : 0; u.mesh = makeModel(team, tag, u.w && u.w.id, u.who || null, u.fit); if (u.op) attachGear(u.mesh, { role: u.op.role, idx: u.idx + 1, armor: u.op.armor, look: u.op.look, night: !!(S && S.mission && S.mission.night), eq: u.op.eq }); u.mesh.position.set(u.x, 0, u.z); scene.add(u.mesh); return u;
}
// 대원 한 명: 장비·능력치·라이트까지 갖춰 만든다
const infl = (o) => ({ maxHp: 100 + o.vit * 10, reloadMul: 1 - o.react * 0.04 });
function blueStat(oi, i) {
  const { save, mission } = S, fo = mission.field && fieldOp(save, oi), o = fo || save.ops[oi], w = roleGun(fo ? Object.assign(armed(fo.eq, i ? 'std' : fo.eq.am), { id: o.weapon }) : applyMods(WEAPONS[o.weapon], modsOf(o, o.weapon)), i ? o.role : ''), ar = fo ? arOf(fo.eq) : ARMORS[o.armor], I = infl(o); // 무기 커스텀 부착물 반영
  const q = { w, op: o, maxHp: I.maxHp, hp: I.maxHp, armor: ar.armor, maxArmor: ar.armor, speedMul: ar.speed * w.mob, spreadMul: (i === 0 ? 1.05 : 1.3) - o.aim * 0.07, reloadMul: I.reloadMul, reactBase: (0.48 - o.react * 0.04) * (o.role === '포인트맨' ? 0.8 : 1) / w.aim };
  if (fo) { const t = fo.tier; q.maxHp += t.hp; q.hp = q.maxHp; q.spreadMul *= t.sp; q.speedMul *= t.mv; q.reloadMul *= t.rl * ar.reload; q.spreadMul *= ar.spread; q.bite = ar.zed; q.cut = ar.cut; }
  const sk = skillMul(save, oi); q.sk = sk.has; q.tk = sk.tk; q.maxHp = Math.round(q.maxHp); q.armor += sk.ar; q.maxArmor += sk.ar; q.speedMul *= sk.mv; q.spreadMul *= sk.sp; q.reloadMul *= sk.rl; q.reactBase *= sk.rc; if (sk.mag !== 1) w.mag = Math.round(w.mag * sk.mag); if (sk.ap) w.ap = Math.min(1, (w.ap || 0) + sk.ap);
  if (!fo && injured(save, oi)) { q.maxHp -= 30; q.hp = q.maxHp; q.spreadMul *= 1.2; q.speedMul *= 0.94; } // 부상을 안고 출동
  return q;
}
const blueSig = (oi, i) => { const e = rpg(S.save).eq[oi], o = S.save.ops[oi]; return JSON.stringify([i, e.gun.w, e.gun.q, e.gun.m, e.gun.u, e.gun.pu, ...GSLOT.map((s) => e[s]), o.look, o.lvl, o.vit, o.aim, o.react, o.role, skillSig(S.save, oi)]); };
const teamSk = (id) => S.blues.some((b) => !b.down && b.sk && b.sk[id]), revMax = () => (S.z ? 2 : 1) + (S.player.sk.hold ? 1 : 0) + (teamSk('again') ? 1 : 0);
function makeBlue(oi, i, c) {
  const q = blueStat(oi, i), o = q.op, w = q.w, u = mkUnit('blue', c.x, c.z, { ...q, isPlayer: i === 0, idx: oi, call: o.call, role: o.role, faceAng: PI }, String(i + 1));
  attachMods(u.mesh.userData.gun, o.weapon, w.mods); u.ang = PI; if (S.mission.world) u.sig = blueSig(oi, i); if (o.role === '지원사수') u.mags = 8;
  const wl = new THREE.SpotLight(0xf2f6ff, 40 * w.light, 20 * Math.sqrt(w.light), 0.42, 0.6, 0.8); wl.position.set(-0.12, 1.42, 0.75); wl.target.position.set(-0.12, 0.75, 7); u.wlight = w.light; if (i === 0) u.mesh.add(wl, wl.target); // 대원 라이트는 조명맵 원뿔로 처리
  if (i === 0) { wl.castShadow = true; wl.shadow.mapSize.set(2048, 2048); wl.shadow.camera.near = 0.3; wl.shadow.bias = -0.002; } u.light = wl;
  u.cone = makeCone(i === 0 ? 64 : 20, i === 0 ? 0xdfe8f0 : 0x8fd6a0, i === 0 ? 0.022 : 0.012); return u;
}
// 위협도(o.t 0~1.25)가 오르면 방탄판을 입고 군용 총을 든 고참이 섞인다
const EGUN = { mk18: { ...WEAPONS.mk18, dmg: 24, rpm: 640, spread: 0.044, ap: 0.4 }, hk416: { ...WEAPONS.hk416, dmg: 26, rpm: 600, spread: 0.038, ap: 0.55 }, m870: { ...WEAPONS.m870, dmg: 6.5, spread: 0.12, ap: 0 }, ak74m: { ...WEAPONS.ak74m, dmg: 25, rpm: 600, spread: 0.041, ap: 0.45 }, ak105: { ...WEAPONS.ak105, dmg: 25, rpm: 620, spread: 0.039, ap: 0.5 }, aksu: { ...WEAPONS.aksu, dmg: 23, rpm: 660, spread: 0.052, ap: 0.35 } };
function makeRed(c, i = 0, o = {}) {
  const mission = S.mission, heavy = c.heavy || o.heavy, th = o.t || 0, vet = !heavy && !o.role && th > 0.1 && Math.random() < 0.15 + 0.4 * th, rush = i % 3 === 2 && !vet, gun = vet ? (Math.random() < 0.18 ? EGUN.m870 : Math.random() < 0.5 ? EGUN[th > 0.6 && Math.random() < 0.5 ? 'ak105' : Math.random() < 0.35 ? 'aksu' : 'ak74m'] : Math.random() < th * 0.6 ? EGUN.hk416 : EGUN.mk18) : heavy && th > 0.4 ? EGUN.hk416 : rush ? WEAPONS.uzi : WEAPONS.ak;
  const RL = ROLE[o.role], e = mkUnit('red', c.x, c.z, { fit: RL ? RL.fit : heavy ? HEAVY : vet ? VET[(Math.random() * 2) | 0] : undefined, w: RL && RL.w ? EGUN[RL.w] || WEAPONS[RL.w] : gun, kind: rush ? 'rusher' : 'guard', state: 'idle', spreadMul: 1.55, reactBase: rnd(0.32, 0.62), resolve: Math.random(), wander: rnd(1, 5), lkx: 0, lkz: 0, lost: 0, sees: false, home: o.home || G.roomAt(c.x + 0.5, c.z + 0.5) });
  const df = o.diff || mission.diff || 1; e.spreadMul /= df; e.reactBase /= df;
  if (mission.hard) { e.hp = e.maxHp = Math.round(e.maxHp * 1.2); e.resolve += 0.15; }
  e.torch = !!mission.night && i % 5 < 2; if (heavy) { e.kind = 'guard'; e.heavy = true; e.armor = e.maxArmor = 90; e.hp = e.maxHp = 130; e.resolve += 0.35; e.mesh.scale.setScalar(1.1); }
  if (th) { e.hp = e.maxHp = Math.round(e.maxHp * (1 + 0.35 * th)); if (heavy) e.armor = e.maxArmor = Math.round(90 * (1 + 0.8 * th)); } if (vet) { e.vet = true; e.armor = e.maxArmor = Math.round(40 + 50 * th); e.resolve += 0.15; }
  e.ring = new THREE.Mesh(new THREE.RingGeometry(0.41, 0.47, 40), new THREE.MeshBasicMaterial({ color: 0xff4a30, transparent: true, opacity: 0.95, depthWrite: false })); e.ring.rotation.x = -PI / 2; e.ring.position.y = 0.03; e.mesh.add(e.ring);
  e.ang = rnd(0, PI * 2); e.mesh.visible = false; S.units.push(e); S.reds.push(e); if (RL && S.fo) S.fo.fit(e, o.role); return e;
}
let crowdN = (Math.random() * 97) | 0; const CIVALL = [...CROWD.slice(0, 6), ...Object.values(FOLKL)];
function civLook() { const used = new Set(S.civs.map((c) => c.who)), n = S.fd && S.fd.nextLook && S.fd.nextLook(); if (n && !used.has(n)) return n; const L = S.fd ? CROWD.slice(0, 6) : CIVALL; for (let i = 0; i < L.length; i++) { const k = L[crowdN++ % L.length]; if (!used.has(k)) return k; } return L[crowdN++ % L.length]; }
function makeCiv(c) { const who = civLook(), h = mkUnit('civ', c.x, c.z, { who }); h.who = who; if (h.mesh.userData.ch && h.mesh.userData.ch.name === 'civilian_suit') suitTint(h.mesh.userData.ch.root, CIVC[(Math.random() * CIVC.length) | 0]); if (!h.mesh.userData.ch) h.mesh.userData.body.scale.y = 0.62; h.mesh.visible = false; S.units.push(h); S.civs.push(h); return h; }
// 도시: 멀어진 사람을 치운다
function dropUnit(u) {
  for (const L of [S.units, S.reds, S.civs, S.blues, S.mates]) { const i = L.indexOf(u); if (i >= 0) L.splice(i, 1); } u.alive = false; scene.remove(u.mesh); if (u.gh) scene.remove(u.gh); if (u.cone) { scene.remove(u.cone); u.cone.geometry.dispose(); }
  if (u.drop) { scene.remove(u.drop.m); const i = S.drops.indexOf(u.drop); if (i >= 0) S.drops.splice(i, 1); } u.mesh.traverse((o) => { if (o.isSkinnedMesh && o.skeleton) o.skeleton.dispose(); });
  for (const b of S.blues) if (b.target === u) b.target = null; const A = u.act; if (A) endAct(A);
}
// 도시: 들어가 본 방을 다시 덮고 부서진 문을 고친다 (사람이 멀리 있을 때만 부른다)
function veilRoom(r) { const i = S.fades.indexOf(r); if (i >= 0) S.fades.splice(i, 1); r.revealed = r.cleared = r.calm = false; r.peek = 0; r.fog.visible = true; r.fog.material.opacity = 1; if (r.top) r.top.visible = true; if (r.props) for (const m of r.props) m.visible = false; }
function mendDoor(d) { if (d.free) return; if (d.gone) scene.add(d.mesh); if (d.bits) { for (const m of d.bits) scene.remove(m); d.bits = null; } d.gone = false; d.hp = undefined; d.open = !!S && S.units.some((u) => u.alive && Math.floor(u.x) === d.x && Math.floor(u.z) === d.z); } // 문 자리에 사람이 서 있으면 열어 둔다
// 도시: 바뀐 편성·장비를 지금 서 있는 분대에 반영한다
function syncSquad(ids) {
  const p = S.player, keep = S.mates.slice(); S.squad = { mode: 'follow', lastRoom: G.roomAt(p.x, p.z) }; const spots = freeCellsNear(Math.floor(p.x), Math.floor(p.z), 9, true), out = [];
  ids.slice(1).forEach((oi, k) => { const i = k + 1, sig = blueSig(oi, i); let m = keep.find((x) => x.idx === oi && x.sig === sig); if (m) keep.splice(keep.indexOf(m), 1); else { const o = keep.find((x) => x.idx === oi) || keep[0], c = o ? { x: Math.floor(o.x), z: Math.floor(o.z) } : spots[k * 2] || spots[0]; m = makeBlue(oi, i, c); } out.push(m); });
  for (const m of keep) dropUnit(m); S.mates = out; S.blues = [p, ...out]; S.units = [...S.blues, ...S.units.filter((u) => u.team !== 'blue')];
  const sig = blueSig(p.idx, 0); if (p.sig !== sig) { p.sig = sig; const q = blueStat(p.idx, 0), o = q.op; Object.assign(p, q); attachGear(p.mesh, { role: o.role, idx: p.idx + 1, armor: o.armor, look: o.look, night: false, eq: o.eq }); p.wk = wornKey(o.eq); }
}
const wornKey = (eq) => (eq ? GSLOT.map((s) => (eq[s] || '').split(':')[0]).join() : '');
// 작전 중에 갈아입은 모습 (저장은 기지에 들어갈 때 된다)
function wearNow(eq) { const p = S.player, k = wornKey(eq), o = p.op; if (p.wk === k) return; p.wk = k; attachGear(p.mesh, { role: o.role, idx: p.idx + 1, armor: arOf(eq).look, look: S.save.ops[p.idx].look, night: false, eq }); }
import { furnish as layFurn, deploy, nextPlan } from './layout.js';
function scatter(more = 0) { layFurn(G); deploy(G, more); nextPlan(G); } // 배치는 layout.js, more: 4명을 넘긴 인원만큼 적 증원
function freeCellsNear(cx, cz, n, skipFirst) {
  const out = [], seen = new Set([cx + ',' + cz]), q = [{ x: cx, z: cz }];
  while (q.length && out.length < n) {
    const c = q.shift(); if (!(skipFirst && c.x === cx && c.z === cz)) out.push(c);
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = (c.x + dx) + ',' + (c.z + dz); if (!seen.has(k) && G.free(c.x + dx, c.z + dz)) { seen.add(k); q.push({ x: c.x + dx, z: c.z + dz }); } }
  }
  return out;
}

let hudWarm = false;
import { makeField, fieldOp } from './field.js';
import { rpg, armed, arOf, GSLOT, DEFM, CLS } from './rpg.js';
import { lootMesh, ring as lootRing } from './loot.js';
import { updateMarks } from './marks.js';
import { skillMul, skillHit, skillSig } from './skills.js';
import { cityLamps } from './main_line.js';
import { PAL as CIVC, LOOKS as FOLKL, CROWD } from './folk.js';
import { makeBlood } from './blood.js';
import { eyeWarm } from './eyewear.js';
import { DOLL, drawDoll, snapOp, warmOp, PORT as PIX } from './doll.js';
import { gunSrc, heldSrc, gunPicStep, gunPicBusy } from './gunpic.js';
// 장면에 없는 대원도 화면에 보여 준다: 모습이 바뀔 때만 새로 만든다
function opMesh(save, i, eq) { const o = save.ops[i], m = makeModel('blue', '', o.weapon); attachGear(m, { role: o.role, idx: i + 1, armor: o.armor, look: o.look, eq }); lowReady(m); for (let k = 0; k < 30; k++) updateRig(m.userData.rig, 1 / 30, { x: 0, z: 0, yaw: 0, vx: 0, vz: 0, aim: 0, hands: 'gun', reload: null, gun: m.userData.gun, wid: o.weapon }); return m; }
let snapT = {}, snapW = Promise.resolve(); const snapQ = (save, i, ms = 350) => { clearTimeout(snapT[i]); const id = snapT[i] = setTimeout(() => { snapW = snapW.then(async () => { if (snapT[i] !== id) return; await loadFaces(); const m = opMesh(save, i, null); await warmOp(renderer, scene.environment, m); if (snapT[i] === id) snapOp(renderer, scene.environment, m, i); }).catch((e) => console.warn('초상 실패', e)); }, ms); };
export const snapAll = (save, all) => save.ops.forEach((o, i) => { if ((o.look || all) && !PIX['op' + i]) snapQ(save, i, 1200 + i * 260); });
const bench = {}; function benchMesh(save, i) { const e = rpg(save).eq[i], o = save.ops[i], k = JSON.stringify([i, o.look, o.role, wornKey(e), e.gun.w]); if (bench.k !== k) { if (bench.m) scene.remove(bench.m); bench.k = k; bench.m = opMesh({ ops: save.ops.map((q, n) => (n === i ? { ...q, weapon: e.gun.w, armor: arOf(e).look } : q)) }, i, e); bench.m.visible = false; } if (bench.m.parent !== scene) scene.add(bench.m); return bench.m; }
import { evCase } from './loot.js';
import { UI } from './scale.js';
import { nameRooms, placeName } from './places.js';
import { CMD, MODE, DOWN, stName, ga } from './words.js';
import { makeDoorMark } from './doormark.js';
import { makeTech, techMesh } from './drone.js';
import { makeQuick, sideButtons } from './quick.js';
import { retire, freeTick, memStat, share } from './mem_free.js'; share(() => [supTex, decalTex, decalMat, holeGeo, holeMat, decalGeo, tieG, tieM, arcGeo, arcMat, chemGeo, chemMat]);
import { retShot, retDry, retFrame, foeFrame, foeClear } from './reticle.js';
import { makeFoes, ROLE } from './foes.js';
export const startMission = (...a) => runNow(missionSteps(...a));
// 작전 준비 전체. st: 불러오기 화면 뒤에서 여러 화면에 나눠 하는 중(그동안 그리기·조작을 멈춘다)
export function* missionSteps(mission, save, onEnd, onAbort, st = false) { bigTex(renderer, false); faceFree(); // 가까이용 큰 그림은 돌려놓고 들어간다
 
  if (S && S.tech) S.tech.dispose(); if (S && S.eod) S.eod.close(); setGrade(mission.id.replace('_h', '')); cineClear();
  L = null; retire(scene); scene = new THREE.Scene(); camera.fov = 40; camera.near = 0.5; camera.far = 200; camera.updateProjectionMatrix(); G = new Grid(mission.rows); const team = squadOf(save, mission); if (mission.zombie || mission.town) townRooms(G); else { const f = PLACE[mission.id.replace('_h', '')]; if (f) for (const r of G.rooms) { const [floor, theme, pal] = f(r, r.cells.length); Object.assign(r, { floor, theme, pal }); } nameRooms(G, mission.id.replace('_h', '')); } if (!mission.zombie && !mission.town) scatter(Math.max(0, team.length - 4));
  joltClear();
  S = { state: 'play', time: 0, mission, save, onEnd, onAbort, brass: [], units: [], blues: [], mates: [], reds: [], civs: [], fx: [], bangs: [], trail: [], fades: [], stats: { kills: 0, arrests: 0, rescued: 0, civKilled: 0, badKills: 0, downs: 0 }, squad: { mode: 'follow' }, aim: { x: 0, z: 0 }, tick: { hud: 0, reveal: 0, cuff: 0, end: 0 }, ctxDoor: null, shake: 0, paused: false, medkits: 3, pills: 2, acts: [], drops: [], charges: 2, teamBangs: 2, bangCount: 3 }; S.bld = S.ldHold = st; yield;
  const sup = S.aid = picked(save, mission); if (sup.includes('inside')) { mission = S.mission = { ...mission, bombTime: (mission.bombTime || 240) + 60 }; for (const d of G.doors) d.locked = false; } // 내부 협조자
  yield* buildWorld(); yield 0.35;
  const sp = G.spawn.P, spots = freeCellsNear(sp.x, sp.z, team.length, false);
  for (const [i, oi] of team.entries()) { yield; const u = makeBlue(oi, i, spots[i] || sp); S.units.push(u); S.blues.push(u); if (i === 0) S.player = u; else S.mates.push(u); const r = save.ops[oi].role; if (!mission.world) { if (r === '브리처') S.charges++; if (r === '메딕') S.medkits++; } } if (S.player.sk.bangs) S.teamBangs += 2;
  const p = S.player; const po = save.ops[team[0]], pm = po && po.mods && po.mods.g19 ? modsOf(po, 'g19') : null, pw = pm ? applyMods(WEAPONS.g19, pm) : WEAPONS.g19; p.mesh.userData.gmods = pm; p.slots = [{ w: p.w, ammo: p.w.mag, mags: mission.zombie ? 10 : 5 }, { w: pw, ammo: pw.mag, mags: mission.zombie ? 6 : 3 }]; p.slot = 0; p.still = 0;
  if (st) { yield; const E = G.spawn.E, n = E.filter((c) => !c.heavy).length, V = mission.world ? [0, 1, 2, 3, 4, 5, HEAVY, ...VET, ...Object.values(ROLE).map((r) => r.fit)] : Array.from({ length: Math.min(n, HEAVY) }, (_, i) => (fitN + 1 + i) % HEAVY); if (E.some((c) => c.heavy)) V.push(HEAVY); if ((mission.extra || []).includes('hvt')) V.push(LEAD); const h = V.length && makeChar('enemy_thug'); if (h) yield* thugSteps(h, createRig(h, h.name), V); } // 적의 옷·장비 형상을 나눠 만들어 둔다
  for (const [i, c] of G.spawn.E.entries()) { yield; makeRed(c, i); }
  for (const c of G.spawn.H) { yield; makeCiv(c); } yield 0.45;
  setupObjectives(mission); beacons(mission); if (mission.zombie || mission.world) { const S0 = S; S.bangCount = 4; if (mission.field) S.fd = {}; if (st) yield* hordeSteps(); S.z = makeZ({ S, G, scene, solid: fxSolid, feel, blood: () => S0.blood, hear, damage, destroyDoor, blast, radio, gest, end, move, decal, shotFx, label, mouse, fit: fitProp, camera: () => camera, uiCam, fd: () => S0.fd || null, view: () => ({ x: camT.x, z: camT.z, k: camDist * ((S.fv && S.fv.s) || 1) * (1 + 0.22 * (S.lookK || 0)) * (1 + 0.32 * Math.abs(Math.sin(cam.y)) + 0.9 * Math.max(0, 1.12 - cam.p)) * (S.tech ? S.tech.reach() : 1) }), live: () => S === S0 && S.state === 'play', supDrop: (k, x, z) => addSup(k, { x, z, room: G.roomAt(x, z) }) }); yield; S.z.setup(); yield; }
  if (mission.field) S.fo = makeFoes({ S, G, scene, radio, hear, blast, decal, damage, shotFx, shoot, nav: navTo, turn: turnTo, openDoor, startAct, bangMesh, move, mouse, bone: bonePos });
  if (mission.field) { const S0 = S; S.fd = makeField({ S, G, scene, save, mission, label, makeRed, makeCiv, dropUnit, veilRoom, mendDoor, syncSquad, wear: wearNow, warmWorn: (n) => warmWorn(S0.player.mesh.userData.rig, n), reveal, opMesh: (i) => opMesh(save, i, null), look: (i) => snapQ(save, i), npc: (x, z, a, pal) => { const m = makeModel('civ', '', null, pal); const u = { team: 'npc', x, z, ang: a, alive: true, cuffed: true, state: 'npc', mesh: m, spot: 1e9, stun: 0, flinch: 0, r: 0.3, hp: 1, maxHp: 1, inv: 1e9, spreadMul: 1, wander: 1e9 }; m.position.set(x, 0, z); m.rotation.y = a; scene.add(m); S0.units.push(u); return u; },
    jump: (x, z) => { const c = freeCellsNear(x, z, S0.blues.length, false); S0.blues.forEach((b, i) => { const q = c[i] || c[0]; b.x = q.x + 0.5; b.z = q.z + 0.5; b.ang = b.faceAng = PI; b.path = b.goal = b.way = b.pod = b.job = null; b.target = null; if (b.act) endAct(b.act); }); S0.bleed = null; S0.squad = { mode: 'follow', lastRoom: G.roomAt(x + 0.5, z + 0.5) }; camT.set(S0.player.x, 0, S0.player.z); S0.fv = null; for (const k in keys) keys[k] = false; mouse.down = false; }, freeze: () => { for (const k in keys) keys[k] = false; mouse.down = mouse.look = false; },
    ring: lootRing, swap: swapGun, noise: alertNoise, mouse, trail: trailPoint, ties: (u) => wristTies(u, true), hear, radio, gest, end, useKit, usePill, live: () => S === S0, mesh: (e) => lootMesh(e, { sup: supMesh, gun: (g) => { const m = newGun(g.w); if (m && g.m) attachMods(m, g.w, { ...DEFM, ...g.m }); return m; } }), setGun: (p, g) => { setGun(p.mesh, g.w); attachMods(p.mesh.userData.gun, g.w, { ...DEFM, ...g.m }); p.mesh.userData.gun.traverse((q) => { if (q.isMesh) q.castShadow = true; }); } }); yield* S.fd.setup(); } yield 0.5;
  S.tech = makeTech({ S, G, scene, R: renderer, keys, mouse, camT, canvas: renderer.domElement, camera: () => camera, uiCam, walls: () => S.wl, radio, gest, hear, noise: alertNoise, damage, destroyDoor, blast, decal, throwAim, freeze: () => { for (const k in keys) keys[k] = false; mouse.down = mouse.look = mouse.orb = false; }, tac: () => TAC, enter: startEntry, bangMesh, shotFx, nav: navTo, turn: turnTo, cam: () => cam, live: () => liveMates(), callOf, sides: doorSides, openDoor, shootAt: (e, x, y, z) => { const a = Math.atan2(x - e.x, z - e.z); e.ang = turnAng(e.ang, a, 0.5); e.fireT = S.time; e.kick = 1; if (--e.ammo <= 0) { e.ammo = e.w.mag; e.reload = e.w.reload; } const m = muzzlePos(e, a), h = hear(e.x, e.z); S.FX.gun.tracer(m.x, m.y, m.z, x, y, z, true); muzzleFlash(e, a, e.w); muzzleLight(e, a, e.w); sfx.shot(e.w, Math.max(0.12, 1 - h.d / 28), { d: h.d, muffled: !h.los && h.d > 2, pan: h.pan }); music.heat(); } });
  S.qk = makeQuick({ S, keys, mouse, gest, kit: useKit, pill: usePill, throwKey, busy: () => wheel.on || !!S.cK, breach: () => { const d = cmdDoor(); if (!d) return refuse('가까운 문이 없음 — 문 앞에서 사용'); if (d.open) return refuse('이미 열린 문'); S.ctxDoor = d; doorCmd(4); } });
  if (sup.includes('kit')) { S.bangCount += 2; S.charges++; S.medkits++; } if (sup.includes('recon')) S.recon = S.reds.map((e) => ({ x: e.x, z: e.z, r: G.roomAt(e.x, e.z), h: e.heavy || e.hvt }));
  S.rec = mission.world ? { shot() {}, mark() {}, tick() {} } : recorder(S, G); if (!mission.zombie) { for (const e of S.reds) { e.gh = ghostMark(label); e.gh.visible = false; scene.add(e.gh); } S.cvArc = new THREE.Mesh(arcGeo, arcMat); S.cvArc.renderOrder = 6; S.cvArc.visible = false; scene.add(S.cvArc); } // 전투 중에 새로 만들지 않도록 미리 준비
  yield; const r0 = G.roomAt(p.x, p.z); r0.cleared = true; reveal(r0, true); S.squad.lastRoom = r0;
  camT.set(p.x, 0, p.z); cam.y = cam.yaw; cam.p = cam.pit; camDist = cam.d;
  music.set('tension'); music.ambience(true, mission.zombie || mission.world ? 'city-night' : 'room-tone');
  const intro = () => (S.yard && S.yard.E && !PX.on && (!window.__bot || window.__cine) ? cineOn(mission) : hud.banner(mission.name.split('—')[1] || mission.name, mission.world ? '문을 열고 나가면 도시다' : mission.zombie ? '연료통 · 발전기 · 무전기를 모아 장갑 밴으로' : '진입 대기 지점 · 교전 수칙: 무장 적대 세력만 사격')); hud.show(true);
  gunSrc({ w: p.w.id, m: p.w.mods }); S.go0 = []; if (mission.night) { S.nv = true; NV.want = false; S.go0.push(() => setTimeout(() => { if (S && S.mission === mission) { sfx.fx('blackout'); setTimeout(() => S && sfx.fx('nvon'), 900); radio('본부', '전력 차단 완료. 투시경 착용, IR 레이저 사용.'); } }, 1600)); }
  if (hudWarm) S.go0.push(intro); else { hudWarm = true; const s0 = S; s0.hold = true; const go = () => { s0.hold = false; if (S === s0) (S.go0 || (S.go0 = [])).push(intro); }; s0.ready = hud.warm(() => S === s0).then(go, go); } // 첫 작전만: HUD 예열이 끝날 때까지 시간을 멈춘다
  S.go0.push(() => { if (mission.world) S.fd.hello(); else if (mission.zombie) radio('본부', '알파, 구조 헬기는 못 뜬다. 밴을 살려서 직접 나와라.'); else radio('본부', '알파, 여기는 본부. 진입 승인. 인질 안전 최우선.'); });
  S.hints = (mission.world ? [...(rpg(save).tut ? [] : [[3, 'WASD 이동 · 게시판에 다가가 F로 의뢰를 받습니다', { w: () => S.fd.inBase && !S.fd.main(), k: 'KeyF' }], [20, 'M 지도 · G 섬광탄 · T 수류탄', { w: () => !S.fd.inBase }]]), ...((save.tips || {}).bag ? [] : [[5, 'Tab 가방 — 주운 물건을 보고 정리합니다', { w: () => !S.fd.inBase && S.fd.bag.some((e) => e.f), t: 'bag', k: 'Tab' }]])]
    : mission.zombie ? [[4, '가야 할 곳의 방향과 거리는 화면 가장자리 이름표로 보입니다'], [11, 'T 수류탄 · 빨간 드럼통은 쏘면 폭발'], [19, '제압할수록 강화 선택이 열립니다 (1~3)'], [27, 'V 소리쳐 유인 · 자동차를 쏘면 경보가 울려 무리가 몰립니다']]
    : save.tut ? [] : [[4, '닫힌 문 앞에 멈추면 대원들이 문 옆에 붙습니다(스택업)', { w: () => S.ctxDoor && !S.ctxDoor.open && doorFirst() }], [10, '문 앞에서 1~4 진입 방식 지시 · 5 문 밑 미러', { w: () => S.ctxDoor && doorFirst(), k: 'Digit5' }], [18, 'V 투항 권고 → 투항하면 F 로 체포 (제압보다 점수가 높습니다)', { k: 'KeyV' }], [22, 'Space 앉기, 길게 누르면 엎드리기 · 가구 뒤에 앉으면 엄폐, 쏠 때만 몸이 드러납니다', { k: 'Space' }], [30, 'X 대기/집결 · C 커서 위치로 팀 이동 · Esc 일시 정지', { k: 'KeyC' }], [38, 'C 를 누른 채 장비 · 드론과 로봇으로 방 안을 먼저 살핍니다']]).map((h) => [h[0], h[1], h[2] || {}]);
  if (st) { S.warm = true; warmTags(); yield* prewarm(true); while (S.gq.length) { yield; S.gq.shift()(); } S.bld = false; }
}
function beacons(mission) { // 비상 상황의 시설: 복도 벽에 붙은 회전 경고등
  S.beacons = []; if (!['bunker', 'device'].includes(mission.id.replace('_h', ''))) return;
  const wall = (x, z) => G.t[x + z * G.W] === 1, cs = G.rooms.filter((r) => r.corridor).flatMap((r) => r.cells).filter((c) => wall(c.x, c.z - 1) && wall(c.x - 1, c.z - 1) && wall(c.x + 1, c.z - 1)).sort(() => Math.random() - 0.5);
  const dome = new THREE.CapsuleGeometry(0.055, 0.05, 6, 14), dm = new THREE.MeshStandardMaterial({ color: 0x8c1a12, emissive: 0xc02414, emissiveIntensity: 0.9, roughness: 0.25 }), base = new THREE.BoxGeometry(0.17, 0.05, 0.13), bm = new THREE.MeshStandardMaterial({ color: 0x24272a, roughness: 0.6, metalness: 0.4 });
  for (const c of cs) { if (S.beacons.length >= 5) break; if (S.beacons.some((b) => Math.hypot(b.x - c.x, b.z - c.z) < 11)) continue; const x = c.x + 0.5, z = c.z + 0.09, g = new THREE.Group(); g.add(new THREE.Mesh(base, bm), new THREE.Mesh(dome, dm)); g.children[1].position.y = 0.07; g.position.set(x, 1.28, z); scene.add(g); S.beacons.push({ x, z: c.z + 0.3, ph: Math.random() * 6 }); }
}
// 부가 목표: 증거물 회수(intel) · 핵심 인물 생포(hvt) · 폭발물 해체(bomb) — 위치는 매 판 무작위
function setupObjectives(mission) {
  const O = S.obj = { intel: [], hvt: null, bombs: [], get bomb() { const p = S.player; let r = this.bombs[0] || null, d = 1e9; for (const b of this.bombs) { const q = b.done ? 1e8 : dist(b, p); if (q < d) { d = q; r = b; } } return r; } }, P = G.spawn.P, used = new Set(S.units.map((u) => Math.floor(u.x) + ',' + Math.floor(u.z)));
  const spot = (minD) => { const rs = G.rooms.filter((r) => !r.corridor); for (let k = 0; k < 80; k++) { const r = rs[(Math.random() * rs.length) | 0], c = r.cells[(Math.random() * r.cells.length) | 0]; if (G.t[c.x + c.z * G.W] !== 0 || k < 60 && G.t[c.x + (c.z + 1) * G.W] === 1 || used.has(c.x + ',' + c.z) || Math.hypot(c.x - P.x, c.z - P.z) < minD || G.doors.some((d) => Math.abs(d.x - c.x) <= 1 && Math.abs(d.z - c.z) <= 1)) continue; used.add(c.x + ',' + c.z); return { x: c.x + 0.5, z: c.z + 0.5, room: r }; } return null; };
  const ex = mission.extra || []; if (mission.field) S.sup = []; else supplies(mission, spot); for (const c of S.civs) wristTies(c, true);
  if (ex.includes('intel')) for (let i = 0; i < 2; i++) { const c = spot(8); if (!c) continue; const g = evCase(); g.position.set(c.x, 0, c.z); g.rotation.y = rnd(0, PI); g.visible = false; scene.add(g); (c.room.props = c.room.props || []).push(g); O.intel.push({ room: c.room, x: c.x, z: c.z, mesh: g, got: false }); }
  if (ex.includes('hvt')) { const cands = S.reds.filter((e) => !e.heavy && Math.hypot(e.x - P.x, e.z - P.z) > 10); const e = cands[(Math.random() * cands.length) | 0]; if (e) { e.hvt = true; if (e.mesh.userData.fit != null) attachGear(e.mesh, { variant: LEAD }); e.kind = 'guard'; e.resolve = Math.min(e.resolve, 0.42); e.hp = e.maxHp = 120; const tag = label('★', '#e0a53a'); tag.position.y = 2.25; tag.scale.set(0.42, 0.42, 1); e.mesh.add(tag); O.hvt = { unit: e, state: 'free' }; } }
  if (ex.includes('bomb')) { const n = mission.bombs || 1, C = O.clock = { t: mission.bombTime || 240, t0: mission.bombTime || 240, armed: false, beep: 0 }, rs = new Set(); // 여러 개여도 시계는 하나
    for (let i = 0; i < n; i++) { let c = null; for (let k = 0; k < 30; k++) { c = spot(n > 1 ? 9 : 14); if (!c || !rs.has(c.room)) break; } if (!c) continue; rs.add(c.room); const g = bombModel(); g.position.set(c.x, 0, c.z); g.rotation.y = rnd(-0.5, 0.5); g.visible = false; scene.add(g); (c.room.props = c.room.props || []).push(g);
      O.bombs.push({ x: c.x, z: c.z, mesh: g, led: g.userData.led, lv: n > 1 ? i > 0 ? 1 : 0 : 1, done: false, prog: 0, get t() { return C.t; }, get armed() { return C.armed; } }); } }
}
function hostageThreat(dt) { const lim = (S.mission.night || S.mission.bombs || S.mission.id === 'safehouse' ? 160 : 100) + (S.aid.includes('inside') ? 60 : 0); // 경보가 울린 방에 인질을 오래 방치하면 처형된다 — 시간 압박
  for (const c of S.civs) { if (!c.alive || c.cuffed) continue; const r = G.roomAt(c.x, c.z); if (!r) continue;
    const ex = S.reds.find((e) => e.alive && !e.zed && !e.hvt && e.state !== 'idle' && e.state !== 'surrender' && !(e.stun > 0) && G.roomAt(e.x, e.z) === r && dist(e, c) < 9);
    if (!ex || S.blues.some((b) => !b.down && G.roomAt(b.x, b.z) === r)) { c.threat = Math.max(0, (c.threat || 0) - dt); continue; }
    c.threat = (c.threat || 0) + dt;
    if (c.threat > lim * 0.5 && !c.warned) { c.warned = true; radio('본부', '인질 위협 징후. 진입을 서둘러라.'); hud.banner('인질 위협', '경보가 울린 방의 인질이 위험하다'); }
    if (c.threat > lim) { sfx.shot(ex.w, 0.3, { muffled: true }); kill(c, ex); } }
}
function updateObjectives(dt) {
  hostageThreat(dt);
  const O = S.obj, p = S.player, b = O.bomb, h = O.hvt;
  if (h && h.state === 'free' && h.unit.alive && h.unit.state !== 'surrender' && (h.t = (h.t || 0) - dt) <= 0) { h.t = 1.4; const e = h.unit;
    const near = S.blues.filter((m) => !m.down && dist(m, e) < 10 && G.los(m.x, m.z, e.x, e.z));
    if (near.length) { if (!h.seen) { h.seen = true; radio(near[0].call, '핵심 인물 식별! 사격 중지!'); } if (near.some((m) => !m.isPlayer)) { e.resolve0 ??= e.resolve; e.resolve -= 0.05; trySurrender(e, 0.16 + near.length * 0.05); } } }
  if (S.eod) { const q = S.eodB; p.fireCd = Math.max(p.fireCd, 0.2); if (p.down || !p.alive || dist(q, p) > 2.4) S.eod.close(q.done ? undefined : 'hit'); }
  const C = O.clock; if (!b || b.done) return; const many = O.bombs.length > 1;
  if (!C.armed && (many ? S.time > 3 : S.fired || S.reds.some((e) => e.alive && e.state === 'engage'))) { C.armed = true; C.t0 = C.t; radio('본부', '기폭 장치 작동 감지. 폭발물을 찾아 해체하라.'); hud.banner('폭발물 타이머 작동', many ? `폭발물 ${O.bombs.length}개를 모두 해체하라` : '폭발물을 찾아 F 로 해체'); }
  if (C.armed && !O.hinted && C.t < C.t0 - (many ? 12 : 50)) { O.hinted = true; for (const q of O.bombs) q.hint = { x: q.x + rnd(-2.5, 2.5), z: q.z + rnd(-2.5, 2.5) }; radio('본부', '신호 삼각측량 완료. 폭발물 추정 구역을 지도에 표시한다.'); hud.banner('', '미니맵에 폭발물 추정 구역 표시'); }
  if (C.armed) { C.t -= dt; C.beep -= dt; const on = (C.t * (C.t < 30 ? 6 : 2)) % 2 < 1; for (const q of O.bombs) q.led.visible = !q.done && on; if (C.beep <= 0) { C.beep = C.t < 30 ? 0.5 : C.t < 60 ? 1 : 2; if (dist(b, p) < 14 && !S.eod) sfx.beep(Math.max(0.05, 0.5 - dist(b, p) / 30)); } if (C.t <= 0) { bombBlow(b); return; } }
  if (b.defusing) { if (dist(b, p) > 1.7 || p.down) { b.defusing = false; b.prog = 0; hud.banner('', '해체 중단'); } else { b.prog += dt / (S.blues.some((o) => o.role === '브리처') ? 4 : 5.5); p.fireCd = Math.max(p.fireCd, 0.2); if (b.prog >= 1) { b.defusing = false; bombDone(b); } } } // 자동 시험용 간이 해체
}
function bombBlow(b) { if (S.state !== 'play') return; if (S.eod) S.eod.close(); blast(b.x, b.z, 0xffb060, 9); sfx.boom({ ...hear(b.x, b.z), kind: 'big' }); hud.flash(1); S.failWhy = '폭발물 기폭'; end(false); }
function bombDone(b) { const O = S.obj; b.done = true; b.led.visible = false; S.stats.defused = (S.stats.defused || 0) + 1; sfx.confirm(); radio(S.player.call, '해체 완료. 이상 무.'); const n = O.bombs.filter((q) => !q.done).length; if (O.bombs.length > 1) hud.banner(n ? `폭발물 ${O.bombs.length - n}/${O.bombs.length} 해체` : '폭발물 전부 해체', n ? '다음 폭발물로 이동' : '남은 위협을 정리하라'); }
function openBomb(b) { // 근접 해체 화면: 그동안에도 전투는 계속된다
  const p = S.player, s = S, C = S.obj.clock; for (const k in keys) keys[k] = false; mouse.down = mouse.look = false; if (!C.armed) { C.armed = true; C.t0 = C.t; } radio(p.call, '폭발물 발견. 해체 시작.'); sfx.kit('pouch', 0.4); alertNoise(b.x, b.z, 13, p); p.ang = Math.atan2(b.x - p.x, b.z - p.z); hud.eod(true);
  S.eodB = b; S.eod = openEod(renderer, b, { env: envTex, fast: p.role === '브리처' || S.mates.some((m) => !m.down && m.role === '브리처' && dist(m, b) < 6), time: () => C.t, penalty: (n) => { C.t = Math.max(0.5, C.t - n); S.shake = 0.1; }, explode: () => bombBlow(b), success: () => { if (S === s) bombDone(b); }, close: (why) => { s.eod = null; hud.eod(false); mouse.down = false; if (why === 'hit' && S === s) hud.banner('', '해체 중단'); } });
}
function warmEod() { // 첫 해체 화면에서 멈칫하지 않도록 한 번 열어 그려 둔다
  const n = () => {}, E = openEod(renderer, { lv: 1 }, { env: envTex, fast: false, time: () => 60, penalty: n, explode: n, success: n, close: n }), ts = renderer.toneMappingExposure, au = renderer.shadowMap.autoUpdate;
  try { E.step(1 / 60); E.warm(); renderer.shadowMap.autoUpdate = true; renderer.setRenderTarget(null); renderer.render(E.scene, E.cam); } catch (x) { console.warn('해체 화면 예열', x); }
  renderer.shadowMap.autoUpdate = au; renderer.toneMappingExposure = ts; E.close();
}
// 첫 사격·폭발·방 진입 때 셰이더 컴파일·텍스처 업로드로 멈추지 않도록 작전 시작 시 미리 처리
const warmTags = () => { for (const b of S.blues) b.mesh.traverse((o) => { if (o.isSprite) o.visible = false; }); };
function* prewarm(st) {
  if (st && S.tech && S.tech.pre) yield* S.tech.pre(); // 기체·로봇 셰이더는 그림을 올리는 동안 뒤에서 만들게 맨 먼저 맡긴다
  { let g9 = null; const E = ['ak', 'uzi', ...Object.keys(EGUN)], w = {}, gs = {}, Q = S.gq = [], G9 = () => g9 || (g9 = newGun('g19')); for (const u of S.units) { const ud = u.mesh.userData, b = u.team === 'blue'; if (!ud.rig || !ud.gun) continue; yield; warmGrip(ud, ud.gun, b || u.vet); if (b) warmGrip(ud, G9(), true); if (w[ud.ch.name]) continue; w[ud.ch.name] = 1; for (const k of E) for (const p of b ? [true] : [true, false]) Q.push(() => { const g = gs[k] || (gs[k] = newGun(k)); if (g) warmGrip(ud, g, p); }); } } // 지금 든 총은 바로, 나중에 나올 총을 쥐는 자세는 들어간 뒤 한 화면에 하나씩 푼다
  if (st) { const L = []; scene.traverse((o) => { if (o.isMesh) L.push(o); }); for (const o of L) { yield* lodPre(o); yield; } } lodify(scene); yield 0.62; if (S.obj.bombs && S.obj.bombs.length) warmEod(); yield;
  const hid = [], tmp = []; scene.traverse((o) => { if (!o.visible && !o.isLight) { hid.push(o); o.visible = true; } });
  const add = (g, m) => { const x = new THREE.Mesh(g, m); scene.add(x); tmp.push(x); };
  hole(-50, 0.5, -50); decal(-50, -50, 0x240404, 0.1); S.FX.warm(); S.FX.update(1e-4, camera, renderer.domElement.height, null); S.FX.gun.warm(); S.blood.warm(); tmp.push(...S.pr.warm()); for (const b of [...eyeWarm(), plateWarm(), bangModel(), shellModel(), new THREE.Mesh(chemGeo, chemMat)]) { b.position.set(0, -50, 0); scene.add(b); tmp.push(b); } // 연기·불꽃은 갱신을 한 번 돌려야 그리기 개수가 생겨 실제로 예열된다
 
  if (st) yield* programsReady(S.giW); giUpdate(renderer, giDyn()); if (st) { yield* gpuDone(renderer); yield* textureSteps(renderer, scene, 0.62, 0.75); yield 0.75; yield* compileSteps(renderer, scene, camera, () => !PX.on && GFX.q ? postTarget(renderer) : null, 0.75, 0.92); yield* textureSteps(renderer, scene, 0.92, 0.94); if (S.tech && S.tech.preW && S.tech.preT > 0) yield Promise.race([S.tech.preW, new Promise((r) => setTimeout(r, S.tech.preT))]); yield 0.94; } else try { if (!PX.on && GFX.q) renderer.setRenderTarget(postTarget(renderer)); renderer.compile(scene, camera); renderer.setRenderTarget(null); scene.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) for (const k in m) { const t = m[k]; if (t && t.isTexture && t.image) renderer.initTexture(t); } }); } catch (e) { console.warn('prewarm', e); }
  if (!PX.on) { // 숨은 적·장비까지 한 번 실제로 그려 정점·뼈·그림자 셰이더를 미리 올린다 (교전 중 첫 등장 멈춤 방지)
    const rs = []; for (const u of S.units) { rs.push([u.mesh, u.mesh.visible]); u.mesh.visible = true; } if (st) { const D = () => postRender(renderer, scene, camera); yield* boundSteps(scene); yield* shadowSteps(renderer, scene, D); yield* drawSteps(renderer, scene, D); } const fc = []; scene.traverse((o) => { if (o.isMesh && o.frustumCulled) { fc.push(o); o.frustumCulled = false; } });
    try { postRender(renderer, scene, camera); } catch (e) { console.warn('prewarm2', e); } for (const o of fc) o.frustumCulled = true; for (const [m, v] of rs) m.visible = v; }
  if (S.gs) yield* S.gs.bake(renderer);
  for (const x of tmp) scene.remove(x); for (const o of hid) o.visible = false;
}
function setPause(v) { if (v && S.tech) S.tech.stop('win'); S.paused = v; if (v) { sfx.click(); setTimeout(() => S && S.paused && sfx.suspend(true), 160); } else { sfx.suspend(false); sfx.click(); } hud.pause(v, S.mission.world); mouse.down = false; }
export function lobbyRest() { if (L) L.rest = true; } // 불러오기 화면이 다 덮은 뒤에는 준비실을 그리지 않는다
export function stopMission() { sfx.suspend(false); sfx.loop(null); if (S && S.tech) S.tech.dispose(); if (S && S.z) S.z.stop(); if (S && S.fo) S.fo.end(); S = null; giStop(); hud.show(false); music.ambience(false); sfx.heart(false); }

const shotIn = (s, r = 1e9) => S.blues.some((b) => S.time - (b.fireT ?? -99) < s) || S.reds.some((e) => e.alive && S.time - (e.fireT ?? -99) < s && (r > 1e8 || dist(e, S.player) < r));
// 교전: 우리 편이 쏘았거나 적이 덤비는 중. 끝나고 2초 뒤에 평온으로 본다 (화면에 무엇을 보일지 가른다)
function fighting() { const p = S.player; if (shotIn(0.3, 45) || S.reds.some((e) => e.alive && !e.cuffed && e.state === 'engage' && dist(e, p) < (e.zed ? 8 : 26))) S.fgT = S.time; return S.time - (S.fgT ?? -99) < 2; }
const nameOf = (u) => (u.op && u.op.name) || u.call;
const radio = (who, msg, key) => { { const i = S && S.blues ? S.blues.findIndex((b) => b.call === who) : -1; hud.radio(i < 0 ? who : { n: i + 1, name: nameOf(S.blues[i]) }, msg); } if (S && S.blues) { const hot = S.ct && S.time - S.ct.t < 6 || shotIn(6); voTone(who === '본부' ? 0 : hot ? -1 : S.reds.some((e) => e.alive && (e.state === 'engage' || e.state === 'alert')) ? 0 : 1); } voice(key || VO[msg], who, who === '본부'); };
const onRug = (x, z) => { for (const g of G.rugs || []) { const dx = x - g.x, dz = z - g.z, c = Math.cos(g.a), s = Math.sin(g.a); if (Math.abs(dx * c - dz * s) < g.w && Math.abs(dx * s + dz * c) < g.h) return true; } return false; };
const surfAt = (x, z) => { if (onRug(x, z)) return 'carpet'; const r = G.roomAt(x, z); if (r && r.outdoor) return G.town ? streetSurf(x, z) : S.mission.id === 'terminal' ? 'wet' : 'concrete'; if (r && r.floor) return { 'wood-floor': 'wood', parquet: 'wood', 'tile-floor': 'tile', vinyl: 'tile', vinyl2: 'tile', epoxy: 'tile', raised: 'tile', granite: 'tile', slab: 'tile', carpet: 'carpet' }[r.floor] || 'concrete'; return !r || r.corridor ? 'concrete' : ['wood', 'carpet', 'tile'][G.rooms.indexOf(r) % 3]; }; // 바닥 재질(발소리·탄피 소리용)

// ───────────────────────── 이동 ─────────────────────────
function move(u, dx, dz) {
  if (u.vl || u.vlx) return;
  if (!G.circleBlocked(u.x + dx, u.z, u.r)) u.x += dx;
  if (!G.circleBlocked(u.x, u.z + dz, u.r)) u.z += dz;
}
// 발소리: 리그가 발이 닿은 순간을 알려 준다. sp < 0 이면 제자리에서 발을 고쳐 디딘 것
function footfall(u, sp) {
  const p = S.player; if (!p) return; const own = u.isPlayer, d = own ? 0 : dist(u, p); if (d > 12) return; u.rsT = S.time;
  const los = own || G.los(u.x, u.z, p.x, p.z), run = Math.min(1, Math.max(0, (sp - 2.2) / 1.6)), fall = own ? 1 : (u.team === 'blue' ? 0.62 : 0.95) * Math.pow(1 - d / 13, 1.6) * (los ? 1 : 0.55);
  let grit = !G.roomAt(u.x, u.z) || G.roomAt(u.x, u.z).corridor ? 0.3 : 0.1; for (const o of G.doors) if (o.gone && !o.free && Math.hypot(o.x + 0.5 - u.x, o.z + 0.5 - u.z) < 1.9) grit = 1; // 부서진 문 주변은 파편을 밟는다
  const rg = u.mesh.userData.rig, sf = rg && rg.sf || 'L', fp = rg && rg.feet && rg.feet[sf], fx = fp ? fp.p.x : u.x, fz = fp ? fp.p.z : u.z; S.pr.tread(fx, fz, Math.abs(sp), fall, hear(fx, fz)); sfx.step((sp < 0 ? 0.13 : 0.15 + 0.15 * run) * fall, surfAt(fx, fz), { own, foot: sf, run, scuff: sp < 0, shoe: u.team !== 'blue', grit, kit: u.team === 'blue' ? 1 : u.team === 'red' ? 0.5 : 0, lp: los ? 0 : 750, pan: own ? 0 : Math.max(-0.8, Math.min(0.8, (u.x - p.x) / 7)) });
  const rig = u.mesh.userData.rig, f = rig && rig.feet && rig.feet[rig.sf || 'L'], n = f ? S.FX.gun.tread(f.p.x, f.p.z, f.y) : 0; if (n) sfx.brass(n, (0.13 + 0.1 * run) * fall, surfAt(u.x, u.z), { lp: los ? 0 : 750, pan: own ? 0 : Math.max(-0.8, Math.min(0.8, (u.x - p.x) / 7)) }); // 바닥의 탄피를 밟는다
}
function brassFeet(rig, dt) { // 낮게 지나가는 발이 바닥의 탄피·탄창을 찬다: 발 위치의 실제 이동 속도를 쓴다
  const F = rig.feet; if (!F || dt < 1e-4) return; for (const k in F) { const f = F[k], p = f.p; if (f.bx != null && f.h < 0.075) S.FX.gun.foot(p.x, p.z, f.y, (p.x - f.bx) / dt, (p.z - f.bz) / dt); f.bx = p.x; f.bz = p.z; }
}
function kitSound(u, dt) { // 몸을 돌리거나 멈추거나 무릎을 꿇을 때 장구류가 흔들리는 소리
  const p = S.player, own = u.isPlayer, d = own ? 0 : dist(u, p), a = u.va ?? u.ang, sp = Math.hypot(u.svx || 0, u.svz || 0), v = own ? 0.2 : d < 7 && G.los(u.x, u.z, p.x, p.z) ? 0.13 * (1 - d / 8) : 0, o = { pan: own ? 0 : Math.max(-0.8, Math.min(0.8, (u.x - p.x) / 7)) };
  if (own) { const r = G.roomAt(u.x, u.z); sfx.place(r && r.outdoor ? (G.town && u.x > 88 ? 'hb' : G.town && u.z < 23 && Math.abs(u.x - 44.5) > 6 ? 'al' : 'out') : 'in', r && r.cells.length > 90 ? 1 : 0); }
  u.kTurn = Math.max(0, (u.kTurn || 0) - 1.1 * dt) + Math.abs(angDiff(a, u.kA ?? a)); u.kA = a; const t = u.kT || 0;
  if (v && S.time > t) { let n = null; if (!!u.kn !== !!u.kKn) n = 'kneel'; else if ((u.kSp || 0) > 3 && sp < 2) n = 'stop'; else if (u.kTurn > 1.1) n = 'turn'; if (n) { sfx.kit(n, v, o); u.kT = S.time + (n === 'turn' ? 0.45 : 0.8); u.kTurn = 0; } }
  u.kKn = u.kn; u.kSp = Math.max(sp, (u.kSp || 0) - 9 * dt);
}
// 앞사람과 거리 두기: 같은 쪽으로 가는 앞사람에게 다가가면 늦추고, 문 앞에서는 문에 가까운 사람이 먼저 지나간다
function yieldK(u, dx, dz, gx, gz) {
  let k = 1, D = null; for (const d of G.doors) if (Math.abs(d.x + 0.5 - u.x) < 1.6 && Math.abs(d.z + 0.5 - u.z) < 1.6) { const a = d.ns ? u.z - d.z - 0.5 : u.x - d.x - 0.5, b = d.ns ? gz - d.z - 0.5 : gx - d.x - 0.5; if (a * b < 0 || Math.abs(b) < 0.3) { D = d; break; } }
  const du = D ? Math.hypot(D.x + 0.5 - u.x, D.z + 0.5 - u.z) : 0;
  for (const q of S.blues) { if (q === u || q.down) continue; const px = q.x - u.x, pz = q.z - u.z, d = Math.hypot(px, pz); if (d > 1 || d < 0.01) continue; const sp = Math.hypot(q.svx || 0, q.svz || 0); if (sp < 0.25) continue;
    if ((px * dx + pz * dz) / d > 0.3 && (q.svx * dx + q.svz * dz) / sp > 0.1 || D && !q.isPlayer && Math.hypot(D.x + 0.5 - q.x, D.z + 0.5 - q.z) < du + (u.way && u.way.length && q.way && q.way.length ? (q.delay < u.delay ? 0.15 : -0.15) : -0.02)) k = Math.min(k, Math.max(0.08, (d - 0.5) / 0.4)); }
  return k;
}
// 가만히 선 사람이 길을 막으면 옆으로 돌아간다. 돌아갈 쪽(+1, -1)을 잠깐 기억한다
function sidestep(u, dx, dz, l) {
  if (u.cgp > S.time) return 0; // 상자를 나르다 동료에게 막히면 비집고 지나간다
  let b = null, bd = 1.05; for (const q of S.blues) { if (q === u || q.down || Math.hypot(q.svx || 0, q.svz || 0) > 0.25) continue; const px = q.x - u.x, pz = q.z - u.z, al = px * dx + pz * dz, la = px * dz - pz * dx; if (al < 0.05 || al > l - 0.1 || Math.abs(la) > 0.6) continue; const d = Math.hypot(px, pz); if (d < bd) { bd = d; b = q; b_la = la; } }
  if (!b) return 0; if (u.ssT > S.time) { u.ssT = Math.max(u.ssT, S.time + 0.15); return u.ssK; }
  const ok = (s) => !G.circleBlocked(b.x - dz * s * 0.68, b.z + dx * s * 0.68, 0.29) && !G.circleBlocked(u.x - dz * s * 0.2, u.z + dx * s * 0.2, 0.29), s0 = b_la > 0 ? 1 : -1, s = ok(s0) ? s0 : ok(-s0) ? -s0 : 0; if (s) { u.ssK = s; u.ssT = S.time + 0.4; } return s;
}
let b_la = 0;
const vaultK = (u) => (!G.vl || u.isPlayer || u.cg || u.shd || u.esc || u.nvT > S.time || (u.team !== 'blue' && (u.team !== 'red' || u.state === 'idle')) ? 0 : u.team === 'blue' && S.player.vlT > S.time - 9 ? 3 : u.team === 'red' && (u.kind === 'rusher') ? COST.rush : COST[u.team]); // 대원은 멀리 돌아가야 할 때만, 적은 싸움 중에만 담을 넘는다
function navTo(u, gx, gz, dt, sp) {
  if (u.vl || u.vlx) { u.moving = false; return false; }
  const d = Math.hypot(gx - u.x, gz - u.z);
  if (d < 0.12) { u.moving = false; return true; }
  let tx = gx, tz = gz;
  if (!G.walkLine(u.x, u.z, gx, gz)) {
    u.pathT -= dt; const gk = Math.floor(gx) + Math.floor(gz) * 1000;
    if (!u.path || u.pathT <= 0 || u.pathK !== gk) { u.path = G.path(u.x, u.z, gx, gz, u.team !== 'civ', vaultK(u)); u.pathT = 0.5; u.pathK = gk; }
    if (!u.path || !u.path.length) { u.moving = false; return false; }
    if (Math.hypot(u.path[0].x - u.x, u.path[0].z - u.z) < 0.25 && u.path.length > 1) u.path.shift();
    let wp = u.path[0];
    for (let i = Math.min(2, u.path.length - 1); i > 0; i--) if (G.walkLine(u.x, u.z, u.path[i].x, u.path[i].z)) { wp = u.path[i]; break; }
    tx = wp.x; tz = wp.z;
    if (u.path[0].v) { const L = u.path[0].v; tx = L.x - L.fx * 0.36; tz = L.z - L.fz * 0.36; if (Math.hypot(tx - u.x, tz - u.z) < 0.24) { if (!S.vt.start(u, L)) { if ((u.vwT = (u.vwT || 0) + dt) > 1.6) { u.vwT = 0; u.nvT = S.time + 4; u.path = null; } } else u.vwT = 0; u.moving = false; return false; } }
    const dr = G.doorAt(tx, tz);
    if (dr && !dr.open && !dr.gone && Math.hypot(tx - u.x, tz - u.z) < 1.4) {
      if (dr.locked) { u.moving = false; return false; }
      if (u.team === 'blue') openDoor(dr); else { u.doorT = (u.doorT || 0) + dt; u.moving = false; if (u.doorT < 0.7) return false; u.doorT = 0; openDoor(dr); } // 적은 잠깐 멈췄다가 문을 연다
    }
  }
  if (u.team === 'blue' && !u.isPlayer) { const l0 = Math.hypot(tx - u.x, tz - u.z) || 1, dx = (tx - u.x) / l0, dz = (tz - u.z) / l0, s = l0 > 0.5 ? sidestep(u, dx, dz, l0) : 0; if (s) { const x = u.x + dx * 0.45 - dz * s * 0.65, z = u.z + dz * 0.45 + dx * s * 0.65; tx = x; tz = z; } }
  const l = Math.hypot(tx - u.x, tz - u.z) || 1, na = Math.atan2(tx - u.x, tz - u.z);
  // 자연스러운 이동: 가속해서 출발, 목표 앞에서 감속, 급하게 꺾을 때 속도를 줄인다
  const yk = u.team === 'blue' && !u.isPlayer ? yieldK(u, (tx - u.x) / l, (tz - u.z) / l, gx, gz) : 1, want = yk * sp * u.speedMul * Math.max(0.35, Math.min(1, d / 1.1)) * Math.max(0.45, Math.cos(Math.min(1.5, Math.abs(angDiff(na, u.mvA || na))) * 0.7));
  if (!(S.time - (u.navT || -9) < 0.25)) u.cs = 0; u.navT = S.time;
  u.cs = (u.cs || 0) + Math.max(-12 * dt, Math.min(7 * dt, want - (u.cs || 0)));
  const st = Math.min(Math.max(u.cs, 0.5 * yk) * dt, l);
  move(u, ((tx - u.x) / l) * st, ((tz - u.z) / l) * st);
  u.mvA = turnAng(u.mvA == null ? na : u.mvA, na, 9 * dt); u.moving = true; u.walk += st * 2.4;
  if (!u.isPlayer && S.player && (u.stepT = (u.stepT || 0) - st) <= 0) { u.stepT = u.cs > 3 ? 1.2 : 0.8; if (S.time - (u.rsT || -9) > 0.9 || u.fsT) { u.fsT = !u.mesh.visible || !u.mesh.userData.rig; if (u.fsT) footfall(u, u.cs); } } // 화면에 안 보이는 인원(벽 너머)은 이동 거리로
  return false;
}
function atDoor(u) { for (const d of G.doors) if (Math.hypot(d.x + 0.5 - u.x, d.z + 0.5 - u.z) < 0.95) return true; return false; } // 문턱 위에서만 겹침 허용
function nearDoor(u) { for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if (G.doorAt(u.x + dx, u.z + dz)) return true; return false; }
// 들어가는 중인 대원은 문 앞에 선 나를 비집고 지나간다. 벽 속으로 들어간 문에서는 비켜 설 자리가 없다
const entering = (m) => { const d = S.squad.mode === 'entry' && S.squad.t > m.delay && m.way && m.way.length && S.squad.door; return !!d && Math.hypot(d.x + 0.5 - m.x, d.z + 0.5 - m.z) < 2.6; };
function giveWay(m, sg, nx, nz, push) { // 뒤로 밀리지 않으면 옆으로 비키고, 그것도 막히면 겹친 채 스쳐 지나가게 둔다
  const x0 = m.x, z0 = m.z, k = Math.min(push, 0.05); move(m, nx * sg * k, nz * sg * k); if (Math.hypot(m.x - x0, m.z - z0) > k * 0.5) return;
  const s = m.gwS || (m.gwS = (m.idx || 0) % 2 ? 1 : -1); move(m, nz * s * k, -nx * s * k); if (Math.hypot(m.x - x0, m.z - z0) < k * 0.5) m.gwS = -s;
}
function pullOut(u) { // 가구나 벽에 몸이 끼면 가장 가까운 빈자리로 꺼낸다
  if (!G.circleBlocked(u.x, u.z, u.r)) return; for (let r = 0.05; r <= 0.85; r += 0.1) for (let i = 0; i < 16; i++) { const a = i * PI / 8, x = u.x + Math.sin(a) * r, z = u.z + Math.cos(a) * r; if (!G.circleBlocked(x, z, u.r)) { u.x = x; u.z = z; return; } }
}
function separate() {
  for (const u of S.blues) if (u.alive && !u.down && !u.act && !u.vl && !u.vlx) pullOut(u);
  const us = S.units;
  for (let i = 0; i < us.length; i++) { const a = us[i]; if (!a.alive || a.down || a.vl) continue;
    for (let j = i + 1; j < us.length; j++) { const b = us[j]; if (!b.alive || b.down || b.vl) continue;
      const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz), min = 0.62; if (d >= min || d < 0.001) continue;
      if (a.team === b.team && (atDoor(a) || atDoor(b) || a.slT > S.time || b.slT > S.time)) continue; // 문턱에서는 같은 팀끼리 끼지 않게 통과 허용
      const fixA = a.team === 'civ' || a.team === 'npc' || a.state === 'surrender', fixB = b.team === 'civ' || b.team === 'npc' || b.state === 'surrender';
      if (fixA || fixB) continue; // 결박·투항자·인질은 길을 막지 않는다
      if (a.esc || b.esc) continue; // 달아나는 류건은 사람 사이를 비집고 지나간다
      if ((a.isPlayer || b.isPlayer) && a.team === b.team) { if (entering(a.isPlayer ? b : a)) continue; giveWay(a.isPlayer ? b : a, a.isPlayer ? 1 : -1, dx / d, dz / d, min - d); continue; } // 대원은 나에게 길을 비킨다. 나는 밀리지 않는다
      let wa = a.isPlayer ? 0.15 : 0.5, wb = b.isPlayer ? 0.15 : 0.5; if (fixA) { wa = 0; wb = 1; } if (fixB) { wb = 0; wa = fixA ? 0 : 1; }
      const push = (min - d), nx = dx / d, nz = dz / d, s = wa + wb || 1;
      move(a, -nx * push * wa / s, -nz * push * wa / s); move(b, nx * push * wb / s, nz * push * wb / s);
    } }
}

// ───────────────────────── 전투 ─────────────────────────
const hostileTo = (s, e) => (s.team === 'red' ? e.team === 'blue' && !e.down : e.team !== 'blue');
function startReload(u) {
  if (u.reload > 0 || u.swT > 0 || u.th != null || u.vl || u.ammo >= u.w.mag) return;
  if (u.isPlayer) { const sl = u.slots[u.slot]; if (sl.mags <= 0) { const giver = nearest(liveMates(), u, 3.5); if (giver && (giver.mags == null ? 5 : giver.mags) > 1 && !u.w.pistol && u.slot === 0) { giver.mags = (giver.mags == null ? 5 : giver.mags) - 1; sl.mags++; radio(giver.call, '탄창 전달.'); } else { hud.banner('', giver ? '예비 탄창 없음 — Q로 무기 교체' : '예비 탄창 없음 — 대원 곁에서 R: 탄창 보급'); return; } } sl.mags--; }
  if (u.team === 'blue' && !u.isPlayer) { if (u.mags == null) u.mags = 5; if (S.z) u.mags = 5; if (u.mags <= 0) { if (!u.w.pistol && u.w !== WEAPONS.g19) { u.w = WEAPONS.g19; u.ammo = WEAPONS.g19.mag; u.mags = 6; swapGun(u, 'g19'); radio(u.call, '주무기 탄약 소진. 권총 전환.'); } return; } u.mags--; }
  u.reload = u.w.reload * u.reloadMul; u.rlE = u.ammo <= 0; u.rlN = Math.max(2, Math.min(5, u.w.mag - u.ammo)); if (u.team === 'blue') { if (!u.isPlayer && Math.random() < 0.3) voice('reloading', u.call); }
}
// 지금 쏘면 탄이 퍼지는 폭(라디안). 조준점도 같은 값을 쓴다
const spreadOf = (u, w = u.w) => w.spread * 0.9 * u.spreadMul * (u.engT && S.time - u.engT < 1 ? 1.5 : 1) * (u.moving ? (w.moveSp || 1.5) / (w.lzF && !u.lzOn ? w.lzF : 1) : 1) * (dazzled(u) ? 1.4 : 1) * (u.team === 'red' && u.off ? 1.8 : 1) * (u.stun > 0 ? 3 : 1) * (u.isPlayer && u.cr ? (u.pr ? 0.55 : 0.78) : 1);
const kickOf = (RR) => (RR ? Math.min(0.055, 0.35 * Math.abs(RR.p) + 0.5 * Math.abs(RR.y)) : 0);
function shoot(u, ang) {
  const w = u.w; if (u.vl || u.fireCd > 0 || u.reload > 0 || u.swT > 0 || (u.th != null && u.th < 1.7)) return false;
  if (u.ammo <= 0) { if (u.isPlayer && (u.dryT || 0) < S.time) { u.dryT = S.time + 0.22; sfx.fx('dry'); retDry(); u.fireCd = 0.12; } startReload(u); return false; }
  if (u.pr && coverTo(u, u.x + Math.sin(ang) * 3, u.z + Math.cos(ang) * 3)) u.pr = false; // 엎드린 채로는 앞 가구 너머를 쏠 수 없어 상체를 든다
  u.ammo--; u.fireCd = 60 / w.rpm; u.fireT = S.time; S.fired = true; if (u.mesh.visible && (!w.pellets || w.semi)) ejectBrass(u, ang);
  const RR = u.mesh.userData.rig && u.mesh.userData.rig.rcl, rk = kickOf(RR); if (RR) ang += Math.max(-0.05, Math.min(0.05, RR.y * 0.6)); // 앞 발의 반동이 다 가라앉지 않았으면 그만큼 빗나간다
  const pd0 = dist(u, S.player), n = w.pellets || 1, sp0 = spreadOf(u, w), sp = Math.hypot(sp0, rk);
  for (let k = 0; k < n; k++) {
    const a = ang + (Math.random() + Math.random() - 1) * sp * 1.4, dx = Math.sin(a), dz = Math.cos(a);
    let dW = G.ray(u.x, u.z, dx, dz, w.range), best = null, bt, cW = G.cut ? G.cut(u.x, u.z, dx, dz, dW, u) : 1e9; if (G.win && cW > dW && dW < w.range - 0.01 && S.vt.pierce(u.x + dx * (dW + 0.05), u.z + dz * (dW + 0.05), dx, dz, u)) { dW = G.ray(u.x, u.z, dx, dz, w.range); if (G.cut) cW = G.cut(u.x, u.z, dx, dz, dW, u); } bt = dW = Math.min(dW, cW); // 유리는 첫 발에 깨지고 탄은 지나간다. 앞에 트럭이 있으면 거기서 멎는다
    for (const e of S.units) {
      if (e === u || !e.alive || e.down || !hostileTo(u, e)) continue;
      const px = e.x - u.x, pz = e.z - u.z, t = px * dx + pz * dz; if (t < 0 || t > bt) continue;
      if (Math.abs(px * dz - pz * dx) < e.r + 0.05) { bt = t; best = e; }
    }
    if (u.team === 'blue' && S.tech && S.tech.ed.n && S.tech.ed.hit(u, dx, dz, best ? bt : dW, w, k)) continue;
    if (u.team === 'red' && S.tech && S.tech.list.length && S.tech.block(u, dx, dz, bt, w, k, n, best)) continue;
    if (S.z && (!best || S.z.hits(u, dx, dz, bt))) { S.z.shoot(u, dx, dz, bt, w, k, n); if (w.breach && dW < 2.6) { const dr = G.doorAt(u.x + dx * (dW + 0.05), u.z + dz * (dW + 0.05)); if (dr && !dr.gone && !dr.open) destroyDoor(dr, false); } continue; }
    if (best && best.pr && bt > 5 && Math.random() < 0.45) { best = null; bt = dW; } // 엎드린 사람 위로 탄이 지나간다
    if (best) for (const back of [0.55, 1.0]) { // 표적 바로 앞의 엄폐물은 탄을 막는다 (사수 쪽 엄폐물은 제외)
      const cd = bt - back; if (cd < 1.5) break; const ci = Math.floor(u.x + dx * cd) + Math.floor(u.z + dz * cd) * G.W;
      if (G.t[ci] === 2) { if (Math.random() < (low(best) ? (best.pr ? 0.97 : 0.92) : best.cr ? 0.65 : 0.42)) { bt = cd; best = null; { const h = hear(u.x + dx * cd, u.z + dz * cd); sfx.impact(Math.max(0.05, 0.42 - h.d / 40), themeMat(u.x + dx * cd, u.z + dz * cd), h); }; } break; }
    }
    if (best && best.shd && S.fo.block(u, best, dx, dz, bt, w, k, n)) continue; // 방패에 막힘
    const hm = shotFx(u, dx, dz, bt, best, k, n);
    if (best) { // 타격감: 피격 경직·밀림·혈흔 분사
      const hx = dx, hz = dz; if (best.team !== 'blue' || !best.isPlayer) { best.flinch = S.time + 0.22; best.hitA = Math.atan2(hx, hz); best.hitK = 1; move(best, hx * 0.07, hz * 0.07); } else { best.rhT = S.time; best.rhA = Math.atan2(hx, hz); best.rhK = w.pellets ? 0.7 : w.pistol ? 0.35 : 0.5; }
      const crit = Math.random() < 0.12; if (best.team === 'red' && u.team === 'blue') { const hk = crit ? 1.7 : w.pellets ? 1.5 : 1.15; best.hitK = (best.heavy ? hk * 0.6 : hk) * (u.isPlayer ? 1.25 : 1); move(best, hx * 0.05 * best.hitK, hz * 0.05 * best.hitK); if (crit) best.react = Math.max(best.react, 0.3); } if (k < 4) S.blood.hit(best.x - hx * 0.06, (crit ? rnd(1.45, 1.6) : rnd(0.95, 1.4)) * (best.pr ? 0.25 : best.cr ? 0.72 : 1), best.z - hz * 0.06, hx, hz, best.armor > 0 && !crit ? 0.35 : (crit ? 1.8 : w.pellets ? 1.35 : 1) * (best.isPlayer ? 0.7 : 1));
      best.imp = (w.pellets ? 5.4 : w.pistol ? 1.9 : 3) * (crit ? 1.35 : 1); damage(best, w.dmg * (crit ? (best.team === 'blue' ? 1.5 : 2.2) : 1), u); if (!best.alive) move(best, hx * 0.2, hz * 0.2); if (u.isPlayer) feel(!best.alive, crit || !!w.pellets); } else if (!hm && Math.random() < (u.isPlayer ? 0.7 : w.pellets ? 0.25 : 0.45)) { const h = hear(u.x + dx * (bt - 0.1), u.z + dz * (bt - 0.1)); sfx.impact(Math.max(0.05, 0.34 - h.d / 45), 'wall', h); }
    else if (w.breach && dW < 2.6) { const dr = G.doorAt(u.x + dx * (dW + 0.05), u.z + dz * (dW + 0.05)); if (dr && !dr.gone && !dr.open) destroyDoor(dr, false); }
  }
  const pd = dist(u, S.player);
  sfx.shot(w, Math.max(0.12, 1 - pd / 28), { d: u.isPlayer ? 0 : pd, own: u.isPlayer, muffled: !u.isPlayer && pd > 2 && !G.los(u.x, u.z, S.player.x, S.player.z), pan: u.isPlayer ? 0 : Math.max(-0.8, Math.min(0.8, (u.x - S.player.x) / 10)) }); music.heat();
  if (u.team === 'red' && u.target === S.player && Math.random() < 0.5) setTimeout(() => sfx.whiz(0.35), 40);
  alertNoise(u.x, u.z, w.noise, u);
  u.kick = 1; u.heat = Math.min(14, (u.heat || 0) + (w.pellets ? 4 : 1)); muzzleFlash(u, ang, w);
  muzzleLight(u, ang, w);
  if (u.isPlayer) { const J = recoilOf(w).J; rumbleShot(J, w.pellets); S.shake = Math.min(0.16, S.shake + Math.min(0.12, 0.009 * J)); S.kickX = Math.sin(ang); S.kickZ = Math.cos(ang); S.kickW = w.pellets ? 17 : J > 6.5 ? 22 : J < 3.6 ? 32 : 27; S.kickV = (S.kickV || 0) + Math.min(0.55, 0.03 * J) * S.kickW * 1.85; S.kickR = J > 6.5 ? (Math.random() < 0.5 ? -1 : 1) * (w.pellets ? 0.022 : 0.009) : 0; S.punch = Math.min(2.2, (S.punch || 0) + Math.min(2, 0.13 * J)); if (w.pellets) S.hs = Math.max(S.hs || 0, 0.022); retShot(J, w.pellets); }
  return true;
}
// 내가 맞힌 순간: 울림·흔들림, 급소와 마무리는 시간이 아주 짧게 눌린다
function feel(kill, hard) { const T = performance.now(); if (T - (S.pnT || 0) > 45) { S.pnT = T; sfx.punch(kill ? 1.25 : hard ? 1 : 0.6); } S.shake = Math.min(0.22, S.shake + (kill ? 0.09 : hard ? 0.05 : 0.018)); if ((kill || hard) && T - (S.hsT || 0) > 220) { S.hsT = T; S.hs = Math.max(S.hs || 0, kill ? 0.07 : 0.035); } }
const _mv = new THREE.Vector3(), _md = new THREE.Vector3(), _me = new THREE.Vector3();
function muzzlePos(u, ang) { const gn = u.mesh.userData.gun, sup = u.w.sup; if (gn && gn.userData.mz && u.mesh.visible) { gn.updateWorldMatrix(true, false); gn.localToWorld(_mv.set(0, u.w.id === 'g19' ? 0.069 : gn.userData.boreY || 0.108, gn.userData.mz)); } else _mv.set(u.x + Math.sin(ang) * 0.8, 1.3, u.z + Math.cos(ang) * 0.8); return _mv; }
const isSup = (w) => !!w.sup || w.id === 'mp7';
function muzzleFlash(u, ang, w) { // 총구 실제 위치·방향에서 불규칙한 화염 1~2프레임 + 화약 알갱이 + 가스 연기
  const sup = isSup(w), fk = w.flash ?? 1, k = (w.pellets ? 1.5 : w.id === 'g19' ? 0.62 : /^ak/.test(w.id) ? 1.2 : 1.05) * (sup ? 0.12 : Math.max(0.5, Math.min(1.25, fk))) * rnd(0.75, 1.2);
  S.FX.gun.muzzle(muzzlePos(u, ang), Math.sin(ang), 0.02, Math.cos(ang), k, { sup, big: !!w.pellets });
}
// 총구 섬광: 쏘는 순간 1~2프레임만 방 전체를 때리고 바로 꺼진다(연사 = 스트로브). 소음기를 끼면 작은 불빛만
function muzzleLight(u, ang, w) {
  const m = muzzlePos(u, ang), sup = isSup(w), fk = Math.max(0.55, Math.min(1.25, w.flash ?? 1)), k = sup ? 0.9 : (w.pellets ? 15 : w.id === 'g19' ? 7 : /^ak/.test(w.id) ? 14 : 12.5) * fk; const L = S.mzl; let o = L.find((q) => q.u === u); if (!o) { if (L.length >= 4) L.shift(); o = { u }; L.push(o); }
  const d = 0.12; o.x = m.x + Math.sin(ang) * d; o.z = m.z + Math.cos(ang) * d; if (!G.free(Math.floor(o.x), Math.floor(o.z))) { o.x = u.x + Math.sin(ang) * 0.3; o.z = u.z + Math.cos(ang) * 0.3; }
  o.t = 0; o.k = k * rnd(0.72, 1.2) * (GFX.flash ?? 1); o.r = sup ? 4 : w.pellets ? 17 : 15; o.h = sup ? 0.8 : 1.55; o.sup = sup; o.c = [1, rnd(0.76, 0.86), rnd(0.46, 0.6)];
}
const mzLv = (o) => (o.t < 0.02 ? 1 : Math.exp(-(o.t - 0.02) / 0.02));
let shotN = 0; const shotPw = (w) => (w.pellets ? 1.15 : Math.max(0.7, Math.min(1.7, Math.sqrt((w.dmg || 34) / 34)))); // 탄의 힘: 먼지와 조각의 크기(보이는 것만)
function shotFx(u, dx, dz, bt, best, k, n) { // 예광은 3발에 1발만 밝게, 벽에는 탄흔·먼지·불꽃
  if (!k) { shotN++; if (S.rec) S.rec.shot(u.x, u.z, Math.atan2(dx, dz), bt, u.team === 'blue'); } const m = muzzlePos(u, u.ang ?? 0), sup = isSup(u.w); let bx = u.x + dx * bt, bz = u.z + dz * bt, by = best ? rnd(1.05, 1.4) : rnd(0.8, 1.45), oh = null;
  if (!best && S.pr && (n < 2 || k < 6)) { const cv = G.t[Math.floor(bx) + Math.floor(bz) * G.W] === 2, e = cv ? 0.95 : 0.05; oh = S.pr.shot(u.isPlayer, { x: m.x, y: m.y, z: m.z }, bx + dx * e, cv ? rnd(0.3, 0.75) : by, bz + dz * e, u.w, u.isPlayer && !k && !window.__aimT ? { o: rayc.ray.origin, d: rayc.ray.direction } : null); if (oh) { bx = oh.x; by = oh.y; bz = oh.z; } } // 지나는 길의 물건에 박힌다(breaks.js)
  if (!sup || shotN % 3 === 0) S.FX.gun.tracer(m.x + dx * 0.15, m.y, m.z + dz * 0.15, bx, by, bz, !sup && (n > 1 ? k % 3 === 0 : shotN % 3 === 0));
  if (oh) return oh.mat; if (best || bt >= u.w.range - 0.01) return; if (n > 1 && k > 4) return;
  if (G.t[Math.floor(bx) + Math.floor(bz) * G.W] === 2 || (G.box && G.box(bx, bz, 0.08))) { S.FX.gun.wall(bx, rnd(0.3, 0.75), bz, -dx, -dz, Math.random() < 0.1, shotPw(u.w), 'wood'); return; } // 가구에 박힌 탄: 먼지와 파편만(허공에 탄흔을 남기지 않는다)
  const X = wallN(bx, bz, dx, dz);
  S.FX.gun.wall(bx, by, bz, X[0], X[1], Math.random() < 0.12, shotPw(u.w), 'wall', dx, dz); hole(bx, by, bz); if (Math.random() < 0.5) decal(bx, bz, 0x2a2826, rnd(0.04, 0.08));
}
const _wn = [0, 0]; function wallN(x, z, dx, dz) { // 맞은 벽의 바깥 방향: 진행 방향 반대축 중 막히지 않은 쪽
  const free = (a, b) => G.free(Math.floor(a), Math.floor(b)), hx = free(x - dx * 0.12, z + dz * 0.12), hz = free(x + dx * 0.12, z - dz * 0.12); _wn[0] = 0; _wn[1] = 0; if (hx && !hz) _wn[0] = -Math.sign(dx); else if (hz && !hx) _wn[1] = -Math.sign(dz); else { _wn[0] = -dx; _wn[1] = -dz; } return _wn; }
// 탄피: 배출구에서 오른쪽 뒤로 튀어나와 바닥에서 두세 번 튄다. 소리는 실제로 닿을 때 난다
const PORT = { mk18: [-0.025, 0.1, 0.12], hk416: [-0.025, 0.1, 0.12], ak: [-0.025, 0.115, 0.13], ak74m: [-0.022, 0.118, 0.12], ak105: [-0.022, 0.118, 0.12], ak12: [-0.022, 0.118, 0.12], aksu: [-0.022, 0.118, 0.11], mp7: [-0.025, 0.08, 0.05], uzi: [-0.025, 0.09, 0.08], g19: [-0.012, 0.085, 0.03], m870: [-0.025, 0.1, 0.13], m1014: [-0.025, 0.09, 0.13], marsl: [-0.025, 0.1, 0.12], mpx: [-0.025, 0.075, 0.1] };
function ejectBrass(u, ang) {
  const w = u.w, gn = u.mesh.userData.gun, P = PORT[w.id] || PORT.mk18; if (gn && gn.userData.v2) { gn.updateWorldMatrix(true, false); gn.localToWorld(_me.set(P[0], P[1], P[2])); } else _me.set(u.x, 1.3, u.z);
  const rx = -Math.cos(ang), rz = Math.sin(ang), fx = Math.sin(ang), fz = Math.cos(ang), hull = !!w.pellets, s = hull ? rnd(1.2, 1.8) : rnd(1.7, 2.9), b = /^ak/.test(w.id) ? rnd(0.3, 1.2) : rnd(-0.9, 0.4), kind = hull ? 'hull' : w.id === 'g19' || w.id === 'uzi' ? 'pistol' : 'rifle';
  S.FX.gun.eject(kind, _me, rx * s + fx * b + (u.svx || 0) * 0.7, hull ? rnd(0.8, 1.4) : rnd(1.1, 2.3), rz * s + fz * b + (u.svz || 0) * 0.7, tinkAt[kind]);
}
const tinkAt = {}; for (const k of ['rifle', 'pistol', 'hull']) tinkAt[k] = (n, x, z, sp) => { if (!S || !S.player) return; const d = Math.hypot(x - S.player.x, z - S.player.z), key = n === 2 ? 'kckT' : 'casT'; if (d > 11 || S.time - (S[key] || -9) < (n === 2 ? 0.07 : 0.05)) return; S[key] = S.time; sfx.tink(Math.max(0.03, 0.26 - d / 45) * (n === 2 ? Math.min(1, 0.3 + sp * 0.2) : 1), k, surfAt(x, z), n, Math.max(-0.7, Math.min(0.7, (x - S.player.x) / 6))); };
const magSnd = (n, x, z, sp) => { if (!S || !S.player || n === 1) return; const d = Math.hypot(x - S.player.x, z - S.player.z); if (d > 13 || (n === 2 && S.time - (S.mgkT || -9) < 0.12)) return; if (n === 2) S.mgkT = S.time; sfx.foley('floor', null, Math.max(0.05, 0.4 - d / 32) * (n === 2 ? Math.min(0.75, 0.25 + sp * 0.25) : 1)); }; // 탄창이 떨어지거나 발에 차이는 소리
function puff(x, y, z, color, size, life) { S.FX.puff(x, y, z, color, size, life); }
// 바닥에 남는 탄피와 벽 탄흔 (개수 제한, 오래된 것부터 재사용)
const holeGeo = new THREE.BoxGeometry(0.07, 0.07, 0.07), holeMat = new THREE.MeshStandardMaterial({ color: 0x141312, roughness: 1 });
// 자국은 종류마다 한 번에 그린다(인스턴스): 오래 놀아도 그리는 횟수가 늘지 않는다
function stamps(k, geo, mat, max) { let q = S[k]; if (!q) { const m = new THREE.InstancedMesh(geo, mat, max); m.count = 0; m.frustumCulled = false; m.receiveShadow = true; m.matrixAutoUpdate = false; m.castShadow = false; scene.add(m); q = S[k] = { m, n: 0, max }; } return q; }
const _so = new THREE.Object3D(), _sc = new THREE.Color();
function stamp(q, color) { const i = q.n++ % q.max; _so.updateMatrix(); q.m.setMatrixAt(i, _so.matrix); if (color != null) { q.m.setColorAt(i, _sc.setHex(color)); q.m.instanceColor.needsUpdate = true; } q.m.count = Math.min(q.n, q.max); q.m.instanceMatrix.needsUpdate = true; }
function hole(x, y, z) { const q = stamps('holesI', holeGeo, holeMat, 400); _so.position.set(x, y, z); _so.rotation.set(rnd(0, PI), rnd(0, PI), PI / 2); _so.scale.setScalar(rnd(0.45, 0.9)); stamp(q); }
const decalGeo = new THREE.PlaneGeometry(2.3, 2.3); let decalMat = null;
let decalTex = null; function splat() { // 불규칙한 웅덩이+튄 방울 모양 알파 텍스처
  if (decalTex) return decalTex; const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 256, 256); x.fillStyle = '#fff'; x.filter = 'blur(2px)';
  x.beginPath(); for (let i = 0; i <= 72; i++) { const a = i / 72 * PI * 2, q = 74 + 13 * Math.sin(a * 3 + 1) + 9 * Math.sin(a * 5 + 2.2) + 5 * Math.sin(a * 11); x.lineTo(128 + Math.cos(a) * q, 128 + Math.sin(a) * q); } x.fill();
  for (let i = 0; i < 26; i++) { const a = i * 2.4, q = 88 + (i * 37 % 34); x.beginPath(); x.arc(128 + Math.cos(a) * q, 128 + Math.sin(a) * q, 1.5 + (i * 13 % 6), 0, 7); x.fill(); }
  return (decalTex = new THREE.CanvasTexture(c)); }
function decal(x, z, color, size) { // 지오메트리·재질 공유 + 개수 제한(오래된 것부터 재사용)
  const q = stamps('decalsI', decalGeo, decalMat || (decalMat = new THREE.MeshStandardMaterial({ color: 0xffffff, alphaMap: splat(), roughness: 0.22, metalness: 0, transparent: true, opacity: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })), 400);
  _so.position.set(x + rnd(-0.2, 0.2), 0.02, z + rnd(-0.2, 0.2)); _so.rotation.set(-PI / 2, 0, rnd(0, 6.28)); _so.scale.setScalar(size); stamp(q, color);
}
const _sv = new THREE.Vector3(), uiCam = () => (!camA.userData.ok || !S || S.eod || S.tech && (S.tech.ctl || S.tech.fin) ? camera : camA); // 조준·이름표는 폭발에 흔들리지 않은 카메라로 계산한다
function scr(x, z, y = 0) { _sv.set(x, y, z).project(uiCam()); return { x: (_sv.x + 1) / 2 * innerWidth, y: (1 - _sv.y) / 2 * innerHeight }; }
// 엄폐물 재질: 방 종류에 따라 탄이 박히는 소리가 달라진다
function themeMat(x, z) { const r = G.roomAt(x, z), t = r && r.theme; return METAL.has(t) ? 'metal' : 'wood'; }
function hurtVoice(e, blue, plate) { // 맞은 사람의 목소리: 겹치지 않게 간격을 두고, 방탄판에 맞으면 둔탁한 소리
  const h = e.isPlayer ? null : hear(e.x, e.z); if (plate) sfx.fx('plate', { h, v: e.isPlayer ? 0.9 : 0.6 }); if (e.hp <= 0 || (S.painT || 0) > S.time || (e.painT || 0) > S.time) return;
  if (Math.random() < (e.isPlayer ? 0.55 : 0.4)) { S.painT = S.time + 0.25; e.painT = S.time + (e.isPlayer ? 1.6 : 2.4); sfx.fx(e.team === 'civ' ? 'whimper' : 'pain', { h, v: e.isPlayer ? 0.55 : blue ? 0.6 : 0.8, r: 0.92 + ((e.idx || 0) % 4) * 0.05 }); }
}
function damage(e, dmg, src, bl) { // bl: 폭발. 지금 든 총의 탄(관통·할로포인트) 보정을 받지 않는다
  if (e.bot) { S.tech.bhit(e.bot, dmg, src); return; } if (e.inv > S.time) return; // 소생 직후 잠깐 무적
  const blue = e.team === 'blue'; if (blue) { dmg *= (e.isPlayer ? 0.85 : 0.65) * (e.pillT > S.time ? 0.7 : 1) * (e.tk || 1); e.hurtT = S.time; } else if (src && src.sk) { dmg *= skillHit(src, e); if (src.sk.supp && e.team === 'red' && e.alive && Math.random() < 0.3) e.stun = Math.max(e.stun, 0.6); }
  if (src && src.zed && e.bite) dmg *= e.bite; if (e.cut) dmg *= e.cut; const pl0 = e.armor > 0, sw = !bl && !blue && src && src.w; if (sw && !pl0) dmg *= sw.flesh || 1; if (e.armor > 0) { e.armor = Math.max(0, e.armor - dmg * (src && src.zed ? 0.8 : 0.5) * (src && src.sk && src.sk.crush ? 1.6 : 1)); dmg *= src && src.zed ? 0.6 : blue ? 0.25 + 0.22 * ((!bl && src && src.w && src.w.ap) || 0) : Math.max(0.12, 0.4 + 0.6 * ((sw && sw.ap) || 0)); // 방탄판: 아군 장비는 관통 피해의 3/4을 막는다
    if (blue && e.armor <= 0) { if (e.isPlayer) { hud.banner('방탄판 파손', '보급품에서 새 방탄판을 찾으세요'); sfx.foley('floor', null, 0.7); } else radio(e.call, '방탄판 깨졌다!'); } }
  e.hp -= dmg; if (e.boss && S.fo) S.fo.hurt(e, src); sfx.hit(e.isPlayer ? 0.7 : Math.max(0.08, 0.4 - dist(e, S.player) / 40), e.isPlayer ? {} : hear(e.x, e.z)); hurtVoice(e, blue, pl0); if (e.isPlayer) { hud.hurt(); if (src && src !== e) { const a = scr(e.x, e.z), b2 = scr(src.x, src.z); hud.dmgDir(a.x, a.y, Math.atan2(b2.y - a.y, b2.x - a.x) * 180 / PI + 90); } }
  else if (src && src.isPlayer && e.team === 'red') e.fhT = S.time, hud.hitmark(mouse.x, mouse.y, e.hp <= 0, pl0);
  if (e.team === 'red' && e.state !== 'surrender' && e.state !== 'engage') { e.state = 'alert'; e.lkx = src.x; e.lkz = src.z; }
  if (e.hp <= 0) kill(e, src);
}
function kill(e, src) {
  if (e.team === 'blue' && S.tech) S.tech.cut(e.isPlayer ? null : e); e.hp = 0; if (!e.mesh.userData.ch) { e.mesh.userData.body.rotation.x = -PI / 2; e.mesh.userData.body.position.y = 0.2; e.mesh.userData.body.scale.y = 1; } S.blood.pool(() => { const r = e.mesh.userData.rig, c = r && r.B.chest; return c ? c.getWorldPosition(new THREE.Vector3()) : e; }); sfx.fall(Math.max(0.1, 0.6 - dist(e, S.player) / 30), hear(e.x, e.z), surfAt(e.x, e.z)); if (Math.random() < 0.6) sfx.fx('death', { h: e.isPlayer ? null : hear(e.x, e.z), v: 0.7, r: 0.9 + Math.random() * 0.14 });
  if (e.team === 'blue') {
    e.down = true; e.target = null; S.stats.downs++;
    if (e.isPlayer) { radio(callOf(0), '리더 다운! 리더 다운!');
      const med = nearest(liveMates(), e, 99); // 1회에 한해 생존 대원이 응급 소생
      if (med && (S.revived | 0) < revMax()) { S.revived = (S.revived | 0) + 1; S.bleed = { t: 4, m: med }; } else end(false); } else radio(e.call, '맨 다운! 메딕! (F: 소생)', 'man-down');
    return;
  }
  e.alive = false; if (e.ring) e.ring.visible = false;
  if (e.team === 'red') {
    if (e.hvt) { S.obj.hvt.state = 'dead'; S.stats.hvtKilled = 1; radio('본부', '핵심 인물 사살 확인. 생포가 목표였다.'); }
    if (e.state === 'surrender') { S.stats.badKills++; radio('본부', '투항자 사살 확인. 교전 수칙 위반이다.'); } else { S.stats.kills++; if (src) src.kills++; if (src && !src.isPlayer && Math.random() < 0.35) radio(src.call, '탱고 다운.'); }
    for (const o of S.reds) if (o.alive && o.home === e.home) o.resolve -= 0.15; if (S.fd) S.fd.onKill(e);
  } else { S.stats.civKilled++; S.stats.by = (S.stats.by || '') + (src ? src.team + (src.isPlayer ? 'P' : '') + ':' + dist(src, e).toFixed(1) : 'none') + ' '; radio('본부', '인질 사망. 민간인 피해 발생.'); if (!S.fd && !S.civs.some((c) => c.alive)) { S.failWhy = '인질 전원 사망'; end(false); } }
}
function alertNoise(x, z, range, src) { if (S.z) { S.z.noise(x, z, range * (S.mission.world ? 0.55 : 0.75)); if (!S.mission.world) return; } // 소리는 같은 방·문으로 이어진 옆방까지만 전달된다 (맵 전체가 몰려오지 않게)
  const r0 = G.roomAt(x, z), adj = (r) => !r0 || !r || r === r0 || r0.doors.some((d) => d.rooms.includes(r.id));
  for (const e of S.reds) { if (e.zed || !e.alive || e.state !== 'idle') continue; const d = Math.hypot(e.x - x, e.z - z), see = G.los(x, z, e.x, e.z);
    if (d < range * (see ? 1 : 0.6) && (see || adj(G.roomAt(e.x, e.z)))) { e.state = 'alert'; e.lkx = src ? src.x : x; e.lkz = src ? src.z : z; e.coverT = rnd(0.5, 2.5); } }
}

function trySurrender(e, bonus) {
  if (e.zed || !e.alive || e.state === 'surrender' || (e.boss && S.fo && !S.fo.canYield(e))) return false;
  const seenBy = S.blues.filter((b) => !b.down && dist(b, e) < 12 && G.los(b.x, b.z, e.x, e.z)).length;
  if (e.resolve0 === undefined) e.resolve0 = e.resolve;
  const p = (e.low ? 2 : 0) + 0.06 + bonus - (e.state === 'engage' && e.sees && !(e.stun > 0) ? 0.18 : 0) + (e.hp < e.maxHp * 0.5 ? 0.2 : 0) + (e.stun > 0 ? 0.35 : 0) + (seenBy >= 3 ? 0.12 : 0);
  if (p > e.resolve) { e.state = 'surrender'; e.surT = 0; e.target = null; if (!e.mesh.userData.ch) e.mesh.userData.body.scale.y = 0.62; dropGun(e); radio('알파', '용의자 투항. 구속하라.'); return true; }
  if ((e.shouts = (e.shouts || 0) + 1) <= 3) e.resolve -= 0.03; return false;
}
function cuff(t, by) {
  t.cuffed = true; if (t.ring) t.ring.visible = false;
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.4, 0.47, 24), new THREE.MeshBasicMaterial({ color: t.team === 'civ' ? 0x6fb7ff : 0xd9c15a, transparent: true, opacity: 0.8, depthWrite: false })); ring.rotation.x = -PI / 2; ring.position.y = 0.03; t.mesh.add(ring);
  if (t.team === 'red') sfx.cuff(); else { sfx.cut(); setTimeout(() => { if (S && S.state === 'play') radio(by.call, '이제 안전합니다. 가까이 계세요.'); }, 900); } wristTies(t, t.team === 'red'); if (t.team === 'civ' && S.fd) S.fd.onFree(t, by);
  if (t.team === 'red') { S.stats.arrests++; by.arrests++; if (t.hvt) { S.obj.hvt.state = 'held'; S.stats.hvt = 1; radio(by.call, '핵심 인물 구속 완료.'); } else radio(by.call, '용의자 구속 완료.'); } else { S.stats.rescued++; radio(by.call, '인질 확보. 신변 이상 무.'); t.freeT = S.time; }
}
// ── 체포·구출·소생: 두 사람이 맞물려 움직이는 동작 ──
const ACT = { cuff: 3.0, free: 3.3, aid: 2.8 }, ACTN = { cuff: '구속', free: '결박 해제', aid: '응급 처치' }, ACTDONE = { cuff: 0.68, free: 0.5, aid: 0.86 };
function startAct(by, t, kind) {
  if (by.act || t.act || by.down || by.vl || t.vl) return false; if (by.reload > 0) { by.reload = 0; if (by.isPlayer) by.slots[by.slot].mags++; } by.heal = null; if (by.isPlayer) mouse.down = false;
  const A = { kind, by, t, k: 0, ang: Math.atan2(t.x - by.x, t.z - by.z), a0: by.ang, ta: t.ang, done: false, n: 0, cx: t.x, cz: t.z };
  if (kind === 'aid' && t.mesh.userData.rig) { const v = bonePos(t.mesh.userData.rig, 'chest', new THREE.Vector3()), a = t.va ?? t.ang; A.cx = t.x + v.x * Math.cos(a) + v.z * Math.sin(a); A.cz = t.z - v.x * Math.sin(a) + v.z * Math.cos(a); A.ang = Math.atan2(A.cx - by.x, A.cz - by.z); } // 쓰러진 자세의 가슴 위치
  by.act = t.act = A; S.acts.push(A); if (kind !== 'free') radio(by.call, kind === 'cuff' ? '손 뒤로! 움직이지 마!' : '버텨! 내가 잡았어!'); sfx.kit('pouch', by.isPlayer ? 0.3 : Math.max(0.03, 0.25 - dist(by, S.player) / 40)); return true;
}
function endAct(A) { A.by.act = null; A.t.act = null; const i = S.acts.indexOf(A); if (i >= 0) S.acts.splice(i, 1); if (A.by.isPlayer) A.by.fireCd = Math.max(A.by.fireCd, 0.2); }
function stepActs(dt) {
  for (const A of S.acts.slice()) {
    const { by, t, kind } = A, gone = kind === 'aid' ? !t.down : !t.alive || (t.team === 'red' && t.state !== 'surrender');
    if (by.down || (gone && !A.done) || A.stop || (!by.isPlayer && by.target)) { endAct(A); continue; }
    A.k += dt / ACT[kind]; const e = Math.min(1, A.k / 0.13), s = e * e * (3 - 2 * e); by.ang = A.a0 + angDiff(A.ang, A.a0) * s; by.faceAng = A.ang; by.fireCd = Math.max(by.fireCd, 0.1); by.moving = false;
    if (kind !== 'aid') t.ang = A.ta + angDiff(A.ang, A.ta) * s; // 상대를 뒤돌려 세우고 등 뒤에 선다
    const gap = kind === 'aid' ? 0.58 : 0.72, gx = A.cx - Math.sin(A.ang) * gap - by.x, gz = A.cz - Math.cos(A.ang) * gap - by.z, q = Math.min(1, dt * 7); if (A.k < 0.4) move(by, gx * q, gz * q);
    const v = by.isPlayer ? 0.32 : Math.max(0.03, 0.26 - dist(by, S.player) / 40), beat = kind === 'cuff' ? [0.2, 0.42, 0.6, 0.86] : kind === 'free' ? [0.18, 0.3, 0.42, 0.62] : [0.2, 0.4, 0.6, 0.78];
    while (A.n < beat.length && A.k >= beat[A.n]) { sfx.kit(kind === 'aid' && A.n === 1 ? 'pouch' : A.n === 2 ? 'stop' : 'turn', v); A.n++; }
    if (!A.done && A.k >= ACTDONE[kind]) { A.done = true; if (kind === 'aid') { S.medkits--; t.down = false; t.hp = teamSk('wake') ? t.maxHp : S.blues.some((o) => o.role === '메딕') ? 80 : 60; t.armor = Math.max(t.armor, t.maxArmor * 0.4); t.inv = S.time + 1.5; if (!t.mesh.userData.ch) { t.mesh.userData.body.rotation.x = 0; t.mesh.userData.body.position.y = 0; } radio(t.call, '전투 복귀. 이상 무.'); } else cuff(t, by); }
    if (A.k >= 1) endAct(A);
  }
  for (const d of S.drops) { if (d.on) d.m.visible = d.u.mesh.visible; if (d.land) continue; d.t += dt; const h = d.y0 + 0.4 * d.t - 4.9 * d.t * d.t, f = Math.min(1, d.t / d.T); d.m.position.set(d.x + d.vx * d.T * f, Math.max(d.y1, h), d.z + d.vz * d.T * f); d.m.quaternion.slerpQuaternions(d.q0, d.q1, f); if (f >= 1) { d.m.position.y = d.y1; d.land = true; sfx.fx('gundrop', { h: hear(d.x, d.z) }); } }
}
function dropGun(e) { // 든 총을 바닥에 떨어뜨린다
  const g = e.mesh.userData.gun; if (!g || e.drop) return; const keep = []; g.traverse((o) => { keep.push([o, o.userData]); o.userData = {}; }); const m = g.clone(true); for (const [o, u] of keep) o.userData = u;
  g.updateWorldMatrix(true, false); const P = new THREE.Vector3(), Q = new THREE.Quaternion(), K = new THREE.Vector3(); g.matrixWorld.decompose(P, Q, K); m.position.copy(P); m.quaternion.copy(Q); m.scale.copy(K); m.visible = e.mesh.visible; scene.add(m); g.visible = false;
  const L = gunLand({ x: e.x, z: e.z, yaw: e.ang, gun: m, solid: e.x > 142.8 && S.mission.field ? shipSolid : fxSolid, car: G.box, boxes: S.pr && S.pr.boxes }), side = L[2], sy = Math.sin(e.ang), cy = Math.cos(e.ang), y1 = L[5], T = (0.4 + Math.sqrt(0.16 + 19.6 * Math.max(0.02, P.y - y1))) / 9.8, d = { m, u: e, on: true, t: 0, x: P.x, z: P.z, y0: P.y, y1, T, vx: (e.x + L[4].x * cy + L[4].z * sy - P.x) / T, vz: (e.z - L[4].x * sy + L[4].z * cy - P.z) / T, q0: Q.clone(), q1: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, e.ang + (L[6] ?? side), PI / 2 * side, 'YXZ')) }; e.drop = d; S.drops.push(d);
}
let tieG = null, tieM = null; // 손목 케이블 타이
function wristTies(u, on) { const r = u.mesh.userData.rig; if (!r) return; if (!tieG) { tieG = new THREE.TorusGeometry(0.036, 0.0055, 8, 22); tieM = new THREE.MeshStandardMaterial({ color: 0xc9c4b2, roughness: 0.5 }); }
  if (!u.ties && on) { u.ties = []; const z = new THREE.Vector3(0, 0, 1); for (const [f, h] of [['faL', 'haL'], ['faR', 'haR']]) { const o = new THREE.Mesh(tieG, tieM), v = r.B[h].position, s = r.B[f].getWorldScale(new THREE.Vector3()).x; o.position.copy(v).multiplyScalar(0.95); o.quaternion.setFromUnitVectors(z, v.clone().normalize()); o.scale.setScalar(1 / s); o.castShadow = true; r.B[f].add(o); u.ties.push(o); } }
  if (u.ties) for (const o of u.ties) o.visible = on; }
// ── 구급: 키트(치료 시간 필요) · 진통제(바로) · 전투가 멎으면 서서히 회복 ──
const HEAL_T = 2.4, hasMedic = () => S.blues.some((b) => !b.down && b.role === '메딕');
function useKit() {
  const p = S.player; if (p.heal) { p.heal = null; hud.banner('', '치료 중단'); return; } if (p.act || p.th != null || p.swT > 0) return;
  const m = p.hp < p.maxHp - 3 ? p : nearest(S.mates.filter((q) => !q.down && q.hp < q.maxHp - 3).sort((a, b) => a.hp - b.hp), p, 1.9); if (!m) { hud.banner('', '치료할 부상이 없습니다'); return; }
  if (S.medkits <= 0) { sfx.fx('err'); hud.banner('', '구급 키트 없음'); return; } if (p.reload > 0) { p.reload = 0; p.slots[p.slot].mags++; } p.heal = { t: 0, who: m }; sfx.kit('med', 0.35); if (S.ct && S.time - S.ct.t < 12) radio(p.call, '치료 중. 엄호 바람.');
}
function usePill() {
  const p = S.player; if (S.pills <= 0) { hud.banner('', '진통제 없음'); return; } if (p.pillT > S.time) return; if (p.hp >= p.maxHp - 3) { hud.banner('', '체력이 충분합니다'); return; }
  const T = teamSk('dose') ? 16 : 8; S.pills--; p.pillT = S.time + T; p.pillH = 30; gest(p, 'pill'); sfx.fx('pills'); hud.banner('', `진통제 · ${T}초 동안 피해 감소`);
}
function stepAid(dt) {
  const p = S.player, h = p.heal, rg = teamSk('regen'), cap = rg ? 1 : hasMedic() ? 0.85 : 0.65, HT = teamSk('hands') ? 1.5 : HEAL_T;
  for (const b of S.blues) { if (b.down) continue; if (S.time - (b.hurtT ?? -99) > 5 && b.hp < b.maxHp * cap) b.hp = Math.min(b.maxHp * cap, b.hp + dt * (rg ? 10 : 5)); if (b.pillH > 0) { const g = Math.min(b.pillH, dt * 10); b.pillH -= g; b.hp = Math.min(b.maxHp, b.hp + g); } }
  if (h) { if (p.down || p.act || p.reload > 0 || p.swT > 0 || p.th != null || mouse.down || h.who.down || (h.who !== p && dist(h.who, p) > 2.6)) { p.heal = null; hud.banner('', '치료 중단'); } else { const a = h.t; h.t += dt / HT; p.fireCd = Math.max(p.fireCd, 0.12); if (a < 0.4 && h.t >= 0.4) sfx.kit('band', 0.32); if (a < 0.72 && h.t >= 0.72) sfx.kit('band', 0.28);
    if (h.t >= 1) { S.medkits--; h.who.hp = Math.min(h.who.maxHp, h.who.hp + (hasMedic() ? 90 : 75) + (teamSk('band') ? 40 : 0)); p.heal = null; hud.banner('', h.who === p ? '치료 완료' : `${h.who.call} 치료 완료`); } } }
  for (const it of S.sup) { if (it.got) continue; const d = dist(it, p); if (it.mesh.visible) { if (d < 0.7) takeSup(it); } }
}
// ── 보급품: 구급상자 · 진통제 · 방탄판 ──
const SUPN = { med: '구급상자', pill: '진통제', plate: '방탄판', ammo: '탄약', nade: '수류탄' };
function takeSup(it) {
  const p = S.player; if (it.kind === 'plate') { const u = [p, ...liveMates()].filter((b) => b.armor < b.maxArmor - 5).sort((a, b) => (a === p ? -1 : b === p ? 1 : a.armor / a.maxArmor - b.armor / b.maxArmor))[0]; if (!u) { if (!(it.sayT > S.time)) { it.sayT = S.time + 4; hud.banner('', '방탄판이 온전합니다'); } return; } u.armor = Math.min(u.maxArmor, u.armor + 80); hud.banner('', u === p ? '방탄판 교체' : `${u.call} 방탄판 교체`); }
  else if (it.kind === 'ammo') { p.slots[0].mags = Math.min(14, p.slots[0].mags + 2); p.slots[1].mags = Math.min(9, p.slots[1].mags + 1); hud.banner('', '탄창 +2'); } else if (it.kind === 'nade') { S.bangCount += 2; hud.banner('', '수류탄 +2 · T'); }
  else { if (it.kind === 'med') S.medkits++; else S.pills += 2; hud.banner('', it.kind === 'med' ? '구급상자 확보 · H' : '진통제 확보 · Z'); }
  it.got = true; it.mesh.visible = false; it.mesh.userData.gone = true; gest(p, 'grab'); sfx.pick(it.kind === 'ammo' ? 'am:' + (CLS[p.slots[0].w.id] || (p.slots[0].w.pellets ? 'shot' : 'rifle')) : it.kind === 'nade' ? 'fr' : it.kind);
}
const supTex = {}; const supFace = (k) => supTex[k] || (supTex[k] = (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 192; const x = c.getContext('2d'); // 겉면 인쇄 (국제 표준 안전 표지: 초록 바탕 흰 십자)
  x.fillStyle = k === 'med' ? '#2f5a45' : k === 'pill' ? '#d9d6cc' : '#33352f'; x.fillRect(0, 0, 256, 192); if (k === 'med') { x.fillStyle = '#e8e6dd'; x.fillRect(110, 30, 36, 100); x.fillRect(78, 62, 100, 36); x.font = '700 30px sans-serif'; x.textAlign = 'center'; x.fillText('구급상자', 128, 172); } else if (k === 'pill') { x.fillStyle = '#1f3f63'; x.fillRect(0, 0, 256, 54); x.fillStyle = '#e8e6dd'; x.font = '700 34px sans-serif'; x.textAlign = 'center'; x.fillText('진통제', 128, 40); x.fillStyle = '#4a4c4e'; for (let i = 0; i < 5; i++) x.fillRect(28, 78 + i * 20, 200 - i * 22, 6); } else if (k === 'ammo' || k === 'nade') { x.fillStyle = k === 'ammo' ? '#4d5136' : '#3d4438'; x.fillRect(0, 0, 256, 192); x.fillStyle = '#c9a94e'; x.font = '800 46px sans-serif'; x.textAlign = 'center'; x.fillText(SUPN[k], 128, 92); x.font = '600 24px sans-serif'; x.fillText(k === 'ammo' ? '5.56 · 탄창 2' : '세열 · 2발', 128, 134); x.strokeStyle = '#c9a94e'; x.lineWidth = 4; x.strokeRect(16, 16, 224, 160); } else { x.strokeStyle = '#55584e'; x.lineWidth = 6; x.strokeRect(14, 14, 228, 164); x.fillStyle = '#b9b59f'; x.font = '700 32px sans-serif'; x.textAlign = 'center'; x.fillText('방탄판', 128, 84); x.font = '600 22px sans-serif'; x.fillText('레벨 IV · 착탄면', 128, 122); }
  for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '255,255,255'},${Math.random() * 0.1})`; x.fillRect(Math.random() * 256, Math.random() * 192, 1 + Math.random() * 16, 1 + Math.random() * 1.5); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; })());
function supMesh(kind) {
  const g = new THREE.Group(), std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.6, ...o }), add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; g.add(o); return o; }, dark = std({ color: 0x17191a }), steel = std({ color: 0x9a9c9b, metalness: 0.8, roughness: 0.35 }), face = std({ map: supFace(kind) });
  if (kind === 'med') { const b = std({ color: 0x2f5a45 }); add(new RoundedBoxGeometry(0.44, 0.13, 0.32, 3, 0.022), b, 0, 0.066, 0); add(new RoundedBoxGeometry(0.44, 0.09, 0.32, 3, 0.022), b, 0, 0.176, 0); add(new THREE.BoxGeometry(0.442, 0.008, 0.322), dark, 0, 0.131, 0); add(new THREE.PlaneGeometry(0.37, 0.27).rotateX(-PI / 2), face, 0, 0.2225, 0); for (const x of [-0.13, 0.13]) add(new THREE.BoxGeometry(0.045, 0.06, 0.012), steel, x, 0.135, 0.164); add(new THREE.TorusGeometry(0.05, 0.009, 8, 16, PI), dark, 0, 0.15, 0.165).rotation.x = PI / 2; }
  else if (kind === 'ammo' || kind === 'nade') { const b = std({ color: kind === 'ammo' ? 0x4d5136 : 0x3d4438, metalness: 0.35, roughness: 0.55 }), w = kind === 'ammo' ? 0.4 : 0.32; add(new RoundedBoxGeometry(w, 0.2, 0.22, 2, 0.01), b, 0, 0.1, 0); add(new RoundedBoxGeometry(w + 0.02, 0.05, 0.24, 2, 0.01), b, 0, 0.215, 0); add(new THREE.PlaneGeometry(w * 0.86, 0.19).rotateX(-PI / 2), face, 0, 0.2415, 0); add(new THREE.TorusGeometry(0.05, 0.008, 8, 16, PI), dark, 0, 0.245, 0); add(new THREE.BoxGeometry(0.05, 0.09, 0.015), steel, w / 2 + 0.012, 0.17, 0).rotation.y = PI / 2; }
  else if (kind === 'pill') { add(new RoundedBoxGeometry(0.2, 0.075, 0.15, 2, 0.008), std({ color: 0xd9d6cc }), 0, 0.038, 0); add(new THREE.PlaneGeometry(0.19, 0.14).rotateX(-PI / 2), face, 0, 0.0765, 0); add(new THREE.CylinderGeometry(0.036, 0.036, 0.1, 18), std({ color: 0xb8651d, roughness: 0.25, transparent: true, opacity: 0.88 }), 0.16, 0.05, 0.02); add(new THREE.CylinderGeometry(0.039, 0.039, 0.03, 18), std({ color: 0xe8e6e0 }), 0.16, 0.113, 0.02); }
  else { const s = new THREE.Shape([[-0.125, -0.155], [0.125, -0.155], [0.125, 0.09], [0.07, 0.16], [-0.07, 0.16], [-0.125, 0.09]].map(([x, y]) => new THREE.Vector2(x, y))), geo = new THREE.ExtrudeGeometry(s, { depth: 0.024, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 2 }).rotateX(-PI / 2), m = std({ color: 0x33352f, roughness: 0.8 }); add(geo, m, 0, 0.012, 0); add(geo, m, 0.05, 0.05, 0.03).rotation.y = 0.35; const f = add(new THREE.PlaneGeometry(0.19, 0.142).rotateX(-PI / 2), face, 0.05, 0.0815, 0.03); f.rotation.y = 0.35; }
  g.scale.setScalar(1.25); return g;
}
function supplies(mission, spot) {
  S.sup = []; const n = Math.max(1, Math.round(G.rooms.filter((r) => !r.corridor).length / 4)), list = [...Array(n + 1).fill('med'), ...Array(n).fill('plate'), ...Array(Math.max(1, n - 1)).fill('pill')];
  for (const kind of list) { const c = spot(4); if (c) addSup(kind, c); }
}
function addSup(kind, c) {
  { const m = supMesh(kind), ring = new THREE.Mesh(new THREE.RingGeometry(0.34, 0.36, 40), new THREE.MeshBasicMaterial({ color: KINDS[kindOf({ k: kind })].c, transparent: true, opacity: 0.55, depthWrite: false })), tag = label('F', '#d9d6cc'); ring.rotation.x = -PI / 2; ring.position.y = 0.025; tag.position.y = 0.62; tag.scale.set(0.2, 0.2, 1); tag.visible = false; m.rotation.y = rnd(0, PI * 2); m.add(ring, tag); m.position.set(c.x, 0, c.z); m.visible = !!(c.room && c.room.revealed); scene.add(m); if (c.room && !c.room.outdoor) (c.room.props = c.room.props || []).push(m); S.sup.push({ kind, x: c.x, z: c.z, mesh: m, tag, got: false }); }
}

// 급한 때: 들켰거나 총성이 막 났으면 신호를 줄이고 바로 들어간다
const rushed = () => (S.ct && S.time - S.ct.t < 4) || S.blues.some((b) => S.time - (b.fireT ?? -99) < 2.5) || S.reds.some((e) => e.alive && !e.zed && (e.sees || S.time - (e.fireT ?? -99) < 2.5) && dist(e, S.player) < 14);
// 왼손을 앞사람 어깨(q)나 문 손잡이(at)에 실제로 갖다 댄다
function touch(u, q, at) { const r = u && u.mesh.userData.rig; if (!r || u.reload > 0 || u.swT > 0 || u.th != null) return; r.rdy = null; gesture(r, 'tap'); if (r.ges) { r.ges.q = q; r.ges.w = at; } }
const _tcA = new THREE.Vector3(), _tcB = new THREE.Vector3();
// 손이 닿는 거리인가: 앞사람은 0.9m 안에 벽 없이, 손잡이는 어깨에서 팔 길이 안
const canTap = (m, q) => Math.hypot(q.x - m.x, q.z - m.z) < 0.9 && G.los(m.x, m.z, q.x, q.z), reach = (u, w) => !!u && Math.hypot(w.x - u.x, w.z - u.z) < (w.y < 0.9 ? 0.82 : 0.94), op0 = (sq) => roleOf(sq, 'opener');
function touchAim(u, G) { // 닿을 곳을 짚는 사람의 몸 기준 좌표로
  let x, y, z; if (G.q) { const t = G.q, r = t.mesh.userData.rig; if (!r) return; const a = t.va ?? t.ang, s = Math.sin(a), c = Math.cos(a); let bd = 9; for (const n of ['uaL', 'uaR']) { bonePos(r, n, _tcB); const wx = t.x + _tcB.x * c + _tcB.z * s, wz = t.z - _tcB.x * s + _tcB.z * c, l = Math.hypot(wx - u.x - Math.cos(u.va ?? u.ang) * 0.2, wz - u.z + Math.sin(u.va ?? u.ang) * 0.2); if (l < bd) { bd = l; x = wx; y = _tcB.y + 0.085; z = wz; } } const l = Math.hypot(u.x - x, u.z - z) || 1; x += (u.x - x) / l * 0.1; z += (u.z - z) / l * 0.1; } else if (G.w) { x = G.w.x; y = G.w.y; z = G.w.z; } else return;
  const a = u.va ?? u.ang, s = Math.sin(a), c = Math.cos(a), dx = x - u.x, dz = z - u.z; (G.at || (G.at = new THREE.Vector3())).set(dx * c - dz * s, y, dx * s + dz * c);
}
const gest = (u, n) => { const r = u && u.mesh.userData.rig; if (r && !(u.reload > 0) && !(u.swT > 0) && u.th == null) gesture(r, n); };
// ───────────────────────── 문 ─────────────────────────
function startle(d) { for (const e of S.reds) if (e.alive && Math.hypot(e.x - d.x - 0.5, e.z - d.z - 0.5) < 11) e.doorT = S.time; } // 문이 갑자기 열리면 적은 한 박자 늦는다
function openDoor(d) { if (d.gone || d.open) return; d.open = true; { let a = null, l = 2.2; for (const u of S.units) if (u.alive && !u.down) { const q = Math.hypot(u.x - d.x - 0.5, u.z - d.z - 0.5); if (q < l) { l = q; a = u; } } S.pr.doorHit(d, a ? Math.hypot(a.svx || 0, a.svz || 0) : 0, a && a.team === 'blue' && S.squad && S.squad.mode === 'entry'); } startle(d); sfx.door(false, hear(d.x + 0.5, d.z + 0.5), d.locked); alertNoise(d.x + 0.5, d.z + 0.5, 5, null); }
function toggleDoor(d) {
  if (d.gone) return;
  if (d.open) { if (S.units.some((u) => u.alive && Math.floor(u.x) === d.x && Math.floor(u.z) === d.z)) return; d.open = false; sfx.door(true, hear(d.x + 0.5, d.z + 0.5), d.locked); } else openDoor(d);
}
function destroyDoor(d, charge) {
  d.gone = true; d.open = true; scene.remove(d.mesh); startle(d);
  { const s = charge && S.squad && S.squad.side; let ux = s ? s.far.x - d.x : 0, uz = s ? s.far.z - d.z : 0; if (!ux && !uz) { let l = 9; for (const u of S.units) if (u.alive) { const q = Math.hypot(u.x - d.x - 0.5, u.z - d.z - 0.5); if (q < l) { l = q; ux = d.ns ? 0 : Math.sign(d.x + 0.5 - u.x); uz = d.ns ? Math.sign(d.z + 0.5 - u.z) : 0; } } } const q = Math.hypot(ux, uz) || 1; S.pr.doorBreak(d, charge, ux / q, uz / q); }
  if (charge) {
    sfx.boom({ ...hear(d.x + 0.5, d.z + 0.5), kind: 'breach' }); { const s = S.squad.side, ux = s ? s.far.x - d.x : 0, uz = s ? s.far.z - d.z : 0; blast(d.x + 0.5 + ux * 0.45, d.z + 0.5 + uz * 0.45, 0xffc27a, 1.6, s ? Math.atan2(ux, uz) : null); } alertNoise(d.x + 0.5, d.z + 0.5, 26, null);
    for (const u of S.units) { if (!u.alive || u.team === 'blue') continue; const dd = Math.hypot(u.x - d.x - 0.5, u.z - d.z - 0.5); const bl = teamSk('blast'); if (dd < (bl ? 9 : 6.5) && G.los(d.x + 0.5, d.z + 0.5, u.x, u.z)) u.stun = Math.max(u.stun, bl ? 8 : 5); }
    for (const u of S.units.slice()) { if (!u.alive || u.team === 'blue') continue; if (Math.hypot(u.x - d.x - 0.5, u.z - d.z - 0.5) < 2.4 && G.los(d.x + 0.5, d.z + 0.5, u.x, u.z)) { u.imp = 7; u.hitA = Math.atan2(u.x - d.x - 0.5, u.z - d.z - 0.5); u.flinch = S.time + 0.3; damage(u, 85, S.player, 1); } } // 폭압: 문 바로 뒤는 인질도 위험
  } else sfx.doorBreak(hear(d.x + 0.5, d.z + 0.5));
}
const hear = (x, z) => { const p = S.player; return { d: Math.hypot(p.x - x, p.z - z), los: G.los(x, z, p.x, p.z), pan: Math.max(-0.7, Math.min(0.7, (x - p.x) / 9)), x, z }; };
function blast(x, z, color, size, dir) { // 섬광탄(흰색)이면 섬광·하얀 연기, 아니면 화구·검은 연기·파편
  if (S.rec) S.rec.mark(color === 0xffffff ? 'bang' : 'breach', x, z, color === 0xffffff ? '섬광탄' : '폭발'); const fb = color === 0xffffff, p = S.player, d = Math.hypot(p.x - x, p.z - z), near = Math.max(0, 1 - d / 16), los = G.los(x, z, p.x, p.z) ? 1 : 0.45; if (fb) S.FX.flashbang(x, z, fxSolid); else S.FX.explosion(x, z, Math.min(1.5, size / 1.6), size > 4 ? 'big' : dir !== undefined ? 'breach' : 'frag', fxSolid, dir); S.FX.gun.scatter(x, z, fb ? 1.7 : 3.4, fb ? 2.6 : 7); S.pr.blast(x, z, size, fb); if (S.vt) S.vt.blast(x, z, fb ? 2.2 : 5);
  S.flashLight.color.setHex(fb ? 0xeef4ff : 0xffa860); S.flashLight.distance = fb ? 14 : 16; S.flashLight.position.set(x, 1.4, z); S.flashLight.intensity = fb ? 130 : 95;
  const kd = fb ? 'bang' : size > 4 ? 'big' : dir !== undefined ? 'breach' : 'frag'; shock(x, 0.8, z, { bang: 0.007, big: 0.015, breach: 0.011, frag: 0.011 }[kd] * los, (fb ? 0.75 : 0.4) * near * los, { bang: 4, big: 11, breach: 5.5, frag: 6.5 }[kd], (a, b, e, f, m) => G.ray(a, b, e, f, m)); S.hs = fb ? 0.035 : 0.06; S.wave.kick(kd, x, z); S.wave.hit(kd, x, z);
  if (!fb) for (const u of S.units) if (!u.alive && u.mesh.userData.rig && Math.hypot(u.x - x, u.z - z) < 4 && G.los(x, z, u.x, u.z)) ragKick(u.mesh.userData.rig, Math.atan2(u.x - x, u.z - z), 4.2 - 0.75 * Math.hypot(u.x - x, u.z - z));
  for (const u of S.units) if (u.alive && !u.down && !u.isPlayer && Math.hypot(u.x - x, u.z - z) < (fb ? 4 : 5) && G.los(x, z, u.x, u.z)) { u.flinch = S.time + 0.3; u.hitA = Math.atan2(u.x - x, u.z - z); u.hitK = (fb ? 1 : 2.3) * (1 - Math.hypot(u.x - x, u.z - z) / 7); } // 폭압에 몸이 밀린다
  if (p.alive && !p.down && d < (fb ? 4 : 6) && los === 1) { p.rhT = S.time; p.rhA = Math.atan2(p.x - x, p.z - z); p.rhK = (fb ? 0.5 : 1.1) * (1 - d / 7); }
}
// 날아가서 바닥에 두 번 튕기고 굴러 멈춘다
function bangFly(b, dt) {
  const t = b.t, F = 0.42, y0 = b.y0 || 1.2, sf = b.sf ?? (b.sf = isSoft(surfAt(b.tx, b.tz)) ? 0.28 : 1); let k, y; /* 카펫·풀밭이면 낮게 튀고 둔하게 닿는다 (멈추는 자리와 시각은 같다) */
  if (t < F) { const f = t / F; k = f * 0.82; y = y0 * (1 - f) + 0.05 + Math.sin(f * PI) * 0.45 * (1 - f * 0.3); } else if (t < F + 0.24) { const f = (t - F) / 0.24; k = 0.82 + f * 0.12; y = 0.05 + Math.sin(f * PI) * 0.26 * sf; } else if (t < F + 0.38) { const f = (t - F - 0.24) / 0.14; k = 0.94 + f * 0.04; y = 0.05 + Math.sin(f * PI) * 0.07 * sf; } else { const f = Math.min(1, (t - F - 0.38) / 0.35); k = 0.98 + 0.02 * f; y = 0.05; }
  b.m.position.set(b.fx + (b.tx - b.fx) * k, y, b.fz + (b.tz - b.fz) * k); const n = t < F ? 0 : t < F + 0.24 ? 1 : t < F + 0.38 ? 2 : 3;
  if (n !== (b.hit || 0)) { b.hit = n; const d = Math.hypot(S.player.x - b.tx, S.player.z - b.tz); sfx.foley('bangdrop', null, Math.max(0.08, 0.75 - d / 22) * (sf < 1 ? 0.5 : 1) * (n === 1 ? 1 : n === 2 ? 0.6 : 0.35)); }
  b.sp = n === 0 ? 15 : n === 1 ? 9 : n === 2 ? 6 : (b.sp || 0) * Math.exp(-dt * 6); b.m.rotation.x += dt * b.sp; b.m.rotation.z += dt * b.sp * 0.6;
}
function bangMesh() { const m = bangModel(); m.scale.setScalar(1.3); scene.add(m); return m; }
function throwBang(fx, fz, tx, tz) {
  let dx = tx - fx, dz = tz - fz, l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; l = Math.min(l, 9, G.ray(fx, fz, dx, dz, 9) - 0.35);
  const m = bangMesh();
  S.bangs.push({ fx, fz, tx: fx + dx * Math.max(0.2, l), tz: fz + dz * Math.max(0.2, l), t: 0, m });
}
// 섬광탄이 떨어질 자리: 문에서 던져 닿되, 문밖의 아군에게는 바로 보이지 않는 방 안쪽
function bangSpot(d, sd) {
  const cx = d.x + 0.5, cz = d.z + 0.5, ux = sd.far.x - d.x, uz = sd.far.z - d.z, ix = cx + ux * 0.7, iz = cz + uz * 0.7, bl = S.units.filter((u) => u.team === 'blue' && u.alive); let best = null, bs = -1e9;
  for (const c of sd.farRoom ? sd.farRoom.cells : []) { if (G.t[c.x + c.z * G.W] !== 0) continue; const x = c.x + 0.5, z = c.z + 0.5, dep = (x - cx) * ux + (z - cz) * uz, l = Math.hypot(x - cx, z - cz); if (dep < 1.4 || l > 7.5 || !G.los(ix, iz, x, z)) continue;
    let s = -Math.abs(l - 4.6) * 0.8; for (const u of bl) if (G.los(x, z, u.x, u.z)) s -= Math.max(0, 9 - Math.hypot(u.x - x, u.z - z)) * 1.2; if (s > bs) { bs = s; best = { x, z }; } }
  return best;
}
const inFunnel = (d, sd) => S.units.find((u) => { if (u.team !== 'blue' || !u.alive || u.down) return false; if (sd.farRoom && G.roomAt(u.x, u.z) === sd.farRoom) return true; const ax = u.x - d.x - 0.5, az = u.z - d.z - 0.5, lat = d.ns ? Math.abs(ax) : Math.abs(az), dep = d.ns ? Math.abs(az) : Math.abs(ax); return lat < 0.42 && dep < 1.6; }); // 문 정면이나 방 안에 아군이 있으면 던지지 않는다
function detonate(b) {
  if (b.foe) { S.fo.burst(b); return; }
  if (b.frag && S.z) { scene.remove(b.m); S.z.boom(b.tx, b.tz, 4.4, 250, S.player); return; }
  if (b.on) b.on(); if (S.tech && S.tech.ed.n) S.tech.ed.bang(b.tx, b.tz);
  scene.remove(b.m); sfx.bang(hear(b.tx, b.tz)); blast(b.tx, b.tz, 0xffffff, 2.4); alertNoise(b.tx, b.tz, 16, null);
  if (S.z) for (const e of S.z.list) if (e.alive && Math.hypot(e.x - b.tx, e.z - b.tz) < 6 && G.los(b.tx, b.tz, e.x, e.z)) e.stun = 2.2;
  for (const u of S.units) {
    if (!u.alive || u.down) continue; const d = Math.hypot(u.x - b.tx, u.z - b.tz); if (d > 7 || !G.los(b.tx, b.tz, u.x, u.z)) continue;
    if (u.team === 'blue') { if (u.isPlayer && d < 4.5 && !(S.pBrace > S.time) && Math.abs(angDiff(Math.atan2(b.tx - u.x, b.tz - u.z), u.ang)) < 1.2) { u.stun = 1.6; hud.flash(1 - d / 6); } continue; } // 대비한 아군은 고개를 돌려 눈을 지킨다
    u.stun = Math.max(u.stun, 5 * (1 - d / 9)); u.shouted = false;
  }
}

// ───────────────────────── 플레이어 ─────────────────────────
function throwKey(c, fr) { const p = S.player; if (p.gCh != null || p.th != null) return; if (S.fd) S.fd.useThrow(fr ? 'fr' : 'fl'); const frag = !!S.z && (!S.fd || fr); if (S.bangCount > 0 && (!S.fd || S.fd.frag() === frag)) { if (p.gCh == null && p.th == null && !(p.swT > 0)) { p.gCh = 0; p.gK = c; p.th = 0; p.thGo = null; if (p.reload > 0) { p.reload = 0; p.slots[p.slot].mags++; } } } else hud.banner('', frag ? '수류탄 없음' : '섬광탄 없음'); }
function onKey(c) {
  if (c === 'Enter' && S.canExfil && S.state === 'play') { end(true); return; }
  (S.did || (S.did = {}))[c] = 1; const p = S.player; if (S.fd && c === 'KeyM') { S.fd.openMap(); return; } if (S.fd && (c === 'Tab' || c === 'KeyI')) { S.fd.toggle(); mouse.down = false; return; } if (p.down) return;
  if (p.vl) return; if (p.act) { if (/^Key[WASD]$/.test(c) || c === 'KeyF') { if (p.act.k > (c === 'KeyF' ? 0.2 : 0.06)) p.act.stop = true; } return; } // 이동 키로 중단
  if (c === 'KeyR') startReload(p);
  else if (c === 'KeyQ' && !(p.swT > 0) && !(p.th != null && p.thGo && !p.thGo.done)) { const s = p.slots[p.slot]; s.ammo = p.ammo; p.slot ^= 1; const n = p.slots[p.slot]; p.w = n.w; p.ammo = n.ammo; if (p.reload > 0) s.mags++; p.reload = 0; p.th = null; p.gCh = null; swapGun(p, p.w.id); } // 재장전 취소 시 탄창 환불
  else if (c === 'Space') { S.spK = { t: performance.now(), late: p.cr && !p.pr }; if (p.pr) { p.pr = false; S.spK.off = 1; sfx.kit('kneel', 0.5); } else if (!p.cr) { p.cr = true; sfx.kit('kneel', 0.5); } } // 짧게: 서기↔앉기, 길게: 엎드리기
  else if (c === 'KeyF') interact();
  else if (c === 'KeyV') shout();
  else if (c === 'KeyG' || (c === 'KeyT' && S.z)) throwKey(c, c === 'KeyT');
  else if (c === 'KeyH') useKit();
  else if (c === 'KeyZ') usePill();
  else if (c === 'KeyN') toggleNV();
  else if (c === 'KeyE') toggleTac('l');
  else if (c === 'KeyB') toggleTac('z');
  else if (c === 'KeyC') S.cK = { t: performance.now(), x: S.aim.x, z: S.aim.z, d: cmdDoor() };
  else if (c === 'KeyX') squadHold();
  else if (c === 'KeyT') doorCmd(5);
  else if (c.startsWith('Digit')) doorCmd(+c[5]);
}
// ── 팀 명령판: C를 짧게 누르면 겨눈 곳으로 이동, 누르고 있으면 원형 명령판 ──
function cmdDoor() { // 앞의 문이 없으면 겨눈 곳에서 가까운 문
  if (S.ctxDoor && !S.ctxDoor.home) return S.ctxDoor; let b = null, bd = 2.2; for (const o of G.doors) { if ((o.gone && !(o.brT > S.time)) || o.home || Math.hypot(o.x + 0.5 - S.player.x, o.z + 0.5 - S.player.z) > 7.5) continue; const d = Math.hypot(o.x + 0.5 - S.aim.x, o.z + 0.5 - S.aim.z); if (d < bd) { bd = d; b = o; } } return b;
}
function wheelList(k) {
  const n = liveMates().length, no = n ? '' : '움직일 수 있는 대원 없음', d = k.d, nd = no || (d ? '' : '문을 겨누고 여세요'), sq = S.squad, st = sq.mode === 'stack' && sq.door === d ? sq.plan : '';
  const C = S.fd && S.fd.cargo, c = (id, s, no, on, k = id) => ({ id, n: CMD[k][0], s: s || CMD[k][1], no, on }), bo = C && C.orderInfo(k);
  const W = [c('rally', '', no, sq.mode === 'follow'), c('move', '', no || (G.free(Math.floor(k.x), Math.floor(k.z)) ? '' : '갈 수 없는 곳')), c('open', '', nd, st === 'open'), c('bang', `${CMD.bang[1]} · ${S.teamBangs}개`, nd || (S.teamBangs > 0 ? '' : '섬광탄 없음'), st === 'bang'), c('hold', '', no, sq.mode === 'hold'), c('breach', `${CMD.breach[1]} · 폭약 ${S.charges}개`, nd || (d && d.open ? '이미 열린 문' : S.charges > 0 ? '' : '문 폭약 없음'), st === 'breach'), c('stack', '', nd, st === 'stack'), c('fire', '', no, S.hf, S.hf ? 'free' : 'fire'), c('tech')];
  if (C && !C.callNo()) W.splice(5, 0, { id: 'sup', n: '보급 요청', sh: '보급', s: '드론이 상자를 내려놓는다' }); if (bo && !bo.no) W.splice(1, 0, { id: 'box', sh: '상자', ...bo }); return W; // 상자와 보급 칸은 쓸 수 있을 때만
}
function cEnd() { if (S) S.cK = null; if (wheel.on) { wheel.close(); if (S) S.tick.hud = 0; if (mouse.rx != null) { mouse.x = mouse.rx; mouse.y = mouse.ry; } } }
function cUp() {
  const k = S && S.cK, on = wheel.on, o = on ? wheel.close() : null; if (!k) return cEnd(); S.cK = null; if (on) { S.tick.hud = 0; mouse.x = mouse.rx; mouse.y = mouse.ry; } if (S.state !== 'play' || S.paused || S.player.down) return;
  if (!on) return squadMove(k.x, k.z); if (!o) return; if (o.no) { refuse(o.no); return; } if (o.id === 'box') return S.fd.cargo.order(k); if (o.id === 'sup') return S.fd.cargo.call(); if (o.id === 'tech') return S.tech.open(wheel.x, wheel.y, k); if (o.id === 'move') return squadMove(k.x, k.z); if (o.id === 'rally') return squadHold(false); if (o.id === 'hold') return squadHold(true);
  if (o.id === 'fire') { S.hf = !S.hf; gest(S.player, S.hf ? 'fist' : 'point'); sfx.confirm(); radio(S.player.call, S.hf ? '사격 중지! 응사만 허가한다.' : '교전 허가. 자유 사격.'); hud.banner('', S.hf ? '사격 중지 — 쏘는 적에게만 응사' : '자유 교전'); return; }
  S.ctxDoor = k.d; doorCmd({ stack: 1, open: 2, bang: 3, breach: 4 }[o.id]);
}
function squadHold(on) { const p = S.player, sq = S.squad; if (on === undefined) on = sq.mode !== 'hold'; cancelExec(sq); if (!on) { S.squad = { mode: 'follow', lastRoom: G.roomAt(p.x, p.z) }; gest(p, 'rally'); command('rally'); } else { S.squad = { mode: 'hold' }; for (const m of S.mates) { m.goal = { x: m.x, z: m.z }; m.fast = false; m.tst = null; } TAC.secure(p, p.ang); gest(p, 'fist'); command('hold'); } }
function squadMove(x, z) { const p = S.player, cx = Math.floor(x), cz = Math.floor(z); if (G.free(cx, cz)) { cancelExec(S.squad); const sp = freeCellsNear(cx, cz, 7, false); S.squad = { mode: 'hold' }; liveMates().forEach((m, i) => { const s = sp[i] || sp[0]; m.goal = { x: s.x + 0.5, z: s.z + 0.5 }; m.fast = false; m.tst = null; }); { const c = { x: cx + 0.5, z: cz + 0.5 }, rm = G.roomAt(c.x, c.z); if (!rm || rm.cleared || rm.corridor) TAC.secure(c, Math.atan2(c.x - p.x, c.z - p.z), 3); } gest(p, 'point'); command('move'); } else refuse('갈 수 없는 지점'); }function nearest(list, from, max) { let b = null, bd = max; for (const t of list) { const d = dist(t, from); if (d < bd) { bd = d; b = t; } } return b; }
// F 를 먼저 쓰는 것이 곁에 있으면 넘기 표시를 띄우지 않는다
function fBusy() {
  const p = S.player, d = S.ctxDoor, n = (o, r) => Math.abs(o.x - p.x) < r && Math.abs(o.z - p.z) < r && dist(o, p) < r; if (d && dist(p, { x: d.x + 0.5, z: d.z + 0.5 }) < 2.8) return true; if (wheel.on || S.eod || S.hold || p.th != null || p.swT > 0 || p.heal || (S.tech && (S.tech.ctl || S.tech.pick || S.tech.can()))) return true;
  if (S.reds.some((e) => e.alive && e.state === 'surrender' && !e.cuffed && n(e, 1.7)) || S.civs.some((c) => c.alive && !c.cuffed && n(c, 1.7)) || (S.medkits > 0 && S.mates.some((m) => m.down && n(m, 1.7)))) return true; const b = S.obj.bomb; if ((b && !b.done && b.mesh.visible && n(b, 1.6)) || S.obj.intel.some((i) => !i.got && i.mesh.visible && n(i, 1.6)) || S.sup.some((i) => !i.got && i.mesh.visible && n(i, 1.5))) return true;
  const F = S.fd; return !!(F ? F.open || F.hq || F.near(1.6).length || F.station() || F.talkTo() : S.z && S.z.items.some((i) => !i.got && i.mesh.visible && n(i, 1.8)));
}
// 지금 F 를 누르면 일어날 일 하나. interact 와 같은 순서로 본다. 표식과 문 줄이 이것만 따른다. x 가 있으면 그 자리 이름표에, 없으면 아래 칩에 보인다
function fTarget() {
  const p = S.player; if (p.down || p.act || p.heal || p.vl || S.eod || S.cine || S.hold) return { k: 'busy' };
  const at = (u, k, n, c, y = 1.5) => ({ k, u, x: u.x, z: u.z, n, c, y }), v = S.vt && S.vt.near;
  const t = nearest(S.reds.filter((e) => e.alive && e.state === 'surrender' && !e.cuffed).concat(S.civs.filter((c) => c.alive && !c.cuffed)), p, 1.7); if (t) return t.act ? { k: 'busy' } : at(t, 'cuff', t.team === 'civ' ? '결박 풀기' : '체포', t.team === 'civ' ? '#6fb7ff' : '#d9c15a');
  const z = S.z && S.z.what(); if (z && z.k === 'van' && S.z.phase === 'board') return z;
  const m = nearest(S.mates.filter((q) => q.down), p, 1.7); if (m && S.blues.some((b) => b.act && b.act.kind === 'aid' && b.act.t === m)) return z || { k: 'busy' }; if (m && S.medkits > 0) return at(m, 'aid', '응급 처치', '#f0705f'); if (z) return z;
  const b = S.obj.bomb; if (b && !b.done && b.mesh.visible && dist(b, p) < 1.6) return b.defusing ? { k: 'busy' } : at(b, 'bomb', '폭발물 해체', '', 0.7);
  const i = nearest(S.obj.intel.filter((q) => !q.got && q.mesh.visible), p, 1.6); if (i) return at(i, 'intel', '증거물 챙기기', '', 0.7);
  const e = S.tech && S.tech.what(); if (e) return e; const f = S.fd ? S.fd.what() : null; if (f) return f;
  const su = nearest(S.sup.filter((q) => !q.got && q.mesh.visible), p, 1.5); if (su) return { ...at(su, 'sup', '', '', 0.45), keep: 1 };
  const d = S.ctxDoor; if (d && dist(p, { x: d.x + 0.5, z: d.z + 0.5 }) < 2.8) return { k: 'door', n: d.open ? '문 닫기' : d.locked ? '잠긴 문' : '문 열기', lk: d.locked && !d.open };
  return v ? { k: 'chip', n: v.win ? '창문 넘기' : '넘기' } : null;
}
function interact() {
  const p = S.player;
  const t = nearest(S.reds.filter((e) => e.alive && e.state === 'surrender' && !e.cuffed).concat(S.civs.filter((c) => c.alive && !c.cuffed)), p, 1.7);
  if (t) { if (!t.act) startAct(p, t, t.team === 'civ' ? 'free' : 'cuff'); return; }
  if (S.z && S.z.phase === 'board' && S.z.use()) return; // 시동이 걸렸으면 쓰러진 대원 옆이라도 탑승이 먼저
  const m = nearest(S.mates.filter((m) => m.down), p, 1.7);
  if (m && S.medkits > 0) { startAct(p, m, 'aid'); return; }
  if (S.z && S.z.use()) return;
  const bm = S.obj.bomb; if (bm && !bm.done && bm.mesh.visible && dist(bm, p) < 1.6) { if (window.__bot && !window.__eod) { if (!bm.defusing) { bm.defusing = true; bm.prog = 0; radio(p.call, '폭발물 발견. 해체 시작.'); } } else if (!S.eod) openBomb(bm); return; }
  const it = nearest(S.obj.intel.filter((i) => !i.got && i.mesh.visible), p, 1.6);
  if (it) { it.got = true; it.mesh.visible = false; it.mesh.userData.gone = true; S.stats.intel = (S.stats.intel || 0) + 1; sfx.pick({ k: 'crate', nm: '증거 상자' }); radio(p.call, '증거물 확보.'); return; }
  if (S.tech && S.tech.use()) return; if (S.fd && S.fd.use()) return;
  const su = nearest(S.sup.filter((i) => !i.got && i.mesh.visible), p, 1.5); if (su) { takeSup(su); return; }
  const d = S.ctxDoor; if (d && dist(p, { x: d.x + 0.5, z: d.z + 0.5 }) < 2.8) { if (d.locked && !d.open) { sfx.locked(); radio(p.call, '도어 잠김. 브리칭 필요.'); } else { gest(p, 'push'); toggleDoor(d); } } else if (S.vt.use()) return; else if (m) hud.banner('', '구급 키트 없음');
}
function shout() {
  const p = S.player; if (S.time - (p.shoutT || -9) < 1.2) return; p.shoutT = S.time; if (S.z) S.z.noise(p.x, p.z, S.mission.world ? 14 : 26); if (S.z && !S.reds.some((e) => !e.zed && e.alive && dist(e, p) < 14)) { gest(p, 'rally'); sfx.shout(); hud.banner('', '소리쳐 무리를 끌어낸다'); return; } sfx.shout(); hud.banner('', '"움직이지 마! 무기 버려!"'); p.fireCd = Math.max(p.fireCd, 0.15);
  for (const e of S.reds) { if (e.zed || !e.alive || e.state === 'surrender') continue; const d = dist(e, p); if (d < (p.sk.cow ? 14 : 10) && G.los(p.x, p.z, e.x, e.z)) { if (!trySurrender(e, 0.15 + (p.role === '팀 리더' ? 0.1 : 0) + (p.sk.cow ? 0.15 : 0)) && e.state === 'idle') { e.state = 'alert'; e.lkx = p.x; e.lkz = p.z; } } }
}
const isFrag = () => !!S.z && (!S.fd || S.fd.frag()); // 도시에서는 섬광탄과 수류탄을 골라 던진다
const THROW_MAX = 12;
function throwAim(p) { // 마우스 자리로 던진다. 너무 멀거나 벽에 막히면 그 앞에 떨어진다
  let dx = S.aim.x - p.x, dz = S.aim.z - p.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
  const want = Math.min(l, THROW_MAX),
  d = Math.max(0.2, Math.min(want, G.ray(p.x, p.z, dx, dz, want + 0.5) - 0.35));
  return { k: d / THROW_MAX, d, want, tx: p.x + dx * d, tz: p.z + dz * d };
}
function updateThrow(dt) {
  const p = S.player, T = S.thr; if (p.th != null) { const t0 = p.th; if (p.th < 1 || p.thGo) p.th = p.thGo ? p.th + dt / (p.th < 1 ? 0.2 : 0.4) : Math.min(1, p.th + dt / 0.42); if (t0 < 0.4 && p.th >= 0.4) sfx.foley('pin', null, 0.5); if (p.down) p.th = null; else if (p.thGo && p.th >= 1.27) { const g = p.thGo; if (!g.done) { g.done = true; S.bangs.push({ fx: p.x + Math.sin(p.ang) * 0.35, fz: p.z + Math.cos(p.ang) * 0.35, y0: 1.7, tx: g.tx, tz: g.tz, t: 0, m: bangMesh(), frag: !!g.frag }); sfx.fx('throw'); } if (p.th >= 2) { p.th = null; p.thGo = null; } } }
  if (p.gCh == null || p.down) { p.gCh = null; if (T.line.visible) T.line.visible = T.ring.visible = false; return; }
  const held = keys[p.gK || 'KeyG']; if (held) p.gCh += dt;
  const a = throwAim(p), pos = T.line.geometry.attributes.position, n = pos.count;
  for (let i = 0; i < n; i++) { const f = i / (n - 1); pos.setXYZ(i, p.x + (a.tx - p.x) * f, 1.2 + Math.sin(f * PI) * 0.8 - f * 1.1, p.z + (a.tz - p.z) * f); }
  pos.needsUpdate = true; T.line.visible = T.ring.visible = true; T.ring.position.set(a.tx, 0.05, a.tz); T.ring.material.opacity = 0.22 + 0.2 * a.k;
  if (!held) { const frag = isFrag(); p.gCh = null; T.line.visible = T.ring.visible = false; S.bangCount--; if (p.th == null) p.th = 0; p.thGo = { tx: a.tx, tz: a.tz, frag }; p.fireCd = Math.max(p.fireCd, 0.6); radio(p.call, frag ? '수류탄 투척!' : '플래시 아웃!'); }
}
// 문턱에서 당겨 넣기: 열린 문 쪽으로 걷다 문틀에 막히면, 걷는 속도 안에서 문 가운데로 옮긴다. 플레이어만
function doorPull(p, dt) {
  const sp = Math.hypot(p.vx, p.vz); if (sp < 0.3) return false;
  for (const d of G.doors) {
    if (!d.open && !d.gone) continue; const cx = d.x + 0.5 - p.x, cz = d.z + 0.5 - p.z; if (Math.abs(cx) > 1.5 || Math.abs(cz) > 1.5) continue;
    const f = d.ns ? cz : cx, o = d.ns ? cx : cz, vf = d.ns ? p.vz : p.vx, vo = d.ns ? p.vx : p.vz, s = Math.sign(vf), ao = Math.abs(o); if (ao > 0.5 || ao < 0.01 || f * s < 0 || Math.abs(vf) < Math.abs(vo) * (vo * o < 0 ? 1.6 : 0.7)) continue;
    const st = vf * dt; if (!G.circleBlocked(d.ns ? p.x : p.x + st, d.ns ? p.z + st : p.z, p.r)) continue;
    const q = Math.sign(o) * Math.min(ao, sp * dt); move(p, d.ns ? q : 0, d.ns ? 0 : q); return true;
  }
  return false;
}
function updatePlayer(dt) {
  const p = S.player; updateThrow(dt); if (p.down) return; if (p.vl || p.act || (S.tech && S.tech.ctl)) { p.vx = p.vz = 0; p.moving = false; p.sprint = false; if (p.act) p.pr = false; p.still += dt; return; }
  let kx = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0), kz = (keys.KeyS ? 1 : 0) - (keys.KeyW ? 1 : 0), cy = Math.cos(cam.y), sy = Math.sin(cam.y), mx = kx * cy + kz * sy, mz = kz * cy - kx * sy, l = Math.hypot(mx, mz); // 이동은 화면 기준
  let ak = 1; if (keys.mv) { mx = keys.mv[0]; mz = keys.mv[1]; l = Math.hypot(mx, mz); ak = Math.min(1, l); if (l < 0.05) l = 0; } // 아날로그 입력(패드·자동 플레이): 기울인 만큼 천천히
  p.sprint = !!(keys.ShiftLeft || keys.ShiftRight) && l > 0 && !p.heal;
  if (p.sprint && p.cr) p.cr = p.pr = false; if (S.spK && !S.spK.off && performance.now() - S.spK.t > 300) { S.spK.off = 1; if (!p.sprint && p.th == null) { p.cr = p.pr = true; sfx.kit('kneel', 0.7); } } if (p.pr && (!p.cr || p.th != null)) p.pr = false; { const c = coverNear(p); p.cvA = c; if (c != null && !p.cr && !S.crTip && S.time - (p.hurtT ?? -9) < 1) { S.crTip = 1; hud.hint('Space 앉기 — 가구 뒤에 앉으면 적의 시야와 탄을 막습니다'); } }
  const sp = (p.sprint ? 4.5 : p.pr ? 0.85 : p.cr ? 1.65 : 2.9) * p.speedMul * (p.heal ? 0.5 : 1) * (p.stun > 0 ? 0.5 : 1) * ak;
  { const fc = l > 0 && !p.sprint ? (mx * Math.sin(p.ang) + mz * Math.cos(p.ang)) / l : 1, dk = 0.9 + 0.1 * fc - (fc < 0 ? -fc * 0.02 : 0), tvx = l > 0 ? (mx / l) * sp * dk : 0, tvz = l > 0 ? (mz / l) * sp * dk : 0, // 옆걸음 -10%, 뒷걸음 -20%
      ax = tvx - (p.vx || 0), az = tvz - (p.vz || 0), al = Math.hypot(ax, az), mxa = (l > 0 ? 48 : 34) * dt; // 짧은 관성: 조작은 즉각 반응, 출발·정지만 살짝 부드럽게
    if (al <= mxa) { p.vx = tvx; p.vz = tvz; } else { p.vx = (p.vx || 0) + (ax / al) * mxa; p.vz = (p.vz || 0) + (az / al) * mxa; } }
  if (l === 0 && Math.hypot(p.vx, p.vz) > 0.05) move(p, p.vx * dt, p.vz * dt);
  if (l > 0) { if (!doorPull(p, dt)) move(p, p.vx * dt, p.vz * dt); p.moving = true; p.walk += sp * dt * 2.4; p.still = 0; if ((p.stepT = (p.stepT || 0) - sp * dt) <= 0) { p.stepT = p.sprint ? 1.25 : 0.8; if (!p.mesh.userData.rig) footfall(p, sp); } } else { p.moving = false; p.still += dt; }
  turnTo(p, Math.atan2(S.aim.x - p.x, S.aim.z - p.z), 26, dt); // 조준 방향으로 몸을 돌리는 데 시간이 걸린다
  if (mouse.down && !S.eod && !p.sprint) { if (p.w.auto || !p.trig) shoot(p, p.ang); p.trig = true; } else if (!mouse.down) p.trig = false;
  const last = S.trail[S.trail.length - 1];
  if (!last || Math.hypot(last.x - p.x, last.z - p.z) > 0.4) { S.trail.push({ x: p.x, z: p.z }); if (S.trail.length > 60) S.trail.shift(); }
}

// ───────────────────────── 분대 AI ─────────────────────────
const TAC = makeTactics({ S: () => S, G: () => G, live: () => liveMates(), trail: (d) => trailPoint(d), say: (u, k) => { const L = { cover: ['엄호한다! 정비해!', 9], move: ['이동!', 7], set: ['구역 경계 완료.', 25] }[k], t = S.sayT || (S.sayT = {}); if (S.time - (t[k] ?? -99) > L[1]) { t[k] = S.time; radio(u.call, L[0]); } } });
const liveMates = () => S.mates.filter((m) => !m.down && !m.fly && !m.gdk && !m.cg && !m.cgo);
const callOf = (i) => { const l = liveMates(); return (l[i] || l[0] || S.player).call; }; // 생존 대원 기준 무전 화자
function trailPoint(dd) {
  const t = S.trail; let acc = 0, px = S.player.x, pz = S.player.z;
  for (let i = t.length - 1; i >= 0; i--) { const q = t[i], l = Math.hypot(q.x - px, q.z - pz); if (l > 0 && acc + l >= dd) { const f = (dd - acc) / l; return { x: px + (q.x - px) * f, z: pz + (q.z - pz) * f, dx: (px - q.x) / l, dz: (pz - q.z) / l }; } acc += l; px = q.x; pz = q.z; }
  return null;
}
function doorSides(d, ref) {
  const near = d.ns ? { x: d.x, z: ref.z < d.z + 0.5 ? d.z - 1 : d.z + 1 } : { x: ref.x < d.x + 0.5 ? d.x - 1 : d.x + 1, z: d.z };
  const far = d.ns ? { x: d.x, z: 2 * d.z - near.z } : { x: 2 * d.x - near.x, z: d.z };
  return { near, far, farRoom: G.roomAt(far.x + 0.5, far.z + 0.5), nearRoom: G.roomAt(near.x + 0.5, near.z + 0.5) };
}
// 문 옆 벽에 붙는 스택 위치 (문 정면 = 죽음의 깔때기는 피한다)
function stackSpots(d, near, n) {
  const fr = d.ns ? G.roomAt(d.x + 0.5, 2 * d.z - near.z + 0.5) : G.roomAt(2 * d.x - near.x + 0.5, d.z + 0.5), kc = S.tech && S.tech.where(fr), cells = freeCellsNear(near.x, near.z, 24, true).filter((c) => G.roomAt(c.x + 0.5, c.z + 0.5) === G.roomAt(near.x + 0.5, near.z + 0.5));
  const sc = (c) => { const along = d.ns ? Math.abs(c.z - d.z) : Math.abs(c.x - d.x), lat = d.ns ? Math.abs(c.x - d.x) : Math.abs(c.z - d.z), ks = kc ? (d.ns ? kc.x - d.x - 0.5 : kc.z - d.z - 0.5) : 0; return (lat === 0 ? 50 : 0) + (along - 1) * 6 + lat + (Math.abs(ks) > 0.8 && Math.sign(d.ns ? c.x - d.x : c.z - d.z) === Math.sign(ks) ? 1.6 : 0); };
  return cells.sort((a, b) => sc(a) - sc(b)).slice(0, n).map((c) => ({ x: c.x + 0.5, z: c.z + 0.5 }));
}
// 벽을 따라 한 줄로 바짝 선다. 셋부터는 한 명이 문 건너편에서 문을 연다. 벽이 짧거나 막히면 남은 사람은 가까운 칸
function stackLine(d, sd, ms) {
  const nx = sd.near.x - d.x, nz = sd.near.z - d.z, cx = d.x + 0.5, cz = d.z + 0.5, lx = Math.abs(nz), lz = Math.abs(nx), p = S.player, n = ms.length, kc = S.tech && S.tech.where(sd.farRoom), ks = kc ? (kc.x - cx) * lx + (kc.z - cz) * lz : 0, nr = sd.nearRoom;
  const side = (s) => { const L = []; for (let i = 0, a = 0.94; i < 9 && L.length < n; i++, a += 0.68) { const x = cx + nx * 0.87 + lx * a * s, z = cz + nz * 0.87 + lz * a * s; if (G.circleBlocked(x, z, 0.3) || G.roomAt(x, z) !== nr) break; if (Math.hypot(x - p.x, z - p.z) > 0.6) L.push({ x, z }); else if (L.length) break; } return L; }; // 내가 줄 가운데 서 있으면 거기서 끊고 반대쪽을 쓴다
  const A = [1, -1].map((s) => { const L = side(s), q = L[0]; let c = Math.max(0, n - (n > 2 ? 1 : 0) - L.length) * 5 + (Math.abs(ks) > 0.8 && Math.sign(ks) === s ? 1.6 : 0); if (q) for (const m of ms) c += Math.hypot(m.x - q.x, m.z - q.z) * 0.5; return { L, c }; }).sort((a, b) => a.c - b.c);
  const op = n > 2 && A[1].L.length ? A[1].L[0] : null, out = A[0].L.slice(0, n - (op ? 1 : 0)); if (op) op.op = 1; for (const q of A[1].L) if (out.length + (op ? 1 : 0) < n && q !== op) out.push(q); out.forEach((q, i) => (q.i = i)); if (op) out.push(op);
  if (out.length < n) for (const q of stackSpots(d, sd.near, 24).filter((q) => Math.abs((q.x - cx) * lx + (q.z - cz) * lz) > 0.8).map((q) => ({ ...q, k: Math.min(...out.map((o) => Math.hypot(o.x - q.x, o.z - q.z)), 9) + Math.min(...ms.map((m) => Math.hypot(m.x - q.x, m.z - q.z) + (G.walkLine(m.x, m.z, q.x, q.z) ? 0 : 1.5))) * 0.7 })).sort((a, b) => a.k - b.k)) if (out.length < n && !out.some((o) => Math.hypot(o.x - q.x, o.z - q.z) < 0.66) && Math.hypot(q.x - p.x, q.z - p.z) > 0.6) out.push({ ...q, i: out.length });
  return out;
}
function assignSpots(ms, sp) { // 서로 엇갈려 걷지 않게, 가장 늦는 사람이 빨리 닿게 나눈다
  let best = null, bc = 1e9; const cur = [], used = new Set(), go = (k, sum, mx) => { if (mx * 1.5 + sum >= bc + 1) return; if (k === ms.length || k === sp.length) { const c = mx * 1.5 + sum; if (c < bc) { bc = c; best = cur.slice(); } return; } for (let i = 0; i < sp.length; i++) { if (used.has(i)) continue; const q = sp[i], m = ms[k], l = Math.hypot(q.x - m.x, q.z - m.z), b = (q.op && m.role === '브리처' ? -0.9 : 0) + (q.i === 0 && m.role === '포인트맨' ? -0.6 : 0); used.add(i); cur[k] = i; go(k + 1, sum + l * 0.6 + b, Math.max(mx, l)); used.delete(i); } };
  go(0, 0, 0); return best || [];
}
function orderDoor(d, plan, auto) {
  const p = S.player, sd = doorSides(d, p), ms = liveMates(), spots = stackLine(d, sd, ms);
  cancelExec(S.squad); S.squad = { mode: 'stack', door: d, plan, auto, t: 0, said: S.squad.mode === 'stack' && S.squad.door === d && !!S.squad.said, side: sd, lastRoom: S.squad.lastRoom };
  const cx = d.x + 0.5, cz = d.z + 0.5, nx = sd.near.x - d.x, nz = sd.near.z - d.z, as = assignSpots(ms, spots), sl = spots.map(() => null);
  ms.forEach((m, k) => { m.sec = null; m.tst = null; m.look = false; m.fast = false; const q = spots[as[k]]; if (!q) return; sl[as[k]] = m; m.goal = { x: q.x, z: q.z }; m.faceAng = Math.atan2(cx - q.x, cz - q.z); });
  const line = spots.map((q, i) => (q.op ? null : sl[i])).filter(Boolean), over = sl[spots.findIndex((q) => q.op)] || null, br = over || line.slice(0, 2).find((m) => m.role === '브리처') || line[1] || line[0], rest = line.filter((m) => m !== br);
  S.squad.line = line; S.squad.R = { opener: br, point: over ? line[0] : rest[0] || br, thrower: (over ? line[1] : rest[1] || rest[0]) || br };
  for (let i = 1; i < line.length; i++) line[i].faceAng = Math.atan2(line[i - 1].goal.x - line[i].goal.x, line[i - 1].goal.z - line[i].goal.z); // 뒤쪽은 앞사람 어깨 너머를 본다
  if (line.length > 1 && plan === 'stack') { const m = line[line.length - 1]; m.faceAng = Math.atan2(m.goal.x - cx + nx * 0.9, m.goal.z - cz + nz * 0.9); } // 줄 맨 끝은 신호를 줄 때까지 뒤를 본다
  if (!auto) gest(p, 'point');
}
// 작전 명령: 대장이 외치고 → 대원이 복창하고 → 표시줄에 진행 단계가 뜬다
const ORD = { stack: [CMD.stack[0], ['이동', '스택 완료'], '스택 업! 문에 붙어!', '카피. 스택 업.'], open: [CMD.open[0], ['이동', '개방', '돌입', '확보'], '문 열고 소탕!', '카피. 문 앞으로.'], bang: [CMD.bang[0], ['이동', '투척', '돌입', '확보'], '뱅 앤 클리어!', '카피. 섬광탄 준비.'], breach: [CMD.breach[0], ['이동', '설치', '기폭', '돌입', '확보'], '브리처 업! 문 폭파!', '카피. 브리처 이동.'],
  go: ['돌입', ['돌입', '확보'], '돌입! 저 방 소탕!', null], hold: [CMD.hold[0], ['경계 중'], '현 위치 고수! 섹터 경계!', '카피. 대기.'], move: [CMD.move[0], ['이동', '도착'], '저 지점으로 이동!', '카피. 이동 중.'], rally: [CMD.rally[0], ['합류', '완료'], '집결! 내 뒤로 붙어!', '카피. 뒤따른다.'] };
function command(k, who) {
  const c = ORD[k], s0 = S; S.ord = { k, n: c[0], st: c[1], cur: 0, t: S.time, sq: S.squad, room: S.squad.mode === 'entry' ? S.squad.room : null }; sfx.confirm(); radio(S.player.call, c[2]);
  if (c[3] && liveMates().length) { const o = S.ord; setTimeout(() => { if (S === s0 && S.ord === o && S.state === 'play') radio(callOf(who || 0), c[3]); }, 650); }
}
function refuse(why, msg, who) { sfx.fx('err'); S.ord = { bad: why, t: S.time }; if (msg) radio(who || callOf(0), msg); }
function orderHud() { // 지금 명령이 어느 단계인지 판정
  const o = S.ord, sq = S.squad, ms = liveMates(); if (!o) return null; const near = ms.filter((m) => m.goal && Math.hypot(m.x - m.goal.x, m.z - m.goal.z) < 0.55).length, cnt = ` ${near}/${ms.length}`;
  if (o.bad) { if (S.time - o.t > 2.8) S.ord = null; return { bad: o.bad }; }
  if (o.end) { if (S.time - o.end > 2.4) { S.ord = null; return null; } return { n: o.n, st: o.st, cur: o.st.length, done: true }; }
  let cur = o.cur, sub = ''; const last = o.st.length - 1;
  if (!ms.length) { S.ord = { bad: '움직일 대원 없음', t: S.time }; return { bad: '움직일 대원 없음' }; }
  if (o.k === 'hold') { if (sq !== o.sq) { S.ord = null; return null; } return { n: o.n, st: o.st, cur: 0 }; }
  if (o.k === 'move' || o.k === 'rally') { if (sq !== o.sq && o.k === 'move') { S.ord = null; return null; } const ok = o.k === 'move' ? near === ms.length : ms.every((m) => dist(m, S.player) < 4.5); if (ok && S.time - o.t > 0.8) o.end = S.time; sub = o.k === 'move' ? cnt : ''; }
  else if (sq.mode === 'stack' && sq === o.sq) { if (o.k !== sq.plan && sq.plan === 'stack') { S.ord = { bad: '잠긴 문 — 4번 브리칭 필요', t: S.time }; return { bad: S.ord.bad }; }
    if (sq.ex == null) { cur = 0; sub = cnt; if (o.k === 'stack' && sq.said) { return { n: o.n, st: o.st, cur: 1, wait: '1~4번으로 다음 명령' }; } } else cur = o.k === 'breach' && sq.back ? 2 : 1; }
  else if (sq.mode === 'entry') { if (o.k === 'stack') { S.ord = null; return null; } o.room = sq.room; cur = last - 1; }
  else if (o.room) { if (o.room.cleared) { o.end = S.time; cur = last + 1; } else { S.ord = null; return null; } }
  else if (o.k === 'stack') { S.ord = null; return null; } else if (cur >= 1) { o.end = S.time; cur = last + 1; } else { S.ord = { bad: '명령 취소 — 대장이 문에서 멀어짐', t: S.time }; return { bad: S.ord.bad }; }
  o.cur = cur; return { n: o.n, st: o.st, cur, sub, done: !!o.end };
}
function goalMarks() { // 각 대원이 맡은 자리를 바닥에 표시, 도착하면 사라진다
  if (!S.gm) { const g = new THREE.RingGeometry(0.17, 0.23, 28).rotateX(-PI / 2); S.gm = [0, 1, 2, 3, 4, 5, 6].map(() => { const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xe0a84a, transparent: true, opacity: 0, depthWrite: false })); m.position.y = 0.045; m.renderOrder = 3; m.visible = false; scene.add(m); return m; }); }
  const on = S.ord && !S.ord.bad && !S.ord.end && S.ord.k !== 'rally' && S.squad.mode !== 'follow', ms = liveMates();
  S.gm.forEach((r, i) => { const m = ms[i], g = on && m && m.goal, d = g ? Math.hypot(m.x - g.x, m.z - g.z) : 0, want = g && d > 0.35 ? 0.75 : 0; r.material.opacity += (want - r.material.opacity) * 0.35; r.visible = r.material.opacity > 0.02; if (g && want) r.position.set(g.x, 0.045, g.z); });
}
function doorCmd(n) {
  if (S.z && S.z.offer && n >= 1 && n <= 3) { S.z.choose(n - 1); return; }
  if (!liveMates().length) { // 대원 전멸 시 리더 단독: 잠긴 문은 4번으로 직접 차지 설치
    const d0 = S.ctxDoor; if (n === 4 && d0 && !d0.gone && !d0.open && S.charges > 0 && !S.solo) { S.charges--; S.solo = { d: d0, t: 3 }; radio(S.player.call, '차지 설치. 파이어 인 더 홀!'); hud.banner('', '단독 브리칭 — 3초 후 기폭, 문에서 물러나라'); }
    else hud.banner('', n === 4 && S.charges <= 0 ? '차지 소진' : '가용 대원 없음 — F: 직접 개방 · 4: 단독 브리칭'); return; }
  const d = S.ctxDoor; if (n < 1 || n > 5 || (d && d.home)) return; if (d && d.gone && d.brT > S.time && n < 5) { d.brT = 0; startEntry(doorSides(d, S.player).farRoom, d, 0.15); if (S.squad.mode === 'entry') { gest(S.player, 'point'); command('go'); } return; } if (!d || d.gone) { refuse('가까운 문이 없음 — 문 앞에서 명령', '불가. 문이 없다.'); return; }
  if (n === 5) { mirror(d); return; }
  const plan = ['stack', 'open', 'bang', 'breach'][n - 1];
  if (d.open && plan !== 'stack' && !(plan === 'bang' && S.teamBangs > 0)) { startEntry(doorSides(d, S.player).farRoom, d, 0.45); if (S.squad.mode !== 'entry') { refuse('복도 쪽 — 소탕할 방이 아님'); return; } gest(S.player, 'point'); command('go'); return; }
  if (plan === 'breach' && S.charges <= 0) { refuse('브리칭 차지 소진', '차지 소진.', callOf(1)); return; }
  const noBang = plan === 'bang' && S.teamBangs <= 0, pl = noBang ? 'open' : plan; orderDoor(d, pl, false); if (S.squad.mode !== 'stack' || S.squad.door !== d) { refuse('이 문에는 스택할 자리가 없음'); return; }
  command(pl, pl === 'breach' ? Math.max(0, liveMates().indexOf(S.squad.R.opener)) : pl === 'bang' ? Math.max(0, liveMates().indexOf(S.squad.R.thrower)) : 0); if (noBang) { S.ord.n = `${CMD.open[0]} (섬광탄 없음)`; radio(callOf(0), '섬광탄 소진. 개방 진입으로 전환.'); }
}
function mirror(d) { // 문 밑 미러: 반대편 방을 5초간 확인
  if (d.open) { refuse('열린 문은 미러가 필요 없음'); return; } const sd = doorSides(d, S.player), r = sd.farRoom; if (!r) return;
  let ne = 0, nh = 0; for (const u of S.units) { if (u.team === 'blue' || !u.alive || G.roomAt(u.x, u.z) !== r) continue; u.spot = S.time + 5; if (u.team === 'red' && u.state !== 'surrender') ne++; else if (u.team === 'civ') nh++; }
  r.peek = S.time + 5; if (!r.revealed) { if (r.top) r.top.visible = false; r.fog.material.opacity = 0.45; if (r.props) for (const m of r.props) m.visible = true; }
  sfx.fx('mirror'); radio(S.player.call, `미러 확인 — 탱고 ${ne}명${nh ? ', 인질 ' + nh + '명' : ''}.`, 'mirror');
}
// 진입조 역할: 포인트(문을 겨누는 1번) · 투척(포인트 뒤) · 개방(문 옆). 쓰러진 역할은 남은 대원이 대신한다
const roleOf = (sq, k) => { const ms = liveMates(), u = sq.R && sq.R[k]; return u && ms.includes(u) ? u : ms[Math.min(ms.length - 1, { point: 0, thrower: 1, opener: 2 }[k])] || null; };
const braceAll = (d, t, skip) => { for (const m of liveMates()) if (m !== skip) { m.brace = S.time + t; } S.pBrace = S.time + t; };
function chargeMesh(d, sd) { // 문에 붙이는 도폭선 스트립 + 기폭기
  const g = new THREE.Group(), k = (w, h, dd, c, x, y, e) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, dd), new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, emissive: e || 0, emissiveIntensity: e ? 2 : 0 })); m.position.set(x, y, 0); g.add(m); };
  k(0.05, 1.5, 0.03, 0x2b2d24, 0, 1.0); k(0.34, 0.05, 0.03, 0x2b2d24, 0.12, 1.7); k(0.34, 0.05, 0.03, 0x2b2d24, 0.12, 0.35); k(0.12, 0.09, 0.05, 0x16181a, 0.02, 1.12); k(0.015, 0.015, 0.06, 0xff2211, 0.05, 1.13, 0xff2211);
  const dx = sd.near.x - d.x, dz = sd.near.z - d.z; g.position.set(d.x + 0.5 + dx * 0.12, 0, d.z + 0.5 + dz * 0.12); g.rotation.y = Math.atan2(dx, dz); scene.add(g); return g;
}
function cancelExec(sq) { // 명령이 중간에 바뀌면 손에 든 섬광탄과 문에 붙인 폭약을 거둔다
  if (!sq || sq.ex == null) return; if (sq.ch) { scene.remove(sq.ch); sq.ch = null; }
  for (const m of S.mates) if (m.hold && m.th != null && !m.thGo) { m.hold = 0; m.th = null; }
}
function execDoor(sq, dt) { // 단계: 0 준비 신호 → 1 개방/설치 → 2 투척·대비 → 3 폭발 대기
  const d = sq.door, sd = sq.side, plan = sq.plan, ux = sd.far.x - d.x, uz = sd.far.z - d.z, was = sq.ex; sq.ex += dt; const at = (t) => was < t && sq.ex >= t;
  const op = roleOf(sq, 'opener'), th = roleOf(sq, 'thrower'), pt = roleOf(sq, 'point'); if (!op) { cancelExec(sq); S.squad = { mode: 'follow', lastRoom: sq.lastRoom }; return; }
  if (plan === 'breach') {
    if ((d.open || d.gone) && !sq.back) { cancelExec(sq); startEntry(sd.farRoom, d, 0.1, sq); return; }
    if (at(0.05)) { sq.home = op.goal; op.goal = { x: sd.near.x + 0.5 - ux * 0.05, z: sd.near.z + 0.5 - uz * 0.05 }; op.faceAng = Math.atan2(ux, uz); radio(op.call, '차지 설치 중.'); }
    if (sq.home && !sq.plant && (Math.hypot(op.x - op.goal.x, op.z - op.goal.z) < 0.35 || sq.ex > 2)) { sq.plant = sq.ex; gest(op, 'push'); }
    if (sq.plant && !sq.ch && sq.ex > sq.plant + 0.45) { sq.ch = chargeMesh(d, sd); sfx.fx('plant', { h: hear(op.x, op.z) }); }
    if (sq.plant && !sq.back && sq.ex > sq.plant + 0.75) { sq.back = sq.ex; op.goal = sq.home; op.fast = true; radio(op.call, '파이어 인 더 홀!'); braceAll(d, 1.75); sfx.fx('arming', { h: hear(op.x, op.z) }); }
    if (sq.back && sq.ex > sq.back + 1.15) { S.charges--; scene.remove(sq.ch); destroyDoor(d, true); startEntry(sd.farRoom, d, 0.32, sq); }
    return;
  }
  if (at(0.02)) { if (plan === 'bang') radio(th ? th.call : callOf(0), '뱅 준비 완료.'); }
  if (at(0.3)) { if (sq.kn2 && reach(op, sq.kn2)) touch(op, null, sq.kn2); else if (!sq.kn2) gest(op, 'push'); } if (at(0.42)) { if (plan === 'bang' && th) { th.th = 0; th.thGo = null; th.hold = 1; sfx.foley('pin', null, 0.5); } }
  if (at(0.62)) { if (sq.oh) { op.goal = sq.oh; sq.oh = null; } openDoor(d); if (plan !== 'bang') { sq.pie = 0; sq.hot = 0; radio((pt || op).call, '문턱에서 각 확인 중.'); } }
  if (sq.pie != null) { slicePie(sq, pt || op, dt); return; }
  if (plan === 'bang') {
    if (sq.ex >= 0.86 && !sq.thrown) { const bk = inFunnel(d, sd); if (bk && (sq.wait = (sq.wait || 0) + dt) < 3) { sq.ex = 0.86; if (!sq.wsaid) { sq.wsaid = 1; radio(th ? th.call : callOf(0), bk.isPlayer ? '리더, 문에서 비켜!' : '문 앞 비워!'); } if (!bk.isPlayer && bk !== th) bk.goal = { x: bk.x + (sd.near.x - d.x) * 0.6 + (d.ns ? Math.sign(bk.x - d.x - 0.5 || 1) : 0), z: bk.z + (sd.near.z - d.z) * 0.6 + (d.ns ? 0 : Math.sign(bk.z - d.z - 0.5 || 1)) }; if (bk !== th) return; } sq.thrown = true; }
    if (at(0.9)) { S.teamBangs--; if (th) { th.hold = 0; th.th = Math.max(1, th.th || 0); th.thGo = { done: true }; th.fireCd = 0.5; }
    }
    if (at(1.02)) { // 던지는 손에서 문턱을 지나 안쪽 바닥으로
      const spt = bangSpot(d, sd), L = 3.4, off = (S.time % 1 - 0.5) * 0.9, cx = d.x + 0.5, cz = d.z + 0.5, room = Math.max(0.5, Math.min(L, G.ray(cx, cz, ux, uz, L) - 0.4)), fx = th ? cx * 0.72 + th.x * 0.28 : cx, fz = th ? cz * 0.72 + th.z * 0.28 : cz;
      S.bangs.push({ fx, fz, y0: 1.45, tx: spt ? spt.x : cx + ux * room - uz * off, tz: spt ? spt.z : cz + uz * room + ux * off, t: 0, m: bangMesh(), on: () => { if (S.squad === sq) startEntry(sd.farRoom, d, 0.16, sq); } }); sfx.fx('throw', { h: hear(op.x, op.z) }); radio(th ? th.call : callOf(0), '뱅 아웃!');
    }
    if (at(1.3)) braceAll(d, 1.15);
    if (sq.ex > 4) startEntry(sd.farRoom, d, 0, sq);
  }
}
// 각 따기: 1번이 문 밖에서 문틀을 축으로 돌며 방 안을 조금씩 확인한다. 적이 보이면 들어가지 않고 그 자리에서 먼저 제압한다
function slicePie(sq, m, dt) {
  const d = sq.door, cx = d.x + 0.5, cz = d.z + 0.5, nx = sq.side.near.x - d.x, nz = sq.side.near.z - d.z, lx = -nz, lz = nx, s0 = sq.ps || (sq.ps = Math.sign((m.x - cx) * lx + (m.z - cz) * lz) || 1);
  if (m.target && m.target.alive && m.target.state !== 'surrender' && sq.hot < 3.2) { sq.hot += dt; m.goal = { x: m.x, z: m.z }; m.tst = '문턱 교전'; return; }
  const span = sq.R && sq.R.opener !== m && sq.line && !sq.line.includes(sq.R.opener) ? 1.5 : 1.97; sq.pie += dt / (rushed() ? 0.8 : 1.8 * span / 1.97); const a = (1.12 - span * Math.min(1, sq.pie)) * s0; m.fast = false; m.tst = '각 확인';
  for (const r of [1.45, 1.15, 0.9]) { const x = cx + nx * Math.cos(a) * r + lx * Math.sin(a) * r, z = cz + nz * Math.cos(a) * r + lz * Math.sin(a) * r; if (!G.circleBlocked(x, z, 0.3)) { m.goal = { x, z }; break; } }
  m.faceAng = Math.atan2(cx - nx * 0.4 - m.x, cz - nz * 0.4 - m.z);
  if (sq.pie >= 1.05) { m.tst = null; startEntry(sq.side.farRoom, d, 0.05, sq); }
}
function chemLight(d, side) { // 확보한 방 표시: 문 옆 바닥에 케미라이트를 던져 둔다
  const m = new THREE.Mesh(chemGeo, chemMat), nx = side.near.x - d.x, nz = side.near.z - d.z; m.position.set(d.x + 0.5 + nx * 0.72 - nz * 0.4, 0.02, d.z + 0.5 + nz * 0.72 + nx * 0.4); m.rotation.set(PI / 2, 0, rnd(0, 3)); scene.add(m); sfx.fx('snap', { h: hear(d.x + 0.5, d.z + 0.5) }); return m;
}
const chemGeo = new THREE.CapsuleGeometry(0.014, 0.13, 3, 8), chemMat = new THREE.MeshStandardMaterial({ color: 0x3f7a3a, emissive: 0x4fd04a, emissiveIntensity: 0.9, roughness: 0.4 });
// 문(문이 없으면 나)에서 방 안으로 걸어서 닿는 칸만. 가구 뒤에 막힌 구석을 맡으면 밖으로 돌아가려고 한다
function reachable(room, ref) {
  const cs = room.cells.filter((c) => G.t[c.x + c.z * G.W] === 0), key = (x, z) => x + z * G.W, all = new Set(room.cells.filter((c) => G.free(c.x, c.z)).map((c) => key(c.x, c.z))), rx = Math.floor(ref.x), rz = Math.floor(ref.z);
  let q = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => key(rx + a, rz + b)).filter((k) => all.has(k)); const got = new Set(q); while (q.length) { const n = []; for (const k of q) for (const o of [1, -1, G.W, -G.W]) if (all.has(k + o) && !got.has(k + o)) { got.add(k + o); n.push(k + o); } q = n; }
  const L = cs.filter((c) => got.has(key(c.x, c.z))); return L.length >= 3 ? L : cs;
}
function roomPods(room, ref, cs) {
  const res = [];
  for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { let b = null, bv = -1e9; for (const c of cs) { const v = sx * c.x + sz * c.z; if (v > bv) { bv = v; b = c; } } if (b && !res.includes(b)) res.push(b); }
  res.sort((a, b) => Math.hypot(a.x - ref.x, a.z - ref.z) - Math.hypot(b.x - ref.x, b.z - ref.z));
  // 지배점(points of domination): 1·2번은 문 쪽 벽의 가까운 두 모서리, 3·4번은 문 안쪽 1~2칸에서 좌우로 벌려 정지
  if (res.length >= 3 && cs.length >= 9) { let cx = 0, cz = 0; for (const c of cs) { cx += c.x; cz += c.z; } cx /= cs.length; cz /= cs.length;
    const dx = cx - ref.x, dz = cz - ref.z, l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l, near = res.slice(0, 2);
    for (const sd of [1, -1]) { const tx = ref.x + ux * 2.2 - uz * 1.3 * sd, tz = ref.z + uz * 2.2 + ux * 1.3 * sd; let b = null, bd = 1e9;
      for (const c of cs) { if (near.includes(c)) continue; const d = Math.hypot(c.x - tx, c.z - tz); if (d < bd) { bd = d; b = c; } } if (b) near.push(b); }
    res.length = 0; res.push(...near); }
  while (res.length < 6 && cs.length > 40) { let b = null, bd = 1.8; for (const c of cs) { let d = 99; for (const q of res) d = Math.min(d, Math.hypot(q.x - c.x, q.z - c.z)); if (d > bd) { bd = d; b = c; } } if (!b) break; res.push(b); } // 큰 방: 5·6번 자리
  return res.map((c) => ({ x: c.x + 0.5, z: c.z + 0.5 }));
}
const foesIn = (r) => S.reds.some((e) => e.alive && e.state !== 'surrender' && !e.cuffed && G.roomAt(e.x, e.z) === r);
// 방의 네 구석. 하나라도 총구가 훑지 않은 구석이 남아 있으면 남은 사람이 돌아보고, 그 자리에서 안 보이면 한 명이 보이는 데까지 간다
function roomCorners(cs) { const r = []; for (const [a, b] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { let k = null, bv = -1e9; for (const c of cs) { const v = a * c.x + b * c.z; if (v > bv) { bv = v; k = c; } } if (k && !r.some((q) => q.x === k.x + 0.5 && q.z === k.z + 0.5)) r.push({ x: k.x + 0.5, z: k.z + 0.5, s: 0 }); } return r; }
function lastCorners(sq, ms) {
  const L = sq.cs.filter((q) => !q.s); if (!L.length) return true; const see = (m, q) => G.los(m.x, m.z, q.x, q.z), ang = (m, q) => Math.abs(angDiff(Math.atan2(q.x - m.x, q.z - m.z), m.va ?? m.ang));
  for (const q of L) if (S.blues.some((m) => !m.down && !m.muz && (!m.isPlayer || G.roomAt(m.x, m.z) === sq.room) && see(m, q) && ang(m, q) < 0.4)) q.s = 1;
  const busy = new Set(); for (const q of L) { if (q.s) continue; const c = ms.filter((m) => !busy.has(m) && !m.target && !m.job && !m.rsec && (m.cor == null || m.swept >= 1)); let b = c.filter((m) => see(m, q)).sort((a, d) => ang(a, q) - ang(d, q))[0];
    if (b) { busy.add(b); b.faceAng = Math.atan2(q.x - b.x, q.z - b.z); b.tst = '사각 확인'; } else if (!q.tr && c.length && sq.t > 1) { q.tr = 1; b = c.sort((a, d) => dist(a, q) - dist(d, q))[0]; let bp = null, bd = 99; for (const k of sq.cells) { if (!G.free(k.x, k.z)) continue; const x = k.x + 0.5, z = k.z + 0.5, l = Math.hypot(x - b.x, z - b.z); if (l < bd && G.los(x, z, q.x, q.z)) { bd = l; bp = { x, z }; } } if (bp) { b.pod = bp; busy.add(b); } } }
  return false;
}
// 들어가는 쪽에서 본 좌우
const sideOf = (sq, m) => { const d = sq.door, r = sq.room, x = m.pod.x - (d ? d.x + 0.5 : r.cx), z = m.pod.z - (d ? d.z + 0.5 : r.cz); if (!d) return x > 0; return d.ns ? x * (r.cz < d.z ? 1 : -1) > 0 : z * (r.cx > d.x ? 1 : -1) > 0; };
function startEntry(room, door, delay, from) { if (door) door.pk = 0; if (S.squad !== from) cancelExec(S.squad);
  if (room && !room.corridor && (room.cleared || room.calm) && !foesIn(room)) { room.cleared = true; S.squad = { mode: 'follow', lastRoom: room }; for (const m of S.mates) { m.fast = false; m.pod = m.way = m.job = m.cor = null; } return; } // 이미 확보한 방: 조용히 따라 들어간다
  if (!room || room.corridor) { if (room) room.cleared = true; S.squad = { mode: 'follow', lastRoom: S.squad.lastRoom }; for (const m of S.mates) m.fast = false; return; }
  const ref = door ? { x: door.x, z: door.z } : { x: S.player.x, z: S.player.z }, cells = reachable(room, ref), pods = roomPods(room, ref, cells);
  S.squad = { mode: 'entry', room, door, t: -delay, lastRoom: room, cs: roomCorners(cells), cells };
  let ms = liveMates(); const seq = from && from.R ? ['point', 'thrower', 'opener'].map((k) => from.R[k]).filter((u) => ms.includes(u)) : []; if (seq.length) ms = [...new Set([...seq, ...ms])]; else if (door) ms.sort((a, b) => dist(a, ref) - dist(b, ref));
  if (door && pods.length > 1 && ms[0]) { // 1번은 서 있던 쪽의 반대편 구석(교차), 2번은 그 반대쪽(버튼훅)
    const lat = (q) => (door.ns ? q.x - door.x - 0.5 : q.z - door.z - 0.5), s0 = lat(ms[0]); if (lat(pods[0]) * lat(pods[1]) >= 0) { const o = pods.findIndex((q) => lat(q) * lat(pods[0]) < 0); if (o > 1) [pods[1], pods[o]] = [pods[o], pods[1]]; } if (Math.sign(lat(pods[0])) === Math.sign(s0) && Math.sign(lat(pods[1])) !== Math.sign(s0)) [pods[0], pods[1]] = [pods[1], pods[0]]; if (pods.length > 3 && Math.sign(lat(pods[2])) === Math.sign(lat(pods[1]))) [pods[2], pods[3]] = [pods[3], pods[2]]; } // 3번은 2번의 반대쪽, 4번은 3번의 반대쪽
  const gone = {}; ms.forEach((m, k) => { m.sec = null; m.tst = null; m.look = false; m.pod = pods[k] || pods[k % pods.length]; m.delay = k * 0.27; m.fast = true; m.brace = 0; m.hold = 0; m.rsec = null; m.swept = null; m.way = door ? [{ x: door.x + 0.5, z: door.z + 0.5 }] : null; m.cor = null; if (door) { const a = Math.atan2(m.pod.x - door.x - 0.5, m.pod.z - door.z - 0.5); m.cor = a; m.faceAng = a; } m.sweep = Math.atan2(room.cx - m.pod.x, room.cz - m.pod.z); if (!door) m.faceAng = m.sweep; });
  { const kc = door && S.tech && S.tech.where(room, 1); if (kc && ms[0]) { const dx = door.x + 0.5, dz = door.z + 0.5; kc.slice(0, 2).forEach((e, i) => { const m = ms.slice(0, 2).sort((a, b) => Math.hypot(a.pod.x - e.x, a.pod.z - e.z) - Math.hypot(b.pod.x - e.x, b.pod.z - e.z))[0]; if (m && !(i && m.kc)) { m.kc = 1; m.cor = m.faceAng = Math.atan2(e.x - dx, e.z - dz); } }); for (const m of ms) m.kc = 0; } } // 드론이 찾은 적이 있는 구석부터 겨눈다
  const inN = !door ? 9 : room.cells.length <= 20 ? 2 : room.cells.length <= 60 ? 4 : 6, away = []; for (let o = inN; door && o < ms.length; o++) { // 방 크기에 맞는 인원만 들어가고 나머지는 문밖에서 복도를 나눠 지킨다
    const m = ms[o], sd = doorSides(door, m), c = { x: door.x + 0.5, z: door.z + 0.5 }; if (sd.nearRoom !== room) { let ba = 0, bl = -1; for (let i = 0; i < 16; i++) { const a = i / 16 * PI * 2, l = G.ray(m.x, m.z, Math.sin(a), Math.cos(a), 14) - (away.some((q) => Math.abs(angDiff(q, a)) < 0.9) ? 20 : 0); if (l > bl || !i) { bl = l; ba = a; } } const L = Math.hypot(m.x - c.x, m.z - c.z); m.pod = L < 2.6 ? { x: m.x, z: m.z } : { x: sd.near.x + 0.5, z: sd.near.z + 0.5 }; m.way = null; m.cor = null; m.faceAng = ba; away.push(ba); m.rsec = room; m.tst = '후방 경계'; if (o === ms.length - 1) radio(m.call, '후방 경계 맡는다.'); } }
  if (delay <= 0) radio(callOf(0), '진입! 진입!'); S.squad.R = from && from.R;
}
// 좁은 길에서 서로 자리를 바꿔 서야 하면 몸 대신 맡은 자리와 역할을 바꾼다
function swapSpots(sq, ms) {
  const q2 = (m, g) => (m.x - g.x) ** 2 + (m.z - g.z) ** 2, sw = (u, a, b) => (u === a ? b : u === b ? a : u);
  for (const a of ms) { if (!a.goal || !a.stk || a.stk.t < 0.25 || (sq.sw || 0) > 5) continue;
    for (const b of ms) { if (b === a || !b.goal || q2(a, b.goal) + q2(b, a.goal) > q2(a, a.goal) + q2(b, b.goal) - 0.25) continue;
      [a.goal, b.goal] = [b.goal, a.goal]; [a.faceAng, b.faceAng] = [b.faceAng, a.faceAng]; a.stk = b.stk = null; sq.sw = (sq.sw || 0) + 1; sq.jm = 1; if (sq.line) sq.line = sq.line.map((u) => sw(u, a, b)); for (const k in sq.R) sq.R[k] = sw(sq.R[k], a, b); return; } }
}
// 스택 자리에 섰나. 길이 막혀 0.6초 동안 나아가지 못하면 문 가까이 선 자리를 스택 자리로 친다
function inSpot(m, d, dt) { const l = Math.hypot(m.x - m.goal.x, m.z - m.goal.z), b = m.stk && m.stk.g === m.goal ? m.stk : (m.stk = { g: m.goal, l, t: 0 }); if (l < 0.5) return true; if (l < b.l - 0.12) { b.l = l; b.t = 0; } else b.t += dt; if (b.t > 0.45) S.squad.jm = 1; return b.t > 0.6 && Math.hypot(m.x - d.x - 0.5, m.z - d.z - 0.5) < 3.2; }
function updateSquad(dt) {
  const p = S.player, sq = S.squad, ms = liveMates(); { const g = S.tech && S.tech.ctl && !S.nog ? p : null; if (g && sq.mode !== 'entry' && !(sq.mode === 'stack' && (sq.ex != null || sq.plan !== 'stack'))) { TAC.guard(g, dt); if (sq.mode !== 'stack') return; } else if (S.gd) TAC.unguard(); } // 내가 드론을 조종하는 동안은 전방위 엄호
  if (sq.mode === 'follow') {
    if (p.still > 0.9 && ms.length) { // 리더가 닫힌 문 앞에 멈추면 자동 스택
      let bd = null, bdist = 2.4; for (const d of G.doors) { if (d.open || d.gone || d.rooms.every((id) => id < 0 || G.rooms[id].cleared || G.rooms[id].calm)) continue; const dd = Math.hypot(d.x + 0.5 - p.x, d.z + 0.5 - p.z); if (dd < bdist && Math.abs(angDiff(Math.atan2(d.x + 0.5 - p.x, d.z + 0.5 - p.z), p.ang)) < 1.0) { bdist = dd; bd = d; } }
      if (bd && !(S.z && S.ct && S.time - S.ct.t < 4)) { orderDoor(bd, 'stack', true); return; }
    }
    const r = G.roomAt(p.x, p.z);
    if (r && r !== sq.lastRoom) { sq.lastRoom = r; if (!r.cleared && !r.corridor) { startEntry(r, null, 0); return; } r.cleared = true; }
    if (sq.keep) { const k = sq.keep; if (S.time - k.t < 2.5 && !p.down && !S.bleed && S.time - (p.hurtT ?? -99) > 3 && S.time - (p.fireT ?? -99) > 3 && !rushed() && r !== k.room && !p.sprint && Math.hypot(p.x - k.d.x - 0.5, p.z - k.d.z - 0.5) < k.l + 1.1 && !ms.some((m) => m.target) && !(S.ct && S.time - S.ct.t < 2)) return; sq.keep = null; for (const m of ms) m.tst = null; if (r !== k.room && ms.length && ms.some((m) => G.roomAt(m.x, m.z) === k.room)) { const d = { x: p.x, z: p.z }, a = nearest(ms, d, 99); gest(a, 'rally'); if (!rushed() && !p.down) hud.radio(a.call, '나간다.'); } }
    TAC.follow(dt); if (S.fd && S.fd.cargo) S.fd.cargo.guard(); // 대장 움직임에 맞춘 대형·경계·교전 (tactics.js)
  } else if (sq.mode === 'stack') {
    sq.t += dt; const d = sq.door;
    if (sq.ex != null) { execDoor(sq, dt); return; }
    if ((d.open && sq.plan !== 'bang' && !d.pk) || d.gone) { startEntry(sq.side.farRoom, d, 0, sq); return; }
    if (Math.hypot(d.x + 0.5 - p.x, d.z + 0.5 - p.z) > (sq.auto ? 3.6 : 8)) { S.squad = { mode: 'follow', lastRoom: sq.lastRoom }; return; }
    if (sq.tap == null) swapSpots(sq, ms); const allIn = ms.filter((m) => !m.goal || !inSpot(m, d, dt)).length === 0;
    if (sq.plan === 'stack' && sq.ex == null && !S.gd && S.tech && sq.kn !== S.tech.known(sq.side.farRoom)) { const k = S.tech.known(sq.side.farRoom), a = sq.auto; if (sq.kn != null && k) { orderDoor(d, 'stack', a); S.squad.t = 1; S.squad.said = true; if (!(S.time < (S.knT || 0))) { S.knT = S.time + 14; S.tech.say(callOf(0), '방 안 위치 확인. 자리 바꾼다.', 1); } } S.squad.kn = k; return; }
    if (allIn && !sq.said) { sq.said = true; radio(callOf(0), sq.plan === 'stack' ? '스택 완료. 지시 대기.' : '스택 완료.'); }
    if (sq.plan !== 'stack' && (allIn || sq.t > (sq.jm ? 2.3 : 3.2) || sq.tap != null)) {
      if (sq.tap == null && !(d.locked && sq.plan !== 'breach')) { sq.tap = rushed() || (sq.jm && !ms.every((m) => m.goal && Math.hypot(m.x - m.goal.x, m.z - m.goal.z) < 0.5)) ? 9 : 0; sq.line = (sq.line || ms).filter((m) => ms.includes(m)); if (!sq.tap) { const op = roleOf(sq, 'opener'); if (op && op.goal && !sq.line.includes(op) && sq.plan !== 'breach') { const st = (v) => (v > 0 ? 0.48 : -0.3), hx = op.goal.x - (d.ns ? st(op.goal.x - d.x - 0.5) : 0), hz = op.goal.z - (d.ns ? 0 : st(op.goal.z - d.z - 0.5)); if (!G.circleBlocked(hx, hz, 0.3)) { sq.oh = op.goal; op.goal = { x: hx, z: hz }; } const la = d.ns ? op.x - d.x - 0.5 : op.z - d.z - 0.5, kl = la > 0 ? 0.36 : la * 0.4, kx = sq.side.near.x - d.x, kz = sq.side.near.z - d.z; sq.kn2 = { x: d.x + 0.5 + kx * 0.1 + (d.ns ? kl : 0), z: d.z + 0.5 + kz * 0.1 + (d.ns ? 0 : kl), y: la > 0 ? 0.76 : 1.02 }; /* 손잡이 쪽이면 손잡이, 경첩 쪽이면 문짝을 짚는다 */ } } sq.tc = []; if (!sq.tap) for (let i = sq.line.length - 1; i > 0; i--) if (canTap(sq.line[i], sq.line[i - 1])) sq.tc.push([sq.line[i], sq.line[i - 1]]); } // 준비 신호: 맨 뒤부터 앞사람 어깨를 짚는다. 여는 사람은 그동안 손잡이를 살핀다. 급하면 건너뛴다
      if (sq.kn2 && !sq.kt && reach(op0(sq), sq.kn2)) { sq.kt = 1; touch(op0(sq), null, sq.kn2); }
      const tc = sq.tc || [], nl = tc.length, tg = Math.min(0.24, 0.48 / Math.max(1, nl)); if (sq.tap != null && sq.tap < (nl ? 0.3 + tg * nl : 0.15)) { if (!sq.tap && nl) { const [m, q] = tc[0]; m.faceAng = Math.atan2(q.x - m.x, q.z - m.z); if (Math.abs(angDiff(m.faceAng, m.va ?? m.ang)) > 0.45 && (sq.tw = (sq.tw || 0) + dt) < 0.6) return; } const a = sq.tap; sq.tap += dt; tc.forEach(([m, q], i) => { const t = i * tg; m.faceAng = Math.atan2(q.x - m.x, q.z - m.z); if (a <= t && sq.tap > t && canTap(m, q)) { touch(m, q); sfx.foley('grab', null, 0.22, hear(m.x, m.z)); } }); return; }
      if (d.locked && sq.plan !== 'breach' && !d.open) { radio(callOf(1), '도어 잠김. 브리칭 필요.'); sq.plan = 'stack'; return; }
      sq.ex = 0; for (const m of ms) if (m === sq.R.thrower) m.faceAng = Math.atan2(d.x + 0.5 - m.x, d.z + 0.5 - m.z);
    }
  } else if (sq.mode === 'entry') {
    const was = sq.t; sq.t += dt; if (was < 0 && sq.t >= 0) radio(callOf(0), '진입! 진입!');
    if (sq.t < 0) return;
    for (const m of ms) if (sq.t > m.delay && m.pod) {
      if (m.way && m.way.length) { m.goal = m.way[0]; if (Math.hypot(m.x - m.goal.x, m.z - m.goal.z) < 0.55 || sq.t > m.delay + 2.2) m.way.shift(); } if (!m.way || !m.way.length) { m.goal = m.pod; if (!m.job && Math.hypot(m.x - m.pod.x, m.z - m.pod.z) > 0.5 && Math.hypot(m.svx || 0, m.svz || 0) < 0.15) { if ((m.jam = (m.jam || 0) + dt) > 0.6 && G.roomAt(m.x, m.z) === sq.room) { m.pod = m.goal = { x: m.x, z: m.z }; m.jam = 0; } } else m.jam = 0; } // 자리가 막히면 선 자리에서 맡는다
      if (m.cor != null) { // 자기 구석을 먼저 겨누고, 구석이 비면 방 안쪽으로 총구를 쓸어 온다
        const l = Math.hypot(m.x - m.pod.x, m.z - m.pod.z); if (m.swept == null && !(m.way && m.way.length) && l < 1.5) m.swept = 0; if (m.swept != null) { m.swept = Math.min(1, m.swept + dt / 0.75); const e = m.swept * m.swept * (3 - 2 * m.swept); m.faceAng = m.cor + angDiff(m.sweep, m.cor) * e; if (m.swept >= 1 && !m.job && !m.csaid) { m.csaid = 1; const sk = sideOf(sq, m) ? 'R' : 'L'; if (sq.t < 6 && m.delay < 0.5 && !(sq.sd || '').includes(sk)) { sq.sd = (sq.sd || '') + sk; radio(m.call, sk === 'R' ? '우측 클리어!' : '좌측 클리어!'); } } }
      } }
    const seen = lastCorners(sq, ms); if (seen) for (const m of ms) if (m.tst === '사각 확인') m.tst = null;
    const hostile = S.reds.some((e) => e.alive && e.state !== 'surrender' && G.roomAt(e.x, e.z) === sq.room); if (!sq.inn) sq.inn = S.blues.some((b) => !b.down && G.roomAt(b.x, b.z) === sq.room);
    const arrived = ms.every((m) => m.pod && Math.hypot(m.x - m.pod.x, m.z - m.pod.z) < 0.6);
    if (!hostile && sq.t > 1.2 && sq.t < 13 && (seen || sq.t > 3.5)) { // 위협 제거 후: 투항자 결박·인질 확보
      const todo = S.units.filter((u) => u.team !== 'blue' && u.alive && !u.cuffed && (u.team === 'civ' || u.state === 'surrender') && G.roomAt(u.x, u.z) === sq.room);
      if (todo.length) { todo.forEach((t, k) => { const m = nearest(ms.filter((x) => (!x.job || x.job === t) && (!x.rsec || ms.length < 3)), t, 99); if (m) { m.job = t; const a = Math.atan2(m.x - t.x, m.z - t.z); m.pod = m.goal = { x: t.x + Math.sin(a) * 0.8, z: t.z + Math.cos(a) * 0.8 }; m.faceAng = a + PI; } }); if (!sq.secSaid && todo.some((t) => t.team !== 'civ')) { sq.secSaid = true; radio(callOf(2), '구속 중. 엄호 바람.'); } return; }
    }
    if (sq.t > 1.2 && !hostile && sq.inn) sq.room.calm = true; // 도중에 다른 명령으로 넘어가도 다시 외치지 않는다
    if ((sq.t > 1.2 && !hostile && sq.inn && ((arrived && (seen || sq.t > 4.5)) || sq.t > 7)) || sq.t > 16 || Math.hypot(p.x - sq.room.cx, p.z - sq.room.cz) > 16) {
      if (!hostile && sq.inn) { sq.room.cleared = true; radio(callOf(0), '룸 클리어!'); if (sq.door && !sq.door.chem) sq.door.chem = chemLight(sq.door, doorSides(sq.door, { x: 2 * sq.door.x + 1 - sq.room.cx, z: 2 * sq.door.z + 1 - sq.room.cz })); }
      for (const m of ms) { m.fast = false; m.job = null; m.cor = null; m.way = null; m.csaid = 0; m.rsec = null; m.tst = null; } S.squad = { mode: 'follow', lastRoom: G.roomAt(p.x, p.z) }; p.still = 0; if (!hostile && sq.inn && sq.door && G.roomAt(p.x, p.z) !== sq.room && ms.every((m) => m.pod)) { S.squad.keep = { t: S.time, d: sq.door, l: Math.hypot(p.x - sq.door.x - 0.5, p.z - sq.door.z - 0.5), room: sq.room }; for (const m of ms) m.tst = '방 확보'; }
    }
  }
}
function blueInLine(m, a, td, wd) { // 아군만 본다. 0.15초 뒤 자리까지 함께 따져 총구를 미리 내린다
  const dx = Math.sin(a), dz = Math.cos(a); for (const u of S.blues) { if (u === m || u.down) continue; for (const k of [0, 0.15]) { const px = u.x - m.x + ((u.svx || 0) - (m.svx || 0)) * k, pz = u.z - m.z + ((u.svz || 0) - (m.svz || 0)) * k, t = px * dx + pz * dz; if (t > 0 && t < td && Math.abs(px * dz - pz * dx) < wd) return true; } } return false;
}
function friendlyInLine(m, a, td, wd = 0.45) {
  const dx = Math.sin(a), dz = Math.cos(a);
  for (const u of S.units) { if (u === m || !u.alive || u.down) continue; if (u.team === 'red' && u.state !== 'surrender') continue; const px = u.x - m.x, pz = u.z - m.z, t = px * dx + pz * dz; if (t > 0 && t < td && Math.abs(px * dz - pz * dx) < wd) return true; }
  return false;
}
function updateMate(m, dt) {
  if (m.down) { m.status = '부상'; return; } if (m.vl || m.vlx) { m.status = '넘는 중'; return; }
  if (S.bleed && S.bleed.m === m) { m.status = '응급 처치'; const p = S.player; if (dist(m, p) > 1.5) { navTo(m, p.x, p.z, dt, 3.4); if (m.moving) turnTo(m, m.mvA, 8, dt); } else m.moving = false; return; }
  if (m.fly && S.tech.pilot(m, dt)) return; if (S.tech && (m.gdk || S.tech.hot())) S.tech.escort(m, dt);
  m.fireCd -= dt; if (m.reload > 0 && (m.reload -= dt) <= 0) m.ammo = m.w.mag;
  if ((m.senseT -= dt) <= 0) {
    m.senseT = 0.1; let best = null, bd = 99; const zR = m.role === '지정사수' ? (m.sk.eye ? 22 : 16) : 10.5, hR = Math.min(26, m.w.range || 26); // 좀비 모드: 먼 무리는 플레이어 몫
    for (const e of S.reds) {
      if (!e.alive || e.state === 'surrender' || e.hvt) continue; if (!e.zed && (e.low || (S.hf && !(e.fireT > S.time - 2.5) && !(S.tech && S.tech.ward(e))))) continue; const d = dist(e, m); if (d >= bd || d >= (e.zed ? zR : hR) || !G.los(m.x, m.z, e.x, e.z)) continue;
      if (e !== m.target && d > (e.zed ? 7 : 3) && Math.abs(angDiff(Math.atan2(e.x - m.x, e.z - m.z), m.ang)) > 1.35 && !(e.fireT > S.time - 1.2)) continue; // 시야각 밖은 총성이 나야 알아챈다 // 핵심 인물은 사격해 올 때만 응사
      if (e.stun > 0 && !e.shouted) { e.shouted = true; if (trySurrender(e, 0.15)) continue; }
      if (e.shd && S.fo.front(m, e)) { if (!best) { best = e; bd = 30; } continue; } bd = d; best = e; // 앞이 막힌 방패보다 다른 적을 먼저 쏜다
    }
    if (S.tech && S.tech.ed.n) best = S.tech.ed.pick(m, best, bd);
    if (best !== m.target) { if (best && !m.target && S.time - (S.contactT || -9) > 4) { S.contactT = S.time; if (S.gd) S.tech.say(m.call, `접촉! ${TAC.relN(S.gd.p, best)} ${Math.round(dist(best, S.gd.p))}미터.`, 2); else { const rn = TAC.relN(S.player, best); if (rn !== '전방') radio(m.call, `컨택! ${rn}!`, 'contact'); else radio(m.call, best.zed ? (Math.random() < 0.5 ? '컨택! 전방!' : '컨택!') : ['컨택! 전방!', '탱고 식별!', '무장 인원 확인!', '컨택! 전방!'][(Math.random() * 4) | 0]); } } m.target = best; if (best) m.react = m.reactBase * (Math.abs(angDiff(Math.atan2(best.x - m.x, best.z - m.z), m.ang)) > 1.2 ? 1.6 : 1); }
  }
  if (m.act) { m.moving = false; m.status = ACTN[m.act.kind]; return; }
  { const T = m.target && m.target.alive ? m.target : S.ct && S.time - S.ct.t < 6 ? S.ct : null; autoCrouch(m, T && T.x, T && T.z, dt); } let dGoal = 0;
  const gl = (S.fo && S.fo.goal(m, dt)) || m.goal; if (m.act) return;
  if (gl) { dGoal = Math.hypot(gl.x - m.x, gl.z - m.z); navTo(m, gl.x, gl.z, dt, m.fast || gl.fast ? 3.9 : S.player.sprint ? 4.7 : dGoal > 3.5 ? 3.9 : 2.9); } else m.moving = false;
  if (m.target && m.target.alive) {
    const a = Math.atan2(m.target.x - m.x, m.target.z - m.z), off = turnTo(m, a, 7.5, dt), td = dist(m, m.target); m.react -= dt; m.status = '교전';
    if (m.react <= 0 && off < 0.09 && !friendlyInLine(m, a, td)) {
      if (m.burst > 0) { if (shoot(m, m.ang)) { m.burst--; if (m.burst <= 0) { m.pause = rnd(0.12, 0.3); if (S.fo) S.fo.slow(m); } } } else if ((m.pause -= dt) <= 0) m.burst = m.w.auto ? 2 + ((Math.random() * 2) | 0) : 1;
    }
  } else {
    turnTo(m, m.moving && dGoal > (S.squad.mode === 'follow' && m.look ? 3 : 1.6) ? m.mvA : m.faceAng, 6, dt);
    if (m.ammo < m.w.mag * 0.4 && m.reload <= 0) startReload(m);
    m.status = m.reload > 0 ? '재장전' : gl && gl.st ? gl.st : { follow: m.tst || (m.moving ? '대형 유지' : '섹터 경계'), hold: m.tst || '대기', stack: m.tst || '스택', entry: m.rsec ? '후방 경계' : '소탕' }[S.squad.mode];
  }
}

// ───────────────────────── 적 AI ─────────────────────────
function updateEnemy(e, dt) {
  if (e.vl || e.vlx) return;
  if (e.bo && S.fo.pre(e, dt)) return;
  if (e.stun > 0) { e.stun -= dt; e.ang += Math.sin(S.time * 9) * dt * 2; e.moving = false; return; }
  if (e.state === 'surrender') { // 방치된 투항자는 다시 무기를 잡을 수 있다
    if (!e.cuffed && !e.act && (e.surT = (e.surT || 0) + dt) > 6 && e.resolve0 > 0.45 && !S.blues.some((b) => !b.down && dist(b, e) < 8 && G.los(b.x, b.z, e.x, e.z))) { e.state = 'alert'; e.surT = 0; e.resolve = e.resolve0; e.lkx = S.player.x; e.lkz = S.player.z; if (e.mesh.userData.gun) e.mesh.userData.gun.visible = true; if (e.drop) { scene.remove(e.drop.m); S.drops.splice(S.drops.indexOf(e.drop), 1); e.drop = null; } }
    return;
  }
  e.fireCd -= dt; if (e.reload > 0 && (e.reload -= dt) <= 0) e.ammo = e.w.mag;
  if ((e.senseT -= dt) <= 0) {
    e.senseT = 0.12; let best = null, bd = Math.min(20, e.w.range || 20); e.off = offView(e);
    for (const b of S.tech ? S.tech.bait(S.blues) : S.blues) { if (b.down) continue; const d = dist(b, e) * (b.wt || 1); if (d >= bd || d > seenRange(b, e) || !G.los(e.x, e.z, b.x, b.z)) continue; if (b.cr && ((e.state === 'idle' && d > (b.pr ? 5.5 : 9)) || hidden(e, b))) { if (hidden(e, b) && e.target === b) e.supT = S.time + 0.9; continue; } if (Math.abs(angDiff(Math.atan2(b.x - e.x, b.z - e.z), e.ang)) < 1.25 || d < 2.5 || e.state !== 'idle') { bd = d; best = b; } }
    // 은폐: 아직 모르는 적은 거리·자세·속도에 따라 서서히 알아챈다
    if (e.state === 'idle') { if (best && bd > 2.2) { e.sus = (e.sus || 0) + 0.12 / ((0.08 + bd * 0.028) * (best.pr ? 3.4 : best.cr ? 2 : 1) * (best.sprint ? 0.55 : best.moving ? 1 : 1.3)); e.susT = S.time; e.lkx = best.x; e.lkz = best.z; if (e.sus < 1) best = null; } else if (!best) e.sus = Math.max(0, (e.sus || 0) - 0.05); }
    e.sees = !!best;
    if (best && e.fleeT > S.time) { e.lkx = best.x; e.lkz = best.z; } // 후퇴 중에는 엄폐까지 이동을 끝낸다
    else if (best) { if (e.state !== 'engage') { e.react = e.state === 'idle' ? e.reactBase + 0.12 : e.reactBase * 0.6; if (S.time - (e.doorT ?? -9) < 2.2) e.react += 0.35; e.engT = S.time + e.react; if (e.state !== 'alert' && (S.yellT || 0) < S.time) { S.yellT = S.time + 1.2; sfx.fx('effort', { h: hear(e.x, e.z), v: 0.9, r: 0.92 + ((e.idx || 0) % 5) * 0.04 }); } e.state = 'engage'; e.burst = 0; e.pause = 0; alertNoise(e.x, e.z, 8, best); } e.target = best; e.lost = 0; e.lkx = best.x; e.lkz = best.z; }
  }
  if (e.role && S.fo.act(e, dt)) return;
  if ((e.state === 'engage' || e.state === 'alert') && !(e.fleeT > S.time) && !(e.react > 0) && S.vt.rush(e, dt)) return; // 담을 넘어 파고든다
  if (e.state === 'engage') {
    if (!e.sees && (e.lost += dt) > 1.6) e.state = 'alert';
    if (!e.fled && !e.heavy && e.hp < e.maxHp * 0.5) { e.fled = true; e.fleeT = S.time + 2.5; e.state = 'alert'; e.goal = null; e.coverDone = false; e.coverT = 5; } // 부상 시 엄폐로 후퇴
    autoCrouch(e, e.lkx, e.lkz, dt); const off = turnTo(e, Math.atan2(e.lkx - e.x, e.lkz - e.z), 5.5, dt); e.react -= dt; e.moving = false;
    if (e.off && e.sees && !e.offW) { e.offW = 1; e.react = Math.max(e.react, 0.7); } // 화면 밖의 적은 카메라가 비출 틈을 준다
    if ((e.sees || e.supT > S.time) && e.react <= 0 && off < 0.14) { if (e.burst > 0) { if (shoot(e, e.ang)) e.burst--; if (e.burst <= 0) e.pause = rnd(0.4, 1.0); } else if ((e.pause -= dt) <= 0) e.burst = 3 + ((Math.random() * 3) | 0); }
  } else if (e.state === 'alert') { autoCrouch(e, e.lkx, e.lkz, dt);
    if (e.kind === 'rusher' && Math.hypot(e.lkx - e.x, e.lkz - e.z) > 1.5) { navTo(e, e.lkx, e.lkz, dt, 3.4); if (e.moving) turnTo(e, e.mvA, 7, dt); } else {
      if (!e.goal && (e.coverT = (e.coverT || 0) - dt) <= 0) { e.coverT = 5; e.coverDone = false; } // 주기적으로 엄폐 위치 재평가
      if (!e.coverDone) { e.coverDone = true; e.goal = findCover(e); }
      if (e.goal && !navTo(e, e.goal.x, e.goal.z, dt, 3.0)) { if (e.moving) turnTo(e, e.mvA, 7, dt); else e.goal = null; } else { e.goal = null; e.moving = false; turnTo(e, Math.atan2(e.lkx - e.x, e.lkz - e.z), 4, dt); }
    }
  } else if (e.sus > 0.2 && S.time - e.susT < 0.8) { e.moving = false; turnTo(e, Math.atan2(e.lkx - e.x, e.lkz - e.z), 2.6, dt); // 수상한 쪽을 돌아본다
  } else {
    if ((e.wander -= dt) <= 0) { e.wander = rnd(3, 8); if (Math.random() < 0.6 && e.home) { const c = e.home.cells[(Math.random() * e.home.cells.length) | 0]; e.goal = G.free(c.x, c.z) ? { x: c.x + 0.5, z: c.z + 0.5 } : null; } else e.goal = null; }
    if (e.goal) { if (navTo(e, e.goal.x, e.goal.z, dt, 1.0)) e.goal = null; else if (e.moving) turnTo(e, e.mvA, 4, dt); } else e.moving = false;
  }
}

// 위협 방향에서 엄폐물 뒤가 되는 가까운 칸
function findCover(e) {
  if (!e.home) return null; let best = null, bs = 6;
  for (const c of e.home.cells) {
    if (!G.free(c.x, c.z)) continue; const cx = c.x + 0.5, cz = c.z + 0.5, d = Math.hypot(cx - e.x, cz - e.z); if (d >= bs) continue;
    const tx = e.lkx - cx, tz = e.lkz - cz, tl = Math.hypot(tx, tz) || 1;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (G.t[c.x + dx + (c.z + dz) * G.W] === 2 && (dx * tx + dz * tz) / tl > 0.5) { bs = d; best = { x: cx, z: cz }; }
  }
  return best;
}
// ───────────────────────── 시야·진행 ─────────────────────────
function reveal(r, instant) { if (!r || r.revealed) return; r.revealed = true; if (r.top) r.top.visible = false; r.fog.material.opacity = Math.max(r.fog.material.opacity, 0.5); if (r.props) for (const m of r.props) m.visible = true; if (instant) r.fog.visible = false; else S.fades.push(r); }
function updateReveal() {
  for (const b of S.blues) { if (b.down) continue; reveal(G.roomAt(b.x, b.z));
    for (const d of G.doors) { if (!(d.open || d.gone)) continue; if (Math.hypot(d.x + 0.5 - b.x, d.z + 0.5 - b.z) < 13 && G.los(b.x, b.z, d.x + 0.5, d.z + 0.5)) for (const id of d.rooms) if (id >= 0) reveal(G.rooms[id]); } }
  for (const r of G.rooms) if (r.peek && r.peek < S.time && !r.revealed) { r.peek = 0; if (r.top) r.top.visible = true; r.fog.material.opacity = 0.97; if (r.props) for (const m of r.props) m.visible = false; }
}
// 적 표시: 어깨만 보여도 표시하고, 시야에서 벗어나도 0.5초는 그대로 보여 준 뒤 '마지막 위치'를 남긴다. 그 자리를 다시 확인하면 지운다
const SEEN = [];
function updateSeen() {
  SEEN.length = 0; for (const u of S.units) {
    if (u.team === 'blue') continue; const seen = S.blues.some((b) => !b.down && dist(b, u) < 28 && canSee(G, b, u)), T = S.time;
    if (seen) { if (u.team === 'red' && u.alive && T - (u.seenT ?? -9) > 1) u.popT = T; u.ever = true; u.seenT = T; u.sx = u.x; u.sz = u.z; u.sa = u.ang; if (u.alive) SEEN.push(u); }
    const live = u.team === 'red' && u.alive && !u.cuffed && u.state !== 'surrender', near = T - (u.seenT ?? -9); u.mesh.visible = !!(seen || u.spot > T || (u.ever && (!live || near < 0.5)));
    if (u.team !== 'red') continue; let g = u.gh; const on = live && !u.mesh.visible && u.ever && near < 9;
    if (on && !(g && g.visible)) { if (!g) { g = u.gh = ghostMark(label); scene.add(g); } g.visible = true; g.position.set(u.sx, 0.06, u.sz); g.rotation.y = u.sa || 0; u.chk = 0; }
    if (g && g.visible) { if (S.blues.some((b) => !b.down && Math.hypot(b.x - u.sx, b.z - u.sz) < 16 && G.los(b.x, b.z, u.sx, u.sz))) u.chk += 0.05; if (!on || u.chk > 0.6) { g.visible = false; if (on) u.ever = false; } else { const k = Math.min(1, (9 - near) / 2.5); g.userData.m.opacity = 0.9 * k; g.userData.s.opacity = 0.85 * k; } }
  }
}
// 엄폐: 앉아 있고 쏘려고 몸을 내밀지 않았으면 몸을 낮춘 상태. 바로 앞 가구가 상대 쪽을 막으면 보이지 않고 탄도 대부분 막힌다
const low = (u) => !!u.cr && S.time - (u.fireT ?? -9) > 0.55 && !(u.th != null);
function coverTo(u, x, z) { const dx = x - u.x, dz = z - u.z, l = Math.hypot(dx, dz) || 1; for (const k of [0.5, 0.8, 1.1]) { if (k > l - 0.6) return null; const cx = Math.floor(u.x + dx / l * k), cz = Math.floor(u.z + dz / l * k); if (cx >= 0 && cz >= 0 && cx < G.W && cz < G.H && G.t[cx + cz * G.W] === 2) return { x: cx, z: cz }; } return null; }
const hidden = (e, b) => low(b) && !!coverTo(b, e.x, e.z);
function coverNear(u) { let best = null, bd = 1.05; const X = Math.floor(u.x), Z0 = Math.floor(u.z); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const x = X + a, z = Z0 + b; if (x < 0 || z < 0 || x >= G.W || z >= G.H || G.t[x + z * G.W] !== 2) continue; const d = Math.hypot(Math.max(x - u.x, 0, u.x - x - 1), Math.max(z - u.z, 0, u.z - z - 1)); if (d < bd) { bd = d; best = Math.atan2(x + 0.5 - u.x, z + 0.5 - u.z); } } return bd < 0.62 ? best : null; }
const arcMat = new THREE.MeshBasicMaterial({ color: 0xcfeadb, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide }), arcGeo = new THREE.RingGeometry(0.54, 0.6, 28, 1, -PI / 2 - 0.65, 1.3).rotateX(-PI / 2);
function markCover() { // 앉아서 엄폐 중이면 막아 주는 쪽에 호를 그린다 · 새로 발견한 적은 고리가 조여들며 나타난다
  const p = S.player; const a = S.cvArc; if (!a) return; a.visible = !!p.cr && p.cvA != null && !p.down; if (a.visible) { a.position.set(p.x, 0.05, p.z); a.rotation.y = p.cvA; arcMat.opacity = low(p) ? 0.85 : 0.3; }
  for (const e of S.reds) { if (!e.ring || !e.mesh.visible) continue; const k = Math.max(0, 1 - (S.time - (e.popT ?? -9)) / 0.45); e.ring.scale.setScalar(1 + 1.8 * k * k); const un = e.state === 'idle'; if (e.rgU !== un) { e.rgU = un; e.ring.material.color.setHex(un ? 0xf0c860 : 0xff4a30); } } // 노랑: 아직 모름, 빨강: 알아챔
}
// 스스로 앉는 판단(대원·적): 엄폐물이 위협 쪽을 막고 멈춰 있으면 앉고, 쏠 때만 몸을 내민다
function autoCrouch(u, tx, tz, dt) { if ((u.crT = (u.crT || 0) - dt) > 0) return; u.crT = 0.2; const cv = tx != null && !u.moving && coverTo(u, tx, tz); u.cr = !!(cv && u.stun <= 0) || (u.team === 'blue' && S.squad.mode === 'follow' && S.player.cr && !S.gd && !u.target && !u.fast); if (u.team === 'blue') u.pr = u.cr && !!S.player.pr && !u.target && !u.moving && S.squad.mode === 'follow'; } // 리더가 엎드리면 멈춘 대원도 엎드린다
function autoCuff() {
  if (S.blues.some((b) => b.target)) return;
  for (const t of S.units) { if (t.team === 'blue' || !t.alive || t.cuffed || t.act || (t.team === 'red' && (t.state !== 'surrender' || t.srT < 1.5))) continue; const b = nearest(S.blues.filter((b) => !b.down && !b.isPlayer && !b.act && !(S.bleed && S.bleed.m === b)), t, 1.3); if (b) { t.cuffT = (t.cuffT || 0) + 0.25; if (t.cuffT > 0.4) startAct(b, t, t.team === 'civ' ? 'free' : 'cuff'); } }
}
function checkEnd() {
  if (S.z) { S.z.objective(); return; } if (S.fd) { S.fd.objective(); return; }
  const reds = S.reds.filter((e) => e.alive && !e.cuffed).length, hs = S.civs.filter((c) => c.alive && !c.cuffed).length;
  const O = S.obj, b = O.bomb, ex = [];
  if (O.intel.length) ex.push(`증거물 <em>${O.intel.filter((i) => i.got).length}/${O.intel.length}</em>`);
  if (O.hvt) ex.push(`핵심 인물 <em>${{ free: '생포 요망', held: '구속', dead: '사살됨' }[O.hvt.state]}</em>`);
  if (b) ex.push(`폭발물 해체 <em>${O.bombs.filter((q) => q.done).length}/${O.bombs.length}</em>`);
  hud.objective(`<div class="on">${S.mission.name.replace(/^작전 \d+ — /, '')}</div>${[`적대 세력 <em>${reds}</em>`, ...(S.civs.length ? [`미확보 인질 <em>${hs}</em>`] : []), ...ex].map((t) => `<div class="ob">${t}</div>`).join('')}`);
  if (!reds && !hs && (!b || b.done)) { // 주 목표 달성: 남은 증거물이 있으면 수색 후 직접 철수
    if (O.intel.some((i) => !i.got)) { if (!S.canExfil) { S.canExfil = true; hud.banner('주 목표 달성', '남은 증거물을 수색하거나 Enter 로 철수'); radio('본부', '전 구역 확보 확인. 증거물 수색 후 철수하라.'); } }
    else end(true);
  } else if (!reds && !hs && b && !S.bombHint) { S.bombHint = true; hud.banner('폭발물 잔존', '남은 방을 수색해 폭발물을 해체하라'); }
}
function end(win) {
  if (S.state !== 'play') return; S.state = 'end'; updateHud(); hud.over(true); if (S.eod) S.eod.close(); if (S.fd) { S.fd.fall(); return; } if (S.z) { endZ(win); return; }
  const st = S.stats, max = S.reds.length * 120 + S.civs.length * 200 + 300 + S.obj.intel.length * 150 + (S.obj.hvt ? 400 : 0) + S.obj.bombs.length * 300;
  const score = Math.max(0, st.kills * 50 + st.arrests * 120 + st.rescued * 200 - st.civKilled * 400 - st.badKills * 150 - st.downs * 100 + (st.intel || 0) * 150 + (st.hvt ? 400 : 0) - (st.hvtKilled ? 300 : 0) + (st.defused || 0) * 300 + (win ? Math.max(0, 300 - Math.round(S.time / 2)) : 0));
  const ratio = score / max, g0 = !win ? 'F' : ratio > 0.72 ? 'S' : ratio > 0.55 ? 'A' : ratio > 0.38 ? 'B' : 'C', grade = win && st.civKilled && 'SA'.includes(g0) ? 'B' : g0; // 인질 피해 시 등급 상한 B
  const res = { rec: S.rec, rows: S.mission.rows, win, why: S.failWhy, score, grade, time: S.time, stats: st, ops: S.blues.map((b) => ({ idx: b.idx, kills: b.kills, arrests: b.arrests, down: b.down })) };
  hud.banner(win ? '임무 완료' : '임무 실패', win ? '전 구역 확보' : S.failWhy || '리더가 쓰러졌다');
  music.set(win ? 'win' : 'fail'); sfx.heart(false); setTimeout(() => voice(win ? 'hq-win' : 'hq-fail', '본부', true), 500);
  const s = S; setTimeout(() => { if (S === s) { hud.show(false); s.onEnd(res); } }, 1800);
}

function endZ(win) {
  const st = S.stats, z = S.z.result(), score = Math.max(0, z.kills * 6 + z.items * 150 + z.bonus + (win ? 700 + Math.max(0, Math.round((600 - S.time) * 0.6)) : 0) - st.downs * 60), r = win ? 1000 + z.kills * 1.5 - st.downs * 130 - Math.max(0, S.time - 420) * 0.6 : 0;
  const grade = !win ? 'F' : r > 1150 ? 'S' : r > 950 ? 'A' : r > 700 ? 'B' : 'C', res = { rec: S.rec, rows: S.mission.rows, win, score, grade, time: S.time, stats: st, z, ops: S.blues.map((b) => ({ idx: b.idx, kills: b.kills, arrests: 0, down: b.down })) };
  hud.banner(win ? '탈출 성공' : '작전 실패', win ? '알파 전원 도심을 벗어났다' : '분대가 무리에 막혔다'); music.set(win ? 'win' : 'fail'); sfx.heart(false); const s = S; setTimeout(() => { if (S === s) { sfx.loop(null); hud.show(false); s.onEnd(res); } }, 2200);
}
// ───────────────────────── 루프 ─────────────────────────
// 조작 안내: 그 상황이 처음 왔을 때 한 번만. 이미 익숙한 팀(레벨 4부터)에게는 띄우지 않는다
function tips() {
  const p = S.player, sv = S.save, T = sv.tips || (sv.tips = {}); if (S.state !== 'play' || p.down || S.cine || sv.ops[0].lvl > 3 || S.time < (S.tipT || 0) || (S.fd && (S.fd.hq || S.fd.open || S.fd.inBase)) || (T.fire && T.rl && T.v)) return;
  const say = (k, t) => { T[k] = 1; S.tipT = S.time + 7; for (const h of S.hints) h[0] = Math.max(h[0], S.time + 8); hud.hint(t); }, see = (e, r) => e.mesh.visible && dist(e, p) < r && G.los(p.x, p.z, e.x, e.z), foe = S.reds.filter((e) => e.alive && !e.cuffed && e.state !== 'surrender');
  if (!T.fire && foe.some((e) => see(e, 14))) return say('fire', '왼쪽 클릭 사격 · 오른쪽을 누르고 있으면 멀리 보기');
  if (!T.rl && p.reload <= 0 && p.ammo <= p.w.mag * 0.3 && p.slots[p.slot].mags > 0) return say('rl', 'R 재장전');
  if (!T.v) { const L = foe.filter((e) => !e.zed && dist(e, p) < 24), e = L[0]; if (L.length === 1 && !e.pilot && e.hp < e.maxHp * 0.7 && see(e, 10)) say('v', 'V 투항 권고 — 다친 적은 무기를 버리기도 한다'); }
}
// 차례 안내: 교전 중이거나 쓰러졌을 때는 미루고, 벌써 해 본 일은 건너뛴다. 정한 상황이 와야 나오는 것도 있다
const doorFirst = () => !S.fT || S.fT.k === 'door'; // 폭발물이나 쓰러진 대원이 먼저일 때는 문 안내를 미룬다
function hintStep() {
  const L = S.hints; if (!L.length || hud.fight || S.player.down || S.cine || S.time < (S.htT || 0)) return; const D = S.did || {};
  for (let i = L.length - 1; i >= 0; i--) if (L[i][2].k && D[L[i][2].k]) { if (L[i][2].t) (S.save.tips || (S.save.tips = {}))[L[i][2].t] = 1; L.splice(i, 1); }
  const i = L.findIndex((h) => S.time > h[0] && (!h[2].w || h[2].w())); if (i >= 0) { const h = L.splice(i, 1)[0]; if (h[2].t) (S.save.tips || (S.save.tips = {}))[h[2].t] = 1; hud.hint(h[1], 1); S.htT = S.time + 7.5; }
  if (!L.some((h) => !h[2].t)) { if (S.mission.world) rpg(S.save).tut = 1; else S.save.tut = true; }
}
function updateHud() {
  music.tick(S, G); const pl = S.player; if (pl.alive && !pl.down && S.state === 'play') { pl.wind = Math.max(0, Math.min(1, (pl.wind || 0) + (pl.sprint ? 0.0035 : -0.0025))); const q = pl.hp < pl.maxHp * 0.3 ? 1 : pl.wind > 0.55 ? 0.55 : 0; if (q && S.time > (pl.brT || 0)) { pl.brT = S.time + (q > 0.9 ? 1.5 : 1.15) + Math.random() * 0.3; sfx.fx('breath', { v: q }); } } sfx.heart(S.state === 'play' && pl.alive && pl.hp < pl.maxHp * 0.3);
  const p = S.player, sl = p.slots[p.slot];
  const fight = fighting(), low1 = !p.down && p.hp < p.maxHp * 0.35, aided = (b) => { const a = b === p && S.bleed ? S.bleed.m : b.act && b.act.kind === 'aid' && b.act.t === b ? b.act.by : null; return a ? `${ga(nameOf(a))} 처치 중` : DOWN; }; hud.over(false); hud.setFight(fight, !!S.fd); hud.low(low1, p.hp);
  hud.squad(S.blues.map((b, i) => ({ img: b.idx, n: i + 1, name: b.op && b.op.name, hpN: Math.max(0, Math.ceil(b.hp)), call: b.call, role: b.role, hp: Math.max(0, b.hp / b.maxHp), ar: b.maxArmor ? b.armor / b.maxArmor : 0, help: b.down || !b.alive ? aided(b) : b === p && low1 ? (p.heal ? '치료 중' : S.medkits > 0 ? 'H' : '구급 키트 없음') : '', status: b.isPlayer ? (b.reload > 0 ? '재장전' : b.cr ? (b.cvA != null ? (low(b) ? '엄폐 중' : '엄폐 사격') : b.pr ? '엎드림' : '앉음') : '지휘') : stName(b.status), down: b.down || !b.alive, me: b.isPlayer })));
  for (const b of S.blues) { const U = b.mesh.userData; if (U.rgD === !!b.down) continue; const r = U.rgM || (U.rgM = b.mesh.children.find((q) => q.geometry && q.geometry.type === 'RingGeometry')); U.rgD = !!b.down; if (!r) continue; if (U.rgC == null) U.rgC = r.material.color.getHex(); r.material.color.setHex(b.down ? 0xff4a38 : U.rgC); r.material.opacity = b.down ? 0.95 : 0.55; } // 쓰러진 대원은 발밑 고리도 붉게
  hud.leader(p.down ? (S.bleed ? `${ga(nameOf(S.bleed.m))} 응급 처치 중` : '응급 처치를 기다리는 중') : null);
  { const C = S.obj.clock, B = S.obj.bombs || []; hud.clk(C && C.armed && B.some((q) => !q.done) ? C.t : null); }

  { const bm = S.obj.bomb, bl = S.bleed, q = scr(p.x, p.z); let fr = null, lb = '';
    if (bl) { fr = 1 - bl.t / (bl.t0 || (bl.t0 = bl.t)); lb = '응급 처치'; } else if (p.gCh != null) { const a = throwAim(p); fr = a.k; lb = `투척 ${a.d.toFixed(1)}m${a.d < a.want - 0.3 ? ' · 벽' : ''}`; } else if (S.fd && S.fd.box && S.fd.box.prog() >= 0) { fr = S.fd.box.prog(); lb = '상자 여는 중'; } else if (p.act) { const A = p.act, q = ACTDONE[A.kind]; if (A.k < q) { fr = A.k / q; lb = ACTN[A.kind]; } } else if (p.heal) { fr = p.heal.t; lb = p.heal.who === p ? '치료' : `${p.heal.who.call} 치료`; } else if (bm && bm.defusing) { fr = bm.prog; lb = '해체'; } else if (p.reload > 0) { fr = 1 - p.reload / (p.w.reload * p.reloadMul); lb = '재장전'; }
    hud.prog(fr, lb, q.x, q.y + 44); }
  tips(); hud.weapon({ hg: p.hg ? S.tech.hand.hud() : '', id: p.w.id, pic: heldSrc(p.w), name: p.w.name, ammo: p.ammo, mag: p.w.mag, mags: sl.mags, reload: p.reload > 0, nv: !!S.nv, lt: S.tac.l, lz: hasLz(p) ? (S.tac.z ? 1 : 0) : -1, st: p.pr ? 2 : p.cr ? 1 : 0, ex: S.reds.some((e) => e.alive && e.sees && e.target === p) ? 3 : S.reds.some((e) => e.alive && e.state === 'idle' && e.sus > 0.15 && S.time - e.susT < 0.6) ? 2 : low(p) && p.cvA != null ? 4 : p.cr ? 1 : 0 }); S.qk.hud();
  const mode = MODE[S.squad.mode] + (S.hf ? ` · ${CMD.fire[0]}` : ''); if (S.mdK !== mode) { S.mdT = S.mdK == null ? -9 : S.time; S.mdK = mode; }
  let d = null, bd = 2.7; for (const o of G.doors) { if (o.gone && !(o.brT > S.time)) continue; const dd = Math.hypot(o.x + 0.5 - p.x, o.z + 0.5 - p.z); if (dd < bd) { bd = dd; d = o; } }
  if (!d && S.squad.mode === 'stack' && !S.squad.door.gone && dist(p, { x: S.squad.door.x + 0.5, z: S.squad.door.z + 0.5 }) < 5.5) d = S.squad.door; // 스택 맨 뒤에서도 그 문에 명령할 수 있다
  if (!d) { let ba = 0.32; for (const o of G.doors) { if ((o.gone && !(o.brT > S.time)) || (o.open && !o.gone && !o.rooms.some((id) => id >= 0 && !G.rooms[id].cleared && !G.rooms[id].corridor))) continue; const x = o.x + 0.5, z = o.z + 0.5, l = dist(p, { x, z }); if (l > (o.brT > S.time ? 10 : 5)) continue; const a = Math.abs(angDiff(Math.atan2(x - p.x, z - p.z), p.ang)); if (a < ba && G.los(p.x, p.z, o.ns ? x : x + Math.sign(p.x - x) * 0.75, o.ns ? z + Math.sign(p.z - z) * 0.75 : z)) { ba = a; d = o; } } } // 조금 떨어져도 겨눈 문에는 명령할 수 있다
  S.ctxDoor = d;
  { const o = orderHud(), sq = S.squad, act = sq.mode === 'stack' && !sq.auto && sq.door === d ? { stack: 1, open: 2, bang: 3, breach: 4 }[sq.plan] : 0, T = (S.fT = fTarget()), H = S.tech, chip = (t) => (t.lk ? { chip: t.n, lk: 1, charges: S.charges } : { chip: t.n }), hide = wheel.on || (H && (H.pick || H.ctl || H.fin || H.aim)), own = T && T.k !== 'door'; S.fNo = !T && S.medkits <= 0 ? nearest(S.mates.filter((m) => m.down), p, 1.7) : null;
    hud.door(hide || (own && T.k !== 'chip') ? null : own ? { chip: T.n } : fight || p.gCh != null ? (T && !(o && !o.bad && !o.done) ? chip(T) : null) : d && d.home ? T && chip(T) : d ? { f: !!T && !T.lk, locked: d.locked, open: d.open, bangs: S.teamBangs, charges: S.charges, act } : null);
    hud.order(hide ? null : o, mode, !hide && !fight && !p.down && S.time - S.mdT < 2 && liveMates().length > 0); S.doorAct = act; goalMarks(); }
  hud.mini(G, S); hud.place(placeName(G, p.x, p.z), S.fd ? S.fd.pinTxt() : '');
}
const _fl = [], _fz = [];
function aimHud(dt) { // 조준점과 적 이름표 (매 프레임)
  S.doorMark.set(S.state === 'play' && !(S.tech && S.tech.ctl) ? S.ctxDoor : null, S.doorAct, S.time, S.player, S.mission.world && S.ctxDoor && S.ctxDoor.x > 142 ? 0.3 : 0); // 화물선 갑판은 문턱이 높다
  const p = S.player, on = S.state === 'play' && !S.cine && !S.hold && !S.paused && !S.eod && !wheel.on && !(S.tech && (S.tech.ctl || S.tech.pick || S.tech.fin)) && !(S.fd && (S.fd.open || S.fd.hq)) && !p.down, A = S.aim, ppm = Math.abs(scr(A.x + 1, A.z).x - scr(A.x, A.z).x) || 40;
  if (!on) { retFrame(dt, { on: false }); foeClear(); return; }
  const d = Math.hypot(A.x - p.x, A.z - p.z), c = scr(A.x, A.z), a = scr(p.x, p.z), l = Math.hypot(c.x - a.x, c.y - a.y) || 1, RR = p.mesh.userData.rig && p.mesh.userData.rig.rcl, w = p.w; let hot = false; _fl.length = _fz.length = 0;
  for (const e of S.reds) {
    const m = Math.hypot(e.x - A.x, e.z - A.z), hit = S.time - (e.fhT ?? -99); if (!e.alive) { if (GFX.foe && hit < 0.55 && e.hp <= 0 && e.mesh.visible && (!e.zed || G.los(p.x, p.z, e.x, e.z))) _fl.push({ e, m: 0, aim: 0 }); continue; } if (!e.mesh.visible || e.cuffed || e.state === 'surrender') continue; if (m < 0.75) hot = true; if (!GFX.foe) continue;
    const near = m < 0.95, r = Math.hypot(e.x - p.x, e.z - p.z); if (!(GFX.foe > 1 ? r < 24 : near || hit < 2.2 || false)) continue; if (e.zed && !G.los(p.x, p.z, e.x, e.z)) continue; _fl.push({ e, m: near ? m : m + 2 - (hit < 2.2 ? 1 : 0), aim: near ? 1 : 0 }); }
  _fl.sort((q, v) => q.m - v.m); _fl.length = Math.min(_fl.length, GFX.foe > 1 ? 12 : 5); let one = 0; for (const o of _fl) { if (o.aim && one++) o.aim = 0; const e = o.e, q = scr(e.x, e.z, e.alive ? (e.pr ? 0.75 : e.cr ? 1.5 : 1.98) * (e.sc || 1) : 1.2); o.x = q.x; o.y = q.y - 4 * UI.u; }
  if (S.tech && S.tech.ed.aimD) hot = true; foeFrame(_fl); const n = CLS[w.id];
  retFrame(dt, { on: true, x: mouse.x, y: mouse.y, gap: 0.95 * Math.hypot(spreadOf(p), kickOf(RR)) * d * ppm, hot, rl: p.reload > 0 ? 1 - p.reload / (p.w.reload * p.reloadMul) : null, kind: w.pellets ? 'shot' : w.pistol || n === 'pistol' ? 'pistol' : n === 'smg' ? 'smg' : 'rifle', ax: (c.x - a.x) / l, ay: (c.y - a.y) / l, side: RR ? Math.max(-0.05, Math.min(0.05, RR.y * 0.6)) * d * ppm : 0, low: p.ammo <= w.mag * 0.2 });
}
function updateTags() { // 머리 위 이름표·체력 (매 프레임 위치만 갱신)
  hud.tags(S.blues.map((b, i) => { const q = scr(b.x, b.z, 2.3); return { x: q.x, y: q.y, n: i + 1, name: (b.op && b.op.name) || b.call, hp: Math.max(0, b.hp / b.maxHp), ar: b.maxArmor ? b.armor / b.maxArmor : 0, down: b.down, me: b.isPlayer }; }).filter((o) => o.me || o.down || !(S.fd && S.fd.inBase)).concat(S.tech ? S.tech.hidBots(scr) : []));
}
function fxSolid(x, z) { // 연기·파편용 막힘 판정: 벽 + 닫힌 문
  const cx = Math.floor(x), cz = Math.floor(z); if (cx < 0 || cz < 0 || cx >= G.W || cz >= G.H) return true; const i = cx + cz * G.W;
  if (G.t[i] === 1) return true; if (G.win && G.win.has(i) && !G.win.get(i).open) return true; const id = G.door[i]; if (id >= 0) { const d = G.doors[id]; return !d.gone && !d.open; } return false;
}
const shipSolid = (x, z) => x < 143.1 || x > 153.9 || fxSolid(x, z); // 배 위: 쓰러진 몸이 난간 너머 바다 위에 뜨지 않게
const _tv = new THREE.Vector3(), offView = (e) => { _tv.set(e.x, 1, e.z).project(uiCam()); return _tv.z >= 1 || Math.abs(_tv.x) > 0.97 || Math.abs(_tv.y) > 0.97; };
function updateThreats(dt) { // 화면 밖에서 쏘는 적 → 화면 가장자리에 방향 화살표
  const out = [], W = innerWidth, H = innerHeight, m = 50 * UI.u, cx = W / 2, cy = H / 2, p = S.player;
  if (S.state === 'play') for (const e of S.reds) {
    if (!e.alive || e.state === 'surrender') continue;
    const shot = S.time - (e.fireT ?? -99), seen = e.mesh.visible && e.state === 'alert';
    if (shot > 2.2 && !(seen && dist(e, p) < 22)) continue;
    _tv.set(e.x, 1, e.z).project(uiCam()); const sx = (_tv.x + 1) / 2 * W, sy = (1 - _tv.y) / 2 * H;
    if (_tv.z < 1 && sx > m && sx < W - m && sy > m && sy < H - m) continue; // 화면 안이면 표시 안 함
    let dx = sx - cx, dy = sy - cy; if (_tv.z >= 1) { dx = -dx; dy = -dy; }
    const k = Math.min((cx - m) / Math.max(1e-3, Math.abs(dx)), (cy - m) / Math.max(1e-3, Math.abs(dy)));
    out.push({ x: cx + dx * k, y: cy + dy * k, a: Math.atan2(dy, dx), d: Math.round(dist(e, p)), fire: shot < 0.35, hot: shot <= 2.2, n: 1 });
  }
  if (S.state === 'play' && S.tech && S.tech.ed.n) for (const e of S.tech.ed.marks()) { _tv.set(e.x, e.y, e.z).project(uiCam()); const sx = (_tv.x + 1) / 2 * W, sy = (1 - _tv.y) / 2 * H; if (_tv.z < 1 && sx > m && sx < W - m && sy > m && sy < H - m) continue; let dx = sx - cx, dy = sy - cy; if (_tv.z >= 1) { dx = -dx; dy = -dy; } const k = Math.min((cx - m) / Math.max(1e-3, Math.abs(dx)), (cy - m) / Math.max(1e-3, Math.abs(dy))); out.push({ x: cx + dx * k, y: cy + dy * k, a: Math.atan2(dy, dx), d: e.d, fire: e.fire, hot: e.hot, n: 1, dr: e.dr }); } // 드론 소리가 나는 쪽
  out.sort((a, b) => a.d - b.d); const res = []; // 가까이 붙은 화살표는 하나로 묶고 "×n" 표시
  for (const o of out) { const q = !o.dr && res.find((r) => !r.dr && Math.abs(r.x - o.x) < 60 * UI.u && Math.abs(r.y - o.y) < 46 * UI.u); if (q) { q.n++; q.fire = q.fire || o.fire; q.hot = q.hot || o.hot; } else res.push(o); }
  hud.threats(res);
}
export const missionReady = () => Promise.all([S && S.ready, gunsReady()]); // 이 작전에 나온 총의 소리까지 받고 걷는다(길어도 4초)
export function holdMission(p) { const s = S; if (!s) return; s.ldHold = true; const go = () => { s.ldHold = false; if (S === s) sfx.fx('deploy'); }; p.then(go, go); } // 배치 화면이 걷힐 때까지 작전 시간을 멈춘다
function update(dt) { if (S && (S.hold || S.ldHold)) return; if (S && S.go0) { const q = S.go0; S.go0 = null; for (const f of q) f(); }
  S.time += dt; if (S.state === 'play') { updateObjectives(dt); S.rec.tick(); }
  if (S.solo && (S.solo.t -= dt) <= 0) { const d1 = S.solo.d; S.solo = null; if (!d1.gone) destroyDoor(d1, true); }
  if (S.bleed && S.state === 'play') { const bl = S.bleed, p = S.player; if (dist(bl.m, p) < 1.8) bl.t -= dt; else if ((bl.far = (bl.far || 0) + dt) > 25) { S.bleed = null; end(false); return; }
    if (bl.m.down) { const m2 = nearest(liveMates(), p, 99); if (m2) { bl.m = m2; bl.t = Math.max(bl.t, 3); bl.far = 0; } else { S.bleed = null; end(false); } }
    else if (bl.t <= 0) { S.bleed = null; const had = S.medkits > 0; if (had) S.medkits--; p.down = false; p.hp = had ? 70 : 45; p.armor = Math.max(p.armor, p.maxArmor * 0.4); p.stun = 0; p.inv = S.time + 2.5; radio(bl.m.call, '리더 소생 완료. 전투 복귀.'); hud.banner('', S.revived < revMax() ? `응급 소생 — 기회 ${revMax() - S.revived}번 남음` : '응급 소생 — 마지막 기회였다'); } }
  ndc.set((mouse.x / innerWidth) * 2 - 1, -(mouse.y / innerHeight) * 2 + 1); rayc.setFromCamera(ndc, uiCam());
  if (rayc.ray.intersectPlane(aimPlane, tmpV)) { S.aim.x = tmpV.x - (S.shx || 0); S.aim.z = tmpV.z - (S.shz || 0); if (S.tech && S.tech.ed.n) S.tech.ed.snap(mouse.x, mouse.y); } // 화면이 흔들려도 조준점은 흔들리지 않는다
  if (window.__aimT) { S.aim.x = window.__aimT.x; S.aim.z = window.__aimT.z; } // 자동 플레이테스트용 조준 훅
  const p = S.player;
  if (S.state === 'play') {
    p.fireCd -= dt; if (p.stun > 0) p.stun -= dt; if (p.reload > 0 && (p.reload -= dt) <= 0) p.ammo = p.w.mag;
    updatePlayer(dt); updateSquad(dt);
    for (const m of S.mates) updateMate(m, dt);
    for (const e of S.reds) if (e.alive && !e.zed) updateEnemy(e, dt);
    S.vt.step(dt); S.vt.hint(dt);
    separate();
    for (let i = S.bangs.length - 1; i >= 0; i--) { const b = S.bangs[i]; b.t += dt; bangFly(b, dt); if (b.t > (b.fuse || 1.25)) { detonate(b); S.bangs.splice(i, 1); } }
    if (S.fo) S.fo.update(dt); stepActs(dt); stepAid(dt); S.qk.step(dt);
    if ((S.tick.reveal -= dt) <= 0) { S.tick.reveal = 0.15; updateReveal(); }
    markCover(); if ((S.tick.seen = (S.tick.seen || 0) - dt) <= 0) { S.tick.seen = 0.05; updateSeen(); } if (!S.z) sightStep(dt, S.tech && S.tech.eye ? S.blues.concat(S.tech.eye) : S.blues, SEEN);
    if ((S.tick.cuff -= dt) <= 0) { S.tick.cuff = 0.25; autoCuff(); }
    if ((S.tick.end -= dt) <= 0) { S.tick.end = 0.4; checkEnd(); }
    hintStep();
    if ((S.tick.hud -= dt) <= 0) { S.tick.hud = 0.12; updateHud(); }
  }
  if (S.z) S.z.update(dt); if (S.fd && S.state === 'play') S.fd.update(dt); if (S.tech) S.tech.update(dt);
  // 연출
  S.blood.update(dt); for (const u of S.units) if (u.alive && !u.down && u.maxHp && u.hp < u.maxHp * 0.55 && u.moving && u.mesh.visible && S.time > (u.trT || 0)) { u.trT = S.time + rnd(0.3, 0.8); S.blood.trail(u.x, u.z); }
  S.FX.update(dt, camera, PX.on && PX.rt ? PX.rt.height : renderer.domElement.height * GFX.s, fxSolid, S.units, S.tech && S.tech.list, S.player);
  updateThreats(dt); updateMarks(S, uiCam()); if (S.player) hud.compass((PI - S.player.ang) * 180 / PI);
  for (let i = S.fx.length - 1; i >= 0; i--) { const f = S.fx[i]; f.life -= dt; if (f.grow) { const k = 1 - f.life / f.max; f.m.scale.setScalar(1 + k * f.grow * 3); f.m.material.opacity = (f.op || 0.7) * (1 - k); } if (f.life <= 0) { scene.remove(f.m); if (f.own) f.m.material.dispose(); S.fx.splice(i, 1); } }
  for (let i = S.fades.length - 1; i >= 0; i--) { const r = S.fades[i]; r.fog.material.opacity -= dt * 3.5; if (r.fog.material.opacity <= 0) { r.fog.visible = false; S.fades.splice(i, 1); } }
  S.flashLight.intensity *= Math.pow(0.0001, dt * 4); for (let i = S.mzl.length - 1; i >= 0; i--) { const o = S.mzl[i]; if (o.n) o.t += dt; o.n = 1; if (o.t > 0.12) S.mzl.splice(i, 1); }
  for (const d of G.doors) { if (d.gone) continue; S.pr.door(d, dt); } S.pr.step(dt); if (S.wave) S.wave.step(dt);
  for (const u of S.units) {
    u.mesh.position.set(u.x, 0, u.z); u.va = u.isPlayer ? u.ang : turnAng(u.va == null ? u.ang : u.va, u.ang, 16 * dt); u.mesh.rotation.y = u.va;
    if (dt > 0) { const vx = (u.x - (u.px == null ? u.x : u.px)) / dt, vz = (u.z - (u.pz == null ? u.z : u.pz)) / dt, k = Math.min(1, dt * 10); u.px = u.x; u.pz = u.z; u.svx = (u.svx || 0) + (vx - (u.svx || 0)) * k; u.svz = (u.svz || 0) + (vz - (u.svz || 0)) * k; }
    const ch = u.mesh.userData.ch;
    if (u.mesh.userData.rig) poseUnit(u, dt);
    else if (ch) {
      if (!u.alive || u.down) playAnim(ch, 'Death', { once: true });
      else if ((u.stun > 0 && u.team !== 'blue') || u.flinch > S.time) playAnim(ch, u.flinch > S.time ? 'HitRecieve_2' : 'HitRecieve', { fade: 0.06 });
      else if (u.team === 'civ' || u.team === 'npc' || u.state === 'surrender') playAnim(ch, 'Idle');
      else { // 실제 이동 속도·방향에 맞춘 보행 모션: 걷기/달리기/옆걸음/뒷걸음, 발 속도 동기화
        const spd = Math.hypot(u.svx || 0, u.svz || 0), rel = spd > 0.2 ? angDiff(Math.atan2(u.svx, u.svz), u.ang) : 0, ar = Math.abs(rel);
        let lc = spd < (u.loco && u.loco !== 'idle' ? 0.25 : 0.5) ? 'idle' : ar > 2.3 ? 'back' : ar > 0.95 ? (rel > 0 ? 'left' : 'right') : spd > (u.loco === 'run' ? 2.6 : 3.2) ? 'run' : 'walk';
        if (lc !== u.loco && S.time - (u.locoT || -9) < 0.22) lc = u.loco || lc; else if (lc !== u.loco) { u.loco = lc; u.locoT = S.time; }
        const cl = (v, a, b) => Math.max(a, Math.min(b, v));
        if (lc === 'idle') playAnim(ch, 'Idle_Gun_Pointing', { fade: 0.25 });
        else if (lc === 'walk') playAnim(ch, 'Walk', { fade: 0.22, speed: cl(spd / 1.75, 0.55, 1.7) });
        else if (lc === 'run') { const sp = spd > 4.25 && ch.acts.Sprint; playAnim(ch, sp ? 'Sprint' : ch.acts.Run ? 'Run' : 'Run_Shoot', { fade: 0.22, speed: cl(spd / (sp ? 5.4 : 3.8), 0.6, 1.15) }); } // UAL 실사 조깅·질주 (팔은 IK가 총에 붙임)
        else if (lc === 'back') playAnim(ch, 'Run_Back', { fade: 0.22, speed: cl(spd / 3.6, 0.45, 1.0) });
        else playAnim(ch, lc === 'left' ? 'Run_Left' : 'Run_Right', { fade: 0.22, speed: cl(spd / 3.8, 0.45, 1.0) }); }
      if (u.mesh.visible) ch.mixer.update(dt);
      if (ch.arms && u.team !== 'civ' && u.alive && !u.down && u.mesh.visible) { // 양손을 총에 붙이는 IK + 반동
        const gn = u.mesh.userData.gun, sur = u.state === 'surrender';
        if (gn && gn.userData.base) { const B = gn.userData.base, k = u.kick = (u.kick || 0) * Math.exp(-dt * 16); gn.visible = !sur; gn.position.set(B[0], B[1] + k * 0.012, B[2] - k * 0.045); gn.rotation.x = -k * 0.05; }
        if (sur || !gn || !gn.userData.base || !gripArms(ch, gn, u.mesh.quaternion)) poseArms(ch, u.mesh.quaternion, sur ? 'hands' : 'ready'); }
      if (ch.soldier) { // 코드 기반 자세: 총 파지·투항 시 손 들기·쓰러짐
        const fallen = !u.alive || u.down, b = u.mesh.userData.body;
        b.rotation.x += ((fallen ? -PI / 2 : 0) - b.rotation.x) * Math.min(1, dt * 7); b.position.y += ((fallen ? 0.16 : 0) - b.position.y) * Math.min(1, dt * 7);
        if (!fallen && u.mesh.visible) poseArms(ch, u.mesh.quaternion, u.state === 'surrender' ? 'hands' : 'ready');
      }
    } else { const lg = u.mesh.userData.legs, sw = u.moving && u.alive && !u.down ? Math.sin(u.walk * 2.6) * 0.55 : 0; lg[0].rotation.x = sw; lg[1].rotation.x = -sw; }
    if (u.light) { if (u.light.userData.i0 == null) u.light.userData.i0 = u.light.intensity; u.light.intensity = 40 * (u.wlight || 1) * (u.down ? 0 : u.ltK ?? 1); }
    if (u.cone) { u.cone.visible = !u.down && (u.ltK ?? 1) > 0.5 && !(S.town && (u.dk ?? 0) < 0.5); if (u.cone.visible) updateCone(u.cone, u, u.isPlayer ? 1.9 : 1.0, u.isPlayer ? 17 : 7); }
  }
  if (S.town) { const sx = Math.round(camT.x), sz = Math.round(camT.z); S.sun.position.set(sx - 22, 19, sz + 13); S.sun.target.position.set(sx, 0, sz); S.sun.target.updateMatrixWorld(); }
  S.lookK = (S.lookK || 0) + ((mouse.look ? 1 : 0) - (S.lookK || 0)) * Math.min(1, dt * 7); // 오른쪽 클릭 홀드: 조준 방향으로 멀리 보기
  frameView(dt, p); { const ax = S.aim.x - p.x, az = S.aim.z - p.z, al = Math.hypot(ax, az), lead = (0.16 * Math.max(0, 1 - 2.5 / (al || 1)) + 0.44 * S.lookK) * (1 - 0.6 * S.fv.k * (1 - S.lookK)); camT.lerp(tmpV.set(p.x + ax * lead + S.fv.x, 0, p.z + az * lead + S.fv.z), 1 - Math.exp(-dt * 5)); } // 가까운 곳을 겨눌 때는 화면이 따라 움직이지 않는다
  S.shake *= Math.pow(0.002, dt); { const w = S.kickW || 27, n = Math.ceil(dt * 240) || 1, h = dt / n; for (let i = 0; i < n; i++) { S.kickV = (S.kickV || 0) + (-w * w * (S.kickT || 0) - 1.1 * w * (S.kickV || 0)) * h; S.kickT = Math.min(0.6, (S.kickT || 0) + S.kickV * h); } } const sk = GFX.shake, shx = S.shx = sk * (Math.sin(S.time * 47) * 0.4 * S.shake - (S.kickX || 0) * S.kickT), shz = S.shz = sk * (Math.sin(S.time * 39 + 1.7) * 0.4 * S.shake - (S.kickZ || 0) * S.kickT); // 사격 반대 방향으로 카메라가 튄다
  { const k = 1 - Math.exp(-dt * 16); camDist += (cam.d - camDist) * k; cam.y += (cam.yaw - cam.y) * k; cam.p += (cam.pit - cam.p) * k; }
  S.punch = (S.punch || 0) * Math.exp(-dt * 13); const cd = camDist * ((S.fv && S.fv.s) || 1) * (1 - 0.0065 * S.punch * GFX.shake) * (1 + 0.22 * (S.lookK || 0)) * (PX.on ? PX.k : 1); const fov = PX.on ? 8 : 40; if (camera.fov !== fov) { camera.fov = fov; camera.far = PX.on ? 600 : 200; camera.near = PX.on ? 20 : 0.5; camera.updateProjectionMatrix(); } { const D = 24.88 * cd, h = Math.cos(cam.p) * D; camera.position.set(camT.x + shx + Math.sin(cam.y) * h, Math.sin(cam.p) * D, camT.z + shz + Math.cos(cam.y) * h); } camera.lookAt(camT.x + shx, 0.8, camT.z + shz); if (S.kickR) camera.rotation.z += S.kickR * S.kickT * sk; if (S.cine) cineCam(dt, p);
  const rdt = S.rdt || dt; S.rdt = 0; joltCam(camera, rdt, cam.yaw, GFX.shake); shockStep(dt, camera, rdt); if (S.tech) S.tech.cam(dt); // 폭발: 묵직하게 흔들렸다가 가라앉는다
}
// 교전 구도: 나를 볼 수 있는 적이 화면 안에 들어오도록 시야를 넓히고 중심을 옮긴다. 넓힐 때는 빠르게, 되돌릴 때는 천천히
const FOVT = Math.tan(PI / 9);
function frameView(dt, p) {
  const f = S.fv || (S.fv = { x: 0, z: 0, s: 1, k: 0, t: 0, gs: 1, gx: 0, gz: 0, gk: 0, hold: 0 }), D = 24.88 * camDist, sy = Math.sin(cam.y), cy = Math.cos(cam.y), asp = innerWidth / innerHeight;
  const hw = FOVT * asp * D * 0.86, up = (D * 0.342 / Math.sin(cam.p - 0.349)) * 0.84, dn = (D * 0.342 / Math.sin(Math.min(PI - 0.4, cam.p + 0.349))) * 0.68, base = (up - dn) / 2; // 아래쪽은 화면 정보에 가려지는 만큼 뺀다
  if ((f.t -= dt) <= 0) {
    f.t = 0.1; let r0 = 0, r1 = 0, f0 = 0, f1 = 0, n = 0;
    if (GFX.auto && !p.down) for (const e of S.reds) {
      if (e.zed || !e.alive || e.cuffed || e.state === 'surrender' || e.state === 'idle') continue; const d = dist(e, p), hot = S.time - (e.fireT ?? -9) < 1.5; if (d > 24 || !(hot || e.mesh.visible) || (!hot && !G.los(p.x, p.z, e.x, e.z))) continue;
      const dx = e.x - p.x, dz = e.z - p.z, r = dx * cy - dz * sy, q = -(dx * sy + dz * cy); r0 = Math.min(r0, r); r1 = Math.max(r1, r); f0 = Math.min(f0, q); f1 = Math.max(f1, q); n++; }
    const s = Math.max(1, Math.min(1.5, Math.max(1, 1.35 / camDist), Math.max((r1 - r0 + 2) / (2 * hw), (f1 - f0 + 2) / (up + dn), (r1 + 1) / (1.5 * hw), (1 - r0) / (1.5 * hw), (f1 + 1) / (0.75 * (up + dn)), (1 - f0) / (0.75 * (up + dn)))));
    if (n) { const mr = hw * s * 0.5, mf = (up + dn) / 2 * s * 0.5, cr = Math.max(-mr, Math.min(mr, (r0 + r1) / 2)), cf = Math.max(-mf, Math.min(mf, (f0 + f1) / 2)), out = r1 > hw || -r0 > hw || f1 > up || -f0 > dn; if (out || f.gk) { f.gs = Math.max(s, f.gk && S.time < f.hold ? f.gs : 1); f.gx = cr; f.gz = cf; f.gk = 1; f.hold = S.time + 1.2; } }
    else if (S.time > f.hold) { f.gs = 1; f.gx = f.gz = 0; f.gk = 0; }
  }
  const b = -base * f.s, R = f.gx, F = f.gk ? f.gz + b : b, wx = R * cy - F * sy, wz = -R * sy - F * cy, k1 = 1 - Math.exp(-dt * (f.gs > f.s ? 5 : 1.3)), k2 = 1 - Math.exp(-dt * (f.gk ? 4.5 : 1.6));
  f.s += (f.gs - f.s) * k1; f.x += (wx - f.x) * k2; f.z += (wz - f.z) * k2; f.k += (f.gk - f.k) * k2;
}
// 유닛 상태 → 리그 입력 (보행·조준·재장전·피격·투항·결박·사망)
const RO = {}, SW = { k: 0, pistol: false, prev: null };
function poseUnit(u, dt) {
  const ud = u.mesh.userData, rig = ud.rig, dead = !u.alive || u.down, sur = u.state === 'surrender', civ = u.team === 'civ', o = RO;
  if (u.kick) { rigKick(rig, u.w, ud.gun); u.kick = 0; } if (u.team === 'blue' && !u.rdy && !dead && S.state === 'play' && S.time > (u.rdD ?? (u.rdD = u.isPlayer ? 0.7 : rnd(0.9, 2.4)))) { u.rdy = 1; if (S.time < 6 && !S.fired) rigReady(rig); }
  if (u.swT > 0) { u.swT -= dt; if (u.swT <= 0) { u.swT = 0; if (ud.prevG) { ud.prevG.visible = false; ud.prevG = null; } } } if (!u.isPlayer && u.th != null && !dead) { u.th = u.hold ? Math.min(1, u.th + dt / 0.42) : u.th + dt / 0.4; if (u.th >= 2) { u.th = null; u.thGo = null; } }
  if (u.flinch && u.flinch !== rig.fl) { rig.fl = u.flinch; rigHit(rig, u.hitA == null ? null : u.hitA - u.va, (u.hitK || 1) * (u.imp < 2.5 ? 0.75 : 1)); } if (u.rhT && u.rhT !== rig.rhT) { rig.rhT = u.rhT; rigNudge(rig, u.rhA - u.va, u.rhK); }
  if (sur) u.srT = (u.srT || 0) + dt; else u.srT = 0;
  if (!u.mesh.visible && !dead) { rig.hid = (rig.hid || 0) + dt; return; } // 안 보이는 유닛은 자세 계산 생략. 다시 보일 때 이을지 새로 시작할지는 rig.js 가 정한다
  if (u.reload > 0) { if (!u.rl0 || u.reload > u.rl0) u.rl0 = u.reload; } else u.rl0 = 0;
  o.x = u.x; o.z = u.z; o.yaw = u.va; o.vx = u.svx || 0; o.vz = u.svz || 0; o.dead = dead; o.gun = ud.gun; o.wid = ud.gun ? ud.gun.userData.wid : null; o.look = 0;
  o.reload = u.rl0 ? 1 - u.reload / u.rl0 : null; o.empty = u.ammo <= 0; o.stun = u.stun > 0 && u.team !== 'blue';
  const A = u.act, cz = (a, b) => { const t = Math.max(0, Math.min(1, (A.k - a) / (b - a))); return t * t * (3 - 2 * t); }; o.act = null; o.hL = o.hR = null; o.hi = 0;
  if (civ) { o.hands = u.cuffed ? (S.time - (u.freeT ?? -99) < 4.2 ? 'rub' : 'free') : 'tied'; o.kneel = u.cuffed ? 0 : 1; if (!u.cuffed) o.look = Math.sin(S.time * 0.7 + u.x * 3) * 0.4 + Math.sin(S.time * 7.3 + u.z) * 0.02; } // 겁에 질려 두리번거린다
  else if (sur) { o.hands = 'up'; o.kneel = u.srT > 0.85 || u.cuffed ? 1 : 0; o.hi = Math.max(0, Math.min(1, (1.9 - u.srT) / 0.6)); const c = A && A.kind === 'cuff'; if (u.cuffed) o.hL = o.hR = 1; else if (c) { o.hR = cz(0.2, 0.36); o.hL = cz(0.42, 0.58); } } // 총을 놓고 두 손을 든 뒤 무릎을 꿇고 뒤통수에 깍지
  else { o.hands = 'gun'; o.kneel = 0; }
  if (A && A.by === u) { const tr = A.t.mesh.userData.rig; if (tr && ud.rig && ud.gun) { const W = ud.actW || (ud.actW = { L: new THREE.Vector3(), R: new THREE.Vector3() }); o.act = W; W.kind = A.kind; W.k = A.k;
    const loc = (n, v) => { bonePos(tr, n, v); const s = Math.sin(A.t.va ?? A.t.ang), c = Math.cos(A.t.va ?? A.t.ang), wx = A.t.x + v.x * c + v.z * s - u.x, wz = A.t.z - v.x * s + v.z * c - u.z, s2 = Math.sin(u.va), c2 = Math.cos(u.va); v.set(wx * c2 - wz * s2, v.y, wx * s2 + wz * c2); };
    if (A.kind === 'aid') { loc('chest', W.L); W.R.copy(W.L); W.w = cz(0, 0.12) * (1 - cz(0.88, 1)); W.bend = 0; W.kn = 1 - cz(0.9, 1); const pr = Math.sin(A.k * 30) * 0.02 * (A.k > 0.5 && A.k < 0.84 ? 1 : 0.25); W.L.y += 0.12 + pr; W.R.y += 0.12 - pr * (A.k < 0.5 ? 2 : -1); W.L.x += 0.05; W.R.x -= 0.05; W.L.z -= 0.03; }
    else { loc('haL', W.L); loc('haR', W.R); W.kn = 0; W.w = cz(0, 0.12) * (1 - cz(0.88, 1));
      if (A.kind === 'cuff') { W.bend = cz(0.22, 0.4) * (1 - cz(0.8, 0.95)); const tug = Math.sin(cz(0.6, 0.76) * PI); W.L.x += 0.02 + 0.09 * tug; W.R.x -= 0.02 + 0.09 * tug; W.L.y += 0.02 + 0.04 * tug; W.R.y += 0.02 + 0.04 * tug; W.L.z -= 0.05; W.R.z -= 0.05; if (A.k > 0.76) { const v = ud.actS || (ud.actS = new THREE.Vector3()); loc('uaL', v); v.y += 0.1; v.z -= 0.06; W.L.lerp(v, cz(0.76, 0.84)); } }
      else { W.bend = cz(0, 0.14) * (1 - cz(0.56, 0.74)); W.knife = A.k > 0.1 && A.k < 0.56; if (A.k < 0.52) { const s = A.k > 0.2 && A.k < 0.48 ? Math.sin(A.k * 90) : 0; W.R.lerpVectors(W.R, W.L, 0.5); W.R.y += 0.05 + s * 0.012; W.R.z -= 0.06 - s * 0.03; W.R.x -= 0.05; W.L.y += 0.03; W.L.z -= 0.05; }
        if (A.k > 0.5) { const v = ud.actS || (ud.actS = new THREE.Vector3()), g = cz(0.5, 0.6); loc('faL', v); v.x += 0.05; v.z -= 0.04; W.L.lerp(v, g); loc('uaR', v); v.y -= 0.08; v.z -= 0.09; W.R.lerp(v, g); } } } } }
  else if (u.hg === 'radar' && !dead && ud.gun) o.act = S.tech.hand.pose(u, dt);
  else if (u.pad > 0.01 && !dead && ud.gun) o.act = S.tech.padPose(u, dt); // 무릎 꿇고 조종기를 든다
  else if (S.bleed && S.bleed.m === u && dist(u, S.player) < 1.8) { const W = ud.actW || (ud.actW = { L: new THREE.Vector3(), R: new THREE.Vector3() }), dx = S.player.x - u.x, dz = S.player.z - u.z, d = Math.min(0.62, Math.hypot(dx, dz)), t = S.time * 9; u.ang = Math.atan2(dx, dz); W.kind = 'aid'; W.k = 0.6; W.w = 1; W.kn = 1; W.bend = 0; W.knife = false; W.L.set(0.05, 0.36 + Math.sin(t) * 0.025, d); W.R.set(-0.05, 0.37 + Math.sin(t) * 0.025, d + 0.03); o.act = W; } // 리더 소생: 가슴 압박
  const hot = S.time - (u.fireT ?? -99) < 2.5; // 교전 중이면 견착, 아니면 로우 레디
  o.aim = u.team === 'blue' ? (u.isPlayer || u.target || hot || S.squad.mode === 'entry' || S.squad.mode === 'stack' ? 1 : 0.0) : u.state === 'idle' || u.calm ? 0 : 1;
  if (!u.isPlayer && o.aim < 0.5 && !dead && o.hands === 'gun') { if (!(u.lkT > S.time)) { u.lkT = S.time + rnd(0.7, 2.4); u.lkG = Math.random() < 0.3 ? 0 : rnd(-0.85, 0.85); } u.lk = (u.lk || 0) + ((u.lkG || 0) - (u.lk || 0)) * (1 - Math.exp(-5.5 * dt)); o.look = u.lk; } else u.lk = 0; // 경계: 고개를 돌려 구역을 훑는다
  o.crouch = u.team === 'blue' && !u.isPlayer && S.squad.mode === 'stack' ? 0.45 : u.reload > 0 ? 0.3 : u.down ? 0 : hot ? 0.18 : 0;
  const brc = !dead && !u.isPlayer && u.brace > S.time && u.th == null && !u.target; if (brc) { const s = S.squad.door ? angDiff(Math.atan2(S.squad.door.x + 0.5 - u.x, S.squad.door.z + 0.5 - u.z), u.va) : 1; o.crouch = 0.62; o.kn1 = 0; o.aim = 0; o.look = s > 0 ? -1 : 1; o.brace = 1; } else o.brace = 0; // 폭발 직전: 몸을 낮추고 고개를 돌린다
  o.rlE = u.rlE; o.rlN = u.rlN; o.th = dead ? null : u.th; o.sling = ud.sling; o.sw = u.swT > 0 && !dead ? SW : null; if (o.sw) { SW.k = 1 - u.swT / SWAP_T; SW.pistol = !!ud.sling; SW.prev = ud.prevG; }
  if (ud.holG) ud.holG.visible = ud.gun && ud.gun.userData.wid === 'g19' ? !!o.sw && SW.k < 0.36 : !(o.sw && SW.k < 0.42); if (ud.prevG) ud.prevG.visible = !!o.sw && SW.k < 0.44; if (ud.gun) ud.gun.visible = !sur && !(o.sw && SW.pistol && SW.k < 0.36);
  const still = (u.svx || 0) ** 2 + (u.svz || 0) ** 2 < 0.05; u.kn = u.team === 'blue' && !u.isPlayer && still && !u.th && ((S.squad.mode === 'follow' && u.sec && !u.target && S.time - (u.stT ?? S.time) > 0.5) || (S.squad.mode === 'hold' && S.time - (u.stT ?? S.time) > 0.7) || (S.squad.mode === 'stack' && S.squad.plan === 'stack' && S.squad.t > 1.2)) && S.mates.indexOf(u) % 2 === 0; if (!still) u.stT = S.time; else if (u.stT == null) u.stT = S.time; o.kn1 = u.kn ? 1 : 0; if (u.kn && !brc) o.crouch = 0; if (brc) o.kn1 = 0; // 대기·스택 때 한 명 걸러 무릎쏴(높낮이 사격)
  if (u.team === 'blue' && !u.isPlayer && !dead && !S.player.down && still) { const q = S.player, dx = u.x - q.x, dz = u.z - q.z, al = dx * Math.sin(q.ang) + dz * Math.cos(q.ang), la = Math.abs(dx * Math.cos(q.ang) - dz * Math.sin(q.ang)); if (al > 0.3 && al < 7 && la < 0.55 && S.time - (q.fireT ?? -9) < 1.5) { o.crouch = Math.max(o.crouch, 0.8); o.kn1 = 0; } } // 대장 사선 아래로 몸을 낮춘다
  if (u.sec && !dead && !u.eas) o.aim = Math.max(o.aim, S.squad.mode === 'follow' || S.squad.mode === 'hold' ? 0.75 : 0);
  if (u.team === 'blue' && !u.isPlayer && !dead && !u.target) { if ((u.muzT = (u.muzT || 0) - dt) <= 0) { u.muzT = 0.05; const mz = blueInLine(u, u.va ?? u.ang, 3, S.squad.mode === 'stack' && S.squad.ex == null ? 0.7 : 0.5) || blueInLine(u, u.faceAng ?? u.ang, 2.2, 0.35); if (mz) u.muzU = S.time + 0.2; u.muz = mz || u.muzU > S.time ? 1 : 0; } if (u.muz) { o.aim = 0; o.quick = 1; } } // 총구 규율: 앞에 아군이 있으면 총구를 내린다
  o.hv = 0; if (!u.muz) o.quick = 0; o.pro = u.team === 'blue' || !!u.vet; o.hi = 0; if (u.team === 'blue' && !dead && o.hands === 'gun') readyPose(u, o, hot, dt); // 로우·하이 레디 자동 전환
  if (S.gd && u.gx && still && !u.target && !u.act && !dead && S.time - (u.stT ?? S.time) > 0.5) { const w = !u.close; o.kn1 = w ? 1 : 0; if (w) o.crouch = 0; else o.crouch = Math.max(o.crouch, 0.35); } // 엄호: 바깥은 무릎 꿇고, 곁의 경호는 자세를 낮춰 선다
  if (o.act) { o.aim = 0; o.kn1 = o.act.kind === 'pad' ? 1 : o.act.kn; o.crouch = 0.62 * o.act.bend; o.look = 0; } else if (u.heal) o.crouch = Math.max(o.crouch, 0.35); o.heal = u.heal ? u.heal.t : null;
  o.prone = 0; if (!dead && !civ && !sur && !o.act && !brc && u.cr && !(u.sprint)) { const up = !low(u), cv = coverNear(u) != null; if (still && !up) { o.kn1 = 1; o.crouch = cv ? 0.75 : 0.3; } else { o.kn1 = 0; o.crouch = Math.max(o.crouch, up ? 0.7 : 1.35); } if (u.pr) { o.prone = 1; o.kn1 = 0; o.crouch = 0.5; } } // 앉기: 멈추면 한쪽 무릎, 움직이면 낮은 걸음, 쏠 때는 상체만 내민다
  o.shd = u.shd || null; if (u.cg) S.fd.cargo.pose(u, dt, o); o.solid = u.x > 142.8 && S.mission.field ? shipSolid : fxSolid; o.imp = u.imp || 2.2; o.car = G.box && G.box(u.x, u.z, 2.6) ? G.box : null; o.boxes = !u.alive && S.pr ? S.pr.boxes : null; /* 모두가 함께 쓰는 o 라 매번 정한다. 쓰러졌지만 살아 있는 대원은 손보는 자세가 바닥 높이라 가구에 얹지 않는다 */
  if (rig.ges && (rig.ges.q || rig.ges.w)) touchAim(u, rig.ges);
  o.vl = u.vl && !dead ? S.vt.pose(u) : null; if (o.vl) { o.vx = o.vz = 0; o.crouch = o.kn1 = o.prone = 0; o.aim = 0; o.hi = 0; o.act = null; o.reload = null; }
  { let n = 0; if (o.hands === 'gun' && !dead) for (const b of S.units) { if (b === u || !b.alive || b.down || n > 7) continue; const a = b.x - u.x, d = b.z - u.z; if (a * a + d * d < 1.1) { crowd.x[n] = b.x; crowd.z[n++] = b.z; } } crowd.n = n; o.near = crowd; }
  updateRig(rig, dt, o); if (o.vl) S.vt.feet(u, rig); if (!dead && S.state === 'play') { for (const n of rig.steps) footfall(u, n); if (!civ) kitSound(u, dt); } if (!dead) brassFeet(rig, dt); if (rig.ev.length) { const d = dist(u, S.player), los = u.isPlayer || G.los(u.x, u.z, S.player.x, S.player.z), v = u.isPlayer ? 0.62 : d < 13 ? Math.max(0.05, 0.42 - d / 32) * (los ? 1 : 0.5) : 0, pn = u.isPlayer ? 0 : Math.max(-0.8, Math.min(0.8, (u.x - S.player.x) / 8));
    for (const n of rig.ev) { if (n === 'pump' && !(u.reload > 0) && u.w.pellets) ejectBrass(u, u.ang); if (n === 'magdrop' && ud.gun.userData.mags && ud.gun.userData.mags.length) S.FX.gun.mag(ud.gun.userData.mags.map((m) => m.o), (u.svx || 0) * 0.6 + rnd(-0.2, 0.2), (u.svz || 0) * 0.6 + rnd(-0.2, 0.2), u.va ?? u.ang, magSnd); if (v) sfx.foley(n, ud.gun.userData.wid, v, { pan: pn, lp: los ? 0 : 900 }); } rig.ev.length = 0; }
  if (u.heat > 0) { u.heat = Math.max(0, u.heat - dt * 2.2); const since = S.time - (u.fireT || -9); if (!dead && u.heat > 4 && since > 0.12 && since < 2.2 && (u.wsT = (u.wsT || 0) - dt) <= 0) { u.wsT = 0.07; S.FX.gun.wisp(muzzlePos(u, u.ang)); } }
}
// 준비 자세: 정리된 방·아군이 앞에 있으면 로우 레디(총구 아래), 문 앞 대기·돌입 중 앞사람 뒤에서는 하이 레디(총구 위), 위협이 있으면 바로 견착
function readyPose(u, o, hot, dt) {
  const md = S.squad.mode, D = S.ctxDoor;
  if (!u.isPlayer) { o.hi = o.aim < 0.5 && !o.brace && !o.act && !u.target && (md === 'stack' || md === 'entry') ? 1 : 0; o.hv = o.hi && md === 'stack' && u.muz ? 1 : 0; u.rd = o.hi ? 2 : o.aim < 0.5 ? 1 : 0; return; }
  const r = G.roomAt(u.x, u.z); if ((u.rdC = (u.rdC || 0) - dt) <= 0) { u.rdC = 0.1; u.muz2 = friendlyInLine(u, u.va ?? u.ang, 2.4); u.thr = S.units.some((e) => (e.team === 'red' || e.team === 'zed') && e.alive && !e.down && e.state !== 'surrender' && e.state !== 'cuffed' && e.mesh.visible && dist(e, u) < 16) || !!(S.z && (S.mission.zombie || S.z.list.some((e) => e.alive && e.state !== 'idle' && dist(e, u) < 14))); }
  if (hot || mouse.down || mouse.look || u.thr || u.reload > 0 || u.th != null) { u.rdT = S.time; u.rd = 0; return; }
  const door = D && !D.open && !D.gone && Math.hypot(D.x + 0.5 - u.x, D.z + 0.5 - u.z) < 1.7, calm = S.time - (u.rdT ?? 0) > 1.1 && r && r.cleared;
  if (md !== 'entry' && door && S.time - (u.rdT ?? 0) > 0.5) { o.aim = 0; o.hi = 1; u.rd = 2; } else if (md === 'entry' ? u.muz2 : calm || u.muz2) { o.aim = 0; o.hi = md === 'entry' ? 1 : 0; u.rd = o.hi ? 2 : 1; } else u.rd = 0;
}
// 조명맵에 넣을 동적 광원: 총구 화염·폭발, 대원 웨폰 라이트, 플레이어 라이트가 벽에 부딪혀 튕기는 빛
const DYN = [], dayK = (u) => { if (!S.town) return 1; const r = G.roomAt(u.x, u.z), w = r && r.outdoor ? 0.8 : 1; u.dk = (u.dk ?? w) + (w - (u.dk ?? w)) * 0.06; if (Math.abs(u.dk - w) < 0.02) u.dk = w; return u.dk; }; 
function giDyn() {
  DYN.length = 0; const f = S.flashLight, p = S.player;
  if (f.intensity > 0.05) { const k = f.intensity * 0.55; DYN.push({ x: f.position.x, z: f.position.z, h: 1.1, r: Math.max(6, f.distance), c: [f.color.r * k, f.color.g * k, f.color.b * k], body: 1 }); }
  let mk = 1; if (S.fo && S.mzl.length) { let s = 0, c = 1; for (const o of S.mzl) if (!o.sup) { s += o.k * mzLv(o); c = Math.min(c, S.fo.cap(o.x, o.z), o.u ? S.fo.cap(o.u.x, o.u.z) : 1); } if (c < 1) mk = Math.min(1, 13 * c / Math.max(13 * c, s)); } // 밝은 바닥 방: 여러 총구 불빛을 합친 밝기에 한도를 둔다. 어두운 바닥은 그대로
  S.mzS = Math.min(1, f.intensity / 30); for (const o of S.mzl) { const k = o.k * mzLv(o) * mk; if (k > 0.05) { DYN.push({ x: o.x, z: o.z, h: o.h, r: o.r, c: [o.c[0] * k, o.c[1] * k, o.c[2] * k], body: 1 }); if (!o.sup) S.mzS = 1; } }
  for (const m of S.mates) if (m.alive && !m.down && m.ltK > 0.02 && dayK(m) > 0) { const a = m.va ?? m.ang, dx = Math.sin(a), dz = Math.cos(a), k = 1.9 * m.ltK * (m.wlight || 1) * (S.town ? m.dk : 1); DYN.push({ x: m.x + dx * 0.3, z: m.z + dz * 0.3, h: 3.2, r: 11, c: [0.93 * k, 0.97 * k, k], dx, dz, c0: 0.86, c1: 0.97 }); }
  if (S.z) { for (const q of S.z.fires) { const X = q.position; if (dist(X, p) < 24) { const k = 2.6 * (0.8 + 0.2 * Math.sin(S.time * 11 + X.x) * Math.sin(S.time * 7.3 + X.z)); DYN.push({ x: X.x, z: X.z + 0.2, h: 1.5, r: 9, c: [k, k * 0.5, k * 0.16] }); } } const v = S.town.van; if (v && dist(v, p) < 24) { const b = Math.max(0, Math.sin(S.time * 4.4)) ** 0.5 * 1.6; DYN.push({ x: v.x + 1.6, z: v.z + 3, h: 0.9, r: 6, c: [b, b * 0.5, b * 0.08] }, { x: v.x - 1.6, z: v.z - 3, h: 0.9, r: 6, c: [b, b * 0.5, b * 0.08] }); } } // 드럼통 불, 밴 비상등
  if (S.mission.night) { let n = 0; for (const e of S.reds) if (n < Math.min(4, 8 - S.mates.length) && e.torch && e.alive && e.state !== 'surrender' && !(e.stun > 0) && dist(e, p) < 26) { n++; const a = e.va ?? e.ang; DYN.push({ x: e.x + Math.sin(a) * 0.35, z: e.z + Math.cos(a) * 0.35, h: 2.6, r: 10, c: [1.9, 1.75, 1.45], dx: Math.sin(a), dz: Math.cos(a), c0: 0.88, c1: 0.975 }); } } // 손전등을 든 적
  if (S.obj && S.obj.clock && S.obj.clock.armed) for (const b of S.obj.bombs) if (!b.done && b.led.visible && b.mesh.visible && dist(b, p) < 16) DYN.push({ x: b.x - 0.1, z: b.z, h: 0.5, r: 4.5, c: [1.1, 0.1, 0.06] }); // 폭발물 표시등
  for (const b of S.beacons || []) if (dist(b, p) < 17 && DYN.length < 13) { const a = S.time * 3.4 + b.ph, dx = Math.sin(a), dz = Math.cos(a); DYN.push({ x: b.x, z: b.z, h: 1.5, r: 9, c: [1.7, 0.2, 0.1], dx, dz, c0: 0.62, c1: 0.95 }); } // 회전 경고등
  if (!p.down && p.ltK > 0.02 && dayK(p) > 0) { const dx = Math.sin(p.ang), dz = Math.cos(p.ang), d = G.ray(p.x, p.z, dx, dz, 14), k = 1.5 * p.ltK * (p.wlight || 1) * (S.town ? p.dk : 1) / (1 + d * 0.22); DYN.push({ x: p.x + dx * Math.max(0.3, d - 0.35), z: p.z + dz * Math.max(0.3, d - 0.35), h: 1.2, r: 7, c: [k, k, k] }); }
  if (S.tech && S.tech.ed.n) S.tech.ed.dyn(DYN); if (S.fd && S.fd.cargo) S.fd.cargo.lights(DYN); return DYN;
}
const _fb = []; function flashBodies() { // 섬광 근처 사람들 = 벽과 바닥에 그림자를 드리운다
  _fb.length = 0; const o = S.mzl.length ? S.mzl[S.mzl.length - 1] : S.flashLight.position; const L = S.z ? S.units.concat(S.z.list) : S.units; for (const u of L) { if (u.alive === false || u.down || !u.mesh.visible) continue; const d = (u.x - o.x) ** 2 + (u.z - o.z) ** 2; if (d < 64) { u._fd = d; _fb.push(u); } } _fb.sort((a, b) => a._fd - b._fd); if (_fb.length > 10) _fb.length = 10; return _fb;
}
// 화면 출력 + 자동 해상도: 프레임이 계속 밀리면 내부 해상도를 단계적으로 낮춘다
function toggleNV(v = !S.nv, quiet) { if (S.nv === v) return; S.nv = v; if (!quiet) sfx.fx(v ? 'nvon' : 'nvoff'); }
// 눈에 보이는 빛을 쓰고 있나: 투시경을 쓰면 백색 라이트를 끄고 IR로 비춘다 → 어둠 속의 적은 가까이 와야 알아챈다
const seenRange = (b, e) => { if (!S.mission.night) { if (!S.pr || !S.pr.dark(b.x, b.z)) return 24; return S.time - (b.fireT ?? -9) < 1.4 || (!S.nv && b.ltOn !== false) ? 22 : e.state === 'engage' ? 13 : 8; } /* 등을 쏴 끄면 라이트를 끈 사람은 늦게 들킨다 */ if (S.time - (b.fireT ?? -9) < 1.4 || (!S.nv && b.ltOn !== false)) return 22; const r = e.state === 'engage' ? 11 : 6.5; return !S.nv && b.lzOn && hasLz(b) ? r * 1.4 : r; }; // 라이트를 끄면 늦게 들킨다. 가시 레이저는 조금 더 눈에 띈다
// 전술 라이트·레이저: E·B 로 켜고 끈다. 대원들은 리더를 보고 반 박자 뒤에 따라 한다
const hasLz = (u) => !!(u.w && u.w.mods && LZ.has(u.w.mods.laser));
function toggleTac(k) { const p = S.player; if (k === 'z' && !hasLz(p)) { hud.banner('레이저 없음', '무기고에서 레이저를 장착하면 쓸 수 있다'); return; }
  const v = S.tac[k] = !S.tac[k]; sfx.fx(v ? 'tacon' : 'tacoff'); S.blues.forEach((u, i) => { u.tacT = S.time + (i ? 0.2 + Math.random() * 0.45 : 0); }); }
function tacStep() { for (const u of S.blues) { if (!(S.time < u.tacT)) { u.ltOn = S.tac.l; u.lzOn = S.tac.z && !(u.pad > 0.05) && !u.hg; } u.wlight = u.w.light || 1; const t = u.ltOn && !u.down && u.alive && !(u.pad > 0.05) ? 1 : 0; u.ltK = Math.abs((u.ltK ?? t) - t) < 0.02 ? t : u.ltK + (t - u.ltK) * 0.45; } lampOn(S.nv ? 0 : S.player.ltK); }
// 어둠 속에서 플레이어 라이트를 정면으로 받는 적은 조준이 흔들린다
const dazzled = (e) => { const p = S.player; return e.team === 'red' && S.mission.night && !S.nv && p.ltOn && !p.down && dist(e, p) < 8 && Math.abs(angDiff(Math.atan2(e.x - p.x, e.z - p.z), p.ang)) < 0.35; };
const _la = [], _lv = Array.from({ length: 16 }, () => new THREE.Vector3());
function lasers() { // 총구 → 벽 또는 사람
  tacStep(); const ir = NV.on.value > 0.5, on = !(S.tech && S.tech.ctl) && S.blues.some((u) => u.lzOn && hasLz(u)); S.las.m.visible = on; if (!on) return; S.las.ir(ir); _la.length = 0;
  S.blues.forEach((u, i) => { if (i > 7 || !u.lzOn || !hasLz(u) || !u.alive || u.down || u.reload > 0 || u.act || u.heal || u.swT > 0 || u.rd === 2 || !u.mesh.visible) return; const a = u.va ?? u.ang, dx = Math.sin(a), dz = Math.cos(a), m = _lv[i * 2].copy(muzzlePos(u, a)); if (m.y > 1.45) m.y = 1.45; let d = G.ray(u.x, u.z, dx, dz, 22) - 0.02; if (u.rd === 1) { const s = Math.min(d, Math.hypot(m.x - u.x, m.z - u.z) + 0.95); _la.push({ a: m.setY(0.72), b: _lv[i * 2 + 1].set(u.x + dx * s, 0.03, u.z + dz * s) }); return; } // 로우 레디: 점이 발 앞 바닥에 찍힌다
    for (const e of S.units) { if (e === u || !e.alive || e.down) continue; const px = e.x - u.x, pz = e.z - u.z, t = px * dx + pz * dz; if (t > 0.6 && t < d && Math.abs(px * dz - pz * dx) < 0.24) d = t - 0.16; }
    const s = Math.hypot(m.x - u.x, m.z - u.z); if (d < s + 0.1) return; _la.push({ a: m, b: _lv[i * 2 + 1].set(u.x + dx * d, m.y - 0.02 * d, u.z + dz * d) }); });
  S.las.set(_la, camera, S.time, renderer.domElement.height);
}
function setScale() { renderer.setPixelRatio(Math.min(devicePixelRatio, GFX.q > 1 ? 2 : GFX.q ? 1.5 : 1) * GFX.scale); }
// 투입 장면: 건물 전경에서 분대까지 한 번에 내려오는 카메라. 아무 키나 누르면 건너뛴다
const _c0 = new THREE.Vector3(), _c1 = new THREE.Vector3();
function cineOn(mission) {
  const [no, nm] = mission.name.split('—').map((q) => q.trim()), el = document.getElementById('cine'), Y = S.yard, E = Y.E; if (!el) return;
  el.innerHTML = `<i></i><i></i><div><em>${no}</em><b>${nm || ''}</b><span>${mission.brief.split('.')[0]}.</span></div>`; el.className = 'on'; document.getElementById('hud').classList.add('cine'); S.cine = { t: 0, T: 6.2, a0: Math.atan2(E.dx, E.dz) };
}
function cineClear() { const el = document.getElementById('cine'); if (el) el.className = ''; document.getElementById('hud').classList.remove('cine'); }
function cineOff() { if (!S || !S.cine) return; S.cine = null; const el = document.getElementById('cine'); if (el) el.className = 'off'; document.getElementById('hud').classList.remove('cine'); hud.show(true); }
function cineCam(dt, p) {
  const C = S.cine; C.t += dt; const u = Math.min(1, C.t / C.T), e = u < 0.42 ? 0 : (() => { const v = (u - 0.42) / 0.58; return v * v * v * (v * (v * 6 - 15) + 10); })(), E = S.yard.E, a = C.a0 - 0.66 + 0.24 * u, r = 15.5 - 2.4 * Math.min(1, u / 0.5);
  _c0.set(E.x + Math.sin(a) * r, 5.6 + 1.2 * u, E.z + Math.cos(a) * r); _c1.set(E.x - E.dx * 3.5, 0.2, E.z - E.dz * 3.5); const D = camera.position.clone(), l0 = _c1, tx = camT.x, tz = camT.z;
  camera.position.lerpVectors(_c0, D, e); camera.position.y += Math.sin(e * PI) * 2.5; camera.lookAt(l0.x + (tx - l0.x) * e, 0.2 + 0.6 * e, l0.z + (tz - l0.z) * e); if (u >= 1) cineOff();
}
for (const ty of ['keydown', 'mousedown']) addEventListener(ty, (e) => { if (!S || !S.cine || !e.isTrusted && window.__bot) return; if (S.cine.t > 0.5 && !S.paused) cineOff(); if (!/^Key[WASD]$|^Shift/.test(e.code || '') && !S.paused) { e.stopImmediatePropagation(); if (e.code) e.preventDefault(); } }, true); // 건너뛰는 입력은 다른 동작(일시 정지·사격)으로 이어지지 않는다
function present(dt) {
  if (S.yard && S.yard.step) S.yard.step(S.time, camT);
  if (S.eod) { S.eod.step(S.paused || window.__cqb.manual ? 0 : dt); if (S.eod) { renderer.domElement.style.filter = S.css = ''; const sa = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = true; renderer.toneMappingExposure = 1.05; renderer.setRenderTarget(null); renderer.render(S.eod.scene, S.eod.cam); renderer.toneMappingExposure = 1.15; renderer.shadowMap.autoUpdate = sa; return; } }
  autoRes(dt, !S.paused && !window.__cqb.manual && S.time > 1); S.fr = (S.fr || 0) + 1; if (S.sun) { S.sun.shadow.autoUpdate = false; if (S.fr & 1) S.sun.shadow.needsUpdate = true; } // 천장 조명 그림자는 두 프레임에 한 번
  nvStep(dt, !!S.nv, !!S.mission.night); lasers(); { const css = NV.on.value > 0.5 && (GFX.q === 0 || PX.on) ? `grayscale(1) brightness(${S.mission.night ? 4 : 1.6}) sepia(1) hue-rotate(65deg) saturate(3)` : ''; if (S.css !== css) renderer.domElement.style.filter = S.css = css; }
  if (window.__cqb.view) window.__cqb.view(camera); // 촬영·점검용 근접 카메라
  if (S.fd) { const o = !!(S.fd.open || S.fd.hq) && GFX.q > 0; if (o && !S.fdB) faceRefresh(scene); if (o !== !!S.fdB) { S.fdB = o; bigTex(renderer, o); } } /* 가방을 여는 동안만 큰 그림 */ gpuBegin(renderer); if (S.gs) S.gs.tick(renderer); { const D = giDyn(); S.mzD = S.mzS > 0.02 ? 1 : (S.mzD || 0) * 0.9; giUpdate(renderer, D, S.mzS > 0.02 ? flashBodies() : [], S.mzS > 0.02 ? 0.06 : S.mzD > 0.15 ? 1 : 0); } /* 섬광의 반사광은 꺼진 뒤 바로 사라지게 */ if (S.tech && S.tech.draw(dt)) { /* 드론 영상이 화면을 대신한다 */ } else if (PX.on) pxRender(); else postRender(renderer, scene, camera); if (S.tech) S.tech.pip(dt); if (S.fd && (S.fd.open || S.fd.hq)) { const b = DOLL.unit || (S.fd.hq ? S.blues.find((q) => q.idx === DOLL.who) : S.player); const dm = b ? b.mesh : S.fd.hq === 'team' && DOLL.on ? benchMesh(S.save, DOLL.who) : null; if (dm) drawDoll(renderer, scene, dm, S.sun); else DOLL.on = !!document.getElementById('doll'); } gpuEnd(renderer);
}
// 준비실에 있는 동안 총과 대원의 간략화·그림 올리기를 한 화면에 하나씩 끝내 두어 작전에 들어갈 때 덜 멈춘다
let IW = null;
function idleWarm() {
  if (L.t < 0.6 || kitReady()) return; if (!IW) { IW = ['ak', 'uzi', 'g19', ...PRIMARIES].map((w) => () => { const g = newGun(w); if (g) idleMeshes(g); }); if (L.ops[0]) IW.push(() => idleMeshes(L.ops[0].mesh)); }
  const f = IW.shift(); if (f) try { f(); } catch (e) { console.warn('미리 준비', e); }
}
function idleMeshes(r) { const seen = new Set(); r.traverse((o) => { if (!o.isMesh || seen.has(o.geometry)) return; seen.add(o.geometry); IW.push(() => lodPre(o)); for (const m of [].concat(o.material)) for (const k in m) { const t = m[k]; if (t && t.isTexture && t.image && !seen.has(t)) { seen.add(t); IW.push(() => renderer.initTexture(t)); } } }); }
function loop(t) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, (t - last) / 1000 || 0); last = t;
  if (GFX.changed) { GFX.changed = false; setScale(); } renderer.toneMappingExposure = 1.15 * GFX.bri;
  if (L ? L.t > 1.2 && !L.rest : S && !S.bld && S.time > 3) freeTick(renderer, scene);
  if (L && L.rest) return; if (L) { if (!window.__cqb.manual) updateLobby(dt); postRender(renderer, scene, camera); drawDoll(renderer, scene, L.ops[DOLL.who] && L.ops[DOLL.who].mesh, L.dl || (L.dl = scene.children.find((c) => c.isDirectionalLight))); idleWarm(); return; }
  if (!S || S.bld) return;
  if (!S.warm) { S.warm = true; warmTags(); runNow(prewarm(false)); }
  if (S.gq && S.gq.length) S.gq.shift()(); if (S.warm) gunPicStep(renderer, scene.environment, (w, md) => { const m = newGun(w); if (m) attachMods(m, w, md); return m; }); if (S.tech) S.tech.guard(); if (!S.hold) updateTags(); aimHud(dt);
  if (S.cK && !wheel.on && !S.paused && S.state === 'play' && performance.now() - S.cK.t > 170 && keys.KeyC) { mouse.down = false; wheel.open(wheelList(S.cK), mouse.x, mouse.y); S.tick.hud = 0; }
  if (wheel.on && (S.state !== 'play' || S.player.down)) cEnd();
  if (!S.paused && !window.__cqb.manual) { let k = wheel.on || (S.tech && S.tech.pick) ? dt * 0.25 : dt; if (S.hs > 0) { S.hs -= dt; k = dt * 0.12; } S.rdt = dt; update(k); } present(dt); // hs: 폭발 순간 아주 짧게 시간이 눌린다
}

// ───────────────────────── 준비실(로비) 3D 씬 ─────────────────────────
export function startLobby(save) { setGrade(); cineClear(); NV.on.value = 0; NV.blk.value = 0; NV.want = false; NV.t = 9; FLIP.value.set(0, 0); renderer.domElement.style.filter = ''; if (GFX.s < 1) { GFX.s = 1; GFX.changed = true; }
  music.set('menu'); music.ambience(true, 'distant-city'); giStop();
  S = null; retire(scene); scene = new THREE.Scene(); setEnv(0.32); camera.fov = 30; camera.near = 0.3; camera.far = 200; camera.updateProjectionMatrix();
  L = { save, ops: [], focus: 0, t: 0, hg: buildHangar(scene) };
  save.ops.forEach((o, i) => {
    const mesh = makeModel('blue', String(i + 1), o.weapon), q = SPOTS[i]; attachGear(mesh, { role: o.role, idx: i + 1, armor: o.armor, look: o.look }); mesh.position.set(q.x, 0, q.z); mesh.rotation.y = q.ry; scene.add(mesh);
    for (const c of [...mesh.children]) if (c.isSprite || c.geometry?.type === 'RingGeometry') mesh.remove(c); lowReady(mesh); attachMods(mesh.userData.gun, o.weapon, modsOf(o, o.weapon));
    if (mesh.userData.ch && !mesh.userData.rig) playAnim(mesh.userData.ch, 'Idle_Gun');
    L.ops.push({ mesh, x: q.x, q, st: 0, rt: 2 + i * 1.7 });
  });
  L.fs = new THREE.SpotLight(0xffe2c0, 0, 9, 0.42, 0.8, 1.4); L.fr = new THREE.SpotLight(0x9cc4f2, 0, 8, 0.5, 0.8, 1.4); scene.add(L.fs, L.fs.target, L.fr, L.fr.target); // 고른 대원을 비추는 조명 (수는 늘 고정)
  buildGunStage();
}
// ───── 무기 커스텀: 총만 크게 보여주는 스튜디오 (로비와 떨어진 곳, 조명 개수는 항상 고정) ─────
const GV = { x: 60, y: 1.3, z: 0 };
function buildGunStage() {
  const st = new THREE.Group(); st.position.set(GV.x, 0, GV.z); scene.add(st);
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 512; const x2 = cv.getContext('2d'); x2.fillStyle = '#0c0f11'; x2.fillRect(0, 0, 1024, 512); const gr = (x, y, r, c) => { const q = x2.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, c); q.addColorStop(1, 'rgba(0,0,0,0)'); x2.fillStyle = q; x2.fillRect(0, 0, 1024, 512); };
  gr(512, 250, 420, 'rgba(70,84,90,.55)'); gr(250, 200, 200, 'rgba(120,96,70,.16)'); x2.filter = 'blur(9px)'; for (const [x, w, a] of [[210, 10, .2], [330, 26, .1], [690, 26, .1], [815, 10, .22]]) { x2.fillStyle = `rgba(214,226,230,${a})`; x2.fillRect(x, 40, w, 330); } x2.filter = 'none'; const bt = new THREE.CanvasTexture(cv); bt.colorSpace = THREE.SRGBColorSpace; // 흐린 정비실 배경
  const bg = new THREE.Mesh(new THREE.PlaneGeometry(9, 4.5), new THREE.MeshBasicMaterial({ map: bt })); bg.position.set(0, GV.y + 0.35, -1.9); st.add(bg);
  const tbl = new THREE.Mesh(new THREE.BoxGeometry(12, 0.04, 5), new THREE.MeshStandardMaterial({ color: 0x141618, roughness: 0.7, metalness: 0.2 })); tbl.position.set(0, GV.y - 0.24, 0); tbl.receiveShadow = true; st.add(tbl);
  const key = new THREE.SpotLight(0xfff1e0, 24, 6, 0.5, 0.7, 1.2); key.position.set(0.9, GV.y + 1.4, 1.2); key.target.position.set(0, GV.y, 0); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0015; st.add(key, key.target);
  const fill = new THREE.PointLight(0xaabfd2, 2.6, 4, 1.5); fill.position.set(-1.2, GV.y + 0.3, 1.0); st.add(fill);
  const rim = new THREE.SpotLight(0xcfe0ff, 30, 5, 0.6, 0.8, 1.2); rim.position.set(-0.6, GV.y + 0.9, -1.2); rim.target.position.set(0, GV.y, 0); st.add(rim, rim.target);
  const holder = new THREE.Group(); holder.position.set(0, GV.y, 0); st.add(holder);
  L.gv = { st, holder, on: false, yaw: 0.35, pitch: 0.12, tyaw: 0.35, tpitch: 0.12, dist: 1.25, k: 0, gun: null, wid: null, idle: 0 };
}
export function lobbyGunView(open, wid, mods, slot) { // ui.js 에서 호출: 커스텀 화면 열기/닫기·총 교체·부착물 갱신
  if (!L || !L.gv) return; const v = L.gv; v.on = !!open; if (!open) return;
  if (wid !== v.wid) { if (v.gun) v.holder.remove(v.gun); v.gun = makeGun(wid); v.wid = wid;
    if (v.gun) { v.gun.traverse((o) => { if (o.isMesh) o.castShadow = true; }); const bb = new THREE.Box3().setFromObject(v.gun), c = bb.getCenter(new THREE.Vector3()); v.gun.position.set(-c.x, -c.y, -c.z); v.z0 = bb.min.z; v.z1 = bb.max.z; v.cz = null; v.holder.add(v.gun); } }
  v.slot = slot; v.idle = 0; const key = wid + JSON.stringify(mods || {}); if (v.gun && v.key !== key) { const old = v.md || {}, same = v.mw === wid; v.key = key; v.md = { ...(mods || {}) }; v.mw = wid; attachMods(v.gun, wid, mods); v.gun.traverse((o) => { if (o.isMesh) o.castShadow = true; }); { const u = v.gun.userData, a = u.bz ?? v.z0, b = Math.max(u.mz || 0, u.bz == null ? v.z1 : 0) + 0.012; v.len = b - a; v.dist = 0.62 + v.len * 1.42; v.czT = -(a + b) / 2; v.ea = a - 0.008; v.eb = b; if (v.cz == null) v.gun.position.z = v.cz = v.czT; }
    v.anim = null; if (same) { const k = Object.keys(v.md).find((q) => v.md[q] !== old[q] && !/col/.test(q)); if (k && v.gun.userData.slots[k]) v.anim = { k, t: 0, L: v.gun.userData.slots[k].map((g) => [g, g.position.clone()]) }; } }
}
const _an = new THREE.Vector3(), SDIR = { optic: [0, 1, 0], cover: [0, 1, 0], muzzle: [1, 0, 0], stock: [-1, 0, 0], hg: [1, 0, 0], grip: [0, -1, 0], pgrip: [-0.3, -1, 0], mag: [0.15, -1, 0], laser: [0, 0.7, 0.6] };
export function lobbyGunAnchors(ks) { // 부품 위치 → 화면 좌표(px)
  if (!L || !L.gv || !L.gv.gun) return null; const r = {}; for (const k of ks) { const p = slotAnchor(L.gv.gun, k, _an); if (!p) continue; p.project(camera); r[k] = [(p.x * 0.5 + 0.5) * innerWidth, (-p.y * 0.5 + 0.5) * innerHeight]; } return r;
}
const _e0 = new THREE.Vector3(), _e1 = new THREE.Vector3();
function gunFree(v) { const t = performance.now(); if (!v.fr || t - v.ft > 250) { v.ft = t; const l = document.querySelector('.gvl'), r = document.querySelector('.gvr'), W = innerWidth, a = l ? l.getBoundingClientRect().right : 0, b = r ? r.getBoundingClientRect().left : W, p = W * 0.012; v.fr = b - a > W * 0.2 ? [((a + p) / W) * 2 - 1, ((b - p) / W) * 2 - 1] : [-0.94, 0.94]; } return v.fr; } // 좌우 창 사이 빈 자리(화면 -1~1)
export function lobbyGunEnds() { const v = L && L.gv; if (!v || !v.gun || v.ea == null) return null; return [v.ea, v.eb].map((z) => { _e0.set(0, 0, z + v.gun.position.z); v.holder.localToWorld(_e0).project(camera); return (_e0.x * 0.5 + 0.5) * innerWidth; }); } // 점검용: 총 양 끝의 화면 좌표
const _gr = new THREE.Raycaster(), _g2 = new THREE.Vector2();
export function lobbyGunPick(x, y, ks) { // 화면에서 누른 자리의 부위: 안내점이 먼저, 부품을 맞히면 그 부품, 몸통이면 가장 가까운 기준점
  if (!L || !L.gv || !L.gv.gun) return null; const g = L.gv.gun, sl = g.userData.slots || {}; _gr.setFromCamera(_g2.set((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), camera); const h = _gr.intersectObject(g, true).find((q) => q.object.visible);
  const A = lobbyGunAnchors(ks) || {}, near = (d) => { let b = null; for (const k in A) { const q = Math.hypot(A[k][0] - x, A[k][1] - y); if (q < d) { d = q; b = k; } } return b; }, dot = near(13); if (dot) return dot;
  if (h) for (const k of ks) for (const G of sl[k] || []) for (let o = h.object; o && o !== g; o = o.parent) if (o === G) return k;
  return h ? near(90) : null;
}
export function lobbyGunDrag(dx, dy) { if (L && L.gv) { const v = L.gv; v.tyaw += dx * 0.008; v.tpitch = Math.max(-0.6, Math.min(0.9, v.tpitch + dy * 0.006)); v.idle = 0; } }
export function lobbyGunZoom(d) { if (L && L.gv) L.gv.zk = Math.max(0.65, Math.min(1.5, (L.gv.zk || 1) * (d > 0 ? 1.08 : 0.93))); }
// 검수용 전시: ?gallery — 모든 캐릭터·총기를 조준 자세로 한 줄에 세운다
export function startGallery(save) {
  startLobby(save); for (const o of L.ops) scene.remove(o.mesh); L.extra = []; scene.remove(L.hg.g); scene.fog = null; scene.add(new THREE.HemisphereLight(0xffffff, 0x444444, 0.6)); { const fl = new THREE.Mesh(new THREE.PlaneGeometry(40, 40).rotateX(-PI / 2), texMat('concrete-floor', 0x9a9a9a)); fl.receiveShadow = true; scene.add(fl); }
  [['blue', 'mk18'], ['blue', 'hk416'], ['blue', 'mp7'], ['blue', 'm870'], ['blue', 'g19'], ['blue', 'marsl'], ['blue', 'mpx'], ['blue', 'm1014'], ...FITS.map((_, k) => ['red', k % 3 === 2 ? 'uzi' : 'ak', 'enemy_thug', k]), ['civ', null, 'civilian_suit']].forEach(([team, wid, force, fit], i) => {
    const m = makeModel(team, '', wid, force, fit); if (team === 'blue') attachGear(m, { role: ['팀 리더', '포인트맨', '브리처', '메딕', '메딕'][i] || '메딕', idx: Math.min(4, i + 1), armor: i === 2 ? 'heavy' : 'light' }); for (const c of [...m.children]) if (c.isSprite || c.geometry?.type === 'RingGeometry') m.remove(c);
    m.position.set((i - 4) * 1.05, 0, 0); m.rotation.y = 0.45; scene.add(m); L.extra.push({ mesh: m, team });
  });
  const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(3, 6, 8); scene.add(key); scene.add(new THREE.AmbientLight(0xffffff, 0.5));
}
export function lobbyArmor(i, o) { snapQ({ ops: { [i]: o } }, i); if (L) attachGear(L.ops[i].mesh, { role: o.role, idx: i + 1, armor: o.armor, look: o.look, eq: o.eq }); }
// 기지 장비 화면: 대원 모델에 도시 임무 장비를 입힌다. null 이면 작전용 장비로 되돌린다
export function lobbyFocus(i) { if (L) L.focus = i; }
export function lobbyGun(i, wid, mods) { if (L) { setGun(L.ops[i].mesh, wid); lowReady(L.ops[i].mesh); attachMods(L.ops[i].mesh.userData.gun, wid, mods); } }
function lowReady(mesh) { const g = mesh.userData.gun; if (g && g.userData.v2) { g.position.set(-0.06, 1.14, 0.3); g.rotation.set(0.5, 0.75, 0); } else if (g) { g.position.set(0.1, 1.08, 0.24); g.rotation.set(0, -1.25, 0); g.children[0].rotation.z = -0.5; } }
function poseLobby(m, dt, aim, over) { const d = m.userData, p = d.lp || (d.lp = { x: m.position.x, z: m.position.z }); const o = { x: p.x, z: p.z, yaw: m.rotation.y, vx: 0, vz: 0, aim, hands: d.gun ? 'gun' : 'free', reload: null, gun: d.gun, wid: d.gun ? d.gun.userData.wid : null, ...over }; p.x += o.vx * dt; p.z += o.vz * dt; o.x = p.x; o.z = p.z; if (over && over.kick) { rigKick(d.rig, { id: d.gun.userData.wid, mods: d.gun.userData.md }, d.gun); over.kick = 0; } updateRig(d.rig, dt, o); }
function updateLobby(dt) {
  L.t += dt; const f = L.ops[L.focus], solo = L.view === 'team'; if (!L.hi && (solo || DOLL.on || L.t > 9)) { const q = L; q.hi = 1; loadFaces().then(() => { if (L === q) { faceRefresh(scene); bigTex(renderer, GFX.q > 0); } }); } /* 가까이용 얼굴과 큰 그림은 대원을 들여다볼 때, 첫 화면에서는 한숨 돌린 뒤에 받는다 */ L.hg.step(L.t, dt);
  L.ops.forEach((o, i) => { const ch = o.mesh.userData.ch; if (!o.mesh.userData.rig) { if (ch) { ch.mixer.update(dt); if (ch.soldier || ch.arms) poseArms(ch, o.mesh.quaternion, 'low'); } return; }
    const me = solo && i === L.focus || DOLL.on && i === DOLL.who, k = me ? 'stand' : o.q.k, ov = {}, ry = me ? o.q.vy ?? o.q.ry : o.q.ry, gn = o.mesh.userData.gun; o.mesh.rotation.y += angDiff(ry, o.mesh.rotation.y) * Math.min(1, dt * 4); if (k === 'kneel') ov.kneel = 1; else if (k === 'watch') ov.aim = 0.18;
    if ((k === 'sling' || k === 'talk') && gn) { ov.hands = 'free'; const b = Math.sin(L.t * 1.5 + i) * 0.004; gn.position.set(0.02, 1.2 + b, 0.235); gn.rotation.set(1.12, 0.25, 0.5); } // 총은 멜빵에 걸고 손은 내린 자세
    if (k === 'load' || o.rl != null) { o.rt -= dt; if (o.rl == null && o.rt <= 0) o.rl = 0; if (o.rl != null) { o.rl += dt / 2.6; if (o.rl >= 1) { o.rl = null; o.rt = 5 + Math.random() * 6; } else ov.reload = o.rl; } }
    poseLobby(o.mesh, dt, 0, ov); });
  if (L.extra) for (const o of L.extra) { const ch = o.mesh.userData.ch; if (o.mesh.userData.rig) poseLobby(o.mesh, dt, 1, o.o); else if (ch) { ch.mixer.update(dt); if (ch.arms && o.team !== 'civ') poseArms(ch, o.mesh.quaternion, 'ready'); } }
  if (window.__cqb.freeCam) return;
  const v = L.gv; if (v) { v.k += ((v.on ? 1 : 0) - v.k) * Math.min(1, dt * 6);
    if (v.on) { if (camera.fov !== 30) { camera.fov = 30; camera.updateProjectionMatrix(); } if (L.cutS) { L.cutS = L.cutK = 0; document.documentElement.style.setProperty('--cut', 0); } L.pv = null; // 총 집중 화면: 천천히 자동 회전(드래그하면 잠시 멈춤), 고정 구도
      v.idle += dt; if (v.slot !== v.ls) { v.ls = v.slot; if (v.slot === 'laser' || v.slot === 'muzzle') { v.tyaw = -0.5; v.tpitch = 0.2; } else if (v.slot === 'stock') { v.tyaw = 0.5; v.tpitch = 0.12; } else if (v.slot) { v.tyaw = 0.3; v.tpitch = v.slot === 'optic' ? 0.26 : v.slot === 'grip' || v.slot === 'mag' ? 0.02 : 0.12; } v.zk = 1; }
      const sway = Math.min(1, v.idle / 3) * 0.16 * Math.sin(L.t * 0.45); v.yaw += (v.tyaw + sway - v.yaw) * Math.min(1, dt * 6); v.pitch += (v.tpitch - v.pitch) * Math.min(1, dt * 6);
      if (v.gun && v.cz != null) v.gun.position.z = v.cz += (v.czT - v.cz) * Math.min(1, dt * 7); v.holder.rotation.set(0, 0, 0); v.holder.rotateY(PI / 2 + v.yaw); v.holder.updateMatrixWorld(true);
      if (v.anim) { const a = v.anim; a.t = Math.min(1, a.t + dt * 2.6); const e = Math.pow(1 - a.t, 3) * 0.09, d = SDIR[a.k] || SDIR.optic; for (const [g, p] of a.L) g.position.set(p.x + d[0] * e, p.y + d[1] * e, p.z + d[2] * e); if (a.t >= 1) v.anim = null; }
      const tg = v.tg || (v.tg = new THREE.Vector3(GV.x, GV.y, GV.z)), full = !v.slot || /color/.test(v.slot), wide = Math.max(1, 1.7 / camera.aspect); if (full || !slotAnchor(v.gun, v.slot, _an)) _an.set(GV.x + 0.01, GV.y - 0.015, GV.z); else { _an.x = GV.x + (_an.x - GV.x) * 0.34; _an.y = GV.y + (_an.y - GV.y) * 0.34; _an.z = GV.z + (_an.z - GV.z) * 0.34; }
      const k7 = Math.min(1, dt * 5), F = gunFree(v), ez = Math.min(1, dt * 7); v.qa = (v.qa ?? v.ea) + (v.ea - (v.qa ?? v.ea)) * ez; v.qb = (v.qb ?? v.eb) + (v.eb - (v.qb ?? v.eb)) * ez;
      // 총의 양 끝이 좌우 창 사이 빈 자리에 다 들어오는 거리와 좌우 자리를 구한다
      const th = Math.tan(camera.fov * Math.PI / 360) * camera.aspect, E = [v.qa, v.qb].map((z, i) => v.holder.localToWorld((i ? _e1 : _e0).set(0, 0, z + (v.gun ? v.gun.position.z : 0)))).sort((p, q) => p.x - q.x), near = (p) => (p.y - GV.y) * Math.sin(v.pitch) + (p.z - GV.z) * Math.cos(v.pitch), dm = ((E[1].x - E[0].x) / th + F[1] * near(E[1]) - F[0] * near(E[0])) / (F[1] - F[0]);
      tg.lerp(_an, k7); v.d0 = (v.d0 ?? v.dist) + ((full ? v.dist : v.dist * 0.9) * wide - (v.d0 ?? v.dist)) * k7; const d = Math.max(v.d0, dm) * (v.zk || 1), cp = Math.cos(v.pitch), lo = Math.max(...E.map((p) => p.x - F[1] * (d - near(p)) * th)), hi = Math.min(...E.map((p) => p.x - F[0] * (d - near(p)) * th)); tg.x = full || lo > hi ? (lo + hi) / 2 : Math.max(lo, Math.min(hi, tg.x)); camera.position.set(tg.x, tg.y + Math.sin(v.pitch) * d, GV.z + cp * d); camera.lookAt(tg); camera.updateMatrixWorld(); return; } }
  // 화면별 카메라: 타이틀=느린 컷 전환, 작전·설정=멀리 물러난 배경, 대원=고른 대원 앞
  const kk = Math.min(1, dt * 4.5), nar = Math.max(1, 1.6 / camera.aspect), C = L.cm || (L.cm = { p: new THREE.Vector3(), l: new THREE.Vector3(), f: 30 }), jump = L.pv !== L.view && (L.pv == null || L.view === 'title' || L.pv === 'title'); L.pv = L.view; let cut = 0;
  if (jump) { L.vt = 0; L.cutK = 1; } L.cutK = Math.max(0, (L.cutK || 0) - dt / 0.5);
  if (L.view === 'title') { const q = titleShot(L.vt = (L.vt || 0) + dt); C.p.copy(q.p); C.l.copy(q.l); if (nar > 1) C.p.sub(q.l).multiplyScalar(nar).add(q.l); C.f = q.f; cut = q.cut; }
  else if (solo) { const a = f.q.vy ?? f.q.ry, z = 4.9 * nar, s = Math.sin(a), c = Math.cos(a), k = jump ? 1 : kk; _an.set(f.q.x + s * z, 1.3 + Math.sin(L.t * 0.4) * 0.015, f.q.z + c * z); C.p.lerp(_an, k); _an.set(f.q.x, 0.97, f.q.z); C.l.lerp(_an, k); C.f = 30; }
  else { const k = jump ? 1 : kk; _an.set(-5.4 + Math.sin(L.t * 0.07) * 0.8, 2.9, 6.6 * nar); C.p.lerp(_an, k); _an.set(0.6, 1.2, -1.8); C.l.lerp(_an, k); C.f = 38; }
  if (camera.fov !== C.f) { camera.fov = C.f; camera.updateProjectionMatrix(); } camera.position.copy(C.p); camera.lookAt(C.l);
  for (const o of L.ops) { if (!solo || o === f) { o.mesh.visible = true; continue; } const ax = f.q.x - C.p.x, az = f.q.z - C.p.z, l2 = ax * ax + az * az, t = ((o.q.x - C.p.x) * ax + (o.q.z - C.p.z) * az) / l2, dd = Math.hypot(C.p.x + ax * t - o.q.x, C.p.z + az * t - o.q.z); o.mesh.visible = !(t > -0.1 && t < 1.05 && dd < 1.15); } // 고른 대원을 가리는 동료는 잠시 감춘다
  { const a = f.q.vy ?? f.q.ry, s = Math.sin(a), c = Math.cos(a), on = solo ? 1 : 0; L.fs.position.set(f.q.x + s * 2.6 - c * 1.7, 3.4, f.q.z + c * 2.6 + s * 1.7); L.fs.target.position.set(f.q.x, 1.05, f.q.z); L.fr.position.set(f.q.x - s * 2 + c * 1.5, 2.9, f.q.z - c * 2 - s * 1.5); L.fr.target.position.set(f.q.x, 1.2, f.q.z); L.fs.intensity += (on * 26 - L.fs.intensity) * kk; L.fr.intensity += (on * 18 - L.fr.intensity) * kk; L.hg.dim(on * 0.8); }
  cut = Math.max(cut, L.cutK); if (cut !== L.cutS) { L.cutS = cut; document.documentElement.style.setProperty('--cut', cut.toFixed(3)); }
}
export function lobbyView(v) { if (L) L.view = v; }
