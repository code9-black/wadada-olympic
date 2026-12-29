/* 비밀 그림: 별명마다 그림 두 개를 차례대로 고른다. 글자를 못 읽어도 되게 그림으로만 묻는다.
   여기서는 그리고 고르기만 한다. 맞는지는 서버가 본다 */
import { clamp } from './rules.ts';
import { INK } from './athlete.ts';
import { sfx } from './sound.ts';
import { g, view, text, box, tap, athlete, button, SUN } from './screen.ts';
import { CORAL, drum, pill, roomSky, round, type Home } from './home.ts';
import { look } from './save.ts';
import { readLook } from './look.ts';

const { min, max, sin, cos, PI } = Math, SOFT = '#7d90b8';
const fill = (c: string) => { g.fillStyle = c; g.fill(); }, ring = (x: number, y: number, r: number, c: string) => { g.beginPath(); g.arc(x, y, r, 0, 7); fill(c); }, poly = (c: string, ...p: number[]) => { g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.closePath(); fill(c); };
/** 가운데가 0, 0이고 크기가 1인 그림 열두 개. 순서를 바꾸면 이미 정한 비밀 그림이 달라진다 */
const PICS: [string, () => void][] = [
  ['별', () => { const p: number[] = []; for (let i = 0; i < 10; i++) { const a = i * PI / 5 - PI / 2, r = i % 2 ? .2 : .46; p.push(cos(a) * r, sin(a) * r + .03); } poly('#ffc331', ...p); }],
  ['해', () => { for (let i = 0; i < 8; i++) { const a = i * PI / 4; ring(cos(a) * .37, sin(a) * .37, .075, '#ff9d3c'); } ring(0, 0, .27, '#ff7a3c'); }],
  ['달', () => { g.beginPath(); g.arc(-.02, 0, .42, .75, 5.53); g.arc(.17, 0, .31, 5.1, 1.18, true); g.closePath(); fill('#8f7bea'); }],
  ['꽃', () => { for (let i = 0; i < 5; i++) { const a = i * PI * .4 - PI / 2; ring(cos(a) * .25, sin(a) * .25, .19, '#ff7fb0'); } ring(0, 0, .15, '#ffd84f'); }],
  ['하트', () => { g.beginPath(); g.moveTo(0, .4); g.bezierCurveTo(-.75, -.1, -.35, -.62, 0, -.22); g.bezierCurveTo(.35, -.62, .75, -.1, 0, .4); fill('#ff4d5e'); }],
  ['사과', () => { ring(-.13, .07, .29, '#e5382f'); ring(.13, .07, .29, '#e5382f'); g.fillStyle = '#7a4a26'; g.fillRect(-.03, -.42, .06, .22); g.beginPath(); g.ellipse(.15, -.33, .14, .07, -.5, 0, 7); fill('#4caf50'); }],
  ['나무', () => { g.fillStyle = '#96612f'; g.fillRect(-.07, .1, .14, .34); ring(-.17, 0, .2, '#3aa655'); ring(.17, 0, .2, '#3aa655'); ring(0, -.2, .24, '#4fc06a'); }],
  ['집', () => { g.fillStyle = '#ffe0a8'; g.fillRect(-.3, -.06, .6, .46); poly('#e8604c', -.43, -.04, 0, -.44, .43, -.04); g.fillStyle = '#8a5a34'; g.fillRect(-.08, .14, .16, .26); }],
  ['물고기', () => { poly('#1f86d8', .16, 0, .45, -.24, .45, .24); g.beginPath(); g.ellipse(-.08, 0, .35, .24, 0, 0, 7); fill('#39a5f2'); ring(-.25, -.05, .045, '#fff'); ring(-.26, -.05, .025, INK); }],
  ['우산', () => { g.strokeStyle = '#6a4bc4'; g.lineWidth = .06; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, -.1); g.lineTo(0, .3); g.arc(.09, .3, .09, PI, .2, true); g.stroke(); g.beginPath(); g.arc(0, -.02, .42, PI, 0); g.closePath(); fill('#a35be0'); g.beginPath(); g.ellipse(0, -.02, .15, .42, 0, PI, 0); fill('#c58cf2'); }],
  ['공', () => { ring(0, 0, .4, '#fff'); g.save(); g.beginPath(); g.arc(0, 0, .4, 0, 7); g.clip(); for (let i = 0; i < 3; i++) { const a = i * PI * 2 / 3; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, .5, a, a + PI / 3); fill('#17b0a0'); } g.restore(); ring(0, 0, .09, '#ffd84f'); g.beginPath(); g.arc(0, 0, .4, 0, 7); g.lineWidth = .03; g.strokeStyle = '#0e8276'; g.stroke(); }],
  ['배', () => { g.fillStyle = '#7a4a26'; g.fillRect(-.03, -.42, .05, .54); poly('#ff8a5c', .05, -.4, .05, .06, .36, .06); poly('#ffc7a8', -.06, -.28, -.06, .06, -.28, .06); poly('#2c6fc9', -.44, .13, .44, .13, .28, .4, -.28, .4); }]
];
function pic(i: number, x: number, y: number, s: number) { g.save(); g.translate(x, y); g.scale(s, s); PICS[i][1](); g.restore(); }

