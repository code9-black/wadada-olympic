/* 오목 규칙과 컴퓨터 상대. 화면도 통신도 모른다.
   19×19줄, 다섯 개 이상을 먼저 이으면 이긴다. 못 두는 자리(금수)는 없다.
   렌주룰을 고르면 검은 돌 쪽 기기가 금수를 못 두게 막는다(omok-renju.ts). 그래서 판을 읽는 법은 두 규칙이 같다.
   한 판은 두 사람이 남긴 기록(logs)만으로 정해지므로, 끊겼다 돌아와도 기록을 다시 읽으면 판이 되살아난다 */
import type { Look } from './athlete.ts';
import { foulAt, padded, wrap } from './omok-renju.ts';
export const N = 19, CELLS = N * N;
/** 기록에 적는 수. 0~360은 놓은 자리, 나머지는 시간이 지나 넘어감, 그만두기, 상대가 오래 없어서 끝냄 */
export const PASS = 400, QUIT = 401, GONE = 402;
export type Seat = 0 | 1;
export type Why = 'five' | 'quit' | 'gone' | 'draw' | '';
const DIRS: [number, number][] = [[1, 0], [0, 1], [1, 1], [1, -1]];
export const at = (x: number, y: number) => y * N + x;
const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < N && y < N;

/** 0 빈 자리, 1 검은 돌(먼저 두는 자리 0), 2 흰 돌 */
export type Board = Uint8Array;
/** 방금 둔 돌로 다섯 개 이상 이어졌으면 그 자리들 */
export function five(b: Board, cell: number): number[] | null {
  const x = cell % N, y = cell / N | 0, c = b[cell]; if (!c) return null;
  for (const [dx, dy] of DIRS) { let a = 0, z = 0; while (inside(x - dx * (a + 1), y - dy * (a + 1)) && b[at(x - dx * (a + 1), y - dy * (a + 1))] === c) a++; while (inside(x + dx * (z + 1), y + dy * (z + 1)) && b[at(x + dx * (z + 1), y + dy * (z + 1))] === c) z++; if (a + z >= 4) return Array.from({ length: a + z + 1 }, (_, i) => at(x + dx * (i - a), y + dy * (i - a))); }
  return null;
}

/** 한 판. 두 사람의 기록을 차례대로 이어 붙여 판을 만든다 */
export class Table {
  readonly logs: [number[], number[]] = [[], []]; board: Board = new Uint8Array(CELLS); /** 둔 순서. 넘어간 차례는 -1 */ moves: number[] = []; turn: Seat = 0; over = false; won: Seat | null = null; why: Why = ''; line: number[] = []; private at: [number, number] = [0, 0]; private idle = 0;
  /** 새 기록이 있으면 판에 놓는다. 놓은 수의 개수를 돌려준다 */
  run(): number {
    let n = 0; while (!this.over) {
      const t = this.turn, o = (1 - t) as Seat, c = this.logs[t][this.at[t]]; if (c !== undefined) { this.at[t]++; n++; this.one(t, c); continue; }
      const late = this.logs[o][this.at[o]]; if (late === QUIT || late === GONE) { this.at[o]++; n++; this.one(o, late); continue; } break;
    } return n;
  }
  private end(won: Seat | null, why: Why) { this.over = true; this.won = won; this.why = why; }
  private one(s: Seat, c: number) {
    if (c === QUIT) { this.end((1 - s) as Seat, 'quit'); return; } if (c === GONE) { this.end(s, 'gone'); return; }
    if (c >= 0 && c < CELLS && !this.board[c]) { this.board[c] = s + 1; this.moves.push(c); this.idle = 0; const l = five(this.board, c); if (l) { this.line = l; this.end(s, 'five'); return; } if (!this.board.includes(0)) { this.end(null, 'draw'); return; } }
    else { this.moves.push(-1); if (++this.idle >= 4) { this.end(null, 'draw'); return; } } // 두 사람 모두 두 번씩 쉬면 끝낸다
    this.turn = (1 - s) as Seat;
  }
  /** 마지막으로 놓인 돌 */
  get last() { for (let i = this.moves.length - 1; i >= 0; i--) if (this.moves[i] >= 0) return this.moves[i]; return -1; }
  stones(s: Seat) { return this.board.reduce((n, v) => n + (v === s + 1 ? 1 : 0), 0); }
}

