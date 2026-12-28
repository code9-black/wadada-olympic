/* 수영 50m의 규칙. 화면 없이 시험할 수 있다.
   pos는 헤엄친 거리(0~50). 25에서 벽을 차고 돌아온다 */
import { Beat, clamp, type Side, type Tap } from './rules.ts';
import type { Look } from './athlete.ts';

export const POOL = 25, DIST = 50, LIMIT = 75;
export const TEMPO = { topRate: 3.1, fastGap: .15, perfect: .13, good: .28, base: .5 }; // 달리기보다 느긋하게, 초당 3번이면 가장 빠르다
const MAXV = 2.2;
const PAIR = .12;      // 두 버튼을 이 시간 안에 누르면 함께 누른 것
export const NEAR = 2.4, HIT = .95; // 벽까지 남은 거리: 이 안에서 누르면 빠름 / 완벽
export const BREATHS = [12, 32, 40]; // 숨을 쉬는 자리. 벽 가까이에는 없다
export const BREATH_LEN = 1.5; // 숨쉬기 신호가 떠 있는 시간(초)

/** 몸의 상태. 그림과 소리가 이것을 보고 바뀐다 */
export type State = 'block' | 'dive' | 'glide' | 'swim' | 'flip' | 'bump' | 'reach' | 'done';
export type TurnKind = 'perfect' | 'early' | 'late';
const FLIP = .42, STUN = .8;
/* 미끄러지는 빠르기: 처음 속도에서 점점 줄어든다 */
const GLIDE: Record<TurnKind, [number, number]> = { perfect: [4.4, 1.35], early: [3, 1], late: [2.3, .7] }; // 속도, 이어지는 시간

export class Body {
  pos = 0; v = 0; state: State = 'block'; since = 0; fin: number | null = null; turn: TurnKind | null = null; touch: TurnKind | null = null; tired = -9;
  private glide = 0; private slack = 1; private spin = FLIP;
  private to(s: State, t: number) { this.state = s; this.since = t; }
  dive(t: number, v: number, len = 1.5) { if (this.state !== 'block') return; this.v = v; this.glide = len; this.to('dive', t); }
  /** 벽 앞에서 두 버튼. 알맞은 때가 아니면 null */
  wall(t: number): TurnKind | null {
    if (this.state === 'bump') { this.kick('late', t); return 'late'; }
    if (this.state !== 'swim' && this.state !== 'glide') return null;
    const home = this.pos >= POOL, left = (home ? DIST : POOL) - this.pos; if (left > NEAR || (home ? this.touch : this.turn)) return null;
    const k = left <= HIT ? 'perfect' : 'early';
    if (home) { this.touch = k; this.slack = k === 'perfect' ? 2.5 : 1.2; this.to('reach', t); }
    else { this.turn = k; this.spin = Math.max(FLIP, left / 2.1); this.to('flip', t); } // 멀리서 돌면 벽까지 가느라 늦다
    return k;
  }
  private kick(k: TurnKind, t: number) { this.pos = POOL; this.turn = k; [this.v, this.glide] = GLIDE[k]; this.to('glide', t); }
  step(dt: number, t: number, power: number) {
    const age = t - this.since, was = this.pos;
    if (this.state === 'block' || this.state === 'done') { this.v = 0; return; }
    if (this.state === 'dive' && age > .5) this.state = 'glide'; // 물에 들어간 뒤에도 미끄러지는 시간은 이어진다
    if (this.state === 'glide' && age > this.glide) this.to('swim', t);
    if (this.state === 'flip') { // 벽까지 남은 거리를 돌면서 다 간다
      const left = Math.max(.001, this.spin - (age - dt)); this.pos = Math.min(POOL, this.pos + (POOL - this.pos) * Math.min(1, dt / left)); this.v = (this.pos - was) / dt;
      if (age >= this.spin) this.kick(this.turn!, t); return;
    }
    if (this.state === 'bump') { this.v = 0; if (age > STUN) this.kick('late', t); return; }
    if (this.state === 'reach') { const f = age < .45 ? this.slack : .55; this.v += (Math.max(.9, 1.7 * f) - this.v) * Math.min(1, dt / .1); }
    else if (this.state === 'swim') { const want = MAXV * power * (t - this.tired < 1.8 ? .5 : 1); this.v += (want - this.v) * dt / (want > this.v ? .5 : .75); }
    else this.v += (1.75 - this.v) * dt / .75;
    this.pos += this.v * dt;
    if (was < POOL && this.pos >= POOL) { this.pos = POOL; this.v = 0; this.turn = 'late'; this.to('bump', t); }
    if (this.pos >= DIST) { this.fin = t - dt + dt * (DIST - was) / (this.pos - was); this.pos = DIST; this.v = 0; this.to('done', t); }
  }
}

