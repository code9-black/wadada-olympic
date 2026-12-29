/* 태권도의 규칙. 화면 없이 시험할 수 있다.
   공격마다 막기가 따로 있다. 몸통막기는 몸통차기를, 얼굴막기는 머리차기를 막는다. 막은 팔이 없는 쪽을 차면 들어간다.
   빠른 몸통차기는 느린 머리차기보다 먼저 닿는다. 하지만 얼굴막기로 막으면 상대가 더 오래 휘청여 3점을 노릴 수 있다.
   뒤차기(4점)는 느리지만 어느 막기로도 못 막는다. 뒤로 빠지기는 무엇이든 피하지만 잠깐뿐이라 때를 맞춰야 하고, 너무 일찍 빠지면 맞는다.
   상대는 먼저 다가와 준비 동작을 보여 준다. 그것을 보고 고른다. 멀리서 차면 헛발질이 되어 휘청인다 */
import { clamp, type Side } from './rules.ts';
import type { Look } from './athlete.ts';

export type Move = 'guard' | 'high' | 'body' | 'head' | 'spin' | 'back'; // 몸통막기, 얼굴막기, 몸통 돌려차기, 머리 돌려차기, 뒤차기, 뒤로 빠지기
export type Kick = 'body' | 'head' | 'spin';
export const kicks = (a: string): a is Kick => a === 'body' || a === 'head' || a === 'spin';
export const blocks = (a: string) => a === 'guard' || a === 'high';
const stops = (y: string, kick: string) => kick === 'body' ? y === 'guard' : kick === 'head' && y === 'high', other = (m: Act): Move => m === 'guard' ? 'high' : 'guard';
export type Act = Move | 'free' | 'off' | 'hurt';
export const POINT = { body: 2, head: 3, spin: 4 }, CLOCK = 45;
export const HIT = { body: .22, head: .4, spin: .75 };   // 내 발이 닿기까지
export const GUARD = .8, WHIFF = .8, BLOCKED = .8, HOLD = 1.3, WIDE = 1.35, EVADE = .46, RETREAT = .9; // 막는 시간, 헛발질과 막힌 뒤에 휘청이는 시간, 팔을 바꿔 가며 막는 가장 긴 시간, 머리차기가 막히면 더 휘청이는 정도, 빠진 동안 안 맞는 시간, 빠졌다가 돌아오기까지
const PAIR = .16, KEEP = .16;                 // 두 버튼을 함께 누른 것으로 보는 시간, 조금 일찍 누른 버튼을 기억하는 시간
/** 무엇이 무엇을 이기는가 */
export const BEATS: Record<Move, Move[]> = { guard: ['body'], high: ['head'], head: ['guard'], body: ['high', 'head', 'spin'], spin: ['guard', 'high'], back: ['spin'] };
export const answer = (m: Move): Move => m === 'body' ? 'guard' : m === 'head' ? 'high' : m === 'guard' ? 'head' : m === 'spin' ? 'back' : 'body';

