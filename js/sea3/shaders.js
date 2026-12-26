// 바다·하늘·물체 셰이더. 모든 재질이 같은 빛·안개·톤매핑 식을 함께 쓴다.
import * as THREE from '../../vendor/three/build/three.module.js';
import { WAVE_GLSL } from './waves.js';

// 모든 재질이 함께 쓰는 uniform (값 객체를 그대로 공유한다)
export const U = {
  uT: { value: 0 }, uS: { value: 0 }, uFlash: { value: 0 }, uFogD: { value: 0.02 }, uExpo: { value: 1 },
  uHor: { value: new THREE.Vector3() }, uZen: { value: new THREE.Vector3() }, uSunCol: { value: new THREE.Vector3() },
  uL: { value: new THREE.Vector3(0, 1, 0) }, uAmb: { value: new THREE.Vector3() }, uNoise: { value: null },
  uPLP: { value: new THREE.Vector3() }, uPLC: { value: new THREE.Vector3() }, // 포구 섬광·불길의 점광(위치, 색×세기)
  uBolt: { value: new THREE.Vector4(0, 1, 0, 0) }, // 번개가 친 쪽(방향, 세기)
};
const share = extra => Object.assign({}, U, extra || {});

const COMMON = `
uniform float uT, uS, uFlash, uFogD, uExpo;
uniform vec3 uHor, uZen, uSunCol, uL, uAmb, uPLP, uPLC;
uniform sampler2D uNoise;
vec3 pointLit(vec3 wpos){ vec3 d = uPLP - wpos; return uPLC / (1.0 + dot(d, d) * 20.0); }
vec3 skyBase(vec3 d){
  float y = max(d.y, 0.0);
  vec3 c = mix(uHor, uZen, pow(y, 0.42));
  float s = max(dot(d, uL), 0.0);
  c += uSunCol * (pow(s, 6.0) * 0.10 + pow(s, 48.0) * 0.28);
  return c + uFlash * vec3(0.55, 0.62, 0.8);
}
vec3 fogColor(vec3 dir){ return skyBase(normalize(vec3(dir.x, 0.015, dir.z))); }
vec3 applyFog(vec3 col, vec3 wpos, float keep){
  vec3 v = wpos - cameraPosition; float dist = length(v);
  float f = (1.0 - exp(-dist * uFogD)) * (1.0 - keep);
  return mix(col, fogColor(v / dist), f);
}
vec3 finish(vec3 c){
  c *= uExpo;
  c = clamp((c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14), 0.0, 1.0);
  return pow(c, vec3(0.4545));
}
`;

// ---------- 하늘 ----------
export function skyMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: share({ uStar: { value: 0 }, uCov: { value: 0.5 }, uCloudLit: { value: new THREE.Vector3(1, 1, 1) }, uCloudDark: { value: new THREE.Vector3(0.5, 0.55, 0.6) } }),
    side: THREE.BackSide, depthWrite: false, depthTest: true, // 맨 뒤 깊이로 마지막에 그려, 바다·배에 가려지는 화소는 계산하지 않는다
    vertexShader: `varying vec3 vDir; void main(){ vDir = position; vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = (projectionMatrix * p).xyww; }`,
    fragmentShader: `precision highp float; varying vec3 vDir; uniform float uStar; uniform float uCov; uniform vec3 uCloudLit, uCloudDark; uniform vec4 uBolt; ${COMMON}
      float cloudN(vec2 uv){ return texture2D(uNoise, uv).b * 0.58 + texture2D(uNoise, uv * 2.63 + vec2(uT * 0.004, 0.31)).b * 0.3 + texture2D(uNoise, uv * 6.7 - vec2(0.17, uT * 0.006)).a * 0.16; }
      void main(){
        vec3 d = normalize(vDir);
        vec3 col = skyBase(d);
        // 별밤: 크고 작은 별과 은하수. 별마다 따로 깜박인다
        if (uStar > 0.01 && d.y > 0.0) {
          float up = smoothstep(0.02, 0.22, d.y), mw = exp(-pow(dot(d, normalize(vec3(0.55, -0.45, 0.7))) * 4.2, 2.0)), dust = texture2D(uNoise, d.xz * 0.6 + d.y * 0.3).b;
          col += uStar * up * mw * (0.25 + 1.1 * dust * dust) * vec3(0.10, 0.13, 0.24);
          for (int k = 0; k < 2; k++) {
            float sc = k == 0 ? 46.0 : 95.0; vec3 q = d * sc, c = floor(q), f = fract(q) - 0.5; float h = fract(sin(dot(c, vec3(127.1, 311.7, 74.7))) * 43758.5453), h2 = fract(h * 517.3);
            float on = step(k == 0 ? 0.962 : 0.93 - 0.05 * mw, h), r = length(f - (vec3(h2, fract(h * 91.7), fract(h * 33.1)) - 0.5) * 0.35);
            col += uStar * up * on * smoothstep(k == 0 ? 0.22 : 0.2, 0.02, r) * (0.7 + 0.3 * sin(uT * (1.5 + 3.0 * h2) + h2 * 40.0)) * mix(vec3(0.75, 0.86, 1.25), vec3(1.25, 1.0, 0.72), h2) * (k == 0 ? 1.5 : 0.55);
          }
        }
        float s = max(dot(d, uL), 0.0);
        col += uSunCol * (smoothstep(0.9993, 0.9997, s) * 6.0 + pow(s, 700.0) * 1.2);
        if (d.y > 0.0) {
          vec2 uv = d.xz / (d.y + 0.16) * 0.075 + vec2(uT * 0.0035, uT * 0.0012);
          float n = cloudN(uv);
          float lo = 1.0 - uCov;
          float cl = smoothstep(lo - 0.02, lo + 0.26, n) * smoothstep(0.0, 0.16, d.y);
          float n2 = cloudN(uv + normalize(uL.xz + 0.0001) * 0.012);
          float lit = clamp(0.55 + (n - n2) * 7.0, 0.0, 1.0) * (1.0 - 0.55 * smoothstep(lo + 0.1, lo + 0.6, n));
          vec3 cc = mix(uCloudDark, uCloudLit, lit) + uSunCol * pow(s, 10.0) * 0.5 * (1.0 - cl * 0.5);
          cc += uFlash * vec3(0.7, 0.78, 1.0) * (0.4 + n);
          // 번개: 친 자리 둘레의 구름 속이 뭉게뭉게 밝아진다
          float bd = max(dot(normalize(vec3(d.x, d.y * 0.6, d.z)), normalize(vec3(uBolt.x, uBolt.y * 0.6, uBolt.z))), 0.0);
          cc += uBolt.w * vec3(0.72, 0.8, 1.0) * (pow(bd, 5.0) * 0.5 + pow(bd, 40.0) * 1.3) * (0.25 + 1.5 * n * n);
          col = mix(col, cc, cl * 0.94);
        }
        gl_FragColor = vec4(finish(col), 1.0);
      }`,
  });
}

