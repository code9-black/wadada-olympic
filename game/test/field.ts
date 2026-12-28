/* 멀리뛰기와 창던지기 모의 경기: 때를 맞추면 멀리 가고, 마구 누르거나 안 눌러도 끝나는지, 단계별 난이도가 맞는지 본다 */
import { Attempt, FIELD_STAGES, bestOf, lineupOf, npcMarks, winds, type Event } from '../src/field-rules.ts';
import type { Side } from '../src/rules.ts';
const N = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(6.2832 * Math.random());
interface Kid { rate: number; jit: number; sd: number; /** 바늘 대신 아무 때나 */ blind?: boolean; mash?: boolean; idle?: boolean; feet?: boolean; cheer?: boolean; safe?: number; /** 초록을 보고 나서 떼기까지 걸리는 시간. 화면은 그동안 절반으로 느려진다 */ react?: number }
const bad = (s: string) => { console.log('실패:', s); process.exitCode = 1; };
let secs = 0, why: Record<string, number> = {};
function one(ev: Event, k: Kid, wind: number) {
  const a = new Attempt(ev, wind); let next = .3, s = 0, up: number | null = null, side: Side = 'L', feet: number | null = null; const ups: [number, Side][] = [], start = a.mark, gone = { v: false };
  const slip = k.sd * N(), begin = k.sd * N(), foot = k.sd * N(), pair = Math.random() < .8;
  for (let i = 0; i < 120 * 60 && a.phase !== 'done'; i++) {
    a.step(1 / 120); while (ups.length && ups[0][0] <= a.t) a.release(ups.shift()![1]); if (k.idle) continue;
    const tap = () => { side = s++ % 2 ? 'R' : 'L'; a.press(side); ups.push([a.t + .09, side]); next += 1 / k.rate * (1 + k.jit * N()); if (next < a.t) next = a.t + .02; };
    if (a.phase === 'fly') { if (ev === 'javelin') { if (k.cheer && a.t >= next) tap(); else if (!k.cheer) next = a.t; } else if (k.feet && feet === null && a.t >= a.airAt + a.air + foot) { feet = 1; a.press('L'); if (pair) a.press('R'); } continue; }
    if (k.mash) { if (a.t >= next) tap(); continue; }
    if (up === null && a.x + a.v * begin >= a.mark - (k.safe ?? 0)) { side = s++ % 2 ? 'R' : 'L'; ups.length = 0; a.release('L'); a.release('R'); a.press(side); up = a.t; gone.v = true; continue; }
    if (up !== null) { const need = k.react ? .15 + (a.best - a.e.green) / a.e.rate + (k.react + slip) / 2 : k.blind ? .3 + Math.random() * .02 : .15 + a.best / a.e.rate + slip, room = (-a.x - a.e.edge) / Math.max(1, a.v); if (a.t - up >= need || (!k.blind && !k.react && room < .1 + slip)) { a.release(side); next = a.t + .25; if (a.phase === 'run') up = null; } continue; }
    if (a.t >= next) tap();
  }
  void start; if (a.phase !== 'done') bad('안 끝남'); secs = a.t; if (a.foul) why[a.foul] = (why[a.foul] ?? 0) + 1; return a.mark100;
}
const people: [string, Kid][] = [['완벽', { rate: 4.6, jit: 0, sd: 0, feet: true, cheer: true }], ['잘하는 아이', { rate: 4.4, jit: .07, sd: .05, feet: true, cheer: true }], ['보통 아이', { rate: 4, jit: .13, sd: .09, feet: true, cheer: true, safe: .4 }], ['초록을 보고 떼는 아이', { rate: 4, jit: .13, sd: .09, feet: true, cheer: true, react: .33 }], ['서툰 아이', { rate: 3.2, jit: .25, sd: .16, safe: 1 }], ['톡 누르는 아이', { rate: 4, jit: .15, sd: .1, blind: true }], ['안 누름', { rate: 1, jit: 0, sd: 0, idle: true }], ['막 9번', { rate: 9, jit: .15, sd: 0, mash: true }], ['막 14번', { rate: 14, jit: .15, sd: 0, mash: true }]];
for (const ev of ['jump', 'javelin'] as Event[]) {
  const got: Record<string, number> = {}; console.log(ev === 'jump' ? '--- 멀리뛰기' : '--- 창던지기');
  for (const [n, k] of people) {
    why = {}; const M = 300, all: number[] = [], singles: number[] = []; let T = 0;
    for (let i = 0; i < M; i++) { const w = winds(ev, i % 3), l = w.map(x => one(ev, k, x)); T += secs; all.push(bestOf(l)); singles.push(...l.filter((x): x is number => x !== null)); }
    got[n] = all.reduce((a, b) => a + b, 0) / M; const avg = singles.reduce((a, b) => a + b, 0) / Math.max(1, singles.length);
    const odds = [0, 1, 2].map(s => { let w = 0, p = 0; for (const x of all) { const b = lineupOf(ev, s).filter(o => bestOf(npcMarks(ev, o, s, [])) > x).length; if (!b && x) w++; if (b < 3 && x) p++; } return `${w / M * 100 | 0}%/${p / M * 100 | 0}%`; });
    console.log(n, '최고', got[n].toFixed(2), '한 번', avg.toFixed(2), (T / M).toFixed(1) + '초', '파울', JSON.stringify(why), '1등/3등안', odds.join('  '));
  }
  for (const [a, b] of [['완벽', '잘하는 아이'], ['잘하는 아이', '보통 아이'], ['보통 아이', '서툰 아이'], ['서툰 아이', '안 누름'], ['서툰 아이', '막 9번'], ['서툰 아이', '막 14번']]) if (got[a] <= got[b]) bad(`${ev}: ${a}이(가) ${b}보다 낮음`);
  if (got['완벽'] <= FIELD_STAGES[ev][2].hi) bad('완벽해도 결승에서 이기지 못함');
}
