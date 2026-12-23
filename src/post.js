// 후처리: HDR(16bit)+MSAA → 화면공간 주변광 차폐(AO) → 약한 블룸 → ACES 톤매핑·색보정·비네트·필름그레인
import * as THREE from 'three';
export const GFX = { q: +(localStorage.getItem('tier1cqb.gfx') ?? 2), scale: 1 }; // 2 최고 · 1 보통 · 0 성능
export function setGfx(v) { GFX.q = v; GFX.scale = 1; localStorage.setItem('tier1cqb.gfx', String(v)); GFX.changed = true; }
const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const mk = (fs, u, tm) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false, toneMapped: !!tm });
const AO = `precision highp float; varying vec2 vUv; uniform sampler2D tDep; uniform mat4 uPI; uniform vec2 uTx; uniform float uP;
vec3 vp(vec2 uv){ float d = texture2D(tDep, uv).x; vec4 p = uPI * vec4(uv * 2. - 1., d * 2. - 1., 1.); return p.xyz / p.w; }
void main(){ vec3 p = vp(vUv); if (texture2D(tDep, vUv).x >= 1.) { gl_FragColor = vec4(1., 1e3, 0., 1.); return; }
  vec3 r = vp(vUv + vec2(uTx.x, 0.)) - p, l = p - vp(vUv - vec2(uTx.x, 0.)), u = vp(vUv + vec2(0., uTx.y)) - p, b = p - vp(vUv - vec2(0., uTx.y));
  vec3 n = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(u.z) < abs(b.z) ? u : b)); float ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))), s = 0.;
  for (int k = 0; k < 14; k++) { float f = (float(k) + ign) / 14., a = (float(k) + ign) * 2.39996 * 1.7, R = mix(.06, .62, f * f); vec2 o = vec2(cos(a), sin(a)) * R * uP / -p.z; vec3 d = vp(vUv + o) - p; float D = length(d); s += max(0., dot(n, d) / (D + 1e-4) - .08) * (1. - smoothstep(.35, .8, D)); }
  gl_FragColor = vec4(clamp(1. - s / 14. * 2.6, 0., 1.), -p.z, 0., 1.); }`;
const BL = `varying vec2 vUv; uniform sampler2D tA; uniform vec2 uD; void main(){ vec2 c = texture2D(tA, vUv).xy; float s = c.x, w = 1.; for (int i = -3; i <= 3; i++) { if (i == 0) continue; vec2 q = texture2D(tA, vUv + uD * float(i)).xy; float k = exp(-float(i * i) * .16) * step(abs(q.y - c.y), .02 * c.y); s += q.x * k; w += k; } gl_FragColor = vec4(s / w, c.y, 0., 1.); }`;
const PRE = `varying vec2 vUv; uniform sampler2D tA; uniform vec2 uD; vec3 f(vec2 o){ vec3 c = min(texture2D(tA, vUv + o * uD).rgb, vec3(12.)); float l = max(c.r, max(c.g, c.b)); return c * smoothstep(1.1, 3.0, l) / (1. + l * .15); } void main(){ gl_FragColor = vec4((f(vec2(-1.)) + f(vec2(1., -1.)) + f(vec2(-1., 1.)) + f(vec2(1.))) * .25, 1.); }`;
const GA = `varying vec2 vUv; uniform sampler2D tA; uniform vec2 uD; void main(){ vec3 s = texture2D(tA, vUv).rgb * .227; s += (texture2D(tA, vUv + uD * 1.385).rgb + texture2D(tA, vUv - uD * 1.385).rgb) * .316; s += (texture2D(tA, vUv + uD * 3.231).rgb + texture2D(tA, vUv - uD * 3.231).rgb) * .0703; gl_FragColor = vec4(s, 1.); }`;
const OUT = `varying vec2 vUv; uniform sampler2D tC, tAO, tB1, tB2; uniform vec2 uTx; uniform float uT, uAO, uB;
void main(){ vec3 c = min(texture2D(tC, vUv).rgb, vec3(24.)); vec3 nb = (texture2D(tC, vUv + vec2(uTx.x, 0.)).rgb + texture2D(tC, vUv - vec2(uTx.x, 0.)).rgb + texture2D(tC, vUv + vec2(0., uTx.y)).rgb + texture2D(tC, vUv - vec2(0., uTx.y)).rgb) * .25;
  c = max(c + clamp((c - nb) * .35, -.12 * c, .12 * c + .004), 0.); // 약한 선명화
  float ao = mix(1., texture2D(tAO, vUv).x, uAO); float lu = dot(c, vec3(.3, .6, .1)); c *= mix(ao, 1., smoothstep(.8, 2.5, lu) * .7);
  c += (texture2D(tB1, vUv).rgb * .6 + texture2D(tB2, vUv).rgb * .4) * uB;
  gl_FragColor = vec4(c, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  vec3 q = gl_FragColor.rgb; float l = dot(q, vec3(.299, .587, .114)); q = mix(q, q * q * (3. - 2. * q), .22); // 완만한 S 커브
  q += vec3(-.006, .002, .010) * (1. - smoothstep(0., .45, l)); q *= mix(vec3(1.), vec3(1.025, 1.0, .965), smoothstep(.35, .9, l)); // 그림자는 차갑게, 밝은 곳은 따뜻하게
  vec2 v = vUv - .5; q *= 1. - dot(v, v) * .42; q += (fract(sin(dot(gl_FragCoord.xy + uT * 61.7, vec2(12.9898, 78.233))) * 43758.5453) - .5) * .014;
  gl_FragColor.rgb = q; }`;
