// 동료와 배 능력치. 장을 깨면 하나 고쳐 달고, 가끔 동료가 탄다.
// 규칙: 항해만 돕는다. 배의 빠르기(1분에 2칸)와 제한 시간은 셈에 쓰이므로 절대 바꾸지 않는다. 답도 알려 주지 않는다.
// 깬 장(최고 별 기록)에서 바로 셈하므로, 예전에 깬 장도 그대로 쳐 준다. 같은 장을 또 깨도 더 주지는 않는다.
const Ship = (() => {
  const KEY = 'byeolbit.ship.v1', MAX = 5;
  const STATS = { rudder: { name: '키', line: '뱃머리가 더 빨리 돈다', by: '도는 빠르기 +8%', d: 'M24 6a18 18 0 1 0 .01 0M24 17a7 7 0 1 0 .01 0M24 1v46M1 24h46M8 8l32 32M40 8L8 40' }, hull: { name: '선체', line: '부딪혀도 덜 느려진다', by: '남는 속도 +9%', d: 'M4 20h40c-2 14-8 21-20 24C12 41 6 34 4 20zM10 28h28M15 36h18M24 20v23M10 20V8h28v12' }, sail: { name: '돛', line: '돛이 더 오래 버티고 빨리 펴진다', by: '돛 버팀 +8%', d: 'M24 3v42M26 6c14 4 17 16 16 26H26zM22 11C12 16 8 24 7 32h15M10 45h28' } };
  const CREW = {
    ch2: { id: 'brown', name: '배 목수 브라운', stat: 'hull', hi: '회오리에 긁힌 배를 여기까지 몰고 왔다고? 마음에 든다! 선체는 나한테 맡겨라!', run: '선체는 단단히 조여 놨다! 마음껏 달려라!', bump: '쿵! 괜찮다! 이 정도로는 안 부서진다! 키를 돌려라!' },
    ch4: { id: 'green', name: '돛잡이 그린', stat: 'sail', hi: '밧줄 매는 솜씨 봤어. 이 배라면 재밌겠네. 돛은 내가 잡을게!', run: '돛줄은 내가 잡았어! 바람만 믿고 가!' },
    ch5: { id: 'blue', name: '등대지기 블루', stat: 'rudder', hi: '자네들 덕에 등대가 다시 켜졌네. 밤바다라면 내가 훤하지. 등대는 조카에게 맡겼으니, 키 잡는 요령을 알려 주겠네.', run: '물결을 비스듬히 받게. 키가 한결 가벼울 걸세.' },
    ch7: { id: 'orange', name: '물살지기 오렌지', stat: 'sail', hi: '물은 내가 읽고, 셈은 자네가 하고. 이만한 짝이 어디 있겠나! 돛에 물바람 받는 법을 알려 줌세.', run: '물결 빛깔이 바뀌면 물살도 바뀌는 거야. 잘 보게.' },
  };
  let picks = {};
  try { picks = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) {}
  const cleared = () => CHAPTERS.filter(ch => { try { return +localStorage.getItem(ch.best) > 0; } catch (e) { return false; } }).map(ch => ch.id);
  const crew = () => cleared().filter(id => CREW[id]).map(id => CREW[id]);
  const level = k => Math.min(MAX, cleared().filter(id => picks[id] === k).length + crew().filter(c => c.stat === k).length);
  const pending = () => cleared().filter(id => !STATS[picks[id]]);
  const pips = (n, plus) => `<i class="pips">${Array.from({ length: MAX }, (_, i) => `<u class="${i < n ? 'on' : i === n && plus ? 'nxt' : ''}"></u>`).join('')}</i>`;
  // 항해 엔진이 한 번씩 물어보는 값
  const mods = () => ({ turn: 1 + 0.08 * level('rudder'), bump: 0.45 + 0.09 * level('hull'), fuel: 1 + 0.08 * level('sail'), accel: 1 + 0.12 * level('sail'), crew: crew() });
  const html = () => `<h4>우리 배와 동료</h4><ul class="recap ship">${Object.keys(STATS).map(k => `<li><b>${STATS[k].name} ${pips(level(k))}</b><span>${STATS[k].line}</span></li>`).join('')}${crew().map(c => `<li class="mate"><img src="assets/crew/crew_${c.id}.webp" alt=""><b>${c.name}</b><span>${STATS[c.stat].name} +1</span></li>`).join('')}</ul>`;
  // 장이 끝난 자리: 새 동료 → 배 고치기
  async function reward(el, wait, justCleared) {
    const c = justCleared && CREW[justCleared];
    if (c) {
      Sound.sfx('unlock', 0.8); Pad.rumble('yes');
      el.innerHTML = `<div class="item-card crew-card"><div class="item-kicker">새 동료</div><img src="assets/crew/crew_${c.id}.webp" alt=""><div class="item-name">${c.name}</div><div class="item-concept">${STATS[c.stat].name} +1</div><p>“${c.hi}”</p><div class="rec-hint">눌러서 넘기기</div></div>`;
      el.classList.remove('hidden'); await new Promise(r => setTimeout(r, 900)); await wait();
    }
    for (let left = pending(); left.length; left = pending()) {
      const ks = Object.keys(STATS).filter(k => level(k) < MAX); if (!ks.length) break;
      el.innerHTML = `<div class="rec-card shipyard"><div class="rec-kicker">블랙 포테이토 고치기${left.length > 1 ? ` · ${left.length}번 남음` : ''}</div><div class="rec-title">어디를 더 좋게 만들까?</div><div class="rec-opts">${ks.map(k => `<button class="btn" data-k="${k}"><svg viewBox="0 0 48 48"><path d="${STATS[k].d}"/></svg><b>${STATS[k].name}</b>${pips(level(k), true)}<span>${STATS[k].line}</span><em>${STATS[k].by}</em></button>`).join('')}</div></div>`;
      el.classList.remove('hidden'); Sound.sfx('page', 0.6);
      await new Promise(res => el.querySelectorAll('button').forEach(b => { b.onclick = e => { e.stopPropagation(); picks[left[0]] = b.dataset.k; try { localStorage.setItem(KEY, JSON.stringify(picks)); } catch (er) {} Sound.sfx('success', 0.7); Pad.rumble('yes'); b.classList.add('right'); const p = b.querySelector('.nxt'); if (p) p.className = 'on'; el.querySelectorAll('button').forEach(q => { q.disabled = true; }); setTimeout(res, 800); }; }));
    }
    el.classList.add('hidden'); el.innerHTML = '';
  }
  return { mods, reward, html, pending, level, STATS };
})();
