// 첨단 장비 화면: 장비 고르기 칸, 조종 화면(배터리·신호·거리·경고·잡음), 찾아낸 적 표시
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
#hud.tech>:not(#mini):not(#radio):not(#banner):not(#plc):not(#hurt):not(#flash):not(#obj):not(#tr):not(#tl):not(#pause){visibility:hidden}
#hud.tech #squad,#hud.tech #weapon,#hud.tech #hint{visibility:hidden}
#techv{position:fixed;inset:0;z-index:12;display:none;pointer-events:none;color:#e8ece8;font-size:var(--t1);text-shadow:0 0 .125rem #000,0 0 .3125rem rgba(0,0,0,.9);overflow:hidden}
#techv::before{content:"";position:absolute;inset:0;background:radial-gradient(ellipse at center,transparent 52%,rgba(0,0,0,.52) 100%),linear-gradient(rgba(4,6,7,.62),transparent 13%,transparent 78%,rgba(4,6,7,.66)),repeating-linear-gradient(0deg,rgba(0,0,0,.075) 0 1px,transparent 1px 3px)}
#techv .nz{position:absolute;inset:0;opacity:.05}#techv .bd{position:absolute;left:0;right:0;top:0;height:3.5rem;display:none;background:linear-gradient(transparent,rgba(235,240,236,.32) 40%,rgba(12,14,13,.5) 60%,transparent)}
#techv .fr{position:absolute;inset:13% 23%;opacity:.55}#techv .fr i{position:absolute;width:1.75rem;height:1.75rem;border:.0625rem solid #e8ece8}
#techv .fr i:nth-child(1){left:0;top:0;border-right:0;border-bottom:0}#techv .fr i:nth-child(2){right:0;top:0;border-left:0;border-bottom:0}#techv .fr i:nth-child(3){left:0;bottom:0;border-right:0;border-top:0}#techv .fr i:nth-child(4){right:0;bottom:0;border-left:0;border-top:0}
#techv .x{position:absolute;left:50%;top:50%;width:2.75rem;height:2.75rem;transform:translate(-50%,-50%);opacity:.8}#techv .x path{fill:none;stroke:#e8ece8;stroke-width:1.2}
#techv.w2 .x path{stroke:#ff6a4c}
#techv .top{position:absolute;left:50%;top:1.5rem;transform:translateX(-50%);display:flex;gap:1.625rem;align-items:center;white-space:nowrap}
#techv .top b{font-weight:600;letter-spacing:.02em}#techv .top span{display:flex;align-items:center;gap:.4375rem;color:#c3c9c4}
#techv .bar{width:5rem;height:.375rem;box-shadow:0 0 0 .0625rem rgba(232,236,232,.4);padding:.0625rem}#techv .bar i{display:block;height:100%;background:#e8ece8}#techv .lo{color:#ff8a6a!important}#techv .lo .bar i{background:#ff6a4c}
#techv .sg{display:flex;align-items:flex-end;gap:.125rem;height:.75rem}#techv .sg i{width:.1875rem;background:rgba(232,236,232,.25)}#techv .sg i.on{background:#e8ece8}
#techv .seen{position:absolute;left:50%;top:3.5rem;transform:translateX(-50%);display:flex;gap:1.25rem;font-size:var(--t2);font-weight:600}#techv .seen .r{color:#ff8068}#techv .seen .c{color:#8fc9ff}#techv .seen .z{color:#e0a184}
#techv .warn{position:absolute;left:50%;top:62%;transform:translateX(-50%);padding:.4375rem 1rem;font-weight:600;font-size:var(--t2);white-space:nowrap;border-radius:.125rem;background:rgba(150,34,20,.86);color:#fff;display:none;text-shadow:none}#techv .warn.y{background:rgba(20,18,12,.8);color:#f3cd8c;font-size:var(--t1)}
#techv .bot{position:absolute;left:50%;bottom:4.25rem;transform:translateX(-50%);display:flex;gap:2rem;font-variant-numeric:tabular-nums;white-space:nowrap;text-shadow:0 0 .1875rem #000,0 0 .1875rem #000}#techv .bot span{min-width:5rem;text-align:center;font-size:var(--t2);font-weight:600}#techv .bot small{display:block;font-weight:400;font-size:var(--t0);color:#aeb5b0}
#techv .key{position:absolute;left:50%;bottom:1.5rem;transform:translateX(-50%);font-size:var(--t0);color:#d6dbd6;white-space:nowrap;padding:.1875rem .75rem .1875rem 0;background:rgba(6,8,9,.55);border-radius:.125rem}#techv .key kbd{margin:0 .25rem 0 .75rem;color:#f0c176;font:inherit}
#techtip{position:fixed;left:50%;bottom:22%;z-index:11;transform:translateX(-50%);padding:.375rem .875rem;font-size:var(--t1);color:#e3e6e2;background:rgba(10,12,13,.74);border-radius:.1875rem;display:none;pointer-events:none;white-space:nowrap}
#techmk{position:fixed;inset:0;z-index:10;pointer-events:none}#techmk div{position:absolute;left:0;top:0;width:0;height:0;display:none;will-change:transform}
#techmk svg{position:absolute;left:-.5625rem;top:-1.0625rem;width:1.125rem;height:1.125rem}#techmk path{fill:#ff5a3c;stroke:rgba(5,8,10,.9);stroke-width:1.6}#techmk .c path{fill:#6fb7ff}
#techmk span{position:absolute;left:0;bottom:1.125rem;transform:translateX(-50%);font-size:var(--t0);color:#fff;text-shadow:0 0 .1875rem #000,0 0 .1875rem #000;white-space:nowrap}`;
let ready = false; const E = {}, $ = (id, h) => (E[id] = document.body.appendChild(Object.assign(document.createElement('div'), { id, innerHTML: h || '' })));
function init() {
  if (ready) return; ready = true; document.head.appendChild(Object.assign(document.createElement('style'), { textContent: css })); $('techpick'); $('techtip');
  $('techmk', Array(24).fill('<div><svg viewBox="0 0 18 18"><path d="M3 3h12l-6 11z"/></svg><span></span></div>').join(''));
  $('techv', `<div class="nz"></div><div class="bd"></div><div class="fr"><i></i><i></i><i></i><i></i></div><svg class="x" viewBox="0 0 44 44"><path d="M22 4v11M22 29v11M4 22h11M29 22h11M21.500 22h1"/></svg><div class="top"></div><div class="seen"></div><div class="warn"></div><div class="bot"></div><div class="key"></div>`); E.q = (s) => E.techv.querySelector(s);
  E.nz = E.q('.nz'); E.bd = E.q('.bd'); const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), im = x.createImageData(256, 256); for (let i = 0; i < im.data.length; i += 4) { const v = Math.random() * 255; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; } x.putImageData(im, 0, 0); E.nz.style.backgroundImage = `url(${c.toDataURL()})`;
}
const put = (e, h) => { if (e._h !== h) { e._h = h; e.innerHTML = h; } };
let H = null, L = null, nk = 0, jolt = 0, sayT = 0;
const KEY = { scout: [['WASD', '이동'], ['마우스', '방향'], ['휠', '높이'], ['오른쪽 누르기', '끝내고 부르기']], rover: [['W S', '앞뒤'], ['A D · 마우스', '방향'], ['오른쪽 누르기', '끝내기']], fpv: [['W', '전진'], ['S', '멈춤'], ['마우스', '방향'], ['왼쪽 누르기', '기폭'], ['오른쪽 누르기', '그만두기']] };
export const techUI = {
  pick(list, x, y, h) {
    init(); const e = E.techpick; if (!list) { e.style.display = 'none'; L = H = null; return; } L = list; H = h;
    e.innerHTML = `<div class="r">${list.map((o, i) => `<button class="${o.no ? 'no' : ''}" data-i="${i}"><kbd>${i + 1}</kbd><em>${o.re ? '' : o.c}</em><img src="assets/ui/i_${o.k}.webp" alt="" draggable="false"><b>${o.n}</b><small>${o.no || (o.re ? '다시 연결' : o.s)}</small><div class="bt"><i style="width:${o.bat * 100}%"></i></div></button>`).join('')}</div><p>누르거나 1~3 · 오른쪽 누르기 취소</p>`;
    e.style.display = 'block'; const w = e.offsetWidth / 2 + 12, q = e.offsetHeight / 2 + 12; e.style.left = Math.max(w, Math.min(innerWidth - w, x)) + 'px'; e.style.top = Math.max(q, Math.min(innerHeight - q, y)) + 'px';
    e.onpointerdown = (v) => { v.preventDefault(); v.stopPropagation(); if (v.button === 2) return H && H.cancel(); const b = v.target.closest('button'); if (b && !v.button) techUI.choose(+b.dataset.i); }; e.oncontextmenu = (v) => v.preventDefault(); e.onpointerover = (v) => { if (v.target.closest('button')) sfx.kit('pouch', 0.08); };
  },
  choose(i) { const o = L && L[i]; if (!o || !H) return; if (o.no) { sfx.fx('err'); return; } H.choose(o.k); },
  tip(t) { init(); E.techtip.textContent = t; E.techtip.style.display = t ? 'block' : 'none'; },
  show(k, D) { init(); const V = E.techv; V.className = k; V.style.display = 'block'; V.dataset.n = D.n; put(E.q('.key'), KEY[k].map(([a, b]) => `<kbd>${a}</kbd>${b}`).join('')); put(E.q('.warn'), ''); E.q('.warn').style.display = 'none'; put(E.q('.seen'), ''); jolt = 0; sayT = 0; },
  hide() { if (ready) E.techv.style.display = 'none'; },
  dead() { jolt = 1; }, jolt() { jolt = 1; }, say(t) { sayT = performance.now() + 1100; techUI.warn([1, t], 1); },
  stat(o) {
    const V = E.techv, b = Math.round(o.bat * 100), g = Math.ceil(o.q * 4);
    put(E.q('.top'), `<b>${V.dataset.n}</b><span class="${b < 22 ? 'lo' : ''}">배터리<div class="bar"><i style="width:${b}%"></i></div>${b}%</span><span class="${o.q < 0.4 ? 'lo' : ''}">신호<div class="sg">${[1, 2, 3, 4].map((i) => `<i class="${i <= g ? 'on' : ''}" style="height:${i * 25}%"></i>`).join('')}</div></span><span class="${o.me < 0.4 ? 'lo' : ''}">내 몸<div class="bar" style="width:3rem"><i style="width:${Math.round(o.me * 100)}%"></i></div></span>`);
    put(E.q('.bot'), `<span>${o.d.toFixed(0)}m<small>나와의 거리</small></span>${V.className.includes('rover') ? '' : `<span>${o.alt.toFixed(1)}m<small>높이</small></span>`}<span>${(o.sp * 3.6).toFixed(0)}km/h<small>속도</small></span>`);
    put(E.q('.seen'), [o.red ? `<span class="r">무장 ${o.red}</span>` : '', o.civ ? `<span class="c">${o.hs || "민간인"} ${o.civ}</span>` : '', o.zed ? `<span class="z">감염자 ${o.zed}</span>` : ''].join(''));
  },
  warn(w, force) { if (!force && performance.now() < sayT) return; const e = E.q('.warn'); E.techv.classList.toggle('w2', !!w && w[0] === 2); if (!w) { e.style.display = 'none'; return; } e.style.display = 'block'; e.classList.toggle('y', w[0] === 1); put(e, w[1]); },
  noise(q) { // 신호가 약할수록 화면에 잡음이 낀다. 미리 만든 알갱이 그림을 옮겨 가며 쓴다
    jolt = Math.max(0, jolt - 0.045); if (++nk % 2) return; const w = Math.pow(1 - q, 1.6), a = Math.min(0.8, 0.05 + 0.6 * w + jolt * 0.55); E.nz.style.opacity = a.toFixed(3); E.nz.style.backgroundPosition = `${(Math.random() * 256) | 0}px ${(Math.random() * 256) | 0}px`;
    const b = w > 0.08 || jolt > 0.1; if (b !== E.bon) { E.bon = b; E.bd.style.display = b ? 'block' : 'none'; } if (b) { E.bd.style.transform = `translateY(${((nk * 9) % (innerHeight * 1.3)) - innerHeight * 0.15}px)`; E.bd.style.opacity = Math.min(0.6, w * 1.4 + jolt * 0.6).toFixed(2); }
  },
  marks(M) { if (!ready) { if (!M.length) return; init(); } const C = E.techmk.children; for (let i = 0; i < 24; i++) { const e = C[i], o = M[i]; if (!o) { if (e._on) { e._on = 0; e.style.display = 'none'; } continue; } if (!e._on) { e._on = 1; e.style.display = 'block'; } e.style.transform = `translate(${o.x.toFixed(1)}px,${o.y.toFixed(1)}px)`; e.style.opacity = o.a.toFixed(2); e.className = o.c ? 'c' : ''; const t = o.d ? o.d + 'm' : ''; if (e._t !== t) { e._t = t; e.lastChild.textContent = t; } } },
  reset() { init(); techUI.pick(null); techUI.hide(); techUI.tip(''); techUI.marks([]); const h = document.getElementById('hud'); if (h) h.classList.remove('tech'); },
};
