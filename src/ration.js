// 전투 식량 봉지: 부푼 비닐 봉지의 눌린 접합부, 안의 내용물 자국, 잔주름, 인쇄까지 직접 만든다. 상표는 창작
import * as THREE from 'three';
const W = 0.3, H = 0.42, NX = 72, NY = 100;
let sd = 7; const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647), sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// 구김: 방향이 제각각인 접힌 선 여러 개
function creases(n, len) { const L = []; for (let i = 0; i < n; i++) { const a = rnd() * Math.PI, e = rnd(); L.push([e < 0.5 ? (rnd() < 0.5 ? -1 : 1) * (0.55 + rnd() * 0.4) : rnd() * 1.6 - 0.8, rnd() * 1.7 - 0.85, Math.cos(a), Math.sin(a), len * (0.4 + rnd()), 0.5 + rnd() * 0.5, rnd() < 0.5 ? 1 : -1]); } return L; }
function shape(top) {
  const C = creases(34, 0.34), BX = top ? [[-0.1, -0.34, 0.62, 0.32, 0.013], [0.12, 0.22, 0.56, 0.36, 0.011], [-0.42, 0.3, 0.2, 0.42, 0.007]] : [], g = new THREE.PlaneGeometry(W, H, NX, NY).rotateX(-Math.PI / 2), A = g.attributes.position;
  for (let i = 0; i < A.count; i++) {
    const u = A.getX(i) / (W / 2), v = A.getZ(i) / (H / 2), au = Math.abs(u), av = Math.abs(v), k = sm(1, 0.84, av) * sm(1, 0.9, au); let y = 0.031 * Math.pow(k, 0.62) * (1 - 0.35 * au * au) * (1 - 0.22 * v * v);
    for (const [cx, cy, w, h, d] of BX) y += d * k * sm(w * 0.5 + 0.13, w * 0.5 - 0.05, Math.abs(u - cx)) * sm(h * 0.5 + 0.1, h * 0.5 - 0.04, Math.abs(v - cy));
    for (const [cx, cy, dx, dy, l, s, sg] of C) { const px = u - cx, py = (v - cy) * 1.3, t = px * dx + py * dy, q = Math.abs(px * -dy + py * dx); if (Math.abs(t) < l && q < 0.09) y += sg * 0.0034 * s * k * (1 - Math.abs(t) / l) * Math.pow(1 - q / 0.09, 1.6); }
    y += k * 0.0016 * Math.sin(u * 19 + Math.sin(v * 11) * 2) * sm(0.45, 0.95, av); // 접합부로 모이는 세로 주름
    if (av > 0.86) y += 0.0007 * Math.sin(av * 420); A.setY(i, top ? y + 0.0012 : -y * 0.42 - 0.0012);
    A.setX(i, A.getX(i) * (1 - 0.045 * k * (1 - av)) + 0.0016 * Math.sin(v * 13)); if (av > 0.8) A.setY(i, A.getY(i) + 0.0035 * Math.sin(u * 4.2 + (v > 0 ? 1 : 3)) * sm(0.8, 1, av));
  }
  if (!top) { const I = g.index.array; for (let i = 0; i < I.length; i += 3) { const t = I[i]; I[i] = I[i + 1]; I[i + 1] = t; } } g.computeVertexNormals(); return g;
}
function print() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 1434; const x = c.getContext('2d'), F = '"Pretendard Variable",Pretendard,"Malgun Gothic",sans-serif', T = (s, X, Y, z, w = 700, al = 'left') => { x.font = `${w} ${z}px ${F}`; x.textAlign = al; x.fillText(s, X, Y); };
  x.fillStyle = '#8d7a56'; x.fillRect(0, 0, 1024, 1434); for (let i = 0; i < 2600; i++) { x.fillStyle = rnd() < 0.5 ? 'rgba(60,48,28,.035)' : 'rgba(230,214,176,.035)'; const r = 6 + rnd() * 46; x.beginPath(); x.ellipse(rnd() * 1024, rnd() * 1434, r, r * (0.3 + rnd() * 0.7), rnd() * 3, 0, 7); x.fill(); }
  for (const y of [0, 1318]) { x.fillStyle = 'rgba(48,38,22,.2)'; x.fillRect(0, y, 1024, 116); for (let i = 0; i < 15; i++) { x.fillStyle = i % 2 ? 'rgba(255,240,205,.09)' : 'rgba(30,22,12,.17)'; x.fillRect(0, y + i * 7.8, 1024, 3.6); } }
  x.fillStyle = '#2b2417'; T('전투 식량', 92, 372, 168, 800); x.fillRect(96, 412, 832, 9); T('1식', 96, 506, 70, 700); T('즉석 취식형 · 데우지 않고 먹을 수 있음', 236, 498, 37, 500);
  x.fillStyle = '#3f4a2c'; x.fillRect(96, 566, 832, 150); x.fillStyle = '#e4dabd'; T('차림 3', 128, 664, 74, 800); T('소고기 볶음밥', 900, 662, 64, 700, 'right'); x.fillStyle = '#2b2417';
  ['볶음밥 250 g', '양념 콩조림 120 g', '초코 과자 · 분말 음료', '숟가락 · 물수건'].forEach((s, i) => { x.fillRect(100, 790 + i * 62, 14, 14); T(s, 138, 808 + i * 62, 42, 500); });
  T('열량 1,100 kcal', 96, 1108, 46, 700); T('습기 없는 서늘한 곳에 보관', 96, 1168, 34, 400); T('묶음 07 - 2417', 96, 1216, 34, 400); for (let i = 0, X = 640; X < 920; i++) { const w = 3 + ((i * 7) % 4) * 3; x.fillRect(X, 1070, w, 146); X += w + 5 + ((i * 5) % 3) * 3; }
  x.fillStyle = 'rgba(43,36,23,.85)'; T('◀ 뜯는 곳', 60, 190, 34, 600); x.beginPath(); x.moveTo(0, 168); x.lineTo(24, 178); x.lineTo(0, 188); x.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function crinkle() { // 잔주름: 짧고 가는 접힌 선이 겹친 높낮이 그림
  const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'); x.fillStyle = '#808080'; x.fillRect(0, 0, 512, 512); for (let i = 0; i < 900; i++) { const X = rnd() * 512, Y = rnd() * 512, a = rnd() * 7, l = 14 + rnd() * 70, w = 1 + rnd() * 5; for (const [o, v] of [[0, 255], [w, 0]]) { x.strokeStyle = `rgba(${v},${v},${v},.09)`; x.lineWidth = w; x.beginPath(); x.moveTo(X - Math.sin(a) * o, Y + Math.cos(a) * o); x.lineTo(X + Math.cos(a) * l - Math.sin(a) * o, Y + Math.sin(a) * l + Math.cos(a) * o); x.stroke(); } }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 2.8); return t;
}
export function ration() {
  const g = new THREE.Group(), b = crinkle(), m = new THREE.MeshStandardMaterial({ color: 0xd2ccbb, map: print(), bumpMap: b, bumpScale: 1.6, roughness: 0.46, metalness: 0.05 }), k = new THREE.MeshStandardMaterial({ color: 0x756748, bumpMap: b, bumpScale: 1.6, roughness: 0.5, metalness: 0.05 });
  for (const [q, mt] of [[shape(true), m], [shape(false), k]]) { const o = new THREE.Mesh(q, mt); o.position.y = 0.016; o.castShadow = o.receiveShadow = true; g.add(o); } return g;
}
