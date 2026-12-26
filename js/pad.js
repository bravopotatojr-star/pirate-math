// 게임패드: 제목 화면부터 엔딩까지 패드만으로 할 수 있게 한다.
// 읽기(표준 배치·헤어진 배치) → 지금 화면이 무엇인지 판단 → 메뉴 이동 또는 키 입력으로 바꿔 보내기.
// 조타는 Pad.ax(가운데 빈틈과 곡선을 거친 스틱 값)를 helm.js가 직접 읽는다.
// 화면 안내는 <kbd data-key="fire"></kbd> 꼴로 쓰고, 어떤 글자로 보일지는 css가 body[data-input]·[data-pad]로 정한다.
const Pad = (() => {
  const $ = id => document.getElementById(id);
  const A = 0, B = 1, X = 2, Y = 3, LB = 4, RB = 5, LT = 6, RT = 7, BACK = 8, START = 9, UP = 12, DOWN = 13, LEFT = 14, RIGHT = 15;
  const DEAD = 0.16, FULL = 0.95, NAV = 0.55;
  const api = { ax: 0, dir: 0, connected: false, rumble, paused: false };

  // ---------- 입력 방식: 마지막으로 쓴 것에 맞춰 안내 글자가 바뀐다 ----------
  function mode(m) { if (document.body.dataset.input !== m) document.body.dataset.input = m; if (m !== 'pad') unfocus(); }
  document.body.dataset.input = matchMedia('(pointer: coarse)').matches ? 'touch' : 'key';
  // Steam 같은 프로그램은 패드를 누를 때마다 가짜 키보드·마우스 입력도 함께 보낸다. 패드를 만진 직후의 키·마우스는 패드가 낸 것으로 보고 넘긴다
  let padAt = -1e9; const echo = () => performance.now() - padAt < 700;
  window.addEventListener('keydown', e => { if (e.isTrusted && !echo()) mode('key'); }, true);
  window.addEventListener('pointerdown', e => { if (e.pointerType === 'touch') mode('touch'); else if (!echo()) mode('key'); }, true);

  // ---------- 읽기 ----------
  let active = -1, wasOn = false;
  const kindOf = id => /054c|dualsense|dualshock|playstation|^wireless controller/i.test(id) ? 'ps' : /057e|nintendo|joy-con|pro controller/i.test(id) ? 'nin' : 'xbox';
  function list() { try { return navigator.getGamepads ? [...navigator.getGamepads()].filter(p => p && p.connected) : []; } catch (e) { return []; } }
  // 굳은 스틱 거르기: 무선 패드가 잠들면 마지막 값(예: 오른쪽 끝)이 그대로 남아, 아무도 안 만졌는데 배가 계속 돈다.
  // 그래서 스틱은 가운데로 돌아오거나 크게 움직인 것을 한 번 본 뒤에야 믿고, 기울어진 채 6초 넘게 값이 하나도 안 바뀌면 다시 안 믿는다.
  const sticks = {};
  function stick(p) {
    const x = p.axes[0] || 0, y = p.axes[1] || 0, m = Math.hypot(x, y), now = performance.now(), key = x + ',' + y + ',' + p.buttons.map(b => (b && b.pressed ? 1 : 0)).join('');
    let q = sticks[p.index]; if (!q || q.id !== p.id) q = sticks[p.index] = { id: p.id, key, t: now, ok: false, x, y };
    if (q.key !== key) { q.key = key; q.t = now; }
    if (m < 0.3 || (!q.ok && Math.hypot(x - q.x, y - q.y) > 0.5)) q.ok = true;
    else if (q.ok && m > 0.5 && now - q.t > 6000) { q.ok = false; q.x = x; q.y = y; }
    return q.ok ? [x, y] : [0, 0];
  }
  const busy = p => p.buttons.some(b => b && b.pressed) || Math.hypot(...stick(p)) > 0.6;
  // 패드가 여럿이면 마지막으로 만진 것을 쓴다 (쓰지 않는 가상 패드가 앞자리에 있어도 된다)
  function pick(ps) { const hot = ps.find(p => p.index !== active && busy(p)), cur = ps.find(p => p.index === active); if (cur && (busy(cur) || !hot)) return cur; const p = hot || ps[0]; active = p.index; return p; }
  function read(gp) {
    const d = []; for (let i = 0; i < 17; i++) { const b = gp.buttons[i]; d[i] = !!b && (b.pressed || ((i === LT || i === RT) && b.value > 0.35)); }
    if (gp.mapping !== 'standard' && gp.axes.length > 9) {   // 표준 배치가 아닌 패드: 십자키가 9번 축 하나로 온다 (-1 위, 오른쪽으로 돌며 2/7씩)
      const h = gp.axes[9]; if (h >= -1.05 && h <= 1.05) { const n = Math.round((h + 1) * 3.5); if ([7, 0, 1].includes(n)) d[UP] = true; if ([1, 2, 3].includes(n)) d[RIGHT] = true; if ([3, 4, 5].includes(n)) d[DOWN] = true; if ([5, 6, 7].includes(n)) d[LEFT] = true; }
    }
    const [x, y] = stick(gp); return { d, x, y };
  }
  // 가운데 빈틈을 뺀 나머지를 0~1로 다시 펴고, 살짝 기울이면 섬세하게 돌도록 곡선을 준다
  function curve(v) { const m = Math.min(1, Math.max(0, (Math.abs(v) - DEAD) / (FULL - DEAD))); return Math.sign(v) * Math.pow(m, 1.5); }

  // ---------- 진동 ----------
  // 사건마다 무늬가 다르다. [시작 ms, 큰 모터(묵직), 작은 모터(짜르르), 길이 ms]. 앞의 수는 순위: 낮은 것은 높은 것을 끊지 못한다
  const FEEL = {
    fire: [3, [0, 1, 0.8, 130], [130, 0.45, 0.25, 160], [290, 0.18, 0.1, 160]],      // 일제 사격: 쾅, 그리고 배가 뒤로 밀리는 여운
    shot: [3, [0, 0.6, 0.5, 100], [100, 0.2, 0.1, 100]],                             // 빗나갈 대포 한 발
    hit: [4, [0, 1, 1, 200], [260, 0.8, 0.5, 140], [440, 0.4, 0.2, 200]],            // 맞았다: 쿵, 쿵, 삐걱
    boom: [3, [0, 0.35, 0.7, 90], [120, 0.55, 0.3, 200]],                            // 내 포탄이 적에게 명중
    crash: [5, [0, 1, 0.6, 380], [420, 0.6, 0.3, 200], [660, 0.3, 0.1, 260]],        // 바위에 걸림: 드드득
    bump: [3, [0, 0.8, 0.3, 160], [180, 0.3, 0.1, 120]],                             // 부딪힘·큰 파도
    warn: [4, [0, 0, 0.9, 60], [120, 0, 0.9, 60], [240, 0, 0.9, 60]],                // 포탄 온다: 따다닥
    dodge: [3, [0, 0.1, 0.55, 70]],                                                  // 피했다
    test: [9, [0, 1, 1, 700], [900, 1, 0, 400], [1450, 0, 1, 400]],                  // 멈춤 화면의 진동 시험
    ready: [3, [0, 0.1, 0.8, 60], [110, 0.5, 0.9, 130]],                             // 쏴라!
    yes: [2, [0, 0.05, 0.35, 60]], no: [2, [0, 0.55, 0.1, 110], [170, 0.55, 0.1, 110]],   // 고르기 맞음·틀림
    thunder: [1, [0, 0.3, 0.05, 260], [260, 0.15, 0.02, 320]],
    gust: [1, [0, 0.32, 0.12, 190]], breeze: [0, [0, 0, 0.16, 190]], beat: [0, [0, 0.1, 0.12, 60]]
  };
  let rank = -1, until = 0, timers = [];
  let rumbleOn = true; try { rumbleOn = localStorage.getItem('pm.rumble') !== '0'; } catch (e) {}
  function motor(s, w, ms) {
    const gp = list().find(p => p.index === active), v = gp && gp.vibrationActuator; if (!v || !v.playEffect) return;
    // 모터는 너무 약하거나 짧으면 아예 돌지 않는다. 0이 아닌 값은 손에 느껴지는 세기와 길이까지 올린다
    const lift = q => q > 0.01 ? Math.min(1, 0.2 + 0.8 * q) : 0; if (s || w) ms = Math.max(90, ms);
    try { const r = v.playEffect('dual-rumble', { startDelay: 0, duration: ms, strongMagnitude: lift(s), weakMagnitude: lift(w) }); if (r && r.catch) r.catch(() => {}); } catch (e) {}
  }
  function hush() { timers.forEach(clearTimeout); timers = []; rank = -1; until = 0; motor(0, 0, 1); }
  function rumble(name, gain) {
    const f = FEEL[name]; if (!f || !rumbleOn || performance.now() - padAt > 60000) return;   // 안내 글자가 키보드로 바뀌었어도, 1분 안에 패드를 만졌으면 울린다
    const now = performance.now(); if (now < until && f[0] < rank) return;
    timers.forEach(clearTimeout); timers = []; rank = f[0]; const k = gain == null ? 1 : gain, last = f[f.length - 1]; until = now + last[0] + last[3];
    f.slice(1).forEach(([at, s, w, ms]) => { if (!at) motor(s * k, w * k, ms); else timers.push(setTimeout(() => motor(s * k, w * k, ms), at)); });
  }

  // ---------- 지금 화면 ----------
  const shown = el => !!el && !el.classList.contains('hidden') && el.getClientRects().length > 0;
  const MENUS = ['#pause', '#log', '#book', '#title', '#choice', '#record .rec-opts', '#card', '#pz-controls .hm-opts'];
  const btns = el => [...el.querySelectorAll('button')].filter(b => !b.disabled && b.getClientRects().length > 0);
  function context() {
    for (const q of MENUS) { const el = document.querySelector(q); if (q === '#pz-controls .hm-opts' && (document.querySelector('#pz-buttons [data-primary]') || shown($('recall')))) continue;   // 답을 고른 뒤에는 '이 길로 간다!'가 차례
      if (shown(el) && btns(el).length) return { name: 'menu', el, id: q }; }
    const S = typeof Helm !== 'undefined' ? Helm._state() : null;
    if (S && shown($('puzzle'))) {
      if (S.quiz) return { name: 'quiz', el: $('hm-pick'), id: 'quiz' + S.quiz.at };
      if (S.phase === 'run') return { name: S.battle ? 'duel' : 'run', id: 'run' };
      if (S.phase === 'gun') return { name: 'gun', id: 'gun' + (S.gun && S.gun.inc ? 'inc' : '') };
      if (S.phase === 'control') return { name: 'chart', id: 'chart' };
      return { name: 'talk', id: S.phase };
    }
    return { name: 'story', id: 'story' };
  }

  // ---------- 메뉴 이동 ----------
  let focus = null;
  function unfocus() { if (focus) { focus.classList.remove('pad-focus'); focus = null; } }
  function setFocus(b) { if (b === focus) return; unfocus(); focus = b; if (b) { b.classList.add('pad-focus'); if (b.scrollIntoView) b.scrollIntoView({ block: 'nearest' }); } }
  const first = (el, bs) => bs.find(b => b.id === 'btn-continue') || bs.find(b => b.classList.contains('primary')) || bs[0];   // 저장이 있으면 "이어하기"가 먼저 (실수로 처음부터 누르지 않게)
  // 눌린 쪽에서 가장 가까운 단추로 간다 (가로·세로 어떤 배치든)
  function move(bs, dx, dy) {
    if (!focus || !bs.includes(focus)) { setFocus(bs[0]); return; }
    const c = b => { const r = b.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, [fx, fy] = c(focus);
    let best = null, bd = 1e9;
    bs.forEach(b => { if (b === focus) return; const [x, y] = c(b), along = (x - fx) * dx + (y - fy) * dy, side = Math.abs((x - fx) * dy) + Math.abs((y - fy) * dx); if (along > 4 && along + side * 2 < bd) { bd = along + side * 2; best = b; } });
    if (!best) { const i = bs.indexOf(focus) + (dx + dy > 0 ? 1 : -1); best = bs[(i + bs.length) % bs.length]; }
    setFocus(best); if (typeof Sound !== 'undefined') Sound.sfx('dial', 0.3);
  }

  // ---------- 키로 바꿔 보내기 ----------
  const send = (type, code) => window.dispatchEvent(new KeyboardEvent(type, { key: code === 'Space' ? ' ' : code, code, bubbles: true }));
  const tap = code => { send('keydown', code); send('keyup', code); };
  const heldKey = { ArrowLeft: false, ArrowRight: false };
  function hold(code, on) { if (heldKey[code] !== on) { heldKey[code] = on; send(on ? 'keydown' : 'keyup', code); } }

  // ---------- 멈춤 화면 ----------
  function pause(on, why) {
    let el = $('pause');
    if (!el) {
      el = document.createElement('div'); el.id = 'pause'; el.className = 'hidden';
      el.innerHTML = '<div class="pause-inner"><h3>잠깐 멈춤</h3><p id="pause-why"></p><div class="pause-btns"><button class="btn primary" data-p="go">계속하기</button><button class="btn" data-p="book">항해 일지</button><button class="btn" data-p="log">지난 대화</button><button class="btn" data-p="skip">대화 넘기기</button><button class="btn" data-p="sound"></button><button class="btn" data-p="rumble"></button><button class="btn" data-p="buzz">진동 시험</button><button class="btn" data-p="home">처음 화면으로</button></div>'
        + '<div class="pause-keys"><span><kbd data-key="steer"></kbd> 키 돌리기</span><span><kbd data-key="sail"></kbd> 돛 펴기 · 줄이기</span><span><kbd data-key="fire"></kbd> 대포</span><span><kbd data-key="peek"></kbd> 위에서 보기</span></div></div>';
      $('stage').appendChild(el);
      el.addEventListener('click', e => { e.stopPropagation(); const b = e.target.closest('button'); if (!b) return; const p = b.dataset.p;
        if (p === 'sound') { $('hud-sound').click(); label(); return; }
        if (p === 'rumble') { rumbleOn = !rumbleOn; try { localStorage.setItem('pm.rumble', rumbleOn ? '1' : '0'); } catch (e2) {} label(); if (rumbleOn) rumble('ready'); else hush(); return; }
        if (p === 'buzz') { if (!rumbleOn) { rumbleOn = true; try { localStorage.setItem('pm.rumble', '1'); } catch (e2) {} label(); } padAt = performance.now(); rumble('test'); return; }
        if (p === 'home') { location.reload(); return; }
        pause(false); if (p === 'book') $('hud-book').click(); else if (p === 'log') $('hud-log').click(); else if (p === 'skip') $('hud-skip').click(); });
    }
    const label = () => { el.querySelector('[data-p="sound"]').textContent = Sound.muted ? '소리 켜기' : '소리 끄기'; el.querySelector('[data-p="rumble"]').textContent = rumbleOn ? '진동 끄기' : '진동 켜기'; };
    if (on) { hush(); label(); $('pause-why').textContent = why || ''; const S = Helm._state(); el.querySelector('[data-p="skip"]').style.display = S ? 'none' : ''; }
    el.classList.toggle('hidden', !on); api.paused = !!on; unfocus();
  }
  const canPause = () => !shown($('title')) && !shown($('log')) && !shown($('book')) && !$('card').classList.contains('ending');
  window.addEventListener('keydown', e => {
    if (e.isTrusted && (e.code === 'Escape' || e.code === 'KeyP') && !e.repeat) { if (api.paused) pause(false); else if (shown($('log'))) $('log-close').click(); else if (shown($('book'))) $('book-close').click(); else if (canPause()) pause(true); e.preventDefault(); return; }
    if (api.paused) { e.stopImmediatePropagation(); if (!(e.target.closest && e.target.closest('#pause')) && e.key === 'Enter') { e.preventDefault(); pause(false); } return; }
    // 보기 단추가 떠 있으면 숫자 키로도 고른다
    const n = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3 }[e.code], c = n == null || !e.isTrusted ? null : context();
    if (c && c.name === 'menu' && c.id === '#pz-controls .hm-opts') { const b = btns(c.el)[n]; if (b) { b.click(); e.preventDefault(); } }
  }, true);

  // ---------- 매 순간 ----------
  let prev = [], spent = [], ctxId = '', navT = 0, navDir = '', navLock = false;
  function poll() {
    const ps = list();
    if (!ps.length) {
      Object.keys(sticks).forEach(k => delete sticks[k]);
      if (wasOn) { wasOn = false; api.connected = false; api.ax = api.dir = 0; hold('ArrowLeft', false); hold('ArrowRight', false); prev = []; spent = []; unfocus();
        const S = Helm._state(); if (document.body.dataset.input === 'pad' && S && (S.phase === 'run' || S.phase === 'gun') && !api.paused) pause(true, '게임패드 연결이 끊겼다. 다시 연결하거나 키보드로 이어서 할 수 있다.'); }
      return;
    }
    const gp = pick(ps), r = read(gp), d = r.d, now = performance.now(); wasOn = true;
    if (!api.connected) { api.connected = true; toast(); }
    const used = d.some(Boolean) || Math.hypot(r.x, r.y) > 0.5;
    if (used) { padAt = now; mode('pad'); const k = kindOf(gp.id); if (document.body.dataset.pad !== k) document.body.dataset.pad = k; }
    if (document.body.dataset.input !== 'pad') { api.ax = api.dir = 0; hold('ArrowLeft', false); hold('ArrowRight', false); prev = d; return; }

    const c = context();
    // 화면이 바뀌면, 그때 눌려 있던 단추와 기울어 있던 스틱은 한 번 놓을 때까지 새 화면에 먹히지 않는다
    if (c.id !== ctxId) { ctxId = c.id; spent = d.slice(); navLock = true; unfocus(); if (c.name === 'menu' && c.id !== '#pz-controls .hm-opts' && c.id !== '#choice') setFocus(first(c.el, btns(c.el))); }
    const hit = i => d[i] && !prev[i] && !spent[i];
    for (let i = 0; i < d.length; i++) if (!d[i]) spent[i] = false;
    const pressed = d.map((v, i) => v && hit(i)); prev = d;

    const sailing = c.name === 'run' || c.name === 'duel';
    api.ax = sailing ? curve(r.x) : 0;
    // 회피처럼 "왼쪽이냐 오른쪽이냐"만 묻는 곳: 확실히 기울였을 때만
    api.dir = sailing ? (d[LEFT] || r.x < -0.6 ? 1 : 0) - (d[RIGHT] || r.x > 0.6 ? 1 : 0) : 0;
    hold('ArrowLeft', sailing && d[LEFT]); hold('ArrowRight', sailing && d[RIGHT]);

    if (pressed[START] && c.id !== '#title') { if (api.paused) pause(false); else if (canPause()) pause(true); return; }
    if (sailing) {
      if (c.name === 'duel') { if (pressed[A] || pressed[X] || pressed[RB] || pressed[RT]) tap('Space'); if (pressed[Y] || pressed[LB]) tap('KeyQ'); }
      else { if (pressed[Y] || pressed[LB]) tap('KeyQ'); if (pressed[A] || pressed[RT] || pressed[UP]) tap('ArrowUp'); if (pressed[B] || pressed[LT] || pressed[DOWN]) tap('ArrowDown'); }
      return;
    }
    // 방향 한 번 = 한 칸. 누르고 있으면 조금 뒤부터 이어서 간다
    const sx = Math.abs(r.x) >= Math.abs(r.y) && Math.abs(r.x) > NAV ? Math.sign(r.x) : 0, sy = !sx && Math.abs(r.y) > NAV ? Math.sign(r.y) : 0;
    const dx = d[RIGHT] ? 1 : d[LEFT] ? -1 : d[UP] || d[DOWN] ? 0 : sx, dy = dx ? 0 : d[DOWN] ? 1 : d[UP] ? -1 : sy, key = dx + ',' + dy;
    let nav = false;
    if (!dx && !dy) { navDir = ''; navLock = false; } else if (!navLock) { if (navDir !== key) { navDir = key; navT = now + 380; nav = true; } else if (now > navT) { navT = now + 110; nav = true; } }

    if (c.name === 'menu' || c.name === 'quiz') {
      const bs = btns(c.el); if (focus && !bs.includes(focus)) unfocus();
      const box = c.id === '#log' ? $('log-list') : c.id === '#book' ? document.querySelector('#book .book-inner') : null;
      if (box && Math.abs(r.y) > 0.2) { box.scrollTop += r.y * 16; if ($('book-body')) $('book-body').scrollTop += r.y * 16; }
      else if (nav && !(box && dy)) move(bs, dx, dy);
      if (c.id === '#pz-controls .hm-opts' && (pressed[X] || pressed[Y])) { const h = [...document.querySelectorAll('#pz-buttons button.ghost')], b = h[pressed[X] ? 0 : 1] || h[0]; if (b) b.click(); return; }
      if (c.name === 'quiz') { const n = pressed[X] ? 0 : pressed[Y] ? 1 : pressed[B] ? 2 : -1; if (n >= 0) { Helm._answer(n); return; } }
      if (pressed[B]) { if (c.id === '#pause') pause(false); else if (c.id === '#record .rec-opts') tap('Enter'); else if (c.id === '#log') $('log-close').click(); else if (c.id === '#book') $('book-close').click(); return; }
      if (pressed[A] || (pressed[START] && c.id === '#title')) { if (focus) focus.click(); else if (bs.length) setFocus(bs[0]); }
      return;
    }
    if (c.name === 'gun') { if (nav && dx) tap(dx > 0 ? 'ArrowRight' : 'ArrowLeft'); if (pressed[A] || pressed[X] || pressed[RB] || pressed[RT]) tap('Space'); return; }
    if (c.name === 'chart') {
      if (nav) tap(dx > 0 ? 'ArrowRight' : dx < 0 ? 'ArrowLeft' : dy < 0 ? 'ArrowUp' : 'ArrowDown');
      const help = [...document.querySelectorAll('#pz-buttons button.ghost')].filter(b => !b.disabled);
      if (pressed[X] && help[0]) help[0].click(); else if (pressed[Y] && help[1]) help[1].click();
    }
    if (pressed[BACK]) { $('hud-book').click(); return; }
    if (pressed[A]) tap('Enter');
  }
  function toast() {
    const el = document.createElement('div'); el.id = 'pad-toast'; el.textContent = '게임패드 연결됨'; $('stage').appendChild(el); setTimeout(() => el.remove(), 2600);
  }
  setInterval(poll, 16);
  api.pause = pause; api._poll = poll; api._context = context;
  return api;
})();
