// 다시 할 까닭: 고위험 의뢰와 확정 보상, 티어 원 방어구가 나오는 곳, 장소마다 남은 물건과 다시 채움, 더 나은 방어구 가리기
// 화면이나 3D에 기대지 않는 규칙만 둔다. 저장에 더하는 값: R.hi(다음 확정 보상), R.rm(장소마다 남은 물건)
import { rpg, questEv, rollRoom, rollBox, rollTop, GSLOT, info, isGear, arOf } from './rpg.js';
const rnd = Math.random, ri = (a, b) => a + Math.floor(rnd() * (b - a + 1)), pick = (a) => a[Math.floor(rnd() * a.length)];

// ───────── 티어 원 방어구 ─────────
export const lackTop = (R) => { const all = [...R.stash, ...R.bag]; return GSLOT.filter((s) => !all.some((e) => e.k.startsWith(s + ':elite')) && !Object.values(R.eq).some((q) => q[s] && q[s].startsWith('elite'))); };
export const topGear = (R) => { const L = lackTop(R); return { k: `${pick(L.length && rnd() < 0.8 ? L : GSLOT)}:elite`, n: 1 }; };
export const BOXTOP = 0.12, BOSSTOP = 0.07; // 보급 투하 상자, 류건이 티어 원 방어구를 내놓는 비율
export const bossTop = (R) => { const h = R.hi || (R.hi = { d: 0 }), e = topGear(R); if (!h.e || !isGear(h.e.k)) h.d = 0; return e; }; // 류건에게서 나오면 확정 보상 쪽 셈은 처음부터
export const boxLoot = (R, lk, z, air) => { const L = rollBox(lk, z); if (air && rnd() < BOXTOP) L[0] = topGear(R); return L; };

// ───────── 고위험 의뢰 ─────────
// 확정 보상은 의뢰를 고르기 전에 하나로 정해 저장해 둔다: 껐다 켜거나 다른 의뢰를 골라도 바뀌지 않고, 고위험을 하나 끝내야 다음 것이 나온다
const TOPN = [0, 0, 0, 0.1, 0.3, 0.4, 0.6, 1]; // 티어 원 방어구가 안 나온 횟수 → 이번에 걸릴 비율
const tag = (e) => e.k + (e.w || ''), fresh = (l) => { let e = rollTop(); for (let i = 0; i < 6 && tag(e) === l; i++) e = rollTop(); return e; }; // 바로 전에 준 것과 같은 물건은 다시 뽑는다
export function offer(R) {
  const h = R.hi || (R.hi = { d: 0 }), L = lackTop(R); if (h.e && isGear(h.e.k) && L.length && !L.includes(h.e.k.split(':')[0])) h.e = { k: `${pick(L)}:elite`, n: 1 }; // 그사이 얻은 부위면 빠진 부위로
  if (!h.e) { const top = rnd() < TOPN[Math.min(7, h.d)]; h.e = top ? { k: `${pick(L.length ? L : GSLOT)}:elite`, n: 1 } : fresh(h.l); h.d = top ? 0 : h.d + 1; } return h.e;
}
export function claim(R) { const e = offer(R); delete R.hi.e; R.hi.l = tag(e); return e; }
const near10 = (v) => Math.round(v / 10) * 10;
// 레벨이 오른 만큼 더 준다. 어려운 의뢰일수록 더 오른다
export const hiPay = (q, lv) => { const up = Math.max(0, lv - q.lv); return { m: near10(Math.max(q.m * 1.1, q.m + (40 + 35 * q.th) * up)), xp: near10(Math.max(q.xp * 1.1, q.xp + (12 + 11 * q.th) * up)) }; };
export const hiTh = (th) => Math.min(5, Math.max(3, th + 1)); // 게시판 위험도 점
// 적 수와 구성을 받을 때마다 새로 짠다. 자리는 사건을 놓을 때 늘 새로 뽑는다
export function hiEv(save, q) {
  const R = rpg(save), d = questEv(R, q), e = Math.max(d.e, Math.round(d.e * (0.95 + rnd() * 0.25))), o = { ...d, ...hiPay(q, save.ops[0].lvl), hi: 1, e };
  if (d.z) { const run = pick([0, 0.15, 0.4]); return { ...o, run, big: d.big + (run > 0.3 ? 0 : ri(1, 2)) }; } // 감염 구역: 뛰는 무리이거나 덩치가 많은 무리
  const sps = pick([['shield'], ['toss'], ['shield', 'toss'], ['shield', 'shield']]), heavy = (q.heavy || 0) + ri(0, 1) + (sps.length < 2 ? 1 : 0); return { ...o, sps, sp: 0, heavy: Math.min(heavy, Math.max(1, e - sps.length - 1 - (d.boss ? 1 : 0))) };
}

