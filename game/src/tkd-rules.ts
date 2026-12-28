/* 태권도의 규칙. 화면 없이 시험할 수 있다.
   막기는 몸통차기를 막고, 머리차기는 막은 팔 위로 넘어가고, 빠른 몸통차기는 느린 머리차기보다 먼저 닿는다.
   상대는 먼저 다가와 준비 동작을 보여 준다. 그것을 보고 고른다. 멀리서 차면 헛발질이 되어 휘청인다 */
import { clamp, type Side } from './rules.ts';
import type { Look } from './athlete.ts';

export type Move = 'guard' | 'body' | 'head';
export type Act = Move | 'free' | 'off' | 'hurt';
export const POINT = { body: 2, head: 3 }, CLOCK = 45;
export const HIT = { body: .22, head: .4 };   // 내 발이 닿기까지
export const GUARD = .8, WHIFF = .8, BLOCKED = .8; // 막는 시간, 헛발질과 막힌 뒤에 휘청이는 시간
const PAIR = .16, KEEP = .16;                 // 두 버튼을 함께 누른 것으로 보는 시간, 조금 일찍 누른 버튼을 기억하는 시간
/** 무엇이 무엇을 이기는가 */
export const BEATS: Record<Move, Move> = { guard: 'body', head: 'guard', body: 'head' };
export const answer = (m: Move): Move => m === 'body' ? 'guard' : m === 'guard' ? 'head' : 'body';

export interface Fighter { act: Act; t: number; /** 발이 닿는 때, 또는 동작이 끝나는 때 */ end: number }
export interface Stage { name: string; badge: string; body: number; head: number; guard: number; /** 막힌 뒤 휘청이는 시간 */ off: number; react: number; counter: number; feint: number; rest: [number, number]; /** 준비 동작의 이름을 보여 준다 */ tag: boolean }
export const TKD_STAGES: Stage[] = [
  { name: '예선', badge: '브론즈', body: .95, head: 1.2, guard: 1.5, off: 1.15, react: .42, counter: .85, feint: 0, rest: [.75, 1.5], tag: true },
  { name: '준결승', badge: '실버', body: .62, head: .82, guard: .98, off: .85, react: .34, counter: .8, feint: .16, rest: [.55, 1.3], tag: true },
  { name: '결승', badge: '골드', body: .56, head: .74, guard: .9, off: .68, react: .28, counter: .95, feint: .36, rest: [.4, 1.15], tag: false }
];
/* ----- NPC의 성격: 좋아하는 동작이 다르다 ----- */
export interface Rival { id: string; name: string; line: string; like: Record<Move, number>; sly: number; look: Look }
export const FIGHTERS: Rival[] = [
  { id: 'panda', name: '아기 판다', line: '느긋하게 자주 막아!', like: { guard: 1.8, body: 1, head: .7 }, sly: 1, look: { hair: 3, hairC: '#2b2a33', shirt: '#ff5a4c', skin: '#f7d9b8', acc: 0 } },
  { id: 'chick', name: '병아리', line: '몸통차기를 좋아해!', like: { guard: .8, body: 1.8, head: .7 }, sly: 1, look: { hair: 5, hairC: '#d9912f', shirt: '#ff5a4c', skin: '#f7cfa5', acc: 0 } },
  { id: 'kangaroo', name: '캥거루', line: '높이 차는 머리차기 대장!', like: { guard: .8, body: 1, head: 1.7 }, sly: .8, look: { hair: 2, hairC: '#8a4f2a', shirt: '#ff5a4c', skin: '#e9b98a', acc: 0 } },
  { id: 'fox', name: '여우', line: '차는 척 속임수를 써!', like: { guard: 1.1, body: 1, head: 1 }, sly: 1.9, look: { hair: 1, hairC: '#d2622a', shirt: '#ff5a4c', skin: '#f7cfa5', acc: 0 } },
  { id: 'champ', name: '챔피언', line: '내 버릇까지 읽어. 이길 수 있어?', like: { guard: 1, body: 1, head: 1 }, sly: 1, look: { hair: 0, hairC: '#22203a', shirt: '#ff5a4c', skin: '#c98d5c', acc: 6 } }
];
export const TKD_RIVALS = [['panda', 'chick'], ['kangaroo', 'fox'], ['champ']];

