// 바다 위의 물체: 섬, 암초, 등대, 부표, 뗏목, 난파선, 항적, 선체 거품, 고래·돌고래·갈매기 떼.
import * as THREE from '../../vendor/three/build/three.module.js';
import { mergeGeometries } from '../../vendor/three/examples/jsm/utils/BufferGeometryUtils.js';
import { Geo, lin } from './geo.js';
import { bowWaveMaterial, whirlMaterial, objMaterial, decalMaterial, beamMaterial } from './shaders.js';

const TAU = Math.PI * 2;
const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();

// Kenney 모형을 한 덩어리 정적 지형으로 모으는 그릇
export class Props {
  constructor(K) { this.K = K; this.parts = []; }
  put(name, x, y, z, s, ry, rx, rz) {
    const g0 = this.K.geo[name]; if (!g0) return false;
    const g = g0.clone(); _e.set(rx || 0, ry || 0, rz || 0, 'YXZ'); _q.setFromEuler(_e);
    g.applyMatrix4(_m.compose(new THREE.Vector3(x, y, z), _q, new THREE.Vector3(s, s, s))); this.parts.push(g); return true;
  }
  build() { return this.parts.length ? mergeGeometries(this.parts) : null; }
}
// 수면 거품 고리 모음
export class FoamRings {
  constructor() { this.p = []; this.uv = []; this.a = []; this.i = []; }
  ring(x, z, rIn, rOut, shape, seed) {
    const n = 20, base = this.p.length / 3, ph = hash(seed || x * 3.1 + z);
    for (let k = 0; k <= n; k++) { const an = k / n * TAU, w = shape ? shape(an) : 1, c = Math.cos(an), s = Math.sin(an);
      this.p.push(x + c * rIn * w, 0, z + s * rIn * w, x + c * rOut * w, 0, z + s * rOut * w); this.uv.push(0, k / n, 1, k / n); this.a.push(ph, ph); }
    for (let k = 0; k < n; k++) { const a = base + k * 2; this.i.push(a, a + 1, a + 3, a, a + 3, a + 2); }
  }
  build() {
    if (!this.i.length) return null; const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.setAttribute('aA', new THREE.Float32BufferAttribute(this.a, 1)); g.setIndex(this.i);
    return g;
  }
}

// ----- 섬: 모래밭, 풀 언덕, 바위 봉우리, 야자나무 -----
// 울퉁불퉁한 바위 덩어리: 둥근 공을 잡음으로 밀고 당겨 실루엣을 깨고, 층리 색띠·윗면 이끼·젖은 아랫단을 꼭짓점 색으로 입힌다
const _h3 = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
const _n3 = (x, y, z) => { const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), f = v => v * v * (3 - 2 * v), u = f(x - xi), v = f(y - yi), w = f(z - zi), L = (a, b, t) => a + (b - a) * t;
  return L(L(L(_h3(xi, yi, zi), _h3(xi + 1, yi, zi), u), L(_h3(xi, yi + 1, zi), _h3(xi + 1, yi + 1, zi), u), v), L(L(_h3(xi, yi, zi + 1), _h3(xi + 1, yi, zi + 1), u), L(_h3(xi, yi + 1, zi + 1), _h3(xi + 1, yi + 1, zi + 1), u), v), w); };
