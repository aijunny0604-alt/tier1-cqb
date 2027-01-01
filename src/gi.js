// 실시간 2D 레이트레이싱 조명: 벽·닫힌 문이 빛을 실제로 막고, 열린 문으로 빛이 새며, 벽에 튕긴 간접광이 번진다
// 정적 전등(문이 움직일 때만 재계산) + 동적 광원(총구 화염·폭발·대원 라이트, 매 프레임) + 간접광(시간 누적)
import * as THREE from 'three';
const MAXS = 88, MAXD = 18, MAXB = 10;
export const GIU = { tSV: { value: null }, uSV: { value: 0 }, tGD: { value: null }, tGI: { value: null }, uGS: { value: new THREE.Vector4(1, 1, 0, 0) }, uYN: { value: 0 }, uYL: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) }, uYD: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) }, uYC: { value: Array.from({ length: 8 }, () => new THREE.Vector3()) } }; // xy=1/맵크기, z=켜짐
// 건물 바깥 전등: 위치·반경(uYL), 방향·원뿔(uYD, w<-1.5 이면 사방), 색(uYC)
export function yardLights(L) { GIU.uYN.value = Math.min(8, L.length); L.slice(0, 8).forEach((l, i) => { GIU.uYL.value[i].set(l.x, l.h, l.z, l.r); GIU.uYC.value[i].set(l.c.r, l.c.g, l.c.b); if (l.d) GIU.uYD.value[i].set(l.d[0], l.d[1], l.d[2], l.cos); else GIU.uYD.value[i].set(0, 0, 0, -2); }); }
const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const TRACE = `precision highp float; varying vec2 vUv; uniform sampler2D tOcc; uniform vec2 uWH;
float occ(ivec2 c){ if (c.x < 0 || c.y < 0 || c.x >= int(uWH.x) || c.y >= int(uWH.y)) return 1.; return texelFetch(tOcc, c, 0).r; }
float vis(vec2 a, vec2 b){ // 격자 DDA: a→b 사이 벽을 정확히 따라간다
  vec2 d = b - a; float L = length(d); if (L < 1e-4) return 1.; d /= L; vec2 ad = max(abs(d), vec2(1e-5)); ivec2 c = ivec2(floor(a)), st = ivec2(sign(d)); vec2 t = (mix(fract(a), 1. - fract(a), step(0., d))) / ad, dt = 1. / ad; float v = 1.;
  for (int i = 0; i < 40; i++) { if (min(t.x, t.y) >= L) break; if (t.x < t.y) { t.x += dt.x; c.x += st.x; } else { t.y += dt.y; c.y += st.y; } v *= 1. - occ(c); if (v < 0.02) return 0.; } return v; }`;
const FS_STATIC = TRACE + `uniform sampler2D tDK; uniform vec4 uL[${MAXS}]; uniform vec3 uC[${MAXS}]; uniform int uN;
void main(){ vec2 p = vUv * uWH; vec3 E = vec3(0.); if (occ(ivec2(floor(p))) < .5) for (int i = 0; i < ${MAXS}; i++) { if (i >= uN) break; vec2 q = uL[i].xy; float h = uL[i].z, d = distance(p, q); if (d > uL[i].w) continue;
  float s = 0.; for (int k = 0; k < 8; k++) { float a = float(k) * 2.39996, r = .42 * sqrt((float(k) + .5) / 8.); s += vis(p, q + r * vec2(cos(a), sin(a))); }
  float w = 1. - smoothstep(uL[i].w * .6, uL[i].w, d); E += uC[i] * (s / 8.) * w * h * h * h / pow(h * h + d * d, 1.5); } gl_FragColor = vec4(E, texture2D(tDK, vUv).r); }`; // 투명 값 자리에는 등이 꺼진 방의 바탕 밝기를 담는다
