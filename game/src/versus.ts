/* 친구와 실시간 1대1. 두 기기가 똑같은 규칙(Sim)을 똑같은 순서로 계산하고, 누른 버튼과 시각만 주고받는다.
   sure는 두 사람의 버튼을 모두 아는 데까지만 계산한 경기라 두 기기에서 언제나 같다. 점수와 승패는 여기서만 정한다.
   guess는 거기서 지금까지를 짐작해 본 것이라 내 버튼이 늦지 않게 화면에 보인다 */
export const HZ = 60;
/** c: 0 왼쪽 누름, 1 오른쪽 누름, 2 왼쪽 뗌, 3 오른쪽 뗌 */
export interface Input { k: number; c: number }
export interface Sim<S> { tick: number; /** 규칙의 판. 두 기기 가운데 낮은 쪽을 함께 쓴다 */ rules?: number; /** 점수나 부딪힘처럼 짐작으로 먼저 보여 주면 안 되는 일의 횟수 */ big: number; input(seat: 0 | 1, c: number): void; step(): void; clone(): S }
export class Duet<S extends Sim<S>> {
  sure: S; guess: S; readonly seat: 0 | 1; readonly logs: [Input[], Input[]] = [[], []]; /** 상대의 버튼을 어디까지 다 들었나 */ heard = 0; private at: [number, number] = [0, 0];
  constructor(start: S, seat: 0 | 1) { this.sure = start; this.guess = start.clone(); this.seat = seat; }
  private one(s: S, at: [number, number]) { for (const p of [0, 1] as const) while (at[p] < this.logs[p].length && this.logs[p][at[p]].k <= s.tick) s.input(p, this.logs[p][at[p]++].c); s.step(); }
  run(now: number) {
    const to = Math.min(now, this.heard); while (this.sure.tick < to) this.one(this.sure, this.at);
    let g = this.sure.clone(); const at: [number, number] = [this.at[0], this.at[1]]; const end = Math.min(now, g.tick + 240);
    while (g.tick < end) { const was = g.clone(); this.one(g, at); if (g.big !== this.sure.big) { g = was; break; } } this.guess = g;
  }
}

/* ----- 버튼 기록을 짧은 글자로: 열 번씩 한 조각. 조각마다 '여기까지 다 보냈다'는 시각이 붙는다 ----- */
export const PART = 10;
/** 이 게임의 1대1 규칙 판. 규칙을 바꾸면 하나 올리고, 예전 판의 계산도 남겨 둔다. 표시가 없는 기기는 1 */
export const RULES = 3, MARK = 1295; // MARK: 판을 알리는 조각의 번호(zz). 예전 판은 못 본 척한다
const b36 = (n: number, len: number) => Math.max(0, n).toString(36).padStart(len, '0').slice(-len);
export const partKey = (id: string, i: number) => id.slice(0, 6) + b36(i, 2);
export const writePart = (list: Input[], i: number, now: number) => b36(now, 3) + ',' + list.slice(i * PART, i * PART + PART).map(e => b36(e.k * 4 + e.c, 3)).join('');
export function readPart(body: string[]): { now: number; list: Input[] } { const list: Input[] = [], s = body[1] ?? ''; for (let i = 0; i + 3 <= s.length; i += 3) { const v = parseInt(s.slice(i, i + 3), 36); list.push({ k: v >> 2, c: v & 3 }); } return { now: parseInt(body[0], 36) || 0, list }; }
/** 받은 조각을 이어 붙인다. 앞 조각이 빠져 있으면 거기까지만 믿는다 */
export class Inbox {
  private parts: { now: number; list: Input[] }[] = [];
  put(i: number, body: string[]) { const p = readPart(body), o = this.parts[i]; if (!o || (p.now >= o.now && p.list.length >= o.list.length)) this.parts[i] = p; }
  /** log에 새 버튼을 더하고, 어디까지 들었는지 돌려준다 */
  pour(log: Input[]) { let n = 0, now = 0; for (let i = 0; this.parts[i]; i++) { const p = this.parts[i]; for (const e of p.list) if (n++ >= log.length) log.push(e); now = Math.max(now, p.now); if (p.list.length < PART) break; } return now; }
}