const _fbm = (x, y, z) => _n3(x, y, z) * 0.55 + _n3(x * 2.1 + 5, y * 2.1, z * 2.1) * 0.3 + _n3(x * 4.3, y * 4.3 + 9, z * 4.3) * 0.15;
export function rock(G, c, r, seed, sy) {
  const A = lin([0.56, 0.5, 0.44]), B = lin([0.13, 0.12, 0.13]), M = lin([0.2, 0.32, 0.12]), g = new THREE.SphereGeometry(1, 22, 15), pos = g.attributes.position, base = G.n, s0 = seed * 3.7; sy = sy || 1;
  for (let k = 0; k < pos.count; k++) { const ux = pos.getX(k), uy = pos.getY(k), uz = pos.getZ(k), n = _fbm(ux * 1.9 + s0, uy * 1.9 + s0 * 0.7, uz * 1.9 - s0), n2 = _n3(ux * 5.5 - s0, uy * 5.5, uz * 5.5 + s0);
    const cr = Math.abs(Math.sin((ux + uz * 0.7) * 3.3 + s0)) * 0.1, d = r * (0.74 + 0.5 * n + 0.1 * n2 + cr), y = c[1] + uy * d * sy, bw = Math.sin(y * 30 + n * 4 + s0), band = Math.max(0, Math.min(1, 0.5 + bw * 1.6)), tone = 0.8 + 0.4 * n2; // 또렷한 층리 띠
    let R2 = (A[0] + (B[0] - A[0]) * band) * tone, G2 = (A[1] + (B[1] - A[1]) * band) * tone, B2 = (A[2] + (B[2] - A[2]) * band) * tone;
    const moss = Math.max(0, Math.min(1, (uy - 0.35) * 2.2)) * Math.max(0, Math.min(1, (n - 0.42) * 5)); R2 += (M[0] - R2) * moss; G2 += (M[1] - G2) * moss; B2 += (M[2] - B2) * moss;
    const wet = 1 - Math.max(0, Math.min(1, (y - 0.02) / 0.09)); R2 *= 1 - 0.6 * wet; G2 *= 1 - 0.55 * wet; B2 *= 1 - 0.48 * wet;
    G.vert(c[0] + ux * d, y, c[2] + uz * d, [R2, G2, B2, 0]); }
  const ix = g.index.array; for (let k = 0; k < ix.length; k++) G.i.push(base + ix[k]); g.dispose();
}
export function island(G, P, F, x, z, r, h, far, avoid, lift = 0) {
  const seed = x * 1.37 + z * 2.11, NS = far ? 28 : 56, NR = far ? 10 : 22;
  const g1 = lin([0.2, 0.52, 0.2]), rock = lin([0.44, 0.41, 0.38]);
  const shape = a => 0.86 + 0.16 * Math.sin(a * 2 + seed) + 0.09 * Math.sin(a * 3 + seed * 2.3) + 0.05 * Math.sin(a * 7 + seed * 0.7);
  const hgt = (q, a) => { if (q > 0.8) return -0.07 + (1 - q) / 0.2 * (0.085 + lift); const k = 1 - q / 0.8, bump = 0.75 + 0.25 * Math.sin(a * 5 + seed * 3) * Math.sin(q * 9 + seed) + 0.12 * Math.sin(a * 11 + q * 13);
    const tt = Math.max(0, k - 0.1) / 0.9, prof = 0.62 * tt * tt * (3 - 2 * tt) + 0.38 * Math.pow(tt, 1.4); // 둥근 봉우리, 완만한 기슭
    return lift + 0.015 + 0.03 * Math.min(1, k * 5) + h * prof * bump * (0.8 + 0.3 * Math.sin(a * 2 + seed * 5)) + 0.012 * h * Math.sin(a * 17 + q * 23 + seed) * tt; };
  const mixc = (a, b, f) => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f, 0];
  const colr = (y, q) => [y / Math.max(h, 0.01), q, 0, -1]; // 색은 셰이더가 높이·기울기·잡음으로 칠한다(알파 −1 = 지형)
  const idx = [];
  const c0 = G.vert(x, hgt(0, 0), z, colr(hgt(0, 0), 0, 0));
  for (let j = 1; j <= NR; j++) { const row = []; for (let i = 0; i < NS; i++) { const a = i / NS * TAU, q = Math.pow(j / NR, 0.85), rr = r * q * shape(a), y = hgt(q, a); row.push(G.vert(x + Math.cos(a) * rr, y, z + Math.sin(a) * rr, colr(y, q, a))); } idx.push(row); }
  for (let i = 0; i < NS; i++) G.tri(c0, idx[0][(i + 1) % NS], idx[0][i]);
  for (let j = 0; j < NR - 1; j++) for (let i = 0; i < NS; i++) { const i1 = (i + 1) % NS; G.quadI(idx[j][i], idx[j][i1], idx[j + 1][i1], idx[j + 1][i]); }
  const at = (q, a) => { const rr = r * q * shape(a); return [x + Math.cos(a) * rr, hgt(q, a), z + Math.sin(a) * rr]; };
  // 야자나무와 풀, 바닷가 바위
  const np = far ? Math.round(4 + r * 3) : Math.round(7 + r * 9), palms = ['palm-detailed-bend', 'palm-detailed-straight', 'palm-bend', 'palm-straight'];
  for (let k = 0; k < np; k++) { const a = hash(seed + k * 3.3) * TAU, q = 0.5 + hash(seed + k * 7.7) * 0.26, p = at(q, a), s = (0.04 + 0.022 * hash(seed + k)) * (far ? 1.5 : 0.68); if (avoid && Math.hypot(p[0] - avoid[0], p[2] - avoid[1]) < avoid[2]) continue;
    if (!P.put(palms[k % 4], p[0], p[1] - 0.004, p[2], s, hash(seed - k) * TAU, 0, (hash(k) - 0.5) * 0.2)) { // 모형이 없을 때
      const ht = s * 4.2; G.cyl([p[0], p[1], p[2]], [p[0] + 0.02, p[1] + ht, p[2]], 0.006, 0.004, lin([0.42, 0.31, 0.18]), 5);
      for (let m = 0; m < 6; m++) { const b = m * 1.05; G.tri3([p[0] + 0.02, p[1] + ht + 0.02, p[2]], [p[0] + 0.02 + Math.cos(b) * 0.09, p[1] + ht - 0.02, p[2] + Math.sin(b) * 0.09], [p[0] + 0.02 + Math.cos(b + 0.5) * 0.06, p[1] + ht + 0.01, p[2] + Math.sin(b + 0.5) * 0.06], g1); } } }
  if (!far) { for (let k = 0; k < Math.round(5 + r * 8); k++) { const a = hash(seed + k * 5.1) * TAU, p = at(0.25 + hash(seed + k * 2.9) * 0.4, a); if (avoid && Math.hypot(p[0] - avoid[0], p[2] - avoid[1]) < avoid[2]) continue; P.put('grass-plant', p[0], p[1] - 0.003, p[2], 0.05 + 0.04 * hash(k + seed), a); }
    for (let k = 0; k < Math.round(3 + r * 4); k++) { const a = hash(seed + k * 9.4) * TAU, p = at(0.8 + hash(seed + k) * 0.12, a); if (!P.put(['rocks-a', 'rocks-b', 'rocks-c'][k % 3], p[0], -0.03, p[2], 0.018 + 0.02 * hash(k * 3 + seed), a)) G.ball([p[0], 0, p[2]], 0.05, rock, 0.8); }
    F.ring(x, z, r * 0.8, r * 1.08, shape, seed); }
}

// ----- 암초: 뾰족한 검은 바위 줄 + 흰 거품 -----
export function reef(G, P, F, pts) {
  const dark = lin([0.2, 0.17, 0.18]), out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 4.5);
    for (let k = 0; k <= n; k++) { const s = i * 31 + k * 7, x = x0 + (x1 - x0) * k / n + Math.sin(s) * 0.05, z = -(y0 + (y1 - y0) * k / n) + Math.cos(s * 1.7) * 0.05, sc = 0.03 + 0.022 * hash(s);
      if (!P.put(['rocks-a', 'rocks-b', 'rocks-c'][k % 3], x, -0.03, z, sc * 1.75, hash(s + 1) * TAU, (hash(s + 2) - 0.5) * 0.3, 0)) { const r = 0.1 + 0.05 * hash(s), hh = 0.14 + 0.16 * hash(s + 3); G.cyl([x, -0.06, z], [x + 0.02, hh, z - 0.01], r, 0.01, dark, 6); }
      F.ring(x, z, 0.03, 0.2 + 0.06 * hash(s + 5), null, s); out.push([x, z]); }
  }
  return out; // 바위 자리 (x, z)
}

