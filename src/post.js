// 후처리: HDR(16bit)+MSAA → 화면공간 주변광 차폐(AO) → 약한 블룸 → ACES 톤매핑·색보정·비네트·필름그레인
import * as THREE from 'three';
import { NV } from './nvg.js';
import { smokePass, smokeAO, smokeHide } from './smoke.js';
export const GFX = { q: +(localStorage.getItem('tier1cqb.gfx') ?? 2), scale: 1, s: 1, flash: +(localStorage.getItem('tier1cqb.flash') ?? 1), shake: +(localStorage.getItem('tier1cqb.shake') ?? 0.6), gore: +(localStorage.getItem('tier1cqb.gore') ?? 1), auto: +(localStorage.getItem('tier1cqb.auto') ?? 1), foe: +(localStorage.getItem('tier1cqb.foe') ?? 1), bri: +(localStorage.getItem('tier1cqb.bri') ?? 1), txt: +(localStorage.getItem('tier1cqb.txt') ?? 1), dnz: +(localStorage.getItem('tier1cqb.dnz') ?? 1) }; export const setView = (k, v) => { GFX[k] = v; localStorage.setItem('tier1cqb.' + k, String(v)); }; export const setFlash = (v) => { GFX.flash = v; localStorage.setItem('tier1cqb.flash', String(v)); }; // s = 동적 해상도(렌더 타깃을 다시 만들지 않고 그리는 영역만 줄인다) // 2 최고 · 1 보통 · 0 성능
export function setGfx(v) { GFX.q = v; GFX.scale = 1; GFX.s = 1; localStorage.setItem('tier1cqb.gfx', String(v)); GFX.changed = true; }
const US = { value: 1 };
export const WAVE = { w: { value: new THREE.Vector4(0.5, 0.5, 0, 0) }, fl: { value: 0 }, t: 9, p: new THREE.Vector3(), a: 0 };
const GR = { s: { value: new THREE.Vector3() }, h: { value: new THREE.Vector3() }, k: { value: new THREE.Vector2() } }, GRADE = { // [그림자 더하기, 밝은 곳 곱하기, 추가 대비, 채도]
  base: [[-.006, .002, .010], [1.025, 1, .965], 0, 1], safehouse: [[-.004, .003, .013], [1.05, 1, .92], .14, 1.02], terminal: [[-.008, .004, .014], [.97, 1.005, 1.03], .16, .92], ward: [[-.008, .008, .008], [.97, 1.03, .985], .14, .9],
  bunker: [[.008, -.001, -.002], [1.05, .985, .92], .2, .95], blackout: [[-.006, .002, .012], [1, 1, 1], .1, 1], field: [[-.005, .001, .011], [1.05, 1, .93], .1, 1.03], outbreak: [[-.006, .001, .014], [1.05, .995, .92], .12, 1.05], device: [[-.010, .005, .016], [.98, 1.005, 1.02], .2, .9] };
export function setGrade(id) { const g = GRADE[id] || GRADE.base; GR.s.value.set(...g[0]); GR.h.value.set(...g[1]); GR.k.value.set(g[2], g[3]); } setGrade();
const wp = new THREE.Vector3();
const wq = new THREE.Vector3(); // R: 공기가 밀려 나가는 끝(m). 화면이 아니라 세상 크기로 퍼진다
const WK = { value: new Float32Array(16).fill(1) }, WD = new Float32Array(16), WT = 0.1; // 방향 열여섯으로 나눠 벽에 막힌 쪽은 일그러지지 않는다. 0.1초 안에 사라진다
export function shock(x, y, z, a, fl, R = 7, ray = null) { WAVE.ray = ray; WAVE.nd = true; WAVE.p.set(x, y, z); WAVE.t = 0; WAVE.a = a; WAVE.R = R; WAVE.fl.value = Math.max(WAVE.fl.value, fl); }
export function shockStep(dt, cam, rdt = dt) { const W = WAVE; W.t += rdt; W.fl.value *= Math.exp(-dt * 21); if (W.fl.value < 0.004) W.fl.value = 0; if (W.t >= WT) { W.w.value.w = 0; return; } const f = W.t / 0.34, q1 = 1 - W.t / WT, rw = W.R * 1.04 * (1 - Math.exp(-3.2 * f)); cam.updateMatrixWorld();
  if (W.nd) { W.nd = false; for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8; wq.set(Math.cos(a), Math.sin(a), 0).applyQuaternion(cam.quaternion); const l = Math.hypot(wq.x, wq.z) || 1; WD[i] = W.ray ? W.ray(W.p.x, W.p.z, wq.x / l, wq.z / l, W.R + 1) : 99; } } for (let i = 0; i < 16; i++) WK.value[i] = Math.min(1, Math.max(0, (WD[i] + 0.5 - rw) / 0.6));
  wq.set(0, rw, 0).applyQuaternion(cam.quaternion).add(W.p).project(cam); wp.copy(W.p).project(cam); const r = 0.01 + Math.abs(wq.y - wp.y) * 0.5; W.w.value.set(wp.x * 0.5 + 0.5, wp.y * 0.5 + 0.5, r, W.a * q1 * q1 * Math.min(1, r * r / 0.04)); } /* 고리가 아직 작을 때는 가운데가 뒤집혀 보이지 않게 약하게 */
