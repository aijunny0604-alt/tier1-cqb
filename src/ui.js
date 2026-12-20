// HUD · 메뉴 · 결과 화면 (DOM)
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
let menuKey = null;
export function menu(save, missions, onStart, onChange, hooks = {}) {
  const el = $('#menu'); el.style.display = 'block'; el.className = 'lobby';
  let sel = 0, mi = 0, gv = false;
  const count = (rows, ch) => rows.join('').split(ch).length - 1;
  const locked = (i) => i > 0 && !save.best[missions[i - 1].id];
  const gvSync = () => { const o = save.ops[sel]; hooks.gunView && hooks.gunView(gv, o.weapon, modsOf(o, o.weapon)); };
  const drawGV = () => { // 무기 커스텀 화면: 총을 가운데 크게, 좌측 능력치 · 우측 부착물 슬롯
    const o = save.ops[sel], wid = o.weapon, base = applyMods(WEAPONS[wid], {}), md = modsOf(o, wid), cur = applyMods(WEAPONS[wid], md), B = statBars(base), C = statBars(cur);
    el.innerHTML = `<div class="gv-drag"></div>
    <div class="lb-top"><div class="logo">TIER ONE<small>ARMORY // WEAPON CUSTOM</small></div><div class="meta"><span>무기 커스텀</span><span>${o.call} · ${o.name}</span></div></div>
    <section class="pn left gvl"><div class="ph"><b>무기</b><span>${o.role}</span></div>
      <div class="gvw">${PRIMARIES.map((id) => { const lk = wid !== id && o.lvl < (UNLOCK[id] || 0); return `<button class="${wid === id ? 'on' : ''}${lk ? ' lock' : ''}" ${lk ? 'disabled' : `data-w="${id}"`}>${WEAPONS[id].name.split(' ')[0]}</button>`; }).join('')}</div>
      <h2>${WEAPONS[wid].name}</h2><p>${WEAPONS[wid].desc || ''}</p>
      <div class="sec">성능 <em>기본 대비</em></div>
      ${C.map(([n, v], i) => { const b = B[i][1], d = v - b; return `<div class="gst"><span>${n}</span><i class="g2"><i style="width:${Math.round(Math.min(v, b) * 100)}%"></i>${Math.abs(d) > 0.004 ? `<i class="${d > 0 ? 'up' : 'dn'}" style="left:${Math.round(Math.min(v, b) * 100)}%;width:${Math.round(Math.abs(d) * 100)}%"></i>` : ''}</i><b class="${d > 0.004 ? 'up' : d < -0.004 ? 'dn' : ''}">${d > 0.004 ? '▲' : d < -0.004 ? '▼' : ''}</b></div>`; }).join('')}
      <div class="gnum"><span>장탄 <b>${cur.mag}</b></span><span>재장전 <b>${cur.reload.toFixed(1)}s</b></span><span>소음 <b>${Math.round(cur.noise)}m</b></span><span>사거리 <b>${Math.round(cur.range)}m</b></span></div></section>
    <section class="pn right gvr"><div class="ph"><b>부착물</b><span>${SLOTS.length} 슬롯</span></div>
      ${SLOTS.map((s) => `<div class="gsl"><div class="gsh">${s.name}<small>${(s.opts.find((x) => x.id === md[s.k]) || s.opts[0]).d}</small></div><div class="gch">${s.opts.map((x) => `<button class="${md[s.k] === x.id ? 'on' : ''}${s.k === 'color' ? ' col c-' + x.id : ''}" data-sk="${s.k}" data-sv="${x.id}">${s.k === 'color' ? '<i></i>' : ''}${x.name}</button>`).join('')}</div></div>`).join('')}
      <div class="gft"><button data-greset="1">초기화</button><span>드래그 회전 · 휠 확대</span></div></section>
    <div class="lb-bot"><button class="gback" data-gvx="1"><kbd>Esc</kbd> 준비실로 돌아가기</button></div>`;
    const dz = el.querySelector('.gv-drag'); let px = null, py = 0;
    dz.onpointerdown = (e) => { px = e.clientX; py = e.clientY; dz.setPointerCapture(e.pointerId); };
    dz.onpointermove = (e) => { if (px == null) return; hooks.gunDrag && hooks.gunDrag(e.clientX - px, e.clientY - py); px = e.clientX; py = e.clientY; };
    dz.onpointerup = () => { px = null; }; dz.onwheel = (e) => { hooks.gunZoom && hooks.gunZoom(e.deltaY); };
  };
  const draw = () => {
    el.classList.toggle('gvmode', gv); if (gv) return drawGV();
    const m = missions[mi], o = save.ops[sel], w = WEAPONS[o.weapon];
    const avg = (save.ops.reduce((a, b) => a + b.lvl, 0) / 4).toFixed(1), tk = save.ops.reduce((a, b) => a + (b.kills || 0), 0);
    el.innerHTML = `
    <div class="lb-top"><div class="logo">TIER ONE<small>CQB // ALPHA ELEMENT</small></div><div class="meta"><span>준비실</span><span>팀 평균 <b>Lv.${avg}</b></span><span>누적 제압 <b>${tk}</b></span></div></div>
    <section class="pn left"><div class="ph"><b>작전 브리핑</b><span>${String(mi + 1).padStart(2, '0')} / ${String(missions.length).padStart(2, '0')}</span></div>
      <div class="mapw"><canvas id="mmap" width="372" height="236"></canvas><i class="tl"></i><i class="br"></i><em>● 진입 지점　<u class="d"></u> 문　<u class="l"></u> 잠김</em></div>
      <h2>${m.name}</h2><p>${m.brief}</p>
      <div class="intel"><div><b>${count(m.rows, 'E') + count(m.rows, 'A')}</b>적대 추정</div><div><b>${count(m.rows, 'H')}</b>인질</div><div><b>${count(m.rows, 'D') + count(m.rows, 'L')}</b>출입문</div><div><b class="${save.best[m.id] ? 'on' : ''}">${save.best[m.id] || '—'}</b>최고 등급</div></div>
      <div class="nav"><button data-m="-1">◀ 이전 작전</button><button data-hard="1" class="${save.hard ? 'hon' : ''}${save.best[m.id] ? '' : ' off'}" title="클리어한 작전만 · 적 반응·명중·체력↑ · XP ×1.5">하드 ${save.hard ? 'ON' : 'OFF'}${save.best[m.id + '_h'] ? ' · ' + save.best[m.id + '_h'] : ''}</button><button data-m="1">다음 작전 ▶</button></div></section>
    <section class="pn right"><div class="ph"><b>${o.call}</b><span>${o.role} · Lv.${o.lvl}</span></div>
      <h2>${o.name}</h2><div class="xp"><i style="width:${(o.xp / xpNeed(o.lvl)) * 100}%"></i></div><div class="perk">특기 — ${ROLE_PERK[o.role]}<span>XP ${o.xp} / ${xpNeed(o.lvl)}</span></div>
      <div class="sec">능력치 ${o.sp ? `<em>배분 가능 ${o.sp}</em>` : ''}</div>
      ${['aim', 'react', 'vit'].map((k) => `<div class="stat"><span>${statName[k]}<small>${statDesc[k]}</small></span><div class="pips">${Array.from({ length: 8 }, (_, n) => `<i class="${n < o[k] ? 'on' : ''}"></i>`).join('')}</div>${o.sp > 0 && o[k] < 8 ? `<button data-up="${k}">+</button>` : '<s></s>'}</div>`).join('')}
      <div class="sec">주무기 <button class="gcust" data-gv="1">무기 커스텀 ▸</button></div><div class="tiles">${PRIMARIES.map((id) => { const x = WEAPONS[id]; const lk = o.weapon !== id && o.lvl < (UNLOCK[id] || 0); return `<button class="tile${o.weapon === id ? ' on' : ''}${lk ? ' lock' : ''}" ${lk ? '' : `data-w="${id}"`}><b>${x.name}</b><small>${lk ? '해금: 대원 Lv.' + UNLOCK[id] : x.desc}</small><div class="wb"><span>위력</span>${bar(x.dmg * (x.pellets || 1) / 160)}<span>연사</span>${bar(x.rpm / 950)}<span>정확</span>${bar(1 - x.spread / 0.12)}<span>정숙</span>${bar(1 - x.noise / 28)}</div></button>`; }).join('')}</div>
      <div class="sec">방호구</div><div class="tiles two">${Object.keys(ARMORS).map((id) => { const lk = o.armor !== id && o.lvl < (UNLOCK[id] || 0); return `<button class="tile${o.armor === id ? ' on' : ''}${lk ? ' lock' : ''}" ${lk ? '' : `data-a="${id}"`}><b>${ARMORS[id].name}</b><small>${lk ? '해금: 대원 Lv.' + UNLOCK[id] : ARMORS[id].desc}</small></button>`; }).join('')}</div></section>
    <div class="lb-bot"><div class="slots">${save.ops.map((p, i) => `<button class="slot${i === sel ? ' on' : ''}" data-op="${i}"><kbd>${i + 1}</kbd><b>${p.call}</b><span>${p.role}</span><small>Lv.${p.lvl} · ${WEAPONS[p.weapon].name}${p.sp ? ' · <em>SP ' + p.sp + '</em>' : ''}</small></button>`).join('')}</div>
      ${locked(mi) ? '<button class="deploy off"><small>LOCKED</small>이전 작전 완료 필요</button>' : `<button class="deploy" data-start="${mi}"><small>ENTER</small>작전 개시<i>▶</i></button>`}</div>
    <div class="lb-help">WASD 이동 · 마우스 조준/사격 · 우클릭 홀드 멀리 보기 · 휠 줌 · Shift 질주 · R 재장전 · Q 무기 교체 · F 상호작용 · V 투항 권고 · G 섬광탄(길게 눌러 거리 조절) · H 구급 · X 대기/집결 · C 팀 이동 · 문 앞 1~4 분대 지시</div>`;
    drawMap($('#mmap'), m.rows);
  };
  const close = () => { el.style.display = 'none'; el.className = ''; removeEventListener('keydown', menuKey); };
  const pick = (i) => { sel = i; hooks.focus && hooks.focus(i); draw(); };
  draw(); hooks.focus && hooks.focus(0);
  el.onclick = (e) => {
    const t = e.target.closest('button'); if (!t) return; const d = t.dataset, o = save.ops[sel];
    if (d.start !== undefined) { close(); onStart(+d.start); return; }
    if (d.gv) { gv = true; sfx.click && sfx.click(); gvSync(); draw(); return; }
    if (d.gvx) { gv = false; gvSync(); draw(); return; }
    if (d.sk) { o.mods = o.mods || {}; o.mods[o.weapon] = { ...modsOf(o, o.weapon), [d.sk]: d.sv }; gvSync(); hooks.gun && hooks.gun(sel, o.weapon, modsOf(o, o.weapon)); onChange(); draw(); return; }
    if (d.greset) { if (o.mods) delete o.mods[o.weapon]; gvSync(); hooks.gun && hooks.gun(sel, o.weapon, modsOf(o, o.weapon)); onChange(); draw(); return; }
    if (d.op !== undefined) return pick(+d.op);
    if (d.m) { mi = (mi + +d.m + missions.length) % missions.length; draw(); return; }
    if (d.hard) { save.hard = !save.hard; }
    if (d.up && o.sp > 0) { o.sp--; o[d.up]++; }
    if (d.w) { o.weapon = d.w; hooks.gun && hooks.gun(sel, d.w, modsOf(o, d.w)); if (gv) gvSync(); }
    if (d.a) o.armor = d.a;
    onChange(); draw();
  };
  el.onchange = null;
  removeEventListener('keydown', menuKey);
  menuKey = (e) => { if (gv) { if (e.code === 'Escape') { gv = false; gvSync(); draw(); } return; } if (e.code === 'Enter') { if (locked(mi)) return; close(); onStart(mi); } else if (/^Digit[1-4]$/.test(e.code)) pick(+e.code[5] - 1); else if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') { mi = (mi + (e.code === 'ArrowRight' ? 1 : -1) + missions.length) % missions.length; draw(); } };
  addEventListener('keydown', menuKey);
}

export function debrief(res, rep, save, onBack) {
  const el = $('#debrief'); el.style.display = 'flex';
  const s = res.stats, mm = Math.floor(res.time / 60), ss = String(Math.floor(res.time % 60)).padStart(2, '0');
  el.innerHTML = `<div class="panel"><h2>${res.win ? '임무 완료' : '임무 실패'}</h2><div class="grade g${res.grade}">${res.grade}</div>
    <div class="sum">점수 <b>${res.score}</b> · 소요 ${mm}:${ss}<br>사살 ${s.kills} · 체포 ${s.arrests} · 인질 구출 ${s.rescued}${s.civKilled ? ` · <i>인질 사망 ${s.civKilled}</i>` : ''}${s.badKills ? ` · <i>수칙 위반 ${s.badKills}</i>` : ''}${s.downs ? ` · <i>아군 부상 ${s.downs}</i>` : ''}${s.intel ? ` · 증거물 ${s.intel}` : ''}${s.hvt ? ' · <em>핵심 인물 생포</em>' : ''}${s.hvtKilled ? ' · <i>핵심 인물 사살</i>' : ''}${s.defused ? ' · <em>폭발물 해체</em>' : ''}</div>
    <table>${save.ops.map((o, i) => `<tr><td>${o.call} ${o.name}</td><td>사살 ${res.ops[i].kills}</td><td>체포 ${res.ops[i].arrests}</td><td>+${rep[i].gain} XP</td><td>${rep[i].ups ? `<em>레벨 업! Lv.${o.lvl}</em>` : 'Lv.' + o.lvl}</td></tr>`).join('')}</table>
    <button id="back">기지 복귀</button></div>`;
  $('#back').onclick = () => { el.style.display = 'none'; onBack(); };
}
