/* 수영 50m: 출발대 → 뛰어들기 → 헤엄과 숨쉬기 → 턴 → 돌아와 손끝 터치 → 시상식 */
import { clamp, shuffle, type Kind, type Side } from './rules.ts';
import { BREATH_LEN, DIST, FriendSwim, STATES, TAKE, carry, carryFin, HIT, LIMIT, NEAR, NpcSwim, POOL, SWIMMERS, SWIM_STAGES, Swimmer, swimLineup, type State, type SwimNpc } from './swim-rules.ts';
import { INK, type Face, type Look, type Pose } from './athlete.ts';
import { rec, save, store, myLook } from './save.ts';
import { sfx, roar, claps } from './sound.ts';
import { klass } from './class.ts';
import { prepareList, prepareSome, stamp } from './sprite.ts';
import { cv, g, view, text, width, box, SUN, TRACK } from './screen.ts';
import { Drops, HEAT, bars, buzz, calm, heat, pads, podium, topBar, type Area, type Game, raceOrder, type Result, type Sport } from './play.ts';
import type { News, Party } from './party.ts';

const { sin, cos, PI, max, min, abs, floor } = Math;
interface Lane { name: string; look: Look; /** 비어 있으면 나 */ npc: NpcSwim | FriendSwim | null; id?: string; ph: number; was: State; wake: number }
const STEPS = [4, 9, 16, 26]; // 젓기는 달리기보다 느려서 단계도 빨리 오른다
const SIZE = 2.75; // 레인 폭에 견준 선수의 키
const CORAL = '#ff5a4c', WATER = '#35bfe8';
const JUDGE: Record<Kind, [string, string]> = { perfect: ['완벽!', CORAL], good: ['좋아!', INK], off: ['박자가 흔들려', '#7d90b8'], fast: ['천천히, 길게!', '#7d90b8'], same: ['번갈아 저어요', '#7d90b8'], first: ['저어요!', INK] };

