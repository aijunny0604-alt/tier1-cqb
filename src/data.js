// 장비·임무·세이브 데이터
import { TOWN } from './town.js';
export const WEAPONS = {
  mk18: { name: 'MK18 CQBR', desc: '10.3인치 단축 소총 · 균형형', dmg: 38, rpm: 780, mag: 30, spread: 0.034, reload: 2.1, auto: true, range: 40, noise: 22 },
  hk416: { name: 'HK416 A5', desc: '11인치 가스피스톤 소총 · 고장 적고 정확', dmg: 41, rpm: 700, mag: 30, spread: 0.026, reload: 2.3, auto: true, range: 45, noise: 22 },
  mp7: { name: 'MP7A1 소음기', desc: 'PDW · 저소음, 연사↑ 위력↓', dmg: 25, rpm: 950, mag: 40, spread: 0.04, reload: 1.8, auto: true, range: 30, noise: 7 },
  m870: { name: 'M870 브리처', desc: '산탄총 · 근접 제압, 잠긴 문 파괴', dmg: 20, pellets: 8, rpm: 75, mag: 6, spread: 0.1, reload: 3.0, auto: false, range: 16, noise: 25, breach: true },
  marsl: { name: 'MARS-L 5.56', desc: '일체형 상부 14.5인치 소총 · 사거리·정확도↑', dmg: 43, rpm: 680, mag: 30, spread: 0.022, reload: 2.3, auto: true, range: 52, noise: 23 },
  mpx: { name: 'MPX-K 9mm', desc: '9mm 기관단총 · 가볍고 반동 적음', dmg: 27, rpm: 850, mag: 30, spread: 0.032, reload: 1.8, auto: true, range: 28, noise: 16 },
  m1014: { name: 'M1014', desc: '반자동 산탄총 · 연속 제압', dmg: 18, pellets: 8, rpm: 170, mag: 7, spread: 0.105, reload: 3.4, auto: false, range: 17, noise: 25, breach: true, semi: true },
  g19: { name: 'G19', desc: '보조 권총', dmg: 27, rpm: 420, mag: 17, spread: 0.04, reload: 1.4, auto: false, range: 25, noise: 18 },
  ak74m: { name: 'AK-74M', desc: '5.45mm 소총 · 큰 제퇴기로 반동이 곧고 순하다 · 조준경은 받침이 있어야 단다', dmg: 40, rpm: 650, mag: 30, spread: 0.027, reload: 2.5, auto: true, range: 47, noise: 24 },
  ak105: { name: 'AK-105', desc: '레일 덮개·접이 신축 개머리판의 짧은 신형 · 부품을 가장 많이 단다', dmg: 38, rpm: 680, mag: 30, spread: 0.031, reload: 2.4, auto: true, range: 41, noise: 24 },
  ak12: { name: 'AK-12', desc: '새 가스 구조 · 연속 사격에 총구가 가장 덜 들린다 · 무겁다', dmg: 40, rpm: 700, mag: 30, spread: 0.024, reload: 2.5, auto: true, range: 48, noise: 23 },
  aksu: { name: 'AKS-74U', desc: '손바닥만 한 총열의 근접전 총 · 빠르지만 멀리는 약하고 시끄럽다', dmg: 34, rpm: 735, mag: 30, spread: 0.044, reload: 2.2, auto: true, range: 29, noise: 26 },
  ak: { name: 'AKM', dmg: 24, rpm: 600, mag: 30, spread: 0.045, reload: 2.6, auto: true, range: 35, noise: 22 },
  uzi: { name: 'SMG', dmg: 15, rpm: 820, mag: 32, spread: 0.07, reload: 2.2, auto: true, range: 22, noise: 20 },
};
for (const k in WEAPONS) WEAPONS[k].id = k;
export const PRIMARIES = ['mk18', 'hk416', 'marsl', 'mpx', 'mp7', 'm870', 'm1014', 'aksu', 'ak74m', 'ak105', 'ak12'];
export const UNLOCK = { hk416: 2, marsl: 4, mpx: 2, m870: 2, m1014: 5, aksu: 2, ak74m: 3, ak105: 5, ak12: 6, heavy: 2 }; // 대원 레벨 해금 (현재 장착 중인 장비는 유지)
export const ARMORS = {
  light: { name: '경량 플레이트 캐리어', desc: '방호 100 · 이동 100%', armor: 100, speed: 1.0 },
  heavy: { name: '레벨IV 중장갑', desc: '방호 170 · 이동 90%', armor: 170, speed: 0.9 },
};
export const ROLE_PERK = {
  '드론병': '드론·로봇·방해총 배터리 +25%',
  '팀 리더': '투항 권고 성공률 +10%',
  '포인트맨': '반응 속도 +20%',
  '브리처': '브리칭 차지 +1',
  '메딕': '구급 키트 +1 · 전투 후 회복·소생 체력↑',
  '지정사수': '사거리 +35% · 위력 +15% · 분산 -25%',
  '지원사수': '장탄수 +60% · 예비 탄창 +3 · 재장전 15% 느림',
};
// 첨단 장비: 이름·값·수치는 여기 한 곳에서만 정한다. s 고르기 칸 설명, b 상점 설명, sp 최고 속도, slow 실내 속도, bat 배터리(초), see 알아보는 거리, noise 들리는 거리, hp 몇 발에 떨어지나, cap 가지고 다닐 수 있는 수
export const TECH = {
  scout: { n: '정찰 드론 솔새', s: '띄워서 살피기', b: '최대 1대 · 지붕 위와 창 너머 보기', d: '지붕 위와 창 너머를 살핀다 · 본 적을 잠시 표시 · 소리가 나서 총에 맞을 수 있다 · 최대 1대', v: 650, w: 1.1, cap: 1, bat: 45, range: 46, sp: 8, slow: 2.6, top: 11, see: 24, noise: 13, hp: 3, fov: 66, pit: [-1.45, 0.35] },
  rover: { n: '정찰 로봇 굴렁쇠', s: '방 안에 던지기', b: '최대 2대 · 던져 넣는 바퀴 카메라', d: '문틈으로 던져 넣는 바퀴 달린 카메라 · 조용하다 · 볼일이 끝나면 스스로 돌아온다 · 최대 2대', v: 380, w: 0.8, cap: 2, bat: 90, range: 30, sp: 2.6, slow: 2.6, see: 13, noise: 3, hp: 3, fov: 74, pit: [-0.25, 0.6] },
  fpv: { n: '자폭 드론 땅벌', s: '날려서 부딪히기', b: '최대 2대 · 차량·진지·잠긴 문 파괴', d: '직접 몰아 부딪힌다 · 차량 · 진지 · 잠긴 문을 부순다 · 한 번 쓰면 사라진다 · 최대 2대', v: 420, w: 1.2, cap: 2, bat: 32, range: 62, sp: 14, slow: 5, top: 14, see: 22, noise: 19, hp: 2, fov: 88, pit: [-1.3, 1.1], blast: 4.4, dmg: 280, arm: 4 },
  dog: { n: '네발 로봇 삽사리', s: '앞장세우기', b: '최대 1대 · 방탄판 · 섬광 발사기 · 문 여는 팔', d: '앞장서서 문으로 들어가 시선을 끌고 엄폐물이 된다 · 방탄판 · 섬광 발사기 · 문 여는 팔 가운데 하나를 단다 · 최대 1대', v: 1400, w: 3, cap: 1, bat: 260, range: 42, sp: 2.1, run: 3.5, slow: 2.1, see: 18, noise: 5, hp: 300, sh: 1100, fov: 74, pit: [-0.7, 0.6], gnd: 1, bot: 1, fix: [320, 'tool'] },
  ugv: { n: '무장 로봇 불곰', s: '원격 사격', b: '최대 1대 · 확인한 표적만 원격 사격', d: '느리지만 튼튼한 원격 기관총 · 사선에 투항자 · 시민 · 인질 · 아군이 있으면 쏘지 않는다 · 최대 1대', v: 4200, w: 4, cap: 1, bat: 240, range: 46, sp: 1.35, run: 1.6, slow: 1.35, see: 24, noise: 10, hp: 900, sh: 0, fov: 66, pit: [-0.5, 0.45], gnd: 1, bot: 1, ammo: 60, lv: 9, fix: [900, 'chip'] },
};
TECH.jam = { n: '전파 방해총 먹구름', s: '드론 떨어뜨리기', b: '최대 1정 · 겨누면 드론이 내려앉는다', d: '손에 들고 드론을 겨누면 1초쯤 뒤 통제를 잃고 내려앉는다 · 내 드론도 떨어진다 · 사람에게는 소용없다 · 최대 1정', v: 1200, w: 2.2, cap: 1, bat: 26, range: 24, cone: 0.21, lv: 5, hand: 1 };
TECH.radar = { n: '벽 투시 레이더 거미줄', s: '벽 너머 재기', b: '최대 1대 · 벽 너머 사람을 점과 거리로', d: '벽이나 닫힌 문에 붙어 3초쯤 재면 너머에 있는 사람을 거친 점과 거리로 보여 준다 · 적인지 시민인지는 알 수 없다 · 최대 1대', v: 1600, w: 1.4, cap: 1, bat: 20, range: 9, sec: 2.7, hold: 4.5, lv: 6, hand: 1 };
TECH.rover.gnd = 1; TECH.mark = 6; // 찾아낸 것이 화면과 지도에 남는 시간(초)
export const TECHK = ['scout', 'rover', 'fpv', 'dog', 'ugv'];
export const HANDK = ['jam', 'radar']; // 손에 드는 장비
export const TECH_KIT = { room: { scout: 1, rover: 1, fpv: 1, dog: 1, ugv: 1, jam: 1, radar: 1 }, zombie: { scout: 1, rover: 1, fpv: 2, dog: 1, ugv: 1, jam: 1, radar: 1 }, world: {} }; // 도시 밖 작전은 작전마다 지급
export const ROLES = ['포인트맨', '브리처', '메딕', '지정사수', '지원사수', '드론병']; // 팀 리더는 1번 대원 고정
export function roleGun(w, role) { // 포지션이 총에 주는 보정 (applyMods 가 돌려준 사본을 고친다)
  if (role === '지정사수') { w.range *= 1.35; w.dmg = Math.round(w.dmg * 1.15); w.spread *= 0.75; } else if (role === '지원사수') { w.mag = Math.round(w.mag * 1.6); w.reload *= 1.15; } return w;
}
// 작전별 투입 인원: [권장, 최대]
export const SQ = { safehouse: [4, 5], outbreak: [6, 8], field: [4, 4] };
const sqBase = (m) => m.id.replace(/_h$/, ''), byArea = (m) => { const a = m.rows.length * m.rows[0].length; return a < 750 ? [4, 5] : [4, 6]; };
export const squadLimit = (m) => SQ[sqBase(m)] || byArea(m);
export function squadOf(save, m) { // 투입 대원 번호 목록 (0번=팀 리더는 항상 포함)
  const [rec, max] = squadLimit(m), s = (save.sq || {})[sqBase(m)], l = (Array.isArray(s) ? s : save.ops.map((_, i) => i).slice(0, rec)).filter((i) => save.ops[i]); return [...new Set([0, ...l])].sort((a, b) => a - b).slice(0, max);
}
export function squadToggle(save, m, i) { // 넣기·빼기. 정원이 찼으면 false
  const l = squadOf(save, m); if (i === 0) return false; const k = l.indexOf(i); if (k >= 0) l.splice(k, 1); else if (l.length >= squadLimit(m)[1]) return false; else l.push(i); (save.sq = save.sq || {})[sqBase(m)] = l; return true;
}

