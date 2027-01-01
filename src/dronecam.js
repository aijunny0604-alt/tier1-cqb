// 드론 영상: 기체 상태를 받아 실제 조종 화면처럼 그린다. 전체 화면과 작은 창(렌더 타깃)이 같은 코드를 쓴다.
//   자폭 드론 fpv   = 아날로그 고글 영상(4:3, 480줄, 통 모양 휨, 색 번짐, 줄 흔들림, 글자도 신호와 함께 찢어진다)
//   정찰 드론 scout = 디지털 짐벌 영상(16:9, 신호가 약하면 네모 조각으로 깨진다, 열화상)
//   정찰 로봇 rover = 바닥 높이 넓은 디지털 영상(어두우면 적외선 흑백)
// 쓰는 법: const f = new Feed('fpv'); f.aim(camera, zoom); 전체 화면은 f.draw(R, postScene(R, scene, camera), 상태, null, w, h), 작은 창은 f.pip(R, scene, camera, 상태, target, w, h)
import * as THREE from 'three';
const PI = Math.PI, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), tan = Math.tan, pad = (n) => String(n | 0).padStart(2, '0');
// asp 영상 비율, h 가로 반각(라디안), hw·hh 장면을 그려 두는 넓이(중심 투영 기준), cut 렌즈 끝(이보다 바깥은 검다)
const LENS = { fpv: { asp: 4 / 3, h: 1.047, hw: 2.2, hh: 1.65, cut: 1.225, near: 0.045 }, rover: { asp: 16 / 9, h: 0.873, hw: 1.38, hh: 0.776, cut: 2, near: 0.03 }, scout: { asp: 16 / 9, h: 0, hw: 0.985, hh: 0.554, cut: 9, near: 0.05 }, dog: { asp: 16 / 9, h: 0.8, hw: 1.25, hh: 0.703, cut: 2, near: 0.03 }, ugv: { asp: 16 / 9, h: 0, hw: 0.92, hh: 0.5175, cut: 9, near: 0.05 } };
export const aspectOf = (k) => LENS[k].asp;
export const fit = (k, w, h) => { const a = LENS[k].asp, W = Math.min(w, Math.round(h * a)), H = Math.min(h, Math.round(w / a)); return { x: (w - W) >> 1, y: (h - H) >> 1, w: W, h: H }; }; // 창 안에 영상을 비율대로 앉힌다
export function lensOut(k, x, y) { const L = LENS[k]; if (!L.h) return [x, y]; const a = x * L.hw, b = y * L.hh, R = Math.hypot(a, b); if (R < 1e-5) return [0, 0]; const r = Math.atan(R) / L.h / R; return [a * r, b * r * L.asp]; } // 중심 투영 좌표(-1~1) → 화면에 보이는 좌표(-1~1)

