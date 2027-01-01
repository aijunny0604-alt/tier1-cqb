// 작전 탭의 작전 지도: 현장을 실제로 위에서 찍은 사진(assets/ui/ops) 위에 격자·방·문·진입로·추정 구역을 얹는다
// 사진은 D:/tier1_map_src 의 도구로 찍는다. 가구 자리는 작전마다 고정이라(layout.js) 사진과 실제가 같고, 판마다 다른 바닥 쓰레기만 사진에 없다
import './opsmap.css';
import { Grid } from './map.js';
import { nameRooms } from './places.js';
import { furnish, deploy, planOf } from './layout.js';
import { townRooms, SITES, TOWN } from './town.js';
import { openWindows } from './vault.js';
import { BLD } from './rpg.js';
import { arrow, symbol, GOLD, GREEN, PAPER, RED } from './opmap.js';
import { UI, cvDpr, cvFont } from './scale.js';
import { ic } from './icons.js';
const FONT = '"Pretendard Variable",Pretendard,sans-serif', OCH = '#e9c46a', DOOR = '#f2b071', B = 'assets/ui/ops/', LV = {}, IMG = {};
// 분대 차량 자리(yard.js 가 세워 두는 곳, 투입 지점에서 오른쪽·바깥벽에서 아래쪽)와 현장의 때·날씨
const SITE = {
  safehouse: { van: [6.5, 3.9], w: '새벽 · 맑음' }, terminal: { van: [7, 4.6], w: '밤 · 비' }, ward: { van: [8.5, 4.4], w: '밤 · 맑음' }, bunker: { van: [2.5, 7.4], w: '지하 시설' },
  blackout: { van: [6, 4.4], w: '새벽 · 정전' }, outbreak: { w: '해 진 뒤 · 맑음' }, device: { van: [7, 5.4], w: '밤 · 맑음' },
};
const base = (id) => id.replace('_h', '');
const pic = (k, cb) => { let i = IMG[k]; if (!i) { i = IMG[k] = new Image(); i.w8 = []; i.onload = () => { i.ok = true; for (const f of i.w8.splice(0)) f(); }; i.src = B + k + '.webp'; } if (i.ok) return i; if (cb) i.w8.push(cb); return null; };
export const opThumb = (m) => `<i class="opt" style="background-image:url(${B}s_${base(m.id)}.webp)"></i>`;

