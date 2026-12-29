/* 처음 만나는 화면들: 떠 있는 섬 운동장 → 상대 고르기, 내 선수 꾸미기.
   움직이지 않는 풍경은 한 장으로 그려 두고 달리는 아이들만 매번 그려서, 오래된 기기에서도 가볍다.
   아직 없는 종목이나 기능은 보여 주지 않는다 */
import { NPCS, STAGES, clamp } from './rules.ts';
import { ACCS, HAIRS, INK, SHIRTS, SHOES, type Look } from './athlete.ts';
import { save, store, myLook, rec } from './save.ts';
import type { Sport } from './play.ts';
import { sfx } from './sound.ts';
import { klass } from './class.ts';
import { classPill } from './classroom.ts';
import { anyLook } from './look.ts';
import qrcode from 'qrcode-generator';
import { g, view, text, width, box, path, athlete, button, tap, FONT, BLUE } from './screen.ts';

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const { sin, cos, PI, floor, max, min } = Math;
const npc = (id: string) => NPCS.find(n => n.id === id)!;
type C = CanvasRenderingContext2D;
export type Screen = 'title' | 'sports' | 'pick' | 'locker' | 'race' | 'friends' | 'join' | 'lobby' | 'class' | 'code' | 'who' | 'best' | 'door' | 'teacher' | 'moves' | 'drill';
export interface Home {
  clock: number; crowd: HTMLCanvasElement[]; /** 처음 켠 것처럼: 별명이 없으면 내 선수 만들기부터 */ begin(): void; /** 선생님 화면으로 */ teach(): void; go(to: Screen): void; /** 누구인지 고른 뒤에 갈 곳 */ then(): Screen; readonly mode: string; /** 별명과 캐릭터를 처음 만드는 중 */ first: boolean; /** 별명은 있고 캐릭터만 처음 만든다 */ dressUp(): void; done(): void; sound(): void; full: (() => void) | null;
  sports: Sport[]; sport: Sport; choose(id: string): void;
  /** 지금 종목의 기술 k를 연습한다 */ practice(k: number): void;
  /** 방 안에서 종목을 고르는 중인지 */
  room: boolean;
  /** 함께하기로 들어가는 함수. 없으면 버튼을 보여 주지 않는다 */
  friends: (() => void) | null;
}

/* ----- 화면을 두드리면 아이들이 더 빨리 달리고 내 선수가 뛰어오른다 ----- */
let boost = 0, dist = 0, last = 0, words: { x: number; y: number; r: number; life: number; s: string }[] = [], hits = 0;
export function dash(x?: number, y?: number) {
  const { W, H } = view; boost = min(1, boost + .3); hits++; sfx.step(hits % 2 === 0); sfx.ding(min(20, hits % 24));
  words.push({ x: x !== undefined ? x + (Math.random() - .5) * 90 : W * (.4 + Math.random() * .4), y: y ?? H * (.4 + Math.random() * .25), r: (Math.random() - .5) * .5, life: .7, s: ['와!', '다!', '다!'][(hits - 1) % 3] });
}

