// 표면 무늬: 벗겨진 칠·얼룩·흘러내린 자국 마스크 한 장과 법선 둘, 녹 색 하나를 여러 재질이 나눠 쓴다
// 차선(town.js), 바닥 글자(streetlife.js), 컨테이너(yard.js)가 부른다. 마스크 칸: 빨강 칠의 높이 / 초록 얼룩 / 파랑 흘러내림
import * as THREE from 'three';
import { injectGI } from './gi.js';
import { share } from './mem_free.js';

const one = (r, g, b) => { const t = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1); t.needsUpdate = true; return t; };
const U = { uMask: { value: one(128, 110, 60) }, uRust: { value: one(90, 50, 30) }, uChipN: { value: one(128, 128, 255) }, uGravN: { value: one(128, 128, 255) }, uTag: { value: one(0, 0, 0) } };
share(() => Object.values(U).map((u) => u.value));

// 컨테이너 옆면 글자판. 회사 이름은 모두 지어낸 것이고, 번호는 실제 컨테이너 표기(영문 네 자)를 따르지 않는다
const NAMES = ['오스렌 물류', 'TARNWICK', '해문항운', 'BOLVANE', '', 'VASTRICK', '오스렌 물류', 'QUORLANE'];
function tagTex() { // 왼쪽 절반: 이름 여덟 줄, 오른쪽 절반: 번호 열여섯 줄. 밝기 한 칸만 쓴다
  const c = document.createElement('canvas'), w = c.width = 1024, h = c.height = 1024, x = c.getContext('2d', { willReadFrequently: true }), F = '"Pretendard Variable",sans-serif'; x.fillStyle = '#fff'; x.textBaseline = 'middle';
  NAMES.forEach((n, i) => { if (!n) return; const y = i * 128 + 64; x.save(); x.translate(64, y); x.lineWidth = 11; x.strokeStyle = '#fff'; x.beginPath(); if (i % 4 === 0) { for (const k of [-26, 0, 26]) x.rect(-40, k - 7, 80, 14); x.fill(); } else if (i % 4 === 1) { x.moveTo(-40, 34); x.lineTo(0, -34); x.lineTo(40, 34); x.stroke(); } else if (i % 4 === 2) { x.arc(0, 0, 34, 0.5, 5.6); x.stroke(); } else { x.rect(-32, -32, 64, 64); x.stroke(); x.fillRect(-14, -14, 28, 28); } x.restore(); x.font = `800 84px ${F}`; x.textAlign = 'left'; x.fillText(n, 122, y + 4, 380); });
  for (let i = 0; i < 16; i++) { x.font = `700 46px ${F}`; x.textAlign = 'left'; x.fillText(`${'HNKRTWDB'[i % 8]}${(i * 7 + 3) % 10} ${100 + (i * 377 + 41) % 899} ${100 + (i * 613 + 97) % 899}`, 530, i * 64 + 34, 470); }
  const s = x.getImageData(0, 0, w, h).data, d = new Uint8Array(w * h); for (let i = 0; i < d.length; i++) d[i] = s[i * 4 + 3]; const t = new THREE.DataTexture(d, w, h, THREE.RedFormat); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}
let job = null; export function loadSurf() { // 불러오기 화면에서 한 번만 받는다. 못 받으면 얼룩 없는 민무늬로 계속 논다
  if (job) return job; const tl = new THREE.TextureLoader(); const get = (k, n, srgb) => tl.loadAsync(`assets/textures/surf/${n}.webp`).then((t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; U[k].value = t; }).catch((e) => console.warn('표면 무늬', n, e));
  return (job = Promise.all([get('uMask', 'mask'), get('uRust', 'rust_c', true), get('uChipN', 'chip_n'), get('uGravN', 'grav_n'), document.fonts.load('800 84px "Pretendard Variable"', '오스렌 해문').catch(() => {}).then(() => { U.uTag.value = tagTex(); })]));
}

