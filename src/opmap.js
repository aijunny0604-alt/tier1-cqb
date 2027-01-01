// 작전 지도: 도시를 실제로 위에서 찍은 사진 위에 좌표 격자·건물 외곽·표식을 얹는다. 큰 지도와 미니맵이 같은 바탕을 쓴다
import { TOWN } from './town.js';
import { BLD } from './rpg.js';
import { KINDS, drawSym } from './kinds.js';
import { BASES } from './hq.js';
import { UI, cvDpr, cvFont } from './scale.js';
import { PIN, drawPin, drawRoute } from './guide.js';
export const PX = 16, GOLD = KINDS.quest.c, GREEN = '#8cc09d', PAPER = '#e4e2d8', RED = '#e0705a';
const W = TOWN.W, H = TOWN.H, FONT = '"Pretendard Variable",Pretendard,sans-serif', IMG = {}, WAIT = new Set();
let asked = false;
export function loadMap(cb) { // 사진 두 장: a 지붕까지 덮인 모습, b 지붕을 걷은 실내
  if (cb) { if (IMG.a && IMG.b) cb(); else WAIT.add(cb); } if (asked) return; asked = true;
  for (const k of ['a', 'b']) { const i = new Image(); i.onload = () => { IMG[k] = i; if (IMG.a && IMG.b) { for (const f of WAIT) f(); WAIT.clear(); } }; i.src = `assets/ui/map_${k}.webp`; }
}
export const isTown = (G) => !!G && !!G.town && G.W === W && G.H === H;
export const gridRef = (x, z) => String.fromCharCode(65 + Math.max(0, Math.min(15, Math.floor(x / 10)))) + (Math.max(0, Math.min(6, Math.floor(z / 10))) + 1);
export const placeAt = (x, z) => { let b = null, a = 1e9; for (const k in BLD) { const r = BLD[k].r, s = (r[2] - r[0]) * (r[3] - r[1]); if (x >= r[0] && x < r[2] + 1 && z >= r[1] && z < r[3] + 1 && s < a) { a = s; b = k; } } return b; };
// 사진 바탕. 확인한 방은 지붕을 걷은 사진으로 바꿔 끼운다
export function photo(G) {
  loadMap(); if (!IMG.a || !IMG.b) return null; if (!G) return IMG.a;
  let k = ''; for (const r of G.rooms) k += r.outdoor ? '' : r.revealed ? (r.cleared ? 2 : 1) : 0; if (G._pk === k) return G._ph;
  const c = G._ph || (G._ph = document.createElement('canvas')); c.width = W * PX; c.height = H * PX; const x = c.getContext('2d'); x.drawImage(IMG.a, 0, 0);
  for (const r of G.rooms) { if (r.outdoor || !r.revealed) continue; for (const q of r.cells) x.drawImage(IMG.b, q.x * PX, q.z * PX, PX, PX, q.x * PX, q.z * PX, PX, PX); if (!r.cleared) { x.fillStyle = 'rgba(224,112,90,.16)'; for (const q of r.cells) x.fillRect(q.x * PX, q.z * PX, PX, PX); } }
  G._pk = k; return c;
}
const halo = (x, t, a, b, c, w) => { x.lineJoin = 'round'; x.strokeStyle = 'rgba(5,8,10,.86)'; x.lineWidth = w; x.strokeText(t, a, b); x.fillStyle = c; x.fillText(t, a, b); };
// 건물 모서리 꺾쇠
function brackets(x, a, b, w, h, l) { x.beginPath(); for (const [u, v, i, j] of [[a, b, 1, 1], [a + w, b, -1, 1], [a, b + h, 1, -1], [a + w, b + h, -1, -1]]) { x.moveTo(u + i * l, v); x.lineTo(u, v); x.lineTo(u, v + j * l); } x.stroke(); }
// 목표 표식: 마름모 안에 종류(무장 = 가위표, 감염자 = 점 셋, 짐 = 네모)
export function symbol(x, a, b, k, c, kind, on) {
  x.save(); x.translate(a, b); x.scale(k, k); x.beginPath(); x.moveTo(0, -9); x.lineTo(9, 0); x.lineTo(0, 9); x.lineTo(-9, 0); x.closePath(); x.lineJoin = 'miter'; x.strokeStyle = 'rgba(5,8,10,.9)'; x.lineWidth = 4.4; x.stroke(); x.fillStyle = on ? c : 'rgba(10,14,16,.88)'; x.fill(); x.strokeStyle = c; x.lineWidth = 1.7; x.stroke(); x.fillStyle = x.strokeStyle = on ? '#14100a' : c; x.lineWidth = 1.6;
  if (kind === 'z') for (const [u, v] of [[0, -2.6], [-2.6, 1.8], [2.6, 1.8]]) { x.beginPath(); x.arc(u, v, 1.45, 0, 7); x.fill(); } else if (kind === 'c') x.strokeRect(-2.6, -2.6, 5.2, 5.2); else { x.beginPath(); x.moveTo(-2.7, -2.7); x.lineTo(2.7, 2.7); x.moveTo(2.7, -2.7); x.lineTo(-2.7, 2.7); x.stroke(); } x.restore();
}
export function arrow(x, a, b, ang, k, c = '#fff') { x.save(); x.translate(a, b); x.rotate(Math.PI - ang); x.scale(k, k); x.beginPath(); x.moveTo(0, -8.5); x.lineTo(6, 6.5); x.lineTo(0, 3.4); x.lineTo(-6, 6.5); x.closePath(); x.lineJoin = 'round'; x.strokeStyle = 'rgba(5,8,10,.92)'; x.lineWidth = 3.4; x.stroke(); x.fillStyle = c; x.fill(); x.restore(); }
function gridOn(x, ox, oy, s, w, a) { x.strokeStyle = `rgba(214,230,232,${a})`; x.lineWidth = w; x.beginPath(); for (let i = 10; i < W; i += 10) { x.moveTo(ox + i * s, oy); x.lineTo(ox + i * s, oy + H * s); } for (let j = 10; j < H; j += 10) { x.moveTo(ox, oy + j * s); x.lineTo(ox + W * s, oy + j * s); } x.stroke(); }
/* 큰 지도. o: { G, p, blues, ev:[{b,r,x,z,main,req,z0,crate,n}], q 의뢰, pin, path, t, hov 'ev:3'…, view:{k,x,z} }
   돌려주는 값: { s, ox, oy, ds } 화면 픽셀 = ox + x*s */
