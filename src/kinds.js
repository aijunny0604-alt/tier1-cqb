// 물건 갈래표: 색과 기호를 여기 한 곳에서만 정한다. 땅의 고리, 이름표, 지도 점, 가방 칸, 알림, 완료 창이 모두 이 표를 쓴다
// 색은 적색약·녹색약·청색약 흉내로 서로 떨어져 있는지 재어 골랐고, 기호가 함께 있어 색을 못 가려도 알아본다
// 호박색(quest)은 의뢰에만 쓴다. c 색, n 짧은 말, r 눈에 띄는 순서(클수록 먼저), a 땅 고리의 진하기
export const KINDS = {
  quest: { c: '#ffb52e', n: '의뢰 물품', r: 8, a: 0.95 }, note: { c: '#f1ead8', n: '기록', r: 7, a: 0.7 },
  t3: { c: '#c399fc', n: '티어 원', r: 6, a: 0.8 }, t2: { c: '#347af4', n: '특수', r: 5, a: 0.8 }, med: { c: '#249d99', n: '구급품', r: 4, a: 0.7 }, t1: { c: '#abcc94', n: '정예', r: 3, a: 0.45 },
  ammo: { c: '#aa9b85', n: '탄약', r: 2, a: 0.4 }, t0: { c: '#b8babb', n: '일반', r: 1, a: 0.26 }, danger: { c: '#e0705a', n: '위험', r: 9, a: 0.8 },
};
for (const k in KINDS) KINDS[k].k = k;
export const TIER = [0, 1, 2, 3].map((q) => KINDS['t' + q].c), INK = '#17120a';
const MED = ['med', 'pill'], SHOT = ['am', 'fl', 'fr', 'ch', 'ammo', 'nade'];
// e 물건, f 그 물건의 정보(cat, q), need 지금 할 일에 꼭 필요한가
export function kindOf(e, f = {}, need) { const t = e.k.split(':')[0]; return need || (f.cat === 'quest' && t !== 'note') ? 'quest' : t === 'note' ? 'note' : MED.includes(t) ? 'med' : SHOT.includes(t) ? 'ammo' : 't' + (f.q || 0); }
// 기호(16칸): f 는 제 색으로 채우고, i 는 그 위에 어두운 색으로 그린다
const SYM = {
  quest: { f: 'M8 .4 15.600 8 8 15.600 .4 8z', i: 'M6.900 3.700h2.200l-.400 5.300h-1.400zM6.950 10.100h2.100v2.100h-2.100z' },
  note: { f: 'M3 1h6.800L13.200 4.400V15H3z', i: 'M5 6.400h6.200v1.300H5zM5 9h6.200v1.300H5zM5 11.600h4v1.300H5zM9.600 1.600v3h3z' },
  t3: { f: 'M8 .8l2.100 4.800 5.200.5-3.900 3.500 1.100 5.100L8 12l-4.500 2.700 1.100-5.100L.7 6.100l5.200-.5z' },
  t2: { f: 'M8 1.600l6.200 5v3L8 4.800 1.800 9.600v-3zM8 7.400l6.200 5v3L8 10.600l-6.200 4.800v-3z' },
  t1: { f: 'M8 4.200l6.200 5v3.200L8 7.600l-6.200 4.800V9.200z' },
  med: { f: 'M3.600 1.400h8.800a2.200 2.200 0 0 1 2.200 2.200v8.800a2.200 2.200 0 0 1-2.200 2.200H3.600a2.200 2.200 0 0 1-2.200-2.200V3.600a2.200 2.200 0 0 1 2.200-2.200z', w: 'M2.200 8.600h2.700l1.700-4.300 2.500 7.600 1.700-4.600.6 1.300h2.400' },
  ammo: { f: 'M5 14.800V7C5 4 6.600 2 8 .9 9.400 2 11 4 11 7v7.800z', i: 'M5 7.300h6v1.200H5zM5 12h6v1H5z' },
  danger: { f: 'M8 1.200 15.400 14.600H.6z', i: 'M7.100 5.600h1.800l-.3 4.500H7.400zM7.100 11.200h1.800V13H7.100z' }, t0: {},
};
export const hasSym = (k) => !!SYM[k].f;
export const sym = (k, cls = '') => { const s = SYM[k]; return s.f ? `<svg class="ks ks-${k}${cls ? ' ' + cls : ''}" viewBox="0 0 16 16" aria-hidden="true"><path stroke="none" fill="${KINDS[k].c}" d="${s.f}"/>${s.i ? `<path stroke="none" fill="${INK}" d="${s.i}"/>` : ''}${s.w ? `<path fill="none" stroke="#fff" stroke-width="1.700" stroke-linejoin="round" d="${s.w}"/>` : ''}</svg>` : ''; };
const P2 = {};
export function drawSym(x, k, a, b, size) { // 지도용: 어두운 테를 먼저 둘러 밝은 바닥에서도 보이게 한다. 일반 등급은 점
  x.save(); x.translate(a, b); x.fillStyle = KINDS[k].c; if (!SYM[k].f) { const s = size * 0.3; x.fillRect(-s / 2, -s / 2, s, s); x.restore(); return; }
  const p = P2[k] || (P2[k] = Object.fromEntries(Object.entries(SYM[k]).map(([n, d]) => [n, new Path2D(d)]))); x.scale(size / 16, size / 16); x.translate(-8, -8); x.lineJoin = 'round'; x.strokeStyle = 'rgba(5,8,10,.9)'; x.lineWidth = 3; x.stroke(p.f); x.fill(p.f);
  if (p.i) { x.fillStyle = INK; x.fill(p.i); } if (p.w) { x.strokeStyle = '#fff'; x.lineWidth = 1.7; x.stroke(p.w); } x.restore();
}
// 화면 꾸밈(CSS)도 같은 색을 쓴다: --k-quest, --k-t3 …
if (typeof document !== 'undefined') for (const k in KINDS) document.documentElement.style.setProperty('--k-' + k, KINDS[k].c);
