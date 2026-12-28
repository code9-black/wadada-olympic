/* 처음 만나는 화면들: 타이틀 → 상대 고르기, 내 선수 꾸미기.
   설명 글 대신 움직임과 그림으로 보여 준다. 아직 없는 종목이나 기능은 보여 주지 않는다 */
import { NPCS, STAGES, clamp } from './rules.ts';
import { ACCS, HAIRS, INK, SHIRTS, drawAthlete, type Face, type Look, type Pose } from './athlete.ts';
import { save, store, myLook } from './save.ts';
import { sfx } from './sound.ts';
import { g, view, text, width, box, athlete, tap, SUN, TRACK, BLUE } from './screen.ts';

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const { sin, cos, PI, floor, max, min } = Math;
const npc = (id: string) => NPCS.find(n => n.id === id)!;
export interface Home { clock: number; crowd: HTMLCanvasElement[]; go(to: 'title' | 'pick' | 'locker' | 'race' | 'friends' | 'join' | 'lobby'): void; done(): void; sound(): void; full: (() => void) | null }

/* ----- 화면을 두드리면 내 선수가 와다다 달려 나간다 ----- */
let boost = 0, dist = 0, last = 0, words: { x: number; y: number; r: number; life: number; s: string }[] = [], hits = 0;
export function dash(x?: number, y?: number) {
  const { W, H } = view, land = W > H; boost = min(1, boost + .3); hits++; sfx.step(hits % 2 === 0); sfx.ding(min(20, hits % 24));
  words.push({ x: x !== undefined ? x + (Math.random() - .5) * 90 : W * (land ? .12 + Math.random() * .3 : .15 + Math.random() * .6), y: y ?? H * (.45 + Math.random() * .25), r: (Math.random() - .5) * .5, life: .7, s: ['와!', '다!', '다!'][(hits - 1) % 3] });
}

