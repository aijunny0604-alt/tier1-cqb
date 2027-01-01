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
  scene.traverseVisible((o) => { if (o.isLight) { L.push([o, o.intensity]); o.intensity = o.isHemisphereLight ? (DOLL.unit ? 0.7 : 1.1) : 0; } });
  const a = mesh.rotation.y + DOLL.yaw, ar = w / h, D = DOLL.unit ? 1.9 : 5.25 * Math.max(1, mesh.scale.y) * Math.max(1, 0.5 / ar); P.set(mesh.position.x, mesh.position.y + 0.9 * mesh.scale.y, mesh.position.z); if (DOLL.unit) { const hb = mesh.userData.rig && mesh.userData.rig.B.head; if (hb) { hb.getWorldPosition(P); P.y -= 0.1; } else P.y += 0.57; } F.set(Math.sin(a), 0, Math.cos(a)); R.set(F.z, 0, -F.x); cam.aspect = ar; cam.updateProjectionMatrix(); cam.position.copy(P).addScaledVector(F, D); cam.position.y += DOLL.unit ? 0.06 : 0.35; cam.lookAt(P); cam.updateMatrixWorld();
  const s0 = sun && [sun.position.clone(), sun.target.position.clone(), sun.shadow.intensity]; if (sun) { sun.intensity = DOLL.unit ? 1.5 : 2.3; sun.position.copy(P).addScaledVector(F, 2.2).addScaledVector(R, -1.9); sun.position.y += 2.6; sun.target.position.copy(P); sun.shadow.intensity = 0; }
  const env = scene.environmentIntensity, bg = scene.background, sv = GIU.uSV.value, sa = renderer.shadowMap.autoUpdate, su = renderer.shadowMap.needsUpdate, ca = renderer.getClearAlpha(), ac = renderer.autoClear; renderer.getClearColor(cc); scene.environmentIntensity = 0.62; scene.background = null; GIU.uSV.value = 0; renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = false;
  try { renderer.setClearColor(0, 0); renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, cam); } finally {
    renderer.setClearColor(cc, ca); renderer.setRenderTarget(null); scene.environmentIntensity = env; scene.background = bg; GIU.uSV.value = sv; renderer.shadowMap.autoUpdate = sa; renderer.shadowMap.needsUpdate = su; for (const o of back) o.visible = true; mesh.visible = shown; for (const [o, v] of L) o.intensity = v; if (sun) { sun.position.copy(s0[0]); sun.target.position.copy(s0[1]); sun.shadow.intensity = s0[2]; } }
  renderer.getSize(sz); const kx = sz.x / cv.width, ky = sz.y / cv.height, x = (b.left - cv.left) * kx, y = (cv.bottom - b.bottom) * ky, W = b.width * kx, H = b.height * ky; quad.material.uniforms.uAr.value = ar;
  renderer.autoClear = false; renderer.setViewport(x, y, W, H); renderer.setScissor(x, y, W, H); renderer.setScissorTest(true); renderer.render(quad, qc); renderer.setScissorTest(false); renderer.setViewport(0, 0, sz.x, sz.y); renderer.setScissor(0, 0, sz.x, sz.y); renderer.autoClear = ac;
}
// 대원 초상: 모습을 바꾼 대원은 그 자리에서 다시 찍어 화면 곳곳의 사진을 갈아 끼운다
export const PORT = {}; if (typeof window !== 'undefined') window.__port = PORT; export const pic = (k, i) => PORT[k + i] || `assets/ui/${k}_${i}.webp`;
let ps = null;
function studio() { if (!ps) { const s = new THREE.Scene(), a = new THREE.DirectionalLight(0xfff1de, 2.0), b = new THREE.DirectionalLight(0x9db8d8, 1.8), c = new THREE.DirectionalLight(0xbfd0dc, 0.7); a.position.set(-1.5, 2.1, 2.4); b.position.set(2, 1.6, -2); c.position.set(2.2, 0.8, 2); s.add(a, b, c); s.environmentIntensity = 0.64; ps = { s, c: new THREE.PerspectiveCamera(14, 1, 0.1, 30) }; } return ps; }
// 처음 보는 옷·장비는 셰이더부터 뒤에서 만들어 둔다. 바로 찍으면 다 될 때까지 화면이 몇 초 멈춘다
export function warmOp(renderer, env, mesh) {
  const { s, c } = studio(), back = [], rtg = renderer.getRenderTarget(), r = new THREE.WebGLRenderTarget(4, 4, { samples: 4, type: THREE.FloatType }); let p;
  s.environment = env; s.add(mesh); mesh.traverse((o) => { if (o.isLight && o.visible) { o.visible = false; back.push(o); } });
  try { renderer.setRenderTarget(r); p = renderer.compileAsync(s, c); } finally { renderer.setRenderTarget(rtg); s.remove(mesh); for (const o of back) o.visible = true; r.dispose(); }
  return Promise.race([p, new Promise((q) => setTimeout(q, 8000))]);
}
export function snapOp(renderer, env, mesh, i) {
  studio();
  const { s, c } = ps, par = mesh.parent, back = [], ry = mesh.rotation.y, px = mesh.position.clone(), vis = mesh.visible, hb = mesh.userData.rig.B.head, h = new THREE.Vector3(), rtg = renderer.getRenderTarget(), ca = renderer.getClearAlpha(), cc0 = renderer.getClearColor(new THREE.Color()), am = renderer.shadowMap.autoUpdate;
  s.environment = env; s.add(mesh); mesh.position.set(0, 0, 0); mesh.rotation.y = 0; mesh.visible = true; mesh.traverse((o) => { if ((o.isSprite || o.isLight || (o.geometry && /Ring/.test(o.geometry.type))) && o.visible) { o.visible = false; back.push(o); } }); mesh.updateMatrixWorld(true); hb.getWorldPosition(h); renderer.shadowMap.autoUpdate = false; renderer.setClearColor(0, 0);
  for (const [k, w, hh, dy, fov] of [['op', 384, 480, -0.2, 11.9], ['hd', 160, 160, 0.085, 5.9]]) {
    const r = new THREE.WebGLRenderTarget(w, hh, { samples: 4, type: THREE.FloatType }), buf = new Float32Array(w * hh * 4); c.fov = fov; c.aspect = w / hh; c.updateProjectionMatrix(); c.position.set(h.x + Math.sin(0.42) * 5, h.y + dy + 0.3, h.z + Math.cos(0.42) * 5); c.lookAt(h.x, h.y + dy, h.z); c.updateMatrixWorld();
    renderer.setRenderTarget(r); renderer.clear(); renderer.render(s, c); renderer.readRenderTargetPixels(r, 0, 0, w, hh, buf); r.dispose(); const cv = document.createElement('canvas'); cv.width = w; cv.height = hh; const x = cv.getContext('2d'), im = x.createImageData(w, hh);
    for (let j = 0; j < hh; j++) for (let q = 0; q < w; q++) { const a = ((hh - 1 - j) * w + q) * 4, t = (j * w + q) * 4, al = Math.min(1, buf[a + 3]); for (let n = 0; n < 3; n++) { let u = al ? buf[a + n] / al * 0.62 : 0; u = u * (2.51 * u + 0.03) / (u * (2.43 * u + 0.59) + 0.14); im.data[t + n] = 255 * Math.pow(Math.max(0, Math.min(1, u)), 1 / 2.2); } im.data[t + 3] = 255 * al; } x.putImageData(im, 0, 0); PORT[k + i] = cv.toDataURL('image/webp', 0.9);
  }
  renderer.setRenderTarget(rtg); renderer.setClearColor(cc0, ca); renderer.shadowMap.autoUpdate = am; for (const o of back) o.visible = true; mesh.rotation.y = ry; mesh.position.copy(px); mesh.visible = vis; if (par) par.add(mesh); else s.remove(mesh);
  document.querySelectorAll(`img[src*="op_${i}.webp"],img[data-pt="op${i}"]`).forEach((e) => { e.dataset.pt = 'op' + i; e.src = PORT['op' + i]; }); document.querySelectorAll(`img[src*="hd_${i}.webp"],img[data-pt="hd${i}"]`).forEach((e) => { e.dataset.pt = 'hd' + i; e.src = PORT['hd' + i]; });
}
