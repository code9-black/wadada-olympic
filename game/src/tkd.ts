/* 태권도: 소개 → 차렷, 경례 → 상대의 준비 동작을 보고 고르기(몸통막기, 얼굴막기, 몸통차기, 머리차기) → 경례 → 시상식 */
import { clamp, type Side } from './rules.ts';
import { answer, blocks, FIGHTERS, FriendMatch, kicks, Match, POINT, TKD_RIVALS, TKD_STAGES, type Event, type Fighter, type Kick, type Move } from './tkd-rules.ts';
import { INK, type Face, type Pose } from './athlete.ts';
import { myLook, rec } from './save.ts';
import { sfx, roar } from './sound.ts';
import { athlete, g, view, text, width, box, SUN, TRACK, BLUE } from './screen.ts';
import { scoreOrder, buzz, calm, type Area, type Game, type Moves, type Sport } from './play.ts';
import { CORAL, Drill, Duel, SOFT, lin, meetAt, scene, type Tech } from './duel.ts';
import type { Party } from './party.ts';
import { Link } from './link.ts';

const { max, min, abs, sin, floor, PI } = Math;
const TEAL = '#1fb5a5', NAME: Record<Move, string> = { guard: '몸통막기', high: '얼굴막기', body: '몸통 돌려차기', head: '머리 돌려차기', spin: '뒤차기', back: '뒤로 빠지기' }, COL: Record<Move, string> = { guard: BLUE, high: '#7a5cf0', body: '#ff9a3d', head: '#d94fb0', spin: '#e0453a', back: '#1fb5a5' };
const HOW: Tech[] = [
  { id: 'high', name: '얼굴막기', cell: [0, 0], key: 'R', col: '#7a5cf0', dark: '#5a3fc8' }, { id: 'back', name: '뒤로 빠지기', cell: [1, 0], key: 'G', col: '#1fa596', dark: '#157f73' }, { id: 'head', name: '머리 돌려차기', cell: [2, 0], key: 'U', col: '#e868bf', dark: '#c0459a' },
  { id: 'guard', name: '몸통막기', cell: [0, 1], key: 'F', col: BLUE, dark: '#2f62d0' }, { id: 'spin', name: '뒤차기', easy: '4점', cell: [1, 1], key: 'H', col: '#ef5a49', dark: '#c23b2c' }, { id: 'body', name: '몸통 돌려차기', cell: [2, 1], key: 'J', col: SUN, dark: '#e89f1c', ink: INK }
], CODE: Record<string, Move> = { KeyR: 'high', KeyU: 'head', KeyG: 'back', KeyH: 'spin' };
type Phase = 'intro' | 'bow' | 'play' | 'bye' | 'end' | 'result';
const FRAMES: [Pose, number, Face][] = [...Array.from({ length: 16 }, (_, n): [Pose, number, Face] => ['spar', scene(n), 'go']), ['spar', scene(10), 'ouch'], ...Array.from({ length: 8 }, (_, k): [Pose, number, Face] => ['cheer', k * PI / 4 + .01, 'joy'])];