/* ----- 함께 쓰는 그림 ----- */
const lin = (c: C, x0: number, y0: number, x1: number, y1: number, ...s: string[]) => { const q = c.createLinearGradient(x0, y0, x1, y1); s.forEach((v, i) => q.addColorStop(i / (s.length - 1), v)); return q; };
/* 움직이지 않는 그림을 화면 크기마다 한 번만 그린다 */
const scenes = new Map<string, HTMLCanvasElement>();
function scene(name: string, draw: (c: C) => void) {
  const id = [name, view.W.toFixed(1), view.H.toFixed(1), view.D.toFixed(3), width('와다', 100).toFixed(1)].join(); let k = scenes.get(id);
  if (!k) { if (scenes.size > 3) scenes.clear(); k = document.createElement('canvas'); k.width = Math.ceil(view.W * view.D); k.height = Math.ceil(view.H * view.D); const c = k.getContext('2d')!; c.scale(view.D, view.D); draw(c); scenes.set(id, k); }
  g.drawImage(k, 0, 0, k.width / view.D, k.height / view.D);
}
const blot = (c: C, x: number, y: number, w: number, a: number, col = '20,80,40') => { c.save(); c.translate(x, y); c.scale(1, .2); const q = c.createRadialGradient(0, 0, 0, 0, 0, w); q.addColorStop(0, `rgba(${col},${a})`); q.addColorStop(.55, `rgba(${col},${a * .6})`); q.addColorStop(1, `rgba(${col},0)`); c.fillStyle = q; c.beginPath(); c.arc(0, 0, w, 0, 7); c.fill(); c.restore(); };
export const shade = (x: number, y: number, h: number, col = 'rgba(130,30,30,.26)') => { g.fillStyle = col; g.beginPath(); g.ellipse(x, y, h * .23, h * .045, 0, 0, 7); g.fill(); };
function sky(c: C, spots: [number, number, number, number][]) { // 구름: 가로, 세로(화면 비율), 크기, 진하기
  const { W, H } = view, u = min(W, H) / 640; c.fillStyle = lin(c, 0, 0, 0, H, '#58c4f7', '#c9f1ff'); c.fillRect(0, 0, W, H);
  for (const [px, py, z, a] of spots) { const x = px * W, y = py * H, s = z * u; c.globalAlpha = a; c.fillStyle = lin(c, 0, y - 50 * s, 0, y + 38 * s, '#ffffff', '#dcf3ff'); c.beginPath(); for (const [p, q, r] of [[-62, 8, 30], [-22, -14, 42], [28, -6, 36], [66, 12, 26]]) { c.moveTo(x + p * s + r * s, y + q * s); c.arc(x + p * s, y + q * s, r * s, 0, 7); } c.rect(x - 78 * s, y + 6 * s, 156 * s, 32 * s); c.moveTo(x - 76 * s, y + 22 * s); c.arc(x - 76 * s, y + 22 * s, 16 * s, 0, 7); c.moveTo(x + 92 * s, y + 22 * s); c.arc(x + 76 * s, y + 22 * s, 16 * s, 0, 7); c.fill('nonzero'); } c.globalAlpha = 1;
}
/* 둥근 받침대 */
export function drum(x: number, base: number, r: number, h: number, col: string, c: C = g) {
  const e = r * .26, y = base - h; c.fillStyle = col; c.beginPath(); c.ellipse(x, base - e * .3, r, e, 0, 0, PI); c.lineTo(x - r, y); c.lineTo(x + r, y); c.closePath(); c.fill();
  c.fillStyle = 'rgba(190,70,20,.14)'; c.fill(); c.beginPath(); c.ellipse(x, y, r, e, 0, 0, 7); c.fillStyle = col; c.fill(); c.fillStyle = 'rgba(255,255,255,.34)'; c.fill();
}
function title(c: C, s: string, x: number, y: number, px: number, col: string, under: string, al: CanvasTextAlign = 'left') {
  c.font = px + 'px ' + FONT; c.textAlign = al; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = px * .035;
  c.save(); c.shadowColor = 'rgba(20,70,130,.3)'; c.shadowBlur = px * .16 * view.D; c.shadowOffsetY = px * .07 * view.D; c.fillStyle = c.strokeStyle = under; c.fillText(s, x, y + px * .065); c.restore();
  c.strokeStyle = under; c.strokeText(s, x, y + px * .065); c.fillStyle = c.strokeStyle = col; c.fillText(s, x, y); c.strokeText(s, x, y);
}
/* 폭신한 버튼. main은 살짝 숨 쉬듯 움직인다 */
export function pill(label: string, x: number, y: number, w: number, h: number, go: () => void, o: { fill?: string; edge?: string; col?: string; px?: number; main?: boolean; t?: number; draw?: (y: number) => void } = {}) {
  const down = tap(x, y, w, h, () => { sfx.ready(); go(); }, o.main), deep = o.edge ? h * .09 : 0, dy = down ? deep || 2 : 0, z = o.main && !calm && !down ? 1 + .015 * sin((o.t ?? 0) * 4) : 1, r = h * .36;
  g.save(); g.translate(x + w / 2, y + h / 2); g.scale(z, z); g.translate(-w / 2, -h / 2);
  path(2, h * .1, w - 4, h, r); g.fillStyle = 'rgba(30,70,130,.17)'; g.fill(); if (o.edge) box(0, deep, w, h - deep, r, o.edge); box(0, dy, w, h - deep, r, o.fill ?? '#fff');
  if (o.draw) o.draw(dy); else text(label, w / 2, dy + (h - deep) / 2 + 1, o.px ?? h * .46, o.col ?? '#fff', 'center', 0, w - 24); g.restore();
}
export const CORAL = { fill: '#ff6b58', edge: '#e2473d' }, SKY = { fill: BLUE, edge: '#2f62d0' };
export function round(kind: 'back' | 'sound' | 'mute' | 'full', x: number, y: number, go: () => void) {
  const d = tap(x, y, 46, 46, () => { sfx.tick(true); go(); }) ? 2 : 0; g.save(); g.translate(x + 23, y + 23 + d);
  g.fillStyle = 'rgba(30,70,130,.17)'; g.beginPath(); g.arc(0, 4, 21, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, 21, 0, 7); g.fill(); g.strokeStyle = g.fillStyle = kind === 'mute' ? '#9fb0cf' : INK; g.lineWidth = 3.4; g.lineCap = g.lineJoin = 'round'; g.beginPath();
  if (kind === 'back') { g.moveTo(4, -8); g.lineTo(-5, 0); g.lineTo(4, 8); g.stroke(); }
  else if (kind === 'full') { for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { g.moveTo(a * 8, b * 3); g.lineTo(a * 8, b * 8); g.lineTo(a * 3, b * 8); } g.stroke(); }
  else { g.translate(-1, 0); g.moveTo(-10, -3); g.lineTo(-6, -3); g.lineTo(-1, -8); g.lineTo(-1, 8); g.lineTo(-6, 3); g.lineTo(-10, 3); g.closePath(); g.fill(); g.stroke(); g.lineWidth = 2.8; g.beginPath(); if (kind === 'sound') { g.arc(1, 0, 5, -.8, .8); g.moveTo(8, -7); g.arc(1, 0, 10, -.8, .8); } else { g.moveTo(5, -4); g.lineTo(12, 4); g.moveTo(12, -4); g.lineTo(5, 4); } g.stroke(); }
  g.restore();
}
function bubble(s: string, x: number, y: number, px: number) { const w = width(s, px) + px * 1.5, h = px * 1.9, bx = clamp(x - w / 2, 8, view.W - w - 8); path(bx, y - h + 3, w, h, h / 2); g.fillStyle = 'rgba(30,70,130,.17)'; g.fill(); box(bx, y - h, w, h, h / 2, '#fff'); g.beginPath(); g.moveTo(x - px * .45, y - 1); g.lineTo(x + px * .35, y - 1); g.lineTo(x, y + px * .55); g.fill(); text(s, bx + w / 2, y - h / 2 + 1, px, INK, 'center'); }

/* ----- QR ----- */
let qrOf = '', qrPic: HTMLCanvasElement | null = null;
export function qr(url: string) { // QR은 한 번만 그려 둔다
  if (qrOf === url) return qrPic!; const q = qrcode(0, 'M'); q.addData(url); q.make(); const n = q.getModuleCount(), c = document.createElement('canvas'), k = 8; c.width = c.height = (n + 6) * k; const p = c.getContext('2d')!;
  p.fillStyle = '#fff'; p.fillRect(0, 0, c.width, c.height); p.fillStyle = '#000'; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) p.fillRect((x + 3) * k, (y + 3) * k, k, k); qrOf = url; return qrPic = c;
}

