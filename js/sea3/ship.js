// 범선: 단면을 이어 붙인 선체 + 돛대·활대·밧줄 + 바람에 부푸는 돛.
// 배 좌표: +X 뱃머리, +Y 위, +Z 오른쪽 뱃전. 길이 약 0.55, y = 0이 물에 잠기는 선.
import * as THREE from '../../vendor/three/build/three.module.js';
import { mergeGeometries } from '../../vendor/three/examples/jsm/utils/BufferGeometryUtils.js';
import { Geo, Lines, lin } from './geo.js';
import { objMaterial, sailMaterial } from './shaders.js';

const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const BEAM = 0.082;
const deckLevel = u => u < 0.14 ? 0.152 : u < 0.33 ? 0.12 : u > 0.8 ? 0.102 : 0.07;
const sheer = u => 0.022 * (2 * u - 1) * (2 * u - 1) * (u < 0.5 ? 1 : 0.75);
const halfB = u => BEAM * (0.74 + 0.26 * Math.sin(Math.min(u / 0.42, 1) * Math.PI / 2)) * (u > 0.6 ? Math.pow(Math.max(0, 1 - Math.pow((u - 0.6) / 0.4, 2.3)), 0.62) + 0.03 * (u - 0.6) : 1);
const uOf = x => (x + 0.27) / 0.54;
const deckY = x => { const u = uOf(x); return deckLevel(u) + sheer(u); };
const railY = x => deckY(x) + 0.026;
const sideZ = x => halfB(uOf(x)) * 0.9;

