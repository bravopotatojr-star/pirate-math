// 효과 입자와 전투 효과(포구 섬광, 포연, 포탄 꼬리, 물기둥, 파문, 명중 파편·불티, 그을음 연기).
// helm.js는 { type, x, y, age } 목록만 넘겨 준다. 여기서는 처음 보는 사건마다 입자를 풀에서 꺼내 뿌리고,
// 그 뒤로는 입자 스스로 바람에 흘러가며 사라진다(목록에서 사건이 빠져도 연기는 남는다).
import * as THREE from '../../vendor/three/build/three.module.js';
import { waveY } from './waves.js';
import { U, particleMaterial, decalMaterial } from './shaders.js';

const R = Math.random, TAU = Math.PI * 2, rr = (a, b) => a + (b - a) * R();
export const SMOKE = 0, DROP = 1, GLOW = 2, CHIP = 3, BALL = 4;
const S = 18; // 입자 하나: x y z vx vy vz age life s0 s1 alpha kind rot rotV grav drag wind flags

// ----- 입자 풀: 고리 모양으로 돌려 쓰는 고정 칸 (그리는 순서가 바뀌지 않아 연기가 깜빡이지 않는다) -----
export class Particles {
  constructor(n) {
    this.n = n || 3200; this.d = new Float32Array(this.n * S); this.cur = 0; this.hi = 0; this.live = 0;
    this.pos = new Float32Array(this.n * 3); this.aA = new Float32Array(this.n * 4); this.col = new Float32Array(this.n * 4);
    const g = new THREE.BufferGeometry(), dyn = (a, k) => new THREE.BufferAttribute(a, k).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', dyn(this.pos, 3)); g.setAttribute('aA', dyn(this.aA, 4)); g.setAttribute('aCol', dyn(this.col, 4));
    this.mat = particleMaterial(); this.points = new THREE.Points(g, this.mat); this.points.frustumCulled = false; this.points.renderOrder = 6;
  }
  clear() { this.d.fill(0); this.aA.fill(0); this.cur = this.hi = this.live = 0; }
  emit(kind, x, y, z, vx, vy, vz, life, s0, s1, al, r, g, b, grav, drag, wind, rotV, seed, flags) {
    const d = this.d; let k = this.cur;
    for (let i = 0; i < 24 && d[k * S + 7] > 0; i++) k = (k + 1) % this.n; // 살아 있는 칸은 몇 번 건너뛴다
    this.cur = (k + 1) % this.n; if (k >= this.hi) this.hi = k + 1;
    const o = k * S; d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = vx; d[o + 4] = vy; d[o + 5] = vz; d[o + 6] = 0; d[o + 7] = life; d[o + 8] = s0; d[o + 9] = s1; d[o + 10] = al; d[o + 11] = kind;
    d[o + 12] = R() * TAU; d[o + 13] = rotV || 0; d[o + 14] = grav || 0; d[o + 15] = drag || 0; d[o + 16] = wind || 0; d[o + 17] = flags || 0;
    this.pos[k * 3] = x; this.pos[k * 3 + 1] = y; this.pos[k * 3 + 2] = z;
    const a = k * 4; this.aA[a] = s0; this.aA[a + 1] = kind === SMOKE ? 0 : al; this.aA[a + 2] = d[o + 12]; this.aA[a + 3] = kind;
    this.col[a] = r; this.col[a + 1] = g; this.col[a + 2] = b; this.col[a + 3] = seed == null ? R() : seed;
  }
  // 흰 물방울과 물안개 (가장 자주 쓰는 두 가지)
  drop(x, y, z, vx, vy, vz, life, size) { this.emit(DROP, x, y, z, vx, vy, vz, life, size, size * 1.15, 0.9, vx, vy, vz, 2.3, 0.35, 0.15); }
  mist(x, y, z, vx, vy, vz, life, s0, s1, al) { this.emit(SMOKE, x, y, z, vx, vy, vz, life, s0, s1, al, 0.95, 0.97, 1, 0.3, 1.7, 0.6, rr(-0.5, 0.5)); }
  update(dt, wx, wz) {
    const d = this.d, pos = this.pos, aA = this.aA, h = Math.max(dt, 1e-6); let live = 0, top = 0;
    for (let k = 0; k < this.hi; k++) { const o = k * S, life = d[o + 7]; if (life <= 0) continue;
      const age = (d[o + 6] += h), a = k * 4;
      if (age >= life) { d[o + 7] = 0; aA[a + 1] = 0; continue; }
      const dr = Math.min(1, d[o + 15] * dt), wk = d[o + 16], kind = d[o + 11];
      d[o + 3] += (wx * wk - d[o + 3]) * dr; d[o + 5] += (wz * wk - d[o + 5]) * dr; d[o + 4] += -d[o + 4] * dr - d[o + 14] * dt;
      d[o] += d[o + 3] * dt; d[o + 1] += d[o + 4] * dt; d[o + 2] += d[o + 5] * dt; d[o + 12] += d[o + 13] * dt;
      if (d[o + 1] < -0.04 && d[o + 14] > 0 && d[o + 4] < 0) { // 물에 떨어짐
        d[o + 7] = 0; aA[a + 1] = 0;
        if (d[o + 17] === 1) for (let i = 0; i < 3; i++) this.drop(d[o], 0, d[o + 2], rr(-0.12, 0.12), rr(0.2, 0.5), rr(-0.12, 0.12), rr(0.3, 0.5), rr(0.012, 0.022));
        continue; }
      const q = age / life, e = 1 - (1 - q) * (1 - q); let al = d[o + 10];
      if (kind === SMOKE) al *= Math.min(1, q * 10) * Math.pow(1 - q, 1.5); else if (kind === DROP) al *= 1 - q * q; else if (kind === GLOW) al *= (1 - q) * (1 - q); else if (kind === CHIP) al *= Math.min(1, (1 - q) * 6);
      pos[k * 3] = d[o]; pos[k * 3 + 1] = d[o + 1]; pos[k * 3 + 2] = d[o + 2];
      if (kind === DROP) { this.col[a] = d[o + 3]; this.col[a + 1] = d[o + 4]; this.col[a + 2] = d[o + 5]; } // 물방울은 색 자리에 속도를 실어, 날아가는 쪽으로 길게 찢어 그린다
      aA[a] = d[o + 8] + (d[o + 9] - d[o + 8]) * e; aA[a + 1] = al; aA[a + 2] = d[o + 12]; live++; top = k + 1; }
    this.hi = top; this.live = live; if (!top) this.cur = 0;
  }
  end(px) { const g = this.points.geometry; this.mat.uniforms.uPx.value = px; g.setDrawRange(0, this.hi); g.attributes.position.needsUpdate = true; g.attributes.aA.needsUpdate = true; g.attributes.aCol.needsUpdate = true; this.points.visible = this.hi > 0; }
}

