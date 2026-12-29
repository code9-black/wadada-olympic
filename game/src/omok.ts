/* 1대1 오목 화면. 판에서 둘 곳을 고르고(끌면 돋보기가 따라온다) '놓기!'로 확정한다 */
import { clamp } from './rules.ts';
import { CELLS, LEVELS, MINDS, N, NPC_PART, PASS, PLAYERS, Pile, RIVALS, Table, at, call, partOf, think, type Seat } from './omok-rules.ts';
import { Brain, SKILLS } from './omok-brain.ts';
import { FOUL_WORDS, RULE_LINES, RULE_NAMES, fouls, type Foul } from './omok-renju.ts';
import { board, cellOf, spot, stone } from './omok-board.ts';
import { OmokLink, TURN } from './omok-link.ts';
import { INK, type Face, type Look, type Pose } from './athlete.ts';
import { myLook, rec, save, store } from './save.ts';
import { klass } from './class.ts';
import { omokMark } from './class-rules.ts';
import { claps, roar, sfx } from './sound.ts';
import { g, view, text, width, box, path, athlete, button, tap, SUN, TRACK } from './screen.ts';
import { roomSky, round } from './home.ts';
import { Drops, buzz, calm, scoreOrder, type Game, type Sport } from './play.ts';
import { net } from './net.ts';
import { Party } from './party.ts';

const { min, max, ceil, floor, sin, PI } = Math, SOFT = '#7d90b8', CORAL = '#ff5a4c', LINES = N - 1;
interface Person { name: string; look: Look; line: string }
interface Rect { x: number; y: number; w: number; h: number }
const nth = (s: string) => { const c = s.charCodeAt(s.length - 1); return c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 > 0; }; // 받침이 있는지

/** 놓인 돌들. drop은 방금 놓인 돌이 떨어지는 정도(0 공중, 1 판 위) */
function stones(t: Table, x: number, y: number, S: number, o: { fresh?: number; drop?: number; glow?: number; clock?: number } = {}) {
  const u = cellOf(S), r = u * .475, X = (c: number) => spot(x, S, c % N), Y = (c: number) => spot(y, S, floor(c / N)), last = t.last, up = o.fresh ?? -1;
  for (let c = 0; c < CELLS; c++) if (t.board[c] && c !== up) { const k = o.glow === undefined ? -1 : t.line.indexOf(c), hop = k >= 0 && !calm ? max(0, sin((o.clock ?? 0) * 6 - k * .7)) * .3 : 0; if (!hop) stone(t.board[c] === 2, X(c), Y(c), r); }
  if (o.glow !== undefined) t.line.forEach((c, k) => { const q = clamp((o.glow! - k * .13) / .2, 0, 1), hop = calm ? 0 : max(0, sin((o.clock ?? 0) * 6 - k * .7)) * .3; if (hop) stone(t.board[c] === 2, X(c), Y(c), r, hop); if (!q) return; g.lineWidth = u * .13; g.strokeStyle = SUN; g.globalAlpha = q; g.beginPath(); g.arc(X(c), Y(c) - hop * r * .9, r * (1.12 + (1 - q) * .8), 0, 7); g.stroke(); g.globalAlpha = 1; });
  if (up >= 0) stone(t.board[up] === 2, X(up), Y(up), r, 1 - (o.drop ?? 1));
  if (last >= 0 && o.glow === undefined && (o.drop ?? 1) >= 1) { g.fillStyle = CORAL; g.beginPath(); g.arc(X(last), Y(last), max(2.2, u * .13), 0, 7); g.fill(); }
}

/** 검은 돌이 못 두는 자리에 작은 가위표 */
function crosses(no: Map<number, Foul>, x: number, y: number, S: number) { const u = cellOf(S), r = u * .23; g.lineCap = 'round'; for (const [w, col] of [[.2, '#fff'], [.11, CORAL]] as [number, string][]) { g.lineWidth = max(col === CORAL ? 1.6 : 3, u * w); g.strokeStyle = col; g.beginPath(); for (const c of no.keys()) { const a = spot(x, S, c % N), b = spot(y, S, floor(c / N)); g.moveTo(a - r, b - r); g.lineTo(a + r, b + r); g.moveTo(a + r, b - r); g.lineTo(a - r, b + r); } g.stroke(); } }

