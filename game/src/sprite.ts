/* 선수 그림을 동작마다 한 번만 그려 두고 도장처럼 찍는다. 오래된 기기에서도 8명이 가볍게 달린다 */
import { drawAthlete, type Face, type Look, type Pose } from './athlete.ts';
const FRAMES = 16, TURN = Math.PI * 2, HALF = .64, UP = 1.36, DOWN = .1, BIG = 420, MOST = 14e6; // MOST: 담아 둘 픽셀 수(약 56MB)
const kept = new Map<string, HTMLCanvasElement>(); let used = 0;
const size = (h: number, dense: number) => Math.min(BIG, Math.ceil(h * dense / 12) * 12);
function picture(look: Look, pose: Pose, n: number, face: Face, px: number) {
  const id = [pose, n, face, px, look.kind, look.hair, look.hairC, look.shirt, look.skin, look.acc, look.pants, look.shoe, look.no].join();
  let pic = kept.get(id); if (pic) return pic;
  pic = document.createElement('canvas'); pic.width = Math.ceil(px * HALF * 2); pic.height = Math.ceil(px * (UP + DOWN));
  const area = pic.width * pic.height; if (used + area > MOST) { kept.clear(); used = 0; }
  const c = pic.getContext('2d')!; c.translate(pic.width / 2, px * UP); c.scale(px, px); drawAthlete(c, look, pose, n / FRAMES * TURN, face);
  // 왼쪽 아래로 갈수록 은은한 그늘, 오른쪽 위에서 오는 빛
  c.globalCompositeOperation = 'source-atop'; const q = c.createLinearGradient(.3, -1, -.25, 0); q.addColorStop(0, 'rgba(255,255,255,.26)'); q.addColorStop(.45, 'rgba(255,255,255,0)'); q.addColorStop(1, 'rgba(50,50,150,.2)'); c.fillStyle = q; c.fillRect(-1, -2, 2, 3);
  kept.set(id, pic); used += area; return pic;
}
/* 출발을 기다리는 동안 달리는 동작을 조금씩 미리 그린다 */
let todo: (() => void)[] = [];
export function prepare(looks: Look[], h: number, dense: number) {
  const px = size(h, dense); kept.clear(); used = 0; todo = [];
  for (let n = 0; n < FRAMES; n++) for (const l of looks) todo.push(() => picture(l, 'run', n, 'go', px));
}
export const prepareSome = () => { todo.pop()?.(); todo.pop()?.(); };
/** 발이 (x, y), 키가 h. dense는 화면 픽셀 배율 */
export function stamp(g: CanvasRenderingContext2D, look: Look, pose: Pose, ph: number, face: Face, x: number, y: number, h: number, dense: number, flip = false) {
  if (pose === 'trip') { g.save(); g.translate(x, y); g.scale(h, h); drawAthlete(g, look, pose, ph, face); g.restore(); return; } // 드물고 옆으로 넓은 동작
  const n = pose === 'run' || pose === 'cheer' ? Math.floor(((ph / TURN) % 1 + 1) % 1 * FRAMES) % FRAMES : 0;
  const px = size(h, dense), pic = picture(look, pose, n, face, px), k = h / px;
  if (flip) { g.save(); g.translate(x, 0); g.scale(-1, 1); g.translate(-x, 0); }
  g.drawImage(pic, x - pic.width * k / 2, y - UP * h, pic.width * k, pic.height * k); if (flip) g.restore();
}