/* ----- 기록을 짧은 글자로: 한 수가 두 글자, 열두 수가 한 조각 ----- */
export const PART = 12, /** 이 번호부터는 NPC가 둔 수의 조각 */ NPC_PART = 1000;
const b36 = (n: number) => n.toString(36).padStart(2, '0').slice(-2);
export const keyOf = (id: string, i: number) => id.slice(0, 6) + b36(i);
export const partOf = (key: string) => parseInt(key.slice(6), 36);
/** beat는 살아 있다고 알리는 수 */
export const pack = (log: number[], i: number, beat: number) => b36(beat % 1296) + ',' + log.slice(i * PART, i * PART + PART).map(b36).join('');
/** 받은 조각을 이어 붙인다. 앞 조각이 빠져 있으면 거기까지만 믿는다 */
export class Pile {
  private parts: number[][] = [];
  put(i: number, s: string) { const l: number[] = []; for (let k = 0; k + 2 <= s.length && l.length < PART; k += 2) { const v = parseInt(s.slice(k, k + 2), 36); if (!isFinite(v)) return; l.push(v); } if (i >= 0 && i < 400 && (!this.parts[i] || l.length > this.parts[i].length)) this.parts[i] = l; }
  pour(log: number[]) { let n = 0; for (let i = 0; this.parts[i]; i++) { for (const v of this.parts[i]) if (n++ >= log.length) log.push(v); if (this.parts[i].length < PART) break; } }
}

/* ----- 모양 읽기: 한 자리에 두었을 때 그 줄이 무엇이 되는지 -----
   0 없음, 1 막힌 둘, 2 열린 둘, 3 막힌 셋, 4 열린 셋, 5 넷, 6 열린 넷, 7 다섯 */
const memo = new Int8Array(3 ** 9).fill(-1);
const run5 = (c: number[]) => { let n = 0; for (const v of c) { n = v === 1 ? n + 1 : 0; if (n >= 5) return true; } return false; };
export function read(c: number[]): number {
  let id = 0; for (const v of c) id = id * 3 + v; if (memo[id] >= 0) return memo[id]; let best = 0;
  if (run5(c)) best = 7; else { let wins = 0, sub = 0; for (let i = 0; i < 9; i++) if (c[i] === 0) { c[i] = 1; const v = read(c); c[i] = 0; if (v === 7) wins++; sub = Math.max(sub, v); } best = wins > 1 ? 6 : wins ? 5 : Math.max(0, sub === 6 ? 4 : sub === 5 ? 3 : sub === 4 ? 2 : sub === 3 ? 1 : 0); }
  return memo[id] = best;
}
const win9 = new Array<number>(9).fill(0);
/** cell에 돌 c(1, 2)를 둔 것으로 치고 네 방향의 모양을 읽는다 */
export function shapes(b: Board, cell: number, c: number): number[] {
  const x = cell % N, y = cell / N | 0; return DIRS.map(([dx, dy]) => { for (let i = 0; i < 9; i++) { const u = x + dx * (i - 4), v = y + dy * (i - 4), s = i === 4 ? c : inside(u, v) ? b[at(u, v)] : 3; win9[i] = s === 0 ? 0 : s === c ? 1 : 2; } return read(win9); });
}
const WORTH = [0, 8, 90, 110, 900, 1000, 60000, 1e6];
export function worth(s: number[]) {
  let v = 0, four = 0, three = 0; for (const k of s) { v += WORTH[k]; if (k === 5) four++; else if (k === 4) three++; }
  if (four > 1) v += 50000; else if (four && three) v += 30000; else if (three > 1) v += 9000; return v;
}
/** 방금 둔 돌이 만든 것: 3은 열린 셋, 4는 넷 */
export function call(b: Board, cell: number): 0 | 3 | 4 { const m = Math.max(...shapes(b, cell, b[cell])); return m === 5 || m === 6 ? 4 : m === 4 ? 3 : 0; }

