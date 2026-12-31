// 대원 의상: 전투복 무늬·재단, 장비 색, 헬멧, 얼굴 가리개, 투시경, 장갑, 전투화, 어깨 패치, 배낭. 대원마다 따로 저장된다
import * as THREE from 'three';
import { fabric } from './fabric.js';
import { lodPick } from './lod.js';
import { FACE, BODY, SKIN, setHead } from './faces.js';
const v3 = (h) => { const c = new THREE.Color(h); return new THREE.Vector3(c.r, c.g, c.b); };
// 무늬: [이름, 방식, 다섯 색]  (방식은 fabric.js uCm)
export const PAT = {
  multi: ['혼합 지형', 0, [0x6d644f, 0x4e503e, 0x443b30, 0x2a2a24, 0x857d69]], wood: ['숲 디지털', 1, [0x55583c, 0x3c4329, 0x4b3c28, 0x1d1f18, 0x747455]], arid: ['사막', 0, [0x9a8866, 0x8a7654, 0x7a6547, 0x5f4d36, 0xb0a07e]], urban: ['도시 디지털', 1, [0x63686a, 0x4b5054, 0x383c40, 0x222528, 0x787c7d]],
  tiger: ['호랑이 줄', 2, [0x6a6a49, 0x4c5236, 0x5a4a32, 0x191a15, 0x7d7a58]], splin: ['각진 조각', 4, [0x6b6a58, 0x47503c, 0x55432f, 0x2b2f28, 0x85826c]], snow: ['설원', 0, [0x9a9e9e, 0x898f90, 0x767c7e, 0x4c5356, 0xaeb1af]], night: ['야간 조각', 4, [0x2b2f34, 0x202327, 0x363b41, 0x15171a, 0x454a50]],
  green: ['레인저 그린', 3, [0x4a5040]], coyote: ['코요테', 3, [0x7d6a4e]], black: ['검정', 3, [0x26282a]], grey: ['늑대 회색', 3, [0x5c6064]], navy: ['남색', 3, [0x263043]],
};
const COL = { green: 0x3d4233, coyote: 0x73603f, black: 0x1f2123, grey: 0x55595c, tan: 0x8d7a58, multi: 0x5d5a45, navy: 0x222b3c, snow: 0x9da1a2, slate: 0x30393f, olive: 0x4c5040 };
export const LOOK = {
  who: { n: '얼굴', o: FACE }, bod: { n: '체격', o: Object.entries(BODY).map(([k, b]) => [k, b[0]]) }, top: { n: '머리', o: [['helm', '헬멧'], ['cap', '모자'], ['bare', '맨머리']] }, cover: { n: '복면', o: [['bare', '맨얼굴'], ['half', '복면'], ['gaiter', '목토시'], ['neck', '목토시 내림']] }, eye: { n: '고글', o: [['off', '없음'], ['on', '착용']] },
  uni: { n: '전투복', o: Object.entries(PAT).map(([k, p]) => [k, p[0]]) },
  cut: { n: '상의', o: [['std', '야전 상의'], ['shirt', '컴뱃 셔츠'], ['roll', '걷은 소매'], ['shroll', '셔츠 · 걷은 소매']] },
  gear: { n: '장비 색', o: [['green', '레인저 그린'], ['multi', '혼합 지형'], ['coyote', '코요테'], ['black', '검정'], ['grey', '회색'], ['same', '전투복과 같게']] },
  helm: { n: '헬멧 · 모자 색', o: [['std', '모래색'], ['same', '전투복과 같게'], ['green', '레인저 그린'], ['coyote', '코요테'], ['black', '검정'], ['grey', '회색'], ['snow', '설원']] },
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
  if (slot === 'uni') return PAT[id][2].length > 1 ? g(PAT[id][2]) : g([PAT[id][2][0]]); if (id === 'multi') return g(PAT.multi[2]); const c = id === 'brown' ? 0x4a3322 : id === 'skull' ? 0x2a2c2e : COL[id] ?? (id === 'std' ? ({ boot: 0x8d7458, glove: 0x6b6148, face: 0x4c5040 })[slot] : null); return id === 'std' && slot === 'helm' ? g([COL.tan]) : c == null ? null : g([c]); };
// 모습 고르는 단추들. at(칸, 값) = 단추에 붙일 속성
export const lookRows = (o, i, at, ks = Object.keys(LOOK)) => { const L = lookOf(o, i); return ks.filter((k) => !(k === 'face' && L.cover === 'bare') && !(k === 'nv' && L.top !== 'helm')).map((k) => { const s = LOOK[k], cur = s.o.find((x) => x[0] === L[k])[1], sw = !/cut|nv|patch|pack|who|bod|top|cover|eye/.test(k);
  return `<div class="lkr"><div class="lkh"><span>${s.n}</span><em>${sw ? cur : ''}</em></div><div class="${sw ? 'lks' : 'rls'}">${s.o.map(([id, n]) => { const c = sw ? (id === 'same' ? lookCSS('uni', L.uni) : lookCSS(k, id)) : null; return `<button class="${L[k] === id ? 'on' : ''}" ${at(k, id)} title="${n}" aria-label="${s.n} ${n}"${sw ? ` style="--c:${c}"` : ''}>${sw ? (id === 'same' ? '=' : '') : n}</button>`; }).join('')}</div></div>`; }).join(''); };
