/* 캔버스 하나에 모든 화면을 그린다. 글자, 카드, 누를 수 있는 버튼 */
import { INK, type Look, type Pose, type Face, type Sport } from './athlete.ts';
import { stamp } from './sprite.ts';
import fontUrl from './jua-lite.woff2';

export const cv = document.createElement('canvas');
export const g = cv.getContext('2d')!;
export const view = { W: 0, H: 0, D: 1, Z: 1, l: 0, r: 0, t: 0, b: 0 };
export const SUN = '#ffc93d', PAPER = '#ffffff', TRACK = '#ff6450', BLUE = '#4a86ff', MUTE = '#5d5a75';
export const FONT = 'JuaLite,Jua,"Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR",sans-serif';

export function mount() {
  const page = { position: 'fixed', inset: '0', margin: '0', overflow: 'hidden', overscrollBehavior: 'none', background: '#7fd2fa', touchAction: 'none', userSelect: 'none', webkitUserSelect: 'none', webkitTouchCallout: 'none' };
  Object.assign(document.body.style, page);
  Object.assign(cv.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block', touchAction: 'none' });
  cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', '와다다 올림픽');
  document.body.append(cv);
  new FontFace('JuaLite', `url(${fontUrl})`).load().then(f => document.fonts.add(f)).catch(() => {});
}
/** 화면이 버벅이는 기기에서는 그림을 조금 거칠게 그려 빠르게 한다 */
export const quality = { q: 1 };
/** dense: 선생님 화면처럼 큰 화면에서 한눈에 많이 보여 줄 때. 글자를 덜 키운다 */
export function fit(dense = false) {
  const w = innerWidth, h = innerHeight, land = w > h;
  let dpr = Math.min(devicePixelRatio || 1, 2);
  if (w * h * dpr ** 2 > 3.4e6) dpr = Math.max(1, Math.sqrt(3.4e6 / w / h)); // 느린 기기 배려
  dpr = Math.max(Math.min(1, dpr), dpr * quality.q); // 화면 점보다 거칠게는 그리지 않는다. 선이 계단처럼 깨지지 않게
  cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
  // 큰 화면에서는 글자와 버튼도 함께 커진다. W, H는 확대하기 전의 크기
  const Z = view.Z = Math.max(1, Math.min(1.8, w / (land ? dense ? 1180 : 860 : 480), h / (land ? dense ? 660 : 430 : 760)));
  view.W = w / Z; view.H = h / Z; view.D = dpr * Z;
  const probe = document.createElement('div'); // 노치와 둥근 모서리를 피할 여백
  probe.style.cssText = 'position:fixed;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)';
  document.body.append(probe); const s = getComputedStyle(probe);
  view.t = parseFloat(s.paddingTop) || 0; view.r = parseFloat(s.paddingRight) || 0; view.b = parseFloat(s.paddingBottom) || 0; view.l = parseFloat(s.paddingLeft) || 0;
  view.t /= Z; view.r /= Z; view.b /= Z; view.l /= Z; probe.remove();
}

export function text(s: string, x: number, y: number, px: number, col: string, al: CanvasTextAlign = 'left', edge = 0, max = 0) {
  g.font = px + 'px ' + FONT;
  if (max) { const w = g.measureText(s).width; if (w > max) { px *= max / w; g.font = px + 'px ' + FONT; } }
  g.textAlign = al; g.textBaseline = 'middle';
  if (edge) { g.fillStyle = 'rgba(38,54,95,.38)'; g.fillText(s, x, y + Math.max(2, edge * .4)); } // 외곽선 대신 부드러운 그림자
  g.fillStyle = col; g.fillText(s, x, y);
}
export const width = (s: string, px: number) => { g.font = px + 'px ' + FONT; return g.measureText(s).width; };
export function box(x: number, y: number, w: number, h: number, r: number, fill: string, line = 0) {
  r = Math.min(r, h / 2, w / 2);
  if (line) { path(x, y + line * .9, w, h, r); g.fillStyle = 'rgba(30,70,130,.2)'; g.fill(); } // 외곽선 대신 바닥 그림자
  path(x, y, w, h, r); g.fillStyle = fill; g.fill();
}
export function path(x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
export function athlete(look: Look, x: number, y: number, h: number, pose: Pose, ph = 0, face: Face = 'go', flip = false, sport?: Sport) {
  stamp(g, look, pose, ph, face, x, y, h, view.D, flip, sport);
}

/* ----- 버튼: 그릴 때마다 누를 자리를 새로 적어 둔다 ----- */
interface Spot { x: number; y: number; w: number; h: number; go: () => void }
let spots: Spot[] = [], held: { x: number; y: number } | null = null, main: (() => void) | null = null;
export const clearSpots = () => { spots = []; main = null; };
export interface Style { fill?: string; col?: string; px?: number; sub?: string; big?: boolean; off?: boolean }
export function button(label: string, x: number, y: number, w: number, h: number, go: () => void, o: Style = {}) {
  const down = !!held && !o.off && held.x >= x && held.x <= x + w && held.y >= y && held.y <= y + h, px = o.px || 18, dy = down ? 3 : 0;
  g.save(); const col = o.off ? '#6b7ba6' : o.col || INK;
  box(x, y + dy, w, h, 18, o.off ? '#dbe5f4' : o.fill || '#eaf3fd', o.fill && !o.off ? 3 : 0);
  text(label, x + w / 2, y + dy + h / 2 - (o.sub ? 8 : -1), px, col, 'center', 0, w - 12);
  if (o.sub) text(o.sub, x + w / 2, y + dy + h / 2 + 13, 14, col, 'center', 0, w - 8);
  g.restore();
  if (!o.off) { spots.push({ x, y, w, h, go }); if (o.big) main = go; }
}
/** 직접 그린 버튼의 누를 자리를 적는다. 지금 눌려 있으면 true. main은 Enter로도 눌린다 */
export function tap(x: number, y: number, w: number, h: number, go: () => void, isMain = false) {
  spots.push({ x, y, w, h, go }); if (isMain) main = go;
  return !!held && held.x >= x && held.x <= x + w && held.y >= y && held.y <= y + h;
}
export const hold = (p: { x: number; y: number } | null) => { held = p; };
export function click(x: number, y: number) { for (const s of [...spots].reverse()) if (x >= s.x && x <= s.x + s.w && y >= s.y && y <= s.y + s.h) { s.go(); return true; } return false; }
export const enter = () => { if (main) main(); };
