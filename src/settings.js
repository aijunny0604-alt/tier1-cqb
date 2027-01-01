// 설정 창: 첫 화면과 일시 정지가 같은 창을 쓴다. 쪽은 화면 / 소리 / 조작 셋
import { GFX, setGfx, setFlash, setView } from './post.js';
import { getRumble, setRumble } from './rumble.js';
import { applyScale } from './scale.js';
import { NV, setPhos } from './nvg.js';
import { getVolume, setVolume, getMusicVol, setMusicVol, getVoiceVol, setVoiceVol, getRadioNoise, setRadioNoise, getChatter, setChatter, voice, sfx } from './audio.js';
import { CMD } from './words.js';
const KEYS = [
  ['기본', [['WASD', '이동'], ['마우스', '조준'], ['왼쪽 클릭', '사격'], ['오른쪽 클릭', '멀리 보기 · 던지기 취소 · 드론 끝내기'], ['F', '문 · 줍기 · 대화 · 구조'], ['Tab', '가방 (도시)'], ['M', '지도 (도시)'], ['휠', '화면 확대 · 축소'], ['휠 누르고 끌기', '카메라 돌리기 · 기울이기'], ['휠 두 번 누르기', '카메라 원래대로'], ['+ −', '미니맵 확대 · 축소'], ['Esc', '일시 정지 · 닫기']]],
  ['몸 · 총', [['Shift', '질주'], ['Space', '앉기 · 엄폐'], ['Space 길게', '엎드리기'], ['R', '재장전'], ['Q', '무기 바꾸기'], ['H', '구급 키트 (나 · 옆 대원)'], ['Z', '진통제']]],
  ['분대 · 문', [['1', CMD.stack[0]], ['2', CMD.open[0]], ['3', CMD.bang[0]], ['4', CMD.breach[0]], ['5', CMD.mirror[0]], ['C', '겨눈 곳으로 팀 이동'], ['C 길게', '명령판'], ['X', '대기 · 집결'], ['V', '투항 권고']]],
  ['장비 · 드론', [['G', '섬광탄 (누르면 조준, 떼면 던지기)'], ['T', '수류탄 (도시 · 좀비)'], ['N', '야간 투시경'], ['E', '라이트 켜기 · 끄기'], ['B', '레이저 켜기 · 끄기'], ['6 ~ 0', '단축칸 (가방에서 끌어 등록)'], ['C 길게 → 장비', '드론 · 정찰 로봇 고르기'], ['Space · Shift', '드론 올리기 · 내리기'], ['휠', '드론 화면 확대'], ['K', '드론 화면 창 켜기 · 끄기']]],
];
const keysHTML = () => `<div class="kgs">${[[0, 1], [2, 3]].map((c) => `<div>${c.map((i) => `<h3>${KEYS[i][0]}</h3>${KEYS[i][1].map(([k, d]) => `<p><span><kbd>${k}</kbd></span>${d}</p>`).join('')}`).join('')}</div>`).join('')}</div>`;
const VOL = { vol: ['전체 음량', getVolume, setVolume], mus: ['음악', getMusicVol, setMusicVol], vov: ['무전 음성', getVoiceVol, setVoiceVol], nzv: ['무전 잡음', getRadioNoise, setRadioNoise] };
const ON = [[1, '켜기'], [0, '끄기']];
// 고르는 줄: k 열쇠, 이름, 지금 값, [값, 이름]들
const pick = (k, n, now, l) => `<div class="srow"><span>${n}</span><div class="pxt">${l.map(([v, a]) => `<button class="${now === v ? 'on' : ''}" data-set="${k}" data-v="${v}">${a}</button>`).join('')}</div></div>`;
const SET = { gfx: setGfx, flash: setFlash, nvp: setPhos, pad: setRumble, chat: setChatter, txt: (v) => { setView('txt', v); applyScale(); } };
let tab = 'view';
// o.px: 2D 화면 방식 { get, set } (첫 화면에서만), o.reset: 초기화 단추, o.back: 돌아가기 단추
export function setHTML(o = {}) {
  const P = {
    view: () => pick('txt', '글자 크기', GFX.txt, [[0.9, '작게'], [1, '보통'], [1.15, '크게']]) + pick('bri', '화면 밝기', GFX.bri, [[0.85, '어둡게'], [1, '보통'], [1.25, '밝게'], [1.55, '아주 밝게']])
      + pick('gfx', '그래픽 품질', GFX.q, [[2, '높음'], [1, '보통'], [0, '낮음']]) + pick('shake', '화면 흔들림', GFX.shake, [[1, '강하게'], [0.6, '보통'], [0.25, '약하게'], [0, '끄기']])
      + '<hr>' + (o.px ? pick('px', '화면 방식', o.px.get() ? 1 : 0, [[0, '3D'], [1, '2D 픽셀']]) : '') + pick('foe', '적 이름과 체력', GFX.foe, [[2, '모두'], [1, '겨눈 적만'], [0, '끄기']]) + pick('auto', '교전 때 자동 확대', GFX.auto, ON)
      + pick('gore', '피 표현', GFX.gore, ON) + pick('flash', '총구 섬광', GFX.flash, [[1, '실제'], [0.35, '약하게']]) + pick('nvp', '투시경 색', NV.white.value, [[0, '녹색'], [1, '백색']]) + pick('dnz', '드론 화면 잡음', GFX.dnz, [[1, '보통'], [0.4, '약하게']])
      + (o.reset ? '<button class="rst" data-reset="1">진행 상황 초기화</button>' : ''),
    snd: () => Object.entries(VOL).map(([k, [n, g]]) => `<label class="srow"><span>${n}</span><input data-vol="${k}" type="range" min="0" max="1" step="0.05" value="${g()}"><b>${Math.round(g() * 100)}</b></label>`).join('') + pick('chat', '무전 대사', getChatter(), [[2, '전부'], [1, '핵심만'], [0, '끄기']]),
    key: () => keysHTML() + '<hr>' + pick('pad', '게임패드 진동', getRumble(), [[1, '강하게'], [0.5, '약하게'], [0, '끄기']]),
  };
  return `<div class="sth"><h1>설정</h1>${[['view', '화면'], ['snd', '소리'], ['key', '조작']].map(([k, n]) => `<button class="${tab === k ? 'on' : ''}" data-stab="${k}">${n}</button>`).join('')}${o.back ? '<button class="lk2" data-p="back">돌아가기 <kbd>Esc</kbd></button>' : ''}</div>${P[tab]()}`;
}
// 누름 처리: 이 창 일이면 true (그 뒤 다시 그린다)
export function setClick(d, o = {}) {
  if (d.stab) tab = d.stab; else if (d.set) { const v = +d.v; if (d.set === 'px') o.px && o.px.set(!!v); else (SET[d.set] || ((x) => setView(d.set, x)))(v); } else return false;
  sfx.click(); return true;
}
document.addEventListener('input', (e) => { const k = e.target.dataset && e.target.dataset.vol; if (!k) return; const v = +e.target.value; VOL[k][2](v); e.target.parentNode.querySelector('b').textContent = Math.round(v * 100); });
document.addEventListener('change', (e) => { const k = e.target.dataset && e.target.dataset.vol; if (k === 'vov' || k === 'nzv') voice('room-clear', '알파-2', true); }); // 조절 후 미리 듣기