let P = null; const sz = new THREE.Vector2(), white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1), black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); white.needsUpdate = black.needsUpdate = true;
function build(w, h, q) {
  if (P) for (const k in P) P[k] && P[k].dispose && P[k].dispose(); const L = { type: THREE.HalfFloatType, depthBuffer: false }, f = (n) => new THREE.WebGLRenderTarget(Math.max(1, w >> n), Math.max(1, h >> n), L);
  const dt = new THREE.DepthTexture(w, h); dt.type = THREE.UnsignedIntType;
  P = { w, h, q, dt, C: new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: q > 1 ? 4 : 2, depthTexture: dt }), a: f(1), b: f(1), b1: f(2), b1b: f(2), b2: f(3), b2b: f(3) };
  P.mAO = mk(AO, { tDep: { value: dt }, uPI: { value: new THREE.Matrix4() }, uTx: { value: new THREE.Vector2(1 / w, 1 / h) }, uP: { value: 1 } });
  P.mBL = mk(BL, { tA: { value: null }, uD: { value: new THREE.Vector2() } }); P.mPR = mk(PRE, { tA: { value: null }, uD: { value: new THREE.Vector2() } }); P.mGA = mk(GA, { tA: { value: null }, uD: { value: new THREE.Vector2() } });
  P.mO = mk(OUT, { tC: { value: P.C.texture }, tAO: { value: P.a.texture }, tB1: { value: P.b1.texture }, tB2: { value: P.b2.texture }, uTx: { value: new THREE.Vector2(1 / w, 1 / h) }, uT: { value: 0 }, uAO: { value: 1 }, uB: { value: 0.16 } }, true);
}
let q = null, cam = null;
export function postTarget(renderer) { renderer.getDrawingBufferSize(sz); if (!P || P.w !== sz.x || P.h !== sz.y || P.q !== GFX.q) build(sz.x, sz.y, GFX.q); return P.C; } // 예열 때 같은 렌더 타깃으로 셰이더를 컴파일하기 위해 공개
export function postRender(renderer, scene, camera) {
  if (GFX.q === 0) { renderer.render(scene, camera); return; }
  postTarget(renderer); if (!q) { q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); q.frustumCulled = false; cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); }
  const run = (m, t) => { q.material = m; renderer.setRenderTarget(t); renderer.render(q, cam); }, two = (m, a, b, s, d) => { m.uniforms.tA.value = a; m.uniforms.uD.value.copy(s); run(m, b); };
  renderer.setRenderTarget(P.C); renderer.render(scene, camera); const v = sz;
  if (GFX.q > 1) { P.mAO.uniforms.uPI.value.copy(camera.projectionMatrixInverse); P.mAO.uniforms.uP.value = camera.projectionMatrix.elements[5] * 0.5; run(P.mAO, P.a); two(P.mBL, P.a.texture, P.b, v.set(2 / P.w, 0), 0); two(P.mBL, P.b.texture, P.a, v.set(0, 2 / P.h), 0); }
  P.mO.uniforms.tAO.value = GFX.q > 1 ? P.a.texture : white;
  two(P.mPR, P.C.texture, P.b1, v.set(1 / P.w, 1 / P.h)); two(P.mGA, P.b1.texture, P.b1b, v.set(4 / P.w, 0)); two(P.mGA, P.b1b.texture, P.b1, v.set(0, 4 / P.h));
  two(P.mGA, P.b1.texture, P.b2b, v.set(8 / P.w, 0)); two(P.mGA, P.b2b.texture, P.b2, v.set(0, 8 / P.h));
  P.mO.uniforms.uT.value = (P.mO.uniforms.uT.value + 0.137) % 7; run(P.mO, null);
}
