// 해 질 녘 도심 한 블록(88×64 m): 경찰서·약국·전파상·정비소·주택·공원 + 큰길. 배치(문자 그리드)와 야외 모델링
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { A, texMat, fitProp } from './assets.js';
import { loadSounds } from './audio.js';
import { injectGI } from './gi.js';
import { NOISE } from './dress.js';
import { harborLayout, buildHarbor, harborLamps, HROOMS, HCARS, HBAR, HBOOM, HPOLE, EAST, outWall } from './harbor.js';
const PI = Math.PI, W = 158, H = 64, rnd = (a, b) => a + Math.random() * (b - a);

// ───────── 배치 ─────────
// 자동차·장애물: [모델, x, z, 각도, 색] — 차지하는 칸은 실제 회전한 바닥 모양으로 계산한다
const PAINT = [0x7d1f1a, 0x2c3f55, 0xb9b6ad, 0x1c1e21, 0x59665a, 0x8c8f92, 0x8a6a3a, 0x3f5a63];
const CARS = [['car_sedan', 13, 30.4, PI / 2 + 0.06, 0], ['car_suv', 20.6, 34.2, PI / 2 - 0.12, 1], ['car_hatch', 28.4, 31.2, 0.95, 2], ['car_wagon', 54.5, 30.6, PI / 2 - 0.08, 4], ['car_minivan', 61.6, 34.2, PI / 2 + 0.05, 5], ['car_pickup', 71.6, 31.4, 1.15, 6], ['car_sedan', 79, 34.2, PI / 2, 3],
  ['car_sedan', 42.4, 8.5, 0.03, 7], ['car_hatch', 46.2, 17.6, 0.2, 0], ['car_pickup', 42.7, 47.5, -0.08, 1], ['car_suv', 46.2, 55.6, 0.02, 3], ['car_minivan', 45.6, 41.8, 0.7, 2],
  ['car_hatch', 22.2, 41.6, 0.02, 5], ['covered_car', 25.4, 41.6, 0, null], ['car_wagon', 31.8, 41.7, -0.03, 0], ['car_pickup', 22.4, 57.2, 0.04, 2], ['car_sedan', 31.5, 23.4, PI / 2, 3], ['car_suv', 36.2, 6.6, 0.05, 2], ['car_sedan', 67.6, 24.6, 0.4, 4], ['van', 33.4, 13, 0, null]];
