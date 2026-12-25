// 이어지는 작전: 이번 작전에서 얻은 정보로 다음 작전을 준비하고, 다친 대원은 한 작전을 쉬어야 낫는다
const bare = (id) => id.replace('_h', '');
// 작전을 끝내면 밝혀지는 단서 → 다음 작전으로 이어진다
export const CLUES = {
  safehouse: ['화물은 3번 선석', '압수한 단말기에 같은 말이 되풀이된다. 놈들의 물건은 항구로 들어온다.', 'terminal'],
  terminal: ['수취인은 병원', '화물 장부의 받는 곳이 시립 병원이었다. 의약품 상자로 위장한 기폭 장치가 이미 나갔다.', 'ward'],
  ward: ['지하로 돌아간 남자', '구출한 의료진의 증언. 총상을 치료받은 간부가 지하 지휘소로 돌아갔다.', 'bunker'],
  bunker: ['수첩 속 송전 시각표', '지휘관의 수첩에 새벽 송전 시각이 적혀 있다. 다음 거점은 전기가 끊기면 눈이 먼다.', 'blackout'],
  blackout: ['사라진 표본', '서버 기록에 봉쇄된 도심의 연구 표본이 남아 있다. 누군가 일부러 봉쇄를 뚫었다.', 'outbreak'],
  outbreak: ['붉은 배선, 준비 끝', '탈출 중 무전기에 잡힌 교신. 폐쇄된 연구동에서 마지막 준비가 끝났다.', 'device'],
  device: ['끊긴 지휘망', '장치 세 개가 모두 멈췄고 조직의 연락망도 함께 끊겼다. 모두 들어갔고, 모두 나왔다.', null],
};
export const SUPPORT = [
  { k: 'recon', n: '적 배치도', d: '진입 전 적 위치가 지도에 표시된다', c: 2 },
  { k: 'kit', n: '추가 보급', d: '섬광탄 2 · 문 폭약 1 · 구급 키트 1', c: 1 },
  { k: 'inside', n: '내부 협조자', d: '잠긴 문이 열려 있고 제한 시간이 1분 늘어난다', c: 2 },
];
export const supportOf = (m) => (m.zombie ? SUPPORT.filter((s) => s.k === 'kit') : SUPPORT);
const MAX = 9;
export function camp(save) { const c = save.camp || (save.camp = {}); c.pts ??= 0; c.inj ??= {}; c.sel ??= { id: '', l: [] }; c.got ??= {}; return c; }
export const picked = (save, m) => { const c = camp(save); return c.sel.id === bare(m.id) ? c.sel.l.filter((k) => supportOf(m).some((s) => s.k === k)) : []; };
const cost = (l) => l.reduce((a, k) => a + SUPPORT.find((s) => s.k === k).c, 0);
export const pointsLeft = (save, m) => camp(save).pts - cost(picked(save, m));
export function toggleSupport(save, m, k) { // 고르기·빼기. 정보가 모자라면 false. 실제 차감은 작전을 완료했을 때
  const c = camp(save), l = picked(save, m), i = l.indexOf(k); if (i >= 0) l.splice(i, 1); else { if (pointsLeft(save, m) < SUPPORT.find((s) => s.k === k).c) return false; l.push(k); }
  c.sel = { id: bare(m.id), l }; return true;
}
export const injured = (save, i) => !!camp(save).inj[i];
export function treat(save, m, i) { const c = camp(save); if (!c.inj[i] || pointsLeft(save, m) < 1) return false; c.pts--; delete c.inj[i]; return true; }
// 이 작전으로 이어지는 단서 (앞 작전을 끝냈을 때만)
export function leadTo(save, m) { const id = Object.keys(CLUES).find((k) => CLUES[k][2] === bare(m.id)); return id && save.best[id] ? CLUES[id] : null; }
// 작전 결과 반영 → 보고 화면에 보여 줄 내용
export function campResult(save, m, res) {
  const c = camp(save), id = bare(m.id), st = res.stats, out = { gain: [], hurt: [], healed: [], used: [], clue: null, pts: c.pts };
  if (!res.win) return out; // 실패하면 고른 지원은 쓰지 않은 것으로 하고 부상도 남기지 않는다
  out.used = picked(save, m).map((k) => SUPPORT.find((s) => s.k === k).n); c.pts = Math.max(0, c.pts - cost(picked(save, m))); c.sel = { id: '', l: [] };
  const add = (n, w) => { if (n > 0) { out.gain.push([w, n]); c.pts = Math.min(MAX, c.pts + n); } };
  add(st.intel || 0, '증거물'); add(st.hvt ? 2 : 0, '핵심 인물 심문'); add((st.arrests || 0) >= 3 ? 1 : 0, '체포자 진술'); add(res.z ? 1 : 0, '무전 감청'); add(res.grade === 'S' ? 1 : 0, '완벽한 작전');
  const went = new Set(res.ops.map((o) => o.idx));
  for (const k of Object.keys(c.inj)) if (!went.has(+k) || +k === 0) { delete c.inj[k]; out.healed.push(+k); } // 한 작전을 쉬면 복귀 (팀 리더는 쉴 수 없으니 다음 작전 뒤에 낫는다)
  for (const o of res.ops) if (o.down) { c.inj[o.idx] = 1; out.hurt.push(o.idx); }
  out.healed = out.healed.filter((i) => !c.inj[i]); out.clue = CLUES[id] || null; out.fresh = !c.got[id]; c.got[id] = 1; out.pts = c.pts; return out;
}
