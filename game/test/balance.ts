/* 모의 경기: 고른 박자가 막 누르기를 이기는지, 단계별 난이도가 맞는지 본다 */
import { LocalRunner, SampledRunner, planNpc, lineup, STAGES, type Side } from '../src/rules.ts';
const N = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(6.2832 * Math.random());
const run = (rate: number, cv: number) => { const r = new LocalRunner(); let next = .3, side: Side = 'L'; for (let i = 1; i < 4800 && r.fin === null; i++) { const t = i / 120; while (next <= t) { r.tap(side, next); side = side === 'L' ? 'R' : 'L'; next += Math.max(.02, (1 / rate) * (1 + cv * N())); } r.step(1 / 120, t); } return r.fin ?? 99; };
const fin = (r: SampledRunner) => { for (let i = 1; r.fin === null && i < 9000; i++) r.step(1 / 120, i / 120); return r.fin ?? 99; };
const mid = (f: () => number) => Array.from({ length: 400 }, f).sort((a, b) => a - b)[200];
const people: [string, number, number][] = [['완벽 5번', 5, 0], ['고른 3번', 3, .08], ['고른 4번', 4, .08], ['보통 4번', 4, .14], ['고른 5번', 5, .08], ['보통 5번', 5, .15], ['막 7번', 7, .25], ['막 7번(꽤 고름)', 7, .12], ['막 9번', 9, .18], ['막 12번', 12, .18], ['막 15번', 15, .2]];
const got: Record<string, number> = {};
for (const [n, a, b] of people) { const m = got[n] = mid(() => run(a, b)); const odds = STAGES.map((_, s) => { let w = 0, p = 0; for (let i = 0; i < 200; i++) { const t = run(a, b), k = lineup(s).filter(x => fin(planNpc(x, s, [])) < t).length; if (!k) w++; if (k < 3) p++; } return `${w / 2 | 0}%/${p / 2 | 0}%`; }); console.log(n, m.toFixed(2) + '초', '1등/3등안', odds.join('  ')); }
for (const m of ['막 7번', '막 9번', '막 12번', '막 15번']) for (const s of ['고른 4번', '보통 4번', '고른 5번']) if (got[m] <= got[s]) { console.log('실패:', m, '이(가)', s, '보다 빠름'); process.exitCode = 1; }