let picked: number[] = [], misses = 0, until = 0, of = '', wrong = -9;
export const clearPics = () => { picked = []; };
/** 틀렸다. 다섯 번 틀리면 30초 쉰다 */
export function missed(h: Home) { picked = []; wrong = h.clock; if (++misses >= 5) { misses = 0; until = h.clock + 30; } }
/** set: 처음 정한다. enter: 맞혀야 들어간다. 다 고르면 ok에 네 글자를 준다 */
export function drawSecret(h: Home, kind: 'set' | 'enter', name: string, packed: string, back: () => void, ok: (pics: string) => void) {
  const key = kind + name; if (key !== of) { of = key; picked = []; misses = 0; wrong = -9; }
  const { W, H, l, r, t, b } = view, land = W > H, set = kind === 'set', rest = Math.ceil(until - h.clock), full = picked.length === 2; roomSky(); round('back', l + 10, t + 10, () => { picked = []; back(); });
  const cx = land ? l + (W - l - r) * .24 : W / 2, lw = land ? (W - l - r) * .42 : W - 28, s = land ? min(H * .2, lw * .3, 104) : min(78, H * .11), head = set ? '비밀 그림 정하기' : `${name}, 비밀 그림은?`;
  const y0 = land ? t + 62 + max(0, H - 420) * .22 : t + 36, sub = rest > 0 ? `${rest}초 쉬었다 해요. 잊었으면 선생님께 말해요` : h.clock - wrong < 4 ? '다른 그림이에요. 다시 골라요' : set ? full ? '꼭 기억해요. 친구에게는 비밀!' : '그림 두 개를 차례대로 골라요' : '내 그림 두 개를 차례대로 눌러요';
  text(head, land ? cx : cx + 18, y0, clamp(lw * .09, 24, 36), '#fff', 'center', 9, land ? lw : W - 130); text(sub, cx, y0 + 38, 19, '#fff', 'center', 6, lw);
  const sy = y0 + 62, shake = h.clock - wrong < .5 ? sin(h.clock * 50) * 7 : 0;
  for (let i = 0; i < 2; i++) { const x = cx + (i ? 8 : -s - 8) + shake, on = i === picked.length && rest <= 0; box(x, sy, s, s, 20, on ? '#fff0b8' : '#fff', 4); if (picked[i] === undefined) text(String(i + 1), x + s / 2, sy + s / 2 + 2, s * .45, '#c6d3ea', 'center'); else if (set) pic(picked[i], x + s / 2, sy + s / 2, s * .78); else drum(x + s / 2, sy + s * .62, s * .2, s * .14, SUN); }
  if (picked.length && !set) tap(cx - s - 8, sy, s * 2 + 16, s, () => { picked = []; sfx.tick(false); }); // 잘못 눌렀으면 지운다
  if (land) { const f = min(H * .34, 210), foot = H - b - (set ? 92 : 24); if (foot - f * 1.2 > sy + s) athlete(look(readLook(packed)), cx, foot, f, 'stand', 0, 'joy'); }
  const bh = 62, by = land ? H - b - bh - 14 : sy + s + 14; if (set) { const w1 = lw * .36; button('다시', cx - lw / 2, by + 3, w1, bh - 6, () => { picked = []; }, { px: 21, off: !picked.length, fill: '#fff' }); if (full) pill('좋아!', cx - lw / 2 + w1 + 10, by, lw - w1 - 10, bh, () => ok(code()), { ...CORAL, main: true, t: h.clock, px: 27 }); else button('좋아!', cx - lw / 2 + w1 + 10, by + 3, lw - w1 - 10, bh - 6, () => {}, { px: 25, off: true }); }
  // 그림판
  const gx = land ? l + (W - l - r) * .48 : 14, gw = W - r - 14 - gx, gy = land ? t + 14 : sy + s + (set ? bh + 28 : 22), gh = H - b - 14 - gy, cols = land && gw > gh * 1.05 ? 4 : 3, rows = 12 / cols, cw = gw / cols, ch = gh / rows;
  PICS.forEach(([word], i) => {
    const x = gx + (i % cols) * cw + 4, y = gy + (i / cols | 0) * ch + 4, w = cw - 8, hh = ch - 10, n = picked.indexOf(i), off = rest > 0 || full || n >= 0, d = tap(x, y, w, hh, () => { if (off) return; picked.push(i); sfx.ding(picked.length * 4); if (!set && picked.length === 2) ok(code()); }) && !off ? 3 : 0;
    const seen = set && n >= 0; if (seen) box(x - 3, y - 3, w + 6, hh + 6, 23, '#ff5a4c'); if (rest > 0 || full && !seen) g.globalAlpha = .5; box(x, y + d, w, hh, 20, '#fff', seen ? 0 : 4); const p = clamp(hh * .16, 12, 18), q = min(w * .8, (hh - p * 1.5) * .94); pic(i, x + w / 2, y + d + (hh - p * 1.2) / 2, q); text(word, x + w / 2, y + d + hh - p * .85, p, SOFT, 'center'); g.globalAlpha = 1;
  });
}
const code = () => picked.map(i => String(i).padStart(2, '0')).join('');
