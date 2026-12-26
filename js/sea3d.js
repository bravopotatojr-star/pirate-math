// 3D 항해 화면.
// 1) Sea3DLegacy: 외부 라이브러리 없이 직접 그리는 예전 화면 (three.js를 못 쓸 때의 대비책)
// 2) 파일 끝에서 js/sea3/main.js(three.js 화면)를 불러와, 성공하면 Sea3D가 그쪽으로 넘어간다
// 좌표: 해도의 (x, y) → 3D의 (x, 높이, −y). 단위는 해도 1칸.
var Sea3DLegacy = (() => {
  const WAVES = [ // 방향x, 방향z, 파수, 진폭, 속도
    [0.96, 0.29, 2.2, 0.055, 1.3], [-0.37, 0.93, 3.1, 0.035, 1.7],
    [0.71, -0.71, 5.3, 0.018, 2.4], [0.2, 0.98, 9.0, 0.008, 3.3],
  ];
  const WGLSL = `
    float amp(float s){ return 0.45 + 1.5 * s; }
    float waveH(vec2 p, float t, float s, out vec2 d){
      float h = 0.0; d = vec2(0.0);
      ${WAVES.map(w => `{ vec2 k = vec2(${w[0].toFixed(3)}, ${w[1].toFixed(3)}); float ph = dot(k, p) * ${w[2].toFixed(2)} + t * ${w[4].toFixed(2)}; float a = ${w[3].toFixed(4)} * amp(s); h += a * sin(ph); d += a * ${w[2].toFixed(2)} * k * cos(ph); }`).join('\n')}
      return h;
    }`;
  function waveJS(x, z, t, s) {
    let h = 0, dx = 0, dz = 0; const am = 0.45 + 1.5 * s;
    for (const w of WAVES) { const ph = (w[0] * x + w[1] * z) * w[2] + t * w[4], a = w[3] * am; h += a * Math.sin(ph); dx += a * w[2] * w[0] * Math.cos(ph); dz += a * w[2] * w[1] * Math.cos(ph); }
    return [h, dx, dz];
  }

  const VS_SEA = `attribute vec2 aP; uniform mat4 uVP; uniform vec2 uC; uniform float uT, uS; varying vec3 vW; ${WGLSL}
    void main(){ vec2 p = aP + uC; vec2 d; float h = waveH(p, uT, uS, d); vW = vec3(p.x, h, p.y); gl_Position = uVP * vec4(vW, 1.0); }`;
  const NOISE = `
    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
    float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += a * noise(p); p = p * 2.03 + vec2(17.0, 9.0); a *= 0.5; } return s; }`;
  const FS_SEA = `precision highp float; varying vec3 vW; uniform float uT, uS, uFog, uFlash, uLineOn, uV; uniform vec3 uCam, uBoat, uFogCol, uSkyTop, uDeep, uMid, uSun, uL; uniform vec2 uFwd; uniform vec4 uLine; ${WGLSL} ${NOISE}
    float seg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h); }
    void main(){
      vec2 p = vW.xz; vec2 d; float h = waveH(p, uT, uS, d);
      vec3 v = normalize(uCam - vW); float dist = length(uCam - vW);
      float det = 1.0 / (1.0 + dist * 0.45), e = 0.02;
      vec2 q = p * 4.0 + vec2(uT * 0.3, -uT * 0.2); float n0 = fbm(q);
      d += vec2(fbm(q + vec2(e * 4.0, 0.0)) - n0, fbm(q + vec2(0.0, e * 4.0)) - n0) / e * 0.05 * amp(uS) * det;
      vec2 q2 = p * 17.0 + vec2(-uT * 0.9, uT * 0.7); float m0 = noise(q2);
      d += vec2(noise(q2 + vec2(0.3, 0.0)) - m0, noise(q2 + vec2(0.0, 0.3)) - m0) * 0.4 * det * det * amp(uS);
      vec3 n = normalize(vec3(-d.x, 1.0, -d.y));
      float fr = 0.02 + 0.98 * pow(1.0 - max(dot(n, v), 0.0), 5.0);
      vec3 r = reflect(-v, n); r.y = abs(r.y);
      vec3 skyR = mix(uFogCol, uSkyTop, pow(r.y, 0.5)) + uFlash * vec3(0.55, 0.62, 0.75);
      float hh = h / amp(uS);
      vec3 L = normalize(uL);
      vec3 water = mix(uDeep, uMid, smoothstep(-0.08, 0.1, hh));
      water += uMid * 0.9 * smoothstep(0.03, 0.11, hh) * (0.5 + 0.5 * max(dot(v.xz, normalize(d + 0.001)), 0.0));
      water *= 0.6 + 0.6 * max(dot(n, L), 0.0);
      vec3 col = mix(water, skyR, fr * 0.85);
      col += pow(max(dot(reflect(-L, n), v), 0.0), 110.0) * uSun * (0.9 + uFlash * 3.0);
      col += pow(max(dot(reflect(-L, n), v), 0.0), 9.0) * uSun * 0.07;
      float fN = fbm(p * 7.0 + vec2(uT * 0.5, uT * 0.3));
      float crest = smoothstep(0.03, 0.105, hh) * (0.25 + 0.75 * uS);
      float foam = smoothstep(0.5, 0.85, crest * 1.25 + fN * 0.75 - 0.3);
      vec2 wd = vec2(0.96, 0.29); float streak = fbm(vec2(dot(p, wd) * 1.3 + uT * 0.25, dot(p, vec2(-wd.y, wd.x)) * 13.0));
      foam += smoothstep(0.6, 0.82, streak) * 0.3 * uS * smoothstep(-0.05, 0.05, hh);
      // 선체 둘레의 거품과 길게 남는 항적
      vec2 rel = p - uBoat.xz; float f = dot(rel, uFwd), side = abs(dot(rel, vec2(-uFwd.y, uFwd.x)));
      float ring = 1.0 - smoothstep(0.05, 0.085, length(vec2(f * 0.21, side * 0.72)));
      foam += ring * (0.3 + 0.7 * fN) * (0.3 + 0.7 * uV);
      float wN = fbm(p * 20.0 - uFwd * uT * 2.0);
      float wkW = 0.07 - f * 0.2;
      float wake = smoothstep(-0.18, -0.3, f) * (1.0 - smoothstep(0.6, 3.4, -f)) * uV;
      foam += wake * (1.0 - smoothstep(wkW * 0.25, wkW * 0.55, side)) * (0.3 + 0.7 * wN);
      foam += wake * smoothstep(wkW * 0.72, wkW * 0.95, side) * (1.0 - smoothstep(wkW * 0.95, wkW * 1.2, side)) * (0.5 + 0.5 * wN) * 0.9;
      float bow = smoothstep(0.12, 0.26, f) * (1.0 - smoothstep(0.26, 0.4, f)) * (1.0 - smoothstep(0.02, 0.1 + (0.3 - f) * 0.4, side)) * uV;
      foam += bow * (0.5 + 0.5 * wN);
      vec3 foamCol = (vec3(0.86, 0.93, 0.95) * (0.55 + 0.55 * max(dot(n, L), 0.0))) * (0.35 + uSun * 0.7 + uSkyTop * 0.5) + uFlash * 0.5;
      col = mix(col, foamCol, clamp(foam, 0.0, 1.0) * 0.92);
      // 선체 그림자
      col *= 1.0 - 0.35 * (1.0 - smoothstep(0.03, 0.075, length(vec2((f + 0.02) * 0.2, (dot(rel, vec2(-uFwd.y, uFwd.x)) - 0.03) * 0.6))));
      // 지도 격자와 지시 항로
      float fade = 1.0 - smoothstep(3.5, 8.0, dist);
      vec2 gp = abs(fract(p + 0.5) - 0.5); float w = 0.004 + dist * 0.0014;
      float gl = (1.0 - smoothstep(w, w * 2.2, min(gp.x, gp.y))) * fade;
      col = mix(col, vec3(0.75, 1.0, 0.95), gl * 0.16);
      float ax = (1.0 - smoothstep(w * 1.6, w * 3.4, min(abs(p.x), abs(p.y)))) * fade;
      col = mix(col, vec3(1.0, 0.82, 0.3), ax * 0.6);
      if (uLineOn > 0.5) {
        float ld = seg(p, uLine.xy, uLine.zw); float dash = step(0.5, fract(dot(p, normalize(uLine.zw - uLine.xy)) * 2.5 - uT * 0.6));
        col = mix(col, vec3(1.0, 0.92, 0.45), (1.0 - smoothstep(0.012, 0.03, ld)) * (0.45 + 0.55 * dash) * (1.0 - smoothstep(5.0, 10.0, dist)));
      }
      float fog = 1.0 - exp(-dist * uFog);
      gl_FragColor = vec4(mix(col, uFogCol + uFlash * 0.3, fog), 1.0);
    }`;
  const VS_OBJ = `attribute vec3 aP, aN; attribute vec4 aC; uniform mat4 uVP, uM; varying vec3 vN, vW; varying vec4 vC;
    void main(){ vec4 w = uM * vec4(aP, 1.0); vW = w.xyz; vN = mat3(uM) * aN; vC = aC; gl_Position = uVP * w; }`;
  const FS_OBJ = `precision highp float; varying vec3 vN, vW; varying vec4 vC; uniform vec3 uCam, uFogCol, uSkyTop, uSun, uL; uniform float uFog, uFlash;
    void main(){ vec3 n = normalize(vN), v = normalize(uCam - vW), L = normalize(uL);
      if (dot(n, v) < 0.0) n = -n;
      float dif = max(dot(n, L), 0.0);
      vec3 amb = mix(uFogCol * 0.35, uSkyTop * 0.6 + uFogCol * 0.3, n.y * 0.5 + 0.5) + 0.05;
      vec3 col = vC.rgb * (amb + dif * uSun * 0.85 + uFlash * 0.9);
      float sp = pow(max(dot(reflect(-L, n), v), 0.0), 30.0) * 0.25, rim = pow(1.0 - max(dot(n, v), 0.0), 3.0) * 0.22;
      col += (sp * uSun + rim * (uFogCol + uSkyTop) * 0.5) * (1.0 + uFlash * 2.0);
      col = mix(col, vC.rgb * 1.6 + 0.15, vC.a); float dist = length(uCam - vW);
      float fog = (1.0 - exp(-dist * uFog)) * (1.0 - 0.55 * vC.a);
      gl_FragColor = vec4(mix(col, uFogCol + uFlash * 0.3, fog), 1.0); }`;
  const VS_SKY = `attribute vec2 aP; varying vec2 vP; void main(){ vP = aP; gl_Position = vec4(aP, 0.999, 1.0); }`;
  const FS_SKY = `precision highp float; varying vec2 vP; uniform float uT, uFlash, uS, uYaw, uCov, uSunA; uniform vec3 uFogCol, uSkyTop, uCloud, uSun; ${NOISE}
    void main(){ float y = vP.y * 0.5 + 0.5; vec2 q = vec2(vP.x * 1.3 + cos(uYaw) * 2.4 + uT * 0.02, y * 2.6 + sin(uYaw) * 2.4);
      float c = fbm(q * 1.6 + vec2(uT * 0.015, 0.0)), c2 = fbm(q * 3.7 - vec2(uT * 0.04, uT * 0.01));
      float cl = smoothstep(1.0 - uCov, 1.25 - uCov, c * 0.75 + c2 * 0.4) * smoothstep(0.5, 0.62, y);
      vec3 sky = mix(uFogCol, uSkyTop, smoothstep(0.48, 1.0, y));
      // 해: 화면이 도는 만큼 좌우로 움직인다
      float da = uYaw - uSunA; da = atan(sin(da), cos(da));
      vec2 sp = vec2(vP.x + da * 1.25, (y - 0.6) * 1.6); float sd = length(sp);
      sky += uSun * (exp(-sd * sd * 60.0) * 1.6 + exp(-sd * 2.6) * 0.35);
      vec3 cloud = uCloud * (0.72 + 0.4 * c2) + uSun * exp(-sd * 2.0) * 0.4;
      vec3 col = mix(sky, cloud, cl * 0.92) + uFlash * (0.25 + c2) * vec3(0.5, 0.55, 0.7);
      col = mix(col, uFogCol, 1.0 - smoothstep(0.44, 0.56, y));
      gl_FragColor = vec4(col, 1.0); }`;
  const drops = [];
  // 하늘빛: 맑은 낮, 금빛 오후, 안개, 폭풍, 노을
  const SKIES = {
    day:    { fog: [0.66, 0.86, 0.93], top: [0.13, 0.42, 0.8], cloud: [1, 1, 1], deep: [0.0, 0.2, 0.34], mid: [0.03, 0.5, 0.5], sun: [1.0, 0.97, 0.88], L: [-0.35, 0.8, -0.5], cov: 0.5, dens: 0.022 },
    gold:   { fog: [0.98, 0.78, 0.55], top: [0.22, 0.42, 0.7], cloud: [1.0, 0.86, 0.7], deep: [0.0, 0.17, 0.3], mid: [0.05, 0.42, 0.44], sun: [1.0, 0.8, 0.5], L: [-0.6, 0.42, -0.5], cov: 0.55, dens: 0.026 },
    fog:    { fog: [0.62, 0.68, 0.7], top: [0.5, 0.57, 0.62], cloud: [0.7, 0.74, 0.76], deep: [0.03, 0.14, 0.2], mid: [0.12, 0.3, 0.33], sun: [0.5, 0.5, 0.48], L: [-0.3, 0.8, -0.4], cov: 0.95, dens: 0.5 },
    storm:  { fog: [0.06, 0.1, 0.14], top: [0.015, 0.025, 0.04], cloud: [0.13, 0.17, 0.22], deep: [0.004, 0.035, 0.06], mid: [0.02, 0.13, 0.16], sun: [0.45, 0.55, 0.65], L: [-0.4, 0.55, -0.7], cov: 0.92, dens: 0.085 },
    sunset: { fog: [1.0, 0.6, 0.36], top: [0.2, 0.26, 0.52], cloud: [1.0, 0.62, 0.5], deep: [0.02, 0.1, 0.22], mid: [0.16, 0.3, 0.4], sun: [1.0, 0.62, 0.3], L: [-0.75, 0.22, -0.4], cov: 0.6, dens: 0.03 },
  };
  let gl, cv, fx, fg, P = {}, seaBuf, seaN, skyBuf, boatMesh, otherMesh, sceneMesh = null, pillarMesh, ok = false, bolt = null, sprayOn = false, whale = null, whaleMesh, whaleNext = 0, sk = null, farMesh;
  let camTh = 0, VP = new Float32Array(16);
  const rain = Array.from({ length: 260 }, () => ({ x: Math.random(), y: Math.random(), l: 0.02 + Math.random() * 0.035, v: 1.1 + Math.random() * 0.9 }));

  // ----- 행렬 -----
  function persp(fov, asp, n, f) { const t = 1 / Math.tan(fov / 2), o = new Float32Array(16); o[0] = t / asp; o[5] = t; o[10] = (f + n) / (n - f); o[11] = -1; o[14] = 2 * f * n / (n - f); return o; }
  function lookAt(e, c, up) {
    let z = [e[0] - c[0], e[1] - c[1], e[2] - c[2]]; let l = Math.hypot(...z); z = z.map(v => v / l);
    let x = [up[1] * z[2] - up[2] * z[1], up[2] * z[0] - up[0] * z[2], up[0] * z[1] - up[1] * z[0]]; l = Math.hypot(...x); x = x.map(v => v / l);
    const y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]];
    return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -(x[0] * e[0] + x[1] * e[1] + x[2] * e[2]), -(y[0] * e[0] + y[1] * e[1] + y[2] * e[2]), -(z[0] * e[0] + z[1] * e[1] + z[2] * e[2]), 1]);
  }
  function mul(a, b) { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; }
  function model(x, y, z, yaw, pitch, roll, s) {
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll); s = s || 1;
    // R = Ry(yaw) * Rz(pitch) * Rx(roll), 모델의 앞은 +X
    const m = [cy * cp, sp, -sy * cp, 0, -cy * sp * cr + sy * sr, cp * cr, sy * sp * cr + cy * sr, 0, cy * sp * sr + sy * cr, -cp * sr, -sy * sp * sr + cy * cr, 0, x, y, z, 1];
    for (let i = 0; i < 12; i++) m[i] *= s;
    return new Float32Array(m);
  }

  // ----- 모형 만들기 -----
  function builder() {
    const a = [];
    const tri = (p, q, r, c) => { const u = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], v = [r[0] - p[0], r[1] - p[1], r[2] - p[2]]; let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...n) || 1; n = n.map(k => k / l); [p, q, r].forEach(t => a.push(t[0], t[1], t[2], n[0], n[1], n[2], c[0], c[1], c[2], c[3] || 0)); };
    const quad = (p, q, r, s, c) => { tri(p, q, r, c); tri(p, r, s, c); };
    const box = (x, y, z, w, h, d, c) => { const x0 = x - w / 2, x1 = x + w / 2, y0 = y, y1 = y + h, z0 = z - d / 2, z1 = z + d / 2;
      quad([x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], c); quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], c); quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], c);
      quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], c); quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], c); };
    const rock = (x, z, r, h, seed) => { const n = 6, pts = []; for (let i = 0; i < n; i++) { const an = i / n * 6.283, rr = r * (0.7 + 0.5 * Math.abs(Math.sin(seed * 12.9 + i * 4.1))); pts.push([x + Math.cos(an) * rr, -0.06, z + Math.sin(an) * rr]); }
      const top = [x + r * 0.15, h, z - r * 0.1]; for (let i = 0; i < n; i++) tri(pts[(i + 1) % n], pts[i], top, [0.2 + 0.05 * (i % 2), 0.17, 0.19, 0]); };
    return { a, tri, quad, box, rock };
  }
  function mesh(arr) { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(arr), gl.STATIC_DRAW); return { b, n: arr.length / 10 }; }
  // 범선 모형: 단면을 이어 붙인 선체, 높은 고물, 돛대 셋, 바람 받은 돛, 밧줄
  function shipShape(B, x, z, s, hull, sail, yaw) {
    const cs = Math.cos(yaw || 0), sn = Math.sin(yaw || 0), T = p => [x + (p[0] * cs + p[2] * sn) * s, p[1] * s, z + (-p[0] * sn + p[2] * cs) * s];
    const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const Q = (p, q, r, t, c, o) => { const n = cross(sub(q, p), sub(r, p)); if (n[0] * o[0] + n[1] * o[1] + n[2] * o[2] < 0) B.quad(T(p), T(t), T(r), T(q), c); else B.quad(T(p), T(q), T(r), T(t), c); };
    const bx = (cx, cy, cz, w, h, d, c) => { const x0 = cx - w / 2, x1 = cx + w / 2, y0 = cy, y1 = cy + h, z0 = cz - d / 2, z1 = cz + d / 2;
      Q([x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], c, [0, 1, 0]); Q([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], c, [0, 0, 1]); Q([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], c, [0, 0, -1]);
      Q([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], c, [1, 0, 0]); Q([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], c, [-1, 0, 0]); };
    const beam = (a, b, th, c) => { const dd = sub(b, a); let u = cross(dd, [0, 1, 0]); if (Math.hypot(...u) < 1e-6) u = [1, 0, 0]; const ul = Math.hypot(...u); u = u.map(k => k / ul * th); let w = cross(dd, u); const wl = Math.hypot(...w) || 1; w = w.map(k => k / wl * th);
      const P = (o, i, j) => [o[0] + u[0] * i + w[0] * j, o[1] + u[1] * i + w[1] * j, o[2] + u[2] * i + w[2] * j];
      [[1, 1, 1, -1], [1, -1, -1, -1], [-1, -1, -1, 1], [-1, 1, 1, 1]].forEach(k => { const o = [u[0] * (k[0] + k[2]) + w[0] * (k[1] + k[3]), u[1] * (k[0] + k[2]) + w[1] * (k[1] + k[3]), u[2] * (k[0] + k[2]) + w[2] * (k[1] + k[3])]; Q(P(a, k[0], k[1]), P(a, k[2], k[3]), P(b, k[2], k[3]), P(b, k[0], k[1]), c, o); }); };
    const wood = [0.3, 0.19, 0.1, 0], woodD = [0.17, 0.105, 0.06, 0], tar = [0.06, 0.05, 0.045, 0], deckC = [0.56, 0.43, 0.27, 0], rope = [0.2, 0.16, 0.11, 0], gold = [0.95, 0.72, 0.22, 0.25], lamp = [1.0, 0.82, 0.45, 0.9], below = [0.2, 0.26, 0.22, 0];
    // 갑판 높이: 뒤로 갈수록 한 층씩 높아진다
    const deckY = u => u < 0.13 ? 0.142 : u < 0.3 ? 0.112 : u > 0.82 ? 0.092 : 0.066;
    const N = 20, st = [];
    for (let i = 0; i <= N; i++) { const u = i / N, X = -0.27 + 0.54 * u;
      const bw = 0.078 * (0.7 + 0.3 * Math.sin(Math.min(u / 0.4, 1) * Math.PI / 2)) * (u > 0.6 ? Math.pow(Math.max(0, 1 - Math.pow((u - 0.6) / 0.4, 2.0)), 0.75) : 1);
      const dy = deckY(u), ky = -0.062 + 0.05 * Math.pow(u, 6) + 0.012 * Math.pow(1 - u, 4);
      st.push({ u, X, bw, dy, top: dy + 0.02, ky, wl: 0.004 + 0.01 * Math.pow(u, 3) }); }
    for (let i = 0; i < N; i++) { const a = st[i], b = st[i + 1], ta = Math.max(a.top, a.top), tb = Math.max(b.top, b.top), tp = Math.max(ta, tb);
      [1, -1].forEach(sg => { const o = [0.1, 0.15, sg];
        const A = (k, y, w) => [k.X, y, sg * k.bw * w];
        Q([a.X, a.ky, 0], [b.X, b.ky, 0], A(b, b.wl - 0.02, 0.72), A(a, a.wl - 0.02, 0.72), below, [0, -1, sg]);
        Q(A(a, a.wl - 0.02, 0.72), A(b, b.wl - 0.02, 0.72), A(b, b.wl + 0.012, 1.0), A(a, a.wl + 0.012, 1.0), woodD, o);
        Q(A(a, a.wl + 0.012, 1.0), A(b, b.wl + 0.012, 1.0), A(b, b.wl + 0.02, 1.02), A(a, a.wl + 0.02, 1.02), tar, o);
        Q(A(a, a.wl + 0.02, 1.02), A(b, b.wl + 0.02, 1.02), A(b, b.wl + 0.042, 1.0), A(a, a.wl + 0.042, 1.0), hull, o);
        Q(A(a, a.wl + 0.042, 1.0), A(b, b.wl + 0.042, 1.0), A(b, b.wl + 0.048, 1.0), A(a, a.wl + 0.048, 1.0), tar, o);
        Q(A(a, a.wl + 0.048, 1.0), A(b, b.wl + 0.048, 1.0), A(b, tp, 0.9), A(a, tp, 0.9), wood, o);
        Q(A(a, tp, 0.9), A(b, tp, 0.9), A(b, tp, 0.8), A(a, tp, 0.8), woodD, [0, 1, 0]);
        Q(A(a, tp, 0.8), A(b, tp, 0.8), A(b, Math.max(a.dy, b.dy), 0.8), A(a, Math.max(a.dy, b.dy), 0.8), woodD, [0, 0, -sg]);
        // 대포 구멍
        if (i > 4 && i < 16 && i % 2 === 0) { const xm = (a.X + b.X) / 2, bwm = (a.bw + b.bw) / 2; bx(xm, a.wl + 0.025, sg * (bwm * 1.01), 0.012, 0.012, 0.004, [0.03, 0.03, 0.03, 0]); }
      });
      const dyy = Math.max(a.dy, b.dy);
      Q([a.X, dyy, -a.bw * 0.8], [a.X, dyy, a.bw * 0.8], [b.X, dyy, b.bw * 0.8], [b.X, dyy, -b.bw * 0.8], deckC, [0, 1, 0]);
      if (Math.abs(a.dy - b.dy) > 0.001) { const lo = Math.min(a.dy, b.dy), X = a.dy > b.dy ? b.X : a.X; Q([X, lo, -b.bw * 0.8], [X, lo, b.bw * 0.8], [X, dyy, b.bw * 0.8], [X, dyy, -b.bw * 0.8], wood, [a.dy > b.dy ? 1 : -1, 0, 0]); }
    }
    { const a = st[0], w = a.bw; // 고물: 창과 등불
      Q([a.X, a.ky, 0], [a.X, a.wl, w * 0.9], [a.X - 0.012, a.top, w * 0.9], [a.X - 0.012, a.top, 0], wood, [-1, 0, 0]);
      Q([a.X, a.ky, 0], [a.X, a.wl, -w * 0.9], [a.X - 0.012, a.top, -w * 0.9], [a.X - 0.012, a.top, 0], wood, [-1, 0, 0]);
      [-0.03, 0, 0.03].forEach(zc => { bx(a.X - 0.012, 0.085, zc, 0.004, 0.022, 0.02, lamp); bx(a.X - 0.01, 0.048, zc, 0.004, 0.018, 0.018, lamp); });
      bx(a.X - 0.012, 0.112, 0, 0.006, 0.006, w * 1.7, gold); bx(a.X - 0.012, 0.074, 0, 0.006, 0.005, w * 1.7, gold);
      bx(a.X - 0.02, a.top + 0.004, 0, 0.012, 0.022, 0.012, lamp); bx(a.X - 0.02, a.top + 0.004, w * 0.7, 0.01, 0.016, 0.01, lamp); bx(a.X - 0.02, a.top + 0.004, -w * 0.7, 0.01, 0.016, 0.01, lamp);
      bx(a.X - 0.006, -0.05, 0, 0.02, 0.07, 0.006, woodD); }
    // 난간 기둥
    for (let i = 0; i < 6; i++) [1, -1].forEach(sg => { const k = st[i]; beam([k.X, k.top, sg * k.bw * 0.85], [k.X, k.top + 0.018, sg * k.bw * 0.85], 0.002, woodD); if (i) { const p = st[i - 1]; beam([p.X, p.top + 0.018, sg * p.bw * 0.85], [k.X, k.top + 0.018, sg * k.bw * 0.85], 0.002, woodD); } });
    // 갑판 위: 화물 덮개, 타륜, 대포, 통
    bx(0.02, 0.066, 0, 0.07, 0.008, 0.05, woodD); bx(-0.19, 0.112, 0, 0.004, 0.026, 0.026, gold); bx(-0.185, 0.112, 0, 0.008, 0.014, 0.01, woodD);
    [-0.02, 0.07, 0.13].forEach(xc => [1, -1].forEach(sg => { bx(xc, 0.066, sg * 0.045, 0.014, 0.009, 0.022, tar); bx(xc, 0.066, sg * 0.036, 0.01, 0.006, 0.01, woodD); }));
    bx(-0.1, 0.066, 0.03, 0.016, 0.02, 0.016, wood); bx(-0.1, 0.066, 0.008, 0.016, 0.02, 0.016, wood);
    // 뱃머리: 앞으로 뻗은 돛대와 금빛 장식
    beam([0.22, 0.1, 0], [0.47, 0.2, 0], 0.006, woodD); bx(0.285, 0.085, 0, 0.03, 0.02, 0.014, gold);
    // 돛대와 가로대, 돛
    const sailQ = (mx, y0, y1, w0, w1, bulge) => { const R = 5, C = 6, pt = (i, j) => { const a = i / C, b = j / R, w = w0 + (w1 - w0) * b; return [mx + 0.012 + bulge * Math.sin(Math.PI * a) * (0.35 + 0.65 * Math.sin(Math.PI * (0.15 + 0.7 * b))), y0 + (y1 - y0) * b - 0.012 * Math.sin(Math.PI * a) * (1 - b), (a - 0.5) * w]; };
      for (let j = 0; j < R; j++) for (let i = 0; i < C; i++) { const sh = 0.94 + 0.06 * ((i + j) % 2), c = [sail[0] * sh, sail[1] * sh, sail[2] * sh, 0]; Q(pt(i, j), pt(i + 1, j), pt(i + 1, j + 1), pt(i, j + 1), c, [1, 0, 0]); }
      beam([mx + 0.006, y0, -w0 / 2 - 0.01], [mx + 0.006, y0, w0 / 2 + 0.01], 0.0035, woodD); beam([mx + 0.006, y1, -w1 / 2 - 0.01], [mx + 0.006, y1, w1 / 2 + 0.01], 0.0035, woodD); };
    const mast = (mx, base, top, ws) => { beam([mx, base, 0], [mx, base + (top - base) * 0.55, 0], 0.0065, woodD); beam([mx, base + (top - base) * 0.55, 0], [mx, top, 0], 0.0045, woodD);
      const h = top - base; let y = base + h * 0.14;
      ws.forEach((w, k) => { const hh = h * (k === 0 ? 0.36 : k === 1 ? 0.27 : 0.17); sailQ(mx, y, y + hh, w, w * 0.8, 0.05 - k * 0.01); y += hh + h * 0.015; });
      bx(mx, base + h * 0.52, 0, 0.024, 0.006, 0.024, woodD); // 망루
      [1, -1].forEach(sg => [-0.02, 0.0, 0.02].forEach(dx => beam([mx + dx, base - 0.01, sg * 0.068], [mx, base + h * 0.52, sg * 0.006], 0.0011, rope))); };
    mast(0.15, 0.066, 0.5, [0.2, 0.16]); mast(-0.01, 0.066, 0.62, [0.24, 0.19, 0.14]); mast(-0.17, 0.112, 0.47, [0.17, 0.13]);
    // 돛대 사이 밧줄과 앞 삼각돛
    beam([0.15, 0.5, 0], [-0.01, 0.62, 0], 0.001, rope); beam([-0.01, 0.62, 0], [-0.17, 0.47, 0], 0.001, rope); beam([0.47, 0.2, 0], [0.15, 0.5, 0], 0.0012, rope); beam([-0.17, 0.47, 0], [-0.285, 0.17, 0], 0.001, rope);
    const tri3 = (p, q, r, c) => { B.tri(T(p), T(q), T(r), c); };
    tri3([0.44, 0.195, 0.004], [0.17, 0.46, 0.004], [0.2, 0.13, 0.03], [sail[0] * 0.97, sail[1] * 0.97, sail[2] * 0.97, 0]);
    tri3([0.36, 0.165, -0.004], [0.165, 0.36, -0.004], [0.19, 0.12, -0.028], [sail[0] * 0.9, sail[1] * 0.9, sail[2] * 0.9, 0]);
    // 깃발
    const fl = [[-0.01, 0.62, 0], [-0.01, 0.66, 0], [-0.075, 0.655, 0.012], [-0.07, 0.625, 0.006]]; beam(fl[0], fl[1], 0.0015, woodD); Q(fl[0], fl[1], fl[2], fl[3], hull, [0, 0, 1]);
  }
  // 고래: 길쭉한 몸통, 꼬리, 지느러미
  function whaleShape(B) {
    const N = 12, M = 8, top = [0.1, 0.13, 0.18, 0], belly = [0.72, 0.76, 0.78, 0];
    const rad = u => 0.062 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.06 + u * 0.94)), 0.6) * (1 - 0.55 * u * u);
    const pt = (i, j) => { const u = i / N, a = j / M * 6.2832, r = rad(u); return [0.24 - 0.5 * u, Math.cos(a) * r * 0.9, Math.sin(a) * r]; };
    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const c = (j >= 3 && j <= 5) ? belly : top; B.quad(pt(i, j + 1), pt(i, j), pt(i + 1, j), pt(i + 1, j + 1), c); }
    B.tri([-0.25, 0, 0], [-0.33, 0.01, 0.1], [-0.3, 0, 0], top); B.tri([-0.25, 0, 0], [-0.3, 0, 0], [-0.33, 0.01, -0.1], top);
    B.tri([0.08, -0.03, 0.05], [0.0, -0.06, 0.15], [-0.02, -0.03, 0.05], top); B.tri([0.08, -0.03, -0.05], [-0.02, -0.03, -0.05], [0.0, -0.06, -0.15], top);
  }
  // 섬: 모래밭, 푸른 언덕, 야자나무
  function islandShape(B, x, z, r, h) {
    const n = 14, sand = [0.93, 0.85, 0.62, 0], green = [0.16, 0.45, 0.2, 0], green2 = [0.1, 0.36, 0.17, 0], rockC = [0.42, 0.4, 0.38, 0];
    const ring = (rr, y, k) => { const o = []; for (let i = 0; i < n; i++) { const a = i / n * 6.2832, w = 0.82 + 0.3 * Math.abs(Math.sin(a * 2.3 + k + x)); o.push([x + Math.cos(a) * rr * w, y, z + Math.sin(a) * rr * w]); } return o; };
    const R0 = ring(r, -0.05, 0), R1 = ring(r * 0.78, 0.03, 0.4), R2 = ring(r * 0.5, h * 0.55, 1.1), R3 = ring(r * 0.2, h, 2.0);
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; B.quad(R0[j], R0[i], R1[i], R1[j], sand); B.quad(R1[j], R1[i], R2[i], R2[j], i % 3 ? green : green2); B.quad(R2[j], R2[i], R3[i], R3[j], i % 4 ? green2 : rockC); B.tri(R3[j], R3[i], [x, h * 1.08, z], green2); }
    for (let k = 0; k < 5; k++) { const a = k * 1.9 + x, px = x + Math.cos(a) * r * 0.62, pz = z + Math.sin(a) * r * 0.62, ht = 0.16 + 0.05 * (k % 3);
      B.box(px, 0.02, pz, 0.012, ht, 0.012, [0.4, 0.3, 0.18, 0]);
      for (let m = 0; m < 5; m++) { const b = m * 1.257; B.tri([px, ht + 0.03, pz], [px + Math.cos(b) * 0.09, ht - 0.01, pz + Math.sin(b) * 0.09], [px + Math.cos(b + 0.5) * 0.06, ht + 0.02, pz + Math.sin(b + 0.5) * 0.06], [0.14, 0.5, 0.2, 0]); } }
  }

  function prog(vs, fs) {
    const mk = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
    const p = gl.createProgram(); gl.attachShader(p, mk(gl.VERTEX_SHADER, vs)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const nm = gl.getActiveUniform(p, i).name; u[nm] = gl.getUniformLocation(p, nm); }
    return { p, u, a: nm => gl.getAttribLocation(p, nm) };
  }
  function init() {
    if (gl) return ok;
    cv = document.getElementById('sea3d'); fx = document.getElementById('seafx');
    try {
      gl = cv.getContext('webgl', { antialias: true, alpha: false }); if (!gl) return false;
      fg = fx.getContext('2d');
      cv.addEventListener('webglcontextlost', e => { e.preventDefault(); ok = false; });
      P.sea = prog(VS_SEA, FS_SEA); P.obj = prog(VS_OBJ, FS_OBJ); P.sky = prog(VS_SKY, FS_SKY);
      const N = 180, R = 15, v = [];
      const gp = i => { const u = -1 + 2 * i / N; return R * (0.14 * u + 0.86 * u * u * u); };
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x0 = gp(i), x1 = gp(i + 1), z0 = gp(j), z1 = gp(j + 1); v.push(x0, z0, x1, z0, x1, z1, x0, z0, x1, z1, x0, z1); }
      seaBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, seaBuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW); seaN = v.length / 2;
      skyBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, skyBuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1]), gl.STATIC_DRAW);
      const B = builder(); shipShape(B, 0, 0, 1, [0.72, 0.14, 0.1, 0], [0.96, 0.92, 0.8, 0]); boatMesh = mesh(B.a);
      const O = builder(); shipShape(O, 0, 0, 1, [0.16, 0.36, 0.6, 0], [0.9, 0.86, 0.74, 0]); otherMesh = mesh(O.a);
      const Wh = builder(); whaleShape(Wh); whaleMesh = mesh(Wh.a);
      const Fi = builder(); [[-10, -9, 1.6, 0.9], [12, 6, 1.2, 0.7], [11, -10, 2.0, 1.2], [-9, 7, 1.0, 0.55], [2, -13, 1.5, 0.8], [-13, -1, 1.3, 0.75]].forEach(q => islandShape(Fi, q[0], q[1], q[2], q[3])); farMesh = mesh(Fi.a);
      const C = builder(); C.box(0, 0, 0, 0.035, 3.2, 0.035, [1, 0.84, 0.4, 1]); C.box(0, 0, 0, 0.22, 0.02, 0.22, [1, 0.84, 0.4, 1]); pillarMesh = mesh(C.a);
      ok = true;
    } catch (e) { console.error('Sea3D', e); ok = false; }
    return ok;
  }
  // 임무마다 고정된 물체(등대, 부표, 다른 배, 암초)를 한 번 만든다
  function scene(cfg) {
    if (!init()) return false;
    const B = builder();
    B.box(0, -0.05, 0, 0.16, 0.12, 0.16, [0.3, 0.3, 0.32, 0]); B.box(0, 0.07, 0, 0.08, 0.5, 0.08, [0.85, 0.83, 0.78, 0]); B.box(0, 0.57, 0, 0.1, 0.07, 0.1, [1, 0.85, 0.45, 1]);
    (cfg.marks || []).forEach((m, i) => {
      if (m.dyn) return;
      if (m.kind === 'ship') shipShape(B, m.x, -m.y, 0.9, m.rgb || [0.16, 0.36, 0.6, 0], m.sail || [0.9, 0.86, 0.74, 0], m.yaw || 0.6 + i);
      else if (m.kind === 'island') islandShape(B, m.x, -m.y, m.r || 0.5, m.h || 0.35);
      else if (m.kind === 'wreck') { shipShape(B, m.x, -m.y - 0.02, 0.55, [0.2, 0.16, 0.12, 0], [0.45, 0.42, 0.36, 0], 0.9); }
      else if (m.kind === 'rafts') for (let k = 0; k < 6; k++) { const an = k * 1.05, rx = m.x + Math.cos(an) * (0.1 + 0.035 * (k % 3)), rz = -m.y + Math.sin(an) * (0.1 + 0.035 * (k % 2)); B.box(rx, -0.012, rz, 0.05, 0.03, 0.035, [1, 0.5, 0.12, 0]); B.box(rx, 0.018, rz, 0.012, 0.012, 0.012, [1, 0.9, 0.6, 1]); }
      else if (m.kind === 'buoy') { B.box(m.x, -0.04, -m.y, 0.07, 0.1, 0.07, [0.85, 0.2, 0.15, 0]); B.box(m.x, 0.06, -m.y, 0.012, 0.12, 0.012, [0.8, 0.8, 0.8, 0]); B.box(m.x, 0.18, -m.y, 0.035, 0.035, 0.035, [1, 0.3, 0.25, 1]); }
    });
    if (cfg.reef) for (let i = 0; i < cfg.reef.length - 1; i++) {
      const [x0, y0] = cfg.reef[i], [x1, y1] = cfg.reef[i + 1], n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 4);
      for (let k = 0; k <= n; k++) { const s = i * 31 + k * 7; B.rock(x0 + (x1 - x0) * k / n + Math.sin(s) * 0.05, -(y0 + (y1 - y0) * k / n) + Math.cos(s * 1.7) * 0.05, 0.13 + 0.06 * Math.abs(Math.sin(s * 2.3)), 0.12 + 0.16 * Math.abs(Math.sin(s * 3.1)), s); }
    }
    if (sceneMesh) gl.deleteBuffer(sceneMesh.b);
    sceneMesh = mesh(B.a);
    camTh = null;
    return true;
  }
  function drawMesh(m, M) {
    const p = P.obj; gl.bindBuffer(gl.ARRAY_BUFFER, m.b);
    [['aP', 3, 0], ['aN', 3, 12], ['aC', 4, 24]].forEach(([n, s, o]) => { const l = p.a(n); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, s, gl.FLOAT, false, 40, o); });
    gl.uniformMatrix4fv(p.u.uM, false, M); gl.drawArrays(gl.TRIANGLES, 0, m.n);
  }
  const ID = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  function project(x, y, z, w, h) { const cx = VP[0] * x + VP[4] * y + VP[8] * z + VP[12], cy = VP[1] * x + VP[5] * y + VP[9] * z + VP[13], cw = VP[3] * x + VP[7] * y + VP[11] * z + VP[15]; if (cw <= 0.05) return null; return [(cx / cw * 0.5 + 0.5) * w, (1 - (cy / cw * 0.5 + 0.5)) * h, cw]; }

  // s: { t, dt, boat:{x,y,th,v}, rudder, storm, fog, flash, line:[x0,y0,x1,y1]|null, wp:{x,y,name}|null, labels:[{x,y,name,color}] }
  function render(s) {
    if (!ok) return false;
    const w = cv.clientWidth, h = cv.clientHeight, d = Math.min(1.6, (window.devicePixelRatio || 1) * Math.max(1, cv.getBoundingClientRect().width / Math.max(1, cv.clientWidth)));
    if (cv.width !== Math.round(w * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); fx.width = w; fx.height = h; }
    const b = s.boat, t = s.t, st = s.storm;
    const bz = -b.y, wv = waveJS(b.x, bz, t, st);
    const fwd = [Math.cos(b.th), -Math.sin(b.th)];
    // 배의 기울어짐: 파도 경사 + 키를 꺾을 때 기우는 정도
    const slopeF = wv[1] * fwd[0] + wv[2] * fwd[1], slopeS = wv[1] * -fwd[1] + wv[2] * fwd[0];
    const pitch = Math.atan(slopeF) * 0.55, roll = Math.atan(slopeS) * 0.5 - s.rudder * 0.16 * Math.min(1, b.v * 3) + Math.sin(t * 0.9) * 0.02;
    if (camTh == null) camTh = b.th;
    let dth = b.th - camTh; while (dth > Math.PI) dth -= 6.2832; while (dth < -Math.PI) dth += 6.2832;
    camTh += dth * Math.min(1, s.dt * 2.6);
    const cf = [Math.cos(camTh), -Math.sin(camTh)];
    const shake = st * 0.006 + (s.spray || 0) * 0.012;
    const sp = Math.min(1, b.v / 0.222);
    let cd = 1.02 + 0.2 * sp, chh = 0.36 + 0.05 * sp, look = 0.9;
    if (s.cine != null) { const a = b.th + 0.9 + s.cine * 0.22; cf[0] = Math.cos(a); cf[1] = -Math.sin(a); cd = 1.25; chh = 0.38; look = 0.2; camTh = b.th; }
    const eye = [b.x - cf[0] * cd + Math.sin(t * 7) * shake, 0, bz - cf[1] * cd];
    eye[1] = Math.max(chh + wv[0] * 0.6, waveJS(eye[0], eye[2], t, st)[0] + 0.16) + Math.sin(t * 9.1) * shake;
    const ctr = [b.x + cf[0] * look + s.rudder * -cf[1] * -0.12, 0.2 + wv[0] * 0.4, bz + cf[1] * look + s.rudder * cf[0] * -0.12];
    const rollCam = Math.sin(t * 0.8) * 0.035 * st - s.rudder * 0.04;
    const V = lookAt(eye, ctr, [Math.sin(rollCam) * -cf[1], Math.cos(rollCam), Math.sin(rollCam) * cf[0]]);
    VP = mul(persp(0.92 + 0.22 * sp, w / h, 0.03, 80), V);
    sk = SKIES[s.sky] || (s.dawn ? SKIES.sunset : s.fog ? SKIES.fog : st > 0.6 ? SKIES.storm : SKIES.day);
    const fogD = sk.dens, fogCol = sk.fog;

    gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST);
    let p = P.sky; gl.useProgram(p.p); gl.bindBuffer(gl.ARRAY_BUFFER, skyBuf); let l = p.a('aP'); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0);
    gl.uniform1f(p.u.uT, t); gl.uniform1f(p.u.uFlash, s.flash); gl.uniform1f(p.u.uS, st); gl.uniform1f(p.u.uYaw, Math.atan2(-cf[1], cf[0])); gl.uniform3fv(p.u.uFogCol, fogCol); gl.uniform3fv(p.u.uSkyTop, sk.top); gl.uniform3fv(p.u.uCloud, sk.cloud); gl.uniform3fv(p.u.uSun, sk.sun); gl.uniform1f(p.u.uCov, sk.cov); gl.uniform1f(p.u.uSunA, Math.atan2(sk.L[2], sk.L[0]) + Math.PI); gl.drawArrays(gl.TRIANGLES, 0, 6);
    gl.enable(gl.DEPTH_TEST);

    p = P.sea; gl.useProgram(p.p); gl.bindBuffer(gl.ARRAY_BUFFER, seaBuf); l = p.a('aP'); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0);
    gl.uniformMatrix4fv(p.u.uVP, false, VP); gl.uniform2f(p.u.uC, b.x, bz); gl.uniform1f(p.u.uT, t); gl.uniform1f(p.u.uS, st);
    gl.uniform1f(p.u.uFog, fogD); gl.uniform1f(p.u.uFlash, s.flash); gl.uniform3fv(p.u.uCam, eye); gl.uniform3f(p.u.uBoat, b.x, 0, bz); gl.uniform2fv(p.u.uFwd, fwd); gl.uniform3fv(p.u.uFogCol, fogCol); gl.uniform3fv(p.u.uSkyTop, sk.top); gl.uniform3fv(p.u.uDeep, sk.deep); gl.uniform3fv(p.u.uMid, sk.mid); gl.uniform3fv(p.u.uSun, sk.sun); gl.uniform3fv(p.u.uL, sk.L);
    gl.uniform1f(p.u.uV, Math.min(1, b.v * 4.5)); gl.uniform1f(p.u.uLineOn, s.line ? 1 : 0); if (s.line) gl.uniform4f(p.u.uLine, s.line[0], -s.line[1], s.line[2], -s.line[3]);
    gl.drawArrays(gl.TRIANGLES, 0, seaN);

    p = P.obj; gl.useProgram(p.p); gl.uniformMatrix4fv(p.u.uVP, false, VP); gl.uniform3fv(p.u.uCam, eye); gl.uniform3fv(p.u.uFogCol, fogCol); gl.uniform1f(p.u.uFog, fogD); gl.uniform1f(p.u.uFlash, s.flash); gl.uniform3fv(p.u.uSkyTop, sk.top); gl.uniform3fv(p.u.uSun, sk.sun); gl.uniform3fv(p.u.uL, sk.L);
    if (farMesh) drawMesh(farMesh, ID);
    if (sceneMesh) drawMesh(sceneMesh, ID);
    // 고래: 맑은 날, 배 옆에서 솟구쳤다가 떨어진다
    if (st < 0.6 && !s.fog) {
      if (!whale && t > whaleNext) { const sgn = Math.random() < 0.5 ? -1 : 1, a = b.th + sgn * (0.5 + Math.random() * 0.5), dd = 1.3 + Math.random() * 0.8; whale = { t0: t, x: b.x + Math.cos(a) * dd, z: bz - Math.sin(a) * dd, dir: b.th + sgn * 1.2 + Math.PI, px: 0, pz: 0, wet: false }; if (whaleNext === 0) { whale = null; whaleNext = t + 6; } }
      if (whale) { const k = (t - whale.t0) / 3.4; if (k >= 1) { whale = null; whaleNext = t + 16 + Math.random() * 14; } else {
        const adv = (k - 0.5) * 0.9, wx = whale.x + Math.cos(whale.dir) * adv, wz = whale.z - Math.sin(whale.dir) * adv, hy = Math.sin(Math.PI * k) * 0.62 - 0.22, pt = Math.cos(Math.PI * k) * 1.15;
        whale.px = wx; whale.pz = wz; if ((k > 0.1 && !whale.up) || (k > 0.8 && !whale.down)) { whale.splash = true; if (k > 0.8) whale.down = true; else whale.up = true; }
        drawMesh(whaleMesh, model(wx, hy, wz, whale.dir, pt, Math.sin(k * 5) * 0.5, 1.5)); } }
    }
    if (s.wp) drawMesh(pillarMesh, model(s.wp.x, -0.02, -s.wp.y, t * 0.6, 0, 0, 1));
    (s.ships || []).forEach(o => { const ow = waveJS(o.x, -o.y, t, st); drawMesh(otherMesh, model(o.x, ow[0] * 0.6 + 0.01, -o.y, o.yaw, Math.atan(-ow[1]) * 0.35, Math.atan(ow[2]) * 0.35, 0.95)); });
    drawMesh(boatMesh, model(b.x, wv[0] * 0.7 + 0.004, bz, b.th, pitch, roll, 1));

    // 비, 번개, 이름표
    fg.clearRect(0, 0, w, h);
    const n = st < 0.5 ? 0 : Math.floor(rain.length * Math.min(1, (st - 0.4) * 1.8));
    const slant = 0.32 + sp * 0.25;
    fg.strokeStyle = `rgba(200,225,255,${0.16 + 0.2 * st})`; fg.lineWidth = 1; fg.beginPath();
    for (let i = 0; i < n; i++) { const r = rain[i]; r.y += r.v * s.dt * 1.3; r.x -= r.v * slant * s.dt + s.rudder * 0.1 * s.dt; if (r.y > 1) { r.y = -0.05; r.x = Math.random() * 1.4; } fg.moveTo(r.x * w, r.y * h); fg.lineTo((r.x - r.l * slant) * w, (r.y + r.l) * h); }
    fg.stroke();
    fg.strokeStyle = `rgba(215,232,255,${0.1 + 0.16 * st})`; fg.lineWidth = 2.2; fg.beginPath();
    for (let i = 0; i < n / 7; i++) { const r = rain[i], yy = (r.y * 2.3 + i * 0.37) % 1.1 - 0.05, xx = (r.x * 1.7 + i * 0.61) % 1.4; fg.moveTo(xx * w, yy * h); fg.lineTo((xx - 0.11 * slant) * w, (yy + 0.11) * h); }
    fg.stroke();
    fg.font = '15px "Gowun Dodum", sans-serif'; fg.textAlign = 'center';
    (s.labels || []).forEach(m => { const q = project(m.x, m.h || 0.45, -m.y, w, h); if (!q || q[2] > (m.far || (s.fog ? 2.2 : 3.4))) return; const tw = fg.measureText(m.name).width + 14; fg.fillStyle = 'rgba(2,10,20,0.6)'; fg.fillRect(q[0] - tw / 2, q[1] - 20, tw, 24); fg.fillStyle = m.color || '#eaf7fb'; fg.fillText(m.name, q[0], q[1] - 3); });
    // 물보라: 뱃머리와 고래가 일으키는 3D 물방울
    {
      const side = [-fwd[1], fwd[0]], bowX = b.x + fwd[0] * 0.25, bowZ = bz + fwd[1] * 0.25;
      const emit = (k, burst) => { for (let i = 0; i < k; i++) { const sg = Math.random() < 0.5 ? -1 : 1, back = Math.random() * 0.12, out = 0.06 + Math.random() * (burst ? 0.5 : 0.2), up = burst ? 0.3 + Math.random() * 0.6 : 0.08 + Math.random() * 0.2, fw = (burst ? 0.12 : -0.03) + (Math.random() - 0.5) * 0.14 + b.v * 0.4;
        drops.push({ x: bowX - fwd[0] * back + side[0] * sg * 0.02, y: wv[0] + 0.02, z: bowZ - fwd[1] * back + side[1] * sg * 0.02, vx: side[0] * sg * out + fwd[0] * fw, vy: up, vz: side[1] * sg * out + fwd[1] * fw, life: 1, d: 0.5 + Math.random() * 0.7, r: burst ? 1.2 + Math.random() * 2 : 0.8 + Math.random() }); } };
      if (s.dt > 0) emit(Math.round(sp * (2 + st * 3)), false);
      if ((s.spray || 0) > 0.9 && !sprayOn) emit(130, true);
      sprayOn = (s.spray || 0) > 0.9;
      if (whale && whale.splash) { whale.splash = false; for (let i = 0; i < 150; i++) { const a = Math.random() * 6.283, o = Math.random() * 0.5; drops.push({ x: whale.px, y: 0.02, z: whale.pz, vx: Math.cos(a) * o, vy: 0.3 + Math.random() * 0.8, vz: Math.sin(a) * o, life: 1, d: 0.4 + Math.random() * 0.5, r: 1.5 + Math.random() * 2.5 }); } }
      if (drops.length > 700) drops.splice(0, drops.length - 700);
      const lum = Math.round(170 + 85 * Math.min(1, sk.sun[0]));
      for (let i = drops.length - 1; i >= 0; i--) { const q = drops[i]; q.life -= s.dt * q.d; q.vy -= 0.95 * s.dt; q.x += q.vx * s.dt; q.y += q.vy * s.dt; q.z += q.vz * s.dt;
        if (q.life <= 0 || q.y < -0.05) { drops.splice(i, 1); continue; }
        const pr = project(q.x, q.y, q.z, w, h); if (!pr) continue;
        const rad = Math.min(10, q.r * 2.1 / pr[2]); fg.fillStyle = `rgba(${lum},${lum},${lum},${Math.min(0.75, q.life * 0.7)})`; fg.beginPath(); fg.arc(pr[0], pr[1], rad, 0, 6.3); fg.fill(); }
    }
    // 조명탄
    if (s.flare && s.cine != null) {
      const up = Math.min(1, s.cine / 2.2), q = project(s.flare.x, 0.3 + up * 1.5, -s.flare.y, w, h);
      if (q) { const fr = fg.createRadialGradient(q[0], q[1], 0, q[0], q[1], 230); fr.addColorStop(0, 'rgba(255,240,220,0.95)'); fr.addColorStop(0.08, 'rgba(255,90,60,0.75)'); fr.addColorStop(1, 'rgba(255,60,40,0)'); fg.fillStyle = fr; fg.fillRect(0, 0, w, h); }
      fg.fillStyle = `rgba(255,70,40,${0.1 * up})`; fg.fillRect(0, 0, w, h);
    }
    if (s.alert) { fg.font = '700 26px "Gowun Dodum", sans-serif'; fg.textAlign = 'center'; fg.fillStyle = 'rgba(255,214,120,' + (0.6 + 0.4 * Math.sin(t * 14)) + ')'; fg.fillText(s.alert, w * 0.42, h * 0.2); }
    const vg = fg.createRadialGradient(w / 2, h / 2, h * 0.35, w / 2, h / 2, h * 0.85); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, `rgba(0,0,0,${0.22 + 0.33 * Math.min(1, st)})`); fg.fillStyle = vg; fg.fillRect(0, 0, w, h);
    if (s.flash > 0.92 && !bolt) { bolt = []; let bx = w * (0.15 + 0.5 * Math.random()), by = 0; while (by < h * 0.42) { bolt.push([bx, by]); bx += (Math.random() - 0.5) * 70; by += 14 + Math.random() * 30; } }
    if (s.flash < 0.3) bolt = null;
    if (bolt && s.flash > 0.3) { fg.strokeStyle = `rgba(235,242,255,${s.flash})`; fg.lineWidth = 2.5; fg.shadowColor = '#bcd4ff'; fg.shadowBlur = 18; fg.beginPath(); bolt.forEach((q, i) => i ? fg.lineTo(q[0], q[1]) : fg.moveTo(q[0], q[1])); fg.stroke(); fg.shadowBlur = 0; }
    if (s.flash > 0) { fg.fillStyle = `rgba(215,230,255,${s.flash * 0.22})`; fg.fillRect(0, 0, w, h); }
  }
  return { init, scene, render, wave: waveJS, get ok() { return ok; } };
})();

