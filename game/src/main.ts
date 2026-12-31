/* 와다다 올림픽 100m: 출발 대기 → 출발 → 달리기 → 피니시 → 시상식 → 재경기 */
import { RULE, STAGES, TAKE, FriendRunner, LocalRunner, SampledRunner, clamp, lineup, planNpc, seeded, shuffle, takeover, takeoverFin, type Kind, type Side } from './rules.ts';
import { INK, SHIRTS, type Face, type Look, type Pose } from './athlete.ts';
import { save, store, myLook, rec } from './save.ts';
import { sfx, roar, unlock, setOn, pause, music, claps } from './sound.ts';
import { drawTeacher } from './teacher.ts';
import { drawAdmin, drawDoor, drawFront, teacherDoor } from './office.ts';
import { TEACHER, moved } from './page.ts';
import { klass, rested, classLink, ticketIn } from './class.ts';
import { blocked, classDigit, drawBest, drawCode, drawWho, fields, joinClass, say as notice, sweep, typing, veil } from './classroom.ts';
import { pinKey } from './pin.ts';
import { prepare, prepareSome } from './sprite.ts';
import { cv, g, view, quality, mount, fit, text, width, box, path, athlete, button, tap, clearSpots, click, enter, hold, SUN, PAPER, TRACK, BLUE, FONT } from './screen.ts';
import { drawMoves } from './moves.ts';
import { dash, drum, drawTitle, drawSports, drawPick, drawLocker, type Home, type Screen } from './home.ts';
import { SPORTS, sportOf } from './sports.ts';
import type { Game } from './play.ts';
import { gameOf, net, type Start } from './net.ts';
import { Party } from './party.ts';
import { watch as watching } from './watch.ts';
import { back, digit, drawFriends, drawJoin, drawLobby, goInvited, invited, lookOf, profile, start } from './room.ts';

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const buzz = (ms: number) => { try { navigator.vibrate?.(ms); } catch { /* 진동 없는 기기 */ } };

interface Runner { name: string; id?: string; me?: boolean; look: Look; src: LocalRunner | SampledRunner | FriendRunner; ph: number; told?: boolean }
interface Row { name: string; me?: boolean; npc: boolean; pos: number; look: Look; t: number }
interface Part { kind: 'smoke' | 'fire' | 'paper' | 'star'; life: number; x: number; y: number; vx: number; vy: number; i: number; s: number; c: string; r: number }
interface Race {
  run: Runner[]; mine: LocalRunner; phase: 'mark' | 'set' | 'run' | 'end'; pt: number; t: number; scale: number; setLen: number; early: boolean;
  fins: number; demo: number; hb: number; said: Record<string, boolean>; sayT: number; wait: number; freeze: number;
  close: { d: number; n: string } | null; snap: boolean; photo: boolean; shot: HTMLCanvasElement | null;
  place: number; board: Row[]; title: string; notes: string[]; next: number; at: number; live: Live | null;
}
/** 친구와 함께 달리는 경기. gun은 총소리가 나는 순간(performance.now 기준), watch면 구경만 한다 */
interface Live { race: Start; track: number; gun: number; watch: boolean; sent: { t: number; x: number; v: number }; settled: boolean; /** 화면이 꺼진 동안 NPC가 대신 달렸다. 우리 반 기록으로는 치지 않는다 */ helped?: boolean }

let E: Game | null = null; // 100m가 아닌 종목. mode가 'event'일 때만 쓴다
let mode: Screen | 'event' | 'result' = 'title', R: Race, cam = 0, clock = 0, shake = 0, parts: Part[] = [], prev = 0;
let taps = { touch: 0, key: 0 }, bars: [number, Kind][] = [];
const ui = { big: '', say: '', judge: '', jc: '#fff', q: 0, next: null as Side | null, L: 0, R: 0, clock: '0.00', place: '' };
let ME = 4; // 화면 가운데에 두는 레인. 혼자 달릴 때는 늘 5번 레인
const judge = (s: string, c = '#fff') => { ui.judge = s; ui.jc = c; };

/* ----- 화면 배치 ----- */
let SH = 0, PAD = 0, laneH = 0, top0 = 0, ppm = 40, tileW = 0, tile: HTMLCanvasElement[] = [];
function layout() {
  fit(mode === 'teacher' || mode === 'door' || mode === 'admin'); const { W, H } = view, tall = H > W;
  PAD = mode === 'race' && R.live?.watch ? 0 : tall ? Math.max(H * .34, H - W * 1.15) : clamp(H * .36, 128, 300);
  SH = mode === 'race' || mode === 'event' ? H - PAD : H;
  top0 = SH * .33; laneH = SH * .64 / 8; ppm = Math.max(W / 17, SH * .08); makeTile();
}
/* 관중석은 한 번만 그려 두고 이어 붙인다 */
function makeTile() {
  const h = Math.ceil(SH * .3), D = view.D; tileW = Math.ceil(h * 4);
  tile = [0, 1].map(fr => {
    const c = document.createElement('canvas'); c.width = tileW * D; c.height = h * D; const x = c.getContext('2d')!; x.scale(D, D);
    let s = 7; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
    const rows = 5, rh = h * .66 / rows, cols = ['#ffd766', '#ff8573', '#fff', '#6ea0ff', '#ff9dc4', '#8fdc86'];
    x.fillStyle = '#7fa9e3'; x.fillRect(0, h * .2, tileW, h);
    for (let i = 0; i < rows; i++) {
      x.fillStyle = i % 2 ? '#8db6ec' : '#7fa9e3'; x.fillRect(0, h * .2 + i * rh, tileW, rh);
      const n = 26, w = tileW / n;
      for (let k = 0; k < n; k++) {
        const a = r(), b = r(), col = cols[r() * 6 | 0], px = (k + .5 + (i % 2) * .25) * w, py = h * .2 + (i + .55) * rh - ((k + i) % 2 === fr ? rh * .16 : 0);
        if (a < .1) continue;
        x.fillStyle = col; x.beginPath(); x.ellipse(px, py + rh * .5, w * .32, rh * .42, 0, 0, 7); x.fill();
        if (b > .7) { x.strokeStyle = col; x.lineWidth = w * .13; x.beginPath(); for (const d of [-1, 1]) { x.moveTo(px + d * w * .25, py + rh * .4); x.lineTo(px + d * w * .36, py - rh * .4); } x.stroke(); }
        x.fillStyle = b > .5 ? '#f7cfa5' : '#c98d5c'; x.beginPath(); x.arc(px, py, rh * .27, 0, 7); x.fill();
        x.fillStyle = a > .5 ? INK : '#7a4a2b'; x.beginPath(); x.arc(px, py - rh * .05, rh * .28, Math.PI, 0); x.fill();
      }
    }
    return c;
  });
}