const VS = 'varying vec2 vUv; uniform float uS; void main(){ vUv = uv * uS; gl_Position = vec4(position.xy, 0., 1.); }';
const mk = (fs, u, tm) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: Object.assign(u, { uS: US }), depthTest: false, depthWrite: false, toneMapped: !!tm });
const AO = `precision highp float; uniform float uS; varying vec2 vUv; uniform sampler2D tDep; uniform mat4 uPI; uniform vec2 uTx; uniform float uP, uA;
vec3 vp(vec2 uv){ float d = texture2D(tDep, uv).x; vec4 p = uPI * vec4(uv / uS * 2. - 1., d * 2. - 1., 1.); return p.xyz / p.w; }
void main(){ vec3 p = vp(vUv); if (texture2D(tDep, vUv).x >= 1.) { gl_FragColor = vec4(1., 1e3, 0., 1.); return; }
  vec3 r = vp(vUv + vec2(uTx.x, 0.)) - p, l = p - vp(vUv - vec2(uTx.x, 0.)), u = vp(vUv + vec2(0., uTx.y)) - p, b = p - vp(vUv - vec2(0., uTx.y));
  vec3 n = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(u.z) < abs(b.z) ? u : b)); float ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))), s = 0.;
  for (int k = 0; k < 14; k++) { float f = (float(k) + ign) / 14., a = (float(k) + ign) * 2.39996 * 1.7, R = mix(.06, .62, f * f); vec2 o = vec2(cos(a), sin(a) * uA) * R * uP * uS / -p.z; vec3 d = vp(vUv + o) - p; float D = length(d); s += max(0., dot(n, d) / (D + 1e-4) - .08) * (1. - smoothstep(.35, .8, D)); }
  gl_FragColor = vec4(clamp(1. - s / 14. * 2.6, 0., 1.), -p.z, 0., 1.); }`;
