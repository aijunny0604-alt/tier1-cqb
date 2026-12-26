// 실전 파지: 총 모양을 잘라 단면을 재고, 손바닥·손가락 마디·엄지가 그 표면에 닿는 각도를 계산한다 (총별 하드코딩 없음)
// 총 좌표: +Z 총구, +X 왼쪽, +Y 위, 원점 = 권총손잡이. 결과는 (손 뼈대 × 총 × 부착물)마다 한 번만 계산해 둔다
import * as THREE from 'three';
import { FAM } from './gunkit.js';
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), cl = (v, a, b) => Math.max(a, Math.min(b, v)), N = (x, y, z) => v3(x, y, z).normalize();
const _v = v3(), _w = v3(), _x = v3(), _y = v3(), _z = v3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _r = new THREE.Quaternion();
const basis = (d, p, out) => { _x.copy(d).normalize(); _y.copy(p).addScaledVector(_x, -_x.dot(p)).normalize(); _z.crossVectors(_x, _y); return out.setFromRotationMatrix(_m.makeBasis(_x, _y, _z)); };

// ───── 손 재기: 마디 사슬과 살 두께 ─────
export function measureHand(H, bone, sc, root, left) { // sc: 뼈 좌표 → 미터
  const fam = [/thumb/i, /index|point/i, /middle/i, /ring/i, /pink|little/i], F = []; 
  for (const re of fam) { const c = H.fingers.filter((k) => re.test(k.b.name) && /\d/.test(k.b.name)).slice(0, 3); if (c.length < 3) return false; F.push(c); }
  const T = new Map(); F.forEach((c) => c.forEach((k) => T.set(k.b, k))); const S = new Map(); // 마디마다 뼈에서 살갗까지 거리
  root.traverse((o) => { if (!o.isSkinnedMesh) return; const g = o.geometry, p = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, B = o.skeleton.bones, want = B.map((b) => T.has(b) || b === bone); if (!want.some(Boolean)) return;
    for (let i = 0; i < p.count; i++) { let bi = 0, bw = 0; for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k); if (w > bw) { bw = w; bi = si.getComponent(i, k); } } if (bw < 0.55 || !want[bi]) continue; const b = B[bi]; _v.fromBufferAttribute(p, i).applyMatrix4(o.bindMatrix).applyMatrix4(o.skeleton.boneInverses[bi]); (S.get(b) || S.set(b, []).get(b)).push(_v.x, _v.y, _v.z); } });
  root.traverse((o) => { if (!o.isSkinnedMesh || !o.geometry.index) return; const B = o.skeleton.bones, fi = B.map((b) => { let r = -1; F.forEach((c, i) => c.forEach((k, j) => { if (k.b === b) r = i * 3 + j; })); return r; }); if (fi.every((x) => x < 0)) return; const g = o.geometry, tag = 'web' + left; if (g.userData[tag]) return; g.userData[tag] = 1; // 손가락 사이에 붙어 있는 면을 끊는다: 검지만 펴면 물갈퀴처럼 늘어난다
    const si = g.attributes.skinIndex, sw = g.attributes.skinWeight, ix = g.index, D = new Int8Array(si.count).fill(-1); for (let i = 0; i < si.count; i++) { let w = 0, b = 0; for (let k = 0; k < 4; k++) if (sw.getComponent(i, k) > w) { w = sw.getComponent(i, k); b = si.getComponent(i, k); } D[i] = fi[b]; }
    for (let t = 0; t < ix.count; t += 3) { const q = [ix.getX(t), ix.getX(t + 1), ix.getX(t + 2)], d = q.map((i) => D[i]); if (d.some((x) => x < 0)) continue; const f = d.map((x) => (x / 3) | 0); if ((f[0] !== f[1] || f[1] !== f[2]) && d.some((x) => x % 3 > 0)) { ix.setX(t + 1, q[0]); ix.setX(t + 2, q[0]); } } ix.needsUpdate = true; });
  const med = (a, t) => { a.sort((x, y) => x - y); return a.length ? a[Math.min(a.length - 1, (a.length * t) | 0)] : null; };
  H.F = F.map((c, fi) => c.map((k, i) => { const nx = c[i + 1]; let e = nx ? nx.b.position.clone() : null; if (!e) { const t = k.b.children.find((q) => q.isBone); const L0 = k.b.position.length() * 0.92; e = (t && t.position.length() < L0 * 2 ? t.position.clone() : k.b.position.clone().normalize().multiplyScalar(L0)); if (!t || t.position.length() >= L0 * 2) e = k.b.position.clone().normalize().multiplyScalar(L0); }
    const s = S.get(k.b), d = e.clone().normalize(), ln = e.length(), R = []; if (s) for (let j = 0; j < s.length; j += 3) { _v.set(s[j], s[j + 1], s[j + 2]); const t = _v.dot(d); if (t > -0.1 * ln && t < 1.05 * ln) R.push(_w.copy(_v).addScaledVector(d, -t).length() * sc); }
    return { k, p: k.b.position.clone().multiplyScalar(sc), e: e.multiplyScalar(sc), r: k.r, a: k.a, rad: cl(med(R, 0.6) ?? 0.0095, 0.006, 0.017) }; }));
  const pal = S.get(bone), pn = _w.set(0, 1, 0).applyQuaternion(H.inv0), pf = v3(1, 0, 0).applyQuaternion(H.inv0), TH = []; if (pal) for (let j = 0; j < pal.length; j += 3) { _v.set(pal[j], pal[j + 1], pal[j + 2]).multiplyScalar(sc); const t = _v.dot(pf); if (t > H.len * 0.35 && t < H.len * 0.95) TH.push(_v.dot(pn)); }
  H.pt = cl(med(TH, 0.93) ?? 0.02, 0.012, 0.04); H.left = left; return true;
}

