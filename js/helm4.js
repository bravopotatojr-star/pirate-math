// 4장 「그림자 재는 섬」의 항해 엔진. helm.js가 불러 쓴다: 그림자, 곧장 가는 길(세모), 그림자 속 숨기, 갈고리 던지기
// H: helm.js가 넘겨주는 도구 상자(helm3.js와 같다). 함대 설정에 eng: 4가 있으면 helm3 대신 이 파일이 일한다
window.HELM4 = H => {
  const { $, MIN, W, XMIN, XMAX, YMIN, YMAX, FONT, sx, sy, clamp, num, say, ask, dial, label, drawMark, bigText, setButtons, gsleep } = H;
  const ORG = '#ff9a4a', BLU = '#7cc8ff', GLD = '#ffd76a', WHT = '#fff3cf', RED = '#ff8a6a', TEAL = '#5fe8c4';
  const penal = s => ` <i class="pen">시계 +${s}초</i>`, S0 = () => H.S();
  const T3 = (x, y, h, text, color, more) => Object.assign({ type: 'text', pts: [[x, y, h]], text, color, size: 24 }, more);
  const L3 = (pts, color, w, more) => Object.assign({ type: 'line', pts, color, w }, more);

  // ---------- 바다 위의 세모: 옆으로 몇 칸, 위로 몇 칸, 곧장 몇 칸 ----------
  function tri(a, b, o = {}) {
    const [x0, y0] = a, [x1, y1] = b, dx = x1 - x0, dy = y1 - y0, sg = Math.sign(dx) || 1, up = Math.sign(dy) || 1, z = o.z || 25, out = [], u = o.u == null ? 1 : o.u, cx = o.flip ? x0 : x1, cy = o.flip ? y1 : y0;
    out.push(L3([[x0, y0, 0.05], [cx, cy, 0.05]], o.flip ? BLU : ORG, 5), L3([[cx, cy, 0.05], [x1, y1, 0.05]], o.flip ? ORG : BLU, 5));
    if (!o.bare) out.push(L3([[x0, y0, 0.06], [x0 + dx * u, y0 + dy * u, 0.06]], o.long || GLD, 8, { glow: true, dash: o.solid ? null : [12, 10] }));
    const m = 0.28; out.push(L3([[cx - sg * m * (o.flip ? -1 : 1), cy, 0.05], [cx - sg * m * (o.flip ? -1 : 1), cy + up * m * (o.flip ? -1 : 1), 0.05], [cx, cy + up * m * (o.flip ? -1 : 1), 0.05]], WHT, 2.5));   // 똑바로 꺾인 모서리
    if (!o.bare && o.words !== false) for (let i = 1; i < Math.abs(dx) - 0.01; i++) out.push({ type: 'dot', pts: [[x0 + sg * i, cy, 0.05]], color: ORG, r: 4 });
    if (!o.bare && o.words !== false) for (let i = 1; i < Math.abs(dy) - 0.01; i++) out.push({ type: 'dot', pts: [[cx, y0 + up * i, 0.05]], color: BLU, r: 4 });
    if (o.words !== false) { out.push(T3(x0 + dx / 2, cy, 0.05, `옆 ${Math.round(Math.abs(dx))}칸`, ORG, { size: z, dy: up > 0 ? 32 : -16 }), T3(cx, y0 + dy / 2, 0.05, `${up > 0 ? '위' : '아래'} ${Math.round(Math.abs(dy))}칸`, BLU, { size: z, dx: (o.flip ? -1 : 1) * 46 * sg })); if (o.name) out.push(T3(x0 + dx / 2, y0 + dy / 2, 0.06, o.name, o.long || GLD, { size: z + 3, dx: (o.flip ? 66 : -66) * sg, dy: -8 })); }
    return out;
  }
  // 지금 달리는 구간의 세모 (c.legs: [{a, b, name}], 지나는 곳 번호 순서)
  function over() {
    const S = S0(), c = S.cfg, b = S.boat, out = [];
    if (c.shades) return shadeOver();
    if (c.legs && !(S.quizNo)) { const q = c.legs[S.wp]; if (q && (S.quiz || S.peek > 0 || S.pend)) out.push(...tri(q.a, q.b, { name: q.ask !== undefined && !S.asked || S.quiz || S.pend ? '곧장 ?칸' : q.name, z: 24 })); else if (q) out.push(...tri(q.a, q.b, { words: false })); }
    if (c.count && S.phase === 'run') { const K = c.count; for (let i = 1; i <= K.n; i++) { const hit = (S.cnt || 0) >= i; if (i <= (S.cnt || 0) + 1) out.push({ type: 'dot', pts: [[K.x + K.d * i, K.y, 0.05]], color: hit ? GLD : 'rgba(255,243,207,0.55)', r: hit ? 7 : 5, glow: hit }, ...(hit ? [T3(K.x + K.d * i, K.y, 0.05, i + '칸', GLD, { size: 24, dx: 74, dy: 6 })] : [])); } }
    (S.rocks || []).forEach(q => { const u = clamp(q.age / q.T, 0, 1), R = []; for (let i = 0; i <= 20; i++) { const a = i / 20 * Math.PI * 2; R.push([q.x + Math.cos(a) * 0.32, q.y + Math.sin(a) * 0.32, 0.07]); } out.push(L3(R, '#ff5a3c', 5, { glow: true }), T3(q.x, q.y, 0.08, '!', '#ff5a3c', { size: 34, dy: 10 })); if (u > 0.55) out.push({ type: 'dot', pts: [[q.x, q.y, 6 * Math.pow(1 - (u - 0.55) / 0.45, 1.2)]], color: '#8a7360', r: 13 }); });
    if (S.raft && S.raft.on && hold()) out.push(cord(b.x, b.y, S.raft.x, S.raft.y, 0.25, 0));
    if (S.raft && !S.raft.on) { const q = S.raft; if (q.u == null) out.push(...tri(q.from, [q.x, q.y], { name: '곧장 ?칸', z: 24 })); else out.push(cord(b.x, b.y, b.x + (q.x - b.x) * Math.min(1, q.u * 1.6), b.y + (q.y - b.y) * Math.min(1, q.u * 1.6), 0.25, 0.8 * (1 - q.u))); }
    return out;
  }

  // ---------- 물 위의 그늘 (main.js가 어두운 띠로 깐다) ----------
  const shLen = h => S0().ratio * h;
  function shades() {
    const S = S0(), c = S.cfg, out = [];
    if (c.dusk) { out.push(c.dusk); c.marks.forEach(m => { if (m.kind === 'crag') out.push({ x0: m.x, y0: m.y, x1: m.x + m.r + m.h * 0.67, y1: m.y, w0: m.r * 0.95, w1: m.r * 0.6 }); }); }   // 같은 해 아래 바위들도 같은 쪽으로 그림자가 진다
    if (c.shades) c.shades.forEach((Z, i) => { const r = Z.r; out.push({ x0: Z.x, y0: 2, x1: Z.x + Z.len, y1: 2, w0: 4.6, w1: 4.6, lit: 1 }); Z.lanes.forEach(l => { const o = Z.exact ? l.open : Z.open, grow = o ? clamp((performance.now() - o) / 1300, 0, 1) : 0; if (grow <= 0) return; const n = l.h * r * grow; out.push({ x0: Z.x, y0: l.c, x1: Z.x + n, y1: l.c, w0: 0.78, w1: 0.66 }); }); });
    return out.length ? out : null;
  }

  // ---------- 그림자 속으로 (c.shades): 훤한 길목마다 바위가 서 있다. 그림자가 길목을 다 덮는 바위 뒤로만 지나갈 수 있다 ----------
  function shadeStep(dt, ox) {
    const S = S0(), c = S.cfg, b = S.boat, Z = c.shades[S.gi || 0]; if (!Z) return; S.ratio = Z.r; if (S.peekCd > 0 && S.survey > 0) S.peekCd = 3;
    if (!Z.seen && b.x > Z.x - 2.5) { Z.seen = true; Z.at = performance.now(); S.msgHold = 0; S.survey = Z.ask ? 1e9 : 8; if (Z.say) say(Z.say.who, Z.say.text, Z.say.name, false, 2); }
    if (Z.seen && Z.ask && !Z.asked && performance.now() - Z.at > 2600) { Z.asked = true; ask(Object.assign({}, Z.ask, { done: () => { S.survey = 2.2; Z.hint = true; Z.open = performance.now(); if (Z.after) say(Z.after.who, Z.after.text, Z.after.name, false, 2); } })); }
    if (Z.say2 && !Z.said2 && Z.at && performance.now() - Z.at > 3300) { Z.said2 = true; S.msgHold = 0; say(Z.say2.who, Z.say2.text, Z.say2.name, false, 2); }
    if (!Z.ask && !Z.open && b.x > Z.x - 0.75) { Z.open = performance.now(); Sound.sfx('page', 0.5); }
    const l = Z.lanes.reduce((p, q) => Math.abs(q.c - b.y) < Math.abs(p.c - b.y) ? q : p), side = Math.abs(l.c - b.y) < 0.8; if (Z.exact && !l.open && side && b.x > Z.x - 0.12) { l.open = performance.now(); Sound.sfx('page', 0.5); }   // 들어선 줄의 그림자만 뻗는다: 고르기 전에는 답이 안 보인다
    if (b.x > Z.x + 0.35 && b.x < Z.x + Z.len) {   // 훤한 길목 안: 그늘 밖이면 망꾼 눈에 띈다
      const dark = side && b.x < Z.x + l.h * Z.r + 0.12; const long = Z.exact && dark && l.h * Z.r > Z.len + 0.1 && b.x > Z.x + 1.5; S.seen = clamp((S.seen || 0) + (long ? 0.9 : dark ? -0.5 : 0.75) * dt, 0, 1); S.hid = dark; S.patrol = long ? { x: Math.min(Z.x + Z.len, b.x + 2.1), y: l.c } : null; if (long) { S.why = 'long'; if (!S.patSaid) { S.patSaid = true; Sound.bell(3, 0.7); Pad.rumble('warn'); say('dot', '그림자가 너무 길다! 순찰선이 이 그늘로 들어온다!', null, false, 2); } }
      if (!dark) { S.beat = (S.beat || 0) - dt; if (S.beat <= 0) { S.beat = 0.45; Pad.rumble('bump', 0.3 + 0.7 * S.seen); Sound.blip(200); } if (!S.nearSaid) { S.nearSaid = true; S.why = side ? 'short' : 'out'; say('dot', side ? '그림자가 끝났다! 훤하다! 들킨다!' : '그늘 밖이다! 그림자 속으로!', null, false, 2); } } else S.nearSaid = false;
      gauge('들킬<br>위험', S.seen);
      if (S.seen >= 1) { b.x = Z.x - 1.5; b.v = 0; S.throttle = 1; b.th = b.vh = 0; S.seen = 0; S.nearSaid = false; S.patrol = null; S.patSaid = false; S.shake = 1.4; S.flash = 0.4; S.time += 1 / 6; S.bumps = (S.bumps || 0) + 1; S.msgHold = 0; Sound.bell(4, 0.8); Sound.impact(false); Pad.rumble('crash'); S.trail = S.trail.filter(p => p[0] < b.x + 0.05); gauge('들킬<br>위험', 0);
        const wrong = S.why === 'short' || S.why === 'long', rule = Z.exact ? '막대 <b>1칸</b>에 그림자 <b>2칸</b>' : '막대 <b>2칸</b>에 그림자 <b>3칸</b>', hint = `${S.why === 'long' ? '그림자가 너무 길어 순찰선 길까지 뻗었다!' : '그림자가 길목보다 짧았다!'} ${rule}이다. 길목 <b>${Z.len}칸</b>을 ${Z.exact ? '딱 덮으려면' : '덮으려면'} 몇 칸 바위냐?`;
        if (wrong) { S.picks++; Z.bad = (Z.bad || 0) + 1; Z.lanes.forEach(q => { if (Z.exact) q.open = 0; }); if (Z.bad > 1) return H.over(hint, Z.exact ? '그림자는 높이의 2배다. 1칸 바위는 2칸, 2칸 바위는 4칸, 3칸 바위는 6칸. 길목이 딱 4칸이니 <b>높이 2칸</b> 바위다.' : '2칸 바위의 그림자는 막대와 똑같이 3칸. 3칸 바위는 더 길다. <b>높이 2칸이나 3칸</b> 바위다.'); }
        say('seojin', (wrong ? '들켰다! ' + hint + ' <i class="pen">한 번 더 틀리면 게임오버!</i>' : '들켰다! 그늘 한가운데로 가야 한다!' + penal(10)), null, true, 2); }
      return;
    }
    if (ox < Z.x + Z.len && b.x >= Z.x + Z.len) { S.gi = (S.gi || 0) + 1; S.seen = 0; gauge('들킬<br>위험', 0, true); S.shake = 0.4; Pad.rumble('gust'); Sound.sfx('success', 0.5); bigText('안 들켰다!');
      S.cp = { wp: S.wp, time: S.time, dist: S.dist, x: Z.x + Z.len + 0.15, y: b.y, trail: S.trail.slice(), name: '지나온 길목', gi: S.gi };
      say('dot', `${l.h}칸 바위, 그림자 ${num(l.h * Z.r)}칸! ${Z.len}칸 길목을 다 덮었다!`, null, false, 2); }
  }
  function shadeOver() {
    const S = S0(), Z = S.cfg.shades[S.gi || 0], out = []; if (!Z || S.phase !== 'run' || S.boat.x < Z.x - 3.6) return out; const z = S.survey > 0;
    const dashL = (x, a, b) => out.push(L3([[x, a, 0.05], [x, b, 0.05]], 'rgba(255,215,106,0.8)', 3, { dash: [10, 9] })), gaps = x => { dashL(x, 4.3, 2.9); dashL(x, 1.1, -0.3); };   // 달리는 동안에는 바위 위로 선이 지나가지 않게 바위 사이만 긋는다
    if (z) [Z.x, Z.x + Z.len].forEach(x => dashL(x, 6, -2)); else { gaps(Z.x); if (S.boat.x > Z.x + 0.4) dashL(Z.x + Z.len, 6, -2); else gaps(Z.x + Z.len); }
    if (z) out.push(L3([[Z.x, 6.1, 0.05], [Z.x + Z.len, 6.1, 0.05]], GLD, 5), T3(Z.x + Z.len / 2, 6.1, 0.05, `훤한 길목 ${Z.len}칸`, GLD, { size: 28, dy: -14, keepX: true }), T3(Z.x + Z.len + 0.7, 2, 0.05, Z.exact ? `막대 1칸 → 그림자 ${Z.r}칸` : `막대 2칸 → 그림자 ${2 * Z.r}칸`, '#ffffff', { size: 27, keepX: true }));
    if (z) out.push(T3(Z.x + Z.len + 0.7, 2, 0.05, '(바위 키는 줄여 그렸다)', '#e9dfc8', { size: 19, keepX: true, dy: 26 }));
    if (Z.exact) out.push(T3(Z.x + Z.len + (z ? 0.7 : 0.9), z ? 2 : clamp(S.boat.y, -0.6, 4.6), 0.05, `딱 ${Z.len}칸! 너머는 순찰선 길`, RED, { size: z ? 27 : 23, keepX: true, dy: z ? -40 : 0 }));
    Z.lanes.forEach(l => { const ok = Z.hint && l.h * Z.r >= Z.len; out.push(T3(Z.x, l.c, l.h * HS + 0.12, `${ok ? '○ ' : Z.hint ? '✕ ' : ''}높이 ${l.h}칸`, ok ? TEAL : WHT, { size: z ? 27 : 22, keepX: z, dy: -6 })); if (ok) { out.push(L3([[Z.x + (z ? 0.4 : 1), l.c, 0.06], [Z.x + Z.len, l.c, 0.06]], TEAL, 4, { dash: [10, 9], glow: true })); } });
    return out;
  }
  const HS = 0.42;   // 길목 바위는 화면에 다 들어오게 키만 줄여 그린다 (적힌 칸 수와 그림자 길이는 그대로)
  function barView() { const S = S0(), Z = S.cfg.shades && S.cfg.shades[S.gi || 0]; if (!Z || !(S.survey > 0)) return null; return { p: [Z.x - 2.6, 5.2, -2 + 0.01], l: [Z.x + Z.len * 0.5, 0, -2], fov: 74, tau: 0.35 }; }
  function gauge(nm, k, off) { let el = $('hm-water'); if (!el) { el = document.createElement('div'); el.id = 'hm-water'; $('puzzle').appendChild(el); } if (el.dataset.n !== nm) { el.dataset.n = nm; el.innerHTML = `<span>${nm}</span><em><i></i></em>`; } el.className = off ? '' : 'on low' + (k > 0.55 ? ' hot' : ''); el.querySelector('i').style.height = Math.round(k * 100) + '%'; }

  // ---------- 항해 중 매 순간 ----------
  let puff = 0;
  function step(dt, t, ox) {
    const S = S0(), c = S.cfg, b = S.boat, f = S.fx3 || (S.fx3 = []); for (let i = f.length - 1; i >= 0; i--) { f[i].age += dt; if (f[i].age > 1.6) f.splice(i, 1); }
    if (c.count) { const K = c.count, n = clamp(Math.floor((b.x - K.x) * K.d + K.bow), 0, K.n); if (n > (S.cnt || 0)) { S.cnt = n; Sound.blip(420 + n * 60); Pad.rumble('yes'); if (n === K.n) { Sound.sfx('success', 0.5); } } }
    if (c.stones && !S.quiz) stones(c, dt, ox, f); 
    if (c.prey && !S.quiz) { if (S.preyWp !== S.wp) { S.preyWp = S.wp; S.preyT = 0; } S.preyT += dt / MIN * 1.75; const q = c.prey[Math.min(S.wp, c.prey.length - 1)], tot = q.pts.reduce((s, p, i) => i ? s + Math.hypot(p[0] - q.pts[i - 1][0], p[1] - q.pts[i - 1][1]) : 0, 0); if (q.s + S.preyT > tot) return H.finish('time'); if (S.wp === 1 && !S.glance && b.x > 1.5) S.glance = { at: performance.now(), x: 2.6, y: 1.3, r: 3.9 }; }   // 우리가 멈추면 놈은 달아난다
    if (c.shades) shadeStep(dt, ox);
    if (c.raft && !S.raft && b.x > c.raft.at) { S.raft = { x: b.x + c.raft.dx, y: b.y + c.raft.dy, from: [b.x, b.y] }; }
    if (S.raft && S.raft.u != null && !S.raft.on) { S.raft.u += dt / 1.6; if (S.raft.u >= 1) { S.raft.on = 1; f.push({ type: 'splash', x: S.raft.x, y: S.raft.y, age: 0 }); Sound.sfx('chain', 0.7); Sound.sfx('success', 0.5); Pad.rumble('hit'); } }
  }
  // 절벽에서 떨어지는 돌: 떨어질 자리를 빨간 동그라미로 먼저 보여 준다. 키를 꺾거나 돛을 줄여 피한다
  function stones(c, dt, ox, f) {
    const S = S0(), b = S.boat, L = S.rocks || (S.rocks = []), v = clamp((ox - b.x) / Math.max(dt, 0.001), 0, 1); S.vx = (S.vx || 0) + (v - (S.vx || 0)) * 0.1;
    if (b.x < c.stones && L.length < 1) { puff -= dt; const T = 4.5, x = b.x - Math.max(0.75, S.vx * T); if (puff <= 0 && x > -3.2) { puff = 1.6; L.push({ x, y: b.y + (b.y > (c.count ? c.count.y : b.y) ? -1 : 1) * 0.06 + (Math.random() - 0.5) * 0.24, age: 0, T }); Sound.blip(240); Pad.rumble('warn'); } }
    for (let i = L.length - 1; i >= 0; i--) { const q = L[i]; q.age += dt; if (q.age < q.T) continue; L.splice(i, 1); const hit = Math.hypot(b.x - q.x, b.y - q.y) < 0.32; f.push({ type: 'splash', x: q.x, y: q.y, age: 0 }); Sound.impact(hit); S.shake = Math.max(S.shake || 0, hit ? 1.4 : 0.4); S.spray = 1; Pad.rumble(hit ? 'crash' : 'bump', 0.6);
      if (hit) { S.time += 1 / 12; b.v *= 0.4; S.flash = 0.3; say('seojin', '돌에 맞았다! <b>빨간 동그라미</b>를 비켜 가!' + penal(5), null, true, 2); } else if (!S.dodged) { S.dodged = 1; say('dot', '피했다! 역시 우리 선장!', null, false, 1); } }
  }
  function reset(c) { const S = S0(); S.rocks = []; S.dodged = 0; S.vx = 0; S.preyT = 0; S.preyWp = 0; S.patrol = null; S.patSaid = false; $('puzzle').classList.remove('twin'); S.cnt = 0; S.seen = 0; S.nearSaid = false; S.fx3 = []; puff = 2; S.raft = null; S.asked = 0; S.thrown = 0; S.preyYaw = null; S.beacon = 0; S.glance = null; S.cineCut = 0; S.ratio = c.shades ? c.shades[0].r : 1; if (c.shades) c.shades.forEach(Z => { Z.seen = Z.asked = Z.hint = Z.said2 = false; Z.open = Z.bad = Z.at = 0; Z.lanes.forEach(l => { l.open = 0; }); }); }

  // ---------- 다른 배 ----------
  function hold() { const e = S0().glance; if (e && performance.now() - e.at < 2600) return e; const q = S0().raft; return q && q.u != null && performance.now() - q.at < 3200 ? q.on ? { x: q.x + 1.2, y: q.y + 0.5, r: 2.8 } : q.look : null; }
  function onEvent(ev) { const S = S0(); S.asked = 1; if (ev.slow) { S.throttle = 1; S.boat.v *= 0.45; } if (ev.raft && S.raft) { S.raft.u = 0; S.raft.at = performance.now(); S.raft.look = ev.look; Sound.sfx('chain', 0.8); } }
  function ships() {
    const S = S0(), c = S.cfg, b = S.boat, out = []; if (!b) return out;
    if (S.gun && S.gun.tw && (S.phase === 'gun' || S.phase === 'rescue')) return hookShips(S.gun);
    (c.cast || []).forEach(o => { if (!(o.until != null && S.wp > o.until)) out.push(Object.assign({}, o)); });
    if (c.prey && S.phase === 'rescue') out.push({ x: 6.5, y: 4.3 + Math.min(0.7, cineTime() * 0.12), yaw: 1.5, kind: 'fleet', name: '소등선', color: '#ff9d9d' });
    if (c.prey && (S.phase === 'run' || S.phase === 'ready')) {   // 달아나는 배는 말뚝 길로 돌고 우리는 곧장 간다. 같은 빠르기인데 우리가 먼저 닿는다
      const i = Math.min(S.wp, c.prey.length - 1), q = c.prey[i], L = c.legs[i], lx = L.b[0] - L.a[0], ly = L.b[1] - L.a[1], ll = Math.hypot(lx, ly), go = clamp(((b.x - L.a[0]) * lx + (b.y - L.a[1]) * ly) / ll, 0, ll); let need = q.s + Math.max(go * q.k, S.preyT || 0), k = 0;
      while (k < q.pts.length - 2 && need > Math.hypot(q.pts[k + 1][0] - q.pts[k][0], q.pts[k + 1][1] - q.pts[k][1])) { need -= Math.hypot(q.pts[k + 1][0] - q.pts[k][0], q.pts[k + 1][1] - q.pts[k][1]); k++; }
      const [x0, y0] = q.pts[k], [x1, y1] = q.pts[k + 1], d = Math.hypot(x1 - x0, y1 - y0), u = Math.min(1, need / d), yaw = Math.atan2(y1 - y0, x1 - x0); S.preyYaw = S.preyYaw == null ? yaw : S.preyYaw + (yaw - S.preyYaw) * 0.05; out.push({ x: x0 + (x1 - x0) * u, y: y0 + (y1 - y0) * u, yaw: S.preyYaw, kind: 'fleet', name: '소등선', color: '#ff9d9d' }); }
    if (S.patrol) out.push({ x: S.patrol.x, y: S.patrol.y, yaw: Math.PI, kind: 'fleet', name: '순찰선', color: '#ff8a5c' });
    if (S.raft && S.phase !== 'rescue') { const q = S.raft; if (q.on) { const T = S.trail; let need = 1.7, p = [b.x, b.y]; for (let i = T.length - 1; i >= 0 && need > 0; i--) { const d = Math.hypot(T[i][0] - p[0], T[i][1] - p[1]); if (d >= need) { p = [p[0] + (T[i][0] - p[0]) * need / d, p[1] + (T[i][1] - p[1]) * need / d]; need = 0; } else { need -= d; p = T[i]; } } q.x += (p[0] - q.x) * 0.02; q.y += (p[1] - q.y) * 0.02; }
      out.push({ x: q.x, y: q.y, yaw: q.on ? Math.atan2(b.y - q.y, b.x - q.x) : 0.6 + Math.sin(performance.now() / 900) * 0.3, kind: 'cargo', name: q.on ? '약초호' : '떠내려가는 약초호', color: '#c8f59a' }); }
    return out;
  }
  function labels() { return ships().filter(o => o.name).map(o => ({ x: o.x, y: o.y, name: o.name, color: o.color, h: o.h || 0.85, far: 99 })); }
  function chart() {
    const S = S0(), g = H.g(), c = S.cfg; if (S.mode === 'control' || S.side) return;
    const band = (x0, y0, x1, y1, w, col) => { g.fillStyle = col; g.fillRect(sx(x0), sy(y0 + w), sx(x1) - sx(x0), sy(y1 - w) - sy(y0 + w)); };
    if (c.dusk) band(c.dusk.x0, c.dusk.y0, c.dusk.x1, c.dusk.y1, 0.8, 'rgba(30,24,50,0.5)');
    if (c.shades) c.shades.forEach(Z => { band(Z.x, 2, Z.x + Z.len, 2, 4.4, 'rgba(255,214,90,0.45)'); Z.lanes.forEach(l => { if (Z.exact ? l.open : Z.open) band(Z.x, l.c, Math.min(XMAX, Z.x + l.h * Z.r), l.c, 0.7, 'rgba(30,24,50,0.62)'); g.font = '700 30px ' + FONT; g.fillStyle = '#7a2a10'; g.textAlign = 'right'; g.textBaseline = 'middle'; g.fillText('높이 ' + l.h, sx(Z.x) - 6, sy(l.c)); }); });
    if (c.legs && S.mode !== 'after') c.legs.forEach((q, i) => { if (i > S.wp) return; legs2d(g, q.a, q.b, 3); });
    if (c.legs && S.mode === 'after') c.legs.forEach(q => { legs2d(g, q.a, q.b, 4); const [x0, y0] = q.a, [x1, y1] = q.b; label(`옆 ${x1 - x0}칸`, sx((x0 + x1) / 2), sy(y0) + 8, '#ffc79a'); label(`위 ${y1 - y0}칸`, sx(x1) + 44, sy((y0 + y1) / 2) - 9, '#a9dcff'); label(q.name, sx((x0 + x1) / 2) - 52, sy((y0 + y1) / 2) - 24, '#ffe08a'); });
    ships().forEach(o => { if (S.mode === 'pilot') drawMark({ kind: 'ship', x: o.x, y: o.y, ink: o.kind === 'cargo' ? '#3d6b1c' : '#111' }, 0); });
  }
  const legs2d = (g, a, b, w) => { g.lineWidth = w; g.strokeStyle = '#c8620e'; g.beginPath(); g.moveTo(sx(a[0]), sy(a[1])); g.lineTo(sx(b[0]), sy(a[1])); g.stroke(); g.strokeStyle = '#1f6ea8'; g.beginPath(); g.moveTo(sx(b[0]), sy(a[1])); g.lineTo(sx(b[0]), sy(b[1])); g.stroke(); };

  // ---------- 해전: 갈고리 던지기 (c.twin) ----------
  // 옆 몇 칸, 위 몇 칸을 보고 밧줄 길이를 정한다. near: 밧줄은 정해져 있고, 옆으로 얼마나 다가갈지 정한다
  const BOAT = [[3, 4, 1], [4, 4, 0], [4, 3, 1], [3, 5, 0], [2, 5, 0]];   // 갈고리 배의 자리(옆, 위)와 5칸 줄이 닿나: 9+16=25, 16+16=32, 9+25=34, 4+25=29
  const cur = G => G.r.near ? { dx: G.a, dy: G.r.dy } : { dx: G.r.dx, dy: G.r.dy };
  const goal = r => r.near ? r.dx : r.R;
  let duelAt = 0; document.addEventListener('newchapter', () => { duelAt = 0; });   // 두 번 틀려 다시 할 때는 걸어 둔 기름통을 그대로 두고 그 판부터
  const mix = () => { const a = BOAT.slice().sort(() => Math.random() - 0.5), y = a.filter(q => q[2]), n = a.filter(q => !q[2]); return Math.random() < 0.5 ? [y[0], n[0], a.find(q => q !== y[0] && q !== n[0])] : [n[0], y[0], a.find(q => q !== y[0] && q !== n[0])]; };   // 닿는 배와 안 닿는 배가 하나씩은 나오되 차례는 매번 다르다
  let raids = mix();
  function raid(ri) { const S = S0(), G = S.gun, q = raids[(ri - 1) % raids.length], T = ri < 2 ? 1e6 : ri < 3 ? 13 : 11; G.inc = { p: q[0], q: q[1], hit: !!q[2], t: T, T, at: performance.now() }; G.cut = 2; Sound.bell(3, 0.7); Pad.rumble('warn'); ui(); say('seojin', '갈고리 배다! 우리한테 닿는 거리냐?' + (ri < 2 ? ' 네모로 셈해 봐!' : ''), null, true, 2); return new Promise(res => { G.incEnd = res; }); }
  async function twin(c) {
    const S = S0(), K = c.twin, th = Math.PI / 2; S.boat = { x: K.us[0], y: K.us[1], th, vh: th, v: 0 }; S.throttle = 0; S.battle = null; S.dial = S.back = null; S.wp = 0; S.trail = [];
    const G = S.gun = { tw: true, K, ri: 0, a: 5, fx: [], miss: 0, taken: 0, waste: 0, shots: 0, hp: K.rounds.length, off: 0, state: 'wait', cut: 3, bx: K.us[0], e: [K.us[0] + K.rounds[0].dx, K.us[1] + K.rounds[0].dy] };
    c.marks = (c.gunMarks || []).slice(); S.use3d = Sea3D.scene(Object.assign({}, c, { route: [], noLight: true })); $('puzzle').classList.toggle('pilot3d', S.use3d); $('puzzle').classList.remove('brief');
    if (!S.use3d) S.mode = 'control'; $('puzzle').classList.add('gunning', 'twin'); $('pz-controls').innerHTML = ''; $('pz-mission').innerHTML = K.mission; $('pz-step').textContent = (c.step || '') + ' · 갈고리'; setButtons([]); S.phase = 'gun'; H.audioOn(c.storm || 0); Sound.bell(2, 0.6);
    if (!S.use3d) S.draw = flat;
    const from = duelAt; duelAt = 0; raids = mix(); G.hp -= from; if (from) { G.r = K.rounds[from]; say('dot', '아까 걸어 둔 기름통은 그대로다! 이어서 던진다!', null, false, 2); await gsleep(2400); if (!S0()) return; }
    for (G.ri = from; G.ri < K.rounds.length; G.ri++) {
      const r = G.r = K.rounds[G.ri]; G.a = r.a0; G.state = 'wait'; G.miss1 = 0; G.won = false; G.ghost = null; G.hold = false; if (!r.near) G.bx = r.bx != null ? r.bx : G.bx;
      G.ax = G.bx; if (r.near) G.ex0 = G.bx + r.a0;   // 다가가기: 놈은 서 있고 우리 배가 옆으로 움직인다
      if (r.enemy && G.ri !== from) { S.msgHold = 0; await raid(G.ri); if (!S0()) return; await gsleep(2400); if (!S0()) return; }
      S.msgHold = 0; for (const l of [].concat(r.say)) { await H.read(l); if (!S0()) return; }
      G.state = 'aim'; G.cut = 2; ui(); say('dot', r.tip, null, true, 1);
      await new Promise(res => { G.win = res; }); if (!S0()) return; await gsleep(2200); if (!S0()) return;
      if (r.near) G.bx = G.ex0 - r.dx;
    }
    G.state = 'done'; ui(); await gsleep(500); $('puzzle').classList.remove('gunning'); const el = $('hm-gun'); if (el) el.className = '';
  }
  function aim(d) {
    const S = S0(), G = S.gun; if (G.inc) { const I = G.inc; if (!I.moved && !I.stay && !I.go && performance.now() - I.at > 450) { I.moved = true; I.t = Math.min(I.t, 0.5); if (Sound.dodge) Sound.dodge(); S.spray = 1; Pad.rumble('dodge'); ui(); } return; }
    if (G.state !== 'aim') return; const n = clamp(G.a + d, 1, G.r.near ? 12 : 16); if (n !== G.a) { G.a = n; G.ghost = null; Sound.sfx('dial', 0.5); ui(); }
  }
  function fire() {
    const S = S0(), G = S.gun; if (G.inc) { const I = G.inc; if (!I.moved && !I.stay && !I.go && performance.now() - I.at > 450) { I.stay = true; I.t = Math.min(I.t, 0.5); Sound.sfx('click', 0.6); ui(); } return; }
    if (G.state !== 'aim' || performance.now() - (G.fireAt || 0) < 500) return; G.fireAt = performance.now(); G.state = 'fly'; G.shots++; G.ghost = null; ui(); S.shake = 0.6; Sound.sfx('chain', 0.8); if (Sound.dodge) Sound.dodge(); Pad.rumble('fire'); G.ball = { u: -0.35 };
  }
  const D0 = G => { const q = cur(G); return Math.hypot(q.dx, q.dy); }, rope = G => G.r.near ? G.r.R : G.a;
  function land() {
    const S = S0(), G = S.gun, r = G.r, win = G.a === goal(r), d = D0(G), R = rope(G), [ex, ey] = G.e, k = R / d, hx = S.boat.x + (ex - S.boat.x) * k, hy = S.boat.y + (ey - S.boat.y) * k; G.ball = null;
    if (win) { G.fx.push({ type: 'hit', x: ex, y: ey, age: 0 }); Sound.sfx('clang', 0.9); Sound.impact(true); S.shake = 1.5; S.flash = 0.4; S.slow = 0.35; Pad.rumble('hit'); G.hp--; G.state = 'won'; G.won = true; G.wonAt = performance.now(); bigText('걸렸다!'); Sound.sfx('success', 0.5); ui(); say('dot', r.hit, null, true, 2); G.win(); return; }
    G.fx.push({ type: 'splash', x: hx, y: hy, age: 0 }); Sound.sfx('splash', 0.8); S.shake = 0.4; Pad.rumble('no'); G.miss++; G.miss1++; G.state = 'aim'; G.ghost = [hx, hy, R]; ui();
    const sq = n => n * n, short = k < 1, q = cur(G), L = sq(r.R), sum = sq(q.dx) + sq(q.dy);
    const hint = r.near ? (short ? '밧줄이 못 미쳤다! 옆으로 <b>더 다가가야</b> 한다.' : '너무 가깝다! 갈고리가 넘어갔다. <b>조금 물러나라</b>.') + ` 밧줄 네모는 ${L}장, 위쪽 네모는 ${sq(r.dy)}장. 남는 건 몇 장이냐?` : (short ? '짧다! 갈고리가 <b>못 미쳤다</b>!' : '길다! 놈을 <b>넘어가</b> 버렸다!') + (r.times ? ' 옆 3, 위 4면 밧줄 5였다. 몇 배로 커졌나?' : ` 네모 ${sq(q.dx)}장과 ${sq(q.dy)}장을 더하면? 한 변이 몇 칸인 네모냐?`);
    const tell = r.near ? `밧줄 네모 ${L}장에서 위쪽 네모 ${sq(r.dy)}장을 빼면 ${L - sq(r.dy)}장. 한 변이 <b>${r.dx}칸</b>인 네모다.` : r.times ? `옆 3, 위 4면 밧줄 5칸이었다. 세 변이 모두 ${r.times}배니까 <b>${r.R}칸</b>이다.` : `${sq(q.dx)}장과 ${sq(q.dy)}장을 더하면 ${sum}장. ${r.R} × ${r.R} = ${L}이니까 밧줄은 <b>${r.R}칸</b>이다.`;
    if (G.miss1 > 1) { G.state = 'wait'; ui(); duelAt = G.ri; S.overBtn = '이 판부터 다시'; return H.over(hint, tell); }
    say('seojin', hint + ' <i class="pen">한 번 더 틀리면 게임오버!</i>', null, true, 2);
  }
  function ui() {
    let el = $('hm-gun'); if (!el) { el = document.createElement('div'); el.id = 'hm-gun'; $('puzzle').appendChild(el); } const S = S0(), G = S && S.gun; if (!G) { el.className = ''; return; }
    if (G.inc) { const I = G.inc; el.className = I.go ? '' : 'on inc' + (I.moved ? ' mv' : ''); el.innerHTML = `<div class="t">놈의 줄은 <b>5칸</b>. 옆 <b>${I.p}칸</b>, 위 <b>${I.q}칸</b>에서 던진다. 닿나?</div><div class="r"><button data-g="mv"><kbd data-key="steer"></kbd> 피한다</button><button data-g="st"><kbd data-key="fire"></kbd> 버틴다</button></div><em><i></i></em>`; const [mv, sb] = el.querySelectorAll('button'); mv.onclick = () => aim(1); sb.onclick = fire; return; }
    el.className = G.state === 'aim' ? 'on' : ''; if (G.state !== 'aim') return;
    const r = G.r, a = G.a, q = cur(G), help = !G.ri || G.miss1, sq = n => help ? `<small>네모 ${n * n}장</small>` : '';   // 네모 장 수는 첫 판과 한 번 틀린 뒤에만 적어 준다
    const top = r.near ? `밧줄은 <b>${r.R}칸</b>뿐 ${sq(r.R)} · 위로 <b>${r.dy}칸</b> ${sq(r.dy)}` : r.times ? `연기 속! 옆 <b>${q.dx}칸</b> · 위 <b>${q.dy}칸</b>` : `놈까지 옆 <b>${q.dx}칸</b> ${sq(q.dx)} · 위 <b>${q.dy}칸</b> ${sq(q.dy)}`;
    const mid = r.near ? `옆으로 <b>${a}칸</b> 앞 ${sq(a)}` : `밧줄 <b>${a}칸</b> ${r.times ? '' : sq(a)}`;
    el.innerHTML = `<div class="t tw">${top}</div><div class="r"><button data-g="-">◀ ${r.near ? '다가간다' : '짧게'}</button><span>${mid}</span><button data-g="+">${r.near ? '물러난다' : '길게'} ▶</button><button class="f" data-g="f">던져라! <kbd data-key="fire"></kbd></button></div>`;
    el.querySelectorAll('button').forEach(b => { b.onclick = () => b.dataset.g === 'f' ? fire() : aim(b.dataset.g === '+' ? 1 : -1); });
  }
  function twinStep(dt, rdt, t) {
    const S = S0(), G = S.gun, K = G.K, d = dt / MIN * (K.tscale || 0.3); S.time += d; S.elapsed += d; if (G.cut > 0) G.cut--; if (!G.r) return;
    const r = G.r, want = G.inc && G.inc.moved ? -0.9 : 0; G.off += (want - G.off) * Math.min(1, dt * (want ? 3 : 1.5)); const tx = r.near ? G.ex0 - G.a : G.bx; G.ax += (tx - G.ax) * Math.min(1, dt * 3); S.boat.x = G.ax; S.boat.y = K.us[1] + G.off; S.boat.v = Math.abs(want - G.off) * 0.12 + Math.abs(tx - G.ax) * 0.04;
    const ex = r.near ? G.ex0 : G.bx + r.dx, ey = K.us[1] + r.dy, kk = Math.min(1, dt * 1.6); G.e[0] += (ex - G.e[0]) * kk; G.e[1] += (ey - G.e[1]) * kk; if (G.state !== 'wait') { G.e[0] = ex; G.e[1] = ey; }
    for (let i = G.fx.length - 1; i >= 0; i--) { G.fx[i].age += dt; if (G.fx[i].age > 1.6) G.fx.splice(i, 1); }
    if (r.hide && !G.won) { puff -= dt; if (puff <= 0) { puff = 0.07; const u = G.state === 'wait' ? 0.42 : 0.92, sp = (Math.random() - 0.5) * (G.state === 'wait' ? 8 : 5), hx = G.e[0] - S.boat.x, hy = G.e[1] - S.boat.y, hl = Math.hypot(hx, hy); G.fx.push({ type: 'fog', k: 1, x: S.boat.x + hx * u + hy / hl * sp, y: S.boat.y + hy * u - hx / hl * sp, age: 0 }); } }
    if (G.ball) { G.ball.u += dt / 1.1; if (G.ball.u >= 1) land(); return; }
    if (G.inc) { const I = G.inc; I.t -= rdt; const bar = document.querySelector('#hm-gun em i'); if (bar) bar.style.width = clamp(I.t / I.T, 0, 1) * 100 + '%';
      if (I.t <= 0) { if (!I.go) { I.go = 0.001; ui(); Sound.sfx('chain', 0.7); } I.go += dt / 1.5; if (I.go >= 1) { const hit = I.hit && !I.moved; G.inc = null; G.cut = 1; const k = 5 / Math.hypot(I.p, I.q); G.fx.push({ type: hit ? 'spark' : 'splash', x: hit ? S.boat.x : S.boat.x + I.p * (1 - k), y: hit ? S.boat.y : K.us[1] + I.q * (1 - k), age: 0 }); Sound.sfx(hit ? 'clang' : 'splash', 0.8);
          const why = `${I.p * I.p}장과 ${I.q * I.q}장을 더하면 ${I.p * I.p + I.q * I.q}장`;
          if (hit) { G.taken++; S.time += 1 / 6; S.elapsed += 1 / 6; S.flash = 0.4; S.shake = 1.5; Pad.rumble('boom'); say('seojin', `걸렸다! 줄을 끊어라! ${why}, 딱 <b>5칸</b>이다!` + penal(10), null, true, 2); }
          else if (I.hit) say('dot', `피했다! ${why}! 딱 5칸 거리였다!`, null, true, 2);
          else if (I.moved) { G.waste++; S.time += 1 / 6; S.elapsed += 1 / 6; say('gyeol', `안 피해도 됐습니다. ${why}이에요. 5칸(25장)보다 멀어요.` + penal(10), null, true, 2); }
          else say('dot', `안 닿는다! ${why}! 25장짜리 줄로는 모자란다!`, null, true, 2);
          ui(); if (G.incEnd) { const f = G.incEnd; G.incEnd = null; f(); } } }
      return; }
  }
  function hookShips(G) {
    const S = S0(), r = G.r || G.K.rounds[0], th = Math.PI / 2, out = []; if (S.phase === 'rescue') { out.push({ x: G.e[0], y: G.e[1], yaw: th + 0.5, kind: 'fleet', hp: 0.25, name: '', h: 1.2 }); return out; }
    if (!(r.hide && !G.won)) out.push({ x: G.e[0], y: G.e[1], yaw: th + 0.25, kind: 'fleet', hp: G.hp / G.K.rounds.length * 0.6 + 0.4, name: G.won || G.inc ? '' : `소등선 · 기름통 ${'●'.repeat(G.hp)}`, color: '#ff9d9d', h: 1.1 });
    if (G.inc) out.push({ x: S.boat.x + G.inc.p, y: G.K.us[1] + G.inc.q, yaw: -2.2, kind: 'fleet', name: '갈고리 배', color: '#ff8a5c', h: 1.0 });
    return out;
  }
  // 밧줄: 던지는 동안 갈고리까지, 걸린 뒤에는 놈까지 팽팽하게
  const cord = (x0, y0, x1, y1, h1, sag) => { const p = []; for (let i = 0; i <= 14; i++) { const u = i / 14; p.push([x0 + (x1 - x0) * u, y0 + (y1 - y0) * u, 0.28 + (h1 - 0.28) * u + sag * Math.sin(Math.PI * u)]); } return L3(p, '#f0d9a0', 4); };
  // 쇠갈고리: 자루 끝에서 네 갈래가 뒤로 휜다
  const claw = (x, y, h, dx, dy) => { const l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l, s = 0.17, tip = [x + ux * s, y + uy * s, h], out = [L3([[x, y, h], tip], '#2a2622', 9), L3([[x, y, h], tip], '#e8e4da', 5)]; [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([a, b]) => { const p = [tip, [tip[0] - uy * a * s * 0.75, tip[1] + ux * a * s * 0.75, h + b * s * 0.75], [tip[0] - uy * a * s - ux * s * 0.8, tip[1] + ux * a * s - uy * s * 0.8, h + b * s]]; out.push(L3(p, '#2a2622', 9), L3(p, '#e8e4da', 5)); }); return out; };
  function twinOver() {
    const S = S0(), G = S.gun, out = []; if (!G || S.phase !== 'gun' || !G.r) return out; const r = G.r, b = S.boat, [ex, ey] = G.e, y0 = G.K.us[1];
    if (G.inc) { const I = G.inc, x1 = b.x + I.p, y1 = y0 + I.q; if (!I.go) out.push(...tri([b.x, y0], [x1, y1], { name: '곧장 ?칸', z: 25, long: RED })); else { const k = 5 / Math.hypot(I.p, I.q), u = I.go * Math.min(1, k); out.push(cord(x1, y1, x1 - I.p * u, y1 - I.q * u, 0.25, 0.7 * (1 - I.go * 0.6))); } return out; }
    if (G.state === 'wait') return out;
    if (G.ball) { const u = Math.max(0, G.ball.u), k = rope(G) / D0(G) * u; out.push(cord(b.x, b.y, b.x + (ex - b.x) * k, b.y + (ey - b.y) * k, 0.2 + (1 - u) * 0.6, 1.1 * (1 - u * 0.7)), ...claw(b.x + (ex - b.x) * k, b.y + (ey - b.y) * k, 0.2 + (1 - u) * 0.6, ex - b.x, ey - b.y)); return out; }
    if (G.won) { out.push(...tri([b.x, y0], [ex, ey], { name: r.near ? `밧줄 ${r.R}칸` : `${r.R}칸!`, z: 25, bare: true }), cord(b.x, b.y, ex, ey, 0.3, 0), ...claw(ex, ey, 0.3, ex - b.x, ey - b.y)); return out; }
    if (r.hide) { if (G.miss1) out.push(...tri([b.x, y0], [b.x + 3, y0 + 4], { name: '5칸', z: 21, solid: true })); out.push( T3(ex, ey, 0.6, '연기 속 소등선', RED, { size: 24 }), L3(G.miss1 ? [[b.x + 3, y0 + 4, 0.06], [ex, ey, 0.06]] : [[b.x, y0, 0.06], [ex, ey, 0.06]], GLD, 3, { dash: [5, 12] })); if (G.ghost) out.push(T3(G.ghost[0], G.ghost[1], 0.08, `✕ ${G.ghost[2]}칸`, '#fff3a0', { size: 23 })); return out; }
    if (r.near) { out.push(...tri([b.x, y0], [ex, ey], { name: '밧줄 10칸?', z: 25 })); }
    else out.push(...tri([b.x, y0], [ex, ey], { name: '밧줄 ?칸', z: 25 }));
    if (r.arc) { const A = []; for (let i = 0; i <= 40; i++) { const q = i / 40 * Math.PI / 2; A.push([b.x + Math.cos(q) * G.a, y0 + Math.sin(q) * G.a, 0.05]); } out.push(L3(A, 'rgba(255,215,106,0.75)', 3, { dash: [4, 9] })); }   // 밧줄이 닿는 둘레
    if (G.ghost) out.push(T3(G.ghost[0], G.ghost[1], 0.08, `✕ ${G.ghost[2]}칸`, '#fff3a0', { size: 23 }));
    return out;
  }
  function fx() { const S = S0(), G = S.gun; return G && G.tw ? G.fx.slice() : S.fx3 && S.fx3.length ? S.fx3.slice() : null; }
  function view() {
    const S = S0(), G = S.gun, r = G.r || G.K.rounds[0], x0 = S.boat.x, y0 = G.K.us[1], [ex, ey] = G.e, deck = [-0.12, 0.31, 0.135];
    if (G.ball && G.ball.u < 0.1) return { deck, p: [x0, 1, -y0], l: [x0 + (ex - x0) * 0.8, 0.4, -(y0 + (ey - y0) * 0.8)], fov: 72, tau: 0.12, cut: G.ball.u < -0.3 };
    if (G.state === 'wait' && !G.inc) return { deck: [-0.5, 0.34, 0.02], p: [x0, 1, -y0], l: [ex, 0.45, -ey], fov: 40, tau: 0.35, cut: G.cut > 0 };
    if (G.won && performance.now() - G.wonAt < 1500) return { p: [ex - 1.5, 0.9, -(ey - 1.7)], l: [ex, 0.25, -ey], fov: 52, tau: 0.3 };
    const w = G.inc ? G.inc.p : r.hide ? Math.max(3, ex - x0) : ex - x0, h = G.inc ? G.inc.q : ey - y0, d = Math.max(w * 0.9, h) + 1.2;
    return { p: [x0 + w * 0.42, 1.3 + d * 0.78, -(y0 - 1.4 - d * 0.42)], l: [x0 + w * (r.near ? 0.38 : 0.46), 0, -(y0 + h * 0.36 - d * 0.16)], fov: 62, tau: 0.45, cut: G.cut > 0 || !!G.ball && G.ball.u < 0.16 };
  }
  const cineTime = () => performance.now() / 1000 - S0().cineT;
  function endView() { const S = S0(), G = S.gun, b = S.boat, [ex, ey] = G ? G.e : [b.x + 1, b.y + 1]; return { p: [b.x - 1.1, 0.95, -(b.y - 1.5)], l: [b.x + (ex - b.x) * 0.25, 0.3, -(b.y + (ey - b.y) * 0.25)], fov: 56, tau: 0.6, cut: cineTime() < 0.12 }; }
  function preyView() { const b = S0().boat, T = cineTime(); return { p: [b.x - 0.75, 0.85, -(b.y + 1.5)], l: [6.25, 0.25, -(b.y - 0.75)], fov: 54, tau: 0.6, cut: T < 0.12 }; }
  // 끝 장면: 옆에서 보며 큰 세모를 보여 준다 (절벽 높이, 그림자, 밧줄)
  function cineView() { const c = S0().cfg, q = c.show3; if (!q) return null; const ask = S0().phase !== 'rescue', T = ask ? 9 : cineTime(), sd = Math.sign(q.cx - q.foot); if (q.rope && !ask) { if (T < 2.7) return { p: [q.foot - sd * 1.5, 0.75, -(q.y - 0.95)], l: [q.foot + sd * 3.2, 4.2, -q.y], fov: 66, tau: 0.3, cut: T < 0.12 }; if (T > 5.4 && T < 8.4) return { p: [q.cx - sd * 3.4, 13.4, -(q.y - 3.2)], l: [q.cx + sd * 0.8, 12.6, -q.y], fov: 52, tau: 0.3, cut: T < 5.65 }; } return { p: [q.mid, 5.6, -q.y + 14.6 - Math.min(1, T / 6) * 0.8], l: [q.mid, ask ? 3.3 : 5.5, -q.y], fov: ask ? 76 : 66, tau: 0.5, cut: (ask ? !S0().cineCut && !!(S0().cineCut = 1) : T < 0.12) || q.rope && !ask && (T > 2.69 && T < 2.95 || T > 8.4 && T < 8.65) }; }
  function cineOver(ask) {
    const S = S0(), c = S.cfg, q = c.show3, T = ask ? 2 : cineTime(), out = []; if (!q) return null; const k = q.rope ? 1 : clamp((T - 0.5) / 1.4, 0, 1), y = q.y, X = q.cx, H1 = q.h, f = q.foot;
    if (T < 0.4) return null;
    if (q.rope && T < 2.7) { const u = clamp((T - 0.5) / 1.7, 0, 1), b = S.boat, hx = b.x + (X - b.x) * u, hh = 0.3 + (H1 - 0.3) * u; if (!S.thrown) { S.thrown = 1; Sound.sfx('chain', 0.9); Pad.rumble('fire'); } if (u >= 1 && S.thrown < 2) { S.thrown = 2; Sound.sfx('clang', 0.9); Pad.rumble('hit'); S.shake = 0.8; } return [cord(b.x, b.y, hx, y + (b.y - y) * (1 - u), hh, 0.9 * (1 - u)), { type: 'dot', pts: [[hx, y + (b.y - y) * (1 - u), hh]], color: '#e8e4da', r: 7 }]; }
    if (q.rope && T > 5.4) { if (q.fire && T > 6.3 && !S.beacon) { S.beacon = 1; Sound.sfx('success', 0.7); if (Sound.cheer) Sound.cheer(); Pad.rumble('boom', 0.7); S.flash = 0.3; } if (T < 8.4) return null; }
    out.push(L3([[X, y, 0], [X, y, H1]], BLU, 6), T3(X, y, H1 * 0.5, ask ? '높이 ?칸' : `높이 ${H1}칸`, BLU, { size: 30, dx: q.side * 84 }), L3([[X, y, 0.05], [f, y, 0.05]], ORG, 6), T3((X + f) / 2, y, 0.05, `${q.word} ${Math.abs(f - X)}칸`, ORG, { size: 30, dy: 38 }));
    out.push(L3([[f, y, 0.1], [f + (X - f) * k, y, 0.1 + (H1 - 0.1) * k]], GLD, 6, { glow: true }));
    if (k >= 1 && q.rope) out.push(T3((X + f) / 2, y, H1 / 2, `밧줄 ${q.rope}칸!`, GLD, { size: 34, dx: q.side * -90, dy: -14 }));
    if (k >= 1 && q.stick) { const [sx0, h, w] = q.stick, m = 0.9; out.push(L3([[sx0, y - m, 0], [sx0, y - m, h]], BLU, 6), L3([[sx0, y - m, 0.05], [sx0 + w, y - m, 0.05]], ORG, 6), L3([[sx0 + w, y - m, 0.05], [sx0, y - m, h]], GLD, 4), T3(sx0, y - m, h, `막대 ${h}칸`, BLU, { size: 24, dy: -12 }), T3(sx0 + w / 2, y - m, 0, `그림자 ${w}칸`, ORG, { size: 22, dy: 30 })); }
    if (q.fire && !q.rope && !S.beacon) { S.beacon = 1; Sound.sfx('success', 0.7); if (Sound.cheer) Sound.cheer(); Pad.rumble('boom', 0.7); S.flash = 0.3; }
    return out;
  }
  function flat() { const S = S0(), G = S.gun, g = H.g(); if (!G || !G.r) return; const b = S.boat, [ex, ey] = G.e; legs2d(g, [b.x, b.y], [ex, ey], 4); hookShips(G).forEach(o => drawMark({ kind: 'ship', x: o.x, y: o.y, name: o.name, color: o.color, ink: '#111' }, 0)); }
  // 결과 지도: 해전은 세모 넷을 나란히
  function drawAfter() {
    const S = S0(), g = H.g(), c = S.cfg; if (!c.twin) return false;
    const list = [[3, 4, 5, '첫 갈고리'], [6, 8, 10, '두 배로'], [8, 6, 10, '밧줄 10칸, 위 6칸 → 옆 8칸'], [9, 12, 15, '세 배로']], u = 17; g.fillStyle = 'rgba(243,227,180,0.96)'; g.fillRect(8, 8, W - 16, sy(YMIN) - sx(XMIN) + 40);
    list.forEach(([a, b, h, t], i) => { const x = 74 + (i % 2) * 360, y = 270 + Math.floor(i / 2) * 310; seg(x, y, x + a * u, y, '#c8620e', 5); seg(x + a * u, y, x + a * u, y - b * u, '#1f6ea8', 5); seg(x, y, x + a * u, y - b * u, '#d4860b', 5); g.font = '700 21px ' + FONT; g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillStyle = '#c8620e'; g.fillText(a, x + a * u / 2, y + 17); g.fillStyle = '#1f6ea8'; g.fillText(b, x + a * u + 18, y - b * u / 2); g.fillStyle = '#8a4f00'; g.fillText(h, x + a * u / 2 - 20, y - b * u / 2 - 12); g.fillStyle = '#4a2c12'; g.textAlign = 'left'; g.fillText(t, x - 30, y + 42); });
    return true;
  }

  // ---------- 길잡이 조작 셋 ----------
  const seg = (x0, y0, x1, y1, col, w, dash) => { const g = H.g(); g.save(); g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.setLineDash(dash || []); g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); g.restore(); };
  const big = (s, x, y, col, z, al) => { const g = H.g(); g.font = `700 ${z || 22}px ` + FONT; g.textAlign = al || 'left'; g.textBaseline = 'middle'; g.lineWidth = 5; g.lineJoin = 'round'; g.strokeStyle = 'rgba(255,248,228,0.95)'; g.strokeText(s, x, y); g.fillStyle = col; g.fillText(s, x, y); };
  const HH = sy(YMIN) + 30;
  function opts(list, ans, after, hint, tell) { let busy = false, miss = 0; const S = S0(); setButtons([]); document.querySelectorAll('#pz-controls .hm-opts button').forEach(el => el.onclick = () => { if (busy || S.over) return; const v = +el.dataset.v; if (v !== ans) { S.wrongs = (S.wrongs || 0) + 1; el.disabled = true; el.classList.add('no'); Sound.sfx('miss', 0.6); Pad.rumble('no'); if (++miss > 1) { busy = true; return H.over(hint, tell); } say('dot', hint + ' <i class="pen">한 번 더 틀리면 게임오버!</i>', null, true); H.help(); return; } busy = true; el.classList.add('ans'); Sound.sfx('success', 0.6); after(); }); }
  const pick = L => `<div class="hm-opts${L.some(s => s.length > 4) ? ' wide' : ''}">${L.map((v, i) => `<button data-v="${i}">${v}</button>`).join('')}</div>`;
  function control(k, h) {
    const { wrong, right, idle, bind } = h, g = H.g(), S = S0();
    if (k.type === 'shade') {   // 막대와 그림자: 막대를 이어 세우거나(stack) 바위 높이를 정한다(rock)
      let n = k.init || 1; const U = k.unit || 46,  gy = 560, x0 = 130, per = k.stick, hOf = () => k.rock ? n : n * per[0], wOf = () => k.rock ? n * per[1] / per[0] : n * per[1]; S.side = true; let hh = hOf(), ww = k.rock ? 0 : wOf(), shown = !k.rock;
      const draw = () => { $('pz-controls').innerHTML = dial('n', k.rock ? '바위 높이' : '이어 세운 막대', n + (k.rock ? '칸' : '개')) + `<div class="hm-eq"><span class="blu">높이 ${hOf()}칸</span> → <span class="org">그림자 ${shown ? num(wOf()) : '?'}칸</span></div><div class="tip">${k.tip}</div>`; bind(d => { if (k.rock) { if (busy) return; shown = false; ww = 0; } n = clamp(n + (d === 'n+' ? 1 : -1), 1, k.max); draw(); }); };
      let busy = false; S.keyAdj = (dx, dy) => { const d = dy || dx; if (d && !busy) { if (k.rock) { shown = false; ww = 0; } n = clamp(n + d, 1, k.max); draw(); } };
      S.draw = t => { hh += (hOf() - hh) * 0.16; ww += ((shown ? wOf() : 0) - ww) * (k.rock ? 0.07 : 0.16); const gr = g.createLinearGradient(0, 0, 0, gy); gr.addColorStop(0, k.rock ? '#f4c98a' : '#bfe3ee'); gr.addColorStop(1, '#fbeecb'); g.fillStyle = gr; g.fillRect(8, 8, W - 16, gy - 8); g.fillStyle = k.rock ? '#4f8fa8' : '#b98a55'; g.fillRect(8, gy, W - 16, HH - gy);
        const slope = hOf() / wOf(), sunx = 66, suny = k.rock ? 150 : 62; g.fillStyle = '#ffcf3f'; g.strokeStyle = '#d4860b'; g.lineWidth = 4; g.beginPath(); g.arc(sunx, suny, 30, 0, 6.3); g.fill(); g.stroke();
        for (let i = -1; i < 6; i++) { const bx = x0 + i * 128 - 160; seg(bx, gy - 520, bx + 520 / slope, gy, 'rgba(255,196,60,0.28)', 7); }   // 나란한 햇살
        g.save(); g.beginPath(); g.rect(8, 8, W - 16, HH - 16); g.clip();
        for (let i = 1; i <= 14; i++) seg(x0 + i * U, gy, x0 + i * U, gy + 10, '#3a2410', 2);
        g.fillStyle = 'rgba(25,20,45,0.55)'; g.beginPath(); g.moveTo(x0, gy + 3); g.lineTo(x0 + ww * U, gy + 3); g.lineTo(x0 + ww * U - 6, gy + 26); g.lineTo(x0 - 8, gy + 26); g.closePath(); g.fill();
        g.fillStyle = 'rgba(255,214,90,0.25)'; g.beginPath(); g.moveTo(x0, gy); g.lineTo(x0, gy - hh * U); g.lineTo(x0 + ww * U, gy); g.closePath(); g.fill();
        if (k.rock) { g.fillStyle = '#7b6b5d'; g.strokeStyle = '#2f2018'; g.lineWidth = 4; g.beginPath(); g.moveTo(x0 - 74, gy); g.lineTo(x0 - 52, gy - hh * U * 0.72); g.lineTo(x0 - 14, gy - hh * U); g.lineTo(x0, gy - hh * U); g.lineTo(x0 + 4, gy); g.closePath(); g.fill(); g.stroke(); for (let i = 1; i <= Math.round(hh); i++) seg(x0 - 12, gy - i * U, x0, gy - i * U, '#fff3cf', 3); }
        else for (let i = 0; i < Math.ceil(hh / per[0] - 0.02); i++) { const y1 = gy - Math.min(hh, i * per[0]) * U, y2 = gy - Math.min(hh, (i + 1) * per[0]) * U; seg(x0, y1 - 2, x0, y2 + 2, '#6b3d1c', 13); for (let j = 0; j < per[0]; j++) seg(x0 - 6, y1 - j * U - U / 2, x0 + 6, y1 - j * U - U / 2, '#f2c14e', 3); g.fillStyle = '#c8281e'; g.beginPath(); g.arc(x0, y2, 7, 0, 6.3); g.fill(); }
        if (shown) seg(x0, gy - hh * U, x0 + ww * U, gy, '#d4860b', 5);
        if (!shown) { const a = per, bx = x0 + U * 0.7; seg(bx, gy, bx, gy - a[0] * U, '#6b3d1c', 9); seg(bx, gy - a[0] * U, bx + a[1] * U, gy, 'rgba(200,40,30,0.85)', 4, [8, 6]); seg(bx, gy + 4, bx + a[1] * U, gy + 4, '#3a2410', 7); big(`막대 ${a[0]}칸`, bx + 12, gy - a[0] * U - 6, '#a5271a', 19); big(`그림자 ${a[1]}칸`, bx + a[1] * U / 2, gy + 46, '#a5271a', 19, 'center'); }
        else if (n > 1 || k.rock) { const a = k.rock ? per : per; seg(x0 + ww * U - a[1] * U, gy, x0 + ww * U - a[1] * U, gy - a[0] * U, 'rgba(200,40,30,0.8)', 4, [8, 6]); }   // 큰 세모 속에 들어 있는 처음 세모: 모양이 같다
        big(`높이 ${hOf()}칸`, x0 + 16, gy - hh * U + 10, '#1f6ea8', 25); if (shown) big(`${num(wOf())}칸`, x0 + ww * U / 2, gy + 46, '#a03c05', 25, 'center');
        const fx = x0 + k.goal * U; g.setLineDash([9, 7]); seg(fx, gy - 74, fx, gy + 26, '#0d7a63', 5); g.setLineDash([]); g.fillStyle = shown && Math.abs(wOf() - k.goal) < 0.01 ? '#17a07f' : '#ffc533'; g.strokeStyle = '#3a200c'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(fx, gy - 76); g.lineTo(fx + 42, gy - 62); g.lineTo(fx, gy - 46); g.closePath(); g.fill(); g.stroke(); big(k.goalName, Math.min(fx, W - 150), gy - 96, '#0d5a45', 21, 'center');
        if (!k.rock) { g.fillStyle = '#fff3cf'; g.strokeStyle = '#7a4a1c'; g.lineWidth = 3; g.fillRect(W - 214, 30, 184, 52); g.strokeRect(W - 214, 30, 184, 52); big(`막대 하나 ${per[0]}칸 → ${per[1]}칸`, W - 122, 56, '#4a2c12', 18, 'center'); } g.restore(); };
      const deeper = () => { const q = k.more; if (!q) { S.side = false; return right(); } S.keyAdj = null; Sound.sfx('success', 0.6); $('pz-mission').innerHTML = q.mission; $('pz-controls').innerHTML = `<div class="hm-eq">${q.eq}</div>` + pick(q.opts); say('dot', q.prompt, null, true);
        opts(q.opts, q.ok, () => { n = q.n; say('dot', q.good, null, true); setButtons([{ label: k.go, primary: true, fn: () => { S.side = false; right(); } }]); }, q.hint, q.tell); };
      draw(); setButtons([{ label: k.btn || '이만큼!', primary: true, fn: async () => { if (busy || idle() || k.rock && shown) return; if (k.rock) { busy = shown = true; draw(); Sound.sfx('page', 0.6); await gsleep(1500); busy = false; if (S0() !== S || S.over) return; } const d = wOf() - k.goal; if (Math.abs(d) < 0.01) return deeper(); wrong(d < 0 ? `그림자가 ${num(wOf())}칸. ${num(-d)}칸 모자란다. ${k.short}` : `그림자가 ${num(wOf())}칸. ${num(d)}칸 길다. ${k.long}`); } }]); return true;
    }
    if (k.type === 'sails') {   // 네모 돛 둘을 합쳐 긴 변의 네모 돛을 만든다
      let n = k.init; const U = 54, a = k.a, b = k.b, need = a * a + b * b, cx = 20 + b * U + 18, cy = 40 + (a + b) * U; S.side = true; let ok = false, pour = 0; const ux = a / Math.hypot(a, b), uy = -b / Math.hypot(a, b);
      const note = () => { const d = n * n - need; if (pour < Math.min(need, n * n)) return '채우는 중…'; return d === 0 ? '<b class="grn">딱 맞는다!</b>' : d < 0 ? `조각이 <b>${-d}장 남는다</b>` : `빈칸이 <b>${d}칸</b> 생긴다`; };
      const draw = () => { pour = 0; $('pz-controls').innerHTML = dial('n', '큰 네모 돛 한 변', n + '칸') + `<div class="hm-eq"><span class="org">${a} × ${a} = ${a * a}장</span> + <span class="blu">${b} × ${b} = ${b * b}장</span></div><div class="measure"><span>큰 돛 ${n} × ${n} = ${n * n}장</span><b>${note()}</b></div><div class="tip">두 네모 돛의 조각을 하나도 안 남기고, 빈칸도 없이 채워라.</div>`; bind(d => { n = clamp(n + (d === 'n+' ? 1 : -1), 3, 7); draw(); }); };
      S.keyAdj = (dx, dy) => { const d = dx || dy; if (d) { n = clamp(n + d, 3, 7); draw(); } };
      const cell = (x, y, vx, vy, wx, wy, col) => { g.beginPath(); g.moveTo(x, y); g.lineTo(x + vx, y + vy); g.lineTo(x + vx + wx, y + vy + wy); g.lineTo(x + wx, y + wy); g.closePath(); g.fillStyle = col; g.fill(); g.strokeStyle = 'rgba(60,34,12,0.85)'; g.lineWidth = 2; g.stroke(); };
      S.draw = t => { pour = Math.min(need, pour + 0.6); const ne = document.querySelector('#pz-controls .measure b'), nt = note(); if (ne && S.side && ne.dataset.t !== nt) { ne.dataset.t = nt; ne.innerHTML = nt; } g.fillStyle = '#e9d5a4'; g.fillRect(8, 8, W - 16, HH - 16); g.save(); g.beginPath(); g.rect(8, 8, W - 16, HH - 16); g.clip();
        for (let i = 0; i < a; i++) for (let j = 0; j < a; j++) cell(cx + i * U, cy + j * U, U, 0, 0, U, '#f0a25a'); for (let i = 0; i < b; i++) for (let j = 0; j < b; j++) cell(cx - (i + 1) * U, cy - (j + 1) * U, U, 0, 0, U, '#8cc4e8');
        // 긴 변 위의 큰 돛: 오른쪽 아래 모서리(옆 변 끝)에서 위 변 끝 쪽으로 n칸
        const px = cx + a * U, py = cy, vx = -ux * U, vy = uy * U, wx = -uy * U, wy = -ux * U; for (let i = 0; i < n * n; i++) { const r = Math.floor(i / n), q = i % n, f = i < pour && i < need; cell(px + vx * q + wx * r, py + vy * q + wy * r, vx, vy, wx, wy, !f ? 'rgba(255,255,255,0.35)' : i < a * a ? '#f0a25a' : '#8cc4e8'); }
        g.fillStyle = 'rgba(255,240,190,0.95)'; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + a * U, cy); g.lineTo(cx, cy - b * U); g.closePath(); g.fill(); seg(cx, cy, cx + a * U, cy, '#c8620e', 7); seg(cx, cy, cx, cy - b * U, '#1f6ea8', 7); seg(cx + a * U, cy, cx, cy - b * U, '#d4860b', 7); g.strokeStyle = '#4a2c12'; g.lineWidth = 3; g.strokeRect(cx, cy - 20, 20, 20);
        big(`옆 ${a}칸`, cx + a * U / 2, cy - 14, '#a03c05', 20, 'center'); big(`위 ${b}칸`, cx + 8, cy - b * U * 0.36, '#1f6ea8', 20); if (n * n < need) big(`남은 조각 ${need - n * n}장`, 30, 40, '#c8281e', 24); g.restore(); };
      const deeper = () => { const q = k.more; S.keyAdj = null; Sound.sfx('success', 0.6); $('pz-mission').innerHTML = q.mission; $('pz-controls').innerHTML = `<div class="hm-eq">${q.eq}</div>` + pick(q.opts); say('dot', q.prompt, null, true); opts(q.opts, q.ok, () => { say('dot', q.good, null, true); setButtons([{ label: k.go, primary: true, fn: () => { S.side = false; right(); } }]); }, q.hint, q.tell); };
      draw(); setButtons([{ label: '이 돛이다!', primary: true, fn: () => { if (idle()) return; if (n * n === need) return deeper(); wrong(n * n < need ? `조각이 ${need - n * n}장 남았다. 더 큰 네모가 필요하다.` : `빈칸이 ${n * n - need}칸 생겼다. 조각이 모자란다. 더 작은 네모로.`); } }]); return true;
    }
    if (k.type === 'rope') {   // 절벽 높이와 옆 거리로 밧줄 길이를 정한다. 한 번만 자를 수 있다
      let n = k.init, miss = 0, cutAt = 0; const U = 42, gy = 580, xc = 540, xs = xc - k.w * U; S.side = true; const need = k.h * k.h + k.w * k.w;
      const draw = () => { $('pz-controls').innerHTML = dial('n', '밧줄', n + '칸') + `<div class="hm-eq">${miss ? `<span class="blu">${k.h * k.h}장</span> + <span class="org">${k.w * k.w}장</span> = ?` : `<span class="blu">높이 ${k.h}칸</span> · <span class="org">옆 ${k.w}칸</span>`}</div><div class="measure"><span>밧줄 네모</span><b>${n} × ${n}${miss ? ` = ${n * n}장` : ''}</b></div><div class="tip">${k.tip}</div>`; bind(d => { if (cutAt < 0) return; cutAt = 0; n = clamp(n + (d === 'n+' ? 1 : -1), 8, 18); draw(); }); };
      S.keyAdj = (dx, dy) => { const d = dx || dy; if (d && cutAt >= 0) { cutAt = 0; n = clamp(n + d, 8, 18); draw(); } };
      S.draw = t => { const gr = g.createLinearGradient(0, 0, 0, gy); gr.addColorStop(0, '#5a3f63'); gr.addColorStop(1, '#f0a668'); g.fillStyle = gr; g.fillRect(8, 8, W - 16, gy - 8); g.fillStyle = '#2f5f7d'; g.fillRect(8, gy, W - 16, HH - gy - 8); const L = Math.hypot(k.h, k.w), vx = k.w / L, vy = -k.h / L, top = gy - k.h * U;
        g.fillStyle = '#6d5b52'; g.strokeStyle = '#2a1a14'; g.lineWidth = 5; g.beginPath(); g.moveTo(xc, gy); g.lineTo(xc, top); g.lineTo(W - 10, top - 8); g.lineTo(W - 10, gy); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#8f8a84'; g.fillRect(xc + 40, top - 34, 52, 32); g.strokeRect(xc + 40, top - 34, 52, 32);
        for (let i = 1; i < k.h; i++) seg(xc, gy - i * U, xc + 10, gy - i * U, '#fff3cf', 2); [[1, 0.4], [1.7, 0.2], [2.6, 0.45], [3.5, 0.25], [4.2, 0.4]].forEach(([x, r]) => { g.fillStyle = '#3c3230'; g.beginPath(); g.ellipse(xs + x * U + 10, gy + 6, r * U, 14, 0, 3.14, 6.3); g.fill(); });
        g.fillStyle = '#2b1a10'; g.beginPath(); g.moveTo(xs - 66, gy - 16); g.lineTo(xs + 16, gy - 16); g.lineTo(xs + 2, gy + 14); g.lineTo(xs - 54, gy + 14); g.closePath(); g.fill(); seg(xs - 28, gy - 16, xs - 28, gy - 92, '#4a2a12', 6); g.fillStyle = '#f2ead2'; g.fillRect(xs - 56, gy - 84, 52, 46);
        seg(xs, gy, xc, gy, '#ff9a4a', 5); seg(xc, gy, xc, top, '#7cc8ff', 6); seg(xs, gy, xc, top, 'rgba(255,255,255,0.35)', 3, [8, 8]); if (cutAt) { const e = n * U * clamp((performance.now() - Math.abs(cutAt)) / 1000, 0, 1); seg(xs, gy, xs + vx * e, gy + vy * e, '#ffd76a', 7); g.fillStyle = '#e8e4da'; g.beginPath(); g.arc(xs + vx * e, gy + vy * e, 9, 0, 6.3); g.fill(); } else { g.strokeStyle = '#ffd76a'; g.lineWidth = 6; for (let i = 0; i < 4; i++) { g.beginPath(); g.ellipse(xs - 6, gy - 22 - i * 8, 26, 9, 0, 0, 6.3); g.stroke(); } }
        big(`높이 ${k.h}칸`, xc + 18, gy - k.h * U * 0.45, '#1f6ea8', 24); big(`옆 ${k.w}칸`, (xs + xc) / 2, gy + 34, '#a03c05', 24, 'center'); big(cutAt ? `밧줄 ${n}칸` : '밧줄 ?칸', xs + vx * k.h * 0.45 * U - 24, gy + vy * k.h * 0.45 * U, '#8a4f00', 24, 'right'); };
      draw(); setButtons([{ label: '여기서 자른다!', primary: true, fn: async () => { if (cutAt || idle()) return; cutAt = -performance.now(); Sound.sfx('chain', 0.8); Pad.rumble('fire'); await gsleep(1500); if (S0() !== S || S.over) return; if (n * n === need) { S.side = false; return right(); } cutAt = -cutAt; miss++; draw(); wrong((n * n < need ? '짧다! 꼭대기에 못 닿는다.' : '너무 길다! 늘어진 밧줄은 폭풍에 엉킨다.') + ` 높이 네모는 <b>${k.h * k.h}장</b>, 옆 네모는 <b>${k.w * k.w}장</b>. 더하면 밧줄 네모다!`); } }]); return true;
    }
    return false;
  }

  // ---------- 회상 그림 ----------
  function figure(id, step, k, q, { ln, dot, tx, ink, red, grn }) {
    const amb = '#b05c00', blu = '#1f6ea8';
    const sha = (x, gy, h, w, u) => { q.fillStyle = 'rgba(40,30,60,0.35)'; q.fillRect(x, gy, w * u, 9); ln(x, gy, x, gy - h * u, '#6b3d1c', 9); ln(x, gy - h * u, x + w * u, gy, amb, 4); };
    if (id === 'shade') { const gy = 240, u = 20; ln(20, gy, 540, gy, ink, 3); q.fillStyle = '#ffcf3f'; q.beginPath(); q.arc(44, 44, 22, 0, 6.3); q.fill(); sha(80, gy, 3, 2, u); tx('막대 3', 72, gy - 78, blu, 15); tx('그림자 2', 100, gy + 28, amb, 15); if (step >= 1) { sha(190, gy, 6, 4, u); tx('6', 176, gy - 60, blu, 18); tx('4', 230, gy + 28, amb, 18); } if (step >= 2) { sha(340, gy, 9, 6, u); tx('9', 326, gy - 90, blu, 18); tx('6', 400, gy + 28, amb, 18); } if (step >= 3) tx('크기만 다르고 모양은 같다', 390, 40, red, 20); return; }
    if (id === 'sails') { const u = 21, cx = 200, cy = 196, sq = (x, y, n, col, m) => { for (let i = 0; i < n * n; i++) { if (i >= m) return; q.fillStyle = col; q.strokeStyle = ink; q.lineWidth = 1.5; q.fillRect(x + (i % n) * u, y + Math.floor(i / n) * u, u, u); q.strokeRect(x + (i % n) * u, y + Math.floor(i / n) * u, u, u); } }; sq(cx, cy, 3, '#f0a25a', 9); sq(cx - 4 * u, cy - 4 * u, 4, '#8cc4e8', 16); ln(cx, cy, cx + 3 * u, cy, amb, 5); ln(cx, cy, cx, cy - 4 * u, blu, 5); ln(cx + 3 * u, cy, cx, cy - 4 * u, '#d4860b', 5); tx('9장', cx + 31, cy + 78, amb, 17); tx('16장', cx - 42, cy + 18, blu, 17);
      if (step >= 1) { const m = step === 1 ? Math.floor(25 * k) : 25; for (let i = 0; i < 25; i++) { q.fillStyle = i >= m ? 'rgba(255,255,255,0.4)' : i < 9 ? '#f0a25a' : '#8cc4e8'; q.strokeStyle = ink; q.lineWidth = 1.5; q.fillRect(380 + (i % 5) * u, 88 + Math.floor(i / 5) * u, u, u); if (step >= 2) q.strokeRect(380 + (i % 5) * u, 88 + Math.floor(i / 5) * u, u, u); } q.strokeStyle = ink; q.lineWidth = 4; q.strokeRect(380, 88, 5 * u, 5 * u); tx('?', 352, 142, red, 30); if (step < 2) tx('한 변이 몇 칸일까?', 432, 62, red, 19); } if (step >= 2) { tx('25장', 432, 214, grn, 19); tx('한 변이 5!', 432, 62, red, 21); } if (step >= 3) tx('짧은 두 변의 네모 = 긴 변의 네모', 390, 252, red, 17); return; }
    if (id === 'low') { const gy = 240, u = 34, w = step === 0 ? 1.4 : step === 1 ? 1.4 + 1.6 * k : 3; ln(20, gy, 540, gy, ink, 3); const sy0 = step === 0 ? 40 : step === 1 ? 40 + 70 * k : 110; q.fillStyle = '#ffb43f'; q.beginPath(); q.arc(48, sy0, 24, 0, 6.3); q.fill(); sha(150, gy, 2, w, u); sha(330, gy, 4, w * 2, u * 0.8); tx('막대', 132, gy - 44, blu, 16); tx('돛대', 312, gy - 74, blu, 16); if (step >= 2) { tx('해가 낮아지면 그림자가 길어진다', 330, 34, red, 19); } if (step >= 3) tx('그래도 둘의 모양은 서로 같다', 330, 64, grn, 18); return; }
    if (id === 'knots') { const u = 38, cx = 170, cy = 214; const p = [[cx, cy], [cx + 3 * u, cy], [cx, cy - 4 * u]]; if (step === 0) { const n = 12; for (let i = 0; i <= n; i++) { if (i) ln(60 + (i - 1) * 36, 140, 60 + i * 36, 140, '#a9793c', 6); dot(60 + i * 36, 140, 7, i % 12 ? amb : red); } tx('똑같은 간격으로 열두 칸', 280, 90, ink, 19); return; } ln(...p[0], ...p[1], '#a9793c', 6); ln(...p[0], ...p[2], '#a9793c', 6); ln(...p[1], ...p[2], '#a9793c', 6); for (let i = 0; i <= 3; i++) dot(cx + i * u, cy, 6, amb); for (let i = 1; i <= 4; i++) dot(cx, cy - i * u, 6, blu); for (let i = 1; i < 5; i++) dot(cx + 3 * u * (1 - i / 5), cy - 4 * u * i / 5, 6, red); tx('3', cx + 57, cy + 24, amb, 20); tx('4', cx - 24, cy - 76, blu, 20); tx('5', cx + 80, cy - 86, red, 20); if (step >= 2) { q.strokeStyle = red; q.lineWidth = 4; q.strokeRect(cx, cy - 22, 22, 22); tx('모서리가 똑바로 섰다!', 410, 110, red, 20); } if (step >= 3) tx('네모 9 + 네모 16 = 네모 25', 410, 150, grn, 18); }
  }
  return { lanes: () => null, ending: () => false, onEvent, hold, ships, labels, chart, step, reset, over, shades, barOver: shadeOver, barView, twin, aim, fire, twinStep, twinOver, view, endView, preyView, cineView, cineOver, fx, drawAfter, control, figure, figs: ['shade', 'sails', 'low', 'knots'], gauge, HS };
};
