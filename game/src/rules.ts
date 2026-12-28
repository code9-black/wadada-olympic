import type { Look } from './athlete.ts';

/* ===== 경기 규칙 (화면과 따로 시험할 수 있는 부분) ===== */
export const RULE = {
  dist: 100,
  maxV: 7.25,      // 완벽한 박자일 때 최고 속도(m/초)
  topRate: 4.6,      // 초당 4~5번까지만 빨라진다. 더 빨리 눌러도 이득이 없다
  fastGap: .125,   // 이보다 짧은 간격(초당 8번 초과)은 '너무 빨라'
  perfect: .12, good: .26, // 내 평균 박자와 어긋난 정도
  base: .5,       // 박자가 엉망일 때 남는 속도 비율
  limit: 45        // 이 시간이 지나면 경기를 끝낸다
};
export const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

/* 두 버튼의 박자를 재는 부분. 다른 종목에서도 쓴다 */
export type Side = 'L' | 'R';
export type Kind = 'first' | 'perfect' | 'good' | 'off' | 'fast' | 'same';
export interface Tap { kind: Kind; dt: number; start?: boolean }

/* 종목마다 알맞은 박자가 다르다. 주지 않으면 달리기의 박자 */
export type Tempo = Pick<typeof RULE, 'topRate' | 'fastGap' | 'perfect' | 'good' | 'base'>;
export class Beat {
  last: Side | null; t: number; avg: number; q: number; combo: number; n: number; readonly k: Tempo;
  constructor(k: Tempo = RULE) { this.k = k; this.last = null; this.t = -9; this.avg = 0; this.q = .5; this.combo = 0; this.n = 0; }
  tap(side: Side, t: number): Tap {
    const dt = t - this.t;
    if (side === this.last) { this.q = Math.max(0, this.q - .15); this.combo = 0; return { kind: 'same', dt }; }
    const first = this.last === null || dt > .9;
    this.last = side; this.t = t; this.n++;
    if (first) { this.avg = 0; this.combo = 0; return { kind: 'first', dt: 0 }; }
    let kind: Kind, s: number;
    if (dt < this.k.fastGap) { kind = 'fast'; s = 0; if (!this.avg) this.avg = .2; }
    else {
      const e = this.avg ? Math.abs(dt - this.avg) / this.avg : .2;
      if (e <= this.k.perfect) { kind = 'perfect'; s = 1; } else if (e <= this.k.good) { kind = 'good'; s = .65; } else { kind = 'off'; s = .1; }
      this.avg = this.avg ? this.avg + (dt - this.avg) * .35 : dt;
    }
    this.q += (s - this.q) * .28;
    this.combo = kind === 'perfect' || kind === 'good' ? this.combo + 1 : 0;
    return { kind, dt };
  }
  /* 지금 박자로 낼 수 있는 속도 비율 0~1 */
  power(t: number) {
    if (this.last === null) return 0;
    const gap = this.avg || .3, cad = Math.pow(clamp(1 / gap / this.k.topRate, 0, 1), .6);
    const idle = t - this.t - Math.max(.35, gap * 1.7);
    return cad * (this.k.base + (1 - this.k.base) * this.q) * (idle > 0 ? Math.exp(-idle / .45) : 1);
  }
}

/* 결승선을 지난 뒤 미끄러지듯 멈추는 거리 */
const coast = (v: number, s: number) => v * .6 * (1 - Math.exp(-s / .6));

/* 이 기기에서 직접 달리는 선수 */
export class LocalRunner {
  beat: Beat; pos: number; v: number; fin: number | null; finV = 0; hold: number; react: number | null;
  constructor() { this.beat = new Beat(); this.pos = 0; this.v = 0; this.fin = null; this.hold = 0; this.react = null; }
  tap(side: Side, t: number): Tap | null {
    if (this.fin !== null || t < this.hold) return null;
    const r = this.beat.tap(side, t);
    if (this.react === null) { this.react = t; this.v = t < .28 ? 2.4 : t < .5 ? 1.5 : .7; r.start = t < .28; }
    return r;
  }
  step(dt: number, t: number) {
    if (this.fin !== null) { this.pos = RULE.dist + coast(this.finV, t - this.fin); this.v = this.finV * Math.exp(-(t - this.fin) / .6); return; }
    const want = RULE.maxV * this.beat.power(t);
    this.v += (want - this.v) * dt / (want > this.v ? .75 : .9);
    const old = this.pos; this.pos += this.v * dt;
    if (this.pos >= RULE.dist) { this.fin = t - dt + dt * (RULE.dist - old) / (this.pos - old); this.finV = this.v; }
  }
}

/* 0.1초마다 받은 위치를 부드럽게 이어 주는 선수.
   지금은 NPC가 쓰고, 나중에 친구의 위치도 push(시각, 거리)로 넣으면 된다 */
