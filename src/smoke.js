// 진짜로 흐르는 연기: 폭발마다 상자 하나(64x64x24칸)를 두고 그래픽카드에서 유체를 계산한 뒤, 장면 깊이를 읽어 빛 받은 부피로 그린다.
// 벽·닫힌 문·천장이 막고, 열린 문으로 새고, 사람과 드론이 가르며 지나간다. 쉬고 있을 때는 한 번도 그리지 않는다.
import * as THREE from 'three';
import { GIU } from './gi.js';
import { share } from './mem_free.js';
const N = 64, NY = 24, CX = 6, CY = 4, AW = N * CX, AH = N * CY, MAXV = 4, MAXU = 12, HZ = 1 / 60;
const V2 = THREE.Vector2, V3 = THREE.Vector3, V4 = THREE.Vector4, hyp = Math.hypot, arr = (n, T) => Array.from({ length: n }, () => new T());
// 잡음 덩어리(이어 붙는 48칸 입체): R 굵은 결, G 잔결
const noiseTex = () => { const n = 48, d = new Uint8Array(n * n * n * 2), lat = (f, s) => { const a = new Float32Array(f * f * f); let q = s; for (let i = 0; i < a.length; i++) { q = (q * 16807) % 2147483647; a[i] = q / 2147483647; } return a; };
  const O = [[4, 11], [8, 23], [16, 37], [24, 51]].map(([f, s]) => { const L = lat(f, s), T = []; for (let i = 0; i < n; i++) { const x = (i / n) * f, k = Math.floor(x), u = x - k; T.push([k, (k + 1) % f, u * u * (3 - 2 * u)]); } return { f, L, T }; });
  const get = ({ f, L, T }, x, y, z) => { const [a, b, u] = T[x], [c, e, v] = T[y], [g, h, w] = T[z], I = (i, j, k) => L[i + f * (j + f * k)], m = (p, q, t) => p + (q - p) * t; return m(m(m(I(a, c, g), I(b, c, g), u), m(I(a, e, g), I(b, e, g), u), v), m(m(I(a, c, h), I(b, c, h), u), m(I(a, e, h), I(b, e, h), u), v), w); };
  for (let z = 0, i = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++, i += 2) { const a = get(O[0], x, y, z), b = get(O[1], x, y, z), c = get(O[2], x, y, z), e = get(O[3], x, y, z); d[i] = 255 * Math.min(1, Math.max(0, (1 - Math.abs(a * 2 - 1)) * 0.5 + (1 - Math.abs(b * 2 - 1)) * 0.32 + c * 0.18)); d[i + 1] = 255 * (b * 0.35 + c * 0.4 + e * 0.25); }
  const t = new THREE.Data3DTexture(d, n, n, n); t.format = THREE.RGFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t; };
const SH = { tN: { value: null }, tGD: GIU.tGD, tGI: GIU.tGI, uGS: GIU.uGS, uHem: { value: new V3() }, uSun: { value: new V3() }, uL: { value: new V3(-0.55, 0.72, 0.42).normalize() }, uSp: { value: new V4() }, uSd: { value: new V4() }, uSc: { value: new V3() } };

const QV = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const HEAD = `precision highp float; precision highp sampler3D; const vec3 N = vec3(${N}., ${NY}., ${N}.);
ivec2 at(ivec3 c){ return ivec2(c.x + (c.y % ${CX}) * ${N}, c.z + (c.y / ${CX}) * ${N}); }
vec2 auv(vec2 p, float k){ p = clamp(p, vec2(.5), vec2(${N - 0.5})); return (p + vec2(mod(k, ${CX}.), floor(k / ${CX}.)) * ${N}.) / vec2(${AW}., ${AH}.); }
vec4 f3(sampler2D t, vec3 p){ float y = clamp(p.y - .5, 0., ${NY - 1}.), k = floor(y); return mix(texture2D(t, auv(p.xz, k)), texture2D(t, auv(p.xz, min(k + 1., ${NY - 1}.))), y - k); }
`;
const SIM = HEAD + `uniform sampler2D tV, tS, tP, tM; uniform sampler3D tN; uniform float uDt, uH, uT, uSeed; 
ivec3 cell(){ ivec2 f = ivec2(gl_FragCoord.xy); return ivec3(f.x % ${N}, f.x / ${N} + (f.y / ${N}) * ${CX}, f.y % ${N}); }
bool sol(ivec3 c){ if (c.y < 0) return true; if (c.y >= ${NY}) return false; vec2 m = texelFetch(tM, clamp(c.xz, ivec2(0), ivec2(${N - 1})), 0).rg; return m.r > .5 || float(c.y) >= m.g * 255.; }
bool inb(ivec3 c){ return c.x >= 0 && c.z >= 0 && c.x < ${N} && c.z < ${N} && c.y < ${NY}; }
vec3 texture3(vec3 p){ return vec3(textureLod(tN, p, 0.).g, textureLod(tN, p + vec3(.41, .13, .7), 0.).g, textureLod(tN, p + vec3(.17, .63, .2), 0.).g); }
vec3 noi(vec3 p){ return vec3(textureLod(tN, p, 0.).g, textureLod(tN, p + vec3(.31, .17, .73), 0.).g, textureLod(tN, p + vec3(.67, .53, .11), 0.).g) * 2. - 1.; }
`;
// 속도: 흐름을 따라 옮기고, 뜨거운 기체는 떠오르고 먼지는 가라앉는다. 터지는 순간에는 땅을 따라 퍼지는 힘과 위로 솟는 힘을 준다
const F_V = SIM + `uniform vec4 uC, uP, uDir, uK2; uniform vec3 uWind; uniform vec4 uU[${MAXU}], uUv[${MAXU}]; uniform int uNU;
void main(){ ivec3 c = cell(); if (sol(c)) { gl_FragColor = vec4(0.); return; } vec3 p = vec3(c) + .5; vec3 v = texelFetch(tV, at(c), 0).xyz;
  vec3 b = p - v * uDt / uH; v = f3(tV, b).xyz; vec4 s = texelFetch(tS, at(c), 0); float sp = length(v);
  v *= exp(-uDt * (uK2.x + uK2.y * sp)); v.y += uDt * (s.b * uP.z + s.r * uK2.z - s.g * .35); 
  vec3 n = noi(p * uH * .19 + vec3(uSeed, -uT * .07, uSeed * 1.7)); vec3 n2 = noi(p * uH * .55 + vec3(uSeed * 3., uT * .2, 0.)); v += (n.yzx * (1.1 + sp * 1.4) + n2.zxy * sp * 2.6) * uDt * min(1., s.r + s.g);
  v += (uWind - v) * uDt * .35 * step(.02, uWind.x * uWind.x + uWind.z * uWind.z);
  if (uC.w > 0.) { vec3 r = (p - uC.xyz) * uH; float d = length(r) + 1e-3; vec3 u = r / d; vec3 tw = u + r * .22; float an = textureLod(tN, vec3(tw.xz * .12 + uSeed, tw.y * .3 + uSeed), 0.).r * 1.1 + textureLod(tN, vec3(tw.xz * .5 + uSeed * 2.3, .4), 0.).g * .9; an = mix(1., .18 + 1.75 * smoothstep(.55, 1.2, an), smoothstep(.7, .15, u.y));
    float R = uC.w, g = exp(-d * d / (R * R)) * smoothstep(0., .25 * R, d); u = normalize(u + (texture3(p * uH * 1.1 + uSeed) - .5) * .6); vec3 q = vec3(u.x * (1. + .7 * (1. - u.y)), u.y * 1.05 + uP.y * exp(-dot(r.xz, r.xz) / (R * R * .3)), u.z * (1. + .7 * (1. - u.y))) * g * an * uP.x;
    if (uDir.w > 0.) { float k = dot(u.xz, uDir.xz); q *= mix(1., .35 + 1.5 * smoothstep(-.3, 1., k), uDir.w); } v += q; }
  for (int i = 0; i < ${MAXU}; i++) { if (i >= uNU) break; vec3 r = p - uU[i].xyz; float h = uUv[i].w; if (h > 0.) { float w = exp(-dot(r.xz, r.xz) * uH * uH / (uU[i].w * uU[i].w)) * step(abs(r.y) * uH, h); v = mix(v, vec3(uUv[i].x, v.y, uUv[i].z) * 1.1 + vec3(r.x, 0., r.z) * uH * length(uUv[i].xz) * 1.2, w * min(1., uDt * 14.) * step(.3, length(uUv[i].xz))); }
    else { float w = exp(-dot(r.xz, r.xz) * uH * uH / .5) * step(r.y, 0.); v.y -= w * uDt * 22.; } }
  float l = length(v); v *= min(1., 46. / max(l, 1e-3)); gl_FragColor = vec4(v, 0.); }`;
