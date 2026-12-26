// 시야 표시: 분대가 지금 보는 곳은 밝게, 아직 확인하지 않은 구석은 어둡게(조명 셰이더에서 곱한다). 적이 시야에서 사라지면 마지막 위치를 남긴다
import * as THREE from 'three';
import { GIU } from './gi.js';
const PI2 = Math.PI * 2, K = 6, NEVER = '#000', EVER = '#8f8f8f', CLEAR = '#e2e2e2';
let Z = null;
// 몸 너비까지 따진 시야: 어깨만 보여도 보인 것이다. 적은 몸 가운데가 보여야 나를 알아채므로 각을 조금씩 따면 먼저 본다
export function canSee(G, b, u) {
  if (G.los(b.x, b.z, u.x, u.z)) return true; const dx = u.x - b.x, dz = u.z - b.z, l = Math.hypot(dx, dz) || 1, r = 0.27;
  return G.los(b.x, b.z, u.x + dz / l * r, u.z - dx / l * r) || G.los(b.x, b.z, u.x - dz / l * r, u.z + dx / l * r);
}
export function sightStart(G) {
  sightStop(); const cv = () => { const c = document.createElement('canvas'); c.width = G.W * K; c.height = G.H * K; const x = c.getContext('2d', { willReadFrequently: true }); x.scale(K, K); return [c, x]; };
  const [now, nx] = cv(), [ever, ex] = cv(); ex.fillStyle = NEVER; ex.fillRect(0, 0, G.W, G.H); ex.fillStyle = CLEAR;
  for (let z = 0; z < G.H; z++) for (let x = 0; x < G.W; x++) { const i = x + z * G.W, r = G.rooms[G.room[i]]; if (G.t[i] === 1 || G.door[i] >= 0 || !r || r.outdoor) ex.fillRect(x, z, 1, 1); } // 벽 윗면·문틀·바깥은 늘 보인다
  nx.drawImage(ever, 0, 0, G.W, G.H); const t = new THREE.CanvasTexture(now); t.flipY = false; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter;
  Z = { G, now, nx, ever, ex, t, c: new Map(), cl: new Set(), k: 0 }; GIU.tSV.value = t; GIU.uSV.value = 1;
}
export function sightStop() { GIU.uSV.value = 0; if (Z) { Z.t.dispose(); Z = null; } }
function poly(G, u, n) { const P = new Path2D(); for (let i = 0; i < n; i++) { const a = i / n * PI2, s = Math.sin(a), c = Math.cos(a), d = G.ray(u.x, u.z, s, c, 26) + 0.05; if (i) P.lineTo(u.x + s * d, u.z + c * d); else P.moveTo(u.x + s * d, u.z + c * d); } P.closePath(); return P; }
export function sightStep(dt, blues, seen) {
  if (!Z || (Z.k -= dt) > 0) return; Z.k = 0.033; const { G, nx, ex, c } = Z; let dk = 0; for (const d of G.doors) dk = dk * 3 % 1000003 + (d.gone ? 2 : d.open ? 1 : 0);
  for (const r of G.rooms) if (r.cleared && !Z.cl.has(r)) { Z.cl.add(r); ex.globalCompositeOperation = 'lighten'; ex.fillStyle = CLEAR; for (const q of r.cells) ex.fillRect(q.x, q.z, 1, 1); }
  nx.globalAlpha = 0.3; nx.drawImage(Z.ever, 0, 0, G.W, G.H); nx.globalAlpha = 1; nx.fillStyle = '#fff'; ex.globalCompositeOperation = 'lighten'; ex.fillStyle = EVER;
  for (const b of blues) { if (b.down) continue; let q = c.get(b); if (!q || q.dk !== dk || Math.hypot(q.x - b.x, q.z - b.z) > 0.04) { q = { x: b.x, z: b.z, dk, P: poly(G, b, b.isPlayer ? 720 : 300) }; c.set(b, q); ex.fill(q.P); } nx.fill(q.P); }
  for (const u of seen) { nx.beginPath(); nx.arc(u.x, u.z, 0.62, 0, PI2); nx.fill(); } // 어깨만 보인 적도 몸 전체를 밝힌다
  Z.t.needsUpdate = true;
}
// 마지막으로 본 자리: 끊어진 고리 + 보던 방향 + 물음표
const RED = 0xff5a3c, arcG = (() => { const p = []; for (let k = 0; k < 4; k++) p.push(new THREE.RingGeometry(0.4, 0.46, 10, 1, k * Math.PI / 2 + 0.22, Math.PI / 2 - 0.44).rotateX(-Math.PI / 2)); return p; })();
const triG = new THREE.BufferGeometry(); triG.setAttribute('position', new THREE.Float32BufferAttribute([-0.13, 0, 0.52, 0.13, 0, 0.52, 0, 0, 0.72], 3)); triG.setIndex([0, 1, 2]);
export function ghostMark(label) { const m = new THREE.MeshBasicMaterial({ color: RED, transparent: true, opacity: 0.9, depthWrite: false, depthTest: false, side: THREE.DoubleSide, toneMapped: false }), g = new THREE.Group(); for (const a of arcG) { const k = new THREE.Mesh(a, m); k.renderOrder = 18; g.add(k); } const t = new THREE.Mesh(triG, m); t.renderOrder = 18; g.add(t); const s = label('?', '#ff6a4c'); s.position.y = 0.9; s.scale.set(0.42, 0.42, 1); g.add(s); g.position.y = 0.06; g.userData = { m, s: s.material }; return g; }
