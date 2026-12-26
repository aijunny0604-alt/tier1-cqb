// 피: 맞은 순간 안개와 방울이 튀고, 방울이 닿은 바닥·벽·가구에 자국이 남는다. 벽 자국은 흘러내리고 쓰러진 자리는 서서히 고인다
import * as THREE from 'three';
import { injectGI } from './gi.js';
import { GFX } from './post.js';
const rnd = (a, b) => a + Math.random() * (b - a), PI = Math.PI, C = 256, MAX = 760, DN = 240;
let tex = null;
// 미리 그려 둔 무늬(assets/fx/blood-atlas.webp, 아래 atlas()가 그린 것과 화소까지 같다). 없으면 그 자리에서 그린다
export const loadBlood = (base) => new THREE.TextureLoader().loadAsync(base + 'fx/blood-atlas.webp').then((t) => { if (tex) return; t.anisotropy = 8; t.colorSpace = THREE.NoColorSpace; tex = t; }).catch((e) => console.warn('핏자국 무늬', e));
// 무늬 16칸. 빨강 = 바로 묻는 자국, 초록 = 나중에 번지는 자국, 파랑 = 번지는 데 걸리는 시간(0~1)
function atlas() {
  if (tex) return tex; let s = 7; const R = () => (s = (s * 16807) % 2147483647) / 2147483647, r = (a, b) => a + R() * (b - a);
  const mk = () => { const c = document.createElement('canvas'); c.width = c.height = C * 4; const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#000'; x.fillRect(0, 0, C * 4, C * 4); return x; }, A = mk(), G = mk(), B = mk(); A.fillStyle = G.fillStyle = '#fff';
  const dot = (x, X, Y, q, st = 1, a = 0) => { x.beginPath(); x.ellipse(X, Y, q * st, q, a, 0, 7); x.fill(); };
  const blob = (x, X, Y, q, rag) => { const p1 = r(0, 6), p2 = r(0, 6), p3 = r(0, 6); x.beginPath(); for (let i = 0; i <= 64; i++) { const a = i / 64 * PI * 2, k = q * (1 + rag * (0.5 * Math.sin(a * 3 + p1) + 0.35 * Math.sin(a * 7 + p2) + 0.25 * Math.sin(a * 13 + p3))); x.lineTo(X + Math.cos(a) * k, Y + Math.sin(a) * k); } x.fill(); };
  const ray = (x, X, Y, a, r0, r1, w) => { const cx = Math.cos(a), sy = Math.sin(a); x.beginPath(); x.moveTo(X + cx * r0 - sy * w, Y + sy * r0 + cx * w); x.lineTo(X + cx * r1, Y + sy * r1); x.lineTo(X + cx * r0 + sy * w, Y + sy * r0 - cx * w); x.fill(); dot(x, X + cx * (r1 + 3), Y + sy * (r1 + 3), w * 0.55, 1.6, a); };
  const burst = (X, Y, q, n, up = 0) => { blob(A, X, Y, q, 0.22); for (let i = 0; i < n; i++) { const a = r(0, 6.28), l = r(1.15, 2.1) * q; ray(A, X, Y, a, q * 0.7, Math.min(l, up && Math.sin(a) < 0 ? q * 1.35 : l), r(1.5, 4.5)); } for (let i = 0; i < n * 2.4; i++) { const a = r(0, 6.28), l = q * r(1.2, up ? 1.9 : 2.5); if (up && Math.sin(a) * l < -56) continue; dot(A, X + Math.cos(a) * l, Y + Math.sin(a) * l, r(0.8, 4.2), r(1, 2), a); } };
  const cone = (X, Y, L, n, sp) => { for (let i = 0; i < n; i++) { const k = R() ** 0.8, a = -PI / 2 + r(-sp, sp) * (0.35 + k), l = L * k; dot(A, X + Math.cos(a) * l, Y + Math.sin(a) * l, r(1, 7) * (1.15 - k * 0.8), r(1.3, 3.4), a); } blob(A, X, Y - L * 0.1, L * 0.11, 0.3); };
  const drip = (X, Y, L, w) => { const p = r(0, 6), N = Math.ceil(L); for (let i = 0; i <= N; i++) { const t = i / N, q = w * (1 - 0.55 * t) * (t > 0.94 ? 1.45 : 1) + 0.6, x = X + Math.sin(t * 5 + p) * 1.8, y = Y + t * L; dot(G, x, y, q); const v = Math.round(245 * Math.pow(t, 1.5)) + 6; B.fillStyle = `rgb(${v},${v},${v})`; B.fillRect(x - q - 4, y, q * 2 + 8, 2); } };
  const at = (i, f) => { const ox = (i % 4) * C, oy = (i >> 2) * C; for (const x of [A, G, B]) { x.save(); x.beginPath(); x.rect(ox + 3, oy + 3, C - 6, C - 6); x.clip(); } A.filter = 'blur(.8px)'; G.filter = 'blur(.8px)'; f(ox + C / 2, oy + C / 2, oy); for (const x of [A, G, B]) x.restore(); };
  at(0, (x, y) => burst(x, y, 40, 16)); at(6, (x, y) => { burst(x - 14, y + 8, 30, 14); burst(x + 34, y - 26, 15, 8); });
  at(1, (x, y) => cone(x, y + 104, 205, 120, 0.42)); at(7, (x, y) => { cone(x - 10, y + 106, 215, 85, 0.24); cone(x + 8, y + 100, 150, 45, 0.6); });
  at(2, (x, y) => { for (let i = 0; i < 46; i++) { const a = r(0, 6.28), l = 112 * Math.sqrt(R()); dot(A, x + Math.cos(a) * l, y + Math.sin(a) * l, r(1.2, 7), r(1, 1.5), a); } });
  at(3, (x, y) => { blob(A, x, y, 62, 0.08); for (let i = 0; i < 9; i++) dot(A, x + r(-100, 100), y + r(-100, 100), r(3, 9)); });
  for (const i of [4, 5]) at(i, (x, y, oy) => { const p = [r(0, 6), r(0, 6), r(0, 6)]; const id = G.createImageData(C, C), ib = B.createImageData(C, C); for (let j = 0; j < C; j++) for (let k = 0; k < C; k++) { const dx = k - C / 2, dy = j - C / 2, a = Math.atan2(dy, dx), lim = 92 * (1 + 0.13 * Math.sin(a * 2 + p[0]) + 0.09 * Math.sin(a * 3 + p[1]) + 0.05 * Math.sin(a * 7 + p[2])), d = Math.hypot(dx, dy) / lim, o = (j * C + k) * 4, v = Math.max(0, Math.min(1, (1 - d) * 22)) * 255, t = Math.min(1, d * d) * 250; id.data[o] = id.data[o + 1] = id.data[o + 2] = v; ib.data[o] = ib.data[o + 1] = ib.data[o + 2] = t; id.data[o + 3] = ib.data[o + 3] = 255; } G.putImageData(id, x - C / 2, oy); B.putImageData(ib, x - C / 2, oy); });
  const Y0 = (y) => y - 58;
  for (const i of [8, 9, 10]) at(i, (x, y) => { const q = r(26, 33), X = x + r(-12, 12); burst(X, Y0(y), q, 13, 1); for (let k = 0, n = 4 + (R() * 3 | 0); k < n; k++) drip(X + r(-q, q) * 0.95, Y0(y) + r(2, q * 0.55), r(45, 150), r(1.7, 3.6)); });
  for (const i of [11, 12, 13]) at(i, (x, y) => { for (let k = 0; k < 70; k++) { const a = r(0, 6.28), l = 86 * R(), X = x + Math.cos(a) * l * 1.1, Y = Y0(y) + Math.sin(a) * l * 0.62, q = r(1.2, 7.5) * (1.2 - l / 100); dot(A, X, Y, q, r(1, 1.7), a); if (q > 4.6 && R() < 0.5) drip(X, Y, r(25, 130), q * 0.38); } });
  at(14, (x, y) => { for (let k = 0; k < 130; k++) { const a = r(0, 6.28), l = 100 * Math.sqrt(R()); dot(A, x + Math.cos(a) * l, y - 12 + Math.sin(a) * l * 0.9, r(0.7, 3)); } });
  at(15, (x, y) => { blob(A, x, Y0(y), 30, 0.12); drip(x + 3, Y0(y) + 8, 135, 8); });
  const a = A.getImageData(0, 0, C * 4, C * 4), g = G.getImageData(0, 0, C * 4, C * 4).data, b = B.getImageData(0, 0, C * 4, C * 4).data; for (let i = 0; i < a.data.length; i += 4) { a.data[i + 1] = g[i]; a.data[i + 2] = b[i]; } A.putImageData(a, 0, 0);
  tex = new THREE.CanvasTexture(A.canvas); tex.anisotropy = 8; tex.colorSpace = THREE.NoColorSpace; return tex;
}
const FRESH = new THREE.Color(0x540907), ROT = new THREE.Color(0x32120e);
// X: { scene, G, wallN, solidProps() }
export function makeBlood(X) {
  const { scene, G } = X, U = { uBl: { value: atlas() }, uT: { value: 0 } }, geo = new THREE.PlaneGeometry(1, 1), aB = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3); geo.setAttribute('aB', aB);
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2, metalness: 0, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, side: THREE.DoubleSide, envMapIntensity: 0.6 });
  mat.customProgramCacheKey = () => 'blood'; mat.onBeforeCompile = (sh) => { injectGI(sh); Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aB; varying vec2 vBu; varying vec2 vBt;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vBu = (vec2(mod(aB.x, 4.), 3. - floor(aB.x / 4.)) + uv) / 4.; vBt = aB.yz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uBl; uniform float uT; varying vec2 vBu; varying vec2 vBt; float bAge;')
      .replace('#include <alphamap_fragment>', '#include <alphamap_fragment>\n { vec3 q = texture2D(uBl, vBu).rgb; float pg = clamp((uT - vBt.x) / vBt.y, 0., 1.); float al = max(q.r, q.g * smoothstep(-.01, .04, pg * 1.05 - q.b)); if (al < .06) discard; bAge = clamp((uT - vBt.x - 6.) / 60., 0., 1.); diffuseColor.a *= smoothstep(.08, .55, al) * .95; diffuseColor.rgb *= mix(1., .42, bAge) * mix(1.35, .62, smoothstep(.4, 1., al)); }')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(.16, .7, bAge);'); };
  const im = new THREE.InstancedMesh(geo, mat, MAX); im.count = 0; im.frustumCulled = false; im.receiveShadow = true; im.castShadow = false; im.matrixAutoUpdate = false; im.renderOrder = 1; scene.add(im);
  const dm = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 6, 4), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.18 }), DN); dm.count = 0; dm.frustumCulled = false; dm.matrixAutoUpdate = false; dm.castShadow = false; scene.add(dm); dm.setColorAt(0, FRESH);
  const o3 = new THREE.Object3D(), col = new THREE.Color(), dr = [], late = [], v = new THREE.Vector3(), up = new THREE.Vector3(0, 0, 1), rc = new THREE.Raycaster(); let n = 0, T = 0, bud = 0, props = null;
  o3.rotation.order = 'YXZ';
  const cell = (x, z) => { const a = Math.floor(x), b = Math.floor(z); return a < 0 || b < 0 || a >= G.W || b >= G.H ? 1 : G.t[a + b * G.W]; };
  function put(k, c, dur, w, h = w) { const i = n++ % MAX; o3.scale.set(w, h, 1); o3.updateMatrix(); im.setMatrixAt(i, o3.matrix); im.setColorAt(i, col.copy(c).multiplyScalar(rnd(0.82, 1.12))); aB.setXYZ(i, k, T, dur); aB.addUpdateRange(i * 3, 3); aB.needsUpdate = im.instanceMatrix.needsUpdate = im.instanceColor.needsUpdate = true; im.count = Math.min(n, MAX); }
  let lift = 0; const floor = (x, z, k, size, c, yaw = rnd(0, 6.28), dur = 1, y = 0.02) => { lift = (lift + 1) % 12; o3.position.set(x, y + lift * 0.0006, z); o3.rotation.set(-PI / 2, yaw, 0); put(k, c, dur, size); };
  // 벽 자국: 벽 끝과 위쪽을 넘지 않게 줄인다
  function wall(x, y, z, nx, nz, k, size, c) { if (Math.abs(nx) + Math.abs(nz) > 1.01) { if (Math.abs(nx) > Math.abs(nz)) { nx = Math.sign(nx); nz = 0; } else { nz = Math.sign(nz); nx = 0; } }
    const tx = nz, tz = -nx, ok = (s) => { for (const q of [-s / 2, s / 2]) if (cell(x + tx * q - nx * 0.2, z + tz * q - nz * 0.2) !== 1 || cell(x + tx * q + nx * 0.2, z + tz * q + nz * 0.2) === 1) return false; return true; };
    while (size > 0.12 && !ok(size * 0.8)) size *= 0.75; if (size <= 0.12) return false; y = Math.min(y, 1.44 - size * 0.3); o3.position.set(x + nx * 0.014, Math.max(size * 0.5 + 0.01, y - size * 0.23), z + nz * 0.014); o3.rotation.set(0, Math.atan2(nx, nz), 0); put(k, c, rnd(5, 11), size); return true; }
  // 가구·차: 실제 표면을 찾아 그 면에 붙인다
  function prop(x, y, z, dx, dz, c, size) { if (!props) { props = []; scene.traverse((m) => { if (!m.isMesh || m.isSkinnedMesh || !m.geometry.attributes.position || !m.geometry.boundingSphere && !m.geometry.computeBoundingSphere) return; if (m === im || m === dm || [].concat(m.material).some((q) => q.transparent && q.opacity < 0.9) || m.geometry.type === 'PlaneGeometry') return; m.updateWorldMatrix(true, false); const b = new THREE.Box3(); if (m.isInstancedMesh) { if (m.count > 400) return; m.computeBoundingBox(); b.copy(m.boundingBox).applyMatrix4(m.matrixWorld); } else b.setFromObject(m); if (b.isEmpty() || b.max.y < 0.15) return; props.push([m, b]); }); }
    rc.set(v.set(x, y, z), up.clone().set(dx, -0.12, dz).normalize()); rc.far = 1.9; const L = []; for (const [m, b] of props) if (m.parent && m.visible && rc.ray.intersectsBox(b) && b.distanceToPoint(v) < 1.9) L.push(m); if (!L.length || L.length > 14) return false; const h = rc.intersectObjects(L, false)[0]; if (!h || !h.face) return false;
    const N = h.face.normal.clone().transformDirection(h.object.matrixWorld); if (h.instanceId != null) { const q = new THREE.Matrix4(); h.object.getMatrixAt(h.instanceId, q); N.copy(h.face.normal).transformDirection(q).transformDirection(h.object.matrixWorld); } if (N.dot(rc.ray.direction) > 0) N.negate();
    if (N.y > 0.75) { o3.position.copy(h.point).addScaledVector(N, 0.012); o3.rotation.set(-PI / 2, rnd(0, 6.28), 0); put(2, c, 1, size); } else { o3.position.copy(h.point).addScaledVector(N, 0.012); o3.position.y -= size * 0.15; o3.rotation.set(-Math.asin(Math.max(-1, Math.min(1, N.y))), Math.atan2(N.x, N.z), 0); put(Math.random() < 0.5 ? 11 : 13, c, rnd(4, 9), size); } return true; }
  const drop = (x, y, z, vx, vy, vz, r, c) => { if (dr.length >= DN) dr.shift(); dr.push({ x, y, z, vx, vy, vz, r, c }); };
  const API = {
    get on() { return GFX.gore !== 0; }, stat: () => ({ n, dr: dr.length, props: props && props.length }),
    // 한 발 맞음: pw 0.3 방탄판 · 1 보통 · 1.8 급소·산탄
    hit(x, y, z, dx, dz, pw = 1, zed = false) {
      if (!API.on) return; const c = zed ? ROT : FRESH; if (bud > 9) return; bud += 1; const m = X.smoke, dk = zed ? 0.5 : 1;
      for (let i = 0, k = Math.round(4 + 5 * pw); i < k; i++) { const a = rnd(-0.5, 0.5), s = rnd(1, 5) * (0.7 + 0.4 * pw), r = rnd(0.2, 0.36) * dk; m({ x: x + dx * 0.12, y: y + rnd(-0.07, 0.07), z: z + dz * 0.12, vx: (dx - dz * a) * s, vy: rnd(-0.2, 1.1), vz: (dz + dx * a) * s, drag: 5, g: 2.4, life: rnd(0.16, 0.4), s0: 0.05, s1: rnd(0.16, 0.36) * (0.8 + 0.35 * pw), a0: 0.7, c0: [r, 0.014 + (zed ? 0.03 : 0), 0.011], pow: 1.1 }); }
      if (pw < 0.5) { for (let i = 0; i < 3; i++) drop(x, y, z, dx * rnd(1, 3) + rnd(-1, 1), rnd(0, 2), dz * rnd(1, 3) + rnd(-1, 1), rnd(0.006, 0.011), c); return; }
      for (let i = 0, k = Math.round(9 * pw); i < k; i++) { const a = rnd(-0.55, 0.55), s = rnd(1.6, 7), bk = i % 6 === 0 ? -0.4 : 1; drop(x + dx * 0.1, y + rnd(-0.1, 0.1), z + dz * 0.1, (dx - dz * a) * s * bk, rnd(-0.4, 2.8), (dz + dx * a) * s * bk, rnd(0.007, 0.02), c); }
      const far = 1.5 + pw, dW = G.ray(x, z, dx, dz, far); let ob = 0; for (let t = 0.35; t < Math.min(dW, 1.7); t += 0.2) if (cell(x + dx * t, z + dz * t) === 2) { ob = t; break; }
      if (ob && Math.random() < 0.75) late.push({ t: T + ob / 10, f: () => prop(x, y - 0.25, z, dx, dz, c, rnd(0.28, 0.5) * Math.min(1.25, pw)) });
      if (dW < far - 0.01 && !(ob && y < 0.9)) { const wx = x + dx * dW, wz = z + dz * dW, N = X.wallN(wx, wz, dx, dz), nx = N[0], nz = N[1]; if (G.doorAt(wx + dx * 0.05, wz + dz * 0.05) == null) late.push({ t: T + dW / 11, f: () => { const near = dW < 1.1; wall(wx, y + rnd(-0.12, 0.1), wz, nx, nz, near ? 8 + (Math.random() * 3 | 0) : 11 + (Math.random() * 3 | 0), rnd(0.62, 0.95) * (0.75 + 0.3 * pw), c); if (pw > 1.2) wall(wx + nz * rnd(-0.4, 0.4), y + rnd(0, 0.25), wz - nx * rnd(-0.4, 0.4), nx, nz, 14, rnd(0.7, 1), c); } }); }
      if (Math.random() < 0.55 * pw) { const s = rnd(0.7, 1.25) * (0.75 + 0.25 * pw), q = Math.min(dW - s * 0.5, rnd(0.55, 0.95)); if (q > 0.2 && !ob) late.push({ t: T + 0.12, f: () => floor(x + dx * q, z + dz * q, Math.random() < 0.7 ? (Math.random() < 0.5 ? 1 : 7) : Math.random() < 0.5 ? 0 : 6, s, c, Math.atan2(-dx, -dz) + rnd(-0.15, 0.15)) }); }
    },
    // 쓰러진 자리: 몸이 바닥에 닿은 뒤 천천히 고인다
    pool(at, zed) { if (!API.on) return; late.push({ t: T + 1.25, f: () => { const p = at(); if (!p || cell(p.x, p.z) === 1) return; const c = zed ? ROT : FRESH; floor(p.x, p.z, 4 + (Math.random() * 2 | 0), zed ? rnd(0.55, 0.9) : rnd(0.95, 1.45), c, rnd(0, 6.28), rnd(9, 16)); if (!zed) floor(p.x + rnd(-0.2, 0.2), p.z + rnd(-0.2, 0.2), 0, rnd(0.5, 0.8), c); } }); },
    trail(x, z) { if (API.on) floor(x + rnd(-0.12, 0.12), z + rnd(-0.12, 0.12), Math.random() < 0.7 ? 3 : 2, rnd(0.07, 0.17), FRESH); },
    warm() { floor(-50, -50, 0, 0.1, FRESH); drop(-50, 0.5, -50, 0, 0, 0, 0.01, FRESH); API.update(1e-4); },
    update(dt) {
      T += dt; U.uT.value = T; bud = Math.max(0, bud - dt * 40); for (let i = late.length - 1; i >= 0; i--) if (late[i].t <= T) { const f = late[i].f; late.splice(i, 1); f(); }
      let k = 0; for (let i = dr.length - 1; i >= 0; i--) { const d = dr[i]; d.vy -= 9.8 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; const q = cell(d.x, d.z);
        if (q === 1 && d.y < 1.45) { const l = Math.hypot(d.vx, d.vz) || 1, N = X.wallN(d.x, d.z, d.vx / l, d.vz / l); if (Math.random() < 0.6) { let hx = d.x, hz = d.z; if (N[0]) hx = N[0] > 0 ? Math.ceil(d.x) : Math.floor(d.x); if (N[1]) hz = N[1] > 0 ? Math.ceil(d.z) : Math.floor(d.z); wall(hx, d.y, hz, N[0], N[1], d.r > 0.013 ? 15 : 14, d.r * rnd(12, 20), d.c); } dr.splice(i, 1); continue; }
        if (d.y < 0.02) { const s = Math.hypot(d.vx, d.vz); if (q === 0) floor(d.x, d.z, s > 2.5 && Math.random() < 0.4 ? 1 : 3, d.r * rnd(6, 13) * (s > 2.5 ? 1.5 : 1), d.c, Math.atan2(-d.vx, -d.vz)); dr.splice(i, 1); continue; } }
      for (const d of dr) { const s = Math.hypot(d.vx, d.vy, d.vz) || 1; o3.position.set(d.x, d.y, d.z); o3.quaternion.setFromUnitVectors(up, v.set(d.vx / s, d.vy / s, d.vz / s)); o3.scale.set(d.r, d.r, d.r * (1 + s * 0.55)); o3.updateMatrix(); dm.setMatrixAt(k, o3.matrix); dm.setColorAt(k, d.c); k++; }
      if (k || dm.count) { dm.count = k; dm.instanceMatrix.needsUpdate = true; if (dm.instanceColor) dm.instanceColor.needsUpdate = true; }
    },
  };
  return API;
}