function omok(leave: () => void, again: () => void, party?: Party): Game {
  const link = party ? new OmokLink(party) : null, pal = party && link!.foe ? party.seats[1 - party.me] : null, R = rec('omok'), st = party?.st ?? R.stage, ids = RIVALS[st], who = ids[Math.random() * ids.length | 0], rival = PLAYERS.find(p => p.id === who)!;
  const t = link?.table ?? new Table(), seat: Seat = link?.seat ?? (st >= 2 ? 1 : 0), other = (1 - seat) as Seat, people: [Person, Person] = [{ name: save.nick || '나', look: myLook(), line: '' }, pal ? { name: pal.name, look: pal.look, line: '누가 이길까?' } : rival], drops = new Drops();
  const renju = (party ? party.race.rule : R.rule) === 1; let no = new Map<number, Foul>(), read = -1; const foul = (c: number): Foul => seat === 0 ? no.get(c) ?? '' : ''; // 금수는 검은 돌 쪽 기기가 막는다
  let clock = 0, begun = 0, seen = 0, ghost = -1, pickAt = 0, drag: { x: number; y: number; same: boolean; moved: boolean; touch: boolean } | null = null, turnT = 0, beat = 0, foeAt = 0, fresh = -1, dropAt = -9, shake = 0, asking = false, tip = '', tipAt = -9, overAt = -1, timeUp = false, res: { title: string; notes: string[] } | null = null, look: Game | null = null, resumed = !!party?.back, brain: Brain | null = null;
  const says: [string, string] = ['', ''], sayAt: [number, number] = [-9, -9]; sfx.ready(); roar(0); claps(0);
  const over = () => t.over || timeUp, started = () => party ? party.t >= 0 : clock > 1.9, mine = () => started() && !over() && t.turn === seat && !(link && link.offline), note = (s: string) => { tip = s; tipAt = clock; };
  const speak = (i: 0 | 1, s: string) => { says[i] = s; sayAt[i] = clock; };

  /* ----- 배치 ----- */
  let land = true, S = 300, bx = 0, by = 0, cards: [Rect, Rect] = [{ x: 0, y: 0, w: 0, h: 0 }, { x: 0, y: 0, w: 0, h: 0 }], ctl: Rect = cards[0];
  function place() {
    const { W, H, l, r, t: top, b } = view; land = W > H;
    if (land) { S = min(H - top - b - 20, W - l - r - 2 * 164 - 40); const side = min(250, (W - l - r - S - 40) / 2), all = S + side * 2 + 20, x0 = l + (W - l - r - all) / 2, hh = H - top - b - 16, y0 = top + 8; bx = x0 + side + 10; by = top + (H - top - b - S) / 2 - 3; const ch = min((hh - 10) / 2, 250), oy = y0 + (hh - ch * 2 - 10) / 2; cards = [{ x: x0, y: oy + ch + 10, w: side, h: ch }, { x: x0, y: oy, w: side, h: ch }]; const th = min(hh, 470); ctl = { x: bx + S + 10, y: y0 + (hh - th) / 2, w: side, h: th }; }
    else { const ch = clamp(H * .13, 78, 120), low = 156; S = min(W - l - r - 10, H - top - b - ch - low - 34); const used = ch + S + low + 26, y0 = top + 8 + max(0, (H - top - b - used - 8) / 2), cw = (W - 28) / 2; cards = [{ x: 10, y: y0, w: cw, h: ch }, { x: 18 + cw, y: y0, w: cw, h: ch }]; bx = (W - S) / 2; by = y0 + ch + 9; ctl = { x: 10, y: by + S + 14, w: W - 20, h: low }; }
  }
  const px = (c: number) => spot(bx, S, c % N), py = (c: number) => spot(by, S, floor(c / N));

  /* ----- 고르고 놓기 ----- */
  /** 손가락에서 가장 가까운 빈 자리. 지금 고른 자리에서 조금만 벗어난 것은 떨림으로 본다 */
  function nearest(x: number, y: number): number {
    const u = cellOf(S), fx = (x - spot(bx, S, 0)) / u, fy = (y - spot(by, S, 0)) / u; if (ghost >= 0 && drag && Math.hypot(fx - ghost % N, fy - floor(ghost / N)) < .64) return ghost;
    let best = -1, near = .95; for (let v = max(0, floor(fy) - 1); v <= min(LINES, floor(fy) + 2); v++) for (let h = max(0, floor(fx) - 1); h <= min(LINES, floor(fx) + 2); h++) { const c = at(h, v), d = Math.hypot(fx - h, fy - v); if (!t.board[c] && d < near) { near = d; best = c; } } return best;
  }
  function choose(c: number) { if (c === ghost) return; ghost = c; pickAt = clock; if (c >= 0) sfx.tick(false); const f = c >= 0 && foul(c); if (f) { note(FOUL_WORDS[f]); sfx.bad(); } else if (tip.includes('|')) tipAt = -9; }
  function put() { if (!mine() || ghost < 0 || t.board[ghost] || foul(ghost)) return; const c = ghost; ghost = -1; add(seat, c); }
  function add(s: Seat, code: number) { if (link) link.add(s, code); else { t.logs[s].push(code); t.run(); } hear(); }
  function point(kind: 'down' | 'move' | 'up' | 'cancel', x: number, y: number, touch: boolean): boolean {
    if (look) return look.point?.(kind, x, y, touch) ?? false; if (kind === 'down') {
      const m = cellOf(S) * .4; if (asking || over() || !started() || x < bx - m || y < by - m || x > bx + S + m || y > by + S + m) return false; const c = nearest(x, y); drag = { x, y, same: c >= 0 && c === ghost && clock - pickAt > .35, moved: false, touch }; choose(c); return true;
    }
    if (!drag) return false; if (kind === 'cancel') { drag = null; return true; } if (kind === 'move') { if (Math.hypot(x - drag.x, y - drag.y) > cellOf(S) * .5) drag.moved = true; drag.x = x; drag.y = y; if (!over()) choose(nearest(x, y)); return true; }
    const quick = drag.same && !drag.moved && cellOf(S) * view.Z >= 30; drag = null; if (over()) ghost = -1; else if (quick) put(); return true; // 칸이 넉넉한 화면에서는 고른 자리를 한 번 더 눌러도 놓인다
  }
  function key(code: string): boolean {
    if (look) return look.key?.(code) ?? false; if (over()) return false; if (asking) { if (code === 'Escape') asking = false; return code === 'Escape'; } if (code === 'Escape') { asking = true; return true; } if (!started()) return true;
    const d = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, [number, number]>)[code]; if (code === 'Enter' || code === 'Space') { put(); return true; } if (!d) return false;
    let c = ghost >= 0 ? ghost : t.last >= 0 ? t.last : at(9, 9), x = c % N, y = floor(c / N); if (ghost < 0 && t.last < 0) { choose(c); return true; } for (let k = 0; k < N; k++) { x += d[0]; y += d[1]; if (x < 0 || y < 0 || x >= N || y >= N) return true; c = at(x, y); if (!t.board[c]) { choose(c); return true; } } return true;
  }

  /* ----- 진행 ----- */
  /** 새로 놓인 수를 보고 소리와 효과를 낸다. 돌아와서 판을 되살릴 때는 조용히 */
  function hear() {
    if (renju && read !== t.moves.length) { read = t.moves.length; no = t.over ? new Map() : fouls(t.board); if (ghost >= 0 && foul(ghost)) ghost = -1; }
    const n = t.moves.length - seen; if (n > 0) {
      const c = t.moves[t.moves.length - 1], s = (t.over && t.why === 'five' ? t.won : 1 - t.turn) as Seat, i = s === seat ? 0 : 1; seen = t.moves.length; turnT = 0; foeAt = clock + .7 + Math.random() * .8; if (ghost >= 0 && t.board[ghost]) ghost = -1;
      if (c < 0) { note(i ? '시간이 지나 내 차례가 됐어요' : '시간이 지나 차례가 넘어갔어요'); if (!i) ghost = -1; sfx.bad(); }
      else if (n < 3 && !resumed) {
        fresh = c; dropAt = clock; const k = t.over ? 0 : call(t.board, c); if (k) { speak(i as 0 | 1, k === 4 ? '넷!' : '셋!'); if (i && st === 0 && !pal) note(k === 4 ? '넷이에요! 막아야 해요' : '셋이에요! 막아 볼까요?'); }
      }
    }
    resumed = false;
  }
  const landed = () => clock - dropAt >= .15; let hit = -9;
  function finish() {
    overAt = clock; drag = null; ghost = -1; asking = false; const won = timeUp ? null : t.won === null ? null : t.won === seat, n = t.stones(seat), notes: string[] = [], foe = people[1].name; roar(.2);
    if (won) { sfx.win(); drops.paper(view.H); claps(.8); } else sfx.done();
    notes.push(timeUp ? '시간이 다 됐어요.' : t.why === 'gone' ? won ? '친구가 오래 없어서 이겼어요.' : '연결이 끊겨 친구가 이겼어요.' : t.why === 'quit' ? won ? '친구가 그만뒀어요.' : '그만뒀어요.' : won === null ? '둘 다 정말 잘 뒀어요!' : won ? `${n}수 만에 다섯을 이었어요!` : `${foe}${nth(foe) ? '이' : '가'} 다섯을 이었어요.`);
    if (!party) {
      if (won) { const v = max(1, 100 - n), old = R.best.touch; if (!R.badges.includes(st)) { R.badges.push(st); notes.push(LEVELS[st].badge + ' 뱃지를 땄어요!'); } if (old !== null && v > old) notes.push('내 기록보다 빨리 이겼어요!'); if (old === null || v > old) R.best.touch = R.best.key = v; const word = klass.record('omok', omokMark(st, v)); if (word) notes.push(word); if (st < LEVELS.length - 1) R.stage = st + 1; store(); }
      else notes.push(['상대가 셋을 이으면 얼른 막아요.', '셋을 두 군데에서 함께 만들어 봐요.', '넷을 만들면 상대는 꼭 막아야 해요.', '상대의 열린 셋은 바로 막아요.', '막으면서 내 셋도 함께 만들어 봐요.'][st]);
    } else { notes.push(pal ? won === false ? '한 판 더 하면 이길 수 있어요!' : '짝은 판마다 새로 정해져요.' : '짝이 없어서 컴퓨터와 뒀어요.'); party.done(); }
    res = { title: won === null ? '비겼다!' : won ? '이겼다!' : '아깝다!', notes };
  }
  function bye() { if (link) link.quit(); leave(); }
  function update(dt: number) {
    if (look) { look.update(dt); return; } clock += dt; shake = max(0, shake - dt); drops.step(dt); if (link) link.update(dt); hear();
    if (fresh >= 0 && landed() && hit !== dropAt) { // 돌이 판에 닿는 순간
      hit = dropAt; const u = cellOf(S), white = t.board[fresh] === 2; sfx.stone(white); buzz(18); shake = .1; for (let k = 0; k < (calm ? 0 : 9); k++) { const a = k / 9 * PI * 2; drops.add({ x: px(fresh), y: py(fresh), vx: Math.cos(a) * u * (3 + Math.random() * 3), vy: sin(a) * u * (3 + Math.random() * 3), fall: u * 9, life: .36, s: max(1.5, u * .09), c: k % 2 ? '#fff3d6' : '#e0a458' }); }
    }
    if (over()) { if (overAt < 0) { if (landed()) finish(); } else if (clock - overAt > 5) { claps(0); roar(0); } return; }
    if (!started()) return; if (!begun) { begun = clock; sfx.push(false); foeAt = clock + .8; } if (party && party.t > party.limit - 4) { timeUp = true; return; }
    if (t.turn === other && !pal && !link?.offline && clock > foeAt) { if (st < MINDS.length) { add(other, think(t.board, other + 1, MINDS[st], Math.random, renju)); return; } brain ??= new Brain(t.board, other + 1, SKILLS[st - MINDS.length], Math.random, renju); if (clock - foeAt > 2.4) brain.hurry(); const c = brain.run(9); if (c >= 0) { brain = null; add(other, c); } return; } // 센 상대는 화면을 그리는 사이사이에 조금씩 생각한다
    if (!link?.offline) turnT += dt; if (!pal) return; const left = TURN - turnT; if (t.turn === seat) { if (left < 8 && clock > beat && left > 0) { beat = clock + 1; sfx.heart(); } if (left <= 0) add(seat, ghost >= 0 && !drag && !t.board[ghost] && !foul(ghost) ? ghost : PASS); } // 자리를 골라 두었으면 그 자리에 놓는다
  }

  /* ----- 그리기 ----- */
  function card(i: 0 | 1) {
    const p = people[i], r = cards[i], s = i ? other : seat, turn = started() && !over() && t.turn === s, won = overAt >= 0 && !timeUp && t.won === s, col = i ? '#8f6bff' : TRACK, danger = !over() && clock - sayAt[1 - i] < 2.2; if (turn || won) box(r.x - 4, r.y - 4, r.w + 8, r.h + 8, 26, won ? SUN : col); box(r.x, r.y, r.w, r.h, 22, '#fff', turn ? 0 : 4);
    const pose: Pose = won || (over() && t.won === null) ? 'cheer' : 'stand', face: Face = won ? 'joy' : danger ? 'ouch' : turn || overAt >= 0 && t.won !== null ? 'go' : 'joy', f = clamp(land ? r.w * .1 : r.h * .19, 14, 21), sr = land ? clamp(r.h * .085, 9, 14) : clamp(r.h * .12, 9, 13), sky = i ? '#e2d9ff' : '#ffe3b0', bob = turn && !calm ? sin(clock * 4) * 2 : 0;
    const a: Rect = land ? { x: r.x + 7, y: r.y + 7, w: r.w - 14, h: r.h - 14 - f * 2 } : { x: r.x + 6, y: r.y + 6, w: r.h * .86, h: r.h - 12 }, hh = land ? a.h * .92 : a.h * 1.35; g.save(); path(a.x, a.y, a.w, a.h, 17); g.fillStyle = sky; g.fill(); g.clip(); athlete(p.look, a.x + a.w * .5, a.y + (land ? a.h * .97 : a.h * 1.42) + bob, hh, pose, clock * 8, face, land ? false : i === 1); g.restore();
    const left = pal && turn && !link!.waiting ? max(0, ceil(TURN - turnT)) : -1;
    if (land) { const y = r.y + r.h - f * 1.15; stone(s === 1, r.x + 14 + sr, y, sr); text(p.name, r.x + 22 + sr * 2, y + 1, f, INK, 'left', 0, r.w - 34 - sr * 2); if (left >= 0) clockAt(left, r.x + r.w - 26, r.y + 26, 17); }
    else { const x = a.x + a.w + 8, w = r.x + r.w - x - 8; text(p.name, x, r.y + r.h * .3, f, INK, 'left', 0, w); stone(s === 1, x + sr, r.y + r.h * .67, sr); if (left >= 0) clockAt(left, x + w - 15, r.y + r.h * .67, 15); else if (turn) text('차례', x + w, r.y + r.h * .67, f * .85, col, 'right'); }
    if (clock - sayAt[i] < 2.2 && !over()) { const q = clamp((clock - sayAt[i]) / .15, 0, 1), k = calm ? 1 : .6 + q * .4 + sin(q * PI) * .2, bpx = f * 1.35 * k, w = width(says[i], bpx) + bpx, x = land ? r.x + r.w * .27 : a.x + a.w * .92, y = land ? r.y + 30 : r.y + 14; box(x - w / 2, y - bpx * .8, w, bpx * 1.6, bpx, says[i] === '넷!' ? CORAL : '#ff9a3d', 3); text(says[i], x, y + 1, bpx, '#fff', 'center'); }
  }
  function clockAt(n: number, x: number, y: number, r: number) { const hot = n <= 8; g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = hot ? CORAL : '#eaf3fd'; g.fill(); g.lineWidth = 3; g.strokeStyle = hot ? '#fff' : SOFT; g.beginPath(); g.arc(x, y, r - 1.5, -PI / 2, -PI / 2 + PI * 2 * clamp(1 - turnT / TURN, 0, 1)); g.stroke(); text(String(n), x, y + 1, r, hot ? '#fff' : INK, 'center'); }
  const words = (): string => { if (!started()) return '곧 시작해요!'; if (link?.waiting) return link.waiting; if (clock - tipAt < 2.6) return tip; if (t.turn !== seat) { const n = people[1].name; return `${n}${nth(n) ? '이' : '가'} 생각하는 중`; } return ghost >= 0 ? '여기 맞나요? 놓기!' : t.moves.length < 2 ? '둘 곳을 콕 눌러요' : '내 차례예요!'; };
  function controls() {
    const { x, y, w, h } = ctl, ready = mine() && ghost >= 0 && !foul(ghost), pulse = ready && !calm ? sin(clock * 7) * 2 : 0;
    if (res && clock - overAt > (t.line.length ? 1.6 : .5)) {
      const n = party?.next, off = clock - overAt < 2.1, next: [string, (() => void) | null, boolean] = !party ? [res.title === '이겼다!' && st < LEVELS.length - 1 ? LEVELS[st + 1].name + '로!' : '한 판 더!', again, true] : n!.go || net.free ? [n!.label, n!.go, true] : ['구경하기!', () => { look = omokWatch(new Party(party.race, 0, true), () => { look = null; }); }, false];
      const quit = party ? '대기실' : '단계 고르기', fill = { fill: next[2] ? TRACK : '#4a86ff', col: '#fff', big: true, off: off || !next[1], px: next[1] ? 25 : 18 }; box(x, y, w, h, 24, '#fff', 5);
      if (land) { const lh = 23; text(res.title, x + w / 2, y + 34, 34, CORAL, 'center', 0, w - 20); res.notes.forEach((s, i) => text(s, x + w / 2, y + 68 + i * lh, 16, INK, 'center', 0, w - 18)); text(party ? '' : LEVELS[st].name + ' ' + LEVELS[st].word, x + w / 2, y + h - 142, 16, SOFT, 'center'); button(next[0], x + 9, y + h - 127, w - 18, 62, () => next[1]?.(), fill); button(quit, x + 9, y + h - 57, w - 18, 48, leave, { off, px: 18 }); }
      else { text(res.title, x + 16, y + 26, 30, CORAL); const tw = width(res.title, 30); res.notes.slice(0, 3).forEach((s, i, l) => text(s, x + tw + 34, y + 18 + i * 22 + (3 - l.length) * 9, 16, INK, 'left', 0, w - tw - 46)); const q = w * .34; button(quit, x + 9, y + h - 71, q, 62, leave, { off, px: 18 }); button(next[0], x + q + 17, y + h - 71, w - q - 26, 62, () => next[1]?.(), fill); } return;
    }
    if (over()) return; const s = words(), hot = link?.waiting || clock - tipAt < 2.6; const quit = () => { asking = true; };
    if (land) { button('그만하기', x, y, w, 42, quit, { fill: '#fff', px: 17 }); const mh = 62; box(x, y + 58, w, mh, 20, hot ? '#fff0b8' : '#fff', 4); { const [a, b] = s.split('|'); if (b) { text(a, x + w / 2, y + 58 + mh * .33, 20, CORAL, 'center', 0, w - 18); text(b, x + w / 2, y + 58 + mh * .72, 16, INK, 'center', 0, w - 18); } else text(s, x + w / 2, y + 58 + mh / 2 + 1, 20, INK, 'center', 0, w - 18); } const bh = clamp(h * .3, 86, 120); if (h - 130 - bh > 60) { const r = 24, cy = y + 128 + (h - 130 - bh) / 2 - 8; text('다섯을 먼저 이으면 승리!', x + w / 2, cy - r - 12, 15, '#fff', 'center', 4, w); if (renju && h > 380) { text('렌주룰: 검은 돌은', x + w / 2, cy + r + 10, 15, '#fff', 'center', 4, w); text('× 자리에 못 둬요', x + w / 2, cy + r + 30, 15, '#fff', 'center', 4, w); } for (let k = 0; k < 5; k++) stone(seat === 1, x + w / 2 + (k - 2) * min(27, w / 6), cy + (calm ? 0 : -max(0, sin(clock * 3 - k * .5)) * 5), min(12, w / 14)); } button('놓기!', x - pulse, y + h - bh - 4 - pulse, w + pulse * 2, bh + pulse * 2, put, { fill: TRACK, col: '#fff', px: 36, off: !ready, big: true }); }
    else { box(x, y, w, 46, 22, hot ? '#fff0b8' : '#fff', 4); text(s.replace('|', ' '), W2(), y + 24, 21, INK, 'center', 0, w - 24); button('그만하기', x, y + 62, w * .27, 76, quit, { fill: '#fff', px: 17 }); button('놓기!', x + w * .27 + 10 - pulse, y + 62 - pulse, w * .73 - 10 + pulse * 2, 76 + pulse * 2, put, { fill: TRACK, col: '#fff', px: 34, off: !ready, big: true }); }
  }
  const W2 = () => view.W / 2;
  /** 고른 자리: 가로세로 줄이 빛나고 비치는 돌이 놓인다 */
  function aim() { if (ghost < 0 || over()) return; const u = cellOf(S), x = px(ghost), y = py(ghost), w = max(2, u * .12); g.globalAlpha = .55; g.fillStyle = CORAL; g.fillRect(spot(bx, S, 0), y - w / 2, u * LINES, w); g.fillRect(x - w / 2, spot(by, S, 0), w, u * LINES); g.globalAlpha = 1; if (foul(ghost)) crosses(new Map([[ghost, '33']]), bx, by, S); else stone(seat === 1, x, y, u * .475, 0, .66); g.strokeStyle = CORAL; g.lineWidth = max(2, u * .11); g.beginPath(); g.arc(x, y, u * (.62 + (calm ? 0 : .06 * sin(clock * 8))), 0, 7); g.stroke(); }
  function loupe() { // 칸이 작은 화면에서는 손가락에 가린 자리를 크게 보여 준다
    if (!drag || cellOf(S) * view.Z > 36) return; const { W, H, t: top } = view, u = cellOf(S), r = clamp(min(W, H) * .17, 58, 84), k = clamp(40 / u, 1.7, 2.6), fx = ghost >= 0 ? px(ghost) : clamp(drag.x, bx, bx + S), fy = ghost >= 0 ? py(ghost) : clamp(drag.y, by, by + S);
    let cx = clamp(drag.x, r + 8, W - r - 8), cy = drag.y - r - 46; if (cy < top + r + 6) { cy = clamp(drag.y - 20, top + r + 6, H - r - 6); cx = drag.x > W / 2 ? drag.x - r - 60 : drag.x + r + 60; } g.save(); g.shadowColor = 'rgba(40,30,20,.4)'; g.shadowBlur = 16; g.fillStyle = '#fff'; g.beginPath(); g.arc(cx, cy, r + 6, 0, 7); g.fill(); g.shadowBlur = 0; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.clip(); g.fillStyle = '#9fdcff'; g.fillRect(cx - r, cy - r, r * 2, r * 2); g.translate(cx, cy); g.scale(k, k); g.translate(-fx, -fy); board(bx, by, S); stones(t, bx, by, S); crosses(no, bx, by, S); aim(); g.restore();
  }
  function opening() {
    const left = party ? -party.t : 1.9 - clock; if (left <= 0) return; const w = min(S * .92, 430), h = min(S * .72, w * .66), x = bx + (S - w) / 2, y = by + (S - h) / 2, q = clamp(left / .2, 0, 1); g.globalAlpha = q; box(x, y, w, h, 28, '#fff', 6); const kh = h * .5;
    [0, 1].forEach(i => { const p = people[i], cx = x + w * (i ? .77 : .23); box(cx - w * .19, y + h * .07, w * .38, h * .52, 18, i ? '#e2d9ff' : '#ffe3b0'); athlete(p.look, cx, y + h * .57, kh * .93, 'cheer', clock * 5 + i * 2, 'joy', !!i); text(p.name, cx, y + h * .67, clamp(h * .085, 14, 22), INK, 'center', 0, w * .36); }); g.fillStyle = TRACK; g.beginPath(); g.arc(x + w / 2, y + h * .33, h * .1, 0, 7); g.fill(); text(party && left < 3 ? String(ceil(left)) : '대', x + w / 2, y + h * .33 + 1, h * .11, '#fff', 'center');
    const first = people[seat === 0 ? 0 : 1].name, s = `${first}${nth(first) ? '이' : '가'} 먼저 둬요${renju ? ' (렌주룰)' : ''}`, f = clamp(h * .1, 16, 26), sw = min(w - 50, width(s, f)); stone(false, x + w / 2 - sw / 2 - 8, y + h * .85, f * .55); text(s, x + w / 2 + 14, y + h * .85 + 1, f, CORAL, 'center', 0, w - 50); g.globalAlpha = 1;
  }
  function askQuit() { const { W, H } = view; g.fillStyle = 'rgba(38,70,120,.55)'; g.fillRect(0, 0, W, H); tap(0, 0, W, H, () => {}); const w = min(400, W - 28), h = 186, x = (W - w) / 2, y = (H - h) / 2; box(x, y, w, h, 28, '#fff', 6); text('정말 그만할까요?', W / 2, y + 42, 28, INK, 'center', 0, w - 30); text(pal ? '그만하면 친구가 이겨요.' : '지금 판은 사라져요.', W / 2, y + 76, 18, SOFT, 'center', 0, w - 30); const bw = (w - 46) / 2; button('그만하기', x + 18, y + h - 80, bw, 62, bye, { px: 20 }); button('계속 두기!', x + 28 + bw, y + h - 80, bw, 62, () => { asking = false; }, { px: 22, fill: TRACK, col: '#fff', big: true }); }
  function draw(a: Parameters<Game['draw']>[0]) {
    if (look) { look.draw(a); return; } place(); roomSky(); const u = cellOf(S); card(1); card(0); g.save(); if (shake > 0 && !calm) g.translate(0, sin(shake * 60) * u * .07); board(bx, by, S);
    const d = clamp((clock - dropAt) / .15, 0, 1); stones(t, bx, by, S, { fresh: d < 1 ? fresh : -1, drop: d * d, clock, ...(overAt >= 0 && t.line.length && { glow: clock - overAt }) }); const q = (clock - dropAt - .15) / .4; if (fresh >= 0 && q > 0 && q < 1) { g.globalAlpha = 1 - q; g.strokeStyle = '#fff'; g.lineWidth = u * .14 * (1 - q); g.beginPath(); g.arc(px(fresh), py(fresh), u * (.5 + q * .9), 0, 7); g.stroke(); g.globalAlpha = 1; } if (!over()) crosses(no, bx, by, S); aim(); g.restore(); drops.draw(false);
    controls(); if (!started()) opening(); loupe(); drops.draw(true); if (asking) askQuit();
  }
  // 시험 도구가 판을 읽고 대신 둔다. 공개하는 판에는 들어가지 않는다
  if (import.meta.env.PUBLIC_PROBE) Object.assign(window, { __omok: () => ({ n: t.moves.length, hash: t.moves.join('.'), seat, over: t.over, won: t.won, why: t.why, renju, no: [...no], wait: link?.waiting }), __omokPlay: () => { if (mine()) { const c = think(t.board, seat + 1, MINDS[party ? seat : 2], Math.random, renju); if (c === PASS) add(seat, c); else choose(c); put(); } }, __omokQuit: bye, __omokSet: (a: number[], b: number[]) => { t.logs[0].push(...a); t.logs[1].push(...b); t.run(); foeAt = 1e9; }, __omokPick: (c: number) => choose(c) });
  return { playing: false, tune: 'omok', press() {}, point, key, update, draw };
}

