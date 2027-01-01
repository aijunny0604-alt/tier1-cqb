// 맞고 휘청임: 맞은 방향과 세기로 가슴이 먼저 꺾이고, 골반이 늦게 밀리고, 무릎이 잠깐 꺾인다. 그림만 움직이고 자리·조작·조준은 건드리지 않는다
const sp = (s, k, c, lim, dt) => { const h = dt / 3; for (let i = 0; i < 3; i++) { s[1] += (-k * s[0] - c * s[1]) * h; s[0] += s[1] * h; } if (Math.abs(s[0]) > lim) { s[0] = Math.sign(s[0]) * lim; s[1] *= 0.3; } return s[0]; };
export const newReel = () => ({ on: 0, a: [0, 0], b: [0, 0], c: [0, 0], d: [0, 0], e: [0, 0], f: [0, 0], g: [0, 0], p: 0, y: 0, r: 0, x: 0, z: 0, h: 0, n: 0 });
// a: 밀리는 방향(몸 기준, 0 이 앞), k: 세기 (권총 0.7, 소총 1, 산탄·폭발 1.6 이상)
export function reelHit(R, a, k) {
  const f = Math.cos(a), s = Math.sin(a), q = k > 1.4 ? 1 : 0.7; R.on = 1.6;
  R.a[1] += f * k * 13.5; R.b[1] += s * k * 9.5; R.c[1] += s * k * 7; R.d[1] += s * k * 1.9 * q; R.e[1] += f * k * 2 * q; R.f[1] -= k * 0.85 * q; R.g[1] -= f * k * 11;
}
// 가까이서 터졌다: 목을 움츠리고 무릎을 굽히며 밀리는 쪽으로 반걸음 비틀거린다
export function reelDuck(R, a, k) { const f = Math.cos(a), s = Math.sin(a); R.on = 1.6; R.a[1] += (4.2 + f * 2.5) * k; R.b[1] += s * 3 * k; R.c[1] += s * 4 * k; R.d[1] += s * 1.25 * k; R.e[1] += f * 1.25 * k; R.f[1] -= 1.55 * k; R.g[1] += 7 * k; }
export function reelStep(R, dt) {
  if (R.on <= 0) return; R.on -= dt; if (R.on <= 0) { for (const q of [R.a, R.b, R.c, R.d, R.e, R.f, R.g]) q[0] = q[1] = 0; R.p = R.y = R.r = R.x = R.z = R.h = R.n = 0; return; }
  const w = Math.min(1, R.on * 3); R.p = sp(R.a, 210, 15, 0.56, dt) * w; R.y = sp(R.b, 190, 15, 0.5, dt) * w; R.r = sp(R.c, 150, 12.5, 0.34, dt) * w; R.x = sp(R.d, 62, 9.5, 0.15, dt) * w; R.z = sp(R.e, 62, 9.5, 0.15, dt) * w; R.h = sp(R.f, 80, 11, 0.1, dt) * w; R.n = sp(R.g, 120, 11, 0.4, dt) * w;
}