// 표면 좌표만으로 법선 그림을 얹는다(따로 접선이 없어도 된다)
const HEAD = `uniform sampler2D uMask, uRust, uChipN, uGravN, uTag;
vec3 xN(vec3 n, vec2 uv, vec3 t, float k){ vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition); vec2 s0 = dFdx(uv), s1 = dFdy(uv); vec3 a = cross(q1, n), b = cross(n, q0), T = a * s0.x + b * s1.x, Bt = a * s0.y + b * s1.y; float d = max(dot(T, T), dot(Bt, Bt)), s = d == 0. ? 0. : inversesqrt(d); t = t * 2. - 1.; t.xy *= k; return normalize(T * t.x * s + Bt * t.y * s + n * t.z); }
`;
// 닳은 길바닥 칠: p 는 세계 좌표(m), ye 는 노란 칠(더 닳는다)
const WORN = `vec2 wornPaint(vec2 p, float ye, out vec3 tone){ vec3 a = texture2D(uMask, mix(p / 2.1, mat2(.8, -.6, .6, .8) * p / 3.3 + .27, ye)).rgb, b = texture2D(uMask, p / 7.3 + .4).rgb; float gr = texture2D(uGravN, p / 1.1).r, c = texture2D(uMask, p / .9 + .2).g;
  float track = .5 + .5 * cos((p.x > 40. && p.x < 49. ? p.x - 44.5 : p.y - 32.5) * 6.2832 / 1.75); // 바퀴가 지나는 자리가 더 닳는다
  float big = texture2D(uMask, p / 19. + .13).g, h = a.r * .8 + b.g * .28 - track * .06 * (1. - ye) - ye * (.03 + .11 * smoothstep(.5, .3, big)), keep = smoothstep(.16 - .05 * ye, .26 + .06 * ye, h), fine = smoothstep(.30, .52, c * .6 + abs(gr - .5) * 1.2 + .18 * keep);
  tone = vec3(.52 + .5 * b.g + .16 * a.g) * mix(vec3(1.), vec3(.62, .58, .52), smoothstep(.35, .75, b.b) * .5); return vec2(mix(.16 - .08 * ye, .84 - .1 * ye, keep) * mix(.72 - .1 * ye, 1., fine), keep); }
`;
const mark = (m, key) => { m.userData.surf = key; m.customProgramCacheKey = () => key; return m; };

