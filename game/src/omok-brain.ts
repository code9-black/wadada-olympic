/* 오목의 센 상대(4, 5단계). 여러 수 앞을 읽는다. 화면도 통신도 모른다.
   생각을 잘게 나눠서 run(ms)을 부를 때마다 조금씩만 읽으므로, 느린 기기에서도 화면이 멈추지 않는다 */
import { CELLS, N, PASS, at, read, worth } from './omok-rules.ts';
import { foulAt } from './omok-renju.ts';

const P = 4, M = N + P * 2, SIZE = M * M, STEP = [1, M, M + 1, M - 1], WIN = 1e6;
const pad = (c: number) => (Math.floor(c / N) + P) * M + c % N + P, back = (p: number) => at(p % M - P, Math.floor(p / M) - P);
const CELL = Int16Array.from({ length: CELLS }, (_, c) => pad(c));
/** 자리 하나에 두면 생기는 것: 다섯, 열린 넷(또는 넷 둘), 넷, 열린 셋 */
const FIVE = 1, OPEN4 = 2, FOUR = 4, THREE = 8, /** 렌주룰에서 검은 돌이 못 두는 자리 */ BAD = 16;
const LITE = [0, 1, 5, 6, 24, 20, 70, 0]; // 판 전체의 좋고 나쁨을 셀 때 쓰는 값
let table: Int8Array | null = null; // 아홉 칸의 모양을 미리 읽어 둔 표
const shapeTable = () => { if (table) return table; const t = new Int8Array(3 ** 9), c = new Array<number>(9); for (let id = 0; id < t.length; id++) { let v = id; for (let i = 8; i >= 0; i--) { c[i] = v % 3; v = v / 3 | 0; } if (c[4] === 1) t[id] = read(c); } return table = t; };
const zob = (() => { let s = 20261229; const r = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return s; }; return [Int32Array.from({ length: SIZE * 2 }, r), Int32Array.from({ length: SIZE * 2 }, r)]; })();

export interface Skill { /** 몇 수 앞까지 */ depth: number; /** 한 자리에서 살펴볼 수의 개수 */ wide: number; /** 넷을 이어 몰아붙이는 수를 읽는 깊이 */ rush: number; /** 읽는 양의 한도 */ nodes: number; /** 생각하는 시간의 한도(계산한 시간, 밀리초) */ time: number; /** 비슷한 수 가운데 아무거나 고르는 폭 */ loose: number }
export const SKILLS: Skill[] = [
  { depth: 3, wide: 9, rush: 5, nodes: 9000, time: 600, loose: 45 },
  { depth: 12, wide: 14, rush: 10, nodes: 400000, time: 1800, loose: 0 }
];
const TT = 1 << 16;

export class Brain {
  private b = new Uint8Array(SIZE).fill(3); private sh = new Int8Array(SIZE * 8); private flag = new Uint8Array(SIZE * 2); private val = new Int32Array(SIZE * 2); private lite = new Int32Array(SIZE * 2);
  /** 색마다: 다섯 자리, 열린 넷 자리, 넷 자리의 개수와 판의 값 */
  private n5 = [0, 0]; private n4 = [0, 0]; private nf = [0, 0]; private sum = [0, 0]; private h1 = 0; private h2 = 0; private stones = 0;
  private key = new Int32Array(TT); private memo = new Int32Array(TT); private got = new Int32Array(TT); private dep = new Int8Array(TT); private kind = new Uint8Array(TT);
  private tab = shapeTable(); private me: number; private renju: boolean; private skill: Skill; private rnd: () => number; private job: Generator<void, number>; private used = 0; nodes = 0; /** 다 읽은 깊이 */ reached = 0; private halt = false as boolean; private rush = 0;
  /** c는 컴퓨터의 돌(1, 2) */
  constructor(board: Uint8Array, c: number, skill: Skill, rnd: () => number = Math.random, renju = false) {
    this.renju = renju;
    this.me = c - 1; this.skill = skill; this.rnd = rnd; for (let i = 0; i < CELLS; i++) this.b[CELL[i]] = 0;
    for (let i = 0; i < CELLS; i++) if (board[i]) { this.b[CELL[i]] = board[i]; this.stones++; this.mix(CELL[i], board[i] - 1); }
    for (let i = 0; i < CELLS; i++) { const p = CELL[i]; if (!this.b[p]) { for (let d = 0; d < 4; d++) this.look(p, d); this.tally(p); } } this.job = this.root();
  }
  /** ms만큼만 생각한다. 다 생각했으면 둘 자리, 아직이면 -1 */
  run(ms: number): number {
    const t0 = performance.now(); for (;;) { const r = this.job.next(); if (r.done) return r.value; const t = performance.now() - t0; if (this.used + t > this.skill.time) this.halt = true; if (t >= ms && !this.halt) { this.used += t; return -1; } }
  }
  /** 그만 생각하고 지금까지 가장 좋은 수를 고르게 한다 */
  hurry() { this.halt = true; }