// helm.js가 쓰는 창구: scene(cfg) / render(s) / wave(x, z, t, storm) / ok
var Sea3D = (() => {
  const legacy = Sea3DLegacy;
  let settled = false, flat = false, impl = legacy, lastCfg = null, legacyCv = null;
  const cvNow = () => document.getElementById('sea3d');
  const putCanvas = c => { const cur = cvNow(); if (!c) c = cur.cloneNode(false); if (c === cur) return c; cur.removeAttribute('id'); c.id = 'sea3d'; cur.parentNode.replaceChild(c, cur); return c; };
  function toLegacy(why) {
    if (impl === legacy) return;
    console.warn('Sea3D: three.js 화면을 멈추고 기본 화면으로 돌아감', why || '');
    impl = legacy; putCanvas(legacyCv);
    if (lastCfg) { try { legacy.scene(lastCfg); if (legacy.ok) legacyCv = cvNow(); } catch (e) { console.error(e); } }
  }
  const api = {
    init() { return legacy.init(); },
    scene(cfg) {
      lastCfg = cfg; flat = false;
      if (impl !== legacy) { try { if (impl.scene(cfg)) return true; } catch (e) { console.error('Sea3D', e); } toLegacy('scene'); return legacy.ok; }
      // 예전 화면은 세모·그림자·물길을 그리지 못한다. three.js를 끝내 못 쓰면 그런 항해는 해도(2D)로 한다
      if (settled && (cfg.eng || cfg.bars || cfg.lanes || cfg.twin)) { flat = true; return false; }
      const r = legacy.scene(cfg); if (r && !legacyCv) legacyCv = cvNow(); return r;
    },
    render(s) {
      if (impl !== legacy) { try { if (impl.render(s) !== false) return; } catch (e) { console.error('Sea3D', e); } toLegacy('render'); }
      return legacy.render(s);
    },
    wave(x, z, t, storm) { return impl.wave(x, z, t, storm); },
    get ok() { return !flat && impl.ok; },
    ready: Promise.resolve(),
    get loading() { return !settled; },   // 아직 배 모형을 읽는 중
    get three() { return impl !== legacy; },
  };
  // three.js 화면 불러오기 (모듈·모형을 다 읽은 뒤에 바꿔 끼운다. 실패하면 그대로 둔다)
  if (typeof document !== 'undefined' && !/[?&]sea=legacy/.test(location.search)) {
    // 첫 화면(제목 그림과 단추)을 먼저 다 띄운 뒤에 3D를 읽는다
    api.ready = new Promise(r => document.readyState === 'complete' ? r() : window.addEventListener('load', () => r(), { once: true })).then(() => import('./sea3/main.js')).then(m => {
      const cv = document.createElement('canvas');
      return m.create(cv, document.getElementById('seafx')).then(t => {
        putCanvas(cv); impl = t; api.impl = t;
        if (lastCfg) { let r = false; try { r = t.scene(lastCfg); } catch (e) { console.error('Sea3D', e); } if (!r) toLegacy('scene'); }
      });
    }).catch(e => console.warn('Sea3D: three.js 화면을 쓰지 못해 기본 화면으로 둠', e)).then(() => { settled = true; if (impl === legacy && lastCfg && (lastCfg.eng || lastCfg.bars || lastCfg.lanes || lastCfg.twin)) flat = true; });
  } else settled = true;
  return api;
})();
