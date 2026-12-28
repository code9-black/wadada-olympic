/* 선수 그림을 동작마다 한 번만 그려 두고 도장처럼 찍는다. 오래된 기기에서도 8명이 가볍게 달린다 */
import { drawAthlete, SPORT_OF, type Face, type Look, type Pose, type Sport } from './athlete.ts';
const FRAMES = 16, TURN = Math.PI * 2, HALF = .64, UP = 1.36, DOWN = .1, BIG = 420, MOST = 14e6; // MOST: 담아 둘 픽셀 수(약 56MB)
const kept = new Map<string, HTMLCanvasElement>(); let used = 0;
const size = (h: number, dense: number) => Math.min(BIG, Math.ceil(h * dense / 12) * 12);
function picture(look: Look, pose: Pose, n: number, face: Face, px: number, sport: Sport = SPORT_OF[pose]) {
  const id = [pose, sport, n, face, px, look.kind, look.hair, look.hairC, look.shirt, look.skin, look.acc, look.pants, look.shoe, look.no, look.build, look.girl].join();
  let pic = kept.get(id); if (pic) return pic;
  pic = document.createElement('canvas'); pic.width = Math.ceil(px * HALF * 2); pic.height = Math.ceil(px * (UP + DOWN));
  const area = pic.width * pic.height; if (used + area > MOST) { kept.clear(); used = 0; }
  const c = pic.getContext('2d')!; c.translate(pic.width / 2, px * UP); c.scale(px, px); drawAthlete(c, look, pose, ONCE.includes(pose) ? n / STEPS : n / FRAMES * TURN, face, sport);
  // 왼쪽 아래로 갈수록 은은한 그늘, 오른쪽 위에서 오는 빛
  c.globalCompositeOperation = 'source-atop'; const q = c.createLinearGradient(.3, -1, -.25, 0); q.addColorStop(0, 'rgba(255,255,255,.26)'); q.addColorStop(.45, 'rgba(255,255,255,0)'); q.addColorStop(1, 'rgba(50,50,150,.2)'); c.fillStyle = q; c.fillRect(-1, -2, 2, 3);
  kept.set(id, pic); used += area; return pic;
}
/* 출발을 기다리는 동안 달리는 동작을 조금씩 미리 그린다 */
let todo: (() => void)[] = [];
const ROUND: Pose[] = ['run', 'cheer', 'swim', 'glide', 'hang', 'land', 'carry', 'pull', 'duel', 'spar']; // 한 바퀴를 16장면으로 나눠 되풀이하는 동작(hang, land, duel, spar는 장면 번호)
const ONCE: Pose[] = ['archery', 'jump', 'javelin', 'fence', 'kick'], STEPS = 16; // 0에서 1까지 한 번 하는 동작도 16장면으로 나눈다
export function prepare(looks: Look[], h: number, dense: number) {
  const px = size(h, dense); kept.clear(); used = 0; todo = [];
  for (let n = 0; n < FRAMES; n++) for (const l of looks) todo.push(() => picture(l, 'run', n, 'go', px));
}
/** 종목이 쓸 장면을 직접 골라 미리 그린다: [모습, 동작, 박자, 표정, 배율] */
export function prepareList(list: [Look, Pose, number, Face, number][], h: number, sport: Sport) {
  kept.clear(); used = 0; todo = list.map(([l, pose, ph, face, dense]) => () => { picture(l, pose, frameOf(pose, ph), face, size(h, dense), sport); });
}
const frameOf = (pose: Pose, ph: number) => ONCE.includes(pose) ? Math.round(Math.max(0, Math.min(1, ph)) * STEPS) : ROUND.includes(pose) ? Math.floor(((ph / TURN) % 1 + 1) % 1 * FRAMES) % FRAMES : 0;
export const prepareSome = () => { todo.pop()?.(); todo.pop()?.(); };
const TALL = [.91, 1, 1.09], HELD: Pose[] = ['carry', 'pull', 'javelin'];
/** 발이 (x, y), 키가 h. dense는 화면 픽셀 배율 */
export function stamp(g: CanvasRenderingContext2D, look: Look, pose: Pose, ph: number, face: Face, x: number, y: number, h: number, dense: number, flip = false, sport?: Sport) {
  /* 키는 찍는 크기만 바꾼다. 철봉에서는 잡은 손, 물에서는 몸의 가운데가 제자리에 있어야 한다. 창은 화면에서 따로 그려서 손이 어긋나지 않게 그대로 둔다 */
  const h0 = h, z = HELD.includes(pose) ? 1 : TALL[look.tall ?? 1]; if (z !== 1) { y += h * (z - 1) * (pose === 'hang' || pose === 'bar' ? 1 : pose === 'swim' || pose === 'glide' || pose === 'tuck' ? .55 : 0); h *= z; }
  if (pose === 'trip') { g.save(); g.translate(x, y); g.scale(h, h); drawAthlete(g, look, pose, ph, face); g.restore(); return; } // 드물고 옆으로 넓은 동작
  const n = frameOf(pose, ph);
  const px = size(h0, dense), pic = picture(look, pose, n, face, px, sport), k = h / px;
  if (flip) { g.save(); g.translate(x, 0); g.scale(-1, 1); g.translate(-x, 0); }
  g.drawImage(pic, x - pic.width * k / 2, y - UP * h, pic.width * k, pic.height * k); if (flip) g.restore();
}