export function drawOp(cv, o = {}) {
  if (!cv) return null; const dpr = cvDpr(cv), w = Math.round(cv.clientWidth * dpr), h = Math.round(cv.clientHeight * dpr); if (!w || !h) return null; if (cv.width !== w) cv.width = w; if (cv.height !== h) cv.height = h;
  const x = cv.getContext('2d'), ds = dpr * UI.u, big = !!o.ev, m = big ? 19 * ds : 0, V = o.view || { k: 1, x: W / 2, z: H / 2 }, s0 = Math.min((w - m * 2) / W, (h - m * 2) / H), s = s0 * V.k, vw = Math.min(w - m * 2, W * s), vh = Math.min(h - m * 2, H * s), L = (w - vw) / 2, T = (h - vh) / 2;
  const hx = vw / s / 2, hz = vh / s / 2; V.x = Math.max(hx, Math.min(W - hx, V.x)); V.z = Math.max(hz, Math.min(H - hz, V.z)); const ox = L + vw / 2 - V.x * s, oy = T + vh / 2 - V.z * s, X = (a) => ox + a * s, Y = (b) => oy + b * s;
  x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, w, h); x.save(); x.beginPath(); x.rect(L, T, vw, vh); x.clip(); x.fillStyle = '#15191b'; x.fillRect(L, T, vw, vh); const ph = photo(isTown(o.G) ? o.G : null);
  if (ph) { x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(ph, ox, oy, W * s, H * s); } x.fillStyle = `rgba(9,14,17,${big ? 0.08 : 0.26})`; x.fillRect(L, T, vw, vh);
  gridOn(x, ox, oy, s, Math.max(1, 0.8 * ds), 0.15);
  const fs = cvFont(cv, big ? 1 : 0) * dpr, F = (k, b = 600) => { x.font = `${b} ${Math.round(fs * k)}px ${FONT}`; }; x.textAlign = 'center'; x.textBaseline = 'middle';
  // 봉쇄선
  x.strokeStyle = 'rgba(224,88,66,.85)'; x.lineWidth = 1.8 * ds; x.setLineDash([8 * ds, 5 * ds]); x.beginPath(); x.moveTo(X(89), oy); x.lineTo(X(89), oy + H * s); x.stroke(); x.setLineDash([]);
  const Q = o.q, EV = {}; for (const e of o.ev || []) EV[e.b] = e; if (Q) EV[Q.b] = { b: Q.b, main: 1, z0: Q.z, crate: Q.crate, n: Q.n, r: BLD[Q.b].r };
  const boxes = o.p ? [[X(o.p.x), Y(o.p.z), 11 * ds, 11 * ds]] : [], pinB = o.pin && boxes.push([X(o.pin.x), Y(o.pin.z) - 9 * ds, 9 * ds, 12 * ds]), put = (t, a, b, c, k, wt) => { if (a < L || a > L + vw || b < T || b > T + vh) return; F(k, wt); const tw = x.measureText(t).width / 2 + 3 * ds, th = fs * k * 0.72; a = Math.max(L + tw, Math.min(L + vw - tw, a)); for (let i = 0; i < 6; i++) { const q = boxes.find((v) => Math.abs(v[0] - a) < v[2] + tw && Math.abs(v[1] - b) < v[3] + th); if (!q) break; b = q[1] + q[3] + th + ds; } boxes.push([a, b, tw, th]); halo(x, t, a, b, c, 3.4 * ds); };
  for (const k in BLD) { // 사건이 있는 곳은 색 외곽과 옅은 덮개, 나머지는 흰 꺾쇠
    const B = BLD[k], e = EV[k]; if (B.out && !e) continue; const r = B.r, a = X(r[0] - (B.out ? 0 : 1)), b = Y(r[1] - (B.out ? 0 : 1)), bw = (r[2] - r[0] + (B.out ? 1 : 3)) * s, bh = (r[3] - r[1] + (B.out ? 1 : 3)) * s;
    if (e) { const c = e.main ? GOLD : PAPER, hov = o.hov === 'ev' + k; x.fillStyle = e.main ? `rgba(255,181,46,${hov ? 0.3 : 0.17})` : `rgba(228,226,216,${hov ? 0.24 : 0.1})`; x.fillRect(a, b, bw, bh); x.strokeStyle = 'rgba(5,8,10,.7)'; x.lineWidth = 4 * ds; x.strokeRect(a, b, bw, bh); x.strokeStyle = c; x.lineWidth = 1.8 * ds; x.strokeRect(a, b, bw, bh); }
    else if (o.soft === k) { x.fillStyle = 'rgba(255,181,46,.07)'; x.fillRect(a, b, bw, bh); x.strokeStyle = 'rgba(255,181,46,.75)'; x.lineWidth = 1.5 * ds; x.setLineDash([6 * ds, 4 * ds]); x.strokeRect(a, b, bw, bh); x.setLineDash([]); }
    else { x.strokeStyle = o.hov === 'bld' + k ? '#fff' : 'rgba(228,234,232,.6)'; x.lineWidth = (o.hov === 'bld' + k ? 2.4 : 1.3) * ds; brackets(x, a, b, bw, bh, Math.min(bw, bh) * 0.16); } }
  for (const b of BASES) { const r = b.r, a = X(r[0] - 1), t = Y(r[1] - 1), bw = (r[2] - r[0] + 3) * s, bh = (r[3] - r[1] + 3) * s; x.fillStyle = `rgba(110,190,140,${o.hov === 'base' + b.i ? 0.34 : 0.17})`; x.fillRect(a, t, bw, bh); x.strokeStyle = 'rgba(5,8,10,.7)'; x.lineWidth = 3.6 * ds; x.strokeRect(a, t, bw, bh); x.strokeStyle = GREEN; x.lineWidth = 1.6 * ds; x.strokeRect(a, t, bw, bh); }
  if (o.path && o.path.length > 1) { x.save(); drawRoute(x, o.path, s, ox, oy, 2.5 * ds, o.t || 0); x.restore(); }
  const sy = big ? 11 * ds : 9 * ds;
  for (const k in EV) { const e = EV[k], r = BLD[k].r, a = X((r[0] + r[2] + 1) / 2), b = Y((r[1] + r[3] + 1) / 2); symbol(x, a, b - sy, (big ? 1.15 : 1) * ds, e.main ? GOLD : PAPER, e.z0 ? 'z' : e.crate ? 'c' : 'e', e.main); boxes.push([a, b - sy, 10 * ds, 9 * ds]); }
  for (const k in EV) { const e = EV[k], r = BLD[k].r, a = X((r[0] + r[2] + 1) / 2), b = Y((r[1] + r[3] + 1) / 2); put(e.n, a, b + 7 * ds, e.main ? '#ffd88c' : '#fff', 1, 700); put(BLD[k].n, a, b + 7 * ds + fs * 1.3, 'rgba(228,226,216,.82)', 0.9, 500); }
  for (const b of BASES) { const a = X(b.x), t = Y(b.z); if (big && a > L && a < L + vw) { house(x, a, t - 13 * ds, 1.05 * ds); boxes.push([a, t - 13 * ds, 10 * ds, 9 * ds]); } put(b.n, a, t + 3 * ds, '#b6e6c6', 1, 700); }
  for (const i of o.items || []) drawSym(x, i.k, X(i.x), Y(i.z), (i.k === 'quest' ? 15 : 12) * ds); // 눈으로 본 의뢰 물품과 기록
  for (const k in BLD) if (!BLD[k].out && !EV[k]) { const r = BLD[k].r; put(BLD[k].n, X((r[0] + r[2] + 1) / 2), Y((r[1] + r[3] + 1) / 2), 'rgba(236,238,234,.92)', 0.95, 600); }
  if (big) { F(0.95, 700); halo(x, '도심', X(35), Y(32.4), 'rgba(236,238,234,.5)', 3 * ds); halo(x, '항구 구역', X(113), Y(32.4), 'rgba(236,238,234,.5)', 3 * ds); put('봉쇄선', X(89), Y(32.4), '#ff9d86', 0.9, 600); }
  if (big && V.k >= 2.2 && o.G) for (const r of o.G.rooms) if (r.sub && !r.outdoor) put(r.sub, X(r.cx), Y(r.cz), 'rgba(214,226,224,.9)', 0.86, 500); // 확대하면 방 이름
  for (const u of o.blues || []) if (!u.isPlayer) { x.beginPath(); x.arc(X(u.x), Y(u.z), 3.4 * ds, 0, 7); x.strokeStyle = 'rgba(5,8,10,.9)'; x.lineWidth = 2.4 * ds; x.stroke(); x.fillStyle = u.down ? '#9a5048' : GREEN; x.fill(); }
  for (const e of o.spots || []) { x.beginPath(); x.arc(X(e.x), Y(e.z), (e.z0 ? 2.2 : 3.6) * ds, 0, 7); x.strokeStyle = 'rgba(5,8,10,.9)'; x.lineWidth = 2.2 * ds; x.stroke(); x.fillStyle = '#f0604f'; x.fill(); } // 드론·로봇이 찾아낸 적
  if (o.pin) drawPin(x, X(o.pin.x), Y(o.pin.z), 1.15 * ds); if (o.p) arrow(x, X(o.p.x), Y(o.p.z), o.p.ang ?? 0, 1.15 * ds); x.restore();
  if (big) { // 바깥 테두리: 좌표 띠, 축척, 방위
    x.strokeStyle = 'rgba(228,234,232,.42)'; x.lineWidth = Math.max(1, ds); x.strokeRect(L, T, vw, vh); F(0.84, 600); x.fillStyle = 'rgba(214,224,222,.7)';
    for (let i = 0; i < W; i += 10) { const a = X(Math.min(W, i + 10) / 2 + i / 2); if (a > L && a < L + vw) for (const b of [T - m / 2, T + vh + m / 2]) x.fillText(gridRef(i, 0)[0], a, b); } for (let j = 0; j < H; j += 10) { const b = Y(Math.min(H, j + 10) / 2 + j / 2); if (b > T && b < T + vh && j < 60) for (const a of [L - m / 2, L + vw + m / 2]) x.fillText(gridRef(0, j)[1], a, b); }
    const bl = 20 * s, bx = L + 12 * ds, by = T + vh - 13 * ds; x.fillStyle = 'rgba(8,12,14,.72)'; x.fillRect(bx - 7 * ds, by - fs * 1.35, bl + 14 * ds, fs * 1.35 + 9 * ds); for (let i = 0; i < 4; i++) { x.fillStyle = i & 1 ? '#3a4448' : PAPER; x.fillRect(bx + bl / 4 * i, by - 1.5 * ds, bl / 4, 3.4 * ds); } x.fillStyle = PAPER; x.textAlign = 'left'; x.fillText('0', bx, by - fs * 0.66); x.textAlign = 'right'; x.fillText('20m', bx + bl, by - fs * 0.66); x.textAlign = 'center';
    const nx = L + vw - 19 * ds, ny = T + 24 * ds; x.fillStyle = 'rgba(8,12,14,.72)'; x.beginPath(); x.arc(nx, ny, 15 * ds, 0, 7); x.fill(); x.fillStyle = PAPER; x.beginPath(); x.moveTo(nx, ny - 12 * ds); x.lineTo(nx + 4 * ds, ny - 2 * ds); x.lineTo(nx - 4 * ds, ny - 2 * ds); x.closePath(); x.fill(); F(0.84, 800); x.fillText('N', nx, ny + 5.5 * ds); }
  return { s, ox, oy, ds, dpr, L, T, vw, vh };
}
// 집 기호: 거점은 이름 위에 이 그림을 붙여 사진 속 녹색 지붕과 구별한다
function house(x, a, b, k) { x.save(); x.translate(a, b); x.scale(k, k); x.beginPath(); x.moveTo(0, -8); x.lineTo(8.5, -0.5); x.lineTo(6, -0.5); x.lineTo(6, 7); x.lineTo(-6, 7); x.lineTo(-6, -0.5); x.lineTo(-8.5, -0.5); x.closePath(); x.lineJoin = 'round'; x.strokeStyle = 'rgba(5,8,10,.9)'; x.lineWidth = 3.6; x.stroke(); x.fillStyle = GREEN; x.fill(); x.fillStyle = '#122019'; x.fillRect(-1.9, 1.6, 3.8, 5.4); x.restore(); }
// 게시판의 의뢰 장소: 도시 사진에서 그 건물 둘레를 잘라 보이고, 도시 안의 자리는 구석에 작게
export function drawSpot(cv, k) {
  loadMap(() => {
    if (!cv.isConnected) return; const { r, out } = BLD[k], dpr = cvDpr(cv), ds = dpr * UI.u, w = (cv.width = Math.round(cv.clientWidth * dpr)), h = (cv.height = Math.round(cv.clientHeight * dpr)), x = cv.getContext('2d'); if (!w || !h) return;
    const s = Math.max(w / W, h / H, Math.min(w / (r[2] - r[0] + 9), h / (r[3] - r[1] + 5))), hx = w / s / 2, hz = h / s / 2, cx = Math.max(hx, Math.min(W - hx, (r[0] + r[2] + 1) / 2)), cz = Math.max(hz, Math.min(H - hz, (r[1] + r[3] + 1) / 2)), ox = w / 2 - cx * s, oy = h / 2 - cz * s, a = r[0] - (out ? 0 : 1), b = r[1] - (out ? 0 : 1), bw = r[2] - r[0] + (out ? 1 : 3), bh = r[3] - r[1] + (out ? 1 : 3);
    x.imageSmoothingQuality = 'high'; x.drawImage(IMG.a, ox, oy, W * s, H * s); x.fillStyle = 'rgba(8,12,14,.5)'; x.fillRect(0, 0, w, h); x.drawImage(out ? IMG.a : IMG.b, a * PX, b * PX, bw * PX, bh * PX, ox + a * s, oy + b * s, bw * s, bh * s);
    x.strokeStyle = 'rgba(5,8,10,.8)'; x.lineWidth = 4.5 * ds; x.strokeRect(ox + a * s, oy + b * s, bw * s, bh * s); x.strokeStyle = GOLD; x.lineWidth = 2 * ds; x.strokeRect(ox + a * s, oy + b * s, bw * s, bh * s);
    const fs = cvFont(cv, 0) * dpr, mw = Math.min(w * 0.3, 210 * ds), q = mw / W, mh = H * q, mx = w - mw - 8 * ds, my = h - mh - 8 * ds; x.fillStyle = 'rgba(8,10,11,.95)'; x.fillRect(mx - 3 * ds, my - 3 * ds, mw + 6 * ds, mh + 6 * ds); x.drawImage(IMG.a, mx, my, mw, mh); x.fillStyle = 'rgba(8,12,14,.45)'; x.fillRect(mx, my, mw, mh);
    x.fillStyle = GOLD; x.fillRect(mx + a * q, my + b * q, bw * q, bh * q); x.font = `600 ${Math.round(fs)}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; const e = BASES[0]; house(x, mx + e.x * q, my + e.z * q, 0.62 * ds);
    halo(x, BLD[k].n, ox + (a + bw / 2) * s, Math.max(fs, oy + b * s - fs * 0.9), '#ffd88c', 3.4 * ds);
  });
}
// 미니맵 바탕 (x: 미니맵 붓)
export function miniTown(x, G, s, ox, oy, cw, ch) {
  const ph = photo(isTown(G) ? G : null); if (!ph || !isTown(G)) return false; const a = Math.max(0, -ox / s), b = Math.max(0, -oy / s), w = Math.min(W - a, cw / s), h = Math.min(H - b, ch / s); x.imageSmoothingQuality = 'high'; x.drawImage(ph, a * PX, b * PX, w * PX, h * PX, ox + a * s, oy + b * s, w * s, h * s);
  x.fillStyle = 'rgba(8,13,16,.12)'; x.fillRect(0, 0, cw, ch); gridOn(x, ox, oy, s, 1, 0.13); return true;
}
// 도시가 아닌 작전의 미니맵: 확인한 방만 평면도로
export function miniPlan(y, G, s, bx, by, photo = null) { // photo: 현장 사진을 깔 수 있으면 깔고 참을 돌려준다 (opsmap.js)
  const at = (x, z) => x >= 0 && z >= 0 && x < G.W && z < G.H ? G.rooms[G.room[x + z * G.W]] : null, open = (x, z) => { const r = at(x, z); return !!r && r.revealed && G.t[x + z * G.W] !== 1; };
  y.strokeStyle = 'rgba(190,212,214,.07)'; y.lineWidth = 1; y.beginPath(); for (let i = 0; i <= G.W; i += 5) { y.moveTo(bx + i * s, by); y.lineTo(bx + i * s, by + G.H * s); } for (let j = 0; j <= G.H; j += 5) { y.moveTo(bx, by + j * s); y.lineTo(bx + G.W * s, by + j * s); } y.stroke();
  const ph = photo && photo(y, bx, by); if (!ph) for (const r of G.rooms) { if (!r.revealed) { if (G.town && !r.outdoor) { y.fillStyle = '#39434a'; for (const c of r.cells) y.fillRect(bx + c.x * s, by + c.z * s, s + 0.4, s + 0.4); } continue; } for (const c of r.cells) { const f = G.t[c.x + c.z * G.W] === 2; y.fillStyle = r.outdoor ? (f ? '#46525a' : '#232b30') : r.cleared ? (f ? '#5b7268' : '#33473f') : f ? '#5a6266' : '#30383d'; y.fillRect(bx + c.x * s, by + c.z * s, s + 0.4, s + 0.4); } }
  y.strokeStyle = 'rgba(222,232,230,.78)'; y.lineWidth = 1.6; y.lineCap = 'square'; y.beginPath(); for (const r of G.rooms) { if (!r.revealed || r.outdoor) continue; for (const c of r.cells) { const a = bx + c.x * s, b = by + c.z * s; if (!open(c.x - 1, c.z)) { y.moveTo(a, b); y.lineTo(a, b + s); } if (!open(c.x + 1, c.z)) { y.moveTo(a + s, b); y.lineTo(a + s, b + s); } if (!open(c.x, c.z - 1)) { y.moveTo(a, b); y.lineTo(a + s, b); } if (!open(c.x, c.z + 1)) { y.moveTo(a, b + s); y.lineTo(a + s, b + s); } } } y.stroke();
}
