/* ===== 여러 종목이 함께 쓰는 선수 캐릭터: 체육대회 아이들 =====
   발이 (0,0), 키가 1인 좌표에 오른쪽을 보고 그린다.
   몸은 관절 각도로, 옷과 도구는 종목별 설정으로 갈아 끼운다. */
export interface Look { hair: number; hairC: string; shirt: string; skin: string; acc: number; pants?: string; shoe?: string; no?: string; kind?: Kind; /** 키 0~2. 그림을 찍을 때(sprite.ts) 크기만 바꾼다 */ tall?: number; /** 몸 0~2 */ build?: number; girl?: boolean }
/** 사람이 기본이고, 같은 몸에 동물 머리를 끼울 수 있다 */
export type Kind = 'kid' | 'hamster' | 'frog' | 'dog'
export type Sport = 'track' | 'swim' | 'archery' | 'bar' | 'fence' | 'tkd';
export type Pose = 'run' | 'set' | 'stand' | 'cheer' | 'trip' | 'swim' | 'glide' | 'tuck' | 'archery' | 'bar' | 'jump' | 'javelin' | 'fence' | 'kick' | 'hang' | 'land' | 'carry' | 'pull' | 'duel' | 'spar';
export type Face = 'go' | 'joy' | 'ouch';
export const INK = '#26365f';
export const HAIRS = ['짧은 머리', '뾰족 머리', '묶은 머리', '동글 머리', '단발머리', '양갈래'];
export const ACCS = ['없음', '머리띠', '안경', '모자', '토끼 귀', '거북 등딱지', '왕관'];
export const SHOES = ['#ffffff', '#ff6b58', '#4a86ff', '#ffc62e', '#35b56a', '#9068ea'];
export const SHIRTS = ['#ff4b3a', '#3d7dff', '#ffc62e', '#35b56a', '#ff7ab0', '#9068ea'];

type P = [number, number];
type C = CanvasRenderingContext2D;
/** 팔다리: 각도(0=아래, +=앞)와 굽힘, 또는 손이 갈 자리 */
interface Limb { a?: number; k?: number; to?: P; bend?: number; foot?: number }
interface Rig { hip: P; lean: number; head: number; arms: [Limb, Limb]; legs: [Limb, Limb]; reach?: number; rot?: number; pivot?: P; lift?: number }

