// 야간 투시경: 켜고 끄기, 헬멧 투시경 젖히기, IR 레이저. 화면 증폭 효과는 post.js 의 OUT 셰이더(NV 유니폼)에 있다
import * as THREE from 'three';
import { injectGI } from './gi.js';
export const NV = { on: { value: 0 }, g: { value: 20 }, blk: { value: 0 }, white: { value: +(localStorage.getItem('tier1cqb.nvp') || 0) }, t: 9 };
export const setPhos = (v) => { NV.white.value = +v; localStorage.setItem('tier1cqb.nvp', String(v)); };
export const FLIP = { value: new THREE.Vector2(0, 0) }; // x = 위로 젖힌 각, y = 눈앞으로 내린 정도
export function nvgMat(m, go = 0) { // 투시경 메시만 경첩을 축으로 돌린다. go = 고글을 썼으면 1(내렸을 때 렌즈에 닿지 않게 앞과 위로 비킨다)
  m.onBeforeCompile = (sh) => { injectGI(sh); sh.uniforms.uFlip = FLIP; sh.uniforms.uGo = { value: go }; const T = (v, o) => `{ float a = uFlip.x * 1.35, c = cos(a), s = sin(a); vec3 h = ${o}; vec3 q = ${v} - h; ${v} = h + vec3(q.x, q.y * c + q.z * s, q.z * c - q.y * s); }`;
    sh.vertexShader = sh.vertexShader.replace('void main() {', 'uniform vec2 uFlip; uniform float uGo;\nvoid main() {').replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n' + T('objectNormal', 'vec3(0.)')).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + T('transformed', 'vec3(0., 1.812, .170)') + '\n transformed.y -= (.052 - .015 * uGo) * uFlip.y; transformed.z += (.026 * uGo - .012) * uFlip.y;'); };
  m.customProgramCacheKey = () => 'nvgflip'; return m;
}
export function nvStep(dt, want, night) { // 증폭관이 켜질 때: 암전 → 과증폭 → 안정
  if (want !== NV.want) { NV.want = want; NV.t = 0; } NV.t += dt; const t = NV.t, k = Math.min(1, t / 0.28), e = k * k * (3 - 2 * k); FLIP.value.set(want ? 1.15 * (1 - e) : 1.15 * e, want ? e : 1 - e);
  NV.on.value = want ? (t > 0.2 ? 1 : 0) : t > 0.12 ? 0 : 1; NV.blk.value = want ? Math.max(0, 1 - Math.abs(t - 0.2) / 0.2) : Math.max(0, 1 - Math.abs(t - 0.12) / 0.14); const G = night ? 15 : 2.2; NV.g.value = G * (1 + (want ? 5 * Math.exp(-Math.max(0, t - 0.2) * 7) : 0));
}
// IR 레이저: 총구에서 벽·사람까지. 심 + 옅은 번짐 + 끝점
export function makeLasers(scene) {
  const n = 8, mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uT: { value: 0 }, uC: { value: new THREE.Color(0.34, 0.34, 0.34) }, uB: { value: 1 } },
    vertexShader: 'attribute float aL; varying vec2 vU; varying float vL; varying vec3 vW; void main(){ vU = uv; vL = aL; vec4 w = instanceMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * modelViewMatrix * w; }',
    fragmentShader: `varying vec2 vU; varying float vL; varying vec3 vW; uniform float uT, uB; uniform vec3 uC; float h(vec3 p){ return fract(sin(dot(floor(p), vec3(12.99, 78.2, 37.7))) * 43758.5); }
      void main(){ float x = abs(vU.x - .5) * 2.; float a; if (vL < 0.) { float r = length(vU - .5) * 2.; a = exp(-r * r * 26.) * 5. + exp(-r * r * 5.) * .22; a *= 1. - smoothstep(.8, 1., r); }
      else { float du = .72 + .55 * h(vW * 26. + vec3(0., uT * 7., uT * 3.)); a = (exp(-x * x * 34.) * 1.1 + exp(-x * x * 4.) * .055) * du * (.55 + .45 * exp(-vU.y * vL * .16)) * (1. - smoothstep(.75, 1., x)) * uB; } gl_FragColor = vec4(uC * a, 1.); }` });
  const geo = new THREE.PlaneGeometry(1, 1); geo.setAttribute('aL', new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 1)); const m = new THREE.InstancedMesh(geo, mat, n * 2); m.frustumCulled = false; m.visible = false; m.renderOrder = 8; scene.add(m);
  const M = new THREE.Matrix4(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), P = new THREE.Vector3(), Q = new THREE.Vector3(), O = new THREE.Matrix4().makeScale(0, 0, 0);
  return { m, ir(v) { if (v) mat.uniforms.uC.value.setRGB(0.34, 0.34, 0.34); else mat.uniforms.uC.value.setRGB(0.55, 0.03, 0.02); mat.uniforms.uB.value = v ? 1 : 0.3; }, set(list, cam, t, h) { const px = 26 * Math.tan(cam.fov * Math.PI / 360) / h; /* 멀어도 13픽셀 폭 → 심은 약 2픽셀 */ mat.uniforms.uT.value = t; const L = geo.attributes.aL; for (let i = 0; i < n; i++) { const b = list[i]; if (!b) { m.setMatrixAt(i * 2, O); m.setMatrixAt(i * 2 + 1, O); continue; }
    Y.subVectors(b.b, b.a); const l = Y.length(); Y.divideScalar(l || 1); P.addVectors(b.a, b.b).multiplyScalar(0.5); Z.subVectors(cam.position, P).normalize(); X.crossVectors(Y, Z).normalize(); Z.crossVectors(X, Y); M.makeBasis(X.multiplyScalar(Math.max(0.05, px * P.distanceTo(cam.position))), Y.multiplyScalar(l), Z).setPosition(P); m.setMatrixAt(i * 2, M); L.setX(i * 2, l);
    Z.subVectors(cam.position, b.b).normalize(); X.set(1, 0, 0).crossVectors(Q.set(0, 1, 0), Z).normalize(); Y.crossVectors(Z, X); P.copy(b.b).addScaledVector(Z, 0.12); M.makeBasis(X.multiplyScalar(0.42), Y.multiplyScalar(0.42), Z).setPosition(P); m.setMatrixAt(i * 2 + 1, M); L.setX(i * 2 + 1, -1); } m.instanceMatrix.needsUpdate = true; L.needsUpdate = true; } };
}
