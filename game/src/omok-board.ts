/* 오목판과 바둑돌 그림. 나뭇결과 윤기는 크기마다 한 번만 그려 두고 도장처럼 찍는다 */
import { N } from './omok-rules.ts';
import { g, view, path } from './screen.ts';
import { lin } from './duel.ts';

/** 가장자리가 스르르 사라지는 동그라미. hard는 진한 부분의 크기 0~1 */
function blurDot(c: CanvasRenderingContext2D, x: number, y: number, r: number, inner: string, outer: string, hard = .25) { const q = c.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, inner); q.addColorStop(hard, inner); q.addColorStop(1, outer); c.fillStyle = q; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
const kept = new Map<string, HTMLCanvasElement>();
function once(id: string, w: number, paint: (c: CanvasRenderingContext2D, w: number) => void) { let p = kept.get(id); if (p) return p; if (kept.size > 48) kept.clear(); p = document.createElement('canvas'); p.width = p.height = w; paint(p.getContext('2d')!, w); kept.set(id, p); return p; }
/** 판의 한 변에서 줄 사이의 간격과 첫 줄까지의 여백 */
export const SPAN = N - 1 + 2.1; export const cellOf = (S: number) => S / SPAN;
export const spot = (x: number, S: number, i: number) => x + cellOf(S) * (1.05 + i);

function wood(c: CanvasRenderingContext2D, w: number) {
  let seed = 11; const r = () => (seed = seed * 16807 % 2147483647) / 2147483647, u = w / SPAN, D = Math.max(1, w / 500);
  const round = (m: number, q: number) => { c.beginPath(); c.moveTo(m + q, m); c.arcTo(w - m, m, w - m, w - m, q); c.arcTo(w - m, w - m, m, w - m, q); c.arcTo(m, w - m, m, m, q); c.arcTo(m, m, w - m, m, q); c.closePath(); };
  round(0, u * .75); c.fillStyle = lin(c, 0, w, '#e2a55c', '#c27f3a', '#a96829'); c.fill(); const rim = u * .3; c.save(); round(rim, u * .5); c.clip();
  const base = c.createLinearGradient(0, 0, w, w * .25); ['#f8dca4', '#f1c885', '#f6d497', '#edbf79', '#f3cc8c'].forEach((s, i) => base.addColorStop(i / 4, s)); c.fillStyle = base; c.fillRect(0, 0, w, w);
  // 나뭇결: 옹이 두 곳을 비켜 흐르는 줄
  const knots = [[.7, .3, .05, .2], [.2, .78, .035, .16]]; for (let i = -4; i < 150; i++) {
    const x0 = (i + r() * .8) / 146 * w, dark = i % 9 === 0; c.strokeStyle = dark ? '#8f5420' : '#b87434'; c.globalAlpha = dark ? .3 : .08 + r() * .2; c.lineWidth = D * (dark ? 1.5 : .6 + r() * 1.3); c.beginPath();
    for (let k = 0; k <= 40; k++) { const y = k / 40; let x = x0 + Math.sin(y * 3.1 + x0 / w * 5) * w * .012 + Math.sin(y * 9 + x0 / w * 11) * w * .003; for (const [kx, ky, a, q] of knots) { const dx = x0 / w - kx; x += (dx < 0 ? -1 : 1) * a * w * Math.exp(-(dx * dx) / .006) * Math.exp(-((y - ky) ** 2) / (q * q)); } if (k) c.lineTo(x, y * w); else c.moveTo(x, 0); } c.stroke();
  }
  for (const [kx, ky, a] of knots) for (let k = 4; k > 0; k--) { c.globalAlpha = .07; c.fillStyle = '#9c5c24'; c.beginPath(); c.ellipse(kx * w, ky * w, a * w * .1 * k, a * w * .42 * k, 0, 0, 7); c.fill(); }
  c.lineWidth = D * .8; c.strokeStyle = '#8a4f1e'; for (let i = 0; i < 700; i++) { const x = r() * w, y = r() * w; c.globalAlpha = .05 + r() * .13; c.beginPath(); c.moveTo(x, y); c.lineTo(x + D * .4, y + w * (.004 + r() * .014)); c.stroke(); } c.globalAlpha = 1;
  const shine = c.createLinearGradient(0, 0, w, w); shine.addColorStop(0, 'rgba(255,255,255,.34)'); shine.addColorStop(.36, 'rgba(255,255,255,.04)'); shine.addColorStop(.5, 'rgba(255,255,255,.13)'); shine.addColorStop(.62, 'rgba(255,255,255,0)'); shine.addColorStop(1, 'rgba(110,55,10,.2)'); c.fillStyle = shine; c.fillRect(0, 0, w, w); c.restore();
  round(rim, u * .5); c.lineWidth = D * 1.6; c.strokeStyle = 'rgba(110,60,20,.5)'; c.stroke(); round(D * 1.2, u * .72); c.lineWidth = D * 2; c.strokeStyle = 'rgba(255,232,190,.6)'; c.stroke();
  // 줄. 화면 점에 맞춰서 흐려지지 않게
  const thin = Math.max(1, Math.round(u * .05)), thick = Math.max(2, Math.round(u * .1)), p = (i: number) => Math.round(spot(0, w, i)), a = p(0), z = p(N - 1); c.fillStyle = '#5a3212';
  for (let i = 0; i < N; i++) { const t = i === 0 || i === N - 1 ? thick : thin, q = p(i) - (t >> 1); c.globalAlpha = t === thin ? .82 : 1; c.fillRect(a - (thick >> 1), q, z - a + thick, t); c.fillRect(q, a - (thick >> 1), t, z - a + thick); } c.globalAlpha = 1;
  for (const i of [3, 9, 15]) for (const k of [3, 9, 15]) { c.beginPath(); c.arc(p(i), p(k), Math.max(1.8, u * .135), 0, 7); c.fill(); }
}
export function board(x: number, y: number, S: number) {
  const u = cellOf(S), px = Math.round(S * view.D), pic = once('w' + px, px, wood); g.fillStyle = 'rgba(30,60,120,.2)'; path(x + u * .25, y + u * 1.05, S - u * .5, S, u); g.fill(); path(x, y + u * .5, S, S, u * .75); g.fillStyle = '#87501f'; g.fill(); g.drawImage(pic, x, y, S, S);
}

