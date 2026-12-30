/* 선생님 화면들: 들어오는 문, 학생 관리, 별명 넣기, 접속 권한.
   컴퓨터나 TV에서 한눈에 보도록 아이들 화면보다 촘촘하게 그린다 */
import { clamp } from './rules.ts';
import { INK } from './athlete.ts';
import { look, save } from './save.ts';
import { sfx } from './sound.ts';
import { g, view, text, width, box, path, athlete, button, tap, SUN, TRACK, BLUE } from './screen.ts';
import { CORAL, drum, pill, qr, roomSky, round, shade, type Home } from './home.ts';
import { KIDS, TEACHERS } from './page.ts';
import { klass, ticketIn, type Ticket } from './class.ts';
import { RULES, homeRoom, lockOf, ranks, readNames, standing, stars, type GateMode, type Kid, type Seat } from './class-rules.ts';
import { drawNumbers, drawSeat, formName, formSeat, openForm } from './join.ts';
import { ask, blocked, classUrl, face, failed, grid, joinClass, keyUrl, lay, line, medals, nice, pager, say, sheetOf } from './classroom.ts';

const { min, max } = Math, SOFT = '#7084b0', GREEN = '#1fae74', AMBER = '#e88a0c', RED = '#d8402f', NAVY = '#24376b';
const TONES: [string, string][] = [['#cfe9ff', '#8fc8ff'], ['#ffe2c9', '#ffb98a'], ['#d9f5dc', '#93dca3'], ['#ffdbe8', '#ffa5c6'], ['#e6defe', '#b9a4fb'], ['#fff0bd', '#ffd45e']]; // 아이마다 다른 바탕색
type Sheet = { kind: 'kid'; id: string } | { kind: 'add' | 'key' | 'more' | 'gate' | 'qr' | 'invite' } | null;
let sheet: Sheet = null, sure = '', filter = 0, paste = false, poster: HTMLCanvasElement | null = null, posterOf = ''; // sure: 한 번 더 눌러야 지워지는 버튼
const seatShort = (s: Seat) => `${s.g}학년 ${s.b}반 ${s.n}번`;
const shut = () => { sheet = null; sure = ''; };

/* ----- 작은 그림들 ----- */
function deep(x: number, y: number, w: number, h: number, r: number, a = '#33509b', b = NAVY) { path(x, y + 6, w, h, r); g.fillStyle = 'rgba(20,45,100,.22)'; g.fill(); path(x, y, w, h, r); const q = g.createLinearGradient(x, y, x + w * .4, y + h); q.addColorStop(0, a); q.addColorStop(1, b); g.fillStyle = q; g.fill(); }
function mark(kind: 'kids' | 'on' | 'ask' | 'bar' | 'ok' | 'no', x: number, y: number, r: number, col: string, ink = '#fff') {
  g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = col; g.fill(); g.save(); g.translate(x, y); g.scale(r / 10, r / 10); g.fillStyle = g.strokeStyle = ink; g.lineWidth = 2.4; g.lineCap = g.lineJoin = 'round'; g.beginPath();
  if (kind === 'kids') { g.arc(0, -2.4, 2.9, 0, 7); g.fill(); g.beginPath(); g.arc(0, 6.4, 5, Math.PI, 0); g.fill(); } else if (kind === 'on') { g.moveTo(-2.6, -4.4); g.lineTo(4.6, 0); g.lineTo(-2.6, 4.4); g.closePath(); g.fill(); g.lineWidth = 1.4; g.stroke(); }
  else if (kind === 'ask') { g.moveTo(0, -4.8); g.lineTo(0, 1); g.stroke(); g.beginPath(); g.arc(0, 5, 1.5, 0, 7); g.fill(); } else if (kind === 'bar') { g.moveTo(-4.2, 0); g.lineTo(4.2, 0); g.stroke(); } else if (kind === 'ok') { g.moveTo(-4, .4); g.lineTo(-1, 3.4); g.lineTo(4.4, -3); g.stroke(); } else { g.moveTo(-3, -3); g.lineTo(3, 3); g.moveTo(3, -3); g.lineTo(-3, 3); g.stroke(); }
  g.restore();
}
function avatar(k: Kid, x: number, y: number, w: number, h: number, r: number, zoom = 1.72) { const [a, b] = TONES[Number(k.id) % TONES.length]; g.save(); path(x, y, w, h, r); const q = g.createLinearGradient(0, y, 0, y + h); q.addColorStop(0, a); q.addColorStop(1, b); g.fillStyle = q; g.fill(); g.clip(); athlete(face(k), x + w * .52, y + h * zoom, h * zoom, 'stand', 0, 'joy'); g.restore(); }
function chip(s: string, x: number, y: number, px: number, col: string, back: string, most: number) { const w = min(most, width(s, px) + px * 1.3); box(x, y - px * .85, w, px * 1.7, px, back); text(s, x + w / 2, y + .5, px, col, 'center', 0, w - px * .8); }