// ---------- 바다 ----------
export function oceanMaterial() {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: share({
      uC: { value: new THREE.Vector2() }, uBoat: { value: new THREE.Vector2() }, uFwd: { value: new THREE.Vector2(1, 0) }, uV: { value: 0 },
      uDeep: { value: new THREE.Vector3() }, uMid: { value: new THREE.Vector3() }, uSss: { value: new THREE.Vector3() }, uSpec: { value: 1 },
      uLine: { value: new THREE.Vector4() }, uLineOn: { value: 0 }, uAim: { value: new THREE.Vector4() }, uAimOn: { value: 0 }, uGrid: { value: 1 }, uAxis: { value: 1 }, uSt: { value: new THREE.Vector4() }, uStD: { value: new THREE.Vector2() }, uTop: { value: 0 }, uSt2: { value: new THREE.Vector4() }, uStD2: { value: new THREE.Vector2() }, uParA: { value: new THREE.Vector4() }, uParB: { value: new THREE.Vector4() }, uParK: { value: new THREE.Vector2() }, uStC: { value: new THREE.Vector3() }, uStC2: { value: new THREE.Vector3() },
    }),
    vertexShader: `uniform float uT, uS; uniform vec2 uC; varying vec3 vW; varying vec2 vP; varying float vFade; ${WAVE_GLSL}
      void main(){
        vec2 p = position.xz + uC; vec2 d, o; vec3 j;
        vFade = 1.0 - 0.85 * smoothstep(9.0, 26.0, length(position.xz));
        float h = waveRaw(p, d, o, j) * vFade;
        vP = p; vW = vec3(p.x + o.x * vFade, h, p.y + o.y * vFade);
        gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0);
      }`,
    fragmentShader: `precision highp float; varying vec3 vW; varying vec2 vP; varying float vFade;
      uniform vec2 uBoat, uFwd; uniform float uV, uSpec, uLineOn, uAimOn, uGrid, uAxis; uniform vec3 uDeep, uMid, uSss; uniform vec4 uLine, uAim, uSt, uSt2, uParA, uParB; uniform vec2 uStD, uStD2, uParK; uniform vec3 uStC, uStC2; uniform float uTop;
      ${COMMON} ${WAVE_GLSL}
      float seg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h); }
      float sH(float j, float a, float c){ return (a + c * j) * j; } // 계단 j번째 모서리의 높이. c가 0이면 곧은 계단, 아니면 칸마다 2c씩 달라지는 휘어진 계단
      float dC0(vec2 q, float a, float c, float n){ float j = clamp(floor(q.x + 0.5), 0.0, n); return length(q - vec2(j, sH(j, a, c))); }
      vec3 stairs(vec2 G, vec2 gw, vec4 st, vec3 sc3, vec2 sd, vec3 gold, vec3 teal, float sub, float dist, float bold){
        vec2 stq = vec2(G.x - st.x, -G.y - st.y); vec3 outc = vec3(0.0);
        if (sd.y > 0.001 && stq.x > -0.6 && stq.x < st.w + 0.6 && stq.y > sc3.y - 0.6 && stq.y < sc3.z + 0.6) { // 빛 계단: 오른쪽 1칸(가로 띠) + 위아래 |a|칸(세로 띠). 지나온 계단은 청록, 남은 계단은 숨 쉬는 금빛
          vec2 q = stq; float a = st.z, cc = sc3.x, n = st.w, kc = clamp(floor(q.x), 0.0, n - 1.0), h0 = sH(kc, a, cc), h1 = sH(kc + 1.0, a, cc);
          float qw = max(gw.x, gw.y), w = max(0.022, qw * 1.2), thin = min(1.0, 0.022 / qw);
          float dH = seg(q, vec2(kc, h0), vec2(kc + 1.0, h0)), dV1 = seg(q, vec2(kc + 1.0, h0), vec2(kc + 1.0, h1));
          float dV0 = kc > 0.5 ? seg(q, vec2(kc, sH(kc - 1.0, a, cc)), vec2(kc, h0)) : 1e3;
          float on1 = step(kc + 0.5, sd.x), on0 = step(kc - 0.5, sd.x);
          float dCur = min(dH, dV1), band1 = ((1.0 - smoothstep(w * 0.6, w * 1.4, dCur)) * thin + exp(-dCur * 18.0) * 0.14) * 0.5, band0 = ((1.0 - smoothstep(w * 0.6, w * 1.4, dV0)) * thin + exp(-dV0 * 18.0) * 0.14) * 0.5;
          // 계단 아래(디딤판과 대각선 사이)를 옅게 채워 블록처럼 보이게
          float fx = q.x - kc, fy = abs(h1 - h0) > 0.01 ? (q.y - h0) / ((h1 - h0) * max(fx, 1e-3)) : 2.0, fill = step(0.0, q.x) * step(q.x, n) * step(0.0, fy) * step(fy, 1.0) * 0.045;
          float xc = clamp(q.x, 0.0, n), fd = a + 2.0 * cc * xc, dD = abs(cc) < 0.001 ? seg(q, vec2(0.0), vec2(n, a * n)) : length(vec2((q.y - sH(xc, a, cc)) / sqrt(1.0 + fd * fd), q.x - xc)), dw = max(0.03, qw * 1.4), diag = (1.0 - smoothstep(dw * 0.5, dw * 1.3, dD)) * min(1.0, 0.035 / qw) * 1.15 + exp(-dD * 14.0) * 0.32;
          float dn = clamp(sd.x, 0.0, n), dDone = abs(cc) < 0.001 ? seg(q, vec2(0.0), vec2(dn, a * dn)) : dD + max(0.0, q.x - dn), onD = (1.0 - smoothstep(0.0, dw * 2.0, dDone - dD)) * step(0.01, dn);
          float j = clamp(floor(q.x + 0.5), 0.0, n), dC = length(q - vec2(j, sH(j, a, cc))), knob = (1.0 - smoothstep(0.04, 0.062, dC)) + exp(-dC * 12.0) * 0.35, onJ = step(j - 0.5, sd.x);
          float far = 1.0 - smoothstep(6.0 + 14.0 * uTop, 13.0 + 16.0 * uTop, dist);
          if (bold > 0.5) { // 적의 계단: 굵고 진하게. 가로 띠(오른쪽 1칸)는 밝게, 세로 띠(위아래 |a|칸)는 어둡게, 칸 모서리마다 밝은 점
            float bw = max(0.05, qw * mix(3.4, 2.0, uTop)), dVv = min(dV1, dV0); // 낮은 시점에서는 원근으로 납작해지므로 화면 굵기를 더 보장한다
            float bH = 1.0 - smoothstep(bw * 0.7, bw * 1.25, dH), bV = (1.0 - smoothstep(bw * 0.7, bw * 1.25, dVv)) * (1.0 - bH);
            float kd = max(0.085, qw * 3.0), kn = 1.0 - smoothstep(kd * 0.7, kd, dC0(q, a, cc, n));
            // 세로 띠의 1칸 눈금 (몇 칸인지 셀 수 있게)
            float tick = (1.0 - smoothstep(bw * 0.25, bw * 0.5, abs(fract(q.y + 0.5) - 0.5))) * (1.0 - smoothstep(bw * 1.2, bw * 2.2, dVv)) * (1.0 - bH);
            vec3 c2 = gold * (bH * 1.7 + bV * mix(1.1, 0.6, uTop) + exp(-min(dH, dVv) * 9.0) * 0.25) + vec3(1.0, 0.8, 0.7) * tick * 0.9;
            c2 = mix(c2, vec3(1.9, 1.6, 1.3), kn) + gold * diag * 0.12;
            outc = c2 * (0.8 + 0.5 * length(uAmb)) * sd.y * far;
          } else {
          float br = 0.7 + 0.3 * sin(uT * 2.2 - kc * 0.7), lit = 1.25 + 0.2 * sin(uT * 7.0 + kc * 2.0);
          vec3 sc = mix(gold * br, teal * lit, on1) * (band1 + fill) + mix(gold * br, teal * lit, on0) * band0 * step(dCur, dV0 + 1e3) + mix(gold, teal, onJ) * knob * 0.9 + mix(mix(gold, vec3(1.0), 0.55), mix(teal, vec3(1.0), 0.35), onD) * diag;
          outc = sc * (0.75 + 0.5 * length(uAmb)) * sd.y * far * (0.75 + 0.25 * sub); }
        }
        return outc;
      }
      void main(){
        vec2 d, o; vec3 j; float h = waveRaw(vP, d, o, j) * vFade; d *= vFade; j = mix(vec3(1.0, 0.0, 1.0), j, vFade);
        float det = j.x * j.z - j.y * j.y;
        vec2 sl = vec2(j.z * d.x - j.y * d.y, -j.y * d.x + j.x * d.y) / max(det, 0.2);
        vec3 V = cameraPosition - vW; float dist = length(V); V /= dist;
        vec2 X = vW.xz; float near = 1.0 / (1.0 + dist * 0.3), am = wAmp();
        // 잔물결: 세 겹의 법선 무늬가 서로 다른 쪽으로 흐른다
        vec4 t1 = texture2D(uNoise, X * 0.55 + vec2(uT * 0.021, uT * 0.013));
        vec4 t2 = texture2D(uNoise, X * 1.9 + vec2(-uT * 0.05, uT * 0.041));
        vec4 t3 = texture2D(uNoise, X * 6.3 + vec2(uT * 0.09, -uT * 0.11));
        vec2 rip = (t1.rg - 0.5) * 0.55 + (t2.rg - 0.5) * 0.5 * (0.35 + 0.65 * near) + (t3.rg - 0.5) * 0.45 * near;
        sl += rip * (0.22 + 0.26 * am);
        vec3 N = normalize(vec3(-sl.x, 1.0, -sl.y));
        float nv = max(dot(N, V), 0.06);
        float fr = 0.02 + 0.98 * pow(1.0 - nv, 5.0);
        vec3 R = reflect(-V, N); R.y = abs(R.y) + 0.02;
        vec3 refl = skyBase(normalize(R));
        // 물색: 깊은 남색 → 청록, 마루는 햇빛이 비쳐 밝은 옥빛
        float hh = h / (0.085 * am);
        float crest = smoothstep(0.3, 1.25, hh);
        vec3 water = mix(uDeep, uMid, smoothstep(-0.9, 1.0, hh) * 0.75);
        vec3 Lh = normalize(vec3(uL.x, 0.0, uL.z));
        float toSun = pow(max(dot(V, -Lh), 0.0), 2.0);
        water += uSss * crest * (0.3 + 0.95 * toSun) * (0.5 + 0.5 * max(dot(V.xz, normalize(d + 0.0001)), 0.0));
        water *= 0.55 + 0.6 * max(dot(N, uL), 0.0);
        vec3 col = mix(water, refl, fr * 0.92);
        // 햇빛 반짝임
        float sp = max(dot(reflect(-uL, N), V), 0.0);
        col += uSunCol * uSpec * (pow(sp, 420.0) * 9.0 + pow(sp, 60.0) * 0.5 + pow(sp, 9.0) * 0.03) * (1.0 + uFlash * 2.0);
        // 글린트: 해 쪽 물결 위에서 점점이 반짝였다 꺼지는 빛
        float g1 = texture2D(uNoise, X * 37.0 + vec2(uT * 0.21, -uT * 0.13)).a, g2 = texture2D(uNoise, X * 29.0 - vec2(uT * 0.17, uT * 0.23)).a;
        col += uSunCol * uSpec * smoothstep(0.5, 0.62, g1 * g2) * (pow(sp, 6.0) * 1.2 + pow(sp, 30.0) * 6.0) * near * near * 3.0;
        // 포구 섬광·불길이 물에 비친다
        vec3 pd = uPLP - vW; col += pointLit(vW) * (0.07 + 0.7 * pow(max(dot(reflect(-normalize(pd), N), V), 0.0), 14.0));
        // 거품: 마루가 접히는 곳(야코비안이 작은 곳)
        float fN = t2.a * 0.6 + t3.a * 0.4, fN2 = t1.b;
        float fold = smoothstep(0.1 + 0.22 * uS, 0.4 + 0.3 * uS, 1.0 - det);
        float foam = smoothstep(0.42, 0.78, fold * 1.1 + fN * 0.85 - 0.45);
        foam += smoothstep(0.55, 0.8, fN2 + fold * 0.6) * fold * 0.5;
        vec2 wd = vec2(0.96, 0.29);
        float streak = texture2D(uNoise, vec2(dot(X, wd) * 0.3 + uT * 0.02, dot(X, vec2(-wd.y, wd.x)) * 4.2)).b;
        foam += smoothstep(0.6, 0.8, streak) * 0.13 * uS * smoothstep(-0.4, 0.6, hh);
        // 선체 둘레 거품과 뱃머리 물살
        vec2 rel = X - uBoat; float f = dot(rel, uFwd), sd = dot(rel, vec2(-uFwd.y, uFwd.x)), side = abs(sd);
        float wN = texture2D(uNoise, X * 4.3 - uFwd * uT * 0.45).a;
        float ring = 1.0 - smoothstep(0.05, 0.1, length(vec2(f * 0.155, side * 0.62)));
        foam += smoothstep(0.35, 0.8, ring * 0.9 + fN * 0.8 - 0.5) * (0.3 + 0.6 * uV);
        float bowW = 0.015 + max(0.34 - f, 0.0) * 0.42;
        float bow = smoothstep(-0.3, 0.12, f) * (1.0 - smoothstep(0.31, 0.37, f)) * smoothstep(bowW * 0.45, bowW * 0.8, side) * (1.0 - smoothstep(bowW * 0.9, bowW * 1.35, side)) * uV;
        foam += bow * (0.45 + 0.75 * wN) * 1.2;
        vec3 foamCol = vec3(0.93, 0.97, 1.0) * (uAmb * 1.1 + uSunCol * (0.25 + 0.6 * max(dot(N, uL), 0.0))) + uFlash * 0.6;
        col = mix(col, foamCol, clamp(foam, 0.0, 1.0) * 0.93);
        // 선체 그림자
        vec2 sh = vec2(f + uL.x * uFwd.x * 0.0 - 0.01, sd) - vec2(dot(-Lh.xz, uFwd), dot(-Lh.xz, vec2(-uFwd.y, uFwd.x))) * 0.06;
        col *= 1.0 - 0.42 * (1.0 - smoothstep(0.045, 0.1, length(vec2(sh.x * 0.155, sh.y * 0.52))));
        // 내려다보는 고르기 화면: 수면의 반짝임·거품을 눌러 격자와 계단이 주인공이 되게 한다
        if (uTop > 0.001) col = mix(col, mix(uDeep, uMid, 0.45) * (0.5 + 0.6 * length(uAmb)) + col * 0.12, 0.82 * uTop);
        // 지도 격자(1칸)와 금색 축, 지시 항로: 시선이 평균 수면(y = 0)과 만나는 점으로 그려서
        // 파도를 타고 구불거리지 않는 곧은 선이 된다. 물마루 아래에 잠긴 곳은 조금 흐리다.
        vec2 G = X - V.xz * clamp(vW.y / max(V.y, 0.03), -0.9, 0.9);
        vec2 gw = max(fwidth(G), vec2(1e-5));
        float sub = 1.0 - 0.45 * smoothstep(-0.01, 0.06, vW.y), calm = 1.0 - 0.75 * clamp(foam, 0.0, 1.0);
        vec2 gp = abs(fract(G + 0.5) - 0.5), lw = max(vec2(0.0035), gw * 0.8);
        vec2 ln = (1.0 - smoothstep(lw * 0.45, lw * 1.45, gp)) * min(vec2(1.0), 0.0045 / gw);
        float gf = (1.0 - smoothstep(3.2 + 9.0 * uTop, 9.0 + 16.0 * uTop, dist)) * uGrid * mix(sub * calm, 1.0, uTop) * (1.0 + 0.9 * uTop);
        float halo = exp(-min(gp.x, gp.y) * 26.0) * 0.16, knot = 1.0 - smoothstep(0.012, 0.05, max(gp.x, gp.y));
        col += vec3(0.62, 0.95, 0.9) * (0.35 + 0.5 * length(uAmb)) * gf * (max(ln.x, ln.y) * 0.42 + halo * 0.3 + knot * 0.4);
        vec2 ga = abs(G), aw = max(vec2(0.0075), gw * 1.2);
        vec2 al = (1.0 - smoothstep(aw * 0.45, aw * 1.45, ga)) * min(vec2(1.0), 0.012 / gw);
        float af = (1.0 - smoothstep(6.0, 16.0, dist)) * uGrid * uAxis * (0.55 + 0.45 * sub) * calm;
        vec3 gold = vec3(1.0, 0.72, 0.16) * (0.6 + length(uAmb));
        col = mix(col, gold, max(al.x, al.y) * 0.8 * af) + gold * exp(-min(ga.x, ga.y) * 22.0) * 0.22 * af;
        if (uLineOn > 0.5) {
          float ld = seg(G, uLine.xy, uLine.zw); float dash = step(0.5, fract(dot(G, normalize(uLine.zw - uLine.xy)) * 2.5 - uT * 0.6));
          col = mix(col, vec3(0.16, 1.0, 0.55) * (0.8 + length(uAmb)), (1.0 - smoothstep(0.012, 0.032, ld)) * (0.4 + 0.6 * dash) * (1.0 - smoothstep(5.0, 11.0, dist)));
        }
        col = applyFog(col, vW, 0.0);
        if (uAimOn > 0.5) { // 조준선: 붉은 점선 (안개에 덜 묻힌다)
          float ad = seg(G, uAim.xy, uAim.zw); float dash = step(0.45, fract(dot(G, normalize(uAim.zw - uAim.xy + 0.0001)) * 4.0 - uT * 1.5));
          col = mix(col, vec3(0.9, 1.15, 1.5), (1.0 - smoothstep(0.012, 0.034, ad)) * (0.3 + 0.7 * dash) * (1.0 - smoothstep(6.0, 12.0, dist)));
        }
        col += stairs(G, gw, uSt, uStC, uStD, vec3(1.25, 0.62, 0.1), vec3(0.2, 1.0, 0.85), sub, dist, 0.0);
        if (uStD2.y > 0.001) col += stairs(G, gw, uSt2, uStC2, uStD2, vec3(1.7, 0.07, 0.04), vec3(1.0, 0.5, 0.4), sub, dist, 1.0); // 까마귀호의 길: 붉은 계단
        if (uParK.x > 0.004) { // 나란한 두 줄 빛: 두 배의 뱃길을 앞뒤로 곧게 그어 "기울기가 같다"를 보여 준다
          float d1 = seg(G, uParA.xy - uParA.zw * 4.0, uParA.xy + uParA.zw * 2.2), d2 = seg(G, uParB.xy - uParB.zw * 4.0, uParB.xy + uParB.zw * 2.2);
          float pw = max(0.02, max(gw.x, gw.y) * 1.3), dd = min(d1, d2), run = 0.75 + 0.25 * sin(dot(G, uParA.zw) * 9.0 - uT * 5.0);
          float pl = (1.0 - smoothstep(pw * 0.5, pw * 1.4, dd)) * run + exp(-dd * 16.0) * (0.22 + 0.4 * uParK.y);
          col += mix(vec3(0.35, 0.9, 1.0), vec3(1.0, 0.97, 0.8), uParK.y) * pl * uParK.x * (0.9 + 0.8 * uParK.y) * (1.0 - smoothstep(6.0, 12.0, dist));
        }
        gl_FragColor = vec4(finish(col), 1.0);
      }`,
  });
}