/** 두 버튼을 눌렀을 때 일어난 일 */
export type Act = { what: 'dive'; quick: boolean } | { what: 'stroke'; tap: Tap } | { what: 'breath' } | { what: 'turn' | 'touch'; how: TurnKind } | { what: 'early' };

/** 이 기기에서 직접 헤엄치는 선수 */
export class Swimmer {
  body = new Body(); beat = new Beat(TEMPO); hold = 0; // hold: 부정 출발을 하면 이때까지 못 뛴다
  /** 지금 숨쉬기 신호가 떠 있으면 시작한 시각 */
  cue: number | null = null; breaths = 0; missed = 0;
  private next = 0; private held = -9; private power = 0; private resume = false;
  private one: { side: Side; t: number; gap: number; back: { last: Side | null; t: number; avg: number; q: number; combo: number; n: number } } | null = null;
  tap(side: Side, t: number): Act | null {
    const b = this.body; if (b.state === 'done' || t < this.hold) return null;
    if (b.state === 'block') { const r = t - this.hold; b.dive(t, this.hold ? 3.6 : r < .3 ? 4.9 : r < .55 ? 4.4 : 3.9); this.one = { side, t, gap: 0, back: this.keep() }; return { what: 'dive', quick: !this.hold && r < .3 }; }
    const o = this.one;
    // 바로 앞에 다른 버튼을 눌렀고, 그 앞은 비어 있었으면 두 버튼을 함께 누른 것. 마구 누르기는 여기에 안 걸린다
    if (o && o.side !== side && t - o.t <= PAIR && o.gap > .09) { this.one = null; Object.assign(this.beat, o.back); return this.both(t); }
    const gap = o ? t - o.t : 9, back = this.keep(); this.one = { side, t, gap, back };
    if (b.state !== 'swim' && b.state !== 'glide') return null;
    if (this.resume) { // 숨을 쉬고 나면 박자를 잃지 않고 이어 간다
      this.resume = false; const c = this.beat; c.last = side; c.t = t; c.n++; return { what: 'stroke', tap: { kind: 'good', dt: 0 } };
    }
    return { what: 'stroke', tap: this.beat.tap(side, t) };
  }
  private keep() { const { last, t, avg, q, combo, n } = this.beat; return { last, t, avg, q, combo, n }; }
  private rest(t: number, len: number) { this.power = Math.max(.6, this.beat.power(t)); this.held = t + len; this.resume = this.beat.n > 1; }
  private both(t: number): Act | null {
    if (this.body.state === 'dive') return null;
    if (this.cue !== null) { this.cue = null; this.breaths++; this.rest(t, .75); return { what: 'breath' }; }
    const home = this.body.pos >= POOL, how = this.body.wall(t);
    if (how) { this.rest(t, how === 'late' ? 1.3 : 2.1); return { what: home ? 'touch' : 'turn', how }; }
    if (this.body.state === 'flip' || this.body.state === 'reach') return null;
    this.beat.q = Math.max(0, this.beat.q - .08); this.rest(t, .3); return { what: 'early' };
  }
  /** 벽까지 남은 거리. 벽 앞이 아니면 null */
  get near(): number | null { const b = this.body, left = (b.pos >= POOL ? DIST : POOL) - b.pos; return (b.state === 'swim' || b.state === 'glide') && left <= 5 ? left : null; }
  /** 화면이 멈춰 있던 동안 NPC가 대신 간 자리에서 이어 헤엄친다 */
  resumeAt(x: number, t: number, fin: number | null) {
    const b = this.body; if (fin !== null) { b.pos = DIST; b.v = 0; b.fin = fin; b.state = 'done'; return; } if (x <= b.pos) return;
    b.pos = x; b.v = 1.4; b.state = 'swim'; b.since = t; if (x >= POOL) b.turn ??= 'late'; this.cue = null; while (this.next < BREATHS.length && x >= BREATHS[this.next]) this.next++;
  }
  step(dt: number, t: number) {
    const b = this.body;
    if (this.next < BREATHS.length && b.pos >= BREATHS[this.next]) { this.next++; this.cue = t; }
    if (this.cue !== null && t - this.cue > BREATH_LEN) { this.cue = null; this.missed++; b.tired = t; }
    b.step(dt, t, t < this.held ? Math.max(this.power, this.beat.power(t)) : this.beat.power(t));
  }
}