function swim(leave: () => void, again: () => void, party?: Party): Game {
  const R = rec('swim'), st = party?.st ?? R.stage, S = SWIM_STAGES[st], ME = party?.me ?? 4, rnd = party?.rnd() ?? Math.random, mine = new Swimmer(), body = mine.body, npcs = shuffle(swimLineup(st), rnd);
  const lanes: Lane[] = Array.from({ length: 8 }, (_, i) => { const f = party?.seats[i]; if (f && !f.me) return { name: f.name, look: f.look, npc: new FriendSwim(), ph: i, was: 'block', wake: 0 }; const n: SwimNpc | null = i === ME ? null : npcs.pop()!; return { name: n?.name ?? (save.nick || '나'), id: n?.id, look: n?.look ?? myLook(), npc: n && new NpcSwim(n, st, party ? [] : R.recent, rnd), ph: i, was: 'block', wake: 0 }; });
  const drops = new Drops(), lit = { L: 0, R: 0 }, taps = { touch: 0, key: 0 }, said = new Set<string>(), hist: [number, Kind][] = [], setLen = 1 + (party?.rnd(9) ?? Math.random)() * 1.1;
  let phase: 'mark' | 'set' | 'swim' | 'end' | 'result' = 'mark', clock = 0, pt = 0, t = 0, scale = 1, freeze = 0, shake = 0, cam = 0, side = .4, early = false;
  let big = '제자리에', word = '', wordAt = -9, judge = '', jc = INK, next: Side | null = null, strokes = 0, pop = 0, ring = 0, combo = 0, level = 0, demo = 0, beatAt = 0;
  let say = '', sayT = -9, place = 8, close: { d: number; n: string } | null = null, snap = false, shot: HTMLCanvasElement | null = null, photo = false, wait = 2.4, res: Result | null = null, resAt = 0, ready = '', wall = 0;
  let SH = 0, top0 = 0, laneH = 0, ppm = 60, dir = 1;
  const isNpc = (l: Lane) => l.npc instanceof NpcSwim || (l.npc instanceof FriendSwim && l.npc.auto);
  /* ----- 친구들과: 소식을 듣고, 0.1초마다 내 자리를 알린다 ----- */
  let sent = { t: 0, x: 0, v: 0 }, ready2 = !party?.back, settled = false; const newsOf = (n: News) => ({ t: n.t, x: clamp(n.value, 0, DIST), v: clamp(Number(n.more[0]) || 0, 0, 6), s: STATES[Number(n.more[1])] ?? 'swim', tired: n.more[2] === '1' });
  if (party) {
    const hear = (id: string, n: News) => { const f = lanes[party.seats.findIndex(s => s?.id === id)]?.npc; if (f instanceof FriendSwim) f.push(newsOf(n), n.fin); }; party.news.forEach((n, id) => hear(id, n)); party.onNews = hear;
    if (party.back) void party.past().then(all => { const b = Object.values(all).find(x => x.length > 4); if (b) { sent = { t: Number(b[1]), x: Number(b[0]), v: Number(b[3]) || 0 }; if (b[2] === '1') mine.resumeAt(DIST, sent.t, sent.t); } if (body.fin === null) regain(); }).catch(() => {}).finally(() => { ready2 = true; });
  }
  /** 화면을 껐다 켰거나 새로 고쳤을 때 */
  function regain() { const n = { ...sent, s: 'swim' as State, tired: false }, now = party!.t; if (now - sent.t < TAKE) { mine.resumeAt(sent.x, now, null); return; } const x = carry(n, now); mine.resumeAt(x, now, x >= DIST ? Number(carryFin(n).toFixed(3)) : null); big = ''; }
  function report(end: boolean) { if (!party || !ready2 || (body.fin !== null && !end)) return; if (!end && t - sent.t < (body.v > .1 ? .1 : .5)) return; if (!end) sent = { t, x: body.pos, v: body.v }; party.tell(body.pos, end ? body.fin! : t, end, body.v.toFixed(2), STATES.indexOf(body.state), t - body.tired < 1.8 ? 1 : 0); }
  const posOf = (l: Lane) => l.npc ? l.npc.pos : body.pos, stateOf = (l: Lane) => l.npc ? l.npc.state : body.state, vOf = (l: Lane) => l.npc ? l.npc.v : body.v;
  const world = (p: number) => p <= POOL ? p : DIST - p, tell = (s: string, c = INK) => { judge = s; jc = c; };
  const talk = (s: string) => { say = s; sayT = clock; }, once = (k: string, c: boolean, s: () => string) => { if (!said.has(k) && c) { said.add(k); talk(s()); } };
  const shout = (s: string) => { word = s; wordAt = clock; };
  const lx = (m: number, i: number) => view.W * side + (m - cam) * ppm - (i - ME) * laneH * .3, ly = (i: number) => top0 + (i + .56) * laneH;
  sfx.ready(); roar(.3); claps(0);

  /** 손끝에서 몸 가운데까지. 벽을 차고 나온 뒤에는 발이 벽에 있으므로 조금씩 되돌린다 */
  function middle(l: Lane, i: number, h: number) {
    const p = posOf(l), s = stateOf(l), hand = h * .6; if (p < POOL || s === 'flip' || s === 'bump') { const k = clamp(p / 2.5, 0, 1); return lx(world(p), i) - hand * k - ppm * .35 * (1 - k); }
    return lx(world(p), i) - hand * (1 - 2 * clamp((p - POOL) / 4, 0, 1));
  }
  function splash(x: number, y: number, n: number, power: number, c?: string) {
    const h = laneH; for (let k = 0; k < n; k++) { const a = -PI * (.15 + .7 * Math.random()), v = h * (2 + Math.random() * 4) * power; drops.add({ x: x + (Math.random() - .5) * h, y, vx: cos(a) * v, vy: sin(a) * v, fall: h * 14, life: .35 + Math.random() * .3, s: h * (.05 + Math.random() * .09), c: c && k % 2 ? c : k % 3 ? '#ffffff' : '#c9f4ff' }); }
  }
  /* 그려 둘 그림의 양을 아낀다: NPC는 조금 거칠게, 물속 동작은 네 장면만 */
  const fine = (i: number) => view.D * (i === ME ? 1 : .8), slowly = (ph: number) => floor(ph / (PI / 2)) * (PI / 2) + .01;
  const at = () => ({ x: middle(lanes[ME], ME, laneH * SIZE) + laneH * 1.1 * dir, y: ly(ME) });

  function press(d: Side, late: number, by: 'touch' | 'key') {
    lit[d] = clock + .1;
    if (phase === 'mark' || phase === 'end') return;
    if (phase === 'set') { if (!early) { early = true; mine.hold = .7; tell('앗, 아직!', CORAL); shout('부정 출발!'); sfx.bad(); buzz(60); } return; }
    if (phase !== 'swim') return; taps[by]++;
    const cue = mine.cue !== null || mine.near !== null, a = mine.tap(d, max(0, t + (abs(late) < .3 ? late : 0))); if (!a) return; const q = at();
    if (a.what === 'dive') { big = ''; if (a.quick) { shout('번개 출발!'); sfx.cheer(0); } tell(a.quick ? '번개 출발!' : '풍덩!', CORAL); next = 'L'; buzz(20); return; }
    if (a.what === 'breath') { shout('푸하!'); tell('숨쉬기 성공!', CORAL); sfx.breath(); sfx.ding(12); buzz(20); splash(q.x, q.y, 14, .8, SUN); pop = ring = 1; next = null; return; }
    if (a.what === 'early') { tell('지금은 번갈아!', '#7d90b8'); return; }
    if (a.what === 'touch') { tell(a.how === 'perfect' ? '손끝 쭉!' : '조금 빨라요', a.how === 'perfect' ? CORAL : INK); if (a.how === 'perfect') { sfx.ding(24); ring = 1; } next = null; return; }
    if (a.what === 'turn') { next = null; ready = a.how; if (a.how === 'late') { tell('다시 출발!', INK); pushed(); } else tell(a.how === 'perfect' ? '지금이야!' : '조금 빨라요', a.how === 'perfect' ? CORAL : INK); return; }
    if (a.what !== 'stroke') return; const r = a.tap; strokes++; next = d === 'L' ? 'R' : 'L';
    if (cue && (r.kind === 'same' || r.kind === 'fast')) return; // 두 버튼을 함께 누르려던 중일 수 있다
    const b = mine.beat; tell(...JUDGE[r.kind]);
    if (r.kind === 'same' || r.kind === 'fast') { sfx.bad(); combo = level = 0; return; }
    if (r.dt > 0) { hist.push([clamp(r.dt / .65, .08, 1), r.kind]); if (hist.length > 12) hist.shift(); }
    const good = r.kind === 'perfect' || r.kind === 'good'; combo = b.combo; const lv = heat(combo, STEPS); sfx.splash(.15 + (good ? .12 : 0) + lv * .05); buzz(r.kind === 'perfect' ? 18 : 8);
    if (body.state === 'swim') splash(q.x, q.y, (good ? 5 : 2) + lv * 2, .7 + lv * .12, lv ? HEAT[lv] : undefined);
    if (good) { pop = 1; if (r.kind === 'perfect') { ring = 1; sfx.ding(combo * 1.5); if (combo >= 4) sfx.clap(combo); } for (let k = 0; k < (r.kind === 'perfect' ? 2 + lv : 0); k++) { const z = Math.random() * 6.3; drops.add({ kind: 'star', x: q.x - dir * laneH, y: q.y - laneH * .4, vx: cos(z) * laneH * 3, vy: sin(z) * laneH * 3 - laneH * 2, life: .6, s: laneH * (.16 + Math.random() * .16), c: k % 2 ? '#fff' : HEAT[max(1, lv)], r: z }); } }
    if (lv > level) { shout(combo + '번 연속!'); sfx.cheer(lv >= 3 ? 1 : 0); } level = lv;
  }
  /** 벽을 차고 나가는 순간 */
  function pushed() {
    const k = body.turn; sfx.push(k === 'perfect'); wall = clock; const x = lx(POOL, ME), y = ly(ME);
    if (k === 'perfect') { shout('완벽한 턴!'); shake = .16; freeze = calm ? 0 : .05; buzz(60); sfx.cheer(1); splash(x - laneH, y, 34, 1.5, SUN); } else { if (k === 'early') shout('턴!'); splash(x - laneH, y, 16, 1); }
  }

  /* ----- 진행 ----- */
  function update(dt: number) {
    clock += dt; pt += dt; pop = max(0, pop - dt * 4); ring = max(0, ring - dt * 2.6); shake = max(0, shake - dt); drops.step(dt);
    if (party) { const now = party.t; if (phase === 'mark') pt = now + setLen + 3.7; else if (phase === 'set') pt = now + setLen; if (phase === 'result') { t = now; for (const l of lanes) { l.npc?.step(t, dt); l.ph += dt * 9; } } }
    if (phase === 'result') { if (clock - resAt > 4) { claps(0); roar(.1); } return; }
    if (phase === 'mark') { // 조작판이 스스로 눌리며 두 가지 조작을 보여 준다: 번갈아 젓기, 신호가 뜨면 함께
      prepareSome(); prepareSome(); const n = floor((pt - .4) / .32); if (n >= demo && n < 5) { demo = n + 1; const l = n % 2 === 0; lit[l ? 'L' : 'R'] = clock + .16; sfx.tick(l); tell('번갈아 저어요'); }
      if (pt > 2.2 && demo < 9) { demo = 9; tell('신호가 뜨면 함께!', CORAL); } if (pt > 2.5 && pt < 3.4) { const on = (pt - 2.5) % .45 < .2; if (on && lit.L < clock) { lit.L = lit.R = clock + .2; sfx.tick(false); } }
      if (pt > 3.7) { phase = 'set'; pt = 0; big = '차렷'; tell('기다려요'); sfx.ready(); roar(.1); } return;
    }
    if (phase === 'set') { if (pt > setLen) { phase = 'swim'; pt = 0; big = '탕!'; sfx.gun(); buzz(60); shake = .15; roar(.5); if (!early) tell('뛰어요!', CORAL); } return; }
    if (freeze > 0) { freeze -= dt; return; }
    if (party && body.fin === null && party.t - t > TAKE) { if (ready2 && t > 0) regain(); t = party.t; }
    for (let left = party ? party.t - t : dt * scale; left > 1e-6;) { const h = min(left, 1 / 120); left -= h; t += h; mine.step(h, t); }
    report(false);
    lanes.forEach((l, i) => {
      l.npc?.step(t, dt); const s = stateOf(l), v = vOf(l), me = i === ME, h = laneH * SIZE;
      l.ph += l.npc ? (s === 'swim' ? v * 2.9 : 9) * dt * scale : s === 'swim' ? clamp((strokes * PI - l.ph) * 9, 0, 22) * dt * scale : 9 * dt * scale;
      if (!l.npc && s !== 'swim') strokes = Math.ceil(l.ph / PI);
      if (s === 'dive') l.wake = clock; else if (l.wake && l.was === 'dive') { const x = middle(l, i, h) + h * .3; if (x > -60 && x < view.W + 60) splash(x, ly(i), me ? 26 : 9, me ? 1.3 : .9); if (me) { sfx.splash(1); shake = .1; } }
      if (l.was === 'flip' && s === 'glide') { if (me) pushed(); else if (abs(lx(POOL, i) - view.W / 2) < view.W * .6) splash(lx(POOL, i) - laneH, ly(i), 8, .9); }
      if (l.was !== 'bump' && s === 'bump') { if (me) { ready = 'late'; tell('쿵! 함께 눌러요', CORAL); shout('쿵!'); sfx.fall(); buzz(80); shake = .2; combo = level = 0; } for (let k = 0; k < 6; k++) drops.add({ kind: 'star', x: lx(POOL, i) - laneH * .6, y: ly(i) - laneH * .5, vx: cos(k) * laneH * 3, vy: sin(k) * laneH * 3, life: .7, s: laneH * .24, c: SUN, r: k }); }
      if (me && l.was === 'bump' && s === 'glide' && clock - wall > .1) pushed();
      if (l.was !== 'done' && s === 'done') { splash(lx(0, i) + laneH * .3, ly(i), me ? 22 : 8, 1); if (!me && body.fin === null) { const n = 1 + lanes.filter(o => o !== l && stateOf(o) === 'done').length; if (n <= 3) talk(`${l.name} ${n}등으로 터치!`); } }
      l.was = s;
    });
    if (phase === 'swim') {
      if (pt > .8 && body.state !== 'block') big = ''; const missed = mine.missed;
      const p = body.pos / DIST; roar(.42 + .5 * p * p); claps(p > .75 ? .75 : combo >= 9 ? .4 : 0);
      if (mine.cue !== null && clock > beatAt) { beatAt = clock + .3; sfx.bubble(); } if (missed && !said.has('m' + missed)) { said.add('m' + missed); tell('숨이 차요!', '#7d90b8'); combo = level = 0; }
      if (p > .84 && clock > beatAt) { beatAt = clock + .5; sfx.heart(); }
      if (early && t > mine.hold && body.state === 'block') tell('지금 뛰어요!', CORAL); chatter();
      if (body.fin !== null) finish(); else if (t > LIMIT) { phase = 'end'; pt = 0; wait = .2; }
    } else if (phase === 'end') { if (pt > .8) { scale = 1; if (party && !settled) settle(); } if (pt > wait) { if (close && !photo) { photo = true; big = ''; wait += 2.2; sfx.ready(); } else results(); } }
    if (say && clock - sayT > 2.2) say = '';
  }
  function chatter() {
    for (const l of lanes) {
      if (l.id === 'dolphin') once('dolphin', stateOf(l) === 'glide' && l.npc!.pos > 5.4, () => '돌고래, 아직도 물속에 있습니다!');
      if (l.id === 'frog') once('frog', l.npc!.pos > POOL + .5, () => '개구리, 턴이 멋집니다!');
      if (l.id === 'splash') once('splash', l.npc!.tired, () => '물장구, 숨이 찹니다!');
      if (l.id === 'duck') once('duck', stateOf(l) === 'bump', () => '오리, 벽에 콩 부딪혔습니다!');
    }
    once('back', body.pos > POOL + 4, () => (save.nick || '나') + ' 선수, 돌아오면서 ' + rank() + '등!'); once('last', body.pos > 43, () => '손끝 터치만 남았습니다!');
  }
  const rank = () => 1 + lanes.filter(l => l.npc && l.npc.pos > body.pos).length;
  const table = () => lanes.map(l => ({ l, t: (l.npc ? l.npc.fin : body.fin) ?? Infinity })).sort((a, b) => a.t - b.t);
  function finish() {
    phase = 'end'; pt = 0; body.fin = Number(body.fin!.toFixed(3)); next = null; tell('터치!', CORAL);
    if (party) { report(true); wait = 3; big = '터치!'; buzz(80); shake = .15; claps(1); roar(.9); sfx.splash(1); sfx.cheer(1); return; } settle(); // 거의 함께 들어온 친구의 기록이 올 때까지 잠깐 기다린다
  }
  function settle() {
    settled = true; const my = body.fin!, T = table(); place = T.findIndex(x => !x.l.npc) + 1; big = place + '등!'; if (!party) { buzz(80); shake = .15; scale = calm ? 1 : .25; claps(1); roar(.9); sfx.splash(1); }
    talk(place === 1 ? '가장 먼저 터치했습니다!' : '터치! 끝까지 잘 헤엄쳤습니다!'); if (place === 1) { sfx.win(); drops.paper(SH); } else sfx.done();
    if (!party) for (const x of T) if (x.l.npc) { const d = abs(x.t - my); if (d < .12 && (!close || d < close.d)) close = { d, n: x.l.name }; } snap = !!close;
  }
  const rows = () => table().map(x => ({ name: x.l.name, look: x.l.look, me: !x.l.npc, npc: isNpc(x.l), out: !isFinite(x.t), score: isFinite(x.t) ? x.t.toFixed(2) + '초' : party && x.l.npc && t < LIMIT ? '헤엄치는 중' : '기록 없음' }));
  /** 늦게 들어오는 친구까지 순위에 바로 보여 준다 */
  function live() { if (!party || !res) return; res.rows = rows(); res.place = res.rows.findIndex(r => r.me) + 1; res.title = `${party.group ? party.group + ' ' : ''}${res.place}등, ${body.fin === null ? '기록 없음' : body.fin.toFixed(2) + '초'}`; }
  function results() {
    const T = table(), my = body.fin, by = taps.touch >= taps.key ? 'touch' : 'key', notes: string[] = []; place = T.findIndex(x => !x.l.npc) + 1;
    if (my !== null) {
      const old = R.best[by]; if (old === null) { notes.push('첫 기록이 생겼어요!'); R.best[by] = my; } else if (my < old - .004) { notes.push(`내 기록 깨기 메달! ${(old - my).toFixed(2)}초 빨라졌어요.`); R.best[by] = my; } else notes.push(`내 최고 기록은 ${old.toFixed(2)}초.`);
      R.recent = [...R.recent, my].slice(-5); const word = klass.record('swim', my); if (word) notes.unshift(word);
    }
    if (party) { if (place > 1) notes.push(mine.missed ? '물방울이 뜨면 두 버튼을 함께 눌러요.' : '똑같은 박자로 저으면 더 빨라요.'); }
    else if (place === 1 && !R.badges.includes(st)) { R.badges.push(st); notes.unshift(S.badge + ' 뱃지를 땄어요!'); }
    else if (place > 1) notes.push(mine.missed ? '물방울이 뜨면 두 버튼을 함께 눌러요.' : ready === 'late' ? '벽에 닿기 전에 두 버튼을 함께 눌러요.' : ready === 'early' ? '벽에 조금 더 가까이 가서 턴해 보세요.' : mine.beat.q < .6 ? '빨리보다 똑같은 박자로 저어 보세요.' : '젓는 박자가 고르게 이어졌어요.');
    const up = !party && place <= 3 && my !== null && st < 2 ? st + 1 : st; resAt = clock; phase = 'result'; big = ''; roar(.25);
    res = { title: `${S.name} ${place}등, ${my === null ? '기록 없음' : my.toFixed(2) + '초'}`, notes, place, next: up !== st ? SWIM_STAGES[up].name + '으로!' : '한 판 더!', age: 0, clock: 0, kit: 'swim', party, rows: rows() };
    if (!party) R.stage = up; store(); party?.done();
  }

  /* ----- 그리기 ----- */
  function pool(a: Area) {
    const { W } = view, H = SH, bot = top0 + laneH * 8, sky = g.createLinearGradient(0, 0, 0, top0); sky.addColorStop(0, '#58c4f7'); sky.addColorStop(1, '#c9f1ff'); g.fillStyle = sky; g.fillRect(-60, -60, W + 120, H + 60);
    const f = a.crowd[floor(clock * (phase === 'swim' || phase === 'end' ? 7 : 2)) % 2], h = SH * .3, tw = h * 4; for (let x = -((cam * ppm * .4) % tw + tw) % tw; x < W; x += tw) g.drawImage(f, x, top0 - h, tw + 1, h);
    // 물가 바닥과 물
    const wide = max(lx(0, -.5), lx(0, 7.5)) > -20 || min(lx(POOL, -.5), lx(POOL, 7.5)) < W + 20; if (wide) deck(top0 - laneH * .75, H); else { deck(top0 - laneH * .75, top0); g.fillStyle = '#ffd9a6'; g.fillRect(-60, bot, W + 120, H - bot + 60); } // 벽이 안 보이면 물에 가릴 바닥은 그리지 않는다
    const edge = (m: number, off = 0) => [lx(m, -.5) + off, lx(m, 7.5) + off], [l0, l1] = edge(0), [r0, r1] = edge(POOL), water = g.createLinearGradient(0, top0, 0, bot); water.addColorStop(0, '#5fd8f2'); water.addColorStop(1, '#22a9de');
    g.fillStyle = 'rgba(20,80,140,.25)'; quad(l0 - 7, l1 - 7, r0 + 7, r1 + 7, top0 - 3, bot + 9); g.fillStyle = water; quad(l0, l1, r0, r1, top0, bot);
    const lane = (i: number, a = 0, b = POOL) => quad(lx(a, i - .5), lx(a, i + .5), lx(b, i - .5), lx(b, i + .5), top0 + i * laneH, top0 + (i + 1) * laneH);
    g.fillStyle = 'rgba(255,255,255,.09)'; for (let i = 0; i < 8; i += 2) lane(i); g.fillStyle = 'rgba(255,255,255,.2)'; lane(ME); const lv = phase === 'swim' ? heat(combo, STEPS) : 0; if (lv) { g.globalAlpha = .08 + .05 * lv + .2 * pop; g.fillStyle = '#e9ffff'; lane(ME); g.globalAlpha = 1; }
    // 바닥의 짙은 줄. 벽 앞에서 끝나서 거리를 알려 준다
    g.fillStyle = 'rgba(10,70,150,.2)'; for (let i = 0; i < 8; i++) { const y = ly(i) + laneH * .1; g.fillRect(lx(1.6, i), y, ppm * (POOL - 3.2), laneH * .12); }
    marks(lane); // 내 레인의 판정 자리
    g.strokeStyle = 'rgba(255,255,255,.42)'; g.lineWidth = max(1.5, laneH * .045); g.lineCap = 'round'; g.beginPath(); const gap = ppm * 1.7, first = max(1, floor((cam - W * side / ppm) / 1.7) - 1), last = min(floor(POOL / 1.7) - 1, first + Math.ceil(W / gap) + 3); for (let i = 0; i < 8; i++) for (let k = first; k < last; k++) { const x = lx(k * 1.7 + (i * 7 % 5) * .33, i) + sin(clock * .9 + k + i) * laneH * .25, y = top0 + (i + .3 + (k * 3 + i) % 4 * .15) * laneH, w = laneH * (.35 + .12 * sin(clock * 1.3 + k * 2)); g.moveTo(x - w, y); g.quadraticCurveTo(x, y - laneH * .1, x + w, y); } g.stroke();
    // 레인 줄: 벽에서 5m까지는 산호색, 나머지는 흰색과 노랑
    const rope = ropes(), rh = rope.height / view.D; for (let i = 1; i < 8; i++) g.drawImage(rope, lx(0, i - .5), top0 + i * laneH - rh / 2 + sin(clock * 2 + i) * 1.5, rope.width / view.D, rh);
    // 돌아올 벽과 출발 벽의 터치판, 출발대
    for (let i = 0; i < 8; i++) { const y = top0 + i * laneH; for (const [m, s] of [[0, -1], [POOL, 1]]) { const x = lx(m, i); if (x < -80 || x > W + 80) continue; g.fillStyle = i === ME ? SUN : '#ffffff'; g.fillRect(x + (s < 0 ? -laneH * .22 : 0), y + laneH * .12, laneH * .22, laneH * .76);
      if (s < 0) { const bx = x - laneH * 1.75, by = y + laneH * .2, bw = laneH * 1.4; box(bx, by, bw, laneH * .62, 5, '#b9cfe2'); box(bx, by - laneH * .16, bw, laneH * .6, 6, i === ME ? SUN : '#ffffff'); text(String(i + 1), bx + bw * .24, by + laneH * .15, laneH * .46, INK, 'center'); } } }
    for (const [m, s] of [[5, 0], [POOL - 5, 0]]) { const a0 = lx(m, -.8) + s, b0 = lx(m, 7.8); if (max(a0, b0) < -40 || min(a0, b0) > W + 40) continue; g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 2; g.beginPath(); g.moveTo(a0, top0 - laneH * 1.5); g.lineTo(a0, top0); g.stroke(); g.fillStyle = TRACK; g.beginPath(); g.moveTo(a0, top0 - laneH * 1.5); g.lineTo(a0 + laneH * .9, top0 - laneH * 1.2 + sin(clock * 5) * 2); g.lineTo(a0, top0 - laneH * .9); g.fill(); }
  }
  /* 레인 줄은 한 번만 그려 두고 일곱 번 찍는다 */
  let rope: HTMLCanvasElement | null = null, ropeId = '';
  function ropes() {
    const id = [ppm, laneH, view.D].map(n => n.toFixed(2)).join(); if (rope && ropeId === id) return rope; ropeId = id; rope = document.createElement('canvas');
    const D = view.D, len = ppm * POOL, dot = max(5, laneH * .2), h = dot * .6, amp = 1.5, c = rope.getContext('2d')!; rope.width = Math.ceil(len * D); rope.height = Math.ceil((h + amp * 2) * D); c.scale(D, D);
    for (let k = 0, x = 0; x < len; k++, x += dot * 1.5) { const m = x / ppm; c.fillStyle = m < 5 || m > POOL - 5 ? '#ff6b58' : k % 4 < 2 ? '#ffffff' : SUN; c.fillRect(x, amp + sin(k * .5) * amp, dot * 1.15, h); }
    return rope;
  }
  /** 물가: 따뜻한 색 타일 위에 파라솔과 튜브 */
  function deck(y0: number, H: number) {
    const { W } = view, w = ppm * .8, a = (y0 - top0) / laneH - .5, b = (H - top0) / laneH - .5; g.fillStyle = '#ffd9a6'; g.fillRect(-60, y0, W + 120, H - y0 + (H > top0 ? 60 : 0)); g.fillStyle = '#ffe4bf';
    for (let k = floor((cam - W * side / ppm) / 1.6) - 2; k * 1.6 < cam + W / ppm + 3; k++) quad(lx(k * 1.6, a), lx(k * 1.6, b), lx(k * 1.6, a) + w, lx(k * 1.6, b) + w, y0, H);
    if (H <= top0) return; const r = laneH * 1.25; for (const [m, i, k] of [[-5.6, 1.1, 0], [-7.6, 5, 1], [-4.4, 6.4, 2], [POOL + 2.4, .9, 0], [POOL + 3.1, 4.6, 2], [POOL + 5.6, 2.6, 1], [POOL + 6.2, 6.3, 0]]) {
      const x = lx(m, i), y = ly(i); if (x < -r * 2 || x > W + r * 2) continue; const cols = [TRACK, '#4a86ff', SUN]; g.fillStyle = 'rgba(150,80,30,.2)'; g.beginPath(); g.ellipse(x + r * .15, y + r * .25, r * 1.05, r * .62, 0, 0, 7); g.fill();
      if (k === 2) { g.lineWidth = r * .34; for (let q = 0; q < 8; q++) { g.strokeStyle = q % 2 ? '#fff' : TRACK; g.beginPath(); g.ellipse(x, y, r * .6, r * .4, 0, q * PI / 4, (q + 1) * PI / 4); g.stroke(); } }
      else for (let q = 0; q < 8; q++) { g.fillStyle = q % 2 ? '#fff' : cols[k]; g.beginPath(); g.moveTo(x, y - r * .3); g.ellipse(x, y, r, r * .62, 0, q * PI / 4, (q + 1) * PI / 4); g.fill(); }
    }
  }
  function quad(a: number, b: number, c: number, d: number, y0: number, y1: number) { g.beginPath(); g.moveTo(a, y0); g.lineTo(c, y0); g.lineTo(d, y1); g.lineTo(b, y1); g.closePath(); g.fill(); }
  /** 벽 앞 바닥에 칠해 둔 판정 자리: 노랑은 조금 빠름, 산호색은 딱 좋음 */
  function marks(lane: (i: number, a: number, b: number) => void) {
    const home = body.pos >= POOL, n = mine.near, glow = n !== null && n < NEAR ? .95 : .6; if (phase !== 'swim') return;
    g.globalAlpha = glow; g.fillStyle = SUN; if (home) lane(ME, HIT, NEAR); else lane(ME, POOL - NEAR, POOL - HIT); g.fillStyle = '#ff5a4c'; if (home) lane(ME, 0, HIT); else lane(ME, POOL - HIT, POOL); g.globalAlpha = 1;
  }
  function swimmer(l: Lane, i: number) {
    const h = laneH * SIZE, s = stateOf(l), p = posOf(l), v = vOf(l), me = i === ME, y = ly(i), x = middle(l, i, h), back = p > POOL || (p === POOL && s === 'glide'), d = back ? -1 : 1, age = me ? t - body.since : 0;
    if (x < -h || x > view.W + h) return; const foot = y + h * .55, W2 = WATER;
    const put = (pose: Pose, ph: number, face: Face, X = x, Y = foot, turn = 0, fl = back) => { const q = pose === 'glide' ? slowly(ph) : ph; if (!turn) { stamp(g, l.look, pose, q, face, X, Y, h, fine(i), fl, 'swim'); return; } g.save(); g.translate(X, Y - h * .55); g.rotate(turn); stamp(g, l.look, pose, q, face, 0, h * .55, h, fine(i), fl, 'swim'); g.restore(); };
    /* 몸의 아랫부분을 물빛으로 덮는다. deep이면 온몸이 물속 */
    const cover = (deep: boolean, half = h * .62, X = x) => { g.fillStyle = W2; g.globalAlpha = deep ? .5 : .74; g.beginPath(); if (deep) g.ellipse(X, y, half * 1.08, h * .24, 0, 0, 7); else { g.ellipse(X, y + h * .17, half, h * .13, 0, 0, 7); } g.fill(); g.globalAlpha = 1; };
    const foam = (X: number, w: number) => { g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = max(2, laneH * .08); g.beginPath(); for (let k = 0; k <= 8; k++) { const q = X - w + w * 2 * k / 8, z = y + h * .075 + sin(clock * 12 + k * 1.7 + i) * laneH * .05; k ? g.lineTo(q, z) : g.moveTo(q, z); } g.stroke(); };
    if (s === 'block') { const by = top0 + (i + .16) * laneH, wob = me && early && phase !== 'mark' && t < mine.hold ? sin(clock * 22) * .14 : 0; put(phase === 'mark' ? 'stand' : 'set', 0, wob ? 'ouch' : 'go', lx(0, i) - laneH * .95, by + laneH * .28, wob, false); }
    else if (s === 'dive') { const k = clamp(p / 2.2, 0, 1); put('glide', 1, 'go', x, foot - laneH * .5 * (1 - k) - sin(k * PI) * h * .5, -.35 + k * .85); }
    else if (s === 'flip') { const k = me ? clamp(age / .42, 0, 1) : (clock * 2.4) % 1; put('tuck', 0, 'go', x, foot, k * TURN, false); cover(true, h * .3); }
    else if (s === 'bump') { put('glide', 0, 'ouch', x + sin(clock * 40) * 2); cover(false); foam(x, h * .4); }
    else if (s === 'glide' || s === 'reach') { const deep = s === 'glide'; put('glide', l.ph, 'go'); cover(deep); if (!deep) foam(x, h * .5); else if (!calm) { g.fillStyle = 'rgba(255,255,255,.8)'; for (let k = 0; k < 5; k++) { const o = (clock * 1.8 + k * .21 + i * .13) % 1; g.beginPath(); g.arc(x + d * h * (.3 - o * 1.1), y - h * (.05 + .13 * o) + sin(k * 3 + clock * 5) * 3, laneH * .07 * (1.2 - o), 0, 7); g.fill(); } } }
    else if (s === 'done') { g.save(); g.beginPath(); g.rect(x - h, y - h * 2, h * 2, h * 2 + laneH * .12); g.clip(); put('cheer', clock * 6 + i, 'joy', x, y + h * .42); g.restore(); foam(x, h * .24); }
    else { // 헤엄. 숨을 쉬면 얼굴이 웃고, 숨이 차면 물거품이 커진다
      const tired = me ? t - body.tired < 1.8 : l.npc!.tired, joy = me && clock - wordAt < .6 && word === '푸하!'; put('swim', l.ph, tired ? 'ouch' : joy ? 'joy' : 'go', x, foot + sin(clock * 5 + i) * laneH * .04); cover(false); foam(x, h * .5);
      g.fillStyle = 'rgba(255,255,255,.75)'; for (let k = 0; k < 4; k++) { const o = (clock * 2.2 + k * .25) % 1; g.beginPath(); g.ellipse(x - d * h * (.5 + o * .55 * min(1.3, v / 1.6)), y + h * .03 + sin(k * 2.4) * laneH * .1, laneH * .16 * (1 - o * .6), laneH * .09 * (1 - o * .6), 0, 0, 7); g.fill(); }
      if (tired) for (let k = 0; k < 3; k++) { g.fillStyle = '#c9f4ff'; g.beginPath(); g.arc(x + d * h * .3 + sin(clock * 9 + k * 2) * h * .2, y - h * .35 - ((clock * 60 + k * 14) % 30), laneH * .08, 0, 7); g.fill(); }
    }
    if (me) mark(x, y, h, s);
  }
  const TURN = PI * 2;
  /* 내 선수 표시, 이어진 횟수, 고리 */
  function mark(x: number, y: number, h: number, s: State) {
    if (ring > 0) { const k = 1 - ring; g.globalAlpha = ring; g.strokeStyle = HEAT[max(1, heat(combo, STEPS))]; g.lineWidth = 2 + 6 * ring; g.beginPath(); g.ellipse(x, y, h * (.45 + k * .5), h * (.12 + k * .16), 0, 0, 7); g.stroke(); g.globalAlpha = 1; }
    const ty = s === 'block' ? y - h * 1.12 : y - h * (s === 'done' ? .85 : .42); g.fillStyle = SUN; g.strokeStyle = '#fff'; g.lineWidth = 5; g.lineJoin = 'round'; g.beginPath(); g.moveTo(x - 10, ty - 8); g.lineTo(x + 10, ty - 8); g.lineTo(x, ty + 6); g.closePath(); g.stroke(); g.fill();
    if (phase !== 'swim') return;
    if (mine.cue !== null) { // 숨쉬기 신호: 줄어드는 물방울
      const k = clamp((t - mine.cue) / BREATH_LEN, 0, 1), r = h * .34, bx = x + dir * h * .3, by = y - h * .75; g.fillStyle = 'rgba(255,255,255,.95)'; g.beginPath(); g.arc(bx, by, r, 0, 7); g.fill(); g.strokeStyle = TRACK; g.lineWidth = r * .2; g.beginPath(); g.arc(bx, by, r * .98, -PI / 2, -PI / 2 + TURN * (1 - k)); g.stroke(); text('숨!', bx, by + 1, r * 1.02, CORAL, 'center'); return;
    }
    if (combo >= 3) { const lv = heat(combo, STEPS), px = h * (.2 + lv * .03) * (1 + pop * .35), c = String(combo), w = max(px * 1.5, width(c, px) + px * .8), bx = x + h * .2, by = y - h * .5 - px * .9; box(bx, by, w, px * 1.4, px, lv ? HEAT[lv] : '#fff', 3); text(c, bx + w / 2, by + px * .74, px, lv > 1 ? '#fff' : INK, 'center'); }
  }
  /** 조작판 가운데: 보통은 박자 막대, 벽 앞에서는 자리 맞추기, 숨쉬기 신호에는 물방울 */
  function panel(x: number, y: number, w: number, h: number) {
    const near = phase === 'swim' ? mine.near : null, cue = phase === 'swim' && mine.cue !== null, cx = x + w / 2;
    if (cue) { const k = clamp((t - mine.cue!) / BREATH_LEN, 0, 1), r = min(w * .3, h * .36), cy = y + h * .44; g.fillStyle = '#fff'; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill(); g.strokeStyle = TRACK; g.lineWidth = r * .17; g.beginPath(); g.arc(cx, cy, r, -PI / 2, -PI / 2 + TURN * (1 - k)); g.stroke(); text('숨!', cx, cy + 2, r * .9, CORAL, 'center'); text('두 버튼 함께!', cx, y + h - 14, clamp(w * .1, 15, 24), INK, 'center', 0, w); return; }
    if (near === null || !body.v) { bars(hist, mine.beat.q, judge, jc, x, y, w, h); return; }
    const home = body.pos >= POOL, by = y + h * .5, bh = min(h * .24, w * .16), f = (m: number) => home ? x + w * m / 5 : x + w - w * m / 5; text(near < NEAR ? '지금 함께!' : home ? '손끝 터치!' : '벽에서 턴!', cx, y + h * .2, clamp(w * .15, 20, 40), near < NEAR ? CORAL : INK, 'center', 0, w);
    box(x, by, w, bh, bh / 2, '#fff'); g.save(); g.clip(); g.fillStyle = SUN; g.fillRect(min(f(HIT), f(NEAR)), by, abs(f(NEAR) - f(HIT)), bh); g.fillStyle = CORAL; g.fillRect(min(f(0), f(HIT)), by, abs(f(HIT) - f(0)), bh); g.restore();
    const q = f(near); g.fillStyle = myLook().shirt; g.strokeStyle = '#fff'; g.lineWidth = 5; g.beginPath(); g.arc(q, by + bh / 2, bh * .72, 0, 7); g.fill(); g.stroke(); text('빨간 칸에서 두 버튼', cx, y + h - 14, clamp(w * .08, 14, 20), INK, 'center', 0, w);
  }
  let shape = '';
  function draw(a: Area) {
    const { W, H, D } = view; SH = a.SH; if (phase === 'result') SH += a.PAD; top0 = SH * .3; laneH = SH * .68 / 8; ppm = max(W / 11.5, SH * .13);
    if (phase === 'result') { side = .5; cam = 6; ppm = W / 14; pool(a); live(); res!.age = clock - resAt; res!.clock = clock; podium(res!, leave, again); drops.draw(true); return; }
    const id = [W, H, D].map(n => n.toFixed(2)).join(); if (id !== shape) { shape = id; 
      prepareList(lanes.flatMap((l, i) => { const d = fine(i), one = (p: Pose, ph: number, f: Face = 'go'): [Look, Pose, number, Face, number] => [l.look, p, ph, f, d]; return [one('stand', 0), one('set', 0), one('tuck', 0), ...[0, 1, 2, 3].map(k => one('glide', slowly(k * PI / 2 + .01))), ...Array.from({ length: 16 }, (_, k) => one('swim', (k + .5) / 16 * PI * 2))]; }).reverse(), laneH * SIZE, 'swim'); }
    dir = body.pos > POOL || (body.pos === POOL && body.state === 'glide') ? -1 : 1; const aim = W > H ? .42 : .68, was = lx(0, ME); side += ((dir > 0 ? aim : 1 - aim) - side) * .05; const target = world(body.pos) + (body.state === 'block' ? .9 : 0); cam += (target - cam) * (phase === 'mark' ? 1 : .16); drops.shift(lx(0, ME) - was);
    g.save(); g.beginPath(); g.rect(0, 0, W, SH); g.clip(); if (shake > 0 && !calm) g.translate((Math.random() - .5) * 12, (Math.random() - .5) * 12);
    if (phase === 'end' && body.fin !== null && pt < 1.1 && !calm) { const z = 1 + .35 * sin(pt / 1.1 * PI), x = lx(0, ME), y = ly(ME); g.translate(x, y); g.scale(z, z); g.translate(-x, -y); }
    pool(a); lanes.forEach(swimmer); drops.draw(false);
    if (snap) { snap = false; const c = document.createElement('canvas'); c.width = 840; c.height = 420; const sw = min(W, laneH * 14), sh = min(SH, sw / 2); c.getContext('2d')!.drawImage(cv, clamp(lx(0, ME) - sw * .3, 0, W - sw) * D, clamp(ly(ME) - sh * .55, 0, SH - sh) * D, sw * D, sh * D, 0, 0, 840, 420); shot = c; }
    g.restore();
    const land = W > H, fs = clamp(laneH * .56, 11, land ? 22 : 14), right = dir < 0; lanes.forEach((l, i) => { const y = top0 + (i + .5) * laneH, w = fs * (land ? 5.4 : 4.4), x = right ? W - view.r - w : view.l; box(right ? x : -12, y - laneH * .4, w + 12 + (right ? 0 : view.l), laneH * .8, 9, i === ME ? SUN : 'rgba(255,255,255,.88)'); text(i + 1 + ' ' + l.name, x + 7, y, fs, INK, 'left', 0, fs * (i === ME ? 4.8 : 3.6)); if (isNpc(l) && land) text('NPC', x + w - 6, y, fs * .55, '#7d90b8', 'right'); });
    topBar(t.toFixed(2), phase === 'swim' ? rank() + '등' : phase === 'end' && (!party || settled) ? place + '등' : party?.group || '50m', lanes.map((l, i) => ({ p: posOf(l) / DIST, c: l.look.shirt, me: i === ME })), [.5, 1], say);
    const z = clock - wordAt; if (z < 1 && phase !== 'end') { const k = z < .18 && !calm ? .5 + z / .18 * .65 : 1 + max(0, .15 - (z - .18)), px = clamp(W * .055, 28, 64) * k, x = W * (W > H ? (dir > 0 ? .74 : .28) : .5), y = SH * (W > H ? .42 : .29) - z * 10, w = width(word, px) + px, bad = word === '쿵!' || word === '부정 출발!'; g.globalAlpha = clamp((1 - z) * 4, 0, 1); box(x - w / 2, y - px * .8, w, px * 1.6, px, bad ? '#7d90b8' : TRACK, 5); text(word, x, y + 1, px, '#fff', 'center'); g.globalAlpha = 1; }
    if (big) text(big, W * (W > H ? .68 : .5), SH * (W > H ? .44 : .24), clamp(W * .11, 50, 120), '#fff', 'center', 14);
    const both = phase === 'swim' ? mine.cue !== null || (mine.near !== null && mine.near < NEAR) || body.state === 'bump' : phase === 'mark' && pt > 2.2, go = phase === 'swim' && body.state === 'block' && t > mine.hold;
    pads(a, { L: lit.L > clock, R: lit.R > clock, next: both || phase !== 'swim' ? null : go ? (clock * 5 % 2 < 1 ? 'L' : 'R') : next, both, clock, pop }, panel);
    if (photo && shot && close) { const w = min(560, W * .8, H * 1.05), x = W / 2 - w / 2, y = max(8, H * .42 - w * .32), f = clamp(w * .05, 16, 26); box(x - 12, y - 12, w + 24, w / 2 + f * 2 + 18, 22, '#fff', 6); g.drawImage(shot, x, y, w, w / 2); text(`손끝 차이! ${close.n} 선수와 ${close.d < .01 ? '0.01초보다 작은 차이' : close.d.toFixed(2) + '초 차이'}`, W / 2, y + w / 2 + f + 3, f, INK, 'center', 0, w); }
    drops.draw(true);
  }
  return { get playing() { return phase !== 'result'; }, press, update, draw };
}

const look = (id: string) => SWIMMERS.find(n => n.id === id)!.look;
export const SWIM: Sport = { id: 'swim', name: '수영 50m', ask: '누구랑 헤엄칠래?', colors: ['#a8ecff', '#38b6ea'], kit: 'swim', pose: 'swim', rivals: [['jelly', 'duck'], ['dolphin', 'frog'], ['champ']].map(a => a.map(look)), make: swim, board: { full: DIST, text: n => n.fin ? n.t.toFixed(2) + '초' : floor(n.value) + 'm', order: raceOrder } };
