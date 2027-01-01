// 화면 배율과 글자 크기 단계. 화면 높이(1080=1)와 설정의 글자 크기에 맞춰 rem 기준을 바꾼다. zoom 이 아니라 rem 이라 마우스 좌표가 그대로 맞는다
import { GFX } from './post.js';
const B = { t: [14, 15, 16, 17, 18, 20, 22], n: [16, 17, 19, 20, 22] }, MIN = { t: [12, 12.5, 13.5, 14, 15, 17, 19], n: [13.5, 14, 15.5, 16.5, 18] }; // 1080 에서의 크기, 작은 화면에서도 지키는 크기
export const UI = { u: 1, z: 1, t: B.t.slice() }; // u: 1080 기준 배율, z: 가방·은신처 창 배율, t: 지금 글자 단계(화면 픽셀)
const put = (el, k, f) => B[k].forEach((_, i) => el.style.setProperty(`--${k}${i}`, f(i).toFixed(2) + 'px')), size = (k, i) => Math.max(B[k][i] * UI.u, MIN[k][i] * Math.min(1.1, GFX.txt));
// 가방·은신처 창: 폭이 정해진 큰 창이라 화면에 들어가는 만큼만 키우고, 창이 줄어든 만큼 글자는 되돌려 읽히게 한다
export function fitBox(el) {
  if (!el) return; const k = Math.min(1.2 * UI.u, innerWidth / 1560, innerHeight / 850) / UI.u; UI.z = k; el.style.zoom = k; el.style.setProperty('--bh', Math.min(960 * UI.u, innerHeight / k - 60 * UI.u) + 'px'); for (const g of ['t', 'n']) put(el, g, (i) => Math.min(size(g, i) / k, B[g][i] * UI.u / 1.2 * 1.27));
}
export function applyScale() {
  const h = document.documentElement; UI.u = Math.max(0.8, Math.min(innerWidth / 1920, innerHeight / 1080)) * GFX.txt; h.style.fontSize = 16 * UI.u + 'px'; for (const g of ['t', 'n']) put(h, g, (i) => size(g, i)); UI.t = B.t.map((_, i) => size('t', i));
  const w = innerWidth / UI.u; h.classList.toggle('n15', w <= 1500); h.classList.toggle('n13', w <= 1360); h.classList.toggle('h82', innerHeight / UI.u <= 900); document.querySelectorAll('#hq,#inv,#supw').forEach(fitBox);
}
// 캔버스에 그릴 때: 화면 픽셀에 딱 맞는 배율. zoom 이 걸린 창 안에서도 흐려지지 않는다
export const cvDpr = (cv) => Math.min(3, (devicePixelRatio || 1) * (cv.closest('#hq,#inv') ? UI.z : 1)), cvFont = (cv, i) => (cv.closest('#hq,#inv') ? parseFloat(getComputedStyle(cv).getPropertyValue('--t' + i)) : UI.t[i]);
applyScale(); addEventListener('resize', applyScale);
