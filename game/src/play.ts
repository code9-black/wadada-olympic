/* 새 종목이 함께 쓰는 틀: 종목의 모양(Sport, Game), 위쪽 기록판, 두 버튼 조작판, 튀는 입자, 시상식.
   새 종목은 Game을 만들고 sports.ts의 목록에 한 줄을 더하면 화면에 나타난다 */
import { clamp, type Side, type Kind } from './rules.ts';
import type { Place } from './songs.ts';
import { INK, SHIRTS, type Look, type Pose, type Sport as Kit } from './athlete.ts';
import { myLook } from './save.ts';
import { g, view, text, width, box, path, athlete, button, SUN, PAPER, TRACK, BLUE } from './screen.ts';
import { drum } from './home.ts';
import type { News, Party } from './party.ts';

export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const buzz = (ms: number) => { try { navigator.vibrate?.(ms); } catch { /* 진동 없는 기기 */ } };

/** 경기장 배치. SH는 조작판 위쪽 높이, PAD는 조작판 높이, crowd는 움직이는 관중석 두 장 */
export interface Area { SH: number; PAD: number; crowd: HTMLCanvasElement[] }
export interface Game {
  /** true면 화면 왼쪽, 오른쪽 절반이 두 버튼이다. false면 그려 둔 버튼을 누른다 */
  readonly playing: boolean;
  /** 하는 동안 내내 나올 음악의 자리(오목) */
  readonly tune?: Place;
  /** late: 누른 시각이 지금 화면보다 얼마나 앞뒤인지(초) */
  press(side: Side, late: number, by: 'touch' | 'key'): void;
  /** 버튼에서 손을 떼는 순간. '꾹 누르기'가 있는 종목만 만든다. ok가 false면 뗀 것이 아니라 끊긴 것(알림 창, 화면 전환) */
  release?(side: Side, late: number, ok: boolean): void;
  /** 판을 직접 누르는 종목(오목). 받아 썼으면 true. 그러면 버튼은 눌리지 않는다. 좌표는 view의 W, H 기준 */
  point?(kind: 'down' | 'move' | 'up' | 'cancel', x: number, y: number, touch: boolean): boolean;
  /** playing이 false인 종목이 직접 쓰는 키. 받아 썼으면 true */
  key?(code: string): boolean;
  /** 경기 중에 기술 하나를 바로 쓰는 키(키보드만). 받아 썼으면 true. again은 누르고 있어서 되풀이된 것 */
  tech?(code: string, late: number, again: boolean, by?: 'touch' | 'key'): boolean;
  /** 화면의 이 자리에 기술 버튼이 있으면 그 키의 이름. 없으면 왼쪽, 오른쪽 버튼으로 친다. 좌표는 view의 W, H 기준 */
  spot?(x: number, y: number): string | null;
  update(dt: number): void; draw(a: Area): void;
}
/** 기술을 골라서 하거나 따로 연습하는 종목. 이것을 채우면 상대 고르기 화면에 '연습모드'와 '기술 고르기' 버튼이 생긴다 */
export interface Move { name: string; level: string; /** 쉬운 풀이 */ what: string; /** 점수처럼 이름 곁에 쓸 말 */ gain: string; risky?: boolean; /** 카드의 그림. 가운데가 (x, y)이고 크기가 s */ art: (x: number, y: number, s: number, clock: number) => void }
export interface Moves {
  list: Move[];
  /** 경기에서 할 기술을 고르는 종목만. count개를 고른다. sum은 고른 것에 대한 한마디 */
  pick?: { count: number; get: () => number[]; set: (l: number[]) => void; sum: (l: number[]) => string };
  /** 기술 k를 연습한다. 점수도 시간도 없고, 기록과 순위에 남기지 않는다. leave는 기술 목록으로, again은 처음부터, play는 경기하러 */
  drill: (k: number, leave: () => void, again: () => void, play: () => void) => Game;
}
/** 종목 고르기와 상대 고르기 화면에 보여 줄 것 */
export interface Sport {
  id: string; name: string; ask: string; colors: [string, string]; kit: Kit; pose: Pose;
  /** 예선, 준결승, 결승 카드에 설 상대 */
  rivals: Look[][];
  /** 예선, 준결승, 결승 말고 다른 단계를 쓰는 종목. rivals와 개수가 같다 */
  levels?: { name: string; word: string; line: string }[];
  /** 규칙을 고르는 종목. 고른 번호는 rec(id).rule */
  rules?: { names: string[]; lines: string[]; /** 대기실에 쓰는 짧은 말 */ brief: string[] };
  /** 경기를 새로 만든다. 100m는 main.ts에 있어서 비워 둔다 */
  /** 종목 카드에서 동작의 진행. 비우면 달리기처럼 되풀이한다 */
  ph?: (clock: number) => number;
  /** 종목 카드에서 선수 뒤에 그릴 것 */
  art?: (w: number, h: number, clock: number) => void;
  /** party가 있으면 친구들과 함께 하는 경기 */
  moves?: Moves;
  make: ((leave: () => void, again: () => void, party?: Party) => Game) | null;
  /** 구경 화면에서 소식을 보여 주는 법. 없으면 아직 혼자 하기만 되는 종목이다. order는 앞선 쪽이 음수 */
  /** 구경 화면을 직접 그리는 종목 */
  watch?: (p: Party, leave: () => void) => Game;
  board?: { full: number; text: (n: News) => string; order: (a: News | null, b: News | null) => number };
}