/* ----- 경기 준비 ----- */
function newRace() {
  const npc = shuffle(lineup(save.stage), Math.random); ME = 4;
  const mine = new LocalRunner(), run: Runner[] = [];
  for (let i = 0; i < 8; i++) {
    if (i === ME) { run.push({ name: save.nick || '나', me: true, look: myLook(), src: mine, ph: 0 }); continue; }
    const n = npc.pop()!; run.push({ name: n.name, id: n.id, look: n.look, src: planNpc(n, save.stage, save.recent), ph: i });
  }
  begin(run, mine, 1 + Math.random() * 1.1, null);
}
/* 고른 종목을 시작한다 */
function play() {
  const s = sportOf(save.sport); if (!s.make) { newRace(); return; }
  began = false; mode = 'event'; solo = true; drill = false; downs.clear(); music(null); nick.hidden = true; nick.blur(); parts = []; ui.big = ''; layout();
  E = s.make(() => home.go(s.levels ? 'pick' : 'sports'), () => { unlock(save.sound); wipe = clock; play(); });
}
/* 기술 하나를 되풀이해서 익힌다. 기록과 순위에 남지 않는다 */
let drill = false, began = false; // began: 경기를 시작한 적이 있다. 끝나면 시상식 음악
function practice(k: number) {
  const m = sportOf(save.sport).moves; if (!m) return; const again = () => { unlock(save.sound); wipe = clock; practice(k); };
  began = false; mode = 'event'; solo = drill = true; downs.clear(); music(null); nick.hidden = true; nick.blur(); parts = []; ui.big = ''; wipe = clock; layout(); E = m.drill(k, () => home.go('drill'), again, () => home.go('pick'));
}
/* ----- 친구와 함께 달리기 ----- */
/* 출발 신호를 받았다. 내 조에서 달리고, 구경하기로 했으면 1조를 본다 */
function called(r: Start) {
  if (net.now() > r.at + gameOf(r.g).limit * 1000) return; // 이미 끝난 경기
  const track = r.tracks.findIndex(t => t.includes(net.id));
  if (r.g !== 'run') { if (track >= 0 ? (net.mine?.done ?? 0) < r.n : net.watch || mode === 'lobby') together(r, Math.max(0, track), track < 0); return; }
  if (track >= 0) callUp(r, track, false); else if (net.watch) callUp(r, 0, true); // 도중에 들어온 친구는 대기실에서 기다린다
}
/* 100m가 아닌 종목을 친구들과 한다 */
function together(r: Start, track: number, look: boolean) {
  const s = SPORTS.find(k => k.id === r.g); if (!s?.make || !s.board) return; const p = new Party(r, track, look), leave = () => { net.unfollow(); home.go('lobby'); };
  unlock(save.sound); wipe = clock; began = drill = false; mode = 'event'; solo = false; downs.clear(); eaten = false; music(null); claps(0); nick.hidden = true; nick.blur(); parts = []; ui.big = ''; layout(); 
  const need: Record<string, number> = { archery: 38, bar: 38, jump: 38, javelin: 38, ...(p.seats.includes(null) && { fence: 95, tkd: 58 }) }; // 친구와 겨루던 중이면 경기가 되살아난다
  if (p.back && p.limit - p.t < (need[r.g] ?? 0)) { p.done(); leave(); return; } // 새로 고침하고 돌아왔는데 처음부터 다시 하기에는 늦었다
  E = look ? (s.watch ?? ((q: Party, out: () => void) => watching(q, s, out)))(p, leave) : s.make(leave, leave, p); layout();
}
function callUp(race: Start, track: number, watch: boolean) {
  const rnd = seeded(race.seed + track * 7919), setLen = 1 + seeded(race.seed)() * 1.1, npc = shuffle(lineup(race.st), rnd), mine = new LocalRunner(), ids = race.tracks[track], late = net.now() - race.at, run: Runner[] = ids.map((id, i) => {
    if (!id) { const n = npc.pop()!; return { name: n.name, id: n.id, look: n.look, src: planNpc(n, race.st, [], rnd), ph: i }; }
    if (id === net.id && !watch) return { name: save.nick, me: true, look: myLook(), src: mine, ph: 0 };
    const m = net.known.get(id); return { name: m?.name ?? '친구', look: m ? lookOf(m) : lookOf({ hair: i % 6, col: i % 6, acc: 0 }), src: new FriendRunner(), ph: i };
  });
  ME = watch ? 4 : ids.indexOf(net.id); wipe = clock; unlock(save.sound);
  const live: Live = { race, track, watch, gun: performance.now() - late, sent: { t: 0, x: 0, v: 0 }, settled: false };
  net.follow(track, race.n, (id, s, fin) => { const r = run[ids.indexOf(id)]; if (r?.src instanceof FriendRunner) r.src.push(s, fin); });
  begin(run, mine, setLen, live);
  // 달리다가 새로 고침한 친구는 마지막 자리부터 이어 달린다
  if (!watch && late > 0) { live.sent.t = -99; void net.lastOf(track, race.n).then(p => { live.sent = p?.s ?? { t: 0, x: 0, v: 0 }; if (p?.fin) { mine.fin = p.s.t; mine.finV = p.s.v; } else regain(live); }).catch(() => { live.sent.t = 0; }); }
}
const since = (l: Live) => (prev - l.gun) / 1000;
/* 출발 전에는 모두가 같은 시계로 제자리에, 차렷을 본다 */
function sync(l: Live) {
  const t = since(l); if (R.phase === 'mark') R.pt = t + R.setLen + 2.7; else if (R.phase === 'set') R.pt = t + R.setLen;
}
/* 화면을 껐다 켜면 그동안은 NPC가 대신 달린 것으로 친다. 친구들 화면과 같은 자리에서 이어 달린다 */
function regain(l: Live) {
  const t = since(l), m = R.mine; if (m.fin !== null || l.sent.t < 0) return;
  if (t - l.sent.t > TAKE) l.helped = true; const p = takeover(l.sent, t); if (p.x >= RULE.dist) { m.fin = takeoverFin(l.sent); m.finV = p.v; } else if (t - l.sent.t > TAKE) { m.pos = Math.max(m.pos, p.x); m.v = p.v; judge('컴퓨터가 이어 달려 줬어요!', SUN); } else m.pos = Math.max(m.pos, l.sent.x);
}
function follow(l: Live) {
  const to = since(l); if (!l.watch && to - R.t > TAKE) { regain(l); R.t = to; }
  while (R.t < to - 1e-6) { const h = Math.min(to - R.t, 1 / 120); R.t += h; for (const r of R.run) advance(r, h); }
  tell(l, false);
}
/* 내 자리를 친구들에게 보낸다. 서 있을 때는 드물게 보낸다 */
function tell(l: Live, end: boolean) {
  const m = R.mine; if (l.watch || l.sent.t < 0 || (m.fin !== null && !end)) return;
  if (end) { net.send(l.track, { t: m.fin!, x: RULE.dist, v: m.finV }, true); return; }
  if (R.t - l.sent.t < (m.v > .1 ? .1 : .5)) return; l.sent = { t: R.t, x: m.pos, v: m.v }; net.send(l.track, l.sent, false);
}
function begin(run: Runner[], mine: LocalRunner, setLen: number, live: Live | null) {
  R = { run, mine, live, phase: 'mark', pt: 0, t: 0, scale: 1, setLen, early: false, fins: 0, demo: 0, hb: 0, said: {}, sayT: -1, wait: 0, freeze: 0, close: null, snap: false, photo: false, shot: null, place: 8, board: [], title: '', notes: [], next: 0, at: 0 };
  mode = 'race'; solo = !live; music(null); nick.hidden = true; nick.blur(); cam = 0; parts = []; bars = []; taps = { touch: 0, key: 0 };
  Object.assign(ui, { big: '제자리에', say: '', q: 0, next: null, clock: '0.00', place: !live ? '100m' : live.race.tracks.length > 1 ? live.track + 1 + '조' : live.watch ? '구경' : '100m' }); judge('');
  Object.assign(fx, { lite: fx.lite, pop: 0, ring: 0, combo: 0, big: -9, slow: 0 }); claps(0); layout(); prepare(run.map(r => r.look), laneH * 2.65, view.D); roar(.3); sfx.ready();
}

/* ----- 잠깐 멈춤 -----
   혼자 할 때만 있다. 함께할 때는 모두 같은 시계로 겨루므로 멈출 수 없다. 잘못 눌러도 바로 나가지지 않고 한 번 더 묻는다 */
let solo = false, halt: null | 'ask' | number = null; // 숫자는 다시 시작하기까지 남은 초
let still: HTMLCanvasElement | null = null; // 멈춘 순간의 화면. 멈춘 동안에는 이 그림만 보여 준다
const live = () => mode === 'race' || (mode === 'event' && !!E?.playing);
const stopAt = () => { const px = clamp(view.W * .026, 18, 28); return { x: view.W - view.r - 32, y: view.t + 8 + px + 12 + 28 + (view.H > view.W ? 12 : 0) }; };
const onStop = (e: PointerEvent) => { const p = stopAt(); return solo && live() && Math.hypot(e.clientX / view.Z - p.x, e.clientY / view.Z - p.y) < 25; };
function stop() { if (!solo || !live() || halt !== null) return; letGo(); halt = 'ask'; pause(true); still = document.createElement('canvas'); still.width = cv.width; still.height = cv.height; still.getContext('2d')!.drawImage(cv, 0, 0); }
function quit() { halt = null; pause(false); claps(0); home.go(drill && mode === 'event' ? 'drill' : 'sports'); }
const resume = () => { if (halt === 'ask') { halt = 1.5; eaten = true; pause(false); } };
function drawStop() {
  if (!solo || !live()) { halt = null; return; } const { W, H } = view;
  if (halt === null) { const { x, y } = stopAt(); g.globalAlpha = .9; box(x - 20, y - 20, 40, 40, 20, '#fff', 3); g.globalAlpha = 1; g.fillStyle = INK; g.fillRect(x - 7, y - 8, 5, 16); g.fillRect(x + 2, y - 8, 5, 16); return; }
  g.fillStyle = 'rgba(38,70,120,.55)'; g.fillRect(0, 0, W, H);
  if (halt !== 'ask') { text(String(Math.max(1, Math.ceil(halt * 2))), W / 2, H * .45, clamp(H * .3, 90, 200), '#fff', 'center', 16); return; }
  tap(0, 0, W, H, () => {}); const w = Math.min(400, W - 28), h = 186, x = (W - w) / 2, y = (H - h) / 2, bw = (w - 46) / 2;
  box(x, y, w, h, 28, '#fff', 6); text('잠깐 멈췄어요', W / 2, y + 42, 28, INK, 'center', 0, w - 30); text(drill && mode === 'event' ? '나가면 기술 목록으로 가요.' : '나가면 지금 경기는 사라져요.', W / 2, y + 76, 18, '#7d90b8', 'center', 0, w - 30);
  button('나가기', x + 18, y + h - 80, bw, 62, quit, { px: 20 }); button('계속하기!', x + 28 + bw, y + h - 80, bw, 62, resume, { px: 22, fill: TRACK, col: '#fff', big: true });
}

