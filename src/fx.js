// 폭발·섬광탄·연기·파편 파티클 (재질은 시작할 때 한 번만 만들어 셰이더 재컴파일 없음)
import * as THREE from 'three';

const rnd = (a, b) => a + Math.random() * (b - a);
function canvasTex(draw, n = 128) { const c = document.createElement('canvas'); c.width = c.height = n; draw(c.getContext('2d'), n); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
// 연기: 부드러운 원 여러 개를 겹친 뭉게 텍스처
const smokeTex = canvasTex((x, n) => {
  for (let i = 0; i < 26; i++) { const r = rnd(n * 0.12, n * 0.3), cx = n / 2 + rnd(-1, 1) * (n * 0.42 - r) * 0.8, cy = n / 2 + rnd(-1, 1) * (n * 0.42 - r) * 0.8, g = x.createRadialGradient(cx, cy, 0, cx, cy, r); const a = rnd(0.12, 0.3); g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, n, n); }
});
const glowTex = canvasTex((x, n) => { const g = x.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,0.75)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, n, n); }, 64);
const scorchTex = canvasTex((x, n) => {
  const g = x.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); g.addColorStop(0, 'rgba(0,0,0,0.85)'); g.addColorStop(0.45, 'rgba(0,0,0,0.55)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, n, n);
  for (let i = 0; i < 40; i++) { const a = rnd(0, 7), l = rnd(n * 0.2, n * 0.48); x.strokeStyle = `rgba(0,0,0,${rnd(0.1, 0.35)})`; x.lineWidth = rnd(1, 4); x.beginPath(); x.moveTo(n / 2, n / 2); x.lineTo(n / 2 + Math.cos(a) * l, n / 2 + Math.sin(a) * l); x.stroke(); }
});

const VS = `attribute float aSize; attribute float aAlpha; attribute vec3 aCol; attribute float aRot; uniform float uScale;
varying float vA; varying vec3 vC; varying float vR;
void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aSize * uScale / -mv.z; vA = aAlpha; vC = aCol; vR = aRot; }`;
const FS = `uniform sampler2D uMap; varying float vA; varying vec3 vC; varying float vR;
void main(){ vec2 p = gl_PointCoord - 0.5; float c = cos(vR), s = sin(vR); p = vec2(c*p.x - s*p.y, s*p.x + c*p.y) + 0.5; vec4 t = texture2D(uMap, p); gl_FragColor = vec4(vC * t.rgb, t.a * vA); if (gl_FragColor.a < 0.004) discard; }`;