/* 바둑돌. 그림 한 장의 폭은 반지름의 세 배 */
function pebble(white: boolean) {
  return (c: CanvasRenderingContext2D, w: number) => {
    const r = w / 3, o = w / 2; c.save(); c.translate(o, o); c.beginPath(); c.arc(0, 0, r, 0, 7); const q = c.createRadialGradient(-r * .35, -r * .42, r * .05, -r * .1, -r * .1, r * 1.12);
    (white ? [[0, '#ffffff'], [.5, '#fbf8f2'], [.8, '#ebe5da'], [1, '#bdb3a4']] : [[0, '#747b93'], [.28, '#3d4152'], [.68, '#1b1d28'], [1, '#07080d']] as [number, string][]).forEach(([k, s]) => q.addColorStop(k as number, s as string)); c.fillStyle = q; c.fill(); c.clip();
    if (white) { c.strokeStyle = 'rgba(170,150,125,.22)'; c.lineWidth = Math.max(.6, r * .035); for (let k = -3; k < 6; k++) { c.beginPath(); c.arc(-r * .5, -r * 2.6 + k * r * .3, r * 2.4, .7, 2); c.stroke(); } } // 조개껍데기 무늬
    const back = c.createRadialGradient(r * .42, r * .55, 0, r * .42, r * .55, r * .62); back.addColorStop(0, white ? 'rgba(255,246,225,.6)' : 'rgba(150,175,235,.3)'); back.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = back; c.fillRect(-r, -r, r * 2, r * 2);
    c.save(); c.translate(-r * .34, -r * .44); c.rotate(-.65); c.scale(1, .56); blurDot(c, 0, 0, r * .42, white ? 'rgba(255,255,255,1)' : 'rgba(255,255,255,.88)', 'rgba(255,255,255,0)'); c.restore(); c.restore();
  };
}
/** lift: 판에서 떠 있는 높이 0~1 */
export function stone(white: boolean, x: number, y: number, r: number, lift = 0, a = 1) {
  const D = view.D, px = Math.max(6, Math.ceil(r * 3 * D)), k = r * 1.5 * (1 + lift * .45), s = r * 1.5; g.globalAlpha = a * (1 - lift * .5);
  g.drawImage(once('s' + px, px, (c, w) => blurDot(c, w / 2, w / 2, w * .4, 'rgba(60,28,5,.75)', 'rgba(60,28,5,0)', .72)), x - s + r * (.1 + lift * .7), y - s + r * (.2 + lift * 1.1), s * 2, s * 2); g.globalAlpha = a; g.drawImage(once((white ? 'o' : 'x') + px, px, pebble(white)), x - k, y - k - lift * r * .9, k * 2, k * 2); g.globalAlpha = 1;
}
