// 총 능력치를 실제 숫자로 풀어 쓰는 한 곳: 무기고, 가방 설명, 강화가 함께 쓴다
import { recoilOf } from './action.js';
const r1 = (v) => Math.round(v * 10) / 10;
export const recoilNum = (w) => { const c = recoilOf(w); return Math.round((c.v * 6 + c.up * (c.pistol ? 2.5 : 8)) / Math.sqrt(c.hold)); };
// k 열쇠, n 이름, s 짧은 이름, g 값, u 단위, lo 낮을수록 좋다, r 막대 범위, t 숫자 표시
export const STATS = [
  { k: 'dmg', n: '피해', s: '피해', g: (w) => w.dmg * (w.pellets || 1), u: '', r: [0, 170], t: (w) => (w.pellets ? `${w.dmg}×${w.pellets}` : `${w.dmg}`) },
  { k: 'rpm', n: '분당 발사', s: '연사', g: (w) => Math.round(w.rpm), u: '', r: [0, 1000] },
  { k: 'acc', n: '정확도', s: '정확', g: (w) => r1(100 / (1 + w.spread * 12)), u: '', r: [30, 90] },
  { k: 'rec', n: '반동', s: '반동', g: recoilNum, u: '', lo: 1, r: [0, 75] },
  { k: 'aim', n: '조준 속도', s: '조준', g: (w) => Math.round((w.aim || 1) * 100), u: '%', r: [65, 125] },
  { k: 'mob', n: '이동', s: '이동', g: (w) => r1((w.mob || 1) * 100), u: '%', r: [85, 106] },
  { k: 'noise', n: '소음', s: '소음', g: (w) => r1(w.noise), u: 'm', lo: 1, r: [0, 32] },
  { k: 'mag', n: '장탄', s: '장탄', g: (w) => w.mag, u: '', r: [0, 95] },
  { k: 'rl', n: '재장전', s: '재장전', g: (w) => r1(w.reload), u: '초', lo: 1, r: [0, 5] },
  { k: 'rng', n: '사거리', s: '사거리', g: (w) => Math.round(w.range), u: 'm', r: [0, 75] },
];
export const frac = (s, v) => Math.max(0.02, Math.min(1, (v - s.r[0]) / (s.r[1] - s.r[0])));
export const signed = (d) => (d > 0 ? '+' : '−') + r1(Math.abs(d));
// 두 총의 차이: [능력치, 차이, 좋아졌나], 크게 바뀐 것부터
export const diffs = (a, b) => STATS.map((s) => { const d = r1(s.g(a) - s.g(b)); return [s, d, s.lo ? d < 0 : d > 0]; }).filter(([, d]) => d).sort((x, y) => Math.abs(y[1]) / (y[0].r[1] - y[0].r[0]) - Math.abs(x[1]) / (x[0].r[1] - x[0].r[0]));
