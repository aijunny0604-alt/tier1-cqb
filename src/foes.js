// 새 적과 류건 결전: 방패 든 자, 투척병, 류건의 세 토막 싸움, 그에 맞선 대원들의 움직임과 메딕
// 체력이나 방호를 늘리지 않는다. 방패는 앞만 막고, 투척은 떨어질 자리를 먼저 보여 주고, 류건은 자리를 옮겨 다닌다
import * as THREE from 'three';
import { sfx } from './audio.js';
import { hud } from './ui.js';
import { A } from './assets.js';
import { SHIELD, TOSS, BOSS } from './outfit.js';
const PI = Math.PI, hyp = Math.hypot, rnd = (a, b) => a + Math.random() * (b - a), cl = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = (d) => { d %= PI * 2; return d > PI ? d - PI * 2 : d < -PI ? d + PI * 2 : d; };
export const ROLE = { shield: { fit: SHIELD, w: 'g19', loot: 'uzi' }, toss: { fit: TOSS }, boss: { fit: BOSS, w: 'hk416' } };

// ───────── 방패 모양 (한 번 만들어 계속 쓴다) ─────────
const KEPT = {}; export const kept = () => [KEPT];
const SW = 0.33, SH = 1.06, BEND = 0.13; // 반폭, 높이, 양옆이 뒤로 휜 깊이
const bendZ = (x) => -BEND * (x / SW) * (x / SW);
function halfW(y, r = 0.075) { const a = y < r ? r - y : y > SH - r ? y - SH + r : 0; return SW - r + Math.sqrt(Math.max(0, r * r - a * a)); }
function shell(x0, x1, y0, y1, off, nu, nv, round) { // 휜 판의 한 겹
  const P = [], U = [], I = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const y = y0 + (y1 - y0) * j / nv, w = round ? halfW(y) / SW : 1, x = (x0 + (x1 - x0) * i / nu) * w; P.push(x, y, bendZ(x) + off); U.push(x / SW / 2 + 0.5, y / SH); }
  const n = nu + 1; for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * n + i; I.push(a, a + 1, a + n + 1, a, a + n + 1, a + n); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return g;
}
function rim(f, b, n, m) { // 앞판과 뒤판 사이 테두리
  const L = []; for (let i = 0; i <= n; i++) L.push(i); for (let j = 1; j <= m; j++) L.push(j * (n + 1) + n); for (let i = n - 1; i >= 0; i--) L.push(m * (n + 1) + i); for (let j = m - 1; j > 0; j--) L.push(j * (n + 1));
  const p = f.attributes.position, q = b.attributes.position, P = [], I = []; L.forEach((k) => { P.push(p.getX(k), p.getY(k), p.getZ(k), q.getX(k), q.getY(k), q.getZ(k)); }); const N = L.length; for (let i = 0; i < N; i++) { const a = i * 2, c = ((i + 1) % N) * 2; I.push(a, a + 1, c + 1, a, c + 1, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
function paint() { // 앞면: 바랜 짙은 회녹색 도장, 벗겨진 모서리, 탄 자국, 손으로 그은 흰 빗금
  const c = document.createElement('canvas'), W = c.width = 512, H = c.height = 820, x = c.getContext('2d'), r = document.createElement('canvas'); r.width = W; r.height = H; const y = r.getContext('2d');
  let s = 7; const R = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  x.fillStyle = '#3d443f'; x.fillRect(0, 0, W, H); y.fillStyle = 'rgb(0,176,40)'; y.fillRect(0, 0, W, H);
  for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(${R() < 0.5 ? '20,24,22' : '104,112,98'},${0.03 + R() * 0.06})`; x.beginPath(); x.ellipse(R() * W, R() * H, 10 + R() * 70, 6 + R() * 40, R() * 3, 0, 7); x.fill(); }
  // 넓은 빗금 두 줄: 붓 자국이 갈라진다
  for (const [a, b] of [[0.6, 0.3], [0.84, 0.54]]) for (let k = 0; k < 26; k++) { const o = (k / 26 - 0.5) * 74, d = R() * 22; x.strokeStyle = `rgba(214,206,184,${0.5 + R() * 0.42})`; x.lineWidth = 2.5 + R() * 2.6; x.beginPath(); x.moveTo(16 + d, H * a + o + 6); x.quadraticCurveTo(W * 0.5, H * (a + b) / 2 + o + R() * 6, W - 16 - R() * 46, H * b + o); x.stroke(); }
  const chip = (cx, cy, q) => { x.fillStyle = 'rgba(158,160,154,.85)'; y.fillStyle = 'rgb(0,96,190)'; for (const g of [x, y]) { g.beginPath(); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283, d = q * (0.5 + 0.5 * Math.abs(Math.sin(i * 2.7 + cx))); g[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * d, cy + Math.sin(a) * d); } g.fill(); } };
  for (let i = 0; i < 150; i++) { const e = R() * 4 | 0, t = R(); chip(e === 0 ? t * W : e === 1 ? t * W : e === 2 ? R() * 14 : W - R() * 14, e === 0 ? R() * 16 : e === 1 ? H - R() * 26 : t * H, 3 + R() * 9); }
  for (let i = 0; i < 46; i++) { x.strokeStyle = `rgba(172,174,166,${0.14 + R() * 0.3})`; x.lineWidth = 0.8 + R() * 1.4; const a = R() * W, b = R() * H, l = 20 + R() * 90, q = R() * 1.2 - 0.3; x.beginPath(); x.moveTo(a, b); x.lineTo(a + Math.cos(q) * l, b + Math.sin(q) * l); x.stroke(); }
  for (let i = 0; i < 9; i++) { const a = 60 + R() * (W - 120), b = H * (0.32 + R() * 0.6), q = 7 + R() * 7; x.fillStyle = 'rgba(18,19,18,.55)'; x.beginPath(); x.arc(a, b, q * 2.1, 0, 7); x.fill(); chip(a, b, q * 1.25); x.fillStyle = '#17191a'; x.beginPath(); x.arc(a, b, q * 0.5, 0, 7); x.fill(); }
  const g = x.createLinearGradient(0, H * 0.72, 0, H); g.addColorStop(0, 'rgba(52,44,32,0)'); g.addColorStop(1, 'rgba(46,38,28,.62)'); x.fillStyle = g; x.fillRect(0, 0, W, H); // 아래로 갈수록 흙먼지
  const t = new THREE.CanvasTexture(c), u = new THREE.CanvasTexture(r); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = u.anisotropy = 8; return [t, u];
}
function shieldKit() {
  if (KEPT.k) return KEPT.k; const [map, rm] = paint(), M = (o) => new THREE.MeshStandardMaterial(o);
  const front = M({ map, roughnessMap: rm, metalnessMap: rm, roughness: 1, metalness: 1, envMapIntensity: 0.6 }), back = M({ color: 0x1b1d1c, roughness: 0.92 }), edge = M({ color: 0x8f938c, roughness: 0.42, metalness: 0.75, envMapIntensity: 0.8 }), dark = M({ color: 0x232626, roughness: 0.5, metalness: 0.6, envMapIntensity: 0.6 }), glass = M({ color: 0x20312f, roughness: 0.07, metalness: 0.25, envMapIntensity: 1.5 });
  const n = 18, m = 26, f = shell(-SW, SW, 0, SH, 0.012, n, m, 1), b = shell(-SW, SW, 0, SH, -0.012, n, m, 1), bi = b.index.array; for (let i = 0; i < bi.length; i += 3) { const t = bi[i]; bi[i] = bi[i + 1]; bi[i + 1] = t; } b.computeVertexNormals();
  const L = [[f, front], [b, back], [rim(f, b, n, m), edge]], bar = (x0, x1, y0, y1, o, k) => L.push([shell(x0, x1, y0, y1, o, 10, 2), k]);
  bar(-0.215, 0.215, 0.715, 0.9, 0.019, dark); bar(-0.185, 0.185, 0.742, 0.873, 0.026, glass); // 두꺼운 창
  for (const [a, c, d, e] of [[-0.215, 0.215, 0.9, 0.915], [-0.215, 0.215, 0.7, 0.715]]) bar(a, c, d, e, 0.03, edge); for (const s of [-1, 1]) bar(s < 0 ? -0.215 : 0.2, s < 0 ? -0.2 : 0.215, 0.7, 0.915, 0.03, edge);
  const cyl = (r, h, x, y, z, rx, rz, k) => { const g = new THREE.CylinderGeometry(r, r, h, 12); if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); g.translate(x, y, z); L.push([g, k]); };
  for (const [x, y] of [[-0.24, 0.93], [0.24, 0.93], [-0.24, 0.68], [0.24, 0.68], [-0.27, 0.36], [0.27, 0.36], [-0.27, 0.12], [0.27, 0.12], [0, 0.6], [0, 0.42]]) cyl(0.013, 0.016, x, y, bendZ(x) + 0.017, PI / 2, 0, edge); // 볼트
  cyl(0.014, 0.17, 0, 0.51, -0.075, 0, 0, dark); for (const y of [0.43, 0.59]) cyl(0.01, 0.07, 0, y, -0.042, PI / 2, 0, dark); // 손잡이
  // 재질별로 합친다
  const by = new Map(); for (const [g0, k] of L) { const g = g0.index ? g0.toNonIndexed() : g0; (by.get(k) || by.set(k, []).get(k)).push(g); }
  const out = []; for (const [k, a] of by) { let N = 0; for (const g of a) N += g.attributes.position.count; const P = new Float32Array(N * 3), Q = new Float32Array(N * 3), U = new Float32Array(N * 2); let o = 0; for (const g of a) { P.set(g.attributes.position.array, o * 3); Q.set(g.attributes.normal.array, o * 3); if (g.attributes.uv) U.set(g.attributes.uv.array, o * 2); o += g.attributes.position.count; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Q, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); out.push([g, k]); }
  return (KEPT.k = out);
}
export function shieldMesh() { const g = new THREE.Group(); for (const [a, b] of shieldKit()) { const m = new THREE.Mesh(a, b); m.castShadow = m.receiveShadow = true; g.add(m); } return g; }

// 바닥에 그리는 떨어질 자리: 얇은 테 하나와, 터질 때까지 조여드는 안쪽 테
function markMesh() {
  const g = new THREE.Group(), geo = KEPT.r0 || (KEPT.r0 = new THREE.RingGeometry(0.975, 1, 72).rotateX(-PI / 2)), geo1 = KEPT.r1 || (KEPT.r1 = new THREE.RingGeometry(0.955, 1, 60).rotateX(-PI / 2)), dot = KEPT.r2 || (KEPT.r2 = new THREE.CircleGeometry(1, 48).rotateX(-PI / 2)), M = (o) => new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: o, depthWrite: false });
  const a = new THREE.Mesh(geo, M(0.9)), b = new THREE.Mesh(geo1, M(0.75)), c = new THREE.Mesh(dot, M(0.1)); a.renderOrder = b.renderOrder = c.renderOrder = 5; a.position.y = 0.05; b.position.y = 0.052; c.position.y = 0.045; g.add(c, a, b); g.userData = { a, b, c }; g.visible = false; return g;
}

const THIRD = 1 / 3, DECK = { x0: 142, x1: 154, z0: 5, z1: 53 }; // 배 위에서 류건이 오가는 칸
export function makeFoes(X) { // X: { S, G, scene, radio, hear, blast, decal, damage, shotFx, nav, turn, openDoor, startAct, bangMesh, move, feel, mouse }
  const { S, G, scene } = X, MK = Array.from({ length: 4 }, () => { const m = markMesh(); scene.add(m); return { m, on: 0 }; }), lost = [], F = { log: [], n: { block: 0, toss: 0, aid: 0 } }; let still = { x: 0, z: 0, t: 0 }, tossT = 0;
  const live = (e) => e.alive && !e.cuffed && e.state !== 'surrender', dist = (a, b) => hyp(a.x - b.x, a.z - b.z), mates = () => S.mates.filter((m) => m.alive && !m.down), vol = (x, z, v, k) => Math.max(0.06, v - X.hear(x, z).d / k);

  // ───────── 갖추기 ─────────
  F.fit = (e, role) => { e.role = role; const R = ROLE[role]; if (R.loot) e.loot = R.loot; e.torch = false; if (role === 'shield') { e.kind = 'guard'; const g = shieldMesh(); g.rotation.order = 'YXZ'; e.mesh.add(g); e.shd = { m: g, k: 1, r: 0, y: 1, L: new THREE.Vector3(0.1, 1.1, 0.36) }; e.spreadMul *= 1.15; } if (role === 'toss') { e.kind = 'guard'; e.nade = 3; e.tossAt = 0; } if (role === 'boss') e.bo = { ph: 1, t: 0, fl: 2 * THIRD, n: 0, to: null, path: null, rp: 0, st: 0, seen: 0 }; };

  // ───────── 방패 ─────────
  const open = (e) => e.stun > 0 || e.shd.k < 0.6; // 방패가 내려간 틈
  F.front = (u, e) => !!e.shd && !open(e) && Math.cos(wrap(Math.atan2(u.x - e.x, u.z - e.z) - (e.va ?? e.ang))) > 0.52; // 그 자리에서 쏘면 막히나
  F.stop = (e, dx, dz) => { if (!e.shd || open(e) || !live(e)) return false; const a = e.va ?? e.ang; return -(dx * Math.sin(a) + dz * Math.cos(a)) > 0.52; };
  F.spark = (e, dx, dz, own) => { // 막힌 탄: 불꽃과 쇳소리, 든 사람이 움찔한다
    F.n.block++; e.shT = S.time; e.shd.r = 1; const x = e.x - dx * 0.5, z = e.z - dz * 0.5; S.FX.gun.wall(x + rnd(-0.12, 0.12) * dz, rnd(0.75, 1.5), z + rnd(-0.12, 0.12) * dx, -dx, -dz, true); if (S.time > (e.shS || 0)) { e.shS = S.time + 0.05; const h = X.hear(e.x, e.z); sfx.impact(Math.max(0.06, 0.5 - h.d / 40), 'metal', h); }
    if (e.state === 'idle') { e.state = 'alert'; e.lkx = x - dx * 6; e.lkz = z - dz * 6; } if (own) { e.fhT = S.time; hud.hitmark(X.mouse.x, X.mouse.y, false, true); if (!F.tip && S.time > (F.tipT || 0)) { F.tip = 1; hud.hint('방패는 앞만 막는다 · 옆으로 돌거나 섬광탄(G)으로 내리게 한다'); } }
  };
  F.block = (u, e, dx, dz, bt, w, k, n) => { if (!F.stop(e, dx, dz)) return false; X.shotFx(u, dx, dz, Math.max(0.2, bt - 0.45), e, k, n); if (k < 3) F.spark(e, dx, dz, u.isPlayer); else e.shT = S.time; return true; };
  const vb = new THREE.Vector3();
  function hold(e, dt) { // 방패 자세: 손과 가슴 높이를 따라가고, 어질하면 옆으로 처진다
    const d = e.shd, dn = e.stun > 0, up = dn ? 0 : 1; d.k += cl(up - d.k, -dt * 5, dt * 2.2); d.r *= Math.exp(-dt * 13); const rig = e.mesh.userData.rig; if (rig && rig.B.chest && e.mesh.visible) { X.bone(rig, 'chest', vb); d.y += (vb.y - d.y) * Math.min(1, dt * 14); d.cz = vb.z; }
    const k = d.k, q = k * k * (3 - 2 * k), idle = e.state === 'idle' ? 1 : 0; d.i = (d.i || 0) + (idle - (d.i || 0)) * Math.min(1, dt * 5); const m = d.m; m.position.set(0.085 + 0.24 * (1 - q) + 0.1 * d.i, d.y - 0.71 - 0.3 * (1 - q) - 0.1 * d.i, (d.cz || 0) + 0.45 - 0.13 * (1 - q) - d.r * 0.045); m.rotation.set(-0.13 + 0.42 * (1 - q) + d.r * 0.05, 0.05 + 0.85 * (1 - q) + 0.32 * d.i, 0.3 * (1 - q));
    m.updateMatrix(); d.L.set(0, 0.51, -0.075).applyMatrix4(m.matrix);
  }
  function shield(e, dt) { // 앞을 가리고 천천히 다가온다. 맞는 동안은 버티고 선다
    const tx = e.lkx, tz = e.lkz, d = hyp(tx - e.x, tz - e.z), off = X.turn(e, Math.atan2(tx - e.x, tz - e.z), 1.75, dt), pin = S.time - (e.shT ?? -9) < 0.4; e.cr = false; e.react -= dt;
    if (e.state === 'engage' && !e.sees && (e.lost += dt) > 1.6) e.state = 'alert';
    const near = e.sees ? 2.4 : 0.8; if (d > near && !pin && off < 0.7) { X.nav(e, tx, tz, dt, 1.15); if (!e.moving) e.navW = (e.navW || 0) + dt; } else e.moving = false;
    if (!e.sees && d <= near) { e.idT = (e.idT || 0) + dt; if (e.idT > 9) { e.idT = 0; e.state = 'idle'; e.sus = 0; e.goal = null; } } else e.idT = 0;
    if (e.sees && e.react <= 0 && off < 0.2 && !pin) { if (e.burst > 0) { if (X.shoot(e, e.ang)) e.burst--; if (e.burst <= 0) { e.pause = rnd(0.9, 1.6); e.ammo = e.w.mag; } } else if ((e.pause -= dt) <= 0) e.burst = 2 + ((Math.random() * 2) | 0); }
    return true;
  }
  function fall(e) { // 쓰러지거나 투항하면 방패가 바닥에 넘어진다
    const d = e.shd, m = d.m; e.shd = null; e.mesh.updateMatrixWorld(true); const p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(); m.matrixWorld.decompose(p, q, s); e.mesh.remove(m); if (!S.units.includes(e)) return; m.position.copy(p); m.quaternion.copy(q); scene.add(m); m.visible = e.mesh.visible; const a = (e.va ?? e.ang) + rnd(-0.5, 0.5), l = 0.35, fx = p.x + Math.sin(a) * l, fz = p.z + Math.cos(a) * l, ok = !G.circleBlocked(fx, fz, 0.3);
    lost.push({ e, m, t: 0, p, q, p1: new THREE.Vector3(ok ? fx : e.x, 0.03, ok ? fz : e.z), q1: new THREE.Quaternion().setFromEuler(new THREE.Euler(-PI / 2, a + PI, 0, 'YXZ')) });
  }
  function falling(dt) { for (let i = lost.length - 1; i >= 0; i--) { const o = lost[i]; if (!S.units.includes(o.e)) { scene.remove(o.m); lost.splice(i, 1); continue; } o.m.visible = o.e.mesh.visible || !!o.sn; if (o.m.visible) o.sn = 1; if (o.t >= 1) continue; const t0 = o.t; o.t = Math.min(1, o.t + dt / 0.55); const k = o.t * o.t; o.m.position.lerpVectors(o.p, o.p1, k); o.m.position.y = o.p.y + (o.p1.y - o.p.y) * k; o.m.quaternion.slerpQuaternions(o.q, o.q1, k); if (t0 < 1 && o.t >= 1) { const h = X.hear(o.p1.x, o.p1.z); sfx.impact(Math.max(0.08, 0.6 - h.d / 34), 'metal', h); } } }

  // ───────── 투척 ─────────
  const RAD = (fr) => (fr ? 3.4 : 4.4); // 이 안에 있으면 다치거나 눈이 먼다
  function windUp(e, tx, tz, frag) { // 자리를 정하고 표시부터 띄운다. 자리는 던질 때까지 바뀌지 않는다
    const q = MK.find((k) => !k.on); if (!q) return false; const l = hyp(tx - e.x, tz - e.z) || 1, dx = (tx - e.x) / l, dz = (tz - e.z) / l, d = Math.min(l, G.ray(e.x, e.z, dx, dz, l + 0.4) - 0.35); if (d < 2.5) return false; tx = e.x + dx * d; tz = e.z + dz * d;
    Object.assign(q, { on: 1, x: tx, z: tz, frag, e, t: 0, T: 0.85 + 0.12 + (frag ? 1.75 : 1.6), R: RAD(frag), b: null }); e.tw = q; e.th = 0; e.hold = true; e.fireCd = Math.max(e.fireCd, 1); e.moving = false; tossT = S.time + 6; F.n.toss++; const c = frag ? 0xff8d45 : 0xe8e3d0, u = q.m.userData; for (const k of ['a', 'b', 'c']) u[k].material.color.setHex(c); q.m.position.set(tx, 0, tz); q.m.visible = true; q.m.scale.setScalar(q.R);
    sfx.foley('pin', null, vol(e.x, e.z, 0.75, 26), {}); const h = hyp(tx - S.player.x, tz - S.player.z); if (h < q.R + 1.5) { const m = mates()[0]; if (S.time > (F.shT || 0)) { F.shT = S.time + 9; if (m) X.radio(m.call, frag ? '수류탄! 자리 옮겨!' : '섬광탄 온다! 물러서!'); if (!F.tip2) { F.tip2 = 1; hud.hint('바닥의 테는 투척물이 떨어질 자리 · 테 밖으로 걸어 나가면 된다'); } } } return true;
  }
  function drop(q) { q.on = 0; q.m.visible = false; if (q.e && q.e.tw === q) q.e.tw = null; }
  function winding(e, dt) { // 팔을 뒤로 젖혔다가 던진다
    const q = e.tw; if (!q) return false; e.moving = false; e.cr = false; X.turn(e, Math.atan2(q.x - e.x, q.z - e.z), 6, dt); if (q.b) { if (e.th == null) e.tw = null; return true; } if (q.t > 0.85) e.hold = false;
    if (e.th == null || e.th >= 1.27) { const m = X.bangMesh(), a = e.va ?? e.ang; q.b = { fx: e.x + Math.sin(a) * 0.35, fz: e.z + Math.cos(a) * 0.35, y0: 1.7, tx: q.x, tz: q.z, t: 0, m, foe: q, fuse: Math.max(1.2, q.T - q.t) }; S.bangs.push(q.b); sfx.fx('throw', { h: X.hear(e.x, e.z) }); } return true;
  }
  F.burst = (b) => { // 적이 던진 것이 터진다
    const q = b.foe, x = q.x, z = q.z; scene.remove(b.m); drop(q); q.b = null; F.last = { frag: q.frag, seen: q.t, hit: 0 }; if (S.tech && S.tech.ed.n) S.tech.ed.bang(x, z);
    if (q.frag) { X.blast(x, z, 0xffc27a, 1.7); sfx.boom({ ...X.hear(x, z), out: true }); X.decal(x, z, 0x0c0b0a, 1.1); for (const u of S.blues.slice()) { const d = hyp(u.x - x, u.z - z); if (!u.down && u.alive && d < q.R && G.los(x, z, u.x, u.z)) { if (u.isPlayer) F.last.hit = 1; X.damage(u, 82 * (1 - 0.8 * d / q.R), q.e, 1); } } return; }
    sfx.bang(X.hear(x, z)); X.blast(x, z, 0xffffff, 2.2); for (const u of S.blues) { const d = hyp(u.x - x, u.z - z); if (u.down || !u.alive || d > q.R || !G.los(x, z, u.x, u.z)) continue; if (!u.isPlayer) { u.react = Math.max(u.react, 1.1); continue; } F.last.hit = 1; const see = Math.abs(wrap(Math.atan2(x - u.x, z - u.z) - u.ang)) < 1.3; u.stun = Math.max(u.stun, see ? 1.3 : 0.5); hud.flash((see ? 0.85 : 0.35) * (1 - 0.5 * d / q.R)); }
  };
  F.fuse = (b) => b.fuse || 1.25;
  const civNear = (x, z, r) => S.units.some((u) => (u.team === 'civ' || u.team === 'npc') && u.alive && hyp(u.x - x, u.z - z) < r);
  function toss(e, dt, boss) { // 한자리에 오래 버틴 상대에게만 던진다
    if (e.tw) return winding(e, dt); const p = S.player; if (p.down || e.nade <= 0 || S.time < (e.tossAt || 0) || S.time < tossT || still.t < (boss ? 2 : 5) || e.th != null || e.reload > 0) return false; const d = dist(e, p); if (d < 4.2 || d > 13 || !G.los(e.x, e.z, p.x, p.z)) return false;
    const o = rnd(0, 0.4), a = rnd(0, 6.28), x = p.x + Math.cos(a) * o, z = p.z + Math.sin(a) * o, frag = !boss && Math.random() < 0.42 && !civNear(x, z, 6) && !S.reds.some((r) => r !== e && r.alive && hyp(r.x - x, r.z - z) < 3.6); if (!windUp(e, x, z, frag)) { e.tossAt = S.time + 1; return false; }
    e.nade--; e.tossAt = S.time + rnd(9, 13); return true;
  }
  function marks(dt) {
    for (const q of MK) { if (!q.on) continue; q.t += dt; const e = q.e; if (!q.b && (!live(e) || e.stun > 0 || q.t > 2.5)) { e.th = null; e.hold = false; drop(q); continue; } // 던지기 전에 막으면 표시도 사라진다
      const k = cl(q.t / q.T, 0, 1), u = q.m.userData, p = 0.5 + 0.5 * Math.sin(q.t * (8 + 14 * k)); u.b.scale.setScalar(Math.max(0.03, 1 - k)); u.a.material.opacity = 0.62 + 0.3 * k * p; u.b.material.opacity = 0.55; u.c.material.opacity = 0.05 + 0.09 * k; }
  }
  function patience(dt) { const p = S.player; if (p.down || hyp(p.x - still.x, p.z - still.z) > 1.6) still = { x: p.x, z: p.z, t: 0 }; else still.t += dt; F.still = still; }

  // ───────── 류건 ─────────
  const LINE = { 1: '선실', r1: '갑판으로 달아나는 중', 2: '갑판 컨테이너 사이', r2: '조타실로 달아나는 중', 3: 'V 투항 요구', 4: '조타실 · V 투항 요구' };
  const wheel = () => G.roomAt(148.5, 11.5), blueD = (x, z) => { let m = 99; for (const b of S.blues) if (!b.down) m = Math.min(m, hyp(b.x - x, b.z - z)); return m; }, seenBy = (x, z) => S.blues.some((b) => !b.down && hyp(b.x - x, b.z - z) < 26 && G.los(b.x, b.z, x, z));
  function route(ax, az, bx, bz) { // 배 위 길찾기: 대원 가까이는 멀리 돌아간다
    const { x0, x1, z0, z1 } = DECK, W = x1 - x0, H = z1 - z0, D = new Float32Array(W * H).fill(1e9), P = new Int32Array(W * H).fill(-1), done = new Uint8Array(W * H), id = (x, z) => (Math.floor(x) - x0) + (Math.floor(z) - z0) * W, ok = (x, z) => { if (x < x0 || x >= x1 || z < z0 || z >= z1) return false; const i = x + z * G.W; return G.t[i] === 0; }, s = id(ax, az), g = id(bx, bz); D[s] = 0; const O = [s];
    const cost = (x, z) => { let c = 0; for (const b of S.blues) if (!b.down) { const d = hyp(b.x - x - 0.5, b.z - z - 0.5); if (d < 4) c += (4 - d) * 4; } return c; };
    while (O.length) { let bi = 0; for (let i = 1; i < O.length; i++) if (D[O[i]] < D[O[bi]]) bi = i; const c = O.splice(bi, 1)[0]; if (done[c]) continue; done[c] = 1; if (c === g) break; const cx = c % W + x0, cz = (c / W | 0) + z0; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { if (!a && !b) continue; const x = cx + a, z = cz + b; if (!ok(x, z)) continue; if (a && b && (!ok(cx + a, cz) || !ok(cx, cz + b) || G.doorAt(x, z) || G.doorAt(cx, cz) || G.doorAt(cx + a, cz) || G.doorAt(cx, cz + b))) continue; const n = id(x, z), v = D[c] + (a && b ? 1.41 : 1) + cost(x, z); if (v < D[n]) { D[n] = v; P[n] = c; O.push(n); } } }
    if (P[g] < 0) return null; const L = []; for (let c = g; c !== s && c >= 0; c = P[c]) L.push({ x: c % W + x0 + 0.5, z: (c / W | 0) + z0 + 0.5 }); return L.reverse();
  }
  function hideout(e) { // 갑판에서 몸을 숨길 자리: 컨테이너나 화물 옆, 대원에게서 떨어진 곳
    let best = null, bs = -1e9; for (let z = 21; z < 51; z++) for (let x = 143; x < 154; x++) { if (!G.free(x, z)) continue; let cv = 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (G.t[x + a + (z + b) * G.W]) cv++; if (!cv || cv > 2) continue; const X0 = x + 0.5, Z0 = z + 0.5, d = blueD(X0, Z0), me = hyp(X0 - e.x, Z0 - e.z); if (d < 7 || me < 4) continue; const s = (seenBy(X0, Z0) ? -14 : 0) - Math.abs(d - 11) * 0.5 - me * 0.12 + rnd(0, 2.5); if (s > bs) { bs = s; best = { x: X0, z: Z0 }; } }
    return best || { x: 148.5, z: 33.5 };
  }
  function ambush(e, dt) { const b = e.bo, p = S.player; if (b.ph !== 2 || b.at) return false; if (e.sees || b.t > 11 || e.hp < b.h0) { b.at = 1; return false; } e.moving = false; e.cr = false; X.turn(e, Math.atan2(p.x - e.x, p.z - e.z), 5, dt); return true; } // 숨은 자리에서 다가오기를 기다린다
  function goPh(e, ph) { const b = e.bo; b.ph = ph; b.t = 0; b.path = null; b.st = 0; F.log.push([+S.time.toFixed(1), ph]); }
  function runTo(e, to, ph) { const b = e.bo; b.to = to; b.rp = 0; b.k = 0; goPh(e, ph); e.esc = 1; e.state = 'alert'; e.goal = null; e.stun = 0; e.th = null; e.hold = false; e.burst = 0; e.sees = false; }
  function run(e, dt) { // 달아나는 동안: 문을 어깨로 밀고, 사람 사이를 비집고, 걸리면 길을 다시 잡는다
    const b = e.bo; e.stun = 0; e.cr = false; e.fireCd -= dt; b.t += dt; if (e.tw) { if (!e.tw.b) { winding(e, dt); return false; } e.tw = null; } if ((b.rp -= dt) <= 0) { b.rp = 0.45; b.path = route(e.x, e.z, b.to.x, b.to.z); } const L = b.path; if (!L || !L.length) { if (hyp(b.to.x - e.x, b.to.z - e.z) < 0.9) return true; const i = b.st += dt; if (i > 2.5) { F.n.tp = (F.n.tp || 0) + 1; e.x = b.to.x; e.z = b.to.z; return true; } return false; }
    while (L.length > 1 && hyp(L[0].x - e.x, L[0].z - e.z) < 0.35) L.shift(); let w = L[0]; for (let i = Math.min(3, L.length - 1); i > 0; i--) if (G.walkLine(e.x, e.z, L[i].x, L[i].z, 0.32)) { w = L[i]; break; }
    for (const q of [w, L[0], L[1] || w]) { const d = G.doorAt(q.x, q.z); if (d && !d.open && !d.gone && hyp(q.x - e.x, q.z - e.z) < 1.5) X.openDoor(d); }
    const l = hyp(w.x - e.x, w.z - e.z) || 1; b.k = Math.min(4.5, (b.k || 0) + 9 * dt); const s = Math.min(l, b.k * dt), x0 = e.x, z0 = e.z; X.move(e, (w.x - e.x) / l * s, (w.z - e.z) / l * s); if (hyp(e.x - x0, e.z - z0) < s * 0.35) { b.st += dt; if (b.st > 0.35) { e.x += (L[0].x - e.x) * Math.min(1, dt * 7); e.z += (L[0].z - e.z) * Math.min(1, dt * 7); } } else b.st = Math.max(0, b.st - dt);
    e.moving = true; e.mvA = Math.atan2(w.x - e.x, w.z - e.z); X.turn(e, e.mvA, 11, dt); return L.length <= 1 && hyp(b.to.x - e.x, b.to.z - e.z) < 0.3;
  }
  function deckHome(e) { e.home = { cells: [], doors: [] }; for (let z = Math.floor(e.z) - 4; z <= e.z + 4; z++) for (let x = 143; x < 154; x++) if (G.free(x, z) && z > 18 && z < 53) e.home.cells.push({ x, z }); }
  function settle(e) { e.esc = 0; e.state = 'alert'; e.lkx = S.player.x; e.lkz = S.player.z; e.coverDone = true; e.goal = null; e.fled = true; e.react = 0.45; e.lost = 0; e.moving = false; }
  function cast(e) { let q = null, bd = 14; for (const b of S.blues) { const d = dist(b, e); if (!b.down && d > 4 && d < bd && G.los(e.x, e.z, b.x, b.z)) { bd = d; q = b; } } if (q) windUp(e, e.x + (q.x - e.x) * 0.7, e.z + (q.z - e.z) * 0.7, false); } // 가장 가까이 쫓아온 대원 앞에 섬광탄을 던지고 뛴다
  function flee(e) { // 선실을 버린다: 발치에 섬광탄을 떨구고 뒷문으로
    runTo(e, hideout(e), 'r1'); cast(e); X.radio('한서윤', '류건이 뒷문으로 빠졌어요! 갑판, 컨테이너 쪽이에요!'); hud.banner('류건 도주', '갑판으로 쫓아가라'); F.call = 1.6;
  }
  function reserve(s) { // 미리 만들어 둔 부하를 대원이 못 보는 갑판 구석에서 내보낸다
    const first = !s.rc, L = (s.rs || []).splice(0, 1), used = []; for (const u of L) { let best = null, bs = -1e9; for (let i = 0; i < 90; i++) { const x = 143 + (Math.random() * 11 | 0), z = 21 + (Math.random() * 31 | 0); if (!G.free(x, z)) continue; const X0 = x + 0.5, Z0 = z + 0.5, d = blueD(X0, Z0); if (used.some((q) => hyp(q.x - X0, q.z - Z0) < 3)) continue; const v = (seenBy(X0, Z0) ? -30 : 0) + (d < 9 ? -20 : 0) - Math.abs(d - 13) * 0.4 + rnd(0, 2); if (v > bs) { bs = v; best = { x: X0, z: Z0 }; } } if (!best) best = { x: 148.5, z: 34.5 }; used.push(best); Object.assign(u, { x: best.x, z: best.z, px: undefined, pz: undefined, inv: 0, res: 0, state: 'alert', lkx: S.player.x, lkz: S.player.z, coverT: rnd(0.5, 2) }); deckHome(u); u.mesh.visible = false; S.units.push(u); S.reds.push(u); s.u.push(u); }
    s.rc = 1; if (L.length && first) X.radio('류건', '전부 갑판으로 올라와! 여기서 막는다!');
  }
  F.hurt = (e, src) => { const b = e.bo; if (!b) return; const f = b.ph === 4 ? (src && src.isPlayer ? 0 : 0.08) : b.fl; e.hp = Math.max(e.hp, e.maxHp * f); if (e.state === 'surrender' && S.time - (b.sur ?? 0) < 1.2) e.hp = Math.max(e.hp, e.maxHp * 0.1); }; // 투항한 순간 이미 날아간 탄으로 죽지 않는다
  F.canYield = (e) => !e.bo || e.bo.ph === 3 || e.bo.ph === 4;
  function boss(e, dt) { // 세 토막: 선실 → 갑판 → 조타실
    const b = e.bo, p = S.player; if (e.state === 'surrender') { e.surT = 0; if (b.sur == null) b.sur = S.time; if (b.ph === 3) { b.ph = 4; F.log.push([+S.time.toFixed(1), 4]); } e.calm = 0; return false; } if (b.sur != null) b.sur = null; const hp = e.hp / e.maxHp;
    if (b.ph === 1) { if (e.state !== 'idle') b.t += dt; if (hp <= b.fl + 0.002 && b.t > 5) { flee(e); return true; } if (e.stun <= 0 && e.state !== 'idle' && toss(e, dt, true)) return true; return false; }
    if (b.ph === 'r1' || b.ph === 'rl') { if (run(e, dt)) { goPh(e, 2); b.fl = b.nf ?? 0.58; b.at = 0; b.h0 = e.hp; settle(e); deckHome(e); e.nade = 9; e.tossAt = S.time + 5; } return true; }
    if (b.ph === 2) { b.t += dt; if (hp <= b.fl + 0.002 && b.t > 2) { if (b.fl <= THIRD + 0.01) { b.fl = THIRD; const r = wheel(); runTo(e, { x: 149.5, z: 11.5 }, 'r2'); if (r) e.home = r; for (const u of F.ev ? F.ev.u : []) if (u !== e && live(u)) u.resolve = Math.min(u.resolve, 0.05); X.radio('한서윤', '조타실이에요! 이제 더 갈 데가 없어요!'); hud.banner('류건 도주', '조타실로 몰아라'); } else { b.nf = [0.5, 0.42][b.n++] ?? THIRD; runTo(e, hideout(e), 'rl'); if (b.n === 2) { cast(e); F.call = 1.2; } } return true; }
      if (e.stun <= 0 && blueD(e.x, e.z) < 3.2 && b.t > 4) { b.nf = b.fl; runTo(e, hideout(e), 'rl'); return true; } if (e.stun <= 0 && toss(e, dt, true)) return true; return false; }
    if (b.ph === 'r2') { if (run(e, dt)) { goPh(e, 3); b.wait = 1; settle(e); } return true; }
    if (b.ph === 3) { // 마지막 대치: 사격을 멈춘 몇 초 동안은 맞아도 줄지 않는다
      e.moving = false; if (b.wait) { X.turn(e, Math.atan2(p.x - e.x, p.z - e.z), 5, dt); e.stun = Math.max(0, e.stun - dt); b.seen = !p.down && dist(e, p) < 13 && G.los(e.x, e.z, p.x, p.z) ? b.seen + dt : 0; if (b.seen < 0.25) return true; b.wait = 0; b.t = 0; e.low = true; F.log.push([+S.time.toFixed(1), 'V']); X.radio('본부', '류건이 다쳤다. 생포할지 여기서 끝낼지는 알파가 정하라.'); hud.hint('V 투항 요구 — 살려서 체포 · 계속 쏘면 사살'); }
      e.calm = 1; for (const u of F.ev ? F.ev.u : []) if (u !== e) { u.fireCd = Math.max(u.fireCd, 0.3); u.burst = 0; } e.stun = 0; e.cr = false; X.turn(e, Math.atan2(p.x - e.x, p.z - e.z), 5, dt); b.t += dt; if (b.t > 8) { e.calm = 0; goPh(e, 4); settle(e); e.react = 0.7; e.state = 'engage'; e.sees = true; e.target = p; X.radio('류건', '배는 못 내준다. 끝까지 해 보자, 알파.'); } return true; }
    return false;
  }
  F.on = (e) => !!(e && e.bo && live(e) && e.bo.ph !== 1); F.line = (e) => (e.state === 'surrender' ? '투항 · F 체포' : LINE[e.bo ? (e.bo.ph === 'rl' ? 2 : e.bo.ph) : 1]);
  F.fight = () => { const s = F.ev; return !!(s && !s.off && s.boss && live(s.boss) && s.boss.bo && (s.boss.bo.ph !== 1 || s.in) && dist(s.boss, S.player) < 45); }; // 배를 떠나 멀어지면 싸움이 아니다
  F.park = (s, make) => { s.rs = []; for (let i = 0; i < 2; i++) make(i); F.ev = s; }; F.store = (u) => { for (const L of [S.units, S.reds]) { const i = L.indexOf(u); if (i >= 0) L.splice(i, 1); } u.mesh.visible = false; u.inv = 1e9; }; // 부를 부하는 미리 만들어 명단 밖에 둔다

  // 매 프레임, 적 한 명의 생각 앞에 끼어든다. true 면 보통 행동을 건너뛴다
  F.pre = (e, dt) => (e.bo ? boss(e, dt) : false);
  F.act = (e, dt) => (e.state === 'idle' ? false : e.bo ? ambush(e, dt) : e.shd ? shield(e, dt) : e.role === 'toss' ? toss(e, dt) : false);

  // ───────── 대원 ─────────
  function safe(m) { // 떨어질 자리에서 벗어난다
    for (const q of MK) { if (!q.on || q.t < 0.35 || q.t > q.T) continue; const R = q.R + 0.5; if (hyp(m.x - q.x, m.z - q.z) > R - 0.1 || !G.los(q.x, q.z, m.x, m.z)) { if (m.dgQ === q && m.dg) return m.dg; continue; }
      if (m.dgQ === q && m.dg) return m.dg; let best = null, bs = 1e9; for (let i = 0; i < 16; i++) for (const k of [0.3, 1.2]) { const a = i * PI / 8, x = q.x + Math.sin(a) * (R + k), z = q.z + Math.cos(a) * (R + k); if (G.circleBlocked(x, z, 0.3)) continue; const d = hyp(x - m.x, z - m.z); if (d < bs && G.walkLine(m.x, m.z, x, z)) { bs = d; best = { x, z, fast: 1, dg: 1 }; } }
      if (!best) { const c = G.roomAt(m.x, m.z); for (const s of c && c.cells.length < 400 ? c.cells : []) { const x = s.x + 0.5, z = s.z + 0.5, d = hyp(x - m.x, z - m.z); if (d < bs && d < 8 && G.free(s.x, s.z) && (hyp(x - q.x, z - q.z) > R || !G.los(q.x, q.z, x, z))) { bs = d; best = { x, z, fast: 1, dg: 1 }; } } } m.dgQ = q; m.dg = best; if (best) { if (m.act) m.act.stop = true; return best; } }
    m.dg = null; m.dgQ = null; return null;
  }
  function flank(m, dt) { // 방패를 든 자: 한 명이 붙잡아 두고 나머지는 옆으로 벌린다
    const md = S.squad.mode; if (md === 'hold' || md === 'stack' || S.gd) return null; if ((m.fkT = (m.fkT || 0) - dt) > 0) return m.fk && m.fkE && m.fkE.shd && live(m.fkE) && !open(m.fkE) ? m.fk : null; m.fkT = 0.6; let e = m.target && m.target.shd ? m.target : null; if (!e && !m.target) e = S.reds.find((q) => q.shd && live(q) && q.state !== 'idle' && dist(q, m) < 11 && G.los(q.x, q.z, m.x, m.z)); m.fkE = e; if (!e || open(e)) { m.fk = null; return null; }
    const T = mates().filter((k) => dist(k, e) < 13).sort((a, b) => S.mates.indexOf(a) - S.mates.indexOf(b)), pinner = S.time - (S.player.fireT ?? -9) < 3 && F.front(S.player, e) ? null : T.reduce((a, b) => (!a || Math.abs(wrap(Math.atan2(b.x - e.x, b.z - e.z) - e.ang)) < Math.abs(wrap(Math.atan2(a.x - e.x, a.z - e.z) - e.ang)) ? b : a), null); if (m === pinner && T.length > 1) { m.fk = null; return null; } if (!F.front(m, e)) { m.fk = { x: m.x, z: m.z }; return m.fk; }
    const s0 = T.filter((k) => k !== pinner).indexOf(m) % 2 ? -1 : 1; let best = null, bs = 1e9; for (const sd of [s0, -s0]) for (const da of [1.25, 1.6, 2]) for (const R of [3, 4.2, 5.4]) { const a = e.ang + sd * da, x = e.x + Math.sin(a) * R, z = e.z + Math.cos(a) * R; if (G.circleBlocked(x, z, 0.3) || !G.los(x, z, e.x, e.z) || S.mates.some((k) => k !== m && k.fk && hyp(k.fk.x - x, k.fk.z - z) < 1)) continue; const pa = G.path(m.x, m.z, x, z, true); if (!pa) continue; const s = pa.length + (sd === s0 ? 0 : 3) + (da < 1.3 ? 1 : 0); if (s < bs && s < 16) { bs = s; best = { x, z, fast: 1 }; } } m.fk = best; return best;
  }
  const quiet = (m) => !S.reds.some((e) => live(e) && !e.zed && (e.state !== 'idle' && dist(e, m) < 14 && G.los(e.x, e.z, m.x, m.z) || (S.time - (e.fireT ?? -9) < 1.5 && dist(e, m) < 18))) && !(S.z && S.z.list.some((e) => e.alive && (e.state !== 'idle' && dist(e, m) < 7 || dist(e, m) < 10.5 && G.los(e.x, e.z, m.x, m.z)))) && !MK.some((q) => q.on && hyp(q.x - m.x, q.z - m.z) < 7);
  function medic(m, dt) { // 메딕은 싸움이 멎으면 쓰러진 대원에게 스스로 간다
    if (m.role !== '메딕' || m.target || !(S.medkits > 0) || (S.bleed && S.bleed.m === m) || S.gd || m.fly) { m.md = null; return null; } const q = S.squad; if (q.mode === 'stack' && q.ex != null) return null;
    if ((m.mdT = (m.mdT || 0) - dt) <= 0) { m.mdT = 0.3; m.md = quiet(m) ? S.mates.filter((k) => k.down && !k.act && dist(k, m) < 22).sort((a, b) => dist(a, m) - dist(b, m))[0] || null : null; if (m.md && m.mdS !== m.md) { m.mdS = m.md; X.radio(m.call, '메딕 이동한다. 조금만 버텨!'); } }
    const t = m.md; if (!t || !t.down || t.act) { m.md = null; return null; } if (dist(t, m) < 1.05) { if (X.startAct(m, t, 'aid')) F.n.aid++; m.md = null; m.mdS = null; m.mdT = 1.5; return { x: m.x, z: m.z }; } return { x: t.x, z: t.z, fast: 1, st: '응급 처치 이동' };
  }
  F.goal = (m, dt) => safe(m) || medic(m, dt) || flank(m, dt);
  F.slow = (m) => { if (m.target && m.target.shd && F.front(m, m.target)) m.pause = rnd(0.5, 0.9); }; // 막히는 자리에서는 붙잡아 두기만 한다

  // ───────── 총구 불빛 ─────────
  const LUM = KEPT.lum || (KEPT.lum = { vinyl: 0.18, vinyl2: 0.17, epoxy: 0.17, raised: 0.17 }), TINT = { 'concrete-floor': 0.706, 'wood-floor': 0.55, parquet: 0.58, plate: 0.57, granite: 0.81, slab: 0.69 };
  function lum(n) { if (LUM[n] != null) return LUM[n]; const t = A.tex[n], im = t && t.color && t.color.image; if (!im) return 0; try { const c = document.createElement('canvas'); c.width = c.height = 8; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, 8, 8); const d = x.getImageData(0, 0, 8, 8).data; let s = 0; for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) s += Math.pow(d[i + k] / 255, 2.2); return (LUM[n] = s / 192 * Math.pow(TINT[n] ?? 0.77, 2.2)); } catch { return (LUM[n] = 0); } }
  F.lum = lum; F.cap = (x, z) => { const r = G.roomAt(x, z); if (!r || r.outdoor || !r.floor) return 1; return r.cp ?? (r.cp = lum(r.floor) > 0.1 ? cl(0.03 / lum(r.floor), 0.16, 1) : 1); }; // 밝은 바닥일수록 최고 밝기를 더 누른다

  // ───────── 매 프레임 ─────────
  F.update = (dt) => {
    patience(dt); marks(dt); falling(dt); for (const e of S.reds) { if (e.shd) { if (!live(e)) fall(e); else hold(e, dt); } }
    const s = F.ev; if (s && s.off) { F.ev = null; F.call = 0; hud.boss(null); } else if (s && s.boss) { const e = s.boss, b = e.bo; if (F.call > 0 && (F.call -= dt) <= 0) reserve(s); if (b && (b.ph === 3 || b.ph === 4) && e.alive && !e.cuffed) { if (b.ph === 4 && b.sur == null) { const w = e.hp <= e.maxHp * 0.1; if (w && !e.low) e.spreadMul *= 1.8; e.low = w; } if (b.wx == null) { b.wx = e.x; b.wz = e.z; } const x = e.x - b.wx, z = e.z - b.wz, l = hyp(x, z), m = b.ph === 3 || b.sur != null ? 0.12 : 0.7; if (l > m) { e.x = b.wx + x / l * m; e.z = b.wz + z / l * m; } } const on = b && e.alive && !e.cuffed && S.state === 'play' && s.in && dist(e, S.player) < 45 && (b.ph !== 1 || e.state !== 'idle'); hud.boss(on ? { n: '류건', hp: e.hp / e.maxHp, k: b.ph === 3 && !b.wait && e.state !== 'surrender' ? 1 - b.t / 8 : null, s: e.state === 'surrender' ? 'F 체포' : b.ph === 3 && !b.wait ? 'V 투항 요구' : b.ph === 4 ? 'V 투항 요구' : '' } : null); }
  };
  F.X = X; F.end = () => { for (const q of MK) scene.remove(q.m); for (const o of lost) scene.remove(o.m); lost.length = 0; hud.boss(null); };
  return F;
}