export type Event = 'guard' | 'kick' | 'foeBody' | 'foeHead' | 'foeGuard' | 'feint' | 'block' | 'foeBlock' | 'hitBody' | 'hitHead' | 'foeHitBody' | 'foeHitHead' | 'clash' | 'whiff' | 'slip' | 'foeWhiff';
const fresh = (): Fighter => ({ act: 'free', t: 0, end: 0 });
export class Match {
  me = fresh(); foe = fresh(); score: [number, number] = [0, 0]; time = CLOCK; last = false; events: Event[] = []; /** 상대가 다가온 정도 0~1 */ near = 0; /** 마지막으로 벌어진 일을 말해 줄 때 쓴다 */ chain = 0;
  private S: Stage; private R: Rival; private rnd: () => number; private seen: Act[] = []; private now = 0; private at = { L: -9, R: -9 }; private want: { m: Move; t: number } | null = null; private wait = 1; private habit: Record<Move, number> = { guard: 0, body: 0, head: 0 }; private told: Move[] = []; private judged = false; private tired = 0; private turn = -1; private soft: number;
  constructor(st: number, rival: Rival, recent: number[] = [], rnd = Math.random) { this.S = TKD_STAGES[st]; this.R = rival; this.rnd = rnd; const avg = recent.length ? recent.reduce((a, b) => a + b, 0) / recent.length : 0; this.soft = 1 + clamp(-avg * .02, 0, .16); }
  get stage() { return this.S; }

  /* ----- 두 버튼: 왼쪽 막기, 오른쪽 몸통차기, 함께 머리차기 ----- */
  press(side: Side, late = 0) {
    const o: Side = side === 'L' ? 'R' : 'L', t = this.now + clamp(late, -.1, .02), me = this.me, age = clamp(-late, 0, .1), both = t - this.at[o] < PAIR; this.at[side] = t;
    if (both) { this.at.L = this.at.R = -9; if ((me.act === 'guard' || me.act === 'body') && me.t < PAIR + .03) { me.act = 'free'; this.begin('head', age); } else if (me.act === 'free') this.begin('head', age); else this.want = { m: 'head', t }; return; }
    const m: Move = side === 'L' ? 'guard' : 'body'; if (me.act === 'free') this.begin(m, age); else this.want = { m, t };
  }
  private begin(m: Move, age: number) { this.want = null; Object.assign(this.me, { act: m, t: age, end: m === 'guard' ? GUARD : HIT[m] }); this.events.push(m === 'guard' ? 'guard' : 'kick'); this.habit[m]++; }

