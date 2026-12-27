// 총 그림 다듬기: 찍은 빛 값을 받아 여백을 자르고 400x150 그림 파일로 만든다. 본 화면이 멈칫하지 않게 따로 돈다
const W = 640, H = 240, OW = 400, OH = 150;
const LUT = new Uint8ClampedArray(4097); for (let i = 0; i <= 4096; i++) { let u = i / 4096 * 8 * 0.62; u = u * (2.51 * u + 0.03) / (u * (2.43 * u + 0.59) + 0.14); LUT[i] = 255 * Math.pow(Math.max(0, Math.min(1, u)), 1 / 2.2); }
onmessage = async (e) => {
  try {
  const b = e.data, cv = new OffscreenCanvas(W, H); const x = cv.getContext('2d', { willReadFrequently: true }), im = x.createImageData(W, H), d = im.data; const hs = new Uint32Array(1024); let hn = 0; for (let i = 0; i < b.length; i += 4) if (b[i + 3] > 0.9) { hs[Math.min(1023, (b[i] * 0.21 + b[i + 1] * 0.72 + b[i + 2] * 0.07) * 1024 | 0)]++; hn++; } let hb = 0; for (let s = 0; hb < 1023 && s < hn * 0.8; hb++) s += hs[hb]; const ga = Math.max(1, Math.min(9, 0.17 / ((hb + 0.5) / 1024))); let x0 = W, x1 = 0, y0 = H, y1 = 0;
  for (let y = 0, t = 0; y < H; y++) for (let i = 0, a = (H - 1 - y) * W * 4; i < W; i++, a += 4, t += 4) { const al = Math.min(1, b[a + 3]); if (al < 0.004) continue; const v = 512 * ga / al; d[t] = LUT[Math.min(4096, b[a] * v) | 0]; d[t + 1] = LUT[Math.min(4096, b[a + 1] * v) | 0]; d[t + 2] = LUT[Math.min(4096, b[a + 2] * v) | 0]; d[t + 3] = 255 * al; if (al > 0.1) { if (i < x0) x0 = i; if (i > x1) x1 = i; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
  if (x1 <= x0) throw new Error('빈 그림'); x.putImageData(im, 0, 0); const w = x1 - x0 + 1, h = y1 - y0 + 1, k = Math.min((OW - 16) / w, (OH - 8) / h), o = new OffscreenCanvas(OW, OH); const q = o.getContext('2d', { willReadFrequently: true }); q.imageSmoothingQuality = 'high'; q.drawImage(cv, x0, y0, w, h, (OW - w * k) / 2, (OH - h * k) / 2, w * k, h * k);
  postMessage(await o.convertToBlob({ type: 'image/webp', quality: 0.92 })); } catch (r) { postMessage(null); }
};
