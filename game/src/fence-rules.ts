/* 펜싱의 규칙. 화면 없이 시험할 수 있다.
   길이의 단위는 선수의 키. 나는 왼쪽에서 오른쪽을 보고, 상대는 오른쪽에 선다.
   멀면 안 닿고, 가까우면 닿는다. 찌르기가 빗나가면 몸이 앞으로 쏠려 빈틈이 생긴다 */
import { clamp, type Side } from './rules.ts';
import type { Look } from './athlete.ts';

export const REACH = 1.3;            // 이 거리 안이면 찌르기가 닿는다
export const STEP = .24, STEP_T = .15; // 한 걸음의 길이와 걸리는 시간
export const TELL = .23, OPEN = .74; // 내 찌르기가 닿기까지, 빗나간 뒤 다시 움직이기까지
export const LEAP = .25, LEAP_T = .13; // 상대는 팔을 당겼다가 크게 뛰어들며 찌른다. 그래서 한 걸음 물러서야 피한다
export const STRETCH = .14;          // 빗나간 선수는 몸이 앞으로 나와 있어 그만큼 가깝다
export const HALF = 3.1, GAP = 2.1, GOAL = 5, CLOCK = 60;
export const PARRY = .4;             // 파라드: 칼을 세워 막는 시간. 끝나면 잠깐 빈다
export const RIPOSTE = .12, SOON = .8;  // 리포스트: 파라드로 막은 뒤 SOON초 안에 찌르면 더 빠르다
const PAIR = .17;                    // 이 안에 두 버튼을 누르면 함께 누른 것
const TIE = .05;                     // 이만큼 비슷하게 찌르면 칼끼리 부딪힌다

export type Act = 'free' | 'step' | 'lunge' | 'feint' | 'parry' | 'open' | 'hurt';
export class Fencer {
  x = 0; act: Act = 'free'; /** 지금 동작을 시작한 뒤 흐른 시간 */ t = 0; from = 0; go = 0; tell = TELL; open = OPEN; next = 0; /** 이만큼 남은 동안의 팡트는 리포스트 */ rip = 0; /** 헛막기가 이어진 횟수. 이어질수록 다시 움직이기까지 오래 걸린다 */ idle = 0;
  readonly face: 1 | -1; constructor(face: 1 | -1) { this.face = face; }
  set(a: Act, t = 0) { this.act = a; this.t = t; this.next = 0; }
  /** dir: 1 앞으로, -1 뒤로 */
  walk(dir: 1 | -1, age = 0) {
    if (this.act === 'step') { if (this.t > .05) this.next = dir; return this.t > .05; } if (this.act !== 'free') return false;
    this.from = this.x; this.go = dir; this.set('step', age); return true;
  }
  lunge(tell: number, age = 0) { if (this.act !== 'free' && this.act !== 'step') return false; this.tell = tell; this.set('lunge', age); return true; }
  /** 칼을 세워 막는다 */
  parade() { if (this.act !== 'free' && this.act !== 'step') return false; this.set('parry'); return true; }
  /** 막을 것이 없던 파라드가 끝나고 다시 움직이기까지 */
  get rest() { return .2 + this.idle * .22; }
  /** 파라드가 끝났다 */
  drop() { this.idle = Math.min(3, this.idle + 1); this.set('free'); }
}

