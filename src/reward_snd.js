// 의뢰 완료 소리: 직접 합성한 북·종·현(assets/audio/rw/)에 이미 있는 줍기 소리를 얇게 겹친다. 창 하나마다 음량 마디를 하나 두어 한꺼번에 줄이고 지운다
import { core, loadSounds } from './audio.js';
const N = ['main', 'side', 'step', 'level', 'tier', 'it-0', 'it-1', 'it-2', 'it-3', 'tick-1', 'tick-2', 'tick-3', 'out'];
let asked = false; export function loadRw() { if (asked) return; asked = true; loadSounds(N.map((n) => ({ name: 'rw:' + n, url: `${import.meta.env.BASE_URL}assets/audio/rw/${n}.ogg` }))); }
// 총소리보다 작게 맞춘 크기(재어서 정함)
const V = { main: 0.54, side: 0.43, step: 0.32, level: 0.42, tier: 0.52, 'it-0': 0.24, 'it-1': 0.27, 'it-2': 0.33, 'it-3': 0.4, 'tick-1': 0.2, 'tick-2': 0.2, 'tick-3': 0.2, out: 0.2 };
export function rwBus() {
  let g = null, k = 1, now = 1; const live = new Set();
  const net = () => { if (!core.ready() || core.held() || !core.master) return null; if (!g) { g = core.ctx().createGain(); g.gain.value = now = want(); g.connect(core.master); } return g; }, want = () => k * (core.talking() ? 0.42 : 1);
  const play = (n, v = 1, r = 1) => { const d = net(); if (!d || !core.buf[n]) return; const s = core.play(n, v, r, { dest: d, rev: 0, exact: 1 }); if (s) { live.add(s); s.onended = () => live.delete(s); } };
  return {
    play: (n, v = 1, r = 1) => play('rw:' + n, v * V[n], r), old: (n, v, r) => play(n, v, r), // old: 이미 있는 줍기 소리
    level(x) { k = x; }, tick() { const w = want(); if (g && w !== now) { now = w; g.gain.setTargetAtTime(w, core.ctx().currentTime, 0.05); } }, // 무전이 나오면 비켜 준다
    stop(f = 0.06) { if (!g) return; const c = core.ctx(), o = g; g = null; o.gain.setTargetAtTime(0, c.currentTime, f / 3); setTimeout(() => { for (const s of live) try { s.stop(); } catch (e) { /* */ } live.clear(); o.disconnect(); }, f * 1000 + 40); },
  };
}