/** 경주의 순서: 먼저 들어온 쪽, 그다음은 멀리 간 쪽 */
export const raceOrder = (a: News | null, b: News | null) => Number(b?.fin ?? 0) - Number(a?.fin ?? 0) || (a?.fin && b?.fin ? a.t - b.t : (b?.value ?? 0) - (a?.value ?? 0));
/** 점수 종목의 순서: 점수가 큰 쪽 */
export const scoreOrder = (a: News | null, b: News | null) => (b?.value ?? 0) - (a?.value ?? 0);

/* ----- 입자: 화면 좌표로 움직인다 ----- */
export interface Drop { x: number; y: number; vx: number; vy: number; life: number; full: number; s: number; c: string; kind: 'drop' | 'star' | 'paper'; r: number; fall: number }
export class Drops {
  list: Drop[] = [];
  add(d: Partial<Drop> & { x: number; y: number }) { if (this.list.length < 170) { const life = d.life ?? .5; this.list.push({ vx: 0, vy: 0, s: 4, c: '#fff', kind: 'drop', r: 0, fall: 0, ...d, life, full: life }); } }
  step(dt: number) { for (const p of this.list) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.fall * dt; p.r += dt * 5; } this.list = this.list.filter(p => p.life > 0); }
  /** 카메라가 움직인 만큼 함께 민다 */
  shift(dx: number) { for (const p of this.list) if (p.kind !== 'paper') p.x += dx; }
  paper(SH: number, n = 90) { for (let k = 0; k < n; k++) this.add({ kind: 'paper', x: Math.random() * view.W, y: -20 - Math.random() * SH * .5, vx: (Math.random() - .5) * 60, vy: SH * (.3 + Math.random() * .4), life: 4, c: SHIRTS[k % 6], r: Math.random() * 6 }); }
  draw(paper: boolean) {
    for (const p of this.list) {
      if ((p.kind === 'paper') !== paper) continue; const a = clamp(p.life / p.full * 1.6, 0, 1); g.globalAlpha = a; g.fillStyle = p.c;
      if (p.kind === 'paper') { g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.fillRect(-6, -4, 12, 8); g.restore(); }
      else if (p.kind === 'drop') { g.beginPath(); g.arc(p.x, p.y, p.s * (.5 + a * .5), 0, 7); g.fill(); }
      else { g.beginPath(); for (let k = 0; k < 8; k++) { const q = p.r + k * Math.PI / 4, m = k % 2 ? p.s * .36 : p.s; g.lineTo(p.x + Math.cos(q) * m, p.y + Math.sin(q) * m); } g.closePath(); g.fill(); }
    } g.globalAlpha = 1;
  }
}

