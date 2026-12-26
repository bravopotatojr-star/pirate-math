// 카메라 연출: 배 뒤 3인칭 추적, 결투 구도, 출항·도착 컷, 흔들림 상한.
// 모든 움직임은 저역 통과(지수 보간)로 이어 붙여 한 프레임에 튀지 않게 한다.
import { waveY } from './waves.js';

const lp = (cur, to, dt, tau) => cur + (to - cur) * (1 - Math.exp(-dt / tau));
const wrap = a => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// 돛 접기 / 반 / 활짝일 때의 거리·높이·화각·앞보기
// 카메라가 돛대 꼭대기보다 높아서, 돛을 다 펴도 배 너머로 앞길이 보인다
export const CHASE = { dist: [1.45, 1.7, 1.95], hgt: [0.95, 1.08, 1.2], fov: [50, 54, 58], look: [0.9, 1.3, 1.7], lookY: 0.1, pan: 0 };
// 갑판 시점(전투에서만, 돛을 걷고 본다): 배와 함께 움직이는 자리(배 기준: 앞 x, 위 y, 오른쪽 z)에 서서 뱃머리 쪽을 본다. duel은 옆의 적선을 볼 때
export const DECK = { on: true, sail: 0.04, light: 1.6, pos: [-0.12, 0.225, 0.075], look: 1.6, lookY: 0.05, fov: 72, roll: 0.55, duelPos: [-0.03, 0.225, 0.05], duelTurn: 0.5, duelFov: 74 };
const key3 = (a, k) => k < 0.5 ? a[0] + (a[1] - a[0]) * k * 2 : a[1] + (a[2] - a[1]) * (k - 0.5) * 2;

export class ChaseCam {
  constructor() { this.reset(); this.pan = 0; this.panTo = 0; this.panT = 0; }
  reset() { this.th = null; this.sp = 0; this.fov = 50; this.lead = 0; this.heave = 0; this.lift = 0; this.duel = 0; this.side = 0; this.duelA = 0; this.more = 0; this.cine = 0; this.cineA = 0; this.cineT0 = null; this.cineOn = false; this.intro = 0; this.env = 0; this.prevShake = 0; this.kick = 0; this.hit = 0; this.glance = 0; this.d = null; this.h = null; this.lk = null; this.enemyX = null; this.ang = 0; this.idle = 0; this.idleS = null; this.idleUp = 0; this.idleT = 0; this.idleEl = 0; this.gone = false; this.dAng = null; this.sideS = 0; this.crowd = 0; this.cineSg = null; this.topK = 0; this.topT = null; this.topNow = null; this.topC = null; this.caveSg = null; this.lookK = 0; this.lookP = null; this.duelSg = null; this.duelSgS = 0; this.viewK = 0; this.viewP = null; }