function hullGeometry(hullRGB) {
  const G = new Geo();
  const below = lin([0.36, 0.42, 0.36]), woodD = lin([0.25, 0.15, 0.085]), tar = lin([0.075, 0.06, 0.05]), band = lin(hullRGB), wood = lin([0.44, 0.28, 0.15]), cap = lin([0.2, 0.12, 0.07]),
    deckC = lin([0.66, 0.52, 0.34]), gold = lin([0.98, 0.74, 0.2]), goldG = [gold[0], gold[1], gold[2], 0.12], lamp = [1.0, 0.62, 0.2, 0.92], win = [1.0, 0.7, 0.3, 0.8], iron = lin([0.1, 0.1, 0.11]), white = lin([0.86, 0.84, 0.76]);
  // 단면 목록 (갑판이 바뀌는 곳은 두 번 넣어 층계 벽을 만든다)
  const us = []; const N = 36;
  for (let i = 0; i <= N; i++) us.push([i / N, i / N]);
  [0.14, 0.33, 0.8].forEach(s => { us.push([s, s - 1e-4]); us.push([s, s + 1e-4]); });
  us.sort((a, b) => a[1] - b[1]);
  const st = us.map(([u, ue]) => { const sh = sheer(u), dk = deckLevel(ue) + sh; return { u, X: -0.27 + 0.54 * u, bw: halfB(u), sh, dk, top: dk + 0.026, ky: -0.062 + 0.06 * Math.pow(u, 7) + 0.012 * Math.pow(1 - u, 4) }; });
  const rows = s => { const tuck = 0.3 + 0.7 * sm(0, 0.3, s.u), sh = s.sh, fl = 1 + 0.35 * sm(0.72, 1, s.u);
    return [[s.ky, 0.0, below], [s.ky * 0.45 - 0.012, 0.6 * tuck, below], [-0.014 + sh * 0.5, 0.93 * (0.5 + 0.5 * tuck), below],
      [-0.014 + sh * 0.5, 0.93 * (0.5 + 0.5 * tuck), woodD], [0.014 + sh, 1.0, woodD], [0.014 + sh, 1.0, tar], [0.023 + sh, 1.03, tar], [0.023 + sh, 1.03, band], [0.047 + sh, 1.02 * fl, band],
      [0.047 + sh, 1.02 * fl, tar], [0.054 + sh, 1.02 * fl, tar], [0.054 + sh, 1.0 * fl, wood], [s.top, 0.9 * fl, wood], [s.top, 0.92 * fl, cap], [s.top + 0.004, 0.92 * fl, cap], [s.top + 0.004, 0.82 * fl, cap], [s.top, 0.82 * fl, woodD], [s.dk, 0.82 * fl, woodD]]; };
  const xAt = (s, y) => s.X + 0.34 * Math.max(y + 0.03, 0) * sm(0.7, 1, s.u) - 0.2 * Math.max(y, 0) * (1 - sm(0, 0.1, s.u));
  const ring = st.map(s => { const r = rows(s); return [1, -1].map(sg => r.map(([y, w, c]) => G.vert(xAt(s, y), y, sg * s.bw * w, c))); });
  const NR = rows(st[0]).length;
  for (let i = 0; i < st.length - 1; i++) for (let sg = 0; sg < 2; sg++) for (let k = 0; k < NR - 1; k++) { const a = ring[i][sg], b = ring[i + 1][sg]; G.quadI(a[k], b[k], b[k + 1], a[k + 1]); }
  // 갑판
  const dk = st.map(s => { const fl = 1 + 0.35 * sm(0.72, 1, s.u); return [G.vert(xAt(s, s.dk), s.dk, -s.bw * 0.82 * fl, deckC), G.vert(xAt(s, s.dk), s.dk, s.bw * 0.82 * fl, deckC)]; });
  for (let i = 0; i < st.length - 1; i++) { if (Math.abs(st[i].dk - st[i + 1].dk) > 0.005) { const a = st[i], b = st[i + 1], fl = 1 + 0.35 * sm(0.72, 1, a.u), w = a.bw * 0.82 * fl, x = xAt(a, a.dk); G.quad([x, a.dk, -w], [x, a.dk, w], [x, b.dk, w], [x, b.dk, -w], wood); } else G.quadI(dk[i][0], dk[i][1], dk[i + 1][1], dk[i + 1][0]); }
  // 고물 판: 창, 금 장식, 등불
  { const s = st[0], r = rows(s); for (let k = 0; k < NR - 5; k++) { const y0 = r[k][0], y1 = r[k + 1][0]; if (y0 === y1) continue; const c = y0 > 0.05 ? wood : r[k + 1][2];
      G.quad([xAt(s, y0), y0, -s.bw * r[k][1]], [xAt(s, y0), y0, s.bw * r[k][1]], [xAt(s, y1), y1, s.bw * r[k + 1][1]], [xAt(s, y1), y1, -s.bw * r[k + 1][1]], c); }
    const zx = y => xAt(s, y) - 0.003;
    [0.078, 0.128].forEach((y, row) => { const n = row ? 5 : 4; for (let k = 0; k < n; k++) { const z = (k - (n - 1) / 2) * 0.021; G.box(zx(y + 0.01), y, z, 0.004, 0.022, 0.014, win); G.box(zx(y + 0.01) + 0.001, y - 0.003, z, 0.004, 0.003, 0.018, goldG); G.box(zx(y + 0.022) + 0.001, y + 0.022, z, 0.004, 0.003, 0.018, goldG); } });
    [0.066, 0.112, 0.162].forEach(y => G.box(zx(y), y, 0, 0.007, 0.005, s.bw * 1.86, goldG));
    G.box(zx(0.185) - 0.004, s.top + 0.002, 0, 0.012, 0.004, s.bw * 1.7, cap);
    [-0.045, 0, 0.045].forEach(z => { const y = s.top + 0.004, x = zx(0.19) - 0.012; G.cyl([x, y, z], [x, y + 0.022, z], 0.0018, 0.0018, iron, 5); G.ball([x, y + 0.03, z], 0.0085, lamp, 1.25); G.box(x, y + 0.04, z, 0.012, 0.003, 0.012, iron); });
    G.box(s.X - 0.006, -0.055, 0, 0.026, 0.09, 0.006, woodD); // 키
  }
  // 대포 구멍과 포신, 난간, 닻
  for (let k = 0; k < 7; k++) [1, -1].forEach(sg => { const x = -0.165 + k * 0.058, u = uOf(x), z = sg * halfB(u) * 1.03, y = 0.026 + sheer(u);
    G.box(x, y, z, 0.017, 0.016, 0.004, iron); G.box(x, y + 0.017, z + sg * 0.004, 0.019, 0.003, 0.012, band); G.cyl([x, y + 0.008, z - sg * 0.004], [x, y + 0.008, z + sg * 0.016], 0.0036, 0.0031, iron, 6); });
  const railing = (x0, x1, n, inset) => { for (let k = 0; k <= n; k++) [1, -1].forEach(sg => { const x = x0 + (x1 - x0) * k / n, y = railY(x), z = sg * (sideZ(x) - (inset || 0)); G.cyl([x, y, z], [x, y + 0.02, z], 0.0016, 0.0016, wood, 4);
    if (k < n) { const xb = x0 + (x1 - x0) * (k + 1) / n; G.cyl([x, y + 0.02, z], [xb, railY(xb) + 0.02, sg * (sideZ(xb) - (inset || 0))], 0.0019, 0.0019, cap, 4); } }); };
  railing(-0.262, -0.105, 9); railing(0.17, 0.262, 6);
  const cross = (x, y, hw) => { G.cyl([x, y + 0.02, -hw], [x, y + 0.02, hw], 0.0019, 0.0019, cap, 4); for (let k = 0; k <= 6; k++) { const z = -hw + 2 * hw * k / 6; if (Math.abs(z) < 0.012) continue; G.cyl([x, y, z], [x, y + 0.02, z], 0.0015, 0.0015, wood, 4); } };
  cross(-0.091, deckY(-0.1), sideZ(-0.09)); cross(-0.193, deckY(-0.2), sideZ(-0.195)); cross(0.163, deckY(0.17), sideZ(0.163));
  // 층계
  const stairs = (x0, y0, x1, y1, z) => { for (let k = 0; k < 5; k++) { const f = (k + 0.5) / 5; G.box(x0 + (x1 - x0) * f, y0 + (y1 - y0) * f - 0.003, z, Math.abs(x1 - x0) / 5 + 0.002, 0.004, 0.022, wood); } };
  [1, -1].forEach(sg => { stairs(-0.062, deckY(-0.05), -0.092, deckY(-0.1), sg * 0.045); stairs(0.135, deckY(0.13), 0.163, deckY(0.17), sg * 0.04); stairs(-0.165, deckY(-0.16), -0.193, deckY(-0.2), sg * 0.04); });
  // 선실 문, 화물 덮개, 고패, 타륜
  G.box(-0.0915, deckY(-0.08), 0, 0.004, 0.034, 0.02, cap); G.box(0.1615, deckY(0.15), 0, 0.004, 0.026, 0.018, cap);
  { const y = deckY(0.06); G.box(0.065, y, 0, 0.062, 0.007, 0.046, cap); for (let k = 0; k < 5; k++) G.box(0.04 + k * 0.0125, y + 0.007, 0, 0.004, 0.002, 0.04, woodD); for (let k = 0; k < 4; k++) G.box(0.065, y + 0.007, -0.015 + k * 0.01, 0.056, 0.002, 0.003, woodD); }
  { const y = deckY(-0.045); G.cyl([-0.045, y, 0], [-0.045, y + 0.016, 0], 0.009, 0.006, wood, 8); G.cyl([-0.045, y + 0.016, 0], [-0.045, y + 0.02, 0], 0.011, 0.011, cap, 8); }
  { const x = -0.118, y = deckY(x); G.box(x, y, 0, 0.008, 0.016, 0.01, cap); const m = new THREE.Matrix4().makeRotationZ(Math.PI / 2 * 0).multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2)); m.setPosition(x - 0.006, y + 0.022, 0); G.add(new THREE.TorusGeometry(0.012, 0.0017, 5, 14), m, gold);
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 4; G.cyl([x - 0.006, y + 0.022 - Math.sin(a) * 0.016, -Math.cos(a) * 0.016], [x - 0.006, y + 0.022 + Math.sin(a) * 0.016, Math.cos(a) * 0.016], 0.001, 0.001, wood, 4); } }
  // 뱃머리: 앞으로 뻗은 돛대, 금빛 장식
  G.cyl([0.2, 0.118, 0], [0.5, 0.232, 0], 0.0075, 0.0038, woodD, 7);
  G.cyl([0.265, 0.07, 0], [0.33, 0.135, 0], 0.006, 0.003, cap, 5); G.ball([0.345, 0.128, 0], 0.011, goldG, 1.5); G.box(0.315, 0.108, 0, 0.03, 0.01, 0.01, goldG);
  [1, -1].forEach(sg => { G.cyl([0.262, 0.105, sg * 0.03], [0.34, 0.13, sg * 0.004], 0.0022, 0.0018, cap, 4); G.cyl([0.262, 0.075, sg * 0.022], [0.335, 0.115, sg * 0.004], 0.0022, 0.0018, gold, 4);
    const ax = 0.215, ay = 0.06 + sheer(uOf(0.215)); G.box(ax, ay, sg * (halfB(uOf(ax)) * 1.12 + 0.004), 0.006, 0.032, 0.004, iron); G.box(ax, ay, sg * (halfB(uOf(ax)) * 1.12 + 0.004), 0.026, 0.005, 0.005, iron); });
  // 돛대, 망루, 활대
  const mast = M => { const b = deckY(M.x) - 0.01; G.cyl([M.x, b, 0], [M.x - 0.004, M.plat + 0.03, 0], 0.0088, 0.0066, woodD, 8); G.cyl([M.x - 0.004, M.plat - 0.01, 0.006], [M.x - 0.012, M.top, 0], 0.0058, 0.0028, woodD, 7);
    G.cyl([M.x - 0.004, M.plat, 0], [M.x - 0.004, M.plat + 0.004, 0], 0.024, 0.027, cap, 10); G.cyl([M.x - 0.004, M.plat + 0.004, 0], [M.x - 0.004, M.plat + 0.02, 0], 0.028, 0.03, wood, 10);
    for (let k = 0; k < 3; k++) G.cyl([M.x - 0.001, b + 0.05 + k * 0.07, 0], [M.x - 0.001, b + 0.056 + k * 0.07, 0], 0.0095, 0.0095, iron, 8);
    G.ball([M.x - 0.012, M.top + 0.004, 0], 0.0045, goldG);
    M.sails.forEach(S => { const yd = yardPts(M, S.y1, S.w1); G.cyl(yd[0], yd[2], 0.0026, 0.0046, woodD, 6); G.cyl(yd[2], yd[1], 0.0046, 0.0026, woodD, 6); }); };
  RIG.masts.forEach(mast);
  // 뒤 돛대의 비낀 활대와 아래 활대, 고물 깃대
  G.cyl(RIG.gaff[0], RIG.gaff[1], 0.0036, 0.0022, woodD, 5); G.cyl(RIG.boom[0], RIG.boom[1], 0.004, 0.0026, woodD, 5);
  G.cyl(RIG.staff[0], RIG.staff[1], 0.0022, 0.0014, woodD, 5); G.ball(RIG.staff[1], 0.0035, goldG);
  void white;
  return G.build();
}

