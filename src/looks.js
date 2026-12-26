// 대원 의상: 전투복 무늬·재단, 장비 색, 헬멧, 얼굴 가리개, 투시경, 장갑, 전투화, 어깨 패치, 배낭. 대원마다 따로 저장된다
import * as THREE from 'three';
import { fabric } from './fabric.js';
import { FACE, BODY, SKIN, setHead } from './faces.js';
const v3 = (h) => { const c = new THREE.Color(h); return new THREE.Vector3(c.r, c.g, c.b); };
// 무늬: [이름, 방식, 다섯 색]  (방식은 fabric.js uCm)
export const PAT = {
  multi: ['혼합 지형', 0, [0x6d644f, 0x4e503e, 0x443b30, 0x2a2a24, 0x857d69]], wood: ['숲 디지털', 1, [0x55583c, 0x3c4329, 0x4b3c28, 0x1d1f18, 0x747455]], arid: ['사막', 0, [0x9a8866, 0x8a7654, 0x7a6547, 0x5f4d36, 0xb0a07e]], urban: ['도시 디지털', 1, [0x63686a, 0x4b5054, 0x383c40, 0x222528, 0x787c7d]],
  tiger: ['호랑이 줄', 2, [0x6a6a49, 0x4c5236, 0x5a4a32, 0x191a15, 0x7d7a58]], splin: ['각진 조각', 4, [0x6b6a58, 0x47503c, 0x55432f, 0x2b2f28, 0x85826c]], snow: ['설원', 0, [0x9a9e9e, 0x898f90, 0x767c7e, 0x4c5356, 0xaeb1af]], night: ['야간 조각', 4, [0x2b2f34, 0x202327, 0x363b41, 0x15171a, 0x454a50]],
  green: ['레인저 그린', 3, [0x4a5040]], coyote: ['코요테', 3, [0x7d6a4e]], black: ['검정', 3, [0x26282a]], grey: ['늑대 회색', 3, [0x5c6064]], navy: ['남색', 3, [0x263043]],
};
const COL = { green: 0x3d4233, coyote: 0x73603f, black: 0x1f2123, grey: 0x55595c, tan: 0x8d7a58, multi: 0x5d5a45, navy: 0x222b3c, snow: 0x9da1a2, slate: 0x30393f };
export const LOOK = {
  who: { n: '얼굴', o: FACE }, bod: { n: '체격', o: Object.entries(BODY).map(([k, b]) => [k, b[0]]) }, top: { n: '머리', o: [['helm', '헬멧'], ['cap', '모자'], ['bare', '맨머리']] }, cover: { n: '복면', o: [['bare', '맨얼굴'], ['half', '복면']] }, eye: { n: '고글', o: [['off', '없음'], ['on', '착용']] },
  uni: { n: '전투복', o: Object.entries(PAT).map(([k, p]) => [k, p[0]]) },
  cut: { n: '상의', o: [['std', '야전 상의'], ['shirt', '컴뱃 셔츠'], ['roll', '걷은 소매'], ['shroll', '셔츠 · 걷은 소매']] },
  gear: { n: '장비 색', o: [['green', '레인저 그린'], ['multi', '혼합 지형'], ['coyote', '코요테'], ['black', '검정'], ['grey', '회색'], ['same', '전투복과 같게']] },
  helm: { n: '헬멧 · 모자 색', o: [['std', '기본 커버'], ['same', '전투복과 같게'], ['green', '레인저 그린'], ['coyote', '코요테'], ['black', '검정'], ['grey', '회색'], ['snow', '설원']] },
  face: { n: '복면 색', o: [['std', '국방색'], ['black', '검정'], ['tan', '모래색'], ['grey', '회색'], ['skull', '해골 무늬'], ['navy', '남색']] },
  nv: { n: '투시경', o: [['quad', '4안'], ['dual', '2안'], ['off', '없음']] },
  glove: { n: '장갑', o: [['std', '기본'], ['black', '검정'], ['tan', '모래색'], ['green', '녹색']] },
  boot: { n: '전투화', o: [['std', '모래색'], ['black', '검정'], ['brown', '갈색'], ['green', '녹색']] },
  patch: { n: '어깨 패치', o: [['arrow', '화살'], ['shield', '방패'], ['bolt', '번개'], ['wing', '날개'], ['num', '번호']] },
  pack: { n: '배낭', o: [['on', '역할 배낭'], ['off', '없음']] },
};
const D = { who: 'o1', bod: 'std', top: 'helm', cover: 'bare', eye: 'off', uni: 'multi', cut: 'std', gear: 'green', helm: 'std', face: 'std', nv: 'quad', glove: 'std', boot: 'std', patch: 'arrow', pack: 'on' };
const PER = [{}, { bod: 'slim', cover: 'half', eye: 'on', uni: 'urban', gear: 'black', helm: 'black', boot: 'black' }, { bod: 'big', eye: 'on', uni: 'green', nv: 'dual' }, { top: 'cap', uni: 'arid', cut: 'roll', gear: 'coyote', helm: 'coyote' }, { bod: 'tall', top: 'cap', uni: 'tiger', gear: 'green', helm: 'green' }, { bod: 'big', top: 'bare', uni: 'coyote', cut: 'roll', gear: 'green', glove: 'tan' }, { bod: 'slim', uni: 'wood', cut: 'shroll', nv: 'off' }, { bod: 'stout', top: 'cap', uni: 'grey', gear: 'black', helm: 'black', boot: 'black' }]; // 저마다 다른 생김새
const VAR = [{}, { cut: 'shirt', face: 'black', glove: 'black' }, { helm: 'green', face: 'tan' }, { cut: 'roll', gear: 'coyote', glove: 'tan' }, { cut: 'shirt', helm: 'coyote', gear: 'coyote', face: 'skull' }, { face: 'grey', nv: 'dual', helm: 'green' }, { cut: 'shroll', glove: 'black', gear: 'multi' }, { helm: 'black', gear: 'black', face: 'black', cut: 'shirt' }]; // 같은 부대지만 저마다 조금씩 다르게
export const lookOf = (o, i = 0) => { const r = { ...D, ...VAR[i % 8], who: FACE[i % 8][0], ...PER[i % 8], ...(o && o.look) }; for (const k in LOOK) if (!LOOK[k].o.some((x) => x[0] === r[k])) r[k] = D[k]; return r; };
export const lookCSS = (slot, id) => { // 버튼 견본 색
  const g = (a) => `linear-gradient(115deg, ${a.map((c, i) => `#${c.toString(16).padStart(6, '0')} ${i * 100 / a.length}% ${(i + 1) * 100 / a.length}%`).join(',')})`;
  if (slot === 'uni') return PAT[id][2].length > 1 ? g(PAT[id][2]) : g([PAT[id][2][0]]); if (id === 'multi') return g(PAT.multi[2]); const c = id === 'brown' ? 0x4a3322 : id === 'skull' ? 0x2a2c2e : COL[id] ?? (id === 'std' ? ({ boot: 0x8d7458, glove: 0x6b6148, face: 0x4c5040 })[slot] : null); return id === 'std' && slot === 'helm' ? g([0x9a8c66, 0x6d5c42, 0x6c7348]) : c == null ? null : g([c]); };
