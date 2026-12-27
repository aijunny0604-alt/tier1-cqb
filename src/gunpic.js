// 총 그림: 지금 달린 부품 그대로 한 번만 찍어 부품 조합별로 보관하고 다시 쓴다.
// 찍는 일은 조립 → 셰이더 준비 → 그림 올리기 → 찍기 → 옮기기로 나눠 한 화면에 한 걸음씩 한다. 다 되기 전에는 고정 그림이 대신한다
import * as THREE from 'three';
import { modsOf } from './gunmods.js';
import { DEFM } from './rpg.js';
import { kitReady, PARTS } from './gunparts.js';
import { GIU } from './gi.js';
const U = 'assets/ui/', ID = new Map(), L = [], Q = [], W = 640, H = 240;
// g: { w: 총, m: 달린 부품 }. 주소 뒤의 #g번호 로 화면에 이미 나온 그림을 찾아 갈아 끼운다
export function gunSrc(g) {
  const base = `${U}w_${g.w}.webp`; if (!g.m || g.w === 'ak' || g.w === 'uzi') return base;
  const md = modsOf({ mods: { [g.w]: { ...DEFM, ...g.m } } }, g.w), k = g.w + '|' + Object.keys(md).sort().map((s) => (typeof md[s] === 'object' ? JSON.stringify(md[s]) : md[s])).join(',');
  let i = ID.get(k); if (i === undefined) { i = L.length; ID.set(k, i); L.push({ w: g.w, md, url: '', st: 0 }); Q.push(i); }
  return L[i].url || `${base}#g${i}`;
}
// 손에 든 총: 매 화면 부르므로 다 찍힌 주소는 기억해 둔다
let hw = null, hm = null, hu = '';
export function heldSrc(w) { if (w === hw && w.mods === hm) return hu; const u = gunSrc({ w: w.id, m: w.mods }); if (u.startsWith('blob:')) { hw = w; hm = w.mods; hu = u; } return u; }
export const gunPicBusy = () => Q.length > 0 || !!job;
let job = null, ps = null;
function rig() {
  const s = new THREE.Scene(), h = new THREE.HemisphereLight(0xe4eaee, 0x4a443b, 1.0), a = new THREE.DirectionalLight(0xfff1de, 2.6), b = new THREE.DirectionalLight(0xbcd2e6, 1.1); a.position.set(-2, 3.4, 2.2); b.position.set(-1.5, 0.4, -3); s.add(h, a, b); s.environmentIntensity = 0.75;
  return { s, c: new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 20), rt: new THREE.WebGLRenderTarget(W, H, { samples: 4, type: THREE.FloatType }), buf: new Float32Array(W * H * 4), cc: new THREE.Color() };
}
function withTarget(R, f) { // 화면 설정을 잠깐 바꿨다가 그대로 되돌린다
  const rt = R.getRenderTarget(), ca = R.getClearAlpha(), am = R.shadowMap.autoUpdate, nu = R.shadowMap.needsUpdate, sv = GIU.uSV.value; R.getClearColor(ps.cc); R.shadowMap.autoUpdate = R.shadowMap.needsUpdate = false; GIU.uSV.value = 0;
  try { R.setClearColor(0, 0); R.setRenderTarget(ps.rt); return f(); } finally { R.setRenderTarget(rt); R.setClearColor(ps.cc, ca); R.shadowMap.autoUpdate = am; R.shadowMap.needsUpdate = nu; GIU.uSV.value = sv; }
}
const shared = (g) => Object.values(PARTS).some((P) => Object.values(P).some((q) => q && (q.o === g || q.g === g))); // 구형 총의 확장 탄창처럼 그때그때 만든 형상만 버린다
function done(j) { if (job !== j) return; job = null; if (ps && j.m) { ps.s.remove(j.m); const g = j.m.userData.modG; if (g) g.traverse((o) => { if (o.isMesh && !shared(o.geometry)) o.geometry.dispose(); }); } }
function fail(j, e) { j.o.st = -1; console.warn('총 그림 실패', j.o.w, e); done(j); }
export function gunPicStep(R, env, make) { // 한 화면에 한 번
  if (!job && !Q.length || kitReady()) return; const j = job;
  if (!j) { const o = L[Q.shift()]; ps = ps || rig(); try { const m = make(o.w, o.md); if (!m) { o.st = -1; return; } m.position.set(0, 0, 0); m.rotation.set(0, 0, 0); m.traverse((q) => { if (q.isMesh) q.frustumCulled = false; if ((q.isSprite || q.isLight || q.isLine) && q.visible) q.visible = false; }); job = { o, m, st: 1 }; } catch (e) { o.st = -1; console.warn('총 그림 실패', o.w, e); } return; }
  if (j.st === 1) { // 셰이더는 막힘 없이 뒤에서
    j.st = 0; ps.s.environment = env; ps.s.add(j.m); j.m.updateMatrixWorld(true); const bb = new THREE.Box3().setFromObject(j.m), c = bb.getCenter(new THREE.Vector3()), z = bb.getSize(new THREE.Vector3()), k = Math.max(z.z / W * H, z.y) * 0.52, C = ps.c;
    C.top = k; C.bottom = -k; C.right = k * W / H; C.left = -C.right; C.position.set(c.x - 4, c.y, c.z); C.lookAt(c); C.updateProjectionMatrix(); C.updateMatrixWorld(true);
    j.tx = new Set(); j.m.traverse((o) => { if (o.isMesh && o.visible) for (const m of [].concat(o.material)) for (const n in m) { const t = m[n]; if (t && t.isTexture && t.image) j.tx.add(t); } }); j.tx = [...j.tx];
    withTarget(R, () => R.compileAsync(ps.s, C)).then(() => { j.st = 2; }, (e) => fail(j, e)); return;
  }
  if (j.st === 2) { const t = j.tx.shift(); if (t) { R.initTexture(t); return; } j.st = 0; try { withTarget(R, () => { R.clear(); R.render(ps.s, ps.c); }); R.readRenderTargetPixelsAsync(ps.rt, 0, 0, W, H, ps.buf).then(() => { j.st = 3; }, (e) => fail(j, e)); } catch (e) { fail(j, e); } return; }
  if (j.st === 3) { j.st = 0; try { develop(j); } catch (e) { fail(j, e); } }
}
let wk = null;
function develop(j) { // 다듬기는 일꾼이 한다(gunpic.worker.js)
  wk = wk || new Worker(new URL('./gunpic.worker.js', import.meta.url), { type: 'module' });
  wk.onerror = (e) => fail(j, e.message); wk.onmessage = (e) => { const f = e.data; if (!f) return fail(j, '빈 그림'); j.o.url = URL.createObjectURL(f); j.o.st = 1; const i = L.indexOf(j.o); document.querySelectorAll(`img[src$="#g${i}"]`).forEach((m) => { m.src = j.o.url; }); done(j); };
  const b = ps.buf; ps.buf = new Float32Array(W * H * 4); wk.postMessage(b, [b.buffer]);
}