// ───── 총 재기 ─────
function tris(gun, skip) { // 총 좌표의 삼각형 목록
  const out = []; gun.updateWorldMatrix(true, true); const inv = gun.matrixWorld.clone().invert(), M = new THREE.Matrix4(); const sk = new Set(skip.filter(Boolean));
  const walk = (o) => { if (sk.has(o) || !o.visible) return; if (o.isMesh && o.geometry && !(o.material && o.material.transparent)) { const p = o.geometry.attributes.position, ix = o.geometry.index, n = Math.min(o.geometry.drawRange.count, ix ? ix.count : p.count); if (n > 90) { M.copy(inv).multiply(o.matrixWorld); const a = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { _v.fromBufferAttribute(p, i).applyMatrix4(M); a[i * 3] = _v.x; a[i * 3 + 1] = _v.y; a[i * 3 + 2] = _v.z; } out.push({ a, ix: ix ? ix.array : null, n, mag: o.name === 'MAG' }); } } for (const c of o.children) walk(c); };
  walk(gun); return out;
}
function hull(P) { // 볼록 껍질 (반시계)
  if (P.length < 3) return null; P.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), h = (L) => { const r = []; for (const p of L) { while (r.length > 1 && cr(r[r.length - 2], r[r.length - 1], p) <= 1e-9) r.pop(); r.push(p); } r.pop(); return r; };
  const r = [...h(P), ...h(P.slice().reverse())]; for (let i = 0; i < r.length && r.length > 8;) { const a = r[(i + r.length - 1) % r.length], b = r[i], c = r[(i + 1) % r.length]; if (Math.abs(cr(a, b, c)) < 0.0004 * (Math.hypot(c[0] - a[0], c[1] - a[1]) + 1e-6)) r.splice(i, 1); else i++; } return r.length > 2 ? r : null;
}
// 축 d 를 따라 자른 기둥. u·w = 단면 축, at = 자르는 자리들, ok = 쓸 점만 고르기
function slice(T, o, d, u, w, at, ok, mag) {
  const P = [], lo = Math.min(...at), hi = Math.max(...at), ox = o.x, oy = o.y, oz = o.z, dx = d.x, dy = d.y, dz = d.z; const cut = (a, A, B, p, q) => { const f = p / (p - q), X = a[A] + (a[B] - a[A]) * f - ox, Y = a[A + 1] + (a[B + 1] - a[A + 1]) * f - oy, Z = a[A + 2] + (a[B + 2] - a[A + 2]) * f - oz, x = X * u.x + Y * u.y + Z * u.z, y = X * w.x + Y * w.y + Z * w.z; if (ok(x, y)) P.push([x, y]); };
  for (const t of T) { if (t.mag && !mag) continue; const { a, ix, n } = t; for (let i = 0; i < n; i += 3) { const A = (ix ? ix[i] : i) * 3, B = (ix ? ix[i + 1] : i + 1) * 3, C = (ix ? ix[i + 2] : i + 2) * 3, h0 = (a[A] - ox) * dx + (a[A + 1] - oy) * dy + (a[A + 2] - oz) * dz, h1 = (a[B] - ox) * dx + (a[B + 1] - oy) * dy + (a[B + 2] - oz) * dz, h2 = (a[C] - ox) * dx + (a[C + 1] - oy) * dy + (a[C + 2] - oz) * dz, mn = Math.min(h0, h1, h2), mx = Math.max(h0, h1, h2); if (mn > hi || mx < lo) continue;
    for (const s of at) { if (mn > s || mx < s) continue; const p = h0 - s, q = h1 - s, r = h2 - s; if (p * q <= 0 && p !== q) cut(a, A, B, p, q); if (q * r <= 0 && q !== r) cut(a, B, C, q, r); if (r * p <= 0 && r !== p) cut(a, C, A, r, p); } } }
  return hull(P);
}
const boxH = (x0, x1, y0, y1, c = 0.006) => [[x0, y0 + c], [x0 + c, y0], [x1 - c, y0], [x1, y0 + c], [x1, y1 - c], [x1 - c, y1], [x0 + c, y1], [x0, y1 - c]];
function prism(H, o, d, u, w) { // 단면 다각형까지의 부호 있는 거리(밖 +)
  const S = { H, o, d, u, w }; const n = H.length; let cx = 0, cy = 0; for (const p of H) { cx += p[0] / n; cy += p[1] / n; } S.c = o.clone().addScaledVector(u, cx).addScaledVector(w, cy); const E = H.map((p, i) => { const q = H[(i + 1) % n], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [p[0], p[1], (q[0] - p[0]) / l, (q[1] - p[1]) / l, l]; });
  S.sd = (p) => { const x = (p.x - o.x) * u.x + (p.y - o.y) * u.y + (p.z - o.z) * u.z, y = (p.x - o.x) * w.x + (p.y - o.y) * w.y + (p.z - o.z) * w.z; let ins = -9, out = 9; for (const e of E) { const a = x - e[0], b = y - e[1], sn = a * e[3] - b * e[2], t = cl(a * e[2] + b * e[3], 0, e[4]); if (sn > ins) ins = sn; const k = Math.hypot(a - e[2] * t, b - e[3] * t); if (k < out) out = k; } return ins > 0 ? out : ins; };
  return S;
}