// 활대 양 끝과 가운데 (바람을 비스듬히 받도록 돛대를 축으로 조금 돌린다)
const BRACE = 0.17;
function yardPts(M, y, w) { const x = M.x + 0.012 - 0.008 * (y - 0.1) / 0.5, c = Math.cos(BRACE), s = Math.sin(BRACE), hw = w / 2 + 0.014; return [[x + s * -hw, y, c * -hw], [x + s * hw, y, c * hw], [x, y, 0]]; }
const RIG = {
  masts: [
    { x: 0.172, top: 0.66, plat: 0.3, sails: [{ y1: 0.285, y0: 0.135, w1: 0.27, w0: 0.27, b: 0.062, tier: 1 }, { y1: 0.455, y0: 0.3, w1: 0.2, w0: 0.262, b: 0.05, tier: 0 }, { y1: 0.585, y0: 0.468, w1: 0.14, w0: 0.19, b: 0.034, tier: 1 }] },
    { x: 0.0, top: 0.76, plat: 0.335, sails: [{ y1: 0.32, y0: 0.115, w1: 0.31, w0: 0.31, b: 0.07, tier: 1 }, { y1: 0.52, y0: 0.336, w1: 0.23, w0: 0.3, b: 0.056, tier: 0 }, { y1: 0.675, y0: 0.534, w1: 0.16, w0: 0.22, b: 0.038, tier: 1 }] },
    { x: -0.15, top: 0.56, plat: 0.31, sails: [{ y1: 0.46, y0: 0.325, w1: 0.155, w0: 0.21, b: 0.04, tier: 0 }] },
  ],
  gaff: [[-0.156, 0.3, 0], [-0.3, 0.4, 0.01]], boom: [[-0.156, 0.2, 0], [-0.325, 0.212, 0.012]], staff: [[-0.292, 0.17, 0], [-0.318, 0.285, 0]],
};