// 지도 자료: 게임과 같은 칸 나누기(map.js)로 방·문을 얻는다
function level(m) {
  const id = base(m.id); if (LV[id]) return LV[id];
  const G = new Grid(m.rows), town = !!m.zombie, W = G.W, H = G.H, P = G.spawn.P; if (town) { townRooms(G); openWindows(G); } else { nameRooms(G, id); furnish(G); }
  const L = LV[id] = { id, m, G, town, P, step: town ? 10 : 5, rooms: [], doors: [] }, used = new Set(), cols = town ? 88 : W;
  L.R = town ? [0, 0, 118, H] : (() => { const h = H + 12, w = Math.round(h * 2.05); return [(W - w) / 2, -3.5, w, h]; })();
  L.ref = (x, z) => String.fromCharCode(65 + Math.max(0, Math.floor(x / L.step))) + (Math.max(0, Math.floor(z / L.step)) + 1);
  const shape = (cells) => { const S = new Set(cells.map((c) => c.x + c.z * W)), f = new Path2D(), e = new Path2D(), has = (x, z) => S.has(x + z * W); for (const c of cells) { f.rect(c.x, c.z, 1.01, 1.01); if (!has(c.x - 1, c.z)) { e.moveTo(c.x, c.z); e.lineTo(c.x, c.z + 1); } if (!has(c.x + 1, c.z)) { e.moveTo(c.x + 1, c.z); e.lineTo(c.x + 1, c.z + 1); } if (!has(c.x, c.z - 1)) { e.moveTo(c.x, c.z); e.lineTo(c.x + 1, c.z); } if (!has(c.x, c.z + 1)) { e.moveTo(c.x, c.z + 1); e.lineTo(c.x + 1, c.z + 1); } } return { f, e }; };
  if (town) { // 건물 단위로 묶는다
    const by = new Map(); for (const r of G.rooms) if (!r.outdoor && r.name && r.cx < 88) { const k = Object.values(BLD).find((b) => !b.out && r.cx > b.r[0] && r.cx < b.r[2] + 1 && r.cz > b.r[1] && r.cz < b.r[3] + 1), n = k ? k.n : r.name.split(' ')[0]; (by.get(n) || by.set(n, []).get(n)).push(r); }
    for (const [n, l] of by) { const a = Math.min(...l.map((r) => r.minX)) - 1, b = Math.min(...l.map((r) => r.minZ)) - 1, c = Math.max(...l.map((r) => r.maxX)) + 2, d = Math.max(...l.map((r) => r.maxZ)) + 2, cells = []; for (let z = b; z < d; z++) for (let x = a; x < c; x++) cells.push({ x, z }); L.rooms.push({ n, r: l[0], all: l, lx: (a + c) / 2, lz: (b + d) / 2, wide: c - a, area: l.reduce((s, r) => s + r.cells.length, 0), ...shape(cells), cells, code: L.ref((a + c) / 2, (b + d) / 2), need: Object.keys(SITES).filter((k) => SITES[k].some(([x, z]) => l.includes(G.roomAt(x + 0.5, z + 0.5)))) }); }
  } else for (const r of G.rooms) { // 이름표 자리: 방 안에서 좌우로 가장 넓게 트인 칸
    const S = new Set(r.cells.map((c) => c.x + c.z * W)), run = (c, dx, dz) => { let n = 0, x = c.x, z = c.z; while (S.has(x + dx + (z + dz) * W) && n < 9) { x += dx; z += dz; n++; } return n; }; let b = null, bs = -1e9; const sr = r === G.roomAt(P.x + 0.5, P.z + 0.5), busy = [...(sr ? [[P.x, P.z, 4.5]] : []), ...G.doors.filter((d) => sr || d.rooms.includes(G.room[P.x + P.z * W])).map((d) => [d.x, d.z, r.doors.includes(d) ? 3.2 : 0])]; // 시작 자리와 진입로 화살표 위에는 이름을 올리지 않는다
    for (const c of r.cells) { const l = run(c, -1, 0), q = run(c, 1, 0), u = run(c, 0, -1), d = run(c, 0, 1), s = (r.corridor && G.doors.some((d) => Math.abs(d.x - c.x) < 3.4 && Math.abs(d.z - c.z) < 2.6) ? -3 : 0) + Math.min(l, q, 4) * 1.2 + Math.min(u, d, 2) * 1.5 - Math.hypot(c.x + 0.5 - r.cx, c.z + 0.5 - r.cz) * 0.22 - (G.t[c.x + c.z * W] === 2 ? 1 : 0) - [-2, -1, 1, 2].reduce((v, k) => v + (G.t[c.x + k + c.z * W] === 2 ? 0.7 : 0), 0) - (busy.some(([x, z, k]) => Math.abs(x - c.x) < k && Math.abs(z - c.z) < k) ? 5 : 0); if (s > bs) { bs = s; b = { c, w: l + q + 1, even: q - l, ev: d - u, tall: u + d + 1 }; } }
    const lx = b.c.x + 0.5 + Math.max(-0.5, Math.min(0.5, b.even / 2)), lz = b.c.z + 0.5 + Math.max(-0.5, Math.min(0.5, b.ev / 2)); let code = L.ref(lx, lz); for (const c of r.cells) { if (!used.has(code)) break; code = L.ref(c.x, c.z); } used.add(code);
    L.rooms.push({ n: r.sub || r.name || '', r, all: [r], lx, lz, wide: b.w, tall: b.tall, area: r.cells.length, cells: r.cells, code, ...shape(r.cells) });
  }
  L.at = new Map(); for (const r of L.rooms) for (const c of r.cells) L.at.set(c.x + c.z * W, r);
  const wall = (x, z) => x >= 0 && z >= 0 && x < W && z < H && G.t[x + z * W] === 1;
  for (const d of G.doors) { // 번호표는 문 옆 벽 위에
    if (d.free || d.x >= cols || (town && d.rooms.every((i) => !G.rooms[i] || !G.rooms[i].outdoor))) continue; const a = d.ns ? [[1, 0], [-1, 0]] : [[0, 1], [0, -1]], t = a.find(([x, z]) => wall(d.x + x, d.z + z) && wall(d.x + x * 2, d.z + z * 2)) || a[0]; L.doors.push({ d, no: L.doors.length + 1, tx: d.x + 0.5 + t[0] * 1.08, tz: d.z + 0.5 + t[1] * 1.08 });
  }
  { // 대원이 서는 칸: game.js 의 freeCellsNear 와 같은 차례
    L.spots = []; const seen = new Set([P.x + ',' + P.z]), q = [P]; while (q.length && L.spots.length < 8) { const c = q.shift(); L.spots.push(c); for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = c.x + dx + ',' + (c.z + dz); if (!seen.has(k) && G.free(c.x + dx, c.z + dz)) { seen.add(k); q.push({ x: c.x + dx, z: c.z + dz }); } } }
  }
  const pr = G.roomAt(P.x + 0.5, P.z + 0.5), s = SITE[id] || {}; L.start = L.rooms.find((r) => r.all.includes(pr)); L.ways = L.doors.filter((q) => q.d.rooms.includes(pr.id) && !town); if (s.van) { L.van = [P.x + s.van[0], H + s.van[1]]; L.gate = [P.x + 0.5, H]; } if (town) L.van = [TOWN.van.x, TOWN.van.z];
  // 추정 구역: 게임이 그 물건을 놓을 수 있는 방 전부(game.js 의 scatter·setupObjectives 와 같은 조건). 정확한 자리는 알 수 없다
  const far = (r, d) => r.cells.some((c) => Math.hypot(c.x - P.x, c.z - P.z) > d), rm = (d, cor) => L.rooms.filter((r) => r !== L.start && (cor || !r.r.corridor) && far(r, d));
  L.zone = town ? { star: L.rooms.filter((r) => r.need.some((k) => k !== 'med')) } : { hostage: G.spawn.H.length ? rm(9) : [], target: rm(7, true), star: rm(10), doc: rm(8), bomb: rm(m.bombs > 1 ? 9 : 14) };
  return L;
}
// 적 배치도: 이번에 투입하면 실제로 서 있을 자리. 게임과 같은 칸 나누기·같은 씨로 뽑는다
function foes(L, team) {
  const n = Math.max(0, team - 4), k = planOf(L.G) + '|' + n; if (L.fk !== k) { const G = new Grid(L.m.rows); nameRooms(G, L.id); furnish(G); deploy(G, n); L.fk = k; L.foes = G.spawn.E; } return L.foes;
}
// 방 이름 자리: 실제 글자 크기로 재어 문·번호·화살표·대원·다른 이름과 가장 덜 겹치는 칸을 고른다. 좌표는 모두 지도 원점에서의 화소
function lay(x, L, s, fs, ds, bars) {
  const { G } = L, W = G.W, ob = bars.slice(), out = new Map(), hit = (a, b) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1])), wd = (t, k) => { x.font = `700 ${(fs * k).toFixed(1)}px ${FONT}`; return x.measureText(t).width; };
  for (const r of [...L.rooms].sort((a, b) => a.area - b.area)) {
    const opt = []; for (const k of [1, 0.86]) { const cw = wd(r.code, 0.82 * k) + 8 * ds, hc = fs * 1.06 * k, sets = [[r.n]]; if (r.n.includes(' ')) sets.push(r.n.split(' ')); for (const T of sets) { const tw = Math.max(...T.map((t) => wd(t, 1.02 * k))) + 4 * ds, h = fs * k * (1.1 + T.length * 1.14); opt.push({ k, T, p: (k < 1 ? 1.1 : 0) + (T.length > 1 ? 0.5 : 0), b: [[-cw / 2, -h / 2, cw / 2, -h / 2 + hc], [-tw / 2, -h / 2 + hc, tw / 2, h / 2]] }); } const t = wd(`${r.code} ${r.n}`, 0.96 * k) + 10 * ds; opt.push({ k, one: 1, p: (k < 1 ? 1.1 : 0) + 0.7, b: [[-t / 2, -fs * 0.63 * k, t / 2, fs * 0.63 * k]] }); }
    const g = r.r, near = ob.filter((q) => q[2] > (g.minX - 2) * s && q[0] < (g.maxX + 3) * s && q[3] > (g.minZ - 2) * s && q[1] < (g.maxZ + 3) * s), S = new Set(r.cells.map((c) => c.x + c.z * W)), u = fs * fs; let best = null, bv = 1e9;
    for (const c of r.cells) for (let h = 0; h < 4; h++) { const wx = c.x + 0.5 + (h & 1) * 0.5, wz = c.z + 0.5 + (h >> 1) * 0.5, a = wx * s, b = wz * s, d0 = Math.hypot(wx - r.lx, wz - r.lz) * 0.16; if (d0 > bv) continue;
      for (const o of opt) { let v = d0 + o.p; for (const q of o.b) { if (v >= bv) break; const z = [a + q[0] - 2 * ds, b + q[1] - 1 * ds, a + q[2] + 2 * ds, b + q[3] + 1 * ds]; for (const n of near) { const m = hit(z, n); if (m) v += 0.5 + m / u * n[4]; } for (let j = Math.floor(z[1] / s); j * s < z[3]; j++) for (let i = Math.floor(z[0] / s); i * s < z[2]; i++) if (!S.has(i + j * W)) v += hit(z, [i * s, j * s, (i + 1) * s, (j + 1) * s]) / u * 1.5; } if (v < bv) { bv = v; best = { a, b, o }; } } }
    out.set(r, best); for (const q of best.o.b) ob.push([best.a + q[0], best.b + q[1], best.a + q[2], best.b + q[3], 6]);
  }
  return out;
}
const ZN = { hostage: '인질 추정 구역', target: '적 활동 구역', star: '핵심 인물 추정 구역', doc: '증거물 추정 구역', bomb: '폭발물 추정 구역' }, NEED = { fuel: '연료통', gen: '발전기', radio: '무전기', med: '구급상자' };
const kinds = (m) => (m.zombie ? [] : [m.rows.join('').includes('H') && 'hostage', ...[['hvt', 'star'], ['intel', 'doc'], ['bomb', 'bomb']].map(([a, b]) => (m.extra || []).includes(a) && b)].filter(Boolean));