// 모습 고르는 단추들. at(칸, 값) = 단추에 붙일 속성
export const lookRows = (o, i, at, ks = Object.keys(LOOK)) => { const L = lookOf(o, i); return ks.filter((k) => !(k === 'face' && L.cover !== 'half') && !(k === 'nv' && L.top !== 'helm') && !(k === 'cover' && L.top !== 'helm')).map((k) => { const s = LOOK[k], cur = s.o.find((x) => x[0] === L[k])[1], sw = !/cut|nv|patch|pack|who|bod|top|cover|eye/.test(k);
  return `<div class="lkr"><div class="lkh"><span>${s.n}</span><em>${sw ? cur : ''}</em></div><div class="${sw ? 'lks' : 'rls'}">${s.o.map(([id, n]) => { const c = sw ? (id === 'same' ? lookCSS('uni', L.uni) : lookCSS(k, id)) : null; return `<button class="${L[k] === id ? 'on' : ''}" ${at(k, id)} title="${n}" aria-label="${s.n} ${n}"${sw ? ` style="--c:${c}"` : ''}>${sw ? (id === 'same' ? '=' : '') : n}</button>`; }).join('')}</div></div>`; }).join(''); };
const MC = new Map(), pal = (id) => { const p = PAT[id] || PAT.green, a = p[2].map(v3); while (a.length < 5) a.push(a[0]); return { uCam: { value: a }, uCm: { value: p[1] } }; };
const solid = (hex) => ({ uCam: { value: Array(5).fill(v3(hex)) }, uCm: { value: 3 } });
function make(key, base, fn) { const k = base.uuid + key; if (!MC.has(k)) { const m = fn(base.clone()); m.name = base.name; m.userData = { ...base.userData }; MC.set(k, m); } return MC.get(k); }
const cloth = (m) => Object.assign(m, { roughness: 0.94, roughnessMap: null, metalness: 0, metalnessMap: null, envMapIntensity: 0.22 });
export function dress(mesh, look, rig, night, hd) { // 모델의 부위별 재질을 의상대로 바꾼다 (같은 선택끼리는 재질을 함께 쓴다)
  const L = look, same = L.uni, P = rig && rig.P0, el = P ? new THREE.Vector3(Math.abs(P.faL.x), P.faL.y, P.faL.z) : new THREE.Vector3(0.36, 1.25, 0), wr = P ? new THREE.Vector3(Math.abs(P.haL.x), P.haL.y, P.haL.z) : new THREE.Vector3(0.5, 1.07, 0.1);
  const gid = L.gear === 'same' ? same : L.gear, gsol = gid in PAT && PAT[gid][1] === 3 ? PAT[gid][2][0] : COL[gid] ?? PAT[gid][2][1], hid = L.helm === 'same' ? same : L.helm;
  mesh.traverse((o) => {
    if (!o.isMesh || !o.material) return; const b = o.userData.lk0 || o.material, n = b.name || ''; if (!/_op$|__/.test(n)) return; o.userData.lk0 = b; let m = b;
    if (/^uniform/.test(n)) m = make(`u${L.uni}${L.cut}${/roll/.test(L.cut) ? L.who : ''}`, b, (c) => { c.color.setRGB(1, 1, 1); return cloth(fabric(c, { k: 1.25, fit: 'opuni', u: { ...pal(L.uni), uPl: { value: v3(PAT[L.uni][1] === 3 ? PAT[L.uni][2][0] : PAT[L.uni][2][1]) }, uSk: { value: v3(SKIN[L.who] ?? 0x7d5a48) }, uCut: { value: new THREE.Vector2(/^sh/.test(L.cut) ? 1 : 0, /roll/.test(L.cut) ? 1 : 0) }, uEl: { value: el }, uWr: { value: wr } } })); });
    else if (/^gearcamo/.test(n)) m = make(`g${gid}`, b, (c) => { c.color.setRGB(1, 1, 1); return cloth(fabric(c, { k: 1.3, weave: 3, fit: 'opcamo', u: gid === 'multi' || PAT[gid] ? pal(gid) : solid(gsol) })); });
    else if (/^gearcloth/.test(n)) { if (gid !== 'green') m = make(`c${gid}`, b, (c) => cloth(fabric(c, { weave: 3, fit: 'opgear', u: { uGc: { value: new THREE.Vector4(...v3(gsol).toArray(), 1) } } }))); }
    else if (/^head/.test(n)) { if (hid !== 'std' || L.face !== 'std') m = make(`h${hid}${L.face}`, b, (c) => { const f = L.face === 'skull' ? 0x232527 : COL[L.face], q = fabric(c, { weave: 1, fit: 'ophead', u: { ...(hid === 'std' ? pal('multi') : PAT[hid] && hid !== 'snow' ? pal(hid) : hid === 'snow' ? pal('snow') : solid(COL[hid])), uHm: { value: new THREE.Vector4(0, 0, 0, hid === 'std' ? 0 : 1) }, uFc: { value: new THREE.Vector4(...v3(f ?? 0).toArray(), L.face === 'std' ? 0 : L.face === 'skull' ? 2 : 1) } } }); return q; }); }
    else if (/^glove|^boots/.test(n)) { const id = /^glove/.test(n) ? L.glove : L.boot; if (id !== 'std') m = make(`b${id}`, b, (c) => { c.color.set({ black: 0x3a3a3c, tan: 0xe8d2a4, green: 0x8d9a74, brown: 0x8a6446 }[id]); return c; }); }
    o.material = m;
    if (/^nvg/.test(n)) { o.visible = night || L.nv !== 'off'; const g = o.geometry; if (!g.userData.i4) { g.userData.i4 = g.index; const a = g.index.array, p = g.attributes.position, r = []; for (let i = 0; i < a.length; i += 3) { const x = Math.min(Math.abs(p.getX(a[i])), Math.abs(p.getX(a[i + 1])), Math.abs(p.getX(a[i + 2]))); if (x < 0.052) r.push(a[i], a[i + 1], a[i + 2]); } g.userData.i2 = new THREE.BufferGeometry().setIndex(r).index; }
      if (L.nv === 'dual') { if (!g.userData.g2) { const h = new THREE.BufferGeometry(); for (const k in g.attributes) h.setAttribute(k, g.attributes[k]); h.setIndex(g.userData.i2); h.boundingSphere = g.boundingSphere; h.boundingBox = g.boundingBox; h.userData = { ...g.userData, own: g }; g.userData.g2 = h; } o.geometry = g.userData.g2; } else if (g.userData.own) o.geometry = g.userData.own; }
  });
  setHead(mesh, rig, L, { hd, night, cap: hid === 'std' ? 0x6a5d44 : COL[hid] ?? PAT[hid][2][1] });
}
