// 천 재질: 원본 텍스처의 명암(주름·때) 위에 위장무늬·립스톱/코듀라 직조·미세 요철을 셰이더로 입힌다 (확대해도 뭉개지지 않음)
import * as THREE from 'three';
import { injectGI } from './gi.js';
const v = (h) => { const c = new THREE.Color(h); return new THREE.Vector3(c.r, c.g, c.b); };
export const CAMO = { // 바탕, 중간1, 중간2, 어두움, 밝은 점
  multi: [0x6d644f, 0x4e503e, 0x443b30, 0x2a2a24, 0x857d69], ranger: [0x3d4233, 0x3a3f31, 0x363b2d, 0x2c3025, 0x444a3a], coyote: [0x7d6a4e, 0x75634a, 0x6d5c44, 0x55472f, 0x8a765a], black: [0x2a2c2e, 0x26282a, 0x232527, 0x1a1b1d, 0x323437], knit: [0x3a3c3d, 0x36383a, 0x333537, 0x26282a, 0x424446],
};
const FN = `
  float fh(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  float fn3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(fh(i), fh(i + vec3(1,0,0)), f.x), mix(fh(i + vec3(0,1,0)), fh(i + vec3(1,1,0)), f.x), f.y), mix(mix(fh(i + vec3(0,0,1)), fh(i + vec3(1,0,1)), f.x), mix(fh(i + vec3(0,1,1)), fh(i + vec3(1,1,1)), f.x), f.y), f.z); }
  vec2 fuv(){ vec3 a = abs(vFn); return a.x > a.y && a.x > a.z ? vFp.zy : a.y > a.z ? vFp.xz : vFp.xy; }`;
export function fabric(mat, { camo = null, weave = 1, k = 1, mask = 0 } = {}) {
  const pal = camo ? CAMO[camo].map(v) : null;
  mat.onBeforeCompile = (sh) => {
    injectGI(sh); if (pal) sh.uniforms.uCam = { value: pal }; sh.uniforms.uFk = { value: k };
    sh.vertexShader = sh.vertexShader.replace('void main() {', 'varying vec3 vFp, vFn;\nvoid main() {').replace('#include <begin_vertex>', '#include <begin_vertex>\n vFp = position; vFn = normal;');
    sh.fragmentShader = sh.fragmentShader.replace('void main() {', `varying vec3 vFp, vFn; uniform float uFk; float fHt = 0.; ${pal ? 'uniform vec3 uCam[5];' : ''}\n${FN}\nvoid main() {`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      { ${pal ? `float lu = dot(diffuseColor.rgb, vec3(.299, .587, .114)); vec3 p = vFp * vec3(5.2, 7.5, 5.2); p += (fn3(p * 1.7) - .5) * 1.3; // 세로로 흐르는 얼룩
        float a = fn3(p), b = fn3(p * 1.6 + 7.3), c = fn3(p * vec3(3.4, 1.7, 3.4) + 19.), d = fn3(p * 3.1 + 41.); vec3 cc = uCam[0];
        cc = mix(cc, uCam[1], smoothstep(.47, .55, a)); cc = mix(cc, uCam[2], smoothstep(.56, .61, b)); cc = mix(cc, uCam[3], smoothstep(.70, .73, c)); cc = mix(cc, uCam[4], smoothstep(.74, .77, d) * .8);
        ${mask ? 'diffuseColor.rgb = mix(diffuseColor.rgb, cc * (.38 + lu * uFk), smoothstep(.09, .2, lu));' : 'diffuseColor.rgb = cc * (.38 + lu * uFk);'}` : ''}
        vec2 q = fuv(); float fw = max(length(fwidth(q)), 1e-6);
        float f1 = 1. - smoothstep(.0006, .0020, fw), f2 = 1. - smoothstep(.0016, .005, fw); // 멀어지면 직조를 서서히 지워 물결무늬 방지
        ${weave === 2 ? 'vec2 g = q * 300.; float w = sin(g.x * 6.2832) * .5 + sin((g.y + abs(fract(g.x) - .5)) * 6.2832) * .5;' : `vec2 g = q * ${weave === 3 ? '420.' : '900.'}; float w = sin(g.x * 6.2832) * sin(g.y * 6.2832); vec2 r = abs(fract(q * ${weave === 3 ? '40.' : '165.'}) - .5); float rs = smoothstep(.44, .5, max(r.x, r.y)); fHt += rs * f2 * .5; diffuseColor.rgb *= 1. + rs * f2 * .10;`}
        fHt += w * f1 * .5; diffuseColor.rgb *= 1. + w * f1 * .12; float wr = fn3(vFp * 26.) * .6 + fn3(vFp * 61.) * .4; diffuseColor.rgb *= .90 + .2 * wr; // 물 빠짐·얼룩
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.16, .135, .10), smoothstep(.45, .0, vFp.y) * .28 * wr); } // 바짓단 흙먼지`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition); vec3 r1 = cross(sy, normal), r2 = cross(normal, sx); float dt = dot(sx, r1); vec3 gr = sign(dt) * (dFdx(fHt) * r1 + dFdy(fHt) * r2) * .00035; normal = normalize(abs(dt) * normal - gr); }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = clamp(roughnessFactor - fHt * .06, .55, 1.);');
  };
  mat.customProgramCacheKey = () => `fab${camo ? 1 : 0}${weave}${mask}`; return mat;
}
