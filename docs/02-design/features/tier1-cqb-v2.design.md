# TIER ONE CQB v2 — 설계 (Design)
- 조명: `gi.js` 2D 광선 조명맵. 총구 섬광은 사수별 광원(최대 4), 사람 그림자 10명, 반사광은 섬광 뒤 빠르게 감쇠
- 감염자: `horde.js` 모캡(100STYLE)에 상체 변형을 더해 텍스처로 굽기, `zmode.js`가 박자·비틀거림·경직 제어
- 총기: `gunparts.js` 부품 조립 + `gunmods.js` 슬롯 규칙, 작업대 화면은 `ui.js`
- 의상: `outfits.js` 선택지 → `fabric.js` 재질 값, 저장은 대원별 `save.ops[id].fit`
- 특수 임무: `data.js` 임무 정의 `bombs`, `eod.js` 근접 해체 장면(별도 카메라), 결과를 임무 목표에 반영
- 로비·로딩: 격납고 세트 + 카메라 컷, 임무별 키아트는 엔진으로 렌더
- 점검: 봇 완주 / 근접 화면 / 프레임 측정 / 소리 목록 대조 → `docs/03-analysis`