CARS.push(...HCARS);
const DIM = { car_sedan: [1.9, 4.4], car_suv: [2.0, 4.7], car_wagon: [1.9, 4.7], car_pickup: [2.0, 5.2], car_minivan: [1.95, 4.8], car_hatch: [1.85, 4.1], covered_car: [1.8, 4.4], van: [2.5, 6.2], barrier: [1.56, 0.6], utility_box_01: [0.6, 0.6], table: [1.7, 0.9], hedge: [2, 0.7] };
const BAR = [[2.4, 29.6, PI / 2], [2.7, 31.2, PI / 2 + 0.1], [2.4, 34.4, PI / 2], [85.4, 30, PI / 2], [85.1, 33.4, PI / 2 - 0.1], [85.4, 35, PI / 2], [41.8, 2.4, 0], [43.4, 2.2, 0.08], [46.6, 2.4, 0], [41.8, 61.4, 0], [45, 61.6, 0.06], [46.8, 61.2, 0], [35.4, 29.6, 0.2], [37.1, 30.1, 0.3], [52.5, 34.4, -0.25], [30.4, 18.2, 0], [32, 18.2, 0]];
const BOOM = [[17.5, 33.5], [36.5, 35.5], [50.5, 29.5], [66.5, 30.5], [22.5, 46.5], [20.5, 50.5], [29.5, 8.5], [68.5, 11.5], [44.5, 36.5], [44.5, 24.5], [75.5, 29.5], [66.5, 46.5]];
BAR.push(...HBAR); BOOM.push(...HBOOM);
const HEDGE = []; for (let x = 52; x < 66; x += 2) { if (x !== 58) HEDGE.push([x + 1, 40.5, 0], [x + 1, 58.5, 0]); } for (let z = 42; z < 58; z += 2) if (z !== 48 && z !== 50) HEDGE.push([51.5, z + 0.5, PI / 2], [65.5, z + 0.5, PI / 2]);
const inRect = (px, pz, x, z, a, w, l, pad) => { const dx = px - x, dz = pz - z, c = Math.cos(a), s = Math.sin(a); return Math.abs(dx * c - dz * s) < w / 2 + pad && Math.abs(dx * s + dz * c) < l / 2 + pad; };
function layout() {
  const t = Array.from({ length: H }, () => Array(W).fill('B')), g = new Uint8Array(W * H), car = new Int16Array(W * H).fill(-1);
  const fill = (x0, z0, x1, z1, ch, gr) => { for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { t[z][x] = ch; if (gr != null) g[x + z * W] = gr; } }, put = (s, ch) => { for (const [x, z] of s) t[z][x] = ch; };
  const house = (x0, z0, x1, z1) => { fill(x0, z0, x1, z1, '#', 0); fill(x0 + 1, z0 + 1, x1 - 1, z1 - 1, '.', 0); };
  fill(3, 3, 38, 26, ',', 4); fill(50, 3, 84, 26, ',', 2); fill(3, 38, 38, 60, ',', 4); fill(50, 38, 84, 60, ',', 3);
  fill(0, 27, 87, 37, ',', 2); fill(39, 0, 49, 63, ',', 2); fill(0, 29, 87, 35, ',', 1); fill(41, 0, 47, 63, ',', 1); fill(39, 27, 40, 28, ',', 2);
  fill(3, 21, 27, 26, ',', 2); fill(66, 3, 69, 26, ',', 4); fill(66, 38, 68, 60, ',', 2); fill(50, 38, 66, 38, ',', 2); fill(58, 39, 59, 60, ',', 2); fill(50, 49, 66, 50, ',', 2); fill(69, 38, 84, 39, ',', 3); // 공원 길
  fill(66, 27, 69, 28, ',', 4); fill(30, 27, 34, 28, ',', 4); fill(24, 36, 28, 37, ',', 4); // 차가 드나드는 길
  // 경찰서
  house(6, 5, 27, 20); fill(7, 11, 26, 11, '#'); fill(7, 14, 26, 14, '#'); fill(13, 6, 13, 10, '#'); fill(20, 6, 20, 10, '#'); fill(18, 15, 18, 19, '#');
  put([[10, 11], [17, 11], [23, 11], [12, 14], [22, 14], [27, 12], [12, 20]], 'D'); put([[8, 6], [12, 8], [14, 6], [15, 6], [19, 9], [21, 6], [22, 6], [26, 9], [9, 16], [10, 16], [16, 18], [20, 17], [21, 17], [25, 16], [25, 19], [18, 12]], 'c'); t[12][18] = '.';
  // 약국
  house(52, 8, 65, 22); fill(53, 14, 64, 14, '#'); fill(59, 9, 59, 13, '#'); put([[55, 14], [62, 14], [52, 11]], 'D'); t[22][58] = 'O'; put([[54, 17], [55, 17], [54, 19], [55, 19], [61, 17], [62, 17], [61, 19], [62, 19], [53, 9], [57, 9], [64, 10], [64, 12]], 'c');
  // 전파상
  house(70, 6, 84, 22); fill(71, 13, 83, 13, '#'); fill(77, 7, 77, 12, '#'); put([[74, 13], [80, 13], [70, 17]], 'D'); t[22][77] = 'O'; put([[72, 16], [73, 16], [72, 19], [73, 19], [80, 16], [81, 16], [82, 20], [71, 7], [75, 7], [83, 7], [83, 10], [79, 7]], 'c');
  // 정비소
  house(5, 42, 18, 56); fill(6, 46, 17, 46, '#'); fill(12, 43, 12, 45, '#'); put([[9, 46], [15, 46], [8, 42]], 'D'); t[48][18] = 'O'; t[53][18] = 'O'; put([[6, 48], [6, 49], [6, 55], [7, 55], [12, 55], [13, 55], [10, 51], [11, 51], [6, 45], [17, 43]], 'c');
  // 은신처: 낡은 차고. 왼쪽 홀(게시판·탁자·보급) + 오른쪽 무기고, 문은 주차장 쪽과 큰길 쪽
  house(24, 47, 38, 59); fill(32, 48, 32, 58, '#'); put([[24, 53], [32, 53], [38, 53]], 'D');
  put([[28, 51], [29, 51], [25, 48], [26, 48], [30, 55], [30, 56], [30, 57], [31, 55], [31, 56], [31, 57], [25, 56], [25, 57], [25, 50], [34, 48], [35, 48], [36, 48], [37, 50], [37, 51], [33, 57], [34, 57], [37, 56], [37, 57], [36, 57]], 'c');
  // 주택 두 채
  house(69, 40, 84, 49); fill(76, 41, 76, 48, '#'); fill(77, 45, 83, 45, '#'); put([[69, 44], [76, 43], [76, 47]], 'D'); put([[71, 41], [72, 41], [75, 45], [74, 41], [82, 41], [79, 48], [80, 48]], 'c');
  house(69, 52, 84, 60); fill(76, 53, 76, 59, '#'); put([[69, 56], [76, 56]], 'D'); put([[71, 53], [72, 53], [71, 59], [74, 59], [82, 53], [83, 53], [79, 59]], 'c');
  harborLayout(t, fill, put, house);
  const stamp = (x, z, a, w, l, id) => { for (let k = Math.floor(z - l); k <= z + l; k++) for (let i = Math.floor(x - l); i <= x + l; i++) if (t[k] && t[k][i] === ',' && inRect(i + 0.5, k + 0.5, x, z, a, w, l, 0.05)) { t[k][i] = 'v'; if (id != null) car[i + k * W] = id; } };
  CARS.forEach(([k, x, z, a], i) => stamp(x, z, a, ...DIM[k], i)); for (const [x, z, a] of BAR) stamp(x, z, a, ...DIM.barrier); for (const [x, z, a] of HEDGE) stamp(x, z, a, 2, 0.7); for (const [x, z] of BOOM) t[Math.floor(z)][Math.floor(x)] = 'v';
  t[32][7] = 'P';
  return { g, car, big: Uint8Array.from(t.flat().map((c) => (c === 'B' ? 1 : c === 'K' ? 2 : 0))), rows: t.map((r) => r.join('').replace(/[BK]/g, '#')) };
}
export { outWall };
export const TOWN = { W, H, ...layout(), van: { x: 33.4, z: 13 }, BOOM };
TOWN.oldRows = TOWN.rows.map((r) => [...r].map((c, x) => (x >= 86 && x <= 88 && c === ',' ? 'v' : c)).join('')); // 도시 탈출 작전은 봉쇄선 안쪽에서만
// 방 이름·바닥·가구 종류 (칸 좌표로 찾는다)
const ROOMS = [[8, 8, '경찰서', 'tile-floor', 2], [15, 8, '경찰서', 'wood-floor', 2], [22, 8, '경찰서', 'tile-floor', 0], [10, 12, '경찰서', 'tile-floor', 0], [9, 18, '경찰서', 'tile-floor', 1], [23, 18, '경찰서', 'wood-floor', 2], [56, 20, '약국', 'tile-floor', 2], [54, 12, '약국', 'tile-floor', 0], [62, 12, '약국', 'tile-floor', 0], [76, 20, '전파상', 'wood-floor', 1], [73, 10, '전파상', 'concrete-floor', 0], [80, 10, '전파상', 'concrete-floor', 0],
  [12, 53, '정비소', 'concrete-floor', 0], [8, 44, '정비소', 'wood-floor', 2], [15, 44, '정비소', 'concrete-floor', 0], [72, 45, '주택', 'wood-floor', 1], [80, 42, '주택', 'carpet', 3], [80, 47, '주택', 'tile-floor', 3], [72, 56, '주택', 'wood-floor', 1], [80, 56, '주택', 'carpet', 3], [28, 54, '은신처', 'wood-floor', 0], [35, 53, '은신처 무기고', 'tile-floor', 0], ...HROOMS];
export function townRooms(G) {
  G.town = TOWN; G.big = TOWN.big; const o = G.roomAt(7.5, 32.5); o.outdoor = o.corridor = o.revealed = o.cleared = true; o.name = '거리';
  for (const [x, z, name, floor, theme, pal] of ROOMS) { const r = G.roomAt(x + 0.5, z + 0.5); if (r && r !== o) Object.assign(r, { name, floor, theme, ...(pal ? { pal } : {}), hq: /^은신처|^항구 초소/.test(name) }); }
}
// 찾아야 할 물건이 놓일 수 있는 자리
export const SITES = { fuel: [[15, 48, '정비소'], [8, 54, '정비소'], [15, 45, '정비소']], gen: [[80, 11, '전파상'], [73, 9, '전파상'], [82, 57, '주택']], radio: [[23, 8, '경찰서'], [16, 8, '경찰서'], [82, 43, '주택']], med: [[56, 11, '약국'], [62, 11, '약국']] };

