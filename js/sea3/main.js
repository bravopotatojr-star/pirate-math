// three.js로 그리는 3D 항해 화면. js/sea3d.js가 불러와 Sea3D의 scene/render/wave를 맡긴다.
// 좌표: 해도의 (x, y) → 3D의 (x, 높이, −y). 단위는 해도 1칸.
import * as THREE from '../../vendor/three/build/three.module.js';
import { GLTFLoader } from '../../vendor/three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries, mergeVertices } from '../../vendor/three/examples/jsm/utils/BufferGeometryUtils.js';
import { wave, waveY } from './waves.js';
import { U, skyMaterial, oceanMaterial, objMaterial, decalMaterial, noiseTexture } from './shaders.js';
import { BattleFx } from './fx.js';
import { ChaseCam, DECK } from './camera.js';
import { Geo, lin } from './geo.js';
import { buildShip } from './ship.js';
import { loadDutch, buildDutch } from './dutch.js';
import * as W from './world.js';
import { Rain, Lightning, FogBanks, SunRays } from './weather.js';

const MODELS = ['palm-bend', 'palm-straight', 'palm-detailed-bend', 'palm-detailed-straight', 'rocks-a', 'rocks-b', 'rocks-c', 'cannon', 'barrel', 'crate', 'chest', 'ship-wreck', 'grass-plant'];
const L3 = c => c.map(v => Math.pow(v, 2.2));
const nrm = v => { const l = Math.hypot(v[0], v[1], v[2]); return [v[0] / l, v[1] / l, v[2] / l]; };
// 하늘빛: 맑은 낮, 금빛 오후, 안개, 폭풍, 노을 (색은 화면 색으로 적고 선형으로 바꿔 쓴다)
const SKY = (o => { for (const k in o) { const s = o[k]; ['hor', 'zen', 'amb', 'deep', 'mid', 'sss', 'cl', 'cd'].forEach(n => { s[n] = L3(s[n]); }); s.sun = L3(s.sun).map(v => v * s.sunI); s.L = nrm(s.L); } return o; })({
  day:    { hor: [0.7, 0.87, 0.96], zen: [0.1, 0.38, 0.82], sun: [1.0, 0.96, 0.86], sunI: 1.9, amb: [0.62, 0.7, 0.8], deep: [0.0, 0.17, 0.36], mid: [0.0, 0.5, 0.56], sss: [0.1, 0.78, 0.66], cl: [1, 1, 1], cd: [0.66, 0.73, 0.84], cov: 0.5, dens: 0.022, L: [-0.5, 0.62, -0.6], spec: 1.0, expo: 1.0, lamp: 0.25, life: 1, ray: 0.3 },
  gold:   { hor: [1.0, 0.8, 0.52], zen: [0.2, 0.42, 0.74], sun: [1.0, 0.76, 0.42], sunI: 2.0, amb: [0.66, 0.56, 0.5], deep: [0.0, 0.14, 0.3], mid: [0.04, 0.42, 0.46], sss: [0.3, 0.7, 0.5], cl: [1.0, 0.88, 0.66], cd: [0.6, 0.5, 0.56], cov: 0.52, dens: 0.026, L: [-0.62, 0.34, -0.55], spec: 1.2, expo: 1.0, lamp: 0.45, life: 1, ray: 0.8 },
  fog:    { hor: [0.68, 0.73, 0.75], zen: [0.55, 0.61, 0.66], sun: [0.6, 0.6, 0.58], sunI: 0.5, amb: [0.66, 0.69, 0.71], deep: [0.04, 0.15, 0.2], mid: [0.13, 0.32, 0.35], sss: [0.15, 0.36, 0.36], cl: [0.75, 0.78, 0.8], cd: [0.62, 0.66, 0.69], cov: 0.98, dens: 0.52, L: [-0.3, 0.8, -0.4], spec: 0.12, expo: 1.0, lamp: 1.0, life: 0, ray: 0 },
  fog6b: {hor:[0.72,0.8,0.68],zen:[0.42,0.52,0.6],sun:[0.6,0.6,0.58],sunI:0.5,amb:[0.66,0.69,0.71],deep:[0.05,0.18,0.2],mid:[0.14,0.42,0.38],sss:[0.18,0.4,0.32],cl:[0.8,0.8,0.74],cd:[0.66,0.7,0.66],cov:0.98,dens:0.52,L:[-0.3,0.8,-0.4],spec:0.12,expo:1,lamp:1,life:0,ray:0},
  fog6c: {hor:[0.6,0.68,0.82],zen:[0.34,0.28,0.52],sun:[0.6,0.6,0.58],sunI:0.5,amb:[0.6,0.6,0.7],deep:[0.07,0.1,0.24],mid:[0.18,0.26,0.46],sss:[0.2,0.26,0.42],cl:[0.72,0.62,0.82],cd:[0.52,0.48,0.64],cov:0.98,dens:0.52,L:[-0.3,0.8,-0.4],spec:0.12,expo:1,lamp:1,life:0,ray:0},
  fog6g: {hor:[0.5,0.72,0.66],zen:[0.2,0.24,0.4],sun:[0.6,0.6,0.58],sunI:0.5,amb:[0.5,0.58,0.58],deep:[0.03,0.12,0.16],mid:[0.07,0.3,0.3],sss:[0.1,0.34,0.3],cl:[0.5,0.56,0.62],cd:[0.36,0.44,0.48],cov:0.98,dens:0.52,L:[-0.3,0.8,-0.4],spec:0.12,expo:0.92,lamp:1,life:0,ray:0},
  fog6d: {hor:[0.7,0.62,0.66],zen:[0.36,0.34,0.56],sun:[0.8,0.6,0.42],sunI:0.5,amb:[0.72,0.62,0.6],deep:[0.05,0.12,0.24],mid:[0.12,0.3,0.42],sss:[0.2,0.32,0.38],cl:[0.9,0.74,0.72],cd:[0.56,0.5,0.6],cov:0.98,dens:0.52,L:[-0.3,0.8,-0.4],spec:0.12,expo:1,lamp:1,life:0,ray:0},
  fog6:   { hor: [0.62, 0.78, 0.76], zen: [0.44, 0.4, 0.62], sun: [0.6, 0.6, 0.58], sunI: 0.5, amb: [0.66, 0.69, 0.71], deep: [0.05, 0.16, 0.24], mid: [0.12, 0.38, 0.4], sss: [0.15, 0.36, 0.36], cl: [0.74, 0.7, 0.86], cd: [0.62, 0.66, 0.69], cov: 0.98, dens: 0.52, L: [-0.3, 0.8, -0.4], spec: 0.12, expo: 1.0, lamp: 1.0, life: 0, ray: 0 },
  storm:  { hor: [0.36, 0.27, 0.28], zen: [0.06, 0.07, 0.11], sun: [1.0, 0.52, 0.32], sunI: 0.8, amb: [0.42, 0.44, 0.52], deep: [0.012, 0.065, 0.11], mid: [0.04, 0.21, 0.26], sss: [0.12, 0.4, 0.4], cl: [0.6, 0.33, 0.27], cd: [0.055, 0.065, 0.095], cov: 0.92, dens: 0.075, L: [-0.78, 0.17, -0.5], spec: 0.6, expo: 1.18, lamp: 1.0, life: 0, ray: 0.35 }, // 해 질 녘의 어두운 폭풍: 구름 틈으로 붉은빛이 샌다
  sunset: { hor: [1.0, 0.6, 0.34], zen: [0.17, 0.22, 0.5], sun: [1.0, 0.58, 0.24], sunI: 2.4, amb: [0.56, 0.44, 0.48], deep: [0.03, 0.1, 0.24], mid: [0.16, 0.28, 0.4], sss: [0.6, 0.46, 0.34], cl: [1.0, 0.64, 0.44], cd: [0.34, 0.25, 0.4], cov: 0.56, dens: 0.03, L: [-0.8, 0.15, -0.42], spec: 1.4, expo: 1.0, lamp: 0.9, life: 1, ray: 1.15 },
});
// 5장의 밤: 달빛 별밤, 구름 덮인 밤, 동트기 전 폭풍
[['night', { hor: [0.17, 0.33, 0.5], zen: [0.025, 0.055, 0.17], sun: [0.72, 0.84, 1.0], sunI: 0.95, amb: [0.34, 0.42, 0.6], deep: [0.008, 0.05, 0.13], mid: [0.02, 0.17, 0.27], sss: [0.08, 0.34, 0.42], cl: [0.36, 0.46, 0.66], cd: [0.05, 0.08, 0.16], cov: 0.3, dens: 0.016, L: [-0.35, 0.5, -0.75], spec: 1.1, expo: 1.12, lamp: 1.0, life: 0, ray: 0.15, star: 1 }],
  ['cloud', { hor: [0.17, 0.24, 0.33], zen: [0.05, 0.075, 0.13], sun: [0.5, 0.6, 0.75], sunI: 0.35, amb: [0.36, 0.42, 0.54], deep: [0.01, 0.05, 0.1], mid: [0.03, 0.15, 0.22], sss: [0.07, 0.24, 0.3], cl: [0.22, 0.28, 0.4], cd: [0.055, 0.075, 0.13], cov: 0.97, dens: 0.3, L: [-0.35, 0.6, -0.7], spec: 0.3, expo: 1.15, lamp: 1.0, life: 0, ray: 0, star: 0 }],
  ['nstorm', { hor: [0.36, 0.33, 0.44], zen: [0.05, 0.07, 0.14], sun: [0.9, 0.62, 0.6], sunI: 0.5, amb: [0.4, 0.44, 0.56], deep: [0.01, 0.055, 0.12], mid: [0.03, 0.19, 0.27], sss: [0.1, 0.36, 0.42], cl: [0.42, 0.36, 0.46], cd: [0.055, 0.065, 0.11], cov: 0.8, dens: 0.05, L: [0.8, 0.16, -0.5], spec: 0.5, expo: 1.18, lamp: 1.0, life: 0, ray: 0.2, star: 0.25 }],
].forEach(([n, s]) => { ['hor', 'zen', 'amb', 'deep', 'mid', 'sss', 'cl', 'cd'].forEach(k => { s[k] = L3(s[k]); }); s.sun = L3(s.sun).map(v => v * s.sunI); s.L = nrm(s.L); SKY[n] = s; });
Object.values(SKY).forEach(s => { s.star = s.star || 0; });
const PKEYS = ['hor', 'zen', 'sun', 'amb', 'deep', 'mid', 'sss', 'cl', 'cd', 'L'], PNUM = ['cov', 'dens', 'spec', 'expo', 'lamp', 'life', 'ray', 'star'];
// 배 빛깔
const LOOK = {
  me:     { dutch: { hull: [0.2, 0.2, 0.22], ink: 1, rim: 1, rig: [0.66, 0.62, 0.58], sail: [1.0, 0.95, 0.82], flag: [0.9, 0.08, 0.06] }, proc: { hull: [0.74, 0.13, 0.09], sail: [0.97, 0.94, 0.84], flag: [0.85, 0.12, 0.1] } },
  friend: { dutch: { hull: [0.72, 0.9, 1.2], sail: [0.92, 0.95, 1.0], flag: [0.15, 0.45, 0.9] }, proc: { hull: [0.14, 0.36, 0.66], sail: [0.93, 0.9, 0.8], flag: [0.2, 0.5, 0.85] } },
  cargo:  { dutch: { hull: [1.0, 0.86, 0.6], sail: [0.62, 0.86, 0.5], flag: [0.25, 0.7, 0.25] }, proc: { hull: [0.5, 0.34, 0.18], sail: [0.6, 0.8, 0.45], flag: [0.25, 0.7, 0.25] } },   // 약초호: 풀빛 돛
  fleet:  { dutch: { hull: [0.3, 0.3, 0.34], rig: [0.32, 0.3, 0.33], sail: [0.12, 0.12, 0.15], flag: [0.42, 0.1, 0.62] }, proc: { hull: [0.07, 0.07, 0.08], sail: [0.06, 0.06, 0.08], flag: [0.42, 0.1, 0.62] } },   // 검은 함대
  shield: { dutch: { hull: [0.42, 0.44, 0.5], rig: [0.32, 0.3, 0.33], sail: [0.14, 0.14, 0.18], flag: [0.75, 0.06, 0.05] }, proc: { hull: [0.12, 0.13, 0.15], sail: [0.07, 0.07, 0.09], flag: [0.75, 0.06, 0.05] } },
  shade:  { dutch: { hull: [0.05, 0.05, 0.07], rig: [0.05, 0.05, 0.07], sail: [0.025, 0.03, 0.05], flag: [0.03, 0.03, 0.05] }, proc: { hull: [0.02, 0.02, 0.03], sail: [0.02, 0.02, 0.04], flag: [0.03, 0.03, 0.05] } },   // 밤에 불을 끈 배: 검은 그림자
  ghost:  { dutch: { hull: [0.34, 0.5, 0.46], rig: [0.4, 0.52, 0.48], sail: [0.42, 0.86, 0.66], flag: [0.35, 0.95, 0.7] }, proc: { hull: [0.12, 0.2, 0.18], sail: [0.3, 0.7, 0.5], flag: [0.3, 0.9, 0.6] } },   // 유령선: 빛바랜 초록 돛
  rival:  { dutch: { hull: [0.78, 0.34, 0.27], rig: [0.55, 0.4, 0.36], sail: [0.16, 0.15, 0.17], flag: [0.04, 0.04, 0.05] }, proc: { hull: [0.11, 0.1, 0.12], sail: [0.075, 0.07, 0.085], flag: [0.75, 0.06, 0.06] } },
};