const F_D = SIM + `uniform vec2 uEx; uniform vec3 uO; vec3 V(ivec3 c, vec3 me){ if (sol(c)) return vec3(0.); if (!inb(c)) return me; return texelFetch(tV, at(c), 0).xyz; }
void main(){ ivec3 c = cell(); if (sol(c)) { gl_FragColor = vec4(0.); return; } vec3 m = texelFetch(tV, at(c), 0).xyz; ivec2 e = ivec2(1, 0);
  float d = .5 * (V(c + e.xyy, m).x - V(c - e.xyy, m).x + V(c + e.yxy, m).y - V(c - e.yxy, m).y + V(c + e.yyx, m).z - V(c - e.yyx, m).z); vec3 r = (vec3(c) + .5 - uO) * uH; d -= uEx.x * exp(-dot(r, r) / (uEx.y * uEx.y)) * uH;
  gl_FragColor = vec4(texelFetch(tP, at(c), 0).r * .8, d, 0., 1.); }`;
const F_J = SIM + `float P(ivec3 c, float me){ if (sol(c)) return me; if (!inb(c)) return 0.; return texelFetch(tP, at(c), 0).r; }
void main(){ ivec3 c = cell(); vec2 m = texelFetch(tP, at(c), 0).rg; if (sol(c)) { gl_FragColor = vec4(0.); return; } ivec2 e = ivec2(1, 0);
  gl_FragColor = vec4((P(c + e.xyy, m.r) + P(c - e.xyy, m.r) + P(c + e.yxy, m.r) + P(c - e.yxy, m.r) + P(c + e.yyx, m.r) + P(c - e.yyx, m.r) - m.g) / 6., m.g, 0., 1.); }`;
const F_G = SIM + `float P(ivec3 c, float me){ if (sol(c)) return me; if (!inb(c)) return 0.; return texelFetch(tP, at(c), 0).r; }
void main(){ ivec3 c = cell(); if (sol(c)) { gl_FragColor = vec4(0.); return; } float m = texelFetch(tP, at(c), 0).r; ivec2 e = ivec2(1, 0); vec3 v = texelFetch(tV, at(c), 0).xyz;
  v -= .5 * vec3(P(c + e.xyy, m) - P(c - e.xyy, m), P(c + e.yxy, m) - P(c - e.yxy, m), P(c + e.yyx, m) - P(c - e.yyx, m));
  if (sol(c + e.xyy)) v.x = min(v.x, 0.); if (sol(c - e.xyy)) v.x = max(v.x, 0.); if (sol(c + e.yxy)) v.y = min(v.y, 0.); if (sol(c - e.yxy)) v.y = max(v.y, 0.); if (sol(c + e.yyx)) v.z = min(v.z, 0.); if (sol(c - e.yyx)) v.z = max(v.z, 0.);
  gl_FragColor = vec4(v, 0.); }`;