// ───────── 에셋 (좀비 작전을 처음 열 때만 받는다) ─────────
export const Z = { m: {}, ready: null };
const MODELS = ['car_sedan', 'car_suv', 'car_wagon', 'car_pickup', 'car_minivan', 'car_hatch', 'covered_car', 'van', 'concrete_road_barrier_02', 'street_lamp_02', 'trashbag', 'utility_box_01', 'old_tyre', 'metal_jerrycan_green', 'portable_generator', 'medical_box', 'vintage_radio_transceiver'];
export function loadZ(onProg) {
  if (Z.ready) return Z.ready; const gl = new GLTFLoader(), tl = new THREE.TextureLoader(), B = 'assets/', jobs = [];
  for (const n of MODELS) jobs.push(gl.loadAsync(`${B}models/z/${n}.glb`).then((g) => { Z.m[n] = norm(g.scene, n); }).catch((e) => console.warn('좀비 에셋', n, e)));
  for (const [n, size] of Object.entries({ asphalt: 4, pavement: 2.6, grass: 3.2, brick: 2 })) { const t = A.tex[n] = { size }; for (const k of ['color', 'normal', 'roughness', 'ao']) jobs.push(tl.loadAsync(`${B}textures/${n}/${n}-${k}.jpg`).then((x) => { x.wrapS = x.wrapT = THREE.RepeatWrapping; x.anisotropy = 16; if (k === 'color') x.colorSpace = THREE.SRGBColorSpace; t[k] = x; }).catch(() => {})); }
  jobs.push(loadSounds([...Array.from({ length: 11 }, (_, i) => `groan-${i + 1}`), 'wind-loop', 'fire-loop', 'siren-far', 'crow', 'car-start', 'car-alarm'].map((n) => ({ name: 'z:' + n, url: `${B}audio/z/${n}.ogg` }))));
  let n = 0; for (const j of jobs) j.then(() => onProg && onProg(++n / jobs.length));
  return (Z.ready = Promise.all(jobs));
}
const gotO = {}; // 실내 작전의 바깥 풍경: 쓰는 모델·바닥 질감만 받는다
export function loadOut(models, texs) {
  const gl = new GLTFLoader(), tl = new THREE.TextureLoader(), B = 'assets/', one = (k, f) => gotO[k] || (gotO[k] = f());
  return Promise.all([...models.map((n) => one(n, () => Z.m[n] ? 0 : gl.loadAsync(`${B}models/z/${n}.glb`).then((g) => { Z.m[n] = Z.m[n] || norm(g.scene, n); }).catch((e) => console.warn('바깥 에셋', n, e)))),
    ...Object.entries({ asphalt: 4, pavement: 2.6, grass: 3.2, brick: 2 }).filter(([n]) => texs.includes(n)).map(([n, size]) => one('t:' + n, () => { if (A.tex[n]) return 0; const t = { size }; return Promise.all(['color', 'normal', 'roughness', 'ao'].map((k) => tl.loadAsync(`${B}textures/${n}/${n}-${k}.jpg`).then((x) => { x.wrapS = x.wrapT = THREE.RepeatWrapping; x.anisotropy = 8; if (k === 'color') x.colorSpace = THREE.SRGBColorSpace; t[k] = x; }))).then(() => { A.tex[n] = A.tex[n] || t; }); }))]);
}
// 모델 정렬: 긴 축을 Z로 돌리고 바닥 중심을 원점으로 옮긴다
function norm(s, n) {
  s.updateMatrixWorld(true); const v = new THREE.Vector3(), P = []; s.traverse((o) => { if (!o.isMesh) return; o.castShadow = o.receiveShadow = true; const p = o.geometry.attributes.position, st = Math.max(1, (p.count / 900) | 0); for (let i = 0; i < p.count; i += st) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); P.push([v.x, v.z]); } for (const m of [].concat(o.material)) { m.envMapIntensity = 0.7; if (m.transparent) o.castShadow = false; } });
  let a = 0; if (/^(car_|van|covered)/.test(n)) { let best = 1e9; for (let i = 0; i < 180; i++) { const r = i * PI / 180, c = Math.cos(r), q = Math.sin(r); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [x, z] of P) { const X = x * c + z * q, Y = -x * q + z * c; x0 = Math.min(x0, X); x1 = Math.max(x1, X); z0 = Math.min(z0, Y); z1 = Math.max(z1, Y); } const ar = (x1 - x0) * (z1 - z0) + (x1 - x0 > z1 - z0 ? 50 : 0); if (ar < best) { best = ar; a = r; } } }
  const w = new THREE.Group(); s.rotation.y += 0; const h = new THREE.Group(); h.rotation.y = a; h.add(s); w.add(h); w.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(w, true), c = b.getCenter(new THREE.Vector3()); h.position.set(-c.x, -b.min.y, -c.z); w.userData.size = b.getSize(new THREE.Vector3()); return w;
}
const tint = {};
export function prop(n, color) { // 복제 + 차체 색
  const s = Z.m[n]; if (!s) return new THREE.Group(); const m = s.clone(true);
  if (color != null) m.traverse((o) => { if (!o.isMesh || !/^body/i.test(o.material.name || o.name)) return; const k = o.material.uuid + color; o.material = tint[k] || (tint[k] = Object.assign(o.material.clone(), { color: new THREE.Color(color), roughness: 0.42, metalness: 0.25 })); });
  return m;
}

