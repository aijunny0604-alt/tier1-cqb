// 완료 연출: 제목 → 돈 → 경험치 → 물건 → 보관함으로 → 다음 할 일. 보상은 이미 저장된 뒤이며 여기서는 보여 주기만 한다
// 시각 t 하나로 모든 모양이 정해진다(멈추면 그대로 멈춘다). 매 화면 바꾸는 것은 transform, opacity, 숫자 글자뿐이고 자리 재기는 창을 만들 때 한 번만 한다
// o: { kind 'main' 의뢰 | 'side' 사건·부탁 | 'step' 이야기, n 이름, it 물건[{src,n,c,k,g}], m 돈, w 받은 뒤 지갑, xp, cuffs, lv 다음 할 일 줄, me 조작 대원, L 대원마다 {i, n 이름, l, x → L, X} }
import { xpNeed } from './data.js';
import { TIERS, tierOf } from './rpg.js';
import { sym } from './kinds.js';
import { pic } from './doll.js';
import { rwBus, loadRw } from './reward_snd.js';
import { UI } from './scale.js';
import './reward.css';
const cl = (x) => (x < 0 ? 0 : x > 1 ? 1 : x), out3 = (x) => 1 - (1 - x) ** 3, io = (x) => (x < 0.5 ? 2 * x * x : 1 - (2 - 2 * x) ** 2 / 2), pop = (x) => 1 + 2.2 * (x - 1) ** 3 + 1.2 * (x - 1) ** 2, won = (n) => Math.round(n).toLocaleString('en-US');
const still = typeof matchMedia === 'undefined' ? { matches: false } : matchMedia('(prefers-reduced-motion:reduce)'), COLS = 7, low = () => innerHeight / UI.u < 1060, TK = { t1: 1, t2: 2, t3: 3, quest: 2, note: 1, med: 1 };
const css = (e, tr, op) => { if (e._t !== tr) e.style.transform = e._t = tr; if (op != null) { const q = op < 0.004 ? 0 : op > 0.996 ? 1 : Math.round(op * 250) / 250; if (e._o !== q) e.style.opacity = e._o = q; } }, txt = (e, s) => { if (e._s !== s) e.textContent = e._s = s; };
// 막대가 거쳐 갈 구간: 레벨이 오를 때마다 끝까지 찼다가 처음부터 다시 찬다
const segs = (r) => { const a = []; for (let l = r.l; l <= r.L; l++) a.push({ l, a: l === r.l ? r.x / xpNeed(l) : 0, b: l === r.L ? r.X / xpNeed(l) : 1 }); return a; };
let P = null, tail = null; // tail: 창은 닫혔고 여운만 남은 소리
function fit(it, MAXS) { // 두 줄(낮은 화면은 한 줄)에 들어가는 만큼만. 총은 두 칸을 쓴다. 넘치면 좋은 물건부터 남기고 +N
  const w = (e) => (e.g ? 2 : 1), all = it.reduce((a, e) => a + w(e), 0); if (all <= MAXS) return [it, 0, all]; const r = it.map((e, i) => [e, i]).sort((a, b) => (TK[b[0].k] || 0) - (TK[a[0].k] || 0) || a[1] - b[1]), keep = []; let n = 1; for (const q of r) if (n + w(q[0]) <= MAXS) { keep.push(q); n += w(q[0]); } keep.sort((a, b) => a[1] - b[1]); return [keep.map((q) => q[0]), it.length - keep.length, MAXS];
}
// 완료 순간이 끊기지 않게 일을 나눈다: 판정한 화면에는 자리만 맡고, 그 뒤에 창을 짓고, 한 화면 그려져 자리가 정해진 다음(재기가 거저일 때) 시작한다
let warm = 0; function load() { loadRw(); if (warm) return; warm = 1; setTimeout(heat, 2500); }
function heat() { // 첫 완료가 무겁지 않게 안 보이는 창을 한 번 지어 본다
  const b = document.querySelector('#hud'); if (!b || P || b.style.display !== 'block') { warm = 0; return; } const h = document.createElement('div'); h.style.cssText = 'position:absolute;visibility:hidden'; b.appendChild(h); const r = (i) => ({ i, n: '대원', l: 1, x: 0, L: 1, X: 60 }), it = (g) => ({ src: 'assets/ui/i_med.webp', n: '물건', c: '#888', k: 'med', g }), p = build(h, '완료', { kind: 'main', n: '의뢰', it: [it(1), it(0)], m: 100, w: 100, xp: 60, lv: '다음', me: 0, L: [0, 1, 2, 3].map(r) }); requestAnimationFrame(() => { ready(p); draw(p, 1); h.remove(); p.k.remove(); });
}
export const RW = {
  load, h: 0, get on() { return !!P; }, get done() { return !P || P.t >= P.end; }, get t() { return P ? P.t : -1; }, get cut() { return !!P && !!P.cut; },
  show(host, big, o, quick, size) {
    this.clear(1); const w = P = { wait: 1, cut: quick, t: 0, end: 1e9, quick, hold: false, rush: 1 }; let p = null;
    const again = (f) => { if (P !== w) return; if (w.hold) w.tm = setTimeout(() => again(f), 80); else f(); }, start = () => {
      const m = w.quick ? 'quick' : still.matches ? 'still' : 'full'; if (m === 'still') p.r.classList.add('rw-q'); ready(p); p.hold = w.hold; p.rush = w.rush; p.size = size; this.h = m === 'quick' ? p.hq : p.h; if (size) size(this.h); P = p; if (m === 'full') draw(p, 0); else settle(p, m === 'quick' ? 1.35 : p.main ? 4.4 : 3.2, m); p.r.style.visibility = ''; p.last = performance.now(); p.raf = requestAnimationFrame(loop);
    };
    w.tm = setTimeout(() => again(() => { p = w.p = build(host, big, o); w.raf = requestAnimationFrame(() => { w.tm = setTimeout(() => again(start)); }); }));
  },
  // 완료 뒤에 싸움이 붙으면 얇은 한 줄로 넘어간다. 이미 걷히는 중이면 남은 시간만 줄인다
  quick() { const p = P; if (!p || p.cut) return; p.cut = true; if (p.wait) { p.quick = true; return; } if (p.mode === 'full' && p.t >= p.T.out) { p.r.classList.add('rw-fl'); p.ev = []; p.end = Math.min(p.end, p.t + 0.6); p.snd.level(0.35); return; } settle(p, p.t + Math.min(1.35, Math.max(0.8, p.end - p.t)), 'quick'); this.h = p.hq; if (p.size) p.size(p.hq); },
  pause(v) { if (P) P.hold = v; }, rush(v) { if (P) P.rush = v ? 1.35 : 1; },
  off() { const p = P; if (!p || p.wait) return this.clear(); P = null; cancelAnimationFrame(p.raf); setTimeout(() => { p.r.remove(); p.k.remove(); }, 320); const s = tail = p.snd; setTimeout(() => { s.stop(0.5); if (tail === s) setTimeout(() => { if (tail === s) tail = null; }, 540); }, p.mode === 'full' && !p.cut ? 900 : 300); }, // 여운은 남기고 창만 걷는다
  clear(keep) { if (tail && !keep) { tail.stop(); tail = null; } const p = P && P.wait ? P.p : P; if (P) { cancelAnimationFrame(P.raf); clearTimeout(P.tm); } P = null; if (p) { p.r.remove(); p.k.remove(); p.snd.stop(); } },
};
function build(host, big, o) {
  const it = o.it || [], lo = low(), [list, more, slots] = fit(it, lo ? COLS : COLS * 2), L = o.L || [], me = L.find((r) => r.i === o.me) || L[0], ot = L.filter((r) => r !== me).slice(0, 4), kind = o.kind || 'side';
  const sub = [o.n, o.cuffs ? `체포 ${o.cuffs}명` : ''].filter(Boolean).join(' · '), face = (r) => `<img src="${pic('op', r.i)}" alt="" decoding="async">`, up = me && tierOf({ lvl: me.L }) < tierOf({ lvl: me.l }) ? TIERS[tierOf({ lvl: me.L })].n : '', old = o.w != null ? won(o.w) : '';
  host.innerHTML = `<div class="rwd rw-${kind}${slots > COLS ? ' rw-two' : ''}${lo ? ' rw-low' : ''}"><i class="rwg"></i><div class="rwt"><s></s><h2>${big}</h2><s></s></div><div class="rwn">${sub}</div><div class="rwb">`
    + (o.m ? `<div class="rwm"><b><small>돈</small>+$<u style="min-width:${won(o.m).length * 0.92}ch">0</u></b>${old ? `<em>지갑 $<u>${old}</u></em>` : ''}</div>` : '')
    + (me ? `<div class="rwx"><div class="me">${face(me)}<div><p><span>${me.n}</span><b>레벨 <u>${me.l}</u></b>${up ? `<q>${up} 승급</q>` : ''}<em>경험치 +${won(o.xp)}</em></p><div class="bar"><i class="n"></i><i class="p"></i><i class="f"></i></div></div></div>${ot.length ? `<div class="ot">${ot.map((r) => `<span>${face(r)}<b>${r.l}</b><span class="bar"><i class="n"></i><i class="p"></i><i class="f"></i></span></span>`).join('')}</div>` : ''}</div>` : '')
    + `</div>${list.length ? `<div class="rwi">${list.map((e) => `<span class="ri${e.g ? ' g' : ''}" style="--q:${e.c}"><i><img src="${e.src}" alt="" decoding="async">${e.k ? sym(e.k) : ''}</i><b>${e.n}</b></span>`).join('')}${more ? `<span class="ri mr"><i>+${more}</i><b>더 받음</b></span>` : ''}</div>` : ''}${o.lv ? `<div class="rwz">${o.lv}</div>` : ''}<div class="rwq"><b>${big}</b>${o.m ? `<u>+$${won(o.m)}</u>` : ''}${me ? `<span>경험치 +${won(o.xp)}</span>${me.L > me.l ? `<span>레벨 ${me.L}</span>` : ''}` : ''}${it.length ? `<span>물건 ${it.length}개</span>` : ''}</div></div>`; const pill = document.createElement('div'); pill.className = 'rwk'; pill.innerHTML = `<small>보관함</small>${it.length ? `<b>+${it.length}</b>` : ''}${o.m && old ? `<em>$${old}</em>` : ''}`; host.closest('#hud').appendChild(pill);
  const r = host.firstChild, $ = (s) => r.querySelector(s), A = (s) => [...r.querySelectorAll(s)], bar = (e, q) => e && { n: e.querySelector('.n'), p: e.querySelector('.p'), f: e.querySelector('.f'), S: segs(q), q };
  r.style.visibility = 'hidden'; const main = kind === 'main', p = { r, o, kind, main, t: 0, last: 0, mode: 'full', hold: false, rush: 1, ev: [], ei: 0, snd: rwBus(), g: $('.rwg'), t1: $('.rwt'), h2: $('h2'), ln: A('.rwt s'), nm: $('.rwn'), b: $('.rwb'), mon: $('.rwm'), mu: $('.rwm b u'), wu: $('.rwm em u'), x: $('.rwx'), lv: $('.me p b'), lu: $('.me p u'), chip: $('q'), B: me && bar($('.me .bar'), me), O: A('.ot>span').map((e, i) => ({ e, num: e.querySelector('b'), ...bar(e.querySelector('.bar'), ot[i]) })), I: A('.ri'), z: $('.rwz'), qk: $('.rwq'), k: pill, lo, shot: 0, list, me, up, more }; return p;
}
function ready(p) { p.T = plan(p, p.main ? 1 : 0.74, p.me, p.up, p.more); p.h = measure(p); p.ev.sort((a, b) => a[0] - b[0]); }
function plan(p, k, me, up, more) {
  const { o, ev, snd, list } = p, T = { body: 0.34 * k }, at = (t, f) => ev.push([t, f]); let e = T.body + 0.2;
  at(0, () => snd.play(p.kind));
  if (o.m) { T.m0 = T.body + 0.12; T.m1 = T.m0 + (p.main ? 0.85 : 0.6); e = T.m1; let last = -1, n = 0; for (let i = 0; i <= 15; i++) { const t = T.m0 + (T.m1 - T.m0) * (1 - (1 - i / 16) ** (1 / 3)); if (t - last < 0.056) continue; last = t; const q = n++; at(t, () => snd.play('tick-' + (1 + (q % 3)), 0.8 + 0.4 * (i / 15), 0.92 + 0.26 * (i / 15))); } at(T.m1 - 0.02, () => { snd.old('pu-cash-1', p.main ? 0.3 : 0.22, 1); snd.play('it-1', 0.45, 1.12); }); }
  if (me) {
    const S = p.B.S, n = S.length, w = S.map((s) => 0.3 + 0.7 * (s.b - s.a)), W = w.reduce((a, b) => a + b, 0), D = Math.min(p.main ? 1.8 : 1.4, (p.main ? 0.65 : 0.5) * (0.5 + 0.5 * n)); let t = T.x0 = o.m ? T.m0 + (T.m1 - T.m0) * 0.62 : T.body + 0.1;
    S.forEach((s, i) => { s.t0 = t; s.t1 = t += (D * w[i]) / W; if (i < n - 1) { const top = up && tierOf({ lvl: s.l + 1 }) < tierOf({ lvl: s.l }); at(t, () => (top ? snd.play('tier') : snd.play('level', n > 3 ? 0.75 : 1, 1 + 0.06 * Math.min(i, 4)))); if (top) T.chip = t + 0.05; } });
    T.x1 = t; e = Math.max(e, t); if (T.chip) e = Math.max(e, T.chip + 0.45);
  }
  let t = e - (list.length ? 0.12 : 0); const gap = p.I.length > COLS ? 0.07 : p.I.length === COLS ? 0.1 : 0.16; T.i = p.I.map((_, i) => { const q = list[i], z = q ? TK[q.k] || 0 : 0, a = t; t += gap + (z === 3 ? 0.16 : z === 2 ? 0.07 : 0); at(a + 0.06, () => { snd.play('it-' + z, p.I.length >= COLS && z < 2 ? 0.75 : 1, 1 + 0.03 * ((i * 2) % 3 - 1)); if (q) snd.old(q.g ? 'pu-rifle-1' : z ? 'pk-metal-1' : 'pk-armor-1', q.g ? 0.2 : 0.09, 0.95); }); return a; });
  T.out = Math.max(t + 0.1, e) + (p.main ? 0.5 : 0.4) + Math.min(0.5, p.I.length * 0.04); const fly = (o.m ? 1 : 0) + p.I.length; T.st = Math.min(0.06, 0.42 / (p.I.length || 1)); T.fly = fly ? 0.42 + Math.max(0, p.I.length - 1) * T.st : 0.25; if (fly) at(T.out, () => { p.r.classList.add('rw-fl'); snd.play('out'); }); T.z = T.out + T.fly * 0.72; p.end = p.z ? T.z + (p.main ? 1.1 : 0.8) : T.out + T.fly + 0.25; if (more) T.more = more; return T;
}
// 자리 재기는 여기서 한 번만
function measure(p) {
  const H = p.r.offsetHeight, hq = p.qk.offsetHeight + 8 * UI.u, top = p.nm.offsetTop, zh = p.z ? p.z.offsetHeight : p.nm.offsetHeight, K = p.k.getBoundingClientRect(), kx = K.left + K.width / 2, ky = K.top + K.height / 2, box = (e) => { const q = e.getBoundingClientRect(); return [kx - q.left - q.width / 2, ky - q.top - q.height / 2]; };
  p.hq = hq; if (p.z) p.z.style.top = top + 'px'; p.g0 = (top + 4) / H; p.g1 = (top + zh + 10) / H; p.F = p.I.map(box); if (p.mon) p.FM = box(p.mon); return H;
}
function draw(p, t) {
  const T = p.T, a = cl(t / 0.17), hit = cl((t - 0.17) / 0.16), q = t < T.out ? 0 : cl((t - T.out) / (T.fly * 0.8)), b = cl((t - T.body) / 0.22);
  css(p.h2, `scale(${(1 + (p.main ? 0.5 : p.kind === 'side' ? 0.28 : 0.1) * (1 - a * a)).toFixed(4)})`, cl(t / 0.1)); css(p.t1, `translateY(${(Math.sin(hit * Math.PI) * (p.main ? 0.14 : 0.07)).toFixed(3)}rem)`);
  const ln = out3(cl((t - 0.12) / 0.42)).toFixed(4); for (const e of p.ln) css(e, `scaleX(${ln})`, 1); css(p.nm, 'none', cl((t - 0.2) / 0.2) * (p.z ? 1 - q * 1.6 : 1));
  css(p.g, `scaleY(${(p.g0 + (1 - p.g0) * out3(b) - (1 - p.g1) * io(q)).toFixed(4)})`, a); css(p.b, `translateY(${(0.4 * (1 - out3(b))).toFixed(3)}rem)`, b);
  if (p.mon) { const k = t < T.m0 ? 0 : t >= T.m1 ? 1 : out3((t - T.m0) / (T.m1 - T.m0)), m = p.o.m; txt(p.mu, won(m * k)); if (p.wu) txt(p.wu, won(p.o.w - m * (1 - k))); fly(p.mon, p.FM, (t - T.out) / 0.46, 1, 0.45); }
  if (p.B) { const r = run(p.B, t); txt(p.lu, String(r.l)); css(p.lv, `scale(${(1 + 0.38 * (1 - out3(r.s)) * (r.up ? 1 : 0)).toFixed(4)})`); css(p.x, 'none', 1 - q * 1.5); if (p.chip) { const c = T.chip == null ? 0 : cl((t - T.chip) / 0.26); css(p.chip, `scale(${(1.35 - 0.35 * out3(c)).toFixed(4)})`, c); } }
  for (const w of p.O) { const r = run(w, t, p.T); txt(w.num, String(r.l)); css(w.num, `scale(${(1 + 0.3 * (1 - out3(r.s)) * (r.up ? 1 : 0)).toFixed(4)})`); }
  for (let i = 0; i < p.I.length; i++) { const u = (t - T.i[i]) / 0.24; if (t > T.out) fly(p.I[i], p.F[i], (t - T.out - i * T.st) / 0.42, 1, 0.3); else css(p.I[i], `translate(0,${(0.5 * (1 - cl(u))).toFixed(3)}rem) scale(${(u <= 0 ? 0.6 : u >= 1 ? 1 : 0.6 + 0.4 * pop(u)).toFixed(4)})`, cl(u * 2.4)); }
  if (p.z) { const z = cl((t - T.z) / 0.25); css(p.z, `translateY(${(0.35 * (1 - out3(z))).toFixed(3)}rem)`, z); }
  const ks = cl((t - T.out) / 0.2), bump = cl((t - T.out - T.fly * 0.8) / 0.22); css(p.k, `scale(${(1 + 0.07 * Math.sin(bump * Math.PI)).toFixed(4)})`, (p.FM || p.I.length) && t > T.out ? ks * cl((p.end - t) / 0.3) : 0);
}
// 오른쪽으로 먼저 비켜난 다음 아래로: 가운데 조준 자리를 지나지 않는다
function fly(e, d, u, s0, s1) { u = cl(u); const x = d[0] * (1 - (1 - u) ** 2.2), y = d[1] * u ** 3.2; css(e, u ? `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${(s0 + (s1 - s0) * (1 - (1 - u) ** 2)).toFixed(4)})` : 'none', u ? cl((1 - u) / 0.3) : 1); }
function run(b, t, T) { // 막대 하나: 지금 구간을 찾아 채운다. 밝은 조각이 이번에 얻은 몫
  const S = b.S, n = S.length; if (T && !b.w) { b.w = 1; const d = (T.x1 - T.x0) / n; S.forEach((s, i) => { s.t0 = T.x0 + d * i; s.t1 = s.t0 + d; }); } let i = 0; while (i < n - 1 && t >= S[i].t1) i++; const s = S[i], k = cl((t - s.t0) / (s.t1 - s.t0)), v = s.a + (s.b - s.a) * (i === n - 1 ? out3(k) : k), g = i ? cl((t - s.t0) / 0.3) : 1;
  css(b.n, `scaleX(${v.toFixed(4)})`); css(b.p, `scaleX(${s.a.toFixed(4)})`); css(b.f, 'none', i ? 0.5 * (1 - g) : 0); return { l: s.l, s: g, up: i > 0 };
}
// quick: 싸우는 중이라 얇은 한 줄만. still: 움직임 줄이기라 마지막 모습을 바로 보여 준다
function settle(p, end, m) { const first = !p.t; p.mode = m; p.ev = first ? [[0, () => p.snd.play(p.kind)]] : []; p.ei = 0; p.end = end; if (m === 'quick') { p.cut = true; p.snd.level(0.35); p.r.classList.remove('rw-q'); p.r.classList.add('rw-th'); css(p.k, 'none', 0); return; } draw(p, p.T.out); css(p.g, 'none', 1); css(p.nm, 'none', 1); if (p.z) css(p.z, 'none', 1); css(p.k, 'none', 0); }
function loop(now) {
  const p = P; if (!p) return; p.raf = requestAnimationFrame(loop); const dt = Math.min(0.25, Math.max(0, (now - p.last) / 1000)); p.last = now; if (p.hold || p.fz) return; p.snd.tick(); while (p.ei < p.ev.length && p.ev[p.ei][0] <= p.t) p.ev[p.ei++][1](); p.t += dt * p.rush; if (p.mode === 'full') draw(p, p.t);
}
if (typeof location !== 'undefined' && /[?&]bot/.test(location.search)) window.__rw = Object.assign(Object.defineProperty(RW, 'p', { get: () => (P && !P.wait ? P : null) }), { seek(t) { if (!P || P.wait) return 0; P.fz = 1; P.t = t; if (P.mode === 'full') { P.r.classList.toggle('rw-fl', t > P.T.out); draw(P, t); } return P.T; } }); // 시험용
