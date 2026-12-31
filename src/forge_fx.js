// 강화 연출: 누르면 값은 바로 치르고, 0.6초 동안 바이스가 물건을 세 번 조인 뒤 마름모가 채워지고 바뀐 수치가 튄다
import { sfx } from './audio.js';
export const TURN = 600, SHOW = 1500; // 조이는 시간, 바뀐 수치를 보여 주는 시간(밀리초)
let timer = 0, until = 0, popT = -1e9, rows = '';
const now = () => performance.now(), jaw = (c) => `<svg class="jw ${c}" viewBox="0 0 120 150" aria-hidden="true"><defs><linearGradient id="jw${c}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8d918e"/><stop offset=".18" stop-color="#5c605e"/><stop offset=".8" stop-color="#3a3d3c"/><stop offset="1" stop-color="#232525"/></linearGradient></defs><g class="scr"><rect x="0" y="66" width="62" height="18" fill="#6f7371"/>${Array.from({ length: 10 }, (_, i) => `<path d="M${i * 7 - 4} 66l7 18" stroke="#2b2d2d" stroke-width="2"/>`).join('')}</g><path d="M52 28h34l10 10v74l-10 10H52z" fill="url(#jw${c})" stroke="#191b1b" stroke-width="2"/><path d="M58 34h26" stroke="#b9bdb9" stroke-width="1.5" opacity=".55"/><rect x="96" y="36" width="12" height="78" rx="1.5" fill="#b38a4d" stroke="#1d1a14" stroke-width="1.5"/>${Array.from({ length: 9 }, (_, i) => `<path d="M97 ${43 + i * 8}h10" stroke="#5d4524" stroke-width="1.6"/>`).join('')}<circle cx="69" cy="48" r="5" fill="#2a2c2c" stroke="#8a8e8b"/><circle cx="69" cy="102" r="5" fill="#2a2c2c" stroke="#8a8e8b"/></svg>`;
export const forgeFx = {
  jaws: jaw('l') + jaw('r'),
  busy: () => now() < until,
  pop: () => now() - popT < SHOW,
  gain: () => (now() - popT < SHOW && rows ? `<div class="gain">${rows}</div>` : ''),
  set(h) { const d = document.createElement('div'); d.innerHTML = h; rows = [...d.children].filter((x) => { const e = x.querySelector('em'); return !e || e.classList.contains('up'); }).slice(0, 4).map((x) => `<div>${x.innerHTML}</div>`).join(''); },
  start(root, done) { // 물건 칸이 있으면 조이고, 끝나면 다시 그리게 한다
    const f = root && root.querySelector('.fg'); if (!f) return false; clearTimeout(timer); until = now() + TURN + 40; f.classList.remove('pop'); f.classList.add('tw'); for (const [t, v] of [[110, 0.95], [270, 1.05], [430, 1.16]]) setTimeout(() => { if (now() < until) sfx.any(['x:ratchet'], 0.3, v, { rev: 0 }); }, t);
    timer = setTimeout(() => { timer = 0; popT = now(); done(); }, TURN); return true;
  },
  stop() { if (timer) { clearTimeout(timer); timer = 0; popT = now(); } },
};
