// 1장 「해 지기 전에」 대본과 항해 설정
// 무대: 산호 바다, 거북 항구 마을. 거대한 범선 블랙 포테이토호. 화이트(길잡이)이 지도에서 길을 찾고, 레드(키잡이)이 배를 몬다.
// 뼈대: 스승과의 약속("지도 끝에서 만나자") → 찢어진 지도 네 장을 모으는 경주 → 감으로 가는 로카와 숫자로 가는 블랙 포테이토호.
// 원칙: 식을 먼저 던지지 않는다. 옛날에 스승에게 배운 장면을 떠올리고, 손으로 풀고, 이름은 다 끝난 뒤에 붙인다.
// 지도 1칸: 돛을 반만 펴면 1분에 1칸, 활짝 펴면 1분에 2칸.

const N = (name, text) => ({ who: 'radio', name, text });
const G = text => ({ who: 'gyeol', text });
const D = text => ({ who: 'dot', text });
const J = text => ({ who: 'seojin', text });
const T = (text, f) => ({ who: 'gion', text, f });      // 회상 속 스승
const K = (text, f) => ({ who: 'kid', text, f });       // 회상 속 어린 화이트

// 설명 그림: 계단 두 개 (옆으로 모두 2칸, 위로 모두 6칸)
const P1_DOWN = '<svg viewBox="0 0 560 300" font-size="19" text-anchor="middle"><path d="M104 18V282M148 18V282M192 18V282M236 18V282M280 18V282M324 18V282M368 18V282M412 18V282M456 18V282M104 18H456M104 62H456M104 106H456M104 150H456M104 194H456M104 238H456M104 282H456" stroke="#c9b48a" stroke-width="1.5"/><path d="M104 150H456M280 18V282" stroke="#3b2412" stroke-width="2.5"/><path d="M280 150H412" stroke="#1f6ea8" stroke-width="6"/><path d="M412 150V238" stroke="#d4600b" stroke-width="6"/><circle cx="280" cy="150" r="10" fill="#e0a52a" stroke="#3b2412" stroke-width="2"/><circle cx="412" cy="238" r="9" fill="#a01c1c"/><text x="252" y="140" fill="#3b2412">등대</text><text x="346" y="138" fill="#1f6ea8">오른쪽 3칸</text><text x="464" y="200" fill="#d4600b" text-anchor="start">아래로 2칸</text><text x="412" y="268" fill="#a01c1c">(3, −2)</text></svg>';
const P1_STAIR = '<svg viewBox="0 0 560 300" font-size="20" text-anchor="middle"><path d="M190 268H400" stroke="#3b2412" stroke-width="2"/><path d="M200 268H270V148H340V28" fill="none" stroke="#0d7a63" stroke-width="7"/><path d="M200 284H340M200 278V290M340 278V290M372 28V268M366 28H378M366 268H378" stroke="#d4600b" stroke-width="3" fill="none"/><text x="140" y="290" fill="#d4600b">옆으로 2칸</text><text x="436" y="154" fill="#d4600b">위로 6칸</text><path d="M200 262V268M270 262V274M340 262V274" stroke="#3b2412" stroke-width="3"/></svg>';

// 그림판 그림: 새는 물통, 1칸마다 2칸씩 내려가는 길
const P1_TANK = '<svg viewBox="0 0 280 260" text-anchor="middle" style="font-size:18px"><g transform="translate(-10 0)"><rect x="30" y="54" width="60" height="156" fill="#1f6ea8" opacity=".6"/><path d="M30 40V210H90V40" fill="none" stroke="#3b2412" stroke-width="4"/><text x="60" y="44" fill="#3b2412">6컵</text><text x="60" y="238">처음</text></g><g transform="translate(76 0)"><rect x="30" y="106" width="60" height="104" fill="#1f6ea8" opacity=".6"/><path d="M30 40V210H90V40" fill="none" stroke="#3b2412" stroke-width="4"/><text x="60" y="96" fill="#3b2412">4컵</text><text x="60" y="238">1분 뒤</text></g><g transform="translate(162 0)"><rect x="30" y="158" width="60" height="52" fill="#1f6ea8" opacity=".6"/><path d="M30 40V210H90V40" fill="none" stroke="#3b2412" stroke-width="4"/><text x="60" y="148" fill="#3b2412">2컵</text><text x="60" y="238">2분 뒤</text></g></svg>';
const P1_LINE = '<svg viewBox="0 0 280 260" text-anchor="middle" style="font-size:18px"><path d="M45 234H232" stroke="#3b2412" stroke-width="1" opacity="0.3"/><text x="24" y="240">−2</text><path d="M45 186H232" stroke="#3b2412" stroke-width="3" opacity="0.8"/><text x="24" y="192">0</text><path d="M45 138H232" stroke="#3b2412" stroke-width="1" opacity="0.3"/><text x="24" y="144">2</text><path d="M45 90H232" stroke="#3b2412" stroke-width="1" opacity="0.3"/><text x="24" y="96">4</text><path d="M45 42H232" stroke="#3b2412" stroke-width="1" opacity="0.3"/><text x="24" y="48">6</text><circle cx="45" cy="42" r="7" fill="#d4600b"/><circle cx="87" cy="90" r="7" fill="#d4600b"/><circle cx="129" cy="138" r="7" fill="#d4600b"/><circle cx="171" cy="186" r="7" fill="#d4600b"/><circle cx="213" cy="234" r="7" fill="#d4600b"/><text x="87" y="258">1칸</text><text x="129" y="258">2칸</text><text x="171" y="258">3칸</text><text x="213" y="258">4칸</text><path d="M45 42H87V90H129V138H171V186H213V234" fill="none" stroke="#0d7a63" stroke-width="4"/></svg>';