/* ----- 섬 운동장. 원점은 섬 가운데, 단위는 1280x640 그림 기준 ----- */
const HOP = (rx: number, ry: number) => (c: C, y = 0) => { const r = ry * .98; c.beginPath(); c.moveTo(-rx + r, y - ry); c.arcTo(rx, y - ry, rx, y + ry, r); c.arcTo(rx, y + ry, -rx, y + ry, r); c.arcTo(-rx, y + ry, -rx, y - ry, r); c.arcTo(-rx, y - ry, rx, y - ry, r); c.closePath(); };
function island(c: C) {
  c.save(); c.translate(0, 235); c.scale(1, .1); const q = c.createRadialGradient(0, 0, 100, 0, 0, 480); q.addColorStop(0, 'rgba(30,90,150,.4)'); q.addColorStop(1, 'rgba(30,90,150,0)'); c.fillStyle = q; c.fillRect(-500, -500, 1000, 1000); c.restore();
  for (let k = 74; k >= 0; k -= 1) { const d = max(0, k - 26); HOP(462 - d * .8, 188 - d * .5)(c, k); c.fillStyle = k > 60 ? '#b9764f' : k > 26 ? '#cf8a5e' : '#5fbf5b'; c.fill(); }
  HOP(462, 188)(c); c.fillStyle = lin(c, -460, -180, 460, 180, '#a5ea86', '#79d568'); c.fill();
  HOP(404, 150)(c, 5); c.fillStyle = 'rgba(40,110,50,.35)'; c.fill(); HOP(404, 150)(c); c.fillStyle = lin(c, 0, -150, 0, 150, '#ff9a78', '#ff7459'); c.fill();
  for (let i = 1; i < 5; i++) { HOP(404 - i * 27, 150 - i * 15)(c); c.lineWidth = 2.6; c.strokeStyle = 'rgba(255,255,255,.9)'; c.stroke(); }
  HOP(269, 75)(c); c.fillStyle = '#58b554'; c.fill(); HOP(269, 75)(c, 4); c.save(); c.clip(); c.fillStyle = '#93e07b'; c.fillRect(-300, -100, 600, 200); c.fillStyle = '#83d56d'; for (let x = -300; x < 320; x += 84) { c.beginPath(); c.moveTo(x, 90); c.lineTo(x + 42, 90); c.lineTo(x + 72, -90); c.lineTo(x + 30, -90); c.fill(); } c.restore();
  const tree = (x: number, y: number, s: number, col: string) => { blot(c, x + 10 * s, y, 34 * s, .3); c.fillStyle = '#a8693f'; c.fillRect(x - 5 * s, y - 28 * s, 10 * s, 28 * s); for (const [dy, r] of [[-44, 27], [-70, 20]]) { const k = c.createRadialGradient(x - 9 * s, y + dy * s - 11 * s, 0, x - 9 * s, y + dy * s - 11 * s, r * 2 * s); k.addColorStop(0, '#a6ee9a'); k.addColorStop(.6, col); k.addColorStop(1, '#2f9a4e'); c.fillStyle = k; c.beginPath(); c.arc(x, y + dy * s, r * s, 0, 7); c.fill(); } };
  tree(-360, -95, 1, '#46b85c'); tree(-408, -50, .85, '#3fae66'); tree(345, -117, .8, '#3fae66'); tree(390, -75, 1.05, '#46b85c');
  c.strokeStyle = '#fff'; c.lineWidth = 5; c.lineCap = 'round'; for (const x of [-200, -60, 80, 220]) { const y = Math.abs(x - 10) > 100 ? -169 : -178; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - 78); c.stroke(); }
  blot(c, 0, 46, 150, .35); drum(-80, 46, 40, 40, '#d5deee', c); drum(80, 46, 40, 31, '#ffab74', c); drum(0, 52, 42, 64, '#ffc331', c);
  c.font = '28px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff'; c.fillText('2', -80, 36); c.fillText('3', 80, 40); c.fillText('1', 0, 30);
}
/* 트랙 위의 자리. p는 한 바퀴 안의 위치(0~1) */
function onTrack(p: number, lane: number): [number, number, boolean] {
  const rx = 390 - lane * 27, r = 142 - lane * 15, a = rx - r, all = 4 * a + 2 * PI * r; let d = ((p % 1 + 1) % 1) * all;
  if (d < 2 * a) return [-a + d, r, false]; d -= 2 * a; if (d < PI * r) { const q = PI / 2 - d / r; return [a + cos(q) * r, sin(q) * r, q < 0]; } d -= PI * r;
  if (d < 2 * a) return [a - d, -r, true]; d -= 2 * a; const q = -PI / 2 - d / r; return [-a + cos(q) * r, sin(q) * r, q > -PI];
}
const PACK: [string, number, number][] = [['easy', 0, .02], ['champ', 1, .13], ['bolt', 0, .27], ['steady', 1, .47], ['hop', 0, .6], ['turtle', 2, .82]];
const TALK: [string, string][] = [['bolt', '나 잡아 봐라!'], ['hop', '깡충! 깡충!'], ['turtle', '같이 가~'], ['champ', '한 판 어때?'], ['easy', '천천히 가자~']];
export function drawTitle(h: Home) {
  const { W, H, l, r, t, b } = view, land = W > H, ck = h.clock, dt = clamp(ck - last, 0, .1); last = ck; boost = max(0, boost - dt * .8); dist += dt * (calm ? .3 : 1 + boost * 2.2);
  const s = land ? min(H / 640, W / 1220) * (W / H < 1.6 ? 1.02 : 1) : min(W / 860, H / 1350), cx = land ? W * .985 - 470 * s - r * .5 : W / 2, cy = land ? H * .615 : t + H * .455, px = land ? min(150 * s, W * .118) : min(W * .24, H * .125);
  scene('title', c => {
    sky(c, land ? [[.09, .55, 1.1, .7], [.93, .4, 1.3, .8], [.8, .13, .7, .6], [.05, .98, 1.7, .95], [.97, 1, 1.8, .95]] : [[.12, .1, .8, .6], [.9, .3, .9, .7], [.1, .58, 1.2, .85], [.92, .66, 1.3, .9]]);
    c.save(); c.translate(cx, cy); c.scale(s, s); island(c); c.restore();
    if (land) { const x = l + 30; title(c, '와다다', x, t + px * .78, px, '#ffffff', '#a3d8f5'); title(c, '올림픽', x + 2, t + px * 1.66, px * .8, '#ffdf4f', '#f0a024'); }
    else { title(c, '와다다', W / 2, t + 54 + px * .6, px, '#ffffff', '#a3d8f5', 'center'); title(c, '올림픽', W / 2, t + 54 + px * 1.5, px * .8, '#ffdf4f', '#f0a024', 'center'); }
  });
  // 펄럭이는 깃발
  g.save(); g.translate(cx, cy); g.scale(s, s); [-200, -60, 80, 220].forEach((x, i) => { const y = (Math.abs(x - 10) > 100 ? -169 : -178) - 78, w = calm ? 0 : sin(ck * 5 + i) * 5; g.fillStyle = ['#ffcb3d', '#ff6b5a', '#5b8cff', '#ffcb3d'][i]; g.beginPath(); g.moveTo(x + 2, y); g.quadraticCurveTo(x + 24, y - 9 + w, x + 46, y + 4 - w); g.lineTo(x + 46, y + 30 - w); g.quadraticCurveTo(x + 24, y + 19 + w, x + 2, y + 28); g.fill(); }); g.restore();
  // 뒤에 있는 아이부터 그린다. 시상대는 가운데
  const say = TALK[floor(ck / 2.8) % TALK.length]; let mouth: [number, number] | null = null; const k = land ? 1 : 1.12;
  const kids = PACK.map(([id, lane, p], i) => { const [x, y, back] = onTrack(p + dist * .05 + sin(ck * .7 + i * 2) * .008, lane); return { id, x: cx + x * s, y: cy + y * s, back, h: (103 + y * .13) * s * k, i }; }).sort((a, q) => a.y - q.y);
  const run = (v: typeof kids[0]) => { shade(v.x, v.y, v.h); athlete(npc(v.id).look, v.x, v.y, v.h, 'run', dist * 11 + v.i * 1.7, 'joy', v.back); if (v.id === say[0]) mouth = [v.x, v.y - v.h * 1.12]; };
  kids.filter(v => v.y < cy).forEach(run);
  const hop = boost * 26 * Math.abs(sin(ck * 9)); athlete(npc('clumsy').look, cx - 80 * s, cy + 8 * s, 92 * s * k, 'cheer', ck * 4 + 1, 'joy'); athlete(npc('zip').look, cx + 80 * s, cy + 17 * s, 92 * s * k, 'cheer', ck * 4 + 2.2, 'joy'); athlete(myLook(), cx, cy - (10 + hop) * s, 132 * s * k, 'cheer', ck * (4 + boost * 3), 'joy');
  kids.filter(v => v.y >= cy).forEach(run); if (mouth && ck % 2.8 > .4) bubble(say[1], mouth[0], mouth[1], land ? clamp(H * .038, 14, 18) : 16);
  for (const w of words) { w.life -= dt; g.save(); g.globalAlpha = clamp(w.life * 3, 0, 1); g.translate(w.x, w.y - (.7 - w.life) * H * .2); g.rotate(w.r); const z = 1 + max(0, w.life - .55) * 4; g.scale(z, z); text(w.s, 0, 0, land ? H * .11 : 52, '#fff', 'center', 8); g.restore(); } words = words.filter(w => w.life > 0);
  // 버튼
  const mine = (w: number, hh: number) => (dy: number) => { const q = hh * .4; g.save(); g.beginPath(); g.arc(q + hh * .14, dy + hh / 2, q, 0, 7); g.fillStyle = '#ffe27a'; g.fill(); g.clip(); athlete(myLook(), q + hh * .08, dy + hh * 1.72, hh * 1.66, 'stand', 0, 'joy'); g.restore(); const x = q * 2 + hh * .3; text(save.nick || '내 선수', x, dy + hh / 2 + 1, clamp(hh * .4, 18, 24), INK, 'left', 0, w - x - 66); text('꾸미기', w - 14, dy + hh / 2 + 1, 15, '#ff5a4c', 'right'); };
  // 우리 반에 들어온 기기는 여러 아이가 쓰므로, 누구인지 바꾸는 버튼과 꾸미기를 나눈다
  const who = (x: number, y: number, w: number, hh: number) => {
    if (!klass.on) { pill('', x, y, w, hh, () => h.go('locker'), { draw: mine(w, hh) }); return; } const w2 = clamp(w * .33, 66, 110), w1 = w - w2 - 8, q = hh * .36, f = clamp(hh * .4, 17, 23), out = klass.ask || klass.guest;
    pill('', x, y, w1, hh, () => { klass.letGo(); h.go('who'); }, { draw: dy => { if (!out) { g.save(); g.beginPath(); g.arc(q + hh * .12, dy + hh / 2, q, 0, 7); g.fillStyle = '#ffe27a'; g.fill(); g.clip(); athlete(myLook(), q + hh * .06, dy + hh * 1.72, hh * 1.66, 'stand', 0, 'joy'); g.restore(); } const a = out ? 14 : q * 2 + hh * .24; text(klass.ask ? '나는 누구?' : klass.guest ? '손님' : save.nick, a, dy + hh / 2 + 1, f, INK, 'left', 0, w1 - a - 24); text('▾', w1 - 12, dy + hh / 2 + 1, 17, '#ff5a4c', 'right'); } });
    pill('꾸미기', x + w1 + 8, y, w2, hh, () => h.go('locker'), { col: '#ff5a4c', px: 17 });
  };
  if (land) {
    const x = l + 28, w = clamp(W * .245, 196, 270), f = !!h.friends, gap = 9, free = H - b - 14 - (t + px * 2.16), n = f ? 3.05 : 2.05, u = clamp((free - gap * (f ? 2 : 1)) / n, 42, 66); let y = H - b - 16 - u * n - gap * (f ? 2 : 1);
    pill(f ? '혼자하기' : '출발!', x, y, w, u * 1.15, () => h.go(h.sports.length > 1 ? 'sports' : 'pick'), { ...CORAL, main: true, t: ck, px: u * .5 }); y += u * 1.15 + gap;
    if (h.friends) { pill('함께하기', x, y, w, u, h.friends, { ...SKY, px: u * .46 }); y += u + gap; }
    who(x, y, w, u * .9);
  } else {
    const x = W * .1, w = W * .8; let y = H - b - 20 - 62 - 12 - 84 - (h.friends ? 84 : 0);
    pill(h.friends ? '혼자하기' : '출발!', x, y, w, 84, () => h.go(h.sports.length > 1 ? 'sports' : 'pick'), { ...CORAL, main: true, t: ck, px: 36 }); y += 94; if (h.friends) { pill('함께하기', x, y, w, 74, h.friends, { ...SKY, px: 31 }); y += 84; } who(x, y, w, 62);
  }
  const top = t + 10; round(save.sound ? 'sound' : 'mute', W - r - 56 - (h.full ? 52 : 0), top, h.sound); if (h.full) round('full', W - r - 56, top, h.full); classPill(h, W - r - 64 - (h.full ? 52 : 0), top);
}

