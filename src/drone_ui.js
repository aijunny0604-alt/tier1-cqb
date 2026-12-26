// 첨단 장비 화면: 장비 고르기 칸, 조작 안내, 찾아낸 적 표시. 조종 화면의 영상과 글자는 dronecam.js 가 그린다
import { ic } from './icons.js';
import { UI as SC } from './scale.js';
import { TECH } from './data.js';
import { sfx } from './audio.js';
const css = `
#techpick{position:fixed;z-index:42;display:none;transform:translate(-50%,-50%);color:var(--t,#d9dcd8);font-size:var(--t1);text-align:center;filter:drop-shadow(0 .25rem .75rem rgba(0,0,0,.5))}
#techpick .r{display:flex;gap:.25rem}
#techpick .c{display:flex;flex-direction:column;gap:.125rem}#techpick button.m{padding:.3125rem .25rem;font-size:var(--t0);color:#b9bfba;text-align:center}#techpick button.m.no{color:#6d736f}
#techpick button{position:relative;width:8.25rem;padding:.625rem .5rem .5625rem;font:inherit;color:#d9dcd8;background:rgba(12,15,17,.9);border:.0625rem solid rgba(255,255,255,.1);border-radius:.1875rem;cursor:var(--cp)}
#techpick button:hover,#techpick button.h{background:rgba(38,34,26,.95);border-color:#e0a84a}
#techpick button.no{color:#7d837f;cursor:default}#techpick button.no img{opacity:.4}
#techpick img{display:block;width:6rem;height:4.125rem;filter:brightness(1.35);object-fit:contain;margin:0 auto .125rem}
#techpick b{display:block;font-weight:600;white-space:nowrap}#techpick small{display:block;margin-top:.1875rem;font-size:var(--t0);color:#9aa19c;white-space:nowrap}
#techpick .no small{color:#d08a74}#techpick.many button{width:7.25rem}#techpick.many img{width:5.25rem;height:3.625rem}#techpick .at{display:flex;gap:.125rem}#techpick .at button{flex:1;width:auto;padding:.3125rem 0;font-size:var(--t0);color:#9aa19c;text-align:center;justify-content:center;min-width:0;white-space:nowrap}#techpick .at button.on{color:#f0c176;border-color:rgba(224,168,74,.6)}#techpick .at.no button:not(.on){opacity:.35}
#techpick kbd{position:absolute;left:.375rem;top:.3125rem;font-size:var(--t0);color:#8d948f}#techpick em{position:absolute;right:.4375rem;top:.3125rem;font-style:normal;font-weight:600}
#techpick .bt{position:absolute;left:.5rem;right:.5rem;bottom:0;height:.125rem;background:rgba(255,255,255,.08)}#techpick .bt i{display:block;height:100%;background:#8cc09d}
#techpick p{display:inline-block;margin:.375rem 0 0;padding:.1875rem .625rem;background:rgba(10,12,13,.74);border-radius:.1875rem;font-size:var(--t0);color:#aab0ab;text-shadow:0 0 .25rem #000}
#hud.tech>:not(#radio):not(#banner):not(#hurt):not(#flash):not(#pause){visibility:hidden}#hud.tech #squad,#hud.tech #weapon,#hud.tech #hint{visibility:hidden}#hud.tech #radio{opacity:.8;transform:translateY(5.5rem)}body[data-tech=fpv] #hud.tech #radio{right:.5rem;width:14rem;transform:none}
#techv{position:fixed;left:1rem;bottom:50%;z-index:12;display:none;pointer-events:none;font-size:var(--t0);color:#d6dbd6;text-shadow:0 0 .1875rem #000,0 0 .1875rem #000;transition:opacity .6s}
#techv div{margin-top:.375rem;white-space:nowrap}#techv kbd{display:inline-block;margin-right:.5rem;color:#f0c176;font:inherit}
.mcam{position:fixed;left:0;top:0;z-index:11;pointer-events:none;color:#dfe3df;text-shadow:0 0 .1875rem #000}.mcam .mh{position:absolute;left:0;right:0;bottom:100%;height:1.375rem;display:flex;align-items:center;gap:.375rem;padding:0 .375rem;font-size:var(--t0);line-height:1;background:rgba(10,12,14,.78);border-radius:.1875rem .1875rem 0 0;white-space:nowrap;overflow:hidden}
.mcam .mh b{font-weight:600;color:#8cc09d}.mcam.me .mh b{color:#e9e6dd}.mcam .mh span{overflow:hidden;text-overflow:ellipsis;color:#b9bfbb}.mcam .sg{display:flex;align-items:flex-end;gap:.0938rem;margin-left:auto}.mcam .sg u{width:.125rem;background:#dfe3df}.mcam .sg u:nth-child(1){height:.25rem}.mcam .sg u:nth-child(2){height:.4063rem}.mcam .sg u:nth-child(3){height:.5625rem}.mcam .sg u:nth-child(4){height:.7188rem}.mcam .sg.lo u{background:#ff8a70}.mcam em.lo{color:#ff8a70}.mcam.me .sg{visibility:hidden}.mcam .mh em{font-weight:600}.mcam .mh kbd{height:.9375rem;min-width:.9375rem;padding:0 .1875rem;font-size:.6875rem;line-height:.8125rem;color:#aab0ab}
.mcam .mf{position:relative;box-shadow:0 0 0 .0625rem rgba(225,230,225,.2),0 .25rem 1rem rgba(0,0,0,.35);transition:box-shadow .3s}.mcam.hot .mf{box-shadow:0 0 0 .0625rem #e0a84a,0 .25rem 1rem rgba(0,0,0,.35)}.mcam.me.hot .mf{box-shadow:0 0 0 .0625rem #e4594c,0 .25rem 1rem rgba(0,0,0,.35)}
.mcam.me .mf::after{content:'';position:absolute;left:50%;top:50%;width:1.125rem;height:1.125rem;transform:translate(-50%,-50%);border:.0625rem solid rgba(255,255,255,.75);border-radius:50%}.mcam .mf p{position:absolute;left:0;right:0;top:50%;transform:translateY(-50%);text-align:center;font-size:var(--t2);font-weight:600}.mcam s{position:absolute;display:none;width:1rem;height:.75rem;background:#ff5a3c;clip-path:polygon(100% 50%,0 0,30% 50%,0 100%)}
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
const ATTN = [['shield', '방탄판'], ['flash', '섬광'], ['arm', '팔']], USE = { shield: [], flash: [['왼쪽 누르기', '섬광탄 발사']], arm: [['왼쪽 누르기', '앞의 문 열기']] };
const KEY = { dog: [['WASD', '이동'], ['Shift', '빠르게'], ['마우스', '방향'], ['N', '적외선'], ['오른쪽 누르기', '끝내기']], ugv: [['W S', '앞뒤'], ['A D', '차체 돌리기'], ['마우스', '포탑'], ['왼쪽 누르기', '사격'], ['N', '적외선'], ['오른쪽 누르기', '끝내기']],  scout: [['WASD', '이동'], ['마우스', '방향'], ['Space Shift', '높이'], ['휠', '확대'], ['N', '열화상'], ['오른쪽 누르기', '끝내고 부르기']], rover: [['W S', '앞뒤'], ['A D · 마우스', '방향'], ['N', '적외선'], ['오른쪽 누르기', '끝내기']], fpv: [['WASD', '이동'], ['마우스', '방향'], ['왼쪽 누르기', '기폭'], ['오른쪽 누르기', '그만두기']] };
export const techUI = {
  pick(list, x, y, h) {
    init(); const e = E.techpick; if (!list) { e.style.display = 'none'; L = H = null; return; } L = list; H = h; e.classList.toggle('many', list.length > 3);
    e.innerHTML = `<div class="r">${list.map((o, i) => `<div class="c"><button class="${o.no ? 'no' : ''}" data-i="${i}"><kbd>${i + 1}</kbd><em>${o.re ? '' : o.c}</em><img src="assets/ui/i_${o.k}.webp" alt="" draggable="false"><b>${o.n}</b><small>${o.no || (o.re ? '다시 연결' : o.s)}</small><div class="bt"><i style="width:${o.bat * 100}%"></i></div></button><button class="m ${o.mno ? 'no' : ''}" data-i="${i}" data-m="1">${o.mno || '대원에게 맡기기'}</button>${o.att ? `<div class="at${o.lock ? ' no' : ''}">${ATTN.map(([k, n]) => `<button class="${o.att === k ? 'on' : ''}" data-a="${k}">${n}</button>`).join('')}</div>` : ''}</div>`).join('')}</div><p>1~${list.length} 짧게 내가 조종 · 길게 대원${list.some((o) => o.att) ? ' · 휠 삽사리 장비' : ''} · 오른쪽 누르기 취소</p>`;
    e.style.display = 'block'; const w = e.offsetWidth / 2 + 12, q = e.offsetHeight / 2 + 12; e.style.left = Math.max(w, Math.min(innerWidth - w, x)) + 'px'; e.style.top = Math.max(q, Math.min(innerHeight - q, y)) + 'px';
    e.onpointerdown = (v) => { v.preventDefault(); v.stopPropagation(); if (v.button === 2) return H && H.cancel(); const b = v.target.closest('button'); if (b && b.dataset.a) return techUI.att(b.dataset.a); if (b && !v.button) techUI.choose(+b.dataset.i, b.dataset.m); }; e.oncontextmenu = (v) => v.preventDefault(); e.onpointerover = (v) => { if (v.target.closest('button')) sfx.kit('pouch', 0.08); };
  },
  att(d) { const o = L && L.find((q) => q.att); if (!o) return; if (o.lock) { if (typeof d === 'string') sfx.fx('err'); return; } const i = ATTN.findIndex((q) => q[0] === o.att), k = typeof d === 'string' ? d : ATTN[(i + d + 3) % 3][0]; o.att = H.att(k); for (const b of E.techpick.querySelectorAll('.at button')) b.classList.toggle('on', b.dataset.a === o.att); sfx.kit('pouch', 0.3); }, // 삽사리에 다는 장비
  choose(i, m) { const o = L && L[i]; if (!o || !H) return; if (m ? o.mno : o.no) { sfx.fx('err'); return; } H.choose(o.k, !!m); },
  // 멀티캠 창: 그림은 게임 화면에 바로 그리고, 여기서는 얇은 틀과 이름·신호·배터리만 얹는다
  cam() { init(); const d = document.createElement('div'); d.className = 'mcam'; d.innerHTML = '<div class="mh"><b></b><span></span><i class="sg"><u></u><u></u><u></u><u></u></i><em></em><kbd>K</kbd></div><div class="mf"><s></s><s></s><s></s><p></p></div>'; d.style.display = 'none'; document.body.appendChild(d); d._q = ['b', 'span', '.sg', 'em', '.mf', 'p'].map((q) => d.querySelector(q)); return d; },
  camSet(d, o) { d._q[0].textContent = o.n; d._q[1].textContent = o.k; d._me = o.me; d.classList.toggle('me', !!o.me); },
  camShow(d, on) { if (d._on !== on) { d._on = on; d.style.display = on ? 'block' : 'none'; } },
  camPut(d, r, a) { techUI.camShow(d, a > 0.02); const k = r.join(); if (d._r !== k) { d._r = k; d.style.transform = `translate(${r[0]}px,${r[1]}px)`; d.style.width = r[2] + 'px'; d._q[4].style.height = r[3] + 'px'; } const o = a.toFixed(2); if (d._a !== o) { d._a = o; d.style.opacity = o; } },
  camInfo(d, o) { const q = d._q, t = (e, s) => { if (e._t !== s) { e._t = s; e.textContent = s; } }; if (d._me) { t(q[3], Math.round(o.hp * 100) + '%'); q[3].className = o.hp < 0.4 ? 'lo' : ''; const A = q[4].children; for (let i = 0; i < 3; i++) { const h = o.th[i], e = A[i]; e.style.display = h ? 'block' : 'none'; if (h) { const c = Math.cos(h[0]), s = Math.sin(h[0]), k = Math.min(0.44 / Math.max(0.01, Math.abs(c)), 0.42 / Math.max(0.01, Math.abs(s))); e.style.left = 50 + c * k * 100 + '%'; e.style.top = 50 + s * k * 100 + '%'; e.style.transform = `translate(-50%,-50%) rotate(${h[0]}rad)`; e.style.opacity = h[1] < 8 ? 1 : 0.6; } } d.classList.toggle('hot', !!(o.th[0] && o.th[0][1] < 8)); return; }
    t(q[3], Math.round(o.bat * 100) + '%'); q[3].className = o.bat < 0.22 ? 'lo' : ''; const n = Math.ceil(o.lq * 4 - 0.15); if (d._n !== n) { d._n = n; [...q[2].children].forEach((e, i) => { e.style.opacity = i < n ? 1 : 0.25; }); q[2].className = 'sg' + (n < 2 ? ' lo' : ''); } t(q[5], o.end || ''); d.classList.toggle('hot', !!o.hot); },
  tip(t) { init(); E.techtip.textContent = t; E.techtip.style.display = t ? 'block' : 'none'; },
  show(k, D, a) { init(); document.body.dataset.tech = k; const V = E.techv; put(V, (k === 'dog' ? [...USE[a], ...KEY.dog] : KEY[k]).map(([a, b]) => `<div><kbd>${a}</kbd>${b}</div>`).join('')); V.style.display = 'block'; V.style.opacity = 1; clearTimeout(kt); kt = setTimeout(() => { V.style.opacity = 0; }, 7000); }, // 조작 안내는 잠깐만 보이고 물러난다
  hide() { delete document.body.dataset.tech; if (ready) { clearTimeout(kt); E.techv.style.display = 'none'; } },
  marks(M) { if (!ready) { if (!M.length) return; init(); } const C = E.techmk.children; for (let i = 0; i < 24; i++) { const e = C[i], o = M[i]; if (!o) { if (e._on) { e._on = 0; e.style.display = 'none'; } continue; } if (!e._on) { e._on = 1; e.style.display = 'block'; } e.style.transform = `translate(${o.x.toFixed(1)}px,${o.y.toFixed(1)}px)`; e.style.opacity = o.a.toFixed(2); e.className = o.c ? 'c' : ''; const t = o.d ? o.d + 'm' : ''; if (e._t !== t) { e._t = t; e.lastChild.textContent = t; } } },
  reset() { init(); techUI.pick(null); techUI.hide(); techUI.tip(''); techUI.marks([]); const h = document.getElementById('hud'); if (h) h.classList.remove('tech'); },
};
