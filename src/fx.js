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

export function createFX(scene) {
  const smoke = new Pool(scene, 260, smokeTex, false, 9), glow = new Pool(scene, 260, glowTex, true, 10);
  // 파편: 인스턴스 상자 (중력·바닥 튕김)
  const DN = 160, deb = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: 0.9 }), DN); deb.instanceMatrix.setUsage(THREE.DynamicDrawUsage); deb.castShadow = true; deb.frustumCulled = false; deb.count = 0; scene.add(deb);
  deb.setColorAt(0, new THREE.Color(1, 1, 1)); const D = [], m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3(), col = new THREE.Color();
  // 그을음 자국
  const scMat = new THREE.MeshBasicMaterial({ map: scorchTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), scGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), scorch = [];
  function addScorch(x, z, s) { let m; if (scorch.length >= 30) m = scorch.shift(); else { m = new THREE.Mesh(scGeo, scMat); m.renderOrder = 1; scene.add(m); } m.position.set(x, 0.025, z); m.rotation.y = rnd(0, 6.28); m.scale.set(s, 1, s); m.updateMatrix(); m.matrixAutoUpdate = false; scorch.push(m); }
  function debris(x, y, z, n, colors, speed, size) { for (let i = 0; i < n; i++) { if (D.length >= DN) D.shift(); const a = rnd(0, 6.28), sp = rnd(0.3, 1) * speed; D.push({ x, y, z, vx: Math.cos(a) * sp, vy: rnd(1.5, 5.5), vz: Math.sin(a) * sp, rx: rnd(0, 6), ry: rnd(0, 6), rv: rnd(-14, 14), s: rnd(0.4, 1) * size, sy: rnd(0.3, 1), c: colors[(Math.random() * colors.length) | 0], t: 0, rest: false }); } }

  return {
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
      smoke.update(dt, cam, h, solid); glow.update(dt, cam, h, solid);
      let k = 0; for (let i = D.length - 1; i >= 0; i--) { if ((D[i].t += dt) > 14) D.splice(i, 1); }
      for (const o of D) {
        if (!o.rest) { o.vy -= 14 * dt; const nx = o.x + o.vx * dt, nz = o.z + o.vz * dt; if (solid && solid(nx, nz)) { o.vx *= -0.4; o.vz *= -0.4; } else { o.x = nx; o.z = nz; } o.y += o.vy * dt; o.rx += o.rv * dt; o.ry += o.rv * 0.7 * dt; if (o.y < o.s * 0.3) { o.y = o.s * 0.3; o.vy = -o.vy * 0.3; o.vx *= 0.55; o.vz *= 0.55; o.rv *= 0.5; if (Math.abs(o.vy) < 0.4 && Math.hypot(o.vx, o.vz) < 0.3) o.rest = true; } }
        const s = o.s * (o.t > 12 ? Math.max(0.01, 1 - (o.t - 12) / 2) : 1);
        m4.compose(v.set(o.x, o.y, o.z), q.setFromEuler(e.set(o.rx, o.ry, 0)), sc.set(s, s * o.sy, s * 0.7)); deb.setMatrixAt(k, m4); deb.setColorAt(k, col.setHex(o.c)); k++;
      }
      deb.count = k; deb.instanceMatrix.needsUpdate = true; if (deb.instanceColor) deb.instanceColor.needsUpdate = true;
    },
    clear() { smoke.p.length = 0; glow.p.length = 0; D.length = 0; for (const m of scorch) scene.remove(m); scorch.length = 0; },
    warm() { smoke.add({ x: 0, y: -50, z: 0, vx: 0, vy: 0, vz: 0, life: 0.05, s0: 1, s1: 1, a0: 0.01, c0: [1, 1, 1] }); glow.add({ x: 0, y: -50, z: 0, vx: 0, vy: 0, vz: 0, life: 0.05, s0: 1, s1: 1, a0: 0.01, c0: [1, 1, 1] }); debris(0, -50, 0, 1, [0x888888], 0, 0.1); addScorch(0, -50, 0.1); },
  };
}
