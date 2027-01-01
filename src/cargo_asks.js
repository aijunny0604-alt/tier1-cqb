// 물자 부탁과 회수 자리: 글과 조건, 창고 숫자 계산만 둔다(그림과 움직임은 cargo.js)
// 저장(rpg 안, 모두 없어도 열린다): sup 창고 {a,m,f,p} / dl 보내 준 상자 수 {clinic,shop,post} / cg 도시에 놓인 상자 / ask 부탁 / sv 회수 / air 보급 요청
import { KINDS } from './kinds.js';
import { gridRef } from './opmap.js';
import { info, rollPart } from './rpg.js';
export const KIND = { a: { n: '탄약', c: KINDS.ammo.c }, m: { n: '의약품', c: KINDS.med.c }, f: { n: '식량', c: '#b98a78' }, p: { n: '부품', c: '#93aecb' } };
export const KS = ['a', 'm', 'f', 'p'], CAP = 6, LVM = 6; // 창고 종류마다 여섯 상자, 장소마다 여섯 단계
// 상자를 받는 자리. 창고(shelf)는 아무 종류나, 나머지는 부탁이 있을 때 그 종류만 받는다
export const SHELF = [{ x: 30.4, z: 49.8, n: '물자 선반', rack: [31, 48.5] }, { x: 95.75, z: 43.7, n: '물자 선반', rack: [95.75, 42.5] }];
export const PLACE = { clinic: { n: '의무대', x: 35.6, z: 21.4 }, shop: { n: '오태식의 상점', x: 29.4, z: 56.5 }, post: { n: '백만호의 상점', x: 95.7, z: 47.5 } };
// 길가의 세워 둔 차 곁: 부탁한 물건과 회수할 물자가 놓이는 자리
export const SPOT = [
  { x: 22.4, z: 57.2, n: '은신처 서쪽 화물차' }, { x: 42.7, z: 47.5, n: '은신처 동쪽 화물차' }, { x: 46.2, z: 55.6, n: '남쪽 길 승합차' }, { x: 42.4, z: 8.5, n: '북쪽 큰길 승용차' }, { x: 73.9, z: 25.1, n: '전파상 앞 승용차' }, { x: 54.5, z: 29.9, n: '동쪽 대로 왜건' }, { x: 76.4, z: 29.9, n: '동쪽 대로 화물차' }, { x: 79, z: 35.1, n: '동쪽 끝 승용차' },
  { x: 97.5, z: 34.2, n: '봉쇄선 너머 화물차', far: 1 }, { x: 108.5, z: 30.6, n: '항구 진입로 승용차', far: 1 }, { x: 122.5, z: 34, n: '물류 창고 앞 승합차', far: 1 }, { x: 93.2, z: 57.2, n: '초소 남쪽 왜건', far: 1 },
];
export const SALV = [2, 5, 6, 3, 7, 4, 1, 0, 9, 10, 11, 8]; // 회수 사건이 도는 차례
// pl: 장소 부탁, at: 거리에서 기다리는 사람. k·c 종류와 상자 수, s 물건이 있는 자리(SPOT). s 가 없으면 창고나 회수로 구한다
const DOC = ['문정아', '의무대 의사'], OH = ['오태식', '은신처 상점'], BAEK = ['백만호', '항구 상점'];
export const ASKS = [
  { id: 's1', pl: 'clinic', w: DOC, n: '실려 가다 만 약', k: 'm', c: 2, s: 5, lv: 1, th: 1, xp: 90, m: 240, gift: [{ k: 'med', n: 2 }], ask: ['약국 배달 차가 동쪽 대로에서 멈췄어요. 운전하던 분은 걸어서 여기까지 왔고요.', '상자 두 개가 그대로 길에 있대요. 붕대가 내일이면 떨어집니다.'], wait: '붕대를 삶아서 다시 쓰고 있어요.', end: '이걸로 한 달은 버텨요. 오늘은 새 붕대를 감아 줄 수 있겠네요.', say: '새 붕대예요. 알파가 가져온 거라고 다들 압니다.' },
  { id: 's2', pl: 'clinic', w: DOC, n: '밤에도 켜 둘 등', k: 'p', c: 1, s: 4, lv: 2, th: 2, xp: 90, m: 260, gift: [{ k: 'pill', n: 3 }], ask: ['해가 지면 손전등을 입에 물고 꿰매요. 환자가 먼저 무서워하죠.', '전파상 앞 차에 전선과 전구가 실려 있다고 들었어요.'], wait: '어젯밤에도 손전등으로 했어요.', end: '불이 켜졌어요. 이제 두 손을 다 쓸 수 있네요.', say: '밤에도 천막 불을 안 꺼요. 멀리서 보고 찾아오는 사람이 늘었어요.' },
  { id: 's3', pl: 'shop', w: OH, n: '문 여는 날 빵', k: 'f', c: 2, s: 2, lv: 1, th: 1, xp: 80, m: 230, gift: [{ k: 'mre', n: 2 }], ask: ['가게에 총알만 있으니 애들이 안 와. 먹을 게 있어야 가게지.', '남쪽 길 승합차에 통조림이 실려 있다네. 두 상자만 부탁하지.'], wait: '선반 한 줄을 비워 뒀어.', end: '이제 가게 냄새가 나는군. 값도 조금 내려 보지.', say: '통조림이 들어오니 사람이 와. 값도 조금 내렸네.' },
  { id: 's4', pl: 'post', w: BAEK, n: '초소에 남은 탄', k: 'a', c: 1, s: 8, lv: 5, th: 3, xp: 150, m: 380, gift: [{ k: 'am:rifle:ap', n: 2 }], ask: ['초소 사람들 탄창이 하나씩뿐일세. 하나로는 아무도 못 지키지.', '봉쇄선 너머 화물차에 탄약 상자가 떨어져 있네.'], wait: '초소 불침번이 빈총을 들고 서 있네.', end: '받았네. 오늘 밤은 다들 조금 덜 떨겠구먼.', say: '초소에 탄이 돌아. 밤에 총소리가 줄었네.' },
  { id: 's5', pl: 'post', w: BAEK, n: '멈춘 펌프', k: 'p', c: 2, s: 9, lv: 6, th: 3, xp: 180, m: 460, gift: [{ k: 'chip', n: 2 }], ask: ['초소 물 펌프가 섰어. 부두 사람들까지 백 명이 그 물을 마시네.', '항구 진입로 승용차에 고치던 부품이 남아 있을 걸세.'], wait: '물통을 지고 도심까지 걸어간다네.', end: '물이 나오네! 첫 잔은 자네들 거야.', say: '펌프가 돌아. 물맛이 좋다고들 하네.' },
  { id: 's6', at: [51.5, 39.4, 0.3], w: ['변영순', '공원 천막촌 반장'], look: 'woman', n: '이틀 치 끼니', k: 'f', c: 1, s: 6, lv: 1, th: 1, xp: 70, m: 180, gift: [{ k: 'med', n: 1 }, { k: 'mre', n: 1 }], ask: ['천막에 열두 집이 살아요. 어제부터 애들만 먹였습니다.', '동쪽 대로 화물차에 식량 상자가 있다는데, 저희끼리는 못 가요.'], wait: '애들한테는 곧 온다고 해 뒀어요.', end: '오늘은 어른들도 먹었어요. 고마워요, 알파.', say: '애들이 알파 놀이를 해요. 다들 상자를 들고 다니겠다네요.' },
  { id: 's7', at: [24.5, 38.5, -0.2], w: ['차민석', '자전거 수리공'], look: 'youth', n: '바퀴 스무 개', k: 'p', c: 1, s: 0, lv: 3, th: 2, xp: 100, m: 270, gift: [{ k: 'tool', n: 3 }], ask: ['차는 못 굴려도 자전거는 굴러가요. 약 심부름은 이걸로 충분하거든요.', '은신처 서쪽 화물차에 부품 상자가 있어요. 그거면 스무 대를 고칩니다.'], wait: '바큇살이 모자라서 세 대째 멈췄어요.', end: '열두 대가 벌써 나갔어요. 의무대 심부름은 이제 십 분이면 돼요.', say: '오늘은 자전거로 항구까지 다녀왔어요. 펑크도 안 났고요.' },
  { id: 's8', at: [104.5, 40.3, 0], w: ['여인숙', '부두 식당 주인'], look: 'lady', n: '국 한 솥', k: 'f', c: 2, s: 11, lv: 6, th: 3, xp: 170, m: 430, gift: [{ k: 'plate', n: 2 }], ask: ['부두에 남은 사람이 예순 명이에요. 솥은 있는데 넣을 게 없네요.', '초소 남쪽 왜건에 식량 두 상자가 실려 있어요.'], wait: '솥에 물만 끓이고 있어요.', end: '예순 그릇, 딱 맞게 나왔어요. 알파 자리도 비워 뒀습니다.', say: '국 냄새 나죠? 덕분에 매일 끓여요.' },
  // 장소마다 되풀이되는 부탁: 물건 자리를 따로 주지 않으므로 창고에 모은 것을 쓴다
  { id: 'r1', pl: 'clinic', re: 1, after: 's2', w: DOC, n: '의무대 약 채우기', k: 'm', c: 1, lv: 1, th: 1, xp: 45, m: 130, gift: [], ask: ['약은 쓰는 만큼 줄어요. 한 상자만 더 있으면 좋겠어요.', '급한 건 아니에요. 지나는 길에 있으면 부탁해요.'], wait: '있을 때 가져다주면 돼요.', end: '잘 받았어요. 바로 나눠 둘게요.', say: '약이 떨어질 걱정은 안 해요. 요즘은요.' },
  { id: 'r2', pl: 'shop', re: 1, after: 's3', w: OH, n: '상점 식량 채우기', k: 'f', c: 1, lv: 1, th: 1, xp: 45, m: 130, gift: [], ask: ['식량이 제일 빨리 나가. 한 상자만 더 구해 주게.', '값은 치르지. 가게니까.'], wait: '생기면 가져오게.', end: '고맙네. 바로 선반에 올리지.', say: '요즘은 빈손으로 돌아가는 손님이 없어.' },
  { id: 'r3', pl: 'post', re: 1, after: 's5', w: BAEK, n: '초소 탄약 채우기', k: 'a', c: 1, lv: 5, th: 2, xp: 60, m: 170, gift: [], ask: ['초소에 탄약 한 상자만 더 부탁하네.', '많을수록 덜 쏘게 되는 게 탄이거든.'], wait: '서두를 것 없네.', end: '받았네. 초소에 바로 돌리지.', say: '탄이 넉넉하니 오히려 조용하구먼.' },
];
export const askOf = (id) => ASKS.find((q) => q.id === id);
export const toOf = (q) => (q.pl ? PLACE[q.pl] : { n: q.w[0], x: q.at[0], z: q.at[1] });
export const spotTxt = (q) => (q.s == null ? '창고에 모은 물자나 길에서 회수한 상자' : `${SPOT[q.s].n} · ${gridRef(SPOT[q.s].x, SPOT[q.s].z)}`);
for (const q of ASKS) { q.sup = 1; [q.who, q.r] = q.w; q.b = []; q.where = q.pl ? PLACE[q.pl].n : '길가'; q.sub = `${KIND[q.k].n} ${q.c}상자 · ${q.s == null ? '창고에서 가져가도 된다' : SPOT[q.s].n}`; q.ok = q.s == null ? '아무 때나 좋습니다.' : '무거우면 대원과 나눠 드세요.'; }
// 저장을 연다: 모르는 값은 버리고 빈 것은 채운다
export function supOf(R) {
  const n = (v, m) => Math.max(0, Math.min(m, v | 0)), s = R.sup || {}, d = R.dl || {}, a = R.ask || {}; R.sup = Object.fromEntries(KS.map((k) => [k, n(s[k], 99)])); R.dl = { clinic: n(d.clinic, LVM), shop: n(d.shop, LVM), post: n(d.post, LVM) };
  R.cg = (R.cg || []).filter((c) => KIND[c.k] && c.x > 0 && c.z > 0); R.ask = { on: (a.on || []).filter((o) => askOf(o.id)), done: a.done || {}, seed: a.seed || {}, w: a.w || {} }; return R;
}
export const lvOf = (R, pl) => (R.dl && R.dl[pl]) || 0;
// 상점 값: 들어온 상자마다 1.5%씩, 많아도 9%. 되팔 때 제값을 받는 물건(재료·팔 물건)은 깎지 않는다
export const priceOf = (R, e, at) => { const i = info(e), l = lvOf(R, at ? 'post' : 'shop'); return !l || i.cat === 'mat' || i.cat === 'val' ? i.v : Math.max(1, Math.round(i.v * (1 - 0.015 * l))); };
export function stockUp(R, L) { const n = Math.min(3, (lvOf(R, 'shop') + lvOf(R, 'post')) >> 1), s = R.shop; if (!s || s.l !== L) return L; while ((s.up || 0) < n) { s.up = (s.up || 0) + 1; L.push({ ...rollPart(1), one: 1 }); } return L; } // 물건이 늘어난다: 특가 부품이 두 상자마다 하나
