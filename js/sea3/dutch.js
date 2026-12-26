// 내려받은 범선 모형(Poly Haven "Dutch Ship Medium", CC0)을 게임 크기로 맞추고,
// 고정돼 있던 돛을 조각별로 나눠 접고 펴고 바람에 떨리게 만든다.
import * as THREE from '../../vendor/three/build/three.module.js';
import { objMaterial, clothMaterial, sailMaterial } from './shaders.js';
import { lin } from './geo.js';

export const DUTCH = { len: 0.72, flip: false, sink: 0.0 }; // 길이(해도 칸), 앞뒤 뒤집기, 물에 잠기는 깊이 보정

async function loadLite(loader, base, m, len) { // 가벼운 모형(선체·삭구만 줄인 것): 먼 배·적선에 쓴다
  const gl = await loader.loadAsync(base + 'dutch_ship_medium_lite/dutch_ship_medium.gltf'); gl.scene.updateMatrixWorld(true); const part = {};
  gl.scene.traverse(o => { if (o.isMesh) { const g = o.geometry.clone(); g.applyMatrix4(o.matrixWorld); part[/hull/.test(o.name) ? 'hull' : /sail/.test(o.name) ? 'sail' : 'rig'] = g; } });
  if (!part.hull || !part.rig) throw new Error('lite parts'); ['hull', 'rig'].forEach(k => { part[k].applyMatrix4(m); part[k].computeBoundingBox(); part[k].computeBoundingSphere(); }); return { hull: part.hull, rig: part.rig };
}
export async function loadDutch(loader, base) {
  const dir = base + 'dutch_ship_medium/';
  const tl = new THREE.TextureLoader(), tex = async (name, srgb) => { const t = await tl.loadAsync(dir + 'textures/dutch_ship_medium_' + name + '_1k.jpg'); t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 4; return t; };
  const [gl, hullT, hullA, rigT, sailT] = await Promise.all([loader.loadAsync(dir + 'dutch_ship_medium.gltf'), tex('hull_diff', true), tex('hull_arm', false), tex('rigging_diff', true), tex('sails_diff', true)]);
  gl.scene.updateMatrixWorld(true);
  const part = {}; gl.scene.traverse(o => { if (o.isMesh) { const g = o.geometry.clone(); g.applyMatrix4(o.matrixWorld); part[/hull/.test(o.name) ? 'hull' : /sail/.test(o.name) ? 'sail' : 'rig'] = g; } });
  if (!part.hull || !part.sail || !part.rig) throw new Error('dutch ship parts');
  // 크기·방향 맞추기: 선체 길이 = DUTCH.len, 뱃머리 +X, y = 0이 물에 잠기는 선
  part.hull.computeBoundingBox(); const bb = part.hull.boundingBox, s = DUTCH.len / (bb.max.x - bb.min.x), cx = (bb.max.x + bb.min.x) / 2;
  const m = new THREE.Matrix4().makeScale(s, s, s).multiply(new THREE.Matrix4().makeTranslation(-cx, -DUTCH.sink, 0)); if (DUTCH.flip) m.premultiply(new THREE.Matrix4().makeRotationY(Math.PI));
  ['hull', 'sail', 'rig'].forEach(k => { part[k].applyMatrix4(m); part[k].computeBoundingBox(); part[k].computeBoundingSphere(); });
  part.sail = splitSails(part.sail, DUTCH.len / 0.6);
  let lite = null; try { lite = await loadLite(loader, base, m, DUTCH.len); } catch (e) { console.warn('Sea3D: 가벼운 범선 모형 없음', e); }
  return { flags: flagGeometry(DUTCH.len / 0.6), k: DUTCH.len / 0.6, geo: part, lite, tex: { hull: hullT, hullAo: hullA, rig: rigT, sail: sailT }, scale: s };
}