let sailGeo = null;
function sailGeometry() {
  if (sailGeo) return sailGeo;
  const A = { position: [], c0: [], c1: [], c2: [], c3: [], ab: [], par: [] }, idx = [];
  const patch = (c0, c1, c2, c3, bulge, tier, flut, flag, na, nb) => {
    na = na || 12; nb = nb || 9; const base = A.ab.length / 2;
    if (!flag) { // 부푸는 쪽을 +X(돛) 또는 +Z(세로돛)로 맞춘다
      const e1 = [c1[0] - c0[0], c1[1] - c0[1], c1[2] - c0[2]], e2 = [c3[0] - c0[0] + c2[0] - c1[0], c3[1] - c0[1] + c2[1] - c1[1], c3[2] - c0[2] + c2[2] - c1[2]];
      const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
      if ((Math.abs(n[0]) > Math.abs(n[2]) ? n[0] : n[2]) < 0) bulge = -bulge;
    }
    for (let j = 0; j <= nb; j++) for (let i = 0; i <= na; i++) { A.position.push(c0[0], c0[1], c0[2]); A.c0.push(...c0); A.c1.push(...c1); A.c2.push(...c2); A.c3.push(...c3); A.ab.push(i / na, j / nb); A.par.push(bulge, tier, flut, flag ? 1 : 0); }
    for (let j = 0; j < nb; j++) for (let i = 0; i < na; i++) { const a = base + j * (na + 1) + i; idx.push(a, a + 1, a + na + 2, a, a + na + 2, a + na + 1); }
  };
  RIG.masts.forEach(M => M.sails.forEach(S => { const t = yardPts(M, S.y1, S.w1 - 0.028), b = yardPts(M, S.y0, S.w0 - 0.028); patch(t[0], t[1], b[1], b[0], S.b, S.tier, 0.0035, false); }));
  patch(RIG.gaff[0], RIG.gaff[1], [RIG.boom[1][0], RIG.boom[1][1] + 0.004, RIG.boom[1][2]], [RIG.boom[0][0], RIG.boom[0][1] + 0.004, 0], 0.03, 0, 0.003, false, 9, 8);
  patch([0.497, 0.232, 0], [0.166, 0.62, 0], [0.2, 0.185, 0.02], [0.2, 0.185, 0.02], 0.045, 0, 0.004, false, 9, 8);
  patch([0.415, 0.2, 0], [0.168, 0.47, 0], [0.195, 0.165, 0.016], [0.195, 0.165, 0.016], 0.036, 1, 0.004, false, 9, 8);
  // 깃발: 돛대 꼭대기의 긴 띠 깃발 셋, 고물의 큰 깃발
  RIG.masts.forEach((M, k) => { const x = M.x - 0.012, y = M.top + 0.006, L = k === 1 ? 0.13 : 0.085; patch([x, y + 0.016, 0], [x + L, y + 0.01, 0.004], [x + L, y + 0.004, 0.004], [x, y - 0.004, 0], 0, 0, 0.012, true, 10, 2); });
  { const a = RIG.staff[1], d = [RIG.staff[0][0] - a[0], RIG.staff[0][1] - a[1]]; const p = f => [a[0] + d[0] * f, a[1] + d[1] * f, 0]; const q = f => { const o = p(f); return [o[0] + 0.105, o[1] - 0.012, 0.006]; };
    patch(p(0.02), q(0.02), q(0.58), p(0.58), 0, 0, 0.014, true, 10, 5); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(A.position, 3));
  ['c0', 'c1', 'c2', 'c3'].forEach(k => g.setAttribute(k, new THREE.Float32BufferAttribute(A[k], 3)));
  g.setAttribute('ab', new THREE.Float32BufferAttribute(A.ab, 2)); g.setAttribute('par', new THREE.Float32BufferAttribute(A.par, 4));
  g.setIndex(idx); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0.1, 0.35, 0), 0.6);
  return (sailGeo = g);
}