// ----- 2장: 높은 바위, 돌다리, 쇠사슬 -----
// 높이 h의 우뚝 선 바위
export function crag(G, F, x, z, r, h) {
  const s = Math.abs(x * 3.7 + z * 5.1) + 1; rock(G, [x, h * 0.32, z], r, s, h * 0.68 / (r * 0.95));
  for (let k = 0; k < 5; k++) { const a = k * 1.3 + s, q = r * (0.8 + 0.3 * hash(s + k)); rock(G, [x + Math.cos(a) * q, 0.02, z + Math.sin(a) * q], r * (0.28 + 0.2 * hash(s + k * 3)), s + k + 5, 1.3); }
  F.ring(x, z, r * 0.8, r * 1.6, null, s);
}
// 4장: 깎아지른 절벽. face 쪽(+1 오른쪽, -1 왼쪽)은 물에서 꼭대기까지 똑바로 선 면이다 (높이 h칸이 정확하다). 꼭대기에 돌 봉화대가 있다
function wall(G, N, R, at, sd, h, lay) {
  const A = lin([0.6, 0.53, 0.45]), B = lin([0.19, 0.165, 0.17]), M = lin([0.2, 0.36, 0.12]), b0 = G.n;
  for (let j = 0; j <= R; j++) for (let i = 0; i < N; i++) { const [px, py, pz, dent] = at(i, j), n = _fbm(px * 1.7 + sd, py * 1.7, pz * 1.7 - sd), n2 = _n3(px * 7 - sd, py * 7, pz * 7 + sd), band = Math.max(0, Math.min(1, 0.5 + 1.3 * Math.sin(py * lay + n * 5 + sd))) * 0.62, dk = 1 - 0.55 * Math.max(0, Math.min(1, dent)), tone = (0.72 + 0.5 * n2) * dk, wet = 1 - 0.55 * (1 - Math.max(0, Math.min(1, (py - 0.02) / 0.12)));
    const m = Math.max(j > R - 2 ? 0.9 : 0, Math.max(0, Math.min(1, (n - 0.56) * 6)) * (py > h * 0.15 ? 0.75 : 0)); G.vert(px, py, pz, [0, 1, 2].map(k => ((A[k] + (B[k] - A[k]) * band) * tone * (1 - m) + M[k] * (0.7 + 0.5 * n2) * m) * wet).concat(0)); }
  for (let j = 0; j < R; j++) for (let i = 0; i < N; i++) { const a = b0 + j * N + i, b = b0 + j * N + (i + 1) % N; G.quadI(b, a, a + N, b + N); }
  return b0 + R * N;
}
export function cliff(G, F, x, z, r, h, face) {
  const N = 120, R = 96, sd = Math.abs(x) + 3, xf = x + face * r, M = lin([0.24, 0.42, 0.15]);
  const at = (i, j) => { const a = i / N * TAU, ca = Math.cos(a), sa = Math.sin(a), y = -0.3 + (h + 0.3) * j / R, k = Math.max(0, y) / h, big = _fbm(ca * 1.6 + sd, y * 0.32, sa * 1.6 - sd), rib = Math.abs(Math.sin(a * 9 + 2.2 * big + 0.5 * Math.sin(y * 0.7))), fine = _n3(ca * 7 + sd, y * 2.4, sa * 7), ledge = 0.05 * Math.sin(y * 3.4 + big * 5), crack = Math.pow(1 - rib, 3);
    const q = r * (1.2 - 0.14 * k + 0.32 * (big - 0.5) + 0.1 * (fine - 0.5) - 0.13 * crack + ledge); let px = x + ca * q, pz = z + sa * q; const lim = xf - face * (0.02 + (j === R ? 0 : 0.3 * crack + 0.16 * fine + 0.22 * Math.max(0, big - 0.35) + 0.07 * Math.sin(y * 3.4 + big * 5))); if (face * (px - lim) > 0) px = lim; return [px, y, pz, crack]; };
  const e = wall(G, N, R, at, sd, h, 2.3), top = G.vert(x, h + 0.08, z, [M[0], M[1], M[2], 0]); for (let i = 0; i < N; i++) G.tri(e + (i + 1) % N, e + i, top);
  const st = lin([0.6, 0.57, 0.54]), dk = lin([0.3, 0.27, 0.26]), bx = xf - face * 0.62; for (let k = 0; k < 5; k++) G.cyl([bx, h - 0.05 + k * 0.17, z], [bx, h + 0.1 + k * 0.17, z], 0.46 - k * 0.025, 0.45 - k * 0.025, k % 2 ? lin([0.54, 0.51, 0.49]) : st, 12); G.cyl([bx, h + 0.8, z], [bx, h + 0.93, z], 0.48, 0.48, st, 12); for (let k = 0; k < 6; k++) { const a = k * 1.047; G.cyl([bx - Math.cos(a) * 0.3, h + 0.95, z - Math.sin(a) * 0.3], [bx + Math.cos(a) * 0.08, h + 1.25, z + Math.sin(a) * 0.08], 0.05, 0.04, lin([0.36, 0.22, 0.12]), 6); }
  for (let k = 0; k < 9; k++) { const a = k * 0.7 + sd, cx = Math.cos(a); if (face * cx > 0.45) continue; rock(G, [x + cx * r * 1.3, 0.02, z + Math.sin(a) * r * 1.3], r * (0.18 + 0.14 * hash(k + sd)), k + sd, 1.2); }
  F.ring(x, z, r * 0.95, r * 1.5, null, sd); return [bx, h + 1.2, z];
}
// 물목의 바위: face는 늘 오른쪽. x에서 똑바로 끊겨 그림자가 거기서 시작한다
export function slab(G, F, x, z, h) {
  const s = Math.abs(x * 3.1 + z * 1.7) + 2, N = 48, R = 26, M = lin([0.24, 0.42, 0.15]);
  const at = (i, j) => { const a = i / N * TAU, ca = Math.cos(a), sa = Math.sin(a), y = -0.2 + (h + 0.2) * j / R, big = _fbm(ca * 1.5 + s, y * 1.1, sa * 1.5 - s), fine = _n3(ca * 6 + s, y * 7, sa * 6), crack = Math.pow(1 - Math.abs(Math.sin(a * 5 + big * 3 + s)), 3), q = 0.5 * (1.1 - 0.3 * j / R + 0.5 * (big - 0.5) + 0.12 * (fine - 0.5) - 0.18 * crack + 0.05 * Math.sin(y * 11 + big * 4));
    return [Math.min(x - (j === R ? 0 : 0.07 * crack + 0.05 * fine), x - 0.42 + ca * q), y - (j === R ? 0.1 * (1 - big) * h * (1 - 0.6 * Math.max(0, ca)) : 0), z + sa * q * 1.3, crack]; };
  const e = wall(G, N, R, at, s, h, 9), t = G.vert(x - 0.4, h, z, [M[0], M[1], M[2], 0]); for (let i = 0; i < N; i++) G.tri(e + (i + 1) % N, e + i, t);
  for (let k = 0; k < 4; k++) { const a = 1.9 + k * 0.8; rock(G, [x - 0.4 + Math.cos(a) * 0.55, 0.02, z + Math.sin(a) * 0.72], 0.13 + 0.07 * hash(k + s), k + s, 1.1); } F.ring(x - 0.4, z, 0.45, 0.85, null, s);
}
// 거인의 돌다리: x = const 평면에 z 방향으로 선 벽에 포물선 아치를 뚫는다. arches: [{ c: 해도 y, h: 물 높이에서의 반너비, a: 1칸 옆에서 낮아지는 칸, top: 꼭대기 높이 }]
export function bridge(G, F, x, arches) {
  const T = 0.2, SZ = 0.15, RH = 0.16, lo = Math.min(...arches.map(o => o.c - o.h)) - 4, hi = Math.max(...arches.map(o => o.c + o.h)) + 4, n = Math.round((hi - lo) / SZ), sz = (hi - lo) / n, sd = Math.abs(x) * 7.3 + 2;
  const under = y => { for (const o of arches) { const d = y - o.c; if (Math.abs(d) < o.h) return o.top - o.a * d * d; } return -0.3; };
  const inner = y => y > lo + 3.4 && y < hi - 3.4, crest = i => { const y = lo + (i + 0.5) * sz, out = Math.max(0, lo + 3.6 - y, y - hi + 3.6); return 4.62 - out * 1.15 - (hash(i * 3.3 + sd) > 0.72 ? 0.24 : 0) - 0.12 * hash(i + sd) + (i % 4 < 2 ? 0.14 : 0); };
  const stone = (i, k, f) => { const v = 0.86 + 0.2 * hash(i * 13.7 + k * 7.1 + sd + f), m = k < 3 ? 0.42 + 0.17 * k : 1, g = hash(i * 2.3 + k * 9.7) > 0.86 ? 1 : 0; return lin([0.47 * v * m, (0.46 + 0.03 * g) * v * m, (0.45 - 0.06 * g) * v * m]); };
  for (let i = 0; i < n; i++) {
    const y0 = lo + i * sz, y1 = y0 + sz, b0 = under(y0 + 1e-4), b1 = under(y1 - 1e-4), tp = crest(i), rows = Math.ceil((tp + 0.3) / RH);
    for (let k = 0; k < rows; k++) { const sh = k % 2 ? 0 : 1, h0 = -0.3 + k * RH, h1 = Math.min(tp, h0 + RH), a0 = Math.max(h0, b0), a1 = Math.max(h0, b1), c0 = Math.max(h1, b0), c1 = Math.max(h1, b1); if (c0 <= a0 && c1 <= a1) continue;
      const cl = stone((i + sh) >> 1, k, 0), jut = 0.018 * hash(((i + sh) >> 1) * 5.1 + k * 3.3);
      G.quad([x - T - jut, a0, -y0], [x - T - jut, a1, -y1], [x - T - jut, c1, -y1], [x - T - jut, c0, -y0], cl); G.quad([x + T + jut, a1, -y1], [x + T + jut, a0, -y0], [x + T + jut, c0, -y0], [x + T + jut, c1, -y1], cl); }
    const tc = stone(i, 30, 1), uc = lin([0.3, 0.28, 0.27]);
    G.quad([x - T, tp, -y0], [x - T, tp, -y1], [x + T, tp, -y1], [x + T, tp, -y0], tc); G.quad([x + T, b0, -y0], [x + T, b1, -y1], [x - T, b1, -y1], [x - T, b0, -y0], uc);
    if (i < n - 1) { const t2 = crest(i + 1); if (Math.abs(t2 - tp) > 0.01) { const p0 = Math.min(tp, t2), p1 = Math.max(tp, t2); G.quad([x - T, p0, -y1], [x + T, p0, -y1], [x + T, p1, -y1], [x - T, p1, -y1], tc); G.quad([x + T, p0, -y1], [x - T, p0, -y1], [x - T, p1, -y1], [x + T, p1, -y1], tc); } }
  }
  // 아치 둘레의 큰 쐐기돌: 앞뒤로 조금 튀어나와 휘어진 선이 또렷하다
  arches.forEach((o, q) => { const N = Math.max(12, Math.round(o.top * 5)), P = i => { const d = -o.h + 2 * o.h * i / N; return [o.c + d, o.top - o.a * d * d]; }, off = (i, w) => { const p = P(i), d = p[0] - o.c, m = -2 * o.a * d, l = Math.hypot(1, m); return [p[0] - m / l * w, p[1] + 1 / l * w]; };
    for (let i = 0; i < N; i++) { const a = P(i), b = P(i + 1), c = off(i + 1, 0.24), d = off(i, 0.24), v = i % 2 ? 0.95 : 0.76, col = lin([0.62 * v, 0.6 * v, 0.55 * v]), X = T + 0.05;
      [[-1, X], [1, X]].forEach(([s, w]) => { const u = x + s * w, Q = [[u, a[1], -a[0]], [u, b[1], -b[0]], [u, c[1], -c[0]], [u, d[1], -d[0]]]; if (s < 0) G.quad(Q[0], Q[1], Q[2], Q[3], col); else G.quad(Q[1], Q[0], Q[3], Q[2], col); });
      G.quad([x + X, a[1], -a[0]], [x + X, b[1], -b[0]], [x - X, b[1], -b[0]], [x - X, a[1], -a[0]], col); G.quad([x - X, d[1], -d[0]], [x - X, c[1], -c[0]], [x + X, c[1], -c[0]], [x + X, d[1], -d[0]], col); }
    [-1, 1].forEach((s, j) => { const py = o.c + s * (o.h + 0.2); F.ring(x, -py, 0.12, 0.46, null, q * 3 + j + 1); rock(G, [x - 0.3, 0, -(py + s * 0.05)], 0.13, q * 5 + j + 2, 0.8); rock(G, [x + 0.32, 0, -(py - s * 0.02)], 0.1, q * 7 + j + 9, 0.8); }); });
}
// 두 바위 사이에 걸린 쇠사슬 (따로 뗀 모형: 끊어지면 감춘다)
// 모래톱 한 줄: 물길(lanes) 사이를 낮은 모래 언덕으로 메우고, 물길 양쪽에 깊이 말뚝을 세운다
export function bar(G, P, PR, F, x, lanes) {
  const ls = lanes.slice().sort((p, q) => q.c - p.c), wood = lin([0.42, 0.28, 0.16]), red = lin([0.75, 0.14, 0.1]), white = lin([0.95, 0.92, 0.82]); let top = 8.4;
  const fill = (y1, y0, k) => { const len = y1 - y0; if (len < 0.2) return; const n = Math.max(1, Math.round(len / 0.75)), r = Math.max(0.3, len / n * 0.62); for (let i = 0; i < n; i++) { const y = y0 + (i + 0.5) * len / n; island(G, P, F, x + 0.12 * Math.sin(i * 2.3 + k), -y, r, 0.07 + 0.05 * ((i + k) % 2), false, (i + k) % 3 ? [x, -y, 3] : null, 0.065); } };
  ls.forEach((l, k) => { fill(top, l.c + l.h, k); top = l.c - l.h; [-1, 1].forEach(s => { const z = -(l.c + s * (l.h - 0.02)); for (let j = 0; j < 5; j++) G.cyl([x, -0.05 + j * 0.12, z], [x, 0.07 + j * 0.12, z], 0.026, 0.026, j % 2 ? red : white, 8); G.box(x - 0.01, 0.42, z, 0.03, 0.12, 0.2, wood, 0); }); });
  fill(top, -4.4, 5);
}
export function chain(G, x, z, half) {
  const c = lin([0.5, 0.42, 0.34]), n = 30; let p = null;
  for (let i = 0; i <= n; i++) { const u = i / n * 2 - 1, q = [x + (i % 2 ? 0.012 : -0.012), 0.2 + 0.2 * u * u, z + u * half]; if (p) { G.cyl([p[0], p[1], p[2]], q, 0.022, 0.022, c, 6); if (i % 2) G.ball([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2], 0.036, c); } p = q; }
}

