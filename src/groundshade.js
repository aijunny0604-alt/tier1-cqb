// 닿은 자리 그늘과 가로등 그림자(도시와 항구). 물건 목록을 따로 만들지 않고 장면을 두 가지로 찍어 지도에 굽는다
//   닿은 지도 A: 땅 밑에서 위를 보며 높이 0.08~0.46m 만 검게 찍는다. 흐리기는 밉 단계로 한다
//   가로등 지도 L: 등마다 아래를 보며 검게 찍은 칸. 땅에 펴 바르며 그 등이 차지하는 빛의 몫만큼만 어둡게 한다 → B
// 굽기는 불러오기 화면에서 한 번. 물건이 없어지거나 움직이면 그 둘레만 한 프레임에 한 가지씩 다시 굽는다
import * as THREE from 'three';
import { GFX } from './post.js';
import { share } from './mem_free.js';

const K = 16, CELL = 512, TAN = Math.tan(70 * Math.PI / 180), REACH = 9, NB = 12; // 1m 당 점, 등 하나의 칸, 등 아래 반 폭, 그림자가 닿는 거리, 함께 셈하는 이웃 등
const blk = new THREE.MeshBasicMaterial({ color: 0, side: THREE.DoubleSide, fog: false, toneMapped: false }); share(() => [blk]);
// 처음 켤 때 셰이더 만들기가 길어지지 않게 갈래(if, break, discard) 없이 쓴다
const FS = `varying vec2 w; uniform sampler2D tL, tO; uniform vec4 c; uniform vec3 l; uniform vec2 wh; uniform vec4 N[${NB}]; uniform float E[${NB}]; uniform vec2 O[12];
void main(){ vec2 d = w - l.xy, u = vec2(-d.x, d.y) / (2. * l.z * ${TAN.toFixed(5)}) + .5; float D = length(d), s = 0., all = .06, me = 0.;
  for (int i = 0; i < 12; i++) s += textureLod(tL, c.xy + clamp(u + O[i], .004, .996) * c.zw, 0.).r;
  for (int i = ${NB - 1}; i >= 0; i--) { vec2 q = w - N[i].xy; float h = N[i].z, r2 = dot(q, q), k = h * h + r2; me = E[i] * (1. - smoothstep(N[i].w * .6, N[i].w, sqrt(r2))) * h * h * h / (k * sqrt(k)); all += me; }
  gl_FragColor = vec4(vec3((1. - s / 12.) * .8 * smoothstep(${REACH}., 5., D) * me / all * step(.5, textureLod(tO, w / wh, 0.).r)), 1.); }`;