export interface Fighter { act: Act; t: number; /** 발이 닿는 때, 또는 동작이 끝나는 때 */ end: number }
export interface Stage { name: string; badge: string; body: number; head: number; /** 뒤차기의 준비 시간. 0이면 이 단계에는 뒤차기와 빠지기가 없다 */ spin: number; guard: number; /** 막힌 뒤 휘청이는 시간 */ off: number; react: number; counter: number; feint: number; rest: [number, number]; /** 준비 동작의 이름을 보여 준다 */ tag: boolean }
export const TKD_STAGES: Stage[] = [
  { name: '1단계', badge: '브론즈', body: .95, head: 1.2, spin: 0, guard: 1.5, off: 1.15, react: .42, counter: .85, feint: 0, rest: [.75, 1.5], tag: true },
  { name: '2단계', badge: '실버', body: .62, head: .82, spin: 1.05, guard: .98, off: .85, react: .34, counter: .8, feint: .16, rest: [.55, 1.3], tag: true },
  { name: '3단계', badge: '골드', body: .54, head: .76, spin: .84, guard: .9, off: .68, react: .28, counter: .95, feint: .36, rest: [.4, 1.15], tag: false },
  { name: '4단계', badge: '다이아', body: .5, head: .71, spin: .78, guard: .84, off: .62, react: .25, counter: .97, feint: .42, rest: [.35, 1], tag: false },
  { name: '5단계', badge: '태권 왕', body: .46, head: .66, spin: .72, guard: .78, off: .56, react: .22, counter: 1, feint: .5, rest: [.28, .85], tag: false }
];
/* ----- NPC의 성격: 좋아하는 동작이 다르다 ----- */
export interface Rival { id: string; name: string; line: string; like: { guard: number; high: number; body: number; head: number; spin?: number }; sly: number; look: Look }
export const FIGHTERS: Rival[] = [
  { id: 'panda', name: '아기 판다', line: '느긋하게 자주 막아!', like: { guard: 1.1, high: .8, body: 1, head: .7 }, sly: 1, look: { hair: 3, hairC: '#2b2a33', shirt: '#ff5a4c', skin: '#f7d9b8', acc: 0 } },
  { id: 'chick', name: '병아리', line: '몸통 돌려차기를 좋아해!', like: { guard: .5, high: .4, body: 1.8, head: .7 }, sly: 1, look: { hair: 5, hairC: '#d9912f', shirt: '#ff5a4c', skin: '#f7cfa5', acc: 0 } },
  { id: 'kangaroo', name: '캥거루', line: '높이 차! 머리 돌려차기 대장!', like: { guard: .4, high: .5, body: 1, head: 1.7, spin: .9 }, sly: .8, look: { hair: 2, hairC: '#8a4f2a', shirt: '#ff5a4c', skin: '#e9b98a', acc: 0 } },
  { id: 'fox', name: '여우', line: '차는 척 속임수를 써!', like: { guard: .65, high: .65, body: 1, head: 1 }, sly: 1.9, look: { hair: 1, hairC: '#d2622a', shirt: '#ff5a4c', skin: '#f7cfa5', acc: 0 } },
  { id: 'tiger', name: '호랑이 관장', line: '빠르고 묵직해! 뒤차기를 조심해!', like: { guard: .5, high: .5, body: 1, head: 1.1, spin: .9 }, sly: 1, look: { hair: 1, hairC: '#c9701f', shirt: '#ff5a4c', skin: '#e9b98a', acc: 1 } },
  { id: 'dragon', name: '전설의 용', line: '전설이야. 끝까지 보고 골라!', like: { guard: .6, high: .6, body: 1, head: 1, spin: .8 }, sly: 1.1, look: { hair: 4, hairC: '#2d6f5c', shirt: '#ff5a4c', skin: '#f3c092', acc: 2 } },
  { id: 'champ', name: '챔피언', line: '내 버릇까지 읽어. 이길 수 있어?', like: { guard: .6, high: .6, body: 1, head: 1 }, sly: 1, look: { hair: 0, hairC: '#22203a', shirt: '#ff5a4c', skin: '#c98d5c', acc: 6 } }
];
export const TKD_RIVALS = [['panda', 'chick'], ['kangaroo', 'fox'], ['champ'], ['tiger'], ['dragon']];

