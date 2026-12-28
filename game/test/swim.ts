/* 수영 모의 경기: 고른 젓기가 마구 누르기를 이기는지, 숨쉬기, 턴, 터치가 기록을 바꾸는지, 단계별 난이도가 맞는지 본다 */
import { NpcSwim, Swimmer, SWIM_STAGES, swimLineup, POOL, DIST, HIT, NEAR } from '../src/swim-rules.ts';
import type { Side } from '../src/rules.ts';
const N = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(6.2832 * Math.random());
interface Kid { rate: number; cv: number; react?: number; breath?: number; turn?: number; touch?: number } // breath: 해낼 확률, turn과 touch: 누르는 거리(0이면 안 누름)
let acts: Record<string, number> = {};
function swim(k: Kid) {
  const s = new Swimmer(), touch = k.touch ?? .5; let next = k.react ?? .35, side: Side = 'L', turned = false, touched = false, seen = -1, will = false;
  const tap = (d: Side, t: number) => { const a = s.tap(d, t); if (a) { const id = a.what + ('how' in a ? ':' + a.how : ''); acts[id] = (acts[id] ?? 0) + 1; } };
  const both = (t: number) => { tap('L', t); tap('R', t + Math.random() * .07); next = t + .45; };
  for (let i = 1; i < 120 * 80 && s.body.fin === null; i++) {
    const t = i / 120, b = s.body, left = (b.pos >= POOL ? DIST : POOL) - b.pos;
    if (s.cue !== null && s.cue !== seen) { seen = s.cue; will = Math.random() < (k.breath ?? 1); }
    if (will && s.cue !== null && t > s.cue + .4 && next <= t) { will = false; both(t); } // 다음 젓기 대신 두 버튼을 함께
    else if (k.turn !== 0 && !turned && b.pos < POOL && left < (k.turn ?? .5) + .3 && b.state === 'swim') { turned = true; next = 99; setTimeout0.push([t + .17, () => both(t + .17)]); }
    else if (touch && !touched && b.pos > POOL && left < touch + .3 && b.state === 'swim') { touched = true; next = 99; setTimeout0.push([t + .17, () => both(t + .17)]); }
    while (setTimeout0.length && setTimeout0[0][0] <= t) setTimeout0.shift()![1]();
    while (next <= t) { tap(side, next); side = side === 'L' ? 'R' : 'L'; next += Math.max(.02, (1 / k.rate) * (1 + k.cv * N())); }
    s.step(1 / 120, t);
  }
  setTimeout0.length = 0; return s.body.fin ?? 99;
}
const setTimeout0: [number, () => void][] = [];
const mid = (k: Kid) => Array.from({ length: 200 }, () => swim(k)).sort((a, b) => a - b)[100];
const people: [string, Kid][] = [
  ['완벽', { rate: 3.1, cv: 0, react: .2 }], ['고른 3번', { rate: 3, cv: .08 }], ['보통 3번', { rate: 3, cv: .15, turn: 1.5, breath: .8 }], ['고른 2번', { rate: 2, cv: .08 }], ['처음 하는 아이', { rate: 2.5, cv: .2, react: .6, breath: .4, turn: 0, touch: 0 }],
  ['고른 3번, 숨 안 쉼', { rate: 3, cv: .08, breath: 0 }], ['고른 3번, 턴 빠름', { rate: 3, cv: .08, turn: 1.7 }], ['고른 3번, 턴 놓침', { rate: 3, cv: .08, turn: 0 }], ['고른 3번, 터치 빠름', { rate: 3, cv: .08, touch: 1.8 }], ['고른 3번, 터치 안 함', { rate: 3, cv: .08, touch: 0 }],
  ['막 7번', { rate: 7, cv: .2 }], ['막 9번', { rate: 9, cv: .2, breath: 0, turn: 0, touch: 0 }], ['막 13번', { rate: 13, cv: .2, breath: 0, turn: 0, touch: 0 }]
];
/* NPC의 기록은 미리 40번씩 뽑아 두고 섞어 쓴다 */
const fins = SWIM_STAGES.map((_, s) => swimLineup(s).map(n => Array.from({ length: 40 }, () => new NpcSwim(n, s, []).fin)));
const got: Record<string, number> = {}, bad = (s: string) => { console.log('실패:', s); process.exitCode = 1; };
for (const [n, k] of people) {
  acts = {}; const m = got[n] = mid(k), seen = Object.entries(acts).map(([a, c]) => a + ' ' + (c / 200).toFixed(1)).join(', ');
  const odds = SWIM_STAGES.map((_, s) => { let w = 0, p = 0; for (let i = 0; i < 60; i++) { const t = swim(k), r = fins[s].filter(f => f[Math.random() * 40 | 0] < t).length; if (!r) w++; if (r < 3) p++; } return `${w / .6 | 0}%/${p / .6 | 0}%`; });
  console.log(n, m.toFixed(2) + '초', '1등/3등안', odds.join('  '), '|', seen);
}
const less = (a: string, b: string) => { if (got[a] >= got[b]) bad(`${a}이(가) ${b}보다 느림`); };
for (const m of ['막 7번', '막 9번', '막 13번']) for (const s of ['고른 3번', '보통 3번']) less(s, m);
less('고른 3번', '고른 3번, 숨 안 쉼'); less('고른 3번', '고른 3번, 턴 빠름'); less('고른 3번, 턴 빠름', '고른 3번, 턴 놓침'); less('고른 3번', '고른 3번, 터치 안 함'); less('고른 3번, 터치 안 함', '고른 3번, 터치 빠름');
/* NPC는 끝까지 들어오고, 성격대로 턴한다 */
for (const s of [0, 1, 2]) for (const n of swimLineup(s)) { const r = new NpcSwim(n, s, []), S = SWIM_STAGES[s]; if (r.fin < S.lo - .5 || r.fin > S.hi + .5) bad(`${S.name} ${n.name} ${r.fin.toFixed(2)}초`); r.step(99); if (r.state !== 'done') bad(n.name + ' 못 들어옴'); }
if (HIT >= NEAR) bad('판정 거리');
/* ----- 함께하기: 늦게 전해 받은 친구의 자리 ----- */
import { FriendSwim, STATES, Swimmer as Mine, carryFin, type SwimNews } from '../src/swim-rules.ts';
for (const late of [.1, .4]) {
  const me = new Mine(), you = new FriendSwim(), mail: [number, () => void][] = []; let side: 'L' | 'R' = 'L', next = .3, sent = 0, off = 0, back = 0, was = 0, told = false;
  for (let i = 1; i < 60 * 60; i++) {
    const t = i / 60; while (next <= t) { if (me.cue !== null || (me.near !== null && me.near < .9)) { me.tap('L', next); me.tap('R', next + .01); next += .5; continue; } me.tap(side, next); side = side === 'L' ? 'R' : 'L'; next += .33; } me.step(1 / 60, t); const b = me.body;
    if (b.fin === null && t - sent >= .1) { sent = t; const n: SwimNews = { t, x: b.pos, v: b.v, s: STATES[STATES.indexOf(b.state)], tired: false }; mail.push([t + late, () => you.push(n, false)]); } if (b.fin !== null && !told) { told = true; const f = b.fin; mail.push([t + late, () => you.push({ t: f, x: 50, v: 0, s: 'done', tired: false }, true)]); }
    while (mail.length && mail[0][0] <= t) mail.shift()![1](); you.step(t); if (b.fin === null) off = Math.max(off, Math.abs(you.pos - b.pos)); back = Math.min(back, you.pos - was); was = you.pos;
  }
  const ok = off < 1.6 + late * 4 && back > -1e-9 && you.fin === me.body.fin && you.state === 'done'; console.log(ok ? '통과' : '실패', `${late}초 늦은 친구 수영`, off.toFixed(2) + 'm', you.fin?.toFixed(2)); if (!ok) process.exitCode = 1;
}
{ const n: SwimNews = { t: 6, x: 14, v: 1.8, s: 'swim', tired: false }, f = [60, 25].map(z => { const y = new FriendSwim(); y.push(n, false); for (let i = 1; i < 90 * z && y.fin === null; i++) y.step(i / z, 1 / z); return y.fin; }); const ok = f[0] === f[1] && f[0] === carryFin(n); console.log(ok ? '통과' : '실패', '끊긴 수영은 모든 기기에서 같은 기록', f[0]); if (!ok) process.exitCode = 1; }
