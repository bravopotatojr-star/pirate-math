// 소리: BGM 교차 페이드, 효과음, 음성, 글자 소리, 그리고 항해 중 바다 소리 층(Sound.sea)
const Sound = (() => {
  const EXT = ['mp3', 'wav'];
  let muted = false;
  let bgmEl = null, bgmName = null, ducked = false;
  let voiceEl = null;
  let ctx = null, master = null, brown = null, white = null;
  const VOL = { bgm: 0.4, sfx: 0.55, voice: 1.0, sea: 0.9, synth: 0.8, shanty: 0.78 };   // synth: 합성음과 바다 층 전체. shanty: 뱃노래는 배경이 아니라 노래라서 따로 크게 튼다
  const cache = {}, live = new Set();
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // mp3가 없으면 wav로 다시 시도한다
  function load(dir, name) {
    const key = dir + '/' + name;
    if (cache[key]) return cache[key];
    const el = new Audio();
    let i = 0;
    el.preload = 'auto';
    el.addEventListener('error', () => {
      i += 1;
      if (i < EXT.length) { el.src = `assets/${dir}/${name}.${EXT[i]}`; el.load(); }
    });
    el.src = `assets/${dir}/${name}.${EXT[0]}`;
    cache[key] = el;
    return el;
  }

  function fade(el, to, ms, done) {
    const from = el.volume, t0 = performance.now(), id = (el._fade = (el._fade || 0) + 1);
    function step(t) {
      if (el._fade !== id) return;            // 더 새로운 페이드가 시작됐다
      const k = Math.min(1, (t - t0) / ms);
      el.volume = clamp(from + (to - from) * k, 0, 1);
      if (k < 1) requestAnimationFrame(step); else if (done) done();
    }
    requestAnimationFrame(step);
  }

  // 항해 중에는 바다 소리가 주인공이라 음악을 조금 내린다. 음성이 나오면 더 내린다
  // 곡마다 녹음 크기가 달라(−13.4 ~ −17.4 LUFS) 가장 작은 곡에 맞춰 내린다 (assets/sfx/LEVELS.md)
  const BGM_TRIM = { adventure: 0.63, puzzle: 0.72, dawn: 0.79, tense: 0.89, shanty: 0.95, night: 1, fleet: 0.64 };
  const bgmLevel = () => bgmName === 'shanty' ? VOL.shanty * (ducked ? 0.55 : 1) : VOL.bgm * (BGM_TRIM[bgmName] || 1) * (sea.on ? 0.8 : 1) * (ducked ? 0.4 : 1);

  function bgm(name) {
    if (name === bgmName) return;
    const old = bgmEl;
    if (old) fade(old, 0, 900, () => old.pause());
    bgmName = name; bgmEl = null;
    seaBus();
    if (!name) return;
    const el = load('bgm', 'bgm_' + name);
    el.loop = true; el.volume = 0; el.muted = muted;
    try { el.currentTime = 0; } catch (e) {}
    el.play().catch(() => {});
    fade(el, bgmLevel(), 1400);
    bgmEl = el;
  }

  function duck(on) { ducked = on; if (bgmEl) fade(bgmEl, bgmLevel(), 300); }

  // 효과음 한 번. rate로 빠르기(음높이)를, delay(ms)로 늦춤을 줄 수 있다
  function sfx(name, vol, rate, delay) {
    if (muted) return;
    if (delay) { setTimeout(() => sfx(name, vol, rate), delay); return; }
    const base = load('sfx', 'sfx_' + name);
    const el = base.cloneNode();
    el.volume = clamp((vol == null ? 1 : vol) * VOL.sfx, 0, 1);
    if (rate) { try { el.preservesPitch = false; el.playbackRate = rate; } catch (e) {} }
    live.add(el);
    const off = () => live.delete(el);
    el.addEventListener('ended', off); el.addEventListener('error', off);
    el.play().catch(off);
  }

  function voice(name) {
    stopVoice();
    if (muted || !name) return;
    const el = load('voice', name);
    el.volume = VOL.voice;
    try { el.currentTime = 0; } catch (e) {}
    duck(true);
    el.onended = () => duck(false);
    el.play().catch(() => duck(false));
    voiceEl = el;
  }
  function stopVoice() {
    if (voiceEl) { voiceEl.pause(); voiceEl = null; duck(false); }
  }

  // ---------- WebAudio 바탕 ----------
  function ac() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume().catch(() => {}); return ctx; }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain(); master.gain.value = muted ? 0 : VOL.synth; master.connect(ctx.destination);
      const n = ctx.sampleRate * 3;
      brown = ctx.createBuffer(1, n, ctx.sampleRate); white = ctx.createBuffer(1, n, ctx.sampleRate);
      const bd = brown.getChannelData(0), wd = white.getChannelData(0);
      let last = 0;
      for (let i = 0; i < n; i++) { const r = Math.random() * 2 - 1; wd[i] = r; last = (last + 0.03 * r) / 1.03; bd[i] = last * 3.2; }
    } catch (e) { ctx = null; }
    return ctx;
  }
  // 잡음 한 덩이: 천둥, 선체가 떨어지는 소리, 대포 저음에 쓴다
  function burst(buf, type, freq, peak, attack, len, at) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime + (at || 0);
    s.buffer = buf; f.type = type; f.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    s.connect(f).connect(g).connect(master); s.start(t, Math.random() * 2); s.stop(t + len + 0.1);
  }

  // 글자가 찍힐 때 나는 아주 작은 소리 (인물마다 높이가 다르다). 높은 소리일수록 더 작게, 끝은 둥글게
  function blip(pitch) {
    if (muted || !ac()) return;
    try {
      const p = (pitch || 520) * (0.97 + Math.random() * 0.06), peak = clamp(0.03 * Math.sqrt(380 / p), 0.012, 0.034);
      const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
      o.type = 'sine'; o.frequency.setValueAtTime(p, t); o.frequency.exponentialRampToValueAtTime(p * 0.94, t + 0.05);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.055);
      o.connect(g).connect(master);
      o.start(t); o.stop(t + 0.07);
    } catch (e) {}
  }

  // 작은 종 소리: 시간이 얼마 안 남았을 때, 암초가 가까울 때 (옛 전자음 대신)
  function tink(freq, len) {
    if (muted || !ac()) return;
    try {
      const t = ctx.currentTime, d = Math.max(0.12, len * 2.2);
      [[1, 0.06], [2.76, 0.022], [5.4, 0.01]].forEach(([m, a]) => {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'sine'; o.frequency.value = freq * m;
        g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(a, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + d / m ** 0.5);
        o.connect(g).connect(master); o.start(t); o.stop(t + d + 0.05);
      });
    } catch (e) {}
  }

  function thunder() {
    if (muted || !ac()) return;
    try {
      burst(white, 'bandpass', 1400, 0.16, 0.02, 0.35);     // 찢어지는 첫 소리
      burst(brown, 'lowpass', 150, 0.9, 0.09, 2.6);         // 굴러가는 긴 울림
    } catch (e) {}
  }

  // 파도 마루를 넘은 선체가 물에 떨어진다
  function slam(k) {
    if (muted || !ac()) return;
    try {
      burst(brown, 'lowpass', 900, 0.35 * k, 0.03, 0.7);
      burst(white, 'highpass', 2500, 0.05 * k, 0.05, 0.9);  // 뱃머리에서 부서지는 물보라
      if (Math.random() < 0.5) sfx('creak', 0.3 + 0.25 * k, 0.9 + Math.random() * 0.25);
    } catch (e) {}
  }

  // 대포: 녹음한 포성에 몸으로 느끼는 저음을 덧댄다. far면 멀리서 나는 포성
  function cannon(vol, far) {
    if (muted) return;
    const v = vol == null ? 1 : vol;
    sfx('cannon', v, far ? 0.86 : 0.96 + Math.random() * 0.08);
    if (!ac()) return;
    try {
      const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
      o.type = 'sine'; o.frequency.setValueAtTime(far ? 85 : 120, t); o.frequency.exponentialRampToValueAtTime(34, t + 0.45);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.75 * v, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + (far ? 0.7 : 1.1));
      o.connect(g).connect(master); o.start(t); o.stop(t + 1.2);
      burst(brown, 'lowpass', far ? 220 : 420, 0.5 * v, 0.01, 0.45);
    } catch (e) {}
  }
  // 포탄이 떨어진 자리: 명중이면 나무가 터지고, 빗나가면 물기둥이 솟는다
  function impact(hit) {
    if (hit) { sfx('hit', 0.9); sfx('debris', 0.7, 0.9 + Math.random() * 0.2, 110); }
    else { sfx('splash', 0.85); sfx('geyser', 0.75, 0.9 + Math.random() * 0.2, 60); }
  }
  // 배 종. n번 친다
  function bell(n, vol) { for (let i = 0; i < (n || 1); i++) sfx('bell', vol == null ? 0.7 : vol, 1, i * 620); }

  // 승리: 나팔 네 음, 그 위에 종과 동전
  function fanfare() {
    if (muted) return;
    bell(1, 0.6); sfx('success', 0.8, 1, 900);
    if (!ac()) return;
    try {
      const t0 = ctx.currentTime + 0.05, f = ctx.createBiquadFilter(), out = ctx.createGain();
      f.type = 'lowpass'; f.frequency.value = 2100; f.Q.value = 0.7; out.gain.value = 0.11;
      f.connect(out).connect(master);
      // 솔-도-미-솔(길게), 마지막에 아래 화음을 깐다
      [[392, 0, 0.16], [523.25, 0.17, 0.16], [659.25, 0.34, 0.16], [783.99, 0.51, 0.95], [523.25, 0.51, 0.95], [392, 0.51, 0.95]].forEach(([hz, at, len], i) => {
        [1, 1.006].forEach(det => {
          const o = ctx.createOscillator(), g = ctx.createGain(), t = t0 + at;
          o.type = 'sawtooth'; o.frequency.value = hz * det;
          g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(i > 3 ? 0.45 : 0.8, t + 0.03);
          g.gain.setValueAtTime(i > 3 ? 0.45 : 0.8, t + len * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
          o.connect(g).connect(f); o.start(t); o.stop(t + len + 0.05);
        });
      });
    } catch (e) {}
  }

  // 고래 울음 한 번 (화면에서 고래가 뛰어오를 때 부른다)
  function whale(vol) { sfx('whale', vol == null ? 0.9 : vol, 0.95 + Math.random() * 0.1); }
  // 일제 사격: 대포 세 발이 0.08~0.15초 간격으로 잇따라 터진다
  function broadside(vol) {
    let at = 0;
    for (let i = 0; i < 3; i++) { const v = (vol == null ? 1 : vol) * (i ? 0.85 : 1); setTimeout(() => cannon(v), at); at += 80 + Math.random() * 70; }
  }
  // 일제 사격 게이지가 다 찼다: 짧게 올라가는 종 두 음
  function ready() {
    if (muted || !ac()) return;
    const r = keyRoot(); tink(r * 4, 0.09); setTimeout(() => tink(r * 6, 0.16), 95);
  }

  // ---------- 조성: 지금 흐르는 음악의 으뜸음에 맞춰 합성음을 낸다 ----------
  // 곡을 분석한 결과(크로마 + 조성 윤곽 상관): 뱃노래·새벽 = 라장조(D), 모험·긴장 = 다장조(C)
  const KEYS = { shanty: 146.83, dawn: 146.83, adventure: 130.81, tense: 130.81 };
  const keyRoot = () => KEYS[bgmName] || 146.83;

  // 계속 울리는 합성음의 뼈대: level 0~1로 매 프레임 불러도 되고, −1(또는 숫자가 아님)이면 0.5초에 걸쳐 꺼진다.
  // 부르는 쪽이 1.5초 넘게 멈추거나 항해 화면이 닫히면 스스로 꺼진다
  function held(build, apply) {
    const h = { on: false, bus: null, nodes: [], p: null, last: 0, watch: 0 };
    const off = () => {
      if (!h.on) return;
      h.on = false; clearInterval(h.watch);
      const bus = h.bus, nodes = h.nodes; h.bus = null; h.nodes = []; h.p = null;
      try { bus.gain.cancelScheduledValues(ctx.currentTime); bus.gain.setTargetAtTime(0, ctx.currentTime, 0.12); } catch (e) {}
      setTimeout(() => { nodes.forEach(n => { try { n.stop(); } catch (e) {} }); try { bus.disconnect(); } catch (e) {} }, 600);
    };
    return level => {
      if (!(level >= 0)) { off(); return; }
      if (!ac()) return;
      try {
        if (!h.on) {
          const bus = h.bus = ctx.createGain(); bus.gain.value = 0.0001; bus.gain.setTargetAtTime(1, ctx.currentTime, 0.15); bus.connect(master);
          h.nodes = []; h.p = build(bus, h.nodes); h.on = true;
          h.watch = setInterval(() => { const el = document.getElementById('puzzle'); if (performance.now() - h.last > 1500 || (el && el.classList.contains('hidden'))) off(); }, 500);
        }
        h.last = performance.now();
        apply(h.p, clamp(level, 0, 1), ctx.currentTime);
      } catch (e) {}
    };
  }
  const osc = (type, to, nodes) => { const o = ctx.createOscillator(); o.type = type; o.connect(to); o.start(); nodes.push(o); return o; };

  // 조타 화음: 기울기가 맞을수록 맑은 음이 한 음씩 쌓인다. 근음 → 5도 → 장3도(한 옥타브 위) → 두 옥타브 위 근음
  // [근음에 대한 비, 들리기 시작하는 level, 다 차는 level]. 0.5 아래에서는 아주 약한 떨림만 남는다
  const TUNE = [[1, 0.5, 0.62], [2 ** (7 / 12), 0.62, 0.76], [2 ** (16 / 12), 0.76, 0.88], [4, 0.88, 0.97]];
  const tune = held((out, nodes) => {
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600; lp.connect(out);
    const p = { root: 0, oscs: [], v: [], wob: null };
    p.v = TUNE.map(([ratio], i) => {
      const g = ctx.createGain(); g.gain.value = 0; g.connect(lp);
      // 살짝 어긋난 사인 둘(패드) + 높은 배음 하나(유리 종의 빛)
      [[1, -4, 1], [1, 5, 0.8], [3, 0, 0.1 / (i + 1)]].forEach(([m, cents, a]) => {
        const og = ctx.createGain(); og.gain.value = a; og.connect(g);
        const o = osc('sine', og, nodes); o.detune.value = cents; p.oscs.push([o, ratio * m]);
      });
      return g;
    });
    // 어긋났을 때의 떨림: 조금 틀어진 두 음이 느리게 울렁인다
    p.wob = ctx.createGain(); p.wob.gain.value = 0; p.wob.connect(lp);
    [0, 38].forEach(cents => { const o = osc('triangle', p.wob, nodes); o.detune.value = cents; p.oscs.push([o, 1]); });
    return p;
  }, (p, lv, t) => {
    const root = keyRoot();
    if (root !== p.root) { p.oscs.forEach(([o, m]) => { if (p.root) o.frequency.setTargetAtTime(root * m, t, 0.25); else o.frequency.value = root * m; }); p.root = root; }
    // 가장 클 때도 음악보다 한참 아래
    TUNE.forEach(([, a, b], i) => { const k = clamp((lv - a) / (b - a), 0, 1); p.v[i].gain.setTargetAtTime(0.03 * k * k * (3 - 2 * k) / (1 + i * 0.35), t, 0.22); });
    p.wob.gain.setTargetAtTime(lv < 0.5 ? 0.012 * (0.5 - lv) * 2 : 0, t, 0.3);
  });

  // 긴장음: 나란히 버티는 동안 근음과 5도가 한 옥타브 위로 미끄러져 오르고, 떨림이 빨라지고, 소리가 밝아진다
  const charge = held((out, nodes) => {
    const lp = ctx.createBiquadFilter(), am = ctx.createGain(), vol = ctx.createGain(), depth = ctx.createGain();
    lp.type = 'lowpass'; lp.frequency.value = 350; lp.Q.value = 2; am.gain.value = 0.7; vol.gain.value = 0; depth.gain.value = 0.3;
    lp.connect(am).connect(vol).connect(out);
    const lfo = osc('sine', depth, nodes); depth.connect(am.gain); lfo.frequency.value = 4;
    const p = { a: osc('sawtooth', lp, nodes), b: osc('sawtooth', lp, nodes), lp, vol, lfo, first: true };
    p.b.detune.value = 6;
    return p;
  }, (p, lv, t) => {
    const f = keyRoot() * (1 + lv), tc = p.first ? 0.001 : 0.12; p.first = false;
    p.a.frequency.setTargetAtTime(f, t, tc); p.b.frequency.setTargetAtTime(f * 1.5, t, tc);
    p.lp.frequency.setTargetAtTime(350 + 1700 * lv, t, 0.12); p.lfo.frequency.setTargetAtTime(4 + 11 * lv, t, 0.12);
    p.vol.gain.setTargetAtTime(0.008 + 0.03 * Math.pow(lv, 0.8), t, 0.12);
  });

  // 휙 지나가는 바람 소리. rev면 서서히 커지다 뚝 끊긴다(거꾸로 감기는 느낌)
  function whoosh(f0, f1, peak, len, rev) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime, top = t + len * (rev ? 0.92 : 0.35);
    s.buffer = white; f.type = 'bandpass'; f.Q.value = 1.6;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, top); f.frequency.exponentialRampToValueAtTime(rev ? f1 : f0 * 0.7, t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, top); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    s.connect(f).connect(g).connect(master); s.start(t, Math.random() * 2); s.stop(t + len + 0.05);
  }
  // 시계가 되감긴다(약 1초): 태엽 톱니가 점점 빨리 감기고, 거꾸로 도는 휙
  function rewind() {
    if (muted || !ac()) return;
    try {
      for (let i = 0; i < 16; i++) burst(white, 'bandpass', 1500 + 140 * i, 0.09, 0.002, 0.03, 0.95 * (1 - Math.pow(1 - i / 16, 1.7)));
      whoosh(450, 3200, 0.13, 1, true);
      const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;      // 올라가는 가는 음
      o.type = 'sine'; o.frequency.setValueAtTime(keyRoot() * 2, t); o.frequency.exponentialRampToValueAtTime(keyRoot() * 8, t + 0.95);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.03, t + 0.85); g.gain.exponentialRampToValueAtTime(0.0001, t + 1);
      o.connect(g).connect(master); o.start(t); o.stop(t + 1.05);
    } catch (e) {}
  }
  // 빠른 고르기: 정답이면 밝은 종 두 음(근음 → 5도), 오답이면 낮은 나무 톡
  function pick(ok) {
    if (muted || !ac()) return;
    try {
      if (ok) { const r = keyRoot(); tink(r * 6, 0.1); setTimeout(() => tink(r * 8, 0.2), 80); return; }
      const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
      o.type = 'sine'; o.frequency.setValueAtTime(190, t); o.frequency.exponentialRampToValueAtTime(110, t + 0.09);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.22, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
      o.connect(g).connect(master); o.start(t); o.stop(t + 0.16);
      burst(white, 'bandpass', 900, 0.08, 0.002, 0.04);
    } catch (e) {}
  }
  // 포탄이 스쳐 지나간다: 휙, 그리고 뒤쪽에서 물기둥
  function dodge() {
    if (muted) return;
    sfx('geyser', 0.5, 1.1 + Math.random() * 0.15, 190);
    if (!ac()) return;
    try { whoosh(700, 2600, 0.2, 0.32, false); } catch (e) {}
  }
  // 선원들 환호 (구조·승리)
  function cheer(vol) { sfx('cheer', vol == null ? 0.8 : vol, 0.97 + Math.random() * 0.06); }
  // 보물을 쓴다: 금빛으로 반짝이는 짧은 오름 음 + 동전
  function treasure() {
    if (muted) return;
    sfx('click', 0.5);
    if (!ac()) return;
    const r = keyRoot() * 4;
    [1, 2 ** (4 / 12), 2 ** (7 / 12), 2, 2 ** (16 / 12)].forEach((m, i) => setTimeout(() => tink(r * m, 0.07 + i * 0.015), i * 55));
  }

  // ---------- 바다 소리 층 ----------
  // 루프 파일은 앞뒤로 PAD초씩 덧대어 있다. mp3 앞뒤의 빈 틈을 피해 안쪽 T초만 돌리면 이음새가 없다
  const PAD = 0.3;
  const LOOPS = { calm: ['amb_sea_calm', 16.93263], storm: ['amb_sea_storm', 20], wash: ['amb_wash', 8.5], creak: ['amb_creak', 17.2] };
  const buffers = {};
  function buffer(key) {
    if (buffers[key]) return buffers[key];
    buffers[key] = fetch(`assets/sfx/${LOOPS[key][0]}.mp3`).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
      .then(ab => new Promise((res, rej) => ctx.decodeAudioData(ab, res, rej)))
      .catch(() => { buffers[key] = null; return null; });
    return buffers[key];
  }

  const sea = { on: false, id: 0, bus: null, L: {}, nodes: [], timers: [], level: 0, sail: 0, flapAt: 0, watch: 0 };
  const smooth = (g, v, tc) => g.setTargetAtTime(v, ctx.currentTime, tc);
  // 뱃노래가 흐를 때는 바다를 살짝 낮춘다
  function seaBus(tc) { if (sea.on && sea.bus) smooth(sea.bus.gain, VOL.sea * (bgmName === 'shanty' ? 0.55 : 1), tc || 0.8); }

  function seaStart(o) {
    o = o || {};
    seaStop(true);
    if (!ac()) return;
    try {
      const id = ++sea.id, level = clamp(o.storm || 0, 0, 1);
      sea.on = true; sea.level = level; sea.sail = o.sail || 0; sea.flapAt = 0; sea.L = {}; sea.nodes = [];
      const bus = sea.bus = ctx.createGain(); bus.gain.value = 0.0001; bus.connect(master);
      seaBus(0.5);
      Object.keys(LOOPS).forEach(key => buffer(key).then(buf => {
        if (!buf || sea.id !== id || !sea.on) return;
        const s = ctx.createBufferSource(), g = ctx.createGain(), T = Math.min(LOOPS[key][1], buf.duration - PAD - 0.1);
        s.buffer = buf; s.loop = true; s.loopStart = PAD; s.loopEnd = PAD + T; g.gain.value = 0;
        let f = null;
        if (key === 'wash') { f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1500; s.connect(f).connect(g); } else s.connect(g);
        g.connect(bus); s.start(0, PAD + Math.random() * T);
        sea.L[key] = { s, g, f }; sea.nodes.push(s);
        seaSet(sea.last || {}, 1.2);
      }));
      // 바람(휘파람 소리)과 비는 합성한다. 돌풍 때 바로 반응해야 해서다
      const w = ctx.createBufferSource(), wf = ctx.createBiquadFilter(), wg = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
      w.buffer = white; w.loop = true; wf.type = 'bandpass'; wf.frequency.value = 700; wf.Q.value = 6; wg.gain.value = 0;
      lfo.frequency.value = 0.17; lg.gain.value = 320; lfo.connect(lg).connect(wf.frequency); lfo.start();
      w.connect(wf).connect(wg).connect(bus); w.start();
      sea.L.wind = { s: w, g: wg, f: wf }; sea.nodes.push(w, lfo);
      if (level > 0.5) {
        const r = ctx.createBufferSource(), rf = ctx.createBiquadFilter(), rg = ctx.createGain();
        r.buffer = white; r.loop = true; rf.type = 'highpass'; rf.frequency.value = 3800; rg.gain.value = 0;
        r.connect(rf).connect(rg).connect(bus); r.start(); smooth(rg.gain, 0.012 + 0.03 * level, 1);
        sea.nodes.push(r);
      }
      sea.last = { speed: 0, gust: 0, slope: 0, sail: sea.sail };
      seaSet(sea.last, 1);
      if (bgmEl) fade(bgmEl, bgmLevel(), 800);
      // 드문 사건: 맑은 하늘에서만 갈매기가 운다 (고래 소리는 화면의 고래 점프에 맞춰 Sound.whale()로 낸다)
      const clear = !o.fog && level < 0.5 && ['day', 'gold', 'sunset'].includes(o.sky || 'day');
      const later = (a, b, fn) => { const h = setTimeout(() => { if (sea.id === id && sea.on) fn(); }, (a + Math.random() * (b - a)) * 1000); sea.timers.push(h); };
      if (clear) {
        const gull = () => { sfx(['gull', 'gull2', 'gull3'][Math.floor(Math.random() * 3)], 0.22 + Math.random() * 0.2, 0.94 + Math.random() * 0.12); later(20, 40, gull); };
        later(5, 12, gull);
      }
      // 장면이 어떻게 끝나든 항해 화면이 닫히면 반드시 멈춘다
      sea.watch = setInterval(() => { const el = document.getElementById('puzzle'); if (el && el.classList.contains('hidden')) seaStop(); }, 1000);
    } catch (e) { seaStop(true); }
  }

  // speed 0~1(돛 활짝일 때 1), gust 돌풍, slope 파도 기울기(대략 −1~1), sail 돛 단계 0~2
  function seaSet(v, tc) {
    if (!sea.on || !ctx) return;
    try {
      const k = clamp(v.speed || 0, 0, 1.3), gust = v.gust ? 1 : 0, sl = Math.abs(v.slope || 0), lv = sea.level, L = sea.L, c = tc || 0.35;
      const x = clamp((lv - 0.25) / 0.6, 0, 1) * Math.PI / 2;
      if (L.calm) smooth(L.calm.g.gain, 0.85 * Math.cos(x) * (1 + 0.15 * k), c);
      if (L.storm) smooth(L.storm.g.gain, 0.95 * Math.sin(x) * (gust ? 1.45 : 1), c);
      if (L.wash) {
        smooth(L.wash.g.gain, 0.04 + 0.6 * Math.pow(Math.min(k, 1), 1.3) + 0.12 * sl, c * 0.8);
        smooth(L.wash.s.playbackRate, 0.78 + 0.42 * k - 0.1 * clamp(v.slope || 0, -1, 1), 0.4);   // 오르막에서 처지고 내리막에서 빨라진다
        smooth(L.wash.f.frequency, 1300 + 5200 * Math.min(k, 1), 0.4);
      }
      if (L.creak) smooth(L.creak.g.gain, clamp(0.1 + 0.9 * sl + 0.3 * lv + (gust ? 0.2 : 0), 0, 0.95), 0.6);
      if (L.wind) { smooth(L.wind.g.gain, (0.008 + 0.035 * lv + 0.006 * k) * (gust ? 3.2 : 1), 0.25); smooth(L.wind.f.frequency, gust ? 1250 : 700, 0.3); }
      // 돛: 단계가 바뀌면 밧줄을 당기고 돛이 펄럭인다. 활짝 펴고 달리면 가끔 바람을 받아 퍼덕인다
      const sail = v.sail == null ? sea.sail : v.sail, now = ctx.currentTime;
      if (sail !== sea.sail) {
        const up = sail > sea.sail;
        sfx('rope', up ? 0.55 : 0.4, up ? 1 : 0.88);
        sfx(up ? 'sail' : 'sail2', up ? (sail === 2 ? 0.6 : 0.42) : 0.3, up ? 1 : 0.85, up ? 220 : 380);
        sea.sail = sail; sea.flapAt = now + 9 + Math.random() * 6;
      } else if (sail === 2 && k > 0.6 && now > sea.flapAt) {
        if (sea.flapAt) sfx(Math.random() < 0.5 ? 'sail' : 'sail2', (0.14 + 0.1 * Math.random()) * (gust ? 1.8 : 1), 0.9 + Math.random() * 0.25);
        sea.flapAt = now + (gust ? 4 : 8) + Math.random() * 7;
      }
      sea.last = v;
    } catch (e) {}
  }

  function seaStop(now) {
    sea.timers.forEach(clearTimeout); sea.timers = [];
    clearInterval(sea.watch); sea.watch = 0;
    if (!sea.on) return;
    sea.on = false; sea.id++;
    const bus = sea.bus, nodes = sea.nodes, ms = now ? 60 : 700;
    sea.bus = null; sea.nodes = []; sea.L = {}; sea.last = null;
    try {
      bus.gain.cancelScheduledValues(ctx.currentTime); bus.gain.setTargetAtTime(0, ctx.currentTime, ms / 4000);
      setTimeout(() => { nodes.forEach(n => { try { n.stop(); } catch (e) {} }); try { bus.disconnect(); } catch (e) {} }, ms + 50);
    } catch (e) {}
    if (bgmEl) fade(bgmEl, bgmLevel(), 800);
  }

  function setMuted(m) {
    muted = m;
    if (bgmEl) bgmEl.muted = m;
    live.forEach(el => { el.muted = m; });
    if (master) { master.gain.cancelScheduledValues(ctx.currentTime); master.gain.setTargetAtTime(m ? 0 : VOL.synth, ctx.currentTime, 0.04); }
    if (m) stopVoice();
  }

  function preload() {
    setTimeout(() => ['tense', 'dawn', 'fleet', 'adventure', 'shanty'].forEach((n, i) => setTimeout(() => load('bgm', 'bgm_' + n), i * 5000)), 9000);   // 배경음은 쓰는 것부터 읽고 나머지는 천천히
    ['click', 'dial', 'success', 'miss', 'page', 'buoy', 'unlock', 'star', 'fail', 'cannon', 'hit', 'debris', 'splash', 'geyser', 'gull', 'gull2', 'gull3', 'whale', 'cheer', 'bell', 'sail', 'sail2', 'rope', 'creak', 'clang', 'chain'].forEach(n => load('sfx', 'sfx_' + n));
    if (ac()) Object.keys(LOOPS).forEach(buffer);
  }

  return {
    bgm, get bgmName() { return bgmName; }, sfx, voice, stopVoice, blip, setMuted, preload,
    tink, thunder, slam, cannon, impact, bell, fanfare, whale, broadside, ready, tune, charge, rewind, pick, dodge, cheer, treasure,
    sea: { start: seaStart, set: seaSet, stop: seaStop, get on() { return sea.on; } },
    get muted() { return muted; }
  };
})();