export async function create(canvas, fxCanvas) {
  const cv = canvas, fx = fxCanvas, fg = fx.getContext('2d');
  let ok = true, broken = false;
  const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(1); renderer.toneMapping = THREE.NoToneMapping; renderer.setClearColor(0x000000, 1);
  renderer.debug.onShaderError = (gl, prog, vs, fs) => { broken = true; console.error('Sea3D(three) 셰이더 오류', gl.getProgramInfoLog(prog), gl.getShaderInfoLog(vs), gl.getShaderInfoLog(fs)); };
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); ok = false; });
  cv.addEventListener('webglcontextrestored', () => { ok = true; });

  // ----- 모형 읽기 (없어도 절차적 모형으로 돌아간다) -----
  const K = { geo: {}, tex: null, propMat: null, reefMat: null, glowTex: null }; let D = null;
  { const loader = new GLTFLoader(), base = new URL('../../assets/models/', import.meta.url).href;
    const jobs = MODELS.map(async name => { try { const gl = await loader.loadAsync(base + name + '.glb'); gl.scene.updateMatrixWorld(true); const parts = [];
      gl.scene.traverse(o => { if (!o.isMesh) return; let g = o.geometry.clone(); g.applyMatrix4(o.matrixWorld); if (g.index) g = g.toNonIndexed(); for (const a of Object.keys(g.attributes)) if (a !== 'position' && a !== 'normal' && a !== 'uv') g.deleteAttribute(a); parts.push(g); if (!K.tex && o.material && o.material.map) K.tex = o.material.map; });
      if (parts.length) { let g = mergeGeometries(parts);
        // 각진 면을 부드럽게: 같은 자리의 꼭짓점을 묶어 법선을 다시 낸다 (나무·바위·난파선의 음영이 둥글어진다)
        if (/palm|rocks|grass|wreck/.test(name)) { g.deleteAttribute('normal'); g = mergeVertices(g, 1e-4); g.computeVertexNormals(); g = g.toNonIndexed(); }
        K.geo[name] = g; } } catch (e) { console.warn('Sea3D: 모형을 읽지 못함', name, e); } });
    // 보물 상자(재질 색을 꼭짓점 색으로 굽는다. 금화는 스스로 조금 빛난다)
    jobs.push(loader.loadAsync(base + 'chest-gold.glb').then(gl => { gl.scene.updateMatrixWorld(true); const parts = [];
      gl.scene.traverse(o => { if (!o.isMesh) return; let g = o.geometry.clone(); g.applyMatrix4(o.matrixWorld); if (g.index) g = g.toNonIndexed(); for (const a of Object.keys(g.attributes)) if (a !== 'position' && a !== 'normal') g.deleteAttribute(a);
        const c = o.material.color, gold = /gold/i.test(o.material.name), n = g.attributes.position.count, col = new Float32Array(n * 4); for (let i = 0; i < n; i++) { col[i * 4] = gold ? 1.0 : c.r * 1.6; col[i * 4 + 1] = gold ? 0.62 : c.g * 1.6; col[i * 4 + 2] = gold ? 0.14 : c.b * 1.6; col[i * 4 + 3] = gold ? 0.22 : 0; } g.setAttribute('aCol', new THREE.BufferAttribute(col, 4)); parts.push(g); });
      const g = mergeGeometries(parts); g.computeBoundingBox(); const bb = g.boundingBox, k = 1 / (bb.max.y - bb.min.y); g.translate(-(bb.max.x + bb.min.x) / 2, -bb.min.y, -(bb.max.z + bb.min.z) / 2); g.scale(k, k, k); K.chest = g; }).catch(e => { console.warn('Sea3D: 보물 상자 모형을 읽지 못함', e); }));
    jobs.push(loadDutch(loader, base).then(d => { D = d; }).catch(e => { console.warn('Sea3D: 범선 모형을 읽지 못해 절차적 범선을 씀', e); }));
    await Promise.all(jobs);
    if (/[?&]ship=proc/.test(location.search)) D = null; // 시험용: 절차적 범선 보기
    if (K.tex) { K.propMat = objMaterial({ map: K.tex, leaf: 1 }); K.reefMat = objMaterial({ map: K.tex, tint: [0.5, 0.46, 0.47], shin: 0.5, rim: 5 }); } else K.geo = {};
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.18, 'rgba(255,255,255,0.55)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.12)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    K.glowTex = new THREE.CanvasTexture(c); K.glowTex.colorSpace = THREE.SRGBColorSpace; }
  const SL = D ? D.k * 0.6 / 0.55 : 1; // 배 길이 비율
  const fullShips = /[?&]ship=full/.test(location.search); // 시험용: 모든 배를 무거운 모형으로
  const plateMat = objMaterial({ shin: 0.9 });
  // 방패선: 옆구리에 두른 큰 철판들 (뚫리면 가운데가 떨어져 나간다)
  const hullZ = x => { const P0 = D && D.geo.hull.attributes.position; if (!P0) return 0.09 * SL; let z = 0; for (let i = 0; i < P0.count; i++) if (Math.abs(P0.getX(i) - x) < 0.02 * SL && P0.getY(i) > -0.02 * SL && P0.getY(i) < 0.13 * SL) z = Math.max(z, Math.abs(P0.getZ(i))); return z || 0.05 * SL; };   // 그 자리 선체의 반너비
  const armor = s => { s.plates = []; const k = s.k || SL * 0.55 / 0.6; [-1, 1].forEach(sd => { for (let i = 0; i < 4; i++) { const G = new Geo(), x = 0, z = 0, col = lin([0.2 + 0.05 * (i % 2), 0.23 + 0.05 * (i % 2), 0.3 + 0.05 * (i % 2)]), iron = lin([0.08, 0.09, 0.12]); G.box(x, -0.015, z, 0.155 * SL, 0.15 * SL, 0.014 * SL, col, 0); G.box(x, 0.12 * SL - 0.015, z + sd * 0.008 * SL, 0.16 * SL, 0.016 * SL, 0.01 * SL, iron, 0); G.box(x, 0.015, z + sd * 0.008 * SL, 0.16 * SL, 0.016 * SL, 0.01 * SL, iron, 0);
    for (let u = -1; u <= 1; u += 2) for (let v = 0; v < 3; v++) G.ball([x + u * 0.06 * SL, 0.02 + v * 0.045 * SL, z + sd * 0.01 * SL], 0.0085 * SL, iron); const m = new THREE.Mesh(G.build(), plateMat); m.frustumCulled = false; const px = (-0.255 + i * 0.165) * SL, za = hullZ(px - 0.07 * SL), zb = hullZ(px + 0.07 * SL); m.position.set(px, 0, sd * ((za + zb) / 2 + 0.006 * SL)); m.rotation.y = -sd * Math.atan2(zb - za, 0.14 * SL); m.userData.lean = (i % 2 ? 1 : -1) * 0.13; s.group.add(m); s.plates.push(m); } }); return s; };   // 앞뒤 철판은 선체를 따라 안으로 꺾인다
  const makeShip = kind => kind === 'shield' ? armor(makeShip0(kind)) : makeShip0(kind);
  const makeShip0 = kind => D ? buildDutch(D, K, Object.assign({ lite: kind !== 'me' && !fullShips }, LOOK[kind].dutch)) : buildShip(K, LOOK[kind].proc);
  // 구조 장면의 뗏목: 통나무 뗏목 위에서 손을 흔드는 선원들과 횃불
  const figMat = objMaterial({}), raft = new THREE.Group(), raftArms = []; raft.visible = false;
  { const G = new Geo(), log = lin([0.3, 0.2, 0.12]), log2 = lin([0.24, 0.16, 0.1]), skin = lin([0.62, 0.45, 0.34]), cloth = [[0.55, 0.16, 0.12], [0.2, 0.3, 0.45], [0.72, 0.66, 0.5], [0.25, 0.4, 0.3], [0.5, 0.42, 0.2], [0.35, 0.2, 0.4]].map(lin);
    for (let i = 0; i < 7; i++) G.cyl([-0.13, 0.008, -0.06 + i * 0.02], [0.13 + (i % 2) * 0.012, 0.008, -0.06 + i * 0.02], 0.0105, 0.0105, i % 2 ? log : log2, 6);
    G.cyl([-0.09, 0.02, -0.07], [-0.09, 0.02, 0.07], 0.006, 0.006, log2, 5); G.cyl([0.09, 0.02, -0.07], [0.09, 0.02, 0.07], 0.006, 0.006, log2, 5);
    G.cyl([-0.1, 0.015, 0], [-0.1, 0.2, 0], 0.005, 0.004, log2, 5); G.quad([-0.1, 0.19, 0], [-0.1, 0.12, 0], [-0.03, 0.135, 0.01], [-0.035, 0.18, 0.012], lin([0.8, 0.76, 0.66])); // 돛대와 누더기 깃발
    G.box(0.02, 0.018, 0.035, 0.035, 0.026, 0.03, lin([0.36, 0.24, 0.13]), 0.4); // 상자
    const men = [[-0.055, -0.03], [-0.015, 0.02], [0.03, -0.035], [0.07, 0.015], [0.105, -0.02], [-0.06, 0.04], [-0.02, -0.055], [0.022, 0.055], [0.065, -0.058], [0.108, 0.05], [0.0, -0.018], [0.12, 0.018]];   // 열두 명
    men.forEach((p, i) => { const h = 0.05 + (i % 3) * 0.006, c = cloth[i % 6]; G.cyl([p[0] - 0.006, 0.018, p[1]], [p[0] - 0.005, 0.018 + h * 0.45, p[1]], 0.0055, 0.005, log2, 5); G.cyl([p[0] + 0.006, 0.018, p[1]], [p[0] + 0.005, 0.018 + h * 0.45, p[1]], 0.0055, 0.005, log2, 5);
      G.cyl([p[0], 0.018 + h * 0.42, p[1]], [p[0], 0.018 + h * 0.86, p[1]], 0.011, 0.009, c, 6); G.ball([p[0], 0.018 + h, p[1]], 0.0095, skin, 1.1);
      const ag = new Geo(); ag.cyl([0, 0, 0], [0, 0.034, 0], 0.004, 0.0035, c, 5); ag.ball([0, 0.037, 0], 0.005, skin); if (i === 1) { ag.cyl([0, 0.03, 0], [0, 0.075, 0], 0.003, 0.004, log2, 5); }
      [1, -1].forEach(sd => { if (sd < 0 && i % 2) { G.cyl([p[0], 0.018 + h * 0.8, p[1] - 0.011], [p[0], 0.018 + h * 0.45, p[1] - 0.016], 0.004, 0.0035, c, 5); return; } const am = new THREE.Mesh(i === 1 && sd > 0 ? ag.build() : (raft.userData.arm || (raft.userData.arm = (() => { const a2 = new Geo(); a2.cyl([0, 0, 0], [0, 0.034, 0], 0.004, 0.0035, lin([0.6, 0.5, 0.4]), 5); a2.ball([0, 0.037, 0], 0.005, skin); return a2.build(); })())), figMat); am.position.set(p[0], 0.018 + h * 0.8, p[1] + sd * 0.011); am.frustumCulled = false; raft.add(am); raftArms.push({ m: am, ph: i * 1.7 + sd, sd, torch: i === 1 && sd > 0 }); }); });
    const rm = new THREE.Mesh(G.build(), figMat); rm.frustumCulled = false; raft.add(rm);
    if (K.glowTex) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: K.glowTex, color: 0xffa040, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); sp.scale.setScalar(0.22); raft.add(sp); raft.userData.glow = sp; } raft.scale.setScalar(1.7); }
  let sceneFog = false, cineKind = null, cineEl = 0, cineTgt = null, torchAcc = 0;

  // ----- 늘 있는 것들: 하늘, 바다, 내 배, 빛기둥, 물보라, 고래, 갈매기 -----
  U.uNoise.value = noiseTexture(); U.uNoise.value.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(55, 16 / 9, 0.012, 140);
  const skyMat = skyMaterial(), sky = new THREE.Mesh(new THREE.SphereGeometry(60, 32, 16), skyMat); sky.renderOrder = 6; sky.frustumCulled = false; scene.add(sky);
  const seaMat = oceanMaterial();
  { const NR = 150, NS = 168, R = 70, pos = [], idx = [];
    for (let j = 0; j <= NR; j++) { const t = j / NR, r = R * (0.022 * t + 0.978 * Math.pow(t, 3.4)); for (let i = 0; i < NS; i++) { const a = i / NS * Math.PI * 2 + (j % 2) * Math.PI / NS; pos.push(Math.cos(a) * r, 0, Math.sin(a) * r); } }
    for (let j = 0; j < NR; j++) for (let i = 0; i < NS; i++) { const a = j * NS + i, b = j * NS + (i + 1) % NS, c = a + NS, d = b + NS; if (j % 2) idx.push(a, c, b, b, c, d); else idx.push(a, c, d, a, d, b); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    const sea = new THREE.Mesh(g, seaMat); sea.frustumCulled = false; sea.renderOrder = 5; /* 배·섬을 먼저 그려 가려지는 바다 화소를 건너뛴다 */ scene.add(sea); }
  const me = makeShip('me'); scene.add(me.group);
  // 조타륜: 갑판 시점에서 눈앞에 보이고 키를 돌린 만큼 돈다
  const wheel = new THREE.Group(), wheelRim = (() => { const G = new Geo(), wd = lin([0.3, 0.19, 0.11]), dk = lin([0.27, 0.15, 0.08]), br = lin([0.66, 0.49, 0.2]), R0 = 0.0155;
    const N = 32; for (let i = 0; i < N; i++) { const a = i / N * 6.2832, c = (i + 1) / N * 6.2832; G.cyl([0, Math.cos(a) * R0, Math.sin(a) * R0], [0, Math.cos(c) * R0, Math.sin(c) * R0], 0.0013, 0.0013, wd, 6); G.cyl([-0.0012, Math.cos(a) * R0 * 0.94, Math.sin(a) * R0 * 0.94], [-0.0012, Math.cos(c) * R0 * 0.94, Math.sin(c) * R0 * 0.94], 0.0004, 0.0004, br, 4); }
    for (let i = 0; i < 8; i++) { const a = i / 8 * 6.2832, y = Math.cos(a), z = Math.sin(a); G.cyl([0, y * 0.003, z * 0.003], [0, y * R0, z * R0], 0.0007, 0.0009, dk, 6); G.cyl([0, y * R0, z * R0], [0, y * 0.0215, z * 0.0215], 0.0007, 0.0012, i ? wd : br, 6); }
    G.cyl([-0.002, 0, 0], [0.003, 0, 0], 0.0036, 0.0036, br, 12); return new THREE.Mesh(G.build(), objMaterial({ shin: 0.35 })); })();
  { const G = new Geo(), dk = lin([0.34, 0.19, 0.09]); G.box(0.006, -0.05, 0, 0.006, 0.05, 0.006, dk); const post = new THREE.Mesh(G.build(), objMaterial({})); post.frustumCulled = wheelRim.frustumCulled = false; wheel.add(wheelRim, post); wheel.scale.setScalar(0.7); wheel.visible = false; me.group.add(wheel); }
  const myWake = new W.Wake(120); scene.add(myWake.mesh);
  const wing = W.bowWave(); scene.add(wing); let wingK = 0, bumpN = 0;
  const pillar = W.pillar(K); pillar.visible = false; scene.add(pillar);
  const wetMat = objMaterial({ shin: 0.7 });
  const whaleMesh = new THREE.Mesh(W.whaleGeometry(false), wetMat); whaleMesh.visible = false; whaleMesh.frustumCulled = false; whaleMesh.rotation.order = 'YZX'; scene.add(whaleMesh);
  const dolGeo = W.whaleGeometry(true), dolphins = [0, 1, 2].map(() => { const m = new THREE.Mesh(dolGeo, wetMat); m.visible = false; m.frustumCulled = false; m.rotation.order = 'YZX'; m.scale.setScalar(0.42); scene.add(m); return m; });
  const gulls = new W.Gulls(12); scene.add(gulls.mesh); scene.add(raft);
  // 먼 섬 실루엣
  { const G = new Geo(), P = new W.Props(K), F = new W.FoamRings();
    [[-10, -9, 1.6, 0.9], [12, 6, 1.2, 0.7], [11, -10, 2.0, 1.2], [-9, 7, 1.0, 0.55], [2, -13, 1.5, 0.8], [-13, -1, 1.3, 0.75], [16, -2, 2.4, 1.5], [-4, 15, 2.2, 1.3]].forEach(q => W.island(G, P, F, q[0], q[1], q[2], q[3], true));
    const m = new THREE.Mesh(G.build(), objMaterial({})); m.frustumCulled = false; scene.add(m); const pg = P.build(); if (pg) { const pm = new THREE.Mesh(pg, K.propMat); pm.frustumCulled = false; scene.add(pm); } }
  const fxs = new BattleFx(), P = fxs.P; fxs.objects.forEach(o => scene.add(o));
  const rainFx = new Rain(), bolt = new Lightning(), fogBanks = new FogBanks(), rays = new SunRays(); rainFx.objects.forEach(o => scene.add(o)); scene.add(bolt.mesh, fogBanks.mesh, rays.mesh);
  const R = Math.random, rr = (a, b) => a + (b - a) * R(), CREAM = [0.8, 0.76, 0.64], DARK = [0.1, 0.1, 0.11], wind = [0.1, 0.03], shipInfo = [];
  const terrainMat = objMaterial({}), ringMat = decalMaterial(1), buoyGeo = W.buoyGeometry(), raftGeo = W.raftGeometry();
  // 큰 물을 맞으면 화면에 물방울이 맺혔다가 흘러내린다
  const lens = k => { const now = performance.now(), host = document.getElementById('puzzle'); if (!host || !host.classList.contains('pilot3d') || now < lensT) return; lensT = now + 1600; let el = document.getElementById('sealens'); if (!el) { el = document.createElement('div'); el.id = 'sealens'; host.appendChild(el); }
    const n = Math.round(4 + 5 * Math.min(1.2, k)); el.innerHTML = Array.from({ length: n }, () => { const side = R() < 0.5 ? rr(1, 30) : rr(70, 99), z = rr(9, 34); return `<i style="left:${side}%;top:${rr(8, 88)}%;width:${z}px;height:${z * rr(1, 1.35)}px;--d:${rr(14, 90)}px;animation-delay:${rr(0, 0.18)}s;animation-duration:${rr(1.1, 2)}s"></i>`; }).join(''); }; let lensT = 0;
  let stat = null, bobbers = [], anchored = [], beam = null, hasReef = false, reefPts = [], reefAcc = 0, prize = null, prizeAcc = 0, chestMat = null;
  const pool = []; // 움직이는 다른 배
  const cam = new ChaseCam(), pal = {}; let palKey = null;
  let qLast = 0, qAvg = 16, qSlow = 0, qLevel = /[?&]q=([0-3])/.test(location.search) ? +RegExp.$1 : matchMedia('(pointer: coarse)').matches ? 1 : 0, streak = []; let stepDone2 = -1; let stepDone = -1, parPrev = 0, parFlash = 0, stepSp = null; let sailOpen = 0, whale = null, whaleNext = 0, dol = null, dolNext = 0, sprayOn = false, sprayAcc = 0, mistAcc = 0, bowPrev = null, slamCd = 0;
  const v3 = new THREE.Vector3(), tgt = new THREE.Vector3();

  // 파도 위에 배를 띄운다: 네 점의 수면 높이 → 높이·앞뒤·좌우 기울기 (용수철로 따라감)
  function floatShip(sh, x, z, yaw, t, st, dt, lean, sc, sink) {
    const fx = Math.cos(yaw), fz = -Math.sin(yaw), L = 0.2 * sc * SL, Wd = 0.066 * sc * SL, b = sh.body;
    const hb = waveY(x + fx * L, z + fz * L, t, st), hs = waveY(x - fx * L, z - fz * L, t, st), hp = waveY(x + fz * Wd, z - fx * Wd, t, st), hr = waveY(x - fz * Wd, z + fx * Wd, t, st);
    const ty = (hb + hs + hp + hr) * 0.25 * 0.85 - (sink || 0), tp = Math.atan2(hb - hs, 2 * L) * 0.72, tr = Math.atan2(hp - hr, 2 * Wd) * 0.38 + lean;
    if (!b.init || dt <= 0) { b.y = ty; b.p = tp; b.r = tr; b.vy = b.vp = b.vr = 0; b.init = true; }
    else { const h = Math.min(dt, 0.05); b.vy += ((ty - b.y) * 42 - b.vy * 7.5) * h; b.y += b.vy * h; b.vp += ((tp - b.p) * 30 - b.vp * 6) * h; b.p += b.vp * h; b.vr += ((tr - b.r) * 20 - b.vr * 4.2) * h; b.r += b.vr * h; }
    sh.group.position.set(x, b.y, z); sh.group.rotation.set(b.r, yaw, b.p); sh.group.scale.setScalar(sc);
  }
  function disposeStatic() {
    if (!stat) return; scene.remove(stat);
    stat.traverse(o => { if (o.userData.own && o.geometry) o.geometry.dispose(); });
    stat = null; bobbers = []; anchored = []; beam = null; prize = null;
  }

  // 임무마다 고정된 물체(등대, 섬, 부표, 정지한 배, 암초)를 한 번 만든다
  let chains = [];
  // 계단 j번째 모서리의 높이 (c: 휘어진 정도)와 높이 범위
  const stepH = (q, j) => (q.a + (q.c || 0) * j) * j;
  const stepRange = (q, n) => { let lo = 0, hi = 0; for (let j = 0; j <= n; j += 0.25) { const h = stepH(q, j); lo = Math.min(lo, h); hi = Math.max(hi, h); } return [lo, hi]; };
  // 이름표가 왼쪽 위 지도와 오른쪽 위 계기 밑으로 숨지 않게 옆으로 민다
  function clearHud(x, y, hw, on, w, h) { if (x < 0 || x > w) return -9999; if (on) { if (!cam.isDuel && y < h * 0.4 && x - hw < w * 0.225) x = w * 0.225 + hw; const R = w * (y < h * 0.1 ? 0.7 : 0.77); if (y < h * 0.39 && x + hw > R) x = R - hw; } return Math.max(hw + 6, Math.min(w - hw - 6, x)); }
  let sunL = null, beaconAt = null, beaconK = 0, beaconSp = null, lampB = null, haze = 1, tow = null, noWhale = false, landAt = [];
  function sceneFn(cfg) {
    noWhale = !!(cfg.bars || cfg.gates || cfg.sneak || cfg.twin || cfg.gun || cfg.shades); sunL = cfg.sun || null; palKey = null; beaconAt = null; lampB = null; landAt = (cfg.marks || []).filter(m => m.kind === 'island' || m.kind === 'crag').map(m => [m.x, -m.y, (m.r || 0.5) + 0.7]);
    if (!ok || broken) return false;
    disposeStatic(); stat = new THREE.Group(); scene.add(stat);
    const G = new Geo(), P = new W.Props(K), PR = new W.Props(K), F = new W.FoamRings();
    const own = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.userData.own = true; m.frustumCulled = false; stat.add(m); return m; };
    if (!cfg.noLight) W.lighthouse(G, P, F);
    chains = [];
    (cfg.marks || []).forEach((m, i) => {
      if (m.dyn) return; const x = m.x, z = -m.y;
      if (m.kind === 'ship') { const s = D ? buildDutch(D, K, { lite: !fullShips, hull: m.rgb ? m.rgb.slice(0, 3).map(v => 0.5 + v * 1.4) : LOOK.friend.dutch.hull, sail: (m.sail || [0.95, 0.93, 0.85]).slice(0, 3) }) : buildShip(K, { hull: (m.rgb || [0.16, 0.36, 0.6]).slice(0, 3), sail: (m.sail || [0.9, 0.86, 0.74]).slice(0, 3) });
        s.sailMat.uniforms.uOpen.value = 0; s.sailMat.uniforms.uWind.value = 0.5; stat.add(s.group); const fm = W.hullFoam(); stat.add(fm); anchored.push({ s, x, z, yaw: m.yaw || 0.6 + i, foam: fm }); }
      else if (m.kind === 'island') { const ch = cfg.treasure || (cfg.route || []).find(rt => /열쇠|보물/.test(rt.name || '') && !/동굴/.test(rt.name)), cd = ch ? Math.hypot(ch.x - m.x, ch.y - m.y) : 9, cv = (cfg.route || []).find(rt => /동굴/.test(rt.name || '')), near = cv && Math.hypot(m.x - cv.x, m.y - cv.y) < 2; W.island(G, P, F, x, z, m.r || 0.5, m.h || 0.35, false, near ? [x, z, (m.r || 0.5) + 0.6] : cd < 2 ? [x + (ch.x - m.x) / (cd || 1) * (m.r || 0.5) * 0.63, z - (ch.y - m.y) / (cd || 1) * (m.r || 0.5) * 0.63, 0.3] : null); } // 동굴 섬은 바위가 주인공: 야자수를 치운다
      else if (m.kind === 'crag') W.crag(G, F, x, z, m.r || 0.45, m.h || 1.2);
      else if (m.kind === 'cliff') beaconAt = W.cliff(G, F, x, z, m.r || 1.6, m.h || 12, m.face || 1);
      else if (m.kind === 'tower') { const at = W.tower(G, F, x, z, m.r || 0.5, m.h || 4); if (m.main || !beaconAt) { beaconAt = at; lampB = true; } }
      else if (m.kind === 'chain') { W.crag(G, F, x, z - 0.75, 0.24, 0.62); W.crag(G, F, x, z + 0.75, 0.24, 0.62); const cg = new Geo(); W.chain(cg, x, z, 0.68); chains.push(own(cg.build(), terrainMat)); }
      else if (m.kind === 'whirl') stat.add(W.whirl(x, z, 0.66));
      else if (m.kind === 'wreck') { if (!P.put('ship-wreck', x, -0.07, z - 0.02, 0.045, 0.9, 0.2, 0.36)) { G.cyl([x - 0.15, 0, z], [x + 0.15, 0.08, z], 0.05, 0.03, lin([0.2, 0.16, 0.12]), 6); G.cyl([x, 0, z], [x + 0.1, 0.3, z], 0.008, 0.005, lin([0.2, 0.16, 0.12]), 5); }
        PR.put('rocks-a', x + 0.16, -0.04, z + 0.1, 0.03, 1); PR.put('rocks-c', x - 0.17, -0.04, z - 0.08, 0.028, 2.5); F.ring(x, z, 0.1, 0.42, null, i + 3); }
      else if (m.kind === 'rafts') for (let k = 0; k < 6; k++) { const an = k * 1.05, rx = x + Math.cos(an) * (0.11 + 0.04 * (k % 3)), rz = z + Math.sin(an) * (0.11 + 0.04 * (k % 2)); const o = new THREE.Mesh(raftGeo, terrainMat); o.rotation.order = 'YZX'; o.frustumCulled = false; stat.add(o); bobbers.push({ o, x: rx, z: rz, yaw: k * 1.7, k: 1 }); }
      else if (m.kind === 'buoy') { const o = new THREE.Mesh(buoyGeo, terrainMat); o.rotation.order = 'YZX'; o.frustumCulled = false; stat.add(o); bobbers.push({ o, x, z, yaw: i * 2.1, k: 1.6 }); F.ring(x, z, 0.03, 0.12, null, i); }
    });
    reefPts = cfg.reef ? W.reef(G, PR, F, cfg.reef) : [];
    (cfg.marks || []).forEach(m => { if (m.kind === 'crag') for (let i = 0; i < 6; i++) { const a = i * 1.047 + m.x; reefPts.push([m.x + Math.cos(a) * m.r * 1.05, -m.y + Math.sin(a) * m.r * 1.05]); } });   // 기둥바위 둘레에도 파도가 부서진다
    (cfg.gates || []).forEach(g => W.bridge(G, F, g.x, g.arches));
    (cfg.shades || []).forEach(q => q.lanes.forEach(l => W.slab(G, F, q.x, -l.c, l.h * 0.42)));
    beaconK = 0; if (beaconAt && K.glowTex) { beaconSp = new THREE.Sprite(new THREE.SpriteMaterial({ map: K.glowTex, color: 0xffa040, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 })); beaconSp.position.set(beaconAt[0], beaconAt[1] + 0.3, beaconAt[2]); stat.add(beaconSp); } else beaconSp = null;
    if (lampB) { lampB = W.lighthouseBeam(K); lampB.position.set(beaconAt[0], beaconAt[1] + 0.3, beaconAt[2]); lampB.scale.setScalar(3.2); lampB.visible = false; stat.add(lampB); }   // 등대가 켜지면 도는 빛줄기
    (cfg.bars || []).forEach(b => W.bar(G, P, PR, F, b.x, b.lanes));
    // 도착 장면의 볼거리: 열쇠 섬에는 금화가 든 보물 상자, 동굴 섬에는 안에서 빛이 새어 나오는 동굴 입구
    (cfg.route || []).concat(cfg.treasure || []).forEach(rt => { const kind = /동굴/.test(rt.name || '') ? 'cave' : /열쇠|보물/.test(rt.name || '') ? 'chest' : null; if (!kind || prize) return;
      let isl = null, bd = 2; (cfg.marks || []).forEach(m => { if (m.kind !== 'island') return; const d = Math.hypot(m.x - rt.x, m.y - rt.y); if (d < bd) { bd = d; isl = m; } }); if (!isl) return;
      const r = isl.r || 0.5, dx = (rt.x - isl.x) / (bd || 1), dz = -(rt.y - isl.y) / (bd || 1), ix = isl.x, iz = -isl.y, add = (px, py, pz, sc, col) => { if (!K.glowTex) return null; const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: K.glowTex, color: col, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.2 })); sp.position.set(px, py, pz); sp.scale.setScalar(sc); stat.add(sp); return sp; };
      if (kind === 'chest' && K.chest) { const px = ix + dx * r * 0.63, pz = iz + dz * r * 0.63, m = new THREE.Mesh(K.chest, chestMat || (chestMat = objMaterial({ shin: 0.7 }))); m.position.set(px, 0.035, pz); m.scale.setScalar(0.1); m.rotation.y = Math.atan2(dx, dz); m.frustumCulled = false; stat.add(m);
        prize = { kind, x: px, y: 0.11, z: pz, glow: add(px, 0.12, pz, 0.34, 0xffc850), sc: 0.34, side: !!cfg.treasure }; }
      else if (kind === 'cave') { // 동굴 입구: 바위 언덕에 뚫린 검은 아치, 안쪽 깊은 곳의 금빛, 물에 비치는 금빛, 입구에 떨어지는 빛기둥
        const px = ix + dx * r * 0.55, pz = iz + dz * r * 0.55, tx = -dz, tz = dx, rock = lin([0.3, 0.28, 0.27]), rock2 = lin([0.22, 0.2, 0.2]), CS = 2, HW = 0.15 * CS, HH = 0.25 * CS, N = 16;
        const at = (u, y, back) => [px + tx * u - dx * back, y, pz + tz * u - dz * back];
        // 바위 언덕(입구 뒤와 위)과 입구 둘레의 큰 바위들
        [[0, 0.16, 0.2, 0.2], [-0.16, 0.1, 0.17, 0.16], [0.17, 0.09, 0.16, 0.16], [0, 0.3, 0.12, 0.13], [-0.09, 0.24, 0.1, 0.12], [0.1, 0.25, 0.08, 0.11]].forEach((q, k) => W.rock(G, at(q[0] * CS, q[1] * CS, q[2] * CS + 0.06), q[3] * CS, k + 1, 1.05));
        [[-0.3, 0.02, 0.1, 0.1], [0.33, 0.02, 0.08, 0.09], [-0.24, 0.3, 0.2, 0.08], [0.22, 0.34, 0.16, 0.07]].forEach((q, k) => W.rock(G, at(q[0] * CS, q[1] * CS, q[2] * CS), q[3] * CS, k + 11, 1.2)); // 실루엣을 깨는 곁바위
        for (let k = 0; k <= N; k++) { const a = Math.PI * k / N, c = Math.cos(a), sn = Math.sin(a); W.rock(G, at(c * (HW + 0.075), sn * (HH + 0.065), 0.06), 0.09 + 0.026 * ((k * 7) % 3), k + 31, 0.95); }
        // 입구 천장에 매달린 종유석
        [[-0.19, 0.07], [-0.1, 0.12], [-0.02, 0.08], [0.07, 0.14], [0.16, 0.09], [0.22, 0.05]].forEach(q => { const top = Math.sqrt(Math.max(0, 1 - (q[0] / HW) * (q[0] / HW))) * HH - 0.08 + 0.02; G.cyl(at(q[0], top + 0.05, -0.015), at(q[0] + 0.006, top - q[1] * 1.7, -0.015), 0.034, 0.003, lin([0.05, 0.045, 0.05]), 7); });
        // 입구 면: 바깥 고리는 검정, 안쪽으로 갈수록 금빛 (깊은 곳에서 빛이 새어 나온다)
        const black = [0.004, 0.004, 0.006, 0], amber = [0.7, 0.22, 0.03, 0.35], hot = [1.0, 0.7, 0.24, 1], ring = (sc, y0, col, back) => { const ids = []; for (let k = 0; k <= N; k++) { const a = Math.PI * k / N, p = at(Math.cos(a) * HW * sc, y0 + Math.sin(a) * HH * sc, back); ids.push(G.vert(p[0], p[1], p[2], col)); } return ids; };
        const r0 = ring(1, -0.08, black, 0.0), r1 = ring(0.66, -0.08, black, 0.05), r2 = ring(0.4, -0.05, amber, 0.09), cc = at(0, 0.06, 0.11), c0 = G.vert(cc[0], cc[1], cc[2], hot);
        for (let k = 0; k < N; k++) { G.quadI(r0[k], r0[k + 1], r1[k + 1], r1[k]); G.quadI(r1[k], r1[k + 1], r2[k + 1], r2[k]); G.tri(c0, r2[k], r2[k + 1]); }
        const gx = px - dx * 0.03, gz = pz - dz * 0.03, glow = add(gx, 0.1, gz, 0.34, 0xffa844);
        let refl = null, shaft = null; if (K.glowTex) { refl = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 1.3), new THREE.MeshBasicMaterial({ map: K.glowTex, color: 0xffb040, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 })); refl.geometry.rotateX(-Math.PI / 2); refl.rotation.y = Math.atan2(dx, dz); refl.position.set(px + dx * 0.6, 0.03, pz + dz * 0.6); refl.userData.own = true; refl.frustumCulled = false; stat.add(refl);
          shaft = add(px + dx * 0.05, 1.7, pz + dz * 0.05, 1, 0xffe2a0); shaft.scale.set(0.42, 3.6, 1); shaft.material.opacity = 0; }
        prize = { kind, x: gx, y: 0.1, z: gz, glow, sc: 0.34, refl, shaft, dx, dz }; } });
    own(G.build(), terrainMat);
    const pg = P.build(); if (pg) own(pg, K.propMat); const rg = PR.build(); if (rg) own(rg, K.reefMat);
    const fg2 = F.build(); if (fg2) { const m = own(fg2, ringMat); m.renderOrder = 1; }
    beam = null; if (!cfg.noLight) { beam = W.lighthouseBeam(K); stat.add(beam); }
    stepDone = -1; parPrev = 0; parFlash = 0; cineKind = null; cineEl = 0; cineTgt = null; raft.visible = false; sceneFog = !!cfg.fog; cam.reset(); cam.isDuel = !!cfg.duel; cam.cineDuel = !!cfg.duel || !!(cfg.gun && cfg.gun.foe); cam.rocks = (cfg.marks || []).filter(m => m.kind === 'crag').map(m => ({ x: m.x, z: -m.y, r: m.r || 0.4 })).concat((cfg.shades || []).flatMap(q => q.lanes.map(l => ({ x: q.x - 0.42, z: -l.c, r: 0.72 })))); cam.obst = (cfg.marks || []).filter(m => m.kind === 'island').map(m => ({ x: m.x, z: -m.y, r: (m.r || 0.5) + 0.25 })); sailOpen = 0.5; hasReef = !!cfg.reef; me.body.init = false; myWake.reset(); pool.forEach(p => { if (p) { p.wake.reset(); p.s.body.init = false; p.brk = null; p.snap = false; } }); fxs.reset(); gulls.reset(); bowPrev = null; whale = null; dol = null; whaleNext = 0; dolNext = 0; palKey = null;
    return true;
  }

  // 다른 배의 길: 물 위에 빛나는 계단 띠를 깐다 (s.lanes: [{x,y,a,n,color,back}])
  const LN = 9000, laneGeo = new THREE.BufferGeometry(), lanePos = new Float32Array(LN * 3), laneCol = new Float32Array(LN * 3); laneGeo.setAttribute('position', new THREE.BufferAttribute(lanePos, 3)); laneGeo.setAttribute('color', new THREE.BufferAttribute(laneCol, 3));
  const laneMesh = new THREE.Mesh(laneGeo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, opacity: 0.9 })); laneMesh.frustumCulled = false; laneMesh.renderOrder = 3; laneMesh.visible = false; scene.add(laneMesh);
  const _lc = new THREE.Color();
  function drawLanes(list, t, st) {
    laneMesh.visible = !!(list && list.length); if (!laneMesh.visible) return; let k = 0;
    const strip = (x0, y0, x1, y1, w, br, flow) => { const L = Math.hypot(x1 - x0, y1 - y0); if (L < 1e-4) return; const n = Math.max(1, Math.ceil(L / 0.12)), nx = -(y1 - y0) / L * w, ny = (x1 - x0) / L * w; let px = null;
      for (let i = 0; i <= n; i++) { const u = i / n, x = x0 + (x1 - x0) * u, y = y0 + (y1 - y0) * u, h0 = waveY(x + nx, -(y + ny), t, st) + 0.025, h1 = waveY(x - nx, -(y - ny), t, st) + 0.025, q = [x + nx, h0, -(y + ny), x - nx, h1, -(y - ny)], b = br * (flow ? 0.78 + 0.22 * Math.sin((u * L - t * 1.1) * 5) : 1);
        if (px && k + 6 <= LN) [[px, 0], [px, 3], [q, 0], [q, 0], [px, 3], [q, 3]].forEach(([p, o]) => { lanePos[k * 3] = p[o]; lanePos[k * 3 + 1] = p[o + 1]; lanePos[k * 3 + 2] = p[o + 2]; laneCol[k * 3] = _lc.r * b; laneCol[k * 3 + 1] = _lc.g * b; laneCol[k * 3 + 2] = _lc.b * b; k++; }); px = q; } };
    list.forEach(l => { _lc.set(l.color); const n = Math.abs(l.n), d = l.back ? -1 : 1, a = l.back ? -l.a : l.a; for (let i = 0; i < n; i++) { const w = Math.min(1, n - i), x0 = l.x + d * i, y0 = l.y + a * i, x1 = x0 + d * w, y1 = y0 + a * w; strip(x0, y0, x1, y1, 0.04, 1, true); if (l.steps) { strip(x0, y0, x1, y0, 0.016, 0.8); strip(x1, y0, x1, y1, 0.026, 1); } else strip(x1 - 0.07, y1, x1 + 0.07, y1, 0.07, 1); } });
    laneGeo.setDrawRange(0, k); laneGeo.attributes.position.needsUpdate = laneGeo.attributes.color.needsUpdate = true;
  }

  // 물 위의 그늘과 햇빛 띠 (s.shades: [{x0,y0,x1,y1,w0,w1,lit}] w는 반너비)
  const SN = 16000, shGeo = new THREE.BufferGeometry(), shPos = new Float32Array(SN * 3), shCol = new Float32Array(SN * 4); shGeo.setAttribute('position', new THREE.BufferAttribute(shPos, 3)); shGeo.setAttribute('color', new THREE.BufferAttribute(shCol, 4));
  const shMesh = new THREE.Mesh(shGeo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide })); shMesh.frustumCulled = false; shMesh.renderOrder = 2; shMesh.visible = false; scene.add(shMesh);
  function drawShades(list, t, st) {
    shMesh.visible = !!(list && list.length); if (!shMesh.visible) return; let k = 0;
    const put = (p, c) => { shPos.set(p, k * 3); shCol.set(c, k * 4); k++; };
    list.forEach(q => { const L = q.x1 - q.x0, n = Math.max(2, Math.ceil(Math.abs(L) / 0.22)), m = q.lit ? 22 : 8, dy = q.lit ? 0.02 : 0.03;
      const at = (i, j) => { const u = i / n, v = j / m * 2 - 1, w = q.w0 + (q.w1 - q.w0) * u, x = q.x0 + L * u, y = q.y0 + (q.y1 - q.y0) * u + v * w; return [x, waveY(x, -y, t, st) + dy, -y]; }, al = (i, j) => q.lit ? [1, 0.78, 0.3, 0.2] : [0.01, 0.015, 0.06, j === 0 || j === m ? 0 : 0.62];
      const V = [], C = []; for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { V.push(at(i, j)); C.push(al(i, j)); }   // 꼭짓점마다 한 번만 계산한다
      const M = m + 1, pt = o => put(V[o], C[o]);
      for (let i = 0; i < n; i++) for (let j = 0; j < m && k + 6 <= SN; j++) { const o = i * M + j; pt(o); pt(o + M); pt(o + 1); pt(o + 1); pt(o + M); pt(o + M + 1); } });
    shGeo.setDrawRange(0, k); shGeo.attributes.position.needsUpdate = shGeo.attributes.color.needsUpdate = true;
  }

  function setPalette(key, dt) {
    const T = SKY[key]; if (palKey == null) { PKEYS.forEach(k => { pal[k] = T[k].slice(); }); PNUM.forEach(k => { pal[k] = T[k]; }); }
    else { const f = 1 - Math.exp(-dt * 1.4); PKEYS.forEach(k => { for (let i = 0; i < 3; i++) pal[k][i] += (T[k][i] - pal[k][i]) * f; }); PNUM.forEach(k => { pal[k] += (T[k] - pal[k]) * f; }); }
    palKey = key;
    U.uHor.value.fromArray(pal.hor); U.uZen.value.fromArray(pal.zen); U.uSunCol.value.fromArray(pal.sun); U.uAmb.value.fromArray(pal.amb); U.uL.value.fromArray(sunL || pal.L).normalize();
    U.uFogD.value = pal.dens * haze; U.uExpo.value = pal.expo;
    seaMat.uniforms.uDeep.value.fromArray(pal.deep); seaMat.uniforms.uMid.value.fromArray(pal.mid); seaMat.uniforms.uSss.value.fromArray(pal.sss); seaMat.uniforms.uSpec.value = pal.spec;
    skyMat.uniforms.uStar.value = pal.star; skyMat.uniforms.uCov.value = pal.cov; skyMat.uniforms.uCloudLit.value.fromArray(pal.cl); skyMat.uniforms.uCloudDark.value.fromArray(pal.cd);
  }
  function project(x, y, z, w, h) { v3.set(x, y, z).applyMatrix4(camera.matrixWorldInverse); const cw = -v3.z; if (cw <= 0.05) return null; v3.applyMatrix4(camera.projectionMatrix); return [(v3.x * 0.5 + 0.5) * w, (1 - (v3.y * 0.5 + 0.5)) * h, cw]; }
  function getOther(i, kind) {
    let p = pool[i]; if (p && p.kind === kind) return p;
    if (p) { scene.remove(p.s.group); scene.remove(p.wake.mesh); scene.remove(p.foam); }
    const s = makeShip(kind);
    p = pool[i] = { s, kind, wake: new W.Wake(70), foam: W.hullFoam(), x: null, z: 0, v: 0 }; scene.add(s.group); scene.add(p.wake.mesh); scene.add(p.foam); return p;
  }
  const setSail = (sh, open, wind, torn) => { const u = sh.sailMat.uniforms; u.uOpen.value = open; u.uWind.value = wind; if (u.uTorn) u.uTorn.value = torn || 0; };

  // s: { t, dt, boat:{x,y,th,v}, rudder, storm, sky, sail, fog, dawn, flash, line, aim, wp, labels, ships:[{x,y,yaw,kind,hp,roll}], fx, shake, alert, spray, cine, flare }
  function renderFn(s) {
    if (!ok || broken) { ok = false; return false; }
    // 품질 자동 조절(저사양 대비): 프레임 간격이 21.5ms를 넘는 상태가 2초 이어지면 해상도 배율을 한 단계씩 낮춘다 (다시 올리지는 않는다)
    { const now = performance.now(), gap = qLast ? now - qLast : 0; qLast = now; if (gap > 0 && gap < 700 && !document.hidden) { qAvg += (Math.min(gap, 90) - qAvg) * 0.08; if (qAvg > 21.5) qSlow += gap; else qSlow = Math.max(0, qSlow - gap * 2); if (qSlow > 2000 && qLevel < 3) { qLevel++; qSlow = 0; qAvg = 16; console.info('Sea3D: 품질 단계 ' + qLevel); } } else if (gap >= 700) { qSlow = 0; qAvg = 16; } }
    const rect = cv.getBoundingClientRect(), w = cv.clientWidth || 1, h = cv.clientHeight || 1, d = Math.min(qLevel ? 1 : 1.5, (window.devicePixelRatio || 1) * Math.max(1, rect.width / Math.max(1, w))) * [1, 0.85, 0.7, 0.58][qLevel];
    const pw = Math.round(w * d), ph = Math.round(h * d);
    if (cv.width !== pw || cv.height !== ph) { renderer.setSize(pw, ph, false); fx.width = w; fx.height = h; }
    const b = s.boat, t = s.t, st = s.storm || 0, dt = Math.max(0, Math.min(0.1, s.dt || 0)), flash = s.flash || 0, rud = s.rudder || 0;
    const bz = -b.y, fwd = [Math.cos(b.th), -Math.sin(b.th)], sp = Math.min(1, Math.max(0, b.v / 0.222));
    const key = SKY[s.sky] ? s.sky : (s.dawn ? 'sunset' : s.fog ? 'fog' : st > 0.6 ? 'storm' : 'day');
    haze = s.haze == null ? 1 : s.haze; setPalette(key, dt);
    // 도착 연출의 종류와 흐른 시간: s.cine이 숫자(초)여도, 'rescue'·'cave' 같은 이름이어도 받는다
    const cineOn = s.cine != null && s.cine !== false;
    if (cineOn) { const kd = typeof s.cine === 'string' ? s.cine : s.scene || s.cineKind || (prize && prize.kind === 'cave' ? 'cave' : prize ? 'chest' : 'plain'); if (cineKind == null) { cineEl = 0; cineTgt = null; } cineKind = kd; cineEl = typeof s.cine === 'number' ? Math.max(0, s.cine) : cineEl + dt; } else { cineKind = null; cineEl = 0; }
    const cineT = cineOn ? cineEl : null, clr = cineOn ? Math.min(1, cineEl / 3.5) : 0, clear = clr * clr * (3 - 2 * clr);
    if (cineKind === 'rescue') { const c2 = Math.min(1, clear * 1.5); U.uFogD.value = pal.dens * (1 - 0.9 * c2); U.uExpo.value = pal.expo * (1 + 0.1 * c2); } // 안개가 확 걷힌다
    if (cineKind === 'cave') { const fin = Math.max(0, Math.min(1, (cineEl - 6) / 3.5)); if (prize && prize.glow) prize.fin = fin * fin; U.uExpo.value = pal.expo; skyMat.uniforms.uCov.value = pal.cov - 0.55 * clear; U.uExpo.value = pal.expo * (1 + 0.22 * clear + 0.7 * (prize && prize.fin || 0)); U.uFogD.value = pal.dens * (1 - 0.45 * clear); } else if (prize) prize.fin = 0; // 폭풍 구름이 갈라진다
    U.uT.value = t; U.uS.value = st; U.uFlash.value = Math.min(1, flash) * 0.6;
    wind[0] = 0.96 * (0.1 + 0.32 * st); wind[1] = 0.29 * (0.1 + 0.32 * st);
    const myHp = s.boatHp != null ? s.boatHp : b.hp, myHurt = myHp == null ? 0 : Math.max(0, Math.min(1, 1 - myHp));
    shipInfo.length = 0; shipInfo.push({ x: b.x, z: bz, y: 0, yaw: b.th, me: true, hurt: myHurt * 0.8, sail: CREAM });

    // 내 배 (다른 배와 붙으면 돛대가 서로 파고들지 않게 반대쪽으로 살짝 기운다)
    { const ss = s.ships || []; let c = 0, aw = 0; for (const o of ss) { const k = 1 - Math.max(0, Math.min(1, (Math.hypot(o.x - b.x, -o.y - bz) - 0.75) / 0.45)); if (k > c) { c = k; aw = (o.x - b.x) * Math.sin(b.th) + (-o.y - bz) * Math.cos(b.th) > 0 ? -1 : 1; } }
      floatShip(me, b.x, bz, b.th, t, st, dt, (rud * 0.17 * Math.min(1, b.v * 4.5) + (b.roll || 0)) * (1 - c) + aw * 0.05 * c + Math.sin(t * 0.9) * 0.012, 1, s.sink || 0); }
    { const bk = s.big || 1; if (me.bk0 == null) me.bk0 = me.group.scale.x; me.group.scale.setScalar(me.bk0 * bk); } // 포격 장면은 멀리서 보므로 배를 크게 그린다
    let wantOpen = s.sail != null ? Math.max(0, Math.min(1, s.sail / 2)) : Math.min(1, sp * 1.3);
    if (!cam.gone && cam.th != null && !s.furl) wantOpen = Math.max(wantOpen, 0.5); // 출발 전 브리핑: 돛을 반쯤 편 채 기다린다
    if (s.cine != null) wantOpen = Math.max(wantOpen, 0.55); // 도착 연출: 돛을 반쯤 편 채로 들어온다
    sailOpen += (wantOpen - sailOpen) * Math.min(1, dt * 1.1);
    setSail(me, Math.min(sailOpen, 1 - (1 - DECK.sail) * (cam.deckK || 0)), 0.6 + 0.4 * sp + 0.25 * st, myHurt * 0.8); if (me.flagMesh) me.flagMesh.visible = me.staff.visible = !((cam.deckK || 0) > 0.5 || !!(s.view && s.view.deck));   // 갑판에서 볼 때는 코앞의 깃발을 치운다
    me.glows.forEach(g => { g.material.opacity = s.dark ? 0 : pal.lamp; }); shipInfo[0].y = me.body.y;
    myWake.update(b.x - fwd[0] * 0.25 * SL, bz - fwd[1] * 0.25 * SL, fwd[0], fwd[1], Math.min(1, b.v * 5), t);
    terrainMat.uniforms.uSee.value.set(b.x, 0.22, bz, s.hud && !cam.isDuel ? 1 : 0);
    const su = seaMat.uniforms; su.uC.value.set(b.x, bz); su.uBoat.value.set(b.x, bz); su.uFwd.value.set(fwd[0], fwd[1]); su.uV.value = Math.min(1, b.v * 4.5);
    su.uGrid.value = s.noGrid ? 0 : 1; su.uAxis.value = s.noAxis ? 0 : 1; su.uLineOn.value = s.line ? 1 : 0; if (s.line) su.uLine.value.set(s.line[0], -s.line[1], s.line[2], -s.line[3]);
    // 빛 계단과 나란한 두 줄 빛
    { const q = s.steps, on = q && q.n > 0 ? 1 : 0; su.uStD.value.y += (on - su.uStD.value.y) * Math.min(1, dt * 3 + (dt <= 0 ? 1 : 0));
      if (on) { const n = Math.min(12, Math.round(q.n)), dn = Math.max(0, Math.min(n, q.done || 0)); su.uSt.value.set(q.x, q.y, q.a, n); su.uStC.value.set(q.c || 0, ...stepRange(q, n)); su.uStD.value.x = dn;
        if (stepDone >= 0 && dn > stepDone && dt > 0) { const cx = q.x + dn, cz = -(q.y + stepH(q, dn)); for (let i = 0; i < 26; i++) { const a = R() * 6.283, o = rr(0.05, 0.5); P.emit(2, cx, 0.05, cz, Math.cos(a) * o, rr(0.3, 1.1), Math.sin(a) * o, rr(0.5, 1.1), rr(0.02, 0.04), 0.008, 1.6, 0.35, 1, 0.85, 1.2, 1.0, 0.3, 0, 1); } fxs.rip.add(cx, cz, 0.05, 0.6, 0.9, 0, 0.05, 0.8); fxs.light(cx, 0.15, cz, 0.3, 1, 0.85, 2.2, 0.25); }
        stepDone = dn;
 }
      else stepDone = -1; }
    { const q = s.steps2, on = q && q.n > 0 ? 1 : 0; su.uStD2.value.y += (on - su.uStD2.value.y) * Math.min(1, dt * 3 + (dt <= 0 ? 1 : 0)); if (on) { const n = Math.min(12, Math.round(q.n)); su.uSt2.value.set(q.x, q.y, q.a, n); su.uStC2.value.set(q.c || 0, ...stepRange(q, n)); su.uStD2.value.x = Math.max(0, Math.min(n, q.done || 0)); } }
    { const pk = Math.max(0, Math.min(1, s.parallel || 0)), foe = (s.ships || []).find(o => o.kind === 'rival');
      if (pk >= 0.995 && parPrev < 0.995) { parFlash = 1; if (foe) fxs.light((b.x + foe.x) / 2, 0.3, (bz - foe.y) / 2, 0.6, 0.95, 1, 3, 0.4); } parPrev = pk; parFlash = Math.max(0, parFlash - dt / 0.9);
      su.uParK.value.set(foe ? pk * pk : 0, parFlash); if (foe) { const fy = foe.yaw || 0; su.uParA.value.set(b.x, bz, fwd[0], fwd[1]); su.uParB.value.set(foe.x, -foe.y, Math.cos(fy), -Math.sin(fy)); } }
    su.uAimOn.value = s.aim && !(cam.topK > 0.05) ? 1 : 0; if (s.aim) su.uAim.value.set(s.aim[0], -s.aim[1], s.aim[2], -s.aim[3]);

    // 다른 배: hp가 낮으면 돛이 찢어지고 기울며 연기가 난다
    const ships = s.ships || [];
    for (let i = 0; i < ships.length; i++) { const o = ships[i], p = getOther(i, LOOK[o.kind] && o.kind !== 'me' ? o.kind : 'friend'), oz = -o.y, yaw = o.yaw || 0, hurt = o.hp == null ? 0 : Math.max(0, Math.min(1, 1 - o.hp));
      const vv = p.x == null || dt <= 0 ? 0 : Math.hypot(o.x - p.x, oz - p.z) / dt; p.v += (Math.min(0.4, vv) - p.v) * Math.min(1, dt * 3); p.x = o.x; p.z = oz;
      p.s.group.visible = p.wake.mesh.visible = p.foam.visible = true; const gap = Math.hypot(o.x - b.x, oz - bz), close = 1 - Math.max(0, Math.min(1, (gap - 0.75) / 0.45)), away = (b.x - o.x) * Math.sin(yaw) + (bz - oz) * Math.cos(yaw) > 0 ? -1 : 1; // 내 배가 오른쪽에 있으면 왼쪽으로 기운다
      floatShip(p.s, o.x, oz, yaw, t, st, dt, ((o.roll || 0) + hurt * hurt * 0.3) * (1 - close) + away * (0.05 + 0.1 * hurt * hurt) * close, 0.95, hurt * hurt * 0.035 + (o.sink || 0) * 0.5); if (o.sink) p.s.group.rotation.z += 0.35 * o.sink;   // 가라앉는 배
      if (p.s.bk0 == null) p.s.bk0 = p.s.group.scale.x; p.s.group.scale.setScalar(p.s.bk0 * (s.big || 1) * (o.scale || 1));
      setSail(p.s, (0.25 + 0.75 * Math.min(1, p.v * 8)) * (1 - 0.4 * hurt), 0.7 + 0.3 * st, hurt > 0.01 ? 0.28 + 0.72 * hurt : 0); // 한 방만 맞아도 돛에 구멍이 보인다
      p.s.glows.forEach(g => { g.material.opacity = s.dark ? 0 : pal.lamp; });
      // 피해 단계: 1) 돛에 구멍 2) 돛대 윗동이 꺾여 넘어간다 3) 완전히 쓰러지고 불길
      if (p.s.rigMat) { const want = hurt > 0.95 ? 1.45 : hurt > 0.55 ? 0.8 : 0; if (p.brk == null || p.x == null) p.brk = want; if (want > p.brk + 0.01 && !p.snap) { p.snap = true; fxs.hit(o.x, 0.4 * SL, oz, DARK); } if (Math.abs(want - p.brk) < 0.01) p.snap = false;
        p.brk += Math.max(-dt * 2, Math.min(dt * (0.5 + 2.2 * p.brk), want - p.brk)); const ba = p.brk * (0.92 + 0.08 * Math.sin(t * 1.3)) * (p.side || (p.side = i % 2 ? -1 : 1)), y0 = (hurt > 0.95 ? 0.3 : 0.4) * p.s.k;
        p.s.rigMat.uniforms.uBreak.value.set(y0, ba); p.s.sailMat.uniforms.uBreak.value.set(y0, ba); p.s.flagMesh.visible = p.s.staff.visible = p.brk < 0.05; }
      p.wake.update(o.x - Math.cos(yaw) * 0.23 * SL, oz + Math.sin(yaw) * 0.23 * SL, Math.cos(yaw), -Math.sin(yaw), Math.min(1, p.v * 5), t);
      W.placeFoam(p.foam, o.x, oz, yaw, 0.78 * SL, 0.27 * SL, Math.min(1, p.v * 5));
      shipInfo.push({ x: o.x, z: oz, y: p.s.body.y, yaw, me: false, fire: !!o.fire, hurt, sail: o.kind === 'rival' || o.kind === 'fleet' || o.kind === 'shield' ? DARK : CREAM });
      if (p.s.plates) p.s.plates.forEach((m, j) => { m.visible = !(hurt > [0.7, 0.3, 0.5, 0.9][j % 4]); m.rotation.z = hurt > 0.25 ? m.userData.lean * hurt : 0; }); }
    drawLanes(s.lanes, t, st); drawShades(s.shades, t, st);
    if (beaconSp) { beaconK += ((s.beacon ? 1 : 0) - beaconK) * Math.min(1, dt * 1.6); const fl = 0.85 + 0.15 * Math.sin(t * 11) * Math.sin(t * 7.3); beaconSp.material.opacity = beaconK * fl; beaconSp.scale.setScalar(0.1 + 5.5 * beaconK * fl);   // 봉화
      if (beaconK > 0.05 && dt > 0) { fxs.light(beaconAt[0], beaconAt[1] + 0.3, beaconAt[2], 1, 0.6, 0.25, 9 * beaconK, 0.15); if (lampB) { lampB.visible = true; lampB.rotation.y = t * 0.9; lampB.userData.mat.uniforms.uPow.value = 0.9 * beaconK; if (lampB.userData.glow) lampB.userData.glow.material.opacity = 0.6 * beaconK; } else for (let i = 0; i < 3; i++) P.emit(2, beaconAt[0] + rr(-0.22, 0.22), beaconAt[1], beaconAt[2] + rr(-0.22, 0.22), rr(-0.1, 0.1), rr(0.6, 1.5), rr(-0.1, 0.1), rr(0.5, 1.0), rr(0.35, 0.6), 0.05, 1.3, 1, rr(0.4, 0.7), 0.12, -0.3, 0.4, 0.3, 0, 0); } }
    // 뗏목 끌기: 우리 배 뒤에 상자 실은 뗏목과 밧줄
    if (s.tow && !tow) { const g = new Geo(); g.box(0, 0.0, 0, 0.3, 0.025, 0.2, lin([0.42, 0.27, 0.13])); [-0.07, 0, 0.07].forEach(q => g.box(0, 0.024, q, 0.31, 0.008, 0.045, lin([0.55, 0.37, 0.19]))); g.box(0, 0.032, 0, 0.11, 0.1, 0.11, lin([0.75, 0.52, 0.25])); g.box(0, 0.075, 0, 0.115, 0.018, 0.115, lin([0.2, 0.5, 0.2])); g.cyl([0.15, 0.04, 0], [0.37, 0.1, 0], 0.006, 0.006, lin([0.8, 0.68, 0.42]), 5); tow = new THREE.Mesh(g.build(), terrainMat); tow.frustumCulled = false; scene.add(tow); }
    if (tow) { tow.visible = !!s.tow; if (s.tow) { const tx = b.x - fwd[0] * 0.66, tz = bz - fwd[1] * 0.66; tow.position.set(tx, waveY(tx, tz, t, st) + 0.004, tz); tow.rotation.set(0.04 * Math.sin(t * 1.7), b.th, 0.03 * Math.sin(t * 2.1)); } }
    for (let i = ships.length; i < pool.length; i++) if (pool[i]) { pool[i].s.group.visible = pool[i].wake.mesh.visible = pool[i].foam.visible = false; pool[i].x = null; pool[i].wake.reset(); pool[i].s.body.init = false; }
    anchored.forEach(a => { floatShip(a.s, a.x, a.z, a.yaw, t, st, dt, 0, 0.9); a.s.glows.forEach(g => { g.material.opacity = pal.lamp; }); W.placeFoam(a.foam, a.x, a.z, a.yaw, 0.74 * SL, 0.25 * SL, 0.15); });
    bobbers.forEach(o => { const wv = wave(o.x, o.z, t, st); o.o.position.set(o.x, wv[0], o.z); const c = Math.cos(o.yaw), sn = Math.sin(o.yaw); o.o.rotation.set(Math.atan(-(wv[1] * sn + wv[2] * c)) * 0.5 * o.k, o.yaw, Math.atan(wv[1] * c - wv[2] * sn) * 0.5 * o.k); });
    if (beam) { beam.rotation.y = t * 0.7; beam.userData.mat.uniforms.uPow.value = 0.3 * pal.lamp * pal.lamp; if (beam.userData.glow) beam.userData.glow.material.opacity = 0.15 + 0.85 * pal.lamp; }
    pillar.visible = !!s.wp; if (s.wp) { pillar.position.set(s.wp.x, waveY(s.wp.x, -s.wp.y, t, st) * 0.5, -s.wp.y); pillar.rotation.y = t * 0.6; const k = 1 + 0.12 * Math.sin(t * 3); pillar.userData.ring.scale.set(k, k, 1); }

    // 카메라: 배 뒤 3인칭. 빨라지면 뒤·위로 빠지고 화각이 넓어진다
    if (cineKind === 'rescue') { if (!cineTgt) { let rx = s.flare ? s.flare.x : null, rz = s.flare ? -s.flare.y : 0; if (rx == null || Math.hypot(rx - b.x, rz - bz) < 0.42 || Math.hypot(rx - b.x, rz - bz) > 1.3) { rx = b.x + fwd[0] * 0.2 + fwd[1] * 0.42; rz = bz + fwd[1] * 0.2 - fwd[0] * 0.42; } cineTgt = { x: rx, z: rz, yaw: b.th + 0.5 }; }
      const ry = waveY(cineTgt.x, cineTgt.z, t, st), e = 0.12, sx = waveY(cineTgt.x + e, cineTgt.z, t, st) - waveY(cineTgt.x - e, cineTgt.z, t, st), sz = waveY(cineTgt.x, cineTgt.z + e, t, st) - waveY(cineTgt.x, cineTgt.z - e, t, st);
      raft.visible = true; raft.position.set(cineTgt.x, ry - 0.004, cineTgt.z); raft.rotation.set(sz / (2 * e) * 0.6, cineTgt.yaw, -sx / (2 * e) * 0.6);
      raftArms.forEach(a => { a.m.rotation.x = a.torch ? -0.25 + 0.12 * Math.sin(t * 2.3) : a.sd * (0.55 + 0.75 * Math.sin(t * (5.2 + (a.ph % 1.3)) + a.ph)); a.m.rotation.z = a.torch ? 0 : 0.25 * Math.sin(t * 3.1 + a.ph); });
      const tw = raft.localToWorld(v3.set(-0.015, 0.14, 0.03)), fl = 0.8 + 0.2 * Math.sin(t * 17) * Math.sin(t * 7.3); if (raft.userData.glow) { raft.userData.glow.position.set(-0.015, 0.13, 0.03); raft.userData.glow.material.opacity = fl; raft.userData.glow.scale.setScalar(0.42 + 0.06 * fl); }
      fxs.light(tw.x, tw.y, tw.z, 1, 0.5, 0.16, 3.4 * fl, 0.2);
      if (dt > 0) { torchAcc += dt * 26; while (torchAcc >= 1) { torchAcc -= 1; P.emit(2, tw.x + rr(-0.006, 0.006), tw.y, tw.z + rr(-0.006, 0.006), rr(-0.03, 0.03) + wind[0] * 0.3, rr(0.08, 0.26), rr(-0.03, 0.03) + wind[1] * 0.3, rr(0.3, 0.7), rr(0.022, 0.04), 0.006, 1.5, 1, rr(0.45, 0.75), 0.15, -0.1, 0.8, 0.5, 0, 1); } } }
    else raft.visible = false;
    { const q2 = s.steps2 && s.steps2.n > 0 ? s.steps2 : s.steps && s.steps.n > 0 ? s.steps : null; const nn = q2 ? Math.min(q2.n, 3) : 0, rg = q2 ? stepRange(q2, nn) : null; cam.topC = q2 ? { x: q2.x + nn / 2, z: -(q2.y + (rg[0] + rg[1]) / 2), r: Math.max(nn, rg[1] - rg[0]) / 2 + 1.1 } : null; if (s.topc) cam.topC = { x: s.topc[0], z: -s.topc[1], r: s.topc[2] }; su.uTop.value = cam.topK ? cam.topK * cam.topK * (3 - 2 * cam.topK) : 0; }
    if (me.sailMat.uniforms.uSee) { const want = !cineOn && (s.steps2 && s.steps2.n > 0 && !(cam.topK > 0.3) || (s.labels || []).some(m => m.far === 9 && Math.hypot(m.x - b.x, -m.y - bz) < 1.9)) ? 1 : 0, u = me.sailMat.uniforms.uSee; u.value += (want - u.value) * Math.min(1, dt * 4 + (dt <= 0 ? 1 : 0)); }
    cam.cineKind = cineKind; cam.cineTgt = cineKind === 'rescue' ? cineTgt : (cineKind === 'cave' || cineKind === 'chest') && prize ? prize : null;
    { const k = cam.deckK || 0; wheel.visible = k > 0.6 && !(cam.viewK > 0.15) && (cam.duel || 0) < 0.35 && !(cam.topK > 0.2); if (wheel.visible) { wheel.position.set(DECK.pos[0] + 0.05, DECK.pos[1] - 0.044, DECK.pos[2] * 0.6); wheel.rotation.z = -0.22; wheelRim.rotation.x = rud * 2.4; }
      if (me.hullMat) { if (me.br0 == null) me.br0 = me.hullMat.uniforms.uBright.value; me.hullMat.uniforms.uBright.value = me.br0 * (1 + DECK.light * k); } }
    me.group.updateMatrixWorld();
    const fovNow = cam.update(camera, s, { ship: me.group.matrixWorld, bodyP: me.body.p || 0, b, bz, sp, st, dt, t, key, bodyY: me.body.y, bodyR: me.body.r, rud, spray: s.spray || 0, w, h, whale: whaleMesh.visible ? whaleMesh.position : null, reef: hasReef, v3 });
    sky.position.copy(camera.position);
    const pxScale = ph / (2 * Math.tan(fovNow * Math.PI / 360));
    fxs.frame({ list: s.fx, t, dt, st, wind, ships: shipInfo, aim: s.aim, SL });

    // 살아 있는 바다: 고래, 돌고래, 갈매기 (맑은 날만)
    const calm = !noWhale && pal.life > 0.5 && st < 0.6 && key !== 'fog' && !key.startsWith('fog6') && key !== 'storm';
    whaleMesh.visible = false;
    if (calm) {
      if (!whale && t > whaleNext) { if (whaleNext === 0) whaleNext = t + 7; else { const sgn = Math.random() < 0.5 ? -1 : 1, a = b.th + sgn * (0.45 + Math.random() * 0.5), dd = 1.3 + Math.random() * 0.8; whale = { t0: t, x: b.x + Math.cos(a) * dd + fwd[0] * b.v * 2, z: bz - Math.sin(a) * dd + fwd[1] * b.v * 2, dir: b.th + sgn * 1.2 + Math.PI, up: false, down: false }; if (landAt.some(q => Math.hypot(q[0] - whale.x, q[1] - whale.z) < q[2])) { whale = null; whaleNext = t + 2; } } }
      if (whale) { const k = (t - whale.t0) / 3.6; if (k >= 1) { whale = null; whaleNext = t + 20 + Math.random() * 10; } else {
        const adv = (k - 0.5) * 0.95, wx = whale.x + Math.cos(whale.dir) * adv, wz = whale.z - Math.sin(whale.dir) * adv, hy = Math.sin(Math.PI * k) * 0.66 - 0.24;
        whaleMesh.visible = true; whaleMesh.position.set(wx, hy, wz); whaleMesh.rotation.set(Math.sin(k * 5) * 0.5, whale.dir, Math.cos(Math.PI * k) * 1.15); whaleMesh.scale.setScalar(1.7);
        // 솟을 때와 떨어질 때의 물기둥, 공중에서 몸에서 흘러내리는 물, 꼬리가 치는 물보라
        if (k > 0.1 && !whale.up) { whale.up = true; fxs.column(wx, wz, t, st, 1.0); try { window.dispatchEvent(new CustomEvent('sea3:whale')); if (typeof Sound !== 'undefined' && Sound.whale) Sound.whale(); } catch (e) {} } // Sound는 audio.js의 전역 const라 window.Sound가 아니라 이름으로 직접 본다
        if (k > 0.8 && !whale.down) { whale.down = true; fxs.column(wx, wz, t, st, 1.7); for (let i = 0; i < 70; i++) { const a = whale.dir + Math.PI + rr(-0.9, 0.9), o = rr(0.3, 1.0); P.drop(wx, 0.03, wz, Math.cos(a) * o, rr(0.3, 1.0), -Math.sin(a) * o, rr(0.6, 1.2), rr(0.016, 0.036)); } }
        if (k > 0.14 && k < 0.8 && dt > 0) for (let i = 0; i < 3; i++) { const o = rr(-0.4, 0.4); P.drop(wx + Math.cos(whale.dir) * o, hy + rr(-0.06, 0.06), wz - Math.sin(whale.dir) * o, rr(-0.08, 0.08), rr(-0.1, 0.15), rr(-0.08, 0.08), rr(0.5, 0.9), rr(0.014, 0.03)); } } }
      if (!dol && !cam.isDuel && t > dolNext) { if (dolNext === 0) dolNext = t + 14; else dol = { t0: t, side: Math.random() < 0.5 ? -1 : 1 }; }
    } else { whale = null; dol = null; }
    dolphins.forEach((m, i) => { m.visible = false; if (!dol) return; const k = (t - dol.t0 - i * 0.35) / 1.25; if (k > 4) { if (i === 2) { dol = null; dolNext = t + 17 + Math.random() * 12; } return; } if (k < 0) return;
      const f = k % 1, out = 0.75 + i * 0.12, ahead = 1.0 + 0.14 * i + f * 0.12, x = b.x + fwd[0] * ahead - fwd[1] * out * dol.side, z = bz + fwd[1] * ahead + fwd[0] * out * dol.side, y = waveY(x, z, t, st) + Math.sin(Math.PI * f) * 0.11 - 0.035;
      m.visible = true; m.position.set(x, y, z); m.rotation.set(0, b.th, Math.cos(Math.PI * f) * 0.95);
      if ((f < 0.08 || f > 0.92) && dt > 0) for (let q = 0; q < 3; q++) P.drop(x, y + 0.02, z, rr(-0.14, 0.14), rr(0.12, 0.34), rr(-0.14, 0.14), rr(0.4, 0.7), rr(0.01, 0.02)); });
    gulls.update(t, dt, b.x + fwd[0] * 2.3, bz + fwd[1] * 2.3, calm, camera.position);

    // 물보라: 뱃머리가 가르는 물(속력만큼), 파도 마루를 칠 때 터지는 큰 물보라와 물안개
    { const side = [-fwd[1], fwd[0]], bowX = b.x + fwd[0] * 0.26 * SL, bowZ = bz + fwd[1] * 0.26 * SL, by = waveY(bowX, bowZ, t, st), am = 0.45 + 1.5 * st;
      const turnS = Math.max(-1, Math.min(1, rud * 1.4)) * sp;   // 도는 쪽의 바깥으로 물이 터진다
      const rise = dt > 0 && bowPrev != null ? (by - bowPrev) / dt : 0; bowPrev = by;
      const burst = (n, k) => { wingK = Math.max(wingK, k); fxs.rip.add(bowX, bowZ, 0.05, 0.5 * k, 1.3, 0.12, 0.08, 0.8); if (k > 0.75) lens(k); for (let i = 0; i < n; i++) { const sg = R() < 0.5 ? -1 : 1, back = R() * 0.12 * SL, out = rr(0.08, 0.62) * k, up = rr(0.25, 0.85) * Math.sqrt(k), fw = b.v * 0.8 + rr(-0.02, 0.22);
          P.drop(bowX - fwd[0] * back + side[0] * sg * 0.03, by + 0.02, bowZ - fwd[1] * back + side[1] * sg * 0.03, side[0] * sg * out + fwd[0] * fw, up, side[1] * sg * out + fwd[1] * fw, rr(0.6, 1.2), rr(0.016, 0.04)); }
        for (let i = 0; i < n / 7; i++) { const sg = R() < 0.5 ? -1 : 1, out = rr(0.05, 0.3) * k; P.mist(bowX + side[0] * sg * 0.03, by + 0.04, bowZ + side[1] * sg * 0.03, side[0] * sg * out + fwd[0] * b.v * 0.6, rr(0.12, 0.4), side[1] * sg * out + fwd[1] * b.v * 0.6, rr(0.8, 1.5), 0.08, rr(0.25, 0.42) * Math.sqrt(k), 0.4); } };
      if (dt > 0) {
        const fast = Math.max(0, (sp - 0.72) / 0.28); sprayAcc += dt * sp * sp * (130 + 210 * st) * (1 + 1.3 * fast) * (1 + 1.4 * Math.abs(rud)) * (qLevel > 1 ? 0.5 : 1);
        while (sprayAcc >= 1) { sprayAcc -= 1; const sg = R() < 0.5 + 0.36 * turnS ? 1 : -1, back = R() * 0.17 * SL, out = rr(0.07, 0.3) * (1 + 0.7 * Math.max(0, sg * turnS)) * (0.55 + sp) * (1 + 0.5 * fast), up = rr(0.1, 0.4) * (0.5 + 0.5 * sp + 0.5 * st);
          P.drop(bowX - fwd[0] * back + side[0] * sg * (0.022 + back * 0.12), by + 0.012, bowZ - fwd[1] * back + side[1] * sg * (0.022 + back * 0.12), side[0] * sg * out + fwd[0] * b.v * 0.75, up, side[1] * sg * out + fwd[1] * b.v * 0.75, rr(0.4, 0.85), rr(0.011, 0.026)); }
        wingK *= Math.exp(-dt / 0.45); wing.visible = sp > 0.08 && !(s.big > 1); wing.position.set(b.x, 0, bz); wing.rotation.y = b.th;
        { const u = wing.material.uniforms, H = (0.012 + 0.075 * sp * sp + 0.02 * st * sp) * (1 + 1.1 * wingK) * (1 + 0.35 * Math.max(-0.6, Math.min(1.4, rise / (0.12 * am)))); u.uH.value += (H - u.uH.value) * Math.min(1, dt * 7); u.uLen.value = SL; u.uTurn.value += (turnS * 0.6 - u.uTurn.value) * Math.min(1, dt * 3); u.uFlow.value += dt * (0.5 + 1.3 * sp); }
        mistAcc += dt * sp * (16 + 24 * st) * (1 + Math.abs(turnS));
        while (mistAcc >= 1) { mistAcc -= 1; const sg = R() < 0.5 ? -1 : 1; P.mist(bowX + side[0] * sg * 0.03, by + 0.03, bowZ + side[1] * sg * 0.03, side[0] * sg * rr(0.05, 0.16) + fwd[0] * b.v * 0.6, rr(0.04, 0.14), side[1] * sg * rr(0.05, 0.16) + fwd[1] * b.v * 0.6, rr(0.7, 1.2), 0.05, rr(0.14, 0.24), 0.26); }
        slamCd -= dt;
        if (rise > 0.115 * am && sp > 0.35 && slamCd <= 0) { slamCd = 1.0; const k = Math.min(1.25, rise / (0.2 * am)) * sp * (0.55 + 0.5 * st); burst(Math.round(70 * k * (0.5 + st)), k); }
      }
      if ((s.spray || 0) > 0.9 && !sprayOn) { burst(190, 1.15); slamCd = 0.8; }
      sprayOn = (s.spray || 0) > 0.9; }
    // 바위에 부딪힘: 물기둥과 나무 조각
    if (s.bump && s.bump.n !== bumpN) { bumpN = s.bump.n; const cx = s.bump.x, cz = -s.bump.y; const ax = cx - b.x, az = cz - bz, al = Math.hypot(ax, az) || 1, nx = -az / al, nz = ax / al;
      for (const q of [-1, 0, 1]) fxs.column(cx - ax / al * 0.1 + nx * q * 0.27, cz - az / al * 0.1 + nz * q * 0.27, t, st, q ? 0.62 : 0.8); lens(1);   // 배 양옆으로도 솟아 뒤에서 잘 보인다
      for (let i = 0; i < 16; i++) { const a = R() * 6.283, o = rr(0.15, 0.7), c2 = rr(0.5, 1); P.emit(3, cx, 0.12, cz, Math.cos(a) * o, rr(0.4, 1.2), Math.sin(a) * o, rr(0.9, 1.5), rr(0.02, 0.05), 0.02, 1, 0.42 * c2, 0.27 * c2, 0.15 * c2, 2.2, 0.4, 0.1, rr(-9, 9), rr(0.2, 0.6), 0); } }
    // 암초에 부서지는 파도: 가까운 바위에서 흰 물보라가 터져, 어두운 바다에서도 바위 자리가 보인다
    if (reefPts.length && dt > 0) { reefAcc += dt * (3 + 9 * st);
      while (reefAcc >= 1) { reefAcc -= 1; const q = reefPts[Math.floor(R() * reefPts.length)]; if (Math.hypot(q[0] - b.x, q[1] - bz) > 5) continue; const y = waveY(q[0], q[1], t, st), a0 = R() * 6.283, k = 0.6 + 0.6 * st;
        for (let i = 0; i < 12; i++) { const a = a0 + rr(-1.2, 1.2), o = rr(0.05, 0.3); P.drop(q[0] + Math.cos(a) * 0.05, y + 0.02, q[1] + Math.sin(a) * 0.05, Math.cos(a) * o, rr(0.3, 0.9) * k, Math.sin(a) * o, rr(0.5, 1.0), rr(0.016, 0.034)); }
        for (let i = 0; i < 3; i++) P.mist(q[0], y + 0.05, q[1], rr(-0.1, 0.1), rr(0.1, 0.35) * k, rr(-0.1, 0.1), rr(0.9, 1.6), 0.08, rr(0.25, 0.4), 0.45); } }
    // 도착 장면: 보물·동굴이 환하게 빛나고 금빛 반짝이가 피어오른다
    if (prize) { const ck = cineT != null ? Math.min(1, cineT / 1.5) : 0, pulse = 0.8 + 0.2 * Math.sin(t * 3.1);
      if (prize.glow) { prize.glow.material.opacity = (0.22 + 0.78 * ck) * pulse; prize.glow.scale.setScalar(prize.sc * (1 + (prize.kind === 'cave' ? 0.35 + 7 * (prize.fin || 0) : 0.9) * ck) * (0.95 + 0.05 * pulse)); }
      if (ck > 0 && dt > 0) { prizeAcc += dt * 16 * ck; while (prizeAcc >= 1) { prizeAcc -= 1; const a = R() * 6.283, o = rr(0, 0.07); P.emit(2, prize.x + Math.cos(a) * o, prize.y + rr(-0.03, 0.05), prize.z + Math.sin(a) * o, rr(-0.03, 0.03), rr(0.06, 0.22), rr(-0.03, 0.03), rr(0.6, 1.3), rr(0.03, 0.05), 0.07, 1.5, 1, rr(0.7, 0.9), 0.3, 0, 0.6, 0.3, rr(-1, 1), 1); } }
      if (ck > 0) fxs.light(prize.x + (prize.dx || 0) * 0.12, prize.y + 0.05, prize.z + (prize.dz || 0) * 0.12, 1, 0.7, 0.3, (prize.kind === 'cave' ? 2.2 : 0.9) * ck * pulse, 0.15);
      if (prize.refl) { prize.refl.material.opacity = (0.12 + 0.6 * ck) * pulse; prize.refl.position.y = waveY(prize.refl.position.x, prize.refl.position.z, t, st) * 0.7 + 0.035; }
      if (prize.shaft) prize.shaft.material.opacity = 0.55 * (cineKind === 'cave' ? clear : 0) * (0.9 + 0.1 * pulse); }
    // 날씨: 비와 빗방울, 번개, 안개 띠, 빛줄기
    rainFx.update(Math.max(s.rain || 0, st < 0.45 ? 0 : Math.min(1, (st - 0.4) * 1.8)), wind, b.x, bz, pxScale);
    bolt.update(flash, t, camera, pw, ph, s.bolt);
    fogBanks.update(key === 'fog' || key.startsWith('fog6') ? 1 - (cineKind === 'rescue' ? clear : 0) : 0, dt, wind, camera.position);
    rays.update(pal.ray * (1 - Math.min(1, st * 1.5)) + (cineKind === 'rescue' ? 1.0 : cineKind === 'cave' ? 1.2 : 0) * clear, camera);
    fxs.end(pxScale);

    renderer.render(scene, camera);
    if (broken) { ok = false; return false; }

    // ----- 2D 덧그림: 이름표, 조명탄, 경고 문구, 가장자리 어둡게 -----
    fg.clearRect(0, 0, w, h);
    fg.font = '15px "Gowun Dodum", sans-serif'; fg.textAlign = 'center';
    const placed = [], own = !cam.gone || cineOn ? project(b.x, 0.4, bz, w, h) : null; (s.labels || []).slice().reverse().forEach(m => { const q = project(m.x, m.h || 0.45, -m.y, w, h); if (q && own && !s.topdown && Math.abs(q[0] - own[0]) < w * 0.17 && Math.hypot(m.x - b.x, m.y - b.y) > 0.3) return; if (!q || q[2] > (m.far || (key === 'fog' ? 2.2 : 3.4))) return; let tw = fg.measureText(m.name).width + 14; const q0 = q[0]; let nm = m.name; if (s.hud) q[1] = Math.max(q[1], h * (cam.isDuel ? 0.15 : 0.085)); q[0] = clearHud(q0, q[1], tw / 2, s.hud, w, h); if (q[0] > 0 && Math.abs(q[0] - q0) > 34) { nm = q0 > q[0] ? nm + ' ▶' : '◀ ' + nm; tw += 24; q[0] = clearHud(q0, q[1], tw / 2, s.hud, w, h); }   // 계기판 때문에 밀린 이름표는 배가 있는 쪽을 가리킨다
      for (let k = 0; k < 4; k++) { const o = placed.find(r => Math.abs(r[0] - q[0]) < (r[2] + tw) / 2 + 4 && Math.abs(r[1] - q[1]) < 26); if (!o) break; q[1] = o[1] - 27; } placed.push([q[0], q[1], tw]);   // 이름표끼리 겹치면 위로 쌓는다
      fg.fillStyle = m.bg || 'rgba(2,10,20,0.6)'; fg.fillRect(q[0] - tw / 2, q[1] - 20, tw, 24); fg.fillStyle = m.color || '#eaf7fb'; fg.fillText(nm, q[0], q[1] - 3); });
    chains.forEach((m, i) => { m.visible = !(s.broken > i); });
    // s.over: 장면 위에 그리는 빛 선·점·글자 (포탄 길, 꼭대기 깃대, 아치 눈금). 자리는 해도 [x, y, 높이]
    (s.over || []).forEach(o => { const Q = o.pts.map(p => project(p[0], p[2] || 0, -p[1], w, h)); if (o.type === 'beam') { const [A, B] = Q; if (!A || !B) return; const dx = B[0] - A[0], dy = B[1] - A[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L * (o.w || 60), ny = dx / L * (o.w || 60); fg.save(); fg.globalCompositeOperation = 'lighter'; let gr = fg.createLinearGradient(A[0], A[1], B[0], B[1]); gr.addColorStop(0, 'rgba(255,214,120,0.85)'); gr.addColorStop(1, 'rgba(255,214,120,0.16)'); fg.fillStyle = gr; fg.beginPath(); fg.moveTo(A[0], A[1]); fg.lineTo(B[0] + nx, B[1] + ny); fg.lineTo(B[0] - nx, B[1] - ny); fg.closePath(); fg.fill(); [[A, 46, 0.95], [B, (o.w || 60) * 1.3, 0.3]].forEach(([p, r, al]) => { gr = fg.createRadialGradient(p[0], p[1], 0, p[0], p[1], r); gr.addColorStop(0, `rgba(255,232,170,${al})`); gr.addColorStop(1, 'rgba(255,200,90,0)'); fg.fillStyle = gr; fg.beginPath(); fg.arc(p[0], p[1], r, 0, 6.3); fg.fill(); }); fg.restore(); }
      else if (o.type === 'line') { let on = false; fg.save(); fg.beginPath(); Q.forEach(q => { if (!q) { on = false; return; } if (on) fg.lineTo(q[0], q[1]); else fg.moveTo(q[0], q[1]); on = true; }); fg.lineJoin = fg.lineCap = 'round'; if (o.dash) fg.setLineDash(o.dash); fg.strokeStyle = 'rgba(20,10,3,0.55)'; fg.lineWidth = (o.w || 3) + 3; if (!o.bare) fg.stroke(); fg.strokeStyle = o.color; fg.lineWidth = o.w || 3; if (o.glow) { fg.shadowColor = o.color; fg.shadowBlur = 14; } fg.stroke(); fg.restore(); }
      else if (Q[0]) { const [X, Y] = Q[0]; if (o.type === 'fog') { const r = (o.r || 1) * h / Math.max(0.6, Q[0][2] || 1), al = o.a == null ? 0.5 : o.a, gr = fg.createRadialGradient(X, Y, 0, X, Y, r); gr.addColorStop(0, `rgba(232,226,236,${al})`); gr.addColorStop(0.5, `rgba(232,226,236,${al * 0.62})`); gr.addColorStop(1, 'rgba(232,226,236,0)'); fg.fillStyle = gr; fg.fillRect(X - r, Y - r, 2 * r, 2 * r); }
        else if (o.type === 'barrel') { const z = o.size || 30, w = z * 0.42; fg.save(); fg.strokeStyle = 'rgba(30,14,4,0.95)'; fg.lineWidth = 2.5; fg.fillStyle = '#a5652c'; fg.beginPath(); fg.moveTo(X - w * 0.8, Y - z / 2); fg.quadraticCurveTo(X - w * 1.35, Y, X - w * 0.8, Y + z / 2); fg.lineTo(X + w * 0.8, Y + z / 2); fg.quadraticCurveTo(X + w * 1.35, Y, X + w * 0.8, Y - z / 2); fg.closePath(); fg.fill(); fg.stroke(); fg.fillStyle = '#4a4038'; [-0.26, 0.2].forEach(k => fg.fillRect(X - w * 1.02, Y + z * k, w * 2.04, z * 0.09)); fg.fillStyle = '#c98a48'; fg.beginPath(); fg.ellipse(X, Y - z / 2, w * 0.8, z * 0.12, 0, 0, 6.3); fg.fill(); fg.stroke(); fg.restore(); }
        else if (o.type === 'crate') { const z = o.size || 30, q = z * 0.16; fg.save(); fg.fillStyle = o.color; fg.strokeStyle = 'rgba(40,20,6,0.95)'; fg.lineWidth = 2.5; fg.fillRect(X - z / 2, Y - z / 2, z, z); fg.strokeRect(X - z / 2, Y - z / 2, z, z); fg.lineWidth = 1.6; [-1, 1].forEach(k => { fg.beginPath(); fg.moveTo(X - z / 2, Y + k * q); fg.lineTo(X + z / 2, Y + k * q); fg.stroke(); }); fg.fillStyle = 'rgba(40,20,6,0.35)'; fg.fillRect(X - z / 2, Y - z / 2, z * 0.16, z); fg.fillRect(X + z / 2 - z * 0.16, Y - z / 2, z * 0.16, z); if (o.lid) { fg.fillStyle = '#6b431d'; fg.fillRect(X - z * 0.58, Y - z * 0.64, z * 1.16, z * 0.24); fg.strokeRect(X - z * 0.58, Y - z * 0.64, z * 1.16, z * 0.24); } fg.restore(); }
        else if (o.type === 'dot') { fg.save(); fg.fillStyle = o.color; fg.strokeStyle = 'rgba(20,10,3,0.8)'; fg.lineWidth = 2.5; if (o.glow) { fg.shadowColor = o.color; fg.shadowBlur = 16; } fg.beginPath(); fg.arc(X, Y, o.r || 6, 0, 6.3); fg.stroke(); fg.fill(); fg.restore(); }
        else { fg.font = '700 ' + (o.size || 20) + 'px "Jua", "Gowun Dodum", sans-serif'; fg.textAlign = 'center'; fg.lineJoin = 'round'; fg.lineWidth = 5; fg.strokeStyle = 'rgba(20,10,3,0.85)'; const y = o.keepX && s.hud ? Math.max(h * 0.135, Y + (o.dy || 0)) : Y + (o.dy || 0), x = o.keepX ? X : clearHud(X + (o.dx || 0), y, fg.measureText(o.text).width / 2, s.hud, w, h); fg.strokeText(o.text, x, y); fg.fillStyle = o.color; fg.fillText(o.text, x, y); fg.font = '15px "Gowun Dodum", sans-serif'; } } });
    if (s.flare && cineT != null) { // 조명탄
      const up = Math.min(1, cineT / 2.2), q = project(s.flare.x, 0.3 + up * 1.5, -s.flare.y, w, h);
      if (q) { const fr = fg.createRadialGradient(q[0], q[1], 0, q[0], q[1], 230); fr.addColorStop(0, 'rgba(255,240,220,0.95)'); fr.addColorStop(0.08, 'rgba(255,90,60,0.75)'); fr.addColorStop(1, 'rgba(255,60,40,0)'); fg.fillStyle = fr; fg.fillRect(0, 0, w, h); }
      fg.fillStyle = `rgba(255,70,40,${0.1 * up})`; fg.fillRect(0, 0, w, h);
    }
    // 전속일 때: 화면 가장자리를 스치는 바람 줄무늬
    { const fast = Math.max(0, (sp - 0.7) / 0.3) * (cineOn || cam.topK > 0.1 ? 0 : 1); if (fast > 0.02 && dt > 0) { if (streak.length < 16 && R() < dt * 26 * fast) { const side = R() < 0.5 ? -1 : 1, a = (side < 0 ? Math.PI : 0) + rr(-0.75, 0.75); streak.push({ a, r: rr(0.36, 0.5), life: 0, len: rr(0.05, 0.12) }); } }
      if (streak.length) { fg.lineCap = 'round'; const cx = w / 2, cy = h * 0.46, m = Math.hypot(w, h); for (let i = streak.length - 1; i >= 0; i--) { const q = streak[i]; q.life += dt / 0.42; q.r += dt * 0.5; if (q.life >= 1) { streak.splice(i, 1); continue; } const al = Math.sin(Math.PI * q.life) * 0.22 * Math.max(fast, 0.3), r0 = q.r * m, r1 = (q.r + q.len) * m; fg.strokeStyle = 'rgba(235,245,255,' + al.toFixed(3) + ')'; fg.lineWidth = 1.3; fg.beginPath(); fg.moveTo(cx + Math.cos(q.a) * r0, cy + Math.sin(q.a) * r0 * 0.62); fg.lineTo(cx + Math.cos(q.a) * r1, cy + Math.sin(q.a) * r1 * 0.62); fg.stroke(); } } }
    if (s.alert) { fg.font = '700 34px "Gowun Dodum", sans-serif'; fg.textAlign = 'center'; fg.lineJoin = 'round'; fg.shadowColor = 'rgba(0,0,0,0.75)'; fg.shadowBlur = 10; fg.lineWidth = 5; fg.strokeStyle = 'rgba(12,8,4,0.9)'; fg.strokeText(s.alert, w * 0.42, h * 0.2); fg.shadowBlur = 0; fg.shadowColor = 'transparent'; fg.fillStyle = 'rgba(255,224,140,' + (0.78 + 0.22 * Math.sin(t * 14)) + ')'; fg.fillText(s.alert, w * 0.42, h * 0.2); }
    const vg = fg.createRadialGradient(w / 2, h / 2, h * 0.35, w / 2, h / 2, h * 0.85); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, `rgba(0,0,0,${0.16 + 0.36 * Math.min(1, st)})`); fg.fillStyle = vg; fg.fillRect(0, 0, w, h);
    if (flash > 0) { fg.fillStyle = `rgba(215,230,255,${Math.min(1, flash) * 0.16})`; fg.fillRect(0, 0, w, h); }
    return true;
  }

  // 셰이더가 실제로 컴파일되는지 작은 화면으로 먼저 그려 본다 (안 되면 예전 화면으로 남는다)
  renderer.setSize(32, 18, false);
  sceneFn({ marks: [{ kind: 'buoy', x: 1, y: 1 }], reef: [[2, 2], [2.5, 2]] });
  setPalette('day', 0); camera.position.set(0, 0.5, 1.5); camera.lookAt(0, 0.2, 0); camera.updateMatrixWorld(true);
  // 평소에 숨어 있는 효과도 모두 한 번 그려서 셰이더를 미리 컴파일한다
  pillar.visible = true; whaleMesh.visible = true;
  for (let k = 0; k < 5; k++) P.emit(k, 0, 0.2, 0, 0, 0, 0, 1, 0.1, 0.1, 1, 1, 1, 1); fxs.rip.add(0, 0, 0.1, 0.3, 1); fxs.frame({ list: null, t: 0, dt: 0.016, st: 0, wind, ships: [], SL }); fxs.end(100);
  rainFx.update(1, wind, 0, 0, 100); fogBanks.update(1, 0, wind, camera.position); rays.update(1, camera); gulls.update(0, 0, 0, 0, true);
  bolt.strike(camera); bolt.on = true; bolt.update(0.9, 0, camera, 32, 18); getOther(0, 'rival'); W.placeFoam(pool[0].foam, 0, 0, 0, 1, 1, 0);
  renderer.render(scene, camera); pillar.visible = false; whaleMesh.visible = false; palKey = null;
  fxs.reset(); gulls.reset(); bolt.on = false; bolt.update(0, 0, camera, 32, 18); rainFx.update(0, wind, 0, 0, 100); fogBanks.update(0, 0, wind, camera.position); rays.update(0, camera);
  pool[0].s.group.visible = pool[0].wake.mesh.visible = pool[0].foam.visible = false;
  if (broken) throw new Error('셰이더 컴파일 실패');
  return { scene: sceneFn, render: renderFn, wave, get ok() { return ok && !broken; }, debug: { DECK, cam, renderer, scene, camera, D, K, me, fxs } };
}