export interface Stage { name: string; badge: string; /** 찌르기 전에 팔을 당기는 시간 */ tell: number; /** 내 움직임을 알아채는 데 걸리는 시간 */ react: number; open: number; /** 닿는 거리에서 초당 찌르는 정도 */ rate: number; dodge: number; /** 물러설 곳이 없을 때 칼을 세워 막는 정도 */ parry: number; counter: number; feint: number; /** 걸음 사이의 쉼 */ pace: number; /** 닿는 거리를 바닥에 보여 준다 */ zone: boolean }
export const FENCE_STAGES: Stage[] = [
  { name: '1단계', badge: '브론즈', tell: .72, react: .42, open: 1.05, rate: 1, dodge: .5, parry: .3, counter: .5, feint: 0, pace: .52, zone: true },
  { name: '2단계', badge: '실버', tell: .62, react: .34, open: .95, rate: 1, dodge: .8, parry: .6, counter: .65, feint: .06, pace: .38, zone: true },
  { name: '3단계', badge: '골드', tell: .56, react: .28, open: .86, rate: 1.05, dodge: 1, parry: .85, counter: .78, feint: .15, pace: .32, zone: false },
  { name: '4단계', badge: '다이아', tell: .545, react: .265, open: .84, rate: 1.05, dodge: 1, parry: .86, counter: .79, feint: .17, pace: .31, zone: false },
  { name: '5단계', badge: '검의 왕', tell: .515, react: .24, open: .78, rate: 1.1, dodge: 1, parry: .92, counter: .85, feint: .2, pace: .29, zone: false }
];
/* ----- NPC의 성격: 얼마나 자주 찌르나, 얼마나 잘 빠지나, 좋아하는 거리 ----- */
export interface Rival { id: string; name: string; line: string; rate: number; dodge: number; far: number; look: Look }
export const FENCERS: Rival[] = [
  { id: 'hedgehog', name: '고슴도치', line: '콕콕! 자주 찌르고 자주 빗나가.', rate: 1.5, dodge: .7, far: -.05, look: { hair: 1, hairC: '#6b4a35', shirt: '#ffb067', skin: '#f3c092', acc: 0 } },
  { id: 'shrimp', name: '새우', line: '뒤로 폴짝! 잘 물러나.', rate: .8, dodge: 1.4, far: .06, look: { hair: 5, hairC: '#b4532a', shirt: '#ff8fb3', skin: '#f7cfa5', acc: 1 } },
  { id: 'swallow', name: '제비', line: '휙 들어와서 휙 빠져!', rate: 1.2, dodge: 1, far: -.03, look: { hair: 2, hairC: '#26365f', shirt: '#4fd0d8', skin: '#e9b98a', acc: 0 } },
  { id: 'crane', name: '두루미', line: '기다렸다가 빈틈을 노려.', rate: .8, dodge: 1.15, far: .05, look: { hair: 4, hairC: '#5a3a86', shirt: '#b48cf2', skin: '#f7cfa5', acc: 2 } },
  { id: 'hawk', name: '매', line: '한순간의 빈틈도 놓치지 않아!', rate: 1.05, dodge: 1, far: .02, look: { hair: 3, hairC: '#6a4a2c', shirt: '#ff9a3d', skin: '#e9b98a', acc: 1 } },
  { id: 'legend', name: '전설의 검객', line: '전설이야. 파라드 없이는 못 이겨!', rate: 1, dodge: 1, far: 0, look: { hair: 4, hairC: '#5b5f73', shirt: '#8f6bff', skin: '#f3c092', acc: 2 } },
  { id: 'champ', name: '챔피언', line: '속임 동작까지! 이길 수 있어?', rate: 1, dodge: 1, far: 0, look: { hair: 0, hairC: '#22203a', shirt: '#26365f', skin: '#c98d5c', acc: 6 } }
];
export const FENCE_RIVALS = [['hedgehog', 'shrimp'], ['swallow', 'crane'], ['champ'], ['hawk'], ['legend']];

export type Event = 'step' | 'edge' | 'lunge' | 'foeTell' | 'miss' | 'foeMiss' | 'hit' | 'foeHit' | 'clash' | 'parry' | 'guard' | 'parade' | 'riposte';
interface Seen { x: number; act: Act; t: number }
export class Bout {
  me = new Fencer(1); foe = new Fencer(-1); score: [number, number] = [0, 0]; time = CLOCK; /** 60초가 지나고 같은 점수일 때의 한 점 승부 */ last = false; lastT = 0; events: Event[] = [];
  private S: Stage; private R: Rival; private rnd: () => number; private seen: Seen[] = []; private held = { L: false, R: false }; private at = { L: -9, R: -9 }; private now = 0; private again = 0;
  private wait = .4; private goal = 1.55; private goalT = 0; /** 마지막으로 찌른 뒤 흐른 시간. 길어지면 더 다가온다 */ private bored = 0; private judged = ''; private tired = 0; private soft: number;
  constructor(st: number, rival: Rival, recent: number[] = [], rnd = Math.random) {
    this.S = FENCE_STAGES[st]; this.R = rival; this.rnd = rnd; const avg = recent.length ? recent.reduce((a, b) => a + b, 0) / recent.length : 0;
    this.soft = 1 + clamp(-avg * .04, 0, .16); this.reset(); // 자주 지면 상대가 조금 느긋해진다. 경기 중에는 바뀌지 않는다
  }
  get gap() { return this.foe.x - this.me.x; }
  get stage() { return this.S; }
  /** 내 파라드가 막아 주는 시간. 1단계와 느린 연습에서는 넉넉하다 */
  get shield() { return this.drill ? PARRY / this.drill.rate : this.S === FENCE_STAGES[0] ? .6 : PARRY; }
  /** 연습: thrust면 다가와 찌르기만 하고, 아니면 가만히 서 있는다. rate가 작을수록 느리다 */
  drill: { thrust: boolean; rate: number } | null = null;
  reset() { this.me.x = -GAP / 2; this.foe.x = GAP / 2; this.me.set('free'); this.foe.set('free'); this.me.rip = this.me.idle = 0; this.seen = []; this.wait = .35 + this.rnd() * .5; this.goalT = 0; this.held = { L: false, R: false }; this.judged = ''; }