// ───── 손 계산 ─────
const HP = v3(), HQ = new THREE.Quaternion(), fq = new THREE.Quaternion(), jp = v3(), jq = new THREE.Quaternion(), tp = v3();
function chain(fg, A, Q, P, out) { // A: 마디별 회전. out: 관절 4개 위치
  fq.copy(Q); jp.copy(P); for (let i = 0; i < 3; i++) { const s = fg[i]; jp.add(_v.copy(s.p).applyQuaternion(fq)); out[i].copy(jp); fq.multiply(s.r).multiply(A[i]); } out[3].copy(jp).add(_v.copy(fg[2].e).applyQuaternion(fq)); return out;
}
const J = [v3(), v3(), v3(), v3()], AX = (k, a) => new THREE.Quaternion().setFromAxisAngle(k, a);
// 마디를 하나씩 접어 표면에 닿을 때까지. lim: 관절 한계(rad)
function wrap(fg, sd, Q, P, spread, near0 = null, lim = [1.45, 1.75, 1.05], pad = 0.0005) {
  const A = [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion()], sp = AX(fg.up, spread), ang = [0.08, 0.1, 0.06]; const set = () => { for (let i = 0; i < 3; i++) A[i].copy(AX(fg[i].a, ang[i])); A[0].premultiply(sp); };
  const clear = (from) => { chain(fg, A, Q, P, J); let m = 9; for (let i = from; i < 3; i++) for (const t of [0.35, 0.7, 1]) { m = Math.min(m, sd(tp.lerpVectors(J[i], J[i + 1], t)) - fg[i].rad - pad); } return m; };
  if (spread) { ang[0] = -0.4; ang[1] = 0.05; ang[2] = 0.06; for (let k = 0; k < 5; k++) { set(); if (clear(0) >= 0) break; spread *= k > 2 ? 0 : 0.6; sp.copy(AX(fg.up, spread)); } ang[0] = 0.08; } // 벌린 채로 덮개에 박히면 덜 벌린다
  for (let i = 0; i < 3; i++) { // 앞 마디가 닿으면 다음 마디를 접는다. 뒤 마디는 앞 마디를 따라 조금 미리 굽어 있다
    let best = i ? ang[i] : -0.4, near = 9, na = best, hit = false; for (let a = best; a <= lim[i]; a += 0.025) { ang[i] = a; if (i < 2) ang[i + 1] = Math.max(0.06, a * (i ? 0.55 : 0.35)); if (i === 0) ang[2] = 0.12; set(); const m = clear(i); if (m < 0) { hit = true; break; } best = a; if (m < near - 0.0004) { near = m; na = a; } } ang[i] = hit ? best : na; // 끝내 안 닿으면 가장 가까웠던 각에서 멈춘다
    if (i < 2) ang[i + 1] = i ? 0.05 : 0.08; }
  if (ang[2] < ang[1] * 0.35) ang[2] = Math.min(lim[2], ang[1] * 0.35); set(); if (Math.min(clear(1), clear(2)) > 0.004) fold(); const R = A.map((q) => q.clone()); R.ang = ang.slice(); return R;
  function fold() { // 짧아서 못 닿는 손가락: 세 마디를 함께 접어 끝마디가 표면에 가장 가까워지게, 옆 손가락과 나란히
    const lo = [-0.4, 0.12, 0.1], W = [0.25, 1, 1.5], n0 = near0 && near0.ang; const cost = () => { set(); chain(fg, A, Q, P, J); let c = 0; for (let i = 0; i < 3; i++) for (const t of [0.35, 0.7, 1]) { const g = sd(tp.lerpVectors(J[i], J[i + 1], t)) - fg[i].rad - pad; c += g < 0 ? g * g * 9e4 : W[i] * g * g * 6e3; } c += 0.25 * (ang[2] - ang[1] * 0.6) ** 2; if (n0) c += 0.12 * (ang[0] - n0[0]) ** 2 + 0.2 * (ang[1] - n0[1]) ** 2; return c; };
    let bc = 1e9, B = null; for (const st of [ang.slice(), [0.3, 0.9, 0.6], [0.8, 0.9, 0.6], [1.1, 1.3, 0.8]]) { st.forEach((v, i) => (ang[i] = v)); let c = cost(); for (let h = 0.3; h > 0.012; h *= 0.6) for (let k = 0; k < 3; k++) { const c0 = c; for (let i = 0; i < 3; i++) for (const d of [h, -h]) { const o = ang[i]; ang[i] = cl(o + d, lo[i], lim[i]); const q = cost(); if (q < c - 1e-7) { c = q; break; } ang[i] = o; } if (c === c0) break; } if (c < bc) { bc = c; B = ang.slice(); } } B.forEach((v, i) => (ang[i] = v)); set();
  }
}
// 수직 손잡이의 검지: 총마다 다르게 접히지 않게, 늘 덮개를 따라 앞으로 뻗는다 (닿으면 그만큼만 편다)
function point(fg, sd, Q, P) {
  const A = [0, 0, 0].map(() => new THREE.Quaternion()), a = [0.06, 0.2, 0.14]; for (; a[0] > -0.4; a[0] -= 0.03) { for (let i = 0; i < 3; i++) A[i].copy(AX(fg[i].a, a[i])); chain(fg, A, Q, P, J); let m = 9; for (let i = 0; i < 3; i++) for (const t of [0.35, 0.7, 1]) m = Math.min(m, sd(tp.lerpVectors(J[i], J[i + 1], t)) - fg[i].rad); if (m >= 0) break; a[1] = Math.max(0.12, a[1] - 0.012); } return A;
}
const tipZ = (fg, A, Q, P) => chain(fg, A, Q, P, J)[3].z + fg[2].rad * 0.6;
// 엄지: 끝마디가 표면에 얹히고 원하는 방향을 가리키게 좌표 하강으로 푼다
function thumb(fg, sd, Q, P, want, spot, W = {}) {
  const A = [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion()], x = [0, 0, 0, 0.12, 0.1], lo = [-0.75, -0.7, -0.5, -0.25, -0.35], hi = [0.75, 0.95, 0.5, 0.95, 1.0], D = v3();
  const set = () => { A[0].copy(AX(fg.up, x[0])).multiply(AX(fg[0].a, x[1])).multiply(AX(fg.ln, x[2])); A[1].copy(AX(fg[1].a, x[3])); A[2].copy(AX(fg[2].a, x[4])); };
  const cost = () => { set(); chain(fg, A, Q, P, J); let c = 0; for (let i = 0; i < 3; i++) for (const t of [0.4, 0.75, 1]) { const g = sd(tp.lerpVectors(J[i], J[i + 1], t)) - fg[i].rad; if (g < 0) c += g * g * 9e4; else if (i === 2) c += Math.min(g, 0.03) ** 2 * 1.2e4; } D.copy(J[3]).sub(J[1]).normalize(); c += (1 - D.dot(want)) * (W.dir ?? 1.1); if (spot) c += J[3].distanceToSquared(spot) * (W.spot ?? 300); c += 0.05 * (x[0] * x[0] + x[1] * x[1] + x[2] * x[2]) + 0.1 * (x[3] * x[3] + x[4] * x[4]) + 0.25 * Math.max(0, x[4] - x[3] - 0.35) ** 2; return c; };
  let c = 1e9, B = null; for (const s0 of [[0, 0, 0, 0.12, 0.1], [0.5, 0.2, 0, 0.3, 0.2], [-0.5, 0.2, 0, 0.3, 0.2], [0, 0.7, 0.3, 0.4, 0.2], [0, 0.7, -0.3, 0.4, 0.2], [0, -0.4, 0, 0.1, 0]]) { s0.forEach((v, i) => (x[i] = v)); const k = descend(); if (k < c) { c = k; B = x.slice(); } } B.forEach((v, i) => (x[i] = v));
  function descend() { let c = cost(); for (let st = 0.35; st > 0.012; st *= 0.6) for (let r = 0; r < 4; r++) { const c0 = c; for (let i = 0; i < 5; i++) for (const s of [st, -st]) { const o = x[i], n = cl(o + s, lo[i], hi[i]); if (n === o) continue; x[i] = n; const k = cost(); if (k < c - 1e-7) { c = k; break; } x[i] = o; } if (c === c0) break; } return c; }
  set(); return A.map((q) => q.clone());
}
// 손목 자리: 손바닥이 표면에 얹힐 때까지 밀어 넣는다. K = 손바닥 가운데가 닿을 점
function seat(H, sd, K, f, p, restQ, deep = 0, c = 0.68) {
  basis(f, p, HQ).multiply(H.inv).multiply(restQ); const F = _w.copy(f).normalize().clone(), Pn = v3(0, 1, 0).applyQuaternion(basis(f, p, new THREE.Quaternion())), Sd = v3(0, 0, 1).applyQuaternion(basis(f, p, new THREE.Quaternion())), at = v3();
  const gap = (s) => { at.copy(K).addScaledVector(F, -H.len * c).addScaledVector(Pn, -s); let m = 9; for (const a of [0.45, 0.72, 0.98]) for (const b of [-0.022, 0, 0.022]) m = Math.min(m, sd(tp.copy(at).addScaledVector(F, H.len * a).addScaledVector(Sd, b)) - H.pt * (a > 0.9 ? 0.85 : 1)); return m; };
  let s = 0.12; for (; s > -0.03; s -= 0.0015) if (gap(s) < -deep) break; gap(s + 0.0015); return at.clone();
}