/* ----- 두 버튼 ----- */
const KIND: Record<Kind, [string, string]> = { perfect: ['완벽!', SUN], good: ['좋아!', '#fff'], off: ['박자가 흔들려', '#ffa48f'], fast: ['너무 빨라! 천천히', '#ffa48f'], same: ['번갈아 눌러요', '#ffa48f'], first: ['출발!', '#fff'] };
function press(side: Side, stamp: number, by: 'touch' | 'key') {
  if (R.live?.watch) return;
  ui[side] = clock + .09;
  if (R.phase === 'set') { if (!R.early) { R.early = true; R.mine.hold = .45; judge('앗, 아직!', '#ffa48f'); sfx.bad(); } return; }
  if (R.phase !== 'run') return;
  // 화면이 느린 기기에서도 박자가 정확하도록 실제로 누른 시각을 쓴다
  const lag = (stamp - prev) / 1000, r = R.mine.tap(side, R.t + (Math.abs(lag) < .3 ? lag : 0)); if (!r) return;
  const b = R.mine.beat, k = KIND[r.kind]; taps[by]++;
  if (r.start) judge('번개 출발!', SUN); else judge(r.kind === 'perfect' && b.combo >= 8 ? '완벽! ' + b.combo + '번째' : k[0], k[1]);
  ui.q = b.q; ui.next = side === 'L' ? 'R' : 'L';
  if (r.kind === 'same' || r.kind === 'fast') sfx.bad(); else { sfx.step(side === 'L'); if (r.kind === 'perfect') sfx.ding(b.combo); }
  buzz(r.kind === 'perfect' ? 18 : 8); cheerOn(r.kind, b.combo, side);
  if (r.kind !== 'same' && r.dt > 0) { bars.push([clamp(r.dt / .5, .08, 1), r.kind]); if (bars.length > 12) bars.shift(); }
  if (r.start) puff(ME, 'smoke', 6);
}
/* 박자가 맞을 때: 별이 튀고 손뼉이 붙는다. 이어질수록 단계가 오르고, 끊기면 처음부터 */
const HEAT = ['#ffffff', SUN, '#ff9a3d', '#ff5a8a', '#8f6bff'], heat = (combo: number) => combo >= 40 ? 4 : combo >= 25 ? 3 : combo >= 12 ? 2 : combo >= 5 ? 1 : 0;
const fx = { lite: calm, pop: 0, ring: 0, side: 'L' as Side, combo: 0, big: -9, word: '', slow: 0 };
function cheerOn(kind: Kind, combo: number, side: Side) {
  const up = heat(combo) > heat(fx.combo); fx.combo = combo; fx.side = side;
  if (kind !== 'perfect' && kind !== 'good') { fx.pop = 0; return; }
  const h = heat(combo), n = Math.round(((kind === 'perfect' ? 5 : 2) + h * 2) * (fx.lite ? .4 : 1)); fx.pop = 1; if (kind === 'perfect') { fx.ring = 1; if (combo >= 4) sfx.clap(combo); }
  for (let k = 0; k < n && parts.length < (fx.lite ? 40 : 130); k++) { const a = Math.random() * 6.3, v = 1.6 + Math.random() * (2.4 + h); parts.push({ ...blank, kind: 'star', i: ME, x: R.run[ME].src.pos, y: 2 + Math.random() * 4, vx: Math.cos(a) * v + R.run[ME].src.v * .6, vy: Math.sin(a) * v * 3, life: .55, s: .5 + Math.random() * .7 + h * .1, c: h === 4 ? HEAT[1 + k % 4] : k % 3 ? HEAT[Math.max(1, h)] : '#fff', r: a }); }
  if (up || (combo >= 40 && combo % 20 === 0)) { fx.big = clock; fx.word = combo + '번 연속!'; sfx.cheer(h >= 3 ? 1 : 0); if (!fx.lite) for (let k = 0; k < 14 + h * 6; k++) parts.push({ ...blank, kind: 'paper', x: Math.random() * view.W, y: SH * .28 * Math.random(), vx: (Math.random() - .5) * 90, vy: SH * (.3 + Math.random() * .4), life: 1.6, c: SHIRTS[k % 6], r: Math.random() * 6 }); }
}
const KEYS: Record<string, Side> = { ArrowLeft: 'L', KeyF: 'L', KeyA: 'L', ArrowRight: 'R', KeyJ: 'R', KeyL: 'R' };
/* 종목에서 지금 누르고 있는 손가락과 키. 버튼을 떼는 순간을 알려 주려고 적어 둔다 */
const downs = new Map<string, Side>();
function lift(id: string, stamp: number, ok: boolean) {
  const s = downs.get(id); if (!s) return; downs.delete(id);
  if (mode === 'event' && ![...downs.values()].includes(s)) E?.release?.(s, (stamp - prev) / 1000, ok);
}
const letGo = () => { for (const id of [...downs.keys()]) lift(id, prev, false); };
addEventListener('keyup', e => lift(e.code, e.timeStamp, true));
addEventListener('blur', letGo);
addEventListener('keydown', e => {
  if (solo && live()) { if (halt === null && e.code === 'Escape') { stop(); return; } if (halt !== null) { if (e.code in KEYS || e.code === 'Space') e.preventDefault(); if (!e.repeat && (e.code === 'Escape' || e.code === 'Enter')) resume(); return; } }
  if (mode === 'race') { const s = KEYS[e.code]; if (s) { e.preventDefault(); if (!e.repeat) press(s, e.timeStamp, 'key'); } return; }
  if (mode === 'event' && E?.playing) { const s = KEYS[e.code]; if (s) { e.preventDefault(); if (!e.repeat) { downs.set(e.code, s); E.press(s, (e.timeStamp - prev) / 1000, 'key'); } } else if (E.tech?.(e.code, (e.timeStamp - prev) / 1000, e.repeat)) e.preventDefault(); return; }
  if (mode === 'event' && E?.key && !typing()) { if (E.key(e.code)) { e.preventDefault(); wake(); return; } }
  if (e.target === nick) { if (e.key === 'Enter' && !e.isComposing) nick.blur(); return; } if (typing()) return;
  wake(); if (e.key === 'Enter' && !e.repeat) enter(); else if (e.key === 'Escape' && mode !== 'title') { if (net.inside) back(home); else menu(); }
  if (mode === 'join') { digit(e.key, home); return; } if (mode === 'code') { classDigit(e.key, home); return; } if (mode === 'who') { if (!blocked()) pinKey(e.key, home); return; }
  const s = KEYS[e.code]; if (!s || e.repeat) return;
  if (mode === 'title') dash(); else if (mode === 'pick') { const r = rec(save.sport); r.stage = clamp(r.stage + (s === 'L' ? -1 : 1), 0, (sportOf(save.sport).levels?.length ?? 3) - 1); store(); sfx.tick(s === 'L'); }
  else if (mode === 'sports' && !net.inside) { save.sport = SPORTS[clamp(SPORTS.indexOf(sportOf(save.sport)) + (s === 'L' ? -1 : 1), 0, SPORTS.length - 1)].id; store(); sfx.tick(s === 'L'); }
});
// 달리는 동안에는 화면의 왼쪽 절반, 오른쪽 절반이 모두 버튼이다
cv.addEventListener('pointerdown', e => { if (halt !== null) { eaten = false; if (halt === 'ask') hold({ x: e.clientX / view.Z, y: e.clientY / view.Z }); return; } if (onStop(e)) { stop(); eaten = true; return; } if (mode === 'race' && !R.live?.watch) press(e.clientX < innerWidth / 2 ? 'L' : 'R', e.timeStamp, 'touch'); else if (mode === 'event' && E?.playing) { const spot = E.spot?.(e.clientX / view.Z, e.clientY / view.Z); if (spot) { E.tech?.(spot, (e.timeStamp - prev) / 1000, false, 'touch'); eaten = true; return; } const s = e.clientX < innerWidth / 2 ? 'L' : 'R'; downs.set('p' + e.pointerId, s); E.press(s, (e.timeStamp - prev) / 1000, 'touch'); eaten = true; } else {
  const x = e.clientX / view.Z, y = e.clientY / view.Z; if (mode === 'event' && E?.point && finger === null && E.point('down', x, y, e.pointerType !== 'mouse')) { finger = e.pointerId; eaten = true; wake(); } else if (finger === null) { eaten = false; hold({ x, y }); } } });
let finger: number | null = null; // 판을 누르고 있는 손가락. 다른 손가락은 못 본 척한다
addEventListener('pointermove', e => { if (e.pointerId === finger && mode === 'event') E?.point?.('move', e.clientX / view.Z, e.clientY / view.Z, e.pointerType !== 'mouse'); });
for (const n of ['pointerup', 'pointercancel'] as const) addEventListener(n, e => { hold(null); if (e.pointerId === finger) { finger = null; if (mode === 'event') E?.point?.(n === 'pointerup' ? 'up' : 'cancel', e.clientX / view.Z, e.clientY / view.Z, e.pointerType !== 'mouse'); } lift('p' + e.pointerId, e.timeStamp, n === 'pointerup'); });
let eaten = false; // 경기 중에 눌렀다가 시상식에서 뗀 손가락은 버튼을 누른 것이 아니다
cv.addEventListener('click', e => { if (halt !== null) { if (halt === 'ask' && !eaten) click(e.clientX / view.Z, e.clientY / view.Z); eaten = false; return; } if (mode === 'event' && (E?.playing || eaten)) { eaten = false; return; } if (mode !== 'race' || R.live?.watch) { wake(); nick.blur(); const x = e.clientX / view.Z, y = e.clientY / view.Z; if (!click(x, y) && mode === 'title') dash(x, y); } });
cv.addEventListener('touchstart', e => { if (halt !== null) return; if (mode === 'race' && !R.live?.watch && e.cancelable) e.preventDefault(); if (mode === 'event' && E?.playing && e.cancelable) e.preventDefault(); }, { passive: false });
for (const n of ['contextmenu', 'gesturestart']) addEventListener(n, e => e.preventDefault());

/* ----- 좌표와 입자 ----- */
const lx = (x: number, i: number) => view.W * (view.W > view.H ? .42 : .48) + (x - cam) * ppm - (i - ME) * laneH * .45, ly = (i: number) => top0 + (i + .82) * laneH;
const blank = { x: 0, y: 0, i: -1, s: 1, c: '#fff', r: 0 };
function puff(i: number, kind: 'smoke' | 'fire', n: number) { for (let k = 0; k < n; k++) parts.push({ ...blank, kind, i, x: R.run[i].src.pos - .3, vx: -2 - Math.random() * 3, vy: 1 + Math.random() * 2, life: .45, s: .5 + Math.random() * .6 }); }
function confetti() { for (let k = 0; k < 90; k++) parts.push({ ...blank, kind: 'paper', x: Math.random() * view.W, y: -20 - Math.random() * SH * .5, vx: (Math.random() - .5) * 60, vy: SH * (.3 + Math.random() * .4), life: 4, c: SHIRTS[k % 6], r: Math.random() * 6 }); }

