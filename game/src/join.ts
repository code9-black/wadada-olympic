/* 처음 온 아이가 한 화면에서 넣는 것: 학년, 반, 번호, 이름이나 별명, 성별. 숫자는 글자판 없이 고르고, 고르면 다음 칸으로 넘어간다 */
import { clamp } from './rules.ts';
import { INK } from './athlete.ts';
import { sfx } from './sound.ts';
import { g, view, text, box, tap, athlete, button, SUN } from './screen.ts';
import { CORAL, pill, roomSky, round, type Home } from './home.ts';
import { look, save, store } from './save.ts';
import { line, lay, blocked } from './classroom.ts';
import type { Seated } from './class.ts';

const { min, max, ceil } = Math, SOFT = '#7d90b8', FIELDS: ['g' | 'b' | 'n', string, number][] = [['g', '학년', 6], ['b', '반', 15], ['n', '번', 40]];
let seat: Seated = { g: 0, b: 0, n: 0 }, on = 0;
/** 빈 칸으로 시작한다. 선생님이 고칠 때는 있던 것으로 */
export function openForm(name = '', from?: Seated) { seat = from ? { g: from.g, b: from.b, n: from.n } : { g: 0, b: 0, n: 0 }; on = from ? -1 : 0; line.value = name; line.maxLength = 6; line.readOnly = false; line.placeholder = '이름이나 별명'; }
export const formName = () => Array.from(line.value.trim()).join('').slice(0, 6);
export const formSeat = (): Seated | null => seat.g && seat.b && seat.n ? { ...seat } : null;
/** 학년, 반, 번호 칸 세 개 */
export function drawSeat(x: number, y: number, w: number, h: number) {
  const gap = 8, cw = (w - gap * 2) / 3; FIELDS.forEach(([k, unit], i) => { const x0 = x + i * (cw + gap), sel = on === i, d = tap(x0, y, cw, h, () => { on = i; line.blur(); sfx.tick(true); }) ? 2 : 0; if (sel) box(x0 - 3, y - 3 + d, cw + 6, h + 6, 19, '#ff6b58'); box(x0, y + d, cw, h, 16, sel ? '#fff0b8' : '#eaf3fd'); const px = min(h * .5, cw * .3, 30); text(seat[k] ? seat[k] + unit : unit, x0 + cw / 2, y + d + h / 2 + 1, px, seat[k] ? INK : '#a9b8d6', 'center', 0, cw - 10); });
}
/** 지금 칸에서 고를 숫자들. 다 골랐으면 false */
export function drawNumbers(x: number, y: number, w: number, h: number): boolean {
  if (on < 0) return false; const [k, unit, n] = FIELDS[on]; let cols = 3, best = 0; for (let c = 2; c <= 10; c++) { const s = min(w / c, h / ceil(n / c) * 1.25); if (s > best) { best = s; cols = c; } } const rows = ceil(n / cols), cw = w / cols, ch = min(h / rows, 96), oy = y + (h - ch * rows) / 2;
  for (let i = 1; i <= n; i++) { const a = x + ((i - 1) % cols) * cw + 3, b = oy + ((i - 1) / cols | 0) * ch + 3, sel = seat[k] === i; button(k === 'n' ? String(i) : i + unit, a, b, cw - 6, ch - 8, () => { seat[k] = i; sfx.ding(on * 4 + 3); const j = FIELDS.findIndex(([q]) => !seat[q]); on = j; if (j < 0 && !line.value.trim() && !line.readOnly) line.focus(); }, { px: clamp(min(ch * .4, cw * .28), 14, 30), fill: sel ? SUN : '#fff' }); }
  return true;
}
/** fixed: 선생님이 미리 넣어 둔 별명이면 이름은 그대로 두고 학년, 반, 번호만 묻는다 */
export function drawForm(h: Home, fixed: string, back: (() => void) | null, had: (() => void) | null, ok: (name: string, s: Seated) => void) {
  const { W, H, l, r, t, b } = view, land = W > H, L = save.look, m = land ? 14 : 12; roomSky(); if (back) round('back', l + 10, t + 10, back);
  const x = l + m, w = land ? (W - l - r) * .46 : W - l - r - m * 2, top = t + (land ? 62 : 64), low = land && H < 480, hh = land ? min(H - top - b - 12, 440) : min(H * .5, 372); text('나를 알려 줘!', land ? x + w / 2 + 14 : W / 2 + 12, t + 34, land ? 30 : 28, '#fff', 'center', 9, w - 110);
  box(x, top, w, hh, 26, '#fff', 6); const p = low ? 10 : 16, iw = w - p * 2, ix = x + p, u = (hh - p * 2 - (low ? 18 : 28)) / 4.15, fh = min(u * .84, 58), y1 = top + p, y2 = y1 + u, y3 = y2 + u, y4 = y3 + u * 1.12; drawSeat(ix, y1, iw, fh);
  if (fixed) { box(ix, y2, iw, fh, 16, '#eaf3fd'); text(fixed, ix + iw / 2, y2 + fh / 2 + 1, 22, INK, 'center'); } else if (!blocked()) lay(line, ix, y2, iw, fh);
  const half = (iw - 8) / 2, gh = min(u, 72); (['남자', '여자'] as const).forEach((s, i) => { const x0 = ix + i * (half + 8), sel = L.sex === i, d = tap(x0, y3, half, gh, () => { L.sex = i; L.hair = i ? 4 : 0; store(); sfx.ding(5 + i * 3); }) ? 2 : 0; if (sel) box(x0 - 3, y3 - 3 + d, half + 6, gh + 6, 20, '#ff6b58'); box(x0, y3 + d, half, gh, 17, sel ? '#ffe9b0' : '#eaf3fd'); g.save(); g.clip(); athlete(look({ ...L, sex: i, hair: sel ? L.hair : i ? 4 : 0 }), x0 + half * .27, y3 + d + gh * 1.95, gh * 1.75, 'stand', 0, 'joy'); g.restore(); text(s, x0 + half * .66, y3 + d + gh / 2 + 1, min(22, gh * .42), INK, 'center'); });
  const name = fixed || formName(), s = formSeat(), full = name !== '' && s !== null, bh = min(u * .9, 60), word = !s ? '학년, 반, 번호를 골라요' : !name ? '이름이나 별명을 적어요' : '시작!'; if (full) pill(word, ix, y4, iw, bh, () => { line.blur(); ok(name, s!); }, { ...CORAL, main: true, t: h.clock, px: 27 }); else button(word, ix, y4 + 2, iw, bh - 4, () => {}, { px: 19, off: true });
  text('이름은 친구들도 봐요. 학년, 반, 번호는 선생님만 봐요.', x + w / 2, top + hh - (low ? 13 : 19), low ? 12 : 14, SOFT, 'center', 0, iw);
  const gx = land ? x + w + 16 : x, gw = W - r - m - gx, gy = land ? t + 14 : top + hh + 16, foot = had ? 56 : 0, gh2 = H - b - 12 - gy - foot; if (!drawNumbers(gx, gy, gw, gh2)) { const f = min(gh2 * .72, 260), fy = gy + gh2 * .5 + f * .48; if (f > 60) athlete(look(L), gx + gw / 2, fy, f, 'cheer', h.clock * 4, 'joy'); }
  if (had) button('전에 해 봤어요. 내 이름 찾기', gx + max(0, (gw - 340) / 2), H - b - 12 - 46, min(gw, 340), 44, had, { px: 18, fill: '#fff' });
}