const MC = new Map(), pal = (id) => { const p = PAT[id] || PAT.green, a = p[2].map(v3); while (a.length < 5) a.push(a[0]); return { uCam: { value: a }, uCm: { value: p[1] } }; };
const solid = (hex) => ({ uCam: { value: Array(5).fill(v3(hex)) }, uCm: { value: 3 } });
function make(key, base, fn) { const k = base.uuid + key; if (!MC.has(k)) { const m = fn(base.clone()); m.name = base.name; m.userData = { ...base.userData }; MC.set(k, m); } return MC.get(k); }
const main = (id) => v3(PAT[id] ? PAT[id][2][PAT[id][1] === 3 ? 0 : 1] : COL[id] ?? 0x4a5040), mul = (a, k) => a.clone().multiplyScalar(k), cam = (id) => (PAT[id] ? pal(id) : solid(COL[id] ?? 0x4a5040));
// 회색으로 구운 바탕에 색을 입힌다. 그림의 부위 마스크: 빨강 = 무늬나 장비 색, 초록 = 끈·신축 원단(g), 파랑 = 플라스틱·덧댐(b)
const kit = (c, p, { g = null, b, weave = 3, st = 0.8, env = 0.25, skull = 0 }) => { const t = c.emissiveMap; c.emissiveMap = null; c.color.setRGB(1, 1, 1); c.metalness = 0; c.envMapIntensity = env; c.side = THREE.DoubleSide; return fabric(c, { weave, fit: 'opkit', cr: 0.35, u: { ...p, tMk: { value: t }, uG: { value: g || new THREE.Vector3(-1, 0, 0) }, uBl: { value: b }, uKt: { value: new THREE.Vector2(st, skull) } } }); };
export function dress(mesh, look, rig, night, hd) { // 모델의 부위별 재질을 의상대로 바꾼다 (같은 선택끼리는 재질을 함께 쓴다)
  const L = look, gid = L.gear === 'same' ? L.uni : L.gear, hid = L.helm === 'same' ? L.uni : L.helm, hh = hid === 'std' ? 'tan' : hid, fid = L.face === 'std' ? 'olive' : L.face, roll = /roll/.test(L.cut), shirt = /^sh/.test(L.cut);
  mesh.traverse((o) => {
    if (!o.isMesh || !o.material) return; const b = o.userData.lk0 || o.material, n = b.name || ''; if (!/_op$|__/.test(n)) return; o.userData.lk0 = b; let m = b;
    if (/^uniform/.test(n)) { m = make(`u${L.uni}${shirt ? 1 : 0}`, b, (c) => kit(c, pal(L.uni), { g: shirt ? main(L.uni) : null, b: mul(main(L.uni), 0.72), weave: 1, st: 1, env: 0.22, skull: -2 })); if (n !== 'uniform_op') o.visible = (n === 'uniform_roll_op') === roll; }
    else if (/^skin/.test(n)) { o.visible = roll; m = make(`s${L.who}`, b, (c) => { c.emissiveMap = null; c.envMapIntensity = 0.3; c.color.set(SKIN[L.who] ?? 0x7d5a48).multiplyScalar(2); return c; }); }
    else if (/^gear/.test(n)) m = make(`g${gid}`, b, (c) => kit(c, cam(gid), { g: mul(main(gid), 0.82), b: mul(main(gid), 0.7) }));
    else if (/^(mask|gaiter)/.test(n)) m = make(`f${fid}`, b, (c) => { const k = fid === 'skull' ? v3(0x232527) : main(fid); c.normalScale.set(0.6, 0.6); return kit(c, solid('#' + new THREE.Color(k.x, k.y, k.z).getHexString()), { g: k, b: k, weave: 2, st: 1.2, env: 0.2, skull: fid === 'skull' && !/neck/.test(n) ? 1 : 0 }); });
    else if (/^(helm|cap|hset)/.test(n)) { const hs = /^hset/.test(n), cap = /^cap/.test(n); m = make(`h${hs ? gid : hh}`, b, (c) => (hs ? kit(c, solid(0x343a2c), { g: v3(0x2d3227), b: v3(0x2f3329), st: 0.2, env: 0.35 }) : kit(c, cam(hh), { g: mul(main(hh), 0.7), b: mul(main(hh), 0.62), st: cap ? 0.9 : 0.15, env: cap ? 0.22 : 0.35, skull: cap ? 0 : -1 }))); }
    else if (/^glove|^boots/.test(n)) { const id = /^glove/.test(n) ? L.glove : L.boot; if (id !== 'std') m = make(`b${id}`, b, (c) => { c.color.set({ black: 0x3a3a3c, tan: 0xe8d2a4, green: 0x8d9a74, brown: 0x8a6446 }[id]); return c; }); }
    o.material = m;
    if (/^nvg/.test(n)) { o.visible = night || L.nv !== 'off'; const g = o.geometry.userData.own || o.geometry; if (L.nv === 'dual') { if (!g.userData.g2) { const p = g.attributes.position, h = g.userData.g2 = lodPick(g, (a, d, e) => Math.max(Math.abs(p.getX(a)), Math.abs(p.getX(d)), Math.abs(p.getX(e))) < 0.056); h.userData.own = g; } o.geometry = g.userData.g2; } else o.geometry = g; }
  });
  setHead(mesh, rig, L, { hd, night });
}
