/* 함께 달리기의 규칙: 조 나누기, 같은 씨앗의 NPC, 늦은 소식 잇기, 끊긴 자리 이어 달리기 */
import { FriendRunner, LocalRunner, TAKE, lineup, makeTracks, planNpc, seeded, takeover, takeoverFin, type Side } from '../src/rules.ts';
const check = (name: string, ok: boolean, more = '') => { console.log(ok ? '통과' : '실패', name, more); if (!ok) process.exitCode = 1; };

for (const n of [1, 6, 8, 9, 20, 32]) {
  const ids = Array.from({ length: n }, (_, i) => 'k' + i), t = makeTracks(ids), sizes = t.map(k => k.filter(Boolean).length);
  check(`${n}명 조 나누기`, t.every(k => k.length === 8) && t.flat().filter(Boolean).sort().join() === [...ids].sort().join() && Math.max(...sizes) - Math.min(...sizes) <= 1, sizes.join('+'));
}
const npcs = (seed: number) => { const r = seeded(seed); return JSON.stringify(lineup(1).map(n => planNpc(n, 1, [], r).s)); };
check('씨앗이 같으면 NPC도 같다', npcs(77) === npcs(77) && npcs(77) !== npcs(78));

/* 실제로 달린 선수와 늦게 전해 받은 화면의 차이 */
for (const late of [.08, .15, .4]) {
  const me = new LocalRunner(), you = new FriendRunner(), mail: [number, () => void][] = []; let side: Side = 'L', next = .3, sent = 0, off = 0, back = 0, was = 0, told = false;
  for (let i = 1; i < 2400; i++) {
    const t = i / 120; while (next <= t) { me.tap(side, next); side = side === 'L' ? 'R' : 'L'; next += .23; } me.step(1 / 120, t);
    if (me.fin === null && t - sent >= .1) { sent = t; const s = { t, x: me.pos, v: me.v }; mail.push([t + late, () => you.push(s, false)]); }
    if (me.fin !== null && !told) { told = true; const s = { t: me.fin, x: 100, v: me.finV }; mail.push([t + late, () => you.push(s, true)]); }
    while (mail.length && mail[0][0] <= t) mail.shift()![1](); you.step(1 / 120, t);
    if (me.fin === null) off = Math.max(off, Math.abs(you.pos - me.pos)); back = Math.min(back, you.pos - was); was = you.pos;
  }
  check(`${late}초 늦어도 비슷한 자리`, off < 1.5 + late * 4 && back >= -1e-9 && you.fin === me.fin, `가장 큰 차이 ${off.toFixed(2)}m, 기록 ${you.fin?.toFixed(2)}`);
}
/* 끊긴 자리 */
const s = { t: 4, x: 30, v: 9 }, fins = [60, 30].map(fps => { const r = new FriendRunner(); r.push(s, false); for (let i = 1; r.fin === null && i < 9000; i++) r.step(1 / fps, i / fps); return r; });
check('끊긴 자리는 모든 기기에서 같은 기록', fins[0].fin === fins[1].fin && fins[0].fin === takeoverFin(s) && fins[0].auto, fins[0].fin!.toFixed(2) + '초');
check('이어받을 때 순간이동이 없다', Math.abs(takeover(s, s.t + TAKE).x - (s.x + s.v * .8)) < .01);
const r = new FriendRunner(); r.push(s, false); for (let i = 1; i < 2400; i++) r.step(1 / 120, i / 120); r.push({ t: 19.5, x: 90, v: 8 }, false); r.step(1 / 120, 20);
check('돌아온 친구는 다시 직접 달린다', !r.auto && r.fin === null && r.pos < 100);
