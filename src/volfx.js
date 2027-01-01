// 체적 폭발: 직접 돌린 유체 시뮬레이션(tools: fluid.py)을 게임 카메라 각도로 렌더한 8x8 시트를 재생한다. R=빛 받은 연기 G=불꽃 B=불투명도
import * as THREE from 'three';
const KIND = {
  expl: { url: 'expl', W: 5.6, T: 2.6, cz: 1.2, tint: [0.3, 0.27, 0.25], fire: 0.6, fd: 0.1, al: 0.9, slow: 1.9, life: 5.6 },
  bang: { url: 'bang', W: 4.6, T: 2.4, cz: 0.7, tint: [0.5, 0.51, 0.53], fire: 0.95, white: 0.8, fd: 0.065, al: 0.4, slow: 2.2, life: 4.6 },
  dust: { url: 'dust', W: 7, T: 2.2, cz: 0.25, tint: [0.5, 0.46, 0.4], fire: 0, slow: 1.6, life: 3.6 },
};
const M = 40, CELL = 0.3, SPAN = M * CELL, tex = {};
export function loadVol(base) { const tl = new THREE.TextureLoader(); return Promise.all(Object.keys(KIND).map((k) => tl.loadAsync(`${base}fx/${KIND[k].url}.webp`).then((t) => { t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter; tex[k] = t; }).catch((e) => console.warn('폭발 시트 로드 실패', k, e)))); }
const VS = `uniform float uSz; varying vec2 vUv; varying vec3 vW; uniform float uFx;
void main(){ vUv = vec2(uFx > 0. ? uv.x : 1. - uv.x, uv.y); vec3 r = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), u = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  vec3 c = (modelMatrix * vec4(0., 0., 0., 1.)).xyz; vW = c + (r * position.x + u * position.y) * uSz; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`;
const FS = `uniform sampler2D uT, uM; uniform float uF, uA, uH, uE, uSpan, uWh; uniform vec3 uC, uO; varying vec2 vUv; varying vec3 vW;
vec3 fr(float i){ i = clamp(i, 0., 63.); vec2 c = vec2(mod(i, 8.), floor(i / 8.)); vec2 p = clamp(vUv, .004, .996); vec3 t = texture2D(uT, vec2((c.x + p.x) / 8., 1. - (c.y + 1. - p.y) / 8.)).rgb; return t * t; }
void main(){ float i = floor(uF), k = uF - i; vec3 s = mix(fr(i), fr(i + 1.), k); vec3 d = normalize(vW - cameraPosition); vec3 g = vW + d * ((uH - vW.y) / d.y); float m = texture2D(uM, (g.xz - uO.xz) / uSpan + .5).r; m = smoothstep(.25, .8, m);
  float a = s.b * uA * m, e = s.g * m; vec3 sm = uC * s.r * uA * m; vec3 f = vec3(e * 5.2, pow(e, 1.55) * 3.3, pow(e, 2.7) * 1.9) * uE; f = mix(f, vec3(1., .97, .9) * e * e * 4.5 * uE, uWh);
  gl_FragColor = vec4(sm + f, a); if (a + e < .003) discard; }`; // 미리 곱한 알파: 불꽃은 더하고 연기는 덮는다