export type Event = 'guard' | 'kick' | 'foeBody' | 'foeHead' | 'foeGuard' | 'swap' | 'feint' | 'block' | 'blockHigh' | 'foeBlock' | 'foeBlockHigh' | 'hitBody' | 'hitHead' | 'hitSpin' | 'foeHitBody' | 'foeHitHead' | 'foeHitSpin' | 'foeSpin' | 'back' | 'evade' | 'foeEvade' | 'clash' | 'whiff' | 'slip' | 'foeWhiff';
const fresh = (): Fighter => ({ act: 'free', t: 0, end: 0 });
export class Match {
  me = fresh(); foe = fresh(); score: [number, number] = [0, 0]; time = CLOCK; last = false; events: Event[] = []; /** 상대가 다가온 정도 0~1 */ near = 0; /** 마지막으로 벌어진 일을 말해 줄 때 쓴다 */ chain = 0;
  private S: Stage; private R: Rival; private rnd: () => number; private seen: Act[] = []; private now = 0; private at = { L: -9, R: -9 }; private want: { m: Move; t: number } | null = null; private wait = 1; private habit: Record<Move, number> = { guard: 0, high: 0, body: 0, head: 0, spin: 0, back: 0 }; private told: Move[] = []; private judged = false; private saw = false; private tired = 0; private turn = -1; private soft: number;
  constructor(st: number, rival: Rival, recent: number[] = [], rnd = Math.random) { this.S = TKD_STAGES[st]; this.R = rival; this.rnd = rnd; const avg = recent.length ? recent.reduce((a, b) => a + b, 0) / recent.length : 0; this.soft = 1 + clamp(-avg * .02, 0, .16); }
  get stage() { return this.S; }
  /** 연습: 상대가 이것만 되풀이한다. 'off'는 휘청이고 서 있기. rate가 작을수록 느리다 */
  drill: { m: Move | 'off'; rate: number } | null = null;

  /* ----- 두 버튼: 왼쪽 몸통막기, 오른쪽 몸통차기, 함께 머리차기 ----- */
  press(side: Side, late = 0) {
    const o: Side = side === 'L' ? 'R' : 'L', t = this.now + clamp(late, -.1, .02), me = this.me, age = clamp(-late, 0, .1), both = t - this.at[o] < PAIR; this.at[side] = t;
    if (both) { this.at.L = this.at.R = -9; if ((blocks(me.act) || me.act === 'body') && me.t < PAIR + .03) { me.act = 'free'; this.begin('head', age); } else if (me.act === 'free') this.begin('head', age); else this.want = { m: 'head', t }; return; }
    this.use(side === 'L' ? 'guard' : 'body', age);
  }
  /** 기술 하나를 바로 쓴다. 막고 있을 때 다른 막기를 고르면 팔만 옮긴다 */
  use(m: Move, age = 0) {
    const me = this.me; if (blocks(m) && blocks(me.act)) { if (me.act !== m) { me.act = m; me.end = Math.max(Math.min(me.t + GUARD, HOLD), me.t + this.until(m)); this.habit[m]++; this.events.push('swap'); } return; }
    if (me.act === 'free') this.begin(m, age); else this.want = { m, t: this.now };
  }
  /** 상대의 차기를 알맞게 막고 있으면 그 발이 올 때까지 팔을 내리지 않는다. 빨리 알아본 아이가 손해 보지 않게 */
  private until(m: Move) { const f = this.foe; return this.turn <= 0 && kicks(f.act) && stops(m, f.act as Kick) ? f.end - f.t + .05 : 0; }
  private begin(m: Move, age: number) { this.want = null; Object.assign(this.me, { act: m, t: age, end: kicks(m) ? HIT[m] : m === 'back' ? RETREAT : Math.max(GUARD, age + this.until(m)) }); this.events.push(blocks(m) ? 'guard' : m === 'back' ? 'back' : 'kick'); this.habit[m]++; }

