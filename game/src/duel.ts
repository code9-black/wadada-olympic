/* 두 선수가 마주 서는 종목(펜싱, 태권도)이 함께 쓰는 것: 배치, 선수 소개, 점수판, 말풍선, 큰 글자, 결과 */
import { clamp, type Side } from './rules.ts';
import { INK, type Face, type Look, type Pose, type Sport as Kit } from './athlete.ts';
import { rec, save, store, myLook } from './save.ts';
import { sfx, roar, claps } from './sound.ts';
import { klass } from './class.ts';
import { omokMark } from './class-rules.ts';
import { prepareList, prepareSome, stamp } from './sprite.ts';
import { g, view, text, width, box, path, SUN, PAPER, TRACK } from './screen.ts';
import { Coach, Drops, buzz, calm, learned, podium, topBar, type Area, type Result } from './play.ts';
import type { Party } from './party.ts';

const { sin, cos, PI, max, min, floor } = Math;
export const CORAL = '#ff5a4c', SOFT = '#7d90b8', FOE = '#8f6bff';
export interface Person { name: string; look: Look; line: string }
/** 장면 번호를 stamp가 쓰는 박자로 바꾼다 */
export const scene = (n: number) => (n + .5) / 16 * PI * 2;

/** 기술 하나와 버튼. cell: 버튼의 자리 [왼쪽 0, 가운데 1, 오른쪽 2][위 0, 아래 1, 위아래 모두 2]. 키보드의 키도 같은 자리에 있다(위는 R, U, 아래는 F, J, 가운데는 G, H) */
export interface Tech { id: string; name: string; easy?: string; cell: [0 | 1 | 2, 0 | 1 | 2]; key: string; col: string; dark: string; ink?: string }

