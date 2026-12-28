/* 멀리뛰기와 창던지기의 규칙. 화면 없이 시험할 수 있다.
   둘 다 고른 박자로 달리다가 버튼을 꾹 눌러 각도를 올리고, 떼는 순간 날아간다. 다른 점은 셋이다.
   - 멀리뛰기: 흰 구름판에 바짝 붙어서 뛰고, 모래에 닿을 때 두 버튼을 함께 눌러 다리를 쭉 뻗는다.
   - 창던지기: 던지고 나서 멈출 자리를 남겨야 하고, 바람에 따라 알맞은 높이가 달라지고, 창이 나는 동안 고르게 응원해 더 멀리 보낸다. */
import { Beat, clamp, type Side, type Tap } from './rules.ts';
import type { Look } from './athlete.ts';

const { abs, max, min, tan, PI, exp } = Math;
export type Event = 'jump' | 'javelin';
export const MAXV = 8.8, TOP = 75;   // 가장 빠른 달리기(m/초), 바늘이 올라가는 끝(도)
export const TAPPED = .26, LAG = .15; // 이보다 짧게 누르면 달리는 발걸음이다. LAG초가 지나야 바늘이 움직인다
export const ZONE = 11;              // 선 앞 이만큼부터 꾹 누를 수 있다
export const REACH = .16, PAIR = .13; // 착지 때 봐주는 시간, 두 버튼을 함께 누른 것으로 치는 시간
export const EV = {
  jump: { start: -30, best: 35, wide: 40, green: 9, rate: 70, edge: 0, line: .08, time: 1.3 },
  javelin: { start: -30, best: 42, wide: 44, green: 9, rate: 60, edge: 2, line: 0, time: 3.4 }
};
export type Foul = 'line' | 'fall' | 'time';
export type Note = { what: 'charge' } | { what: 'off'; gap: number; angle: number; green: boolean } | { what: 'foul'; why: Foul } | { what: 'feet'; q: number } | { what: 'down' };

export class Attempt {
  readonly ev: Event; readonly wind: number; readonly e: typeof EV.jump; beat = new Beat(); cheer = new Beat();
  x: number; v = 0; t = 0; phase: 'run' | 'fly' | 'done' = 'run'; notes: Note[] = [];
  /** 꾹 누르고 있는 버튼과, 바늘을 재기 시작한 시각 */
  hold: { side: Side; at: number } | null = null; charging = false; private down: { L: number | null; R: number | null } = { L: null, R: null };
  foul: Foul | null = null; /** 꾹 누르기는 했는데 늦게 뗐다 */ late = false; angle = 0; gap = 0; power = 0; airAt = 0; from = 0; idle = 0;
  /** 날아간 거리에서 덤을 뺀 것, 덤 */
  base = 0; feet: number | null = null; private one: { side: Side; q: number; t: number } | null = null; private spent = false; wind01 = 0; private touched = false;
  constructor(ev: Event, wind = 0, start = EV[ev].start) { this.ev = ev; this.wind = wind; this.e = EV[ev]; this.x = start; }
  /** 가장 멀리 가는 높이. 맞바람(음수)이면 낮게, 뒷바람이면 높게 */
  get best() { return this.e.best + this.wind * 6; }
  get inZone() { return this.phase === 'run' && this.x > -ZONE; }
  /** 여기서 꾹 누르기 시작하면 딱 맞게 끝난다 */
  get mark() { const need = LAG + this.best / this.e.rate; return -(this.e.edge + max(3, this.v) * need + (this.ev === 'jump' ? .8 : 1.1)); }
  /** 바늘. 끝까지 올라가면 다시 내려온다 */
  needle(t = this.t) { if (!this.hold) return 0; const a = max(0, t - this.hold.at - LAG) * this.e.rate % (TOP * 2); return a > TOP ? TOP * 2 - a : a; }
  isGreen(a: number) { return abs(a - this.best) <= this.e.green; }

