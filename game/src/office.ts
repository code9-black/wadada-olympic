/* 첫 화면에서 학생, 선생님, 관리자를 고르고, 선생님과 관리자가 로그인하고, 관리자가 선생님을 초대하고 지우는 화면.
   고르는 화면은 아이들 주소에, 로그인과 그 뒤는 선생님 주소에 있다. 반 QR로 들어온 아이는 고르는 화면을 보지 않는다 */
import { clamp } from './rules.ts';
import { INK } from './athlete.ts';
import { look, save } from './save.ts';
import { sfx } from './sound.ts';
import { g, view, text, box, path, athlete, button, tap, SUN, TRACK, BLUE } from './screen.ts';
import { CORAL, pill, qr, roomSky, round, type Home } from './home.ts';
import { KIDS, TEACHERS, wantsBoss } from './page.ts';
import { cleanId, desk, klass, ticketIn, weak, type Staff, type Ticket } from './class.ts';
import { ask, blocked, failed, joinClass, lay, line, onEnter, say, pwBox } from './classroom.ts';
import { card_, chip, copy, deep, freshTeacher, mark } from './teacher.ts';

const { min, max } = Math, SOFT = '#7084b0', RED = '#d8402f', NAVY = '#24376b';
const label = (s: string, x: number, y: number, w: number) => text(s, x + 6, y, 16, SOFT, 'left', 0, w);

/* ----- 첫 화면: 누구인지 고르기 ----- */
const ROLES: { name: string; sub: string; fill: string; edge: string; kids: object[] }[] = [
  { name: '학생', sub: '게임하러 가기', fill: CORAL.fill, edge: CORAL.edge, kids: [{ hair: 1, col: 1, sex: 0 }, { hair: 4, col: 4, sex: 1 }] },
  { name: '선생님', sub: '우리 반과 QR', fill: '#4a86ff', edge: '#3568d4', kids: [{ hair: 0, col: 0, sex: 0, tall: 2 }] },
  { name: '관리자', sub: '선생님 초대와 삭제', fill: NAVY, edge: '#16244c', kids: [{ hair: 5, col: 2, sex: 1, tall: 2 }] }
];
export function drawFront(h: Home) {
  const { W, H, l, r, t, b } = view, land = W > H, m = land ? clamp(W * .03, 14, 40) : 16, head = land ? clamp(H * .24, 78, 170) : 120; roomSky();
  const px = land ? clamp(H * .1, 34, 70) : 44; text('와다다 올림픽', W / 2, t + head * .4, px, '#fff', 'center', 14, W - 40); text('누구인가요?', W / 2, t + head * .4 + px * .95, px * .46, '#fff', 'center', 7);
  const gap = land ? 16 : 14, x0 = l + m, y0 = t + head, w0 = W - l - r - m * 2, h0 = min(H - b - m - y0 - 8, land ? 460 : 9e3), cw = land ? (w0 - gap * 2) / 3 : w0, ch = land ? h0 : (h0 - gap * 2) / 3;
  ROLES.forEach((o, i) => {
    const x = land ? x0 + i * (cw + gap) : x0, y = land ? y0 : y0 + i * (ch + gap), d = tap(x, y, cw, ch, () => { sfx.ready(); if (i === 0) { try { sessionStorage.setItem('wadada.role', 'kid'); } catch { /* 저장 없이 계속 */ } h.enter(); } else location.href = TEACHERS + (i === 2 ? '#admin' : ''); }, i === 0) ? 4 : 0;
    box(x, y + 8, cw, ch, 32, o.edge); box(x, y + d, cw, ch, 32, o.fill); g.save(); path(x, y + d, cw, ch, 32); g.clip(); g.globalAlpha = .12; g.fillStyle = '#fff'; g.beginPath(); g.arc(x + cw * (land ? .5 : .8), y + d + ch * .5, min(cw, ch) * .56, 0, 7); g.fill(); g.globalAlpha = 1;
    const f = clamp(land ? ch * .13 : ch * .24, 26, 48), k = land ? ch * .62 : ch * 1.25, by = land ? y + d + ch * .7 : y + d + ch * 1.28, cx = land ? x + cw / 2 : x + cw * .78; (land ? o.kids : o.kids.slice(0, 1)).forEach((q, j, all) => athlete(look(q), cx + (all.length > 1 ? (j ? 1 : -1) * k * .24 : 0), by, k * (all.length > 1 ? .92 : 1), i ? 'stand' : 'cheer', h.clock * 4 + j * 2, 'joy')); g.restore();
    if (land) { box(x, y + d + ch * .7, cw, ch * .3, 32, o.fill); text(o.name, x + cw / 2, y + d + ch * .79, f, '#fff', 'center', 0, cw - 20); text(o.sub, x + cw / 2, y + d + ch * .79 + f * .92, f * .46, '#e8efff', 'center', 0, cw - 20); }
    else { text(o.name, x + 26, y + d + ch * .42, f, '#fff', 'left', 0, cw * .56); text(o.sub, x + 26, y + d + ch * .42 + f * .95, f * .48, '#e8efff', 'left', 0, cw * .56); }
  });
}