// 지도 칸: 머리띠·캔버스·확대 단추·범례
export function opsMapHTML(m, code, name, tag, o) {
  const s = SITE[base(m.id)] || {}, L = level(m), lk = L.doors.filter((d) => d.d.locked).length, sw = (k, t) => `<span><i class="k ${k}"></i>${t}</span>`;
  return `<div class="omh"><b>${code}</b><strong>${name}</strong><span>${tag}</span><span>${s.w || ''}</span><em>대외비</em></div>
    <div class="mapw om${L.town ? ' tw' : ''}"><canvas id="mmap"></canvas><div class="omz"><button data-omz="1" aria-label="확대">${ic('plus')}</button><button data-omz="-1" aria-label="축소"><svg viewBox="0 0 16 16"><path d="M3.5 8h9"/></svg></button><button data-omz="0">전체</button></div><div class="omt"></div></div>
    <div class="lg omg">${L.town ? sw('sp', '투입 지점') + sw('vn', '장갑 밴') + sw('zn', '물자 추정 건물') + sw('dr', '바깥문') + sw('wn', '창문') + sw('bl', '봉쇄선') : sw('sp', '대원 시작 자리') + sw('en', '진입로') + sw('dr', '문') + (lk ? sw(o.inside ? 'dr' : 'lk', o.inside ? '협조자가 연 문' : '잠긴 문') : '') + (kinds(m).length ? `<span><i class="k zn"></i><i class="cd">A1</i>추정 구역</span>` : '')}${o.recon ? sw('fo', '정찰된 적') + (m.rows.join('').includes('A') ? sw('fo hv', '중장갑') : '') : ''}${o.recon && !L.town ? '<span class="r">투입하는 순간의 위치 · 그 뒤에는 움직인다</span>' : ''}</div>`;
}
let VW = {}, cur = null;
const halo = (x, t, a, b, c, w) => { x.lineJoin = 'round'; x.strokeStyle = 'rgba(6,9,11,.88)'; x.lineWidth = w; x.strokeText(t, a, b); x.fillStyle = c; x.fillText(t, a, b); };
function pill(x, t, a, b, w, h, bg, fg, r) { x.beginPath(); x.roundRect(a - w / 2, b - h / 2, w, h, r); x.fillStyle = bg; x.fill(); x.fillStyle = fg; x.fillText(t, a, b + h * 0.04); }