export function roadPaint(m) { // 차선·건널목
  m.onBeforeCompile = (sh) => { injectGI(sh); Object.assign(sh.uniforms, U); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vPp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPp = position.xz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vPp;\n${HEAD}${WORN}`).replace('#include <color_fragment>', '#include <color_fragment>\n{ vec3 tone; vec2 w = wornPaint(vPp, step(vColor.b * 3., vColor.r), tone); diffuseColor.a *= w.x; diffuseColor.rgb *= tone; }')
      .replace('#include <normal_fragment_maps>', 'normal = xN(normal, vPp / 1.3, texture2D(uGravN, vPp / 1.3).rgb, .55);'); }; return mark(m, 'roadPaint2');
}
export function decalPaint(mesh) { // 바닥 자국 가운데 칠로 된 칸(화살표, 글자, 선)만 같은 닳음을 준다
  const m = mesh.material; m.onBeforeCompile = (sh) => { injectGI(sh); Object.assign(sh.uniforms, U); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vPp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPp = position.xz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vPp;\n${HEAD}${WORN}`).replace('#include <color_fragment>', `#include <color_fragment>
      { vec2 c = vec2(vMapUv.x, 1. - vMapUv.y) * 8.; if ((c.x < 3. && c.y >= 2. && (c.x < 1. ? c.y < 4. : c.y < 6.)) || (c.x >= 4. && c.y >= 2. && c.y < 3.) || (c.x >= 3. && c.y >= 4. && c.y < 5.)) { vec3 tone; vec2 w = wornPaint(vPp, 0., tone); float soft = c.y >= 4. && c.x >= 3. ? .65 : .25; diffuseColor.a *= mix(min(1., w.x * 1.15), 1., soft); diffuseColor.rgb *= mix(tone * 1.1, vec3(1.), soft); } }`); }; mark(m, 'decalPaint'); return mesh;
}
// 컨테이너(yard.js containerGeo 한 가지 크기: 6.06 x 2.5 x 2.44m). 칠은 밝게, 녹은 모서리와 이음매로, 윗면은 물때와 먼지
export function containerSurf(m) {
  m.onBeforeCompile = (sh) => { injectGI(sh); Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vL, vLn, vCl; varying float vSd, vId;').replace('#include <begin_vertex>', `#include <begin_vertex>
      vL = position; vLn = normal;
      #ifdef USE_INSTANCING
      vSd = instanceMatrix[3].x * .37 + instanceMatrix[3].z * .61 + instanceMatrix[3].y * .29; vId = float(gl_InstanceID); vCl = transpose(mat3(instanceMatrix)) * (cameraPosition - instanceMatrix[3].xyz); // 상자에서 본 카메라 자리
      #else
      vSd = .3; vId = 0.; vCl = vec3(0., 9., 9.);
      #endif`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vL, vLn, vCl; varying float vSd, vId;\n${HEAD}vec2 cU; float cR = .5, cD = 0.;
      float tag(vec2 p, vec2 c, vec2 s, vec4 r){ vec2 q = (p - c) / s + .5, k = clamp(q, .01, .99); float t = texture2D(uTag, r.xy + vec2(k.x, 1. - k.y) * r.zw).r; return q == k ? t : 0.; }`).replace('#include <color_fragment>', `#include <color_fragment>
    { vec3 an = abs(vLn); bool top = an.y > .7; float id = floor(vId + .5), sd = fract(vSd); cU = (top ? vL.xz : an.x > .7 ? vec2(vL.z, vL.y) : vec2(vL.x, vL.y)) / 2.6 + sd * vec2(3.7, 1.3) + id * vec2(.173, .311);
      vec3 a = texture2D(uMask, cU).rgb, b = texture2D(uMask, cU * .43 + vec2(.37, .11)).rgb; float g = b.g * .6 + a.g * .4;
      vec3 q = vec3(3.03, 2.5, 1.22) - vec3(abs(vL.x), vL.y, abs(vL.z)); float e = min(min(max(q.x, q.z), max(q.x, q.y)), max(q.y, q.z)); // 모서리까지
      float ed = smoothstep(.22, .0, e), low = smoothstep(.55, .0, vL.y) * (top ? 0. : 1.), groove = top ? smoothstep(2.492, 2.465, vL.y) : 0.; // 골 안쪽
      float str = texture2D(uMask, vec2(cU.x * 1.3 + .2, cU.y * .22)).b, rs = (top ? groove * .10 + smoothstep(.45, .8, b.g) * .10 : str * .10);
      float gate = smoothstep(.30, .62, b.g + ed * .16 + low * .14 + rs), h = a.r + (1. - gate) * .22 - ed * .03; cR = smoothstep(.20, .15, h) * .95; cR = max(cR, smoothstep(.07, .02, e + (a.g - .35) * .12) * .6); // 벗겨진 곳
      vec3 pc = diffuseColor.rgb; float lu = dot(pc, vec3(.33)); pc = mix(vec3(lu), pc, .82); pc *= .95 * (.62 + .9 * g); pc = mix(pc, pc * .5 + vec3(.075, .08, .082), top ? .35 : .1); // 바랜 칠
      float nm = mod(id * 3. + 1., 8.), no = mod(id * 7. + 2., 16.), T = 0.; vec4 rn = vec4(0., nm / 8., .5, .125), rc = vec4(.5, no / 16., .5, .0625);
      if (top) T = tag(vec2(vL.x, -vL.z), vec2(1.55, .62), vec2(2.5, .36), rc) * .8; else if (an.z > .5) { vec3 cd = vCl - vL; cd *= max(0., 1.22 - abs(vL.z)) / max(abs(cd.z), .8); vec2 p = vec2((vL.x + cd.x) * sign(vLn.z), vL.y + min(cd.y, .2)); // 골진 면에서도 글자가 반듯해 보이게 맨 바깥 면에 얹는다
       T = max(tag(p, vec2(-.75, 1.42), vec2(3.5, .875), rn), tag(p, vec2(1.72, 1.98), vec2(2.3, .46), rc)); } else if (vLn.x > .7) T = tag(vec2(-vL.z, vL.y), vec2(.42, 1.98), vec2(1.4, .28), rc);
      pc = mix(pc, (lu > .3 ? vec3(.05, .065, .08) : vec3(.52, .51, .47)) * (.6 + .7 * g), T * (.62 + .3 * smoothstep(.2, .5, a.r))); // 회사 이름과 번호
      if (top) { float bg = texture2D(uMask, cU * .21 + .6).g, wt = b.g * .6 + bg * .5; pc *= 1. - .34 * smoothstep(.40, .56, wt); pc = mix(pc, vec3(dot(pc, vec3(.33))) * 1.5 + .012, smoothstep(.035, .0, abs(wt - .41)) * .4); } // 고였다 마른 물때
      vec3 ru = texture2D(uRust, cU * 1.7).rgb; ru = mix(vec3(dot(ru, vec3(.33))), ru, .62) * vec3(.30, .27, .25) * (.6 + .9 * g); float halo = smoothstep(.29, .2, h) * (1. - cR);
      pc = mix(pc, pc * vec3(.75, .5, .36), halo * .75); if (!top) pc = mix(pc, vec3(.13, .07, .04), smoothstep(.55, .95, str) * .4 * smoothstep(0., .5, vL.y));
      cD = (top ? .25 + .6 * groove : .2 * low) * smoothstep(.25, .6, g); diffuseColor.rgb = mix(mix(pc, ru, cR), vec3(.085, .078, .066) * (.7 + .6 * g), cD * .7); if (!top) diffuseColor.rgb *= (1. - .45 * smoothstep(.25, .0, vL.y)) * (1. - .38 * smoothstep(1.9, .7, vL.y)); } // 아래쪽은 조금 어둡게: 앞에 선 사람이 묻히지 않는다`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(mix(.42 + .25 * texture2D(uMask, cU).g, .92, max(cR, cD)), .2, 1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = .1 * (1. - cR);')
      .replace('#include <normal_fragment_maps>', 'normal = xN(normal, cU, texture2D(uChipN, cU).rgb, .9);'); }; return mark(m, 'yardc2');
}