const MISSIONS = {
  // ---------- 좌표 ----------
  // 맛보기: 항구를 빠져나가는 15초 자유 조타. 목표·시계·결과 없음. STORY에서 { helm: 'intro' } 로 부른다
  intro: {
    free: 22, step: '항구', title: '키를 잡아 보자', start: [-2, -3], heading: 90, storm: 0.12, sky: 'day', wind: [0, 0],
    limit: 9, travel: 0, tscale: 0.000001, fuel: 99, fullStart: true, steady: true,
    // 항구 앞 금화 셋을 차례로 줍는다 (금색 빛기둥). 다 주우면 끝, 못 주워도 22초 뒤 끝난다
    route: [{ x: -2.6, y: -1.8, r: 0.5, name: '금화', beacon: true, say: { who: 'dot', text: '금화 하나! 다음 빛기둥으로!' } },
      { x: -1.5, y: -0.9, r: 0.5, name: '금화', beacon: true, say: { who: 'dot', text: '둘! 하나 남았다!' } },
      { x: -2.4, y: 0.1, r: 0.5, name: '금화', beacon: true }],
    marks: [{ kind: 'island', x: -4.75, y: 2.55, r: 0.55, h: 0.4 }, { kind: 'island', x: 4, y: 2, r: 0.45, h: 0.35 }],
    control: { type: 'none' }, brief: [], order: [],
    pilotMission: '<kbd data-key="steer"></kbd> 로 키를 돌려 금색 빛기둥의 금화 셋을 주워라. 길게 누르면 크게 돈다.',
    run: [
      { t: 0, who: 'seojin', text: '항구를 빠져나간다! <kbd data-key="steer"></kbd> 로 금색 빛기둥의 금화를 주워라!' },
    ],
    arrive: [], fail: {},
  },
  m1: {
    step: '항해 1 / 4', title: '첫 열쇠의 섬', start: [-2, -3], heading: 90, storm: 0.22, sky: 'day', wind: [0.008, -0.004],
    limit: 6.5, travel: 2, fuel: 10.8, people: 0,
    // 곧장 가는 길은 바위섬 둘이 막고 있다. 깃발 (−1, 1)을 먼저 돌아서 간다 (좌표 읽기 두 번)
    route: [{ x: -1, y: 1, name: '깃발 (−1, 1)', beacon: true, cpName: '깃발', say: { who: 'dot', text: '깃발 통과! 이제 열쇠 섬 (−4, 2)!' } }, { x: -4, y: 2, name: '열쇠 섬 (−4, 2)' }],
    marks: [{ kind: 'island', x: -4.75, y: 2.55, r: 0.55, h: 0.4, map: [-4, 2] }, { kind: 'island', x: -1.2, y: -3.6, r: 0.6, h: 0.3 },
      { kind: 'island', x: 4, y: 2, r: 0.45, h: 0.35 }, { kind: 'island', x: -2, y: 4, r: 0.45, h: 0.3 }, { kind: 'island', x: -5, y: -2, r: 0.4, h: 0.3 },
      { kind: 'island', x: -2.8, y: -0.9, r: 0.45, h: 0.25 }, { kind: 'island', x: -3.3, y: 0.3, r: 0.4, h: 0.25 }],
    pilotMarks: [{ kind: 'island', x: -4.75, y: 2.55, r: 0.55, h: 0.4, map: [-4, 2] }, { kind: 'island', x: -1.2, y: -3.6, r: 0.6, h: 0.3 },
      { kind: 'island', x: 4, y: 2, r: 0.45, h: 0.35 }, { kind: 'island', x: -2, y: 4, r: 0.45, h: 0.3 }, { kind: 'island', x: -5, y: -2, r: 0.4, h: 0.3 },
      { kind: 'island', x: -2.8, y: -0.9, r: 0.45, h: 0.25 }, { kind: 'island', x: -3.3, y: 0.3, r: 0.4, h: 0.25 }, { kind: 'buoy', x: -1, y: 1, name: '깃발 (−1, 1)', color: '#ff9d9d' }],
    rival: { from: [-1.4, -2.6], to: [5, -3.5], name: '까마귀호' },
    brief: [
      G('지도 첫 장입니다. "첫 열쇠는 (−4, 2)의 섬에."'),
      G('"바위섬이 길을 막는다. 깃발 (−1, 1)을 먼저 돌아라."'),
      J('숫자 두 개? 그걸로 섬을 어떻게 찾아.'),
      N('로카 선장', '으하하! 내 감이 말한다, 저쪽이다! 따라오지 마라!'),
    ],
    recall: { when: '3년 전 · 그레이 선장의 배', fig: 'grid', lines: [
      T('바다 한가운데서 섬이 어디 있는지 어떻게 알려 주겠느냐.', 0),
      K('음… “저쪽이요!” 하고 손가락으로요?', 0),
      T('허허, 안개가 끼면 손이 안 보이지. 그래서 숫자로 센다. 등대 자리가 <b>0</b>이다.', 0),
      T('(3, 2). 앞 숫자는 등대에서 옆으로 가는 칸이다. −가 없으면 오른쪽이지.', 1),
      T('뒤 숫자는 거기서 위로 가는 칸이란다.', 1),
      K('등대에서 오른쪽으로 3칸, 거기서 위로 2칸. 여기입니다!', 2),
      T('잘했다. 앞 숫자에 −가 붙으면? 0에서 반대쪽, 왼쪽으로 가라는 뜻이다.', 3),
      K('(−3, 2)는 왼쪽 3칸, 위로 2칸이네요!', 4),
      Object.assign(T('뒤 숫자에 −가 붙어도 반대쪽이다. (3, −2)는 오른쪽 3칸, 거기서 위가 아니라 아래로 2칸!', 4), { pic: P1_DOWN }),
    ], sum: '앞 숫자는 옆으로, 뒤 숫자는 위아래로. 늘 등대에서부터 센다!', words: [['좌표', '자리를 알려 주는 숫자 두 개']] },
    control: { tell: '늘 등대에서 센다. 앞 숫자는 옆으로, 뒤 숫자는 위아래로.<br>깃발 (−1, 1): <b>왼쪽 1칸, 위로 1칸</b>.<br>열쇠 섬 (−4, 2): <b>왼쪽 4칸, 위로 2칸</b>.', type: 'plot', x: -1, y: 1, name: '깃발', call: '(−1, 1)',
      mission: '바위섬을 돌아서 간다. 먼저 <b>깃발 (−1, 1)</b> 자리를 세어서 눌러라.',
      prompt: '금색 점이 등대다. 거기서부터 센다. 앞 숫자 −1이 먼저! 옆으로 간다!',
      steps: ['먼저 등대를 손가락으로 짚어 봐라! 모든 걸 거기서 센다.', '(−1, 1)의 앞 숫자는 −1. −는 왼쪽이니까 왼쪽으로 1칸!', '뒤 숫자는 1. −가 없으니까 위로 가는 거다. 거기서 몇 칸 위로 갈까?'],
      next: { x: -4, y: 2, name: '열쇠 섬', call: '(−4, 2)',
        mission: '이제 열쇠 섬이다. 섬이 여러 개라 눈으로는 모른다. 등대에서 <b>(−4, 2)</b>를 세어서 눌러라.',
        prompt: '깃발은 찍었다! 이번에도 등대에서 다시 센다. 앞 숫자 −4부터!',
        steps: ['깃발에서 이어서 세면 안 된다! 늘 등대로 돌아가서 센다.', '(−4, 2)의 앞 숫자는 −4. −는 왼쪽이니까 왼쪽으로 4칸!', '거기 멈춰라. 뒤 숫자는 2. −가 없으니까 위로 가는 거다.', '왼쪽 4칸 자리에서 위로 몇 칸 갈까? 세어서 눌러라!'] } },
    order: [G('깃발은 등대에서 왼쪽 1칸, 위로 1칸. 여기를 먼저 돕니다.'), G('그다음 열쇠 섬은 왼쪽 4칸, 위로 2칸입니다!'), J('좋았어. 돛 올려라!')],
    pilotMission: '먼저 <b>깃발 (−1, 1)</b>, 그다음 <b>열쇠 섬 (−4, 2)</b>. 금색 빛기둥을 차례로 따라가라.',
    run: [
      { t: 0.15, who: 'seojin', text: '항구를 나간다. 돛 활짝! <kbd data-key="up"></kbd>' },
      { at: 0.4, who: 'dot', text: '까마귀호! 딴 데로 간다!' },
      { at: 0.78, who: 'gyeol', text: '저 섬입니다. 곧 닿습니다.' },
      { left: 1.2, who: 'seojin', text: '해가 기운다! 돛 활짝!' },
    ],
    arrive: [J('닿았다! 숫자대로 진짜 섬이 있네!'), G('모래밭에 상자가 있습니다.'), G('열렸습니다. 지도 둘째 장입니다!'), D('둘째 장! 둘째 장! 로카는 저 멀리!')],
    fail: { time: D('늦었다! <kbd data-key="up"></kbd> 돛 활짝, 곧게!'), fuel: D('돛이 찢어졌다! 돌아서 갔다. 곧게 다시!'), reef: D('바위에 걸렸다! 다시!') },
  },

  // ---------- 정비례 ----------
  m2: {
    step: '항해 2 / 4', title: '실버호와 만나기', start: [-4, 2], heading: 0, storm: 0.3, sky: 'gold', wind: [0, -0.02],
    limit: 5.6, travel: 2, fullStart: true, steady: true, fuel: 12.4, people: 0,
    tool: { name: '지도 핀', text: '만나는 곳 (4, 2)에 꽂았다', el: '#compass' },
    // 1분이 지나면: 남은 3분에 몇 칸을 더 가는지 고르고, 그 뒤로는 물살이 아래로 밀어 뱃머리를 조금 위로 잡아야 한다
    events: [{ t: 1, text: '1분에 2칸씩 왔다. 만날 때까지 <b>3분 더</b> 달린다. 몇 칸을 더 가나?', opts: ['3칸', '6칸', '8칸'], ok: 1,
      tease: '1분마다 2칸씩 간다. 3분이니까 2칸을 세 번 더해 봐라!', reveal: '2 + 2 + 2, 2칸씩 3번이니 6칸이다!',
      after: { who: 'dot', text: '물살이 아래로 민다! 뱃머리를 조금 위로! (←)' }, wind: [0, -0.05] }],
    route: [{ x: 4, y: 2, name: '만나는 곳 (4, 2)', line: true, beacon: true }],
    marks: [],
    // 곧은 길 위에 암초 둘: 살짝 돌아서 다시 초록 선으로 돌아온다
    pilotMarks: [{ kind: 'ship', dyn: true, x: 8, y: 2.5, v: 1, stop: 4.2, name: '실버호', color: '#9fd8ff', ink: '#1f5fb0' }],
    // 떠내려온 배 둘: 그때 가는 방향 바로 앞에 나타난다. 피한 뒤 초록 선으로 돌아온다. exact: 부딪혀도 빠르기는 그대로 (1분에 2칸)
    exact: true, drift: [{ t: 1.5, ahead: 1.4, side: 0.3, text: '앞 오른쪽에 떠내려온 배! <b>왼쪽으로 (←)</b> 살짝 피하고 다시 초록 선으로!' }, { t: 2.7, ahead: 1.4, side: -0.3, text: '이번엔 왼쪽이다! <b>오른쪽으로 (→)</b> 피하고 선으로 돌아와라!' }],
    rival: { from: [8.6, -3.5], to: [5.4, 1.2], name: '까마귀호' },
    brief: [
      G('둘째 장. "다음 열쇠는 내 친구 실버호 선장에게."'),
      N('실버호 선장', '그레이의 꼬마 길잡이냐! 나는 (8, 2)에 있다!'),
      N('실버호 선장', '까마귀호가 쫓아온다. 서로 마주 보고 달려서 만나자!'),
      D('실버호까지 12칸! 1분에 우리는 2칸, 실버호는 1칸 간다!'),
    ],
    recall: { when: '3년 전 · 갑판 위', fig: 'walk', lines: [
      T('갑판 양끝에 서자. 우리 사이는 12칸이다. 이제 마주 보고 걷는다.', 0),
      K('서로 다가가니까 사이가 줄겠네요. 언제 만날까요?', 0),
      T('그럼 빠르기부터 보자. 너는 한 번에 3칸, 나는 한 번에 1칸이다.', 1),
      K('저도 다가가고 선장님도 다가오니까… 3 + 1, 4칸씩 줄어요!', 2),
      T('그렇지. 둘 다 다가오니까 더하는 거란다. 사이가 12칸에서 8칸이 됐다.', 2),
      K('8칸, 4칸, 0칸. 세 번 걸으니까 만났어요!', 3),
      T('그동안 너는 3칸씩 세 번, 9칸을 걸었다. 걷기 전에도 셀 수 있었지.', 3),
    ], sum: '마주 오면 둘이 간 칸을 더한 만큼 가까워진다. 사이가 0이면 만난다!', words: [['빠르기', '같은 시간에 몇 칸 가는지']] },
    control: { tell: '우리는 1분에 2칸, 실버호는 1칸 다가온다. 사이는 2 + 1 = 3칸씩 준다.<br>12 → 9 → 6 → 3 → 0. 네 번 줄었으니 <b>4분</b> 뒤에 만난다.', type: 'meet', a: { x: -4, y: 2, v: 2 }, b: { x: 8, y: 2, v: 1 },
      mission: '배 두 척이 마주 보고 달린다. <b>몇 분 뒤에 만날까?</b> 1분씩 넘기며 <b>사이</b>를 봐라. 사이가 0칸이면 만난 거다.',
      prompt: '＋를 한 번 눌러서 1분을 넘겨라. 사이가 12칸에서 몇 칸이 됐나?',
      steps: ['처음 사이는 12칸! 1분마다 우리는 2칸, 실버호는 1칸 다가간다.', '둘 다 다가가니까 더한다. 2 + 1 = 3. 사이가 1분에 3칸씩 준다!', '하나씩 세어 보자. 1분 뒤 9칸, 2분 뒤 6칸, 3분 뒤 3칸 남는다.', '3칸이 남았고 1분에 3칸씩 준다. 그럼 모두 몇 분이면 0칸이냐?'] },
    order: [G('4분 뒤에 만납니다. 1분에 2칸씩 4번이니, 우리는 8칸을 갑니다.'), G('떠나는 곳은 등대에서 왼쪽 4칸입니다. 8칸 가운데 4칸을 가면 딱 등대 앞, 0이에요.'), G('아직 4칸이 남았죠. 등대를 지나 오른쪽으로 4칸 더 갑니다.'), G('그래서 만나는 곳은 오른쪽 4칸, 위로 2칸. (4, 2)입니다!'), J('돛 활짝! (4, 2)까지 곧게!')],
    pilotMission: '<b>돛 활짝</b>, 곧게. 만나는 곳은 (4, 2). 까마귀호보다 먼저 실버호에 닿아라.',
    run: [
      { d: 2, pace: 1, who: 'dot', text: '1분에 2칸 달렸다!' },
      { d: 4, pace: 2, who: 'dot', text: '2분에 4칸! 시간이 2배, 칸도 2배!' },
      { d: 6, pace: 3, who: 'dot', text: '3분에 6칸! 시간이 3배, 칸도 3배!' },
      { at: 0.86, who: 'gyeol', text: '실버호가 코앞! 돛을 줄입니다.' },
      { left: 0.9, who: 'dot', text: '까마귀호가 온다! 서둘러!' },
    ],
    arrive: [J('실버호 옆에 댔다!'), G('(4, 2). 계산한 바로 그 자리입니다.'), N('실버호 선장', '잘 왔다! 그레이가 맡긴 셋째 장이다. 받아라.'), N('실버호 선장', '안개 바다에서 로카네 선원들이 길을 잃었다더라.'), J('경쟁자라도 사람은 구한다. 간다!')],
    fail: { time: D('늦었다! 까마귀호가 먼저 왔다! 돛 활짝, 다시!'), fuel: D('돛이 찢어졌다! 길이 휘었다. 곧게 다시!'), reef: D('바위에 걸렸다! 다시!') },
  },

  // ---------- 기울기 ----------
  m3: {
    step: '항해 3 / 4', title: '안개 속의 뗏목', start: [4, 2], heading: 45, storm: 0.4, sky: 'fog', fog: true, wind: [-0.012, 0.005],
    limit: 6, travel: 2, fuel: 8.4, people: 12, slope: 2, orderText: '오른쪽 1칸에 위로 2칸', report: true, scene: 'rescue',
    tool: { name: '모래시계', text: '남은 시간을 잰다', el: '.hm-clock' },
    route: [{ x: 7, y: 8, name: '뗏목 (7, 8)', hidden: true }],
    // 뗏목은 물살에 밀려 (8, 7)에 가 있다 (안개 속이라 가까이 가야 보인다). 지도에는 처음 들은 자리 (7, 8)로 그린다
    marks: [{ kind: 'rafts', x: 8, y: 7, map: [7, 8], name: '뗏목 (7, 8)', color: '#ffb3a8', hideInFog: true, goal: true }],
    // (5, 4)쯤에서: 뗏목이 밀렸다는 소식. 그 자리에서 기울기를 다시 정한다
    events: [{ x: 5, from: [5, 4], goal: [8, 7], a: 1, goalName: '뗏목 (8, 7)',
      say: { who: 'radio', name: '뗏목의 선원', text: '물살에 밀린다! 지금은 (8, 7)이다!' },
      text: '뗏목이 <b>(8, 7)</b>로 밀렸다. 우리는 지금 (5, 4). 오른쪽 3칸, 위로 3칸이다.<br>오른쪽 <b>1칸</b>에 위로 몇 칸?', opts: ['위로 1칸', '위로 2칸', '위로 3칸'], ok: 0,
      tease: '오른쪽으로 3칸이니까 계단이 3개다. 계단 3개로 모두 3칸 올라가면, 계단 하나는 위로 몇 칸?', reveal: '3 ÷ 3 = 1. 오른쪽 1칸에 위로 1칸이다!',
      after: { who: 'gyeol', text: '새 길입니다. 오른쪽 1칸에 위로 1칸!' } }],
    brief: [
      G('셋째 장. "보물은 안개 바다 너머에."'),
      N('뗏목의 선원', '살려 줘! 여기는 (7, 8)! 뗏목이 가라앉는다!'),
      N('뗏목의 선원', '선장이 "감으로 금방 온다"더니 안 와!'),
      J('안개다. 앞이 하나도 안 보여.'),
      J('숫자 하나만 불러 줘. 그대로 몰게.'),
    ],
    recall: { when: '3년 전 · 등대 계단', fig: 'stairs', lines: [
      Object.assign(T('안개가 껴서 앞이 안 보이면, 길을 어떻게 알려 줄까? 이 계단을 봐라.', 0), { pic: P1_STAIR }),
      Object.assign(K('계단이 두 개예요. 옆으로 모두 2칸, 위로 모두 6칸이에요.', 0), { pic: P1_STAIR }),
      Object.assign(T('그래. 계단 두 개는 높이가 똑같단다. 그럼 한 개만 알면 되지.', 1), { pic: P1_STAIR }),
      K('6칸을 둘로 똑같이 나누면… 옆으로 1칸 갈 때 위로 3칸이에요!', 2),
      T('맞다. 1칸 가고 3칸 오르고, 또 1칸 가고 3칸 오른다.', 2),
      T('눈을 감아도 “1칸에 3칸”만 지키면 꼭대기에 닿는단다.', 3),
      K('길을 전부 말하지 않아도, 숫자 하나면 되네요!', 3),
    ], sum: '옆으로 1칸 갈 때 위로 몇 칸인지. 그 숫자 하나면 길을 안다!' },
    control: { tell: '뗏목까지 오른쪽 3칸, 위로 6칸이다.<br>오른쪽 1칸마다 계단이 하나니까 계단은 3개.<br>6 ÷ 3 = 2. 한 계단에 <b>위로 2칸</b>이다.', type: 'course', target: { x: 7, y: 8 }, init: 1,
      mission: '레드는 앞이 안 보인다. <b>오른쪽으로 1칸 갈 때 위로 몇 칸</b> 가야 뗏목에 닿을까? 숫자 하나로 알려 줘라.',
      prompt: '뗏목까지 오른쪽 3칸, 위로 6칸! ＋를 눌러 계단 높이를 바꿔 봐라.',
      steps: ['먼저 뗏목까지 세자. 오른쪽으로 3칸, 위로 6칸이다!', '오른쪽 1칸마다 계단이 하나다. 3칸이니까 계단은 3개!', '계단 3개는 높이가 똑같다. 셋을 다 오르면 모두 6칸이다.', '6칸을 계단 3개에 똑같이 나누면, 한 계단은 위로 몇 칸이냐?'] },
    order: [G('오른쪽 1칸에 위로 2칸. 안 보여도 이 숫자만 지키면 뗏목에 닿습니다.'), J('1칸에 2칸. 알았다. 네 숫자에 배를 건다.')],
    pilotMission: '안개라 <b>빛 계단</b>만 보인다. 뱃머리를 돌려 <b>방향 눈금</b>을 "오른쪽 1칸에 위로 2칸"에 맞추고, 계단을 따라가라.',
    run: [
      { t: 0.02, who: 'seojin', text: '안 보인다. 돛 활짝! <kbd data-key="up"></kbd>' },
      { at: 0.8, who: 'dot', text: '소리 난다! 가깝다! 다 왔다!' },
      { left: 1.5, who: 'dot', text: '뗏목이 가라앉는다! 빨리!' },
    ],
    arrive: [J('뗏목이다! 줄 던져!'), D('열두 명! 다 있다! 줄 잡아라!'), N('구조된 선원', '고맙다! 이건 선장이 못 읽던 넷째 장이야.'), N('구조된 선원', '바위 사이, 빨간 깃발 두 개를 지나는 길 하나뿐이야.')],
    fail: { time: D('늦었다! 뗏목이 떠내려갔다! 다시!'), fuel: D('돛이 찢어졌다! 길이 휘었다. 1칸에 2칸, 다시!'), reef: D('바위에 걸렸다! 다시!') },
  },

  // ---------- 시작 높이(y절편), 일차함수 ----------
  duel: {
    step: '결투', title: '까마귀호를 멈춰라', start: [-5.6, -2.4], heading: 8, storm: 0.3, sky: 'gold', wind: [0, 0],
    limit: 9, travel: 2, tscale: 0.25, fuel: 99, steady: true,
    tool: { name: '기울기 자', text: '1칸에 몇 칸인지 잰다', el: '#compass' },
    route: [{ x: -4, y: -1.8, name: '까마귀호' }],
    marks: [],
    // 까마귀호는 늘 오른쪽으로, 곧은 길 세 구간을 달린다. 돛을 맞을 때마다 기울기를 바꾼다: 1 → −1 → 2
    duel: { hp: 4, x: -4, y: -1.8, slopes: [1, -1, 2, -2], name: '까마귀호' },
    control: { type: 'none' },
    brief: [
      N('로카 선장', '이 반쪽은 내 거다! 잡을 수 있으면 잡아 봐라!'),
      J('도망간다! 돛만 맞혀서 세우자.'),
      G('대포는 옆으로만 나갑니다. 옆에 나란히 서야 해요.'),
      G('까마귀호 앞에 깔리는 붉은 계단을 보세요. 1칸에 몇 칸인지 읽을 수 있어요.'),
      D('로카가 오르는 만큼 우리도 올라가자! 그럼 사이가 안 변한다. 나란히!'),
    ],
    order: [J('로카가 1칸에 몇 칸으로 가는지 불러 줘. 똑같이 맞춘다!'), G('붉은 계단 하나만 세면 됩니다. 오른쪽 1칸에 위로 몇 칸, 아래로 몇 칸!'), G('돛을 네 번 맞히면 멈출 겁니다!')],
    pilotMission: '① 붉은 계단을 보고 <b>1칸에 몇 칸</b>인지 고른다.<br>② 빛 계단을 따라 로카와 나란히 달린다.<br>③ "쏴라!"가 뜨면 <kbd data-key="fire"></kbd>! 네 번 맞히면 이긴다.',
    run: [
      { t: 0.05, who: 'seojin', text: '따라붙었다! 옆에 붙는다!' },
      { left: 2, who: 'seojin', text: '해가 진다! 지금 잡아야 해!' },
    ],
    arrive: [N('로카 선장', '으악! 내 돛! 내 멋진 검은 돛!'), D('멈췄다! 까마귀호 멈췄다!'), N('로카 선장', '…졌다. 이번만이다! 이번만!'), J('하하! 같이 가자, 로카. 보물은 먼저 닿는 쪽 거야.')],
    fail: { time: D('놓쳤다! 로카와 같은 기울기로 달려야 옆에 붙는다! 다시!'), fuel: D('다시!'), reef: D('다시!') },
  },
  m4: {
    step: '항해 4 / 4', title: '바위 사이 바닷길', start: [3, 7], heading: 198, storm: 1, sky: 'storm', wind: [0.018, -0.012],
    limit: 8.5, travel: 1.5, fuel: 15.5, people: 0, water: true, slope: -2, orderText: '오른쪽 1칸에 아래로 2칸', report: true, scene: 'cave',
    tool: { name: '기울기 자', text: '길 입구 (0, 6)에 금색 빛기둥이 섰다', el: '#compass' },
    // 바위 줄은 길에서 옆으로 1.4칸쯤 떨어져 있다 (빛 계단의 모서리가 바위에 닿지 않게)
    reef: [[-0.6, 4], [2.4, -2], [2.7, -3.1], [5.5, -3.1], [5.6, -2], [1.8, 5.6]],
    route: [
      { x: 0, y: 6, r: 0.5, name: '길 입구 (0, 6)', beacon: true, cpName: '길 입구', hint: '먼저 <b>길 입구 (0, 6)</b>으로', say: { who: 'dot', text: '입구다! 뱃머리를 <b>왼쪽으로 (←)</b> 크게 돌려라! 빛 계단을 따라 깃발로!' } },
      { x: 4, y: -2, name: '보물 동굴 (4, −2)' },
    ],
    marks: [
      { kind: 'buoy', x: 1, y: 4, name: '깃발 (1, 4)', color: '#ff9d9d' }, { kind: 'buoy', x: 3, y: 0, name: '깃발 (3, 0)', color: '#ff9d9d' },
      { kind: 'island', x: 4.3, y: -2.62, r: 0.36, h: 0.5, map: [4, -2] },
    ],
    saves: [{ x: 3, y: 0, r: 0.55, name: '둘째 깃발' }],
    // 수로 한가운데에서 돌풍 한 번: 뱃머리가 돌아간다. 같은 기울기로 다시 맞춘다
    events: [{ x: 1.7, kick: 0.38, say: { who: 'seojin', text: '돌풍이다! 뱃머리가 돌아갔다! 다시 1칸에 아래로 2칸!' } }],
    rival: { from: [8.6, 4.5], to: [5.7, -1.3], name: '까마귀호' },
    brief: [
      D('보물섬 (4, −2)! 둘레는 전부 바위!'),
      N('구조된 선원', '깃발은 (1, 4)와 (3, 0). 그 둘을 잇는 곧은 길로만 가.'),
      N('로카 선장', '으하하! 돛은 기웠다! 감이 돌아왔다!'),
      J('폭풍이 온다. 길을 딱 맞게 불러 줘, 길잡이.'),
    ],
    recall: { when: '3년 전 · 선장실', fig: 'thread', lines: [
      T('못 두 개에 실을 팽팽하게 걸었다. 두 못을 지나는 곧은 길은 하나뿐이다.', 0),
      K('못이 하나면 실이 빙빙 돌 텐데, 둘이니까 딱 멈추네요!', 0),
      T('그럼 이 길은 어디서 시작했을까? 실을 뒤로, 벽까지 늘려 보자.', 1),
      K('앞으로 1칸 가면 1칸 내려가요. 거꾸로 가면… 1칸 올라가요!', 2),
      T('그렇지. 왔던 길을 되돌아가니 거꾸로 되는 거란다.', 2),
      K('못 높이가 3이고 벽까지 2칸이니까, 2칸 올라가면 높이 5예요!', 3),
      T('벽에 닿은 그 높이 5를 <b>시작 높이</b>라고 하자.', 3),
      T('이제 못이 없어도 된다. “5에서 시작, 1칸에 1칸 아래로.” 똑같은 길이지?', 3),
    ], sum: '못 두 개 대신, 시작 높이와 1칸에 몇 칸만 말해도 같은 길이 된다!', words: [['시작 높이', '세로줄(옆으로 0칸)에서 길의 높이']] },
    control: { tell: '깃발 사이는 오른쪽 2칸, 아래로 4칸.<br>4 ÷ 2 = 2. 1칸에 <b>아래로 2칸</b>이다.<br>첫 깃발에서 왼쪽 1칸 되돌아가면 2칸 올라간다. 4 + 2, 시작 높이는 <b>6</b>.', type: 'channel', buoys: [[1, 4], [3, 0]], init: { a: 0, b: 2, a2: -1 }, entry: [0, 6], goal: [4, -2],
      mission: '빨간 깃발 두 개를 잇는 곧은 길이다. <b>오른쪽으로 1칸 갈 때 아래로 몇 칸</b> 내려가야 할까?',
      prompt: '깃발 사이는 오른쪽 2칸, 아래로 4칸! −를 눌러 계단을 아래로 내려 봐라.',
      steps: ['첫 깃발 (1, 4)에서 둘째 깃발 (3, 0)까지 세어 보자!', '앞 숫자가 1에서 3이 됐다. 오른쪽으로 2칸, 계단은 2개!', '뒤 숫자는 4에서 0이 됐다. 계단 2개로 모두 4칸 내려간다.', '4칸을 계단 2개에 똑같이 나누면, 한 계단은 아래로 몇 칸이냐?'],
      mission2: '선 하나로 길을 긋자. <b>시작 높이</b>와 <b>1칸에 몇 칸</b>을 바꿔서, 선이 깃발 둘을 모두 지나게 해라. 그러면 보물섬도 저절로 지난다!',
      prompt2: '1칸에 몇 칸은 아까 알아냈다! 그것부터 맞추고, 시작 높이를 올려 봐라.',
      steps2: ['손잡이가 둘이다. 하나는 아까 알아냈다! 1칸에 <b>아래로 2칸</b>.', '이제 시작 높이. 선이 금색 세로줄에 닿은 곳의 높이를 찾는다.', '첫 깃발 (1, 4)는 세로줄에서 오른쪽 1칸. 왼쪽으로 1칸 되돌아가자!', '앞으로 가면 2칸 내려가니까, 되돌아가면 거꾸로 2칸 올라간다.', '깃발 높이 4에서 2칸 올라가면 높이가 얼마냐? 그게 시작 높이다!'] },
    order: [G('시작 높이가 6이니, 입구는 등대에서 곧장 위로 6칸. (0, 6)입니다.'), G('거기서부터 오른쪽 1칸에 아래로 2칸입니다.'), J('입구 (0, 6). 1칸에 아래로 2칸. 들어간다!')],
    pilotMission: '먼저 <b>길 입구 (0, 6)</b>. 그다음 <b>오른쪽 1칸에 아래로 2칸</b>을 지키며 깃발을 따라가라.',
    run: [
      { at: 0.04, who: 'seojin', text: '입구로 간다. 돛 활짝!' },
      { at: 0.55, who: 'radio', name: '로카 선장', text: '바위 사이로?! 제정신이냐!' },
      { at: 0.9, who: 'dot', text: '동굴이 코앞이다! 끝까지 1칸에 아래로 2칸!' },
      { left: 4.2, who: 'dot', text: '동굴에 물이 차오른다! 물높이를 봐라!' },
      { left: 2, who: 'dot', text: '동굴 입구가 반 넘게 잠겼다! 서둘러!' },
      { left: 0.8, who: 'dot', text: '로카가 따라붙는다! 빨리!' },
    ],
    arrive: [
      J('동굴에 댔다!'),
      G('상자가 있습니다. …열립니다.'),
      G('나침반입니다. 그리고 편지… 선장님 글씨입니다.'),
      N('로카 선장', '…졌다! 내 감이 숫자한테 졌다! 으아아!'),
    ],
    fail: { time: D('늦었다! 까마귀호가 먼저 닿았다!'), fuel: D('돛이 찢어졌다! 입구까지 돌아서 갔다. 곧게 다시!'), reef: D('바위에 걸렸다! 방향 눈금을 1칸에 아래로 2칸에 맞춰라!'), reef0: D('바위에 걸렸다! 먼저 길 입구 (0, 6)으로 가야 한다!') },
  },
};