  step(h: number) {
    this.now += h; this.tired = Math.max(0, this.tired - h * .4); if (!this.last) this.time = Math.max(0, this.time - h); const { me, foe } = this; this.seen.push(me.act); if (this.seen.length > 80) this.seen.shift();
    this.think(h); me.t += h; foe.t += h; this.near += ((foe.act === 'free' ? 0 : 1) - this.near) * Math.min(1, h * 13);
    // 거의 함께 닿으면 먼저 시작한 쪽이 아니라 먼저 닿은 쪽부터 따진다
    const a = this.kicks(me) ? me.t - me.end : -9, b = this.kicks(foe) ? foe.t - foe.end : -9; if (a >= 0 && a >= b) this.land(true); else if (b >= 0) this.land(false);
    for (const f of [me, foe]) if ((blocks(f.act) || f.act === 'off' || f.act === 'hurt' || f.act === 'back') && f.t >= f.end) { const w = f === foe; Object.assign(f, fresh()); if (w) this.rest(); }
    if (me.act === 'free' && this.want) { if (this.now - this.want.t < KEEP) this.begin(this.want.m, 0); else this.want = null; }
  }
  private kicks(f: Fighter) { return kicks(f.act); }
  private put(f: Fighter, act: Act, end: number) { Object.assign(f, { act, t: 0, end }); if (f === this.foe && act === 'free') this.rest(); }
  /** 발이 닿는 순간 */
  private land(mine: boolean) {
    const x = mine ? this.me : this.foe, y = mine ? this.foe : this.me, k = x.act as Kick, say = (a: Event, b: Event) => this.events.push(mine ? a : b);
    if (mine && y.act === 'free') { this.tired = Math.min(3, this.tired + 1); this.put(x, 'off', (WHIFF + (this.tired - 1) * .25) * (k === 'spin' ? 1.6 : 1)); // 헛발질이 이어지면 더 오래 휘청인다
      this.events.push('whiff'); return; } // 멀어서 안 닿는다
    if (y.act === 'hurt') { this.put(x, 'free', 0); return; } // 방금 맞은 선수는 다시 맞지 않는다
    if (y.act === 'back' && y.t < EVADE) { this.put(x, 'off', this.S.off * this.soft * (k === 'spin' ? 1.5 : .8)); this.put(y, 'free', 0); this.events.push('evade'); return; } // 뒤로 빠져서 헛찼다
    if (y.act === k) { this.put(x, 'hurt', .35); this.put(y, 'hurt', .35); this.events.push('clash'); return; }
    if (stops(y.act, k)) { const big = k === 'head'; this.put(x, 'off', (mine ? BLOCKED : this.S.off * this.soft) * (big ? WIDE : 1)); if (!mine) this.put(y, 'free', 0); say(big ? 'foeBlockHigh' : 'foeBlock', big ? 'blockHigh' : 'block'); return; }
    if (k !== 'body' && y.act === 'body') { this.put(x, 'off', mine ? WHIFF : this.S.off); say('slip', 'foeWhiff'); return; } // 낮고 빠른 발이 먼저다
    this.score[mine ? 0 : 1] += POINT[k]; this.chain = mine ? this.chain + 1 : 0; say(k === 'body' ? 'hitBody' : k === 'head' ? 'hitHead' : 'hitSpin', k === 'body' ? 'foeHitBody' : k === 'head' ? 'foeHitHead' : 'foeHitSpin'); this.put(y, 'hurt', .6); this.put(x, 'free', 0);
  }