/* ----- 함께 쓰는 그림 ----- */
/* 햇살처럼 퍼지는 줄무늬 */
export function burst(cx: number, cy: number, a: string, b: string, t: number) {
  const { W, H } = view, R = W + H, n = 14; g.fillStyle = a; g.fillRect(0, 0, W, H); g.fillStyle = b; g.beginPath();
  for (let i = 0; i < n; i++) { const q = (i / n) * PI * 2 + (calm ? 0 : t * .12); g.moveTo(cx, cy); g.lineTo(cx + cos(q) * R, cy + sin(q) * R); g.lineTo(cx + cos(q + PI / n) * R, cy + sin(q + PI / n) * R); } g.fill();
}
/* 한 글자씩 통통 튀는 두꺼운 글자 */
function logo(s: string, x: number, y: number, px: number, col: string, t: number, arc = .05) {
  const ws = [...s].map(c => width(c, px) * .97), all = ws.reduce((p, w) => p + w, 0); let at = x - all / 2;
  const spots = [...s].map((c, i) => { const mx = at + ws[i] / 2, k = (mx - x) / all * 2; at += ws[i]; const hop = calm ? 0 : max(0, sin(t * 5 - i * .55)) ** 6; return { c, x: mx, y: y + k * k * px * .16 - hop * px * .14, r: k * arc * 2.4 }; });
  // 글자의 두께와 테두리는 한 번만 그려 두고, 뒤쪽 테두리를 모두 찍은 다음 앞 글자를 찍는다
  for (const front of [false, true]) for (const p of spots) { const c = letter(p.c, px, col, front), k = 1 / view.D; g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.drawImage(c, -c.width * k / 2, -c.height * k / 2, c.width * k, c.height * k); g.restore(); }
}
const letters = new Map<string, HTMLCanvasElement>();
function letter(c: string, px: number, col: string, front: boolean) {
  const id = [c, px.toFixed(1), col, front, view.D, width(c, 100).toFixed(1)].join(); let pic = letters.get(id); if (pic) return pic;
  if (letters.size > 40) letters.clear();
  pic = document.createElement('canvas'); pic.width = pic.height = Math.ceil(px * 1.7 * view.D); const q = pic.getContext('2d')!; q.translate(pic.width / 2, pic.height / 2); q.scale(view.D, view.D);
  q.font = px + 'px JuaLite,Jua,sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.lineJoin = 'round';
  if (!front) { q.strokeStyle = INK; q.lineWidth = px * .36; q.strokeText(c, 0, px * .1); q.strokeText(c, 0, 0); }
  else { q.strokeStyle = '#fff'; q.lineWidth = px * .1; q.strokeText(c, 0, 0); q.fillStyle = col === SUN ? '#d98a00' : '#8d1f0c'; q.fillText(c, 0, px * .045); q.fillStyle = col; q.fillText(c, 0, 0); }
  letters.set(id, pic); return pic;
}
/* 두툼한 오락실 버튼 */
export function arcade(label: string, x: number, y: number, w: number, h: number, go: () => void, o: { fill?: string; edge?: string; col?: string; px?: number; main?: boolean; t?: number } = {}) {
  const deep = h * .13, down = tap(x, y, w, h, () => { sfx.ready(); go(); }, o.main), dy = down ? deep * .8 : 0, z = o.main && !calm && !down ? 1 + .025 * sin((o.t ?? 0) * 6) : 1;
  g.save(); g.translate(x + w / 2, y + h / 2); g.scale(z, z); g.translate(-w / 2, -h / 2);
  box(-4, -4, w + 8, h + 8, h, INK); box(0, deep, w, h - deep, h, o.edge ?? '#9c2508'); box(0, dy, w, h - deep, h, o.fill ?? '#ff4a26');
  g.save(); g.clip(); g.fillStyle = 'rgba(255,255,255,.28)'; g.beginPath(); g.ellipse(w / 2, dy - h * .12, w * .56, h * .42, 0, 0, 7); g.fill();
  if (o.main && !calm) { const s = ((o.t ?? 0) * .45 % 1) * w * 2.4 - w * .5; g.beginPath(); g.moveTo(s, 0); g.lineTo(s + h * .35, 0); g.lineTo(s - h * .15, h); g.lineTo(s - h * .5, h); g.fill(); }
  g.restore(); text(label, w / 2, dy + (h - deep) / 2 + 2, o.px ?? h * .48, o.col ?? '#fff', 'center', o.col ? 0 : h * .1, w - h * .5); g.restore();
}
/* 동그란 그림 버튼 */
export function round(kind: 'back' | 'sound' | 'mute' | 'full', x: number, y: number, go: () => void) {
  const d = tap(x, y, 46, 46, () => { sfx.tick(true); go(); }) ? 2 : 0; g.save(); g.translate(x + 23, y + 23 + d);
  box(-23, -23, 46, 46, 23, INK); box(-19, -19, 38, 38, 19, kind === 'mute' ? '#8f8aa8' : '#fff'); g.strokeStyle = g.fillStyle = INK; g.lineWidth = 4; g.lineCap = g.lineJoin = 'round'; g.beginPath();
  if (kind === 'back') { g.moveTo(4, -9); g.lineTo(-6, 0); g.lineTo(4, 9); g.stroke(); }
  else if (kind === 'full') { for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { g.moveTo(a * 9, b * 4); g.lineTo(a * 9, b * 9); g.lineTo(a * 4, b * 9); } g.stroke(); }
  else { g.moveTo(-11, -4); g.lineTo(-6, -4); g.lineTo(0, -10); g.lineTo(0, 10); g.lineTo(-6, 4); g.lineTo(-11, 4); g.closePath(); g.fill(); g.lineWidth = 3; g.beginPath(); if (kind === 'sound') { g.arc(1, 0, 6, -.9, .9); g.moveTo(8, -9); g.arc(1, 0, 11, -.9, .9); } else { g.moveTo(5, -5); g.lineTo(13, 5); g.moveTo(13, -5); g.lineTo(5, 5); } g.stroke(); }
  g.restore();
}
function bubble(s: string, x: number, y: number, px: number) { // 꼬리가 아래로 난 말풍선
  const w = width(s, px) + px * 1.5, h = px * 1.9; x = clamp(x, w / 2 + 8, view.W - w / 2 - 8);
  g.strokeStyle = INK; g.lineWidth = 7; g.lineJoin = 'round'; const tail = () => { g.beginPath(); g.moveTo(x - px * .6, y - 3); g.lineTo(x + px * .3, y - 3); g.lineTo(x - px * .2, y + px * .75); g.closePath(); }; tail(); g.stroke(); box(x - w / 2, y - h, w, h, px * .8, '#fff', 3.5); tail(); g.fillStyle = '#fff'; g.fill(); text(s, x, y - h / 2 + 1, px, INK, 'center');
}
/* 크게 보여 줄 때는 흐려지지 않게 바로 그린다 */
export function hero(look: Look, x: number, y: number, h: number, pose: Pose, ph: number, face: Face) { g.save(); g.translate(x, y); g.scale(h, h); drawAthlete(g, look, pose, ph, face); g.restore(); }
export const shade = (x: number, y: number, h: number) => { g.fillStyle = 'rgba(70,14,6,.4)'; g.beginPath(); g.ellipse(x, y, h * .24, h * .04, 0, 0, 7); g.fill(); };