/* ----- 박자가 이어질수록 오르는 단계 ----- */
export const HEAT = ['#ffffff', SUN, '#ff9a3d', '#ff5a8a', '#8f6bff'];
export const heat = (combo: number, step = [5, 12, 25, 40]) => step.filter(n => combo >= n).length;

/* ----- 위쪽: 시간, 순위, 진행 줄, 중계 ----- */
export interface Dot { p: number; c: string; me?: boolean }
export function topBar(clock: string, place: string, dots: Dot[], marks: number[], say: string) {
  const { W } = view, t = view.t + 8, px = clamp(W * .026, 18, 28), bh = px + 12, cw = px * 3.4, x0 = view.l + 10, x1 = W - view.r - 10;
  box(x0, t, cw, bh, 20, '#fff', 3); text(clock, x0 + cw / 2, t + bh / 2 + 1, px, INK, 'center'); box(x1 - cw, t, cw, bh, 20, SUN, 3); text(place, x1 - cw / 2, t + bh / 2 + 1, px, INK, 'center');
  const mx = x0 + cw + 24, mw = x1 - cw - 24 - mx, my = t + bh / 2; box(mx - 12, my - 6, mw + 24, 12, 6, 'rgba(255,255,255,.85)'); g.fillStyle = TRACK; for (const m of marks) g.fillRect(mx + mw * m - 2, my - 11, 4, 22);
  for (const d of [...dots].sort((a, b) => Number(!!a.me) - Number(!!b.me))) { g.fillStyle = d.c; g.strokeStyle = '#fff'; g.lineWidth = d.me ? 4 : 2; g.beginPath(); g.arc(mx + mw * clamp(d.p, 0, 1), my, d.me ? 9 : 6, 0, 7); g.fill(); g.stroke(); }
  if (say) { const s = clamp(W * .022, 15, 22), w = Math.min(W - 24, width(say, s) + 28), y = t + bh + 6; box(W / 2 - w / 2, y, w, s + 12, 20, PAPER, 3); text(say, W / 2, y + (s + 12) / 2 + 1, s, INK, 'center', 0, w - 16); }
}

