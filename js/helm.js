// 구조 작전: 관제(화이트)가 해도에서 집결지와 항로를 정하고, 조타수(레드)가 폭풍 속에서 배를 직접 몬다.
// 해도 1칸 = 500m. 순항 시속 30km = 1분에 1칸, 전속 시속 60km = 1분에 2칸. 게임 1분 = 실제 9초.
const Helm = (() => {
  const CELL = 50, M = 30;
  const XMIN = -6, XMAX = 8, YMIN = -4, YMAX = 8;
  const W = M * 2 + (XMAX - XMIN) * CELL, H = M * 2 + (YMAX - YMIN) * CELL;
  const MIN = 9;                       // 게임 1분이 실제 몇 초인가
  const SPEED = [0, 1 / MIN, 2 / MIN]; // 칸/초
  const $ = id => document.getElementById(id);
  const WOB0 = 8, WOBK = 0.02;   // 별점: 뱃머리 흔들림이 1초에 5도를 넘으면 1도마다 3점씩 깎는다
  const WHO = { dot: '앵무새 도트', gyeol: '화이트 · 길잡이', seojin: '레드 · 키잡이', gion: '그레이 선장', kid: '어린 화이트' };
  const FONT = '"Gowun Dodum", "Malgun Gothic", sans-serif';
  const sx = x => M + (x - XMIN) * CELL, sy = y => M + (YMAX - y) * CELL;
  const wx = px => (px - M) / CELL + XMIN, wy = py => YMAX - (py - M) / CELL;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const hooks = { line: null, stars: null, clock: null };

  let H3 = null, HX = {};              // 장마다 다른 엔진 (js/helm3.js, js/helm4.js). H3은 지금 항해가 쓰는 것
  let cv, g, dpr = 1, raf = 0, S = null, ready = false, openedAt = 0, enterHold = 0;
  const keys = {};
  const rain = Array.from({ length: 170 }, () => ({ x: Math.random() * W, y: Math.random() * H, l: 8 + Math.random() * 14, v: 500 + Math.random() * 400 }));

  function num(n) {
    const v = Math.round(n * 100) / 100, s = v < 0 ? '−' : '', m = Math.abs(v);
    if (Number.isInteger(m)) return s + m;
    if (Number.isInteger(m * 2)) return s + (Math.floor(m) ? Math.floor(m) : '') + '½';
    return s + m.toFixed(1);
  }
  const coord = (x, y) => `(${num(x)}, ${num(y)})`;
  const rise = a => a > 0 ? `위로 ${num(a)}칸` : a < 0 ? `아래로 ${num(-a)}칸` : '그대로';
  const clock = min => { const s = Math.max(0, Math.round(min * 60)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

  // ---------- 소리: 바다·선체·돛·삐걱임 층은 Sound.sea(js/audio.js)가 맡는다 ----------
  function audioOn(level) { Sound.sea.start({ storm: level, sky: S && S.cfg.sky, fog: !!(S && S.cfg.fog), sail: S && S.cruise ? 2 : 0 }); }
  function audioOff() { Sound.sea.stop(); }
  // 속력, 돌풍, 파도 기울기, 돛 단계를 소리 층에 알린다
  function engineSet(v, gust, load) { Sound.sea.set({ speed: v / SPEED[2], gust, slope: load || 0, sail: S ? (S.cruise ? 2 : S.throttle) : 0 }); }
  function thunder() { Sound.thunder(); }
  function beep(freq, len) { Sound.tink(freq, len); }

  // ---------- 패널 ----------
  // pri 0: 밀려도 되는 말(다른 말이 떠 있으면 버린다) · 1: 보통 · 2: 중요한 말(1.6초 동안 안 덮인다)
  function say(who, text, name, quiet, pri) {
    const now = performance.now();
    if (S) { if (pri === 0 && now < (S.msgHold || 0)) return; if (pri !== 0) S.msgHold = now + (pri === 2 ? 2200 : 1500); S.gown = false; }
    const box = $('pz-msg'), label = name || WHO[who] || '';
    box.dataset.who = who === 'seojin' ? 'radio' : (who || '');
    $('pz-msg-who').textContent = label;
    $('pz-msg-text').innerHTML = text; if (S) S.msgAt = now; box.classList.remove('old');
    box.classList.remove('pop'); void box.offsetWidth; box.classList.add('pop');
    if (!quiet) Sound.blip(who === 'dot' ? 760 : who === 'gyeol' ? 320 : 240);
    if (hooks.line) hooks.line(label, text);
  }
  // 길잡이 안내: 같은 말이면 글자만 바로 바꾸고(방향 눈금과 같은 박자), 말이 달라지면 새로 띄운다
  function guide(text, pop) {
    if (performance.now() < (S.msgHold || 0)) return false;
    if (pop || !S.gown) { say('gyeol', text, null, true, 0); S.gown = true; } else { $('pz-msg-text').innerHTML = text; S.msgAt = performance.now(); }
    return true;
  }
  // 결투 안내: 화면 위쪽 띠(빛줄 게이지)와 가운데 큰 "쏴라!"
  let tipH = null;
  function overlay(B) {
    let tip = $('hm-tip'), fire = $('hm-fire');
    if (!tip) { tip = document.createElement('div'); tip.id = 'hm-tip'; $('puzzle').appendChild(tip); fire = document.createElement('div'); fire.id = 'hm-fire'; fire.innerHTML = '쏴라!<span><kbd data-key="fire"></kbd></span>'; fire.onpointerdown = e => { e.preventDefault(); if (S && S.battle && S.battle.ready) S.fire = true; }; $('puzzle').appendChild(fire); }
    const html = B && B.known ? `<em><i style="width:${Math.round(B.par * 100)}%"></i></em>` : '';   // 글은 아래 자막 한 곳에서만. 여기는 빛줄 게이지만
    if (tipH !== html) { tipH = html; tip.innerHTML = html; tip.style.display = html ? '' : 'none'; }
    fire.classList.toggle('on', !!(B && B.ready)); $('puzzle').classList.toggle('duel', !!B);
    let pk = $('hm-peek'); if (!pk) { pk = document.createElement('button'); pk.id = 'hm-peek'; pk.innerHTML = '<span></span> <kbd data-key="peek"></kbd>'; pk.onclick = () => peek(1); $('puzzle').appendChild(pk); }
    pk.className = (B && B.st2 && B.known) || (S && S.phase === 'run' && (S.cfg.gates || S.cfg.bars || S.cfg.shades) && (S.cfg.gates || S.cfg.bars || S.cfg.shades)[S.gi || 0]) ? (S.peekCd > 0 ? 'on cd' : 'on') : '';
  }
  // ---------- 빠른 고르기: 항해 중 시간이 느려지고 보기 셋 중 하나를 고른다 (1·2·3 키나 누르기) ----------
  // q: { text, fig, opts:[글], ok:번호, tease, teaseWho, teaseName, reveal, done(틀린 횟수) }
  // 창은 화면 아래 띠로 뜬다(바다 위의 진짜 계단을 가리지 않게). look이 있으면 먼저 1.2초 동안 3D 카메라가 그쪽을 비춘다
  function ask(q, look) {
    if (look) { q.look = look; S.pend = { q, t: 1.2 }; return; }
    let el = $('hm-pick'); if (!el) { el = document.createElement('div'); el.id = 'hm-pick'; $('puzzle').appendChild(el); }
    q.miss = 0; q.at = performance.now(); S.pend = null; S.quiz = q; keys.left = keys.right = false;
    el.innerHTML = `<div class="q">${q.text}</div><div class="o">${q.opts.map((o, i) => `<button data-i="${i}"><i data-n="${i + 1}"></i>${o}</button>`).join('')}</div><div class="k"><kbd data-key="pick" data-n="${q.opts.length}"></kbd></div>`;
    el.className = 'on'; $('puzzle').classList.add('quiz'); el.querySelectorAll('button').forEach(b => { b.onclick = () => answer(+b.dataset.i); });
    Sound.bell(1, 0.5);
  }
  // 한 문제를 두 번 틀리면 게임오버: 화면을 멈추고 vn.js가 안내를 띄운다
  function over(hint, tell) { if (!S || S.over) return; S.over = true; keys.left = keys.right = false; if (hooks.gameover) hooks.gameover(hint, tell, S.overBtn); }
  // 하던 항해를 버린다 (게임오버 뒤 처음부터)
  function abort() {
    if (!S) return; quizOff(); dodgeUI(0); audioOff(); cancelAnimationFrame(raf); done = null; setButtons([]); S = null;
    $('puzzle').classList.add('hidden'); $('puzzle').classList.remove('helm', 'pilot3d', 'free'); $('panel').classList.remove('talking');
  }
  function answer(i, force) {
    const q = S && S.quiz, el = $('hm-pick'); if (!q || q.lock || !(i >= 0 && i < q.opts.length)) return;
    if (!force && performance.now() - q.at < 600) return;   // 창이 뜬 직후 0.6초는 입력을 받지 않는다 (조타하던 손이 답을 누르지 않게)
    const close = () => { if (S && S.quiz === q) { quizOff(); S.picks = (S.picks || 0) + q.miss; q.done(q.miss); } };
    Pad.rumble(i === q.ok ? 'yes' : 'no'); if (i === q.ok) { if (Sound.pick) Sound.pick(true); else Sound.sfx('success', 0.6); close(); return; }
    const b = el.querySelector(`button[data-i="${i}"]`); if (b && b.disabled) return; if (b) b.disabled = true;
    q.miss++; if (Sound.pick) Sound.pick(false); else Sound.sfx('miss', 0.6); el.classList.remove('no'); void el.offsetWidth; el.classList.add('no');
    const qe = el.querySelector('.q');
    if (q.miss >= 2) { q.lock = true; over(q.tease, q.reveal); return; }
    qe.innerHTML = `<span class="t">${q.tease}</span><br>${q.text}`;
  }  function quizOff() { if (S) { S.quiz = null; S.pend = null; } const el = $('hm-pick'); if (el) el.className = ''; $('puzzle').classList.remove('quiz'); }
  // 보기 그림: 오른쪽 1칸에 a칸씩 n단짜리 계단
  function stairSvg(a, n, col) {
    const u = 24, h = Math.abs(a) * n, W2 = (n + 1) * u, H2 = (h + 1) * u, y0 = a > 0 ? H2 - u / 2 : u / 2; let d = `M${u / 2} ${y0}`, grid = '';
    for (let i = 0; i <= n; i++) grid += `<path d="M${u / 2 + i * u} ${u / 2 - 5}V${H2 - u / 2 + 5}"/>`;
    for (let j = 0; j <= h; j++) grid += `<path d="M${u / 2 - 5} ${u / 2 + j * u}H${W2 - u / 2 + 5}"/>`;
    for (let i = 0; i < n; i++) d += `H${u / 2 + (i + 1) * u}V${y0 - a * (i + 1) * u}`;
    return `<svg class="fig" width="${W2}" height="${H2}" viewBox="0 0 ${W2} ${H2}"><g stroke="rgba(90,55,20,.35)" stroke-width="1">${grid}</g><path d="${d}" fill="none" stroke="${col}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
  }
  // 항해 중 사건: 뗏목이 밀려 자리가 바뀌거나(goal), 물살이 세지거나(wind), 그 자리에서 숫자를 다시 정한다
  function runEvent(ev) {
    const c = S.cfg;
    if (ev.say) say(ev.say.who, ev.say.text, ev.say.name, false, 2);
    ask({ side: ev.side, text: ev.text, opts: ev.opts, ok: ev.ok, a: ev.plain ? 0 : ev.a, tease: ev.tease, reveal: ev.reveal, done: () => {
      if (ev.goal) {
        S.bend = ev.from;
        const wp = c.route[c.route.length - 1]; wp.x = ev.goal[0]; wp.y = ev.goal[1]; wp.name = ev.goalName;
        c.marks = (c.marks || []).map(m => m.goal ? Object.assign({}, m, { x: ev.goal[0], y: ev.goal[1], map: null, name: ev.goalName }) : m);
        if (ev.a == null) S.line = [ev.from[0], ev.from[1], ev.goal[0], ev.goal[1]]; else S.line0 = S.path = { x: ev.from[0], y: ev.from[1], a: ev.a, n: ev.goal[0] - ev.from[0] }; S.legT = 0; S.gk = ''; S.gt = 2;
      }
      if (ev.show) { S.path.show = S.shown = ev.show; S.gk = ''; S.gt = 2; }
      if (ev.wind) S.wind = ev.wind;
      if (H3 && H3.onEvent) H3.onEvent(ev);
      if (ev.after) say(ev.after.who, ev.after.text, ev.after.name, false, 2);
    } }, ev.look || (ev.goal ? { x: ev.goal[0], y: ev.goal[1] } : null));
  }
  // 바다에 깔 빛 계단: 시작점에서 오른쪽 1칸에 a칸씩 n단, done은 지나온 계단 수
  function stepsNow() {
    if (S.battle && S.mode === 'pilot' && S.battle.path) { const Q = S.battle.path; return { x: Q.x, y: Q.y, a: Q.a, n: Q.n, done: clamp(Math.floor(S.boat.x - Q.x + 0.15), 0, Q.n) }; }
    const P = S.path; if (!P || S.battle || S.gun || S.mode !== 'pilot' || S.cruise) return null;
    if (P.q) return { x: P.x, y: P.y, a: 2 * P.q.a * (P.x - P.q.p), c: P.q.a, n: P.show || P.n, done: S.wp >= S.cfg.curve.from ? clamp(Math.floor((S.cu || 0) + 0.12), 0, P.n) : 0 };
    return { x: P.x, y: P.y, a: P.a, n: P.n, done: S.wp === S.cfg.route.length - 1 ? clamp(Math.floor(S.boat.x - P.x + 0.15), 0, P.n) : 0 };
  }
  function setButtons(list) {
    const el = $('pz-buttons'); el.innerHTML = ''; setTimeout(helpBtn, 80);
    list.forEach(b => {
      const btn = document.createElement('button');
      btn.className = 'btn' + (b.primary ? ' primary' : '') + (b.ghost ? ' ghost' : '');
      btn.textContent = b.label;
      if (b.primary) btn.dataset.primary = '1';
      btn.onclick = () => { Sound.sfx('click', 0.6); b.fn(); };
      el.appendChild(btn);
    });
  }
  function talk(lines) {
    return new Promise(res => {
      if (!lines || !lines.length) { res(); return; }
      let i = 0; const prev = S.phase; S.phase = 'talk';
      $('panel').classList.add('talking');
      (function show() {
        if (!S) return;
        if (i >= lines.length) { $('panel').classList.remove('talking'); S.phase = prev; setButtons([]); res(); return; }
        const l = lines[i++]; say(l.who, l.text, l.name);
        setButtons([{ label: '다음', primary: true, fn: show }]);
      })();
    });
  }
  const waitButton = (label) => new Promise(res => setButtons([{ label, primary: true, fn: res }]));

  // ---------- 그리기 ----------
  function drawSea(t, storm) {
    const gr = g.createLinearGradient(0, 0, W, H);
    gr.addColorStop(0, '#ecd9a8'); gr.addColorStop(1, '#d6b97c');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(120,85,40,0.10)'; g.lineWidth = 1.2;
    for (let i = 0; i < 16; i++) { const y0 = i * 44 + 12; g.beginPath(); for (let x = 0; x <= W; x += 24) { const y = y0 + Math.sin(x / 60 + i * 1.7 + t * 0.4) * 4; if (x === 0) g.moveTo(x, y); else g.lineTo(x, y); } g.stroke(); }
    g.strokeStyle = 'rgba(90,55,20,0.55)'; g.lineWidth = 3; g.strokeRect(6, 6, W - 12, H - 12);
  }
  // 항해 중 작은 지도의 눈금은 한 번 그려 두고 옮겨 찍는다 (매 장면 새로 그리면 느린 기기에서 끊긴다)
  let gridC = null, gridK = '';
  function drawGrid(dim) {
    if (S.mode !== 'pilot') return paintGrid(dim);
    const k = [!!dim, !!S.side, S.use3d, S.cfg.eng, cv.width, cv.height, document.fonts ? document.fonts.status : ''].join();
    if (k !== gridK || !gridC) { gridC = gridC || document.createElement('canvas'); gridC.width = cv.width; gridC.height = cv.height; const o = g; g = gridC.getContext('2d'); g.setTransform(o.getTransform().a, 0, 0, o.getTransform().d, 0, 0); try { paintGrid(dim); } finally { g = o; } gridK = k; }
    const m = g.getTransform(); g.drawImage(gridC, 0, 0, cv.width / m.a, cv.height / m.d);
  }
  function paintGrid(dim) {
    g.lineWidth = 1;
    for (let x = XMIN; x <= XMAX; x++) { g.strokeStyle = x === 0 ? 'rgba(150,40,25,0.8)' : `rgba(90,55,20,${dim ? 0.14 : 0.26})`; g.beginPath(); g.moveTo(sx(x), sy(YMIN)); g.lineTo(sx(x), sy(YMAX)); g.stroke(); }
    for (let y = YMIN; y <= YMAX; y++) { g.strokeStyle = y === 0 ? 'rgba(150,40,25,0.8)' : `rgba(90,55,20,${dim ? 0.14 : 0.26})`; g.beginPath(); g.moveTo(sx(XMIN), sy(y)); g.lineTo(sx(XMAX), sy(y)); g.stroke(); }
    // 눈금 글씨: 길잡이 해도는 16px, 항해 중 작은 지도는 줄여 보이므로 두 칸마다 큰 글씨로
    const mini = S.mode === 'pilot', every = mini ? 2 : 1;
    g.font = (mini ? '700 34px ' : '16px ') + FONT; g.fillStyle = 'rgba(70,40,15,0.95)'; g.textAlign = 'center'; g.textBaseline = 'top';
    for (let x = XMIN; x <= XMAX; x++) if (x !== 0 && x % every === 0) g.fillText(String(x).replace('-', '−'), sx(x), sy(0) + 5);
    g.textAlign = 'right'; g.textBaseline = 'middle';
    for (let y = YMIN; y <= YMAX; y++) if (y !== 0 && y % every === 0) g.fillText(String(y).replace('-', '−'), sx(0) - 6, sy(y));
    g.font = '14px ' + FONT;
    if (S.side) { g.fillStyle = 'rgba(60,130,170,0.35)'; g.fillRect(sx(XMIN), sy(0), sx(XMAX) - sx(XMIN), sy(YMIN) - sy(0)); g.font = '14px ' + FONT; g.fillStyle = '#1f4f7a'; g.textAlign = 'left'; g.textBaseline = 'top'; g.fillText('바다 (옆에서 본 그림, 위쪽 숫자는 높이)', sx(XMIN) + 10, sy(0) + 24); return; }
    // 등대
    g.fillStyle = '#d4860b'; g.shadowColor = '#d4860b'; g.shadowBlur = 10; g.beginPath(); g.arc(sx(0), sy(0), 5, 0, 6.3); g.fill(); g.shadowBlur = 0;
    g.fillStyle = 'rgba(110,60,10,0.95)'; g.textAlign = 'right'; g.textBaseline = 'top'; if (!(S.mode === 'pilot' && S.use3d) && S.cfg.eng !== 5) g.fillText('등대', sx(0) - 8, sy(0) + 6);
  }
  function label(text, x, y, color) {
    if (S && S.mode === 'pilot' && S.use3d) return;   // 작은 지도에서는 글씨가 뭉개진다. 배와 목표와 길만 남긴다
    g.font = '13px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'top';
    const w = g.measureText(text).width + 10; x = clamp(x, w / 2 + 8, W - w / 2 - 8);
    g.fillStyle = 'rgba(45,26,10,0.84)'; g.fillRect(x - w / 2, y, w, 18);
    g.fillStyle = color || '#eaf7fb'; g.fillText(text, x, y + 3);
  }
  function drawMark(m, t) {
    const x = sx(m.map ? m.map[0] : m.x), y = sy(m.map ? m.map[1] : m.y), c = m.color || '#7dffe0', k = m.ink || '#6b2414';
    if (m.kind === 'crag') { g.fillStyle = '#6a5a4c'; g.strokeStyle = 'rgba(40,25,12,0.8)'; g.lineWidth = 1.5; g.beginPath(); for (let i = 0; i < 9; i++) { const a2 = i * 0.698, r2 = (m.r || 0.4) * CELL * (0.8 + 0.25 * Math.sin(i * 2.7)); g.lineTo(x + Math.cos(a2) * r2, y + Math.sin(a2) * r2); } g.closePath(); g.fill(); g.stroke(); return; }
    if (m.kind === 'cliff') { const r = (m.r || 1.6) * CELL; g.fillStyle = '#7b6250'; g.strokeStyle = '#2f1c10'; g.lineWidth = 3; g.beginPath(); for (let i = 0; i < 20; i++) { const a2 = i * 0.314, r2 = r * (1.05 + 0.08 * Math.sin(i * 2.7)); g.lineTo(m.face > 0 ? Math.min(x + r, x + Math.cos(a2) * r2) : Math.max(x - r, x + Math.cos(a2) * r2), y + Math.sin(a2) * r2); } g.closePath(); g.fill(); g.stroke(); return; }
    if (m.kind === 'tower') { const r = 15; g.fillStyle = '#6a5a4c'; g.beginPath(); g.arc(x, y + 3, r + 6, 0, 6.3); g.fill(); g.fillStyle = m.lit ? '#ffd23e' : '#3b3f52'; g.strokeStyle = '#fff3cf'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fill(); g.stroke(); g.fillStyle = '#fff3cf'; g.fillRect(x - 4, y - 9, 8, 18); label(m.name || `등대 · 높이 ${m.h}칸`, x, y + 24, '#ffe2a0'); return; }
    if (m.kind === 'chain') { g.strokeStyle = '#3a2b33'; g.lineWidth = 4; g.setLineDash([5, 4]); g.beginPath(); g.moveTo(x, y - 34); g.lineTo(x, y + 34); g.stroke(); g.setLineDash([]); return; }
    // 소용돌이는 피할 곳: 속이 찬 짙은 원반에 나선. 지나야 할 곳(깃발)과 모양도 색도 다르다
    if (m.kind === 'whirl') { const R = 23; g.fillStyle = '#17304f'; g.beginPath(); for (let i = 0; i <= 40; i++) { const q = i * 0.15708, r = R * (1 + 0.07 * Math.sin(q * 6 + t * 3)); g.lineTo(x + Math.cos(q) * r, y + Math.sin(q) * r); } g.closePath(); g.fill();
      g.strokeStyle = '#8fc3e6'; g.lineWidth = 3; g.lineCap = 'round'; for (let k = 0; k < 2; k++) { g.beginPath(); for (let i = 0; i <= 26; i++) { const q = i * 0.24 + k * 3.1416 - t * 2.4, r = 2 + (R - 5) * i / 26; g.lineTo(x + Math.cos(q) * r, y + Math.sin(q) * r); } g.stroke(); } g.lineCap = 'butt';
      if (S.mode !== 'pilot') label('소용돌이', x, y + R + 3, '#a9d3ee'); return; }
    if (m.kind === 'goal' || !m.kind && (S.cfg.lanes || S.cfg.bars || S.cfg.eng)) {   // 3장에서는 붉은 ✕가 들키는 곳이라, 목적지도 금색 깃발로 그린다
      goalFlag(x, y, m.ok, S.mode === 'pilot' ? 1.7 : 1, t); if (m.name) label(m.name, x, y + 16, c); return; }
    if (m.kind === 'island') { g.fillStyle = '#d9b56a'; g.strokeStyle = 'rgba(90,55,20,0.7)'; g.lineWidth = 1.5; g.beginPath(); g.ellipse(x, y, (m.r || 0.5) * CELL, (m.r || 0.5) * CELL * 0.8, 0.3, 0, 6.3); g.fill(); g.stroke(); g.fillStyle = '#5c8a3a'; g.beginPath(); g.ellipse(x, y, (m.r || 0.5) * CELL * 0.6, (m.r || 0.5) * CELL * 0.45, 0.3, 0, 6.3); g.fill(); return; }
    if (m.kind === 'ship') {
      if (S.mode === 'pilot' && S.use3d) { g.save(); g.translate(x, y); g.scale(2, 2); g.translate(-x, -y); }
      g.fillStyle = k; g.beginPath(); g.moveTo(x - 11, y + 4); g.lineTo(x + 11, y + 4); g.lineTo(x + 7, y + 10); g.lineTo(x - 7, y + 10); g.closePath(); g.fill();
      g.fillRect(x - 1, y - 10, 2, 14); g.beginPath(); g.moveTo(x + 1, y - 10); g.lineTo(x + 9, y + 1); g.lineTo(x + 1, y + 1); g.closePath(); g.fill();
      if (S.mode === 'pilot' && S.use3d) g.restore();
    } else if (m.kind === 'buoy') {
      g.fillStyle = k; g.fillRect(x - 1, y - 14, 2, 18); g.fillStyle = '#c8281e'; g.beginPath(); g.moveTo(x + 1, y - 14); g.lineTo(x + 13, y - 10); g.lineTo(x + 1, y - 5); g.closePath(); g.fill();
    } else {
      const r = 12 + 4 * Math.sin(t * 3);
      g.strokeStyle = '#b3261e'; g.lineWidth = 2.5; g.beginPath(); g.arc(x, y, r, 0, 6.3); g.stroke();
      g.beginPath(); g.moveTo(x - 6, y - 6); g.lineTo(x + 6, y + 6); g.moveTo(x + 6, y - 6); g.lineTo(x - 6, y + 6); g.stroke();
    }
    if (m.name) { const lo = S.mode === 'control' && m.kind === 'buoy' && S.cfg.control.type === 'channel'; label(m.name, x + (lo ? 58 : 0), y + (lo ? -33 : 16), c); }   // 선이 지나갈 깃발은 이름을 오른쪽 위에 적어 선·바위와 안 겹치게
  }
  // 지나야 할 곳: 금색 깃발. 길이 지나가면 초록으로 바뀌고 ✓가 붙는다
  function goalFlag(x, y, ok, k, t) {
    const w = Math.sin(t * 4) * 1.5, near = (S.cfg.marks || []).some(m => m.kind === 'whirl' && sx(m.x) > x && sx(m.x) - x < CELL * 1.5 && Math.abs(sy(m.y) - y) < CELL * 1.5);   // 오른쪽에 소용돌이가 있으면 왼쪽으로 펄럭인다
    g.save(); g.translate(x, y); g.scale(near ? -k : k, k); g.lineJoin = 'round'; g.strokeStyle = '#3a200c';
    g.fillStyle = ok ? '#17a07f' : '#ffc533'; g.lineWidth = 2.5; g.beginPath(); g.arc(0, 0, 7, 0, 6.3); g.fill(); g.stroke();
    g.lineWidth = 4; g.beginPath(); g.moveTo(0, -5); g.lineTo(0, -40); g.stroke();
    g.lineWidth = 2.5; g.beginPath(); g.moveTo(1, -40); g.quadraticCurveTo(15, -45 + w, 30, -39 + w); g.lineTo(30, -21 + w); g.quadraticCurveTo(15, -26 + w, 1, -20); g.closePath(); g.fill(); g.stroke();
    if (ok) { g.strokeStyle = '#fff'; g.lineWidth = 3.5; g.beginPath(); g.moveTo(9, -31); g.lineTo(14, -26); g.lineTo(23, -36); g.stroke(); } g.restore();
  }
  // 계단: 오른쪽 1칸에 a칸씩, n단
  function stairs(x0, y0, a, n, c2) {
    if (c2) { const H = j => y0 + (a + c2 * j) * j; g.strokeStyle = '#0d7a63'; g.lineWidth = 6; g.beginPath(); for (let i = 0; i <= 40; i++) { const j = n * i / 40; i ? g.lineTo(sx(x0 + j), sy(H(j))) : g.moveTo(sx(x0), sy(y0)); } g.stroke(); g.save(); g.strokeStyle = 'rgba(13,122,99,0.45)'; g.lineWidth = 2; g.setLineDash([7, 6]); g.beginPath(); g.moveTo(sx(x0), sy(y0)); for (let i = 0; i < n; i++) { g.lineTo(sx(x0 + i + 1), sy(H(i))); g.lineTo(sx(x0 + i + 1), sy(H(i + 1))); } g.stroke(); g.restore(); return; }
    g.strokeStyle = '#0d7a63'; g.lineWidth = 3; g.beginPath(); g.moveTo(sx(x0), sy(y0));
    for (let i = 0; i < n; i++) { g.lineTo(sx(x0 + i + 1), sy(y0 + a * i)); g.lineTo(sx(x0 + i + 1), sy(y0 + a * (i + 1))); }
    g.stroke(); dashed(x0, y0, x0 + n, y0 + a * n, 'rgba(13,122,99,0.6)', 2);
    g.fillStyle = '#0d7a63'; g.beginPath(); g.arc(sx(x0 + n), sy(y0 + a * n), 6, 0, 6.3); g.fill();
    g.font = '13px ' + FONT; g.textAlign = 'center'; g.fillStyle = '#0a5a49'; g.textBaseline = 'bottom';
    if (a) label(rise(a), sx(x0 + 1) + 44, sy(y0 + a / 2) - 9, '#9ff0d2');
  }
  function rivalPos() {
    const rv = S.cfg.rival; if (!rv) return null;
    const k = clamp((S.time || 0) / (S.limit || S.cfg.limit || 1), 0, 1);
    return { x: rv.from[0] + (rv.to[0] - rv.from[0]) * k, y: rv.from[1] + (rv.to[1] - rv.from[1]) * k, yaw: Math.atan2(rv.to[1] - rv.from[1], rv.to[0] - rv.from[0]), name: rv.name };
  }
  // 회상 장면의 그림: 스승이 물건 하나로 보여 준다
  function figure(q, id, step, k) {
    const w = 560, h = 300, ink = '#4a2c12', red = '#b3261e', grn = '#0d7a63';
    q.clearRect(0, 0, w, h); q.lineCap = 'round'; q.font = '16px ' + FONT; q.textAlign = 'center'; q.textBaseline = 'middle';
    const dot = (x, y, r, c) => { q.fillStyle = c; q.beginPath(); q.arc(x, y, r, 0, 6.3); q.fill(); };
    const ln = (x0, y0, x1, y1, c, lw, dash) => { q.strokeStyle = c; q.lineWidth = lw || 2; q.setLineDash(dash || []); q.beginPath(); q.moveTo(x0, y0); q.lineTo(x1, y1); q.stroke(); q.setLineDash([]); };
    const tx = (s, x, y, c, f) => { q.font = (f || 16) + 'px ' + FONT; q.fillStyle = c || ink; q.fillText(s, x, y); };
    if (id === 'drop' || id === 'toss' || id === 'rope') return figure2(id, step, k, q, { ln, dot, tx, ink, red, grn });
    if (H3 && H3.figs.includes(id)) return H3.figure(id, step, k, q, { ln, dot, tx, ink, red, grn });
    if (id === 'grid') {
      const c = 50, ox = 280, oy = 230, X = x => ox + x * c, Y = y => oy - y * c;
      for (let x = -5; x <= 5; x++) ln(X(x), Y(-1), X(x), Y(4), x ? 'rgba(74,44,18,0.25)' : 'rgba(179,38,30,0.6)', x ? 1 : 2);
      for (let y = -1; y <= 4; y++) ln(X(-5), Y(y), X(5), Y(y), y ? 'rgba(74,44,18,0.25)' : 'rgba(179,38,30,0.6)', y ? 1 : 2);
      dot(X(0), Y(0), 8, '#d4860b'); tx('등대', X(0) - 26, Y(0) + 18, '#8a5a10', 14);
      const path = (sxn, kk) => { const a = Math.min(1, kk * 2), b = Math.max(0, kk * 2 - 1); ln(X(0), Y(0), X(sxn * 3 * a), Y(0), grn, 4); if (b > 0) ln(X(sxn * 3), Y(0), X(sxn * 3), Y(2 * b), grn, 4);
        if (a > 0) tx((sxn > 0 ? '오른쪽 ' : '왼쪽 ') + Math.ceil(3 * a) + '칸', X(sxn * 1.5), Y(0) + 20, grn, 15); if (b > 0) tx('위로 ' + Math.ceil(2 * b) + '칸', X(sxn * 3) + sxn * 44, Y(1), grn, 15); if (b >= 1) dot(X(sxn * 3), Y(2), 9, ink); };
      if (step >= 1) tx(step >= 3 ? '(−3, 2)' : '(3, 2)', 280, 24, red, 26);
      if (step === 2) path(1, k); if (step >= 3) dot(X(3), Y(2), 7, 'rgba(74,44,18,0.35)'); if (step === 4) path(-1, k);
    } else if (id === 'walk') {
      const c = 40, ox = 40, y = 170, X = n => ox + n * c;
      for (let n = 0; n <= 12; n++) ln(X(n), y - 14, X(n), y + 14, 'rgba(74,44,18,0.4)', 1.5); ln(X(0), y, X(12), y, ink, 2);
      let a = 0, b = 12;
      if (step === 2) { a = 3 * k; b = 12 - k; } else if (step >= 3) { const m = 1 + 2 * k; a = 3 * m; b = 12 - m; }
      dot(X(a), y - 26, 11, grn); tx('나', X(a), y - 52, grn, 15); dot(X(b), y - 26, 14, ink); tx('선장', X(b), y - 56, ink, 15);
      if (step >= 1) { tx('한 번에 3칸 →', X(1.6), y + 40, grn, 15); tx('← 한 번에 1칸', X(10.6), y + 40, ink, 15); }
      const gap = Math.round(b - a); tx(gap > 0 ? '사이 ' + gap + '칸' : '만났다!', 280, 40, red, 28);
      if (step >= 2) tx('12 → 8 → 4 → 0', 280, 76, 'rgba(74,44,18,0.7)', 17);
    } else if (id === 'stairs') {
      const c = 34, ox = 190, oy = 262, X = x => ox + x * c, Y = y => oy - y * c;
      ln(X(-1), Y(0), X(5), Y(0), 'rgba(74,44,18,0.5)', 2);
      if (step < 2) { ln(X(0), Y(0), X(2), Y(0), ink, 4); ln(X(2), Y(0), X(2), Y(6), ink, 4); ln(X(0), Y(0), X(2), Y(6), 'rgba(74,44,18,0.5)', 2, [7, 6]); tx('옆으로 2칸', X(1), Y(0) + 18, ink, 15); tx('위로 6칸', X(2) + 46, Y(3), ink, 15); }
      if (step === 1) { ln(X(1), Y(0) - 4, X(1), Y(6), 'rgba(179,38,30,0.6)', 2, [5, 5]); tx('옆으로 1칸이면?', X(1) - 86, Y(1.5), red, 17); }
      if (step >= 2) { q.strokeStyle = grn; q.lineWidth = 4; q.beginPath(); q.moveTo(X(0), Y(0)); q.lineTo(X(1), Y(0)); q.lineTo(X(1), Y(3)); q.lineTo(X(2), Y(3)); q.lineTo(X(2), Y(6)); q.stroke();
        ln(X(0), Y(0), X(2), Y(6), 'rgba(74,44,18,0.4)', 2, [7, 6]); tx('1칸', X(0.5), Y(0) + 18, grn, 15); tx('3칸', X(1) + 26, Y(1.5), grn, 17); tx('1칸', X(1.5), Y(3) + 18, grn, 15); tx('3칸', X(2) + 26, Y(4.5), grn, 17); }
      if (step >= 3) { const u = k * 2, px = u < 1 ? X(u) : X(1 + (u - 1)), py = u < 1 ? Y(3 * u) : Y(3 + 3 * (u - 1)); dot(px, py - 10, 9, ink); tx('1칸에 3칸', X(2) + 120, Y(5), red, 22); }
    } else if (id === 'thread') {
      const c = 42, ox = 150, oy = 270, X = x => ox + x * c, Y = y => oy - y * c;
      for (let x = 1; x <= 6; x++) ln(X(x), Y(0), X(x), Y(6), 'rgba(74,44,18,0.2)', 1); for (let y = 0; y <= 6; y++) ln(X(0), Y(y), X(6), Y(y), 'rgba(74,44,18,0.2)', 1);
      ln(X(0), Y(0), X(0), Y(6), '#d4860b', 6); tx('벽', X(0), Y(6) - 14, '#8a5a10', 15);
      for (let y = 0; y <= 6; y++) tx(String(y), X(0) - 18, Y(y), 'rgba(74,44,18,0.7)', 13);
      ln(X(2), Y(3), X(4), Y(1), red, 3);
      const back = step === 1 ? 2 * k : step >= 2 ? 2 : 0; if (back) ln(X(2), Y(3), X(2 - back), Y(3 + back), red, 3, [8, 6]);
      dot(X(2), Y(3), 7, ink); dot(X(4), Y(1), 7, ink); tx('못', X(2) + 20, Y(3) - 14, ink, 14); tx('못', X(4) + 20, Y(1) - 14, ink, 14);
      if (step === 2) { ln(X(2), Y(3), X(1), Y(3), grn, 4); ln(X(1), Y(3), X(1), Y(3 + k), grn, 4); tx('뒤로 1칸', X(1.5), Y(3) + 18, grn, 14); tx('위로 1칸', X(1.85), Y(4.3), grn, 14); }
      if (step >= 3) { dot(X(0), Y(5), 10, grn); tx('높이 5 — 길의 시작', X(0) + 110, Y(5) - 20, grn, 18); }
    }
  }
  function figure2(id, step, k, q, h) {
    const { ln, dot, tx, ink, red, grn } = h, cur = (f, a, b, c, w, d) => { q.strokeStyle = c; q.lineWidth = w; q.setLineDash(d || []); q.beginPath(); for (let i = 0; i <= 40; i++) { const t = a + (b - a) * i / 40, p = f(t); i ? q.lineTo(p[0], p[1]) : q.moveTo(p[0], p[1]); } q.stroke(); q.setLineDash([]); };
    if (id === 'drop') {   // 등대에서 떨어뜨린 돌: 한 박자마다 1, 3, 5칸
      const c = 27, x = 230, y0 = 24, ys = [0, 1, 4, 9], vis = step === 0 ? 0 : step === 1 ? 1 : step === 2 ? 2 : 3; q.fillStyle = 'rgba(120,98,70,0.35)'; q.fillRect(x - 74, y0 - 6, 44, 9 * c + 12); tx('등대', x - 52, y0 + 118, ink, 15);
      for (let i = 0; i <= 9; i++) ln(x - 26, y0 + i * c, x + 26, y0 + i * c, 'rgba(74,44,18,0.3)', 1);
      ys.forEach((v, i) => { if (i > vis) return; dot(x, y0 + v * c, 9, i === vis ? ink : 'rgba(74,44,18,0.5)'); if (i) { const m = y0 + (ys[i - 1] + v) / 2 * c; ln(x + 40, y0 + ys[i - 1] * c + 3, x + 40, y0 + v * c - 3, [grn, red, '#1f4f7a'][i - 1], 5); tx(`${i}번째 박자 · ${v - ys[i - 1]}칸`, x + 122, m, [grn, red, '#1f4f7a'][i - 1], 18); } });
      if (step >= 4) tx('2칸씩 더!', x + 250, y0 + 130, red, 24);
    } else if (id === 'toss') {   // 던진 돌멩이가 젖은 모래벽에 남긴 자국
      const c = 50, X = v => 180 + v * c, Y = v => 262 - v * c, f = v => [X(v), Y(4 - (v - 2) * (v - 2))]; ln(X(-1), Y(0), X(5.4), Y(0), 'rgba(74,44,18,0.6)', 2);
      const e = step === 0 ? 4 * k : 4; if (step < 2) cur(f, 0, e, 'rgba(74,44,18,0.45)', 2, [4, 7]); else { cur(f, 0, 2, grn, 5); cur(f, 2, step === 2 ? 2 + 2 * k : 4, red, 5); }
      for (let i = 0; i <= 4; i++) if (i <= e) dot(...f(i), 7, ink); if (step >= 1) { ln(X(2), Y(0), X(2), Y(4), '#d4860b', 3, [7, 6]); tx('꼭대기', X(2), Y(4) - 18, '#8a5a10', 18); }
      if (step >= 2) { tx('2칸', X(1), Y(0) + 18, grn, 19); tx('2칸', X(3), Y(0) + 18, red, 19); } if (step >= 3) tx('반만 보면 나머지 반을 안다', X(2), 22, red, 20);
    } else if (id === 'rope') {   // 돛줄 세 가닥: 1칸 옆에서 얼마나 처지나
      const c = 50, ox = 280, X = v => ox + v * c, Y = v => 30 + v * c, L = [[4, red], [2, '#1f4f7a'], [1, grn]], n = step === 0 ? 1 : step === 1 ? 2 : 3; ln(X(-4), Y(0), X(4), Y(0), 'rgba(74,44,18,0.35)', 1.5, [4, 6]); ln(X(1), Y(0), X(1), Y(4.4), 'rgba(212,134,11,0.7)', 2, [6, 5]); tx('1칸 옆', X(1) + 34, Y(0) - 14, '#8a5a10', 15);
      L.slice(0, n).forEach(([a, col], i) => { const w = Math.sqrt(4.4 / a); cur(v => [X(v), Y(a * v * v)], -w, w, col, i === n - 1 ? 5 : 3); dot(X(1), Y(a), 7, col); tx(a + '칸 낮다', X(1) + 62 + (a === 1 ? 24 : 0), Y(a) + (a === 1 ? -8 : 4), col, 17); }); dot(X(0), Y(0), 8, '#d4860b'); if (step >= 3) tx('적게 낮아지면 넓다', 280, 282, grn, 20);
    }
  }
  ['kid', 'gion'].forEach(n => { new Image().src = 'assets/characters/' + n + '.webp'; });   // 말하는 사람의 얼굴이 늦게 바뀌지 않게 미리 받아 둔다
  // 지금 묻는 문제의 차근차근 설명 (steps: ['글' 또는 ['글', 그림 단계]])
  const plain = h => { const d = document.createElement('div'); d.innerHTML = h || ''; return d.textContent; };
  // 이어지는 문제에도 도움 단추를 단다 (주 단추를 새로 놓을 때마다 확인)
  function helpBtn() {
    if (!S || S.phase !== 'control' || S.over || !helpSteps() || [...document.querySelectorAll('#pz-buttons button')].some(b => /차근차근/.test(b.textContent))) return;
    const el = document.createElement('button'); el.className = 'btn ghost'; el.textContent = '차근차근'; el.onclick = () => { const st = helpSteps(); if (st && S.phase === 'control') recall(st); }; $('pz-buttons').prepend(el);
  }
  // 처음 틀리면 도트가 처음부터 같이 풀어 준다
  function helpSoon() { const st = helpSteps(); if (st) setTimeout(() => { if (S && S.phase === 'control' && !S.over) recall(st); }, 1500); }
  function helpSteps() {
    const c = S && S.cfg, k = c && c.control; if (!k) return null; const now = $('pz-mission').textContent;
    const q = [k, k.next, k.more, { mission: k.mission2, steps: k.steps2 }].concat(k.asks || []).find(o => o && o.steps && typeof o.steps[0] !== 'number' && o.mission && plain(o.mission) === now);
    return q ? { when: '도트와 차근차근', dot: true, fig: q.stepFig || (q.steps.some(t => Array.isArray(t)) && c.recall ? c.recall.fig : ''), lines: q.steps.map(t => Array.isArray(t) ? { who: 'dot', text: t[0], f: t[1] } : t.text ? { who: 'dot', text: t.text, pic: t.pic } : { who: 'dot', text: t }) } : null;
  }
  function recall(rc) {
    return new Promise(res => {
      const el = $('recall'); let i = 0; const prev = S.phase, kind = rc.dot ? 'dot' : ''; S.phase = 'recall'; if (!rc.dot) S.recSeen = true; el.dataset.kind = kind; el.classList.toggle('side', !!rc.dot && !rc.fig && !rc.lines.some(l => l.pic));   // 그림이 없는 차근차근은 지도 옆에 띄워 지도를 보며 읽는다
      // 마지막 쪽: 한 줄 정리와 처음 나온 말의 뜻
      const pages = rc.lines.concat(rc.sum ? [{ who: 'sum', text: rc.sum, f: rc.lines[rc.lines.length - 1].f, pic: rc.lines[rc.lines.length - 1].pic }] : []);
      $('recall-when').textContent = rc.when; el.classList.remove('hidden'); Sound.sfx('page', 0.6);
      const show = () => {
        if (!S) return;
        if (i >= pages.length) { el.classList.add('hidden'); S.recall = null; S.phase = prev; openedAt = performance.now(); res(); return; }
        const l = pages[i++]; $('recall-who').textContent = l.who === 'sum' ? '한 줄 정리' : WHO[l.who] || ''; $('recall-line').dataset.who = l.who; $('recall-text').innerHTML = l.text + (l.who === 'sum' && rc.words ? rc.words.map(w => `<span class="wd"><u>${w[0]}</u>${w[1]}</span>`).join('') : ''); $('recall-next').textContent = i >= pages.length ? '알았다!' : '다음';
        const fc = document.querySelector('#recall .recall-face'); if (fc) fc.src = 'assets/characters/' + (l.who === 'kid' ? 'kid' : l.who === 'dot' ? 'dot_happy' : 'gion') + '.webp';   // 말하는 사람의 초상
        // pic: 그 줄에만 쓰는 그림(SVG). 없으면 장면 그림을 그린다
        let pb = $('recall-pic'); if (!pb) { pb = document.createElement('div'); pb.id = 'recall-pic'; $('recall-fig').after(pb); } pb.innerHTML = l.pic || ''; pb.style.display = l.pic ? '' : 'none'; $('recall-fig').style.display = !l.pic && rc.fig ? '' : 'none';
        S.recall = { fig: rc.fig, step: l.f || 0, t0: performance.now() }; if (hooks.line) hooks.line(l.who === 'sum' ? '한 줄 정리' : WHO[l.who] + (rc.dot ? '' : ' (옛날)'), l.text);
      };
      $('recall-next').onclick = () => { Sound.sfx('click', 0.5); show(); };
      show();
    });
  }
  function drawReef(poly) {
    for (let i = 0; i < poly.length - 1; i++) {
      const [x0, y0] = poly[i], [x1, y1] = poly[i + 1], n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2.4);
      for (let k = 0; k <= n; k++) {
        const x = sx(x0 + (x1 - x0) * k / n), y = sy(y0 + (y1 - y0) * k / n), r = 9 + ((k * 7 + i * 3) % 5);
        g.fillStyle = '#3a2b33'; g.strokeStyle = 'rgba(255,140,140,0.75)'; g.lineWidth = 1.2;
        g.beginPath(); g.moveTo(x - r, y + r * 0.7); g.lineTo(x - r * 0.3, y - r); g.lineTo(x + r * 0.4, y - r * 0.4); g.lineTo(x + r, y + r * 0.7); g.closePath(); g.fill(); g.stroke();
      }
    }
  }
  function dashed(x0, y0, x1, y1, color, w) {
    g.save(); g.setLineDash([9, 7]); g.strokeStyle = color; g.lineWidth = w || 2;
    g.beginPath(); g.moveTo(sx(x0), sy(y0)); g.lineTo(sx(x1), sy(y1)); g.stroke(); g.restore();
  }
  function drawBoat(b, t, storm) {
    const x = clamp(sx(b.x), 20, W - 20), y = clamp(sy(b.y), 20, H - 40);   // 지도 밖으로 나가 보이지 않게
    g.save(); g.translate(x, y); g.rotate(-b.th + Math.sin(t * 5) * 0.05 * storm);
    // 항적
    g.fillStyle = 'rgba(255,255,255,0.65)';
    if (b.v > 0.01) { g.beginPath(); g.moveTo(-12, -5); g.lineTo(-30 - 60 * b.v * MIN / 2, 0); g.lineTo(-12, 5); g.closePath(); g.fill(); }
    g.shadowColor = '#ffb057'; g.shadowBlur = 14;
    g.fillStyle = '#ff8a3c'; g.beginPath(); g.moveTo(17, 0); g.lineTo(2, -8); g.lineTo(-13, -7); g.lineTo(-13, 7); g.lineTo(2, 8); g.closePath(); g.fill();
    g.shadowBlur = 0; g.fillStyle = '#fff3d6'; g.fillRect(-7, -4, 9, 8);
    g.restore();
    label('블랙 포테이토호', x, y + 20, '#ffc890');
  }
  function drawStorm(t, dt, storm, b) {
    if (storm <= 0) return;
    g.strokeStyle = `rgba(190,225,255,${0.16 + 0.2 * storm})`; g.lineWidth = 1;
    g.beginPath();
    const n = Math.floor(rain.length * storm);
    for (let i = 0; i < n; i++) {
      const r = rain[i]; r.y += r.v * dt; r.x -= r.v * 0.35 * dt;
      if (r.y > H) { r.y = -20; r.x = Math.random() * (W + 200); }
      g.moveTo(r.x, r.y); g.lineTo(r.x - r.l * 0.35, r.y + r.l);
    }
    g.stroke();
    if (S.flash > 0) { g.fillStyle = `rgba(215,235,255,${S.flash * 0.55})`; g.fillRect(0, 0, W, H); }
  }
  function drawFog(b) {
    const x = sx(b.x), y = sy(b.y), gr = g.createRadialGradient(x, y, 60, x, y, 190);
    gr.addColorStop(0, 'rgba(120,140,155,0)'); gr.addColorStop(1, 'rgba(120,140,155,0.93)');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
  }

  // 손에 오는 느낌: 큰 사건은 그 자리에서 Pad.rumble로 부르고, 여기서는 이어지는 느낌(돌풍, 빛줄 두근거림, 흔들림)만 다룬다
  function feel() {
    const sh = S.shake || 0; if (sh > (S.fsh || 0) + 0.25) Pad.rumble('bump', Math.min(1, 0.4 + sh * 0.5)); S.fsh = sh;
    if (S.bolt) Pad.rumble('thunder');
    if (S.phase !== 'run' || Pad.paused) return;
    const B = S.battle, G = S.gust;
    if (B) { if (B.ready && !S.frd) Pad.rumble('ready'); S.frd = B.ready; if (B.warn > 0 && !(S.fwn > 0)) Pad.rumble('warn'); S.fwn = B.warn; }
    const now = performance.now(); if (now < (S.fnext || 0)) return;
    if (B && B.par > 0.08 && !S.quiz) { Pad.rumble('beat', 1 + B.par * 3); S.fnext = now + 460 - B.par * 300; }   // 빛줄이 찰수록 빠르고 세게
    else if (G && G.state !== 'idle') { Pad.rumble(G.state === 'warn' ? 'breeze' : 'gust'); S.fnext = now + 170; }
  }
  function frame(now) {
    if (!S) return;
    const t = now / 1000; let dt = Math.min(0.05, t - (S.last || t)); S.last = t;
    if (Pad.paused) dt = 0;
    const rdt = dt;
    feel();
    if (S.slow > 0) { S.slow -= dt; dt *= 0.25; }   // 명중 순간: 잠깐 느린 화면
    if (S.peekCd > 0) S.peekCd -= rdt;
    if (S.peek > 0) { S.peek -= rdt; dt *= 0.3; }     // 내려다보기: 잠깐 느려진다
    if (S.over || Sea3D.loading && S.mode === 'pilot') dt = 0;                              // 게임오버: 멈춘다
    else if (S.quiz) dt *= 0.05;                         // 빠른 고르기: 시간이 거의 멈춘다
    else if (S.pend) { dt *= 0.3; S.pend.t -= rdt; if (S.pend.t <= 0) ask(S.pend.q); }   // 그 전에 1.2초: 카메라가 읽을 곳을 비춘다
    $('puzzle').classList.toggle('loading3d', S.mode === 'pilot' && !!S.use3d && Sea3D.loading);   // 배 모형을 다 읽기 전에는 가려 둔다
    const c = S.cfg, storm = c.storm || 0, running = S.phase === 'run';
    const paused = !$('log').classList.contains('hidden') || !$('book').classList.contains('hidden') || Pad.paused;
    if (running && !paused) step(S.survey > 0 && !S.quiz ? dt * 0.12 : dt, t);
    if (S.survey > 0 && !paused && !S.quiz) { S.survey -= rdt; S.svT = (S.svT || 0) + rdt; } else if (!(S.survey > 0)) S.svT = 0;
    if (S.phase === 'gun' && !paused) gunStep(S.quiz ? 0 : dt, S.quiz ? 0 : rdt, t);
    if (S.phase === 'control' && !paused && (S.ctlT || 0) < 1.5) { const d = dt / MIN * 0.3; S.elapsed += d; S.ctlT = (S.ctlT || 0) + d; }   // 길잡이 화면에서 흐르는 시간은 항해마다 1분 30초까지만
    if (S.cruise) { const q = S.boat; q.v = SPEED[1]; q.x += Math.cos(q.th) * q.v * dt; q.y += Math.sin(q.th) * q.v * dt; }
    else if (S.phase !== 'run' && S.mode === 'pilot') { S.spray = Math.max(0, (S.spray || 0) - dt * 1.6); S.boat.v *= 0.95; }
    S.hud = (S.hud || 0) + dt;
    // 시계: 항해 시작 시각 + 실패 2분씩 + 이번 항해에서 흐른 시간. 실패하면 바늘이 되감긴다
    if (hooks.clock && !S.cruise && (S.hud > 0.25 || S.rew)) {
      S.hud = 0; let shown = S.elapsed + (S.mode === 'pilot' && (S.phase === 'run' || S.phase === 'ready') ? S.time || 0 : 0);
      if (S.rew) { S.rew.t += rdt; const k = clamp(S.rew.t / 1.6, 0, 1), e = k * k * (3 - 2 * k); shown = S.rew.from + (S.rew.to - S.rew.from) * e; if (k >= 1) S.rew = null; }
      hooks.clock(S.base + shown); const ce = $('st-clock'); if (ce) ce.classList.toggle('rewind', !!S.rew);
    }
    if (S.flash > 0) S.flash = Math.max(0, S.flash - dt * 2.2);
    if (S.shake > 0) S.shake = Math.max(0, S.shake - rdt * 2.5);   // 흔들림은 모든 화면에서 여기 한곳에서만 줄인다 (항해에서 안 줄어 계속 떨리던 버그)
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.save();
    if (running && storm > 0) g.translate(Math.sin(t * 9) * 2.2 * storm, Math.cos(t * 7.3) * 2.6 * storm);
    drawSea(t, S.mode === 'pilot' ? storm : storm * 0.3);
    drawGrid(S.mode === 'pilot' && c.fog);
    if (c.reef) drawReef(c.reef);
    if (c.gates && !S.side) c.gates.forEach(q => { let top = YMAX; const ys = q.arches.slice().sort((u, v) => v.c - u.c); g.strokeStyle = '#5a4a3c'; g.lineWidth = 9; ys.concat([null]).forEach(o => { const y1 = o ? o.c + o.h : YMIN; g.beginPath(); g.moveTo(sx(q.x), sy(top)); g.lineTo(sx(q.x), sy(Math.min(top, y1))); g.stroke(); if (o) top = o.c - o.h; }); });
    const pos = m => m.dyn ? Object.assign({}, m, { x: Math.max(m.stop, m.x - m.v * (S.mode !== 'control' ? S.time || 0 : 0)) }) : m;
    const chartOnly = (S.mode === 'after' && (!!c.duel || !!c.twin)) || S.side;   // 결투 결과 지도는 도표만 (배·섬·이름표 없이)
    if (!chartOnly) (c.marks || []).forEach(m => { if (!(m.hideInFog && S.mode === 'pilot' && c.fog)) drawMark(pos(m), t); });
    if (H3) H3.chart(t);
    if (S.draw) S.draw(t);
    if (S.mode === 'after') drawAfter();
    const BT = S.mode === 'pilot' ? S.battle : null;
    const rv = BT ? { x: BT.x, y: BT.y, yaw: BT.th, name: c.duel.name + (BT.known && !BT.blind ? ' · 1칸에 ' + rise(BT.slope) : ' · 1칸에 ?'), hp: BT.hp / c.duel.hp } : S.mode === 'pilot' && !(S.gun && S.gun.K.foe) ? rivalPos() : null; if (rv) drawMark({ kind: 'ship', x: rv.x, y: rv.y, name: rv.name, color: '#ff9d9d', ink: '#111' }, t);
    if (S.recall) figure($('recall-fig').getContext('2d'), S.recall.fig, S.recall.step, clamp((performance.now() - S.recall.t0) / 900, 0, 1));
    const b = S.boat;
    if (S.mode === 'pilot') {
      const st = S.phase === 'run' || S.phase === 'ready' ? stepsNow() : null; if (st) stairs(st.x, st.y, st.a, st.n, st.c);
      if (BT && BT.st2 && S.phase === 'run') { const q = BT.st2; g.strokeStyle = '#c8281e'; g.lineWidth = 3; g.beginPath(); g.moveTo(sx(q.x), sy(q.y)); for (let i = 0; i < q.n; i++) { g.lineTo(sx(q.x + i + 1), sy(q.y + q.a * i)); g.lineTo(sx(q.x + i + 1), sy(q.y + q.a * (i + 1))); } g.stroke(); }
      if (S.line) dashed(S.line[0], S.line[1], S.line[2], S.line[3], 'rgba(13,122,99,0.8)');
      if (S.trail.length > 1) { g.strokeStyle = 'rgba(170,40,25,0.7)'; g.lineWidth = 2; g.beginPath(); S.trail.forEach((p, i) => i ? g.lineTo(sx(p[0]), sy(p[1])) : g.moveTo(sx(p[0]), sy(p[1]))); g.stroke(); }
      const wp = c.route[S.wp];
      if (wp && !BT && !(c.fog && wp.hidden)) drawMark({ kind: (c.marks || []).some(m => m.kind === 'whirl') ? 'goal' : '', x: wp.x, y: wp.y, name: wp.name, color: '#ffd678' }, t);
    }
    if (S.mode !== 'after' && !S.side) drawBoat(b, t, running ? storm : 0);   // 결과 지도에는 길만 (배 이름표가 도착점 이름을 가리지 않게)
    if (S.mode === 'pilot' && !S.use3d) { if (c.fog) drawFog(b); drawStorm(t, dt, storm, b); }
    g.restore();
    if (S.mode === 'pilot' && S.use3d && !Sea3D.ok) { S.use3d = false; $('puzzle').classList.remove('pilot3d'); }
    if (S.mode === 'pilot' && S.use3d) {
      const wp = c.route[S.wp], near = Math.hypot(b.x - wp.x, b.y - wp.y) < 1.6;
      const live = S.phase === 'run' || S.phase === 'ready';
      const gunOn = !!S.gun, gateLeft = !!(c.gates && c.gates[S.gi || 0]), showWp = !BT && !gunOn && live && !(wp.hidden && c.eng >= 5) && (!gateLeft || !!S.gateHint) && (near || !!wp.beacon);
      const ms = (c.marks || []).map(pos);
      const labels = ms.filter(m => m.name && !m.ok && !(m.hideInFog && c.fog && !near) && !(showWp && Math.hypot(m.x - wp.x, m.y - wp.y) < 0.3)).map(m => ({ x: m.x, y: m.y, name: m.name, color: m.color, far: m.dyn ? 9 : 0 }));
      if (S.gateHint && live) { const q = c.gates[S.gi || 0]; if (q) labels.push({ x: q.x, y: S.gateHint.c, name: '이 아치!', color: '#7dffd0', h: 0.5, far: 9 }); }
      if (gunOn && S.gun.K.foe && !onDeck(S.gun)) labels.push({ x: S.gun.base.x + S.gun.foeD, y: S.gun.base.y, name: S.gun.K.name, color: '#ff9d9d', h: 0.85, far: 99 });
      if (showWp && !gateLeft) labels.push({ x: wp.x, y: wp.y, name: wp.name || '', color: '#ffd678', h: 0.8, far: 14 });
      if (!gunOn && !c.noLight) labels.push({ x: 0, y: 0, name: '등대 (0, 0)', color: '#ffe2a0', h: 0.75, far: 6 });
      const ships = ms.filter(m => m.dyn).map(m => ({ x: m.x, y: m.y, yaw: Math.PI }));
      if (rv) { ships.push({ x: rv.x, y: rv.y, yaw: rv.yaw, kind: 'rival', hp: rv.hp == null ? 1 : rv.hp }); labels.push({ x: rv.x, y: rv.y, name: rv.name, color: '#fff', bg: 'rgba(120,18,10,0.88)', h: 0.8, far: BT ? 9 : 5 }); }
      if (gunOn && S.gun.K.foe) ships.push({ x: S.gun.base.x + S.gun.foeD, y: S.gun.base.y - S.gun.off, yaw: -Math.PI / 2, kind: 'rival', hp: S.gun.hp / S.gun.K.rounds.length });
      const more = H3 ? H3.ships() : [], gb = !!(c.gates || c.bars || c.shades); if (H3) { ships.push(...more); labels.push(...H3.labels()); }   // 3장: 약초호와 검은 함대
      const G = S.gust;
      const alert = running && !(S.survey > 0) && G && G.state !== 'idle' ? (G.state === 'warn' ? '곧 돌풍!' : '돌풍!') : '';   // 안내는 아래 자막 한 곳에서만 한다. 위쪽 글씨는 돌풍 예고뿐
      const cine = S.phase === 'rescue' ? (t - S.cineT) : null;
      const hold = H3 && H3.hold && live ? H3.hold() : null; if (cine == null && !gunOn) compass(running); if (cmp) cmp.canvas.style.opacity = hold || S.quiz || S.pend ? 0 : 1;
      Sea3D.render({ rain: S.rain || 0, haze: c.eng === 6 ? (S.phase === 'gun' || S.phase === 'rescue' ? 0.08 : c.close ? 0.16 + 0.18 * Math.min(1, S.time / S.limit) : 0.3) : c.eng >= 7 ? (S.phase === 'gun' ? 0.25 : c.zones && (c.zones[S.zi] || {}).hide ? 1.7 : 0.6) : c.sneak && S.quiz ? 0.1 : c.sneak && S.lamp ? 0.5 : S.gun && S.gun.tw && S.phase === 'gun' && S.gun.state !== 'wait' ? 0.35 : c.show3 && (cine != null || S.quiz && S.quiz.side) ? 0.12 : 1, dark: !!(c.sneak || c.dark), tow: S.tow || 0, noGrid: c.eng === 5 && S.phase === 'gun', noAxis: c.eng >= 6, hud: (S.phase === 'run' || S.phase === 'ready') && !((c.bars || c.shades) && S.survey > 0), t, dt, boat: b, rudder: S.rudder || 0, storm, fog: !!c.fog, dawn: !!c.dawn, sky: c.sky, sail: S.cruise ? 2 : (S.phase === 'run' ? S.throttle : 0), flash: S.flash, line: S.line, wp: showWp && cine == null ? (S.gateHint && c.gates[S.gi || 0] ? { x: c.gates[S.gi || 0].x, y: S.gateHint.c } : wp) : null, shades: H3 && H3.shades ? H3.shades() : null, beacon: S.beacon || 0, view: S.quiz && S.quiz.side && live ? H3.cineView() : cine != null ? (c.show3 ? H3.cineView() : c.twin || c.tug || c.follow && c.eng === 8 ? H3.endView() : c.prey ? H3.preyView() : c.gun && S.gun ? endGun(c) : null) : S.phase === 'gun' ? gunView() : S.phase === 'talk' && c.path && H3 && H3.startView ? H3.startView() : running && c.gates ? gateView() : running && (c.bars || c.shades || c.eng >= 5 && !((S.quiz || S.pend) && (S.quiz || S.pend.q).look)) ? H3.barView() : null, over: S.quiz && S.quiz.side && live ? H3.cineOver(true) : cine != null ? (H3 && H3.cineOver ? H3.cineOver() : null) : S.phase === 'gun' ? gunOver() : c.gates && running ? gateOver() : c.bars && running ? H3.barOver() : H3 && H3.over && running ? H3.over() : null, lanes: H3 && cine == null && (live || S.phase === 'gun') ? H3.lanes() : null, topc: c.topc || null, sink: c.bars ? (S.draft - c.base) * 0.006 : 0, broken: gunOn ? S.gun.broken : 0, labels: live && !gb && (S.quiz || S.pend || S.peek > 0) ? (c.sneak && S.quiz ? H3.labels(true) : []) : labels, ships, alert: S.quiz || S.pend ? null : alert, spray: S.spray || 0, fx: BT ? battleFx() : S.gun ? gunFx() : H3 ? H3.fx() : null, aim: BT && running ? BT.aim : null, shake: S.shake || 0, cine, flare: cine != null && !S.cruise && !c.curve && !c.gates && !c.gun && !c.noFlare ? wp : null, bump: S.bump, big: S.phase === 'gun' || H3 && H3.ending() ? 2 : 1, furl: S.phase === 'gun',
        boatHp: BT ? Math.max(0, 1 - BT.taken * 0.25) : 1, bolt: !!S.bolt, duelSide: BT ? BT.side : 0,
        steps: cine == null && live ? stepsNow() : null, steps2: BT && running && BT.st2 ? BT.st2 : null, parallel: BT && running ? BT.par : 0, scene: cine != null ? c.scene || null : null, look: hold ? hold : live && !gb ? (S.pend ? S.pend.q.look : S.quiz ? S.quiz.look : S.peek > 0 && BT && BT.st2 ? { x: BT.st2.x + 1.5, y: BT.st2.y + 1.5 * BT.st2.a } : null) || null : null, topdown: live && !gb && !(S.quiz && S.quiz.side) && !!(S.quiz || S.pend || S.peek > 0 || hold), realDt: rdt, slow: S.quiz ? 0.05 : hold ? 0.3 : S.pend || S.peek > 0 ? 0.3 : 1 });
      S.bolt = false;
    }
    { const q = $('hm-peek'), t = S.cfg.gates ? '다리 다시 보기' : S.cfg.shades ? '바위 다시 보기' : S.cfg.bars ? '깊이 다시 보기' : '위에서 보기'; if (q && q.firstChild.textContent !== t) q.firstChild.textContent = t; }
    if (S.phase === 'run' && /[←→]/.test($('pz-msg-text').textContent) && !S.onSlope) S.msgAt = performance.now();   // 방향을 알려 주는 말은 고칠 때까지 남긴다
    $('pz-msg').classList.toggle('old', S.phase === 'run' && !S.quiz && performance.now() - (S.msgAt || 0) > Math.max(5000, $('pz-msg-text').textContent.length * 130));   // 겨누는 동안에는 지우지 않고, 항해 중에는 글 길이만큼 남긴다
    $('puzzle').classList.toggle('cine', S.phase === 'rescue'); $('puzzle').classList.toggle('incoming', !!(S.phase === 'gun' && S.gun && S.gun.inc)); surveyTip(); gunHp();
    $('puzzle').classList.toggle('surveying', S.phase === 'run' && (S.survey > 0 || S.cfg.eng >= 4 && !!H3.hold())); $('puzzle').classList.toggle('telling', S.cfg.eng >= 4); $('puzzle').classList.toggle('eng7', S.cfg.eng === 7); $('puzzle').classList.toggle('night5', S.cfg.eng >= 5 && S.mode === 'pilot');
    if (cmp) cmp.canvas.style.display = S.mode === 'pilot' && S.use3d && (S.phase === 'run' || S.phase === 'ready') && !(S.survey > 0) && $('puzzle').classList.contains('pilot3d') ? 'block' : 'none';
    overlay(S.mode === 'pilot' && running ? S.battle : null);
    skipHint(S.phase === 'rescue' && performance.now() / 1000 - S.cineT > 3);
    raf = requestAnimationFrame(frame);
  }

  // 다리를 훑어볼 때 할 일을 크게, 결투 중에는 남은 돛과 우리 배를 작게 보여 준다
  function surveyTip() { let el = $('hm-stip'); const gt = S.phase === 'run' && S.survey > 0 && !S.quiz && S.cfg.gates ? S.cfg.gates[S.gi || 0] : null; if (!el) { if (!gt) return; el = document.createElement('div'); el.id = 'hm-stip'; $('puzzle').appendChild(el); } const h = gt ? gt.tip || '어느 아치가 제일 넓을까?' : ''; if (el.dataset.h !== h) { el.dataset.h = h; el.innerHTML = h ? h + ' <small><kbd data-key="up"></kbd> 출발</small>' : ''; el.className = h ? 'on' : ''; }
    let fg = $('hm-mist'); if (!fg) { fg = document.createElement('div'); fg.id = 'hm-mist'; $('seafx').before(fg); } fg.className = gt && !gt.label ? 'on' : ''; }
  // 훑어보기는 다 봤으면 바로 끝낼 수 있다
  function skipSurvey() { if (!S || S.phase !== 'run' || !(S.survey > 0.3) || S.quiz || !S.cfg.gates || Pad.paused) return false; if (S.svT > 0.6) { S.survey = 0.25; Sound.sfx('click', 0.5); } return true; }
  function gunHp() { let el = $('hm-hp'); const G = S.phase === 'gun' && S.gun && (S.gun.K.foe || S.gun.K.boss) ? S.gun : null; if (!el) { if (!G) return; el = document.createElement('div'); el.id = 'hm-hp'; $('puzzle').appendChild(el); } const n = G ? G.K.rounds.length : 0, h = G && G.K.boss ? `${G.K.boss} <b>${'●'.repeat(Math.max(0, G.hp))}${'○'.repeat(n - Math.max(0, G.hp))}</b>` : G ? `까마귀호 <b>${'●'.repeat(G.hp)}${'○'.repeat(n - G.hp)}</b> <i>우리 배 ${'♥'.repeat(G.life)}${'♡'.repeat(3 - G.life)}</i>` : ''; if (el.dataset.h !== h) { el.dataset.h = h; el.innerHTML = h; el.className = h ? 'on' : ''; } }
  // ---------- 조타 ----------
  function distSeg(px, py, a, b) {
    const dx = b[0] - a[0], dy = b[1] - a[1], k = clamp(((px - a[0]) * dx + (py - a[1]) * dy) / (dx * dx + dy * dy), 0, 1);
    return Math.hypot(px - a[0] - dx * k, py - a[1] - dy * k);
  }
  // 기울기는 언제나 "오른쪽으로 1칸 갈 때 위/아래 몇 칸"으로 읽는다
  const riseF = a => Math.abs(a) < 0.05 ? '위아래 0칸' : (a > 0 ? '위로 ' : '아래로 ') + (Math.abs(a) > 9 ? '거의 곧장' : Math.abs(a) < 0.25 ? '아주 조금' : Math.abs(a).toFixed(1) + '칸');
  // 기울기를 읽을 때는 뱃머리가 아니라 배가 실제로 나아가는 방향을 쓴다 (눈금이 맞으면 계단 위를 달린다)
  const course = () => S.cog == null ? S.boat.th : S.cog;
  function slopeWords(th, both) {
    const cs = Math.cos(th), sn = Math.sin(th);
    if (Math.abs(cs) < 0.1 || Math.abs(sn / cs) > 9) return sn > 0 ? '곧장 위로' : '곧장 아래로';
    if (cs < 0) return both ? `왼쪽으로 가는 중 <small>${sn > 0 ? '오른쪽으로 돌려라 →' : '왼쪽으로 돌려라 ←'}</small>` : '왼쪽으로 가는 중';
    return riseF(sn / cs);
  }
  const wrapA = a => { while (a > Math.PI) a -= 6.2832; while (a < -Math.PI) a += 6.2832; return a; };
  function step(dt, t) {
    const c = S.cfg, b = S.boat, storm = c.storm || 0, full = SPEED[2];
    // 키: 천천히 먹고, 배가 달릴 때만 잘 돈다
    // 짧게 치면 조금, 길게 누르면 크게. 떼면 키가 바로 가운데로 온다
    if (c.duel) S.throttle = 1;   // 결투: 빠르기는 저절로 맞는다. 할 일은 기울기 하나
    const lock = S.quiz || S.auto > 0 || (S.battle && S.battle.warn > 0), padAx = lock ? 0 : Pad.ax;
    const kd = lock ? 0 : ((keys.left ? 1 : 0) - (keys.right ? 1 : 0)) || (Math.abs(padAx) > 0.7 ? -Math.sign(padAx) : 0);
    S.hold = kd && kd === S.holdDir ? (S.hold || 0) + dt : 0; S.holdDir = kd;
    const steer = padAx ? -padAx : kd * Math.min(1, 0.18 + 0.82 * Math.pow(S.hold / 1.3, 2));
    S.rudder += (steer - S.rudder) * Math.min(1, dt * (Math.abs(steer) < Math.abs(S.rudder) || steer * S.rudder < 0 ? 10 : 6));
    // 돛 반일 때는 1.5배로 잘 돈다 (느릴수록 섬세하게 맞출 수 있게)
    const vr = Math.min(1, b.v / full);
    let turn = S.rudder * 0.9 * (0.15 + 0.85 * vr) * (vr < 0.75 ? 1.5 : 1.5 - (vr - 0.75) * 2);
    // 조타 보정: 맞는 방향(초록 구간) 가까이에서는 천천히 돌고, 키를 놓으면 구간 안으로 살짝 끌려 들어간다
    if (S.dial && !S.back && !S.quiz) { const d = wrapA(S.dial.a - b.th), ad = Math.abs(d);
      if (ad < 0.28) { const f = 0.12 + 0.88 * ad / 0.28, lift = clamp(((S.hold || 0) - 0.9) / 0.6, 0, 1); turn *= f + (1 - f) * lift; }   // 키를 길게 누르고 있으면 감속이 풀린다 (마구 휘두르면 그대로 흔들린다)
        // 감속은 초록 구간 가까이(16도 안)에서만. 큰 회전은 원래 빠르기로
      if (!kd && !padAx && ad < 0.3) { const as = c.curve ? 0.22 : 0.5, pull = clamp(d, -as * dt, as * dt); b.th += pull; S.rudder *= Math.max(0, 1 - dt * 12); } }
    // 제자리 맴돌기: 한쪽 키를 오래 누른 채 크게 돌았으면 알려 주고 2초 동안 뱃머리를 바로잡아 준다
    S.tAll = (S.tAll || 0) + dt; S.turnAll = (S.turnAll || 0) + Math.abs(turn * dt);
    if (kd && kd === S.spinDir) { S.spinT = (S.spinT || 0) + dt; S.spinA = (S.spinA || 0) + Math.abs(turn * dt); } else { S.spinDir = kd; S.spinT = 0; S.spinA = 0; }
    if (S.spinT > 5 && S.spinA > 3.9 && !c.free) { S.auto = 2; S.spinT = 0; S.spinA = 0; say('gyeol', '키를 놓아라! 뱃머리가 <b>★</b> 쪽을 지나쳤다. 잠깐 바로잡아 준다.', null, false, 2); }
    if (S.auto > 0) { S.auto -= dt; const w = c.route[S.wp], tg = S.dial && !S.back ? S.dial.a : Math.atan2(w.y - b.y, w.x - b.x); b.th += clamp(wrapA(tg - b.th), -1.6 * dt, 1.6 * dt); turn = 0; S.rudder = 0; }
    if (c.curve && S.throttle < 2) turn *= 1.25;
    if (!c.duel && !c.steady) turn *= S.ship.turn;
    b.th += turn * dt;
    // 다 왔으면 돛이 저절로 반으로 줄어든다
    const dock = !c.duel && !(c.eng >= 7) && S.wp === c.route.length - 1 && remaining() < 0.9;
    if (dock && S.throttle > 1) S.throttle = 1;
    // 파도: 오르막에서 느려지고 내리막에서 빨라진다. 마루를 넘으면 선체가 떨어진다
    const wv = Sea3D.wave(b.x, -b.y, t, storm), slope = wv[1] * Math.cos(b.th) - wv[2] * Math.sin(b.th);
    const rush = c.curve && c.curve.q.a < 0 && S.cu > 1.4 && S.throttle === 2 ? 1.2 : 1, target = c.steady ? SPEED[S.throttle] : rush * SPEED[S.throttle] * (1 - clamp(slope * 1.5, -0.2, 0.28)) * (1 - 0.28 * Math.abs(S.rudder));
    b.v += (target - b.v) * Math.min(1, dt * (c.steady || dock ? 1.6 : target > b.v ? 0.9 * S.ship.accel : 0.55));
    if (S.lastSlope > 0.05 && slope <= 0.05 && b.v > full * 0.45 && storm > 0.3) { S.spray = 1; slam(storm); }
    S.lastSlope = slope; S.spray = Math.max(0, (S.spray || 0) - dt * 1.6);
    // 돌풍: 0.7초 전에 어느 쪽으로 밀리는지 예고하고, 뱃머리를 돌리며 옆으로 민다
    const G = S.gust; if (S.survey > 0) { G.state = 'idle'; G.t = Math.max(G.t, 1.5); } else G.t -= dt;
    if (storm > 0.3) {
      if (G.state === 'idle' && G.t <= 0) { G.state = 'warn'; G.t = 0.7; G.dir = Math.random() < 0.5 ? -1 : 1; }
      else if (G.state === 'warn' && G.t <= 0) { G.state = 'blow'; G.t = 1.6; }
      else if (G.state === 'blow' && G.t <= 0) { G.state = 'idle'; G.t = 3.5 + Math.random() * 4.5 / storm; }
    }
    const blow = G.state === 'blow' ? Math.sin((1 - G.t / 1.6) * Math.PI) : 0;
    b.th += G.dir * blow * 0.175 * Math.min(storm, 0.5) * dt;
    // 배는 뱃머리 방향으로 바로 가지 않고 조금 미끄러진다
    let dv = b.th - b.vh; while (dv > Math.PI) dv -= 6.2832; while (dv < -Math.PI) dv += 6.2832;
    b.vh += dv * Math.min(1, dt * 4.5);
    // 기울기가 과제인 항해에서는 늘 부는 바람과 파도 밀림을 없앤다 (돌풍만 남긴다)
    const taskSea = c.slope != null || !!c.duel || !!c.curve || !!c.gates || !!c.bars || !!c.shades || c.eng >= 5, flow7 = H3 && H3.cur && H3.cur(), wind = flow7 || (taskSea ? [0, 0] : S.wind || c.wind || [0, 0]), wk = flow7 ? 1 : 1 + blow * 1.1, wpush = taskSea ? 0 : 0.045 * storm;
    const ox = b.x, oy = b.y;
    const vx = Math.cos(b.vh) * b.v + wind[0] * wk - wv[1] * wpush - Math.sin(b.th) * G.dir * blow * 0.033 * storm, vy = Math.sin(b.vh) * b.v + wind[1] * wk + wv[2] * wpush + Math.cos(b.th) * G.dir * blow * 0.033 * storm;
    { const k = c.duel ? 0.6 : 1; b.x += vx * dt * k; b.y += vy * dt * k; S.gs = (S.gs || 0) + (Math.hypot(vx, vy) - (S.gs || 0)) * Math.min(1, dt * 4); } S.cog = Math.hypot(vx, vy) > 0.02 ? Math.atan2(vy, vx) : b.th;
    // 섬은 뚫고 지나가지 못한다
    // 섬·암초·떠내려온 배에 닿으면 옆으로 밀린다. 정비례 항해(exact)에서는 빠르기를 깎지 않는다 (1분에 2칸이 어긋나지 않게)
    (c.marks || []).forEach(m => { if (m.kind !== 'island' && m.kind !== 'crag' && m.kind !== 'cliff' && m.kind !== 'tower' && !m.hit) return; const rr = m.hit || (m.r || 0.5) * 0.9 + 0.12, dx = b.x - m.x, dy = b.y - m.y, d = Math.hypot(dx, dy) || 0.001;
      if (d < rr) { b.x += dx * (rr - d) / d; b.y += dy * (rr - d) / d;
        if (!m.hit && b.v > 0.06 && !(performance.now() < (S.hitAt || 0))) { S.hitAt = performance.now() + 1800; const k = (m.r || 0.5) * 0.9 / d; S.bump = { n: ++bumpSeq, x: m.x + dx * k, y: m.y + dy * k }; S.shake = 1.1; S.flash = 0.2; S.spray = 1; b.v *= S.ship.bump; Sound.impact(false); Sound.sfx('creak', 0.8, 0.9); Pad.rumble('crash'); { const br = !S.brown && S.ship.crew.find(q => q.bump); S.brown = 1; br ? say('seojin', br.bump, br.name, true, 2) : say('seojin', '쿵! 바위다! 키를 돌려라!', null, true, 2); } }
        if (!c.exact) b.v *= Math.pow(0.97, dt * 60); if (m.hit && !m.bumped) { m.bumped = true; if (!c.exact) b.v *= S.ship.bump; { const cr = -Math.sin(b.th) * (m.x - b.x) + Math.cos(b.th) * (m.y - b.y), sg = cr >= 0 ? 1 : -1; m.fl = { t: 1.6, x: -Math.sin(b.th) * sg * 0.42, y: Math.cos(b.th) * sg * 0.42 }; } S.bump = { n: ++bumpSeq, x: (b.x + m.x) / 2, y: (b.y + m.y) / 2 }; Pad.rumble('crash'); S.bumps = (S.bumps || 0) + 1; S.shake = 1; S.spray = 1; Sound.sfx('creak', 0.7, 1.1); say('seojin', '쿵! 부딪혔다! 피해서 다시 ' + (S.line ? '초록 선으로!' : '금색 빛기둥으로!'), null, true, 2); } } });
    (c.marks || []).forEach(m => { if (m.fl && m.fl.t > 0) { m.fl.t -= dt; m.x += m.fl.x * dt; m.y += m.fl.y * dt; m.stop = m.x; }   // 부딪힌 배는 옆으로 밀려난다
      if (m.kind === 'whirl') { const dx = m.x - b.x, dy = m.y - b.y, d = Math.hypot(dx, dy) || 1; if (d < 0.95) { const k = (1 - d / 0.95) * 0.3 * dt; b.x += dx / d * k; b.y += dy / d * k; if (!m.said) { m.said = true; S.spray = 1; Pad.rumble('gust'); say('seojin', '소용돌이다! 끌려간다! 어서 벗어나라!', null, false, 2); } } } });
    // 떠내려온 배: 지금 가는 방향 바로 앞에 나타난다 (피한 뒤 선으로 돌아온다)
    (c.drift || []).forEach((d, i) => { if ((S.drDone || (S.drDone = {}))[i] || S.time < d.t || S.quiz) return; S.drDone[i] = 1; const a = Math.cos(b.th - course()) > 0.7 ? b.th : course(), sd = d.side || 0, x = b.x + Math.cos(a) * (d.ahead || 1) + Math.sin(a) * sd, y = b.y + Math.sin(a) * (d.ahead || 1) - Math.cos(a) * sd;
      c.marks.push({ kind: 'ship', dyn: true, v: 0, stop: x, x, y, name: '떠내려온 배', color: '#ff9d9d', hit: 0.36 }); Sound.bell(3, 0.6); say('dot', d.text, null, false, 2); });
    { const ux = b.x, uy = b.y; b.x = clamp(b.x, XMIN - 0.2, XMAX + 0.2); b.y = clamp(b.y, YMIN - 0.2, YMAX + 0.2);
      // 지도 끝: 배가 더 못 간다. 빠르기와 물살을 멈추고 돌아가라고 알려 준다
      if (ux !== b.x || uy !== b.y) { S.edgeT = (S.edgeT || 0) + dt; b.v = Math.min(b.v, SPEED[1] * 0.12); if (S.edgeT > 0.8 && S.time > (S.edgeSay || 0)) { S.edgeSay = S.time + 0.7; say('dot', '지도 끝이다! 더 못 간다. 키를 돌려라! (← →)', null, false, 2); } } else S.edgeT = 0; }
    // 목표에서 계속 멀어지면 길잡이가 알려 준다
    if (!c.duel) { const w0 = c.route[S.wp], dg = Math.hypot(b.x - w0.x, b.y - w0.y), slopeLeg = (c.report && S.wp === c.route.length - 1) || c.curve || c.gates || c.bars || c.shades || c.eng >= 5;
      S.awayT = dg > (S.dgPrev == null ? dg : S.dgPrev) + 1e-5 && b.v > 0.03 ? (S.awayT || 0) + dt : Math.max(0, (S.awayT || 0) - dt * 2); S.dgPrev = dg;
      if (S.awayT > 3.5 && !slopeLeg && !c.free) { S.awayT = -5; say('gyeol', '멀어지고 있습니다! 나침반의 <b>★</b> 쪽으로 돌리세요.', null, false, 2); } }
    S.dist += Math.hypot(b.x - ox, b.y - oy);
    S.time += dt / MIN * (c.tscale || 1);   // 결투는 시계가 천천히 간다 (오래 싸워도 해가 덜 기운다)
    S.fullT = S.throttle === 2 ? (S.fullT || 0) + dt : 0;
    if (!c.fog && storm < 0.6 && S.fullT > 3 && !S.sing) { S.sing = true; Sound.bgm('shanty'); }
    if (!S.trail.length || Math.hypot(b.x - S.trail[S.trail.length - 1][0], b.y - S.trail[S.trail.length - 1][1]) > 0.12) S.trail.push([b.x, b.y]);
    engineSet(b.v, G.state === 'idle' ? 0 : 1, (S.lastSlope || 0) * 3);
    if (storm > 0.6 && Math.random() < dt * 0.09 * storm) { S.flash = 1; S.bolt = true; setTimeout(thunder, 350); }

    const left = S.limit - S.time, fuel = S.fuel - S.dist;
    if (S.mate && S.mate.run && S.time - S.t0 > 0.45 && !S.quiz && !S.pend && !S.battle && performance.now() > (S.msgHold || 0)) { say('seojin', S.mate.run, S.mate.name, false, 1); S.mate = null; }
    if (left < 1 && Math.floor(left * 60) !== S.tick) { S.tick = Math.floor(left * 60); if (S.tick % 3 === 0) beep(880, 0.12); }
    S.ui += dt;
    if (S.ui > 0.1) { S.ui = 0; instruments(left, fuel); }

    if (c.reef) { let near = 9; for (let i = 0; i < c.reef.length - 1; i++) { const d = distSeg(b.x, b.y, c.reef[i], c.reef[i + 1]); if (d < 0.22) return finish('reef'); near = Math.min(near, d); }
      if (near < 0.5 && t - (S.beepT || 0) > 0.12 + near * 0.9) { S.beepT = t; beep(420 + 900 * (0.5 - near), 0.07); } }
    // 맛보기 항해: 금화 셋을 주우면 끝. 못 주워도 시간이 되면 끝난다. 아무 키도 안 누르면 다시 알려 준다
    if (c.free) { S.freeT = (S.freeT || 0) + dt; if (keys.left || keys.right || Pad.ax) S.inputs = 1; const w = c.route[S.wp];
      if (!S.freeWon && S.wp === c.route.length - 1 && Math.hypot(b.x - w.x, b.y - w.y) < (w.r || 0.5)) { S.freeWon = true; Sound.sfx('success', 0.7); say('seojin', '★ 금화 셋! 손에 익었다. 이제 진짜 항해다!', null, false, 2); S.freeT = Math.max(S.freeT, c.free - 2); }
      if (!S.inputs && !S.freeNag && S.freeT > 5) { S.freeNag = true; say('seojin', '키를 돌려 봐라! <kbd data-key="steer"></kbd>', null, false, 2); }
      if (S.freeT >= c.free) return finish('ok'); }
    // 동굴 물높이 (m4): 남은 시간이 줄수록 차오른다
    if (c.water) waterGauge();
    if (left <= 0) return finish('time');
    if (fuel <= 0 && !c.duel) return finish('fuel');
    const wp = c.route[S.wp], last = S.wp === c.route.length - 1;
    if (c.gates) gateStep(dt, ox);
    if (H3) { H3.step(dt, t, ox); if (S.phase !== 'run') return; }
    if (!c.duel && (Math.hypot(b.x - wp.x, b.y - wp.y) < (wp.r || 0.45) || (c.curve && !last && S.wp >= c.curve.from && S.path && (S.cu || 0) > wp.x - S.path.x + 0.2))) {
      if (!last) {
        S.cp = { wp: S.wp + 1, time: S.time, dist: S.dist, x: wp.x, y: wp.y, trail: S.trail.slice(), name: wp.cpName || '지나온 곳' };
        S.wp++; Sound.sfx('buoy', 0.7); S.rt = S.time + 0.1;
        if (wp.say) say(wp.say.who, wp.say.text, wp.say.name);
        const nx = c.route[S.wp]; if (nx.line) S.line = [wp.x, wp.y, nx.x, nx.y];
      } else if (!c.free && (c.eng >= 7 || b.v <= SPEED[1] * 1.4)) return finish('ok');
      else if (!S.fast && !c.free) { S.fast = true; say('dot', '너무 빠르다! <kbd data-key="slow"></kbd> <b>돛을 줄여야</b> 배를 댈 수 있다!'); beep(520, 0.3); }
    }
    // 중간 저장: 깃발 같은 곳을 지나면 거기서 다시 출발할 수 있다
    if (last) (c.saves || []).forEach((sv, i) => { S.saved = S.saved || {}; if (S.saved[i] || Math.hypot(b.x - sv.x, b.y - sv.y) > (sv.r || 0.5)) return;
      S.saved[i] = true; S.cp = { wp: S.wp, time: S.time, dist: S.dist, x: sv.x, y: sv.y, trail: S.trail.slice(), name: sv.name }; Sound.sfx('buoy', 0.7); say('dot', sv.name + ' 통과! 여기서부터 다시 할 수 있다!'); });
    // 항해 중 사건 (빠른 고르기)
    (c.events || []).forEach((ev, i) => { if (S.evDone[i] || S.quiz) return; if (ev.t != null ? S.time < ev.t : c.curve ? !(S.wp >= c.curve.from && (S.cu || 0) + S.path.x >= ev.x) : !(last && (ev.dir < 0 ? b.x <= ev.x : b.x >= ev.x))) return; S.evDone[i] = 1;
      if (ev.kick) { b.th += ev.kick; S.spray = 1; S.shake = 1; S.flash = 0.3; Sound.sfx('creak', 0.6, 1.1); S.msgHold = 0; S.gk = ''; S.gt = 0; if (ev.say) say(ev.say.who, ev.say.text, ev.say.name, false, 2); }   // 돌풍 한 번: 뱃머리가 돌아간다. 같은 기울기로 다시 맞춘다
      else runEvent(ev); });
    // 기울기 과제: 바다에 깔린 빛 계단(S.path)이 길이다. 벗어나면 계단으로 돌아오게 이끌고, 크게 벗어났을 때만 정수 기울기로 새로 깐다
    if (c.report && last && S.line0 && S.path) {
      const dxg = wp.x - b.x, off = P => (b.y - (P.y + P.a * (b.x - P.x))) / Math.hypot(1, P.a);   // +: 길의 위쪽
      const band = Math.abs(off(S.line0)), hd = course(); S.legT = (S.legT || 0) + dt;
      let P = S.path, so = off(P), perp = Math.abs(so);
      if (P.re && band < 0.2 && dxg > 1.2) {
        P = S.path = S.line0; so = off(P); perp = Math.abs(so); S.gk = ''; S.gt = 2;
        say('gyeol', `처음 길로 돌아왔다! 다시 1칸에 <b>${rise(P.a)}</b>!`, null, true, 1);
      } else if (perp > 1.2 && dxg > 1.5 && S.legT > 5 && !(c.reef && c.reef.some((p, i) => i < c.reef.length - 1 && distSeg(b.x, b.y, p, c.reef[i + 1]) < 0.7))) {   // 바위 바로 옆에서는 새로 깔지 않는다
        let a = clamp(Math.round((wp.y - b.y) / dxg), -4, 4); if (!a) a = wp.y > b.y ? 1 : -1;
        const n = Math.max(1, Math.ceil(dxg));
        P = S.path = { x: wp.x - n, y: wp.y - a * n, a, n, re: true }; so = off(P); perp = Math.abs(so); S.gk = ''; S.gt = 2; S.relays++; Sound.bell(1, 0.4);
        say('gyeol', `크게 벗어났다! 여기서는 1칸에 <b>${rise(a)}</b>! 계단을 새로 깔았다.`, null, true, 1);
      }
      const need = P.a, lineA = Math.atan(need), hyp = Math.hypot(1, need), back = perp > 0.3, near = c.lanes ? dxg <= 1.5 && perp > 0.22 : dxg <= 0.8 && perp > 0.35;
      const want = near ? Math.atan2(wp.y - b.y, dxg) : back ? lineA - clamp(so * 0.9, -0.7, 0.7) : lineA, L = '왼쪽으로 (←)', R = '오른쪽으로 (→)';
      const cs = Math.cos(hd), a = Math.tan(hd), dS = Math.abs(wrapA(hd - lineA)), dW = Math.abs(wrapA(hd - want));
      // 맞음: 계단 위에서 가는 방향이 6도 안 (한번 맞으면 9도까지 봐준다)
      const hit = !back && !near && cs > 0.05 && dS < (S.onSlope ? 0.19 : 0.105), okBack = (back || near) && dW < 0.17;
      S.need = need; S.off = P.re ? 1 : 0; S.onSlope = hit; S.dial = { a: lineA, tol: 0.105 };
      { const tt = ((b.x - P.x) + need * (b.y - P.y)) / (hyp * hyp) + 1.2 / hyp; S.back = back && !near ? { x: P.x + tt, y: P.y + need * tt } : null; }
      if (Sound.tune) Sound.tune(1 - clamp(dS / 0.6, 0, 1));
      // 별점 재료: 길 띠(0.5칸) 안에 있던 시간, 눈금이 맞았던 시간, 뱃머리를 휘두른 양 (다시 해도 이어서 잰다)
      if (remaining() > 0.6) { S.slT += dt; if (band <= 0.5) S.slOk += dt; if (hit) S.slHit += dt; if (S.thPrev != null) S.turn += Math.abs(wrapA(b.th - S.thPrev)); }
      S.thPrev = b.th;
      const lf = wrapA(want - hd) > 0, turn = lf ? L : R, goalW = rise(need);
      let text, kind;
      if (near) { kind = 'near' + okBack + lf; text = okBack ? '좋습니다. 그대로! 목표가 코앞입니다.' : `목표가 바로 <b>${wp.y > b.y ? '위' : '아래'}쪽</b>이다. ${turn} 돌려라.`; }
      else if (cs < 0.03 && !okBack) { kind = 'rev' + lf; text = `길과 다른 쪽이다. ${turn} 돌려라.`; }
      else if (back) { kind = 'back' + okBack + lf; text = okBack ? '좋다. 이대로 계단으로 돌아간다.' : dS < 0.12 ? `기울기는 맞다! 그런데 길 옆이다. ${turn} 돌아와라.` : `계단에서 벗어났다! ${turn} 돌아와라.`; }
      else if (hit) { kind = 'ok'; text = `1칸에 <b>${goalW}</b>. 좋습니다, 그대로!`; }
      else { kind = 'turn' + lf; text = `1칸에 <b>${goalW}</b>이 되게 ${turn}` + (a * need > 0 ? (Math.abs(a) > Math.abs(need) ? ` · 지금은 ${a > 0 ? '위' : '아래'}로 너무 많이 간다` : ` · 지금은 ${a > 0 ? '위' : '아래'}로 너무 조금 간다`) : ''); }
      // 안내는 아래 자막 한 곳에서만. 한번 뜬 말은 1.5초는 그대로 둔다
      S.gt = (S.gt || 0) + dt;
      tell(kind, text, dt);
    } else if (c.curve && S.path) curveStep(dt, t);
    else { if (!c.log) S.dial = null; S.back = null; }
    if (S.battle) { battleStep(dt, t); if (S.phase !== 'run') return; }
    // 진행 대사: 시간(t, 분) 또는 진행률(at)로 나온다
    const prog = 1 - remaining() / S.total;
    // 시간이 얼마 안 남았을 때의 짧은 재촉 (left: 남은 분)
    (c.run || []).forEach((l, i) => { if (l.left == null || left > l.left || S.said[i]) return; S.said[i] = 1; say(l.who, l.text, l.name, false, 2); });
    while (S.cue < (c.run || []).length) {
      const l = c.run[S.cue];
      if (l.left != null) { S.cue++; continue; }
      if (!(l.d != null ? S.dist >= l.d : l.t != null ? S.time >= l.t : prog >= l.at)) break;
      if (l.pace && Math.abs(S.time - l.pace) > 0.45) { S.cue++; continue; }   // 늦었으면 '1분에 2칸'이라고 우기지 않는다
      S.cue++; say(l.who, l.text.replace('{d}', String(Math.round(S.dist * 10) / 10)), l.name);
    }
  }
  // ---------- 해상 전투: 옆구리 대포로 까마귀호의 돛을 맞힌다 ----------
  function newBattle(c) { const D = c.duel; return { hp: D.hp, x: D.x, y: D.y, si: 0, slope: D.slopes[0], th: Math.atan(D.slopes[0]), cd: 0, rcd: 8, fx: [], balls: [], aim: null, shots: 0, taken: 0, tip: '', side: 1, sd: 1, par: 0, ready: false, known: false, askT: 2.4, inter: 0, warn: 0, pk: 0, dry: 0, miss: 0, gapK: 0, path: null, st2: null }; }
  // 화면 가운데 큰 글자 ("명중!")
  function bigText(s) { let el = $('hm-big'); if (!el) { el = document.createElement('div'); el.id = 'hm-big'; el.addEventListener('animationend', () => el.classList.remove('on')); $('puzzle').appendChild(el); } el.textContent = s; el.classList.remove('on'); if (!s) return; void el.offsetWidth; el.classList.add('on'); }
  // 결투의 한 단계: 까마귀호가 방향을 틀면, 그 뒤에 남은 계단을 보고 기울기를 읽어 고른다
  function duelAsk() {
    // 보기는 셋: 답과, 답에 가까운 다른 기울기 둘
    const B = S.battle, D = S.cfg.duel, again = !!B.two, opts = (B.two || [...new Set(D.slopes)].sort((p, q) => Math.abs(p - B.slope) - Math.abs(q - B.slope)).slice(0, 3)).sort((p, q) => p - q);
    B.two = null;
    B.st2 = { x: B.x, y: B.y, a: B.slope, n: 3, done: 0 };   // 까마귀호가 갈 길: 뱃머리 앞으로 붉은 계단 세 칸
    ask({ text: '까마귀호가 가는 <b>붉은 계단</b>을 읽어라! 오른쪽 <b>1칸</b>에 몇 칸?', opts: opts.map(rise), ok: opts.indexOf(B.slope), a: B.slope,
      tease: '로카 선장: "으하하! 틀렸다!" 오른쪽 1칸 가는 동안 몇 칸 오르내리나? 계단 하나만 세어 봐라.', reveal: `1칸에 <b>${rise(B.slope)}</b>이다! 겨우 따라잡았다!`,
      count: n => { if (B.st2) B.st2.done = Math.min(1, n); },
      done: miss => { const b = S.boat; B.miss += miss; B.known = true; B.dry = 0; B.shot = again; B.gapK = again ? 0.6 : 1; B.path = { x: b.x, y: b.y, a: B.slope, n: 4 }; S.gk = ''; S.gt = 2;
        say('gyeol', B.hp === D.hp ? `1칸에 <b>${rise(B.slope)}</b>! 똑같이 몰면 위쪽 <b>빛줄</b>이 찬다. 다 차면 쏜다!` : `1칸에 <b>${rise(B.slope)}</b>! 빛 계단을 따라 똑같이 몰아요!`, null, true, B.hp === D.hp ? 2 : 1); } }, { x: B.x + 1.5, y: B.y + 1.5 * B.slope });
  }
  // 한 단계가 끝나면 바다를 통째로 옮겨 놓는다 (오래 싸워도 지도 끝에 닿지 않게). 명중 섬광 속에서 일어난다
  function blindStart() {
    const B = S.battle; B.known = true; B.blind = true; B.dry = 0; B.shot = false; B.gapK = 1; B.path = null; B.st2 = { x: B.x, y: B.y, a: B.slope, n: 3, done: 0 }; S.gk = ''; S.gt = 2; S.msgHold = 0;
    S.peek = 1.5; S.peekCd = 4;
    say('gyeol', '마지막이다! 보기는 없다. 저 <b>붉은 계단</b>을 눈에 담아라! (<kbd data-key="peek"></kbd> 다시 내려다보기)', null, false, 2);
  }
  // 내려다보기: 결투 중 Tab / Q (패드 Y, 화면 버튼)로 1초 동안 위에서 붉은 계단을 다시 본다. 4초에 한 번
  function peek(sec) { const GB = S && (S.cfg.gates || S.cfg.bars || S.cfg.shades); if (S && S.phase === 'run' && GB && GB[S.gi || 0] && !S.quiz && !(S.peekCd > 0)) { S.survey = 3; S.peekCd = 3; Sound.blip(640); return; }
    if (!S || S.phase !== 'run' || !S.battle || !S.battle.st2 || S.quiz || S.pend || S.peekCd > 0) return; S.peek = sec; S.peekCd = 4; Sound.blip(640); }
  function duelShift() {
    const B = S.battle, b = S.boat, dx = b.x > -1 ? -Math.round(b.x + 4) : 0, dy = Math.abs(b.y - 1) > 2 ? -Math.round(b.y - 1) : 0; if (!dx && !dy) return;
    b.x += dx; b.y += dy; B.x += dx; B.y += dy; S.trail = []; B.balls.forEach(q => { q.x0 += dx; q.x1 += dx; q.y0 += dy; q.y1 += dy; }); B.fx.forEach(q => { q.x += dx; q.y += dy; });
  }
  const TAUNT = ['으하하! 한 방쯤이야! 이번엔 못 따라온다!', '제법이구나! 그럼 이 길은 어떠냐!', '끈질긴 녀석들! 돛 올려라!'];
  function battleStep(dt, t) {
    const B = S.battle, b = S.boat, c = S.cfg, D = c.duel, hd = course(), stage = D.hp - B.hp;
    B.th += clamp(wrapA(Math.atan(B.slope) - B.th), -1, 1) * 2.4 * dt;
    if (!B.known && !S.quiz && !S.pend) {
      if (B.inter > 0) { B.inter -= dt; if (B.inter <= 0) { B.si = (B.si + 1) % D.slopes.length; B.slope = D.slopes[B.si]; B.askT = 1.5; Sound.sfx('creak', 0.5, 0.9); say('dot', '까마귀호가 방향을 튼다!', null, true, 1); } }   // 도발하며 달아난 뒤 방향을 튼다
      else { B.askT -= dt; if (B.askT <= 0) { if (stage === 3 && !B.two) blindStart(); else duelAsk(); } }
    }
    // 과제는 하나: 까마귀호와 같은 기울기로 달리기. 못 맞히는 시간이 길어지면 허용 각을 6도 → 10도 → 14도로 넓힌다
    if (B.known) B.dry += dt;
    const dth = wrapA(B.th - hd), tol = (B.dry > 40 ? 14 : B.dry > 20 ? 10 : 6) * Math.PI / 180;
    const match = B.known && Math.cos(hd) > 0.05 && Math.abs(dth) < (B.match ? tol * 1.5 : tol); B.match = match;
    // 마지막 단계(보기 없음): 처음 맞출 때까지는 초록 구간도 숨긴다. 맞으면 드러나고 빛 계단이 깔린다
    if (B.blind) { if (!B.st2 || b.x > B.st2.x + 1.5) B.st2 = { x: B.x, y: B.y, a: B.slope, n: 3, done: 0 };
      if (match) { B.blind = false; B.path = { x: b.x, y: b.y, a: B.slope, n: 4 }; if (Sound.pick) Sound.pick(true); S.msgHold = 0; S.gk = ''; say('gyeol', `맞았다! 1칸에 <b>${rise(B.slope)}</b>! 그대로!`, null, true, 1); } }
    S.dial = B.known && !B.blind ? { a: B.th, tol } : null;
    // 옆 거리는 저절로 맞는다: 까마귀호는 우리 옆에 고무줄로 붙는다. 기울기가 다르면 사이가 벌어지고, 같으면 다가온다
    B.gapK += ((match ? 0 : !B.known ? 1 : Math.min(1, 0.25 + Math.abs(dth) / 0.6)) - B.gapK) * Math.min(1, dt * (match ? 0.42 : 1.2));
    if (b.y > YMAX - 2) B.sd = -1; else if (b.y < YMIN + 2) B.sd = 1;
    const lat = 0.95 + 0.85 * B.gapK, ahead = B.known ? 0 : 0.9 * B.gapK;
    const tx = b.x - Math.sin(B.th) * B.sd * lat + Math.cos(B.th) * ahead, ty = b.y + Math.cos(B.th) * B.sd * lat + Math.sin(B.th) * ahead;
    B.x += (tx - B.x) * Math.min(1, dt * 2.2); B.y += (ty - B.y) * Math.min(1, dt * 2.2);
    c.route[0].x = B.x; c.route[0].y = B.y;
    // 우리 앞의 빛 계단: 지나쳤거나 옆으로 벗어났으면 지금 자리에서 다시 깐다 (기울기는 그대로)
    if (B.path) { const Q = B.path, so = Math.abs(b.y - (Q.y + Q.a * (b.x - Q.x))) / Math.hypot(1, Q.a); if (so > 0.7 || b.x > Q.x + Q.n - 1.2 || b.x < Q.x - 0.5) B.path = { x: b.x, y: b.y, a: Q.a, n: 4 }; }
    B.cd -= dt;
    const rx = B.x - b.x, ry = B.y - b.y, side = wrapA(Math.atan2(ry, rx) - b.th), sg = side > 0 ? 1 : -1, beam = b.th + sg * Math.PI / 2;
    B.side = sg; B.aim = [b.x, b.y, b.x + Math.cos(beam) * 1.5, b.y + Math.sin(beam) * 1.5];
    // 맞춘 채 옆에 붙어서 버티면 빛줄이 찬다. 단계마다 더 오래 버텨야 한다 (1.5초 → 2초 → 2.5초)
    const close = B.gapK < 0.45, holdT = [1.5, 2, 2.5, 2.5][Math.min(3, stage)];
    const calm = B.shot && B.warn <= 0;   // 포격을 넘긴 뒤에야 버티기가 시작된다
    B.par = match && close && calm ? Math.min(1, B.par + dt / holdT) : Math.max(0, B.par - dt * (match || B.warn > 0 ? 0 : 0.9));
    // 둘째 단계부터: 빛줄이 반쯤 찼을 때 까마귀호의 물결이 뱃머리를 한 번 민다. 다시 맞춰야 한다
    // 셋째 단계: 버티는 도중 까마귀호가 기울기를 한 번 바꾼다. 다시 읽는다 (이번엔 보기 둘)
    if (stage === 2 && !B.kicked && B.par > 0.5) { B.kicked = true; const old = B.slope, nw = D.slopes.filter(v => v !== old).sort((p, q) => Math.abs(p - old) - Math.abs(q - old))[0];
      B.slope = nw; B.two = [old, nw]; B.known = false; B.path = null; B.st2 = null; B.par = 0; B.ready = false; B.askT = 1.3; Sound.sfx('creak', 0.5, 0.9); S.msgHold = 0; say('radio', '으하하! 속았지! 길을 또 바꿨다!', '로카 선장', false, 2); }
    if (stage === 1 && !B.kicked && B.par > 0.5 && B.par < 0.9) { B.kicked = true; b.th += (stage % 2 ? 1 : -1) * 0.24; S.spray = 1; S.shake = 0.6; Sound.sfx('creak', 0.5, 1.1); say('seojin', '까마귀호 물결에 밀렸다! 다시 맞춰라!', null, true, 1); }
    if (B.par >= 1 && !B.ready) { B.ready = true; if (Sound.ready) Sound.ready(); }
    if (B.ready && B.par < 0.6) B.ready = false;
    B.lined = B.ready;
    if (Sound.tune) Sound.tune(B.known && Math.cos(hd) > 0.05 ? 1 - clamp(Math.abs(dth) / 0.6, 0, 1) : 0);
    if (Sound.charge) { const lv = B.par > 0.02 && !B.ready ? B.par : -1; if (lv >= 0 || B.chg) Sound.charge(lv); B.chg = lv >= 0; }
    if (B.known && !S.quiz) {
      const lf = dth > 0;
      if (B.ready && S.gk !== 'ok2' && performance.now() > (S.minHold || 0)) S.msgHold = 0;   // "쏴라!"가 뜨면 앞의 말을 바로 밀어낸다
      if (B.blind && !match) tell('blind', '보기는 없다! <b>붉은 계단</b>을 보고 눈금으로 직접 맞춰라!', dt);
      else if (B.ready) tell('ok2', '빛줄이 다 찼다! 지금이다! <kbd data-key="fire"></kbd> 쏴라!', dt);
      else if (B.cd > 0 || B.balls.length) { /* 쏜 직후에는 말을 바꾸지 않는다 */ }
      else if (match) tell('ok', close ? '좋다! 그대로 버텨라! 빛줄이 찬다.' : '좋다! 같은 기울기다. 나란히 달린다! 그대로 버텨라!', dt);
      else tell('turn' + lf, `1칸에 <b>${rise(B.slope)}</b>이 되게 ${lf ? '왼쪽으로 (←)' : '오른쪽으로 (→)'}`, dt);
    }
    const smoke = (x, y, th, sd) => B.fx.push({ type: 'smoke', side: sd, x: x + Math.cos(th + sd * Math.PI / 2) * 0.12, y: y + Math.sin(th + sd * Math.PI / 2) * 0.12, age: 0 });
    if (S.fire) { S.fire = false; if (B.cd <= 0 && !S.quiz && B.known) { B.shots++; S.shake = 1; smoke(b.x, b.y, b.th, sg);
      if (B.ready) {   // 일제 사격: 세 발이 잇달아 나간다
        B.cd = 1.5; B.ready = false; B.par = 0; (Sound.broadside || Sound.cannon)(1); Pad.rumble('fire');
        [0, -0.24, 0.24].forEach((k, i) => B.balls.push({ x0: b.x + Math.cos(b.th) * k, y0: b.y + Math.sin(b.th) * k, x1: B.x + Math.cos(B.th) * k, y1: B.y + Math.sin(B.th) * k, k: -i * 0.14, hit: true, foe: false, extra: i > 0 }));
      } else { B.cd = 0.9; Sound.cannon(0.8); Pad.rumble('shot'); B.balls.push({ x0: b.x, y0: b.y, x1: B.aim[2], y1: B.aim[3], k: 0, hit: false, foe: false, why: match ? 2 : 1 }); } } }
    // 단계마다 한 번, 버티기 직전에 까마귀호가 쏜다. 포탄이 오는 쪽이 화면에 뜨고, 1.2초 안에 반대쪽 방향키를 눌러야 피한다
    { const kd = Pad.dir || (keys.left ? 1 : 0) - (keys.right ? 1 : 0), fresh = kd && kd !== B.pk; B.pk = kd;
      if (B.warn > 0) { B.warn -= dt;
        if (fresh && B.res == null) { B.res = kd === B.need; if (B.res) { S.spray = 1; if (Sound.dodge) Sound.dodge(); else Sound.sfx('success', 0.4); Pad.rumble('dodge'); } B.warn = Math.min(B.warn, 0.25); dodgeUI(B.from, B.res ? 'ok' : 'no'); }
        if (B.warn <= 0) { const hit = !B.res; Sound.cannon(0.55, true); smoke(B.x, B.y, B.th, -sg); dodgeUI(0);
          B.balls.push({ x0: B.x, y0: B.y, x1: b.x + (hit ? 0 : Math.sin(b.th) * B.from * -0.6), y1: b.y + (hit ? 0 : Math.cos(b.th) * B.from * 0.6), k: 0, hit, foe: true }); } }
      else if (B.known && !B.shot && !S.quiz && !S.pend && ((match && B.gapK < 0.62) || B.dry > 12)) {
        B.shot = true; B.warn = 1.2; B.res = null; B.pk = kd; B.from = Math.cos(b.th) * (B.y - b.y) - Math.sin(b.th) * (B.x - b.x) >= 0 ? 1 : -1;   // 까마귀호가 정말 보이는 쪽에서 쏜다
        B.need = -B.from;   // from 1: 왼쪽에서 온다 → 오른쪽 키
        Sound.bell(3, 0.7); dodgeUI(B.from); S.msgHold = 0; say('seojin', `까마귀호가 <b>${B.from > 0 ? '왼쪽' : '오른쪽'}</b>에서 쏜다! <b>${B.from > 0 ? '오른쪽' : '왼쪽'}</b>으로 피해라! <kbd data-key="${B.from > 0 ? 'right' : 'left'}"></kbd>`, null, true, 2); } }    for (let i = B.balls.length - 1; i >= 0; i--) { const q = B.balls[i]; q.k += dt / 0.55; if (q.k < 1) continue;
      B.balls.splice(i, 1); B.fx.push({ type: q.hit ? 'hit' : 'splash', x: q.x1, y: q.y1, age: 0, foe: q.foe }); Sound.impact(q.hit); if (q.hit) Pad.rumble(q.foe ? 'hit' : 'boom');
      if (q.extra) continue;
      if (!q.hit) { if (q.foe) say('dot', '피했다! 물기둥만 맞았다!', null, true, 1); else if (q.why) say('gyeol', q.why === 1 ? '빗나갔다! 기울기가 달라 벌어진다!' : '아직이다! 빛줄이 다 찰 때까지 버텨라!', null, true, 1); continue; }
      if (q.foe) { B.taken++; S.minHold = performance.now() + 1700; S.time += 1 / 6; S.flash = 0.5; S.shake = 1.6; Sound.sfx('creak', 0.6, 1.15); say('seojin', '맞았다! 시계 +10초! 포탄이 오는 반대쪽 키로 피해라!', null, true, 2); }
      else { B.hp--; (B.won || (B.won = [])).push(B.slope); S.slow = 0.3; bigText('명중!'); if (B.hp > 0) Sound.sfx('success', 0.5); if (hooks.hit) hooks.hit(); if (B.hp <= 0) { say('dot', '명중! 까마귀호 돛이 내려간다!', null, true, 2); return finish('ok'); }
        // 다음 단계: 로카가 도발하며 앞으로 달아나고, 곧 방향을 튼다
        B.pairs = (B.pairs || 0) + 1; B.known = false; B.inter = 3; B.kicked = false; B.shot = false; dodgeUI(0); B.path = null; B.st2 = null; B.par = 0; B.ready = false; B.dry = 0; B.warn = 0; S.flash = 0.6; S.gk = ''; duelShift();
        say('radio', TAUNT[Math.min(stage, TAUNT.length - 1)], '로카 선장', false, 2); } }
    for (let i = B.fx.length - 1; i >= 0; i--) { B.fx[i].age += dt; if (B.fx[i].age > 1.6) B.fx.splice(i, 1); }
  }  // 포격 예고: 포탄이 오는 쪽 화면 가장자리에 큰 화살표, 눌러야 할 키
  function dodgeUI(from, res) {
    let el = $('hm-dodge'); if (!el) { el = document.createElement('div'); el.id = 'hm-dodge'; $('puzzle').appendChild(el); }
    if (!from) { el.className = ''; return; }
    el.innerHTML = from > 0 ? '<i>◀ 포탄!</i><b><kbd data-key="right"></kbd> 오른쪽으로!</b>' : '<b>왼쪽으로! <kbd data-key="left"></kbd></b><i>포탄! ▶</i>';
    el.className = 'on ' + (from > 0 ? 'l' : 'r') + (res ? ' ' + res : '');
  }
  function skipHint(on) {
    let el = $('hm-skip'); if (!el) { if (!on) return; el = document.createElement('div'); el.id = 'hm-skip'; el.innerHTML = '<kbd data-key="ok"></kbd> 넘기기'; $('puzzle').appendChild(el); }
    el.classList.toggle('on', !!on);
  }
  function battleFx() { const B = S.battle; return B.fx.concat(B.balls.map(q => ({ type: 'ball', hit: !!q.hit, foe: !!q.foe, x: q.x0 + (q.x1 - q.x0) * Math.max(0, q.k), y: q.y0 + (q.y1 - q.y0) * Math.max(0, q.k), h: 0.1 + Math.sin(Math.PI * Math.max(0, q.k)) * 0.28 }))); }

  // 결과 지도: 곧은 길(초록 점선) 위에 내가 온 길(빨간 줄)을 겹친다
  function drawAfter() {
    const c = S.cfg; if (H3 && H3.drawAfter()) return;
    if (S.side) {   // 포격: 꼭대기 양쪽이 거울처럼 같다
      [...new Set(c.gun.rounds.map(r => r.test || r.D / 2))].forEach((p, i) => { const col = ['#0d7a63', '#b3261e', '#1f4f7a', '#8a5a10'][i % 4], X = d => sx(-5 + d); g.strokeStyle = col; g.lineWidth = 4; g.beginPath(); for (let k = 0; k <= 40; k++) { const d = 2 * p * k / 40; k ? g.lineTo(X(d), sy(arcH(p, d))) : g.moveTo(X(d), sy(0)); } g.stroke(); g.setLineDash([6, 6]); g.lineWidth = 2; g.beginPath(); g.moveTo(X(p), sy(0)); g.lineTo(X(p), sy(TOP)); g.stroke(); g.setLineDash([]); label(`꼭대기 ${p}칸 → 떨어진 곳 ${2 * p}칸`, X(p) + 40, sy(TOP + 0.75 + i * 0.6), '#fff3cf'); });
      return;
    }
    if (c.curve) { const P = { x: c.curve.x, q: c.curve.q }; g.save(); g.setLineDash([9, 7]); g.strokeStyle = 'rgba(13,122,99,0.95)'; g.lineWidth = 4; g.beginPath(); for (let i = 0; i <= 60; i++) { const u = c.curve.n * i / 60; i ? g.lineTo(sx(P.x + u), sy(curveY(P, u))) : g.moveTo(sx(P.x + u), sy(curveY(P, u))); } g.stroke(); g.restore(); stairs(P.x, curveY(P, 0), 2 * P.q.a * (P.x - P.q.p), c.curve.n, P.q.a);
      if (S.trail.length > 1) { g.strokeStyle = 'rgba(190,40,25,0.9)'; g.lineWidth = 3; g.beginPath(); S.trail.forEach((q, i) => i ? g.lineTo(sx(q[0]), sy(q[1])) : g.moveTo(sx(q[0]), sy(q[1]))); g.stroke(); }
      label('초록: 휘어진 길과 계단 · 빨간 줄: 내가 온 길', 180, 9, '#fff3cf'); return; }
    if (c.duel) {
      // 결투: 두 배가 나란히 달린 길을 단계마다 한 쌍씩. 기울기가 같으면 두 길은 나란하다
      const won = S.battle && S.battle.won && S.battle.won.length ? S.battle.won : c.duel.slopes;
      won.forEach((a, i) => {
        const x0 = -5.4 + i * 13.2 / won.length, n = 2, y0 = a > 0 ? 0.5 : 0.5 - a * n, gap = 1.3, mx = sx(x0 + n / 2), by = sy(Math.min(y0, y0 + a * n)) + 14;
        [[0, '#0d7a63'], [gap, '#c8281e']].forEach(([o, col]) => { g.strokeStyle = col; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(sx(x0), sy(y0 + o)); g.lineTo(sx(x0 + n), sy(y0 + o + a * n)); g.stroke();
          g.lineWidth = 2; g.beginPath(); g.moveTo(sx(x0), sy(y0 + o)); g.lineTo(sx(x0 + 1), sy(y0 + o)); g.lineTo(sx(x0 + 1), sy(y0 + o + a)); g.stroke(); });
        g.font = '700 18px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'top'; const ly = sy(-0.45), w = 132;
        g.fillStyle = 'rgba(40,22,8,0.85)'; g.fillRect(mx - w / 2, ly, w, 52); g.fillStyle = '#fff3cf'; g.fillText('둘 다 1칸에', mx, ly + 5); g.fillStyle = '#ffd76a'; g.fillText(rise(a), mx, ly + 28);
      });
      g.font = '700 19px ' + FONT; g.textAlign = 'left'; g.textBaseline = 'top'; g.fillStyle = 'rgba(40,22,8,0.85)'; g.fillRect(sx(XMIN) + 6, sy(YMAX) + 6, 520, 30);
      g.fillStyle = '#9ff0d2'; g.fillText('초록: 우리 배', sx(XMIN) + 16, sy(YMAX) + 11); g.fillStyle = '#ffb0a6'; g.fillText('빨강: 까마귀호', sx(XMIN) + 140, sy(YMAX) + 11); g.fillStyle = '#fff3cf'; g.fillText('· 기울기가 같으면 나란하다', sx(XMIN) + 268, sy(YMAX) + 11);
      return;
    }
    { const pts = [c.start].concat(c.ideal || [], c.eng >= 5 && c.ideal ? [] : c.route.map(r => [r.x, r.y])); if (S.bend) pts.splice(pts.length - 1, 0, S.bend);   // 중간에 길이 바뀌었으면 꺾인 자리까지 그린다
      for (let i = 1; i < pts.length; i++) dashed(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], 'rgba(13,122,99,0.95)', 3); }
    if (S.trail.length > 1) { g.strokeStyle = c.lanes ? '#e07b00' : 'rgba(190,40,25,0.9)'; g.lineWidth = c.lanes ? 4 : 3; g.lineJoin = 'round'; g.beginPath(); S.trail.forEach((q, i) => i ? g.lineTo(sx(q[0]), sy(q[1])) : g.moveTo(sx(q[0]), sy(q[1]))); g.stroke(); }
    if (c.lanes) return label('주황: 내가 온 길 · ' + (c.sneak ? '빨강: 순찰선 길. 사이가 늘 같다!' : '보라: 약초호 길'), 175, 9, '#fff3cf');
    label(S.bend ? '초록 점선: 가야 할 길 · 빨간 줄: 내가 온 길' : '초록 점선: 곧은 길 · 빨간 줄: 내가 온 길', 170, 9, '#fff3cf');   // 왼쪽 위 빈자리 (섬·바위와 안 겹치게)
  }
  // 길잡이 안내를 한 곳(아래 자막)에 띄운다. 한번 뜬 말은 1.5초는 두되, "맞음"이 되거나 풀릴 때는 바로 바꾼다
  function tell(kind, text, dt) {
    { const G = S.gust; if (G && G.state === 'blow' && !S.battle) { kind = 'gust' + G.dir; text = `바람이 민다! 키를 <b>${G.dir > 0 ? '오른쪽' : '왼쪽'}</b>으로 꺾으세요! <kbd data-key="${G.dir > 0 ? 'right' : 'left'}"></kbd>`; } }   // 돌풍 동안에는 이 말 하나만
    S.gt = (S.gt || 0) + dt; if (kind === S.gk) return;
    if (kind === 'ok' && S.cfg.lanes) { const n = performance.now(); if (n - (S.praiseAt || -1e9) < 30000) { S.gk = kind; S.gt = 0; return; } S.praiseAt = n; }   // 같은 칭찬을 되풀이하지 않는다
    const ok = k => k === 'ok' || k === 'ok2';
    if ((S.gt > 1.5 || ok(kind) || ok(S.gk) || kind.startsWith('gust')) && guide(text, true)) { S.gk = kind; S.gt = 0; }
  }
  // 실패: 화면 가운데에서 큰 시계 바늘이 거꾸로 감긴다
  function rewindFx(n) {
    let el = $('hm-rew'); if (!el) { el = document.createElement('div'); el.id = 'hm-rew'; el.addEventListener('animationend', e => { if (e.target === el) el.classList.remove('on'); }); $('puzzle').appendChild(el); }
    let ticks = ''; for (let i = 0; i < 12; i++) ticks += `<path d="M60 12V${i % 3 ? 17 : 22}" transform="rotate(${i * 30} 60 60)"/>`;
    el.innerHTML = `<svg width="170" height="170" viewBox="0 0 120 120"><circle cx="60" cy="60" r="54" fill="#f6e7bd" stroke="#4a2c12" stroke-width="6"/><g stroke="#4a2c12" stroke-width="3" stroke-linecap="round">${ticks}</g><path class="h1" d="M60 60V22" stroke="#8a1c12" stroke-width="5" stroke-linecap="round"/><path class="h2" d="M60 60V34" stroke="#2b180a" stroke-width="6" stroke-linecap="round"/><circle cx="60" cy="60" r="5" fill="#2b180a"/></svg><b>시계를 되감는다</b><span>출발 때로 돌아가 <i>+${n * 2}분</i></span>`;
    el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); if (Sound.rewind) Sound.rewind(); else Sound.sfx('dial', 0.7);
  }  let bumpSeq = 0;
  function slam(storm) { Sound.slam(storm); }
  function remaining() {
    const c = S.cfg, b = S.boat; let d = Math.hypot(b.x - c.route[S.wp].x, b.y - c.route[S.wp].y);
    for (let i = S.wp; i < c.route.length - 1; i++) d += Math.hypot(c.route[i + 1].x - c.route[i].x, c.route[i + 1].y - c.route[i].y);
    return d;
  }
  // ---------- 가로 띠 나침반: 화면 가운데 위, 가는 방향이 좌우로 흐른다 ----------
  let cmp = null;
  function compass(running) {
    if (!cmp) { const el = document.createElement('canvas'); el.id = 'compass'; el.width = 920; el.height = 112; el.style.cssText = 'display:none;position:absolute;left:50%;top:10px;width:460px;height:56px;transform:translateX(-50%);z-index:4;pointer-events:none'; $('puzzle').appendChild(el); cmp = el.getContext('2d'); }
    const g = cmp, W2 = 920, H2 = 112, cx = W2 / 2, b = S.boat, c = S.cfg, K = 380;   // K: 1라디안이 몇 픽셀인지
    const wrap = a => { while (a > Math.PI) a -= 6.2832; while (a < -Math.PI) a += 6.2832; return a; };
    g.clearRect(0, 0, W2, H2);
    const bg = g.createLinearGradient(0, 0, W2, 0); bg.addColorStop(0, 'rgba(30,16,6,0)'); bg.addColorStop(0.15, 'rgba(30,16,6,0.62)'); bg.addColorStop(0.85, 'rgba(30,16,6,0.62)'); bg.addColorStop(1, 'rgba(30,16,6,0)');
    g.fillStyle = bg; g.fillRect(0, 26, W2, 62);
    const fade = x => clamp(2.4 * (1 - Math.abs(x - cx) / (W2 * 0.47)), 0, 1);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let i = 0; i < 24; i++) {            // 15도마다 눈금
      const a = i * Math.PI / 12, x = cx - wrap(a - b.th) * K; if (x < 20 || x > W2 - 20) continue;
      const big = i % 6 === 0, mid = i % 3 === 0, al = fade(x);
      g.strokeStyle = `rgba(255,236,190,${al * (big ? 1 : 0.55)})`; g.lineWidth = big ? 4 : 2;
      g.beginPath(); g.moveTo(x, 88); g.lineTo(x, big ? 62 : mid ? 70 : 78); g.stroke();
      if (big) { g.font = '700 29px "Jua", "Noto Sans KR", sans-serif'; g.fillStyle = `rgba(255,243,207,${al})`; g.fillText((S.cfg.eng >= 7 ? ['옆 →', '↑ 위', '← 거꾸로', '↓ 아래'] : ['오른쪽 →', '↑ 위', '← 왼쪽', '↓ 아래'])[i / 6], x, 44); }
    }
    // 기울기 과제: 맞는 방향을 초록 구간으로 보여 준다
    if (S.dial && (running || S.phase === 'ready')) { const x0 = cx - wrap(S.dial.a + S.dial.tol - b.th) * K, x1 = cx - wrap(S.dial.a - S.dial.tol - b.th) * K;
      if (x1 > x0 && x0 > 10 && x1 < W2 - 10) { g.fillStyle = S.onSlope || (S.battle && S.battle.match) ? 'rgba(90,230,170,0.75)' : 'rgba(90,230,170,0.4)'; g.fillRect(x0, 58, x1 - x0, 30); g.strokeStyle = '#5fe0c0'; g.lineWidth = 3; g.strokeRect(x0, 58, x1 - x0, 30); } }
    const pin = (tx, ty, col, mark) => {      // 띠 위에 뜨는 목표 표시
      const d = wrap(Math.atan2(ty - b.y, tx - b.x) - b.th), x = clamp(cx - d * K, 46, W2 - 46), edge = Math.abs(d * K) > cx - 46;
      g.fillStyle = col; g.strokeStyle = '#2b180a'; g.lineWidth = 4;
      g.beginPath(); g.moveTo(x, 104); g.lineTo(x - 15, 80); g.lineTo(x, 58); g.lineTo(x + 15, 80); g.closePath(); g.stroke(); g.fill();
      if (edge) { g.font = '700 26px sans-serif'; g.fillText(d > 0 ? '◀' : '▶', x + (d > 0 ? -30 : 30), 82); }
      if (mark) { g.fillStyle = '#2b180a'; g.font = '700 20px sans-serif'; g.fillText(mark, x, 81); }
    };
    if (running || S.phase === 'ready') {
      if (S.back) pin(S.back.x, S.back.y, '#5fe0c0', '↑');   // 계단으로 돌아가는 쪽
      if (S.battle) pin(S.battle.x, S.battle.y, '#e2463c', '✕');
      else { const rv = rivalPos(); if (rv) pin(rv.x, rv.y, '#7a6a5a', ''); const w = c.route[S.wp || 0]; const gt = c.gates && c.gates[S.gi || 0]; if (gt) { if (S.gateHint) pin(gt.x, S.gateHint.c, '#5fe0c0', '★'); else pin(gt.x, 2.5, '#f2c14e', '?'); } else if (w && !(w.hidden && (c.fog || c.eng >= 5))) pin(w.x, w.y, '#f2c14e', '★'); }
    }
    g.fillStyle = '#fff3cf'; g.strokeStyle = '#2b180a'; g.lineWidth = 4;   // 가운데 바늘: 지금 뱃머리
    g.beginPath(); g.moveTo(cx, 23); g.lineTo(cx - 13, 3); g.lineTo(cx + 13, 3); g.closePath(); g.stroke(); g.fill();
  }

  function instruments(left, fuel) {
    const c = S.cfg, b = S.boat, B = S.battle;
    const last = S.wp === c.route.length - 1, curveLeg = !!c.curve && S.wp >= c.curve.from && !!S.path, slopeLeg = (last && c.slope != null && !B && !!S.path) || curveLeg, order = last && c.orderText;
    // 방향 눈금은 뱃머리 기준으로 바로 바뀐다. 기울기가 과제가 아닌 항해에서는 숨기고 나침반만 쓴다
    const ok = B ? !!B.match : slopeLeg && !!S.onSlope;
    $('hm-time').textContent = clock(left); $('hm-time').classList.toggle('warn', left < 1);
    { const sp = c.eng === 7 ? (c.tug ? S.tug && S.tug.v || 0 : S.gs || 0) : b.v; $('hm-speed').textContent = c.tug ? '배 끄는 중' : c.eng === 7 ? '종 한 번에 ' + (Math.round(sp * MIN * 25) / 10) + '칸' : '1분에 ' + (Math.round(sp * MIN * 10) / 10) + '칸'; }
    $('hm-pos').textContent = `(${Math.round(b.x)}, ${Math.round(b.y)})`.replace(/-/g, '−');
    const showHead = slopeLeg || !!B;
    $('hm-head-l').style.display = $('hm-head').style.display = showHead ? '' : 'none';
    $('hm-head-l').textContent = B ? '우리 길 · 오른쪽 1칸에' : '방향 눈금 · 오른쪽 1칸에';
    // 허용 범위 안이면 흔들리는 숫자 대신 목표 숫자로 고정해 보여 준다
    $('hm-head').innerHTML = ok ? rise(B ? B.slope : S.path.a) : slopeWords(S.phase === 'run' ? course() : b.th, !!B); $('hm-head').classList.toggle('ok', ok);
    if (curveLeg) { const P = S.path, i = S.stepNo || 0; $('hm-head-l').textContent = `${i + 1}번째 계단 · 오른쪽 1칸에`; $('hm-head').textContent = rise(stepRise(P, i)); }
    const near = last && !B && remaining() < (c.curve ? 0.8 : 1.3);
    $('hm-order').innerHTML = near ? '다 왔다. 돛을 줄여 배를 댄다' : order && S.path ? `가야 할 길: <b>${rise(S.path.a)}</b>` + (S.path.re ? ' (새 길)' : '') + (ok ? ' · 맞음!' : '') : (c.route[S.wp].hint || '');
    if (curveLeg && !near) { const P = S.path, i = S.stepNo || 0; $('hm-order').innerHTML = i + 1 >= P.n ? '마지막 계단!' : `다음 계단: <b>${i + 1 < (P.show || P.n) ? rise(stepRise(P, i + 1)) : '?'}</b>`; }
    $('hm-order').parentNode.style.display = showHead || $('hm-order').innerHTML ? '' : 'none';
    $('hm-fuel').style.width = clamp(fuel / (S.fuel || c.fuel), 0, 1) * 100 + '%'; $('hm-fuel').classList.toggle('warn', fuel / (S.fuel || c.fuel) < 0.2);
    $('hm-left').textContent = remaining().toFixed(1) + '칸';
    $('hm-wheel').style.transform = `rotate(${-S.rudder * 110}deg)`;
    document.querySelectorAll('#hm-throttle button').forEach((el, i) => el.classList.toggle('on', i === S.throttle));
    if (B) { $('hm-order').innerHTML = `까마귀호 길: <b>${B.known && !B.blind ? rise(B.slope) : '?'}</b><br>돛 <b>${'●'.repeat(B.hp)}${'○'.repeat(c.duel.hp - B.hp)}</b><br>${B.ready ? '<kbd data-key="fire"></kbd> 쏴라!' : '맞추고 버텨라'}`; }
  }
  function buildPilotPanel() {
    $('pz-controls').innerHTML = `
      <div class="hm-top"><div class="hm-clock"><span>남은 시간</span><b id="hm-time">0:00</b></div>
        <div class="hm-cells"><div><span>빠르기</span><b id="hm-speed"></b></div><div><span>지금 자리</span><b id="hm-pos"></b></div><div><span>남은 칸</span><b id="hm-left"></b></div></div></div>
      <div class="hm-head"><span id="hm-head-l">방향 눈금</span><b id="hm-head"></b><i id="hm-order"></i></div>
      <div class="hm-fuel"><span>돛 버팀</span><div class="bar"><div id="hm-fuel"></div></div></div>
      <div class="hm-helm">
        <button class="hm-turn" data-k="left" title="왼쪽 (←)">◀</button>
        <div id="hm-wheel"><i></i><i></i><i></i></div>
        <button class="hm-turn" data-k="right" title="오른쪽 (→)">▶</button>
        <div id="hm-throttle"><button data-t="2">돛 활짝</button><button data-t="1">돛 반</button><button data-t="0">돛 접기</button></div>
      </div>
      <div class="tip"><kbd data-key="steer"></kbd> 방향 · <kbd data-key="sail"></kbd> 돛 펴기 · 줄이기</div>`;
    const tb = [...document.querySelectorAll('#hm-throttle button')];
    tb.reverse().forEach((el, i) => { el.onclick = () => { if (S && S.phase === 'run') { S.throttle = i; } }; });
    // 버튼 순서를 0,1,2로 다시 읽을 수 있게 DOM 순서를 정지→전속으로 바꾼다
    const box = $('hm-throttle'); tb.forEach(el => box.appendChild(el));
    document.querySelectorAll('.hm-turn').forEach(el => {
      const k = el.dataset.k, on = e => { e.preventDefault(); keys[k] = true; }, off = () => { keys[k] = false; };
      el.addEventListener('pointerdown', on); el.addEventListener('pointerup', off); el.addEventListener('pointerleave', off); el.addEventListener('pointercancel', off);
    });
  }
  let done = null;
  // 실패 한 번의 순 벌점은 2분: 실패로 쓴 시간 중 2분을 넘는 몫은 "갚을 시간"으로 쌓아, 다음 항해들의 기본 소요(travel)에서 깎는다
  // 시계: 성공하면 이번 항해에서 흐른 시간만큼, 실패하면 "출발 시각 + 2분 × 실패 횟수"로 되감는다
  function finish(result) {
    if (S.phase !== 'run') return; S.phase = 'end'; dodgeUI(0); S.auto = 0; { const we = $('hm-water'); if (we) we.className = ''; } if (Sound.tune) Sound.tune(-1); if (Sound.charge) Sound.charge(-1); quizOff();
    if (result === 'ok' && (S.cfg.duel || S.cfg.eng === 8 && S.cfg.twin || S.cfg.scene === 'rescue') && Sound.cheer) Sound.cheer(); keys.left = keys.right = false; S.throttle = 0; engineSet(0);
    const start = S.eBase + 2 * S.fails;
    if (result === 'ok') S.elapsed = start + S.time;
    else { S.fails++; S.rew = { from: start + S.time, to: S.eBase + 2 * S.fails, t: -0.5 }; S.elapsed = S.rew.to; setTimeout(() => { if (S) rewindFx(S.fails); }, 500); }
    const d = done; done = null; if (d) d(result);
  }
  async function pilot(c) {
    S.mode = 'pilot'; S.phase = 'ready'; S.draw = null;
    if (S.src) c.route = S.src.route.map(r => Object.assign({}, r)); S.twisted = false; S.queue = null;
    if (S.eBase == null) S.eBase = S.elapsed;   // 조타를 시작한 시각 (기본 소요 + 길잡이 시간)
    quizOff(); S.evDone = c.curve && S.evDone ? S.evDone : {}; S.gun = null; S.survey = 0; S.gateHint = null; S.gi = S.cp && S.cp.gi || 0; if (H3) H3.reset(c); if (c.gates) c.gates.forEach(q => { q.seen = false; }); S.cu = 0; S.bigI = -1; S.sharpSaid = false; S.drDone = null; S.autoReef = false; S.peek = 0; S.peekCd = 0; S.wind = null; S.dial = null; S.back = null; S.thPrev = null; S.bend = null;
    const r0 = c.route[0];
    S.boat = { x: c.start[0], y: c.start[1], th: (c.heading || 0) * Math.PI / 180, vh: (c.heading || 0) * Math.PI / 180, v: 0 };
    S.gust = { state: 'idle', t: 4, dir: 1 }; S.battle = c.duel ? newBattle(c) : null; S.legT = 0; S.cog = null; S.edgeT = 0; S.awayT = 0; S.dgPrev = null; S.need = c.slope; S.off = 0; S.onSlope = false; S.slow = 0; S.msgHold = 0; S.hold = 0; S.holdDir = 0; S.rt = null; S.cmd = null; S.fire = false; S.shake = 0;
    S.fast = false; S.sing = false; S.fullT = 0; S.spray = 0; S.lastSlope = 0; S.said = {}; S.gk = ''; S.gt = 0; S.gr = 0; S.gown = false;
    // 기울기 과제의 빛 계단: 마지막 구간의 시작점에서 목표까지
    { const n = c.route.length, pv = n > 1 ? c.route[n - 2] : { x: c.start[0], y: c.start[1] }; S.line0 = S.path = c.slope != null && !c.duel ? { x: pv.x, y: pv.y, a: c.slope, n: Math.round(c.route[n - 1].x - pv.x) } : null; S.gt = 2; if (c.curve) { const q = c.curve, old = S.shown; S.path = { x: q.x, n: q.n, q: q.q, show: old || q.show || q.n }; S.path.y = curveY(S.path, 0); } }
    S.ship = Ship.mods(); S.fuel = c.fuel * S.ship.fuel; S.brown = 0; S.mate = S.ship.crew.length && !c.free ? S.ship.crew[Math.floor(Math.random() * S.ship.crew.length)] : null; if (S.mate && c.hush) S.mate = { name: S.mate.name, run: '…쉿. 숨소리도 줄였다.' };
    S.wp = 0; S.dist = 0; S.time = 0; S.trail = []; S.cue = 0; S.rudder = 0; S.throttle = 0; S.ui = 1; S.flash = 0; S.tick = -1;
    S.limit = c.limit; S.total = 1; S.total = remaining();
    S.line = r0.line ? [c.start[0], c.start[1], r0.x, r0.y] : null; S.rx = null;
    if (S.cp) {
      const nx = c.route[S.cp.wp], th = Math.atan2(nx.y - S.cp.y, nx.x - S.cp.x);   // 다시 출발할 때는 길 방향 그대로
      if (c.curve) S.cu = clamp(S.cp.x - c.curve.x, 0, c.curve.n);
      S.boat = { x: S.cp.x, y: S.cp.y, th, vh: th, v: 0 }; S.wp = S.cp.wp; S.trail = (S.cp.trail || []).slice();
      S.cp.time = Math.max(0, Math.min(S.cp.time, S.limit - remaining() / 2 * 1.3));   // 남은 길 전체를 갈 시간은 늘 준다
      S.drDone = {}; (c.drift || []).forEach((d, i) => { if (S.cp.time >= d.t) S.drDone[i] = 1; }); S.time = S.cp.time;
      S.cp.dist = Math.max(0, Math.min(S.cp.dist, S.fuel - remaining() * 1.5)); S.dist = S.cp.dist;   // 돛 버팀도 남은 길만큼은 늘 준다
      const pg = 1 - remaining() / S.total; S.cue = 0; while (S.cue < (c.run || []).length && (c.run[S.cue].d != null ? c.run[S.cue].d <= S.dist : c.run[S.cue].t != null ? c.run[S.cue].t <= S.time : c.run[S.cue].at <= pg)) S.cue++;
      S.line = nx.line ? [S.cp.x, S.cp.y, nx.x, nx.y] : null;
    }
    S.t0 = S.time;
    c.marks = (c.pilotMarks || (S.src && S.src.marks) || []).slice();
    S.use3d = Sea3D.scene(c); $('puzzle').classList.toggle('pilot3d', S.use3d); $('puzzle').classList.remove('brief');
    buildPilotPanel(); instruments(S.limit - S.time, S.fuel - S.dist);
    if (S.retry) say('dot', `${S.cp ? S.cp.name + '에서' : '처음부터'} 다시 간다! 준비되면 출발!`, null, true);
    $('pz-mission').innerHTML = c.pilotMission || '';
    $('pz-step').textContent = (c.step || '') + ' · 키잡이 레드';
    $('puzzle').classList.toggle('free', !!c.free);
    if (!c.free) await waitButton('출발');
    if (!S) return 'quit';
    setButtons([]); audioOn(c.storm || 0); Sound.bell(2, 0.6); S.throttle = c.fullStart ? 2 : 1; if (c.fullStart) S.boat.v = SPEED[2]; S.phase = 'run';
    // 지난 항해에서 얻은 보물이 이번 항해의 도구가 된다
    if (c.tool && !S.fails) { let el = $('hm-tool'); if (!el) { el = document.createElement('div'); el.id = 'hm-tool'; el.addEventListener('animationend', () => el.classList.remove('on')); $('puzzle').appendChild(el); }
      el.innerHTML = `<b>${c.tool.name}</b> 사용!<span>${c.tool.text}</span>`; el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); if (Sound.treasure) Sound.treasure(); else Sound.sfx('unlock', 0.5);
      const hl = c.tool.el && document.querySelector(c.tool.el); if (hl) { hl.classList.add('lit'); setTimeout(() => hl.classList.remove('lit'), 3600); } }
    const r = await new Promise(res => { done = res; });
    return r;
  }

  // ---------- 2장: 휘어진 길 (c.curve) ----------
  // S.path에 q가 있으면 휘어진 길이다: y = a(x − p)² + k. 계단 한 칸의 높이가 칸마다 같은 만큼씩 달라진다
  const curveY = (P, u) => { const x = P.x + u - P.q.p; return P.q.a * x * x + P.q.k; };
  const stepRise = (P, i) => Math.round((curveY(P, i + 1) - curveY(P, i)) * 100) / 100;
  function curveStep(dt, t) {
    const c = S.cfg, b = S.boat, P = S.path, wp = c.route[S.wp], on = S.wp >= c.curve.from;
    if (!on) { S.dial = null; S.back = null; S.cu = 0; S.stepNo = 0; return; }
    // 길 위에서 배와 가장 가까운 점 (앞뒤로 조금씩만 찾는다: 산 모양 길의 반대쪽으로 건너뛰지 않게)
    let best = 9, u0 = S.cu || 0, u = u0; for (let q = Math.max(0, u0 - 0.35); q <= Math.min(P.n, u0 + 0.5); q += 0.02) { const d = Math.hypot(b.x - P.x - q, b.y - curveY(P, q)); if (d < best) { best = d; u = q; } }
    S.cu = u;
    const df = q => 2 * P.q.a * (P.x + q - P.q.p), ahead = (from, len) => { let q = from, l = 0; while (l < len && q < P.n) { l += 0.01 * Math.hypot(1, df(q)); q += 0.01; } return q; };
    const tu = ahead(u, 0.16 + b.v * 0.9), tx = P.x + tu, ty = curveY(P, tu), end = tu >= P.n - 0.02;
    const want = end ? Math.atan2(wp.y - b.y, wp.x - b.x) : Math.atan2(ty - b.y, tx - b.x), hd = course(), dS = Math.abs(wrapA(hd - want)), back = best > 0.42, last = S.wp === c.route.length - 1;
    const i = Math.min(P.n - 1, Math.floor(u + 0.08)), shown = P.show || P.n; S.stepNo = i;
    // 급하게 꺾이는 곳(꼭대기) 앞에서는 돛이 저절로 반으로 준다
    const nu = ahead(u, 0.55), kap = q => Math.abs(2 * P.q.a) / Math.pow(1 + df(q) * df(q), 1.5), sharp = Math.max(kap(u), kap(nu), kap((u + nu) / 2)) > 2.6;
    if (S.autoReef && !sharp) { S.autoReef = false; if (S.throttle === 1 && remaining() > 1.2) { S.throttle = 2; S.spray = 1; say('seojin', c.curve.free || '꺾었다! 돛 활짝!', null, false, 2); } }
    if (sharp && S.throttle > 1) { S.throttle = 1; S.autoReef = true; if (!S.sharpSaid) { S.sharpSaid = true; say('seojin', c.curve.sharp || '크게 꺾인다! 돛을 반만!', null, false, 2); } }
    if (c.curve.rough && i !== S.bigI) { S.bigI = i; const r = stepRise(P, i); bigText(num(Math.abs(r)) + '칸' + '!'.repeat(Math.min(3, i + 1))); S.spray = 1; S.shake = 0.4 + 0.4 * i; Sound.sfx('geyser', 0.5 + 0.2 * i); Pad.rumble('bump', 0.4 + 0.3 * i); }
    S.dial = { a: want, tol: 0.17 }; S.back = back ? { x: tx, y: ty } : null;
    const hit = !back && dS < (S.onSlope ? 0.3 : 0.17); S.onSlope = hit; S.need = stepRise(P, i);
    if (Sound.tune) Sound.tune(1 - clamp(dS / 0.6, 0, 1));
    const err = wrapA(b.th - want);
    if (remaining() > 0.6) { S.slT += dt; if (best <= 0.42) S.slOk += dt; if (hit) S.slHit += dt; if (S.thPrev != null) S.turn += Math.abs(wrapA(err - S.thPrev)) * 0.6; }
    S.thPrev = err;
    if (c.curve.rough && hit && b.v > SPEED[1]) { S.rough = (S.rough || 0) + dt; if (S.rough > 0.5) { S.rough = 0; Pad.rumble('gust', 0.25 + 0.3 * i); } }   // 뒤로 갈수록 물살이 거칠다
    const lf = wrapA(want - hd) > 0, frac = u - i, nxt = i + 1 < P.n && frac > 0.6;
    if (back) tell('back' + lf, `길에서 벗어났다! ${lf ? '왼쪽으로 (←)' : '오른쪽으로 (→)'} 돌아와라.`, dt);
    else if (nxt && i + 1 < shown) tell('nx' + i, `조금씩 계속 꺾어라! 다음 계단은 <b>${rise(stepRise(P, i + 1))}</b>.`, dt);
    else if (hit) tell('ok' + i, `이번 계단은 <b>${rise(stepRise(P, i))}</b>. 좋다, 길 따라 조금씩!`, dt);
    else tell('turn' + lf, `이번 계단은 <b>${rise(stepRise(P, i))}</b>. ${lf ? '왼쪽으로 (←)' : '오른쪽으로 (→)'}`, dt);
  }

  // ---------- 2장: 돌다리 (c.gates) ----------
  const archY = (o, y) => o.top - o.a * (y - o.c) * (y - o.c);
  function gateStep(dt, ox) {
    const c = S.cfg, b = S.boat; S.gi = S.gi || 0; const gt = c.gates[S.gi]; if (S.peekCd > 0 && S.survey > 0) S.peekCd = 3;
    if (!gt) return;
    if (!gt.seen && b.x > gt.x - 3.3) { gt.seen = true; S.survey = gt.ask ? 1e9 : 5; S.msgHold = 0; if (gt.say) say(gt.say.who, gt.say.text, gt.say.name, false, 2);
      if (gt.ask) ask(Object.assign({}, gt.ask, { done: () => { S.survey = 0.9; S.gateHint = gt.arches[gt.good]; if (gt.after) say(gt.after.who, gt.after.text, gt.after.name, false, 2); } })); }
    if (!(ox < gt.x - 0.28 && b.x >= gt.x - 0.28)) return;
    const o = gt.arches.find(q => Math.abs(b.y - q.c) < q.h + 0.25), good = o === gt.arches[gt.good];
    if (good && Math.abs(b.y - o.c) < o.h - 0.14) {   // 통과: 돌이 떨어지고 배가 흔들린다
      S.gi++; S.gateHint = null; S.shake = 1.1; S.spray = 1; S.flash = 0.25; Sound.impact(true); Pad.rumble('boom', 0.7); bigText('통과!'); S.fx3 = S.fx3 || []; [[0.35, 0.34, 0], [0.7, -0.4, -0.25], [0.15, -0.3, -0.5], [0.95, 0.25, -0.7]].forEach(q => S.fx3.push({ type: 'splash', x: b.x + q[0], y: b.y + q[1], age: q[2] }));
      S.cp = { wp: S.wp, time: S.time, dist: S.dist, x: gt.x + 0.7, y: b.y, trail: S.trail.slice(), name: '지나온 돌다리', gi: S.gi };
      say('dot', gt.pass || '빠져나왔다! 넓은 아치다!', null, false, 2); return; }
    b.x = gt.x - 1.15; b.v = 0; S.throttle = 1; S.shake = 1.6; S.flash = 0.5; S.spray = 1; S.time += 1 / 6; Sound.impact(true); Pad.rumble('crash');
    b.th = b.vh = 0; S.trail = S.trail.filter(p => p[0] < b.x + 0.05); S.msgHold = 0;
    if (!good) S.picks++; S.bumps = (S.bumps || 0) + 1;
    say('seojin', !o || good ? '쿵! 기둥에 부딪혔다! 아치 한가운데로! <i class="pen">시계 +10초</i>' : `끼었다! 1칸 옆에서 <b>${num(o.a)}칸</b>이나 낮아지는 아치는 좁다! 적게 낮아지는 쪽으로! <i class="pen">시계 +10초</i>`, null, true, 2);
  }
  // 아치마다: 꼭대기의 불빛, 1칸 옆 자리에서 아치까지 몇 칸 낮은지 재는 줄
  function gateOver() {
    const c = S.cfg, out = [], gt = c.gates[S.gi || 0]; if (!gt || S.phase !== 'run') return out;
    const x = gt.x - 0.3;
    gt.arches.forEach((o, i) => { const col = S.gateHint === o ? '#7dffd0' : '#ffd76a', cv2 = []; for (let k = -20; k <= 20; k++) { const y = o.c + o.h * k / 20; cv2.push([x, y, Math.max(0, archY(o, y))]); }
      if (gt.label || !(S.survey > 0)) out.push({ type: 'line', pts: cv2, color: col, w: 3, glow: true });
      const s = o.side || 1, y1 = o.c + s, d = Math.min(o.a, o.top);
      out.push({ type: 'line', pts: [[x, o.c, o.top], [x, y1, o.top]], color: '#fff3cf', w: 2.5, dash: [6, 6] }, { type: 'text', pts: [[x, o.c + s * 0.5, o.top]], text: S.survey > 0 ? '1칸 옆' : '', color: '#fff3cf', size: 19, dy: -10 }, { type: 'line', pts: [[x, y1, o.top], [x, y1, o.top - d]], color: '#ff8a5c', w: 4 });
      for (let k = 1; k <= d; k++) out.push({ type: 'dot', pts: [[x, y1, o.top - k]], color: '#ff8a5c', r: 5 });
      out.push({ type: 'dot', pts: [[x, o.c, o.top]], color: '#fff3a0', r: 7, glow: true });
      if (!(S.survey > 0)) out.push({ type: 'text', pts: [[x, o.c, 0.35]], text: gt.label ? num(o.a) + '칸' : '●'.repeat(o.a), color: col === '#7dffd0' ? col : '#ffb08a', size: gt.label ? 30 : 22 });
      if (gt.label) out.push({ type: 'text', pts: [[x, y1, o.top - d / 2]], text: `${num(o.a)}칸`, color: '#ffb08a', size: S.survey > 0 ? 40 : 24, dx: S.survey > 0 ? 44 : 26, dy: 12 }); });
    return out;
  }
  function gateView() { const gt = S.cfg.gates[S.gi || 0]; if (!gt || !(S.survey > 0)) return null; const lo = Math.min(...gt.arches.map(o => o.c - o.h)), hi = Math.max(...gt.arches.map(o => o.c + o.h)), m = (lo + hi) / 2; const pv = S.cfg.gates[(S.gi || 0) - 1], px = Math.max(gt.x - 3.95, pv ? pv.x + 0.65 : -99); return { p: [px, 2.35, -m], l: [gt.x, 1.75, -m], fov: gt.x - px < 3.5 ? 96 : 88, tau: 0.3 }; }   // 앞 다리 기둥 속에 카메라가 들어가지 않게

  // ---------- 2장: 포물선 포격 (c.gun) ----------
  // 배가 서서 바위 너머로 쏜다. 조준은 하나뿐: 꼭대기를 몇 칸 앞에 둘까. 올라간 만큼 내려오므로 꼭대기의 두 배 자리에 떨어진다
  const TOP = 4, arcH = (p, d) => TOP * (1 - (d - p) * (d - p) / (p * p));
  async function gunnery(c) {
    if (c.twin) return H3.twin(c);
    const K = c.gun, th = Math.PI / 2;
    S.boat = { x: K.at[0], y: K.at[1], th, vh: th, v: 0 }; S.throttle = 0; S.battle = null; S.dial = S.back = null; S.wp = 0; S.trail = [];
    const G = S.gun = { K, ri: 0, p: 1, D: K.rounds[0].D || 0, fx: [], ghosts: [], miss: 0, taken: 0, shots: 0, broken: 0, hp: K.foe ? K.rounds.length : 1, foeD: K.rounds[0].D || 0, idle: 0, state: 'wait', life: 3, waste: 0, dodge: 0, off: 0, deckT: 0, base: { x: K.at[0], y: K.at[1] } };
    c.marks = (c.gunMarks || []).slice(); S.use3d = Sea3D.scene(Object.assign({}, c, { route: [], gates: null, reef: null, noLight: true })); $('puzzle').classList.toggle('pilot3d', S.use3d); $('puzzle').classList.remove('brief');
    if (!S.use3d) { S.mode = 'control'; S.side = true; }
    $('puzzle').classList.add('gunning'); $('pz-controls').innerHTML = ''; $('pz-mission').innerHTML = K.mission; $('pz-step').textContent = (c.step || '') + ' · 포격';
    setButtons([]); G.cut = 3; S.phase = 'gun'; audioOn(c.storm || 0); if (!K.foe) Sound.bell(2, 0.6);
    for (G.ri = 0; G.ri < K.rounds.length; G.ri++) {
      const r = G.r = K.rounds[G.ri]; G.ghosts = []; G.state = 'wait'; G.miss1 = 0; G.incT = r.enemy ? 0.5 : 1e9; G.incR = 0; G.drT = 0; G.di = 0;
      if (r.D) { G.D = r.D; }
      if (r.say) { S.msgHold = 0; for (const l of [].concat(r.say)) { await read(l); if (!S) return; } }
      if (r.test) {   // 시험 사격: 내려앉는 자리는 물안개에 가린다
        G.p = r.test; G.state = 'wait'; await shoot(true); if (!S) return;
        await new Promise(res => ask(Object.assign({}, r.ask, { done: res }))); if (!S) return;
        if (c.recallLater && c.recall && !S.recSeen) { await recall(c.recall); if (!S) return; }
        G.ghosts = [{ p: r.test, full: true }]; if (r.after) { say(r.after.who, r.after.text, r.after.name, false, 2); await gsleep(2600); if (!S) return; }
        continue;
      }
      if (c.water && !K.foe) S.time = Math.min(S.time, S.limit - 2.5);   // 쏴 보기도 전에 물이 차지는 않는다
      G.p = r.p0 || 1; G.state = 'aim'; gunUI(); say('gyeol', r.tip || '꼭대기를 어디에 둘까? ◀ ▶ 로 옮기고 쏴라!', null, true, 1);
      await new Promise(res => { G.win = res; }); if (!S) return;
      await gsleep(1300); if (!S) return;
    }
    G.state = 'done'; gunUI(); await gsleep(500); $('puzzle').classList.remove('gunning'); const el = $('hm-gun'); if (el) el.className = '';
  }
  // 해전 앞의 말: 읽고 눌러서 넘긴다. 안 눌러도 글 길이만큼 넉넉히 기다렸다가 넘어간다
  async function read(l) {
    say(l.who, l.text, l.name, false, 2); const me = S, box = $('pz-msg'); await gsleep(900); if (S !== me || !S) return; let go = false; me.reading = () => { go = true; }; box.classList.add('more');
    const max = Math.max(3500, $('pz-msg-text').textContent.length * 190); let t = 0; while (!go && t < max && S === me && !me.over) { await sleep(50); if (!Pad.paused) t += 50; }
    me.reading = null; box.classList.remove('more'); if (go) Sound.sfx('page', 0.3);
  }
  const gsleep = async ms => { let t = 0; while (t < ms && S) { await sleep(50); if (!Pad.paused) t += 50; } };
  // 한 발: 카메라가 포탄을 따라간다. hide: 꼭대기를 지난 뒤 물안개에 가린다
  async function shoot(hide) {
    const G = S.gun, p = G.p, rk = G.K.rock; let end = 2 * p, stop = 'sea';
    if (rk) for (let d = 0.05; d < 2 * p; d += 0.03) if (Math.abs(d - rk.d) < rk.r && arcH(p, d) < rk.h * (1 - Math.abs(d - rk.d) / rk.r * 0.6)) { end = d; stop = 'rock'; break; }
    G.state = 'fly'; G.shots++; gunUI(); S.shake = 1; (Sound.broadside || Sound.cannon)(1); Pad.rumble('fire');
    G.fx.push({ type: 'smoke', side: -1, x: S.boat.x + 0.12, y: S.boat.y, age: 0 });
    G.ball = { d: 0, end: hide ? Math.min(end, 2 * p - 0.7) : end, p, trail: [] };
    await new Promise(res => { G.ball.res = res; }); if (!S) return;
    const x = S.boat.x + G.ball.d, win = !hide && stop === 'sea' && 2 * p === G.D; G.last = G.ball; G.ball = null;
    if (hide) { G.ghosts = [{ p, half: 3 }]; G.state = 'wait'; return; }
    G.fx.push({ type: win ? 'hit' : 'splash', x, y: S.boat.y, age: 0 }); Sound.impact(win || stop === 'rock'); S.shake = win ? 1.4 : 0.5;
    if (win) { Pad.rumble('hit'); S.flash = 0.5; S.slow = 0.3; G.hp--; if (!G.K.foe) G.broken++; G.ghosts = [{ p, full: true, ok: true }]; G.state = 'won'; bigText('명중!'); Sound.sfx('success', 0.5); say('dot', G.r.hit || `꼭대기 ${p}칸, 떨어진 곳 ${2 * p}칸! 딱 두 배다!`, null, true, 2); G.win(); return; }
    G.miss++; G.miss1++; G.ghosts = [{ p, full: true, end }]; G.state = 'aim'; Pad.rumble('no'); gunUI();
    say('gyeol', stop === 'rock' ? (p > rk.d ? '바위에 스쳤다! 꼭대기가 너무 멀어서 바위 위에서는 아직 낮았다. 더 가까이 두어라.' : '바위에 맞았다! 꼭대기가 너무 가깝다. 더 멀리 두어라.') : G.miss1 > 1 ? `꼭대기까지 앞으로 ${p}칸 갔다. 거기서 떨어질 때까지 또 ${p}칸. 합치면 <b>${2 * p}칸</b>! ${2 * p < G.D ? num(G.D - 2 * p) + '칸 모자란다' : num(2 * p - G.D) + '칸 지나쳤다'}.` : `꼭대기는 ${p}칸 앞이었다. 떨어진 곳은 몇 칸 앞인지 물 위 눈금을 봐라! ${G.K.name}까지는 <b>${G.D}칸</b>.`, null, true, 2);
  }
  function gunAim(d) { const G = S && S.gun; if (!G || S.phase !== 'gun') return; if (G.tw) return H3.aim(d); if (G.inc) { if (!G.inc.moved && !G.inc.stay && !G.inc.fly && performance.now() - G.inc.at > 450) { G.inc.moved = true; G.inc.t = Math.min(G.inc.t, 0.5); if (Sound.dodge) Sound.dodge(); S.spray = 1; Pad.rumble('dodge'); gunUI(); } return; } if (G.state !== 'aim') return; const n = clamp(G.p + d, 1, 5); if (n !== G.p) { G.p = n; Sound.sfx('dial', 0.5); gunUI(); } }
  function gunFire() { if (S && S.reading) return S.reading(); const G = S && S.gun; if (G && G.tw && S.phase === 'gun') return H3.fire(); if (G && G.inc && S.phase === 'gun') { const I = G.inc; if (!I.moved && !I.stay && !I.fly && performance.now() - I.at > 450) { I.stay = true; I.t = Math.min(I.t, 0.5); Sound.sfx('click', 0.6); gunUI(); } return; } if (G && S.phase === 'gun' && G.state === 'aim' && !G.inc && !S.quiz && performance.now() - (G.fireAt || 0) > 500) { G.fireAt = performance.now(); shoot(false); } }
  function gunUI() {
    let el = $('hm-gun'); if (!el) { el = document.createElement('div'); el.id = 'hm-gun'; $('puzzle').appendChild(el); }
    const G = S && S.gun; if (!G) { el.className = ''; return; }
    if (G.inc) { el.className = 'on inc' + (G.inc.moved ? ' mv' : ''); el.innerHTML = `<div class="t">${G.ri < 2 ? `꼭대기 <b>${G.inc.p}칸</b>! 두 배면 몇 칸? 우리 배는 <b>${G.D}칸</b>.` : '꼭대기를 읽어라! <b>우리 배까지 오나?</b>'}</div><div class="r">${G.inc.moved ? '<span>피한다!</span>' : G.inc.stay ? `<span>${G.inc.late ? '늦었다! 온다!' : '버틴다!'}</span>` : '<button data-g="mv"><kbd data-key="steer"></kbd> 피한다</button><button data-g="st"><kbd data-key="fire"></kbd> 버틴다</button>'}</div><em><i></i></em>`; const mv = el.querySelector('[data-g="mv"]'), st = el.querySelector('[data-g="st"]'); if (mv) mv.onclick = () => gunAim(1); if (st) st.onclick = gunFire; return; }
    el.className = G.state === 'aim' ? 'on' : '';
    if (G.state === 'aim') { el.innerHTML = `<div class="r"><button data-g="-">◀</button><span>포탄 꼭대기 <b>${G.p}칸</b> 앞</span><button data-g="+">▶</button><button class="f" data-g="f">쏴라! <kbd data-key="fire"></kbd></button></div>`;
      el.querySelectorAll('button').forEach(b => { b.onclick = () => b.dataset.g === 'f' ? gunFire() : gunAim(b.dataset.g === '+' ? 1 : -1); }); }
  }
  function gunStep(dt, rdt, t) {
    if (S.gun && S.gun.tw) return H3.twinStep(dt, rdt, t);
    const G = S.gun, K = G.K, d = dt / MIN * (K.tscale || 0.35); if (!G) return; S.time += d; S.elapsed += d;
    S.boat.v = 0; if (G.cut > 0) G.cut--;
    G.dodge += ((G.inc && G.inc.moved ? 1 : 0) - G.dodge) * Math.min(1, dt * (G.inc ? 7 : 1.2)); S.boat.y = G.base.y + 0.8 * G.dodge; G.deckT = Math.max(0, G.deckT - rdt); G.off += ((onDeck(G) ? 0.3 * G.foeD : 0) - G.off) * Math.min(1, dt * (G.cut > 0 ? 60 : 6));   // 피하면 배가 앞으로 쑥 나갔다가 돌아온다
    if (S.cfg.water && !K.foe && S.time >= S.limit && G.state === 'aim') { S.time = S.limit - 2.5; S.elapsed += 2; S.flash = 0.6; Sound.sfx('fail', 0.8); G.p = G.r.p0 || 1; G.ghosts = []; gunUI(); say('dot', '물이 턱까지 찼다! 어부들이 겨우 버틴다! 이 쇠사슬부터 다시! <i class="pen">시계 +2분</i>', null, true, 2); }
    G.foeD += clamp(G.D - G.foeD, -2.4 * dt, 2.4 * dt);
    for (let i = G.fx.length - 1; i >= 0; i--) { G.fx[i].age += dt; if (G.fx[i].age > 1.6) G.fx.splice(i, 1); }
    if (c_water()) waterGauge();
    if (G.ball) { const q = G.ball, v = 2 * q.p / (1.5 + 0.28 * q.p); q.d = Math.min(q.end, q.d + v * dt); q.trail.push(q.d); if (q.d >= q.end) { const f = q.res; q.res = null; if (f) f(); } return; }
    if (S.quiz) return;
    // 로카의 포격: 꼭대기만 보인다. 우리 배까지 오는지 읽고 피하거나 버틴다
    if (G.inc) { const I = G.inc; I.t -= rdt; const bar = document.querySelector('#hm-gun em i'); if (bar) bar.style.width = clamp(I.t / I.T, 0, 1) * 100 + '%';
      if (I.t <= 0 && !I.fly) { I.fly = 0.001; if (!I.moved && !I.stay) I.stay = I.late = true; gunUI(); G.cut = 3; Sound.cannon(0.6, true); G.fx.push({ type: 'smoke', side: 1, x: S.boat.x + G.foeD - 0.12, y: S.boat.y, age: 0 }); }
      if (I.fly) { I.fly += dt / 1.1; if (I.fly >= 1) { const reach = 2 * I.p === G.D, hit = reach && !I.moved, land = 2 * I.p, rk = K.rock && land === G.D - K.rock.d; G.inc = null; G.deckT = 1.1; G.incT = G.ri === K.rounds.length - 1 && G.incR < 2 ? 1.2 : 4.5; G.fx.push({ type: hit || rk ? 'hit' : 'splash', x: S.boat.x + G.D - land + (rk ? 0.4 : 0), y: S.boat.y, age: 0 }); Sound.impact(hit);
        if (hit) { G.taken++; G.life--; S.time += 1 / 6; S.elapsed += 1 / 6; S.flash = 0.5; S.shake = 1.6; Pad.rumble('boom'); say('seojin', `맞았다! 꼭대기 ${I.p}칸의 두 배는 ${2 * I.p}칸. 딱 우리 배다! <i class="pen">시계 +10초</i>`, null, true, 2);
          if (G.life <= 0) { G.life = 3; S.time += 2; S.elapsed += 2; G.D = G.r.D; G.di = 0; G.drT = 0; G.p = G.r.p0 || 1; G.ghosts = []; G.incR = 0; G.incT = 6; bigText('밀려났다!'); Sound.sfx('fail', 0.8); say('seojin', '세 번 맞았다! 배를 고치고 이 판부터 다시! <i class="pen">시계 +2분</i>', null, true, 2); } }
        else if (reach) { say('dot', `피했다! ${I.p}칸의 두 배, ${2 * I.p}칸! 읽었다!`, null, true, 2); S.spray = 1; }
        else if (I.moved) { G.waste++; S.time += 1 / 12; S.elapsed += 1 / 12; say('gyeol', `${land}칸이면 ${land > G.D ? '우리 머리 위로 넘어갑니다' : rk ? '바위에 맞습니다' : '우리 앞에 떨어집니다'}. 안 피해도 됐어요. <i class="pen">시계 +5초</i>`, null, true, 2); }
        else say('dot', land > G.D ? `${land}칸! 머리 위로 넘어갔다! 잘 버텼다!` : rk ? `${land}칸이면 바위다! 바위가 막아 줬다!` : `안 움직였다! ${land}칸, 물기둥만 솟았다!`, null, true, 2);
        gunUI(); } }
      return; }
    if (G.state !== 'aim') return;
    G.incT -= dt; if (G.incT <= 0) { const T = G.taken || G.ri < 2 ? 6 : 4.5, first = !G.incR++, reach = first && G.ri < 2 ? true : Math.random() < 0.55;   // 처음 배우는 판의 첫 발만 정해져 있다: 닿는다
      G.inc = { p: reach ? G.D / 2 : G.incR > 1 && Math.random() < 0.5 ? G.D / 2 + 1 : Math.max(1, G.D / 2 - 1), t: T, T, at: performance.now() }; Sound.bell(3, 0.7); Pad.rumble('warn'); gunUI(); say('seojin', '로카가 쏜다! 꼭대기를 읽어라!', null, true, 2); return; }
    if (G.r.drift) { G.drT += dt; if (G.drT > 6.5) { G.drT = 0; G.di = (G.di + 1) % G.r.drift.length; G.D = G.r.drift[G.di]; G.ghosts = []; Sound.sfx('creak', 0.5, 0.9); say('dot', `까마귀호가 움직인다! 이제 <b>${G.D}칸</b> 앞!`, null, true, 1); } }
  }
  const c_water = () => S && S.cfg.water;
  // 포격 장면의 빛 선: 물 위 칸 눈금, 겨눈 길, 꼭대기 깃대, 앞서 쏜 자국
  function gunOver() {
    if (S.gun && S.gun.tw) return H3.twinOver();
    const G = S.gun, b = S.boat, out = []; if (!G || S.phase !== 'gun') return out;
    if (onDeck(G)) { if (G.inc) { const { p, fly } = G.inc, D = G.D, q = []; for (let i = 0; i <= 28; i++) { const d = Math.min(1, fly) * 2 * p * i / 28; q.push([G.base.x + D - d, G.base.y, Math.max(0, arcH(p, d))]); } out.push({ type: 'line', pts: q, color: '#ff6a52', w: 5, glow: true }); } return out; }
    const at = (d, h) => [G.base.x + d, G.base.y, h], arc = (p, d0, d1) => { const q = []; for (let i = 0; i <= 28; i++) { const d = d0 + (d1 - d0) * i / 28; q.push(at(d, Math.max(0, arcH(p, d)))); } return q; };
    const N = G.r && G.r.test ? 7 : Math.max(4, Math.min(10, G.D + 1)); for (let i = 1; i <= N; i++) { const me = i === G.D; if (G.inc) { if (i <= G.D) out.push({ type: 'dot', pts: [at(G.D - i, 0.05)], color: '#ff8a5c', r: i === G.D ? 8 : 4 }, { type: 'text', pts: [at(G.D - i, 0.05)], text: i + '칸', color: '#ffb08a', size: i === G.D ? 22 : 16, dy: 26 }); continue; } out.push({ type: 'dot', pts: [at(i, 0.05)], color: me ? '#ff8a5c' : '#cfeeff', r: me ? 7 : 4 }, { type: 'text', pts: [at(i, 0.05)], text: i + '칸', color: me ? '#ffb08a' : '#cfeeff', size: me ? 22 : 16, dy: 26 }); }
    out.push({ type: 'line', pts: [at(0.2, 0.05), at(N, 0.05)], color: 'rgba(207,238,255,0.5)', w: 2 });
    G.ghosts.forEach(q => { out.push({ type: 'line', pts: arc(q.p, 0, q.half || q.end || 2 * q.p), color: q.ok ? '#7dffd0' : 'rgba(255,255,255,0.75)', w: q.ok ? 5 : 3, dash: q.ok ? null : [4, 8], glow: !!q.ok });
      if (q.half || (q.full && !q.end && !G.K.foe)) for (let i = 1; i <= (q.half || 2 * q.p); i++) { const h = arcH(q.p, i); out.push({ type: 'line', pts: [at(i, 0), at(i, h)], color: 'rgba(255,243,207,0.7)', w: 2 }, { type: 'dot', pts: [at(i, h)], color: '#ffd76a', r: 7, glow: true }); if (Number.isInteger(h)) out.push({ type: 'text', pts: [at(i, h)], text: h ? `높이 ${h}` : '바다', color: '#ffe9b0', size: 19, dy: -14 }); if (q.half) out.push({ type: 'text', pts: [at(i, 1.45)], text: `${i}칸 앞`, color: '#cfeeff', size: 22, dx: 44 }); }
      if (q.ok) out.push({ type: 'line', pts: [at(q.p, 0), at(q.p, TOP)], color: '#7dffd0', w: 2.5, dash: [7, 6] }, { type: 'text', pts: [at(q.p / 2, 0)], text: `${q.p}칸`, color: '#7dffd0', size: 24, dy: -12 }, { type: 'text', pts: [at(q.p * 1.5, 0)], text: `${q.p}칸`, color: '#7dffd0', size: 24, dy: -12 }); });
    const flag = (d, col, tx) => out.push({ type: 'line', pts: [at(d, 0), at(d, TOP)], color: col, w: 3, dash: [8, 7] }, { type: 'dot', pts: [at(d, TOP)], color: col, r: 9, glow: true }, { type: 'text', pts: [at(d, TOP)], text: tx, color: col, size: 21, dy: -18 });
    if (G.inc) { const p = G.inc.p, D = G.D; if (!G.inc.fly) { const q = []; for (let i = 0; i <= 20; i++) { const d = p * i / 20; q.push(at(D - d, arcH(p, d))); } out.push({ type: 'line', pts: q, color: '#ff6a52', w: 5, glow: true }); flag(D - p, '#ff8a72', G.ri < 2 ? `꼭대기 · 로카한테서 ${p}칸` : '꼭대기'); out.push({ type: 'text', pts: [at(D - p * 0.45, arcH(p, p * 0.45))], text: '◀', color: '#ff6a52', size: 30, dy: 10 }); }
      else { const dn = Math.min(1, G.inc.fly) * 2 * p, q = []; for (let i = 0; i <= 28; i++) { const d = dn * i / 28; q.push(at(D - d, Math.max(0, arcH(p, d)))); } out.push({ type: 'line', pts: q, color: '#ff6a52', w: 5, glow: true }, { type: 'dot', pts: [at(D - 2 * p, 0.05)], color: '#ff3b24', r: 11, glow: true }); } }
    else if (G.state === 'aim') { const s = G.r.show;
      if (s === 'ghost') for (let p = 1; p <= 4; p++) if (p !== G.p) out.push({ type: 'line', pts: arc(p, 0, 2 * p), color: 'rgba(255,215,106,0.3)', w: 2, dash: [5, 9] });
      if (s !== 'flag') out.push({ type: 'line', pts: arc(G.p, 0, s === 'half' ? G.p : 2 * G.p), color: '#ffd76a', w: 5, glow: true });
      flag(G.p, '#ffd76a', `꼭대기 · ${G.p}칸 앞`); }
    if (G.ball) { const q = G.ball; if (q.d > 0.05) out.push({ type: 'line', pts: arc(q.p, 0, q.d), color: '#fff3a0', w: 5, glow: true }); }
    return out;
  }
  function gunFx() { if (S.gun && S.gun.tw) return H3.fx(); const G = S.gun, b = G.base, l = G.fx.slice(); if (G.ball) l.push({ type: 'ball', hit: true, foe: false, x: b.x + G.ball.d, y: b.y, h: 0.1 + arcH(G.ball.p, G.ball.d) });
    if (G.inc && G.inc.fly) { const d = 2 * G.inc.p * Math.min(1, G.inc.fly); l.push({ type: 'ball', hit: false, foe: true, x: b.x + G.D - d, y: b.y, h: 0.1 + arcH(G.inc.p, d) }); } return l; }
  // 쏘기 전후와 로카 포탄이 날아올 때는 갑판에 서서 본다
  const onDeck = G => !!(G.inc && G.inc.fly) || G.deckT > 0 && !G.ball || (G.state === 'wait' && !G.ball && !S.quiz && !G.ghosts.length);
  function gunView() {
    if (S.gun && S.gun.tw) return H3.view();
    const G = S.gun, b = G.base, z = -b.y, D = Math.max(4, G.D || 4), q = G.ball;
    if (q && !S.quiz) { const h = arcH(q.p, q.d); return { p: [b.x + q.d - 1.9, h * 0.75 + 0.9, z + 2.6], l: [b.x + q.d + 0.4, h * 0.85 + 0.1, z], fov: 56, tau: 0.22 }; }
    // 쏘기 전후로는 갑판에 서서 바위 너머를 본다. 포탄 길을 재고 읽을 때만 옆에서 본다
    if (G.inc && G.inc.fly) { const d = 2 * G.inc.p * Math.min(1, G.inc.fly); G.look = [b.x + Math.max(1.3, D - d), Math.max(0.4, arcH(G.inc.p, d) * 0.7), z + 0.25]; }
    if (G.deckT > 0 || G.inc && G.inc.fly) return { deck: [-0.1, 0.27, -0.03], p: [b.x, 1, z], l: G.look || [b.x + D, 0.75, z], fov: 70, tau: 0.12, cut: G.cut > 0 };
    if (onDeck(G)) return { deck: [-0.1, 0.27, -0.03], p: [b.x, 1, z], l: [b.x + D, 0.75, z + D * 0.16], fov: 66, tau: 0.3, cut: G.cut > 0 };
    const m = Math.max(D, 2 * G.p * 0.8) * 0.5; return { p: [b.x + m - 1.0, 2.05, z + 6 + D * 0.3], l: [b.x + m, 1.75, z], fov: 54, tau: 0.45, cut: G.cut > 0 };
  }
  function endGun(c) { $('puzzle').classList.add('twin'); const b = S.boat, q = c.gun.foe ? [b.x + S.gun.foeD, b.y] : c.endLook; return q ? { p: [q[0] - 0.85, 0.5, -(q[1] - 1.0)], l: [q[0], 0.3, -q[1]], fov: 50, tau: 0.6 } : null; }   // 포격이 끝난 뒤: 맞힌 배나 풀려난 배를 비춘다
  function waterGauge() { const c = S.cfg; let el = $('hm-water'); if (!el) { el = document.createElement('div'); el.id = 'hm-water'; $('puzzle').appendChild(el); } const nm = c.waterName || '동굴<br>물높이'; if (el.dataset.n !== nm) { el.dataset.n = nm; el.innerHTML = `<span>${nm}</span><em><i></i></em>`; }
    const k = clamp(S.time / S.limit, 0, 1); el.className = 'on' + (k > 0.7 ? ' hot' : ''); el.querySelector('i').style.height = Math.round(k * 100) + '%'; }

  // ---------- 2장: 길잡이 조작 셋 (growth: 다음 계단, arch: 아치 넓이, parabola: 꼭대기와 벌어진 정도) ----------
  function control2(k, h) {
    const { wrong, right, idle, addHelp, bind } = h, c = S.cfg;
    const curve = (f, x0, x1, col, w, dash) => { g.save(); g.beginPath(); g.rect(sx(XMIN), sy(YMAX), sx(XMAX) - sx(XMIN), sy(YMIN) - sy(YMAX)); g.clip(); g.strokeStyle = col; g.lineWidth = w; g.setLineDash(dash || []); g.beginPath(); for (let i = 0; i <= 80; i++) { const x = x0 + (x1 - x0) * i / 80; i ? g.lineTo(sx(x), sy(f(x))) : g.moveTo(sx(x), sy(f(x))); } g.stroke(); g.restore(); };
    const seg = (a, b, col, w, dash) => { g.save(); g.strokeStyle = col; g.lineWidth = w; g.setLineDash(dash || []); g.beginPath(); g.moveTo(sx(a[0]), sy(a[1])); g.lineTo(sx(b[0]), sy(b[1])); g.stroke(); g.restore(); };
    const big = (s, x, y, col) => { g.font = '700 21px ' + FONT; g.textAlign = 'left'; g.textBaseline = 'middle'; g.lineWidth = 5; g.lineJoin = 'round'; g.strokeStyle = 'rgba(255,243,207,0.95)'; g.strokeText(s, x, y); g.fillStyle = col; g.fillText(s, x, y); };
    if (k.type === 'growth') {
      let r = k.init, solved = 0; const [x0, y0] = k.from, st = k.steps;
      const ui = () => { $('pz-controls').innerHTML = dial('a', `${st.length + 1}번째 계단`, rise(r)) + `<div class="measure small">${st.map((v, i) => `<span>${i + 1}번째 <b>${num(v)}</b>칸</span>`).join('')}<span>${st.length + 1}번째 <b>?</b></span></div><div class="tip">계단이 점점 커진다. <b>몇 칸씩</b> 커지는지 봐라.</div>`; bind(d => { r = clamp(r + (d === 'a+' ? 1 : -1), 1, 8); ui(); }); };
      S.keyAdj = (dx, dy) => { if (dy) { r = clamp(r + dy, 1, 8); ui(); } };
      S.draw = () => { let x = x0, y = y0; st.concat([r]).forEach((v, i) => { const mine = i === st.length, col = mine ? '#b3261e' : '#0d7a63'; seg([x, y], [x + 1, y], col, 4, mine ? [8, 6] : null); seg([x + 1, y], [x + 1, y + v], col, 5, mine ? [8, 6] : null); x++; y += v; big(num(v) + '칸', sx(x) + 10, sy(y - v / 2), mine ? '#b3261e' : '#0a5a49'); g.fillStyle = col; g.beginPath(); g.arc(sx(x), sy(y), 6, 0, 6.3); g.fill(); });
        if (solved) { const s0 = st[0], dd = st[1] - st[0], kk = Math.min(1, (performance.now() - solved) / 1200) * (st.length + 1); curve(X => { const j = X - x0; return y0 + s0 * j + dd * j * (j - 1) / 2; }, x0, x0 + kk, '#1f4f7a', 6); } };   // 계단 모서리를 잇는 휜 길
      ui(); setButtons([{ label: '이만큼 커진다!', primary: true, fn: () => { if (idle()) return; const n = st.length, d0 = st[n - 1] - st[n - 2]; if (r === st[n - 1] + d0) { solved = performance.now(); say('dot', k.good, null, true); setButtons([{ label: '출항!', primary: true, fn: right }]); $('pz-controls').querySelectorAll('button').forEach(b => { b.disabled = true; }); S.keyAdj = null; return; }
        wrong(`${st.map(num).join(', ')}, ${num(r)}? 앞에서는 <b>${num(d0)}칸</b> 커졌는데, 이번엔 ${r === st[n - 1] ? '그대로다' : r > st[n - 1] ? num(r - st[n - 1]) + '칸 커졌다' : '작아졌다'}. 똑같이 커져야 한다.`); } }]);
      return true;
    }
    if (k.type === 'arch') {
      let a = k.init; S.side = true; const T = 4, f = x => T - a * x * x;
      const ui = () => { $('pz-controls').innerHTML = dial('a', '꼭대기에서 1칸 옆은', num(a) + '칸 낮다') + `<div class="tip">배가 지나가려면 양쪽 <b>말뚝</b>까지 아치가 벌어져야 한다. 숫자를 바꾸면 아치가 어떻게 변하나?</div>`; bind(d => { a = clamp(a + (d === 'a+' ? 1 : -1), 1, 4); ui(); }); };
      S.keyAdj = (dx, dy) => { const d = dy || dx; if (d) { a = clamp(a + d, 1, 4); ui(); } };
      S.draw = tt => { const hw = Math.sqrt(T / a), ok = a === k.ans; g.save(); g.beginPath(); g.moveTo(sx(-4), sy(5.6)); g.lineTo(sx(4), sy(5.6)); g.lineTo(sx(4), sy(0)); g.lineTo(sx(hw), sy(0)); for (let i = 0; i <= 40; i++) { const x = hw - 2 * hw * i / 40; g.lineTo(sx(x), sy(f(x))); } g.lineTo(sx(-4), sy(0)); g.closePath(); g.fillStyle = 'rgba(110,98,84,0.55)'; g.fill(); g.restore();
        curve(f, -hw, hw, '#1f4f7a', 5); [-2, 2].forEach(x => { seg([x, -0.3], [x, 0.9], '#5a2c06', 7); });
        seg([0, T], [1, T], '#5a2c06', 2.5, [6, 5]); seg([1, T], [1, T - Math.min(a, 4)], '#d4570b', 5); for (let i = 1; i <= Math.min(a, 4); i++) { g.fillStyle = '#d4570b'; g.beginPath(); g.arc(sx(1), sy(T - i), 5, 0, 6.3); g.fill(); } big(num(a) + '칸', sx(1) + 10, sy(T - Math.min(a, 4) / 2), '#a03c05'); g.fillStyle = '#d4860b'; g.beginPath(); g.arc(sx(0), sy(T), 8, 0, 6.3); g.fill(); label('꼭대기', sx(0), sy(T) - 32, '#ffe2a0'); drawMark({ kind: 'ship', x: 0, y: 0.25, ink: '#5a2c06' }, tt); };
      ui(); setButtons([{ label: '이 아치다!', primary: true, fn: () => { if (idle()) return; if (a === k.ans) { S.side = false; return right(); } wrong(`1칸 옆에서 ${num(a)}칸이나 낮아진다. 아치가 말뚝보다 좁다. ${a > 1 ? '덜 낮아지게 해 봐라.' : ''}`); } }]);
      return true;
    }
    if (k.type === 'parabola') {
      let p = k.init.p, a = k.init.a; const T = k.top, f = x => a * (x - p) * (x - p) + T[1], on = q => Math.abs(f(q[0]) - q[1]) < 0.01;
      const wd = () => a ? `1칸 옆에서 <b>${num(Math.abs(a))}칸 ${a < 0 ? '낮다' : '높다'}</b>` : '1칸 옆도 <b>그대로</b>';
      const eq = () => `<div class="hm-eq">꼭대기 <b>(${num(p)}, ${num(T[1])})</b>, ${wd()}</div>`;
      const ui = () => { $('pz-controls').innerHTML = dial('p', '꼭대기 자리', p ? (p < 0 ? '왼쪽 ' : '오른쪽 ') + Math.abs(p) : '가운데 0') + dial('a', '1칸 옆에서', a ? `${a < 0 ? '아래로' : '위로'} ${num(Math.abs(a))}칸` : '그대로') + eq() + '<div class="tip">두 손잡이로 길을 휜다. 금색 깃발 셋을 모두 지나야 한다. (←→ 꼭대기, ↑↓ 1칸 옆에서 낮아지는 칸)</div>';
        bind(d => { if (d[0] === 'p') p = clamp(p + (d === 'p+' ? 1 : -1), -4, 6); else a = clamp(a - (d === 'a+' ? 1 : -1), -4, 4); ui(); }); };   // ＋는 언제나 더 많이 낮아지는 쪽 (돌다리와 같다)
      S.keyAdj = (dx, dy) => { if (dx) p = clamp(p + dx, -4, 6); if (dy) a = clamp(a - dy, -4, 4); ui(); };
      let cnt = 0; S.draw = () => { curve(f, XMIN, XMAX, '#0d7a63', 5); seg([p, YMIN], [p, YMAX], 'rgba(212,134,11,0.5)', 3, [9, 8]); [-1, 1].forEach(s => { seg([p, T[1]], [p + s, T[1]], '#d4570b', 2.5, [6, 5]); if (a) seg([p + s, T[1]], [p + s, T[1] + a], '#d4570b', 5); });
        k.pts.forEach(q => goalFlag(sx(q[0]), sy(q[1]), on(q), 1, performance.now() / 1000));
        g.fillStyle = '#d4860b'; g.beginPath(); g.arc(sx(p), sy(T[1]), 8, 0, 6.3); g.fill(); label('꼭대기', sx(p), sy(T[1]) - 34, '#ffe2a0');
        if (cnt) for (let i = 1; i <= Math.min(cnt, 2); i++) { const y0 = f(p + i - 1), y1 = f(p + i); seg([p + i - 1, y0], [p + i, y0], '#1f4f7a', 4); seg([p + i, y0], [p + i, y1], '#1f4f7a', 6); big(num(Math.abs(y1 - y0)) + '칸', sx(p + i) + 12, sy((y0 + y1) / 2), '#1f4f7a'); } };
      // 맞춘 뒤 한 걸음 더: 2칸 옆은 2배가 아니라 4배 낮다
      const deeper = () => { S.keyAdj = null; const A = Math.abs(a), ans = A * 4, opts = [A * 2, A * 3, ans]; let busy = false, tried = 0; Sound.sfx('success', 0.6);
        $('pz-mission').innerHTML = `길이 맞았다! 꼭대기에서 1칸 옆은 ${A}칸 낮다. 그럼 <b>2칸 옆</b>(보물)은 꼭대기보다 몇 칸 낮은가.`;
        $('pz-controls').innerHTML = eq() + `<div class="measure small"><span>첫 칸에 ${A}칸. 다음 칸은 더 가파르다. 꼭대기부터 모두 몇 칸?</span></div><div class="hm-opts">${opts.map(v => `<button data-v="${v}">${num(v)}칸</button>`).join('')}</div>`; setButtons([]); say('dot', '2칸 옆이면 두 배일까? 지도에서 세어 봐라!', null, true);
        document.querySelectorAll('#pz-controls .hm-opts button').forEach(el => el.onclick = () => { if (busy) return; const v = +el.dataset.v; if (v !== ans && !tried) { tried = 1; el.disabled = true; cnt = 1; S.wrongs = (S.wrongs || 0) + 1; Sound.sfx('miss', 0.6); say('dot', `첫 칸에서 ${A}칸 내려갔다. 둘째 칸에서 내려간 칸도 세어서 <b>둘을 더해라</b>!`, null, true); return; } busy = true; if (v !== ans) return over(`첫 칸에서 내려간 칸과 둘째 칸에서 내려간 칸을 <b>더해라</b>.`, `첫 칸 ${A}칸, 다음 칸 ${A * 3}칸. 모두 <b>${ans}칸</b>이다.`); [1, 2].forEach(n => setTimeout(() => { if (!S) return; cnt = n; Sound.blip(500 + n * 120); }, n * 800));
          setTimeout(() => { if (!S) return; document.querySelectorAll('#pz-controls .hm-opts button').forEach(b => { if (+b.dataset.v === ans) b.classList.add('ans'); }); if (v !== ans) S.wrongs = (S.wrongs || 0) + 1; Sound.sfx(v === ans ? 'success' : 'miss', 0.6);
            say('dot', `${v === ans ? '맞다!' : '세어 보니'} 첫 칸 ${A}칸, 다음 칸 ${A * 3}칸. 모두 <b>${ans}칸</b>! 1칸 옆에서 ${A}칸이었으니 두 배가 아니라 <b>네 배</b>다!`, null, true); setButtons([{ label: '이 길로 간다!', primary: true, fn: right }]); }, 2500); }); };
      ui(); setButtons([{ label: '이 길이다!', primary: true, fn: () => { const bad = k.pts.filter(q => !on(q)); if (!bad.length) return deeper(); if (idle()) return;
        if (a > 0) wrong('길이 거꾸로 뒤집혔다! 꼭대기에서 내려가야 하니 <b>낮다</b> 쪽으로 돌려라.'); else if (p !== T[0]) wrong(`(0, 4)와 (2, 4)는 높이가 같다. 거울에 비친 짝이다. 그럼 <b>거울</b>은 어디에 서 있을까?`); else wrong(`꼭대기는 맞다! 이제 1칸 옆에서 낮아지는 칸을 바꿔라. ${Math.abs(a) < 2 ? '너무 넓다. 더 많이 낮아지게.' : '너무 좁다. 덜 낮아지게.'}`); } }]);
      return true;
    }
    return false;
  }

  // ---------- 관제 (화이트): 해도 위에서 직접 만져서 정한다 ----------
  function dial(id, labelText, valueText) {
    return `<div class="row"><span>${labelText}</span><div class="dial"><button class="dial-btn" data-d="${id}-">−</button><span class="dial-val" id="dv-${id}">${valueText}</span><button class="dial-btn" data-d="${id}+">＋</button></div></div>`;
  }
  function control(c) {
    const k = c.control;
    if (k.type === 'none') return Promise.resolve();
    S.mode = 'control'; S.phase = 'control'; S.draw = null; openedAt = performance.now() - 100;   // 열린 직후 0.25초만 입력을 막는다
    S.boat = { x: c.start[0], y: c.start[1], th: (c.heading || 0) * Math.PI / 180, v: 0 };
    $('pz-step').textContent = (c.step || '') + (c.eng === 5 ? ' · 길 부르는 레드' : ' · 길잡이 화이트');
    $('pz-mission').innerHTML = k.mission;
    return new Promise(res => {
      // 같은 오답을 또 내면 시간을 더 빼지 않는다. 오답 뒤 0.6초는 Enter를 받지 않는다 (연타 막기)
      let misses = 0, lastMsg = '', lastAt = 0, asked = '', stale = false, touched = false;
      const wrong = (msg, tell) => { if (S.over) return; const now = performance.now(), rep = msg === lastMsg && now - lastAt < 1500, qn = $('pz-mission').textContent; if (qn !== asked) { asked = qn; misses = 0; } lastMsg = msg; lastAt = now; stale = true; enterHold = performance.now() + 600; if (!rep) { S.wrongs = (S.wrongs || 0) + 1; misses++; } Sound.sfx('miss', 0.6); if (misses >= 2) return over(msg, tell || k.tell); say('dot', msg + ' <i class="pen">한 번 더 틀리면 게임오버!</i>', null, true); if (!rep) helpSoon(); };
      // 숫자를 고치면 지난 오답 말풍선을 지운다
      S.touch = () => { touched = true; if (stale) { stale = false; say('dot', k.type === 'channel' && S.stage2 ? k.prompt2 : k.prompt, null, true); } };
      const idle = () => { if (touched) return false; stale = true; enterHold = performance.now() + 600; say('dot', '아직 숫자를 안 바꿨다. ＋ − <kbd data-key="adjust"></kbd> 로 먼저 맞춰라.', null, true); return true; };
      const addHelp = hs => { let hi = 0; const mk = (lb, fn) => { const el = document.createElement('button'); el.className = 'btn ghost'; el.textContent = lb; el.onclick = fn; $('pz-buttons').prepend(el); };
        if (hs || helpSteps()) mk('차근차근', () => { const st = helpSteps(); if (st) return recall(st); if (!hs) return; if (S.hintSet && S.hintSet !== hs) { hs = S.hintSet; hi = 0; } say('dot', hs[Math.min(hi++, hs.length - 1)], null, true); });
        if (c.recall) mk('선장님 말씀', () => recall(c.recall)); };
      const right = () => { Sound.sfx('success', 0.7); S.pick = null; S.keyAdj = null; S.touch = null; cv.style.cursor = 'default'; $('pz-controls').innerHTML = ''; setButtons([]); res(); };
      const bind = fn => document.querySelectorAll('#pz-controls .dial-btn').forEach(el => el.onclick = () => { Sound.sfx('dial', 0.5); if (S.touch) S.touch(); fn(el.dataset.d); });

      if (control2(k, { wrong, right, idle, addHelp, bind }) || (H3 && H3.control(k, { wrong, right, idle, addHelp, bind }))) { /* 2장·3장 조작 */ }
      else if (k.type === 'plot') {
        // 자리를 하나씩 찍는다. k.next가 있으면 이어서 다음 자리를 찍는다 (좌표 읽기 두 번)
        let cur = k; const got = [];
        const ui = () => { $('pz-controls').innerHTML = `<div class="measure"><span>지도에 적힌 자리${k.next ? (cur === k ? ' (첫째)' : ' (둘째)') : ''}</span><b>${cur.call}</b></div><div class="tip">지도에서 그 자리를 누른다. 등대에서 몇 칸인지 같이 세어 준다.</div>`; };
        ui(); cv.style.cursor = 'crosshair'; S.hover = null;
        S.draw = tt => {
          got.forEach(q => drawMark({ kind: 'buoy', x: q.x, y: q.y, name: q.name + ' ' + q.call, color: '#c9f5e6' }, tt));
          if (S.hover) { const [hx, hy] = S.hover; g.strokeStyle = '#0d7a63'; g.lineWidth = 3; g.beginPath(); g.moveTo(sx(0), sy(0)); g.lineTo(sx(hx), sy(0)); g.lineTo(sx(hx), sy(hy)); g.stroke(); g.strokeStyle = 'rgba(150,40,25,0.9)'; g.lineWidth = 2; g.beginPath(); g.arc(sx(hx), sy(hy), 9, 0, 6.3); g.stroke(); label(`${!hx ? '옆으로' : hx < 0 ? '왼쪽' : '오른쪽'} ${Math.abs(hx)}칸, ${!hy ? '위아래' : hy < 0 ? '아래로' : '위로'} ${Math.abs(hy)}칸`, sx(hx), sy(hy) + (hy >= YMAX ? 14 : -34), '#c9f5e6'); } };
        S.pick = (x, y) => {
          if (x === cur.x && y === cur.y) {
            if (!cur.next) return right();
            got.push(cur); cur = cur.next; S.hintSet = cur.hints; Sound.sfx('success', 0.6); lastMsg = ''; stale = false; ui(); $('pz-mission').innerHTML = cur.mission; say('dot', cur.prompt, null, true); return;
          }
          let m = `거기는 ${coord(x, y)}다.`;
          if (x === cur.y && y === cur.x && x !== y) m += ' 순서가 바뀌었다. 앞 숫자가 옆, 뒤 숫자가 위다.';
          else if (x === -cur.x && y === cur.y) m += ' −는 왼쪽이다. 반대로 갔다.';
          else if (x === cur.x && y === -cur.y) m += ' 옆은 맞다. 위아래가 반대다.';
          else if (x === cur.x) m += ' 옆은 맞다. 위아래를 다시 세어라.';
          else if (y === cur.y) m += ' 위아래는 맞다. 옆을 다시 세어라.';
          else if ((c.marks || []).some(q => q.kind === 'island' && (q.map ? q.map[0] : q.x) === x && (q.map ? q.map[1] : q.y) === y)) m += ' 섬이라고 다 열쇠 섬이 아니다. 등대에서 칸을 세어라.';
          else m += ' 등대에서 옆으로 먼저, 그다음 위아래로 세어라.';
          wrong(m);
        };
      } else if (k.type === 'meet') {
        let t = 0;
        const gapAt = n => (k.b.x - k.b.v * n) - (k.a.x + k.a.v * n);
        const ui = () => {
          let rows = '';
          for (let n = 1; n <= t; n++) rows += `<div class="prop-r${n === t ? ' now' : ''}"><span>${n}분</span><span class="prop-bar">${'<i></i>'.repeat(n)}<b>${num(k.a.v * n)}칸</b></span><span>${gapAt(n) < 0 ? '지나침' : num(gapAt(n)) + '칸'}</span></div>`;
          $('pz-controls').innerHTML = dial('t', '몇 분 뒤', `${t}분`) + `<div class="prop"><div class="prop-h"><span>시간</span><span>우리 배가 간 칸 (1분에 ${k.a.v}칸씩)</span><span>사이</span></div>${rows}</div>`
            + `<div class="tip">${t ? `<b>${t}분</b>이면 ${k.a.v}칸씩 ${t}번 = <b>${num(k.a.v * t)}칸</b>.${t > 1 ? ' 1분 때와 견줘 봐라. 시간은 몇 배, 칸은 몇 배냐?' : ''}` : '＋를 눌러 1분씩 넘겨 본다. 막대가 자라는 것을 봐라.'}</div>`;
          bind(d => { t = clamp(t + (d === 't+' ? 1 : -1), 0, 5); ui(); });
        };
        S.keyAdj = dx => { if (dx) { t = clamp(t + dx, 0, 5); ui(); } };
        S.draw = tt => {
          dashed(k.a.x, k.a.y, k.b.x, k.b.y, 'rgba(90,55,20,0.4)', 1.5);
          const a = [k.a.x + k.a.v * t, k.a.y], b = [k.b.x - k.b.v * t, k.b.y];
          // 발자국: 1분마다 같은 칸 수만큼 늘어난다
          for (let n = 1; n <= t; n++) {
            g.lineWidth = 7; g.strokeStyle = n % 2 ? '#0d7a63' : '#35b392'; g.beginPath(); g.moveTo(sx(k.a.x + k.a.v * (n - 1)), sy(k.a.y)); g.lineTo(sx(k.a.x + k.a.v * n), sy(k.a.y)); g.stroke();
            g.strokeStyle = n % 2 ? '#1f4f7a' : '#5f9fd0'; g.beginPath(); g.moveTo(sx(k.b.x - k.b.v * (n - 1)), sy(k.b.y)); g.lineTo(sx(k.b.x - k.b.v * n), sy(k.b.y)); g.stroke();
            if (n < t) label(`${n}분 ${num(k.a.v * n)}칸`, sx(k.a.x + k.a.v * n), sy(k.a.y) - 32, '#c9f5e6');
          }
          if (t) drawMark({ kind: 'ship', x: a[0], y: a[1], name: `${t}분 뒤 블랙 포테이토호 · ${num(k.a.v * t)}칸`, color: '#ffc890' }, tt);
          drawMark({ kind: 'ship', x: b[0], y: b[1], name: '', color: '#9fd8ff', ink: '#1f4f7a' }, tt);
          label(`${t}분 뒤 실버호`, sx(b[0]), sy(b[1]) - 58, '#9fd8ff');
        };
        ui();
        setButtons([{ label: '이때 만난다!', primary: true, fn: () => {
          if (idle()) return;
          const gap = gapAt(t);
          if (Math.abs(gap) < 0.01) return right();
          wrong(gap > 0 ? `${t}분 뒤에도 아직 ${num(gap)}칸 떨어져 있다. 더 넘겨라.` : `${t}분 뒤면 이미 지나쳤다. 시간을 줄여라.`);
        } }]);
      } else if (k.type === 'course') {
        let a = k.init || 0;
        const [x0, y0] = c.start, tg = k.target, nx = tg.x - x0;
        const ui = () => {
          $('pz-controls').innerHTML = dial('a', '오른쪽으로 1칸 갈 때', rise(a)) +
            `<div class="measure small"><span>뗏목까지</span><span>오른쪽 <b>${num(nx)}</b>칸</span><span>${tg.y >= y0 ? '위로' : '아래로'} <b>${num(Math.abs(tg.y - y0))}</b>칸</span></div><div class="tip">계단 ${num(nx)}개가 뗏목에 닿게 맞춰라. 레드에게는 이 숫자 하나만 간다.</div>`;
          bind(d => { a = clamp(a + (d === 'a+' ? 1 : -1), -4, 4); ui(); });
        };
        S.keyAdj = (dx, dy) => { if (dy) { a = clamp(a + dy, -4, 4); ui(); } };
        S.draw = () => stairs(x0, y0, a, nx);
        ui();
        setButtons([{ label: '이 숫자로 간다!', primary: true, fn: () => {
          if (idle()) return;
          const d = y0 + a * nx - tg.y;
          if (Math.abs(d) < 0.01) return right();
          wrong(d > 0 ? `계단이 뗏목보다 ${num(d)}칸 위로 지나간다. 더 눕혀라.` : `계단이 뗏목보다 ${num(-d)}칸 아래로 지나간다. 더 가파르게.`);
        } }]);
      } else if (k.type === 'channel') {
        let a = k.init ? k.init.a : 0; const [p, q] = k.buoys, nx = q[0] - p[0];
        const stage2 = async () => {
          Sound.sfx('success', 0.6); S.keyAdj = null; setButtons([]); $('pz-controls').innerHTML = '';
          if (c.recall) await recall(c.recall);
          if (!S) return;
          // 일차함수를 손으로: "시작 높이"와 "1칸에 몇 칸" 두 손잡이로 선을 움직여 깃발 둘과 보물섬을 모두 지나게 한다
          $('pz-mission').innerHTML = k.mission2; S.stage2 = true;
          let h = k.init.b || 0; a = k.init.a2 != null ? k.init.a2 : a; const pts = [p, q, k.goal], on = t => Math.abs(a * t[0] + h - t[1]) < 0.01;
          const ui2 = () => {
            $('pz-controls').innerHTML = dial('b', '시작 높이', '높이 ' + num(h)) + dial('a', '오른쪽으로 1칸 갈 때', rise(a)) + words() + '<div class="tip">두 손잡이로 선을 움직여라. 깃발 둘과 보물섬을 모두 지나야 한다. (↑↓ 높이, ←→ 기울기)</div>';
            bind(d => { if (d[0] === 'b') h = clamp(h + (d === 'b+' ? 1 : -1), YMIN, YMAX); else a = clamp(a + (d === 'a+' ? 1 : -1), -4, 4); ui2(); });
          };
          S.keyAdj = (dx, dy) => { if (dy) h = clamp(h + dy, YMIN, YMAX); if (dx) a = clamp(a + dx, -4, 4); ui2(); };
          S.draw = () => {
            g.strokeStyle = 'rgba(212,134,11,0.45)'; g.lineWidth = 8; g.beginPath(); g.moveTo(sx(0), sy(YMIN)); g.lineTo(sx(0), sy(YMAX)); g.stroke();
            g.save(); g.beginPath(); g.rect(sx(XMIN), sy(YMAX), sx(XMAX) - sx(XMIN), sy(YMIN) - sy(YMAX)); g.clip();
            g.strokeStyle = '#0d7a63'; g.lineWidth = 5; g.beginPath(); g.moveTo(sx(XMIN), sy(a * XMIN + h)); g.lineTo(sx(XMAX), sy(a * XMAX + h)); g.stroke();
            g.strokeStyle = '#d4860b'; g.lineWidth = 3; g.beginPath(); g.moveTo(sx(0), sy(h)); g.lineTo(sx(1), sy(h)); g.lineTo(sx(1), sy(h + a)); g.stroke(); g.restore();
            pts.forEach(t => { g.strokeStyle = on(t) ? '#0d7a63' : 'rgba(190,40,25,0.9)'; g.lineWidth = 4; g.beginPath(); g.arc(sx(t[0]), sy(t[1]), 13, 0, 6.3); g.stroke(); });
            g.fillStyle = '#d4860b'; g.beginPath(); g.arc(sx(0), sy(h), 8, 0, 6.3); g.fill(); label('시작 높이 ' + num(h), sx(0) - 62, sy(h) - 9, '#ffe2a0');
          };
          // 식을 말로: 손잡이를 움직이면 바로 바뀐다. 맞춘 뒤에는 이 말이 "y = −2x + 6"으로 바뀐다
          const words = () => `<div class="hm-eq" id="hm-eq">높이 = <b>${num(h)}</b>에서 시작, 오른쪽 1칸 갈 때마다 <b>${a ? Math.abs(a) + '칸 ' + (a < 0 ? '내려감' : '올라감') : '그대로'}</b></div>`;
          const formula = () => {
            const f = `y = ${a === 1 ? '' : a === -1 ? '−' : String(a).replace('-', '−')}x ${h < 0 ? '−' : '+'} ${Math.abs(h)}`;
            $('pz-mission').innerHTML = '이 길을 <b>식 하나</b>로 적는다. 시작 높이와 1칸에 몇 칸, 두 수면 된다.';
            $('pz-controls').innerHTML = `<div class="measure"><span>뱃사람들은 이 길을 이렇게 적는다</span></div>` + words() + `<div class="tip">뒤의 수는 <b>시작 높이</b>(${num(h)}), x 앞의 수는 <b>오른쪽 1칸에 ${rise(a)}</b>이라는 뜻이다. ${a < 0 ? '−는 내려간다는 표시다. ' : ''}x는 옆으로 간 칸 수, y는 그때의 높이. ${num(a)}x는 ${num(a)} × x를 줄여 쓴 것이다.</div>`;
            const e2 = $('hm-eq'); e2.classList.add('out'); setTimeout(() => { e2.innerHTML = `<b class="f">${f}</b>`; e2.classList.remove('out'); e2.classList.add('in'); Sound.sfx('success', 0.6); }, 900);
            say('gyeol', `시작 높이 ${num(h)}, 1칸에 ${rise(a)}. 뱃사람들은 이 길을 이렇게 적습니다. <b>${f}</b>`, null, true);
            setButtons([]); setTimeout(() => { if (S) setButtons([{ label: '식에 넣어 보자', primary: true, fn: () => plug(f) }]); }, 1200);
          };
          // 식에 숫자 끼우기: x 자리에 4를 넣으면 y = −2 × 4 + 6 = −8 + 6 = −2. 해도의 그 자리가 바로 보물섬이다
          const plug = f => {
            setButtons([]);
            const X = k.goal ? k.goal[0] : 4, ans = a * X + h, A = String(a).replace('-', '−'), opts = [...new Set([ans, a * X, ans + 2 * Math.abs(a), h])].slice(0, 3).sort((u, v) => u - v), base = S.draw; let pin = false, busy = false, tried = false;
            S.draw = t => { base(t); if (!pin) return; g.font = '700 34px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffd76a'; g.strokeStyle = '#5a2c06'; g.lineWidth = 4; g.strokeText('★', sx(X), sy(ans)); g.fillText('★', sx(X), sy(ans)); label(`(${num(X)}, ${num(ans)}) 보물섬`, sx(X) + 6, sy(ans) + 20, '#ffd76a'); };
            const line = s => `<div class="hm-eq in"><b class="f">${s}</b></div>`, hOp = (h < 0 ? '− ' : '+ ') + Math.abs(h);
            $('pz-mission').innerHTML = `이제 식을 쓴다. <b>옆으로 ${X}칸</b>이면 높이는? x 자리에 ${X}를 끼워 넣는다.`;
            $('pz-controls').innerHTML = line(`y = ${A} × <i class="slot">x</i> ${hOp}`) + `<div class="measure small"><span>x 자리에 <b>${X}</b>를 넣으면 y는?</span><span>${num(h)}에서 ${Math.abs(a)}칸씩 ${X}번: <b>${Array.from({ length: X - 1 }, (_, i) => num(h + a * (i + 1))).join(', ')}, ?</b></span></div><div class="hm-opts">${opts.map(v => `<button data-v="${v}">${num(v)}</button>`).join('')}</div>`;
            say('dot', `x가 ${X}면? 식에 넣어 봐라!`, null, true);
            document.querySelectorAll('#pz-controls .hm-opts button').forEach(el => el.onclick = () => {
              if (busy) return; const v = +el.dataset.v; if (v !== ans && !tried) { tried = true; el.disabled = true; S.wrongs = (S.wrongs || 0) + 1; Sound.sfx('miss', 0.6); say('dot', `높이 ${num(h)}에서 ${Math.abs(a)}칸씩 ${X}번 ${a < 0 ? '내려' : '올라'}가라. ${Array.from({ length: X - 1 }, (_, i) => num(h + a * (i + 1))).join(', ')}, 그다음은?`, null, true); return; }   // 첫 오답에는 실마리만
              busy = true; if (v !== ans) return over(`높이 ${num(h)}에서 ${Math.abs(a)}칸씩 ${X}번 ${a < 0 ? '내려' : '올라'}간다. 하나씩 세어 봐라.`, `${A} × ${X} = ${num(a * X)}, 거기에 ${hOp}. 답은 <b>${num(ans)}</b>이다.`);
              const eq = document.querySelector('#pz-controls .hm-eq');
              const steps = [`y = ${A} × <i class="slot on">${X}</i> ${hOp}`, `y = <i class="slot on">${num(a * X)}</i> ${hOp}`, `y = <i class="slot on">${num(ans)}</i>`];
              steps.forEach((s, n) => setTimeout(() => { if (!S) return; eq.innerHTML = `<b class="f">${s}</b>`; Sound.blip(560 + n * 90); }, n * 900));
              setTimeout(() => { if (!S) return; pin = true; document.querySelectorAll('#pz-controls .hm-opts button').forEach(b2 => { if (+b2.dataset.v === ans) b2.classList.add('ans'); });
                if (v === ans) { Sound.sfx('success', 0.7); say('dot', `맞다! x가 ${X}면 y는 ${num(ans)}. (${X}, ${num(ans)}), 바로 보물섬이다!`, null, true); } else { S.wrongs = (S.wrongs || 0) + 1; Sound.sfx('miss', 0.6); say('dot', `${A} × ${X} = ${num(a * X)}, 거기에 ${hOp}. 답은 ${num(ans)}. (${X}, ${num(ans)})가 보물섬이다!`, null, true); }
                setButtons([{ label: '이 길로 간다!', primary: true, fn: () => { S.stage2 = false; right(); } }]); }, steps.length * 900 + 300);
            });
          };
          // 한 단계 더: 옆으로 3칸 가면 높이는? 선 위의 점이 한 칸씩 가며 높이를 보여 준다 (x를 넣으면 y가 나온다)
          const done2 = () => askX(3);
          const askX = X => {
            Sound.sfx('success', 0.7); S.keyAdj = null; const ans = a * X + h, opts = [...new Set([ans, ans - a, h, ans + 3])].slice(0, 3).sort((u, v) => u - v);
            let dot = -1, busy = false, tried = false; const base = S.draw;
            S.draw = t => { base(t); if (dot < 0) return;
              for (let i = 0; i <= Math.min(X, Math.floor(dot + 0.001)); i++) { g.fillStyle = '#8a1c12'; g.beginPath(); g.arc(sx(i), sy(a * i + h), 6, 0, 6.3); g.fill(); label('높이 ' + num(a * i + h), sx(i) + 44, sy(a * i + h) - 9, '#fff3cf'); }
              const d = Math.min(X, dot); g.fillStyle = '#ffd76a'; g.strokeStyle = '#8a1c12'; g.lineWidth = 3; g.beginPath(); g.arc(sx(d), sy(a * d + h), 10, 0, 6.3); g.fill(); g.stroke();
              if (pin) { g.font = '700 34px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffd76a'; g.strokeStyle = '#5a2c06'; g.lineWidth = 4; g.strokeText('★', sx(X), sy(ans)); g.fillText('★', sx(X), sy(ans)); label(`(${num(X)}, ${num(ans)}) 보물섬`, sx(X) + 6, sy(ans) + 20, '#ffd76a'); } };
            let pin = false;
            $('pz-mission').innerHTML = X === 3 ? '선이 맞았다! 이 선 위를 <b>옆으로 3칸</b> 가면 높이는 얼마가 되나.' : '한 번 더. <b>옆으로 4칸</b>이면 높이는? 이번엔 식에 바로 넣어 보자.';
            $('pz-controls').innerHTML = words() + `<div class="measure small"><span>시작 높이 ${num(h)}에서, 옆으로 <b>${X}칸</b> 가면 높이는?</span></div><div class="hm-opts">${opts.map(v => `<button data-v="${v}">높이 ${num(v)}</button>`).join('')}</div>`;
            setButtons([]); say('dot', `1칸 갈 때마다 ${rise(a)}. 그럼 ${X}칸 가면?`, null, true);
            document.querySelectorAll('#pz-controls .hm-opts button').forEach(el => el.onclick = () => {
              if (busy) return; const v = +el.dataset.v; if (v !== ans && !tried) { tried = true; el.disabled = true; S.wrongs = (S.wrongs || 0) + 1; Sound.sfx('miss', 0.6); say('dot', `높이 ${num(h)}에서 시작한다. 오른쪽 1칸마다 ${rise(a)}. 그걸 ${X}번 세어 봐라.`, null, true); return; }   // 첫 오답에는 실마리만
              busy = true; if (v !== ans) return over(`높이 ${num(h)}에서 시작한다. 오른쪽 1칸마다 ${rise(a)}. 그걸 ${X}번 세어 봐라.`, `높이 ${num(h)}에서 ${rise(a)}씩 ${X}번 가면 높이 <b>${num(ans)}</b>이다.`);
              el.classList.add('sel'); const t0 = Date.now(); let last = -1;
              const iv = setInterval(() => { if (!S) return clearInterval(iv); dot = (Date.now() - t0) / 600; const st = Math.min(X, Math.floor(dot)); if (st !== last) { last = st; Sound.blip(520 + st * 80); }
                if (dot < X + 0.6) return; clearInterval(iv); dot = X; const seq = Array.from({ length: X + 1 }, (_, i) => num(a * i + h)).join(' → ');
                if (X === 4 && k.goal && ans === k.goal[1]) pin = true;
                if (v === ans) { Sound.sfx('success', 0.6); say('dot', pin ? `맞다! 4칸 가면 높이 ${num(ans)}. (4, ${num(ans)}), 바로 보물섬이다!` : `맞다! ${seq}. 옆 칸 수를 넣으면 높이가 나온다!`, null, true); } else { S.wrongs = (S.wrongs || 0) + 1; Sound.sfx('miss', 0.6); say('dot', `세어 보니 ${seq}. 높이 ${num(ans)}이다. 옆 칸 수를 넣으면 높이가 나온다.`, null, true); }
                document.querySelectorAll('#pz-controls .hm-opts button').forEach(b2 => { if (+b2.dataset.v === ans) b2.classList.add('ans'); });
                setTimeout(() => { if (!S) return; formula(); }, 1700); }, 40);
            });
          };
          setButtons([{ label: '이 길이다!', primary: true, fn: () => {
            const miss = pts.filter(t => !on(t)); if (!miss.length) return done2();
            const d = a * p[0] + h - p[1], slopeOk = Math.abs(a - (q[1] - p[1]) / (q[0] - p[0])) < 0.01;
            if (slopeOk) wrong(`기울기는 맞다. 그런데 선이 깃발보다 ${num(Math.abs(d))}칸 ${d > 0 ? '위' : '아래'}로 지나간다. <b>시작 높이</b>를 ${d > 0 ? '내려라' : '올려라'}.`);
            else if (!d) wrong('첫 깃발은 지난다. 둘째 깃발은 빗나간다. <b>1칸에 몇 칸</b>인지와 시작 높이를 같이 맞춰라.');
            else wrong(`동그라미 ${miss.length}개가 아직 빨갛다. 먼저 <b>1칸에 몇 칸</b>을 깃발 사이 계단과 같게 맞춰라.`);
          } }]);
          ui2(); addHelp(k.hints2); say('dot', k.prompt2, null, true);
        };        const ui = () => {
          $('pz-controls').innerHTML = dial('a', '오른쪽으로 1칸 갈 때', rise(a)) +
            `<div class="measure small"><span>깃발에서 깃발까지</span><span>오른쪽 <b>${num(nx)}</b>칸</span><span>아래로 <b>${num(Math.abs(q[1] - p[1]))}</b>칸</span></div><div class="tip">계단 ${num(nx)}개가 둘째 깃발에 닿게 맞춰라.</div>`;
          bind(d => { a = clamp(a + (d === 'a+' ? 1 : -1), -4, 4); ui(); });
        };
        S.keyAdj = (dx, dy) => { if (dy) { a = clamp(a + dy, -4, 4); ui(); } };
        S.draw = () => stairs(p[0], p[1], a, nx);
        ui();
        setButtons([{ label: '이 방향이다!', primary: true, fn: () => {
          if (idle()) return;
          const d = p[1] + a * nx - q[1];
          if (Math.abs(d) < 0.01) return stage2();
          wrong(d > 0 ? `둘째 깃발보다 ${num(d)}칸 위로 지나간다. 더 내려가게.` : `둘째 깃발보다 ${num(-d)}칸 아래로 지나간다. 덜 내려가게.`);
        } }]);
        addHelp(k.hints);
      }
      if (k.type !== 'channel') addHelp(k.hints);
      say('dot', k.prompt, null, true);
    });
  }

  // ---------- 진행 ----------
  function setup() {
    if (ready) return; ready = true;
    const box = { S: () => S, g: () => g, $, CELL, MIN, W, XMIN, XMAX, YMIN, YMAX, FONT, sx, sy, clamp, num, rise, say, ask, dial, label, dashed, drawMark, bigText, setButtons, gsleep, read, audioOn, finish, over, help: helpSoon }; HX = { 3: window.HELM3 && window.HELM3(box), 4: window.HELM4 && window.HELM4(box), 5: window.HELM5 && window.HELM5(box), 6: window.HELM6 && window.HELM6(box), 7: window.HELM7 && window.HELM7(box), 8: window.HELM8 && window.HELM8(box) }; H3 = HX[3];
    cv = $('chart'); g = cv.getContext('2d');
    dpr = Math.min(2, window.devicePixelRatio || 1);
    const pt = e => { const r = cv.getBoundingClientRect(); return [Math.round(wx((e.clientX - r.left) * W / r.width)), Math.round(wy((e.clientY - r.top) * H / r.height))]; };
    cv.addEventListener('pointermove', e => { if (S && S.pick) S.hover = pt(e); });
    $('puzzle').addEventListener('pointerdown', e => { if (!e.target.closest('button')) skipSurvey(); });
    cv.addEventListener('pointerdown', e => { if (S && !S.over && S.pick && S.phase === 'control') { const p = pt(e); S.pick(p[0], p[1]); } });
    $('puzzle').addEventListener('click', e => { if (S && S.reading && !e.target.closest('button')) S.reading(); });
    window.addEventListener('keydown', e => {
      if (!S || S.over) return;
      if (!$('log').classList.contains('hidden') || !$('book').classList.contains('hidden')) return;
      const map = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
      if (S.phase === 'gun' && !S.quiz) { if (e.repeat) return; const n = map[e.code] || (S.gun && S.gun.tw ? { ArrowUp: 'right', KeyW: 'right', ArrowDown: 'left', KeyS: 'left' }[e.code] : null); if (n) { gunAim(n === 'right' ? 1 : -1); e.preventDefault(); } else if (e.code === 'Space' || e.code === 'KeyF' || e.code === 'Enter') { gunFire(); e.preventDefault(); } return; }
      if ((S.phase === 'run' || S.phase === 'gun') && S.quiz) {   // 빠른 고르기: 1·2·3 (또는 ← ↓ →)
        const n = { Digit1: 0, Digit2: 1, Digit3: 2, Numpad1: 0, Numpad2: 1, Numpad3: 2 }[e.code];   // 방향키는 답이 아니다 (조타하던 손이 오답을 누르지 않게)
        if (n != null && !e.repeat) answer(n);
        e.preventDefault(); return;
      }
      if (['Space', 'Enter', 'ArrowUp', 'KeyW'].includes(e.code) && skipSurvey()) { e.preventDefault(); return; }
      if (S.phase === 'run') {
        if (map[e.code]) { keys[map[e.code]] = true; e.preventDefault(); }
        else if ((e.code === 'ArrowUp' || e.code === 'KeyW') && !e.repeat) { S.throttle = Math.min(2, S.throttle + 1); e.preventDefault(); }
        else if ((e.code === 'Tab' || e.code === 'KeyQ') && (S.battle || S.cfg.gates || S.cfg.bars || S.cfg.shades)) { if (!e.repeat) peek(1); e.preventDefault(); }
        else if ((e.code === 'Space' || e.code === 'KeyF') && S.battle) { if (!e.repeat) S.fire = true; e.preventDefault(); }
        else if ((e.code === 'ArrowDown' || e.code === 'KeyS') && !e.repeat) { S.throttle = Math.max(0, S.throttle - 1); e.preventDefault(); }
        return;
      }
      if (S.phase === 'rescue') { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat && S.skip) { e.preventDefault(); S.skip(); } return; }
      if (e.repeat || performance.now() - openedAt < 350) return;
      if ((e.key === 'Enter' || e.key === ' ') && performance.now() < enterHold) { e.preventDefault(); return; }
      if (S.phase === 'recall') { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('recall-next').click(); } return; }
      if (S.phase === 'control' && S.pick && e.key.startsWith('Arrow')) { e.preventDefault(); const hv = S.hover || [0, 0]; S.hover = [clamp(hv[0] + (e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0), XMIN, XMAX), clamp(hv[1] + (e.key === 'ArrowUp' ? 1 : e.key === 'ArrowDown' ? -1 : 0), YMIN, YMAX)]; Sound.sfx('dial', 0.3); return; }
      if (S.phase === 'control' && S.pick && S.hover && (e.key === 'Enter' || e.key === ' ') && !(e.target && e.target.closest && e.target.closest('button'))) { e.preventDefault(); S.pick(S.hover[0], S.hover[1]); return; }
      if (S.phase === 'control' && S.keyAdj && e.key.startsWith('Arrow')) {
        e.preventDefault(); Sound.sfx('dial', 0.4); if (S.touch) S.touch();
        S.keyAdj(e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0, e.key === 'ArrowUp' ? 1 : e.key === 'ArrowDown' ? -1 : 0); return;
      }
      if (e.key === 'Enter' || e.key === ' ') {
        if (e.target && e.target.closest && e.target.closest('button')) return;
        const b = document.querySelector('#pz-buttons [data-primary]'); if (b) { e.preventDefault(); b.click(); }
      }
    });
    $('puzzle').addEventListener('pointerdown', () => { if (S && S.phase === 'rescue' && S.skip) S.skip(); });
    window.addEventListener('keyup', e => { const map = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' }; if (map[e.code]) keys[map[e.code]] = false; });
    window.addEventListener('blur', () => { keys.left = keys.right = false; });
    document.querySelectorAll('#touch button').forEach(el => { const k = el.dataset.k, lr = k === 'left' || k === 'right';
      el.addEventListener('pointerdown', e => { e.preventDefault(); if (lr) keys[k] = true; else if (k === 'fire') { if (S && S.battle) S.fire = true; } else if (S && S.phase === 'run') { S.throttle = clamp(S.throttle + (k === 'up' ? 1 : -1), 0, 2); } });
      ['pointerup', 'pointerleave', 'pointercancel'].forEach(n => el.addEventListener(n, () => { if (lr) keys[k] = false; })); });
  }

  async function talkAuto(lines, ms, on) {
    setButtons([]);
    // 장면이 3초 넘게 이어졌으면 한 번 눌러 남은 말을 모두 넘긴다 ("Space · 넘기기")
    for (const [li, l] of (lines || []).entries()) { if (!S || S.skipAll) break; if (on) on(li); say(l.who, l.text, l.name);
      await Promise.race([sleep(ms), new Promise(r => { const t0 = performance.now(); S.skip = () => { if (performance.now() - t0 > 350) { if (S.phase === 'rescue' && !(S.cfg && S.cfg.show3) && performance.now() / 1000 - S.cineT > 3) S.skipAll = true; r(); } }; })]); if (S) S.skip = null; }
    if (S) S.skipAll = false;
  }
  // 귀항: 폭풍이 걷힌 새벽 바다를 돌아가는 장면
  async function voyage(lines) {
    setup(); bigText(''); overlay(null);
    const c = { start: [4, -2], storm: 0.2, sky: 'sunset', marks: [], route: [{ x: -2, y: -3, name: '항구 (−2, −3)', beacon: true }] };
    const th = Math.atan2(-1, -6);
    S = { cfg: c, phase: 'rescue', mode: 'pilot', cruise: true, elapsed: 0, base: 0, time: 0, wp: 0, trail: [], flash: 0, cineT: performance.now() / 1000 + 3, boat: { x: 4, y: -2, th, vh: th, v: SPEED[1] } };
    S.use3d = Sea3D.scene(c);
    if (!S.use3d) { S = null; return; }
    $('puzzle').classList.remove('hidden'); $('puzzle').classList.add('helm', 'pilot3d', 'voyage');
    $('pz-step').textContent = '돌아가는 길'; $('pz-title').textContent = '노을 바다'; $('pz-mission').innerHTML = ''; $('pz-controls').innerHTML = ''; $('pz-extra').innerHTML = '';
    $('panel').classList.add('talking'); setButtons([]); audioOn(0.08); engineSet(SPEED[1], 0);
    cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
    await talkAuto(lines, 3400);
    await sleep(900); audioOff(); cancelAnimationFrame(raf); S = null;
    $('puzzle').classList.add('hidden'); $('puzzle').classList.remove('helm', 'pilot3d', 'voyage'); $('panel').classList.remove('talking');
  }
  // 브리핑·출항 대사는 3D 바다 위 자막으로 보여 준다 (지도는 길잡이 조작 때만 편다)
  function stage3d(c) {
    const th = (c.heading || 0) * Math.PI / 180;
    S.mode = 'pilot'; S.draw = null; S.wp = 0; S.trail = []; S.rudder = 0; S.line = null; S.spray = 0; S.shake = 0; S.cmd = null; S.time = 0; S.limit = c.limit;
    S.gust = { state: 'idle', t: 4, dir: 1 }; S.boat = { x: c.start[0], y: c.start[1], th, vh: th, v: 0 }; S.battle = c.duel ? newBattle(c) : null;
    $('pz-controls').innerHTML = '';
    S.use3d = Sea3D.scene(c); $('puzzle').classList.toggle('pilot3d', S.use3d); $('puzzle').classList.toggle('brief', S.use3d);
    if (!S.use3d) S.mode = 'control';
  }
  function unstage() { $('puzzle').classList.remove('pilot3d', 'brief'); S.mode = 'control'; S.battle = null; }
  async function run(cfg, ctx) {
    setup(); H3 = HX[cfg.eng || 3];
    const c = Object.assign({}, cfg, { marks: (cfg.marks || []).slice(), route: cfg.route.map(r => Object.assign({}, r)) });
    cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + 'px'; cv.style.height = H + 'px';
    openedAt = performance.now();
    S = { cfg: c, phase: 'talk', mode: 'control', penalty: 0, elapsed: c.travel || 0, eBase: null, fails: 0, picks: 0, turn: 0, ctlT: 0, retry: 0, slT: 0, slOk: 0, slHit: 0, relays: 0, base: (ctx && ctx.clock) || 0, src: cfg, time: 0, trail: [], flash: 0, boat: { x: c.start[0], y: c.start[1], th: (c.heading || 0) * Math.PI / 180, v: 0 } };
    $('puzzle').classList.remove('hidden'); $('puzzle').classList.add('helm');
    $('pz-step').textContent = c.step || ''; $('pz-title').textContent = c.title || '';
    $('pz-mission').innerHTML = ''; $('pz-controls').innerHTML = ''; $('pz-extra').innerHTML = '';
    $('pz-msg-who').textContent = ''; $('pz-msg-text').innerHTML = ''; setButtons([]);
    cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);

    stage3d(c);
    if (c.free) {   // 맛보기 항해: 말·지도·결과 없이 바로 키를 잡고, 시간이 되면 끝난다. 시계는 흐르지 않는다
      await pilot(c);
      audioOff(); cancelAnimationFrame(raf); S = null;
      $('puzzle').classList.add('hidden'); $('puzzle').classList.remove('helm', 'pilot3d', 'free'); $('panel').classList.remove('talking');
      return {};
    }
    await talk(c.brief);
    if (!S) return {};
    if (c.control.type !== 'none') {
      unstage();
      if (c.recall && c.control.type !== 'channel') await recall(c.recall);   // 설명이 먼저, 문제는 그다음
      if (!S) return {};
      await control(c);
      if (S && c.recallLater && !S.recSeen) await recall(c.recall);   // 먼저 스스로 알아내고, 선장님 말로 확인한다
      if (!S) return {};
      stage3d(c);
    }
    await talk(c.order);
    let retries = 0, result;
    for (;;) {
      result = c.noPilot ? 'ok' : await pilot(c);
      if (result === 'ok' || !S) break;
      if (result === 'reef') { Pad.rumble('crash'); S.flash = 1; S.spray = 1; slam(1); thunder(); }
      await sleep(result === 'reef' ? 1100 : 400); audioOff();
      retries++; Sound.sfx('fail', 0.8);
      let why = '';
      const early = result === 'reef' && S.wp < c.route.length - 1 && c.fail.reef0;   // 기울기 길에 들어서기 전에 걸렸다
      if (early) why = '';
      else if (result === 'reef') { const pv = S.wp ? c.route[S.wp - 1] : { x: c.start[0], y: c.start[1] }, nx = c.route[S.wp]; why = `길에서 <b>${distSeg(S.boat.x, S.boat.y, [pv.x, pv.y], [nx.x, nx.y]).toFixed(1)}칸</b> 벗어났다. `; }
      else if (result === 'fuel') why = `곧은 길 ${S.total.toFixed(1)}칸인데 <b>${S.dist.toFixed(1)}칸</b>을 달렸다. `;
      else if (result === 'time') why = c.duel ? `돛을 <b>${S.battle.hp}번</b> 더 맞혀야 했다. ` : `아직 <b>${remaining().toFixed(1)}칸</b> 남았다. `;
      const f = early ? c.fail.reef0 : c.fail[result]; S.retry = retries;
      await talk([{ who: f.who, name: f.name, text: why + f.text + (S.cp ? ` ${S.cp.name}에서 다시 출발한다.` : '') + ' <i class="pen">시계를 출발 때로 되감고 2분을 더한다.</i>' }]);
      $('puzzle').classList.remove('pilot3d');
    }
    if (!S) return {};
    if (c.gun || c.twin) { if (c.noPilot) { S.eBase = S.elapsed; S.time = 0; S.dist = 0; S.total = 1; S.limit = c.limit; } if (c.gunTalk) { S.phase = 'talk'; if (c.recall && c.control.type === 'none') { await recall(c.recall); if (!S) return {}; } await talk(c.gunTalk); if (!S) return {}; } await gunnery(c); if (!S) return {}; if (!S.use3d) { S.mode = 'pilot'; S.side = false; } const we = $('hm-water'); if (we) we.className = ''; }
    // 구조 장면: 카메라가 배를 돌고 무전이 저절로 이어진다
    // 곧은 길: 지나가는 점은 닿는 범위(r)만큼 안쪽으로 돌 수 있으니 그만큼 뺀다
    const straight = c.len || Math.max(0.1, S.total - 0.45 - c.route.slice(0, -1).reduce((a, r) => a + (r.r || 0.45), 0)), ran = Math.max(S.dist, straight);
    const st0 = c.route.length && !c.len ? (S.bend ? Math.hypot(S.bend[0] - c.start[0], S.bend[1] - c.start[1]) + Math.hypot(c.route[c.route.length - 1].x - S.bend[0], c.route[c.route.length - 1].y - S.bend[1]) : S.total) : straight, ran0 = Math.max(st0, ran + (c.len ? 0 : 0.45));   // 화면에 보일 거리: 점에서 점까지
    // 기울기 과제는 '곧게 간 정도'가 아니라 길 띠(길에서 0.5칸 안)에 있던 시간의 비율로 매긴다
    // 계단 위에 있던 비율 0.6 + 눈금이 맞았던 비율 0.4, 계단을 새로 깔 때마다 6점씩 깎는다
    // 뱃머리를 휘두른 양(1초에 몇 도)이 크면 깎는다: 갈지자로는 별을 못 받는다. 빠른 고르기를 틀린 횟수도 조금 깎는다
    const wob = S.slT > 0.5 ? S.turn / S.slT * 57.3 : 0, wobPen = clamp((wob - WOB0) * WOBK, 0, 0.45);
    const task = (c.slope != null || !!c.curve) && !c.duel, bandR = S.slT > 0.5 ? S.slOk / S.slT : 1, hitR = S.slT > 0.5 ? S.slHit / S.slT : 1, hold = task ? clamp(0.6 * bandR + 0.4 * hitR - 0.06 * S.relays - wobPen - 0.05 * S.picks, 0, 1) : 0;
    S.wob = wob;
    const wobAll = S.tAll > 1 ? clamp((S.turnAll / S.tAll * 57.3 - WOB0) * WOBK, 0, 0.45) : 0;   // 좌표·정비례 항해도 갈지자와 충돌은 깎는다
    const gun = S.gun, left = Math.max(0, S.limit - S.time), eff = c.duel || c.noPilot ? 1 : task ? hold : clamp(straight / ran - wobAll - 0.08 * (S.bumps || 0), 0, 1);
    let stars = c.duel ? (left / c.limit >= 0.7 && !S.battle.miss && !S.battle.taken ? 3 : left / c.limit >= 0.4 ? 2 : 1) : task ? (hold >= 0.8 ? 3 : hold >= 0.5 ? 2 : 1) : eff >= 0.85 ? 3 : eff >= 0.7 ? 2 : 1;
    if (gun) { const bad = gun.miss + gun.taken + gun.waste; stars = Math.min(c.noPilot ? 3 : stars, bad <= (c.noPilot ? 0 : 1) ? 3 : bad <= 3 ? 2 : 1); }
    if (retries > 0) stars = Math.max(1, stars - 1);
    if ((S.wrongs || 0) + S.picks >= 3) stars = Math.min(stars, 2);   // 길잡이 오답·고르기 오답이 세 번 이상이면 별 셋은 없다
    const score = (c.people || 0) * 30 + Math.round(left * 60) * 5 + Math.round(eff * 100) * 3 - retries * 150;
    S.phase = 'rescue'; S.cineT = performance.now() / 1000; $('pz-controls').innerHTML = ''; if (c.duel || c.eng === 8 && c.twin) Sound.fanfare(); else { Sound.bell(1, 0.6); Sound.sfx('success', 0.8, 1, 500); }
    await talkAuto(c.arrive, 2700, i => { if (S && c.show3) S.cineT = Math.min(S.cineT, performance.now() / 1000 - 2.7 * i); });   // 말을 빨리 넘기면 끝 장면도 같이 넘어간다
    if (!S) return {};
    await sleep(600); audioOff();
    $('puzzle').classList.remove('pilot3d'); S.mode = 'after'; S.phase = 'talk'; if (gun && !gun.tw) S.side = true;
    $('pz-step').textContent = (c.step || '') + ' · 결과';
    $('pz-mission').innerHTML = '';
    $('pz-controls').innerHTML = `<div class="hm-result">
      <div><span>남긴 시간</span><b>${clock(left)}</b></div>
      ${c.duel ? `<div><span>명중</span><b>${c.duel.hp}번 <i>(쏜 대포 ${S.battle.shots}발)</i></b></div>
      <div><span>맞은 횟수</span><b>${S.battle.taken}번</b></div>` : gun ? `<div><span>쏜 포탄</span><b>${gun.shots}발 <i>(빗나감 ${gun.miss}발)</i></b></div>${c.twin && c.eng < 7 || !c.twin && c.gun.foe ? `<div><span>맞은 횟수</span><b>${gun.taken}번</b></div>` : ''}` : `<div><span>달린 길</span><b>${ran0.toFixed(1)}칸 <i>(${S.bend ? '꺾인' : c.curve ? '휘어진' : '곧은'} 길 ${st0.toFixed(1)}칸)</i></b></div>
      <div><span>${task ? '길을 지킨 점수' : '곧게 간 정도'}</span><b>${Math.round(eff * 100)}${task ? `점 <i>(계단 위 ${Math.round(bandR * 100)}% · 눈금 맞음 ${Math.round(hitR * 100)}%)</i>` : '%'}</b></div>`}
      ${c.people ? `<div><span>구한 사람</span><b>${c.people}명</b></div>` : ''}
      <div><span>다시 한 횟수</span><b>${retries}회</b></div>
      <div class="total"><span>항해 점수</span><b>${score}</b><em>${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</em></div></div>`;
    api.lastStars = stars;
    if (hooks.stars) hooks.stars(stars);
    say('dot', c.after ? c.after : c.duel ? '기울기가 같으면 나란히 간다! 그게 비결이다!' : task ? (hold >= 0.8 ? `계단 위 ${Math.round(bandR * 100)}%, 눈금 맞음 ${Math.round(hitR * 100)}%. 숫자 하나로 길을 지켰다!` : `눈금이 맞은 시간은 ${Math.round(hitR * 100)}%${S.relays ? `, 계단을 ${S.relays}번 새로 깔았다` : ''}. 눈금을 초록으로 오래 지키면 별이 는다.`) : eff >= 0.85 ? '곧은 길로 왔다. 지도의 초록 점선이 가장 짧은 길이다.' : `곧은 길보다 ${Math.max(0.1, ran0 - st0).toFixed(1)}칸 더 돌았다. 지도에서 빨간 줄과 초록 점선을 견줘 봐라.`, null, true);
    await waitButton('계속');
    const elapsed = S.elapsed;
    cancelAnimationFrame(raf); S = null;
    $('puzzle').classList.add('hidden'); $('puzzle').classList.remove('helm', 'pilot3d'); $('panel').classList.remove('talking');
    return { stars, score, elapsed };
  }

  const api = { run, abort, voyage, hooks, _state: () => S, _answer: answer, lastStars: 0 };
  return api;
})();
