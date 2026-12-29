/* 양궁의 규칙. 화면 없이 시험할 수 있다.
   거리의 단위는 과녁 고리 하나의 폭. 가운데가 (0, 0)이고 반지름은 10이다.
   바람 한 칸은 화살을 STEP만큼 밀고, 버튼 한 번은 조준을 STEP만큼 옮긴다. 그래서 바람이 부는 칸만큼 반대로 누르면 가운데에 맞는다 */
import { clamp, type Side } from './rules.ts';
import type { Look } from './athlete.ts';

export const STEP = 2.5, MOST = 4, ARROWS = 5, CLOCK = 15; // CLOCK: 한 발에 쓸 수 있는 시간(초)
export const FULL = .45;            // 이만큼은 당겨야 나간다. 더 짧으면 쏘지 않고 다시 겨눈다
const PAIR = .22;                   // 이 안에 두 버튼을 누르면 함께 누른 것이라 조준은 그대로 둔다
const SETTLE = 1.05;                // 흔들림이 잦아드는 때

export interface Stage { name: string; badge: string; winds: number[]; /** 겨누는 동안에도 바람이 바뀐다 */ gust: boolean; /** 바람이 몇 칸인지 화살표로 알려 준다 */ count: boolean; sway: number; /** 조준점이 움직이는 빠르기 */ quick: number; /** 당기고 이만큼(초) 지나면 팔이 떨린다 */ tire: number; /** 돌풍이 바뀌기까지 가장 짧은 시간 */ hold: number; /** 컴퓨터의 실수. 1보다 작으면 덜 틀린다 */ slip: number; ref: number }
/* 2026-12-29에 선생님이 해 보고 '조금 더 어렵게'라고 해서 단계마다 바람, 흔들림, 상대를 한 뼘씩 올렸다 */
export const BOW_STAGES: Stage[] = [
  { name: '예선', badge: '브론즈', winds: [1, 2, 2], gust: false, count: true, sway: .8, quick: 1.1, tire: 3.2, hold: 2.1, slip: .85, ref: 44 },
  { name: '준결승', badge: '실버', winds: [1, 2, 3, 3], gust: false, count: false, sway: 1.15, quick: 1.2, tire: 2.9, hold: 2.1, slip: .87, ref: 45 },
  { name: '결승', badge: '골드', winds: [1, 2, 3, 3], gust: true, count: false, sway: 1.2, quick: 1.3, tire: 2.6, hold: 1.8, slip: .97, ref: 45 }
];
/** 함께하기에 새로 고침하지 않은 옛 화면이 섞였을 때의 단계. 바람과 흔들림이 모두 같도록 2026-12-29 아침 판과 똑같이 둔다 */
export const PARTY_STAGES: Stage[] = [
  { name: '예선', badge: '브론즈', winds: [1, 1, 2, 2], gust: false, count: true, sway: .45, quick: 1, tire: 3.4, hold: 2.1, slip: 1, ref: 44 },
  { name: '준결승', badge: '실버', winds: [1, 2, 2, 3, 3], gust: false, count: false, sway: 1, quick: 1, tire: 3.4, hold: 2.1, slip: 1, ref: 45 },
  { name: '결승', badge: '골드', winds: [1, 2, 3, 3], gust: true, count: false, sway: 1.1, quick: 1, tire: 3.4, hold: 2.1, slip: 1, ref: 45 }
];

/* ----- 바람: +는 오른쪽. 한 발마다 바뀐다 ----- */
export interface Wind { base: number; /** 돌풍일 때의 세기. 돌풍이 없으면 base와 같다 */ alt: number; hold: number; blow: number; from: number }
export function planWinds(S: Stage, n: number, rnd = Math.random): Wind[] {
  const list: Wind[] = []; const calm = 2 + (rnd() * 3 | 0); let was = 0;
  for (let i = 0; i < n; i++) {
    let base = 0; if (i !== calm || S.gust) for (let k = 0; k < 30; k++) { base = S.winds[rnd() * S.winds.length | 0] * (rnd() < .5 ? -1 : 1); if (base !== was) break; }
    was = base; const alt = S.gust ? base + Math.sign(base) : base;
    list.push({ base, alt, hold: S.hold + rnd() * .8, blow: 1.3 + rnd() * .5, from: rnd() * 1.2 });
  }
  return list;
}
const TURN = .35;
export function windAt(w: Wind, t: number) {
  if (w.alt === w.base) return w.base; const p = (t + w.from) % (w.hold + w.blow), k = p < w.hold ? clamp((TURN - p) / TURN, 0, 1) : clamp((p - w.hold) / TURN, 0, 1);
  return t + w.from < w.hold ? (p < w.hold ? w.base : w.alt) : w.base + (w.alt - w.base) * k;
}

/* ----- 과녁 ----- */
export interface Hit { x: number; y: number; /** 가운데에서 떨어진 거리 */ d: number; score: number }
export function hitAt(x: number, y: number): Hit { const d = Math.hypot(x, y); return { x, y, d, score: Math.max(0, 10 - Math.floor(Math.max(0, d - .12))) }; } // 화살의 굵기만큼은 봐준다

