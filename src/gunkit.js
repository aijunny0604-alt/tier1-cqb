// 총 계열별 부품 묶음: 새 AK 네 자루의 기준점, 부품이 놓이는 자리, 새 부품의 이름·장단점·값·무게·반동. 규격(계열)이 다른 부품은 서로 끼울 수 없다
// 좌표: x=총구, y=위, z=오른쪽, 미터. AK 네 자루와 AK 부품은 모두 같은 좌표계(총열 높이 0.107, 방아쇠 0.055)라 자리 계산 없이 서로 바뀐다
export const FAM = { mk18: 'ar', hk416: 'ar', marsl: 'ar', mpx: 'mpx', mp7: 'mp7', m870: 'sg', m1014: 'sg', g19: 'pi', ak74m: 'ak', ak105: 'ak', ak12: 'ak', aksu: 'ak' };
export const isAk = (wid) => FAM[wid] === 'ak';
const AK = ['ak'], AR = ['ar'], PI = ['pi'], SG = ['sg'], LONG = ['ar', 'mpx', 'mp7', 'sg', 'ak'];

export const KIT_FILES = ['ak74m', 'ak105', 'ak12', 'aksu', 'akup', 'bake', 'okp', 'rus', 'micro', 'uh', 'prism', 'spec', 'rmr', 'dlaser', 'lz2', 'lt2', 'x300', 'sbal', 'brk3', 'cage', 'comp3', 'slit', 'fhr', 'bst', 'salvo', 'tir', 'ins', 'brch', 'rvg', 'afg', 'fgr', 'stop', 'gtac', 'pgs', 'stanag', 'mag20', 'drumar', 'q60', 'drumak', 'ctr', 'm4s', 'pdw', 'ktri', 'hgl', 'hgslim', 'hgvent', 'hgpoly', 'ksm', 'sgr', 'sgc', 'krail', 'sad', 'sadh', 'sadb', 'gext', 'therm'];

// th=소염기를 뺀 총열 끝, bl=[a,b] 맨 총열 구간(길이 교체 때 이 구간만 늘고 준다), cr=윗덮개 위 레일 높이, std=순정 부품이 나오는 총 묶음
export const KHOST = {
  ak74m: { fam: 'ak', f: 'ak74m', o: [0, 0], rail: 0.148, bore: 0.107, rx: [-0.02, 0.185], hx: [0.218, 0.390], hb: 0.07, hw: 0.022, mz: 0.655, th: 0.578, g: [0, 0], s: [0, 0], mg: [0.13, 0.095], std: { hg: 'kpol', stock: 'k74s', pgrip: 'kg74', mag: 'kpoly', cover: 'smooth', muzzle: 'ak74m' } },
  ak105: { fam: 'ak', f: 'ak105', o: [0, 0], rail: 0.155, bore: 0.107, rx: [-0.02, 0.185], hx: [0.221, 0.377], hb: 0.081, hw: 0.021, mz: 0.528, th: 0.469, g: [0, 0], s: [0, 0], mg: [0.13, 0.095], std: { hg: 'kr1', stock: 'ktel', pgrip: 'kgtx', mag: 'kpoly', cover: 'crail', muzzle: 'ak105' } },
  ak12: { fam: 'ak', f: 'ak12', o: [0, 0], rail: 0.148, bore: 0.107, rx: [-0.02, 0.195], hx: [0.232, 0.393], hb: 0.078, hw: 0.02, mz: 0.677, th: 0.592, g: [0, 0], s: [0, 0], mg: [0.13, 0.08], std: { hg: 'k12h', stock: 'ktac', pgrip: 'kg12', mag: 'k12m', cover: 'c12', muzzle: 'ak12' } },
  aksu: { fam: 'ak', f: 'aksu', o: [0, 0], rail: 0.155, bore: 0.107, rx: [-0.01, 0.165], hx: [0.227, 0.358], hb: 0.078, hw: 0.025, mz: 0.442, th: 0.378, g: [0, 0], s: [0, 0], mg: [0.13, 0.095], std: { hg: 'ksuh', stock: 'kzh', pgrip: 'kgsu', mag: 'kpoly', cover: 'csu', muzzle: 'bst' } },
  g19: { fam: 'pi', rail: 0.0905, bore: 0.0745, rx: [-0.03, 0.02], hx: [0.05, 0.14], hb: 0.05, hw: 0.012, mz: 0.156, th: 0.163 },
};
export const BARREL = { mk18: { bl: [0.540, 0.546], th: 0.5495, hx: 0.192, all: 0.203, hg: 'ris', sx: -0.072, st: 'dd' }, hk416: { bl: [0.453, 0.462], th: 0.466, hx: 0.18, hg: 'quad' }, mpx: { bl: [0.318, 0.322], th: 0.334 }, marsl: { bl: [0.49, 0.57], th: 0.577 } }; // hx·sx=순정 덮개·개머리판에 딸린 조각이 시작되는 자리(다른 것으로 바꾸면 걷어 낸다) // 총열 길이·소염기 분리 자리
export const BRL = { short: -0.07, long: 0.09 };