// ----- 등대 (원점) -----
export function lighthouse(G, P, F) {
  const white = lin([0.93, 0.91, 0.86]), red = lin([0.78, 0.16, 0.12]), stone = lin([0.4, 0.38, 0.37]), iron = lin([0.12, 0.12, 0.14]), lamp = [1.0, 0.8, 0.35, 0.95];
  if (!(P.put('rocks-b', 0.02, -0.05, 0.03, 0.05, 0.4) && P.put('rocks-a', -0.08, -0.05, -0.05, 0.04, 2.1) && P.put('rocks-c', 0.09, -0.05, -0.07, 0.04, 4))) G.ball([0, -0.02, 0], 0.16, stone, 0.5);
  G.cyl([0, 0, 0], [0, 0.07, 0], 0.085, 0.07, stone, 12);
  const y0 = 0.07, y1 = 0.52, n = 6; for (let k = 0; k < n; k++) { const a = y0 + (y1 - y0) * k / n, b = y0 + (y1 - y0) * (k + 1) / n, ra = 0.056 - 0.022 * k / n, rb = 0.056 - 0.022 * (k + 1) / n; G.cyl([0, a, 0], [0, b, 0], ra, rb, k % 2 ? red : white, 14); }
  G.cyl([0, y1, 0], [0, y1 + 0.012, 0], 0.052, 0.052, iron, 14);
  for (let k = 0; k < 10; k++) { const a = k / 10 * TAU; G.cyl([Math.cos(a) * 0.05, y1 + 0.012, Math.sin(a) * 0.05], [Math.cos(a) * 0.05, y1 + 0.035, Math.sin(a) * 0.05], 0.0015, 0.0015, iron, 4); }
  G.cyl([0, y1 + 0.012, 0], [0, y1 + 0.075, 0], 0.028, 0.028, lamp, 10); G.cyl([0, y1 + 0.075, 0], [0, y1 + 0.125, 0], 0.036, 0.003, red, 10); G.ball([0, y1 + 0.13, 0], 0.006, iron);
  G.box(0.055, 0.07, 0, 0.006, 0.04, 0.022, iron); [0.2, 0.33, 0.44].forEach((y, k) => G.box(Math.cos(k * 2.1) * 0.045, y, Math.sin(k * 2.1) * 0.045, 0.012, 0.022, 0.012, iron, -k * 2.1));
  F.ring(0, 0, 0.07, 0.3, null, 7);
}
// ----- 5장의 돌 등대: 꼭대기(지붕 끝)가 물에서 꼭 h칸 -----
export function tower(G, F, x, z, r, h) {
  const st = [lin([0.52, 0.5, 0.5]), lin([0.4, 0.39, 0.42])], band = lin([0.31, 0.31, 0.35]), iron = lin([0.1, 0.1, 0.13]), roof = lin([0.22, 0.26, 0.34]), glass = [0.05, 0.08, 0.12, 0], sd = Math.abs(x * 2.3 + z * 1.1) + 1;
  rock(G, [x, -0.02, z], r * 1.05, sd, 0.42); for (let k = 0; k < 7; k++) { const a = k * 0.9 + sd; rock(G, [x + Math.cos(a) * r * 0.85, 0, z + Math.sin(a) * r * 0.85], r * (0.24 + 0.16 * hash(k + sd)), k + sd, 1); }
  const y0 = 0.12, y1 = h - 0.62, n = Math.round(h * 5), R0 = 0.2 + 0.025 * h, R1 = 0.14 + 0.012 * h, rad = u => R1 + (R0 - R1) * Math.pow(1 - u, 1.5);
  G.cyl([x, 0, z], [x, y0 + 0.06, z], R0 * 1.35, R0 * 1.18, st[1], 18);
  for (let k = 0; k < n; k++) { const a = y0 + (y1 - y0) * k / n, b = y0 + (y1 - y0) * (k + 1) / n, u = (k + 0.5) / n, red = Math.floor(u * 6) % 2 === 1; G.cyl([x, a, z], [x, b, z], rad(k / n), rad((k + 1) / n), red ? band : st[k % 2], 18); G.cyl([x, b - 0.008, z], [x, b + 0.004, z], rad((k + 1) / n) + 0.006, rad((k + 1) / n) + 0.006, iron, 18); }
  for (let k = 0; k < Math.round(h * 2); k++) { const u = (k + 0.6) / (h * 2), y = y0 + (y1 - y0) * u, a = k * 1.9 + sd; G.box(x + Math.cos(a) * rad(u), y, z + Math.sin(a) * rad(u), 0.03, 0.11, 0.055, iron, -a); }
  G.cyl([x, y1 - 0.09, z], [x, y1, z], R1, R1 * 1.55, st[1], 18); G.cyl([x, y1, z], [x, y1 + 0.03, z], R1 * 1.62, R1 * 1.62, iron, 18);
  for (let k = 0; k < 14; k++) { const a = k / 14 * TAU, px = x + Math.cos(a) * R1 * 1.5, pz = z + Math.sin(a) * R1 * 1.5, b = (k + 1) / 14 * TAU; G.cyl([px, y1, pz], [px, y1 + 0.11, pz], 0.005, 0.005, iron, 4); G.cyl([px, y1 + 0.11, pz], [x + Math.cos(b) * R1 * 1.5, y1 + 0.11, z + Math.sin(b) * R1 * 1.5], 0.005, 0.005, iron, 4); }
  G.cyl([x, y1 + 0.03, z], [x, y1 + 0.34, z], R1 * 0.86, R1 * 0.86, glass, 12); for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; G.cyl([x + Math.cos(a) * R1 * 0.88, y1 + 0.03, z + Math.sin(a) * R1 * 0.88], [x + Math.cos(a) * R1 * 0.88, y1 + 0.34, z + Math.sin(a) * R1 * 0.88], 0.009, 0.009, iron, 5); }
  G.cyl([x, y1 + 0.34, z], [x, h - 0.06, z], R1 * 1.12, 0.012, roof, 16); G.ball([x, h - 0.04, z], 0.026, iron);
  F.ring(x, z, r * 0.8, r * 1.5, null, sd); return [x, y1 - 0.12, z];
}
export function lighthouseBeam(K) {
  const g = new THREE.Group(), geo = new THREE.CylinderGeometry(0.26, 0.012, 3.6, 14, 1, true); geo.translate(0, 1.8, 0); geo.rotateZ(-Math.PI / 2);
  const mat = beamMaterial([1.0, 0.86, 0.5], 0.4), a = new THREE.Mesh(geo, mat), b = new THREE.Mesh(geo, mat); b.rotation.y = Math.PI; g.add(a, b); g.position.set(0, 0.565, 0);
  if (K.glowTex) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: K.glowTex, color: 0xffd080, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); sp.scale.setScalar(0.5); g.add(sp); g.userData.glow = sp; }
  g.userData.mat = mat; return g;
}

