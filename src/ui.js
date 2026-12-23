// HUD · 메뉴 · 결과 화면 (DOM)
import { GFX, setGfx } from './post.js';
import { getVolume, setVolume, getMusicVol, setMusicVol, getVoiceVol, setVoiceVol, getRadioNoise, setRadioNoise, getChatter, setChatter, voice, sfx } from './audio.js';
import { WEAPONS, ARMORS, PRIMARIES, ROLE_PERK, UNLOCK, xpNeed } from './data.js';
import { SLOTS, applyMods, modsOf, statBars } from './gunmods.js';
const $ = (s) => document.querySelector(s);
let bannerT = 0;

export const hud = {
  onCmd: null,
  show(v) { $('#hud').style.display = v ? 'block' : 'none'; if (v) { $('#radio').innerHTML = ''; } },
  objective(html) { $('#obj').innerHTML = html; },
  radio(who, msg) {
    const d = document.createElement('div'); d.innerHTML = `<b>${who}</b> ${msg}`;
    const r = $('#radio'); r.appendChild(d); while (r.children.length > 6) r.firstChild.remove();
    setTimeout(() => d.classList.add('old'), 4500); setTimeout(() => d.remove(), 10000);
  },
  tags(list) {
    const box = $('#tags'); while (box.children.length < list.length) { const d = document.createElement('div'); d.className = 'tag'; d.innerHTML = '<span><b></b><em></em></span><div class="h"><i></i></div><div class="a"><i></i></div>'; box.appendChild(d); }
    list.forEach((o, i) => { const d = box.children[i], c = d._c || (d._c = {}); d.style.transform = `translate(${Math.round(o.x)}px,${Math.round(o.y)}px) translate(-50%,-100%)`;
      const key = o.name + '|' + o.n + '|' + (o.hp * 50 | 0) + '|' + (o.ar * 25 | 0) + '|' + o.down + '|' + o.me; if (c.key === key) return; c.key = key;
      d.className = 'tag' + (o.me ? ' me' : '') + (o.down ? ' down' : o.hp < 0.35 ? ' low' : ''); d.querySelector('b').textContent = o.n; d.querySelector('em').textContent = o.name; d.querySelector('.h i').style.width = o.hp * 100 + '%'; d.querySelector('.a i').style.width = o.ar * 100 + '%'; });
    for (let i = list.length; i < box.children.length; i++) box.children[i].style.transform = 'translate(-999px,-999px)';
  },
  compass(deg) { // 상단 나침반: 3px/도, 15도 눈금
    const c = $('#cmp .cs'); if (!c) return;
    if (!c._b) { c._b = 1; const N = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' }; let h = '';
      for (let d = -360; d <= 720; d += 15) { const x = d * 3, a = ((d % 360) + 360) % 360; h += N[a] ? `<span class="${a % 90 ? '' : 'c'}${a === 0 ? ' n' : ''}" style="left:${x}px">${N[a]}</span><s class="l" style="left:${x}px"></s>` : `<s style="left:${x}px"></s>`; } c.innerHTML = h; }
    c.style.transform = `translateX(${210 - (((deg % 360) + 360) % 360) * 3}px)`;
  },
  threats(list) { // 화면 밖 적 방향 화살표 (풀링)
    const box = $('#thr'); while (box.children.length < list.length) { const d = document.createElement('div'); d.className = 'thr'; d.innerHTML = '<i></i><b></b>'; box.appendChild(d); }
    list.forEach((o, i) => { const d = box.children[i]; d.style.transform = `translate(${Math.round(o.x)}px,${Math.round(o.y)}px)`; d.firstChild.style.transform = `translate(-50%,-50%) rotate(${o.a}rad)`;
      const cls = 'thr' + (o.fire ? ' fire' : o.hot ? ' hot' : ''); if (d.className !== cls) d.className = cls; const t = o.d + 'm' + (o.n > 1 ? ' ×' + o.n : ''); if (d.lastChild.textContent !== t) d.lastChild.textContent = t; });
    for (let i = list.length; i < box.children.length; i++) box.children[i].style.transform = 'translate(-999px,-999px)';
  },
  squad(list) {
    $('#squad').innerHTML = list.map((o) => `<div class="card${o.down ? ' down' : ''}${o.me ? ' me' : ''}"><div class="top"><b>${o.name || o.call}</b><span>${o.role}</span></div><div class="hpn">${o.down ? '전투 불능' : 'HP ' + o.hpN}<small>${o.call}</small></div>
      <div class="bar hp"><i style="width:${o.hp * 100}%"></i></div><div class="bar ar"><i style="width:${o.ar * 100}%"></i></div><div class="st">${o.status || ''}</div></div>`).join('');
  },
  weapon(html) { $('#weapon').innerHTML = html; },
  door(d, mode) {
    $('#mode').textContent = '분대: ' + mode;
    const el = $('#door'); if (!d) { el.style.display = 'none'; return; }
    el.style.display = 'flex';
    const key = `${d.locked}${d.open}${d.bangs}${d.charges}`; if (el.dataset.k === key) return; el.dataset.k = key;
    el.innerHTML = `<span class="ttl">${d.locked ? '잠긴 문' : d.open ? '열린 문' : '닫힌 문'}</span>
      <button data-c="0"><kbd>F</kbd>${d.open ? '닫기' : '열기'}</button><button data-c="1"><kbd>1</kbd>스택업</button>
      <button data-c="2"><kbd>2</kbd>오픈 &amp; 클리어</button><button data-c="3"><kbd>3</kbd>뱅 &amp; 클리어 <em>${d.bangs}</em></button><button data-c="4"><kbd>4</kbd>브리칭 <em>${d.charges}</em></button>${d.open ? '' : '<button data-c="5"><kbd>T</kbd>미러</button>'}`;
  },
  pause(v) { $('#pause').style.display = v ? 'flex' : 'none'; if (v) { $('#vol').value = getVolume(); if ($('#mus')) $('#mus').value = getMusicVol(); $('#vov').value = getVoiceVol(); $('#nzv').value = getRadioNoise(); $('#chat').value = getChatter(); } },
  hint(t) { const h = $('#hint'); h.textContent = t; h.classList.add('on'); clearTimeout(h._t); h._t = setTimeout(() => h.classList.remove('on'), 6500); },
  // 전술 미니맵: 확인된 구역만 표시
  mini(G, S) {
    const cv = $('#mini'), x = cv.getContext('2d'), s = Math.min(cv.width / G.W, cv.height / G.H), ox = (cv.width - G.W * s) / 2, oy = (cv.height - G.H * s) / 2;
    x.clearRect(0, 0, cv.width, cv.height);
    for (const r of G.rooms) { if (!r.revealed) continue; x.fillStyle = r.cleared ? '#1d2c26' : '#1c2732'; for (const c of r.cells) x.fillRect(ox + c.x * s, oy + c.z * s, s + 0.4, s + 0.4); }
    for (const d of G.doors) { if (!d.rooms.some((id) => id >= 0 && G.rooms[id].revealed)) continue; x.fillStyle = d.gone || d.open ? '#5d6b58' : d.locked ? '#d0534a' : '#d9a441'; x.fillRect(ox + d.x * s, oy + d.z * s, s + 0.4, s + 0.4); }
    const dot = (u, c, r) => { x.fillStyle = c; x.beginPath(); x.arc(ox + u.x * s, oy + u.z * s, r, 0, 7); x.fill(); };
    for (const u of S.units) { if (u.team === 'blue' || !u.mesh.visible || !u.alive) continue; dot(u, u.cuffed ? '#d9c15a' : u.team === 'civ' ? '#6fb7ff' : u.state === 'surrender' ? '#d9c15a' : '#e0554a', 2.4); }
    const bm = S.obj && S.obj.bomb; if (bm && bm.hint && !bm.done) { x.strokeStyle = `rgba(255,90,60,${0.45 + 0.4 * Math.sin(S.time * 5)})`; x.lineWidth = 1.5; x.beginPath(); x.arc(ox + bm.hint.x * s, oy + bm.hint.z * s, 4 * s, 0, 7); x.stroke(); }
    for (const b of S.blues) dot(b, b.down ? '#7a4040' : b.isPlayer ? '#4aa3ff' : '#63c77b', b.isPlayer ? 3.2 : 2.6);
  },
  flash(a) { const f = $('#flash'); f.style.transition = 'none'; f.style.opacity = Math.max(0, Math.min(1, a)); requestAnimationFrame(() => requestAnimationFrame(() => { f.style.transition = 'opacity 2.6s ease-in'; f.style.opacity = 0; })); },
  hurt() { const f = $('#hurt'); f.style.transition = 'none'; f.style.opacity = 0.55; requestAnimationFrame(() => requestAnimationFrame(() => { f.style.transition = 'opacity .6s'; f.style.opacity = 0; })); },
  hitmark(x, y, k) { const f = $('#hm'); f.classList.toggle('k', !!k); f.style.left = x + 'px'; f.style.top = y + 'px'; f.style.transition = 'none'; f.style.opacity = 1; requestAnimationFrame(() => requestAnimationFrame(() => { f.style.transition = `opacity ${k ? 0.45 : 0.22}s`; f.style.opacity = 0; })); },
  dmgDir(x, y, deg) { const f = $('#dmg'); f.style.left = x + 'px'; f.style.top = y + 'px'; f.style.transform = `rotate(${deg}deg)`; f.style.transition = 'none'; f.style.opacity = 1; requestAnimationFrame(() => requestAnimationFrame(() => { f.style.transition = 'opacity .9s'; f.style.opacity = 0; })); },
  prog(fr, label, x, y) { const f = $('#pg'); if (fr == null) { if (f.style.display !== 'none') f.style.display = 'none'; return; } f.style.display = 'block'; f.style.left = x + 'px'; f.style.top = y + 'px'; f.firstChild.textContent = label; f.lastChild.style.width = Math.max(0, Math.min(1, fr)) * 100 + '%'; },
  banner(big, small) { const b = $('#banner'); b.innerHTML = (big ? `<h2>${big}</h2>` : '') + (small ? `<p>${small}</p>` : ''); b.classList.add('on'); clearTimeout(bannerT); bannerT = setTimeout(() => b.classList.remove('on'), big ? 3200 : 1600); },
};
document.addEventListener('input', (e) => { if (e.target.id === 'vol') setVolume(+e.target.value); if (e.target.id === 'mus') setMusicVol(+e.target.value); if (e.target.id === 'vov') setVoiceVol(+e.target.value); if (e.target.id === 'nzv') setRadioNoise(+e.target.value); if (e.target.id === 'chat') setChatter(+e.target.value); });
document.addEventListener('change', (e) => { if (e.target.id === 'vov' || e.target.id === 'nzv') voice('room-clear', '알파-2', true); }); // 조절 후 미리듣기
document.addEventListener('click', (e) => {
  const pb = e.target.closest('#pause button'); if (pb && hud.onPause) { hud.onPause(pb.dataset.p); return; }
  const b = e.target.closest('#door button'); if (!b || !hud.onCmd) return;
  const c = +b.dataset.c; if (c === 0) dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyF' })), dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyF' })); else hud.onCmd(c);
});