/* ----- 종목 고르기: 종목이 늘면 카드가 줄지어 늘어난다 ----- */
export function drawSports(h: Home) {
  const list = h.room ? h.sports.filter(s => s.board) : h.sports; const { W, H, l, r, t, b } = view, land = W > H, ck = h.clock, n = list.length; scene('pick', c => sky(c, CLOUDS)); round('back', l + 10, t + 10, () => h.go(h.room ? 'lobby' : 'title')); text(h.room ? '다 같이 뭐 할까?' : '어떤 종목을 할래?', W / 2, t + 36, land ? clamp(H * .095, 32, 46) : 34, '#fff', 'center', 8, W - 130);
  const cols = land ? (n > 4 ? Math.ceil(n / 2) : n) : n > 3 ? 2 : 1, lines = Math.ceil(n / cols), pad = land ? max(l, r) + 20 : 20, gap = land ? 18 : 20, y0 = t + (land ? H * .24 : 96), free = H - y0 - b - 24, cw = min((W - pad * 2 - gap * (cols - 1)) / cols, land ? 330 : 460), ch = min((free - gap * (lines - 1)) / lines, 300), x0 = (W - cw * cols - gap * (cols - 1)) / 2, oy = max(0, (free - ch * lines - gap * (lines - 1)) / 2);
  list.forEach((s, i) => {
    const x = x0 + (i % cols) * (cw + gap), y = y0 + oy + floor(i / cols) * (ch + gap), on = h.sport.id === s.id, down = tap(x, y, cw, ch, () => { h.choose(s.id); h.go(h.room ? 'lobby' : 'pick'); }, on), z = down ? .97 : 1, up = on && !calm ? sin(ck * 4) * 3 : 0, foot = clamp(ch * .27, 44, 74), fh = ch - foot - 8;
    g.save(); g.translate(x + cw / 2, y + ch / 2 + up); g.scale(z, z); g.translate(-cw / 2, -ch / 2); path(4, 10, cw - 8, ch, 28); g.fillStyle = 'rgba(30,70,130,.17)'; g.fill(); if (on) box(-5, -5, cw + 10, ch + 10, 32, '#ff6b58'); box(0, 0, cw, ch, 27, '#fff');
    path(8, 8, cw - 16, fh, 21); g.fillStyle = lin(g, 0, 8, 0, fh, s.colors[0], s.colors[1]); g.fill(); g.save(); g.clip(); const wet = s.id === 'swim', kh = min(fh * (wet ? 1.05 : .86), cw * .7), fy = wet ? 8 + fh * .5 + kh * .55 : fh - 2;
    if (s.id === 'bar') { const by = 8 + fh * .16, bh = fh * .78, a = calm ? .3 : sin(ck * 2.6) * .75; g.strokeStyle = '#fff'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); for (const q of [-1, 1]) { g.moveTo(cw / 2 + q * cw * .36, by); g.lineTo(cw / 2 + q * cw * .36, fh + 20); } g.stroke(); g.strokeStyle = '#ff6b58'; g.beginPath(); g.moveTo(cw * .1, by); g.lineTo(cw * .9, by); g.stroke(); g.save(); g.translate(cw / 2, by); g.rotate(-a); athlete(myLook(), 0, bh, bh, 'hang', (clamp(floor(4 + cos(ck * 2.6) * 4), 0, 8) + .5) / 16 * PI * 2, 'joy', false, 'bar'); g.restore(); }
    else { if (!wet) shade(s.art ? cw * .3 : cw / 2, fy, kh, 'rgba(120,40,20,.22)'); s.art?.(cw, fh + 8, calm ? 1 : ck); athlete(myLook(), s.art ? cw * .3 : cw / 2, fy, kh, s.pose, s.ph ? s.ph(calm ? 1 : ck) : calm ? 1 : ck * (wet ? 5 : 10), 'joy', false, s.kit); }
    if (wet) { g.fillStyle = 'rgba(56,182,234,.8)'; g.beginPath(); g.moveTo(0, fh + 9); for (let k = 0; k <= 24; k++) g.lineTo(cw * k / 24, 8 + fh * .5 + kh * .09 + sin(k * .9 + ck * 3) * 3); g.lineTo(cw, fh + 9); g.fill(); } g.restore();
    text(s.name, cw / 2, 8 + fh + foot / 2 + 1, clamp(foot * .46, 20, 32), INK, 'center', 0, cw - 24); [...rec(s.id).badges].sort().slice(-3).forEach((k, i, l) => medal(cw - 30 - (s.levels ? l.length - 1 - i : 2 - k) * 32, 42, 12, MEDAL[k])); g.restore();
  });
}

