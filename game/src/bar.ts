/* 철봉: 흔들기 → 크게 돌며 기술 셋 → 손을 놓고 공중돌기 → 착지 → 시상식.
   세상 좌표는 선수의 키가 1이고 철봉이 (0,0). 카메라가 그것을 화면으로 옮긴다 */
import { clamp, shuffle, type Side } from './rules.ts';
import { AIR, BAR_STAGES, GYMNASTS, LET_GO, Routine, SLIP, TRICKS, barLineup, fullOf, tidy, npcScore, type Ev, type Note } from './bar-rules.ts';
import { INK, type Face, type Look, type Pose } from './athlete.ts';
import { rec, save, store, myLook } from './save.ts';
import { sfx, roar, claps } from './sound.ts';
import { klass } from './class.ts';
import { prepareList, prepareSome, stamp } from './sprite.ts';
import { g, view, text, width, box, athlete, SUN, TRACK, BLUE } from './screen.ts';
import { Coach, Drops, HEAT, buzz, calm, heat, learned, padLine, pads, podium, topBar, type Area, type Game, scoreOrder, type Result, type Moves, type Sport } from './play.ts';
import type { News, Party } from './party.ts';

const { sin, cos, PI, max, min, abs, floor } = Math, TAU = PI * 2;
const CORAL = '#ff5a4c', DULL = '#7d90b8', STEPS = [3, 7, 12, 17];
const FLOOR = 1.34, MAT = .06, RING = 1.17; // 바닥, 매트의 두께, 표시가 놓인 거리
const HUE = { L: BLUE, R: SUN, B: TRACK }, UP = { L: '#9068ea', R: '#ff7ab0' }, hue = (n: Note) => n.high && n.side !== 'B' ? UP[n.side] : HUE[n.side], shape = (n: number) => (n + .5) / 16 * TAU;
const mix = (a: number, b: number, k: number) => a + (b - a) * k, ease = (k: number) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
const OPEN = -LET_GO, LANDX = .52 * sin(LET_GO) + 1.65; // 손을 놓을 때의 기울기, 내려서는 자리