  // c: { b:{x,th,v}, bz, sp(0~1), st, dt, t, key, bodyY, bodyR, rud, w, h, whale:{x,z}|null, reef:bool }
  update(camera, s, c) {
    const { b, bz, st, dt, t } = c;
    if (this.th == null) { this.th = b.th; this.ang = b.th; this.sp = c.sp; this.heave = c.bodyY; this.intro = 9; this.idle = s.cine == null && b.v < 0.012 ? 1 : 0; this.gone = !this.idle; }
    // 속력에 따른 기본 구도 (가속 1.2초, 감속 2.0초)
    this.sp = lp(this.sp, c.sp, dt, c.sp > this.sp ? 1.2 : 2.0);
    const fastK = sm(0.78, 1, this.sp); let dist = key3(CHASE.dist, this.sp), hgt = key3(CHASE.hgt, this.sp), fov = key3(CHASE.fov, this.sp) + 5 * fastK, look = key3(CHASE.look, this.sp), lookY = CHASE.lookY, lx = 0, lz = 0;
    // 멈춰 있을 때(출발 전): 돛대에 파묻히지 않게 조금 물러나 올려다본다. 움직이기 시작하면 원래 구도로 돌아간다
    { const rest = 1 - sm(0.03, 0.32, this.sp); dist += 0.42 * rest; hgt += 0.13 * rest; lookY += 0.1 * rest; }
    if (c.key === 'fog') { dist *= 0.85; fov = 52; }
    // 방향: 0.45초 늦게 따라가고, 키를 꺾은 쪽을 8도 미리 본다
    this.th += wrap(b.th - this.th) * (1 - Math.exp(-dt / 0.45));
    this.lead = lp(this.lead, c.rud * 0.14, dt, 0.6);
    let ang = this.th + this.lead;
    // 결투: 적선이 가까우면 적 반대편 어깨 너머로 돌아가 두 배를 나란히 담는다.
    // 내 뱃머리가 아니라 "적이 보이는 방향"을 기준으로 잡으므로, 적이 앞·뒤 어디에 있어도 화면 밖으로 나가지 않는다.
    let foe = null, fd = 1e9;
    if (s.aim && s.ships) for (const o of s.ships) if (o.kind === 'rival') { const d = Math.hypot(o.x - b.x, -o.y - bz); if (d < fd) { fd = d; foe = o; } }
    this.duel = lp(this.duel, foe ? 1 - sm(1.6, 3.0, fd) : 0, dt, 0.8 / 3);
    if (foe) { const bear = Math.atan2(-(-foe.y - bz), foe.x - b.x), rel = wrap(bear - b.th);
      if (s.duelSide === 1 || s.duelSide === -1) this.side = s.duelSide; else if (this.side === 0) this.side = rel >= 0 ? 1 : -1; else if (rel > 0.45 && rel < 2.7) this.side = 1; else if (rel < -0.45 && rel > -2.7) this.side = -1;
      this.sideS += clamp(this.side - this.sideS, -1.1 * dt, 1.1 * dt); // 좌우 전환은 2초쯤에 걸쳐 넘어간다
      const want = bear - this.sideS * 1.02; // 두 배가 화면에서 겹치지 않고 좌우로 나란히 놓이는 각도
      if (this.dAng == null || this.duel < 0.02) this.dAng = ang;
      this.dAng += clamp(wrap(want - this.dAng) * (1 - Math.exp(-dt / 0.5)), -0.75 * dt, 0.75 * dt); } // 43도/초 이하
    else if (this.duel < 0.02) { this.side = 0; this.sideS = 0; this.dAng = null; }
    const dk = this.duel;
    if (dk > 0.001 && this.dAng != null) { ang += wrap(this.dAng - ang) * dk; dist += (1.78 - dist) * dk; hgt += (0.7 - hgt) * dk; fov += (60 - fov) * dk; look *= 1 - dk;
      if (foe) { lx = (foe.x - b.x) * 0.5 * dk; lz = (-foe.y - bz) * 0.5 * dk;
        // 적선이 카메라 자리로 들어오면 위로 비켜서 내려다본다 (가리지 않게)
        const cx = b.x - Math.cos(ang) * dist, cz = bz + Math.sin(ang) * dist, near = 1 - sm(0.7, 1.4, Math.hypot(foe.x - cx, -foe.y - cz));
        this.crowd = lp(this.crowd, near, dt, 0.4); } }
    else this.crowd = lp(this.crowd, 0, dt, 0.4);
    hgt += 0.55 * this.crowd * dk; dist += 0.25 * this.crowd * dk;
    // 출발 전(배가 멈춰 있고 브리핑이 흐르는 동안): 뱃머리 왼쪽 앞 3/4 자리에서 천천히 오가며 배를 보여 준다.
    // 움직이기 시작하면 2초에 걸쳐 호를 그리며 뒤쪽 추적 구도로 넘어간다. 다시 출발할 때도 같은 자리에서 시작하므로 돛에 파묻히지 않는다.
    if (!this.gone && b.v > 0.02) this.gone = true;
    if (this.gone) this.idleT += dt; else this.idleEl += dt;
    { const k = this.idle * (1 - sm(0, 2, this.idleT)) * (1 - sm(0, 1, this.cine));
      if (k > 0.001) { // 다른 배·섬이 카메라와 우리 배 사이를 가리지 않는 쪽(왼쪽 앞 / 오른쪽 앞)을 고르고, 양쪽 다 막히면 위로 올라간다
        const blockA = (a, skip) => { const cx = b.x - Math.cos(a) * 1.9, cz = bz + Math.sin(a) * 1.9; let worst = 0;
          const test = (ox, oz, r) => { const ex = cx - b.x, ez = cz - bz, u = clamp(((ox - b.x) * ex + (oz - bz) * ez) / (ex * ex + ez * ez), 0.2, 1.25), d = Math.hypot(ox - b.x - ex * u, oz - bz - ez * u); worst = Math.max(worst, 1 - sm(r * 0.7, r * 1.5, d)); };
          if (s.ships) for (const o of s.ships) if (o !== skip) test(o.x, -o.y, 0.6); if (this.obst) for (const o of this.obst) test(o.x, o.z, o.r); if (s.labels) for (const o of s.labels) test(o.x, -o.y, 0.4); return worst; }, block = sd => blockA(b.th + sd * 2.15);
        const bl = block(1), br = block(-1), cur = this.idleS == null ? 1 : Math.sign(this.idleS) || 1, wantS = this.idleS == null ? (br + 0.05 < bl ? -1 : 1) : ((cur > 0 ? bl : br) > (cur > 0 ? br : bl) + 0.3 ? -cur : cur);
        if (this.idleS == null) { this.idleS = wantS; this.idleUp = Math.min(bl, br); } this.idleS += clamp(wantS - this.idleS, -0.35 * dt, 0.35 * dt); this.idleUp = lp(this.idleUp, Math.min(bl, br), dt, 0.8);
        // 한쪽에서 반대쪽으로 넘어갈 때는 뱃머리 앞을 지나간다
        let ia = b.th + Math.PI - this.idleS * (Math.PI - 2.15) + 0.3 * Math.sin(this.idleEl * 0.11);
        // 결투 브리핑: 적선이 우리 배 어깨 너머로 함께 보이는 자리
        let rf = null, rfd = 4; if (this.isDuel && s.ships) for (const o of s.ships) if (o.kind === 'rival') { const d = Math.hypot(o.x - b.x, -o.y - bz); if (d < rfd) { rfd = d; rf = o; } }
        if (rf) { const bear = Math.atan2(-(-rf.y - bz), rf.x - b.x), s0 = wrap(bear - b.th) >= 0 ? 1 : -1, b1 = blockA(bear - s0 * 0.75, rf), b2 = blockA(bear + s0 * 0.75, rf);
          // 등대·섬이 앞을 가리면 반대쪽 어깨로, 양쪽 다 막히면 위로
          if (this.duelSg == null) { this.duelSg = b2 + 0.1 < b1 ? -s0 : s0; this.duelSgS = this.duelSg; } else { const cb = this.duelSg === s0 ? b1 : b2, ob = this.duelSg === s0 ? b2 : b1; if (cb > ob + 0.3) this.duelSg = -this.duelSg; }
          this.duelSgS += clamp(this.duelSg - this.duelSgS, -0.5 * dt, 0.5 * dt); const up = Math.min(b1, b2);
          ia = bear - this.duelSgS * (0.75 + 0.08 * Math.sin(this.idleEl * 0.13)); this.idleUp = lp(this.idleUp, up, dt, 0.8); dist += (0.45 + 0.3 * this.idleUp) * k; hgt += (0.2 + 0.7 * this.idleUp) * k; fov += 6 * k; lx = (rf.x - b.x) * 0.45 * k; lz = (-rf.y - bz) * 0.45 * k; } ang += wrap(ia - ang) * k; dist += (1.5 + 0.3 * this.idleUp - dist) * k; hgt += (0.4 + 0.75 * this.idleUp + 0.03 * Math.sin(this.idleEl * 0.17) - hgt) * k; fov += (46 - fov) * k; look *= 1 - k; lookY += (0.3 - lookY) * k; } }
    // 도착 궤도(s.cine): 지금 각도에서 1초에 걸쳐 넘어가 천천히 돈다
    const on = s.cine != null;
    if (on && !this.cineOn) { this.cineA = this.ang; this.cineT0 = t; }
    this.cineOn = on; this.cine = clamp(this.cine + (on ? dt : -dt), 0, 1);
    const ck = sm(0, 1, this.cine);
    if (ck > 0.001) { const el = t - this.cineT0; let ca = this.cineA + 0.18 * el, cd = 1.25 + 0.35 * sm(0, 8, el), ch = 0.18 + 0.06 * Math.sin(el * 0.35), cf = 46, clx = 0, clz = 0;
      // 결투 승리: 돌지 않고 적선이 옆에 함께 보이는 어깨 너머 구도에서 천천히 흔들린다
      let rf = null, rfd = 9; if (this.cineDuel && s.ships) for (const o of s.ships) if (o.kind === 'rival') { const d = Math.hypot(o.x - b.x, -o.y - bz); if (d < rfd) { rfd = d; rf = o; } }
      if (rf) { const bear = Math.atan2(-(-rf.y - bz), rf.x - b.x); if (this.cineSg == null) this.cineSg = wrap(bear - this.cineA) >= 0 ? 1 : -1; ca = bear - this.cineSg * (0.85 + 0.12 * Math.sin(el * 0.22)); cd = 1.75 + 0.2 * rfd; ch = 0.55; cf = 54; clx = (rf.x - b.x) * 0.5; clz = (-rf.y - bz) * 0.5; }
      // 구조·동굴 도착 컷: 뱃머리 앞 3/4 자리에서 배와 목표(뗏목·동굴)를 함께 잡는다. 동굴은 낮은 각도.
      else if (this.cineTgt) { const tg = this.cineTgt, tx = tg.x - b.x, tz = tg.z - bz, td = Math.hypot(tx, tz) || 1, cave = this.cineKind === 'cave';
        if (this.cineSg == null) { let best = -9; for (const sg of [1, -1]) { const a = b.th + Math.PI + sg * 0.8, d = (Math.cos(a) * tx - Math.sin(a) * tz) / td * (cave ? 1 : -1); if (d > best) { best = d; this.cineSg = sg; } } }
        ca = b.th + Math.PI + this.cineSg * (0.8 + 0.1 * Math.sin(el * 0.2));
        // 동굴: 배 너머로 입구를 정면에서 본다(입구는 배 쪽을 향해 뚫려 있다). 뱃머리가 보이는 쪽 어깨를 고른다.
        if (cave) { const bear = Math.atan2(-tz, tx); if (this.caveSg == null) { let best = -9; for (const sg of [1, -1]) { const a = bear + sg * 0.42, d = -(Math.cos(a) * Math.cos(b.th) + Math.sin(a) * Math.sin(b.th)); if (d > best) { best = d; this.caveSg = sg; } } } const inn = sm(1.5, 9, el); ca = bear + this.caveSg * (0.42 - 0.2 * inn); cd = 1.25 - 0.3 * inn; ch = 0.42 + 0.1 * inn; cf = 54 - 26 * inn; const wg = 0.55 + 0.45 * inn; clx = tx * wg; clz = tz * wg; this.caveIn = inn; } if (tg.side) { const bear = Math.atan2(-tz, tx); ca = bear + 0.75 - 0.05 * el; cd = 0.95; ch = 0.5; cf = 50; clx = tx * 0.75; clz = tz * 0.75; this.cineLow = 1; } else if (!cave) { cd = 1.05 + 0.12 * sm(0, 7, el); ch = 0.44; cf = 48; clx = tx * 0.8; clz = tz * 0.8; this.cineLow = 1; } }
      ang += wrap(ca - ang) * ck; dist += (cd - dist) * ck; hgt += (ch - hgt) * ck; fov += (cf - fov) * ck; look *= 1 - ck; lookY += ((this.cineTgt && !this.cineDuel ? (this.cineKind === 'cave' ? 0.3 : this.cineTgt.side ? 0.02 : 0.12) : 0.34) - lookY) * ck; lx = lx * (1 - ck) + clx * ck; lz = lz * (1 - ck) + clz * ck; }
    this.ang = ang;
    // 발사·명중 때 화각을 잠깐 조인다
    const sh = s.shake || 0; if (sh - this.prevShake > 0.3) this.kick = 1; this.prevShake = sh; this.kick *= Math.exp(-dt / 0.1);
    let young = false; if (s.fx) for (const e of s.fx) if (e && e.type === 'hit' && (e.age || 0) < 0.2) young = true;
    this.hit = young ? 1 : Math.max(0, this.hit - dt / 0.5);
    fov -= 2 * this.kick + 6 * this.hit;
    { const step = (this.kick > 0.05 || this.hit > 0.05 ? 60 : 12) * dt; this.fov += clamp(lp(this.fov, fov, dt, 0.8 / 3) - this.fov, -step, step); if (this.d == null) this.fov = fov; }
    if (this.d == null) { this.d = dist; this.h = hgt; this.lk = look; }
    this.d = lp(this.d, dist, dt, 0.25); this.h = lp(this.h, hgt, dt, 0.25); this.lk = lp(this.lk, look, dt, 0.25);

    // 위치: 배의 상하 움직임은 0.35배만, 0.5초 저역 통과
    const cf = [Math.cos(ang), -Math.sin(ang)];
    this.heave = lp(this.heave, c.bodyY, dt, 0.5);
    this.env = Math.max(sh, (c.spray || 0) * 0.5, this.env * Math.exp(-dt / 0.12));
    const jx = Math.sin(t * 11.3) * st * 0.004 * 0.5 + Math.sin(t * 63) * this.env * 0.02, jy = Math.sin(t * 9.7 + 1) * st * 0.004 * 0.5 + Math.sin(t * 71 + 2) * this.env * 0.014;
    let ex = b.x - cf[0] * this.d - cf[1] * jx, ez = bz - cf[1] * this.d + cf[0] * jx;
    if (this.rocks) for (const o of this.rocks) { const q = Math.hypot(ex - o.x, ez - o.z), r = o.r + 0.3; if (q < r && q > 0.001) { ex = o.x + (ex - o.x) / q * r; ez = o.z + (ez - o.z) / q * r; } }   // 바위 속으로 들어가지 않게 밖으로 민다
    let ey = this.h + this.heave * (0.35 + 0.25 * fastK) + Math.sin(t * 13.7) * 0.0035 * fastK + Math.sin(t * 8.1 + 1.3) * 0.003 * fastK; // 전속: 잔 떨림과 파도 타는 출렁임
    this.lift = lp(this.lift, Math.max(0, waveY(ex, ez, t, st) + 0.13 - ey), dt, 0.3); // 파도에 잠기지 않게 (부드럽게만)
    ey += this.lift + jy;
    // 도착·승리 연출과 대기 화면: 카메라와 배 사이의 물마루보다 반드시 위에 둔다 (폭풍에서도 파도에 잠기지 않게)
    { const hold = Math.max(ck, this.idle * (1 - sm(0, 2, this.idleT))); if (hold > 0.01) { let top = -1; for (let i = 0; i < 4; i++) { const u = i * 0.22; top = Math.max(top, waveY(ex + (b.x - ex) * u, ez + (bz - ez) * u, t, st) - u * 0.12); } ey = Math.max(ey, top + 0.2 + 0.12 * st - 0.1 * (1 - hold)); } }
    // 고래가 뛰면 시선만 살짝 (결투·암초 길에서는 끔)
    let gl = 0; if (c.whale && dk < 0.1 && !c.reef && ck < 0.1) gl = clamp(wrap(Math.atan2(-(c.whale.z - ez), c.whale.x - ex) - ang) * 0.3, -0.17, 0.17);
    this.glance = lp(this.glance, gl, dt, 0.8);
    const la = ang + this.glance, lf = [Math.cos(la), -Math.sin(la)], ld = this.lk + this.d;
    // 롤: 배 기울기의 0.25배(±2.5도) + 폭풍의 느린 기울임, 합쳐 3.5도 이내
    const rc = clamp(clamp(c.bodyR * 0.25, -0.044, 0.044) + Math.sin(t * 0.82) * 0.02 * st + Math.sin(t * 57) * this.env * 0.01, -0.061, 0.061);
    camera.position.set(ex, ey, ez); camera.up.set(Math.sin(rc) * -cf[1], Math.cos(rc), Math.sin(rc) * cf[0]);
    // s.look: 지도 위 한 점(예: 적선의 붉은 계단)을 잠깐 바라봤다가 돌아온다
    if (s.look) { this.lookP = [s.look.x, -s.look.y]; } this.lookK = lp(this.lookK || 0, s.look ? 1 : 0, dt, 0.3);
    let deckFov = 0, ex2 = ex, ey2 = ey, ez2 = ez;
    let ltx = ex + lf[0] * ld + lx, lty = lookY + this.heave * 0.35, ltz = ez + lf[1] * ld + lz;
    if (this.lookK > 0.002 && this.lookP) { const k = 0.55 * sm(0, 1, this.lookK); ltx += (this.lookP[0] - ltx) * k; ltz += (this.lookP[1] - ltz) * k; lty += (0.08 - lty) * k; }
    // 갑판에 선 시점: 출발하면 배 위로 올라타고, 도착 연출·출발 전 소개 때는 밖에서 본다. 위치와 기울기를 배에서 그대로 받으므로 파도를 탈 때 화면도 같이 탄다
    { const want = DECK.on && this.isDuel && c.ship && !on && this.gone ? 1 : 0; this.deckK = lp(this.deckK || 0, want, dt, want ? 0.7 : 0.35); const k = sm(0, 1, this.deckK);
      if (k > 0.002) { const p = c.v3, e = c.ship.elements, q = DECK.pos, r = DECK.duelPos, m = i => q[i] + (r[i] - q[i]) * dk;
        p.set(m(0), m(1), q[2] * (1 - dk) - r[2] * this.sideS * dk).applyMatrix4(c.ship); const px = p.x, py = p.y, pz = p.z, ul = Math.hypot(e[4], e[5], e[6]);
        let turn = c.rud * 0.12 + this.glance; if (foe) turn += clamp(wrap(Math.atan2(-(-foe.y - bz), foe.x - b.x) - b.th), -1.5, 1.5) * DECK.duelTurn * dk;
        const ya = b.th + turn, L = DECK.look, tx = px + Math.cos(ya) * L, tz = pz - Math.sin(ya) * L, ty = DECK.lookY + c.bodyP * 0.35 * L;
        ex2 = ex + (px - ex) * k + jx * 0.4 * k; ey2 = ey + (py - ey) * k + jy * 0.4 * k; ez2 = ez + (pz - ez) * k;
        camera.position.set(ex2, ey2, ez2); const ro = DECK.roll * k; camera.up.set(camera.up.x * (1 - k) + e[4] / ul * ro, 1, camera.up.z * (1 - k) + e[6] / ul * ro).normalize();
        const lk = 1 - 0.7 * this.lookK; ltx += (tx - ltx) * k * lk; lty += (ty - lty) * k * lk; ltz += (tz - ltz) * k * lk; const df = DECK.fov + (DECK.duelFov - DECK.fov) * dk + 4 * fastK; deckFov = (df - 2 * this.kick - 6 * this.hit - this.fov) * k; } }
    // 고르기 순간(s.topdown): 위에서 비스듬히 내려다봐 계단과 격자를 셀 수 있게 한다. 지도처럼 오른쪽이 +x, 위쪽이 +y.
    { const want = s.topdown === true || (s.topdown == null && !!s.look) ? 1 : 0; const now = performance.now() / 1000, rdt = s.rdt != null ? s.rdt : this.topT == null ? 0 : Math.min(0.1, Math.max(0, now - this.topT)); this.topT = now; // 게임 시간이 느려져도 전환은 실제 시간 0.6초
      this.topK = clamp((this.topK || 0) + (want ? rdt : -rdt) / 0.6, 0, 1); const k = sm(0, 1, this.topK), ku = sm(0, 0.4, this.topK);
      if (want) { const tc = this.topC || (s.look ? { x: s.look.x, z: -s.look.y, r: s.look.r || 2.6 } : { x: b.x, z: bz, r: 2.6 }); this.topNow = tc; }
      if (k > 0.001 && this.topNow) { const tc = this.topNow, asp = c.w / c.h, R = Math.max(tc.r, 2.2), D = R / Math.tan(27 * Math.PI / 180) / Math.min(1, asp * 0.62) * 1.2, off = R * 0.5, px = tc.x, py = D * 0.9, pz = tc.z + off + D * 0.43; // 아래 질문 띠에 가리지 않게 계단을 화면 위쪽에 둔다
        camera.position.set(ex2 + (px - ex2) * k, ey2 + (py - ey2) * k, ez2 + (pz - ez2) * k); camera.up.set(camera.up.x * (1 - ku), camera.up.y, camera.up.z * (1 - ku) - ku * 0.5).normalize();
        ltx += (tc.x - ltx) * ku; lty += (0 - lty) * ku; ltz += (tc.z + off - ltz) * ku; this.fov += (54 - this.fov) * k; deckFov *= 1 - k; } }
    // s.view: 장면이 카메라를 직접 정한다 (포탄 따라가기, 돌다리 훑어보기). { p:[x,높이,z], l:[x,높이,z], fov, tau }
    { const vw = s.view, rd = s.realDt || dt; this.viewK = clamp((this.viewK || 0) + (vw ? rd : -rd) / 0.7, 0, 1);
      if (vw) { if (vw.deck && c.ship) { const p = c.v3.set(vw.deck[0], vw.deck[1], vw.deck[2]).applyMatrix4(c.ship); vw.p = [p.x, p.y, p.z]; }   // 갑판 위 자리에서 본다
        const V = [...vw.p, ...vw.l, vw.fov || 50]; if (!this.viewP || this.viewK < 0.05 || vw.cut) this.viewP = V; else this.viewP = this.viewP.map((q, i) => lp(q, V[i], rd, vw.tau || 0.25)); if (vw.cut) this.viewK = 1; }
      const k = sm(0, 1, this.viewK), q = this.viewP; if (k > 0.001 && q) { const cp = camera.position; camera.position.set(cp.x + (q[0] - cp.x) * k, cp.y + (Math.max(q[1], waveY(q[0], q[2], t, st) + 0.12) - cp.y) * k, cp.z + (q[2] - cp.z) * k); ltx += (q[3] - ltx) * k; lty += (q[4] - lty) * k; ltz += (q[5] - ltz) * k; camera.up.set(camera.up.x * (1 - k), 1, camera.up.z * (1 - k)).normalize(); deckFov += (q[6] - this.fov - deckFov) * k; } }
    camera.lookAt(ltx, lty, ltz);
    camera.fov = this.fov + deckFov; camera.aspect = c.w / c.h; camera.updateProjectionMatrix();
    // 오른쪽 조작판에 가리지 않게 화면 중심을 왼쪽으로 민다
    if ((this.panT -= dt) <= 0) { this.panT = 0.5; const pz = document.getElementById('puzzle'), pn = document.getElementById('panel'); this.panTo = pz && pn && pz.classList.contains('pilot3d') && !pz.classList.contains('voyage') && pn.offsetParent !== null && pn.offsetWidth > 100 ? CHASE.pan : 0; }
    this.pan = lp(this.pan, on ? 0 : this.panTo, dt, 0.4);
    camera.projectionMatrix.elements[8] += this.pan; camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    camera.updateMatrixWorld(true);
    if (foe) { const v = c.v3.set(foe.x, 0.2, -foe.y).applyMatrix4(camera.matrixWorldInverse); if (v.z < 0) { v.applyMatrix4(camera.projectionMatrix); this.enemyX = v.x * 0.5 + 0.5; } else this.enemyX = 2; } else this.enemyX = null;
    return this.fov;
  }
}
