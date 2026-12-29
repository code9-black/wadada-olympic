/* ---------- 오목: 이기는 줄, 끊겼다 돌아온 판, 컴퓨터의 실력 ---------- */
import { GONE, MINDS, NPC_PART, PART, PASS, Pile, QUIT, Table, at, call, keyOf, pack, partOf, shapes, think, type Mind } from '../src/omok-rules.ts';
import { Brain, SKILLS } from '../src/omok-brain.ts';
import { seeded } from '../src/rules.ts';
let bad = 0; const want = (name: string, ok: boolean) => { if (!ok) { bad++; console.log('  실패:', name); } };
const game = (list: number[]) => { const t = new Table(); list.forEach((c, i) => t.logs[i % 2].push(c)); t.run(); return t; };
const row = (cells: [number, number][]) => { const o: number[] = []; cells.forEach(([x, y], i) => { o.push(at(x, y)); if (i < cells.length - 1) o.push(at(i * 2, 18 - (i % 2) * 2)); }); return o; };
for (const [n, d] of [['가로', [1, 0]], ['세로', [0, 1]], ['내리막', [1, 1]], ['오르막', [1, -1]]] as [string, [number, number]][]) { const t = game(row([0, 1, 2, 3, 4].map(i => [7 + d[0] * i, 9 + d[1] * i]))); want(n + ' 다섯', t.over && t.won === 0 && t.line.length === 5 && t.why === 'five'); }
want('끝줄 다섯', game(row([14, 15, 16, 17, 18].map(x => [x, 0]))).won === 0); want('줄이 넘어가면 다섯이 아니다', !game(row([[17, 4], [18, 4], [0, 5], [1, 5], [2, 5]])).over);
want('여섯도 이긴다', (t => t.won === 0 && t.line.length === 6)(game(row([[3, 9], [4, 9], [5, 9], [7, 9], [8, 9], [6, 9]])))); want('넷은 아직', !game(row([0, 1, 2, 3].map(i => [7 + i, 9]))).over);
{ const t = game([at(9, 9), at(9, 9)]); want('놓인 자리에는 못 둔다', t.board[at(9, 9)] === 1 && t.moves[1] === -1 && t.turn === 0); }
want('넷 다 쉬면 비김', (t => t.over && t.won === null)(game([PASS, PASS, PASS, PASS]))); { const t = game([5, 6]); t.logs[1].push(QUIT); t.run(); want('내 차례가 아니어도 그만둔다', t.over && t.won === 0 && t.why === 'quit'); } { const t = game([5, 6, 7]); t.logs[0].push(GONE); t.run(); want('상대가 없으면 이긴다', t.won === 0 && t.why === 'gone'); }
{ const b = new Table().board; b[at(8, 9)] = b[at(9, 9)] = b[at(10, 9)] = 1; want('열린 셋', call(b, at(9, 9)) === 3); b[at(7, 9)] = 2; want('막힌 셋', call(b, at(9, 9)) === 0); b[at(11, 9)] = 1; want('넷', call(b, at(9, 9)) === 4 && shapes(b, at(12, 9), 1).includes(7)); }
// 소식이 뒤섞이고 겹쳐 와도, 새로 고침하고 처음부터 읽어도 같은 판
{ const rnd = seeded(5); for (let k = 0; k < 200; k++) {
  const src = new Table(), ids = ['abcdefgh', 'qwertyui']; let turn = 0; while (!src.over && src.moves.length < 330) { const t = src.turn; src.logs[t].push(rnd() < .03 ? PASS : think(src.board, t + 1, MINDS[1], rnd)); src.run(); turn++; }
  const mail: [string, string][] = []; src.logs.forEach((l, s) => { for (let n = 1; n <= l.length; n++) { const i = Math.floor((n - 1) / PART); mail.push([keyOf(ids[s], i + (s ? NPC_PART : 0)), pack(l.slice(0, n), i, n)]); } }); mail.sort(() => rnd() - .5); const far = new Table(), pile = [new Pile(), new Pile()]; for (const [key, body] of mail) { if (body.length > 32) want('소식이 너무 길다', false); const i = partOf(key), s = i >= NPC_PART ? 1 : 0; pile[s].put(i - s * NPC_PART, body.split(',')[1]); pile[s].pour(far.logs[s]); far.run(); }
  if (far.board.join() !== src.board.join() || far.won !== src.won || far.over !== src.over) { want('두 기기의 판이 다름', false); break; } } }
