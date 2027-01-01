// 손에 드는 첨단 장비: 전파 방해총(드론을 떨어뜨린다)과 벽 투시 레이더(벽 너머 사람을 거친 점과 거리로 보여 준다).
//  고르면 총을 멜빵에 두고 손에 든다. 왼쪽 누르고 있기 사용, 오른쪽 누르기 넣기. 들고 있지 않으면 아무 계산도 하지 않는다.
import * as THREE from 'three';
import { sfx, techLoop } from './audio.js';
import { techUI as UI } from './drone_ui.js';
import { TECH } from './data.js';
import { hud } from './ui.js';
import { bonePos } from './rig.js';
const PI = Math.PI, hyp = Math.hypot, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), rnd = (a, b) => a + Math.random() * (b - a);
const SND = { jam: ['jam-loop', 'jam-hit'], radar: ['rad-scan', 'rad-hit'] }, TIP = { jam: '드론을 겨누고 왼쪽 누르고 있기 · 오른쪽 누르기 넣기', radar: '벽이나 닫힌 문에 붙어 왼쪽 누르고 있기 · 오른쪽 누르기 넣기' };
const css = `#hgr{position:fixed;left:0;top:0;z-index:12;width:3.25rem;height:3.25rem;margin:-1.625rem 0 0 -1.625rem;pointer-events:none;display:none}#hgr circle{fill:none;stroke:rgba(10,12,13,.55);stroke-width:2.6}#hgr circle+circle{stroke:#d9c79a;stroke-width:1.5;transform:rotate(-90deg);transform-origin:center}
#hgf{position:fixed;z-index:11;width:13rem;height:9.25rem;margin:0 0 0 2.5rem;pointer-events:none;display:none;background:rgba(9,12,13,.8);border-radius:.1875rem;box-shadow:0 .25rem 1rem rgba(0,0,0,.35)}#hgf canvas{display:block;width:100%;height:100%}
#hgb{position:fixed;inset:0;z-index:10;pointer-events:none}#hgb i{position:absolute;left:0;top:0;width:4.6rem;height:3.4rem;margin:-1.7rem 0 0 -2.3rem;display:none;border-radius:50%;background:radial-gradient(closest-side,rgba(255,222,160,.95),rgba(248,176,86,.55) 40%,rgba(245,160,70,0))}`;
let D = null; // 화면 요소는 처음 들 때 한 번만 만든다
function dom() { if (D) return D; const mk = (id, h) => document.body.appendChild(Object.assign(document.createElement('div'), { id, innerHTML: h })); document.head.appendChild(Object.assign(document.createElement('style'), { textContent: css })); const r = mk('hgr', '<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="17"/><circle cx="20" cy="20" r="17" stroke-dasharray="0 200"/></svg>'), f = mk('hgf', '<canvas width="416" height="296"></canvas>'), b = mk('hgb', '<i></i>'.repeat(10)); const c = f.firstChild; D = { r, arc: r.querySelector('circle+circle'), f, c, x: c.getContext('2d'), b, tex: null }; return D; }
export function makeHand(T, X, I) {
  const { S, G } = X, { extra, compile, techMesh, skill } = I, H = { k: '', on: false, p: 0, hits: [], t: 0, wall: 0 }, P = () => S.player, MD = {}; let gun = null, tq = null, dr = 0, tip = 0, swp = 0;
  H.warm = (k) => MD[k] || (MD[k] = extra(k, SND[k], 1).then(async () => { if (T.off) return null; const g = techMesh(k); if (k === 'radar') { const s = g.getObjectByName('screen'); if (s) { const d = dom(); d.tex = new THREE.CanvasTexture(d.c); d.tex.colorSpace = THREE.SRGBColorSpace; d.tex.flipY = false; s.material = new THREE.MeshBasicMaterial({ map: d.tex, toneMapped: false }); draw(0); } } g.userData.hand = 1; await compile(g); return g; }));
  // 방해총은 총처럼 쥔다: 들던 총은 멜빵으로 넘기고 손 자세 계산이 이 총을 잡게 한다. 레이더는 두 손으로 가슴 앞에 든다
  const JUD = { wid: 'mk18', v2: 1, kind: 'jam', mz: 0.62, bz: -0.27, boreY: 0.05, hgb: -0.023, hgd: { x0: 0.1, x1: 0.31, top: 0.09, bot: -0.023, hw: 0.026 } };
  async function wear(k) { const g = await H.warm(k); if (!g || H.k !== k || T.off) return; const ud = P().mesh.userData; if (!ud.gun || !ud.gun.parent) return; unwear(); tq = g; ud.gun.parent.add(g); g.visible = true; if (k === 'jam') { g.userData = { ...JUD }; g.position.copy(ud.gun.position); g.quaternion.copy(ud.gun.quaternion); gun = { ud, g: ud.gun, sl: ud.sling, pv: ud.prevG }; const pi = ud.gun.userData.wid === 'g19'; if (pi) ud.gun.visible = false; else ud.sling = ud.gun; ud.gun = g; ud.prevG = null; } }
  function unwear() { if (tq) { tq.removeFromParent(); tq = null; } if (gun) { const { ud, g, sl } = gun; if (ud.gun && ud.gun.userData.kind === 'jam') { ud.gun = g; ud.sling = sl; g.visible = true; } gun = null; } }
  const VL = new THREE.Vector3(), VR = new THREE.Vector3(), VC = new THREE.Vector3();
  H.pose = (u, dt) => { const ud = u.mesh.userData, r = ud.rig, A = u.hgW || (u.hgW = { kind: 'pad', L: new THREE.Vector3(), R: new THREE.Vector3(), kn: 0, bend: 0, k: 0, knife: false, w: 0 }); A.w = Math.min(1, (H.hk = Math.min(1, (H.hk || 0) + dt / 0.4))); A.w = A.w * A.w * (3 - 2 * A.w); bonePos(r, 'chest', VC); const f = H.on && H.wall ? 0.07 : 0; A.L.set(VC.x + 0.165, VC.y - 0.09, VC.z + 0.36 + f); A.R.set(VC.x - 0.165, VC.y - 0.09, VC.z + 0.36 + f); if (tq) { bonePos(r, 'haL', VL); bonePos(r, 'haR', VR); tq.position.copy(VL).add(VR).multiplyScalar(0.5); tq.position.z += 0.075; tq.position.y += 0.02; tq.rotation.set(0.12, Math.atan2(VL.z - VR.z, -(VL.x - VR.x)) + PI, 0); tq.visible = H.hk > 0.5; } return A; };
  H.take = (k) => { if (H.k === k) { H.put(); return true; } H.put(1); const p = P(); H.k = k; H.p = 0; H.hk = 0; p.hg = k; p.reload = 0; X.gest(p, 'grab'); sfx.kit('pouch', 0.5); wear(k); UI.tip(TIP[k]); tip = 7; dom(); return true; };
  H.put = (q) => { if (!H.k) return; use(false); const p = P(); unwear(); H.k = ''; if (p) p.hg = ''; H.hits.length = 0; H.t = 0; if (D) { D.r.style.display = D.f.style.display = 'none'; for (const e of D.b.children) e.style.display = 'none'; } UI.tip(''); if (!q) sfx.kit('pouch', 0.4); };
  function use(v) { H.on = v; if (!v) { techLoop('t:jam-loop', 0); techLoop('t:rad-scan', 0); if (H.k === 'radar') H.p = 0; if (D) D.r.style.display = 'none'; } }
  H.down = (e) => { if (!H.k) return false; if (e.button === 2) { H.put(); return true; } if (e.button === 0) { H.on = true; return true; } return false; };
  document.addEventListener('mouseup', H.up = (e) => { if (e.button === 0 && H.on) use(false); });
  H.key = (c) => { if (!H.k) return false; if (c === 'Escape' || c === 'KeyQ') { H.put(); return true; } if (c === 'KeyR') return true; if (c === 'KeyG') H.put(1); return false; };
  // 바로 앞의 벽이나 닫힌 문까지 거리. 없으면 0
  function wallAt(p) { const s = Math.sin(p.ang), c = Math.cos(p.ang); for (let d = 0.2; d <= 1.75; d += 0.1) { const x = p.x + s * d, z = p.z + c * d; if (x < 0 || z < 0 || x >= G.W || z >= G.H) return 0; const i = Math.floor(x) + Math.floor(z) * G.W, q = G.door[i], O = q >= 0 && G.doors[q]; if (G.t[i] === 1 || (O && !O.open && !O.gone)) return d; } return 0; }
  function scan(p) {
    const L = new Set(S.units), out = []; if (S.z && S.z.list) for (const e of S.z.list) L.add(e); const s = Math.sin(p.ang), c = Math.cos(p.ang);
    for (const e of L) { if (!e.alive || e.team === 'blue' || e.hide) continue; const dx = e.x - p.x, dz = e.z - p.z, d = hyp(dx, dz), a = wrap(Math.atan2(dx, dz) - p.ang); if (d > TECH.radar.range || d < H.wall || Math.abs(a) > 0.88 || G.los(p.x, p.z, e.x, e.z)) continue; out.push({ e, ox: rnd(-0.35, 0.35), oz: rnd(-0.35, 0.35), d }); }
    out.sort((a, b) => a.d - b.d); H.hits = out.slice(0, 10); H.t = TECH.radar.hold; H.ax = p.x; H.az = p.z; H.aa = p.ang; H.sin = s; H.cos = c; sfx.any(['t:rad-hit'], out.length ? 0.5 : 0.22, out.length ? 1 : 0.7, { rev: 0 }); if (!out.length) hud.banner('', '벽 너머에 움직임 없음'); if (S.fd && S.fd.onScan) S.fd.onScan(out.map((o) => o.e)); H.n = (H.n || 0) + 1;
  }
  // 작은 부채꼴 화면: 손에 든 레이더의 화면에도 같은 그림이 뜬다
  function draw(dt) {
    const { x, c } = dom(), w = c.width, h = c.height, cx = w / 2, cy = h - 26, R = h - 58, a0 = 0.88; x.clearRect(0, 0, w, h); x.fillStyle = '#0b1011'; x.fillRect(0, 0, w, h); x.lineWidth = 1.5; x.font = '500 19px Pretendard, sans-serif'; x.textAlign = 'center';
    for (const m of [3, 6, 9]) { const r = R * m / 9; x.strokeStyle = 'rgba(190,205,196,.26)'; x.beginPath(); x.arc(cx, cy, r, -PI / 2 - a0, -PI / 2 + a0); x.stroke(); x.fillStyle = 'rgba(190,205,196,.6)'; x.fillText(m, cx + Math.sin(a0) * r + 15, cy - Math.cos(a0) * r + 9); }
    x.strokeStyle = 'rgba(190,205,196,.26)'; x.beginPath(); for (const s of [-1, 1]) { x.moveTo(cx, cy); x.lineTo(cx + Math.sin(a0) * R * s, cy - Math.cos(a0) * R); } x.stroke();
    if (H.wall) { const r = R * H.wall / 9; x.strokeStyle = 'rgba(226,230,224,.8)'; x.lineWidth = 3; x.beginPath(); x.arc(cx, cy, r, -PI / 2 - a0, -PI / 2 + a0); x.stroke(); }
    if (H.on && H.wall && H.p > 0 && H.p < 1) { swp += dt * 2.2; const a = Math.sin(swp * 2) * a0; const g = x.createLinearGradient(cx, cy, cx + Math.sin(a) * R, cy - Math.cos(a) * R); g.addColorStop(0, 'rgba(240,193,118,.1)'); g.addColorStop(1, 'rgba(240,193,118,.85)'); x.strokeStyle = g; x.lineWidth = 4; x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + Math.sin(a) * R, cy - Math.cos(a) * R); x.stroke(); }
    const f = Math.min(1, H.t / 0.8); if (H.t > 0) for (const o of H.hits) { const dx = o.e.x + o.ox - H.ax, dz = o.e.z + o.oz - H.az, r = Math.min(9, hyp(dx, dz)) / 9 * R, a = -wrap(Math.atan2(dx, dz) - H.aa), px = cx + Math.sin(a) * r, py = cy - Math.cos(a) * r, g = x.createRadialGradient(px, py, 1, px, py, 21); g.addColorStop(0, `rgba(255,222,160,${f})`); g.addColorStop(0.4, `rgba(240,170,80,${0.45 * f})`); g.addColorStop(1, 'rgba(240,160,70,0)'); x.fillStyle = g; x.fillRect(px - 22, py - 22, 44, 44); x.fillStyle = `rgba(238,240,235,${f})`; x.fillText(hyp(dx, dz).toFixed(0) + 'm', px, py - 17); }
    x.fillStyle = 'rgba(215,221,216,.85)'; x.textAlign = 'left'; x.fillText(H.t > 0 ? (H.hits.length ? `${H.hits.length}명` : '없음') : H.on && H.wall ? `재는 중 ${Math.round(clamp(H.p, 0, 1) * 100)}` : H.wall ? '준비됨' : '벽에 붙기', 12, 26); if (D.tex) D.tex.needsUpdate = true;
  }
  const _v = new THREE.Vector3(), scr = (x, y, z) => { _v.set(x, y, z).project((X.uiCam || X.camera)()); return _v.z < 1 ? [(_v.x + 1) / 2 * innerWidth, (1 - _v.y) / 2 * innerHeight] : null; };
  H.update = (dt) => {
    const p = P(); for (const k of ['jam', 'radar']) if (T.bat[k] < 1 && !(H.on && H.k === k)) T.bat[k] = Math.min(1, T.bat[k] + dt / 45); if (!H.k) return;
    if (p.down || p.act || p.th != null || p.swT > 0 || T.ctl || T.aim || S.state !== 'play' || S.cine || S.eod) return H.put(1); if (S.fd && (S.fd.open || S.fd.hq)) return H.put(1); if (S.hold || S.paused) { if (H.on) use(false); return; }
    if (tip > 0 && (tip -= dt) <= 0) UI.tip(''); let b = T.bat[H.k] ?? 1;
    if (H.k === 'jam') {
      let g = null, a = 0; if (H.on && b > 0) { T.bat.jam = b = Math.max(0, b - dt / (TECH.jam.bat * T.bk)); techLoop('t:jam-loop', 0.3); g = T.ed.n ? T.ed.jam(p, p.ang, dt, TECH.jam.range, TECH.jam.cone, skill('djam') ? 1.4 : 1) : null; a = g ? g.jam : 0;
        if (!g) for (const q of T.list) if (!q.D.bot && q.k !== 'rover' && (q.mode === 'auto' || q.mode === 'back' || q.mode === 'air' || q.mode === 'idle') && q.y > 0.4) { const d = hyp(q.x - p.x, q.z - p.z); const o = scr(q.x, q.y, q.z), near = o && hyp(o[0] - X.mouse.x, o[1] - X.mouse.y) < 55; if (d > 1.2 && d < TECH.jam.range && (near || Math.abs(wrap(Math.atan2(q.x - p.x, q.z - p.z) - p.ang)) < TECH.jam.cone) && G.los(p.x, p.z, q.x, q.z)) { q.jm = (q.jm || 0) + dt; q.roll = (q.roll || 0) + rnd(-0.12, 0.12); g = q; a = q.jm; if (q.jm >= 1) { q.jm = 0; q.mode = 'fall'; hud.banner('', `${q.D.n} — 내 방해 전파에 떨어졌다`); } break; } }
        if (g && a >= 1) sfx.any(['t:jam-hit'], 0.6, 1, { rev: 0.1 }); if (b <= 0) { use(false); hud.banner('', '방해총 배터리가 떨어졌다 — 잠시 뒤 다시'); } }
      const s = g && a < 1 && scr(g.x, g.y, g.z); D.r.style.display = s ? 'block' : 'none'; if (s) { D.r.style.transform = `translate(${s[0].toFixed(1)}px,${s[1].toFixed(1)}px)`; D.arc.setAttribute('stroke-dasharray', `${(a * 106.8).toFixed(1)} 200`); }
      return;
    }
    H.wall = wallAt(p); const still = hyp(p.vx || 0, p.vz || 0) < 0.6; if (H.t > 0) H.t -= dt;
    if (H.on && H.wall && still && b > 0.05 && H.p < 1) { H.p += dt / TECH.radar.sec * (skill('djam') ? 1.4 : 1); T.bat.radar = Math.max(0, b - dt * 0.05); techLoop('t:rad-scan', 0.34); if (H.p >= 1) { techLoop('t:rad-scan', 0); scan(p); } } else if (H.on && H.p < 1) { H.p = Math.max(0, H.p - dt * 1.5); techLoop('t:rad-scan', 0); if (S.time > (H.w || 0)) { H.w = S.time + 3; hud.banner('', !H.wall ? '벽이나 닫힌 문에 바짝 붙어야 한다' : b <= 0.05 ? '레이더 충전 중' : '멈춰 서야 잴 수 있다'); } }
    if (H.on && H.p >= 1 && H.t <= 0) H.p = 0;
    D.f.style.display = 'block'; const s = scr(p.x, 1.2, p.z); if (s) { D.f.style.left = Math.min(innerWidth * 0.8, s[0]) + 'px'; D.f.style.top = clamp(s[1] - 60, 60, innerHeight - 320) + 'px'; } if ((dr -= dt) <= 0) { dr = 0.07; for (const o of H.hits) { o.ox = clamp(o.ox + rnd(-0.05, 0.05), -0.4, 0.4); o.oz = clamp(o.oz + rnd(-0.05, 0.05), -0.4, 0.4); } draw(0.07); }
    const C = D.b.children; for (let i = 0; i < C.length; i++) { const o = H.t > 0 && H.hits[i], q = o && scr(o.e.x + o.ox, 0.6, o.e.z + o.oz), e = C[i]; if (!q) { if (e.style.display !== 'none') e.style.display = 'none'; continue; } e.style.display = 'block'; e.style.opacity = Math.min(1, H.t / 0.8) * (0.75 + 0.25 * Math.sin(S.time * 7 + i)); e.style.transform = `translate(${q[0].toFixed(1)}px,${q[1].toFixed(1)}px)`; }
  };
  H.hud = () => (H.k ? [H.k, TECH[H.k].n, Math.round((T.bat[H.k] ?? 1) * 20) * 5].join() : '');
  H.dispose = () => { H.put(1); document.removeEventListener('mouseup', H.up); };
  return H;
}
