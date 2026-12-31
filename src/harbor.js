// 항구 구역: 봉쇄선 너머 창고·세관·야적장·오스렌 물류·초소·부두·화물선. town.js 가 배치와 모델링을 불러 쓴다
import * as THREE from 'three';
import { fitProp } from './assets.js';
import { injectGI } from './gi.js';
import { NOISE } from './dress.js';
import { containerGeo, contMat } from './yard.js';
const PI = Math.PI;
export const EAST = 133; // 여기부터 동쪽은 부두와 바다
// 컨테이너: [왼쪽 칸, 위쪽 칸, 가로로 눕힘, 색]. 6×2 칸
const COL = [0x8a3324, 0x2f5a6b, 0x6b7034, 0x9a6a24, 0x3f4a50, 0x55443a], BOX = [
  [103, 41, 1, 0], [110, 41, 1, 1], [103, 45, 0, 3], [107, 45, 1, 4], [115, 45, 0, 0], [107, 49, 1, 2], [103, 53, 1, 1], [111, 53, 1, 5], [103, 57, 1, 4], [111, 57, 1, 0],
  [114, 6, 0, 2], [119, 24, 1, 3], [97, 25, 1, 1], [134, 1, 1, 4], [134, 61, 1, 0],
  [145, 22, 0, 1], [150, 22, 0, 0], [145, 36, 0, 3], [150, 36, 0, 4], [145, 44, 0, 0]];
