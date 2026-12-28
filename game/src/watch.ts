/* 구경 화면: 선생님 화면이나 쉬는 친구를 위한 중계판. 어느 종목이든 모두의 진행과 점수를 한눈에 보여 준다 */
import { clamp } from './rules.ts';
import { INK } from './athlete.ts';
import { roar, sfx } from './sound.ts';
import { g, view, text, box, athlete, button, SUN, TRACK } from './screen.ts';
import { roomSky, round } from './home.ts';
import { gameOf } from './net.ts';
import type { Party, Seat } from './party.ts';
import type { Game, Sport } from './play.ts';

const { max, min, ceil, floor } = Math;
export function watch(p: Party, sport: Sport, leave: () => void): Game {
  let clock = 0, cheers = 0; const show = sport.board!, pair = !!gameOf(p.race.g).pair, all = p.race.tracks.map(t => t.filter(Boolean).map(id => p.seat(id))), people = all.flat(), at = new Map<string, number>(); sfx.ready(); roar(.3);
  const val = (s: Seat) => p.news.get(s.id)?.value ?? 0, state = (s: Seat) => { const n = p.news.get(s.id); return n ? show.text(n) : p.t < 0 ? '준비' : '하는 중'; };
  const better = (a: Seat, b: Seat) => show.order(p.news.get(a.id) ?? null, p.news.get(b.id) ?? null) || (a.id < b.id ? -1 : 1);
  const finished = () => people.every(s => p.news.get(s.id)?.fin || p.gone(s.id)) || p.t > p.limit;
  function draw() {
    const { W, H, l, r, t, b } = view, land = W > H; roomSky(); round('back', l + 10, t + 10, leave); const end = finished(); text(`${sport.name} ${p.t < 0 ? '곧 시작!' : end ? '결과' : '중계'}`, W / 2, t + 34, land ? clamp(H * .08, 28, 44) : 28, '#fff', 'center', 9, W - 140);
    const y0 = t + 68, y1 = H - b - 72, room = y1 - y0; if (pair) { // 대결마다 카드 한 장
      const n = all.length, cols = land ? n > 6 ? 3 : n > 1 ? 2 : 1 : n > 5 ? 2 : 1, rows = ceil(n / cols), gap = 10, cw = min(520, (W - l - r - 24 - gap * (cols - 1)) / cols), ch = min(150, (room - gap * (rows - 1)) / rows), x0 = (W - cw * cols - gap * (cols - 1)) / 2, oy = y0 + (room - ch * rows - gap * (rows - 1)) / 2;
      all.forEach((two, i) => {
        const x = x0 + (i % cols) * (cw + gap), y = oy + floor(i / cols) * (ch + gap), [a, c] = two, na = p.news.get(a.id), nc = c && p.news.get(c.id), sa = na?.value ?? 0, sc = c ? nc?.value ?? 0 : Number(na?.more[0] ?? 0), fin = na?.fin || nc?.fin; box(x, y, cw, ch, 20, '#fff', 4);
        const kid = (s: Seat | undefined, k: number, won: boolean) => { const cx = x + cw * (k ? .84 : .16), h = min(ch * .74, cw * .3), f = clamp(ch * .13, 12, 20); if (won) box(k ? x + cw * .68 : x + 6, y + 6, cw * .32 - 6, ch - 12, 16, '#ffe9b0'); if (s) athlete(s.look, cx, y + ch * .76, h, won ? 'cheer' : 'stand', clock * 6, 'joy', !!k, sport.kit); text(s?.name ?? 'NPC', cx, y + ch * .88, f, INK, 'center', 0, cw * .3); };
        kid(a, 0, !!fin && sa > sc); kid(c, 1, !!fin && sc > sa); const px = min(ch * .42, cw * .14); text(`${sa} : ${sc}`, x + cw / 2, y + ch * .46, px, TRACK, 'center', 0, cw * .34); text(fin ? '끝!' : p.t < 0 ? '준비' : '겨루는 중', x + cw / 2, y + ch * .8, clamp(ch * .13, 12, 18), '#7d90b8', 'center');
      });
    } else {
      const list = [...people].sort(better), n = list.length, cols = n > 10 ? land ? 2 : 1 : 1, rows = ceil(n / cols), lh = min(58, room / rows), cw = min(860, (W - l - r - 24) / cols - 6), x0 = (W - (cw + 6) * cols) / 2, oy = y0 + max(0, (room - lh * rows) / 2), many = all.length > 1;
      list.forEach((s, i) => { // 순위가 바뀌면 줄이 스르르 움직인다
        const was = at.get(s.id) ?? i, now = was + (i - was) * .12; at.set(s.id, now); const k = clamp(now, 0, n - 1), c = floor(k / rows + 1e-6), x = x0 + c * (cw + 6), y = oy + (k - c * rows) * lh, h = lh - 5, f = clamp(h * .42, 11, 22), nw = min(cw * .3, f * 7.4), sw = min(cw * .25, f * 6), bx = x + h * .95 + nw, bw = cw - h * .95 - nw - sw - 14, q = clamp(val(s) / show.full, 0, 1), done = p.news.get(s.id)?.fin;
        box(x, y, cw, h, 15, i === 0 && val(s) ? '#fff0b8' : '#fff', 3); text(String(i + 1), x + h * .48, y + h / 2 + 1, f * 1.1, i ? INK : TRACK, 'center'); text((many ? race(s) : '') + s.name, x + h * .95, y + h / 2 + 1, f, INK, 'left', 0, nw - 8);
        box(bx, y + h * .36, bw, h * .28, h, '#e1eaf7'); if (q > 0) box(bx, y + h * .36, max(h * .28, bw * q), h * .28, h, s.look.shirt === '#ffffff' ? SUN : s.look.shirt); athlete(s.look, bx + bw * q, y + h * .94, h * .98, done ? 'cheer' : sport.pose === 'run' || sport.id === 'swim' ? 'run' : 'stand', clock * (done ? 6 : 11) + i, 'joy', false, sport.kit);
        text(p.gone(s.id) && !done ? '나갔어요' : state(s), x + cw - 12, y + h / 2 + 1, f, INK, 'right', 0, sw);
      });
    }
    const w = min(320, W * .42), n = p.next, y = H - b - 64; button('대기실', W / 2 - w - 6, y, w, 54, leave, { px: 21, fill: '#fff' }); button(n.label, W / 2 + 6, y, w, 54, () => n.go?.(), { px: n.go ? 25 : 19, off: !n.go, big: true, fill: TRACK, col: '#fff' });
    if (end && !cheers) { cheers = clock; sfx.win(); roar(.7); }
  }
  const race = (s: Seat) => all.findIndex(t => t.some(o => o.id === s.id)) + 1 + '조 ';
  return { playing: false, press() {}, update(dt) { clock += dt; if (cheers && clock - cheers > 4) roar(.1); }, draw };
}