const statName = { aim: '사격', react: '반응', vit: '체력' };
const statDesc = { aim: '탄 퍼짐 감소', react: '반응·재장전 속도', vit: '최대 체력 +10' };
const bar = (v) => `<i class="sb"><i style="width:${Math.round(Math.max(0.06, Math.min(1, v)) * 100)}%"></i></i>`;
// 작전 지도: 도면 스타일 평면도 (적 위치는 표시하지 않음)
function drawMap(cv, rows) {
  const x = cv.getContext('2d'), W = Math.max(...rows.map((r) => r.length)), H = rows.length, s = Math.min(cv.width / W, cv.height / H), ox = (cv.width - W * s) / 2, oy = (cv.height - H * s) / 2;
  x.clearRect(0, 0, cv.width, cv.height);
  for (let z = 0; z < H; z++) for (let c = 0; c < W; c++) {
    const ch = rows[z][c] || '#'; if (ch === '#') continue;
    x.fillStyle = ch === 'D' ? '#d9a441' : ch === 'L' ? '#d0534a' : ch === 'c' ? '#2c3a44' : '#16212a'; x.fillRect(ox + c * s, oy + z * s, s + 0.5, s + 0.5);
    if (ch === 'P') { x.fillStyle = '#63c77b'; x.beginPath(); x.arc(ox + (c + 0.5) * s, oy + (z + 0.5) * s, s * 0.7, 0, 7); x.fill(); }
  }
  x.strokeStyle = 'rgba(120,160,190,.55)'; x.lineWidth = 1;
  for (let z = 0; z < H; z++) for (let c = 0; c < W; c++) { if ((rows[z][c] || '#') === '#') continue; const w = (a, b) => (rows[b] && rows[b][a] || '#') === '#'; const X = ox + c * s, Y = oy + z * s; x.beginPath(); if (w(c - 1, z)) { x.moveTo(X, Y); x.lineTo(X, Y + s); } if (w(c + 1, z)) { x.moveTo(X + s, Y); x.lineTo(X + s, Y + s); } if (w(c, z - 1)) { x.moveTo(X, Y); x.lineTo(X + s, Y); } if (w(c, z + 1)) { x.moveTo(X, Y + s); x.lineTo(X + s, Y + s); } x.stroke(); }
}
let menuKey = null, booted = false;
// 작전 목표 · 교전 수칙 (브리핑·로딩 화면 공용)
export function objectivesOf(m) {
  const c = (ch) => m.rows.join('').split(ch).length - 1, ex = m.extra || [], o = [];
  if (c('H')) o.push(['인질 구출', `인질 ${c('H')}명 확보 후 안전 확보`]);
  o.push(['적대 세력 무력화', '투항 권고 우선 · 체포 시 가산점']);
  if (ex.includes('hvt')) o.push(['핵심 인물 생포', '사살 시 감점 — 반드시 생포']);
  if (ex.includes('intel')) o.push(['증거물 회수', '현장 내 문서·장비 확보']);
  if (ex.includes('bomb')) o.push(['폭발물 해체', `제한 시간 ${Math.floor(m.bombTime / 60)}분 ${m.bombTime % 60}초`]);
  return o;
}
const ROE = ['무기를 든 상대만 사격', '투항자·민간인 사격 금지', '부상 대원은 반드시 회수'];
const TIPS = ['닫힌 문 앞에서 1~4로 분대 진입 방식을 지시하세요.', '섬광탄(G)은 길게 눌러 거리를 조절합니다.', 'V 투항 권고: 겁먹은 적은 무기를 버립니다.', '화면 밖 빨간 화살표는 사격 중인 적의 방향입니다.', '우클릭을 누르고 있으면 조준 방향으로 멀리 봅니다.', 'T로 문 밑을 미러로 확인하면 방 안이 보입니다.'];
export function loading(m) { // 배치 로딩 화면 (작전명·목표·팁)
  const el = $('#load'); const ob = objectivesOf(m);
  el.innerHTML = `<div class="ldc"><div class="ldk">DEPLOYING // ${m.id.toUpperCase()}</div><h1>${m.name}</h1><p>${m.brief}</p>
    <div class="ldg"><div><h3>작전 목표</h3>${ob.map(([a, b], i) => `<div class="lob"><kbd>${i + 1}</kbd><b>${a}</b><small>${b}</small></div>`).join('')}</div>
    <div><h3>교전 수칙</h3>${ROE.map((r) => `<div class="lroe">— ${r}</div>`).join('')}<h3>현장 팁</h3><div class="ltip">${TIPS[(Math.random() * TIPS.length) | 0]}</div></div></div>
    <div class="ldb"><i></i></div><div class="lds">분대 투입 중…</div></div>`;
  el.style.display = 'flex'; el.classList.remove('out');
  return new Promise((res) => { requestAnimationFrame(() => el.classList.add('go')); setTimeout(() => { res(); el.classList.add('out'); setTimeout(() => { el.style.display = 'none'; el.classList.remove('go', 'out'); }, 700); }, 1900); });
}
export function menu(save, missions, onStart, onChange, hooks = {}) {
  const el = $('#menu'); el.style.display = 'block'; el.className = 'lobby';
  let sel = 0, mi = 0, gv = false, scr = booted || location.search.includes('bot') ? 'ops' : 'title', prev = 'team'; booted = true;
  { const f = missions.findIndex((m, i) => !save.best[m.id] && !(i > 0 && !save.best[missions[i - 1].id])); mi = f < 0 ? 0 : f; }
  const pxOn = () => !!(hooks.px && hooks.px.get());
  const count = (rows, ch) => rows.join('').split(ch).length - 1;
  const locked = (i) => i > 0 && !save.best[missions[i - 1].id];
  const avg = () => (save.ops.reduce((a, b) => a + b.lvl, 0) / 4).toFixed(1), done = () => missions.filter((m) => save.best[m.id]).length;
  const go = (s) => { if (s === 'armory') { prev = scr === 'armory' ? prev : scr; gv = true; } else gv = false; scr = s; hooks.view && hooks.view(s === 'title' ? 'title' : s === 'ops' || s === 'settings' || s === 'credits' ? 'ops' : 'team'); gvSync(); sfx.click && sfx.click(); draw(); };
  const gvSync = () => { const o = save.ops[sel]; hooks.gunView && hooks.gunView(gv, o.weapon, modsOf(o, o.weapon)); };
  const nav = (meta = '') => `<div class="tnav"><button class="tbk" data-go="title"><kbd>Esc</kbd>메인</button><div class="tlg">TIER ONE<small>CQB // ALPHA</small></div>
    <div class="ttabs">${[['ops', '작전', 'OPERATIONS'], ['team', '대원', 'ROSTER'], ['armory', '무기고', 'ARMORY'], ['settings', '설정', 'SETTINGS']].map(([k, a, b]) => `<button class="${scr === k ? 'on' : ''}" data-go="${k}">${a}<small>${b}</small></button>`).join('')}</div>
    <div class="tmeta">${meta || `<span>팀 평균 <b>Lv.${avg()}</b></span><span>작전 <b>${done()}/${missions.length}</b></span><span>누적 제압 <b>${save.ops.reduce((a, b) => a + (b.kills || 0), 0)}</b></span>`}</div></div>`;
  const drawTitle = () => {
    el.innerHTML = `<div class="ttl-l"><div class="tlogo">TIER ONE<small>CLOSE QUARTERS BATTLE</small></div>
      <nav class="tmenu">${[['ops', '작전 개시', 'OPERATIONS', `${done()}/${missions.length} 완료`], ['team', '대원 편성', 'ROSTER', `평균 Lv.${avg()}`], ['armory', '무기고', 'ARMORY', '무기 커스텀'], ['settings', '설정', 'SETTINGS', '음량 · 무전'], ['px', '그래픽 모드', 'RENDER', pxOn() ? '2D 픽셀' : '3D'], ['credits', '크레딧', 'CREDITS', 'CC0 · CC-BY']].map(([k, a, b, c], i) => `<button ${k === 'px' ? 'data-px="1"' : `data-go="${k}"`}><i>0${i + 1}</i><span>${a}<small>${b}</small></span><em>${c}</em></button>`).join('')}</nav>
      <div class="tfoot">ALPHA ELEMENT · 대테러 1급 분대 <span>v0.9 · Enter 작전 개시</span></div></div>`;
  };
  const drawOps = () => {
    const m = missions[mi], ob = objectivesOf(m), hasHeavy = /hvt|bomb/.test((m.extra || []).join());
    el.innerHTML = nav() + `<section class="opl"><div class="ph"><b>작전 목록</b><span>${missions.length} OPS</span></div>
      ${missions.map((x, i) => { const lk = locked(i), g = save.best[x.id]; return `<button class="opc${i === mi ? ' on' : ''}${lk ? ' lk' : ''}" data-mi="${i}"><i>${String(i + 1).padStart(2, '0')}</i><span><b>${x.name.replace(/^작전 \d+ — /, '')}</b><small>${lk ? '잠김 — 이전 작전 완료 필요' : g ? '완료 · 최고 등급 ' + g : '신규 작전'}</small></span><em class="${g ? 'g' : ''}">${lk ? '🔒' : g || 'NEW'}</em></button>`; }).join('')}</section>
      <section class="opm"><div class="ph"><b>작전 지역 평면도</b><span>정찰 정보 · 적 위치 미확인</span></div><div class="mapw big"><canvas id="mmap" width="760" height="470"></canvas><i class="tl"></i><i class="br"></i><em>● 진입 지점　<u class="d"></u> 문　<u class="l"></u> 잠김</em></div>
        <h2>${m.name}</h2><p>${m.brief}</p></section>
      <section class="opr"><div class="ph"><b>정보</b><span>INTEL</span></div>
        <div class="intel"><div><b>${count(m.rows, 'E') + count(m.rows, 'A')}</b>적대 추정</div><div><b>${count(m.rows, 'H')}</b>인질</div><div><b>${count(m.rows, 'D') + count(m.rows, 'L')}</b>출입문</div><div><b class="${hasHeavy ? 'r' : ''}">${'■'.repeat(Math.round((m.diff || 1) * 3))}</b>위협</div></div>
        <div class="sec">작전 목표</div>${ob.map(([a, b], i) => `<div class="lob"><kbd>${i + 1}</kbd><b>${a}</b><small>${b}</small></div>`).join('')}
        <div class="sec">교전 수칙</div>${ROE.map((r) => `<div class="lroe">— ${r}</div>`).join('')}
        <div class="sec">난이도</div><button class="hdb${save.hard ? ' on' : ''}${save.best[m.id] ? '' : ' off'}" data-hard="1"><b>하드 ${save.hard ? 'ON' : 'OFF'}</b><small>${save.best[m.id] ? '적 반응·명중·체력↑ · XP ×1.5' + (save.best[m.id + '_h'] ? ' · 최고 ' + save.best[m.id + '_h'] : '') : '이 작전을 한 번 완료하면 열립니다'}</small></button>
        <div class="sec">화면</div><div class="pxt"><button class="${pxOn() ? '' : 'on'}" data-pxv="0">3D</button><button class="${pxOn() ? 'on' : ''}" data-pxv="1">2D 픽셀</button></div>
        <div class="sec">투입 분대</div><div class="sqd">${save.ops.map((p, i) => `<button data-op="${i}" data-go="team"><b>${p.call}</b><span>${p.role} · Lv.${p.lvl}</span><small>${WEAPONS[p.weapon].name}</small></button>`).join('')}</div></section>
      <div class="lb-bot">${locked(mi) ? '<button class="deploy off"><small>LOCKED</small>이전 작전 완료 필요</button>' : `<button class="deploy" data-start="${mi}"><small>ENTER · DEPLOY</small>작전 개시<i>▶</i></button>`}</div>`;
    drawMap($('#mmap'), m.rows);
  };
  const drawTeam = () => {
    const o = save.ops[sel];
    el.innerHTML = nav() + `<section class="pn left ros"><div class="ph"><b>분대 명단</b><span>ALPHA ELEMENT</span></div>
      ${save.ops.map((p, i) => `<button class="rrow${i === sel ? ' on' : ''}" data-op="${i}"><kbd>${i + 1}</kbd><span><b>${p.call} · ${p.name}</b><small>${p.role} · ${WEAPONS[p.weapon].name} · ${ARMORS[p.armor].name.split(' ').pop()}</small></span><em>Lv.${p.lvl}${p.sp ? '<i>SP ' + p.sp + '</i>' : ''}</em><div class="rxp"><i style="width:${(p.xp / xpNeed(p.lvl)) * 100}%"></i></div></button>`).join('')}
      <div class="sec">분대 특기</div>${save.ops.map((p) => `<div class="lroe">— <b>${p.role}</b> ${ROLE_PERK[p.role]}</div>`).join('')}</section>
    <section class="pn right"><div class="ph"><b>${o.call}</b><span>${o.role} · Lv.${o.lvl}</span></div>
      <h2>${o.name}</h2><div class="xp"><i style="width:${(o.xp / xpNeed(o.lvl)) * 100}%"></i></div><div class="perk">특기 — ${ROLE_PERK[o.role]}<span>XP ${o.xp} / ${xpNeed(o.lvl)}</span></div>
      <div class="sec">능력치 ${o.sp ? `<em>배분 가능 ${o.sp}</em>` : ''}</div>
      ${['aim', 'react', 'vit'].map((k) => `<div class="stat"><span>${statName[k]}<small>${statDesc[k]}</small></span><div class="pips">${Array.from({ length: 8 }, (_, n) => `<i class="${n < o[k] ? 'on' : ''}"></i>`).join('')}</div>${o.sp > 0 && o[k] < 8 ? `<button data-up="${k}">+</button>` : '<s></s>'}</div>`).join('')}
      <div class="sec">주무기 <button class="gcust" data-go="armory">무기 커스텀 ▸</button></div><div class="tiles">${PRIMARIES.map((id) => { const x = WEAPONS[id]; const lk = o.weapon !== id && o.lvl < (UNLOCK[id] || 0); return `<button class="tile${o.weapon === id ? ' on' : ''}${lk ? ' lock' : ''}" ${lk ? '' : `data-w="${id}"`}><b>${x.name}</b><small>${lk ? '해금: 대원 Lv.' + UNLOCK[id] : x.desc}</small><div class="wb"><span>위력</span>${bar(x.dmg * (x.pellets || 1) / 160)}<span>연사</span>${bar(x.rpm / 950)}<span>정확</span>${bar(1 - x.spread / 0.12)}<span>정숙</span>${bar(1 - x.noise / 28)}</div></button>`; }).join('')}</div>
      <div class="sec">방호구</div><div class="tiles two">${Object.keys(ARMORS).map((id) => { const lk = o.armor !== id && o.lvl < (UNLOCK[id] || 0); return `<button class="tile${o.armor === id ? ' on' : ''}${lk ? ' lock' : ''}" ${lk ? '' : `data-a="${id}"`}><b>${ARMORS[id].name}</b><small>${lk ? '해금: 대원 Lv.' + UNLOCK[id] : ARMORS[id].desc}</small></button>`; }).join('')}</div></section>
    <div class="lb-bot"><button class="deploy" data-go="ops"><small>NEXT</small>작전 선택<i>▶</i></button></div>`;
  };
  const drawSettings = () => {
    const row = (id, name, v) => `<label class="srow"><span>${name}</span><input id="s-${id}" type="range" min="0" max="1" step="0.05" value="${v}"><b>${Math.round(v * 100)}</b></label>`;
    el.innerHTML = nav() + `<section class="cpn"><div class="ph"><b>설정</b><span>SETTINGS</span></div>
      <div class="sec">그래픽</div><div class="pxt"><button class="${pxOn() ? '' : 'on'}" data-pxv="0">3D 렌더</button><button class="${pxOn() ? 'on' : ''}" data-pxv="1">2D 픽셀아트</button></div>
      <div class="sec">3D 품질</div><div class="pxt">${[[2, '최고'], [1, '보통'], [0, '성능']].map(([v, n]) => `<button class="${GFX.q === v ? 'on' : ''}" data-gfx="${v}">${n}</button>`).join('')}</div>
      <div class="sec">오디오</div>${row('vol', '전체 음량', getVolume())}${row('mus', '음악', getMusicVol ? getMusicVol() : 0.5)}${row('vov', '무전 음성', getVoiceVol ? getVoiceVol() : 1)}${row('nzv', '무전 잡음', getRadioNoise ? getRadioNoise() : 0.5)}
      <div class="sec">무전</div><label class="srow"><span>무전 대사</span><select id="s-chat">${[['2', '전부'], ['1', '핵심만'], ['0', '끔']].map(([v, n]) => `<option value="${v}" ${String(getChatter ? getChatter() : 2) === v ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      <div class="sec">조작</div><div class="keys">${[['WASD', '이동'], ['마우스', '조준 · 사격'], ['우클릭', '멀리 보기'], ['휠', '줌'], ['Shift', '질주'], ['R', '재장전'], ['Q', '무기 교체'], ['F', '상호작용'], ['V', '투항 권고'], ['G', '섬광탄 (길게=거리)'], ['H', '구급'], ['X', '대기 · 집결'], ['C', '팀 이동'], ['T', '문 밑 미러'], ['1~4', '문 앞 분대 지시'], ['Esc', '일시 정지']].map(([k, d]) => `<div><kbd>${k}</kbd>${d}</div>`).join('')}</div>
      <div class="sec">데이터</div><button class="sbtn" data-reset="1">진행 상황 초기화</button></section>`;
  };
  const drawCredits = () => {
    el.innerHTML = nav() + `<section class="cpn"><div class="ph"><b>크레딧</b><span>CREDITS · LICENSES</span></div><pre class="crd">불러오는 중…</pre></section>`;
    fetch('CREDITS.txt').then((r) => r.text()).then((t) => { const p = el.querySelector('.crd'); if (p) p.textContent = t; }).catch(() => {});
  };
  const drawGV = () => { // 무기 커스텀 화면: 총을 가운데 크게, 좌측 능력치 · 우측 부착물 슬롯
    const o = save.ops[sel], wid = o.weapon, base = applyMods(WEAPONS[wid], {}), md = modsOf(o, wid), cur = applyMods(WEAPONS[wid], md), B = statBars(base), C = statBars(cur);
    el.innerHTML = `<div class="gv-drag"></div>` + nav(`<span>${o.call} · ${o.name}</span><span>${o.role}</span>`) + `
    <section class="pn left gvl"><div class="ph"><b>무기</b><span>${save.ops.map((p, i) => `<button class="gop${i === sel ? ' on' : ''}" data-op="${i}">${i + 1}</button>`).join('')}</span></div>
      <div class="gvw">${PRIMARIES.map((id) => { const lk = wid !== id && o.lvl < (UNLOCK[id] || 0); return `<button class="${wid === id ? 'on' : ''}${lk ? ' lock' : ''}" ${lk ? 'disabled' : `data-w="${id}"`}>${WEAPONS[id].name.split(' ')[0]}</button>`; }).join('')}</div>
      <h2>${WEAPONS[wid].name}</h2><p>${WEAPONS[wid].desc || ''}</p>
      <div class="sec">성능 <em>기본 대비</em></div>
      ${C.map(([n, v], i) => { const b = B[i][1], d = v - b; return `<div class="gst"><span>${n}</span><i class="g2"><i style="width:${Math.round(Math.min(v, b) * 100)}%"></i>${Math.abs(d) > 0.004 ? `<i class="${d > 0 ? 'up' : 'dn'}" style="left:${Math.round(Math.min(v, b) * 100)}%;width:${Math.round(Math.abs(d) * 100)}%"></i>` : ''}</i><b class="${d > 0.004 ? 'up' : d < -0.004 ? 'dn' : ''}">${d > 0.004 ? '▲' : d < -0.004 ? '▼' : ''}</b></div>`; }).join('')}
      <div class="gnum"><span>장탄 <b>${cur.mag}</b></span><span>재장전 <b>${cur.reload.toFixed(1)}s</b></span><span>소음 <b>${Math.round(cur.noise)}m</b></span><span>사거리 <b>${Math.round(cur.range)}m</b></span></div></section>
    <section class="pn right gvr"><div class="ph"><b>부착물</b><span>${SLOTS.length} 슬롯</span></div>
      ${SLOTS.map((s) => `<div class="gsl"><div class="gsh">${s.name}<small>${(s.opts.find((x) => x.id === md[s.k]) || s.opts[0]).d}</small></div><div class="gch">${s.opts.map((x) => `<button class="${md[s.k] === x.id ? 'on' : ''}${s.k === 'color' ? ' col c-' + x.id : ''}" data-sk="${s.k}" data-sv="${x.id}">${s.k === 'color' ? '<i></i>' : ''}${x.name}</button>`).join('')}</div></div>`).join('')}
      <div class="gft"><button data-greset="1">초기화</button><span>드래그 회전 · 휠 확대</span></div></section>
    <div class="lb-bot"><button class="gback" data-go="${prev}"><kbd>Esc</kbd> 돌아가기</button></div>`;
    const dz = el.querySelector('.gv-drag'); let px = null, py = 0;
    dz.onpointerdown = (e) => { px = e.clientX; py = e.clientY; dz.setPointerCapture(e.pointerId); };
    dz.onpointermove = (e) => { if (px == null) return; hooks.gunDrag && hooks.gunDrag(e.clientX - px, e.clientY - py); px = e.clientX; py = e.clientY; };
    dz.onpointerup = () => { px = null; }; dz.onwheel = (e) => { hooks.gunZoom && hooks.gunZoom(e.deltaY); };
  };
  const draw = () => {
    el.className = 'lobby s-' + scr + (gv ? ' gvmode' : '');
    ({ title: drawTitle, ops: drawOps, team: drawTeam, armory: drawGV, settings: drawSettings, credits: drawCredits })[scr]();
  };
  const close = () => { el.style.display = 'none'; el.className = ''; removeEventListener('keydown', menuKey); };
  const pick = (i) => { sel = i; hooks.focus && hooks.focus(i); if (gv) gvSync(); draw(); };
  hooks.view && hooks.view(scr === 'title' ? 'title' : 'ops'); draw(); hooks.focus && hooks.focus(0);
  const start = (i) => { if (locked(i)) return; close(); onStart(i); };
  el.onclick = (e) => {
    const t = e.target.closest('button'); if (!t) return; const d = t.dataset, o = save.ops[sel];
    if (d.start !== undefined) return start(+d.start);
    if (d.op !== undefined) { sel = +d.op; hooks.focus && hooks.focus(sel); if (gv) gvSync(); if (d.go === undefined) return draw(); }
    if (d.gfx !== undefined) { setGfx(+d.gfx); sfx.click && sfx.click(); return draw(); }
    if (d.px || d.pxv !== undefined) { hooks.px && hooks.px.set(d.px ? !pxOn() : d.pxv === '1'); sfx.click && sfx.click(); return draw(); }
    if (d.go) return go(d.go);
    if (d.mi !== undefined) { mi = +d.mi; sfx.click && sfx.click(); return draw(); }
    if (d.reset) { if (confirm('모든 진행 상황(레벨·등급·장비)을 초기화할까요?')) { localStorage.clear(); location.reload(); } return; }
    if (d.sk) { o.mods = o.mods || {}; o.mods[o.weapon] = { ...modsOf(o, o.weapon), [d.sk]: d.sv }; gvSync(); hooks.gun && hooks.gun(sel, o.weapon, modsOf(o, o.weapon)); onChange(); draw(); return; }
    if (d.greset) { if (o.mods) delete o.mods[o.weapon]; gvSync(); hooks.gun && hooks.gun(sel, o.weapon, modsOf(o, o.weapon)); onChange(); draw(); return; }
    if (d.hard) { if (!save.best[missions[mi].id]) return; save.hard = !save.hard; }
    if (d.up && o.sp > 0) { o.sp--; o[d.up]++; }
    if (d.w) { o.weapon = d.w; hooks.gun && hooks.gun(sel, d.w, modsOf(o, d.w)); if (gv) gvSync(); }
    if (d.a) o.armor = d.a;
    onChange(); draw();
  };
  el.oninput = (e) => { const id = e.target.id; if (!id.startsWith('s-')) return; const v = +e.target.value; ({ vol: setVolume, mus: setMusicVol, vov: setVoiceVol, nzv: setRadioNoise, chat: setChatter })[id.slice(2)]?.(v); const b = e.target.parentNode.querySelector('b'); if (b) b.textContent = Math.round(v * 100); };
  el.onchange = (e) => { if (e.target.id === 's-vov' || e.target.id === 's-nzv') voice('room-clear', '알파-2', true); if (e.target.id === 's-chat') setChatter(+e.target.value); };
  removeEventListener('keydown', menuKey);
  menuKey = (e) => {
    if (e.code === 'Escape') { if (scr === 'armory') return go(prev); if (scr !== 'title') return go('title'); return; }
    if (e.code === 'Enter') { if (scr === 'title') return go('ops'); if (scr === 'ops') return start(mi); if (scr === 'team') return go('ops'); return; }
    if (scr === 'team' && /^Digit[1-4]$/.test(e.code)) pick(+e.code[5] - 1);
    if (scr === 'ops' && (e.code === 'ArrowUp' || e.code === 'ArrowDown')) { mi = (mi + (e.code === 'ArrowDown' ? 1 : -1) + missions.length) % missions.length; draw(); }
  };
  addEventListener('keydown', menuKey);
}

export function debrief(res, rep, save, onBack) {
  const el = $('#debrief'); el.style.display = 'flex'; el.className = 'db2';
  const s = res.stats, mm = Math.floor(res.time / 60), ss = String(Math.floor(res.time % 60)).padStart(2, '0');
  const row = (k, v, cls = '') => `<div class="dr ${cls}"><span>${k}</span><b>${v}</b></div>`;
  const good = [['사살', s.kills], ['체포', s.arrests], ['인질 구출', s.rescued], s.intel ? ['증거물 회수', s.intel] : null, s.hvt ? ['핵심 인물 생포', '완료'] : null, s.defused ? ['폭발물 해체', '완료'] : null].filter(Boolean);
  const bad = [s.civKilled ? ['인질 사망', s.civKilled] : null, s.badKills ? ['교전 수칙 위반', s.badKills] : null, s.downs ? ['아군 부상', s.downs] : null, s.hvtKilled ? ['핵심 인물 사살', '감점'] : null].filter(Boolean);
  el.innerHTML = `<div class="dbw"><div class="dbh"><span>AFTER ACTION REPORT</span><span>${res.win ? 'MISSION COMPLETE' : 'MISSION FAILED'}</span></div>
    <div class="dbg"><div class="dgl"><div class="grade g${res.grade}">${res.grade}</div><h2 class="${res.win ? 'w' : 'l'}">${res.win ? '임무 완료' : '임무 실패'}</h2>
      <div class="dsc"><span>점수</span><b>${res.score}</b></div><div class="dsc"><span>소요 시간</span><b>${mm}:${ss}</b></div></div>
    <div class="dgm"><h3>작전 성과</h3>${good.map(([k, v]) => row(k, v)).join('')}${bad.length ? '<h3>감점 요인</h3>' + bad.map(([k, v]) => row(k, v, 'bad')).join('') : '<div class="dclean">— 교전 수칙 위반 없음 · 아군 피해 없음</div>'}</div>
    <div class="dgr"><h3>분대 보고</h3>${save.ops.map((o, i) => `<div class="dop"><div class="dot"><b>${o.call} · ${o.name}</b><span>${rep[i].ups ? `<em>LEVEL UP · Lv.${o.lvl}</em>` : 'Lv.' + o.lvl}</span></div><small>사살 ${res.ops[i].kills} · 체포 ${res.ops[i].arrests} · <em>+${rep[i].gain} XP</em></small><div class="rxp"><i style="width:${(o.xp / xpNeed(o.lvl)) * 100}%"></i></div></div>`).join('')}</div></div>
    <div class="dbf"><button id="back"><small>ENTER</small>기지 복귀 ▶</button></div></div>`;
  const back = () => { removeEventListener('keydown', k); el.style.display = 'none'; onBack(); };
  const k = (e) => { if (e.code === 'Enter' || e.code === 'Escape') back(); }; addEventListener('keydown', k);
  $('#back').onclick = back;
}