export class Duel {
  clock = 0; shake = 0; freeze = 0; word = ''; wordAt = -9; wc = TRACK; long = 1; /** 가로 화면에서 큰 글자를 둘 자리: -1 왼쪽(나에게 좋은 일), 1 오른쪽, 0 가운데 */ side = 0; say = ''; lit = { L: 0, R: 0 }; taps = { touch: 0, key: 0 }; drops = new Drops(); res: Result | null = null; resAt = 0;
  land = true; SH = 0; top = 0; /** 발이 닿는 높이 */ base = 0; /** 선수의 키 */ h = 100; bg: HTMLCanvasElement | null = null; private shape = ''; private fine = 100;
  readonly me: Person; readonly foe: Person; readonly kit: Kit; private frames: [Pose, number, Face][]; private wide: number;
  /** wide: 화면 폭에 들어가야 하는 선수 키의 수 */
  constructor(kit: Kit, foe: Person, line: string, wide: number, frames: [Pose, number, Face][], shirts?: [string, string]) {
    this.kit = kit; this.frames = frames; this.wide = wide; this.me = { name: save.nick || '나', look: { ...myLook(), ...(shirts && { shirt: shirts[0] }) }, line }; this.foe = { ...foe, look: { ...foe.look, ...(shirts && { shirt: shirts[1] }) } }; sfx.ready(); roar(.25); claps(0);
  }
  shout(s: string, c = TRACK, long = 1, side = 0) { this.side = side; this.word = s; this.wordAt = this.clock; this.wc = c; this.long = long; }
  touch(d: Side, by: 'touch' | 'key') { this.lit[d] = this.clock + .12; this.taps[by]++; }
  /** 맞는 순간: 0.05초 멈춤, 떨림, 진동 */
  thump(big: boolean) { this.freeze = calm ? 0 : big ? .08 : .05; this.shake = big ? .2 : .13; buzz(big ? 70 : 40); }
  burst(x: number, y: number, n: number, cols: string[], power = 1) { for (let k = 0; k < (calm ? n / 3 : n); k++) { const z = Math.random() * 6.3, v = this.h * (.5 + Math.random() * 1.4) * power; this.drops.add({ kind: 'star', x, y, vx: cos(z) * v, vy: sin(z) * v, fall: this.h * 1.4, life: .55, s: this.h * (.03 + Math.random() * .05), c: cols[k % cols.length], r: z }); } }
  /** 키보드로 하는 중인가. 아직 안 눌렀으면 기기를 보고 짐작한다 */
  get keys() { const { touch, key } = this.taps; return touch + key ? key > touch : !matchMedia('(pointer: coarse)').matches; }
  /** 버튼의 자리와 크기 */
  private cell(a: Area, [c, r]: Tech['cell']) { const { W, H } = view, gap = 10, x0 = view.l + 12, w = W - x0 - view.r - 12, mid = w * (W > H ? .3 : .28), kw = (w - mid - gap * 2) / 2, y = a.SH + 13, h = H - y - max(12, view.b), up = (h - 8) / 2; return { x: c === 0 ? x0 : c === 1 ? x0 + kw + gap : x0 + kw + mid + gap * 2, y: r === 1 ? y + up + 8 : y, w: c === 1 ? mid : kw, h: r === 2 ? h : up }; }
  private area: Area | null = null; private hits = new Map<string, number>();
  /** 화면의 이 자리에 있는 기술. 맨 아래 왼쪽과 오른쪽은 꾹 누르거나 함께 누를 수 있게 비워 둔다(예전처럼 왼쪽, 오른쪽 버튼) */
  spot(x: number, y: number, list: Tech[]): Tech | null { if (!this.area || y < this.area.SH) return null; for (const t of list) { const q = this.cell(this.area, t.cell), basic = t.cell[0] !== 1 && t.cell[1] !== 0; if (!basic && x > q.x - 5 && x < q.x + q.w + 5 && y < q.y + q.h + 4 && (t.cell[1] === 0 || y > q.y - 4)) return t; } return null; }
  hit(id: string, by: 'touch' | 'key') { this.hits.set(id, this.clock + .14); this.taps[by]++; }
  /** 기술 버튼들. want가 지금 누르면 좋은 기술 */
  keypad(a: Area, list: Tech[], want: string | null, down: { L: boolean; R: boolean }, middle?: (x: number, y: number, w: number, h: number) => void) {
    this.area = a; const { W } = view, beat = calm ? .6 : .5 + .5 * sin(this.clock * 14), keys = this.keys; g.fillStyle = '#dff2ff'; g.fillRect(0, a.SH, W, a.PAD); g.fillStyle = '#fff'; g.fillRect(0, a.SH, W, 4);
    for (const t of list) {
      const q = this.cell(a, t.cell), side = t.cell[0] === 1 || t.cell[1] === 0 ? null : t.cell[0] ? 'R' : 'L', on = (this.hits.get(t.id) ?? -1) > this.clock || (!!side && (down[side as Side] || this.lit[side as Side] > this.clock)), d = on ? 5 : 0, r = min(20, q.h * .3), bh = q.h - 7, ink = t.ink ?? '#fff', m = q.y + d + bh / 2, room = q.w - 20;
      if (want === t.id) { g.globalAlpha = .45 + .55 * beat; box(q.x - 5, q.y - 5, q.w + 10, q.h + 10, r + 5, TRACK); g.globalAlpha = 1; } box(q.x, q.y, q.w, q.h, r, t.dark); box(q.x, q.y + d, q.w, bh, r, t.col); if (on) { g.globalAlpha = .3; box(q.x, q.y + d, q.w, bh, r, '#fff'); g.globalAlpha = 1; } if (want === t.id) { g.lineWidth = 4; g.strokeStyle = '#fff'; path(q.x + 4, q.y + d + 4, q.w - 8, bh - 8, r - 3); g.stroke(); }
      const [p, z] = t.name.split(' '), full = clamp(q.w * .13, 25, 40), sub = t.easy ? 1 : 0, one = min(full, bh * (sub ? .42 : .5), room / width(z && q.w < 170 && bh > 52 ? '가' : t.name, 10) * 10), cap = keys ? clamp(bh * .24, 13, 18) : 0, cy = m + (cap && bh > 74 ? cap * .5 : 0);
      if (z && bh > 52 && (q.w < 170 || width(t.name, one) > room)) { const f = min(full, bh * .3, (room / max(width(z, 10), width(p, 10))) * 10); text(p, q.x + q.w / 2, cy - f * .58, f, ink, 'center', 0, room); text(z, q.x + q.w / 2, cy + f * .58, f, ink, 'center', 0, room); }
      else { text(t.name, q.x + q.w / 2, cy - (sub ? one * .4 : 0), one, ink, 'center', 0, room - (cap && bh <= 74 ? cap * 2.6 : 0)); if (t.easy) text(t.easy, q.x + q.w / 2, cy + one * .62, clamp(one * .5, 12, 18), ink, 'center', 0, room); }
      if (cap) { const c = cap * 1.35; box(q.x + 8, q.y + d + 7, c, c, 6, 'rgba(255,255,255,.92)'); text(t.key, q.x + 8 + c / 2, q.y + d + 7 + c / 2 + 1, cap, INK, 'center'); }
    }
    if (middle) { const q = this.cell(a, [1, 2]); middle(q.x, q.y, q.w, q.h); }
  }
  /** 경기 전에 버튼 자리에 보여 주는 '누르는 법'. 작은 그림의 칠한 칸이 누를 버튼이다. 키보드면 키도 함께 */
  howto(a: Area, list: Tech[], wait: boolean, fresh = '') {
    this.area = null; const { W, H } = view, x0 = view.l + 12, w = W - x0 - view.r - 12, y0 = a.SH + 10, h = H - y0 - max(10, view.b), cols = W > H ? list.length > 4 ? 3 : 2 : 1, rows = Math.ceil(list.length / cols), px = clamp(h * .13, 17, 26), ch = min((h - px * 1.5) / rows, 76), cw = w / cols, keys = this.keys, head = fresh || '누르는 법';
    g.fillStyle = '#dff2ff'; g.fillRect(0, a.SH, W, a.PAD); g.fillStyle = '#fff'; g.fillRect(0, a.SH, W, 4); text(wait ? head + '  ·  아무 버튼이나 누르면 시작!' : head, W / 2, y0 + px * .65, px, wait && this.clock % 1 < .6 ? TRACK : INK, 'center', 0, w);
    list.forEach((t, i) => {
      const x = x0 + (i % cols) * cw + 4, y = y0 + px * 1.5 + floor(i / cols) * ch + 3, bw = cw - 8, bh = ch - 6, m = y + bh / 2, k = min(bh * .72, 40), f = clamp(bh * .36, 15, 24), u = k * .46; box(x, y, bw, bh, 16, '#fff');
      for (const o of list) { const [c, r] = o.cell; box(x + 9 + c * (u * 1.5 + 3), m - k / 2 + (r === 1 ? k * .54 : 0), u * 1.5, r === 2 ? k : u, 5, o === t ? t.col : '#dbe5f3'); }
      const nx = x + 9 + 3 * (u * 1.5 + 3) + 8, kw = keys ? max(k * .9, f + 14) : 0, room = x + bw - 10 - kw - (kw ? 8 : 0) - nx; text(t.name + (t.easy ? ` (${t.easy})` : ''), nx, m + 1, f, INK, 'left', 0, room); if (kw) { box(x + bw - 10 - kw, m - k * .42, kw, k * .84, 8, INK); text(t.key, x + bw - 10 - kw / 2, m + 1, f, '#fff', 'center'); }
    });
  }
  /** 멈춤이면 true. 멈춘 동안에는 규칙을 진행하지 않는다 */
  tick(dt: number) { this.clock += dt; this.shake = max(0, this.shake - dt); this.drops.step(dt); if (this.freeze > 0) { this.freeze -= dt; return true; } prepareSome(); return false; }