// 알맹이: R 그을음 연기, G 먼지, B 열. 바람이 세게 훑은 바닥에서 먼지가 일어난다
const F_S = SIM + `uniform vec4 uC, uQ, uDc, uDir; uniform float uGr;
void main(){ ivec3 c = cell(); if (sol(c)) { gl_FragColor = vec4(0.); return; } vec3 p = vec3(c) + .5, v = texelFetch(tV, at(c), 0).xyz, b = p - v * uDt / uH; vec4 s = f3(tS, b + vec3(0., .12 * uDt / uH, 0.)); if (b.x < 0. || b.z < 0. || b.x > N.x || b.z > N.z || b.y > N.y) s = vec4(0.);
  if (uC.w > 0.) { vec3 r = (p - uC.xyz) * uH; float d = length(r * vec3(1., 1.15, 1.)), n = textureLod(tN, p * uH * .4 + uSeed, 0.).r; float k = smoothstep(uC.w * (.55 + .8 * n), uC.w * .25, d); s.rgb = max(s.rgb, k * uQ.xyz); }
  if (uGr > 0. && c.y < 3) { vec2 rc = (p.xz - uDir.xy) * uH; float h = length(v.xz) * smoothstep(uDir.z * .9, uDir.z * 2.2, length(rc)), n = textureLod(tN, vec3(p.xz * uH * .33 + uSeed, .5), 0.).r; s.g += uGr * uDt * smoothstep(2., 14., h) * (.25 + 1.3 * n) * (c.y == 0 ? 1. : c.y == 1 ? .6 : .25); }
  vec3 e = min(p, N - p); float ed = smoothstep(0., 6., min(e.x, e.z)) * smoothstep(0., 3., N.y - p.y); 
  s.b *= exp(uDt * uDc.z * .82 * smoothstep(.22, .03, s.b)); s.rgb *= exp(-uDt * (uDc.xyz + vec3(1.2, 1.2, 0.) * (1. - ed))); s.rgb -= uDt * vec3(.006, .006, .01); gl_FragColor = vec4(clamp(s.rgb, 0., 6.), 0.); }`;
// 빛: 빛이 오는 쪽으로 걸어 그늘을, 위로 걸어 하늘빛을, 둘레의 열로 안쪽 붉은 기운을 미리 구해 둔다
const F_L = SIM + `uniform vec3 uL; uniform float uSg;
void main(){ ivec3 c = cell(); vec3 p = vec3(c) + .5; float a = 0., b = 0., t = .9; for (int i = 0; i < 6; i++) { vec4 q = f3(tS, p + uL * t); a += (q.r + q.g) * t * .42; t *= 1.55; } t = 1.; for (int i = 0; i < 4; i++) { vec4 q = f3(tS, p + vec3(0., t, 0.)); b += (q.r + q.g) * t * .6; t *= 1.9; }
  gl_FragColor = vec4(exp(-a * uH * uSg), exp(-b * uH * uSg * .6), 0., 1.); }`;

const LIT = `uniform sampler2D tGD, tGI; uniform vec4 uGS; uniform vec3 uHem, uSun; uniform vec4 uSp, uSd; uniform vec3 uSc;
float dk(vec3 w){ vec2 u = w.xz * uGS.xy; return uGS.z < .5 || u.x < 0. || u.y < 0. || u.x > 1. || u.y > 1. ? 0. : 1. - texture2D(tGD, u).a; }
vec3 gi(vec3 w){ vec2 u = w.xz * uGS.xy; if (uGS.z < .5 || u.x < 0. || u.y < 0. || u.x > 1. || u.y > 1.) return vec3(0.); vec3 g = texture2D(tGD, u).rgb + texture2D(tGI, u).rgb * .9; float l = max(g.r, max(g.g, g.b)); g = mix(g, vec3(dot(g, vec3(.4, .45, .15))), .82 * smoothstep(.5, 2.6, l)); return g * (1. + l * .06) / (1. + l * .6); }
vec3 spot(vec3 w){ if (uSc.x <= 0.) return vec3(0.); vec3 d = w - uSp.xyz; float l = length(d), c = dot(d / max(l, .01), uSd.xyz); return uSc * smoothstep(.9, .985, c) * smoothstep(.1, .8, l) * (1. - smoothstep(uSp.w - .4, uSp.w + .1, l)) / (1. + l * l * .05); }
`;
// 부피 그리기(절반 해상도). 장면 깊이까지만 걸어가므로 물체와 만나는 곳이 저절로 풀린다
const M_V = 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }';
const M_F = HEAD + LIT + `varying vec3 vW; uniform sampler2D tV, tS, tT, tD; uniform sampler3D tN; uniform vec3 uO, uDu, uSm, uFw, uL; uniform vec2 uRes; uniform vec2 uPr; uniform float uH, uLag, uT, uSeed, uCap, uSg, uFi, uSteps, uMin; uniform vec3 uU[${MAXU}]; uniform int uNU;
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
void main(){ vec3 ro = cameraPosition, rd = normalize(vW - ro); float z = texture2D(tD, gl_FragCoord.xy * 2. * uRes).x, vz = uPr.y / (z * 2. - 1. + uPr.x), far = z >= 1. ? 1e4 : vz / dot(rd, uFw);
  vec3 W = ro + rd * far, inv = 1. / rd, a = (uO - ro) * inv, b = (uO + N * uH - ro) * inv, mn = min(a, b), mx = max(a, b); float t0 = max(max(mn.x, max(mn.y, mn.z)), 0.), t1 = min(min(mx.x, min(mx.y, mx.z)), far); 
  float sh = 1.; vec3 wl = (W - uO) / uH; if (all(greaterThan(wl, vec3(0., -1., 0.))) && all(lessThan(wl, N))) { vec2 e = min(wl.xz, N.xz - wl.xz); sh = mix(1., mix(.42, 1., f3(tT, max(wl, vec3(.5)) + vec3(0., 1., 0.)).r), smoothstep(0., 6., min(e.x, e.y)) * uCap); }
  if (t1 <= t0) { gl_FragColor = vec4(0., 0., 0., 1. - sh); return; }
  float jt = ign(gl_FragCoord.xy), n = uSteps, ds = (t1 - t0) / n, t = t0 + ds * jt, Tr = 1.; vec3 C = vec3(0.), E = vec3(0.); float ph = uT / .9, p1 = fract(ph), p2 = fract(ph + .5), m = abs(p1 * 2. - 1.);
  for (int i = 0; i < 40; i++) { if (float(i) >= n || Tr < .02) break; vec3 w = ro + rd * t, p = (w - uO) / uH; t += ds; vec3 v = f3(tV, p).xyz; vec4 s = f3(tS, p - v * uLag / uH); float d = s.r + s.g; if (d < .006) continue;
    vec3 o = v * min(1., 1.6 / (length(v) + .01)) * .9, q = w + uSeed; vec2 n1 = textureLod(tN, (q - o * p1) * .36, 0.).rg, n2 = textureLod(tN, (q - o * p2 + 3.7) * .36, 0.).rg, nn = mix(n1, n2, m); float fi = mix(textureLod(tN, (q - o * p1) * 1.27, 0.).g, textureLod(tN, (q - o * p2 + 1.9) * 1.27, 0.).g, m);
    float k = nn.r * .6 + nn.g * .14 + fi * .4, x = 1. - exp(-d * 1.5); float g = smoothstep(.70 - .42 * x, .90 - .32 * x, k); d *= mix(mix(.55, .07, x), 2., g); if (d < .004) continue;
    vec3 qs = q - o * (m > .5 ? p2 - 0. : p1) + (m > .5 ? 3.7 : 0.); vec2 e0 = textureLod(tN, qs * .36, 0.).rg, e1 = textureLod(tN, (qs + uL * .16) * .36, 0.).rg; float dl = clamp(.55 + (dot(e0, vec2(.75, .25)) - dot(e1, vec2(.75, .25))) * 3.4, .12, 1.3);
    float tr = exp(-d * uSg * ds); vec4 l = f3(tT, p); float cr = .55 + .6 * smoothstep(.3, .75, k), df = s.g / (s.r + s.g + 1e-4); vec3 al = mix(uSm, uDu, df) * cr;
    float dr = dk(w); vec3 gl = gi(w + vec3(nn.r - .5, 0., fi - .5) * 2.4 + (jt - .5) * vec3(.5, 0., .5)); dr = max(dr, .6 - .6 * smoothstep(.05, .6, dot(gl, vec3(.35, .5, .15)))); vec3 L = uHem * (.35 + .65 * l.g) + uSun * l.r * 1.3 * dl + gl * (.1 + .2 * l.g + .85 * l.r * dl) * (1. + .9 * dr) + spot(w) * (.45 + .55 * l.g) + uMin * (.3 + .7 * l.r * dl) * (1. + 6.5 * dr); float h = s.b * uFi * (.45 + .9 * smoothstep(.4, .8, k)); vec3 em = vec3(1., .42, .12) * h * 1.7 + vec3(1., .8, .5) * h * h * .9;
    C += Tr * (1. - tr) * al * L + Tr * em * ds * 2.2; Tr *= tr; }
  float A = 1. - Tr, k = uCap; for (int i = 0; i < ${MAXU}; i++) { if (i >= uNU) break; vec2 r = W.xz - uU[i].xy; if (W.y > .12 && W.y < 2.1) k *= mix(uU[i].z, 1., smoothstep(.34, .6, length(r))); } 
  A *= k; C *= k; gl_FragColor = vec4(C, 1. - (1. - A) * sh); }`;