/* ----- 아래쪽: 두 버튼과 가운데 칸 ----- */
export interface Pads { L: boolean; R: boolean; next: Side | null; /** 두 버튼을 함께 누를 때 */ both: boolean; /** both일 때 버튼에 쓸 말. 비우면 '함께!' */ word?: string; /** 왼쪽, 오른쪽 버튼에 쓸 말. 비우면 '왼쪽', '오른쪽' */ names?: [string, string]; /** 이름 아래에 붙일 쉬운 풀이 */ means?: [string, string]; clock: number; pop: number; /** 위쪽에 버튼 두 개(R, U)를 더 보여 준다 */ up?: { L: boolean; R: boolean; next: Side | null } }
/** 버튼이 네 개일 때 위쪽과 아래쪽을 나누는 높이 */
export const padLine = (a: { SH: number; PAD: number }) => a.SH + 13 + (view.H - a.SH - 13 - Math.max(12, view.b)) * .46;
export function pads(a: Area, p: Pads, middle: (x: number, y: number, w: number, h: number) => void) {
  const { W, H } = view, gap = 10, x0 = view.l + 12, w = W - x0 - view.r - 12, mid = w * (W > H ? .3 : .28), kw = (w - mid - gap * 2) / 2, y = a.SH + 13, h = H - y - Math.max(12, view.b), y00 = y, h00 = h, beat = calm ? .6 : .5 + .5 * Math.sin(p.clock * 14);
  g.fillStyle = '#dff2ff'; g.fillRect(0, a.SH, W, a.PAD); g.fillStyle = '#fff'; g.fillRect(0, a.SH, W, 4);
  if (p.both) { g.globalAlpha = .5 + .5 * beat; box(x0 - 7, y - 7, w + 14, h + 12, 28, TRACK); g.globalAlpha = 1; box(x0 + kw + gap / 2, y, mid + gap, h - 2, 20, '#fff3ee'); }
  const key = (s: Side, x: number, name: string, hint: string, fill: string, dark: string, col: string, y = y00, h = h00, on = p[s], next = p.next) => {
    const d = on ? 6 : 0; let px = Math.min(clamp(kw * (p.both ? .25 : .16), 22, p.both ? 60 : 46), p.word ? h * .36 : 99); box(x, y, kw, h, 22, dark); box(x, y + d, kw, h - 11, 22, fill);
    if (on) { g.globalAlpha = .3; box(x, y + d, kw, h - 11, 22, '#fff'); g.globalAlpha = 1; }
    if (next === s || p.both) { g.lineWidth = p.both ? 5 + 5 * beat : 6; g.strokeStyle = '#fff'; path(x + 5, y + d + 5, kw - 10, h - 21, Math.min(18, (h - 21) / 2)); g.stroke(); }
    if (p.up && !p.both && h < 112) { const f = Math.min(px, h * .4, 30), short = hint.slice(-1), nw = width(name, f), k = h * .2, m = y + d + (h - 11) / 2 + 1, x1 = x + (kw - nw - k * 2 - 14) / 2; text(name, x1, m, f, col); g.fillStyle = 'rgba(255,255,255,.9)'; g.beginPath(); g.arc(x1 + nw + 12 + k, m, k + 2, 0, 7); g.fill(); text(short, x1 + nw + 12 + k, m + 1, k * 1.5, INK, 'center'); return; } // 낮은 버튼에서는 이름 곁에 키를 쓴다
    const say = p.both ? p.word ?? '함께!' : name, my = y + d + (h - 11) / 2 - 8, cut = h > 150 && width(say, px) > kw - 14 ? say.indexOf(' ') : -1; if (cut > 0) { px = Math.min(px, h * .22, px * (kw - 26) / Math.max(width(say.slice(cut + 1), px), 1)); text(say.slice(0, cut), x + kw / 2, my - px * 1.05, px, col, 'center', 0, kw - 14); text(say.slice(cut + 1), x + kw / 2, my, px, col, 'center', 0, kw - 14); } else text(say, x + kw / 2, my, px, col, 'center', 0, kw - 30); const ex = p.both ? '' : p.means?.[s === 'L' ? 0 : 1] ?? '', hy = y + d + (h - 11) / 2 + px * .6 + 2; if (ex && h > 130) { text('(' + ex + ')', x + kw / 2, hy + 2, 18, col, 'center', 0, kw - 24); text(hint, x + kw / 2, hy + 22, 15, col, 'center', 0, kw - 24); } else text(ex ? `(${ex}) ${hint}` : hint, x + kw / 2, hy, 15, col, 'center', 0, kw - 10);
  };
  if (p.up && !p.both) { const cut = padLine(a), top = cut - y - 3, y2 = cut + 3, h2 = y + h - y2;
    key('L', x0, '왼쪽 위', 'R', '#9068ea', '#6f49c9', '#fff', y, top, p.up.L, p.up.next); key('R', x0 + w - kw, '오른쪽 위', 'U', '#ff7ab0', '#dc5089', '#fff', y, top, p.up.R, p.up.next);
    key('L', x0, '왼쪽', '← 또는 F', BLUE, '#2f62d0', '#fff', y2, h2); key('R', x0 + w - kw, '오른쪽', '→ 또는 J', SUN, '#e89f1c', INK, y2, h2); middle(x0 + kw + gap, y, mid, h); return; }
  key('L', x0, p.names?.[0] ?? '왼쪽', '← 또는 F', BLUE, '#2f62d0', '#fff'); key('R', x0 + w - kw, p.names?.[1] ?? '오른쪽', '→ 또는 J', SUN, '#e89f1c', INK);
  middle(x0 + kw + gap, y, mid, h);
}
/** 가운데 칸: 막대 하나가 한 번 누른 간격. 키가 똑같으면 고른 박자 */
export function bars(list: [number, Kind][], q: number, judge: string, col: string, x: number, y: number, w: number, h: number) {
  const jp = clamp(w * .13, 17, 34), by = y + jp + 8, foot = y + h - 40, bw = w / 12; text(judge, x + w / 2, y + jp / 2, jp, col, 'center', 0, w);
  for (let i = 0; i < 12; i++) { const b = list[i - 12 + list.length], bh = Math.max(6, (foot - by) * (b ? b[0] : .06)); box(x + i * bw + 1.5, foot - bh, bw - 3, bh, 4, b ? (b[1] === 'perfect' ? '#ff6f5c' : b[1] === 'good' ? SUN : '#a9bbdc') : '#c3def3'); }
  box(x, foot + 8, w, 11, 6, '#fff'); if (q > .04) box(x, foot + 8, w * q, 11, 6, TRACK); text('막대 키를 똑같이 맞춰요!', x + w / 2, y + h - 9, 14, INK, 'center', 0, w);
}

