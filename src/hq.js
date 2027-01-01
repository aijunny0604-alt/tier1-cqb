// 은신처: 도시 임무의 집. 게시판·보관함·보급 담당·작전 탁자를 놓고, 다가가서 쓰는 자리를 알려 준다
import * as THREE from 'three';
import { TOWN } from './town.js';
import { fitProp } from './assets.js';
import { hangarProp } from './hangar.js';
import { BLD } from './rpg.js';
const PI = Math.PI;
export const HQ = { i: 0, n: '은신처', r: [25, 48, 37, 58], start: [28, 54], x: 31.5, z: 53.5 }, POST = { i: 1, n: '항구 초소', r: [92, 42, 99, 49], start: [96, 46], x: 96, z: 46 }, BASES = [HQ, POST];
// k: 여는 화면, x·z: 다가가 서는 자리, y: 이름표 높이
export const STATIONS = [
  { k: 'quest', n: '의뢰 게시판', x: 28.5, z: 49.2, y: 1.7 }, { k: 'team', n: '작전 탁자 · 대원', x: 28.9, z: 52.5, y: 0.9, tx: 28.9, tz: 51.5 },
  { k: 'shop', n: '상점 · 오태식', who: '오태식', x: 29.4, z: 56.5, y: 1.5, tx: 30.6, tz: 56.4 }, { k: 'gear', n: '장비 보관함', x: 35.3, z: 49.6, y: 1.5, tx: 35.3, tz: 48.6 },
  { k: 'sup', n: '물자 선반', x: 30.4, z: 49.8, y: 1.7, tx: 31, tz: 48.6 }, { k: 'sup', n: '물자 선반', x: 95.75, z: 43.7, y: 1.7, tx: 95.75, tz: 42.6 },
  { k: 'quest', n: '의뢰 무전기', x: 92.9, z: 43.8, y: 1.3, tx: 93, tz: 42.6 }, { k: 'gear', n: '장비 보관함', x: 98.6, z: 43.8, y: 1.5, tx: 98.6, tz: 42.6 }, { k: 'shop', n: '상점 · 백만호', who: '백만호', x: 95.7, z: 47.5, y: 1.4, tx: 94.5, tz: 47.5 },
];
export const inHQ = (u) => BASES.find((b) => u.x >= b.r[0] - 0.4 && u.x < b.r[2] + 1.4 && u.z >= b.r[1] - 0.4 && u.z < b.r[3] + 1.4) || null;
const tex = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const M = (color, roughness = 0.8, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
// 종이 도시 지도: 게시판과 탁자가 같이 쓴다
function cityMap(x, X, Y, w, h) {
  const s = Math.min(w / TOWN.W, h / TOWN.H); x.save(); x.translate(X, Y); x.fillStyle = '#c9c0a6'; x.fillRect(-6, -6, TOWN.W * s + 12, TOWN.H * s + 12);
  for (let z = 0; z < TOWN.H; z++) for (let i = 0; i < TOWN.W; i++) { const c = TOWN.rows[z][i], g = TOWN.g[i + z * TOWN.W]; x.fillStyle = TOWN.big[i + z * TOWN.W] === 1 ? '#8f866e' : c === '#' ? '#3a362c' : ['#b3a888', '#dcd5bf', '#cfc7ae', '#a9ad84', '#c2b999', '#8fa3a4', '#9c927a'][g] || '#c2b999'; x.fillRect(i * s, z * s, s + 0.5, s + 0.5); }
  x.fillStyle = '#2a271f'; x.textAlign = 'center'; x.font = `700 ${Math.round(3.1 * s)}px "Pretendard Variable",sans-serif`; for (const k in BLD) { const b = BLD[k]; if (!b.out) x.fillText(b.n, (b.r[0] + b.r[2] + 1) / 2 * s, ((b.r[1] + b.r[3] + 1) / 2 + 1) * s); }
  x.strokeStyle = '#a8321f'; x.lineWidth = s * 0.7; x.beginPath(); x.arc(HQ.x * s, HQ.z * s, 6.5 * s, 0, 7); x.stroke(); x.setLineDash([s * 2, s * 1.4]); x.beginPath(); x.moveTo(89 * s, 0); x.lineTo(89 * s, TOWN.H * s); x.stroke(); x.setLineDash([]); x.restore(); return s;
}
function boardTex() {
  return tex(1536, 820, (x, w, h) => {
    x.fillStyle = '#7a5b39'; x.fillRect(0, 0, w, h); for (let i = 0; i < 26000; i++) { const v = Math.random(); x.fillStyle = v < 0.5 ? 'rgba(48,31,16,.22)' : 'rgba(190,150,100,.2)'; x.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 3, 1 + Math.random() * 3); }
    const paper = (cx, cy, pw, ph, a, col, f) => { x.save(); x.translate(cx, cy); x.rotate(a); x.shadowColor = 'rgba(0,0,0,.55)'; x.shadowBlur = 14; x.shadowOffsetY = 5; x.fillStyle = col; x.fillRect(-pw / 2, -ph / 2, pw, ph); x.shadowColor = 'transparent'; f(pw, ph); x.fillStyle = '#b5301f'; x.beginPath(); x.arc(0, -ph / 2 + 12, 9, 0, 7); x.fill(); x.fillStyle = 'rgba(255,255,255,.5)'; x.beginPath(); x.arc(-3, -ph / 2 + 9, 3, 0, 7); x.fill(); x.restore(); };
    paper(560, 410, 900, 680, -0.008, '#c9c0a6', () => cityMap(x, -430, -314, 860, 640));
    const memo = (t, L) => (pw, ph) => { x.fillStyle = '#23211b'; x.textAlign = 'left'; x.font = '800 27px "Pretendard Variable",sans-serif'; x.fillText(t, -pw / 2 + 18, -ph / 2 + 54); x.fillStyle = 'rgba(35,33,27,.62)'; for (let i = 0; i < L; i++) x.fillRect(-pw / 2 + 18, -ph / 2 + 78 + i * 21, (pw - 36) * (i === L - 1 ? 0.55 : 0.86 + 0.14 * Math.sin(i * 7)), 5); };
    const photo = (pw, ph) => { x.fillStyle = '#23272a'; x.fillRect(-pw / 2 + 9, -ph / 2 + 9, pw - 18, ph - 46); x.fillStyle = '#4a5054'; x.beginPath(); x.arc(0, -ph * 0.13, pw * 0.15, 0, 7); x.fill(); x.beginPath(); x.ellipse(0, ph * 0.2, pw * 0.29, ph * 0.19, 0, Math.PI, 0); x.fill(); };
    paper(1170, 190, 250, 270, 0.05, '#e4dfd0', memo('무장 조직', 8)); paper(1400, 215, 190, 220, -0.07, '#efece2', photo); paper(1150, 510, 210, 240, -0.05, '#efece2', photo); paper(1385, 500, 250, 250, 0.03, '#d8c98d', memo('감염 구역', 7)); paper(1250, 715, 330, 130, -0.02, '#e4dfd0', memo('신고 접수', 2));
    x.strokeStyle = 'rgba(176,40,28,.9)'; x.lineWidth = 4; for (const [a, b, c, d] of [[1400, 118, 780, 250], [1150, 402, 300, 600], [1170, 68, 330, 190]]) { x.beginPath(); x.moveTo(a, b); x.lineTo(c, d); x.stroke(); }
  });
}
export function buildHQ(X) { // X: { scene, G }
  const { scene, G } = X, hall = G.roomAt(28.5, 54.5), arm = G.roomAt(35.5, 53.5), g = new THREE.Group(); scene.add(g);
  const put = (m, x, z, ry = 0, y = 0) => { if (!m) return null; m.position.set(x, y, z); m.rotation.y = ry; m.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); g.add(m); return m; }, box = (w, h, d, m, x, y, z, ry) => put(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m), x, z, ry, y), sc = (m, k) => { if (m) m.scale.multiplyScalar(k); return m; };
  const wood = M(0x5b4229, 0.75), steel = M(0x3a4145, 0.5, 0.6), olive = M(0x4a4f3a, 0.8), dark = M(0x1c1f21, 0.7);
  // 게시판: 벽에 기대 세운 큰 코르크판. 위에서 내려다봐도 읽히게 뒤로 눕힌다
  { const b = new THREE.Group(), f = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 1.55), new THREE.MeshStandardMaterial({ map: boardTex(), roughness: 0.9 })); const add = (w, h, x, y) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.06), wood); q.position.set(x, y, 0); b.add(q); }; f.position.z = 0.02; b.add(f); add(3.04, 0.08, 0, 0.8); add(3.04, 0.08, 0, -0.8); add(0.08, 1.6, -1.48, 0); add(0.08, 1.6, 1.48, 0); const bk = new THREE.Mesh(new THREE.BoxGeometry(2.95, 1.6, 0.02), dark); bk.position.z = -0.01; b.add(bk); b.rotation.x = -0.42; put(b, 28.5, 48.42, 0, 1.0); b.rotation.x = -0.42; }
  // 작전 탁자: 펼친 지도, 무전기, 손전등
  { const t = fitProp(['WoodenTable_01', 'table'], 2.0, 1.0, 0.82); put(t, 29, 51.5); const h = (t && t.userData.h) || 0.78, mp = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 0.86).rotateX(-PI / 2), new THREE.MeshStandardMaterial({ map: tex(1024, 720, (x, w, q) => { x.fillStyle = '#c9c0a6'; x.fillRect(0, 0, w, q); cityMap(x, 24, 18, w - 48, q - 36); }), roughness: 0.92 })); put(mp, 28.8, 51.52, 0.04, h + 0.006); put(sc(hangarProp('radio'), 0.95), 29.72, 51.4, -0.3, h); }
  put(fitProp(['metal_office_desk'], 1.9, 0.9, 0.8, true), 26, 48.5); { const r = put(hangarProp('radio'), 25.6, 48.5, 0.1, 0.76); if (r) r.scale.multiplyScalar(1.1); const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.3), new THREE.MeshBasicMaterial({ map: tex(256, 154, (x, w, h) => { x.fillStyle = '#061210'; x.fillRect(0, 0, w, h); x.fillStyle = '#4fb58f'; for (let i = 0; i < 9; i++) x.fillRect(12, 14 + i * 14, 40 + (i * 53) % 150, 5); }) })); box(0.56, 0.36, 0.05, dark, 26.4, 1.0, 48.3).rotation.x = -0.12; scr.rotation.x = -0.12; put(scr, 26.4, 48.335, 0, 1.0); scr.rotation.x = -0.12; }
  put(fitProp(['wooden_bookshelf_worn', 'drawer_cabinet'], 0.8, 0.5, 1.5, true), 25.32, 50.5, PI / 2);
  // 보급 담당: 계산대와 뒤 선반
  { const c = box(0.75, 0.95, 2.9, wood, 30.42, 0.475, 56.5); box(0.86, 0.05, 3.0, steel, 30.42, 0.97, 56.5); void c; put(sc(hangarProp('ammo'), 1), 30.45, 55.5, 0.2, 1.0); put(sc(hangarProp('ammo'), 1), 30.4, 57.55, -0.4, 1.0); put(fitProp(['cardboard_box_01'], 0.4, 0.4, 0.4), 30.45, 57.1, 0.5, 1.0); put(fitProp(['steel_frame_shelves_03'], 0.9, 0.45, 1.5, true), 31.5, 55.3, 0); put(fitProp(['wooden_crate_02'], 0.75, 0.75, 0.8), 31.5, 57.6, 0.2); }
  // 쉬는 자리
  put(fitProp(['vintage_day_bed'], 1.95, 0.9, 1.0, true), 25.5, 57, PI / 2);
  // 무기고: 거치대·사물함·작업대·탄약
  { const b = new THREE.Group(), pg = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.45, 0.05), M(0x6b7072, 0.75, 0.1)); b.add(pg); const rail = M(0x23282a, 0.5, 0.6); ['hk416', 'm870', 'mp7'].forEach((w, i) => { const m = X.mesh && X.mesh({ k: 'gun', w, m: {} }).children[0], y = 0.45 - i * 0.45; if (m) { m.rotation.set(0, PI / 2, 0); m.position.set(-0.12, y, 0.08); m.scale.multiplyScalar(1.15); b.add(m); } for (const q of [-0.34, 0.28]) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.03, 0.12), rail); r.position.set(q, y - 0.07, 0.07); b.add(r); } }); put(b, 34.35, 48.5, 0, 0.95); b.rotation.x = -0.5; }
  put(hangarProp('locker'), 36.2, 48.4); put(sc(hangarProp('bench'), 0.72), 37.5, 51, -PI / 2);
  put(hangarProp('crate'), 37.2, 57.4, 0.1); put(sc(hangarProp('crate'), 0.8), 37.35, 56.45, -0.25); put(sc(hangarProp('ammo'), 1.1), 36.5, 57.5, 0.5); put(sc(hangarProp('ammo'), 1.1), 37.15, 57.35, 0.2, (hangarProp('crate') || { userData: { size: { y: 0.6 } } }).userData.size?.y || 0.6); put(sc(hangarProp('pack'), 1), 36.45, 56.7, 2.4);
  put(fitProp(['vintage_day_bed'], 1.95, 0.9, 1.0), 34, 57.45);
  // 바닥 깔개와 천장등 갓(불빛은 방 조명이 맡는다)
  { const m = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 2.4).rotateX(-PI / 2), new THREE.MeshStandardMaterial({ map: tex(512, 340, (x, w, h) => { x.fillStyle = '#4a3a30'; x.fillRect(0, 0, w, h); x.strokeStyle = '#8a7455'; x.lineWidth = 10; x.strokeRect(18, 18, w - 36, h - 36); x.lineWidth = 3; x.strokeRect(38, 38, w - 76, h - 76); for (let i = 0; i < 9000; i++) { x.fillStyle = `rgba(${Math.random() < 0.5 ? '20,14,10' : '150,125,95'},.12)`; x.fillRect(Math.random() * w, Math.random() * h, 3, 1); } }), roughness: 1 })); m.receiveShadow = true; m.position.set(28.3, 0.008, 54.6); g.add(m); }
  // 항구 초소: 무전 책상, 사물함과 작업대, 백만호의 계산대, 쉬는 자리
  put(fitProp(['metal_office_desk'], 1.9, 0.9, 0.8, true), 93, 42.5); { const r = put(hangarProp('radio'), 92.6, 42.5, 0.1, 0.76); if (r) r.scale.multiplyScalar(1.2); const m = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.72), new THREE.MeshStandardMaterial({ roughness: 0.92, map: tex(1024, 434, (x, w, h) => { x.fillStyle = '#c9c0a6'; x.fillRect(0, 0, w, h); cityMap(x, 14, 14, w - 28, h - 28); }) })); m.rotation.x = -0.5; put(m, 93.4, 42.32, 0, 1.25); m.rotation.x = -0.5; }
  put(hangarProp('locker'), 97.5, 42.4); put(hangarProp('locker'), 98.4, 42.4); put(sc(hangarProp('crate'), 0.85), 99.4, 42.6, 0.1); box(0.75, 0.95, 2.9, wood, 94.42, 0.475, 47.5); box(0.86, 0.05, 3, steel, 94.42, 0.97, 47.5); put(sc(hangarProp('ammo'), 1), 94.45, 46.5, 0.2, 1); put(sc(hangarProp('ammo'), 1), 94.4, 48.5, -0.4, 1); put(fitProp(['cardboard_box_01'], 0.4, 0.4, 0.4), 94.45, 47.9, 0.4, 1); put(fitProp(['steel_frame_shelves_03'], 0.9, 0.45, 1.5, true), 92.35, 48.9, PI / 2); put(fitProp(['vintage_day_bed'], 1.95, 0.9, 1, true), 98.4, 49.4, PI);
  const post = G.roomAt(96.5, 45.5); void olive; for (const r of [hall, arm, post]) if (r) { r.revealed = r.cleared = true; r.fog.visible = false; if (r.top) r.top.visible = false; }
  return { rooms: [hall, arm, post], doors: [...new Set([hall, arm, post].flatMap((r) => r.doors))], g };
}
