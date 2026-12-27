// 작전 들어가기를 잘게 나눠 하기: 한 화면에 조금씩만 일하고 화면을 돌려주어, 불러오기 화면이 멈추지 않게 한다
import * as THREE from 'three';

// 잠깐 쉰다. 다른 탭에 가 있으면 브라우저가 시계를 1초 단위로 늦추므로, 늦춰지지 않는 쪽지 주고받기로 넘긴다
const nap = (ms) => new Promise((r) => { if (!document.hidden) { setTimeout(r, ms); return; } const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); });
// 다음 화면까지 기다린다. 다른 탭에 가 있어 화면이 안 그려져도 멈추지 않는다
export const frame = () => (document.hidden ? nap(0) : new Promise((r) => { let on = true; const f = () => { if (!on) return; on = false; clearTimeout(t); r(); }, t = setTimeout(f, 250); requestAnimationFrame(f); }));
// 단계 묶음을 한 화면에 ms 만큼씩 나눠 돌린다. 단계가 약속(Promise)을 내면 기다리고, 0~1 숫자를 내면 진행 막대에 쓴다
export async function runSteps(gen, onProg, ms = 24) {
  await frame(); let used = 0;
  for (;;) {
    const t = performance.now(), r = gen.next(); if (r.done) return; used += performance.now() - t;
    if (typeof r.value === 'number') onProg && onProg(r.value); else if (r.value && r.value.then) await r.value;
    if (used >= ms) { await frame(); used = 0; }
  }
}
// 그래픽 카드가 밀린 일을 끝낼 때까지 화면을 막지 않고 기다린다. 안 기다리면 다음 명령에서 통째로 멈춘다
export function* gpuDone(R) {
  const gl = R.getContext(), f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); if (!f) return; gl.flush();
  for (const t0 = performance.now(); gl.getSyncParameter(f, gl.SYNC_STATUS) !== gl.SIGNALED && performance.now() - t0 < 3000;) yield nap(4);
  gl.deleteSync(f);
}
export function runNow(gen) { let r = gen.next(); while (!r.done) r = gen.next(); return r.value; }