let rigGeo = null;
function rigGeometry() {
  if (rigGeo) return rigGeo;
  const L = new Lines(), rope = lin([0.16, 0.12, 0.08]), tarred = lin([0.07, 0.055, 0.045]), pale = lin([0.5, 0.42, 0.3]);
  const mix = (a, b, f) => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
  RIG.masts.forEach((M, mi) => {
    // 줄사다리(옆 버팀줄 + 가로줄)
    [1, -1].forEach(sg => { const offs = [-0.052, -0.036, -0.02, -0.004], sh = offs.map(o => { const x = M.x + o; return [[x, railY(x) - 0.004, sg * sideZ(x) * 1.08], [M.x - 0.004 + o * 0.25, M.plat, sg * 0.02]]; });
      sh.forEach(s => L.seg(s[0], s[1], tarred));
      for (let k = 1; k < 11; k++) { const f = k / 11; for (let j = 0; j < sh.length - 1; j++) L.seg(mix(sh[j][0], sh[j][1], f), mix(sh[j + 1][0], sh[j + 1][1], f), rope); }
      // 위 돛대 버팀줄과 뒤 버팀줄
      const hi = M.sails[M.sails.length - 1].y1 + 0.01; [-0.014, 0.004].forEach(o => L.seg([M.x - 0.004 + o, M.plat + 0.018, sg * 0.027], [M.x - 0.01, hi, sg * 0.003], tarred));
      for (let k = 1; k < 6; k++) { const f = k / 6; L.seg(mix([M.x - 0.018, M.plat + 0.018, sg * 0.027], [M.x - 0.01, hi, sg * 0.003], f), mix([M.x, M.plat + 0.018, sg * 0.027], [M.x - 0.01, hi, sg * 0.003], f), rope); }
      const bx = M.x - 0.1; L.seg([M.x - 0.011, M.top - 0.02, 0], [bx, railY(Math.max(-0.26, bx)), sg * sideZ(Math.max(-0.26, bx)) * 1.05], tarred);
      // 활대 끝에서 돛대로 올라가는 줄, 뒤로 당기는 줄, 돛 아래 귀를 당기는 줄
      M.sails.forEach((S, si) => { const yd = yardPts(M, S.y1, S.w1), e = sg > 0 ? yd[1] : yd[0]; L.seg(e, [M.x - 0.006, S.y1 + (S.y1 - S.y0) * 0.42, 0], rope);
        const aft = RIG.masts[mi + 1]; if (aft) L.seg(e, [aft.x - 0.005, Math.min(aft.top - 0.03, S.y1 - 0.02), 0], pale); else L.seg(e, [-0.285, railY(-0.262) + 0.02, sg * 0.05], pale);
        if (si === 0) { const ft = yardPts(M, S.y0, S.w0 - 0.028), c = sg > 0 ? ft[1] : ft[0], ax = Math.max(-0.25, M.x - 0.11); L.seg([c[0] + 0.03, c[1], c[2]], [ax, railY(ax), sg * sideZ(ax)], pale); } });
    });
  });
  // 돛대 사이를 잇는 줄
  const m = RIG.masts, head = M => [M.x - 0.012, M.top - 0.01, 0];
  L.seg(head(m[0]), [0.5, 0.232, 0], tarred); L.seg([m[0].x - 0.006, 0.47, 0], [0.415, 0.2, 0], tarred); L.seg([m[0].x - 0.004, m[0].plat + 0.01, 0], [0.33, 0.168, 0], tarred);
  L.seg(head(m[1]), [m[0].x - 0.008, m[0].plat + 0.19, 0], tarred); L.seg([m[1].x - 0.004, m[1].plat + 0.01, 0], [m[0].x, deckY(m[0].x) + 0.03, 0], tarred);
  L.seg(head(m[2]), [m[1].x - 0.008, m[1].plat + 0.1, 0], tarred); L.seg([m[2].x - 0.004, m[2].plat, 0], [m[1].x, deckY(m[1].x) + 0.05, 0], tarred);
  L.seg(RIG.gaff[1], head(m[2]), rope); L.seg(RIG.gaff[1], [-0.29, railY(-0.262) + 0.02, 0.03], pale); L.seg(RIG.boom[1], [-0.285, railY(-0.262) + 0.02, 0], pale);
  [1, -1].forEach(sg => { L.seg([0.5, 0.232, 0], [0.262, 0.03, sg * 0.03], tarred); L.seg([0.4, 0.194, 0], [0.262, 0.05, sg * 0.032], tarred); });
  L.seg([0.5, 0.232, 0], [0.275, 0.0, 0], tarred);
  return (rigGeo = L.build());
}