  /* ----- NPC: 조금 전의 내 모습만 본다. 내가 자주 쓰는 동작을 기억해 그것을 이기는 동작을 조금 더 고른다 ----- */
  private rest() { if (this.drill) { this.wait = 1; return; } const [a, b] = this.S.rest; this.wait = (a + this.rnd() * (b - a)) * this.soft; this.turn = -1; }
  private pick(but?: Move): Move {
    const h = this.habit, sum = 2 + h.guard + h.high + h.body + h.head + h.spin + h.back, w = (m: Move) => m === but || (this.told.length > 1 && this.told.every(q => q === m)) ? 0 : (m === 'back' ? 0 : m === 'spin' ? this.S.spin ? this.R.like.spin ?? .55 : 0 : this.R.like[m]) * (1 + 1.6 * BEATS[m].reduce((p, q) => p + h[q], 0) / sum);
    const all: Move[] = ['guard', 'high', 'body', 'head', 'spin']; let z = this.rnd() * all.reduce((p, m) => p + w(m), 0); for (const m of all) { z -= w(m); if (z < 0) return m; } return 'body';
  }
  private show(m: Move, quick = 1) {
    const S = this.S, len = (kicks(m) ? S[m] : S.guard) * this.soft * (.93 + this.rnd() * .24) * quick; Object.assign(this.foe, { act: m, t: 0, end: len }); this.told = [m, ...this.told].slice(0, 2); for (const k of ['guard', 'high', 'body', 'head', 'spin', 'back'] as Move[]) this.habit[k] *= .86;
    this.events.push(blocks(m) ? 'foeGuard' : m === 'body' ? 'foeBody' : m === 'head' ? 'foeHead' : 'foeSpin'); this.turn = this.rnd() < S.feint * this.R.sly * (blocks(m) ? .5 : 1) ? .24 + this.rnd() * .1 : -1;
  }
  private think(h: number) {
    if (this.drill) { if (this.foe.act !== 'free') return; this.wait -= h; if (this.wait > 0) return; const { m, rate } = this.drill; if (m === 'off') { Object.assign(this.foe, { act: 'off', t: 0, end: 1.5 / rate }); this.events.push('foeGuard'); } else { this.show(m, 1 / rate); this.turn = -1; } return; }
    const { foe, S } = this, see = this.seen[Math.max(0, this.seen.length - 1 - Math.round(S.react * this.soft / h))]; if (see !== 'off') this.judged = false; if (see !== 'spin') this.saw = false; else if (!this.saw && this.me.act === 'spin') { this.saw = true; if (this.rnd() < S.counter && (foe.act === 'free' || blocks(foe.act))) { this.show('body'); this.turn = -1; foe.end = Math.min(foe.end, .3); return; } } // 느린 뒤차기를 보면 빠른 몸통차기로 끊는다
    if (this.turn > 0 && foe.t >= this.turn && (this.kicks(foe) || blocks(foe.act))) { const m = blocks(foe.act) ? other(foe.act) : this.pick(foe.act as Move); this.show(m); this.turn = -1; this.events.push('feint'); return; } // 차는 척하다가 다른 동작, 또는 막은 팔 바꾸기. 새 동작의 준비는 처음부터 보여 준다
    if (foe.act !== 'free') return; this.wait -= h;
    if (see === 'off' && !this.judged) { this.judged = true; if (this.rnd() < S.counter) { this.show('body'); this.turn = -1; foe.end = Math.min(foe.end, .34); return; } } // 휘청이는 틈을 노린다
    if (this.wait <= 0) this.show(this.pick());
  }
  winner() { if (this.time > 0) return 0; const [a, b] = this.score; if (a !== b) return a > b ? 1 : -1; this.last = true; return 0; }
}

/* ===== 친구와 1대1 =====
   두 사람의 조건이 똑같다. 차기 전의 준비 동작이 상대에게 보이고, 보고 나서 고를 시간이 있다: 몸통차기는 몸통막기로, 머리차기는 얼굴막기나 더 빠른 몸통차기로, 몸통막기는 머리차기로, 얼굴막기는 몸통차기로 */
