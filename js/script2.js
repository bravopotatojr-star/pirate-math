// 2장 「휘어진 길」 대본과 항해 설정
// 무대: 거인의 돌다리 바다. 시계는 밀물이다. 물이 차면 돌다리 밑을 못 지나간다.
// 이 장의 한마디: 1장의 계단은 늘 같은 높이였다. 여기 계단은 칸마다 같은 만큼씩 달라진다.
// 원칙은 1장과 같다: 먼저 겪고, 이름과 식은 다 끝난 뒤에 붙인다.
(() => {
  // 돌다리 한 줄: 위(해도 y가 큰 쪽)에서부터 아치를 늘어놓는다. n: 꼭대기에서 1칸 옆이 몇 칸 낮은가
  const row = (x, ns, more) => { let y = 7.4; const arches = ns.map(a => { const h = Math.sqrt(4 / a); y -= 0.5; const c = y - h; y = c - h; return { c: +c.toFixed(2), h: +h.toFixed(3), a, top: 4 }; }); return Object.assign({ x, arches, good: ns.indexOf(Math.min(...ns)) }, more); };

  // 설명 그림: 구슬 줄(2, 5, 8개), 숫자 적힌 포탄 길, 그림판의 협곡 길
  const pic = (l, p) => Object.assign(l, { pic: p });
  const BEAD0 = '<svg viewBox="0 0 560 300" font-size="22" text-anchor="middle"><text x="55" y="58" fill="#3b2412">2개</text><circle cx="110" cy="50" r="13" fill="#1f6ea8"/><circle cx="144" cy="50" r="13" fill="#1f6ea8"/><text x="55" y="118" fill="#3b2412">5개</text><circle cx="110" cy="110" r="13" fill="#1f6ea8"/><circle cx="144" cy="110" r="13" fill="#1f6ea8"/><circle cx="178" cy="110" r="13" fill="#1f6ea8"/><circle cx="212" cy="110" r="13" fill="#1f6ea8"/><circle cx="246" cy="110" r="13" fill="#1f6ea8"/><text x="55" y="178" fill="#3b2412">8개</text><circle cx="110" cy="170" r="13" fill="#1f6ea8"/><circle cx="144" cy="170" r="13" fill="#1f6ea8"/><circle cx="178" cy="170" r="13" fill="#1f6ea8"/><circle cx="212" cy="170" r="13" fill="#1f6ea8"/><circle cx="246" cy="170" r="13" fill="#1f6ea8"/><circle cx="280" cy="170" r="13" fill="#1f6ea8"/><circle cx="314" cy="170" r="13" fill="#1f6ea8"/><circle cx="348" cy="170" r="13" fill="#1f6ea8"/><text x="55" y="238" fill="#3b2412">?</text></svg>';
  const BEAD1 = '<svg viewBox="0 0 560 300" font-size="22" text-anchor="middle"><text x="55" y="58" fill="#3b2412">2개</text><circle cx="110" cy="50" r="13" fill="#1f6ea8"/><circle cx="144" cy="50" r="13" fill="#1f6ea8"/><text x="55" y="118" fill="#3b2412">5개</text><circle cx="110" cy="110" r="13" fill="#1f6ea8"/><circle cx="144" cy="110" r="13" fill="#1f6ea8"/><circle cx="178" cy="110" r="13" fill="#d4600b"/><circle cx="212" cy="110" r="13" fill="#d4600b"/><circle cx="246" cy="110" r="13" fill="#d4600b"/><text x="300" y="118" fill="#d4600b">3개 더</text><text x="55" y="178" fill="#3b2412">8개</text><circle cx="110" cy="170" r="13" fill="#1f6ea8"/><circle cx="144" cy="170" r="13" fill="#1f6ea8"/><circle cx="178" cy="170" r="13" fill="#1f6ea8"/><circle cx="212" cy="170" r="13" fill="#1f6ea8"/><circle cx="246" cy="170" r="13" fill="#1f6ea8"/><circle cx="280" cy="170" r="13" fill="#d4600b"/><circle cx="314" cy="170" r="13" fill="#d4600b"/><circle cx="348" cy="170" r="13" fill="#d4600b"/><text x="402" y="178" fill="#d4600b">3개 더</text><text x="55" y="238" fill="#3b2412">?</text></svg>';
  const BEAD2 = '<svg viewBox="0 0 560 300" font-size="22" text-anchor="middle"><text x="55" y="58" fill="#3b2412">2개</text><circle cx="110" cy="50" r="13" fill="#1f6ea8"/><circle cx="144" cy="50" r="13" fill="#1f6ea8"/><text x="55" y="118" fill="#3b2412">5개</text><circle cx="110" cy="110" r="13" fill="#1f6ea8"/><circle cx="144" cy="110" r="13" fill="#1f6ea8"/><circle cx="178" cy="110" r="13" fill="#d4600b"/><circle cx="212" cy="110" r="13" fill="#d4600b"/><circle cx="246" cy="110" r="13" fill="#d4600b"/><text x="300" y="118" fill="#d4600b">3개 더</text><text x="55" y="178" fill="#3b2412">8개</text><circle cx="110" cy="170" r="13" fill="#1f6ea8"/><circle cx="144" cy="170" r="13" fill="#1f6ea8"/><circle cx="178" cy="170" r="13" fill="#1f6ea8"/><circle cx="212" cy="170" r="13" fill="#1f6ea8"/><circle cx="246" cy="170" r="13" fill="#1f6ea8"/><circle cx="280" cy="170" r="13" fill="#d4600b"/><circle cx="314" cy="170" r="13" fill="#d4600b"/><circle cx="348" cy="170" r="13" fill="#d4600b"/><text x="402" y="178" fill="#d4600b">3개 더</text><text x="55" y="238" fill="#3b2412">11개</text><circle cx="110" cy="230" r="13" fill="#1f6ea8"/><circle cx="144" cy="230" r="13" fill="#1f6ea8"/><circle cx="178" cy="230" r="13" fill="#1f6ea8"/><circle cx="212" cy="230" r="13" fill="#1f6ea8"/><circle cx="246" cy="230" r="13" fill="#1f6ea8"/><circle cx="280" cy="230" r="13" fill="#1f6ea8"/><circle cx="314" cy="230" r="13" fill="#1f6ea8"/><circle cx="348" cy="230" r="13" fill="#1f6ea8"/><circle cx="382" cy="230" r="13" fill="#d4600b"/><circle cx="416" cy="230" r="13" fill="#d4600b"/><circle cx="450" cy="230" r="13" fill="#d4600b"/><text x="330" y="280" fill="#d4600b">여기도 3개 더</text></svg>';
  const PEG = '<svg viewBox="0 0 560 300" font-size="19" text-anchor="middle"><path d="M60 250H500" stroke="#1f6ea8" stroke-width="4"/><path d="M210 250L214 231L217 212L221 194L224 178L228 163L231 148L235 135L238 122L242 111L245 100L249 91L252 82L256 75L259 68L263 63L266 58L270 55L273 52L277 51L280 50L284 51L287 52L291 55L294 58L298 63L301 68L305 75L308 82L312 91L315 100L319 111L322 122L326 135L329 148L333 163L336 178L340 194L343 212L347 231L350 250" fill="none" stroke="#3b2412" stroke-width="3" stroke-dasharray="6 7"/><path d="M181 250L186 231L191 212L196 195L201 178L206 163L211 148L216 135L221 122L226 111L231 100L235 91L240 82L245 75L250 68L255 63L260 58L265 55L270 52L275 51L280 50L285 51L290 52L295 55L300 58L305 63L310 68L315 75L320 82L325 91L329 100L334 111L339 122L344 135L349 148L354 163L359 178L364 195L369 212L374 231L379 250" fill="none" stroke="#0d7a63" stroke-width="6"/><path d="M140 206V264M420 206V264" stroke="#a01c1c" stroke-width="10"/><path d="M280 262V274M140 274H420M280 274" stroke="#d4600b" stroke-width="3" fill="none"/><text x="210" y="294" fill="#d4600b">2칸</text><text x="350" y="294" fill="#d4600b">2칸</text><text x="112" y="200" fill="#a01c1c">말뚝</text><text x="448" y="200" fill="#a01c1c">말뚝</text><text x="396" y="112" fill="#0d7a63" text-anchor="start">2칸 낮은 아치</text><path d="M390 108L326 112" stroke="#0d7a63" stroke-width="2"/><text x="164" y="112" fill="#3b2412" text-anchor="end">4칸 낮은 아치</text><path d="M170 108L240 112" stroke="#3b2412" stroke-width="2"/></svg>';
  const HILL0 = '<svg viewBox="0 0 560 300" font-size="20" text-anchor="middle"><path d="M60 250H500" stroke="#3b2412" stroke-width="2"/><path d="M90 250L100 231L109 212L119 195L128 178L138 163L147 148L157 135L166 122L176 111L185 100L195 90L204 82L214 75L223 68L233 63L242 58L252 55L261 52L271 51L280 50L290 51L299 52L309 55L318 58L328 63L337 68L347 75L356 82L366 90L375 100L385 111L394 122L404 134L413 148L423 163L432 178L442 195L451 212L461 231L470 250" fill="none" stroke="#0d7a63" stroke-width="5"/><circle cx="90" cy="250" r="8" fill="#3b2412"/><text x="90" y="280" fill="#3b2412">0칸</text><circle cx="185" cy="100" r="8" fill="#3b2412"/><text x="185" y="280" fill="#3b2412">1칸</text><text x="141" y="108" fill="#3b2412">높이 3</text><circle cx="280" cy="50" r="8" fill="#3b2412"/><text x="280" y="280" fill="#3b2412">2칸</text><text x="280" y="36" fill="#3b2412">높이 4</text><circle cx="375" cy="100" r="8" fill="#3b2412"/><text x="375" y="280" fill="#3b2412">3칸</text><text x="421" y="108" fill="#3b2412">높이 3</text><circle cx="470" cy="250" r="8" fill="#3b2412"/><text x="470" y="280" fill="#3b2412">4칸</text></svg>';
  const HILL1 = '<svg viewBox="0 0 560 300" font-size="20" text-anchor="middle"><path d="M60 250H500" stroke="#3b2412" stroke-width="2"/><path d="M90 250L100 231L109 212L119 195L128 178L138 163L147 148L157 135L166 122L176 111L185 100L195 90L204 82L214 75L223 68L233 63L242 58L252 55L261 52L271 51L280 50L290 51L299 52L309 55L318 58L328 63L337 68L347 75L356 82L366 90L375 100L385 111L394 122L404 134L413 148L423 163L432 178L442 195L451 212L461 231L470 250" fill="none" stroke="#0d7a63" stroke-width="5"/><path d="M185 100H375" stroke="#1f6ea8" stroke-width="3" stroke-dasharray="8 7"/><circle cx="90" cy="250" r="8" fill="#3b2412"/><text x="90" y="280" fill="#3b2412">0칸</text><circle cx="185" cy="100" r="8" fill="#1f6ea8"/><text x="185" y="280" fill="#3b2412">1칸</text><text x="141" y="108" fill="#1f6ea8">높이 3</text><circle cx="280" cy="50" r="8" fill="#3b2412"/><text x="280" y="280" fill="#3b2412">2칸</text><text x="280" y="36" fill="#3b2412">높이 4</text><circle cx="375" cy="100" r="8" fill="#1f6ea8"/><text x="375" y="280" fill="#3b2412">3칸</text><text x="421" y="108" fill="#1f6ea8">높이 3</text><circle cx="470" cy="250" r="8" fill="#3b2412"/><text x="470" y="280" fill="#3b2412">4칸</text></svg>';
  const HILL2 = '<svg viewBox="0 0 560 300" font-size="20" text-anchor="middle"><path d="M60 250H500" stroke="#3b2412" stroke-width="2"/><path d="M90 250L100 231L109 212L119 195L128 178L138 163L147 148L157 135L166 122L176 111L185 100L195 90L204 82L214 75L223 68L233 63L242 58L252 55L261 52L271 51L280 50L290 51L299 52L309 55L318 58L328 63L337 68L347 75L356 82L366 90L375 100L385 111L394 122L404 134L413 148L423 163L432 178L442 195L451 212L461 231L470 250" fill="none" stroke="#0d7a63" stroke-width="5"/><path d="M185 100H375" stroke="#1f6ea8" stroke-width="3" stroke-dasharray="8 7"/><path d="M280 50V250" stroke="#d4600b" stroke-width="3" stroke-dasharray="8 7"/><circle cx="90" cy="250" r="8" fill="#3b2412"/><text x="90" y="280" fill="#3b2412">0칸</text><circle cx="185" cy="100" r="8" fill="#1f6ea8"/><text x="185" y="280" fill="#3b2412">1칸</text><text x="141" y="108" fill="#1f6ea8">높이 3</text><circle cx="280" cy="50" r="8" fill="#d4600b"/><text x="280" y="280" fill="#3b2412">2칸</text><text x="280" y="36" fill="#3b2412">높이 4</text><circle cx="375" cy="100" r="8" fill="#1f6ea8"/><text x="375" y="280" fill="#3b2412">3칸</text><text x="421" y="108" fill="#1f6ea8">높이 3</text><circle cx="470" cy="250" r="8" fill="#3b2412"/><text x="470" y="280" fill="#3b2412">4칸</text></svg>';
  const HILL3 = '<svg viewBox="0 0 560 300" font-size="20" text-anchor="middle"><path d="M60 250H500" stroke="#3b2412" stroke-width="2"/><path d="M90 250L100 231L109 212L119 195L128 178L138 163L147 148L157 135L166 122L176 111L185 100L195 90L204 82L214 75L223 68L233 63L242 58L252 55L261 52L271 51L280 50L290 51L299 52L309 55L318 58L328 63L337 68L347 75L356 82L366 90L375 100L385 111L394 122L404 134L413 148L423 163L432 178L442 195L451 212L461 231L470 250" fill="none" stroke="#0d7a63" stroke-width="5"/><path d="M185 100H375" stroke="#1f6ea8" stroke-width="3" stroke-dasharray="8 7"/><path d="M280 50V250" stroke="#d4600b" stroke-width="3" stroke-dasharray="8 7"/><path d="M280 50H375" stroke="#d4600b" stroke-width="3"/><path d="M375 50V100" stroke="#d4600b" stroke-width="7"/><text x="441" y="62" fill="#d4600b">1칸 낮다</text><circle cx="90" cy="250" r="8" fill="#3b2412"/><text x="90" y="280" fill="#3b2412">0칸</text><circle cx="185" cy="100" r="8" fill="#1f6ea8"/><text x="185" y="280" fill="#3b2412">1칸</text><text x="141" y="108" fill="#1f6ea8">높이 3</text><circle cx="280" cy="50" r="8" fill="#d4600b"/><text x="280" y="280" fill="#3b2412">2칸</text><text x="280" y="36" fill="#3b2412">높이 4</text><circle cx="375" cy="100" r="8" fill="#1f6ea8"/><text x="375" y="280" fill="#3b2412">3칸</text><text x="421" y="108" fill="#1f6ea8">높이 3</text><circle cx="470" cy="250" r="8" fill="#3b2412"/><text x="470" y="280" fill="#3b2412">4칸</text></svg>';
  const ARC0 = '<svg viewBox="0 0 560 300" font-size="20" text-anchor="middle"><path d="M30 240H535" stroke="#3b2412" stroke-width="2"/><path d="M55 240L78 206L100 175L123 148L145 124L168 105L190 88L213 76L235 67L258 61L280 59L303 61L325 67L348 76L370 88L393 105L415 124L438 148L460 175L483 206L505 240" fill="none" stroke="#3b2412" stroke-width="4" stroke-dasharray="4 8"/><path d="M55 234V246" stroke="#3b2412" stroke-width="2"/><path d="M100 234V246" stroke="#3b2412" stroke-width="2"/><path d="M145 234V246" stroke="#3b2412" stroke-width="2"/><path d="M190 234V246" stroke="#3b2412" stroke-width="2"/><path d="M235 234V246" stroke="#3b2412" stroke-width="2"/><path d="M280 234V246" stroke="#3b2412" stroke-width="2"/><path d="M325 234V246" stroke="#3b2412" stroke-width="2"/><path d="M370 234V246" stroke="#3b2412" stroke-width="2"/><path d="M415 234V246" stroke="#3b2412" stroke-width="2"/><path d="M460 234V246" stroke="#3b2412" stroke-width="2"/><path d="M505 234V246" stroke="#3b2412" stroke-width="2"/></svg>';
  const ARC1 = '<svg viewBox="0 0 560 300" font-size="20" text-anchor="middle"><path d="M30 240H535" stroke="#3b2412" stroke-width="2"/><path d="M55 240L78 206L100 175L123 148L145 124L168 105L190 88L213 76L235 67L258 61L280 59L303 61L325 67L348 76L370 88L393 105L415 124L438 148L460 175L483 206L505 240" fill="none" stroke="#3b2412" stroke-width="4" stroke-dasharray="4 8"/><path d="M55 234V246" stroke="#3b2412" stroke-width="2"/><path d="M100 234V246" stroke="#3b2412" stroke-width="2"/><text x="100" y="266" fill="#3b2412" font-size="18">1</text><path d="M145 234V246" stroke="#3b2412" stroke-width="2"/><text x="145" y="266" fill="#3b2412" font-size="18">2</text><path d="M190 234V246" stroke="#3b2412" stroke-width="2"/><text x="190" y="266" fill="#3b2412" font-size="18">3</text><path d="M235 234V246" stroke="#3b2412" stroke-width="2"/><text x="235" y="266" fill="#3b2412" font-size="18">4</text><path d="M280 234V246" stroke="#3b2412" stroke-width="2"/><text x="280" y="266" fill="#3b2412" font-size="18">5</text><path d="M325 234V246" stroke="#3b2412" stroke-width="2"/><path d="M370 234V246" stroke="#3b2412" stroke-width="2"/><path d="M415 234V246" stroke="#3b2412" stroke-width="2"/><path d="M460 234V246" stroke="#3b2412" stroke-width="2"/><path d="M505 234V246" stroke="#3b2412" stroke-width="2"/><path d="M280 59.400000000000006V240" stroke="#3b2412" stroke-width="2" stroke-dasharray="8 7"/><circle cx="280" cy="59.400000000000006" r="9" fill="#3b2412"/><text x="280" y="41.400000000000006" fill="#3b2412">꼭대기</text></svg>';
  const ARC2 = '<svg viewBox="0 0 560 300" font-size="20" text-anchor="middle"><path d="M30 240H535" stroke="#3b2412" stroke-width="2"/><path d="M55 240L66 222L78 206L89 190L100 175L111 161L123 148L134 136L145 124L156 114L168 105L179 96L190 88L201 82L213 76L224 71L235 67L246 63L258 61L269 60L280 59" fill="none" stroke="#0d7a63" stroke-width="6"/><path d="M280 59L291 60L303 61L314 63L325 67L336 71L348 76L359 82L370 88L381 96L393 105L404 114L415 124L426 136L438 148L449 161L460 175L471 190L483 206L494 222L505 240" fill="none" stroke="#d4600b" stroke-width="6"/><path d="M55 234V246" stroke="#3b2412" stroke-width="2"/><path d="M100 234V246" stroke="#3b2412" stroke-width="2"/><text x="100" y="266" fill="#3b2412" font-size="18">1</text><path d="M145 234V246" stroke="#3b2412" stroke-width="2"/><text x="145" y="266" fill="#3b2412" font-size="18">2</text><path d="M190 234V246" stroke="#3b2412" stroke-width="2"/><text x="190" y="266" fill="#3b2412" font-size="18">3</text><path d="M235 234V246" stroke="#3b2412" stroke-width="2"/><text x="235" y="266" fill="#3b2412" font-size="18">4</text><path d="M280 234V246" stroke="#3b2412" stroke-width="2"/><text x="280" y="266" fill="#3b2412" font-size="18">5</text><path d="M325 234V246" stroke="#3b2412" stroke-width="2"/><text x="325" y="266" fill="#3b2412" font-size="18">6</text><path d="M370 234V246" stroke="#3b2412" stroke-width="2"/><text x="370" y="266" fill="#3b2412" font-size="18">7</text><path d="M415 234V246" stroke="#3b2412" stroke-width="2"/><text x="415" y="266" fill="#3b2412" font-size="18">8</text><path d="M460 234V246" stroke="#3b2412" stroke-width="2"/><text x="460" y="266" fill="#3b2412" font-size="18">9</text><path d="M505 234V246" stroke="#3b2412" stroke-width="2"/><text x="505" y="266" fill="#3b2412" font-size="18">10</text><path d="M280 59.400000000000006V240" stroke="#3b2412" stroke-width="2" stroke-dasharray="8 7"/><circle cx="280" cy="59.400000000000006" r="9" fill="#3b2412"/><text x="280" y="41.400000000000006" fill="#3b2412">꼭대기</text><text x="167.5" y="292" fill="#0d7a63">앞으로 5칸</text><text x="392.5" y="292" fill="#d4600b">또 5칸</text></svg>';
  const DROP8 = '<svg viewBox="0 0 280 260" text-anchor="middle" style="font-size:18px"><path d="M27.6 158H260" stroke="#3b2412" stroke-width="3" opacity=".7"/><path d="M40 74L46 66L52 59L59 53L65 47L71 43L77 39L83 36L90 34L96 32L102 32L108 32L114 34L121 36L127 39L133 43L139 47L145 53L152 59L158 66L164 74L170 83L176 92L183 103L189 114L195 127L201 140L207 153L214 168L220 184L226 200" fill="none" stroke="#0d7a63" stroke-width="4"/><path d="M102 32H226" stroke="#d4600b" stroke-width="2" stroke-dasharray="6 5"/><path d="M164 32V74" stroke="#1f6ea8" stroke-width="5"/><path d="M226 32V200" stroke="#d4600b" stroke-width="5"/><circle cx="102" cy="32" r="7" fill="#3b2412"/><circle cx="164" cy="74" r="7" fill="#3b2412"/><circle cx="226" cy="200" r="7" fill="#3b2412"/><text x="102" y="20">꼭대기 6</text><text x="134" y="94">2칸</text><text x="250" y="95">8칸</text><text x="222" y="224">동굴 −2</text><text x="26" y="164">0</text></svg>';

  Object.assign(MISSIONS, {
    // ---------- 점점 커지는 계단 ----------
    m5: {
      step: '항해 1 / 4', title: '점점 가팔라지는 물길', start: [-1.9, -3.7], heading: 0, storm: 0.3, sky: 'day', wind: [0, 0],
      limit: 9.5, travel: 1, fuel: 17, people: 0, len: 11.6, orderText: '계단 1칸, 3칸, 5칸',
      curve: { q: { a: 1, p: 0, k: -4 }, x: 0, n: 3, show: 3, from: 1, rough: true },
      route: [{ x: 0, y: -4, r: 0.4, name: '물길 입구 (0, −4)', beacon: true, cpName: '물길 입구', hint: '먼저 <b>물길 입구 (0, −4)</b>로', say: { who: 'dot', text: '물길에 탔다! 계단이 점점 커진다!' } },
        { x: 1, y: -3, name: '(1, −3)', beacon: true, cpName: '첫 계단' }, { x: 2, y: 0, name: '(2, 0)', beacon: true, cpName: '둘째 계단' }, { x: 3, y: 5, name: '물길 끝 (3, 5)', beacon: true }],
      marks: [{ kind: 'crag', x: 0.7, y: -0.6, r: 0.36, h: 1.3 }, { kind: 'crag', x: 1.15, y: 1.7, r: 0.34, h: 1.0 }, { kind: 'crag', x: 2.7, y: -2.3, r: 0.36, h: 0.9 }, { kind: 'crag', x: 3.75, y: 1.6, r: 0.38, h: 1.4 }, { kind: 'crag', x: 4.6, y: 4.6, r: 0.4, h: 1.1 }],
      events: [{ x: 2.2, text: '이번 계단은 <b>5칸</b>. 물길이 더 이어진다면 그다음 계단은?', opts: ['위로 6칸', '위로 7칸', '위로 8칸'], ok: 1,
        tease: '계단은 한 번에 1칸이 아니라 1, 3, 5로 커졌다. 몇 칸씩 커졌는지 세고, 5에 그만큼 더해라!', reveal: '2칸씩 커졌으니 5 + 2 = 7칸이다!', after: { who: 'seojin', text: '7칸? 그건 거의 벽이잖아! 꽉 잡아라!' } },
        { x: 2.62, kick: -0.25, say: { who: 'seojin', text: '물살이 옆구리를 친다! 다시 길로!' } }],
      rival: { from: [-3.5, 2.5], to: [2, 7.4], name: '까마귀호' },
      brief: [G('편지 뒷면 지도입니다. 물길이 곧지 않습니다.'), J('곧게 달리면 저 바위에 박는다.'), D('물길 계단이 이상하다! 자꾸 커진다!'), J('다음 계단을 미리 불러 줘. 그래야 제때 꺾는다.')],
      recall: { when: '3년 전 · 등대 꼭대기', fig: 'drop', lines: [
        T('등대 꼭대기에서 돌을 떨어뜨린다. 한 박자마다 몇 칸 가는지 세어 봐라.', 0), K('첫 박자에 1칸 떨어졌어요.', 1),
        K('다음 박자에는 3칸이에요! 어, 돌이 점점 빨라져요.', 2), T('이럴 때는 <b>얼마나 더 커졌는지</b>를 본단다. 1칸에서 3칸, 2칸 커졌지.', 2),
        pic(T('구슬로 연습해 보자. 첫 줄 2개, 둘째 줄 5개, 셋째 줄 8개다. 몇 개씩 늘었느냐?'), BEAD0), pic(K('2에서 5는 3개, 5에서 8도 3개. 3개씩 똑같이 늘었어요!'), BEAD1),
        pic(T('그러면 다음 줄도 미리 안다. 8에 3을 더하면 되니 11개다.'), BEAD2), pic(K('늘어나는 만큼이 똑같으면, 다음 수를 미리 알 수 있네요!'), BEAD2)], sum: '몇씩 커지는지 먼저 본다. 똑같이 커지면 그만큼 더하면 된다!' },
      control: { tell: '첫째 1칸, 둘째 3칸. 3 − 1 = 2, 2칸 커졌다.<br>매번 똑같이 커지니까 이번에도 2칸 커진다.<br>3 + 2 = <b>5칸</b>이다.', type: 'growth', from: [0, -4], steps: [1, 3], init: 3,
        mission: '물길의 계단이 <b>1칸, 3칸</b>으로 커졌다. 이 물길은 <b>매번 같은 만큼씩</b> 커진다. <b>셋째 계단</b>은 몇 칸일까?', prompt: '1칸에서 3칸이 됐다. 몇 칸 커졌나? 그만큼 한 번 더 키워라!', good: '맞다! 1, 3, 5. 계단이 자꾸 높아져서 길이 휘었다. 배는 저 <b>파란 줄</b>을 따라간다!',
        // steps(위)는 계단 높이 숫자다. 도트의 차근차근 글은 이름이 겹치지 않게 asks에 둔다
        asks: [{ mission: '물길의 계단이 <b>1칸, 3칸</b>으로 커졌다. 이 물길은 <b>매번 같은 만큼씩</b> 커진다. <b>셋째 계단</b>은 몇 칸일까?', steps: ['계단 높이를 차례로 읽자. 첫째는 1칸, 둘째는 3칸!', '얼마나 커졌나? 3에서 1을 빼면 2. 2칸 커졌다!', '이 물길은 매번 똑같이 커진다. 그러니까 이번에도 2칸 커진다!', '둘째 계단이 3칸이었다. 거기서 2칸 더 크면 몇 칸이냐?'] }] },
      order: [G('1칸, 3칸, 5칸. 계단이 2칸씩 높아집니다. 갈수록 가파른 길이에요.'), J('그럼 갈수록 더 세게 꺾는다. 가자!')],
      pilotMission: '바다에 깔린 <b>휘어진 빛 길</b>을 따라가라. 계단이 커질 때마다 뱃머리를 더 세워라.',
      run: [{ t: 0.1, who: 'seojin', text: '물길 입구로 들어간다. 돛 활짝! <kbd data-key="up"></kbd>' }, { left: 2, who: 'dot', text: '밀물이 온다! 서둘러!' }],
      arrive: [J('올라왔다! 마지막엔 거의 똑바로 위로 달렸어!'), D('1칸! 3칸! 5칸! 규칙대로였다!'), N('어부', '여기요! 살려 주세요! 쇠사슬에 갇혔어요!')],
      after: '계단이 늘 같으면 길이 곧다. 1칸, 3칸, 5칸으로 자꾸 높아지면 길이 위로 휜다!',
      fail: { time: D('늦었다! 물이 찼다! 다시!'), fuel: D('돛이 찢어졌다! 물길에서 너무 벗어났다!'), reef: D('바위에 걸렸다! 다시!') },
    },

    // ---------- 꼭대기 양쪽은 거울 ----------
    m6: {
      step: '항해 2 / 4', title: '바위 너머로 쏘기', start: [1.2, 5], heading: 180, storm: 0.25, sky: 'gold', wind: [0, 0],
      limit: 10, travel: 1, fuel: 15, people: 5, water: true, waterName: '밀물<br>높이',
      tool: { name: '조약돌', text: '돌멩이가 난 길을 떠올린다', el: '#compass' },
      route: [{ x: -2, y: 5, r: 0.55, name: '바위 뒤 (−2, 5)', beacon: true, cpName: '바위 뒤', say: { who: 'gyeol', text: '포 쏠 자리는 (−5, 2)입니다!' } }, { x: -5, y: 2, name: '포 자리 (−5, 2)', beacon: true }],
      marks: [{ kind: 'crag', x: -3, y: 2, r: 0.5, h: 2.6 }, { kind: 'chain', x: 1, y: 2 }, { kind: 'ship', x: 2.3, y: 2.7, yaw: 2.4, name: '갇힌 어부들', color: '#9fd8ff' }, { kind: 'crag', x: 0, y: 7, r: 0.4, h: 1 }],
      gunMarks: [{ kind: 'crag', x: -3, y: 2, r: 0.5, h: 2.6 }, { kind: 'chain', x: 1, y: 2 }, { kind: 'chain', x: 3, y: 2 }, { kind: 'ship', x: 4.3, y: 2.6, yaw: 2.4, name: '갇힌 어부들', color: '#9fd8ff' }],
      drift: [{ t: 0.4, ahead: 2.1, side: 0.18, text: '앞에 떠내려온 배다! <b>왼쪽으로 (←)</b> 피해라!' }],
      brief: [N('어부', '바위 뒤예요! 쇠사슬 두 줄에 막혀 못 나가요!'), D('물이 차면 어부들이 잠긴다! 다섯 명!'), J('바위가 앞을 막았다. 곧게 쏘면 바위에 맞는다.'), G('그럼… 바위 위로 넘겨 쏘겠습니다. 포 자리로 가 주세요.')],
      recall: { when: '3년 전 · 물 빠진 모래밭', fig: 'toss', lines: [
        pic(T('돌을 던졌더니 젖은 모래벽에 지나간 자국이 남았다. 어떻게 생겼느냐?'), ARC0), pic(K('산처럼 올라갔다가 내려왔어요!'), ARC0),
        pic(T('제일 높은 곳이 꼭대기다. 꼭대기는 몇 칸 앞이냐?'), ARC1), pic(K('5칸 앞이요. 그리고 꼭대기에서 또 5칸 가서 떨어졌어요!'), ARC2),
        pic(T('올라간 길과 내려온 길이 거울에 비친 것처럼 똑같기 때문이란다.'), ARC2), pic(K('그럼 끝까지 안 봐도, 꼭대기만 보면 떨어질 곳을 알겠네요!'), ARC2),
        pic(T('그렇지! 꼭대기까지 7칸이면 7 + 7, 14칸 앞에 떨어진다.'), ARC2)], sum: '꼭대기까지 간 만큼 한 번 더 가면 떨어진다. 딱 두 배!' }, recallLater: true,
      control: { type: 'none' }, order: [J('포 쏠 자리로 간다. (−5, 2)!')],
      pilotMission: '바위를 돌아 <b>포 자리 (−5, 2)</b>로 가라.',
      run: [{ t: 0.1, who: 'seojin', text: '돛 활짝! <kbd data-key="up"></kbd>' }, { at: 0.75, who: 'seojin', text: '배를 옆으로 돌린다. 대포 준비!' }],
      endLook: [4.3, 2.6], gunTalk: [J('포 자리다. 그런데 바위에 가려서 어디 떨어질지 안 보여.'), G('한 발만 먼저 쏴 봅시다. 포탄 길을 읽겠습니다.')],
      gun: { at: [-5, 2], name: '쇠사슬', rock: { d: 2, r: 0.5, h: 2.6 }, tscale: 0.35, mission: '포탄은 올라갔다가 내려온다. 포탄 길의 <b>꼭대기를 몇 칸 앞에 둘지</b> 정해서 바위 너머 쇠사슬을 끊어라.',
        rounds: [
          { test: 2, say: J('시험 사격! 쏜다!'), ask: { text: '노란 점은 배에서 <b>1칸, 2칸, 3칸</b> 앞이다. 제일 높은 점은 가운데! 그다음은 물보라에 가렸다. 포탄은 <b>몇 칸 앞</b>에 떨어졌을까?', opts: ['3칸 앞', '4칸 앞', '6칸 앞'], ok: 1, tease: '제일 높은 점은 배에서 2칸 앞이다. 그 양쪽 점은 높이가 똑같다! 올라가며 앞으로 2칸 갔으니, 내려오며 몇 칸 더 갈까?', reveal: '꼭대기까지 앞으로 2칸, 꼭대기에서 또 앞으로 2칸. 4칸 앞이다!' }, after: G('4칸 앞입니다! 꼭대기 양쪽이 거울처럼 똑같습니다.') },
          { D: 6, p0: 1, show: 'half', say: D('첫 쇠사슬은 6칸 앞! 내려오는 길은 안개에 가렸다!'), tip: '쇠사슬까지 6칸! 꼭대기는 딱 한가운데에. ◀ ▶ 로 옮기고 쏴요!', hit: '끊었다! 꼭대기까지 3칸, 거기서 또 3칸. 6칸이다!' },
          { D: 8, p0: 2, show: 'flag', say: D('둘째 쇠사슬은 8칸 앞! 이번엔 꼭대기 깃대만 보인다!'), tip: '이번엔 8칸! 꼭대기는 이번에도 절반. 몇 칸일까요? ◀ ▶', hit: '또 끊었다! 꼭대기까지 4칸, 거기서 또 4칸. 8칸이다!' }] },
      arrive: [N('어부', '사슬이 끊어졌다! 나갈 수 있어!'), D('다섯 명! 다 나왔다! 다 나왔다!'), N('어부', '고맙습니다! 돌다리 바다는 조심하세요. 아치마다 넓이가 달라요!')],
      after: '꼭대기 양쪽은 거울처럼 똑같다. 그래서 꼭대기까지 간 만큼 또 가면 떨어진다!',
      fail: { time: D('늦었다! 물이 찼다! 다시!'), fuel: D('돛이 찢어졌다! 너무 돌았다!'), reef: D('바위에 걸렸다! 다시!') },
    },

    // ---------- 벌어진 정도 ----------
    m7: {
      step: '항해 3 / 4', title: '거인의 돌다리', start: [-5.7, 1.6], heading: 0, storm: 0.35, sky: 'gold', wind: [0, 0],
      limit: 13, travel: 1, fuel: 26, people: 0, water: true, waterName: '밀물<br>높이', len: 14.8, ideal: [[-2.5, 1.57], [1.4, 2.68], [5.3, -0.93]],
      noLight: true, tool: { name: '손거울', text: '꼭대기 양쪽이 똑같이 보인다', el: '#compass' },
      route: [{ x: 7.5, y: -0.9, name: '돌다리 바다 끝', beacon: true }],
      marks: [],
      gates: [
        row(-2.5, [2, 1, 4], { label: true, say: { who: 'dot', text: '첫 돌다리다! 아치가 셋! 어디로 가나!' }, ask: { text: '셋 다 꼭대기 높이는 같다. 주황 숫자를 봐라. 배가 지나갈 <b>가장 넓은 아치</b>는?', opts: ['1칸 옆에서 2칸 낮다', '1칸 옆에서 1칸 낮다', '1칸 옆에서 4칸 낮다'], ok: 1, tease: '숫자가 크면 넓은 게 아니다. 숫자가 크면 뚝 떨어져서 금방 물에 닿는다. 그럼 좁다!', reveal: '1칸 옆에서 1칸만 낮아지는 아치가 제일 넓다! 천천히 내려오니까 멀리 벌어진다!' }, after: { who: 'seojin', text: '조금만 낮아지는 쪽! 초록 아치로 간다!' }, pass: '빠져나왔다! 돌이 떨어진다!' }),
        row(1.4, [3, 2, 4], { label: true, tip: '이번엔 네가 고른다! 1칸 옆에서 <b>제일 조금 낮아지는</b> 아치는?', say: { who: 'dot', text: '둘째 돌다리! 숫자가 다르다! 1칸 옆을 비교해라!' }, pass: '둘째도 통과! 돛대 끝이 긁혔다!' }),
        row(5.3, [4, 2, 1], { label: false, tip: '안개다! <b>주황 점</b> 하나가 1칸이다. 점이 <b>제일 적은</b> 아치가 넓다!', say: { who: 'gyeol', text: '안개에 가렸습니다. 1칸 옆 주황 점만 보고 골라 보세요!' }, pass: '셋 다 지났다! 넓은 아치만 골랐다!' })],
      brief: [G('거인의 돌다리입니다. 줄줄이 세 개.'), D('아치가 좁으면 배가 낀다! 콱 낀다!'), J('멀리서 넓은 아치를 알아볼 방법 없어?'), G('아치의 숫자를 바꿔 보면 알 수 있을 겁니다. 해 봅시다.')],
      recall: { when: '3년 전 · 갑판의 밧줄', fig: 'rope', lines: [
        T('활처럼 휜 줄이다. 꼭대기에서 옆으로 1칸 가면 아래로 몇 칸 내려오느냐?', 0), K('4칸이나 내려와요! 뚝 떨어져서 좁아요.', 0),
        T('이 줄은 옆으로 1칸 갈 때 2칸만 내려온다. 아까보다 어떠냐?', 1), K('더 넓어졌어요! 어, 숫자가 크면 넓은 줄 알았는데 거꾸로네요?', 1),
        T('조금씩 내려오면 바닥까지 오래 걸리지. 그동안 옆으로 멀리 간단다.', 1), K('천천히 내려오는 미끄럼틀이 더 길게 뻗는 거랑 같네요!', 1)], sum: '1칸 옆에서 조금만 낮아지면 넓고, 많이 낮아지면 좁다!', words: [['1칸 옆', '꼭대기에서 옆으로 1칸 간 자리']] },
      control: { tell: '많이 낮아지면 금방 물에 닿아 좁다.<br>조금만 낮아지면 천천히 내려와 넓다.<br>1칸 옆이 <b>1칸</b>만 낮을 때, 아치가 양쪽 말뚝까지 벌어진다.', type: 'arch', init: 4, ans: 1, mission: '아치가 좁아서 배가 못 지나간다. <b>1칸 옆이 몇 칸 낮아야</b> 양쪽 말뚝까지 넓어질까? 숫자를 바꿔 봐라.', prompt: '지금은 1칸 옆이 4칸 낮다. −를 한 번 눌러서 아치가 어떻게 변하나 봐라!',
        steps: [['꼭대기에서 1칸 옆이 4칸 낮다. 뚝 떨어지니까 좁다!', 0], ['2칸으로 줄이면 천천히 내려온다. 그래서 더 넓어진다!', 1], { text: '말뚝은 가운데에서 옆으로 2칸씩 떨어져 있다. <b>1칸 옆이 2칸 낮은</b> 아치도 아직 말뚝에 못 닿는다!', pic: PEG }, ['−를 눌러 하나씩 줄여 봐라. 몇 칸 낮을 때 말뚝에 닿을까?', 1]] },
      order: [G('다리마다 1칸 옆을 보세요. 제일 조금 낮아지는 아치가 제일 넓습니다.'), D('1칸 옆이 1칸 낮으면 2칸 옆은 2칸 낮아야 하지 않냐? 그런데 벌써 물이다! 이상하다!'), G('저도 궁금해요. 까닭은 다리를 다 지나서 알아봅시다.'), J('좋아, 보고 고른다. 간다!')],
      pilotMission: '돌다리마다 <b>가장 넓은 아치</b>를 골라 한가운데로 지나가라. <kbd data-key="peek"></kbd> 로 다리를 다시 볼 수 있다.',
      run: [{ t: 0.05, who: 'seojin', text: '돛 활짝! <kbd data-key="up"></kbd>' }, { left: 3, who: 'dot', text: '물이 차오른다! 아치가 낮아진다!' }],
      arrive: [J('셋 다 지났다! 간 떨어질 뻔했네.'), N('로카 선장', '으하하! 나는 감으로 골랐다! 세 번 꼈지만!'), N('로카 선장', '이 앞은 못 간다! 보물은 내 거다!')],
      after: '1칸 옆에서 조금만 낮아지면 넓은 아치, 많이 낮아지면 좁은 아치다!',
      fail: { time: D('늦었다! 물이 차서 못 지나간다! 다시!'), fuel: D('돛이 찢어졌다! 너무 돌았다!'), reef: D('다시!') },
    },

    // ---------- 결투: 꼭대기를 읽고, 꼭대기를 정한다 ----------
    duel2: {
      step: '결투', title: '바위 뒤의 까마귀호', start: [-5, 2], heading: 90, storm: 0.3, sky: 'gold', wind: [0, 0], noPilot: true,
      limit: 7, travel: 0, fuel: 99, route: [{ x: 1, y: 2, name: '까마귀호' }], marks: [{ kind: 'crag', x: -3, y: 2, r: 0.5, h: 2.6 }],
      gunMarks: [{ kind: 'crag', x: -3, y: 2, r: 0.5, h: 2.6 }, { kind: 'crag', x: 0.5, y: 5.5, r: 0.5, h: 1.2 }], rival: { from: [1, 2], to: [1, 2], name: '까마귀호' },
      control: { type: 'none' },
      brief: [N('로카 선장', '바위 뒤에 숨었다! 네 대포는 곧게만 나가지?'), J('어쩌나. 우리 이제 넘겨 쏠 줄 아는데.'), G('로카도 넘겨 쏠 줄 압니다! 로카 포탄의 꼭대기도 읽어야 해요.'), D('겁낼 것 없다! 꼭대기까지 간 칸의 두 배! 거기 떨어진다!')],
      order: [G('쏠 때는 까마귀호까지 칸을 세고, 그 절반에 꼭대기를 둡니다.'), G('이제 로카가 쏠 때! 꼭대기까지 간 칸을 두 배 하면, 떨어질 자리입니다.'), G('그 자리가 우리 배면 피하고, 아니면 버팁니다.'), G('우리 배가 6칸 앞일 때, 꼭대기가 3칸이면? 3의 두 배는 6. 딱 우리 배니 피합니다!'), G('꼭대기가 2칸이면? 4칸에 떨어지니 그냥 버팁니다. 우리 자리는 바뀌니 매번 다시 보세요!'), J('돛만 맞힌다. 네 발이면 끝이다!')],
      gun: { at: [-5, 2], name: '까마귀호', foe: true, rock: { d: 2, r: 0.5, h: 2.6 }, tscale: 0.3, mission: '① 쏠 때: 까마귀호까지 칸을 세고, 그 <b>절반</b>에 꼭대기를 둔다.<br>② 로카가 쏠 때: <b>꼭대기까지 간 칸의 두 배</b>가 우리 배까지면 피한다.',
        rounds: [
          { D: 4, p0: 1, show: 'half', say: G('까마귀호는 4칸 앞. 바위를 넘겨 맞춥니다.'), tip: '까마귀호까지 4칸! 그 절반에 꼭대기를 두세요. ◀ ▶', hit: '명중! 꼭대기까지 2칸, 거기서 또 2칸. 4칸이다!' },
          { D: 6, p0: 2, show: 'flag', enemy: true, fast: true, say: N('로카 선장', '으악! 뒤로! 더 뒤로! 이제 내 차례다!'), hit: '명중! 꼭대기까지 3칸, 그 두 배인 6칸!' },
          { D: 8, p0: 2, show: 'flag', enemy: true, fast: true, say: N('로카 선장', '더 멀리! 여기까진 못 온다!'), hit: '명중! 꼭대기까지 4칸, 그 두 배인 8칸!' },
          { D: 6, p0: 1, show: 'flag', enemy: true, fast: true, drift: [6, 4, 8], say: N('로카 선장', '가만히 있으니 맞지! 왔다 갔다 하면 못 맞힌다!'), tip: '까마귀호가 움직인다! 쏘기 전에 지금 몇 칸인지 다시 세고, 그 절반! ◀ ▶', hit: '명중! 배가 움직여도, 거리의 절반만 알면 맞힌다!' }] },
      arrive: [N('로카 선장', '으악! 하늘에서 떨어졌다! 바위가 있는데!'), D('돛이 내려간다! 까마귀호 멈췄다!'), J('바위는 앞만 막지, 위는 못 막아!')],
      after: '떨어뜨릴 곳까지 칸을 세고, 그 절반에 꼭대기를 둔다. 그게 비결이다!', fail: {},
    },

    // ---------- 꼭대기 하나, 벌어진 정도 하나 ----------
    m8: {
      step: '항해 4 / 4', title: '소용돌이 협곡', start: [-1.45, -1.9], heading: 76, storm: 0.8, sky: 'storm', wind: [0, 0],
      limit: 11, travel: 1, fuel: 24, people: 0, water: true, waterName: '밀물<br>높이', len: 18.6, scene: 'cave',
      tool: { name: '놋쇠 컴퍼스', text: '1칸 옆이 얼마나 낮은지 잰다', el: '#compass' },
      curve: { q: { a: -2, p: 1, k: 6 }, x: 0, n: 3, from: 1, sharp: '꼭대기다! 돛을 반만, 오른쪽으로 크게!', free: '꺾었다! 돛 활짝! 쏟아져 내린다!' },
      reef: [[1, -3], [1, 3.5]],
      route: [{ x: 0, y: 4, r: 0.45, name: '협곡 입구 (0, 4)', beacon: true, cpName: '협곡 입구', hint: '먼저 <b>협곡 입구 (0, 4)</b>로', say: { who: 'dot', text: '입구다! 꼭대기까지 2칸 올라간다!' } }, { x: 1, y: 6, r: 0.4, name: '꼭대기 (1, 6)', beacon: true, cpName: '꼭대기', say: { who: 'gyeol', text: '꼭대기! 이제 똑같이 내려갑니다!' } }, { x: 2, y: 4, r: 0.4, name: '(2, 4)', beacon: true, cpName: '내리막' }, { x: 3, y: -2, name: '보물 동굴 (3, −2)' }],
      marks: [{ kind: 'island', x: 3.35, y: -2.65, r: 0.36, h: 0.5, map: [3, -2.6] }, { kind: 'crag', x: -1.9, y: 2.6, r: 0.42, h: 1.8 }, { kind: 'crag', x: -1.3, y: 5.6, r: 0.4, h: 1.5 }, { kind: 'crag', x: 0.1, y: 7.7, r: 0.38, h: 1.7 }, { kind: 'crag', x: 2.4, y: 7.5, r: 0.42, h: 1.9 }, { kind: 'crag', x: 3.6, y: 4.9, r: 0.4, h: 1.4 }, { kind: 'crag', x: 4.3, y: 1.6, r: 0.42, h: 1.7 }, { kind: 'whirl', x: 1.0, y: 4.6 }, { kind: 'whirl', x: 3.5, y: 6.4 }, { kind: 'whirl', x: -2.2, y: 4.3 }],
      events: [{ x: 2.35, kick: 0.3, say: { who: 'seojin', text: '옆 물살이 뱃머리를 당긴다! 다시 길로!' } }],
      brief: [G('마지막 물길입니다. 편지에 "꼭대기 높이는 6." 나머지는 물에 번졌어요.'), J('그럼 길을 어떻게 알아?'), G('금색 깃발이 셋 있습니다. 포탄 길처럼 휘어서, 깃발 셋을 모두 지나는 길을 찾으면 됩니다.')],
      recall: { when: '3년 전 · 모래밭의 마지막 수업', fig: 'toss', lines: [
        pic(T('이 휜 길을 봐라. 꼭대기 높이는 4다. 길을 알려면 두 가지를 더 찾아야 한다.'), HILL0),
        pic(T('첫째, 꼭대기는 옆으로 몇 칸 자리냐? 1칸 자리와 3칸 자리는 높이가 똑같이 3이다.'), HILL1),
        pic(K('높이가 같으면 거울에 비친 짝이에요. 꼭대기는 1과 3의 한가운데, 2칸 자리!'), HILL2),
        pic(T('잘했다. 둘째, 꼭대기에서 1칸 옆은 몇 칸 낮으냐?'), HILL2),
        pic(K('꼭대기는 높이 4, 1칸 옆은 높이 3이니까… 1칸 낮아요!'), HILL3),
        pic(T('그래. 그 두 가지를 맞추면, 이 휜 길을 똑같이 그릴 수 있단다.'), HILL3)], sum: '꼭대기가 옆으로 몇 칸 자리인지, 1칸 옆이 몇 칸 낮은지. 둘을 찾자!' },
      control: { tell: '(0, 4)와 (2, 4)는 높이가 같은 짝이다. 0과 2의 한가운데, <b>오른쪽 1칸</b>이 꼭대기 자리다.<br>꼭대기 높이 6, 1칸 옆은 4. 6 − 4 = 2, <b>2칸</b> 낮다.', type: 'parabola', top: [1, 6], init: { p: -2, a: -1 }, pts: [[0, 4], [2, 4], [3, -2]],
        mission: '꼭대기 높이 6은 편지에 있다. 남은 건 둘! <b>꼭대기 자리</b>와 <b>1칸 옆이 몇 칸 낮은지</b>를 맞춰, 길이 금색 깃발 셋을 모두 지나게 해라.', prompt: '먼저 꼭대기가 옆으로 몇 칸 자리인지! 높이가 똑같은 깃발 둘을 찾아라!',
        steps: ['깃발 (0, 4)와 (2, 4)를 봐라. 높이가 둘 다 4, 거울에 비친 짝이다!', '꼭대기는 짝의 <b>한가운데</b>다. 0과 2의 한가운데로 꼭대기 자리를 옮겨라!', '이제 1칸 옆이다. 꼭대기 높이는 6, 1칸 옆 깃발의 높이는 4다.', '6에서 4로 몇 칸 낮아졌나? 둘째 손잡이를 그만큼 맞춰라!', '다 맞췄으면 길이 셋째 깃발 (3, −2)도 지나는지 봐라. 지나면 맞은 거다!'] },
      order: [G('편지에 적힌 높이 6, 꼭대기 자리, 1칸 옆이 낮은 칸 수. 이제 길을 다 알아냈습니다.'), J('올라갔다가, 꺾고, 쏟아져 내린다. 가자!')],
      pilotMission: '<b>협곡 입구 (0, 4)</b>로 들어가 꼭대기 <b>(1, 6)</b>을 돌아 내려온다. 휘어진 빛 길을 따라가라.',
      run: [{ t: 0.05, who: 'seojin', text: '입구로 올라간다. 돛 활짝!' }, { left: 2, who: 'dot', text: '물이 턱밑까지 찼다! 서둘러!' }],
      arrive: [J('쏟아졌다! 폭포 타는 줄 알았네!'), G('동굴입니다. 상자가 있습니다.'), G('…망원경. 선장님이 늘 들고 계시던 망원경입니다.')],
      after: '꼭대기 자리와, 1칸 옆이 낮은 칸 수. 그 둘을 찾아서 휘어진 길을 알아냈다!',
      fail: { time: D('늦었다! 밀물이 동굴을 삼켰다! 다시!'), fuel: D('돛이 찢어졌다! 협곡에서 너무 돌았다!'), reef: D('바위에 걸렸다! 빛 길 위로 다시!'), reef0: D('바위에 걸렸다! 먼저 협곡 입구 (0, 4)다!') },
    },
  });

  const ITEMS2 = {
    stone: { name: '조약돌 주머니', concept: '커지는 계단', line: '계단이 1칸, 3칸, 5칸으로 2칸씩 높아졌다. 이렇게 계단 높이가 자꾸 달라지면 길이 곧지 않고 휜다.' },
    mirror: { name: '손거울', concept: '꼭대기와 대칭', line: '꼭대기 양쪽은 거울처럼 똑같다. 그래서 올라간 길 반만 봐도, 내려올 길 반을 안다.' },
    compasses: { name: '놋쇠 컴퍼스', concept: '넓은 길, 좁은 길', line: '꼭대기에서 1칸 옆이 조금만 낮으면 천천히 내려와 넓고, 많이 낮으면 뚝 떨어져 좁다. 숫자가 클수록 좁다.' },
    spyglass: { name: '선장의 망원경', concept: '이차함수', line: '꼭대기가 어디인가, 1칸 옆이 몇 칸 낮은가. 둘만 알면 휘어진 길 하나를 식으로 쓸 수 있다.' },
  };
  Object.assign(ITEMS, ITEMS2);
  const RECORDS2 = {
    fall: { title: '1, 3, 5, 7', year: '1638년, 네덜란드에서 나온 책', body: '떨어지는 물건은 갈수록 빨라진다. 이탈리아 학자 갈릴레이는 똑같은 시간마다 얼마나 떨어지는지 재면 첫 번째의 1배, 3배, 5배, 7배로 커진다고 책에 적었다. 처음부터 다 더하면 1, 4, 9, 16. 1 × 1, 2 × 2, 3 × 3, 4 × 4다.', link: '네가 탄 물길 계단 1칸, 3칸, 5칸과 똑같은 수다.' },
    shot: { title: '포탄이 그리는 길', year: '1638년, 같은 책', body: '갈릴레이는 같은 책에서, 던지거나 쏜 물건은 공기가 막지 않으면 포물선이라는 휜 줄을 그린다고 밝혔다. 옆으로는 늘 똑같은 빠르기로 가는데, 아래로는 점점 빨리 떨어지기 때문이다.', link: '꼭대기까지 간 칸의 두 배 자리에 떨어진 네 포탄이 바로 그 길이다.' },
    cone: { title: '원뿔을 자르면', year: '약 2,200년 전, 옛 그리스 수학자', body: '아폴로니오스는 원뿔(고깔 모양)을 자르면 나오는 여러 가지 휜 줄을 여덟 권의 책으로 정리했다. 그 가운데 하나가 포물선이다. 서양에서 쓰는 이름 \'파라볼라\'가 그의 책에서 이어졌다. 우리말 \'포물선\'은 던진 물건이 그리는 줄이라는 뜻이다.', link: '돌다리의 넓은 아치도 좁은 아치도 모두 포물선 한 식구다.' },
  };
  Object.assign(RECORDS, RECORDS2);
  const NOTES2 = [
    ['커지는 계단', '곧은 길은 계단 높이가 늘 같다. 계단이 1, 3, 5처럼 2칸씩 높아지면 갈수록 가팔라져서 길이 휜다.', 'fall'],
    ['꼭대기와 거울', '꼭대기 왼쪽과 오른쪽은 거울처럼 똑같다(대칭). 그래서 쏜 곳과 같은 높이에 떨어질 때, 꼭대기까지 3칸이면 3칸 더 가서 6칸 앞에 떨어진다. 오르내림이 바뀌는 이 자리를 꼭짓점이라고 부른다.', 'shot'],
    ['넓은 길, 좁은 길', '꼭대기에서 1칸 옆이 몇 칸 낮은지 본다. 조금만 낮으면 천천히 내려오니 넓고, 많이 낮으면 뚝 떨어지니 좁다. 숫자가 클수록 좁다.', 'cone'],
    ['2칸 옆은 네 배', '2칸 옆은 1칸 옆이 낮은 만큼의 2 × 2 = 네 배 낮다. 3칸 옆은 3 × 3 = 아홉 배 낮다.<br>1칸 옆이 2칸 낮은 길이라면, 2칸 옆은 2 × 4 = 8칸 낮다.', 'end2'],
    ['이차함수', '꼭대기 (1, 6), 1칸 옆이 2칸 낮은 길에서 보물 자리 3칸의 높이를 구해 보자.<br>① 꼭대기에서 옆으로 3 − 1 = 2칸<br>② 같은 수끼리 곱해 2 × 2 = 4<br>③ 1칸 옆이 2칸 낮으니 2 × 4 = 8칸 낮다<br>④ 6 − 8 = −2. 동굴 (3, −2)다.<br>짧게 쓰면 y = −2(x − 1)² + 6. 앞의 −는 내려간다는 뜻이다.', 'end2'],
  ];

  // 이야기 속 고르기: 틀려도 바로 세어 보여 주고 이어 간다
  const ask2 = (q, opts, ok, no, yes) => Object.assign(opts.map((label, i) => ({ label, then: [{ say: 'dot', face: i === ok ? 'happy' : 'alert', text: i === ok ? yes : no }] })), { q });
  const STORY2 = [
    // ===== 프롤로그 =====
    { bg: 'bridge' }, { bgm: null }, { show: { gyeol: null, dot: null } },
    { say: '', text: '다음 날 새벽. 물 위로 거인의 돌다리가 줄지어 솟아 있었다.' },
    { bgm: 'adventure' }, { cut: 'letter' },
    { say: 'gion', text: '"곧은 길은 여기까지다. 진짜 바다는 길이 휜다."' },
    { cut: null }, { show: { gyeol: 'focus', dot: 'base' } },
    { say: 'gyeol', face: 'focus', text: '지도 끝에 작은 글씨가 있습니다. "밀물 전에 지나가라."' },
    { say: 'dot', face: 'alert', text: '물이 차면 다리 밑이 막힌다! 48분 남았다!' },
    SJS, { say: 'seojin', text: '휘어졌으면 휘어진 대로 간다! 키는 내가 잡는다!' },
    RK, { say: 'roka', text: '으하하! 휘어진 길이야말로 감이다! 먼저 간다!' }, OFF,
    { card: { kicker: '2장', title: '휘어진 길', sub: '밀물이 돌다리를 삼키기 전에' } },

    // ===== 항해 1 =====
    { checkpoint: 'm5', bg: 'bridge', bgm: 'adventure', show: { gyeol: 'focus', dot: 'base' } },
    OFF, { helm: 'm5' }, { rescued: 1 }, { checkpoint: 'm5b', post: true, bg: 'bridge', bgm: 'adventure', show: { gyeol: 'base', dot: 'base' }, rescued: 1 },
    { say: 'gyeol', face: 'base', text: '지난번 바다의 계단은 높이가 늘 같았습니다. 그래서 길이 곧았죠.' },
    { say: 'gyeol', face: 'smile', text: '여기 계단은 1칸, 3칸, 5칸으로 자꾸 높아집니다. 점점 가팔라지니 길이 휘는 거예요.' },
    { say: 'dot', face: 'alert', text: '모두 몇 칸 올라왔나? 계단을 더해 보자! 1칸, 1 + 3은 4칸, 4 + 5는 9칸!' },
    { choice: ask2('계단은 1칸, 3칸, 5칸이었고 다음 계단은 7칸이다. 올라온 칸은 1, 4, 9칸. 그다음은 <b>모두</b> 몇 칸?', ['12칸', '14칸', '16칸'], 2, '지금까지 9칸 올라왔다! 다음 계단이 7칸이니까 9에 7을 더하면… 16칸!', '9에 7칸 더해서 16칸! 맞다! 맞다!') },
    { say: 'gyeol', face: 'focus', text: '1, 4, 9, 16… 어? 1 × 1, 2 × 2, 3 × 3, 4 × 4와 똑같아요!' },
    { say: 'gyeol', face: 'smile', text: '옆으로 3칸 갔으면 3에 3을 곱한 9칸. <b>같은 수끼리 곱하면</b> 올라간 칸이 나옵니다.' },
    SJ, { say: 'seojin', text: '규칙이 있으면 미리 꺾을 수 있지. 마음에 드는데.' }, OFF,
    { item: 'stone' }, { record: 'fall', quiet: true },

    // ===== 항해 2 =====
    { checkpoint: 'm6', bg: 'bridge', bgm: 'tense', show: { gyeol: 'focus', dot: 'alert' }, rescued: 1 },
    OFF, { helm: 'm6' }, { rescued: 2 }, { checkpoint: 'm6b', post: true, bg: 'bridge', bgm: 'tense', show: { gyeol: 'smile', dot: 'happy' }, rescued: 2 },
    { cut: 'fishers' },
    { say: 'dot', face: 'happy', text: '어부 다섯 명! 모두 살았다! 만세!' },
    { cut: 'shell' },
    { say: 'gyeol', face: 'smile', text: '포탄은 꼭대기까지 간 만큼 더 가서 떨어졌습니다. 그래서 반만 봐도 떨어질 곳을 알았어요.' },
    { cut: null },
    SJ, { say: 'seojin', text: '반만 보고 나머지 반을 맞힌 거네. 거울처럼.' }, OFF,
    { say: 'dot', face: 'happy', text: '거울처럼 양쪽이 똑같은 것, 이름은 <b>대칭</b>! 오르내림이 바뀌는 자리는 <b>꼭짓점</b>!' },
    { say: 'gyeol', face: 'base', text: '포탄 길은 오르다가 내려갑니다. 그래서 꼭대기가 꼭짓점이에요.' },
    { say: 'gyeol', text: '거꾸로 내려가다가 오르는 길이라면, 맨 아래가 꼭짓점입니다.' },
    { item: 'mirror' }, { record: 'shot', quiet: true },

    // ===== 항해 3 =====
    { checkpoint: 'm7', bg: 'bridge', bgm: 'adventure', show: { gyeol: 'focus', dot: 'base' }, rescued: 2 },
    OFF, { helm: 'm7' }, { rescued: 3 }, { checkpoint: 'm7b', post: true, bg: 'bridge', bgm: 'adventure', show: { gyeol: 'base', dot: 'happy' }, rescued: 3 },
    { cut: 'arch' },
    { say: 'seojin', text: '돛대가 긁히는 소리 들었지? 손톱만큼 남았었어.' },
    { cut: null },
    { say: 'gyeol', face: 'base', text: '1칸 옆에서 조금만 낮아지면 천천히 내려와 넓고, 많이 낮아지면 금방 물에 닿아 좁습니다.' },
    { say: 'dot', face: 'happy', text: '숫자 하나로 모양을 안다! 큰 숫자가 넓은 게 아니다! 작을수록 넓다!' },
    { say: 'gyeol', face: 'focus', text: '넓은 아치는 꼭대기 높이가 4칸, 1칸 옆은 거기서 1칸 낮았습니다.' },
    { say: 'gyeol', face: 'surprised', text: '그럼 2칸 옆은 2칸 낮아야 할 것 같죠? 그런데 거기는 벌써 물에 닿았어요.' },
    { choice: ask2('넓은 아치에서 2칸 옆은 몇 칸 낮았을까?', ['2칸', '3칸', '4칸'], 2, '꼭대기 높이가 4칸인데 물까지 다 내려갔다. 그러니까 4칸 낮다!', '4칸! 높이 4칸에서 물까지 다 내려갔으니까!') },
    { say: 'dot', face: 'happy', text: '1칸 옆은 1 × 1 = 1! 2칸 옆은 2 × 2 = 4! 첫 물길에서 본 수다!' },
    { item: 'compasses' }, { record: 'cone', quiet: true },

    // ===== 결투 =====
    { checkpoint: 'duel2', bg: 'bridge', bgm: 'tense', show: { gyeol: 'focus', dot: 'alert' }, rescued: 3 },
    RKA, { say: 'roka', text: '여기서부턴 내 바다다! 바위 뒤에 숨으면 너흰 끝이다!' }, OFF,
    { helm: 'duel2' }, { checkpoint: 'duel2b', post: true, bg: 'bridge', bgm: 'tense', show: { gyeol: 'smile', dot: 'happy' }, rescued: 3 },
    { cut: 'roka2' },
    { say: 'roka', text: '하늘에서 포탄이! 바위가 왜 하늘은 안 막아 주냐!' },
    { cut: null },
    RKC, { say: 'roka', text: '…알았다, 지나가라. 근데 저 협곡은 나도 못 지나갔다. 진짜 조심해라.' }, OFF,
    { say: 'dot', face: 'base', text: '로카가 걱정해 준다. 이상하다. 이상하다.' },

    // ===== 항해 4 =====
    { checkpoint: 'm8', bg: 'bridge', bgm: 'tense', show: { gyeol: 'focus', dot: 'alert' }, rescued: 3 },
    OFF, { helm: 'm8' }, { rescued: 4 }, { checkpoint: 'm8b', post: true, bg: 'cave2', bgm: 'dawn', show: { gyeol: 'surprised', dot: 'alert' }, rescued: 4 },
    { bgm: 'dawn' }, { bg: 'cave2' }, { cut: 'spyglass' },
    { say: 'gyeol', face: 'surprised', text: '선장님의 망원경입니다. 아직 따뜻한 것 같아요.' },
    { say: 'dot', face: 'alert', text: '쪽지다! 쪽지가 들었다!' },
    { say: 'gion', text: '"휘어진 길도 읽었구나, 핀. 이제 길에 이름을 붙여라."' },
    { cut: null }, { show: { gyeol: 'focus', dot: 'base' } },
    { say: 'gyeol', face: 'base', text: '이 협곡은 꼭대기에서 1칸 옆이 2칸, 2칸 옆이 8칸 낮았습니다. 왜 그런지 알 것 같아요.' },
    { say: 'gyeol', face: 'focus', text: '옆으로 간 칸을 같은 수끼리 곱합니다. 1칸 옆은 1 × 1, 2칸 옆은 2 × 2 = 4.' },
    { say: 'dot', face: 'happy', text: '같은 수끼리 곱하기! 이름은 <b>제곱</b>! 2의 제곱은 2 × 2, 4다!' },
    { say: 'gyeol', face: 'base', text: '1칸 옆이 2칸 낮은 길이니까, 2에 그 수를 곱합니다. 2 × 1 = 2칸, 2 × 4 = 8칸.' },
    { say: 'gyeol', face: 'focus', text: '이 방법으로 보물 동굴의 높이도 셈할 수 있을까요? 하나씩 적어 보겠습니다.' },
    { board: { title: '보물 동굴의 높이를 셈하자', fig: DROP8, rows: [
      { t: '꼭대기는 1칸 자리, 동굴은 3칸 자리다', f: '3 − 1 = 2칸 옆' },
      { t: '옆으로 간 칸을 같은 수끼리 곱한다', f: '2 × 2 = 4' },
      { t: '1칸 옆이 2칸 낮은 길이다. 그 4배만큼 낮다', f: '2 × 4 = 8칸' },
      { t: '높이 6에서 8칸 내려간다. 0보다 2칸 아래다', f: '6 − 8 = −2' },
      { t: '한 줄로 이으면. 곱하기를 다 하고 나서 뺀다', f: '6 − 2 × 2 × 2 = −2' }],
      sum: { one: '꼭대기에서 옆으로 갈수록 점점 더 많이 낮아진다. 2칸 옆은 1칸 옆이 낮은 칸의 4배 낮다.', words: [['제곱', '같은 수끼리 곱하기. 3의 제곱은 3 × 3 = 9'], ['꼭짓점', '오르내림이 바뀌는 자리. 이 길에서는 꼭대기']], life: '농구공을 던지면 거의 이런 길로 날아간다. 꼭대기 양쪽이 거울처럼 닮았다.', tip: '1칸 옆이 2칸 낮으면 2칸 옆은 4칸이 아니라 8칸 낮다. 2배가 아니라 4배다.' } } },
    SJ, { say: 'seojin', text: '높이가 −2! 보물 동굴이 바로 거기 있었잖아! 셈이 맞았네!' }, OFF,
    { say: 'gyeol', face: 'smile', text: '이 셈을 짧게 적어 두겠습니다. 새로 배우는 건 없어요. 줄여 쓰기만 합니다.' },
    { board: { title: '방금 한 셈을 짧게 쓰면', rows: [
      { t: '뒤의 2 × 2가 옆으로 간 칸끼리 곱한 것', f: '6 − 2 × 2 × 2 = −2' },
      { t: '옆으로 간 칸은 3 − 1. 괄호로 묶는다', f: '6 − 2 × (3 − 1) × (3 − 1) = −2' },
      { t: '같은 수끼리 곱하기는 작은 2로 쓴다', f: '6 − 2 × (3 − 1)² = −2', up: true },
      { t: '3칸 말고 아무 자리나 넣게, x라고 쓴다', f: '높이 = 6 − 2 × (x − 1)²', up: true },
      { t: '높이는 y로, 6은 뒤로, ×는 줄인다. 뜻은 똑같다', f: 'y = −2(x − 1)² + 6', big: true, up: true }],
      sum: { one: '꼭대기에서 몇 칸 옆인지 알면, 휘어진 길 어디든 그 높이를 셀 수 있다.', words: [['이차함수', '옆 칸 수를 제곱해서 높이를 구하는 이런 식'], ['포물선', '이차함수를 그림으로 그린 휘어진 줄']], life: '공원 분수대에서 솟은 물줄기도 거의 포물선을 그리며 떨어진다.', tip: '맨 앞의 −2는 꼭대기에서 <b>1칸 옆이</b> 2칸 낮다는 뜻이다. −가 없는 +2라면 거꾸로 올라가서 그릇 모양이 된다.' } } },
    { say: 'gyeol', face: 'smile', text: '이런 식을 <b>이차함수</b>, 그 휘어진 그림을 <b>포물선</b>이라고 부릅니다.' },
    { say: 'dot', face: 'happy', text: '농구공도, 포탄도, 돌다리도 다 포물선! 외웠다!' },
    { item: 'spyglass' }, { record: 'end2', quiet: true, hidden: true },

    // ===== 에필로그 =====
    { bg: 'bridge' }, { show: { gyeol: 'base', dot: 'base' } },
    { when: { late: true }, say: 'dot', text: '물이 다 찼다! 배 밑이 긁혔다! 그래도 나왔다!' },
    { when: { ontime: true }, say: 'dot', text: '밀물 전에 나왔다! 다리가 물에 잠긴다!' },
    SJL, { say: 'seojin', text: '휘어진 길, 이제 안 무섭다. 망원경 한번 봐 봐!' }, OFF,
    { say: 'gyeol', face: 'focus', text: '…저기. 수평선에 배가 있습니다.' },
    { cut: 'smoke' },
    { say: 'gyeol', face: 'surprised', text: '화물선입니다. 그 뒤에… 검은 배가 둘, 셋…' },
    { say: 'dot', face: 'alert', text: '검은 함대다! 쫓는다! 화물선이 쫓긴다!' },
    { say: 'seojin', text: '저 화물선, 돛에 약초 그림이 있어. 약을 싣고 가는 배야.' },
    { say: 'gyeol', face: 'focus', text: '두 길이 만나는 곳. 거기에 우리가 먼저 가야 합니다.' },
    { cut: null }, SJS, { say: 'seojin', text: '닻 올려라! 길잡이, 만나는 자리를 불러!' }, OFF,
    { end: true },
  ];

  // 1장 일지의 '오늘 배운 것'
  const NOTES1 = [
    ['좌표', '자리를 알려 주는 숫자 두 개. (3, 2)는 등대에서 오른쪽 3칸, 위로 2칸. −가 붙으면 반대로 왼쪽, 아래다. 순서를 바꾸면 다른 자리가 된다.', 'coord'],
    ['정비례', '1분마다 똑같이 2칸씩 가면, 2분에 4칸, 4분에 8칸. 이렇게 시간이 2배, 3배가 되면 간 칸도 2배, 3배가 되는 것.', 'ratio'],
    ['기울기', '오른쪽으로 1칸 갈 때 오르거나 내려가는 칸 수. 계단 하나의 높이다. 3칸에 6칸 오르면 6 ÷ 3 = 2. 내려가는 길에는 −를 붙인다. 1칸에 아래로 2칸이면 −2.', 'slope'],
    ['시작 높이 (y절편)', '세로줄(옆으로 0칸)에서 길의 높이. 여기서 길이 시작한다고 보면 된다.', 'intercept'],
    ['일차함수', '높이 6에서 시작해 1칸마다 아래로 2칸. 옆으로 4칸이면 6 − 2 × 4 = −2.<br>간 칸을 x, 높이를 y라고 짧게 쓰면 y = −2x + 6. 그리면 곧은 길이 된다.', 'function'],
    ['점 두 개면 길은 하나', '깃발 (1, 4)와 (3, 0) 사이는 오른쪽 2칸, 아래로 4칸. 그래서 1칸에 아래로 2칸이다. (1, 4)에서 거꾸로 1칸 가면 2칸 올라가 시작 높이 6.', 'function'],
  ];

  // 장 목록: vn.js가 이것만 보고 장을 돌린다. 다음 장은 대본 파일 하나와 여기 한 줄이면 된다
  window.CHAPTERS = [
    { id: 'ch1', no: '1장', title: '해 지기 전에', about: '좌표 · 정비례 · 일차함수', story: STORY, records: ['coord', 'ratio', 'slope', 'intercept', 'function'], items: ['pin', 'watch', 'gauge', 'key'], notes: NOTES1, start: 17 * 60 + 7, limit: 40, goal: '해넘이', lateText: '해가 진 뒤', okText: '해 지기 전', saved: ['구한 선원', '12명'], next: '휘어진 길', save: 'byeolbit.ch1.v5', best: 'byeolbit.ch1.best5' },
    { id: 'ch2', no: '2장', title: '휘어진 길', about: '이차함수', story: STORY2, records: Object.keys(RECORDS2), items: Object.keys(ITEMS2), notes: NOTES2, start: 5 * 60 + 52, limit: 48, goal: '밀물', lateText: '물이 다 찬 뒤', okText: '밀물 전', saved: ['구한 어부', '5명'], next: '두 길이 만나는 곳', save: 'byeolbit.ch2.v1', best: 'byeolbit.ch2.best1' },
  ];
})();
