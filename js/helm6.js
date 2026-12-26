// 6장 「안개 속 다섯 상자」의 항해 엔진. 갈림길(빠짐없이 세기, 몫이 큰 쪽), 주사위 둘의 줄, 유령선 찾기, 하다 만 내기
// H: helm.js가 넘겨주는 도구 상자(helm5.js와 같다). 항해 설정에 eng: 6이 있으면 이 파일이 일한다
// 약속: 옳게 골랐는데 운이 나빠 빗나간 것은 틀린 것이 아니다. 결과가 아니라 고른 것으로 판정한다
window.HELM6 = H => {
  const { $, MIN, W, XMIN, XMAX, YMIN, YMAX, FONT, sx, sy, clamp, say, ask, dial, label, bigText, setButtons, gsleep } = H;
  const ORG = '#ff9a4a', BLU = '#7cc8ff', GLD = '#ffd76a', WHT = '#fff3cf', RED = '#ff8a6a', TEAL = '#5fe8c4', GRY = '#9fb0bd';
  const S0 = () => H.S(), now = () => performance.now(), penal = s => ` <i class="pen">시계 +${s}초</i>`, wrapA = a => { while (a > Math.PI) a -= 6.2832; while (a < -Math.PI) a += 6.2832; return a; };
  const T3 = (x, y, h, text, color, more) => Object.assign({ type: 'text', pts: [[x, y, h]], text, color, size: 24 }, more), L3 = (pts, color, w, more) => Object.assign({ type: 'line', pts, color, w }, more), DOT = (x, y, h, color, r, glow) => ({ type: 'dot', pts: [[x, y, h]], color, r, glow });
  const near = (list, v) => list.reduce((p, q, i) => Math.abs(q - v) < Math.abs(list[p] - v) ? i : p, 0), PIPS = [[], [[0, 0]], [[-1, -1], [1, 1]], [[-1, -1], [0, 0], [1, 1]], [[-1, -1], [1, -1], [-1, 1], [1, 1]], [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]]];
  const choose = (n, k) => { let v = 1; for (let i = 1; i <= k; i++) v = v * (n - k + i) / i; return Math.round(v); };
  // 종 i번 뒤 k칸으로 오는 길의 수. pre: 앞의 몇 번은 오른쪽이었다는 것을 안다
  const ways = (r, i, k) => { const p = r.pre || 0; return i <= p ? (k === i ? 1 : 0) : k < p ? 0 : choose(i - p, k - p); };

  // ---------- 갈림길 ----------
  // forks: [{ax:'x'|'y', at, dir, opens:[…], names:[…], good:번호, yes, hint, tell, urn:[[있는 것, 모두], …], path:'나무 그림 자리'}]. 바위 띠를 넘는 순간 어느 틈인지 본다
  const pos = (F, i) => F.ax === 'y' ? [F.opens[i], F.at] : [F.at, F.opens[i]];
  function back(x, y, sec, text) { const S = S0(), b = S.boat; b.x = x; b.y = y; b.v = 0; S.throttle = 1; S.px = x; S.py = y; S.shake = 1.4; S.flash = 0.35; S.spray = 1; S.time += sec / 60; S.bumps = (S.bumps || 0) + 1; S.msgHold = 0; Sound.impact(true); Pad.rumble('crash'); S.trail.push([x, y]); say('gyeol', text + penal(sec), null, true, 2); }
  function forkStep(ox, oy) {
    const S = S0(), c = S.cfg, b = S.boat, i = S.fi || 0, F = c.forks[i]; if (!F) return; const v = F.ax === 'y' ? b.y : b.x, o = F.ax === 'y' ? oy : ox, d = F.dir || 1; if (!((o - F.at) * d < 0 && (v - F.at) * d >= 0)) return;
    const j = near(F.opens, F.ax === 'y' ? b.x : b.y);
    if (j === F.good) {
      if (F.doors && !openNow(F.doors[j], j, i)) { if (F.ax === 'y') { b.y = F.at - 0.12 * d; S.py = b.y; } else { b.x = F.at - 0.12 * d; S.px = b.x; } b.v = Math.min(b.v, 0.06); S.waitT = now() + 900; if (now() > (S.knock || 0)) { S.knock = now() + 5200; S.msgHold = 0; S.spray = 0.6; Sound.impact(false); Pad.rumble('bump'); say('gyeol', '지금은 닫혔습니다. 그래도 <b>잘 골랐어요</b>. 몇 번 닫혔든 다음에 열릴 기회는 똑같습니다. ' + (F.wait || '') + ' 시계도 멈췄으니 기다려 보죠.', null, false, 2); } return; }
      S.fi = i + 1; S.way = (S.way || []).concat(j); if (F.lit != null) { S.lit = (S.lit || []).concat(F.lit); Sound.bell(1, 0.6); (S.lamps = S.lamps || []).push(pos(F, j)); }
      S.cp = { wp: S.wp, time: S.time, dist: S.dist, x: b.x + (F.ax === 'y' ? 0 : 0.2 * d), y: b.y + (F.ax === 'y' ? 0.2 * d : 0), trail: S.trail.slice(), name: '지나온 갈림길', fi: S.fi, lit: S.lit, way: S.way };
      Pad.rumble('yes'); S.msgHold = 0;
      if (F.urn) { const [k, n] = F.urn[j], win = Math.random() < k / n; if (win) S.found = (S.found || 0) + 1; { const o = F.urn[1 - j]; if (Math.random() < o[0] / o[1]) S.rkn = (S.rkn || 0) + 1; } if (i + 1 === c.forks.length && c.tallyUp) c.tallyUp(S.found || 0, S.rkn || 0); Sound.sfx(win ? 'unlock' : 'miss', win ? 0.7 : 0.4); bigText(win ? '편지 조각!' : '빈 상자!'); say('dot', (win ? '조각이다! ' : '비었다! 그래도 <b>잘 골랐다</b>! 이번 한 번은 운이 없었다! ') + '방금 그 상자는, ' + F.yes, null, false, 2); } else { Sound.sfx('success', 0.6); bigText(F.big || '이 길이다!'); say('dot', F.yes + (F.doors ? (() => { const q = doorState(F.doors[j], j, i); return q.n > 2 ? ` 그 전에 문이 ${q.n - 1}번 움직이는 동안 ${q.k - 1}번 열렸다. 몇 번으로는 들쭉날쭉하다!` : ''; })() : ''), null, false, 2); if (c.dice && i + 1 === c.forks.length && c.tallyUp) c.tallyUp(S.tally || {}, S.rolls || 0); }
      return;
    }
    S.picks++; F.bad = (F.bad || 0) + 1; F.hit = j; const hint = typeof F.hint === 'function' ? F.hint(j) : [].concat(F.hint)[j] || F.hint; if (F.bad > 1) return H.over(hint, F.tell);
    const p = pos(F, j); back(F.ax === 'y' ? p[0] : F.at - 1.2 * d, F.ax === 'y' ? F.at - 1.2 * d : p[1], 10, hint + ' <i class="pen">한 번 더 틀리면 게임오버!</i>');
  }
  // 상자 떼: 늘 화면을 보고 늘어선다. 멀리서는 조각 든 상자가 금빛으로 보이고, 가까이 가면 뚜껑을 닫고 섞는다
  function urnOver(x, y, k, n, col) { const S = S0(), a = S.camA == null ? S.boat.th : S.camA, rx = Math.sin(a), ry = -Math.cos(a), shut = Math.hypot(x - S.boat.x, y - S.boat.y) < 2.1, out = [], per = n > 6 ? 5 : n, w = 0.27; for (let i = 0; i < n; i++) { const d = ((i % per) - (per - 1) / 2) * w + (shut ? 0.03 * Math.sin(now() / 90 + i * 2) : 0); out.push({ type: 'crate', pts: [[x + rx * d, y + ry * d, 1.0 - Math.floor(i / per) * w]], color: shut ? '#a8703a' : i < k ? '#ffc93a' : '#8d7a66', size: 30, lid: shut }); } out.push(T3(x, y, 1.0 + w * 1.4, shut ? '뚜껑 닫고 섞었다!' : `${n}개 가운데 ${k}개`, col || WHT, { size: 26 })); return out; }
  // ---------- 여닫히는 문 ----------
  // doors[갈래] = {p:[문마다 열릴 기회], any:하나라도 열리면}. 2초마다 문마다 따로 다시 정한다. 지나갈 수 있던 때를 세어 보여 준다
  const DT = 2000, key = (i, j) => i + '_' + j;
  function doorState(D, j, i) { const S = S0(), M = S.doors || (S.doors = {}), q = M[key(i, j)] || (M[key(i, j)] = { at: -1e9, n: 0, k: 0, st: [] }); if (S.quiz || S.over) { q.at += now() - (q.seen || now()); q.seen = now(); return q; } q.seen = now(); if (now() - q.at > DT) { q.at = now(); q.st = D.p.map(p => Math.random() < p); q.ok = D.any ? q.st.some(Boolean) : q.st.every(Boolean); q.n++; if (q.ok) q.k++; } return q; }
  const openNow = (D, j, i) => doorState(D, j, i).ok;
  function doorOver(F, i, j) {
    const D = F.doors[j], q = doorState(D, j, i), [x, y] = pos(F, j), out = [], up = Math.min(1, (now() - q.at) / 260), hid = Math.hypot(x - S0().boat.x, F.at - S0().boat.y) < 2.6 && !(now() < (S0().waitT || 0)), one = (cx, cy, w, open) => { if (hid) return void [-w, w].forEach(u => out.push(L3([[cx + u, cy, 0], [cx + u, cy, 1.25]], '#3a2a1c', 6))); const z = open ? 0.62 * up : 0.62 * (1 - up), c = open ? '#8dffc0' : '#e0703a'; for (let k = 0; k <= 4; k++) { const u = cx - w + 2 * w * k / 4; out.push(L3([[u, cy, z + (open ? 0.42 * up : 0.42 * (1 - up))], [u, cy, z + 0.58]], c, 5)); } [0.12, 0.46].forEach(h => out.push(L3([[cx - w, cy, z + h], [cx + w, cy, z + h]], c, 4))); [-w, w].forEach(u => out.push(L3([[cx + u, cy, 0], [cx + u, cy, 1.25]], '#3a2a1c', 6))); };
    if (D.p.length === 1) one(x, y, 0.66, q.st[0]); else if (D.any) { one(x - 0.42, y, 0.38, q.st[0]); one(x + 0.42, y, 0.38, q.st[1]); } else { one(x, y + 0.75 * (F.dir || 1), 0.66, q.st[1]); one(x, y, 0.66, q.st[0]); }
    if (hid) for (let k = 0; k < 7; k++) out.push({ type: 'fog', pts: [[x + (k - 3) * 0.26 + 0.06 * Math.sin(now() / 900 + k), y, 0.45 + 0.2 * Math.sin(k * 2.4 + now() / 1100)]], r: 0.62, a: 0.6 });
    out.push(T3(x, y, 1.42, F.names[j], F.hit === j ? RED : WHT, { size: 27, dy: -14 })); return out;
  }
  // 고를 물목을 배에서 본 방향과 함께 위에 늘 보인다. 화면 밖에 있어도 빠뜨리지 않는다
  let chipAt = 0;
  function chips() {
    const S = S0(), c = S.cfg, F = c.forks && c.forks[S.fi || 0]; let el = $('hm-forks'); if (!el) { el = document.createElement('div'); el.id = 'hm-forks'; $('puzzle').appendChild(el); } const on = F && S.mode === 'pilot' && (S.phase === 'run' || S.phase === 'ready') && !S.quiz && !S.pend; el.className = on ? 'on' : ''; if (!on || now() - chipAt < 120) return; chipAt = now(); const b = S.boat;
    const L = F.opens.map((q, i) => { const [x, y] = pos(F, i); return { i, d: wrapA(Math.atan2(y - b.y, x - b.x) - b.th) }; }).sort((p, q) => q.d - p.d), mid = L.reduce((p, q) => Math.abs(q.d) < Math.abs(p.d) ? q : p);
    el.innerHTML = L.map(({ i, d }) => { const bad = F.hit === i, ar = d > 1.15 ? '◀◀' : d > 0.4 ? '◀' : d < -1.15 ? '▶▶' : d < -0.4 ? '▶' : i === mid.i ? '▲' : d > mid.d ? '◀' : '▶' , t = F.urn ? `<u>${'■'.repeat(F.urn[i][0])}<s>${'■'.repeat(F.urn[i][1] - F.urn[i][0])}</s></u>${F.urn[i][1]}개 중 ${F.urn[i][0]}개` : F.names[i] + (F.doors ? `<em>${F.doors[i].say}</em>` : ''); return `<span class="${bad ? 'bad' : ''}"><i>${bad ? '✕' : ar}</i><b>${t}</b></span>`; }).join('');
  }
  function over() {
    const S = S0(), c = S.cfg, b = S.boat, out = [];
    if (c.forks && (S.phase === 'run' || S.phase === 'ready')) { const F = c.forks[S.fi || 0]; if (F) F.opens.forEach((q, i) => { const [x, y] = pos(F, i), bad = F.hit === i; if (F.doors) return void out.push(...doorOver(F, S.fi || 0, i)); if (F.urn) out.push(...urnOver(x, y, F.urn[i][0], F.urn[i][1], bad ? RED : WHT)); else out.push(T3(x, y, c.dice ? 1.35 : 0.85, (bad ? '✕ ' : '') + F.names[i] + (c.dice ? ' ▼' : ''), bad ? RED : WHT, { size: 28 })); const w = 0.72, h = F.ax === 'y' ? [[x - w, y], [x + w, y]] : [[x, y - w], [x, y + w]]; h.forEach(([u, v]) => out.push(L3([[u, v, 0], [u, v, 0.62]], '#3a2a1c', 5), DOT(u, v, 0.66, bad ? RED : '#ffe9b0', 9, true))); }); }
    (S.lamps || []).forEach(([x, y]) => out.push(L3([[x + 0.95, y, 0], [x + 0.95, y, 0.75]], '#5a3a18', 5), DOT(x + 0.95, y, 0.8 + 0.03 * Math.sin(now() / 400), '#ffc23a', 17, true)));
    if (c.dice) out.push(...diceOver());
    return out;
  }

  // ---------- 주사위 둘의 줄: 합이 나온 줄에 포탄이 떨어진다 ----------
  const LX = s => s - 7 + (S0().cfg.dice.x || 0);
  function diceOver() {
    const S = S0(), b = S.boat, out = [], q = S.roll; for (let s = 2; s <= 12; s++) { const x = LX(s), y = q ? q.y : Math.min(7, b.y + 1.15), al = Math.abs(Math.sin(S.camA == null ? b.th : S.camA)); if (al < 0.75 && s % 2 && s !== 7 && !((S.cfg.forks[S.fi || 0] || {}).opens || []).includes(x) || q && q.s === s) continue; out.push(T3(x, y, 0.08, String(s), q && q.s === s ? RED : s === 7 ? ORG : WHT, { size: q && q.s === s ? 38 : 24 })); }
    if (q) { const x = LX(q.s), y = q.y; [-0.5, 0.5].forEach(d => out.push(L3([[x + d, y - 1.6, 0.04], [x + d, y - 0.8, 0.04], [x + d, y, 0.04], [x + d, y + 1, 0.04], [x + d, y + 2.2, 0.04]], RED, 4, { dash: [14, 10] }))); out.push(T3(x, y, 0.55, `합 ${q.s}`, RED, { size: 34 })); out.push(L3([[x - 0.42, y - 0.42, 0.04], [x + 0.42, y - 0.42, 0.04], [x + 0.42, y + 0.42, 0.04], [x - 0.42, y + 0.42, 0.04], [x - 0.42, y - 0.42, 0.04]], RED, 4, { glow: true })); if (q.t < 0.7) out.push(DOT(x, y, 0.1 + q.t * 6, '#ffb060', 11, true)); }
    return out;
  }
  function diceStep(dt) {
    const S = S0(), D = S.cfg.dice, b = S.boat; S.tally = S.tally || {}; const q = S.roll;
    if (!q) { S.rollT = (S.rollT == null ? 1.5 : S.rollT) - dt; if (S.rollT > 0 || b.y > 6.6) return; const a = 1 + Math.floor(Math.random() * 6), d = 1 + Math.floor(Math.random() * 6); S.roll = { a, d, s: a + d, t: 2.1, y: Math.min(7, b.y + 1.15) }; Sound.sfx('dial', 0.8); return; }
    q.y += (Math.min(7, b.y + Math.max(0, q.t) * b.v) - q.y) * Math.min(1, dt * 4); q.t -= dt; if (q.t > 0) return;
    const x = LX(q.s), hit = Math.abs(b.x - x) < 0.5 && Math.abs(b.y - q.y) < 0.75; S.tally[q.s] = (S.tally[q.s] || 0) + 1; S.rolls = (S.rolls || 0) + 1; S.fx3.push({ type: hit ? 'spark' : 'splash', x: hit ? b.x : x, y: q.y, age: 0 }); Sound.impact(hit); S.roll = null; S.rollT = D.every || 0.7;
    if (hit) { S.time += 1 / 6; b.v *= 0.7; S.shake = 1.5; S.flash = 0.35; Pad.rumble('boom'); say('seojin', (6 - Math.abs(q.s - 7) >= 5 ? ['맞았다! 여긴 합 <b>' + q.s + '</b> 줄, 36칸 가운데 ' + (6 - Math.abs(q.s - 7)) + '칸이야! 자주 맞는 자리라고!', '또 맞았어! 가운데에 오래 있으면 안 돼! 얼른 건너!'][S.hitN = S.hitN ? 1 : 0] : 6 - Math.abs(q.s - 7) <= 2 ? `맞았다! 36칸 가운데 겨우 ${6 - Math.abs(q.s - 7)}칸짜리에 맞다니! 이건 정말 운이 없었어!` : `맞았다! 합 <b>${q.s}</b>, 36칸 가운데 ${6 - Math.abs(q.s - 7)}칸짜리 줄이야!`) + penal(10) + ((S.hitN = 1) && ''), null, true, 2); } else if (Math.abs(b.x - x) < 1.4) { if ((S.dodged = (S.dodged || 0) + 1) < 4) say('dot', ['피했다! 꼬리 깃털이 젖었다!', '또 피했다! 도트가 봐도 멋지다!', '세 번 피했다! 배가 춤을 춘다!'][S.dodged - 1], null, false, 2); S.spray = 1; S.shake = 0.5; Pad.rumble('gust', 0.5); }
  }

  // ---------- 왼쪽 위 판: 나무 그림이나 주사위 기록 ----------
  let qg = null;
  const die = (g, x, y, n, u, red) => { g.fillStyle = red ? '#d8432c' : '#f8f1de'; g.strokeStyle = '#4a2c12'; g.lineWidth = 3; g.beginPath(); g.roundRect(x - u, y - u, 2 * u, 2 * u, u * 0.3); g.fill(); g.stroke(); g.fillStyle = red ? '#fff6e0' : '#2a1a14'; PIPS[n].forEach(([a, b]) => { g.beginPath(); g.arc(x + a * u * 0.5, y + b * u * 0.5, u * 0.17, 0, 6.3); g.fill(); }); };
  // t: {a:[첫 갈래 이름], b:[다음 갈래 이름], lit:[불 켠 길 번호], on:지금 간 첫 갈래}
  function tree(g, x, y, w, h, t, z, ink) {
    const A = t.a.length, B = t.b.length, N = A * B, X = [x, x + w * 0.42, x + w * 0.86], ya = i => y + h * (i + 0.5) / A, yb = k => y + h * (k + 0.5) / N; g.lineCap = 'round'; g.textBaseline = 'middle';
    for (let i = 0; i < A; i++) { const s1 = t.step == null || t.step > 0; if (!s1) continue; g.strokeStyle = t.on === i ? '#ffd76a' : ink; g.lineWidth = t.on === i ? 7 : 4; g.beginPath(); g.moveTo(X[0], y + h / 2); g.lineTo(X[1], ya(i)); g.stroke(); g.font = `700 ${z}px ` + FONT; g.textAlign = 'center'; g.fillStyle = ink; g.fillText(t.a[i], (X[0] + X[1]) / 2, (y + h / 2 + ya(i)) / 2 - z * 0.8);
      for (let j = 0; j < B; j++) { const k = i * B + j; if (t.step != null && t.step < 2 + k) continue; const lit = t.lit && t.lit.includes(k); g.strokeStyle = ink; g.lineWidth = 3; g.beginPath(); g.moveTo(X[1], ya(i)); g.lineTo(X[2], yb(k)); g.stroke(); g.fillStyle = lit ? '#ffc93a' : t.lit ? 'rgba(20,16,30,0.9)' : '#c8620e'; g.beginPath(); g.arc(X[2] + z * 0.7, yb(k), z * 0.42, 0, 6.3); g.fill(); if (t.lit && !lit) { g.strokeStyle = '#ff7a5a'; g.lineWidth = 4; g.stroke(); } if (t.lit && !lit && !t.plain) { g.fillStyle = '#fff'; g.font = `700 ${z * 0.8}px ` + FONT; g.fillText('?', X[2] + z * 0.7, yb(k)); } g.font = `700 ${z * 0.8}px ` + FONT; g.fillStyle = ink; g.textAlign = 'left'; g.fillText(t.b[j], X[2] + z * 1.35, yb(k)); g.textAlign = 'center'; } }
  }
  function board() {
    const S = S0(), c = S.cfg; let el = $('hm-quad'); if (!el) { el = document.createElement('canvas'); el.id = 'hm-quad'; el.width = 480; el.height = 420; $('puzzle').appendChild(el); } const HQ = c.close ? 190 : c.dice ? 330 : 420; if (el.height !== HQ) el.height = HQ; qg = el.getContext('2d');
    const F = c.forks && c.forks[S.fi || 0], G = F && F.tree != null ? c.trees[F.tree] : null, on = S.mode === 'pilot' && (S.phase === 'run' || S.phase === 'ready') && !S.quiz && !S.pend && (G || c.dice || c.close); el.className = on ? 'on' : ''; if (!on) return; const g = qg;
    g.clearRect(0, 0, 480, 420); g.fillStyle = 'rgba(16,14,30,0.82)'; g.strokeStyle = '#c9973f'; g.lineWidth = 6; g.beginPath(); g.roundRect(4, 4, 472, HQ - 8, 26); g.fill(); g.stroke();
    if (c.dice) { const q = S.roll, T = S.tally || {}; if (q) { die(g, 150, 78, q.a, 44, true); die(g, 262, 78, q.d, 44); g.font = '700 64px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffb060'; g.fillText('= ' + q.s, 388, 80); } else { g.font = '28px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffe9b0'; g.fillText('다음 주사위…', 240, 78); }
      const m = Math.max(4, ...Object.values(T)); for (let s = 2; s <= 12; s++) { const x = 46 + (s - 2) * 39, h = (T[s] || 0) / m * 110; g.fillStyle = s === 7 ? '#ff9a4a' : '#7cc8ff'; g.fillRect(x - 13, 268 - h, 26, h); g.fillStyle = '#fff3cf'; g.font = '700 24px ' + FONT; g.fillText(s, x, 294); } g.strokeStyle = '#c9973f'; g.lineWidth = 3; g.beginPath(); g.moveTo(24, 270); g.lineTo(456, 270); g.stroke(); return; }
    if (c.close) { const f = clamp(1 - S.time / S.limit, 0, 1) * 6; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 32px ' + FONT; g.fillStyle = '#ffe9b0'; g.fillText(`안개를 붙잡아 둔 모래 ${Math.ceil(f)}자루`, 240, 44); for (let i = 0; i < 6; i++) { const x = 65 + i * 70, y = 124, u = clamp(f - i, 0, 1); g.save(); g.beginPath(); g.ellipse(x, y, 29, 36, 0, 0, 6.3); g.fillStyle = '#4a3a2a'; g.fill(); g.clip(); g.fillStyle = '#e8b45a'; g.fillRect(x - 30, y + 36 - 72 * u, 60, 72 * u); g.restore(); g.strokeStyle = '#fff3cf'; g.lineWidth = 4; g.beginPath(); g.ellipse(x, y, 29, 36, 0, 0, 6.3); g.stroke(); g.fillStyle = '#c9973f'; g.fillRect(x - 11, y - 46, 22, 10); } return; }
    g.font = '700 28px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffe9b0'; g.fillText(F.tree ? '빠진 등불을 찾아라' : '등불 부표를 띄운 길', 240, 38); tree(g, 34, 66, 330, 340, { a: G.a, b: G.b, plain: !!F.tree, lit: G.lit.concat((S.lit || []).filter(k => k >= 100 * F.tree && k < 100 * F.tree + 100).map(k => k % 100)), on: F.second ? (S.way || []).slice(-1)[0] : null }, 34, '#fff3cf');
  }

  // ---------- 항해 중 매 순간 ----------
  function step(dt, t, ox) {
    const S = S0(), c = S.cfg, b = S.boat, f = S.fx3 || (S.fx3 = []); if (now() < (S.waitT || 0)) S.time -= dt / MIN; for (let i = f.length - 1; i >= 0; i--) { f[i].age += dt; if (f[i].age > 1.6) f.splice(i, 1); }
    const px = S.px == null ? b.x : S.px, py = S.py == null ? b.y : S.py; S.px = b.x; S.py = b.y; if (c.forks) forkStep(px, py); if (c.dice) diceStep(dt);
    (c.asks || []).forEach((q, i) => { if (S.askDone[i] || S.quiz || S.pend) return; if (q.fi != null && (S.fi || 0) !== q.fi || q.wp != null && S.wp !== q.wp || q.x != null && !(q.dir < 0 ? b.x <= q.x : b.x >= q.x) || q.y != null && !(q.ydir < 0 ? b.y <= q.y : b.y >= q.y)) return; S.askDone[i] = 1;
      if (q.kick) { b.th += q.kick; b.vh = b.th; S.spray = 1; S.shake = 1.1; S.flash = 0.25; Sound.impact(false); Sound.sfx('creak', 0.7, 1.1); Pad.rumble('gust'); S.msgHold = 0; say(q.say.who, q.say.text, q.say.name, false, 2); return; }
      if (q.say && !q.text) { if (q.boom) { Sound.cannon(); S.shake = 0.9; Pad.rumble('gust'); S.fx3.push({ type: 'splash', x: b.x + 0.8, y: b.y - 0.5, age: 0 }); } S.msgHold = 0; say(q.say.who, q.say.text, q.say.name, false, 2); return; }
      ask(Object.assign({}, q, { done: () => { if (q.after) say(q.after.who, q.after.text, q.after.name, false, 2); } }), null); });
  }
  function reset(c) { const S = S0(), p = S.cp; S.fx3 = []; S.px = S.py = null; S.camA = null; S.askDone = p && S.askDone || {}; S.fi = p && p.fi || 0; S.lit = p && p.lit || []; S.way = p && p.way || []; S.roll = null; S.rollT = null; S.dodged = 0; S.doors = null; S.knock = 0; if (!p) { S.found = 0; S.rkn = 0; S.lamps = []; S.tally = {}; S.rolls = 0; } $('puzzle').classList.remove('twin'); (c.forks || []).forEach((F, i) => { if (i >= S.fi) { F.bad = 0; F.hit = null; } }); }
  function barView() { const S = S0(), b = S.boat; S.camA = S.camA == null ? b.th : S.camA + wrapA(b.th - S.camA) * 0.045; const a = S.camA, cx = Math.cos(a), cy = Math.sin(a), u = S.cfg.dice ? 1 : 0; const w = S.quiz && S.cfg.close ? 1.7 : 0; return { p: [b.x - cx * (3.4 + u * 0.2 + w), 2.0 + u * 1.1 + w * 0.5, -(b.y - cy * (3.4 + u * 0.2 + w))], l: [b.x + cx * (2 + u * 0.4), 0.7 - u * 0.4, -(b.y + cy * (2 + u * 0.4))], fov: 66 + u * 2, tau: 0.16 }; }

  // ---------- 다른 배 ----------
  const hold = () => null, onEvent = () => {};
  function ships() { const S = S0(), c = S.cfg; if (S.gun && S.gun.tw && (S.phase === 'gun' || S.phase === 'rescue')) return ghostShips(S.gun); return (c.cast || []).map(o => { if (!o.orbit) return Object.assign({}, o); const a = (o.a0 || 0) + now() / 1000 * (o.w || 0.12), q = o.orbit; return Object.assign({}, o, { x: q[0] + Math.cos(a) * q[2], y: q[1] + Math.sin(a) * q[2], yaw: a + Math.PI / 2 }); }); }
  function labels() { return ships().filter(o => o.name).map(o => ({ x: o.x, y: o.y, name: o.name, color: o.color, h: 0.85, far: 5 })); }
  function closeIn() { const S = S0(), c = S.cfg; let el = $('hm-close'); if (!el) { if (!c.close) return; el = document.createElement('div'); el.id = 'hm-close'; $('puzzle').appendChild(el); } const on = c.close && S.mode === 'pilot' && S.phase === 'run', k = on ? clamp(S.time / S.limit, 0, 1) : 0; el.style.opacity = on ? 0.25 + 0.75 * k : 0; el.style.setProperty('--r', Math.round(78 - 46 * k) + '%'); }
  function chart() { const S = S0(), c = S.cfg; board(); chips(); closeIn(); if (S.mode === 'control' || S.side) return; if (c.forks && S.mode === 'after') c.forks.forEach(F => F.opens.forEach((q, i) => { const [x, y] = pos(F, i); label(F.urn ? `${F.urn[i][1]}개 중 ${F.urn[i][0]}개` : F.names[i], sx(x), sy(y) - 24, i === F.good ? '#8ff0c8' : '#d8c9a0'); })); }

  // ---------- 해전: 유령선 찾기 (c.twin) ----------
  // 종이 울릴 때마다 유령선은 왼쪽이나 오른쪽으로 한 칸. 길이 가장 많이 모이는 칸을 쏜다
  let duelAt = 0; document.addEventListener('newchapter', () => { duelAt = 0; }); const YG = 3.2;
  async function twin(c) {
    const S = S0(), K = c.twin, th = Math.PI / 2; S.boat = { x: K.us[0], y: K.us[1], th, vh: th, v: 0 }; S.throttle = 0; S.battle = null; S.dial = S.back = null; S.wp = 0; S.trail = [];
    const G = S.gun = { tw: true, K, ri: 0, a: 0, fx: [], miss: 0, taken: 0, waste: 0, shots: 0, hp: K.rounds.length, state: 'wait', cut: 3, inc: null };
    c.marks = (c.gunMarks || []).slice(); S.use3d = Sea3D.scene(Object.assign({}, c, { route: [], noLight: true })); $('puzzle').classList.toggle('pilot3d', S.use3d); $('puzzle').classList.remove('brief');
    if (!S.use3d) S.mode = 'control'; $('puzzle').classList.add('gunning', 'twin'); $('pz-controls').innerHTML = ''; $('pz-mission').innerHTML = K.mission; $('pz-step').textContent = (c.step || '') + ' · 유령선 찾기'; setButtons([]); S.phase = 'gun'; H.audioOn(c.storm || 0); Sound.bell(2, 0.6); if (!S.use3d) S.draw = () => {};
    const from = duelAt; duelAt = 0; G.hp -= from;
    for (G.ri = from; G.ri < K.rounds.length; G.ri++) {
      const r = G.r = K.rounds[G.ri]; G.a = 0; G.miss1 = 0; G.unlucky = 0; G.sure = null; G.won = false; G.ghost = null; G.state = 'wait'; G.n = r.hide && !r.pre ? r.n - 1 : 0; S.msgHold = 0; for (const l of [].concat(r.say)) { await H.read(l); if (!S0()) return; }
      if (!await bells(r)) return; say('dot', r.tip, null, true, 1); await new Promise(res => { G.win = res; }); if (!S0()) return; await gsleep(3000); if (!S0()) return;
    }
    G.state = 'done'; ui(); await gsleep(400); $('puzzle').classList.remove('gunning'); const el = $('hm-gun'); if (el) el.className = '';
  }
  async function bells(r) { const S = S0(), G = S.gun; G.state = 'wait'; G.cut = 3; G.seen = 0; G.won = false; G.ghost = null; G.n = 0; G.sure = null; ui(); S.flash = 0.3; await gsleep(700); for (let i = 1; i <= r.n; i++) { if (S0() !== S || S.over) return false; G.n = i; Sound.bell(1, 0.7); Pad.rumble('bump', 0.4); bigText(`종 ${i}번`); await gsleep(G.shots > G.ri ? 450 : 850); } if (S0() !== S || S.over) return false; G.a = r.a0 == null ? r.n : r.a0; G.state = 'aim'; G.cut = 1; ui(); return true; }
  const cellX = (r, k) => (r.x || 0) - r.n + 2 * k, best = r => { const v = Array.from({ length: r.n + 1 }, (_, k) => ways(r, r.n, k)), m = Math.max(...v); return v.map((q, i) => q === m ? i : -1).filter(i => i >= 0); };
  function aim(d) { const S = S0(), G = S.gun; if (!G || G.state !== 'aim') return; const a = clamp(G.a + d, 0, G.r.n); if (a !== G.a) { G.a = a; Sound.sfx('dial', 0.5); ui(); } }
  function fire() { const S = S0(), G = S.gun; if (!G || G.state !== 'aim' || now() - (G.fireAt || 0) < 500 || now() - (G.aimAt || 0) < 700) return; G.fireAt = now(); G.state = 'fly'; G.shots++; ui(); S.shake = 1.2; S.flash = 0.25; Sound.cannon(); Pad.rumble('fire'); G.ball = { u: 0 }; G.fx.push({ type: 'smoke', x: S.boat.x, y: S.boat.y + 0.4, age: 0 }); say('seojin', '쾅!', null, true, 2); }
  function land() {
    const S = S0(), G = S.gun, r = G.r, ok = best(r).includes(G.a), all = 2 ** (r.n - (r.pre || 0)); G.ball = null; Sound.impact(ok); S.shake = 0.9; let k = 0;
    // 진짜로 종 수만큼 동전을 던져 자리를 정한다. 앞에 빗나갔다고 다음에 더 잘 맞지는 않는다. 두 번 빗나가면 포탄 바람에 안개가 걷혀 배가 보이고, 보고 쏜다
    for (let i = 0; i < r.n; i++) k += i < (r.pre || 0) || Math.random() < 0.5 ? 1 : 0; const sure = G.sure != null; if (sure) k = G.sure; G.ghost = k; G.seen = now(); G.fx.push({ type: k === G.a ? 'hit' : 'splash', x: cellX(r, G.a), y: YG, age: 0 });
    if ((ok || sure) && k === G.a) { S.slow = 0.35; S.flash = 0.4; Pad.rumble('hit'); G.hp--; G.state = 'won'; G.won = true; G.wonAt = now(); G.fx.push({ type: 'spark', x: cellX(r, k), y: YG, age: 0 }, { type: 'smoke', x: cellX(r, k), y: YG, age: 0 }); bigText('명중!'); Sound.sfx('success', 0.5); ui(); say('dot', ok ? r.hit : `안개가 걷혀서 보고 맞혔다! 이번엔 <b>${ways(r, r.n, k)}갈래</b>짜리 칸에 있었다. 그래도 처음에 고른 <b>${ways(r, r.n, best(r)[0])}갈래</b>짜리 칸이 가장 있을 만하다!`, null, true, 2); G.sure = null; return G.win(); }
    if (sure) { G.state = 'aim'; ui(); say('seojin', '배가 저기 보이잖아! 보이는 칸을 쏴!', null, true, 2); return; }
    if (ok && G.unlucky >= 1) { G.unlucky++; G.state = 'wait'; ui(); say('seojin', '또 빗나갔어! 어? 포탄 바람에 <b>안개가 걷혔다!</b> 저기 보인다! 네가 쏴!', null, true, 2); G.sure = k; setTimeout(() => { if (S0() !== S || S.over) return; G.state = 'aim'; ui(); }, 900); return; }
    if (!ok && k === G.a) { G.state = 'wait'; ui(); say('gyeol', `운으로 스쳤습니다! 맞았다고 잘 고른 것은 아니에요. 그 칸은 ${all}갈래 가운데 <b>${ways(r, r.n, G.a)}갈래</b>뿐입니다. 길이 더 많이 모이는 칸은 어디일까요?`, null, true, 2); setTimeout(() => { if (S0() === S && !S.over) bells(r); }, 3600); return; }
    if (ok) { G.unlucky++; G.state = 'wait'; ui(); say('gyeol', `운이 없었습니다. 그래도 고른 칸은 맞아요! ${all}갈래 가운데 <b>${ways(r, r.n, G.a)}갈래</b>. 같은 방법으로 다시!`, null, true, 2); setTimeout(() => { if (S0() === S && !S.over) bells(r); }, 3000); return; }
    Pad.rumble('no'); G.miss++; G.miss1++; const hint = `그 칸으로 오는 길은 <b>${ways(r, r.n, G.a) || '한 갈래도 없다'}${ways(r, r.n, G.a) ? '갈래</b>뿐이다' : '</b>'}! 길이 더 많이 모이는 칸이 있다!`, m = best(r)[0], tell = `${r.pre ? '앞의 두 번은 오른쪽으로 정해졌다. 남은' : '종'} ${r.n - (r.pre || 0)}번이면 길은 모두 <b>${all}갈래</b>. 가장 많이 모이는 칸은 왼쪽에서 <b>${m + 1}째</b>, ${ways(r, r.n, m)}갈래다. 바로 앞 줄의 이웃한 두 수를 더하면 나온다.`;
    if (G.miss1 > 1) { G.state = 'wait'; ui(); duelAt = G.ri; S.overBtn = '이 판부터 다시'; return H.over(hint, tell); } G.state = 'wait'; G.show = G.ri; ui(); S.time += 1 / 6; say('gyeol', hint + penal(10) + ' <i class="pen">한 번 더 틀리면 게임오버!</i>', null, true, 2); setTimeout(() => { if (S0() !== S || S.over) return; Sound.cannon(); S.shake = 1.6; S.flash = 0.35; Pad.rumble('boom'); G.fx.push({ type: 'splash', x: S.boat.x + 0.7, y: S.boat.y + 0.7, age: 0 }); say('seojin', '으악! 유령선이 되쏜다! 안개 속에서 날아왔어!', null, true, 2); }, 1700); setTimeout(() => { if (S0() === S && !S.over) bells(r); }, 4200);
  }
  function ui() {
    let el = $('hm-gun'); if (!el) { el = document.createElement('div'); el.id = 'hm-gun'; $('puzzle').appendChild(el); } const S = S0(), G = S && S.gun; if (!G) { el.className = ''; return; } if (G.state === 'aim' && G.was !== 'aim') G.aimAt = now(); G.was = G.state; el.className = G.state === 'aim' ? 'on' : ''; if (G.state !== 'aim') return; const r = G.r;
    el.innerHTML = `<div class="t tw">종 <b>${r.n}번</b> · 종마다 왼쪽이나 오른쪽으로 한 칸</div><div class="r"><button data-g="-">◀ 왼쪽</button><span>쏠 칸 <b>${G.a + 1}</b> / ${r.n + 1}</span><button data-g="+">오른쪽 ▶</button><button class="f" data-g="f">쏴라! <kbd data-key="fire"></kbd></button></div>`;
    el.querySelectorAll('button').forEach(b => { b.onclick = () => b.dataset.g === 'f' ? fire() : aim(b.dataset.g === '+' ? 1 : -1); });
  }
  function twinStep(dt) { const S = S0(), G = S.gun, d = dt / MIN * (G.K.tscale || 0.3); S.time += d; S.elapsed += d; if (G.cut > 0) G.cut--; for (let i = G.fx.length - 1; i >= 0; i--) { G.fx[i].age += dt; if (G.fx[i].age > 1.6) G.fx.splice(i, 1); } if (G.ball) { G.ball.u += dt / 1.1; if (G.ball.u >= 1) land(); } }
  function ghostShips(G) { const S = S0(), r = G.r || G.K.rounds[0]; if (S.phase === 'rescue') return [{ x: 0.6, y: YG - 0.6, yaw: 0.4, kind: 'ghost', hp: 0.4, name: '' }]; if (!G.n) return [{ x: r.x || 0, y: YG, yaw: 0, kind: 'ghost', name: '' }]; if (G.ghost != null && (G.won || G.sure != null || now() - G.seen < 2800)) return [{ x: cellX(r, G.ghost), y: YG, yaw: 0, kind: 'ghost', hp: G.won ? 0.4 : 1, name: '' }]; return []; }
  function twinOver() {
    const S = S0(), G = S.gun, out = []; if (!G || S.phase !== 'gun' || !G.r || G.won && now() - G.wonAt > 1200) return out; const r = G.r, n = G.n || 0, x0 = r.x || 0, zt = 2.9, dz = 0.42, P = (i, k) => [x0 - i + 2 * k, YG, zt - i * dz];
    // 길이 갈라지는 그림: 종 한 번에 한 줄씩 내려온다
    for (let i = 0; i < n; i++) for (let k = 0; k <= i; k++) if (ways(r, i, k)) out.push(...(i < (r.pre || 0) ? [] : [L3([P(i, k), P(i + 1, k)], '#8fb6c8', 2)]), L3([P(i, k), P(i + 1, k + 1)], '#8fb6c8', 2));
    for (let i = 0; i <= n; i++) for (let k = 0; k <= i; k++) { if (!ways(r, i, k) && i < r.n) continue; const last = i === r.n, hide = last && r.hide && !G.won && G.show !== G.ri; out.push(T3(...P(i, k), hide ? '?' : String(ways(r, i, k)), last ? GLD : WHT, { size: last ? 30 : 23 })); }
    if (G.ghost == null && G.state !== 'won' && n && !(r.hide && G.show !== G.ri)) { const mx = choose(n, Math.floor(n / 2)); for (let k = 0; k <= n; k++) { if (!ways(r, n, k)) continue; const v = ways(r, n, k) / mx, x = x0 - n + 2 * k; for (let q = 0; q < 3; q++) out.push(DOT(x + (q - 1) * 0.3, YG, 0.4 + (q === 1 ? 0.35 : 0) + 0.05 * Math.sin(now() / 260 + q + k), '#7dffb0', r.hide && G.show !== G.ri ? 8 : 3 + 9 * v, true)); } }
    if (n === r.n) for (let k = 0; k <= r.n; k++) { const x = cellX(r, k), on = G.state === 'aim' && G.a === k, w = 0.42; out.push(L3([[x - w, YG - w, 0.05], [x + w, YG - w, 0.05], [x + w, YG + w, 0.05], [x - w, YG + w, 0.05], [x - w, YG - w, 0.05]], on ? '#ffe08a' : '#6f93a5', on ? 6 : 2, { glow: on })); if (on) out.push(L3([[x, YG, 0.05], [x, YG, zt - r.n * dz - 0.18]], '#ffe08a', 3, { dash: [6, 8] })); }
    if (G.ghost != null && (G.sure != null || now() - G.seen < 2800)) { const x = cellX(r, G.ghost); [-0.7, 0.7].forEach((d, i) => out.push({ type: 'fog', pts: [[x + d, YG, 0.4 + 0.05 * Math.sin(now() / 200 + i)]], r: 0.7, a: 0.35 })); }
    if (G.ball) { const x1 = cellX(r, G.a), u = G.ball.u, b = S.boat; for (let i = 7; i >= 0; i--) { const v = u - i * 0.025; if (v > 0) out.push(DOT(b.x + (x1 - b.x) * v, b.y + (YG - b.y) * v, 0.3 + 5 * v * (1 - v), i ? '#ff9a3c' : '#fff3c0', 10 - i, i < 4)); } }
    return out;
  }
  function fx() { const S = S0(), G = S.gun; return G && G.tw ? G.fx.slice() : S.fx3 && S.fx3.length ? S.fx3.slice() : null; }
  function view() { const S = S0(), G = S.gun, b = S.boat, n = G.r ? G.r.n : 2, u = Math.max(0, n - 2) * 0.55; if (G.won && now() - G.wonAt > 500) return { p: [cellX(G.r, G.a) - 1.2, 1.0, -(YG - 2.6)], l: [cellX(G.r, G.a), 0.6, -YG], fov: 54, tau: 0.5 }; return { p: [0, 2.0 + u * 0.2, -(b.y - 1.5 - u)], l: [0, 1.15, -YG], fov: 58, tau: 0.45, cut: G.cut > 0 }; }

  // ---------- 끝 장면 ----------
  const cineTime = () => now() / 1000 - S0().cineT;
  const endView = () => { const b = S0().boat; return { p: [b.x - 1.6, 1.1, -(b.y - 1.8)], l: [b.x + 0.4, 0.5, -(b.y + 1.6)], fov: 56, tau: 0.6, cut: cineTime() < 0.12 }; }, preyView = endView, cineView = endView, cineOver = () => null;
  const drawAfter = () => { const S = S0(), g = H.g(), c = S.cfg; if (!c.twin) return false; g.fillStyle = 'rgba(243,227,180,0.96)'; g.fillRect(8, 8, W - 16, sy(YMIN) - sx(XMIN) + 40); for (let i = 0; i <= 4; i++) for (let k = 0; k <= i; k++) { const x = W / 2 + (k * 2 - i) * 74, y = 110 + i * 96, m = choose(i, k) === Math.max(...Array.from({ length: i + 1 }, (_, q) => choose(i, q))); if (i < 4) [[-74], [74]].forEach(([d]) => seg(x, y, x + d, y + 96, '#b99a63', 3)); g.fillStyle = m ? '#ffd76a' : '#fff6da'; g.strokeStyle = '#8a5a1a'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, 30, 0, 6.3); g.fill(); g.stroke(); big(String(choose(i, k)), x, y + 1, '#5a2a0a', 30, 'center'); } big('이웃한 두 수를 더하면 아래 수', W / 2, 580, '#a03c05', 26, 'center'); return true; };

  // ---------- 길잡이 조작 ----------
  const seg = (x0, y0, x1, y1, col, w, dash) => { const g = H.g(); g.save(); g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.setLineDash(dash || []); g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); g.restore(); };
  const big = (s, x, y, col, z, al) => { const g = H.g(); g.font = `700 ${z || 22}px ` + FONT; g.textAlign = al || 'left'; g.textBaseline = 'middle'; g.fillStyle = col; g.fillText(s, x, y); };
  const HH = sy(YMIN) + 30, paper = () => { const g = H.g(); g.fillStyle = 'rgba(243,227,180,0.97)'; g.fillRect(8, 8, W - 16, HH - 16); };
  function opts(list, ans, after, hint, tell) { let busy = false, miss = 0; const S = S0(); setButtons([]); document.querySelectorAll('#pz-controls .hm-opts button').forEach(el => el.onclick = () => { if (busy || S.over) return; const v = +el.dataset.v; if (v !== ans) { S.wrongs = (S.wrongs || 0) + 1; el.disabled = true; el.classList.add('no'); Sound.sfx('miss', 0.6); Pad.rumble('no'); if (++miss > 1) { busy = true; return H.over(hint, tell); } say('dot', hint + ' <i class="pen">한 번 더 틀리면 게임오버!</i>', null, true); H.help(); return; } busy = true; el.classList.add('ans'); Sound.sfx('success', 0.6); after(); }); }
  const pick = L => `<div class="hm-opts${L.some(s => s.length > 4) ? ' wide' : ''}">${L.map((v, i) => `<button data-v="${i}">${v}</button>`).join('')}</div>`;
  function control(k, h) {
    const { wrong, right, idle, bind } = h, g = H.g(), S = S0(); let busy = false;
    const deeper = () => { const q = k.more; S.keyAdj = null; Sound.sfx('success', 0.6); $('pz-mission').innerHTML = q.mission; $('pz-controls').innerHTML = `<div class="hm-eq">${q.eq}</div>` + pick(q.opts); say('dot', q.prompt, null, true); opts(q.opts, q.ok, () => { say('dot', q.good, null, true); setButtons([{ label: k.go, primary: true, fn: () => { S.side = false; right(); } }]); }, q.hint, q.tell); };
    const dialer = (name, unit, min, max, init, extra) => { let n = init; const draw = () => { $('pz-controls').innerHTML = dial('n', name, n + unit) + (extra ? extra(n) : '') + `<div class="tip">${k.tip}</div>`; bind(d => mv(d === 'n+' ? 1 : -1)); }, mv = d => { if (busy) return; n = clamp(n + d, min, max); draw(); }; S.keyAdj = (dx, dy) => { const d = dx || dy; if (d) { if (S.touch) S.touch(); mv(d); } }; draw(); return () => n; };
    S.side = true;
    if (k.type === 'tree') {   // 갈래를 하나씩 그려 본 뒤 모두 몇 갈래인지 정한다
      const N = k.a.length * k.b.length; let st = 0, at = 0; const n = dialer(k.name || '부표', '개', 2, 12, k.init || 2);
      S.draw = () => { paper(); if (now() - at > 650 && st < k.a.length + 1) { at = now(); st++; Sound.sfx('dial', 0.3); } tree(g, 90, 60, 560, 480, { a: k.a, b: k.b, step: k.stop && !busy ? 1 + Math.min(st, k.b.length) : 2 + N, lit: null }, 30, '#5a3a18'); if (!busy) big('아래쪽 갈래도 마저 그려 보면?', 380, 565, '#a03c05', 25, 'center'); };
      setButtons([{ label: k.btn, primary: true, fn: async () => { if (busy || idle()) return; const v = n(); if (v !== N) return wrong(v < N ? k.low : k.high); busy = true; Sound.sfx('page', 0.6); await gsleep(1200); if (S0() !== S || S.over) return; deeper(); } }]); return true;
    }
    if (k.type === 'urn') {   // 두 떼를 백 번씩 열어 본다
      const T = k.urns, C = [0, 0]; let N = 0, run = 0; $('pz-controls').innerHTML = `<div class="hm-eq" id="u-n">아직 한 번도 안 열었다</div><div class="tip">${k.tip}</div>`;
      S.draw = () => { paper(); if (run > 0) { const m = Math.min(run, N < 10 ? 1 : 2); if (N < 10 ? now() - (S.ut || 0) > 140 : true) { S.ut = now(); for (let q = 0; q < m; q++) { N++; run--; T.forEach(([a, b], i) => { if (Math.random() < a / b) C[i]++; }); } if (N % 10 === 0) Sound.sfx('dial', 0.3); $('u-n').innerHTML = `<b>${N}번</b> 열었다`; if (!run) { busy = false; next(); } } }
        T.forEach(([a, b], i) => { const x = 200 + i * 360, per = 5; big(k.names[i], x, 58, '#5a3a18', 32, 'center'); for (let q = 0; q < b; q++) { const X = x + ((q % per) - 2) * 44, Y = 108 + Math.floor(q / per) * 44; g.fillStyle = q < a ? '#f0b429' : '#b9a27a'; g.strokeStyle = '#5a3a18'; g.lineWidth = 3; g.beginPath(); g.roundRect(X - 17, Y - 17, 34, 34, 5); g.fill(); g.stroke(); } big(`${b}개 가운데 ${a}개`, x, 208, '#a03c05', 25, 'center'); const top = 500; g.fillStyle = 'rgba(120,90,40,0.18)'; g.fillRect(x - 60, top - 250, 120, 250); const hh = N ? C[i] / N * 250 : 0; g.fillStyle = i ? '#4a9ac0' : '#e08a2a'; g.fillRect(x - 60, top - hh, 120, hh); big(N ? `${C[i]}번 나옴` : '', x, top + 32, '#5a3a18', 27, 'center'); if (N >= 100) big(`백에 ${Math.round(C[i] / N * 100)}`, x, top - hh - 20, '#5a3a18', 23, 'center'); }); };
      const next = () => { const off = C[0] - C[1] < N * 0.04, near = off && N < 200; say('gyeol', near ? `${C[0]}번과 ${C[1]}번. ${C[0] < C[1] ? '거꾸로 나왔네요. 이럴 때도 있습니다.' : '아직 비슷합니다.'} <b>백 번 더</b> 해 봅시다.` : N >= 200 && off ? `${C[0]}번과 ${C[1]}번. 이백 번을 해도 드물게 이렇게 나옵니다. 그럴 땐 상자가 몇 개 가운데 몇 개인지를 세면 됩니다.` : N >= 200 ? '많이 할수록 두 막대가 제자리에 모입니다. 이제 고를 수 있겠지요?' : `처음 몇 번은 들쭉날쭉했지요. ${N}번 열어 보니 모이는 자리가 보입니다.`, null, true); const again = { label: '백 번 더', primary: near, fn: () => { if (!busy) { busy = true; run = 100; } } }; setButtons(near ? [again] : [again, { label: k.btn, primary: true, fn: () => { if (!busy) deeper(); } }]); };
      setButtons([{ label: '백 번씩 열어 본다', primary: true, fn: () => { if (busy) return; busy = true; run = 100; } }]); return true;
    }
    if (k.type === 'dice') {   // 두 주사위의 서른여섯 칸. 합마다 몇 칸인지 본다
      const seen = {}, n = dialer('두 눈의 합', '', 2, 12, 2, v => { let m = 0; for (let a = 1; a < 7; a++) for (let b = 1; b < 7; b++) if (a + b === v) m++; seen[v] = m; return `<div class="hm-eq">합이 ${v}인 칸 <b>${m}칸</b> · 모두 36칸</div>`; });
      S.draw = () => { paper(); const u = 68, x0 = 150, y0 = 118, v = n(); for (let a = 1; a < 7; a++) { die(g, x0 + (a - 0.5) * u, y0 - 36, a, 22, true); die(g, x0 - 36, y0 + (a - 0.5) * u, a, 22); for (let b = 1; b < 7; b++) { const on = a + b === v; g.fillStyle = on ? '#ffb43a' : '#fff6da'; g.strokeStyle = '#a5834a'; g.lineWidth = 2; g.fillRect(x0 + (a - 1) * u, y0 + (b - 1) * u, u, u); g.strokeRect(x0 + (a - 1) * u, y0 + (b - 1) * u, u, u); big(String(a + b), x0 + (a - 0.5) * u, y0 + (b - 0.5) * u, on ? '#7a1f0a' : '#9a8662', on ? 34 : 25, 'center'); } } big(`${Object.keys(seen).length} / 11개 합을 봤다`, W / 2, 565, '#a03c05', 24, 'center'); };
      setButtons([{ label: k.btn, primary: true, fn: () => { if (idle()) return; const v = n(); if (v !== 7) return wrong(k.low); deeper(); } }]); return true;
    }
    if (k.type === 'share') {   // 하다 만 내기: 남은 두 판의 네 갈래를 보고 모래를 나눈다
      const n = dialer('우리 모래', '자루', 0, 8, 4, v => `<div class="hm-eq">우리 <b>${v}자루</b> · 스페이드 <b>${8 - v}자루</b></div>`); let shown = false;
      S.draw = () => { paper(); big('지금 우리 2승, 스페이드 1승. 먼저 3승!', W / 2, 50, '#5a3a18', 28, 'center'); ['우', '스'].forEach((a, i) => ['우', '스'].forEach((b, j) => { const q = i * 2 + j, y = 126 + q * 92, us = a === '우' || b === '우', full = { 우: '우리', 스: '스페이드' }; seg(60, 264, 210, 172 + i * 184, '#b99a63', 4); seg(210, 172 + i * 184, 372, y, '#b99a63', 4); big(full[a], 214, 150 + i * 184, '#5a3a18', 25, 'center'); big(full[b], 436, y, '#5a3a18', 25, 'center'); g.fillStyle = shown ? (us ? '#4db8a0' : '#d9735a') : '#e6d3a0'; g.beginPath(); g.roundRect(516, y - 28, 184, 56, 10); g.fill(); big(shown ? (us ? '우리가 3승' : '스페이드 3승') : '누가 3승?', 608, y, shown ? '#fff' : '#7a5a2a', 23, 'center'); })); const v = n(); for (let i = 0; i < 8; i++) { g.fillStyle = i < v ? '#4db8a0' : '#d9735a'; g.strokeStyle = '#5a3a18'; g.lineWidth = 3; g.beginPath(); g.ellipse(134 + i * 70, 532, 25, 30, 0, 0, 6.3); g.fill(); g.stroke(); big('모래', 134 + i * 70, 534, '#fff', 17, 'center'); } };
      setButtons([{ label: k.btn, primary: true, fn: async () => { if (busy || idle()) return; const v = n(); if (v !== 6) { shown = true; return wrong(v < 6 ? k.low : k.high); } busy = shown = true; await gsleep(1300); if (S0() !== S || S.over) return; deeper(); } }]); return true;
    }
    return false;
  }

  // ---------- 회상 그림 ----------
  function figure(id, step, k, q, { ln, dot, tx, ink, red, grn }) {
    const amb = '#b05c00', blu = '#1f6ea8';
    if (id === 'ways') { const Y = [80, 200]; tx('배', 60, 140, ink, 22); Y.forEach((y, i) => { ln(84, 140, 220, y, ink, 4); dot(220, y, 7, amb); if (step >= 1 + i) for (let j = 0; j < 3; j++) { ln(220, y, 390, y - 40 + j * 40, i ? blu : amb, 4); tx(String(i * 3 + j + 1), 416, y - 40 + j * 40, red, 20); } }); if (step >= 3) tx('3이 두 번. 2 × 3 = 6', 270, 252, grn, 23); return; }
    if (id === 'share10') { [[2, 5], [3, 10]].forEach(([a, b], i) => { const y = 80 + i * 96; for (let j = 0; j < b; j++) dot(70 + j * 38, y, 13, j < a ? '#f0b429' : '#b9a27a'); if (i === 0 && step >= 1) for (let j = 0; j < b; j++) dot(70 + (j + 5) * 38, y, 13, j < a ? '#f0b429' : '#b9a27a'); tx(i ? '10에 3' : step >= 1 ? '10에 4' : '5에 2', 500, y, i ? blu : amb, 22); }); if (step >= 2) tx('똑같이 10개로 맞추면 견줄 수 있다', 280, 246, grn, 21); return; }
    if (id === 'two') { const p = [[1, 6], [2, 5], [3, 4], [4, 3], [5, 2], [6, 1]]; tx('합이 7', 70, 70, red, 23); p.slice(0, step >= 1 ? 6 : 1).forEach(([a, b], i) => tx(`${a}+${b}`, 160 + i * 64, 70, ink, 21)); if (step >= 2) { tx('합이 2', 70, 140, red, 23); tx('1+1', 160, 140, ink, 21); tx('합이 12', 70, 200, red, 23); tx('6+6', 160, 200, ink, 21); } if (step >= 3) tx('길이 많은 쪽이 자주 나온다', 330, 170, grn, 21); return; }
    if (id === 'rest') { tx('남은 판을 다 그려 본다', 280, 36, ink, 20); ['우리·우리', '우리·상대', '상대·우리', '상대·상대'].slice(0, step >= 1 ? 4 : 2).forEach((t, i) => { tx(t, 170, 82 + i * 42, ink, 21); if (step >= 2) tx(i < 3 ? '우리 승' : '상대 승', 370, 82 + i * 42, i < 3 ? grn : red, 21); }); if (step >= 3) tx('넷 가운데 셋. 그만큼 나눈다', 280, 254, grn, 21); }
  }
  return { lanes: () => null, ending: () => false, onEvent, hold, ships, labels, chart, step, reset, over, shades: () => null, barOver: over, barView, twin, aim, fire, twinStep, twinOver, view, endView, preyView, cineView, cineOver, fx, drawAfter, control, figure, figs: ['ways', 'share10', 'two', 'rest'], gauge: () => {} };
};
