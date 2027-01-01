// 물건·목표 이름표: 화면 위 작은 글자로 위치를 알려 준다. 목표는 항상(화면 밖이면 가장자리 화살표), 보급·전리품은 가까울 때만
import * as THREE from 'three';
import { TOWN } from './town.js';
import { info, kin, BLD } from './rpg.js';
import { KINDS, sym, hasSym, drawSym } from './kinds.js';
import { setRing } from './loot.js';
import { STATIONS, BASES } from './hq.js';
import { UI } from './scale.js';
import { PIN } from './guide.js';
import { hud } from './ui.js';
const hyp = Math.hypot, _v = new THREE.Vector3(), POOL = [], GOLD = KINDS.quest.c, GREEN = '#8cc09d', GREY = '#cfcbbd';
const SUP = { med: ['구급상자', 'med'], pill: ['진통제', 'med'], plate: ['방탄판', 't0'], ammo: ['탄약', 'ammo'], nade: ['수류탄', 'ammo'] }, ZI = { fuel: '연료통', gen: '발전기', radio: '무전기', med: '의료 상자' };
const inR = (r, p) => p.x >= r[0] && p.x < r[2] + 1 && p.z >= r[1] && p.z < r[3] + 1;
export const intelName = '증거물 가방';
// 지금 알려 줄 것 모음. o: 목표(항상), 아니면 가까울 때만. r: F 로 집는 거리
export function listMarks(S) {
  const L = [], p = S.player, goal = (x, z, n, c = GOLD, r = 0, y = 0.7, k) => L.push({ x, z, n, c, r, y, o: 1, k }), room = (it, n) => goal(it.room ? it.room.cx : it.x, it.room ? it.room.cz : it.z, n + ' 추정 구역');
  for (const i of (S.obj && S.obj.intel) || []) if (!i.got) i.mesh.visible ? goal(i.x, i.z, intelName, GOLD, 1.6, 0.7, 'quest') : room(i, '증거물');
  for (const b of (S.obj && S.obj.bombs) || []) if (!b.done) { if (b.mesh.visible) goal(b.x, b.z, '폭발물', KINDS.danger.c, 1.6, 0.7, 'danger'); else if (b.hint) goal(b.hint.x, b.hint.z, '폭발물 추정 구역', KINDS.danger.c); }
  for (const i of S.sup || []) if (!i.got && i.mesh.visible) L.push({ x: i.x, z: i.z, n: SUP[i.kind][0], c: KINDS[SUP[i.kind][1]].c, k: SUP[i.kind][1], r: 1.5, y: 0.45 });
  const F = S.fd; if (F) {
    const B = Object.values(BLD).filter((b) => !b.out), of = (o) => B.find((b) => inR(b.r, o)), mine = of(p); // 지붕 덮인 건물 안 물건은 그 건물에 들어갔을 때만
    for (const i of F.items) if (!i.got && i.m.visible) { const b = of(i); if (b && b !== mine && !i.quest) continue; const f = info(i.e); if (i.e.k.startsWith('note:')) { const pr = !!F.line && F.line.clue() === i.e.k, k = kin(i.e, pr), g = i.m.children[1]; if (g && g.userData.k !== k.k) setRing(g, k.k); L.push({ x: i.x, z: i.z, n: '기록 · ' + f.n, c: k.c, k: k.k, r: 1.6, y: 0.4, q: 4, pr, it: i, st: 1 }); continue; } const K = kin(i.e, i.quest); if (i.quest) goal(i.x, i.z, f.n, K.c, 1.6, 0.7, K.k); else L.push({ x: i.x, z: i.z, nr: f.cat === 'am' && !f.q, big: (f.q || 0) >= 2, n: (f.cat === 'part' && !f.n.includes(f.slot) ? `${f.slot} · ` : '') + f.n + (i.e.n > 1 ? ` ×${i.e.n}` : ''), c: K.c, k: K.k, r: 1.6, y: 0.4, q: f.q || 0, it: i }); }
    for (const s of F.ev) if (s.bx && !s.bx.open && s.state === 'open' && s.bx.m.g.visible && (inR(s.r, p) || hyp(s.x - p.x, s.z - p.z) < 14) && !(of(s.bx) && of(s.bx) !== mine)) goal(s.bx.x, s.bx.z, '보급 상자', GOLD, 1.95, 0.9);
    for (const s of F.ev) if (s.know && s.state === 'open' && !inR(s.r, p)) { const on = F.pin && F.pin.k === 'ev' && F.pin.b === s.b; goal(s.x, s.z, s.main ? BLD[s.b].n : `${s.n} · ${BLD[s.b].n}`, on ? PIN : s.main ? GOLD : GREY, 0, 1.6); if (on) L[L.length - 1].pd = F.pinD(); else if (!s.main) L[L.length - 1].lo = 1; } const ms = F.line && F.line.face(); if (ms) goal(ms.x, ms.z, ms.d < 9 ? `${ms.s.who} · ${ms.s.k === 'give' ? '전하기' : '이야기'}` : ms.s.who, F.pin && F.pin.auto ? PIN : GOLD, ms.on ? 9 : 0, 2.05);
    const sp = F.inBase && F.pin ? STATIONS.find((s) => hyp(s.x - F.pin.x, s.z - F.pin.z) < 1) : null, kp = new Set(F.inBase ? STATIONS.map((s) => s.who).filter(Boolean) : []), pinned = () => { L[L.length - 1].pd = F.pinD(); };
    if (!sp && F.pin && !(ms && F.pin.auto) && !(F.pin.auto && hyp(F.pin.x - p.x, F.pin.z - p.z) < 5) && F.pin.k !== 'ev' && !(F.pin.k === 'base' && F.homeB() === BASES[F.pin.i])) { goal(F.pin.x, F.pin.z, F.pin.n, PIN, 0, 1.6); pinned(); }
    if (F.cargo) F.cargo.marks(goal, L); const tk = F.talkTo && F.talkTo(); if (F.talkers) for (const t of F.talkers()) if (!kp.has(t.q.who)) L.push({ x: t.u.x, z: t.u.z, n: F.stOf(t.q) === 'on' ? t.q.who : `${t.q.who} · 부탁`, c: F.stOf(t.q) === 'on' ? GREY : GOLD, r: tk && tk.u === t.u ? 1.8 : 0, y: 2.05, q: 6 });
    if (F.inBase) { const ask = F.talkers().filter((t) => F.stOf(t.q) !== 'on').map((t) => t.q.who); for (const s of STATIONS) if (!(s.k === 'sup' && p.cg) && !(ms && (hyp(s.x - ms.s.at[0], s.z - ms.s.at[1]) < 0.6 || (s.who && s.who === ms.s.who))) && (s === sp || hyp(s.x - p.x, s.z - p.z) < 14)) { L.push({ x: s.x, z: s.tz ? (s.z + s.tz) / 2 : s.z - 0.5, n: s.n, c: s === sp ? PIN : GREEN, r: 1.7, y: s.y, q: 4, o: s === sp ? 1 : 0, dot: !!s.who && ask.includes(s.who) }); if (s === sp) pinned(); } }
    else { const b = F.homeB(), on = F.pin && F.pin.k === 'base' && F.pin.i === b.i; goal(b.x, b.z, b.n, on ? PIN : GREEN, 0, 1.6); if (on) pinned(); else L[L.length - 1].lo = 1; }
  } else if (S.z && S.z.items) { const left = S.z.items.filter((i) => i.k !== 'med' && !i.got).length; for (const i of S.z.items) if (!i.got) goal(i.x, i.z, ZI[i.k], KINDS[i.k === 'med' ? 'med' : 'quest'].c, 1.8, 1, i.k === 'med' ? 'med' : 'quest'); if (!left) goal(TOWN.van.x, TOWN.van.z, '장갑 밴', GOLD, 0, 1.6); }
  return L;
}
function node(i) { if (POOL[i]) return POOL[i]; const e = document.createElement('div'); e.className = 'mk'; e.innerHTML = '<u></u><kbd>F</kbd><b></b><em></em><i></i>'; document.getElementById('marks').appendChild(e); const [u, k, b, m, a] = e.children; return (POOL[i] = { e, u, k, b, m, a, s: '' }); }
let tlH = 0, tlN = 0;
const box = (x, y, w, u, tall, ed) => (ed ? [x - w / 2, y - 14 * u, x + w / 2, y + 26 * u] : [x - w / 2, y - (tall ? 57 : 36) * u, x + w / 2, y - 9 * u]), meet = (a, q) => a[0] < q[2] && a[2] > q[0] && a[1] < q[3] && a[3] > q[1];
// 좋은 물건 이름표가 앉을 자리: 위로 쌓거나 좌우로 비켜 가장 가까운 빈 곳. 다른 이름표, 대원 이름, 화면 가장자리 칸과 겹치지 않는다
const DX = [0, -0.3, 0.3, -0.6, 0.6, -0.9, 0.9, -1.2, 1.2, -1.6, 1.6];
function seat(m, x, y, w, u, out, Z, bx, W, H, TL, F) {
  const near = m === F, B = [...out.map((q) => q.r), ...Z, [0, 0, 320 * u, TL - 20 * u], [W - 430 * u, 0, W, 165 * u], [0, H - 92 * u, 840 * u, H], [W - 340 * u, H - 270 * u, W, H], ...(bx ? [bx] : [])], old = m.it.lb;
  const free = (dx, dy, n) => { const a = box(x + dx, y + dy, w, u, near); if (a[0] < 8 * u || a[2] > W - 8 * u || a[1] < 40 * u || a[3] > H - 8 * u) return false; a[0] -= 3 * u; a[2] += 3 * u; for (let i = 0; i < n; i++) if (meet(a, B[i])) return false; return true; }, cost = (dx, dy) => (dy > 0 ? dy * 1.4 : -dy) + Math.abs(dx) * 0.55;
  for (const n of [B.length, out.length]) {
    let b = null, bc = 1e9; for (let k = -9; k <= 3; k++) for (const s of DX) { const dx = s * w, dy = k * 15 * u + (k > 0 ? 32 * u : 0), c = cost(dx, dy); if (c < bc && free(dx, dy, n)) { b = [dx, dy]; bc = c; } }
    if (old && cost(old[0] * u, old[1] * u) < bc + 34 * u && free(old[0] * u, old[1] * u, n)) return [x + old[0] * u, y + old[1] * u]; // 앉았던 자리가 아직 비었으면 그대로: 걸을 때 이름표가 튀지 않게
    if (b) { m.it.lb = [b[0] / u, b[1] / u]; return [x + b[0], y + b[1]]; }
  } return [x, y];
}
export function updateMarks(S, cam) {
  const W = innerWidth, H = innerHeight, u = UI.u, ft = UI.t[2], lh = ft * 1.72, p = S.player, out = []; let n = 0;
  if (S.state === 'play' && !S.cine && p) {
    const hot = S.time - (p.fireT ?? -9) < 1.2, gun = S.blues.some((b) => S.time - (b.fireT ?? -9) < (b === p ? 2 : 1)), far = hot ? 4 : 9, Z = hud.zones(), bb = (x, y, w, o, ed) => (ed ? [x - w / 2, y - 12 * u, x + w / 2, y + 30 * u] : [x - w / 2, y - (o ? 56 : 35) * u, x + w / 2, y - 11 * u]), on = (a) => Z.find((q) => a[0] < q[2] && a[2] > q[0] && a[1] < q[3] && a[3] > q[1]); let F = null, A = []; hud.hot = hot; { let g = false, t = -9, z = false; for (const b of S.blues) t = Math.max(t, b.fireT ?? -9); for (const e of S.reds) { if (!e.alive || e.cuffed || e.state !== 'engage') continue; const d = hyp(e.x - p.x, e.z - p.z); if (e.zed) z = z || d < 8; else if (d < 24) { g = true; t = Math.max(t, e.fireT ?? -9); } } hud.war = z || (g && S.time - t < 1.2); hud.shot = hud.war ? S.time : p.fireT ?? -9; } // 내가 쏠 때만이 아니라 적·대원이 쏘거나 감염자가 덤벼도 싸움으로 본다
   
    for (const m of listMarks(S)) { if (gun && !m.o && m.r && (m.q || 0) < 2) continue; m.d = hyp(m.x - p.x, m.z - p.z); if (m.nr && m.d > 2.6) continue; if (m.o || m.d < far + (m.q || 0) * 1.5) A.push(m); }
    const T = S.fT; if (T && T.x != null) { const X = T.u || T; F = A.filter((m) => (T.it ? m.it === T.it : hyp(m.x - X.x, m.z - X.z) < 0.9)).sort((a, b) => hyp(a.x - X.x, a.z - X.z) - hyp(b.x - X.x, b.z - X.z))[0]; if (!F && T.n) A.push(F = { x: X.x, z: X.z, n: T.n, c: T.c || GOLD, r: 2, y: T.y || 1, d: hyp(X.x - p.x, X.z - p.z) }); if (F && !T.keep && T.n) F.n = T.n; }
    if (S.fNo) A.push({ x: S.fNo.x, z: S.fNo.z, n: '구급 키트 없음', c: '#f0705f', r: 0, y: 1.5, d: 0, st: 1, it: S.fNo }); A.sort((a, b) => a.d - b.d); let k = Math.min(4, A.filter((m) => m.big).length); A = A.filter((m) => m.o || m.big || m === F || k++ < 7).sort((a, b) => (b === F) - (a === F) || (b.o || 0) - (a.o || 0) || (b.st || 0) - (a.st || 0) || (b.big ? b.q : 0) - (a.big ? a.q : 0) || a.d - b.d); // 특수 등급 이상은 수를 세지 않고, 등급이 높은 것부터 자리를 잡는다
    if (!((tlN = (tlN + 1) % 20))) tlH = document.getElementById('tl').getBoundingClientRect().bottom; const TL = Math.max(430 * u, tlH + 40 * u); // 왼쪽 위 칸은 목표 줄 수에 따라 길어진다
    const bx = S.tech && S.tech.box && S.tech.box();
    for (const m of A) {
      _v.set(m.x, m.y, m.z).project(cam); let x = (_v.x + 1) / 2 * W, y = (1 - _v.y) / 2 * H, edge = false; const bk = _v.z >= 1, X0 = 90 * u, Y0 = 84 * u, Y1 = 120 * u;
      if (bk || x < X0 || x > W - X0 || y < Y0 || y > H - Y1) { if (!m.o || (m.lo && hud.fight)) continue; edge = true; const cx = W / 2, cy = H / 2; let dx = x - cx, dy = y - cy; if (bk) { dx = -dx; dy = -dy; } const s = Math.min((cx - X0) / Math.max(1e-3, Math.abs(dx)), ((dy < 0 ? cy - Y0 : H - Y1 - cy)) / Math.max(1e-3, Math.abs(dy))); x = cx + dx * s; y = cy + dy * s; m.a = Math.atan2(dy, dx); }
      if (edge) { if (x > W - 470 * u && y < 275 * u) y = 275 * u; if (Math.abs(x - W / 2) < 300 * u && y < 140 * u) y = 140 * u; if (x < 370 * u && y < TL) { if (x < y || y > 200 * u) y = TL; else x = 370 * u; } if (x < 400 * u && y > H - 270 * u) y = H - 270 * u; if (x > W - 380 * u && y > H - 290 * u) y = H - 290 * u; } // 무전·지도·대원·총 정보와 겹치지 않게
      if (bx && x > bx[0] - 70 * u && y > bx[1] - lh * 2.2 && y < bx[3]) { if (!edge) continue; y = bx[1] - lh * 2.4; } // 대원 드론 화면 창을 가리지 않는다
      const w = 26 * u + (m.k && hasSym(m.k) ? ft * 1.3 : 0) + m.n.length * ft * (m.big || m.k === 'quest' ? 1.12 : 0.93) + (m.o ? 30 * u : 0), y0 = y, x0 = x; if ((m.big || m.st) && !m.o) [x, y] = seat(m, x, y, w, u, out, Z, bx, W, H, TL, F); else { const ex = UI.t[1] * 1.4; let ok = false; for (let t = 0; t < 5 && !ok; t++) { const hit = out.find((q) => Math.abs(q.x - x) < (q.w + w) / 2 && Math.abs(q.y - y) < lh + 3 + ((q.y > y ? q.o : m.o) ? ex : 0)); ok = !hit; if (hit) y = edge && x < 400 * u && hit.y < H / 2 ? hit.y + lh + 3.5 + ex : hit.y - lh - 3.5 - (hit.o ? ex : 0); } if (!ok && !m.o && m !== F) continue; { let z = null; for (let t = 0; t < 4 && (z = on(bb(x, y, w, m.o, edge))); t++) y = z.big ? z[3] + (edge ? 14 : m.o ? 60 : 38) * u : z[1] + (edge ? -34 : 8) * u; if (z || (!m.o && (y0 - y > 70 * u || y > y0 + 4 * u || (y !== y0 && out.some((q) => Math.abs(q.x - x) < (q.w + w) / 2 && Math.abs(q.y - y) < lh))))) { if (!m.o && m !== F) continue; }
        if (m.o && y !== y0) { const dn = y > y0; for (let t = 0; t < 5; t++) { const h = out.find((q) => Math.abs(q.x - x) < (q.w + w) / 2 && Math.abs(q.y - y) < lh + 3 + (edge || (q.y > y ? q.o : m.o) ? ex : 0)); if (h) { y = h.y + (dn ? 1 : -1) * (lh + 3.5 + ex); continue; } const q = on(bb(x, y, w, m.o, edge)); if (!q) break; y = dn ? q[3] + (edge ? 14 : 60) * u : q[1] + (edge ? -34 : 8) * u; } } } } out.push({ x, y, w, o: m.o, r: box(x, y, w, u, m.o || m === F, edge) }); // 거리 숫자가 있는 표식은 그 높이만큼 더 비킨다
      const N = node(n++), near = m === F, dt = !m.o || near ? '' : m.pd == null ? Math.round(m.d) + 'm' : m.pd ? m.pd + 'm' : '', s = [m.n, m.c, m.k, near, edge, dt, m.dot].join('|');
      if (N.s !== s) { N.s = s; N.e.className = 'mk' + (m.o ? ' o' : '') + (near ? ' on' : '') + (edge ? ' ed' : '') + (m.big ? ' rr' : '') + (m.k === 'quest' ? ' qt' : ''); N.e.style.setProperty('--c', m.c); if (N.n !== m.n + m.k) { N.n = m.n + m.k; N.b.innerHTML = (m.k ? sym(m.k) : '') + '<span></span>'; N.b.lastChild.textContent = m.n; } N.m.textContent = dt; N.e.classList.toggle('dt', !!m.dot); }
      N.e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; N.e.style.opacity = m.o ? (hot && !near ? 0.55 : 1) : Math.min(1, Math.max(0.55, (far + 1 - m.d) / 3)); { const sx = Math.max(6 * u - w / 2, Math.min(w / 2 - 6 * u, x0 - x)), dx = x0 - x - sx, dy = y0 - y + 11 * u; N.u.style.height = edge || dy < 0 ? 0 : hyp(dx, dy) + 'px'; N.u.style.transform = `translateX(${sx.toFixed(1)}px) rotate(${Math.atan2(-dx, dy).toFixed(3)}rad)`; } // 이름표 아래에서 물건까지 잇는 가는 선
      if (edge) N.a.style.transform = `rotate(${m.a}rad) translateX(${(w / 2 + 14 * u) * Math.abs(Math.cos(m.a)) + 18 * u}px)`; N.e.style.display = '';
    }
  }
  for (let i = n; i < POOL.length; i++) if (POOL[i].e.style.display !== 'none') { POOL[i].e.style.display = 'none'; }
}
export function miniMarks(x, s, ox, oy, S) { // 미니맵: 목표는 마름모, 보급은 점
  const L = listMarks(S), rk = (m) => (m.k ? KINDS[m.k].r : 0); for (const m of L.sort((a, b) => rk(a) - rk(b))) { if (m.k === 'quest' || (m.k && S.z && !S.fd) ? 0 : m.o ? S.fd || S.z : S.fd && !m.q) continue; const px = ox + m.x * s, py = oy + m.z * s; if (m.k) { drawSym(x, m.k, px, py, m.k === 'quest' ? 21 : 13); continue; } x.fillStyle = m.c; if (!m.o) { x.fillRect(px - 2.2, py - 2.2, 4.4, 4.4); continue; } x.save(); x.translate(px, py); x.rotate(Math.PI / 4); x.fillRect(-4.6, -4.6, 9.2, 9.2); x.restore(); }
}