// ---------- 물체 (꼭짓점 색 또는 무늬 그림) ----------
const OBJ_VS = `
  #ifdef USE_VC
  attribute vec4 aCol; varying vec4 vC;
  #endif
  #ifdef USE_TEX
  varying vec2 vUv;
  #endif
  varying vec3 vN, vW, vO; uniform vec2 uBreak; // 꺾인 돛대: (꺾이는 높이, 각도)
  void main(){
    mat4 m = modelMatrix;
    #ifdef USE_INSTANCING
    m = m * instanceMatrix;
    #endif
    vec3 lp = position, ln = normal;
    if (uBreak.y != 0.0 && lp.y > uBreak.x) { float bc = cos(uBreak.y), bs = sin(uBreak.y); vec2 d = vec2(lp.y - uBreak.x, lp.z); lp.y = uBreak.x + d.x * bc - d.y * bs; lp.z = d.x * bs + d.y * bc; ln.yz = vec2(ln.y * bc - ln.z * bs, ln.y * bs + ln.z * bc); }
    vec4 w = m * vec4(lp, 1.0); vW = w.xyz; vN = mat3(m) * ln; vO = position;
    #ifdef USE_VC
    vC = aCol;
    #endif
    #ifdef USE_TEX
    vUv = uv;
    #endif
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;
const LIGHT = `
  uniform float uRim;
  vec3 shade(vec3 base, vec3 n, vec3 wpos, float glow, float shin){
    vec3 v = normalize(cameraPosition - wpos);
    if (dot(n, v) < 0.0) n = -n;
    float ndl = dot(n, uL), dif = max(ndl, 0.0);
    vec3 amb = mix(uHor * 0.32 + uAmb * 0.25, uAmb + uZen * 0.25, n.y * 0.5 + 0.5);
    amb *= 0.72 + 0.28 * smoothstep(-0.02, 0.12, wpos.y); // 물 가까운 곳은 조금 어둡게
    vec3 col = base * (amb + uSunCol * (dif * 1.25 + max(ndl + 0.35, 0.0) * 0.12) + uFlash * 1.6);
    float sp = pow(max(dot(reflect(-uL, n), v), 0.0), 24.0) * shin;
    float rim = pow(1.0 - max(dot(n, v), 0.0), 3.0);
    col += uSunCol * sp + rim * (uHor * 0.14 + uAmb * 0.1) * (0.4 + base) * uRim * (1.0 + 2.2 * uS) + rim * rim * vec3(0.5, 0.6, 0.75) * 0.1 * uS; // 폭풍에서는 윤곽이 읽히게 림 라이트를 올린다
    col += base * pointLit(wpos) * (0.3 + 0.7 * max(dot(n, normalize(uPLP - wpos)), 0.0));
    col = mix(col, base * 2.6 + 0.1, glow);
    return col;
  }`;
export function objMaterial(opt) {
  opt = opt || {};
  const defines = {}; if (opt.map) defines.USE_TEX = 1; else defines.USE_VC = 1;
  if (opt.plank) defines.PLANK = 1; if (opt.ao) defines.USE_AO = 1;
  return new THREE.ShaderMaterial({
    defines, side: THREE.DoubleSide,
    uniforms: share({ uMap: { value: opt.map || null }, uAo: { value: opt.ao || null }, uBright: { value: opt.bright == null ? 1 : opt.bright }, uTint: { value: new THREE.Vector3(1, 1, 1).fromArray(opt.tint || [1, 1, 1]) }, uShin: { value: opt.shin == null ? 0.12 : opt.shin }, uRim: { value: opt.rim || 1 }, uBreak: { value: new THREE.Vector2() }, uInk: { value: opt.ink || 0 }, uLeaf: { value: opt.leaf || 0 }, uSee: { value: new THREE.Vector4(0, 0, 0, 0) } }),
    vertexShader: OBJ_VS,
    fragmentShader: `precision highp float; varying vec3 vN, vW, vO; uniform vec3 uTint; uniform float uShin, uInk, uLeaf; uniform vec4 uSee;
      #ifdef USE_VC
      varying vec4 vC;
      #endif
      #ifdef USE_TEX
      varying vec2 vUv; uniform sampler2D uMap; uniform float uBright;
      #endif
      #ifdef USE_AO
      uniform sampler2D uAo;
      #endif
      ${COMMON} ${LIGHT}
      // 섬: 젖은 모래 → 마른 모래 → 풀 → 가파른 곳과 봉우리의 바위. 잡음으로 경계와 결을 흐트러뜨린다
      vec3 terrain(float k, vec3 n, vec3 w){
        float nA = texture2D(uNoise, w.xz * 1.3).b, nB = texture2D(uNoise, w.xz * 5.0).a, nC = texture2D(uNoise, w.xz * 17.0).b;
        float slope = 1.0 - abs(n.y);
        vec3 sand = mix(vec3(0.5, 0.38, 0.19), vec3(0.86, 0.72, 0.44), 0.35 + 0.65 * nB) * (0.92 + 0.16 * nC);
        sand *= 0.55 + 0.45 * smoothstep(0.0, 0.022, w.y);
        vec3 grass = mix(vec3(0.035, 0.11, 0.03), vec3(0.16, 0.3, 0.06), nA * 0.55 + nC * 0.45);
        grass = mix(grass, vec3(0.2, 0.24, 0.07), smoothstep(0.55, 0.8, nB) * 0.5);
        vec3 rock = mix(vec3(0.1, 0.09, 0.085), vec3(0.3, 0.27, 0.24), nB) * (0.75 + 0.5 * nC);
        float g = smoothstep(0.03, 0.065, w.y + (nA - 0.5) * 0.035);
        float r = smoothstep(0.3, 0.55, slope + (nB - 0.5) * 0.3) * 0.85 + smoothstep(0.6, 0.95, k + (nA - 0.5) * 0.3) * 0.7;
        return mix(mix(sand, grass, g), rock, clamp(r, 0.0, 1.0) * g);
      }
      void main(){
        if (uSee.w > 0.0) { // 카메라와 배 사이에 든 바위는 성기게 비워 배가 보이게 한다
          vec3 sd = uSee.xyz - cameraPosition; float su = dot(vW - cameraPosition, sd) / dot(sd, sd); vec3 sq = vW - cameraPosition - sd * clamp(su, 0.0, 1.0);
          float sk = (1.0 - smoothstep(0.35, 0.75, length(sq))) * (1.0 - smoothstep(0.86, 0.95, su)) * uSee.w; float sb = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715)))); if (sb < sk * 0.9) discard; }
        vec3 n = normalize(vN); float glow = 0.0;
        #ifdef USE_VC
        vec3 base = vC.rgb; glow = vC.a;
        if (vC.a < -0.5) { glow = 0.0; base = terrain(vC.r, n, vW); }
        #else
        vec3 base = texture2D(uMap, vUv).rgb * uBright;
        #endif
        base *= uTint;
        if (uLeaf > 0.0) { float gd = base.g - base.r; base = mix(base, vec3(base.r * 0.8 + base.g * 0.1, base.g * 0.52, min(base.b, base.g * 0.3) * 0.45), smoothstep(0.02, 0.12, max(gd, base.g - base.b * 1.6)) * uLeaf) * mix(1.0, 0.68, smoothstep(0.02, 0.12, gd) * uLeaf); } // 민트색 잎을 짙은 초록으로
        #ifdef USE_AO
        float ao = texture2D(uAo, vUv).r; base *= 0.35 + 0.65 * ao;
        #endif
        #ifdef PLANK
        // 널빤지 이음매: 옆면은 가로줄, 갑판은 세로줄
        float up = smoothstep(0.75, 0.95, abs(vN.y) / (length(vN) + 1e-5));
        float c1 = vO.y * 110.0, c2 = vO.z * 150.0;
        float ln = mix(abs(fract(c1) - 0.5), abs(fract(c2) - 0.5), up);
        float seam = 1.0 - smoothstep(0.0, 0.09, ln);
        float tone = texture2D(uNoise, vec2(vO.x * 1.3 + floor(mix(c1, c2, up)) * 0.37, floor(mix(c1, c2, up)) * 0.173)).b;
        base *= (0.82 + 0.4 * tone) * (1.0 - 0.38 * seam * (1.0 - glow));
        #endif
        vec3 col = shade(base, n, vW, glow, uShin);
        // 먹색 선체: 노을·폭풍의 붉은 빛을 받아도 갈색으로 뜨지 않게 색기를 빼고 살짝 푸른 쪽으로 눕힌다(밝기는 그대로라 형태는 남는다)
        if (uInk > 0.0) { float l = dot(col, vec3(0.3, 0.55, 0.15)); float lc = 0.024 * (1.0 - exp(-l / 0.024)); // 밝기 상한: 어떤 하늘에서도 검정에 가깝게
          vec3 vv = normalize(cameraPosition - vW); float edge = pow(1.0 - abs(dot(n, vv)), 4.0) * 0.4;
          vec3 ink = vec3(lc) * vec3(0.78, 0.92, 1.2) + edge * vec3(dot(uHor * 0.05 + uAmb * 0.03, vec3(0.33))) * vec3(0.85, 0.95, 1.15);
          col = mix(col, ink, uInk); }
        vec3 fogged = applyFog(col, vW, glow * 0.6);
        if (uInk > 0.0) fogged = mix(col, fogged, 1.0 - 0.6 * uInk * (1.0 - smoothstep(2.5, 7.0, distance(cameraPosition, vW)))); // 가까이서는 노을 안개가 선체를 회갈색으로 띄우지 않게
        gl_FragColor = vec4(finish(fogged), 1.0);
      }`,
  });
}

// ---------- 돛과 깃발: 네 귀퉁이를 잇는 천이 바람에 부풀고, 접으면 활대 쪽으로 말린다 ----------
export function sailMaterial() {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: share({ uRim: { value: 1 }, uOpen: { value: 1 }, uWind: { value: 1 }, uSailCol: { value: new THREE.Vector3(1, 1, 1) }, uFlagCol: { value: new THREE.Vector3(1, 0, 0) }, uPh: { value: 0 } }),
    vertexShader: `attribute vec3 c0, c1, c2, c3; attribute vec2 ab; attribute vec4 par; // par: 부풂, 단, 펄럭임, 깃발 여부
      uniform float uT, uOpen, uWind, uPh; varying vec3 vN, vW; varying vec2 vAB; varying float vFlag, vOp;
      float openOf(){ return par.w > 0.5 ? 1.0 : mix(0.07, 1.0, smoothstep(0.0, 1.0, clamp(uOpen * 2.0 - par.y, 0.0, 1.0))); }
      vec3 cloth(vec2 q, float op){
        float b = q.y * op;
        vec3 top = mix(c0, c1, q.x), bot = mix(c3, c2, q.x);
        vec3 p = mix(top, bot, b);
        vec3 nn = normalize(cross(c1 - c0, (c3 - c0) + (c2 - c1)));
        float across = max(sin(3.14159 * q.x), 0.0), down = sin(3.14159 * (0.08 + 0.74 * q.y));
        float gust = 0.82 + 0.18 * sin(uT * 0.9 + uPh + par.y * 2.0) + 0.06 * sin(uT * 2.3 + uPh * 1.7);
        float belly = par.x * pow(across, 0.8) * (0.3 + 0.7 * down) * op * gust * uWind;
        float wav = par.z * (sin(q.x * 9.0 + q.y * 5.0 - uT * 6.0 + uPh) * 0.6 + sin(q.x * 17.0 - q.y * 11.0 - uT * 9.5) * 0.4);
        if (par.w > 0.5) { wav *= q.x * 1.6; p.y -= q.x * q.x * 0.012 * (1.0 - 0.5 * uWind); }
        else { wav *= across * q.y * op; p.y += par.x * 0.22 * across * q.y * op; }
        p += nn * (belly + wav);
        // 접힌 돛은 활대 아래 둥근 뭉치가 된다
        p += nn * 0.006 * (1.0 - op) * sin(3.14159 * q.y) - vec3(0.0, 0.008 * (1.0 - op) * q.y, 0.0);
        return p;
      }
      void main(){
        float op = openOf(); vOp = op;
        vec3 p = cloth(ab, op); float e = 0.02;
        vec3 px = cloth(ab + vec2(e, 0.0), op), py = cloth(ab + vec2(0.0, e), op);
        vec3 n = normalize(cross(px - p, py - p) + 1e-6);
        vec4 w = modelMatrix * vec4(p, 1.0); vW = w.xyz; vN = mat3(modelMatrix) * n; vAB = ab; vFlag = par.w;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: `precision highp float; varying vec3 vN, vW; varying vec2 vAB; varying float vFlag, vOp; uniform vec3 uSailCol, uFlagCol;
      ${COMMON} ${LIGHT}
      void main(){
        vec3 n = normalize(vN);
        vec3 base = vFlag > 0.5 ? uFlagCol : uSailCol;
        if (vFlag < 0.5) {
          // 세로 이음선, 가로 보강 띠, 얼룩
          float seam = 1.0 - smoothstep(0.0, 0.06, abs(fract(vAB.x * 7.0) - 0.5) * 2.0 - 0.0);
          float band = 1.0 - smoothstep(0.0, 0.05, abs(fract(vAB.y * vOp * 3.0 + 0.5) - 0.5) * 2.0);
          float st = texture2D(uNoise, vAB * vec2(0.9, 0.6)).b;
          base *= (0.86 + 0.22 * st) * (1.0 - 0.16 * seam) * (1.0 - 0.1 * band);
          base *= 0.8 + 0.2 * smoothstep(0.0, 0.25, vAB.y * vOp + 0.1);
        }
        vec3 v = normalize(cameraPosition - vW); vec3 nf = dot(n, v) < 0.0 ? -n : n;
        vec3 col = shade(base, n, vW, 0.0, 0.03);
        // 역광: 해가 돛 뒤에 있으면 천이 환하게 비친다
        col += base * uSunCol * max(-dot(nf, uL), 0.0) * 0.55;
        gl_FragColor = vec4(finish(applyFog(col, vW, 0.0)), 1.0);
      }`,
  });
}