const PH = 0.25, SPR = 0.15, cache = new Map();
export const gripKey = (ud) => { const m = ud.md; let s = ud.wid; if (m) for (const k in m) s += ',' + m[k]; return s; }; // 앞으로 부품 종류가 늘어도 그대로 갈린다
/* rig 의 두 손과 총 → { L:{at,q,f}, R:{...}, z0 } . style: 'c' C클램프, 'o' 예전 방식(조직원) */
export function solveGrip(rig, gun, wid, style, mag) {
  const ud = gun.userData, key = rig.ch.name + style + gripKey(ud); if (cache.has(key)) return cache.get(key);
  const HL = rig.HL, HR = rig.HR; let res = null; if (HL.F && HR.F) try { res = solve(rig, HL, HR, gun, wid, style); if (mag) magGrip(res, HL, gun, mag, rig.R.q.haL); } catch (e) { console.warn('파지 계산 실패', wid, e); } cache.set(key, res); return res;
}
// 팔뚝과 손가락 방향이 이루는 각 = 손목 꺾임 (어깨 s, 팔꿈치가 향할 쪽 pole)
function bend(f, at, s, L, pole) { const n = at.clone().sub(s), d = cl(n.length(), 0.08, (L.l1 + L.l2) * 0.997); n.normalize(); const x = cl((L.l1 * L.l1 - L.l2 * L.l2 + d * d) / (2 * d), -L.l1, L.l1), h = Math.sqrt(Math.max(0, L.l1 * L.l1 - x * x)), pl = pole.clone().addScaledVector(n, -n.dot(pole)).normalize(); return n.multiplyScalar(d - x).addScaledVector(pl, -h).normalize().angleTo(f); }
export const POLE = { L: v3(0.85, -0.68, -0.08) };
const X = v3(1, 0, 0), Y = v3(0, 1, 0), Z = v3(0, 0, 1);
function solve(rig, HL, HR, gun, wid, style) {
  const ud = gun.userData, sl = ud.slots || {}, T = tris(gun, [...(sl.laser || []), ...(sl.optic || []), ...(sl.muzzle || []), ...(sl.grip || [])]), TG = sl.grip && sl.grip.length ? sl.grip : null, out = {}; const qL = rig.R.q.haL, qR = rig.R.q.haR;
  const bbZ = (L) => { let a = 9, b = -9; const inv = gun.matrixWorld.clone().invert(); for (const g of L || []) g.traverse((o) => { if (!o.isMesh) return; if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); const bb = o.geometry.boundingBox.clone().applyMatrix4(_m.copy(inv).multiply(o.matrixWorld)); a = Math.min(a, bb.min.z); b = Math.max(b, bb.max.z); }); return [a, b]; };
  // ── 오른손: 권총손잡이를 높이 잡는다 ──
  const pistol = FAM[wid] ? FAM[wid] === 'pi' : (ud.mz || 0.5) < 0.25, tl = N(0, -1, -0.32), gu = X, gw = v3().crossVectors(tl, gu).normalize(), go = v3(0, 0, 0); if (gw.z < 0) gw.negate();
  let gh = slice(T, go, tl, gu, gw, [0.0, 0.015, 0.03, 0.045], (x, y) => Math.abs(x) < 0.03 && y > -0.055 && y < 0.05, pistol); const w0 = gh && Math.max(...gh.map((p) => p[1])) - Math.min(...gh.map((p) => p[1])); if (!gh || w0 < 0.02 || w0 > 0.085) gh = boxH(-0.0155, 0.0155, -0.028, 0.024);
  const GP = prism(gh, go, tl, gu, gw), rf = N(0.14, -0.3, 0.94), rp = N(1, 0, 0.12), rK = v3(0, 0.03, 0).addScaledVector(gw, (Math.min(...gh.map((p) => p[1])) + Math.max(...gh.map((p) => p[1]))) / 2 - 0.004); rK.x = Math.min(...gh.map((p) => p[0]));
  { const at = seat(HR, GP.sd, rK, rf, rp, qR, 0.002, 0.8), q = HQ.clone(), f = [null]; for (let i = 1; i < 5; i++) f.push(wrap(HR.F[i], GP.sd, q, at, 0)); // 가운데·약지·새끼는 손잡이를 감고, 검지는 따로
    const body = ud.boreY || 0.1, straight = (() => { const g = HR.F[1]; return aim(g, q, at, v3(-0.024, 0.062, 0.11), 0.1); })(), fire = aim(HR.F[1], q, at, v3(0.002, 0.046, pistol ? 0.05 : 0.056), 0.75);
    f[0] = thumb(HR.F[0], (p) => Math.min(GP.sd(p), 0.03), q, at, N(0.05, -0.12, 1), v3(0.024, 0.048, 0.03), { spot: 700 }); f[1] = straight; out.R = { at, q, f, fire, sd: GP.sd }; out.jr = []; for (let i = 1; i < 5; i++) { chain(HR.F[i], f[i], q, at, J); if (i > 1) for (let k = 0; k < 4; k++) out.jr.push([J[k].clone(), HR.F[i][Math.min(2, k)].rad]); } }
  // ── 왼손 ──
  const D = ud.hgd || {}, front = ud.mz || 0.5, z0 = D.x0 ?? (front > 0.62 ? 0.24 : front > 0.4 ? 0.2 : 0.06), top0 = D.top ?? 0.125, bot0 = D.bot ?? 0.05, hw0 = D.hw ?? 0.026; let z1 = Math.min(D.x1 ?? front - 0.12, front - 0.03);
  if (pistol) { // 두 손 권총: 왼손바닥이 손잡이 왼쪽 빈자리를 메우고 손가락은 오른손 손가락을 덮는다. 두 엄지는 앞으로
    const P = gh.map((p) => p.slice()); for (const [j, r] of out.jr) { _v.copy(j).sub(go); const x = _v.dot(gu), y = _v.dot(gw); for (let a = 0; a < 8; a++) P.push([x + Math.cos(a * 0.785) * r, y + Math.sin(a * 0.785) * r]); } const S = prism(hull(P), go, tl, gu, gw), f = N(-0.24, -0.5, 0.83), p = N(-1, 0, 0.1), K = v3(Math.max(...S.H.map((q) => q[0])), 0.0, 0.026), at = seat(HL, S.sd, K, f, p, qL, 0.003), q = HQ.clone(), F = [null]; for (let i = 1; i < 5; i++) F.push(wrap(HL.F[i], S.sd, q, at, 0));
    const sl2 = prism(boxH(-0.014, 0.014, 0.03, 0.09), v3(), Z, X, Y); F[0] = thumb(HL.F[0], sl2.sd, q, at, N(-0.08, 0.1, 1), v3(0.021, 0.052, 0.085), { spot: 900 }); out.L = { at, q, f: F, z0: K.z, z: K.z, sd: S.sd }; return out; }
  const S0 = (z, dz = 0.03, t = T) => { const h = slice(t, v3(0, 0, z), Z, X, Y, [-dz, -dz / 2, 0, dz / 2, dz], (x, y) => Math.abs(x) < 0.06 && y > bot0 - 0.07 && y < top0 + 0.012); if (!h) return null; const ys = h.map((p) => p[1]); return Math.max(...ys) - Math.min(...ys) > 0.02 ? h : null; };
  const bz = ud.bz ?? -0.3, sh = v3(0.27, 0, bz + 0.062), reach = (rig.LM.armL.l1 + rig.LM.armL.l2) * 0.96, far = (a) => cl((a.distanceTo(sh) / reach - 0.985) / 0.06, 0, 1), holdG = ud.hold, pump = /shotgun/.test(ud.kind || '') || wid === 'm870' || wid === 'm1014';
  const tg = TG ? tris(wrapG(gun, TG), []) : null;
  if (holdG && tg) { // 수직 손잡이: 받침 삼아 쥐고 엄지는 덮개 왼쪽 위에 앞을 보게 얹는다
    const gz = holdG[0], hb = ud.hgb ?? bot0, o = v3(0, hb, gz); let h = slice(tg, o, v3(0, -1, 0), X, Z, [0.02, 0.032, 0.045, 0.058], (x, y) => Math.abs(x) < 0.04 && Math.abs(y) < 0.04, true); if (!h) h = boxH(-0.014, 0.014, -0.016, 0.016); const G = prism(h, o, v3(0, -1, 0), X, Z), hs = S0(gz) || boxH(-hw0, hw0, bot0, top0), B = prism(hs, v3(), Z, X, Y), xl = Math.max(...h.map((q) => q[0]));
    const f = N(-0.3, 0.1, 0.95), p = N(-1, 0.42, -0.12), K = v3(xl, hb - 0.03, gz + 0.002), sd = (q) => Math.min(G.sd(q), B.sd(q)), at = seat(HL, G.sd, K, f, p, qL, 0.002, 0.92), q = HQ.clone(), F = [null, point(HL.F[1], sd, q, at)]; for (let i = 2; i < 5; i++) F.push(wrap(HL.F[i], sd, q, at, 0, F[i - 1])); const xs = Math.max(...hs.map((a) => a[0])), yt = Math.max(...hs.map((a) => a[1]));
    F[0] = thumb(HL.F[0], sd, q, at, N(-0.12, 0.45, 0.88), v3(xs, Math.min(yt, hb + 0.055), gz + 0.06), { dir: 0.7, spot: 900 }); out.L = { at, q, f: F, ext: far(at), z0: gz, z: gz, sd, vert: 1 }; return out; }
  if (holdG || wid === 'mp7') { const hz = holdG ? holdG[0] : 0.205, hy = holdG ? holdG[1] : 0, o = v3(0, hy, hz), h = slice(T, o, v3(0, -1, 0), X, Z, [-0.015, 0, 0.015, 0.03], (x, y) => Math.abs(x) < 0.035 && Math.abs(y) < 0.035, true) || boxH(-0.014, 0.014, -0.016, 0.016), G = prism(h, o, v3(0, -1, 0), X, Z), B = prism(S0(hz, 0.015) || boxH(-hw0, hw0, bot0, top0), v3(), Z, X, Y), sd = (q) => Math.min(G.sd(q), B.sd(q)); // 총에 달린 접이식 손잡이
    const at = seat(HL, G.sd, v3(Math.max(...h.map((q) => q[0])), hy + 0.006, hz), N(-0.3, 0.05, 0.95), N(-1, 0, -0.12), qL, 0.002, 0.92), q = HQ.clone(), F = [null]; for (let i = 1; i < 5; i++) F.push(wrap(HL.F[i], G.sd, q, at, 0)); F[0] = thumb(HL.F[0], sd, q, at, N(-0.1, 0.4, 0.9), v3(0.026, 0.05, hz + 0.055)); out.L = { at, q, f: F, z0: hz, z: hz, sd, vert: 1 }; return out; }
  // 총열덮개: 레이저·라이트 뒤, 팔이 닿는 곳, 덮개 앞끝 중 가장 뒤
  const [la] = bbZ(sl.laser), ang = TG && !holdG ? bbZ(TG) : null; const cs = style === 'c' && !pump; if (cs) sh.set(0.243, -0.008, bz + 0.088); let z = z1 - 0.098; if (la < 8) z = Math.min(z, la - 0.07); { const dx = sh.x - (hw0 + 0.045), dy = sh.y - (bot0 + top0) / 2 + 0.03; z = Math.min(z, sh.z + Math.sqrt(Math.max(0.01, reach * reach - dx * dx - dy * dy)) + HL.len * 0.6); }
  if (ang) z = Math.min(z, (ang[0] + ang[1]) / 2 + 0.012); if (style === 'o') z = Math.min(z, z0 + (pump ? 0.09 : 0.125)); if (pump) z = Math.min(z, z0 + 0.1); z = Math.max(z, z0 + Math.min(0.04, (z1 - z0) / 2));
  if (D.x1 == null) { const wd = (q) => { const h = S0(q, 0.004); return h ? Math.max(...h.map((e) => e[0])) - Math.min(...h.map((e) => e[0])) : 0; }, w0 = wd(z0 + 0.04); if (w0 > 0.02) for (let q = z0 + 0.06; q < z1; q += 0.008) if (wd(q) < w0 * 0.72) { z1 = q; break; } }
  const zlo = z0 + Math.min(0.02, (z1 - z0) / 2), zf = z1 - 0.01; z = Math.max(zlo, Math.min(z, z1 - 0.06)); for (let pass = 0; ; pass++) {
  const TT = tg && ang ? [...T, ...tg] : T, h = S0(z, style === 'o' ? 0.02 : 0.03, TT) || boxH(-hw0, hw0, bot0, top0), G = prism(h, v3(0, 0, 0), Z, X, Y); let y0 = 9, y1 = -9, xm = 0; for (const p of h) { y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); xm = Math.max(xm, p[0]); }
  const c = style === 'c' && !pump && z - sh.z > 0.32, hg = (ang && S0(z)) || h; let g0 = 9; for (const e of hg) g0 = Math.min(g0, e[1]);
  // 손바닥이 위를 향한 정도(ph)와 손가락이 아래로 감기는 각(al)을, 팔뚝과 손목이 덜 꺾이는 쪽으로 고른다
  const p = v3(), f = v3(), K = v3(), place = (ph, al) => { p.set(-Math.cos(ph), Math.sin(ph), 0); f.set(-Math.sin(ph) * Math.sin(al), -Math.cos(ph) * Math.sin(al), Math.cos(al)); K.set(0, c ? Math.min(g0 + (y1 - g0) * 0.6, y1 - 0.026) : g0 + 0.012, z); let s = 0.09; for (let k = 0; k < 24 && s > 0; k++) { const g = G.sd(tp.copy(K).addScaledVector(p, -s)); if (g <= 0.0004) break; s -= g; } s = Math.max(0, s); K.addScaledVector(p, -s); };
  let bc = 1e9, bp = 0, ba = 0; const P0 = c ? PH : pump && style === 'c' ? 0.75 : 1.12, A0 = c ? 0.54 : 0.62; for (let ph = P0; ph < (P0 > 1 ? 1.5 : P0 + 0.62); ph += 0.06) for (let al = 0.42; al < 1.15; al += 0.06) { place(ph, al); const W = K.clone().addScaledVector(f, -HL.len * (c ? 0.68 : 0.9)).addScaledVector(p, -HL.pt), b = bend(f, W, sh, rig.LM.armL, POLE.L), k = Math.max(0, b - 0.7) ** 2 * 6 + (ph - P0) ** 2 * 0.9 + (al - A0) ** 2 * 0.7; if (k < bc) { bc = k; bp = ph; ba = al; } }
  place(bp, ba); const at = seat(HL, G.sd, K, f, p, qL, 0.002, c ? 0.68 : 0.9); const q = HQ.clone(), F = [null], sp = (c ? [0, SPR, SPR, SPR * 0.8, SPR * 0.5] : [0, 0.05, 0, -0.03, -0.07]); for (let i = 1; i < 5; i++) F.push(wrap(HL.F[i], G.sd, q, at, sp[i], F[i - 1]));
  const over = Math.max(tipZ(HL.F[1], F[1], q, at), tipZ(HL.F[2], F[2], q, at)) - zf; if (over > 0.003 && pass < 5 && z > zlo + 0.002) { z = Math.max(zlo, z - Math.max(0.004, over * 0.6)); continue; } // 손끝이 덮개 앞끝을 넘어 뜨거운 총열에 닿지 않게
  F[0] = c ? thumb(HL.F[0], G.sd, q, at, N(-0.42, 0.12, 0.9), v3(xm * 0.3, y1 + 0.006, z + 0.045)) : thumb(HL.F[0], G.sd, q, at, N(-0.05, 0.2, 0.97), v3(xm, y0 + (y1 - y0) * 0.6, z + 0.03));
  out.L = { at, q, f: F, ext: c ? 0.35 : cs ? 0 : far(at), z0: Math.max(0.05, z0 + 0.035), z, sd: G.sd, c: c ? 1 : 0, y0, y1, xm, z1 }; return out; }
}
// 탄창 쥐기: 손바닥은 왼쪽 옆면, 손가락은 앞을 돌아 오른쪽으로, 엄지는 뒤쪽 옆면
function magGrip(out, HL, gun, m, restQ) {
  const T = tris(gun, []).filter((t) => t.mag); let lo = 9; for (const t of T) for (let i = 0; i < t.n; i++) { const y = t.a[(t.ix ? t.ix[i] : i) * 3 + 1]; if (y < lo) lo = y; } const up = lo < 1 ? cl(lo + 0.043 - m.y, 0, 0.08) : 0; m = m.clone(); m.y += up; // 짧은 탄창은 밑동이 아니라 몸통을 쥔다. 꽂을 때만 up 만큼 미끄러져 밑판을 민다
  const d = N(0, -1, 0.12), gw = v3().crossVectors(d, X).normalize(); if (gw.z < 0) gw.negate(); const h = (T.length && slice(T, m, d, X, gw, [-0.02, 0, 0.015], (x, y) => Math.abs(x) < 0.03 && Math.abs(y) < 0.05, true)) || boxH(-0.012, 0.012, -0.03, 0.03), G = prism(h, m, d, X, gw), ys = h.map((e) => e[1]), c = (Math.min(...ys) + Math.max(...ys)) / 2, K = m.clone().addScaledVector(gw, c + 0.004); K.x = Math.max(...h.map((e) => e[0]));
  const at = seat(HL, G.sd, K, N(-0.12, 0.5, 0.86), N(-1, 0.1, -0.08), restQ, 0.002, 0.85), q = HQ.clone(), F = [null]; for (let i = 1; i < 5; i++) F.push(wrap(HL.F[i], G.sd, q, at, 0)); F[0] = thumb(HL.F[0], G.sd, q, at, N(-0.05, 0.75, 0.66), v3(K.x + 0.004, K.y + 0.06, K.z + 0.01), { spot: 300 }); out.M = { at, q, f: F, z: 0, z0: 0, up };
}
function wrapG(gun, L) { return { updateWorldMatrix() {}, matrixWorld: gun.matrixWorld, visible: true, isMesh: false, children: L }; }
// 끝마디가 목표점에 닿게 굽힘 세 값과 벌림을 맞춘다 (방아쇠 손가락)
function aim(fg, Q, P, T, bend) {
  const A = [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion()], x = [0.2, bend, bend * 0.5, 0], lo = [-0.45, 0.02, 0.02, -0.4], hi = [1.2, 1.5, 0.9, 0.4]; const cost = () => { for (let i = 0; i < 3; i++) A[i].copy(AX(fg[i].a, x[i])); A[0].premultiply(AX(fg.up, x[3])); chain(fg, A, Q, P, J); return J[3].distanceToSquared(T) * 900 + 0.06 * ((x[1] - bend) ** 2 + (x[2] - bend * 0.5) ** 2) + 0.02 * x[3] * x[3]; };
  let c = cost(); for (let st = 0.3; st > 0.01; st *= 0.6) for (let r = 0; r < 4; r++) for (let i = 0; i < 4; i++) for (const s of [st, -st]) { const o = x[i]; x[i] = cl(o + s, lo[i], hi[i]); const k = cost(); if (k < c - 1e-8) c = k; else x[i] = o; } cost(); return A.map((q) => q.clone());
}

