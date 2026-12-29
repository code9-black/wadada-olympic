/* 펜싱: 소개 → 칼 인사 → 준비, 시작 → 거리를 재며 찌르기 → 한 점마다 다시 → 5점 먼저 → 시상식 */
import { clamp, type Side } from './rules.ts';
import { Bout, FAR, Fencer, FENCERS, FENCE_RIVALS, FENCE_STAGES, FriendBout, GOAL, HALF, LEAP, LEAP_T, REACH, STRETCH, type Event } from './fence-rules.ts';
import { INK, type Face, type Pose } from './athlete.ts';
import { myLook, rec } from './save.ts';
import { sfx, roar } from './sound.ts';
import { athlete, g, view, text, box, SUN, TRACK, BLUE } from './screen.ts';
import { scoreOrder, buzz, calm, type Area, type Game, type Moves, type Sport } from './play.ts';
import { CORAL, Drill, Duel, FOE, SOFT, lin, meetAt, scene, type Person, type Tech } from './duel.ts';
import type { Party } from './party.ts';
import { Link } from './link.ts';

const { max, min, abs, sin, floor, PI } = Math;
const TIPS: [string, string, string] = ['상대가 팔을 당기면 롱페로 피하고, 바로 팡트!', '파라드로 막고 바로 팡트하면 리포스트예요!', '속임 동작에 놀라지 말고 한 걸음만 물러서요.'];
const HOW: Tech[] = [
  { id: 'parade', name: '파라드', easy: '칼로 막기', cell: [0, 0], key: 'R', col: '#7a5cf0', dark: '#5a3fc8' }, { id: 'lunge', name: '팡트', easy: '찌르기', cell: [2, 0], key: 'U', col: TRACK, dark: '#c93f2c' },
  { id: 'L', name: '롱페', easy: '뒤로', cell: [0, 1], key: 'F', col: BLUE, dark: '#2f62d0' }, { id: 'R', name: '마르쉬', easy: '앞으로', cell: [2, 1], key: 'J', col: SUN, dark: '#e89f1c', ink: INK }
];
type Phase = 'intro' | 'salute' | 'ready' | 'play' | 'point' | 'end' | 'result';
const FRAMES: [Pose, number, Face][] = [...Array.from({ length: 12 }, (_, n): [Pose, number, Face] => ['duel', scene(n), 'go']), ...Array.from({ length: 8 }, (_, k): [Pose, number, Face] => ['cheer', k * PI / 4 + .01, 'joy'])];