  /* ----- 두 버튼 ----- */
  press(side: Side, late = 0) {
    const o: Side = side === 'L' ? 'R' : 'L', t = this.now + clamp(late, -.1, .02), age = clamp(-late, 0, .1), me = this.me; this.held[side] = true; const both = this.held[o] || t - this.at[o] < PAIR; this.at[side] = t; this.again = this.now + .3;
    if (both) { // 먼저 누른 버튼 때문에 뗀 반걸음은 되돌린다
      if (me.act === 'step' && t - this.at[o] < PAIR && me.t < PAIR + .02) me.x = me.from; this.lunge(age); return;
    }
    this.move(side, age);
  }
  release(side: Side) { this.held[side] = false; }
  /** 팡트와 파라드를 바로 쓴다 */
  lunge(age = 0) { const me = this.me, fast = me.rip > 0; if (me.lunge(fast ? RIPOSTE : TELL, age)) { this.at = { L: -9, R: -9 }; me.rip = 0; this.events.push(fast ? 'riposte' : 'lunge'); } }
  parade() { if (this.me.parade()) this.events.push('guard'); }
  private move(side: Side, age = 0) { if (this.me.walk(side === 'L' ? -1 : 1, age)) this.events.push(side === 'L' && this.me.x <= -HALF + .02 ? 'edge' : 'step'); }

