import { loadItems } from './items.js';
import { init, startMission, stopMission, startLobby, snapAll, lobbyFocus, lobbyArmor, lobbyGun, startGallery, lobbyGunView, lobbyGunDrag, lobbyGunZoom, lobbyGunAnchors, lobbyGunPick, lobbyView, holdMission, missionReady, missionSteps, lobbyRest, PX, setPixelMode } from './game.js';
import { runSteps } from './entry.js';
import { menu, debrief, loading, hud } from './ui.js';
import { loadAssets } from './assets.js';
import { loadZ } from './town.js';
import { loadTheme } from './theme.js';
import { worldMission } from './field.js';
import { MISSIONS, loadSave, saveGame, saveState, applyResult } from './data.js';

init(document.getElementById('c'));
const save = loadSave();
function saveNote(t) { const e = document.createElement('div'); e.id = 'snote'; e.textContent = t; document.body.appendChild(e); setTimeout(() => e.remove(), 9000); }
if (saveState.from === 'bak') saveNote('저장 파일이 손상되어 이전 접속 때의 저장으로 이어갑니다.');
if (saveState.from === 'lost') saveNote('저장 파일이 손상되어 읽지 못했습니다. 새로 시작합니다.');
saveState.onErr = () => saveNote('저장하지 못했습니다. 브라우저 저장 공간을 확인해 주세요.');
// 불러오기 화면을 띄운 채 작전을 여러 화면에 나눠 준비한다. 들어가는 중에 또 누르면 무시한다
let entering = false;
async function enter(M, sv, onEnd, onAbort, pre) {
  if (entering) return; entering = true; const ld = loading(M, sv);
  try {
    await Promise.all([ld.shown.then(lobbyRest), pre && pre(ld)]); ld.set(0.5);
    await runSteps(missionSteps(M, sv, onEnd, onAbort, true), (f) => ld.set(0.5 + 0.42 * f));
    ld.set(0.94); holdMission(missionReady().then(() => ld.done()));
  } catch (e) { console.error(e); ld.done(); alert('작전을 불러오지 못했습니다. 준비실로 돌아갑니다.'); showMenu(); } finally { entering = false; }
}
hud.onRetry = (M, sv, onEnd, onAbort) => (location.search.includes('bot') ? startMission(M, sv, onEnd, onAbort) : enter(M, sv, onEnd, onAbort));
function showMenu() {
  stopMission(); startLobby(save); snapAll(save);
  menu(save, MISSIONS, (i) => {
    const world = i === 'world', M0 = world ? worldMission(save) : MISSIONS[i], M = world ? M0 : save.hard && save.best[M0.id] ? { ...M0, id: M0.id + '_h', hard: true, diff: (M0.diff || 1) * 1.25, bombTime: M0.bombTime ? Math.round(M0.bombTime * 0.85) : undefined, name: M0.name + ' [하드]' } : M0;
    const bot = location.search.includes('bot');
    const got = (ld) => (M.zombie || M.town ? Promise.all([loadZ((f) => ld && ld.set(0.12 + 0.38 * f)), M.field && loadTheme('field'), M.field && loadItems()]) : loadTheme(M.id));
    const onEnd = (res) => {
      const rep = applyResult(save, M, res); saveGame(save);
      debrief(res, rep, save, showMenu, () => hud.onRetry(M, save, onEnd, showMenu));
    };
    if (!bot) { enter(M, save, onEnd, showMenu, got); return; }
    got(null).then(() => startMission(M, save, onEnd, showMenu)).catch((e) => { console.error(e); alert('작전을 불러오지 못했습니다. 준비실로 돌아갑니다.'); showMenu(); });
  }, () => saveGame(save), { focus: lobbyFocus, gun: lobbyGun, armor: lobbyArmor, gunView: lobbyGunView, gunDrag: lobbyGunDrag, gunZoom: lobbyGunZoom, anchors: lobbyGunAnchors, gunPick: lobbyGunPick, view: lobbyView, px: { get: () => PX.on, set: setPixelMode } });
}
const ld = document.getElementById('menu'); ld.style.display = 'block'; ld.innerHTML = '<div class="btbg"></div><div class="boot"><b>TIER ONE</b><i><u id="ldu"></u></i><span id="ldp">불러오는 중</span></div>';
loadAssets((f) => { const e = document.getElementById('ldp'); if (e) { e.textContent = `불러오는 중 ${Math.round(f * 100)}%`; document.getElementById('ldu').style.width = f * 100 + '%'; } }).catch((e) => console.warn(e)).then(() => { if (location.search.includes('gallery')) { ld.style.display = 'none'; startGallery(save); } else showMenu(); }).catch((e) => { console.error(e); ld.style.display = 'block'; ld.className = ''; ld.innerHTML = '<div class="btbg"></div><div class="boot"><b>TIER ONE</b><span>파일을 다 받지 못했습니다. <button onclick="location.reload()">다시 시도</button></span></div>'; });
if (location.search.includes('bot')) import('./bot.js');