/* ----- 들어오는 문: 주소 끝의 #teacher나 '선생님이에요' 버튼 ----- */
/** 이 기기에서 만든 반이 있으면 학생 관리로, 없으면 반 만들기로. 별명과 캐릭터는 묻지 않는다 */
export function teacherDoor(h: Home, t?: Ticket | null) {
  paste = false; shut(); h.go('door'); if (t) { void ask(h, t.kind === 'boss' ? '대표 선생님으로 여는 중' : '초대 확인하는 중', () => klass.accept(t), () => { say(h, t.kind === 'boss' ? '이제 다른 선생님을 초대할 수 있어요' : '초대를 받았어요. 반을 만들어 보세요'); teacherDoor(h); }); return; }
  const code = klass.mine; if (!code) return;
  void ask(h, '우리 반 여는 중', () => klass.join(code), () => h.go('teacher'), () => { const why = failed(); if (why === 'empty') klass.forget(code); else { if (klass.teacher) h.go('teacher'); say(h, '인터넷을 확인해 주세요'); } });
}
const enterCode = () => { paste = true; line.placeholder = ''; line.value = ''; line.maxLength = 400; line.readOnly = false; };
export function drawDoor(h: Home) {
  const { W, H, l, r, t, b } = view, land = W > H, ck = h.clock; roomSky();
  const m = land ? clamp(W * .03, 14, 40) : 14, y0 = t + m, hh = land ? min(H - t - b - m * 2, 620) : H * .46, oy = land ? max(y0, (H - hh) / 2) : y0, pw = land ? (W - l - r - m * 2) * .52 : W - m * 2, x = l + m; deep(x, oy, pw, hh, 34);
  g.save(); path(x, oy, pw, hh, 34); g.clip(); g.globalAlpha = .1; g.fillStyle = '#fff'; g.beginPath(); g.arc(x + pw * .86, oy + hh * .16, hh * .3, 0, 7); g.arc(x + pw * .1, oy + hh * 1.02, hh * .34, 0, 7); g.fill(); g.globalAlpha = 1;
  const px = clamp(hh * .078, 25, 44), fy = oy + hh * .84, k = min(hh * (hh < 340 ? .31 : .37), pw * .33); text('선생님, 반가워요!', x + 30, oy + 68 + px * .9, px, '#fff', 'left', 0, pw - 60); text('우리 반 친구들을 만나 볼까요?', x + 30, oy + 68 + px * 2.05, px * .52, '#b9cbf5', 'left', 0, pw - 60);
  ([[-1, .36, { hair: 1, col: 1, sex: 0 }], [1, .24, { hair: 4, col: 4, sex: 1 }], [0, .62, null]] as [number, number, null | object][]).forEach(([o, z, who]) => { const cx = x + pw / 2 + o * k * .95; drum(cx, fy + hh * .08, k * .44, k * z * .62, o ? (o < 0 ? '#e4ebf7' : '#ffb887') : TRACK); athlete(who ? look(who) : look({ ...save.look, hair: 0, col: 0 }), cx, fy + hh * .08 - k * z * .62, k * (o ? 1 : 1.08), 'cheer', ck * 4 + o * 2, 'joy'); });
  g.restore(); if (klass.on) round('back', x + 14, oy + 12, () => { paste = false; h.go('title'); });
  const gx = land ? x + pw + m * .8 : x, gw = land ? W - r - m - gx : pw, gy = land ? oy : oy + hh + 18, gh = land ? hh : H - b - 16 - gy, a = gh - 76, f = clamp(gh * .07, 23, 36);
  const card = (y: number, ch: number, main: boolean, name: string, sub: string, kind: 'kids' | 'ok', go: () => void) => { const d = tap(gx, y, gw, ch, () => { sfx.ready(); go(); }, main) ? 4 : 0; box(gx, y + 7, gw, ch, 32, main ? CORAL.edge : 'rgba(30,70,130,.18)'); box(gx, y + d, gw, ch, 32, main ? CORAL.fill : '#fff'); const R = clamp(ch * .13, 17, 30), low = ch < 170; mark(kind, low ? gx + gw - 24 - R * 1.2 : gx + 28 + R, low ? y + d + ch / 2 : y + d + 24 + R, R * (low ? 1.2 : 1), main ? '#fff' : BLUE, main ? '#ff5a4c' : '#fff'); const by = low ? y + d + ch / 2 + f * .62 : y + d + ch - 26; text(name, gx + 28, by - f * 1.35, f, main ? '#fff' : INK, 'left', 0, gw - (low ? 100 : 56)); text(sub, gx + 28, by, f * .56, main ? '#ffe4df' : SOFT, 'left', 0, gw - (low ? 100 : 56)); };
  const may = klass.mayMake; card(gy, a, true, may ? '내 반 만들기' : '초대받아 반 만들기', may ? '내 반 번호와 QR이 바로 나와요' : '선생님 초대 번호가 있어야 해요', 'kids', () => !may ? enterCode() : void ask(h, '반 만드는 중', () => klass.create(), () => { filter = 0; h.go('teacher'); }));
  if (!paste) button('다른 컴퓨터에서 만든 반 열기', gx + 10, gy + gh - 56, gw - 20, 46, enterCode, { px: 18, fill: '#fff' });
  if (paste) { const c = card_(540, 262, '초대 번호나 선생님 열쇠', () => { paste = false; }); text('받은 초대 번호나 저장해 둔 선생님 열쇠 링크를 넣으세요', c.x, c.y + 8, 18, SOFT, 'left', 0, c.w); if (!blocked()) lay(line, c.x, c.y + 32, c.w, 50);
    const q = line.value.match(/(\d{8})-([a-z0-9]{20})(?![a-z0-9])/); const tk = q ? null : ticketIn(line.value); button(tk ? '초대 받기' : q || !line.value ? '열기' : '번호를 다시 봐 주세요', c.x, c.y + 98, c.w, 60, () => { if (tk) { paste = false; line.blur(); teacherDoor(h, tk); } else if (q) { paste = false; line.blur(); joinClass(h, q[1], q[2], undefined, () => {}); } }, { px: 23, off: !q && !tk, fill: TRACK, col: '#fff' }); }
}

