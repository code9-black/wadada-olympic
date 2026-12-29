/* 펜싱과 태권도 모의 경기: 보고 고르는 아이는 이기고, 마구 누르기는 못 이기는지 확인한다 */
import { Bout, FENCERS, FENCE_RIVALS, HALF, LEAP, REACH, STRETCH } from '../src/fence-rules.ts';
import { answer, FIGHTERS, Match, TKD_RIVALS, type Act, type Move } from '../src/tkd-rules.ts';
import { seeded, type Side } from '../src/rules.ts';
const H = 1 / 120, N = 200, PCT = (v: number) => (v * 100).toFixed(0).padStart(3) + '%';
let bad = 0; const want = (name: string, ok: boolean) => { if (!ok) { bad++; console.log('  실패:', name); } };
type Kid = 'good' | 'kid' | 'chase' | 'mash' | 'mashBoth' | 'idle' | 'same' | 'quick' | 'low' // quick: 머리차기를 늘 먼저 차기로, low: 얼굴막기를 모르는 아이
 | 'block' | 'wall' | 'spinner' | 'dodger'; // block: 롱페 대신 파라드, wall: 파라드만 마구 누르다 찌르기, spinner: 뒤차기만, dodger: 빠지기만 하다 뒤차기
interface Out { win: number; me: number; foe: number; sec: number }

