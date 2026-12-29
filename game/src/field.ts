/* 멀리뛰기와 창던지기: 시범 → 세 번 도전(달리기 → 꾹 → 떼기 → 날아가기 → 재기 → 순위표) → 시상식.
   세상 좌표는 m이고 선(구름판의 끝, 던지는 선)이 0이다. 카메라가 그것을 화면으로 옮긴다.
   상대는 한 번씩 먼저 한 것으로 치고 기록을 한꺼번에 보여 준다. 그래서 차례를 기다리지 않는다 */
import { clamp, shuffle, type Kind, type Side } from './rules.ts';
import { Attempt, EASY, EV, FIELD_STAGES, MAXV, NPC, TOP, ZONE, arc, bestOf, lineupOf, npcMarks, reach, winds, type Event, type Note } from './field-rules.ts';
import { INK, type Face, type Look, type Pose } from './athlete.ts';
import { rec, save, store, myLook } from './save.ts';
import { sfx, roar, claps } from './sound.ts';
import { klass } from './class.ts';
import { prepareList, prepareSome } from './sprite.ts';
import { g, view, text, width, box, athlete, SUN, TRACK, BLUE } from './screen.ts';
import { Drops, bars, buzz, calm, pads, podium, topBar, type Area, type Game, scoreOrder, type Result, type Sport } from './play.ts';
import type { News, Party } from './party.ts';
import { flag } from './archery.ts';

const { sin, cos, PI, max, min, abs, floor, atan2 } = Math, TAU = PI * 2, RAD = PI / 180;
const CORAL = '#ff5a4c', DULL = '#7d90b8', GREEN = '#35b56a', TALL = 1.7; // TALL: 선수의 키(m)
const mix = (a: number, b: number, k: number) => a + (b - a) * k, ease = (k: number) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); }, shape = (n: number) => (n + .5) / 16 * TAU;
const KIND: Record<Kind, [string, string]> = { perfect: ['완벽!', CORAL], good: ['좋아!', INK], off: ['박자가 흔들려', DULL], fast: ['너무 빨라!', DULL], same: ['번갈아 눌러요', DULL], first: ['달려!', INK] };
const m2 = (x: number) => x.toFixed(2);
const COUNT = ['1차', '2차', '마지막'];
const WORD = {
  jump: { out: '발구름판을 넘었어요', board: '발구름판', win: '가장 멀리 뛰었습니다!' },
  javelin: { out: '파울 라인을 넘었어요', board: '빨간 칸', win: '가장 멀리 던졌습니다!' }
};
/** 창. (x, y)는 손이 잡은 자리, a는 위로 든 각도(라디안) */
function spear(x: number, y: number, a: number, len: number, w: number, grip = .45) {
  g.save(); g.translate(x, y); g.rotate(-a); g.lineCap = 'round'; const b = -len * grip, f = len * (1 - grip); g.strokeStyle = '#fff'; g.lineWidth = w * 2.1; g.beginPath(); g.moveTo(b, 0); g.lineTo(f, 0); g.stroke(); g.strokeStyle = '#ff9a2e'; g.lineWidth = w; g.beginPath(); g.moveTo(b, 0); g.lineTo(f - len * .1, 0); g.stroke();
  g.strokeStyle = INK; g.beginPath(); g.moveTo(f - len * .12, 0); g.lineTo(f, 0); g.stroke(); g.strokeStyle = CORAL; g.lineWidth = w * 1.5; g.beginPath(); g.moveTo(-len * .05, 0); g.lineTo(len * .05, 0); g.stroke(); g.restore();
}

