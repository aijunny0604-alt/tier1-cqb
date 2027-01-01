// 물자 화면: 은신처 선반 창과 게시판 '부탁' 칸(줄과 자세한 칸)
import './cargo.css';
import { TOWN } from './town.js';
import { gridRef } from './opmap.js';
import { HQ } from './hq.js';
import { KIND, KS, CAP, SPOT, askOf, toOf, spotTxt, PLACE, LVM, lvOf } from './cargo_asks.js';
const won = (n) => '$' + Math.round(n).toLocaleString('en-US');
const pips = (n, m = CAP) => `<i class="sp6">${Array.from({ length: m }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</i>`;
const USE = { a: '초소 부탁 · 보급 요청', m: '의무대 부탁 · 보급 요청', f: '상점과 천막촌 부탁', p: '수리와 전기 부탁' };
let el = null, api = null; const onKey = (e) => { const i = '1234'.indexOf(e.key); if (i >= 0 && e.key && api) { e.preventDefault(); api.take(KS[i]); } };
export const shelfUI = {
  show(o) {
    api = o; const R = o.R; el = el || document.body.appendChild(Object.assign(document.createElement('div'), { id: 'supw' })); el.style.display = 'flex'; addEventListener('keydown', onKey);
    el.innerHTML = `<section><header><b>물자 선반</b><small>부탁과 보급 요청에 쓴다</small><button data-k="x">닫기 <kbd>F</kbd></button></header>${KS.map((k, i) => `<div class="sr" style="--c:${KIND[k].c}"><b>${KIND[k].n}</b><span>${pips(Math.min(CAP, R.sup[k]))}<small>${USE[k]}</small></span><em>${R.sup[k]}<small>/${CAP}</small></em><button data-k="${k}" ${R.sup[k] ? '' : 'disabled'}>들고 나가기 <kbd>${i + 1}</kbd></button></div>`).join('')}<footer>${[['clinic', '의무대'], ['shop', '은신처 상점'], ['post', '항구 상점']].map(([k, n]) => `<span>${n}${pips(lvOf(R, k), LVM)}</span>`).join('')}</footer></section>`;
    el.onclick = (e) => { const b = e.target.closest('button'); if (e.target === el || (b && b.dataset.k === 'x')) return o.close(); if (b && !b.disabled) o.take(b.dataset.k); };
  },
  hide() { if (el) { el.style.display = 'none'; el.innerHTML = ''; } removeEventListener('keydown', onKey); api = null; },
};
// 게시판 왼쪽 줄
const st = (R, q) => (R.ask.on.some((o) => o.id === q.id) ? 'on' : !q.re && R.ask.done[q.id] ? 'done' : 'new');
export const askRows = (C, sel) => { const R = C.R, A = C.asks(), row = (q) => { const s = st(R, q); return `<button class="qr${sel === q.id ? ' on' : ''}${s === 'on' ? ' cur' : ''}" data-b="xq" data-v="${q.id}"><i style="background:${KIND[q.k].c}"></i><span><b>${q.n}</b><small>${q.who} · ${KIND[q.k].n} ${q.c}상자</small></span><em>${s === 'on' ? `${C.n(q)}/${q.c}` : s === 'done' ? '완료' : '신규'}</em></button>`; }; return { on: A.on.map(row).join(''), nw: A.nw.map(row).join(''), done: A.done.map(row).join(''), n: A.done.length }; };
// 게시판 가운데와 오른쪽: 왜 필요한지, 어디 있는지, 무엇을 받는지
export const askLine = (q) => `${KIND[q.k].n} ${q.c}상자 · ${spotTxt(q)} → ${toOf(q).n}`; // 대화창의 부탁 한 줄: 무엇, 어디서, 어디로
export function askPane(C, id, H) {
  const q = askOf(id), R = C.R, s = st(R, q), t = toOf(q), got = C.n(q), pl = q.pl && PLACE[q.pl];
  return `<section class="bp mid"><div class="qh"><small>물자 부탁</small><h2>${q.n}</h2><div class="qn"><span class="a">${KIND[q.k].n} ${q.c}상자</span><span>${t.n}</span><span>위험도</span>${H.stars(q.th)}</div></div><blockquote>${(s === 'done' ? [q.end] : s === 'on' ? [q.wait] : q.ask).join('<br>')}<cite>${q.who} · ${q.r}</cite></blockquote><canvas id="smap" data-v="${id}"></canvas>
    <div class="q3c"><div><div class="sec">할 일</div><div class="gl${got || s === 'done' ? ' ok' : ''}"><u></u><span>상자를 구한다</span><b>${spotTxt(q)}</b></div><div class="gl${s === 'done' ? ' ok' : ''}"><u></u><span>${t.n}까지 나른다</span><b>${s === 'done' ? q.c : got}/${q.c}</b></div></div><div><div class="sec">창고에 있는 것</div><div class="gl e"><span>${KIND[q.k].n}</span><b>${R.sup[q.k]}상자</b></div><p class="nt">창고 상자를 대신 가져가도 됩니다.</p></div></div></section>
    <section class="bp"><div class="ls"><div class="sec" style="margin-top:0">보답</div><div class="rw"><span><b>${won(q.m)}</b>돈</span><span><b>+${q.xp}</b>경험치</span></div>${q.gift.length ? H.gifts(q.gift) : ''}${pl ? `<div class="sec">달라지는 것</div><div class="gl e"><span>${pl.n}</span><b>${pips(lvOf(R, q.pl), LVM)}</b></div><p class="nt">${q.pl === 'clinic' ? '상자가 쌓일수록 불이 켜지고 침대와 사람이 늘어납니다.' : '상자가 쌓일수록 물건이 늘고 값이 조금 내려갑니다.'}</p>` : ''}<div class="sec">나르는 법</div><p class="nt">상자 앞에서 F 로 들고, 다시 F 로 내려놓습니다. 드는 동안은 권총만 씁니다. C 명령 원판의 상자 칸으로 대원에게 맡길 수 있습니다.</p></div>${s === 'done' ? '<button class="cta off">끝낸 부탁</button>' : s === 'on' ? `<div class="xb"><button class="cta deploy" data-b="xpin" data-v="${id}">길 안내${H.ic('arrow')}</button><button class="cta off2" data-b="xdrop" data-v="${id}">그만두기</button></div>` : C.full() ? '<button class="cta off">부탁은 두 개까지</button>' : `<button class="cta deploy" data-b="xgo" data-v="${id}">맡겠다${H.ic('arrow')}</button>`}</section></div>`;
}
let base = null;
export function askMap(C) { // 약도: 물건이 있는 곳과 가져갈 곳
  const cv = document.getElementById('smap'); if (!cv) return; const q = askOf(cv.dataset.v), k = Math.min(2, devicePixelRatio || 1), w = (cv.width = Math.max(200, cv.clientWidth * k | 0)), h = (cv.height = Math.max(90, cv.clientHeight * k | 0)), x = cv.getContext('2d'), t = toOf(q), s = q.s == null ? HQ : SPOT[q.s];
  if (!base) { base = document.createElement('canvas'); base.width = TOWN.W * 4; base.height = TOWN.H * 4; const c = base.getContext('2d'); for (let z = 0; z < TOWN.H; z++) for (let i = 0; i < TOWN.W; i++) { c.fillStyle = TOWN.big[i + z * TOWN.W] === 1 ? '#3a4246' : TOWN.rows[z][i] === '#' ? '#59636a' : ['#1b2023', '#262c2f', '#23292b', '#222a25', '#262b2c', '#1b2830', '#23282b'][TOWN.g[i + z * TOWN.W]] || '#20262a'; c.fillRect(i * 4, z * 4, 4, 4); } }
  const pad = 12, x0 = Math.min(s.x, t.x) - pad, x1 = Math.max(s.x, t.x) + pad, z0 = Math.min(s.z, t.z) - pad, z1 = Math.max(s.z, t.z) + pad, m = Math.min(w / (x1 - x0), h / (z1 - z0), w / 46), cx = Math.max(w / 2 / m, Math.min(TOWN.W - w / 2 / m, (x0 + x1) / 2)), cz = Math.max(h / 2 / m, Math.min(TOWN.H - h / 2 / m, (z0 + z1) / 2)), X = (v) => w / 2 + (v - cx) * m, Z = (v) => h / 2 + (v - cz) * m;
  x.fillStyle = '#121618'; x.fillRect(0, 0, w, h); x.imageSmoothingEnabled = false; x.drawImage(base, X(0), Z(0), TOWN.W * m, TOWN.H * m); x.strokeStyle = 'rgba(236,160,90,.75)'; x.lineWidth = 2 * k; x.setLineDash([6 * k, 5 * k]); x.beginPath(); x.moveTo(X(s.x), Z(s.z)); x.lineTo(X(t.x), Z(t.z)); x.stroke(); x.setLineDash([]);
  const f = 12.5 * k; x.font = `600 ${f}px "Pretendard Variable",sans-serif`; x.textBaseline = 'middle'; for (const [o, c, n] of [[s, KIND[q.k].c, q.s == null ? '은신처 창고' : `${KIND[q.k].n} · ${gridRef(s.x, s.z)}`], [t, '#eceae2', t.n]]) { const a = X(o.x), e = Z(o.z); x.fillStyle = '#0b0e10'; x.beginPath(); x.arc(a, e, 7 * k, 0, 7); x.fill(); x.fillStyle = c; x.beginPath(); x.arc(a, e, 4.6 * k, 0, 7); x.fill(); const tw = x.measureText(n).width, lx = Math.max(4 * k, Math.min(w - tw - 12 * k, a + 10 * k)), up = o === s === (s.z < t.z) ? -1 : 1, ly = Math.max(f, Math.min(h - f, e + up * 15 * k)); x.fillStyle = 'rgba(9,12,14,.8)'; x.fillRect(lx - 4 * k, ly - f * 0.75, tw + 8 * k, f * 1.5); x.fillStyle = '#eceae2'; x.fillText(n, lx, ly + 0.5 * k); }
}