  /* ----- 진행. 잘게 나눠 불러서 기기 속도와 상관없이 결과가 같다 ----- */
  step(h: number) {
    this.now += h; this.tired = Math.max(0, this.tired - h * .3); const { me, foe } = this; me.rip = Math.max(0, me.rip - h); if (this.last) this.lastT += h; else this.time = Math.max(0, this.time - h);
    if (this.held.L !== this.held.R && me.act === 'free' && this.now > this.again) { this.again = this.now + .05; this.move(this.held.L ? 'L' : 'R'); } // 꾹 누르면 계속 걷는다
    this.seen.push({ x: me.x, act: me.act, t: me.t }); if (this.seen.length > 80) this.seen.shift();
    this.think(h); for (const f of [me, foe]) this.advance(f, h);
    const a = this.strikes(me), b = this.strikes(foe); if (!a && !b) return;
    const left = (f: Fencer) => f.act === 'lunge' ? f.tell - f.t : 9;
    if ((a || b) && left(me) < TIE && left(foe) < TIE && this.gap <= REACH + .3) { this.clash(); return; }
    if (a && foe.act === 'lunge' && foe.t > foe.tell - LEAP_T - .06 && this.reaches(foe)) { this.clash(); return; } // 이미 뛰어드는 칼과는 맞부딪힌다
    if (a) this.land(me, foe); else this.land(foe, me);
  }
  private clash() { this.events.push('clash'); for (const f of [this.me, this.foe]) { f.set('hurt'); f.x = clamp(f.x - f.face * .2, -HALF, HALF); } }
  private strikes(f: Fencer) { return f.act === 'lunge' && f.t >= f.tell; }
  /** 찌르기가 닿는지. 몸이 앞으로 쏠린 상대는 더 가깝다 */
  reaches(y: Fencer) { return this.gap - (y.act === 'open' && y.t < y.open * .85 ? STRETCH : 0) <= REACH; }
  private land(f: Fencer, y: Fencer) {
    const mine = f === this.me; if (this.reaches(y) && !(y.act === 'parry' && y.t < (mine ? PARRY : this.shield))) { this.score[mine ? 0 : 1]++; this.events.push(mine ? 'hit' : 'foeHit'); y.set('hurt'); f.t = f.tell; f.act = 'free'; return; }
    if (!mine && y.act === 'parry' && y.t < this.shield && this.reaches(y)) { f.open = this.S.open * this.soft; f.set('open'); y.set('free'); y.rip = SOON; y.idle = 0; this.events.push('parade'); return; }
    const wall = mine && y.act === 'parry' && y.t < PARRY && this.gap <= REACH + .1;
    if (mine) this.tired = Math.min(3, this.tired + 1); // 헛찌르기가 이어지면 지쳐서 빈틈이 길어진다
    f.open = mine ? OPEN + (this.tired - 1) * .22 : this.S.open * this.soft; f.set('open'); this.events.push(wall ? 'parry' : mine ? 'miss' : 'foeMiss');
  }
  private advance(f: Fencer, h: number) {
    f.t += h;
    if (f.act === 'step') {
      const k = clamp(f.t / STEP_T, 0, 1), lo = f.face > 0 ? -HALF : this.me.x + .62, hi = f.face > 0 ? this.foe.x - .62 : HALF; f.x = clamp(f.from + f.face * f.go * STEP * k * (2 - k), lo, hi);
      if (k === 1) { const n = f.next as 0 | 1 | -1; f.set('free'); if (n) f.walk(n); }
    } else if (f.act === 'lunge' && f === this.foe && f.t > f.tell - LEAP_T) f.x = Math.max(f.x - LEAP * h / LEAP_T, this.me.x + .62);
    else if (f.act === 'open' ? f.t > f.open : f.act === 'hurt' ? f.t > .45 : f.act === 'feint' ? f.t > .2 : f.act === 'parry' && f.t > (f === this.me ? this.shield + f.rest : PARRY + .2)) { if (f === this.me && f.act === 'parry') f.drop(); else f.set('free'); }
  }

  /* ----- NPC: 조금 전의 내 모습(react초 전)만 보고 정한다. 그래서 사람보다 빨리 알아챌 수 없다 ----- */
  private think(h: number) {
    const { S, R, foe, rnd } = this, back = Math.round(S.react * this.soft / h), see = this.seen[Math.max(0, this.seen.length - 1 - back)]; this.wait -= h; this.goalT -= h; this.bored += h; if (foe.act !== 'free') return;
    if (this.drill) { const D = this.drill, q = this.gap; if (!D.thrust || this.wait > 0) return; if (q > 1.5) { foe.walk(1); this.wait = .22; } else if (q < 1.05 && HALF - foe.x > .3) { foe.walk(-1); this.wait = .22; } else { this.thrust(S.tell / D.rate); this.wait = .9; } return; }
    const d = foe.x - see.x, room = HALF - foe.x, id = see.act + (this.now - back * h - see.t).toFixed(1), fresh = id !== this.judged, tell = S.tell * this.soft * (.92 + rnd() * .3);
    const far = REACH + LEAP; // 뛰어들면 닿는 거리
    if (see.act === 'open' && fresh) { this.judged = id; if (d - STRETCH <= far && rnd() < S.counter) { this.thrust(Math.min(.32, tell * .62)); return; } }
    if (see.act === 'parry' && fresh) { this.judged = id; this.wait = Math.max(this.wait, .2); if (d <= far && rnd() < S.counter * .7) { this.thrust(tell * .85); return; } } // 막기가 끝나는 틈을 노린다
    if ((see.act === 'lunge' || (see.act === 'step' && this.me.go > 0)) && d < REACH + .34 && fresh) { this.judged = id; if (room > .45 && rnd() < S.dodge * R.dodge) { foe.walk(-1); this.wait = S.pace * .4; return; } if (rnd() < S.parry) { foe.set('parry'); this.wait = .1; return; } if (rnd() < S.dodge * .5) { this.thrust(tell * .85); return; } }
    if (d <= REACH + .04 && rnd() < h * 9 * S.parry) { if (room > .3 && rnd() < .7) foe.walk(-1); else if (rnd() < .7) foe.set('parry'); else this.thrust(tell * .85); return; } // 너무 가까우면 빠지거나 막는다
    if (d <= far - .03 && rnd() < h * S.rate * R.rate * (1 + this.bored * .25) * (room < .4 ? 3 : 1)) { if (rnd() < S.feint) { foe.set('feint'); this.events.push('foeTell'); this.wait = .1; } else this.thrust(tell); return; }
    if (this.goalT <= 0) { this.goal = 1.4 + rnd() * .4 + R.far - Math.min(.3, Math.max(0, this.bored - 1.5) * .12); this.goalT = .6 + rnd(); }
    if (this.wait <= 0) { this.wait = S.pace * (.6 + rnd() * .9); if (d > this.goal + .13) foe.walk(1); else if (d < this.goal - .1 && room > .05) foe.walk(-1); }
  }
  private thrust(tell: number) { this.bored = 0; if (this.foe.lunge(tell)) this.events.push('foeTell'); }
  /** 끝났으면 이긴 쪽(1 나, -1 상대), 아니면 0. 점이 난 뒤에 묻는다 */
  winner() {
    const [a, b] = this.score; if (a >= GOAL || b >= GOAL) return a > b ? 1 : -1; if (this.time > 0) return 0; if (a !== b) return a > b ? 1 : -1;
    this.last = true; return this.lastT < 20 ? 0 : this.me.x + this.foe.x > 0 ? 1 : -1; // 오래 끌면 더 앞으로 나온 쪽이 이긴다
  }
}

