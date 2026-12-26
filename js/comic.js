// 장 끝의 역사 만화. 누를 때마다 칸이 하나씩 열린다.
// 칸: g(격자 자리 '행/열/행끝/열끝', 12열), img·zoom·pos 또는 svg, cap(설명), say(말풍선), fx(효과음 글자), dot(도트 그림)
// 역사 사실의 출처는 docs/history_sources.md
(() => {
  const ink = '#1b0f06', red = '#c4281c', teal = '#0d7a63', T = (t, x, y, s, c, a) => `<text x="${x}" y="${y}" font-size="${s || 24}" fill="${c || ink}" text-anchor="${a || 'middle'}" paint-order="stroke" stroke="#fff8e4" stroke-width="5">${t}</text>`;
  const svg = (w, h, body, bg) => `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid meet" style="background:${bg || '#fff3cf'}"><rect width="${w}" height="${h}" fill="${bg || '#fff3cf'}"/>${body}</svg>`;
  const line = (x, y, u, v, c, w, d) => `<line x1="${x}" y1="${y}" x2="${u}" y2="${v}" stroke="${c || ink}" stroke-width="${w || 3}" stroke-linecap="round"${d ? ` stroke-dasharray="${d}"` : ''}/>`;
  // 1장: 천장의 파리
  const ceiling = () => { const u = 62, ox = 90, oy = 268; let s = ''; for (let i = 0; i <= 5; i++) s += line(ox + i * u, 20, ox + i * u, oy, '#c9a66a', 2); for (let j = 0; j <= 4; j++) s += line(ox, oy - j * u, ox + 5 * u, oy - j * u, '#c9a66a', 2);
    const fx = ox + 4 * u, fy = oy - 3 * u; s += line(ox, oy, ox + 5 * u + 14, oy, ink, 6) + line(ox, oy, ox, 14, ink, 6) + line(ox, oy, fx, oy, red, 9) + line(fx, oy, fx, fy + 22, teal, 9);
    for (let i = 1; i <= 5; i++) s += T(i, ox + i * u, oy + 28, 21); for (let j = 1; j <= 3; j++) s += T(j, ox - 20, oy - j * u + 8, 21);
    s += `<g transform="translate(${fx} ${fy})"><ellipse cx="-13" cy="-13" rx="15" ry="8" fill="#dff1f7" stroke="${ink}" stroke-width="2" transform="rotate(35 -13 -13)"/><ellipse cx="13" cy="-13" rx="15" ry="8" fill="#dff1f7" stroke="${ink}" stroke-width="2" transform="rotate(-35 13 -13)"/><ellipse rx="11" ry="16" fill="${ink}"/><circle cx="-5" cy="-15" r="6" fill="${red}"/><circle cx="5" cy="-15" r="6" fill="${red}"/></g>` + T('(4, 3)', fx + 62, fy + 10, 32, red); return svg(680, 310, s); };
  // 1장: 식이 길이 된다. y = 2x
  const eq = () => { const u = 48, ox = 330, oy = 268; let s = `<rect x="24" y="84" width="180" height="84" rx="14" fill="#fff" stroke="${ink}" stroke-width="4"/>` + T('y = 2x', 114, 140, 42, red) + `<path d="M222 126h50v-16l30 28-30 28v-16h-50z" fill="#f2c14e" stroke="${ink}" stroke-width="4"/>`; for (let i = 0; i <= 5; i++) s += line(ox + i * u, 28, ox + i * u, oy, '#d9be8c', 2) + line(ox, oy - i * u, ox + 5 * u, oy - i * u, '#d9be8c', 2);
    s += line(ox, oy, ox + 5 * u, oy, ink, 5) + line(ox, oy, ox, 24, ink, 5) + line(ox, oy, ox + 2.45 * u, oy - 4.9 * u, teal, 8); [[1, 2], [2, 4]].forEach(([x, y]) => s += `<circle cx="${ox + x * u}" cy="${oy - y * u}" r="9" fill="${red}" stroke="#fff" stroke-width="3"/>` + T(`(${x}, ${y})`, ox + x * u + 18, oy - y * u + 9, 24, ink, 'start')); return svg(620, 310, s); };
  // 2장: 같은 시간마다 1, 4, 9
  const ramp = () => { const X = d => 70 + d * 60, Y = d => 62 + d * 19; let s = `<path d="M50 ${Y(0) + 26}L650 ${Y(9.6) + 26}V300H50Z" fill="#d79a55" stroke="${ink}" stroke-width="5"/>`; [[0, '출발'], [1, '1'], [4, '4'], [9, '9']].forEach(([d, t], i) => { s += `<circle cx="${X(d)}" cy="${Y(d)}" r="19" fill="#a8602a" stroke="${ink}" stroke-width="4"/>` + T(t, X(d), Y(d) - 30, i ? 38 : 22, i ? red : ink); if (i > 1) s += T(i === 2 ? '+3' : '+5', X(i === 2 ? 2.5 : 6.5), Y(i === 2 ? 2.5 : 6.5) - 16, 30, teal); if (i) s += T(`${i}박자`, X(d), Y(d) + 57, 22, '#fff8e4').replace('stroke="#fff8e4"', `stroke="${ink}"`); }); return svg(700, 360, `<g transform="translate(0 42)">${s}</g>`, '#fff8e4'); };
  // 2장: 옆으로 날아간 공
  const para = () => { let s = `<rect x="0" y="84" width="150" height="230" fill="#d79a55" stroke="${ink}" stroke-width="5"/>`; const p = i => [150 + i * 82, 64 + i * i * 13]; let d = 'M' + p(0).join(' '); for (let i = 0.25; i <= 4.2; i += 0.25) d += 'L' + p(i).join(' '); s += `<path d="${d}" fill="none" stroke="${red}" stroke-width="6" stroke-dasharray="4 14" stroke-linecap="round"/>`; for (let i = 0; i <= 4; i++) { const [x, y] = p(i); s += line(x, y, x, 296, '#c9a66a', 2, '3 8') + `<circle cx="${x}" cy="${y}" r="15" fill="#a8602a" stroke="${ink}" stroke-width="4"/>`; } return svg(560, 350, `<g transform="translate(0 40)">${s + line(150, 298, 560, 298, ink, 5)}</g>`, '#e4f4f7'); };
  // 3장: 머리 35, 절반 다리 47
  const legs = () => { let s = ''; const row = (y, n, f) => { for (let i = 0; i < n; i++) s += f(34 + (i % 47) * 13.4, y, i); };
    s += T('머리 35', 34, 48, 30, ink, 'start'); row(78, 35, (x, y) => `<circle cx="${x}" cy="${y}" r="5.4" fill="${teal}" stroke="${ink}" stroke-width="1.5"/>`); s += T('절반 들고 남은 다리 47', 34, 140, 30, ink, 'start'); row(172, 47, (x, y, i) => `<rect x="${x - 4}" y="${y - 13}" width="8" height="26" rx="3" fill="${i < 35 ? '#e0a03a' : red}" stroke="${ink}" stroke-width="1.5"/>`);
    s += `<path d="M498 198v14H652v-14" fill="none" stroke="${red}" stroke-width="5"/>` + T('토끼 둘째 다리 12', 565, 246, 32, red) + T('머리마다 하나씩 짝!', 220, 246, 25); return svg(690, 280, s); };
  // 3장: 벼 문제를 줄로 세우기
  const rice = () => { let s = ''; const rows = [[3, 2, 1, 39], [2, 3, 1, 34], [1, 2, 3, 26]], c = ['#e0a03a', '#8fb14a', '#b98a5a']; ['좋은 벼', '중간 벼', '나쁜 벼', '모두'].forEach((t, i) => s += T(t, [90, 235, 380, 535][i], 42, 24)); rows.forEach((r, j) => { const y = 92 + j * 78; for (let k = 0; k < 3; k++) for (let i = 0; i < r[k]; i++) s += `<rect x="${90 + k * 145 - r[k] * 16 + i * 32 + 9}" y="${y - 26}" width="14" height="52" rx="6" fill="${c[k]}" stroke="${ink}" stroke-width="3"/>`; s += T(r[3], 535, y + 11, 36, red); }); s += T('답은 분수! 좋은 벼 한 단은 9와 4분의 1', 310, 326, 26, '#0d7a63'); return svg(620, 350, s); };
  // 3장: 말 하나면 답이 많다
  const many = () => { let s = T('힌트 하나 · "머리를 더하면 35"', 380, 56, 32); ['꿩 35 토끼 0', '꿩 30 토끼 5', '꿩 23 토끼 12', '꿩 20 토끼 15', '꿩 1 토끼 34', '…'].forEach((t, i) => { const x = 140 + (i % 3) * 240, y = 120 + Math.floor(i / 3) * 78, ok = i === 2; s += `<rect x="${x - 108}" y="${y - 32}" width="216" height="58" rx="12" fill="${ok ? '#ffe08a' : '#fff'}" stroke="${ok ? red : ink}" stroke-width="${ok ? 6 : 3}"/>` + T(t, x, y + 7, 26, ok ? red : ink); });
    s += T('힌트 둘 · "다리를 더하면 94"', 380, 300, 32) + `<path d="M380 322v40" stroke="${ink}" stroke-width="6"/><path d="M362 352l18 24 18-24z" fill="${ink}"/><rect x="190" y="392" width="380" height="84" rx="16" fill="#ffe08a" stroke="${red}" stroke-width="7"/>` + ['bird', 'rabbit'].map((n, i) => `<clipPath id="cmc${i}"><circle cx="${i ? 665 : 95}" cy="434" r="72"/></clipPath><image href="assets/comics/h3_${n}.jpg" x="${i ? 593 : 23}" y="362" width="144" height="144" preserveAspectRatio="xMidYMin slice" clip-path="url(#cmc${i})"/><circle cx="${i ? 665 : 95}" cy="434" r="72" fill="none" stroke="${ink}" stroke-width="5"/>`).join('') + T('꿩 23 토끼 12', 380, 448, 44, red) + T('딱 하나만 남는다!', 380, 528, 32); return svg(760, 570, s); };

  // 4장: 작은 사람과 45도 햇빛. 키 h = 그림자 h
  const man = (x, y, h) => `<g stroke="${ink}" stroke-width="3" stroke-linejoin="round"><path d="M${x - h * 0.08} ${y}V${y - h * 0.3}M${x + h * 0.08} ${y}V${y - h * 0.3}" stroke-width="6"/><path d="M${x - h * 0.13} ${y - h * 0.68}h${h * 0.26}l${h * 0.07} ${h * 0.46}h${-h * 0.4}Z" fill="#fff"/><path d="M${x - h * 0.16} ${y - h * 0.46}h${h * 0.32}" stroke="#2a4fc4" stroke-width="5"/><circle cx="${x}" cy="${y - h * 0.84}" r="${h * 0.16}" fill="#7a4a26"/></g>`;
  const wait = () => { const y = 236, h = 96; let s = line(0, y, 660, y, ink, 4); [[60, 2, '아침', '너무 길다'], [310, 1.5, '조금 뒤', '아직 길다'], [520, 1, '지금!', '키와 똑같다']].forEach(([x, k, a, b], i) => { const c = i === 2 ? red : ink, X = x + h * k; s += line(x, y, X, y, i === 2 ? red : '#5b4a78', 12) + line(x - 24 * k, y - h - 24, X, y, '#e0a03a', 4, '3 10') + man(x, y, h) + T(a, x + h * k / 2 + 8, y - h - 42, 28, c) + T(b, x + h * k / 2, y + 44, 25, c); }); return svg(660, 320, s); };
  // 4장: 피라미드(높이 147 : 밑변 절반 115)와 45도 햇빛. 그림자 끝은 한가운데에서 높이만큼 떨어진다
  const pyr = () => { const y = 392, cx = 262, H = 294, b = 230, t = cx + H, m = 632, h = 84; let s = `<rect y="${y}" width="780" height="220" fill="#f0c46a"/><circle cx="66" cy="66" r="40" fill="#ffd23e" stroke="${ink}" stroke-width="4"/><path d="M${cx - b} ${y}L${cx} ${y - H}L${cx + b} ${y}Z" fill="#e6b265" stroke="${ink}" stroke-width="5" stroke-linejoin="round"/>`;
    s += line(0, y, 780, y, ink, 4) + line(cx + b, y, t, y, '#3b2a55', 14) + line(m, y, m + h, y, '#3b2a55', 14) + line(cx - 62, y - H - 62, t, y, '#e8541e', 5, '4 12') + line(m - 62, y - h - 62, m + h, y, '#e8541e', 5, '4 12') + line(cx, y - H, cx, y, red, 7) + `<path d="M${cx} ${y - 20}h20v20" fill="none" stroke="${red}" stroke-width="4"/>` + man(m, y, h);
    s += T('높이', cx - 42, y - 96, 32, red) + T('내 키', m - 44, y - 34, 24, red) + T('내 그림자', m + h / 2 + 6, y + 40, 24);
    const bar = (a, z, Y, c) => line(a, Y, z, Y, c, 7) + line(a, Y - 12, a, Y + 12, c, 5) + line(z, Y - 12, z, Y + 12, c, 5); s += bar(cx, cx + b, y + 36, teal) + bar(cx + b, t, y + 36, '#3b2a55') + T('밑변의 절반', cx + b / 2, y + 74, 25, teal) + T('밖으로 나온 그림자', cx + b + 92, y + 74, 25, '#3b2a55'); return svg(780, 600, s + T('둘을 더하면 피라미드 높이!', 390, y + 126, 38, red) + T('(해가 한 면을 똑바로 비출 때. 우리가 그린 풀이)', 390, y + 168, 23), '#cfeefb'); };
  // 4장: 3, 4, 5 세모와 네모 조각 9장 + 16장 = 25장
  const tiles = () => { const u = 37, X = 126, Y = 292, g = '#4db8a0', o = '#f2b13c', q = (n, f) => { let r = ''; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) r += `<rect x="${i * u}" y="${j * u}" width="${u}" height="${u}" fill="${f(i, j)}" stroke="${ink}" stroke-width="2.5"/>`; return r; };
    let s = `<g transform="translate(${X - 3 * u} ${Y - 3 * u})">${q(3, () => g)}</g><g transform="translate(${X} ${Y})">${q(4, () => o)}</g><g transform="matrix(0.8 0.6 0.6 -0.8 ${X} ${Y - 3 * u})">${q(5, (i, j) => i < 3 && j < 3 ? g : o)}</g><path d="M${X} ${Y - 3 * u}V${Y}H${X + 4 * u}Z" fill="#fff" stroke="${red}" stroke-width="6" stroke-linejoin="round"/><path d="M${X} ${Y - 15}h15v15" fill="none" stroke="${red}" stroke-width="3"/>`;
    s += T('3', X + 17, Y - 1.35 * u, 26, red) + T('4', X + 1.75 * u, Y - 7, 26, red) + T('5', X + 2 * u + 4, Y - 1.72 * u, 26, red) + T('9장', X - 1.5 * u, Y + 34, 30) + T('16장', X + 4 * u + 42, Y + 2.2 * u, 30) + T('25장', X + 3.5 * u, Y - 3.5 * u + 11, 36, red); return svg(400, 620, s + T('9장 + 16장', 200, 512, 38) + T('= 25장', 200, 566, 46, red)); };

  // 5장: 활과 활시위. 시위의 절반이 뒷날 '사인'이 된다
  const bow = () => { const cx = 90, cy = 250, R = 330, a = 37 * Math.PI / 180, X = cx + R * Math.cos(a), h = R * Math.sin(a); let s = `<path d="M${X} ${cy - h}A${R} ${R} 0 0 1 ${X} ${cy + h}" fill="none" stroke="#8a5a2b" stroke-width="16" stroke-linecap="round"/>`;
    s += line(cx, cy, X, cy - h, '#5b4a78', 5) + line(cx, cy, X, cy + h, '#5b4a78', 5, '10 10') + line(cx, cy, X, cy, ink, 4) + line(X, cy, X, cy + h, '#b9a27a', 7) + line(X, cy, X, cy - h, red, 12) + `<path d="M${X - 20} ${cy}v-20h20" fill="none" stroke="${ink}" stroke-width="3"/><path d="M${cx + 74} ${cy}A74 74 0 0 0 ${cx + 74 * Math.cos(a)} ${cy - 74 * Math.sin(a)}" fill="none" stroke="${teal}" stroke-width="5"/>`;
    s += T('각', cx + 104, cy - 22, 30, teal) + T('활', cx + R + 34, cy + 12, 34, '#8a5a2b') + T('시위의', X - 62, cy - 104, 27, red) + T('절반', X - 52, cy - 70, 27, red); return svg(520, 620, s + T('같은 활이면, 각을 정할 때', 260, 510, 34) + T('시위의 절반도 정해진다!', 260, 560, 38, red)); };

  // 6장: 끊긴 판의 네 갈래, 그리고 세모로 쌓은 수
  const four = () => { let s = T('2 대 1에서 끊겼다. 남은 두 판은?', 300, 44, 30); [['앞선 이', '앞선 이'], ['앞선 이', '뒤진 이'], ['뒤진 이', '앞선 이'], ['뒤진 이', '뒤진 이']].forEach(([a, b], i) => { const y = 100 + i * 72, w = i < 3; s += line(24, 208, 92, y, '#b99a63', 4) + T(a, 152, y + 9, 26) + T(b, 272, y + 9, 26) + '<rect x="350" y="' + (y - 27) + '" width="220" height="54" rx="12" fill="' + (w ? teal : red) + '" stroke="' + ink + '" stroke-width="4"/><text x="460" y="' + (y + 9) + '" font-size="25" font-weight="700" fill="#fff" text-anchor="middle">' + (w ? '앞선 이 승' : '뒤진 이 승') + '</text>'; }); return svg(600, 420, s + T('넷 가운데 셋!', 300, 400, 34, red)); };
  const arw = (x0, y0, x1, y1, c, w) => { const a = Math.atan2(y1 - y0, x1 - x0), k = 24; return line(x0, y0, x1, y1, c, w) + line(x1, y1, x1 - k * Math.cos(a - 0.5), y1 - k * Math.sin(a - 0.5), c, w) + line(x1, y1, x1 - k * Math.cos(a + 0.5), y1 - k * Math.sin(a + 0.5), c, w); };
  const slope = () => { let s = T('그러니 가만히 있다!', 260, 50, 38, red) + '<path d="M60 330L476 110L560 330Z" fill="#ffe2a8" stroke="' + ink + '" stroke-width="5"/>'; const bead = (x, y, c) => { s += '<circle cx="' + x.toFixed(0) + '" cy="' + y.toFixed(0) + '" r="25" fill="' + c + '" stroke="' + ink + '" stroke-width="4"/>'; }; [0, 1, 2, 3].forEach(i => { const t = (i + 0.5) / 4; bead(48 + 416 * t, 308 - 220 * t, '#ff9a4a'); }); [0, 1].forEach(i => { const t = (i + 0.5) / 2; bead(499 + 84 * t, 101 + 220 * t, '#5fc8ff'); }); return svg(600, 420, s + T('비탈 길이가 두 배면 구슬도 두 배. 둘은 비긴다', 300, 390, 28)); };
  const zoom8 = () => { let d = ''; for (let i = 0; i <= 40; i++) d += (i ? 'L' : 'M') + (60 + i * 7) + ' ' + (360 - i * i * 0.18).toFixed(1); const c = 'stroke="' + ink + '" stroke-width="6"'; return svg(600, 420, T('더 짧게, 더 짧게!', 300, 48, 36, red) + '<path d="' + d + '" fill="none" stroke="#1f7ab8" stroke-width="9"/><circle cx="200" cy="288" r="22" fill="none" ' + c + '/>' + line(218, 276, 330, 200, ink, 4) + '<circle cx="440" cy="210" r="118" fill="#fff" ' + c + '/>' + line(364, 289, 516, 131, '#1f7ab8', 15) + line(353, 300, 527, 120, '#d49a00', 5) + T('크게 보면 곧다', 440, 372, 30)); };
  const para7 = () => { const o = [90, 210], a = [330, 90], b = [330, 330], c = [570, 210]; return svg(660, 420, '<path d="M90 210L330 90L570 210L330 330Z" fill="#fff3cf"/>' + line(...a, ...c, '#b99a63', 4) + line(...b, ...c, '#b99a63', 4) + arw(...o, ...a, '#1f7ab8', 9) + arw(...o, ...b, '#d8690e', 9) + arw(...o, c[0] - 6, c[1], '#d49a00', 13) + T('한 힘', 180, 120, 30, '#1f7ab8') + T('다른 힘', 176, 320, 30, '#d8690e') + T('함께 가는 길', 350, 190, 34, red)); };
  const tri = () => { let s = ''; const row = [[1], [1, 1], [1, 2, 1], [1, 3, 3, 1], [1, 4, 6, 4, 1]]; row.forEach((r, i) => r.forEach((v, k) => { const x = 210 + (2 * k - i) * 42, y = 60 + i * 88; if (i < 4) s = line(x, y, x - 42, y + 88, '#c9a66a', 4) + line(x, y, x + 42, y + 88, '#c9a66a', 4) + s; })); row.forEach((r, i) => r.forEach((v, k) => { const x = 210 + (2 * k - i) * 42, y = 60 + i * 88; s += '<circle cx="' + x + '" cy="' + y + '" r="31" fill="' + (v === Math.max(...r) ? '#ffd76a' : '#fff') + '" stroke="' + ink + '" stroke-width="4"/>' + T(v, x, y + 12, 34); })); return svg(420, 620, s + T('이웃한 둘을 더하면', 210, 520, 34) + T('아래 수가 된다!', 210, 572, 38, red)); };

  const P = 'assets/comics/', B = (t, x, y, tail, more) => Object.assign({ t, x, y, tail }, more), F = (t, x, y, r, c, s) => ({ t, x, y, r, c, s });
  window.COMICS = {
    ch1: { title: '늦잠꾸러기와 파리', pages: [
      [{ g: '1/1/2/8', img: P + 'h1_school.jpg', pos: '0 6%', capB: true, cap: '400년쯤 전, 프랑스의 어느 학교. 새벽 5시.', say: [B('르네는 왜 안 일어나?', 58, 34, 'l')], fx: [F('땡땡땡!', 84, 14, 8, '#ffd23e', 52), F('하암…', 12, 12, -8, '#9fe0ff', 36)] },
        { g: '1/8/2/13', img: P + 'h1_school.jpg', zoom: 2, pos: '100% 66%', say: [B('몸이 약해서 11시까지 자도 된대!', 34, 19, 'l')], fx: [F('쿨쿨…', 76, 78, -8, '#9fe0ff', 46)] },
        { g: '2/1/3/8', img: P + 'h1_bed.jpg', zoom: 1.09, pos: '60% 22%', cap: '어른이 되어도 늦잠은 그대로. 이런 이야기가 전해진다.', say: [B('천장에… 파리?', 36, 40, 'r')], fx: [F('위이잉~', 24, 66, -10, '#fff', 44)] },
        { g: '2/8/3/13', img: P + 'h1_idea.jpg', pos: '50% 78%', say: [B('저 자리를 말로 어떻게 하지?', 50, 87, '')], fx: [F('번쩍!', 17, 15, -12, '#ff5a3c', 54)] }],
      [{ g: '1/1/2/8', svg: ceiling(), say: [B('옆으로 4칸,<br>위로 3칸!', 82, 40, '')] },
        { g: '1/8/2/13', dot: 'dot_happy', say: [B('숫자 둘이면 파리도 못 숨는다!', 34, 38, 'r')], cap: '파리 이야기가 진짜인지는 아무도 모른다.', capB: true },
        { g: '2/1/3/7', img: P + 'h1_desk.jpg', pos: '50% 25%', cap: '1637년, 르네 데카르트는 도형 책 『기하학』을 펴냈다.', say: [B('그림을 식으로 쓴다!', 79, 28, 'l')] },
        { g: '2/7/3/13', svg: eq(), cap: '식을 쓰면, 길이 된다.' }],
      [{ g: '1/1/3/9', img: P + 'h1_queen.jpg', cap: '1649년 스웨덴. 여왕이 데카르트를 선생님으로 불렀다.', say: [B('수업은 새벽 5시예요!', 49, 30, 'r'), B('네에…', 24, 80, 't')], fx: [F('덜덜덜', 14, 24, -10, '#9fe0ff', 58)] },
        { g: '1/9/3/13', dot: 'dot_alert', say: [B('늦잠은 끝났다! 하지만 좌표는 남았다!', 50, 15, 'b')], cap: '지금 우리가 쓰는 좌표 그림은 뒷사람들이 더 다듬은 것이다.', capB: true }] ] },
    ch2: { title: '물로 시간을 잰 갈릴레이', pages: [
      [{ g: '1/1/2/6', rows: '1.22fr 1fr', img: P + 'h2_fall.jpg', pos: '50% 12%', capB: true, cap: '400년쯤 전, 이탈리아의 갈릴레이.', say: [B('너무 빨라!<br>못 재겠어!', 22, 74, 't')], fx: [F('휘익!', 83, 48, 10, '#ff5a3c', 52)] },
        { g: '1/6/2/13', img: P + 'h2_ramp.jpg', pos: '50% 62%', say: [B('그럼 비탈에서 천천히 굴리자!', 55, 20, 'l')], fx: [F('데구르르', 70, 52, -14, '#ffd23e', 48)] },
        { g: '2/1/3/6', img: P + 'h2_water.jpg', pos: '50% 88%', cap: '초시계가 없던 때. 공이 구르는 동안만 물을 받았다.', say: [B('오래 받을수록 물이 많다!', 66, 40, '')], fx: [F('졸졸졸', 22, 74, -8, '#9fe0ff', 50)] },
        { g: '2/6/3/10', img: P + 'h2_scale.jpg', pos: '50% 60%', say: [B('물 무게가 곧 시간이다!', 50, 89, '')] },
        { g: '2/10/3/13', dot: 'dot_alert', say: [B('물로 만든 초시계다!', 36, 30, 'r')] }],
      [{ g: '1/1/2/9', svg: ramp(), cap: '같은 시간마다 간 거리를 재 보니…' },
        { g: '1/9/2/13', dot: 'dot_happy', say: [B('1 + 3 = 4<br>4 + 5 = 9', 35, 36, 'r')], cap: '1칸, 3칸, 5칸. 우리가 탄 물길 계단이다!', capB: true },
        { g: '2/1/3/8', svg: para(), cap: '이번엔 공을 옆으로 굴려 떨어뜨렸다.', fx: [F('슈웅~', 72, 34, 14, '#ff5a3c', 52)] },
        { g: '2/8/3/13', img: P + 'h2_eureka.jpg', pos: '50% 12%', say: [B('옆으로는 고르게, 아래로는 점점 빨리! 포물선이다!', 50, 82, 't')] }],
      [{ g: '1/1/3/8', img: P + 'h2_house.jpg', pos: '86% 50%', cap: '세월이 흘러, 지구가 돈다고 했다가 자기 집에 갇히는 벌을 받았다.', say: [B('나가지 마시오!', 82, 57, 't'), B('흥! 책이나 써야지.', 26, 88, '')] },
        { g: '1/8/2/13', img: P + 'h2_smuggle.jpg', pos: '50% 30%', cap: '책은 몰래 나라 밖으로. 1638년, 네덜란드에서 나왔다.', say: [B('쉿!', 33, 33, 'r')], fx: [F('살금살금', 80, 78, -8, '#c8a8ff', 46)] },
        { g: '2/8/3/13', dot: 'dot_happy', say: [B('그 책 덕에 우리 포탄도 바위를 넘었다!', 34, 38, 'r')], cap: '포탄이 그린 길이 바로 그 포물선이다.', capB: true }] ] },
    ch3: { title: '모두, 다리 절반 들어!', pages: [
      [{ g: '1/1/2/8', img: P + 'h3_pen.jpg', zoom: 1.12, pos: '50% 8%', cap: '1,500년도 더 된 중국 수학책의 문제. 머리는 35, 다리는 94!', say: [B('꿩이 몇이고 토끼가 몇이야?!', 78, 40, 'l')], fx: [F('꼬꼬! 깡충!', 22, 82, -8, '#ffd23e', 50)] },
        { g: '1/8/2/13', img: P + 'h3_shout.jpg', pos: '50% 30%', say: [B('모두, 다리 절반 들어!', 50, 86, 't')], fx: [F('버럭!', 18, 20, -12, '#fff', 54)] },
        { g: '2/1/3/5', img: P + 'h3_rabbit.jpg', fit: '#ffe935', say: [B('두 발로<br>서기!', 84, 21, 'l')], fx: [F('척!', 14, 22, -12, '#ff5a3c', 60)] },
        { g: '2/5/3/9', img: P + 'h3_bird.jpg', fit: '#fef36c', say: [B('한 발로?!', 15, 27, 't')], fx: [F('휘청', 86, 30, 14, '#9fe0ff', 48)] },
        { g: '2/9/3/13', dot: 'dot_happy', say: [B('94의 절반이면 다리는 47개!', 34, 36, 'r')], cap: '꿩은 1개, 토끼는 2개로 섰다.', capB: true }],
      [{ g: '1/1/2/8', svg: legs() },
        { g: '1/8/2/13', img: P + 'h3_win.jpg', pos: '50% 0%', say: [B('토끼 12마리,<br>꿩 23마리!', 50, 82, 't')], fx: [F('짜잔!', 17, 22, -12, '#fff', 54)] },
        { g: '2/1/3/7', img: P + 'h3_rice.jpg', pos: '50% 8%', capB: true, cap: '약 2,000년 전 책 『구장산술』에는 벼 문제가 있다.', say: [B('섞어 놓은 양만 알아. 한 단씩은 얼마지?', 66, 30, 'l')] },
        { g: '2/7/3/13', svg: rice(), cap: '맨 끝 숫자는 낟알 양. 모르는 게 셋이라, 알려 준 것도 셋이다!', capB: true }],
      [{ g: '1/1/3/9', svg: many() },
        { g: '1/9/3/13', dot: 'dot_happy', say: [B('하나만 알면 답이 여럿!<br>둘 다 맞는 건 딱 하나!<br>옛사람도 알았다!', 50, 16, 'b')], cap: '폭풍 속 (2, 4)도 힌트 둘로 찾았다.', capB: true }] ] },
    ch8: { title: '순간을 붙잡은 두 사람', pages: [
      [{ g: '1/1/2/8', img: P + 'h8_zeno.jpg', pos: '50% 8%', capB: true, cap: '2,400년쯤 전 그리스. 제논이 물었다고 전해진다.', say: [B('한순간만 보면<br>화살은 멈춰 있다!<br>그럼 언제 날지?', 56, 22, 'l')] },
        { g: '1/8/2/13', dot: 'dot_alert', say: [B('어? 어어?<br>머리가 멈췄다!', 50, 20, 'b')], fx: [F('삐―', 18, 80, -8, '#ff5a3c', 50)] },
        { g: '2/1/3/7', img: P + 'h8_newton.jpg', pos: '50% 30%', capB: true, cap: '1665년 무렵, 뉴턴은 돌림병을 피해 시골집에 있었다.', say: [B('순간의 빠르기를<br>잴 수 있겠어!<br>…나중에 말해야지.', 24, 26, 'r')] },
        { g: '2/7/3/13', svg: zoom8() }],
      [{ g: '1/1/2/7', img: P + 'h8_leibniz.jpg', pos: '50% 30%', capB: true, cap: '1675년 무렵, 라이프니츠도 따로 찾아냈다. 발표는 1684년에 먼저 했다.', say: [B('작은 옆 걸음 <b>dx</b>,<br>작은 위 걸음 <b>dy</b>!', 22, 24, 'r')] },
        { g: '1/7/2/13', img: P + 'h8_quarrel.jpg', pos: '50% 35%', say: [B('내가 먼저 했다!', 18, 16, 'b'), B('내가 먼저 냈다!', 82, 16, 'b')], fx: [F('흥!', 50, 78, 0, '#ff5a3c', 64)] },
        { g: '2/1/3/6', dot: 'dot_happy', say: [B('둘 다 맞다!<br>따로따로 찾았다!', 50, 20, 'b')], cap: '오늘날에는 저마다 찾았다고 본다.', capB: true },
        { g: '2/6/3/13', img: P + 'h8_shake.jpg', pos: '50% 40%', say: [B('따로 풀었는데<br>답이 똑같네!', 50, 18, 'b')] }],
      [{ g: '1/1/2/7', img: P + 'h8_car.jpg', pos: '50% 40%', capB: true, cap: '속도계의 바늘이 바로 “지금 이 순간의 빠르기”다.', say: [B('이 바늘이<br>미분이었어?', 60, 20, 'l')] },
        { g: '1/7/2/13', img: P + 'h8_rocket.jpg', pos: '50% 40%', capB: true, cap: '로켓은 순간마다 기울기를 셈하며 휘어 오른다.', fx: [F('쿠오오!', 22, 24, -8, '#ffd23e', 54)] },
        { g: '2/1/3/13', dot: 'dot_happy', say: [B('옆 한 칸에 위로 몇 칸!<br>처음 배운 게 <b>끝까지</b> 왔다!', 40, 34, 'r')] }] ] },
    ch7: { title: '화살표를 잇는 사람들', pages: [
      [{ g: '1/1/2/7', img: P + 'h7_stevin.jpg', pos: '50% 30%', capB: true, cap: '1586년 네덜란드. 스테빈이 삼각 받침을 만지작거린다.', say: [B('비탈에 놓인 공은<br>얼마나 세게 미끄러질까?', 20, 26, 'r')] },
        { g: '1/7/2/13', img: P + 'h7_slope.jpg', pos: '50% 40%', capB: true, cap: '긴 비탈에 넷, 짧은 비탈에 둘, 아래에 여덟.', say: [B('넷이 무거우니<br>돌아가겠지?', 20, 24, 'r')] },
        { g: '2/1/3/7', img: P + 'h7_turn.jpg', pos: '60% 30%', say: [B('돌면 또 넷과 둘,<br>또 돌고… 영원히?<br><b>말도 안 돼!</b>', 24, 30, 'r')], fx: [F('빙글빙글!', 80, 84, 8, '#ffd23e', 46)] },
        { g: '2/7/3/13', svg: slope() }],
      [{ g: '1/1/3/6', img: P + 'h7_newton.jpg', pos: '50% 30%', capB: true, cap: '100년쯤 뒤 영국. 뉴턴은 운동의 법칙 바로 다음에 이것부터 적었다.', say: [B('두 힘을 함께 받으면<br><b>두 힘 사이</b>로<br>난 길로 간다!', 50, 62, 't')] },
        { g: '1/6/2/13', svg: para7() },
        { g: '2/6/3/13', dot: 'dot_happy', say: [B('로카랑 우리가<br>약초호를 끌 때<br>그 금색 줄이다!', 50, 22, 'b')], cap: '이 생각은 뉴턴보다 훨씬 전 사람들에게도 있었다.', capB: true }],
      [{ g: '1/1/2/8', img: P + 'h7_hamilton.jpg', pos: '50% 30%', capB: true, cap: '1843년 아일랜드. 해밀턴은 산책하다 떠오른 식을 다리에 새겼다고 전해진다.', say: [B('잊기 전에<br>새기자!', 84, 24, 'l')], fx: [F('사각사각!', 22, 62, -6, '#fff', 46)] },
        { g: '1/8/2/13', dot: 'dot_alert', say: [B('다리에 낙서하면<br>혼난다!', 50, 20, 'b')], cap: '이듬해 그가 붙인 이름이 <b>벡터</b>. 라틴어로 “나르는 것”.', capB: true },
        { g: '2/1/3/7', img: P + 'h7_plane.jpg', pos: '50% 40%', capB: true, cap: '비행기는 바람 화살표를 이어서 난다.', say: [B('옆바람이다!<br>코를 조금 틀어라!', 76, 22, 'l')] },
        { g: '2/7/3/13', img: P + 'h7_game.jpg', pos: '50% 40%', say: [B('앞으로 가는 화살표에<br>미끄러지는 화살표를<br>더하면… 드리프트!', 73, 20, 'l')], fx: [F('끼익!', 84, 84, 8, '#ffd23e', 50)] }] ] },
    ch6: { title: '하다 만 내기', pages: [
      [{ g: '1/1/2/8', img: P + 'h6_gambler.jpg', pos: '50% 30%', capB: true, cap: '1654년 프랑스. 내기를 좋아하던 글쟁이 드 메레.', say: [B('이 셈은<br>도무지 모르겠다!', 20, 30, 'r')], fx: [F('으아악!', 84, 22, 10, '#ff5a3c', 54)] },
        { g: '1/8/2/13', img: P + 'h6_stopped.jpg', pos: '50% 40%', say: [B('판이 끊겼네!<br>어떻게 나누지?', 50, 84, 't')], fx: [F('벌컥!', 52, 16, -6, '#ffd23e', 54)] },
        { g: '2/1/3/7', img: P + 'h6_pascal.jpg', pos: '50% 30%', capB: true, cap: '드 메레가 물은 사람은 파스칼.', say: [B('재미있는데?<br>친구에게 편지를 쓰자!', 78, 24, 'l')] },
        { g: '2/7/3/13', img: P + 'h6_letters.jpg', pos: '50% 40%', capB: true, cap: '편지는 파리와 툴루즈 사이를 오갔다.', fx: [F('다그닥!', 78, 60, -8, '#ffd23e', 54)] }],
      [{ g: '1/1/2/7', img: P + 'h6_fermat.jpg', pos: '50% 30%', capB: true, cap: '판사이면서 수학을 좋아한 페르마.', say: [B('지난 판은 잊고,<br><b>남은 판</b>을<br>다 그려 보게!', 20, 32, 'r')] },
        { g: '1/7/3/13', svg: four() },
        { g: '2/1/3/7', dot: 'dot_happy', say: [B('우리랑 똑같다!<br>여덟 자루를<br>여섯과 둘로!', 52, 26, 'b')], cap: '같은 문제를 다룬 책은 160년 전에도 있었다. 하지만 남은 판을 세어 답을 낸 것은 이 편지였다.', capB: true }],
      [{ g: '1/1/2/6', img: P + 'h6_cardano.jpg', pos: '50% 30%', capB: true, cap: '사실 100년쯤 먼저 주사위를 센 사람도 있다. 카르다노.', say: [B('둘이면<br>36가지!', 20, 24, 'r')] },
        { g: '2/1/3/6', img: P + 'h6_china.jpg', pos: '60% 40%', capB: true, cap: '“파스칼의 세모”는 중국과 페르시아에서 수백 년 먼저 알았다.', say: [B('그 세모,<br>벌써 그렸소!', 26, 76, 't')] },
        { g: '1/6/3/10', svg: tri() },
        { g: '1/10/2/13', img: P + 'h6_weather.jpg', pos: '85% 40%', say: [B('비 올 확률이 크네!<br>우산 챙기자!', 48, 84, 't')] },
        { g: '2/10/3/13', dot: 'dot_happy', say: [B('한 번은 운!<br>백 번은 셈!', 50, 20, 'b')] }] ] },
    ch5: { title: '활시위가 옷 주름이 된 날', pages: [
      [{ g: '1/1/2/8', img: P + 'h5_stars.jpg', pos: '30% 30%', capB: true, cap: '2,100년쯤 전 그리스, 별을 재던 히파르코스.', say: [B('별 있는 자리를<br>셈할 때마다<br>처음부터?<br>못 해 먹겠다!', 66, 34, 'l')] },
        { g: '1/8/2/13', img: P + 'h5_table.jpg', pos: '45% 30%', say: [B('각마다 길이를<br>다 적어 두자!', 24, 80, 't')], fx: [F('쓱쓱쓱!', 78, 16, 8, '#ffd23e', 48)] },
        { g: '2/1/3/8', img: P + 'h5_lost.jpg', pos: '50% 40%', capB: true, cap: '그 표는 남아 있지 않다. 뒷사람들의 책이 그런 표가 있었다고 전할 뿐이다.', say: [B('표? 난 몰라!<br>진짜 몰라!', 24, 30, 'r')], fx: [F('텅~', 82, 24, 10, '#fff', 54)] },
        { g: '2/8/3/13', dot: 'dot_happy', say: [B('우리도 알아냈다!<br>27도면 절반!<br>45도면 똑같다!', 50, 18, 'b')], cap: '우리 것도 아주 작은 표다.', capB: true }],
      [{ g: '1/1/2/8', img: P + 'h5_india.jpg', pos: '50% 30%', capB: true, cap: '1,500년쯤 전 인도, 아리아바타의 책.', say: [B('시위를<br>반만 쓰면<br>훨씬 쉽다!', 14, 28, 'r')], fx: [F('팅!', 84, 20, 8, '#ffd23e', 60)] },
        { g: '1/8/3/13', svg: bow() },
        { g: '2/1/3/8', img: P + 'h5_copy.jpg', pos: '50% 40%', capB: true, cap: '인도 말 "지야"가 아랍으로 갔다.', say: [B('소리만 받아 적자.<br>"지바"!<br>…무슨 뜻이지?', 20, 30, 'r')] }],
      [{ g: '1/1/3/5', img: P + 'h5_fold.jpg', pos: '50% 50%', capB: true, cap: '라틴어로 옮길 때 "접힌 곳"이라는 말로 잘못 읽었다고 한다. 라틴어로 시누스, 오늘날의 "사인"!', say: [B('활시위가 왜<br>옷 주름이지?', 50, 60, 't')] },
        { g: '1/5/2/13', img: P + 'h5_peak.jpg', pos: '30% 8%', capB: true, cap: '1,000년쯤 전, 알비루니가 산꼭대기에서 땅끝을 내려다본 각을 쟀다.', say: [B('땅끝이 아주 조금<br>아래로 보인다!', 80, 22, 'l')] },
        { g: '2/5/3/10', img: P + 'h5_earth.jpg', pos: '50% 40%', say: [B('산 하나와 각 몇 개로<br>지구를 쟀다!', 40, 78, 't')], fx: [F('짠!', 14, 20, -8, '#ffd23e', 54)] },
        { g: '2/10/3/13', dot: 'dot_happy', say: [B('각도가<br>자다!', 50, 20, 'b')] }] ] },
    ch4: { title: '피라미드를 잰 그림자', pages: [
      [{ g: '1/1/2/8', img: P + 'h4_pyramid.jpg', pos: '50% 30%', capB: true, cap: '2,600년쯤 전, 그리스 사람 탈레스가 피라미드 높이를 쟀다고 전해진다.', say: [B('이 높이를<br>어떻게 재지?', 45, 62, 'l')], fx: [F('우뚝!', 88, 20, 8, '#ffd23e', 56)] },
        { g: '1/8/2/13', img: P + 'h4_slip.jpg', pos: '50% 40%', say: [B('줄 들고<br>올라가면… 으악!', 80, 86, '')], fx: [F('미끄덩!', 76, 18, 12, '#ff5a3c', 52)] },
        { g: '2/1/3/7', img: P + 'h4_wait.jpg', pos: '50% 70%', say: [B('내 그림자가 내 키만 해질 때까지 기다리자!', 70, 28, 'l')] },
        { g: '2/7/3/13', svg: wait() }],
      [{ g: '1/1/3/9', svg: pyr(), say: [B('내 그림자가 내 키와 같다!<br>그럼 피라미드도!', 80, 32, 'b')] },
        { g: '1/9/2/13', img: P + 'h4_run.jpg', pos: '62% 50%', say: [B('땅만 재면<br>끝!', 27, 24, 'r')], fx: [F('다다다!', 24, 87, -6, '#ffd23e', 46)] },
        { g: '2/9/3/13', dot: 'dot_happy', say: [B('우리도 절벽을 그림자로 쟀지!', 34, 34, 'r')], cap: '막대를 세워 쟀다고 전하는 옛 책도 있다.', capB: true }],
      [{ g: '1/1/2/5', img: P + 'h4_tablet.jpg', pos: '42% 50%', capB: true, cap: '3,800년쯤 전, 바빌로니아 점토판.', say: [B('이런 세모 수?<br>벌써 적어 놨지!', 72, 69, 't')] },
        { g: '2/1/3/5', img: P + 'h4_china.jpg', pos: '40% 50%', capB: true, cap: '중국 옛 책 『주비산경』에도 3, 4, 5! (옆 그림은 우리가 그린 풀이)', say: [B('네모 둘이 큰 네모 하나로!', 62, 68, 't')] },
        { g: '1/5/3/9', svg: tiles() },
        { g: '1/9/3/13', img: P + 'h4_trophy.jpg', pos: '50% 50%', capB: true, cap: '점토판이 1,000년도 더 먼저다. 피타고라스가 직접 증명했는지도 확실하지 않다.', say: [B('에헴! 그래도 이름은 “피타고라스 정리”!', 50, 74, 't')], fx: [F('반짝!', 80, 17, 12, '#fff', 50)] }] ] },
  };
  const panel = p => `<div class="cm-p${p.dot ? ' dotp' : ''}${p.dot && !/^1.*\/3\//.test(p.g) ? ' short' : ''}" style="grid-area:${p.g}">${p.img ? `<div class="cm-img" style="background-image:url(${p.img});background-position:${p.pos || '50% 50%'};${p.fit ? `background-size:auto 100%;background-color:${p.fit}` : p.zoom ? `background-size:${Math.round(p.zoom * 100)}% auto` : ''}"></div>` : p.svg || `<img class="cm-dot" src="assets/characters/${p.dot}.webp" alt="">`}${(p.fx || []).map(f => `<b class="cm-fx" style="left:${f.x}%;top:${f.y}%;--r:${f.r}deg;color:${f.c};font-size:${f.s}px">${f.t}</b>`).join('')}${(p.say || []).map(b => `<span class="cm-say ${b.tail}" style="left:${b.x}%;top:${b.y}%">${b.t}</span>`).join('')}${p.cap ? `<span class="cm-cap${p.capB ? ' low' : ''}">${p.cap}</span>` : ''}</div>`;
  // el: 띄울 곳, next(): 누르기를 기다리는 약속, sfx(이름, 크기)
  window.playComic = async (id, el, next, sfx) => {
    const c = COMICS[id]; if (!c) return; const imgs = new Set(); c.pages.flat().forEach(p => p.img && imgs.add(p.img)); await Promise.race([Promise.all([...imgs].map(s => { const i = new Image(); i.src = s; return i.decode().catch(() => {}); })), new Promise(r => setTimeout(r, 3000))]);
    let skip = false; el.classList.add('comic');
    for (let n = 0; n < c.pages.length && !skip; n++) {
      el.innerHTML = `<div class="cm-book"><div class="cm-head"><b>${c.title}</b><i>수학 역사 만화</i><span>${n + 1} / ${c.pages.length}</span><button class="btn cm-skip">만화 넘기기</button></div><div class="cm-page"${c.pages[n][0].rows ? ` style="grid-template-rows:${c.pages[n][0].rows}"` : ''}>${c.pages[n].map(panel).join('')}</div><div class="rec-hint">누르면 다음 칸</div></div>`;
      el.querySelector('.cm-skip').onclick = () => { skip = true; }; el.classList.remove('hidden'); sfx('page', 0.7);
      const ps = [...el.querySelectorAll('.cm-p')]; for (let i = 0; i < ps.length && !skip; i++) { ps[i].classList.add('on'); if (i) sfx('page', 0.55, 1.15 + 0.12 * (i % 3)); if (i === ps.length - 1) el.querySelector('.rec-hint').textContent = n < c.pages.length - 1 ? '누르면 다음 쪽' : '끝! 눌러서 넘기기'; await new Promise(r => setTimeout(r, 450)); if (!skip) await next(); }
    }
    el.classList.add('hidden'); el.classList.remove('comic'); el.innerHTML = '';
  };
})();
