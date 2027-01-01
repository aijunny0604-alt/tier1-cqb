// 대원 재질: 부위 그림(바탕·요철·그늘과 거칠기·마스크) 위에 재질 번호마다 다른 되풀이 잔결을 겹친다
// 번호: 0 코듀라 1 나일론 줄 2 플라스틱 3 고무 4 금속 5 벨크로 6 그물 7 없음 8 칠한 금속 9 손잡이 10 전선 11 립스톱 12 니트
import * as THREE from 'three';
import { injectGI } from './gi.js';
import { DYN, FN } from './fabric.js';
import { FLIP } from './nvg.js';
import { A } from './assets.js';
import { share } from './mem_free.js';
const NL = 13, SZ = [0.016, 0.025, 0.02, 0.016, 0.03, 0.018, 0.02, 1, 0.018, 0.018, 0.012, 0.024, 0.024], SOFT = [1, 0.7, 0, 0, 0, 1, 0.6, 0.15, 0, 0, 0, 0.8, 1]; // 한 장이 덮는 길이(m), 보풀 정도
const DT = new THREE.DataArrayTexture(new Uint8Array(256 * 256 * 4 * NL).fill(128), 256, 256, NL); DT.format = THREE.RGBAFormat; DT.wrapS = DT.wrapT = THREE.RepeatWrapping; DT.minFilter = THREE.LinearMipmapLinearFilter; DT.magFilter = THREE.LinearFilter; DT.generateMipmaps = true; DT.anisotropy = 8; DT.needsUpdate = true;
export const loadDetail = (B) => new THREE.ImageLoader().loadAsync(`${B}textures/op/detail.webp`).then((im) => { const c = document.createElement('canvas'); c.width = 256; c.height = 256 * NL; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0); DT.image.data.set(x.getImageData(0, 0, 256, 256 * NL).data); DT.needsUpdate = true; }).catch((e) => console.warn('잔결 로드 실패', e));
const FRAG = `uniform sampler2D tMk; uniform mediump sampler2DArray tDt; uniform vec3 uG, uBl; uniform vec4 uKt; const float uSz[${NL}] = float[${NL}](${SZ.map((v) => v.toFixed(4)).join(',')}), uSf[${NL}] = float[${NL}](${SOFT.map((v) => v.toFixed(4)).join(',')}); varying vec3 vFp; vec3 oDt = vec3(0.); float oSf = 0.;\n${FN}\n${DYN}\n`;
const COL = `#include <color_fragment>
  { vec2 uv = vMapUv, dx = dFdx(uv), dy = dFdy(uv); vec3 mk = texture2D(tMk, uv).rgb, bs = diffuseColor.rgb, cc = camo(vFp), gg = uG.x < 0. ? cc : uG; ivec2 ts; int k; float px = max(length(dx), length(dy)) / uKt.z;
    if (uKt.w < .5) { ts = textureSize(tMk, 0); k = int((1. - texelFetch(tMk, clamp(ivec2(uv * vec2(ts)), ivec2(0), ts - 1), 0).a) * 255. / 16. + .5); }
    else { ts = textureSize(roughnessMap, 0); float b = texelFetch(roughnessMap, clamp(ivec2(uv * vec2(ts)), ivec2(0), ts - 1), 0).b; k = b < .12 ? 11 : b < .38 ? 0 : b < .62 ? 12 : b < .87 ? 5 : 7; }
    k = clamp(k, 0, ${NL - 1}); oSf = uSf[k]; if (uKt.w > 1.5) bs = vec3(clamp(.33 * pow(dot(bs, vec3(.21, .72, .07)) / .029, .6), .1, 1.05)); // 장갑과 군화 그림은 이미 짙은 갈색이라 밝기 무늬만 쓰고 색은 고른 것을 입힌다
    if (px < .003 && k != 7) { float r = 1. / (uKt.z * uSz[k]); oDt = (textureGrad(tDt, vec3(uv * r, float(k)), dx * r, dy * r).xyz - .5) * uKt.x; }
    if (uKt.y > .5 && vFp.z > .02) { vec2 q = vec2(vFp.x, vFp.y - 1.632); float ta = abs(fract(q.x * 62.) - .5), bn = smoothstep(.046, .040, abs(q.x)) * (smoothstep(.36, .30, ta) * smoothstep(.017, .013, abs(q.y)) * smoothstep(.0008, .0022, abs(q.y))); bn = max(bn, smoothstep(.0035, .002, abs(q.y - .023 + q.x * q.x * 5.)) * step(abs(q.x), .05)); bn = max(bn, smoothstep(.0035, .002, abs(q.y + .024 - q.x * q.x * 4.)) * step(abs(q.x), .045)); cc = gg = mix(gg, vec3(.42, .40, .35), bn * .9); }
    float ms = clamp(mk.r + mk.g + mk.b, 0., 1.), bl = dot(bs, vec3(.21, .72, .07)), bh = max(bs.r, max(bs.g, bs.b)) - min(bs.r, min(bs.g, bs.b)); vec3 th = mix(bs, mix(gg, cc, mk.r) * 1.25 + .02, smoothstep(.16, .30, bl) * smoothstep(.16, .08, bh)); /* 흰 실은 천 색보다 조금 밝게만 */ diffuseColor.rgb = mix(th, bs * 2. * (cc * mk.r + gg * mk.g + uBl * mk.b), ms) * (1. + oDt.z * .45);
    float ao = texture2D(roughnessMap, uv).r; diffuseColor.rgb *= mix(1., ao, uKt.w < .5 ? .3 : .55); // 접힌 골과 틈은 빛을 곧바로 받아도 조금 어둡다
    float n = px < .006 ? fn3(vFp * 7.) * .6 + fn3(vFp * 21.) * .4 : .5; /* 멀리서는 안 보이는 얼룩이라 건너뛴다 */ diffuseColor.rgb *= 1. + (n - .5) * .22 * oSf; // 빨래와 햇볕에 고르지 않게 바랜 색
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.16, .135, .10), smoothstep(.42, .0, vFp.y) * (.10 + .26 * n) * (uKt.w > 1.5 ? .6 : 1.)); } // 바짓단과 군화의 흙먼지`;
// 투시경: 경첩(x축)을 중심으로 올린 자리와 내린 자리 사이를 호를 그리며 오간다. aDn = 내린 자리, aDm = 내린 법선
const NVV = `{ float e = uFlip.y; if (e > .0001) { if (e > .999) { transformed = aDn; transformed.z += uGo * .022; } else { vec2 h = vec2(1.806, .172), a = position.yz - h, b = aDn.yz - h; float r0 = length(a), r1 = length(b), t0 = atan(a.x, a.y), d = atan(b.x, b.y) - t0; if (d > .35) d -= 6.2831853; if (distance(a, b) < .002) d = 0.; float t = t0 + d * e, r = mix(r0, r1, e); transformed = vec3(mix(position.x, aDn.x, e), h + vec2(sin(t), cos(t)) * r); transformed.z += uGo * .022 * e; } } }`;
// p = 무늬 { uCam, uCm }, g = 줄·신축 원단 색(없으면 무늬), b = 덧댐·플라스틱 색, k = 잔결 세기, skull = 해골 무늬, nv = 투시경(1 고글 위)
export function opMat(c, p, { g = null, b = new THREE.Vector3(0.05, 0.05, 0.05), k = 1, env = 0.35, skull = 0, nv = null } = {}) {
  const mk = c.emissiveMap, E = c.userData, cloth = E.set === 'cloth' || E.set === 'hf'; c.emissiveMap = null; c.color.setRGB(1, 1, 1); c.metalness = cloth ? 0 : 1; if (cloth) c.metalnessMap = null; c.envMapIntensity = env; c.side = THREE.DoubleSide; c.aoMapIntensity = 1;
  const U = { ...p, tMk: { value: mk }, tDt: { value: DT }, uG: { value: g || new THREE.Vector3(-1, 0, 0) }, uBl: { value: b }, uKt: { value: new THREE.Vector4(k, skull, E.uvPerM || 0.5, E.set === 'hf' ? 2 : cloth ? 1 : 0) } };
  c.onBeforeCompile = (sh) => { injectGI(sh); Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('void main() {', 'varying vec3 vFp;\nvoid main() {').replace('#include <begin_vertex>', '#include <begin_vertex>\n vFp = position;');
    if (nv != null) { sh.uniforms.uFlip = FLIP; sh.uniforms.uGo = { value: nv }; sh.vertexShader = sh.vertexShader.replace('varying vec3 vFp;\nvoid main() {', 'varying vec3 vFp; uniform vec2 uFlip; uniform float uGo; attribute vec3 aDn, aDm;\nvoid main() {').replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n objectNormal = normalize(mix(objectNormal, aDm, uFlip.y) + 1e-5);').replace('#include <begin_vertex>', '#include <begin_vertex>\n' + NVV); }
    sh.fragmentShader = sh.fragmentShader.replace('void main() {', FRAG + 'void main() {').replace('#include <color_fragment>', COL)
      .replace('#include <normal_fragment_maps>', 'vec3 mapN = texture2D(normalMap, vNormalMapUv).xyz * 2. - 1.; if (uKt.w < .5 && abs(oSf - .15) < .01) mapN = vec3(0., 0., 1.); mapN.xy = (mapN.xy + oDt.xy * 1.5) * normalScale; normal = normalize(tbn * mapN);')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = clamp(roughnessFactor - oDt.z * .22, .18, 1.);')
      .replace('#include <opaque_fragment>', '{ float fz = pow(1. - saturate(dot(normal, normalize(vViewPosition))), 3.); outgoingLight += (reflectedLight.directDiffuse + reflectedLight.indirectDiffuse) * fz * .45 * oSf; }\n#include <opaque_fragment>'); };
  c.customProgramCacheKey = () => 'opx' + (nv != null ? 'n' : '') + (cloth ? 'c' : ''); return c;
}
// 덧입는 방어구(plate.js): 그림 없이 꼭짓점에 적은 재질 번호와 펼친 자리로 같은 잔결을 입힌다. 천 판에는 테두리 띠와 박음질, 플라스틱에는 닳은 모서리
let PM = null; const PR = [0.94, 0.8, 0.58, 0.9, 0.42, 1, 0.95, 0.2, 0.62, 0.85, 0.7, 0.94, 0.95];
export function plateMat() {
  if (PM) return PM; PM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, envMapIntensity: 0.45, side: THREE.DoubleSide, name: 'plate' }); PM.customProgramCacheKey = () => 'plate';
  PM.onBeforeCompile = (sh) => { injectGI(sh); sh.uniforms.tDt = { value: DT };
    sh.vertexShader = sh.vertexShader.replace('void main() {', 'attribute vec4 aW; attribute vec2 aU; varying vec4 vW4; varying vec2 vU2; varying vec3 vFp; flat varying int vK;\nvoid main() {').replace('#include <begin_vertex>', '#include <begin_vertex>\n vFp = position; vW4 = aW; vU2 = aU; vK = int(aW.x + .5);');
    sh.fragmentShader = sh.fragmentShader.replace('void main() {', `uniform mediump sampler2DArray tDt; varying vec4 vW4; varying vec2 vU2; varying vec3 vFp; flat varying int vK; vec3 oDt = vec3(0.); float oSf = 0., oR = .8; const float uSz[${NL}] = float[${NL}](${SZ.map((v) => v.toFixed(4)).join(',')}), uSf[${NL}] = float[${NL}](${SOFT.map((v) => v.toFixed(4)).join(',')}), uRg[${NL}] = float[${NL}](${PR.map((v) => v.toFixed(3)).join(',')});\n${FN}\nvoid main() {`)
      .replace('#include <color_fragment>', `#include <color_fragment>
  { int k = clamp(vK, 0, ${NL - 1}); oSf = uSf[k]; oR = uRg[k]; vec2 uv = vU2, dx = dFdx(uv), dy = dFdy(uv); float px = max(length(dx), length(dy)), ins = vW4.z; vec3 c = diffuseColor.rgb; bool cl = k == 0 || k == 11;
    float n = fn3(vFp * 9.) * .6 + fn3(vFp * 31.) * .4, n2 = fn3(vFp * 140.); if (cl && ins < .0075) { k = 1; c *= .74; oR = .84; uv = vec2(vW4.y, ins); dx = dFdx(uv); dy = dFdy(uv); } // 테두리를 감싼 띠
    if (px < .003 && k != 7) { float r = 1. / uSz[k]; oDt = textureGrad(tDt, vec3(uv * r, float(k)), dx * r, dy * r).xyz - .5; }
    c *= 1. + oDt.z * .45; c *= 1. + (n - .5) * (k == 7 ? 0. : .26);
    if (cl && ins < .02) { float w = max(px, .00012), s = smoothstep(.00055 + w, .00055 - w, abs(ins - .0052)), q = abs(fract(vW4.y / .0044) - .5); s *= smoothstep(.36, .30, q); c *= 1. - .45 * smoothstep(.0011, .0, abs(ins - .0078)); c *= 1. - .22 * smoothstep(.0022, .0008, abs(ins - .0052)); c = mix(c, c * 1.9 + .012, s * .85); oDt.z += s * .6; } // 띠 안쪽 골, 바늘땀
    if (k == 2 || k == 8) { float e = exp(-pow(max(ins, 0.) / .0013, 2.)) * step(-.002, ins) * smoothstep(.38, .66, n2 * .55 + n * .45); c = mix(c, c * 2.1 + .03, e * .55); oR -= e * .12; float sc = smoothstep(.70, .78, fn3(vec3(vFp.x * 420., vFp.y * 46., vFp.z * 46.))) * smoothstep(.5, .66, n); c *= 1. + sc * .35; } // 닳은 모서리, 긁힌 자국
    oR = clamp(oR + (n - .5) * .12 - oDt.z * .2, k == 7 ? .18 : .36, 1.); diffuseColor.rgb = c * mix(.35, 1., vW4.w); }`)
      .replace('#include <normal_fragment_maps>', `{ vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition); vec2 s0 = dFdx(vU2), s1 = dFdy(vU2); vec3 N = normal, a1 = cross(q1, N), a0 = cross(N, q0), T = a1 * s0.x + a0 * s1.x, B = a1 * s0.y + a0 * s1.y; float dt = max(dot(T, T), dot(B, B)), sl = dt < 1e-20 ? 0. : inversesqrt(dt); vec2 m = oDt.xy * 2.2; normal = normalize(T * sl * m.x + B * sl * m.y + N); }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = oR;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vK == 4 ? .85 : 0.;')
      .replace('#include <opaque_fragment>', '{ float fz = pow(1. - saturate(dot(normal, normalize(vViewPosition))), 3.); outgoingLight += (reflectedLight.directDiffuse + reflectedLight.indirectDiffuse) * fz * .45 * oSf; }\n#include <opaque_fragment>'); };
  return PM;
}
export function plateWarm() { const g = new THREE.BufferGeometry(), b = new THREE.Bone(), z = (n, k) => g.setAttribute(n, new THREE.Float32BufferAttribute(new Float32Array(3 * k), k)); z('position', 3); z('normal', 3); z('color', 3); z('aW', 4); z('aU', 2); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Uint16Array(12), 4)); z('skinWeight', 4); const m = new THREE.SkinnedMesh(g, plateMat()); m.add(b); m.bind(new THREE.Skeleton([b]), new THREE.Matrix4()); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; return m; }
share(() => [PM]);
// ── 가까이용 큰 그림(4096) ── 대원·가방·메인 화면에서만 쓴다. 큰 그림은 따로 만든 자리에 가로 띠로 나눠 올리고(한 화면에 한 띠), 다 올라가면
// 그래픽 카드 쪽 번호만 바꿔 끼운다. 작은 그림은 그대로 남아 있어서 되돌릴 때는 바로 바뀐다
const BIG = ['gear_nrm', 'gear_base', 'gear_orm', 'head_nrm', 'head_base', 'cloth_nrm'], HI = { want: false, got: {}, busy: false, on: new Map() }, ROW = 256; let R = null, base = 'assets/'; const BUF = new Set(); share(() => [...BUF]); // 뒷정리(mem_free)가 쓰는 중인 큰 그림을 풀지 않게 알린다
const texOf = (key) => { const [s, k] = key.split('_'), g = A.chars.operator_t2; let t = null; g && g.scene.traverse((o) => { if (t || !o.isMesh) return; const m = o.material; if (m.userData.set === s) t = { nrm: m.normalMap, base: m.map, orm: m.roughnessMap }[k]; }); return t; };
const frame = () => new Promise((q) => requestAnimationFrame(q));
export const bigState = () => ({ want: HI.want, on: [...HI.on.keys()], face: !!A.chars.headsHi });
export function bigTex(r, want) { // 켜고 끄기
  R = r; if (HI.want === want) return; HI.want = want; if (want) { if (!HI.busy) pump(); } else for (const k of [...HI.on.keys()]) back(k);
}
const back = (k) => { const { t, b, old } = HI.on.get(k), p = R.properties.get(t); HI.on.delete(k); if (p.__webglTexture && p.__webglTexture === R.properties.get(b).__webglTexture) p.__webglTexture = old; BUF.delete(b); b.dispose(); };
async function put(k, t, im) { // 빈 자리를 만들고 띠로 나눠 올린 뒤 번호를 바꿔 끼운다
  const b = new THREE.DataTexture(null, im.width, im.height, THREE.RGBAFormat, THREE.UnsignedByteType), at = new THREE.Vector2(); for (const q of ['wrapS', 'wrapT', 'magFilter', 'minFilter', 'anisotropy', 'colorSpace']) b[q] = t[q]; b.generateMipmaps = true; b.flipY = false; b.unpackAlignment = 4; b.source.dataReady = false; b.needsUpdate = true; BUF.add(b); R.initTexture(t); R.initTexture(b);
  for (let y = 0; y < im.height; y += ROW) { const e = Math.min(im.height, y + ROW), cut = await createImageBitmap(im, 0, y, im.width, e - y, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); /* 그림 한 장에서 일부 줄만 올리는 설정은 브라우저가 무시해서 잘라서 준다 */ await frame(); if (!HI.want) { cut.close(); BUF.delete(b); b.dispose(); return; } at.set(0, y); b.generateMipmaps = e === im.height; R.copyTextureToTexture(new THREE.Texture(cut), b, null, at); cut.close(); }
  const p = R.properties.get(t); HI.on.set(k, { t, b, old: p.__webglTexture }); p.__webglTexture = R.properties.get(b).__webglTexture;
}
async function pump() {
  HI.busy = true; try { for (const k of BIG) { if (!HI.want) break; if (HI.on.has(k)) continue; const t = texOf(k); if (!t) continue; const b = HI.got[k] || (HI.got[k] = await fetch(`${base}textures/op/${k}_4k.webp`).then((q) => { if (!q.ok) throw new Error(k + ' ' + q.status); return q.blob(); })), im = await createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); try { if (HI.want) await put(k, t, im); } finally { im.close(); } } } catch (e) { console.warn('큰 그림 로드 실패', e); }
  HI.busy = false; if (HI.want && HI.on.size < BIG.length && !HI.err) { HI.err = 1; setTimeout(() => { HI.err = 0; if (HI.want && !HI.busy) pump(); }, HI.re ? 20000 : 100); HI.re = 1; }
}