  place(a: Area, paint: (c: CanvasRenderingContext2D, W: number, SH: number, hz: number) => void) {
    const { W, H, D } = view; this.SH = a.SH; this.land = W > H; this.top = view.t + (this.land ? 54 : 78); this.base = a.SH * (this.land ? .87 : .8); this.h = min((this.base - this.top - (this.land ? 34 : 110)) / 1.06, W / this.wide);
    const id = [W, H, D].map(v => v.toFixed(2)).join(); if (id === this.shape && this.bg) return; this.shape = id; this.fine = Math.ceil(min(348, this.h * D) / 12) * 12 - 6;
    const list = [this.me.look, this.foe.look].flatMap(l => this.frames.map(([p, ph, f]): [Look, Pose, number, Face, number] => [l, p, ph, f, this.fine])); prepareList(list.reverse(), 1, this.kit);
    const c = (this.bg = document.createElement('canvas')).getContext('2d')!, M = 30; this.bg.width = Math.ceil((W + M * 2) * D); this.bg.height = Math.ceil((a.SH + M * 2) * D); c.scale(D, D); c.translate(M, M); paint(c, W, a.SH, this.hz);
  }
  /** 바닥이 시작되는 높이 */
  get hz() { return this.base - this.h * .42; }
  back(a: Area) { const { D, W } = view; if (this.bg) g.drawImage(this.bg, -30, -30, this.bg.width / D, this.bg.height / D); const f = a.crowd[floor(this.clock * (this.shake > 0 || this.clock - this.wordAt < 1 ? 6 : 2)) % 2], h = min(this.SH * .26, (this.hz - view.t) * .7), w = f.width / f.height * h; for (let x = -30; x < W + 30; x += w) g.drawImage(f, x, this.hz - h, w + 1, h); }
  put(who: Person, x: number, y: number, h: number, pose: Pose, ph: number, f: Face, flip: boolean) { stamp(g, who.look, pose, pose === 'cheer' ? floor(ph / (PI / 4)) * PI / 4 + .01 : ph, f, x, y, h, this.fine / h, flip, this.kit); }
  shadow(x: number, k = 1) { g.fillStyle = 'rgba(20,30,90,.25)'; g.beginPath(); g.ellipse(x, this.base, this.h * .3 * k, this.h * .055, 0, 0, 7); g.fill(); }
  tag(who: Person, x: number) { const f = clamp(this.h * .1, 14, 20), w = width(who.name, f) + f * 1.3, y = min(this.base + this.h * .09, this.SH - f * 1.7); box(x - w / 2, y, w, f * 1.5, f, who === this.me ? SUN : '#fff', 2); text(who.name, x, y + f * .78, f, INK, 'center'); }
  /** 큰 느낌표: 상대가 막 움직이려고 한다 */
  alert(x: number, dir: 1 | -1, s: string, col: string) {
    const f = clamp(this.h * .15, 17, 32), w = max(f * 1.7, width(s, f) + f * 1.1), k = calm ? 1 : 1 + .06 * sin(this.clock * 26); g.save();
    if (this.land) { const e = x - dir * this.h * .33, y = this.base - this.h * .82; g.fillStyle = col; g.beginPath(); g.moveTo(e - dir * 8, y - f * .3); g.lineTo(e - dir * 8, y + f * .3); g.lineTo(e + dir * f * .3, y); g.fill(); g.translate(e - dir * w / 2 * k - dir * 6, y); g.scale(k, k); box(-w / 2, -f * .85, w, f * 1.7, f, col, 2); text(s, 0, 1, f, '#fff', 'center'); g.restore(); return; }
    g.translate(clamp(x - dir * this.h * .1, w / 2 + 6, view.W - w / 2 - 6), this.base - this.h * 1.08 - f * .9); g.scale(k, k); g.fillStyle = col; g.beginPath(); g.moveTo(-f * .3, f * .7); g.lineTo(f * .3, f * .7); g.lineTo(0, f * 1.2); g.fill(); box(-w / 2, -f * .85, w, f * 1.7, f, col, 2); text(s, 0, 1, f, '#fff', 'center'); g.restore();
  }

