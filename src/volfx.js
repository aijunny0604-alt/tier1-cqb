import * as THREE from 'three';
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