export const MISSIONS = [
  {
    id: 'safehouse', diff: 0.8, name: '작전 01 — 안전가옥 급습', brief: '무장 조직의 안전가옥. 인질 2명 확보, 적대 세력 무력화 또는 체포.',
    rows: [
      '##################################',
      '#......#.......#........#........#',
      '#..E...#....c..#..E.....#...E....#',
      '#......#.......#........L......H.#',
      '#...c..#..E....#.....cc.#........#',
      '#......#.......#...E....#.cc..E..#',
      '###D######D########D#########D####',
      '#................................#',
      '#...........E....................#',
      '#####D#########D###########D######',
      '#.........#..........#...........#',
      '#..E......#..........#..cc.....E.#',
      '#.........D....E.....#...........#',
      '#....cc...#..........D.....H.....#',
      '#......E..#...c......#..E........#',
      '#.........#..........#...........#',
      '###############D##################',
      '#................................#',
      '#..............P.................#',
      '##################################',
    ],
  },
  {
    id: 'terminal', extra: ['intel'], diff: 0.92, name: '작전 02 — 화물 터미널', brief: '창고와 사무동. 개활 구역이 넓다. 엄폐물을 활용하고 사무동의 인질을 확보하라. 조직의 장부가 든 증거물 가방 2개를 회수하면 가산점.',
    rows: [
      '##############################',
      '#........#.........#.........#',
      '#..E.....#....E....#..H...E..#',
      '#........D.........L.........#',
      '#....c...#..cc.....#....E....#',
      '#........#.........#.........#',
      '####D#########D#########D#####',
      '#............................#',
      '#..cc.....E.......cc......E..#',
      '#..cc.............cc.........#',
      '#.......cc.............cc....#',
      '#...E...cc......E......cc....#',
      '#............................#',
      '######D###########D###########',
      '#...........#................#',
      '#..E........#......E.....H...#',
      '#...........D................#',
      '#........c..#....cc..........#',
      '######D#######################',
      '#............................#',
      '#.....P......................#',
      '##############################',
    ],
  },
  {
    id: 'ward', extra: ['hvt', 'intel'], name: '작전 03 — 야간 병동', brief: '점거된 병동. 긴 중앙 복도 양쪽으로 병실이 이어진다. 잠긴 처치실은 중장갑 경비가 지킨다. 인질과 적의 위치는 매번 다르다. 조직 간부(★)가 숨어 있다 — 사살하지 말고 생포하라.', diff: 1.15,
    rows: [
      '############################################',
      '#...................#......................#',
      '#.......E.......E...#.........E.......E..H.#',
      '#...................#......................#',
      '#####D#########D#########L##########D#######',
      '#.........#.........#.........#............#',
      '#.c.......#...E.....#..H......#...E....cc..#',
      '#..E...cc.#.c...cc..D....A.c..D............#',
      '#.........#......E..#.........#.........E..#',
      '#.........#.........#.........#............#',
      '#####D#########D#########L##########D#######',
      '#..........................................#',
      '#.......E.........................E........#',
      '#..........................................#',
      '######################D#####################',
      '#..............#.............#.............#',
      '#...cc.c..E....#..E......cc..#.....cEc.....#',
      '#...E..........D.............D...c......c..#',
      '#.Hc...........#..cc......E..#........c.E..#',
      '#..............#.............#.............#',
      '######################D#####################',
      '#..........................................#',
      '#.....................P....................#',
      '############################################',
    ],
  },
  {
    id: 'bunker', extra: ['bomb', 'hvt'], bombTime: 320, name: '작전 04 — 지휘 벙커', brief: '순환 복도가 중앙 지휘실을 둘러싼 지하 시설. 지휘실은 잠겨 있고 중장갑 병력이 지킨다. 차지를 아껴라. 교전이 시작되면 폭발물 타이머가 작동한다 — 찾아서 해체하라. 지휘관(★)은 생포.', diff: 1.12,
    rows: [
      '######################################',
      '#.................#..................#',
      '#....E........E...D.....E........E...#',
      '#.................#..................#',
      '############D#############D###########',
      '#.........#....E............#........#',
      '#.........#...........E.....#........#',
      '#...E.....#..#############..#..cE....#',
      '#.........D..#...........#..D........#',
      '#...cc....#..#.....H.....#.E#...c....#',
      '#......E..#E.D...A.......D..#..A.....#',
      '#...cc....#..#.......A...#..#...cc.H.#',
      '#.........#..#........H..#..#........#',
      '###########..#...........#..##########',
      '#.........#..######L######..#........#',
      '#.....cc..D.................D......c.#',
      '#.c.E.....#.................#...E....#',
      '#......c..#########L#########....cc..#',
      '#.........#.................#........#',
      '#....c....D...E..........c..D........#',
      '#......E..#....cc......cE...#.....E..#',
      '#.........#.................#........#',
      '###################D##################',
      '#....................................#',
      '#..................P.................#',
      '######################################',
    ],
  },
  {
    id: 'blackout', night: true, open: true, extra: ['intel'], diff: 0.95, name: '작전 05 — 정전 작전', brief: '전력을 끊고 새벽에 들어간다. 적은 앞이 보이지 않고, 우리는 투시경과 IR 레이저로 본다. 백색 라이트를 켜거나 총을 쏘면 위치가 드러난다. N 키로 투시경을 올리고 내린다.',
    rows: [
      '######################################',
      '#.......#..........#........#........#',
      '#..E....#..c....E..#..H.....#...E....#',
      '#.......#..c.......#.....c..#..cc....#',
      '#....c..D..........#..E.....L........#',
      '#.......#......E...#........#.....E..#',
      '###D########D#########D#########D#####',
      '#....................................#',
      '#.........E..............E...........#',
      '#####D########..........########D#####',
      '#..........##.....cc.....##..........#',
      '#..E...c...##..A......E..##...cc..E..#',
      '#......c...D......cc......D..........#',
      '#..........##............##....H.....#',
      '#...E......######L#########......E...#',
      '#..........#...........#...c.........#',
      '#..........D....E......D.............#',
      '######D#####...cc......######D########',
      '#..........#...........#.............#',
      '#...cc.....#####D#######....E..c.....#',
      '#.......E..#...........#.............#',
      '######D##################D############',
      '#....................................#',
      '#..................P.................#',
      '######################################',
    ],
  },
];

