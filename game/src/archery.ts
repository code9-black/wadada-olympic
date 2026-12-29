/* 양궁: 소개 → 다섯 발씩 번갈아 쏘기(깃발 보기 → 반대로 겨누기 → 두 버튼 꾹 → 떼기) → 같으면 한 발 더 → 시상식 */
import { clamp, type Side } from './rules.ts';
import { ARCHERS, ARROWS, BOW_STAGES, Bow, CLOCK, FULL, MOST, PARTY_STAGES, RIVALS, STEP, planShots, planWinds, windAt, type Hit } from './archery-rules.ts';
import { INK, type Face, type Look, type Pose } from './athlete.ts';
import { rec, save, store, myLook } from './save.ts';
import { sfx, roar, claps } from './sound.ts';
import { klass } from './class.ts';
import { prepareList, prepareSome, stamp } from './sprite.ts';
import { g, view, text, width, box, path, SUN, PAPER, TRACK, BLUE } from './screen.ts';
import { Drops, buzz, calm, pads, podium, type Area, type Game, scoreOrder, type Result, type Sport } from './play.ts';
import type { News, Party } from './party.ts';

const { sin, cos, PI, max, min, abs, floor, atan2 } = Math;
const CORAL = '#ff5a4c', SOFT = '#7d90b8';
type C = CanvasRenderingContext2D;
/** 과녁 고리의 색. 바깥(1점)부터 */
const RINGS = ['#ffffff', '#ffffff', '#4b5a86', '#4b5a86', '#4fa3ff', '#4fa3ff', '#ff6b5c', '#ff6b5c', '#ffd23f', '#ffd23f'];
const chip = (s: number) => s >= 9 ? [SUN, INK] : s >= 7 ? ['#ff6b5c', '#fff'] : s >= 5 ? ['#4fa3ff', '#fff'] : s >= 3 ? ['#4b5a86', '#fff'] : ['#ffffff', INK];
function target(c: C, x: number, y: number, R: number) {
  c.fillStyle = 'rgba(40,70,40,.16)'; c.beginPath(); c.arc(x + R * .04, y + R * .06, R * 1.07, 0, 7); c.fill(); c.fillStyle = '#f0c894'; c.beginPath(); c.arc(x, y, R * 1.07, 0, 7); c.fill();
  RINGS.forEach((col, i) => { c.beginPath(); c.arc(x, y, R * (10 - i) / 10, 0, 7); c.fillStyle = col; c.fill(); c.lineWidth = max(.8, R * .008); c.strokeStyle = i === 2 || i === 3 ? 'rgba(255,255,255,.55)' : 'rgba(38,54,95,.3)'; c.stroke(); });
  c.fillStyle = 'rgba(38,54,95,.5)'; c.fillRect(x - R * .025, y - R * .005, R * .05, R * .01); c.fillRect(x - R * .005, y - R * .025, R * .01, R * .05);
}
/** 깃발: 바람이 셀수록 높이 펴지고 빨리 펄럭인다. (x, y)는 깃대의 꼭대기 */
export function flag(x: number, y: number, len: number, wind: number, ck: number, col = TRACK, pole = 0) {
  const s = wind < 0 ? -1 : 1, w = abs(wind), a = [.06, .42, .86, 1.24, 1.6], i = min(3, floor(w)), ang = a[i] + (a[i + 1] - a[i]) * min(1, w - i), wide = len * .64, n = 9, fast = calm ? 0 : ck * (2 + w * 3.4), up: [number, number][] = [], dn: [number, number][] = [];
  if (pole) { box(x - len * .035, y - len * .06, len * .07, pole, len * .035, '#ffffff'); g.fillStyle = SUN; g.beginPath(); g.arc(x, y - len * .08, len * .075, 0, 7); g.fill(); }
  /* 천의 윗변은 바람 방향으로 뻗고, 아랫변은 바람이 약할수록 깃대 쪽으로 늘어진다 */
  let px = x, py = y; for (let k = 0; k <= n; k++) { const t = k / n, wav = sin(fast - t * 5.5) * t * (.05 + w * .05), d = ang + wav * 1.6 - t * .1 * min(1, w); if (k) { px += s * sin(d) * len / n; py += cos(d) * len / n; } const q = ang * .9; up.push([px, py]); dn.push([px + s * sin(q) * wide * .06, py + wide * (1 - t * .12)]); }
  g.beginPath(); up.forEach((p, k) => k ? g.lineTo(...p) : g.moveTo(...p)); [...dn].reverse().forEach(p => g.lineTo(...p)); g.closePath(); g.fillStyle = col; g.fill();
  g.save(); g.clip(); g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = wide * .2; g.beginPath(); up.forEach((p, k) => { const q = dn[k], mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2; k ? g.lineTo(mx, my) : g.moveTo(mx, my); }); g.stroke(); g.restore();
}
/** 화살. (x, y)는 촉, a는 나는 방향 */
function arrow(x: number, y: number, a: number, len: number, col: string) {
  g.save(); g.translate(x, y); g.rotate(a); g.lineCap = 'round'; g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = len * .13; g.beginPath(); g.moveTo(-len * .04, 0); g.lineTo(-len, 0); g.stroke(); g.strokeStyle = INK; g.lineWidth = len * .065; g.beginPath(); g.moveTo(0, 0); g.lineTo(-len, 0); g.stroke();
  g.fillStyle = col; g.strokeStyle = '#fff'; g.lineWidth = len * .035; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(-len * .62, 0); g.lineTo(-len * .78, s * len * .17); g.lineTo(-len * 1.06, s * len * .17); g.lineTo(-len * .94, 0); g.closePath(); g.fill(); g.stroke(); } g.restore();
}

interface Shot extends Hit { me: boolean }
type Phase = 'intro' | 'aim' | 'fly' | 'show' | 'npc' | 'end' | 'result';