/* ----- 내 활 ----- */
export type Act = 'move' | 'edge' | 'draw' | 'shot' | 'soft' | null;
export class Bow {
  aim = 0; /** 당기기 시작한 시각. 당기지 않으면 null */ pull: number | null = null;
  private held = { L: false, R: false }; private at = -9; private before = 0; private seed: number; readonly S: Stage;
  constructor(S: Stage, rnd = Math.random) { this.S = S; this.seed = rnd() * 9; }
  press(side: Side, t: number): Act {
    const other = this.held[side === 'L' ? 'R' : 'L']; this.held[side] = true;
    if (other) { if (this.pull !== null) return null; if (t - this.at <= PAIR) this.aim = this.before; this.pull = t; return 'draw'; }
    this.before = this.aim; this.at = t; this.aim = clamp(this.aim + (side === 'L' ? -1 : 1), -MOST, MOST); return this.aim === this.before ? 'edge' : 'move';
  }
  /** 하나라도 떼면 화살이 나간다. ok가 false면(손가락이 화면 밖으로 끊긴 때) 쏘지 않는다 */
  release(side: Side, t: number, ok = true): Act {
    if (!this.held[side]) return null; this.held[side] = false; if (this.pull === null) return null;
    if (ok && t - this.pull >= FULL) return 'shot'; this.pull = null; return 'soft';
  }
  /** 흔들리는 크기. 당기면 잦아들고, 너무 오래 버티면 팔이 떨린다 */
  shake(t: number) {
    if (this.pull === null) return 0; const d = t - this.pull, k = clamp(d / SETTLE, 0, 1), e = k * k * (3 - 2 * k);
    return 2.6 + (this.S.sway - 2.6) * e + clamp((d - this.S.tire) / 2.5, 0, 1) * 2.2;
  }
  steady(t: number) { const d = this.pull === null ? 0 : t - this.pull; return d >= SETTLE * .85 && d <= this.S.tire + .4; }
  /** 너무 오래 버텨 팔이 떨린다 */
  tired(t: number) { return this.pull !== null && t - this.pull > this.S.tire; }
  /** 조준점이 지금 있는 곳 */
  sight(t: number) { const a = this.shake(t), p = t * this.S.quick; return { x: this.aim * STEP + a * Math.sin(p * 2.9 + this.seed), y: a * .9 * Math.sin(p * 2.1 + this.seed * 2.3) }; }
  shoot(t: number, wind: number): Hit {
    const s = this.sight(t); if (this.pull === null) { s.x += Math.sin(this.seed * 7) * 4.5; s.y += Math.cos(this.seed * 7) * 4.5; } // 시간이 다 돼서 저절로 나간 화살
    this.pull = null; return hitAt(s.x + wind * STEP, s.y);
  }
}

/* ----- NPC: 성격은 바람을 어떻게 틀리는가와 손이 얼마나 떨리는가로 나뉜다 ----- */
export interface Archer { id: string; name: string; line: string; /** 바람을 한 칸 틀릴 확률 */ miss: number; /** 바람을 아예 잊을 확률 */ forget: number; jit: number; strong?: number; look: Look }
export const ARCHERS: Archer[] = [
  { id: 'bear', name: '아기곰', line: '힘은 센데 바람을 자주 깜빡해!', miss: .35, forget: .5, jit: .95, look: { hair: 3, hairC: '#7a4a2b', shirt: '#ffb067', skin: '#f3c092', acc: 0 } },
  { id: 'squirrel', name: '다람쥐', line: '마음이 급해서 손이 흔들려!', miss: .35, forget: .1, jit: 1.9, look: { hair: 5, hairC: '#b4532a', shirt: '#ff8fb3', skin: '#f7cfa5', acc: 1 } },
  { id: 'hawk', name: '매', line: '눈이 좋아! 센 바람에는 약해.', miss: .08, forget: 0, jit: .8, strong: .75, look: { hair: 1, hairC: '#5a3a26', shirt: '#4fd0d8', skin: '#e9b98a', acc: 0 } },
  { id: 'owl', name: '부엉이', line: '늘 침착해. 실수가 적어!', miss: .3, forget: 0, jit: .95, look: { hair: 0, hairC: '#5a3a86', shirt: '#b48cf2', skin: '#f7cfa5', acc: 2 } },
  { id: 'champ', name: '챔피언', line: '바람을 읽는 왕. 이길 수 있어?', miss: .1, forget: 0, jit: .72, look: { hair: 0, hairC: '#22203a', shirt: '#26365f', skin: '#c98d5c', acc: 6 } }
];
export const RIVALS = [['bear', 'squirrel'], ['hawk', 'owl'], ['champ']];
const norm = (rnd: () => number) => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(6.2832 * rnd());
/** 경기 전에 NPC의 화살을 모두 정한다. 경기 중에는 바꾸지 않는다 */
export function planShots(a: Archer, S: Stage, winds: Wind[], recent: number[], rnd = Math.random): Hit[] {
  const avg = recent.length ? recent.reduce((p, q) => p + q, 0) / recent.length : S.ref, soft = 1 + clamp((S.ref - avg) * .02, -.08, .3), slip = soft * S.slip; // 자주 지면 조금 약해진다
  return winds.map(w => {
    const off = rnd() < a.forget * slip ? w.base : rnd() < ((a.strong && Math.abs(w.base) > 2 ? a.strong : a.miss) * slip) ? (rnd() < .5 ? -1 : 1) : 0;
    return hitAt(off * STEP + norm(rnd) * a.jit * slip, norm(rnd) * a.jit * slip);
  });
}