  /* ----- 판 ----- */
  private mix(p: number, c: number) { const i = c * SIZE + p; this.h1 ^= zob[0][i]; this.h2 ^= zob[1][i]; }
  private look(p: number, d: number) {
    const s = STEP[d], b = this.b; let x = 0, y = 0; for (let k = -4; k <= 4; k++) { const v = k ? b[p + s * k] : -1; x = x * 3 + (v === 0 ? 0 : v === 1 || v < 0 ? 1 : 2); y = y * 3 + (v === 0 ? 0 : v === 2 || v < 0 ? 1 : 2); }
    const i = p * 8 + d; this.sh[i] = this.tab[x]; this.sh[i + 4] = this.tab[y];
  }
  private tally(p: number) {
    for (let c = 0; c < 2; c++) {
      const i = p * 8 + c * 4, a = this.sh[i], b = this.sh[i + 1], e = this.sh[i + 2], f = this.sh[i + 3], q = c * SIZE + p; let four = 0, three = 0, five = 0, open = 0; for (const k of [a, b, e, f]) { if (k === 7) five++; else if (k === 6) open++; else if (k === 5) four++; else if (k === 4) three++; }
      this.flag[q] = (five ? FIVE : 0) | (open || four > 1 ? OPEN4 : 0) | (open || four ? FOUR : 0) | (three ? THREE : 0); this.lite[q] = LITE[a] + LITE[b] + LITE[e] + LITE[f] + (three > 1 ? 40 : four && three ? 60 : 0); this.val[q] = worth([a, b, e, f]);
      if (this.renju && !c && (five || open || four > 1 || three > 1 || four && three) && foulAt(this.b, p)) { this.flag[q] = BAD; this.lite[q] = this.val[q] = 0; }
      this.count(q, c, 1);
    }
  }
  private count(q: number, c: number, s: number) { const f = this.flag[q]; if (f & FIVE) this.n5[c] += s; if (f & OPEN4) this.n4[c] += s; if (f & FOUR) this.nf[c] += s; this.sum[c] += this.lite[q] * s; }
  private around(p: number) { for (let d = 0; d < 4; d++) { const s = STEP[d]; for (const w of [-s, s]) for (let k = 1, q = p + w; k <= (this.renju ? 5 : 4); k++, q += w) { const v = this.b[q]; if (v === 3) break; if (v) continue; this.count(q, 0, -1); this.count(SIZE + q, 1, -1); this.look(q, d); this.tally(q); } } }
  private put(p: number, c: number) { this.count(p, 0, -1); this.count(SIZE + p, 1, -1); this.b[p] = c + 1; this.stones++; this.mix(p, c); this.around(p); }
  private lift(p: number, c: number) { this.b[p] = 0; this.stones--; this.mix(p, c); for (let d = 0; d < 4; d++) this.look(p, d); this.tally(p); this.around(p); }
  private find(c: number, bit: number, skip = -1) { const o = c * SIZE; for (let i = 0; i < CELLS; i++) { const p = CELL[i]; if (!this.b[p] && this.flag[o + p] & bit && p !== skip) return p; } return -1; }

  private bad(p: number) { return this.renju && (this.flag[p] & BAD) > 0; }