// ───────── 셰이더 ─────────
const VS = 'varying vec2 vP; void main(){ vP = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const HEAD = `precision highp float; varying vec2 vP; uniform sampler2D tC, tAO, tE, tO, tD, tH, tHD; uniform vec2 uRes, uTx, uHW; uniform float uS, uT, uW, uN, uAsp, uH, uCut, uVib, uThr, uEnd, uGain, uJ, uIR, uTh, uOs, uZm; uniform mat4 uPI;
float h1(float n){ return fract(sin(n * 12.9898) * 43758.5453); } float h2(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vn(float x){ float i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(h1(i), h1(i + 1.), f); }
vec3 lens(vec2 p){ if (uH <= 0.) return vec3(p, 1.); vec2 v = p * 2. - 1.; v.y /= uAsp; float r = length(v) + 1e-5, t = r * uH; vec2 q = v / r * tan(min(t, 1.4)) / uHW; return vec3(q * .5 + .5, 1. - smoothstep(uCut - .09, uCut, t)); }
vec3 tx(vec2 u){ vec2 q = clamp(u, vec2(0.), vec2(1.) - uTx) * uS; return min(texture2D(tC, q).rgb, vec3(16.)) * mix(1., texture2D(tAO, q).x, .8); }
float dep(vec2 u){ float d = texture2D(tD, clamp(u, 0., 1.) * uS).x; vec4 p = uPI * vec4(0., 0., d * 2. - 1., 1.); return d >= 1. ? 1e3 : -p.z / p.w; }
float L3(vec3 c){ return dot(c, vec3(.299, .587, .114)); }
float knee(float v, float a, float b){ return v > a ? (a + b * log(1. + (v - a) / b)) / v : 1.; }
vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, 1e-5), vec3(1. / 2.4)) - .055, step(.0031308, c)); }
`;
const FPV = HEAD + `float EX;
vec3 cam(vec2 p){ vec3 l = lens(p); vec3 c = tx(l.xy) * EX * l.z; float v = L3(c); c *= knee(v, .6, .34); c = 1. - exp(-c * 1.5); c = mix(vec3(L3(c)), c, 1.12); return srgb(clamp(c, 0., 1.)); } // 작은 감지기: 밝은 곳이 쉽게 날아가고 색이 진하다
vec3 yiq(vec3 c){ return vec3(L3(c), dot(c, vec3(.596, -.274, -.322)), dot(c, vec3(.211, -.523, .312))); }
void main(){
  EX = texture2D(tE, vec2(.5)).x; float t = floor(uT * 60.), w = uW, wb = w * w, ln = vP.y * uN, li = floor(ln), y = (li + smoothstep(.15, .85, fract(ln))) / uN, top = 1. - y;
  float px = 1. / (uN * .98); // 아날로그가 나를 수 있는 가로 한 점
  // 줄마다 시작점이 어긋난다: 잔떨림 + 띠로 찢김 + 위쪽 휘어짐 + 모터 떨림(한 줄씩 읽는 감지기)
  float sh = (h2(vec2(li, t)) - .5) * (.0009 + .0085 * wb + .016 * uJ), bn = vn(y * 9. + floor(uT * 11.) * 3.7), bt = smoothstep(1.2 - .5 * w - .4 * uJ, 1.28 - .1 * w, bn + .25 * vn(li * .5 + t));
  sh += bt * (vn(li * .045 + t * 3.) - .35) * (.05 + .22 * w + .15 * uJ); sh += exp(-top * 26.) * (.002 + .06 * wb) * sin(uT * 5. + top * 40.); sh += (sin(y * 21. + uT * 97.) * .5 + sin(y * 47. - uT * 61.) * .35) * uVib * .0016;
  vec2 p = vec2(vP.x + sh, y); float bl = step(0., p.x) * step(p.x, 1.); p.x = fract(p.x); if (uEnd > 0. && uEnd < 1.) { float q = step(.5, vn(y * 7. + 4.)); p.x = fract(p.x + q * (vn(floor(y * 34.)) - .5) * .5 * uEnd); }
  vec2 lc = lens(p).xy; float nd = 1. - smoothstep(.10, .34, dep(lc)), sp = 1. + nd * 1.8; // 렌즈 바로 앞(날개·탄두)은 초점이 나간다
  vec3 c0 = cam(p), a1 = cam(p + vec2(px * sp, 0.)), a2 = cam(p - vec2(px * sp, 0.)), b1 = cam(p + vec2(0., sp / uN)), b2 = cam(p - vec2(0., sp / uN)), f1 = cam(p - vec2(px * 5., 0.)), f2 = cam(p - vec2(px * 10., 0.)), f3 = cam(p + vec2(px * 3., 0.)), g2 = cam(p + vec2(px * 2.4 * sp, 0.));
  float Yb = L3(a1 + a2 + b1 + b2) * .25, Y = mix(L3(c0) * .36 + L3(a1 + a2) * .32, Yb, nd * .7), dt = clamp(L3(c0) - (L3(a1 + a2) * .3 + L3(g2 + f1) * .2), -.22, .22);
  Y += clamp((L3(c0) * .5 + L3(a1 + a2) * .25 - Yb * .55 - L3(g2 + f1) * .225) * 1.55 + dt * .3, -.15, .17) * (1. - nd); // 고글 카메라 특유의 과한 선명화: 경계에 흰 테와 검은 테
  vec3 C = yiq((c0 + a2 + f1 * 1.3 + f2 + f3) / 5.3); vec2 iq = C.yz * 1.12; float ph = p.x * uN * 2.96 + li * 3.14159 + t * 3.14159; iq += dt * vec2(sin(ph), cos(ph)) * .34; // 색은 넓게 번지고 오른쪽으로 밀린다, 잔무늬에는 무지개가 낀다
  float low = clamp((EX - 3.) / 14., 0., 1.); iq *= 1. - low * .7;
  vec4 o = texture2D(tO, vec2(p.x, p.y)) * uOs; Y = mix(Y, o.r * .98, o.a); iq = iq * (1. - o.a) + vec2(.596 * o.r - .274 * o.g - .322 * o.b, .211 * o.r - .523 * o.g + .312 * o.b) * step(.12, o.r - o.b) * o.a; // 글자는 드론에서 얹혀 영상과 함께 날아온다
  float kl = smoothstep(.42, .8, w + (h2(vec2(floor(li / 5.), floor(uT * 9.))) - .5) * .5); iq *= 1. - kl; iq = mix(iq, iq.yx * vec2(1., -1.), bt * w); // 약해지면 색이 먼저 빠진다
  float nx = p.x * uN * .86, n0 = mix(h2(vec2(floor(nx), li + t * 7.)), h2(vec2(floor(nx) + 1., li + t * 7.)), fract(nx)) - .5, n1 = h2(vec2(floor(p.x * uN * .22), li * 1.7 + t * 3.)) - .5;
  Y += n0 * (.052 + .17 * low * (1. - Y * .6) + .5 * wb + .25 * uJ) * uGain + n1 * (.012 + .16 * wb) * uGain; iq += vec2(n1, h2(vec2(floor(p.x * uN * .16), li + t * 5.)) - .5) * (.03 + .09 * low + .16 * w * (1. - kl)) * uGain;
  float ce = p.x * 9. + h1(li + t * 1.3) * 9., ci = floor(ce), cr = h2(vec2(ci + li * 13., t)); if (cr > 1. - (.0012 + .16 * wb * w + .05 * uJ) * uGain) { float s = step(.4, h1(cr * 991.)) * 2. - 1.; Y += s * exp(-fract(ce) * (10. + 24. * h1(cr * 77.))) * .75; } // 신호가 튀는 짧은 꼬리 줄
  Y += (vn(y * 2.6 - uT * .7) - .5) * (.014 + .12 * wb); Y += step(.9965, h2(vec2(li, t * 1.9))) * (.02 + .07 * uThr) * uGain * step(.3, vn(p.x * 5. + li)); // 전원 잡음 줄
  Y = mix(Y, .4 + n0 * .3, wb * .42 + bt * w * .3); Y *= mix(.25, 1., bl);
  if (uEnd >= 1.) { float s = h2(vec2(floor(nx * .8), li * 1.3 + t * 11.)); s = mix(s, h2(vec2(floor(nx * .3), li + t)), .35); Y = (.06 + .5 * s * s) * (.8 + .3 * vn(y * 3. - uT * 6.)); iq = vec2(0.); if (uEnd >= 2.) Y = .015 + s * .02; }
  Y = .028 + Y * .955; vec3 c = vec3(Y + .956 * iq.x + .621 * iq.y, Y - .272 * iq.x - .647 * iq.y, Y - 1.106 * iq.x + 1.703 * iq.y);
  c *= 1. - .10 * (1. - smoothstep(.0, .5, abs(fract(ln) - .5) * 2.)) * step(1.7, uRes.y / uN); vec2 e = vP * 2. - 1.; c *= 1. - .22 * pow(dot(e, e) * .5, 2.);
  vec2 k = (1. - abs(e)) * vec2(uAsp, 1.), cr2 = max(.055 - k, 0.); c *= smoothstep(.0, .012, .055 - length(cr2)) * smoothstep(0., .008, min(k.x, k.y)); // 고글 안 화면의 둥근 모서리
  gl_FragColor = vec4(clamp(c, 0., 1.), 1.); }`;
const DIG = HEAD + `
vec3 film(vec3 x){ x *= .9; return clamp((x * (2.35 * x + .12)) / (x * (2.25 * x + .72) + .16), 0., 1.); }
void main(){
  float EX = texture2D(tE, vec2(.5)).x, w = uW, t = floor(uT * 30.); vec2 p = vP; float bk = 0.;
  { vec2 g = vec2(60., 34.), b = floor(p * g), big = floor(p * g / vec2(6., 2.)); float s = floor(uT * 5.), r = h2(big + s * 17.), th = smoothstep(.28, 1., w + uJ * .6); if (uEnd > 0.) th = max(th, uEnd); if (r < th * .6) { bk = 1.; vec2 c = (b + .5) / g; p = mix(p, c + (fract(p * g) - .5) / g * .28, .82); p.x += (h2(big + s) - .5) * .16 * th; } else if (r < th * 1.2) { bk = .5; vec2 q = g * 3.; p = (floor(p * q) + .5) / q; } }
  vec3 l = lens(p); vec2 u = l.xy, d = uTx * (K_ROV > 0 ? 1.5 : 1.); vec3 c = tx(u), s4 = tx(u + vec2(d.x, 0.)) + tx(u - vec2(d.x, 0.)) + tx(u + vec2(0., d.y)) + tx(u - vec2(0., d.y)); vec3 bl = s4 * .25;
  float z = dep(u), low = K_ROV > 0 ? clamp((EX - 3.) / 16., 0., 1.) : clamp((EX - 1.2) / 6., 0., 1.); vec2 e = vP * 2. - 1.; vec3 o;
  if (K_ROV > 0) { c = mix(c, bl, .6); vec3 q = c * EX; float r = length(e * vec2(1., .7)); float ir = 1. / (1. + z * z * .09) * exp(-r * r * 1.1); // 적외선 등: 가까운 가운데가 밝고 멀리는 어둠에 잠긴다
    float g = L3(q); g = mix(g, dot(q, vec3(.5, .35, .15)) * (.30 + 2.6 * ir) + ir * .05, uIR); vec3 k = film(mix(mix(vec3(g), q, .72), vec3(g), uIR)); o = srgb(k); float cs = L3(srgb(film(vec3(L3(mix(tx(u), bl, 0.) - bl) * EX + .18)))) - L3(srgb(film(vec3(.18)))); o += clamp(cs * .8, -.06, .06); o = mix(o, vec3(L3(o)) * vec3(.93, 1., .97), uIR);
    float a = .02 + .075 * uIR + .06 * low, n = h2(floor(gl_FragCoord.xy / max(1., uRes.y / 540.)) + t * 13.) - .5; o += n * a * uGain; o *= l.z; float ds = smoothstep(.10, .02, length((vP - vec2(.79, .27)) * vec2(1.78, 1.))) + .7 * smoothstep(.06, .01, length((vP - vec2(.23, .7)) * vec2(1.78, 1.))); o = mix(o, bl * EX * .2 + .16, ds * .13); o *= 1. - .5 * pow(dot(e, e) * .5, 1.6); }
  else { { vec3 b2 = (tx(u + d * 1.7) + tx(u - d * 1.7) + tx(u + vec2(d.x, -d.y) * 1.7) + tx(u - vec2(d.x, -d.y) * 1.7)) * .25, md = (bl + b2) * .5; float ct = abs(L3(c) - L3(md)) / (L3(md) + .004); c = mix(md, max(c + clamp((c - bl) * .7, -.2 * c, .2 * c), 0.), smoothstep(.02, .16, ct)); } vec3 q = c * EX; q *= knee(L3(q), .7, .42); o = srgb(film(q)); float lu = L3(o); o = mix(vec3(lu), o, .92 - .2 * low); o = mix(o, o * o * (3. - 2. * o), .25 * low); o = o * .955 + vec3(.022, .025, .028); float n = h2(floor(gl_FragCoord.xy / max(1., uRes.y / 1080. * 1.5)) + t * 13.) - .5; o += (n * vec3(1., .85, 1.1) + (h2(floor(gl_FragCoord.xy / 3.) + t * 7.) - .5) * vec3(.5, -.2, .6)) * (.010 + .085 * low * (1. - lu)) * uGain;
    if (uTh > .5) { // 열화상: 하얄수록 뜨겁다. 배경은 온도 차가 작아 흐리고, 사람은 또렷하다
      vec2 g = vec2(640., 512. * .703), v = (floor(p * g) + .5) / g, h = 1. / g; float b = 0., b2 = 0., H = 0.; for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) { vec2 q2 = v + vec2(float(i), float(j)) * h * 1.1; float ww = (i == 0 ? 2. : 1.) * (j == 0 ? 2. : 1.) / 16.; b += ww * L3(tx(q2)) * EX; vec4 m = texture2D(tH, q2); if (m.a > .1) { vec4 hp = uPI * vec4(0., 0., texture2D(tHD, q2).x * 2. - 1., 1.); float hz = -hp.z / hp.w; if (hz < dep(q2) * 1.03 + .12) H += ww * mix(.52 + .28 * m.r * m.r + .08 * L3(tx(q2)) * EX / (L3(tx(q2)) * EX + .5), m.r, m.g); } b2 += ww * (L3(tx(q2 + h * vec2(3., 1.))) + L3(tx(q2 - h * vec2(3., 1.)))) * EX * .5; }
      b = mix(b, b2, .55); vec3 fc = tx(v); H = max(H, smoothstep(1.5, 2.6, L3(fc) * EX) * smoothstep(.62, .82, (fc.r - fc.b) / (fc.r + .001)) * .9); float zt = dep(v), lp = (dep(v + vec2(h.x, 0.)) + dep(v - vec2(h.x, 0.)) + dep(v + vec2(0., h.y)) + dep(v - vec2(0., h.y))) * .25 / zt - 1.; /* 물체 경계 */ float bg = clamp(lp * 2.2, -.07, .07) + .055 + .37 * (b / (b + .34)) + .05 * exp(-zt * .05); if (zt > 900.) bg = .03; bg += (h2(v * 911.) - .5) * .022 + (h1(floor(v.x * g.x) * .37) - .5) * .016; float k = max(bg, 0.) * (1. - min(H / .5, 1.)) + H; k += (h2(v * g + t * 3.) - .5) * .035; o = vec3(pow(clamp(k, 0., 1.), .92)); }
    o *= 1. - .1 * dot(e, e) * .5; }
  if (bk > 0.) { float q = bk > .9 ? 12. : 24.; o = floor(o * q + .5) / q; } if (uEnd >= 1.) o = vec3(.016, .018, .02) + (h2(gl_FragCoord.xy + t) - .5) * .008;
  vec4 os = texture2D(tO, vP); o = mix(o, os.rgb / max(os.a, .001), os.a * uOs); gl_FragColor = vec4(clamp(o, 0., 1.), 1.); }`;
// 자동 노출: 화면 25곳을 재서 천천히 따라간다. 밝은 데서 어두운 데로 들어가면 잠깐 캄캄하고, 나오면 잠깐 하얗다
const AE = `precision highp float; varying vec2 vP; uniform sampler2D tC, tP; uniform float uS, uKu, uKd, uKey, uMin, uMax; void main(){ float s = 0., w = 0.; for (int i = 0; i < 6; i++) for (int j = 0; j < 6; j++) { vec2 p = (vec2(float(i), float(j)) + .5) / 6.; float k = exp(-dot(p - vec2(.5, .46), p - vec2(.5, .46)) * 7.); vec3 c = min(texture2D(tC, p * uS).rgb, vec3(4.)); s += sqrt(dot(c, vec3(.3, .59, .11)) + 1e-5) * k; w += k; } s /= w; s *= s; float e = clamp(uKey / (s + .004), uMin, uMax), o = texture2D(tP, vec2(.5)).x; gl_FragColor = vec4(uKu >= 1. ? e : exp(mix(log(max(o, 1e-3)), log(e), e > o ? uKu : uKd)), 0., 0., 1.); }`;
const EXPO = { fpv: [0.17, 0.2, 9], scout: [0.17, 0.25, 11], rover: [0.17, 0.25, 20], dog: [0.17, 0.25, 20], ugv: [0.17, 0.25, 20] }; // [목표 밝기, 최소, 최대 증폭]
let quad = null, cam1 = null, WH = null; const _vp = new THREE.Vector4(), _cc = new THREE.Color();
function pass(R, m, t, r) { if (!quad) { quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; if (!cam1) cam1 = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); } quad.material = m; R.setRenderTarget(t); if (r) R.setViewport(r.x, r.y, r.w, r.h); R.render(quad, cam1); }

// 화면에 바로 그릴 때와 똑같은 프로그램을 쓰게 하는 작은 그리기 대상(화면을 건드리지 않고 미리 만든다)
let scT = null, tnT = null; const tiny = () => tnT || (tnT = new THREE.WebGLRenderTarget(4, 4)); export function screenLike() { if (!scT) { scT = new THREE.WebGLRenderTarget(4, 4, { colorSpace: THREE.SRGBColorSpace }); scT.isXRRenderTarget = true; } return scT; }
let skM = null; export function soak(R, m, t) { if (!skM) skM = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); if (!cam1) cam1 = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); skM.material = m; const o = R.getRenderTarget(); let q = null; try { R.setRenderTarget(t); q = R.compileAsync(skM, cam1).catch(() => {}); } catch (e) { /* 못 만들면 처음 그릴 때 만든다 */ } R.setRenderTarget(o); return Promise.race([q, new Promise((r) => setTimeout(r, 5000))]); }

// ───────── 글자판(OSD) ─────────
// 5x7 점 글자: 직접 찍은 것. 한 줄이 5비트
const F57 = { 0: 'EHJLPHE', 1: '4C4444E', 2: 'EH1248V', 3: 'EH161HE', 4: '26AIV22', 5: 'VGU11HE', 6: '68GUHHE', 7: 'V124888', 8: 'EHHEHHE', 9: 'EHHF12C', A: 'EHHVHHH', B: 'UHHUHHU', C: 'EHGGGHE', D: 'UHHHHHU', E: 'VGGUGGV', F: 'VGGUGGG', G: 'EHGNHHF', H: 'HHHVHHH', I: 'E44444E', K: 'HIKOKIH', L: 'GGGGGGV', M: 'HRLLHHH', N: 'HHPLJHH', O: 'EHHHHHE', P: 'UHHUGGG', Q: 'EHHHLID', R: 'UHHUKIH', S: 'EHGE1HE', T: 'V444444', U: 'HHHHHHE', V: 'HHHHHA4', W: 'HHHLLRH', X: 'HHA4AHH', Y: 'HHA4444', Z: 'V1248GV', m: '00QLLLL', k: 'GGIKOKI', h: 'GGUHHHH', x: '00HA4AH', '.': '00000CC', ':': '0CC0CC0', '-': '000V000', '/': '01248G0', '%': 'OP248J3', '+': '044V440' };
const GL = new Map(), mkC = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
function edge(g, w, h) { // 칠해진 점 둘레에 검은 테를 두른다
  const im = g.getImageData(0, 0, w, h), a = new Uint8Array(w * h); for (let i = 0; i < w * h; i++) a[i] = im.data[i * 4 + 3] > 118 ? 1 : 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x, q = i * 4; let e = 0; if (!a[i]) for (let v = -1; v <= 1 && !e; v++) for (let u = -1; u <= 1; u++) { const X = x + u, Y = y + v; if (X >= 0 && Y >= 0 && X < w && Y < h && a[Y * w + X]) { e = 1; break; } } im.data[q] = im.data[q + 1] = im.data[q + 2] = a[i] ? 255 : 0; im.data[q + 3] = a[i] ? 255 : e ? 235 : 0; } g.putImageData(im, 0, 0);
}
function glyph(ch) {
  let c = GL.get(ch); if (c) return c; const ko = !F57[ch]; c = mkC(ko ? 20 : 12, 18); const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#fff';
  if (ko) { g.font = `600 17px ${getComputedStyle(document.body).fontFamily}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ch, 10, 9.5); } else [...F57[ch]].forEach((s, r) => { const b = parseInt(s, 32); for (let i = 0; i < 5; i++) if (b >> (4 - i) & 1) g.fillRect(1 + i * 2, 2 + r * 2, 2, 2); });
  edge(g, c.width, 18); GL.set(ch, c); return c;
}
const wide = (s) => [...s].reduce((n, c) => n + (c === ' ' ? 8 : F57[c] ? 12 : 19), 0);
function put(g, s, x, y, al = 0) { s = String(s); x = Math.round(x - (al === 1 ? wide(s) / 2 : al === 2 ? wide(s) : 0)); for (const c of s) { if (c === ' ') { x += 8; continue; } const q = glyph(c); g.drawImage(q, x, Math.round(y)); x += F57[c] ? 12 : 19; } }
function rods(g, L) { for (const [c, d] of [['#000', 1], ['#fff', 0]]) { g.fillStyle = c; for (const [x, y, w, h] of L) g.fillRect(Math.round(x) - d, Math.round(y) - d, w + d * 2, h + d * 2); } }
let arC = null; function arrow(g, a, x, y) { if (!arC) arC = mkC(20, 20); const q = arC.getContext('2d', { willReadFrequently: true }); q.setTransform(1, 0, 0, 1, 0, 0); q.clearRect(0, 0, 20, 20); q.translate(10, 10); q.rotate(Math.round(a / (PI / 8)) * (PI / 8)); q.fillStyle = '#fff'; q.beginPath(); q.moveTo(0, -8); q.lineTo(6, 0); q.lineTo(2, 0); q.lineTo(2, 7); q.lineTo(-2, 7); q.lineTo(-2, 0); q.lineTo(-6, 0); q.fill(); q.setTransform(1, 0, 0, 1, 0, 0); edge(q, 20, 20); g.drawImage(arC, Math.round(x - 10), Math.round(y - 10)); }
const clock = (t) => `${pad(t / 60)}:${pad(t % 60)}`, tick = (t, hz = 1.3) => (t * hz) % 1 < 0.68; // 경고는 천천히 깜빡인다(켜진 때가 더 길다)
function osdFpv(g, o, mini) { // 실제 고글 글자판처럼 칸에 맞춰 가장자리로 흩어 놓는다(큰 화면 440x330, 작은 창 360x270)
  let wl = 0; const W = mini ? 360 : 440, H = mini ? 270 : 330, m = mini ? 16 : 22, cx = W / 2, cy = H / 2, B = H - (mini ? 26 : 30), T = mini ? 9 : 12; g.clearRect(0, 0, W, H); const on = tick(o.t), lo = o.cell < 3.5;
  if (!(o.lq < 0.4 && !on)) put(g, `신호 ${Math.round(o.lq * 100)}`, m, T); if (!(lo && !on)) { const f = clamp((o.cell - 3.3) / 0.85, 0, 1) * 8; rods(g, [[m + 1, B + 3, 12, 2], [m + 1, B + 13, 12, 2], [m + 1, B + 3, 2, 12], [m + 11, B + 3, 2, 12], [m + 14, B + 6, 2, 6]]); g.fillStyle = '#fff'; g.fillRect(m + 3, B + 5, Math.round(f), 8); put(g, `${Math.round(o.bat * 100)}%`, m + 21, B); }
  arrow(g, o.home, cx - 24, T + 9); put(g, `${Math.round(o.d)}m`, cx - 10, T); rods(g, [[cx - 13, cy, 8, 2], [cx + 6, cy, 8, 2], [cx - 1, cy - 1, 3, 3]]);
  if (o.arm != null) put(g, o.arm ? '기폭 준비' : '안전', cx, B, 1);
  if (o.warn && o.warn[0] === 2) { const [a, b] = o.warn[1].split(' — '), z = mini ? 24 : 32, y = mini ? B - 34 : B - 56; wl = b ? 3 : 2; hdText(g, a, cx, y, 'center', z, 800, '#ff4a36'); if (b) hdText(g, b, cx, y + z * 0.82, 'center', z * 0.68, 700, '#ff8a76'); } // 폭발 반경 경고는 붉고 크게, 깜빡이지 않는다
  else if (o.warn) { const L = []; for (const q of o.warn[1].split(' — ')) { let r = ''; for (const w of q.split(' · ')) { const n = r ? r + ' · ' + w : w; if (r && wide(n) > W - m * 2 - 24) { L.push(r); r = w; } else r = n; } L.push(r); } const y = mini ? B - 30 : B - 46; wl = L.length; L.forEach((q, i) => put(g, q, cx, y - (L.length - 1 - i) * 20, 1)); } // 아래 줄보다 위에 둔다
  if (mini) return; put(g, clock(o.ft), W - m, T, 2); put(g, '내 몸', W - m - 44, T + 20, 2); put(g, Math.round(o.me * 100), W - m, T + 20, 2); put(g, `추력 ${Math.round(o.thr * 100)}`, m, T + 20);

  put(g, Math.round(o.sp * 3.6), m + 36, cy - 20, 2); put(g, 'km/h', m, cy); put(g, '고도', W - m, cy - 30, 2); put(g, `${o.alt.toFixed(1)}m`, W - m, cy - 10, 2);
  { const c = Math.cos(o.roll), z = Math.sin(o.roll), L = []; for (let i = -5; i <= 5; i++) { if (Math.abs(i) < 2) continue; const X = i * 13, py = cy + o.pitch / 0.785 * cy + X * z; if (py > 52 && py < H - 84 - (wl ? wl * 20 - 4 : 0)) L.push([cx + X * c - 4, py, 9, 2]); } rods(g, L); } // 인공 수평선: 실제 지평선에 맞는다
}
const DIR = ['북', '북동', '동', '남동', '남', '남서', '서', '북서'];
function hdText(g, s, x, y, al, sz, w = 500, c = '#f2f5f3') { g.font = `${w} ${sz}px ${g._f || (g._f = getComputedStyle(document.body).fontFamily)}`; g.textAlign = al || 'left'; g.textBaseline = 'alphabetic'; g.strokeStyle = 'rgba(0,0,0,.72)'; g.lineWidth = sz * 0.15; g.lineJoin = 'round'; g.strokeText(s, x, y); g.fillStyle = c; g.fillText(s, x, y); }
function hdLine(g, P, w = 1.5, c = '#f2f5f3') { for (const [k, l] of [['rgba(0,0,0,.55)', w + 2], [c, w]]) { g.strokeStyle = k; g.lineWidth = l; g.beginPath(); for (const [a, b, d, e] of P) { g.moveTo(a, b); g.lineTo(d, e); } g.stroke(); } }
function sight(g, o, x, y, k) { const c = o.gun === 2 ? '#ff7a5e' : undefined, a = 34 * k, b = 12 * k; hdLine(g, [[x - a, y, x - b, y], [x + b, y, x + a, y], [x, y + b, x, y + a], [x - 5 * k, y + 20 * k, x + 5 * k, y + 20 * k], ...(o.gun === 2 ? [[x - b, y - b, x + b, y + b], [x + b, y - b, x - b, y + b]] : [])], 1.4, c); if (o.off != null && k === 1) { const s = Math.sin(o.off), d = Math.cos(o.off), u = x, v = y * 2 - 74, q = (p, r) => [u + p * d - r * s, v + p * s + r * d]; const [A, B, C, D] = [q(-8, -12), q(8, -12), q(8, 12), q(-8, 12)]; hdLine(g, [[...A, ...B], [...B, ...C], [...C, ...D], [...D, ...A], [u, v, u, v - 20]], 1.4); } } // 포탑 조준선과 차체 방향
function osdHd(g, o, mini, W, H) { // 정찰 드론과 로봇: 지상 화면에 또렷하게 얹힌 글자. 1280x720 기준, 작은 창은 640x360 기준
  g.clearRect(0, 0, W, H); const on = tick(o.t), T = (s, x, y, a, z = 17, w, c) => hdText(g, s, x, y, a, z, w, c), rv = /^(rover|dog|ugv)$/.test(o.k), cx = W / 2, cy = H / 2, m = mini ? 14 : 34, lowB = o.bat < 0.22, lowQ = o.lq < 0.4, AM = '#ffcf6e', RD = '#ff7a5e';
  const bat = (x, y, s = 1) => { hdLine(g, [[x, y, x + 26 * s, y], [x + 26 * s, y, x + 26 * s, y + 12 * s], [x + 26 * s, y + 12 * s, x, y + 12 * s], [x, y + 12 * s, x, y], [x + 28.5 * s, y + 4 * s, x + 28.5 * s, y + 8 * s]], 1.4, lowB ? RD : undefined); g.fillStyle = lowB ? RD : '#f2f5f3'; g.fillRect(x + 2.5 * s, y + 2.5 * s, 21 * s * o.bat, 7 * s); }, sig = (x, y) => { for (let i = 0; i < 4; i++) { const h = 4 + i * 3.4; g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(x + i * 6 - 1, y - h - 1, 5, h + 2); g.fillStyle = o.lq * 4 > i + 0.15 ? (lowQ ? RD : '#f2f5f3') : 'rgba(242,245,243,.28)'; g.fillRect(x + i * 6, y - h, 3, h); } };
  const LB = []; for (const b of (o.boxes || []).sort((p, q) => p.d - q.d)) { const x = (b.x + 1) * cx, y0 = (1 - b.y) * cy, h0 = Math.max(b.h * cy, 12), t0 = Math.max(6, y0 - h0), t1 = Math.min(H - 6, y0 + h0), y = (t0 + t1) / 2, h = Math.max(6, (t1 - t0) / 2), w = Math.max(b.w * cx, 7), c = b.c ? '#9fd4ff' : '#ff9a7c'; if (b.see) { const l = Math.min(w, h) * 0.34; hdLine(g, [[x - w, y - h, x - w + l, y - h], [x - w, y - h, x - w, y - h + l], [x + w, y - h, x + w - l, y - h], [x + w, y - h, x + w, y - h + l], [x - w, y + h, x - w + l, y + h], [x - w, y + h, x - w, y + h - l], [x + w, y + h, x + w - l, y + h], [x + w, y + h, x + w, y + h - l]], 1.3, c); if (!mini && b.n && !LB.some(([p, q]) => Math.abs(p - x) < 92 && Math.abs(q - y + h) < 18) && LB.push([x, y - h])) T(`${b.n} ${b.d}m`, x - w + (y - h < 24 ? 6 : 0), y - h < 24 ? y - h + 18 : y - h - 7, 'left', 14, 500, c); } else { g.globalAlpha = b.a * 0.75; hdLine(g, [[x - 5, y - 5, x, y], [x + 5, y - 5, x, y]], 1.4, c); g.globalAlpha = 1; } }
  if (mini) { if (!rv) hdLine(g, [[cx - 14, cy, cx - 5, cy], [cx + 5, cy, cx + 14, cy], [cx, cy - 14, cx, cy - 5], [cx, cy + 5, cx, cy + 14]], 1.3); T(`거리 ${Math.round(o.d)}m`, m, H - m, 'left', 21); if (o.aux) T(o.aux, W - m, H - m, 'right', 21); if (o.gun) sight(g, o, cx, cy, 0.8); if (!rv) T(`배율 ${o.zoom.toFixed(1)}`, W - m, H - m, 'right', 21); if (o.warn) T(o.warn[1], cx, H * 0.78, 'center', 21, 600, AM); return; }
  // 왼쪽 위: 녹화와 이름
  if (on) { g.fillStyle = '#ff4a36'; g.beginPath(); g.arc(m + 6, m + 1, 5.5, 0, 7); g.fill(); } T(`녹화 ${clock(o.ft)}`, m + 20, m + 7); T(o.name, m, m + 32, 'left', 15, 400, '#d4dad6');
  // 오른쪽 위: 신호, 배터리, 내 몸
  { const x = W - m; T(`${Math.round(o.bat * 100)}%`, x, m + 7, 'right', 17, 500, lowB ? RD : undefined); bat(x - 78, m - 5); T('배터리', x - 84, m + 6, 'right', 14); sig(x - 154, m + 7); T('신호', x - 160, m + 6, 'right', 14); T(`내 몸 ${Math.round(o.me * 100)}%`, x, m + 32, 'right', 15, 400, o.me < 0.4 ? RD : '#d4dad6'); }
  if (!rv) { // 방위 띠
    const w = 210, dg = ((o.hd * 180 / PI) % 360 + 360) % 360, P = [], sc = 3.4; for (let a = Math.ceil((dg - w / sc) / 5) * 5; a <= dg + w / sc; a += 5) { const x = cx + (a - dg) * sc, q = (a + 360) % 360, big = q % 15 === 0; P.push([x, m + 13, x, m + (big ? 21 : 17)]); if (q % 45 === 0) T(DIR[q / 45], x, m + 6, 'center', 15, 600); else if (big) T(q, x, m + 6, 'center', 12, 400, '#c6ccc8'); } hdLine(g, P, 1.2); hdLine(g, [[cx, m + 25, cx - 5, m + 32], [cx, m + 25, cx + 5, m + 32]], 1.6); T(`${pad(dg / 10 | 0)}${dg % 10 | 0}°`, cx, m + 51, 'center', 16, 600);
    const gx = W - m - 6, gp = o.gim * 180 / PI, Q = []; for (let a = -90; a <= 30; a += 15) Q.push([gx, cy - 90 + (30 - a) * 1.5, gx - (a % 30 ? 5 : 10), cy - 90 + (30 - a) * 1.5]); hdLine(g, Q, 1.2); for (const a of [0, -45, -90]) T(a, gx - 16, cy - 90 + (30 - a) * 1.5 + 4, 'right', 11, 400, '#c6ccc8'); const ay = cy - 90 + (30 - gp) * 1.5; hdLine(g, [[gx + 3, ay, gx + 10, ay - 5], [gx + 3, ay, gx + 10, ay + 5]], 1.6); T(`짐벌 ${Math.round(gp)}°`, gx + 6, cy + 112, 'right', 14);
    hdLine(g, [[cx - 22, cy, cx - 7, cy], [cx + 7, cy, cx + 22, cy], [cx, cy - 22, cx, cy - 7], [cx, cy + 7, cx, cy + 22]], 1.3); g.fillStyle = '#f2f5f3'; g.fillRect(cx - 1, cy - 1, 2, 2);
    T(o.rng ? `거리 ${o.rng.toFixed(1)} m` : '거리 --', cx + 30, cy + 32, 'left', 14); T(`${o.zoom.toFixed(1)}배`, W - m, H - m - 24, 'right', 24, 600); T('확대', W - m - 64, H - m - 24, 'right', 14); T(o.therm ? '열화상 · 백색 고온' : '일반 영상', W - m, H - m, 'right', 14, 400, '#d4dad6');
    T('고도', m, H - m - 52, 'left', 13, 400, '#c6ccc8'); T(`${o.alt.toFixed(1)} m`, m + 40, H - m - 52); T('속도', m, H - m - 26, 'left', 13, 400, '#c6ccc8'); T(`${o.sp.toFixed(1)} m/s`, m + 40, H - m - 26);
  } else { if (o.gun) sight(g, o, cx, cy, 1); else hdLine(g, [[cx - 9, cy, cx - 3, cy], [cx + 3, cy, cx + 9, cy]], 1.2); if (o.aux) { T(o.aux, m, H - m - 52, 'left', 20, 600, o.gun === 2 ? RD : undefined); T(`기체 ${o.hull}%`, m, H - m - 28, 'left', 15, 400, o.hull < 40 ? RD : '#d4dad6'); } T(o.ir ? '적외선' : '컬러', W - m, H - m, 'right', 15, 500); T(`기울기 ${Math.round(o.roll * 180 / PI)}°`, W - m, H - m - 24, 'right', 14, 400, '#d4dad6'); }
  { const a = o.home, x = m + 9, y = H - m - 5, s = Math.sin(a), c = Math.cos(a), P = (u, v) => [x + u * c - v * s, y + u * s + v * c], [ax, ay] = P(0, -9), [bx, by] = P(6, 7), [dx, dy] = P(-6, 7), [ex, ey] = P(0, 3); hdLine(g, [[ax, ay, bx, by], [bx, by, ex, ey], [ex, ey, dx, dy], [dx, dy, ax, ay]], 1.5); T(`나와 ${Math.round(o.d)} m`, m + 26, H - m); }
  { const L = [o.red ? `무장 ${o.red}` : '', o.civ ? `${o.hs || '민간인'} ${o.civ}` : '', o.zed ? `감염자 ${o.zed}` : ''].filter(Boolean); if (L.length) T(L.join('   '), cx, H - m, 'center', 18, 600); }
  const wn = o.warn || (lowB ? [2, '배터리 부족'] : lowQ ? [2, '신호 약함'] : null); if (wn && (wn[0] !== 2 || on)) T(wn[1], cx, H * 0.76, 'center', 21, 600, wn[0] === 2 ? RD : AM);
}