const isImg = (t) => typeof HTMLImageElement !== 'undefined' && t.image instanceof HTMLImageElement;
const isUp = (R, t) => { const p = R.properties.get(t); return p.__webglTexture !== undefined && p.__version === t.version; }; // 준비실에서 이미 올린 그림은 건너뛴다
// 압축 풀기를 뒤쪽 일꾼에게 맡긴다. 뒤집기·색은 원래 올리던 방식과 같게 맞춘다
const unpack = (t) => fetch(t.image.currentSrc || t.image.src, { cache: 'force-cache' }).then((r) => { if (!r.ok) throw new Error(r.status); return r.blob(); }).then((b) => createImageBitmap(b, { imageOrientation: t.flipY ? 'flipY' : 'none', premultiplyAlpha: t.premultiplyAlpha ? 'premultiply' : 'none', colorSpaceConversion: 'none' })).catch(() => null);
function put(R, t, bmp) {
  if (!bmp) { R.initTexture(t); return; } const im = t.image;
  if (bmp.width !== im.naturalWidth || bmp.height !== im.naturalHeight) { bmp.close(); R.initTexture(t); return; }
  t.image = bmp; try { R.initTexture(t); } finally { t.image = im; bmp.close(); }
}
// 장면이 쓰는 그림 모으기: 재질에 달린 것과, 셰이더에 따로 넘기는 것(만들어진 뒤에만 보인다)
function texturesOf(R, root) { const s = new Set(), add = (t) => { if (t && t.isTexture && t.image && !t.isRenderTargetTexture && !t.isDepthTexture) s.add(t); }; root.traverse((o) => { if (o.material) for (const m of [].concat(o.material)) { for (const k in m) add(m[k]); for (const u of [m.uniforms, R.properties.get(m).uniforms]) for (const k in u) if (u[k]) add(u[k].value); } }); return s; }
// 그림 올리기: 네 장씩 미리 풀어 두고 한 장씩 올린다
export function* textureSteps(R, root, a = 0, b = 0) { // a~b: 진행 막대 구간
  const all = [...texturesOf(R, root)].filter((t) => !isUp(R, t)), im = all.filter(isImg), q = []; for (const t of all) if (!isImg(t)) { R.initTexture(t); yield; }
  for (let i = 0; i < im.length || q.length;) { while (q.length < 4 && i < im.length) { const t = im[i++], e = { t, b: null }; e.p = unpack(t).then((b) => { e.b = b; e.ok = true; }); q.push(e); } const e = q.shift(); if (!e.ok) yield e.p; put(R, e.t, e.b); yield a + (b - a) * i / im.length; if (i % 3 === 0) yield* gpuDone(R); }
}
// 셰이더 만들기: 재질·형상 종류가 겹치지 않게 골라 나눠 맡기고, 다 될 때까지 화면을 막지 않고 기다린다
export function* compileSteps(R, scene, camera, target, a = 0, b = 0) {
  const seen = new Set(), L = [], wait = []; let ok = 0; scene.traverse((o) => { if (!(o.isMesh || o.isPoints || o.isLine || o.isSprite) || !o.material) return; const g = o.geometry, k = [].concat(o.material).map((m) => m.uuid).join() + [o.isInstancedMesh, o.instanceColor, o.isSkinnedMesh, o.receiveShadow].map(Boolean) + (g ? Object.keys(g.attributes).join() + Object.keys(g.morphAttributes).join() : ''); if (!seen.has(k)) { seen.add(k); L.push(o); } });
  for (let i = 0; i < L.length; i += 6) { const c = L.slice(i, i + 6), part = { traverse: (f) => c.forEach(f), traverseVisible() {} }; R.setRenderTarget(target()); try { wait.push(R.compileAsync(part, camera, scene).then(() => { ok++; })); } finally { R.setRenderTarget(null); } yield; }
  for (const t0 = performance.now(); ok < wait.length && performance.now() - t0 < 6000;) { yield a + (b - a) * ok / wait.length; yield nap(12); }
}
// 맡겨 둔 셰이더가 다 될 때까지 화면을 막지 않고 기다린다
export function* programsReady(wait) { for (const t0 = performance.now(); wait.some((p) => p && !p.isReady()) && performance.now() - t0 < 6000;) yield nap(12); }
// 화면 밖인지 가리는 데 쓰는 둘레 공을 미리 하나씩 잰다. 첫 그리기 때 한꺼번에 재면 멈춘다
export function* boundSteps(scene) {
  const L = []; scene.updateMatrixWorld(); scene.traverse((o) => { if (o.isMesh) L.push(o); });
  for (const o of L) { const g = o.geometry; if (o.boundingSphere === null) { o.computeBoundingSphere(); yield; } else if (o.boundingSphere === undefined && g.boundingSphere === null) { g.computeBoundingSphere(); yield; } }
}
// 그림자용 셰이더: 실제로 그리지 않고 어떤 재질이 쓰이는지만 받아 적어 미리 만들게 하고, 다 될 때까지 화면을 막지 않고 기다린다
export function* shadowSteps(R, scene, draw) {
  const fn = R.renderBufferDirect, L = new Map(), wait = [];
  R.renderBufferDirect = (cam, sc, geo, mat, o) => { if (sc) return; const k = [mat.uuid, mat.side, !!o.isInstancedMesh, !!o.isSkinnedMesh, !!o.instanceColor, Object.keys(geo.attributes).join()].join(); if (!L.has(k)) L.set(k, { t: R.getRenderTarget(), cam, mat, side: mat.side, o }); };
  try { draw(); } finally { R.renderBufferDirect = fn; } yield;
  const lights = { traverseVisible: (f) => scene.traverseVisible(f) };
  for (const e of L.values()) { const s0 = e.mat.side, one = Object.create(e.o, { material: { value: e.mat } }); e.mat.side = e.side; R.setRenderTarget(e.t); try { R.compile({ traverse: (f) => f(one), traverseVisible() {} }, e.cam, lights); } finally { R.setRenderTarget(null); e.mat.side = s0; } const p = R.properties.get(e.mat).currentProgram; if (p) wait.push(p); yield; }
  yield* programsReady(wait);
}
// 처음 그리기: 정점·뼈·그림자를 올리는 일을 물체 몇 개씩 나눠 한다. 나머지는 층 번호를 비워 잠시 뺀다
export function* drawSteps(R, scene, draw, ms = 22) {
  const L = [], fc = []; scene.traverse((o) => { if (o.isMesh || o.isPoints || o.isLine || o.isSprite) { L.push([o, o.layers.mask]); if (o.frustumCulled) { fc.push(o); o.frustumCulled = false; } } });
  try { for (const [o] of L) o.layers.mask = 0; let n = 12; for (let i = 0; i < L.length;) { const c = L.slice(i, i + n), t = performance.now(); for (const [o, m] of c) o.layers.mask = m; draw(); for (const [o] of c) o.layers.mask = 0; i += n; const d = performance.now() - t; n = Math.max(4, Math.min(160, Math.round(n * Math.max(0.4, Math.min(2, ms / d))))); yield; yield* gpuDone(R); } }
  finally { for (const [o, m] of L) o.layers.mask = m; for (const o of fc) o.frustumCulled = true; }
}