/* ----- 진행 ----- */
function update(dt: number) {
  clock += dt; shake = Math.max(0, shake - dt); fx.pop = Math.max(0, fx.pop - dt * 5); fx.ring = Math.max(0, fx.ring - dt * 3.2);
  for (const p of parts) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += dt * 5; }
  parts = parts.filter(p => p.life > 0);
  if (mode === 'event') { E!.update(dt); if (E!.playing) began = true; if (mode === 'event') { if (E!.tune) music(E!.tune); else if (began && !E!.playing && !drill) music('award', 3.5); else music(null); } return; }
  if (mode === 'result') music('award', 3.5);
  if (mode === 'result' && clock - R.at > 4) { claps(0); roar(.1); }
  if (mode === 'result' && R.live) { follow(R.live); return; } // 아직 달리는 친구의 기록을 기다린다
  if (mode !== 'race') return;
  R.pt += dt; if (R.live) sync(R.live); if (R.phase === 'mark' || R.phase === 'set') prepareSome();
  if (R.phase === 'mark') {
    // 출발 전에 두 버튼이 번갈아 눌리며 알맞은 박자를 보여 준다
    const n = Math.floor((R.pt - .5) / .22);
    if (n >= R.demo && n < 8) { R.demo = n + 1; const l = n % 2 === 0; ui[l ? 'L' : 'R'] = clock + .12; sfx.tick(l); judge('이 박자로, 번갈아!'); }
    if (R.pt > 2.7) { R.phase = 'set'; R.pt = 0; ui.big = '차렷'; judge('기다려요'); sfx.ready(); roar(.1); }
    return;
  }
  if (R.phase === 'set') {
    if (R.pt > R.setLen) { R.phase = 'run'; R.pt = 0; ui.big = '탕!'; sfx.gun(); buzz(60); shake = .18; roar(.5); sfx.cheer(0); judge(R.early ? '조금 늦게 출발' : '달려!', SUN); for (let i = 0; i < 8; i++) if (i !== ME || R.live?.watch) puff(i, 'smoke', 2); }
    return;
  }
  if (R.freeze > 0) { R.freeze -= dt; return; }
  // 잘게 나눠 계산해서 기기 속도와 상관없이 결과가 같다
  if (R.live) follow(R.live); else for (let left = dt * R.scale; left > 1e-6;) { const h = Math.min(left, 1 / 120); R.t += h; left -= h; for (const r of R.run) advance(r, h); }
  const watch = R.live?.watch, lead = Math.max(...R.run.map(r => r.src.pos));
  if (R.phase === 'run') {
    if (R.pt > .7) ui.big = '';
    ui.clock = R.t.toFixed(2); if (!watch) ui.place = rankNow() + '등'; ui.q = R.mine.beat.q;
    const p = Math.min(1, (watch ? lead : R.mine.pos) / 100); roar(.42 + .5 * p * p); claps(p > .6 ? .75 : fx.combo >= 12 ? .4 : 0); for (const [k, m, s] of [['c1', .35, 2], ['c2', .8, 1]] as [string, number, 1 | 2][]) if (!R.said[k] && p > m) { R.said[k] = true; sfx.cheer(s); }
    if (p > .8 && R.t > R.hb) { R.hb = R.t + .5; sfx.heart(); }
    talk();
    if (watch ? R.run.every(r => r.src.fin !== null) : R.mine.fin !== null) finish(); else if (R.t > RULE.limit) { R.phase = 'end'; R.pt = 0; R.wait = .2; }
  } else if (R.phase === 'end') {
    if (R.pt > .8) R.scale = 1;
    // 거의 함께 들어온 친구의 기록이 도착할 때까지 잠깐 기다렸다가 등수를 말한다
    if (R.live && !R.live.settled && R.pt > .8) { R.live.settled = true; if (!watch && R.mine.fin !== null) place(); }
    if (R.pt > R.wait) { if (R.close && !R.photo) { R.photo = true; ui.big = ''; R.wait += 2.2; sfx.ready(); } else results(); }
  }
  cam += (Math.min(watch ? lead : R.mine.pos, 101.5) - cam) * Math.min(1, dt * 12);
}
function advance(r: Runner, h: number) {
  const s = r.src, was = s.fin; s.step(h, R.t); r.ph += (s.v * 2.6 + (s.v > .3 ? 2 : 0)) * h;
  if (was === null && s.fin !== null) { R.fins++; if (!r.me && R.fins <= 3 && R.mine.fin === null && mode === 'race') say(r.name + ' ' + R.fins + '등으로 들어왔습니다!'); }
}
const rankNow = () => 1 + R.run.filter(r => !r.me && r.src.pos > R.mine.pos).length;
function say(s: string) { ui.say = s; R.sayT = R.t; }
function talk() { // 중계 자막
  const once = (k: string, c: boolean, s: () => string) => { if (!R.said[k] && c) { R.said[k] = true; say(s()); } };
  for (const r of R.run) {
    const s = r.src;
    if (s instanceof SampledRunner && s.tripT !== null) once('trip', R.t > s.tripT, () => { sfx.fall(); return r.name + ' 넘어졌습니다!'; });
    if (s instanceof FriendRunner && s.auto && !r.told) { r.told = true; say(r.name + ' 자리는 컴퓨터가 이어 달립니다!'); }
    if (r.id === 'bolt') once('bolt', R.t > .8, () => '번개, 출발이 빠릅니다!');
    if (r.id === 'turtle') once('turtle', s.pos > 72, () => '거북, 막판에 치고 나옵니다!');
  }
  if (R.live?.watch) { const top = [...R.run].sort((a, b) => b.src.pos - a.src.pos)[0]; for (const [k, m, s] of [['30', 30, ' 선수가 앞서 나갑니다!'], ['60', 60, ' 선수, 지금 1등!'], ['85', 85, ' 선수, 결승선이 보입니다!']] as [string, number, string][]) once(k, top.src.pos > m, () => top.name + s); }
  once('half', R.mine.pos > 50, () => (save.nick || '나') + ' 선수, 절반을 넘어 ' + rankNow() + '등!');
  once('last', R.mine.pos > 84, () => '결승선이 보입니다!');
  if (R.sayT >= 0 && R.t - R.sayT > 2) { ui.say = ''; R.sayT = -1; }
}
function finTime(r: Runner) {
  if (r.src.fin !== null) return r.src.fin;
  if (r.src instanceof SampledRunner) { const s = r.src.s; for (let i = 1; i < s.length; i++) if (s[i][1] >= 100) { const a = s[i - 1], b = s[i]; return a[0] + (b[0] - a[0]) * (100 - a[1]) / (b[1] - a[1]); } }
  return Infinity;
}
const board = (): Row[] => R.run.map(r => ({ name: r.name, me: r.me, npc: isNpc(r), pos: r.src.pos, look: r.look, t: finTime(r) })).sort((a, b) => a.t === b.t ? b.pos - a.pos : a.t - b.t);
/* 끊긴 친구 자리를 이어 달리는 동안에도 NPC로 표시한다 */
const isNpc = (r: Runner) => r.src instanceof SampledRunner || (r.src instanceof FriendRunner && r.src.auto);
const sec = (t: number) => isFinite(t) ? t.toFixed(2) + '초' : '기록 없음';
function finish() {
  R.phase = 'end'; R.pt = 0; R.wait = 2.4; shake = .15; ui.next = null;
  claps(1); if (R.live?.watch) { ui.big = '모두 완주!'; sfx.win(); confetti(); roar(.9); return; }
  if (R.live) R.mine.fin = Number(R.mine.fin!.toFixed(3)); // 보내는 기록과 똑같이 맞춘다
  buzz(80); ui.clock = R.mine.fin!.toFixed(2); judge('완주!', SUN);
  if (R.live) { // 모두의 시계가 같이 가야 하므로 함께 달릴 때는 느린 화면을 쓰지 않는다
    R.snap = true; ui.big = '완주!'; roar(.9); sfx.cheer(1); sfx.flash(); R.wait = 3; tell(R.live, true); return;
  }
  R.scale = calm ? 1 : .22; R.freeze = calm ? 0 : .05; roar(.9); sfx.flash(); place(); R.snap = !!R.close;
}
function place() {
  // NPC의 기록은 출발 전에 정해져 있으므로 바로 순위를 알 수 있다
  const B = board(), my = R.mine.fin!, place = B.findIndex(x => x.me) + 1;
  ui.place = place + '등'; ui.big = place + '등!';
  say(place === 1 ? '결승선을 가장 먼저 통과했습니다!' : '결승선 통과! 끝까지 잘 달렸습니다!');
  if (place === 1) { sfx.win(); confetti(); } else sfx.done();
  for (const x of B) { const d = Math.abs(x.t - my); if (!x.me && d < .1 && (!R.close || d < R.close.d)) R.close = { d, n: x.name }; }
}
function results() {
  if (R.live) net.done(R.live.race.n);
  if (R.live?.watch) { R.notes = []; R.next = save.stage; R.at = clock; mode = 'result'; ui.big = ''; roar(.25); layout(); return; }
  const B = board(), place = B.findIndex(x => x.me) + 1, my = B[place - 1].t, by = taps.touch >= taps.key ? 'touch' : 'key', S = STAGES[save.stage];
  if (isFinite(my)) {
    const old = save.best[by];
    if (old === null) { R.notes.push('첫 기록이 생겼어요!'); save.best[by] = my; }
    else if (my < old - .004) { R.notes.push('내 기록 깨기 메달! ' + (old - my).toFixed(2) + '초 빨라졌어요.'); save.best[by] = my; }
    else R.notes.push('내 최고 기록은 ' + sec(old) + '.');
    save.recent = [...save.recent, my].slice(-5); const word = R.live?.helped ? null : klass.record('run', my); if (word) R.notes.unshift(word);
  }
  if (R.live) { if (place > 1) R.notes.push(R.mine.beat.q < .55 ? '빨리보다 똑같은 박자로 눌러 보세요.' : '똑같은 박자로 잘 이어졌어요.'); }
  else if (place === 1 && !save.badges.includes(save.stage)) { save.badges.push(save.stage); R.notes.unshift(S.badge + ' 뱃지를 땄어요!'); }
  else if (place > 1) R.notes.push(R.mine.beat.q < .55 ? '빨리보다 똑같은 박자로 눌러 보세요.' : '똑같은 박자로 잘 이어졌어요.');
  R.board = B; R.place = place; R.title = S.name + ' ' + place + '등, ' + sec(my); R.next = !R.live && place <= 3 && save.stage < 2 ? save.stage + 1 : save.stage; R.at = clock;
  store(); mode = 'result'; ui.big = ''; roar(.25); layout();
}