// Kenney 소품(대포·통·궤짝)을 갑판에 올린다
let propGeo = null;
function propGeometry(K) {
  if (propGeo !== null) return propGeo;
  const parts = [], put = (name, x, z, s, ry, yOff) => { const g0 = K.geo[name]; if (!g0) return; const g = g0.clone(); g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, deckY(x) + (yOff || 0), z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry || 0), new THREE.Vector3(s, s, s))); parts.push(g); };
  [-0.06, -0.015, 0.03, 0.105].forEach(x => { put('cannon', x, 0.043, 0.017, 0); put('cannon', x, -0.043, 0.017, Math.PI); });
  put('cannon', -0.15, 0.048, 0.015, 0); put('cannon', -0.15, -0.048, 0.015, Math.PI); put('cannon', 0.215, 0.03, 0.014, 0.35); put('cannon', 0.215, -0.03, 0.014, Math.PI - 0.35);
  put('barrel', -0.075, 0.02, 0.014, 0.4); put('barrel', -0.076, -0.004, 0.014, 1.2); put('barrel', 0.128, -0.024, 0.013, 2.0); put('crate', 0.127, 0.02, 0.015, 0.3); put('crate', -0.235, 0.03, 0.014, 0.2); put('barrel', -0.238, -0.032, 0.012, 0.0); put('chest', -0.215, 0.0, 0.016, Math.PI / 2);
  propGeo = parts.length ? mergeGeometries(parts) : false;
  return propGeo;
}