const picked = () => tidy(save.moves.bar);
/** drill이 있으면 그 기술만 되풀이하는 연습. 기록도 상대도 없다 */
function bar(leave: () => void, again: () => void, party?: Party, drill?: { k: number; play: () => void }): Game {
  const mine = picked(), scale = Math.max(10, party ? 14 : fullOf(mine)), coach = new Coach(), rate = () => drill ? coach.rate : 1;
  const R = rec('bar'), st = party?.st ?? R.stage, S = BAR_STAGES[st], rnd = party?.rnd() ?? Math.random, r = new Routine(party?.rnd(5), mine, drill?.k ?? null), me = myLook(), npcs = shuffle(barLineup(st), rnd).map(n => ({ id: n.id, name: n.name, look: n.look, score: npcScore(n, st, party ? [] : R.recent.map(x => Math.min(x, 10)), rnd, party ? 10 : fullOf(mine)), hop: -9, npc: true, fin: true }));
  const rivals = drill ? [] : party ? party.seats.flatMap(s => s?.me ? [] : [s ? { id: s.id, name: s.name, look: s.look, score: 0, hop: -9, npc: false, fin: false } : npcs.shift()!]) : npcs.sort((a, b) => a.score - b.score);
  if (party) { const hear = (id: string, n: News) => { const o = rivals.find(q => q.id === id); if (!o) return; if (n.value > o.score + .8) o.hop = clock; o.score = n.value; o.fin = n.fin; }; party.onNews = hear; }
  const drops = new Drops(), lit = { L: 0, R: 0 }, litUp = { L: 0, R: 0 }, four = (drill ? [drill.k] : mine).some(k => TRICKS[k].more), taps = { touch: 0, key: 0 }, hits: { x: number; y: number; at: number; c: string; good: boolean }[] = [];
  let phase: 'mark' | 'go' | 'end' | 'result' = 'mark', clock = 0, pt = 0, shake = 0, freeze = 0, pop = 0, level = 0, shown = 0, passed = 0, demo = 0, bend = 0, kick = -9, oops = -9, flash = -9;
  let word = '', wordAt = -9, wordC = TRACK, judge = '', jc = INK, say = '', sayT = -9, big = '', bigAt = -9, landAt = -9, touchAt = -9, res: Result | null = null, resAt = 0, trail: { x: number; y: number; t: number }[] = [];
  let SH = 0, base = 100, form = ''; const cam = { s: 0, x: 0, y: .5 };
  sfx.ready(); roar(.25); claps(0); talk(drill ? four ? '가끔 위쪽 버튼(R, U)도 나와요. 색을 잘 봐요!' : '점수도 시간도 없어요. 마음껏 연습해요!' : party ? '친구들보다 높은 점수에 도전!' : '7명의 점수를 넘어 보자!'); party?.news.forEach((n, id) => { if (id !== party.seats[party.me]?.id) party.onNews(id, n); });

  function talk(s: string) { say = s; sayT = clock; } function tell(s: string, c = INK) { judge = s; jc = c; }
  function shout(s: string, c = TRACK) { word = s; wordAt = clock; wordC = c; }
  const top = () => view.t + clamp(view.W * .026, 18, 28) + 24, X = (x: number) => view.W / 2 + (x - cam.x) * cam.s, Y = (y: number) => (top() + SH) / 2 + (y - cam.y) * cam.s;
  const rank = () => 1 + rivals.filter(n => n.score > r.total).length, nick = () => save.nick || '나';

  /* ----- 몸의 자리: 매달린 몸, 날아서 잡기, 공중돌기 ----- */
  const busy = () => { const k = r.trick, T = r.move(k); if (!T || r.phase !== 'giant') return null; const a = r.th - (k + 1) * TAU, u = (a - T.at[0]) / (T.at[T.at.length - 1] - T.at[0]), first = r.notes.find(n => n.k === k && n.kind === 'trick'); return u > 0 && u < 1.12 && first?.q ? { id: TRICKS.indexOf(T), u: clamp(u, 0, 1) } : null; };
  const FLY = [0, 0, .72, .66, .98, 1, 1.05], SPIN = [0, 0, -1, 1, -2, -2, -2]; // 기술마다 철봉에서 떨어지는 높이와 공중에서 도는 바퀴 수(+는 앞으로)
  let from = { x: 0, y: 0, rot: 0 };
  /** 몸 가운데의 자리와 기울기 */
  function body() {
    if (r.phase === 'air' || r.phase === 'done') {
      const k = clamp((r.t - r.airAt) / AIR, 0, 1), x0 = .52 * sin(LET_GO), y0 = .52 * cos(LET_GO), y1 = FLOOR - MAT - .5, spin = OPEN + (-2 * TAU - OPEN) * (.35 * k + .65 * ease(k * 1.08));
      return { x: mix(x0, LANDX, k), y: mix(y0, y1, k) - 4 * .98 * k * (1 - k), rot: k < 1 ? spin : 0, k, free: true };
    }
    if (r.phase === 'slip') { // 떨어짐 → 엉덩방아 → 뛰어올라 다시 매달리기
      const t = r.t - r.slipAt, k = clamp(t / .45, 0, 1), up = ease((t - 1.15) / (SLIP - 1.15)), fx = clamp(from.x * .8, -.9, .8), fy = FLOOR - MAT - .5, z = Math.round(from.rot / TAU) * TAU;
      return { x: mix(mix(from.x, fx, k), sin(-.5) * .52, up), y: mix(mix(from.y, fy, k * k), cos(-.5) * .52, up), rot: mix(mix(from.rot, z, k), z + .5, up), k: 0, free: true };
    }
    const b = busy(), a = r.th, w = b ? FLY[b.id] : 0, fly = w ? sin(b!.u * PI) : 0, d = .52 + fly * w; return { x: sin(a) * d, y: cos(a) * d, rot: -a + (w ? ease(b!.u) * TAU * SPIN[b!.id] : 0), k: 0, free: fly > .02 };
  }

  /* ----- 입력 ----- */
  let area = { SH: 0, PAD: 0 };
  function tech(code: string, late: number, again: boolean, by: 'touch' | 'key' = 'key') { const s = code === 'KeyR' ? 'L' : code === 'KeyU' ? 'R' : null; if (!s || !four) return false; if (!again) hit(s, late, by, true); return true; }
  /** 버튼이 네 개일 때 조작판의 위쪽 버튼을 눌렀는지. 경기장 쪽을 누르면 아래 버튼으로 친다 */
  const spot = (x: number, y: number) => four && r.phase !== 'air' && y >= area.SH && y < padLine(area) ? x < view.W / 2 ? 'KeyR' : 'KeyU' : null;
  function press(d: Side, late: number, by: 'touch' | 'key') { hit(d, late, by, false); }
  function hit(d: Side, late: number, by: 'touch' | 'key', high: boolean) { if (phase === 'result') return; (high ? litUp : lit)[d] = clock + .1; if (phase !== 'go') return; taps[by]++; r.tap(d, late * rate(), high); drain(); }
  const at = (n: Note) => ({ x: sin(n.th) * RING, y: cos(n.th) * RING });
  function sparks(x: number, y: number, n: number, c: string, v = 1) { for (let k = 0; k < n; k++) { const a = Math.random() * TAU, p = (120 + Math.random() * 260) * v; drops.add({ kind: 'star', x: X(x), y: Y(y), vx: cos(a) * p, vy: sin(a) * p, fall: 300, life: .4 + Math.random() * .35, s: 7 + Math.random() * 9, c: k % 3 ? c : '#fff', r: a }); } }
  function drain() { const l = r.ev.splice(0); for (const e of l) on(e); if (party && l.length && phase === 'go') party.tell(r.total, max(0, party.t), false); }
  function on(e: Ev) {
    if (e.what === 'pass') { sfx.whoosh(clamp(e.v / 7, 0, 1)); bend = clamp(e.v / 7, 0, 1); }
    if (e.what === 'note') {
      const n = e.note, lv = heat(r.combo, STEPS); if (n.kind === 'land') return; const p = at(n); hits.push({ ...p, at: clock, c: hue(n), good: !!n.q }); if (hits.length > 8) hits.shift();
      if (n.q) { tell(n.mark === 'perfect' ? '딱 맞았어!' : n.why === 'early' ? '조금 빨라요' : '조금 늦어요', n.mark === 'perfect' ? CORAL : INK); sfx.ding(r.combo * 2 + (n.mark === 'perfect' ? 3 : 0)); if (n.mark === 'perfect' && r.combo > 2) sfx.clap(r.combo); buzz(n.mark === 'perfect' ? 22 : 10); pop = 1; if (n.kind !== 'trick') kick = clock; sparks(p.x, p.y, n.mark === 'perfect' ? 9 + lv * 2 : 4, hue(n)); if (lv > level) { sfx.cheer(lv > 2 ? 1 : 0); if (n.kind === 'pump') shout(r.combo + '번 연속!'); } }
      else { tell(n.why === 'side' ? (n.side === 'L' ? '왼쪽' : '오른쪽') + (n.high ? ' 위였어요!' : four && n.kind === 'trick' ? ' 아래였어요!' : '이었어요!') : n.why === 'early' ? '너무 빨라요!' : '닿을 때 눌러요!', DULL); if (n.why !== 'late') sfx.bad(); if (n.kind === 'trick') oops = clock; } level = lv;
    }
    if (e.what === 'over') { shout('크게 휘돌기!'); shake = .15; sfx.cheer(1); roar(.7); talk(four ? '색을 잘 봐요! 위쪽 버튼(R, U)도 섞여 나와요.' : nick() + ' 선수, 크게 휘돕니다!'); }
    if (e.what === 'slip') { from = { x: last.x, y: last.y, rot: last.rot }; trail = []; fell = false; oops = clock; sfx.whoosh(.6); }
    if (e.what === 'back') { sfx.grab(); tell('다시 잡았다!', CORAL); kick = clock; }
    if (e.what === 'trick' && drill) {
      const T = r.move(e.k)!, was = coach.tell(e.clean); if (e.clean) { flash = clock; shake = .14; buzz(50); sfx.grab(); sfx.cheer(was ? 1 : 0); claps(.4); sparks(body().x, body().y, 16, SUN, 1.5); } else sfx.bad();
      const miss = r.notes.filter(n => n.k === e.k && n.kind === 'trick' && !n.q), side = miss.filter(n => n.why === 'side').length, early = miss.filter(n => n.why === 'early').length;
      shout(was === 'done' ? '익혔어요!' : was === 'up' ? '성공! 이제 ' + coach.word : was === 'down' ? '조금 천천히 해 봐요' : e.clean ? `${T.name} 성공!` : r.phase === 'slip' ? '놓쳤어요! 다시!' : '아깝다! 다시!', e.clean ? TRACK : DULL);
      if (!e.clean) talk(side * 2 > miss.length ? '색을 보고 버튼을 골라요.' : early * 2 > miss.length ? '조금 빨라요. 고리가 겹칠 때 눌러요.' : '조금 늦어요. 고리가 겹칠 때 눌러요.'); else if (was === 'up' && coach.step === 2) talk('실제 경기와 같은 빠르기! 3번 성공하면 익힌 거예요.');
      if (was === 'done') { const L = save.learned.bar ??= []; if (!L.includes(drill.k)) L.push(drill.k); store(); phase = 'end'; pt = 0; sfx.win(); drops.paper(SH); } return;
    }
    if (e.what === 'trick') { const T = r.move(e.k)!, id = r.skills[e.k]; if (e.got < 0 || T.risky && r.phase === 'slip') { shout(e.got < -.05 ? `놓쳤다! ${e.got.toFixed(1)}` : '놓쳤다!', DULL); roar(.5); talk('괜찮아요! 다시 매달립니다!'); return; } if (e.clean) { shout(`${T.name} 성공! +${e.got.toFixed(1)}`); flash = clock; shake = .18; freeze = calm ? 0 : .06; buzz(50); sfx.grab(); sfx.cheer(id > 1 ? 1 : 0); if (id > 1) { sfx.cheer(2); drops.paper(SH, 40); } claps(.6); sparks(body().x, body().y, 16, SUN, 1.5); rivals.forEach(n => { n.hop = clock; }); } else shout(e.got > .3 ? '아깝다! +' + e.got.toFixed(1) : '괜찮아, 다음!', DULL); if (e.k === 2) talk('이제 착지가 남았습니다!'); }
    if (e.what === 'go') { sfx.whoosh(1); shout('날았다!'); trail = []; tell('두 버튼 함께!', CORAL); roar(.35); claps(0); }
    if (e.what === 'touch') { touchAt = clock; sfx.thud(false); shake = .14; for (let k = 0; k < 12; k++) drops.add({ x: X(LANDX) + (Math.random() - .5) * cam.s * .5, y: Y(FLOOR - MAT), vx: (k % 2 ? 1 : -1) * (60 + Math.random() * 160), vy: -Math.random() * 60, life: .45, s: 9, c: 'rgba(255,255,255,.85)' }); }
    if (e.what === 'landed') {
      landAt = clock; const good = e.how === 'stick', c = good ? TRACK : e.how === 'step' ? '#ff9a3d' : DULL; if (good) { sfx.thud(true); sfx.cheer(1); sparks(LANDX, FLOOR - .1, 24, SUN, 1.8); buzz(80); } else if (e.how === 'fall') { sfx.fall(); buzz(60); } else sfx.cheer(0);
      tell(good ? '착지 성공!' : e.how === 'fall' ? '쿵!' : '한 발 콩!', good ? CORAL : INK); shout(`${good ? '착지 성공!' : e.how === 'fall' ? '엉덩방아!' : '한 발 콩!'} +${e.got.toFixed(1)}`, c); claps(good ? 1 : .5); roar(good ? .9 : .4);
    }
    const now = rivals.filter(n => n.score <= r.total).length; if (!party && now > passed) { const n = rivals[now - 1]; if (e.what !== 'landed') talk(`${n.name} ${n.score.toFixed(2)}점을 넘었습니다!`); passed = now; }
  }

  let last = { x: 0, y: 0, rot: 0 }, fell = false; // 떨어지기 바로 전의 자리

  /* ----- 진행 ----- */
  const sway = () => -.44 * cos(pt * 3); // 시작 전에는 혼자 살랑살랑 흔들린다
  function update(dt: number) {
    clock += dt; pt += dt; pop = max(0, pop - dt * 4); shake = max(0, shake - dt); bend = max(0, bend - dt * 1.6); drops.step(dt); if (say && clock - sayT > 2.4) say = ''; shown += (r.total - shown) * min(1, dt * 8);
    if (phase === 'result') { if (clock - resAt > 4) { claps(0); roar(.1); } return; }
    if (drill) {
      if (phase === 'mark') { prepareSome(); prepareSome(); if (pt > 1.1) { phase = 'go'; pt = 0; sfx.grab(); tell('느리게 시작!', CORAL); } return; }
      if (phase === 'end') { if (pt > 1.5) { phase = 'result'; resAt = clock; big = ''; roar(.25); } dt *= .6; }
    }
    if (r.phase === 'slip' && !fell && r.t - r.slipAt > .45) { fell = true; sfx.thud(false); shake = .16; buzz(60); const b = body(); for (let k = 0; k < 10; k++) drops.add({ x: X(b.x) + (Math.random() - .5) * cam.s * .5, y: Y(FLOOR - MAT), vx: (k % 2 ? 1 : -1) * (60 + Math.random() * 160), vy: -Math.random() * 60, life: .45, s: 9, c: 'rgba(255,255,255,.85)' }); }
    if (phase === 'mark') { // 조작판이 스스로 눌리며 때를 보여 준다. 맨 아래를 지날 때마다 가는 쪽 버튼
      prepareSome(); prepareSome(); const n = floor(pt * 3 / PI + .5); if (n > demo && n < 5) { demo = n; const s: Side = n % 2 ? 'R' : 'L'; lit[s] = clock + .2; hits.push({ x: 0, y: RING, at: clock, c: HUE[s], good: true }); sfx.tick(s === 'L'); tell(s === 'R' ? '오른쪽!' : '왼쪽!', CORAL); kick = clock; }
      r.th = sway(); r.v = .44 * 3 * sin(pt * 3); if (pt > TAU * 2 / 3) { r.th = -.44; r.v = 0; phase = 'go'; pt = 0; big = '시작!'; bigAt = clock; sfx.grab(); tell('이제 직접!', CORAL); talk('크게 흔들어 볼까요?'); } return;
    }
    if (freeze > 0) { freeze -= dt; return; }
    for (let left = dt * rate(); left > 1e-6;) { const h = min(left, 1 / 120); left -= h; if (phase === 'go') { if (r.phase === 'giant') last = body(); r.step(h); drain(); if (r.phase !== 'air' && r.phase !== 'done' && r.phase !== 'slip') { const b = body(), u = b.rot; trail.push({ x: b.x - sin(u) * .46, y: b.y + cos(u) * .46, t: clock }); } } } while (trail.length && clock - trail[0].t > .22) trail.shift();
    if (phase === 'go') { if (r.phase === 'swing') roar(.2 + .3 * r.full); if (r.phase === 'air' && clock > flash + .5 && r.airAt + AIR - r.t < .75 && demo < 9) { demo = 9; sfx.heart(); }
      if (r.phase === 'done') { phase = 'end'; pt = 0; shown = r.total; big = r.total.toFixed(2) + '점!'; bigAt = clock; party?.tell(r.total, max(0, party.t), true); const p = rank(); talk(party ? '멋진 연기였습니다!' : p === 1 ? '가장 높은 점수입니다!' : p + '등! 멋진 연기였습니다!'); if (p === 1) { sfx.win(); drops.paper(SH); } else sfx.done(); } }
    else if (pt > 2.1 && !drill) results();
  }
  const order = () => [{ id: '', name: nick(), look: me, me: true, npc: false, fin: true, score: r.total }, ...rivals.map(n => ({ ...n, me: false }))].sort((a, b) => b.score - a.score || Number(b.me) - Number(a.me));
  /** 아직 하고 있는 친구의 점수도 바로바로 바뀐다 */
  function live() { const T = order(); res!.rows = T.map(x => ({ name: x.name, look: x.look, me: x.me, npc: x.npc, score: x.fin ? x.score.toFixed(2) + '점' : party!.wait(x.id) })); res!.place = T.findIndex(x => x.me) + 1; if (party) res!.title = `${party.group ? party.group + ' ' : ''}${res!.place}등, ${r.total.toFixed(2)}점`; }
  function results() {
    const my = r.total, by = taps.touch >= taps.key ? 'touch' : 'key', notes: string[] = [], old = R.best[by], place = order().findIndex(x => x.me) + 1;
    if (old === null) { notes.push('첫 점수가 생겼어요!'); R.best[by] = my; } else if (my > old + .004) { notes.push(`내 기록 깨기 메달! ${(my - old).toFixed(2)}점 올랐어요.`); R.best[by] = my; } else notes.push(`내 최고 점수는 ${old.toFixed(2)}점.`); const word = klass.record('bar', my); if (word) notes.unshift(word);
    R.recent = [...R.recent, my].slice(-5); const fail = r.clean.findIndex(c => !c);
    if (!party && place === 1 && !R.badges.includes(st)) { R.badges.push(st); notes.unshift(S.badge + ' 뱃지를 땄어요!'); }
    else if (place > 1) notes.push(fail >= 0 ? r.falls ? `${r.move(fail)!.name}: 연습모드에서 먼저 익혀 봐요.` : `${r.move(fail)!.name}: 표시에 발이 닿을 때 눌러요.` : r.landing !== 'stick' ? '발이 매트에 닿을 때 두 버튼을 함께 눌러요.' : '딱 맞을수록 점수가 더 높아요.');
    const up = !party && place <= 3 && st < 2 ? st + 1 : st; resAt = clock; phase = 'result'; big = ''; roar(.25);
    res = { title: `${S.name} ${place}등, ${my.toFixed(2)}점`, notes, place, next: up !== st ? BAR_STAGES[up].name + '으로!' : '한 판 더!', age: 0, clock: 0, kit: 'bar', party, rows: [] }; live(); if (!party) R.stage = up; store(); party?.done();
  }

  /* ----- 그리기 ----- */
  function aim(jump: boolean, dt = 1 / 60) {
    const h = SH - top(), W = view.W; let a = -.5, b = FLOOR + .16, x = 0, wide = 2.5;
    if (r.phase === 'swing') { const reach = -cos(min(PI, Math.acos(clamp(1 - r.power, -1, 1)) + .35)) * RING; a = -max(.42, reach + .2); wide = 2.3 + .4 * r.full; }
    else if (r.phase === 'slip') { a = -RING - .2; wide = 2.8; }
    else if (r.phase === 'giant') { a = -RING - .2; wide = 2.8; const q = busy(); if (q && FLY[q.id]) { a = -1.45 - FLY[q.id] * .7; b = .95; } }
    else { const k = body(); x = k.x * .75; a = min(-.5, k.y - .75); if (k.k > .6) { x = LANDX - .25; a = -.75; } wide = 2.7; }
    const s = min(h / (b - a), W / wide), y = (a + b) / 2, k = jump ? 1 : 1 - Math.exp(-dt * (r.phase === 'air' ? 5 : 3.2)); cam.s = mix(cam.s, s, k); cam.x = mix(cam.x, x, k); cam.y = mix(cam.y, y, k);
  }
  function hall(a: Area) {
    const { W } = view, fy = Y(FLOOR - .34), sky = g.createLinearGradient(0, 0, 0, max(1, fy)); sky.addColorStop(0, '#6a7cf0'); sky.addColorStop(.6, '#a9a4ff'); sky.addColorStop(1, '#ffd3e0'); g.fillStyle = sky; g.fillRect(-60, -60, W + 120, SH + 120);
    // 뒤에서 비추는 둥근 빛. 넘어가면 천천히 돈다
    const cx = X(0), cy = Y(0), far = max(W, SH); g.fillStyle = 'rgba(255,255,255,.1)'; const spin = calm ? 0 : clock * (r.phase === 'giant' ? .35 : .08); g.beginPath(); for (let k = 0; k < 10; k++) { const q = spin + k * TAU / 10; g.moveTo(cx, cy); g.lineTo(cx + cos(q) * far * 1.2, cy + sin(q) * far * 1.2); g.lineTo(cx + cos(q + .3) * far * 1.2, cy + sin(q + .3) * far * 1.2); } g.fill();
    const h = cam.s * .72, tw = h * 4, off = -cam.x * cam.s * .5, f = a.crowd[floor(clock * (clock - flash < 1.5 || landAt > 0 ? 8 : 2)) % 2]; for (let x = ((off % tw) + tw) % tw - tw; x < W; x += tw) g.drawImage(f, x, fy - h, tw + 1, h); g.fillStyle = 'rgba(150,140,245,.42)'; g.fillRect(-60, fy - h * .8, W + 120, h * .8);
    g.fillStyle = '#fff'; g.fillRect(-60, fy - cam.s * .05, W + 120, cam.s * .05); const fl = g.createLinearGradient(0, fy, 0, SH); fl.addColorStop(0, '#7fe0cf'); fl.addColorStop(1, '#55c9b8'); g.fillStyle = fl; g.fillRect(-60, fy, W + 120, SH - fy + 60);
    g.fillStyle = 'rgba(255,255,255,.16)'; for (let k = -6; k < 9; k += 2) { g.beginPath(); g.moveTo(X(k * .8), fy); g.lineTo(X(k * .8 + .8), fy); g.lineTo(X(k * 1.1 + 1.1), SH + 60); g.lineTo(X(k * 1.1), SH + 60); g.fill(); }
  }
  /** 두 점 사이의 둥근 막대. 세상 좌표 */
  const rod = (x0: number, y0: number, x1: number, y1: number, w: number, c: string) => { g.strokeStyle = c; g.lineWidth = w * cam.s; g.lineCap = 'round'; g.beginPath(); g.moveTo(X(x0), Y(y0)); g.lineTo(X(x1), Y(y1)); g.stroke(); };
  function mats() {
    const slab = (x0: number, x1: number, c: string, d: string, y = FLOOR) => { const s = cam.s; box(X(x0), Y(y + .1), (x1 - x0) * s, .1 * s, .04 * s, d); box(X(x0), Y(y - .08), (x1 - x0) * s, .22 * s, .06 * s, c); };
    slab(-1.35, 1.2, '#5b7cf5', '#3f5cd0'); slab(LANDX - .85, LANDX + .85, '#ff7a68', '#d9503f'); const n = r.note, near = n?.kind === 'land' ? clamp(1 - r.eta(n) / AIR, 0, 1) : 0, x = X(LANDX), y = Y(FLOOR - MAT + .04), s = cam.s;
    g.fillStyle = 'rgba(255,255,255,.9)'; g.beginPath(); g.ellipse(x, y, .34 * s, .075 * s, 0, 0, 7); g.fill(); g.fillStyle = SUN; g.beginPath(); g.ellipse(x, y, .22 * s, .048 * s, 0, 0, 7); g.fill();
    if (near) { const k = 1 - near; g.strokeStyle = '#fff'; g.lineWidth = 5; g.beginPath(); g.ellipse(x, y, (.3 + k * 1.3) * s, (.07 + k * .3) * s, 0, 0, 7); g.stroke(); }
  }
  const BACK = [-.62, -.1], FRONT = [.5, .1]; // 철봉은 비스듬히 놓여 있다
  const sag = () => { const a = r.th, q = r.phase === 'air' || r.phase === 'done' ? sin(clock * 40) * max(0, .5 - (r.t - r.airAt)) * .12 : 0; return [sin(a) * bend * .05, cos(a) * bend * .07 + q]; };
  function posts(front: boolean) {
    const p = front ? FRONT : BACK, [dx, dy] = sag(); if (!front) { rod(p[0], p[1], p[0] - .5, FLOOR - .14, .014, 'rgba(255,255,255,.75)'); }
    rod(p[0], p[1], p[0], FLOOR + p[1] * .6, .055, '#dfe6ff'); rod(p[0] - .012, p[1], p[0] - .012, FLOOR + p[1] * .6, .018, '#fff'); if (front) rod(p[0], p[1], p[0] + .5, FLOOR + .1, .014, 'rgba(255,255,255,.75)');
    rod(p[0], p[1], dx, dy, .034, '#ff6b58'); g.fillStyle = SUN; g.beginPath(); g.arc(X(p[0]), Y(p[1]), .045 * cam.s, 0, 7); g.fill();
  }
  function seats() { rivals.forEach((n, i) => { const x = i < 3 ? -3.5 + i * .62 : 3.35 + (i - 3) * .62, px = X(x); if (px < -60 || px > view.W + 60) return; const joy = clock - n.hop < 1.3 || landAt > 0, h = .62 * cam.s, y = Y(FLOOR - .16); g.fillStyle = 'rgba(20,90,90,.2)'; g.beginPath(); g.ellipse(px, y, h * .24, h * .05, 0, 0, 7); g.fill(); g.save(); g.translate(px, y); g.scale(cam.s, cam.s); stamp(g, n.look, joy ? 'cheer' : 'stand', joy ? clock * 7 + i : 0, joy ? 'joy' : 'go', 0, 0, .62, dense(), i > 2, 'bar'); g.restore(); }); }
  const dense = () => view.D * base;
  function athletes() {
    const b = body(), q = busy(), hurt = clock - oops < .45 && !calm, face: Face = hurt ? 'ouch' : clock - flash < .9 ? 'joy' : 'go'; let pose: Pose = 'hang', ph = 5, x = b.x, y = b.y, rot = b.rot, turn = 1, half = .5, f = face;
    if (r.phase === 'air' || r.phase === 'done') {
      const T = r.airAt + AIR, age = r.t - T; if (age < 0) { pose = b.k > .12 && b.k < .74 ? 'tuck' : b.k <= .12 ? 'hang' : 'land'; ph = pose === 'hang' ? 7 : 0; if (pose === 'tuck') half = .42; }
      else { const l = r.landing, fell = l === 'fall'; pose = 'land'; rot = 0; x = LANDX; y = FLOOR - MAT - .5; if (fell) { ph = age < .1 ? 1 : 4; f = 'ouch'; if (age > .1) y -= abs(sin(clamp((age - .1) * 7, 0, PI))) * .07; } else if (l === 'step') { ph = age < .16 ? 1 : age < .5 ? 5 : 3; if (age > .16) { x += ease((age - .16) * 5) * .16; y -= sin(clamp((age - .16) / .25, 0, 1) * PI) * .08; } f = age > .5 ? 'joy' : 'go'; } else { ph = age < .16 ? 1 : age < .3 ? 2 : 3; if (l === 'stick' && age > .3) f = 'joy'; } }
      const k = clamp(1 - (FLOOR - y) / 2.2, .15, 1); g.fillStyle = `rgba(120,20,40,${.28 * k})`; g.beginPath(); g.ellipse(X(x), Y(FLOOR - MAT + .03), .26 * k * cam.s, .05 * k * cam.s, 0, 0, 7); g.fill();
    } else if (r.phase === 'slip') {
      const t = r.t - r.slipAt; f = t > 1.15 ? 'go' : 'ouch'; if (t < .4) { pose = 'hang'; ph = 11; } else { pose = 'land'; ph = t < 1 ? 4 : t < 1.15 ? 1 : 3; if (t > 1.45) { pose = 'hang'; ph = 5; } }
      const k = clamp(1 - (FLOOR - y) / 2.2, .15, 1); g.fillStyle = `rgba(30,40,110,${.25 * k})`; g.beginPath(); g.ellipse(X(x), Y(FLOOR - MAT), .26 * k * cam.s, .05 * k * cam.s, 0, 0, 7); g.fill();
    } else {
      const v = clamp(r.v / 7, -1, 1), whip = max(0, 1 - (clock - kick) / .45) * .42 * (r.v < 0 ? -1 : 1), n = clamp(floor((-v * .75 + whip + .62) / .16), 0, 8); ph = n; // 다리는 뒤따라오다가, 누르면 앞으로 휙
      if (q?.id === 0) ph = 12 + floor(clock * 8) % 2; if (q && (q.id === 1 || q.id > 4)) { turn = cos(ease(q.u) * TAU); if (abs(turn) < .3) turn = turn < 0 ? -.3 : .3; ph = 4; } if (q && q.id > 1) { if (q.u > .14 && q.u < .84) { if (q.id === 3) ph = 14; else if (q.id === 6) ph = 15; else { pose = 'tuck'; half = .42; } } else ph = 6; }
      if (hurt && !(q && q.id > 1)) { rot += sin(clock * 45) * .09; ph = 11; }
    }
    // 발이 지나간 자리
    const lv = heat(r.combo, STEPS), N = trail.length; if (N > 2 && !calm) { const speed = clamp(abs(r.v) / 6, .15, 1); g.lineCap = 'butt'; g.strokeStyle = lv ? HEAT[lv] : '#ffffff'; for (let i = 2; i < N; i += 2) { const k = i / N; g.globalAlpha = k * .55 * speed; g.lineWidth = k * cam.s * (.1 + lv * .035); g.beginPath(); g.moveTo(X(trail[i - 2].x), Y(trail[i - 2].y)); g.lineTo(X(trail[i].x), Y(trail[i].y)); g.stroke(); } g.globalAlpha = 1; }
    const [dx, dy] = b.free ? [0, 0] : sag(); g.save(); g.translate(X(x + dx), Y(y + dy)); g.scale(cam.s, cam.s); g.rotate(rot); g.scale(turn, 1); const foot = pose === 'hang' ? .48 : half; stamp(g, me, pose, pose === 'tuck' ? 0 : shape(ph), f, 0, foot, 1, dense(), false, 'bar'); g.restore();
  }
  /** 누를 자리. 줄어드는 고리가 표시에 겹치는 순간이 몸이 닿는 순간이다 */
  function marks() {
    const now = r.note, s = cam.s; if (phase === 'go' && now && now.kind !== 'land') for (const n of [...r.notes].reverse()) {
      if (n.q !== null || n.th - r.th > 5.2) continue; const p = at(n), on = n === now, e = r.eta(n), rad = (on ? .15 : .115) * s, x = X(p.x), y = Y(p.y), c = hue(n); if (n.kind === 'pump' && e > 2 && r.t > 1) continue;
      g.globalAlpha = on ? 1 : .72; g.fillStyle = 'rgba(30,40,110,.22)'; g.beginPath(); g.arc(x, y + rad * .16, rad * 1.12, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, rad * 1.14, 0, 7); g.fill(); g.fillStyle = c; g.beginPath(); g.arc(x, y, rad * .92, 0, 7); g.fill(); arrow(x, y, rad * .5, n.side as Side, n.high); g.globalAlpha = 1;
      if (e < .75 && e > 0) { g.strokeStyle = on ? '#fff' : 'rgba(255,255,255,.5)'; g.lineWidth = on ? 6 : 3; g.beginPath(); g.arc(x, y, rad * 1.14 + e * s * .5, 0, 7); g.stroke(); }
    }
    for (const h of hits) { const k = (clock - h.at) / .4; if (k > 1) continue; const x = X(h.x), y = Y(h.y); g.globalAlpha = 1 - k; if (h.good) { g.strokeStyle = h.c; g.lineWidth = 10 * (1 - k) + 1; g.beginPath(); g.arc(x, y, s * (.15 + k * .28), 0, 7); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, s * .15 * (1 - k), 0, 7); g.fill(); } else { g.fillStyle = '#a9b4d6'; g.beginPath(); g.arc(x, y + k * s * .2, s * .13 * (1 - k * .6), 0, 7); g.fill(); } g.globalAlpha = 1; }
  }
  function arrow(x: number, y: number, z: number, s: Side, high = false) {
    const d = s === 'L' ? -1 : 1; g.fillStyle = s === 'L' || high ? '#fff' : INK; g.strokeStyle = g.fillStyle; g.lineJoin = g.lineCap = 'round'; g.beginPath();
    if (high) { const q = z * .72; g.lineWidth = z * .42; g.moveTo(x - d * q, y + q); g.lineTo(x + d * q, y - q); g.moveTo(x - d * q * .35, y - q); g.lineTo(x + d * q, y - q); g.lineTo(x + d * q, y + q * .35); g.stroke(); return; } // 비스듬히 위로
    g.lineWidth = z * .25; g.moveTo(x + d * z * .85, y); g.lineTo(x - d * z * .55, y - z * .8); g.lineTo(x - d * z * .55, y + z * .8); g.closePath(); g.fill(); g.stroke();
  }

  /** 조작판 가운데: 흔들 때는 힘, 기술에서는 버튼 순서, 공중에서는 착지 고리 */
  function panel(x: number, y: number, w: number, h: number) {
    const cx = x + w / 2, jp = clamp(w * .12, 17, 32), n = r.note, k = r.trick, T = r.move(k);
    if (r.phase === 'air' && n) { const e = max(0, r.eta(n)), z = min(w * .24, h * .27), cy = y + h * .45; g.fillStyle = TRACK; g.beginPath(); g.arc(cx, cy, z * .55, 0, 7); g.fill(); g.strokeStyle = e < .2 ? CORAL : '#fff'; g.lineWidth = 7; g.beginPath(); g.arc(cx, cy, z * (.55 + min(1, e) * .85), 0, 7); g.stroke(); text('발이 닿을 때 함께!', cx, y + h - 14, clamp(w * .09, 14, 23), INK, 'center', 0, w); return; }
    text(judge, cx, y + jp / 2 + 2, jp, jc, 'center', 0, w);
    if (T && phase === 'go') { const L = r.notes.filter(o => o.k === k && o.kind === 'trick'), z = min(w / (L.length * 2.5), h * .15), cy = y + h * .5; L.forEach((o, i) => { const px = cx + (i - (L.length - 1) / 2) * z * 2.4, on = o === n; g.globalAlpha = o.q === null ? 1 : .95; g.fillStyle = '#fff'; g.beginPath(); g.arc(px, cy, z * (on ? 1.12 + .06 * sin(clock * 12) : 1), 0, 7); g.fill(); g.fillStyle = o.q === null ? hue(o) : o.q ? '#35b56a' : '#b8c4e2'; g.beginPath(); g.arc(px, cy, z * .84, 0, 7); g.fill(); arrow(px, cy, z * .44, o.side as Side, o.high); });
      text(T.name, cx, y + h * .5 + z + 20, clamp(w * .1, 16, 26), INK, 'center', 0, w); if (h > 115) text(drill ? `${coach.word}, 성공 ${coach.wins}번` : `${T.level} 기술, ${T.points}점`, cx, y + h - 10, clamp(w * .065, 13, 17), DULL, 'center', 0, w); return; }
    if (drill || r.phase === 'slip') { text(drill && r.phase !== 'slip' ? TRICKS[drill.k].name : '괜찮아, 다시 잡자!', cx, y + h * .5, clamp(w * .1, 16, 26), INK, 'center', 0, w); if (drill) text(TRICKS[drill.k].what, cx, y + h * .5 + 28, clamp(w * .065, 13, 18), DULL, 'center', 0, w); return; }
    const by = y + h * .44, bh = clamp(h * .17, 16, 34); box(x, by, w, bh, bh / 2, '#fff'); const q = r.phase === 'swing' ? phase === 'mark' ? .05 : r.full : 1; if (q > .03) { box(x + 4, by + 4, max(bh - 8, (w - 8) * q), bh - 8, bh / 2, q < .6 ? BLUE : q < .98 ? '#ff9a3d' : TRACK); }
    text(r.phase === 'swing' ? '맨 아래에서 톡!' : r.phase === 'giant' ? k === 3 ? '다음은 착지!' : '크게 휘돌기!' : '멋진 연기!', cx, by + bh + 20, clamp(w * .075, 13, 20), INK, 'center', 0, w); if (h > 105 && r.phase === 'swing') text('꽉 차면 크게 휘돌기!', cx, by + bh + 20 + clamp(w * .1, 20, 27), clamp(w * .075, 13, 20), INK, 'center', 0, w);
  }
  function draw(a: Area) {
    const { W, H, D } = view; area = a; SH = a.SH; if (phase === 'result') SH += a.PAD; base = min((SH - top()) / 2.85, W / 2.8); if (!cam.s) aim(true);
    if (phase === 'result') { cam.s = SH * .42; cam.x = W > H ? 1.2 : 0; cam.y = .5; hall(a); if (drill) { learned(TRICKS[drill.k].name, coach.wins, 'bar', clock - resAt, clock, leave, again, drill.play); drops.draw(true); return; } if (party) live(); res!.age = clock - resAt; res!.clock = clock; podium(res!, leave, again); drops.draw(true); return; }
    const id = [W, H, D].map(n => n.toFixed(2)).join(); if (id !== form) { form = id; aim(true); const one = (l: Look, p: Pose, ph: number, f: Face, k = 1): [Look, Pose, number, Face, number] => [l, p, ph, f, dense() * k];
      prepareList([...Array.from({ length: 16 }, (_, n) => one(me, 'hang', shape(n), 'go')), ...Array.from({ length: 16 }, (_, n) => one(me, 'hang', shape(n), 'joy')), one(me, 'hang', shape(11), 'ouch'), one(me, 'tuck', 0, 'go'), one(me, 'tuck', 0, 'joy'), ...[0, 1, 2, 3, 5].map(n => one(me, 'land', shape(n), 'go')), one(me, 'land', shape(3), 'joy'), ...[1, 4].map(n => one(me, 'land', shape(n), 'ouch')), ...(W > H ? rivals : []).flatMap(n => [one(n.look, 'stand', 0, 'go', .62), ...Array.from({ length: 16 }, (_, k) => one(n.look, 'cheer', shape(k), 'joy', .62))])].reverse(), 1, 'bar'); }
    aim(false); g.save(); g.beginPath(); g.rect(0, 0, W, SH); g.clip(); if (shake > 0 && !calm) g.translate((Math.random() - .5) * 11, (Math.random() - .5) * 11);
    hall(a); seats(); mats(); posts(false); athletes(); posts(true); marks(); drops.draw(false); g.restore();
    if (drill) topBar('연습', '성공 ' + coach.wins, [{ p: coach.far, c: me.shirt, me: true }], [2 / 7, 4 / 7], r.phase === 'giant' && W > H ? '' : say); else topBar(shown.toFixed(2), rank() + '등', [...rivals.map(n => ({ p: n.score / scale, c: n.look.shirt })), { p: shown / scale, c: me.shirt, me: true }], [.5, 1], r.phase === 'giant' ? '' : say);
    if (r.phase === 'giant' && say && W > H) { const px = clamp(W * .02, 14, 21), w = width(say, px) + 28, x = W - view.r - 12 - w; box(x, SH * .3, w, px + 14, 20, '#fff', 3); text(say, x + w / 2, SH * .3 + px / 2 + 8, px, INK, 'center'); } // 위쪽 표시를 가리지 않게 옆에 둔다
    const z = clock - wordAt; if (z < 1.15 && phase !== 'end') { const k = z < .18 && !calm ? .5 + z / .18 * .65 : 1 + max(0, .15 - (z - .18)), wide = W > H, room = wide ? W * .36 : W * .9; let px = clamp(W * .045, 24, 52); px *= min(1, room / (width(word, px) + px)); px *= k; const w = width(word, px) + px, x = wide ? W * .2 : W / 2, y = wide ? SH * .45 - z * 10 : r.phase === 'giant' ? Y(.62) : top() + 58 - z * 6; g.globalAlpha = clamp((1.15 - z) * 4, 0, 1); box(x - w / 2, y - px * .8, w, px * 1.6, px, wordC, 5); text(word, x, y + 1, px, '#fff', 'center'); g.globalAlpha = 1; }
    if (big && (phase === 'end' || clock - bigAt < .8)) text(big, W * (W > H ? .24 : .5), SH * (W > H ? .5 : .3), clamp(W * .1, 46, 110) * (calm ? 1 : 1 + max(0, .25 - (clock - bigAt)) * 2), '#fff', 'center', 14);
    const n = r.note, both = r.phase === 'air' && !!n, next = phase === 'go' && n && !both ? n.side as Side : null; pads(a, { L: lit.L > clock, R: lit.R > clock, next: n?.high ? null : next, both, clock, pop, ...(four && { up: { L: litUp.L > clock, R: litUp.R > clock, next: n?.high ? next : null } }) }, panel); drops.draw(true);
  }
  // 자동 시험용 빌드에서만 다음 표시까지 남은 시간을 알려 준다
  if (import.meta.env.PUBLIC_PROBE) (window as unknown as { __bar: () => unknown }).__bar = () => { const n = phase === 'go' ? r.note : null; return n && { id: Math.round(n.th * 1000) + n.kind + r.pumps.length, side: n.side, high: n.high, eta: r.eta(n), kind: n.kind }; };
  return { get playing() { return phase !== 'result'; }, press, tech, spot, update, draw };
}