function field(ev: Event, leave: () => void, again: () => void, party?: Party): Game {
  const jump = ev === 'jump', E = EV[ev], W0 = WORD[ev], R = rec(ev), st = party?.st ?? R.stage, rnd = party?.rnd() ?? Math.random, S = FIELD_STAGES[ev][st], me = myLook(), nick = () => save.nick || '나';
  interface Rival { id: string; name: string; look: Look; marks: (number | null)[]; hop: number; npc: boolean; fin: boolean }
  const npcs: Rival[] = shuffle(lineupOf(ev, st), rnd).map(n => ({ id: n.id, name: n.name, look: n.look, marks: npcMarks(ev, n, st, party ? [] : R.recent, rnd), hop: -9, npc: true, fin: true }));
  const rivals = party ? party.seats.flatMap((s): Rival[] => s?.me ? [] : [s ? { id: s.id, name: s.name, look: s.look, marks: [], hop: -9, npc: false, fin: false } : npcs.pop()!]) : npcs, wind = winds(ev, st, party?.rnd(3)), LONG = jump ? 7.5 : 72;
  const drops = new Drops(), lit = { L: 0, R: 0 }, down = { L: false, R: false }, taps = { touch: 0, key: 0 }, mine: (number | null)[] = [], list: [number, Kind][] = [];
  let phase: 'demo' | 'try' | 'show' | 'table' | 'end' | 'result' = R.recent.length < 2 ? 'demo' : 'try', a = fresh(R.recent.length < 2), clock = 0, seen = 0, pt = 0, round = 1, ph = 0, shake = 0, freeze = 0, pop = 0, landAt = -9, offAt = -9, wasPlace = 0;
  let word = '', wordAt = -9, wordC = TRACK, judge = '번갈아 톡톡!', jc = CORAL, say = '', sayT = -9, big = '', bigAt = -9, tip = '', tipC = INK, res: Result | null = null, resAt = 0, botN = 0, botT = .2, beatT = 0, slideX = 0, steady = false, pace = 1, pin = E.start / 2;
  let SH = 0, base = 50, gy = 200, top = 60, form = ''; const cam = { s: 0, x: 0, y: 0 };
  
  function fresh(demo = false) { const n = new Attempt(ev, demo ? 0 : wind[mine.length], demo ? -17 : undefined); if (demo) n.v = 5; return n; }
  function talk(s: string) { say = s; sayT = clock; } function tell(s: string, c = INK) { judge = s; jc = c; }
  function shout(s: string, c = TRACK) { word = s; wordAt = clock; wordC = c; }
  const mark = (i: number) => bestOf(rivals[i].npc ? rivals[i].marks.slice(0, round) : rivals[i].marks), my = () => bestOf(mine), rank = () => 1 + rivals.filter((_, i) => mark(i) > my()).length;
  /** 바로 위에 있는 상대. 다음에 넘을 깃발이다 */
  const goal = () => { let k = -1; rivals.forEach((_, i) => { const d = mark(i); if (d > my() && (k < 0 || d < mark(k))) k = i; }); return k; };
  /* ----- 친구들과: 한 번 할 때마다 기록을 알린다. 파울은 x ----- */
  if (party) { const hear = (id: string, n: News) => { const o = rivals.find(q => q.id === id); if (!o) return; const was = bestOf(o.marks); o.marks = n.more.map(m => m === 'x' ? null : Number(m) || 0); o.fin = n.fin; if (bestOf(o.marks) > was) o.hop = clock; }; party.news.forEach((n, id) => hear(id, n)); party.onNews = hear; }
  const report = (fin: boolean) => party?.tell(my(), max(0, party.t), fin, ...mine.map(m => m === null ? 'x' : m2(m)));
  function opening() {
    const k = goal(), n = mine.length; big = n === 2 ? '마지막!' : COUNT[n] + ' 시기'; bigAt = clock; talk(k < 0 ? '지금 1등! 기록을 더 늘려 봐요' : n === 2 && my() ? `${rivals[k].name} ${m2(mark(k))}m를 넘으면 ${rank() - 1}등!` : `${rivals[k].name} ${m2(mark(k))}m를 넘어 보자!`);
    const w = a.wind; tip = w ? w < 0 ? '맞바람! 낮게 던져요' : '뒷바람! 높이 던져요' : ''; tell('번갈아 톡톡!', CORAL);
  }
  function start() { phase = 'try'; pt = 0; a = fresh(); list.length = 0; down.L = down.R = false; landAt = offAt = -9; ph = 0; slideX = 0; steady = false; pace = 1; word = ''; cam.s = 0; opening(); sfx.ready(); roar(.2); }

  /* ----- 두 버튼 ----- */
  function press(d: Side, late: number, by: 'touch' | 'key') {
    lit[d] = clock + .1; if (phase === 'demo') { if (R.recent.length && pt > .5) start(); return; } if (phase === 'table') { if (pt > .7) start(); return; } if (phase !== 'try') return; down[d] = true; taps[by]++; act(d, late);
  }
  function release(d: Side, late: number, ok: boolean) { down[d] = false; if (phase === 'try') { a.release(d, abs(late) < .3 ? late * pace : 0, ok); drain(); } }
  function act(d: Side, late: number) {
    const air = a.phase === 'fly', t = a.press(d, abs(late) < .3 ? late : 0); drain(); if (!t) return; const b = air ? a.cheer : a.beat, k = KIND[t.kind]; tell(air && t.kind === 'first' ? '좋아!' : t.kind === 'perfect' && b.combo >= 8 ? `완벽! ${b.combo}번째` : k[0], k[1]);
    if (t.kind === 'same' || t.kind === 'fast') sfx.bad(); else { if (air) sfx.clap(4 + b.combo); else sfx.step(d === 'L'); if (t.kind === 'perfect') { sfx.ding(b.combo); pop = 1; } } buzz(t.kind === 'perfect' ? 18 : 8);
    if (t.kind !== 'same' && t.dt > 0) { list.push([clamp(t.dt / .5, .08, 1), t.kind]); if (list.length > 12) list.shift(); }
    if (!air && !calm && a.v > 2) for (let i = 0; i < (t.kind === 'perfect' ? 5 : 2); i++) drops.add({ x: X(a.x) - 8, y: gy - 3, vx: -60 - Math.random() * 120, vy: -30 - Math.random() * 90, fall: 260, life: .4, s: 4 + Math.random() * 4, c: t.kind === 'perfect' && i % 2 ? SUN : '#ffd9c2' });
  }
  function sparks(x: number, y: number, n: number, c: string, v = 1) { for (let k = 0; k < n; k++) { const q = Math.random() * TAU, p = (110 + Math.random() * 250) * v; drops.add({ kind: 'star', x, y, vx: cos(q) * p, vy: sin(q) * p, fall: 300, life: .4 + Math.random() * .35, s: 7 + Math.random() * 9, c: k % 3 ? c : '#fff', r: q }); } }
  function drain() { for (const n of a.notes.splice(0)) on(n); }
  function on(n: Note) {
    if (n.what === 'charge') { sfx.bow(); buzz(15); steady = false; tell('꾹...', INK); roar(.1); }
    if (n.what === 'off') {
      offAt = clock; list.length = 0; const ok = n.green && !a.foul, snug = n.gap < (jump ? .6 : 6); if (jump) { sfx.push(ok); sfx.whoosh(.8); } else sfx.shoot(); buzz(40); shake = .12; freeze = calm ? 0 : ok ? .07 : .03; roar(.6); if (a.foul) return;
      shout(ok ? snug ? jump ? '완벽한 발구름!' : '완벽한 던지기!' : '좋은 높이!' : n.angle < a.best ? '조금 낮았어!' : '조금 높았어!', ok ? TRACK : DULL); if (ok) { sparks(X(a.from) + 10, gy - base * .6, 16, SUN, 1.3); sfx.cheer(0); } tell(jump ? '닿을 때 함께!' : '같은 박자로 톡톡!', CORAL);
      if (jump) for (let k = 0; k < 9; k++) drops.add({ x: X(a.from), y: gy, vx: -40 - Math.random() * 130, vy: -Math.random() * 90, life: .4, s: 7, c: 'rgba(255,255,255,.85)' });
    }
    if (n.what === 'feet' && n.q) { shout(n.q > .85 ? '쭉! 완벽한 착지!' : n.q > .55 ? '좋은 착지!' : '착지!', n.q > .55 ? TRACK : BLUE); sfx.ding(n.q > .85 ? 20 : 8); buzz(40); sparks(X(a.dist), gy - 10, n.q > .85 ? 18 : 7, SUN, 1.3); }
    if (n.what === 'down') {
      landAt = clock; shake = jump ? .16 : .1; const x = X(a.dist); if (jump) { sfx.thud(false); sfx.splash(.4); } else sfx.hit(true); buzz(60);
      for (let k = 0; k < (jump ? 34 : 14); k++) { const q = -PI * (.12 + Math.random() * .76), v = (jump ? 120 : 70) + Math.random() * 230; drops.add({ x: x + (Math.random() - .3) * 26, y: gy, vx: cos(q) * v + (jump ? 60 : 0), vy: sin(q) * v, fall: 620, life: .5 + Math.random() * .4, s: 4 + Math.random() * 6, c: jump ? k % 3 ? '#ffe3a1' : '#f5c96f' : k % 2 ? '#6cc65e' : '#c99a62' }); }
    }
  }

  /* ----- 진행 ----- */
  /** 시범: 정답대로 눌러 주는 손. 조작판의 버튼도 함께 눌린다 */
  function bot() {
    const push = (d: Side) => { lit[d] = clock + .12; act(d, 0); };
    if (a.phase === 'run') {
      if (a.hold) { const s = a.hold.side; down[s] = true; if (a.needle() >= a.best || -a.x < E.edge + .12) { down[s] = false; a.release(s); drain(); tell('초록에서 떼기!', GREEN); botT = pt + .35; } else tell('꾹 누르고 있기', CORAL); }
      else if (a.x >= a.mark) { a.release('L'); a.release('R'); act(botN++ % 2 ? 'R' : 'L', 0); }
      else if (pt >= botT) { botT = pt + .23; const d: Side = botN++ % 2 ? 'R' : 'L'; push(d); a.release(d); a.v = max(a.v, 7); tell('번갈아 톡톡', INK); }
    } else if (a.phase === 'fly') { if (jump) { if (a.t >= a.airAt + a.air - .02 && a.feet === null) { push('L'); push('R'); } } else if (pt >= botT) { botT = pt + .23; push(botN++ % 2 ? 'R' : 'L'); } }
  }
  function update(dt: number) {
    clock += dt; shake = max(0, shake - dt); pop = max(0, pop - dt * 5); drops.step(dt); prepareSome(); if (say && clock - sayT > 3.2) say = ''; if (freeze > 0) { freeze -= dt; return; } pt += dt;
    if (phase === 'result') { if (clock - resAt > 4) { claps(0); roar(.1); } return; }
    if (party && party.t > party.limit - 5 && phase !== 'end') { report(true); over(); return; } // 너무 오래 걸리면 여기까지
    if (phase === 'demo') { if (pt > .7) { bot(); go(dt * (a.charging ? .5 : .85)); if (a.phase === 'done' && clock - max(landAt, offAt) > (jump ? 1.3 : 1)) start(); } return; }
    if (phase === 'try') {
      pace = mix(pace, a.charging && a.phase === 'run' ? .5 : 1, min(1, dt * 14)); go(dt * pace); const p = 1 - clamp(-a.x / 30, 0, 1); if (a.phase === 'run') { roar(.2 + .4 * p); claps(a.v > 5 && !a.charging ? .5 : 0); if (a.charging) { const ok = a.isGreen(a.needle()); if (ok && !steady) { sfx.ding(14); buzz(10); } steady = ok; } else if (a.x > -ZONE - 4 && clock > beatT) { beatT = clock + .45; sfx.heart(); } }
      if (a.phase === 'done' || (a.foul === 'fall' && clock - offAt > 1)) measured();
    } else if (phase === 'show') { glide(dt); if (pt > (mine.length === 3 ? 1.9 : 2.1)) { if (mine.length < 3) { phase = 'table'; pt = 0; round = min(3, mine.length + 1); wasPlace = rank(); sfx.ready(); rivals.forEach((n, i) => { if (n.marks[round - 1] === mark(i)) n.hop = clock; }); } else over(); } }
    else if (phase === 'table') { if (pt > 3) start(); }
    else if (phase === 'end' && pt > 2) results();
  }
  function go(dt: number) { for (let left = dt; left > 1e-6;) { const h = min(left, 1 / 120); left -= h; a.step(h); drain(); } ph += a.phase === 'run' ? (a.v * 1.75 + (a.v > .3 ? 2 : 0)) * dt : 0; pin = mix(pin, a.mark, min(1, dt * 5)); glide(dt); }
  /** 던진 뒤나 파울 뒤에 미끄러지며 멈춘다 */
  function glide(dt: number) { if (a.phase === 'run' || (jump && !a.foul)) return; const far = a.foul === 'fall' ? a.gap + .35 : a.foul === 'line' ? 1.6 : a.foul ? 0 : min(1.75, a.gap - .1); slideX += (far - slideX) * min(1, dt * 3.4); }
  function measured() {
    const m = a.mark100, was = my(), old = rank(); mine.push(m); report(mine.length === 3); phase = 'show'; pt = 0; down.L = down.R = false; claps(m === null ? 0 : .7);
    if (m === null) { big = a.foul === 'time' ? '시간 끝!' : '파울!'; bigAt = clock; word = ''; sfx.fall(); buzz(60); roar(.2); tip = a.foul === 'time' ? '번갈아 눌러 도움닫기!' : a.foul === 'fall' ? '빨간 칸에 닿기 전에 떼요' : a.late ? `${W0.board}에 닿기 전에 떼요` : `${jump ? '발구름판' : '빨간 칸'} 앞에서 꾹 눌러요`; talk(a.foul === 'fall' ? '멈추지 못하고 선을 넘었어요' : a.foul === 'time' ? '괜찮아요, 다음에 또!' : W0.out); return; }
    big = m2(m) + 'm!'; bigAt = clock; const now = rank(), better = m > was; roar(better ? .9 : .4);
    if (better && now < old) { sfx.cheer(1); talk(now === 1 ? '1등으로 올라섰습니다!' : `${old}등에서 ${now}등으로!`); } else { sfx.cheer(0); talk(better ? '내 기록이 늘었습니다!' : was ? '아까보다는 짧았어요' : '좋은 도전이었습니다!'); } if (now === 1 && better) { sfx.cheer(2); drops.paper(SH, 40); }
    // 가장 많이 놓친 것 하나만 알려 준다
    const p = a.power, full = reach(ev, p, a.best, a.best), loss: [number, string][] = [[full - a.base, a.angle < a.best ? '조금 더 오래 꾹!' : '조금 더 일찍 떼요'], [jump ? a.gap : max(0, a.gap - 3) * .7, jump ? '발구름판에 더 바짝 붙어요' : '빨간 칸 바로 앞에서!'], [(reach(ev, .95, a.best, a.best) - full) * .8, '똑같은 박자로 달려요'], [jump ? .4 * (1 - (a.feet ?? 0)) : full * .09 * (1 - a.push) * .7, jump ? '닿을 때 두 버튼 함께!' : '나는 동안 같은 박자로 톡톡!']];
    const worst = loss.sort((x, y) => y[0] - x[0])[0]; tip = worst[0] < (jump ? .22 : 2) ? '거의 완벽해요!' : worst[1]; tipC = worst[0] < (jump ? .22 : 2) ? GREEN : INK;
  }
  function over() { phase = 'end'; pt = 0; round = 3; const p = rank(), b = my(); big = b ? p + '등!' : '수고했어요!'; bigAt = clock; word = ''; claps(1); if (p === 1 && b && !party) { talk(W0.win); sfx.win(); drops.paper(SH); shake = .15; roar(.9); } else { talk(b ? '끝까지 멋진 도전이었습니다!' : '다음에는 꼭 성공!'); sfx.done(); } }
  const order = () => [{ id: '', name: nick(), look: me, me: true, npc: false, fin: true, m: my() }, ...rivals.map((n, i) => ({ id: n.id, name: n.name, look: n.look, me: false, npc: n.npc, fin: n.fin, m: mark(i) }))].sort((x, y) => y.m - x.m || Number(y.me) - Number(x.me));
  function live() { const T = order(), b = my(); res!.rows = T.map(x => ({ name: x.name, look: x.look, me: x.me, npc: x.npc, out: !x.m, score: x.fin || !party ? x.m ? m2(x.m) + 'm' : '기록 없음' : (x.m ? m2(x.m) + 'm ' : '') + party.wait(x.id) })); res!.place = T.findIndex(x => x.me) + 1; if (party) res!.title = `${party.group ? party.group + ' ' : ''}${b ? `${res!.place}등, ${m2(b)}m` : '기록 없음'}`; }
  function results() {
    const b = my(), by = taps.touch >= taps.key ? 'touch' : 'key', old = R.best[by], notes: string[] = [], place = order().findIndex(x => x.me) + 1;
    if (b) { if (old === null) { notes.push('첫 기록이 생겼어요!'); R.best[by] = b; } else if (b > old + .004) { notes.push(`내 기록 깨기 메달! ${m2(b - old)}m 늘었어요.`); R.best[by] = b; } else notes.push(`내 최고 기록은 ${m2(old)}m.`); R.recent = [...R.recent, b].slice(-5); const word = klass.record(ev, b); if (word) notes.unshift(word); }
    if (!party && place === 1 && b && !R.badges.includes(st)) { R.badges.push(st); notes.unshift(S.badge + ' 뱃지를 땄어요!'); } else if (place > 1) notes.push(b ? jump ? '발구름판에 바짝, 바늘은 초록에서!' : '빨간 칸 앞에서, 바늘은 초록에서!' : jump ? '발구름판을 넘기 전에 손을 떼요.' : '빨간 칸을 밟기 전에 손을 떼요.');
    const up = !party && place <= 3 && b && st < 2 ? st + 1 : st; phase = 'result'; resAt = clock; big = ''; roar(.25);
    res = { title: b ? `${S.name} ${place}등, ${m2(b)}m` : `${S.name}, 기록 없음`, notes, place, next: up !== st ? FIELD_STAGES[ev][up].name + '으로!' : '한 판 더!', age: 0, clock: 0, kit: 'track', party, rows: [] }; live(); if (!party) R.stage = up; store(); party?.done();
  }

  /* ----- 카메라와 경기장 ----- */
  const X = (x: number) => view.W / 2 + (x - cam.x) * cam.s, Y = (y: number) => gy + (cam.y - y) * cam.s;
  /** 멀리뛰기 선수의 발, 창의 가운데 자리 */
  const at = (k = a.k) => ({ x: mix(-a.gap, a.dist, k), y: arc(ev, a.dist, a.angle, k) });
  const flying = () => a.phase === 'fly' && a.foul !== 'fall', landed = () => a.airAt > 0 && !a.foul && (a.k >= 1 || a.phase === 'done');
  function aim(dt: number) {
    const { W } = view, room = W / base, p = at(); let s = base, x = a.x + room * .17, y = 0; if (a.phase === 'run') x = min(x, jump ? 1.2 : .5); else if (a.foul === 'time') x = a.x + room * .17; else if (a.foul) x = jump ? 1 : .5;
    if (flying() || landed()) { if (jump) x = max(1.2, p.x - room * .06); else { const f = landed() ? 1 : clamp((clock - offAt) / .5, 0, 1), near = ease((a.k - .82) / .18); s = base * mix(mix(1, .42, ease(f)), .72, near); x = p.x + W / s * mix(.05, -.04, near); y = max(0, p.y - (gy - top - 62) / s); } }
    const jumpTo = !cam.s, k = jumpTo ? 1 : 1 - Math.exp(-dt * (jump ? 5 : a.phase === 'run' ? 9 : 7)); if (a.phase === 'run' && !jumpTo) cam.x += a.v * dt * (x < (jump ? 1.2 : .5) ? 1 : 0); cam.s = mix(cam.s, s, k); cam.x = mix(cam.x, x, k); cam.y = mix(cam.y, y, k);
  }
  function hall(A: Area) {
    const { W } = view, z = cam.s / base || 1, lift = cam.y * cam.s, hz = gy - base * TALL * (.34 + .3 * z) + lift * .75, sky = g.createLinearGradient(0, min(0, lift * .3 - 40), 0, max(hz, 60)); for (const [i, c] of (jump ? ['#5ab8f5', '#a9defb', '#ffe9c4'] : ['#39a6ef', '#8fd6fb', '#e2f6ff']).entries()) sky.addColorStop(i / 2, c); g.fillStyle = sky; g.fillRect(-60, -60, W + 120, SH + 120);
    g.fillStyle = 'rgba(255,255,255,.92)'; for (let k = 0; k < 6; k++) { const m = W + 320, x = ((k * 353 - cam.x * cam.s * .06) % m + m) % m - 160, y = SH * (.1 + .09 * (k % 3)) + lift * .35, r = SH * (.035 + .012 * (k % 2)); g.beginPath(); g.ellipse(x, y, r * 2.5, r * .8, 0, 0, 7); g.ellipse(x + r * .5, y - r * .55, r * 1.25, r, 0, 0, 7); g.fill(); }
    g.fillStyle = jump ? '#a9d9a4' : '#93d3a2'; g.beginPath(); g.moveTo(-10, hz + 9); for (let x = -10; x <= W + 20; x += 14) g.lineTo(x, hz - SH * (.2 + .05 * sin((x + cam.x * cam.s * .12) / W * 6 + 1))); g.lineTo(W + 10, hz + 9); g.fill();
    const h = SH * .23 * (.55 + .45 * z), tw = h * 4, loud = clock - landAt < 2 || phase === 'end' || a.v > 6, f = A.crowd[floor(clock * (loud ? 7 : 2)) % 2], off = -cam.x * cam.s * .4; for (let x = (off % tw + tw) % tw - tw; x < W; x += tw) g.drawImage(f, x, hz - h * .95, tw + 1, h);
    g.fillStyle = '#fff'; g.fillRect(-60, hz - 4, W + 120, 5); const q = g.createLinearGradient(0, hz, 0, SH); q.addColorStop(0, '#93df7a'); q.addColorStop(1, '#63c45a'); g.fillStyle = q; g.fillRect(-60, hz, W + 120, SH - hz + 80);
    const wide = 5, x0 = floor((cam.x - W / cam.s / 2) / wide / 2) * wide * 2; g.fillStyle = 'rgba(255,255,255,.13)'; for (let x = x0; X(x) < W + 200; x += wide * 2) { const u = X(x), b = X(x + wide); g.beginPath(); g.moveTo(mix(W / 2, u, .75), hz); g.lineTo(mix(W / 2, b, .75), hz); g.lineTo(mix(W / 2, b, 1.25), SH + 60); g.lineTo(mix(W / 2, u, 1.25), SH + 60); g.fill(); } return hz;
  }
  /** 바닥에 놓인 띠. 원근 때문에 뒤쪽이 왼쪽으로 조금 기운다 */
  const back = () => base * .26 * (cam.s / base), front = () => base * .2 * (cam.s / base), slant = () => cam.s * .2;
  function slab(x0: number, x1: number, c: string, b = back(), f = front()) { const y = Y(0), l = max(X(x0), -90), r = min(X(x1), view.W + 90), k = slant(); if (r <= l) return; g.fillStyle = c; g.beginPath(); g.moveTo(l + k * b / back(), y - b); g.lineTo(r + k * b / back(), y - b); g.lineTo(r - k * f / front(), y + f); g.lineTo(l - k * f / front(), y + f); g.fill(); }
  function ground() {
    const end = jump ? .1 : 0; slab(-60, jump ? 1 : 0, '#d9543f', back() * 1.12, front() * 1.3); slab(-60, jump ? 1 : 0, '#ff8565'); g.fillStyle = 'rgba(255,255,255,.9)'; const e = X(jump ? 1 : 0); for (const [y, d] of [[Y(0) - back(), 1], [Y(0) + front() - 3, -1]]) g.fillRect(-60, y, max(0, e + slant() * d + 60), 3);
    // 꾹 누를 수 있는 구간: 앞으로 가라는 화살 무늬
    for (let x = -ZONE + 1; x < -E.edge - .9; x += 1.1) { const u = X(x), y = Y(0), w = cam.s * .28, on = !calm && (floor(clock * 7) - floor(x / 1.1)) % 5 === 0; g.fillStyle = on ? '#fff' : 'rgba(255,224,130,.85)'; const b = back() * .72, f = front() * .72; g.beginPath(); g.moveTo(u + b * .4, y - b); g.lineTo(u + w + b * .4, y - b); g.lineTo(u + w * 2, y); g.lineTo(u + w - f * .4, y + f); g.lineTo(u - f * .4, y + f); g.lineTo(u + w, y); g.fill(); }
    if (jump) {
      slab(1, 9.5, '#c98f4e', back() * 1.55, front() * 1.9); slab(1.12, 9.38, '#f7d58c', back() * 1.4, front() * 1.55); slab(1.12, 9.38, 'rgba(255,240,200,.55)', back() * 1.4, -back() * .8); g.fillStyle = 'rgba(190,130,50,.28)'; for (let k = 0; k < 46; k++) { const u = X(1.3 + (k * 37 % 79) / 10), y = Y(0) + (k * 53 % 40 - 22) / 40 * back() * 1.7; g.beginPath(); g.ellipse(u, y, 3.4, 1.6, 0, 0, 7); g.fill(); }
      slab(-.55, 0, '#ffffff'); slab(0, end + .06, '#ff3b30'); for (let m = 2; m < 9; m++) { const u = X(m), y = Y(0) + front() * 1.9; g.fillStyle = '#fff'; g.fillRect(u - slant() - 1.5, y - 7, 3, 9); text(m + 'm', u - slant(), y + 13, 14, '#fff', 'center', 2); }
    } else {
      slab(-E.edge, 0, '#ff3b30'); for (let k = 0; k < 4; k++) slab(-E.edge + k * .5, -E.edge + k * .5 + .22, '#ff8a80'); slab(0, .16, '#ffffff', back() * 1.5, front() * 1.7);
      for (let m = 10; m <= 90; m += 5) { const u = X(m); if (u < -80 || u > view.W + 80) continue; const ten = m % 10 === 0, k = slant() * 2.2, b = back() * 2.1, f = front() * 2.4; g.strokeStyle = ten ? 'rgba(255,255,255,.95)' : 'rgba(255,255,255,.4)'; g.lineWidth = ten ? 5 : 3; g.beginPath(); g.moveTo(u + k, Y(0) - b); g.quadraticCurveTo(u + k * .4, Y(0), u - k, Y(0) + f); g.stroke(); if (ten) text(m + 'm', u - k - 6, Y(0) + f + 13, clamp(cam.s * .5, 16, 24), '#fff', 'center', 2); }
    }
  }
  /** 상대의 기록에 꽂힌 깃발. 다음에 넘을 깃발만 크게, 이름과 함께 */
  function pegs() {
    const k = goal(), one = (m: number, c: string, name: string, tall: number) => { const x = X(m), y = Y(0) - back() * .7; if (!m || x < -80 || x > view.W + 80) return; g.fillStyle = '#fff'; g.fillRect(x - 1.5, y - tall, 3, tall); const w = calm ? 0 : sin(clock * 6 + m) * 2.5; g.fillStyle = c; g.beginPath(); g.moveTo(x + 1, y - tall); g.lineTo(x + tall * .5, y - tall * .8 + w); g.lineTo(x + 1, y - tall * .58); g.fill(); if (name) { const f = 15, bw = width(name, f) + 18; box(x - bw / 2, y - tall - 27, bw, 24, 12, name.startsWith('내') ? SUN : '#fff', 2); text(name, x, y - tall - 14, f, INK, 'center'); } };
    rivals.forEach((n, i) => { if (i !== k) one(mark(i), n.look.shirt, '', 26); }); if (my() && phase !== 'end' && !(phase === 'show' && mine[mine.length - 1] === my())) one(my(), SUN, '내 기록', 30); if (k >= 0) one(mark(k), rivals[k].look.shirt, `${rivals[k].name} ${m2(mark(k))}`, 56);
  }
  function kid(l: Look, x: number, y: number, h: number, pose: Pose, p: number, f: Face, rot = 0, flip = false) { g.save(); g.translate(x, y); g.scale(cam.s / base, cam.s / base); if (rot) g.rotate(rot); athlete(l, 0, 0, h * base, pose, p, f, flip, 'track'); g.restore(); }
  function shadow(x: number, y: number, w: number, al = .24) { g.fillStyle = `rgba(110,40,20,${al})`; g.beginPath(); g.ellipse(x, y, w * cam.s, w * .2 * cam.s, 0, 0, 7); g.fill(); }
  function friends() { rivals.forEach((n, i) => { const x = X((jump ? [-9.5, -8.2, -6.9, -5.6, -4.3, -15, -16.4] : [-13, -11.7, -10.4, -9.1, -7.8, -6.5, -5.2])[i]) + slant() * 2, y = Y(0) - back() * 1.75; if (x < -60 || x > view.W + 60) return; const joy = clock - landAt < 1.8 || clock - n.hop < 2 || (a.phase === 'run' && a.v > 5.5); shadow(x, y, .3, .16); kid(n.look, x, y, 1.25, joy ? 'cheer' : 'stand', joy ? clock * 6 + i * 1.3 : 0, joy ? 'joy' : 'go'); }); }
  function hero() {
    const y0 = Y(0), H0 = TALL; let x = a.x, y = 0, pose: Pose = 'run', p = ph, f: Face = 'go', rot = 0; const up = a.airAt > 0 && a.phase !== 'run';
    if (a.phase === 'run' && a.v < .4) pose = 'stand'; else if (a.phase === 'run' && !jump) pose = a.charging ? 'pull' : 'carry';
    if (up && !a.foul && jump) { // 뛰어오르고, 다리를 뻗고, 내려앉는다
      const q = at(); x = q.x; y = q.y; const k = a.k, age = clock - landAt; pose = 'jump'; p = k < .5 ? .35 * k / .5 : .35 + .4 * ease((k - .5) / .32); if (a.feet !== null && k < 1) p = .75; if (!calm) rot = -.12 * (1 - k * 1.6);
      if (landed() && age < 9) { const bad = a.feet === 0; pose = 'land'; rot = 0; y = 0; if (bad) { p = shape(age < .12 ? 1 : 4); f = 'ouch'; } else { p = shape(age < .3 ? 1 : age < .5 ? 2 : 3); f = age > .3 ? 'joy' : 'go'; } }
    } else if (up) { // 던진 뒤, 또는 파울
      x = (a.foul === 'line' || a.foul === 'time' ? a.x : -a.gap) + slideX; const age = clock - offAt; if (!jump && offAt > 0 && age < .5) { pose = 'javelin'; p = .52 + age * .96; } else if (a.foul === 'fall') { pose = 'javelin'; p = 1; f = 'ouch'; rot = sin(clock * 13) * .12 * max(0, 1.4 - age); } else if (a.foul) { pose = 'stand'; f = 'ouch'; if (a.foul === 'line' && slideX < 1.4) { pose = jump ? 'run' : 'carry'; p = ph += .18; } } else { pose = clock - landAt < 9 ? 'cheer' : 'stand'; p = clock * 6; f = 'joy'; }
    }
    if (phase === 'end' && my()) { pose = 'cheer'; p = clock * 7; f = 'joy'; }
    const sx = X(x), sy = Y(y), k = clamp(1 - y / 2.6, .35, 1), hh = H0 * cam.s; shadow(sx, y0, .42 * k); const held = !jump && (a.phase === 'run' || a.foul === 'line' || a.foul === 'time');
    if (a.phase === 'run' && a.v > 5.2) { g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 3; for (let i = 0; i < 4; i++) { const o = (clock * 9 + i * 1.7) % 3; g.beginPath(); g.moveTo(sx - hh * (.35 + o * .28), sy - hh * (.15 + i * .2)); g.lineTo(sx - hh * (.6 + o * .28), sy - hh * (.15 + i * .2)); g.stroke(); } }
    if (held) { if (pose === 'stand') spear(sx - hh * .16, sy - hh * .42, 80 * RAD, hh * 1.25, hh * .022); else if (pose === 'pull') spear(sx - hh * .27, sy - hh * .6, a.needle() * RAD, hh * 1.4, hh * .022, .36); else if (pose === 'carry') spear(sx - hh * .05, sy - hh * .77, .12 + sin(ph * 2) * .02, hh * 1.4, hh * .022); }
    if (up && jump && !a.foul && !landed() && !calm) { g.strokeStyle = '#fff'; g.lineCap = 'round'; for (let i = 1; i < 12; i++) { const m = at(max(0, a.k - i * .035)), n = at(max(0, a.k - (i - 1) * .035)); g.globalAlpha = (1 - i / 12) * .7; g.lineWidth = hh * .16 * (1 - i / 14); g.beginPath(); g.moveTo(X(m.x), Y(m.y) - hh * .35); g.lineTo(X(n.x), Y(n.y) - hh * .35); g.stroke(); } g.globalAlpha = 1; }
    kid(me, sx, sy, H0, pose, p, f, rot); if (a.phase === 'run' && a.charging) fan(sx + hh * .12, sy - hh * .5, hh * 1.05);
    else if (a.phase === 'run') { const ty = sy - hh * 1.2 - (held ? hh * .08 : 0) + (calm ? 0 : sin(clock * 5) * 2); g.fillStyle = SUN; g.strokeStyle = '#fff'; g.lineWidth = 4; g.lineJoin = 'round'; g.beginPath(); g.moveTo(sx - 9, ty); g.lineTo(sx + 9, ty); g.lineTo(sx, ty + 11); g.closePath(); g.stroke(); g.fill(); }
  }
  /** 높이 부채: 바늘이 초록 칸에 왔을 때 떼면 가장 멀리 간다 */
  function fan(x: number, y: number, r: number) {
    const n = a.needle(), ok = a.isGreen(n), wedge = (p: number, q: number, c: string, z: number) => { g.fillStyle = c; g.beginPath(); g.moveTo(x, y); g.arc(x, y, z, -q * RAD, -p * RAD); g.closePath(); g.fill(); };
    wedge(-3, TOP + 3, 'rgba(255,255,255,.88)', r); wedge(a.best - E.green, a.best + E.green, ok ? '#2fd070' : '#8be0a8', r * (ok ? 1.12 : 1)); g.lineCap = 'round'; const c = cos(n * RAD) * r * 1.08, s = -sin(n * RAD) * r * 1.08; for (const [w, col] of [[11, '#fff'], [6, ok ? '#1c8a4a' : CORAL]] as [number, string][]) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(x + c, y + s); g.stroke(); } g.fillStyle = INK; g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill();
  }
  /** 꾹 누르기 시작할 자리 */
  function here() {
    if (a.phase !== 'run' || a.charging || phase === 'show') return; const x = X(pin), y = Y(0), past = a.x > pin, u = calm ? 0 : abs(sin(clock * 5)) * 5, px = clamp(base * .42, 20, 30), w = width('꾹!', px) + px, roof = view.t + 8 + clamp(view.W * .026, 18, 28) + 18 + clamp(view.W * .022, 15, 22) + 12, ty = max(y - base * TALL * 1.42, roof + px * .7 + 12) - u; /* 위쪽 말풍선을 가리지 않는다 */ if (x > view.W + 60) return;
    slab(pin - .16, pin + .16, past ? CORAL : SUN); g.globalAlpha = .55; g.fillStyle = past ? CORAL : SUN; g.fillRect(x - 2.5, ty + px, 5, y - ty - px); g.globalAlpha = 1; box(x - w / 2, ty - px * .7, w, px * 1.6, px, past ? CORAL : SUN, 4); text('꾹!', x, ty + px * .13, px, past ? '#fff' : INK, 'center');
  }
  let trail: { x: number; y: number }[] = [];
  function lance() {
    if (jump || a.airAt <= 0 || a.foul) { trail = []; return; } const k = a.k, p = at(), n = at(min(1, k + .01)), m = at(max(0, k - .01)), ang = atan2((n.y - m.y) * 1.25, n.x - m.x), len = max(cam.s * 2.4, 74), w = clamp(cam.s * .05, 3.4, 6);
    const x = X(p.x), y = Y(p.y); if (k < 1) { trail.push({ x: p.x, y: p.y }); if (trail.length > 26) trail.shift(); shadow(x, Y(0), 1, .18 * (1 - min(.7, p.y / 14))); const c = a.cheer.combo >= 8 ? SUN : '#fff'; if (!calm) for (let i = 1; i < trail.length; i++) { const q = i / trail.length; g.globalAlpha = q * .75; g.strokeStyle = i % 2 && a.cheer.combo > 3 ? c : '#fff'; g.lineWidth = q * (5 + a.push * 9); g.beginPath(); g.moveTo(X(trail[i - 1].x), Y(trail[i - 1].y)); g.lineTo(X(trail[i].x), Y(trail[i].y)); g.stroke(); } g.globalAlpha = 1; spear(x, y, ang, len, w, .5); return; }
    const age = clock - landAt, wob = calm ? 0 : sin(age * 46) * .13 * max(0, 1 - age * 1.7); shadow(x - len * .25, Y(0), 1, .22); spear(x, y + 5, -38 * RAD + wob, len, w, 1);
  }

  /* ----- 조작판 가운데 ----- */
  /** 좁으면 두 줄로 나눠 쓴다. y는 가운데 */
  function lines(s: string, x: number, y: number, px: number, w: number, c: string) { let cut = -1; if (width(s, px) > w) for (let i = 0; i < s.length; i++) if (s[i] === ' ' && (cut < 0 || abs(i - s.length / 2) < abs(cut - s.length / 2))) cut = i; if (cut < 0) { text(s, x, y, px, c, 'center', 0, w); return; } text(s.slice(0, cut), x, y - px * .62, px, c, 'center', 0, w); text(s.slice(cut + 1), x, y + px * .62, px, c, 'center', 0, w); }
  function panel(x: number, y: number, w: number, h: number) {
    if (h > w * 1.5) { y += (h - w * 1.5) / 2; h = w * 1.5; } const cx = x + w / 2, px = clamp(w * .1, 16, 27), chip = clamp(h * .2, 22, 34), cy = y + h - chip, H = h - chip - 8, cw = (w - 8) / 3;
    for (let i = 0; i < 3; i++) { const m = mine[i], now = phase === 'try' && i === mine.length, b = m !== undefined && m !== null && m === my(); box(x + i * (cw + 4), cy, cw, chip, 11, now ? INK : b ? SUN : '#fff'); text(m === undefined ? now ? '지금' : String(i + 1) : m === null ? '파울' : m2(m), x + i * (cw + 4) + cw / 2, cy + chip / 2 + 1, min(chip * .62, 18), now ? '#fff' : m === null || m === undefined ? '#8fa3c9' : INK, 'center', 0, cw - 6); }
    const two = (s: string, t: string, c = INK, d = DULL) => { text(s, cx, y + H * .42, px * 1.45, c, 'center', 0, w); lines(t, cx, y + H * .42 + px * (width(t, px * .82) > w ? 2.1 : 1.6), px * .82, w, d); };
    if (phase === 'table') { two('순위표', '누르면 바로 다음!'); return; } if (phase === 'show' || phase === 'end') { const t = phase === 'end' ? '수고했어요!' : tip, col = phase === 'show' && mine[mine.length - 1] === null ? CORAL : tipC; lines(t, cx, y + H * .5, px * 1.15, w, col); return; }
    if (flying()) {
      if (jump) { const e = max(0, a.airAt + a.air - a.t), z = min(w * .22, H * .3), q = y + H * .42; g.fillStyle = TRACK; g.beginPath(); g.arc(cx, q, z * .55, 0, 7); g.fill(); g.strokeStyle = e < .1 ? CORAL : '#fff'; g.lineWidth = 7; g.beginPath(); g.arc(cx, q, z * (.55 + min(1, e) * .8), 0, 7); g.stroke(); text('닿을 때 함께!', cx, y + H - px * .3, px * .9, INK, 'center', 0, w); }
      else { const bh = clamp(H * .24, 16, 32), by = y + H * .42; text('응원해서 밀어 주자!', cx, y + px * .7, px * .9, INK, 'center', 0, w); box(x, by, w, bh, bh / 2, '#fff'); if (a.push > .04) box(x + 4, by + 4, max(bh - 8, (w - 8) * a.push), bh - 8, bh / 2, a.push > .6 ? TRACK : SUN); text(judge, cx, by + bh + px * .8, px, jc, 'center', 0, w); } return;
    }
    if (a.phase === 'run' && a.charging) { const n = a.needle(), ok = a.isGreen(n); two(ok ? '지금 떼기!' : n < a.best ? '꾹...' : '너무 높아!', '바늘이 초록일 때 떼기', ok ? GREEN : INK); return; }
    if (a.phase === 'run' && a.inZone && a.x > a.mark - 1.2) { two('꾹 누르기!', jump ? '발구름 준비! 아무 버튼이나' : '던질 준비! 아무 버튼이나', CORAL); return; }
    if (a.phase === 'run' && a.v < .4) { two('도움닫기!', tip || '번갈아 톡톡, 똑같은 박자로', CORAL, tip ? INK : DULL); return; }
    if (H > 78) bars(list, a.beat.q, judge, jc, x, y, w, H); else { text(judge, cx, y + H * .3, px * 1.1, jc, 'center', 0, w); box(x, y + H * .62, w, 14, 7, '#fff'); box(x, y + H * .62, max(14, w * a.v / MAXV), 14, 7, TRACK); }
  }
  /** 도전 사이의 순위표 */
  function table() {
    const { W } = view, k = calm ? 1 : ease(pt / .25), T = [{ name: nick(), c: me.shirt, now: mine[mine.length - 1], best: my(), me: true }, ...rivals.map((n, i) => ({ name: n.name, c: n.look.shirt, now: n.marks[round - 1], best: mark(i), me: false }))].sort((p, q) => q.best - p.best || Number(q.me) - Number(p.me)), w = min(W - 24, 440), h = min(SH - top - 6, 8 * 34 + 46), x = W / 2 - w / 2, y = top + (SH - top - h) / 2 + (1 - k) * 40, lh = (h - 40) / 8;
    g.globalAlpha = k; g.fillStyle = 'rgba(30,60,120,.22)'; g.fillRect(0, 0, W, SH); box(x, y, w, h, 22, '#fff', 5); const f = min(18, lh * .74); text(`${wasPlace}등! ${mine.length === 2 ? '마지막 도전만 남았어요' : '아직 두 번 남았어요'}`, x + 16, y + 19, 18, CORAL, 'left', 0, w - 130); text('방금', x + w - 92, y + 19, 14, DULL, 'right'); text('최고', x + w - 16, y + 19, 14, DULL, 'right');
    T.forEach((r, i) => { const q = y + 34 + i * lh, m = q + lh / 2 + 1, late = calm ? 1 : clamp(pt * 5 - i * .35, 0, 1); if (r.me) box(x + 8, q, w - 16, lh, 9, '#ffe08a'); g.globalAlpha = k * late; text(String(i + 1), x + 18, m, f, INK); g.fillStyle = r.c; g.beginPath(); g.arc(x + 46, m - 1, f * .4, 0, 7); g.fill(); text(r.name, x + 60, m, f, INK); text(r.now === undefined ? '도전 중' : r.now === null ? '파울' : m2(r.now), x + w - 92, m, f * .9, r.now == null ? '#b3bfdc' : r.now === r.best ? CORAL : DULL, 'right'); text(r.best ? m2(r.best) : '-', x + w - 16, m, f, INK, 'right'); g.globalAlpha = k; }); g.globalAlpha = 1;
  }
  function draw(A: Area) {
    const { W, H, D } = view, land = W > H; if (phase === 'result') { SH = A.SH + A.PAD; gy = SH * .8; top = 0; base = cam.s = min(SH * .3, W * .2) / TALL; cam.x = jump ? 3 : 20; cam.y = 0; hall(A); ground(); if (party) live(); res!.age = clock - resAt; res!.clock = clock; podium(res!, leave, again); drops.draw(true); return; }
    SH = A.SH; top = view.t + clamp(W * .026, 18, 28) + 26; gy = land ? SH * .84 : SH * .8; base = min((SH - top) * (land ? .5 : .3), W * .22) / TALL; const id = [W, H, D].map(n => n.toFixed(2)).join();
    if (id !== form) { form = id; cam.s = 0; const run: Pose[] = jump ? ['run'] : ['carry', 'pull'], one = (l: Look, p: Pose, q: number, f: Face, z = TALL): [Look, Pose, number, Face, number] => [l, p, q, f, D * z]; prepareList([...run.flatMap(p => Array.from({ length: 16 }, (_, n) => one(me, p, shape(n), 'go'))), one(me, 'stand', 0, 'go'), ...Array.from({ length: jump ? 13 : 9 }, (_, n) => one(me, ev, (jump ? n : n + 8) / 16, 'go')), ...(jump ? [one(me, 'land', shape(1), 'go'), one(me, 'land', shape(3), 'joy'), one(me, 'land', shape(4), 'ouch')] : []), ...rivals.flatMap(n => [one(n.look, 'stand', 0, 'go', 1.25), ...Array.from({ length: 16 }, (_, q) => one(n.look, 'cheer', shape(q), 'joy', 1.25))])].reverse(), base, 'track'); }
    const was = cam.x, zoom = cam.s; aim(min(.05, max(0, clock - seen))); seen = clock; if (zoom) drops.shift((was - cam.x) * cam.s);
    g.save(); g.beginPath(); g.rect(0, 0, W, SH); g.clip(); if (shake > 0 && !calm) g.translate((Math.random() - .5) * 11, (Math.random() - .5) * 11); hall(A); friends(); ground(); pegs(); if (!jump && phase !== 'demo') { const x = X(-1) + slant() * 2, y = Y(0) - back() * 1.6; if (x > -90 && x < W + 90) flag(x, y - base * 2.1 * (cam.s / base), base * .8 * (cam.s / base), a.wind * 1.3, clock, TRACK, base * 2.1 * (cam.s / base)); }
    here(); hero(); lance(); drops.draw(false); g.restore();
    topBar(flying() ? m2(max(0, at().x)) : m2(phase === 'show' && mine[mine.length - 1] ? mine[mine.length - 1]! : my()), phase === 'demo' ? '시범' : rank() + '등', [...rivals.map((n, i) => ({ p: mark(i) / LONG, c: n.look.shirt })), { p: my() / LONG, c: me.shirt, me: true }], [], flying() && a.k < .8 && phase === 'try' ? '' : say);
    if (phase === 'table') table(); const z = clock - wordAt; if (word && z < 1 && phase !== 'end' && phase !== 'show') { const k = z < .18 && !calm ? .5 + z / .18 * .65 : 1 + max(0, .15 - (z - .18)); let px = clamp(W * .045, 24, 50); px = min(px, W * .8 / (width(word, px) / px + 1)) * k; const w = width(word, px) + px, y = top + px * (land ? .8 : 1.7), wx = land ? max(w / 2 + 10, W * .2) : W / 2; g.globalAlpha = clamp((1 - z) * 4, 0, 1); box(wx - w / 2, y - px * .8, w, px * 1.6, px, wordC, 5); text(word, wx, y + 1, px, '#fff', 'center'); g.globalAlpha = 1; }
    const b = clock - bigAt, early = phase === 'try'; if (big && (phase === 'show' || phase === 'end' || (early && b < 1.1 && a.v < 3))) {
      const px = clamp(W * (early ? .05 : .075), early ? 28 : 36, early ? 46 : 78) * (calm ? 1 : 1 + max(0, .2 - b) * 2), w = width(big, px) + px * 1.1, x = land ? early ? W * .7 : max(w / 2 + 12, W * .24) : W / 2, y = top + (SH - top) * (land ? early ? .3 : .3 : early ? .2 : .22), out = phase === 'show' && mine[mine.length - 1] === null; g.globalAlpha = early ? clamp((1.1 - b) * 5, 0, 1) : 1; box(x - w / 2, y - px * .8, w, px * 1.6, px, early ? INK : out ? DULL : TRACK, 6); text(big, x, y + 2, px, '#fff', 'center'); g.globalAlpha = 1;
    }
    const n = a.phase === 'run' ? a.beat : a.cheer, zone = a.phase === 'run' && (a.charging || (a.inZone && a.x > a.mark - 1.2)), on = phase === 'try' || phase === 'demo', both = on && (zone || (jump && flying())), next: Side | null = on && !both && (a.phase === 'run' || (!jump && flying())) ? n.last === 'L' ? 'R' : n.last === 'R' ? 'L' : clock * 4 % 2 < 1 ? 'L' : 'R' : null;
    pads(A, { L: lit.L > clock || down.L, R: lit.R > clock || down.R, next, both, word: zone ? a.charging && a.isGreen(a.needle()) ? '떼기!' : '꾹!' : undefined, clock, pop }, panel); drops.draw(true);
  }
  sfx.ready(); roar(.25); claps(0); if (phase === 'demo') talk('먼저 시범을 봐요!'); else opening();
  // 자동 시험용 빌드에서만 지금 상태를 알려 준다
  if (import.meta.env.PUBLIC_PROBE) (window as unknown as { __field: () => unknown }).__field = () => ({ phase, run: a.phase, x: a.x, v: a.v, mark: a.mark, needle: a.needle(), best: a.best, charging: a.charging, left: a.airAt + a.air - a.t, n: mine.length, mine, foul: a.foul, power: a.power, angle: a.angle, feet: a.feet, push: a.push, rank: rank() });
  return { get playing() { return phase !== 'result'; }, press, release, update, draw };
}