// ───────── 열 그림: 사람만 따로 흰색으로 찍는다(열화상일 때만) ─────────
let heatM = null, heatS = null; const HD = new Map();
function heatMats() { if (heatM) return; heatS = new THREE.Scene(); heatS.matrixWorldAutoUpdate = false; heatM = new THREE.ShaderMaterial({ vertexShader: '#include <common>\n#include <skinning_pars_vertex>\nvarying float vN; void main(){\n#include <beginnormal_vertex>\n#include <skinbase_vertex>\n#include <skinnormal_vertex>\n#include <begin_vertex>\n#include <skinning_vertex>\nvec4 mv = modelViewMatrix * vec4(transformed, 1.); vN = abs(dot(normalize(normalMatrix * objectNormal), normalize(mv.xyz))); gl_Position = projectionMatrix * mv; }', fragmentShader: 'varying float vN; void main(){ gl_FragColor = vec4(smoothstep(0., .9, vN), 0., 0., 1.); }' }); heatM.side = THREE.DoubleSide; }
// 불꽃·달궈진 통·막 타 버린 차: 사람보다 뜨겁다. 빨강 = 온도, 초록 = 온도를 그대로 쓴다는 표시
let fireM = null, hotM = null; function fireMats(src) {
  if (!hotM) hotM = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uK: { value: 1 }, uY: { value: new THREE.Vector2(0.1, 0.8) } }, vertexShader: 'varying float vY; void main(){ vec4 w = vec4(position, 1.);\n#ifdef USE_INSTANCING\n w = instanceMatrix * w;\n#endif\n w = modelMatrix * w; vY = w.y; gl_Position = projectionMatrix * viewMatrix * w; }', fragmentShader: 'uniform float uK; uniform vec2 uY; varying float vY; void main(){ gl_FragColor = vec4(uK * mix(.3, 1., smoothstep(uY.x, uY.y, vY)), 1., 0., 1.); }' });
  if (src && !fireM) fireM = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: src.uniforms, vertexShader: src.vertexShader, fragmentShader: src.fragmentShader.replace(/gl_FragColor = [^;]+;/, 'if (a < .16) discard; gl_FragColor = vec4(.9 + .1 * a, 1., 0., 1.);').replace(/#include <\w+>/g, '') });
  if (src) fireM.uniforms = src.uniforms;
}
function heatPass(R, camera, units, horde, t, hot) {
  heatMats(); const au = R.shadowMap.autoUpdate, nu = R.shadowMap.needsUpdate, ac = R.autoClear, ca = R.getClearAlpha(); R.getClearColor(_cc); R.shadowMap.autoUpdate = false; R.shadowMap.needsUpdate = false; R.setClearColor(0, 0); R.setRenderTarget(t); R.autoClear = true;
  heatS.children = units; heatS.overrideMaterial = heatM; R.render(heatS, camera);
  if (horde.length) { const old = horde.map((m) => m.material); horde.forEach((m) => { const d = m.customDepthMaterial; if (!d) return; let h = HD.get(d); if (!h) { h = new THREE.MeshDepthMaterial({ depthPacking: THREE.BasicDepthPacking }); h.onBeforeCompile = d.onBeforeCompile; h.customProgramCacheKey = () => 'heat' + d.customProgramCacheKey(); HD.set(d, h); } m.material = h; }); heatS.children = horde; heatS.overrideMaterial = null; R.autoClear = false; R.render(heatS, camera); horde.forEach((m, i) => { m.material = old[i]; }); }
  if (hot && (hot.fl.length || hot.dr.length || hot.wr.length)) { fireMats(hot.fl[0] && hot.fl[0].material); R.autoClear = false; heatS.overrideMaterial = hotM; if (hot.dr.length) { hotM.uniforms.uK.value = 0.84; hotM.uniforms.uY.value.set(0.05, 0.8); heatS.children = hot.dr; R.render(heatS, camera); } for (const [m, k] of hot.wr) { hotM.uniforms.uK.value = k; hotM.uniforms.uY.value.set(-0.6, 0.9); heatS.children = [m]; R.render(heatS, camera); } if (hot.fl.length) { heatS.overrideMaterial = fireM; heatS.children = hot.fl; R.render(heatS, camera); } heatS.overrideMaterial = null; }
  heatS.children = []; R.autoClear = ac; R.setClearColor(_cc, ca); R.shadowMap.autoUpdate = au; R.shadowMap.needsUpdate = nu;
}

