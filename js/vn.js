// 대화 엔진: 배경, 인물, 무전, 일지, 선택, 장 카드, 기록 카드, 별, 이어하기
(() => {
  const $ = id => document.getElementById(id);
  const NAMES = { gyeol: '화이트 · 길잡이', dot: '앵무새 도트', seojin: '레드 · 키잡이', roka: '로카 선장 · 까마귀호', garam: '실버호 선장', gion: '그레이 선장', nari: '나리 선장 · 약초호', admiral: '검은 함대 대장', spade: '속임수 해적 스페이드', orange: '물살지기 오렌지', brown: '배 목수 브라운', green: '돛잡이 그린', blue: '등대지기 블루' };
  const ON_RADIO = {};
  const SIDE = { seojin: 1, roka: 1, garam: 1, gion: 1, nari: 1, admiral: 1, spade: 1, orange: 1, brown: 1, green: 1, blue: 1 };
  const PITCH = { gyeol: 320, dot: 760, seojin: 240, roka: 170, garam: 210, nari: 420, admiral: 130, spade: 280, orange: 260, brown: 180, green: 380, blue: 200 };
  const MAX_STARS = 15;
  let CH = CHAPTERS[0];   // 지금 하는 장 (저장·시계·일지·엔딩이 모두 이것을 따른다)
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  let skipping = false, advance = null, bgFront = 'a', curBg = null, fast = false, started = false;
  const log = [];
  const faces = { gyeol: null, dot: null };
  const state = { clock: 0, stars: 0, score: 0, rescued: 0, flags: {}, records: [], items: [], a: null };

  // ----- 화면 맞춤 -----
  function fit() {
    const k = Math.min(document.documentElement.clientWidth / 1280, document.documentElement.clientHeight / 720);
    $('stage').style.transform = `translate(-50%, -50%) scale(${k})`;
  }
  window.addEventListener('resize', fit); fit();
  $('stage').addEventListener('scroll', () => { $('stage').scrollTop = 0; $('stage').scrollLeft = 0; });

  // ----- 배경에 떠다니는 별가루 -----
  (function dust() {
    const c = $('dust'), g = c.getContext('2d');
    const ps = Array.from({ length: 46 }, () => ({ x: Math.random() * 1280, y: Math.random() * 720, r: Math.random() * 1.6 + 0.4, v: 4 + Math.random() * 10, p: Math.random() * 6.28 }));
    let last = performance.now();
    function f(now) {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      g.clearRect(0, 0, 1280, 720);
      for (const p of ps) {
        p.y -= p.v * dt; p.x += Math.sin(now / 1500 + p.p) * 0.12;
        if (p.y < -5) { p.y = 725; p.x = Math.random() * 1280; }
        g.fillStyle = `rgba(190,240,235,${0.22 + 0.2 * Math.sin(now / 700 + p.p)})`;
        g.beginPath(); g.arc(p.x, p.y, p.r, 0, 6.283); g.fill();
      }
      requestAnimationFrame(f);
    }
    requestAnimationFrame(f);
  })();

  // 대본에 rescued가 없는 장은 '항해 n / 4'를 보고 위쪽 동그라미를 채운다
  CHAPTERS.forEach(ch => { if (ch.story.some(s => s.rescued != null)) return; let n = 0; ch.story.forEach(s => { if (s.checkpoint) s.rescued = n; const m = s.helm && MISSIONS[s.helm], k = m && /항해 (\d)/.exec(m.step || ''); if (k) { n = +k[1]; } }); ch.story.forEach((s, i) => { if (s.checkpoint && s.post && s.rescued == null) s.rescued = n; }); });
  // ----- 상태 표시 (귀환한 배, 별) -----
  function status() {
    $('st-ships').innerHTML = [0, 1, 2, 3].map(i => `<i class="${i < state.rescued ? 'on' : ''}"></i>`).join('');
    $('st-stars').textContent = state.stars;
  }
  function save(cp) {
    try { localStorage.setItem(CH.save, JSON.stringify({ cp, at: Date.now(), clock: state.clock, stars: state.stars, score: state.score, items: state.items, flags: state.flags, records: state.records, a: state.a })); } catch (e) {}
  }
  function load(ch) {
    try { const s = JSON.parse(localStorage.getItem(ch.save)); return s && s.cp && ch.story.some(q => q.checkpoint === s.cp) ? s : null; } catch (e) { return null; }
  }
  Helm.hooks.stars = n => { state.stars += n; status(); const el = $('status'); el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); };
  Helm.hooks.line = (who, text) => { log.push({ who, text }); };
  const p2 = n => String(n).padStart(2, '0');
  function clockText(min) { const s = Math.floor(min * 60), m = CH.start + Math.floor(s / 60); return p2(Math.floor(m / 60) % 24) + ':' + p2(m % 60) + ':' + p2(s % 60); }
  const goalText = () => clockText(CH.limit).slice(0, 5);
  Helm.hooks.clock = min => { const el = $('st-clock'); el.textContent = clockText(min); el.classList.toggle('over', min > CH.limit); };

  // ----- 배경·인물 -----
  function setBg(name, instant) {
    if (name === curBg) return Promise.resolve();
    curBg = name;
    const next = bgFront === 'a' ? 'b' : 'a';
    const el = $('bg-' + next), old = $('bg-' + bgFront);
    el.style.backgroundImage = `url(assets/backgrounds/bg_${name}.webp)`;
    el.classList.remove('drift'); void el.offsetWidth; el.classList.add('drift');
    el.classList.add('on'); old.classList.remove('on');
    bgFront = next;
    return instant || skipping ? Promise.resolve() : sleep(700);
  }
  function setChar(id, face) {
    const el = $('ch-' + id);
    if (!face) { el.classList.remove('on'); faces[id] = null; return; }
    if (faces[id] !== face) { el.src = `assets/characters/${id}_${face}.webp`; faces[id] = face; }
    el.classList.add('on');
    // 도트가 신나면 횃대째 들썩인다
    if (id === 'dot') { el.classList.remove('dance'); if (face === 'happy' && !skipping) { void el.offsetWidth; el.classList.add('dance'); } }
  }
  // 전체 화면 컷 (assets/cuts/cut_<이름>.webp). 인물 위, 대화창 아래에 깔린다.
  const cutEl = document.createElement('div'); cutEl.id = 'cut'; cutEl.className = 'hidden'; $('chars').after(cutEl);
  function setCut(name, img) {
    $('stage').classList.toggle('cut-on', !!name);
    if (!name) { cutEl.classList.add('hidden'); return Promise.resolve(); }
    cutEl.style.backgroundImage = `url(${img || `assets/cuts/cut_${name}.webp`})`;
    cutEl.classList.toggle('memory', name === 'memory');
    cutEl.classList.remove('hidden', 'in'); void cutEl.offsetWidth; cutEl.classList.add('in');
    if (skipping) return Promise.resolve();
    $('dialog').classList.add('hidden');
    return sleep(900);
  }
  function speaking(who) {
    ['gyeol', 'dot'].forEach(id => {
      const el = $('ch-' + id);
      el.classList.toggle('speaking', id === who);
      el.classList.toggle('dim', !!who && id !== who);
      // 말을 시작하는 쪽이 살짝 튀어 오른다
      if (id === who && !skipping && el.animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) el.animate([{ translate: '0 0' }, { translate: '0 -12px' }, { translate: '0 0' }], { duration: 240, easing: 'ease-out' });
    });
    $('radio').classList.toggle('live', who === 'yunseul');
  }

  // ----- 대사 -----
  function waitAdvance() { return new Promise(res => { advance = () => { advance = null; res(); }; }); }

  async function say(st) {
    const who = st.say;
    if (st.face && (who === 'gyeol' || who === 'dot')) setChar(who, st.face);
    speaking(who || null);
    const dlg = $('dialog');
    dlg.classList.remove('hidden');
    dlg.dataset.who = who || 'narration';
    $('dlg-name').textContent = NAMES[who] || '';
    const box = $('dlg-text');
    box.innerHTML = st.text;
    log.push({ who: NAMES[who] || '', text: st.text });
    $('radio').classList.toggle('live', !!SIDE[who]);
    if (skipping) return;
    if (ON_RADIO[who]) Sound.sfx('radio', 0.4);

    const chars = [];
    const walk = node => {
      [...node.childNodes].forEach(n => {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          [...n.textContent].forEach(ch => { const s = document.createElement('span'); s.textContent = ch; s.className = 'ch'; frag.appendChild(s); chars.push(s); });
          n.replaceWith(frag);
        } else walk(n);
      });
    };
    walk(box);
    $('dlg-next').classList.remove('show');
    let done = false, i = 0;
    const finish = () => { done = true; chars.forEach(c => c.classList.add('v')); };
    advance = finish;
    while (!done && i < chars.length) {
      chars[i].classList.add('v');
      const ch = chars[i].textContent;
      if (!st.voice && i % 3 === 0 && ch.trim()) Sound.blip(PITCH[who] || 500);
      i++;
      await sleep((/[.,!?…]/.test(ch) ? 110 : 24) * (fast ? 0.35 : 1));
    }
    finish();
    if (skipping) { Sound.stopVoice(); return; }
    $('dlg-next').classList.add('show');
    await waitAdvance();
    Sound.stopVoice();
  }

  function hideDialog() { $('dialog').classList.add('hidden'); speaking(null); }

  // ----- 선택 -----
  function choice(opts) {
    return new Promise(res => {
      const el = $('choice'); el.innerHTML = `<div class="choice-q">${opts.q || '화이트의 생각'}</div>`;
      opts.forEach(o => {
        const b = document.createElement('button'); b.className = 'choice-btn'; b.textContent = o.label;
        b.onclick = e => { e.stopPropagation(); Sound.sfx('click', 0.6); el.classList.add('hidden'); res(o); };
        el.appendChild(b);
      });
      el.classList.remove('hidden');
    });
  }

  // ----- 일지 -----
  async function journal(j) {
    hideDialog();
    const el = $('journal'), tx = $('journal-text'), cv = $('journal-curve');
    tx.innerHTML = ''; cv.classList.add('hidden'); cv.classList.remove('draw');
    el.classList.remove('hidden');
    await sleep(350);
    for (const line of j.text.split('\n')) {
      const p = document.createElement('p'); p.textContent = line; tx.appendChild(p);
      await sleep(40); p.classList.add('v');
      await sleep(460);
    }
    if (j.curve) { cv.classList.remove('hidden'); void cv.offsetWidth; cv.classList.add('draw'); await sleep(1800); }
    await waitAdvance();
    Sound.sfx('page', 0.7);
    el.classList.add('hidden');
  }

  // ----- 장 카드 -----
  async function card(c) {
    hideDialog();
    const el = $('card');
    el.className = 'chapter';
    el.innerHTML = `<div class="card-inner"><div class="card-kicker">${c.kicker}</div><div class="card-title">${c.title}</div><div class="card-line"></div><div class="card-sub">${c.sub}</div></div>`;
    await sleep(2400);
    el.classList.add('out'); await sleep(700);
    el.className = 'hidden';
  }

  // ----- 옛 뱃사람의 기록 (수집 카드) -----
  function recordHTML(r, i) {
    return `<div class="rec-kicker">옛 뱃사람의 기록 ${i != null ? (i + 1) + ' / ' + CH.records.length : ''}</div>
      <div class="rec-title">${r.title}</div><div class="rec-year">${r.year}</div>
      <p class="rec-body">${r.body}</p><p class="rec-link">${r.link}</p>`;
  }
  function toast(html) {
    const el = $('toast');
    el.innerHTML = html; el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
  }
  async function record(id, quiet) {
    if (!state.records.includes(id)) state.records.push(id);
    const r = RECORDS[id];
    if (!r) return;   // 카드가 없는 이름은 일지의 '배운 것'만 연다
    $('hud-book').classList.add('new');
    if (quiet) { Sound.sfx('page', 0.6); toast('<b>옛 뱃사람의 기록 획득</b> · ' + r.title + ' <i>(일지에서 읽기)</i>'); return; }
    hideDialog();
    Sound.sfx('page', 0.7);
    const el = $('record');
    el.innerHTML = `<div class="rec-card">${recordHTML(r, CH.records.indexOf(id))}${r.quiz ? `<div class="rec-quiz"><span>${r.quiz.q} <i>맞히면 ★ +1</i></span><div class="rec-opts">${r.quiz.options.map((o, i) => `<button class="btn" data-i="${i}">${o}</button>`).join('')}</div></div>` : ''}<div class="rec-hint">눌러서 넘기기</div></div>`;
    el.classList.remove('hidden');
    if (r.quiz) el.querySelectorAll('.rec-opts button').forEach(b => b.onclick = e => {
      e.stopPropagation();
      const ok = +b.dataset.i === r.quiz.ans;
      el.querySelectorAll('.rec-opts button').forEach(x => { x.disabled = true; x.classList.toggle('right', +x.dataset.i === r.quiz.ans); });
      b.classList.add(ok ? 'right' : 'wrong');
      if (ok) { state.stars += 1; status(); Sound.sfx('star', 0.8); } else Sound.sfx('miss', 0.5);
    });
    await sleep(500);
    await waitAdvance();
    el.classList.add('hidden');
  }

  // ----- 엔딩 -----
  const NOTES1 = [
    ['좌표', '자리를 숫자 두 개로 부른 것. (3, 2)는 오른쪽 3칸, 위로 2칸. 순서를 바꾸면 다른 자리다. −가 붙으면 반대쪽.'],
    ['정비례', '한쪽이 2배, 3배가 되면 다른 쪽도 2배, 3배. 1분에 2칸이면 2분에 4칸, 4분에 8칸.'],
    ['기울기', '오른쪽으로 1칸 갈 때 오르는 칸 수. 계단 한 칸의 높이다. 1칸에 많이 오르내릴수록 가파르다. 내려가면 −를 붙인다. 아래로 2칸이면 −2.'],
    ['시작 높이 (y절편)', '길이 등대 세로줄과 만나는 높이. 길이 시작하는 자리다.'],
    ['일차함수', '시작 높이 하나, 기울기 하나. 숫자 두 개로 곧은 길 하나가 정해진다. 높이 6에서 1칸에 아래로 2칸 → y = −2x + 6.'],
    ['점 두 개면 길은 하나', '깃발 (1, 4)와 (3, 0). 오른쪽 2칸에 아래로 4칸이니 1칸에 아래로 2칸. 거꾸로 1칸 가면 높이 6.'],
  ];
  function openBook() {
    const need = CH.notes ? CH.notes.map(n => n[2]) : ['coord', 'ratio', 'slope', 'intercept', 'function', 'function'], NOTES = CH.notes || NOTES1;
    const recs = CH.records.map((id, i) => state.records.includes(id)
      ? `<div class="rec-card small">${recordHTML(RECORDS[id], i)}</div>`
      : `<div class="rec-card small locked"><div class="rec-kicker">옛 뱃사람의 기록 ${i + 1}</div><div class="rec-title">???</div></div>`).join('');
    const its = state.items.map(id => `<li><b>${ITEMS[id].name}</b><span>${ITEMS[id].concept} — ${ITEMS[id].line}</span></li>`).join('');
    $('book-body').innerHTML = Ship.html() + (its ? `<h4>보물</h4><ul class="recap">${its}</ul>` : '') + `<h4>오늘 배운 것</h4><ul class="recap">${NOTES.map((n, i) => state.records.includes(need[i]) ? `<li><b>${n[0]}</b><span>${n[1]}</span></li>` : `<li class="locked"><b>???</b><span>아직 적히지 않았다.</span></li>`).join('')}</ul>${recs ? '<h4>옛 뱃사람의 기록</h4><div class="rec-grid">' + recs + '</div>' : ''}`;
    $('book').classList.remove('hidden');
  }
  function rankOf(n) { return n >= 14 ? '전설의 길잡이' : n >= 9 ? '정식 길잡이' : '견습 길잡이'; }
  // 역사 만화: 배경음과 바다 소리를 끄고 책장 넘어가는 소리만 낸다. 끝나면 음악이 돌아온다
  let inComic = false;
  async function comic() {
    if (inComic) return; inComic = true;
    const m = Sound.bgmName; Sound.bgm(null); Sound.stopVoice(); if (Sound.sea.on) Sound.sea.stop();
    try { await playComic(CH.id, $('record'), waitAdvance, (n, v, r) => Sound.sfx(n, v, r)); } finally { inComic = false; if (!Sound.bgmName) Sound.bgm(m); }
  }
  // 마지막 장이 끝나면 건너온 바다를 하나씩 돌아본다
  const WORDS = { ch1: '옆 한 칸에 위로 몇 칸', ch2: '휘어도 규칙이 있다', ch3: '똑같이 만들면 보인다', ch4: '못 오르면 그림자를 재라', ch5: '각도가 자다', ch6: '한 번은 운, 백 번은 셈', ch7: '화살표는 이어 붙이면 하나', ch8: '아주 작게 보면 곧다' };
  const CREDITS = '<div class="cr"><b>소리</b><br>JC Sounds, “Pirate Pack Vol 1” (CC BY 4.0, 자르고 섞음) · opengameart.org/content/jc-sounds-pirate-pack-vol-1<br>Work With Sounds / Museum of Municipal Engineering, “WWS ShipSodekshipsbell” (CC BY 4.0, 한 번 치는 부분만 자름) · commons.wikimedia.org/wiki/File:WWS_ShipSodekshipsbell.ogg<br>라이선스: creativecommons.org/licenses/by/4.0<br><b>배와 물건</b><br>Poly Haven “Dutch Ship Medium”, Kenney “Pirate Kit” 외 (CC0)<br><b>3D</b><br>three.js (MIT)</div>';
  async function credits() { const el = $('record'); el.innerHTML = `<div class="rec-card finale"><div class="rec-title">쓴 것과 고마운 사람들</div>${CREDITS}<div class="rec-hint">눌러서 닫기</div></div>`; el.classList.remove('hidden'); await waitAdvance(); el.classList.add('hidden'); el.innerHTML = ''; }
  async function finale() {
    const el = $('record'), L = CHAPTERS; el.innerHTML = `<div class="rec-card finale"><div class="rec-kicker">우리가 건넌 바다</div><div class="rec-title">여덟 바다, 여덟 마디</div><div class="fin">${L.map(c => `<p data-c="${c.id}"><i>${c.no}</i><b>${c.title}</b><span>${WORDS[c.id] || ''}</span><em>${c.about}</em></p>`).join('')}</div><div class="rec-hint">눌러서 넘기기</div></div>`;
    el.classList.remove('hidden'); const ps = [...el.querySelectorAll('.fin p')]; for (const p of ps) { await new Promise(r => setTimeout(r, 420)); p.classList.add('on'); Sound.sfx('page', 0.4); } Sound.sfx('success', 0.6); await waitAdvance(); el.classList.add('hidden'); el.innerHTML = ''; await credits();
  }
  async function ending() {
    hideDialog();
    let first = false;
    try {
      localStorage.removeItem(CH.save);
      const best = +localStorage.getItem(CH.best) || 0; first = !best;
      if (state.stars > best) localStorage.setItem(CH.best, state.stars);
    } catch (e) {}
    $('hud').classList.add('hidden'); setCut(null);
    await comic();
    await Ship.reward($('record'), waitAdvance, first && CH.id);
    if (CH.id === 'ch8') await finale();
    const rank = CH.id === 'ch8' && state.stars < 14 ? '지도 끝의 길잡이' : rankOf(state.stars);
    const el = $('card');
    const late = state.clock > CH.limit, nx = CHAPTERS[CHAPTERS.indexOf(CH) + 1];
    setCut(null);
    el.className = 'ending ' + CH.id + (late ? ' late' : '');
    el.innerHTML = `<div class="card-inner end-inner">
      <div class="card-kicker">${CH.no} 끝 · ${CH.title}</div>
      <div class="end-label">길잡이 등급</div>
      <div class="end-rank">${rank}</div>
      <div class="card-line"></div>
      <div class="end-stats"><span>★ <b>${state.stars}</b> / ${MAX_STARS}</span><span>도착 <b>${clockText(state.clock)}</b> <i>${late ? CH.lateText : CH.okText + ' (' + goalText() + ')'}</i></span><span>항해 점수 <b>${state.score}</b></span><span>${CH.saved[0]} <b>${CH.saved[1]}</b></span></div>
      <div class="end-items">${state.items.map(id => `<img src="assets/items/${id}.webp" alt="" title="${ITEMS[id].name}">`).join('')}</div>
      <div class="next-teaser">${CH.id === 'ch8' ? '' : '다음 장 · '}${CH.next}</div>
      <div class="end-buttons">${nx ? `<button id="btn-next" class="btn primary">${nx.no} 시작</button>` : ''}<button id="btn-book" class="btn${nx ? '' : ' primary'}">항해 일지 보기</button>${COMICS[CH.id] ? '<button id="btn-comic" class="btn">역사 만화 다시 보기</button>' : ''}<button id="btn-again" class="btn">처음 화면으로</button></div>
    </div>`;
    if ($('btn-comic')) $('btn-comic').onclick = comic;
    $('btn-again').onclick = () => location.reload();
    if (nx) $('btn-next').onclick = () => { el.className = 'hidden'; el.innerHTML = ''; started = false; try { localStorage.removeItem(nx.save); } catch (e) {} begin(null, null, nx); };
    $('btn-book').onclick = () => { Sound.sfx('page', 0.7); openBook(); };
  }

  // ----- 진행 -----
  // 줄지어 선 배 일곱 척. n번째까지는 부서진 모습. boom이면 n번째가 지금 터진다
  async function fleet(n, boom) {
    const el = $('fleet'); if (n == null) { el.className = ''; el.innerHTML = ''; return; }
    if (!el.children.length) el.innerHTML = [0, 1, 2, 3, 4, 5, 6].map(i => `<div class="fl" style="left:${268 + i * 106}px;top:${152 + (i % 2) * 34}px;animation-delay:${-i * 0.6}s"><img class="ok" src="assets/items/fleet_ship.webp" alt=""><img class="no" src="assets/items/fleet_wreck.webp" alt=""><b></b></div>`).join('');
    el.className = 'on'; [...el.children].forEach((d, i) => { d.classList.toggle('down', i < n - (boom ? 1 : 0)); d.classList.remove('boom'); });
    if (!boom || skipping) { if (boom) el.children[n - 1].classList.add('down'); return; } hideDialog(); await sleep(250); const d = el.children[n - 1]; d.classList.add('boom'); Sound.cannon(); if (window.Pad) Pad.rumble('hit'); await sleep(420); d.classList.add('down'); Sound.sfx('debris', 0.8); Sound.sfx('splash', 0.7); await sleep(1100); d.classList.remove('boom');
  }
  function applyScene(st) {
    fleet(st.fleet);
    if (st.bg) setBg(st.bg, true);
    if (st.show) Object.keys(st.show).forEach(id => setChar(id, st.show[id]));
    if (st.bgm !== undefined) Sound.bgm(st.bgm);
    if (st.rescued != null) state.rescued = st.rescued;
    setCut(null);
    radioFace(st.radioFace || null);
    status();
  }
  function radioFace(f) { const el = $('radio-face'); if (!f || f === 'base') { el.style.visibility = 'hidden'; return; } const src = 'assets/characters/' + f + '.webp'; if (el.getAttribute('src') === src && el.complete) { el.style.visibility = ''; return; } el.style.visibility = 'hidden'; el.onload = () => { if (el.getAttribute('src') === src) el.style.visibility = ''; }; el.src = src; }   // 새 얼굴이 다 받아진 뒤에만 보인다 (앞 사람 얼굴에 다른 이름이 붙지 않게)
  async function item(id) {
    const it = ITEMS[id]; if (!it) return;
    if (!state.items.includes(id)) state.items.push(id);
    hideDialog(); Sound.sfx('unlock', 0.8);
    const el = $('record');
    el.innerHTML = `<div class="item-card"><div class="item-stamp"${Helm.lastStars > 1 ? ' style="font-size:25px;letter-spacing:-1px"' : ''}>${'★'.repeat(Math.max(1, Math.min(3, Helm.lastStars || 1)))}</div><div class="item-kicker">보물 획득</div><img src="assets/items/${id}.webp" alt=""><div class="item-name">${it.name}</div><div class="item-concept">${it.concept}</div><p>${it.line}</p><div class="rec-hint">눌러서 넘기기</div></div>`;
    el.classList.remove('hidden');
    setTimeout(() => Sound.sfx('star', 0.6), 520);
    await sleep(900); await waitAdvance();
    el.classList.add('hidden');
  }

  // 그림판: 말이 식이 되는 과정을 한 줄씩. opts가 있는 줄은 직접 골라야 다음 줄이 나온다
  async function board(bd) {
    hideDialog(); Sound.sfx('page', 0.7); const el = $('record');
    el.innerHTML = `<div class="rec-card board${bd.fig ? ' wide' : ''}"><div class="bd-main"><div class="rec-kicker">화이트의 그림판</div><div class="rec-title">${bd.title}</div><div class="bd-rows"></div><div class="bd-q"></div><div class="rec-hint">눌러서 다음 줄</div></div>${bd.fig ? `<div class="bd-fig">${bd.fig}</div>` : ''}</div>`; el.classList.remove('hidden');
    const box = el.querySelector('.bd-rows'), Q = el.querySelector('.bd-q'), hint = el.querySelector('.rec-hint');
    for (const [i, r] of bd.rows.entries()) {
      if (r.opts) {
        let miss = 0;
        hint.style.visibility = 'hidden'; Q.innerHTML = `<div class="rec-quiz"><span>${r.q}</span><div class="rec-opts">${r.opts.map((o, k) => `<button class="btn" data-i="${k}">${o}</button>`).join('')}</div></div>`;
        await new Promise(res => Q.querySelectorAll('button').forEach(b => { b.onclick = e => { e.stopPropagation(); if (+b.dataset.i === r.ok) { Sound.sfx('success', 0.6); Pad.rumble('yes'); res(); } else { if (++miss > 1) { b.disabled = true; gameOver(r.tease, r.tell || `답은 <b>${r.opts[r.ok]}</b>. ${r.t || ''}`); return; } b.disabled = true; b.classList.add('wrong'); Sound.sfx('miss', 0.5); Pad.rumble('no'); Q.querySelector('span').innerHTML = `<i class="t">${r.tease}</i>${r.q}`; } }; }));
        Q.innerHTML = ''; hint.style.visibility = '';
      }
      if (r.f || r.t) { box.insertAdjacentHTML('beforeend', `<div class="bd-row${r.big ? ' big' : ''}${r.up ? ' up' : ''}"><span>${r.up ? `<em>${r.up === true ? '중학교에서는' : r.up}</em>` : ''}${r.t || ''}</span><b>${r.f || ''}</b></div>`); if (!r.opts) Sound.blip(460 + i * 50); }
      if (r.fig) { const f = el.querySelector('.bd-fig'); if (f) f.innerHTML = r.fig; }   // 줄마다 그림을 바꿀 수 있다
      if (r.pin) { const f = el.querySelector('.bd-fig'); if (f) f.classList.add('on'); }
      if (i === bd.rows.length - 1) hint.textContent = '눌러서 넘기기';
      if (!(bd.rows[i + 1] && bd.rows[i + 1].opts)) { await sleep(250); await waitAdvance(); }
    }
    // 마지막 쪽: 오늘 배운 것 정리. sum: { one 쉬운 한 문장, words [[말, 뜻]], life 생활 속 예, tip 헷갈리기 쉬운 것 }
    if (bd.sum) {
      const s = bd.sum, li = (h, t) => t ? `<div class="sm"><b>${h}</b><span>${t}</span></div>` : '';
      el.innerHTML = `<div class="rec-card board sumup"><div class="rec-kicker">오늘 배운 것 정리</div><div class="sm-one">${s.one}</div>${(s.words || []).map(w => li(w[0], w[1])).join('')}${li('생활에서는', s.life)}${li('헷갈리지 말자', s.tip)}<div class="rec-hint">눌러서 넘기기</div></div>`; Sound.sfx('page', 0.7);
      await sleep(900); await waitAdvance();
    }
    el.classList.add('hidden'); el.innerHTML = '';
  }

  const cutReady = {};
  // 개념 설명: 항해가 끝난 뒤부터 그 항해의 마지막 그림판·보물·기록까지. 여기서는 통째로 넘길 수 없다
  let locked = false;
  const lock = on => { locked = on; if (on) skipping = false; document.body.classList.toggle('no-skip', on); };
  function teaching(steps, i) {
    const edge = s => (s.checkpoint && !s.post) || s.helm || s.end;   // post: 항해를 마친 자리의 저장
    let a = i; while (a >= 0 && !edge(steps[a])) a--;
    if (a < 0 || !steps[a].helm || a === i) return false;
    for (let j = i; j < steps.length && !edge(steps[j]); j++) if (steps[j].item || steps[j].board || steps[j].record) return true;
    return false;
  }
  // 3D 바다를 다 읽기 전에 항해를 시작하지 않는다 (이어 하기로 바로 들어오거나 느린 기기일 때). 30초가 넘으면 그냥 간다
  async function seaReady() {
    let el = null; const t = setTimeout(() => { el = document.createElement('div'); el.id = 'sea-wait'; el.innerHTML = '<span>돛을 올리는 중…</span>'; $('stage').appendChild(el); }, 250);
    await Promise.race([Sea3D.ready, sleep(30000)]); clearTimeout(t); if (el) el.remove();
  }
  // ----- 게임오버: 한 문제를 두 번 틀리면 그 항해의 처음(마지막 저장)부터 다시 -----
  let turn = 0; const overs = {};
  function gameOver(hint, tell, btn) {
    turn++; advance = null; lock(false); Sound.stopVoice(); Sound.sfx('fail', 0.8); Pad.rumble('crash');
    const sv = load(CH), key = CH.id + (sv ? sv.cp : ''), n = overs[key] = (overs[key] || 0) + 1, el = $('card');
    $('record').classList.add('hidden'); $('record').innerHTML = ''; $('choice').classList.add('hidden');   // 그림판이 게임오버 화면을 가리지 않게 먼저 치운다
    el.className = 'gameover';
    el.innerHTML = `<div class="go-box"><h2>게임오버</h2><p class="go-why">같은 문제를 두 번 틀렸다!</p><div class="go-hint"><b>다시 볼 것</b><span>${hint}</span></div>${tell ? `<div class="go-hint tell"><b>이렇게 풀면 된다</b><span>${tell}</span></div>` : ''}<button class="btn primary">${btn || (sv && CH.story.some(q => q.checkpoint === sv.cp && q.post) ? '항해 마친 곳부터' : '이 항해 처음부터')}</button></div>`;
    const b = el.querySelector('button'); b.disabled = true; setTimeout(() => { b.disabled = false; b.focus(); }, 900);
    b.onclick = async () => {
      b.disabled = true; Helm.abort(); $('stage').classList.remove('in-puzzle'); $('choice').classList.add('hidden'); $('record').classList.add('hidden'); $('record').innerHTML = ''; hideDialog();
      el.className = 'hidden'; el.innerHTML = ''; started = false; begin(sv ? sv.cp : null, sv, CH);
    };
  }
  Helm.hooks.gameover = gameOver;

  async function runSteps(steps, from) {
    const mine = turn;
    for (let i = from || 0; i < steps.length; i++) {
      if (mine !== turn) return;   // 게임오버로 새로 시작했다
      const st = steps[i]; if (st.checkpoint || st.cut !== undefined) steps.slice(i + 1, i + 16).forEach(q => { if (q.cut && !q.img && !cutReady[q.cut]) { (cutReady[q.cut] = new Image()).src = `assets/cuts/cut_${q.cut}.webp`; } });   // 곧 나올 그림을 미리 받는다
      if (st.when && !Object.keys(st.when).every(k => state.flags[k] === st.when[k])) continue;
      if (steps === CH.story) lock(teaching(steps, i));   // 고르기 안의 대사는 바깥 상태를 그대로 따른다
      if (st.checkpoint) { save(st.checkpoint); applyScene(st); }
      else if (st.fleet !== undefined) await fleet(st.fleet, st.boom);
      else if (st.cut !== undefined) await setCut(st.cut, st.img);
      else if (st.bg) await setBg(st.bg);
      else if (st.bgm !== undefined) Sound.bgm(st.bgm);
      else if (st.sfx) { if (!skipping) Sound.sfx(st.sfx); }
      else if (st.show) Object.keys(st.show).forEach(id => setChar(id, st.show[id]));
      else if (st.radio !== undefined) { $('radio').classList.toggle('hidden', !st.radio); if (st.radio) { radioFace(st.face); $('radio').dataset.face = st.face || ''; const rd = $('radio'); rd.style.animation = 'none'; void rd.offsetWidth; rd.style.animation = ''; $('radio-name').textContent = st.name || '무전'; } }
      else if (st.item) { skipping = false; await item(st.item); }
      else if (st.voyage) { skipping = false; hideDialog(); await Helm.voyage(st.voyage); }
      else if (st.helm) {
        skipping = false; hideDialog(); $('radio').classList.add('hidden');
        $('stage').classList.add('in-puzzle');
        await seaReady(); if (mine !== turn) return;
        const r = await Helm.run(MISSIONS[st.helm], { clock: state.clock });
        if (r && r.score) state.score += r.score;
        if (r && r.elapsed) state.clock += r.elapsed;
        Helm.hooks.clock(state.clock); state.flags.late = state.clock > CH.limit; state.flags.ontime = !state.flags.late;
        $('stage').classList.remove('in-puzzle');
      }
      else if (st.pass) { state.clock += st.pass; Sound.sfx('page', 0.5); Helm.hooks.clock(state.clock); }   // 이야기 속에서 흐른 시간
      else if (st.rescued != null) { state.rescued = st.rescued; status(); }
      else if (st.flash) { $('fade').classList.add('blink'); await sleep(skipping ? 0 : 900); $('fade').classList.remove('blink'); }
      else if (st.say !== undefined) await say(st);
      else if (st.card) { skipping = false; await card(st.card); }
      else if (st.record) { if (!st.quiet) skipping = false; await record(st.record, st.quiet); }
      else if (st.board) { skipping = false; await board(st.board); }
      else if (st.journal) { skipping = false; await journal(st.journal); }
      else if (st.choice) { skipping = false; const o = await choice(st.choice); if (o.set) Object.assign(state.flags, o.set); await runSteps(o.then, 0); if (mine !== turn) return; }
      else if (st.gameover) { gameOver(st.gameover, st.tell); return; }
      else if (st.end) { skipping = false; await ending(); return; }
    }
  }

  // ----- 입력 -----
  $('stage').addEventListener('click', e => {
    if (e.target.closest('button, #puzzle, #log, #book, #title, #choice, #hud')) return;
    if (advance) advance();
  });
  window.addEventListener('keydown', e => {
    if (!$('puzzle').classList.contains('hidden') || !$('log').classList.contains('hidden') || !$('book').classList.contains('hidden')) return;
    if ((e.key === ' ' || e.key === 'Enter') && advance && !e.repeat) { e.preventDefault(); e.stopImmediatePropagation(); advance(); }
  });
  $('hud-skip').onclick = () => { if (locked) return; skipping = true; Sound.stopVoice(); if (advance) advance(); };
  $('hud-sound').onclick = () => { Sound.setMuted(!Sound.muted); $('hud-sound').textContent = Sound.muted ? '소리 끔' : '소리 켬'; };
  $('hud-speed').onclick = () => { fast = !fast; $('hud-speed').textContent = fast ? '글자 빠름' : '글자 보통'; };
  if (!document.fullscreenEnabled) $('hud-full').style.display = 'none';   // 아이폰은 전체 화면이 안 된다
  $('hud-full').onclick = () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => {}); };
  $('hud-log').onclick = () => {
    $('log-list').innerHTML = log.slice(-80).map(l => `<div class="log-row"><b>${l.who}</b><span>${l.text}</span></div>`).join('') || '<div class="log-row"><span>아직 기록이 없다.</span></div>';
    $('log').classList.remove('hidden');
    $('log-list').scrollTop = 1e6;
  };
  $('log-close').onclick = () => $('log').classList.add('hidden');
  $('book-close').onclick = () => $('book').classList.add('hidden');
  $('hud-book').onclick = () => { $('hud-book').classList.remove('new'); Sound.sfx('page', 0.7); openBook(); };

  // ----- 시작 -----
  function useChapter(ch) {
    CH = ch; Object.assign(state, { clock: 0, stars: 0, score: 0, rescued: 0, flags: {}, records: [], items: [], a: null }); log.length = 0; skipping = false;
    $('st-goal').textContent = '/ ' + CH.goal + ' ' + goalText(); Helm.hooks.clock(0); document.title = 'Pirate Math: Black Potato — ' + CH.no + ' ' + CH.title;
  }
  async function begin(from, sv, ch) {
    if (!from) document.dispatchEvent(new Event('newchapter'));
    if (started) return; started = true; useChapter(ch || CHAPTERS[0]); const STORY = CH.story;
    Sound.preload();
    Sound.sfx('click', 0.6);
    $('fade').classList.add('on'); await sleep(600);
    $('title').classList.add('hidden'); $('hud').classList.remove('hidden'); $('stage').classList.add('in-story');
    let idx = 0;
    if (sv) { state.clock = sv.clock || 0; state.score = sv.score || 0; state.items = sv.items || []; state.stars = sv.stars || 0; state.flags = sv.flags || {}; state.records = sv.records || []; state.a = sv.a == null ? null : sv.a; state.flags.late = state.clock > CH.limit; state.flags.ontime = !state.flags.late; Helm.hooks.clock(state.clock); }
    if (from) {
      idx = STORY.findIndex(s => s.checkpoint === from);
      if (idx < 0) idx = 0; else applyScene(STORY[idx]);
    }
    status();
    $('fade').classList.remove('on');
    if (!from && !sv && Ship.pending().length) await Ship.reward($('record'), waitAdvance);   // 예전에 깬 장의 몫
    await runSteps(STORY, idx);
  }

  $('bg-a').style.backgroundImage = 'url(assets/backgrounds/bg_title.webp)'; $('bg-a').classList.add('on', 'drift'); curBg = 'title';
  // 가장 나중에 하던 장을 이어서 한다
  const cont = CHAPTERS.map(ch => ({ ch, sv: load(ch) })).filter(o => o.sv).sort((p, q) => (q.sv.at || 0) - (p.sv.at || 0))[0], saved = cont && cont.sv;
  if (cont) { $('btn-continue').classList.remove('hidden'); $('btn-continue').textContent = '이어하기 · ' + cont.ch.no; }
  $('chapters').innerHTML = CHAPTERS.map((ch, i) => { let best = 0; try { best = +localStorage.getItem(ch.best) || 0; } catch (e) {} return `<button class="btn chap${i ? '' : ' primary'}" data-ch="${i}"><b>${ch.no} · ${ch.title}</b><span>${ch.about}</span><i>${best ? '최고 ★ ' + best + ' / ' + MAX_STARS : '처음부터'}</i></button>`; }).join('');
  $('chapters').querySelectorAll('button').forEach(b => { b.onclick = () => { const ch = CHAPTERS[+b.dataset.ch]; try { localStorage.removeItem(ch.save); } catch (e) {} begin(null, null, ch); }; });
  $('btn-credits').onclick = e => { e.stopPropagation(); credits(); };
  $('btn-continue').onclick = () => begin(saved.cp, saved, cont.ch);

  // 디버그: ?at=p3 로 해당 지점부터 시작
  const at = new URLSearchParams(location.search).get('at');
  if (at && /^(localhost|127\.0\.0\.1)$/.test(location.hostname)) { const whole = CHAPTERS.find(ch => ch.id === at); begin(whole ? null : at, null, whole || CHAPTERS.find(ch => ch.story.some(s => s.checkpoint === at))); }
})();