// X: { scene, G, lamps(모든 등), fix(깨질 수 있는 등, off 표시), sim(움직이는 물건), skip(넣지 않을 물체), x1(땅이 끝나는 x) }
export function makeShade(X) {
  const { scene, G, lamps, fix, sim } = X, W = G.W, H = G.H, L = fix.filter((f) => f.street && lamps[f.i]).map((f) => ({ f, l: lamps[f.i], on: !f.off })), cols = Math.max(1, Math.ceil(Math.sqrt(L.length * 2))), rows = Math.max(1, Math.ceil(L.length / cols));
  const rt = (w, h, mip) => { const t = new THREE.WebGLRenderTarget(w, h, { format: THREE.RedFormat, depthBuffer: false, generateMipmaps: !!mip, minFilter: mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter, magFilter: THREE.LinearFilter, anisotropy: mip ? 4 : 1 }); t.scissorTest = true; return t; };
  const A = rt(W * K, H * K, true), B = rt(W * K, H * K), T = rt(cols * CELL, rows * CELL), out = new Uint8Array(W * H); for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) { const r = G.roomAt(x + 0.5, z + 0.5); out[x + z * W] = r && r.outdoor && G.t[x + z * W] !== 1 ? 255 : 0; }
  const tO = new THREE.DataTexture(out, W, H, THREE.RedFormat); tO.unpackAlignment = 1; tO.needsUpdate = true;
  const sc = new THREE.Scene(), cam = new THREE.OrthographicCamera(-W / 2, W / 2, H / 2, -H / 2, 0.01, 0.39), lc = new THREE.PerspectiveCamera(140, 1, 0.45, 3.32); cam.position.set(W / 2, 0.07, H / 2); cam.up.set(0, 0, 1); cam.lookAt(W / 2, 5, H / 2); lc.up.set(0, 0, 1); cam.layers.enable(1); sc.matrixWorldAutoUpdate = false;
  const E = [], by = new Map(), lay = new WeakSet(), _m = new THREE.Matrix4(), _v = new THREE.Vector3(), stat = { n: 0, skip: 0, ms: 0, max: 0, jobs: 0, load: 0 }; let ready = false, i0 = 0, off = false;

  // ── 찍을 물체: 형상과 자리만 빌린 검은 대역을 따로 둔다 ──
  // 여러 물건을 합친 형상에 섞인 전봇대는 빼고 그린다(가로등 바로 옆이라 굵은 띠가 남는다). 정점은 그대로 나눠 쓴다
  function noPole(g) { const pr = (g.userData.pr || []).filter((e) => /^pole(#|$)/.test(e.tg || '')).sort((a, b) => a.s - b.s); if (!pr.length) return null; const q = new THREE.BufferGeometry(), end = (g.index || g.attributes.position).count; q.setAttribute('position', g.attributes.position); if (g.index) q.setIndex(g.index); q.boundingSphere = g.boundingSphere; let at = 0; for (const e of pr) { if (e.s > at) q.addGroup(at, e.s - at, 0); at = Math.max(at, e.s + e.n); } if (end > at) q.addGroup(at, end - at, 0); return q; }
  function proxy(o) {
    const inst = !!o.isInstancedMesh, p = inst ? new THREE.InstancedMesh(o.geometry, blk, 0) : new THREE.Mesh(o.geometry, blk), cut = inst ? null : noPole(o.geometry); if (cut) { p.geometry = cut; p.material = [blk]; } if (inst) { p.instanceMatrix = o.instanceMatrix; p.count = o.count; p.hasEventListener = () => true; p.computeBoundingSphere(); } // 정점 묶음은 원래 물체의 것이므로 풀림 알림을 걸지 않는다
    p.matrixAutoUpdate = p.matrixWorldAutoUpdate = false; p.matrixWorld.copy(o.matrixWorld); if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); const s = o.geometry.boundingSphere, c = s.center.clone().applyMatrix4(o.matrixWorld), r = s.radius * o.matrixWorld.getMaxScaleOnAxis(); sc.add(p); const e = { o, p, cut: !!cut, x: c.x, z: c.z, r }; E.push(e); by.set(o, e); stat.n++; return e;
  }
  function drop(e) { sc.remove(e.p); by.delete(e.o); const i = E.indexOf(e); E[i] = E[E.length - 1]; E.pop(); }
  const pole = (o) => { if (!o.isInstancedMesh || !o.count) return false; let n = 0; for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, _m); _m.premultiply(o.matrixWorld); const e = _m.elements; if (L.some((q) => Math.hypot(q.l.x - e[12], q.l.z - e[14]) < 1.5)) n++; } return n > o.count * 0.6; };
  // 벽 칸에 선 것(벽, 건물, 야적장 컨테이너)은 gi.js 가 이미 가로등 빛을 막는다. 두 번 어두워지지 않게 가로등 지도에서 뺀다
  const wall = (o) => { const at = (x, z) => x < 0 || z < 0 || x >= W || z >= H || G.t[Math.floor(x) + Math.floor(z) * W] === 1, near = (x, z) => at(x, z) || at(x - 0.08, z) || at(x + 0.08, z) || at(x, z - 0.08) || at(x, z + 0.08); let n = 0, k = 0;
    if (o.isInstancedMesh) { const st = Math.max(1, o.count / 60 | 0); for (let i = 0; i < o.count; i += st) { o.getMatrixAt(i, _m); _m.premultiply(o.matrixWorld); k++; if (near(_m.elements[12], _m.elements[14])) n++; } } else { const p = o.geometry.attributes.position, st = Math.max(1, p.count / 80 | 0); for (let i = 0; i < p.count; i += st) { _v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); k++; if (near(_v.x, _v.z)) n++; } } return n > k * 0.7; };
  const good = (o) => { const m = [].concat(o.material)[0]; return o.isMesh && !o.isSkinnedMesh && o.castShadow && m && !m.transparent && !(m.alphaTest > 0) && o.geometry.attributes.position; };
  function* collect() {
    scene.updateMatrixWorld(); const skip = new Set(X.skip()), hid = new Set(); for (const r of G.rooms) for (const o of r.props || []) hid.add(o); const go = [...scene.children];
    for (let n = 0; go.length; n++) { const o = go.pop(); if (skip.has(o) || !o.visible && !hid.has(o)) { stat.skip++; continue; } if (good(o) && !pole(o)) { const e = proxy(o); if (wall(o)) e.p.layers.set(1); } for (const c of o.children) go.push(c); if (n % 60 === 59) yield; }
  }

  // ── 굽기 ──
  const cc = new THREE.Color(), box = (t, x, y, w, h) => { t.viewport.set(x, y, w, h); t.scissor.set(x, y, w, h); };
  function wrap(R, white, f) { const o = R.getRenderTarget(), a = R.getClearAlpha(), ac = R.autoClear; R.getClearColor(cc); const r = cc.r, g = cc.g, b = cc.b; R.setClearColor(white ? 0xffffff : 0, 1); try { f(); } finally { R.autoClear = ac; R.setRenderTarget(o); R.setClearColor(cc.setRGB(r, g, b), a); } }
  function contact(R, x0, z0, x1, z1) { // 칸(m) 네모만 다시 찍는다
    const px = Math.max(0, Math.floor(x0 * K)), pz = Math.max(0, Math.floor(z0 * K)), w = Math.min(W * K, Math.ceil(x1 * K)) - px, h = Math.min(H * K, Math.ceil(z1 * K)) - pz; if (w < 1 || h < 1) return; cam.setViewOffset(W * K, H * K, px, H * K - pz - h, w, h); cam.updateMatrixWorld(); box(A, px, pz, w, h); wrap(R, true, () => { R.setRenderTarget(A); R.render(sc, cam); });
  }
  function shoot(R, i) { const { l } = L[i]; lc.near = 0.45; lc.far = l.h - 0.08; lc.position.set(l.x, l.h, l.z); lc.lookAt(l.x, 0, l.z); lc.updateProjectionMatrix(); lc.updateMatrixWorld(); box(T, i % cols * CELL, (i / cols | 0) * CELL, CELL, CELL); wrap(R, true, () => { R.setRenderTarget(T); R.render(sc, lc); }); }
  const fu = { tL: { value: T.texture }, tO: { value: tO }, c: { value: new THREE.Vector4() }, l: { value: new THREE.Vector3() }, wh: { value: new THREE.Vector2(W, H) }, N: { value: Array.from({ length: NB }, () => new THREE.Vector4()) }, E: { value: new Array(NB).fill(0) }, O: { value: Array.from({ length: 12 }, (_, i) => new THREE.Vector2(Math.cos(i * 2.4), Math.sin(i * 2.4)).multiplyScalar(Math.sqrt(i / 12) * 0.008)) } };
  const s2 = new THREE.Scene(), qd = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: fu, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, toneMapped: false, vertexShader: 'varying vec2 w; uniform vec3 l; uniform vec2 wh; void main(){ w = l.xy + position.xy * 9.; gl_Position = vec4(w / wh * 2. - 1., 0., 1.); }', fragmentShader: FS })), oc = new THREE.Camera(); qd.frustumCulled = false; s2.add(qd);
  const dead = new Set(), lum = (l) => l.c.r * 0.3 + l.c.g * 0.6 + l.c.b * 0.1, OL = lamps.filter((l) => { const r = G.roomAt(l.x, l.z); return !r || r.outdoor; });
  function spread(R, i) { // 등 i 가 비추는 네모를 비우고, 걸치는 등의 몫을 다시 더한다
    const me = L[i].l, x0 = Math.max(0, Math.floor((me.x - REACH) * K)), z0 = Math.max(0, Math.floor((me.z - REACH) * K)), x1 = Math.min(W * K, Math.ceil((me.x + REACH) * K)), z1 = Math.min(H * K, Math.ceil((me.z + REACH) * K)); B.viewport.set(0, 0, W * K, H * K); B.scissor.set(x0, z0, x1 - x0, z1 - z0);
    wrap(R, false, () => { R.setRenderTarget(B); R.clear(); R.autoClear = false; L.forEach((q, k) => { const l = q.l; if (!q.on || Math.abs(l.x - me.x) >= REACH * 2 || Math.abs(l.z - me.z) >= REACH * 2) return;
      let n = 0; const put = (o) => { if (n < NB) { fu.N.value[n].set(o.x, o.z, o.h, o.r); fu.E.value[n++] = lum(o); } }; put(l); for (const o of OL) if (o !== l && !dead.has(o) && Math.hypot(o.x - l.x, o.z - l.z) < REACH + o.r) put(o); for (let i = n; i < NB; i++) { fu.N.value[i].set(0, 0, 1, 1); fu.E.value[i] = 0; } fu.l.value.set(l.x, l.z, l.h); fu.c.value.set(k % cols / cols, (k / cols | 0) / rows, 1 / cols, 1 / rows); R.render(s2, oc); }); });
  }

  // ── 길 위에 곱하는 판 ──
  const x1 = X.x1 || W, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0.03, 0, x1, 0.03, 0, x1, 0.03, H, 0, 0.03, H], 3)); g.setIndex([0, 2, 1, 0, 3, 2]);
  const pu = { a: { value: A.texture }, b: { value: B.texture }, k: { value: new THREE.Vector2(0, 0) }, wh: { value: new THREE.Vector2(W, H) } }, mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: pu, transparent: true, depthWrite: false, toneMapped: false, blending: THREE.MultiplyBlending, premultipliedAlpha: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, vertexShader: 'varying vec2 v; uniform vec2 wh; void main(){ v = position.xz / wh; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying vec2 v; uniform sampler2D a, b; uniform vec2 k; void main(){ float n = 1. - textureLod(a, v, 1.5).r, f = 1. - textureLod(a, v, 3.4).r, c = 1. - min(.9, n * .35 + f * 1.25); gl_FragColor = vec4(vec3(mix(1., c, k.x) * (1. - texture2D(b, v).r * k.y)), 1.); }' }));
  mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.renderOrder = 0.9; mesh.userData.noLod = true; scene.add(mesh); // 핏자국(1)보다 먼저

  // ── 다시 굽기 줄 ──
  const Q = [], LQ = new Set(), SQ = new Set();
  function gone(x, z, r = 1) { // 이 자리의 물건이 바뀌었다
    if (!ready || off) return; const a = [x - r - 0.6, z - r - 0.6, x + r + 0.6, z + r + 0.6], q = Q.find((b) => Math.min(a[0], b[0]) > Math.max(a[2], b[2]) - 14 && Math.min(a[1], b[1]) > Math.max(a[3], b[3]) - 14); if (q) { q[0] = Math.min(q[0], a[0]); q[1] = Math.min(q[1], a[1]); q[2] = Math.max(q[2], a[2]); q[3] = Math.max(q[3], a[3]); } else Q.push(a);
    L.forEach((e, i) => { if (e.on && Math.hypot(e.l.x - x, e.l.z - z) < REACH + r) LQ.add(i); });
  }
  const live = (e) => { const o = e.o, a = e.p.matrixWorld.elements, b = o.matrixWorld.elements; if (Math.abs(a[12] - b[12]) + Math.abs(a[13] - b[13]) + Math.abs(a[14] - b[14]) + Math.abs(a[0] - b[0]) + Math.abs(a[5] - b[5]) > 0.02) return false; let q = o; while (q.parent) q = q.parent; return q === scene; };
  function tick(R) { // 한 프레임에 한 가지 일만 한다
    pu.k.value.set(ready && !off ? 1 : 0, ready && !off && GFX.q > 1 ? 1 : 0); mesh.visible = ready && !off; if (!ready || off) return; const t = performance.now();
    for (let n = Math.min(40, E.length); n--;) { i0 = (i0 + 1) % E.length; const e = E[i0]; if (!e.cut && e.p.geometry !== e.o.geometry) e.p.geometry = e.o.geometry; if (!live(e)) { drop(e); gone(e.x, e.z, Math.min(e.r, 5)); if (!E.length) break; } }
    for (const b of sim.L) { if (!b.sleep || b.gone) { lay.delete(b); continue; } if (b.rad < 0.16 || lay.has(b)) continue; lay.add(b); b.mesh.updateMatrixWorld(true); b.mesh.traverse((o) => { if (o.isMesh && !by.has(o) && good(o)) { const e = proxy(o); gone(e.x, e.z, Math.min(e.r, 3)); } }); break; } // 구르다 멈춘 것도 그늘을 얻는다
    for (const q of L) if (q.on && q.f.off) { q.on = false; dead.add(q.l); SQ.add(L.indexOf(q)); break; }
    if (Q.length) { const a = Q.shift(); contact(R, ...a); } else if (LQ.size) { const i = LQ.values().next().value; LQ.delete(i); shoot(R, i); SQ.add(i); } else if (SQ.size) { const i = SQ.values().next().value; SQ.delete(i); spread(R, i); } else return;
    const d = performance.now() - t; stat.jobs++; stat.ms = d; if (d > stat.max) stat.max = d;
  }
  // ── 불러오기 화면에서 ──
  let pre = null; function* prep(R) { const t = performance.now(); yield* collect(); const o = R.getRenderTarget(); R.setRenderTarget(A); try { pre = Promise.all([R.compileAsync(sc, cam), R.compileAsync(s2, oc)]).catch(() => {}); } finally { R.setRenderTarget(o); } stat.load += performance.now() - t; } // 검게 찍는 셰이더는 두 가지(보통, 여러 개 한꺼번에)뿐이다. 미리 맡긴다
  function* bake(R) {
    if (!pre) yield* prep(R); const t0 = performance.now(); yield Promise.race([pre, new Promise((r) => setTimeout(r, 800))]); const t = performance.now(); stat.wait = t - t0; contact(R, 0, 0, W, H); yield; wrap(R, false, () => { B.viewport.set(0, 0, W * K, H * K); B.scissor.set(0, 0, W * K, H * K); R.setRenderTarget(B); R.clear(); });
    for (let i = 0; i < L.length; i++) { shoot(R, i); yield; } const did = []; for (let i = 0; i < L.length; i++) { spread(R, i); did.push(i); yield; } stat.load += performance.now() - t; stat.bake = performance.now() - t; stat.max = 0; ready = true; pu.k.value.set(1, GFX.q > 1 ? 1 : 0);
  }
  return { prep, bake, tick, gone, mesh, stat, L, E, A, B, get busy() { return Q.length + LQ.size + SQ.size; }, set off(v) { off = v; }, get off() { return off; } };
}