/* ===== 친구와 1대1 =====
   두 사람의 조건이 똑같다. 찌르기 전에 팔을 당기는 동작이 상대에게 보이므로, 소식이 조금 늦어도 보고 피할 수 있다 */
export const FAR = REACH + LEAP; // 뛰어들면 닿는 거리
const GUARD = .5, DRAW = .62, SLIP = 1.15, MEET = .07, H = 1 / 60;
export type Told = { what: 'hit' | 'miss' | 'clash' | 'parade'; who: 0 | 1 };
export class FriendBout {
  tick = 0; big = 0; /** 3부터 파라드가 있다 */ rules = 3; private up = [-9, -9]; f: [Fencer, Fencer] = [new Fencer(1), new Fencer(-1)]; score: [number, number] = [0, 0]; time = 45; last = false; lastT = 0; phase: 'play' | 'point' | 'ready' | 'over' = 'play'; pt = 0; /** 마지막 점을 딴 쪽 */ who: 0 | 1 = 0; won: 0 | 1 | null = null; told: Told[] = [];
  private held = [[false, false], [false, false]]; private at = [[-9, -9], [-9, -9]]; private again = [0, 0]; private tired = [0, 0];
  constructor() { this.reset(); }
  clone() { const c = new FriendBout(); Object.assign(c, this); c.f = this.f.map(f => Object.assign(new Fencer(f.face), f)) as [Fencer, Fencer]; c.score = [...this.score]; c.told = []; c.held = this.held.map(a => [...a]); c.at = this.at.map(a => [...a]); c.again = [...this.again]; c.tired = [...this.tired]; c.up = [...this.up]; return c; }
  get gap() { return this.f[1].x - this.f[0].x; }
  private reset() { this.f[0].x = -GAP / 2; this.f[1].x = GAP / 2; for (const f of this.f) { f.set('free'); f.go = 0; f.rip = f.idle = 0; } this.held = [[false, false], [false, false]]; }
  input(p: 0 | 1, c: number) {
    const s = c & 1, o = 1 - s, f = this.f[p], now = this.tick * H; if (c > 1) { this.held[p][s] = false; if (c === 2 && this.rules > 2) { if (this.up[p] === this.tick && this.phase === 'play') f.parade(); this.up[p] = this.tick; } return; } /* 같은 순간에 왼쪽을 두 번 떼면 파라드 */ if (this.phase !== 'play') return;
    const both = this.held[p][o] || now - this.at[p][o] < PAIR; this.held[p][s] = true; this.at[p][s] = now; this.again[p] = now + .3;
    if (both) { if (f.act === 'step' && f.t < PAIR + .02) f.x = f.from; if (f.lunge(f.rip > 0 ? .3 : DRAW)) { this.at[p] = [-9, -9]; f.rip = 0; } } else f.walk(s ? 1 : -1);
  }
  step() {
    this.tick++; const now = this.tick * H; if (this.phase === 'over') return; this.pt += H;
    if (this.phase === 'point') { if (this.pt >= 1.15) { const [a, b] = this.score; if (a >= GOAL || b >= GOAL || this.last || (this.time <= 0 && a !== b)) this.end(this.who, a, b); else { this.phase = 'ready'; this.pt = 0; this.reset(); } } return; }
    if (this.phase === 'ready') { if (this.pt >= .7) { this.phase = 'play'; this.pt = 0; } return; }
    if (this.last) this.lastT += H; else this.time = Math.max(0, this.time - H);
    if (!this.last && this.time <= 0) { const [a, b] = this.score; if (a !== b) { this.end(a > b ? 0 : 1, a, b); return; } this.last = true; this.big++; this.phase = 'ready'; this.pt = 0; this.reset(); return; }
    if (this.lastT > 20) { this.big++; this.phase = 'over'; this.won = null; return; }
    this.f.forEach((f, p) => { const [l, r] = this.held[p]; if (l !== r && f.act === 'free' && now > this.again[p]) { this.again[p] = now + .05; f.walk(l ? -1 : 1); } this.tired[p] = Math.max(0, this.tired[p] - H * .3); this.move(f, p); });
    const [x, y] = this.f, a = x.act === 'lunge' && x.t >= x.tell, b = y.act === 'lunge' && y.t >= y.tell; if (!a && !b) return; const left = (f: Fencer) => f.act === 'lunge' ? f.tell - f.t : 9;
    if (left(x) < MEET && left(y) < MEET && this.gap <= REACH + .3) { this.big++; this.told.push({ what: 'clash', who: a ? 0 : 1 }); for (const f of this.f) { f.set('hurt'); f.x = clamp(f.x - f.face * .2, -HALF, HALF); } return; }
    this.land(a ? 0 : 1); if (a && b && this.phase === 'play') this.land(1);
  }
  private end(w: 0 | 1, a: number, b: number) { this.big++; this.phase = 'over'; this.won = a === b ? null : w; }
  private land(p: 0 | 1) {
    const f = this.f[p], y = this.f[1 - p], d = this.gap - (y.act === 'open' && y.t < y.open * .85 ? STRETCH : 0); if (d <= REACH) { this.big++; if (y.act === 'parry' && y.t < GUARD) { f.open = SLIP; f.set('open'); y.set('free'); y.rip = .9; y.idle = 0; this.told.push({ what: 'parade', who: p }); return; } this.score[p]++; this.who = p; this.told.push({ what: 'hit', who: p }); y.set('hurt'); f.act = 'free'; this.phase = 'point'; this.pt = 0; return; }
    this.tired[p] = Math.min(3, this.tired[p] + 1); f.open = SLIP + (this.tired[p] - 1) * .25; f.set('open'); this.told.push({ what: 'miss', who: p });
  }
  private move(f: Fencer, p: number) {
    f.t += H; f.rip = Math.max(0, f.rip - H); const lo = p ? this.f[0].x + .62 : -HALF, hi = p ? HALF : this.f[1].x - .62;
    if (f.act === 'step') { const k = clamp(f.t / STEP_T, 0, 1); f.x = clamp(f.from + f.face * f.go * STEP * k * (2 - k), lo, hi); if (k === 1) { const n = f.next as 0 | 1 | -1; f.set('free'); if (n) f.walk(n); } }
    else if (f.act === 'lunge') { if (f.t > f.tell - LEAP_T) f.x = clamp(f.x + f.face * LEAP * H / LEAP_T, lo, hi); } else if (f.act === 'open' ? f.t > f.open : f.act === 'parry' ? f.t > GUARD + f.rest : f.act === 'hurt' && f.t > .45) { if (f.act === 'parry') f.drop(); else f.set('free'); }
  }
}
