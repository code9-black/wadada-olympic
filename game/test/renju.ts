/* ---------- 렌주룰: 금수 판정, 거짓 금수, 컴퓨터가 금수를 지키고 이용하는지 ---------- */
import { MINDS, PASS, Table, at, banned, think } from '../src/omok-rules.ts';
import { foulAt, fouls, padded, wrap } from '../src/omok-renju.ts';
import { Brain, SKILLS } from '../src/omok-brain.ts';
import { seeded } from '../src/rules.ts';
let bad = 0; const want = (name: string, ok: boolean) => { if (!ok) { bad++; console.log('  실패:', name); } };
/** 그림 한 장으로 확인한다. x 검은 돌, o 흰 돌, * 둘 자리 */
const pic = (name: string, rows: string[], expect: string, dx = 4, dy = 4) => { for (const turn of [0, 1]) { const b = new Uint8Array(361); let p = -1; rows.forEach((r, y) => [...r].forEach((s, x) => { const c = turn ? at(dy + y, dx + x) : at(dx + x, dy + y); if (s === 'x') b[c] = 1; else if (s === 'o') b[c] = 2; else if (s === '*') p = c; })); const got = foulAt(wrap(b), padded(p)); want(`${name} (${got || '없음'})`, got === expect); } };
pic('3-3', ['.......', '..x....', '..x....', 'xx*....'].map(s => '.' + s), '33'); pic('가로 셋 하나', ['..xx*..'], ''); pic('막힌 셋은 셋이 아니다', ['...x...', '...x...', 'oxx*...'], '');
pic('한 칸 띈 3-3', ['....x..', '.......', '....x..', '.x.x*..'], '33', 5, 5); pic('4-4', ['...x', '...x', '...x', 'xxx*'], '44', 6, 6); pic('막힌 4-4도 금수', ['...o', '...x', '...x', '...x', 'oxxx*'].map((s, i) => i < 4 ? '.' + s : s), '44');
pic('한 줄 4-4', ['xx.x*.xx'], '44'); pic('한 줄 4-4, 띈 꼴', ['x.x*x.x'], '44'); pic('열린 넷은 하나', ['.xx*x.'], ''); pic('4-3은 된다', ['...x', '...x', 'xxx*'], '', 6, 6); pic('여섯', ['xxx*xx'], '6'); pic('일곱', ['xxx*xxx'], '6');
pic('딱 다섯이면 여섯이 함께여도 이긴다', ['...x', '...x', '...x', '...x', 'xxx*xx'], ''); pic('다섯과 3-3이 함께면 이긴다', ['....x', '....x', 'xxxx*'], '', 6, 6); pic('여섯이 되는 줄은 넷이 아니다', ['xx.xx*', '.....x', '.....x', '.....x'].map(s => s), '', 5, 5);
pic('띈 자리를 채우면 여섯인 줄', ['xxx.*x.....', '....x......', '....x......', '....x......'], '', 5, 5);
pic('벽에 붙은 셋은 셋이 아니다', ['xx*', '..x', '..x'], '', 0, 5); pic('벽 한 칸 앞의 셋', ['.xx*', '...x', '...x'], '33', 0, 5);
// 거짓 금수: 세로 셋을 열린 넷으로 키우는 두 자리가 모두 금수(여기서는 여섯)라면 그 셋은 셋이 아니다
pic('거짓 3-3', ['..........', 'xxx.xx....', '...x......', '...x......', '.xx*......', 'xxx.xx....'], '', 4, 4);
pic('같은 모양에서 금수가 풀리면 3-3', ['..........', '..........', '...x......', '...x......', '.xx*......', '..........'], '33', 4, 4);
{ const b = new Uint8Array(361); for (const x of [6, 7]) b[at(x, 9)] = 2; for (const y of [7, 8]) b[at(8, y)] = 2; want('흰 돌의 3-3은 막지 않는다', !fouls(b).size); }
// 컴퓨터: 금수에 두지 않고, 빈 자리에만 둔다. 검은 돌은 딱 다섯으로만 이긴다
const rnd = seeded(29), calm = SKILLS.map((s, i) => ({ ...s, time: 1e9, nodes: i ? 9000 : 6000 })), ask = (b: Uint8Array, c: number, k: number) => { if (k < 3) return think(b, c, MINDS[k], rnd, true); const z = new Brain(b, c, calm[k - 3], rnd, true); let p = -1; while (p < 0) p = z.run(8); return p; };
let saw = 0, forced = 0; const pit = (a: number, b: number, games: number) => { let win = 0; for (let g = 0; g < games; g++) { const t = new Table(); while (!t.over && t.moves.length < 340) { const k = t.turn === g % 2 ? a : b, c = t.turn + 1, p = ask(t.board, c, k); saw += +(c === 1 && fouls(t.board).size > 0); if (p !== PASS) { want(`${k + 1}단계 빈 자리`, p >= 0 && p < 361 && !t.board[p]); if (c === 1) want(`${k + 1}단계가 금수에 둠`, !banned(t.board, p)); } else forced++; t.logs[t.turn].push(p); t.run(); } if (t.won === 0) want('검은 돌은 딱 다섯', t.line.length === 5); if (t.won === g % 2) win++; } return win; };
for (const [a, b, n] of [[1, 0, 16], [2, 1, 16], [3, 2, 8], [4, 2, 6], [4, 3, 6]]) { const w = pit(a, b, n); console.log(`   렌주룰: ${a + 1}단계가 ${b + 1}단계를 이긴 판 ${w}/${n}`); want('높은 단계가 세다', w > n / 2); } console.log('   금수가 있던 검은 차례', saw, '쉰 차례', forced);
// 흰 돌은 검은 돌이 막을 수 없는 자리를 노린다: 막을 자리가 여섯이 되는 금수
{ const b = new Uint8Array(361); for (const y of [6, 7, 8]) b[at(9, y)] = 2; b[at(9, 5)] = 1; for (const x of [6, 7, 8, 10, 11]) b[at(x, 10)] = 1; for (const [x, y] of [[5, 10], [12, 10]]) b[at(x, y)] = 2; want('막을 자리가 금수', banned(b, at(9, 10))); for (const k of [2, 3, 4]) want(`${k + 1}단계가 금수를 이용해 이긴다`, ask(b, 2, k) === at(9, 9)); }
if (bad) { console.error(`렌주룰 시험 ${bad}개 실패`); process.exit(1); } console.log('렌주룰 시험 통과');