  /** 위쪽 점수판. goal이 있으면 점수 등불도 보여 준다 */
  board(score: [number, number], clock: string, goal: number, cols: [string, string], fresh: [number, number]) {
    const { W } = view, t = view.t + 8, l = view.l + 10, r = W - view.r - 10, ch = this.land ? 42 : 52, cw = this.land ? 86 : 78, w = min(340, (r - l - cw - 16) / 2), mid = (l + r) / 2;
    ([[mid - cw / 2 - 8 - w, this.me, 0], [mid + cw / 2 + 8, this.foe, 1]] as [number, Person, 0 | 1][]).forEach(([x, who, i]) => {
      const s = score[i], left = i === 0, big = this.land ? 34 : 38, pop = calm ? 0 : max(0, 1 - (this.clock - fresh[i]) * 2.5), nx = left ? x + 14 : x + w - 14, sx = left ? x + w - 28 : x + 28; if (pop > 0) box(x - 5 * pop, t - 5 * pop, w + 10 * pop, ch + 10 * pop, 24, SUN); box(x, t, w, ch, 20, '#fff', 3); box(left ? x + w - 54 : x + 4, t + 4, 50, ch - 8, 16, cols[i]);
      text(String(s), sx, t + ch / 2 + 1, big * (1 + pop * .35), '#fff', 'center', 0, 46); const dots = goal && w > 170, room = w - 74 - (dots ? goal * 20 : 0); text(who.name, nx, t + ch / 2 + 1, 19, INK, left ? 'left' : 'right', 0, room);
      if (dots) for (let k = 0; k < goal; k++) { g.beginPath(); g.arc(left ? x + w - 66 - (goal - 1 - k) * 20 : x + 66 + (goal - 1 - k) * 20, t + ch / 2, 7, 0, 7); g.fillStyle = k < s ? cols[i] : '#e1eaf7'; g.fill(); }
    });
    box(mid - cw / 2, t, cw, ch, 18, INK, 3); text(clock, mid, t + ch / 2 + 1, 24, '#fff', 'center', 0, cw - 12);
  }
  /** 처음 하는 아이에게 지금 할 일을 알려 주는 말풍선 */
  bubble(s: string) { const { W } = view, px = clamp(W * .026, 17, 26), w = min(W - 16, width(s, px) + px * 1.8), h = px * 1.75, y = this.top + (this.land ? 1 : 6); box(W / 2 - w / 2, y, w, h, h / 2, PAPER, 4); text(s, W / 2, y + h / 2 + 1, px, INK, 'center', 0, w - px); }
  drawWord() {
    const q = this.clock - this.wordAt; if (!this.word || q > this.long) return; const k = q < .16 && !calm ? .55 + q / .16 * .6 : 1 + max(0, .15 - (q - .16)), side = this.land ? this.side : 0, full = clamp(view.W * (side ? .042 : this.land ? .046 : .06), side ? 24 : 32, 66), px = (side ? min(full, (view.W * .3 - 20) / (width(this.word, 10) / 10 + 1)) : full) * k, w = width(this.word, px) + px, cy = this.land ? this.top + (side ? (this.base - this.top) * .1 : full * .85) : this.top + 82, cx = side > 0 ? min(view.W * .83, view.W - view.r - 60 - w / 2) : view.W * (.5 + side * .33); g.globalAlpha = clamp((this.long - q) * 5, 0, 1); box(cx - w / 2, cy - px * .8, w, px * 1.6, px, this.wc, 5); text(this.word, cx, cy + 1, px, '#fff', 'center'); g.globalAlpha = 1;
  }
  /** 두 선수 소개. pt는 0에서 2초까지 */
  versus(pt: number) {
    const { W } = view, { SH, top } = this, k = calm ? 1 : clamp(pt / .3, 0, 1), e = 1 - (1 - k) ** 3, out = calm ? 0 : clamp((pt - 1.75) / .25, 0, 1) ** 2 * W, w = min(W * .43, 340), h = min(SH - top - 12, w * .86), y = top + (SH - top - h) / 2; g.fillStyle = 'rgba(30,40,110,.35)'; g.globalAlpha = 1 - out / W; g.fillRect(-60, -60, W + 120, SH + 120); g.globalAlpha = 1;
    [this.me, this.foe].forEach((who, i) => { const s = i ? 1 : -1, x = W / 2 + s * (w / 2 + 8 + (1 - e) * W * .6 + out) - w / 2; box(x, y, w, h, 28, '#fff', 6); path(x + 8, y + 8, w - 16, h * .66, 21); g.fillStyle = i ? '#cdbdff' : '#ffd98a'; g.fill(); g.save(); g.clip(); this.put(who, x + w / 2, y + h * .69, h * .5, 'cheer', this.clock * 5 + s, 'joy', !!i); g.restore(); text(who.name, x + w / 2, y + h * .78, min(clamp(w * .1, 19, 30), h * .15), INK, 'center', 0, w - 20); text(who.line, x + w / 2, y + h * .91, min(clamp(w * .058, 13, 18), h * .11), SOFT, 'center', 0, w - 20); });
    if (e > .7) { g.save(); g.globalAlpha = 1 - out / W; g.fillStyle = TRACK; g.strokeStyle = '#fff'; g.lineWidth = 6; g.beginPath(); g.arc(W / 2, y + h * .42, 32, 0, 7); g.fill(); g.stroke(); text('대', W / 2, y + h * .42 + 1, 30, '#fff', 'center'); g.restore(); }
  }
  /** 이겼는지 졌는지 알린다 */
  close(won: boolean | null) { this.shout(won === null ? '비겼다!' : won ? '이겼다!' : '아깝다!', won ? TRACK : SOFT, 2.4); claps(1); roar(.8); if (won) { sfx.win(); this.drops.paper(this.SH); } else sfx.done(); }
  /** 기록, 뱃지, 다음 단계를 저장하고 시상식을 준비한다. value는 클수록 좋은 기록 */
  finish(id: string, stages: { name: string; badge: string }[], won: boolean, score: [number, number], value: number, unit: string, tips: [string, string, string]) {
    const R = rec(id), st = R.stage, by = this.taps.touch >= this.taps.key ? 'touch' : 'key', old = R.best[by], notes: string[] = [], S = stages[st];
    if (won && !R.badges.includes(st)) { R.badges.push(st); notes.push(S.badge + ' 뱃지를 땄어요!'); }
    if (value <= 0) { /* 이긴 적이 없으면 남길 기록이 없다 */ } else if (old === null) { notes.push('첫 기록이 생겼어요!'); R.best[by] = value; } else if (value > old) { notes.push(`내 기록 깨기 메달! ${unit} ${value}점.`); R.best[by] = value; } else notes.push(`내 최고 기록은 ${unit} ${old}점.`);
    const word = won ? klass.record(id, omokMark(st, id === 'fence' ? score[0] - score[1] : score[0])) : null; if (word) notes.unshift(word);
    if (!won) notes.push(tips[min(st, 2)]); R.recent = [...R.recent, score[0] - score[1]].slice(-5); const up = won && st < stages.length - 1 ? st + 1 : st;
    const rows = [{ name: this.me.name, look: this.me.look, me: true, score: score[0] + '점' }, { name: this.foe.name, look: this.foe.look, npc: true, score: score[1] + '점' }]; if (!won) rows.reverse();
    this.res = { title: `${S.name} ${won ? '승리' : '도전'}! ${score[0]} 대 ${score[1]}`, notes, rows, place: won ? 1 : 2, back: '단계 고르기', next: up !== st ? stages[up].name + '로!' : '한 판 더!', age: 0, clock: 0, kit: this.kit }; R.stage = up; store(); this.resAt = this.clock; roar(.25);
  }
  /** 친구와 함께한 경기의 결과. 혼자 하기의 단계와 기록은 건드리지 않는다. won이 null이면 비김 */
  meet(party: Party, won: boolean | null, score: [number, number], why: string, npc: boolean) {
    const rows = [{ name: this.me.name, look: this.me.look, me: true, score: score[0] + '점' }, { name: this.foe.name, look: this.foe.look, npc, score: score[1] + '점' }]; if (won === false) rows.reverse();
    this.res = { title: `${won === null ? '비겼어요' : won ? '이겼어요' : '아깝게 졌어요'}! ${score[0]} 대 ${score[1]}`, notes: [why || (npc ? '짝이 없어서 컴퓨터와 겨뤘어요.' : won === null ? '둘 다 정말 잘했어요!' : won ? '멋진 승부였어요!' : '한 판 더 하면 이길 수 있어요!'), '짝은 판마다 새로 정해져요.'], rows, place: won === false ? 2 : 1, next: '', age: 0, clock: 0, kit: this.kit, party }; this.resAt = this.clock; roar(.25); party.done();
  }
  rest() { if (this.clock - this.resAt > 4) { claps(0); roar(.1); } }
  drawResult(a: Area, sky: [string, string], floorC: [string, string], leave: () => void, again: () => void) {
    const { W } = view, SH = a.SH + a.PAD, q = g.createLinearGradient(0, 0, 0, SH); q.addColorStop(0, sky[0]); q.addColorStop(.62, sky[1]); q.addColorStop(.62, floorC[0]); q.addColorStop(1, floorC[1]); g.fillStyle = q; g.fillRect(0, 0, W, SH); const f = a.crowd[floor(this.clock * 2) % 2], h = SH * .2, w = f.width / f.height * h; for (let x = 0; x < W; x += w) g.drawImage(f, x, SH * .625 - h, w + 1, h);
    const r = this.res!; r.age = this.clock - this.resAt; r.clock = this.clock; podium(r, leave, again); this.drops.draw(true);
  }
}
/** 기술 하나를 되풀이해서 익히는 연습. 상대가 한 번 움직일 때마다 한 번 판정한다 */
export class Drill {
  readonly coach = new Coach(); say = ''; at = 0; over = -1; private open = false;
  readonly k: number; readonly name: string; readonly what: string; readonly play: () => void; private kit: Kit;
  constructor(kit: Kit, k: number, name: string, what: string, play: () => void) { this.kit = kit; this.k = k; this.name = name; this.what = what; this.play = play; }
  /** 상대가 새로 움직이기 시작했다 */
  turn() { this.open = true; }
  get live() { return this.open; }
  /** 이번 판정. hint는 못 했을 때의 도움말 */
  tell(d: Duel, ok: boolean, hint = '') {
    if (!this.open || this.over >= 0) return; this.open = false; const was = this.coach.tell(ok), good = '#1fa596'; if (ok) { sfx.ding(this.coach.wins * 2 % 24); claps(.4); d.burst(view.W / 2, d.base - d.h * .6, 14, [SUN, '#fff', good]); }
    d.shout(was === 'done' ? '익혔어요!' : was === 'up' ? '성공! 이제 ' + this.coach.word : was === 'down' ? '조금 천천히 해 봐요' : ok ? '성공!' : '다시 해 봐요!', ok ? good : SOFT, 1, -1); this.say = ok ? '' : hint; this.at = d.clock;
    if (was === 'done') { const L = save.learned[this.kit] ??= []; if (!L.includes(this.k)) L.push(this.k); store(); this.over = d.clock; sfx.win(); d.drops.paper(d.SH); }
  }
  bar() { const c = this.coach; topBar('연습', '성공 ' + c.wins, [{ p: c.far, c: '#4a86ff', me: true }], [2 / 7, 4 / 7], c.word); }
  /** 다 익힌 뒤의 화면 */
  end(d: Duel, a: Area, sky: [string, string], floorC: [string, string], leave: () => void, again: () => void) { const { W } = view, SH = a.SH + a.PAD; g.fillStyle = lin(g, 0, SH * .62, ...sky); g.fillRect(0, 0, W, SH * .62 + 1); g.fillStyle = lin(g, SH * .62, SH, ...floorC); g.fillRect(0, SH * .62, W, SH * .38 + 1); learned(this.name, this.coach.wins, this.kit, d.clock - this.over - 1.8, d.clock, leave, again, this.play); d.drops.draw(true); }
}
/** 세로 그러데이션 */
export const lin = (c: CanvasRenderingContext2D, y0: number, y1: number, ...s: string[]) => { const q = c.createLinearGradient(0, y0, 0, y1); s.forEach((v, i) => q.addColorStop(i / (s.length - 1), v)); return q; };

/** 친구 대결의 소개는 출발 신호 2초 전까지 이어진다. versus에 넘길 시간으로 바꾼다 */
export const meetAt = (t: number) => t < -2.1 ? min(1.7, t + 6) : 1.75 + (t + 2.1);