  /* ----- 읽기 ----- */
  /** 넷을 이어서 이기는 첫 수. 없으면 -1 */
  private chase(c: number, deep: number): number {
    if (this.n5[c]) return this.find(c, FIVE); const o = 1 - c; if (!this.nf[c] || deep <= 0 || this.rush <= 0 || this.n5[o] > 1) return -1; const must = this.n5[o] ? this.find(o, FIVE) : -1, base = c * SIZE; if (must < 0 && this.n4[c]) return this.find(c, OPEN4);
    for (let i = 0; i < CELLS; i++) {
      const p = must >= 0 ? must : CELL[i]; if (!this.b[p] && this.flag[base + p] & FOUR) { this.rush--; this.put(p, c); const stop = this.find(c, FIVE); let win = this.n5[c] > 1 || stop >= 0 && !o && this.bad(stop); if (!win && stop >= 0) { this.put(stop, o); win = this.chase(c, deep - 1) >= 0; this.lift(stop, o); } this.lift(p, c); if (win) return p; } if (must >= 0) break;
    } return -1;
  }
  /** 바로 알 수 있으면 점수를, 더 읽어야 하면 살펴볼 수들을 돌려준다 */
  private moves(c: number, d: number, ply: number, hint: number): number | number[] {
    const o = 1 - c; if (this.n5[c]) return WIN - ply - 1; if (this.n5[o] > 1) return -(WIN - ply - 2); if (this.n5[o]) return !c && this.renju && this.bad(this.find(o, FIVE)) ? -(WIN - ply - 2) : ply > 26 ? this.score(c) : [this.find(o, FIVE)]; if (this.n4[c]) return WIN - ply - 3;
    if (this.nf[c]) { this.rush = d > 1 ? 160 : 40; if (this.chase(c, d > 1 ? this.skill.rush : Math.min(this.skill.rush, 5)) >= 0) return WIN - ply - 7; }
    if (d <= 0) return this.score(c); if (this.stones >= CELLS) return 0; const a = c * SIZE, e = o * SIZE, hot = this.n4[o] > 0, list: number[] = [], wt: number[] = [], wide = Math.max(6, this.skill.wide - ply);
    for (let i = 0; i < CELLS; i++) { const p = CELL[i]; if (this.b[p] || !c && this.flag[p] & BAD) continue; if (hot ? !(this.flag[a + p] & FOUR) && !(this.flag[e + p] & (FOUR | OPEN4)) : !this.lite[a + p] && !this.lite[e + p]) continue; const v = p === hint ? 1e9 : this.val[a + p] * 1.15 + this.val[e + p] + this.lite[a + p] + this.lite[e + p]; let k = list.length; if (k >= wide && !hot) { if (v <= wt[k - 1]) continue; k--; } else { list.push(0); wt.push(0); } while (k > 0 && wt[k - 1] < v) { wt[k] = wt[k - 1]; list[k] = list[k - 1]; k--; } wt[k] = v; list[k] = p; }
    return list.length ? list : hot && this.renju ? -(WIN - ply - 4) : 0;
  }
  private score(c: number) { return this.sum[c] * 1.25 - this.sum[1 - c] | 0; }
  private seek(c: number, d: number, lo: number, hi: number, ply: number): number { // 표에 적어 둔 결과. 쓸 수 있으면 점수, 아니면 NaN
    const h = (this.h1 ^ (c ? 0x5bd1e995 : 0)), i = h & (TT - 1); if (this.key[i] !== h || this.memo[i] !== this.h2 || !this.kind[i] || this.dep[i] < d) return NaN; let v = this.got[i] >> 0; const k = this.kind[i]; if (v > WIN / 2) v -= ply; else if (v < -WIN / 2) v += ply; return k === 1 || (k === 2 && v >= hi) || (k === 3 && v <= lo) ? v : NaN;
  }
  private bestAt = new Int16Array(TT);
  private hint(c: number) { const h = this.h1 ^ (c ? 0x5bd1e995 : 0), i = h & (TT - 1); return this.key[i] === h && this.memo[i] === this.h2 ? this.bestAt[i] : -1; }
  private keep(c: number, d: number, v: number, kind: number, p: number, ply: number) { const h = this.h1 ^ (c ? 0x5bd1e995 : 0), i = h & (TT - 1); this.key[i] = h; this.memo[i] = this.h2; this.dep[i] = d; this.kind[i] = kind; this.bestAt[i] = p; this.got[i] = v > WIN / 2 ? v + ply : v < -WIN / 2 ? v - ply : v; }
  /** 얕은 곳은 한 번에 읽는다 */
  private dive(c: number, d: number, lo: number, hi: number, ply: number): number {
    this.nodes++; const s = this.seek(c, d, lo, hi, ply); if (s === s) return s; const l = this.moves(c, d, ply, this.hint(c)); if (typeof l === 'number') return l;
    const lo0 = lo, less = l.length === 1 ? 0 : 1; let top = -WIN, best = l[0]; for (const p of l) { this.put(p, c); const v = -this.dive(1 - c, d - less, -hi, -lo, ply + 1); this.lift(p, c); if (v > top) { top = v; best = p; } if (v > lo) lo = v; if (lo >= hi) break; } this.keep(c, d, top, top >= hi ? 2 : top <= lo0 ? 3 : 1, best, ply); return top;
  }
  /** 깊은 곳은 중간중간 쉬어 가며 읽는다 */
  private *deep(c: number, d: number, lo: number, hi: number, ply: number): Generator<void, number> {
    if (d < 2) { const v = this.dive(c, d, lo, hi, ply); yield; return v; } this.nodes++; const s = this.seek(c, d, lo, hi, ply); if (s === s) return s; const l = this.moves(c, d, ply, this.hint(c)); if (typeof l === 'number') return l;
    const lo0 = lo, less = l.length === 1 ? 0 : 1; let top = -WIN, best = l[0]; for (const p of l) { this.put(p, c); const v = -(yield* this.deep(1 - c, d - less, -hi, -lo, ply + 1)); this.lift(p, c); if (this.halt || this.nodes > this.skill.nodes) return 0; if (v > top) { top = v; best = p; } if (v > lo) lo = v; if (lo >= hi) break; } this.keep(c, d, top, top >= hi ? 2 : top <= lo0 ? 3 : 1, best, ply); return top;
  }
  /** 렌주룰: 금수를 고르게 됐으면 둘 수 있는 자리 가운데 나은 곳으로 */
  private *root(): Generator<void, number> {
    const p = yield* this.muse(), ok = (c: number) => this.b[CELL[c]] === 0 && !foulAt(this.b, CELL[c]); if (!this.renju || this.me || ok(p)) return p;
    let best = PASS, top = -1; for (let c = 0; c < CELLS; c++) { const q = CELL[c], v = this.b[q] ? -1 : this.val[q] + this.val[SIZE + q]; if (v > top && ok(c)) { top = v; best = c; } } return best;
  }
  private *muse(): Generator<void, number> {
    const c = this.me, o = 1 - c; if (!this.stones) return at(9, 9); if (this.stones === 1) { const p = CELL.find(q => this.b[q] > 0)!, go = [1, -1, M, -M, M + 1, M - 1, -M + 1, -M - 1].map(s => p + s).filter(q => !this.b[q]); return back(go[Math.floor(this.rnd() * go.length)]); }
    if (this.n5[c]) return back(this.find(c, FIVE)); if (this.n5[o]) return back(this.find(o, FIVE)); this.rush = 3000; const quick = this.chase(c, this.skill.rush + 4); if (quick >= 0) return back(quick); yield;
    const first = this.moves(c, 9, 0, -1); if (typeof first === 'number') { const p = this.find(c, OPEN4); return back(p >= 0 ? p : CELL.find(q => this.b[q] === 0)!); } let list = first, pick = list[0]; if (list.length === 1) return back(pick);
    for (let d = 1; d <= this.skill.depth; d++) {
      const got: { p: number; v: number }[] = [], soft = d === this.skill.depth ? this.skill.loose : 0; let lo = -WIN; for (const p of list) { this.put(p, c); const v = -(yield* this.deep(o, d - 1, -WIN, -lo + soft, 1)); this.lift(p, c); if (this.halt || this.nodes > this.skill.nodes) break; got.push({ p, v }); if (v > lo) lo = v; }
      if (!got.length) break; const done = got.length === list.length, top = got.reduce((a, b) => b.v > a.v ? b : a); if (done || top.v > -WIN / 2 || got[0].p !== pick) pick = top.p; if (!done) break; this.reached = d; got.sort((a, b) => b.v - a.v); list = got.map(g => g.p); if (Math.abs(top.v) > WIN / 2) break; if (soft) { const l = got.filter(g => g.v > top.v - soft); pick = l[Math.floor(this.rnd() * l.length)].p; }
    } return back(pick);
  }
}
