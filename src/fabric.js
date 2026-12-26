// 천 재질: 원본 텍스처의 명암(주름·때) 위에 위장무늬·립스톱/코듀라 직조·미세 요철을 셰이더로 입힌다 (확대해도 뭉개지지 않음)
import * as THREE from 'three';
import { injectGI } from './gi.js';
const v = (h) => { const c = new THREE.Color(h); return new THREE.Vector3(c.r, c.g, c.b); };
// 무늬 방식(uCm): 0 얼룩 1 디지털 2 호랑이 줄 3 단색 4 각진 조각
const DYN = `uniform vec3 uCam[5]; uniform float uCm;
  vec3 camo(vec3 q){ if (uCm > 2.5 && uCm < 3.5) return uCam[0] * (.94 + .12 * fn3(q * 7.));
    if (uCm > 3.5) { vec2 u = vec2(q.x * 1.0 + q.z * .8, q.y * .82) * 11.; vec3 r = uCam[0]; for (int k = 0; k < 4; k++) { vec2 w = u * (.62 + float(k) * .3) + float(k) * 7.31; w += vec2(w.y * .57, -w.x * .22); vec2 i = floor(w), f = fract(w); float s = step(f.x, f.y); vec3 h = vec3(i, s + float(k) * 3.); if (fh(h) > .64) r = uCam[k + 1 > 4 ? 4 : k + 1]; } return r; }
    if (uCm > .5 && uCm < 1.5) q = (floor(q * 78.) + .5) / 78.; vec3 p = q * vec3(5.2, 7.5, 5.2); if (uCm > 1.5) { p = q * vec3(3.2, 21., 3.2); p.y += fn3(q * 6.) * 6.5; } p += (fn3(p * 1.7) - .5) * 1.3;
    float a = fn3(p), b = fn3(p * 1.6 + 7.3), c = fn3(p * vec3(3.4, 1.7, 3.4) + 19.), d = fn3(p * 3.1 + 41.); if (uCm > 1.5) { c = fn3(p * vec3(1.3, 1., 1.3) + 19.) * 1.06; d = fn3(p * 1.4 + 41.); }
    vec3 cc = uCam[0]; cc = mix(cc, uCam[1], smoothstep(.47, .55, a)); cc = mix(cc, uCam[2], smoothstep(.56, .61, b)); cc = mix(cc, uCam[3], smoothstep(uCm > 1.5 ? .58 : .70, uCm > 1.5 ? .62 : .73, c)); return mix(cc, uCam[4], smoothstep(.74, .77, d) * .8); }`;