/* ----- 그리기: 경기장 ----- */
function backdrop() {
  const { W } = view, sky = g.createLinearGradient(0, 0, 0, top0); sky.addColorStop(0, '#58c4f7'); sky.addColorStop(1, '#c9f1ff'); g.fillStyle = sky; g.fillRect(-60, -60, W + 120, SH + 60);
  g.fillStyle = '#fff'; for (let k = 0; k < 5; k++) { const x = ((k * 371 - cam * 2) % (W + 300) + W + 300) % (W + 300) - 150, y = SH * (.05 + .03 * (k % 3)), r = SH * .03; g.beginPath(); g.ellipse(x, y, r * 2.4, r * .8, 0, 0, 7); g.ellipse(x + r * .5, y - r * .5, r * 1.2, r, 0, 0, 7); g.fill(); }
  const loud = mode === 'race' && (R.phase === 'run' || R.phase === 'end'), f = tile[Math.floor(clock * (loud ? 7 : 2)) % 2], h = SH * .3;
  for (let x = -((cam * ppm * .4) % tileW + tileW) % tileW; x < W; x += tileW) g.drawImage(f, x, top0 - h, tileW + 1, h);
  const by = top0 - laneH * .85, bh = laneH * .85, bw = ppm * 7, cols = [SUN, PAPER, BLUE], words = ['와다다 올림픽', '똑같은 박자로 와다다', '힘내라!'];
  for (let k = Math.floor((cam - 14) / 7); k * 7 < cam + 24; k++) { const x = lx(k * 7, 0), m = (k % 3 + 3) % 3; if (x > W || x + bw < 0) continue; g.fillStyle = cols[m]; g.fillRect(x, by, bw + 1, bh); text(words[m], x + bw / 2, by + bh / 2, bh * .6, m === 2 ? '#fff' : INK, 'center'); }
  g.fillStyle = '#ff8565'; g.fillRect(-60, top0, W + 120, laneH * 8); g.fillStyle = '#ff9474'; for (let i = 0; i < 8; i += 2) g.fillRect(-60, top0 + i * laneH, W + 120, laneH);
  if (mode === 'race' && !R.live?.watch) { g.fillStyle = '#ffb08c'; g.fillRect(-60, top0 + ME * laneH, W + 120, laneH); const lv = R.phase === 'run' ? heat(fx.combo) : 0; if (lv) { g.globalAlpha = .28 + .3 * fx.pop; g.fillStyle = HEAT[lv]; g.fillRect(-60, top0 + ME * laneH, W + 120, laneH); g.globalAlpha = 1; } }
  g.fillStyle = '#fff'; for (let i = 0; i <= 8; i++) g.fillRect(-60, top0 + i * laneH - 1.5, W + 120, 3);
  g.fillStyle = '#7ed56c'; g.fillRect(-60, top0 + 8 * laneH + 1.5, W + 120, SH);
}
/* 트랙을 비스듬히 가로지르는 선. k/n은 한 레인을 나눈 조각 */
function strip(i: number, m: number, off: number, w: number, col: string, k = 0, n = 1) {
  const y = top0 + i * laneH, a = lx(m, i - .5) + off, b = lx(m, i + .5) + off, xa = a + (b - a) * k / n, xb = a + (b - a) * (k + 1) / n;
  g.fillStyle = col; g.beginPath(); g.moveTo(xa, y + laneH * k / n); g.lineTo(xa + w, y + laneH * k / n); g.lineTo(xb + w, y + laneH * (k + 1) / n); g.lineTo(xb, y + laneH * (k + 1) / n); g.fill();
}
const shadow = (x: number, y: number, h: number) => { g.fillStyle = 'rgba(140,30,30,.28)'; g.beginPath(); g.ellipse(x, y, h * .24, h * .055, 0, 0, 7); g.fill(); };
function drawRace() {
  const { W, H, D } = view;
  g.save(); g.beginPath(); g.rect(0, 0, W, SH); g.clip();
  if (shake > 0 && !calm) g.translate((Math.random() - .5) * 14, (Math.random() - .5) * 14);
  if (R.phase === 'end' && R.mine.fin !== null && R.pt < 1.1 && !calm) { const z = 1 + .35 * Math.sin(R.pt / 1.1 * Math.PI), x = lx(100, ME), y = ly(ME); g.translate(x, y); g.scale(z, z); g.translate(-x, -y); }
  backdrop();
  for (let m = 0; m < 100; m += 10) if (lx(m, 0) > -80 && lx(m, 7) < W + 80) { for (let i = 0; i < 8; i++) strip(i, m, 0, m ? 3 : 7, m ? 'rgba(255,255,255,.55)' : '#fff'); if (m) text(m + 'm', lx(m, 7.9) + 8, (SH + top0 + 8 * laneH) / 2, Math.max(13, SH * .035), '#fff'); }
  if (lx(100, 7) < W + 80) {
    const w = ppm * .22; for (let i = 0; i < 8; i++) for (let c = 0; c < 3; c++) for (let k = 0; k < 2; k++) strip(i, 100, c * w, w, (k + c) % 2 ? INK : '#fff', k, 2);
    const x = lx(100, -.5), y = top0, bw = ppm * 2.7; g.fillStyle = '#fff'; g.fillRect(x, y - laneH * 2.6, ppm * .16, laneH * 2.6);
    box(x - bw / 2, y - laneH * 3, bw, laneH * 1.3, 12, TRACK, 4); text('결승', x, y - laneH * 2.33, laneH * .95, '#fff', 'center');
  }
  const h = laneH * 2.65;
  if (R.fins === 0 && lx(100, 0) < W + 50) { g.strokeStyle = '#fff'; g.lineWidth = 5; g.beginPath(); g.moveTo(lx(100, -.4), ly(-.4) - h * .45); g.lineTo(lx(100, 7.2), ly(7.2) - h * .45); g.stroke(); }
  R.run.forEach((r, i) => {
    const s = r.src, x = lx(s.pos, i), y = ly(i); if (x < -h || x > W + h) return;
    shadow(x, y, h);
    if (r.me && s.v > 5.6) { g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 3; for (let k = 0; k < 4; k++) { const o = (clock * 9 + k * 1.7) % 3; g.beginPath(); g.moveTo(x - h * (.35 + o * .3), y - h * (.15 + k * .2)); g.lineTo(x - h * (.6 + o * .3), y - h * (.15 + k * .2)); g.stroke(); } }
    let pose: Pose = 'run', face: Face = 'go', ph = r.ph; const trip = s instanceof SampledRunner ? s.tripT : null;
    if (R.phase === 'mark') pose = 'stand'; else if (R.phase === 'set' || (s.pos < .05 && s.fin === null)) pose = 'set';
    else if (trip !== null && R.t > trip && R.t < trip + .8) { pose = 'trip'; face = 'ouch'; }
    else if (s.fin !== null && s.v < 1.2) { pose = 'cheer'; face = 'joy'; ph = clock * 6 + i; }
    else if (s.v < .4) pose = 'stand';
    if (r.me && R.phase === 'run') glow(x, y, h, s.v);
    for (const p of parts) if (p.i === i && p.kind !== 'star') { const a = clamp(p.life / .45, 0, 1); g.globalAlpha = a; g.fillStyle = p.kind === 'fire' ? (p.s > .8 ? SUN : '#ff7a2e') : '#fff'; g.beginPath(); g.arc(lx(p.x, i), y - p.y * h * .12, h * .09 * p.s * (1.6 - a), 0, 7); g.fill(); g.globalAlpha = 1; }
    athlete(r.look, x, y, h, pose, ph, face);
    if (r.me) sparkle(x, y, h);
    if (r.me) { const ty = y - h * 1.16; g.fillStyle = SUN; g.strokeStyle = '#fff'; g.lineWidth = 5; g.lineJoin = 'round'; g.beginPath(); g.moveTo(x - 10, ty - 8); g.lineTo(x + 10, ty - 8); g.lineTo(x, ty + 6); g.closePath(); g.stroke(); g.fill(); }
  });
  if (R.snap) { // 결승 순간을 사진으로 남긴다
    R.snap = false; const c = document.createElement('canvas'); c.width = 840; c.height = 420; const sw = Math.min(W, laneH * 14), sh = Math.min(SH, sw / 2);
    c.getContext('2d')!.drawImage(cv, clamp(lx(100, ME) - sw / 2, 0, W - sw) * D, clamp(ly(ME) - sh * .62, 0, SH - sh) * D, sw * D, sh * D, 0, 0, 840, 420); R.shot = c;
  }
  g.restore();
  // 레인 이름표
  const fs = clamp(laneH * .62, 12, 24);
  R.run.forEach((r, i) => { const y = top0 + (i + .5) * laneH, w = view.l + fs * 5.6; box(-12, y - laneH * .43, w + 12, laneH * .86, 9, r.me ? SUN : 'rgba(255,255,255,.9)'); text(i + 1 + ' ' + r.name, view.l + 7, y, fs, INK, 'left', 0, fs * (r.me ? 4.9 : 3.8)); if (isNpc(r)) text('컴퓨터', w - 6, y, fs * .5, '#7d90b8', 'right'); });
  // 위쪽: 시간, 중계, 순위, 진행 줄
  const t = view.t + 8, px = clamp(W * .026, 18, 28), bh = px + 12, cw = px * 3.4, x0 = view.l + 10, x1 = W - view.r - 10;
  box(x0, t, cw, bh, 20, '#fff', 3); text(ui.clock, x0 + cw / 2, t + bh / 2 + 1, px, INK, 'center'); box(x1 - cw, t, cw, bh, 20, SUN, 3); text(ui.place, x1 - cw / 2, t + bh / 2 + 1, px, INK, 'center');
  const mx = x0 + cw + 24, mw = x1 - cw - 24 - mx, my = t + bh / 2; box(mx - 12, my - 6, mw + 24, 12, 6, 'rgba(255,255,255,.85)'); g.fillStyle = TRACK; g.fillRect(mx + mw - 2, my - 11, 4, 22);
  for (const r of [...R.run].sort((a, b) => Number(!!a.me) - Number(!!b.me))) { g.fillStyle = r.look.shirt; g.strokeStyle = '#fff'; g.lineWidth = r.me ? 4 : 2; g.beginPath(); g.arc(mx + mw * Math.min(1, r.src.pos / 100), my, r.me ? 9 : 6, 0, 7); g.fill(); g.stroke(); }
  if (ui.say) { const s = clamp(W * .022, 15, 22), w = Math.min(W - 24, width(ui.say, s) + 28), y = ME < 2 ? SH - s - 20 : t + bh + 6; box(W / 2 - w / 2, y, w, s + 12, 20, PAPER, 3); text(ui.say, W / 2, y + (s + 12) / 2 + 1, s, INK, 'center', 0, w - 16); }
  shout();
  if (ui.big) text(ui.big, W * (W > H ? .73 : .5), SH * (W > H ? .52 : .24), clamp(W * .11, 50, 120), '#fff', 'center', 14);
  if (R.photo && R.shot && R.close) { const w = Math.min(560, W * .8, H * 1.05), x = W / 2 - w / 2, y = Math.max(8, H * .42 - w * .32), f = clamp(w * .05, 16, 26); box(x - 12, y - 12, w + 24, w / 2 + f * 2 + 18, 22, '#fff', 6); g.drawImage(R.shot, x, y, w, w / 2); text('사진 판정! ' + R.close.n + ' 선수와 ' + (R.close.d < .01 ? '0.01초보다 작은 차이' : R.close.d.toFixed(2) + '초 차이'), W / 2, y + w / 2 + f + 3, f, INK, 'center', 0, w); }
  else if (!R.live?.watch) drawPad();
  else {
    const { race, track } = R.live, n = race.tracks.length, bw = 74, y = H - view.b - 58; button('나가기', view.l + fs * 5.6 + 14, y, 96, 46, () => { net.unfollow(); home.go('lobby'); }, { fill: '#fff' });
    if (n > 1) race.tracks.forEach((_, i) => button(i + 1 + '조', W - view.r - 12 - (n - i) * (bw + 8) + 8, y, bw, 46, () => callUp(race, i, true), { fill: i === track ? SUN : '#fff' }));
  }
}
/* 달리는 내 선수 뒤의 빛줄기와 발밑의 고리. 그라디언트 없이 색만 칠해서 가볍다 */
function glow(x: number, y: number, h: number, v: number) {
  const lv = heat(fx.combo); if (fx.ring > 0) { const k = 1 - fx.ring; g.globalAlpha = fx.ring; g.strokeStyle = HEAT[lv]; g.lineWidth = 2 + 6 * fx.ring; g.beginPath(); g.ellipse(x, y, h * (.2 + k * (.35 + lv * .09)), h * (.05 + k * (.1 + lv * .025)), 0, 0, 7); g.stroke(); g.globalAlpha = 1; }
  if (!lv || v < 2) return; const len = h * (.8 + lv * .55), cols = lv === 4 ? ['#ff5a5a', '#ff9a3d', SUN, '#5fd068', '#4a86ff', '#8f6bff'] : lv === 3 ? ['#ff5a8a', '#ff9a3d', SUN] : lv === 2 ? ['#ff9a3d', SUN] : [SUN], bh = h * .8 / cols.length;
  cols.forEach((c, i) => { const yy = y - h * .9 + i * bh, wave = calm ? 0 : Math.sin(clock * 16 + i) * h * .05; g.fillStyle = c; g.globalAlpha = .8; g.beginPath(); g.moveTo(x - h * .06, yy); g.lineTo(x - len * (.8 + .2 * Math.sin(clock * 11 + i * 2)), yy + bh / 2 + wave); g.lineTo(x - h * .06, yy + bh); g.fill(); }); g.globalAlpha = 1;
}
/* 튀는 별과 이어진 횟수 */
function sparkle(x: number, y: number, h: number) {
  for (const p of parts) if (p.kind === 'star') { const a = clamp(p.life / .35, 0, 1), z = h * .12 * p.s * (.5 + a * .5), px = lx(p.x, ME), py = y - p.y * h * .12; g.fillStyle = p.c; g.globalAlpha = a; g.beginPath(); for (let k = 0; k < 8; k++) { const q = p.r + k * Math.PI / 4, m = k % 2 ? z * .36 : z; g.lineTo(px + Math.cos(q) * m, py + Math.sin(q) * m); } g.closePath(); g.fill(); } g.globalAlpha = 1;
  if (R.phase !== 'run' || fx.combo < 3) return; const lv = heat(fx.combo), px = h * (.24 + lv * .035) * (1 + fx.pop * .35), s = String(fx.combo), w = Math.max(px * 1.5, width(s, px) + px * .8), bx = x + h * .42, by = y - h * .95 - px * .7; box(bx, by, w, px * 1.4, px, lv ? HEAT[lv] : '#fff', 3); text(s, bx + w / 2, by + px * .74, px, lv > 1 ? '#fff' : INK, 'center');
}
/* 단계가 오를 때 크게 뜨는 말 */
function shout() {
  const a = clock - fx.big; if (a > 1.1 || R.phase !== 'run') return; const { W, H } = view, z = a < .18 && !calm ? .5 + a / .18 * .65 : 1 + Math.max(0, .15 - (a - .18)), px = clamp(W * .05, 26, 60) * z, x = W * (W > H ? .74 : .5), y = SH * (W > H ? .5 : .29) - a * 10, w = width(fx.word, px) + px;
  g.save(); g.globalAlpha = clamp((1.1 - a) * 4, 0, 1); box(x - w / 2, y - px * .8, w, px * 1.6, px, HEAT[Math.max(1, heat(fx.combo))], 5); text(fx.word, x, y + 1, px, heat(fx.combo) > 1 ? '#fff' : INK, 'center'); g.restore();
}
/* 아래쪽 조작판 */
function drawPad() {
  const { W, H } = view, gap = 10, x0 = view.l + 12, w = W - x0 - view.r - 12, mid = w * (W > H ? .3 : .28), kw = (w - mid - gap * 2) / 2, y = SH + 13, h = H - y - Math.max(12, view.b);
  const tone: Record<string, string> = { '#fff': INK, [SUN]: '#ff5a4c', '#ffa48f': '#7d90b8' };
  g.fillStyle = '#dff2ff'; g.fillRect(0, SH, W, PAD); g.fillStyle = '#fff'; g.fillRect(0, SH, W, 4);
  const key = (s: Side, x: number, name: string, hint: string, fill: string, dark: string, col: string) => {
    const on = ui[s] > clock, d = on ? 6 : 0, px = clamp(kw * .16, 22, 46); box(x, y, kw, h, 22, dark); box(x, y + d, kw, h - 11, 22, fill);
    if (on) { g.globalAlpha = .3; box(x, y + d, kw, h - 11, 22, '#fff'); g.globalAlpha = 1; }
    if (fx.pop > 0 && fx.side === s && ui.judge !== '') { const k = 1 - fx.pop; g.globalAlpha = fx.pop * .8; g.lineWidth = 7 * fx.pop + 1; g.strokeStyle = '#fff'; g.save(); path(x, y + d, kw, h - 11, 22); g.clip(); g.beginPath(); g.ellipse(x + kw / 2, y + d + (h - 11) / 2, kw * (.2 + k * .5), h * (.2 + k * .6), 0, 0, 7); g.stroke(); g.restore(); g.globalAlpha = 1; }
    if (ui.next === s) { g.lineWidth = 6; g.strokeStyle = '#fff'; path(x + 5, y + d + 5, kw - 10, h - 21, 18); g.stroke(); }
    text(name, x + kw / 2, y + d + (h - 11) / 2 - 8, px, col, 'center'); text(hint, x + kw / 2, y + d + (h - 11) / 2 + px * .6 + 2, 15, col, 'center', 0, kw - 10);
  };
  key('L', x0, '왼쪽', '← 또는 F', BLUE, '#2f62d0', '#fff'); key('R', x0 + w - kw, '오른쪽', '→ 또는 J', SUN, '#e89f1c', INK);
  // 막대 하나가 한 번 누른 간격. 키가 똑같으면 고른 박자
  const x = x0 + kw + gap, jp = clamp(mid * .13, 17, 34), by = y + jp + 8, foot = y + h - 40, bw = mid / 12;
  text(ui.judge, x + mid / 2, y + jp / 2, jp, tone[ui.jc] ?? ui.jc, 'center', 0, mid);
  for (let i = 0; i < 12; i++) { const b = bars[i - 12 + bars.length], bh = Math.max(6, (foot - by) * (b ? b[0] : .06)); box(x + i * bw + 1.5, foot - bh, bw - 3, bh, 4, b ? (b[1] === 'perfect' ? '#ff6f5c' : b[1] === 'good' ? SUN : '#a9bbdc') : '#c3def3'); }
  box(x, foot + 8, mid, 11, 6, '#fff'); if (ui.q > .04) box(x, foot + 8, mid * ui.q, 11, 6, TRACK);
  text('막대 키를 똑같이 맞춰요!', x + mid / 2, y + h - 9, 14, INK, 'center', 0, mid);
}

