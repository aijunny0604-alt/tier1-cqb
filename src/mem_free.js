// 끝난 판의 뒷정리: 작전·도시·준비실을 떠나면 그 판에서만 쓴 형상·그림·재질·그림자판을 그래픽 카드와 메모리에서 조금씩 풀어 준다
// 무엇이 공용인가: 다음 판에도 다시 쓰는 것은 풀지 않는다. 공용을 풀면 다음에 들어갈 때 다시 올리느라 늦어진다
//   1) 각 파일이 share() 로 알려 준 보관함(불러온 모델, 총·옷·장비·물건·감염자 원본처럼 한 번 만들어 계속 쓰는 것)
//   2) 파일에서 불러온 그림(모두 보관함에 남아 있다). 판마다 새로 만드는 복제본은 푼다
//   3) 지금 열린 장면에도 있는 것
//   4) 풀었는데 다시 쓰인 것: three.js 가 저절로 다시 올리므로 화면은 멀쩡하고, 그때부터 공용으로 여긴다
// 셰이더는 풀지 않는다. 가짓수가 정해져 있고(약 220), 다시 만들면 들어갈 때 멈칫한다
import * as THREE from 'three';

const ROOT = [], KEEP = new WeakSet(), GONE = new WeakMap(), HOLD = new WeakSet(), PIN = new WeakSet(), REP = new Map(), bag = () => ({ geo: new Set(), mat: new Set(), tex: new Set(), obj: new Set(), rt: new Set(), li: [] });
let cur = bag(), old = [], busy = [], job = null; // busy: 지금 청소하는 중인 판들
export const memStat = { geo: 0, mat: 0, tex: 0, obj: 0, rt: 0, back: 0, runs: 0, tidy: 0, onBack: null, idle: () => !old.length && !job };
// 보관함 알리기: 나중에 채워지는 것도 있으므로 값이 아니라 보관함을 돌려주는 함수를 받는다
export const share = (f) => { ROOT.push(f); };

const FILE = new WeakMap(), isFile = (t) => { const i = t.image; return !!i && (typeof HTMLImageElement !== 'undefined' && i instanceof HTMLImageElement || typeof ImageBitmap !== 'undefined' && i instanceof ImageBitmap); };
// 같은 파일 그림을 판마다 복제해 쓰는 것(준비실 바닥, 해체 화면 바닥)은 첫 장만 공용이다
const fromFile = (t) => { if (!isFile(t)) return false; const a = FILE.get(t.source); if (!a) FILE.set(t.source, t.uuid); return !a || a === t.uuid; };
const isThrough = (t) => t.samples === 4 && t.texture.generateMipmaps && t.texture.minFilter === THREE.LinearMipmapLinearFilter; // 유리 뒤를 비추려고 three.js 가 장면마다 만드는 화면 크기 판
function forget(e) { const x = e.target; for (const b of [cur, ...old, ...busy]) for (const k of ['geo', 'mat', 'tex', 'obj', 'rt']) b[k].delete(x); }
// 재질을 풀어도 셰이더는 남도록 한 번 붙잡아 둔다. 그림자용 재질은 three.js 가 본 재질을 따라 스스로 풀므로, 풀림 알림에서 붙잡아야 빠지지 않는다
// 게임이 판마다 만들고 버리는 직접 쓴 셰이더는 알림에서 붙잡지 않는다. 매번 다른 것으로 세어져 셰이더가 끝없이 는다
let RR = null; const HELD = new WeakSet();
function pinMat(R, m) { const P = R.properties.has(m) && R.properties.get(m).programs; if (P) P.forEach((p) => { if (!PIN.has(p)) { PIN.add(p); p.usedTimes++; } }); }
function pin(e) { if (RR && !e.target.isShaderMaterial) pinMat(RR, e.target); }
// three.js 는 무엇이든 처음 올릴 때 '풀림 알림'을 걸어 둔다. 그 순간을 받아 적으면 이 판에서 올린 것이 빠짐없이 모인다
function watch(C, k, skip) {
  const add = C.prototype.addEventListener;
  C.prototype.addEventListener = function (ty, fn) {
    if (k === 'mat' && ty === 'dispose' && !HELD.has(this)) { HELD.add(this); add.call(this, ty, pin); } // three.js 보다 먼저 불려야 한다
    add.call(this, ty, fn); if (ty !== 'dispose' || fn === forget || KEEP.has(this) || skip && skip(this)) return;
    if (GONE.get(this) === memStat.runs) { GONE.delete(this); HOLD.add(this); } // 같은 판에서 잠깐 떼어 둔 것(집어넣은 총 따위): 이 판이 끝날 때까지만 둔다
    if (GONE.has(this)) { GONE.delete(this); KEEP.add(this); memStat.back++; if (memStat.onBack) memStat.onBack(this, k); return; }
    if (!cur[k].has(this)) { cur[k].add(this); add.call(this, 'dispose', forget); }
  };
}
watch(THREE.BufferGeometry, 'geo'); watch(THREE.Material, 'mat'); watch(THREE.InstancedMesh, 'obj');
watch(THREE.Texture, 'tex', (t) => t.isRenderTargetTexture || t.isDepthTexture || t.isCubeTexture || fromFile(t)); watch(THREE.WebGLRenderTarget, 'rt', (t) => !isThrough(t));