// 돛 한 장 한 장을 찾아(이어진 면끼리 묶기) 꼭짓점마다 "말려 올라갈 자리"를 적어 둔다
function splitSails(g, k) {
  const pos = g.attributes.position, n = pos.count, par = new Int32Array(n).map((_, i) => i);
  const find = a => { while (par[a] !== a) { par[a] = par[par[a]]; a = par[a]; } return a; }, uni = (a, b) => { a = find(a); b = find(b); if (a !== b) par[a] = b; };
  const key = new Map(); for (let i = 0; i < n; i++) { const k = Math.round(pos.getX(i) * 4000) + ',' + Math.round(pos.getY(i) * 4000) + ',' + Math.round(pos.getZ(i) * 4000); if (key.has(k)) uni(i, key.get(k)); else key.set(k, i); }
  const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { uni(ix[i], ix[i + 1]); uni(ix[i], ix[i + 2]); }
  const comp = new Map(); for (let i = 0; i < n; i++) { const r = find(i); if (!comp.has(r)) comp.set(r, []); comp.get(r).push(i); }
  const top = new Float32Array(n * 3), info = new Float32Array(n * 4), list = [];
  comp.forEach(ids => { let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9; ids.forEach(i => { const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); z0 = Math.min(z0, z); z1 = Math.max(z1, z); });
    list.push({ ids, x0, x1, y0, y1, z0, z1, fore: (x1 - x0) > (z1 - z0) * 1.3 }); });
  const sq = list.filter(c => !c.fore).sort((a, b) => a.y0 - b.y0);
  list.forEach((c, ci) => {
    // 긴 쪽으로 칸을 나눠 칸마다 가장 높은 곳(활대)을 찾는다
    const B = 10, lo = c.fore ? c.x0 : c.z0, span = Math.max(1e-6, (c.fore ? c.x1 - c.x0 : c.z1 - c.z0)), ty = new Float32Array(B).fill(-1e9), tx = new Float32Array(B), cnt = new Float32Array(B);
    const bin = i => Math.min(B - 1, Math.floor(((c.fore ? pos.getX(i) : pos.getZ(i)) - lo) / span * B));
    c.ids.forEach(i => { const b = bin(i); ty[b] = Math.max(ty[b], pos.getY(i)); });
    c.ids.forEach(i => { const b = bin(i); if (pos.getY(i) > ty[b] - (c.y1 - c.y0) * 0.08) { tx[b] += c.fore ? pos.getZ(i) : pos.getX(i); cnt[b]++; } });
    for (let b = 0; b < B; b++) { if (ty[b] < -1e8) ty[b] = c.y1; tx[b] = cnt[b] ? tx[b] / cnt[b] : (c.fore ? (c.z0 + c.z1) / 2 : (c.x0 + c.x1) / 2); }
    const samp = (arr, i) => { const f = Math.max(0, Math.min(B - 1.001, ((c.fore ? pos.getX(i) : pos.getZ(i)) - lo) / span * B - 0.5)), a = Math.floor(f); return arr[a] + (arr[a + 1] - arr[a]) * (f - a); };
    // 단: 맨 아래 가로돛(큰 돛)은 나중에(1), 나머지는 먼저(0) 펴진다
    const tier = (c.y1 - c.y0) > 0.05 * k ? 1 : 0; void sq;
    c.ids.forEach(i => { const yT = samp(ty, i), o = samp(tx, i), y = pos.getY(i);
      top[i * 3] = c.fore ? pos.getX(i) : o; top[i * 3 + 1] = yT; top[i * 3 + 2] = c.fore ? o : pos.getZ(i);
      info[i * 4] = Math.max(0, Math.min(1, (yT - y) / Math.max(1e-6, c.y1 - c.y0))); info[i * 4 + 1] = tier; info[i * 4 + 2] = ci * 1.7; info[i * 4 + 3] = c.fore ? 1 : 0; });
  });
  // 더 얹는 돛: 위 가로돛 둘과 뱃머리 삼각돛 (원래 모형은 위 돛이 말려 있다)
  const P = { position: Array.from(pos.array), normal: Array.from(g.attributes.normal.array), uv: Array.from(g.attributes.uv.array), aTop: Array.from(top), aInfo: Array.from(info) }, idx = Array.from(ix);
  const patch = (c0, c1, c2, c3, bd, bulge, tier, fore, uvr, ph) => {
    const na = 12, nb = 9, base = P.position.length / 3, sub = new THREE.BufferGeometry(), sp = [], si = [];
    for (let j = 0; j <= nb; j++) for (let i = 0; i <= na; i++) { const a = i / na, b = j / nb, q = n2 => [0, 1, 2].map(m => (c0[m] + (c1[m] - c0[m]) * a) * (1 - b) + (c3[m] + (c2[m] - c3[m]) * a) * b + bd[m] * n2);
      const belly = bulge * Math.pow(Math.sin(Math.PI * a), 0.8) * (0.3 + 0.7 * Math.sin(Math.PI * (0.08 + 0.74 * b))), p = q(belly); p[1] += bulge * 0.25 * Math.sin(Math.PI * a) * b * (fore ? 0 : 1);
      sp.push(p[0] * k, p[1] * k, p[2] * k); P.uv.push(uvr[0] + (uvr[2] - uvr[0]) * a, uvr[1] + (uvr[3] - uvr[1]) * b);
      P.aTop.push((c0[0] + (c1[0] - c0[0]) * a) * k, (c0[1] + (c1[1] - c0[1]) * a) * k, (c0[2] + (c1[2] - c0[2]) * a) * k); P.aInfo.push(b, tier, ph, fore ? 1 : 0); }
    for (let j = 0; j < nb; j++) for (let i = 0; i < na; i++) { const a = j * (na + 1) + i; si.push(a, a + 1, a + na + 2, a, a + na + 2, a + na + 1); }
    sub.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); sub.setIndex(si); sub.computeVertexNormals();
    P.position.push(...sp); P.normal.push(...sub.attributes.normal.array); si.forEach(v => idx.push(base + v)); sub.dispose();
  };
  const cloth = [0.04, 0.55, 0.3, 0.93];
  patch([-0.034, 0.432, -0.058], [-0.034, 0.432, 0.058], [-0.026, 0.25, 0.082], [-0.026, 0.25, -0.082], [1, 0, 0], 0.042, 0, false, cloth, 11);   // 큰 돛대 위 돛
  patch([0.176, 0.412, -0.06], [0.176, 0.412, 0.06], [0.182, 0.226, 0.074], [0.182, 0.226, -0.074], [1, 0, 0], 0.04, 0, false, [0.36, 0.6, 0.84, 0.76], 13); // 앞 돛대 위 돛
  patch([0.35, 0.166, 0], [0.168, 0.5, 0], [0.2, 0.2, 0.012], [0.2, 0.2, 0.012], [0, 0, 1], 0.03, 0, true, [0.05, 0.05, 0.38, 0.24], 17);            // 뱃머리 삼각돛
  patch([0.3, 0.152, 0], [0.17, 0.4, 0], [0.2, 0.17, -0.01], [0.2, 0.17, -0.01], [0, 0, 1], 0.024, 1, true, [0.5, 0.05, 0.9, 0.3], 19);
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(P.position, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(P.normal, 3)); out.setAttribute('uv', new THREE.Float32BufferAttribute(P.uv, 2));
  out.setAttribute('aTop', new THREE.Float32BufferAttribute(P.aTop, 3)); out.setAttribute('aInfo', new THREE.Float32BufferAttribute(P.aInfo, 4)); out.setIndex(idx);
  out.userData.sails = list.map(c => ({ fore: c.fore, x: [c.x0, c.x1], y: [c.y0, c.y1], z: [c.z0, c.z1], n: c.ids.length }));
  return out;
}