// ───────── 영상 하나 ─────────
export class Feed {
  constructor(k) {
    this.k = k; this.L = LENS[k]; this.t = Math.random() * 40; this.jolt = 0; this.end = null; this.first = true; this.n = 0; this.zoom = 1; this.lastO = -1;
    const V = (v) => ({ value: v }), L = this.L; if (!WH) { WH = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); WH.needsUpdate = true; }
    this.U = { tC: V(null), tAO: V(WH), tE: V(null), tO: V(null), tD: V(null), tH: V(WH), tHD: V(WH), uRes: V(new THREE.Vector2(1, 1)), uTx: V(new THREE.Vector2()), uHW: V(new THREE.Vector2(L.hw, L.hh)), uS: V(1), uT: V(0), uW: V(0), uN: V(480), uAsp: V(L.asp), uH: V(L.h), uCut: V(L.cut), uVib: V(0), uThr: V(0), uEnd: V(0), uGain: V(1), uJ: V(0), uIR: V(0), uTh: V(0), uOs: V(1), uZm: V(1), uPI: V(new THREE.Matrix4()) };
    const M = (f, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: f, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false });
    this.m = M(k === 'fpv' ? FPV : DIG.replace(/K_ROV/g, /^(rover|dog|ugv)$/.test(k) ? '1' : '0'), this.U); const E = EXPO[k]; this.ae = M(AE, { tC: V(null), tP: V(null), uS: V(1), uKu: V(1), uKd: V(1), uKey: V(E[0]), uMin: V(E[1]), uMax: V(E[2]) });
    const o = { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false }; this.e = [new THREE.WebGLRenderTarget(1, 1, o), new THREE.WebGLRenderTarget(1, 1, o)];
  }
  aim(c, zoom = 1) { const L = this.L, z = this.k === 'scout' ? zoom : 1, f = 2 * Math.atan(L.hh / z) * 180 / PI, a = L.hw / L.hh; this.zoom = z; if (Math.abs(c.fov - f) > 1e-4 || c.aspect !== a || c.near !== L.near) { c.fov = f; c.aspect = a; c.near = L.near; c.far = 220; c.updateProjectionMatrix(); } } // 카메라 화각을 이 렌즈에 맞춘다
  soaks() { return [[this.ae, this.e[0]], [this.m, screenLike()], [this.m, tiny()]]; }
  async warm(R) { // 셰이더를 뒤에서 만들어 첫 화면이 멈칫하지 않게. 전체 화면(화면 색 공간)과 작은 창(렌더 타깃)은 서로 다른 프로그램이라 둘 다 만든다
    const U = this.U; for (const [m, t] of [[this.ae, this.e[0]], [this.m, screenLike()], [this.m, tiny()]]) { await soak(R, m, t); if (U.tC.value === null || U.tC.value === WH) { U.tC.value = U.tE.value = U.tO.value = U.tD.value = WH; } if (this.ae.uniforms.tC.value === null) this.ae.uniforms.tC.value = this.ae.uniforms.tP.value = WH; const o = R.getRenderTarget(); pass(R, m, t, null); R.setRenderTarget(o); await new Promise((r) => setTimeout(r, 60)); }
  }
  hit(v = 1) { this.jolt = Math.max(this.jolt, v); }
  finish(kind) { this.end = { kind, t: 0 }; } // blow 부딪혀 터짐 · dead 격추 · sig 신호 끊김 · bat 전원 나감: 멈춘 그림 뒤 잡음
  get done() { return !!this.end && this.end.t > (this.end.kind === 'blow' || this.end.kind === 'dead' ? 0.72 : 0.6); }
  osd(o, mini, h) {
    const an = this.k === 'fpv', q = mini ? 0.5 : clamp(Math.round(h / 72) / 10, 1, 1.5), W = an ? (mini ? 360 : 440) : mini ? 640 : Math.round(1280 * q), H = an ? (mini ? 270 : 330) : mini ? 360 : Math.round(720 * q); if (!this.cv || this.cv.width !== W) { if (this.ot) this.ot.dispose(); this.cv = mkC(W, H); this.g = this.cv.getContext('2d'); this.ot = new THREE.CanvasTexture(this.cv); this.ot.generateMipmaps = false; this.ot.minFilter = this.ot.magFilter = THREE.LinearFilter; this.ot.premultiplyAlpha = !an; this.lastO = -1; }
    const hz = an ? 0.045 : o.boxes && o.boxes.length ? 0 : mini ? 0.08 : 0.03; /* 적 네모가 있으면 영상과 같은 순간에 그린다 */ if (this.lastO >= 0 && this.t - this.lastO < hz) return; this.lastO = this.t; o.k = this.k; o.t = this.t; if (an) osdFpv(this.g, o, mini); else { this.g.setTransform(1, 0, 0, 1, 0, 0); this.g.clearRect(0, 0, W, H); if (!mini) this.g.setTransform(q, 0, 0, q, 0, 0); osdHd(this.g, o, mini, mini ? 640 : 1280, mini ? 360 : 720); } this.ot.needsUpdate = true;
  }
  // src: { c 장면 색, d 깊이, ao, s 해상도 배율, w, h, inv 투영 역행렬 }, target 이 null 이면 화면의 r 자리(CSS 픽셀)에 그린다
  draw(R, src, o, target, w, h, dt = 1 / 60, mini = false) {
    const U = this.U, E = this.end, fz = !!E; this.t += dt; if (E) E.t += dt; this.jolt *= Math.exp(-dt * 5); if (this.jolt < 0.01) this.jolt = 0;
    const k = o.gain ?? 1, wk = Math.pow(clamp(1 - (o.lq ?? 1), 0, 1), 1.25); if ((this.gl = (this.gl ?? 3) - dt) < 0) { this.gl = 2.5 + Math.random() * 6 - wk * 2; this.gk = 0.12 + Math.random() * 0.2; } this.gk = Math.max(0, (this.gk || 0) - dt * 1.6); // 멀쩡할 때도 가끔 살짝 튄다
    U.uT.value = this.t % 300; U.uW.value = clamp((wk + this.gk * (0.12 + wk)) * (0.62 + 0.38 * k), 0, 1); U.uJ.value = this.jolt * (0.5 + 0.5 * k); U.uGain.value = k; U.uVib.value = o.vib ?? 0; U.uThr.value = o.thr ?? 0; U.uIR.value = o.ir ? 1 : 0; U.uTh.value = o.therm ? 1 : 0; U.uEnd.value = E ? (E.kind === 'bat' ? 2 : E.kind === 'sig' ? 1 : E.t < 0.2 ? 0.35 + E.t : 1) : 0;
    U.tC.value = src.c; U.tD.value = src.d; U.tAO.value = src.ao || WH; U.uS.value = src.s; U.uTx.value.set(1 / src.w, 1 / src.h); if (src.inv) U.uPI.value.copy(src.inv); U.uRes.value.set(w, h); U.uN.value = h < 400 ? 240 : 480;
    if (!fz) { const a = this.ae.uniforms; a.tC.value = src.c; a.uS.value = src.s; a.tP.value = this.e[1].texture; a.uKu.value = this.first ? 1 : 1 - Math.exp(-dt * 1.9); a.uKd.value = this.first ? 1 : 1 - Math.exp(-dt * 5); this.first = false; pass(R, this.ae, this.e[0], null); this.e.reverse(); this.osd(o, mini, h); }
    U.tE.value = this.e[1].texture; U.tO.value = this.ot; U.uOs.value = E && E.kind !== 'blow' && E.kind !== 'dead' ? 0 : 1;
    if (target) { pass(R, this.m, target, null); R.setRenderTarget(null); return; }
    const S = R.getSize(new THREE.Vector2()), f = fit(this.k, S.x, S.y); R.getViewport(_vp); R.getClearColor(_cc); const ca = R.getClearAlpha(); if (f.w < S.x || f.h < S.y) { R.setRenderTarget(null); R.setClearColor(0, 1); R.clear(); } const ac = R.autoClear; R.autoClear = false; pass(R, this.m, null, f); R.autoClear = ac; R.setClearColor(_cc, ca); R.setViewport(_vp);
  }
  heat(R, camera, units, horde, w, h, hot) { if (!this.ht || this.ht.width !== w) { if (this.ht) { this.ht.depthTexture.dispose(); this.ht.dispose(); } const d = new THREE.DepthTexture(w, h); d.type = THREE.UnsignedIntType; this.ht = new THREE.WebGLRenderTarget(w, h, { depthTexture: d }); } heatPass(R, camera, units, horde, this.ht, hot); this.U.tH.value = this.ht.texture; this.U.tHD.value = this.ht.depthTexture; }
  // 작은 창: 장면을 낮은 해상도로 한 번 그리고 같은 영상 처리를 한다. 그림자·간접광·후처리는 다시 계산하지 않는다
  pip(R, scene, camera, o, target, w, h, dt) {
    if (!this.pt || this.pt.width !== w || this.pt.height !== h) { if (this.pt) { this.pt.depthTexture.dispose(); this.pt.dispose(); } const d = new THREE.DepthTexture(w, h); d.type = THREE.UnsignedIntType; this.pt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthTexture: d }); }
    if (!this.end) { const au = R.shadowMap.autoUpdate, nu = R.shadowMap.needsUpdate; R.shadowMap.autoUpdate = false; R.shadowMap.needsUpdate = false; R.setRenderTarget(this.pt); R.render(scene, camera); R.shadowMap.autoUpdate = au; R.shadowMap.needsUpdate = nu; if (o.therm) this.heat(R, camera, o.warmU || [], o.warmH || [], w >> 1, h >> 1, o.hot); }
    this.draw(R, { c: this.pt.texture, d: this.pt.depthTexture, ao: null, s: 1, w, h, inv: camera.projectionMatrixInverse }, o, target, w, h, dt, true);
  }
  dispose() { for (const x of [this.wt, this.m, this.ae, this.e[0], this.e[1], this.ot, this.pt && this.pt.depthTexture, this.pt, this.ht && this.ht.depthTexture, this.ht]) if (x) x.dispose(); }
}
// 자폭 드론 화면 아래에 걸리는 탄두 끝과 신관 선 두 가닥(카메라에 붙는다)
export function noseKit() {
  const g = new THREE.Group(), P = (r, y, z) => new THREE.Vector3(r, y, z), std = (c, r, m) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m }), prof = [[0, 0.062], [0.004, 0.0615], [0.0085, 0.057], [0.011, 0.05], [0.0125, 0.042], [0.02, 0.03], [0.0255, 0.012], [0.0275, -0.02], [0.0275, -0.1]].map(([a, b]) => new THREE.Vector2(a, b));
  const n = new THREE.Mesh(new THREE.LatheGeometry(prof, 40).rotateX(PI / 2), std(0x4b4a33, 0.55, 0.25)); n.material.side = THREE.DoubleSide; g.add(n); const b = new THREE.Mesh(new THREE.TorusGeometry(0.0278, 0.0016, 8, 40), std(0x17181a, 0.8, 0.1)); b.position.z = -0.012; g.add(b);
  for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([P(s * 0.024, 0.01, -0.03), P(s * 0.021, 0.024, 0.012), P(s * 0.012, 0.022, 0.055), P(s * 0.016, 0.026, 0.092)]), 26, 0.0014, 8), std(s > 0 ? 0x5e1712 : 0x0c0d0e, 0.9, 0)), t = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([P(s * 0.016, 0.026, 0.09), P(s * 0.017, 0.027, 0.104)]), 4, 0.0007, 6), std(0xb98a58, 0.35, 0.9)); g.add(w, t); }
  return g;
}
