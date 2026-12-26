// 파도 식: 셰이더와 자바스크립트가 똑같은 식을 쓴다 (배가 물 위에 정확히 뜨도록).
// 높이는 사인 합, 수평으로는 마루 쪽으로 조금 끌어당겨(Gerstner) 마루를 뾰족하게 만든다.
export const WAVES = [ // 방향x, 방향z, 파수, 진폭, 속도
  [0.96, 0.29, 2.2, 0.055, 1.3], [-0.37, 0.93, 3.1, 0.035, 1.7],
  [0.71, -0.71, 5.3, 0.018, 2.4], [0.2, 0.98, 9.0, 0.008, 3.3],
];
export const CHOP = 0.75; // 마루를 뾰족하게 만드는 정도

const amp = s => 0.45 + 1.5 * s;

// 끌어당기기 전 좌표 p에서의 높이와 기울기
function raw(x, z, t, s, o) {
  let h = 0, dx = 0, dz = 0, ox = 0, oz = 0; const am = amp(s);
  for (let i = 0; i < WAVES.length; i++) {
    const w = WAVES[i], ph = (w[0] * x + w[1] * z) * w[2] + t * w[4], a = w[3] * am, c = Math.cos(ph);
    h += a * Math.sin(ph); dx += a * w[2] * w[0] * c; dz += a * w[2] * w[1] * c; ox += a * w[0] * c; oz += a * w[1] * c;
  }
  o[0] = h; o[1] = dx; o[2] = dz; o[3] = ox * CHOP; o[4] = oz * CHOP;
}
const tmp = [0, 0, 0, 0, 0];
// 실제 위치 (x, z)의 수면 높이와 기울기 → [높이, dH/dx, dH/dz]
export function wave(x, z, t, s) {
  raw(x, z, t, s, tmp);
  const px = x - tmp[3], pz = z - tmp[4];
  raw(px, pz, t, s, tmp);
  raw(x - tmp[3], z - tmp[4], t, s, tmp);
  return [tmp[0], tmp[1], tmp[2]];
}
// 할당 없이 높이만
// (매 장면 수천 번 부르므로 필요한 값만 계산한다. 결과는 wave()[0]과 같다)
const KX = WAVES.map(w => w[0] * w[2]), KZ = WAVES.map(w => w[1] * w[2]), OX = WAVES.map(w => w[0] * w[3] * CHOP), OZ = WAVES.map(w => w[1] * w[3] * CHOP), WA = WAVES.map(w => w[3]), WV = WAVES.map(w => w[4]), WN = WAVES.length;
export function waveY(x, z, t, s) {
  const am = amp(s); let px = x, pz = z;
  for (let r = 0; r < 2; r++) {
    let ox = 0, oz = 0;
    for (let i = 0; i < WN; i++) { const c = Math.cos(KX[i] * px + KZ[i] * pz + t * WV[i]); ox += OX[i] * c; oz += OZ[i] * c; }
    px = x - ox * am; pz = z - oz * am;
  }
  let h = 0; for (let i = 0; i < WN; i++) h += WA[i] * Math.sin(KX[i] * px + KZ[i] * pz + t * WV[i]);
  return h * am;
}

const f = (v, n) => v.toFixed(n == null ? 4 : n);
// GLSL: uT(시간), uS(폭풍 세기) uniform이 선언돼 있어야 한다
export const WAVE_GLSL = `
float wAmp(){ return 0.45 + 1.5 * uS; }
// p: 끌어당기기 전 좌표. d: 기울기, o: 수평 이동량, j: 야코비안(xx, xz, zz)
float waveRaw(vec2 p, out vec2 d, out vec2 o, out vec3 j){
  float h = 0.0; d = vec2(0.0); o = vec2(0.0); j = vec3(1.0, 0.0, 1.0); float am = wAmp();
  ${WAVES.map(w => `{ vec2 k = vec2(${f(w[0])}, ${f(w[1])}); float ph = dot(k, p) * ${f(w[2])} + uT * ${f(w[4])}; float a = ${f(w[3], 5)} * am; float sn = sin(ph), cs = cos(ph);
    h += a * sn; d += a * ${f(w[2])} * k * cs; o += a * k * cs; float q = ${f(CHOP)} * a * ${f(w[2])} * sn; j -= q * vec3(k.x * k.x, k.x * k.y, k.y * k.y); }`).join('\n  ')}
  o *= ${f(CHOP)};
  return h;
}
// 실제 위치 X의 수면 높이 (자바스크립트의 wave()와 같은 식)
float seaH(vec2 X){
  vec2 d, o; vec3 j;
  waveRaw(X, d, o, j); vec2 p = X - o;
  waveRaw(p, d, o, j); p = X - o;
  return waveRaw(p, d, o, j);
}
`;
