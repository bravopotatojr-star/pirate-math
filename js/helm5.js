// 5장 「별을 재는 밤」의 항해 엔진. helm.js가 불러 쓴다: 각도판(올려다본 각), 들키지 않는 각, 각과 칸으로 가는 길, 등불 쏘기
// H: helm.js가 넘겨주는 도구 상자(helm3.js, helm4.js와 같다). 항해 설정에 eng: 5가 있으면 이 파일이 일한다
window.HELM5 = H => {
  const { $, MIN, W, XMIN, XMAX, YMIN, YMAX, FONT, sx, sy, clamp, num, say, ask, dial, label, drawMark, bigText, setButtons, gsleep } = H;
  const ORG = '#ff9a4a', BLU = '#7cc8ff', GLD = '#ffd76a', WHT = '#fff3cf', RED = '#ff8a6a', TEAL = '#5fe8c4';
  const penal = s => ` <i class="pen">시계 +${s}초</i>`, S0 = () => H.S(), now = () => performance.now();
  const T3 = (x, y, h, text, color, more) => Object.assign({ type: 'text', pts: [[x, y, h]], text, color, size: 24 }, more);
  const L3 = (pts, color, w, more) => Object.assign({ type: 'line', pts, color, w }, more);
  const R2D = 180 / Math.PI, degOf = (d, h) => Math.atan2(h, d) * R2D, wrapA = a => { while (a > Math.PI) a -= 6.2832; while (a < -Math.PI) a += 6.2832; return a; };
  // 게임에서 쓰는 각과 높이 ÷ 거리. 45도만 꼭 맞고 나머지는 '거의'다
  const RT = { 14: 1 / 4, 27: 1 / 2, 37: 3 / 4, 45: 1, 53: 4 / 3 }, VEC = { 14: [0.97, 0.243], 27: [0.894, 0.447], 37: [0.8, 0.6], 45: [0.707, 0.707], 53: [0.6, 0.8] };

  // ---------- 등대와 각 ----------
  // 지금 재고 있는 등대: 틈 찾기에서는 차례대로, 숨기에서는 가장 크게 올려다보이는 것
  function cur() {
    const S = S0(), c = S.cfg, b = S.boat; if (!c.towers) return null; let i = c.gaps ? Math.min(S.gi || 0, c.towers.length - 1) : 0;
    if (c.keep) c.towers.forEach((q, j) => { if (q.h / Math.hypot(q.x - b.x, q.y - b.y) > c.towers[i].h / Math.hypot(c.towers[i].x - b.x, c.towers[i].y - b.y)) i = j; });
    const q = c.towers[i], d = Math.hypot(q.x - b.x, q.y - b.y); return { i, q, d, ang: degOf(d, q.h) };
  }
  // 배와 등대 사이에 선 세모. 거리·높이는 아는 것만 적는다
  function sight(bx, by, q, o = {}) {
    const dx = q.x - bx, dy = q.y - by, d = Math.hypot(dx, dy), ux = dx / d, uy = dy / d, a = Math.atan2(q.h, d), out = [], col = o.color || GLD, r = Math.min(1.1, d * 0.4);
    out.push(L3([[bx, by, 0.06], [q.x, q.y, 0.06]], ORG, 5, { dash: o.dist ? null : [9, 9] }), L3([[q.x, q.y, 0.05], [q.x, q.y, q.h]], BLU, 6), L3([[bx, by, 0.06], [q.x, q.y, q.h]], col, 5, { glow: true }));
    const arc = []; for (let i = 0; i <= 10; i++) { const t = a * i / 10; arc.push([bx + ux * Math.cos(t) * r, by + uy * Math.cos(t) * r, 0.06 + Math.sin(t) * r]); } out.push(L3(arc, WHT, 4));
    if (o.words !== false) out.push(T3(bx + ux * r * 1.25, by + uy * r * 1.25, r * 0.42, (o.ang || Math.round(a * R2D)) + '도', '#ffffff', { size: o.z || 28, dx: 30 }), T3(q.x, q.y, q.h * 0.55, o.height || `높이 ${q.h}칸`, BLU, { size: o.z || 28, dx: 78 * (o.side || 1) }), T3(bx + dx / 2, by + dy / 2, 0.05, o.dist || '거리 ?칸', ORG, { size: o.z || 28, dy: 40 }));
    return out;
  }
  function over() {
    const S = S0(), c = S.cfg, b = S.boat, out = [], k = cur();
    if (k && !(c.keep && k.d > 9)) { const bad = c.keep && k.ang > 27.6, q = k.q; out.push(L3([[b.x, b.y, 0.5], [q.x, q.y, q.h]], bad ? '#ff5a3c' : c.keep ? TEAL : GLD, bad ? 5 : 3, { glow: true, dash: [3, 10] }), T3(q.x, q.y, q.h + 0.1, `${c.keep ? '재는 등대 · ' : ''}높이 ${c.hide && !S.known ? '?' : q.h}칸`, BLU, { size: 23, dy: -14, keepX: true })); }
    if (c.gaps && S.phase === 'run') { const G = c.gaps[S.gi || 0]; if (G) G.opens.forEach(x => { const dd = Math.hypot(x - b.x, G.y - b.y), nr = G.opens.every(o => Math.abs(o - b.x) >= Math.abs(x - b.x)); if (dd < (nr ? 3.6 : 2.6)) out.push(T3(x, G.y, 0.42, S.bads && S.bads[(S.gi || 0) + '|' + x] ? '✕ 얕다' : '틈 ▼', S.bads && S.bads[(S.gi || 0) + '|' + x] ? RED : WHT, { size: nr ? 30 : 19 })); }); }
    if (c.log) out.push(...logOver());
    return out;
  }
  function logOver() {
    const S = S0(), c = S.cfg, L = c.log[S.wp], out = []; if (!L) return out; const [vx, vy] = VEC[L.a], n = Math.floor(S.legD || 0), P = S.legP || (S.legP = []);
    if (!S.quiz && !S.pend) for (let i = 0; i < P.length; i++) out.push({ type: 'dot', pts: [[P[i][0], P[i][1], 0.06]], color: GLD, r: 6, glow: true }, T3(P[i][0], P[i][1], 0.06, i + 1 + '칸', GLD, { size: 21, dx: 34, dy: 4 }));
    if (S.quiz) { const Q = S.quiz, m = Q.reach || n; out.push(L3([[L.x, L.y, 0.06], [L.x + vx * m, L.y + vy * m, 0.06]], GLD, 7, { glow: true }), L3([[L.x, L.y, 0.05], [L.x + vx * m, L.y, 0.05]], ORG, 5, { dash: [9, 9] }), L3([[L.x + vx * m, L.y, 0.05], [L.x + vx * m, L.y + vy * m, 0.05]], BLU, 5, { dash: [9, 9] }), T3(L.x + vx * m / 2, L.y, 0.05, '옆 ?칸', ORG, { dy: 34 }), T3(L.x + vx * m, L.y + vy * m / 2, 0.05, '위 ?칸', BLU, { dx: 52 }), T3(L.x + vx * m / 2, L.y + vy * m / 2, 0.06, m + '칸', GLD, { dx: -44, dy: -8 }), T3(L.x, L.y, 0.06, L.a + '도', '#ffffff', { size: 22, dx: 62, dy: -8 })); }
    return out;
  }
  // 각도판: 밤에는 해도 대신 이것을 본다
  let qg = null;
  function quad() {
    const S = S0(), c = S.cfg; let el = $('hm-quad'); if (!el) { el = document.createElement('canvas'); el.id = 'hm-quad'; el.width = 480; el.height = 420; $('puzzle').appendChild(el); (el.height !== 420 && (el.height = 420)), qg = el.getContext('2d'); }
    const on = S.mode === 'pilot' && (S.phase === 'run' || S.phase === 'ready') && (c.towers || c.log) && !S.quiz && !S.pend; el.className = on ? 'on' : ''; if (!on) return;
    const g = qg, k = cur(), L = c.log && c.log[S.wp], ang = L ? S.boat.th * R2D : k.ang, goal = L ? L.a : c.gaps ? c.gaps[0].ang : 0; S.qa = S.qa == null ? ang : S.qa + wrapA((ang - S.qa) / R2D) * R2D * 0.18; const A = L ? S.qa : clamp(S.qa, 0, 89), ok = L ? Math.abs(A - goal) < 5 : c.gaps ? Math.abs(A - goal) < 3.5 : c.keep ? A <= 27.6 : true;
    g.clearRect(0, 0, 480, 420); g.fillStyle = 'rgba(16,14,30,0.82)'; g.strokeStyle = '#c9973f'; g.lineWidth = 6; g.beginPath(); g.roundRect(4, 4, 472, 412, 26); g.fill(); g.stroke();
    const ox = 60, oy = 310, R = 250, P = (a, r) => [ox + Math.cos(a / R2D) * r, oy - Math.sin(a / R2D) * r];
    g.fillStyle = 'rgba(217,166,72,0.28)'; g.beginPath(); g.moveTo(ox, oy); g.arc(ox, oy, R, 0, -Math.PI / 2, true); g.closePath(); g.fill();
    if (c.keep) { g.fillStyle = 'rgba(255,80,50,0.38)'; g.beginPath(); g.moveTo(ox, oy); g.arc(ox, oy, R, -27.6 / R2D, -Math.PI / 2, true); g.closePath(); g.fill(); g.fillStyle = 'rgba(60,220,180,0.34)'; g.beginPath(); g.moveTo(ox, oy); g.arc(ox, oy, R, 0, -27.6 / R2D, true); g.closePath(); g.fill(); }
    if (goal) { g.strokeStyle = 'rgba(95,232,196,0.55)'; g.lineWidth = 26; g.beginPath(); g.arc(ox, oy, R - 8, -(goal - 4) / R2D, -(goal + 4) / R2D, true); g.stroke(); }
    g.strokeStyle = '#ffe2a0'; g.lineWidth = 4; g.beginPath(); g.arc(ox, oy, R, 0, -Math.PI / 2, true); g.lineTo(ox, oy); g.closePath(); g.stroke();
    for (let a = 0; a <= 90; a += 5) { const p = P(a, R), q = P(a, a % 15 ? R - 12 : R - 22); g.lineWidth = 3; g.beginPath(); g.moveTo(...p); g.lineTo(...q); g.stroke(); }
    g.textAlign = 'center'; g.textBaseline = 'middle'; [14, 27, 37, 45].concat(L ? [53] : []).forEach(a => { const p = P(a, R + 28); const hot = a === goal || c.keep && a === 27; g.font = `700 ${hot ? 40 : 23}px ` + FONT; g.fillStyle = hot ? '#7dffd0' : '#c9b98a'; g.fillText(a, ...p); });
    const p = P(A, R + 6); g.strokeStyle = ok ? '#7dffd0' : c.keep ? '#ff7a5c' : '#ffd76a'; g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); g.moveTo(ox, oy); g.lineTo(...p); g.stroke(); g.fillStyle = '#fff3cf'; g.beginPath(); g.arc(ox, oy, 11, 0, 6.3); g.fill();
    g.font = '700 60px ' + FONT; g.fillStyle = g.strokeStyle; g.fillText(Math.round(A) + '도', 392, 62); if (c.keep) { g.font = '700 28px ' + FONT; g.fillStyle = '#ffb8a0'; g.fillText('들킴', ...P(56, 150)); g.fillStyle = '#a8ffe0'; g.fillText('안전', ...P(12, 170)); } g.font = '700 33px ' + FONT; g.fillStyle = '#ffe9b0'; g.fillText(L ? '뱃머리를 돌린 각' : '등대를 올려다본 각', 240, 346); g.font = '700 33px ' + FONT; g.fillStyle = L ? '#ffd76a' : '#9fd6ff'; g.fillText(L ? `달린 칸 ${Math.floor(S.legD || 0)} / ${L.n}` : `등대 높이 ${c.hide && !S.known ? '?' : k.q.h}칸`, 240, 387);
  }

  // ---------- 항해 중 매 순간 ----------
  function back(x, y, th, sec, text) { const S = S0(), b = S.boat; b.x = x; b.y = y; b.v = 0; S.throttle = 1; if (th != null) b.th = b.vh = th; S.py = y; S.shake = 1.4; S.flash = 0.35; S.spray = 1; S.time += sec / 60; S.bumps = (S.bumps || 0) + 1; S.msgHold = 0; Sound.impact(true); Pad.rumble('crash'); S.trail.push([x, y]); say('seojin', text + penal(sec), null, true, 2); }
  function step(dt, t, ox) {
    const S = S0(), c = S.cfg, b = S.boat, f = S.fx3 || (S.fx3 = []); for (let i = f.length - 1; i >= 0; i--) { f[i].age += dt; if (f[i].age > 1.6) f.splice(i, 1); }
    const oy = S.py == null ? b.y : S.py; S.py = b.y;
    if (c.gaps) gapStep(oy); if (c.keep) keepStep(dt); if (c.log) logStep(dt, ox, oy);
    (c.asks || []).forEach((q, i) => { if (S.askDone[i] || S.quiz || S.pend) return; if (q.wp != null && S.wp !== q.wp || q.d != null && !((S.legD || 0) >= q.d) || q.x != null && !(q.dir < 0 ? b.x <= q.x : b.x >= q.x) || q.y != null && !(q.ydir < 0 ? b.y <= q.y : b.y >= q.y)) return; S.askDone[i] = 1;
      if (q.kick) { b.th += q.kick; b.vh = b.th; S.spray = 1; S.shake = 1.1; S.flash = 0.25; Sound.impact(false); Sound.sfx('creak', 0.7, 1.1); Pad.rumble('gust'); S.msgHold = 0; say(q.say.who, q.say.text, q.say.name, false, 2); return; }
      if (q.say) say(q.say.who, q.say.text, q.say.name, false, 2); if (q.slow) b.v *= 0.4;
      ask(Object.assign({}, q, { done: () => { if (q.know) S.known = 1; if (q.after) say(q.after.who, q.after.text, q.after.name, false, 2); } }), q.look || null); });
  }
  // 바위 띠의 틈 셋 가운데 하나만 깊다. 어느 틈인지는 등대를 올려다본 각이 알려 준다
  function gapStep(oy) {
    const S = S0(), c = S.cfg, b = S.boat, i = S.gi || 0, G = c.gaps[i]; if (!G || !(oy < G.y && b.y >= G.y)) return; const x = G.opens.reduce((p, q) => Math.abs(q - b.x) < Math.abs(p - b.x) ? q : p), q = c.towers[i], a = Math.round(degOf(Math.hypot(q.x - x, q.y - G.y), q.h));
    if (x === G.good) { S.gi = i + 1; const w = c.route[S.wp]; w.hidden = false; c.route.forEach(r => { r.hidden = r.hidden && S.gi < c.gaps.length && r !== w; }); S.cp = { wp: S.wp, time: S.time, dist: S.dist, x: b.x, y: b.y + 0.2, trail: S.trail.slice(), name: '지나온 틈', gi: S.gi }; Sound.sfx('success', 0.6); Pad.rumble('yes'); bigText('빠져나왔다!'); S.msgHold = 0; say('dot', G.yes, null, false, 2); return; }
    S.bads[i + '|' + x] = 1; S.picks++; G.bad = (G.bad || 0) + 1; const hint = `얕다! 바닥에 걸렸다! 이 틈에서는 <b>${a}도</b>였다. ` + (a < G.ang ? `${G.ang}도보다 작으면 아직 <b>멀다</b>!` : `${G.ang}도보다 크면 너무 <b>가깝다</b>!`);
    if (G.bad > 1) return H.over(hint, `등대 높이가 <b>${q.h}칸</b>이다. 45도면 거리도 똑같이 <b>${q.h}칸</b>! 각도판이 45도를 가리키는 틈으로 들어간다.`);
    back(x - Math.sign(q.x - x) * 0.7, G.y - 1.1, null, 10, hint + ' <i class="pen">한 번 더 틀리면 게임오버!</i>');
  }
  // 올려다본 각이 27도를 넘으면 순찰선 눈에 띈다
  function keepStep(dt) {
    const S = S0(), c = S.cfg, b = S.boat, k = cur(), bad = k.ang > 27.6; S.seen = clamp((S.seen || 0) + (bad ? 0.42 : -0.5) * dt, 0, 1); H4g('들킬<br>위험', S.seen, !bad && S.seen <= 0);
    if (bad) { S.beat = (S.beat || 0) - dt; if (S.beat <= 0) { S.beat = 0.45; Pad.rumble('bump', 0.3 + 0.7 * S.seen); Sound.blip(200); } if (!S.nearSaid) { S.nearSaid = true; say('dot', '각이 <b>27도</b>를 넘었다! 너무 가깝다! 등대에서 멀어져라!', null, false, 2); } } else if (S.seen < 0.1) S.nearSaid = false;
    if (S.seen >= 1) { const q = k.q, D = 2 * q.h + 0.9, ux = (b.x - q.x) / k.d, uy = (b.y - q.y) / k.d; S.seen = 0; S.nearSaid = false; Sound.bell(4, 0.8); back(q.x + ux * D, q.y + uy * D, null, 10, `들켰다! 높이 ${q.h}칸 등대는 각이 27도면 <b>${2 * q.h}칸</b>. 각을 더 작게 지켜라!`); }
  }
  function H4g(nm, k, off) { let el = $('hm-water'); if (!el) { el = document.createElement('div'); el.id = 'hm-water'; $('puzzle').appendChild(el); } if (el.dataset.n !== nm) { el.dataset.n = nm; el.innerHTML = `<span>${nm}</span><em><i></i></em>`; } el.className = off ? '' : 'on low' + (k > 0.5 ? ' hot' : ''); el.querySelector('i').style.height = Math.round(k * 100) + '%'; }
  // 구름 속: 뱃머리 각과 달린 칸 수만 가지고 간다
  function logStep(dt, ox, oy) {
    const S = S0(), c = S.cfg, b = S.boat, L = c.log[S.wp]; if (!L) return; if (S.legW !== S.wp) { S.legW = S.wp; S.legD = 0; S.legP = []; if (L.say && S.wp) { S.msgHold = 0; say(L.say.who, L.say.text, L.say.name, false, 2); } }
    const [vx, vy] = VEC[L.a], th = Math.atan2(vy, vx), al = (b.x - L.x) * vx + (b.y - L.y) * vy, off = (b.y - L.y) * vx - (b.x - L.x) * vy, n0 = Math.floor(S.legD); S.dial = { a: th - clamp(off * 0.5, -0.25, 0.25), tol: 0.09 }; S.legD = Math.max(S.legD, al); const n = Math.min(L.n, Math.floor(S.legD + 0.02));
    if (n > S.legP.length) { S.legP.push([b.x, b.y]); Sound.blip(420 + n * 40); Pad.rumble('yes'); bigText(n + '칸'); }
    if (S.wp === c.log.length - 1 && L.n - al < 1.7 && c.route[S.wp].hidden) { c.route[S.wp].hidden = false; S.msgHold = 0; say('dot', '보인다! 구름 속에 섬이다! 딱 맞았다!', null, false, 2); Sound.sfx('success', 0.6); }
    S.offT = (S.offT || 0) - dt; if (Math.abs(off) > 0.75 && S.offT <= 0) { S.offT = 5; say('seojin', `물길에서 옆으로 밀렸다! 나침반 <b>초록</b> 쪽으로 돌아왔다가 다시 <b>${L.a}도</b>!`, null, false, 2); }
    if (Math.abs(off) > 1.8 || al < -1.5) { const m = clamp(S.legP.length, 0, L.n - 1); back(L.x + vx * m, L.y + vy * m, th, 10, `길을 잃을 뻔했다! ${m}칸 자리에서 다시, <b>${L.a}도</b>!`); }
  }
  function reset(c) { const S = S0(); S.fx3 = []; S.py = null; S.qa = null; S.seen = 0; S.nearSaid = false; S.askDone = S.cp && S.askDone || {}; S.bads = {}; S.legW = null; S.legD = 0; S.legP = []; S.known = c.known ? 1 : S.known; S.beacon = 0; S.offT = 0; S.lit = 0; $('puzzle').classList.remove('twin'); if (c.gaps) c.gaps.forEach(G => { G.bad = 0; }); if (c.gaps && S.cp && S.cp.gi) c.route.slice(0, S.cp.wp + 1).forEach(r => { r.hidden = false; }); }
  // 밤 항해의 카메라: 조금 높은 데서 수평선을 보아, 배와 별과 등대 꼭대기가 함께 보인다
  function barView() { const S = S0(), b = S.boat, k = S.cfg.log ? null : cur(); S.camA = S.camA == null ? b.th : S.camA + wrapA(b.th - S.camA) * 0.045; const a = S.camA, cx = Math.cos(a), cy = Math.sin(a); let up = 0; if (k) { const f = Math.cos(wrapA(Math.atan2(k.q.y - b.y, k.q.x - b.x) - a)); up = clamp(f * 1.4, 0, 1) * clamp((k.ang - 16) / 34, 0, 1); }
    S.up = (S.up || 0) + (up - (S.up || 0)) * 0.03; const u = S.up; return { p: [b.x - cx * (2.5 + u * 1.6), 1.5 - u * 0.35, -(b.y - cy * (2.5 + u * 1.6))], l: [b.x + cx * 2, 0.75 + u * 1.25, -(b.y + cy * 2)], fov: 60 + u * 17, tau: 0.16 }; }

  // ---------- 다른 배 ----------
  const hold = () => null, onEvent = () => {};
  function ships() {
    const S = S0(), c = S.cfg, b = S.boat, out = []; if (!b) return out; if (S.gun && S.gun.tw && (S.phase === 'gun' || S.phase === 'rescue')) return lampShips(S.gun);
    if (S.quiz && S.quiz.side) return out;   // 옆에서 재 보는 물음에서는 순찰선을 치운다
    (c.cast || []).forEach(o => { if (o.orbit) { const a = (o.a0 || 0) + now() / 1000 * (o.w || 0.12), q = o.orbit; out.push(Object.assign({}, o, { x: q[0] + Math.cos(a) * q[2], y: q[1] + Math.sin(a) * q[2], yaw: a + Math.PI / 2 })); } else out.push(Object.assign({}, o)); }); return out;
  }
  function labels() { return ships().filter(o => o.name).map(o => ({ x: o.x, y: o.y, name: o.name, color: o.color, h: o.h || 0.85, far: S0().cfg.log ? 2.5 : 9 })); }
  function chart() { const S = S0(), c = S.cfg, g = H.g(); quad(); if (S.mode === 'control' || S.side) return;
    if (c.gaps) c.gaps.forEach(G => { seg(sx(XMIN), sy(G.y), sx(XMAX), sy(G.y), 'rgba(90,60,40,0.55)', 9, [10, 8]); g.strokeStyle = '#0d7a63'; g.lineWidth = 5; g.beginPath(); g.arc(sx(G.good), sy(G.y), 15, 0, 6.3); g.stroke(); });
    if (c.keep) c.towers.forEach(q => { g.strokeStyle = 'rgba(200,40,30,0.8)'; g.lineWidth = 4; g.setLineDash([9, 7]); g.beginPath(); g.arc(sx(q.x), sy(q.y), 2 * q.h * H.CELL, 0, 6.3); g.stroke(); g.setLineDash([]); label(`27도 = ${2 * q.h}칸`, sx(q.x), clamp(sy(q.y) + (q.y < 0 ? -2 : 2) * q.h * H.CELL + 6, 20, 560), '#ffb8a0'); });
    if (c.log && S.mode === 'after') c.log.forEach(L => { const [vx, vy] = VEC[L.a], x1 = L.x + vx * L.n, y1 = L.y + vy * L.n; seg(sx(L.x), sy(L.y), sx(x1), sy(L.y), '#c8620e', 4); seg(sx(x1), sy(L.y), sx(x1), sy(y1), '#1f6ea8', 4); label(`옆 ${Math.round(vx * L.n)}칸`, sx((L.x + x1) / 2), sy(L.y) + 8, '#ffc79a'); label(`위 ${Math.round(vy * L.n)}칸`, sx(x1) + 46, sy((L.y + y1) / 2) - 9, '#a9dcff'); label(`${L.a}도로 ${L.n}칸`, sx((L.x + x1) / 2) - 64, sy((L.y + y1) / 2) - 26, '#ffe08a'); });
  }

  // ---------- 해전: 등불 쏘기 (c.twin) ----------
  // 놈의 돛대 등불 높이와 올려다본 각으로 거리를 알아내, 포탄이 그 칸에서 터지게 맞춘다
  // 적의 대포: 높이, 각, 거리, 닿는 칸. 대장 배(3칸)와 14도는 배우기 전에 내지 않는다
  let duelAt = 0, raids = []; document.addEventListener('newchapter', () => { duelAt = 0; });
  const mix = () => { const f = Math.random() < 0.5, a = [[2, 45, 2, 3], [2, 27, 4, f ? 3 : 5]]; if (Math.random() < 0.5) a.reverse(); return a.concat([[2, 14, 8, f ? 10 : 5]]); };
  function raid(ri) { const S = S0(), G = S.gun, q = raids[(ri - 1) % raids.length], T = ri < 2 ? 1e6 : ri < 3 ? 14 : 12; G.inc = { h: q[0], ang: q[1], D: q[2], n: q[3], hit: q[2] <= q[3], t: T, T, at: now() }; G.cut = 2; Sound.bell(3, 0.7); Pad.rumble('warn'); ui(); say('seojin', '저쪽 배가 우리를 겨눈다! 이번 대포는 <b>' + q[3] + '칸</b>까지 날아와! 거리를 셈해서, 닿으면 피해!', null, true, 2); return new Promise(res => { G.incEnd = res; }); }
  async function twin(c) {
    const S = S0(), K = c.twin, th = Math.PI / 2; S.boat = { x: K.us[0], y: K.us[1], th, vh: th, v: 0 }; S.throttle = 0; S.battle = null; S.dial = S.back = null; S.wp = 0; S.trail = [];
    const G = S.gun = { tw: true, K, ri: 0, a: 5, fx: [], miss: 0, taken: 0, waste: 0, shots: 0, hp: K.rounds.length, off: 0, state: 'wait', cut: 3, D: K.rounds[0].R, h: K.rounds[0].h };
    c.marks = (c.gunMarks || []).slice(); S.use3d = Sea3D.scene(Object.assign({}, c, { route: [], noLight: true })); $('puzzle').classList.toggle('pilot3d', S.use3d); $('puzzle').classList.remove('brief');
    if (!S.use3d) S.mode = 'control'; $('puzzle').classList.add('gunning', 'twin'); $('pz-controls').innerHTML = ''; $('pz-mission').innerHTML = K.mission; $('pz-step').textContent = (c.step || '') + ' · 등불 쏘기'; setButtons([]); S.phase = 'gun'; H.audioOn(c.storm || 0); Sound.bell(2, 0.6); if (!S.use3d) S.draw = () => {};
    const from = duelAt; duelAt = 0; raids = mix(); G.hp -= from; if (from) { G.r = K.rounds[from]; say('dot', '아까 끈 등불은 그대로다! 이어서 쏜다!', null, false, 2); await gsleep(2400); if (!S0()) return; }
    for (G.ri = from; G.ri < K.rounds.length; G.ri++) {
      const r = G.r = K.rounds[G.ri]; G.a = r.a0; G.D = r.R; G.h = r.h; G.state = 'wait'; G.miss1 = 0; G.won = false; G.ghost = null; G.burst = null;
      if (r.enemy && G.ri !== from) { S.msgHold = 0; await raid(G.ri); if (!S0()) return; await gsleep(2600); if (!S0()) return; }
      S.msgHold = 0; for (const l of [].concat(r.say)) { await H.read(l); if (!S0()) return; }
      G.state = 'aim'; G.cut = 2; ui(); say('dot', r.tip, null, true, 1); await new Promise(res => { G.win = res; }); if (!S0()) return; await gsleep(3600); if (!S0()) return;
    }
    G.state = 'done'; ui(); await gsleep(500); $('puzzle').classList.remove('gunning'); const el = $('hm-gun'); if (el) el.className = '';
  }
  const act = (I, go) => { if (I.moved || I.stay || I.go || now() - I.at < 450) return; if (go) { I.moved = true; if (Sound.dodge) Sound.dodge(); S0().spray = 1; Pad.rumble('dodge'); } else { I.stay = true; Sound.sfx('click', 0.6); } I.t = Math.min(I.t, 0.5); ui(); };
  function aim(d) { const S = S0(), G = S.gun; if (G.inc) return act(G.inc, true); if (G.state !== 'aim') return; const n = clamp(G.a + d, 1, 12); if (n !== G.a) { G.a = n; G.ghost = null; Sound.sfx('dial', 0.5); ui(); } }
  function fire() { const S = S0(), G = S.gun; if (G.inc) return act(G.inc, false); if (G.state !== 'aim' || now() - (G.fireAt || 0) < 500) return; G.fireAt = now(); G.state = 'fly'; G.shots++; G.ghost = null; ui(); S.shake = 1.2; S.flash = 0.25; Sound.cannon(); Pad.rumble('fire'); say('seojin', '쾅! 날아간다!', null, true, 2); G.ball = { u: 0 }; G.fx.push({ type: 'smoke', x: S.boat.x + 0.3, y: S.boat.y, age: 0 }); }
  function land() {
    const S = S0(), G = S.gun, r = G.r, win = G.a === r.R, bx = S.boat.x + G.a, bh = G.a * RT[r.ang]; G.ball = null; G.burst = { x: bx, h: bh, at: now() }; Sound.impact(true); S.shake = 1; S.flash = 0.4;
    if (win) { G.fx.push({ type: 'hit', x: bx, y: G.K.us[1], age: 0 }, { type: 'spark', x: bx, y: G.K.us[1], age: 0 }, { type: 'smoke', x: bx, y: G.K.us[1], age: 0 }); S.slow = 0.6; S.shake = 1.8; S.flash = 0.6; Pad.rumble('hit'); G.hp--; G.state = 'won'; G.won = true; G.wonAt = now(); bigText('등불이 꺼졌다!'); Sound.sfx('success', 0.5); ui(); say('dot', r.hit, null, true, 2); G.win(); return; }
    Pad.rumble('no'); G.miss++; G.miss1++; G.state = 'aim'; G.ghost = [bx, bh, G.a]; ui(); const w = { 14: '4배', 27: '2배' }[r.ang], hint = (G.a < r.R ? '못 미쳐서 터졌다!' : '놈을 지나서 터졌다!') + (r.ang === 45 ? ' <b>45도</b>면 거리와 높이가 어떻지?' : (r.ang === 14 ? ' 옆 4칸, 위 1칸짜리 세모자였어!' : ` ${r.ang}도 세모자를 떠올려 봐!`) + ' 거리가 높이의 <b>몇 배</b>였지?'), tell = r.ang === 45 ? `45도면 거리와 높이가 같다. 등불 높이가 ${r.h}칸이니 거리도 <b>${r.R}칸</b>이다.` : `${r.ang}도면 거리가 높이의 ${w}다. 등불 높이가 ${r.h}칸이니 거리는 <b>${r.R}칸</b>이다.`;
    if (G.miss1 > 1) { G.state = 'wait'; ui(); duelAt = G.ri; S.overBtn = '이 판부터 다시'; return H.over(hint, tell); } say('seojin', hint + ' <i class="pen">한 번 더 틀리면 게임오버!</i>', null, true, 2);
  }
  function ui() {
    let el = $('hm-gun'); if (!el) { el = document.createElement('div'); el.id = 'hm-gun'; $('puzzle').appendChild(el); } const S = S0(), G = S && S.gun; if (!G) { el.className = ''; return; }
    if (G.inc) { const I = G.inc; el.className = I.go ? '' : 'on inc' + (I.moved ? ' mv' : ''); el.innerHTML = `<div class="t">놈의 등불 높이 <b>${I.h}칸</b>, 올려다본 각 <b>${I.ang}도</b>. 거리는 몇 칸?<br>놈의 대포는 <b>${I.n}칸</b>까지 온다. 우리한테 닿으면 피해라!</div><div class="r"><button data-g="mv"><kbd data-key="steer"></kbd> 피한다</button><button data-g="st"><kbd data-key="fire"></kbd> 버틴다</button></div><em><i></i></em>`; const [mv, sb] = el.querySelectorAll('button'); mv.onclick = () => act(I, true); sb.onclick = () => act(I, false); return; }
    el.className = G.state === 'aim' ? 'on' : ''; if (G.state !== 'aim') return; const r = G.r;
    el.innerHTML = `<div class="t tw">등불 높이 <b>${r.h}칸</b> · 올려다본 각 <b>${r.ang}도</b></div><div class="r"><button data-g="-">◀ 가까이</button><span><b>${G.a}칸</b> 앞에서 터진다</span><button data-g="+">멀리 ▶</button><button class="f" data-g="f">쏴라! <kbd data-key="fire"></kbd></button></div>`;
    el.querySelectorAll('button').forEach(b => { b.onclick = () => b.dataset.g === 'f' ? fire() : aim(b.dataset.g === '+' ? 1 : -1); });
  }
  function twinStep(dt, rdt) {
    const S = S0(), G = S.gun, K = G.K, d = dt / MIN * (K.tscale || 0.3); S.time += d; S.elapsed += d; if (G.cut > 0) G.cut--; if (!G.r) return; const want = G.inc && G.inc.moved ? -0.9 : 0; G.off += (want - G.off) * Math.min(1, dt * (want ? 3 : 1.5)); S.boat.y = K.us[1] + G.off; S.boat.v = Math.abs(want - G.off) * 0.12;
    for (let i = G.fx.length - 1; i >= 0; i--) { G.fx[i].age += dt; if (G.fx[i].age > 1.6) G.fx.splice(i, 1); }
    if (G.ball) { G.ball.u += dt / 1.2; if (G.ball.u >= 1) land(); return; } const I = G.inc; if (!I) return; I.t -= rdt; const bar = document.querySelector('#hm-gun em i'); if (bar) bar.style.width = clamp(I.t / I.T, 0, 1) * 100 + '%'; if (I.t > 0) return;
    if (!I.go) { I.go = 0.001; ui(); Sound.sfx('cannon', 0.7); } I.go += dt / 1.4; if (I.go < 1) return; const hit = I.hit && !I.moved, why = `높이 ${I.h}칸, ${I.ang}도면 거리는 <b>${I.D}칸</b>`; G.inc = null; G.cut = 1; G.fx.push({ type: hit ? 'spark' : 'splash', x: hit ? S.boat.x : S.boat.x + (I.hit ? -0.4 : I.D - I.n), y: K.us[1], age: 0 }); Sound.sfx(hit ? 'clang' : 'splash', 0.8);
    if (hit) { G.taken++; S.time += 1 / 6; S.elapsed += 1 / 6; S.flash = 0.4; S.shake = 1.5; Pad.rumble('boom'); say('seojin', `맞았다! ${why}! ${I.n}칸 안이야!` + penal(10), null, true, 2); }
    else if (I.hit) say('dot', `피했다! ${why}! ${I.n}칸 안이었다!`, null, true, 2);
    else if (I.moved) { G.waste++; S.time += 1 / 6; S.elapsed += 1 / 6; say('seojin', `안 피해도 됐어! ${why}. ${I.n}칸보다 멀어!` + penal(10), null, true, 2); }
    else say('dot', `안 닿는다! ${why}! 물기둥만 솟았다!`, null, true, 2); ui(); if (G.incEnd) { const f = G.incEnd; G.incEnd = null; f(); }
  }
  function lampShips(G) { const S = S0(), r = G.r || G.K.rounds[0], th = Math.PI / 2, x0 = S.boat.x, y0 = G.K.us[1]; if (S.phase === 'rescue') return [{ x: x0 + 4, y: y0 + 0.8, yaw: th - 0.6, kind: 'fleet', hp: 0.4, name: '' }]; if (G.inc) return [{ x: x0 + G.inc.D, y: y0, yaw: -th, kind: 'shade', scale: SC(G.inc.h), name: '' }]; return [{ x: x0 + G.D, y: y0, yaw: th + 0.15, kind: G.won ? 'fleet' : 'shade', scale: SC(r.h), hp: G.won ? 0.55 : 1, name: '' }]; }
  const SC = h => h > 2 ? 1.9 : 1.4;
  // 돛대 끝에 덧댄 장대와 등불. 버팀줄이 배 앞뒤로 내려와 배에 붙어 보인다
  const lamp = (x, y, h, on) => { const m = 0.78 * SC(h), w = 0.3 * SC(h); return [L3([[x, y, 0.16 * SC(h)], [x, y, h - 0.05]], '#20160f', 5), L3([[x - w, y, m * 0.35], [x, y, h - 0.08]], '#2b2019', 1.6), L3([[x + w, y, m * 0.35], [x, y, h - 0.08]], '#2b2019', 1.6), L3([[x - 0.05, y, h - 0.09], [x - 0.05, y, h + 0.07], [x, y, h + 0.12], [x + 0.05, y, h + 0.07], [x + 0.05, y, h - 0.09], [x - 0.05, y, h - 0.09]], '#8a6428', 3), { type: 'dot', pts: [[x, y, h - 0.01]], color: on ? '#ffc24a' : '#2b2622', r: on ? 10 : 6, glow: on }]; };
  function twinOver() {
    const S = S0(), G = S.gun, out = []; if (!G || S.phase !== 'gun' || !G.r) return out; const r = G.r, b = S.boat, y0 = G.K.us[1], I = G.inc;
    if (I) { const x1 = b.x + I.D; out.push(...lamp(x1, y0, I.h, true)); if (!I.go) out.push(...sight(b.x, y0, { x: x1, y: y0, h: I.h }, { ang: I.ang, color: RED, z: 25 })); else { const u = Math.min(1, I.go), D = I.hit ? I.D : I.n; out.push({ type: 'dot', pts: [[x1 - D * u, y0, 0.4 + 1.3 * Math.sin(Math.PI * u)]], color: '#ff6a52', r: 11, glow: true }); } return out; }
    const ex = b.x + G.D; if (!(G.won && now() - G.wonAt > 60)) out.push(...lamp(ex, y0, G.h, true)); else out.push(...lamp(ex, y0, G.h, false));
    if (G.burst) { const e = (now() - G.burst.at) / 700; if (e < 1) for (let i = 0; i < (G.won ? 18 : 10); i++) { const a = i * (G.won ? 0.349 : 0.628), r0 = 0.1 + e * 0.5, r1 = 0.25 + e * 0.95; out.push(L3([[G.burst.x + Math.cos(a) * r0, y0, G.burst.h + Math.sin(a) * r0], [G.burst.x + Math.cos(a) * r1, y0, G.burst.h + Math.sin(a) * r1]], i % 2 ? '#ffb43a' : '#fff3a0', 6 * (1 - e) + 1, { glow: true })); }
      if (G.won) { const q = (now() - G.burst.at) / 1000; if (q < 1.7) for (let i = 0; i < 14; i++) { const vx = Math.cos(i * 2.4) * (0.35 + 0.05 * i), vz = 0.7 + 0.09 * (i % 6), z = G.burst.h + vz * q - 1.5 * q * q; if (z > 0) out.push({ type: 'dot', pts: [[G.burst.x + vx * q, y0, z]], color: i % 3 ? '#ffb43a' : '#bfe6ff', r: 5 - 1.6 * q, glow: i % 3 > 0 }); } } }
    if (G.state === 'wait') return out; out.push(T3(b.x, y0, 1.25, '우리 배', TEAL, { size: 21, dx: -52 }));
    if (G.ball) { const k = RT[r.ang], at = u => [b.x + G.a * u, y0, 0.1 + G.a * u * k + (0.5 + 0.1 * G.a) * 4 * u * (1 - u)], u = Math.min(1, G.ball.u);   // 포탄은 휘어 날고, 점선은 바라본 선이다
      out.push(L3([[b.x, y0, 0.1], [b.x + G.a, y0, 0.1 + G.a * k]], '#ffe08a', 2.5, { dash: [4, 10] }), L3([[b.x + G.a, y0, 0], [b.x + G.a, y0, 0.5]], '#fff3a0', 3), T3(b.x + G.a, y0, 0.5, `${G.a}칸`, '#fff3a0', { size: 21, dy: -8 })); for (let i = 9; i >= 0; i--) { const v = u - i * 0.022; if (v > 0) out.push({ type: 'dot', pts: [at(v)], color: i ? i < 4 ? '#ff9a3c' : '#a8563a' : '#fff3c0', r: i ? 9 - i * 0.7 : 10, glow: i < 4 }); } return out; }
    if (!(G.won && (now() - G.wonAt > 2700 || now() - G.wonAt < 800))) out.push(...sight(b.x, y0, { x: ex, y: y0, h: G.h }, { ang: r.ang, dist: G.won ? `거리 ${r.R}칸!` : '거리 ?칸', z: 25 })); 
    if (G.ghost) out.push(T3(G.ghost[0], y0, G.ghost[1], `✕ ${G.ghost[2]}칸`, '#fff3a0', { size: 22 })); return out;
  }
  function fx() { const S = S0(), G = S.gun; return G && G.tw ? G.fx.slice() : S.fx3 && S.fx3.length ? S.fx3.slice() : null; }
  function view() {
    const S = S0(), G = S.gun, I = G.inc, D = I ? I.D : G.D + 0.6, h = I ? I.h : G.h, x0 = S.boat.x, z = -G.K.us[1];
    if (G.state === 'wait' && !I) return { deck: [-0.5, 0.34, 0.02], p: [x0, 1, z], l: [x0 + G.D, h * 0.55, z], fov: 46, tau: 0.35, cut: G.cut > 0 };
    if (G.won && now() - G.wonAt > 2700) return { p: [x0 + G.D - 1.4, h * 0.75, z + 2.6], l: [x0 + G.D, h * 0.7, z], fov: 54, tau: 0.5 };
    return { p: [x0 + D * 0.48, 1.35 + D * 0.12, z + 2.6 + D * 0.72], l: [x0 + D * 0.5, 0.45 + h * 0.18, z], fov: 58, tau: 0.45, cut: G.cut > 0 };
  }

  // ---------- 끝 장면과 옆에서 보는 물음 ----------
  const cineTime = () => now() / 1000 - S0().cineT;
  function endView() { const b = S0().boat; return { p: [b.x - 1.4, 1.0, -(b.y - 1.6)], l: [b.x + 1.6, 0.45, -(b.y + 0.3)], fov: 56, tau: 0.6, cut: cineTime() < 0.12 }; }
  const preyView = endView;
  const shot = () => { const S = S0(), c = S.cfg, q = c.show3 && S.phase === 'rescue' && c.show3.at || (S.quiz && S.quiz.at5), T = S.phase === 'rescue' && c.show3 && c.show3.t != null ? c.towers[c.show3.t] : c.towers[S.quiz && S.quiz.t5 || cur().i], b = q ? { x: q[0], y: q[1] } : S.boat; return { b, T }; };
  function cineView() {
    const S = S0(), { b, T } = shot(), dx = T.x - b.x, dy = T.y - b.y, d = Math.hypot(dx, dy), ux = dx / d, uy = dy / d, ask = S.phase !== 'rescue', e = ask ? 0 : Math.min(1, cineTime() / 6), R = Math.max(d * 0.95, T.h * 1.45) + 1.6 - e * 0.5, nx = uy, ny = -ux, sg = (nx * 0 + ny * -1) >= 0 ? 1 : -1;
    return { p: [b.x + dx / 2 + nx * sg * R, 0.9 + T.h * 0.16, -(b.y + dy / 2 + ny * sg * R)], l: [b.x + dx / 2, T.h * (ask ? 0.3 : 0.44), -(b.y + dy / 2)], fov: 60, tau: 0.5, cut: ask ? S.cutQ !== S.quiz && !!(S.cutQ = S.quiz) : cineTime() < 0.12 };
  }
  function cineOver(ask) {
    const S = S0(), c = S.cfg, T0 = ask ? 9 : cineTime(); if (!ask && !c.show3) return null; if (T0 < 0.4) return null; const { b, T } = shot(), q = c.show3 || {}, d = Math.round(Math.hypot(T.x - b.x, T.y - b.y));
    if (!ask && q.fire && T0 > 5.4) { if (!S.beacon) { S.beacon = 1; Sound.sfx('success', 0.7); if (Sound.cheer) Sound.cheer(); Pad.rumble('boom', 0.7); S.flash = 0.3; } return q.ladder ? ladder(b, T, q.ladder) : null; }
    if (!ask && q.ladder && T0 > 2.35 && !S.touched) { S.touched = 1; Sound.impact(false); Sound.sfx('creak', 0.8, 1.2); Pad.rumble('hit'); S.shake = 0.8; }
    const Q = ask ? S.quiz : q; const L = !ask && q.ladder ? ladder(b, T, q.ladder * clamp((T0 - 0.4) / 1.95, 0, 1)) : ask ? [T3(b.x, b.y, 0.05, '여기서 보면', TEAL, { size: 23, dx: -20, dy: 34 })] : []; return L.concat(sight(b.x, b.y, T, { ang: Q.ang, height: Q.height || `높이 ${T.h}칸`, dist: Q.dist || (ask ? '거리 ?칸' : `거리 ${d}칸`), z: 30, side: Q.side5 || 1 }));
  }
  // 등대 벽에 똑바로 세운 사다리가 한 칸씩 올라간다
  function ladder(b, T, h) { const d = Math.hypot(T.x - b.x, T.y - b.y), ux = (T.x - b.x) / d, uy = (T.y - b.y) / d, x = T.x - ux * 0.34, y = T.y - uy * 0.34, w = 0.11, out = [-w, w].map(s => L3([[x + ux * s, y + uy * s, 0], [x + ux * s, y + uy * s, h]], '#ffb84a', 5)); for (let z = 0.25; z < h; z += 0.3) out.push(L3([[x - ux * w, y - uy * w, z], [x + ux * w, y + uy * w, z]], '#ffb84a', 3)); for (let z = 1; z <= h + 0.01; z++) out.push(L3([[x - ux * w * 1.7, y - uy * w * 1.7, z], [x + ux * w * 1.7, y + uy * w * 1.7, z]], '#fff3c0', 6), T3(x - ux * 0.42, y - uy * 0.42, z, String(z), '#fff3c0', { size: 24, dy: 8 })); return out; }
  function drawAfter() {   // 해전 결과: 등불 넷의 세모를 나란히
    const S = S0(), g = H.g(), c = S.cfg; if (!c.twin) return false; const u = 30; g.fillStyle = 'rgba(243,227,180,0.96)'; g.fillRect(8, 8, W - 16, sy(YMIN) - sx(XMIN) + 40);
    c.twin.rounds.forEach((r, i) => { const x = 60 + (i % 2) * 350, y = 230 + Math.floor(i / 2) * 270; seg(x, y, x + r.R * u, y, '#c8620e', 6); seg(x + r.R * u, y, x + r.R * u, y - r.h * u, '#1f6ea8', 6); seg(x, y, x + r.R * u, y - r.h * u, '#d4860b', 5); big(`${r.ang}도`, x + r.R * u * 0.22, y - r.h * u - 26, '#8a4f00', 25); big(`거리 ${r.R}칸`, x + r.R * u / 2, y + 26, '#a03c05', 22, 'center'); big(`높이 ${r.h}`, x + r.R * u + 10, y - r.h * u / 2, '#1f6ea8', 20); }); return true;
  }

  // ---------- 길잡이 조작 둘 ----------
  const seg = (x0, y0, x1, y1, col, w, dash) => { const g = H.g(); g.save(); g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.setLineDash(dash || []); g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); g.restore(); };
  const big = (s, x, y, col, z, al) => { const g = H.g(); g.font = `700 ${z || 22}px ` + FONT; g.textAlign = al || 'left'; g.textBaseline = 'middle'; g.lineWidth = 5; g.lineJoin = 'round'; g.strokeStyle = 'rgba(255,248,228,0.95)'; g.strokeText(s, x, y); g.fillStyle = col; g.fillText(s, x, y); };
  const HH = sy(YMIN) + 30;
  function opts(list, ans, after, hint, tell) { let busy = false, miss = 0; const S = S0(); setButtons([]); document.querySelectorAll('#pz-controls .hm-opts button').forEach(el => el.onclick = () => { if (busy || S.over) return; const v = +el.dataset.v; if (v !== ans) { S.wrongs = (S.wrongs || 0) + 1; el.disabled = true; el.classList.add('no'); Sound.sfx('miss', 0.6); Pad.rumble('no'); if (++miss > 1) { busy = true; return H.over(hint, tell); } say('dot', hint + ' <i class="pen">한 번 더 틀리면 게임오버!</i>', null, true); H.help(); return; } busy = true; el.classList.add('ans'); Sound.sfx('success', 0.6); after(); }); }
  const pick = L => `<div class="hm-opts${L.some(s => s.length > 4) ? ' wide' : ''}">${L.map((v, i) => `<button data-v="${i}">${v}</button>`).join('')}</div>`;
  const sky = (g, gy) => { const gr = g.createLinearGradient(0, 0, 0, gy), sto = S0().cfg.sky === 'nstorm'; gr.addColorStop(0, sto ? '#241a3c' : '#0f1b3f'); gr.addColorStop(1, sto ? '#8a5a80' : '#3d6a8c'); g.fillStyle = gr; g.fillRect(8, 8, W - 16, gy - 8); for (let i = 0; i < 60; i++) { const x = 14 + (i * 197.3) % (W - 28), y = 14 + (i * 83.7) % (gy * 0.8); g.fillStyle = `rgba(255,248,220,${0.3 + 0.6 * Math.abs(Math.sin(i * 7.1))})`; g.fillRect(x, y, i % 7 ? 2 : 4, i % 7 ? 2 : 4); } g.fillStyle = '#163a56'; g.fillRect(8, gy, W - 16, HH - gy - 8); };
  function control(k, h) {
    const { wrong, right, idle, bind } = h, g = H.g(), S = S0();
    const deeper = done => { const q = k.more; S.keyAdj = null; Sound.sfx('success', 0.6); $('pz-mission').innerHTML = q.mission; $('pz-controls').innerHTML = `<div class="hm-eq">${q.eq}</div>` + pick(q.opts); say('dot', q.prompt, null, true); opts(q.opts, q.ok, () => { say('dot', q.good, null, true); if (done) done(q); setButtons([{ label: k.go, primary: true, fn: () => { S.side = false; right(); } }]); }, q.hint, q.tell); };
    if (k.type === 'sight') {   // 옆에서 본 등대. free: 배를 옮기며 각을 읽는다 / lock: 각은 그대로, 배를 옮긴다 / tall: 거리와 각을 알고 높이를 정한다
      let n = k.init, shown = k.mode !== 'tall', busy = false, H1 = k.h, col = 0; const U = k.unit || 60, gy = 560, xt = W - 96, xmin = k.min || 2, xmax = k.max || 9, tall = k.mode === 'tall'; let vis = tall ? k.d : n; S.side = true;
      const dist = () => tall ? k.d : n, angN = () => k.mode === 'free' ? Math.round(degOf(n, H1)) : k.ang;
      const draw = () => { $('pz-controls').innerHTML = dial('n', tall ? '사다리 길이' : '등대까지', n + '칸') + `<div class="hm-eq"><span class="org">거리 ${dist()}칸</span> · <span class="blu">높이 ${tall ? (shown ? k.h + '칸' : '?') : H1 + '칸'}</span></div><div class="measure"><span>${k.mode === 'lock' ? '세모자의 각' : '올려다본 각'}</span><b>${angN()}도</b></div>${k.mode === 'lock' ? `<div class="measure"><span>꼭대기를 올려다본 각</span><b>${Math.round(degOf(n, H1))}도</b></div>` : ''}<div class="tip">${k.tip}</div>`; bind(d => mv(d === 'n+' ? 1 : -1)); };
      const mv = d => { if (busy) return; n = clamp(n + d, xmin, xmax); if (tall) shown = false; draw(); }; S.keyAdj = (dx, dy) => { const d = tall ? dy || dx : dx || dy; if (d) { if (S.touch) S.touch(); mv(d); } };
      S.draw = () => { sky(g, gy); g.save(); g.beginPath(); g.rect(8, 8, W - 16, HH - 16); g.clip(); vis += (dist() - vis) * 0.16; const x0 = xt - vis * U, a = k.mode === 'free' ? Math.atan2(H1, vis) : Math.atan(RT[k.ang]), hs = tall && !shown ? n : H1, top = gy - H1 * U;
        for (let i = 1; i <= 11; i++) seg(xt - i * U, gy, xt - i * U, gy + 10, '#cfe6f2', 2);
        g.fillStyle = '#4a4440'; g.beginPath(); g.ellipse(xt, gy + 4, 62, 20, 0, Math.PI, 0); g.fill(); g.fillStyle = '#8f8b90'; g.strokeStyle = '#1c1720'; g.lineWidth = 4; const hh = gy - top; g.beginPath(); g.moveTo(xt - 28, gy); g.lineTo(xt - 17, top + 44); g.lineTo(xt + 17, top + 44); g.lineTo(xt + 28, gy); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#1f2838'; g.fillRect(xt - 14, top + 16, 28, 28); g.strokeRect(xt - 14, top + 16, 28, 28); g.fillStyle = '#3a4356'; g.beginPath(); g.moveTo(xt - 22, top + 18); g.lineTo(xt, top); g.lineTo(xt + 22, top + 18); g.closePath(); g.fill(); g.stroke(); for (let i = 1; i * U < hh - 8; i++) seg(xt + 32, gy - i * U, xt + 44, gy - i * U, '#fff3cf', 3);
        if (tall) { const lx = xt - 40, ly = gy - n * U;   // 꼭대기는 구름에 가려 안 보인다. 사다리만 보인다
          if (!shown) for (let i = 0; i < 26; i++) { g.fillStyle = i % 3 ? '#33405c' : '#3f4e6e'; g.beginPath(); g.arc(xt - 78 + (i * 53) % 170, gy - 3.7 * U - (i * 37.7) % (4.6 * U) + 4 * Math.sin(performance.now() / 900 + i), 40, 0, 7); g.fill(); }
          if (!shown) big('구름에 가렸다', xt - 8, gy - 6.6 * U, '#3d4a66', 21, 'center');
          seg(lx - 9, gy, lx - 9, ly, '#e0a03a', 5); seg(lx + 9, gy, lx + 9, ly, '#e0a03a', 5); for (let y = gy - 14; y > ly; y -= 20) seg(lx - 9, y, lx + 9, y, '#e0a03a', 4); }
        g.fillStyle = '#2b1a10'; g.beginPath(); g.moveTo(x0 - 58, gy - 14); g.lineTo(x0 + 12, gy - 14); g.lineTo(x0 - 2, gy + 14); g.lineTo(x0 - 48, gy + 14); g.closePath(); g.fill(); seg(x0 - 26, gy - 14, x0 - 26, gy - 76, '#4a2a12', 5); g.fillStyle = '#f2ead2'; g.fillRect(x0 - 50, gy - 70, 46, 38);
        const reach = k.mode === 'free' ? vis : tall && !shown ? 4 : 99, ex = Math.min(W, x0 + reach * U), ey = gy - (ex - x0) * Math.tan(a), hit = !tall && (k.mode === 'free' ? Math.abs(vis - k.ans) < 0.12 : Math.abs(vis * Math.tan(a) - H1) < 0.12); seg(x0, gy, ex, ey, hit || shown && tall ? '#7dffd0' : '#ffd76a', 5, k.mode === 'free' ? null : [14, 8]); g.fillStyle = 'rgba(255,215,106,0.22)'; g.beginPath(); g.moveTo(x0, gy); g.arc(x0, gy, 74, 0, -a, true); g.closePath(); g.fill(); g.strokeStyle = '#ffe9b0'; g.lineWidth = 4; g.beginPath(); g.arc(x0, gy, 74, 0, -a, true); g.stroke(); if (k.mode === 'lock') big(angN() + '도', x0 + 34, gy - 62, '#8a4f00', 27, 'center'); else big(angN() + '도', x0 + 84, gy - 24, '#8a4f00', 27);
        if (k.mode === 'lock') { const s = H1 > 2 ? 1 : 1; seg(x0, gy, x0 + 2 * U * s, gy, '#ff9a4a', 9); seg(x0 + 2 * U * s, gy, x0 + 2 * U * s, gy - U * s, '#7cc8ff', 7); big('2칸', x0 + U * 1.55, gy + 17, '#a03c05', 20, 'center'); big('1칸', x0 + 2 * U + 9, gy - U * 0.42, '#1f6ea8', 20); const yT = gy - Math.min(8, vis * Math.tan(a)) * U; if (!hit && Math.abs(vis - n) < 0.12) { seg(xt - 10, yT, xt + 10, yT, '#ff5a3c', 6); big(vis * Math.tan(a) > H1 ? '꼭대기를 넘어간다' : '꼭대기에 못 미친다', W - 120, Math.max(40, gy - Math.max(H1, vis * Math.tan(a)) * U - 44), '#c8281e', 21, 'center'); } }
        if (tall) for (let i = 0; i < (shown ? k.d / 4 : 1); i++) { const px = x0 + i * 4 * U, py = gy - i * 3 * U; seg(px, py, px + 4 * U, py, '#ff9a4a', 5); seg(px + 4 * U, py, px + 4 * U, py - 3 * U, '#7cc8ff', 6); big('4칸', px + 2.9 * U, py + (i ? 22 : -20), '#a03c05', 21, 'center'); big('3칸', px + 4 * U - 10, py - 1.3 * U, '#1f6ea8', 21, 'right'); }
        big(tall ? `사다리 ${n}칸` : `높이 ${H1}칸`, xt - (tall ? 58 : 40), tall ? gy - n * U + 14 : gy - H1 * U * (k.mode === 'lock' ? 0.95 : 0.62), tall ? '#a86a00' : '#1f6ea8', 24, 'right'); { const Y = gy + (k.mode === 'lock' ? 58 : 46); seg(x0, Y, xt, Y, '#a03c05', 3); seg(x0, Y - 8, x0, Y + 8, '#a03c05', 3); seg(xt, Y - 8, xt, Y + 8, '#a03c05', 3); big(`등대까지 ${dist()}칸`, (x0 + xt) / 2, Y, '#a03c05', 24, 'center'); } g.restore(); };
      draw(); setButtons([{ label: k.btn, primary: true, fn: async () => { if (busy || idle()) return; if (tall) { busy = shown = true; draw(); Sound.sfx('page', 0.6); await gsleep(1500); if (S0() !== S || S.over) return; busy = false; } if (n === k.ans) return deeper(); const m = n < k.ans ? k.low : k.high; if (tall) { shown = false; draw(); } wrong(m); } }]); return true;
    }
    if (k.type === 'vector') {   // 해도 위에서 각과 칸 수를 정해 배를 보낸다
      const L = [14, 27, 37, 45, 53], U = 58, x0 = 70, y0 = 560; let i = 0, n = k.init || 3, run = 0; S.side = true;
      const draw = () => { $('pz-controls').innerHTML = dial('a', '뱃머리 각', L[i] + '도') + dial('n', '달릴 칸', n + '칸') + `<div class="tip">${k.tip}</div>`; bind(d => { if (run) return; if (d[0] === 'a') i = clamp(i + (d === 'a+' ? 1 : -1), 0, L.length - 1); else n = clamp(n + (d === 'n+' ? 1 : -1), 1, 9); draw(); }); }; S.keyAdj = (dx, dy) => { if (run) return; if (S.touch) S.touch(); if (dy) i = clamp(i + dy, 0, L.length - 1); if (dx) n = clamp(n + dx, 1, 9); draw(); };
      S.draw = () => { g.fillStyle = '#e9d5a4'; g.fillRect(8, 8, W - 16, HH - 16); g.save(); g.beginPath(); g.rect(8, 8, W - 16, HH - 16); g.clip(); for (let q = 0; q < 12; q++) { seg(x0 + q * U, 20, x0 + q * U, y0, 'rgba(90,55,20,0.22)', 1); seg(x0, y0 - q * U, W - 20, y0 - q * U, 'rgba(90,55,20,0.22)', 1); if (q) { big(q, x0 + q * U, y0 + 24, '#a03c05', 19, 'center'); if (q < 9) big(q, x0 - 26, y0 - q * U, '#1f6ea8', 19, 'center'); } } seg(x0, y0, W - 20, y0, '#c8620e', 4); seg(x0, y0, x0, 30, '#1f6ea8', 4); big('옆 →', W - 74, y0 - 20, '#a03c05', 20); big('위 ↑', x0 + 12, 34, '#1f6ea8', 20);
        L.forEach((a, j) => { const [vx, vy] = VEC[a]; seg(x0 + vx * 150, y0 - vy * 150, x0 + vx * 172, y0 - vy * 172, j === i ? '#c8281e' : '#6b4a2a', j === i ? 6 : 3); big(a, x0 + vx * 194, y0 - vy * 194, j === i ? '#c8281e' : '#6b4a2a', j === i ? 26 : 19, 'center'); }); g.strokeStyle = '#6b4a2a'; g.lineWidth = 3; g.beginPath(); g.arc(x0, y0, 160, 0, -Math.PI / 2, true); g.stroke();
        const [vx, vy] = VEC[L[i]], fx = x0 + k.to[0] * U, fy = y0 - k.to[1] * U; if (!run) seg(x0, y0, x0 + vx * 150, y0 - vy * 150, '#d4860b', 6); else { const e = n * U * clamp((now() - run) / 1100, 0, 1); seg(x0, y0, x0 + vx * e, y0 - vy * e, '#d4860b', 8); g.fillStyle = '#2b1a10'; g.beginPath(); g.arc(x0 + vx * e, y0 - vy * e, 13, 0, 6.3); g.fill(); if (e >= n * U - 1) for (let q = 1; q <= n; q++) { g.fillStyle = '#fff3cf'; g.beginPath(); g.arc(x0 + vx * q * U, y0 - vy * q * U, 5, 0, 6.3); g.fill(); } }
        g.fillStyle = '#ffc533'; g.strokeStyle = '#3a200c'; g.lineWidth = 3; seg(fx, fy, fx, fy - 46, '#3a200c', 4); g.beginPath(); g.moveTo(fx, fy - 48); g.lineTo(fx + 40, fy - 34); g.lineTo(fx, fy - 20); g.closePath(); g.fill(); g.stroke(); big(k.toName, fx + 14, fy - 66, '#0d5a45', 21, 'center'); seg(x0, y0, fx, y0, 'rgba(200,98,14,0.4)', 7); seg(fx, y0, fx, fy, 'rgba(31,110,168,0.4)', 7, [8, 8]); g.restore(); };
      draw(); setButtons([{ label: k.btn, primary: true, fn: async () => { if (run || idle()) return; run = now(); Sound.sfx('page', 0.6); await gsleep(1500); if (S0() !== S || S.over) return; const okA = L[i] === k.ang, okN = n === k.n; if (okA && okN) return deeper(); run = 0; draw(); wrong(!okA ? (L[i] < k.ang ? `${L[i]}도는 너무 누웠다. 옆 ${k.to[0]}칸에 위 ${k.to[1]}칸, 더 세워라.` : `${L[i]}도는 너무 섰다. 옆 ${k.to[0]}칸에 위 ${k.to[1]}칸, 더 눕혀라.`) : `각은 맞다! 옆 ${k.to[0]}칸, 위 ${k.to[1]}칸이면 곧장 몇 칸이더라? 비스듬한 길에 실을 대고 잘라서 눕혀 봐라.`); } }]); return true;
    }
    return false;
  }

  // ---------- 회상 그림 ----------
  function figure(id, step, k, q, { ln, dot, tx, ink, red, grn }) {
    const amb = '#b05c00', blu = '#1f6ea8', gy = 236, wedge = (x, w, h, u, t) => { ln(x, gy, x + w * u, gy, amb, 5); ln(x + w * u, gy, x + w * u, gy - h * u, blu, 6); ln(x, gy, x + w * u, gy - h * u, '#d4860b', 5); q.strokeStyle = red; q.lineWidth = 3; q.beginPath(); q.arc(x, gy, Math.min(44, w * u * 0.35), 0, -Math.atan2(h, w), true); q.stroke(); if (t) tx(t, x + Math.min(74, w * u * 0.55), gy - 13, red, 17); };
    if (id === 'look') { const xs = [80, 230, 340], tX = 440, h = 100, x = step < 2 ? xs[step] : 340; ln(20, gy, 540, gy, ink, 3); ln(tX, gy, tX, gy - h, '#6b5d52', 18); dot(tX, gy - h, 11, amb); ln(x, gy - 14, tX, gy - h, '#d4860b', 4); dot(x, gy - 20, 12, blu); ln(x, gy - 12, x, gy, blu, 6); const a = Math.round(Math.atan2(h, tX - x) * R2D); tx(a + '도', x + 60, gy - 14, red, 21); if (step >= 2) { tx('높이와', tX + 48, gy - 54, blu, 18); tx('거리가 같다', 390, gy + 26, amb, 18); } if (step >= 3) tx('가까울수록 고개를 더 든다', 240, 46, red, 21); return; }
    if (id === 'wedge') { ln(20, gy, 545, gy, ink, 2); wedge(40, 2, 1, 44, '27도'); tx('1', 142, gy - 22, blu, 18); tx('2', 84, gy + 24, amb, 18); if (step >= 1) { wedge(180, 4, 2, 44, step > 1 ? '27도' : '?'); tx('2', 372, gy - 44, blu, 18); tx('4', 268, gy + 24, amb, 18); } if (step >= 2) { q.save(); q.globalAlpha = 0.5; wedge(180, 2, 1, 44); q.restore(); tx('겹치면 모서리가 꼭 맞는다', 280, 62, red, 20); } if (step >= 3) tx('높이는 늘 거리의 절반', 280, 94, grn, 20); return; }
    if (id === 'calls') { const x0 = 70, u = 44; ln(x0, gy, 520, gy, amb, 3); ln(x0, gy, x0, 40, blu, 3); const m = step < 1 ? 5 * k : 5, n = step >= 2 ? 5 : m; ln(x0, gy, x0 + n * 0.8 * u, gy - n * 0.6 * u, '#d4860b', 6); for (let i = 1; i <= Math.floor(n + 0.01); i++) dot(x0 + i * 0.8 * u, gy - i * 0.6 * u, 6, red); tx('37도', x0 + 78, gy - 16, red, 19); if (step >= 1) { ln(x0, gy, x0 + 4 * u, gy, amb, 7); ln(x0 + 4 * u, gy, x0 + 4 * u, gy - 3 * u, blu, 7); tx('옆 4', x0 + 2 * u, gy + 24, amb, 19); tx('위 3', x0 + 4 * u + 34, gy - 62, blu, 19); } if (step >= 2) tx('눈을 감아도 자리를 안다', 370, 60, red, 21); return; }
    if (id === 'ladder') { const u = 27; ln(20, gy, 545, gy, ink, 2); wedge(40, 4, 3, u, '37도'); tx('4', 94, gy + 24, amb, 19); tx('3', 164, gy - 40, blu, 19); if (step >= 1) { wedge(250, 8, 6, 27, '37도'); tx('8', 358, gy + 24, amb, 19); tx(step >= 2 ? '6' : '?', 486, gy - 80, step >= 2 ? blu : red, 23); } if (step >= 3) tx('각이 같으면 몇 배인지만 보면 된다', 220, 44, red, 20); }
  }
  return { lanes: () => null, ending: () => false, onEvent, hold, ships, labels, chart, step, reset, over, shades: () => null, barOver: over, barView, twin, aim, fire, twinStep, twinOver, view, endView, preyView, cineView, cineOver, fx, drawAfter, control, figure, figs: ['look', 'wedge', 'calls', 'ladder'], gauge: H4g };
};