export const SLOW = { body: .6, head: 1.2, guard: 1.7, high: 1.7, spin: 1.5, back: 1.05 }, H = 1 / 60;
const TWIN = .06, REST = .4, DODGE = .58; // 거의 함께 닿은 것으로 보는 시간, 막기를 풀고 다시 막기까지, 빠져서 안 맞는 시간
export type Told = { what: 'hit' | 'block' | 'slip' | 'clash' | 'evade'; who: 0 | 1; kick: Kick };
export class FriendMatch {
  tick = 0; big = 0; /** 1은 얼굴막기가 없던 때, 2는 왼쪽을 두 번 눌러 얼굴을 막던 때, 3은 뒤차기와 뒤로 빠지기까지 */ rules = 3; f: [Fighter, Fighter] = [fresh(), fresh()]; score: [number, number] = [0, 0]; time = CLOCK; last = false; lastT = 0; phase: 'play' | 'over' = 'play'; won: 0 | 1 | null = null; told: Told[] = [];
  private at = [[-9, -9], [-9, -9]]; private want: ({ m: Move; t: number } | null)[] = [null, null]; private open = [-9, -9]; private low = [-9, -9];
  clone() { const c = new FriendMatch(); Object.assign(c, this); c.f = [{ ...this.f[0] }, { ...this.f[1] }]; c.score = [...this.score]; c.told = []; c.at = this.at.map(a => [...a]); c.want = [...this.want]; c.open = [...this.open]; c.low = [...this.low]; return c; }
  /** c: 0 왼쪽, 1 오른쪽. 판 3부터 같은 순간의 0, 0은 얼굴막기, 2는 뒤로 빠지기, 3은 뒤차기 */
  input(p: 0 | 1, c: number) {
    if (this.phase === 'over') return; if (c > 1) { if (this.rules > 2) this.ask(p, c === 2 ? 'back' : 'spin', this.tick * H); return; }
    if (this.rules > 2 && c === 0) { const g = this.f[p], twice = this.low[p] === this.tick; this.low[p] = this.tick; if (twice) { this.at[p] = [-9, -9]; if (blocks(g.act)) g.act = 'high'; else this.ask(p, 'high', this.tick * H); return; } if (blocks(g.act) && this.tick * H - this.at[p][1] >= PAIR) { g.act = 'guard'; this.at[p][0] = this.tick * H; return; } }
    const s = c, now = this.tick * H, f = this.f[p], both = now - this.at[p][1 - s] < PAIR; this.at[p][s] = now;
    if (both) { this.at[p] = [-9, -9]; if ((blocks(f.act) || f.act === 'body') && f.t < PAIR + .03) f.act = 'free'; this.ask(p, 'head', now); } else if (!s && blocks(f.act) && this.rules > 1) f.act = other(f.act); else this.ask(p, s ? 'body' : 'guard', now);
  }
  private ask(p: number, m: Move, t: number) { if (this.f[p].act === 'free' && (!blocks(m) || t >= this.open[p])) { this.f[p] = { act: m, t: 0, end: SLOW[m] }; this.want[p] = null; } else this.want[p] = { m, t }; }
  step() {
    this.tick++; if (this.phase === 'over') return; const now = this.tick * H; if (this.last) this.lastT += H; else this.time = Math.max(0, this.time - H); const [x, y] = this.f; x.t += H; y.t += H;
    const kick = (f: Fighter) => kicks(f.act), due = (f: Fighter) => kick(f) ? f.t - f.end : -9, a = due(x), b = due(y);
    if (a >= 0 || b >= 0) { if (x.act === y.act && Math.abs(a - b) < TWIN) { this.big++; this.told.push({ what: 'clash', who: 0, kick: x.act as Kick }); x.act = y.act = 'hurt'; x.t = y.t = 0; x.end = y.end = .4; } else this.land(a >= b ? 0 : 1); }
    this.f.forEach((f, p) => { if ((blocks(f.act) || f.act === 'off' || f.act === 'hurt' || f.act === 'back') && f.t >= f.end) { if (blocks(f.act)) this.open[p] = now + REST; this.f[p] = fresh(); } const w = this.want[p]; if (this.f[p].act === 'free' && w) { if (now - w.t < KEEP) this.ask(p, w.m, w.t); else this.want[p] = null; } });
    const [s, r] = this.score; if (this.time <= 0 && s !== r) { this.big++; this.phase = 'over'; this.won = s > r ? 0 : 1; } else if (this.time <= 0 && !this.last) { this.last = true; this.big++; } else if (this.lastT > 15) { this.big++; this.phase = 'over'; }
  }
  private land(p: 0 | 1) {
    const x = this.f[p], q = 1 - p, y = this.f[q], kick = x.act as Kick, off = (end = 1.1) => { this.f[p] = { act: 'off', t: 0, end }; };
    if (y.act === 'hurt') { this.f[p] = fresh(); return; } this.big++;
    if (y.act === 'back' && y.t < DODGE) { off(kick === 'spin' ? 1.9 : 1); this.f[q] = fresh(); this.told.push({ what: 'evade', who: p, kick }); return; }
    if (stops(y.act, kick)) { off(kick === 'head' ? 1.6 : 1.1); this.f[q] = fresh(); this.told.push({ what: 'block', who: p, kick }); return; }
    if (kick !== 'body' && y.act === 'body') { off(); this.told.push({ what: 'slip', who: p, kick }); return; } // 낮고 빠른 발이 먼저다
    this.score[p] += POINT[kick]; this.told.push({ what: 'hit', who: p, kick }); this.f[q] = { act: 'hurt', t: 0, end: .7 }; this.f[p] = fresh();
  }
}