MISSIONS.push({ id: 'outbreak', zombie: true, open: true, rows: TOWN.oldRows, name: '작전 06 — 도시 탈출', brief: '감염이 번진 도심에 고립됐다. 연료통·발전기·무전기를 어떤 순서로든 모아 경찰서 옆 장갑 밴을 살려라. 시동을 거는 60초를 버티면 탈출한다. 총소리는 무리를 부른다 — 마음껏 쏴라.' });

MISSIONS.push({ id: 'device', open: true, extra: ['bomb'], bombs: 3, bombTime: 420, diff: 0.95, name: '작전 07 — 붉은 배선', brief: '폐쇄된 연구동에 폭발물 3개가 설치됐다. 시계는 하나, 이미 돌고 있다. 방을 확보하고 장치 앞에서 직접 해체하라. 덮개를 열고, 테스터로 전선을 가려내고, 전원선부터 자른다. 해체하는 동안 주변은 분대가 지킨다.', rows: [
  '########################################',
  '#........#............#...........#....#',
  '#..E.....#...c....E...D....cc.....#.E..#',
  '#........D............#...........D....#',
  '#...cc...#......cc....#...E.......#..c.#',
  '#........#............#...........#....#',
  '####D########L##########D##########D####',
  '#......................................#',
  '#....E...........cc..............E.....#',
  '###D#######D##........##D########D######',
  '#.......#.....#......#.......#.........#',
  '#..c....#..E..#..A...#...E...#....E....#',
  '#.......D.....D......D.......D.........#',
  '#..E....#.....#......#..cc...#..c...c..#',
  '#.......#..cc.#......#.......#.........#',
  '#####D#######L###D######D#########D#####',
  '#..........#..............#............#',
  '#...cc.....D......cc......D.....E...H..#',
  '#......E...#..............#............#',
  '#..........#....E.....E...#......cc....#',
  '######D##########D##############D#######',
  '#......................................#',
  '#.................P....................#',
  '########################################',
] });