// ----- 부표, 뗏목 -----
export function buoyGeometry() {
  const G = new Geo(), red = lin([0.86, 0.14, 0.1]), white = lin([0.92, 0.92, 0.88]), iron = lin([0.15, 0.15, 0.16]);
  G.cyl([0, -0.05, 0], [0, 0.0, 0], 0.028, 0.05, red, 10); G.cyl([0, 0.0, 0], [0, 0.03, 0], 0.05, 0.042, white, 10); G.cyl([0, 0.03, 0], [0, 0.1, 0], 0.042, 0.012, red, 10);
  G.cyl([0, 0.1, 0], [0, 0.25, 0], 0.004, 0.003, iron, 5); G.ball([0, 0.118, 0], 0.012, [1, 0.35, 0.2, 0.9]);
  G.quad([0, 0.25, 0], [0, 0.2, 0], [0.075, 0.212, 0.004], [0.075, 0.238, 0.004], [red[0] * 1.2, red[1], red[2], 0.15]);
  return G.build();
}
export function raftGeometry() {
  const G = new Geo(), log = lin([0.55, 0.38, 0.2]), logD = lin([0.4, 0.27, 0.14]), cloth = lin([0.95, 0.5, 0.15]);
  for (let k = 0; k < 6; k++) G.cyl([-0.045, 0.004, -0.03 + k * 0.012], [0.045, 0.004, -0.03 + k * 0.012], 0.0062, 0.0062, k % 2 ? log : logD, 6);
  G.cyl([0, 0.004, 0], [0, 0.075, 0], 0.003, 0.002, logD, 5); G.quad([0.002, 0.07, 0], [0.002, 0.03, 0], [0.04, 0.034, 0.008], [0.03, 0.066, 0.006], cloth); G.ball([-0.03, 0.02, 0.012], 0.006, [1, 0.8, 0.4, 0.9]);
  return G.build();
}