// ---------- 수면에 붙는 거품: 0 = 항적, 1 = 바위 둘레, 2 = 퍼지는 파문 고리, 3 = 선체 둘레 ----------
export function decalMaterial(mode) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, side: THREE.DoubleSide,
    uniforms: share({ uSp: { value: 0 } }), defines: { MODE: mode },
    vertexShader: `attribute float aA; uniform float uT, uS; varying vec2 vUv; varying vec3 vW; varying float vA; ${WAVE_GLSL}
      void main(){ vec4 w = modelMatrix * vec4(position, 1.0); w.y = seaH(w.xz) + 0.006; vW = w.xyz; vUv = uv; vA = aA; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `precision highp float; varying vec2 vUv; varying vec3 vW; varying float vA; uniform float uSp; ${COMMON}
      void main(){
        float n1 = texture2D(uNoise, vW.xz * 3.1 + vec2(uT * 0.02, 0.0)).a, n2 = texture2D(uNoise, vW.xz * 9.0 - vec2(0.0, uT * 0.03)).a;
        float n = n1 * 0.6 + n2 * 0.4, a;
        #if MODE == 0
        // 가운데: 갓 지나간 자리는 끓는 흰 물, 시간이 지나면 그물 무늬 거품으로 풀린다. 양옆: 얇은 V자 물마루
        float u = abs(vUv.x), age = vUv.y;
        float n3 = texture2D(uNoise, vW.xz * 19.0 + vec2(uT * 0.01)).b, bub = n2 * 0.6 + n3 * 0.4;
        float lace = 1.0 - smoothstep(0.0, 0.07 + age * 0.09, abs(n1 - n2));
        float young = 1.0 - smoothstep(0.0, 0.2, age), core = 1.0 - smoothstep(0.05, 0.6, u);
        float mid = core * (young * smoothstep(0.2, 0.55, bub + 0.22) + (1.0 - young) * (lace * 0.75 + smoothstep(0.5, 0.75, bub) * 0.35) * pow(1.0 - age, 1.3));
        float arm = smoothstep(0.58, 0.84, u) * (1.0 - smoothstep(0.88, 1.0, u)) * smoothstep(0.22 + age * 0.6, 0.56 + age * 0.6, bub + 0.12) * (1.0 - age);
        a = (mid * 0.85 + arm * 0.9) * vA * smoothstep(0.0, 0.012, age);
        #elif MODE == 1
        float r = vUv.x + sin(uT * 0.9 + vUv.y * 6.283 * 3.0) * 0.08 + sin(uT * 0.5 + vA * 7.0) * 0.1;
        a = (1.0 - smoothstep(0.25, 0.95, r)) * smoothstep(0.0, 0.12, vUv.x) * smoothstep(0.28, 0.62, n + (1.0 - r) * 0.35);
        #elif MODE == 2
        float band = smoothstep(0.0, 0.4, vUv.x) * (1.0 - smoothstep(0.55, 1.0, vUv.x));
        a = band * smoothstep(0.22, 0.6, n + 0.12 + band * 0.2) * vA;
        #else
        vec2 q = vUv * 2.0 - 1.0; float e = length(vec2(q.x * 0.95, q.y)) + sin(uT * 1.3 + q.x * 5.0) * 0.035 + (n1 - 0.5) * 0.12;
        float ring = smoothstep(0.36, 0.52, e) * (1.0 - smoothstep(0.6, 0.97, e));
        a = ring * smoothstep(0.3, 0.64, n + 0.08 + 0.25 * uSp) * (0.5 + 0.5 * uSp);
        #endif
        vec3 col = vec3(0.93, 0.97, 1.0) * (uAmb * 1.1 + uSunCol * 0.6) + uFlash * 0.6 + pointLit(vW) * 0.5;
        gl_FragColor = vec4(finish(applyFog(col, vW, 0.0)), clamp(a, 0.0, 1.0) * 0.92);
      }`,
  });
}

// ---------- 빛기둥(목적지, 등대 불빛) ----------
export function beamMaterial(rgb, power) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uCol: { value: new THREE.Vector3().fromArray(rgb) }, uPow: { value: power == null ? 1 : power }, uT: U.uT },
    vertexShader: `varying vec2 vUv; varying vec3 vN, vV; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vN = mat3(modelMatrix) * normal; vV = cameraPosition - w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `precision highp float; varying vec2 vUv; varying vec3 vN, vV; uniform vec3 uCol; uniform float uPow, uT;
      void main(){ float e = abs(dot(normalize(vN), normalize(vV))); float a = pow(e, 1.5) * (1.0 - vUv.y) * (0.75 + 0.25 * sin(vUv.y * 30.0 - uT * 3.0)); gl_FragColor = vec4(uCol * a * uPow, 1.0); }`,
  });
}