const KEY = 'tier1cqb.save.v1';
import { campResult } from './camp.js';
export const defaultSave = () => ({
  ops: [
    { call: '알파-1', name: '강도현', role: '팀 리더', lvl: 1, xp: 0, sp: 1, aim: 1, react: 1, vit: 1, weapon: 'mk18', armor: 'light', kills: 0 },
    { call: '알파-2', name: '윤서준', role: '포인트맨', lvl: 1, xp: 0, sp: 1, aim: 1, react: 1, vit: 1, weapon: 'mp7', armor: 'light', kills: 0 },
    { call: '알파-3', name: '박태호', role: '브리처', lvl: 1, xp: 0, sp: 1, aim: 1, react: 1, vit: 1, weapon: 'm870', armor: 'heavy', kills: 0 },
    { call: '알파-4', name: '이진우', role: '메딕', lvl: 1, xp: 0, sp: 1, aim: 1, react: 1, vit: 1, weapon: 'hk416', armor: 'light', kills: 0 },
    { call: '알파-5', name: '최민석', role: '지정사수', lvl: 1, xp: 0, sp: 1, aim: 1, react: 1, vit: 1, weapon: 'hk416', armor: 'light', kills: 0 },
    { call: '알파-6', name: '한지훈', role: '지원사수', lvl: 1, xp: 0, sp: 1, aim: 1, react: 1, vit: 1, weapon: 'mk18', armor: 'heavy', kills: 0 },
    { call: '알파-7', name: '서민재', role: '포인트맨', lvl: 1, xp: 0, sp: 1, aim: 1, react: 1, vit: 1, weapon: 'mp7', armor: 'light', kills: 0 },
    { call: '알파-8', name: '문태윤', role: '브리처', lvl: 1, xp: 0, sp: 1, aim: 1, react: 1, vit: 1, weapon: 'm870', armor: 'heavy', kills: 0 },
  ],
  best: {},
});
// 저장: 본 저장 하나 + 직전 접속 때의 예비 하나. 본 저장이 깨지면 예비로 잇고, 깨진 원본은 따로 남긴다
const BAK = KEY + '.bak', BAD = KEY + '.bad';
export const saveState = { from: 'new', err: 0, onErr: null };
const okSave = (s) => s && Array.isArray(s.ops) && s.ops.length >= 4 && s.ops.every((o) => o && o.lvl > 0);
function readSave(k) { try { const raw = localStorage.getItem(k); if (!raw) return null; try { const s = JSON.parse(raw); return okSave(s) ? { s, raw } : { raw }; } catch (e) { return { raw }; } } catch (e) { return null; } }
const put = (k, v) => { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } };
export function loadSave() {
  const a = readSave(KEY); let s = a && a.s;
  if (s) { saveState.from = 'main'; put(BAK, a.raw); }
  else { if (a) put(BAD, a.raw); const b = readSave(BAK); if (b && b.s) { s = b.s; saveState.from = 'bak'; } else if (a) saveState.from = 'lost'; }
  if (!s) return defaultSave();
  // 레이저가 기본 장착으로 바뀌기 전 저장본
  if (!s.lz) { s.lz = 1; for (const o of s.ops) for (const m of Object.values(o.mods || {})) if (m.laser === 'none') delete m.laser; }
  // 예비 대원이 없던 저장본: 현재 분대 평균 레벨로 합류
  const L = Math.max(1, Math.round(s.ops.reduce((n, o) => n + o.lvl, 0) / s.ops.length)); for (const o of defaultSave().ops.slice(s.ops.length)) s.ops.push({ ...o, lvl: L, sp: L });
  return s;
}
export const resetSave = () => { for (const k of [KEY, BAK, BAD]) localStorage.removeItem(k); };
export const saveGame = (s) => { const ok = put(KEY, JSON.stringify(s)); if (!ok && !saveState.err++ && saveState.onErr) saveState.onErr(); return ok; };
export const xpNeed = (lvl) => 150 + lvl * 100;

// 임무 결과 → 경험치·레벨 반영
export function applyResult(save, mission, res) {
  const rep = res.ops.map((r) => {
    const o = save.ops[r.idx];
    const gain = Math.round(Math.max(20, Math.round(res.score * (res.win ? 0.25 : 0.08) * (res.z ? 0.4 : 1)) + r.kills * (res.z ? 1.5 : 15) + r.arrests * 30) * (mission.hard ? 1.5 : 1));
    o.xp += gain; o.kills += r.kills;
    let ups = 0;
    while (o.xp >= xpNeed(o.lvl)) { o.xp -= xpNeed(o.lvl); o.lvl++; o.sp++; ups++; }
    return { gain, ups };
  });
  if (res.win) {
    const order = 'CBAS', cur = save.best[mission.id];
    if (!cur || order.indexOf(res.grade) > order.indexOf(cur)) save.best[mission.id] = res.grade;
  }
  rep.camp = campResult(save, mission, res);
  return rep;
}