const FS_DYN = TRACE + `uniform sampler2D tS; uniform vec4 uL[${MAXD}]; uniform vec4 uD[${MAXD}]; uniform vec3 uC[${MAXD}]; uniform int uN; uniform vec3 uB[${MAXB}]; uniform int uNB;
float body(vec2 p, vec2 q){ // 섬광 앞을 막은 사람의 그림자
  vec2 v = p - q; float L = length(v), s = 1.; v /= max(L, 1e-3); for (int i = 0; i < ${MAXB}; i++) { if (i >= uNB) break; vec2 b = uB[i].xy - q; float t = dot(b, v), r = uB[i].z; if (t < .15 || t > L - r * 1.5) continue; float o = abs(b.x * v.y - b.y * v.x), w = .03 + .05 * (L - t); s *= mix(1., smoothstep(r - w, r + w, o), .85); } return s; }
void main(){ vec2 p = vUv * uWH; vec4 E0 = texture2D(tS, vUv); vec3 E = E0.rgb; if (occ(ivec2(floor(p))) < .5) for (int i = 0; i < ${MAXD}; i++) { if (i >= uN) break; vec2 q = uL[i].xy, v = p - q; float d = length(v), h = uL[i].z; if (d > uL[i].w) continue;
  float c = 1.; if (uD[i].z > 0.) { c = smoothstep(uD[i].z, uD[i].w, dot(v / max(d, 1e-3), uD[i].xy)) * smoothstep(.25, 1.1, d); if (c <= 0.) continue; }
  vec2 n = vec2(-v.y, v.x) / max(d, 1e-3) * .1; float s = (vis(p, q) + vis(p, q + n) + vis(p, q - n)) / 3.; if (uD[i].w < 0. && s > 0.) s *= body(p, q);
  E += uC[i] * s * c * (1. - smoothstep(uL[i].w * .5, uL[i].w, d)) * h * h / (h * h + d * d); } gl_FragColor = vec4(E, E0.a); }`;
const FS_BOUNCE = TRACE + `uniform sampler2D tD, tP, tAlb; uniform float uT, uK;
float h(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
void main(){ vec2 p = vUv * uWH; vec3 E = vec3(0.); vec3 prev = texture2D(tP, vUv).rgb; if (occ(ivec2(floor(p))) > .5) { gl_FragColor = vec4(0.); return; }
  float a0 = (h(gl_FragCoord.xy + uT * 5.588) + uT * .618) * 6.28318;
  for (int k = 0; k < 8; k++) { float a = a0 + float(k) * .785398; vec2 d = vec2(cos(a), sin(a)); // 한 칸씩 전진하며 벽에 닿기 직전의 빛을 모은다
    vec2 ad = max(abs(d), vec2(1e-5)), t = mix(fract(p), 1. - fract(p), step(0., d)) / ad, dt = 1. / ad; ivec2 c = ivec2(floor(p)), st = ivec2(sign(d)); float L = 12.; bool hit = false;
    for (int i = 0; i < 18; i++) { float m = min(t.x, t.y); if (m > 12.) break; if (t.x < t.y) { t.x += dt.x; c.x += st.x; } else { t.y += dt.y; c.y += st.y; } if (occ(c) > .5) { L = m; hit = true; break; } }
    vec2 e = (p + d * max(L - .12, 0.)) / uWH, f = (p + d * L * fract(a * 3.7)) / uWH; vec3 alb = texelFetch(tAlb, c, 0).rgb;
    if (hit) E += (texture2D(tD, e).rgb + texture2D(tP, e).rgb) * alb * .75; E += (texture2D(tD, f).rgb + texture2D(tP, f).rgb * .6) * vec3(.36, .33, .3) * .55; }
  gl_FragColor = vec4(mix(prev, E / 8., uK), 1.); }`;