/** 외곽선: 굵은 검정 대신 색마다 한 톤 짙은 얇은 선 */
export const LINE = { w: .008 };
const TAU = Math.PI * 2, { sin, cos, PI, max, abs, hypot, atan2 } = Math;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (t: number) => { t = max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
/** 시각표(시각, 값, 시각, 값...)를 부드럽게 잇는다 */
const key = (t: number, ...k: number[]) => { for (let i = 0; i < k.length - 2; i += 2) if (t <= k[i + 2]) return mix(k[i + 1], k[i + 3], ease((t - k[i]) / (k[i + 2] - k[i]))); return k[k.length - 1]; };
const tones = new Map<string, string>();
function dark(hex: string, f = .8) {
  const id = hex + f; let v = tones.get(id);
  if (!v) { const n = parseInt(hex.slice(1), 16); v = `rgb(${(n >> 16) * f | 0},${(n >> 8 & 255) * f | 0},${Math.min(255, (n & 255) * (f + .08)) | 0})`; tones.set(id, v); }
  return v;
}
const at = (p: P, a: number, l: number): P => [p[0] + sin(a) * l, p[1] + cos(a) * l];
const along = (p: P, q: P, t: number): P => [mix(p[0], q[0], t), mix(p[1], q[1], t)];

/* ---------- 동작 ---------- */
const S = (r: Partial<Rig>): Rig => ({ hip: [0, -.37], lean: 0, head: 0, arms: [{ a: .35, k: .35 }, { a: -.4, k: .35 }], legs: [{ a: -.14, k: .05, foot: 0 }, { a: .16, k: .05, foot: 0 }], ...r });
/** t: 달리기와 헤엄은 라디안 박자, 나머지 종목은 0~1 진행 */
function rig(pose: Pose, t: number): Rig {
  const s = sin(t), k = cos(t);
  switch (pose) {
    case 'run': return S({
      hip: [0, -.37 - abs(k) * .045], lean: .24, head: .02,
      legs: [{ a: s * .98 + .2, k: .28 + max(0, k) * 1.55 }, { a: -s * .98 + .2, k: .28 + max(0, -k) * 1.55 }],
      arms: [{ a: -s * 1.05 - .1, k: 1.55 }, { a: s * 1.05 - .1, k: 1.55 }] });
    case 'carry': return S({ // 창을 어깨 위로 들고 달리기. 창은 화면에서 그린다. 손은 늘 (-.05, -.77)
      hip: [0, -.37 - abs(k) * .03], lean: .16, head: .02, arms: [{ to: [-.05, -.77], bend: -1 }, { a: s * .8 + .1, k: 1.3 }], legs: [{ a: s * .95 + .2, k: .28 + max(0, k) * 1.45 }, { a: -s * .95 + .2, k: .28 + max(0, -k) * 1.45 }] });
    case 'pull': return S({ // 창을 뒤로 당긴 채 달리기. 손은 늘 (-.27, -.6)
      hip: [0, -.365 - abs(k) * .025], lean: -.2, head: .2, reach: 1.1, arms: [{ to: [-.27, -.6], bend: 1 }, { a: 1.85, k: .1 }], legs: [{ a: s * .8 + .15, k: .25 + max(0, k) * 1.1 }, { a: -s * .8 + .15, k: .25 + max(0, -k) * 1.1 }] });
    case 'set': return S({ hip: [-.1, -.4], lean: 1.25, head: .35, legs: [{ a: 1.05, k: 1.6, foot: .5 }, { a: -.15, k: .55, foot: .6 }], arms: [{ to: [.24, -.03], bend: -1 }, { to: [.17, -.03], bend: -1 }], reach: 1.12 });
    case 'trip': return S({ rot: 1.2, lift: -.03, hip: [-.1, -.32], head: -.2, legs: [{ a: .5, k: .9 }, { a: -.5, k: .4 }], arms: [{ a: 2.4, k: .3 }, { a: 2, k: .4 }] });
    case 'cheer': { const w = sin(t * 2) * .16; return S({ hip: [0, -.37 - abs(s) * .09], arms: [{ a: -2.55 - w, k: -.25 }, { a: 2.55 + w, k: .25 }], legs: [{ a: -.2, k: abs(s) * .7 }, { a: .22, k: abs(s) * .5 }], reach: 1.12 }); }
    case 'swim': return S({ // 자유형. 물 위에 엎드려 양팔을 번갈아 돌린다
      rot: PI / 2 - .06, pivot: [0, -.55], head: -.62, reach: 1.22, lean: sin(t) * .03,
      arms: [{ a: PI - t, k: .15 + max(0, sin(t)) * .9 }, { a: -t, k: .15 + max(0, -sin(t)) * .9 }],
      legs: [{ a: sin(t * 3) * .24, k: .14 + max(0, k) * .16, foot: -.9 }, { a: -sin(t * 3) * .24, k: .2, foot: -.9 }] });
    case 'glide': return S({ // 물속에서 두 팔을 모아 뻗고 돌고래처럼 다리를 찬다
      rot: PI / 2 - .06, pivot: [0, -.55], head: -.3, reach: 1.25, arms: [{ a: PI - .1, k: .04 }, { a: PI - .02, k: .04 }],
      legs: [{ a: sin(t) * .16, k: .08 + max(0, s) * .3, foot: -.9 }, { a: sin(t) * .16 - .05, k: .08 + max(0, s) * .3, foot: -.9 }] });
    case 'tuck': return S({ hip: [-.02, -.4], lean: .75, head: .5, arms: [{ a: .75, k: .7 }, { a: .6, k: .7 }], legs: [{ a: 1.75, k: 2.25 }, { a: 1.6, k: 2.25 }] });
    case 'archery': { // 0~.55 당기기, .55~.75 겨누기, .75 놓기
      const d = key(t, 0, 0, .1, 0, .5, 1, .76, 1, .8, 1.12, 1, .2);
      return S({ lean: -.05, head: .02, reach: 1.1, arms: [{ to: [mix(.29, .02, d), mix(-.63, -.655, d)], bend: 1 }, { to: [.35, -.63], bend: 1 }], legs: [{ a: -.32, k: .04, foot: 0 }, { a: .3, k: .06, foot: 0 }] }); }
    case 'bar': { // 철봉에 매달려 크게 한 바퀴
      const a = t * TAU, tuck = max(0, sin(a)) * .5; return S({ rot: -a, pivot: [0, -1], lean: 0, head: .1, reach: 1.75, arms: [{ to: [-.05, -1], bend: 1 }, { to: [.06, -1], bend: 1 }], legs: [{ a: -.12 + tuck, k: .06, foot: -.8 }, { a: -.2 + tuck, k: .06, foot: -.8 }] }); }
    case 'hang': { // 철봉에 매달린 모습 16가지. 도는 것은 화면에서 한다. 0~10은 다리를 뒤에서 앞으로, 14와 15는 철봉을 놓고 나는 모습(다리 벌리기, 쭉 펴기)
      const n = Math.round(t / TAU * 16);
      if (n === 14) return S({ hip: [0, -.42], lean: .3, head: -.1, reach: 1.2, arms: [{ a: 1.1, k: .05 }, { a: .8, k: .05 }], legs: [{ a: 1.45, k: 0, foot: 0 }, { a: -1.45, k: 0, foot: -1.4 }] });
      if (n === 15) return S({ hip: [0, -.4], lean: -.05, head: -.1, arms: [{ a: .35, k: 1.7 }, { a: .2, k: 1.8 }], legs: [{ a: .05, k: .02, foot: -.9 }, { a: -.03, k: .02, foot: -.9 }] });
      const a = -.62 + .16 * Math.min(n, 10), hold: Limb = { to: [.05, -1], bend: 1 }, legs: [Limb, Limb] = n === 11 ? [{ a: 1.7, k: 2 }, { a: 1.5, k: 2 }] : n > 11 ? [{ a: .95, k: .05, foot: -.4 }, { a: -.8, k: .05, foot: -1 }] : [{ a, k: .06 + max(0, -a) * .5, foot: a - .8 }, { a: a - .07, k: .06 + max(0, -a) * .5, foot: a - .8 }];
      return S({ hip: [-a * .09, -.37], lean: a * .16, head: n > 11 ? -.1 : a * .25, reach: 1.75, arms: [n > 11 ? { a: n % 2 ? 1.75 : 2.15, k: n % 2 ? .1 : .5 } : { to: [-.04, -1], bend: 1 }, hold], legs }); }
    case 'land': { // 0 발을 뻗기, 1 깊게 굽히기, 2 일어서기, 3 두 팔 번쩍, 4 엉덩방아, 5 한 발 내딛기
      const n = Math.round(t / TAU * 16);
      if (n === 0) return S({ hip: [0, -.39], lean: .1, arms: [{ a: 2.7, k: .1 }, { a: 2.5, k: .1 }], legs: [{ a: .18, k: .12, foot: 0 }, { a: .08, k: .12, foot: 0 }] });
      if (n === 1) return S({ hip: [-.1, -.2], lean: .62, head: -.35, arms: [{ a: 1.5, k: .1 }, { a: 1.35, k: .1 }], legs: [{ a: 1.25, k: 1.95, foot: 0 }, { a: 1.1, k: 1.8, foot: 0 }] });
      if (n === 2) return S({ hip: [-.04, -.3], lean: .3, head: -.15, arms: [{ a: 1.5, k: .1 }, { a: 1.3, k: .1 }], legs: [{ a: .76, k: 1.15, foot: 0 }, { a: .66, k: 1.05, foot: 0 }] });
      if (n === 4) return S({ hip: [-.12, -.075], lean: -.35, head: .3, arms: [{ a: -.75, k: 0 }, { a: -.55, k: 0 }], legs: [{ a: 1.5, k: .02, foot: -1.3 }, { a: 1.32, k: -.2, foot: -1.3 }] });
      if (n === 5) return S({ hip: [0, -.335], lean: .22, arms: [{ a: 1.9, k: .2 }, { a: -1.9, k: -.2 }], legs: [{ a: .62, k: .5, foot: 0 }, { a: -.42, k: .3, foot: .5 }] });
      return S({ lean: -.06, head: -.05, reach: 1.3, arms: [{ a: -2.45, k: -.08 }, { a: 2.45, k: .08 }], legs: [{ a: .05, k: .03, foot: 0 }, { a: -.03, k: .03, foot: 0 }] }); }
    case 'jump': { // 구름, 공중 자세, 착지 준비
      const f = ease((t - .35) / .4); return S({ hip: [0, -.4], lean: mix(-.12, .55, f), head: mix(0, -.25, f), reach: 1.1,
        arms: [{ a: mix(2.75, 1.45, f), k: .15 }, { a: mix(2.3, 1.2, f), k: .2 }], legs: [{ a: mix(.75, 1.5, f), k: mix(1.1, .22, f) }, { a: mix(-.75, 1.28, f), k: mix(.7, .25, f) }] }); }
    case 'javelin': { // 뒤로 젖히고, 던지고, 따라 뻗기
      const th = key(t, 0, 0, .42, 0, .56, 1, 1, 1), w = key(t, 0, .7, .35, 1, 1, 1);
      return S({ hip: [mix(-.03, .05, th), -.355], lean: mix(-.3 * w, .42, th), head: mix(.18, -.2, th), reach: 1.12,
        arms: [{ a: mix(-1.95, 1.25, th) - (th > 0 && th < 1 ? sin(th * PI) * 2.6 : 0), k: mix(-.25, .15, th) }, { a: mix(1.75, -.5, th), k: mix(.1, .5, th) }],
        legs: [{ a: mix(-.5, -.75, th), k: mix(.45, .35, th), foot: mix(0, .5, th) }, { a: mix(.62, .5, th), k: mix(.05, .4, th), foot: 0 }] }); }
    case 'fence': { // 겨눔에서 찌르기
      const g = key(t, 0, 0, .3, 0, .45, 1, .7, 1, 1, 0);
      return S({ hip: [mix(-.03, .06, g), mix(-.32, -.255, g)], lean: mix(.02, .32, g), head: mix(0, -.24, g), reach: mix(1, 1.18, g),
        arms: [{ a: mix(.75, 1.62, g), k: mix(.95, .02, g) }, { a: mix(-1.9, -1.2, g), k: mix(-1.35, -.1, g) }],
        legs: [{ a: mix(.75, 1.25, g), k: mix(.8, 1.22, g), foot: 0 }, { a: mix(-.42, -1.08, g), k: mix(.5, .06, g), foot: 0 }] }); }
    case 'kick': { // 무릎 들기, 차기, 거두기
      const u = key(t, 0, 0, .28, 1, .75, 1, 1, 0), x = key(t, 0, 0, .28, 0, .4, 1, .6, 1, .75, 0, 1, 0);
      return S({ hip: [0, -.375], lean: mix(.03, -.5, u * (.45 + x * .55)), head: mix(0, .3, u), arms: [{ a: mix(.7, -.35, x), k: mix(1.6, .75, x) }, { a: mix(.95, .75, u), k: 1.65 }],
        legs: [{ a: mix(.3, 1.98, u), k: mix(.25, mix(1.7, .02, x), u), foot: u > .25 ? mix(-1.2, -1.75, x) : 0 }, { a: -.1, k: .06, foot: 0 }] }); }
    case 'duel': { // 펜싱 12장면. 0, 1 겨눔, 2, 3 걸음, 4 팔 당기기, 5, 6 찌르기, 7 빗나가 쏠림, 8 맞음, 9 칼 세워 막기, 10 닿은 찌르기, 11 칼 인사
      const n = Math.round(t / TAU * 16), back: Limb = { a: -1.9, k: -1.35 }, on: [Limb, Limb] = [{ a: .75, k: .8, foot: 0 }, { a: -.42, k: .5, foot: 0 }];
      if (n === 1) return S({ hip: [-.03, -.305], lean: .03, arms: [{ a: .7, k: 1 }, back], legs: [{ a: .82, k: .95, foot: 0 }, { a: -.45, k: .62, foot: 0 }] });
      if (n === 2) return S({ hip: [-.02, -.31], lean: .08, arms: [{ a: .75, k: .95 }, back], legs: [{ a: 1.02, k: .8, foot: -.25 }, { a: -.62, k: .4, foot: .2 }] });
      if (n === 3) return S({ hip: [-.02, -.34], lean: .04, arms: [{ a: .75, k: .95 }, back], legs: [{ a: .5, k: .6, foot: 0 }, { a: -.12, k: .5, foot: 0 }] });
      if (n === 4) return S({ hip: [-.12, -.3], lean: -.2, head: .16, arms: [{ a: -.75, k: 2.35 }, { a: -2.2, k: -1 }], legs: [{ a: .85, k: .6, foot: 0 }, { a: -.3, k: .85, foot: 0 }] });
      if (n === 5) return S({ hip: [.02, -.3], lean: .16, head: -.12, reach: 1.1, arms: [{ a: 1.35, k: .35 }, { a: -1.6, k: -.7 }], legs: [{ a: 1.35, k: 1, foot: -.4 }, { a: -.75, k: .25, foot: .2 }] });
      if (n === 6 || n === 10) return S({ hip: [.06, -.255], lean: .32, head: -.24, reach: 1.18, arms: [{ a: 1.62, k: .02 }, { a: -1.2, k: -.1 }], legs: [{ a: 1.25, k: 1.22, foot: 0 }, { a: -1.08, k: .06, foot: 0 }] });
      if (n === 7) return S({ hip: [.06, -.25], lean: .56, head: -.1, arms: [{ a: .75, k: .35 }, { a: -1.7, k: .3 }], legs: [{ a: 1.25, k: 1.22, foot: 0 }, { a: -1.02, k: .1, foot: .2 }] });
      if (n === 8) return S({ hip: [-.08, -.335], lean: -.3, head: .22, arms: [{ a: 1.2, k: .6 }, { a: -1.1, k: -.5 }], legs: [{ a: .62, k: .3, foot: -.2 }, { a: -.25, k: .4, foot: 0 }] });
      if (n === 9) return S({ hip: [-.06, -.31], lean: -.08, arms: [{ a: .95, k: 1.05 }, back], legs: on });
      if (n === 11) return S({ arms: [{ a: .5, k: 2.2 }, { a: -.3, k: .1 }], legs: [{ a: .06, k: .03, foot: 0 }, { a: -.06, k: .03, foot: 0 }] });
      return S({ hip: [-.03, -.32], lean: .02, arms: [{ a: .75, k: .95 }, back], legs: on }); }
    case 'spar': { // 태권도 16장면. 0, 1 겨루기 자세, 2 막기, 3~5 몸통차기, 6~8 머리차기, 9 휘청, 10 맞음, 11 차렷, 12 경례, 13 얼굴막기, 14, 15 뒤차기(뒤돌아 선 채로 그린다)
      const n = Math.round(t / TAU * 16), stand: Limb = { a: -.1, k: .08, foot: 0 }, fists: [Limb, Limb] = [{ a: .7, k: 1.6 }, { a: .95, k: 1.65 }];
      if (n === 1) return S({ hip: [0, -.375], lean: .05, arms: [{ a: .85, k: 1.5 }, { a: .5, k: 1.8 }], legs: [{ a: .4, k: .42, foot: .1 }, { a: -.36, k: .42, foot: .3 }] });
      if (n === 2) return S({ hip: [-.05, -.32], lean: -.05, head: .08, reach: 1.2, arms: [{ to: [.2, -.4], bend: -1 }, { to: [.2, -.64], bend: 1 }], legs: [{ a: .62, k: .6, foot: 0 }, { a: -.5, k: .35, foot: 0 }] });
      if (n === 13) return S({ hip: [-.05, -.345], lean: -.1, head: .1, reach: 1.25, arms: [{ to: [.24, -.98], bend: -1 }, { to: [.12, -1.02], bend: 1 }], legs: [{ a: .5, k: .5, foot: 0 }, { a: -.48, k: .3, foot: 0 }] });
      if (n === 14) return S({ hip: [0, -.36], lean: .3, head: .1, arms: [{ a: .9, k: 1.7 }, { a: .5, k: 1.8 }], legs: [{ a: 1.15, k: 2, foot: -.2 }, stand] });
      if (n === 15) return S({ hip: [-.02, -.375], lean: .82, head: -.25, arms: [{ a: .7, k: 1.6 }, { a: .35, k: 1.7 }], legs: [{ a: -1.66, k: .03, foot: 1.4 }, { a: .16, k: .05, foot: .1 }] });
      if (n === 3) return S({ hip: [-.02, -.36], lean: -.06, head: .06, arms: [{ a: -.5, k: 1.3 }, { a: 1, k: 1.6 }], legs: [{ a: 1.45, k: 1.75, foot: -.5 }, stand] });
      if (n === 4) return S({ hip: [.03, -.365], lean: -.2, head: .14, arms: [{ a: -.6, k: .9 }, { a: .9, k: 1.6 }], legs: [{ a: 1.6, k: .85, foot: -1.1 }, stand] });
      if (n === 5) return S({ hip: [.08, -.365], lean: -.34, head: .24, arms: [{ a: -.8, k: .5 }, { a: .8, k: 1.6 }], legs: [{ a: 1.68, k: .03, foot: -1.6 }, { a: -.24, k: .05, foot: .15 }] });
      if (n === 6) return S({ hip: [-.1, -.32], lean: -.34, head: .28, arms: [{ a: -1.15, k: .25 }, { a: -.75, k: .3 }], legs: [{ a: .95, k: .5, foot: -.5 }, { a: -.05, k: .62, foot: 0 }] });
      if (n === 7) return S({ hip: [0, -.375], lean: -.42, head: .34, arms: [{ a: -.5, k: .8 }, { a: 1.2, k: 1.4 }], legs: [{ a: 2.15, k: 1.7, foot: -.8 }, stand] });
      if (n === 8) return S({ hip: [.06, -.4], lean: -.62, head: .5, arms: [{ a: -.9, k: .4 }, { a: .9, k: 1.2 }], legs: [{ a: 2.42, k: .02, foot: -2.2 }, { a: -.12, k: .03, foot: .5 }] });
      if (n === 9) return S({ hip: [.02, -.33], lean: .48, head: -.2, arms: [{ a: 1.9, k: .2 }, { a: -1.7, k: -.2 }], legs: [{ a: .7, k: .5, foot: 0 }, { a: -.6, k: .5, foot: .6 }] });
      if (n === 10) return S({ hip: [-.07, -.335], lean: -.26, head: .3, arms: [{ a: 1.1, k: .5 }, { a: 1.3, k: .4 }], legs: [{ a: .6, k: .25, foot: -.25 }, { a: -.3, k: .45, foot: 0 }] });
      if (n === 11 || n === 12) return S({ lean: n === 12 ? .85 : 0, head: n === 12 ? .25 : 0, hip: [n === 12 ? -.05 : 0, -.37], arms: [{ a: n === 12 ? .15 : .06, k: .04 }, { a: n === 12 ? .1 : -.06, k: .04 }], legs: [{ a: n === 12 ? .14 : .03, k: .02, foot: 0 }, { a: n === 12 ? .08 : -.03, k: .02, foot: 0 }] });
      return S({ hip: [-.01, -.345], lean: .05, arms: fists, legs: [{ a: .48, k: .5, foot: 0 }, { a: -.42, k: .42, foot: .1 }] }); }
    default: return S({ hip: [0, -.37 + sin(t) * .004] });
  }
}

/* ---------- 종목별 옷 ---------- */
interface Kit { sleeve: number; sleeveC?: string; top?: string; leg: number; legC?: string; feet: 'shoe' | 'bare' | 'sock'; footC?: string }
function kit(sp: Sport, k: Look): Kit {
  const pants = k.pants ?? '#2b3566';
  switch (sp) {
    case 'swim': return { sleeve: 0, leg: .62, legC: k.shirt, feet: 'bare' };
    case 'archery': return { sleeve: .72, leg: 2, legC: '#f4f1ea', feet: 'shoe' };
    case 'bar': return { sleeve: 0, leg: 2, legC: '#f7f7fb', feet: 'sock', footC: '#f7f7fb' };
    case 'fence': return { sleeve: 2, sleeveC: '#f7f7fb', top: '#f7f7fb', leg: 1.25, legC: '#f7f7fb', feet: 'shoe' };
    case 'tkd': return { sleeve: 1.7, sleeveC: '#fbfaf5', top: '#fbfaf5', leg: 1.72, legC: '#fbfaf5', feet: 'bare' };
    default: return { sleeve: 0, leg: .72, legC: pants, feet: 'shoe' };
  }
}
export const SPORT_OF: Record<Pose, Sport> = { run: 'track', set: 'track', stand: 'track', cheer: 'track', trip: 'track', jump: 'track', javelin: 'track', carry: 'track', pull: 'track', swim: 'swim', glide: 'swim', tuck: 'swim', archery: 'archery', bar: 'bar', hang: 'bar', land: 'bar', fence: 'fence', duel: 'fence', kick: 'tkd', spar: 'tkd' };

/* ---------- 그리기 ---------- */
export function drawAthlete(c: C, look: Look, pose: Pose, ph = 0, face: Face = 'go', sport: Sport = SPORT_OF[pose]) {
  const bw = [.85, 1, 1.2][look.build ?? 1], lw = [.9, 1, 1.13][look.build ?? 1], r = rig(pose, ph), kt = kit(sport, look), skin = look.skin || '#f7cfa5', hairC = look.hairC || '#3a2a2a', reach = r.reach ?? 1, kind = look.kind ?? 'kid', beast = kind === 'hamster' || kind === 'frog' || kind === 'dog';
  /* 굵은 외곽선 + 그늘 한 겹 */
  const part = (col: string, path: () => void, sx = .014, sy = -.012, line = LINE.w) => {
    line = Math.min(line, LINE.w);
    c.beginPath(); path(); c.lineJoin = c.lineCap = 'round'; c.strokeStyle = dark(col, .5); c.lineWidth = line * 2; c.stroke();
    c.fillStyle = dark(col, .84); c.fill(); c.save(); c.clip(); c.translate(sx, sy); c.beginPath(); path(); c.fillStyle = col; c.fill(); c.restore();
  };
  const cap = (p: P, r1: number, q: P, r2: number) => {
    const a = atan2(q[1] - p[1], q[0] - p[0]); c.moveTo(p[0] + cos(a + PI / 2) * r1, p[1] + sin(a + PI / 2) * r1);
    c.arc(p[0], p[1], r1, a + PI / 2, a + PI * 1.5); c.arc(q[0], q[1], r2, a - PI / 2, a + PI / 2); c.closePath();
  };
  const line = (w: number, col: string, ...pts: P[]) => { c.beginPath(); c.lineWidth = w; c.strokeStyle = col; c.lineCap = c.lineJoin = 'round'; pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.stroke(); };
  const inked = (w: number, col: string, ...pts: P[]) => { line(w + LINE.w * 2, dark(col, .5), ...pts); line(w, col, ...pts); };

  c.save();
  const pv = r.pivot ?? [0, 0]; c.translate(0, r.lift ?? 0);
  if (r.rot) { c.translate(pv[0], pv[1]); c.rotate(r.rot); c.translate(-pv[0], -pv[1]); }
  const hip = r.hip, up = (l: number): P => [hip[0] + sin(r.lean) * l, hip[1] - cos(r.lean) * l], sh = up(.215), neck = up(.26);
  const hd: P = [neck[0] + sin(r.lean + r.head) * .155 + .012, neck[1] - cos(r.lean + r.head) * .155];

  const solve = (o: P, l: Limb, u: number, v: number, sgn: number): [P, P] => {
    if (!l.to) { const e = at(o, l.a!, u); return [e, at(e, l.a! + sgn * (l.k ?? 0), v)]; }
    const dx = l.to[0] - o[0], dy = l.to[1] - o[1], d = Math.min(hypot(dx, dy), u + v - .001), a = atan2(dx, dy), q = Math.acos(max(-1, Math.min(1, (u * u + d * d - v * v) / (2 * u * d))));
    return [at(o, a + q * (l.bend ?? 1), u), at(o, a, d)];
  };
  const arms = r.arms.map((l, i) => { const o: P = [sh[0] + (i ? .03 : -.022), sh[1] + .028]; return [o, ...solve(o, l, .135 * reach, .125 * reach, 1)] as [P, P, P]; });
  const legs = r.legs.map((l, i) => { const o: P = [hip[0] + (i ? .022 : -.018), hip[1] + .01]; return [o, ...solve(o, l, .165, .155, -1), l.foot] as [P, P, P, number | undefined]; });

  const arm = (i: number) => {
    const [o, e, h] = arms[i], glove = sport === 'fence' && i === 0;
    part(skin, () => { cap(o, .036 * lw, e, .031 * lw); cap(e, .031 * lw, h, .025 * lw); });
    part(glove ? '#e9e4d6' : skin, () => c.arc(h[0], h[1], .036, 0, TAU));
    if (kt.sleeve) { const col = kt.sleeveC ?? look.shirt, wide = sport === 'tkd' ? .012 : 0;
      part(col, () => { cap(o, .044, along(o, e, Math.min(1, kt.sleeve)), .041 + wide); if (kt.sleeve > 1) cap(e, .041 + wide, along(e, h, (kt.sleeve - 1) * .86), .035 + wide * 1.6); }); }
    if (sport === 'track' && i === 0) { const w = along(e, h, .5), v = along(e, h, .72); c.beginPath(); c.lineCap = 'butt'; c.lineWidth = .062; c.strokeStyle = look.shirt; c.moveTo(w[0], w[1]); c.lineTo(v[0], v[1]); c.stroke(); }
  };
  const leg = (i: number) => {
    const [o, n, f, foot] = legs[i], s = atan2(f[0] - n[0], f[1] - n[1]), long = kt.leg > 1;
    part(skin, () => { cap(o, .055 * lw, n, .042 * lw); cap(n, .042 * lw, f, .03 * lw); });
    if (sport === 'track' || sport === 'fence') part('#ffffff', () => cap(along(n, f, sport === 'fence' ? .25 : .62), .036, f, .032));
    c.save(); c.translate(f[0], f[1]); c.rotate(foot ?? -s + .12);
    if (kt.feet === 'shoe') {
      const col = look.shoe ?? '#ffffff';
      part(col, () => { c.moveTo(-.045, -.03); c.quadraticCurveTo(0, -.045, .03, -.028); c.quadraticCurveTo(.06, -.008, .098, .002); c.quadraticCurveTo(.118, .016, .108, .036); c.lineTo(-.05, .036); c.quadraticCurveTo(-.062, 0, -.045, -.03); c.closePath(); });
      line(.016, '#ff7a5c', [-.046, .031], [.102, .031]); line(.011, '#fff', [.02, -.018], [.036, .004]); line(.011, '#fff', [.04, -.011], [.056, .009]);
    } else part(kt.footC ?? skin, () => { c.moveTo(-.034, -.02); c.lineTo(.024, -.02); c.quadraticCurveTo(.05, .004, .088, .008); c.quadraticCurveTo(.104, .034, .08, .034); c.lineTo(-.03, .034); c.quadraticCurveTo(-.05, .01, -.034, -.02); c.closePath(); });
    c.restore();
    const col = kt.legC!, wide = sport === 'tkd' ? .014 : 0;
    part(col, () => { cap(o, .066 * lw, along(o, n, Math.min(1, kt.leg)), (long ? .049 : .06) * lw + wide); if (long) cap(n, .049 * lw + wide, along(n, f, (kt.leg - 1) * .95), .038 + wide * 1.3); });
    if (sport === 'track') { const p = along(o, n, .1), q = along(o, n, .66); line(.014, look.shirt, p, q); }
  };

  /* 뒤에서 앞으로 */
  if (pose === 'archery') bowArm(); arm(1); // 활은 쏠 때만 든다
  leg(1);
  if (look.acc === 5) part('#3f8f45', () => c.ellipse((hip[0] + sh[0]) / 2 - .1, (hip[1] + sh[1]) / 2, .1, .15, r.lean, 0, TAU));
  const legFront = pose === 'kick' || pose === 'bar' || pose === 'hang' || pose === 'spar'; if (!legFront) leg(0);
  torso(); if (legFront) leg(0);
  if (sport === 'tkd') belt();
    part(skin, () => cap(up(.225), .036, neck, .034)); head();
  if (pose === 'javelin' && ph < .53) { const h = arms[0][2]; stick(h, mix(1.95, 1.8, ph), .3, .42, '#ffd23f'); }
  if (sport === 'fence') foil();
  arm(0);
  if (sport === 'fence') guard();
  c.restore();

  function torso() {
    const top = kt.top ?? look.shirt, w = sport === 'tkd' || sport === 'fence' ? .006 : 0;
    part(kt.legC!, () => cap(hip, .078 * bw + w, up(.05), .076 * bw + w));
    part(top, () => cap(up(sport === 'track' || sport === 'swim' ? .055 : .012), .079 * bw + w, up(.19), .084 * bw + w), .02);
    c.save(); c.beginPath(); cap(up(.055), .077 * bw + w, up(.19), .084 * bw + w); c.clip(); c.translate(hip[0], hip[1]); c.rotate(r.lean); c.scale(bw, 1);
    if (sport === 'track') { c.fillStyle = '#fff'; c.fillRect(-.1, -.09, .2, .014); c.beginPath(); c.arc(.018, -.288, .062, 0, TAU); c.fillStyle = skin; c.fill(); c.lineWidth = .014; c.strokeStyle = '#fff'; c.stroke(); numberPlate(); }
    if (sport === 'archery') { c.fillStyle = '#fff'; c.beginPath(); c.moveTo(-.1, -.27); c.lineTo(.12, -.1); c.lineTo(.12, -.14); c.lineTo(-.05, -.29); c.fill(); }
    if (sport === 'bar' || sport === 'swim') { c.fillStyle = '#fff'; c.beginPath(); c.moveTo(-.1, -.06); c.quadraticCurveTo(.03, -.1, .1, -.24); c.lineTo(.1, -.19); c.quadraticCurveTo(.04, -.06, -.1, -.03); c.fill(); }
    if (sport === 'fence') { line(.009, '#c9cbd8', [.03, -.28], [.045, -.04]); c.fillStyle = look.shirt; c.fillRect(-.1, -.075, .2, .02); }
    if (sport === 'tkd') { c.fillStyle = look.shirt; c.beginPath(); c.moveTo(-.1, -.235); c.lineTo(.1, -.235); c.lineTo(.1, -.055); c.lineTo(-.1, -.055); c.fill(); c.lineWidth = .01; c.strokeStyle = INK; c.stroke(); c.beginPath(); c.arc(.03, -.145, .037, 0, TAU); c.fillStyle = '#fff'; c.fill(); }
    c.restore();
  }
  function numberPlate() { c.fillStyle = '#fff'; c.font = '900 .115px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.save(); c.translate(.018, -.15); c.scale(.01, .01); c.font = '900 11px Arial, sans-serif'; c.fillText(look.no ?? '7', 0, 0); c.restore(); }
  function belt() { const p = up(.035), n: P = [p[0] + .05 * bw, p[1] + .005]; const d: P = [cos(r.lean) * bw, sin(r.lean) * bw]; inked(.02, '#2a2a33', [p[0] - d[0] * .072, p[1] - d[1] * .072], [p[0] + d[0] * .072, p[1] + d[1] * .072]); inked(.013, '#2a2a33', n, [n[0] + .012, n[1] + .075]); inked(.013, '#2a2a33', n, [n[0] + .045, n[1] + .062]); }
  function stick(h: P, a: number, b: number, f: number, col: string) { const p = at(h, a, f), q = at(h, a, -b); inked(.014, col, q, p); line(.02, '#d8dbe6', at(h, a, f - .05), p); line(.026, '#e8402a', at(h, a, -.03), at(h, a, .03)); }
  function foil() { const h = arms[0][2]; if (pose !== 'fence') { sword(h); return; } const g = key(ph, 0, 0, .3, 0, .45, 1, .7, 1, 1, 0), a = mix(1.75, 1.58, g); line(.022, INK, h, at(h, a, .43)); line(.009, '#e4e8f2', h, at(h, a, .425)); part('#e8402a', () => { const p = at(h, a, .43); c.arc(p[0], p[1], .008, 0, TAU); }, 0, 0, .008); }
  /** 장면마다 칼의 방향이 다르다. 닿은 찌르기(10)는 칼이 휜다 */
  function sword(h: P) {
    const n = pose === 'duel' ? Math.round(ph / TAU * 16) : -1, a = n < 0 ? pose === 'cheer' ? 2.7 : .55 : [1.76, 1.78, 1.74, 1.76, 1.72, 1.64, 1.58, 1.05, 2.35, 2.75, 1.58, 3.05][n] ?? 1.76, tip = at(h, a, n === 10 ? .36 : .43), m = at(h, a - (n === 10 ? .0 : 0), .22); if (n === 10) m[1] -= .085;
    for (const [w, col] of [[.022, INK], [.009, '#e4e8f2']] as [number, string][]) { c.beginPath(); c.lineWidth = w; c.strokeStyle = col; c.lineCap = 'round'; c.moveTo(h[0], h[1]); c.quadraticCurveTo(m[0], m[1], tip[0], tip[1]); c.stroke(); } part('#e8402a', () => c.arc(tip[0], tip[1], .012, 0, TAU), 0, 0, .008);
  }
  function guard() { const h = arms[0][2]; part('#d9b13b', () => c.ellipse(h[0] + .04, h[1], .02, .05, 0, 0, TAU)); }
  function bowArm() {
    const h = arms[1][2], g = arms[0][2], d = ph < .76, m: P = [h[0] + .012, h[1]], pull = d ? max(0, .3 - (g[0] - .02)) : 0, tip = .27 - pull * .08, back = .09 + pull * .1;
    const t1: P = [m[0] - back, m[1] - tip], t2: P = [m[0] - back, m[1] + tip];
    for (const [w, col] of [[.04, INK], [.018, '#c8743a']] as [number, string][]) { c.beginPath(); c.lineWidth = w; c.strokeStyle = col; c.lineCap = 'round'; c.moveTo(t1[0], t1[1]); c.quadraticCurveTo(m[0] + .035, m[1] - tip * .62, m[0], m[1]); c.quadraticCurveTo(m[0] + .035, m[1] + tip * .62, t2[0], t2[1]); c.stroke(); }
    line(.008, '#fff', t1, d ? [g[0], g[1]] : [t1[0], m[1]], t2);
    if (d) { line(.02, INK, [g[0], g[1]], [m[0] + .09, m[1]]); line(.009, '#ffd23f', [g[0], g[1]], [m[0] + .09, m[1]]); line(.022, '#d8dbe6', [m[0] + .07, m[1]], [m[0] + .095, m[1]]); }
  }
  function head() {
    c.save(); c.translate(hd[0], hd[1]); c.rotate(r.lean * .35 + r.head);
    const swimCap = sport === 'swim', mask = sport === 'fence' && pose !== 'cheer' && pose !== 'stand', gear = sport === 'tkd', cover = swimCap || mask || gear, hs = look.hair, sway = sin(ph * (pose === 'run' || pose === 'cheer' ? 2 : TAU)) * .02;
    if (beast) ears();
    if (!swimCap && !beast) {
      if (hs === 2) part(hairC, () => { c.moveTo(-.13, -.09); c.quadraticCurveTo(-.27, -.14 + sway, -.3, .02 + sway * 2); c.quadraticCurveTo(-.22, -.01 + sway, -.14, .01); c.closePath(); });
      if (hs === 4) part(hairC, () => { c.moveTo(-.16, -.08); c.quadraticCurveTo(-.23, .08, -.17, .15); c.quadraticCurveTo(-.06, .19, .0, .13); c.lineTo(0, -.08); c.closePath(); });
      if (hs === 5) for (const x of [-.17, .02]) part(hairC, () => { c.moveTo(x - .02, .04); c.quadraticCurveTo(x - .12, .1 + sway, x - .07, .22 + sway); c.quadraticCurveTo(x + .03, .18, x + .03, .05); c.closePath(); });
      if (hs === 3 && !cover) part(hairC, () => { for (const [x, y, q] of [[-.13, .02, .085], [-.16, -.09, .09], [-.07, -.18, .09], [.05, -.19, .08]]) { c.moveTo(x + q, y); c.arc(x, y, q, 0, TAU); } });
    }
    if (look.acc === 4 && !cover) for (const x of [-.08, .04]) { part('#ffffff', () => c.ellipse(x, -.27, .038, .115, x * 2, 0, TAU)); c.beginPath(); c.ellipse(x + .004, -.265, .015, .075, x * 2, 0, TAU); c.fillStyle = '#ffb3c6'; c.fill(); }
    if (gear) part(look.shirt, () => c.arc(-.015, -.015, .198, 0, TAU));
    part(skin, () => { c.moveTo(-.165, -.02); c.bezierCurveTo(-.165, -.24, .17, -.24, .172, -.02); c.bezierCurveTo(.176, .1, .11, .168, .03, .168); c.bezierCurveTo(-.09, .168, -.165, .1, -.165, -.02); c.closePath(); }, .022, -.012);
    if (beast && !mask) muzzle(); else if (!swimCap && !mask) hair(gear && hs === 1 ? 0 : hs);
    if (!gear && !beast) { part(skin, () => c.ellipse(-.088, .045, .03, .037, 0, 0, TAU)); line(.009, dark(skin, .7), [-.092, .032], [-.08, .048], [-.09, .058]); }
    if (!mask) features();
    if (swimCap) { part(look.shirt, () => { c.moveTo(-.172, .015); c.bezierCurveTo(-.2, -.24, .175, -.265, .18, -.045); c.quadraticCurveTo(0, -.09, -.172, .015); c.closePath(); }); line(.02, '#fff', [-.09, -.17], [.02, -.145], [.12, -.15]);
      line(.02, INK, [-.165, .0], [.0, .01]); for (const x of [.045, .135]) { part('#39c2f0', () => c.ellipse(x, .022, .037, .032, 0, 0, TAU), .01, -.01, .012); line(.01, '#fff', [x - .015, .012], [x - .002, .004]); } }
    if (gear) { part(look.shirt, () => { c.moveTo(-.18, .05); c.bezierCurveTo(-.23, -.26, .2, -.27, .185, -.055); c.quadraticCurveTo(.06, -.1, -.03, -.045); c.quadraticCurveTo(-.055, .06, .0, .15); c.quadraticCurveTo(-.13, .16, -.18, .05); c.closePath(); }); part('#ffffff', () => c.ellipse(-.1, .04, .028, .036, 0, 0, TAU), 0, 0, .008); line(.016, '#fff', [-.08, -.165], [.01, -.18], [.1, -.15]); }
    if (mask) { part('#f7f7fb', () => { c.moveTo(-.18, .02); c.bezierCurveTo(-.2, -.25, .16, -.25, .185, -.03); c.lineTo(.15, .17); c.quadraticCurveTo(.02, .235, -.09, .16); c.closePath(); });
      part('#4a5070', () => { c.moveTo(-.02, -.15); c.quadraticCurveTo(.17, -.17, .178, -.01); c.quadraticCurveTo(.18, .1, .13, .135); c.quadraticCurveTo(-.03, .12, -.05, .0); c.closePath(); }, .012);
      c.save(); c.globalAlpha = .55; for (let i = 0; i < 4; i++) { line(.006, '#aab2d6', [-.03 + i * .05, -.13], [.0 + i * .045, .11]); line(.006, '#aab2d6', [-.035, -.09 + i * .055], [.17, -.1 + i * .06]); } c.restore();
      c.fillStyle = '#fff'; for (const x of [.045, .125]) { c.beginPath(); c.ellipse(x, .005, .016, .024, 0, 0, TAU); c.fill(); } line(.03, look.shirt, [-.125, -.1], [-.06, -.175]); }
    if (!cover) accessory();
    c.restore();
  }
  function ears() {
    if (kind === 'hamster') for (const x of [-.13, .1]) { part(skin, () => c.arc(x, -.17, .058, 0, TAU)); part('#ffb3b3', () => c.arc(x + .006, -.165, .028, 0, TAU), 0, 0, .004); }
    if (kind === 'frog') for (const x of [-.03, .12]) part(skin, () => c.arc(x, -.17, .062, 0, TAU));
    if (kind === 'dog') part(hairC, () => c.ellipse(.13, -.15, .05, .085, .7, 0, TAU));
  }
  function muzzle() {
    if (kind === 'hamster') { c.save(); c.beginPath(); c.ellipse(.075, .095, .105, .068, 0, 0, TAU); c.fillStyle = '#fff6e6'; c.fill(); c.restore(); }
    if (kind === 'frog') { c.beginPath(); c.ellipse(.05, .115, .11, .045, 0, 0, TAU); c.fillStyle = '#dff2b0'; c.fill(); for (const x of [-.03, .12]) { c.beginPath(); c.arc(x + .008, -.178, .04, 0, TAU); c.fillStyle = '#fff'; c.fill(); c.beginPath(); c.arc(x + .02, -.175, .022, 0, TAU); c.fillStyle = INK; c.fill(); } }
    if (kind === 'dog') { part('#fff6e6', () => c.ellipse(.115, .09, .085, .058, 0, 0, TAU)); part(hairC, () => { c.moveTo(-.1, -.15); c.quadraticCurveTo(-.24, -.12, -.215, .07); c.quadraticCurveTo(-.16, .15, -.105, .03); c.closePath(); }, .018); }
    if (kind !== 'frog') part(kind === 'dog' ? '#2b2230' : '#e8707a', () => c.ellipse(kind === 'dog' ? .175 : .1, .064, kind === 'dog' ? .026 : .017, .014, 0, 0, TAU), 0, 0, .006);
  }
  function hair(hs: number) {
    part(hairC, () => {
      if (hs === 1) { c.moveTo(-.165, .08); for (const [x, y] of [[-.235, .0], [-.195, -.045], [-.27, -.12], [-.185, -.145], [-.19, -.25], [-.09, -.215], [-.04, -.3], [.04, -.22], [.14, -.27], [.15, -.17], [.215, -.13], [.178, -.03]]) c.lineTo(x, y); }
      else { c.moveTo(-.165, .09); c.bezierCurveTo(-.24, -.07, -.17, -.232, .0, -.222); c.bezierCurveTo(.13, -.222, .205, -.12, .178, -.02); }
      if (hs === 4 || hs === 3) { c.quadraticCurveTo(.13, -.065, .06, -.06); c.quadraticCurveTo(-.02, -.05, -.05, -.02); }
      else { c.quadraticCurveTo(.155, -.07, .125, -.095); c.quadraticCurveTo(.11, -.055, .06, -.04); c.lineTo(.062, -.092); c.quadraticCurveTo(.01, -.035, -.055, -.025); }
      c.quadraticCurveTo(-.06, .02, -.095, .02); c.quadraticCurveTo(-.12, .08, -.165, .09); c.closePath();
    }, .02, -.018);
    c.save(); c.globalAlpha = .35; line(.018, '#fff', [-.11, -.13], [-.06, -.172], [-.01, -.186]); c.restore();
    if (hs === 2 || hs === 5) part(look.shirt, () => c.arc(hs === 2 ? -.155 : -.16, hs === 2 ? -.045 : .055, .024, 0, TAU), 0, 0, .009);
  }
  function features() {
    const ex = [.035, .128], y = .03, blind = kind === 'frog';
    c.fillStyle = 'rgba(240,96,84,.38)'; for (const x of [-.012, .15]) { c.beginPath(); c.ellipse(x, .088, .024, .016, 0, 0, TAU); c.fill(); }
    if (!blind) ex.forEach((x, i) => {
      const w = i ? .8 : 1;
      if (face === 'joy') { c.beginPath(); c.lineWidth = .017; c.strokeStyle = INK; c.lineCap = 'round'; c.arc(x, y + .012, .026 * w, PI * 1.08, -PI * .08); c.stroke(); }
      else if (face === 'ouch') { line(.016, INK, [x - .02, y - .02], [x + .016, y], [x - .02, y + .02]); }
      else { c.beginPath(); c.ellipse(x, y, .025 * w, .037, 0, 0, TAU); c.fillStyle = INK; c.fill(); c.beginPath(); c.ellipse(x + .003, y + .014, .015 * w, .015, 0, 0, TAU); c.fillStyle = '#7a4a2e'; c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(x + .008 * w, y - .013, .0105, 0, TAU); c.fill(); }
      const d = face === 'go' ? .012 : -.004; line(.014, dark(hairC, .75), [x - .026 * w, y - .058 - (i ? -d : d) * .5], [x + .024 * w, y - .058 + (i ? -d : d) * .5]);
    });
    if (kind === 'kid' && look.girl) { for (const [x, s] of [[.012, -1], [.151, 1]]) for (const k of [0, 1]) line(.011, INK, [x, y - .012 + k * .016], [x + s * .021, y - .03 + k * .02]); if (sport !== 'swim' && sport !== 'tkd' && !look.acc) { line(.026, '#fff', [-.075, -.115], [-.022, -.135]); line(.016, look.shirt, [-.075, -.115], [-.022, -.135]); } }
    if (kind === 'kid') line(.01, dark(skin, .68), [.094, .058], [.1, .066], [.092, .07]);
    c.beginPath(); c.lineWidth = .012; c.strokeStyle = INK;
    if (face === 'joy') { c.arc(.075, .094, .038, 0, PI); c.closePath(); c.fillStyle = '#a8232e'; c.fill(); c.stroke(); c.beginPath(); c.ellipse(.075, .121, .02, .01, 0, 0, TAU); c.fillStyle = '#ff8a8a'; c.fill(); }
    else if (face === 'ouch') { c.ellipse(.075, .115, .018, .014, 0, 0, TAU); c.fillStyle = '#a8232e'; c.fill(); c.stroke(); }
    else { c.arc(.072, .092, .026, .35, PI - .5); c.stroke(); }
  }
  function accessory() {
    if (look.acc === 1) { part('#ffffff', () => { c.moveTo(-.19, -.055); c.quadraticCurveTo(0, -.13, .185, -.075); c.lineTo(.184, -.035); c.quadraticCurveTo(0, -.09, -.185, -.012); c.closePath(); }); }
    if (look.acc === 2) { for (const x of [.035, .13]) { c.beginPath(); c.ellipse(x, .03, .045, .045, 0, 0, TAU); c.fillStyle = 'rgba(200,235,255,.35)'; c.fill(); c.lineWidth = .014; c.strokeStyle = INK; c.stroke(); } line(.013, INK, [-.012, .025], [-.08, .015]); }
    if (look.acc === 3) { part(look.shirt, () => { c.moveTo(-.19, -.02); c.bezierCurveTo(-.21, -.27, .18, -.28, .185, -.06); c.quadraticCurveTo(0, -.1, -.19, -.02); c.closePath(); }); part(look.shirt, () => { c.moveTo(.05, -.088); c.quadraticCurveTo(.2, -.12, .285, -.045); c.quadraticCurveTo(.18, -.05, .06, -.05); c.closePath(); }); }
    if (look.acc === 6) { part('#ffc91f', () => { c.moveTo(-.12, -.16); c.lineTo(-.15, -.32); c.lineTo(-.065, -.245); c.lineTo(0, -.35); c.lineTo(.065, -.245); c.lineTo(.15, -.32); c.lineTo(.12, -.16); c.quadraticCurveTo(0, -.2, -.12, -.16); c.closePath(); }); part('#e8402a', () => c.arc(0, -.225, .016, 0, TAU), 0, 0, .008); }
  }
}
