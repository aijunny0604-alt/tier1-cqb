// 열화상 조준경: 달고 겨누면 앞쪽 원뿔 안에 보이는 산 사람의 몸이 열로 밝게 떠오른다.
//  같은 뼈대를 쓰는 겉옷 한 겹만 덧그린다(장면을 두 번 그리지 않는다). 벽 너머는 보이지 않는다. 달지 않으면 비용이 없다.
import * as THREE from 'three';
const MAX = 6, CONE = 0.27, NEAR = 3.5, FAR = 34, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const VS = `#include <common>
#include <skinning_pars_vertex>
varying float vF; varying float vH;
void main(){
#include <beginnormal_vertex>
#include <skinbase_vertex>
#include <skinnormal_vertex>
#include <defaultnormal_vertex>
#include <begin_vertex>
#include <skinning_vertex>
#include <project_vertex>
vF=abs(dot(normalize(transformedNormal),normalize(-mvPosition.xyz)));vH=(modelMatrix*vec4(transformed,1.)).y;gl_Position.z-=.0012*gl_Position.w;}`;
const FS = `uniform float uK;uniform float uT;varying float vF;varying float vH;
void main(){float h=smoothstep(.12,.95,vF);h*=mix(.72,1.,smoothstep(1.2,1.6,vH));vec3 c=mix(vec3(.17,.045,.02),mix(vec3(.5,.16,.045),vec3(.74,.52,.29),smoothstep(.6,1.,h)),smoothstep(0.,.55,h));gl_FragColor=vec4(c,uK*mix(.5,.78,h));
#include <colorspace_fragment>
}`;
export function makeThermal(T, X, I) {
  const { S, G } = X, act = new Map(); let t = 0, ready = 0; const E = { on: false, n: 0 };
  const mat = () => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: { uK: { value: 0 }, uT: { value: 0 } }, transparent: true, depthWrite: false });
  async function warm() { if (ready) return; ready = 1; const u = S.player, o = coat(u, mat()); if (!o) { ready = 2; return; } for (const m of o.L) m.visible = false; const g = new THREE.Group(); const s = o.L[0]; if (s) { const c = new THREE.SkinnedMesh(s.geometry, o.m); c.bind(s.skeleton, s.bindMatrix); g.add(c); await I.compile(g); } off(o); ready = 2; }
  function coat(u, m) { const src = []; if (!u.mesh) return null; u.mesh.traverse((q) => { if (q.isSkinnedMesh && q.visible && !q.userData.th && !/hair|lash|brow|eye|alpha/i.test((q.material && q.material.name) || '')) src.push(q); }); if (!src.length) return null; const L = src.map((q) => { const c = new THREE.SkinnedMesh(q.geometry, m); c.userData.th = 1; c.position.copy(q.position); c.quaternion.copy(q.quaternion); c.scale.copy(q.scale); c.bind(q.skeleton, q.bindMatrix); c.bindMode = q.bindMode; c.frustumCulled = false; c.castShadow = c.receiveShadow = false; c.renderOrder = 5; q.parent.add(c); return c; }); return { L, m, k: 0, want: 1 }; }
  function off(o, e) { if (!o.m) { if (e) e.heat = 0; return; } for (const c of o.L) c.removeFromParent(); o.m.dispose(); }
  E.clear = () => { for (const [e, o] of act) off(o, e); act.clear(); E.n = 0; };
  E.has = () => { const p = S.player; return !!(p && p.w && p.w.mods && p.w.mods.optic === 'therm' && !p.hg); };
  E.update = (dt) => {
    const on = E.has() && S.state === 'play' && !S.player.down && !T.ctl; if (!on && !act.size) { E.on = false; return; } if (on && !ready) warm(); E.on = on; if (ready < 2) return;
    if ((t -= dt) <= 0) { t = 0.12; const p = S.player, C = [], see = new Set(); if (on) { const L = S.z && S.z.list ? new Set([...S.units, ...S.z.list]) : S.units; for (const e of L) { if (!e.alive || e.team === 'blue' || e.hide || !e.mesh || !e.mesh.visible) continue; const dx = e.x - p.x, dz = e.z - p.z, d = Math.hypot(dx, dz); if (d < NEAR || d > FAR) continue; const a = Math.atan2(dx, dz) - p.ang; if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) > CONE + 0.4 / d || !G.los(p.x, p.z, e.x, e.z)) continue; C.push([d, e]); } }
      C.sort((a, b) => a[0] - b[0]); for (const [, e] of C.slice(0, MAX)) { see.add(e); if (!act.has(e)) { const o = e.mesh.traverse ? coat(e, mat()) : { k: 0, want: 1 }; if (o) act.set(e, o); } } for (const [e, o] of act) o.want = see.has(e) ? 1 : 0; E.n = act.size; }
    for (const [e, o] of act) { o.k = clamp(o.k + (o.want ? dt * 7 : -dt * 4), 0, 1); if (o.m) o.m.uniforms.uK.value = o.k * 0.95; else e.heat = o.k; if (!o.want && o.k <= 0 || (o.m && !e.mesh.parent) || !e.mesh) { off(o, e); act.delete(e); } }
  };
  return E;
}
