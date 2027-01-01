// 자잘한 파편: 종류마다 생김새가 다른 작은 조각(유리·사기·나무 가시·종이·골판지·플라스틱·쇳조각·흙·잎)을 한꺼번에 그린다. 바닥에 남고, 발에 밟히고 차인다
import * as THREE from 'three';
const rnd = (a, b) => a + Math.random() * (b - a), hyp = Math.hypot, V2 = (x, y) => new THREE.Vector2(x, y);
// 납작한 조각: 들쭉날쭉한 외곽선을 얇게 두께만 준다
const slab = (P, t) => { const s = new THREE.Shape(P.map(([x, y]) => V2(x, y))), g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false }); g.rotateX(-Math.PI / 2); g.translate(0, -t / 2, 0); g.deleteAttribute('uv'); return g; };
const spike = (() => { const g = new THREE.BufferGeometry(), A = [-0.5, 0, 0.05], B = [-0.42, 0.03, -0.05], C = [-0.46, -0.05, -0.02], M = [0.12, 0.028, 0.03], N = [0.02, -0.022, -0.035], T = [0.5, 0.004, 0], F = [[A, C, B], [A, M, N], [A, N, C], [B, C, N], [B, N, M], [A, B, M], [M, T, N], [N, T, M]], p = []; for (const f of F) for (const v of f) p.push(...v); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g; })();
const bent = (() => { const g = new THREE.PlaneGeometry(1, 1.4, 3, 4), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, 0.09 * Math.sin(p.getX(i) * 3 + p.getY(i) * 2) + (p.getX(i) + p.getY(i) > 0.75 ? 0.1 : 0)); g.rotateX(-Math.PI / 2); g.computeVertexNormals(); g.deleteAttribute('uv'); return g; })();
const curl = (() => { const g = new THREE.PlaneGeometry(1, 0.34, 7, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i), w = p.getY(i); p.setXYZ(i, Math.sin(u * 2.1) * 0.42, 0.34 - Math.cos(u * 2.1) * 0.34, w * (1 - Math.abs(u) * 0.7)); } g.computeVertexNormals(); g.deleteAttribute('uv'); return g; })();
const leaf = (() => { const s = slab([[-0.5, 0], [-0.2, 0.17], [0.15, 0.16], [0.5, 0], [0.12, -0.17], [-0.22, -0.15]], 0.01), p = s.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + Math.abs(p.getZ(i)) * 0.35 - p.getX(i) ** 2 * 0.35); s.computeVertexNormals(); return s; })();
const book = (() => { const g = new THREE.BoxGeometry(1, 1, 1).toNonIndexed(), n = g.attributes.normal, p = g.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const e = n.getZ(i) > 0.5 || Math.abs(n.getX(i)) > 0.5 && false || Math.abs(n.getX(i)) > 0.5; c.fill(e ? 2.2 : 1, i * 3, i * 3 + 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.deleteAttribute('uv'); return g; })(); // 책: 얇은 면이 표지, 옆은 종이 색
const lump = (() => { const g = new THREE.IcosahedronGeometry(0.5, 0), p = g.attributes.position, m = new Map(); for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => v.toFixed(3)).join(), s = m.get(k) || m.set(k, rnd(0.65, 1.15)).get(k); p.setXYZ(i, p.getX(i) * s, p.getY(i) * s * 0.7, p.getZ(i) * s); } g.computeVertexNormals(); g.deleteAttribute('uv'); return g; })();
export const shardGeo = () => { const g = spike.clone(); g.scale(1, 6, 5); return g; }; // 폭발 잔해: 상자 대신 길쭉하게 뜯긴 조각
const M = (o) => new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, ...o });
// g 모양들, n 최대 개수, s 크기[최소, 최대], e 튀는 정도, d 공기 저항, lift 누운 높이
const KIND = {
  glass: { g: [slab([[-0.5, -0.1], [0.05, 0.42], [0.5, -0.32]], 0.09), slab([[-0.45, 0.25], [0.12, 0.34], [0.5, -0.1], [-0.05, -0.4]], 0.09)], m: () => M({ roughness: 0.06, metalness: 0.25, envMapIntensity: 1.6, transparent: true, opacity: 0.72 }), n: 200, s: [0.018, 0.06], e: 0.32, d: 0.3 },
  ceram: { g: [slab([[-0.5, -0.2], [-0.1, 0.4], [0.42, 0.22], [0.5, -0.3]], 0.2), slab([[-0.4, 0.3], [0.5, 0.1], [0.05, -0.45]], 0.2)], m: () => M({ roughness: 0.35 }), n: 140, s: [0.02, 0.055], e: 0.28, d: 0.2 },
  wood: { g: [spike], m: () => M({ roughness: 0.92 }), n: 260, s: [0.04, 0.17], e: 0.2, d: 0.5 },
  paper: { g: [bent], m: () => M({ roughness: 0.95 }), n: 120, s: [0.16, 0.2], e: 0, d: 3.2, flat: 1 },
  card: { g: [slab([[-0.5, -0.2], [-0.32, 0.32], [0.1, 0.24], [0.48, 0.36], [0.4, -0.3], [0, -0.22]], 0.06)], m: () => M({ roughness: 0.96 }), n: 130, s: [0.03, 0.12], e: 0.06, d: 1.8 },
  plast: { g: [slab([[-0.5, -0.24], [-0.36, 0.3], [0.2, 0.36], [0.5, -0.1]], 0.12), lump], m: () => M({ roughness: 0.5 }), n: 130, s: [0.015, 0.05], e: 0.34, d: 0.4 },
  metal: { g: [curl], m: () => M({ roughness: 0.35, metalness: 0.8, envMapIntensity: 1 }), n: 90, s: [0.03, 0.09], e: 0.3, d: 0.4 },
  soil: { g: [lump], m: () => M({ roughness: 1 }), n: 150, s: [0.012, 0.045], e: 0.05, d: 0.2 },
  book: { g: [book], m: () => M({ roughness: 0.8, vertexColors: true }), n: 170, s: [0.1, 0.2], e: 0.08, d: 0.3 },
  pack: { g: [new THREE.BoxGeometry(1, 1, 1)], m: () => M({ roughness: 0.6 }), n: 130, s: [0.05, 0.1], e: 0.2, d: 0.3 },
  leaf: { g: [leaf], m: () => M({ roughness: 0.8 }), n: 90, s: [0.06, 0.15], e: 0, d: 3, flat: 1 },
};
const MATS = {}; const matOf = (k) => MATS[k] || (MATS[k] = KIND[k].m());
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();
export class Chips {
  constructor(scene, solid) { this.solid = solid; this.live = []; this.P = []; for (const k in KIND) { const d = KIND[k]; d.g.forEach((g, j) => { const n = Math.ceil(d.n / d.g.length), im = new THREE.InstancedMesh(g, matOf(k), n); im.setColorAt(0, _c.set(0xffffff)); im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.count = 0; im.visible = false; im.frustumCulled = false; im.receiveShadow = true; im.matrixAutoUpdate = false; im.userData.noLod = true; if (k === 'glass') im.renderOrder = 3; scene.add(im); this.P.push({ k, j, d, im, n, i: 0, c: [] }); }); } this.by = {}; for (const p of this.P) (this.by[p.k] = this.by[p.k] || []).push(p); }
  warm() { for (const p of this.P) if (!p.c.length) { _m.makeScale(1e-4, 1e-4, 1e-4).setPosition(0, -50, 0); p.im.setMatrixAt(0, _m); p.im.count = 1; p.im.visible = true; p.im.instanceMatrix.needsUpdate = true; } }
  cool() { for (const p of this.P) if (!p.c.length) p.im.visible = false; } // 예열용으로 그리던 빈 묶음은 쓸 때까지 그리지 않는다
  // 한 번에 뿌린다: 자리, 미는 방향, 개수, 색(여럿이면 섞어서), 세기, 퍼지는 넓이
  burst(k, x, y, z, dx, dy, dz, n, cols, sp = 2, r = 0.05, sc = 1) {
    const L = this.by[k]; if (!L) return; cols = [].concat(cols); for (let i = 0; i < n; i++) { const p = L[(Math.random() * L.length) | 0], a = rnd(0, 6.28), u = rnd(-1, 1), w = Math.sqrt(1 - u * u), v = sp * rnd(0.25, 1.1), s = rnd(p.d.s[0], p.d.s[1]) * sc * (p.d.flat ? 1 : Math.random() < 0.6 ? 0.7 : 1); this.put(p, { x: x + Math.cos(a) * w * r, y: Math.max(0.02, y + u * r), z: z + Math.sin(a) * w * r, vx: dx * v + Math.cos(a) * w * v * 0.55, vy: dy * v + rnd(-0.1, 0.8) * sp * 0.45, vz: dz * v + Math.sin(a) * w * v * 0.55, s, col: cols[(Math.random() * cols.length) | 0] }); }
  }
  // 크기를 아는 물건 하나(책·통). d: [가로, 두께, 세로]
  solo(k, x, y, z, vx, vy, vz, d, col) { const p = this.by[k][0], c = this.put(p, { x, y, z, vx, vy, vz, s: d[1], col }); c.sx = d[0]; c.sz = d[2]; c.sy = d[1]; }
  put(p, o) { let c = p.c[p.i]; if (!c) p.c[p.i] = c = { p, i: p.i }; Object.assign(c, o); c.rx = rnd(0, 6.28); c.ry = rnd(0, 6.28); c.rz = rnd(0, 6.28); c.wx = rnd(-14, 14); c.wy = rnd(-9, 9); c.wz = rnd(-14, 14); c.b = 0; if (!c.on) { c.on = true; this.live.push(c); } c.sx = c.s * rnd(0.75, 1.25); c.sz = c.s * rnd(0.75, 1.25); p.im.setColorAt(c.i, _c.set(c.col).multiplyScalar(rnd(0.8, 1.15))); p.im.instanceColor.needsUpdate = true; p.i = (p.i + 1) % p.n; p.im.count = Math.max(p.im.count, c.i + 1); p.im.visible = true; return c; }
  step(dt) {
    if (!this.live.length || dt <= 0) return; const D = new Set();
    for (let i = this.live.length - 1; i >= 0; i--) { const c = this.live[i], d = c.p.d, dr = Math.exp(-d.d * dt); c.vx *= dr; c.vz *= dr; c.vy = c.vy * dr - (d.flat ? 5.5 : 9.8) * dt; if (d.flat && c.y > 0.05) { c.vx += Math.sin(c.ry * 2 + c.y * 9) * dt * 2.4; c.vz += Math.cos(c.ry * 3 + c.y * 8) * dt * 2.4; } const nx = c.x + c.vx * dt, nz = c.z + c.vz * dt; if (this.solid(nx, c.z)) { c.vx *= -0.3; } else c.x = nx; if (this.solid(c.x, nz)) { c.vz *= -0.3; } else c.z = nz; c.y += c.vy * dt; c.rx += c.wx * dt; c.ry += c.wy * dt; c.rz += c.wz * dt; const f = 0.004 + (d.flat ? 0.008 : c.p.k === 'book' || c.p.k === 'pack' ? c.s * 0.5 : c.s * 0.1);
      if (c.y < f) { c.y = f; c.b++; if (c.vy < -0.7 && d.e > 0 && c.b < 5) { c.vy *= -d.e; c.vx *= 0.6; c.vz *= 0.6; c.wx = rnd(-8, 8); c.wz = rnd(-8, 8); } else { c.vy = 0; const k = Math.exp(-9 * dt); c.vx *= k; c.vz *= k; c.wy *= k; c.wx = c.wz = 0; c.rx += (Math.round(c.rx / Math.PI) * Math.PI - c.rx) * Math.min(1, dt * 16); c.rz += (Math.round(c.rz / Math.PI) * Math.PI - c.rz) * Math.min(1, dt * 16); if (hyp(c.vx, c.vz) < 0.05 && c.b > 6) { c.on = false; c.rx = Math.round(c.rx / Math.PI) * Math.PI; c.rz = Math.round(c.rz / Math.PI) * Math.PI; this.live[i] = this.live[this.live.length - 1]; this.live.pop(); } } }
      _m.compose(_p.set(c.x, c.y, c.z), _q.setFromEuler(_e.set(c.rx, c.ry, c.rz, 'YXZ')), _s.set(c.sx, c.s, c.sz)); c.p.im.setMatrixAt(c.i, _m); D.add(c.p); }
    for (const p of D) p.im.instanceMatrix.needsUpdate = true;
  }
  // 둘레의 파편을 밀어낸다(발·폭발)
  shove(x, z, r, vx, vy, vz, out = 0, max = 9, flat = false) { let n = 0; for (const p of this.P) { if (flat && !p.d.flat && p.k !== 'card') continue; for (const c of p.c) { if (!c || c.y > 0.12) continue; const dx = c.x - x, dz = c.z - z, d = hyp(dx, dz); if (d > r) continue; if (++n > max) return; const k = 1 - d / r * 0.6; c.vx = vx * k * rnd(0.4, 1.1) + (d > 0.01 ? dx / d : 0) * out * k; c.vz = vz * k * rnd(0.4, 1.1) + (d > 0.01 ? dz / d : 0) * out * k; c.vy = vy * k * rnd(0.3, 1); c.b = 0; c.wx = rnd(-9, 9); c.wy = rnd(-6, 6); c.wz = rnd(-9, 9); if (!c.on) { c.on = true; this.live.push(c); } } } }
  // 발밑에 무엇이 얼마나 깔렸나
  under(x, z, r = 0.2) { const o = {}; for (const p of this.P) for (const c of p.c) if (c && c.y < 0.1 && Math.abs(c.x - x) < r && Math.abs(c.z - z) < r) o[p.k] = (o[p.k] || 0) + 1; return o; }
}
// ── 탄구멍: 물건에 붙어 다닌다 ──
const holeTex = () => { const c = document.createElement('canvas'); c.width = 384; c.height = 128; const x = c.getContext('2d'), R = rnd; for (let k = 0; k < 3; k++) { x.save(); x.translate(64 + k * 128, 64);
  if (k === 0) { for (let i = 0; i < 34; i++) { const a = R(0, 6.28), l = R(18, 46), w = R(1.5, 5); x.strokeStyle = ['rgba(206,170,116,.9)', 'rgba(168,128,80,.8)', 'rgba(90,62,36,.8)'][i % 3]; x.lineWidth = w; x.beginPath(); x.moveTo(Math.cos(a) * 10, Math.sin(a) * 10); x.lineTo(Math.cos(a) * l * 0.62, Math.sin(a) * l); x.stroke(); } x.fillStyle = '#0c0805'; x.beginPath(); for (let i = 0; i < 14; i++) { const a = i / 14 * 6.28, l = R(11, 18); x.lineTo(Math.cos(a) * l, Math.sin(a) * l); } x.fill(); }
  else if (k === 1) { let g = x.createRadialGradient(0, 0, 8, 0, 0, 50); g.addColorStop(0, 'rgba(20,20,20,.85)'); g.addColorStop(0.5, 'rgba(40,40,42,.4)'); g.addColorStop(1, 'rgba(40,40,42,0)'); x.fillStyle = g; x.fillRect(-60, -60, 120, 120); x.strokeStyle = 'rgba(205,208,210,.95)'; x.lineWidth = 6; x.beginPath(); x.arc(0, 0, 17, 0, 6.3); x.stroke(); x.strokeStyle = 'rgba(120,122,124,.9)'; x.lineWidth = 2.5; for (let i = 0; i < 9; i++) { const a = R(0, 6.28); x.beginPath(); x.moveTo(Math.cos(a) * 18, Math.sin(a) * 18); x.lineTo(Math.cos(a) * R(24, 38), Math.sin(a) * R(24, 38)); x.stroke(); } x.fillStyle = '#050506'; x.beginPath(); x.arc(0, 0, 13, 0, 6.3); x.fill(); }
  else { for (let i = 0; i < 14; i++) { const a = R(0, 6.28), l = R(16, 30); x.fillStyle = i % 2 ? 'rgba(214,186,140,.95)' : 'rgba(120,90,56,.9)'; x.beginPath(); x.moveTo(Math.cos(a - 0.3) * 11, Math.sin(a - 0.3) * 11); x.lineTo(Math.cos(a) * l, Math.sin(a) * l); x.lineTo(Math.cos(a + 0.3) * 11, Math.sin(a + 0.3) * 11); x.fill(); } x.fillStyle = '#120c07'; x.beginPath(); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28, l = R(10, 17); x.lineTo(Math.cos(a) * l, Math.sin(a) * l); } x.fill(); } x.restore(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
let HM = null, HG = null;
const holeMat = () => { if (HM) return HM; HG = [0, 1, 2].map((k) => { const g = new THREE.PlaneGeometry(1, 1), u = g.attributes.uv; for (let i = 0; i < 4; i++) u.setX(i, (u.getX(i) + k) / 3); return g; }); return HM = new THREE.MeshStandardMaterial({ map: holeTex(), transparent: true, depthWrite: false, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }); };
const N = 56, _z = new THREE.Vector3(0, 0, 1), _n = new THREE.Vector3();
export class Holes {
  constructor(scene) { holeMat(); this.H = HG.map((g) => { const im = new THREE.InstancedMesh(g, HM, N); im.count = 0; im.visible = false; im.frustumCulled = false; im.matrixAutoUpdate = false; im.renderOrder = 2; im.receiveShadow = true; im.userData.noLod = true; scene.add(im); return { im, i: 0, own: [], m: [] }; }); }
  // own: 가구 P 또는 강체 b
  add(k, x, y, z, nx, ny, nz, s, own) { const h = this.H[k], i = h.i; h.i = (i + 1) % N; const m = h.m[i] || (h.m[i] = new THREE.Matrix4()); _q.setFromUnitVectors(_z, _n.set(nx, ny, nz)); m.compose(_p.set(x + nx * 0.003, y + ny * 0.003, z + nz * 0.003), _q, _s.set(s, s, s)); if (own && own.isB) { own.mesh.updateMatrix(); h.own[i] = own; own.holed = 1; m.premultiply(_m.copy(own.mesh.matrix).invert()); _m.multiplyMatrices(own.mesh.matrix, m); h.im.setMatrixAt(i, _m); } else { h.own[i] = own; h.im.setMatrixAt(i, m); } h.im.instanceMatrix.needsUpdate = true; h.im.count = Math.max(h.im.count, i + 1); h.im.visible = true; }
  follow(b) { if (!b.holed) return; for (const h of this.H) for (let i = 0; i < h.im.count; i++) if (h.own[i] === b) { _m.multiplyMatrices(b.mesh.matrix, h.m[i]); h.im.setMatrixAt(i, _m); h.im.instanceMatrix.needsUpdate = true; } }
  drop(own) { for (const h of this.H) for (let i = 0; i < h.im.count; i++) if (h.own[i] === own) { h.own[i] = null; _m.makeScale(0, 0, 0); h.im.setMatrixAt(i, _m); h.im.instanceMatrix.needsUpdate = true; } }
  // 가구에 붙어 있던 구멍을 그 가구가 넘어질 때 함께 옮긴다
  move(P, b) { b.mesh.updateMatrix(); _e.set(0, 0, 0); const inv = b.mesh.matrix.clone().invert(); for (const h of this.H) for (let i = 0; i < h.im.count; i++) if (h.own[i] === P) { h.own[i] = b; b.holed = 1; h.m[i].premultiply(inv); } }
  cool() { for (const h of this.H) if (!h.own.length) h.im.visible = false; }
  shift(P, x, z) { for (const h of this.H) for (let i = 0; i < h.im.count; i++) if (h.own[i] === P) { h.m[i].elements[12] += x; h.m[i].elements[14] += z; h.im.setMatrixAt(i, h.m[i]); h.im.instanceMatrix.needsUpdate = true; } }
  warm() { for (const h of this.H) { if (h.im.count) continue; _m.makeScale(1e-4, 1e-4, 1e-4).setPosition(0, -50, 0); h.im.setMatrixAt(0, _m); h.im.count = 1; h.im.visible = true; } }
}
import { share } from './mem_free.js'; share(() => [MATS, Object.values(KIND).map((d) => d.g), HM ? [HM] : [], HG || []]);