/* ----- 컴퓨터 ----- */
export interface Rival { id: string; name: string; line: string; look: Look }
export const PLAYERS: Rival[] = [
  { id: 'snail', name: '달팽이', line: '천천히 둘게. 봐줘~', look: { hair: 5, hairC: '#8a4f2a', shirt: '#7ed06b', skin: '#f7cfa5', acc: 0 } },
  { id: 'duckling', name: '아기 오리', line: '바둑돌은 동글동글 꽥!', look: { hair: 2, hairC: '#f6b800', shirt: '#ffe04a', skin: '#f7d9b8', acc: 0 } },
  { id: 'squirrel', name: '다람쥐', line: '도토리처럼 콕콕 둘 거야!', look: { hair: 1, hairC: '#b4532a', shirt: '#ffb067', skin: '#f3c092', acc: 1 } },
  { id: 'owl', name: '부엉이', line: '셋이 되면 바로 보여!', look: { hair: 3, hairC: '#5a3a86', shirt: '#b48cf2', skin: '#e9b98a', acc: 2 } },
  { id: 'fox', name: '여우 박사', line: '함정을 파 놓고 기다리지!', look: { hair: 1, hairC: '#d2622a', shirt: '#2fb5a5', skin: '#f3c092', acc: 2 } },
  { id: 'king', name: '오목 왕', line: '열 수 앞도 보이는걸?', look: { hair: 3, hairC: '#dfe5f2', shirt: '#8f3bd0', skin: '#f7cfa5', acc: 6 } },
  { id: 'champ', name: '챔피언', line: '몇 수 앞까지 보고 있어!', look: { hair: 0, hairC: '#22203a', shirt: '#22203a', skin: '#c98d5c', acc: 6 } }
];
export const RIVALS = [['snail', 'duckling'], ['squirrel', 'owl'], ['champ'], ['fox'], ['king']];
/** 혼자 둘 때 고르는 단계. 앞의 셋은 함께하기에서 짝이 없는 아이의 상대이기도 하다. 4, 5단계는 omok-brain.ts가 둔다 */
export const LEVELS = [{ name: '1단계', word: '쉬움', line: '처음이라면 여기!', badge: '브론즈' }, { name: '2단계', word: '보통', line: '셋을 막을 줄 알아요', badge: '실버' }, { name: '3단계', word: '어려움', line: '실수가 거의 없어요', badge: '골드' }, { name: '4단계', word: '고수', line: '몇 수 앞을 읽어요', badge: '다이아' }, { name: '5단계', word: '최고수', line: '어른도 이기기 힘들어요', badge: '오목 왕' }];
/** see4, see3: 상대의 넷과 셋을 알아보는 확률. own: 내 이기는 수를 알아보는 확률. blur: 마음이 흔들리는 정도. deep: 넷을 이어 몰아붙이는 수를 몇 번까지 읽는지 */
export interface Mind { see4: number; see3: number; own: number; blur: number; guard: number; deep: number }
export const MINDS: Mind[] = [
  { see4: .6, see3: .15, own: .65, blur: 2, guard: .4, deep: 0 },
  { see4: .96, see3: .62, own: .95, blur: .9, guard: .6, deep: 0 },
  { see4: 1, see3: .95, own: 1, blur: .35, guard: .8, deep: 4 }
];
const near = (b: Board) => { const out: number[] = []; for (let c = 0; c < CELLS; c++) { if (b[c]) continue; const x = c % N, y = c / N | 0; let ok = false; for (let v = Math.max(0, y - 2); v <= Math.min(N - 1, y + 2) && !ok; v++) for (let u = Math.max(0, x - 2); u <= Math.min(N - 1, x + 2); u++) if (b[at(u, v)]) { ok = true; break; } if (ok) out.push(c); } return out; };
/** 넷을 계속 만들어 이기는 첫 수를 찾는다. fuel은 읽는 양의 한도 */
function chase(b: Board, c: number, deep: number, fuel: { n: number }, renju = false): number {
  if (deep <= 0 || fuel.n <= 0) return -1; const o = 3 - c, list = near(b), out = (p: number) => renju && banned(b, p); let must = -1; fuel.n -= list.length;
  for (const p of list) { const s = shapes(b, p, c); if (s.includes(7) && !(c === 1 && out(p))) return p; if (must < 0 && shapes(b, p, o).includes(7) && !(o === 1 && out(p))) must = p; }
  for (const p of must >= 0 ? [must] : list) {
    const s = shapes(b, p, c); if (!s.some(k => k === 5 || k === 6) || c === 1 && out(p)) continue; if (s.includes(6) || s.filter(k => k === 5).length > 1) return p;
    b[p] = c; let stop = -1; for (const q of near(b)) if (shapes(b, q, c).includes(7) && !(c === 1 && out(q))) { stop = q; break; }
    let win = false; if (stop >= 0 && o === 1 && out(stop)) win = true; else if (stop >= 0) { b[stop] = o; win = !five(b, stop) && chase(b, c, deep - 1, fuel, renju) >= 0; b[stop] = 0; } b[p] = 0; if (win) return p;
  } return -1;
}
/** 렌주룰에서 검은 돌이 못 두는 자리인지 */
export const banned = (b: Board, p: number) => foulAt(wrap(b), padded(p)) !== '';
/** 컴퓨터가 둘 자리. c는 자기 돌(1, 2). 둘 곳이 없으면 PASS */
export function think(b: Board, c: number, m: Mind, rnd: () => number = Math.random, renju = false): number {
  const o = 3 - c, w = renju ? wrap(b) : null, no = new Set<number>(), list = near(b).filter(p => { if (!w || !foulAt(w, padded(p))) return true; no.add(p); return c === 2; }); if (!list.length) { if (!b[at(9, 9)] && !no.has(at(9, 9))) return at(9, 9); for (let p = 0; p < CELLS; p++) if (!b[p] && !no.has(p)) return p; return PASS; }
  // 첫 응수는 가까운 자리 가운데서 고른다
  const all = list.map(p => ({ p, a: shapes(b, p, c), d: no.has(p) ? [0, 0, 0, 0] : shapes(b, p, o) })), pick = (l: typeof all) => l[Math.floor(rnd() * l.length)].p;
  const win = all.filter(k => k.a.includes(7)); if (win.length && rnd() < m.own) return pick(win);
  const block = all.filter(k => k.d.includes(7)), saw4 = rnd() < m.see4, saw3 = rnd() < m.see3; if (block.length && saw4) return block.sort((p, q) => worth(q.a) - worth(p.a))[0].p;
  if (m.deep) { const p = chase(b, c, m.deep, { n: 60000 }, renju); if (p >= 0) return p; }
  let best = -1, top = -1; for (const k of all) {
    let d = worth(k.d); if (!saw4 && d >= 1e6) d = 0; if (!saw3 && d >= 30000) d = 300; else if (!saw3) d = Math.min(d, 300); let a = worth(k.a); if (rnd() > m.own) a = Math.min(a, 200);
    const x = k.p % N, y = k.p / N | 0, mid = 9 - Math.max(Math.abs(x - 9), Math.abs(y - 9)), v = (a + d * m.guard + mid * 2 + 20) * Math.exp((rnd() - .5) * 2 * m.blur); if (v > top) { top = v; best = k.p; }
  } return best;
}