// 항해를 끝낼 때마다 얻는 물건
const ITEMS = {
  pin: { name: '지도 핀', concept: '좌표', line: '숫자 두 개로 자리를 알려 준다. 앞 숫자는 옆으로, 뒤 숫자는 위로 몇 칸. −가 붙으면 반대로 왼쪽, 아래다.' },
  watch: { name: '모래시계', concept: '정비례', line: '1분마다 똑같이 2칸씩 가면, 시간이 2배일 때 간 칸도 2배다. 2분에 4칸, 4분에 8칸.' },
  gauge: { name: '기울기 자', concept: '기울기', line: '오른쪽으로 1칸 갈 때 오르거나 내려가는 칸 수. 칸 수가 많을수록 가파르다. 내려가는 길에는 −를 붙인다.' },
  key: { name: '별빛 나침반', concept: '일차함수', line: '어디서 시작하나(시작 높이), 1칸에 몇 칸 가나(기울기). 둘만 알면 곧은 길 하나가 정해진다. 교과서에서는 시작 높이를 y절편이라고 부른다.' },
};

// 일지에 쌓이는 "옛 뱃사람의 기록". 사실 확인을 거친 것만 싣는다.
const RECORDS = {
  coord: { title: '숫자 두 개로 세계를', year: '150년경, 알렉산드리아',
    body: '프톨레마이오스라는 학자는 세계 약 8,000곳의 자리를 숫자 두 개로 적었다. 위아래 자리는 위도, 옆 자리는 경도다. 옆 자리는 \'행운의 섬\'에서부터 세었다. 그 섬이 0이었던 셈이다.',
    link: '우리는 등대를 0으로 놓고 (−4, 2)를 찾았다. 똑같은 방법이다.' },
  ratio: { title: '2만 파운드짜리 시계', year: '1761년, 대서양',
    body: '바다에서 내 자리를 아는 방법을 찾으려고 영국이 상금 2만 파운드를 걸었다. 해리슨의 시계가 훌륭한 답이 되었다. 지구는 1시간에 15도씩 돈다. 그래서 배와 항구의 시간이 2시간 다르면, 15도씩 2번, 30도 떨어진 것이다.',
    link: '1시간에 15도씩, 우리 배는 1분에 2칸씩. 똑같이 늘어나니 둘 다 정비례다.' },
  slope: { title: '피라미드의 기울기', year: '기원전 1550년경, 이집트',
    body: '약 3,500년 전 이집트 문제집의 56번은 피라미드가 얼마나 기울었는지 묻는다. 1큐빗(옛 이집트에서 길이를 재던 단위) 오를 때 안쪽으로 얼마나 들어가는가. 우리는 옆으로 1칸 갈 때 위로 몇 칸인지 재고, 이집트에서는 위로 1칸 갈 때 옆으로 몇 칸인지 쟀다. 위로 1칸 가는 동안 옆으로 2칸 가면 완만하고, 옆으로 반 칸만 가면 가파르다. 그래서 이 숫자는 작을수록 가파르다.',
    link: '안개 속에서 부른 "1칸에 2칸"처럼, 얼마나 가파른지를 숫자 하나로 말한 것이다.' },
  intercept: { title: '겹치면 안전하다', year: '1763년, 영국 리버풀',
    body: '항구에는 높이가 다른 등불 두 개를 앞뒤로 세운다. 배에서 볼 때 두 등불이 위아래로 겹쳐 보이면, 안전한 길 위에 있다는 뜻이다. 점 2개를 지나는 곧은 길은 하나뿐이라서, 그 길을 벗어나면 두 등불도 어긋나 보인다.',
    link: '깃발 두 개로 바닷길 하나를 정한 것과 같다.' },
  function: { title: '식이 선이 된 날', year: '1637년 무렵',
    body: '1637년 데카르트는 식을 그림으로 그릴 수 있다는 것을 보여 주었다. 페르마도 따로 같은 생각을 했고, 일차식(제곱이 없는 식)의 점을 찍으면 곧은 줄이 된다고 적었다. \'함수\'라는 말은 1673년 라이프니츠가 처음 썼다. 그때 뜻은 지금과 조금 달랐다.',
    link: '시작 높이와 기울기로 바닷길을 식 하나로 쓴 것, 그게 일차함수다.' },
};