const BL = `varying vec2 vUv; uniform sampler2D tA; uniform vec2 uD; void main(){ vec2 c = texture2D(tA, vUv).xy; float s = c.x, w = 1.; for (int i = -3; i <= 3; i++) { if (i == 0) continue; vec2 q = texture2D(tA, vUv + uD * float(i)).xy; float k = exp(-float(i * i) * .16) * step(abs(q.y - c.y), .02 * c.y); s += q.x * k; w += k; } gl_FragColor = vec4(s / w, c.y, 0., 1.); }`;
const PRE = `varying vec2 vUv; uniform sampler2D tA; uniform vec2 uD; vec3 f(vec2 o){ vec3 c = min(texture2D(tA, vUv + o * uD).rgb, vec3(12.)); float l = max(c.r, max(c.g, c.b)); return c * smoothstep(1.1, 3.0, l) / (1. + l * .15); } void main(){ gl_FragColor = vec4((f(vec2(-1.)) + f(vec2(1., -1.)) + f(vec2(-1., 1.)) + f(vec2(1.))) * .25, 1.); }`;
const GA = `varying vec2 vUv; uniform sampler2D tA; uniform vec2 uD; void main(){ vec3 s = texture2D(tA, vUv).rgb * .227; s += (texture2D(tA, vUv + uD * 1.385).rgb + texture2D(tA, vUv - uD * 1.385).rgb) * .316; s += (texture2D(tA, vUv + uD * 3.231).rgb + texture2D(tA, vUv - uD * 3.231).rgb) * .0703; gl_FragColor = vec4(s, 1.); }`;
const OUT = `varying vec2 vUv; uniform sampler2D tC, tAO, tB1, tB2; uniform vec2 uTx; uniform float uT, uAO, uB, uS, uFl, uAr; uniform vec4 uW; uniform float uWk[16]; uniform float uNV, uNG, uBk, uWh; uniform vec3 uGs, uGh; uniform vec2 uGk;
float nh(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main(){ vec2 vUv = vUv; if (uW.w > 0.) { vec2 d = vUv / uS - uW.xy; d.x *= uAr; float l = length(d) + 1e-4, k = (l - uW.z) / .027, aw = mod(atan(d.y, d.x) * 2.546479 + 16., 16.); int iw = int(aw) % 16; float kw = mix(uWk[iw], uWk[(iw + 1) % 16], fract(aw)); d /= l; d.x /= uAr; vUv = clamp(vUv - d * k * exp(-k * k) * uW.w * kw * uS, vec2(0.), vec2(uS) - uTx); } // 충격파: 공기가 밀려 화면이 일그러진다
  vec3 c = min(texture2D(tC, vUv).rgb, vec3(24.)); vec3 nb = (texture2D(tC, vUv + vec2(uTx.x, 0.)).rgb + texture2D(tC, vUv - vec2(uTx.x, 0.)).rgb + texture2D(tC, vUv + vec2(0., uTx.y)).rgb + texture2D(tC, vUv - vec2(0., uTx.y)).rgb) * .25;
  c = max(c + clamp((c - nb) * .35, -.12 * c, .12 * c + .004), 0.); // 약한 선명화
  float ao = mix(1., texture2D(tAO, vUv).x, uAO); float lu = dot(c, vec3(.3, .6, .1)); c *= mix(ao, 1., smoothstep(.8, 2.5, lu) * .7);
  c += (texture2D(tB1, vUv).rgb * .6 + texture2D(tB2, vUv).rgb * .4) * uB;
  c = c * (1. + uFl * 7.) + vec3(1., 1.02, 1.06) * uFl * uFl * 7.;
  if (uNV > .5) { // 영상 증폭관: 근적외선에 민감한 단색, 빛알갱이 잡음, 밝은 빛 주변의 달무리, 벌집 무늬, 네 개로 겹친 원형 시야
    vec2 e = vUv / uS - .5, m = vec2(e.x * uAr, e.y); vec2 a = abs(m); float rd = min(length(m - vec2(a.x > .29 ? sign(m.x) * .44 : sign(m.x) * .14, 0.)), 9.);
    vec3 s = mix(c, nb, smoothstep(.30, .56, rd) * .85); float L = dot(s, vec3(.50, .36, .14)); L += dot(texture2D(tB1, vUv).rgb + texture2D(tB2, vUv).rgb * 2.2, vec3(.33)) * .5;
    vec2 px = floor(gl_FragCoord.xy / max(1., floor(uAr / (uTx.y * 1920.) * 1.2))); float g = pow(L * uNG, .74), n1 = nh(px + fract(uT * 3.17) * 91.), n2 = nh(px * 1.37 + fract(uT * 5.31) * 57.); // 어두울수록 알갱이가 도드라진다
    g += (n1 + n2 - 1.) * (.045 + .34 * sqrt(g + .004)) * .55; g += step(.9997, n1 * (.55 + .45 * n2) + .1) * .5; g = max(g, 0.) + .012;
    vec2 hx = gl_FragCoord.xy * vec2(.27, .155), hf = abs(fract(hx) - .5); g *= 1. - .045 * smoothstep(.36, .5, max(hf.x, hf.y)); g = 1. - exp(-g * 1.15);
    vec3 ph = uWh > .5 ? mix(vec3(.0, .012, .02), mix(vec3(.38, .56, .66), vec3(.93, 1., 1.), g), g) : mix(vec3(.002, .018, .004), mix(vec3(.10, .62, .16), vec3(.74, 1., .62), g * g), g);
    for (int i = 0; i < 4; i++) { vec2 b = vec2(nh(vec2(float(i), 3.)) - .5, nh(vec2(float(i), 8.)) - .5) * vec2(1.3, .8); ph *= 1. - .5 * smoothstep(.0042, .002, length(m - b)); } // 관 속 검은 점
    ph *= mix(.10, 1., 1. - smoothstep(.515, .60, rd)) * (1. - .28 * smoothstep(.2, .55, rd)) * (1. - uBk); gl_FragColor = vec4(ph, 1.); return; }
  c *= 1. - uBk;
  gl_FragColor = vec4(c, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  vec3 q = gl_FragColor.rgb; float l = dot(q, vec3(.299, .587, .114)); q = mix(q, q * q * (3. - 2. * q), .22); // 완만한 S 커브
  q = mix(vec3(l), q, uGk.y); q = mix(q, q * q * (3. - 2. * q), uGk.x); q += uGs * (1. - smoothstep(0., .45, l)); q *= mix(vec3(1.), uGh, smoothstep(.25, .85, l)); // 작전별 색: 그림자 색 · 밝은 곳 색 · 대비 · 채도
  vec2 v = vUv / uS - .5; q *= 1. - dot(v, v) * .42; q += (fract(sin(dot(gl_FragCoord.xy + uT * 61.7, vec2(12.9898, 78.233))) * 43758.5453) - .5) * .014;
  gl_FragColor.rgb = q; }`;