// ───── 손가락 쓰기 ─────
const PART = [0.82, 1.12, 0.72]; // 세 마디는 같은 각도로 접히지 않는다
export function fingers(H, S, w, curlA, trig = 0, S2 = null, w2 = 0) { // S: 계산된 손, w: 그 자세로 가는 비율, curlA: 나머지 동작의 쥠 정도, trig: 방아쇠 당김
  for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) { const s = H.F[i][j], b = s.k.b, a = i ? curlA * PART[j] * (1 + 0.05 * (i - 2)) : curlA * [0.16, 0.42, 0.5][j]; b.quaternion.copy(s.r).multiply(_q.setFromAxisAngle(s.a, a)); if (S && w > 0.001) { _r.copy(s.r).multiply(_q.copy(S.f[i][j])); if (i === 1 && trig > 0.001 && S.fire) _r.slerp(_w4.copy(s.r).multiply(S.fire[j]), trig); b.quaternion.slerp(_r, w); } if (S2 && w2 > 0.001) b.quaternion.slerp(_r.copy(s.r).multiply(S2.f[i][j]), w2); }
}
const _w4 = new THREE.Quaternion();
export function handAxes(H) { // 벌림 축(손등 방향)과 비틀림 축을 각 첫 마디 기준으로
  for (let i = 0; i < 5; i++) { const g = H.F[i], n = v3(0, 1, 0).applyQuaternion(H.inv0).applyQuaternion(_q.copy(g[0].r).invert()); g.ln = g[1].p.clone().normalize(); g.up = n.addScaledVector(g.ln, -n.dot(g.ln)).normalize(); if (!i) { g.up = v3().crossVectors(g.ln, g[0].a).normalize(); } }
}