// 이어 붙는 잡음 무늬: rg = 잔물결 법선, b = 구름·얼룩, a = 거품 무늬
export function noiseTexture() {
  const N = 256, rnd = (() => { let s = 1234567; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; })();
  const layer = per => { const g = new Float32Array(per * per); for (let i = 0; i < g.length; i++) g[i] = rnd(); const o = new Float32Array(N * N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const fx = x / N * per, fy = y / N * per, x0 = Math.floor(fx), y0 = Math.floor(fy); let tx = fx - x0, ty = fy - y0; tx = tx * tx * (3 - 2 * tx); ty = ty * ty * (3 - 2 * ty);
      const a = g[(y0 % per) * per + x0 % per], b = g[(y0 % per) * per + (x0 + 1) % per], c = g[((y0 + 1) % per) * per + x0 % per], d = g[((y0 + 1) % per) * per + (x0 + 1) % per];
      o[y * N + x] = a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty; }
    return o; };
  const fbm = (pers, gain) => { const o = new Float32Array(N * N); let amp = 1, tot = 0; pers.forEach(p => { const l = layer(p); for (let i = 0; i < o.length; i++) o[i] += l[i] * amp; tot += amp; amp *= gain; }); for (let i = 0; i < o.length; i++) o[i] /= tot; return o; };
  const norm = o => { let lo = 1, hi = 0; for (const v of o) { if (v < lo) lo = v; if (v > hi) hi = v; } for (let i = 0; i < o.length; i++) o[i] = (o[i] - lo) / (hi - lo); return o; };
  const hgt = norm(fbm([6, 12, 24, 48, 96], 0.55)), cloud = norm(fbm([4, 8, 16, 32, 64], 0.5)), foam = norm(fbm([8, 16, 32, 64, 128], 0.62));
  const data = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, xp = y * N + (x + 1) % N, yp = ((y + 1) % N) * N + x, xm = y * N + (x + N - 1) % N, ym = ((y + N - 1) % N) * N + x;
    const dx = (hgt[xp] - hgt[xm]) * 9, dy = (hgt[yp] - hgt[ym]) * 9;
    data[i * 4] = Math.max(0, Math.min(255, 127.5 + dx * 127.5)); data[i * 4 + 1] = Math.max(0, Math.min(255, 127.5 + dy * 127.5)); data[i * 4 + 2] = cloud[i] * 255; data[i * 4 + 3] = foam[i] * 255; }
  const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}

