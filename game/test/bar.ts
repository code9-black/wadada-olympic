/* 철봉 모의 경기: 때를 맞추면 점수가 오르고 마구 누르면 못 이기는지, 아무것도 안 눌러도 끝나는지, 단계별 난이도가 맞는지 본다 */
import { Routine, TRICKS, fullOf, tidy, barLineup, npcScore, BAR_STAGES } from '../src/bar-rules.ts';
import type { Side } from '../src/rules.ts';
const N = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(6.2832 * Math.random());
interface Kid { sd: number; bias?: number; wrong?: number; skip?: number; both?: number; mash?: number }
const bad = (s: string) => { console.log('실패:', s); process.exitCode = 1; };
let len = 0, pumps = 0, clean = 0;
function play(k: Kid, skills?: number[]) {
  const r = new Routine(Math.random, skills); let plan: { n: unknown; e: number; side: Side | 'B'; high: boolean; skip: boolean } | null = null, next = .2, s = 0; const later: [number, Side][] = [];
  for (let i = 0; i < 120 * 90 && r.phase !== 'done'; i++) {
    r.step(1 / 120); r.ev.length = 0;
    if (k.mash) { while (next <= r.t) { r.tap(s++ % 2 ? 'R' : 'L'); next += (1 / k.mash) * (1 + .15 * N()); } continue; }
    while (later.length && later[0][0] <= r.t) r.tap(later.shift()![1]);
    const n = r.note; if (!n) continue;
    if (plan?.n !== n) plan = { n, e: (k.bias ?? 0) + k.sd * N(), side: n.side !== 'B' && Math.random() < (k.wrong ?? 0) ? (n.side === 'L' ? 'R' : 'L') : n.side, high: n.high !== (n.kind === 'trick' && Math.random() < (skills ? k.wrong ?? 0 : 0)), skip: Math.random() < (k.skip ?? 0) };
    if (!plan.skip && -r.eta(n) >= plan.e) { plan.skip = true; if (plan.side !== 'B') r.tap(plan.side, 0, plan.high); else { r.tap('L'); if (Math.random() < (k.both ?? 1)) later.push([r.t + .03, 'R']); } }
  }
  if (r.phase !== 'done') bad('안 끝남'); len = r.t; pumps = r.pumps.length; clean = r.clean.filter(Boolean).length; return r.total;
}
const people: [string, Kid][] = [['완벽', { sd: 0 }], ['잘하는 아이', { sd: .05 }], ['보통 아이', { sd: .085, wrong: .04 }], ['서툰 아이', { sd: .13, wrong: .1, skip: .08, both: .7 }], ['늘 조금 늦음', { sd: .06, bias: .07 }], ['안 누름', { sd: 0, skip: 1 }], ['막 5번', { sd: 0, mash: 5 }], ['막 9번', { sd: 0, mash: 9 }], ['막 14번', { sd: 0, mash: 14 }]];
const got: Record<string, number> = {};
for (const [n, k] of people) {
  let sum = 0, L = 0, P = 0, C = 0; const M = 300, all: number[] = []; for (let i = 0; i < M; i++) { const x = play(k); all.push(x); sum += x; L += len; P += pumps; C += clean; } got[n] = sum / M;
  const odds = BAR_STAGES.map((_, s) => { let w = 0, p = 0; for (const x of all) { const b = barLineup(s).filter(o => npcScore(o, s, []) > x).length; if (!b) w++; if (b < 3) p++; } return `${w / M * 100 | 0}%/${p / M * 100 | 0}%`; });
  console.log(n, got[n].toFixed(2) + '점', (L / M).toFixed(1) + '초', '흔들기', (P / M).toFixed(1), '깨끗한 기술', (C / M).toFixed(1), '1등/3등안', odds.join('  '));
}
if (got['완벽'] < 9.9) bad('완벽한 연기가 10점이 아님');
for (const [a, b] of [['완벽', '잘하는 아이'], ['잘하는 아이', '보통 아이'], ['보통 아이', '서툰 아이'], ['서툰 아이', '안 누름'], ['서툰 아이', '막 5번'], ['서툰 아이', '막 9번'], ['서툰 아이', '막 14번']]) if (got[a] <= got[b]) bad(`${a}이(가) ${b}보다 낮음`);
/* 기술의 버튼 순서에는 늘 왼쪽과 오른쪽이 다 나온다 */
for (let i = 0; i < 500; i++) { const r = new Routine(); while (r.phase === 'swing') r.step(1 / 60); for (const k of [0, 1, 2]) if (new Set(r.notes.filter(n => n.k === k).map(n => n.side)).size < 2) { bad('한쪽 버튼만 나옴'); i = 999; break; } }
/* 고른 기술: 완벽하면 만점, 잘하는 아이는 어려울수록 높고 서툰 아이는 어려울수록 낮다. 함께하기의 45초 안에 끝난다 */
{ const sets = [[0, 1, 2], [2, 3, 4], [4, 5, 6]], mean = (k: Kid, s: number[]) => { let a = 0; for (let i = 0; i < 400; i++) { a += play(k, s); if (len > 36) bad('너무 오래 걸림 ' + len); } return a / 400; };
  const [top, able, poor] = [{ sd: 0 }, { sd: .05 }, { sd: .13, wrong: .1, skip: .08, both: .7 }].map(k => sets.map(s => mean(k, s))); console.log('고른 기술', sets.map((s, i) => `${s} 만점 ${fullOf(s)}: ${[top, able, poor].map(l => l[i].toFixed(2))}`).join('  '));
  sets.forEach((s, i) => { if (top[i] < fullOf(s) - .1) bad('완벽한데 만점이 아님 ' + s); }); if (!(able[2] > able[1] && able[1] > able[0])) bad('어려운 기술의 보람이 없음'); if (!(poor[2] < poor[1] && poor[1] < poor[0])) bad('어려운 기술에 위험이 없음');
  if (fullOf([0, 1, 2]) !== 10) bad('처음 기술의 만점이 10점이 아님'); for (const l of [null, [], [1, 1, 2], [0, 1, 99], ['x'], [3, 4, 5, 6]]) if (tidy(l).join() !== '0,1,2') bad('이상한 저장 값 ' + l); if (tidy([6, 0, 3]).join() !== '0,3,6') bad('순서'); }
/* 연습: 고른 기술만 끝없이 나오고, 놓쳐도 이어진다 */
TRICKS.forEach((T, k) => { for (const miss of [0, .3]) { const r = new Routine(Math.random, undefined, k); let won = 0, all = 0, plan: unknown = null, skip = false; for (let i = 0; i < 120 * 60; i++) { r.step(1 / 120); for (const e of r.ev.splice(0)) if (e.what === 'trick') { all++; if (e.clean) won++; } const n = r.note; if (!n) { bad('연습이 끊김'); break; } if (n.kind !== 'trick') bad('연습에 다른 표시'); if (plan !== n) { plan = n; skip = Math.random() < miss; } if (!skip && r.eta(n) <= .004) r.tap(n.side as Side, 0, n.high); } if (all < 8 || (miss ? won === all : won < all)) bad(`연습 ${T.name} ${won}/${all}`); } });
