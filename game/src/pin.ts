/* 네 자리 비밀번호를 누르는 화면. 처음에는 누구나 0000이고, 꾸미기에서 스스로 바꾼다. 맞는지는 서버가 본다 */
import { clamp } from './rules.ts';
import { INK } from './athlete.ts';
import { sfx } from './sound.ts';
import { view, text, box, athlete, button } from './screen.ts';
import { CORAL, roomSky, round, type Home } from './home.ts';
import { look } from './save.ts';
import { FIRST } from './class-rules.ts';
import { readLook } from './look.ts';

const { min, max, sin, ceil } = Math;
let typed = '', misses = 0, until = 0, of = '', wrong = -9, go: ((pin: string) => void) | null = null, shown = -9, isNew = false;
export const clearPin = () => { typed = ''; };
/** 틀렸다. 다섯 번 틀리면 30초 쉰다 */
export function missed(h: Home) { typed = ''; wrong = h.clock; if (++misses >= 5) { misses = 0; until = h.clock + 30; } }
function push(k: string) { if (k === '←') { typed = typed.slice(0, -1); sfx.tick(true); return; } if (typed.length >= 4) return; typed += k; sfx.ding(typed.length * 3); if (typed.length === 4 && !isNew) go?.(typed); }
/** 컴퓨터 글자판으로 누를 때. 이 화면이 보이는 동안만 듣는다 */
export function pinKey(key: string, h: Home) { if (h.clock - shown > .3 || h.clock < until) return; if (key === 'Backspace') push('←'); else if (/^\d$/.test(key)) push(key); }
export function drawPin(h: Home, kind: 'enter' | 'new', name: string, packed: string, back: () => void, ok: (pin: string) => void) {
  const key = kind + name; if (key !== of) { of = key; typed = ''; misses = 0; wrong = -9; } go = ok; shown = h.clock; isNew = kind === 'new';
  const { W, H, l, t, b } = view, land = W > H, rest = ceil(until - h.clock), bad = h.clock - wrong; roomSky(); round('back', l + 10, t + 10, () => { typed = ''; back(); });
  const cx = land ? W * .27 : W / 2, lw = land ? W * .46 : W - 32, s = min(lw / 4.6, land ? H * .2 : 76, 84), y = land ? max(t + 130, H * .3) : t + 122;
  text(isNew ? '새 비밀번호' : `${name}, 비밀번호는?`, land ? cx : cx + 16, y - 78, clamp(lw * .09, 25, 38), '#fff', 'center', 9, land ? lw - 60 : W - 130);
  text(rest > 0 ? `${rest}초 쉬었다 해요. 잊었으면 선생님께 말해요` : bad < 4 ? '달라요. 다시 눌러 봐요' : isNew ? typed === FIRST ? '0000 말고 다른 숫자로 해요' : '나만 아는 숫자 네 개를 눌러요' : '처음 비밀번호는 0000이에요', cx, y - 32, 19, '#fff', 'center', 6, lw);
  const shake = bad < .5 ? sin(h.clock * 50) * 7 : 0; for (let i = 0; i < 4; i++) { const x = cx + (i - 2) * s * 1.12 + s * .06 + shake; box(x, y, s, s * 1.15, 16, i === typed.length && rest <= 0 ? '#fff0b8' : '#fff', 4); if (typed[i]) text(isNew ? typed[i] : '●', x + s / 2, y + s * .6, isNew ? s * .7 : s * .42, INK, 'center'); }
  if (land) { const foot = H - b - 18, f = min(foot - y - s * 1.15 - 30, 220); if (f > 70) athlete(look(readLook(packed)), cx, foot, f * .86, 'stand', 0, 'joy'); }
  const kx = land ? W * .56 : 18, kw = land ? W * .4 : W - 36, ky = land ? t + 18 : y + s * 1.15 + 30, kh = H - b - 16 - ky, gap = 9, w = (kw - gap * 2) / 3, hh = (kh - gap * 3) / 4;
  ['1', '2', '3', '4', '5', '6', '7', '8', '9', '←', '0', isNew ? '바꾸기' : ''].forEach((k, i) => { if (!k) return; const x = kx + (i % 3) * (w + gap), yy = ky + (i / 3 | 0) * (hh + gap), px = min(hh * .55, 44); if (k === '바꾸기') button(k, x, yy, w, hh, () => ok(typed), { px: min(px, 26), big: true, off: typed.length < 4 || typed === FIRST, fill: CORAL.fill, col: '#fff' }); else button(k, x, yy, w, hh, () => push(k), { px, off: rest > 0, fill: k === '←' ? '#d5e6fb' : '#fff' }); });
}
