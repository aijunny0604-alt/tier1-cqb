// 첨단 장비 화면: 장비 고르기 칸, 조작 안내, 찾아낸 적 표시. 조종 화면의 영상과 글자는 dronecam.js 가 그린다
import { ic } from './icons.js';
import { UI as SC } from './scale.js';
import { TECH } from './data.js';
import { sfx } from './audio.js';
const css = `
#techpick{position:fixed;z-index:42;display:none;transform:translate(-50%,-50%);color:var(--t,#d9dcd8);font-size:var(--t1);text-align:center;filter:drop-shadow(0 .25rem .75rem rgba(0,0,0,.5))}
#techpick .r{display:flex;gap:.25rem}
#techpick button{position:relative;width:8.25rem;padding:.625rem .5rem .5625rem;font:inherit;color:#d9dcd8;background:rgba(12,15,17,.9);border:.0625rem solid rgba(255,255,255,.1);border-radius:.1875rem;cursor:var(--cp)}
#techpick button:hover,#techpick button.h{background:rgba(38,34,26,.95);border-color:#e0a84a}
#techpick button.no{color:#7d837f;cursor:default}#techpick button.no img{opacity:.4}
#techpick img{display:block;width:6rem;height:4.125rem;filter:brightness(1.35);object-fit:contain;margin:0 auto .125rem}
#techpick b{display:block;font-weight:600;white-space:nowrap}#techpick small{display:block;margin-top:.1875rem;font-size:var(--t0);color:#9aa19c;white-space:nowrap}
#techpick .no small{color:#d08a74}
#techpick kbd{position:absolute;left:.375rem;top:.3125rem;font-size:var(--t0);color:#8d948f}#techpick em{position:absolute;right:.4375rem;top:.3125rem;font-style:normal;font-weight:600}
#techpick .bt{position:absolute;left:.5rem;right:.5rem;bottom:0;height:.125rem;background:rgba(255,255,255,.08)}#techpick .bt i{display:block;height:100%;background:#8cc09d}
#techpick p{display:inline-block;margin:.375rem 0 0;padding:.1875rem .625rem;background:rgba(10,12,13,.74);border-radius:.1875rem;font-size:var(--t0);color:#aab0ab;text-shadow:0 0 .25rem #000}
#hud.tech>:not(#radio):not(#banner):not(#hurt):not(#flash):not(#pause){visibility:hidden}#hud.tech #squad,#hud.tech #weapon,#hud.tech #hint{visibility:hidden}#hud.tech #radio{opacity:.8;transform:translateY(5.5rem)}body[data-tech=fpv] #hud.tech #radio{right:.5rem;width:14rem;transform:none}
#techv{position:fixed;left:1rem;bottom:50%;z-index:12;display:none;pointer-events:none;font-size:var(--t0);color:#d6dbd6;text-shadow:0 0 .1875rem #000,0 0 .1875rem #000;transition:opacity .6s}
#techv div{margin-top:.375rem;white-space:nowrap}#techv kbd{display:inline-block;margin-right:.5rem;color:#f0c176;font:inherit}
#techtip{position:fixed;left:50%;bottom:22%;z-index:11;transform:translateX(-50%);padding:.375rem .875rem;font-size:var(--t1);color:#e3e6e2;background:rgba(10,12,13,.74);border-radius:.1875rem;display:none;pointer-events:none;white-space:nowrap}
#techmk{position:fixed;inset:0;z-index:10;pointer-events:none}#techmk div{position:absolute;left:0;top:0;width:0;height:0;display:none;will-change:transform}
#techmk svg{position:absolute;left:-.5625rem;top:-1.0625rem;width:1.125rem;height:1.125rem}#techmk path{fill:#ff5a3c;stroke:rgba(5,8,10,.9);stroke-width:1.6}#techmk .c path{fill:#6fb7ff}
#techmk span{position:absolute;left:0;bottom:1.125rem;transform:translateX(-50%);font-size:var(--t0);color:#fff;text-shadow:0 0 .1875rem #000,0 0 .1875rem #000;white-space:nowrap}`;
let ready = false; const E = {}, $ = (id, h) => (E[id] = document.body.appendChild(Object.assign(document.createElement('div'), { id, innerHTML: h || '' })));
function init() {
  if (ready) return; ready = true; document.head.appendChild(Object.assign(document.createElement('style'), { textContent: css })); $('techpick'); $('techtip');
  $('techmk', Array(24).fill('<div><svg viewBox="0 0 18 18"><path d="M3 3h12l-6 11z"/></svg><span></span></div>').join(''));
  $('techv');
}
const put = (e, h) => { if (e._h !== h) { e._h = h; e.innerHTML = h; } };
let H = null, L = null, kt = 0;
const KEY = { scout: [['WASD', '이동'], ['마우스', '방향'], ['Space Shift', '높이'], ['휠', '확대'], ['N', '열화상'], ['오른쪽 누르기', '끝내고 부르기']], rover: [['W S', '앞뒤'], ['A D · 마우스', '방향'], ['N', '적외선'], ['오른쪽 누르기', '끝내기']], fpv: [['WASD', '이동'], ['마우스', '방향'], ['왼쪽 누르기', '기폭'], ['오른쪽 누르기', '그만두기']] };
export const techUI = {
  pick(list, x, y, h) {
    init(); const e = E.techpick; if (!list) { e.style.display = 'none'; L = H = null; return; } L = list; H = h;
    e.innerHTML = `<div class="r">${list.map((o, i) => `<button class="${o.no ? 'no' : ''}" data-i="${i}"><kbd>${i + 1}</kbd><em>${o.re ? '' : o.c}</em><img src="assets/ui/i_${o.k}.webp" alt="" draggable="false"><b>${o.n}</b><small>${o.no || (o.re ? '다시 연결' : o.s)}</small><div class="bt"><i style="width:${o.bat * 100}%"></i></div></button>`).join('')}</div><p>누르거나 1~3 · 오른쪽 누르기 취소</p>`;
    e.style.display = 'block'; const w = e.offsetWidth / 2 + 12, q = e.offsetHeight / 2 + 12; e.style.left = Math.max(w, Math.min(innerWidth - w, x)) + 'px'; e.style.top = Math.max(q, Math.min(innerHeight - q, y)) + 'px';
    e.onpointerdown = (v) => { v.preventDefault(); v.stopPropagation(); if (v.button === 2) return H && H.cancel(); const b = v.target.closest('button'); if (b && !v.button) techUI.choose(+b.dataset.i); }; e.oncontextmenu = (v) => v.preventDefault(); e.onpointerover = (v) => { if (v.target.closest('button')) sfx.kit('pouch', 0.08); };
  },
  choose(i) { const o = L && L[i]; if (!o || !H) return; if (o.no) { sfx.fx('err'); return; } H.choose(o.k); },
  tip(t) { init(); E.techtip.textContent = t; E.techtip.style.display = t ? 'block' : 'none'; },
  show(k) { init(); document.body.dataset.tech = k; const V = E.techv; put(V, KEY[k].map(([a, b]) => `<div><kbd>${a}</kbd>${b}</div>`).join('')); V.style.display = 'block'; V.style.opacity = 1; clearTimeout(kt); kt = setTimeout(() => { V.style.opacity = 0; }, 7000); }, // 조작 안내는 잠깐만 보이고 물러난다
  hide() { delete document.body.dataset.tech; if (ready) { clearTimeout(kt); E.techv.style.display = 'none'; } },
  marks(M) { if (!ready) { if (!M.length) return; init(); } const C = E.techmk.children; for (let i = 0; i < 24; i++) { const e = C[i], o = M[i]; if (!o) { if (e._on) { e._on = 0; e.style.display = 'none'; } continue; } if (!e._on) { e._on = 1; e.style.display = 'block'; } e.style.transform = `translate(${o.x.toFixed(1)}px,${o.y.toFixed(1)}px)`; e.style.opacity = o.a.toFixed(2); e.className = o.c ? 'c' : ''; const t = o.d ? o.d + 'm' : ''; if (e._t !== t) { e._t = t; e.lastChild.textContent = t; } } },
  reset() { init(); techUI.pick(null); techUI.hide(); techUI.tip(''); techUI.marks([]); const h = document.getElementById('hud'); if (h) h.classList.remove('tech'); },
};