  press(side: Side, late = 0): Tap | null {
    late = clamp(late, -.1, .1);
    if (this.phase === 'fly') {
      if (this.ev === 'javelin') return this.cheer.tap(side, this.t + late);
      const d = this.t + late - this.airAt - this.e.time; if (this.feet !== null || d < -.5) return null;
      if (this.one && this.one.side !== side) { this.land(this.one.q, true); return null; }
      if (!this.one && !this.spent) { this.one = { side, q: feetGrade(d), t: this.t }; this.spent = true; } return null;
    }
    if (this.phase !== 'run' || this.charging) return null;
    this.down[side] = this.t + late; this.idle = 0; return this.beat.tap(side, this.t + late);
  }
  /** ok가 false면 알림 창처럼 끊긴 것이라 뛰지 않고 계속 달린다 */
  release(side: Side, late = 0, ok = true) {
    late = clamp(late, -.1, .1); this.down[side] = null; if (this.phase !== 'run' || this.hold?.side !== side) return;
    const a = this.needle(this.t + late), held = this.t + late - this.hold.at, x = this.x + this.v * late; this.hold = null; this.charging = false;
    if (!ok || held < TAPPED) return; this.go(a, x);
  }
  private go(a: number, x: number) {
    const e = this.e; this.angle = a; this.from = min(x, 0); this.airAt = this.t; this.gap = max(0, -x); this.power = clamp(this.v / MAXV, 0, 1);
    if (x > e.line) { this.fail('line'); return; }
    if (e.edge && -x < e.edge) this.foul = 'fall'; // 던졌지만 멈추지 못하고 선을 밟는다
    this.phase = 'fly'; this.base = reach(this.ev, this.power, a, this.best); this.notes.push({ what: 'off', gap: this.gap, angle: a, green: this.isGreen(a) });
  }
  private fail(why: Foul) { this.foul = why; this.late = this.charging || why === 'line' && this.airAt > 0; this.hold = null; this.charging = false; this.phase = 'done'; this.airAt = this.t; this.notes.push({ what: 'foul', why }); }
  private land(q: number, both: boolean) { this.feet = both ? q : q * .6; this.one = null; this.notes.push({ what: 'feet', q: this.feet }); }

  /** 날아가는 시간. 창은 멀리 갈수록 오래 난다 */
  get air() { return this.ev === 'jump' ? this.e.time : 2.3 + this.base / 50; }
  /** 0에서 1까지 날아간 정도 */
  get k() { return this.phase === 'run' ? 0 : clamp((this.t - this.airAt) / this.air, 0, 1); }
  /** 응원이 밀어 주는 정도 0~1 */
  get push() { return this.ev === 'javelin' ? clamp(this.wind01, 0, 1) : 0; }
  /** 선에서 잰 거리 */
  get dist() { return this.ev === 'jump' ? this.base + (this.feet ?? 0) * FEET - this.gap : this.base * (1 + CHEER * this.push) - this.gap; }
  /** 기록. 파울이면 null. 1cm까지 잰다 */
  get mark100() { return this.foul ? null : Math.round(max(.3, this.dist) * 100) / 100; }

  step(dt: number) {
    if (this.phase === 'done') return; this.t += dt; const e = this.e;
    if (this.phase === 'run') {
      if (this.inZone && !this.charging) for (const s of ['L', 'R'] as Side[]) { const d = this.down[s]; if (d === null) continue; if (this.hold?.side !== s && (!this.hold || d < this.hold.at)) this.hold = { side: s, at: max(d, this.t) }; }
      if (this.hold && this.t - this.hold.at > LAG) { if (!this.charging) this.notes.push({ what: 'charge' }); this.charging = true; }
      if (this.charging) this.v *= exp(-dt * .07); else { const want = MAXV * this.beat.power(this.t); this.v += (want - this.v) * dt / (want > this.v ? .8 : 1); }
      this.x += this.v * dt; this.idle += dt; if (this.x > e.line + .02) this.fail('line'); else if (this.t > 26 || (this.idle > 12 && this.v < .4)) this.fail('time'); return;
    }
    const f = this.t - this.airAt;
    if (this.ev === 'javelin') { this.wind01 += this.cheer.power(this.t) / .82 * dt / this.air; if (f >= this.air) this.end(); return; }
    if (this.one && this.t - this.one.t > PAIR) this.land(this.one.q, false);
    if (!this.touched && f >= this.air) { this.touched = true; this.notes.push({ what: 'down' }); }
    if (f > this.air + REACH) { if (this.one) this.land(this.one.q, false); if (this.feet === null) this.land(0, true); this.phase = 'done'; }
  }
  private end() { this.phase = 'done'; this.notes.push({ what: 'down' }); }
}
export const FEET = .4, CHEER = .09; // 착지와 응원이 더해 주는 최대치(m, 비율)
/** 모래에 닿는 순간과 어긋난 시간으로 0~1 */
export const feetGrade = (d: number) => { const a = abs(d); return a <= .06 ? 1 : a <= .26 ? 1 - (a - .06) / .2 * .7 : 0; };
export function reach(ev: Event, power: number, angle: number, best: number) {
  const A = max(.5, 1 - ((angle - best) / EV[ev].wide) ** 2); return ev === 'jump' ? 1.3 + 6.1 * power ** 1.3 * A : 6 + 60 * power ** 1.3 * A;
}
/** 그림에 쓰는 높이(m). k는 날아간 정도 */
export const arc = (ev: Event, dist: number, angle: number, k: number) => ev === 'jump' ? 4 * k * (1 - k) * clamp(dist * tan(clamp(angle, 14, 60) * PI / 180) / 4, .35, 2.1) : 1.7 * (1 - k) + 4 * k * (1 - k) * clamp(dist * tan(clamp(angle, 12, 62) * PI / 180) / 4 * .6, 1.2, 10);

