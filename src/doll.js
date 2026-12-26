// 가방 화면 가운데의 3D 대원: 지금 장면의 대원 모델을 전용 조명으로 한 번 더 그려 창 안에 붙인다
import * as THREE from 'three';
import { GIU } from './gi.js';
export const DOLL = { who: 0, yaw: 0.42, on: false, unit: null }; // unit: 말하는 상대(가슴 위만)
let rt = null, quad = null, qc = null, cam = null; const hasL = new WeakMap(), P = new THREE.Vector3(), F = new THREE.Vector3(), R = new THREE.Vector3(), sz = new THREE.Vector2(), cc = new THREE.Color();
const FS = `varying vec2 vUv; uniform sampler2D tA; uniform float uAr; void main(){ vec4 a = texture2D(tA, vUv); vec2 p = vec2((vUv.x - .5) * uAr, vUv.y);
  vec3 bg = mix(vec3(.010, .012, .014), vec3(.050, .060, .066), exp(-dot((p - vec2(0., .56)) * vec2(2.6, 1.7), (p - vec2(0., .56)) * vec2(2.6, 1.7)))); float fl = smoothstep(.13, .05, vUv.y); bg += vec3(.016, .019, .02) * fl; bg *= 1. - .75 * exp(-dot((p - vec2(0., .075)) * vec2(5.5, 30.), (p - vec2(0., .075)) * vec2(5.5, 30.)));
  gl_FragColor = vec4(mix(bg, min(a.rgb, vec3(8.)), clamp(a.a, 0., 1.)), 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const lit = (o) => { if (hasL.has(o)) return hasL.get(o); let v = false; o.traverse((c) => { if (c.isLight) v = true; }); hasL.set(o, v); return v; };
export function drawDoll(renderer, scene, mesh, sun) {
  const el = document.getElementById('doll'); DOLL.on = !!el && el.offsetWidth > 0; if (!DOLL.on || !mesh) return;
  const cv = renderer.domElement.getBoundingClientRect(), b = el.getBoundingClientRect(), pr = Math.min(2, window.devicePixelRatio || 1), w = Math.max(2, Math.round(b.width * pr)), h = Math.max(2, Math.round(b.height * pr));
  if (!rt) { rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 }); cam = new THREE.PerspectiveCamera(23, 1, 0.1, 30); qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: FS, uniforms: { tA: { value: rt.texture }, uAr: { value: 1 } }, depthTest: false, depthWrite: false })); quad.frustumCulled = false; }
  if (rt.width !== w || rt.height !== h) rt.setSize(w, h);
  // 대원과 조명만 남긴다. 조명 개수는 그대로라 셰이더를 다시 만들지 않는다
  const back = [], hide = (o) => { if (o.visible) { o.visible = false; back.push(o); } }, L = [], shown = mesh.visible; mesh.visible = true;
  for (const c of scene.children) { if (c === mesh) continue; if (!lit(c)) { hide(c); continue; } if (!c.isLight) c.traverse((o) => { if (o.isMesh || o.isSprite || o.isPoints || o.isLine) { if (!lit(o)) hide(o); } }); }
  mesh.traverse((o) => { if (o.isSprite || o.geometry && o.geometry.type === 'RingGeometry') hide(o); });
  scene.traverseVisible((o) => { if (o.isLight) { L.push([o, o.intensity]); o.intensity = o.isHemisphereLight ? (DOLL.unit ? 0.7 : 1.5) : 0; } });
  const a = mesh.rotation.y + DOLL.yaw, ar = w / h, D = DOLL.unit ? 1.9 : 4.9 * Math.max(1, 0.5 / ar); P.set(mesh.position.x, mesh.position.y + 0.93, mesh.position.z); if (DOLL.unit) { const hb = mesh.userData.rig && mesh.userData.rig.B.head; if (hb) { hb.getWorldPosition(P); P.y -= 0.1; } else P.y += 0.57; } F.set(Math.sin(a), 0, Math.cos(a)); R.set(F.z, 0, -F.x); cam.aspect = ar; cam.updateProjectionMatrix(); cam.position.copy(P).addScaledVector(F, D); cam.position.y += DOLL.unit ? 0.06 : 0.35; cam.lookAt(P); cam.updateMatrixWorld();
  const s0 = sun && [sun.position.clone(), sun.target.position.clone(), sun.shadow.intensity]; if (sun) { sun.intensity = DOLL.unit ? 1.5 : 3.1; sun.position.copy(P).addScaledVector(F, 2.2).addScaledVector(R, -1.9); sun.position.y += 2.6; sun.target.position.copy(P); sun.shadow.intensity = 0; }
  const env = scene.environmentIntensity, bg = scene.background, sv = GIU.uSV.value, sa = renderer.shadowMap.autoUpdate, su = renderer.shadowMap.needsUpdate, ca = renderer.getClearAlpha(), ac = renderer.autoClear; renderer.getClearColor(cc); scene.environmentIntensity = 0.75; scene.background = null; GIU.uSV.value = 0; renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = false;
  try { renderer.setClearColor(0, 0); renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, cam); } finally {
    renderer.setClearColor(cc, ca); renderer.setRenderTarget(null); scene.environmentIntensity = env; scene.background = bg; GIU.uSV.value = sv; renderer.shadowMap.autoUpdate = sa; renderer.shadowMap.needsUpdate = su; for (const o of back) o.visible = true; mesh.visible = shown; for (const [o, v] of L) o.intensity = v; if (sun) { sun.position.copy(s0[0]); sun.target.position.copy(s0[1]); sun.shadow.intensity = s0[2]; } }
  renderer.getSize(sz); const kx = sz.x / cv.width, ky = sz.y / cv.height, x = (b.left - cv.left) * kx, y = (cv.bottom - b.bottom) * ky, W = b.width * kx, H = b.height * ky; quad.material.uniforms.uAr.value = ar;
  renderer.autoClear = false; renderer.setViewport(x, y, W, H); renderer.setScissor(x, y, W, H); renderer.setScissorTest(true); renderer.render(quad, qc); renderer.setScissorTest(false); renderer.setViewport(0, 0, sz.x, sz.y); renderer.setScissor(0, 0, sz.x, sz.y); renderer.autoClear = ac;
}