/* ---------- 펜싱 ---------- */
function fence(st: number, how: Kid, seed: number): Out {
  const rnd = seeded(seed), ids = FENCE_RIVALS[st], b = new Bout(st, FENCERS.find(f => f.id === ids[seed % ids.length])!, [], rnd); let t = 0, next = .5, hold = 0;
  const react = how === 'good' ? .26 : .36, err = how === 'good' ? .04 : .14, log: { act: Act2; gap: number; id: number }[] = []; type Act2 = typeof b.foe.act; let id = 0, was: Act2 = 'free', did = -1, aim = REACH; const q: [number, Side][] = [];
  const both = (d = .03) => { q.push([t, 'L'], [t + d * rnd() * 2, 'R']); }, tap = (s: Side) => q.push([t, s]);
  for (; t < 200; t += H) {
    if (hold > 0) { hold -= H; if (hold <= 0) { b.reset(); log.length = 0; q.length = 0; } continue; }
    if (b.foe.act !== was) { was = b.foe.act; id++; } log.push({ act: b.foe.act, gap: b.gap, id }); const see = log[Math.max(0, log.length - 1 - Math.round((react + (rnd() - .5) * .04) / H))];
    const mine = b.me.act === 'free' || b.me.act === 'step';
    if (how === 'mash') { if (t > next) { next = t + .09 + rnd() * .08; const z = rnd(); if (z < .34) tap('L'); else if (z < .67) tap('R'); else both(); } }
    else if (how === 'mashBoth') { if (t > next) { next = t + .16; both(); } }
    else if (how === 'chase') { if (t > next && mine) { next = t + .2; if (log[Math.max(0, log.length - 18)].gap > REACH) tap('R'); else both(); } }
    else if (how === 'wall') { if (t > next) { next = t + .3; if (b.me.rip > 0 || see.act === 'open') { b.lunge(); } else b.parade(); } }
    else if (how !== 'idle' && how !== 'same' && mine && t > next) {
      if ((see.act === 'lunge' || see.act === 'feint') && see.id !== did) { did = see.id; if (how === 'block') { if (rnd() > err) b.parade(); } else if (rnd() > err && b.gap < REACH + LEAP + .12) { tap('L'); if (b.gap < REACH) q.push([t + .16, 'L']); } next = t + .12; }
      else if (see.act === 'open' && see.id !== did && rnd() > err) { if (b.gap - STRETCH <= REACH + .02 + (rnd() - .5) * err) { did = see.id; both(); next = t + .3; } else { tap('R'); next = t + .17; } }
      else if (see.act !== 'lunge') { if (b.gap <= aim && see.act !== 'lunge' && see.act !== 'parry') { both(); aim = REACH - .02 + (rnd() - .6) * err * 1.2; next = t + .25; } else { next = t + .26 + rnd() * .3; if (b.gap > 1.62) tap('R'); else if (rnd() < .3) tap('R'); else if (b.gap < 1.4) tap('L'); } }
    }
    q.sort((x, y) => x[0] - y[0]); while (q.length && q[0][0] <= t) { const s = q.shift()![1]; b.press(s); b.release(s); }
    b.step(H); const pt = b.events.some(e => e === 'hit' || e === 'foeHit'); b.events = []; const w = pt || b.time <= 0 ? b.winner() : 0; if (w) return { win: w > 0 ? 1 : 0, me: b.score[0], foe: b.score[1], sec: t }; if (pt) hold = 1.6;
    if (b.me.x < -HALF - 1e-6 || b.foe.x > HALF + 1e-6 || b.gap < .5) throw Error('피스트 밖');
  }
  throw Error('끝나지 않음');
}
/* ---------- 태권도 ---------- */
function tkd(st: number, how: Kid, seed: number): Out {
  const rnd = seeded(seed), ids = TKD_RIVALS[st], m = new Match(st, FIGHTERS.find(f => f.id === ids[seed % ids.length])!, [], rnd); let t = 0, next = .5, id = 0, was: Act = 'free', did = -1, shown = 0; const log: { act: Act; id: number }[] = [], q: [number, Move][] = [];
  const react = how === 'good' ? .4 : .55, err = how === 'good' ? .08 : .22, go = (k: Move) => { q.push([k === 'back' ? Math.max(t, t + m.foe.end - m.foe.t - .23 + (rnd() - .5) * (how === 'good' ? .16 : .3)) : t + rnd() * .05, k]); };
  for (; t < 120; t += H) {
    if (m.foe.act !== was || m.foe.t < shown) { was = m.foe.act; id++; } shown = m.foe.t; log.push({ act: m.foe.act, id }); const see = log[Math.max(0, log.length - 1 - Math.round((react + (rnd() - .5) * .08) / H))];
    if (how === 'mash') { if (t > next) { next = t + .1 + rnd() * .1; go((['guard', 'high', 'body', 'head', 'spin', 'back'] as Move[])[rnd() * (st ? 6 : 4) | 0]); } } else if (how === 'mashBoth') { if (t > next) { next = t + .2; go('head'); } } else if (how === 'same') { if (t > next) { next = t + .2; go('body'); } } else if (how === 'chase') { if (t > next) { next = t + .3; go(rnd() < .5 ? 'guard' : 'high'); } } else if (how === 'spinner') { if (t > next) { next = t + .3; go('spin'); } } else if (how === 'dodger') { if (t > next) { next = t + .25; q.push([t, see.act === 'off' ? 'spin' : 'back']); } }
    else if (how !== 'idle' && see.id !== did && see.act !== 'free' && see.act !== 'hurt') { did = see.id; const all: Move[] = ['guard', 'high', 'body', 'head']; go(rnd() < err ? all[rnd() * 3 | 0] : see.act === 'off' ? how === 'good' ? st < 2 ? 'head' : 'body' : 'body' : how === 'quick' && see.act === 'head' ? 'body' : how === 'low' && see.act === 'head' ? 'guard' : answer(see.act)); }
    q.sort((x, y) => x[0] - y[0]); while (q.length && q[0][0] <= t) m.use(q.shift()![1]); m.step(H); m.events = []; const w = m.winner(); if (w) return { win: w > 0 ? 1 : 0, me: m.score[0], foe: m.score[1], sec: t };
  }
  return { win: 0, me: m.score[0], foe: m.score[1], sec: t };
}
for (const [name, play, kinds] of [['펜싱', fence, ['good', 'kid', 'block', 'wall', 'chase', 'mash', 'mashBoth', 'idle']], ['태권도', tkd, ['good', 'kid', 'quick', 'low', 'chase', 'same', 'mash', 'mashBoth', 'spinner', 'dodger', 'idle']]] as [string, typeof fence, Kid[]][]) {
  console.log(name + ' 승률 (1단계에서 5단계까지), 평균 점수, 시간');
  for (const how of kinds) {
    const r = [0, 1, 2, 3, 4].map(st => { const a = Array.from({ length: N }, (_, i) => play(st, how, i * 7 + 3)), s = (f: (o: Out) => number) => a.reduce((p, o) => p + f(o), 0) / N; return { win: s(o => o.win), me: s(o => o.me), foe: s(o => o.foe), sec: s(o => o.sec) }; });
    console.log(' ', how.padEnd(9), r.map(o => `${PCT(o.win)} ${o.me.toFixed(1)}:${o.foe.toFixed(1)} ${o.sec.toFixed(0)}초`).join('  /  '));
    if (how === 'good') want(name + ' 잘하는 아이', r[0].win > .9 && r[1].win > .7 && r[2].win > .4 && r[3].win < r[2].win && r[3].win > .12 && r[4].win < r[3].win && r[4].win > .04); if (how === 'kid') want(name + ' 보통 아이', r[0].win > .7 && r[1].win > .35 && r[2].win > .08 && r[2].win < .65);
    if (how === 'mash' || how === 'mashBoth' || how === 'same' || how === 'spinner' || how === 'dodger' || how === 'wall') want(name + ' 마구 누르기 ' + how, r[0].win < .22 && r[1].win < .12 && r[2].win < .08 && r[3].win < .08 && r[4].win < .08); if (how === 'low') want(name + ' 얼굴막기가 쓸모 있음', r[1].win < .5 && r[2].win < .15); if (how === 'idle') want(name + ' 가만히 있기', r.every(o => o.win < .01));
  }
}
if (bad) process.exit(1); console.log('통과');