const hullCache = new Map();
let rigMat = null;
// opt: { hull:[r,g,b], sail:[r,g,b], flag:[r,g,b] } (화면 색 0~1)
export function buildShip(K, opt) {
  const key = opt.hull.map(v => v.toFixed(3)).join(',');
  if (!hullCache.has(key)) hullCache.set(key, hullGeometry(opt.hull));
  const group = new THREE.Group();
  const hullMat = objMaterial({ plank: true, shin: 0.1 });
  const hull = new THREE.Mesh(hullCache.get(key), hullMat); hull.frustumCulled = false; group.add(hull);
  const sMat = sailMaterial(); sMat.uniforms.uSailCol.value.fromArray(lin(opt.sail)); sMat.uniforms.uFlagCol.value.fromArray(lin(opt.flag || opt.hull)); sMat.uniforms.uPh.value = Math.random() * 6;
  const sails = new THREE.Mesh(sailGeometry(), sMat); sails.frustumCulled = false; group.add(sails);
  if (!rigMat) rigMat = objMaterial({});
  const rig = new THREE.LineSegments(rigGeometry(), rigMat); rig.frustumCulled = false; group.add(rig);
  const pg = propGeometry(K); if (pg && K.propMat) { const pr = new THREE.Mesh(pg, K.propMat); pr.frustumCulled = false; group.add(pr); }
  // 고물 등불의 빛무리
  const glows = []; if (K.glowTex) [-0.045, 0, 0.045].forEach(z => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: K.glowTex, color: 0xffb060, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); sp.position.set(-0.323, 0.234, z); sp.scale.setScalar(0.09); group.add(sp); glows.push(sp); });
  group.rotation.order = 'YZX';
  return { group, sailMat: sMat, glows, open: opt.open == null ? 1 : opt.open, body: { y: 0, p: 0, r: 0, vy: 0, vp: 0, vr: 0, init: false } };
}
export const SHIP = { deckY, railY, RIG };