/* ----- 타이틀 ----- */
const TALK: [string, string][] = [['bolt', '나 잡아 봐라!'], ['zip', '슝~ 먼저 간다!'], ['clumsy', '으앗, 신발 끈!'], ['hop', '깡충! 깡충!'], ['turtle', '막판에 두고 보자!']];
export function drawTitle(h: Home) {
  const { W, H, l, r, t, b } = view, land = W > H, ck = h.clock, dt = clamp(ck - last, 0, .1); last = ck;
  boost = max(0, boost - dt * .8); const speed = (calm ? 3 : 9) + boost * 16; dist += speed * dt;
  const ground = land ? H * .56 : H * .5, hx = W * (land ? .215 : .4), hh = land ? H * .76 : min(H * .4, W * .85), hy = land ? H * .855 : H * .8;
  burst(hx + W * .05, ground, '#12a2dc', '#45c3ee', ck);
  // 들썩이는 관중석
  const f = h.crowd[floor(ck * (4 + boost * 6)) % 2], ch = H * (land ? .36 : .24), cw = ch * f.width / f.height, off = (dist * W * .008) % cw; for (let x = -off; x < W; x += cw) g.drawImage(f, x, ground - ch, cw + 1, ch);
  g.fillStyle = INK; g.fillRect(0, ground - 4, W, 4);
  // 가까울수록 빨리 지나가는 트랙
  g.fillStyle = TRACK; g.fillRect(0, ground, W, H - ground); const rows = 5, line = (i: number) => ground + (H - ground) * (i / rows) ** 1.45;
  g.fillStyle = '#e9693f'; for (let i = 0; i < rows; i += 2) g.fillRect(0, line(i), W, line(i + 1) - line(i));
  g.fillStyle = '#fff'; for (let i = 1; i < rows; i++) g.fillRect(0, line(i), W, 2 + i * 1.3);
  g.fillStyle = 'rgba(255,255,255,.5)'; const gap = W * .5; for (let k = -1; k < 4; k++) { const q = k * gap - (dist * W * .055) % gap; g.beginPath(); g.moveTo(q + W * .1, ground); g.lineTo(q + W * .107, ground); g.lineTo(q - W * .1, H); g.lineTo(q - W * .125, H); g.fill(); }
  // 앞서가는 친구들. 두드리면 조금씩 뒤로 밀린다
  const pack = ['turtle', 'steady', 'hop', 'clumsy', 'zip', 'bolt'], ph = land ? H * .235 : H * .15, talk = land ? TALK.filter(q => q[0] === 'bolt' || q[0] === 'turtle') : TALK, say = talk[floor(ck / 2.6) % talk.length]; let mouth: [number, number] | null = null;
  pack.forEach((id, i) => { const lane = i % 2, x = W * (land ? .44 + i * .1 : .1 + i * .165) + sin(ck * .9 + i * 2.1) * W * .025 - boost * W * .04, y = land ? H * (lane ? .695 : .655) : line(1) + (lane ? H * .03 : -H * .004), k = ph * (lane ? 1.06 : .95); shade(x, y, k); athlete(npc(id).look, x, y, k, 'run', dist * 1.35 + i * 1.7, id === say[0] ? 'joy' : 'go'); if (id === say[0]) mouth = [x, y - k * 1.1]; });
  // 속도선과 내 선수
  g.lineCap = 'round'; for (let k = 0; k < 9; k++) { const y = hy - hh * (.08 + k * .105), p = ((dist * .11 + k * .37) % 1), len = W * (.05 + boost * .1), x = hx - hh * .2 - p * W * .28; g.globalAlpha = (1 - p) * (.35 + boost * .6); g.strokeStyle = k % 3 ? '#fff' : SUN; g.lineWidth = 3 + (k % 3) * 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x - len, y); g.stroke(); } g.globalAlpha = 1;
  for (let k = 0; k < 6; k++) { const p = (dist * .14 + k / 6) % 1; g.globalAlpha = 1 - p; g.fillStyle = boost > .5 && k % 2 ? '#ff9a1f' : '#ffe9d6'; g.beginPath(); g.arc(hx - hh * .16 - p * hh * .5, hy - p * hh * .12 - (k % 2) * 6, hh * (.02 + p * .045) * (1 + boost), 0, 7); g.fill(); } g.globalAlpha = 1;
  shade(hx, hy, hh); hero(myLook(), hx, hy, hh, 'run', dist * 1.15, boost > .15 ? 'joy' : 'go');
  for (const w of words) { w.life -= dt; g.save(); g.globalAlpha = clamp(w.life * 3, 0, 1); g.translate(w.x, w.y - (.7 - w.life) * H * .22); g.rotate(w.r); const z = 1 + max(0, w.life - .55) * 4; g.scale(z, z); text(w.s, 0, 0, H * (land ? .13 : .07), SUN, 'center', H * .02); g.restore(); } words = words.filter(w => w.life > 0);
  // 이름
  if (land) { const cx = W * .66, px = min(H * .215, W * .125); logo('와다다', cx - px * .55, t + px * .72, px * 1.12, SUN, ck); logo('올림픽', cx + px * .45, t + px * 1.72, px * .92, '#ff5a30', ck + .4); }
  else { const px = min(W * .24, H * .13); logo('와다다', W / 2 - px * .25, t + 58 + px * .6, px * 1.12, SUN, ck); logo('올림픽', W / 2 + px * .3, t + 58 + px * 1.62, px * .92, '#ff5a30', ck + .4); }
  if (mouth && ck % 2.6 > .35) bubble(say[1], mouth[0], mouth[1], land ? clamp(H * .047, 15, 20) : 17);
  // 버튼은 둘뿐: 달리자, 내 선수
  if (land) { const bw = W * .4, bh = H * .235; arcade('달리자!', W * .69 - bw / 2, H - b - bh - H * .045, bw, bh, () => h.go('pick'), { main: true, t: ck }); }
  else arcade('달리자!', W * .09, H - b - 96 - H * .02, W * .82, 92, () => h.go('pick'), { main: true, t: ck });
  const name = save.nick || '내 선수', nw = max(150, width(name, 20) + 92), nx = land ? clamp(hx - nw / 2, l + 10, W) : W / 2 - nw / 2, ny = land ? H - b - 54 : H - b - 96 - H * .02 - 60;
  const d = tap(nx, ny, nw, 46, () => { sfx.tick(true); h.go('locker'); }) ? 2 : 0; box(nx, ny + d, nw, 44, 22, '#fff', 4); text(name, nx + 20, ny + d + 23, 20, INK, 'left', 0, nw - 90); box(nx + nw - 64, ny + d + 5, 58, 34, 17, SUN); text('꾸미기', nx + nw - 35, ny + d + 23, 16, INK, 'center');
  const top = t + 10; round(save.sound ? 'sound' : 'mute', l + 10, top, h.sound); if (h.full) round('full', land ? l + 62 : W - r - 56, top, h.full);
}