  step(h: number) {
    this.now += h; this.tired = Math.max(0, this.tired - h * .4); if (!this.last) this.time = Math.max(0, this.time - h); const { me, foe } = this; this.seen.push(me.act); if (this.seen.length > 80) this.seen.shift();
    this.think(h); me.t += h; foe.t += h; this.near += ((foe.act === 'free' ? 0 : 1) - this.near) * Math.min(1, h * 13);
    // 거의 함께 닿으면 먼저 시작한 쪽이 아니라 먼저 닿은 쪽부터 따진다
    const a = this.kicks(me) ? me.t - me.end : -9, b = this.kicks(foe) ? foe.t - foe.end : -9; if (a >= 0 && a >= b) this.land(true); else if (b >= 0) this.land(false);
    for (const f of [me, foe]) if ((f.act === 'guard' || f.act === 'off' || f.act === 'hurt') && f.t >= f.end) { const w = f === foe; Object.assign(f, fresh()); if (w) this.rest(); }
    if (me.act === 'free' && this.want) { if (this.now - this.want.t < KEEP) this.begin(this.want.m, 0); else this.want = null; }
  }
  private kicks(f: Fighter) { return f.act === 'body' || f.act === 'head'; }
  private put(f: Fighter, act: Act, end: number) { Object.assign(f, { act, t: 0, end }); if (f === this.foe && act === 'free') this.rest(); }
  /** 발이 닿는 순간 */
  private land(mine: boolean) {
    const x = mine ? this.me : this.foe, y = mine ? this.foe : this.me, k = x.act as 'body' | 'head', say = (a: Event, b: Event) => this.events.push(mine ? a : b);
    if (mine && y.act === 'free') { this.tired = Math.min(3, this.tired + 1); this.put(x, 'off', WHIFF + (this.tired - 1) * .25); // 헛발질이 이어지면 더 오래 휘청인다
      this.events.push('whiff'); return; } // 멀어서 안 닿는다
    if (y.act === 'hurt') { this.put(x, 'free', 0); return; } // 방금 맞은 선수는 다시 맞지 않는다
    if (y.act === k) { this.put(x, 'hurt', .35); this.put(y, 'hurt', .35); this.events.push('clash'); return; }
    if (k === 'body' && y.act === 'guard') { this.put(x, 'off', mine ? BLOCKED : this.S.off * this.soft); if (!mine) this.put(y, 'free', 0); say('foeBlock', 'block'); return; }
    if (k === 'head' && y.act === 'body') { this.put(x, 'off', mine ? WHIFF : this.S.off); say('slip', 'foeWhiff'); return; } // 낮고 빠른 발이 먼저다
    this.score[mine ? 0 : 1] += POINT[k]; this.chain = mine ? this.chain + 1 : 0; say(k === 'body' ? 'hitBody' : 'hitHead', k === 'body' ? 'foeHitBody' : 'foeHitHead'); this.put(y, 'hurt', .6); this.put(x, 'free', 0);
  }

  /* ----- NPC: 조금 전의 내 모습만 본다. 내가 자주 쓰는 동작을 기억해 그것을 이기는 동작을 조금 더 고른다 ----- */
  private rest() { const [a, b] = this.S.rest; this.wait = (a + this.rnd() * (b - a)) * this.soft; this.turn = -1; }
  private pick(but?: Move): Move {
    const h = this.habit, sum = 2 + h.guard + h.body + h.head, w = (m: Move) => m === but || (this.told.length > 1 && this.told.every(q => q === m)) ? 0 : this.R.like[m] * (1 + 1.6 * h[BEATS[m]] / sum);
    const all: Move[] = ['guard', 'body', 'head']; let z = this.rnd() * all.reduce((p, m) => p + w(m), 0); for (const m of all) { z -= w(m); if (z < 0) return m; } return 'body';
  }
  private show(m: Move, quick = 1) {
    const S = this.S, len = (m === 'guard' ? S.guard : S[m]) * this.soft * (.93 + this.rnd() * .24) * quick; Object.assign(this.foe, { act: m, t: 0, end: len }); this.told = [m, ...this.told].slice(0, 2); for (const k of ['guard', 'body', 'head'] as Move[]) this.habit[k] *= .86;
    this.events.push(m === 'guard' ? 'foeGuard' : m === 'body' ? 'foeBody' : 'foeHead'); this.turn = m !== 'guard' && this.rnd() < S.feint * this.R.sly ? .24 + this.rnd() * .1 : -1;
  }
  private think(h: number) {
    const { foe, S } = this, see = this.seen[Math.max(0, this.seen.length - 1 - Math.round(S.react * this.soft / h))]; if (see !== 'off') this.judged = false;
    if (this.turn > 0 && foe.t >= this.turn && this.kicks(foe)) { const m = this.pick(foe.act as Move); this.show(m); this.turn = -1; this.events.push('feint'); return; } // 차는 척하다가 다른 동작. 새 동작의 준비는 처음부터 보여 준다
    if (foe.act !== 'free') return; this.wait -= h;
    if (see === 'off' && !this.judged) { this.judged = true; if (this.rnd() < S.counter) { this.show('body'); this.turn = -1; foe.end = Math.min(foe.end, .34); return; } } // 휘청이는 틈을 노린다
    if (this.wait <= 0) this.show(this.pick());
  }
  winner() { if (this.time > 0) return 0; const [a, b] = this.score; if (a !== b) return a > b ? 1 : -1; this.last = true; return 0; }
}