/* ===== NPC ===== */
export interface SwimNpc { id: string; name: string; bias: number; react: number; dive: number; glide: number; turn: TurnKind; puff?: number; w: (p: number) => number; look: Look }
const N = (id: string, name: string, cap: string, skin: string, hairC: string, o: Partial<SwimNpc>): SwimNpc => ({ id, name, bias: .5, react: .25, dive: 4.3, glide: 1.5, turn: 'early', w: () => 1, look: { hair: 0, hairC, shirt: cap, skin, acc: 0 }, ...o });
export const SWIMMERS: SwimNpc[] = [
  N('dolphin', '돌고래', '#4fb6ff', '#f7cfa5', '#3b2a20', { bias: .25, glide: 2.6, dive: 5 }),                  // 잠수를 오래 한다
  N('frog', '개구리', '#6fd05f', '#e9b98a', '#3b2a20', { bias: .35, turn: 'perfect', w: p => .95 + .1 * p }),     // 턴을 잘한다
  N('splash', '물장구', '#ff8fb3', '#f3c092', '#b4532a', { bias: .3, puff: 40, w: p => 1.28 - .5 * p }),          // 초반에 무리하다 숨이 찬다
  N('penguin', '펭귄', '#5a6ee0', '#f7cfa5', '#22203a', { bias: .6, react: .12, dive: 5.3 }),                    // 뛰어들기 선수
  N('otter', '수달', '#ffffff', '#c98d5c', '#5a3a26', { bias: .5 }),                                            // 늘 같은 빠르기
  N('duck', '오리', '#ffe04a', '#f3c092', '#7a4a2b', { bias: .7, turn: 'late', w: p => 1 + .08 * Math.sin(p * 25) }), // 벽에 콩 부딪힌다
  N('jelly', '해파리', '#c39bff', '#f7cfa5', '#5a3a86', { bias: .95, react: .5, w: p => .96 + .08 * p }),          // 느긋하다
  N('champ', '챔피언', '#26365f', '#c98d5c', '#22203a', { bias: 0, react: .13, dive: 5.1, glide: 1.8, turn: 'perfect', w: p => 1 + .05 * p })
];
export const SWIM_STAGES = [
  { name: '예선', badge: '브론즈', lo: 28.6, hi: 34.2, ref: 28.6, wob: .07 },
  { name: '준결승', badge: '실버', lo: 24.6, hi: 28, ref: 24.6, wob: .03 },
  { name: '결승', badge: '골드', lo: 23, hi: 26, ref: 23.4, wob: .01 }
];
export const swimLineup = (st: number) => SWIMMERS.filter(n => n.id !== (st === 2 ? 'jelly' : 'champ'));