/* ----- 상대 고르기 ----- */
const CLOUD_ROOM: [number, number, number, number][] = [[.1, .3, 1, .6], [.92, .24, 1.1, .7], [.04, .95, 1.6, .9], [.6, 1, 1.5, .85], [.98, .92, 1.5, .9]];
/** 친구들과 만나는 화면의 하늘 배경 */
export const roomSky = () => scene('room', c => sky(c, CLOUD_ROOM));
const RIVALS: { line: string; a: string; b: string }[] = [
  { line: '가볍게 한 판!', a: '#c6f3a6', b: '#7fd76b' },
  { line: '제대로 붙자!', a: '#b4dcff', b: '#69a5ff' },
  { line: '챔피언 나와라!', a: '#ffeb9c', b: '#ffbf3b' }
];
/** 다섯 단계 종목의 4, 5단계 카드 */
const MORE: typeof RIVALS = [{ line: '', a: '#b9f3ea', b: '#3fbfb0' }, { line: '', a: '#e3c8ff', b: '#9a5be0' }];
const MEDAL = ['#e59a63', '#c3cee2', '#ffc331', '#6fd8ea', '#c48bff'];
function medal(x: number, y: number, r: number, col: string) { g.fillStyle = '#ff6b58'; g.beginPath(); g.moveTo(x - r * .75, y - r * 1.7); g.lineTo(x + r * .75, y - r * 1.7); g.lineTo(x + r * .3, y); g.lineTo(x - r * .3, y); g.fill(); g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = col; g.fill(); g.lineWidth = 3; g.strokeStyle = '#fff'; g.stroke(); text('1', x, y + 1, r * 1.1, '#fff', 'center'); }
const CLOUDS: [number, number, number, number][] = [[.1, .3, 1, .6], [.88, .22, 1.2, .7], [.02, .95, 1.7, .9], [.98, .98, 1.8, .9]];
export function drawPick(h: Home) {
  const { W, H, l, t, b } = view, land = W > H, ck = h.clock, sp = h.sport, mine = rec(sp.id), L = sp.levels, n0 = L?.length ?? 3; scene('pick', c => sky(c, CLOUDS)); round('back', l + 10, t + 10, () => h.go(h.sports.length > 1 ? 'sports' : 'title'));
  const M = sp.moves, mh = M && !land ? 58 : 0; // 기술이 있는 종목은 연습과 기술 고르기로 가는 버튼
  text(sp.ask, land && M ? (l + 60 + W - view.r - 12 - clamp(W * .15, 104, 150) * (M.pick ? 2 : 1) - 20) / 2 : W / 2, t + 36, land && !M ? clamp(H * .095, 32, 46) : land ? clamp(H * .08, 28, 42) : 38, '#fff', 'center', 8, land && M ? W * .42 : W - 130);
  if (sp.rules) { // 규칙 고르기. 넓은 화면은 오른쪽 위, 좁은 화면은 제목 아래
    const now = mine.rule ?? 0, bw = land ? clamp(W * .13, 96, 150) : (W - 48) / 2, bx = land ? W - view.r - 14 - bw * 2 - 6 : 21, by = t + (land ? 14 : 62); box(bx - 4, by - 4, bw * 2 + 14, 48, 22, '#fff', 3); sp.rules.names.forEach((s, i) => button(s, bx + i * (bw + 6), by, bw, 40, () => { mine.rule = i; store(); sfx.tick(i > 0); }, { px: 18, fill: now === i ? '#ff6b58' : '#fff', col: now === i ? '#fff' : '#7d90b8' })); text(sp.rules.lines[now], land ? W - view.r - 18 : W / 2, by + 58, 16, '#fff', land ? 'right' : 'center', 5, land ? W * .42 : W - 40);
  }
  const pad = land ? max(l + 20, W * .05) : 20, y0 = t + (land ? max(H * .24, sp.rules ? 104 : 0) : sp.rules ? 154 : 106) + mh, all = min(H - y0 - b - 22, land ? 460 : 690), gap = (land ? W * .026 : 32) * (L ? .55 : 1), cw = land ? (W - pad * 2 - gap * (n0 - 1)) / n0 : W - pad * 2, ch = land ? min(all, L ? cw * 1.75 : all) : (all - gap * (n0 - 1)) / n0, oy = (H - y0 - b - 22 - (land ? ch : all)) / 2;
  (L ? [...RIVALS, ...MORE] : RIVALS).forEach((v0, i) => { const v = L ? { ...v0, line: L[i].line } : v0;
    const x = land ? pad + i * (cw + gap) : pad, y = y0 + oy + (land ? 0 : i * (ch + gap)), on = mine.stage === i, S = L ? { name: land ? L[i].word : L[i].name + ' ' + L[i].word } : STAGES[i], down = tap(x, y, cw, ch, () => { mine.stage = i; store(); h.go('race'); }, on), z = down ? .97 : 1, up = on && !calm ? sin(ck * 4) * 3 : 0;
    g.save(); g.translate(x + cw / 2, y + ch / 2 + up); g.scale(z, z); g.translate(-cw / 2, -ch / 2);
    path(4, 12, cw - 8, ch, 30); g.fillStyle = 'rgba(30,70,130,.17)'; g.fill(); if (on) box(-5, -5, cw + 10, ch + 10, 33, '#ff6b58'); box(0, 0, cw, ch, 28, '#fff');
    const fh = land ? ch * .66 : ch - 16, fx = land ? 8 : cw * .47, fw = land ? cw - 16 : cw * .53 - 8; path(fx, 8, fw, fh, 22); g.fillStyle = lin(g, 0, 8, 0, fh, v.a, v.b); g.fill(); g.save(); g.clip(); g.fillStyle = 'rgba(255,255,255,.3)'; g.beginPath(); g.ellipse(fx + fw / 2, fh + 8, fw * .75, fh * .3, 0, 0, 7); g.fill(); g.restore();
    const foot = land ? fh - 8 : fh - 6, who = sp.rivals[i], n = who.length, kh = land ? min(ch * .68, cw * (n === 1 ? .95 : .78)) : ch * .98;
    who.forEach((face, k) => { const kk = kh * (n === 1 ? 1.06 : 1), ax = fx + fw / 2 + (n === 1 ? 0 : (k - .5) * kk * .47); shade(ax, foot, kk, 'rgba(40,60,120,.2)'); athlete(face, ax, foot, kk, i === 0 ? 'stand' : n === 1 || sp.id !== 'run' ? 'cheer' : 'run', n === 1 || sp.id !== 'run' ? ck * 4 + k * 2 : ck * 10 + k * 2, i === 1 ? 'go' : 'joy', false, sp.kit); });
    if (land) { const m = (fh + 8 + ch) / 2, p = clamp(ch * .115, 22, 36); text(S.name, cw / 2, m - p * .45, p, INK, 'center'); text(v.line, cw / 2, m + p * .6, clamp(p * .62, 15, 21), '#7d90b8', 'center', 0, cw - 20); }
    else { text(S.name, 24, ch * .38, L ? min(28, ch * .3) : 38, INK, 'left', 0, L ? cw * .47 - 34 : cw * .42); text(v.line, 24, ch * .68, L ? 17 : 20, '#7d90b8', 'left', 0, L ? cw * .47 - 34 : cw * .42); }
    if (L && land) { box(14, 16, 58, 30, 15, '#fff'); text(L[i].name, 43, 32, 17, INK, 'center'); }
    if (mine.badges.includes(i)) medal(land || L ? cw - 34 : cw * .4, land ? 42 : L ? 40 : ch * .3, 15, MEDAL[i]);
    g.restore();
  });
  if (M) { const n = M.pick ? 2 : 1, bw = land ? clamp(W * .15, 104, 150) : (W - 40 - 10 * (n - 1)) / n, bh = land ? 46 : 50, y = land ? t + 11 : t + 66, x1 = W - view.r - (land ? 12 : 20); pill('연습모드', x1 - bw, y, bw, bh, () => h.go('drill'), { ...SKY, px: 20 }); if (M.pick) pill('기술 고르기', x1 - bw * 2 - 10, y, bw, bh, () => h.go('moves'), { fill: '#ffcb3d', edge: '#e89f1c', col: INK, px: 20 }); }
}