// ----- 수면에 퍼지는 파문 고리 -----
export class Ripples {
  constructor(n, seg) {
    this.n = n || 16; this.seg = seg || 32; this.list = []; const V = this.n * (this.seg + 1) * 2;
    this.pos = new Float32Array(V * 3); this.uv = new Float32Array(V * 2); this.al = new Float32Array(V);
    const g = new THREE.BufferGeometry(), idx = [], dyn = (a, k) => new THREE.BufferAttribute(a, k).setUsage(THREE.DynamicDrawUsage);
    for (let q = 0; q < this.n; q++) { const base = q * (this.seg + 1) * 2; for (let k = 0; k < this.seg; k++) { const a = base + k * 2; idx.push(a, a + 1, a + 3, a, a + 3, a + 2); } }
    for (let i = 0; i < V; i++) { this.uv[i * 2] = i % 2; this.uv[i * 2 + 1] = (Math.floor(i / 2) % (this.seg + 1)) / this.seg; }
    g.setAttribute('position', dyn(this.pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(this.uv, 2)); g.setAttribute('aA', dyn(this.al, 1)); g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, decalMaterial(2)); this.mesh.frustumCulled = false; this.mesh.renderOrder = 2; this.mesh.visible = false;
  }
  clear() { this.list.length = 0; }
  // (x, z)에서 반지름 r0 → r1로 life초 동안 퍼진다. w: 띠 너비, al: 진하기
  add(x, z, r0, r1, life, delay, w, al) { if (this.list.length >= this.n) this.list.shift(); this.list.push({ x, z, r0, r1, life, t: -(delay || 0), w: w || 0.08, al: al == null ? 1 : al }); }
  update(dt) {
    const L = this.list, seg = this.seg; let q = 0;
    for (let i = L.length - 1; i >= 0; i--) { L[i].t += dt; if (L[i].t >= L[i].life) L.splice(i, 1); }
    for (const o of L) { if (o.t < 0) continue; const k = o.t / o.life, r = o.r0 + (o.r1 - o.r0) * (1 - (1 - k) * (1 - k)), w = o.w * (0.6 + 0.8 * k), al = o.al * Math.min(1, k * 8) * Math.pow(1 - k, 1.4), base = q * (seg + 1) * 2;
      for (let s = 0; s <= seg; s++) { const an = s / seg * TAU, c = Math.cos(an), sn = Math.sin(an), v = base + s * 2;
        this.pos[v * 3] = o.x + c * Math.max(0, r - w); this.pos[v * 3 + 2] = o.z + sn * Math.max(0, r - w); this.pos[v * 3 + 3] = o.x + c * (r + w); this.pos[v * 3 + 5] = o.z + sn * (r + w); this.al[v] = this.al[v + 1] = al; }
      q++; }
    const g = this.mesh.geometry; this.mesh.visible = q > 0; g.setDrawRange(0, q * seg * 6); if (q) { g.attributes.position.needsUpdate = true; g.attributes.aA.needsUpdate = true; }
  }
}

