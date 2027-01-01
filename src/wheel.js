// 팀 명령판: C를 누르고 있으면 뜨는 원형 메뉴. 방향으로 고르고 손을 떼면 명령이 나간다
import { UI } from './scale.js';
const R0 = 62, R1 = 148, RM = 105;
// 칸 경계(도). 여덟 명령은 예전 방향(0·45·…·315도)이 모두 그대로 제 칸 안에 있고, 사격 중지와 집결 사이 틈에 장비 칸을 하나 끼웠다
const ED9 = [[355.5, 382.5], [22.5, 67.5], [67.5, 112.5], [112.5, 157.5], [157.5, 202.5], [202.5, 247.5], [247.5, 284], [284, 319.5], [319.5, 355.5]], ED11 = [[346, 374], [14, 40], [40, 68], [68, 104], [104, 148], [148, 196], [196, 220], [220, 250], [250, 286], [286, 319], [319, 346]], RAD = Math.PI / 180, mid = (i) => (ED[i][0] + ED[i][1]) / 2 * RAD;
// 상자와 보급 칸은 쓸 수 있을 때만 끼므로, 빠진 칸의 자리는 양옆이 나눠 갖는다
const edges = (L) => { if (L.length < 10) return ED9; const E = ED11.map((e) => e.slice()), b = L.some((o) => o.id === 'box'), s = L.some((o) => o.id === 'sup'); if (!s) { E[5][1] = E[7][0] = 202.5; E.splice(6, 1); } if (!b) { E[0][1] = 382.5; E[2][0] = 22.5; E.splice(1, 1); } return E; };
let ED = ED9; // 도시에서는 상자와 보급 칸이 끼어 열한 칸. 예전 여덟 방향은 그대로다
const P = { // 24x24 선 그림
  box: 'M3.500 8l8.500-4 8.500 4v8.500L12 20.500 3.500 16.500zM3.500 8l8.500 4 8.500-4M12 12v8.500M7.700 6l8.600 4',
  sup: 'M8 4h8M12 4v3M5 4.500h3M16 4.500h3M12 7v3M7 12h10v8H7zM7 15.500h10M12 10l-3.500 2M12 10l3.500 2',
  rally: 'M12 3v6m-3-3l3 3 3-3M12 21v-6m-3 3l3-3 3 3M3 12h6m-3-3l3 3-3 3M21 12h-6m3-3l-3 3 3 3',
  move: 'M12 21s6-6.2 6-11a6 6 0 0 0-12 0c0 4.800 6 11 6 11zM12 12.200a2.200 2.200 0 1 0 0-4.400 2.200 2.200 0 0 0 0 4.400z',
  open: 'M5 21V3h9v18M14 5l5-2v18l-5-2M11 12h.01M3 21h18',
  bang: 'M9 7h6v12a2 2 0 0 1-2 2h-2a2 2 0 0 1-2-2zM10 7V4h4v3M14 4h3l1 5M9 11h6M9 15h6',
  hold: 'M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6zM9 12h6',
  breach: 'M12 3l2 5 5-2-2 5 5 2-5 2 1 5-5-2-3 4-1-5-6 1 4-4-4-4 5 0z',
  stack: 'M4 21V3M8 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM13 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM18 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM8 12v7M13 12v7M18 12v7',
  tech: 'M5.500 5.500l13 13M18.500 5.500l-13 13M9.500 9.500h5v5h-5zM4 2.500a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM20 2.500a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM4 15.500a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM20 15.500a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  fire: 'M12 5a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM12 2v5M12 17v5M2 12h5M17 12h5',
};
const esc = (t) => t.replace('&', '&amp;'), lines = (t) => { const k = t.includes('& ') ? t.indexOf('& ') + 1 : t.indexOf(' '); return k < 0 ? [t] : [esc(t.slice(0, k)), t.slice(k + 1)]; };
const pt = (r, a) => `${(Math.sin(a) * r).toFixed(1)} ${(-Math.cos(a) * r).toFixed(1)}`;
const seg = (i) => { const b = ED[i][0] * RAD + 0.018, c = ED[i][1] * RAD - 0.018; return `M${pt(R0, b)}L${pt(R1, b)}A${R1} ${R1} 0 0 1 ${pt(R1, c)}L${pt(R0, c)}A${R0} ${R0} 0 0 0 ${pt(R0, b)}Z`; };
export const wheel = {
  on: false, x: 0, y: 0, mx: 0, my: 0, i: -1, L: [], el: null,
  open(L, x, y) { // L: [{ id, n, s(보조 설명), no(못 쓰는 까닭), on, sh(칸에 적는 짧은 이름) }] 위쪽부터 시계 방향
    const e = this.el || (this.el = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'wheel' }))), m = R1 * 1.16 * UI.u + 14;
    this.x = Math.min(innerWidth - m, Math.max(m, x)); this.y = Math.min(innerHeight - m, Math.max(m, y)); this.mx = this.x; this.my = this.y; this.rx = x; this.ry = y; this.L = L; ED = edges(L); this.i = -1; this.on = true;
    e.style.cssText = `left:${this.x}px;top:${this.y}px;display:block`;
    e.innerHTML = `<svg viewBox="-150 -150 300 300"><circle class="o" r="61"/>${L.map((o, i) => { const [cx, cy] = pt(RM, mid(i)).split(' ').map(Number), nm = o.sh || o.n; return `<g class="${o.no ? 'no' : ''}${o.on ? ' ac' : ''}"><path class="s" d="${seg(i)}"/><path class="i" transform="translate(${cx - 10} ${cy - (nm.includes(' & ') || nm.length > 5 ? 22 : 17)}) scale(.84)" d="${P[o.id]}"/>${nm.includes(' & ') || nm.length > 5 ? lines(nm).map((t, k) => `<text x="${cx}" y="${cy + 15 + k * 14}">${t}</text>`).join('') : `<text x="${cx}" y="${cy + 18}">${nm}</text>`}</g>`; }).join('')}</svg><div class="c"></div>`;
    this.draw();
  },
  move(x, y) { this.rx = x; this.ry = y; const dx = x - this.x, dy = y - this.y, d = Math.hypot(dx, dy), g = (Math.atan2(dx, -dy) / RAD + 360) % 360, i = d < 30 * UI.u ? -1 : ED.findIndex(([a, b]) => (g >= a && g < b) || (g + 360 >= a && g + 360 < b)); if (i !== this.i) { this.i = i; this.draw(); return true; } return false; },
  draw() { const o = this.L[this.i]; this.el.querySelectorAll('g').forEach((g, k) => g.classList.toggle('h', k === this.i)); this.el.querySelector('.c').innerHTML = o ? `<b>${esc(o.n)}</b><small class="${o.no ? 'r' : ''}">${o.no || o.s || ''}</small>` : '<b>팀 명령</b><small>방향으로 고르고 떼기</small>'; },
  close() { const o = this.L[this.i]; this.on = false; this.i = -1; if (this.el) this.el.style.display = 'none'; return o; },
};