// ---------- 내려받은 범선의 돛: 조각마다 활대 쪽으로 말려 올라가고, 바람에 떨리며, 맞으면 찢어진다 ----------
export function clothMaterial(map) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: share({ uMap: { value: map }, uRim: { value: 1 }, uOpen: { value: 1 }, uWind: { value: 1 }, uSailCol: { value: new THREE.Vector3(1, 1, 1) }, uPh: { value: 0 }, uTorn: { value: 0 }, uSee: { value: 0 }, uBreak: { value: new THREE.Vector2() } }),
    vertexShader: `attribute vec3 aTop; attribute vec4 aInfo; // aInfo: 위에서부터의 비율, 단, 위상, 세로돛 여부
      uniform float uT, uOpen, uWind, uPh; uniform vec2 uBreak; varying vec3 vN, vW; varying vec2 vUv; varying float vF;
      void main(){
        float op = mix(0.05, 1.0, smoothstep(0.0, 1.0, clamp(uOpen * 2.0 - aInfo.y, 0.0, 1.0)));
        float gust = 0.9 + 0.1 * sin(uT * 0.9 + uPh + aInfo.z) + 0.04 * sin(uT * 2.3 + aInfo.z * 3.0);
        vec3 d = position - aTop;
        vec3 p = aTop + d * op * vec3(mix(gust * (0.75 + 0.25 * uWind), 1.0, aInfo.w), 1.0, mix(1.0, gust * (0.75 + 0.25 * uWind), aInfo.w));
        float f = aInfo.x;
        float wav = sin(position.z * 30.0 + position.y * 22.0 - uT * 6.0 + aInfo.z) * 0.6 + sin(position.z * 55.0 - position.y * 41.0 - uT * 9.5 + uPh) * 0.4;
        p += normal * wav * 0.0035 * f * op * (0.5 + 0.5 * uWind);
        if (uBreak.y != 0.0 && p.y > uBreak.x) { float bc = cos(uBreak.y), bs = sin(uBreak.y); vec2 bd = vec2(p.y - uBreak.x, p.z); p.y = uBreak.x + bd.x * bc - bd.y * bs; p.z = bd.x * bs + bd.y * bc; }
        vec4 w = modelMatrix * vec4(p, 1.0); vW = w.xyz; vN = mat3(modelMatrix) * normal; vUv = uv; vF = f;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: `precision highp float; varying vec3 vN, vW; varying vec2 vUv; varying float vF; uniform sampler2D uMap; uniform vec3 uSailCol; uniform float uTorn, uSee;
      ${COMMON} ${LIGHT}
      void main(){
        if (uSee > 0.01) { vec2 fc = floor(gl_FragCoord.xy); if (fract((fc.x + fc.y * 2.0) * 0.3333) < uSee * 0.67) discard; } // 계단이 돛 뒤로 비쳐 보이게 성기게 뚫는다
        if (uTorn > 0.01) { float hole = texture2D(uNoise, vUv * 2.3).a * 0.7 + texture2D(uNoise, vUv * 7.0).b * 0.3; if (hole < uTorn * 0.62) discard; }
        vec3 n = normalize(vN);
        vec3 tex = texture2D(uMap, vUv).rgb;
        vec3 base = pow(tex * 2.6, vec3(0.8)) * uSailCol * (1.0 - 0.3 * uTorn);
        vec3 v = normalize(cameraPosition - vW); vec3 nf = dot(n, v) < 0.0 ? -n : n;
        vec3 col = shade(base, n, vW, 0.0, 0.02);
        col += base * uSunCol * max(-dot(nf, uL), 0.0) * 0.6; // 역광으로 비치는 천
        gl_FragColor = vec4(finish(applyFog(col, vW, 0.0)), 1.0);
      }`,
  });
}

// ---------- 입자: 0 연기·물안개, 1 물방울, 2 빛(불·불티·섬광), 3 파편·천 조각, 4 포탄 ----------
// 한 번의 그리기로 섞어 쓰려고 미리 곱한 알파로 낸다(빛은 알파 0 = 더하기).
export function particleMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: share({ uPx: { value: 600 } }),
    vertexShader: `attribute vec4 aA, aCol; uniform float uPx; varying float vA, vK, vS; varying vec4 vC; varying vec3 vW; varying vec2 vR;
      void main(){ vS = 1.0; vW = position; vK = aA.w; vC = aCol; vR = vec2(cos(aA.z), sin(aA.z));
        vec4 mv = viewMatrix * vec4(position, 1.0); float ps = aA.x * uPx / max(0.05, -mv.z);
        float a = aA.y;
        if (aA.w < 0.5) a *= clamp((position.y + 0.04) / (aA.x * 0.3), 0.0, 1.0) * smoothstep(0.25, 0.9, -mv.z) * min(1.0, 240.0 / ps); // 수면·카메라 가까이서 부드럽게
        if (aA.w > 0.5 && aA.w < 1.5) { vec2 d = (viewMatrix * vec4(aCol.rgb, 0.0)).xy; float l = length(d); vR = l > 0.001 ? d / l : vec2(0.0, 1.0); vS = 1.0 + min(2.2, l * 3.2); ps = min(ps * vS, 150.0); a *= smoothstep(0.06, 0.4, -mv.z); }
        vA = a; gl_PointSize = a <= 0.004 ? 0.0 : min(aA.w < 0.5 ? 240.0 : 420.0, max(ps, 1.5)); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `precision highp float; varying float vA, vK, vS; varying vec4 vC; varying vec3 vW; varying vec2 vR; ${COMMON}
      void main(){
        vec2 p = gl_PointCoord - 0.5; p.y = -p.y; float r = dot(p, p) * 4.0; if (r > 1.0) discard;
        vec2 q = vec2(p.x * vR.x - p.y * vR.y, p.x * vR.y + p.y * vR.x);
        vec3 col; float a;
        if (vK < 0.5) {
          float n = texture2D(uNoise, q * 0.43 + vC.a * vec2(7.3, 3.1)).a, n2 = texture2D(uNoise, q * 1.15 + vC.a * vec2(1.7, 9.2)).b;
          a = smoothstep(1.0, 0.2, sqrt(r) + (n - 0.5) * 0.8 + (n2 - 0.5) * 0.35) * vA;
          float top = 0.5 + p.y + (n - 0.5) * 0.5;
          col = vC.rgb * (uAmb * (0.7 + 0.4 * top) + uSunCol * (0.16 + 0.5 * top) + uFlash * 0.4 + pointLit(vW) * 1.6);
        } else if (vK < 1.5) {
          // 물방울: 진행 방향으로 늘어나고 가장자리가 잘게 부서진 물 조각
          vec2 e = vec2(dot(p, vec2(-vR.y, vR.x)) * vS, dot(p, vR)) * 2.0; float rr2 = dot(e, e); if (rr2 > 1.0) discard;
          float br = texture2D(uNoise, e * 0.32 + vC.a * vec2(5.1, 8.7)).b * 0.6 + texture2D(uNoise, e * 0.8 + vC.a * 3.3).a * 0.4;
          a = smoothstep(0.3, 0.62, (1.0 - rr2) * 0.75 + br * 0.55 - 0.12) * vA;
          col = vec3(0.95, 0.98, 1.0) * (uAmb * 1.15 + uSunCol * (0.5 + 0.5 * smoothstep(0.5, 0.0, length(p - vec2(-0.12, 0.14))))) + uFlash * 0.6 + pointLit(vW);
        } else if (vK < 2.5) {
          float d = sqrt(r), g = pow(1.0 - d, 2.4);
          if (vC.a > 0.5) g = g * 0.7 + (pow(max(1.0 - abs(q.x) * 2.0, 0.0), 3.0) * exp(-abs(q.y) * 34.0) + pow(max(1.0 - abs(q.y) * 2.0, 0.0), 3.0) * exp(-abs(q.x) * 34.0)) * 0.9;
          gl_FragColor = vec4(vC.rgb * g * vA, 0.0); return;
        } else if (vK < 3.5) {
          float hw = 0.34, hh = 0.34 * vC.a; if (abs(q.x) > hw || abs(q.y) > hh) discard;
          a = vA; col = vC.rgb * (uAmb + uSunCol * (0.25 + 0.6 * abs(vR.x)) + pointLit(vW) * 2.0);
        } else {
          a = (1.0 - smoothstep(0.55, 0.75, r)) * vA;
          col = vC.rgb * (uAmb * 0.6 + uSunCol * 1.6 * smoothstep(0.42, 0.0, length(p - vec2(-0.13, 0.15)))) + pointLit(vW) * 0.3;
        }
        gl_FragColor = vec4(finish(applyFog(col, vW, 0.0)) * a, a);
      }`,
  });
}

