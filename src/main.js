import { init, startMission, stopMission, startLobby, lobbyFocus, lobbyArmor, lobbyGun, startGallery, lobbyGunView, lobbyGunDrag, lobbyGunZoom, lobbyGunAnchors, lobbyView, holdMission, PX, setPixelMode } from './game.js';
import { menu, debrief, loading } from './ui.js';
import { loadAssets } from './assets.js';
import { loadZ } from './town.js';
import { MISSIONS, loadSave, saveGame, applyResult } from './data.js';

init(document.getElementById('c'));
const save = loadSave();
function showMenu() {
  stopMission(); startLobby(save);
  menu(save, MISSIONS, (i) => {
    const M0 = MISSIONS[i], M = save.hard && save.best[M0.id] ? { ...M0, id: M0.id + '_h', hard: true, diff: (M0.diff || 1) * 1.25, bombTime: M0.bombTime ? Math.round(M0.bombTime * 0.85) : undefined, name: M0.name + ' [하드]' } : M0;
    const bot = location.search.includes('bot');
    const ld = bot ? null : loading(M, save); Promise.all([ld && ld.shown, M.zombie ? loadZ() : 0]).then(() => { ld && ld.set(0.5); return new Promise((r) => (bot ? r() : setTimeout(r, 60))); }).then(() => { startMission(M, save, (res) => {
      const rep = applyResult(save, M, res); saveGame(save);
      debrief(res, rep, save, showMenu);
    }, showMenu); if (ld) { ld.set(0.85); holdMission(ld.done()); } });
  }, () => saveGame(save), { focus: lobbyFocus, gun: lobbyGun, armor: lobbyArmor, gunView: lobbyGunView, gunDrag: lobbyGunDrag, gunZoom: lobbyGunZoom, anchors: lobbyGunAnchors, view: lobbyView, px: { get: () => PX.on, set: setPixelMode } });
}
const ld = document.getElementById('menu'); ld.style.display = 'block'; ld.innerHTML = '<div class="btbg"></div><div class="boot"><b>TIER ONE</b><i><u id="ldu"></u></i><span id="ldp">불러오는 중</span></div>';
loadAssets((f) => { const e = document.getElementById('ldp'); if (e) { e.textContent = `불러오는 중 ${Math.round(f * 100)}%`; document.getElementById('ldu').style.width = f * 100 + '%'; } }).catch((e) => console.warn(e)).then(() => { if (location.search.includes('gallery')) { ld.style.display = 'none'; startGallery(save); } else showMenu(); });
if (location.search.includes('bot')) import('./bot.js');