let P = null; const sz = new THREE.Vector2(), white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1), black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); white.needsUpdate = black.needsUpdate = true;
function build(w, h, q) {
  if (P) for (const k in P) P[k] && P[k].dispose && P[k].dispose(); const L = { type: THREE.HalfFloatType, depthBuffer: false }, f = (n) => new THREE.WebGLRenderTarget(Math.max(1, w >> n), Math.max(1, h >> n), L);
  const dt = new THREE.DepthTexture(w, h); dt.type = THREE.UnsignedIntType;
  P = { w, h, q, dt, gt: { v: null }, C: new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: q > 1 ? 4 : 2, depthTexture: dt }), a: f(1), b: f(1), b1: f(2), b1b: f(2), b2: f(3), b2b: f(3) };
  P.mAO = mk(AO, { tDep: { value: dt }, uPI: { value: new THREE.Matrix4() }, uTx: { value: new THREE.Vector2(1 / w, 1 / h) }, uP: { value: 1 }, uA: { value: 1 } });
  P.mBL = mk(BL, { tA: { value: null }, uD: { value: new THREE.Vector2() } }); P.mPR = mk(PRE, { tA: { value: null }, uD: { value: new THREE.Vector2() } }); P.mGA = mk(GA, { tA: { value: null }, uD: { value: new THREE.Vector2() } });
  P.mO = mk(OUT, { tC: { value: P.C.texture }, tAO: { value: P.a.texture }, tB1: { value: P.b1.texture }, tB2: { value: P.b2.texture }, uTx: { value: new THREE.Vector2(1 / w, 1 / h) }, uT: { value: 0 }, uAO: { value: 1 }, uB: { value: 0.16 }, uFl: WAVE.fl, uGs: GR.s, uGh: GR.h, uGk: GR.k, uNV: NV.on, uNG: NV.g, uBk: NV.blk, uWh: NV.white, uAr: { value: w / h }, uW: WAVE.w, uWk: WK }, true);
}
let q = null, cam = null;
// 연기를 얹을 판: 장면 그림(P.C)과 같은 그림을 겹침 없이 바로 그리는 두 번째 틀. 판 청소(mem_free.js)가 P.C 를 풀면 그림이 새로 생기므로 그때 다시 잇는다. 그림은 P.C 의 것이라 이 틀은 스스로 풀지 않는다
function cut2(R, pr) { if (P && P.Cx && pr.has(P.Cx)) { const f = pr.get(P.Cx).__webglFramebuffer; if (f) R.getContext().deleteFramebuffer(f); pr.remove(P.Cx); P.Cx = null; } }
function share2(R, pr) { cut2(R, pr); R.initRenderTarget(P.C); P.Cx = new THREE.WebGLRenderTarget(P.w, P.h, { type: THREE.HalfFloatType, depthBuffer: false }); P.Cx.texture = P.C.texture; P.Cx.dispose = () => {}; R.initRenderTarget(P.Cx); P.gt.v = pr.get(P.C.texture).__webglTexture; }
export function postTarget(renderer) { renderer.getDrawingBufferSize(sz); if (!P || P.w !== sz.x || P.h !== sz.y || P.q !== GFX.q) { cut2(renderer, renderer.properties); build(sz.x, sz.y, GFX.q); } const pr = renderer.properties, t = pr.get(P.C.texture).__webglTexture; if (!t || t !== P.gt.v) share2(renderer, pr); return P.C; } // 예열 때 같은 렌더 타깃으로 셰이더를 컴파일하기 위해 공개
// 드론 영상용: 장면과 주변광 차폐까지만 그리고 마무리(톤·색보정)는 dronecam.js 가 한다
export function postScene(renderer, scene, camera) {
  postTarget(renderer); US.value = GFX.s; if (!q) { q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); q.frustumCulled = false; cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); }
  const s = GFX.s, vp = (t) => { t.viewport.set(0, 0, Math.ceil(t.width * s), Math.ceil(t.height * s)); t.scissor.copy(t.viewport); t.scissorTest = s < 1; }, run = (m, t) => { q.material = m; vp(t); renderer.setRenderTarget(t); renderer.render(q, cam); };
  smokeHide(true); vp(P.C); renderer.setRenderTarget(P.C); renderer.render(scene, camera); smokeHide(false); smokePass(renderer, camera, P, s, GFX.q); if (GFX.q > 1) { P.mAO.uniforms.uPI.value.copy(camera.projectionMatrixInverse); P.mAO.uniforms.uP.value = camera.projectionMatrix.elements[5] * 0.5; run(P.mAO, P.a); P.mBL.uniforms.tA.value = P.a.texture; P.mBL.uniforms.uD.value.set(2 / P.w, 0); run(P.mBL, P.b); P.mBL.uniforms.tA.value = P.b.texture; P.mBL.uniforms.uD.value.set(0, 2 / P.h); run(P.mBL, P.a); smokeAO(renderer, P.a); }
  return { c: P.C.texture, d: P.dt, ao: GFX.q > 1 ? P.a.texture : null, s, w: P.w, h: P.h, inv: camera.projectionMatrixInverse };
}
// 작은 창용: 이미 그려 둔 장면 그림을 본 화면과 같은 색(톤·대비)으로 지금 뷰포트에 붙인다
let mM = null; export function miniMat() {
  if (!mM) { mM = new THREE.ShaderMaterial({ vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: `varying vec2 vUv; uniform sampler2D tC; uniform float uA, uN, uG; uniform vec3 uGs, uGh; uniform vec2 uGk; void main(){ vec3 c = min(texture2D(tC, vUv).rgb, vec3(24.)); if (uN > .5) { float g = 1. - exp(-(pow(dot(c, vec3(.5, .36, .14)) * uG, .74) + .012) * 1.15); gl_FragColor = vec4(mix(vec3(.002, .018, .004), mix(vec3(.10, .62, .16), vec3(.74, 1., .62), g * g), g), uA); return; }
  gl_FragColor = vec4(c, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  vec3 q = gl_FragColor.rgb; float l = dot(q, vec3(.299, .587, .114)); q = mix(q, q * q * (3. - 2. * q), .22); q = mix(vec3(l), q, uGk.y); q = mix(q, q * q * (3. - 2. * q), uGk.x); q += uGs * (1. - smoothstep(0., .45, l)); q *= mix(vec3(1.), uGh, smoothstep(.25, .85, l)); gl_FragColor = vec4(q, uA); }`, uniforms: { tC: { value: null }, uA: { value: 1 }, uN: { value: 0 }, uG: NV.g, uGs: GR.s, uGh: GR.h, uGk: GR.k }, transparent: true, depthTest: false, depthWrite: false }); } return mM;
}
export function miniOut(renderer, tex, a = 1, nv = false) {
  miniMat(); if (!q) { q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); q.frustumCulled = false; cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); } mM.uniforms.tC.value = tex; mM.uniforms.uA.value = a; mM.uniforms.uN.value = nv ? 1 : 0; q.material = mM; renderer.render(q, cam);
}
export function postRender(renderer, scene, camera) {
  if (GFX.q === 0) { renderer.render(scene, camera); return; }
  postTarget(renderer); US.value = GFX.s; if (!q) { q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); q.frustumCulled = false; cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); }
  const s = GFX.s, vp = (t) => { if (t) { t.viewport.set(0, 0, Math.ceil(t.width * s), Math.ceil(t.height * s)); t.scissor.copy(t.viewport); t.scissorTest = s < 1; } }, run = (m, t) => { q.material = m; vp(t); renderer.setRenderTarget(t); renderer.render(q, cam); }, two = (m, a, b, d) => { m.uniforms.tA.value = a; m.uniforms.uD.value.copy(d); run(m, b); };
  smokeHide(true); vp(P.C); renderer.setRenderTarget(P.C); renderer.render(scene, camera); smokeHide(false); smokePass(renderer, camera, P, s, GFX.q); const v = sz;
  if (GFX.q > 1) { P.mAO.uniforms.uPI.value.copy(camera.projectionMatrixInverse); P.mAO.uniforms.uP.value = camera.projectionMatrix.elements[5] * 0.5; run(P.mAO, P.a); two(P.mBL, P.a.texture, P.b, v.set(2 / P.w, 0)); two(P.mBL, P.b.texture, P.a, v.set(0, 2 / P.h)); smokeAO(renderer, P.a); }
  P.mO.uniforms.tAO.value = GFX.q > 1 ? P.a.texture : white;
  two(P.mPR, P.C.texture, P.b1, v.set(1 / P.w, 1 / P.h)); two(P.mGA, P.b1.texture, P.b1b, v.set(4 / P.w, 0)); two(P.mGA, P.b1b.texture, P.b1, v.set(0, 4 / P.h));
  two(P.mGA, P.b1.texture, P.b2b, v.set(8 / P.w, 0)); two(P.mGA, P.b2b.texture, P.b2, v.set(0, 8 / P.h));
  P.mO.uniforms.uT.value = (P.mO.uniforms.uT.value + 0.137) % 7; run(P.mO, null);
}

