// 크레딧: public/CREDITS.txt 를 3D 모델 / 소리 / 글꼴 세 묶음으로 나눠 이름 · 만든 이 · 사용 조건으로 보인다. 글은 하나도 빼지 않는다(못 나눈 줄은 그대로)
const SND = /^-?\s*(audio|explosions|steps|guns|foley|voice|sfx|music|ambience|hiss)\b|FSD50K|Freesound|freesound|^- 소리|무전 음성|총성/, M3 = /100STYLE|models\/|로딩 그림|Animation Library|animations/, FNT = /Pretendard|Barlow|meshoptimizer|Fonts/;
const HS = /소리|음악|효과음|음성|폴리\(|환경음/, LIC = /CC[- ]BY 4\.0|Attribution 4\.0|CC0(?: 1\.0)?|MIT|Apache-2\.0|SIL Open Font License 1\.1/;
const es = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;'), lic = (s) => { const m = s.match(LIC); return m ? m[0].replace('CC-BY', 'CC BY').replace('Attribution 4.0', 'CC BY 4.0').replace('SIL Open Font License 1.1', 'SIL OFL 1.1') : ''; };
export const CT = [['m', '3D 모델'], ['s', '소리'], ['f', '글꼴']];
let txt = null, tab = 'm';
export const loadCredits = () => (txt ? Promise.resolve(txt) : fetch('CREDITS.txt').then((r) => r.text()).then((t) => (txt = t)));
export function parse(t) {
  const G = { m: [], s: [], f: [] }; let H = { t: '', l: '', g: 'm' };
  for (const raw of t.split(/\r?\n/)) {
    const ln = raw.trim(); if (!ln) continue;
    const h = ln.match(/^==\s*(.+?)\s*==\s*(.*)$/) || ln.match(/^\[(.+)\]()$/) || ln.match(/^((?:Fonts|Character animations).*:)()$/);
    if (h) { H = { t: h[1], n: h[2], l: lic(ln), g: FNT.test(ln) ? 'f' : M3.test(ln) ? 'm' : HS.test(h[1]) ? 's' : 'm' }; G[H.g].push({ h: H.t === 'Fonts:' ? '글꼴 (Fonts)' : H.t, n: H.n }); H.in = H.g; continue; }
    const g = FNT.test(ln) ? 'f' : M3.test(ln) ? 'm' : SND.test(ln) ? 's' : H.g; if (g !== H.in && g !== H.g) { const L = G[g]; if (!L.length || L[L.length - 1].of !== H) L.push({ h: g === 'f' ? '도구' : H.t, n: '', of: H }); }
    const p = ln.replace(/^-\s+/, '').split(' — '), u = p.length > 1 && /^https?:\S+/.test(p[p.length - 1]) ? p.pop() : '', by = p.length > 1 && p[p.length - 1].match(/^("?.+"?) by (.+)$/), e = { of: g === H.g ? null : H, raw: ln, u, l: lic(ln) || H.l };
    if (by) Object.assign(e, { a: p.slice(0, -1).join(' — '), s: by[1], b: by[2] }); else if (p.length === 2) Object.assign(e, { a: p[0], b: p[1] }); else if (p.length > 2) Object.assign(e, { a: p[0], b: p[1], s: p.slice(2).join(' — ') }); else { e.a = p[0]; if (u) e.b = ' '; }
    if (!by && p.length > 2 && ln.includes(' / ')) e.b = ''; // 여러 사람을 / 로 이은 줄은 나누지 않는다
    const qd = e.b === ' ' && e.a.match(/^([^"]+): ("[^"]+") by (.+)$/); if (qd) Object.assign(e, { a: qd[1], s: qd[2], b: qd[3] });
    const qa = e.b && p.length === 2 && e.a.match(/^("[^"]+") ([^"]+)$/), qb = e.b && e.b.match(/^("[^"]+") ([^"]+)$/), qc = e.b && e.b.match(/^([^"]+) ("[^"]+")$/); // "제목" 만든 이 · 만든 이 "제목"
    if (qa) Object.assign(e, { s: e.b, a: qa[1], b: qa[2] }); else if (qb) Object.assign(e, { s: qb[1], b: qb[2] }); else if (qc) Object.assign(e, { s: qc[2], b: qc[1] });
    if (/^TIER ONE/.test(ln)) e.b = ''; if (e.b && e.b !== ' ') e.b = e.b.replace(/ \(CC(?: BY 4\.0|0)\)$/, '');
    if (!e.b || (e.b.length > 90)) { e.b = ''; e.a = ln.replace(/^-\s+/, ''); e.s = e.u = ''; } G[g].push(e);
  }
  return G;
}
const row = (e) => (e.h ? `<h3>${es(e.h)}</h3>${e.n ? `<p>${es(e.n)}</p>` : ''}` : e.b ? `<div><span>${es(e.a)}${e.s ? `<small>${es(e.s)}</small>` : ''}</span><span>${es(e.b)}${e.u ? `<small>${es(e.u)}</small>` : ''}</span><em>${e.l}</em></div>` : `<p>${es(e.a)}</p>`);
export function creditsHTML() {
  return `<div class="sth"><h1>크레딧</h1>${CT.map(([k, n]) => `<button class="${tab === k ? 'on' : ''}" data-ctab="${k}">${n}</button>`).join('')}</div><div class="crh"><span>이름</span><span>만든 이</span><span>사용 조건</span></div><div class="crd">${txt ? parse(txt)[tab].map(row).join('') : '불러오는 중'}</div>`;
}
export const pickCredits = (k) => { tab = k; };