export const CAMO = { // 바탕, 중간1, 중간2, 어두움, 밝은 점
  multi: [0x6d644f, 0x4e503e, 0x443b30, 0x2a2a24, 0x857d69], ranger: [0x3d4233, 0x3a3f31, 0x363b2d, 0x2c3025, 0x444a3a], coyote: [0x7d6a4e, 0x75634a, 0x6d5c44, 0x55472f, 0x8a765a], black: [0x2a2c2e, 0x26282a, 0x232527, 0x1a1b1d, 0x323437], knit: [0x3a3c3d, 0x36383a, 0x333537, 0x26282a, 0x424446],
};
// 실제 천 스캔(Poly Haven CC0): R,G=법선, B=명암. rip=면·폴리 혼방, cord=코듀라, knit=니트, wool=모직, crease=입어서 생긴 구김·물 빠짐
const TX = {}; for (const k of ['rip', 'cord', 'knit', 'wool', 'crease']) { const t = TX[k] = new THREE.Texture(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.colorSpace = THREE.NoColorSpace; }
export const loadFabric = (base) => Promise.all(Object.keys(TX).map((k) => new THREE.ImageLoader().loadAsync(`${base}textures/fabric/${k}.webp`).then((im) => { TX[k].image = im; TX[k].needsUpdate = true; }).catch((e) => console.warn('천 텍스처 로드 실패', k, e))));
const KIND = { 1: ['rip', 8.5, 1, 0.55], 2: ['knit', 8.0, 0.8, 0.7], 3: ['cord', 9.0, 0.5, 0.7], 4: ['wool', 9.0, 0.42, 0.5] }; // 천, 1 m당 반복 수, 구김 세기, 올 세기
const FN = `
  float fh(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  float fn3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(fh(i), fh(i + vec3(1,0,0)), f.x), mix(fh(i + vec3(0,1,0)), fh(i + vec3(1,1,0)), f.x), f.y), mix(mix(fh(i + vec3(0,0,1)), fh(i + vec3(1,0,1)), f.x), mix(fh(i + vec3(0,1,1)), fh(i + vec3(1,1,1)), f.x), f.y), f.z); }
  // 세 방향에서 비춰 섞는다 → 이음선 없이 몸을 감싼다. 결과: xyz=모델 공간 기울기, w=명암
  vec4 tri(sampler2D t, vec3 p, vec3 w){ vec3 a = texture2D(t, p.zy).xyz - .5, b = texture2D(t, p.xz).xyz - .5, c = texture2D(t, p.xy).xyz - .5;
    return vec4(vec3(b.x * w.y + c.x * w.z, a.y * w.x + c.y * w.z, a.x * w.x + b.y * w.y) * 2., a.z * w.x + b.z * w.y + c.z * w.z); }`;
const FIT = { // 무장 세력 복장: 바인드 포즈 좌표로 부위를 나눠 칠한다 (outfit.js)
  body: `vec3 c0 = diffuseColor.rgb; float l = dot(c0, vec3(.299, .587, .114)), ax = abs(vFp.x), s = (ax - .2) * .75 - (vFp.y - 1.45) * .66, red = c0.r - c0.b;
    float leg = step(vFp.y, 1.0) * step(.205, vFp.y) * step(ax, .4), boot = step(vFp.y, .205), arm = step(.21, ax) * step(.95, vFp.y), belt = step(1.0, vFp.y) * step(vFp.y, 1.052) * step(ax, .21), hand = arm * step(.437, s), nk = step(1.49, vFp.y) * smoothstep(.05, .10, red);
    float g = clamp(pow(max(l, 1e-4) / .024, .55), .45, 1.5), gp = clamp(pow(max(l, 1e-4) / .095, .8), .3, 1.6); vec3 t = uTop, sk = vec3(.33, .185, .118) * uSkin;
    if (uFl.x > .5) { vec2 q = mix(vFp.xy, vec2(s, (ax - .2) * .66 + (vFp.y - 1.45) * .75), arm) * 13.; vec2 a = smoothstep(.42, .5, abs(fract(q) - .5) * 1.0 + .18), b = smoothstep(.46, .49, abs(fract(q + .27) - .5)); t = mix(t, uTop2, (a.x + a.y) * .42); t = mix(t, vec3(.42, .38, .30), max(b.x, b.y) * .55); }
    float fr = step(0., vFp.z) * step(ax, .035 + (vFp.y - 1.0) * .16) * uOpen; t = mix(t, uShirt, fr * (1. - arm)); vec3 up = t * g;
    vec3 pt = uPant; if (uFl.w > .5) { float fd = exp(-pow((vFp.y - .68) * 5., 2.)) * smoothstep(.02, .1, vFp.z) + exp(-pow((vFp.y - .52) * 9., 2.)) * smoothstep(.0, .08, vFp.z); pt = mix(pt, pt * 2.1 + .02, clamp(fd, 0., 1.) * .6); } if (uLn > .5) pt = mix(pt, uLine, step(.72, abs(normalize(vFn).x)) * step(abs(abs(vFp.z + .01) - .013), .006) * step(.1, ax));
    diffuseColor.rgb = mix(up, pt * gp, leg); diffuseColor.rgb = mix(diffuseColor.rgb, c0 * 1.1, max(boot, belt));
    float roll = arm * step(.262, s) * uFl.y, bare = max(roll, hand * uFl.z); vec3 fl = sk * clamp(pow(max(l, 1e-4) / .022, .35), .62, 1.25) * (1. - .16 * smoothstep(.62, .3, fn3(vFp * vec3(90., 60., 90.)))); diffuseColor.rgb = mix(diffuseColor.rgb, fl, bare); diffuseColor.rgb = mix(diffuseColor.rgb, mix(c0, vec3(.05), .2), hand * (1. - uFl.z)); diffuseColor.rgb = mix(diffuseColor.rgb, c0 * uSkin * .9, nk);
    float dt = smoothstep(.45, .8, fn3(vFp * vec3(7., 5., 7.) + 3.) * .7 + fn3(vFp * 23.) * .3); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.55, .5, .44), dt * .7 * (1. - bare)); // 땀·먼지 얼룩
    fMk = (1. - max(bare, nk)) * (1. - boot) * (1. - hand); if (uFl.y > .5) diffuseColor.rgb *= 1. - .45 * smoothstep(.012, .0, abs(s - .262)) * arm;`,
  head: `vec3 c0 = diffuseColor.rgb; float l = dot(c0, vec3(.299, .587, .114)), sk = smoothstep(.03, .08, c0.r - c0.b); sk *= smoothstep(1.672, 1.684, vFp.y); fMk = 1. - sk; float mo = smoothstep(.03, .08, c0.r - c0.b) * (1. - sk); l = mix(l, .009, mo); diffuseColor.rgb = mix(uMask * clamp(pow(max(l, 1e-4) / .012, .6), .45, 1.7), c0 * uSkin * .85, sk);`,
  zciv: `vec3 c0 = diffuseColor.rgb; float l = dot(c0, vec3(.299, .587, .114)), skin = smoothstep(.02, .10, c0.r - c0.b), wh = smoothstep(.62, .80, l) * (1. - skin), leg = step(vFp.y, .99), boot = step(vFp.y, .115), hd = step(1.56, vFp.y); // 양복 모델을 평범한 시민 옷으로
    vec3 cl = mix(vTop, vPant, leg) * (.32 + l * 2.1); cl = mix(cl, c0 * vec3(.70, .68, .62), wh * .8); cl = mix(cl, c0 * .7, boot); vec3 hair = vHair * (.5 + l * 5.); vec3 sk = mix(c0, vec3(l) * vec3(1.08, 1., .90), .45) * vec3(.52, .47, .42) * vS.y;
    diffuseColor.rgb = mix(mix(cl, hair, hd), sk, skin); float dt = smoothstep(.46, .8, fn3(vFp * vec3(7., 5., 7.) + vS.x * 31.) * .7 + fn3(vFp * 23. + vS.x * 17.) * .3); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.5, .45, .38), dt * .75 * (1. - skin * .6)); fMk = (1. - skin) * (1. - hd) * (1. - boot);`,
  cloth: `diffuseColor.rgb = uA; if (uK > .5) { vec2 q = vFp.y > 1.5 ? vec2(atan(vFp.x, vFp.z) * .1, vFp.y) : vFp.xy; vec2 r = vec2(q.x + q.y, q.x - q.y) * 62.; float n = max(smoothstep(.30, .42, abs(fract(r.x) - .5)), smoothstep(.30, .42, abs(fract(r.y) - .5))), h = step(.5, fract(q.x * 88.)) * step(.5, fract(q.y * 88.)), fw = smoothstep(.35, 1.1, fwidth(r.x) + fwidth(r.y)); diffuseColor.rgb = mix(uA, uB, mix(max(n, h * .8), .55, fw)); } diffuseColor.rgb *= 1. - .42 * smoothstep(.42, .8, fn3(vFp * 9. + 5.) * .65 + fn3(vFp * 27.) * .35);`,
};
// 대원 의상(looks.js): 부위별 색과 무늬
Object.assign(FIT, {
  opuni: `float lu = dot(diffuseColor.rgb, vec3(.299, .587, .114)), ax = abs(vFp.x); vec3 cc = camo(vFp); if (uCut.x > .5) cc = mix(cc, uPl, smoothstep(.245, .225, ax) * smoothstep(1.0, 1.02, vFp.y)); vec3 c0 = mix(diffuseColor.rgb, uPl * clamp(lu / .05, .35, 1.7) * .8, smoothstep(.008, .022, lu)); diffuseColor.rgb = mix(c0, cc * (.38 + lu * uFk), smoothstep(.09, .2, lu)); // 신축 원단 부분은 무늬에 맞춘 단색
    if (uCut.y > .5) { vec3 e = vec3(uEl.xyz), w = vec3(uWr.xyz), q = vec3(ax, vFp.yz), h = w - e; float t = dot(q - e, h) / dot(h, h), r = length(q - e - h * t); if (r < .13 && ax > .26) { float ed = .16; float b = smoothstep(ed, ed + .015, t); vec3 sk = uSk * (.8 + .5 * smoothstep(.02, .3, lu)) * (.93 + .14 * fn3(vFp * vec3(130., 90., 130.))) * (1. - .12 * fn3(vFp * 22.)); diffuseColor.rgb = mix(diffuseColor.rgb * (1. - .5 * smoothstep(.05, .0, abs(t - ed))), sk, b); fMk = 1. - b; } }`,
  ophead: `vec3 c0 = diffuseColor.rgb; float l = dot(c0, vec3(.299, .587, .114)), hm = smoothstep(1.700, 1.708, vFp.y + vFp.z * .10) * smoothstep(.022, .06, l), fc = smoothstep(1.705, 1.695, vFp.y + vFp.z * .10) * smoothstep(-.02, .03, vFp.z) * smoothstep(.012, .03, l);
    if (uHm.w > .5) diffuseColor.rgb = mix(diffuseColor.rgb, camo(vFp * 1.15) * pow(max(l, 1e-4) / .30, .42) * 1.45, hm);
    if (uFc.w > .5) { vec3 k = uFc.rgb; if (uFc.w > 1.5) { vec2 q = vec2(vFp.x, vFp.y - 1.632); float ta = abs(fract(q.x * 62.) - .5), bn = 0.; bn = smoothstep(.046, .040, abs(q.x)) * (smoothstep(.36, .30, ta) * smoothstep(.017, .013, abs(q.y)) * smoothstep(.0008, .0022, abs(q.y))); bn = max(bn, smoothstep(.0035, .002, abs(q.y - .023 + q.x * q.x * 5.)) * step(abs(q.x), .05)); bn = max(bn, smoothstep(.0035, .002, abs(q.y + .024 - q.x * q.x * 4.)) * step(abs(q.x), .045)); bn = max(bn, smoothstep(.010, .007, length(q - vec2(0., .052)))); k = mix(k, vec3(.42, .40, .35), bn * .9); } diffuseColor.rgb = mix(diffuseColor.rgb, k * clamp(pow(max(l, 1e-4) / .055, .6), .45, 1.9), fc); }
    fMk = 0.;`,
  opgear: `vec3 c0 = diffuseColor.rgb; float l = dot(c0, vec3(.299, .587, .114)); if (uGc.w > .5) { float g = smoothstep(.012, .03, l) * smoothstep(.30, .18, l) * smoothstep(.09, .03, c0.r - c0.g) * smoothstep(.06, .03, abs(c0.g - max(c0.r, c0.b))); diffuseColor.rgb = mix(c0, uGc.rgb * clamp(l / .055, .3, 1.8), g); }`,
  opcamo: `float lu = dot(diffuseColor.rgb, vec3(.299, .587, .114)); diffuseColor.rgb = camo(vFp) * (.38 + lu * uFk);`,
});
const FITU = { opuni: DYN + 'uniform vec3 uPl, uSk, uEl, uWr; uniform vec2 uCut;', ophead: DYN + 'uniform vec4 uHm, uFc;', opgear: 'uniform vec4 uGc;', opcamo: DYN,  body: 'uniform vec3 uTop, uTop2, uShirt, uPant, uLine; uniform float uSkin, uOpen, uLn; uniform vec4 uFl;', head: 'uniform vec3 uMask; uniform float uSkin;', zciv: '', cloth: 'uniform vec3 uA, uB; uniform float uK;' };
export function fabric(mat, { camo = null, weave = 1, k = 1, mask = 0, suit = 0, fit = null, u = null } = {}) {
  const pal = camo ? CAMO[camo].map(v) : null, K = KIND[weave];
  mat.onBeforeCompile = (sh) => {
    injectGI(sh); if (suit) sh.uniforms.uWl = { value: new THREE.Vector3(0.052, 0.058, 0.07) }; if (u) Object.assign(sh.uniforms, u); if (pal) sh.uniforms.uCam = { value: pal }; Object.assign(sh.uniforms, { uFk: { value: k }, tWv: { value: TX[K[0]] }, tCr: { value: TX.crease }, uFb: { value: new THREE.Vector4(K[1], 1.15, K[2], K[3]) } });
    sh.vertexShader = sh.vertexShader.replace('void main() {', 'varying vec3 vFp, vFn; varying mat3 vFm;\nvoid main() {').replace('#include <begin_vertex>', '#include <begin_vertex>\n vFp = position; vFn = normal;')
      .replace('#include <skinnormal_vertex>', `#include <skinnormal_vertex>
      vFm = normalMatrix;
      #ifdef USE_SKINNING
      vFm = normalMatrix * mat3(skinMatrix);
      #endif`);
    sh.fragmentShader = sh.fragmentShader.replace('void main() {', `varying vec3 vFp, vFn; varying mat3 vFm; uniform float uFk; ${suit ? 'uniform vec3 uWl;' : ''} uniform sampler2D tWv, tCr; uniform vec4 uFb; vec3 fGr = vec3(0.); float fLm = 0., fMk = 1.; ${pal ? 'uniform vec3 uCam[5];' : ''} \n${FN}\n${fit ? FITU[fit] : ''}\nvoid main() {`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      { ${pal ? `float lu = dot(diffuseColor.rgb, vec3(.299, .587, .114)); vec3 p = vFp * vec3(5.2, 7.5, 5.2); p += (fn3(p * 1.7) - .5) * 1.3; // 세로로 흐르는 얼룩
        float a = fn3(p), b = fn3(p * 1.6 + 7.3), c = fn3(p * vec3(3.4, 1.7, 3.4) + 19.), d = fn3(p * 3.1 + 41.); vec3 cc = uCam[0];
        cc = mix(cc, uCam[1], smoothstep(.47, .55, a)); cc = mix(cc, uCam[2], smoothstep(.56, .61, b)); cc = mix(cc, uCam[3], smoothstep(.70, .73, c)); cc = mix(cc, uCam[4], smoothstep(.74, .77, d) * .8);
        ${mask ? 'diffuseColor.rgb = mix(diffuseColor.rgb, cc * (.38 + lu * uFk), smoothstep(.09, .2, lu));' : 'diffuseColor.rgb = cc * (.38 + lu * uFk);'}` : ''}
        ${fit ? `{ ${FIT[fit]} }` : suit ? `{ vec3 c0 = diffuseColor.rgb; float l = dot(c0, vec3(.299, .587, .114)), skin = smoothstep(.02, .10, c0.r - c0.b), wh = smoothstep(.62, .80, l) * (1. - skin); fMk = (1. - skin) * step(.115, vFp.y) * step(vFp.y, 1.6); // 살색은 두고, 하늘색 옷감만 짙은 모직으로
          if (fMk > 0.) { vec3 wool = uWl * (.35 + l * 2.3); diffuseColor.rgb = mix(mix(wool, c0 * .78, wh), c0 * vec3(.62, .55, .50), skin); } else diffuseColor.rgb = mix(c0, c0 * vec3(.62, .55, .50), skin); }` : 'fMk = 1. - smoothstep(.03, .09, diffuseColor.r - diffuseColor.b) * step(1.47, vFp.y) * float(' + (weave === 2 ? 1 : 0) + ');'}
        vec3 tw = pow(abs(vFn), vec3(4.)); tw /= tw.x + tw.y + tw.z + 1e-5;
        vec4 wv = tri(tWv, vFp * uFb.x, tw), cr = tri(tCr, vFp * uFb.y + vec3(.13, .37, .61), tw), c2 = tri(tCr, vFp.yzx * uFb.y * 2.3 + .29, tw.yzx); c2.xyz = c2.zxy; // 큰 주름 + 잔주름(결을 눕혀서)
        fGr = (cr.xyz * 1.25 + c2.xyz * .6) * uFb.z + wv.xyz * .85 * uFb.w; fGr *= fMk; float wear = cr.w * .75 + c2.w * .45; fLm = wv.w * uFb.w;
        ${weave === 1 && camo ? 'vec2 q = tw.x > tw.z ? vFp.zy : vFp.xy; float fw = max(length(fwidth(q)), 1e-6), f2 = 1. - smoothstep(.0012, .004, fw); vec2 r = abs(fract(q * 150.) - .5); fLm += smoothstep(.43, .5, max(r.x, r.y)) * f2 * .22;' : ''}
        diffuseColor.rgb *= max(vec3(0.), 1. + (fLm * .9 + wear * uFb.z) * fMk); // 접힌 골은 어둡고 닳은 마루는 밝다
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(.333))) * 1.12, clamp(wear * 1.2, 0., .28) * fMk); // 물 빠짐
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.16, .135, .10), smoothstep(.45, .0, vFp.y) * .30 * (.5 + wear)); } // 바짓단 흙먼지`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n { vec3 g = vFm * fGr; g -= normal * dot(g, normal); normal = normalize(normal + g); }')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = clamp(roughnessFactor - fLm * .12, .5, 1.);')
      // 천 보풀: 비스듬히 볼수록 가장자리가 부옇게 밝아진다
      .replace('#include <opaque_fragment>', '{ float fz = pow(1. - saturate(dot(normal, normalize(vViewPosition))), 3.); outgoingLight += (reflectedLight.directDiffuse + reflectedLight.indirectDiffuse) * fz * .55 * fMk; }\n#include <opaque_fragment>');
  };
  mat.customProgramCacheKey = () => `fab2${camo ? 1 : 0}${weave}${mask}${suit}${fit || ''}`; return mat;
}