/* ----- 구경: 모든 판을 한눈에. 판을 누르면 크게 ----- */
export function omokWatch(p: Party, leave: () => void): Game {
  const games = p.race.tracks.map(two => ({ two: two.map(id => id ? p.seat(id) : null), t: new Table(), piles: [new Pile(), new Pile()], fresh: -1, at: -9, n: 0 })); let clock = 0, big = games.length === 1 ? 0 : -1;
  const hear = (key: string, body: string[]) => { if (body.length !== 2) return; for (const k of games) k.two.forEach((s, i) => { if (!s || !key.startsWith(s.id.slice(0, 6))) return; const n = partOf(key), npc = n >= NPC_PART, j = npc ? 1 - i : i; k.piles[j].put(npc ? n - NPC_PART : n, body[1]); k.piles[j].pour(k.t.logs[j]); k.t.run(); }); }; p.onRaw = hear; p.raws.forEach((b, k) => hear(k, b)); sfx.ready();
  function one(k: typeof games[0], x: number, y: number, w: number, h: number) { // 판 하나와 그 위의 두 이름
    const f = clamp(h * .075, 13, 30), nh = f * 1.7, S = min(w, h - nh - 10), bx = x + (w - S) / 2, y0 = y + (h - S - nh - 8) / 2, by = y0 + nh + 4; [0, 1].forEach(i => { const s = k.two[i], bw = S / 2 - 4, nx = bx + i * (S / 2 + 4), turn = p.t >= 0 && !k.t.over && k.t.turn === i, won = k.t.over && k.t.won === i; box(nx, y0, bw, nh, nh, won ? SUN : turn ? '#ffd9d3' : '#fff', 3); stone(i === 1, nx + nh * .5, y0 + nh / 2, nh * .3); text((s?.name ?? '컴퓨터') + (won ? ' 승리!' : ''), nx + nh * .95, y0 + nh / 2 + 1, f, INK, 'left', 0, bw - nh * 1.2); });
    board(bx, by, S); const d = clamp((clock - k.at) / .15, 0, 1); stones(k.t, bx, by, S, { fresh: d < 1 ? k.fresh : -1, drop: d * d, clock, ...(k.t.line.length && { glow: 9 }) });
  }
  function draw() {
    const { W, H, l, r, t, b } = view, land = W > H; roomSky(); round('back', l + 10, t + 10, () => { if (big >= 0 && games.length > 1) big = -1; else leave(); }); text(p.t < 0 ? '오목 곧 시작!' : '오목 구경', W / 2, t + 34, land ? clamp(H * .07, 26, 40) : 28, '#fff', 'center', 9, W - 140); const y0 = t + 64, hh = H - b - 72 - y0, w0 = W - l - r - 24;
    if (big >= 0) one(games[big], l + 12, y0, w0, hh); else { const n = games.length; let cols = 1, size = 0; for (let c = 1; c <= n; c++) { const s = min((w0 - 12 * (c - 1)) / c, (hh / ceil(n / c) - 12) / 1.14); if (s > size) { size = s; cols = c; } } const rows = ceil(n / cols), cw = size + 12, ch = min(hh / rows, size * 1.14 + 16); games.forEach((k, i) => { const x = l + 12 + (w0 - cw * cols) / 2 + (i % cols) * cw, y = y0 + (hh - ch * rows) / 2 + floor(i / cols) * ch; tap(x, y, cw, ch, () => { big = i; sfx.tick(true); }); one(k, x + 6, y, cw - 12, ch - 6); }); }
    const w = min(320, W * .42), n = p.next, y = H - b - 62; button(big >= 0 && games.length > 1 ? '모두 보기' : '나가기', W / 2 - w - 6, y, w, 52, () => { if (big >= 0 && games.length > 1) big = -1; else leave(); }, { px: 20, fill: '#fff' }); button(n.label, W / 2 + 6, y, w, 52, () => n.go?.(), { px: n.go ? 25 : 18, off: !n.go, big: true, fill: TRACK, col: '#fff' });
  }
  return { playing: false, tune: 'omok', press() {}, point: () => false, key: () => false, update(dt) { clock += dt; for (const k of games) if (k.t.moves.length !== k.n) { const jump = k.t.moves.length - k.n; k.n = k.t.moves.length; if (jump < 3) { k.fresh = k.t.last; k.at = clock; } } }, draw };
}