function archery(leave: () => void, again: () => void, party?: Party): Game {
  /* 함께하기: 차례를 기다리지 않고 저마다 다섯 발을 쏜다. foe 자리에는 나 말고 가장 앞선 친구가 보인다 */
  const R = rec('archery'), st = party?.st ?? R.stage, S = (party && !party.renewed ? PARTY_STAGES : BOW_STAGES)[st], id = RIVALS[st][Math.random() * RIVALS[st].length | 0], foe = { ...ARCHERS.find(a => a.id === id)! }, LONG = party ? 10 : CLOCK, me = { name: save.nick || '나', look: myLook() };
  const winds = planWinds(S, ARROWS + 20, party?.rnd(3)), theirs = planShots(foe, S, winds, R.recent), mine: Hit[] = [], other: Hit[] = [], drops = new Drops(), lit = { L: 0, R: 0 }, down = { L: false, R: false }, taps = { touch: 0, key: 0 };
  let phase: Phase = 'intro', clock = 0, pt = 0, n = 0, bow = new Bow(S), stuck: Shot[] = [], fly: { me: boolean; hit: Hit; ax: number; ay: number } | null = null, blown = 0;
  let say = '', tip = '', word = '', wordAt = -9, wc = TRACK, shake = 0, freeze = 0, zoom = 0, seen = 0, front = 1, beat = 0, tick = 0, off = 0, coach = st === 0, full = false, res: Result | null = null, resAt = 0, mood: Face = 'go', foeMood: Face = 'go';
  let SH = 0, cx = 0, cy = 0, rad = 80, land = true, top = 0, bg: HTMLCanvasElement | null = null, bgId = '', shape = '';
  const total = (l: Hit[]) => l.slice(0, ARROWS).reduce((a, h) => a + h.score, 0), more = () => n >= ARROWS;
  const wind = () => phase === 'aim' ? windAt(winds[n], pt) : phase === 'fly' || phase === 'show' ? blown : winds[n].base;
  const shout = (s: string, c = TRACK) => { word = s; wordAt = clock; wc = c; };
  sfx.ready(); roar(.25); claps(0);
  /* ----- 친구들과 ----- */
  interface Other { id: string; name: string; look: Look; shots: number[]; value: number; npc: boolean; fin: boolean }
  const worth = (l: Hit[]) => total(l) + (l.length ? .5 * (1 - l.reduce((a, h) => a + min(12, h.d), 0) / l.length / 12) : 0), rnd = party?.rnd(); // 점수가 같으면 가운데에 가까이 쏜 쪽이 앞선다
  const bots = party && party.seats.filter(Boolean).length < 7 ? ARCHERS.filter(a => (st === 2 ? ['owl', 'champ'] : RIVALS[st]).includes(a.id)).map(a => ({ a, hits: planShots(a, S, winds, [], rnd).slice(0, ARROWS) })) : [];
  const others: Other[] = party ? [...party.seats.flatMap(s => s && !s.me ? [{ id: s.id, name: s.name, look: s.look, shots: [], value: 0, npc: false, fin: false }] : []), ...bots.map(({ a }) => ({ id: a.id, name: a.name, look: a.look, shots: [], value: 0, npc: true, fin: false }))] : [];
  function leader() { // NPC는 내가 쏠 때마다 한 발씩 따라 쏜다
    for (const { a, hits } of bots) { const o = others.find(q => q.id === a.id)!, l = hits.slice(0, mine.length); o.shots = l.map(h => h.score); o.value = worth(l); o.fin = l.length === ARROWS; }
    const o = others.reduce<Other | null>((p, q) => !p || q.value > p.value ? q : p, null); if (!o) return; foe.name = o.name; foe.look = o.look; other.length = 0; other.push(...o.shots.map(score => ({ x: 0, y: 0, d: 0, score })));
  }
  if (party) { const hear = (id: string, n: News) => { const o = others.find(q => q.id === id); if (!o) return; o.value = n.value; o.fin = n.fin; o.shots = [...(n.more[0] ?? '')].map(c => c === 'A' ? 10 : Number(c) || 0); leader(); }; leader(); party.news.forEach((n, id) => hear(id, n)); party.onNews = hear; }

  /* ----- 두 버튼 ----- */
  function press(d: Side, late: number, by: 'touch' | 'key') {
    lit[d] = clock + .1; if (phase !== 'aim') return; down[d] = true; taps[by]++;
    const a = bow.press(d, pt + (abs(late) < .3 ? late : 0));
    if (a === 'move') { sfx.tick(d === 'L'); buzz(8); } else if (a === 'edge') { sfx.bad(); tip = '여기가 끝이에요'; } else if (a === 'draw') { sfx.bow(); buzz(15); tip = ''; full = false; roar(.05); }
  }
  function release(d: Side, late: number, ok: boolean) {
    down[d] = false; if (phase !== 'aim') return; const t = pt + (abs(late) < .3 ? late : 0), a = bow.release(d, t, ok);
    if (a === 'soft') { tip = '더 오래 꾹!'; roar(.25); } else if (a === 'shot') shoot(t);
  }
  function shoot(t: number) {
    const s = bow.sight(t); blown = windAt(winds[n], t); const wasAim = bow.aim, hit = bow.shoot(t, blown); off = wasAim + Math.round(blown); mine.push(hit);
    phase = 'fly'; pt = 0; fly = { me: true, hit, ax: s.x, ay: s.y }; sfx.shoot(); buzz(30); down.L = down.R = false; tip = '';
  }

  /* ----- 진행 ----- */
  function aimNow() { phase = 'aim'; pt = 0; bow = new Bow(S); down.L = down.R = false; full = false; tick = 5; mood = foeMood = 'go'; tip = ''; say = party && n === 0 ? '저마다 다섯 발! 바람은 모두 똑같아요' : more() ? '슛오프! 한 발 더, 가운데에 가까우면 승리' : n === ARROWS - 1 ? '마지막 화살!' : ''; roar(.25); }
  function landed() {
    const f = fly!, h = f.hit; stuck.push({ ...h, me: f.me }); fly = null; phase = 'show'; pt = 0; const x = cx + h.x * rad / 10, y = cy + h.y * rad / 10, top10 = h.score === 10; freeze = calm ? 0 : .05; sfx.hit(h.score >= 9);
    if (party) { const v = worth(mine); party.tell(v, max(0, party.t), mine.length === ARROWS, mine.map(m => m.score === 10 ? 'A' : m.score).join('')); leader(); }
    if (f.me) { mood = h.score >= 8 ? 'joy' : h.score >= 5 ? 'go' : 'ouch'; shout(h.d < .62 ? '정중앙!' : h.score ? h.score + '점!' : '빗나갔어!', h.score >= 9 ? TRACK : h.score >= 6 ? BLUE : SOFT); if (top10) { shake = .16; buzz(60); sfx.cheer(1); } else if (h.score >= 7) sfx.cheer(0);
      const side = off > 0 ? '오른쪽' : '왼쪽'; const blew = off * blown > 0; tip = off && !blew ? Math.round(blown) ? '바람보다 많이 겨눴어요' : '바람이 없을 땐 가운데!' : off ? abs(off) === 1 ? `바람에 한 칸 ${side}으로 밀렸어요` : `바람에 ${side}으로 많이 밀렸어요` : h.score >= 9 ? '바람을 딱 읽었어요!' : '덜 흔들릴 때 손을 떼요';
    } else { other.push(h); foeMood = h.score >= 8 ? 'joy' : h.score >= 5 ? 'go' : 'ouch'; shout(h.score ? h.score + '점' : '빗나감', '#8f6bff'); if (top10) sfx.cheer(0); }
    for (let k = 0; k < (f.me ? 5 + h.score * 1.6 : 5); k++) { const z = Math.random() * 6.3, v = rad * (.8 + Math.random() * 1.6); drops.add({ kind: 'star', x, y, vx: cos(z) * v, vy: sin(z) * v, fall: rad * 2, life: .65, s: rad * (.05 + Math.random() * .07), c: k % 3 ? chip(h.score)[0] : '#fff', r: z }); }
  }
  function nextTurn() {
    if (party) { n++; stuck = []; coach = false; if (n < ARROWS) { aimNow(); return; } phase = 'end'; pt = 0; n--; say = tip = ''; mood = 'joy'; shout(total(mine) + '점!'); claps(1); roar(.8); sfx.cheer(1); buzz(80); finish(); return; }
    if (mine.length > other.length) { // 상대 차례
      phase = 'npc'; pt = 0; mood = 'go'; tip = ''; const need = total(mine) - total(other); say = ''; if (n === ARROWS - 1) { if (need > 10) say = '이 경기, 거의 잡았어요!'; else if (need > 0) say = `${foe.name}: ${need}점이면 동점! 두근두근`; } else if (more()) say = '더 가까이 쏠 수 있을까?'; return;
    }
    n++; const a = total(mine), b = total(other), extra = n > ARROWS; let win = 0; if (n >= ARROWS) win = extra ? (mine[n - 1].d < other[n - 1].d ? 1 : -1) : Math.sign(a - b);
    if (n >= ARROWS && win) { over(win > 0); return; }
    if (more()) { shout('동점!', '#8f6bff'); sfx.cheer(1); } stuck = []; if (n > 1) coach = false; aimNow();
  }
  const order = () => [{ id: '', name: me.name, look: me.look, me: true, npc: false, fin: true, value: worth(mine) }, ...others.map(o => ({ ...o, me: false }))].sort((a, b) => b.value - a.value || Number(b.me) - Number(a.me));
  function live() { const T = order(); res!.rows = T.map(x => ({ name: x.name, look: x.look, me: x.me, npc: x.npc, score: x.fin ? floor(x.value) + '점' : (x.value ? floor(x.value) + '점 ' : '') + party!.wait(x.id) })); res!.place = T.findIndex(x => x.me) + 1; res!.title = `${party!.group ? party!.group + ' ' : ''}${res!.place}등, ${total(mine)}점`; }
  function finish() {
    const my = total(mine), by = taps.touch >= taps.key ? 'touch' : 'key', old = R.best[by], notes: string[] = []; if (old === null) { notes.push('첫 기록이 생겼어요!'); R.best[by] = my; } else if (my > old) { notes.push(`내 기록 깨기 메달! ${my - old}점 올랐어요.`); R.best[by] = my; } else notes.push(`내 최고 기록은 ${old}점.`); const word = klass.record('archery', total(mine.slice(0, ARROWS))); if (word) notes.unshift(word);
    notes.push('점수가 같으면 가운데에 가까운 쪽이 앞서요.'); R.recent = [...R.recent, my].slice(-5); res = { title: '', notes, rows: [], place: 1, next: '', age: 0, clock: 0, kit: 'archery', party }; live(); store();
  }
  const over = (won: boolean) => {
    phase = 'end'; pt = 0; n--; say = ''; tip = ''; mood = won ? 'joy' : 'ouch'; foeMood = won ? 'ouch' : 'joy'; shout(won ? '이겼다!' : '아깝다!', won ? TRACK : SOFT); claps(1); roar(.8); if (won) { sfx.win(); drops.paper(SH); shake = .15; buzz(80); } else sfx.done();
    const my = total(mine), it = total(other), by = taps.touch >= taps.key ? 'touch' : 'key', old = R.best[by], notes: string[] = [], extra = mine.length > ARROWS;
    if (extra) notes.push(won ? '슛오프에서 더 가까이 쐈어요!' : '슛오프에서 아깝게 졌어요.');
    if (old === null) { notes.push('첫 기록이 생겼어요!'); R.best[by] = my; } else if (my > old) { notes.push(`내 기록 깨기 메달! ${my - old}점 올랐어요.`); R.best[by] = my; } else notes.push(`내 최고 기록은 ${old}점.`); const word = klass.record('archery', total(mine.slice(0, ARROWS))); if (word) notes.unshift(word);
    if (won && !R.badges.includes(st)) { R.badges.push(st); notes.unshift(S.badge + ' 뱃지를 땄어요!'); }
    if (!won) notes.push(st === 2 ? '깃발이 바뀌는 순간을 기다렸다가 쏴 봐요.' : '깃발이 펴진 만큼 반대쪽으로 겨눠요.');
    R.recent = [...R.recent, my].slice(-5); const up = won && st < 2 ? st + 1 : st;
    const rows = [{ name: me.name, look: me.look, me: true, score: my + '점' }, { name: foe.name, look: foe.look, npc: true, score: it + '점' }]; if (!won) rows.reverse();
    res = { title: `${S.name} ${won ? '승리' : '도전'}! ${my} 대 ${it}`, notes, rows, place: won ? 1 : 2, next: up !== st ? BOW_STAGES[up].name + '으로!' : '한 판 더!', age: 0, clock: 0, kit: 'archery' }; R.stage = up; store();
  };
  function update(dt: number) {
    clock += dt; shake = max(0, shake - dt); drops.step(dt); if (freeze > 0) { freeze -= dt; return; } pt += dt; prepareSome();
    if (phase === 'result') { if (clock - resAt > 4) { claps(0); roar(.1); } return; }
    const pulling = phase === 'aim' && bow.pull !== null, w = wind(), k = min(1, dt * 6); zoom += ((pulling ? 1 : phase === 'fly' ? .8 : 0) - zoom) * k; seen += (w - seen) * min(1, dt * 7); front += ((phase === 'npc' || (phase === 'fly' && !fly?.me) || (phase === 'show' && !stuck[stuck.length - 1]?.me) ? 0 : 1) - front) * k;
    if (!calm && abs(seen) > .3 && Math.random() < dt * (3 + abs(seen) * 5)) { const s = seen < 0 ? -1 : 1, v = view.W * (.12 + abs(seen) * .17); drops.add({ x: s > 0 ? -10 : view.W + 10, y: top + Math.random() * (SH - top) * .8, vx: s * v, vy: 8 + Math.random() * 14, life: min(6, view.W * 1.1 / v), s: 2.5 + Math.random() * 2.5, c: Math.random() < .5 ? '#ffb3cf' : '#ffffff' }); }
    if (phase === 'intro') { if (pt > (party ? 1.4 : 2)) aimNow(); }
    else if (phase === 'aim') {
      if (pulling) { const d = pt - bow.pull!; if (!full && bow.steady(pt)) { full = true; sfx.ding(9); buzz(12); } if (clock > beat && d > .4) { beat = clock + .55; sfx.heart(); } }
      const left = LONG - pt; if (left < tick && tick > 0) { sfx.tick(tick % 2 < 1); tick = floor(left); } if (left <= 0) shoot(pt);
    } else if (phase === 'fly') { if (pt > (fly!.me ? .62 : .5)) landed(); }
    else if (phase === 'show') { if (pt > (stuck[stuck.length - 1].me ? (tip && off ? 1.5 : 1.05) : n >= ARROWS - 1 ? 1.2 : .85)) nextTurn(); }
    else if (phase === 'npc') { const slow = n >= ARROWS - 1 ? 1.5 : .8; if (slow > 1 && clock > beat) { beat = clock + .5; sfx.heart(); } if (pt > slow) { const h = theirs[n]; phase = 'fly'; pt = 0; blown = winds[n].base; fly = { me: false, hit: h, ax: h.x - blown * STEP, ay: h.y }; sfx.shoot(); } }
    else if (phase === 'end' && pt > 2.1) { phase = 'result'; resAt = clock; roar(.25); party?.done(); }
  }

  /* ----- 그리기 ----- */
  function place(a: Area) {
    const { W, H, D } = view; SH = a.SH; land = W > H; top = view.t + (land ? 54 : 74);
    if (land) { rad = min((SH - top - 14) * .46, W * .17); cx = W * .6; cy = top + 4 + rad * 1.07; } else { rad = min(W * .29, (SH - top) * .25); cx = W * .5; cy = top + rad * 2.15; }
    const id = [W, H, D].map(v => v.toFixed(2)).join(); if (id === shape) return; shape = id; bg = null; const list: [Look, Pose, number, Face, number][][] = [];
    /* 앞뒤로 오가며 크기가 바뀌어도 같은 그림을 쓴다. 상대는 조금 거칠게 그려 그림의 양을 아낀다 */
    fine = [1, .8].map(q => Math.ceil(min(420, tall() * D * q) / 12) * 12 - 6);
    [me.look, foe.look].forEach((l, i) => { const one = (p: Pose, ph: number, f: Face = 'go'): [Look, Pose, number, Face, number] => [l, p, ph, f, fine[i]]; list.push([...Array.from({ length: 8 }, (_, k) => one('cheer', k * PI / 4 + .01, 'joy')), one('stand', 0), ...[0, 2, 3, 4, 5, 6, 7, 8, 13, 14, 15, 16].map(k => one('archery', k / 16)), one('archery', 1, 'ouch'), one('stand', 0, 'ouch')]); });
    prepareList(list.flat().reverse(), 1, 'archery');
  }
  let fine = [1, 1];
  const put = (mineIt: boolean, x: number, y: number, h: number, pose: Pose, ph: number, f: Face) => stamp(g, mineIt ? me.look : foe.look, pose, pose === 'cheer' ? floor(ph / (PI / 4)) * PI / 4 + .01 : ph, f, x, y, h, fine[mineIt ? 0 : 1] / h, false, 'archery');
  const tall = () => land ? min((SH - top) * .66, (SH - top - 90) / 1.06) : (SH - top) * .3;
  /** 움직이지 않는 풍경은 한 장으로 그려 둔다 */
  function scene(a: Area) {
    const { W, D } = view; if (!bg || bgId !== shape) {
      bgId = shape; bg = document.createElement('canvas'); const M = 40; bg.width = Math.ceil((W + M * 2) * D); bg.height = Math.ceil((SH + M * 2) * D); const c = bg.getContext('2d')!, hz = cy + rad * .1; c.scale(D, D); c.translate(M, M);
      const lin = (y0: number, y1: number, ...s: string[]) => { const q = c.createLinearGradient(0, y0, 0, y1); s.forEach((v, i) => q.addColorStop(i / (s.length - 1), v)); return q; };
      c.fillStyle = lin(0, hz, '#4fbdf6', '#a5e4ff', '#e6f8ff'); c.fillRect(-M, -M, W + M * 2, hz + M);
      c.fillStyle = 'rgba(255,255,255,.9)'; for (const [x, y, r] of [[.1, .42, .9], [.36, .3, .6], [.9, .36, 1]]) { const z = SH * .05 * r; c.beginPath(); c.ellipse(W * x, SH * y, z * 2.6, z * .8, 0, 0, 7); c.ellipse(W * x + z * .5, SH * y - z * .6, z * 1.3, z * 1.1, 0, 0, 7); c.fill(); }
      c.fillStyle = '#9ddf9a'; c.beginPath(); c.moveTo(-M, hz + 4); for (let x = -M; x <= W + M; x += 12) c.lineTo(x, hz - SH * (.13 + .06 * sin(x / W * 7 + 1))); c.lineTo(W + M, hz + 4); c.fill();
      const f = a.crowd[0], h = SH * .2, tw = f.width / f.height * h; for (let x = -M; x < W + M; x += tw) c.drawImage(f, x, hz - h * .9, tw + 1, h);
      c.fillStyle = lin(hz, SH, '#8fdc78', '#66c65c'); c.fillRect(-M, hz, W + M * 2, SH - hz + M);
      for (let k = -9; k < 10; k += 2) { c.fillStyle = 'rgba(255,255,255,.12)'; c.beginPath(); c.moveTo(cx + k * W * .035, hz); c.lineTo(cx + (k + 1) * W * .035, hz); c.lineTo(cx + (k + 1) * W * .15, SH + M); c.lineTo(cx + k * W * .15, SH + M); c.fill(); }
      c.fillStyle = '#ffffff'; c.fillRect(-M, hz - 1.5, W + M * 2, 3);
      const leg = rad * .1; c.lineCap = 'round'; c.strokeStyle = '#c98f55'; c.lineWidth = leg; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(cx + s * rad * .35, cy + rad * .3); c.lineTo(cx + s * rad * .85, min(SH + M, cy + rad * 1.42)); c.stroke(); }
      target(c, cx, cy, rad);
    }
    g.drawImage(bg, -40, -40, bg.width / D, bg.height / D);
  }
  /** 바람 칸 수: 예선에서는 화살표로 알려 준다 */
  function gauge(x: number, y: number, s: number) {
    const w = Math.round(seen), k = abs(w), cw = max(s * 4.6, k * s * .95 + s * 2.6); box(x - cw / 2, y - s * .8, cw, s * 1.6, s, '#fff', 3); if (!k) { text('바람 없음', x, y + 1, s * .9, SOFT, 'center'); return; }
    const all = width('바람', s * .9) + s * .3 + k * s * .8; let q = x - all / 2; text('바람', q, y + 1, s * .9, INK); q += width('바람', s * .9) + s * .3; const go = calm ? 0 : clock * 4;
    for (let i = 0; i < k; i++) { const at = w > 0 ? i : k - 1 - i; g.globalAlpha = .55 + .45 * max(0, sin(go - at * 1.1)); g.fillStyle = CORAL; const a = q + i * s * .8, d = w > 0 ? 1 : -1, m = a + s * .35; g.beginPath(); g.moveTo(m - d * s * .3, y - s * .42); g.lineTo(m + d * s * .36, y); g.lineTo(m - d * s * .3, y + s * .42); g.closePath(); g.fill(); } g.globalAlpha = 1;
  }
  let smooth = 0;
  function sights() {
    if (phase !== 'aim') { smooth = 0; return; } const u = rad / 10, now = bow.sight(pt), pulling = bow.pull !== null; smooth += (bow.aim * STEP - smooth) * .35; const x = cx + (pulling ? now.x + smooth - bow.aim * STEP : smooth) * u, y = cy + (pulling ? now.y : 0) * u;
    if (!pulling) for (let k = -MOST; k <= MOST; k++) { g.fillStyle = '#fff'; g.beginPath(); g.arc(cx + k * STEP * u, cy, max(3.4, u * .46), 0, 7); g.fill(); g.fillStyle = k ? INK : CORAL; g.beginPath(); g.arc(cx + k * STEP * u, cy, max(2, u * .27), 0, 7); g.fill(); }
    const ok = pulling && bow.steady(pt), r = u * (pulling ? 1.3 + bow.shake(pt) * .9 : 2.2), col = ok ? CORAL : BLUE;
    g.lineCap = 'round'; for (const [w, c] of [[u * .95, '#fff'], [u * .5, col]] as [number, string][]) { g.strokeStyle = c; g.lineWidth = max(w, c === '#fff' ? 6 : 3); g.beginPath(); g.arc(x, y, r, 0, 7); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { g.moveTo(x + a * r, y + b * r); g.lineTo(x + a * (r + u * 1.1), y + b * (r + u * 1.1)); } g.stroke(); }
    g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, max(4.5, u * .5), 0, 7); g.fill(); g.fillStyle = col; g.beginPath(); g.arc(x, y, max(3, u * .32), 0, 7); g.fill();
  }
  /* 선수 자리: 앞사람은 크게, 기다리는 사람은 뒤에 조금 작게 */
  const spot = (mineIt: boolean) => { const f = mineIt ? front : 1 - front, { W } = view, h = tall() * (.74 + .26 * f), x = land ? W * (.075 + .125 * f) + view.l * .5 : W * (.09 + .13 * f), y = land ? SH - 30 - (1 - f) * SH * .05 : SH - 32 - (1 - f) * SH * .03; return { x, y, h, f }; };
  function archer(mineIt: boolean) {
    const { x, y, h } = spot(mineIt), m = mineIt ? mood : foeMood, my = fly?.me === mineIt, lastMine = stuck[stuck.length - 1]?.me === mineIt; let pose: Pose = 'stand', ph = 0;
    if (mineIt ? phase === 'aim' : phase === 'npc') { pose = 'archery'; const d = mineIt ? bow.pull === null ? -1 : pt - bow.pull : pt - .15; ph = d < 0 ? 0 : .1 + .4 * min(1, d / FULL); if (d > FULL) ph = .5; }
    else if (phase === 'fly' && my) { pose = 'archery'; ph = min(.95, .78 + pt * .5); } else if (phase === 'show' && lastMine) { pose = m === 'joy' ? 'cheer' : 'archery'; ph = m === 'joy' ? clock * 7 : 1; } else if (phase === 'end') { pose = m === 'joy' ? 'cheer' : 'stand'; ph = m === 'joy' ? clock * 7 : 0; }
    g.fillStyle = 'rgba(30,90,40,.24)'; g.beginPath(); g.ellipse(x, y, h * .27, h * .06, 0, 0, 7); g.fill(); const trem = pose === 'archery' && mineIt && bow.tired(pt) && !calm ? sin(clock * 60) * 1.4 : 0;
    put(mineIt, x + trem, y, h, pose, ph, phase === 'show' && lastMine || phase === 'end' ? m : 'go');
    const f = clamp(h * .1, 13, 20), w = width(mineIt ? me.name : foe.name, f) + f * 1.3; box(x - w / 2, y + h * .02, w, f * 1.5, f, mineIt ? SUN : '#fff', 2); text(mineIt ? me.name : foe.name, x, y + h * .02 + f * .78, f, INK, 'center');
  }
  const colOf = (mineIt: boolean) => mineIt ? me.look.shirt : foe.look.shirt === me.look.shirt ? '#8f6bff' : foe.look.shirt;
  function flying() {
    if (!fly) return; const u = rad / 10, s = spot(fly.me), T = fly.me ? .62 : .5, k = clamp(pt / T, 0, 1), x0 = s.x + s.h * .45, y0 = s.y - s.h * .63, at = (q: number) => { const e = 1 - (1 - q) ** 1.6; return [x0 + (cx + fly!.ax * u - x0) * e + (fly!.hit.x - fly!.ax) * u * q ** 2.4, y0 + (cy + fly!.ay * u - y0) * e - sin(q * PI) * rad * .32]; }, [x, y] = at(k), [px, py] = at(max(0, k - .04)), [qx, qy] = k < .04 ? at(.04) : [x, y];
    if (!calm) { g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineCap = 'round'; for (let i = 1; i < 9; i++) { const [a, b] = at(max(0, k - i * .03)), [c, d] = at(max(0, k - (i - 1) * .03)); g.globalAlpha = 1 - i / 9; g.lineWidth = u * (1.1 - i * .1); g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.stroke(); } g.globalAlpha = 1; }
    arrow(x, y, k < .04 ? atan2(qy - py, qx - px) : atan2(y - py, x - px), s.h * .42 * (1 - k) + rad * .42 * k, colOf(fly.me));
    if (fly.me) { g.globalAlpha = .8; g.strokeStyle = BLUE; g.lineWidth = 2.5; g.beginPath(); g.arc(cx + fly.ax * u, cy + fly.ay * u, u * 1.2, 0, 7); g.stroke(); g.globalAlpha = 1; }
  }
  /** 맞은 뒤 바람이 화살을 얼마나 밀었는지 보여 준다 */
  function drift() {
    const h = stuck[stuck.length - 1]; if (phase !== 'show' || !h?.me || !Math.round(blown)) return; const u = rad / 10, x1 = cx + h.x * u, x0 = x1 - blown * STEP * u, y = cy + h.y * u, k = clamp(pt / .3, 0, 1), x = x0 + (x1 - x0) * k, d = blown < 0 ? -1 : 1; g.lineCap = 'round';
    for (const [w, c] of [[7, '#fff'], [3.5, BLUE]] as [number, string][]) { g.strokeStyle = c; g.lineWidth = w; g.setLineDash(c === '#fff' ? [] : [6, 7]); g.beginPath(); g.moveTo(x0, y); g.lineTo(x - d * u, y); g.stroke(); } g.setLineDash([]); g.fillStyle = '#fff'; g.beginPath(); g.arc(x0, y, u * .75, 0, 7); g.fill(); g.fillStyle = BLUE; g.beginPath(); g.arc(x0, y, u * .5, 0, 7); g.fill();
  }
  /** 위쪽 점수판 */
  function board() {
    const { W } = view, t = view.t + 8, l = view.l + 10, r = W - view.r - 10, w = land ? min(390, (r - l - 96) / 2) : (r - l - 10) / 2, h = land ? 40 : 60, my = phase !== 'npc' && !(phase === 'fly' && !fly?.me) && !(phase === 'show' && !stuck[stuck.length - 1]?.me);
    ([[l, me.name, mine, true], [r - w, foe.name, other, false]] as [number, string, Hit[], boolean][]).forEach(([x, name, list, mineIt]) => {
      const on = mineIt === my && phase !== 'intro' && phase !== 'end', y = t + h / 2; if (on) box(x - 4, t - 4, w + 8, h + 8, 24, mineIt ? SUN : '#8f6bff'); box(x, t, w, h, 20, '#fff', 3); const slots = max(ARROWS, list.length), sum = String(total(list)), sw = 40, nx = x + 13, y1 = land ? y : t + 18, y2 = land ? y : t + 43, x0 = land ? x + min(96, w * .27) : x + 10, room = (land ? x + w - sw - 14 : x + w - 10) - x0, s = min(land ? 28 : 24, room / slots - 3);
      text(name, nx, y1 + 1, land ? 18 : 17, INK, 'left', 0, land ? min(80, w * .24) : w - sw - 24); text(sum, x + w - 12, y1 + 1, land ? 25 : 23, CORAL, 'right');
      for (let i = 0; i < slots; i++) { const h = list[i], cxx = x0 + (i + .5) * (room / slots), fresh = i === list.length - 1 && phase === 'show' && mineIt === my ? max(0, 1 - pt * 4) : 0, z = s / 2 * (1 + fresh * .5); g.beginPath(); g.arc(cxx, y2, z, 0, 7); if (h) { const [a, b] = chip(h.score); g.fillStyle = a; g.fill(); if (a === '#ffffff') { g.lineWidth = 2; g.strokeStyle = '#c3cee2'; g.stroke(); } text(String(h.score), cxx, y2 + 1, s * .62, b, 'center'); } else { g.fillStyle = i === list.length && on ? '#ffe9b0' : '#e8effa'; g.fill(); } }
    });
    if (land && r - l - w * 2 > 84) { const q = (l + r) / 2, s = phase === 'intro' ? S.name : more() ? '슛오프' : `${min(ARROWS, n + 1)}번째`; box(q - 40, t + 4, 80, h - 8, 16, INK); text(s, q, y0(t, h), 18, '#fff', 'center', 0, 70); }
    if (say) { const s = clamp(W * .022, 15, 21), q = min(W - 20, width(say, s) + 28), y = t + h + 8, x = land ? W * .22 : W / 2; box(clamp(x - q / 2, 8, W - q - 8), y, q, s + 13, 20, PAPER, 3); text(say, clamp(x - q / 2, 8, W - q - 8) + q / 2, y + (s + 13) / 2 + 1, s, INK, 'center'); }
  }
  const y0 = (t: number, h: number) => t + h / 2 + 1;

  /* ----- 처음 하는 아이에게 한 걸음씩 ----- */
  type Step = { s: string; key: Side | 'both' | null };
  function guide(): Step {
    const w = Math.round(windAt(winds[n], pt)), left = -w - bow.aim, pulling = bow.pull !== null;
    if (pulling) return { s: bow.steady(pt) ? '지금 손을 떼요!' : bow.tired(pt) ? '팔이 떨려요! 손을 떼요' : '꾹... 흔들림이 줄어요', key: null };
    if (!coach) return { s: '', key: null }; if (w && pt < 1.5 && !bow.aim) return { s: `바람이 ${w > 0 ? '오른쪽' : '왼쪽'}으로 ${abs(w)}칸 불어요`, key: null };
    if (left) return { s: `${left > 0 ? '오른쪽' : '왼쪽'} 버튼을 ${abs(left)}번 톡!`, key: left > 0 ? 'R' : 'L' }; return { s: '이제 두 버튼을 꾹!', key: 'both' };
  }
  function bubble(s: string) {
    const { W } = view, px = clamp(W * .024, 16, 24), w = width(s, px) + px * 1.7, h = px * 2.1, x = land ? clamp(W * .24 - w / 2, view.l + 10, W) : W * .64 - w / 2, p = spot(true), y = land ? max(top + 4, p.y - p.h * 1.12 - h - 6) : SH - h - 16; const nx = land ? p.x + p.h * .1 : x, ny = land ? y + h - 1 : y + h / 2;
    g.fillStyle = '#fff'; path(x, y + 3, w, h, h / 2); g.fillStyle = 'rgba(30,70,130,.2)'; g.fill(); g.fillStyle = '#fff'; g.beginPath(); if (land) { g.moveTo(nx - 9, ny); g.lineTo(nx + 9, ny); g.lineTo(nx, ny + 11); } else { g.moveTo(nx + 8, ny - 9); g.lineTo(nx + 8, ny + 9); g.lineTo(nx - 10, ny); } g.fill(); path(x, y, w, h, h / 2); g.fill(); text(s, x + w / 2, y + h / 2 + 1, px, INK, 'center');
  }
  /** 조작판 가운데 */
  function panel(x: number, y: number, w: number, h: number) {
    if (h > w * 1.6) { y += (h - w * 1.6) / 2; h = w * 1.6; } const q = x + w / 2, px = clamp(w * .1, 15, 25), low = y + h - px * .75;
    if (phase === 'aim' && bow.pull !== null) { // 당기는 힘과 흔들림
      const ok = bow.steady(pt), d = pt - bow.pull, r = min(w * .28, h * .32), my = y + h * .38, k = clamp(d / 1, 0, 1); g.fillStyle = '#fff'; g.beginPath(); g.arc(q, my, r, 0, 7); g.fill(); g.lineWidth = r * .2; g.strokeStyle = '#c3def3'; g.beginPath(); g.arc(q, my, r, 0, 7); g.stroke(); g.strokeStyle = ok ? CORAL : BLUE; g.beginPath(); g.arc(q, my, r, -PI / 2, -PI / 2 + PI * 2 * k); g.stroke(); text(ok ? '발사!' : bow.tired(pt) ? '부들' : '꾹', q, my + 2, r * (ok ? .62 : .72), ok ? CORAL : INK, 'center'); text('떼면 날아가요', q, low, px, INK, 'center', 0, w); return;
    }
    if (phase === 'aim') {
      const left = LONG - pt; if (left < 5) { text(String(Math.ceil(left)), q, y + h * .42, min(h * .6, w * .5), CORAL, 'center'); text('얼른 쏴요!', q, low, px, INK, 'center', 0, w); return; }
      if (!S.count) { // 깃발 보는 법
        const m = st === 2 ? 4 : 3, cw = w / m, len = min(cw * .6, h * .3); text('깃발로 바람 읽기', q, y + px * .6, px * .9, INK, 'center', 0, w); for (let k = 1; k <= m; k++) { const a = x + (k - 1) * cw + cw * .24; flag(a, y + h * .29, len, k, clock * .6, TRACK, h * .4); text(k + '칸', x + (k - .5) * cw, low, px * .9, INK, 'center', 0, cw); } return;
      }
      const u = w / (MOST * 2 + 1.4), my = y + h * .4; text(tip || '바람 반대로 톡톡', q, y + px * .6, px, tip ? CORAL : INK, 'center', 0, w); box(x, my - u * .55, w, u * 1.1, u, '#fff'); for (let k = -MOST; k <= MOST; k++) { g.fillStyle = k ? '#bdd3ee' : SUN; g.beginPath(); g.arc(q + k * u, my, u * (k ? .15 : .24), 0, 7); g.fill(); } g.fillStyle = BLUE; g.strokeStyle = '#fff'; g.lineWidth = 4; g.beginPath(); g.arc(q + smooth / STEP * u, my, u * .5, 0, 7); g.fill(); g.stroke();
      text('다 겨눴으면', q, low - px * 1.25, px * .9, SOFT, 'center', 0, w); text('두 버튼 꾹!', q, low, px * 1.1, CORAL, 'center', 0, w); return;
    }
    const s = phase === 'intro' ? '준비!' : phase === 'npc' || (phase === 'fly' && !fly?.me) || (phase === 'show' && !stuck[stuck.length - 1]?.me) ? '상대 차례' : phase === 'end' ? '수고했어요!' : '슈웅!'; if (tip && phase === 'show') { const half = tip.indexOf(' ', tip.length / 2 - 3); text(tip.slice(0, half), q, y + h * .38, px * 1.1, INK, 'center', 0, w); text(tip.slice(half + 1), q, y + h * .38 + px * 1.5, px * 1.1, INK, 'center', 0, w); } else text(s, q, y + h * .45, px * 1.35, INK, 'center', 0, w);
  }
  /** 두 선수 소개 */
  function versus() {
    const { W } = view, k = calm ? 1 : clamp(pt / .3, 0, 1), e = 1 - (1 - k) ** 3, out = calm ? 0 : clamp((pt - 1.75) / .25, 0, 1) ** 2 * W, w = min(W * .43, 340), h = min(SH - top - 12, w * .86), y = top + (SH - top - h) / 2; g.fillStyle = 'rgba(30,60,120,.28)'; g.globalAlpha = 1 - out / W; g.fillRect(-60, -60, W + 120, SH + 120); g.globalAlpha = 1;
    for (const s of [-1, 1]) { const x = W / 2 + s * (w / 2 + 8 + (1 - e) * W * .6 + out) - w / 2, name = s < 0 ? me.name : foe.name, kh = h * .5; box(x, y, w, h, 28, '#fff', 6); path(x + 8, y + 8, w - 16, h * .66, 21); g.fillStyle = s < 0 ? '#ffd98a' : '#cdbdff'; g.fill(); g.save(); g.clip(); put(s < 0, x + w / 2, y + h * .69, kh, 'cheer', clock * 5 + s, 'joy'); g.restore(); text(name, x + w / 2, y + h * .78, clamp(w * .1, 19, 30), INK, 'center', 0, w - 20); text(s < 0 ? '바람을 읽어라!' : foe.line, x + w / 2, y + h * .91, clamp(w * .058, 13, 18), SOFT, 'center', 0, w - 20); }
    if (e > .7) { g.save(); g.globalAlpha = 1 - out / W; g.fillStyle = TRACK; g.strokeStyle = '#fff'; g.lineWidth = 6; g.beginPath(); g.arc(W / 2, y + h * .42, 32, 0, 7); g.fill(); g.stroke(); text('대', W / 2, y + h * .42 + 1, 30, '#fff', 'center'); g.restore(); }
  }
  function draw(a: Area) {
    const { W } = view, whole: Area = phase === 'result' ? { ...a, SH: a.SH + a.PAD, PAD: 0 } : a; if (phase !== 'result') place(whole);
    if (phase === 'result') { const sky = g.createLinearGradient(0, 0, 0, whole.SH); sky.addColorStop(0, '#4fbdf6'); sky.addColorStop(.62, '#d3f2ff'); sky.addColorStop(.62, '#8fdc78'); sky.addColorStop(1, '#66c65c'); g.fillStyle = sky; g.fillRect(0, 0, W, whole.SH); const f = a.crowd[floor(clock * 2) % 2], h = whole.SH * .2, tw = f.width / f.height * h; for (let x = 0; x < W; x += tw) g.drawImage(f, x, whole.SH * .625 - h, tw + 1, h); if (party) live(); res!.age = clock - resAt; res!.clock = clock; podium(res!, leave, again); drops.draw(true); return; }
    const step = phase === 'aim' ? guide() : { s: '', key: null } as Step;
    g.save(); g.beginPath(); g.rect(0, 0, W, SH); g.clip(); g.fillStyle = '#66c65c'; g.fillRect(0, 0, W, SH); if (shake > 0 && !calm) g.translate((Math.random() - .5) * 11, (Math.random() - .5) * 11);
    const z = calm ? 1 : 1 + zoom * .07; g.translate(cx, cy); g.scale(z, z); g.translate(-cx, -cy); scene(a);
    const free = W - view.r - cx - rad * 1.12, fl = land ? min(rad * .92, free * .48) : rad * .8, fx = land ? cx + rad * 1.12 + free * .5 : cx, fy = land ? cy - rad * .78 : cy - rad * 1.98; flag(fx, fy, fl, seen, clock, TRACK, land ? cy + rad * 1.06 - fy : cy - rad * 1.05 - fy); if (S.count) gauge(land ? fx : cx + rad * 1.05, land ? cy + rad * .72 : cy - rad * 1.32, clamp(rad * .2, 15, 26));
    drops.draw(false); for (const s of stuck) arrow(cx + s.x * rad / 10, cy + s.y * rad / 10, -.72, rad * .42, colOf(s.me)); drift(); sights();
    if (front > .5) { archer(false); archer(true); } else { archer(true); archer(false); } flying(); g.restore();
    if (phase === 'intro' && !party) versus(); board();
    if (step.s) bubble(step.s);
    const q = clock - wordAt; if (word && q < (phase === 'end' ? 2.2 : 1)) { const big = phase === 'end' ? 1.5 : 1, k = q < .18 && !calm ? .5 + q / .18 * .65 : 1 + max(0, .15 - (q - .18)), px = clamp(W * .055, 30, 62) * k * big, w = width(word, px) + px, x = land && phase !== 'end' ? W * .3 : W / 2, y = land ? top + (SH - top) * (phase === 'end' ? .4 : .24) : phase === 'end' ? cy : SH - 50; g.globalAlpha = phase === 'end' ? 1 : clamp((1 - q) * 4, 0, 1); box(x - w / 2, y - px * .8, w, px * 1.6, px, wc, 5); text(word, x, y + 1, px, '#fff', 'center'); g.globalAlpha = 1; }
    const pulling = phase === 'aim' && bow.pull !== null, on = clock * 5 % 2 < 1; pads(a, { L: lit.L > clock || down.L, R: lit.R > clock || down.R, next: step.key === 'L' || step.key === 'R' ? (on ? step.key : null) : null, both: pulling || step.key === 'both', word: pulling ? (bow.steady(pt) ? '떼요!' : '꾹!') : '꾹!', clock, pop: 0 }, panel); drops.draw(true);
  }
  return { get playing() { return phase !== 'result'; }, press, release, update, draw };
}

const look = (id: string) => ARCHERS.find(n => n.id === id)!.look;
export const ARCHERY: Sport = {
  id: 'archery', name: '양궁', ask: '누구랑 겨룰래?', colors: ['#c9f7c0', '#6fd07f'], kit: 'archery', pose: 'archery', rivals: RIVALS.map(a => a.map(look)), make: archery, board: { full: 50, text: n => floor(n.value) + '점' + (n.fin ? '' : ` (${n.more[0]?.length ?? 0}발)`), order: scoreOrder },
  ph: ck => { const t = ck * .32 % 1; return t < .7 ? t / .7 * .72 : .76 + (t - .7) * .8; }, art: (w, h) => { const R = min(h * .3, w * .18); target(g, w * .74, h * .47, R); }
};