/* ----- 로그인 ----- */
type Step = 'login' | 'signup' | 'change' | 'reset' | 'make';
let step: Step = 'login', boss = false, note = '', eye = false, paste = false, of = '', sure = '', staff: Staff[] | null = null, show = false, from: 'teacher' | 'admin' | null = null;
const open = (s: Step) => { step = s; note = ''; eye = s === 'signup'; paste = false; line.value = s === 'change' ? desk.id : s === 'reset' ? of : ''; line.placeholder = '아이디'; line.maxLength = 12; line.readOnly = s === 'change' || s === 'reset'; pwBox.value = ''; pwBox.placeholder = s === 'change' || s === 'reset' ? '새 비밀번호' : '비밀번호'; };
const out = () => { location.href = KIDS; };
/** 주소로 들어왔을 때와 로그인한 뒤에 부른다. 갈 수 있는 곳까지 바로 간다 */
export function teacherDoor(h: Home, t?: Ticket | null) {
  if (wantsBoss() || t?.kind === 'boss') boss = true; freshTeacher(); open('login'); h.go('door');
  if (t) { void ask(h, '초대 확인하는 중', () => klass.accept(t), () => next(h)); return; }
  if (desk.id) void ask(h, '들어가는 중', () => desk.load(), () => { if (desk.id) next(h); else say(h, '다시 로그인해 주세요'); }, () => { failed(); if (klass.mine) next(h); else say(h, '인터넷을 확인해 주세요'); }); else next(h);
}
/** 아이디 만들기나 비밀번호 바꾸기를 연다. 아무것도 안 주면 지금 할 일로 간다 */
export function openDoor(h: Home, s?: 'signup' | 'change') { h.go('door'); if (s) { from = 'teacher'; open(s); } else next(h); }
function next(h: Home) {
  from = null; if (boss) { if (!desk.boss) { open('login'); if (desk.id) note = '관리자 아이디로 로그인해 주세요'; return; } if (!desk.id) { open('signup'); return; } boss = false; toAdmin(h); return; }
  const code = klass.mine; if (!code) { open(desk.id ? 'make' : klass.mayMake ? 'signup' : 'login'); return; }
  void ask(h, '우리 반 여는 중', () => klass.join(code), () => h.go('teacher'), () => { const why = failed(); if (why === 'empty') { klass.forget(code); open(desk.id ? 'make' : 'login'); } else { if (klass.teacher) h.go('teacher'); say(h, '인터넷을 확인해 주세요'); } });
}
const make = (h: Home) => void ask(h, '반 만드는 중', () => klass.create(), () => { freshTeacher(); h.go('teacher'); });
function submit(h: Home) {
  if (blocked() || paste) return; const id = cleanId(line.value), pw = pwBox.value; if (!pw || !id) return; line.blur(); pwBox.blur(); note = '';
  if (step !== 'login') { if (id.length < 2) { note = '아이디는 두 글자가 넘어야 해요'; return; } const bad = weak(id, pw); if (bad) { note = bad; sfx.bad(); return; } }
  if (step === 'login') { let ok = false; void ask(h, '로그인하는 중', async () => { ok = await desk.login(id, pw); }, () => { if (ok) next(h); else { note = '아이디나 비밀번호가 달라요'; pwBox.value = ''; sfx.bad(); } }); }
  else if (step === 'signup') { let ok = false; void ask(h, '아이디 만드는 중', async () => { ok = await desk.signup(id, pw); }, () => { if (!ok) { note = '이미 있는 아이디예요. 다른 이름으로 해 주세요'; sfx.bad(); return; } say(h, `${id} 선생님, 반가워요!`); if (!boss && !klass.mine) make(h); else next(h); }); }
  else if (step === 'change') void ask(h, '바꾸는 중', () => desk.change(pw), () => { say(h, '비밀번호를 바꿨어요'); if (from === 'admin') toAdmin(h); else next(h); });
  else void ask(h, '바꾸는 중', () => desk.reset(of, pw), () => { say(h, `${of} 선생님의 비밀번호를 바꿨어요`); toAdmin(h); });
}
const HEAD: Record<Step, [string, string]> = { login: ['로그인', '아이디와 비밀번호를 넣어 주세요'], signup: ['아이디 만들기', '다음부터 이것으로 로그인해요'], change: ['비밀번호 바꾸기', '다른 기기에서는 다시 로그인해야 해요'], reset: ['비밀번호 새로 정하기', '정한 뒤 선생님께 알려 주세요'], make: ['반 만들기', ''] };
export function drawDoor(h: Home) {
  const { W, H, l, r, t, b } = view, land = W > H, low = H < 480; roomSky(); round('back', l + 12, t + 12, () => { if (from === 'admin') toAdmin(h); else if (from === 'teacher') next(h); else out(); });
  const side = land && W > 760, cw = min(side ? W * .5 : W - 28, 520), hh = min(low ? H - t - b - 20 : 470, H - t - b - (land ? 20 : 90)), x = side ? W * .47 : (W - cw) / 2, y = land ? max(t + 10, (H - hh) / 2) : t + 76, p = low ? 16 : 26, ix = x + p, iw = cw - p * 2;
  if (side) { const k = min(H * .5, 300), cx = W * .235, fy = H * .5 + k * .5; g.globalAlpha = .25; g.fillStyle = '#fff'; g.beginPath(); g.arc(cx, H * .5, k * .72, 0, 7); g.fill(); g.globalAlpha = 1; athlete(look(ROLES[boss || step === 'reset' ? 2 : 1].kids[0]), cx, fy, k, 'stand', h.clock * 4, 'joy'); }
  box(x, y, cw, hh, 32, '#fff', 7); const who = boss || step === 'reset' ? '관리자' : '선생님', f = low ? 26 : 34, [a0, sub] = HEAD[step]; text(step === 'login' || step === 'signup' || step === 'make' ? `${who} ${a0}` : a0, ix + 4, y + p + f * .5, f, INK, 'left', 0, iw);
  if (step === 'make') { text('버튼을 누르면 우리 반 QR이 바로 나와요.', ix + 4, y + p + f * 1.45, low ? 16 : 19, SOFT, 'left', 0, iw); pill('내 반 만들기', ix, y + hh / 2 - 36, iw, 76, () => make(h), { ...CORAL, main: true, t: h.clock, px: 30 }); button('로그아웃', ix, y + hh - p - 46, iw, 46, () => { desk.logout(); out(); }, { px: 18 }); return; }
  text(note || sub, ix + 4, y + p + f * 1.45, low ? 15 : 18, note ? RED : SOFT, 'left', 0, iw); const y1 = y + p + f * 1.45 + (low ? 16 : 26), foot = step === 'login' || step === 'signup' ? (low ? 42 : 52) : 0, u = min((y + hh - p - foot - y1) / 3, 88), fh = min(u - (low ? 8 : 14), 60), go = () => submit(h); onEnter.go = go;
  if (!blocked() && !paste) { pwBox.type = eye ? 'text' : 'password'; lay(line, ix, y1, iw, fh); lay(pwBox, ix, y1 + u, iw - 78, fh); } button(eye ? '가리기' : '보기', ix + iw - 70, y1 + u, 70, fh, () => { eye = !eye; sfx.tick(true); }, { px: 17 });
  const full = cleanId(line.value).length > 0 && pwBox.value.length > 0, word = step === 'login' ? '로그인' : step === 'signup' ? '시작하기' : '바꾸기'; if (full) pill(word, ix, y1 + u * 2, iw, fh, go, { ...CORAL, main: true, px: 25 }); else button(word, ix, y1 + u * 2 + 2, iw, fh - 2, () => {}, { px: 23, off: true });
  const fy = y + hh - p - (low ? 32 : 40), fb = low ? 34 : 42;
  if (step === 'login') { if (klass.mayMake && !desk.id) button('처음이면 아이디 만들기', ix, fy, iw, fb, () => open('signup'), { px: 17 }); else button(boss ? '처음이거나 비밀번호를 잊었어요' : '처음 왔어요 (초대 링크 넣기)', ix, fy, iw, fb, () => { paste = true; line.value = ''; line.maxLength = 400; line.placeholder = ''; }, { px: 17 }); }
  if (step === 'signup') button('이미 아이디가 있어요', ix, fy, iw, fb, () => open('login'), { px: 17 });
  if (paste) {
    const c = card_(540, 300, boss ? '관리자 링크 넣기' : '초대 링크 넣기', () => open('login')); text(boss ? '받아 둔 대표 링크를 통째로 복사해 붙여 넣으세요.' : '관리자 선생님께 받은 초대 QR을 찍거나,', c.x, c.y + 8, 18, INK, 'left', 0, c.w); text(boss ? '아이디와 비밀번호를 새로 정할 수 있어요.' : '초대 링크를 통째로 복사해 붙여 넣으세요.', c.x, c.y + 36, 18, INK, 'left', 0, c.w); if (!blocked()) lay(line, c.x, c.y + 60, c.w, 50);
    const q = line.value.match(/(\d{8})-([a-z0-9]{20})(?![a-z0-9])/), tk = q ? null : ticketIn(line.value), into = () => { if (tk) { line.blur(); teacherDoor(h, tk); } else if (q) { line.blur(); paste = false; joinClass(h, q[1], q[2], undefined, () => open('login')); } }; onEnter.go = into; button(tk || q || !line.value ? '들어가기' : '링크를 다시 봐 주세요', c.x, c.y + 124, c.w, 60, into, { px: 23, off: !q && !tk, fill: TRACK, col: '#fff' });
  }
}

