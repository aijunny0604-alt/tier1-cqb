// 작전 복기: 작전 내내 위치와 사건을 가볍게 적어 두었다가, 끝난 뒤 지도 위에서 되감아 본다
import { UI } from './scale.js';
const STEP = 0.2, MAXF = 6000; // 5Hz, 최대 20분
export function recorder(S, G) {
  const units = S.units.slice(0, 80), R = { step: STEP, team: units.map((u) => (u.team === 'blue' ? 0 : u.team === 'civ' ? 2 : 1)), name: units.map((u) => (u.op && u.op.name) || ''), hvt: units.map((u) => !!u.hvt), f: [], ev: [], shots: [], doors: G.doors.map((d) => [d.x, d.z]) };
  const st = units.map(() => 0), dr = G.doors.map((d) => (d.gone ? 2 : d.open ? 1 : 0)); let next = 0;
  const who = (u) => (u.op && u.op.name) || (u.team === 'civ' ? '인질' : u.hvt ? '핵심 인물' : '적');
  const state = (u) => (u.team === 'blue' ? (u.down ? 4 : 0) : !u.alive ? 4 : u.cuffed ? 3 : u.state === 'surrender' ? 2 : u.state && u.state !== 'idle' ? 1 : 0);
  R.shot = (x, z, a, d, blue) => { if (R.shots.length < 60000) R.shots.push(S.time, x, z, a, d, blue ? 1 : 0); };
  R.mark = (k, x, z, t) => R.ev.push({ t: S.time, k, x, z, s: t });
  R.tick = () => {
    if (S.time < next || R.f.length >= MAXF) return; next = S.time + STEP - 0.001; const a = new Int16Array(units.length * 4);
    units.forEach((u, i) => { const s = state(u); a[i * 4] = u.x * 100; a[i * 4 + 1] = u.z * 100; a[i * 4 + 2] = Math.round((u.ang || 0) * 1000) % 6283; a[i * 4 + 3] = s;
      if (s !== st[i]) { const tm = R.team[i]; if (s === 4) R.mark(tm === 0 ? 'down' : tm === 2 ? 'civ' : 'kill', u.x, u.z, tm === 0 ? `${who(u)} 부상` : tm === 2 ? '인질 사망' : `${who(u)} 제압`); else if (s === 3) R.mark(tm === 2 ? 'save' : 'cuff', u.x, u.z, tm === 2 ? '인질 확보' : `${who(u)} 체포`); else if (st[i] === 4) R.mark('save', u.x, u.z, `${who(u)} 소생`); st[i] = s; } });
    G.doors.forEach((d, i) => { const v = d.gone ? 2 : d.open ? 1 : 0; if (v !== dr[i]) { if (v) R.mark(v === 2 ? 'breach' : 'door', d.x + 0.5, d.z + 0.5, v === 2 ? '문 폭파' : '문 개방'); dr[i] = v; } });
    a.t = S.time; R.f.push(a);
  };
  return R;
}
const COL = { kill: '#e4594c', down: '#ff9d3c', civ: '#ff9d3c', save: '#8cc09d', cuff: '#d9c15a', breach: '#e9e6dd', bang: '#cfe3ff', door: '#5d6663' };
const mmss = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
// host 안에 복기 화면을 그린다. draw(cv) 는 바닥 지도를 그리고 { X, Z, s } 를 돌려준다
export function player(host, R, draw) {
  const end = R.f.length ? R.f[R.f.length - 1].t : 0, big = R.ev.filter((e) => e.k !== 'door'); let t = 0, on = true, sp = 2, raf = 0, last = 0, drag = false, M = null, si = 0, seen = -1;
  host.innerHTML = `<div class="rpm"><canvas></canvas><canvas></canvas><div class="rpl"></div><div class="rpw">${R.name.map((n, i) => (R.team[i] ? '' : `<div><i${i ? '' : ' class="me"'}>${i + 1}</i>${n}</div>`)).join('')}</div></div><div class="rpc"><button class="rpp" aria-label="재생 · 멈춤"></button><div class="rpt"><i></i>${big.map((e) => `<u style="left:${(e.t / end) * 100}%;background:${COL[e.k]}" title="${mmss(e.t)} ${e.s}"></u>`).join('')}<s></s></div><span class="rpn"></span><div class="rps">${[1, 2, 4].map((k) => `<button data-sp="${k}">${k}배</button>`).join('')}</div></div>`;
  const [bg, cv] = host.querySelectorAll('canvas'), x = cv.getContext('2d'), bar = host.querySelector('.rpt'), pp = host.querySelector('.rpp'), lg = host.querySelector('.rpl');
  let cw = 0; const fit = () => { cw = cv.clientWidth; M = draw(bg); cv.width = bg.width; cv.height = bg.height; };
  const ui = () => { pp.className = 'rpp' + (on ? ' on' : ''); host.querySelectorAll('[data-sp]').forEach((b) => b.classList.toggle('on', +b.dataset.sp === sp)); };
  const seek = (e) => { const r = bar.getBoundingClientRect(); t = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * end; paint(); };
  function paint() {
    if (!M) return; const dpr = cv.width / cv.clientWidth, X = (v) => M.X(v), Z = (v) => M.Z(v), s = M.s, n = R.team.length; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, cv.width, cv.height); x.setTransform(dpr, 0, 0, dpr, 0, 0);
    let k = Math.max(0, Math.min(R.f.length - 1, Math.floor(t / R.step))); while (k > 0 && R.f[k].t > t) k--; while (k < R.f.length - 1 && R.f[k + 1].t <= t) k++; const A = R.f[k], B = R.f[Math.min(k + 1, R.f.length - 1)], q = B.t > A.t ? Math.min(1, (t - A.t) / (B.t - A.t)) : 0;
    const px = (i) => (A[i * 4] + (B[i * 4] - A[i * 4]) * q) / 100, pz = (i) => (A[i * 4 + 1] + (B[i * 4 + 1] - A[i * 4 + 1]) * q) / 100;
    x.lineJoin = x.lineCap = 'round';
    for (let i = 0; i < n; i++) if (R.team[i] === 0) { const k0 = Math.max(0, k - 30); for (let j = k0; j < k; j += 3) { const a = R.f[j], b = R.f[Math.min(k, j + 3)]; x.strokeStyle = i ? '#8cc09d' : '#ffffff'; x.globalAlpha = 0.55 * ((j - k0) / (k - k0 + 1)); x.lineWidth = 1.6; x.beginPath(); x.moveTo(X(a[i * 4] / 100), Z(a[i * 4 + 1] / 100)); x.lineTo(X(b[i * 4] / 100), Z(b[i * 4 + 1] / 100)); x.stroke(); } }
    const sh = R.shots; if (si > sh.length || (si && sh[si - 6] > t)) si = 0; while (si < sh.length && sh[si] < t - 0.18 * sp) si += 6;
    for (let j = si; j < sh.length && sh[j] <= t; j += 6) { x.globalAlpha = 0.75; x.strokeStyle = sh[j + 5] ? '#ffe2a8' : '#ff7a66'; x.lineWidth = 1.1; x.beginPath(); x.moveTo(X(sh[j + 1]), Z(sh[j + 2])); x.lineTo(X(sh[j + 1] + Math.sin(sh[j + 3]) * sh[j + 4]), Z(sh[j + 2] + Math.cos(sh[j + 3]) * sh[j + 4])); x.stroke(); }
    for (const e of R.ev) { const d = t - e.t; if (d < 0 || d > 1.6 * sp) continue; const p = d / (1.6 * sp), r = e.k === 'bang' || e.k === 'breach' ? s * 3 : s * 1.5; x.globalAlpha = 1 - p; x.strokeStyle = COL[e.k]; x.lineWidth = 2; x.beginPath(); x.arc(X(e.x), Z(e.z), 4 + r * Math.sqrt(p), 0, 7); x.stroke(); }
    x.globalAlpha = 1; const u = Math.max(5, Math.min(9.5, s * 0.42)) * UI.u;
    for (const pass of [1, 0]) for (let i = 0; i < n; i++) { const tm = R.team[i], stt = A[i * 4 + 3], a = X(px(i)), b = Z(pz(i)); if ((stt === 4) !== !!pass) continue;
      if (stt === 4) { x.strokeStyle = tm ? (tm === 2 ? '#6fb7ff' : '#a3443b') : '#ff9d3c'; x.lineWidth = 1.8; x.beginPath(); x.moveTo(a - u * 0.7, b - u * 0.7); x.lineTo(a + u * 0.7, b + u * 0.7); x.moveTo(a + u * 0.7, b - u * 0.7); x.lineTo(a - u * 0.7, b + u * 0.7); x.stroke(); continue; }
      const c = tm === 0 ? (i ? '#8cc09d' : '#ffffff') : tm === 2 ? '#6fb7ff' : stt >= 2 ? '#d9c15a' : '#e4594c', g = A[i * 4 + 2] / 1000;
      if (tm !== 2 && stt < 2) { x.globalAlpha = tm ? 0.13 : 0.2; x.fillStyle = c; x.beginPath(); x.moveTo(a, b); const L = s * (tm ? 2.6 : 3.6), h = 0.34; x.arc(a, b, L, Math.PI / 2 - g - h, Math.PI / 2 - g + h); x.fill(); x.globalAlpha = 1; }
      x.fillStyle = c; x.beginPath(); x.arc(a, b, tm ? u : u * 1.35, 0, 7); if (tm === 1 && stt === 0) { x.globalAlpha = 0.55; x.fill(); x.globalAlpha = 1; } else x.fill();
      if (tm === 0) { x.font = `700 ${Math.round(u * 1.5)}px "Barlow Condensed",sans-serif`; x.textAlign = 'center'; x.fillStyle = '#0c1012'; x.fillText(i + 1, a, b + u * 0.55); } }
    host.querySelector('.rpt i').style.width = host.querySelector('.rpt s').style.left = (t / end) * 100 + '%'; host.querySelector('.rpn').textContent = `${mmss(t)} / ${mmss(end)}`;
    let c = 0; while (c < big.length && big[c].t <= t) c++; if (c !== seen) { seen = c; lg.innerHTML = big.slice(Math.max(0, c - 5), c).map((e) => `<div><b>${mmss(e.t)}</b><i style="background:${COL[e.k]}"></i>${e.s}</div>`).join(''); }
  }
  const loop = (n) => { raf = requestAnimationFrame(loop); const dt = Math.max(0, Math.min(0.1, (n - last) / 1000)); last = n; if (cv.clientWidth !== cw) fit(); if (on && !drag) { t += dt * sp; if (t >= end) { t = end; on = false; ui(); } paint(); } };
  const mv = (e) => { if (drag) seek(e); }, up = () => { drag = false; }, rs = () => { fit(); paint(); };
  bar.onpointerdown = (e) => { drag = true; seek(e); }; addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('resize', rs);
  pp.onclick = () => { if (!on && t >= end) t = 0; on = !on; ui(); }; host.querySelectorAll('[data-sp]').forEach((b) => { b.onclick = () => { sp = +b.dataset.sp; ui(); }; });
  fit(); ui(); paint(); last = performance.now(); raf = requestAnimationFrame(loop);
  return { stop() { cancelAnimationFrame(raf); removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('resize', rs); host.innerHTML = ''; }, seek: (v) => { t = v; on = false; ui(); paint(); }, end };
}