export const HCARS = [['car_pickup', 97.5, 34.2, PI / 2 - 0.1, 4], ['car_sedan', 108.5, 30.6, PI / 2 + 0.3, 5], ['car_suv', 122.5, 34, PI / 2, 3], ['car_wagon', 93.2, 57.2, 0.06, 2], ['car_minivan', 97.2, 57.4, -0.04, 7], ['car_pickup', 122.6, 60, PI / 2, 1], ['car_hatch', 91.6, 12, 0.02, 6]];
export const HBAR = [[88.4, 29.5, PI / 2], [88.6, 33.2, PI / 2 + 0.08], [88.4, 34.9, PI / 2], [90.8, 31.2, PI / 2 - 0.1], [90.8, 32.8, PI / 2], [90.7, 36.4, PI / 2], [132.6, 29.7, PI / 2], [132.6, 34.6, PI / 2 + 0.1]];
export const HBOOM = [[106.5, 24.5], [116.5, 21.5], [109.5, 52.5], [137.5, 21.5], [135.5, 47.5], [150.5, 45.5], [101.5, 36.5], [117.5, 58.5]];
export const HPOLE = [[96.5, 28.4, 0], [110.5, 36.6, PI], [124.5, 28.4, 0], [134.6, 12, PI / 2], [134.6, 26.5, PI / 2], [134.6, 41, PI / 2], [134.6, 55, PI / 2], [109.5, 39.4, 0], [101.6, 52.4, PI / 2], [116.6, 52, -PI / 2]];
const BAGS = [[93.5, 29.5, 0], [93.5, 30.5, 0], [93.5, 34.5, 0], [93.5, 35.5, 0], [105.5, 23.9, 1], [106.5, 23.9, 1], [136.5, 30.5, 0], [136.5, 31.5, 0]], PAL = [[135, 15], [135, 16], [137, 35], [136, 35], [135, 50], [150, 47], [151, 47], [144, 20], [152, 30], [152, 31], [128, 24], [129, 24], [92, 24]], LIFT = [[100.5, 24, 0.4], [137.2, 44, 2.6]];
export function harborLayout(t, fill, put, house) {
  fill(88, 27, 133, 37, ',', 2); fill(88, 29, 133, 35, ',', 1); fill(90, 3, 133, 26, ',', 4); fill(90, 38, 133, 61, ',', 4); fill(134, 1, 139, 62, ',', 4);
  fill(134, 0, 139, 0, 'v', 4); fill(134, 63, 139, 63, 'v', 4); fill(140, 0, 157, 63, 'v', 5); fill(143, 6, 153, 52, ',', 6); fill(144, 53, 152, 53, ',', 6); fill(145, 54, 151, 54, ',', 6); fill(146, 55, 150, 55, ',', 6); fill(147, 56, 149, 56, ',', 6); fill(140, 30, 142, 31, ',', 6);
  // 3번 창고: 큰 홀 + 사무실
  house(92, 5, 112, 22); fill(93, 11, 99, 11, '#'); fill(99, 6, 99, 10, '#'); put([[96, 11], [92, 17]], 'D'); put([[102, 22], [112, 15]], 'O');
  put([[93, 6], [94, 6], [98, 6], [98, 8], [103, 8], [104, 8], [105, 8], [106, 8], [108, 8], [109, 8], [103, 12], [104, 12], [106, 12], [107, 12], [108, 12], [109, 12], [95, 15], [96, 15], [98, 15], [99, 15], [103, 16], [104, 16], [107, 16], [108, 16], [95, 19], [96, 19], [97, 19], [106, 20], [107, 20], [110, 19], [111, 6], [111, 21], [93, 21]], 'c');
  // 세관 검사장 · 냉동고
  house(117, 5, 131, 21); fill(118, 13, 130, 13, '#'); fill(124, 6, 124, 12, '#'); put([[121, 13], [128, 13], [117, 17]], 'D'); put([[125, 21]], 'O');
  put([[118, 6], [119, 6], [121, 6], [122, 6], [123, 9], [123, 10], [118, 10], [126, 6], [127, 6], [130, 8], [130, 9], [130, 12], [120, 16], [121, 16], [124, 17], [125, 17], [129, 16], [129, 17], [118, 20], [119, 20], [130, 20]], 'c');
  // 오스렌 물류 사무소
  house(118, 42, 132, 57); fill(125, 43, 125, 56, '#'); fill(126, 50, 131, 50, '#'); put([[118, 49], [121, 42], [125, 46], [125, 53], [129, 50]], 'D');
  put([[119, 43], [123, 45], [124, 45], [121, 48], [122, 48], [121, 52], [122, 52], [124, 56], [123, 56], [119, 55], [127, 43], [128, 43], [131, 45], [131, 46], [128, 47], [126, 56], [127, 56], [131, 52], [131, 53], [130, 56]], 'c');
  // 항구 초소: 두 번째 거점
  house(91, 41, 100, 50); put([[95, 41], [100, 46]], 'D'); put([[92, 42], [93, 42], [97, 42], [98, 42], [99, 42], [92, 48], [92, 49], [97, 49], [98, 49], [99, 49], [94, 46], [94, 47], [94, 48]], 'c');
  // 화물선 선실 · 조타실
  house(144, 8, 152, 18); fill(145, 13, 151, 13, '#'); put([[148, 18], [147, 13], [152, 15], [152, 10]], 'D'); put([[150, 14], [151, 14], [145, 16], [145, 17], [148, 9], [149, 9], [151, 11], [145, 9]], 'c'); put([[147, 6], [148, 6], [149, 6], [148, 51], [148, 52]], 'v');
  for (const [x, z, h] of BOX) for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) t[z + (h ? j : i)][x + (h ? i : j)] = 'K';
  for (const [x, z] of BAGS) put([[Math.floor(x), Math.floor(z)]], 'v'); put(PAL, 'v'); put([[91, 36], [92, 36], [91, 37], [92, 37]], 'v'); for (const [x, z] of LIFT) put([[Math.floor(x), Math.floor(z)], [Math.floor(x), Math.floor(z) - 1]], 'v');
}
export const HROOMS = [[106, 18, '3번 창고', 'concrete-floor', 5, 11], [96, 8, '창고 사무실', 'wood-floor', 11, 16], [122, 18, '세관 검사장', 'epoxy', 13, 18], [120, 8, '냉동고', 'epoxy', 14, 19], [128, 10, '세관 창고', 'concrete-floor', 5, 14], [121, 50, '오스렌 물류', 'carpet', 11, 16], [129, 48, '오스렌 전산실', 'raised', 12, 16], [128, 54, '오스렌 창고', 'concrete-floor', 14, 14], [96, 45, '항구 초소', 'wood-floor', 0], [148, 16, '화물선 선실', 'wood-floor', 8, 10], [148, 11, '조타실', 'raised', 10, 10]];
// 건물 바깥벽: 창고·배는 골강판, 세관·사무소는 도장 콘크리트
export const outWall = (x, z) => (x >= 144 && z <= 18 ? 10 : x >= 92 && x <= 112 && z >= 5 && z <= 22 ? 11 : x >= 117 && x <= 132 ? 15 : 7);
const L3 = (x, z, h, r, c, k) => ({ x, z, h, r, c: new THREE.Color(c).multiplyScalar(k) });
export const harborLamps = () => [L3(96, 45.4, 2.4, 11, 0xffd9ae, 1.5), L3(107, 9, 2.6, 11, 0xffd2a0, 1.2), L3(97, 18, 2.6, 10, 0xd6e4ff, 1.1), L3(107, 19, 2.6, 11, 0xffd2a0, 1.2), L3(148.5, 21, 2.6, 8, 0xffb46a, 1.6), L3(148.5, 33.5, 2.8, 10, 0xffb46a, 2), L3(148.5, 47, 2.6, 10, 0xbcd2ff, 1.4)];
const M = (color, roughness = 0.75, metalness = 0.1) => new THREE.MeshStandardMaterial({ color, roughness, metalness, envMapIntensity: 0.35 });
const canvasTex = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const glsl = (m, key, vars, body, extra) => { m.onBeforeCompile = (sh) => { injectGI(sh); if (extra) Object.assign(sh.uniforms, extra); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vHp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvHp = (modelMatrix * vec4(position, 1.)).xyz;'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vHp;\n${NOISE}\n${vars}`); body(sh); }; m.customProgramCacheKey = () => key; return m; };
// 어두운 바다: 물결 두 겹이 달빛을 잘게 흩뜨린다
function seaMat() {
  const u = { uSea: { value: 0 } }, m = new THREE.MeshStandardMaterial({ color: 0x16323d, roughness: 0.3, metalness: 0, envMapIntensity: 1 });
  glsl(m, 'sea', 'uniform float uSea; float sh(vec2 p){ return fb(p * .55 + vec2(uSea * .1, uSea * .06)) * .6 + n21(p * 2.1 - vec2(uSea * .32, uSea * .22)) * .28 + n21(p * 5.3 + vec2(-uSea * .5, uSea * .35)) * .12; }', (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n { float h = sh(vHp.xz); diffuseColor.rgb *= .55 + .9 * h; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.075, .11, .12), smoothstep(.62, .78, h) * .55); }').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n { float h = sh(vHp.xz), k = smoothstep(.5, .74, h); totalEmissiveRadiance += vec3(.007, .017, .022) * (.5 + h) + vec3(.03, .055, .07) * k * k; float g = exp(-max(0., 146.5 - vHp.x) * .35) * step(vHp.x, 143.) ; totalEmissiveRadiance += vec3(.09, .05, .02) * k * g; }')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n { vec2 p = vHp.xz; float e = .16, a = sh(p), b = sh(p + vec2(e, 0.)), c = sh(p + vec2(0., e)); vec3 wn = normalize(vec3(-(b - a) / e * .55, 1., -(c - a) / e * .55)); normal = normalize((viewMatrix * vec4(wn, 0.)).xyz); }'); }, u);
  return { m, u };
}
// 갑판: 칠이 닳은 강철판
const deckMat = () => glsl(M(0xffffff, 0.8, 0.15), 'deck', '', (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  { vec2 p = vHp.xz; float a = fb(p * .7), d = fb(p * 3.1 + 4.); vec3 k = mix(vec3(.085, .105, .1), vec3(.125, .145, .135), a) * (.75 + .5 * d); vec2 s = abs(fract(p / vec2(3., 2.)) - .5) * vec2(3., 2.); float seam = max(smoothstep(.03, .008, 1.5 - s.x), smoothstep(.03, .008, 1. - s.y)); k *= 1. - .5 * seam; k = mix(k, vec3(.17, .075, .035) * (.6 + .8 * d), smoothstep(.58, .72, fb(p * 1.6 + 11.)) * .8); float y = max(smoothstep(.09, .06, abs(p.x - 147.)), smoothstep(.09, .06, abs(p.x - 150.))) * step(20., p.y) * step(p.y, 50.) * smoothstep(.62, .45, d); k = mix(k, vec3(.42, .3, .06), y); diffuseColor.rgb = k; }`); });
export function buildHarbor(scene, G, X) { // X: { add, at, prop, H }
  const { add, at, prop, H } = X, o = new THREE.Object3D(), inst = (geo, mat, L, f, col) => { const m = new THREE.InstancedMesh(geo, mat, L.length), c = new THREE.Color(); L.forEach((e, i) => { o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1); f(e, i); o.updateMatrix(); m.setMatrixAt(i, o.matrix); if (col) m.setColorAt(i, c.set(col(e, i))); }); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.userData.noLod = true; return add(m); };
  const bx = []; const box = (w, h, d, x, y, z, c, a = 0) => bx.push([w, h, d, x, y, z, c, a]);
  // 컨테이너. 야적장 바깥 줄은 두 단으로 쌓는다
  inst(containerGeo(), contMat(), BOX, ([x, z, h]) => { o.position.set(x + (h ? 3 : 1), 0, z + (h ? 1 : 3)); o.rotation.y = h ? 0 : PI / 2; o.scale.set(0.985, 1, 0.9); }, ([, , , c]) => COL[c]);
  // 바다와 부두 벽
  { const s = seaMat(), m = new THREE.Mesh(new THREE.PlaneGeometry(120, 200).rotateX(-PI / 2), s.m); m.receiveShadow = true; m.onBeforeRender = () => { s.u.uSea.value = performance.now() / 1000; }; at(m, 200, 32, 0, -0.95); }
  box(0.5, 1.5, H + 68, 139.78, -0.76, H / 2, 0x5a5a55); box(0.34, 0.12, H + 68, 139.8, 0.03, H / 2, 0x8a7a2c); for (let z = -30; z < H + 30; z += 3) box(0.24, 0.8, 0.5, 140.14, -0.5, z, 0x141516);
  // 부두 안쪽 레일
  for (const x of [135.2, 138.2]) box(0.09, 0.03, H + 40, x, 0.008, H / 2, 0x55504a);
  for (const [z0, z1] of [[-34, 0], [H, H + 34]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(7, z1 - z0).rotateX(-PI / 2), M(0x4c4d4b, 0.95, 0)); m.receiveShadow = true; at(m, 136.5, (z0 + z1) / 2, 0, -0.004); }
  // 배
  { const P = [[143, 5.6], [154, 5.6], [154, 53], [152.8, 55], [151, 57], [148.5, 58.4], [146, 57], [144.2, 55], [143, 53]], sh = (f) => { const s = new THREE.Shape(); P.forEach(([x, z], i) => (i ? s.lineTo(x, -z) : s.moveTo(x, -z))); s.closePath(); return f(s); };
    const dk = new THREE.Mesh(sh((s) => new THREE.ShapeGeometry(s)).rotateX(-PI / 2), deckMat()); dk.receiveShadow = true; at(dk, 0, 0, 0, -0.014); const hull = new THREE.Mesh(sh((s) => new THREE.ExtrudeGeometry(s, { depth: 1.6, bevelEnabled: false })).rotateX(-PI / 2), M(0x20272b, 0.6, 0.3)); hull.receiveShadow = true; at(hull, 0, 0, 0, -1.65);
    for (let i = 0; i < P.length; i++) { const [a, b] = P[i], [c, d] = P[(i + 1) % P.length], l = Math.hypot(c - a, d - b), an = Math.atan2(-(d - b), c - a), seg = (t0, t1) => { const x = a + (c - a) * (t0 + t1) / 2, z = b + (d - b) * (t0 + t1) / 2, w = l * (t1 - t0); box(w, 0.16, 0.1, x, 0.08, z, 0x8e2a1c, an); for (const y of [0.55, 1]) box(w, 0.045, 0.045, x, y, z, 0xb9bcb6, an); const n = Math.max(1, Math.round(w / 1.5)); for (let k = 0; k <= n; k++) { const t = t0 + (t1 - t0) * k / n; box(0.05, 1, 0.05, a + (c - a) * t, 0.5, b + (d - b) * t, 0xb9bcb6, an); } }; if (a === 143 && c === 143) { const g = (z) => (z - b) / (d - b); seg(0, g(32.1)); seg(g(29.9), 1); } else seg(0, 1); } }
  // 연결 다리
  box(3.6, 0.09, 1.9, 141.4, 0.02, 31, 0x6a6f70); for (let i = 0; i < 9; i++) box(0.06, 0.03, 1.8, 139.9 + i * 0.38, 0.075, 31, 0x3c4041); for (const z of [30.02, 31.98]) { for (const y of [0.5, 0.95]) box(3.4, 0.04, 0.04, 141.5, y, z, 0xc9a02c); for (let i = 0; i < 4; i++) box(0.05, 0.95, 0.05, 139.9 + i * 1.06, 0.48, z, 0xc9a02c); }
  // 굴뚝 · 닻줄 감개 · 화물창 덮개
  { const c = (r, h, x, y, z, k) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.04, h, 28), M(k, 0.6, 0.3)); m.castShadow = m.receiveShadow = true; at(m, x, z, 0, y); }; c(0.75, 3.6, 148.5, 1.8, 6.7, 0x23292c); c(0.77, 0.5, 148.5, 2.7, 6.7, 0x9a3522); c(0.16, 4.1, 147.3, 2.05, 6.6, 0x55595a); const w = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.5, 20).rotateZ(PI / 2), M(0x4b5356, 0.5, 0.6)); w.castShadow = true; at(w, 148.5, 52, 0, 0.6); for (const s of [-0.85, 0.85]) box(0.16, 1.1, 1.3, 148.5 + s, 0.55, 52, 0x8a7426); box(2.4, 0.1, 1.6, 148.5, 0.05, 52, 0x3b4143); }
  // 계선주와 밧줄
  { const Z = [9, 17, 25, 37, 45, 53]; inst(new THREE.CylinderGeometry(0.16, 0.2, 0.5, 16), M(0x1f2324, 0.5, 0.6), Z, (z) => o.position.set(139.35, 0.25, z)); inst(new THREE.CylinderGeometry(0.27, 0.22, 0.12, 16), M(0x2a2f30, 0.5, 0.6), Z, (z) => o.position.set(139.35, 0.52, z)); const rp = M(0x8b7a55, 0.95, 0); Z.forEach((z, i) => { const e = z + (i % 2 ? 3 : -3), c = new THREE.QuadraticBezierCurve3(new THREE.Vector3(139.35, 0.42, z), new THREE.Vector3(141.2, -0.25, (z + e) / 2), new THREE.Vector3(143, 0.2, e)), m = new THREE.Mesh(new THREE.TubeGeometry(c, 14, 0.045, 7), rp); m.castShadow = true; at(m, 0, 0); }); }
  // 모래주머니 진지
  { const L = []; for (const [x, z, h] of BAGS) for (let y = 0; y < 4; y++) for (let k = 0; k < 2; k++) { const s = (k - 0.5) * 0.5 + (y % 2 ? 0.12 : -0.12); L.push([x + (h ? s : 0), 0.1 + y * 0.18, z + (h ? 0 : s), h ? 0 : PI / 2, y]); } X.bags({ m: inst(new THREE.CapsuleGeometry(0.115, 0.32, 5, 12).rotateZ(PI / 2).scale(1, 0.85, 1.7), M(0xffffff, 0.98, 0), L, ([x, y, z, a], i) => { o.position.set(x, y, z); o.rotation.set(0, a + Math.sin(i * 7) * 0.09, Math.sin(i * 3) * 0.05); }, (e, i) => [0x7d6f52, 0x867857, 0x716549][i % 3]), L: BAGS, dead: {} }); }
  // 화물 받침과 상자
  PAL.forEach(([x, z], i) => { for (let k = 0; k < 5; k++) box(0.92, 0.03, 0.13, x + 0.5, 0.13, z + 0.12 + k * 0.19, 0x8a6b44); for (const k of [0.08, 0.5, 0.92]) box(0.09, 0.1, 0.92, x + k, 0.06, z + 0.5, 0x6e5434); const m = fitProp(i % 3 === 2 ? ['barrel_03'] : i % 3 ? ['cardboard_box_01'] : ['wooden_crate_02'], 0.8, 0.8, 0.95); if (m) { m.traverse((q) => { if (q.isMesh) q.castShadow = q.receiveShadow = true; }); at(m, x + 0.5, z + 0.5, i % 2 ? 0.1 : PI / 2 - 0.06, 0.145); } });
  // 지게차
  for (const [x, z, a] of LIFT) { const s = Math.sin(a), c = Math.cos(a), b = (w, h, d, X1, y, Z1, k) => box(w, h, d, x + X1 * c + Z1 * s, y, z - X1 * s + Z1 * c, k, a), Y = 0xb8791f, D = 0x1c1f20; b(0.95, 0.5, 1.5, 0, 0.5, -0.1, Y); b(0.98, 0.45, 0.45, 0, 0.75, -0.75, 0x2b2f30); b(0.5, 0.1, 0.45, 0, 0.8, -0.15, D); b(0.5, 0.5, 0.1, 0, 1.05, -0.4, D); for (const p of [-0.42, 0.42]) { b(0.06, 1.25, 0.06, p, 1.35, 0.42, D); b(0.06, 1.25, 0.06, p, 1.35, -0.62, D); b(0.09, 2, 0.1, p * 0.7, 1.05, 0.78, 0x4b5153); b(0.1, 0.05, 1, p * 0.6, 0.1, 1.25, 0x4b5153); for (const q of [0.42, -0.6]) b(0.2, 0.44, 0.44, p, 0.23, q, 0x111212); } for (let i = 0; i < 5; i++) b(0.9, 0.04, 0.06, 0, 1.98, -0.6 + i * 0.25, D); }
  // 봉쇄선 초소와 차단봉
  box(1.7, 1.0, 1.7, 92, 0.5, 37, 0x59604a); box(1.6, 0.9, 1.6, 92, 1.42, 37, 0x11191d); for (const p of [-0.8, 0.8]) for (const q of [-0.8, 0.8]) box(0.1, 0.95, 0.1, 92 + p, 1.45, 37 + q, 0x59604a); box(2.0, 0.12, 2.0, 92, 1.95, 37, 0x4a503e); box(0.16, 1, 0.16, 90.6, 0.5, 35.8, 0x2b2f30); for (let i = 0; i < 8; i++) box(0.09, 0.09, 0.5, 90.6, 0.95, 33.9 - i * 0.5 + 1.6, i % 2 ? 0xd8d4c8 : 0xa8321f);
  inst(new THREE.BoxGeometry(1, 1, 1), M(0xffffff, 0.7, 0.2), bx, ([w, h, d, x, y, z, , a]) => { o.position.set(x, y, z); o.rotation.set(0, a, 0); o.scale.set(w, h, d); }, (e) => e[6]);
  // 바닥 글씨: 위에서 내려다봐도 읽힌다
  const say = (t, x, z, w, c = '#c9c3b0', a = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 5).rotateX(-PI / 2), new THREE.MeshStandardMaterial({ transparent: true, depthWrite: false, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, map: canvasTex(1024, 204, (q, W, h) => { q.fillStyle = c; q.textAlign = 'center'; q.textBaseline = 'middle'; q.font = '800 150px "Pretendard Variable",sans-serif'; q.fillText(t, W / 2, h / 2 + 6, W - 30); q.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 2600; i++) { q.fillStyle = `rgba(0,0,0,${Math.random() * 0.75})`; q.fillRect(Math.random() * W, Math.random() * h, 1 + Math.random() * 9, 1 + Math.random() * 3); } }) })); m.receiveShadow = true; at(m, x, z, a, 0.012); };
  say('봉쇄선', 83, 31, 4.6, '#c8442c'); say('해문항', 103.5, 33.6, 6); say('3번 창고', 102.5, 24.3, 5); say('세관 검사장', 125.5, 22.9, 5.6); say('야적장', 109, 40, 4.6); say('출입 금지', 137, 28.2, 4.2, '#c8442c'); say('초소', 97.6, 39.2, 2.6, '#8cc09d');
  for (const [n, x, z] of [['trashbag', 101.6, 23.6], ['old_tyre', 113.5, 20.4], ['old_tyre', 139, 13.2], ['old_tyre', 139, 40.5], ['trashbag', 117.3, 47.2], ['utility_box_01', 133.4, 24.6], ['utility_box_01', 101.4, 44.6]]) at(prop(n), x, z, x);
}