export class VolFX {
  constructor(scene, n = 7) {
    this.s = []; const g = new THREE.PlaneGeometry(1, 1);
    for (let i = 0; i < n; i++) { const mt = new THREE.DataTexture(new Uint8Array(M * M), M, M, THREE.RedFormat); mt.minFilter = mt.magFilter = THREE.LinearFilter; mt.unpackAlignment = 1; mt.needsUpdate = true;
      const u = { uT: { value: tex.expl || null }, uM: { value: mt }, uF: { value: 0 }, uA: { value: 1 }, uH: { value: 0.9 }, uE: { value: 1 }, uSz: { value: 1 }, uFx: { value: 1 }, uSpan: { value: SPAN }, uWh: { value: 0 }, uC: { value: new THREE.Vector3() }, uO: { value: new THREE.Vector3() } };
      const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: FS, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation })); m.frustumCulled = false; m.visible = false; m.renderOrder = 9; scene.add(m); this.s.push({ m, u, mt, t: 0, K: null }); }
    this.i = 0;
  }
  mask(o, x, z, solid) { // 중심에서 벽을 돌아가야 닿는 칸은 지운다 → 연기가 옆방으로 새지 않는다
    const d = o.mt.image.data, h = M / 2, D = new Float32Array(M * M).fill(99), q = [h + h * M]; D[q[0]] = 0; const S = (i) => solid(x + ((i % M) - h + 0.5) * CELL, z + (((i / M) | 0) - h + 0.5) * CELL);
    for (let a = 0; a < q.length; a++) { const i = q[a], cx = i % M, cz = (i / M) | 0; for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dz) continue; const nx = cx + dx, nz = cz + dz; if (nx < 0 || nz < 0 || nx >= M || nz >= M) continue; const j = nx + nz * M, l = D[i] + (dx && dz ? 1.414 : 1); if (l >= D[j] - 1e-3) continue; if (S(j)) continue; if (D[j] === 99) q.push(j); else if (l < D[j] - 0.3) q.push(j); D[j] = l; } }
    for (let i = 0; i < M * M; i++) { const e = Math.hypot((i % M) - h, ((i / M) | 0) - h); d[i] = D[i] === 99 ? 0 : 255 * Math.max(0, Math.min(1, 1 - (D[i] - e - 2.5) / 3)); } o.mt.needsUpdate = true;
  }
  play(kind, x, z, o = {}) {
    const K = KIND[kind]; if (!tex[kind]) return; const s = this.s[this.i++ % this.s.length], u = s.u; s.K = K; s.t = 0; s.k = o.size || 1; s.al = (o.alpha || 1) * (K.al || 1); u.uWh.value = K.white || 0; s.sp = o.speed || 1; u.uT.value = tex[kind]; u.uFx.value = Math.random() < 0.5 ? 1 : -1; u.uC.value.set(...(o.tint || K.tint)).multiplyScalar(o.lum || 1); u.uO.value.set(x, 0, z); u.uH.value = Math.min(1, K.cz); s.m.position.set(x, K.cz * s.k, z);
    if (o.solid) this.mask(s, x, z, o.solid); else { s.mt.image.data.fill(255); s.mt.needsUpdate = true; } s.m.renderOrder = kind === 'dust' ? 8 : 9; this.step(s, 0); s.m.visible = true;
  }
  step(s, dt) { const K = s.K, u = s.u; s.t += dt * s.sp; const t = s.t; if (t > K.life) { s.m.visible = false; s.K = null; return; } const a = 0.7, ts = t < a ? t : a + (K.T - a) * (1 - Math.exp(-(t - a) / K.slow)), f = 64 * Math.pow(ts / K.T, 1 / 1.75) - 0.6;
    u.uF.value = Math.max(0, Math.min(62.99, f)); u.uSz.value = K.W * s.k * (1 + 0.07 * Math.max(0, t - a)); u.uA.value = s.al * Math.min(1, (K.life - t) / 2.2); u.uE.value = K.fire * (K.fd ? Math.exp(-t / K.fd) : 1); } // fd: 불빛이 식는 시간(섬광탄은 번쩍하고 바로 옅은 연기만 남는다)
  update(dt) { for (const s of this.s) if (s.K) this.step(s, dt); }
  clear() { for (const s of this.s) { s.m.visible = false; s.K = null; } }
}
// 꼬리를 끄는 불티: 속도 방향으로 늘어난 띠
export class Streaks {
  constructor(scene, n = 260) {
    this.n = n; this.p = []; const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const A = (k) => new THREE.InstancedBufferAttribute(new Float32Array(n * k), k).setUsage(THREE.DynamicDrawUsage); g.setAttribute('iP', this.a = A(3)); g.setAttribute('iV', this.v = A(3)); g.setAttribute('iC', this.c = A(4)); g.instanceCount = 0; this.g = g;
    this.u = { uR: { value: 1.77 } }; const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: `attribute vec3 iP, iV; attribute vec4 iC; varying vec2 q; varying vec3 vC; uniform float uR; void main(){ vec4 a = projectionMatrix * viewMatrix * vec4(iP, 1.), b = projectionMatrix * viewMatrix * vec4(iP - iV, 1.); vec2 A = a.xy / a.w, B = b.xy / b.w, d = (A - B) * vec2(uR, 1.); float l = length(d); d = l > 1e-5 ? d / l : vec2(1., 0.); vec2 n = vec2(-d.y, d.x) / vec2(uR, 1.); float w = iC.w / a.w * projectionMatrix[1][1]; vec4 p = mix(b, a, position.x); p.xy += (n * position.y + d / vec2(uR, 1.) * (position.x - .5)) * w * p.w; gl_Position = p; q = position.xy; vC = iC.rgb; }`,
      fragmentShader: `varying vec2 q; varying vec3 vC; void main(){ float k = q.x * q.x * (1. - q.y * q.y); gl_FragColor = vec4(vC * k, 1.); }` })); m.frustumCulled = false; m.renderOrder = 10; scene.add(m); this.m = m;
  }
  add(x, y, z, vx, vy, vz, life, w, hot = 1, g = 10, drag = 2) { if (this.p.length >= this.n) this.p.shift(); this.p.push({ x, y, z, vx, vy, vz, t: 0, life, w, hot, g, drag }); }
  update(dt, cam, solid) {
    this.u.uR.value = cam.aspect; let k = 0; const A = this.a.array, V = this.v.array, C = this.c.array; for (let i = this.p.length - 1; i >= 0; i--) { const o = this.p[i]; if ((o.t += dt) >= o.life) this.p.splice(i, 1); }
    for (const o of this.p) { const e = Math.exp(-o.drag * dt); o.vx *= e; o.vz *= e; o.vy = o.vy * e - o.g * dt; const nx = o.x + o.vx * dt, nz = o.z + o.vz * dt; if (solid && solid(nx, o.z)) o.vx *= -0.4; else o.x = nx; if (solid && solid(o.x, nz)) o.vz *= -0.4; else o.z = nz; o.y += o.vy * dt; if (o.y < 0.02) { o.y = 0.02; o.vy = Math.abs(o.vy) * 0.45; o.vx *= 0.7; o.vz *= 0.7; }
      const f = 1 - o.t / o.life, T = 0.028, b = Math.pow(f, 0.7) * o.hot; A.set([o.x, o.y, o.z], k * 3); V.set([o.vx * T, o.vy * T, o.vz * T], k * 3); C.set([3.4 * b, 3.4 * b * (0.22 + 0.5 * f * f), 3.4 * b * (0.04 + 0.34 * f * f * f), o.w], k * 4); k++; }
    this.g.instanceCount = k; this.m.visible = k > 0; if (k) this.a.needsUpdate = this.v.needsUpdate = this.c.needsUpdate = true;
  }
}