/* ----- 내 선수 꾸미기 -----
   처음에는 별명과 몸(성별, 머리, 키, 체형)만 고른다. 옷, 액세서리, 운동화는 나중에 '옷' 쪽에서. 모두 겉모습일 뿐 실력은 같다 */
export interface Slot { x: number; y: number; w: number; h: number }
let hopTill = 0, tab = 0, hairSet = false;
export function drawLocker(h: Home): Slot {
  const { W, H, l, r, t, b } = view, land = W > H, ck = h.clock, cx = land ? l + (W - l) * .24 : W / 2, kh = land ? H * .54 : min(H * .24, 250), foot = land ? H * .82 : t + 76 + kh * 1.12, L = save.look; if (h.first) tab = 0;
  scene('locker', c => { sky(c, CLOUDS); blot(c, cx, foot + kh * .2, kh * .55, .3, '30,90,150'); drum(cx, foot + kh * .2, kh * .42, kh * .17, '#ffc331', c); });
  athlete(myLook(), cx, foot + kh * .03, kh, ck < hopTill ? 'cheer' : 'stand', ck * 9, 'joy');
  if (h.first) { if (klass.making) round('back', l + 10, t + 10, () => { klass.letGo(); h.go('who'); }); if (!klass.on) button('선생님이에요', l + 12, t + 58, 112, 40, h.teach, { px: 17, fill: '#fff' }); text('내 선수 만들기', land ? cx + (klass.making ? 20 : 0) : W / 2, t + 34, 30, '#fff', 'center', 9, land ? W * .36 : W - 130); }
  else { round('back', l + 10, t + 10, h.done); ['몸', '옷'].forEach((s, i) => button(s, l + 68 + i * 88, t + 11, 80, 44, () => { tab = i; sfx.tick(true); }, { px: 21, fill: tab === i ? '#ff6b58' : '#fff', col: tab === i ? '#fff' : INK })); }
  const m = 16, x = (land ? W * .47 : 14) + m, w = min(W - r - 14 - m - x, 460), n = 7, gap = 6, s = min(52, (w - gap * (n - 1)) / n), step = land ? min(s + 9, (H - 172) / 3) : s + 11, need = 46 + 10 + step * 3 + 58, top = land ? (H - need) / 2 : min(foot + kh * .36, H - b - need - 24);
  box(x - m, top - m + 2, w + m * 2, need + m * 2 - 4, 30, '#fff', 6);
  const ch = () => { store(); hopTill = h.clock + .8; sfx.ding(hits++ % 24); }, one = min(s, step - 7);
  const tiles = (row: number, count: number, now: number, set: (i: number) => void, art: (i: number, x: number, y: number, w: number) => void, x0 = x, tw = s) => { for (let i = 0; i < count; i++) {
    const tx = x0 + i * (tw + gap), ty = top + 56 + row * step, on = i === now, d = tap(tx, ty, tw, step, () => { set(i); ch(); }) ? 2 : 0; if (on) box(tx - 3, ty + d - 3, tw + 6, one + 6, 17, '#ff6b58'); box(tx, ty + d, tw, one, 14, on ? '#ffe9b0' : '#eaf3fd'); g.save(); g.clip(); art(i, tx, ty + d, tw); g.restore(); } };
  const face = (o: Partial<Look>, a: number, c: number) => athlete({ ...myLook(), acc: 0, tall: 1, ...o }, a + s * .46, c + one * (o.acc === 4 || o.acc === 6 ? 2.2 : 2.05), one * 1.82, 'stand', 0, 'joy');
  if (tab === 0) {
    const half = (w - gap) / 2, third = (half - 8 - gap * 2) / 3, f = min(19, one * .4);
    tiles(0, 2, L.sex, i => { L.sex = i; if (h.first && !hairSet) L.hair = i ? 4 : 0; }, (i, a, c, tw) => { face({ girl: i === 1, hair: i ? 4 : 0 }, a + tw * .16, c); text(i ? '여자' : '남자', a + tw * .62, c + one / 2 + 1, f * 1.1, INK, 'center'); }, x, half);
    tiles(1, HAIRS.length, L.hair, i => { L.hair = i; hairSet = true; }, (i, a, c) => face({ hair: i }, a, c));
    const whole = (o: Partial<Look>, a: number, c: number, tw: number, k: number) => athlete({ ...myLook(), acc: 0, tall: 1, ...o }, a + tw / 2, c + one * .95, one * k, 'stand', 0, 'joy');
    tiles(2, 3, L.tall, i => { L.tall = i; }, (i, a, c, tw) => whole({}, a, c, tw, [.52, .66, .8][i]), x, third); tiles(2, 3, L.build, i => { L.build = i; }, (i, a, c, tw) => whole({ build: i }, a, c + one * .42, tw, 1.18), x + w - third * 3 - gap * 2, third);
  } else {
    tiles(0, SHIRTS.length, L.col, i => { L.col = i; }, (i, a, c) => { g.fillStyle = g.strokeStyle = SHIRTS[i]; const q = s / 2; g.lineWidth = 4; g.lineJoin = 'round'; g.beginPath(); for (const [p, v] of [[-.15, -.3], [-.34, -.17], [-.26, -.02], [-.18, -.05], [-.18, .3], [.18, .3], [.18, -.05], [.26, -.02], [.34, -.17], [.15, -.3], [0, -.2]]) g.lineTo(a + q + p * one, c + one / 2 + v * one); g.closePath(); g.stroke(); g.fill(); });
    tiles(1, ACCS.length, L.acc, i => { L.acc = i; }, (i, a, c) => { if (i === 5) athlete({ ...myLook(), acc: 5, tall: 1 }, a + s * .62, c + one * 1.35, one * 1.55, 'stand', 0, 'joy'); else if (i) face({ acc: i }, a, c); else { g.strokeStyle = '#9fb0cf'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(a + s * .34, c + one * .34); g.lineTo(a + s * .66, c + one * .66); g.moveTo(a + s * .66, c + one * .34); g.lineTo(a + s * .34, c + one * .66); g.stroke(); } });
    tiles(2, SHOES.length, L.shoe, i => { L.shoe = i; }, (i, a, c) => { g.save(); g.translate(a + s * .4, c + one * .5); g.scale(one * 4.6, one * 4.6); g.beginPath(); g.moveTo(-.045, -.03); g.quadraticCurveTo(0, -.045, .03, -.028); g.quadraticCurveTo(.06, -.008, .098, .002); g.quadraticCurveTo(.118, .016, .108, .036); g.lineTo(-.05, .036); g.quadraticCurveTo(-.062, 0, -.045, -.03); g.closePath(); g.lineWidth = .012; g.lineJoin = 'round'; g.strokeStyle = '#8fa3c8'; g.stroke(); g.fillStyle = SHOES[i]; g.fill(); g.lineCap = 'round'; g.lineWidth = .014; g.strokeStyle = '#ff7a5c'; g.beginPath(); g.moveTo(-.046, .031); g.lineTo(.102, .031); g.stroke(); g.restore(); });
  }
  const by = top + 56 + step * 3, any = () => { const o = anyLook(); Object.assign(L, tab ? { col: o.col, acc: o.acc, shoe: o.shoe } : { hair: o.hair, tall: o.tall, build: o.build }); hairSet = true; ch(); };
  pill('아무거나!', x, by, w * .43, 56, any, { ...SKY, px: 22 }); pill('좋았어!', x + w * .43 + 10, by, w * .57 - 10, 56, h.done, { ...CORAL, main: true, t: ck, px: 25 });
  const k = klass.kid; if (k?.ok) { box(x, top, w, 46, 23, '#eaf3fd'); text(k.name, x + w / 2, top + 24, 21, INK, 'center'); } return { x, y: top, w, h: k?.ok ? 0 : 46 };
}
