# TIER ONE CQB

탑뷰 3D 전술 CQB 분대 게임 (three.js + Vite). 특수부대 팀 리더가 되어 건물을 소탕한다. 작전마다 최대 5~8명을 골라 투입하고 포지션(포인트맨·브리처·메딕·지정사수·지원사수)을 정한다.

**도시 탈출**: 감염이 번진 도심(88×64칸)에서 연료통·발전기·무전기를 모아 장갑 밴을 살리고 60초를 버티는 자유 탐색 작전. 구현은 `src/town.js`(도시) · `src/zmode.js`(무리 연출) · `src/horde.js`(군중 렌더링).

## 실행
```
npm install
npm run dev      # http://127.0.0.1:5199
npm run build    # dist/ 정적 빌드
```

## 조작
| 키 | 동작 |
|---|---|
| WASD / 마우스 / 좌클릭 | 이동 / 조준 / 사격 |
| Shift · R · Q · 휠 | 질주 · 재장전 · 무기 교체 · 줌 |
| F | 문 열기·닫기, 결박, 인질 확보, 대원 소생, 보급품 줍기 (이동 키로 중단) |
| V · G | 투항 권고 · 섬광탄 |
| H · Z | 구급 키트(나·옆 대원, 2.4초) · 진통제(즉시, 8초 피해 감소) |
| N | 야간 투시경 올리기·내리기 (쓰면 백색 라이트 대신 IR 레이저, 설정에서 녹색·백색 화면 선택) |
| X · C | 대기/집결 · 커서 위치로 팀 이동 |
| 문 앞 1~4 · T | 스택업 / 오픈&클리어 / 뱅&클리어 / 브리칭 · 문 밑 미러 |
| Esc | 일시 정지 (재시작·포기·음량) |

닫힌 문 앞에 멈추면 팀이 자동 스택하고, 문이 열리면 방 모서리를 점령하며 소탕한다.

## 구조
- `src/game.js` 루프·전투·분대 AI·적 AI·준비실 씬 / `src/map.js` 그리드·시야·경로 / `src/data.js` 무기·임무·세이브
- `src/ui.js` HUD·준비실·결과 / `src/assets.js` 에셋 로더 / `src/audio.js` 효과음
- `src/bot.js` 플레이테스트 봇: `?bot` 으로 접속 후 콘솔에서 `await __bot.run({mission:0, arrest:false}); await __bot.wait(120)`

## 에셋
전부 CC0 (Quaternius, Kenney, Poly Haven, OpenGameArt). 파일별 출처는 `public/assets/manifest.json`.


## 실사 모델 (2026-12-18 추가)
- 캐릭터: `soldier.glb` — three.js 예제의 Mixamo Vanguard. CC0 아님(게임에 포함해 배포·상업 사용 가능, 모델 단독 재배포 불가).
- 소품: Poly Haven CC0 실사 PBR 모델 22종 (`public/assets/models/ph/`, 목록 `index.json`).
- 창이 최소화돼도 찍히는 캡처: `window.__cqb.shot()` (JPEG dataURL).

## 2026-12-18 2차 개선
- 총기·대원·적·인질: Sketchfab CC-BY 4.0 실사 모델(`public/assets/models/v2/`) — **크레딧 표기 필수**, `public/CREDITS.txt` 참고.
- 적·인질 위치와 방 장식 소품은 매 판 무작위(`scatter()` in `src/game.js`).
- 오디오: 실내 잔향·벽 차폐·상황별 BGM(준비실/잠입/전투)·한국어 무전 음성 37줄(`src/vo.js`, `public/assets/audio/voice/ko/`).
- 무전 음성은 Windows 내장 음성 합성으로 만든 것이라 상업 배포 전 교체 권장.
