// 발밑이 무엇인지: 거리 바닥 그림(streetlife.js 의 셰이더)과 같은 식을 여기서도 풀어, 보이는 물웅덩이·젖은 자리·낙엽이 그대로 소리가 된다
import { TOWN } from './town.js';
const f = Math.fround, fr = (x) => f(x - Math.floor(x)), K1 = f(123.34), K2 = f(456.21), K3 = f(45.32);
const h21 = (x, y) => { let a = fr(f(f(x) * K1)), b = fr(f(f(y) * K2)); const d = f(f(a * f(a + K3)) + f(b * f(b + K3))); a = f(a + d); b = f(b + d); return fr(f(a * b)); };
const n21 = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const p = h21(i, j), q = h21(i + 1, j), r = h21(i, j + 1), s = h21(i + 1, j + 1), a = p + (q - p) * u, b = r + (s - r) * u; return a + (b - a) * v; };
const fb = (x, y) => n21(x, y) * 0.5 + n21(x * 2.03 + 7.1, y * 2.03 + 7.1) * 0.28 + n21(x * 4.1 + 3.3, y * 4.1 + 3.3) * 0.15 + n21(x * 8.3, y * 8.3) * 0.07;
const road = (x, z) => TOWN.g[x + z * TOWN.W] === 1, cell = new Map(); // 칸마다 연석까지의 거리(부호 있음)
function rdAt(x, z) { x = Math.max(0, Math.min(TOWN.W - 1, x)); z = Math.max(0, Math.min(TOWN.H - 1, z)); const k = x + z * TOWN.W; if (cell.has(k)) return cell.get(k); const a = road(x, z); let d = 6; for (let j = -6; j <= 6; j++) for (let i = -6; i <= 6; i++) { const X = x + i, Z = z + j; if (X < 0 || Z < 0 || X >= TOWN.W || Z >= TOWN.H) continue; const l = Math.hypot(Math.max(0, Math.abs(i) - 0.5), Math.max(0, Math.abs(j) - 0.5)); if (l < d && road(X, Z) !== a) d = l; } const v = a ? d : -d; cell.set(k, v); return v; }
function rdSmooth(x, z) { const a = x - 0.5, b = z - 0.5, i = Math.floor(a), j = Math.floor(b), u = a - i, v = b - j, p = rdAt(i, j), q = rdAt(i + 1, j), r = rdAt(i, j + 1), s = rdAt(i + 1, j + 1); return (p + (q - p) * u) * (1 - v) + (r + (s - r) * u) * v; }
export function wetAt(x, z) { // 0 마름 · 1 젖음 · 2 물이 고임
  const g = TOWN.g[Math.floor(x) + Math.floor(z) * TOWN.W]; if (g !== 1 && g !== 2) return 0; const rd = rdSmooth(x, z);
  if (g === 1) { const pf = fb(x * 0.4 + 17, z * 0.4 + 17) + 0.13 * Math.exp(-Math.max(rd, 0) * 1.5) - 0.03 + (fb(x * 2.3 + 11, z * 2.3 + 11) - 0.5) * 0.05; return pf > 0.722 ? 2 : pf > 0.615 ? 1 : 0; }
  const pf = fb(x * 0.46 + 57, z * 0.46 + 57) + 0.05 * Math.exp(-Math.max(-rd, 0) * 2); return pf > 0.762 ? 2 : pf > 0.65 ? 1 : 0;
}
// 낙엽: 거리 자국을 놓을 때 자리를 적어 둔다
const leaves = new Map();
export function leafy(q) { leaves.clear(); const put = q.put; q.put = (k, x, z, w, h, ...o) => { if (typeof k === 'string' && k.startsWith('leaf')) { const c = (x | 0) + (z | 0) * TOWN.W; if (!leaves.has(c)) leaves.set(c, []); leaves.get(c).push([x, z, Math.max(w, h) * 0.36]); } return put.call(q, k, x, z, w, h, ...o); }; return q; }
const leafAt = (x, z) => { for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) for (const l of leaves.get((x | 0) + i + ((z | 0) + j) * TOWN.W) || []) if (Math.hypot(l[0] - x, l[1] - z) < l[2]) return true; return false; };
export function streetSurf(x, z) { const g = TOWN.g[Math.floor(x) + Math.floor(z) * TOWN.W], w = wetAt(x, z); return w > 1 ? 'puddle' : leafAt(x, z) ? 'leaf' : g === 3 ? 'grass' : g === 6 ? 'metal' : w ? 'wet' : 'concrete'; }
export const isSoft = (s) => s === 'carpet' || s === 'grass' || s === 'leaf' || s === 'puddle';
if (/[?&]bot/.test(location.search)) window.__surf = streetSurf;