// ----- 전투 효과 -----
export class BattleFx {
  constructor() { this.P = new Particles(3200); this.rip = new Ripples(); this.objects = [this.rip.mesh, this.P.points]; this.reset(); }
  reset() { this.P.clear(); this.rip.clear(); this.seen = new WeakSet(); this.prevBalls = []; this.queue = []; this.soot = []; this.L = { x: 0, y: 0, z: 0, r: 0, g: 0, b: 0, i: 0, tau: 0.1 }; this.wx = 0.1; this.wz = 0.03; }
  // 점광: 더 밝은 것이 이긴다. tau초에 걸쳐 꺼진다
  light(x, y, z, r, g, b, i, tau) { const L = this.L; if (i < L.i) return; L.x = x; L.y = y; L.z = z; L.r = r; L.g = g; L.b = b; L.i = i; L.tau = tau; }

  // 대포 한 문: 섬광 + 불길 + 불티 + 뭉게뭉게 밀려 나가는 포연
  gun(x, y, z, dx, dz, k) {
    const P = this.P;
    P.emit(GLOW, x + dx * 0.05, y, z + dz * 0.05, dx * 0.3, 0, dz * 0.3, 0.1, 0.5 * k, 0.32 * k, 1.5, 1, 0.66, 0.26, 0, 0, 0, 0, 1);
    P.emit(GLOW, x + dx * 0.03, y, z + dz * 0.03, dx * 0.2, 0, dz * 0.2, 0.14, 0.16 * k, 0.26 * k, 1.5, 1, 0.9, 0.62, 0, 0, 0, 0, 0);
    for (let i = 0; i < 6; i++) { const v = rr(0.9, 2.6) * k; P.emit(GLOW, x, y, z, dx * v + rr(-0.15, 0.15), rr(-0.08, 0.14), dz * v + rr(-0.15, 0.15), rr(0.1, 0.22), 0.13 * k, 0.04, 1.2, 1, rr(0.45, 0.7), 0.14, 0, 3, 0, 0, 0); }
    for (let i = 0; i < 9; i++) { const v = rr(1.0, 3.4); P.emit(GLOW, x, y, z, dx * v + rr(-0.5, 0.5), rr(-0.1, 0.7), dz * v + rr(-0.5, 0.5), rr(0.25, 0.7), rr(0.012, 0.022), 0.008, 1.6, 1, rr(0.6, 0.85), 0.3, 1.6, 2.4, 0.2, 0, 0); }
    for (let i = 0; i < 15; i++) { const f = i / 15, v = (0.35 + 2.1 * f * f) * k * rr(0.75, 1.2), c = rr(0.62, 0.95), sp = 0.22 * (1 - f) + 0.06;
      P.emit(SMOKE, x + dx * 0.02, y + rr(-0.01, 0.02), z + dz * 0.02, dx * v + rr(-sp, sp), rr(0.02, 0.32) * (1.2 - f), dz * v + rr(-sp, sp), rr(2.2, 3.8), rr(0.05, 0.09) * k, rr(0.26, 0.44) * k, rr(0.5, 0.8), c, c * 0.99, c * 0.96, -0.035, rr(2.6, 3.6), 1, rr(-0.5, 0.5)); }
    this.light(x + dx * 0.12, y + 0.05, z + dz * 0.12, 1, 0.6, 0.25, 4.2 * k, 0.09);
  }
  // 빗나간 포탄: 높은 물기둥, 왕관처럼 퍼지는 물방울, 가라앉는 물안개, 파문 고리
  column(x, z, t, st, k) {
    const P = this.P, y = waveY(x, z, t, st) + 0.01;
    for (let i = 0; i < 60 * k; i++) { const a = R() * TAU, o = R() * 0.13, f = R(), up = (0.7 + 1.45 * f) * Math.sqrt(k); P.drop(x + Math.cos(a) * 0.02, y, z + Math.sin(a) * 0.02, Math.cos(a) * o * (1.3 - f), up, Math.sin(a) * o * (1.3 - f), rr(0.9, 1.5), rr(0.022, 0.06)); }
    for (let i = 0; i < 22 * k; i++) { const a = R() * TAU, o = R() * 0.07, f = i / (22 * k); P.emit(SMOKE, x + Math.cos(a) * 0.015, y, z + Math.sin(a) * 0.015, Math.cos(a) * o, (0.45 + 1.6 * f) * Math.sqrt(k), Math.sin(a) * o, rr(0.75, 1.2), 0.08 * k, rr(0.18, 0.3) * k, 0.9, 0.94, 0.97, 1, 1.9, 0.5, 0.3, rr(-1, 1)); }
    for (let i = 0; i < 30 * k; i++) { const a = R() * TAU, o = rr(0.28, 0.75) * Math.sqrt(k); P.drop(x + Math.cos(a) * 0.04, y, z + Math.sin(a) * 0.04, Math.cos(a) * o, rr(0.35, 0.95), Math.sin(a) * o, rr(0.6, 1.1), rr(0.014, 0.03)); }
    for (let i = 0; i < 9 * k; i++) { const a = R() * TAU, o = rr(0.12, 0.34); P.mist(x, y + 0.03, z, Math.cos(a) * o, rr(0.05, 0.2), Math.sin(a) * o, rr(1.0, 1.7), 0.1 * k, rr(0.28, 0.42) * k, 0.38); }
    this.rip.add(x, z, 0.04, 0.5 * k, 1.5, 0, 0.07, 1); this.rip.add(x, z, 0.03, 0.72 * k, 2.2, 0.22, 0.055, 0.8); this.rip.add(x, z, 0.02, 0.9 * k, 2.8, 0.55, 0.04, 0.55);
  }
  // 명중: 번쩍 + 불덩이 + 나무 파편 + 돛 조각 + 불티 + 검은 연기
  hit(x, y, z, cloth) {
    const P = this.P;
    P.emit(GLOW, x, y, z, 0, 0, 0, 0.13, 0.75, 0.5, 1.4, 1, 0.7, 0.32, 0, 0, 0, 0, 1);
    for (let i = 0; i < 9; i++) { const a = R() * TAU, o = rr(0.05, 0.4); P.emit(GLOW, x, y, z, Math.cos(a) * o, rr(0.05, 0.6), Math.sin(a) * o, rr(0.22, 0.5), rr(0.1, 0.2), 0.05, 1.1, 1, rr(0.35, 0.62), 0.1, -0.2, 2.5, 0.2, 0, 0); }
    for (let i = 0; i < 7; i++) { const a = R() * TAU, o = rr(0.25, 0.8), c = rr(0.6, 1.1); P.emit(CHIP, x, y, z, Math.cos(a) * o, rr(0.7, 1.5), Math.sin(a) * o, rr(1.3, 2.0), rr(0.1, 0.16), 0.09, 1, 0.2 * c, 0.12 * c, 0.06 * c, 2.1, 0.2, 0.1, rr(-9, 9), rr(0.14, 0.22), 1); } // 큰 널빤지
    for (let i = 0; i < 46; i++) { const a = R() * TAU, o = rr(0.2, 1.15), c = rr(0.5, 1.15); P.emit(CHIP, x, y, z, Math.cos(a) * o, rr(0.45, 1.55), Math.sin(a) * o, rr(1.1, 1.8), rr(0.028, 0.066), 0.025, 1, 0.2 * c, 0.12 * c, 0.06 * c, 2.3, 0.25, 0.1, rr(-16, 16), rr(0.12, 0.3), 1); }
    for (let i = 0; i < 20; i++) { const a = R() * TAU, o = rr(0.15, 0.8), c = rr(0.75, 1.05); P.emit(CHIP, x, y + rr(0.1, 0.4), z, Math.cos(a) * o, rr(0.4, 1.1), Math.sin(a) * o, rr(1.6, 2.8), rr(0.06, 0.14), 0.05, 1, cloth[0] * c, cloth[1] * c, cloth[2] * c, 0.75, 2.2, 0.8, rr(-7, 7), rr(0.5, 0.85), 2); }
    for (let i = 0; i < 48; i++) { const a = R() * TAU, o = rr(0.1, 1.4); P.emit(GLOW, x, y, z, Math.cos(a) * o, rr(0.1, 1.5), Math.sin(a) * o, rr(0.5, 1.4), rr(0.014, 0.03), 0.008, 1.7, 1, rr(0.5, 0.8), 0.22, 0.9, 1.3, 0.5, 0, 0); }
    for (let i = 0; i < 12; i++) { const a = R() * TAU, o = rr(0.03, 0.28), c = rr(0.09, 0.3); P.emit(SMOKE, x, y, z, Math.cos(a) * o, rr(0.15, 0.6), Math.sin(a) * o, rr(1.8, 3.0), rr(0.07, 0.12), rr(0.3, 0.5), 0.85, c, c * 0.95, c * 0.9, -0.1, 2.0, 1, rr(-0.6, 0.6)); }
    for (let i = 0; i < 16; i++) { const a = R() * TAU, o = rr(0.25, 0.7); P.drop(x + Math.cos(a) * 0.1, y - 0.08, z + Math.sin(a) * 0.1, Math.cos(a) * o, rr(0.3, 0.8), Math.sin(a) * o, rr(0.5, 0.9), rr(0.014, 0.028)); }
    this.rip.add(x, z, 0.2, 0.65, 1.8, 0.15, 0.06, 0.7);
    this.light(x, y + 0.05, z, 1, 0.55, 0.2, 6.5, 0.2);
    this.queue.push({ t: 0.11, x: x + rr(-0.08, 0.08), y: y + 0.08, z: z + rr(-0.08, 0.08), boom: true }); // 한 박자 뒤의 두 번째 폭발
  }