/* ----- 그리기: 처음 화면과 시상식 ----- */
const nick = document.createElement('input');
interface Area { x: number; y: number; w: number; h: number }
function card(need: number): Area { // 가로 화면은 오른쪽, 세로 화면은 아래쪽
  const { W, H } = view, land = W > H, w = land ? Math.min(430, W * .52) : W - 28, h = Math.min(need, H - 12), x = land ? W - view.r - 14 - w : 14, y = land ? (H - h) / 2 : H - view.b - 14 - h;
  box(x, y, w, h, 28, PAPER, 6); return { x: x + 15, y: y + 13, w: w - 30, h: h - 26 };
}
async function full() { try { if (document.fullscreenElement) await document.exitFullscreen(); else { await document.documentElement.requestFullscreen(); await (screen.orientation as unknown as { lock(o: string): Promise<void> }).lock('landscape'); } } catch { /* 가로 고정이 안 되는 기기 */ } }
function drawResult() {
  if (R.live) { // 늦게 들어오는 친구까지 순위에 바로 보여 준다
    const late = R.live.race.tracks.length > 1 ? R.live.track + 1 + '조 ' : ''; R.board = board(); R.place = R.live.watch ? 0 : R.board.findIndex(x => x.me) + 1;
    R.title = R.live.watch ? late + '경기 결과' : late + R.place + '등, ' + sec(R.board[R.place - 1].t);
  }
  const { W, H } = view, land = W > H; cam = 20; backdrop();
  const rows = R.board.length, need = 26 + 34 + R.notes.length * 20 + 8 + rows * 27 + 10 + 56, cardW = land ? Math.min(430, W * .52) : 0;
  const cx = land ? (W - cardW - 14) / 2 : W / 2, base = land ? H * .93 : H - need - view.b - 34, u = land ? Math.min(cx * .5, H * .24) : Math.min(W * .2, base * .3), ph = calm ? 1 : clock * 5;
  ([[1, -1, .55, '#e4ebf7'], [0, 0, .9, SUN], [2, 1, .35, '#ffb887']] as [number, number, number, string][]).forEach(([n, k, h, col]) => {
    const x = cx + k * u * 1.12, y = base - h * u, r = R.board[n]; drum(x, base, u * .55, h * u, col);
    text(String(n + 1), x, y + h * u * .5 + u * .08, u * (h < .5 ? .24 : .32), n === 1 ? '#7d90b8' : '#fff', 'center'); if (!isFinite(r.t)) return; athlete(r.look, x, y, u * 1.35, 'cheer', ph + n, 'joy'); const f = Math.max(13, u * .19), w = Math.min(u * 1.08, width(r.name, f) + f * 1.3); box(x - w / 2, y - u * 1.72 - f * .8, w, f * 1.6, f, r.me ? SUN : '#fff', 2); text(r.name, x, y - u * 1.72 + 1, f, INK, 'center', 0, w - f * .8);
  });
  if (R.place > 3) athlete(myLook(), Math.max(u * .32, cx - u * 1.85), base + u * .06, u, 'cheer', ph * .8, 'joy');
  const a = card(need), lh = Math.min(27, (a.h - 34 - R.notes.length * 20 - 74) / rows); let y = a.y;
  text(R.title, a.x, y + 15, 28, '#ff5a4c', 'left', 0, a.w); y += 34; for (const n of R.notes) { text(n, a.x, y + 9, 16, INK, 'left', 0, a.w); y += 20; } y += 8;
  R.board.forEach((r, i) => { if (r.me) box(a.x, y, a.w, lh, 10, '#ffe08a'); const m = y + lh / 2 + 1, f = Math.min(18, lh * .72); const c = INK; text(String(i + 1), a.x + 10, m, f, c); text(r.name, a.x + 38, m, f, c); if (r.npc) text('컴퓨터', a.x + 44 + width(r.name, f), m, 13, '#7d90b8'); text(R.live && !isFinite(r.t) && R.t < RULE.limit ? '달리는 중' : sec(r.t), a.x + a.w - 10, m, f, c, 'right'); y += lh; });
  // 달리던 손가락이 버튼을 잘못 누르지 않게 잠깐 잠근다
  const off = clock - R.at < .8, by = a.y + a.h - 56, w1 = (a.w - 8) * .36;
  if (R.live) {
    const free = net.free, host = net.host; button('대기실', a.x, by, w1, 56, () => home.go('lobby'), { off, px: 18 });
    button(!host ? '곧 또 달려요!' : free ? '한 판 더!' : '친구들 기다리는 중', a.x + w1 + 8, by, a.w - w1 - 8, 56, start, { off: off || !host || !free, fill: TRACK, col: '#fff', px: host && free ? 25 : 19, big: true }); return;
  }
  button('처음으로', a.x, by, w1, 56, menu, { off, px: 18 });
  button(R.next !== save.stage ? STAGES[R.next].name + '으로!' : '한 판 더!', a.x + w1 + 8, by, a.w - w1 - 8, 56, () => { unlock(save.sound); save.stage = R.next; store(); newRace(); }, { off, fill: TRACK, col: '#fff', px: 25, big: true });
}
/* ----- 처음 화면들 사이 오가기 ----- */
let wipe = -9; // 화면이 바뀔 때 색 띠가 휙 지나간다
const social = () => mode === 'friends' || mode === 'join' || mode === 'lobby' || net.inside;
const hall = () => { if (mode === 'race' || mode === 'result' || mode === 'event') return; roar(0); claps(0); music(social() ? 'lobby' : 'title'); };
const wake = () => { unlock(save.sound); hall(); };
let after: Screen = 'title', next: Screen = 'title'; // after: 꾸미기를 마치면 돌아갈 곳, next: 누구인지 고른 뒤에 갈 곳
const FUN = ['번개토끼', '씩씩한곰', '날쌘여우', '웃는고래', '용감한콩', '쌩쌩거북', '통통감자', '반짝별', '와다닭', '빠른만두'];
const home: Home = {
  clock: 0, crowd: [], full: document.fullscreenEnabled ? () => void full() : null, friends: () => home.go('friends'),
  sports: SPORTS, get room() { return net.inside; }, get sport() { return sportOf(net.inside ? net.game : save.sport); }, choose(id) { if (net.inside) net.setGame(id); else { save.sport = id; store(); } },
  practice: k => { unlock(save.sound); practice(k); },
  sound() { save.sound = !save.sound; store(); unlock(save.sound); setOn(save.sound); },
  get mode() { return mode; }, then() { const to = next; next = 'title'; return to; },
  /** 첫 화면에서 학생을 골랐다 */ enter() { begins(); },
  start() { const to = home.then(); home.go(to); if (to === 'join') goInvited(home); },
  done() {
    if (save.nick !== klass.kid?.name && klass.taken(save.nick)) { sfx.bad(); notice(home, '이미 있는 별명이에요. 다른 별명을 지어 볼까요?'); return; }
    nick.blur(); klass.dress(); home.go(after);
  },
  go(to) {
    if (TEACHER) { if (to !== 'admin' && !klass.on || to === 'code' || to === 'front') to = 'door'; } else if (to === 'door' || to === 'teacher' || to === 'admin') to = 'title'; // 선생님 화면은 선생님 주소에만 있다
    if (!klass.on && to !== 'door' && to !== 'code' && to !== 'front' && to !== 'admin') { if (to === 'join') next = to; to = 'code'; } // 반에 들어온 기기에서만 게임이 열린다
    if (klass.ask && !net.inside && (to === 'sports' || to === 'pick' || to === 'friends' || to === 'join' || to === 'locker')) { next = to; to = 'who'; } // 기록이 아이에게 붙도록 누구인지부터 고른다
    if (mode === 'locker' && !klass.making && save.nick !== klass.kid?.name && klass.taken(save.nick)) { save.nick = klass.kid?.name ?? '손님'; store(); }
    // 친구를 만나기 전에 별명부터 짓는다
    if (mode === 'locker' && to !== 'door') { if (after !== 'title' && !save.nick) { save.nick = nick.value = FUN[Math.random() * FUN.length | 0]; store(); } if (net.inside) net.profile(profile()); }
    if (to === 'locker') { after = net.inside ? 'lobby' : 'title'; nick.value = save.nick; } else if ((to === 'friends' || to === 'join') && !save.nick) { after = to; to = 'locker'; }
    wipe = clock; if (to === 'race') play(); else { mode = to; E = null; nick.hidden = true; parts = []; ui.big = ''; hall(); layout(); } }
};
function menu() { home.go('title'); wake(); }
function drawWipe() {
  const p = (clock - wipe) / .4; if (p >= 1 || calm) return; const { W, H } = view, s = H * .5, x = (W + s * 2.6) * p * p - s * 1.3;
  for (const [o, col] of [[0, '#fff'], [s * .3, SUN], [s * .55, TRACK]] as [number, string][]) { g.fillStyle = col; g.beginPath(); g.moveTo(x + o + s * .4, 0); g.lineTo(W + s * 3, 0); g.lineTo(W + s * 3, H); g.lineTo(x + o, H); g.fill(); }
}