/* o: { team 인원, recon, inside } */
export function opsMap(box, m, o = {}) {
  const cv = box && box.querySelector('#mmap'); if (!cv) return; const L = level(m), { G, R, town } = L, W = G.W, H = G.H, tip = box.querySelector('.omt'), V = VW.id === L.id ? VW : (VW = { id: L.id, k: 1 }), C = (cur = { hov: null, door: null, zone: null, obj: null }), kd = kinds(m); let g = null, raf = 0, hatch = null;
  const view = town ? [0, 0, 92, H] : [-1.6, -1.8, W + 3.2, H + 1.8 + Math.min(8.3, L.van[1] - H + 1.7)], redraw = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; if (cv.isConnected) draw(); }); };
  if (V.x == null) { V.x = town ? 48 : W / 2; V.z = view[1] + view[3] / 2; }
  function draw() {
    const dpr = cvDpr(cv), w = Math.round(cv.clientWidth * dpr), h = Math.round(cv.clientHeight * dpr); if (!w || !h) return; if (cv.width !== w) cv.width = w; if (cv.height !== h) cv.height = h;
    const x = cv.getContext('2d'), ds = dpr * UI.u, mg = Math.round(Math.max(18 * ds, cvFont(cv, 0) * dpr * 1.5)), vw = w - mg * 2, vh = h - mg * 2, s = Math.min(vw / view[2], vh / view[3]) * V.k, hx = vw / s / 2, hz = vh / s / 2, mid = (c, a, n, q) => (q * 2 >= n ? a + n / 2 : Math.max(a + q, Math.min(a + n - q, c))); V.x = mid(V.x, R[0], R[2], hx); V.z = mid(V.z, R[1], R[3], hz);
    const ox = mg + vw / 2 - V.x * s, oy = mg + vh / 2 - V.z * s, X = (a) => ox + a * s, Y = (b) => oy + b * s; g = { s: s / dpr, ox: ox / dpr, oy: oy / dpr, mg: mg / dpr };
    const f1 = cvFont(cv, 1) * dpr * Math.min(1.35, Math.sqrt(V.k)), fs = town ? f1 : Math.max(f1 * 0.8, Math.min(f1, s * 0.84)), F = (k, b = 600) => { x.font = `${b} ${(fs * k).toFixed(1)}px ${FONT}`; }, cell = (f) => { x.save(); x.translate(ox, oy); x.scale(s, s); f(); x.restore(); };
    x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#0c1012'; x.fillRect(0, 0, w, h); x.save(); x.beginPath(); x.rect(mg, mg, vw, vh); x.clip();
    const ph = pic(L.id, redraw); if (ph) { x.imageSmoothingQuality = 'high'; x.drawImage(ph, X(R[0]), Y(R[1]), R[2] * s, R[3] * s); } else { x.fillStyle = '#1b2124'; x.fillRect(mg, mg, vw, vh); cell(() => { x.fillStyle = '#2c3438'; for (const r of L.rooms) x.fill(r.f); }); }
    if (town) { x.fillStyle = 'rgba(8,11,13,.6)'; x.fillRect(X(89), mg, w, vh); } // 봉쇄선 밖은 작전 구역이 아니다
    // 격자
    x.strokeStyle = 'rgba(218,232,232,.15)'; x.lineWidth = Math.max(1, 0.8 * ds); x.beginPath(); for (let a = Math.ceil((V.x - hx) / L.step) * L.step; a <= V.x + hx; a += L.step) { const p = Math.round(X(a)) + 0.5; x.moveTo(p, mg); x.lineTo(p, mg + vh); } for (let b = Math.ceil((V.z - hz) / L.step) * L.step; b <= V.z + hz; b += L.step) { const p = Math.round(Y(b)) + 0.5; x.moveTo(mg, p); x.lineTo(mg + vw, p); } x.stroke();
    // 방 윤곽과 추정 구역
    if (!hatch) { const c = document.createElement('canvas'), q = Math.round(7 * ds); c.width = c.height = q; const y = c.getContext('2d'); y.strokeStyle = OCH; y.lineWidth = Math.max(1, 1.1 * ds); y.beginPath(); for (const i of [-q, 0, q]) { y.moveTo(i, q); y.lineTo(i + q, 0); } y.stroke(); hatch = x.createPattern(c, 'repeat'); }
    const Z = C.obj && L.zone[C.obj] && L.zone[C.obj].length ? L.zone[C.obj] : null, base0 = new Set(Z || (town ? L.zone.star : kd.flatMap((k) => L.zone[k])));
    if (Z) cell(() => { x.fillStyle = 'rgba(8,11,13,.46)'; for (const r of L.rooms) if (!base0.has(r)) x.fill(r.f); });
    const poly = (r, f) => { x.save(); x.beginPath(); for (const c of r.cells) x.rect(X(c.x), Y(c.z), s + 0.6, s + 0.6); x.globalAlpha = f; x.fillStyle = hatch; x.fill(); x.restore(); }; for (const r of base0) poly(r, Z ? 0.36 : 0.2);
    cell(() => { x.lineJoin = x.lineCap = 'round'; for (const r of L.rooms) { const on = C.hov === r, z = base0.has(r); if (on) { x.fillStyle = 'rgba(255,255,255,.1)'; x.fill(r.f); } x.strokeStyle = 'rgba(6,9,11,.55)'; x.lineWidth = 3 * ds / s; x.stroke(r.e); x.strokeStyle = on ? '#fff' : z ? `rgba(233,196,106,${Z ? 0.95 : 0.78})` : 'rgba(226,234,232,.5)'; x.lineWidth = (on ? 2 : 1.2) * ds / s; x.stroke(r.e); } });
    if (town && G.win) { x.strokeStyle = '#8fd0dc'; x.lineWidth = 2 * ds; x.beginPath(); for (const q of G.win.values()) { if (q.x > 88) continue; const a = X(q.x + 0.5), b = Y(q.z + 0.5), l = s * 0.42; if (q.ns) { x.moveTo(a - l, b); x.lineTo(a + l, b); } else { x.moveTo(a, b - l); x.lineTo(a, b + l); } } x.stroke(); }
    // 문: 경첩에서 나온 문짝과 양쪽으로 열리는 호
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineCap = 'butt';
    const pw = (q) => { F(0.84, 700); return [Math.max(x.measureText(q.no).width + 7 * ds, 15 * ds), Math.max(fs * 1.02, 14 * ds)]; };
    for (const q of L.doors) {
      const d = q.d, lk = d.locked && !o.inside, c = lk ? '#ff6a52' : DOOR, on = C.door === q, a = d.ns ? X(d.x + 0.04) : X(d.x + 0.5), b = d.ns ? Y(d.z + 0.5) : Y(d.z + 0.04), l = s * 0.92;
      if (!town) { x.strokeStyle = c; x.globalAlpha = on ? 0.95 : 0.5; x.lineWidth = Math.max(1, ds); x.beginPath(); if (d.ns) x.arc(a, b, l, -Math.PI / 2, Math.PI / 2); else x.arc(a, b, l, 0, Math.PI); x.stroke(); x.globalAlpha = 1; }
      x.beginPath(); x.moveTo(a, b); if (d.ns) x.lineTo(a + l, b); else x.lineTo(a, b + l); x.strokeStyle = 'rgba(6,9,11,.85)'; x.lineWidth = (on ? 7 : 5.4) * ds; x.stroke(); x.strokeStyle = on ? '#fff' : c; x.lineWidth = (on ? 3.6 : 2.6) * ds; x.stroke();
    }
    // 진입로: 분대 차량에서 바깥문, 시작 방에서 첫 문들
    if (!town && L.van) {
      x.save(); x.setLineDash([6 * ds, 4 * ds]); x.beginPath(); x.moveTo(X(L.van[0]), Y(L.van[1])); x.lineTo(X(L.gate[0]), Y(L.van[1])); x.lineTo(X(L.gate[0]), Y(L.gate[1] + 0.4)); x.strokeStyle = 'rgba(6,9,11,.8)'; x.lineWidth = 4.6 * ds; x.stroke(); x.strokeStyle = GREEN; x.lineWidth = 2 * ds; x.stroke(); x.restore(); x.beginPath(); for (const [q, k] of [['rgba(6,9,11,.85)', 2], [GREEN, 0]]) { const a = X(L.gate[0]), b = Y(H - 0.9), u = 6 * ds; x.beginPath(); x.moveTo(a, b - k * ds); x.lineTo(a + u + k * ds, b + 1.7 * u + k * ds); x.lineTo(a - u - k * ds, b + 1.7 * u + k * ds); x.closePath(); x.fillStyle = q; x.fill(); }
      for (const q of L.ways) { const d = q.d, rs = G.rooms[d.rooms[0]] === L.start.r ? 1 : -1, v = d.ns ? [0, rs] : [rs, 0], cx = d.x + 0.5, cz = d.z + 0.5, a0 = X(cx - v[0] * 1.9), b0 = Y(cz - v[1] * 1.9), a1 = X(cx + v[0] * 1.5), b1 = Y(cz + v[1] * 1.5), u = 6.5 * ds; for (const [c, k] of [['rgba(6,9,11,.8)', 2.4], [GREEN, 0]]) { x.strokeStyle = x.fillStyle = c; x.lineWidth = (2.4 + k * 1.2) * ds; x.beginPath(); x.moveTo(a0, b0); x.lineTo(a1, b1); x.stroke(); x.beginPath(); x.moveTo(a1 + v[0] * (u * 1.5 + k * ds), b1 + v[1] * (u * 1.5 + k * ds)); x.lineTo(a1 + v[1] * (u + k * ds) - v[0] * k * ds, b1 + v[0] * (u + k * ds) - v[1] * k * ds); x.lineTo(a1 - v[1] * (u + k * ds) - v[0] * k * ds, b1 - v[0] * (u + k * ds) - v[1] * k * ds); x.closePath(); x.fill(); } }
      F(0.92, 600); halo(x, '분대 차량', X(L.van[0]), Y(L.van[1]), '#cfe9d8', 3.2 * ds);
    }
    if (town) { x.strokeStyle = 'rgba(224,88,66,.9)'; x.lineWidth = 2 * ds; x.setLineDash([8 * ds, 5 * ds]); x.beginPath(); x.moveTo(X(88.5), mg); x.lineTo(X(88.5), mg + vh); x.stroke(); x.setLineDash([]); const [a, b] = [X(L.van[0]), Y(L.van[1])], q = C.obj === 'target' || C.obj === 'arrow'; x.strokeStyle = 'rgba(6,9,11,.85)'; x.lineWidth = 5 * ds; const bw = 1.7 * s, bh = 3.4 * s; x.strokeRect(a - bw, b - bh, bw * 2, bh * 2); x.strokeStyle = q ? '#fff' : GREEN; x.lineWidth = (q ? 3 : 2) * ds; x.strokeRect(a - bw, b - bh, bw * 2, bh * 2); F(0.95, 700); halo(x, '장갑 밴', a, b + bh + fs * 0.9, '#cfe9d8', 3.4 * ds); F(0.95, 700); halo(x, '봉쇄선', X(88.5), Y(27), '#ff9d86', 3.4 * ds); }
    // 방 부호와 이름
    const n = Math.min(8, o.team || 4), sr = Math.max(4 * ds, Math.min(s * 0.36, 11 * ds)), E = o.recon && !town ? foes(L, o.team || 4) : [];
    if (!town) { // 비켜야 할 것: 문 번호, 문짝, 진입로, 대원, 정찰된 적
      const key = [s.toFixed(2), fs.toFixed(1), n, E.length && L.fk].join(); if (!L.lay || L.lk !== key) { const bx = []; for (const q of L.doors) { const [tw, th] = pw(q), a = q.tx * s, b = q.tz * s, d = q.d; bx.push([a - tw / 2, b - th / 2, a + tw / 2, b + th / 2, 9], d.ns ? [d.x * s, (d.z - 0.3) * s, (d.x + 1) * s, (d.z + 1.3) * s, 2.5] : [(d.x - 0.3) * s, d.z * s, (d.x + 1.3) * s, (d.z + 1) * s, 2.5]); }
        for (const q of L.ways) { const d = q.d, rs = G.rooms[d.rooms[0]] === L.start.r ? 1 : -1, c = [d.x + 0.5, d.z + 0.5], e = 1.5 + 10 * ds / s, w = 7 * ds / s, lo = rs > 0 ? -1.9 : -e, hi = rs > 0 ? e : 1.9; bx.push((d.ns ? [c[0] - w, c[1] + lo, c[0] + w, c[1] + hi] : [c[0] + lo, c[1] - w, c[0] + hi, c[1] + w]).map((v) => v * s).concat(9)); }
        for (let i = 0; i < n; i++) { const c = L.spots[i]; if (c) bx.push([(c.x + 0.5) * s - sr, (c.z + 0.5) * s - sr, (c.x + 0.5) * s + sr, (c.z + 0.5) * s + sr, 9]); } if (L.gate) bx.push([(L.gate[0] - 0.5) * s, (H - 1.2) * s, (L.gate[0] + 0.5) * s, H * s, 9]); for (const e of E) { const k = (e.heavy ? 12 : 7) * ds, a = (e.x + 0.5) * s, b = (e.z + 0.5) * s; bx.push([a - k, b - k, a + k, b + k, e.heavy ? 7 : 4]); } L.lay = lay(x, L, s, fs, ds, bx); L.lk = key; }
    }
    for (const r of L.rooms) {
      const q = town ? null : L.lay.get(r), on = C.hov === r, a = q ? ox + q.a : X(r.lx), b = q ? oy + q.b : Y(r.lz), k = q ? q.o.k : 1, T = q ? q.o.T : [r.n], sub = town && r.need.length ? r.need.map((z) => NEED[z]).join('·') + ' 추정' : '', bg = on ? '#fff' : base0.has(r) ? OCH : PAPER;
      if (q && q.o.one) { const t = `${r.code} ${r.n}`; F(0.96 * k, 700); pill(x, t, a, b, x.measureText(t).width + 10 * ds, fs * 1.25 * k, bg, '#14181a', 1.5 * ds); continue; }
      const f = fs * k, lh = f * 1.14, y0 = b - (f * 1.1 + T.length * lh) / 2; F(0.82 * k, 700); pill(x, r.code, a, y0 + f * 0.5, x.measureText(r.code).width + 8 * ds, f * 1.06, bg, '#14181a', 1.5 * ds); F((town ? 1 : 1.02) * k, 700); T.forEach((t, i) => halo(x, t, a, y0 + f * 1.1 + lh * (i + 0.55), '#fff', 3.6 * ds)); if (sub) { F(0.9, 600); halo(x, sub, a, y0 + f * 1.1 + lh * (T.length + 0.5), '#f6dc9a', 3.2 * ds); }
    }
    if (!town) for (const q of L.doors) { const lk = q.d.locked && !o.inside, on = C.door === q, [tw, th] = pw(q); pill(x, q.no, X(q.tx), Y(q.tz), tw, th, lk ? '#c93f2c' : on ? '#fff' : 'rgba(12,16,18,.9)', lk ? '#fff' : on ? '#14181a' : '#ffd2a6', 2 * ds); }
    if (town) { arrow(x, X(L.P.x + 0.5), Y(L.P.z + 0.5), Math.PI, 1.3 * ds, '#bfe6cc'); F(0.95, 700); halo(x, '투입 지점', X(L.P.x + 0.5), Y(L.P.z + 0.5) + 23 * ds, '#cfe9d8', 3.4 * ds); } else for (let i = 0; i < n; i++) { const c = L.spots[i]; if (!c) break; x.beginPath(); x.arc(X(c.x + 0.5), Y(c.z + 0.5), sr, 0, 7); x.fillStyle = i ? '#4f7a5f' : '#bfe6cc'; x.strokeStyle = 'rgba(6,9,11,.9)'; x.lineWidth = 1.6 * ds; x.fill(); x.stroke(); if (sr > 6 * ds) { x.font = `700 ${(sr * 1.25).toFixed(1)}px ${FONT}`; x.fillStyle = i ? '#eaf6ee' : '#14201a'; x.fillText(i + 1, X(c.x + 0.5), Y(c.z + 0.5) + sr * 0.08); } }
    if (o.recon && !town) for (const e of E) { const a = X(e.x + 0.5), b = Y(e.z + 0.5), k = (e.heavy ? 1.15 : 0.85) * ds; symbol(x, a, b, k, '#ff6a52', 'e', e.heavy); }
    if (Z) { const t = town ? '필수 물자가 있을 수 있는 건물' : `${ZN[C.obj]} ${Z.length >= L.rooms.length - 1 ? '시작 지점을 뺀 모든 방' : Z.length + '곳'}`; F(1.02, 700); const tw = x.measureText(t).width + 20 * ds; pill(x, t, mg + vw / 2, mg + 20 * ds, tw, fs * 1.9, 'rgba(12,16,18,.92)', '#f6dc9a', 3 * ds); }
    x.restore();
    // 테두리 좌표 띠, 축척, 방위
    x.strokeStyle = 'rgba(228,234,232,.4)'; x.lineWidth = Math.max(1, ds); x.strokeRect(mg, mg, vw, vh); x.font = `600 ${(cvFont(cv, 0) * dpr * 0.92).toFixed(1)}px ${FONT}`; x.fillStyle = 'rgba(214,224,222,.78)'; const WW = town ? 88 : W;
    for (let i = 0; i * L.step < WW; i++) { const a = X(Math.min(WW, (i + 1) * L.step) / 2 + i * L.step / 2); if (a > mg && a < mg + vw) for (const b of [mg / 2, h - mg / 2]) x.fillText(String.fromCharCode(65 + i), a, b); } for (let j = 0; j * L.step < H; j++) { const b = Y(Math.min(H, (j + 1) * L.step) / 2 + j * L.step / 2); if (b > mg && b < mg + vh) for (const a of [mg / 2, w - mg / 2]) x.fillText(j + 1, a, b); }
    const f0 = cvFont(cv, 0) * dpr, un = [1, 2, 5, 10, 20].find((u) => u * s > 64 * ds) || 20, bl = un * s, bx = mg + 16 * ds, by = h - mg - 14 * ds; x.fillStyle = 'rgba(10,14,16,.78)'; x.fillRect(bx - 8 * ds, by - f0 * 1.5, bl + 16 * ds, f0 * 1.5 + 9 * ds); for (let i = 0; i < 4; i++) { x.fillStyle = i & 1 ? '#3a4448' : PAPER; x.fillRect(bx + bl / 4 * i, by - 1.5 * ds, bl / 4, 3.6 * ds); } x.fillStyle = PAPER; x.font = `600 ${f0.toFixed(1)}px ${FONT}`; x.textAlign = 'left'; x.fillText('0', bx, by - f0 * 0.75); x.textAlign = 'right'; x.fillText(un + ' m', bx + bl, by - f0 * 0.75); x.textAlign = 'center';
    const nr = Math.max(19 * ds, f0 * 1.7), nx = w - mg - nr - 7 * ds, ny = mg + nr + 7 * ds; x.fillStyle = 'rgba(10,14,16,.82)'; x.beginPath(); x.arc(nx, ny, nr, 0, 7); x.fill(); x.strokeStyle = 'rgba(228,234,232,.3)'; x.lineWidth = Math.max(1, ds); x.stroke(); x.fillStyle = PAPER; x.beginPath(); x.moveTo(nx, ny - nr * 0.86); x.lineTo(nx + nr * 0.3, ny - nr * 0.34); x.lineTo(nx - nr * 0.3, ny - nr * 0.34); x.closePath(); x.fill(); x.font = `700 ${f0.toFixed(1)}px ${FONT}`; x.fillText('북', nx, ny + nr * 0.36);
  }
  const pos = (e) => { const b = cv.getBoundingClientRect(); return [(e.clientX - b.left), (e.clientY - b.top)]; }, zoom = (f, px, py) => { const a = (px - g.ox) / g.s, b = (py - g.oy) / g.s, k = Math.max(1, Math.min(4, V.k * f)), r = k / V.k; V.k = k; V.x = a + (V.x - a) / r; V.z = b + (V.z - b) / r; redraw(); };
  const say = (html, px, py) => { tip.style.display = html ? 'block' : 'none'; if (!html) return; if (tip._h !== html) tip.innerHTML = tip._h = html; const q = cv.clientWidth, t = tip.offsetWidth, h = tip.offsetHeight; tip.style.left = Math.max(4, Math.min(q - t - 4, px + 16)) + 'px'; tip.style.top = (py + 20 + h > cv.clientHeight ? py - h - 12 : py + 20) + 'px'; };
  let drag = null; const look = (px, py) => {
    const a = (px - g.ox) / g.s, b = (py - g.oy) / g.s, d = L.doors.find((q) => (Math.hypot(q.d.x + 0.5 - a, q.d.z + 0.5 - b) < 0.75 || !town && Math.hypot(q.tx - a, q.tz - b) < 0.55)) || null, r = d ? null : L.at.get(Math.floor(a) + Math.floor(b) * W) || null; if (d !== C.door || r !== C.hov) { C.door = d; C.hov = r; redraw(); }
    if (d) { const nm = d.d.rooms.map((i) => { const q = G.rooms[i]; return q ? q.outdoor ? '거리' : q.sub || q.name : '바깥'; }), lk = d.d.locked; say(`<b>${town ? '' : d.no + '번 '}문</b><u class="${lk && !o.inside ? 'r' : ''}">${lk ? (o.inside ? '열림 · 내부 협조자' : '잠김') : '닫힘'}</u><p>${nm.join(' ↔ ')}</p>${lk && !o.inside ? '<p>문 앞에서 4번 브리칭으로 연다</p>' : ''}`, px, py); }
    else if (r) { const ds = L.doors.filter((q) => q.d.rooms.some((i) => r.all.includes(G.rooms[i]))), lk = o.inside ? 0 : ds.filter((q) => q.d.locked).length, can = town ? r.need.map((k) => NEED[k]) : kd.filter((k) => L.zone[k].includes(r)).map((k) => ({ hostage: '인질', star: '핵심 인물', doc: '증거물', bomb: '폭발물' })[k]); say(`<b>${r.n}</b><u>${r.code}</u><p>넓이 ${r.area} m² · 문 ${ds.length}${lk ? ` (잠김 ${lk})` : ''}${town ? ` · 방 ${r.all.length}` : ''}</p>${can.length ? `<p class="z">있을 수 있음: ${can.join(' · ')}</p>` : ''}`, px, py); } else say('');
  };
  cv.addEventListener('wheel', (e) => { e.preventDefault(); if (g) { zoom(Math.exp(-Math.sign(e.deltaY) * 0.2), ...pos(e)); say(''); } }, { passive: false });
  cv.addEventListener('pointerdown', (e) => { drag = { p: pos(e), x: V.x, z: V.z }; cv.setPointerCapture(e.pointerId); }); const up = () => { drag = null; cv.classList.remove('dg'); }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('pointermove', (e) => { if (!g) return; const p = pos(e); if (drag) { V.x = drag.x - (p[0] - drag.p[0]) / g.s; V.z = drag.z - (p[1] - drag.p[1]) / g.s; cv.classList.add('dg'); say(''); redraw(); } else look(...p); }); cv.addEventListener('pointerleave', () => { if (C.hov || C.door) { C.hov = C.door = null; redraw(); } say(''); });
  cv.addEventListener('dblclick', () => { V.k = 1; V.x = town ? 48 : W / 2; V.z = view[1] + view[3] / 2; redraw(); });
  box.querySelectorAll('[data-omz]').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); const k = +b.dataset.omz; if (k) zoom(k > 0 ? 1.4 : 1 / 1.4, cv.clientWidth / 2, cv.clientHeight / 2); else cv.dispatchEvent(new Event('dblclick')); }));
  const root = box.closest('.board'); root && root.querySelectorAll('.lob[data-ob]').forEach((e) => { e.addEventListener('pointerenter', () => { C.obj = e.dataset.ob; redraw(); }); e.addEventListener('pointerleave', () => { C.obj = null; redraw(); }); });
  new ResizeObserver(redraw).observe(cv); C.geo = () => ({ ...g, L }); draw();
}
if (location.search.includes('bot')) window.__om = { get cur() { return cur; }, level };

// 작전 안 미니맵: 확인한 방은 같은 사진으로. 방이 새로 밝혀질 때만 다시 그린다(ui.js mini 의 그림 보관)
export function miniOps(y, G, s, bx, by, m) {
  const id = base(m.id), im = pic('s_' + id, () => { G._mk = ''; }); if (!im) return false;
  for (const r of G.rooms) { if (!r.revealed) continue; y.save(); y.beginPath(); for (const c of r.cells) y.rect(bx + c.x * s, by + c.z * s, s + 0.5, s + 0.5); y.clip(); y.imageSmoothingQuality = 'high'; y.drawImage(im, bx, by, G.W * s, G.H * s); y.fillStyle = r.cleared ? 'rgba(70,130,96,.2)' : 'rgba(206,92,66,.16)'; y.fillRect(bx, by, G.W * s, G.H * s); y.restore(); }
  return true;
}
