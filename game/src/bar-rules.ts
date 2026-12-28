/* 철봉의 규칙. 화면 없이 시험할 수 있다.
   th는 철봉에 매달린 몸의 각도(라디안). 0이 맨 아래, +가 오른쪽. 크게 돌기 시작하면 한 바퀴마다 2π씩 쌓인다.
   모든 조작은 하나다: 몸이 표시(Note)에 닿는 순간 그 버튼을 누른다 */
import { clamp, type Side } from './rules.ts';
import type { Look } from './athlete.ts';

const { sin, cos, PI, sqrt, abs, max, min } = Math, TAU = PI * 2, RAD = PI / 180;
const OM = 3.05;               // 흔들림의 빠르기
const OVER = 1.86, BIG = 2.4;  // 이 힘을 넘으면 한 바퀴를 넘어간다, 크게 돌 때의 힘
const LAZY = .14, PUSH = .3;   // 놓쳐도 조금은 커지고, 잘 맞추면 많이 커진다
export const FINE = .085, OKAY = .18; // 완벽, 좋아 판정(초)
const SOON = .35, PAIR = .13;  // 이만큼 일찍 누르면 놓친 것(마구 누르기 막기), 두 버튼이 함께로 치는 시간
export const LET_GO = 1.9, AIR = 1.7; // 손을 놓는 각도, 공중에 떠 있는 시간
const ease = (k: number) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };

/** 기술 셋: 쉬움, 보통, 어려움. at은 표시가 놓인 각도, gap은 표시 사이의 시간(초) */
export const TRICKS = [
  { name: '한 손 놓기', level: '쉬움', points: 1, at: [152, 208], gap: .52 },
  { name: '빙글 비틀기', level: '보통', points: 1.5, at: [138, 180, 222], gap: .46 },
  { name: '날아서 잡기', level: '어려움', points: 2.5, at: [120, 160, 200, 240], gap: .42 }
].map(k => ({ ...k, at: k.at.map(a => a * RAD) }));
/* 점수 10점: 흔들기 1 + 기술 5 + 기술의 정확도 1.5 + 큰 돌기 0.5 + 착지 2 */
const TIMING = .5, GIANT = .125;

export type Mark = 'perfect' | 'good' | 'miss';
export interface Note { kind: 'pump' | 'power' | 'trick' | 'land'; side: Side | 'B'; th: number; /** 기술 번호 */ k: number; /** 몸이 닿은 시각 */ at: number | null; /** 0~1, 아직이면 null */ q: number | null; mark: Mark | null; why: 'early' | 'late' | 'side' | '' }
export type Landing = 'stick' | 'step' | 'fall';
export type Ev = { what: 'note'; note: Note } | { what: 'pass'; v: number } | { what: 'over' } | { what: 'trick'; k: number; clean: boolean; got: number } | { what: 'go' } | { what: 'touch' } | { what: 'landed'; how: Landing; got: number };

const grade = (e: number) => { const a = abs(e); return a <= .045 ? 1 : a <= OKAY ? 1 - (a - .045) / (OKAY - .045) * .45 : 0; };

export class Routine {
  th = -.44; v = 0; t = 0; phase: 'swing' | 'giant' | 'air' | 'done' = 'swing'; airAt = 0;
  notes: Note[] = []; ev: Ev[] = []; pumps: number[] = []; clean: (boolean | null)[] = [null, null, null]; landing: Landing | null = null;
  /** 지금까지 받은 점수 */
  score = 0; combo = 0; best = 0; readonly rnd: () => number;
  private one: { side: Side; e: number; t: number } | null = null; private touched = false;
  constructor(rnd: () => number = Math.random) { this.rnd = rnd; this.pump(1); }
  private add(kind: Note['kind'], side: Note['side'], th: number, k = -1) { this.notes.push({ kind, side, th, k, at: null, q: null, mark: null, why: '' }); }
  /** 가는 쪽 버튼: 오른쪽으로 갈 때는 오른쪽 */
  private pump(dir: number) { this.add('pump', dir > 0 ? 'R' : 'L', 0); }
  /** 흔들림의 힘. 0~2, 2면 맨 위까지 */
  get power() { return this.phase === 'swing' ? this.v * this.v / (2 * OM * OM) + 1 - cos(this.th) : BIG; }
  /** 넘어가기까지 얼마나 찼나 0~1 */
  get full() { return clamp(this.power / OVER, 0, 1); }
  get turn() { return Math.floor(this.th / TAU + 1e-6); }
  get note(): Note | null { return this.notes.find(n => n.q === null) ?? null; }
  /** 지금 하고 있는 기술. 큰 돌기를 하며 다음 기술을 기다릴 때도 그 기술 */
  get trick() { return this.phase === 'giant' ? clamp(Math.floor((this.th + 1.6) / TAU) - 1, -1, 3) : -1; }