// 부품 → [파일, 조각, 그 부품 좌표의 기준점 x, y]
export const KHG = { kpol: ['ak74m', 'HG'], kr1: ['ak105', 'HG'], kr2: ['akup', 'HG'], kr3: ['hgl', 'BODY'], k12h: ['ak12', 'HG'], ksuh: ['aksu', 'HG'], slimr: ['hgslim', 'BODY'], vent: ['hgvent', 'BODY'], poly: ['hgpoly', 'BODY'] };
export const KGR = { kg74: ['ak74m', 'GRIP', 0, 0], kgtx: ['ak105', 'GRIP', 0, 0], kgup: ['akup', 'GRIP', 0, 0], kgsu: ['aksu', 'GRIP', 0, 0], kg12: ['ak12', 'GRIP', 0, 0], tac: ['gtac', 'BODY', 0.016, -0.031], thin: ['pgs', 'BODY', 0.025, -0.02] };
export const KADJ = { hk416: { g: { thin: [-0.005, 0] }, s: {}, m: {} }, marsl: { g: { thin: [0.004, 0.001] }, s: {}, m: {} }, ak74m: { g: { kg12: [0, 0.0145] }, s: {}, m: {} }, ak105: { g: { kg74: [0, 0.009], kg12: [0, 0.0165] }, s: { k74s: 0.007, ktac: 0.008, ktri: 0.002 }, m: { kpoly: [-0.002, 0.84], bake: [-0.002, 0.84], kdrum: [-0.005, 0.84], k12m: [0.004, 1] } }, aksu: { g: { kg74: [0, 0.009], kg12: [0, 0.0165] }, s: { k74s: 0.007, ktac: 0.01, ktri: 0.004 }, m: { k12m: [0.005, 1] } } }; // 총몸 뒤끝·밑면이 조금씩 달라 총마다 맞춘 자리
export const KST = { k74s: ['ak74m', 'STOCK', 0, 0], ktel: ['ak105', 'STOCK', 0, 0], kfix: ['akup', 'STOCK', 0, 0], kzh: ['aksu', 'STOCK', 0, 0], ktac: ['ak12', 'STOCK', 0, 0], ktri: ['ktri', 'BODY', 0, 0], ctr: ['ctr', 'BODY', 0.112, 0.0525], m4s: ['m4s', 'BODY', 0.118, 0.0515], pdw: ['pdw', 'BODY', 0.004, 0] };
export const KMG = { kpoly: ['ak74m', 'MAG', 0, 0], bake: ['bake', 'MAG', 0, 0], k12m: ['ak12', 'MAG', 0, 0], k60: ['q60', 'BODY', 0.137, 0.11], kdrum: ['drumak', 'BODY', 0, 0], stanag: ['stanag', 'BODY', null, 0.012], m20: ['mag20', 'BODY', -0.002, 0.018, [0.9, 1, 0.78]], drum: ['drumar', 'BODY', null, 0.012, [1, 1, 0.86]] };
export const KCV = { smooth: ['ak74m', 'COVER'], crail: ['ak105', 'COVER'], c12: ['ak12', 'COVER'], csu: ['aksu', 'COVER'] }, CRAIL = { crail: 0.1525, c12: 0.1475, csu: 0.1545 };
// 총구 장치 [파일, 조각, 총열 끝에서 앞으로 나온 길이, 배율]
export const KMZ = { ak74m: ['ak74m', 'MZ'], ak105: ['ak105', 'MZ'], ak12: ['ak12', 'MZ'], bst: ['bst', 'BODY', 0.066], cage: ['cage', 'BODY', 0.054], chm: ['comp3', 'BODY', 0.056], slit: ['slit', 'BODY', 0.054], fhr: ['fhr', 'BODY', 0.05], brk3: ['brk3', 'BODY', 0.066, 1.2], salvo: ['salvo', 'BODY', 0.188], kcan: ['akup', 'SUP', 0.2], kpbs: ['aksu', 'SUP', 0.262], tir: ['tir', 'BODY', 0.158], ins: ['ins', 'BODY', 0.163], brch: ['brch', 'BODY', 0.052] };
// 조준경 [파일, 앞뒤 자리(레일 가운데에서), 조준점 x·y, 배율]
export const KOP = { okp: ['okp', 0, 0.058, 0.04, 0.007], rus: ['rus', 0, 0.056, 0.053], micro: ['micro', 0.012, 0.02, 0.04], uh: ['uh', 0.012, 0.03, 0.04], prism: ['prism', 0], spec: ['spec', 0], therm: ['therm', 0] };
export const KGP = { kvert: ['akup', 'VG', 0.285, 0.0815, 0.06], rvg: ['rvg', 'BODY', 0, 0, 0.045], afg: ['afg', 'BODY', 0, 0, 0.026], barrel: ['fgr', 'BODY', 0, 0, 0.055], stop: ['stop', 'BODY', 0, 0, 0.016] };