// 작은 연기(총구·탄착·먼지): 같은 잡음과 같은 빛을 쓰는 둥근 덩이. 물체와 가까우면 풀린다
const P_V = LIT + `attribute float aSize, aAlpha, aRot, aLit, aSeed; attribute vec3 aCol, aDir; uniform float uScale; varying float vA, vZ, vS, vR; varying vec3 vC, vL, vK, vE; varying vec2 vQ;
void main(){ vec4 mv = viewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = aSize * uScale / -mv.z; vec2 e = (viewMatrix * vec4(aDir, 0.)).xy; float el = length(e); vE = vec3(el > 1e-3 ? e / el : vec2(1., 0.), el * 1.5);
#ifdef LOW
  vec4 nq = projectionMatrix * vec4(mv.xy, mv.z + min(aSize * .35, .42), 1.); gl_Position.z = nq.z / nq.w * gl_Position.w;
#else
  gl_PointSize *= .5;
#endif
  vZ = -mv.z; vS = aSize; vA = aAlpha; vR = aRot; vQ = vec2(aSeed, aRot * .06); vec3 g = gi(position) + spot(position); vC = aCol; vL = mix(vec3(1.), uHem * .8 + g * .42 + .09 * dk(position), aLit); vK = mix(vec3(0.), uSun + g * .85, aLit); }`;
const P_F = `precision highp sampler3D; uniform sampler2D tD; uniform sampler3D tN; uniform vec2 uRes, uPr; uniform vec3 uLv; varying float vA, vZ, vS, vR; varying vec3 vC, vL, vK, vE; varying vec2 vQ;
void main(){ vec2 p = gl_PointCoord * 2. - 1.; p.y = -p.y; vec2 w = vec2(dot(p, vE.xy), dot(p, vec2(-vE.y, vE.x)) * (1. + vE.z)); float r = dot(w, w), sm = smoothstep(.8, .2, vS); if (r > 1.) discard; float c = cos(vR), s = sin(vR); vec2 q = vec2(c * p.x - s * p.y, s * p.x + c * p.y); float h = sqrt(1. - r); vec3 o = vec3(q * (.24 + .1 * min(vS, 1.) + .24 * sm) + vQ.x * 7.3, vQ.x * 3.1 + vQ.y + h * .12); vec2 n = textureLod(tN, o, 0.).rg; float f = textureLod(tN, o * 2.7, 0.).g, k = n.r * .6 + n.g * .2 + f * .35;
  float a = smoothstep(.12, .95, h * 1.25 - (1. - k) * (1.5 + 1.1 * sm) + .3 + .12 * sm) * smoothstep(0., .7 + .25 * sm, h);
#ifndef LOW
  float z = texture2D(tD, gl_FragCoord.xy * 2. * uRes).x, sz = uPr.y / (z * 2. - 1. + uPr.x); a *= smoothstep(-.12, .28, (sz - vZ + h * vS * .12) / (vS * .5 + .05));
#endif
  a *= vA; if (a < .003) discard;
  vec3 nr = normalize(vec3(p * .8 + (n.r - .5) * .9 * p, h + .25)); float l = clamp(dot(nr, uLv) * .6 + .45, 0., 1.) * mix(.25 + 1.3 * smoothstep(.35, .8, k), .6 + .6 * k, sm); gl_FragColor = vec4(vC * (vL + vK * l), a);
#ifdef LOW
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
#endif
  gl_FragColor.rgb *= a; }`;