/** 친구와의 경기를 혼자 하는 경기(Match)와 같은 모양으로 보여 준다 */
class FriendView {
  me: Fighter; foe: Fighter; score: [number, number] = [0, 0]; time = 45; last = false; events: Event[] = []; near = 0; chain = 0; readonly link: Link<FriendMatch>; private was = ['free', 'free'];
  constructor(party: Party) { this.link = new Link(party, new FriendMatch()); [this.me, this.foe] = this.link.duet.guess.f; }
  press(s: Side, late = 0) { this.link.push(s, false, late); }
  /** 기술을 두 기기가 주고받는 버튼 신호로 바꾼다(FriendMatch.input 참고). 친구가 예전 판이라 못 쓰면 false */
  use(m: Move, late = 0) {
    const l = this.link, v = l.duet.sure.rules; if (m === 'back' || m === 'spin') { if (v < 3) return false; l.push(m === 'back' ? 'L' : 'R', true, late); }
    else if (m === 'high') { if (v < 2) return false; if (v > 2 || !blocks(this.me.act)) l.push('L', false, late); if (v > 2 || this.me.act !== 'high') l.push('L', false, late); }
    else if (m === 'head') { l.push('R', false, late); l.push('L', false, late); } else l.push(m === 'guard' ? 'L' : 'R', false, late); return true;
  }
  winner() { const { phase, won } = this.link.duet.sure; return phase !== 'over' ? 0 : won === null ? 2 : won === this.link.duet.seat ? 1 : -1; }
  update(dt: number) {
    this.link.update(); const { sure, guess, seat } = this.link.duet; this.me = guess.f[seat]; this.foe = guess.f[1 - seat]; this.score = [sure.score[seat], sure.score[1 - seat]]; this.time = guess.time; this.last = sure.last;
    for (const e of sure.told.slice(-2)) { const mine = e.who === seat, big = e.kick === 'head', spin = e.kick === 'spin'; if (e.what === 'hit') this.chain = mine ? this.chain + 1 : 0; this.events.push(e.what === 'clash' ? 'clash' : e.what === 'block' ? mine ? big ? 'foeBlockHigh' : 'foeBlock' : big ? 'blockHigh' : 'block' : e.what === 'evade' ? mine ? 'foeEvade' : 'evade' : e.what === 'slip' ? mine ? 'slip' : 'foeWhiff' : mine ? spin ? 'hitSpin' : big ? 'hitHead' : 'hitBody' : spin ? 'foeHitSpin' : big ? 'foeHitHead' : 'foeHitBody'); } sure.told = [];
    [this.me, this.foe].forEach((f, i) => { if (f.act !== this.was[i] && (blocks(f.act) || kicks(f.act) || f.act === 'back')) this.events.push(i ? 'foeGuard' : blocks(f.act) ? blocks(this.was[i]) ? 'swap' : 'guard' : f.act === 'back' ? 'back' : 'kick'); this.was[i] = f.act; });
    this.near += ((this.me.act === 'free' && this.foe.act === 'free' ? 0 : 1) - this.near) * min(1, dt * 11);
  }
}
/* 연습: 배울 기술, 상대가 되풀이할 동작, 성공으로 치는 일 */
const LESSON: { m: Move; foe: Move | 'off'; ok: Event; level: string; what: string; say: string; miss: string }[] = [
  { m: 'guard', foe: 'body', ok: 'block', level: '쉬움', what: '몸통 돌려차기를 막아요', say: '몸통 돌려차기가 와요! 몸통막기!', miss: '상대가 발을 들면 몸통막기!' },
  { m: 'body', foe: 'high', ok: 'hitBody', level: '쉬움', what: '얼굴을 막은 상대에게 차요', say: '얼굴을 막았어요! 몸통 돌려차기!', miss: '상대가 팔을 올리면 바로 차요.' },
  { m: 'high', foe: 'head', ok: 'blockHigh', level: '보통', what: '머리 돌려차기를 막아요', say: '머리 돌려차기가 와요! 얼굴막기!', miss: '상대가 몸을 젖히면 얼굴막기!' },
  { m: 'head', foe: 'guard', ok: 'hitHead', level: '보통', what: '몸통을 막은 상대에게 차요', say: '몸통을 막았어요! 머리 돌려차기!', miss: '조금 느린 기술이에요. 보자마자 차요.' },
  { m: 'spin', foe: 'off', ok: 'hitSpin', level: '어려움', what: '상대가 크게 휘청일 때 차요', say: '크게 휘청! 뒤차기!', miss: '느린 기술이에요. 휘청이자마자 차요.' },
  { m: 'back', foe: 'spin', ok: 'evade', level: '어려움', what: '닿기 직전에 빠져서 피해요', say: '지금! 뒤로 빠지기!', miss: '너무 일찍 빠지면 맞아요. 버튼이 빛날 때 눌러요.' }
];
function tkd(leave: () => void, again: () => void, party?: Party, lesson?: { k: number; play: () => void }): Game {
  const L = lesson && LESSON[lesson.k], drill = L && new Drill('tkd', lesson.k, NAME[L.m], L.what, lesson.play);
  const pal = party?.seats[1 - party.me] ?? null, duo = party && pal ? new FriendView(party) : null;
  const R = rec('tkd'), st = duo || drill ? 1 : party?.st ?? R.stage, S = TKD_STAGES[st], ids = TKD_RIVALS[st], who = ids[Math.random() * ids.length | 0], rival = FIGHTERS.find(f => f.id === who)!, m = duo ?? new Match(st, rival, party ? [] : R.recent), solo = m as Match, d = new Duel('tkd', pal ? { name: pal.name, look: pal.look, line: '누가 이길까?' } : rival, '보고 골라라!', 2.5, FRAMES, ['#3d7dff', '#ff4b3a']);
  if (drill && L) solo.drill = { m: L.foe, rate: drill.coach.rate };
  let was = 'free', won: boolean | null = null, why = '', phase: Phase = drill ? 'play' : 'intro', pt = 0, tip = '', gold = false, beat = 0, lean = [0, 0], slow = 0, tipAt = 0, wide = false; const more = !!duo || S.spin > 0 && (!L || L.m === 'spin' || L.m === 'back'), list = more ? HOW : HOW.filter(t => t.cell[0] !== 1), learn = !party && !drill && (R.recent.length < 2 || (st === 1 && !R.badges.includes(1))); const fresh: [number, number] = [-9, -9], down = { L: false, R: false }, hold: [number, number][] = [[-1, 0], [-1, 0]], floats: { s: string; x: number; y: number; at: number; c: string }[] = [];

  function press(s: Side, late: number, by: 'touch' | 'key') { d.touch(s, by); down[s] = true; if (phase === 'intro' && learn && pt > .5) pt = max(pt, 9); if (phase !== 'play') return; if (m.me.act === 'off') { tip = '휘청! 잠깐 기다려요'; tipAt = d.clock; } m.press(s, abs(late) < .3 ? late : 0); }
  function release(s: Side) { down[s] = false; }
  /** 왼쪽, 오른쪽 말고 다른 기술 버튼과 키 */
  function tech(code: string, late: number, again: boolean, by: 'touch' | 'key' = 'key') {
    const k = CODE[code]; if (!k) return false; if (again) return true; if (phase !== 'play') { press('L', late, by); release('L'); return true; } if (!list.some(t => t.id === k)) return true;
    d.hit(k, by); if (m.me.act === 'off') note('휘청! 잠깐 기다려요'); const l = abs(late) < .3 ? late : 0; if (duo) { if (!duo.use(k, l)) note('친구 화면이 예전 판이라 못 써요'); } else solo.use(k, clamp(-l, 0, .1)); return true;
  }
  const spot = (x: number, y: number) => { const t = phase === 'play' ? d.spot(x, y, list) : null; return t && 'Key' + t.key; };
  const report = (fin: boolean, cut = false) => party?.tell(m.score[0], max(0, party.t), fin, m.score[1], ...(cut ? [1] : [])); report(false);
  const gap = () => 1.5 - m.near * .82, X = (i: number) => view.W / 2 + (i ? 1 : -1) * gap() / 2 * d.h, note = (s: string) => { tip = s; tipAt = d.clock; };
  function score(mine: boolean, k: Kick) {
    if (drill) m.chain = 0;
    const i = mine ? 0 : 1, high = k === 'head', big = k !== 'body', x = X(1 - i), y = d.base - d.h * (high ? .74 : .46); hold[i] = [k === 'spin' ? 15 : high ? 8 : 5, d.clock + .24]; fresh[i] = d.clock; d.thump(big); sfx.pop(big); d.burst(x, y, big ? 26 : 16, mine ? [SUN, '#fff', '#6ea0ff'] : ['#fff', '#ff9d92'], big ? 1.2 : .9); floats.push({ s: '+' + POINT[k], x, y: y - d.h * .1, at: d.clock, c: mine ? BLUE : CORAL });
    if (drill) { roar(.5); return; } if (mine) { d.shout(m.chain >= 3 ? `${m.chain}번 연속!` : `${NAME[k]} ${POINT[k]}점!`, COL[k], .8, -1); sfx.cheer(big || m.chain >= 3 ? 1 : 0); roar(.75); } else { d.shout(`${POINT[k]}점 내줬어요`, SOFT, .7, 1); roar(.45); } if (m.last) slow = .7; report(false);
  }
  /** 연습의 판정: 배우는 기술이 통하면 성공, 상대의 차례가 그냥 지나가거나 다른 일이 생기면 다시 */
  function judge(e: Event) {
    if (!drill || !L) return; if (e === 'foeBody' || e === 'foeHead' || e === 'foeSpin' || e === 'foeGuard') { drill.turn(); return; } if (e === L.ok) { drill.tell(d, true); return; }
    if (['hitBody', 'hitHead', 'hitSpin', 'block', 'blockHigh', 'evade'].includes(e)) drill.tell(d, false, `잘했어요! 이번에는 ${NAME[L.m]}로 해 봐요.`); else if (['foeHitBody', 'foeHitHead', 'foeHitSpin', 'foeBlock', 'foeBlockHigh', 'clash', 'whiff', 'slip'].includes(e)) drill.tell(d, false, L.miss);
  }
  function hear() {
    const list = m.events; m.events = []; if (drill) list.forEach(judge);
    for (const e of list) { if (e === 'blockHigh') wide = true; else if (e === 'block' || e === 'foeWhiff') wide = false; switch (e) {
      case 'guard': case 'swap': sfx.tick(true); break; case 'back': sfx.whoosh(.2); break; case 'foeSpin': sfx.whoosh(.25); break; case 'kick': sfx.swish(); buzz(10); break; case 'foeBody': case 'foeHead': case 'foeGuard': case 'feint': sfx.step(false); break;
      case 'hitBody': score(true, 'body'); note('빠른 몸통 돌려차기!'); break; case 'hitHead': score(true, 'head'); note('높은 머리 돌려차기!'); break;
      case 'foeHitBody': score(false, 'body'); note('몸통 돌려차기는 몸통막기로!'); break; case 'foeHitHead': score(false, 'head'); note('머리 돌려차기는 얼굴막기로!'); break;
      case 'block': hold[1] = [5, d.clock + .2]; hold[0] = [2, d.clock + .15]; sfx.block(); sfx.ding(9); d.thump(false); d.shout('몸통막기!', BLUE, .7, -1); d.burst(X(0) + d.h * .2, d.base - d.h * .5, 10, ['#fff', '#8fb6ff'], .7); note('막은 다음 받아차기!'); break;
      case 'hitSpin': score(true, 'spin'); note('뒤차기 4점!'); break; case 'foeHitSpin': score(false, 'spin'); note('뒤차기는 닿기 직전에 뒤로 빠지기!'); break;
      case 'evade': hold[1] = [m.foe.end > 1.2 ? 15 : 5, d.clock + .2]; wide = m.foe.end > 1.2; sfx.whoosh(.4); sfx.ding(12); d.shout('피했다!', COL.back, .8, -1); roar(.6); note(wide ? '크게 휘청! 뒤차기 4점!' : '빈틈이다! 받아차기!'); break;
      case 'foeEvade': hold[0] = [5, d.clock + .16]; sfx.whoosh(.4); d.shout('헛발질!', SOFT, .6, -1); note('친구가 뒤로 빠졌어요'); break;
      case 'blockHigh': hold[1] = [8, d.clock + .2]; hold[0] = [13, d.clock + .15]; sfx.block(); sfx.ding(12); d.thump(true); d.shout('얼굴막기!', COL.high, .8, -1); d.burst(X(0) + d.h * .2, d.base - d.h * .82, 14, ['#fff', '#c3b2ff', SUN], .8); note('크게 휘청! 3점 받아차기!'); break;
      case 'foeBlockHigh': hold[0] = [8, d.clock + .2]; sfx.block(); d.thump(false); d.shout('막혔다!', SOFT, .65, -1); note('얼굴막기에는 몸통 돌려차기!'); break;
      case 'foeBlock': hold[0] = [5, d.clock + .2]; sfx.block(); d.thump(false); d.shout('막혔다!', SOFT, .65, -1); note('몸통막기에는 머리 돌려차기!'); break;
      case 'clash': hold[0] = hold[1] = [5, d.clock + .18]; sfx.block(); d.thump(false); d.shout('팡! 똑같네', '#ff9a3d', .65, -1); d.burst(view.W / 2, d.base - d.h * .5, 12, ['#fff', SUN]); break;
      case 'whiff': hold[0] = [5, d.clock + .16]; sfx.whoosh(.3); note('다가올 때 차요!'); d.shout('헛발질!', SOFT, .6, -1); break;
      case 'slip': hold[0] = [8, d.clock + .16]; sfx.whoosh(.4); note('몸통 돌려차기가 더 빨라요'); break; case 'foeWhiff': hold[1] = [8, d.clock + .16]; sfx.whoosh(.4); break;
    } }
  }
  function update(dt: number) {
    if (duo) { meet(duo, dt); return; } const m = solo; if (d.tick(dt)) return; if (drill && phase === 'play') { teach(dt); return; } if (drill || phase === 'result') { d.rest(); return; } if (slow > 0) { slow -= dt; if (!calm) dt *= .3; } pt += dt;
    if (phase === 'intro' && pt > (learn ? 9 : 2)) { phase = 'bow'; pt = 0; d.shout('차렷!', INK, .55); sfx.ready(); }
    else if (phase === 'bow') { if (pt > .6 && pt - dt <= .6) d.shout('경례!', BLUE, .9); if (pt > 1.75) { phase = 'play'; pt = 0; d.shout('시작!', TRACK, .6); sfx.push(false); roar(.35); } }
    else if (phase === 'play') {
      let w = 0; for (let left = dt; left > 1e-6 && !w;) { const h = min(left, 1 / 120); left -= h; m.step(h); hear(); w = m.winner(); } if (m.last && !gold) { gold = true; d.shout('골든라운드! 먼저 맞히면 승리', TEAL, 1.1); sfx.cheer(1); }
      if ((m.time < 8 || m.last) && d.clock > beat) { beat = d.clock + .7; sfx.heart(); } if (w) { phase = 'bye'; pt = 0; roar(.4); }
    } else if (phase === 'bye') { if (pt > .7 && pt - dt <= .7) d.shout('경례!', BLUE, .85); if (pt > 1.8) { phase = 'end'; pt = 0; tip = ''; won = m.score[0] > m.score[1]; d.close(won); report(true); } }
    else if (phase === 'end' && pt > 2.3) { phase = 'result'; if (party) d.meet(party, won, m.score, '', true); else d.finish('tkd', TKD_STAGES, m.score[0] > m.score[1], m.score, m.score[0], '한 경기', ['몸통 돌려차기는 몸통막기, 머리 돌려차기는 얼굴막기!', '얼굴막기에 성공하면 3점 받아차기를 노려요.', '뒤차기는 막을 수 없어요. 닿기 직전에 뒤로 빠져요.']); }
    if (phase !== 'play') m.near += (0 - m.near) * min(1, dt * 5); flow(dt);
  }
  /** 연습 한 토막. 점수도 시간도 없다 */
  function teach(dt: number) {
    const D = drill!; m.time = 40; m.score = [0, 0]; if (D.over >= 0) { m.near += (0 - m.near) * min(1, dt * 5); flow(dt); if (d.clock - D.over > 1.8) phase = 'result'; return; }
    solo.drill!.rate = D.coach.rate; for (let left = dt; left > 1e-6;) { const h = min(left, 1 / 120); left -= h; solo.step(h); hear(); if (was !== 'free' && m.foe.act === 'free' && D.live && m.me.act !== 'body' && m.me.act !== 'head' && m.me.act !== 'spin') D.tell(d, false, L!.miss); was = m.foe.act; } flow(dt);
  }
  /** 친구와의 경기. 시각은 두 기기가 함께 쓰는 시계(party.t)를 따른다 */
  function meet(m: FriendView, dt: number) {
    const still = d.tick(dt); m.update(dt); if (phase === 'result') { d.rest(); return; } if (still) return; slow = max(0, slow - dt); pt += dt; const t = party!.t;
    if (t < 0) { if (t > -1.85 && phase === 'intro') { phase = 'bow'; pt = 0; d.shout('차렷!', INK, .55); sfx.ready(); } if (phase === 'bow' && pt > .6 && pt - dt <= .6) d.shout('경례!', BLUE, .9); m.events = []; m.near = 0; }
    else if (phase === 'intro' || phase === 'bow' || phase === 'play') {
      if (phase !== 'play') { phase = 'play'; pt = 0; d.shout('시작!', TRACK, .6); sfx.push(false); roar(.35); } hear(); if (m.last && !gold) { gold = true; d.shout('골든라운드! 먼저 맞히면 승리', TEAL, 1.1); sfx.cheer(1); }
      if ((m.time < 8 || m.last) && d.clock > beat) { beat = d.clock + .7; sfx.heart(); } const w = m.winner(), cut = w ? null : m.link.cut; if (w || cut) { why = cut?.why ?? ''; won = cut ? cut.won : w === 2 ? null : w > 0; phase = 'bye'; pt = 0; roar(.4); report(true, !!cut && won === true); }
    } else if (phase === 'bye') { m.near = 0; if (pt > .7 && pt - dt <= .7) d.shout('경례!', BLUE, .85); if (pt > 1.8) { phase = 'end'; pt = 0; tip = ''; d.close(won); } }
    else if (pt > 2.3) { phase = 'result'; d.meet(party!, won, m.score, why, false); }
    flow(dt);
  }
  /** 몸의 쏠림 */
  function flow(dt: number) {
    [m.me, m.foe].forEach((f, i) => { const k = hold[i][1] > d.clock ? .16 : f.act === 'hurt' ? -.14 : f.act === 'off' ? .06 : kicks(f.act) && f.t > f.end - .1 ? .12 : 0; lean[i] += (k - lean[i]) * min(1, dt * 22); });
  }

  /* ----- 그리기 ----- */
  function paint(c: CanvasRenderingContext2D, W: number, SH: number, hz: number) {
    c.fillStyle = lin(c, 0, hz, '#38c6cf', '#a4f0e2', '#e8fff4'); c.fillRect(-30, -30, W + 60, hz + 30);
    const n = Math.ceil(W / 54); for (let k = 0; k <= n; k++) { const x = k * 54 - 10, y = view.t + (k % 2 ? 6 : 12); c.fillStyle = ['#ff6b58', '#ffffff', SUN, '#4a86ff'][k % 4]; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 44, y); c.lineTo(x + 22, y + 34); c.fill(); }
    c.fillStyle = lin(c, hz, SH, '#4a86ff', '#3a6de0'); c.fillRect(-30, hz, W + 60, SH - hz + 30); const y0 = hz + (SH - hz) * .16, y1 = SH - (SH - hz) * .06; c.fillStyle = 'rgba(20,40,120,.25)'; mat(c, W, y0 + 6, y1 + 6); c.fillStyle = lin(c, y0, y1, '#ffb09a', '#ff8a74'); mat(c, W, y0, y1); c.lineWidth = 5; c.strokeStyle = '#fff'; c.stroke(); c.fillStyle = '#fff'; c.fillRect(-30, hz - 2, W + 60, 4);
  }
  function mat(c: CanvasRenderingContext2D, W: number, y0: number, y1: number) { const w = min(W * .49, d.h * 2.3), i = d.h * .28; c.beginPath(); c.moveTo(W / 2 - w + i * 1.6, y0); c.lineTo(W / 2 + w - i * 1.6, y0); c.lineTo(W / 2 + w, (y0 + y1) / 2); c.lineTo(W / 2 + w - i, y1); c.lineTo(W / 2 - w + i, y1); c.lineTo(W / 2 - w, (y0 + y1) / 2); c.closePath(); c.fill(); }
  function frame(f: Fighter, i: number): [Pose, number, Face] {
    const happy = won !== null && won === (i === 0), p = (n: number, face: Face = 'go'): [Pose, number, Face] => ['spar', scene(n), face]; if (phase === 'intro') return p(11); if (phase === 'bow' || phase === 'bye') { const q = pt - (phase === 'bye' ? .1 : 0); return p(q > .65 && q < 1.35 ? 12 : 11); } if (phase === 'end') return happy ? ['cheer', d.clock * 7, 'joy'] : p(11);
    if (hold[i][1] > d.clock) return p(hold[i][0]); const left = f.end - f.t;
    switch (f.act) { case 'guard': return p(2); case 'high': return p(13); case 'spin': return p(left > .12 ? 14 : 15); case 'back': return p(1); case 'body': return p(left > .09 ? 3 : 4); case 'head': return p(left > .15 ? 6 : 7); case 'off': return p(9); case 'hurt': return p(10, 'ouch'); default: return p(floor(d.clock * 4.6 + i * .5) % 2); }
  }
  function fighter(f: Fighter, i: 0 | 1) {
    const [p, ph, face] = frame(f, i), dir = i ? -1 : 1, away = f.act === 'back' ? sin(min(1, f.t / f.end) * PI) ** .7 : 0, x = X(i) + dir * (lean[i] - away * .5) * d.h, turned = p === 'spar' && (ph === scene(14) || ph === scene(15)), hop = calm ? 0 : away ? sin(min(1, f.t / .3) * PI) * d.h * .07 : p === 'cheer' ? abs(sin(d.clock * 7)) * d.h * .04 : f.act === 'free' && phase === 'play' ? abs(sin(d.clock * 7.2 + i)) * d.h * .025 : 0, wob = f.act === 'off' && !calm ? sin(d.clock * 34) * 2 : 0; d.shadow(x);
    d.put(i ? d.foe : d.me, x + wob, d.base - hop, d.h, p, ph, face, !!i !== turned); if (phase !== 'play') { d.tag(i ? d.foe : d.me, x); return; }
    if (i && S.tag && hold[1][1] < d.clock) { if (blocks(f.act) || kicks(f.act)) d.alert(x, -1, NAME[f.act as Move], COL[f.act as Move]); else if (f.act === 'off') d.alert(x, -1, '빈틈', '#ff9a3d'); } if (!i && f.act === 'off') d.alert(x, 1, '휘청', SOFT); else if (!i && (blocks(f.act) || f.act === 'back')) d.alert(x, 1, NAME[f.act as Move], COL[f.act as Move]);
  }
  const need = (): Move | null => { const a = m.foe.act; return phase !== 'play' || m.me.act === 'off' || a === 'free' || a === 'hurt' ? null : a === 'back' ? null : a === 'off' ? wide ? 'head' : 'body' : answer(a); };
  function guide(): { s: string; key: Move | null } {
    if (drill && L) { if (phase !== 'play' || drill.over >= 0) return { s: '', key: null }; if (m.me.act === 'off') return { s: '휘청! 잠깐 기다려요', key: null }; const now = m.foe.act === L.foe && drill.live && (L.foe !== 'spin' || m.foe.end - m.foe.t < .5), hint = d.clock - drill.at < 2.2 ? drill.say : ''; return { s: m.me.act === L.m ? '' : now ? L.say : hint || (L.foe === 'spin' && m.foe.act === 'spin' ? '아직... 기다려요' : `${NAME[L.m]}: ${L.what}`), key: now && drill.coach.step < 2 && m.me.act !== L.m ? L.m : null }; }
    if (st > 0 || phase !== 'play') return { s: more && phase === 'play' && tip && d.clock - tipAt < 1.5 ? tip : '', key: null }; const n = need(), a = m.foe.act; if (!n) return { s: m.me.act === 'off' ? '' : '상대를 잘 봐요', key: null };
    if (n === m.me.act) return { s: '좋아요! 그대로!', key: null }; return { s: `${a === 'off' ? wide ? '크게 휘청!' : '빈틈이다!' : a === 'guard' ? '몸통을 막았어요!' : a === 'high' ? '얼굴을 막았어요!' : NAME[a as Move] + '!'} ${a === 'off' ? NAME[n].replace(' 돌려차기', ' 받아차기') : NAME[n]}!`, key: n };
  }
  /** 칸이 좁으면 두 줄로 쓴다 */
  function two(s: string, x: number, y: number, f: number, c: string, w: number, h: number) { const [p, q] = s.split(' '), z = min(f, h * .42); if (!q || width(s, f) <= w * 1.25 || h < 26) { text(s, x, y, f, c, 'center', 0, w); return; } text(p, x, y - z * .5, z, c, 'center', 0, w); text(q, x, y + z * .52, z, c, 'center', 0, w); }
  /** 가운데 칸: 무엇이 무엇을 이기는지 늘 보여 준다(1단계). 2단계부터는 이 자리에 버튼이 둘 더 생긴다. 낮은 화면에서는 막을 때와 찰 때를 번갈아 보여 준다. 지금 맞는 줄은 예선에서만 빛난다 */
  function panel(x: number, y: number, w: number, h: number) {
    if (h > w * 2.1) { y += (h - w * 2.1) / 2; h = w * 2.1; } const px = clamp(w * .095, 14, 24), head = px * 1.5, all: [Move, Move][] = [['body', 'guard'], ['head', 'high'], ['guard', 'head'], ['high', 'body']], short = h < 150, n = st === 0 ? need() : null, back = n && m.foe.act !== 'off' ? blocks(m.foe.act) : d.clock % 7 > 4.5, rows = short ? all.slice(back ? 2 : 0, back ? 4 : 2) : all, lh = min((h - head) / (short ? 2 : 4), 60), hot = tip && d.clock - tipAt < 1.6;
    text(hot ? tip : '상대가 하면 → 나는', x + w / 2, y + px * .65, px * .95, hot ? CORAL : INK, 'center', 0, w);
    rows.forEach(([a, b], i) => { const yy = y + head + i * lh, on = n === b && m.foe.act === a, bh = lh - 3, f = min(px * .95, bh * .7), cw = w * .46; box(x, yy, w, bh, 12, on ? SUN : '#fff'); box(x + 2, yy + 2, cw, bh - 4, 10, COL[a]); two(NAME[a], x + 3 + cw / 2, yy + bh / 2 + 1, f, '#fff', cw - 8, bh); two(NAME[b], x + cw + 3 + (w - cw - 3) / 2, yy + bh / 2 + 1, f, INK, w - cw - 14, bh); });
  }
  function draw(a: Area) {
    if (drill && phase === 'result') { drill.end(d, a, ['#38c6cf', '#e8fff4'], ['#4a86ff', '#3a6de0'], leave, again); return; }
    if (phase === 'result') { d.drawResult(a, ['#38c6cf', '#e8fff4'], ['#4a86ff', '#3a6de0'], leave, again); return; } d.place(a, paint); const { W } = view, k = guide();
    g.save(); g.beginPath(); g.rect(0, 0, W, a.SH); g.clip(); if (d.shake > 0 && !calm) g.translate((Math.random() - .5) * 13, (Math.random() - .5) * 13); if (slow > 0 && !calm) { const z = 1 + .16 * sin(clamp(slow / .7, 0, 1) * PI); g.translate(W / 2, d.base); g.scale(z, z); g.translate(-W / 2, -d.base); }
    d.back(a); if (hold[0][1] > d.clock || m.me.act === 'body' || m.me.act === 'head') { fighter(m.foe, 1); fighter(m.me, 0); } else { fighter(m.me, 0); fighter(m.foe, 1); } d.drops.draw(false);
    for (const f of floats) { const q = d.clock - f.at; if (q > .9) continue; const px = d.h * .3 * (q < .1 ? .6 + q * 6 : 1.2 - min(.2, q)); g.globalAlpha = clamp((.9 - q) * 4, 0, 1); const w = width(f.s, px) + px * .6, y = f.y - q * d.h * .35; box(f.x - w / 2, y - px * .65, w, px * 1.3, px, '#fff', 3); text(f.s, f.x, y + 1, px, f.c, 'center'); g.globalAlpha = 1; } g.restore();
    if (phase === 'intro') d.versus(duo ? meetAt(party!.t) : learn ? min(pt, 1.7) : pt); if (drill) drill.bar(); else d.board(m.score, phase === 'intro' ? party ? '대결' : S.name : m.last ? '골든' : String(Math.ceil(m.time)), 0, [BLUE, CORAL], fresh); const wait = duo && phase === 'play' ? duo.link.waiting || (duo.link.older && d.clock % 9 < 3 ? '친구 화면이 예전 판이라 새 기술은 쉬어요' : '') : ''; if (wait || k.s) d.bubble(wait || k.s); d.drawWord();
    if (phase === 'intro' || phase === 'bow') d.howto(a, list, phase === 'intro' && learn && pt > .5, st === 1 && learn ? '새 기술: 뒤로 빠지기, 뒤차기' : ''); else d.keypad(a, list, k.key, down, more ? undefined : panel); d.drops.draw(true);
  }
  return { get playing() { return phase !== 'result'; }, press, release, tech, spot, update, draw };
}
const look = (id: string) => FIGHTERS.find(n => n.id === id)!.look;
const LEVELS = [{ name: '1단계', word: '쉬움', line: '기술 네 개로 시작!' }, { name: '2단계', word: '보통', line: '뒤차기가 나와요' }, { name: '3단계', word: '어려움', line: '이름표 없이 보고 골라요' }, { name: '4단계', word: '고수', line: '속임 동작이 많아요' }, { name: '5단계', word: '최고수', line: '눈 깜짝할 새에 차요' }];
const PIC: Record<Move, [number, number]> = { guard: [2, 0], high: [13, 0], body: [5, 0], head: [8, 0], spin: [15, 1], back: [1, 0] };
const moves: Moves = {
  list: LESSON.map(l => ({ name: NAME[l.m], level: l.level, what: l.what, gain: kicks(l.m) ? POINT[l.m] + '점' : l.m === 'back' ? '피하기' : '막기', art: (x, y, s, ck) => { const [n, turn] = PIC[l.m], on = ck % 1.6 > .7, sway = l.m === 'back' ? -abs(sin(ck * 2.2)) * s * .18 : 0; athlete({ ...myLook(), shirt: '#3d7dff' }, x + sway - (kicks(l.m) ? s * .12 : 0), y + s * .5, s * .92, 'spar', scene(on || l.m === 'back' ? n : 0), 'go', on && !!turn, 'tkd'); } })),
  drill: (k, leave, again, play) => tkd(leave, again, undefined, { k, play })
};
export const TKD: Sport = { id: 'tkd', name: '태권도', ask: '몇 단계랑 겨룰래?', levels: LEVELS, moves, colors: ['#c8f7ec', '#58cfc0'], kit: 'tkd', pose: 'kick', rivals: TKD_RIVALS.map(a => a.map(look)), make: (leave, again, party) => tkd(leave, again, party), board: { full: 40, text: n => n.value + '점', order: scoreOrder }, ph: ck => ck * .5 % 1 };