/* ----- 상대 고르기 ----- */
const RIVALS: { who: string[]; line: string; fill: string; ray: string }[] = [
  { who: ['easy', 'turtle'], line: '가볍게 한 판!', fill: '#f08a3c', ray: '#f8a45c' },
  { who: ['zip', 'bolt'], line: '제대로 붙자!', fill: '#2f8fe6', ray: '#55a8f2' },
  { who: ['champ'], line: '챔피언 나와라!', fill: '#f6bf1c', ray: '#ffd64f' }
];
const FRIENDS = { who: ['a', 'b', 'c'], line: '다 같이 와다다!', fill: '#e8483a', ray: '#ff6a52' };
const PALS: Record<string, Look> = {
  a: { hair: 5, hairC: '#7a4a2b', shirt: '#ff7ab0', skin: '#f7cfa5', acc: 0 }, b: { hair: 1, hairC: '#3b2a20', shirt: '#34a853', skin: '#e9b98a', acc: 2 }, c: { hair: 4, hairC: '#22203a', shirt: '#1e78d6', skin: '#f3c092', acc: 1 }
};
const MEDAL = ['#e08a4a', '#dfe5f0', '#ffd23f'];
function medal(x: number, y: number, r: number, col: string) { g.fillStyle = '#e8402a'; g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.moveTo(x - r * .7, y - r * 1.7); g.lineTo(x + r * .7, y - r * 1.7); g.lineTo(x + r * .3, y); g.lineTo(x - r * .3, y); g.closePath(); g.stroke(); g.fill(); g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = col; g.fill(); g.stroke(); text('1', x, y + 1, r * 1.2, INK, 'center'); }
export function drawPick(h: Home) {
  const { W, H, l, t, b } = view, land = W > H, ck = h.clock; burst(W / 2, H * .55, '#5b32b8', '#6d43cc', ck);
  round('back', l + 10, t + 10, () => h.go('title'));
  const px = land ? clamp(H * .1, 32, 48) : 38; text('누구랑 달릴래?', W / 2, t + 36, px, '#fff', 'center', px * .28, W - 130);
  const pad = land ? max(l + 16, W * .035) : 18, y0 = t + (land ? H * .235 : 104), all = H - y0 - b - 16, gap = land ? W * .022 : 34, gp = land ? gap : gap * .7, cw = land ? (W - pad * 2 - gp * 3) / 4 : W - pad * 2, ch = land ? all : (all - gp * 3) / 4;
  [FRIENDS, ...RIVALS].forEach((v, k) => {
    const i = k - 1, x = land ? pad + k * (cw + gp) : pad, y = land ? y0 : y0 + k * (ch + gp), on = save.stage === i, title = i < 0 ? '친구들' : STAGES[i].name;
    const down = tap(x, y, cw, ch, () => { if (i < 0) { sfx.ready(); h.go('friends'); return; } save.stage = i; store(); h.go('race'); }, on), z = down ? .96 : on && !calm ? 1 + .012 * sin(ck * 6) : 1;
    g.save(); g.translate(x + cw / 2, y + ch / 2); g.scale(z, z); g.translate(-cw / 2, -ch / 2);
    if (on) box(-9, -9, cw + 18, ch + 18, 32, '#fff'); box(0, 0, cw, ch, 24, v.fill, 5);
    g.save(); g.clip(); const cx = land ? cw / 2 : cw * .74, cy = ch * .5; g.fillStyle = v.ray; g.beginPath(); for (let k = 0; k < 9; k++) { const q = k / 9 * PI * 2 + (calm ? 0 : ck * .3), R = cw + ch; g.moveTo(cx, cy); g.lineTo(cx + cos(q) * R, cy + sin(q) * R); g.lineTo(cx + cos(q + .35) * R, cy + sin(q + .35) * R); } g.fill(); g.restore(); box(0, 0, cw, ch, 24, 'transparent', 5);
    // 상대 선수들이 카드 위로 튀어나온다
    const foot = land ? ch * .66 : ch - 12, kh = land ? min(ch * .74, cw * .85) : ch * 1.02, n = v.who.length;
    v.who.forEach((id, k) => { const s = n === 1 ? 1.08 : n === 3 ? .74 : .9, ax = cx + (n === 1 ? 0 : (k - (n - 1) / 2) * kh * (n === 3 ? .34 : .5)); shade(ax, foot, kh * s); hero(PALS[id] ?? npc(id).look, ax, foot, kh * s, i === 0 ? 'stand' : n === 1 ? 'cheer' : 'run', n === 1 ? ck * 5 : i ? ck * 11 + k * 2 : ck * 2 + k, i === 1 ? 'go' : 'joy'); });
    if (land) { g.fillStyle = INK; g.beginPath(); g.moveTo(2, ch * .68); g.lineTo(cw - 2, ch * .64); g.lineTo(cw - 2, ch - 26); g.arcTo(cw - 2, ch - 2, cw - 26, ch - 2, 22); g.lineTo(26, ch - 2); g.arcTo(2, ch - 2, 2, ch - 26, 22); g.closePath(); g.fill(); const p = clamp(ch * .13, 24, 46); text(title, cw / 2, ch * .775, p, SUN, 'center', 0, cw - 20); text(v.line, cw / 2, ch * .775 + p * .95, clamp(p * .56, 16, 24), '#fff', 'center', 0, cw - 20); }
    else { text(title, 20, ch * .36, 38, '#fff', 'left', 11); text(v.line, 20, ch * .72, 21, '#fff', 'left', 7, cw * .5); }
    if (save.badges.includes(i)) medal(land ? cw - 30 : 20 + width(title, 38) + 34, land ? 42 : ch * .38, 17, MEDAL[i]);
    g.restore();
  });
}