// 번쩍임: 가운데에서 부드럽게 스러지는 빛. 장면 깊이를 읽어 바닥·물건과 만나는 곳이 잘리지 않는다
const G_V = `attribute float aSize, aAlpha; attribute vec3 aCol; uniform float uScale; varying float vS, vZ; varying vec3 vC; void main(){ vec4 mv = viewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = aSize * uScale / -mv.z; vS = aSize; vZ = -mv.z; vC = aCol * aAlpha;
#ifdef LOW
  vec4 nq = projectionMatrix * vec4(mv.xy, mv.z + min(aSize * .5, .8), 1.); gl_Position.z = nq.z / nq.w * gl_Position.w;
#endif
}`;
const G_F = `uniform sampler2D tD; uniform vec2 uRes, uPr; varying float vS, vZ; varying vec3 vC; void main(){ vec2 p = gl_PointCoord * 2. - 1.; float r = dot(p, p); if (r > 1.) discard; float a = (exp(-r * 4.2) - .015) * (1. - r);
#ifndef LOW
  float z = texture2D(tD, gl_FragCoord.xy * uRes).x, sz = uPr.y / (z * 2. - 1. + uPr.x); a *= smoothstep(-.6 * vS - .05, .2 * vS + .05, sz - vZ);
#endif
  gl_FragColor = vec4(vC * max(a, 0.), 1.); }`;
// 본 화면에 얹기: 절반 해상도 그림을 깊이를 보며 부드럽게 키운다
const C_F = `precision highp float; uniform sampler2D tH, tD; uniform vec2 uRes, uPr; uniform float uAo; float lz(vec2 u){ return uPr.y / (texture2D(tD, u).x * 2. - 1. + uPr.x); }
void main(){ vec2 f = gl_FragCoord.xy * (uAo > .5 ? 2. : 1.), u = f * uRes, hp = f * .5; vec2 h = 2. * uRes; float z = lz(u); vec4 S = vec4(0.); float W = 0.; for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 c = floor(hp) + .5 + vec2(i, j), d = c - hp; float w = exp(-dot(d, d) * .55), zz = lz(c * h); w *= 1. / (1. + 14. * abs(zz - z) / (.1 + .05 * z)); S += texture2D(tH, c * h) * w; W += w; } S /= W; gl_FragColor = uAo > .5 ? vec4(S.a, 0., 0., S.a) : S; }`;