/* ----- 관리자 화면 ----- */
const load = (h: Home) => void ask(h, '선생님 명단 여는 중', async () => { staff = await desk.list(); if (!klass.invite) await klass.newInvite(); });
function toAdmin(h: Home) { from = null; sure = ''; show = false; staff = null; h.go('admin'); load(h); }
let top = 0;
export function drawAdmin(h: Home) {
  const { W, H, l, r, t, b } = view, land = W > H, m = 14, big = H > 540; if (!staff && !blocked()) load(h); roomSky();
  const bh = big ? 50 : 44, bw = land ? 118 : 88; round('back', l + m, t + m, out); text('관리자', l + m + 66, t + m + bh / 2 + 1, big ? 32 : 26, '#fff', 'left', 9); button('로그아웃', W - r - m - bw, t + m, bw, bh, () => { desk.logout(); out(); }, { px: land ? 18 : 15, fill: '#fff' }); button(klass.mine ? '우리 반 열기' : '내 반 만들기', W - r - m - bw * 2.3 - 10, t + m, bw * 1.3, bh, () => { if (klass.mine) openDoor(h); else make(h); }, { px: land ? 18 : 15, fill: SUN });
  // 선생님 초대
  const y0 = t + m + bh + 16, sw = land ? clamp(W * .3, 230, 330) : W - m * 2, sh = land ? H - b - m - y0 : 176, sx = l + m, url = TEACHERS + '#invite=' + klass.invite; deep(sx, y0, sw, sh, 28);
  const q = land ? min(sw - 44, sh - 176) : sh - 28, qx = land ? sx + (sw - q) / 2 : sx + 14, qy = land ? y0 + 46 : y0 + 14; if (q > 60) { tap(qx, qy, q, q, () => { show = true; }); box(qx, qy, q, q, 16, '#fff'); if (klass.invite) { g.imageSmoothingEnabled = false; g.drawImage(qr(url), qx + 5, qy + 5, q - 10, q - 10); g.imageSmoothingEnabled = true; } }
  const tx = land ? sx + 16 : qx + q + 14, tw = land ? sw - 32 : sw - q - 42, redo = () => { if (sure !== 'inv') { sure = 'inv'; sfx.tick(false); return; } sure = ''; void ask(h, '바꾸는 중', () => klass.newInvite(), () => say(h, '옛 초대 QR은 이제 안 돼요')); }, share = () => copy(h, url, '복사했어요. 선생님께만 보내 주세요');
  if (land) { text('선생님 초대 QR', sx + sw / 2, y0 + 25, 20, '#fff', 'center', 0, sw - 20); const c = max(qy + max(q, 0) + 16, y0 + 40); text('찍으면 아이디를 만들고 반을 열어요', sx + sw / 2, c, 15, '#b9cbf5', 'center', 0, sw - 20); button('초대 링크 복사', tx, y0 + sh - 104, tw, 44, share, { px: 18, fill: SUN }); button(sure === 'inv' ? '정말 바꿀까요?' : '초대 QR 새로 만들기', tx, y0 + sh - 52, tw, 38, redo, { px: 15, fill: sure === 'inv' ? TRACK : '#dbe8ff', col: sure === 'inv' ? '#fff' : INK }); }
  else { text('선생님 초대 QR', tx, y0 + 26, 19, '#fff', 'left', 0, tw); text('찍으면 아이디를 만들어요', tx, y0 + 50, 14, '#b9cbf5', 'left', 0, tw); button('초대 링크 복사', tx, y0 + 70, tw, 42, share, { px: 16, fill: SUN }); button(sure === 'inv' ? '정말 바꿀까요?' : 'QR 새로 만들기', tx, y0 + 120, tw, 40, redo, { px: 15, fill: sure === 'inv' ? TRACK : '#dbe8ff', col: sure === 'inv' ? '#fff' : INK }); }
  // 선생님 명단
  const x = land ? sx + sw + 16 : sx, w = W - r - m - x, y = land ? y0 : y0 + sh + 18, rows = staff ?? [], rh = big ? 78 : 66, high = H - b - m - y - 34, n = max(1, Math.floor(high / rh)), pages = Math.ceil(rows.length / n) || 1; top = min(top, pages - 1); text(`선생님 ${rows.length}명`, x + 6, y + 12, 20, '#fff', 'left', 7); if (pages > 1) button(`${top + 1} / ${pages} 다음`, x + w - 120, y - 8, 120, 36, () => { top = (top + 1) % pages; }, { px: 16, fill: '#fff' });
  rows.slice(top * n, top * n + n).forEach((o, i) => {
    const yy = y + 34 + i * rh, hh = rh - 9, me = o.id === desk.id, on = sure === 'd' + o.id, R = hh * .32, cw = land ? 92 : 62, kw = land ? 128 : 78; box(x, yy, w, hh, 20, '#fff', 4); mark('kids', x + 14 + R, yy + hh / 2, R, o.boss ? NAVY : BLUE); const nx = x + 26 + R * 2, nw = w - (nx - x) - (me ? 100 : cw + kw + 28);
    text(o.id, nx, yy + hh * .33, big ? 22 : 19, INK, 'left', 0, nw); text(!o.code ? '아직 반이 없어요' : `${o.name || '우리 반'}, 학생 ${o.kids}명`, nx, yy + hh * .7, big ? 16 : 14, SOFT, 'left', 0, nw);
    if (me) { chip('나', x + w - 62, yy + hh / 2, 16, '#fff', NAVY, 60); return; } if (!on && !o.boss) button(land ? '비밀번호 새로' : '비밀번호', x + w - cw - kw - 18, yy + 9, kw, hh - 18, () => { of = o.id; h.go('door'); open('reset'); from = 'admin'; }, { px: land ? 16 : 14 });
    const dw = on ? cw + kw + 8 : cw; button(on ? '반과 기록까지 지울까요?' : '삭제', x + w - dw - 10, yy + 9, dw, hh - 18, () => { if (!on) { sure = 'd' + o.id; sfx.tick(false); return; } sure = ''; void ask(h, '지우는 중', () => desk.drop(o), () => { staff = null; say(h, `${o.id} 선생님을 지웠어요`); }); }, { px: on ? 15 : 17, fill: on ? TRACK : '#ffe3de', col: on ? '#fff' : RED });
  });
  if (staff && rows.length < 2) text('초대한 선생님이 아이디를 만들면 여기에 보여요', x + w / 2, min(y + 34 + rh * 1.6, H - b - 24), 18, '#fff', 'center', 6, w);
  if (show && klass.invite) { g.fillStyle = '#cfe6ff'; g.fillRect(0, 0, W, H); tap(0, 0, W, H, () => { show = false; }); const z = min(H - t - b - 110, W - 40), a = (W - z) / 2, c = t + 74; text('선생님 초대 QR', W / 2, t + 38, 28, INK, 'center'); box(a, c, z, z, 28, '#fff', 6); g.imageSmoothingEnabled = false; g.drawImage(qr(url), a + 8, c + 8, z - 16, z - 16); g.imageSmoothingEnabled = true; button('닫기', W - r - 92, t + 16, 74, 44, () => { show = false; }, { px: 18, fill: '#fff' }); }
}