/* ----- 내 선수 꾸미기 ----- */
export interface Slot { x: number; y: number; w: number; h: number }
let hop = 0;
export function drawLocker(h: Home): Slot {
  const { W, H, l, r, t } = view, land = W > H, ck = h.clock, cx = land ? l + (W - l) * .23 : W / 2, kh = land ? H * .7 : min(H * .3, 300), foot = land ? H * .86 : t + 70 + kh * 1.08;
  burst(cx, foot - kh * .5, '#ff7a2e', '#ff9148', ck);
  g.fillStyle = INK; g.beginPath(); g.ellipse(cx, foot + 12, kh * .45, kh * .1, 0, 0, 7); g.fill(); g.fillStyle = SUN; g.beginPath(); g.ellipse(cx, foot, kh * .43, kh * .09, 0, 0, 7); g.fill();
  hero(myLook(), cx, foot, kh, ck < hop ? 'cheer' : 'stand', ck < hop ? ck * 9 : ck * 2, 'joy');
  round('back', l + 10, t + 10, h.done);
  const x = land ? W * .46 : 18, w = W - r - 18 - x, top = land ? max(t + 12, (H - 318) / 2) : foot + kh * .12 + 22, n = 7, gap = 6, s = min(54, (w - gap * (n - 1)) / n), step = land ? 60 : s + 14;
  const ch = () => { store(); hop = h.clock + .8; sfx.ding(hits++ % 24); };
  const tiles = (row: number, count: number, now: number, set: (i: number) => void, art: (i: number, x: number, y: number) => void) => { for (let i = 0; i < count; i++) {
    const tx = x + i * (s + gap), ty = top + 56 + row * step, on = i === now, d = tap(tx, ty, s, max(s, 46), () => { set(i); ch(); }) ? 2 : 0;
    box(tx, ty + d, s, s, 14, on ? '#fff' : '#ffd0a6', on ? 5 : 3); g.save(); g.clip(); art(i, tx, ty + d); g.restore(); } };
  const face = (look: Look, tx: number, ty: number) => athlete(look, tx + s * .46, ty + s * 2.05, s * 1.82, 'stand', 0, 'joy');
  tiles(0, HAIRS.length, save.look.hair, i => { save.look.hair = i; }, (i, a, c) => face({ ...myLook(), hair: i, acc: 0 }, a, c));
  tiles(1, SHIRTS.length, save.look.col, i => { save.look.col = i; }, (i, a, c) => { g.fillStyle = SHIRTS[i]; const m = s / 2; g.strokeStyle = INK; g.lineWidth = 3; g.lineJoin = 'round'; g.beginPath(); for (const [p, q] of [[-.17, -.32], [-.36, -.18], [-.27, -.02], [-.2, -.06], [-.2, .32], [.2, .32], [.2, -.06], [.27, -.02], [.36, -.18], [.17, -.32], [0, -.2]]) g.lineTo(a + m + p * s, c + m + q * s); g.closePath(); g.stroke(); g.fill(); });
  tiles(2, ACCS.length, save.look.acc, i => { save.look.acc = i; }, (i, a, c) => { if (i) i === 5 ? athlete({ ...myLook(), acc: 5 }, a + s * .62, c + s * 1.35, s * 1.55, 'stand', 0, 'joy') : athlete({ ...myLook(), acc: i }, a + s * .46, c + s * 2.2, s * 1.82, 'stand', 0, 'joy'); else { g.strokeStyle = INK; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(a + s * .32, c + s * .32); g.lineTo(a + s * .68, c + s * .68); g.moveTo(a + s * .68, c + s * .32); g.lineTo(a + s * .32, c + s * .68); g.stroke(); } });
  const by = top + 56 + step * 3 + 4, bh = 60, any = () => { const pick = (k: number) => Math.random() * k | 0; Object.assign(save.look, { hair: pick(HAIRS.length), col: pick(SHIRTS.length), acc: pick(ACCS.length) }); ch(); };
  arcade('아무거나!', x + 4, by, w * .43, bh, any, { fill: BLUE, edge: '#0f4784', px: 23 }); arcade('좋았어!', x + w * .43 + 16, by, w * .57 - 20, bh, h.done, { main: true, t: ck, px: 27 });
  return { x, y: top, w: min(w, s * n + gap * (n - 1)), h: 46 };
}