// ───────── 야외 모델링 ─────────
const wuv = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aN; varying float vN; varying vec3 vWp, vWn; varying vec2 vF;').replace('#include <uv_vertex>', `#include <uv_vertex>
  { vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.); vWp = wp.xyz; vWn = normal; vN = aN; vF = position.xz + .5; vec2 q = abs(normal.x) > .5 ? vec2(wp.z, wp.y) : abs(normal.y) > .5 ? wp.xz : vec2(wp.x, wp.y); q /= 2.;
    #ifdef USE_MAP
    vMapUv = q;
    #endif
    #ifdef USE_NORMALMAP
    vNormalMapUv = q;
    #endif
    #ifdef USE_ROUGHNESSMAP
    vRoughnessMapUv = q;
    #endif
    #ifdef USE_AOMAP
    vAoMapUv = q;
    #endif
  }`); };
export function facade(m) { // 벽돌 외벽 + 창문·셔터 + 옥상 띠
  m.onBeforeCompile = (sh) => { injectGI(sh); wuv(sh);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vN; varying vec3 vWp, vWn; varying vec2 vF; float gR = -1.; vec3 gL = vec3(0.);\n${NOISE}`).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += gL;').replace('#include <color_fragment>', `#include <color_fragment>
      { float u = abs(vWn.x) > .5 ? vWp.z : vWp.x, y = vWp.y, b = floor(u / 9. + (abs(vWn.x) > .5 ? 3. : 0.)); vec3 k = diffuseColor.rgb; float t = h21(vec2(b, 7.)); k = mix(k, vec3(dot(k, vec3(.33))) * vec3(1.15, 1.05, .92) * 1.5, step(.45, t) * .8); k *= .75 + .5 * fb(vec2(u, y) * .7);
        float c = floor(u / 1.8), x = (fract(u / 1.8) - .5) * 1.8, r = h21(vec2(c, 3.)); vec2 d = vec2(abs(x) - .55, abs(y - 1.62) - .72); float e = max(d.x, d.y);
        if (r > .18) { if (e < 0.) { float fr = max(max(d.x + .06, d.y + .06), max(.022 - abs(x), .022 - abs(y - 1.9))); vec3 gl = mix(vec3(.018, .022, .03), vec3(.42, .22, .12), smoothstep(.9, 2.4, y + x * .35 + n21(vec2(c, y)) * .3) * .45); if (r > .8) { gl = vec3(.1, .098, .09) * (.6 + .5 * step(.35, fract(y * 9.))); gR = .7; } else gR = .12; k = fr > 0. ? vec3(.07, .066, .06) : gl; if (fr > 0.) gR = .6; else if (r < .42) { float bl = step(.5, h21(vec2(c, 9.))), fo = .75 + .25 * sin((x + bl) * 60.); vec3 lc = mix(vec3(1., .62, .28), vec3(.62, .78, 1.), step(.33, r)); gL = lc * (.34 + .3 * h21(vec2(c, 5.))) * mix(1., fo, bl) * smoothstep(.75, 1.9, y + .5) * (1. - .45 * smoothstep(.1, .5, abs(x))); } } else if (y < .9 && y > .82 && d.x < .08) k = vec3(.24, .22, .2); }
        float dr = smoothstep(.55, .85, n21(vec2(u * 5., 1.))) * smoothstep(3.2, 1.6, y) ; k *= 1. - .28 * dr; k = mix(k, k * vec3(.45, .42, .38), smoothstep(.7, 0., y + fb(vec2(u, y) * 2.) * .4 - .2)); if (y > 3.1) k = vec3(.2, .185, .165) * (.8 + .4 * n21(vec2(u * 8., y))); diffuseColor.rgb = k; }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nif (gR >= 0.) roughnessFactor = gR;').replace('#include <normal_fragment_maps>', 'if (gR < 0.) {\n#include <normal_fragment_maps>\n}'); }; m.customProgramCacheKey = () => 'facade'; return m;
}
export function roof(m) { // 옥상: 자갈 방수층 + 난간 테두리
  m.onBeforeCompile = (sh) => { injectGI(sh); wuv(sh);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vN; varying vec3 vWp, vWn; varying vec2 vF;\n${NOISE}`).replace('#include <color_fragment>', `#include <color_fragment>
      { vec2 p = vWp.xz; float n = floor(vN + .5), a = fb(p * .5), g = n21(p * 34.), b0 = mod(n, 2.), b1 = mod(floor(n / 2.), 2.), b2 = mod(floor(n / 4.), 2.), b3 = mod(floor(n / 8.), 2.); float d = min(min(mix(9., vF.x, b0), mix(9., 1. - vF.x, b1)), min(mix(9., vF.y, b2), mix(9., 1. - vF.y, b3)));
        vec3 k = mix(vec3(.06, .061, .064), vec3(.112, .111, .11), a) * (.65 + .7 * g); k *= 1. - .35 * smoothstep(.62, .74, fb(p * .9 + 9.)); vec2 s = abs(fract(p / 3.) - .5) * 3.; k *= 1. - .3 * smoothstep(.03, .01, 1.5 - max(s.x, s.y)); k = mix(k, k * .35, smoothstep(.36, .2, d)); k = mix(vec3(.25, .245, .235) * (.8 + .4 * a), k, smoothstep(.2, .215, d)); k *= mix(.55, 1., smoothstep(.0, .02, d)); diffuseColor.rgb = k; }`); }; m.customProgramCacheKey = () => 'roofTop'; return m;
}
function paint(m) { // 닳은 도로 도색
  m.onBeforeCompile = (sh) => { injectGI(sh); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vPp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPp = position.xz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vPp;\n${NOISE}`).replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.a *= smoothstep(.62, .4, fb(vPp * 2.6) * .75 + n21(vPp * 26.) * .3) * .82; diffuseColor.rgb *= .75 + .35 * n21(vPp * 9.);'); }; m.customProgramCacheKey = () => 'roadPaint'; return m;
}
export function roofMat() { const m = new THREE.MeshStandardMaterial({ roughness: 1, transparent: true, envMapIntensity: 0.2 }); m.onBeforeCompile = (sh) => { injectGI(sh); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vPp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPp = position.xz;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vPp;\n${NOISE}`).replace('#include <color_fragment>', '#include <color_fragment>\n { vec2 p = vPp; float a = fb(p * .5), g = n21(p * 30.); vec3 k = mix(vec3(.055, .056, .06), vec3(.098, .097, .097), a) * (.7 + .6 * g); vec2 s = abs(fract(p / 3.) - .5) * 3.; k *= 1. - .3 * smoothstep(.035, .01, 1.5 - max(s.x, s.y)); k *= 1. - .3 * smoothstep(.6, .72, fb(p * .8 + 4.)); diffuseColor.rgb = k; }'); }; m.customProgramCacheKey = () => 'roomRoof'; return m; }

export function buildTown(scene, G) {
  const T = TOWN, o = new THREE.Object3D(), out = { lamps: [], cars: [], barrels: [], fires: [], van: null }, add = (m) => { m.matrixAutoUpdate = false; m.updateMatrix(); m.traverse((q) => { q.matrixAutoUpdate = false; q.updateMatrix(); }); scene.add(m); return m; }, at = (m, x, z, a = 0, y = 0) => { m.position.set(x, y, z); m.rotation.y = a; return add(m); };
  const isB = (x, z) => (x >= EAST ? false : x < 0 || z < 0 || z >= H ? !((z >= 27 && z <= 37) || (x >= 39 && x <= 49)) : T.big[x + z * W] === 1);
  // 주변 건물: 칸마다 상자 하나, 맵 밖은 큰 상자
  { const L = []; for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) if (T.big[x + z * W] === 1) L.push([x + 0.5, z + 0.5, 1, 1, (isB(x - 1, z) ? 0 : 1) + (isB(x + 1, z) ? 0 : 2) + (isB(x, z - 1) ? 0 : 4) + (isB(x, z + 1) ? 0 : 8)]); const R = 34; for (const [x0, x1] of [[-R, 0], [0, 39], [50, EAST]]) for (const [z0, z1] of [[-R, 0], [0, 27], [38, H], [H, H + R]]) if (x0 < 0 || z0 < 0 || z1 > H) L.push([(x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0, 0]);
    const g = new THREE.BoxGeometry(1, 3.3, 1), side = facade(texMat('brick', 0xb8aaa0)), top = roof(texMat('concrete-floor')), aN = new Float32Array(L.length), m = new THREE.InstancedMesh(g, [side, side, top, side, side, side], L.length); top.map = null; L.forEach(([x, z, w, d, n], i) => { o.position.set(x, 1.65, z); o.rotation.set(0, 0, 0); o.scale.set(w, 1, d); o.updateMatrix(); m.setMatrixAt(i, o.matrix); aN[i] = n; }); g.setAttribute('aN', new THREE.InstancedBufferAttribute(aN, 1)); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; add(m); }
  // 맵 밖으로 이어지는 도로
  for (const [n, x0, z0, x1, z1] of [['asphalt', -34, 29, 0, 36], ['asphalt', 41, -34, 48, 0], ['asphalt', 41, H, 48, H + 34], ['pavement', -34, 27, 0, 29], ['pavement', -34, 36, 0, 38], ['pavement', 39, -34, 41, 0], ['pavement', 48, -34, 50, 0], ['pavement', 39, H, 41, H + 34], ['pavement', 48, H, 50, H + 34]]) { const s = A.tex[n].size, g = new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-PI / 2).translate((x0 + x1) / 2, 0, (z0 + z1) / 2), p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < 4; i++) u.setXY(i, p.getX(i) / s, p.getZ(i) / s); const m = new THREE.Mesh(g, texMat(n, 0x9a9a9a)); m.receiveShadow = true; add(m); }
  // 도로 도색
  { const P = [], I = [], C = [], q = (x0, z0, x1, z1, c = [0.62, 0.6, 0.55]) => { const n = P.length / 3; P.push(x0, 0.006, z0, x1, 0.006, z0, x1, 0.006, z1, x0, 0.006, z1); for (let i = 0; i < 4; i++) C.push(...c); I.push(n, n + 2, n + 1, n, n + 3, n + 2); }, Y = [0.62, 0.42, 0.1];
    for (const [a, b] of [[-34, 38], [51, 132]]) for (const d of [-0.16, 0.06]) q(a, 32.5 + d, b, 32.6 + d, Y); for (const [a, b] of [[-34, 26], [39, H + 34]]) for (const d of [-0.16, 0.06]) q(44.5 + d, a, 44.6 + d, b, Y);
    for (let i = 0; i < 7; i++) { q(37.6, 29.2 + i, 39.8, 29.75 + i); q(49.2, 29.2 + i, 51.4, 29.75 + i); q(41.2 + i, 25.6, 41.75 + i, 27.8); q(41.2 + i, 37.2, 41.75 + i, 39.4); }
    q(36.7, 32.8, 37, 35.8); q(52, 29.2, 52.3, 32.2); q(41.2, 24.6, 44.2, 24.9); q(44.8, 40.1, 47.8, 40.4);
    for (let i = 0; i < 6; i++) { q(20.6 + i * 3.2, 39.2, 20.7 + i * 3.2, 44); if (i < 1 || i > 5) q(20.6 + i * 3.2, 57, 20.7 + i * 3.2, 60.6); } for (let i = 0; i < 4; i++) q(29.2 + i * 3, 3.6, 29.3 + i * 3, 9);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setIndex(I); const m = new THREE.Mesh(g, paint(new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, depthWrite: false, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }))); m.receiveShadow = true; add(m); }
  // 연석
  { const L = [], gr = (x, z) => (x < 0 || z < 0 || x >= W || z >= H ? 0 : T.g[x + z * W] > 4 ? 0 : T.g[x + z * W]); for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) if (gr(x, z) === 1) for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) if (gr(x + a, z + b) > 1) L.push([x + 0.5 + a * 0.57, z + 0.5 + b * 0.57, a]);
    for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) if (gr(x, z) === 3) for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) if (gr(x + a, z + b) === 2) L.push([x + 0.5 + a * 0.54, z + 0.5 + b * 0.54, a, 0.5]);
    const m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.09, 0.15), texMat('concrete-wall', 0x8fa3ba), L.length); L.forEach(([x, z, a, k = 1], i) => { o.position.set(x, 0.025, z); o.rotation.set(0, a ? PI / 2 : 0, 0); o.scale.set(1.0, 1, k); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.receiveShadow = m.castShadow = true; m.frustumCulled = false; add(m); }
  // 자동차·바리케이드
  CARS.forEach(([k, x, z, a, c], i) => { const m = at(prop(k, c == null ? null : PAINT[c]), x, z, a + (i % 3 === 0 ? PI : 0)); const q = { k, x, z, a, mesh: m }; out.cars.push(q); if (k === 'van') out.van = q; });
  for (const [x, z, a] of BAR) at(prop('concrete_road_barrier_02'), x, z, a);
  for (const [x, z] of BOOM) { const m = fitProp(['Barrel_01', 'barrel-explosive'], 0.64, 0.64, 0.98); if (!m) continue; m.traverse((q) => { if (!q.isMesh) return; q.castShadow = q.receiveShadow = true; const k = q.material.uuid + 'boom'; q.material = tint[k] || (tint[k] = Object.assign(q.material.clone(), { color: new THREE.Color(1.05, 0.13, 0.07), roughness: 0.55, metalness: 0.1 })); }); at(m, x, z, rnd(0, 6)); out.barrels.push({ x, z, i: Math.floor(x) + Math.floor(z) * W, mesh: m, on: true }); }
  // 가로등: 기둥은 코드로, 등기구는 모델
  { const pole = new THREE.MeshStandardMaterial({ color: 0x24282a, roughness: 0.55, metalness: 0.6 }), glow = new THREE.MeshBasicMaterial({ color: 0xffd9a0 }); let nd = 0; for (const d of G.doors) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = d.x + a * 1.2 + 0.5, Q = d.z + b * 1.2 + 0.5, r = G.roomAt(X, Q); if (r && r.outdoor && nd < 24) { out.lamps.push({ x: X, z: Q, h: 1.9, r: 5.5, c: new THREE.Color([0xffd2a0, 0x9fd8c8, 0xffb070, 0xbcd2ff][nd++ % 4]).multiplyScalar(0.8) }); break; } } // 현관등·간판 불빛
    for (const [x, z, a] of [[10.5, 28.4, 0], [24.5, 36.6, PI], [38.6, 28.4, 0], [50.6, 36.6, PI], [64.5, 28.4, 0], [78.5, 36.6, PI], [40.4, 12.5, PI / 2], [48.6, 52.5, -PI / 2], ...HPOLE]) { const g = new THREE.Group(), P = (geo, X, Y, Q, r) => { const m = new THREE.Mesh(geo, pole); m.position.set(X, Y, Q); if (r) m.rotation.x = r; m.castShadow = true; g.add(m); }; P(new THREE.CylinderGeometry(0.045, 0.075, 4, 10), 0, 2, 0); P(new THREE.CylinderGeometry(0.13, 0.15, 0.35, 10), 0, 0.17, 0); P(new THREE.CylinderGeometry(0.035, 0.035, 1.3, 8), 0, 3.95, 0.6, PI / 2); const h = prop('street_lamp_02'); h.scale.setScalar(0.55); h.position.set(0, 3.45, 1.15); g.add(h); const e = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), glow); e.position.set(0, 3.52, 1.15); g.add(e); at(g, x, z, a); out.lamps.push({ x: x + Math.sin(a) * 1.15, z: z + Math.cos(a) * 1.15, h: 3.4, r: 11, c: new THREE.Color(0xffb46a).multiplyScalar(2.3) }); } }
  // 자잘한 소품 (길을 막지 않는다)
  for (const [n, list] of Object.entries({ trashbag: [[51.4, 21.4], [51.2, 20.7], [69.2, 9.6], [66.6, 20.5], [66.4, 21.2], [28.6, 20.6], [19.3, 43.2], [19.5, 43.9], [68.4, 50.6], [48.7, 28.2], [4.6, 27.4]], utility_box_01: [[28.4, 6.5], [66.4, 14.4], [19.4, 55.6], [38.7, 26.5], [49.6, 38.4]], old_tyre: [[19.6, 46.4], [20.2, 46.9], [19.5, 57.3], [7.3, 47.6], [16.4, 55.3]] })) list.forEach(([x, z], i) => { const m = prop(n); m.scale.setScalar(n === 'trashbag' ? 1.25 : 1); at(m, x, z, i * 2.1); });
  for (const [x, z, a] of [[55, 46, 0.2], [62.5, 53.5, 1.4]]) { const m = fitProp(['WoodenTable_01', 'table'], 1.7, 0.95, 0.85); if (m) { at(m, x, z, a); } }
  hedges(add); trees(add, G); street(add, at, G, isB); buildHarbor(scene, G, { add, at, prop, H }); out.lamps.unshift(...harborLamps()); return out;
}
const block = (G, x, z) => { const i = Math.floor(x) + Math.floor(z) * W; if (G.t[i] === 0) G.t[i] = 2; };
// 가로수: 가지를 갈라 가며 만든 나무 세 그루를 돌려 쓴다. 잎은 듬성듬성해서 아래 대원이 보인다
const TREE = [[7.5, 27.5], [20.5, 27.5], [56.5, 27.5], [73.5, 27.5], [82.5, 27.5], [8.5, 37.5], [16.5, 37.5], [33.5, 37.5], [39.5, 8.5], [39.5, 18.5], [39.5, 46.5], [39.5, 56.5], [49.5, 14.5], [49.5, 45.5], [49.5, 57.5], [54.5, 43.5], [63.5, 43.5], [53.5, 55.5], [61.5, 56.5], [63.5, 47.5], [73.5, 38.5], [80.5, 38.5]];
export function trees(add, G, LS) { const TR = LS || TREE;
  const c = document.createElement('canvas'); c.width = c.height = 64; c.width = c.height = 128; { const x = c.getContext('2d'); for (let i = 0; i < 7; i++) { x.save(); x.translate(64 + (i ? Math.cos(i * 1.05) * 36 : 0), 64 + (i ? Math.sin(i * 1.05) * 36 : 0)); x.rotate(i * 2.4 + 0.4); x.fillStyle = ['#fff', '#cfcfcf', '#e6e6e6'][i % 3]; x.beginPath(); x.moveTo(-25, 0); x.bezierCurveTo(-12, -17, 10, -15, 26, 0); x.bezierCurveTo(10, 15, -12, 17, -25, 0); x.fill(); x.strokeStyle = 'rgba(70,45,20,.5)'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(-24, 0); x.lineTo(24, 0); for (const k of [-10, 0, 10]) { x.moveTo(k, 0); x.lineTo(k + 8, -8); x.moveTo(k, 0); x.lineTo(k + 8, 8); } x.stroke(); x.restore(); } }
  const lt = new THREE.CanvasTexture(c); lt.colorSpace = THREE.SRGBColorSpace; const bark = new THREE.MeshStandardMaterial({ color: 0x4a3d33, roughness: 0.95, vertexColors: true, envMapIntensity: 0.2 }), leafM = new THREE.MeshStandardMaterial({ map: lt, alphaTest: 0.45, side: THREE.DoubleSide, vertexColors: true, roughness: 0.85, envMapIntensity: 0.25 }), o = new THREE.Object3D(), up = new THREE.Vector3(0, 1, 0);
  for (let v = 0; v < 3; v++) { const B = { p: [], n: [], c: [], i: [] }, F = { p: [], n: [], c: [], u: [], i: [] }, q = new THREE.Quaternion(), w = new THREE.Vector3(), col = new THREE.Color(), e = new THREE.Euler();
    const limb = (a, d, len, r, dep) => { const b = a.clone().addScaledVector(d, len), S = dep > 2 ? 4 : 6; q.setFromUnitVectors(up, d); const k = B.p.length / 3; for (const [pt, rr] of [[a, r], [b, r * 0.62]]) for (let s = 0; s < S; s++) { const t = s / S * 6.283; w.set(Math.cos(t), 0, Math.sin(t)).applyQuaternion(q); B.p.push(pt.x + w.x * rr, pt.y + w.y * rr, pt.z + w.z * rr); B.n.push(w.x, w.y, w.z); const g = rnd(0.7, 1.15); B.c.push(g, g, g); } for (let s = 0; s < S; s++) { const n = (s + 1) % S; B.i.push(k + s, k + S + s, k + n, k + n, k + S + s, k + S + n); }
      if (dep >= 3) for (let l = 0; l < 9; l++) { const x = b.x + rnd(-0.34, 0.34), y = b.y + rnd(-0.25, 0.3), z = b.z + rnd(-0.34, 0.34), s = rnd(0.07, 0.12); e.set(rnd(-1.6, -0.6), rnd(0, 6.28), rnd(-0.6, 0.6)); col.setHSL(0.075 + rnd(-0.03, 0.05), rnd(0.55, 0.75), rnd(0.24, 0.42)); const m = F.p.length / 3; for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { w.set(i * s, j * s, 0).applyEuler(e); F.p.push(x + w.x, y + w.y, z + w.z); F.n.push(x * 0.3, 0.85, z * 0.3); F.u.push(i / 2 + 0.5, j / 2 + 0.5); F.c.push(col.r, col.g, col.b); } F.i.push(m, m + 1, m + 2, m, m + 2, m + 3); }
      if (dep < 4) for (let n = dep === 0 ? 5 : dep === 1 ? 3 : 2, s = 0, t0 = rnd(0, 6); s < n; s++) { const t = t0 + s / n * 6.28 + rnd(-0.4, 0.4), sp = dep === 0 ? 0.85 : 0.75; w.set(Math.cos(t) * sp, 0, Math.sin(t) * sp).applyQuaternion(q); const dd = d.clone().add(w); dd.y += 0.12; limb(b, dd.normalize(), len * rnd(0.55, 0.72) * (dep ? 1 : 0.85), r * 0.6, dep + 1); } };
    limb(new THREE.Vector3(0, 0, 0), new THREE.Vector3(rnd(-0.05, 0.05), 1, rnd(-0.05, 0.05)).normalize(), 1.75, 0.13, 0);
    const geo = (D) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(D.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(D.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(D.c, 3)); if (D.u) g.setAttribute('uv', new THREE.Float32BufferAttribute(D.u, 2)); g.setIndex(D.i); return g; };
    const L = TR.filter((_, i) => i % 3 === v); if (!L.length) continue; const a = new THREE.InstancedMesh(geo(B), bark, L.length), b = new THREE.InstancedMesh(geo(F), leafM, L.length); L.forEach(([x, z], i) => { o.position.set(x, 0, z); o.rotation.set(0, rnd(0, 6), 0); o.scale.setScalar(rnd(0.86, 1.06)); o.updateMatrix(); a.setMatrixAt(i, o.matrix); b.setMatrixAt(i, o.matrix); if (!LS) block(G, x, z); }); for (const m of [a, b]) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.userData.noLod = true; add(m); } }
  // 보도 위 나무 밑 철판
  if (!LS) { const L = TREE.filter(([x, z]) => TOWN.g[Math.floor(x) + Math.floor(z) * W] === 2), m = new THREE.InstancedMesh(new THREE.BoxGeometry(0.94, 0.02, 0.94), new THREE.MeshStandardMaterial({ color: 0x25211d, roughness: 0.9, metalness: 0.2 }), L.length); L.forEach(([x, z], i) => { o.position.set(x, 0.008, z); o.rotation.set(0, 0, 0); o.scale.setScalar(1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.receiveShadow = true; m.frustumCulled = false; add(m); }
}
// 옥상 설비: 실외기·환기구·배관을 한 덩이로
// 잔부품을 재질별로 한 덩어리로 합친다 (그리는 횟수 절감)
export function squash(g) { g.updateMatrixWorld(true); const M = new Map(); g.traverse((q) => { if (q.isMesh) { const e = M.get(q.material) || M.set(q.material, []).get(q.material); e.push(q.geometry.clone().applyMatrix4(q.matrixWorld)); } }); const o = new THREE.Group(); for (const [m, L] of M) { const q = new THREE.Mesh(mergeGeometries(L), m); q.castShadow = !m.isMeshBasicMaterial; q.receiveShadow = true; o.add(q); L.forEach((x) => x.dispose()); } return o; }
const RU = {}, RP = []; export function roofUnit(k = 0) { const p = RP[k % 3] || (RP[k % 3] = squash(roofParts(k))); return p.clone(); }
function roofParts(k) {
  if (!RU.m) { RU.m = new THREE.MeshStandardMaterial({ color: 0x8d9190, roughness: 0.6, metalness: 0.45 }); RU.d = new THREE.MeshStandardMaterial({ color: 0x17191a, roughness: 0.8 }); RU.g = new THREE.MeshStandardMaterial({ color: 0x5d625f, roughness: 0.5, metalness: 0.6 }); }
  const g = new THREE.Group(), P = (geo, m, x, y, z, rx = 0, rz = 0) => { const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); q.rotation.set(rx, 0, rz); q.castShadow = q.receiveShadow = true; g.add(q); return q; }, B = (w, h, d) => new THREE.BoxGeometry(w, h, d), C = (a, b, h, n = 18) => new THREE.CylinderGeometry(a, b, h, n);
  if (k % 3 === 2) { P(B(1.5, 0.24, 1.0), RU.g, 0, 0.12, 0); for (const x of [-0.37, 0.37]) P(B(0.66, 0.05, 0.86), RU.d, x, 0.255, 0); } // 채광창
  else for (const x of k % 3 ? [-0.55, 0.55] : [0]) { P(B(0.95, 0.5, 0.85), RU.m, x, 0.33, 0); P(B(0.85, 0.08, 0.75), RU.d, x, 0.05, 0); P(C(0.34, 0.34, 0.03), RU.d, x, 0.59, 0); P(C(0.07, 0.07, 0.04), RU.m, x, 0.61, 0); for (let i = 0; i < 4; i++) { const b = P(B(0.6, 0.012, 0.07), RU.g, x, 0.61, 0); b.rotation.y = i * PI / 4; } for (let i = 0; i < 4; i++) P(B(0.8, 0.03, 0.01), RU.d, x, 0.2 + i * 0.09, 0.428); }
  P(C(0.09, 0.09, 0.4), RU.g, 1.35, 0.2, 0.5); P(C(0.15, 0.12, 0.1), RU.g, 1.35, 0.44, 0.5); P(C(0.035, 0.035, 1.6, 8), RU.g, 0.4, 0.05, 0.62, 0, PI / 2); return g;
}
function street(add, at, G, isB) {
  // 신호등: 정전된 교차로라 황색만 켜져 있다
  { const pole = new THREE.MeshStandardMaterial({ color: 0x2b2f30, roughness: 0.5, metalness: 0.6 }), dark = new THREE.MeshStandardMaterial({ color: 0x101213, roughness: 0.7 }), lens = [0x3a0d0a, 0xffa62e, 0x0a2a16].map((c, i) => (i === 1 ? new THREE.MeshBasicMaterial({ color: c }) : new THREE.MeshStandardMaterial({ color: c, roughness: 0.3 })));
    for (const [x, z, a] of [[40.4, 28.4, 0], [48.6, 28.4, -PI / 2], [48.6, 36.6, PI], [40.4, 36.6, PI / 2]]) { const g = new THREE.Group(), P = (geo, m, X, Y, Q, r = 0) => { const q = new THREE.Mesh(geo, m); q.position.set(X, Y, Q); q.rotation.x = r; q.castShadow = true; g.add(q); }; P(new THREE.CylinderGeometry(0.06, 0.09, 3.9, 10), pole, 0, 1.95, 0); P(new THREE.CylinderGeometry(0.035, 0.05, 3.1, 8), pole, 0, 3.75, 1.5, PI / 2); P(new THREE.CylinderGeometry(0.16, 0.18, 0.3, 10), pole, 0, 0.15, 0);
      for (const d of [1.5, 2.8]) { P(new THREE.BoxGeometry(0.3, 0.86, 0.24), dark, 0, 3.42, d); for (let i = 0; i < 3; i++) for (const s of [-1, 1]) { const q = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.02, 14), lens[i]); q.rotation.z = PI / 2; q.position.set(0.155 * s, 3.7 - i * 0.27, d); g.add(q); } } at(squash(g), x, z, a); block(G, x, z); } }
  // 대형 쓰레기통
  { const m = [0x2f4a3a, 0x33475a].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, metalness: 0.35 })), lid = new THREE.MeshStandardMaterial({ color: 0x17191a, roughness: 0.75 });
    [[38.4, 15, 0], [69.4, 17, 0], [38.4, 45, 0], [3.7, 40, 0]].forEach(([x, z, a], i) => { const g = new THREE.Group(), P = (w, h, d, q, X, Y, Q, r = 0) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), q); b.position.set(X, Y, Q); b.rotation.z = r; b.castShadow = b.receiveShadow = true; g.add(b); }; P(1.0, 0.95, 1.8, m[i % 2], 0, 0.6, 0); for (const s of [-0.62, 0, 0.62]) P(1.06, 0.9, 0.06, m[i % 2], 0, 0.6, s); P(1.08, 0.05, 0.9, lid, 0, 1.1, -0.46, i % 2 ? 0.05 : 0); P(1.08, 0.05, 0.9, lid, i % 2 ? 0 : -0.1, i % 2 ? 1.1 : 1.2, 0.46, i % 2 ? 0 : -0.35); for (const X of [-0.42, 0.42]) for (const Q of [-0.75, 0.75]) P(0.08, 0.14, 0.14, lid, X, 0.07, Q); at(squash(g), x, z, a); for (const d of [-0.5, 0.4]) block(G, x, z + d); }); }
  // 옥상 설비
  let n = 0; const U = [[], [], []]; for (let z = -9; z < H + 6; z += 5) for (let x = -12; x < W + 12; x += 6) { const X = x + rnd(-1, 1), Q = z + rnd(-0.8, 0.8); let ok = true; for (const [a, b] of [[-2, -1], [2, -1], [-2, 1], [2, 1], [0, 0]]) if (!isB(Math.floor(X + a), Math.floor(Q + b))) ok = false; if (ok) U[n % 3].push([X, Q, (n % 4) * PI / 2]); n++; }
  const o = new THREE.Object3D(); U.forEach((L, k) => { if (L.length) for (const q of roofUnit(k).children) { const m = new THREE.InstancedMesh(q.geometry, q.material, L.length); L.forEach(([x, z, a], i) => { o.position.set(x, 3.31, z); o.rotation.set(0, a, 0); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.userData.noLod = true; add(m); } });
}
// 생울타리·풀: 잎 조각을 모아 만든 한 덩이를 인스턴스로 반복
export function hedges(add, HS = HEDGE, GS = null) {
  const leaf = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); for (let i = 0; i < 7; i++) { x.save(); x.translate(32 + Math.cos(i * 0.9) * 15, 32 + Math.sin(i * 0.9) * 15); x.rotate(i * 0.9 + 0.6); x.fillStyle = ['#8a9a58', '#6f8347', '#a39a52'][i % 3]; x.beginPath(); x.ellipse(0, 0, 13, 6, 0, 0, 7); x.fill(); x.strokeStyle = 'rgba(30,40,15,.6)'; x.beginPath(); x.moveTo(-12, 0); x.lineTo(12, 0); x.stroke(); x.restore(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const mk = (n, w, h, d, s) => { const P = [], N = [], U = [], C = [], I = [], e = new THREE.Euler(), v = new THREE.Vector3(), c = new THREE.Color(); for (let i = 0; i < n; i++) { const f = Math.random(), x = rnd(-w / 2, w / 2), y = f < 0.45 ? h - rnd(0, 0.1) : rnd(0.03, h), z = f < 0.45 ? rnd(-d / 2, d / 2) : (Math.random() < 0.5 ? -1 : 1) * (d / 2 - rnd(0, 0.08)); e.set(rnd(-1.1, -0.4) * (f < 0.45 ? 1.3 : 1), rnd(0, 6.28), rnd(-0.5, 0.5)); c.setHSL(0.2 + rnd(-0.035, 0.03), 0.32, 0.24 + 0.26 * (y / h) + rnd(-0.05, 0.05)); const k = P.length / 3; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { v.set(a * s, b * s, 0).applyEuler(e); P.push(x + v.x, Math.max(0, y + v.y), z + v.z); N.push(x / w * 0.6, 0.8, z / d * 0.6); U.push(a / 2 + 0.5, b / 2 + 0.5); C.push(c.r, c.g, c.b); } I.push(k, k + 1, k + 2, k, k + 2, k + 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); return g; };
  const mat = new THREE.MeshStandardMaterial({ map: leaf, vertexColors: true, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.9, envMapIntensity: 0.3 }), o = new THREE.Object3D();
  { const m = new THREE.InstancedMesh(mk(460, 2.05, 0.85, 0.7, 0.085), mat, HS.length), core = new THREE.InstancedMesh(new THREE.BoxGeometry(1.96, 0.76, 0.56).translate(0, 0.38, 0), new THREE.MeshStandardMaterial({ color: 0x161a0c, roughness: 1 }), HS.length); HS.forEach(([x, z, a], i) => { o.position.set(x, 0, z); o.rotation.set(0, a + (i % 2 ? PI : 0), 0); o.scale.set(1, rnd(0.92, 1.06), 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); core.setMatrixAt(i, o.matrix); }); m.castShadow = core.castShadow = m.receiveShadow = true; m.frustumCulled = core.frustumCulled = false; add(m); add(core); }
  { const cs = GS || []; if (!GS) for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) if (TOWN.g[x + z * W] === 3 && TOWN.rows[z][x] === ',') cs.push([x, z]); const n = Math.min(520, cs.length); if (!n) return; const m = new THREE.InstancedMesh(mk(9, 0.4, 0.14, 0.4, 0.06), mat, n); for (let i = 0; i < n; i++) { const [x, z] = cs[(Math.random() * cs.length) | 0]; o.position.set(x + Math.random(), 0, z + Math.random()); o.rotation.set(0, rnd(0, 6), 0); o.scale.setScalar(rnd(0.7, 1.4)); o.updateMatrix(); m.setMatrixAt(i, o.matrix); } m.receiveShadow = true; m.frustumCulled = false; add(m); }
}