// GPU 시간을 재서 화면 주사율 안에 들어오도록 해상도를 조금씩 조절한다. 폭발·교전처럼 무거워지는 순간에만 살짝 내려갔다가 바로 돌아온다
const T = { q: [], ms: 0, iv: 16.7, d: [], n: 0 };
export function gpuBegin(r) { const gl = r.getContext(); if (T.x === undefined) T.x = gl.getExtension('EXT_disjoint_timer_query_webgl2') || null; if (!T.x || T.q.length > 5) return; const k = gl.createQuery(); gl.beginQuery(T.x.TIME_ELAPSED_EXT, k); T.cur = k; }
export function gpuEnd(r) { const gl = r.getContext(); if (T.cur) { gl.endQuery(T.x.TIME_ELAPSED_EXT); T.q.push(T.cur); T.cur = null; } while (T.q.length && gl.getQueryParameter(T.q[0], gl.QUERY_RESULT_AVAILABLE)) { const k = T.q.shift(); if (!gl.getParameter(T.x.GPU_DISJOINT_EXT)) { const ms = gl.getQueryParameter(k, gl.QUERY_RESULT) / 1e6; T.ms += (ms - T.ms) * (ms > T.ms ? 0.3 : 0.1); } gl.deleteQuery(k); } }
export function autoRes(dt, ok) {
  if (dt > 0.002 && dt < 0.05) { T.d.push(dt * 1000); if (T.d.length > 90) { const a = [...T.d].sort((x, y) => x - y); T.iv = Math.max(5.5, Math.min(16.9, a[14])); T.d.length = 0; } }
  if (!ok || GFX.q === 0 || !T.x || ++T.n % 6) return; const f = T.ms / T.iv; // 1 = 한 프레임 예산을 다 씀
  if (f > 0.86) GFX.s = Math.max(0.6, GFX.s - Math.min(0.06, (f - 0.82) * 0.12)); else if (f < 0.66 && GFX.s < 1) GFX.s = Math.min(1, GFX.s + 0.012);
}
export const gpuStat = T;