const look = (id: string) => GYMNASTS.find(n => n.id === id)!.look;
/** 기술 카드의 그림: 철봉과 그 기술의 자세 */
const art = (id: number) => (x: number, y: number, s: number, clock: number) => {
  const t = calm ? .5 : (clock * .55 + id * .13) % 1, spin = [-1, 0, -1, 1, -2, -2, -2][id] * ease(t * 1.25) * TAU, fly = id > 1, turn = id === 1 || id > 4 ? cos(ease(t * 1.25) * TAU) : 1, by = y + (fly ? s * .34 : -s * .3), pose: Pose = id === 2 || id === 4 || id === 5 ? 'tuck' : 'hang', z = s * (fly ? .8 : .86);
  g.strokeStyle = '#ff6b58'; g.lineWidth = Math.max(3, s * .05); g.lineCap = 'round'; g.beginPath(); g.moveTo(x - s * .5, by); g.lineTo(x + s * .5, by); g.stroke();
  g.save(); g.translate(x, fly ? y - s * .12 - sin(t * PI) * s * .08 : by); g.rotate(fly ? spin : calm ? 0 : sin(clock * 2.4) * .5); g.scale(abs(turn) < .3 ? .3 : turn, 1); athlete(myLook(), 0, fly ? z * .46 : z, z, pose, pose === 'tuck' ? 0 : shape(id === 0 ? 12 : id === 3 ? 14 : id === 6 ? 15 : 5), 'joy', false, 'bar'); g.restore();
};
const MOVES: Moves = {
  list: TRICKS.map((T, id) => ({ name: T.name, level: T.level, what: T.what, gain: T.points + '점', risky: T.risky, art: art(id) })),
  pick: { count: 3, get: picked, set: l => { save.moves.bar = tidy(l); store(); }, sum: l => `만점 ${fullOf(l)}점` },
  drill: (k, leave, again, play) => bar(leave, again, undefined, { k, play })
};
export const BAR: Sport = { id: 'bar', name: '철봉', ask: '누구랑 겨룰래?', colors: ['#c9c4ff', '#8f86f5'], kit: 'bar', pose: 'hang', rivals: [['sloth', 'panda'], ['cat', 'monkey'], ['champ']].map(a => a.map(look)), make: bar, moves: MOVES, board: { full: 14, text: n => n.value.toFixed(2) + '점' + (n.fin ? '' : ' …'), order: scoreOrder } };