// ---------- 소용돌이: 가운데로 빨려드는 어두운 물구덩이와 안쪽으로 감기는 거품 팔 ----------
export function whirlMaterial() {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: share({}),
    vertexShader: `uniform float uT, uS; varying vec2 vP; varying vec3 vW; ${WAVE_GLSL}
      void main(){ vP = position.xz; vec4 w = modelMatrix * vec4(position, 1.0); w.y = seaH(w.xz) + 0.012; vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `precision highp float; varying vec2 vP; varying vec3 vW; ${COMMON}
      void main(){ float r = length(vP); if (r > 1.0) discard; float a = atan(vP.y, vP.x), n = texture2D(uNoise, vP * 0.5 + vec2(uT * 0.03, 0.0)).a;
        float s = sin(a * 3.0 + 9.0 * log(r + 0.08) + uT * 3.2 + n * 2.2), arm = smoothstep(0.35, 0.95, s) * smoothstep(0.12, 0.35, r) * (1.0 - smoothstep(0.7, 1.0, r));
        arm *= smoothstep(0.25, 0.6, texture2D(uNoise, vec2(a * 0.6, r * 1.6 - uT * 0.1)).b + 0.2);
        float dark = 1.0 - smoothstep(0.15, 0.95, r); vec3 lit = uAmb * 1.1 + uSunCol * 0.6;
        vec3 col = mix(vec3(0.004, 0.02, 0.04), vec3(0.55, 0.78, 0.86) * lit, arm); col += uFlash * 0.3 * arm;
        gl_FragColor = vec4(finish(applyFog(col, vW, 0.0)), max(dark * 0.88, arm * 0.8)); }` });
}

// ---------- 뱃머리 물날개: 양옆으로 말려 올라가는 물막. 아래는 비치는 청록, 위로 갈수록 흰 거품으로 찢어진다 ----------
export function bowWaveMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: share({ uH: { value: 0 }, uLen: { value: 1 }, uTurn: { value: 0 }, uFlow: { value: 0 } }),
    vertexShader: `attribute float aSide; uniform float uT, uS, uH, uLen, uTurn, uFlow; varying vec2 vUv; varying vec3 vW; ${WAVE_GLSL}
      void main(){ vUv = uv; float u = uv.x, v = uv.y, H = uH * (1.0 + aSide * uTurn);
        float pr = smoothstep(0.0, 0.12, u) * pow(1.0 - u, 1.25) * 1.9, wob = 1.0 + 0.28 * sin(u * 17.0 - uFlow * 9.0 + aSide) + 0.16 * sin(u * 41.0 - uFlow * 17.0);
        float h = v * H * pr * wob, o = 0.006 + 0.062 * pow(u, 0.6) + v * v * (0.03 + 0.8 * H) * (0.35 + u) + u * u * 0.05;
        vec4 w = modelMatrix * vec4((0.275 - 0.36 * u) * uLen, 0.0, aSide * o * uLen, 1.0); w.y = seaH(w.xz) + h * uLen - 0.004; vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `precision highp float; uniform float uH, uFlow; varying vec2 vUv; varying vec3 vW; ${COMMON}
      void main(){ float u = vUv.x, v = vUv.y; vec2 q = vec2(u * 1.5 - uFlow * 0.55, v * 0.42 - uFlow * 0.22);
        float n = texture2D(uNoise, q).a * 0.6 + texture2D(uNoise, q * 2.7 + 0.37).b * 0.4;
        float edge = v * 0.72 + u * 0.42, a = smoothstep(edge - 0.32, edge + 0.1, n + 0.12) * (1.0 - smoothstep(0.72, 1.0, u)) * smoothstep(0.0, 0.02, uH);
        float foam = smoothstep(0.2, 0.75, v * 0.8 + n * 0.7 - 0.1);
        vec3 lit = uAmb * 1.15 + uSunCol * 0.75, col = mix(vec3(0.16, 0.5, 0.56), vec3(0.95, 0.98, 1.0), foam) * lit + uFlash * 0.5 + pointLit(vW) * 0.6;
        gl_FragColor = vec4(finish(applyFog(col, vW, 0.0)), a * mix(0.62, 0.94, foam)); }`,
  });
}

