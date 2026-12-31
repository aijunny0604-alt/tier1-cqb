// 물건 소리: 재질마다 다른 충돌음·깨지는 소리. 한꺼번에 많이 나면 묶어서, 가까운 것 몇 개만 울린다
import { sfx, loadSounds } from './audio.js';
const N = { glass: 4, wood: 4, gritg: 4, gritw: 4, tin: 4, knock: 4, soft: 4, plast: 4, spark: 4, plate: 3, drum: 3, metal: 3, hiss: 1 }, L = {}; for (const k in N) L[k] = N[k] === 1 ? ['b:hiss'] : Array.from({ length: N[k] }, (_, i) => `b:${k}-${i + 1}`);
let asked = false; export function loadBreakSounds() { if (asked) return; asked = true; loadSounds(Object.values(L).flat().map((n) => ({ name: n, url: `${import.meta.env.BASE_URL}assets/audio/brk/${n.slice(2)}.ogg` }))); }
const last = {}; let win = 0, sum = 0;
// h: hear(x, z). 0.12초 동안 울린 크기의 합을 제한한다
export function brk(k, h, vol = 0.4, rate = 1) {
  const t = performance.now(), v = vol * Math.pow(Math.max(0, 1 - h.d / 24), 1.5) * (h.los ? 1 : 0.5); if (v < 0.012 || !L[k]) return; if (t - win > 120) { win = t; sum = 0; } if (t - (last[k] || 0) < 45 || sum > 0.95) return; last[k] = t; const w = Math.min(v, 0.95 - sum); sum += w; return sfx.any(L[k], w, rate, { pan: h.pan, lp: h.los ? 0 : 900, rev: 0.2 });
}
