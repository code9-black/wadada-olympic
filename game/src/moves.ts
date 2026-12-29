/* 기술 목록 화면. 어느 종목이든 Sport.moves를 채우면 쓴다.
   '기술 고르기'에서는 경기에서 할 기술을 고르고, '연습모드'에서는 누른 기술을 바로 연습한다 */
import { clamp } from './rules.ts';
import { INK } from './athlete.ts';
import { save } from './save.ts';
import { sfx } from './sound.ts';
import { g, view, text, width, box, path, tap, BLUE } from './screen.ts';
import { CORAL, SKY, pill, round, roomSky, type Home } from './home.ts';

const LEVEL: Record<string, string> = { '쉬움': '#35b56a', '보통': BLUE, '어려움': '#ff8a2b', '매우 어려움': '#ff5a4c', '최고 난도': '#9068ea' };
let order: number[] = []; // 고른 차례
/** 폭에 맞춰 한 줄이나 두 줄로 */
function lines(s: string, px: number, w: number): string[] {
  if (width(s, px) <= w) return [s]; const at = [...s].map((c, i) => c === ' ' ? i : -1).filter(i => i > 0).sort((a, b) => Math.abs(a - s.length / 2) - Math.abs(b - s.length / 2))[0]; return at ? [s.slice(0, at), s.slice(at + 1)] : [s];
}
export function drawMoves(h: Home) {
  const { W, H, l, r, t, b } = view, land = W > H, ck = h.clock, sp = h.sport, M = sp.moves; roomSky(); const pick = h.mode === 'moves' ? M?.pick : undefined, back = () => h.go(h.room ? 'lobby' : 'pick'); round('back', l + 10, t + 10, back); if (!M) { back(); return; }
  const now = pick?.get() ?? [], done = save.learned[sp.id] ?? [], n = M.list.length, title = pick ? `경기에서 할 기술 ${pick.count}개` : '어떤 기술을 연습할까?'; text(title, W / 2 + (land ? 0 : 20), t + 34, land ? clamp(H * .08, 27, 42) : 28, '#fff', 'center', 8, W - 130);
  const cols = land ? Math.ceil((n + 1) / 2) : 1, rows = land ? 2 : n, gap = land ? 12 : 9, x0 = l + (land ? 16 : 14), y0 = t + (land ? Math.max(68, H * .15) : 68), foot = land ? 0 : 84, cw = (W - x0 - r - (land ? 16 : 14) - gap * (cols - 1)) / cols, ch = Math.min((H - y0 - b - 18 - foot - gap * (rows - 1)) / rows, land ? 300 : 96), oy = land ? (H - y0 - b - 18 - ch * 2 - gap) / 2 : 0;
  M.list.forEach((m, i) => {
    const x = x0 + (land ? i % cols * (cw + gap) : 0), y = y0 + oy + (land ? Math.floor(i / cols) : i) * (ch + gap), at = now.indexOf(i), on = at >= 0;
    const down = tap(x, y, cw, ch, () => { if (!pick) { h.practice(i); return; } if (on) { sfx.tick(false); return; } sfx.ding(i * 2); // 새로 고르면 가장 먼저 골라 둔 것과 바뀐다
      order = [...now.filter(k => !order.includes(k)), ...order.filter(k => now.includes(k))]; const out = order.shift(); order.push(i); pick.set(now.filter(k => k !== out).concat(i)); }), z = down ? .97 : 1;
    g.save(); g.translate(x + cw / 2, y + ch / 2); g.scale(z, z); g.translate(-cw / 2, -ch / 2); if (on) box(-4, -4, cw + 8, ch + 8, 24, '#ff6b58'); box(0, 0, cw, ch, 21, '#fff', 4);
    const tall = land && ch > 190, col = LEVEL[m.level] ?? BLUE, aw = tall ? cw - 12 : land ? Math.min(cw * .34, 74) : ch - 10, ah = tall ? ch * .47 : ch - 12; path(6, 6, aw, ah, 16); g.fillStyle = on || !pick ? '#d9d5ff' : '#e9eefa'; g.fill(); g.save(); g.clip(); m.art(6 + aw / 2, 6 + ah / 2, Math.min(aw, ah) * .82, ck); g.restore();
    const tx = tall ? 14 : aw + 16, tw = cw - tx - 10, ty = tall ? ah + 6 : 0, th = ch - ty, np = clamp(th * (land ? .19 : .3), 17, 28), sp1 = clamp(np * .66, 13, 17), L = lines(m.what, sp1, tw), all = np + 7 + sp1 + 6 + L.length * (sp1 + 3); let cy = ty + (th - all) / 2 + np / 2;
    text(m.name, tx, cy, np, INK, 'left', 0, tw - (on || (!pick && done.includes(i)) ? (land && !tall ? 18 : 30) : 0)); cy += np / 2 + 7 + sp1 / 2; const lw = Math.min(width(m.level, sp1), tw * .6); text(m.level, tx, cy, sp1, col, 'left', 0, tw * .6); text(m.gain, tx + lw + 9, cy, sp1, INK, 'left', 0, tw - lw - 9); cy += sp1 + 6;
    for (const s of L) { text(s, tx, cy, sp1, '#6b7ba6', 'left', 0, tw); cy += sp1 + 3; }
    if (on) { g.fillStyle = '#ff6b58'; const c = land && !tall ? 10 : 20; g.beginPath(); g.arc(cw - c, c, 15, 0, 7); g.fill(); text(String(at + 1), cw - c, c + 1, 18, '#fff', 'center'); }
    else if (!pick && done.includes(i)) { g.fillStyle = '#ffc331'; g.beginPath(); for (let k = 0; k < 10; k++) { const q = -Math.PI / 2 + k * Math.PI / 5, s = k % 2 ? 7 : 15; g.lineTo(cw - 21 + Math.cos(q) * s, 21 + Math.sin(q) * s); } g.closePath(); g.fill(); }
    g.restore();
  });
  // 마지막 칸(세로 화면에서는 맨 아래): 한마디와 다음으로 가는 버튼
  const x = land ? x0 + (n % cols) * (cw + gap) : x0, y = land ? y0 + oy + ch + gap : H - b - foot - 4, w = cw, hh = land ? ch : foot, f = clamp(w * .1, 17, 24), say = pick ? pick.sum(now) : '별은 익힌 기술', tip = pick ? '어려운 기술은 버튼이 4개, 놓치면 떨어져요' : '기록에 남지 않아요';
  if (land) { text(say, x + w / 2, y + hh * .17, f, INK, 'center', 0, w); const T = lines(tip, 15, w); T.forEach((s, i) => text(s, x + w / 2, y + hh * .17 + f * .5 + 14 + i * 18, 15, INK, 'center', 0, w)); const ph = Math.min(64, hh * .42); pill(pick ? '이대로!' : '경기하러', x + 4, y + hh - ph - 6, w - 8, ph, back, { ...(pick ? CORAL : SKY), px: Math.min(26, ph * .46), main: true, t: ck }); }
  else { const bw = w * .42; text(say, x + 6, y + 26, 22, INK, 'left', 0, w - bw - 16); text(tip, x + 6, y + 54, 15, INK, 'left', 0, w - bw - 16); pill(pick ? '이대로!' : '경기하러', x + w - bw, y + 8, bw, 62, back, { ...(pick ? CORAL : SKY), px: 25, main: true, t: ck }); }
}