  private speed(th: number) { // 크게 돌 때: 아래에서는 휙, 기술을 하는 위에서는 고르고 느리게
    const k = Math.floor(th / TAU + 1e-6), a = th - k * TAU, fast = OM * sqrt(2 * (BIG - 1 + cos(a))), T = TRICKS[k - 1]; if (!T) return fast;
    const f = T.at[0], l = T.at[T.at.length - 1], w = ease((a - f + .8) / .5) * ease((l + .65 - a) / .45); return fast + ((T.at[1] - f) / T.gap - fast) * w;
  }
  private move(th: number, v: number, dt: number): [number, number] {
    if (this.phase === 'giant') { v = this.speed(th + this.speed(th) * dt / 2); return [th + v * dt, v]; }
    v -= OM * OM * sin(th) * dt; return [th + v * dt, v];
  }
  /** 몸이 표시에 닿을 때까지 남은 시간. 지났으면 음수, 멀면 9 */
  eta(n: Note): number {
    if (n.at !== null) return n.at - this.t; if (n.kind === 'land') return this.phase === 'air' ? this.airAt + AIR - this.t : 9;
    if (this.phase === 'giant' && n.th - this.th > 5) return 9;
    let { th, v } = this; for (let s = 0; s < 1.3; s += 1 / 120) { const was = th;[th, v] = this.move(th, v, 1 / 120); if ((was - n.th) * (th - n.th) <= 0 && was !== n.th) return s + (n.th - was) / (th - was) / 120; } return 9;
  }

  tap(side: Side, late = 0) {
    const n = this.note; if (!n || this.phase === 'done') return; const e = clamp(late, -.1, .1) - this.eta(n);
    if (n.kind === 'land') {
      if (e < -.5) return; const o = this.one; if (!o) { this.one = { side, e, t: this.t }; return; }
      if (o.side !== side) this.land((o.e + e) / 2, true); return;
    }
    if (e < -(n.kind === 'trick' ? .26 : SOON)) return;
    if (n.side !== side) this.hit(n, 0, 'side'); else this.hit(n, grade(e), e < 0 ? 'early' : 'late', e);
  }
  private hit(n: Note, q: number, why: Note['why'], e = 0) {
    n.q = q; n.mark = !q ? 'miss' : abs(e) <= FINE ? 'perfect' : 'good'; n.why = q ? '' : why; this.combo = q ? this.combo + 1 : 0; this.best = max(this.best, this.combo); this.ev.push({ what: 'note', note: n });
    if (n.kind === 'pump') {
      this.pumps.push(q); const dir = n.side === 'R' ? 1 : -1, p = this.power + LAZY + q * PUSH;
      if (dir > 0 && p > OVER) this.over(); else { const add = min(p, 1.8) - this.power; if (add > 0) this.v = (this.v < 0 ? -1 : 1) * sqrt(this.v * this.v + 2 * OM * OM * add); if (n.at !== null) this.pump(-dir); }
    }
    if (n.kind === 'power') this.score += GIANT * q;
    if (n.kind === 'trick') {
      const all = this.notes.filter(o => o.k === n.k && o.kind === 'trick'); if (all.some(o => o.q === null)) return;
      const T = TRICKS[n.k], good = all.filter(o => o.q).length, clean = good === all.length, avg = all.reduce((a, o) => a + o.q!, 0) / all.length, got = T.points * (clean ? 1 : good / all.length * .4) + TIMING * avg;
      this.clean[n.k] = clean; this.score += got; this.ev.push({ what: 'trick', k: n.k, clean, got });
    }
  }
  private over() {
    this.phase = 'giant'; this.score += this.pumps.reduce((a, b) => a + b, 0) / this.pumps.length; this.ev.push({ what: 'over' });
    TRICKS.forEach((T, k) => { const c = (k + 1) * TAU; this.add('power', 'R', c); let same = 0, was: Side | null = null; const first: Side = this.rnd() < .5 ? 'L' : 'R';
      T.at.forEach((a, i) => { let s: Side = i === 0 ? first : this.rnd() < .7 ? (was === 'L' ? 'R' : 'L') : was!; if (i && s === was && ++same > 1) s = was === 'L' ? 'R' : 'L'; if (i === T.at.length - 1 && T.at.every((_, j) => !j || j === i || this.notes[this.notes.length - j].side === first) && s === first) s = first === 'L' ? 'R' : 'L'; was = s; this.add('trick', s, c + a, k); }); });
    this.add('power', 'R', 4 * TAU);
  }
  private land(e: number, both: boolean) {
    const n = this.note!, a = abs(e), how: Landing = a > OKAY + .02 ? 'fall' : a <= .1 && both ? 'stick' : 'step', got = how === 'stick' ? 2 - max(0, a - .045) * 5 : how === 'step' ? (both ? 1.2 : 1) : .3;
    n.q = how === 'stick' ? 1 : how === 'step' ? .6 : 0; n.mark = how === 'stick' ? 'perfect' : how === 'step' ? 'good' : 'miss'; n.why = how === 'fall' ? (e < 0 ? 'early' : 'late') : both ? '' : 'side'; this.landing = how; this.score += got; this.one = null; this.ev.push({ what: 'note', note: n }, { what: 'landed', how, got });
  }

