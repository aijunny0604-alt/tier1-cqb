// 아이콘이나 글자 하나만 있던 자리에 붙이는 이름: 완료 등급의 뜻, 마우스를 올리면 뜨는 한 줄 설명(data-tt)
import './names.css';
const GR = { S: '최고', A: '우수', B: '보통', C: '미흡', F: '실패' };
export const gradeTag = (g) => `<span class="gtag" data-tt="지금까지 가장 좋은 완료 등급 · S 최고, A 우수, B 보통, C 미흡"><small>등급</small>${g}</span>`;
export const gradeBox = (g) => `<div class="grade g${g}"><small>등급</small>${g}<small>${GR[g] || ''}</small></div>`;
export const gradeRow = (g) => `<div class="grow">${Object.keys(GR).filter((k) => k !== 'F').map((k) => `<span class="${k === g ? 'on' : ''}"><b>${k}</b>${GR[k]}</span>`).join('')}</div>`;
let el = null, cur = null;
const off = () => { cur = null; if (el) el.style.display = 'none'; };
const put = (e) => { const w = el.offsetWidth, h = el.offsetHeight; el.style.left = Math.max(8, Math.min(innerWidth - w - 8, e.clientX + 14)) + 'px'; el.style.top = (e.clientY + 20 + h > innerHeight - 8 ? e.clientY - h - 10 : e.clientY + 20) + 'px'; };
document.addEventListener('pointerover', (e) => {
  const t = e.target.closest && e.target.closest('[data-tt]'); if (!t) return off(); if (t === cur) return; cur = t;
  if (!el) el = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'ntip' })); el.textContent = t.dataset.tt; el.style.display = 'block'; put(e);
});
document.addEventListener('pointermove', (e) => { if (cur) { if (cur.isConnected) put(e); else off(); } });
document.addEventListener('pointerdown', off); addEventListener('blur', off);