const mkRT = (w, h) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false });
const near = (t) => { t.texture.minFilter = t.texture.magFilter = THREE.NearestFilter; return t; };
const qm = (fs, u) => new THREE.ShaderMaterial({ vertexShader: QV, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false });
const PRE = { transparent: true, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation };
const _v = new V3(), _s = new V2(); let K = null; // 그래픽 자원은 한 벌만 만들어 작전이 바뀌어도 다시 쓴다
function kit() {
  if (K) return K; SH.tN.value = noiseTex(); const u = { tV: { value: null }, tS: { value: null }, tP: { value: null }, tM: { value: null }, tN: SH.tN, uDt: { value: HZ }, uH: { value: 0.2 }, uT: { value: 0 }, uSeed: { value: 0 }, uC: { value: new V4() }, uP: { value: new V4() }, uDir: { value: new V4() }, uK2: { value: new V4() }, uWind: { value: new V3() }, uU: { value: arr(MAXU, V4) }, uUv: { value: arr(MAXU, V4) }, uNU: { value: 0 }, uEx: { value: new V2() }, uO: { value: new V3() }, uQ: { value: new V4() }, uDc: { value: new V4() }, uGr: { value: 0 }, uL: SH.uL, uSg: { value: 3 } };
  const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); q.frustumCulled = false; const box = new THREE.BoxGeometry(1, 1, 1).translate(0.5, 0.5, 0.5);
  const mu = { ...SH, tV: { value: null }, tS: { value: null }, tT: { value: null }, tD: { value: null }, uO: { value: new V3() }, uDu: { value: new V3() }, uSm: { value: new V3() }, uFw: { value: new V3() }, uRes: { value: new V2() }, uPr: { value: new V2() }, uH: { value: 0.2 }, uLag: { value: 0 }, uT: { value: 0 }, uSeed: { value: 0 }, uCap: { value: 1 }, uSg: { value: 3 }, uFi: { value: 0 }, uSteps: { value: 30 }, uMin: { value: 0.03 }, uU: { value: arr(MAXU, V3) }, uNU: { value: 0 } };
  const pu = { ...SH, tD: { value: null }, uRes: mu.uRes, uPr: mu.uPr, uScale: { value: 500 }, uLv: { value: new V3() } }, cu = { tH: { value: null }, tD: { value: null }, uRes: mu.uRes, uPr: mu.uPr, uAo: { value: 0 } };
  K = { u, q, cam: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), m: { v: qm(F_V, u), d: qm(F_D, u), j: qm(F_J, u), g: qm(F_G, u), s: qm(F_S, u), l: qm(F_L, u) }, P: [near(mkRT(AW, AH)), near(mkRT(AW, AH))], V: mkRT(AW, AH), mu, march: new THREE.Mesh(box, new THREE.ShaderMaterial({ vertexShader: M_V, fragmentShader: M_F, uniforms: mu, side: THREE.BackSide, ...PRE })), pu, pm: new THREE.ShaderMaterial({ vertexShader: P_V, fragmentShader: P_F, uniforms: pu, ...PRE }), gm: new THREE.ShaderMaterial({ vertexShader: G_V, fragmentShader: G_F, uniforms: pu, ...PRE, blendDst: THREE.OneFactor }), cu, cm: new THREE.ShaderMaterial({ vertexShader: QV, fragmentShader: C_F, uniforms: cu, ...PRE }), vols: [], H: null };
  K.march.frustumCulled = false; K.scene = new THREE.Scene(); K.scene.add(K.march); K.scene.matrixWorldAutoUpdate = false;
  for (let i = 0; i < MAXV; i++) { const mt = new THREE.DataTexture(new Uint8Array(N * N * 2), N, N, THREE.RGFormat); mt.minFilter = mt.magFilter = THREE.NearestFilter; mt.unpackAlignment = 1; K.vols.push({ on: false, mt, v: [mkRT(AW, AH), mkRT(AW, AH)], s: [mkRT(AW, AH), mkRT(AW, AH)], l: mkRT(AW, AH), o: new V3(), ev: [], run: 0 }); }
  return K;
}
// 가장 낮은 화질: 장면에 바로 그리는 덩이와 번쩍임(같은 잡음과 빛, 깊이 그림 없이 카메라 쪽으로 조금 당겨 바닥에 잘리지 않게)
export const lowMat = (glow) => { kit(); return new THREE.ShaderMaterial({ vertexShader: glow ? G_V : P_V, fragmentShader: glow ? G_F : P_F, defines: { LOW: 1 }, uniforms: { ...SH, uScale: { value: 500 }, uLv: K.pu.uLv, tD: { value: null }, uRes: K.pu.uRes, uPr: K.pu.uPr }, ...PRE, toneMapped: !glow, depthTest: true, blendDst: glow ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor }); };
export const lowStep = (cam) => K.pu.uLv.value.copy(SH.uL.value).transformDirection(cam.matrixWorldInverse);
const live = { vols: 0, pts: null, glow: null, warm: false, sim: 0, n: 0, eyes: [] }; export const smokeStat = live;
// 세기는 모두 미터·초 단위. R 처음 덩이 반지름, V 밀어내는 빠르기, up 위로 솟는 몫, sm/du/ht 그을음·먼지·열, gr 바닥 먼지
export const KINDS = {
  bang: { h: 0.17, sn: 48, R: 0.5, V: 11, dg: 2.4, fp: 0.5, up: 0.5, sm: 0, du: 3.4, ht: 0.3, ex: 7, gr: 6, gt: 0.16, buo: 1.2, rise: 0.35, dec: [0.3, 0.16], life: 9, cap: 0.7, hd: 26, sg: 2.6 },
  frag: { h: 0.2, sn: 22, R: 0.6, V: 24, up: 1.3, sm: 2.7, du: 1.3, ht: 0.8, ex: 30, gr: 13, gt: 0.34, buo: 2.6, rise: 1.05, dec: [0.1, 0.13], life: 13, cap: 0.94, hd: 24, sg: 3.2 },
  breach: { h: 0.2, sn: 14, R: 0.58, V: 21, up: 0.35, sm: 0.9, du: 1.9, ht: 0.8, ex: 30, gr: 6, gt: 0.3, buo: 1.6, rise: 0.8, dec: [0.13, 0.13], life: 13, cap: 0.9, hd: 17, sg: 2.8 },
  big: { h: 0.32, sn: 40, R: 1.2, V: 38, up: 1.6, sm: 2.8, du: 2.1, ht: 0.55, ex: 50, gr: 9, gt: 0.5, buo: 4.2, rise: 1.1, dec: [0.07, 0.1], life: 20, cap: 0.97, hd: 20, sg: 2.4 },
};
export class Smoke {
  constructor() { kit(); live.owner = this; for (const v of K.vols) { v.on = false; v.ev.length = 0; } live.vols = 0; live.warm = true; this.acc = 0; this.un = []; this.prev = new WeakMap(); }
  // y 는 터진 높이, dir 는 밀려나가는 쪽(문 폭파), tint 는 바닥 먼지 색, wet 이면 먼지가 덜 일어난다
  blast(kind, x, z, o = {}) {
    const D = KINDS[kind]; let v = K.vols.find((q) => q.on && q.h >= D.h && Math.abs(q.cx - x) < N * q.h * 0.25 && Math.abs(q.cz - z) < N * q.h * 0.25 && q.t < q.life - 1), fresh = !v;
    if (!v) v = K.vols.find((q) => !q.on) || this.spare(); if (!v) return null; // 모두 보이는 중이면 빼앗지 않는다(부른 쪽이 가벼운 덩이로 그린다)
    if (fresh) { const s = o.size || 1; v.h = D.h * (0.55 + 0.45 * s); v.cx = x; v.cz = z; v.o.set(x - N * v.h / 2, (o.y ?? 0) > 2 ? o.y - 2 : 0, z - N * v.h / 2); v.clear = true; if (!v.on) live.vols++; v.on = true; v.seed = Math.random() * 9; v.solid = o.solid; v.roof = o.roof; v.mk = 0; v.run = 0; v.ev.length = 0; v.age = 0; v.sm = new V3(0.135, 0.124, 0.113); v.du = new V3(0.4, 0.37, 0.33); this.mask(v); }
    v.D = D; v.t = 0; v.life = D.life * (v.in ? 1.45 : 1); v.sg = D.sg; if (o.tint) v.du.set(...o.tint); if (o.soot) v.sm.set(...o.soot); const wind = o.wind; v.wind = wind || null;
    v.ev.push({ t: 0, D, k: o.size || 1, x, y: Math.max(0.12, o.y ?? 0.25), z, dir: o.dir, gr: (o.y ?? 0.25) > 2 ? 0 : o.wet ? 0.35 : 1, du: o.dust ?? 1, n: 0 }); return v;
  }
  // 빼앗아도 티가 안 나는 상자: 다 옅어졌거나 어느 화면에도 안 잡히는 것 중 가장 먼 것
  spare() { let b = null, bd = -1; for (const q of K.vols) { if (q.life - q.t < 0.35) return q; _b.center.set(q.cx, 1, q.cz); _b.radius = N * q.h * 0.46; let see = false, d = 1e9; for (const e of live.eyes) if (live.n - e.n < 8) { see = see || e.f.intersectsSphere(_b); d = Math.min(d, e.p.distanceTo(_b.center)); } if (!see && d > bd) { bd = d; b = q; } } return b; }
  mask(v) { const d = v.mt.image.data; let inn = 0; for (let j = 0, i = 0; j < N; j++) for (let a = 0; a < N; a++, i += 2) { const x = v.o.x + (a + 0.5) * v.h, z = v.o.z + (j + 0.5) * v.h; d[i] = v.solid && v.solid(x, z) ? 255 : 0; const r = v.roof ? v.roof(x, z) : 0; d[i + 1] = r ? Math.min(255, Math.max(3, Math.round(r / v.h))) : 255; if (a === N / 2 && j === N / 2) inn = r; } v.in = inn > 0; v.mt.needsUpdate = true; }
  // 사람: 연기를 가르고, 보이는 사람의 윤곽은 연기 속에서도 읽힌다
  update(dt, units, drones) {
    if (!live.vols) return; this.acc = Math.min(this.acc + dt, 0.1); let n = Math.floor(this.acc / HZ); this.acc -= n * HZ; const U = this.un; U.length = 0;
    for (const L of [units, drones]) if (L) for (const u of L) { if (U.length >= MAXU) break; const w = L === drones, q = this.prev.get(u) || { x: u.x, z: u.z, vx: 0, vz: 0 }; if (dt > 0) { const f = Math.min(1, dt * 12); q.vx += ((u.x - q.x) / dt - q.vx) * f; q.vz += ((u.z - q.z) / dt - q.vz) * f; if (hyp(q.vx, q.vz) > 9) q.vx = q.vz = 0; } q.x = u.x; q.z = u.z; this.prev.set(u, q); if (u.alive === false || (u.mesh && !u.mesh.visible)) continue; if (!K.vols.some((v) => v.on && Math.abs(u.x - v.cx) < N * v.h / 2 && Math.abs(u.z - v.cz) < N * v.h / 2)) continue; U.push({ x: u.x, y: w ? u.y || 1.5 : 0.9, z: u.z, vx: q.vx, vz: q.vz, w, dn: u.down }); }
    for (const v of K.vols) if (v.on) { v.t += dt; v.age += dt; v.run = Math.min(6, v.run + n); v.lag = this.acc; if (v.t > v.life) { v.on = false; live.vols--; continue; } if ((v.mk += dt) > 0.2) { v.mk = 0; this.mask(v); } }
  }
  clear() { for (const v of K.vols) v.on = false; live.vols = 0; for (const p of [live.pts, live.glow]) if (p) p.geometry.setDrawRange(0, 0); }
  pool(pts, glow) { live.pts = pts; live.glow = glow; }
  light(hem, sun, sp) { SH.uHem.value.copy(hem); SH.uSun.value.copy(sun); if (sp) { SH.uSp.value.set(sp.x, sp.y, sp.z, sp.r); SH.uSd.value.set(sp.dx, sp.dy, sp.dz, 0); SH.uSc.value.setScalar(sp.k); } else SH.uSc.value.setScalar(0); }
}
const pass = (R, m, t) => { K.q.material = m; R.setRenderTarget(t); R.render(K.q, K.cam); };
function simulate(R, v, units) {
  const u = K.u, m = K.m; if (v.clear) { v.clear = false; const c = R.getClearAlpha(); R.getClearColor(_c); R.setClearColor(0, 0); for (const t of [...v.v, ...v.s, v.l]) { R.setRenderTarget(t); R.clear(true, false, false); } R.setClearColor(_c, c); }
  u.tM.value = v.mt; u.uH.value = v.h; u.uSeed.value = v.seed; u.uO.value.set(0, -99, 0); u.uSg.value = v.sg;
  let n = 0; for (const q of units) { const a = u.uU.value[n], b = u.uUv.value[n++]; a.set((q.x - v.o.x) / v.h, (q.y - v.o.y) / v.h, (q.z - v.o.z) / v.h, 0.42); b.set(q.vx, 0, q.vz, q.w ? 0 : 1); } u.uNU.value = n;
  while (v.run-- > 0) {
    const e = v.ev[0], D = v.D, dg = D.dg || 1; u.uT.value = (v.st = (v.st || 0) + HZ); u.uC.value.w = 0; u.uEx.value.x = 0; u.uGr.value = 0; u.uDir.value.w = 0;
    u.uP.value.set(0, 0, D.buo, 0); u.uK2.value.set(v.t < 0.5 ? 1.5 * dg : 0.35, v.t < 0.6 ? 0.28 : 0.1, D.rise, 0); u.uDc.value.set(D.dec[0] * (v.in ? 0.6 : 1), D.dec[1] * (v.in ? 0.6 : 1), D.hd, 0); if (v.wind) u.uWind.value.set(v.wind[0], 0, v.wind[1]); else u.uWind.value.set(0, 0, 0);
    if (e) { const E = e.D, k = e.k; u.uC.value.set((e.x - v.o.x) / v.h, (e.y - v.o.y) / v.h, (e.z - v.o.z) / v.h, 0); u.uO.value.copy(u.uC.value); if (e.n < 3) { u.uC.value.w = E.R * k * (1 + e.n * 0.55) * 1.5; u.uC.value.x += Math.sin(v.seed * 7) * E.R * k * 0.4 / v.h; u.uC.value.z += Math.cos(v.seed * 7) * E.R * k * 0.4 / v.h; u.uP.value.x = E.V * [1, 0.55, 0.25][e.n]; u.uP.value.y = E.up; if (e.dir != null) u.uDir.value.set(Math.sin(e.dir), 0, Math.cos(e.dir), 0.9); }
      if (e.t < 0.07) u.uEx.value.set(E.ex * (1 - e.t / 0.07), E.R * k); if (e.t < E.gt) u.uGr.value = E.gr * e.gr * e.du * (1 - e.t / E.gt); }
    u.tV.value = v.v[0].texture; u.tS.value = v.s[0].texture; pass(R, m.v, K.V); u.tV.value = K.V.texture; u.tP.value = K.P[0].texture; pass(R, m.d, K.P[1]); for (let i = 0; i < 10; i++) { u.tP.value = K.P[1 - (i & 1)].texture; pass(R, m.j, K.P[i & 1]); } u.tP.value = K.P[1].texture; pass(R, m.g, v.v[1]); v.v.reverse();
    u.tV.value = v.v[0].texture; if (e && e.n < e.D.sn) { const f = (1 - e.n / e.D.sn) ** (e.D.fp || 1.5), wb = 0.3 * (1 - (1 - e.n / e.D.sn) ** 1.5) * e.D.R * dg; u.uC.value.x += Math.sin(e.n * 0.7 + v.seed) * wb / v.h; u.uC.value.z += Math.cos(e.n * 0.9 + v.seed * 2) * wb / v.h; u.uC.value.w = e.D.R * e.k * (0.6 + 0.4 * f); u.uQ.value.set(e.D.sm * f, e.D.du * e.du * f * (e.n < 2 || !e.D.sm ? 1 : 0.3), e.n ? 0 : e.D.ht, 0); } else u.uC.value.w = 0; if (e) u.uDir.value.set((e.x - v.o.x) / v.h, (e.z - v.o.z) / v.h, e.D.R * e.k, 0); pass(R, m.s, v.s[1]); v.s.reverse(); live.sim++;
    if (e) { e.n++; e.t += HZ; if (e.t > 0.6) v.ev.shift(); else if (v.ev.length > 1) v.ev.push(v.ev.shift()); }
  } v.run = 0; u.tS.value = v.s[0].texture; pass(R, m.l, v.l);
}
const _c = new THREE.Color(), F = new V3(), _b = new THREE.Sphere(), _m = new THREE.Matrix4();
const look = (cam) => { live.n++; let e = live.eyes.find((q) => q.c === cam); if (!e) { if (live.eyes.length > 3) live.eyes.shift(); live.eyes.push(e = { c: cam, f: new THREE.Frustum(), p: new V3() }); } e.n = live.n; e.p.copy(cam.position); e.f.setFromProjectionMatrix(_m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); };
// post.js 가 장면을 그린 바로 뒤에 부른다. P: 렌더 타깃 묶음, s: 내부 해상도 배율
export function smokePass(R, cam, P, s, q, units) {
  if (!K) return false; const np = live.pts ? live.pts.geometry.drawRange.count : 0, ng = live.glow ? live.glow.geometry.drawRange.count : 0; if (live.vols) look(cam); if (live.warm) { live.warm = false; const v = K.vols[0]; if (!v.on) { Object.assign(v, { on: true, D: KINDS.frag, h: 0.2, t: 0, run: 1, clear: true, seed: 1, sg: 3, cx: 0, cz: 0, in: false, lag: 0, wind: null, sm: new V3(), du: new V3(), ev: [], tmp: true, age: 0, life: 1 }); v.o.set(-6, -99, -6); v.mt.needsUpdate = true; } } else if (!live.vols && !np && !ng) return false;
  const old = R.getRenderTarget(), ac = R.autoClear, sm = R.shadowMap.autoUpdate; R.shadowMap.autoUpdate = false; R.autoClear = false; const U = live.owner ? live.owner.un : [];
  for (const v of K.vols) if (v.on && (v.run > 0 || v.clear)) simulate(R, v, U);
  if (!K.H || K.H.width !== P.w >> 1 || K.H.height !== P.h >> 1) { if (K.H) K.H.dispose(); K.H = mkRT(P.w >> 1, P.h >> 1); near(K.H); }
  const vp = (t) => { t.viewport.set(0, 0, Math.ceil(t.width * s), Math.ceil(t.height * s)); t.scissor.copy(t.viewport); t.scissorTest = s < 1; }, e = cam.projectionMatrix.elements, mu = K.mu; mu.uRes.value.set(1 / P.w, 1 / P.h); mu.uPr.value.set(e[10], e[14]); cam.getWorldDirection(F); mu.uFw.value.copy(F); mu.tD.value = K.pu.tD.value = K.cu.tD.value = P.dt;
  vp(K.H); R.getClearColor(_c); const ca = R.getClearAlpha(); R.setClearColor(0, 0); R.setRenderTarget(K.H); R.clear(true, false, false); R.setClearColor(_c, ca);
  const L = K.vols.filter((v) => v.on).sort((a, b) => b.o.distanceToSquared(cam.position) - a.o.distanceToSquared(cam.position)), g = K.march;
  for (const v of L) { const D = v.D, sz = N * v.h; g.position.copy(v.o); g.scale.set(sz, NY * v.h, sz); g.updateMatrixWorld(true); mu.tV.value = v.v[0].texture; mu.tS.value = v.s[0].texture; mu.tT.value = v.l.texture; mu.uO.value.copy(v.o); mu.uDu.value.copy(v.du); mu.uSm.value.copy(v.sm); mu.uH.value = v.h; mu.uLag.value = v.lag || 0; mu.uT.value = v.age; mu.uSeed.value = v.seed; mu.uSg.value = v.sg; mu.uFi.value = D.ht ? 1 : 0; mu.uSteps.value = q > 1 ? 30 : 16;
    const f = Math.min(1, Math.max(0, (v.t - 0.7) / 1.6)); mu.uCap.value = (D.cap + (Math.min(D.cap, 0.74) - D.cap) * f) * Math.min(1, (v.life - v.t) / 3);
    let n = 0; for (const o of U) if (!o.w) mu.uU.value[n++].set(o.x, o.z, 1 - 0.5 * Math.min(1, v.t / 0.35)); mu.uNU.value = n; R.setRenderTarget(K.H); R.render(K.scene, cam); }
  const dots = (p, mat, t) => { const m = p.material, a = p.parent, vis = p.visible; K.pu.uScale.value = P.h * e[5] * 0.5; lowStep(cam); p.material = mat; p.visible = true; K.ps = K.ps || new THREE.Scene(); K.ps.children[0] = p; p.parent = K.ps; R.setRenderTarget(t); R.render(K.ps, cam); p.parent = a; p.material = m; p.visible = vis; };
  if (np) dots(live.pts, K.pm, K.H);
  K.cu.tH.value = K.H.texture; K.cu.uAo.value = 0; vp(P.Cx); if (np || L.length) pass(R, K.cm, P.Cx); if (ng) dots(live.glow, K.gm, P.Cx); for (const v of L) if (v.tmp) { v.tmp = false; v.on = false; v.clear = true; }
  live.ao = np > 0 || L.length > 0; R.autoClear = ac; R.shadowMap.autoUpdate = sm; R.setRenderTarget(old); return true;
}
// 주변광 그늘이 연기 위에 선으로 비치지 않게 연기만큼 걷어 낸다
export function smokeAO(R, t) { if (!live.ao) return; live.ao = false; K.cu.uAo.value = 1; const ac = R.autoClear; R.autoClear = false; pass(R, K.cm, t); R.autoClear = ac; K.cu.uAo.value = 0; }
share(() => [K && [SH.tN.value, K.march.geometry, K.q.geometry]]); /* 한 번 만들어 계속 쓰는 것(판이 끝나도 풀지 않는다) */
export const smokeHide = (h) => { for (const p of [live.pts, live.glow]) if (p) p.visible = !h; };