  step(dt: number) {
    if (this.phase === 'done') return; const was = this.th; this.t += dt;
    if (this.phase === 'air') {
      const k = this.t - this.airAt; if (this.one && this.t - this.one.t > PAIR) this.land(this.one.e, false);
      if (!this.touched && k >= AIR) { this.touched = true; this.ev.push({ what: 'touch' }); } if (!this.landing && k > AIR + OKAY + .02) this.land(9, false);
      if (k > AIR + 1.1) this.phase = 'done'; return;
    }
    [this.th, this.v] = this.move(this.th, this.v, dt);
    for (const n of this.notes) if (n.at === null && (was - n.th) * (this.th - n.th) <= 0 && was !== n.th && (n.kind !== 'pump' || n === this.notes[this.notes.length - 1] && (this.th > was) === (n.side === 'R'))) {
      n.at = this.t - dt * (1 - (n.th - was) / (this.th - was)); if (n.kind === 'pump' || n.kind === 'power') this.ev.push({ what: 'pass', v: abs(this.v) }); if (n.kind === 'pump' && n.q !== null && this.phase === 'swing') this.pump(n.side === 'R' ? -1 : 1);
    }
    for (const n of [...this.notes]) if (n.q === null && n.at !== null && this.t - n.at > OKAY) this.hit(n, 0, 'late');
    if (this.phase === 'giant' && this.th > 4 * TAU + LET_GO) { this.phase = 'air'; this.airAt = this.t; this.add('land', 'B', 0); this.ev.push({ what: 'go' }); }
  }
  get total() { return Math.round(clamp(this.score, 0, 10) * 100) / 100; }
}

/* ===== NPC ===== */
export interface BarNpc { id: string; name: string; bias: number; look: Look }
const N = (id: string, name: string, bias: number, shirt: string, skin: string, hair: number, hairC: string, acc = 0): BarNpc => ({ id, name, bias, look: { hair, hairC, shirt, skin, acc } });
export const GYMNASTS: BarNpc[] = [
  N('monkey', '원숭이', .8, '#ff9a3d', '#e9b98a', 1, '#6b3d22'), N('squirrel', '다람쥐', .65, '#35b56a', '#f3c092', 5, '#a8542a'), N('bat', '박쥐', .55, '#9068ea', '#f7cfa5', 0, '#22203a', 1),
  N('cat', '고양이', .7, '#ff7ab0', '#f7cfa5', 2, '#3b2a20'), N('top', '팽이', .4, '#3d7dff', '#c98d5c', 3, '#3b2a20', 2), N('panda', '판다', .25, '#5b6b8f', '#f7cfa5', 4, '#22203a'),
  N('sloth', '나무늘보', .05, '#8fcf6a', '#e9b98a', 0, '#8a5a33', 3), N('champ', '챔피언', 1, '#26365f', '#c98d5c', 0, '#22203a', 6)
];
export const BAR_STAGES = [
  { name: '예선', badge: '브론즈', lo: 3.2, hi: 6.6, ref: 6 },
  { name: '준결승', badge: '실버', lo: 5.4, hi: 8.3, ref: 7.6 },
  { name: '결승', badge: '골드', lo: 7, hi: 9.35, ref: 8.8 }
];
export const barLineup = (st: number) => GYMNASTS.filter(n => n.id !== (st === 2 ? 'sloth' : 'champ'));
/** 경기 전에 정해 두는 NPC의 점수. 내 최근 점수에 조금 맞춘다 */
export function npcScore(n: BarNpc, st: number, recent: number[], rnd = Math.random) {
  const S = BAR_STAGES[st], avg = recent.length ? recent.reduce((a, b) => a + b, 0) / recent.length : S.ref, shift = clamp((avg - S.ref) * .3, st === 2 ? -.4 : -1.2, .3);
  return Math.round(clamp(S.lo + (S.hi - S.lo) * clamp(n.bias + (rnd() - .5) * .35, 0, 1) + shift, 1, 9.8) * 100) / 100;
}