// 깃발: 돛대 꼭대기의 긴 띠 깃발 둘과 고물의 큰 깃발 (배마다 색이 다르다)
function flagGeometry(k) {
  const A = { position: [], c0: [], c1: [], c2: [], c3: [], ab: [], par: [] }, idx = [];
  const patch = (c0, c1, c2, c3, flut, na, nb) => { const base = A.ab.length / 2; [c0, c1, c2, c3].forEach(c => { for (let m = 0; m < 3; m++) c[m] *= k; });
    for (let j = 0; j <= nb; j++) for (let i = 0; i <= na; i++) { A.position.push(...c0); A.c0.push(...c0); A.c1.push(...c1); A.c2.push(...c2); A.c3.push(...c3); A.ab.push(i / na, j / nb); A.par.push(0, 0, flut * k, 1); }
    for (let j = 0; j < nb; j++) for (let i = 0; i < na; i++) { const a = base + j * (na + 1) + i; idx.push(a, a + 1, a + na + 2, a, a + na + 2, a + na + 1); } };
  patch([-0.058, 0.64, 0], [0.08, 0.632, 0.004], [0.08, 0.626, 0.004], [-0.058, 0.618, 0], 0.012, 12, 2);
  patch([0.162, 0.57, 0], [0.26, 0.563, 0.004], [0.26, 0.558, 0.004], [0.162, 0.552, 0], 0.011, 10, 2);
  patch([-0.312, 0.285, 0], [-0.256, 0.28, 0.004], [-0.256, 0.243, 0.004], [-0.312, 0.248, 0], 0.008, 8, 4);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(A.position, 3));
  ['c0', 'c1', 'c2', 'c3'].forEach(n => g.setAttribute(n, new THREE.Float32BufferAttribute(A[n], 3)));
  g.setAttribute('ab', new THREE.Float32BufferAttribute(A.ab, 2)); g.setAttribute('par', new THREE.Float32BufferAttribute(A.par, 4)); g.setIndex(idx);
  // 깃대
  const sp = [-0.312, 0.16, 0, -0.312, 0.288, 0, -0.058, 0.6, 0, -0.058, 0.642, 0, 0.162, 0.54, 0, 0.162, 0.572, 0].map(v => v * k), lg = new THREE.BufferGeometry();
  lg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); lg.setAttribute('normal', new THREE.Float32BufferAttribute(sp.map((v, i) => i % 3 === 1 ? 1 : 0), 3)); lg.setAttribute('aCol', new THREE.Float32BufferAttribute(new Array(6 * 4).fill(0).map((v, i) => i % 4 === 3 ? 0 : 0.03), 4));
  return { cloth: g, staff: lg };
}