// 장면을 새로 만들기 바로 앞에서 부른다: 지금까지의 판을 정리할 목록으로 넘긴다
export function retire(scene) {
  if (!scene) return; cur.li = []; scene.traverse((o) => { if (o.isLight && o.shadow) cur.li.push(o); }); old.push(cur); cur = bag(); memStat.runs++;
}
// 보관함이나 장면을 훑어 그 안의 형상(정점 묶음까지)·재질·그림을 K 에 모은다
function* marks(R, v, seen, K, depth = 0) {
  if (!v || typeof v !== 'object' || seen.has(v) || ArrayBuffer.isView(v) || v.nodeType || depth > 9) return; seen.add(v);
  if (v.isBufferGeometry) { K.add(v); for (const k in v.attributes) K.add(v.attributes[k]); if (v.index) K.add(v.index); return; } if (v.isTexture) { K.add(v); return; }
  if (v.isMaterial) { K.add(v); for (const k in v) if (v[k] && v[k].isTexture) K.add(v[k]); for (const U of [v.uniforms, R.properties.has(v) && R.properties.get(v).uniforms]) if (U) for (const k in U) { const t = U[k] && U[k].value; if (t && t.isTexture) K.add(t); } return; }
  if (v.isObject3D) { const L = []; v.traverse((o) => L.push(o)); for (const o of L) { if (o.isInstancedMesh) K.add(o); if (o.skeleton && o.skeleton.boneTexture) K.add(o.skeleton.boneTexture); yield* marks(R, o.geometry, seen, K); for (const m of [].concat(o.material || [], o.customDepthMaterial || [])) yield* marks(R, m, seen, K); yield; } return; }
  if (v instanceof Map || v instanceof Set || Array.isArray(v)) { for (const x of v.values()) { if (typeof x === 'number') return; yield* marks(R, x, seen, K, depth + 1); } return; }
  for (const k in v) if (k !== 'parser' && k !== 'animations' && k !== 'userData') yield* marks(R, v[k], seen, K, depth + 1);
}
// 직접 쓴 셰이더는 글이 같은 재질 하나를 남겨야 다음에도 같은 것으로 알아본다
function dropMat(R, m) {
  if (!R.properties.has(m)) return false; pinMat(R, m);
  if (m.isShaderMaterial) { const k = m.vertexShader + '\n//\n' + m.fragmentShader; if (!REP.has(k)) { REP.set(k, m); KEEP.add(m); return false; } } m.dispose(); return true;
}
// 총 조립처럼 정점을 공용 형상과 나눠 쓰는 형상은, 나눠 쓰는 것을 잠시 떼어 두고 제 것만 푼다
function dropGeo(g, LV) {
  const at = g.attributes, ix = g.index, own = {}; for (const k in at) if (!KEEP.has(at[k]) && !LV.has(at[k])) own[k] = at[k]; g.attributes = own; if (ix && (KEEP.has(ix) || LV.has(ix))) g.index = null; try { g.dispose(); } finally { g.attributes = at; g.index = ix; }
}
const roots = function* (R, seen) { for (const f of ROOT) { let v = null; try { v = f(); } catch (e) { console.warn('보관함', e); } yield* marks(R, v, seen, KEEP); yield; } };
function* free(R, L, LV, same) { // same: 지금 판을 청소하는 중(장면에 있으면 건너뛰기만 한다). 아니면 두 판에 걸쳐 쓰인 것이므로 공용이다
  for (const [k, l] of L) for (const x of l) { if (KEEP.has(x) || same && HOLD.has(x)) continue; if (LV.has(x)) { if (!same) KEEP.add(x); continue; } if (k === 'mat') { if (!dropMat(R, x)) continue; } else if (k === 'geo') dropGeo(x, LV); else x.dispose(); GONE.set(x, same ? memStat.runs : -1); memStat[k]++; yield; }
}
const KS = ['obj', 'geo', 'mat', 'tex'];
// 치울 목록은 맨 처음에 떼어 둔다. 훑는 데 여러 화면이 걸리므로, 그 사이에 판을 나가면 방금 떠난 판이 목록에 섞여 통째로 공용으로 찍힌다
function* sweep(R, scene) {
  const L = busy = old, LV = new Set(); old = []; yield* roots(R, new Set()); yield* marks(R, scene, new Set(), LV);
  for (const b of L) { for (const l of b.li) { l.dispose(); yield; } for (const t of b.rt) { t.dispose(); memStat.rt++; yield; } yield* free(R, KS.map((k) => [k, [...b[k]]]), LV, false); }
  busy = [];
}
// 한 판이 길어질 때: 이미 올렸지만 장면에서 빠진 것(치운 시체·물건·부서진 문 조각·갈아 끼운 총)을 가끔 찾아 푼다
function* tidy(R, scene) {
  const L = KS.map((k) => [k, [...cur[k]]]), LV = new Set(); yield* roots(R, new Set()); yield* marks(R, scene, new Set(), LV); memStat.tidy++; yield* free(R, L, LV, true);
}
// 한 화면에 1ms 남짓만 일한다. scene: 지금 열린 장면
let next = 0; const EVERY = 45000;
export function freeTick(R, scene) {
  RR = R; const t = performance.now(); if (!job) { if (old.length) job = sweep(R, scene); else if (t > next) job = tidy(R, scene); else return; next = t + EVERY; } const ms = old.length || busy.length ? 1.2 : 0.8;
  try { do { if (job.next().done) { job = null; return; } } while (performance.now() - t < ms); } catch (e) { console.warn('뒷정리', e); job = null; busy = []; }
}
