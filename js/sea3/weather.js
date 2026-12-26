// 날씨 효과: 비 줄기, 수면에 튀는 빗방울, 가지 치는 번개, 흘러가는 안개 띠, 해의 빛줄기.
import * as THREE from '../../vendor/three/build/three.module.js';
import { U, rainMaterial, rainSplashMaterial, boltMaterial, fogBankMaterial, sunRayMaterial } from './shaders.js';

const R = Math.random, rr = (a, b) => a + (b - a) * R();
const still = (a, k) => new THREE.BufferAttribute(a, k), dyn = (a, k) => new THREE.BufferAttribute(a, k).setUsage(THREE.DynamicDrawUsage);

// ----- 비: 줄기 n개(띠 하나에 꼭짓점 넷). 위치는 셰이더가 시간으로 계산하므로 매 프레임 할 일이 없다 -----
export class Rain {
  constructor(n) {
    n = n || 1700; const pos = new Float32Array(n * 12), seed = new Float32Array(n * 16), q = new Float32Array(n * 8), idx = [];
    for (let i = 0; i < n; i++) { const s = [R(), R(), R(), R()]; for (let v = 0; v < 4; v++) { seed.set(s, (i * 4 + v) * 4); q[(i * 4 + v) * 2] = v % 2 ? 0.5 : -0.5; q[(i * 4 + v) * 2 + 1] = v < 2 ? 0 : 1; } idx.push(i * 4, i * 4 + 1, i * 4 + 3, i * 4, i * 4 + 3, i * 4 + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', still(pos, 3)); g.setAttribute('aSeed', still(seed, 4)); g.setAttribute('aQ', still(q, 2)); g.setIndex(idx);
    this.mat = rainMaterial(); this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 7; this.mesh.visible = false;
    const m = 520, sp = new Float32Array(m * 3), ss = new Float32Array(m * 4); for (let i = 0; i < m * 4; i++) ss[i] = R();
    const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', still(sp, 3)); g2.setAttribute('aSeed', still(ss, 4));
    this.smat = rainSplashMaterial(); this.splash = new THREE.Points(g2, this.smat); this.splash.frustumCulled = false; this.splash.renderOrder = 3; this.splash.visible = false;
    this.objects = [this.splash, this.mesh];
  }
  // amt: 0~1 (폭풍 세기에서), wind: 바람 [x, z], (cx, cz): 빗방울이 튀는 중심(내 배)
  update(amt, wind, cx, cz, px) {
    this.mesh.visible = this.splash.visible = amt > 0.01; if (amt <= 0.01) return;
    this.mat.uniforms.uAmt.value = amt; this.mat.uniforms.uWindV.value.set(wind[0] * 5.5, -5.2, wind[1] * 5.5);
    this.smat.uniforms.uAmt.value = amt; this.smat.uniforms.uC.value.set(cx, cz); this.smat.uniforms.uPx.value = px;
  }
}

// ----- 번개: 구름에서 바다로 꺾이며 내려오는 줄기와 곁가지. 세상 속에 서 있어서 돛대 뒤로 가려진다 -----
export class Lightning {
  constructor() {
    this.max = 150; const V = this.max * 4; this.pos = new Float32Array(V * 3); this.oth = new Float32Array(V * 3); this.q = new Float32Array(V * 3); const idx = [];
    for (let i = 0; i < this.max; i++) idx.push(i * 4, i * 4 + 1, i * 4 + 3, i * 4, i * 4 + 3, i * 4 + 2);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', dyn(this.pos, 3)); g.setAttribute('aO', dyn(this.oth, 3)); g.setAttribute('aQ', dyn(this.q, 3)); g.setIndex(idx);
    this.mat = boltMaterial(); this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; this.mesh.visible = false;
    this.on = false; this.n = 0; this.dir = new THREE.Vector3(0, 1, 0); this.fwd = new THREE.Vector3();
  }
  seg(a, b, w, inten) { if (this.n >= this.max) return; const o = this.n++ * 4, P = this.pos, O = this.oth, Q = this.q;
    for (let v = 0; v < 4; v++) { const p = v < 2 ? a : b, e = v < 2 ? b : a, k = (o + v) * 3; P[k] = p[0]; P[k + 1] = p[1]; P[k + 2] = p[2]; O[k] = e[0]; O[k + 1] = e[1]; O[k + 2] = e[2]; Q[k] = v % 2 ? 1 : -1; Q[k + 1] = v < 2 ? w : -w; Q[k + 2] = inten; } }
  // 꺾인 줄기 하나를 긋고, 가끔 곁가지를 친다
  path(from, to, steps, jit, w, inten, depth) {
    let p = from; const side = [-(to[2] - from[2]), 0, to[0] - from[0]], sl = Math.hypot(side[0], side[2]) || 1;
    for (let i = 1; i <= steps; i++) { const f = i / steps, j = i === steps ? 0 : jit, a = rr(-1, 1) * j, c = rr(-1, 1) * j;
      const q = [from[0] + (to[0] - from[0]) * f + a + side[0] / sl * c, from[1] + (to[1] - from[1]) * f + rr(-0.3, 0.3) * j, from[2] + (to[2] - from[2]) * f + c * 0.6 + side[2] / sl * a * 0.3];
      this.seg(p, q, w, inten * (depth ? 1 - 0.5 * f : 1));
      if (depth < 2 && i > 1 && i < steps - 1 && R() < (depth ? 0.22 : 0.34)) { const len = (from[1] - to[1]) * rr(0.18, 0.42) * (depth ? 0.6 : 1), an = rr(-1, 1) * 1.1;
        this.path(q, [q[0] + Math.sin(an) * len * 0.9, Math.max(0.5, q[1] - len * Math.cos(an) * 0.9), q[2] + rr(-1, 1) * len * 0.5], 5 + Math.floor(R() * 4), jit * 0.6, w * 0.6, inten * 0.5, depth + 1); }
      p = q; }
  }
  strike(camera) {
    camera.getWorldDirection(this.fwd); const az = Math.atan2(this.fwd.z, this.fwd.x) + rr(-0.5, 0.5), D = rr(20, 34), c = camera.position;
    const top = [c.x + Math.cos(az) * D, rr(11, 14), c.z + Math.sin(az) * D], bot = [top[0] + rr(-3, 3), 0, top[2] + rr(-3, 3)];
    this.n = 0; this.path(top, bot, 16, 0.7, 12, 1, 0);
    const g = this.mesh.geometry; g.setDrawRange(0, this.n * 6); g.attributes.position.needsUpdate = true; g.attributes.aO.needsUpdate = true; g.attributes.aQ.needsUpdate = true;
    this.dir.set(top[0] - c.x, top[1] - c.y, top[2] - c.z).normalize();
  }
  // flash: helm이 주는 번쩍임(1 → 0). 0.92를 넘는 순간 한 번 친다
  update(flash, t, camera, w, h, trig) {
    if ((trig == null ? flash > 0.92 : trig && flash > 0.3) && !this.on) { this.strike(camera); this.on = true; }
    if (flash < 0.25) this.on = false;
    const p = this.on ? Math.min(1, flash * 1.15) * (Math.sin(t * 61) > -0.3 ? 1 : 0.35) : 0;
    this.mesh.visible = p > 0; this.mat.uniforms.uPow.value = p; this.mat.uniforms.uAsp.value = w / h; this.mat.uniforms.uH.value = h;
    U.uBolt.value.set(this.dir.x, this.dir.y, this.dir.z, p);
  }
}

// ----- 안개 띠: 수면 위에 낮게 깔린 크고 부드러운 장막 몇 장이 바람에 밀려 간다 -----
export class FogBanks {
  constructor(n) {
    this.n = n || 14; this.b = []; this.amt = 0; const V = this.n * 4; this.pos = new Float32Array(V * 3); this.sa = new Float32Array(V * 2); const uv = new Float32Array(V * 2), idx = [];
    for (let i = 0; i < this.n; i++) { this.b.push({ x: 0, z: 0, w: rr(3.2, 5.5), h: rr(0.5, 1.5), s: R(), init: false, d: 0 }); uv.set([0, 0, 1, 0, 0, 1, 1, 1], i * 8); idx.push(i * 4, i * 4 + 1, i * 4 + 3, i * 4, i * 4 + 3, i * 4 + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', dyn(this.pos, 3)); g.setAttribute('uv', still(uv, 2)); g.setAttribute('aSA', dyn(this.sa, 2)); g.setIndex(idx);
    this.mat = fogBankMaterial(); this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 8; this.mesh.visible = false;
  }
  update(want, dt, wind, cam) {
    this.amt += (want - this.amt) * Math.min(1, dt * 0.8); if (dt <= 0) this.amt = want;
    this.mesh.visible = this.amt > 0.02; if (!this.mesh.visible) { this.b.forEach(o => { o.init = false; }); return; }
    this.mat.uniforms.uAmt.value = this.amt;
    for (const o of this.b) {
      if (!o.init) { const a = R() * 6.283, d = rr(1.5, 7); o.x = cam.x + Math.cos(a) * d; o.z = cam.z + Math.sin(a) * d; o.init = true; }
      o.x += wind[0] * 1.6 * dt; o.z += wind[1] * 1.6 * dt; o.d = Math.hypot(o.x - cam.x, o.z - cam.z);
      if (o.d > 8) { const a = R() * 6.283; o.x = cam.x + Math.cos(a) * 7.6; o.z = cam.z + Math.sin(a) * 7.6; o.d = 7.6; o.s = R(); }
    }
    this.b.sort((a, c) => c.d - a.d); // 먼 것부터
    this.b.forEach((o, i) => { const dx = (o.x - cam.x) / (o.d || 1), dz = (o.z - cam.z) / (o.d || 1), hx = -dz * o.w * 0.5, hz = dx * o.w * 0.5, k = i * 12, fade = Math.min(1, Math.max(0, (o.d - 0.9) / 1.4)) * Math.min(1, Math.max(0, (8 - o.d) / 2));
      this.pos.set([o.x - hx, -0.06, o.z - hz, o.x + hx, -0.06, o.z + hz, o.x - hx, o.h, o.z - hz, o.x + hx, o.h, o.z + hz], k);
      for (let v = 0; v < 4; v++) { this.sa[(i * 4 + v) * 2] = o.s; this.sa[(i * 4 + v) * 2 + 1] = fade; } });
    const g = this.mesh.geometry; g.attributes.position.needsUpdate = true; g.attributes.aSA.needsUpdate = true;
  }
}

// ----- 빛줄기: 해 쪽 하늘에 세운 큰 판. 구름 틈으로 갈라져 내려오는 빛이 천천히 돈다 -----
export class SunRays {
  constructor() { this.mat = sunRayMaterial(); this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; this.mesh.visible = false; }
  update(amt, camera) { this.mesh.visible = amt > 0.02; if (!this.mesh.visible) return; this.mat.uniforms.uRay.value = amt;
    this.mesh.position.copy(U.uL.value).multiplyScalar(48).add(camera.position); this.mesh.scale.setScalar(46); this.mesh.lookAt(camera.position); }
}