/** 창던지기의 바람. 예선은 없고, 단계가 오르면 세진다. 뒷바람이 + */
export const winds = (ev: Event, st: number, rnd = Math.random) => [0, 1, 2].map(() => { if (ev === 'jump' || !st) return 0; const s = rnd() < .5 ? -1 : 1; return st === 1 ? s * (rnd() < .3 ? 0 : 1) : s * (rnd() < .4 ? 1 : 2); });

/* ===== NPC ===== */
export interface FieldNpc { id: string; name: string; bias: number; look: Look }
const N = (id: string, name: string, bias: number, shirt: string, skin: string, hair: number, hairC: string, acc = 0): FieldNpc => ({ id, name, bias, look: { hair, hairC, shirt, skin, acc } });
export const NPC: Record<Event, FieldNpc[]> = {
  jump: [N('roo', '캥거루', .82, '#ff9a3d', '#e9b98a', 1, '#8a5a33'), N('hopper', '메뚜기', .68, '#35b56a', '#f7cfa5', 0, '#2e4a2a', 1), N('rabbit', '산토끼', .6, '#ff7ab0', '#f7cfa5', 2, '#e8e2f0', 4), N('deer', '고라니', .45, '#b9764f', '#f3c092', 4, '#6b3d22'), N('flea', '벼룩', .34, '#9068ea', '#c98d5c', 5, '#22203a', 2), N('cheeta', '치타', .52, '#ffcf3d', '#e9b98a', 3, '#a8642a'), N('cub', '꼬마곰', .06, '#5b8cff', '#f3c092', 0, '#7a4a2b', 3), N('champ', '챔피언', 1, '#26365f', '#c98d5c', 0, '#22203a', 6)],
  javelin: [N('rocket', '로켓', .82, '#ff5a4c', '#f7cfa5', 1, '#22203a', 1), N('eagle', '독수리', .7, '#8a6a4a', '#e9b98a', 0, '#3b2a20'), N('sling', '새총', .58, '#35b56a', '#f3c092', 3, '#a8542a'), N('boom', '부메랑', .48, '#ff9a3d', '#c98d5c', 5, '#22203a'), N('hedge', '고슴도치', .38, '#9068ea', '#f7cfa5', 1, '#7a5a48', 2), N('plane', '비행기', .3, '#4fd0d8', '#f7cfa5', 2, '#5a3a86'), N('candy', '솜사탕', .06, '#ff9dc4', '#f7cfa5', 4, '#e58ab8', 4), N('champ', '챔피언', 1, '#26365f', '#c98d5c', 0, '#22203a', 6)]
};
export const EASY: Record<Event, string> = { jump: 'cub', javelin: 'candy' };
export const FIELD_STAGES: Record<Event, { name: string; badge: string; lo: number; hi: number; ref: number }[]> = {
  jump: [{ name: '예선', badge: '브론즈', lo: 2.3, hi: 4.6, ref: 4.7 }, { name: '준결승', badge: '실버', lo: 3.7, hi: 5.5, ref: 5.4 }, { name: '결승', badge: '골드', lo: 4.7, hi: 6.15, ref: 6 }],
  javelin: [{ name: '예선', badge: '브론즈', lo: 23, hi: 45, ref: 45 }, { name: '준결승', badge: '실버', lo: 36, hi: 55, ref: 52 }, { name: '결승', badge: '골드', lo: 45, hi: 60, ref: 57 }]
};
export const lineupOf = (ev: Event, st: number) => NPC[ev].filter(n => n.id !== (st === 2 ? EASY[ev] : 'champ'));
/** 경기 전에 정해 두는 NPC의 세 번. null은 파울. 내 최근 기록에 조금 맞춘다 */
export function npcMarks(ev: Event, n: FieldNpc, st: number, recent: number[], rnd = Math.random): (number | null)[] {
  const S = FIELD_STAGES[ev][st], avg = recent.length ? recent.reduce((a, b) => a + b, 0) / recent.length : S.ref, span = S.hi - S.lo, shift = clamp((avg - S.ref) * .3, st === 2 ? -span * .2 : -span * .45, span * .12);
  const top = S.lo + span * clamp(n.bias + (rnd() - .5) * .35, 0, 1) + shift, at = rnd() * 3 | 0;
  return [0, 1, 2].map(i => i !== at && rnd() < .2 ? null : Math.round(max(S.lo * .5, i === at ? top : top * (.8 + rnd() * .18)) * 100) / 100);
}
export const bestOf = (l: (number | null)[]) => l.reduce<number>((a, b) => max(a, b ?? 0), 0);