/* 종목 카드: 작은 판 위의 돌들 */
const SHOW: [number, number][] = [[1, 3], [2, 2], [2, 3], [3, 2], [3, 1], [1, 1], [4, 1], [3, 3]];
function art(w: number, h: number, clock: number) {
  const s = min(w * .56, h * .84), x = w * .66 - s / 2, y = h * .52 - s / 2, u = s / 6; box(x, y + 5, s, s, 13, '#a96829'); box(x, y, s, s, 13, '#f3cc8c'); g.fillStyle = '#8a5424'; for (let i = 0; i < 5; i++) { g.fillRect(x + u, y + u * (1 + i) - .75, u * 4, 1.5); g.fillRect(x + u * (1 + i) - .75, y + u, 1.5, u * 4); } const n = calm ? 8 : min(8, floor(clock * 1.6 % 11)); SHOW.slice(0, n).forEach(([a, b], i) => stone(i % 2 === 1, x + u * (1 + a), y + u * (1 + b), u * .46));
}
const face = (id: string) => PLAYERS.find(p => p.id === id)!.look;
export const OMOK: Sport = { id: 'omok', name: '오목', ask: '몇 단계랑 둘래?', levels: LEVELS, rules: { names: RULE_NAMES, lines: RULE_LINES, brief: ['못 두는 자리 없음', '3-3, 4-4 금지'] }, colors: ['#d8f3c4', '#7ccf8e'], kit: 'track', pose: 'stand', rivals: RIVALS.map(a => a.map(face)), make: omok, art, watch: omokWatch, board: { full: 100, text: () => '', order: scoreOrder } };