const look = (ev: Event, id: string) => NPC[ev].find(n => n.id === id)!.look;
export const JUMP: Sport = {
  id: 'jump', name: '멀리뛰기', ask: '누구랑 겨룰래?', colors: ['#bfe9ff', '#6cc3f3'], kit: 'track', pose: 'jump', rivals: [['cub', 'deer'], ['rabbit', 'roo'], ['champ']].map(a => a.map(i => look('jump', i))), make: (leave, again, party) => field('jump', leave, again, party), board: { full: 7.5, text: n => n.value ? m2(n.value) + 'm' + (n.fin ? '' : ' …') : n.fin ? '기록 없음' : '하는 중', order: scoreOrder },
  ph: ck => { const t = ck * .55 % 1; return t < .45 ? .3 : min(.75, .3 + (t - .45) * 1.6); }, art: (w, h) => { g.fillStyle = '#f7d58c'; g.fillRect(0, h * .86, w, h); g.fillStyle = '#ff8565'; g.fillRect(0, h * .86, w * .2, h); g.fillStyle = '#fff'; g.fillRect(w * .2, h * .86, w * .06, h); g.strokeStyle = '#fff'; g.lineWidth = 4; g.lineCap = 'round'; g.setLineDash([2, 11]); g.beginPath(); g.moveTo(w * .3, h * .8); g.quadraticCurveTo(w * .58, h * -.1, w * .86, h * .8); g.stroke(); g.setLineDash([]); }
};
export const JAVELIN: Sport = {
  id: 'javelin', name: '창던지기', ask: '누구랑 겨룰래?', colors: ['#fff0a8', '#ffc24d'], kit: 'track', pose: 'javelin', rivals: [['candy', 'plane'], ['sling', 'rocket'], ['champ']].map(a => a.map(i => look('javelin', i))), make: (leave, again, party) => field('javelin', leave, again, party), board: { full: 72, text: n => n.value ? m2(n.value) + 'm' + (n.fin ? '' : ' …') : n.fin ? '기록 없음' : '하는 중', order: scoreOrder },
  ph: ck => clamp((ck * .5 % 1) * 1.5, .2, 1), art: (w, h, ck) => { const t = calm ? .5 : clamp((ck * .5 % 1 - .36) / .5, 0, 1); g.fillStyle = '#7ed56c'; g.fillRect(0, h * .86, w, h); if (t > 0) spear(w * (.42 + t * .62), h * (.42 - .5 * t * (1 - t) * 1.6), (.5 - t * .75), h * .5, h * .022, .5); }
};