// ───────── 장소마다 남은 물건 ─────────
// 건물마다 { L: [[방 번호, 물건]], n: 가득일 때 수, c: 마지막으로 집었을 때까지 끝낸 사건 수, far: 그 뒤로 멀리 다녀왔나 } 를 적는다
export const FARD = 45; // 이만큼 떨어져야 다녀온 것
export const ripe = (rec, solved) => !!rec && rec.L.length < rec.n && solved > rec.c && !!rec.far;
export function stock(rm, b, rooms, lk, z, solved) { // rooms: 방마다 칸 수
  const roll = (i) => [i, rollRoom(b, lk, z)]; let r = rm.b[b];
  if (!r) { const L = []; rooms.forEach((n, i) => { for (let k = 0, m = 1 + (n > 34 ? 1 : 0) + (rnd() < 0.35 ? 1 : 0); k < m; k++) L.push(roll(i)); }); r = rm.b[b] = { L, n: L.length, c: solved, far: 0 }; }
  else if (ripe(r, solved)) { for (let k = Math.ceil((r.n - r.L.length) / 2); k > 0; k--) r.L.push(roll(ri(0, rooms.length - 1))); r.c = solved; r.far = 0; }
  return r;
}
export const newStock = () => ({ b: {} });
// 의뢰마다 { n: 끝낸 횟수, L: 남은 물건 }. 끝낸 횟수가 그대로면 남은 것만 다시 놓는다. 예전 저장은 마지막 의뢰 하나만 적혀 있다
export function left(rm, id, n) { const q = rm.q; if (!q) rm.q = {}; else if (typeof q.id === 'string') rm.q = { [q.id]: { n: q.n, L: q.L } }; const k = rm.q[id]; return k && k.n === n && Array.isArray(k.L) ? k.L : null; }

// ───────── 더 나은 방어구 ─────────
// 세트 효과까지 셈해 지금 차림보다 나은지 본다
const worth = (eq) => { const a = arOf(eq); return a.armor + (a.speed - 1) * 200 + (1 - a.reload) * 100 + (1 - a.spread) * 100 + (1 - a.zed) * 60 + (1 - a.cut) * 300 + (1 - a.noise) * 30 + (a.zd - 1) * 100 + (a.dm - 1) * 300; };
// 보관함에서 지금 차림보다 나은 것 하나. 없으면 null
export const bestOf = (eq, L) => { let b = null, v = worth(eq) + 0.5; for (const e of L) if (isGear(e.k)) { const t = e.k.split(':')[0], w = worth({ ...eq, [t]: e.k.slice(t.length + 1) }); if (w > v) { v = w; b = e; } } return b; };
export const better = (eq, e) => { if (!isGear(e.k)) return false; const t = e.k.split(':')[0], v = e.k.slice(t.length + 1); return !eq[t] || worth({ ...eq, [t]: v }) > worth(eq) + 0.5; };
export const isTop = (e) => (info(e).q || 0) >= 2; // 특수 등급 이상