let slow = 0, seen = 0, warm = 0;
function watch(gap: number) { // 처음 화면들에서 초당 30장을 못 그리면 화질을 한 단계 낮춘다
  if (mode === 'race' && R.phase === 'run' && gap < .4) { fx.slow += (gap - fx.slow) * .05; if (fx.slow > 1 / 32) fx.lite = true; } // 달리는 중에 버벅이면 반짝임을 줄인다
  if (mode === 'race' || mode === 'event' || gap > .4 || ++warm < 90) { slow = seen = 0; return; }
  slow += gap; if (++seen < 24) return; if (slow / seen > 1 / 30 && quality.q > .5) { quality.q -= .25; layout(); } slow = seen = 0;
}
function frame(now: number) {
  watch((now - prev) / 1000);
  const dt = clamp((now - prev) / 1000, 0, .1); prev = now; if (halt === null) update(dt); else { clock += dt; if (halt !== 'ask' && (halt -= dt) <= 0) halt = null; }
  g.setTransform(view.D, 0, 0, view.D, 0, 0); clearSpots();
  home.clock = clock; home.crowd = tile;
  const frozen = halt !== null && live() && still?.width === cv.width && still.height === cv.height; if (halt === null) still = null;
  if (frozen) { g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(still!, 0, 0); g.setTransform(view.D, 0, 0, view.D, 0, 0); } else if (mode === 'title') drawTitle(home); else if (mode === 'sports') drawSports(home); else if (mode === 'event') E!.draw({ SH, PAD, crowd: tile }); else if (mode === 'pick') drawPick(home); else if (mode === 'moves' || mode === 'drill') drawMoves(home); else if (mode === 'friends') drawFriends(home); else if (mode === 'join') drawJoin(home); else if (mode === 'lobby') drawLobby(home); else if (mode === 'race') drawRace(); else if (mode === 'result') drawResult(); else if (mode === 'code') drawCode(home); else if (mode === 'who') drawWho(home); else if (mode === 'best') drawBest(home); else if (mode === 'door') drawDoor(home); else if (mode === 'teacher') drawTeacher(home); else if (mode === 'front') drawFront(home); else if (mode === 'admin') drawAdmin(home);
  else { const s = drawLocker(home); nick.hidden = !s.h || blocked(); Object.assign(nick.style, { left: s.x * view.Z + 'px', top: s.y * view.Z + 'px', width: s.w + 'px', transform: `scale(${view.Z})`, transformOrigin: '0 0' }); }
  if (!frozen) for (const p of parts) if (p.kind === 'paper') { g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.fillStyle = p.c; g.fillRect(-6, -4, 12, 8); g.restore(); }
  drawStop();
  drawWipe(); if (mode !== 'race' && mode !== 'event' && mode !== 'result') veil(home); sweep(); requestAnimationFrame(frame);
}

