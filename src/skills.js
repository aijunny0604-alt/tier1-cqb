// 역할별 기술: 레벨 3·6·10에 둘 중 하나를 고른다. 역할마다 따로 기억하고 은신처에서 언제든 바꿀 수 있다
export const SKLV = [3, 6, 10];
const S = (id, n, d, m) => ({ id, n, d, ...(m || {}) });
// rl 재장전 · sp 탄 퍼짐 · mv 이동 · rc 반응 · tk 받는 피해 · ar 방호 · mag 장탄 · ap 관통 / team: 분대 전원에게 적용
export const SKILLS = {
  '팀 리더': [[S('cow', '위압', '투항 요구 성공 확률 15% 증가, 외치는 거리 14m'), S('cmd', '전투 지휘', '분대 전원 재장전 12% 빠름', { team: { rl: 0.88 } })],
    [S('bangs', '섬광 보급', '팀이 던지는 섬광탄 2개 추가'), S('calm', '사격 통제', '분대 전원 탄 퍼짐 12% 감소', { team: { sp: 0.88 } })],
    [S('hold', '끝까지 함께', '리더가 쓰러졌을 때 응급 소생 1번 추가'), S('lead', '선봉', '리더가 받는 피해 18% 감소', { tk: 0.82 })]],
  '포인트맨': [[S('fast', '빠른 발', '이동 8% 빠름', { mv: 1.08 }), S('snap', '번개 조준', '적을 보고 쏘기까지 20% 빠름', { rc: 0.8 })],
    [S('ambush', '기습', '아직 눈치채지 못한 적에게 위력 35% 증가'), S('close', '근접전', '6m 안에서 위력 20% 증가')],
    [S('slip', '낮은 자세', '받는 피해 18% 감소', { tk: 0.82 }), S('quick', '빠른 탄창', '재장전 25% 빠름', { rl: 0.75 })]],
  '브리처': [[S('blast', '강한 장약', '문 폭파로 굳는 시간 5초에서 8초, 범위 9m'), S('plate', '두꺼운 판', '방호 +40', { ar: 40 })],
    [S('buck', '산탄 숙련', '산탄총 위력 20% 증가'), S('stun', '틈 파고들기', '기절한 적에게 위력 30% 증가')],
    [S('crush', '방탄 파쇄', '적 방탄판을 60% 더 깎음'), S('wall', '문 앞의 벽', '받는 피해 18% 감소', { tk: 0.82 })]],
  '메딕': [[S('hands', '빠른 손', '구급 키트 쓰는 시간 2.4초에서 1.5초'), S('band', '넉넉한 붕대', '구급 키트 회복 +40')],
    [S('regen', '야전 회복', '교전이 멎으면 체력이 끝까지, 두 배 빠르게 회복'), S('wake', '완전 소생', '일으킨 대원의 체력이 가득 참')],
    [S('again', '두 번째 기회', '리더가 쓰러졌을 때 응급 소생 1번 추가'), S('dose', '진통 처방', '진통제 지속 시간 8초에서 16초')]],
  '지정사수': [[S('eye', '매의 눈', '감염자를 알아채는 거리 16m에서 22m'), S('breath', '침착한 호흡', '탄 퍼짐 20% 감소', { sp: 0.8 })],
    [S('long', '원거리 사격', '10m 밖의 적에게 위력 25% 증가'), S('pierce', '철갑 다루기', '방탄판을 뚫는 힘 증가', { ap: 0.3 })],
    [S('next', '다음 표적', '적을 보고 쏘기까지 25% 빠름', { rc: 0.75 }), S('big', '거물 사냥', '중장갑과 거구에게 위력 40% 증가')]],
  '드론병': [[S('dbat', '예비 전지', '드론 · 로봇 · 방해총 배터리 30% 오래'), S('dhush', '저소음 날개', '내 드론과 로봇 소리가 들리는 거리 35% 감소')],
    [S('dearly', '밝은 귀', '적 드론 소리를 40% 더 멀리서 알아챔'), S('djam', '강한 전파', '방해총과 벽 투시 레이더가 40% 빠름')],
    [S('dmark', '또렷한 표시', '드론이 찾은 적이 10초 동안 보임'), S('dhard', '튼튼한 기체', '내 드론과 로봇이 받는 피해 40% 감소')]],
  '지원사수': [[S('belt', '깊은 탄통', '장탄 40% 증가', { mag: 1.4 }), S('brace', '견고한 자세', '탄 퍼짐 15% 감소', { sp: 0.85 })],
    [S('supp', '제압 사격', '맞은 무장 인원이 가끔 0.6초 굳음'), S('barrel', '숙련된 교체', '재장전 25% 빠름', { rl: 0.75 })],
    [S('mow', '무리 청소', '감염자에게 위력 25% 증가'), S('stand', '버티기', '받는 피해 20% 감소', { tk: 0.8 })]],
};
const rowOf = (o) => SKILLS[o.role] || SKILLS['포인트맨'];
const picks = (o) => (o.sk && o.sk[o.role]) || [];
// 지금 켜진 기술 목록
export const skillsOf = (o) => rowOf(o).map((r, i) => (o.lvl >= SKLV[i] ? r.find((s) => s.id === picks(o)[i]) : null)).filter(Boolean);
export const freePicks = (o) => SKLV.filter((lv, i) => o.lvl >= lv && !rowOf(o)[i].some((s) => s.id === picks(o)[i])).length;
export function pickSkill(o, i, id) { if (o.lvl < SKLV[i] || !rowOf(o)[i].some((s) => s.id === id)) return false; o.sk = o.sk || {}; const L = (o.sk[o.role] = (o.sk[o.role] || []).slice()); while (L.length < i) L.push(null); L[i] = id; return true; }
export const skillRows = (o) => rowOf(o).map((r, i) => ({ lv: SKLV[i], open: o.lvl >= SKLV[i], cur: r.some((s) => s.id === picks(o)[i]) ? picks(o)[i] : null, opts: r }));
export const skillSig = (save, oi) => JSON.stringify([skillsOf(save.ops[oi]).map((s) => s.id), skillsOf(save.ops[0]).map((s) => s.id)]);
// 능력치에 곱할 값: 내 기술 + 리더의 분대 기술
export function skillMul(save, oi) {
  const m = { rl: 1, sp: 1, mv: 1, rc: 1, tk: 1, ar: 0, mag: 1, ap: 0, has: {} }, mix = (s) => { for (const k of ['rl', 'sp', 'mv', 'rc', 'tk', 'mag']) if (s[k]) m[k] *= s[k]; m.ar += s.ar || 0; m.ap += s.ap || 0; };
  for (const s of skillsOf(save.ops[oi])) { m.has[s.id] = 1; mix(s); } for (const s of skillsOf(save.ops[0])) if (s.team) mix(s.team); return m;
}
// 쏜 사람의 기술에 따른 위력 배율. e 는 맞은 적
export function skillHit(u, e) {
  const h = u && u.sk; if (!h) return 1; const d = Math.hypot(u.x - e.x, u.z - e.z); let k = 1;
  if (h.ambush && e.state === 'idle') k *= 1.35; if (h.close && d < 6) k *= 1.2; if (h.buck && u.w && u.w.pellets) k *= 1.2; if (h.stun && e.stun > 0) k *= 1.3;
  if (h.long && d > 10) k *= 1.25; if (h.big && (e.heavy || e.boss || e.kind === 'big')) k *= 1.4; if (h.mow && e.zed) k *= 1.25; return k;
}