/** 친구와의 경기를 혼자 하는 경기(Bout)와 같은 모양으로 보여 준다. 두 아이 모두 자기가 왼쪽에 보인다 */
class FriendView {
  me = new Fencer(1); foe = new Fencer(-1); score: [number, number] = [0, 0]; time = 45; last = false; events: Event[] = []; phase = 'play'; pt = 0; readonly link: Link<FriendBout>; private x: number[] | null = null; private was = ['free', 'free'];
  constructor(party: Party) { this.link = new Link(party, new FriendBout()); this.copy(1); }
  get gap() { return this.foe.x - this.me.x; }
  reaches(y: Fencer) { return this.gap - (y.act === 'open' && y.t < y.open * .85 ? STRETCH : 0) <= FAR; }
  press(s: Side, late = 0) { this.link.push(s, false, late); } release(s: Side) { this.link.push(s, true, 0); }
  /** 같은 순간에 왼쪽을 두 번 뗀 신호가 파라드다. 친구가 예전 판이면 못 쓴다 */
  parade(late = 0) { if (this.link.duet.sure.rules < 3) return false; this.link.push('L', true, late); this.link.push('L', true, late); return true; }
  lunge(late = 0) { this.link.push('R', false, late); this.link.push('L', false, late); this.link.push('L', true, 0); this.link.push('R', true, 0); }
  winner() { const { phase, won } = this.link.duet.sure; return phase !== 'over' ? 0 : won === null ? 2 : won === this.link.duet.seat ? 1 : -1; }
  private copy(k: number) {
    const s = this.link.duet.guess, seat = this.link.duet.seat, dir = seat ? -1 : 1, go = [s.f[seat], s.f[1 - seat]].map(f => f.x * dir); this.x = this.x && !(s.phase === 'ready') ? this.x.map((x, i) => x + (go[i] - x) * k) : go;
    [this.me, this.foe].forEach((f, i) => { const face = f.face; Object.assign(f, s.f[i ? 1 - seat : seat], { x: this.x![i], face }); }); this.score = [s.score[seat], s.score[1 - seat]]; this.time = s.time; this.last = s.last; this.phase = s.phase; this.pt = s.pt;
  }
  update(dt: number) {
    this.link.update(); const { sure, seat } = this.link.duet; for (const e of sure.told.slice(-2)) { const mine = e.who === seat; this.events.push(e.what === 'clash' ? 'clash' : e.what === 'parade' ? mine ? 'parry' : 'parade' : e.what === 'hit' ? mine ? 'hit' : 'foeHit' : mine ? 'miss' : 'foeMiss'); } sure.told = []; this.copy(min(1, dt * 28));
    [this.me, this.foe].forEach((f, i) => { if (f.act !== this.was[i]) { if (f.act === 'lunge') this.events.push(i ? 'foeTell' : f.tell < .5 ? 'riposte' : 'lunge'); else if (f.act === 'parry' && !i) this.events.push('guard'); else if (f.act === 'step' && !i) this.events.push('step'); } this.was[i] = f.act; });
  }
}
/* 연습: 배울 기술, 상대가 찌르는지, 성공으로 치는 일 */
const LESSON: { id: string; name: string; thrust: boolean; ok: Event; level: string; what: string; gain: string; say: string; miss: string; frame: number }[] = [
  { id: 'lunge', name: '팡트', thrust: false, ok: 'hit', level: '쉬움', what: '다가가서 닿을 때 찔러요', gain: '1점', say: '닿는다! 팡트!', miss: '너무 멀었어요. 마르쉬로 더 다가가요.', frame: 10 },
  { id: 'L', name: '롱페', thrust: true, ok: 'foeMiss', level: '쉬움', what: '뒤로 물러서 피해요', gain: '피하기', say: '팡트가 와요! 롱페!', miss: '상대가 팔을 당기면 바로 물러서요.', frame: 3 },
  { id: 'parade', name: '파라드', thrust: true, ok: 'parade', level: '보통', what: '칼을 세워 막아요', gain: '막기', say: '팡트가 와요! 파라드!', miss: '너무 일찍 막으면 막기가 풀려요. 버튼이 빛날 때 눌러요.', frame: 9 },
  { id: 'riposte', name: '리포스트', thrust: true, ok: 'hit', level: '어려움', what: '막고 바로 되찔러요', gain: '1점', say: '팡트가 와요! 파라드!', miss: '막은 다음 바로 팡트를 눌러요.', frame: 6 }
];
function fence(leave: () => void, again: () => void, party?: Party, lesson?: { k: number; play: () => void }): Game {
  const L = lesson && LESSON[lesson.k], drill = L && new Drill('fence', lesson.k, L.name, L.what, lesson.play);
  const pal = party?.seats[1 - party.me] ?? null, duo = party && pal ? new FriendView(party) : null;
  const R = rec('fence'), st = duo || drill ? 1 : party?.st ?? R.stage, S = FENCE_STAGES[st], ids = FENCE_RIVALS[st], who = ids[Math.random() * ids.length | 0], rival = FENCERS.find(f => f.id === who)!, b = duo ?? new Bout(st, rival, party ? [] : R.recent), d = new Duel('fence', pal ? { name: pal.name, look: pal.look, line: '누가 이길까?' } : rival, '먼저 5점이면 승리!', 2.95, FRAMES);
  let parried = false, phase: Phase = drill ? 'ready' : 'intro', pt = 0, last = 0, won: boolean | null = false, why = '', tip = '', tipAt = 0, cam = 0, slow = 0, beat = 0; const off = [0, 0], fresh: [number, number] = [-9, -9], down = { L: false, R: false }, held = [0, 0], learn = !party && !drill && R.recent.length < 2;

  function press(s: Side, late: number, by: 'touch' | 'key') { d.touch(s, by); down[s] = true; if (phase === 'intro' && learn && pt > .5) pt = max(pt, 9); if (phase === 'play' || (duo && phase === 'ready')) { if (b.me.act === 'open') { tip = '아직 못 움직여요!'; tipAt = d.clock; } b.press(s, abs(late) < .3 ? late : 0); } }
  function release(s: Side) { down[s] = false; b.release(s); }
  /** 롱페와 마르쉬 말고 다른 기술 버튼과 키 */
  function tech(code: string, late: number, again: boolean, by: 'touch' | 'key' = 'key') {
    if (code !== 'KeyU' && code !== 'KeyR') return false; if (again) return true; if (phase !== 'play') { press('L', late, by); release('L'); return true; }
    d.hit(code === 'KeyU' ? 'lunge' : 'parade', by); if (b.me.act === 'open') { tip = '아직 못 움직여요!'; tipAt = d.clock; } const l = abs(late) < .3 ? late : 0;
    if (code === 'KeyU') duo ? duo.lunge(l) : solo.lunge(clamp(-l, 0, .1)); else if (!duo) solo.parade(); else if (!duo.parade(l)) { tip = '친구가 예전 판이라 못 써요'; tipAt = d.clock; } return true;
  }
  const spot = (x: number, y: number) => { const t = phase === 'play' ? d.spot(x, y, HOW) : null; return t && 'Key' + t.key; };
  const report = (fin: boolean, cut = false) => party?.tell(b.score[0], max(0, party.t), fin, b.score[1], ...(cut ? [1] : []));
  const at = (x: number) => view.W / 2 + (x - cam) * d.h;
  function point(mine: boolean) {
    if (drill) { phase = 'point'; pt = 0; last = mine ? 1 : -1; const y = mine ? b.foe : b.me; d.thump(true); sfx.pop(false); sfx.lamp(mine); d.burst(at(y.x), d.base - d.h * .52, 18, mine ? [SUN, '#fff', CORAL] : [FOE, '#fff'], 1); return; }
    phase = 'point'; pt = 0; last = mine ? 1 : -1; fresh[mine ? 0 : 1] = d.clock; const y = mine ? b.foe : b.me; d.thump(true); sfx.pop(false); sfx.lamp(mine); d.burst(at(y.x) - y.face * d.h * -.1, d.base - d.h * .52, 22, mine ? [SUN, '#fff', CORAL] : [FOE, '#fff', '#cdbdff'], 1.1); d.shout(mine ? '투슈! +1' : '한 점 내줬어요', mine ? TRACK : FOE, 1.15, mine ? -1 : 1); roar(mine ? .8 : .45); if (mine) sfx.cheer(b.score[0] >= GOAL - 1 ? 1 : 0); if (duo ? max(...b.score) >= GOAL || b.last : (b as Bout).winner()) slow = .7; report(false);
  }
  const solo = b as Bout; if (drill && L) solo.drill = { thrust: L.thrust, rate: drill.coach.rate };
  /** 연습의 판정 */
  function judge(e: Event) {
    if (!drill || !L) return; if (L.thrust ? e === 'foeTell' : e === 'lunge') { drill.turn(); parried = false; if (L.thrust) return; }
    if (e === 'parade') { parried = true; if (L.id === 'riposte') { b.me.rip = 1.4; return; } } if (e === L.ok && (L.id !== 'riposte' || parried)) { drill.tell(d, true); return; }
    if (e === 'foeMiss' && L.id === 'riposte') drill.tell(d, false, '롱페 말고 파라드로 막아 봐요.'); else if (['foeHit', 'miss', 'clash', 'hit', 'foeMiss', 'parade'].includes(e)) drill.tell(d, false, e === 'parade' || e === 'hit' ? `잘했어요! 이번에는 ${L.name}로 해 봐요.` : L.miss);
  }
  function hear() {
    const list = b.events; b.events = []; if (drill) list.forEach(judge);
    for (const e of list) switch (e) {
      case 'step': sfx.step(b.me.go < 0); tip = ''; break; case 'edge': tip = '피스트 끝이에요!'; tipAt = d.clock; sfx.bad(); break; case 'lunge': sfx.swish(); buzz(12); tip = ''; break;
      case 'guard': sfx.tick(true); tip = ''; break; case 'riposte': sfx.swish(); buzz(12); d.shout('리포스트!', '#7a5cf0', .6, -1); break;
      case 'parade': sfx.clang(); sfx.ding(12); d.thump(false); d.burst(at((b.me.x + b.foe.x) / 2), d.base - d.h * .6, 16, ['#fff', '#c3b2ff', SUN], 1); d.shout('파라드! 막았다!', '#7a5cf0', .8, -1); tip = '지금 팡트! 리포스트!'; tipAt = d.clock; roar(.6); break;
      case 'foeTell': if (st < 2) sfx.tick(false); break; case 'miss': sfx.whoosh(.3); tip = '너무 멀었어요'; tipAt = d.clock; d.shout('빗나감', SOFT, .6, -1); break; case 'foeMiss': tip = ''; sfx.whoosh(.4); sfx.ding(9); d.shout('피했다! 빈틈!', '#ff9a3d', .75, -1); roar(.6); break;
      case 'clash': case 'parry': sfx.clang(); d.thump(false); d.burst(at((b.me.x + b.foe.x) / 2), d.base - d.h * .6, 14, ['#fff', SUN], .9); d.shout(e === 'parry' ? '챙! 막혔다' : '챙!', BLUE, .7, -1); break;
      case 'hit': point(true); break; case 'foeHit': point(false); break;
    }
  }
  function update(dt: number) {
    if (duo) { meet(duo, dt); return; } if (d.tick(dt)) return; if (phase === 'result') { d.rest(); return; } if (slow > 0) { slow -= dt; if (!calm) dt *= .3; } pt += dt; if (drill) { teach(dt); return; }
    const b = solo; if (phase === 'intro' && pt > (learn ? 9 : 2)) { phase = 'salute'; pt = 0; d.shout('살뤼! (인사)', BLUE, .9); }
    else if (phase === 'salute' && pt > 1.05) { phase = 'ready'; pt = 0; d.shout('앙가르드! (준비)', INK, .6); sfx.ready(); }
    else if (phase === 'ready' && pt > .7) { phase = 'play'; pt = 0; d.shout(b.last ? '마지막 한 점!' : '알레! (시작)', TRACK, .55); sfx.push(false); roar(.35); for (const s of ['L', 'R'] as Side[]) if (down[s]) b.release(s); }
    else if (phase === 'play') {
      if (tip && d.clock - tipAt > 1.1) tip = '';
      for (let left = dt; left > 1e-6 && phase === 'play';) { const h = min(left, 1 / 120); left -= h; b.step(h); hear(); } const w = phase === 'play' && !b.last && b.time <= 0 ? b.winner() : phase === 'play' && b.last ? b.winner() : 0; if (w) end(w > 0); else if (phase === 'play' && b.last && !fresh2) { fresh2 = true; b.reset(); phase = 'ready'; pt = 0; d.shout('동점! 한 점 승부', FOE, 1); sfx.cheer(1); }
      if ((b.time < 10 || b.last) && d.clock > beat) { beat = d.clock + .7; sfx.heart(); }
    } else if (phase === 'point' && pt > (slow > 0 ? .3 : 1.15)) { const w = b.winner(); if (w) end(w > 0); else { b.reset(); phase = 'ready'; pt = 0; roar(.3); d.shout('앙가르드! (준비)', INK, .6); if (b.last) fresh2 = true; } }
    else if (phase === 'end' && pt > 2.3) { phase = 'result'; const [a, c] = b.score; if (party) d.meet(party, won, b.score, '', true); else d.finish('fence', FENCE_STAGES, !!won, b.score, max(0, a - c), '점수 차', TIPS); }
    flow(dt);
  }
  /** 연습 한 토막. 점수도 시간도 없다 */
  function teach(dt: number) {
    const D = drill!; b.time = 50; b.score = [0, 0]; if (D.over >= 0) { if (d.clock - D.over > 1.8) phase = 'result'; flow(dt); return; } solo.drill!.rate = D.coach.rate;
    if (phase === 'point' && pt > .8) { solo.reset(); phase = 'ready'; pt = 0; } else if (phase === 'ready' && pt > .35) { phase = 'play'; pt = 0; for (const s of ['L', 'R'] as Side[]) if (down[s]) b.release(s); }
    else if (phase === 'play' && L!.thrust && !D.live && D.at > 0 && d.clock - D.at > 1 && b.me.act !== 'lunge' && b.foe.act !== 'lunge') { solo.reset(); phase = 'ready'; pt = 0; D.at = 0; }
    else if (phase === 'play') { if (tip && d.clock - tipAt > 1.1) tip = ''; for (let left = dt; left > 1e-6 && phase === 'play';) { const h = min(left, 1 / 120); left -= h; solo.step(h); hear(); } if (parried && L!.id === 'riposte' && D.live && b.me.rip <= 0 && b.me.act !== 'lunge') { D.tell(d, false, L!.miss); parried = false; } } flow(dt);
  }
  /** 친구와의 경기. 시각은 두 기기가 함께 쓰는 시계(party.t)를 따른다 */
  function meet(b: FriendView, dt: number) {
    const still = d.tick(dt); b.update(dt); if (phase === 'result') { d.rest(); return; } if (still) return; slow = max(0, slow - dt); pt += dt; const t = party!.t;
    if (t < 0) { const now: Phase = t < -1.85 ? 'intro' : t < -.7 ? 'salute' : 'ready'; if (now !== phase) { phase = now; pt = 0; if (now === 'salute') d.shout('살뤼! (인사)', BLUE, .9); if (now === 'ready') { d.shout('앙가르드! (준비)', INK, .6); sfx.ready(); } } b.events = []; }
    else if (phase !== 'end') {
      if (tip && d.clock - tipAt > 1.1) tip = ''; hear(); const was = phase; if (b.last && !fresh2) { fresh2 = true; d.shout('동점! 한 점 승부', FOE, 1); sfx.cheer(1); } phase = b.phase === 'over' ? 'point' : b.phase as Phase; pt = b.pt; if (phase === 'ready' && was === 'point') { roar(.3); d.shout('앙가르드! (준비)', INK, .6); } if (phase === 'play' && was !== 'play') { d.shout(b.last ? '마지막 한 점!' : '알레! (시작)', TRACK, .55); sfx.push(false); roar(.35); }
      if (phase === 'play' && (b.time < 10 || b.last) && d.clock > beat) { beat = d.clock + .7; sfx.heart(); } const w = b.winner(), cut = w ? null : b.link.cut; if (w || cut) { why = cut?.why ?? ''; const v = cut ? cut.won : w === 2 ? null : w > 0; end(v); report(true, !!cut && v === true); }
    } else if (pt > 2.3) { phase = 'result'; d.meet(party!, won, b.score, why, false); }
    flow(dt);
  }
  /** 몸의 쏠림과 카메라 */
  function flow(dt: number) {
    [b.me, b.foe].forEach((f, i) => { const out = f.act === 'open' ? f.t < f.open - .2 : f.act === 'lunge' ? f.t > f.tell - .08 : phase === 'point' && pt < .5 && last === (i ? -1 : 1), back = f.act === 'lunge' && !out ? -.05 : f.act === 'hurt' ? -.12 : 0; off[i] += ((out ? .32 : back) - off[i]) * min(1, dt * (out ? 34 : 14)); });
    const mid = (b.me.x + b.foe.x) / 2, side = view.W / d.h / 2, lim = max(0, HALF + .75 - side); cam += (clamp(mid, -lim, lim) - cam) * min(1, dt * 7);
  }
  let fresh2 = false; if (party) party.tell(0, 0, false, 0);
  const end = (w: boolean | null) => { won = w; phase = 'end'; pt = 0; tip = ''; d.close(w); if (!duo) report(true); };

  /* ----- 그리기 ----- */
  function paint(c: CanvasRenderingContext2D, W: number, SH: number, hz: number) {
    c.fillStyle = lin(c, 0, hz, '#4b4fc4', '#8a86f0', '#c9b8ff'); c.fillRect(-30, -30, W + 60, hz + 30); // 불빛이 비치는 실내 경기장
    for (const [x, w] of [[.15, .1], [.4, .13], [.62, .11], [.88, .12]]) { const q = c.createLinearGradient(0, -30, 0, hz); q.addColorStop(0, 'rgba(255,255,255,.34)'); q.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = q; c.beginPath(); c.moveTo(W * x - 8, -30); c.lineTo(W * x + 8, -30); c.lineTo(W * (x + w), hz); c.lineTo(W * (x - w), hz); c.fill(); }
    c.fillStyle = lin(c, hz, SH, '#6f74dd', '#4c50b4'); c.fillRect(-30, hz, W + 60, SH - hz + 30); c.fillStyle = '#fff'; c.fillRect(-30, hz - 2, W + 60, 4);
  }
  function piste() {
    const h = d.h, y0 = d.base - h * .17, y1 = d.base + h * .13, x0 = at(-HALF - .35), x1 = at(HALF + .35); g.fillStyle = 'rgba(20,24,90,.28)'; g.fillRect(x0, y1, x1 - x0, h * .05); g.fillStyle = lin(g, y0, y1, '#d8fbf1', '#a7efdd'); g.fillRect(x0, y0, x1 - x0, y1 - y0);
    g.fillStyle = 'rgba(255,107,88,.75)'; g.fillRect(x0, y0, at(-HALF) - x0, y1 - y0); g.fillRect(at(HALF), y0, x1 - at(HALF), y1 - y0); g.fillStyle = '#fff'; for (const x of [0, -1.05, 1.05]) g.fillRect(at(x) - 3, y0, x ? 4 : 7, y1 - y0); g.fillRect(x0, y0 - 2, x1 - x0, 4); g.fillRect(x0, y1 - 2, x1 - x0, 4);
    if (S.zone && (phase === 'play' || phase === 'ready')) { const near = b.reaches(b.foe), a = at(b.me.x + .3), e = at(b.me.x + (duo ? FAR : REACH) - .1), y = d.base + h * .005; g.globalAlpha = near ? .95 : .5; box(a, y, e - a, h * .075, h * .04, near ? CORAL : BLUE); g.globalAlpha = 1; } // 내 칼이 닿는 거리
  }
  function frame(f: Fencer, i: number): [Pose, number] {
    if (phase === 'intro') return ['duel', scene(0)]; if (phase === 'salute') return ['duel', scene(pt < .85 ? 11 : 0)];
    if (phase === 'end') return won !== null && won === (i === 0) ? ['cheer', d.clock * 7] : ['duel', scene(11)];
    if (phase === 'point') { const mine = last === (i ? -1 : 1); return mine ? pt < .6 ? ['duel', scene(10)] : ['cheer', d.clock * 7] : ['duel', scene(pt < .6 ? 8 : 0)]; }
    const n = f.act === 'step' ? (f.t < .08) === (f.go > 0) ? 2 : 3 : f.act === 'feint' ? 4 : f.act === 'lunge' ? f.t < f.tell - (i || duo ? LEAP_T : .1) ? 4 : 5 : f.act === 'parry' ? f.t < (duo ? .5 : .4) ? 9 : 0 : f.act === 'open' ? f.t < .2 ? 6 : f.t < f.open - .13 ? 7 : 3 : f.act === 'hurt' ? 8 : floor(d.clock * 3.4 + i * .5) % 2; return ['duel', scene(n)];
  }
  function fighter(f: Fencer, i: 0 | 1) {
    const who: Person = i ? d.foe : d.me, x = at(f.x + f.face * off[i]), [p, ph] = frame(f, i), hop = p === 'cheer' && !calm ? abs(sin(d.clock * 7)) * d.h * .04 : 0, wob = f.act === 'open' && phase === 'play' && !calm ? sin(d.clock * 40) * 1.5 : 0; d.shadow(x, f.act === 'open' || off[i] > .2 ? 1.5 : 1); held[i] = x;
    d.put(who, x + wob, d.base - hop, d.h, p, ph, p === 'cheer' ? 'joy' : 'go', !!i);
    if (phase !== 'play') return;
    if (i && (f.act === 'lunge' || f.act === 'feint') && st < 2) d.alert(x, -1, '!', CORAL); if (f.act === 'open' && f.t > .1) d.alert(x, i ? -1 : 1, '빈틈', i ? '#ff9a3d' : SOFT);
  }
  function lead(l: typeof LESSON[number]): { s: string; key: string | null } {
    const D = drill!, { me, foe } = b, no = { s: '', key: null }; if (phase !== 'play' || D.over >= 0 || me.act === 'lunge') return no; if (me.act === 'open') return { s: '아직 못 움직여요', key: null }; const show = (s: string, key: string | null) => ({ s, key: D.coach.step < 2 ? key : null }), hint = d.clock - D.at < 2.2 && D.say ? { s: D.say, key: null } : null;
    if (!l.thrust) return b.reaches(foe) ? show(l.say, 'lunge') : hint ?? show('마르쉬! 앞으로 다가가요', 'R'); if (l.id === 'riposte' && me.rip > 0) return show('막았다! 지금 팡트!', 'lunge');
    if (foe.act === 'lunge') { const soon = l.id === 'L' || foe.tell - foe.t < solo.shield + .04; return me.act === 'parry' ? no : soon ? show(l.say, l.id === 'riposte' ? 'parade' : l.id) : { s: '팡트가 와요! 아직...', key: null }; } return hint ?? { s: `${l.name}: ${l.what}`, key: null };
  }
  function guide(): { s: string; key: string | null } {
    const no = { s: '', key: null }; if (drill && L) return lead(L); if (duo || phase !== 'play' || st > 0) return no; const { me, foe } = b; if (me.act === 'open' || me.act === 'lunge') return no;
    if (foe.act === 'lunge' && b.gap < REACH + LEAP + .05) return (HALF + b.me.x < .3 || (b.score[0] + b.score[1]) % 2 === 1) ? me.act === 'parry' ? no : foe.tell - foe.t < solo.shield + .02 ? { s: '팡트가 와요! 파라드로 막아요', key: 'parade' } : { s: '팡트가 와요! 칼을 준비해요', key: null } : { s: '팡트가 와요! 롱페로 피해요', key: 'L' }; if (me.rip > 0 && b.reaches(foe)) return { s: '막았다! 바로 팡트! (리포스트)', key: 'lunge' }; if (foe.act === 'open') return b.reaches(foe) ? { s: '빈틈이다! 팡트!', key: 'lunge' } : { s: '빈틈이다! 마르쉬!', key: 'R' };
    if (b.reaches(foe)) return { s: '닿는다! 팡트!', key: 'lunge' }; if (b.gap > 1.62) return { s: '마르쉬! 앞으로 다가가요', key: 'R' }; return { s: '한 번 더 마르쉬! 또는 기다렸다 롱페', key: null };
  }
  function panel(x: number, y: number, w: number, h: number) {
    if (h > w * 1.5) { y += (h - w * 1.5) / 2; h = w * 1.5; } const q = x + w / 2, px = clamp(w * .105, 15, 26), near = b.reaches(b.foe), show = S.zone && phase === 'play';
    text(tip || (show ? near ? '칼이 닿아요!' : '아직 멀어요' : st >= 2 ? '눈으로 거리 재기' : '거리를 재요'), q, y + px * .7, px, tip || near && show ? CORAL : INK, 'center', 0, w);
    if (show) { const my = y + h * .43, k = clamp((b.gap - .6) / 1.8, 0, 1), z = ((duo ? FAR : REACH) - .6) / 1.8, bh = max(12, h * .1); box(x, my - bh / 2, w, bh, bh, '#fff'); box(x, my - bh / 2, w * z, bh, bh, '#ffb3a8'); const dx = x + w * k; g.beginPath(); g.arc(clamp(dx, x + bh, x + w - bh), my, bh * .95, 0, 7); g.fillStyle = near ? CORAL : BLUE; g.fill(); g.lineWidth = 4; g.strokeStyle = '#fff'; g.stroke(); }
    if (!show || h * .57 > px * 2.4 + max(6, h * .05)) text(d.clock % 6 < 3 ? '막고 바로 팡트 =' : '빈틈에', q, y + h - px * 2.1, px * .95, SOFT, 'center', 0, w); text(d.clock % 6 < 3 ? '리포스트!' : '팡트!', q, y + h - px * .85, px * 1.25, CORAL, 'center', 0, w);
  }
  function draw(a: Area) {
    if (drill && phase === 'result') { drill.end(d, a, ['#5a5cd0', '#c9b8ff'], ['#7478e0', '#4c50b4'], leave, again); return; }
    if (phase === 'result') { d.drawResult(a, ['#5a5cd0', '#c9b8ff'], ['#7478e0', '#4c50b4'], leave, again); return; } d.place(a, paint); const { W } = view, k = guide();
    g.save(); g.beginPath(); g.rect(0, 0, W, a.SH); g.clip(); if (d.shake > 0 && !calm) g.translate((Math.random() - .5) * 12, (Math.random() - .5) * 12);
    if (slow > 0 && !calm) { const z = 1 + .16 * sin(clamp(slow / .7, 0, 1) * PI), cx = (held[0] + held[1]) / 2; g.translate(cx, d.base); g.scale(z, z); g.translate(-cx, -d.base); }
    d.back(a); piste(); if (last > 0 && phase === 'point' || b.me.act === 'lunge') { fighter(b.foe, 1); fighter(b.me, 0); } else { fighter(b.me, 0); fighter(b.foe, 1); } if (phase !== 'play') { d.tag(d.me, held[0]); d.tag(d.foe, held[1]); } d.drops.draw(false); g.restore();
    if (phase === 'intro') d.versus(duo ? meetAt(party!.t) : learn ? min(pt, 1.7) : pt); if (drill) drill.bar(); else d.board(b.score, phase === 'intro' ? party ? '대결' : S.name : b.last ? '한 점' : String(Math.ceil(b.time)), GOAL, [CORAL, FOE], fresh); const wait = duo && phase !== 'end' ? duo.link.waiting : ''; if (wait || k.s) d.bubble(wait || k.s); d.drawWord();
    if (phase === 'intro' || phase === 'salute') d.howto(a, HOW, phase === 'intro' && learn && pt > .5); else d.keypad(a, HOW, k.key, down, panel); d.drops.draw(true);
  }
  return { get playing() { return phase !== 'result'; }, press, release, tech, spot, update, draw };
}
const look = (id: string) => FENCERS.find(n => n.id === id)!.look;
const LEVELS = [{ name: '1단계', word: '쉬움', line: '거리 재기부터!' }, { name: '2단계', word: '보통', line: '빠르게 들어와요' }, { name: '3단계', word: '어려움', line: '거리 표시가 없어요' }, { name: '4단계', word: '고수', line: '속임 동작이 많아요' }, { name: '5단계', word: '최고수', line: '번개처럼 찔러요' }];
const moves: Moves = {
  list: LESSON.map(l => ({ name: l.name, level: l.level, what: l.what, gain: l.gain, art: (x, y, s, ck) => { const q = ck % 1.8, n = l.id === 'riposte' ? q < .8 ? 9 : l.frame : q < .7 ? 0 : l.frame, fwd = n === 10 || n === 6 ? s * .1 : l.id === 'L' && q > .7 ? -s * .14 : 0; athlete(myLook(), x - s * .14 + fwd, y + s * .5, s * .9, 'duel', scene(n), 'go', false, 'fence'); } })),
  drill: (k, leave, again, play) => fence(leave, again, undefined, { k, play })
};
export const FENCE: Sport = {
  id: 'fence', name: '펜싱', ask: '몇 단계랑 겨룰래?', levels: LEVELS, moves, colors: ['#dcd5ff', '#9a8bff'], kit: 'fence', pose: 'fence', rivals: FENCE_RIVALS.map(a => a.map(look)), make: (leave, again, party) => fence(leave, again, party), board: { full: GOAL, text: n => n.value + '점', order: scoreOrder }, ph: ck => ck * .55 % 1,
  art: (w, h) => { g.fillStyle = 'rgba(167,239,221,.9)'; g.fillRect(0, h * .84, w, h * .1); g.fillStyle = '#fff'; g.fillRect(0, h * .84 - 2, w, 3); const x = w * .8, r = min(h * .2, w * .12); for (const [k, c] of [[1, '#fff'], [.68, CORAL], [.34, SUN]] as [number, string][]) { g.beginPath(); g.arc(x, h * .46, r * k, 0, 7); g.fillStyle = c; g.fill(); } }
};
