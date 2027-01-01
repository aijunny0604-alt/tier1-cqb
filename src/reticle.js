// 조준점: 마우스 커서 대신 게임이 직접 그린다. 실제 탄 퍼짐만큼 벌어지고, 쏠 때마다 총에 맞게 튀었다 돌아온다
import { KINDS } from './kinds.js';
import { UI } from './scale.js';
import { GFX } from './post.js';
const SZ = 220; let cv = null, x = null, dpr = 0, mx = -999, my = -999, ox = 0, oy = 0, vis = false, over = true, u0 = 0, chk = 0;
const K = { a: 0, va: 0, b: 0, vb: 0, w: 34, bloom: 0, pop: 0, gap: 14, hot: 0, hit: 0, hk: 0, ar: 0, killT: 0, dry: 0 };
function mount() {
  cv = document.createElement('canvas'); cv.id = 'ret'; document.body.appendChild(cv); x = cv.getContext('2d');
  addEventListener('mousemove', (e) => { mx = e.clientX; my = e.clientY; over = e.target.id === 'c'; place(); }, { passive: true }); document.addEventListener('mouseleave', () => { over = false; place(); });
}
function place() { if (!cv) return; cv.style.transform = `translate(${(mx + ox).toFixed(1)}px,${(my + oy).toFixed(1)}px) translate(-50%,-50%)`; const o = vis && over ? '1' : '0'; if (cv.style.opacity !== o) cv.style.opacity = o; }
// 한 발. J 사수가 받는 충격(action.js), 무거운 총일수록 크게 튀고 천천히 돌아온다
export function retShot(J, pellets) { const k = 0.45 + 0.55 * GFX.shake, A = Math.min(30, 2.2 + J * 1.75) * k; K.w = pellets ? 19 : J > 6.5 ? 27 : J < 3.6 ? 40 : 33; K.va += A * K.w * 1.9; K.bloom = Math.min(34, K.bloom + A * (pellets ? 0.9 : 0.42)); K.pop = 1; }
export function retDry() { K.dry = 1; }
export function retHit(kill, armor) { K.hit = 1; K.hk = kill ? 1 : 0; K.ar = armor && !kill ? 1 : 0; if (kill) K.killT = 1; }
const line = (a, b, c, d) => { x.beginPath(); x.moveTo(a, b); x.lineTo(c, d); x.stroke(); };
const two = (f, w, c, al = 1) => { x.globalAlpha = 0.88 * al; x.strokeStyle = '#05080a'; x.lineWidth = w + 3.3; f(); x.globalAlpha = al; x.strokeStyle = c; x.lineWidth = w; f(); };
// o: { on, gap 퍼짐(px), hot 적을 겨눔, rl 재장전 0~1|null, kind 'shot'|'pistol'|'smg'|'rifle', ax, ay 총구가 향한 화면 방향, side 반동으로 옆으로 밀린 거리(px), low 탄 부족, x, y }
export function retFrame(dt, o) {
  if (!cv) mount(); if (o.on && !over && mx > -900 && --chk <= 0) { chk = 6; const e = document.elementFromPoint(mx, my); if (e && e.id === 'c' && document.hasFocus()) { over = true; place(); } } // 창을 키로 닫으면 마우스가 안 움직여도 다시 나타난다
  if (vis !== o.on) { vis = o.on; const c = document.getElementById('c'); if (c) c.classList.toggle('aim', vis); if (vis && mx < -900) { mx = o.x; my = o.y; } if (!vis) K.a = K.b = K.va = K.bloom = K.hit = K.killT = 0; place(); } if (!vis) return;
  const u = UI.u, q = Math.min(2, devicePixelRatio || 1); if (dpr !== q || u0 !== u) { dpr = q; u0 = u; cv.width = cv.height = Math.round(SZ * u * q); cv.style.width = cv.style.height = SZ * u + 'px'; }
  const n = Math.max(1, Math.ceil(dt * 240)), h = dt / n; for (let i = 0; i < n; i++) { K.va += (-K.w * K.w * K.a - 1.25 * K.w * K.va) * h; K.a += K.va * h; } if (K.a > 44) { K.a = 44; if (K.va > 0) K.va *= 0.4; }
  K.b += (o.side - K.b) * (1 - Math.exp(-dt * 40)); K.bloom *= Math.exp(-dt * 9); K.pop *= Math.exp(-dt * 20); K.hit *= Math.exp(-dt * (K.hk ? 6 : 11)); K.killT = Math.max(0, K.killT - dt * 3.2); K.dry = Math.max(0, K.dry - dt * 5); K.hot += ((o.hot ? 1 : 0) - K.hot) * (1 - Math.exp(-dt * 22)); K.gap += (Math.min(58, Math.max(6, o.gap / u)) - K.gap) * (1 - Math.exp(-dt * 13));
  ox = (o.ax * K.a - o.ay * K.b / u) * u; oy = (o.ay * K.a + o.ax * K.b / u) * u; place();
  x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, cv.width, cv.height); x.setTransform(u * q, 0, 0, u * q, cv.width / 2, cv.height / 2); x.lineCap = 'butt';
  const g = K.gap + K.bloom, c = K.hot > 0.5 ? '#ff6a4d' : '#f3f1ea', L = (o.kind === 'smg' ? 9 : o.kind === 'pistol' ? 8 : 12) + K.pop * 3, W = 2.1;
  if (o.rl != null) { // 재장전: 얇은 고리가 차오른다
    two(() => { x.beginPath(); x.arc(0, 0, 15, 0, 7); x.stroke(); }, 1.6, 'rgba(243,241,234,.28)'); two(() => { x.beginPath(); x.arc(0, 0, 15, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * o.rl); x.stroke(); }, 2.2, '#e0b45c');
  } else if (o.kind === 'shot') { // 산탄총: 실제로 퍼지는 폭을 감싸는 네 조각 호
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; two(() => { x.beginPath(); x.arc(0, 0, g + 4, a - 0.42, a + 0.42); x.stroke(); }, W + 0.3, c); }
  } else { for (const [a, b] of o.kind === 'pistol' ? [[1, 0], [-1, 0], [0, 1]] : [[1, 0], [-1, 0], [0, 1], [0, -1]]) two(() => line(a * g, b * g, a * (g + L), b * (g + L)), W, c); }
  x.globalAlpha = 1; x.fillStyle = '#05080a'; x.beginPath(); x.arc(0, 0, 3.6, 0, 7); x.fill(); x.fillStyle = o.low ? KINDS.ammo.c : '#ff6a3c'; x.beginPath(); x.arc(0, 0, 2.1, 0, 7); x.fill();
  if (K.dry > 0) two(() => { x.beginPath(); x.arc(0, 0, 9, 0, 7); x.stroke(); }, 1.6, '#e4594c', K.dry);
  if (K.hit > 0.03) { const r = 7 + (1 - K.hit) * (K.hk ? 9 : 3), l = K.hk ? 11 : 8; for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) two(() => line(a * r, b * r, a * (r + l) , b * (r + l)), K.hk ? 2.5 : 1.9, K.hk ? '#ff5140' : K.ar ? '#8fc4ff' : '#ffffff', Math.min(1, K.hit * 1.8)); }
  if (K.killT > 0) two(() => { x.beginPath(); x.arc(0, 0, 16 + (1 - K.killT) * 16, 0, 7); x.stroke(); }, 1.5, '#ff5140', K.killT * 0.75); x.globalAlpha = 1;
}
// ───────── 적 이름과 체력 ─────────
const FREE = [], NAME = { walk: '감염자', run: '질주하는 감염자', big: '거구 감염자' };
export const foeName = (e) => (e.zed ? NAME[e.kind] || '감염자' : e.boss ? '류건' : e.pilot ? '드론 조종사' : e.hvt ? '핵심 인물' : e.role === 'shield' ? '방패 조직원' : e.role === 'toss' ? '투척병' : e.heavy ? '중장갑 조직원' : e.vet ? '숙련 용병' : e.kind === 'rusher' ? '돌격 조직원' : '조직원');
function plate() { const d = FREE.pop() || document.createElement('div'); if (!d._q) { d.className = 'foe'; d.innerHTML = '<b></b><div class="h"><u></u><i></i></div><div class="a"><i></i></div>'; d._q = ['b', '.h u', '.h i', '.a', '.a i'].map((k) => d.querySelector(k)); } d.style.transition = 'none'; d._q[1].style.transition = 'none'; d._k = ''; document.getElementById('foes').appendChild(d); d.style.opacity = 0; return d; }
let shown = new Set();
export function foeClear() { for (const e of shown) if (e._fp) { e._fp.remove(); FREE.push(e._fp); e._fp = null; } shown = new Set(); }
// L: [{ e, x, y, aim }] 이번 프레임에 보여 줄 적
export function foeFrame(L) {
  const now = new Set(L.map((o) => o.e)); for (const e of shown) if (!now.has(e)) { const d = e._fp; if (!d) { shown.delete(e); continue; } if (d._off == null) { d._off = performance.now(); d.style.transition = 'opacity .22s'; d.style.opacity = 0; } else if (performance.now() - d._off > 260) { d.remove(); FREE.push(d); e._fp = null; shown.delete(e); } }
  for (const o of L) { const e = o.e; let d = e._fp; if (!d) { d = e._fp = plate(); void d.offsetWidth; d._q[1].style.transition = ''; shown.add(e); d._off = 0; } if (d._off != null) { d._off = null; d.style.transition = 'opacity .1s'; d.style.opacity = 1; }
    d.style.transform = `translate(${o.x.toFixed(1)}px,${o.y.toFixed(1)}px) translate(-50%,-100%)`; const hp = e.alive ? Math.max(0.02, Math.min(1, e.hp / e.maxHp)) : 0, ar = e.maxArmor ? Math.max(0, e.armor / e.maxArmor) : 0, k = `${hp.toFixed(3)}|${ar.toFixed(2)}|${o.aim}|${e.alive}`; if (d._k === k) continue; d._k = k;
    const [b, t, i, a, ai] = d._q, n = foeName(e); if (b.textContent !== n) b.textContent = n; t.style.width = i.style.width = hp * 100 + '%'; a.style.display = e.maxArmor ? '' : 'none'; ai.style.width = ar * 100 + '%'; d.className = 'foe' + (o.aim ? ' on' : '') + (e.boss ? ' boss' : '') + (e.alive ? '' : ' dead'); }
}