/* ----- 시작 ----- */
mount();
Object.assign(nick.style, { position: 'absolute', height: '46px', boxSizing: 'border-box', border: '0', outline: 'none', borderRadius: '23px', padding: '0 18px', textAlign: 'center', background: '#eaf3fd', color: INK, font: '21px ' + FONT, userSelect: 'text', webkitUserSelect: 'text', touchAction: 'manipulation' });
nick.maxLength = 6; nick.autocomplete = 'off'; nick.placeholder = '별명을 지어 줘! (진짜 이름 말고)'; nick.setAttribute('aria-label', '별명'); nick.value = save.nick;
nick.oninput = () => { save.nick = nick.value.trim().slice(0, 6); store(); };
document.body.append(nick); fields();
let wide = 0; // 폰에서 글자판이 올라올 때는 화면을 다시 짜지 않는다
addEventListener('resize', () => { if (typing() && innerWidth === wide) return; wide = innerWidth; layout(); });
nick.onblur = () => layout();
document.addEventListener('visibilitychange', () => { pause(document.hidden); if (document.hidden) letGo(); });
nick.hidden = true; layout(); wide = innerWidth;
net.onRace = called;
/* 처음 여는 아이는 별명과 캐릭터부터 만든다. 다음부터는 바로 첫 화면이 나온다 */
/* 반이 없어졌거나 번호가 바뀌면, 하던 경기는 마치고 반 번호 화면으로 간다 */
klass.onGone = () => { notice(home, '반 번호가 바뀌었어요. 새 QR을 찍어 주세요'); if (mode !== 'race' && mode !== 'event' && mode !== 'result' && mode !== 'door' && mode !== 'front' && mode !== 'admin') { net.leave(); home.go('code'); } };
const reopen = () => { if (klass.on) klass.open().catch(e => { if (e?.kind === 'empty') { klass.quit(); klass.onGone(); } }); };
const leaving = moved(), room = invited(), link = classLink(), ticket = location.hash.includes('=') ? ticketIn(location.hash) : null, begins = () => { if (link && !TEACHER && klass.on && !klass.been && klass.board.gate?.m !== 'shut' && !klass.outed && klass.ask) klass.blank(); if (klass.ask) { next = room ? 'join' : 'title'; home.go('who'); } else home.go(room ? 'join' : 'title'); };
if (leaving) mode = 'who';
else if (TEACHER && !link?.key && !ticket) teacherDoor(home);
else if (link) { if (link.key || !room) try { history.replaceState(null, '', location.pathname + location.search); } catch { /* 주소를 못 바꾸는 곳 */ } mode = 'who'; if (!link.key) try { sessionStorage.setItem('wadada.role', 'kid'); } catch { /* 저장 없이 계속 */ } joinClass(home, link.code, link.key, begins, begins); } // 선생님 링크는 주소 칸에 남기지 않는다
else if (ticket) { try { history.replaceState(null, '', location.pathname + location.search); } catch { /* 주소를 못 바꾸는 곳 */ } teacherDoor(home, ticket); }
else { reopen(); let kid = false; try { kid = sessionStorage.getItem('wadada.role') === 'kid'; } catch { /* 늘 고르는 화면부터 */ } if (!room && !(kid && klass.on)) home.go('front'); else if (room || !save.nick || klass.ask) begins(); }
addEventListener('hashchange', () => { if (/^#(teacher|admin)/i.test(location.hash) || classLink() || location.hash.includes('=') && ticketIn(location.hash)) location.reload(); }); // 게임을 켜 둔 채 주소만 고친 선생님
addEventListener('online', () => { if (klass.on && !klass.live) reopen(); });
/* 선생님이 내보냈거나 명단에서 뺀 아이는 경기 중이어도, 친구 방에 있어도 바로 나온다 */
setInterval(() => { if (TEACHER || !klass.on || !klass.live || !klass.chosen || (klass.kid && klass.stand !== 'bar') || mode === 'who' || mode === 'title' || mode === 'best' || mode === 'front') return; const gone = !klass.kid; net.leave(); if (gone) klass.letGo(); home.go('who'); if (gone) notice(home, '선생님이 명단에서 뺐어요'); }, 500);
setInterval(() => { if (!rested() || net.inside || mode === 'race' || mode === 'event' || mode === 'result' || mode === 'drill') return; klass.letGo(); if (mode !== 'title' && mode !== 'teacher' && mode !== 'door' && mode !== 'who' && mode !== 'code' && mode !== 'front' && mode !== 'admin') home.go('title'); }, 5000); // 놓고 간 패드로 다른 아이가 그 별명을 쓰지 않게
requestAnimationFrame(t => { prev = t; frame(t); });
/* ----- 새 판이 올라오면 첫 화면에서 스스로 새로 고침한다. 같은 판으로는 한 번만 한다 ----- */
let looked = 0; async function fresh() {
  if (!location.protocol.startsWith('http') || mode !== 'title' && mode !== 'front' || typing() || net.inside || document.hidden || performance.now() - looked < 45000) return; looked = performance.now();
  try { const at = (await fetch(location.pathname, { method: 'HEAD', cache: 'no-store' })).headers.get('last-modified'); if (!at || Date.parse(at) - Date.parse(document.lastModified) < 2000 || sessionStorage.getItem('wadada.fresh') === at || mode !== 'title' && mode !== 'front' || typing()) return; sessionStorage.setItem('wadada.fresh', at); location.reload(); } catch { /* 인터넷이 없으면 다음에 */ }
}
setInterval(fresh, 5000);