// 모든 표준 재질에 조명맵을 연결한다 (재질마다 따로 설정하지 않아도 되도록 프로토타입에 건다)
export function injectGI(sh) {
  Object.assign(sh.uniforms, GIU);
  sh.vertexShader = sh.vertexShader.replace('void main() {', 'varying vec3 vGiW;\nvoid main() {').replace('#include <project_vertex>', `#include <project_vertex>
  { vec4 gw = vec4(transformed, 1.0);
    #ifdef USE_INSTANCING
    gw = instanceMatrix * gw;
    #endif
    vGiW = (modelMatrix * gw).xyz; }`);
  sh.fragmentShader = sh.fragmentShader.replace('void main() {', 'varying vec3 vGiW; uniform sampler2D tGD, tGI, tSV; uniform float uSV; uniform vec4 uGS; uniform int uYN; uniform vec4 uYL[8], uYD[8]; uniform vec3 uYC[8];\nvoid main() {').replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
  if (uGS.z > 0.0) {
    vec3 wn = inverseTransformDirection(normal, viewMatrix), gn = inverseTransformDirection(nonPerturbedNormal, viewMatrix); vec2 hv = gn.xz; float hl = length(hv); vec2 gp = vGiW.xz + (hl > 0.3 ? hv / hl * 0.16 : vec2(0.0));
    vec4 g4 = texture2D(tGD, gp * uGS.xy); vec3 gd = g4.rgb; reflectedLight.directDiffuse *= g4.a; reflectedLight.indirectDiffuse *= g4.a; reflectedLight.directSpecular *= g4.a; reflectedLight.indirectSpecular *= g4.a; // 등이 꺼진 방은 하늘빛도 낮춘다(라이트와 섬광은 그대로 비춘다)
    vec3 gi = texture2D(tGI, gp * uGS.xy).rgb; const vec3 lw = vec3(0.3, 0.6, 0.1);
    vec2 e = vec2(0.4, 0.0); float gx = dot(texture2D(tGD, (gp + e.xy) * uGS.xy).rgb - texture2D(tGD, (gp - e.xy) * uGS.xy).rgb, lw), gz = dot(texture2D(tGD, (gp + e.yx) * uGS.xy).rgb - texture2D(tGD, (gp - e.yx) * uGS.xy).rgb, lw);
    vec2 g = vec2(gx, gz) / (0.8 * dot(gd, lw) + 0.02) * 2.2; g *= min(1.0, 2.0 / max(length(g), 1e-3)); vec3 Lw = normalize(vec3(g.x, 1.0, g.y)), Lv = normalize((viewMatrix * vec4(Lw, 0.0)).xyz); // 밝기 기울기 → 빛이 오는 방향
    float nl = dot(wn, Lw), wrapD = max(0.0, (nl + 0.25) / 1.25) / max(Lw.y, 0.45); vec3 ir = gd * wrapD;
    reflectedLight.directDiffuse += ir * material.diffuseColor + gi * (0.72 + 0.28 * wn.y) * material.diffuseColor;
    vec2 yq = gp * uGS.xy; if (uYN > 0 && (yq.x < 0. || yq.y < 0. || yq.x > 1. || yq.y > 1.)) for (int i = 0; i < 8; i++) { if (i >= uYN) break; vec3 yl = uYL[i].xyz - vGiW; float yd = length(yl), yr = uYL[i].w; if (yd > yr) continue; yl /= yd; float ya = 1. - yd / yr; ya *= ya * 1.6 / (1. + .03 * yd * yd); if (uYD[i].w > -1.5) ya *= smoothstep(uYD[i].w, mix(uYD[i].w, 1., .6), dot(-yl, uYD[i].xyz));
      vec3 yc = uYC[i] * ya * max(dot(wn, yl), 0.); reflectedLight.directDiffuse += yc * material.diffuseColor; reflectedLight.directSpecular += min(yc * BRDF_GGX(normalize((viewMatrix * vec4(yl, 0.)).xyz), normalize(vViewPosition), normal, material) * .55, vec3(.6)); }
    reflectedLight.directSpecular += min(gd * max(nl, 0.0) * BRDF_GGX(Lv, normalize(vViewPosition), normal, material) * 1.6, vec3(1.5));
    if (uSV > 0.5 && yq.x > 0. && yq.y > 0. && yq.x < 1. && yq.y < 1.) { float sv = texture2D(tSV, yq).r; sv = mix(.26, 1., sv); reflectedLight.directDiffuse *= sv; reflectedLight.indirectDiffuse *= sv; reflectedLight.directSpecular *= sv; reflectedLight.indirectSpecular *= sv; } } // 아직 확인하지 않은 구석은 어둡게 (sight.js)`);
}
THREE.MeshStandardMaterial.prototype.onBeforeCompile = injectGI;