  // c: { list, t, dt, st, wind:[x,z], ships:[{x,z,y,yaw,me,hurt,sail}], aim, SL }
  frame(c) {
    const P = this.P, { t, dt, st } = c, list = c.list || [], ships = c.ships, SL = c.SL || 1;
    this.wx = c.wind[0]; this.wz = c.wind[1];
    P.update(dt, this.wx, this.wz); this.rip.update(dt);
    const near = (x, z, lim) => { let best = null, bd = lim; for (const s of ships) { const d = Math.hypot(s.x - x, s.z - z); if (d < bd) { bd = d; best = s; } } return best; };
    const balls = [];
    for (let q = 0; q < list.length; q++) { const e = list[q]; if (!e) continue; const x = e.x, z = -e.y;
      if (e.type === 'ball') { const y = e.h == null ? 0.1 : e.h; balls.push([x, y, z]);
        P.emit(BALL, x, y, z, 0, 0, 0, 1e-7, 0.042, 0.042, 1, 0.06, 0.06, 0.07); P.emit(GLOW, x, y, z, 0, 0, 0, 1e-7, 0.1, 0.1, 0.35, 1, 0.5, 0.15, 0, 0, 0, 0, 0);
        let best = null, bd = 0.6; for (const p of this.prevBalls) { const d = Math.hypot(p[0] - x, p[1] - y, p[2] - z); if (d < bd && d > 1e-4) { bd = d; best = p; } }
        if (best && dt > 0) { const n = Math.min(12, Math.ceil(bd / 0.022)); for (let k = 0; k < n; k++) { const f = (k + R()) / n, c2 = rr(0.72, 0.92); P.emit(SMOKE, x + (best[0] - x) * f, y + (best[1] - y) * f, z + (best[2] - z) * f, rr(-0.03, 0.03), rr(-0.01, 0.05), rr(-0.03, 0.03), rr(0.5, 0.95), 0.022, rr(0.06, 0.1), 0.4, c2, c2, c2, -0.02, 1.2, 0.6, rr(-1, 1)); } }
        continue; }
      if (this.seen.has(e)) continue; this.seen.add(e); if ((e.age || 0) > 0.3) continue;
      if (e.type === 'fog' && e.k) { for (let i = 0; i < 3; i++) { const c2 = rr(0.24, 0.42); P.emit(SMOKE, x + rr(-0.5, 0.5), rr(0.1, 0.9), z + rr(-0.4, 0.4), rr(-0.08, 0.08), rr(0.02, 0.1), rr(-0.05, 0.05), rr(2.4, 3.6), 0.6 * e.k, rr(1.3, 2) * e.k, 0.9, c2, c2 * 0.97, c2 * 1.02, -0.01, 1, 1, rr(-0.3, 0.3)); } continue; }   // 화면을 가로지르는 연기 벽
      if (e.type === 'fog') { for (let i = 0; i < 3; i++) { const c2 = rr(0.55, 0.8); P.emit(SMOKE, x + rr(-0.3, 0.3), rr(0.05, 0.5), z + rr(-0.3, 0.3), rr(-0.05, 0.05), rr(0.02, 0.12), rr(-0.05, 0.05), rr(1.6, 2.6), 0.35, rr(0.8, 1.2), 0.75, c2, c2, c2, -0.01, 1, 1, rr(-0.4, 0.4)); } continue; }   // 연막
      if (e.type === 'spark') { const y = 0.22 * SL; for (let i = 0; i < 40; i++) { const a = R() * TAU, o = rr(0.3, 1.6); P.emit(GLOW, x, y, z, Math.cos(a) * o, rr(0.1, 1.5), Math.sin(a) * o, rr(0.3, 0.8), rr(0.016, 0.034), 0.006, 1.9, 1, rr(0.7, 0.95), 0.5, 1.4, 1.2, 0.5, 0, 0); } this.light(x, y, z, 1, 0.85, 0.5, 5, 0.16); continue; }   // 철판에 튕긴 불꽃
      if (e.type === 'smoke') { const s = near(x, z, 0.35); let dx, dz, main = true, fx = 0, fz = 0, y = waveY(x, z, t, st) + 0.09;
        if (s) { dx = x - s.x; dz = z - s.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; fx = Math.cos(s.yaw); fz = -Math.sin(s.yaw); y = s.y + 0.075 * SL;
          let tx = 0, tz = 0; if (s.me && c.aim) { tx = c.aim[2] - c.aim[0]; tz = -(c.aim[3] - c.aim[1]); } else { const o = ships.find(o2 => o2.me !== s.me); if (o) { tx = o.x - s.x; tz = o.z - s.z; } }
          if (e.side != null) main = true; else if (tx || tz) main = dx * tx + dz * tz > 0; }
        else { const a = R() * TAU; dx = Math.cos(a); dz = Math.sin(a); }
        if (main) { const offs = [-0.115, 0, 0.115].sort(() => R() - 0.5); offs.forEach((o, i) => this.queue.push({ t: i * 0.075, x: x + fx * o * SL, y, z: z + fz * o * SL, dx, dz, k: i ? 0.85 : 1 })); }
        else for (let i = 0; i < 5; i++) { const c2 = rr(0.7, 0.9); P.emit(SMOKE, x, y, z, dx * rr(0.05, 0.3) + rr(-0.1, 0.1), rr(0.05, 0.2), dz * rr(0.05, 0.3) + rr(-0.1, 0.1), rr(1.4, 2.2), 0.05, rr(0.18, 0.28), 0.3, c2, c2, c2, -0.03, 2.5, 1, rr(-0.5, 0.5)); } }
      else if (e.type === 'splash') this.column(x, z, t, st, 1);
      else if (e.type === 'hit') { const s = near(x, z, 0.4); this.hit(x, (s ? s.y : waveY(x, z, t, st)) + 0.13 * SL, z, s && s.sail ? s.sail : [0.8, 0.76, 0.66]); }
    }
    this.prevBalls = balls;
    for (let i = this.queue.length - 1; i >= 0; i--) { const g = this.queue[i]; if ((g.t -= dt) > 0) continue; this.queue.splice(i, 1);
      if (g.boom) { P.emit(GLOW, g.x, g.y, g.z, 0, 0, 0, 0.16, 0.5, 0.36, 1.3, 1, 0.62, 0.25, 0, 0, 0, 0, 1); for (let k = 0; k < 14; k++) { const a = R() * TAU, o = rr(0.1, 0.9); P.emit(GLOW, g.x, g.y, g.z, Math.cos(a) * o, rr(0.2, 1.2), Math.sin(a) * o, rr(0.5, 1.2), rr(0.014, 0.028), 0.008, 1.7, 1, rr(0.5, 0.8), 0.22, 0.9, 1.3, 0.5, 0, 0); }
        for (let k = 0; k < 5; k++) { const c2 = rr(0.08, 0.2); P.emit(SMOKE, g.x, g.y, g.z, rr(-0.15, 0.15), rr(0.2, 0.5), rr(-0.15, 0.15), rr(1.8, 2.8), 0.08, rr(0.3, 0.45), 0.8, c2, c2, c2, -0.1, 2, 1, rr(-0.6, 0.6)); } this.light(g.x, g.y, g.z, 1, 0.55, 0.2, 4, 0.2); }
      else this.gun(g.x, g.y, g.z, g.dx, g.dz, g.k); }
    // 다친 배: 그을음 연기가 바람에 눕고, 많이 다치면 갑판에 불길이 인다
    for (let i = 0; i < ships.length; i++) { const s = ships[i], hurt = s.hurt || 0; if (hurt < 0.25) { this.soot[i] = 0; continue; }
      const fx = Math.cos(s.yaw), fz = -Math.sin(s.yaw), k = Math.min(1, (hurt - 0.25) / 0.6);
      let acc = (this.soot[i] || 0) + dt * (5 + 20 * k);
      while (acc >= 1) { acc -= 1; const o = (i * 0.37 % 1 - 0.5) * 0.2 + rr(-0.07, 0.07), c2 = (0.34 - 0.27 * k) * rr(0.7, 1.2);
        P.emit(SMOKE, s.x + fx * o * SL + rr(-0.02, 0.02), s.y + 0.1 * SL, s.z + fz * o * SL + rr(-0.02, 0.02), rr(-0.04, 0.04), rr(0.22, 0.46), rr(-0.04, 0.04), rr(2.4, 4.2), rr(0.05, 0.08), rr(0.3, 0.55), 0.35 + 0.4 * k, c2, c2 * 0.96, c2 * 0.92, -0.06, 0.55, 1, rr(-0.5, 0.5));
        if (hurt > 0.55) { const o2 = rr(-0.14, 0.14); P.emit(GLOW, s.x + fx * o2 * SL, s.y + 0.09 * SL, s.z + fz * o2 * SL, rr(-0.05, 0.05), rr(0.15, 0.4), rr(-0.05, 0.05), rr(0.25, 0.5), rr(0.07, 0.13), 0.03, 0.9, 1, rr(0.38, 0.6), 0.1, 0, 0.8, 0.5, 0, 0);
          if (R() < 0.3) P.emit(GLOW, s.x + fx * o2 * SL, s.y + 0.12 * SL, s.z + fz * o2 * SL, rr(-0.2, 0.2), rr(0.3, 0.8), rr(-0.2, 0.2), rr(0.7, 1.6), 0.018, 0.008, 1.5, 1, 0.6, 0.2, 0.25, 0.8, 0.8, 0, 0); } }
      this.soot[i] = acc;
      if (s.fire && dt > 0) { this.fireAcc = (this.fireAcc || 0) + dt * 150; while (this.fireAcc >= 1) { this.fireAcc -= 1; const o3 = rr(-0.24, 0.24), up = R() * R() * 0.42; P.emit(GLOW, s.x + fx * o3 * SL, s.y + (0.08 + up) * SL, s.z + fz * o3 * SL, rr(-0.06, 0.06), rr(0.25, 0.7), rr(-0.06, 0.06), rr(0.3, 0.65), rr(0.08, 0.17) * (1 - up), 0.02, 1.2, 1, rr(0.34, 0.62), 0.08, 0, 0.8, 0.5, 0, 0); } this.light(s.x, s.y + 0.3 * SL, s.z, 1, 0.5, 0.16, 1.6 + 0.5 * Math.sin(t * 19), 0.12); }   // 불붙은 배: 갑판과 돛에 큰 불길
      if (hurt > 0.55) this.light(s.x, s.y + 0.16 * SL, s.z, 1, 0.5, 0.18, 0.55 + 0.25 * Math.sin(t * 17 + i) * Math.sin(t * 7.3), 0.12); }
    const L = this.L; U.uPLP.value.set(L.x, L.y, L.z); U.uPLC.value.set(L.r * L.i, L.g * L.i, L.b * L.i); L.i *= Math.exp(-dt / L.tau); if (L.i < 0.01) L.i = 0;
  }
  end(px) { this.P.end(px); }
}