/* ----- 연습 ----- */
/** 연습의 빠르기: 천천히 시작해 이어서 성공하면 빨라지고, 거듭 놓치면 느려진다. 실제 빠르기에서 세 번 성공하면 익힌 것 */
export class Coach {
  step = 0; wins = 0; row = 0; miss = 0; done = false; readonly need = [2, 2, 3];
  get rate() { return [.6, .8, 1][this.step]; }
  get word() { return ['느리게', '조금 빠르게', '실제 빠르기'][this.step]; }
  /** 익히기까지 얼마나 왔나 0~1 */
  get far() { return this.done ? 1 : (this.need.slice(0, this.step).reduce((a, b) => a + b, 0) + this.row) / 7; }
  /** 한 번 해 본 결과. 빠르기가 바뀌면 up이나 down */
  tell(ok: boolean): 'up' | 'down' | 'done' | '' {
    if (ok) { this.wins++; this.miss = 0; if (++this.row < this.need[this.step]) return ''; if (this.step === 2) { this.done = true; return 'done'; } this.step++; this.row = 0; return 'up'; }
    if (this.step < 2) this.row = 0; if (++this.miss < 2 || !this.step) return ''; this.step--; this.row = this.miss = 0; return 'down';
  }
}
/** 기술을 익힌 뒤의 화면 */
export function learned(name: string, wins: number, kit: Kit, age: number, clock: number, leave: () => void, again: () => void, play: () => void) {
  const { W, H } = view, land = W > H, w = Math.min(420, land ? W * .52 : W - 28), h = 224, x = land ? W - view.r - 18 - w : (W - w) / 2, y = land ? (H - h) / 2 : H - view.b - 18 - h, cx = land ? (W - w - 18) / 2 : W / 2, base = land ? H * .9 : y - 30, u = Math.min(land ? H * .5 : base * .42, 300);
  drum(cx, base, u * .42, u * .26, SUN); athlete(myLook(), cx, base - u * .26, u, 'cheer', calm ? 1 : clock * 5, 'joy', false, kit);
  box(x, y, w, h, 28, PAPER, 6); text(`${name}, 익혔어요!`, x + w / 2, y + 36, 29, '#ff5a4c', 'center', 0, w - 30); text(`실제 빠르기로 3번 성공! (모두 ${wins}번)`, x + w / 2, y + 70, 17, INK, 'center', 0, w - 30);
  const off = age < .8, bw = (w - 40) / 2; button('다른 기술 연습', x + 16, y + 94, bw, 50, leave, { off, px: 18 }); button('한 번 더 연습', x + 24 + bw, y + 94, bw, 50, again, { off, px: 18 }); button('경기하러 가기!', x + 16, y + 152, w - 32, 56, play, { off, px: 25, fill: TRACK, col: '#fff', big: true });
}