// 실력: 아이를 흉내 낸 상대. 처음 두는 아이, 보통 아이, 잘 두는 아이
const KIDS: [string, Mind][] = [['처음', { see4: .7, see3: .15, own: .85, blur: 2, guard: .4, deep: 0 }], ['보통', { see4: .93, see3: .6, own: .97, blur: 1.1, guard: .6, deep: 0 }], ['잘함', { see4: 1, see3: .93, own: 1, blur: .5, guard: .8, deep: 0 }]];
const rnd = seeded(11), GAMES = Number(process.env.GAMES ?? 60); let slow = 0; const rate = MINDS.map((m, st) => KIDS.map(([, kid]) => { let w = 0, len = 0; for (let k = 0; k < GAMES; k++) { const t = new Table(), me = st === 2 ? 1 : 0; while (!t.over) { const mine = t.turn === me, s = performance.now(), p = think(t.board, t.turn + 1, mine ? kid : m, rnd); if (!mine) slow = Math.max(slow, performance.now() - s); t.logs[t.turn].push(p); t.run(); } if (t.won === me) w++; len += t.moves.length; } return [w / GAMES, len / GAMES]; }));
console.log('오목 (아이가 이기는 비율, 평균 수)'); rate.forEach((r, st) => console.log('  ', ['예선', '준결승', '결승'][st], r.map(([v, n], i) => `${KIDS[i][0]} ${(v * 100).toFixed(0)}% ${n.toFixed(0)}수`).join('  '))); console.log('   컴퓨터가 가장 오래 생각한 시간', slow.toFixed(0) + 'ms');
want('보통 아이는 예선을 거의 이긴다', rate[0][1][0] > .75); want('단계가 오를수록 어렵다', rate[0][1][0] > rate[1][1][0] && rate[1][1][0] > rate[2][1][0]); want('잘 두는 아이는 결승도 이길 수 있다', rate[2][2][0] > .08);
// 센 상대(4, 5단계). 시간이 아니라 읽는 양으로 멈추게 해서 언제나 결과가 같다
const calm = SKILLS.map((s, i) => ({ ...s, time: 1e9, nodes: i ? 25000 : s.nodes })), ask = (b: Uint8Array, c: number, k: number) => { const z = new Brain(b, c, calm[k], rnd); let p = -1; while (p < 0) p = z.run(8); return p; };
for (const k of [0, 1]) {
  const set = (mine: [number, number][], his: [number, number][]) => { const b = new Uint8Array(361); mine.forEach(([x, y]) => b[at(x, y)] = 1); his.forEach(([x, y]) => b[at(x, y)] = 2); return b; }, n = `${k + 4}단계`;
  want(n + ' 다섯을 놓는다', [at(5, 9), at(10, 9)].includes(ask(set([[6, 9], [7, 9], [8, 9], [9, 9]], [[6, 8], [7, 8], [8, 8], [9, 8]]), 1, k)));
  want(n + ' 넷을 막는다', ask(set([[5, 9], [3, 3], [12, 12]], [[6, 9], [7, 9], [8, 9], [9, 9]]), 1, k) === at(10, 9));
  want(n + ' 열린 셋을 막는다', [at(5, 9), at(9, 9), at(4, 9), at(10, 9)].includes(ask(set([[3, 3], [14, 13]], [[6, 9], [7, 9], [8, 9]]), 1, k)));
  want(n + ' 셋을 넷으로 만든다', [at(5, 9), at(9, 9)].includes(ask(set([[6, 9], [7, 9], [8, 9]], [[3, 3], [14, 13], [4, 12]]), 1, k)));
  let win = 0; for (let g = 0; g < 6; g++) { const t = new Table(); while (!t.over) { const p = t.turn === g % 2 ? ask(t.board, t.turn + 1, k) : think(t.board, t.turn + 1, MINDS[2], rnd); want(n + ' 빈 자리에 둔다', p >= 0 && p < 361 && !t.board[p]); t.logs[t.turn].push(p); t.run(); if (t.moves.length > 330) break; } if (t.won === g % 2) win++; } console.log(`   ${n}가 3단계를 이긴 판 ${win}/6`); want(n + '는 3단계보다 세다', win >= 5);
}
if (bad) { console.error(`오목 시험 ${bad}개 실패`); process.exit(1); } console.log('오목 시험 통과');