export class SampledRunner {
  s: [number, number][]; pos: number; v: number; fin: number | null; finV = 0; i: number; tripT: number | null = null;
  constructor() { this.s = [[0, 0]]; this.pos = 0; this.v = 0; this.fin = null; this.i = 0; }
  push(t: number, x: number) { this.s.push([t, x]); }
  at(t: number) {
    const s = this.s; while (this.i < s.length - 2 && s[this.i + 1][0] < t) this.i++;
    const a = s[this.i], b = s[this.i + 1] || a, k = b[0] > a[0] ? clamp((t - a[0]) / (b[0] - a[0]), 0, 1) : 0;
    return { x: a[1] + (b[1] - a[1]) * k, v: b[0] > a[0] ? (b[1] - a[1]) / (b[0] - a[0]) : 0 };
  }
  step(dt: number, t: number) {
    if (this.fin !== null) { this.pos = RULE.dist + coast(this.finV, t - this.fin); this.v = this.finV * Math.exp(-(t - this.fin) / .6); return; }
    const p = this.at(t); this.pos = p.x; this.v += (p.v - this.v) * Math.min(1, dt * 10);
    if (p.x >= RULE.dist) { this.fin = t - (p.x - RULE.dist) / p.v; this.finV = p.v; }
  }
}

/* NPC 성격. w는 달린 비율(0~1)에 따른 힘 조절 */
export interface Npc { id: string; name: string; react: number; bias: number; trip?: boolean; w: (p: number) => number; look: Look }
export const NPCS: Npc[] = [
  { id: 'bolt', name: '번개', react: .1, bias: .35, w: p => 1.2 - .42 * p, look: { hair: 1, hairC: '#f6b800', shirt: '#ffe04a', skin: '#f7cfa5', acc: 0 } },
  { id: 'turtle', name: '거북', react: .4, bias: .45, w: p => .84 + (p > .6 ? .5 * (p - .6) / .4 : 0), look: { hair: 3, hairC: '#3b2a20', shirt: '#7ed06b', skin: '#e9b98a', acc: 5 } },
  { id: 'steady', name: '꾸준이', react: .22, bias: .5, w: () => 1, look: { hair: 0, hairC: '#22203a', shirt: '#ffffff', skin: '#f7cfa5', acc: 2 } },
  { id: 'clumsy', name: '덜렁이', react: .2, bias: .15, trip: true, w: () => 1, look: { hair: 1, hairC: '#b4532a', shirt: '#ff8fb3', skin: '#f3c092', acc: 0 } },
  { id: 'hop', name: '깡충이', react: .25, bias: .7, w: p => 1 + .2 * Math.sin(p * 22), look: { hair: 2, hairC: '#7a4a2b', shirt: '#b48cf2', skin: '#f7cfa5', acc: 4 } },
  { id: 'zip', name: '씽씽이', react: .25, bias: .3, w: p => .84 + .32 * Math.sin(Math.PI * p), look: { hair: 0, hairC: '#5a3a86', shirt: '#4fd0d8', skin: '#a86f45', acc: 1 } },
  { id: 'easy', name: '느긋이', react: .5, bias: .95, w: p => .96 + .08 * p, look: { hair: 3, hairC: '#d98236', shirt: '#ffb067', skin: '#f3c092', acc: 3 } },
  { id: 'champ', name: '챔피언', react: .13, bias: 0, w: p => 1 + .05 * p, look: { hair: 0, hairC: '#22203a', shirt: '#22203a', skin: '#c98d5c', acc: 6 } }
];
/* 단계마다 NPC 목표 기록의 범위(초). ref는 이 단계에 어울리는 내 기록 */
export const STAGES = [
  { name: '예선', badge: '브론즈', lo: 18.9, hi: 22.2, ref: 18.9, trip: .7, wob: .1 },
  { name: '준결승', badge: '실버', lo: 17.2, hi: 19.5, ref: 17.2, trip: .5, wob: .04 },
  { name: '결승', badge: '골드', lo: 16.1, hi: 18.2, ref: 16.4, trip: .2, wob: .01 }
];
export const lineup = (st: number) => NPCS.filter(n => n.id !== (st === 2 ? 'easy' : 'champ'));

/* 출발 전에 NPC의 달리기를 끝까지 정해 둔다. 경기 중에는 바꾸지 않는다 */
export function planNpc(npc: Npc, st: number, recent: number[], rnd = Math.random) {
  const S = STAGES[st];
  const avg = recent.length ? recent.reduce((a, b) => a + b, 0) / recent.length : S.ref;
  const shift = clamp((avg - S.ref) * .35, -.45, st === 2 ? .45 : 1.2);
  const T = S.lo + (S.hi - S.lo) * clamp(npc.bias + (rnd() - .5) * .3, 0, 1) + shift;
  const react = npc.react + [.25, .1, 0][st] * rnd();
  const seed = rnd() * 9, h = 1 / 60;
  const tripAt = npc.trip && rnd() < S.trip ? .3 + rnd() * .45 : null;
  const run = (V: number, out: [number, number][] | null, trip: number | null) => {
    let x = 0, t = 0, fall = 0, tripT: number | null = null;
    if (out) out.push([0, 0]);
    for (let k = 1; k < 3000; k++) {
      t = k * h; const p = Math.min(1, x / 100);
      let v = t < react ? 0 : V * npc.w(p) * (1 + S.wob * Math.sin(t * 3.1 + seed)) * (1 - Math.exp(-(t - react) / .7));
      if (trip !== null && p >= trip && tripT === null) tripT = t;
      if (tripT !== null && t < tripT + 1.5) v *= t < tripT + .7 ? .12 : .12 + .88 * (t - tripT - .7) / .8;
      x += v * h;
      if (out && k % 6 === 0) out.push([t, x]);
      if (x >= 100 && !out) return { t, tripT };
      if (out && x >= 104) break;
    }
    return { t, tripT };
  };
  let a = 4, b = 25; for (let i = 0; i < 24; i++) { const m = (a + b) / 2; run(m, null, null).t > T ? a = m : b = m; }
  const r = new SampledRunner(); r.s = [];
  const res = run((a + b) / 2, r.s, tripAt);
  r.tripT = res.tripT;
  return r;
}