// ---------- 비 줄기: 카메라 둘레 상자를 끝없이 채우는 가는 띠 (자리 계산은 전부 셰이더에서) ----------
export function rainMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: share({ uAmt: { value: 0 }, uWindV: { value: new THREE.Vector3(1.2, -6, 0.4) } }),
    vertexShader: `attribute vec4 aSeed; attribute vec2 aQ; uniform float uT, uAmt; uniform vec3 uWindV; varying float vA; varying vec2 vQ; varying vec3 vW;
      void main(){
        vec3 box = vec3(5.0, 3.2, 5.0), vel = uWindV * (0.8 + 0.45 * aSeed.w);
        vec3 p = mod(aSeed.xyz * box + vel * uT - cameraPosition, box) - box * 0.5 + cameraPosition; p.y += 1.1;
        vec3 dir = normalize(vel), toC = p - cameraPosition; float dist = length(toC);
        vec3 side = normalize(cross(dir, toC));
        float len = 0.12 + 0.15 * aSeed.w, wd = max(0.0022, dist * 0.0017);
        p += dir * (aQ.y - 0.5) * len + side * aQ.x * wd;
        vA = step(fract(aSeed.x * 37.7 + aSeed.z * 11.3), uAmt) * smoothstep(0.15, 0.6, dist) * (1.0 - smoothstep(1.7, 2.5, dist)) * (0.55 + 0.45 * aSeed.w);
        vQ = aQ; vW = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: `precision highp float; varying float vA; varying vec2 vQ; varying vec3 vW; ${COMMON}
      void main(){ float a = vA * (1.0 - abs(vQ.x) * 2.0) * smoothstep(0.0, 0.25, vQ.y) * smoothstep(1.0, 0.5, vQ.y) * 0.6; if (a < 0.004) discard;
        vec3 col = vec3(0.72, 0.82, 0.95) * (uAmb * 1.5 + uSunCol * 0.4 + uFlash * 1.5 + pointLit(vW));
        gl_FragColor = vec4(finish(col), a); }`,
  });
}
// ---------- 수면에 튀는 빗방울: 잠깐 솟는 물방울 + 납작하게 퍼지는 고리 ----------
export function rainSplashMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: share({ uAmt: { value: 0 }, uC: { value: new THREE.Vector2() }, uPx: { value: 600 } }),
    vertexShader: `attribute vec4 aSeed; uniform float uT, uS, uAmt, uPx; uniform vec2 uC; varying float vA, vK; varying vec3 vW; ${WAVE_GLSL}
      float h1(float n){ return fract(sin(n * 127.1 + 311.7) * 43758.5453); }
      void main(){
        float ph = uT * (2.2 + aSeed.w) + aSeed.z * 9.0, cyc = floor(ph), k = fract(ph);
        vec2 o = vec2(h1(aSeed.x * 91.0 + cyc * 1.37), h1(aSeed.y * 57.0 + cyc * 2.11)) * 2.0 - 1.0;
        vec2 X = uC + o * 3.4; vW = vec3(X.x, seaH(X) + 0.008, X.y); vK = k;
        vec4 mv = viewMatrix * vec4(vW, 1.0);
        vA = step(aSeed.z, uAmt) * (1.0 - k) * (1.0 - smoothstep(2.2, 3.4, length(o * 3.4)));
        gl_PointSize = min(40.0, (0.022 + 0.04 * k) * uPx / max(0.05, -mv.z)); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `precision highp float; varying float vA, vK; varying vec3 vW; ${COMMON}
      void main(){ vec2 p = gl_PointCoord - 0.5; float r = length(vec2(p.x, p.y * 2.6)) * 2.0;
        float ring = smoothstep(0.55, 0.8, r) * (1.0 - smoothstep(0.82, 1.0, r)), dot1 = (1.0 - smoothstep(0.0, 0.28, length(vec2(p.x * 2.4, p.y + 0.1 * vK) * 2.0))) * (1.0 - vK);
        float a = (ring * 0.3 + dot1 * 1.0) * vA; if (a < 0.01) discard;
        vec3 col = vec3(0.85, 0.92, 1.0) * (uAmb * 1.5 + uSunCol * 0.5 + uFlash);
        gl_FragColor = vec4(finish(applyFog(col, vW, 0.0)), a); }`,
  });
}
// ---------- 번개 줄기: 화면에서 일정한 굵기의 빛 띠 ----------
export function boltMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uPow: { value: 0 }, uAsp: { value: 1.78 }, uH: { value: 800 } },
    vertexShader: `attribute vec3 aO; attribute vec3 aQ; uniform float uAsp, uH; varying float vX, vI; // aQ: 옆(±1)·끝(부호 뒤집힘), 굵기(px), 밝기
      void main(){ vec4 a = projectionMatrix * viewMatrix * vec4(position, 1.0), b = projectionMatrix * viewMatrix * vec4(aO, 1.0);
        vec2 d = (b.xy / max(b.w, 0.01) - a.xy / max(a.w, 0.01)) * vec2(uAsp, 1.0); d = normalize(d + vec2(1e-5, 0.0)); if (aQ.y < 0.0) d = -d;
        vec2 nrm = vec2(-d.y, d.x) / vec2(uAsp, 1.0);
        a.xy += nrm * aQ.x * abs(aQ.y) / uH * 2.0 * a.w; vX = aQ.x; vI = aQ.z; gl_Position = a; }`,
    fragmentShader: `precision highp float; varying float vX, vI; uniform float uPow;
      void main(){ float d = abs(vX); float g = pow(1.0 - d, 3.0) * 0.5 + (1.0 - smoothstep(0.05, 0.14, d)) * 1.3; gl_FragColor = vec4(vec3(0.74, 0.83, 1.0) * g * vI * uPow, 1.0); }`,
  });
}
// ---------- 낮게 깔려 흘러가는 안개 띠 ----------
export function fogBankMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: share({ uAmt: { value: 1 } }),
    vertexShader: `attribute vec2 aSA; varying vec2 vUv; varying vec3 vW; varying float vS, vA; void main(){ vUv = uv; vW = position; vS = aSA.x; vA = aSA.y; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `precision highp float; varying vec2 vUv; varying vec3 vW; varying float vS, vA; uniform float uAmt; ${COMMON}
      void main(){
        float n = texture2D(uNoise, vec2(vUv.x * 0.5 + vS + uT * 0.006, vUv.y * 0.22 + vS * 3.7)).b * 0.65 + texture2D(uNoise, vec2(vUv.x * 1.3 - uT * 0.011, vUv.y * 0.55 + vS)).b * 0.35;
        float edge = smoothstep(0.0, 0.3, vUv.x) * smoothstep(1.0, 0.7, vUv.x) * smoothstep(0.0, 0.12, vUv.y) * pow(1.0 - vUv.y, 1.3);
        float a = smoothstep(0.22, 0.7, n + edge * 0.4) * edge * vA * uAmt; if (a < 0.004) discard;
        vec3 v = vW - cameraPosition; vec3 col = fogColor(normalize(v)) * (1.03 + 0.1 * n) + pointLit(vW) * 0.4;
        gl_FragColor = vec4(finish(col), a * 0.8);
      }`,
  });
}
// ---------- 해에서 퍼지는 빛줄기 ----------
export function sunRayMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: share({ uRay: { value: 0 } }),
    vertexShader: `varying vec2 vP; varying vec3 vD; void main(){ vP = position.xy; vec4 w = modelMatrix * vec4(position, 1.0); vD = w.xyz - cameraPosition; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `precision highp float; varying vec2 vP; varying vec3 vD; uniform float uRay; ${COMMON}
      void main(){
        float r = length(vP), an = atan(vP.y, vP.x) / 6.2832;
        float n = texture2D(uNoise, vec2(an * 1.0 + uT * 0.0016, 0.37)).b * 0.6 + texture2D(uNoise, vec2(an * 3.0 - uT * 0.0027, 0.71)).b * 0.4;
        float n2 = texture2D(uNoise, vec2(an * 7.0 + uT * 0.004, 0.13)).a;
        float ray = smoothstep(0.42, 0.72, n) * (0.6 + 0.4 * smoothstep(0.35, 0.7, n2));
        float fall = pow(max(1.0 - r, 0.0), 2.2) * smoothstep(0.02, 0.16, r);
        float up = smoothstep(-0.22, 0.02, normalize(vD).y);
        gl_FragColor = vec4(uSunCol * (ray * fall * 0.3 + pow(max(1.0 - r, 0.0), 6.0) * 0.06) * uRay * up, 1.0);
      }`,
  });
}