/* ----- 학생 관리 ----- */
const GATES: [GateMode | null, string, string][] = [[null, '바로 들어와요', '반 번호만 알면 돼요'], ['ask', '허락하고 받아요', '선생님이 눌러 줘야 들어와요'], ['shut', '받지 않아요', '지금 있는 친구만 들어와요']];
const nowGate = () => GATES.find(o => o[0] === (klass.board.gate?.m ?? null))!;
const setGate = (h: Home, m: GateMode | null) => { if ((klass.board.gate?.m ?? null) !== m) void ask(h, '바꾸는 중', () => klass.gate(m), () => { sheet = null; say(h, m === 'ask' ? '새 친구는 허락을 받고 들어와요' : m ? '이제 새 친구를 받지 않아요' : '새 친구가 바로 들어올 수 있어요'); }); };
function gates(h: Home, x: number, y: number, w: number, step: number) {
  GATES.forEach(([m, name, sub], i) => { const on = nowGate()[0] === m, yy = y + i * step, hh = step - 7, d = tap(x, yy, w, hh, () => { sfx.tick(true); setGate(h, m); }) ? 2 : 0, two = hh > 42; box(x, yy + d, w, hh, 15, on ? SUN : '#eaf3fd'); const col = INK;
    g.beginPath(); g.arc(x + 20, yy + d + hh / 2, 8, 0, 7); g.lineWidth = 2.4; g.strokeStyle = on ? INK : '#a9bbdd'; g.stroke(); if (on) { g.beginPath(); g.arc(x + 20, yy + d + hh / 2, 4, 0, 7); g.fillStyle = INK; g.fill(); }
    text(name, x + 38, yy + d + hh * (two ? .35 : .52), 17, col, 'left', 0, w - 46); if (two) text(sub, x + 38, yy + d + hh * .72, 13, on ? '#6b5a1f' : SOFT, 'left', 0, w - 46); });
}
/* 함께하기를 누구와 하는지 */
function scope(h: Home, x: number, y: number, w: number, hh: number) {
  const B = klass.board, half = (w - 6) / 2; ([[false, '우리 반만'], [true, '우리 학교']] as [boolean, string][]).forEach(([v, name], i) => { const on = !!B.wide === v, x0 = x + i * (half + 6), d = tap(x0, y, half, hh, () => { if (on) return; sfx.tick(true); if (v && !B.school) { say(h, '학교로 묶으려면 초대 링크를 먼저 열어 주세요'); return; } void ask(h, '바꾸는 중', () => klass.widen(v), () => say(h, v ? '초대로 묶인 다른 반과도 함께해요' : '함께하기는 우리 반끼리만 해요')); }) ? 2 : 0; box(x0, y + d, half, hh, 14, on ? SUN : '#eaf3fd'); text(name, x0 + half / 2, y + d + hh / 2 + 1, 16, INK, 'center', 0, half - 10); });
}
/* 왼쪽(세로 화면은 위쪽)의 남색 판: 반 번호, QR, 새 친구 받기 */
function board(h: Home, x: number, y: number, w: number, hh: number, land: boolean) {
  deep(x, y, w, hh, 28); const code = nice(klass.code), pic = qr(classUrl()), QR = (a: number, b: number, q: number) => { tap(a, b, q, q, openQR); box(a, b, q, q, 16, '#fff'); g.imageSmoothingEnabled = false; g.drawImage(pic, a + 5, b + 5, q - 10, q - 10); g.imageSmoothingEnabled = true; };
  if (!land) { const q = hh - 28; QR(x + w - q - 14, y + 14, q); const lw = w - q - 44; text('우리 반 번호', x + 18, y + 26, 15, '#b9cbf5', 'left', 0, lw); text(code, x + 18, y + 58, 34, SUN, 'left', 0, lw); button('크게 띄우기, 인쇄', x + 16, y + hh - 58, lw, 44, openQR, { px: 16, fill: '#fff' }); return; }
  const cx = x + w / 2, big = hh > 520, q = min(w - 44, hh - (big ? 230 : 140)); text('우리 반 번호', cx, y + (big ? 34 : 22), big ? 17 : 14, '#b9cbf5', 'center'); text(code, cx, y + (big ? 72 : 52), big ? 42 : 34, SUN, 'center', 0, w - 24); QR(cx - q / 2, y + (big ? 102 : 76), q);
  if (big) button('크게 띄우기, 인쇄', x + 14, y + 102 + q + 10, w - 28, 38, openQR, { px: 16, fill: '#fff' });
  if (big) text('아이들이 이 QR을 찍으면', cx, y + 102 + q + 74, 16, '#dbe6ff', 'center', 0, w - 24), text('바로 우리 반에 들어와요', cx, y + 102 + q + 98, 16, '#dbe6ff', 'center', 0, w - 24); else button('크게 띄우기, 인쇄', x + 12, y + hh - 56, w - 24, 44, openQR, { px: 15, fill: '#fff' });
}
export function drawTeacher(h: Home) {
  const { W, H, l, r, t, b } = view, land = W > H, B = klass.board, big = land && H > 540, on = new Set(B.on ?? []), st = new Map(B.kids.map(k => [k.id, standing(B, k)])), seats = B.kids.map(k => klass.seat(k)), home = homeRoom(seats.filter(s => s !== null)), odd = B.kids.filter((k, i) => home && seats[i] && st.get(k.id) !== 'bar' && home !== `${seats[i].g}-${seats[i].b}`), odds = new Set(odd), open = !B.gate, need = open ? [] : B.kids.filter(k => !k.ok && st.get(k.id) !== 'bar'), wait = need.filter(k => st.get(k.id) === 'wait'), bars = B.kids.filter(k => st.get(k.id) === 'bar'); roomSky();
  const top = t + 14, m = land ? 14 : 12, sw = big ? 262 : land ? 206 : W - m * 2, sy = land ? top : top + 58; board(h, l + m, sy, sw, land ? H - top - b - 14 : 150, land);
  // 머리글과 할 일 버튼
  const gx = land ? l + m + sw + 16 : m, gw = W - r - m - gx, bh = big ? 50 : 44, hy = top; text(B.name || '우리 반 명단', gx + 4, hy + bh / 2 + 1, big ? 32 : 25, '#fff', 'left', 9, gw - 110);
  const more = land ? 92 : 78; button('더 보기', gx + gw - more, hy, more, bh - 4, () => { sheet = { kind: 'more' }; sure = ''; }, { px: land ? 18 : 16, fill: '#fff' });
  // 숫자 네 칸. 누르면 그 아이들만 보인다
  const ty = land ? hy + bh + (big ? 16 : 10) : sy + 150 + 16, th = big ? 78 : 52, gap = big ? 12 : 8, tw = (gw - gap * 3) / 4, tiles: ['kids' | 'on' | 'ask' | 'bar', string, Kid[], string][] = [['kids', '모두', B.kids, BLUE], ['on', '들어와 있어요', B.kids.filter(k => on.has(k.id)), GREEN], open ? ['ask', '다른 반 같아요', odd, AMBER] : ['ask', '확인해 주세요', need, AMBER], ['bar', '내보낸 친구', bars, RED]];
  tiles.forEach(([kind, name, list, col], i) => {
    const x = gx + i * (tw + gap), sel = filter === i, d = tap(x, ty, tw, th, () => { filter = sel ? 0 : i; sfx.tick(true); }) ? 2 : 0; if (sel) box(x - 3, ty - 3 + d, tw + 6, th + 6, 21, col); box(x, ty + d, tw, th, 18, '#fff', sel ? 0 : 4);
    if (big) { mark(kind, x + 34, ty + d + th / 2, 20, list.length || !i ? col : '#c6d3ea'); text(String(list.length), x + 66, ty + d + 29, 32, list.length || !i ? INK : '#a9b8d6'); text(name, x + 66, ty + d + 58, 15, SOFT, 'left', 0, tw - 74); }
    else { mark(kind, x + tw / 2 - 16, ty + d + 18, 11, list.length || !i ? col : '#c6d3ea'); text(String(list.length), x + tw / 2 + 4, ty + d + 19, 22, INK); text(name, x + tw / 2, ty + d + 39, 13, SOFT, 'center', 0, tw - 8); }
  });
  // 할 일이 있으면 노란 띠로 먼저 알린다
  let y = ty + th + (big ? 16 : 10); if (need.length) {
    const nh = big ? 62 : 48, bw = land ? 150 : 108, faces = big ? min(need.length, 4) : 0; box(gx, y, gw, nh, 20, '#ffe7a3', 4); need.slice(0, faces).forEach((k, i) => avatar(k, gx + 12 + i * 34, y + 9, 44, 44, 22)); const tx = gx + 18 + (faces ? faces * 34 + 14 : 0);
    text(wait.length ? `새 친구 ${wait.length}명이 허락을 기다려요` : `새 별명 ${need.length}개를 확인해 주세요`, tx, y + nh / 2 + 1, big ? 21 : 16, INK, 'left', 0, gx + gw - bw - 20 - tx); button(wait.length ? '모두 허락' : '모두 확인', gx + gw - bw - 8, y + 7, bw, nh - 14, () => void ask(h, '확인하는 중', () => klass.approveAll(), () => { filter = 0; say(h, wait.length ? '모두 들어올 수 있어요' : '이제 순위에 별명이 보여요'); }), { px: big ? 20 : 17, fill: TRACK, col: '#fff' }); y += nh + (big ? 12 : 8);
  }
  if (open && odd.length && filter !== 2) { const nh = big ? 54 : 46, bw = land ? 120 : 92; box(gx, y, gw, nh, 20, '#ffe7a3', 4); text(`다른 반 같은 친구가 ${odd.length}명 있어요`, gx + 18, y + nh / 2 + 1, big ? 20 : 16, INK, 'left', 0, gw - bw - 40); button('보기', gx + gw - bw - 8, y + 6, bw, nh - 12, () => { filter = 2; sfx.tick(true); }, { px: big ? 19 : 16, fill: '#fff' }); y += nh + (big ? 12 : 8); }
  // 아이 카드
  const medal = new Map(stars(B).map(s => [s.id, s.medals])), done = new Map<string, number>(); for (const s of Object.keys(RULES)) for (const x of ranks(B, s)) done.set(x.id, (done.get(x.id) ?? 0) + 1);
  const rank = (k: Kid) => st.get(k.id) === 'bar' ? 4 : st.get(k.id) === 'wait' ? 0 : !k.ok && !open || odds.has(k) ? 1 : 2, nth = (k: Kid) => { const s = klass.seat(k); return s ? s.g * 1e4 + s.b * 100 + s.n : 1e6 + Number(k.id); }, list = [...(tiles[filter] ?? tiles[0])[2]].sort((p, q) => rank(p) - rank(q) || nth(p) - nth(q)), gh = H - b - 14 - y;
  if (!list.length) { const f = min(gh * .5, 170); if (gh > 150) { shade(gx + gw / 2, y + gh * .62, f); athlete(look(save.look), gx + gw / 2, y + gh * .62, f, 'cheer', h.clock * 4, 'joy'); } const ly = gh > 150 ? y + gh * .62 + 34 : y + gh / 2 - 12; text(filter ? '여기에 해당하는 친구가 없어요' : '아직 친구가 없어요', gx + gw / 2, ly, 24, '#fff', 'center', 7, gw); if (!filter) text('아이들이 QR을 찍고 들어오면 여기에 보여요', gx + gw / 2, ly + 32, 17, '#fff', 'center', 5, gw); }
  const pages = list.length > (big ? 24 : 6) ? 1 : 0, many = grid<Kid>(list, gx - 4, y - 4, gw + 8, gh + 4 - pages * 50, big ? .42 : .44, big ? 262 : 230, big ? 140 : 164, (k, x, cy, w, hh) => {
    const s = st.get(k.id)!, waits = s === 'wait', here = on.has(k.id), d = tap(x, cy, w, hh, () => { sheet = { kind: 'kid', id: k.id }; openForm(k.name, klass.seat(k) ?? { g: 0, b: 0, n: 0 }); sure = ''; sfx.tick(true); }) ? 2 : 0, aw = hh - 14, f = clamp(hh * .22, 14, 22), tx = x + aw + 17, lw = w - aw - 24; if (!k.ok && !open && s !== 'bar' || odds.has(k)) box(x - 2, cy + d - 2, w + 4, hh + 4, 20, '#ffc331'); box(x, cy + d, w, hh, 18, s === 'bar' ? '#e9eef7' : '#fff', 4);
    if (s === 'bar') g.globalAlpha = .45; avatar(k, x + 7, cy + d + 7, aw, aw, 14); g.globalAlpha = 1; if (here) { g.beginPath(); g.arc(x + aw + 1, cy + d + 13, 7.5, 0, 7); g.fillStyle = '#fff'; g.fill(); g.beginPath(); g.arc(x + aw + 1, cy + d + 13, 5, 0, 7); g.fillStyle = GREEN; g.fill(); }
    const c = clamp(f * .68, 11.5, 14.5); text(k.name, tx, cy + d + hh * .24, f, s === 'bar' ? SOFT : INK, 'left', 0, lw);
    if (odds.has(k)) { const o = 'o' + k.id, by = cy + d + hh * .62, bb = hh * .3; chip(seatShort(klass.seat(k)!), tx, cy + d + hh * .48, c, '#8a5200', '#ffe7a3', lw); button(sure === o ? '정말 내보낼까요?' : '강제 퇴장', tx, by, lw, bb, () => { if (sure === o) { sure = ''; void ask(h, '내보내는 중', () => klass.bar(k.id, true), () => say(h, `${k.name}, 내보냈어요`)); } else sure = o; }, { px: f * .72, fill: sure === o ? TRACK : '#ffe3de', col: sure === o ? '#fff' : RED }); return; }
    if (!k.ok && !open && s !== 'bar') { const bw = waits ? (lw - 6) * .6 : lw, by = cy + d + hh * .46, bb = hh * .42; button(waits ? '허락' : '별명 확인', tx, by, bw, bb, () => void ask(h, '저장하는 중', () => klass.admit(k.id), () => say(h, waits ? `${k.name}, 들어왔어요` : '확인했어요')), { px: f * .82, fill: SUN }); if (waits) button(sure === 'n' + k.id ? '정말?' : '거절', tx + bw + 6, by, lw - bw - 6, bb, () => { if (sure === 'n' + k.id) { sure = ''; void ask(h, '저장하는 중', () => klass.remove(k.id), () => say(h, '들어오지 않게 했어요')); } else sure = 'n' + k.id; }, { px: f * .72, fill: '#ffe3de', col: RED }); return; }
    const seat = klass.seat(k); if (s === 'bar') chip('내보냈어요', tx, cy + d + hh * .52, c, RED, '#ffdcd6', lw); else if (seat) chip(seatShort(seat), tx, cy + d + hh * .52, c, here ? '#0c7a4e' : INK, here ? '#d3f5e3' : '#edf2fb', lw); else if (here) chip('들어와 있어요', tx, cy + d + hh * .52, c, '#0c7a4e', '#d3f5e3', lw); else chip('지금 없어요', tx, cy + d + hh * .52, c, SOFT, '#edf2fb', lw);
    const n = done.get(k.id) ?? 0, md = medal.get(k.id), word = n ? `기록 ${n}개` : '기록 없음', ry = cy + d + hh * .8; text(word, tx, ry, c, n ? INK : '#a9b8d6', 'left', 0, lw); if (md) { const mw = width(word, c) + 12, count = md.filter(Boolean).length; if (mw + count * c * 1.6 < lw) medals(md, tx + mw + count * c * .72, ry, c * .4); }
  }, true); if (many > 1) pager(many, gx + gw - 124, H - b - 58);
  if (!klass.live && !blocked()) { const w = 270; box(gx + gw / 2 - w / 2, H - b - 44, w, 32, 16, INK, 3); text('인터넷이 끊겨 지난번 명단이에요', gx + gw / 2, H - b - 27, 16, '#fff', 'center', 0, w - 20); }
  if (sheet) drawSheet(h);
}

