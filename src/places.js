// 방과 장소 이름: 건물 이름 + 방 이름. 작전마다 방 순서(map.js 가 왼쪽 위부터 나눈 번호)대로 적는다
import { BLD, FARX } from './rpg.js';
const PLAN = {
  safehouse: ['안전가옥', '뒷방', '거실', '작업실', '주방', '복도', '응접실', '서재', '식당', '진입로'],
  terminal: ['화물 터미널', '화물 사무실', '접수처', '관리실', '대형 창고', '하역 대기실', '분류장', '하역장 앞'],
  ward: ['야간 병동', '일반 병실', '집중 치료실', '1인 병실', '간호사실', '처치실', '약제실', '중앙 복도', '회복실', '검사실', '수술 준비실', '병동 입구'],
  bunker: ['지휘 벙커', '통신실', '작전 회의실', '탄약고', '순환 복도', '보급 창고', '지휘실', '발전실', '막사', '장비 정비실', '지하 통로'],
  blackout: ['정전 구역', '자료실', '사무실', '회의실', '서버실', '중앙 로비', '임원실', '휴게실', '전산 제어실', '문서고', '비품 창고', '배전실', '건물 입구'],
  device: ['연구동', '시약실', '분석실', '무균 실험실', '장비실', '연구동 복도', '표본실', '냉장 보관실', '계측실', '배양실', '자료실', '기계실', '중앙 실험실', '격리실', '연구동 입구'],
};
export function nameRooms(G, id) { const P = PLAN[id]; if (P && P.length === G.rooms.length + 1) G.rooms.forEach((r, i) => { r.name = P[0]; r.sub = P[i + 1]; }); }
// [건물·구역, 방] : 화면에 띄울 이름
export function placeName(G, x, z) {
  const r = G.roomAt(x, z); if (!r) return null; if (!r.outdoor) return r.name ? [r.name, r.sub || ''] : null; if (!G.town) return null;
  let b = null, a = 1e9; for (const k in BLD) { const q = BLD[k]; if (!q.out || x < q.r[0] || x >= q.r[2] + 1 || z < q.r[1] || z >= q.r[3] + 1) continue; const s = (q.r[2] - q.r[0]) * (q.r[3] - q.r[1]); if (s < a) { a = s; b = q.n; } }
  const zone = x > FARX ? '항구 구역' : '도심'; return [zone, b || (x > FARX ? '부두길' : '거리')];
}