let staffMat = null;
// opt: { hull:[r,g,b] 선체 빛깔(곱), sail:[r,g,b] 돛 색, glow: 등불 위치들 }
export function buildDutch(D, K, opt) {
  const group = new THREE.Group(), add = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; group.add(m); return m; };
  const hullMat = objMaterial({ map: D.tex.hull, ao: D.tex.hullAo, tint: opt.hull || [1, 1, 1], bright: 1.5, shin: opt.ink ? 0.05 : 0.08, ink: opt.ink || 0, rim: opt.rim || 1 });
  const src = opt.lite && D.lite ? D.lite : D.geo;
  add(src.hull, hullMat);
  const rigMat = objMaterial({ map: D.tex.rig, tint: opt.rig || [1, 1, 1], bright: 1.4, shin: 0.04 }); add(src.rig, rigMat);
  const sMat = clothMaterial(D.tex.sail); sMat.uniforms.uSailCol.value.fromArray(lin(opt.sail || [1, 1, 1])); sMat.uniforms.uPh.value = Math.random() * 6;
  add(D.geo.sail, sMat);
  const fMat = sailMaterial(); fMat.uniforms.uFlagCol.value.fromArray(lin(opt.flag || [0.8, 0.1, 0.1])); fMat.uniforms.uPh.value = Math.random() * 6; const flagMesh = add(D.flags.cloth, fMat);
  const staff = new THREE.LineSegments(D.flags.staff, staffMat || (staffMat = objMaterial({}))); staff.frustumCulled = false; group.add(staff);
  const glows = []; if (K.glowTex) [[-0.305 * D.k, 0.2 * D.k, 0]].forEach(p => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: K.glowTex, color: 0xffb060, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); sp.position.fromArray(p); sp.scale.setScalar(0.1); group.add(sp); glows.push(sp); });
  group.rotation.order = 'YZX';
  return { group, sailMat: sMat, hullMat, rigMat, flagMesh, staff, k: D.k, glows, body: { y: 0, p: 0, r: 0, vy: 0, vp: 0, vr: 0, init: false } };
}
