// 3장 「두 길이 만나는 곳」의 항해 엔진. helm.js가 불러 쓴다: 만나는 점, 나란한 길, 모래톱, 두 포탄, 두 마디 조건
// H: helm.js가 넘겨주는 도구 상자. S(지금 항해)와 g(해도 붓)는 그때그때 바뀌므로 함수로 받는다
window.HELM3 = H => {
  const { $, CELL, MIN, W, XMIN, XMAX, YMIN, YMAX, FONT, sx, sy, clamp, num, rise, say, ask, dial, label, dashed, drawMark, bigText, setButtons, gsleep } = H;
  const AMB = '#d08bff', RED = '#ff4a38', TEAL = '#3fe8c0', INK = { [AMB]: '#7a2fa0', [RED]: '#c8281e', [TEAL]: '#0d7a63' };
  const how = a => a ? `1칸에 ${rise(a)}` : '곧장', way = a => a ? rise(a) : '곧장';   // 해전에서 기울기 0은 "그대로"가 아니라 "곧장"
  const penal = s => ` <i class="pen">시계 +${s}초</i>`;
  const st = (x, y, a, n, color, more) => Object.assign({ x, y, a, n, color }, more);

  // ---------- 바다와 해도에 까는 다른 배의 길 ----------
  function lanes() {
    const S = H.S(), c = S.cfg; if (S.gun && S.gun.tw) return twinLanes(S.gun);
    if (!c.lanes) return [];
    const turned = S.evDone && S.evDone[0], out = [];
    c.lanes.forEach(L => { if (L.pre && !turned) out.push(st(L.pre.x, L.pre.y, L.a, L.n, AMB)); else if (L.turn && turned) out.push(st(L.x, L.y, L.a, L.turn.x - L.x, L.color === 'red' ? RED : AMB), st(L.turn.x, L.y + L.a * (L.turn.x - L.x), L.turn.a, L.turn.n, L.color === 'red' ? RED : AMB)); else out.push(st(L.x, L.y, L.a, L.n, L.color === 'red' ? RED : AMB)); });
    return out;
  }
  const laneY = (L, x, turned) => L.turn && turned && x > L.turn.x ? L.y + L.a * (L.turn.x - L.x) + L.turn.a * (x - L.turn.x) : L.y + L.a * (x - L.x);
  const laneYaw = (L, x, turned, d) => Math.atan2((L.turn && turned && x > L.turn.x ? L.turn.a : L.a) * d, d);
  // 다른 배들: 약초호(cargo)와 검은 함대(fleet). 우리 배가 옆으로 간 만큼 저쪽도 간다 (같은 옆 자리에서 높이 사이를 견줄 수 있게)
  function ships() {
    const S = H.S(), c = S.cfg, b = S.boat, out = []; if (!S.boat) return out;
    if (S.gun && S.gun.tw && S.phase === 'gun') return twinShips(S.gun);
    if (S.phase === 'gun') return out;
    if (c.twin && S.phase === 'rescue') { const T = endT(); if (T < SINK) { const r = c.twin.rounds[c.twin.rounds.length - 1]; return [{ x: c.twin.roka[0], y: c.twin.roka[1], yaw: Math.PI / 2, kind: 'rival' }, { x: c.twin.us[0] + r.D, y: c.twin.roka[1] + r.b * r.D, yaw: Math.PI / 2, kind: 'shield', hp: 0, sink: clamp((T - 0.4) / (SINK - 0.4), 0, 1) }]; } return [{ x: c.twin.us[0] + 0.95, y: c.twin.us[1] + 0.15, yaw: Math.PI / 2 - 0.12, kind: 'rival', name: '로카의 까마귀호', color: '#ffd08a' }]; }
    (c.cast || []).forEach(o => out.push(Object.assign({}, o)));
    const turned = !!(S.evDone && S.evDone[0]);
    S.gx = S.mode === 'pilot' && (S.phase === 'run' || S.phase === 'rescue' || S.phase === 'end') ? Math.max(S.gx == null ? -99 : S.gx, b.x) : S.gx == null ? c.start[0] : S.gx;
    if (S.phase === 'ready') S.gx = b.x;
    S.lk = (S.lk || 0) + ((turned ? 1 : 0) - (S.lk || 0)) * 0.02;
    (c.convoy || []).forEach(q => { const L = c.lanes[q.lane], d = q.dir || 1, X1 = c.treasure ? c.treasure.x : c.route[c.route.length - 1].x, up = L.pre ? (L.pre.y - L.a * (L.pre.x - L.x) - L.y) * (1 - S.lk) : 0; let x = d > 0 ? S.gx + q.dx : q.x0 + (q.x1 - q.x0) * clamp((S.gx - c.start[0]) / (X1 - c.start[0]), 0, 1) + q.dx;
      if (q.max != null && c.route.length) x = Math.min(x, c.route[c.route.length - 1].x + q.max);
      out.push({ x, y: laneY(L, x, turned) + up + (q.dy || 0), yaw: laneYaw(L, x, turned, d), kind: q.kind, name: q.name, color: q.color || '#ff9d9d' }); });
    if (c.follow) { let need = S.phase === 'run' ? 2.2 : 0.25, p = [b.x, b.y], T = S.trail; let yaw = b.th; for (let i = T.length - 1; i >= 0 && need > 0; i--) { const d = Math.hypot(T[i][0] - p[0], T[i][1] - p[1]); if (d >= 0.02) yaw = Math.atan2(p[1] - T[i][1], p[0] - T[i][0]); if (d >= need) { p = [p[0] + (T[i][0] - p[0]) * need / d, p[1] + (T[i][1] - p[1]) * need / d]; need = 0; } else { need -= d; p = T[i]; } }
      if (need > 0) p = [p[0] - Math.cos(yaw) * need, p[1] - Math.sin(yaw) * need]; const sd = S.phase === 'run' ? 0 : 0.75; out.push({ x: p[0] + Math.sin(yaw) * sd, y: p[1] - Math.cos(yaw) * sd, yaw, kind: 'cargo', name: '약초호', color: '#c8f59a' }); }
    return out;
  }
  function labels(top) { const S = H.S(), c = S.cfg; if (top) return ships().filter(o => o.kind === 'fleet').map(o => ({ x: o.x, y: o.y, name: '순찰선', color: '#fff', bg: 'rgba(120,18,10,0.88)', h: 0.7, far: 99 })).concat({ x: S.boat.x, y: S.boat.y, name: '우리', color: '#7dffe0', h: 0.7, far: 99 });
    const out = ships().filter(o => o.name && !(c.sneak && S.phase !== 'run' && o.kind === 'fleet')).map(o => ({ x: o.x, y: o.y, name: o.name, color: o.color, h: o.h || (S.gun && S.gun.tw ? 1.5 : 0.85), far: S.gun && S.gun.tw ? 99 : 9 }));
    if (c.gap && S.phase === 'run' && !S.quiz && !S.pend) { const L = c.lanes[0], d = Math.abs(S.boat.y - laneY(L, S.boat.x, !!(S.evDone && S.evDone[0]))); const q = ships()[0]; const l = q && out.find(o => o.name === q.name); if (l && d >= 0.5) { l.name += ` · 사이 ${Math.round(d)}칸`; l.color = '#ffe08a'; l.far = 12; } }
    return out; }
  // 해도 위에 다른 길과 모래톱을 그린다
  function chart() {
    const S = H.S(), g = H.g(), c = S.cfg; if (S.mode === 'control' || S.side) return;
    if (!(S.gun && S.gun.tw)) { if (S.mode === 'after') { g.save(); g.beginPath(); g.rect(sx(XMIN), sy(YMAX), sx(XMAX) - sx(XMIN), sy(YMIN) - sy(YMAX)); g.clip(); lanes().forEach(L => { g.strokeStyle = INK[L.color]; g.lineWidth = 4; g.beginPath(); g.moveTo(sx(L.x), sy(L.y)); g.lineTo(sx(L.x + L.n), sy(L.y + L.a * L.n)); g.stroke(); }); g.restore(); } else lanes().forEach(L => stair(L, INK[L.color], 3)); }
    ships().forEach(o => { if (S.mode === 'pilot') drawMark({ kind: 'ship', x: o.x, y: o.y, ink: o.kind === 'cargo' ? '#3d6b1c' : '#111' }, 0); });
    if (c.bars) bars(g, c.bars);
  }
  function stair(L, col, w, dash) { const g = H.g(); g.save(); g.strokeStyle = col; g.lineWidth = w; if (dash) g.setLineDash(dash); g.beginPath(); g.moveTo(sx(L.x), sy(L.y)); for (let i = 0; i < L.n; i++) { g.lineTo(sx(L.x + i + 1), sy(L.y + L.a * i)); g.lineTo(sx(L.x + i + 1), sy(L.y + L.a * (i + 1))); } g.stroke(); g.restore(); }
  function bars(g, list) { list.forEach(B => { const ls = B.lanes.slice().sort((p, q) => q.c - p.c); let top = YMAX; g.fillStyle = '#c99a4c'; g.strokeStyle = 'rgba(90,55,20,0.7)'; const block = (y1, y0) => { if (y1 - y0 < 0.05) return; g.fillRect(sx(B.x) - 11, sy(y1), 22, sy(y0) - sy(y1)); g.strokeRect(sx(B.x) - 11, sy(y1), 22, sy(y0) - sy(y1)); };
    ls.forEach(l => { block(top, l.c + l.h); top = l.c - l.h; }); block(top, YMIN); g.font = `700 ${H.S().mode === 'pilot' ? 46 : 20}px ` + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; ls.forEach(l => { g.fillStyle = '#1f4f7a'; g.fillText(l.d, sx(B.x), sy(l.c)); }); }); }

  // ---------- 항해 중 매 순간 ----------
  let puff = 0;
  function step(dt, t, ox) {
    const S = H.S(), c = S.cfg, b = S.boat; fxStep(dt);
    if (c.bars) barStep(ox);
    // 함대의 포격: 약초호 둘레에 물기둥이 솟는다 (시간이 갈수록 가까이)
    if (c.shelled && !S.quiz) { puff -= dt; if (puff <= 0) { puff = 4.5 + Math.random() * 2.5; const q = ships()[0]; if (q) { const a = Math.random() * 6.28, r = 0.55 + 0.7 * (1 - S.time / S.limit); (S.fx3 || (S.fx3 = [])).push({ type: 'splash', x: q.x + Math.cos(a) * r, y: q.y + Math.sin(a) * r, age: 0 }); Sound.cannon(0.35, true); Pad.rumble('gust', 0.5); } } }
    if (c.sneak) {   // 붉은 길에 가까우면 들킬 위험이 찬다
      const near = Math.min(...lanes().map(L => segD(b.x, b.y, L.x, L.y, L.x + L.n, L.y + L.a * L.n))), hot = near < 0.5; S.seen = clamp((S.seen || 0) + (hot ? 0.3 : -0.12) * dt, 0, 1); gauge('들킬<br>위험', S.seen);
      if (hot) { S.beat = (S.beat || 0) - dt; if (S.beat <= 0) { S.beat = 0.55; Pad.rumble('bump', 0.3 + 0.7 * S.seen); Sound.blip(200); } if (!S.nearSaid) { S.nearSaid = true; say('dot', '쉿! 붉은 길에 너무 붙었다! 들킨다!', null, false, 2); } } else if (S.seen < 0.2) S.nearSaid = false;
      lampStep(dt); if (S.seen >= 1) return H.finish('seen');
    }
  }
  // 순찰선의 등불이 우리 쪽을 훑는다: 돛을 줄이면 어둠에 숨는다
  function lampStep(dt) {
    const S = H.S(), c = S.cfg, b = S.boat, i = S.lampI || 0; if (!c.lamp || S.quiz || S.pend) return;
    if (!S.lamp) { if (c.lamp[i] == null || b.x < c.lamp[i]) return; S.lamp = { t: 0, lit: 0 }; S.lampI = i + 1; S.msgHold = 0; Sound.bell(1, 0.35); Pad.rumble('gust', 0.6); say('gyeol', '등불이 이쪽을 훑습니다! <b>돛을 줄여</b> 숨으세요! <kbd data-key="slow"></kbd>', null, false, 2); return; }
    const L = S.lamp; L.t += dt; if (L.t > 1.9 && L.t < 4.6 && S.throttle === 2) { S.seen = clamp(S.seen + 0.3 * dt, 0, 1); L.lit += dt; }
    if (L.t > 5.4) { S.lamp = null; S.msgHold = 0; say('dot', (L.lit > 0.8 ? '휴! 들킬 뻔했다! ' : '못 봤다! 그냥 지나갔다! ') + '다시 돛 활짝! <kbd data-key="up"></kbd>', null, false, 2); }
  }
  function over() { const S = H.S(), L = S.lamp; if (!L || S.quiz) return null; const q = ships()[0], b = S.boat, k = clamp((L.t - 0.4) / 2, 0, 1), m = clamp((L.t - 4.2) / 1.2, 0, 1), s = 1 - k * k * (3 - 2 * k), o = s * 2.6 - m * m * 2.2; return [{ type: 'beam', w: 62, pts: [[q.x, q.y, 0.42], [b.x + Math.cos(b.th) * o, b.y + Math.sin(b.th) * o + s * 0.5, 0.06]] }]; }
  const segD = (px, py, x0, y0, x1, y1) => { const dx = x1 - x0, dy = y1 - y0, k = clamp(((px - x0) * dx + (py - y0) * dy) / (dx * dx + dy * dy), 0, 1); return Math.hypot(px - x0 - dx * k, py - y0 - dy * k); };
  function gauge(nm, k) { let el = $('hm-water'); if (!el) { el = document.createElement('div'); el.id = 'hm-water'; $('puzzle').appendChild(el); } if (el.dataset.n !== nm) { el.dataset.n = nm; el.innerHTML = `<span>${nm}</span><em><i></i></em>`; } el.className = 'on low' + (k > 0.55 ? ' hot' : ''); el.querySelector('i').style.height = Math.round(k * 100) + '%'; }
  function fxStep(dt) { const S = H.S(), f = S.fx3; if (f) for (let i = f.length - 1; i >= 0; i--) { f[i].age += dt; if (f[i].age > 1.6) f.splice(i, 1); } }
  // 항해를 (다시) 시작할 때
  function reset(c) { const S = H.S(); $('puzzle').classList.remove('twin'); S.gx = null; S.lk = 0; S.seen = 0; S.lamp = null; S.lampI = 0; S.fx3 = []; S.nearSaid = false; puff = 3; S.tow = 0; S.rain = c.bars && S.cp && S.cp.gi >= 2 ? 0.45 : 0; if (c.bars) { S.draft = S.cp && S.cp.draft || c.draft; c.bars.forEach((B, i) => { B.seen = B.hint = B.asked = false; }); hintDraft(); } }

  // ---------- 모래톱 (c.bars): 물길마다 깊이가 적혀 있다. 배가 잠긴 깊이보다 얕으면 얹힌다 ----------
  function hintDraft() { const S = H.S(); S.cfg.route.forEach(r => { r.hint = `우리 배가 잠긴 깊이: <b>${S.draft}뼘</b>`; }); }
  function barStep(ox) {
    const S = H.S(), c = S.cfg, b = S.boat, B = c.bars[S.gi || 0]; if (!B) return; if (S.peekCd > 0 && S.survey > 0) S.peekCd = 3;
    if (!B.seen && b.x > B.x - 3.3) { B.seen = true; B.at = performance.now(); S.msgHold = 0; S.survey = B.ask ? 1e9 : 4.5; if (B.wet) { S.draft += B.wet; hintDraft(); S.rain = 1; Pad.rumble('gust'); Sound.sfx('splash', 0.7); }
      if (B.say) say(B.say.who, B.say.text, B.say.name, false, 2); }
    if (B.seen && B.ask && !B.asked && performance.now() - B.at > 2300) { B.asked = true;   // 물길 셋이 다 보인 뒤에 묻는다
      ask(Object.assign({}, B.ask, { done: () => { S.survey = 1; B.hint = !!B.ask.show; if (B.drop) { S.draft -= B.drop; S.tow = 1; hintDraft(); bigText(`${S.draft}뼘!`); Sound.sfx('splash', 0.8); } if (B.after) say(B.after.who, B.after.text, B.after.name, false, 2); } })); }
    if (!(ox < B.x - 0.42 && b.x >= B.x - 0.42)) return;
    const l = B.lanes.find(q => Math.abs(b.y - q.c) < q.h + 0.12), mid = l && Math.abs(b.y - l.c) < l.h - 0.1;
    if (mid && l.d >= S.draft) { S.gi = (S.gi || 0) + 1; if (S.rain) S.rain = 0.35; const tight = l.d === S.draft; S.shake = tight ? 0.9 : 0.4; S.spray = 1; Pad.rumble(tight ? 'bump' : 'gust'); Sound.sfx('creak', tight ? 0.9 : 0.5, 0.8); bigText(tight ? '딱 맞다!' : '통과!');
      S.cp = { wp: S.wp, time: S.time, dist: S.dist, x: B.x + 0.6, y: b.y, trail: S.trail.slice(), name: '지나온 모래톱', gi: S.gi, draft: S.draft };
      say('dot', tight ? `바닥을 스쳤다! ${S.draft}뼘 잠긴 배가 ${l.d}뼘 물길을 지났다! 딱 같아도 된다!` : `지났다! ${l.d}뼘이면 ${S.draft}뼘보다 깊다!`, null, false, 2); return; }
    b.x = B.x - 1.25; b.v = 0; S.throttle = 1; b.th = b.vh = 0; S.shake = 1.5; S.flash = 0.3; S.spray = 1; S.time += 1 / 6; S.bumps = (S.bumps || 0) + 1; if (l) S.picks++; S.msgHold = 0; Sound.impact(false); Sound.sfx('creak', 1, 0.7); Pad.rumble('crash'); S.trail = S.trail.filter(p => p[0] < b.x + 0.05);
    say('seojin', (mid ? `얹혔다! 물은 <b>${l.d}뼘</b>, 우리 배는 <b>${S.draft}뼘</b>! ${S.draft}뼘이거나 더 깊은 곳으로!` : '모래톱이다! 물길 한가운데로 가야 한다!') + penal(10), null, true, 2);
  }
  function barOver() {
    const S = H.S(), B = S.cfg.bars[S.gi || 0], out = []; if (!B || S.phase !== 'run' || !B.seen) return out; const z = S.survey > 0;
    B.lanes.forEach(l => { const ok = B.hint && l.d >= S.draft, col = ok ? TEAL : '#ffe9b0'; [-1, 1].forEach(s => out.push({ type: 'line', pts: [[B.x, l.c + s * l.h, 0], [B.x, l.c + s * l.h, 0.55]], color: '#ffd76a', w: 4 }));
      out.push({ type: 'text', pts: [[B.x, l.c, 0.5]], text: `${l.d}뼘`, color: col, size: z ? 38 : 27, keepX: true }); if (ok) out.push({ type: 'dot', pts: [[B.x, l.c, 0.15]], color: TEAL, r: 9, glow: true }); });
    return out;
  }
  function barView() { const S = H.S(), B = S.cfg.bars[S.gi || 0]; if (!B || !(S.survey > 0)) return null; const m = B.lanes.reduce((a, l) => a + l.c, 0) / B.lanes.length; return { p: [B.x - 4.1, 2.5, -m], l: [B.x, 0.35, -m], fov: 78, tau: 0.3 }; }

  // ---------- 두 포탄 (c.twin): 로카의 길은 정해져 있다. 우리 길의 기울기를 정해 방패선 위에서 만나게 한다 ----------
  const meetAt = G => G.a === G.r.b ? null : G.gap / (G.a - G.r.b);
  async function twin(c) {
    const S = H.S(), K = c.twin, th = Math.PI / 2; S.boat = { x: K.us[0], y: K.us[1], th, vh: th, v: 0 }; S.throttle = 0; S.battle = null; S.dial = S.back = null; S.wp = 0; S.trail = [];
    const G = S.gun = { tw: true, K, ri: 0, a: 0, gap: K.roka[1] - K.us[1], fx: [], miss: 0, taken: 0, shots: 0, hp: K.rounds.length, off: 0, state: 'wait', cut: 3 };
    c.marks = (c.gunMarks || []).slice(); S.use3d = Sea3D.scene(Object.assign({}, c, { route: [], noLight: true })); $('puzzle').classList.toggle('pilot3d', S.use3d); $('puzzle').classList.remove('brief');
    if (!S.use3d) S.mode = 'control'; $('puzzle').classList.add('gunning', 'twin'); $('pz-controls').innerHTML = ''; $('pz-mission').innerHTML = K.mission; $('pz-step').textContent = (c.step || '') + ' · 포격'; setButtons([]); S.phase = 'gun'; H.audioOn(c.storm || 0); Sound.bell(2, 0.6);
    if (!S.use3d) S.draw = flat;
    for (G.ri = 0; G.ri < K.rounds.length; G.ri++) {
      const r = G.r = K.rounds[G.ri]; G.a = r.a0 || 0; G.state = 'wait'; G.miss1 = 0; G.incT = r.enemy ? 1.2 : 1e9; G.incN = 0; G.won = false; G.x = null;
      S.msgHold = 0; for (const l of [].concat(r.say)) { await H.read(l); if (!H.S()) return; }
      G.state = 'aim'; ui(); say('seojin', r.tip, null, true, 1);
      await new Promise(res => { G.win = res; }); if (!H.S()) return; await gsleep(1900); if (!H.S()) return;
    }
    G.state = 'done'; ui(); await gsleep(500); $('puzzle').classList.remove('gunning'); const el = $('hm-gun'); if (el) el.className = '';
  }
  function aim(d) { const S = H.S(), G = S.gun; if (G.inc) { if (!G.inc.moved && !G.inc.stay && !G.inc.go && performance.now() - G.inc.at > 450) { G.inc.moved = true; G.inc.t = Math.min(G.inc.t, 0.5); if (Sound.dodge) Sound.dodge(); S.spray = 1; Pad.rumble('dodge'); ui(); } return; } if (G.state !== 'aim') return; const n = clamp(G.a + d, -2, 5); if (n !== G.a) { G.a = n; G.x = null; Sound.sfx('dial', 0.5); ui(); } }
  function fire() { const S = H.S(), G = S.gun; if (G.inc) { const I = G.inc; if (!I.moved && !I.stay && !I.go && performance.now() - I.at > 450) { I.stay = true; I.t = Math.min(I.t, 0.5); Sound.sfx('click', 0.6); ui(); } return; } if (G.state !== 'aim' || G.inc || performance.now() - (G.fireAt || 0) < 500) return; G.fireAt = performance.now(); G.state = 'fly'; G.shots++; G.x = null; ui(); S.shake = 1; (Sound.broadside || Sound.cannon)(1); Pad.rumble('fire'); const K = G.K; G.fx.push({ type: 'smoke', side: -1, x: K.us[0] + 0.12, y: S.boat.y, age: 0 }, { type: 'smoke', side: -1, x: K.roka[0] + 0.12, y: K.roka[1], age: 0 }); G.ball = { u: -0.55 }; }
  function land() {
    const S = H.S(), G = S.gun, K = G.K, r = G.r, ex = K.us[0] + r.D, ey = K.roka[1] + r.b * r.D, my = K.us[1] + G.a * r.D, win = my === ey, m = meetAt(G); G.ball = null;
    if (win) { G.fx.push({ type: 'hit', x: ex, y: ey, age: 0 }, { type: 'spark', x: ex, y: ey, age: 0 }); Sound.impact(true); Sound.sfx('clang', 0.7, 0.8); setTimeout(() => Sound.impact(true), 160); S.shake = 1.8; S.flash = 0.6; S.slow = 0.35; Pad.rumble('hit'); G.hp--; G.state = 'won'; G.won = true; bigText('뚫렸다!'); Sound.sfx('success', 0.5); ui(); say('dot', r.hit, null, true, 2); G.win(); return; }
    G.fx.push({ type: 'spark', x: ex, y: ey, age: 0 }, { type: 'splash', x: ex, y: my, age: 0 }); Sound.sfx('clang', 0.9); setTimeout(() => Sound.impact(false), 90); S.shake = 0.6; Pad.rumble('no'); G.miss++; G.miss1++; G.state = 'aim'; G.x = m; ui();
    const far = G.miss1 > 1, say1 = m == null ? `로카도 ${how(r.b)}, 우리도 ${how(G.a)}. <b>나란하다!</b> 이러면 끝까지 안 만난다.${far ? ' <b>위로</b> 돌려라!' : ''}` : m < 0 ? `두 길 사이가 점점 <b>벌어진다!</b>${far ? ' <b>위로</b> 돌려야 만난다.' : ' 가까워져야 만난다.'}` : `두 길은 옆으로 <b>${num(m)}칸</b>에서 만난다. 방패선은 <b>${r.D}칸</b>! ${m < r.D ? '너무 빨리 만났다.' + (far ? ' 조금 <b>아래로</b> 돌려라!' : '') : '너무 늦게 만난다.' + (far ? ' 조금 <b>위로</b> 돌려라!' : '')}`;
    say('seojin', G.miss1 > 2 ? `두 배 사이는 ${G.gap}칸. ${r.D}칸 가는 동안 없애야 하니, 1칸에 <b>${G.gap / r.D}칸씩</b> 가까워져야 한다! 로카가 ${way(r.b)}이니 우리는 <b>${way(r.b + G.gap / r.D)}</b>!` : say1, null, true, 2);
  }
  function ui() {
    let el = $('hm-gun'); if (!el) { el = document.createElement('div'); el.id = 'hm-gun'; $('puzzle').appendChild(el); } const S = H.S(), G = S && S.gun; if (!G) { el.className = ''; return; }
    if (G.inc) { const I = G.inc; el.className = I.go ? '' : 'on inc' + (I.moved ? ' mv' : ''); el.innerHTML = `<div class="t">불배가 옆 <b>${FAR}칸</b>, 위 <b>${I.h}칸</b>에서 온다. 1칸마다 <b>아래로 ${I.k}칸</b>!</div><div class="r"><button data-g="mv"><kbd data-key="steer"></kbd> 피한다</button><button data-g="st"><kbd data-key="fire"></kbd> 버틴다</button></div><em><i></i></em>`; const [mv, sb] = el.querySelectorAll('button'); mv.onclick = () => aim(1); sb.onclick = fire; return; }
    el.className = G.state === 'aim' ? 'on' : ''; if (G.state !== 'aim') return;
    el.innerHTML = `<div class="t tw">두 배 사이 <b>${G.gap}칸</b> · 로카 포탄은 ${G.r.b ? `1칸에 <b>${rise(G.r.b)}</b>` : '<b>곧장</b>'} · 방패선은 옆으로 <b>${G.r.D}칸</b></div><div class="r"><button data-g="-" aria-label="아래로">◀ 아래</button><span>우리 포탄 ${G.a ? `1칸에 <b>${rise(G.a)}</b>` : '<b>곧장</b>'}</span><button data-g="+" aria-label="위로">위 ▶</button><button class="f" data-g="f">같이 쏴라! <kbd data-key="fire"></kbd></button></div>`;
    el.querySelectorAll('button').forEach(b => { b.onclick = () => b.dataset.g === 'f' ? fire() : aim(b.dataset.g === '+' ? 1 : -1); });
  }
  const FAR = 3, FIRE = [[3, 1], [4, 1], [6, 2], [5, 1]];   // [몇 칸 위에서, 1칸에 몇 칸 내려오나]. 옆 3칸에서 온다: 3=1×3, 6=2×3은 우리 배를 지난다. 나머지는 위로 비껴간다(아래로 피하면 닿을 자리는 쓰지 않는다)
  function twinStep(dt, rdt, t) {
    const S = H.S(), G = S.gun, K = G.K, d = dt / MIN * (K.tscale || 0.3); S.time += d; S.elapsed += d; if (G.cut > 0) G.cut--;
    const want = G.inc && G.inc.moved ? -0.95 : 0; G.off += (want - G.off) * Math.min(1, dt * (want ? 3 : 1.5)); S.boat.y = K.us[1] + G.off; S.boat.v = Math.abs(want - G.off) * 0.12;
    for (let i = G.fx.length - 1; i >= 0; i--) { G.fx[i].age += dt; if (G.fx[i].age > 1.6) G.fx.splice(i, 1); }
    if (G.r && G.r.hide && !G.won) { puff -= dt; if (puff <= 0) { puff = 0.3; G.fx.push({ type: 'fog', x: K.us[0] + G.r.D + (Math.random() - 0.5) * 1.4, y: K.roka[1] + G.r.b * G.r.D + (Math.random() - 0.5) * 1.8, age: 0 }); } }
    if (G.ball) { G.ball.u += dt / 1.25; if (G.ball.u >= 1) land(); return; }
    if (G.inc) { const I = G.inc; I.t -= rdt; const bar = document.querySelector('#hm-gun em i'); if (bar) bar.style.width = clamp(I.t / I.T, 0, 1) * 100 + '%';
      if (I.done) { I.done -= rdt; if (I.done <= 0) { G.inc = null; G.cut = 2; ui(); } return; }
      if (I.t <= 0) { if (!I.go) { I.go = 0.001; ui(); } I.go += dt / 2.2; if (I.go >= 1) { const hit = I.hit && !I.moved; if (hit) { I.done = 1.7; G.fx.push({ type: 'spark', x: K.us[0] + 0.12, y: K.us[1] + 0.15, age: 0 }, { type: 'smoke', side: 1, x: K.us[0] + 0.15, y: K.us[1] + 0.2, age: 0 }); } else G.inc = null; G.incT = 11; G.fx.push({ type: hit ? 'hit' : 'splash', x: K.us[0] + (hit ? 0 : -0.3), y: K.us[1] + I.h - I.k * FAR, age: 0 }); Sound.impact(hit);
        if (hit) { G.taken++; S.time += 1 / 6; S.elapsed += 1 / 6; S.flash = 0.5; S.shake = 1.6; Pad.rumble('boom'); say('seojin', `부딪혔다! ${I.h}칸 위에서 1칸에 ${I.k}칸씩, ${FAR}칸이면 딱 우리 배다!` + penal(10), null, true, 2); }
        else if (I.hit) say('dot', `피했다! ${FAR}칸에 ${I.k * FAR}칸 내려온다! 읽었다!`, null, true, 2);
        else if (I.moved) { S.time += 1 / 12; S.elapsed += 1 / 12; say('gyeol', '우리 배를 안 지나는 길이었습니다. 안 피해도 됐어요.' + penal(5), null, true, 2); }
        else say('dot', '안 움직였다! 불배가 옆으로 지나갔다!', null, true, 2);
        ui(); } }
      return; }
    if (G.state !== 'aim') return; G.incT -= dt;
    if (G.incT <= 0) { const q = FIRE[G.incN++ ? Math.floor(Math.random() * 4) : (G.ri - 1) % 4], T = G.ri < 3 ? 7 : 5.5; G.inc = { h: q[0], k: q[1], hit: q[0] === q[1] * FAR, t: T, T, at: performance.now() }; Sound.bell(3, 0.7); Pad.rumble('warn'); ui(); say('seojin', '불붙은 배다! 붉은 길이 우리 배를 지나나?', null, true, 2); }
  }
  function twinLanes(G) {
    if (!G.r || S0().phase !== 'gun') return []; const K = G.K, r = G.r, full = G.won || r.show === 'full', n = full ? r.D : 1, out = [];
    if ((G.state !== 'wait' || G.won) && !G.inc) out.push(st(K.us[0], K.us[1], G.a, n, TEAL, { steps: true })); out.push(st(K.roka[0], K.roka[1], r.b, n, AMB, { steps: true }));
    if (G.inc && !G.inc.go) out.push(st(K.us[0] + FAR, K.us[1] + G.inc.h, G.inc.k, 1, RED, { back: true, steps: true })); return out;
  }
  const S0 = () => H.S();
  function twinShips(G) {
    const K = G.K, r = G.r || K.rounds[0], th = Math.PI / 2, out = [{ x: K.roka[0], y: K.roka[1], yaw: th, kind: 'rival', name: '로카의 까마귀호', color: '#ffd08a', h: 1.7 }];
    if (!(r.hide && !G.won)) out.push({ x: K.us[0] + r.D, y: K.roka[1] + r.b * r.D, yaw: th, kind: 'shield', hp: 1 - [0, 0.4, 0.6, 0.78, 0.97][K.rounds.length - G.hp], name: G.won ? '' : '방패선', color: '#ff9d9d', h: 1.7 });
    if (G.inc) { const u = Math.min((G.inc.go || 0) * FAR, G.inc.hit && !G.inc.moved ? FAR - 0.26 : FAR); if (G.inc.go) out[0].name = ''; out.push({ fire: 1, x: K.us[0] + FAR - u, y: K.us[1] + G.inc.h - G.inc.k * u, yaw: Math.atan2(-G.inc.k, -1), kind: 'fleet', hp: 0.3, name: '불붙은 배', color: '#ff8a5c', h: G.inc.go ? 1.15 : 1.7 }); }
    return out;
  }
  function twinOver() {
    const S = H.S(), G = S.gun, out = []; if (!G || S.phase !== 'gun' || !G.r) return out; const K = G.K, r = G.r, x0 = K.us[0], yT = K.roka[1] + r.b * r.D;
    if (G.state === 'wait') return out;
    if (G.inc && !G.inc.go) for (let i = 1; i <= FAR; i++) out.push({ type: 'dot', pts: [[x0 + FAR - i, K.us[1] + G.inc.h - G.inc.k * i, 0.06]], color: '#ffb08a', r: 5 }, ...(i <= 1 ? [{ type: 'text', pts: [[x0 + FAR - i, K.us[1] + G.inc.h - G.inc.k * i, 0.06]], text: i + '칸', color: '#ffd0b8', size: 18, dy: -12 }] : []));
    if (!G.inc) for (let i = 1; i <= r.D; i++) { out.push({ type: 'dot', pts: [[x0 + i, K.us[1] - 0.75, 0.03]], color: i === r.D ? '#ff8a5c' : '#cfeeff', r: i === r.D ? 7 : 4 }, { type: 'text', pts: [[x0 + i, K.us[1] - 0.75, 0.03]], text: `옆 ${i}칸`, color: i === r.D ? '#ffb08a' : '#cfeeff', size: 19, dy: 27 }); }
    if (!G.inc) out.push({ type: 'line', pts: [[x0 + r.D, K.us[1] - 0.75, 0.03], [x0 + r.D, yT, 0.03]], color: 'rgba(255,138,92,0.75)', w: 2.5, dash: [7, 8] });
    if (r.hide && !G.won && !G.inc) out.push({ type: 'text', pts: [[x0 + r.D, K.us[1] + 1.2, 0.2]], text: `방패선은 이 줄 어딘가, 로카 길 위`, color: '#ffb08a', size: 20, dx: 150 });
    if (G.state === 'aim' && G.x != null && G.x > 0 && G.x <= 7) out.push({ type: 'text', pts: [[x0 + G.x, K.us[1] + G.a * G.x, 0.1]], text: '✕ 여기서 만난다', color: '#fff3a0', size: 23 });
    return out;
  }
  function fx() { const S = H.S(), G = S.gun; if (!(G && G.tw)) return S.fx3 && S.fx3.length ? S.fx3.slice() : null; const l = G.fx.slice(), K = G.K; if (G.ball && G.ball.u > 0) { const u = clamp(G.ball.u, 0, 1), x = K.us[0] + u * G.r.D, h = 0.18 + Math.sin(Math.PI * u) * 0.55; l.push({ type: 'ball', x, y: K.us[1] + G.a * u * G.r.D, h }, { type: 'ball', x, y: K.roka[1] + G.r.b * u * G.r.D, h }); } return l; }
  // 갑판 뒤쪽에서 두 배와 방패선이 함께 보이게. 말하는 동안에는 갑판에 선다
  function view() {
    const S = H.S(), G = S.gun, K = G.K, r = G.r || K.rounds[0], x0 = K.us[0], y0 = K.us[1], yT = K.roka[1] + r.b * r.D;
    if (G.ball && G.ball.u < 0) return { deck: [-0.12, 0.31, 0.135], p: [x0, 1, -y0], l: [x0 + r.D, 0.2, -(y0 + G.a * r.D * 0.75)], fov: 74, tau: 0.1, cut: G.ball.u < -0.5 };   // 쏘는 순간: 갑판에서 불꽃과 반동
    if (G.state === 'wait') return { deck: [-0.12, 0.31, 0.135], p: [x0, 1, -y0], l: [x0 + r.D, 0.5, -(yT * 0.6 + (y0 + G.gap / 2) * 0.4)], fov: 74, tau: 0.35, cut: G.cut > 0 };
    if (G.won) { const ex = x0 + r.D; return { p: [ex - 1.7, 0.95, -(yT - 1.5)], l: [ex, 0.25, -yT], fov: 50, tau: 0.35 }; }   // 뚫렸다: 방패선으로 다가간다
    if (G.inc && G.inc.go > 0.62 && G.inc.hit && !G.inc.moved) return { p: [x0 + 1.75, 0.95, -(y0 - 1.55)], l: [x0 + 0.42, 0.3, -(y0 + 0.4)], fov: 54, tau: 0.3, cut: G.inc.go < 0.68 };   // 우리 배에 닿는 순간은 옆에서
    if (G.inc && G.inc.go) { const u = G.inc.go * FAR, I = G.inc; return { deck: [-0.12, 0.31, 0.135], p: [x0, 1, -y0], l: [x0 + Math.max(0.5, FAR - u), 0.35, -(y0 + Math.max(0, I.h - I.k * u) * 0.9 + 0.1)], fov: 70, tau: 0.16, cut: I.go < 0.04 }; }   // 다가오는 동안은 갑판에서
    if (G.inc) { const up = Math.max(0, G.inc.h - 3); return { p: [x0 - 1.7 - up * 0.12, 2.3 + up * 0.28, -(y0 - 1.6)], l: [x0 + 1.4, 0, -(y0 + 0.9 + up * 0.28)], fov: 62, tau: 0.4 }; }
    const hi = Math.max(K.roka[1], yT), m = (y0 + hi) / 2, up = hi - y0 - 6; return { p: [x0 - 2.9 - up * 0.3, 4.1 + up * 0.55, -(y0 - 2.0 - up * 0.45)], l: [x0 + r.D * 0.6, -0.55, -(m - 1.6)], fov: 66, tau: 0.4, cut: !!G.ball && G.ball.u < 0.08 };
  }
  const SINK = 4.6, endT = () => performance.now() / 1000 - H.S().cineT, ending = () => { const S = H.S(); return !!(S.cfg.twin && S.phase === 'rescue' && endT() < SINK); };
  const endView = () => { const K = H.S().cfg.twin, [x, y] = K.us, T = endT(); if (T < SINK) { const r = K.rounds[K.rounds.length - 1], ex = x + r.D, ey = K.roka[1] + r.b * r.D; return { p: [ex + 1.9 - T * 0.08, 0.8, -(ey - 1.75)], l: [ex, 0.22, -ey], fov: 52, tau: 0.3, cut: T < 0.12 }; } return { cut: T < SINK + 0.12, p: [x + 1.75, 0.62, -(y + 1.75)], l: [x + 0.35, 0.36, -(y - 0.1)], fov: 52, tau: 0.6 }; };   // 해전이 끝난 뒤: 두 배가 나란히
  // 3D가 안 되는 기계: 해도에 두 길을 그린다
  function flat(t) { const S = H.S(), G = S.gun; if (!G || !G.r) return; twinLanes(G).forEach(L => stair(L.back ? st(L.x - 2, L.y - L.a * 2, L.a, 2) : L, INK[L.color], 4)); twinShips(G).forEach(o => drawMark({ kind: 'ship', x: o.x, y: o.y, name: o.name, color: o.color, ink: '#111' }, t)); }
  // 결과 지도: 라운드마다 두 길이 만난 자리
  function drawAfter() {
    const S = H.S(), g = H.g(), c = S.cfg; if (!c.twin) return false; const K = c.twin, cols = ['#0d7a63', '#b3261e', '#1f4f7a', '#8a5a10'];
    K.rounds.forEach((r, i) => { const a = r.b + (K.roka[1] - K.us[1]) / r.D; [[K.us, a], [K.roka, r.b]].forEach(([p, m]) => { g.strokeStyle = cols[i]; g.lineWidth = 4; g.beginPath(); g.moveTo(sx(p[0]), sy(p[1])); g.lineTo(sx(p[0] + r.D), sy(p[1] + m * r.D)); g.stroke(); });
      const X = K.us[0] + r.D, Y = K.roka[1] + r.b * r.D; g.fillStyle = cols[i]; g.beginPath(); g.arc(sx(X), sy(Y), 9, 0, 6.3); g.fill(); label(`${i + 1}번째: 우리 ${way(a)}, 로카 ${way(r.b)}`, sx(X) + 120, sy(Y) - 9 + (r.lab || 0), '#fff3cf'); });
    drawMark({ kind: 'ship', x: K.us[0], y: K.us[1], name: '우리 배', color: '#9ff0d2' }, 0); drawMark({ kind: 'ship', x: K.roka[0], y: K.roka[1], name: '까마귀호', color: '#ffd08a', ink: '#111' }, 0); return true;
  }

  // ---------- 길잡이 조작 넷 ----------
  function control(k, h) {
    const { wrong, right, idle, addHelp, bind } = h, g = H.g(), S = H.S();
    const ln = (a, b, col, w, dash) => { g.save(); g.beginPath(); g.rect(sx(XMIN), sy(YMAX), sx(XMAX) - sx(XMIN), sy(YMIN) - sy(YMAX)); g.clip(); g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.setLineDash(dash || []); g.beginPath(); g.moveTo(sx(a[0]), sy(a[1])); g.lineTo(sx(b[0]), sy(b[1])); g.stroke(); g.restore(); };
    const dot = (x, y, r, col) => { g.fillStyle = col; g.beginPath(); g.arc(sx(x), sy(y), r, 0, 6.3); g.fill(); };
    const big = (s, px, py, col) => { g.font = '700 21px ' + FONT; g.textAlign = 'left'; g.textBaseline = 'middle'; g.lineWidth = 5; g.lineJoin = 'round'; g.strokeStyle = 'rgba(255,243,207,0.95)'; g.strokeText(s, px, py); g.fillStyle = col; g.fillText(s, px, py); };
    const opts = (list, ans, after, hint, tell) => { let busy = false, miss = 0; setButtons([]); document.querySelectorAll('#pz-controls .hm-opts button').forEach(el => el.onclick = () => { const v = +el.dataset.v; if (busy) return; if (v !== ans && hint && !miss++) { S.wrongs = (S.wrongs || 0) + 1; el.disabled = true; el.classList.add('no'); Sound.sfx('miss', 0.6); Pad.rumble('no'); say('dot', hint + ' <i class="pen">한 번 더 틀리면 게임오버!</i>', null, true); H.help(); return; } busy = true; if (v !== ans && hint) return H.over(hint, tell); document.querySelectorAll('#pz-controls .hm-opts button').forEach(b => { if (+b.dataset.v === ans) b.classList.add('ans'); }); if (v !== ans) S.wrongs = (S.wrongs || 0) + 1; Sound.sfx(v === ans ? 'success' : 'miss', 0.6); after(v === ans); }); };
    if (k.type === 'cross') {   // 해도 두 장을 겹쳐 한 칸씩 넘긴다
      let n = 0, asked = false; const A = k.a, B = k.b, ya = i => A.y + A.a * i, yb = i => B.y + B.a * i, gap = i => ya(i) - yb(i), max = 6;
      const draw = () => { if (n === 2 && !asked) { asked = true; S.keyAdj = null; const L = ['1칸 더', '2칸 더', '4칸 더']; $('pz-controls').innerHTML = `<div class="hm-eq">사이 8칸, 6칸, 4칸…</div><div class="tip">이대로 가면 <b>몇 칸 더</b> 가서 만날까?</div><div class="hm-opts wide">${L.map((v, i) => `<button data-v="${i}">${v}</button>`).join('')}</div>`; opts(L, 1, ok => { say('dot', ok ? '2칸씩 두 번이면 0이다! 넘겨서 확인하자!' : '2칸씩 주니까 4, 2, 0. 2칸 더다! 넘겨 보자!', null, true); S.keyAdj = turn; draw(); setButtons([here]); }, '옆으로 1칸 갈 때마다 사이가 몇 칸씩 줄었지?', '사이는 8, 6, 4칸. 1칸 갈 때마다 2칸씩 준다. 4, 2, 0이니 <b>2칸 더</b> 가면 만난다.'); return; } let r = ''; for (let i = 0; i <= n; i++) r += `<span${i === n ? ' class="now"' : ''}>옆 ${i}칸 <b>${gap(i) < 0 ? '엇갈림' : gap(i) + '칸'}</b></span>`; $('pz-controls').innerHTML = dial('n', '옆으로', n + '칸') + `<div class="measure small gaps"><em>두 배 사이</em>${r}</div><div class="tip">두 배는 옆으로 <b>똑같이 1칸씩</b> 간다. 그때마다 사이가 <b>몇 칸씩</b> 줄어드나?</div>`; bind(d => { n = clamp(n + (d === 'n+' ? 1 : -1), 0, max); draw(); }); };
      const turn = S.keyAdj = (dx, dy) => { const d = dx || dy; if (d) { n = clamp(n + d, 0, max); draw(); } };
      S.draw = t => { stair(st(A.x, A.y, A.a, n), '#0d7a63', 4); stair(st(B.x, B.y, B.a, n), '#7a2fa0', 4); ln([A.x, A.y], [A.x + n, ya(n)], 'rgba(13,122,99,0.45)', 2, [6, 6]); ln([B.x, B.y], [B.x + n, yb(n)], 'rgba(122,47,160,0.5)', 2, [6, 6]); const X = A.x + n, G0 = gap(n);
        if (G0) { ln([X, ya(n)], [X, yb(n)], G0 < 0 ? '#c8281e' : '#1f4f7a', 5); big(G0 < 0 ? '지나쳤다' : `사이 ${G0}칸`, sx(X) + 14, sy((ya(n) + yb(n)) / 2), G0 < 0 ? '#c8281e' : '#1f4f7a'); }
        else { g.strokeStyle = '#d4860b'; g.lineWidth = 5; g.beginPath(); g.arc(sx(X), sy(ya(n)), 20 + 3 * Math.sin(t * 5), 0, 6.3); g.stroke(); }
        drawMark({ kind: 'ship', x: X, y: ya(n), name: G0 ? '우리 배' : '', color: '#9ff0d2' }, t); if (G0) drawMark({ kind: 'ship', x: B.x + n, y: yb(n), name: '약초호', color: '#c8f59a', ink: '#3d6b1c' }, t); };
      const here = { label: '여기다!', primary: true, fn: () => { if (idle()) return; if (!gap(n)) return right(); wrong(gap(n) > 0 ? `아직 <b>${gap(n)}칸</b> 떨어져 있다. 만나려면 사이가 0이 되어야 한다.` : '이미 엇갈렸다. 되돌려라. 사이가 0이던 자리가 있다.'); } }; draw(); setButtons([here]); return true;
    }
    if (k.type === 'parallel') {   // 붉은 길 둘 사이로 안 만나게
      let a = k.init, bad = 0; const [x0, y0] = k.us, first = () => { let m = null; k.reds.forEach(R => { const d = (R.y + R.a * (x0 - R.x)) - y0; if (a === R.a) return; const u = d / (a - R.a); if (u > 0 && (m == null || u < m)) m = u; }); return m; };
      const draw = () => { const low = a < k.reds[0].a, R = k.reds[low ? 1 : 0], gp = i => (low ? -1 : 1) * (R.y + R.a * (x0 + i - R.x) - (y0 + a * i)), gt = i => { const v = gp(i); return v < 0 ? '엇갈림' : v ? v + '칸' : '들킴!'; }; $('pz-controls').innerHTML = dial('a', '오른쪽으로 1칸 갈 때', rise(a)) + `<div class="measure small gaps"><em>${low ? '아래쪽' : '위쪽'} 붉은 길까지</em>${[0, 1, 2, 3].map(i => `<span>옆 ${i}칸 <b>${gt(i)}</b></span>`).join('')}</div><div class="tip">${bad > 1 ? `붉은 길은 1칸에 <b>${rise(R.a)}</b>. ` : ''}길은 끝없이 이어진다. 저 멀리서도 안 만나야 한다.</div>`; bind(d => { a = clamp(a + (d === 'a+' ? 1 : -1), -3, 4); draw(); }); };
      S.keyAdj = (dx, dy) => { const d = dy || dx; if (d) { a = clamp(a + d, -3, 4); draw(); } };
      S.draw = t => { k.reds.forEach(R => { ln([R.x - 9, R.y - 9 * R.a], [R.x + 20, R.y + 20 * R.a], '#c8281e', 5); }); label('순찰선 길', sx(-1), sy(k.reds[0].y + k.reds[0].a * (-1 - k.reds[0].x)) - 34, '#ffb0a6'); const m = first(); ln([x0, y0], [x0 + 20, y0 + a * 20], '#0d7a63', 5, [10, 8]); stair(st(x0, y0, a, 3), '#0d7a63', 3);
        if (m != null) { const X = x0 + m, Y = y0 + a * m; g.strokeStyle = '#c8281e'; g.lineWidth = 6; const r = 13 + 2 * Math.sin(t * 6); g.beginPath(); g.moveTo(sx(X) - r, sy(Y) - r); g.lineTo(sx(X) + r, sy(Y) + r); g.moveTo(sx(X) + r, sy(Y) - r); g.lineTo(sx(X) - r, sy(Y) + r); g.stroke(); label(`옆으로 ${num(m)}칸에서 들킨다!`, sx(X) + 20, sy(Y) + 20, '#ffb0a6'); } };
      draw(); setButtons([{ label: '이 길!', primary: true, fn: () => { if (idle()) return; if (a === k.reds[0].a) return right(); bad++; draw(); wrong(`${first() < 1 ? '1칸도 못 가서 만난다!' : `옆으로 ${num(first())}칸 가면 만난다!`} 사이가 <b>좁아지지도 벌어지지도 않게</b> 해 봐라.`); } }]); return true;
    }
    if (k.type === 'load') {   // 상자를 실으며 배가 잠기는 것을 옆에서 본다
      let n = 0, sh = k.base; S.side = true; const dep = () => k.base + k.per * n, U = 24, top = 330, bot = top + k.depth * U;
      const sum = () => `${k.base}${n ? ` + ${k.per} × ${n}` : ''} = <b>${dep()}뼘</b>`;
      const draw = () => { $('pz-controls').innerHTML = dial('n', '약 상자', n + '개') + `<div class="hm-eq">잠긴 깊이 ${sum()}</div><div class="tip">배와 돛만으로 ${k.base}뼘, 상자 하나에 ${k.per}뼘씩 잠긴다. 물깊이는 <b>${k.depth}뼘</b>.</div>`; bind(d => { n = clamp(n + (d === 'n+' ? 1 : -1), 0, 7); draw(); }); };
      S.keyAdj = (dx, dy) => { const d = dx || dy; if (d) { n = clamp(n + d, 0, 7); draw(); } };
      S.draw = t => { sh += (dep() - sh) * 0.14; const hit = dep() > k.depth, cx = W * 0.46, kb = top + Math.min(sh, k.depth) * U, WW = 740; const gr = g.createLinearGradient(0, 0, 0, top); gr.addColorStop(0, '#cfe6ee'); gr.addColorStop(1, '#f3ead0'); g.fillStyle = gr; g.fillRect(8, 8, W - 16, top - 8); const gw = g.createLinearGradient(0, top, 0, bot); gw.addColorStop(0, '#6fb9cf'); gw.addColorStop(1, '#2b6f97'); g.fillStyle = gw; g.fillRect(8, top, W - 16, bot - top); g.fillStyle = '#d9b56a'; g.fillRect(8, bot, W - 16, sy(YMIN) + 20 - bot);
        g.fillStyle = '#b98f45'; for (let i = 0; i < 24; i++) { g.beginPath(); g.ellipse(24 + i * 31, bot + 14 + (i * 37) % 60, 9, 3, 0, 0, 6.3); g.fill(); }
        g.strokeStyle = 'rgba(255,255,255,0.75)'; g.lineWidth = 3; g.beginPath(); for (let x = 8; x < W - 8; x += 8) { const y = top + Math.sin(x / 34 + t * 1.6) * 3; x === 8 ? g.moveTo(x, y) : g.lineTo(x, y); } g.stroke();
        // 배: 옆모습. 밑바닥이 kb에 온다
        g.save(); g.translate(cx, kb); if (hit) g.rotate(Math.sin(t * 9) * 0.012); const HH = 12.4 * U; g.fillStyle = '#6b3d1c'; g.strokeStyle = '#2f1808'; g.lineWidth = 4; g.beginPath(); g.moveTo(-190, -HH); g.quadraticCurveTo(-176, -20, -120, 0); g.lineTo(120, 0); g.quadraticCurveTo(190, -30, 214, -HH - 14); g.closePath(); g.fill(); g.stroke(); g.strokeStyle = 'rgba(30,14,4,0.45)'; g.lineWidth = 2; for (let i = 1; i < 6; i++) { g.beginPath(); g.moveTo(-190 + i * 9, -HH + i * HH / 6); g.lineTo(206 - i * 10, -HH + i * HH / 6 - 8); g.stroke(); }
        g.fillStyle = '#4a2a12'; g.fillRect(-6, -HH - 96, 11, 96); g.fillStyle = '#f2ead2'; g.strokeStyle = '#8a7a58'; g.beginPath(); g.moveTo(8, -HH - 92); g.quadraticCurveTo(112, -HH - 70, 104, -HH - 26); g.lineTo(8, -HH - 26); g.closePath(); g.fill(); g.stroke();
        for (let i = 0; i < n; i++) { const bx = -168 + (i % 4) * 39, by = -HH - 34 - Math.floor(i / 4) * 34; g.fillStyle = '#c99a55'; g.strokeStyle = '#5a3412'; g.lineWidth = 3; g.fillRect(bx, by, 35, 33); g.strokeRect(bx, by, 35, 33); g.strokeStyle = '#3f8a3a'; g.lineWidth = 5; g.beginPath(); g.moveTo(bx + 17, by + 8); g.lineTo(bx + 17, by + 25); g.moveTo(bx + 9, by + 16); g.lineTo(bx + 26, by + 16); g.stroke(); } g.restore();
        // 자: 물 위에서 바닥까지 한 뼘씩
        const rx = WW - 82; g.fillStyle = '#f3e3b4'; g.fillRect(rx, top, 26, bot - top); g.strokeStyle = '#4a2c12'; g.lineWidth = 2; g.strokeRect(rx, top, 26, bot - top); g.font = '700 15px ' + FONT; g.textBaseline = 'middle'; g.textAlign = 'left'; for (let i = 1; i <= k.depth; i++) { g.beginPath(); g.moveTo(rx, top + i * U); g.lineTo(rx + 12, top + i * U); g.stroke(); const last = i === k.depth; if (last) { g.font = '700 24px ' + FONT; g.strokeStyle = '#fff8e0'; g.lineWidth = 6; g.lineJoin = 'round'; g.strokeText(i, rx + 30, top + i * U + 8); g.strokeStyle = '#4a2c12'; g.lineWidth = 2; } g.fillStyle = last ? '#c8281e' : '#fff8e0'; g.fillText(i, rx + (last ? 30 : 32), top + i * U + (last ? 8 : 0)); }
        const ky = top + Math.min(dep(), k.depth + 0.4) * U; g.setLineDash([8, 6]); g.strokeStyle = hit ? '#c8281e' : '#fff3a0'; g.lineWidth = 3; g.beginPath(); g.moveTo(cx + 120, ky); g.lineTo(rx, ky); g.stroke(); g.setLineDash([]); big(hit ? `${dep()}뼘! 바닥에 걸렸다` : `${dep()}뼘`, cx + 124, ky - 16, hit ? '#c8281e' : '#1f4f7a'); label(`물깊이 ${k.depth}뼘`, rx - 6, bot + 14, '#cfeeff'); };
      const deeper = () => { S.keyAdj = null; Sound.sfx('success', 0.6); $('pz-mission').innerHTML = '4상자면 딱 11뼘. 그럼 <b>괜찮은 상자 수를 모두</b> 말하면?'; const L = ['딱 4개만', '0개부터 4개까지 모두', '4개보다 많으면 모두']; $('pz-controls').innerHTML = `<div class="hm-eq">${k.base} + ${k.per} × 상자 수가 <b>${k.depth}뼘을 안 넘으면</b> 된다</div><div class="hm-opts wide">${L.map((v, i) => `<button data-v="${i}">${v}</button>`).join('')}</div>`; say('dot', '한 개만 실어도 뜰까? 두 개는? 다 생각해 봐라!', null, true);
        opts(L, 1, ok => { say('dot', (ok ? '맞다! ' : '잘 봐라. ') + '0개 3뼘, 1개 5뼘, 2개 7뼘, 3개 9뼘, 4개 11뼘. <b>4개까지는 다 된다!</b>', null, true); setButtons([{ label: '네 상자 싣고 출항!', primary: true, fn: () => { S.side = false; right(); } }]); }, '한 개만 실으면 몇 뼘이지? 11뼘을 넘나? 하나도 안 실으면?', '0개 3뼘, 1개 5뼘, 2개 7뼘, 3개 9뼘, 4개 11뼘. 모두 11뼘을 안 넘는다. <b>0개부터 4개까지 다 된다.</b>'); };
      draw(); setButtons([{ label: '여기까지!', primary: true, fn: () => { if (idle()) return; if (n === k.ans) return deeper(); wrong(n < k.ans ? `${dep()}뼘이면 바닥까지 ${k.depth - dep()}뼘 남는다. <b>더 실을 수 있다.</b> 약은 많을수록 좋다!` : `${dep()}뼘이면 물깊이 ${k.depth}뼘을 넘는다. 바닥에 걸린다!`); } }]); return true;
    }
    if (k.type === 'conds') {   // 말 하나에 맞는 자리를 찍으면 줄이 된다. 두 줄이 겹치는 자리가 답
      let stage = 0, pts = [[], []], t0 = [0, 0], done = false; const C = k.conds, cv = $('chart'); S.hover = null; cv.style.cursor = 'crosshair'; S.condStage = 0;
      const draw = () => { const cur = stage < 2 ? `<div class="hm-eq"><b>${C[stage].text}</b></div><div class="measure"><span>맞는 자리 찍기</span><b>${'●'.repeat(pts[stage].length)}${'○'.repeat(3 - pts[stage].length)}</b></div>` : `<div class="hm-eq">① ${C[0].text}<br>② ${C[1].text}</div>`; $('pz-controls').innerHTML = cur + `<div class="tip">${stage < 2 ? '지도에서 맞는 자리를 누른다. 맞는 자리가 하나뿐일까?' : '두 힌트에 <b>모두</b> 맞는 자리를 눌러라.'}</div>`; };
      S.draw = t => { C.forEach((q, i) => { if (pts[i].length >= 3) { const u = clamp((performance.now() - t0[i]) / 900, 0, 1); ln([XMIN - 1, q.y(XMIN - 1)], [XMIN - 1 + (XMAX - XMIN + 2) * u, q.y(XMIN - 1 + (XMAX - XMIN + 2) * u)], q.color, 5); } pts[i].forEach(p => { dot(p[0], p[1], 9, q.color); }); });
        if (S.hover && !done) { const [x, y] = S.hover; g.strokeStyle = 'rgba(150,40,25,0.9)'; g.lineWidth = 3; g.beginPath(); g.arc(sx(x), sy(y), 13, 0, 6.3); g.stroke(); label(`옆 ${num(x)}, 높이 ${num(y)}`, sx(x), sy(y) + (y >= YMAX - 1 ? 18 : -38), '#c9f5e6'); }
        if (done) { g.strokeStyle = '#d4860b'; g.lineWidth = 6; g.beginPath(); g.arc(sx(k.ans[0]), sy(k.ans[1]), 20 + 3 * Math.sin(t * 5), 0, 6.3); g.stroke(); label(`(${k.ans[0]}, ${k.ans[1]}) 만나는 자리`, sx(k.ans[0]) + 40, sy(k.ans[1]) + 28, '#ffd76a'); } };
      S.pick = (x, y) => { if (done) return; if (stage < 2) { const q = C[stage]; if (pts[stage].some(p => p[0] === x && p[1] === y)) { say('dot', '거기는 벌써 찍었다! 다른 자리도 있다.', null, true); return; } if (q.y(x) !== y) return wrong(q.how(x, y));
          pts[stage].push([x, y]); Sound.sfx('success', 0.45, 1 + pts[stage].length * 0.08); Pad.rumble('yes'); draw(); if (pts[stage].length < 3) { say('dot', q.how(x, y) + ' 맞다! 또 있나?', null, true); return; }
          t0[stage] = performance.now(); Sound.bell(1, 0.5); stage++; S.condStage = stage; S.hintSet = stage < 2 ? k.hints2 : k.hints3; draw(); if (stage < 2) { $('pz-mission').innerHTML = k.mission2; say('gyeol', k.line1, null, true); } else { $('pz-mission').innerHTML = k.mission3; say('gyeol', k.line2, null, true); } return; }
        if (x === k.ans[0] && y === k.ans[1]) { done = true; S.pick = null; S.hover = null; S.condStage = 3; Sound.sfx('success', 0.7); cv.style.cursor = 'default'; draw(); say('dot', k.good, null, true); setButtons([{ label: '저기로 간다!', primary: true, fn: right }]); return; }
        const a = C[0].y(x) === y, b = C[1].y(x) === y; wrong(a || b ? `거기는 ${a ? '첫째' : '둘째'} 힌트에는 맞는데 ${a ? '둘째' : '첫째'} 힌트에는 안 맞는다. <b>두 줄 모두</b>에 있는 자리를 찾아라.` : '거기는 어느 줄 위도 아니다.'); };
      draw(); setButtons([]); return true;
    }
    return false;
  }

  // ---------- 회상 그림 ----------
  function figure(id, step, k, q, { ln, dot, tx, ink, red, grn }) {
    const amb = '#b05c00', c = id === 'feet' ? 34 : 38, ox = id === 'feet' ? 110 : 130, oy = 250, X = x => ox + x * c, Y = y => oy - y * c;
    const feet = (x0, y0, a, n, col) => { for (let i = 0; i < n * 3; i++) { const u = i / 3, s = i % 2 ? 5 : -5; q.save(); q.translate(X(x0 + u), Y(y0 + a * u)); q.rotate(-Math.atan(a)); q.fillStyle = col; q.beginPath(); q.ellipse(0, s, 7, 3.6, 0, 0, 6.3); q.fill(); q.beginPath(); q.arc(8, s, 2.4, 0, 6.3); q.fill(); q.restore(); } };
    if (id === 'feet') { feet(0, 0, 1, step === 0 ? 7 * Math.max(0.1, k) : 7, grn); if (step >= 1) feet(0, 6, -1, step === 1 ? 7 * Math.max(0.1, k) : 7, amb); if (step >= 2) { q.strokeStyle = red; q.lineWidth = 4; q.beginPath(); q.arc(X(3), Y(3), 22, 0, 6.3); q.stroke(); } if (step >= 3) tx('두 길에 모두 있는 자리는 하나', 410, 150, red, 19); tx('어린 화이트', X(0) + 6, Y(0) + 26, grn, 15); if (step >= 1) tx('선장', X(0) - 34, Y(6), amb, 15); return; }
    if (id === 'ruts') { const L = (y0, a, col, w, n) => ln(X(0), Y(y0), X(n), Y(y0 + a * n), col, w); L(0.4, 0.5, ink, 6, 9 * (step ? 1 : Math.max(0.1, k))); L(2, 0.5, ink, 6, 9 * (step ? 1 : Math.max(0.1, k))); if (step >= 1) [1, 4, 7].forEach(i => { ln(X(i), Y(0.4 + i / 2), X(i), Y(2 + i / 2), red, 3, [5, 4]); if (step < 2) tx('똑같다', X(i) + 30, Y((step < 2 ? 1.2 : 1.45) + i / 2), red, 15); }); if (step >= 2) { const n = step === 2 ? Math.max(0.1, k) : 1; L(0.4, 0.5 + 0, ink, 6, 9); ln(X(0), Y(0.4), X(8 * n), Y(0.4 + 0.75 * 8 * n), amb, 5, [10, 7]); if (n >= 1) { q.strokeStyle = red; q.lineWidth = 4; q.beginPath(); q.arc(X(6.4), Y(5.2), 17, 0, 6.3); q.stroke(); tx('조금만 달라도 만난다', X(3.2), Y(6), amb, 18); } } if (step >= 3) tx('기울기가 같으면 끝까지 안 만난다', 330, 286, red, 18); return; }
    if (id === 'tub') { const n = Math.max(0, step), dep = [1, 2, 3, 4, 5][Math.min(4, n)], hit = dep > 4, wl = 120, U = 30, kb = wl + Math.min(dep, 4) * U; q.fillStyle = 'rgba(70,150,180,0.4)'; q.fillRect(30, wl, 500, 4 * U); q.fillStyle = '#d9b56a'; q.fillRect(30, wl + 4 * U, 500, 34); q.fillStyle = '#6b3d1c'; q.beginPath(); q.moveTo(170, kb - 132); q.quadraticCurveTo(186, kb, 230, kb); q.lineTo(330, kb); q.quadraticCurveTo(374, kb, 390, kb - 132); q.closePath(); q.fill(); for (let i = 0; i < n; i++) { q.fillStyle = '#c99a55'; q.strokeStyle = ink; q.lineWidth = 2; q.fillRect(196 + i * 42, kb - 166, 36, 34); q.strokeRect(196 + i * 42, kb - 166, 36, 34); } for (let i = 1; i <= 4; i++) { ln(470, wl + i * U, 486, wl + i * U, ink, 2); tx(i + '뼘', 508, wl + i * U, ink, 14); } if (hit) { q.fillStyle = '#e6c98a'; for (let i = 0; i < 9; i++) { q.beginPath(); q.arc(215 + i * 17, kb - 5 - (i * 5) % 13, 4, 0, 6.3); q.fill(); } } ln(400, kb, 470, kb, hit ? red : grn, 3, [6, 5]); tx(hit ? '걸렸다!' : dep === 4 ? '딱 닿지만 뜬다!' : `${dep}뼘 잠겼다`, 280, 26, hit ? red : grn, 23); return; }
    if (id === 'riddle') { for (let i = 0; i <= 5; i++) { ln(X(i), Y(0), X(i), Y(5.4), 'rgba(74,44,18,0.22)', 1); ln(X(0), Y(i), X(5.4), Y(i), 'rgba(74,44,18,0.22)', 1); if (i) { tx(i, X(i), Y(0) + 15, ink, 13); tx(i, X(0) - 13, Y(i), ink, 13); } } const n = step === 1 ? Math.ceil(4 * k) : step > 1 ? 4 : 0; for (let i = 1; i <= n; i++) dot(X(i), Y(5 - i), 8, amb); if (step >= 2) { for (let i = 1; i <= (step === 2 ? Math.ceil(4 * k) : 4); i++) dot(X(i), Y(i + 1), 8, i === 2 ? red : grn); } tx('① 더하면 5', 430, 66, amb, 21); if (step >= 2) tx('② 뒤가 1 크다', 430, 104, grn, 21); if (step >= 3) { q.strokeStyle = red; q.lineWidth = 4; q.beginPath(); q.arc(X(2), Y(3), 20, 0, 6.3); q.stroke(); tx('2와 3. 하나뿐!', 430, 160, red, 24); } }
  }
  return { over, lanes, ships, labels, chart, step, reset, barOver, barView, twin, aim, fire, twinStep, twinOver, view, endView, ending, fx, drawAfter, control, figure, figs: ['feet', 'ruts', 'tub', 'riddle'], gauge };
};
