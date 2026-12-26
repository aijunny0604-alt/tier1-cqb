// 문 지정 표시: 벽 윗면 네 귀퉁이의 가는 꺾쇠 + 문턱 양쪽 바닥의 옅은 빛. 잠김은 붉은색, 명령을 내린 문은 녹색
import * as THREE from 'three';
const C = { std: 0xf0e6cf, lock: 0xef7a5c, act: 0x9adbb0 };
function floorTex() { // 문턱에서 바깥으로 스러지는 빛과 가는 화살촉 두 줄
  const c = document.createElement('canvas'); c.width = 256; c.height = 256; const x = c.getContext('2d'), g = x.createLinearGradient(0, 256, 0, 0); g.addColorStop(0, 'rgba(255,255,255,.5)'); g.addColorStop(0.35, 'rgba(255,255,255,.16)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  x.globalCompositeOperation = 'destination-in'; const h = x.createLinearGradient(0, 0, 256, 0); h.addColorStop(0, 'rgba(0,0,0,0)'); h.addColorStop(0.14, '#000'); h.addColorStop(0.86, '#000'); h.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = h; x.fillRect(0, 0, 256, 256); x.globalCompositeOperation = 'source-over'; x.lineCap = x.lineJoin = 'round'; x.lineWidth = 7;
  for (const [y, a] of [[150, 0.85], [104, 0.42]]) { x.strokeStyle = `rgba(255,255,255,${a})`; x.beginPath(); x.moveTo(104, y - 19); x.lineTo(128, y); x.lineTo(152, y - 19); x.stroke(); } const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
}
function corner(w, o) { // 바깥 모서리가 원점인 ㄱ자
  const l = 0.25 + o, s = new THREE.Shape(); s.moveTo(-o, -o); s.lineTo(l, -o); s.lineTo(l, w + o); s.lineTo(w + o, w + o); s.lineTo(w + o, l); s.lineTo(-o, l); s.closePath(); return new THREE.ShapeGeometry(s).rotateX(Math.PI / 2);
}
export function makeDoorMark(scene, H) {
  const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color: C.std, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }), dk = new THREE.MeshBasicMaterial({ color: 0x050708, transparent: true, opacity: 0.6, depthTest: false, depthWrite: false, side: THREE.DoubleSide }), fm = new THREE.MeshBasicMaterial({ map: floorTex(), color: C.std, transparent: true, depthWrite: false, toneMapped: false }), a = corner(0.03, 0), b = corner(0.03, 0.014), top = new THREE.Group(), fl = [];
  for (let i = 0; i < 4; i++) for (const [q, t, r] of [[b, dk, 8], [a, m, 9]]) { const o = new THREE.Mesh(q, t); o.scale.set(i & 1 ? -1 : 1, 1, i & 2 ? -1 : 1); o.position.set(i & 1 ? 0.53 : -0.53, 0, i & 2 ? 0.53 : -0.53); o.renderOrder = r; top.add(o); } top.position.y = H + 0.04; g.add(top);
  for (const s of [1, -1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.8).rotateX(-Math.PI / 2).translate(0, 0, -0.9), fm); p.rotation.y = s > 0 ? 0 : Math.PI; p.position.y = 0.035; p.renderOrder = 2; g.add(p); fl.push(p); } g.visible = false; scene.add(g); let col = new THREE.Color(C.std), t0 = 0, last = null;
  return { g, set(d, act, time, p, lift = 0) { g.visible = !!d; if (!d) { last = null; return; } if (last !== d) { last = d; t0 = time; } g.position.set(d.x + 0.5, 0, d.z + 0.5); g.rotation.y = d.ns ? 0 : Math.PI / 2; for (const q of fl) q.position.y = 0.035 + lift; if (p) { const s = d.ns ? p.z - d.z - 0.5 : p.x - d.x - 0.5; fl[0].visible = s < 0; fl[1].visible = s >= 0; } const e = Math.min(1, (time - t0) / 0.16), k = 1 - (1 - e) ** 3; col.setHex(act ? C.act : d.locked && !d.open && !d.gone ? C.lock : C.std); m.color.lerp(col, 0.35); fm.color.copy(m.color); m.opacity = 0.95 * k; dk.opacity = 0.6 * k; fm.opacity = (0.5 + 0.12 * Math.sin(time * 3)) * k; const s = 1 + 0.22 * (1 - k); top.scale.set(s, 1, s); } }; // 지정되는 순간 바깥에서 모여든다
}