/* ----- 아이들용 QR: 크게 띄우고 인쇄하고 새로 만든다 ----- */
const openQR = () => { sheet = { kind: 'qr' }; sure = ''; line.placeholder = '반 이름'; line.value = klass.board.name ?? ''; line.maxLength = 10; line.readOnly = false; };
/* 종이 한 장(A4 세로)에 담을 그림 */
function paper(): HTMLCanvasElement {
  const url = classUrl(), name = klass.board.name ?? '', key = url + name; if (poster && posterOf === key) return poster; const c = document.createElement('canvas'), p = c.getContext('2d')!, w = c.width = 1240, q = 860; c.height = 1754; p.fillStyle = '#fff'; p.fillRect(0, 0, w, 1754); p.fillStyle = '#4a86ff'; p.fillRect(0, 0, w, 300); p.textAlign = 'center'; p.textBaseline = 'middle';
  const put = (s: string, y: number, px: number, col: string) => { p.font = `${px}px JuaLite,Jua,"Malgun Gothic",sans-serif`; p.fillStyle = col; p.fillText(s, w / 2, y, w - 120); }; put(name || '와다다 올림픽', 125, 120, '#fff'); put(name ? '와다다 올림픽' : '우리 반 QR', 235, 54, '#dbe6ff');
  p.imageSmoothingEnabled = false; p.drawImage(qr(url), (w - q) / 2, 350, q, q); put('카메라로 QR을 찍으면 우리 반으로 들어가요', 1270, 52, INK); put('반 번호', 1390, 50, '#7084b0'); put(nice(klass.code), 1500, 150, '#ff5a4c'); put(url.split('#')[0].replace(/^https?:\/\//, ''), 1660, 40, '#7084b0'); poster = c; posterOf = key; return c;
}
/* 인쇄하는 동안만 게임을 가리고 종이 그림을 보인다 */
function print_() {
  const img = new Image(), hid = [...document.body.children].filter(e => e instanceof HTMLElement && !e.hidden) as HTMLElement[], back = () => { img.remove(); hid.forEach(e => { e.style.visibility = ''; }); removeEventListener('afterprint', back); }; Object.assign(img.style, { position: 'absolute', left: '0', top: '0', width: '100%', height: '100%', objectFit: 'contain', background: '#fff' });
  img.onload = () => { hid.forEach(e => { e.style.visibility = 'hidden'; }); document.body.append(img); addEventListener('afterprint', back); try { window.print(); } catch { back(); } }; img.src = paper().toDataURL('image/png');
}
function drawQR(h: Home) {
  const { W, H, t, b } = view, land = W > H, m = 14; g.fillStyle = '#cfe6ff'; g.fillRect(0, 0, W, H); tap(0, 0, W, H, () => {}); const q = land ? min(H - t - b - m * 2, W * .52) : min(W - m * 2, H * .5), qx = land ? m : (W - q) / 2, qy = t + m; box(qx, qy, q, q, 30, '#fff', 6); g.imageSmoothingEnabled = false; g.drawImage(qr(classUrl()), qx + 8, qy + 8, q - 16, q - 16); g.imageSmoothingEnabled = true;
  const x = land ? qx + q + 26 : 18, w = W - x - (land ? 22 : 18), y0 = land ? t + m : qy + q + 12, hh = H - b - m - y0, s = min(1, hh / 400), name = line.value.trim().slice(0, 10), had = klass.board.name ?? ''; button('닫기', W - 92, t + m, 74, 44, shut, { px: 18, fill: '#fff' });
  text('아이들이 찍는 QR', x, y0 + 22 * s, 24 * s, INK, 'left', 0, w - 90); text('반 번호', x, y0 + 66 * s, 17 * s, SOFT); text(nice(klass.code), x, y0 + 110 * s, min(66 * s, w / 5.2), '#ff5a4c', 'left', 0, w);
  if (!blocked()) lay(line, x, y0 + 152 * s, w - 104, 46 * s); if (!line.value) text('반 이름을 적어요', x + (w - 104) / 2, y0 + 212 * s, 14 * s, SOFT, 'center'); button('이름 저장', x + w - 96, y0 + 152 * s, 96, 46 * s, () => void ask(h, '저장하는 중', () => klass.title(name), () => say(h, '저장했어요')), { px: 17 * s, fill: SUN, off: name === had });
  const bh = 58 * s; pill('인쇄하기', x, y0 + 226 * s, w, bh, print_, { ...CORAL, px: 24 * s }); const on = sure === 'qr'; button(on ? '정말 바꿀까요? 한 번 더 눌러요' : 'QR 새로 만들기', x, y0 + 300 * s, w, bh * .86, () => { if (!on) { sure = 'qr'; sfx.tick(false); return; } sure = ''; void ask(h, '새 QR 만드는 중', () => klass.renew(), () => { line.value = klass.board.name ?? ''; say(h, '새 QR이에요. 옛 QR은 이제 안 돼요'); }); }, { px: 19 * s, fill: on ? TRACK : '#ffe3de', col: on ? '#fff' : RED });
  text(on ? '아이들 패드마다 새 QR을 한 번씩 찍어야 해요. 선생님 열쇠도 다시 복사하세요.' : '새로 만들면 옛 QR과 옛 번호는 못 써요. 별명과 기록은 그대로예요.', x, y0 + 374 * s, 15 * s, on ? RED : SOFT, 'left', 0, w);
}

/* ----- 위에 뜨는 창 ----- */
function card_(w: number, hh: number, title: string, close: () => void) { const { W, H } = view; g.fillStyle = 'rgba(22,42,92,.6)'; g.fillRect(0, 0, W, H); tap(0, 0, W, H, () => {}); w = min(w, W - 20); hh = min(hh, H - 14); const x = (W - w) / 2, y = max(7, (H - hh) / 2 - (H > 560 ? H * .03 : 0)); box(x, y, w, hh, 28, '#fff', 7); text(title, x + 24, y + 35, 25, INK, 'left', 0, w - 120); button('닫기', x + w - 88, y + 13, 72, 42, close, { px: 18 }); return { x: x + 22, y: y + 68, w: w - 44, h: hh - 86 }; }
function copy(h: Home, s: string, word: string) { const ok = () => say(h, word), old = () => { if (document.execCommand('copy')) ok(); }; line.focus(); line.select(); if (navigator.clipboard) navigator.clipboard.writeText(s).then(ok, old); else old(); }
function drawSheet(h: Home) {
  if (sheet!.kind === 'qr') { drawQR(h); return; } const { W, H } = view, s = sheet!, show = !blocked(), B = klass.board, tall = H > W;
  const twice = (id: string, label: string, x: number, y: number, w: number, hh: number, go: () => void, px = 17) => { const on = sure === id; button(on ? '정말 지울까요?' : label, x, y, w, hh, () => { if (on) { sure = ''; go(); } else { sure = id; sfx.tick(false); } }, { px, fill: on ? TRACK : '#ffe3de', col: on ? '#fff' : RED }); };
  if (s.kind === 'kid') {
    const k = B.kids.find(x => x.id === s.id); if (!k) { shut(); return; } const st = standing(B, k), was = klass.seat(k), a = card_(720, tall ? 660 : 480, st === 'wait' ? '허락을 기다리는 친구' : '학생 정보', shut), lw = tall ? a.w : a.w * .5 - 10, name = formName(), seat = formSeat(), taken = B.kids.some(x => x.id !== k.id && x.name === name), same = name === k.name && (!seat || !!was && seat.g === was.g && seat.b === was.b && seat.n === was.n);
    const u = tall ? 58 : (a.h + 8) / 5, bh = u - 8, av = bh, at = (i: number) => a.y + i * u; avatar(k, a.x, at(0), av, av, 14); if (show) lay(line, a.x + av + 8, at(0), lw - av - 8, bh); drawSeat(a.x, at(1), lw, bh);
    button(taken ? '같은 이름이 있어요' : st === 'wait' ? '허락하기' : '저장하기', a.x, at(2), lw, bh, () => void ask(h, '저장하는 중', () => klass.fix(k, name, seat), () => { shut(); say(h, st === 'wait' ? `${name}, 들어올 수 있어요` : '저장했어요'); }), { px: 20, fill: SUN, off: !name || taken || same && st !== 'wait' });
    if (st === 'bar') button('다시 들어오게 하기', a.x, at(3), lw, bh, () => void ask(h, '바꾸는 중', () => klass.bar(k.id, false), () => { shut(); say(h, `${k.name}, 다시 들어올 수 있어요`); }), { px: 19, fill: '#d3f5e3' }); else button(sure === 'out' ? '정말 내보낼까요?' : '강제 퇴장', a.x, at(3), lw, bh, () => { if (sure !== 'out') { sure = 'out'; sfx.tick(false); return; } sure = ''; void ask(h, '내보내는 중', () => klass.bar(k.id, true), () => { shut(); say(h, `${k.name}, 내보냈어요`); }); }, { px: 20, fill: sure === 'out' ? TRACK : '#ffe3de', col: sure === 'out' ? '#fff' : RED });
    const half = (lw - 8) / 2; button(sure === 'pin' ? '한 번 더 눌러요' : '비밀번호 0000으로', a.x, at(4), half, bh, () => { if (sure !== 'pin') { sure = 'pin'; sfx.tick(false); return; } sure = ''; void ask(h, '바꾸는 중', () => klass.resetPin(k), () => say(h, `${k.name}, 비밀번호가 0000이 됐어요`)); }, { px: 15, off: !lockOf(B, k), fill: '#eaf3fd' }); twice('kid', '명단에서 빼기', a.x + half + 8, at(4), half, bh, () => void ask(h, '빼는 중', () => klass.remove(k.id), () => { shut(); say(h, '명단에서 뺐어요'); }), 15);
    const rx = tall ? a.x : a.x + lw + 20, ry = tall ? at(5) + 4 : a.y, rw = tall ? a.w : a.w - lw - 20, rh0 = a.y + a.h - ry; if (drawNumbers(rx, ry, rw, rh0)) return;
    const list = h.sports.map(p => ({ p, x: B.best[p.id]?.find(o => o.id === k.id) })).filter(o => o.x); text('최고 기록', rx + 2, ry + 10, 16, SOFT); if (!list.length) text('아직 기록이 없어요', rx + rw / 2, ry + rh0 / 2, 19, SOFT, 'center', 0, rw); const rh = min(38, (rh0 - 26) / max(6, list.length));
    list.forEach(({ p, x }, i) => { const y = ry + 26 + i * rh, c = y + rh / 2, px = min(17, rh * .62); if (i % 2 === 0) box(rx, y, rw, rh, 10, '#f1f7fe'); g.beginPath(); g.arc(rx + 15, c, min(6, rh * .25), 0, 7); g.fillStyle = p.colors[1]; g.fill(); text(p.name, rx + 28, c, px, INK, 'left', 0, rw * .3); text(RULES[p.id].text(x!.v), rx + rw * .7, c, px, '#ff5a4c', 'right', 0, rw * .32); twice(p.id, '지우기', rx + rw * .74, y + 2, rw * .26 - 4, rh - 4, () => void ask(h, '지우는 중', () => klass.wipe(p.id, k.id), () => say(h, '기록을 지웠어요'))); });
  } else if (s.kind === 'add') {
    const a = card_(760, tall ? 620 : 480, '이름 미리 넣기', shut), n = readNames(sheetOf.value, B), free = 99 - B.kids.length, side = !tall && a.w > 560, bh = a.h - 64, iw = side ? a.w * .46 : a.w, ih = side ? bh - 34 : bh * .52; text('한 줄에 하나씩, 여섯 글자까지. 이름이나 별명만 넣어 주세요.', a.x, a.y + 8, 15, SOFT, 'left', 0, a.w); if (show) lay(sheetOf, a.x, a.y + 26, iw, ih);
    const px = side ? a.x + iw + 16 : a.x, py = side ? a.y + 26 : a.y + 26 + ih + 10, pw = side ? a.w - iw - 16 : a.w, ph = a.y + bh - 8 - py; box(px, py, pw, ph, 18, '#eef5ff'); if (!n.length) text('넣은 이름이 여기에 보여요', px + pw / 2, py + ph / 2, 17, '#93a5c9', 'center', 0, pw - 20);
    let cx = px + 12, cy = py + 24, left = n.length; for (const w of n) { const cw = min(pw - 24, width(w, 17) + 24); if (cx + cw > px + pw - 10) { cx = px + 12; cy += 38; } if (cy > py + ph - 34 && left > 1 || cy > py + ph - 14) break; box(cx, cy - 15, cw, 31, 15, '#fff', 2); text(w, cx + cw / 2, cy + 1, 17, INK, 'center', 0, cw - 12); cx += cw + 7; left--; } if (left && n.length) text(`그리고 ${left}명 더`, px + 14, py + ph - 15, 15, SOFT);
    button(n.length > free ? `${free}명까지 더 넣을 수 있어요` : n.length ? `${n.length}명 넣기` : '이름을 적어 주세요', a.x, a.y + a.h - 56, a.w, 56, () => void ask(h, '넣는 중', () => klass.add(n), () => { shut(); say(h, `${n.length}명을 넣었어요`); }), { px: 23, off: !n.length || n.length > free, fill: TRACK, col: '#fff' });
  } else if (s.kind === 'gate') { const a = card_(440, 400, '새 친구 받기', shut), st = min(66, (a.h - 72) / 3); gates(h, a.x, a.y, a.w, st); text('함께하기', a.x + 2, a.y + st * 3 + 12, 16, SOFT); scope(h, a.x, a.y + st * 3 + 26, a.w, 44); }
  else if (s.kind === 'key') {
    const a = card_(580, 300, '선생님 열쇠 (나만 보기)', shut); line.maxLength = 400; line.readOnly = true; if (line.value !== keyUrl()) line.value = keyUrl(); text('다른 컴퓨터에서 이 링크를 열면 학생 관리를 할 수 있어요.', a.x, a.y + 8, 18, INK, 'left', 0, a.w); text('아이들에게는 보여 주지 마세요. 잃어버리면 되찾을 수 없어요.', a.x, a.y + 38, 18, RED, 'left', 0, a.w); if (show) lay(line, a.x, a.y + 64, a.w, 46);
    button('열쇠 링크 복사', a.x, a.y + 126, a.w, 58, () => copy(h, keyUrl(), '복사했어요. 나만 보는 곳에 붙여 두세요'), { px: 23, fill: SUN });
  } else if (s.kind === 'invite') {
    const a = card_(640, tall ? 600 : 400, '선생님 초대 QR', shut), url = TEACHERS + '#invite=' + klass.invite, q = tall ? min(a.w, 280) : min(a.h, 310), x = tall ? a.x : a.x + q + 20, w = tall ? a.w : a.w - q - 20, y = tall ? a.y + q + 10 : a.y, on = sure === 'inv'; g.imageSmoothingEnabled = false; g.drawImage(qr(url), tall ? a.x + (a.w - q) / 2 : a.x, a.y, q, q); g.imageSmoothingEnabled = true;
    text('다른 선생님이 찍으면', x, y + 14, 19, INK, 'left', 0, w); text('자기 반과 QR을 만들 수 있어요.', x, y + 40, 19, INK, 'left', 0, w); text('아이들에게는 보여 주지 마세요.', x, y + 68, 17, RED, 'left', 0, w); line.maxLength = 400; line.readOnly = true; if (line.value !== url) line.value = url; if (show) lay(line, x, y + 88, w, 42);
    button('링크 복사', x, y + 138, w, 50, () => copy(h, url, '복사했어요. 선생님께만 보내 주세요'), { px: 21, fill: SUN }); button(on ? '정말 바꿀까요?' : 'QR 새로 만들기', x, y + 196, w, 42, () => { if (!on) { sure = 'inv'; return; } sure = ''; void ask(h, '바꾸는 중', () => klass.newInvite(), () => say(h, '옛 QR로는 이제 반을 못 만들어요')); }, { px: 17, fill: on ? TRACK : '#ffe3de', col: on ? '#fff' : RED });
  } else {
    const a = card_(640, 392, '더 보기', shut), hh = min(58, (a.h - 46) / 4 - 9), half = (a.w - 10) / 2, at = (i: number): [number, number, number, number] => [a.x + (i % 2) * (half + 10), a.y + (i >> 1) * (hh + 9), half, hh];
    button('게임 화면으로', ...at(0), () => { shut(); filter = 0; h.go('title'); }, { px: 18, fill: SUN }); button('이름 미리 넣기', ...at(1), () => { sheet = { kind: 'add' }; sheetOf.value = ''; }, { px: 18 }); button('들어오기, 함께하기 정하기', ...at(2), () => { sheet = { kind: 'gate' }; }, { px: 18 }); button('선생님 열쇠 (나만 보기)', ...at(3), () => { sheet = { kind: 'key' }; }, { px: 18 });
    button(klass.boss ? '다른 선생님 초대하기' : '베스트 플레이어', ...at(4), () => { if (!klass.boss) { shut(); h.go('best'); } else if (klass.invite) sheet = { kind: 'invite' }; else void ask(h, '초대 QR 만드는 중', () => klass.newInvite(), () => { sheet = { kind: 'invite' }; }); }, { px: 18, fill: '#dbe8ff' });
    button(sure === 'off' ? '열쇠를 저장했죠? 한 번 더!' : '이 기기에서 선생님 빼기', ...at(5), () => { if (sure !== 'off') { sure = 'off'; sfx.tick(false); return; } klass.disown(); location.replace(KIDS); }, { px: 17, fill: sure === 'off' ? TRACK : '#eaf3fd', col: sure === 'off' ? '#fff' : INK });
    twice('best', '모두의 기록 지우기', ...at(6), () => void ask(h, '지우는 중', () => klass.wipeAll(), () => { shut(); say(h, '기록을 모두 지웠어요'); })); twice('all', '반을 통째로 지우기', ...at(7), () => void ask(h, '지우는 중', () => klass.destroy(), () => { shut(); h.go('door'); }));
    text('지우면 되돌릴 수 없어요. 학년이 끝나면 반을 지워 주세요.', a.x + a.w / 2, a.y + a.h - 28, 15, SOFT, 'center', 0, a.w); text('선생님 주소: ' + TEACHERS.replace(/^https?:\/\//, ''), a.x + a.w / 2, a.y + a.h - 6, 15, SOFT, 'center', 0, a.w);
  }
}