/* ----- 시상식 ----- */
export interface Row { name: string; look: Look; me?: boolean; npc?: boolean; score: string; out?: boolean }
export interface Result { title: string; notes: string[]; rows: Row[]; place: number; next: string; /** 왼쪽 버튼의 말. 없으면 종목 고르기 */ back?: string; age: number; clock: number; kit: Kit; /** 함께하기면 아래 버튼이 대기실과 방장의 다시 시작이 된다 */ party?: Party }
export function podium(r: Result, leave: () => void, again: () => void) {
  const { W, H } = view, land = W > H, rows = r.rows.length, need = 26 + 34 + r.notes.length * 20 + 8 + rows * 27 + 10 + 56, cw = land ? Math.min(430, W * .52) : W - 28, ch = Math.min(need, H - 12), bx = land ? W - view.r - 14 - cw : 14, by0 = land ? (H - ch) / 2 : H - view.b - 14 - ch;
  const cx = land ? (W - cw - 14) / 2 : W / 2, base = land ? H * .93 : by0 - 20, u = land ? Math.min(cx * .5, H * .24) : Math.min(W * .2, base * .3), ph = calm ? 1 : r.clock * 5;
  ([[1, -1, .55, '#e4ebf7'], [0, 0, .9, SUN], [2, 1, .35, '#ffb887']] as [number, number, number, string][]).forEach(([n, k, h, col]) => {
    const x = cx + k * u * 1.12, y = base - h * u, o = r.rows[n]; if (!o) return; drum(x, base, u * .55, h * u, col); text(String(n + 1), x, y + h * u * .5 + u * .08, u * (h < .5 ? .24 : .32), n === 1 ? '#7d90b8' : '#fff', 'center'); if (o.out) return;
    athlete(o.look, x, y, u * 1.35, 'cheer', ph + n, 'joy', false, r.kit); const f = Math.max(13, u * .19), w = Math.min(u * 1.08, width(o.name, f) + f * 1.3); box(x - w / 2, y - u * 1.72 - f * .8, w, f * 1.6, f, o.me ? SUN : '#fff', 2); text(o.name, x, y - u * 1.72 + 1, f, INK, 'center', 0, w - f * .8);
  });
  if (r.place > 3) athlete(myLook(), Math.max(u * .32, cx - u * 1.85), base + u * .06, u, 'cheer', ph * .8, 'joy', false, r.kit);
  box(bx, by0, cw, ch, 28, PAPER, 6); const x = bx + 15, w = cw - 30, h = ch - 26, lh = Math.min(27, (h - 34 - r.notes.length * 20 - 74) / rows); let y = by0 + 13;
  text(r.title, x, y + 15, 28, '#ff5a4c', 'left', 0, w); y += 34; for (const n of r.notes) { text(n, x, y + 9, 16, INK, 'left', 0, w); y += 20; } y += 8;
  r.rows.forEach((o, i) => { if (o.me) box(x, y, w, lh, 10, '#ffe08a'); const m = y + lh / 2 + 1, f = Math.min(18, lh * .72); text(String(i + 1), x + 10, m, f, INK); text(o.name, x + 38, m, f, INK); if (o.npc) text('컴퓨터', x + 44 + width(o.name, f), m, 13, '#7d90b8'); text(o.score, x + w - 10, m, f, INK, 'right'); y += lh; });
  // 경기하던 손가락이 버튼을 잘못 누르지 않게 잠깐 잠근다
  const off = r.age < .8, by = by0 + 13 + h - 56, w1 = (w - 8) * .36; if (r.party) { const n = r.party.next; button('대기실', x, by, w1, 56, leave, { off, px: 18 }); button(n.label, x + w1 + 8, by, w - w1 - 8, 56, () => n.go?.(), { off: off || !n.go, fill: TRACK, col: '#fff', px: n.go ? 25 : 19, big: true }); return; }
  button(r.back ?? '종목 고르기', x, by, w1, 56, leave, { off, px: 18 }); button(r.next, x + w1 + 8, by, w - w1 - 8, 56, again, { off, fill: TRACK, col: '#fff', px: 25, big: true });
}
