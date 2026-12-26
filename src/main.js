import { init, startMission, stopMission, startLobby, lobbyFocus, lobbyArmor, lobbyGun, startGallery, lobbyGunView, lobbyGunDrag, lobbyGunZoom, lobbyGunAnchors, lobbyView, lobbyDoll, holdMission, missionReady, PX, setPixelMode } from './game.js';
import { menu, debrief, loading } from './ui.js';
import { loadAssets } from './assets.js';
import { loadZ } from './town.js';
import { loadTheme } from './theme.js';
import { fieldMission } from './field.js';
import { fieldReport } from './base.js';
import { settle } from './rpg.js';
import { MISSIONS, loadSave, saveGame, applyResult } from './data.js';

init(document.getElementById('c'));
const save = loadSave();
function showMenu() {
  stopMission(); startLobby(save);
  menu(save, MISSIONS, (i) => {
    const fq = i && i.id ? i : null, M0 = fq ? fieldMission(save, fq) : MISSIONS[i], M = fq ? M0 : save.hard && save.best[M0.id] ? { ...M0, id: M0.id + '_h', hard: true, diff: (M0.diff || 1) * 1.25, bombTime: M0.bombTime ? Math.round(M0.bombTime * 0.85) : undefined, name: M0.name + ' [하드]' } : M0;
    const bot = location.search.includes('bot');
    const ld = bot ? null : loading(M, save); Promise.all([ld && ld.shown, M.zombie || M.town ? loadZ((f) => ld && ld.set(0.12 + 0.38 * f)) : loadTheme(M.id)]).then(() => { ld && ld.set(0.5); return new Promise((r) => (bot ? r() : setTimeout(r, 60))); }).then(() => { startMission(M, save, (res) => {
      if (res.field) { const out = settle(save, res.field, res); saveGame(save); stopMission(); fieldReport(save, res, out, showMenu); return; }
      const rep = applyResult(save, M, res); saveGame(save);
      debrief(res, rep, save, showMenu);
    }, showMenu); if (ld) { ld.set(0.85); holdMission(missionReady().then(() => ld.done())); } }).catch((e) => { console.error(e); if (ld) ld.done(); alert('작전을 불러오지 못했습니다. 준비실로 돌아갑니다.'); showMenu(); });
  }, () => saveGame(save), { focus: lobbyFocus, gun: lobbyGun, armor: lobbyArmor, gunView: lobbyGunView, gunDrag: lobbyGunDrag, gunZoom: lobbyGunZoom, anchors: lobbyGunAnchors, view: lobbyView, dress: lobbyDoll, px: { get: () => PX.on, set: setPixelMode } });
}
const ld = document.getElementById('menu'); ld.style.display = 'block'; ld.innerHTML = '<div class="btbg"></div><div class="boot"><b>TIER ONE</b><i><u id="ldu"></u></i><span id="ldp">불러오는 중</span></div>';
loadAssets((f) => { const e = document.getElementById('ldp'); if (e) { e.textContent = `불러오는 중 ${Math.round(f * 100)}%`; document.getElementById('ldu').style.width = f * 100 + '%'; } }).catch((e) => console.warn(e)).then(() => { if (location.search.includes('gallery')) { ld.style.display = 'none'; startGallery(save); } else showMenu(); }).catch((e) => { console.error(e); ld.style.display = 'block'; ld.className = ''; ld.innerHTML = '<div class="btbg"></div><div class="boot"><b>TIER ONE</b><span>파일을 다 받지 못했습니다. <button onclick="location.reload()">다시 시도</button></span></div>'; });
if (location.search.includes('bot')) import('./bot.js');
