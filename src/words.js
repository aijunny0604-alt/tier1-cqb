// 문 줄, 명령판, 진행 줄, 대원 카드가 함께 쓰는 말. 이름은 실제 용어 그대로 두고, 뜻은 그 밑에 작은 글 한 줄로 알려 준다
export const CMD = {
  stack: ['스택업', '문 옆에 붙기'], open: ['오픈 & 클리어', '문 열고 진입'], bang: ['뱅 & 클리어', '섬광탄 던지고 진입'], breach: ['브리칭', '문 폭파하고 진입'], mirror: ['문 밑 미러', '안쪽 살펴보기'],
  rally: ['집결', '내 뒤로 모이기'], move: ['이동', '겨눈 곳 맡기'], hold: ['대기', '제자리에서 경계'], fire: ['사격 중지', '쏘는 적에게만 응사'], free: ['자유 교전', '보이는 적 사격'], tech: ['장비', '드론 · 정찰 로봇'],
};
export const MODE = { follow: '따라오는 중', hold: '대기', stack: '스택업', entry: '진입 중' }, DOWN = '쓰러짐';
// 대원 카드에 적는 상태
const ST = { '섹터 경계': '경계 중', '구역 경계': '경계 중', '대형 유지': '따라오는 중', 스택: '스택업', 소탕: '진입 중' };
export const stName = (s) => ST[s] || s;
// 무전: 목소리는 원래 글로 찾으므로(VO) 화면에 보이는 글만 바꾼다
const SAY = [[' (F: 소생)', ''], ['구역 경계 완료', '경계 위치 완료'], ['섹터 경계!', '사방 경계!'], ['도어 잠김.', '문이 잠겼다.']];
export const shown = (t) => SAY.reduce((s, [a, b]) => s.replace(a, b), t);
// 조사: 받침에 따라 이/가, (으)로
const last = (w) => { const c = w.charCodeAt(w.length - 1) - 0xac00; return c >= 0 && c < 11172 ? c % 28 : 0; };
export const ga = (w) => w + (last(w) ? '이' : '가'), ro = (w) => w + (last(w) && last(w) !== 8 ? '으로' : '로');
