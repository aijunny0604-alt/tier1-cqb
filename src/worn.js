// 몸에 걸친 방어구: 부위(hd·ar·gl·kn·bt)와 계열(light·bite·heavy·elite)마다 실제 형태를 만들어 붙인다
// K 는 gear.js 의 조립기, T 는 거기서 넘겨주는 도형 함수들
export const TONE = { light: { cloth: 0x7a6646, hard: 0x64543a, dark: 0x2b2620 }, bite: { cloth: 0x2f383d, hard: 0x20282d, dark: 0x111619 }, heavy: { cloth: 0x3d4233, hard: 0x262a20, dark: 0x14160f }, elite: { cloth: 0x232528, hard: 0x191b1d, dark: 0x0e0f10 } };
// 의상에서 바뀌는 색: 장비를 걸친 부위만 덮어쓴다
export const LOOKS = { hd: { light: { helm: 'coyote', nv: 'dual' }, bite: { helm: 'slate', nv: 'off', face: 'black' }, heavy: { helm: 'green', nv: 'off', face: 'black' }, elite: { helm: 'black', nv: 'quad', face: 'black' } }, ar: { bite: { gear: 'slate' }, heavy: { gear: 'green' }, elite: { gear: 'black' } }, gl: { light: { glove: 'tan' }, bite: { glove: 'black' }, heavy: { glove: 'green' }, elite: { glove: 'black' } }, bt: { light: { boot: 'std' }, bite: { boot: 'black' }, heavy: { boot: 'green' }, elite: { boot: 'black' } } };
const SD = [['L', 1], ['R', -1]];
export function piece(K, slot, id, T) {
  const { V, M, rb, cy, pad, soft, PI } = T, P = K.rig.P0, C = TONE[id], F = V(0, 0, -1), BK = V(0, 0, 1), DN = V(0, -1, 0), hy = P.head.y;
  if (slot === 'hd') {
    // 얼굴에 쓰는 것은 헬멧 챙이 아니라 얼굴에 맞춘다. 판은 얼굴 둥글기만큼 옆을 뒤로 감는다
    const front = (y, x = 0) => { K.only = 'mask_op'; const b = K.at(V(x, y, 0.8), F, { mix: 0.12 }); K.only = null; return b; }, side = (s, y, z = 0.02) => K.at(V(s * 0.8, y, P.head.z + z), V(-s, 0, 0), { mix: 0.3 }), top = (z) => K.at(V(0, hy + 0.8, P.head.z + z), DN, { up: V(0, 0, 1), mix: 0.6 });
    const wrap = (g, k, ky = 0) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / 0.079, y = p.getY(i) / 0.05; p.setZ(i, p.getZ(i) - x * x * k - (y < 0 ? y * y * ky : 0)); } g.computeVertexNormals(); return g; };
    const strobe = (c) => { const t = top(-0.045); K.add('head', t, 'hard', rb(0.03, 0.05, 0.014, 0.005), c, M(0, 0, 0.006)); K.add('head', t, 'hard', rb(0.016, 0.026, 0.006, 0.002), C.dark, M(0, 0.004, 0.014)); };
    if (id === 'light') strobe(C.dark);
    if (id === 'bite') { // 방독면: 넓은 눈창 + 정화통 두 개
      const e = front(hy + 0.1), m = front(hy + 0.035); K.add('head', e, 'hard', wrap(pad(0.158, 0.078, 0.03), 0.034), C.dark, M(0, 0, 0.002)); K.add('head', e, 'metal', wrap(pad(0.138, 0.058, 0.026), 0.034), 0x2c4552, M(0, 0, 0.01));
      K.add('head', m, 'hard', wrap(pad(0.104, 0.1, 0.05), 0.03, 0.012), C.hard, M(0, 0, -0.008)); K.add('head', m, 'hard', cy(0.02, 0.022, 0.016, 20), C.dark, M(0, 0, 0.046, PI / 2)); for (const [, s] of SD) { K.add('head', m, 'hard', cy(0.03, 0.032, 0.036, 24), 0x39444a, M(s * 0.058, -0.014, 0.016, PI / 2, 0, -s * 0.7)); K.add('head', m, 'hard', cy(0.024, 0.024, 0.04, 20), C.dark, M(s * 0.059, -0.014, 0.018, PI / 2, 0, -s * 0.7)); } }
    if (id === 'heavy') { // 방탄 면갑: 턱 보호판 + 눈 앞 방탄창
      const e = front(hy + 0.106), m = front(hy + 0.03); K.add('head', e, 'hard', wrap(pad(0.166, 0.076, 0.03), 0.04), C.dark, M(0, -0.015, 0.004)); K.add('head', e, 'metal', wrap(pad(0.146, 0.052, 0.026), 0.04), 0x39434a, M(0, -0.015, 0.012)); K.add('head', m, 'hard', wrap(pad(0.16, 0.1, 0.044), 0.044, 0.014), C.hard, M(0, -0.004, 0)); for (let i = -2; i <= 2; i++) K.add('head', m, 'hard', rb(0.007, 0.034, 0.006, 0.002), C.dark, M(i * 0.015, 0, 0.042 - i * i * 0.0014)); }
    if (id === 'elite') { strobe(C.hard); // 레일에 다는 손전등과 배터리
      for (const [, s] of SD) { const b = side(s, hy + 0.158, 0.03); if (s < 0) { K.add('head', b, 'hard', cy(0.0095, 0.0095, 0.062, 16), C.dark, M(0, 0, 0.013, 0, 0, PI / 2)); K.add('head', b, 'hard', cy(0.0125, 0.0115, 0.014, 16), C.hard, M(-s * 0.034, 0, 0.013, 0, 0, PI / 2)); } K.add('head', b, 'hard', rb(0.03, 0.014, 0.012, 0.003), C.hard, M(0, 0, 0.004)); } }
    return;
  }
  if (slot === 'ar') {
    const arm = (k, s) => { const a = P['ua' + k], e = P['fa' + k], ax = a.clone().sub(e).normalize(), out = V(s, 0, 0).addScaledVector(ax, -ax.x * s).normalize(); return { a, e, ax, at: (t) => { K.arm = true; const b = K.at(a.clone().lerp(e, t).addScaledVector(out, 0.35), out.clone().negate(), { up: ax, mix: 0.4 }); K.arm = false; return b; } }; };
    const ring = (k, s, L, c, h) => { K.arm = true; const q = arm(k, s); for (const t of L) K.band('ua' + k, q.a.clone().lerp(q.e, t), q.ax, h, c, { r: 0.13, off: 0.008 }); K.arm = false; };
    if (id === 'light') for (const [k, s] of SD) { const b = arm(k, s).at(0.62); K.add('ua' + k, b, 'cloth', rb(0.05, 0.022, 0.006, 0.002), C.dark, M(0, 0, 0.002)); }
    if (id === 'bite') for (const [k, s] of SD) { ring(k, s, [0.34, 0.52, 0.7], C.cloth, 0.044); const q = arm(k, s); for (const t of [0.14, 0.34, 0.52, 0.7]) { const b = q.at(t); K.add('ua' + k, b, 'hard', pad(t < 0.2 ? 0.12 : 0.096, 0.056, 0.018), C.hard, M(0, 0, 0.006)); } }
    if (id === 'heavy') { for (const [k, s] of SD) { const q = arm(k, s); [[0.0, 0.17, 0.125, 0.044], [0.24, 0.152, 0.11, 0.034], [0.46, 0.134, 0.098, 0.026]].forEach(([t, w, h, d], i) => { const b = q.at(t); K.add('ua' + k, b, 'cloth', pad(w * 1.08, h * 1.1, d), C.cloth, M(0, 0, -0.004)); K.add('ua' + k, b, 'hard', pad(w * 0.86, h * 0.84, d), C.hard, M(0, 0, 0.005)); if (!i) for (const x of [-0.04, 0.04]) K.add('ua' + k, b, 'hard', cy(0.006, 0.006, 0.006, 10), 0x3a3d39, M(x, 0, d + 0.001, PI / 2)); }); }
      const g = K.at(V(0, P.hips.y - 0.03, 0.8), F, { mix: 0.1 }); K.add('hips', g, 'cloth', soft(0.17, 0.2, 0.03), C.cloth, M(0, -0.03, 0.02)); for (const y of [0.03, -0.01, -0.05, -0.09]) K.add('hips', g, 'cloth', rb(0.135, 0.018, 0.005, 0.002), C.hard, M(0, y, 0.052)); }
    if (id === 'elite') { for (const [k, s] of SD) { const q = arm(k, s), b = q.at(0.1), c = q.at(0.34); K.add('ua' + k, b, 'hard', pad(0.12, 0.088, 0.022), C.hard, M(0, 0, 0.002)); K.add('ua' + k, b, 'hard', rb(0.06, 0.007, 0.005, 0.002), 0x8a7a4a, M(0, -0.012, 0.022)); K.add('ua' + k, c, 'hard', pad(0.098, 0.074, 0.016), C.hard, M(0, 0, 0.002)); } }
    return;
  }
  if (slot === 'gl') { K.arm = true;
    for (const [k, s] of SD) { const h = P['ha' + k], e = P['fa' + k], ax = h.clone().sub(e).normalize(), up = V(0, 1, 0).addScaledVector(ax, -ax.y).add(V(s * 0.35, 0, 0)).normalize(), at = (d) => K.at(h.clone().addScaledVector(ax, d).addScaledVector(up, 0.25), up.clone().negate(), { up: ax, mix: 0.3 }), bn = 'ha' + k;
      const b = at(0.055); K.add(bn, b, 'hard', pad(0.07, id === 'light' ? 0.034 : 0.058, id === 'heavy' ? 0.018 : 0.012), C.hard, M(0, 0, 0)); if (id !== 'light') { const c = at(0.088); for (let i = -1.5; i <= 1.5; i++) K.add(bn, c, 'hard', pad(0.017, 0.024, 0.012), id === 'elite' ? 0x34373a : C.dark, M(i * 0.018, 0, 0)); }
      const n = id === 'bite' ? [0.1, 0.055, 0.012] : id === 'heavy' ? [0.05, 0.012] : [0.012]; for (const d of n) K.band('fa' + k, h.clone().addScaledVector(ax, -d - 0.01), ax, id === 'light' ? 0.022 : 0.036, id === 'bite' ? C.cloth : C.dark, { r: 0.11, off: 0.005 }); if (id === 'bite' || id === 'heavy') K.add('fa' + k, at(-0.075), 'hard', pad(0.07, 0.11, 0.02), C.hard, M(0, 0, 0.005)); }
    K.arm = false; return; }
  if (slot === 'kn') { for (const [k] of SD) { K.knee(k, C.cloth, id === 'heavy' ? 1.16 : id === 'light' ? 0.96 : 1.06, C.hard, C.dark); if (id !== 'light') { const a = P['ca' + k], f = P['ft' + k], b = K.at(a.clone().lerp(f, 0.42).setZ(0.7), F, { mix: 0.15 }), w = id === 'heavy' ? 0.108 : 0.09, h = id === 'elite' ? 0.13 : 0.22; K.add('ca' + k, b, 'cloth', pad(w * 1.12, h * 1.06, 0.02), C.cloth, M(0, 0, -0.004)); K.add('ca' + k, b, 'hard', pad(w * 0.9, h * 0.9, 0.024), C.hard, M(0, 0, 0.004)); if (id === 'heavy') for (const y of [-0.06, 0, 0.06]) K.add('ca' + k, b, 'hard', rb(w * 0.6, 0.007, 0.006, 0.002), C.dark, M(0, y, 0.026)); } } return; }
  if (slot === 'bt') for (const [k] of SD) { const a = P['ca' + k], f = P['ft' + k], ax = a.clone().sub(f).normalize(), L = { light: [[0.075, 0.018]], bite: [[0.07, 0.03], [0.115, 0.03]], heavy: [[0.06, 0.03], [0.12, 0.03]], elite: [[0.05, 0.02], [0.085, 0.02], [0.12, 0.02]] }[id]; for (const [d, h] of L) K.band('ca' + k, f.clone().addScaledVector(ax, d), ax, h, C.dark, { r: 0.16, off: 0.006 });
    if (id !== 'light') { K.only = 'boots_op'; const b = K.at(V(f.x, f.y + 0.4, f.z + 0.16), DN, { up: V(0, 0, 1), mix: 0.6 }); K.only = null; K.add('ft' + k, b, 'hard', pad(0.09, 0.09, id === 'heavy' ? 0.024 : 0.014), C.hard, M(0, 0, -0.004)); } }
}
