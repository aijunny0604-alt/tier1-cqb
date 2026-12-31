// 합쳐 그리는 가구에서 부재 하나하나를 다시 찾을 수 있게 이름표를 단다(breaks.js 가 읽는다). 모양과 그리는 방식은 그대로
let id = 1;
export const newTag = (n) => n + '#' + id++;
const thin = (g) => { if (!g.boundingBox) g.computeBoundingBox(); const b = g.boundingBox; return Math.min(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z) < 0.0045; };
// 작은 물건을 만드는 함수를 감싼다. each: 여러 개가 한 번에 놓이는 것(책·종이)은 낱개마다 다른 이름표. 얇은 딱지는 앞 물건에 딸린다
export const IT = (n, f, each) => (k, ...a) => { const c = {}; for (const m in k.q) c[m] = k.q[m].length; const r = f(k, ...a); let t = newTag(n); for (const m in k.q) for (let i = c[m] || 0; i < k.q[m].length; i++) { const g = k.q[m][i]; if (each && !(each === 2 && thin(g))) t = newTag(n); g.userData = { tg: t }; } return r; };
// 합치기 전 목록 → [시작, 개수, 이름표]. 번호표가 있으면 번호 기준
export const table = (L, f) => { let s = 0; return L.map((g) => { const n = g.index ? g.index.count : g.attributes.position.count, u = g.userData, o = { s, n, tg: u.tg || null, ...(f ? f(g) : null) }; s += n; return o; }); };