// ----- 목적지 금색 빛기둥 -----
export function pillar(K) {
  const g = new THREE.Group();
  const c1 = new THREE.CylinderGeometry(0.03, 0.045, 3.4, 12, 1, true); c1.translate(0, 1.7, 0); const c2 = new THREE.CylinderGeometry(0.12, 0.16, 2.2, 14, 1, true); c2.translate(0, 1.1, 0);
  g.add(new THREE.Mesh(c1, beamMaterial([1.0, 0.72, 0.2], 0.55)), new THREE.Mesh(c2, beamMaterial([1.0, 0.7, 0.2], 0.3)));
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.25, 40), new THREE.MeshBasicMaterial({ color: 0xffd060, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.03; g.add(ring);
  if (K.glowTex) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: K.glowTex, color: 0xffc040, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); sp.scale.setScalar(0.9); sp.position.y = 0.15; g.add(sp); }
  g.userData.ring = ring; g.traverse(o => { o.frustumCulled = false; }); return g;
}

// ----- 항적: 배가 지나간 자리에 남는 거품 띠 -----
export class Wake {
  constructor(n) { this.n = n || 110; this.pts = []; this.life = 11; const N = this.n + 1;
    this.pos = new Float32Array(N * 6); this.uv = new Float32Array(N * 4); this.al = new Float32Array(N * 2);
    const g = new THREE.BufferGeometry(), idx = []; for (let k = 0; k < N - 1; k++) { const a = k * 2; idx.push(a, a + 1, a + 3, a, a + 3, a + 2); }
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('uv', new THREE.BufferAttribute(this.uv, 2).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aA', new THREE.BufferAttribute(this.al, 1).setUsage(THREE.DynamicDrawUsage)); g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, Wake.mat || (Wake.mat = decalMaterial(0))); this.mesh.frustumCulled = false; this.mesh.renderOrder = 2; }
  reset() { this.pts.length = 0; }
  // (x, z): 고물 위치, (fx, fz): 나아가는 쪽, a: 세기 0~1
  update(x, z, fx, fz, a, t) {
    const P = this.pts, last = P[P.length - 1];
    if (last && Math.hypot(x - last.x, z - last.z) > 3) P.length = 0;
    if (!last || Math.hypot(x - last.x, z - last.z) > 0.055) { P.push({ x, z, nx: -fz, nz: fx, t, a }); if (P.length > this.n) P.shift(); }
    while (P.length && t - P[0].t > this.life) P.shift();
    let k = 0; const w = (q, px, pz, nx, nz, age, al) => { const hw = 0.03 + Math.min(0.8, Math.pow(age, 0.8) * 0.085), v = Math.min(1, age / this.life);
      this.pos[q * 6] = px - nx * hw; this.pos[q * 6 + 2] = pz - nz * hw; this.pos[q * 6 + 3] = px + nx * hw; this.pos[q * 6 + 5] = pz + nz * hw;
      this.uv[q * 4] = -1; this.uv[q * 4 + 1] = v; this.uv[q * 4 + 2] = 1; this.uv[q * 4 + 3] = v; this.al[q * 2] = this.al[q * 2 + 1] = al; };
    w(k++, x, z, -fz, fx, 0, a);
    for (let i = P.length - 1; i >= 0; i--) { const p = P[i]; w(k++, p.x, p.z, p.nx, p.nz, t - p.t, p.a); }
    const g = this.mesh.geometry; g.setDrawRange(0, Math.max(0, (k - 1) * 6)); g.attributes.position.needsUpdate = true; g.attributes.uv.needsUpdate = true; g.attributes.aA.needsUpdate = true;
  }
}

// ----- 소용돌이 -----
let whirlGeo = null, whirlMat = null;
export function whirl(x, z, r) {
  if (!whirlGeo) { const U = 48, V = 12, pos = [], idx = []; for (let j = 0; j <= V; j++) for (let i = 0; i <= U; i++) { const a = i / U * 6.28319, q = j / V; pos.push(Math.cos(a) * q, 0, Math.sin(a) * q); }
    for (let j = 0; j < V; j++) for (let i = 0; i < U; i++) { const a = j * (U + 1) + i; idx.push(a, a + 1, a + U + 2, a, a + U + 2, a + U + 1); }
    whirlGeo = new THREE.BufferGeometry(); whirlGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); whirlGeo.setIndex(idx); whirlMat = whirlMaterial(); whirlMat.side = THREE.DoubleSide; }
  const m = new THREE.Mesh(whirlGeo, whirlMat); m.position.set(x, 0, z); m.scale.set(r, 1, r); m.frustumCulled = false; m.renderOrder = 2; return m;
}

// ----- 뱃머리 물날개: 배 양옆에 붙는 두 장의 물막 -----
export function bowWave() {
  const U = 30, V = 7, pos = [], uv = [], sd = [], idx = [];
  for (const s of [-1, 1]) { const b0 = pos.length / 3; for (let i = 0; i <= U; i++) for (let j = 0; j <= V; j++) { pos.push(0, 0, 0); uv.push(i / U, j / V); sd.push(s); }
    for (let i = 0; i < U; i++) for (let j = 0; j < V; j++) { const a = b0 + i * (V + 1) + j; idx.push(a, a + 1, a + V + 2, a, a + V + 2, a + V + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aSide', new THREE.Float32BufferAttribute(sd, 1)); g.setIndex(idx);
  const m = new THREE.Mesh(g, bowWaveMaterial()); m.frustumCulled = false; m.renderOrder = 3; return m;
}

// ----- 고래와 돌고래 -----
export function whaleGeometry(dolphin) {
  const G = new Geo(), N = 34, M = 22, top = dolphin ? lin([0.16, 0.3, 0.5]) : lin([0.05, 0.11, 0.27]), belly = dolphin ? lin([0.86, 0.9, 0.93]) : lin([0.8, 0.86, 0.9]), mid = [(top[0] + belly[0]) / 2, (top[1] + belly[1]) / 2, (top[2] + belly[2]) / 2, 0];
  const rad = u => (dolphin ? 0.05 : 0.068) * Math.pow(Math.sin(Math.PI * Math.min(1, 0.05 + u * 0.95)), dolphin ? 0.75 : 0.55) * (1 - 0.6 * u * u) + (dolphin ? 0.012 * Math.max(0, 1 - u * 9) : 0);
  const rows = []; for (let i = 0; i <= N; i++) { const u = i / N, r = rad(u), row = []; for (let j = 0; j < M; j++) { const a = j / M * TAU, cy = Math.cos(a); row.push(G.vert(0.26 - 0.52 * u, cy * r * 0.92 + 0.012 * Math.sin(u * 3.1), Math.sin(a) * r, (() => { const k = Math.max(0, Math.min(1, (-cy - 0.1) / 0.55)), e = k * k * (3 - 2 * k); return [top[0] + (belly[0] - top[0]) * e, top[1] + (belly[1] - top[1]) * e, top[2] + (belly[2] - top[2]) * e, 0]; })())); } rows.push(row); }
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const j1 = (j + 1) % M; G.quadI(rows[i][j], rows[i][j1], rows[i + 1][j1], rows[i + 1][j]); }
  [1, -1].forEach(s => { G.quad([-0.25, 0.008, 0], [-0.3, 0.012, s * 0.03], [-0.345, 0.014, s * 0.115], [-0.305, 0.008, s * 0.012], top); const fs2 = dolphin ? 0.6 : 1; G.quad([0.1, -0.03, s * 0.045], [0.04, -0.05, s * 0.15 * fs2], [-0.01, -0.055, s * 0.14 * fs2], [0.0, -0.03, s * 0.05], top); });
  if (dolphin) G.quad([0.02, 0.04, 0], [-0.04, 0.1, 0], [-0.07, 0.095, 0], [-0.06, 0.04, 0], top); else G.quad([-0.08, 0.05, 0], [-0.11, 0.075, 0], [-0.14, 0.07, 0], [-0.15, 0.045, 0], top);
  return G.build();
}
// ----- 갈매기 떼: 서너 마리씩 무리 지어 배 앞쪽 하늘을 크게 돈다 (모두 한 덩어리로 그린다) -----
// 날개는 안쪽·바깥쪽 두 마디로 꺾여 M자가 되고, 몇 번 치다가 한동안 미끄러지듯 난다.
export class Gulls {
  constructor(n) {
    this.n = n || 12; this.T = 15; const V = this.n * this.T * 3; this.k = 0; this.ax = null; this.az = 0;
    this.pos = new Float32Array(V * 3); this.nor = new Float32Array(V * 3); this.col = new Float32Array(V * 4);
    const g = new THREE.BufferGeometry(), dyn = (a, k) => new THREE.BufferAttribute(a, k).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', dyn(this.pos, 3)); g.setAttribute('normal', dyn(this.nor, 3)); g.setAttribute('aCol', new THREE.BufferAttribute(this.col, 4));
    this.mesh = new THREE.Mesh(g, objMaterial({})); this.mesh.frustumCulled = false; this.mesh.visible = false;
    this.white = lin([0.96, 0.96, 0.94]); this.grey = lin([0.7, 0.73, 0.78]); this.tip = lin([0.1, 0.1, 0.12]); this.o = [0, 0, 0]; this.f = [1, 0, 0]; this.u = [0, 1, 0]; this.r = [0, 0, 1];
  }
  reset() { this.ax = null; }
  // 새의 몸 좌표(앞, 위, 오른쪽) → 세상 좌표로 삼각형 하나
  tri(a, b, c, ca, cb, cc) {
    const P = this.pos, N = this.nor, C = this.col, k = this.k, o = this.o, f = this.f, u = this.u, r = this.r, v = [a, b, c], cs = [ca, cb || ca, cc || cb || ca];
    for (let i = 0; i < 3; i++) { const q = v[i], j = (k + i) * 3; P[j] = o[0] + f[0] * q[0] + u[0] * q[1] + r[0] * q[2]; P[j + 1] = o[1] + f[1] * q[0] + u[1] * q[1] + r[1] * q[2]; P[j + 2] = o[2] + f[2] * q[0] + u[2] * q[1] + r[2] * q[2]; C[(k + i) * 4] = cs[i][0]; C[(k + i) * 4 + 1] = cs[i][1]; C[(k + i) * 4 + 2] = cs[i][2]; C[(k + i) * 4 + 3] = 0; }
    const j = k * 3, e1x = P[j + 3] - P[j], e1y = P[j + 4] - P[j + 1], e1z = P[j + 5] - P[j + 2], e2x = P[j + 6] - P[j], e2y = P[j + 7] - P[j + 1], e2z = P[j + 8] - P[j + 2];
    let nx = e1y * e2z - e1z * e2y, ny = e1z * e2x - e1x * e2z, nz = e1x * e2y - e1y * e2x; if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; } const l = Math.hypot(nx, ny, nz) || 1;
    for (let i = 0; i < 3; i++) { N[j + i * 3] = nx / l; N[j + i * 3 + 1] = ny / l; N[j + i * 3 + 2] = nz / l; }
    this.k += 3;
  }
  at(i, t, out) { const g = i % 4, m = Math.floor(i / 4), dir = g % 2 ? 1 : -1, rad = 1.35 + 0.42 * g + 0.3 * Math.sin(t * 0.23 + g * 2) + (m % 2 ? 0.13 : -0.1) * m, a = (t * 0.4 / (1.35 + 0.42 * g) + m * 0.085) * dir + g * 1.7;
    out[0] = this.ax + Math.cos(a) * rad; out[1] = 0.95 + 0.2 * g + 0.09 * Math.sin(t * 0.4 + g * 1.3) + 0.05 * m + 0.02 * Math.sin(t * 1.1 + i); out[2] = this.az + Math.sin(a) * rad * 0.8; return dir; }
  // (cx, cz): 무리가 도는 중심으로 삼을 곳(배 앞쪽). 천천히 따라간다
  update(t, dt, cx, cz, show, cam) {
    this.mesh.visible = show; if (!show) return;
    if (this.ax == null) { this.ax = cx; this.az = cz; } else { const f = 1 - Math.exp(-dt / 5); this.ax += (cx - this.ax) * f; this.az += (cz - this.az) * f; }
    this.k = 0; const p1 = [0, 0, 0], W = this.white, G = this.grey, Tp = this.tip;
    for (let i = 0; i < this.n; i++) {
      const dir = this.at(i, t + 0.06, p1); this.at(i, t, this.o);
      const cd = cam ? Math.hypot(this.o[0] - cam.x, this.o[1] - cam.y, this.o[2] - cam.z) : 9, s = Math.max(0, Math.min(1, (cd - 0.9) / 0.9)); // 카메라 코앞을 지날 때는 줄여서 숨긴다
      const f = this.f, u = this.u, r = this.r; f[0] = p1[0] - this.o[0]; f[1] = (p1[1] - this.o[1]) * 0.6; f[2] = p1[2] - this.o[2]; let l = Math.hypot(f[0], f[1], f[2]) || 1; f[0] /= l; f[1] /= l; f[2] /= l;
      r[0] = -f[2]; r[1] = 0; r[2] = f[0]; l = Math.hypot(r[0], r[2]) || 1; r[0] /= l; r[2] /= l; const bank = 0.3 * dir; r[1] = Math.sin(bank); r[0] *= Math.cos(bank); r[2] *= Math.cos(bank);
      u[0] = r[1] * f[2] - r[2] * f[1]; u[1] = r[2] * f[0] - r[0] * f[2]; u[2] = r[0] * f[1] - r[1] * f[0]; if (u[1] < 0) { u[0] = -u[0]; u[1] = -u[1]; u[2] = -u[2]; }
      const gk = Math.max(0, Math.min(1, (Math.sin(t * 0.55 + i * 2.1) - 0.1) * 3)), ph = Math.sin(t * (10.5 + (i % 4)) + i * 1.3), fl = ph * 0.6 * (1 - gk) + 0.13 * gk;
      // 몸통(길쭉한 마름모)과 꼬리
      const n = [0.019 * s, 0, 0], tl = [-0.016 * s, 0.001, 0], up = [0.003, 0.0042 * s, 0], dn = [0.003, -0.0038 * s, 0], lf = [0.003, 0, -0.0045 * s], rt = [0.003, 0, 0.0045 * s];
      this.tri(n, up, rt, W); this.tri(n, lf, up, W); this.tri(n, rt, dn, W); this.tri(n, dn, lf, W); this.tri(tl, rt, up, W); this.tri(tl, up, lf, W);
      this.tri(tl, [-0.026 * s, 0.001, 0.0055 * s], [-0.026 * s, 0.001, -0.0055 * s], W, G, G);
      for (const sd of [-1, 1]) { const a1 = fl * 0.75 + 0.1, a2 = fl * 1.3 - 0.2, L1 = 0.019 * s, L2 = 0.027 * s, ey = 0.002 * s + Math.sin(a1) * L1, ez = 0.003 * s + Math.cos(a1) * L1, ty = ey + Math.sin(a2) * L2, tz = ez + Math.cos(a2) * L2;
        const A = [0.009 * s, 0.002 * s, sd * 0.003 * s], B = [-0.007 * s, 0.002 * s, sd * 0.003 * s], E1 = [0.0085 * s, ey, sd * ez], E2 = [-0.0085 * s, ey, sd * ez], M = [-0.008 * s, (ey + ty) / 2, sd * (ez + tz) / 2], Tq = [-0.006 * s, ty, sd * tz];
        this.tri(A, B, E2, G); this.tri(A, E2, E1, G); this.tri(E1, E2, M, G, G, W); this.tri(E1, M, Tq, G, W, Tp); }
    }
    const g = this.mesh.geometry; g.setDrawRange(0, this.k); g.attributes.position.needsUpdate = true; g.attributes.normal.needsUpdate = true; g.attributes.aCol.needsUpdate = true;
  }
}

// ----- 선체 둘레 거품: 배마다 한 장씩, 배를 따라다니는 수면 판 -----
let foamGeo = null;
export function hullFoam() {
  if (!foamGeo) { foamGeo = new THREE.PlaneGeometry(1, 1, 14, 5); foamGeo.rotateX(-Math.PI / 2); }
  const m = new THREE.Mesh(foamGeo, decalMaterial(3)); m.frustumCulled = false; m.renderOrder = 2; return m;
}
// 배 자리에 맞춰 놓는다. v: 속력 0~1
export function placeFoam(m, x, z, yaw, len, wid, v) { m.position.set(x, 0, z); m.rotation.y = yaw; m.scale.set(len, 1, wid); m.material.uniforms.uSp.value = v; }
