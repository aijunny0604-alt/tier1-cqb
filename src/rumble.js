// 게임패드 진동: 연결된 패드가 있을 때만. 폭발은 강하게 한 번 치고 낮게 잦아든다. 설정에서 끌 수 있다
let on = +(localStorage.getItem('tier1cqb.pad') ?? 1), busy = 0; export const getRumble = () => on;
export function setRumble(v) { on = v; localStorage.setItem('tier1cqb.pad', String(v)); if (v) rumble(0.7, 0.5, 160); else each((a) => a.reset && a.reset()); }
const robot = /Headless/.test(navigator.userAgent); // 화면 없는 시험 브라우저는 진짜 패드를 울리지 않는다
function each(f) { if (robot || document.hidden) return 0; let L = []; try { L = navigator.getGamepads ? navigator.getGamepads() : []; } catch { return 0; } let n = 0; for (const g of L) { const a = g && g.connected !== false && g.vibrationActuator; if (!a) continue; n++; try { const r = f(a); if (r && r.catch) r.catch(() => {}); } catch { /* 진동을 모르는 패드 */ } } return n; }
// low 묵직한 모터, high 잔진동(0~1)
export function rumble(low, high, ms, wait = 0) { if (!on) return 0; const c = (v) => Math.max(0, Math.min(1, v)); return each((a) => a.playEffect && a.playEffect('dual-rumble', { startDelay: wait, duration: ms, strongMagnitude: c(low), weakMagnitude: c(high) })); }
export function rumbleBlast(a, delay) { if (!on || a < 0.06) return; busy = performance.now() + delay * 1000 + 460; const n = () => rumble(0.35 + 0.75 * a, 0.25 + 0.6 * a, 110 + 60 * Math.min(1, a)); setTimeout(() => { if (n()) setTimeout(() => rumble(0.42 * a, 0.16 * a, 260), 120 + 60 * Math.min(1, a)); }, delay * 1000); }
export function rumbleShot(j, big) { if (!on || performance.now() < busy) return; rumble(Math.min(0.55, 0.05 * j + (big ? 0.2 : 0)), Math.min(0.5, 0.06 * j + 0.08), big ? 90 : 45); } // 내가 쏠 때의 짧은 손맛