let q = null, cam = null, M = {}, R = null; const mk = (fs, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false });
const rt = (w, h) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
const arr = (n, T) => Array.from({ length: n }, () => new T());
export function giStart(G, lamps, wallCol) { // lamps: {x,z,h,r,c:Color(세기 곱)}
  giStop(); const { W, H } = G, occ = new Uint8Array(W * H * 4), alb = new Uint8Array(W * H * 4);
  for (let i = 0; i < W * H; i++) { occ[i * 4] = G.t[i] === 1 ? 255 : 0; const c = wallCol[i] || [150, 145, 138]; alb.set([c[0], c[1], c[2], 255], i * 4); }
  const T = (d) => { const t = new THREE.DataTexture(d, W, H); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; };
  const s = Math.min(8, 1024 / Math.max(W, H)), w = Math.round(W * s), h = Math.round(H * s), occT = T(occ), uWH = { value: new THREE.Vector2(W, H) }, base = { tOcc: { value: occT }, uWH };
  R = { G, occ, occT, albT: T(alb), lamps, S: rt(w, h), D: rt(w, h), I: [rt(w >> 1, h >> 1), rt(w >> 1, h >> 1)], k: 0, dirty: true, t: 0, warm: 40, dyn: [], sw: G.doors.map(() => -1) };
  if (!q) { q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); q.frustumCulled = false; cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); }
  R.dk = new THREE.DataTexture(new Uint8Array([255]), 1, 1, THREE.RedFormat); R.dk.needsUpdate = true; M.s = mk(FS_STATIC, { ...base, tDK: { value: R.dk }, uL: { value: arr(MAXS, THREE.Vector4) }, uC: { value: arr(MAXS, THREE.Vector3) }, uN: { value: Math.min(MAXS, lamps.length) } });
  lamps.slice(0, MAXS).forEach((l, i) => { M.s.uniforms.uL.value[i].set(l.x, l.z, l.h, l.r); M.s.uniforms.uC.value[i].set(l.c.r, l.c.g, l.c.b); });
  M.d = mk(FS_DYN, { ...base, tS: { value: R.S.texture }, uL: { value: arr(MAXD, THREE.Vector4) }, uD: { value: arr(MAXD, THREE.Vector4) }, uC: { value: arr(MAXD, THREE.Vector3) }, uN: { value: 0 }, uB: { value: arr(MAXB, THREE.Vector3) }, uNB: { value: 0 } });
  M.b = mk(FS_BOUNCE, { ...base, tD: { value: R.D.texture }, tP: { value: null }, tAlb: { value: R.albT }, uT: { value: 0 }, uK: { value: 0.1 } });
  GIU.tGD.value = R.D.texture; GIU.tGI.value = R.I[0].texture; GIU.uGS.value.set(1 / W, 1 / H, 1, 0);
}
// 조명 계산용 셰이더를 미리 만들게 맡기고 그 목록을 돌려준다(entry.js 가 다 될 때까지 기다린다)
export function giDim(i, k) { if (!R || !M.s || i >= MAXS || !R.lamps[i]) return; const c = R.lamps[i].c; M.s.uniforms.uC.value[i].set(c.r * k, c.g * k, c.b * k); R.dirty = true; } // 폭발에 전등이 잠깐 깜빡인다
export function giLamp(i, on) { if (!R || !M.s || i >= MAXS || on) return; M.s.uniforms.uC.value[i].set(0, 0, 0); R.dirty = true; } // 전등이 깨지면 그 자리가 실제로 어두워진다
// 방마다의 바탕 밝기(칸을 셋으로 나눈 그림). 전등이 깨질 때만 새로 올린다
export function giDark(d, w, h) { if (!R || !M.s) return; if (R.dk.image.width !== w) { R.dk.dispose(); R.dk = new THREE.DataTexture(d, w, h, THREE.RedFormat); R.dk.minFilter = R.dk.magFilter = THREE.LinearFilter; M.s.uniforms.tDK.value = R.dk; } R.dk.needsUpdate = true; R.dirty = true; }
export function giCompile(renderer) { if (!R) return []; const old = renderer.getRenderTarget(); const L = [[M.s, R.S], [M.d, R.D], [M.b, R.I[0]]].map(([m, t]) => { q.material = m; renderer.setRenderTarget(t); renderer.compile(q, cam); return renderer.properties.get(m).currentProgram; }); renderer.setRenderTarget(old); return L; }
export function giStop() { GIU.uGS.value.z = 0; GIU.uSV.value = 0; GIU.uYN.value = 0; if (!R) return; for (const x of [R.S, R.D, ...R.I, R.occT, R.albT, R.dk]) x.dispose(); for (const k in M) M[k].dispose(); R = null; }
// dyn: [{x,z,h,r,c:[r,g,b], dx,dz,c0,c1}]  c0/c1 = 원뿔 바깥/안쪽 코사인 (없으면 점광원)
export function giUpdate(renderer, dyn, bodies = [], fast = 0) { // l.body = 사람 그림자를 만드는 섬광, fast = 간접광이 바로 따라오게(0~1)
  if (!R) return; const run = (m, t) => { q.material = m; renderer.setRenderTarget(t); renderer.render(q, cam); }, old = renderer.getRenderTarget(), sh = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false;
  R.G.doors.forEach((d, i) => { const v = d.gone ? 1 : d.swing || 0; if (Math.abs(v - R.sw[i]) > 0.02 || (v !== R.sw[i] && (v === 0 || v === 1))) { R.sw[i] = v; R.occ[(d.x + d.z * R.G.W) * 4] = Math.round(255 * (1 - v)); R.occT.needsUpdate = true; R.dirty = true; } });
  if (R.dirty) { run(M.s, R.S); R.dirty = false; }
  const u = M.d.uniforms, n = u.uN.value = Math.min(MAXD, dyn.length); for (let i = 0; i < n; i++) { const l = dyn[i]; u.uL.value[i].set(l.x, l.z, l.h, l.r); u.uC.value[i].set(l.c[0], l.c[1], l.c[2]); if (l.c1) u.uD.value[i].set(l.dx, l.dz, l.c0, l.c1); else u.uD.value[i].set(0, 0, 0, l.body ? -1 : 0); }
  const nb = u.uNB.value = Math.min(MAXB, bodies.length); for (let i = 0; i < nb; i++) u.uB.value[i].set(bodies[i].x, bodies[i].z, 0.2);
  run(M.d, R.D);
  for (let i = R.warm > 0 ? 30 : 1; i > 0; i--) { M.b.uniforms.tP.value = R.I[R.k].texture; M.b.uniforms.uT.value = (R.t = (R.t + 1) % 997); M.b.uniforms.uK.value = R.warm > 0 ? 0.25 : 0.09 + 0.3 * fast; R.k ^= 1; run(M.b, R.I[R.k]); } R.warm = 0;
  GIU.tGI.value = R.I[R.k].texture; renderer.setRenderTarget(old); renderer.shadowMap.autoUpdate = sh;
}
