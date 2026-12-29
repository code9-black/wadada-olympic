/* ---------- 친구와 1대1: 소식이 늦거나 뒤섞여도 두 기기의 경기가 똑같고, 자리가 달라도 공평한지 ---------- */
import { FAR, FriendBout } from '../src/fence-rules.ts';
import { FriendMatch } from '../src/tkd-rules.ts';
import { Duet, Inbox, PART, writePart, type Sim } from '../src/versus.ts';
import { seeded } from '../src/rules.ts';
const PCT = (v: number) => (v * 100).toFixed(0).padStart(3) + '%';
let bad = 0; const want = (name: string, ok: boolean) => { if (!ok) { bad++; console.log('  실패:', name); } };
type Brain<S> = (s: S, me: 0 | 1, t: number, rnd: () => number, mem: { next: number; seen: S[]; did: number }) => number[] | null; // 누를 버튼들
interface Fr { tick: number; score: [number, number]; phase: string; won: 0 | 1 | null }
function pair<S extends Sim<S> & Fr>(make: () => S, brains: [Brain<S>, Brain<S>], seed: number, lag: number, jitter: number) {
  const rnd = seeded(seed), D = [new Duet(make(), 0), new Duet(make(), 1)], inbox = [new Inbox(), new Inbox()], mail: { to: number; at: number; i: number; body: string[] }[] = [], sent = [0, 0], part = [0, 0], beat = [0, 0], mem = [0, 1].map(() => ({ next: .3, seen: [] as S[], did: -1 })), ups: { p: number; at: number; c: number }[] = []; let last = [0, 0];
  const send = (p: 0 | 1, now: number) => { sent[p] = Math.max(sent[p], now); beat[p] = now; const l = D[p].logs[p], e = Math.floor(l.length / PART); for (; part[p] <= e; part[p]++) { last[p] = Math.max(last[p], now + lag + rnd() * jitter); mail.push({ to: 1 - p, at: last[p], i: part[p], body: writePart(l, part[p], sent[p]).split(',') }); } part[p] = e; };
  const push = (p: 0 | 1, c: number, now: number) => { const l = D[p].logs[p]; l.push({ k: Math.max(sent[p], D[p].sure.tick, l[l.length - 1]?.k ?? 0, now), c }); send(p, now); };
  let tick = 0; for (; tick < 60 * 130 && (D[0].sure.phase !== 'over' || D[1].sure.phase !== 'over'); tick++) for (const p of [0, 1] as const) {
    const now = Math.max(0, tick - (p ? 3 : 0)); // 두 기기의 시계도 조금 다르다
    for (let i = mail.length - 1; i >= 0; i--) if (mail[i].to === p && mail[i].at <= now) inbox[p].put(mail[i].i, mail[i].body); for (let i = mail.length - 1; i >= 0; i--) if (mail[i].to === p && mail[i].at <= now) mail.splice(i, 1);
    D[p].heard = Math.max(D[p].heard, inbox[p].pour(D[p].logs[1 - p])); D[p].run(now); const g = D[p].guess; mem[p].seen.push(g); if (mem[p].seen.length > 60) mem[p].seen.shift();
    for (let i = ups.length - 1; i >= 0; i--) if (ups[i].p === p && ups[i].at <= now) push(p, ups.splice(i, 1)[0].c, now); const keys = brains[p](g, p, now / 60, rnd, mem[p]); if (keys) for (const c of keys) { push(p, c, now); if (g instanceof FriendBout && c < 2) ups.push({ p, at: now + 4, c: c + 2 }); } if (now - beat[p] >= 6) send(p, now);
  }
  const [a, b] = D.map(d => d.sure); if (a.phase !== 'over' || b.phase !== 'over') throw Error('1대1이 끝나지 않음 ' + JSON.stringify([a, b].map(x => ({ ...x, told: 0 }))) + tick + ' ' + D.map(d => d.heard + '/' + d.logs.map(l => l.length)).join(' ')); if (a.score.join() !== b.score.join() || a.won !== b.won || a.tick < 0) throw Error(`두 기기의 결과가 다름 ${a.score} ${b.score}`); return { ...a, sec: tick / 60, logs: D[0].logs } as S & { sec: number };
}
const ago = <S>(m: { seen: S[] }, sec: number) => m.seen[Math.max(0, m.seen.length - 1 - Math.round(sec * 60))];
const fkid: Brain<FriendBout> = (g, p, t, rnd, m) => { if (t < m.next || g.phase !== 'play') return null; const s = ago(m, .36), me = g.f[p], y = s.f[1 - p]; if (me.act !== 'free') return null; if (y.act === 'lunge' && s.gap < FAR + .15) { m.next = t + .17; return rnd() < .85 ? [0] : null; } if (y.act === 'open') { m.next = t + .2; return s.gap < FAR ? [0, 1] : [1]; } m.next = t + .25 + rnd() * .3; return s.gap < FAR && rnd() < .35 ? [0, 1] : s.gap > 1.65 ? [1] : rnd() < .5 ? [1] : [0]; };
/* 기다렸다가 피하고 되찌르는 아이 */
const fwait: Brain<FriendBout> = (g, p, t, rnd, m) => { if (t < m.next || g.phase !== 'play') return null; const s = ago(m, .36), me = g.f[p], y = s.f[1 - p]; if (me.act !== 'free') return null; if (y.act === 'lunge' && s.gap < FAR + .15) { m.next = t + .17; return rnd() < .85 ? [0] : null; } if (y.act === 'open') { m.next = t + .2; return s.gap < FAR ? [0, 1] : [1]; } m.next = t + .25 + rnd() * .3; return s.gap < FAR && rnd() < .08 ? [0, 1] : s.gap > 1.9 ? [1] : rnd() < .5 ? [1] : [0]; };
/* 파라드로 막고 리포스트하는 아이, 파라드만 마구 누르는 아이 */
const fblock: Brain<FriendBout> = (g, p, t, rnd, m) => { if (t < m.next || g.phase !== 'play') return null; const s = ago(m, .36), me = g.f[p], y = s.f[1 - p]; if (me.act !== 'free') return null; if (me.rip > 0) return [0, 1]; if (y.act === 'lunge' && s.gap < FAR + .15) { if (y.tell - y.t > .55) return null; m.next = t + .3; return rnd() < .85 ? [2, 2] : null; } return fkid(g, p, t, rnd, m); };
const fwall: Brain<FriendBout> = (g, p, t, _r, m) => { if (t < m.next) return null; m.next = t + .25; return g.f[p].rip > 0 ? [0, 1] : [2, 2]; };
const fmash: Brain<FriendBout> = (_g, _p, t, rnd, m) => { if (t < m.next) return null; m.next = t + .1 + rnd() * .1; const z = rnd(); return z < .33 ? [0] : z < .66 ? [1] : [0, 1]; };
const tkid: Brain<FriendMatch> = (g, p, t, rnd, m) => { if (t < m.next || g.f[p].act !== 'free') return null; const y = ago(m, .4).f[1 - p]; m.next = t + .12; if (ago(m, .3).f[1 - p].act === 'off') return [1]; if (y.act === 'body') return g.f[1 - p].act !== 'off' && rnd() < .85 ? [0] : null; if (y.act === 'head') return rnd() < .85 ? rnd() < .6 ? [0, 0] : [1] : null; if (y.act === 'spin') return y.end - y.t - .4 < .3 ? rnd() < .8 ? [2] : null : null; if (y.act === 'off' && y.end - y.t > 1.75 && rnd() < .6) return [3]; if (y.act === 'off' || y.act === 'high') return rnd() < .85 ? [1] : null; if (y.act === 'guard') return rnd() < .7 ? [0, 1] : null; if (rnd() < .12) return [[0], [1], [0, 1], [3]][rnd() * 4 | 0]; return null; };
const tmash: Brain<FriendMatch> = (_g, _p, t, rnd, m) => { if (t < m.next) return null; m.next = t + .12 + rnd() * .1; return [[0], [1], [0, 1], [0, 0], [2], [3]][rnd() * 6 | 0]; };
const tbody: Brain<FriendMatch> = (_g, _p, t, _r, m) => { if (t < m.next) return null; m.next = t + .2; return [1]; };
const idle = () => null;
function table<S extends Sim<S> & Fr>(name: string, make: () => S, list: [string, Brain<S>, Brain<S>, (a: number, b: number, tie: number) => boolean][]) {
  console.log(name + ' 친구 대결: 왼쪽 승 / 오른쪽 승 / 비김, 평균 점수, 시간');
  for (const [k, a, b, ok] of list) { const M = 40, r = Array.from({ length: M }, (_, i) => pair(make, [a, b], i * 13 + 5, 2 + i % 12, i % 30)), w = [0, 1, null].map(v => r.filter(x => x.won === v).length / M); console.log(' ', k.padEnd(10), w.map(PCT).join(' '), `${(r.reduce((s, x) => s + x.score[0], 0) / M).toFixed(1)}:${(r.reduce((s, x) => s + x.score[1], 0) / M).toFixed(1)}`, `${(r.reduce((s, x) => s + x.sec, 0) / M).toFixed(0)}초, 가장 긴 판 ${Math.max(...r.map(x => x.sec)).toFixed(0)}초`); want(`${name} 친구 대결 ${k}`, ok(w[0], w[1], w[2])); }
}
const fair = (a: number, b: number, tie: number) => Math.abs(a - b) < .4 && tie < .2;
const only = process.argv[2]; if (only !== 'tkd' && only !== 'none') table('펜싱', () => new FriendBout(), [['보통:보통', fkid, fkid, fair], ['보통:마구', fkid, fmash, (a, b) => a > b * .8], ['침착:마구', fwait, fmash, (a, b) => a > b * 2], ['막기:보통', fblock, fkid, (a, b) => a > .3 && b < .7], ['보통:막기만', fkid, fwall, (a, b) => a > b * 1.5], ['마구:마구', fmash, fmash, fair], ['보통:가만히', fkid, idle, a => a > .95], ['가만히둘', idle, idle, (_a, _b, t) => t === 1]]);
if (only !== 'fence' && only !== 'none') table('태권도', () => new FriendMatch(), [['보통:보통', tkid, tkid, fair], ['보통:마구', tkid, tmash, (a, b) => a > b * 2], ['보통:몸통만', tkid, tbody, (a, b) => a > b * 2], ['보통:뒤차기만', tkid, (_g, _p, t, _r, m) => t < m.next ? null : (m.next = t + .2, [3]), (a, b) => a > b * 2], ['마구:마구', tmash, tmash, fair], ['보통:가만히', tkid, idle, a => a > .95], ['가만히둘', idle, idle, (_a, _b, t) => t === 1]]);
/* 예전 판을 켜 둔 친구와는 예전 규칙으로 겨룬다. 예전 판에서 나온 점수와 똑같아야 한다. 이 숫자가 바뀌면 두 기기가 어긋난다 */
function old(make: () => Sim<never> & Fr & { rules?: number }, rules: number, keys: number[][]) { let sum = 7; for (let i = 0; i < 60; i++) { const rnd = seeded(i + 1), m = make(); m.rules = rules; for (let t = 0; t < 4000 && m.phase !== 'over'; t++) { for (const p of [0, 1] as const) if (rnd() < .05) for (const c of keys[rnd() * keys.length | 0]) m.input(p, c); m.step(); } for (const v of [...m.score, m.tick]) sum = (sum * 31 + v) % 1000003; } return sum; }
const OLD = [['펜싱 2판', old(() => new FriendBout() as never, 2, [[0], [1], [2], [3], [1, 0, 2, 3], [0, 1]]), 690782], ['태권도 2판', old(() => new FriendMatch() as never, 2, [[0], [1], [1, 0], [0, 0]]), 141903], ['태권도 1판', old(() => new FriendMatch() as never, 1, [[0], [1], [1, 0]]), 848829]] as [string, number, number][];
for (const [k, now, then] of OLD) { console.log(k, now); want('예전 판과 같은 계산 ' + k, now === then); }
if (bad) process.exit(1); console.log('통과');
