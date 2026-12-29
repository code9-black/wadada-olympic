/* 양궁 모의 경기: 바람을 읽는 아이가 이기는지, 마구 누르기나 빨리 쏘기는 소용없는지, 단계별 난이도가 맞는지 본다 */
import { ARCHERS, ARROWS, BOW_STAGES, Bow, CLOCK, FULL, MOST, PARTY_STAGES, RIVALS, STEP, planShots, planWinds, windAt, type Hit, type Stage, type Wind } from '../src/archery-rules.ts';
const N = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(6.2832 * Math.random());
const bad = (s: string) => { console.log('실패:', s); process.exitCode = 1; };
/** read: 바람을 보고 누를 칸을 정한다. hold: 당기는 시간, wait: 돌풍을 기다려 맞는 바람일 때 쏜다 */
interface Kid { read: (w: number) => number; hold: number; wait?: boolean; /** 조준점이 가운데를 지나는 때를 보고 뗀다 */ eye?: boolean }
const exact = (p: number) => (w: number) => -Math.round(w) + (Math.random() < p ? 0 : Math.random() < .5 ? 1 : -1);
const people: [string, Kid][] = [
  ['때까지 잘 맞춤', { read: exact(.98), hold: 1.2, wait: true, eye: true }], ['바람을 잘 읽음', { read: exact(.95), hold: 1.7, wait: true }], ['대체로 읽음', { read: exact(.7), hold: 1.6, wait: true }], ['잘 읽지만 급하게 쏨', { read: exact(.95), hold: .5 }],
  ['방향만 앎', { read: w => -Math.sign(w), hold: 1.6 }], ['바람을 안 봄', { read: () => 0, hold: 1.7 }], ['안 보고 급하게 쏨', { read: () => 0, hold: .5 }], ['바람 쪽으로 겨눔', { read: w => Math.sign(w), hold: 1.6 }]
];
function shot(k: Kid, S: Stage, w: Wind): Hit {
  const b = new Bow(S); let t = .8; const want = Math.max(-MOST, Math.min(MOST, k.read(windAt(w, t))));
  for (let i = 0; i < Math.abs(want); i++) { t += .25; b.press(want < 0 ? 'L' : 'R', t); b.release(want < 0 ? 'L' : 'R', t + .08); }
  if (b.aim !== want) bad('조준 칸'); t += .4; b.press('L', t); b.press('R', t + .05); if (b.aim !== want) bad('함께 누르면 조준은 그대로'); t += Math.max(FULL + .06, k.hold + N() * .2);
  if (k.wait) for (let i = 0; i < 25 && Math.abs(windAt(w, t) + want) > .2; i++) t += .1;
  if (k.eye) for (let i = 0; i < 40; i++) { const s = b.sight(t); if (Math.hypot(s.x + windAt(w, t) * STEP, s.y) < .5) { t += Math.max(0, .12 + N() * .06); break; } t += .05; }
  if (b.release('L', t) !== 'shot') bad('쏘기'); return b.shoot(t, windAt(w, t));
}
/** 두 버튼을 번갈아 마구 누른다. 겹쳐 눌리기도 한다 */
function mash(S: Stage, w: Wind): Hit {
  const b = new Bow(S); let t = 0, s = 0; while (t < CLOCK) { const a = s++ % 2 ? 'L' : 'R'; b.press(a, t); const u = t + .06 + Math.random() * .1; if (b.release(a, u) === 'shot') return b.shoot(u, windAt(w, u)); t += .09; } return b.shoot(CLOCK, windAt(w, CLOCK));
}
const M = Number(process.env.M ?? 1500), STAGES = process.env.OLD ? PARTY_STAGES : BOW_STAGES, sum = (l: Hit[]) => l.reduce((a, h) => a + h.score, 0), odds: Record<string, number[]> = {};
for (const [n, f] of [...people.map(([n, k]) => [n, (S: Stage, w: Wind) => shot(k, S, w)] as const), ['마구 누름', mash] as const]) {
  const out: string[] = []; odds[n] = [];
  for (const st of [0, 1, 2]) { let win = 0, my = 0, its = 0; for (let i = 0; i < M; i++) { const S = STAGES[st], ws = planWinds(S, ARROWS + 1), id = RIVALS[st][i % RIVALS[st].length], a = ws.map(w => f(S, w)), b = planShots(ARCHERS.find(x => x.id === id)!, S, ws, []); const x = sum(a.slice(0, ARROWS)), y = sum(b.slice(0, ARROWS)); my += x; its += y; if (x > y || (x === y && a[ARROWS].d < b[ARROWS].d)) win++; }
    odds[n].push(win / M); out.push(`${BOW_STAGES[st].name} ${(my / M).toFixed(1)} 대 ${(its / M).toFixed(1)} 이김 ${Math.round(win / M * 100)}%`); }
  console.log(n.padEnd(12), out.join(' | '));
}
const need = (n: string, st: number, lo: number, hi: number) => { const v = odds[n][st]; if (v < lo || v > hi) bad(`${n} ${BOW_STAGES[st].name} ${v.toFixed(2)} (${lo}~${hi})`); };
need('바람을 잘 읽음', 0, .85, 1); need('대체로 읽음', 0, .65, 1); need('바람을 잘 읽음', 1, .55, .96); need('바람을 잘 읽음', 2, .22, .75);
for (const n of ['바람을 안 봄', '안 보고 급하게 쏨', '바람 쪽으로 겨눔', '마구 누름']) { need(n, 0, 0, .35); need(n, 1, 0, .12); need(n, 2, 0, .05); }
/* 바람은 한 발마다 바뀌고 정한 범위를 넘지 않는다 */
for (const st of [0, 1, 2, 3, 4, 5]) for (let i = 0; i < 300; i++) { const S = [...BOW_STAGES, ...PARTY_STAGES][st], ws = planWinds(S, 12); ws.forEach((w, k) => { if (k && w.base === ws[k - 1].base) bad('같은 바람이 이어짐'); for (let t = 0; t < 15; t += .5) if (Math.abs(windAt(w, t)) > MOST) bad('바람이 너무 셈'); }); if (!ws[0].base) bad('첫 화살은 바람이 있어야 배운다'); }
if (STEP * MOST > 10) bad('조준이 과녁 밖');
/* 너무 짧게 당기면 쏘지 않는다 */
{ const b = new Bow(BOW_STAGES[1]); b.press('L', 1); b.press('R', 1.05); if (b.release('R', 1.2) !== 'soft' || b.pull !== null) bad('짧게 당김'); b.release('L', 1.3); b.press('L', 2); b.press('R', 2.8); if (b.aim !== -1) bad('하나를 오래 누른 뒤 당기면 옮긴 조준을 지킴'); if (b.release('L', 4, false) !== 'soft') bad('끊긴 손가락'); }