const SJ = { radio: true, face: 'seojin', name: '레드 · 키잡이' };
const SJS = { radio: true, face: 'seojin_shout', name: '레드 · 키잡이' };   // 외치는 얼굴
const SJL = { radio: true, face: 'seojin_laugh', name: '레드 · 키잡이' };   // 웃는 얼굴
const RK = { radio: true, face: 'roka', name: '로카 선장 · 까마귀호' };
const RKA = { radio: true, face: 'roka_angry', name: '로카 선장 · 까마귀호' }; // 분한 얼굴
const RKC = { radio: true, face: 'roka_cry', name: '로카 선장 · 까마귀호' };   // 우는 얼굴
const OFF = { radio: false };

// { cut: 'chest' } 는 assets/cuts/cut_chest.webp 를 화면 가득 띄운다. { cut: null } 로 내린다.
const STORY = [
  // ===== 프롤로그: 거북 항구 마을 =====
  { bg: 'village' }, { bgm: null }, { show: { gyeol: null, dot: null } },
  { say: '', text: '산호 바다, 거북 항구 마을. 해 지기 40분 전.' },
  { bgm: 'adventure' },
  { cut: 'memory', img: 'assets/characters/recall_duo.webp' },
  { say: 'gyeol', face: 'focus', text: '3년 전 선장님의 말. "숫자를 다 읽으면, 지도 끝에서 만나자."' },
  { cut: null },
  { show: { gyeol: 'base', dot: 'base' } },
  { say: 'gyeol', face: 'base', text: '지도는 네 장으로 찢겼고, 제 손엔 첫 장뿐입니다.' },
  RK,
  { say: 'roka', text: '으하하! 넷째 장은 내가 주웠다! 바다는 감이다, 꼬마!' },
  OFF,
  { bg: 'harbor' },
  { say: 'dot', face: 'alert', text: '해 지면 동굴이 물에 잠긴다! 40분 남았다!' },
  SJS,
  { say: 'seojin', text: '키는 내가 잡는다. 길은 네가 불러! 닻 올려라!' },
  OFF, { helm: 'intro' },
  { card: { kicker: '1장', title: '해 지기 전에', sub: '길잡이 핀 화이트, 키잡이 레드, 그리고 블랙 포테이토호' } },

  // ===== 항해 1: 좌표 =====
  { checkpoint: 'm1', bg: 'deck', bgm: 'adventure', show: { gyeol: 'focus', dot: 'base' } },
  { say: 'dot', face: 'alert', text: '돛 버팀은 돛이 버티는 힘! 달리면 조금씩 준다! 빙 돌아가면 더 준다!' },
  OFF, { helm: 'm1' }, { rescued: 1 }, { checkpoint: 'm1b', post: true, bg: 'deck', bgm: 'adventure', show: { gyeol: 'smile', dot: 'happy' }, rescued: 1 },
  { cut: 'chest' },
  { say: 'gyeol', face: 'smile', text: '숫자 두 개로 자리를 불렀더니, 진짜 상자가 있었습니다.' },
  { say: 'dot', face: 'happy', text: '자리를 알려 주는 숫자 두 개! 이름은 <b>좌표</b>! 좌표!' },
  { cut: null },
  SJ,
  { say: 'seojin', text: '앞 숫자는 옆으로, 뒤 숫자는 위로. 순서를 바꾸면 딴 섬으로 가겠네.' },
  { say: 'dot', face: 'happy', text: '−는 반대쪽! 앞 숫자에 −가 붙으면 왼쪽! 뒤 숫자에 붙으면 아래!' },
  RKA,
  { say: 'roka', text: '여긴 어디냐! 섬이 왜 없지! 감이 오늘 쉬는 날인가!' },
  { say: 'dot', face: 'happy', text: '감! 감! 어제는 감으로 갯벌에 박혔다!' },
  OFF,
  { item: 'pin' }, { record: 'coord', quiet: true },

  // ===== 항해 2: 정비례 =====
  { checkpoint: 'm2', bg: 'deck', bgm: 'adventure', show: { gyeol: 'focus', dot: 'base' }, rescued: 1 },
  OFF, { helm: 'm2' }, { rescued: 2 }, { checkpoint: 'm2b', post: true, bg: 'deck', bgm: 'adventure', show: { gyeol: 'base', dot: 'base' }, rescued: 2 },
  { say: 'gyeol', face: 'base', text: '우리 배는 1분에 2칸, 2분에 4칸, 4분에 8칸을 갔습니다.' },
  { say: 'gyeol', text: '1분마다 똑같이 2칸씩 가니까, 시간이 2배면 간 칸도 2배가 됩니다.' },
  SJ,
  { say: 'seojin', text: '진짜 읽네, 그 숫자. 좋아, 오늘부터 한 팀이다.' },
  OFF,
  { say: 'dot', face: 'happy', text: '하나가 2배면 다른 것도 2배, 3배면 3배! 이름은 <b>정비례</b>!' },
  { board: { title: '시간이 2배면 칸도 2배', rows: [
    { t: '우리 배는 1분마다 2칸씩 갔다', f: '1분 2칸, 2분 4칸' },
    { t: '4분이면? 2칸을 4번 더한다', f: '2 × 4 = 8칸' },
    { t: '시간이 2배가 되니 칸도 2배가 됐다', f: '2분 4칸 → 4분 8칸' },
    { t: '몇 분이든 2에 곱하면 된다. 그 시간을 x라고 쓰면', f: '간 칸 = 2 × x', up: true },
    { t: '간 칸을 y라고 쓰면. 앞에서 한 말과 똑같다', f: 'y = 2 × x', up: true }],
    sum: { one: '1분마다 똑같이 가면, 시간이 2배, 3배일 때 간 칸도 2배, 3배가 된다.', words: [['정비례', '하나가 2배, 3배면 다른 것도 2배, 3배']], life: '100원짜리 사탕은 2개에 200원, 4개에 400원. 사탕 수와 값은 정비례다.', tip: '같이 커진다고 다 정비례는 아니다. 나 5살, 형 8살이라 하자. 내가 10살이면 형은 13살이다. 나는 2배인데 형은 2배가 아니다.' } } },
  RKA,
  { say: 'roka', text: '감이 말한다, 실버호는 이쪽…! 어? 왜 아까 그 항구지?!' },
  { say: 'dot', face: 'happy', text: '한 바퀴 돌았다! 뱅글뱅글! 제자리!' },
  OFF,
  { item: 'watch' }, { record: 'ratio', quiet: true },

  // ===== 항해 3: 기울기 =====
  { checkpoint: 'm3', bg: 'deck', bgm: 'tense', show: { gyeol: 'focus', dot: 'alert' }, rescued: 2 },
  OFF, { helm: 'm3' }, { rescued: 3 }, { checkpoint: 'm3b', post: true, bg: 'decksun', bgm: 'tense', show: { gyeol: 'smile', dot: 'happy' }, rescued: 3 },
  { cut: 'rescue' },
  { say: 'seojin', text: '숫자 하나만 믿고 왔다. 진짜 닿았네.' },
  { say: 'gyeol', face: 'smile', text: '안개 속에서도 숫자는 길을 잃지 않습니다.' },
  { cut: null },
  { say: 'gyeol', face: 'base', text: '우리가 쓴 숫자는 오른쪽 1칸 갈 때 위로 오르는 칸 수였습니다.' },
  { say: 'dot', face: 'happy', text: '이름은 <b>기울기</b>! 길이 얼마나 기울었는지 말해 주는 숫자다!' },
  { say: 'gyeol', face: 'smile', text: '처음 길은 2, 나중 길은 1. 1칸에 더 많이 오르는 2가 더 가파릅니다.' },
  { item: 'gauge' }, { record: 'slope', quiet: true },

  // ===== 결투: 로카가 넷째 장을 반쪽 찢어 들고 튄다 =====
  { checkpoint: 'duel', bg: 'decksun', bgm: 'adventure', show: { gyeol: 'surprised', dot: 'alert' }, rescued: 3 },
  RKA,
  { say: 'roka', text: '잠깐! 그 넷째 장은 내가 주운 거다! 내놔!' },
  { cut: 'tear' },
  { say: 'roka', text: '찌이익! 반쪽은 가져간다! 감으로 달리면 내가 제일 빠르다!' },
  { say: 'dot', face: 'alert', text: '찢었다! 지도를 반으로 찢었다!' },
  { cut: null },
  SJS,
  { say: 'seojin', text: '선원 열두 명을 구해 줬더니 지도를 찢어 가?! 쫓는다!' },
  OFF,
  { say: 'gyeol', face: 'focus', text: '나란히 달리면 화면 위쪽의 빛나는 막대가 점점 찹니다. 다 차면 쏘세요.' },
  { helm: 'duel' }, { checkpoint: 'duelb', post: true, bg: 'decksun', bgm: 'adventure', show: { gyeol: 'smile', dot: 'happy' }, rescued: 3 },
  { cut: 'roka' },
  { say: 'roka', text: '내 돛! 구멍이 숭숭! 바람이 다 샌다! 으아아!' },
  { say: 'dot', face: 'happy', text: '나란히 서니 맞았다! 나란히!' },
  { cut: null },
  { say: 'gyeol', face: 'smile', text: '로카가 1칸에 2칸 오를 때 우리도 2칸 올랐습니다. 그래서 사이가 늘 그대로였죠.' },
  { say: 'gyeol', face: 'base', text: '이렇게 다른 자리에서 떠나도 기울기가 같으면, 두 길은 나란히 갑니다. 만나지 않아요.' },
  { say: 'dot', face: 'happy', text: '내려가는 길은 어떻게 쓰나? −를 붙인다! 1칸에 아래로 2칸이면 기울기 −2!' },
  RKC,
  { say: 'roka', text: '…반쪽은 돌려준다. 밥풀로 붙여라! 흥!' },
  { say: 'gyeol', face: 'base', text: '반쪽 두 개가 딱 맞습니다. 넷째 장, 다시 한 장입니다.' },
  OFF,

  // ===== 항해 4: 시작 높이와 일차함수 =====
  { checkpoint: 'm4', bg: 'decksun', bgm: 'tense', show: { gyeol: 'focus', dot: 'alert' }, rescued: 3 },
  OFF, { helm: 'm4' }, { rescued: 4 }, { checkpoint: 'm4b', post: true, bg: 'cave', bgm: 'dawn', show: { gyeol: 'smile', dot: 'happy' }, rescued: 4 },
  { bgm: 'dawn' }, { bg: 'cave' },
  { cut: 'cave' },
  { say: 'dot', face: 'happy', text: '금이다! 번쩍번쩍! 눈이 부시다!' },
  { say: 'seojin', text: '…이걸 전부, 선장님이 너 찾으라고 남긴 거냐.' },
  { cut: 'compass' },
  { say: 'gyeol', face: 'surprised', text: '별빛 나침반. 바늘 대신 별이 떠 있습니다.' },
  { say: 'dot', face: 'alert', text: '편지다! 편지가 더 있다! 길다!' },
  { cut: 'letter' },
  { say: 'gion', text: '"핀. 이걸 읽고 있다면, 너는 숫자로 길을 부르는 길잡이가 됐구나."' },
  { say: 'gion', text: '"말없이 떠나 미안하다. 답 대신 지도를 남겼다."' },
  { say: 'gion', text: '"네가 읽어 낼 줄 알았으니까."' },
  { say: 'gion', text: '"곧은 길은 여기까지다. 진짜 바다는 길이 휜다. 그 끝에서 기다리마."' },
  { say: 'gyeol', face: 'focus', text: '…선장님. 다 읽었습니다. 그러니까, 꼭 갑니다.' },
  { say: 'dot', face: 'base', text: '…핀이 운다. 도트는 못 본 걸로 한다.' },
  { cut: null },
  { board: { title: '길 하나를 말과 셈으로', fig: P1_TANK, rows: [
    { t: '물이 6컵 든 통에서 1분에 2컵씩 샌다', f: '6, 4, 2, 0' },
    { t: '3분 뒤에는? 6에서 2를 3번 뺀다. 곱하기를 먼저 한다!', f: '6 − 2 × 3 = 0' },
    { t: '바닷길도 똑같다. 높이 6에서 1칸마다 2칸씩 내려간다', f: '6, 4, 2, 0, −2', fig: P1_LINE },
    { q: '−2는 0보다 2칸 아래다. 보물 동굴은 옆으로 4칸, 높이 −2였다. 한 칸 더 가서 <b>옆으로 5칸</b>이면 높이는?', opts: ['−4', '4', '−2'], ok: 0, tease: '높이 6에서 2칸씩 다섯 번 내려간다. 4, 2, 0, −2, 그다음은?', t: '옆으로 5칸이면 6에서 2를 5번 뺀다', f: '6 − 2 × 5 = −4' },
    { t: '몇 칸이든 이렇게 셈한다. 간 칸을 x라고 쓰면', f: '높이 = 6 − 2 × x', up: true },
    { t: '높이를 y라고 쓰면', f: 'y = 6 − 2 × x', up: true },
    { t: '×를 줄이고 6을 뒤에 쓴다. 뜻은 똑같다', f: 'y = <i>−2</i>x + <u>6</u>', big: true, up: true }],
    sum: { one: '어디서 시작하는지, 1칸마다 몇 칸 변하는지 알면 어느 자리의 높이든 셀 수 있다.', words: [['시작 높이', '세로줄(옆으로 0칸)에서 길의 높이. 여기서는 6'], ['기울기', '옆으로 1칸 갈 때 오르거나 내려가는 칸 수']], life: '10cm 양초가 1시간에 2cm씩 줄면, 3시간 뒤 2 × 3 = 6cm가 녹아서 10 − 6 = 4cm가 남는다.', tip: '물통의 6컵은 처음에 딱 한 번 쓴다. 2컵은 1분이 지날 때마다 또 뺀다.' } } },
  { say: 'dot', face: 'alert', text: '도트는 손가락이 없어서 발가락으로 셌다!' },
  { say: 'gyeol', face: 'base', text: 'x 자리에 간 칸 수만 넣으면 높이가 나옵니다. 식 하나에 길 전체가 들어 있는 거예요.' },
  { say: 'gyeol', face: 'smile', text: '이런 식을 <b>일차함수</b>라고 부릅니다. 1칸마다 똑같이 변하니, 그리면 늘 곧은 길이 됩니다.' },
  { say: 'gyeol', face: 'focus', text: '선장님이 마지막에 알려 주려던 이름입니다.' },
  { item: 'key' }, { record: 'intercept', quiet: true },

  // ===== 에필로그 =====
  { bg: 'sunset' }, { show: { gyeol: 'base', dot: 'base' } },
  { record: 'function', quiet: true },
  { when: { late: true }, say: 'dot', text: '해가 졌다! 물이 무릎까지 찼다! 그래도 건졌다!' },
  { when: { ontime: true }, say: 'dot', text: '해 지기 전에 끝냈다! 끝냈다!' },
  RK,
  { say: 'roka', text: '…꼬마. 내 선원 열두 명, 네가 건졌다며.' },
  RKC,
  { say: 'roka', text: '고맙다. 딱 한 번만 말한다! 다음엔 내가 이긴다!' },
  { say: 'dot', face: 'happy', text: '운다! 로카가 운다! 운다!' },
  { say: 'roka', text: '안 운다! 이건 바닷물이다!' },
  SJL,
  { say: 'seojin', text: '하하하! 바닷물이 눈에서 나오냐!' },
  OFF,
  { bgm: 'shanty' },
  { voyage: [J('블랙 포테이토호, 마을로 돌아간다!'), G('항구는 (−2, −3)입니다.'), J('숫자만 불러. 어디든 데려다준다.'), D('고래다! 고래! 뱃노래 불러라!'), G('선장님. 지도 끝까지 가겠습니다.')] },
  { when: { ontime: true }, cut: 'ending' },
  { when: { late: true }, cut: 'ending_late' },
  { when: { ontime: true }, say: '', text: '해넘이 직전, 거북 항구. 부두가 사람들로 가득했다.' },
  { when: { late: true }, say: '', text: '해는 졌지만, 부두에는 등불이 줄지어 켜져 있었다.' },
  { say: 'dot', face: 'happy', text: '다 나왔다! 온 마을이 다 나왔다!' },
  { say: 'gyeol', face: 'smile', text: '…그런데 편지 뒷면에 지도가 한 장 더 그려져 있습니다.' },
  { say: 'dot', face: 'alert', text: '길이 휘었다! 길이 휘었다!' },
  { say: 'gyeol', face: 'focus', text: '곧은 길이 아닙니다. 휘어진 길을 부르는 숫자가 필요합니다.' },
  { say: 'gyeol', text: '선장님은 그 끝에 있습니다.' },
  SJS,
  { say: 'seojin', text: '좋아. 내일도 해 뜨면 떠난다, 길잡이!' },
  OFF,
  { end: true },
];