class Pool {
  constructor(scene, n, tex, additive, order) {
    this.n = n; this.p = []; const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(n * 3); this.size = new Float32Array(n); this.alpha = new Float32Array(n); this.col = new Float32Array(n * 3); this.rot = new Float32Array(n);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aAlpha', new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aCol', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aRot', new THREE.BufferAttribute(this.rot, 1).setUsage(THREE.DynamicDrawUsage));
    this.u = { uMap: { value: tex }, uScale: { value: 500 } };
    this.mat = new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending });
    this.pts = new THREE.Points(g, this.mat); this.pts.frustumCulled = false; this.pts.renderOrder = order; g.setDrawRange(0, 0); scene.add(this.pts);
  }
  add(o) { if (this.p.length >= this.n) this.p.shift(); o.t = 0; o.rot = o.rot ?? rnd(0, 6.28); o.rv = o.rv ?? rnd(-0.6, 0.6); this.p.push(o); }
  update(dt, cam, h, solid) {
    this.u.uScale.value = h * cam.projectionMatrix.elements[5] * 0.5;
    let k = 0; for (let i = this.p.length - 1; i >= 0; i--) { const o = this.p[i]; o.t += dt; if (o.t >= o.life) { this.p.splice(i, 1); continue; } }
    for (const o of this.p) {
      const f = o.t / o.life, dr = Math.exp(-(o.drag || 0) * dt);
      o.vx *= dr; o.vz *= dr; o.vy = o.vy * dr - (o.g || 0) * dt + (o.lift || 0) * dt; o.y += o.vy * dt;
      if (solid) { // 벽을 못 뚫고 막히면 벽면을 따라 미끄러진다 (반지름만큼 앞을 검사해 스프라이트가 벽에 덜 겹치게)
        const r = Math.min(0.6, o.s0 * 0.3), nx = o.x + o.vx * dt, nz = o.z + o.vz * dt, sx = Math.sign(o.vx) * r, sz = Math.sign(o.vz) * r;
        if (solid(nx + sx, o.z)) { o.vx *= -0.15; o.vz *= 1.15; } else o.x = nx;
        if (solid(o.x, nz + sz)) { o.vz *= -0.15; o.vx *= 1.15; } else o.z = nz;
      } else { o.x += o.vx * dt; o.z += o.vz * dt; } if (o.y < 0.03) { o.y = 0.03; o.vy = Math.abs(o.vy) * 0.25; o.vx *= 0.6; o.vz *= 0.6; } o.rot += o.rv * dt;
      const fadeIn = o.fin ? Math.min(1, o.t / o.fin) : 1, a = o.a0 * fadeIn * Math.pow(1 - f, o.pow || 1.4);
      this.pos[k * 3] = o.x; this.pos[k * 3 + 1] = o.y; this.pos[k * 3 + 2] = o.z; let sz = o.s0 + (o.s1 - o.s0) * (1 - Math.pow(1 - f, 2.2));
      if (solid) { // 벽 가까이 붙은 연기는 덜 부풀고 벽에서 밀려나 옆방으로 번져 보이지 않게
        const rr = sz * 0.36; let bx = 0, bz = 0;
        if (solid(o.x + rr, o.z)) bx--; if (solid(o.x - rr, o.z)) bx++; if (solid(o.x, o.z + rr)) bz--; if (solid(o.x, o.z - rr)) bz++;
        if (bx || bz) { o.vx += bx * dt * 1.6; o.vz += bz * dt * 1.6; o.k = Math.max(0.5, (o.k ?? 1) - dt * 1.2); } else o.k = Math.min(1, (o.k ?? 1) + dt * 0.25);
        sz *= o.k; }
      this.size[k] = sz; this.alpha[k] = a; this.rot[k] = o.rot;
      const c0 = o.c0, c1 = o.c1 || o.c0, cf = Math.min(1, f * (o.cs || 1)); this.col[k * 3] = c0[0] + (c1[0] - c0[0]) * cf; this.col[k * 3 + 1] = c0[1] + (c1[1] - c0[1]) * cf; this.col[k * 3 + 2] = c0[2] + (c1[2] - c0[2]) * cf; k++;
    }
    const g = this.pts.geometry; g.setDrawRange(0, k); if (k) for (const n of ['position', 'aSize', 'aAlpha', 'aCol', 'aRot']) g.attributes[n].needsUpdate = true;
  }
}
const C = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };

// ───────── 총기 효과: 화염 · 탄피 · 예광 · 피탄 ─────────
// 총구 화염 아틀라스 4종: 옆으로 새는 가스 제트 + 불규칙한 앞불꽃. 왼쪽 끝이 총구
const flashTex = (() => { const W = 256, H = 128, c = document.createElement('canvas'); c.width = W; c.height = H * 4; const x = c.getContext('2d'); x.globalCompositeOperation = 'lighter'; let sd = 7; const R = (a, b) => { sd = (sd * 16807) % 2147483647; return a + (sd / 2147483647) * (b - a); };
  const blob = (px, py, r, col, a) => { const g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(0.45, `rgba(${col},${a * 0.45})`); g.addColorStop(1, `rgba(${col},0)`); x.fillStyle = g; x.fillRect(px - r, py - r, r * 2, r * 2); };
  for (let k = 0; k < 4; k++) { x.save(); x.beginPath(); x.rect(0, k * H, W, H); x.clip(); const cy = k * H + H / 2, L = R(150, 225);
    for (let i = 0; i < 70; i++) { const t = Math.pow(R(0, 1), 0.8), w = 30 * Math.sin(Math.min(1, t * 1.15 + 0.12) * Math.PI) * R(0.3, 1); blob(18 + t * L, cy + R(-1, 1) * w * 0.8, R(5, 17) * (1 - t * 0.45), t < 0.35 ? '255,214,140' : t < 0.7 ? '255,150,60' : '214,84,24', 0.2); }
    for (let j = 0; j < 3; j++) { const a = R(-0.5, 0.5), l = L * R(0.5, 0.95); for (let i = 0; i < 16; i++) { const t = i / 16; blob(18 + Math.cos(a) * l * t, cy + Math.sin(a) * l * t * 0.7, 8 * (1 - t) + 1.5, '255,190,105', 0.26); } } // 갈라지는 혀
    for (const s of [-1, 1]) { const l = R(26, 52), a = R(0.9, 1.3); for (let i = 0; i < 12; i++) { const t = i / 12; blob(16 + Math.cos(a) * l * t, cy + s * Math.sin(a) * l * t, 7 * (1 - t) + 1, '255,196,120', 0.24); } } // 소염기 옆구멍
    blob(22, cy, 20, '255,244,214', 0.95); blob(38, cy, 14, '255,238,196', 0.7); x.restore(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
function gunFX(scene, smoke, glow, debris) {
  // 화염: 총열 축을 따라 3장을 겹쳐 어느 각도에서도 부피가 보이게 한다. 재질을 공유하고 4벌을 미리 만들어 둔다
  const geos = [0, 1, 2, 3].map((k) => { const pos = [], uv = [], ix = []; for (let i = 0; i < 3; i++) { const a = i * Math.PI / 3, cx = Math.cos(a) * 0.25, cy = Math.sin(a) * 0.25, b = pos.length / 3; for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const s = v * 2 - 1; pos.push(cx * s, cy * s, u - 0.07); uv.push(u, 1 - (k + 1 - v) / 4); } ix.push(b, b + 1, b + 2, b, b + 2, b + 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); return g; });
  const FM = [1, 0.5].map((o) => new THREE.MeshBasicMaterial({ map: flashTex, transparent: true, opacity: o, depthWrite: false, side: THREE.DoubleSide, color: new THREE.Color(3.2, 2.5, 1.9) })); // 일반 합성: 밝은 벽 앞에서도 불꽃 색이 묻히지 않는다
  const F = Array.from({ length: 12 }, () => { const m = new THREE.Mesh(geos[0], FM[0]); m.visible = false; m.renderOrder = 11; scene.add(m); return { m, n: 0 }; }); let fi = 0;
  // 탄피 3종: 소총(병목) · 권총 · 산탄 (탑뷰에서 보이도록 실물의 약 1.5배)
  const lat = (p) => new THREE.LatheGeometry(p.map(([r, y]) => new THREE.Vector2(r, y)), 9), brass = new THREE.MeshStandardMaterial({ color: 0xc79a45, metalness: 0.85, roughness: 0.3 }), hullM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.15 });
  const hull = lat([[0, -0.045], [0.0165, -0.045], [0.0165, -0.028], [0.0155, -0.028], [0.0155, 0.045], [0, 0.045]]); { const p = hull.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) c.set(p.getY(i) < -0.027 ? [0.55, 0.38, 0.12] : [0.42, 0.03, 0.02], i * 3); hull.setAttribute('color', new THREE.BufferAttribute(c, 3)); }
  const KD = { rifle: { g: lat([[0, -0.034], [0.0078, -0.034], [0.0078, 0.017], [0.0048, 0.024], [0.0048, 0.034], [0.0036, 0.03]]), m: brass, n: 260, r: 0.0078 }, pistol: { g: lat([[0, -0.016], [0.0078, -0.016], [0.0076, 0.016], [0.006, 0.013]]), m: brass, n: 160, r: 0.0078 }, hull: { g: hull, m: hullM, n: 50, r: 0.0165 } };
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  for (const k in KD) { const K = KD[k]; K.im = new THREE.InstancedMesh(K.g, K.m, K.n); K.im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); K.im.frustumCulled = false; K.im.receiveShadow = true; K.im.count = 0; K.next = 0; scene.add(K.im); } const live = [];
  // 예광 줄기: 총구에서 표적까지 실제로 날아간다
  const TN = 28, tg = new THREE.BoxGeometry(1, 1, 1).translate(0, 0, -0.5), tm = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.5, 0.6), transparent: true, opacity: 0.6, depthWrite: false }), ti = new THREE.InstancedMesh(tg, tm, TN); ti.instanceMatrix.setUsage(THREE.DynamicDrawUsage); ti.frustumCulled = false; ti.count = 0; ti.renderOrder = 10; scene.add(ti); const tr = [];
  // 떨어진 탄창
  const mags = [];
  const fall = (o, dt, solid, floor) => { o.vy -= 9.8 * dt; const nx = o.x + o.vx * dt, nz = o.z + o.vz * dt; if (solid && solid(nx, o.z)) o.vx *= -0.35; else o.x = nx; if (solid && solid(o.x, nz)) o.vz *= -0.35; else o.z = nz; o.y += o.vy * dt; o.rx += o.wx * dt; o.ry += o.wy * dt; if (o.y < floor && o.vy < 0) { o.y = floor; o.b++; const hard = -o.vy; o.vy = hard * (o.b > 3 ? 0 : o.e * rnd(0.7, 1.2)); o.vx = o.vx * 0.62 + rnd(-0.25, 0.25) * hard * 0.3; o.vz = o.vz * 0.62 + rnd(-0.25, 0.25) * hard * 0.3; o.wx *= rnd(-0.7, 0.6); o.wy *= 0.6; if (o.snd && o.b <= 2 && hard > 0.5) o.snd(o.b === 2, o.x, o.z); return o.b > 3 || hard < 0.45; } return false; };
  return {
    // p 총구 위치, d 총구 방향(단위 벡터), k 크기, o {sup, big}
    muzzle(p, dx, dy, dz, k, o = {}) {
      if (k > 0.12) { const f = F[fi++ % F.length], m = f.m; m.geometry = geos[(Math.random() * 4) | 0]; m.material = FM[0]; m.position.copy(p); m.rotation.set(0, 0, 0); m.lookAt(p.x + dx, p.y + dy, p.z + dz); m.rotateZ(rnd(0, 6.28)); f.k = k; const w = rnd(0.85, 1.25); m.scale.set(k * w, k * w, k * rnd(0.8, 1.3)); m.visible = true; f.n = 0; }
      const ns = o.sup ? 0 : o.big ? 14 : k > 0.5 ? 5 : 3; for (let i = 0; i < ns; i++) { const s = rnd(5, 15), a = rnd(-0.28, 0.28) * (o.big ? 1.3 : 1); glow.add({ x: p.x, y: p.y, z: p.z, vx: (dx + dz * a) * s, vy: rnd(-0.6, 1.4), vz: (dz - dx * a) * s, g: 7, drag: 5, life: rnd(0.05, 0.16), s0: rnd(0.035, 0.07), s1: 0.02, a0: 0.9, c0: [1, 0.82, 0.45], c1: [0.9, 0.3, 0.05], pow: 0.9 }); } // 타다 남은 화약 알갱이
      const n = o.big ? 5 : o.sup ? 1 : 2; for (let i = 0; i < n; i++) { const s = rnd(1.2, 3.4) * (o.big ? 1.5 : 1), g = rnd(0.5, 0.62); smoke.add({ x: p.x + dx * 0.12 * i, y: p.y, z: p.z + dz * 0.12 * i, vx: dx * s + rnd(-0.2, 0.2), vy: rnd(0.05, 0.3), vz: dz * s + rnd(-0.2, 0.2), drag: 5, lift: 0.35, life: rnd(0.45, 1.0) * (o.big ? 1.5 : 1), s0: 0.1, s1: rnd(0.45, 0.8) * (o.big ? 1.6 : 1), a0: 0.2, c0: [g, g, g], pow: 1.6 }); }
    },
    wisp(p) { const g = rnd(0.6, 0.72); smoke.add({ x: p.x, y: p.y, z: p.z, vx: rnd(-0.06, 0.06), vy: rnd(0.25, 0.45), vz: rnd(-0.06, 0.06), drag: 0.6, lift: 0.1, life: rnd(0.7, 1.2), s0: 0.05, s1: rnd(0.2, 0.34), a0: 0.2, fin: 0.12, c0: [g, g, g], pow: 1.4 }); }, // 달궈진 총구에서 피어오르는 연기
    eject(kind, p, vx, vy, vz, snd) {
      const K = KD[kind], i = K.next; K.next = (i + 1) % K.n; K.im.count = Math.max(K.im.count, i + 1); for (let j = live.length - 1; j >= 0; j--) if (live[j].K === K && live[j].i === i) live.splice(j, 1);
      live.push({ K, i, x: p.x, y: p.y, z: p.z, vx, vy, vz, rx: rnd(0, 6), ry: rnd(0, 6), wx: rnd(16, 38) * (Math.random() < 0.5 ? -1 : 1), wy: rnd(-14, 14), b: 0, e: kind === 'hull' ? 0.28 : 0.42, snd, roll: 0 });
      const g = 0.62; smoke.add({ x: p.x, y: p.y, z: p.z, vx: vx * 0.35, vy: 0.3, vz: vz * 0.35, drag: 4, life: 0.4, s0: 0.05, s1: 0.24, a0: 0.18, c0: [g, g, g], pow: 1.5 });
    },
    tracer(ax, ay, az, bx, by, bz, hot) { if (tr.length >= TN) tr.shift(); const l = Math.hypot(bx - ax, by - ay, bz - az); if (l < 0.6) return; tr.push({ ax, ay, az, dx: (bx - ax) / l, dy: (by - ay) / l, dz: (bz - az) / l, l, s: 0, hot }); },
    mag(srcs, vx, vz, snd) { // 총에서 빠진 탄창 메시를 그대로 떨어뜨린다
      const g = new THREE.Group(); let c = null; for (const s of srcs) { s.updateWorldMatrix(true, false); const m = new THREE.Mesh(s.geometry, s.material); m.matrixAutoUpdate = false; m.castShadow = true; if (!c) { c = new THREE.Vector3(); let n = 0; const ix = s.geometry.index.array, p = s.geometry.attributes.position; for (let i = 0; i < ix.length; i += 31) { c.add(v.fromBufferAttribute(p, ix[i])); n++; } c.multiplyScalar(1 / n).applyMatrix4(s.matrixWorld); } m.matrix.copy(s.matrixWorld).premultiply(m4.makeTranslation(-c.x, -c.y, -c.z)); g.add(m); } if (!c) return;
      if (mags.length >= 20) scene.remove(mags.shift().g); const sp = new THREE.Group(); sp.add(g); sp.position.copy(c); scene.add(sp); mags.push({ g: sp, x: c.x, y: c.y, z: c.z, vx, vy: -0.6, vz, rx: 0, ry: 0, wx: rnd(-3, 3), wy: rnd(-2, 2), b: 0, e: 0.18, snd, live: true });
    },
    // 피탄: 벽=파편·먼지 원뿔·불꽃, 사람=피 안개 (nx,nz = 튀어나오는 방향)
    wall(x, y, z, nx, nz, metal) {
      const n = metal ? 10 : 4; for (let i = 0; i < n; i++) { const a = rnd(-1, 1), s = rnd(2, 8); glow.add({ x, y, z, vx: (nx - nz * a) * s, vy: rnd(-1, 4), vz: (nz + nx * a) * s, g: 11, drag: 2.5, life: rnd(0.08, 0.28), s0: rnd(0.03, 0.055), s1: 0.02, a0: 1, c0: [1, 0.85, 0.55], c1: [1, 0.35, 0.06], pow: 0.8 }); }
      for (let i = 0; i < 4; i++) { const a = rnd(-0.6, 0.6), s = rnd(0.6, 3), g = rnd(0.5, 0.62); smoke.add({ x: x + nx * 0.05, y, z: z + nz * 0.05, vx: (nx - nz * a) * s, vy: rnd(-0.1, 0.7), vz: (nz + nx * a) * s, drag: 4.5, g: 0.25, life: rnd(0.4, 1.1), s0: 0.08, s1: rnd(0.35, 0.75), a0: 0.42, c0: [g, g * 0.96, g * 0.9], pow: 1.6 }); }
      if (Math.random() < 0.7) debris(x + nx * 0.06, y, z + nz * 0.06, 2, [0x8c8780, 0xa39c90, 0x6d6a64], 1.8, 0.035);
    },
    blood(x, y, z, dx, dz) { for (let i = 0; i < 5; i++) { const a = rnd(-0.45, 0.45), s = rnd(1, 4.2), r = rnd(0.16, 0.27); smoke.add({ x: x + dx * 0.12, y: y + rnd(-0.06, 0.06), z: z + dz * 0.12, vx: (dx - dz * a) * s, vy: rnd(-0.2, 0.9), vz: (dz + dx * a) * s, drag: 5, g: 2.2, life: rnd(0.18, 0.42), s0: 0.06, s1: rnd(0.18, 0.4), a0: 0.6, c0: [r, 0.012, 0.01], pow: 1.2 }); }
      for (let i = 0; i < 5; i++) { const a = rnd(-0.5, 0.5), s = rnd(2, 5); smoke.add({ x, y, z, vx: (dx - dz * a) * s, vy: rnd(0, 1.6), vz: (dz + dx * a) * s, drag: 1.2, g: 9, life: rnd(0.25, 0.5), s0: 0.05, s1: 0.035, a0: 0.95, c0: [0.13, 0.006, 0.005], pow: 0.4 }); } },
    update(dt, solid) {
      for (const f of F) if (f.m.visible) { if (++f.n === 2) { f.m.material = FM[1]; f.m.scale.multiplyScalar(0.72); f.m.scale.z *= 1.25; } else if (f.n > 2 + (dt < 0.012 ? 2 : 0)) f.m.visible = false; }
      for (let i = live.length - 1; i >= 0; i--) { const o = live[i], K = o.K; const done = fall(o, dt, solid, K.r); if (done) { o.y = K.r; live.splice(i, 1); q.setFromEuler(e.set(Math.PI / 2, o.ry, 0, 'YXZ')); } else q.setFromEuler(e.set(o.rx, o.ry, 0, 'YXZ')); m4.compose(v.set(o.x, o.y, o.z), q, one); K.im.setMatrixAt(o.i, m4); K.im.instanceMatrix.needsUpdate = true; }
      for (const o of mags) if (o.live) { if (fall(o, dt, solid, 0.02)) { o.live = false; o.g.rotation.set(0, o.ry, Math.PI / 2); } else o.g.rotation.set(o.rx, o.ry, 0); o.g.position.set(o.x, o.y, o.z); }
      let k = 0; for (let i = tr.length - 1; i >= 0; i--) { const t = tr[i]; t.s += dt * 150; if (t.s - 2.4 > t.l) tr.splice(i, 1); } for (const t of tr) { const h = Math.min(t.s, t.l), l = h - Math.max(0, t.s - (t.hot ? 1.9 : 1.1)); if (l <= 0.01) continue; const w = t.hot ? 0.022 : 0.012; v.set(t.ax + t.dx * h, t.ay + t.dy * h, t.az + t.dz * h); q.setFromUnitVectors(ZP, V2.set(t.dx, t.dy, t.dz)); m4.compose(v, q, V3.set(w, w, l)); ti.setMatrixAt(k++, m4); } ti.count = k; if (k) ti.instanceMatrix.needsUpdate = true;
    },
    warm() { m4.makeTranslation(0, -50, 0); for (const k in KD) { KD[k].im.setMatrixAt(0, m4); KD[k].im.count = Math.max(1, KD[k].im.count); } ti.setMatrixAt(0, m4); ti.count = 1; for (const f of F) { f.m.visible = true; f.m.position.set(0, -50, 0); f.n = 9; } F[1].m.material = FM[1]; },
  };
}
const ZP = new THREE.Vector3(0, 0, 1), V2 = new THREE.Vector3(), V3 = new THREE.Vector3();
export function createFX(scene) {
  const smoke = new Pool(scene, 420, smokeTex, false, 9), glow = new Pool(scene, 380, glowTex, true, 10), GUN = gunFX(scene, smoke, glow, (...a) => debris(...a));
  // 파편: 인스턴스 상자 (중력·바닥 튕김)
  const DN = 160, deb = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: 0.9 }), DN); deb.instanceMatrix.setUsage(THREE.DynamicDrawUsage); deb.castShadow = true; deb.frustumCulled = false; deb.count = 0; scene.add(deb);
  deb.setColorAt(0, new THREE.Color(1, 1, 1)); const D = [], m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3(), col = new THREE.Color();
  // 그을음 자국
  const scMat = new THREE.MeshBasicMaterial({ map: scorchTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), scGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), scorch = [];
  function addScorch(x, z, s) { let m; if (scorch.length >= 30) m = scorch.shift(); else { m = new THREE.Mesh(scGeo, scMat); m.renderOrder = 1; scene.add(m); } m.position.set(x, 0.025, z); m.rotation.y = rnd(0, 6.28); m.scale.set(s, 1, s); m.updateMatrix(); m.matrixAutoUpdate = false; scorch.push(m); }
  function debris(x, y, z, n, colors, speed, size) { for (let i = 0; i < n; i++) { if (D.length >= DN) D.shift(); const a = rnd(0, 6.28), sp = rnd(0.3, 1) * speed; D.push({ x, y, z, vx: Math.cos(a) * sp, vy: rnd(1.5, 5.5), vz: Math.sin(a) * sp, rx: rnd(0, 6), ry: rnd(0, 6), rv: rnd(-14, 14), s: rnd(0.4, 1) * size, sy: rnd(0.3, 1), c: colors[(Math.random() * colors.length) | 0], t: 0, rest: false }); } }

  return {
    gun: GUN,
    // 섬광탄: 순간 백색 섬광 + 불꽃 + 하얀 연기 + 작은 그을음
    flashbang(x, z) {
      glow.add({ x, y: 0.4, z, vx: 0, vy: 0, vz: 0, life: 0.12, s0: 6, s1: 9, a0: 1, c0: [1, 1, 1], pow: 2.5, rv: 0 });
      glow.add({ x, y: 0.3, z, vx: 0, vy: 0, vz: 0, life: 0.35, s0: 2.5, s1: 4, a0: 0.9, c0: [1, 0.97, 0.9], c1: [1, 0.7, 0.4], pow: 2 });
      for (let i = 0; i < 34; i++) { const a = rnd(0, 6.28), sp = rnd(4, 12); glow.add({ x, y: 0.25, z, vx: Math.cos(a) * sp, vy: rnd(1, 5), vz: Math.sin(a) * sp, g: 9, drag: 3.5, life: rnd(0.15, 0.5), s0: rnd(0.08, 0.16), s1: 0.03, a0: 1, c0: [1, 0.95, 0.8], c1: [1, 0.5, 0.15], pow: 1 }); }
      for (let i = 0; i < 16; i++) { const a = rnd(0, 6.28), sp = rnd(0.4, 2.2); const g = rnd(0.78, 0.9); smoke.add({ x: x + rnd(-0.2, 0.2), y: rnd(0.15, 0.7), z: z + rnd(-0.2, 0.2), vx: Math.cos(a) * sp, vy: rnd(0.1, 0.6), vz: Math.sin(a) * sp, drag: 1.1, lift: 0.12, life: rnd(3.5, 7), s0: rnd(0.5, 0.9), s1: rnd(2.4, 3.8), a0: rnd(0.45, 0.7), fin: 0.08, c0: [g, g, g * 0.98], pow: 1.3 }); }
      addScorch(x, z, 0.9);
    },
    // 폭약·폭발: 화구 + 불티 + 검은 연기 기둥 + 바닥 먼지 + 파편 + 큰 그을음
    explosion(x, z, size = 1, wood = true) {
      for (let i = 0; i < 14; i++) { const a = rnd(0, 6.28), sp = rnd(1, 4) * size; glow.add({ x: x + rnd(-0.3, 0.3), y: rnd(0.4, 1.4), z: z + rnd(-0.3, 0.3), vx: Math.cos(a) * sp, vy: rnd(0.5, 3), vz: Math.sin(a) * sp, drag: 5, life: rnd(0.18, 0.45), s0: rnd(0.9, 1.6) * size, s1: rnd(2.2, 3.2) * size, a0: 0.7, c0: [1, 0.78, 0.45], c1: [0.75, 0.2, 0.03], cs: 2, pow: 1.6 }); }
      glow.add({ x, y: 1, z, vx: 0, vy: 0, vz: 0, life: 0.09, s0: 4.5 * size, s1: 6 * size, a0: 0.55, c0: [1, 0.8, 0.5], pow: 2 });
      for (let i = 0; i < 45; i++) { const a = rnd(0, 6.28), sp = rnd(5, 16) * size; glow.add({ x, y: rnd(0.4, 1.2), z, vx: Math.cos(a) * sp, vy: rnd(1, 8), vz: Math.sin(a) * sp, g: 10, drag: 2.2, life: rnd(0.4, 1.4), s0: rnd(0.07, 0.15), s1: 0.03, a0: 1, c0: [1, 0.8, 0.4], c1: [0.8, 0.2, 0.02], pow: 0.8 }); }
      for (let i = 0; i < 22; i++) { const a = rnd(0, 6.28), sp = rnd(0.5, 2.5) * size, g = rnd(0.13, 0.24); smoke.add({ x: x + rnd(-0.4, 0.4), y: rnd(0.4, 1.6), z: z + rnd(-0.4, 0.4), vx: Math.cos(a) * sp, vy: rnd(0.6, 2.2), vz: Math.sin(a) * sp, drag: 1.3, lift: 0.25, life: rnd(4, 9), s0: rnd(1, 1.6) * size, s1: rnd(3.5, 5.5) * size, a0: rnd(0.6, 0.85), fin: 0.15, c0: [0.35, 0.28, 0.22], c1: [g, g * 0.97, g * 0.95], cs: 3, pow: 1.2 }); }
      for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.28 + rnd(-0.2, 0.2), sp = rnd(3, 6) * size, g = rnd(0.42, 0.52); smoke.add({ x, y: 0.25, z, vx: Math.cos(a) * sp, vy: 0.05, vz: Math.sin(a) * sp, drag: 2.4, lift: 0.05, life: rnd(2, 3.5), s0: 0.8 * size, s1: rnd(2.5, 3.5) * size, a0: 0.5, fin: 0.05, c0: [g, g * 0.95, g * 0.88], pow: 1.5 }); }
      debris(x, 1, z, Math.round(26 * size), wood ? [0x5a3e26, 0x7a5636, 0x3b2a1a, 0x8c8780] : [0x6d6a64, 0x8c8780, 0x4a4844], 7 * size, 0.09);
      addScorch(x, z, 2.4 * size);
    },
    puff(x, y, z, hex, size, life) { const c = C(hex); smoke.add({ x, y, z, vx: rnd(-0.3, 0.3), vy: rnd(0.05, 0.3), vz: rnd(-0.3, 0.3), drag: 2, life: life * 1.6, s0: 0.25, s1: 0.24 * (1 + 3 * size), a0: 0.55, c0: c, pow: 1.5 }); },
    update(dt, cam, h, solid) {
      GUN.update(dt, solid); smoke.update(dt, cam, h, solid); glow.update(dt, cam, h, solid);
      let k = 0; for (let i = D.length - 1; i >= 0; i--) { if ((D[i].t += dt) > 14) D.splice(i, 1); }
      for (const o of D) {
        if (!o.rest) { o.vy -= 14 * dt; const nx = o.x + o.vx * dt, nz = o.z + o.vz * dt; if (solid && solid(nx, nz)) { o.vx *= -0.4; o.vz *= -0.4; } else { o.x = nx; o.z = nz; } o.y += o.vy * dt; o.rx += o.rv * dt; o.ry += o.rv * 0.7 * dt; if (o.y < o.s * 0.3) { o.y = o.s * 0.3; o.vy = -o.vy * 0.3; o.vx *= 0.55; o.vz *= 0.55; o.rv *= 0.5; if (Math.abs(o.vy) < 0.4 && Math.hypot(o.vx, o.vz) < 0.3) o.rest = true; } }
        const s = o.s * (o.t > 12 ? Math.max(0.01, 1 - (o.t - 12) / 2) : 1);
        m4.compose(v.set(o.x, o.y, o.z), q.setFromEuler(e.set(o.rx, o.ry, 0)), sc.set(s, s * o.sy, s * 0.7)); deb.setMatrixAt(k, m4); deb.setColorAt(k, col.setHex(o.c)); k++;
      }
      deb.count = k; deb.instanceMatrix.needsUpdate = true; if (deb.instanceColor) deb.instanceColor.needsUpdate = true;
    },
    clear() { smoke.p.length = 0; glow.p.length = 0; D.length = 0; for (const m of scorch) scene.remove(m); scorch.length = 0; },
    warm() { GUN.warm(); smoke.add({ x: 0, y: -50, z: 0, vx: 0, vy: 0, vz: 0, life: 0.05, s0: 1, s1: 1, a0: 0.01, c0: [1, 1, 1] }); glow.add({ x: 0, y: -50, z: 0, vx: 0, vy: 0, vz: 0, life: 0.05, s0: 1, s1: 1, a0: 0.01, c0: [1, 1, 1] }); debris(0, -50, 0, 1, [0x888888], 0, 0.1); addScorch(0, -50, 0.1); },
  };
}
