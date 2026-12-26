import { loadItems } from './items.js';
import { init, startMission, stopMission, startLobby, snapAll, lobbyFocus, lobbyArmor, lobbyGun, startGallery, lobbyGunView, lobbyGunDrag, lobbyGunZoom, lobbyGunAnchors, lobbyGunPick, lobbyView, holdMission, missionReady, PX, setPixelMode } from './game.js';
import { menu, debrief, loading } from './ui.js';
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
function showMenu() {
  stopMission(); startLobby(save); snapAll(save);
  menu(save, MISSIONS, (i) => {
    const world = i === 'world', M0 = world ? worldMission(save) : MISSIONS[i], M = world ? M0 : save.hard && save.best[M0.id] ? { ...M0, id: M0.id + '_h', hard: true, diff: (M0.diff || 1) * 1.25, bombTime: M0.bombTime ? Math.round(M0.bombTime * 0.85) : undefined, name: M0.name + ' [하드]' } : M0;
    const bot = location.search.includes('bot');
    const ld = bot ? null : loading(M, save); Promise.all([ld && ld.shown, M.zombie || M.town ? Promise.all([loadZ((f) => ld && ld.set(0.12 + 0.38 * f)), M.field && loadTheme('field'), M.field && loadItems()]) : loadTheme(M.id)]).then(() => { ld && ld.set(0.5); return new Promise((r) => (bot ? r() : setTimeout(r, 60))); }).then(() => { startMission(M, save, (res) => {
      const rep = applyResult(save, M, res); saveGame(save);
      debrief(res, rep, save, showMenu);
    }, showMenu); if (ld) { ld.set(0.85); holdMission(missionReady().then(() => ld.done())); } }).catch((e) => { console.error(e); if (ld) ld.done(); alert('작전을 불러오지 못했습니다. 준비실로 돌아갑니다.'); showMenu(); });
  }, () => saveGame(save), { focus: lobbyFocus, gun: lobbyGun, armor: lobbyArmor, gunView: lobbyGunView, gunDrag: lobbyGunDrag, gunZoom: lobbyGunZoom, anchors: lobbyGunAnchors, gunPick: lobbyGunPick, view: lobbyView, px: { get: () => PX.on, set: setPixelMode } });
}
const ld = document.getElementById('menu'); ld.style.display = 'block'; ld.innerHTML = '<div class="btbg"></div><div class="boot"><b>TIER ONE</b><i><u id="ldu"></u></i><span id="ldp">불러오는 중</span></div>';
loadAssets((f) => { const e = document.getElementById('ldp'); if (e) { e.textContent = `불러오는 중 ${Math.round(f * 100)}%`; document.getElementById('ldu').style.width = f * 100 + '%'; } }).catch((e) => console.warn(e)).then(() => { if (location.search.includes('gallery')) { ld.style.display = 'none'; startGallery(save); } else showMenu(); }).catch((e) => { console.error(e); ld.style.display = 'block'; ld.className = ''; ld.innerHTML = '<div class="btbg"></div><div class="boot"><b>TIER ONE</b><span>파일을 다 받지 못했습니다. <button onclick="location.reload()">다시 시도</button></span></div>'; });
if (location.search.includes('bot')) import('./bot.js');