const HZ = 60;
/** 출발 전에 끝까지 정해 둔 NPC의 헤엄. 경기 중에는 바꾸지 않는다 */
export class NpcSwim {
  pos = 0; v = 0; state: State = 'block'; tired = false; readonly fin: number; readonly turn: TurnKind;
  private log: { x: number; v: number; s: State; tired: boolean }[] = [];
  constructor(n: SwimNpc, st: number, recent: number[], rnd = Math.random) {
    const S = SWIM_STAGES[st], avg = recent.length ? recent.reduce((a, b) => a + b, 0) / recent.length : S.ref, shift = clamp((avg - S.ref) * .35, -.7, st === 2 ? .7 : 2);
    const T = S.lo + (S.hi - S.lo) * clamp(n.bias + (rnd() - .5) * .3, 0, 1) + shift, react = n.react + [.3, .12, 0][st] * rnd(), seed = rnd() * 9, turnAt = .3 + rnd() * .5;
    const run = (V: number, out: typeof this.log | null) => {
      const b = new Body();
      for (let k = 0; k < 120 * HZ; k++) {
        const t = k / HZ; if (out) out.push({ x: b.pos, v: b.v, s: b.state, tired: t - b.tired < 1.8 });
        if (b.fin !== null) return b.fin;
        if (b.state === 'block' && t >= react) b.dive(t, n.dive, n.glide);
        const left = (b.pos >= POOL ? DIST : POOL) - b.pos;
        if (b.pos < POOL ? (n.turn === 'perfect' ? left < turnAt : n.turn === 'early' && left < 1.2 + turnAt) : left < turnAt + (n.id === 'champ' ? 0 : .5)) b.wall(t);
        if (n.puff && b.pos > n.puff && b.tired < 0) b.tired = t;
        b.step(1 / HZ, t, V * n.w(b.pos / DIST) * (1 + S.wob * Math.sin(t * 2.3 + seed)));
      }
      return 120;
    };
    let a = .25, z = 2; for (let i = 0; i < 20; i++) { const m = (a + z) / 2; run(m, null) > T ? a = m : z = m; }
    this.fin = run((a + z) / 2, this.log); this.turn = n.turn;
  }
  step(t: number) {
    const f = Math.max(0, t * HZ), i = Math.min(this.log.length - 1, f | 0), a = this.log[i], b = this.log[Math.min(this.log.length - 1, i + 1)];
    this.pos = a.x + (b.x - a.x) * Math.min(1, f - i); this.v = a.v; this.state = a.s; this.tired = a.tired;
  }
}

/* ===== 함께하기 ===== */
/** 소식에 상태를 숫자로 적는 순서 */
export const STATES: State[] = ['block', 'dive', 'glide', 'swim', 'flip', 'bump', 'reach', 'done'];
export interface SwimNews { t: number; x: number; v: number; s: State; tired: boolean }
const AHEAD = .7, PACE = 1.55;
export const TAKE = 2.5; // 이만큼 소식이 없으면 NPC가 이어 헤엄친다
/** 끊긴 자리를 NPC가 이어 헤엄친 곳. 마지막 소식만으로 정해져서 모든 기기에서 같다 */
export function carry(n: SwimNews, t: number) { return Math.min(DIST - .3, n.x + n.v * AHEAD) + PACE * Math.max(0, t - n.t - TAKE); }
export const carryFin = (n: SwimNews) => n.t + TAKE + (DIST - Math.min(DIST - .3, n.x + n.v * AHEAD)) / PACE;
/** 다른 기기에서 헤엄치는 친구 */
export class FriendSwim {
  pos = 0; v = 0; state: State = 'block'; tired = false; fin: number | null = null; auto = false; private last: SwimNews = { t: 0, x: 0, v: 0, s: 'block', tired: false }; private done = false;
  push(n: SwimNews, fin: boolean) {
    if (this.done) return; if (fin) { this.done = true; this.auto = false; this.fin = n.t; return; } if (n.t < this.last.t) return; this.last = n;
    if (this.fin !== null) { this.fin = null; this.pos = n.x; }
  }
  step(t: number, dt = 1 / 60) {
    const l = this.last, age = t - l.t; if (!this.done) { this.auto = age > TAKE; if (this.auto && t >= carryFin(l)) this.fin = carryFin(l); }
    if (this.fin !== null) { this.pos += (DIST - this.pos) * Math.min(1, dt * 14); if (DIST - this.pos < .05 || t - this.fin > .4) { this.pos = DIST; this.state = 'done'; } this.v = 0; return; }
    // 벽을 도는 동안에는 벽을 넘겨짚지 않는다
    const wall = l.x < POOL ? POOL : DIST, aim = this.auto ? carry(l, t) : Math.min(wall - .02, l.x + l.v * clamp(age, 0, AHEAD)), v = this.auto ? PACE : age < AHEAD ? l.v : 0;
    this.v += (v - this.v) * Math.min(1, dt * 10); const next = this.pos + v * dt; this.pos = Math.max(this.pos, Math.min(DIST - .1, next + (Math.max(aim, this.pos) - next) * Math.min(1, dt * 7)));
    this.state = this.auto ? 'swim' : l.s; this.tired = l.tired && !this.auto;
  }
}