/* ===== 친구와 함께 달리기 ===== */
/* 씨앗이 같으면 모든 기기에서 똑같은 NPC가 똑같이 달린다 */
export function seeded(seed: number) {
  let a = seed | 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export function shuffle<T>(list: T[], rnd: () => number) { for (let i = list.length - 1; i > 0; i--) { const j = rnd() * (i + 1) | 0; [list[i], list[j]] = [list[j], list[i]]; } return list; }

/* 달릴 사람을 8레인짜리 조로 고르게 나눈다. 빈칸('')은 NPC 자리 */
export function makeTracks(ids: string[], rnd = Math.random): string[][] {
  const n = Math.max(1, Math.ceil(ids.length / 8)), tracks: string[][] = Array.from({ length: n }, () => []);
  shuffle([...ids], rnd).forEach((id, i) => tracks[i % n].push(id));
  // 맨 위 레인은 자막에 가리기 쉬우므로 친구들은 가운데 레인부터 채운다
  return tracks.map(t => { const lanes = Array<string>(8).fill(''); t.forEach((id, i) => { lanes[[4, 3, 5, 6, 2, 7, 1, 0][i]] = id; }); return lanes; });
}

/* 둘씩 짝을 짓는다. 혼자 남으면 빈칸('')이고 NPC와 겨룬다 */
export function makePairs(ids: string[], rnd = Math.random): string[][] {
  const l = shuffle([...ids], rnd), out: string[][] = []; for (let i = 0; i < l.length; i += 2) out.push([l[i], l[i + 1] ?? '']); return out;
}

export interface Sample { t: number; x: number; v: number }
const AHEAD = .8, PACE = 5.1, EASE = .9; // 소식이 늦어도 이만큼은 달리던 속도로 이어 준다 / NPC가 이어 달리는 속도
export const TAKE = 2.5; // 이만큼 소식이 없으면 NPC가 이어 달린다
/* 마지막 소식만으로 계산하므로 모든 기기에서 NPC가 같은 자리를 달린다 */
export function takeover(s: Sample, t: number) {
  const x0 = Math.min(RULE.dist - .6, s.x + s.v * AHEAD), d = Math.max(0, t - s.t - TAKE), grow = 1 - Math.exp(-d / EASE);
  return { x: x0 + PACE * (d - EASE * grow), v: PACE * grow };
}
export function takeoverFin(s: Sample) { let a = s.t + TAKE, b = a + RULE.dist / PACE + 9; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; takeover(s, m).x < RULE.dist ? a = m : b = m; } return b; }

/* 다른 기기에서 달리는 친구. 0.1초마다 오는 소식 사이를 부드럽게 잇고, 늦게 온 만큼 앞을 짐작한다 */
export class FriendRunner {
  pos = 0; v = 0; fin: number | null = null; finV = 0; auto = false; last: Sample = { t: 0, x: 0, v: 0 }; done = false;
  push(s: Sample, fin: boolean) {
    if (this.done) return;
    if (fin) { this.done = true; this.auto = false; this.fin = s.t; this.finV = s.v; return; }
    if (s.t < this.last.t) return;
    this.last = s;
    if (this.fin !== null) { this.fin = null; this.pos = s.x; } // NPC가 먼저 들어왔는데 친구가 돌아왔다
  }
  step(dt: number, t: number) {
    if (this.fin === null) {
      const age = t - this.last.t; this.auto = age > TAKE;
      if (this.auto && takeover(this.last, t).x >= RULE.dist) { this.fin = takeoverFin(this.last); this.finV = PACE; }
      else {
        const p = this.auto ? takeover(this.last, t) : { x: this.last.x + this.last.v * clamp(age, 0, AHEAD), v: age < AHEAD ? this.last.v : 0 };
        this.v += (p.v - this.v) * Math.min(1, dt * 10);
        const next = this.pos + p.v * dt; // 뒤로 가지 않고, 벌어진 만큼은 조금씩 따라잡는다
        this.pos = Math.max(this.pos, Math.min(RULE.dist - .4, next + (p.x - next) * Math.min(1, dt * 7)));
        return;
      }
    }
    const s = Math.max(0, t - this.fin); this.pos = Math.max(Math.min(this.pos, RULE.dist), RULE.dist + coast(this.finV, s)); this.v = this.finV * Math.exp(-s / .6);
  }
}