// ───── 새 부품 목록: f=맞는 계열, w=맞는 총만, s=배수·가산(rpm 연사, dmg 위력) , v=값, m=무게(kg), r=총구 장치의 반동 [운동량, 무게, 들림, 관성], h=버티는 힘 ─────
const O = (id, name, d, im, f, v, s, e) => ({ id, name, d, im, f, v, s, ...e });
export const NEW = {
  optic: [
    O('okp', '열린 창 도트 K-1', '창틀이 얇아 주변이 잘 보임 · 튼튼 · 조금 길다', 'okp', LONG, 260, { spread: 0.93, aim: 1.045, mob: 0.995 }, { m: 0.32 }),
    O('rus', '통형 도트 K-7', '긴 몸통 · 중거리 안정 · 무겁다', 'rus', LONG, 340, { spread: 0.87, range: 1.1, aim: 0.97, mob: 0.985 }, { m: 0.48 }),
    O('micro', '마이크로 도트', '손가락만 한 크기 · 창이 작아 먼 표적은 불리', 'micro', LONG, 240, { spread: 0.95, aim: 1.06, range: 0.97 }, { m: 0.13 }),
    O('uh', '큰 창 홀로그래픽', '창이 넓어 두 눈 조준이 쉬움 · 멀리는 약함', 'uh', LONG, 380, { spread: 0.91, aim: 1.03, range: 0.97 }, { m: 0.31 }),
    O('prism', '3배 프리즘 조준경', '짧은 고정 배율 · 중거리', 'prism', LONG, 460, { spread: 0.84, range: 1.2, aim: 0.92, mob: 0.988 }, { m: 0.43 }),
    O('spec', '1-4배 전환 조준경', '손잡이로 배율 전환 · 근·중거리', 'spec', LONG, 640, { spread: 0.82, range: 1.24, aim: 0.9, mob: 0.978 }, { m: 0.6 }),
    O('therm', '열화상 조준경', '겨눈 쪽의 산 사람이 열로 밝게 보임 · 벽 너머는 안 보임 · 무겁다', 'therm', LONG, 980, { spread: 0.86, range: 1.12, aim: 0.88, mob: 0.978 }, { m: 0.6 }),
    O('rmr', '슬라이드 도트', '권총 슬라이드 위 작은 창', 'rmr', PI, 210, { spread: 0.88, aim: 1.05, mob: 0.995 }, { m: 0.04 })],
  muzzle: [
    O('cage', '갈래 소염기', '불꽃이 가장 작은 열린 뼈대형 · 반동은 그대로', 'cage', ['ar', 'ak'], 130, { flash: 0.45, noise: 1.04 }, { r: [1, 0.05, 0.98, 1] }),
    O('chm', '3구 제퇴기', '반동 크게↓ · 소음·불꽃 크게↑', 'comp3', ['ar', 'ak'], 210, { spread: 0.85, noise: 1.16, flash: 1.5 }, { r: [0.72, 0.11, 0.66, 1.05] }),
    O('slit', '홈 제퇴기', '반동↓ · 옆으로 뿜어 소음↑', 'slit', AR, 180, { spread: 0.89, noise: 1.11, flash: 1.3 }, { r: [0.78, 0.08, 0.74, 1.02] }),
    O('fhr', '홈 소염기', '불꽃↓ 반동 약간↓', 'fhr', AR, 120, { flash: 0.7, spread: 0.97, aim: 0.99 }, { r: [0.96, 0.07, 0.9, 1.02] }),
    O('brk3', '긴 3단 제퇴기', '들림을 가장 잘 누름 · 길고 시끄러움', 'brk3', AK, 260, { spread: 0.82, noise: 1.18, flash: 1.4, aim: 0.97 }, { r: [0.74, 0.14, 0.55, 1.12] }),
    O('bst', '나팔 소염기', '짧고 가볍다 · 불꽃↑', 'bst', AK, 90, { aim: 1.02, flash: 1.25, spread: 1.03 }, { r: [1, 0.02, 0.95, 0.95], no: ['aksu'] }),
    O('salvo', '각진 소음기', '가늠선 아래로 내려온 대형 소음기 · 가장 조용 · 무겁다', 'salvo', ['ar', 'mpx'], 680, { noise: 0.3, flash: 0.12, range: 0.92, mob: 0.955, aim: 0.89, sup: 1 }, { r: [0.92, 0.62, 0.92, 1.4] }),
    O('kcan', 'AK 소음기', '굵은 통형 · 소음·불꽃↓', 'kcan', AK, 480, { noise: 0.4, flash: 0.22, range: 0.95, mob: 0.973, aim: 0.93, sup: 1 }, { r: [0.94, 0.48, 0.93, 1.3] }),
    O('kpbs', '두 단 소음기', '크고 무겁지만 AK에서 가장 조용', 'kpbs', AK, 640, { noise: 0.31, flash: 0.12, range: 0.91, mob: 0.955, aim: 0.89, sup: 1 }, { r: [0.92, 0.66, 0.91, 1.45] }),
    O('tir', '9mm 소음기', '권총·기관단총용 · 가벼운 편', 'tir', ['mpx', 'pi'], 360, { noise: 0.42, flash: 0.2, range: 0.97, aim: 0.94, mob: 0.988, sup: 1 }, { r: [0.94, 0.26, 0.93, 1.25] }),
    O('ins', '무늬 소음기', '통이 굵어 더 조용 · 앞이 무겁다', 'ins', ['mpx', 'pi'], 440, { noise: 0.35, flash: 0.15, range: 0.94, aim: 0.91, mob: 0.98, sup: 1 }, { r: [0.93, 0.36, 0.92, 1.35] }),
    O('brch', '톱니 총구', '문에 바로 대고 쏘는 가스 구멍 · 탄이 넓게 퍼짐', 'brch', SG, 170, { spread: 1.06, aim: 1.02, noise: 1.05 }, { r: [0.9, 0.12, 0.85, 1.05] })],
  hg: [
    O('slimr', '긴 슬림 덮개', '얇고 길다 · 총을 멀리 잡음', 'hgslim', AR, 290, { aim: 1.05, spread: 0.98, mob: 0.995 }, { m: -0.05 }),
    O('vent', '구멍 경량관', '벌집 구멍으로 가장 가볍다 · 흔들림↑', 'hgvent', AR, 230, { mob: 1.015, aim: 1.03, spread: 1.03 }, { m: -0.16 }),
    O('poly', '폴리머 덮개', '뜨겁지 않고 가볍다 · 부착물이 덜 단단함', 'hgpoly', AR, 90, { mob: 1.01, spread: 1.02, reload: 0.95 }, { m: -0.18 }),
    O('kpol', '검은 폴리머 덮개', '가볍고 손이 편하다 · 레일은 짧은 것 하나', 'kpol', AK, 80, { mob: 1.01, spread: 1.02 }, { w: ['ak105'], m: -0.15 }),
    O('kr1', '레일 세트 · 짧은 형', '위아래 덮개 한 벌 · 4면 레일', 'kr1', AK, 260, { spread: 0.96, mob: 0.992 }, { w: ['ak74m'], m: 0.14 }),
    O('kr2', '레일 세트 · 빗살형', '빗살 구멍으로 열을 뺀다 · 조준 빠름', 'kr2', AK, 300, { spread: 0.98, aim: 1.03, mob: 0.996 }, { w: ['ak74m', 'ak105'], m: 0.06 }),
    O('kr3', '레일 세트 · 전방 연장형', '총열 앞까지 감싸는 긴 한 벌 · 가장 안정 · 무겁다', 'kr3', AK, 420, { spread: 0.91, aim: 0.98, mob: 0.98 }, { w: ['ak74m', 'ak105'], m: 0.3 })],
  cover: [
    O('std', '순정', '총에 원래 달린 윗덮개', 'cstd', null, 0),
    O('crail', '레일 윗덮개', '덮개 전체가 레일 · 조준경이 낮게 붙음', 'crail', AK, 220, { aim: 1.01, mob: 0.995 }, { w: ['ak74m'], m: 0.12 }),
    O('cside', '측면 조준경 받침', '총 왼쪽에 물리는 받침 · 덮개를 열어도 영점 유지 · 조준선이 높다', 'side', AK, 150, { spread: 0.98, aim: 0.98 }, { w: ['ak74m'], m: 0.2 })],
  grip: [
    O('kvert', '굵은 수직 손잡이', '장갑 낀 손에 맞는 굵기 · 반동↓ 조준은 느려짐', 'kvert', LONG, 130, { spread: 0.85, aim: 0.95 }, { m: 0.1, h: 1.24 }),
    O('rvg', '짧은 수직 손잡이', '손목이 편한 짧은 길이 · 몸놀림을 해치지 않음', 'rvg', LONG, 100, { spread: 0.93, aim: 1.01, mob: 1.006 }, { m: 0.06, h: 1.2 }),
    O('afg', '긴 경사 손잡이', '총열 가까이 감싸 쥠 · 좌우 흔들림↓', 'afg', LONG, 140, { spread: 0.91, aim: 1.03, mob: 0.994 }, { m: 0.09, h: 1.12 }),
    O('barrel', '둥근 손잡이', '몸 가까이 당겨 쥠 · 무겁다', 'fgr', LONG, 90, { spread: 0.84, aim: 0.97, mob: 0.985 }, { m: 0.16, h: 1.2 }),
    O('stop', '손 멈춤턱', '엄지로 감싸 쥘 때 손을 걸어 당긴다 · 가장 가볍고 재장전이 빠름', 'stop', LONG, 60, { aim: 1.04, spread: 0.98, mob: 1.01, reload: 0.97 }, { m: 0.03, h: 1.06 })],
  pgrip: [
    O('hk', '두꺼운 손잡이', '손을 꽉 채워 덜 미끄러짐', 'ghk', AR, 80, { spread: 0.96, aim: 0.995 }, { w: ['mk18', 'marsl'], h: 1.04 }),
    O('thin', '얇은 홈 손잡이', '작은 손에도 맞는 두께 · 총을 빨리 든다', 'pgs', AR, 70, { aim: 1.025, spread: 1.01 }, {}),
    O('tac', '전투 손잡이', '넓은 등판 · 연사 때 손목이 덜 꺾임', 'gtac', AR, 120, { spread: 0.935, aim: 0.98 }, { h: 1.06 }),
    O('kg74', '검은 폴리머 손잡이', '얇고 가볍다 · 장전손잡이로 손이 빨리 감', 'kg74', AK, 40, { reload: 0.95, spread: 1.01 }, { no: ['ak74m'] }),
    O('kgtx', '무늬 손잡이', '거친 무늬 · 장갑에 잘 붙음', 'kgtx', AK, 80, { spread: 0.97 }, { no: ['ak105'], h: 1.02 }),
    O('kgup', '굵은 손잡이', '손을 꽉 채움 · 반동 제어↑', 'kgup', AK, 120, { spread: 0.95, aim: 0.985 }, { h: 1.06 }),
    O('kgsu', '손가락 홈 손잡이', '홈에 손가락을 건다 · 조준↑', 'kgsu', AK, 110, { aim: 1.03, spread: 1.01 }, { no: ['aksu'], h: 1.03 }),
    O('kg12', '곧은 폴리머 손잡이', '세운 각도 · 몸에 붙여 들어 이동이 가볍다', 'kg12', AK, 90, { aim: 1.015, mob: 1.01 }, { no: ['ak12'] })],
  stock: [
    O('ctr', '잠금 신축 개머리판', '흔들림 없는 잠금 · 안정적인 대신 조준 약간↓', 'ctr', AR, 190, { spread: 0.95, mob: 1.005, aim: 0.985 }, { m: -0.03, h: 1.05 }),
    O('m4s', '6단 신축 개머리판', '표준형 · 값싸고 가볍다', 'm4s', AR, 80, { mob: 1.01, spread: 1.03 }, { m: -0.1 }),
    O('pdw', '막대 개머리판', '아주 짧게 접힘 · 뺨 받침이 없어 흔들림↑', 'pdw', AR, 260, { aim: 1.08, mob: 1.015, spread: 1.09 }, { m: -0.14, h: 0.9 }),
    O('k74s', '접이식 폴리머', '왼쪽으로 접히는 통짜 폴리머', 'k74s', AK, 110, { spread: 0.97, mob: 0.993 }, { no: ['ak74m'], h: 1.04 }),
    O('ktel', '접이 신축 개머리판', '접고 늘이는 두 가지 조절 · 조준↑', 'ktel', AK, 260, { aim: 1.04, spread: 0.98, mob: 0.997 }, { no: ['ak105'], h: 1.05 }),
    O('kfix', '뺨 받침 접이식', '높은 뺨 받침 · 조준경과 잘 맞음 · 무겁다', 'kfix', AK, 290, { spread: 0.91, aim: 0.97, mob: 0.987 }, { m: 0.18, h: 1.1 }),
    O('kzh', '경량 신축 개머리판', '속이 빈 폴리머 · 이동↑', 'kzh', AK, 180, { mob: 1.012, aim: 1.03, spread: 1.02 }, { no: ['aksu'], m: -0.1 }),
    O('ktac', '관형 신축 개머리판', '굵은 관에 물리는 6단 신축', 'ktac', AK, 170, { aim: 1.03, spread: 1.015 }, { no: ['ak12'] }),
    O('ktri', '철제 삼각 개머리판', '얇게 접힘 · 뺨에 딱딱함 · 흔들림↑', 'ktri', AK, 90, { aim: 1.06, mob: 1.01, spread: 1.06 }, { m: -0.12, h: 0.95 })],
  mag: [
    O('stanag', '강철 탄창', '튼튼한 군용 · 조금 무거움', 'stanag', AR, 50, { reload: 0.97, spread: 0.985, mob: 0.996 }, { m: 0.05 }),
    O('m20', '20발 탄창', '짧아서 엎드리기·좁은 곳에 좋다 · 장탄↓', 'mag20', AR, 60, { mag: -0.33, reload: 0.88, aim: 1.03, mob: 1.01 }, { m: -0.18 }),
    O('drum', '60발 드럼', '장탄 두 배 · 무겁고 재장전 느림', 'drumar', AR, 480, { mag: 1, reload: 1.38, mob: 0.955, aim: 0.95 }, { m: 0.95 }),
    O('bake', '적갈색 탄창', '단단한 옛 수지 탄창 · 재장전 빠름', 'bake', AK, 60, { reload: 0.97 }, { m: 0.03 }),
    O('k12m', '창 달린 탄창', '남은 탄이 보이는 새 폴리머', 'k12m', AK, 90, { reload: 0.91, mob: 0.996 }, { no: ['ak12'] }),
    O('k60', '60발 4열 탄창', '장탄 두 배 · 굵고 무겁다', 'k60', AK, 420, { mag: 1, reload: 1.28, mob: 0.965, aim: 0.96 }, { m: 0.7 }),
    O('kdrum', '95발 드럼', '가장 많은 장탄 · 아주 무겁다', 'drumak', AK, 720, { mag: 2.17, reload: 1.62, mob: 0.93, aim: 0.9 }, { m: 1.5 }),
    O('sad', '옆걸이 탄약띠', '총 옆에 6발 · 재장전 빠름 · 무게', 'sad', SG, 150, { reload: 0.86, mob: 0.988 }, { m: 0.3 }),
    O('gext', '연장 탄창', '밑판을 늘려 +5발 · 뽑는 속도↓', 'gext', PI, 110, { mag: 0.3, reload: 1.05, aim: 0.98 }, { m: 0.1 })],
  laser: [
    O('mini', '소형 레이저', '작고 가벼운 녹색 레이저 · 라이트 없음', 'lz2', LONG, 180, { moveSp: 0.8, aim: 1.02, spread: 1.01 }, { m: 0.07 }),
    O('dual', '겹 레이저 지시기', '눈에 보이는 빛과 적외선 · 가장 안정', 'dlaser', LONG, 420, { moveSp: 0.66, mob: 0.99 }, { m: 0.27, no: ['mp7'] }),
    O('lamp', '짧은 전술 라이트', '굵은 머리 · 가까운 방을 환하게', 'lt2', LONG, 150, { light: 1.55, aim: 1.02 }, { m: 0.11 }),
    O('plamp', '권총 라이트', '총열 아래 레일에 무는 강한 빛', 'x300', PI, 190, { light: 1.7, aim: 0.98 }, { m: 0.11 }),
    O('pcom', '권총 레이저+라이트', '레이저와 빛을 한 몸에 · 앞이 무겁다', 'sbal', PI, 360, { light: 1.45, moveSp: 0.75, aim: 0.96 }, { m: 0.15 })],
  brl: [
    O('std', '표준 총열', '총에 원래 달린 길이', 'br0', null, 0),
    O('short', '짧은 총열', '좁은 방에서 빠름 · 사거리↓ 불꽃·소음↑', 'brshort', AR, 260, { range: 0.84, aim: 1.06, mob: 1.012, noise: 1.08, flash: 1.25, dmg: 0.96 }, { w: ['marsl'], m: -0.14 }),
    O('long', '긴 총열', '탄이 빨라져 사거리·위력↑ · 돌리기 느림', 'brlong', AR, 320, { range: 1.18, dmg: 1.05, spread: 0.96, aim: 0.93, mob: 0.982, noise: 0.96 }, { m: 0.2 })],
  trig: [
    O('std', '순정 방아쇠', '무겁지만 확실하다', 'tr0', null, 0),
    O('two', '두 단 방아쇠', '걸리는 자리가 분명 · 정확↑ 첫 발 늦음', 'trtwo', LONG, 180, { spread: 0.94, aim: 0.98 }, {}),
    O('flat', '평평한 경량 방아쇠', '가볍게 당겨짐 · 연사 때 흔들림↑', 'trflat', [...LONG, 'pi'], 210, { rpm: 1.05, aim: 1.03, spread: 1.04 }, {}),
    O('comb', '전투 방아쇠', '짧은 되돌림 · 값이 비싸다', 'trcomb', [...LONG, 'pi'], 340, { rpm: 1.03, spread: 0.97, reload: 1.02 }, {})],
  gas: [
    O('std', '순정 가스', '어떤 탄에도 확실히 움직인다', 'gs0', null, 0),
    O('low', '줄인 가스', '노리쇠가 부드러움 · 반동↓ 연사↓', 'gslow', ['ar', 'ak'], 200, { rpm: 0.9, spread: 0.92, noise: 0.95 }, { rj: 0.92 }),
    O('high', '늘린 가스', '연사↑ · 반동·소음↑', 'gshigh', ['ar', 'ak'], 200, { rpm: 1.1, spread: 1.13, noise: 1.04 }, { rj: 1.08 }),
    O('sup', '소음기용 조절', '소음기와 함께 쓸 때 조용하고 안정', 'gssup', ['ar', 'ak'], 260, { rpm: 0.95, noise: 0.9, spread: 0.98, dmg: 0.98 }, { rj: 0.95 })],
};
export const LZ = new Set(['laser', 'combo', 'mini', 'dual', 'pcom']); // 레이저가 나오는 부품. 새 레이저를 더하면 여기에도 적는다
export const ORDER = [['cover', '윗덮개', 'optic'], ['brl', '총열 길이', 'muzzle'], ['trig', '방아쇠', 'laser'], ['gas', '가스 조절', 'trig']]; // 새 부위 [열쇠, 이름, 이 부위 뒤에]
// 옛 부품이 맞는 계열(적지 않으면 어디에나 맞는다)
const L4 = LONG, OLDF = { optic: { reddot: L4, holo: L4, holo3: L4, x25: L4, lpvo: L4 }, muzzle: { comp: ['ar', 'mpx'], suppk: ['ar', 'mpx'], supp: ['ar', 'mpx', 'sg'] }, hg: { ris: AR, quad: AR, mlok: AR }, pgrip: { dd: AR, a2: AR, moe: AR, ergo: AR, skel: AR }, stock: { dd: AR, slim: AR, sopmod: AR, prs: AR }, mag: { pmag: AR, ext: ['ar', 'mp7', 'sg'] }, grip: { vert: L4, angle: L4 }, laser: { laser: L4, light: L4, combo: L4 } };
export function fitsGun(k, o, wid) { const f = o.f || (OLDF[k] && OLDF[k][o.id]); if (f && !f.includes(FAM[wid])) return false; if (o.w && !o.w.includes(wid)) return false; return !(o.no && o.no.includes(wid)); }
// 못 다는 까닭을 짧게. 이 총의 순정과 같은 부품이면 빈 글자(목록에 보일 필요 없음)
const FN = { ar: 'AR 계열', ak: 'AK 계열', mpx: 'MPX', mp7: 'MP7', sg: '산탄총', pi: '권총' };
export function whyNot(k, o, wid, nm) {
  const f = o.f || (OLDF[k] && OLDF[k][o.id]), F = FAM[wid]; if (o.no && o.no.includes(wid)) return wid === 'mp7' ? '레일이 짧아 조준경과 겹침' : '';
  if (f && !f.includes(F)) return f.length >= 5 ? '소총·산탄총용 레일이 필요' : f.length === 1 && f[0] === 'pi' ? '권총 전용' : `${f.map((x) => FN[x]).join(' · ')}용 규격`;
  if (o.w && !o.w.includes(wid)) return `${o.w.map(nm).join(' · ')} 전용`; return f && f.includes(F) ? '' : '이 총에는 붙일 자리가 없음';
}
export const KV = {}; for (const k in NEW) for (const o of NEW[k]) if (o.v) KV[o.id] = o.v;
export const KMASS = {}, KHOLD = {}, KMZR = {}, KGASJ = {}; for (const k in NEW) for (const o of NEW[k]) { if (o.m) (KMASS[k] = KMASS[k] || {})[o.id] = o.m; if (o.h) (KHOLD[k] = KHOLD[k] || {})[o.id] = o.h; if (o.r) KMZR[o.id] = o.r; if (o.rj) KGASJ[o.id] = o.rj; }
// 총마다의 반동 [운동량, 무게, 총열 높이, 관성]: 5.45mm 는 가볍고 끝까지 곧게 밀린다. 짧은 AK 는 가볍고 총구가 많이 튄다
export const KGUN = { ak74m: [4.9, 3.75, 0.04, 0.23], ak105: [5.1, 3.6, 0.041, 0.2], ak12: [4.7, 4.0, 0.034, 0.24], aksu: [5.5, 3.0, 0.044, 0.14] };
