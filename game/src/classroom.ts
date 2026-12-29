/* 우리 반 화면들: 반에 들어가기, 나는 누구?, 베스트 플레이어, 선생님의 학생 관리.
   글자를 넣는 칸 두 개(한 줄, 여러 줄)만 브라우저의 것이고 나머지는 모두 그린다 */
import { clamp } from './rules.ts';
import { INK } from './athlete.ts';
import { look, save } from './save.ts';
import { readLook } from './look.ts';
import { sfx } from './sound.ts';
import { g, view, text, width, box, path, athlete, button, tap, FONT, SUN, TRACK } from './screen.ts';
import { CORAL, SKY, drum, pill, qr, roomSky, round, shade, type Home } from './home.ts';
import { klass } from './class.ts';
import { RULES, nameOf, ranks, readNames, stars, type Kid } from './class-rules.ts';
import type { Trouble } from './net.ts';

const { min, max, ceil, floor } = Math, SOFT = '#7d90b8', MEDAL = ['#ffc331', '#c3cee2', '#e59a63'];
const face = (k: Kid) => look(readLook(k.look));
const nice = (code: string) => code.slice(0, 4) + ' ' + code.slice(4);
const base = () => location.href.split('#')[0].replace(/index\.html$/, '');
export const classUrl = () => base() + '#class=' + klass.code;
const keyUrl = () => base() + `#teacher=${klass.code}-${klass.key}`;

/* ----- 글자 넣는 칸 ----- */
const line = document.createElement('input'), sheetOf = document.createElement('textarea'); let used = new Set<HTMLElement>();
export function fields() {
  for (const e of [line, sheetOf]) { Object.assign(e.style, { position: 'absolute', boxSizing: 'border-box', border: '0', outline: 'none', borderRadius: '18px', padding: '8px 16px', background: '#eaf3fd', color: INK, font: '21px ' + FONT, userSelect: 'text', webkitUserSelect: 'text', touchAction: 'manipulation', resize: 'none', transformOrigin: '0 0' }); e.hidden = true; e.autocomplete = 'off'; document.body.append(e); }
  line.style.textAlign = 'center'; line.setAttribute('aria-label', '별명'); sheetOf.setAttribute('aria-label', '별명 여러 개'); sheetOf.placeholder = '별명을 한 줄에 하나씩 적거나\n표에서 복사해 붙여 넣으세요';
}
function lay(e: HTMLElement, x: number, y: number, w: number, h: number) { used.add(e); if (e.hidden) e.hidden = false; Object.assign(e.style, { left: x * view.Z + 'px', top: y * view.Z + 'px', width: w + 'px', height: h + 'px', transform: `scale(${view.Z})` }); }
/** 한 장면을 다 그린 뒤 쓰지 않은 칸을 숨긴다 */
export function sweep() { for (const e of [line, sheetOf]) if (!used.has(e) && !e.hidden) { e.blur(); e.hidden = true; } used = new Set(); }
export const typing = () => document.activeElement instanceof HTMLInputElement || document.activeElement instanceof HTMLTextAreaElement;

/* ----- 기다리는 동안과 안 될 때 ----- */
const WHY: Record<Trouble, [string, string]> = {
  offline: ['인터넷이 끊겼어요', '와이파이를 확인해 주세요'], blocked: ['여기 인터넷이 게임 서버를 막았어요', '선생님께 이 화면을 보여 주세요'], closed: ['서버가 받아 주지 않았어요', '반 번호나 선생님 링크를 다시 확인해 주세요'],
  empty: ['그런 반이 없어요', '번호를 다시 볼까요?'], full: ['자리가 꽉 찼어요', '선생님께 말씀드려 주세요']
};
let busy = '', trouble: Trouble | null = null, toast = '', toastAt = -9, typed = '';
export const isBusy = () => busy !== '';
const say = (h: Home, s: string) => { toast = s; toastAt = h.clock; };
/** 서버에 시키는 일은 모두 여기로. 끝나면 done을 부른다 */
async function ask(h: Home, word: string, job: () => Promise<unknown>, done?: () => void, bad?: () => void) {
  if (busy) return; busy = word; trouble = null; try { await job(); busy = ''; done?.(); } catch (e) { busy = ''; trouble = (e as { kind?: Trouble }).kind ?? 'offline'; sfx.bad(); bad?.(); }
}
export function veil(h: Home) {
  const { W, H, t } = view, q = h.clock - toastAt; if (toast && q < 2.6) { const f = 19, w = min(W - 24, width(toast, f) + 44); g.globalAlpha = clamp((2.6 - q) * 3, 0, 1); box(W / 2 - w / 2, t + 12, w, 44, 22, INK, 4); text(toast, W / 2, t + 35, f, '#fff', 'center', 0, w - 24); g.globalAlpha = 1; }
  if (!busy && !trouble) return; g.fillStyle = 'rgba(38,70,120,.6)'; g.fillRect(0, 0, W, H); tap(0, 0, W, H, () => {});
  if (busy) { athlete(look(save.look), W / 2, H * .6, min(170, H * .4), 'run', h.clock * 12, 'go'); text(busy + '.'.repeat(1 + (h.clock * 3 | 0) % 3), W / 2, H * .72, 30, '#fff', 'center'); return; }
  const w = min(460, W - 28), hh = 216, x = W / 2 - w / 2, y = H / 2 - hh / 2, [a, c] = WHY[trouble!]; box(x, y, w, hh, 30, '#fff', 6); text(a, W / 2, y + 46, 26, INK, 'center', 0, w - 36); text(c, W / 2, y + 84, 19, '#6b7ba6', 'center', 0, w - 36); button('알겠어요!', x + 18, y + hh - 84, w - 36, 64, () => { trouble = null; }, { px: 22, big: true, fill: SUN });
}
export const blocked = () => busy !== '' || trouble !== null;

/** 트로피. 가운데 x, 바닥 y, 높이 h */
export function trophy(x: number, y: number, h: number, col = '#ffc331') {
  g.save(); g.translate(x, y); g.scale(h, h); g.strokeStyle = col; g.lineWidth = .08; g.beginPath(); g.arc(-.27, -.7, .15, 1, 5.2); g.moveTo(.35, -.57); g.arc(.27, -.7, .15, 2.1, -2, true); g.stroke();
  g.fillStyle = col; g.beginPath(); g.moveTo(-.3, -.95); g.lineTo(.3, -.95); g.quadraticCurveTo(.3, -.45, .06, -.36); g.lineTo(.06, -.18); g.lineTo(-.06, -.18); g.lineTo(-.06, -.36); g.quadraticCurveTo(-.3, -.45, -.3, -.95); g.fill(); g.fillRect(-.2, -.2, .4, .1); g.fillStyle = '#e89f1c'; g.fillRect(-.26, -.1, .52, .1); g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(-.2, -.88, .07, .3); g.restore();
}
function medals(m: [number, number, number], x: number, y: number, r: number) { // 가운데 정렬
  const list = m.map((n, i) => [n, i]).filter(([n]) => n), step = r * 3.7; list.forEach(([n, i], k) => { const a = x + (k - (list.length - 1) / 2) * step - r * .8; g.beginPath(); g.arc(a, y, r, 0, 7); g.fillStyle = MEDAL[i]; g.fill(); text(String(n), a + r * 1.35, y + 1, r * 1.9, INK); });
}

/* ----- 선생님 문: 주소 끝의 #teacher나 '선생님이에요' 버튼 ----- */
let door = false, paste = false; // door: 선생님으로 온 사람, paste: 선생님 링크를 붙여 넣는 중
/** 이 기기에서 만든 반이 있으면 학생 관리로, 없으면 반 만들기로. 별명과 캐릭터는 묻지 않는다 */
export function teacherDoor(h: Home) {
  door = true; paste = false; shut(); const code = klass.mine; if (!code) { h.go('class'); return; } h.go('class');
  void ask(h, '학생 관리 여는 중', () => klass.join(code), () => h.go('teacher'), () => { if (trouble === 'empty') { trouble = null; klass.forget(code); } else if (klass.teacher) h.go('teacher'); });
}
function drawPaste(h: Home) {
  const { W, H } = view, w = min(540, W - 24), hh = 258, x = (W - w) / 2, y = max(8, (H - hh) / 2 - H * .1); g.fillStyle = 'rgba(38,70,120,.55)'; g.fillRect(0, 0, W, H); tap(0, 0, W, H, () => {}); box(x, y, w, hh, 28, '#fff', 6);
  text('만든 반 열기', x + 22, y + 34, 25, INK, 'left', 0, w - 120); button('닫기', x + w - 86, y + 12, 72, 42, () => { paste = false; }, { px: 18 }); text('반을 만들 때 복사해 둔 선생님 링크를 붙여 넣으세요', x + 22, y + 78, 18, SOFT, 'left', 0, w - 44); if (!blocked()) lay(line, x + 20, y + 102, w - 40, 50);
  const m = line.value.match(/(\d{8})-([a-z0-9]{20})(?![a-z0-9])/); button(m || !line.value ? '학생 관리 열기' : '선생님 링크가 아니에요', x + 20, y + 170, w - 40, 60, () => { if (m) { paste = false; line.blur(); joinClass(h, m[1], m[2], undefined, () => {}); } }, { px: 23, off: !m, fill: TRACK, col: '#fff' });
}

/* ----- 반이 없는 기기: 들어가거나 만들기 ----- */
export function drawClass(h: Home) {
  const { W, H, l, t, b } = view, land = W > H; roomSky(); round('back', l + 10, t + 10, () => { if (door) { door = paste = false; h.begin(); } else h.go('title'); }); text(door ? '선생님 화면' : '우리 반', W / 2, t + 38, land ? clamp(H * .1, 32, 46) : 32, '#fff', 'center', 11, W - 130);
  const pad = land ? W * .05 : 18, y0 = t + 84, gap = land ? W * .035 : 26, w = land ? (W - pad * 2 - gap) / 2 : W - pad * 2, hh = land ? H - y0 - b - 22 : (H - y0 - b - 22 - gap) / 2;
  const make = () => void ask(h, '반 만드는 중', () => klass.create(), () => { h.go('teacher'); }), cards: [string, string, typeof CORAL, () => void][] = door ? [['만든 반 열기', '저장해 둔 선생님 링크가 있어요', SKY, () => { paste = true; line.value = ''; line.maxLength = 400; line.readOnly = false; }], ['새로 반 만들기', '별명 명단과 기록을 관리해요', CORAL, make]] : [['반 번호로 들어가기', '선생님이 알려 준 번호 여덟 개!', SKY, () => { typed = ''; h.go('code'); }], ['선생님: 반 만들기', '명단과 기록을 관리해요', CORAL, make]];
  cards.forEach(([name, sub, c, go], i) => {
    const x = land ? pad + i * (w + gap) : pad, y = land ? y0 : y0 + i * (hh + gap), d = tap(x, y, w, hh, () => { sfx.ready(); go(); }, i === 0) ? 5 : 0, cx = x + w / 2, k = min(hh * .5, w * .4), fy = y + d + hh * .6;
    box(x, y + 8, w, hh, 30, c.edge, 6); box(x, y + d, w, hh, 30, c.fill);
    if (i) trophy(cx, fy, k * .95, '#ffd95a'); else for (const [o, s, n] of [[-.75, .85, 1], [.75, .85, 4], [0, 1.05, -1]]) { shade(cx + o * k * .72, fy, k * s); athlete(n < 0 ? look(save.look) : look({ hair: n, col: n, sex: n === 4 ? 1 : 0 }), cx + o * k * .72, fy, k * s, 'cheer', h.clock * 5 + o * 3, 'joy'); }
    const px = clamp(hh * .14, 24, 38); text(name, cx, y + d + hh * .74, px, '#fff', 'center', 5, w - 24); text(sub, cx, y + d + hh * .74 + px, 19, '#fff', 'center', 0, w - 24);
  });
  if (paste) drawPaste(h);
}
export function classDigit(k: string, h: Home) { if (blocked()) return; if (k === 'Backspace') typed = typed.slice(0, -1); else if (/^\d$/.test(k)) push(k, h); }
function push(d: string, h: Home) { if (typed.length >= 8) return; typed += d; sfx.ding(typed.length * 3); if (typed.length === 8) joinClass(h, typed); }
export function joinClass(h: Home, code: string, key?: string, next?: () => void, bad?: () => void) { void ask(h, '우리 반 찾는 중', () => klass.join(code, key), () => { typed = ''; if (key) h.go('teacher'); else if (next) next(); else h.go(klass.ask ? 'who' : 'best'); }, () => { typed = ''; if (bad) bad(); else if (h.mode !== 'code') h.go('title'); }); }
export function drawCode(h: Home) {
  const { W, H, l, t, b } = view, land = W > H; roomSky(); round('back', l + 10, t + 10, () => h.go('class'));
  const cx = land ? W * .28 : W / 2, all = land ? W * .46 : W - 36, s = min(all / 8.9, 62), y = land ? H * .34 : t + 116; text('반 번호는?', cx, y - 44, 36, '#fff', 'center', 10);
  for (let i = 0; i < 8; i++) { const x = cx + (i - 4) * s * 1.07 + (i > 3 ? s * .16 : -s * .16), on = i === typed.length; box(x, y, s * .98, s * 1.3, 12, on ? '#fff0b8' : '#fff', 4); if (typed[i]) text(typed[i], x + s * .49, y + s * .68, s * .86, INK, 'center'); }
  if (land) athlete(look(save.look), cx, H - b - 14, H * .3, 'stand', 0, 'joy');
  const kx = land ? W * .56 : 18, kw = land ? W * .4 : W - 36, ky = land ? t + 18 : y + s * 1.3 + 30, kh = H - b - 16 - ky, gap = 9, w = (kw - gap * 2) / 3, hh = (kh - gap * 3) / 4;
  ['1', '2', '3', '4', '5', '6', '7', '8', '9', '←', '0', '가자!'].forEach((k, i) => { const x = kx + (i % 3) * (w + gap), yy = ky + (i / 3 | 0) * (hh + gap), px = min(hh * .55, 44); if (k === '가자!') button(k, x, yy, w, hh, () => joinClass(h, typed), { px: min(px, 28), big: true, off: typed.length < 8, fill: CORAL.fill, col: '#fff' }); else button(k, x, yy, w, hh, () => { if (k === '←') { typed = typed.slice(0, -1); sfx.tick(true); } else push(k, h); }, { px, fill: k === '←' ? '#d5e6fb' : '#fff' }); });
}

/* ----- 명단을 칸으로 나눠 그린다. 많으면 쪽을 넘긴다 ----- */
let page = 0;
function grid<T>(list: T[], x: number, y: number, w: number, h: number, ratio: number, most: number, small: number, draw: (it: T, x: number, y: number, w: number, h: number) => void) {
  const fit = (n: number): [number, number, number] => { let best: [number, number, number] = [1, 0, 0]; for (let c = 1; c <= 14; c++) { const r = ceil(n / c), cw = min(w / c, h / r / ratio, most); if (cw > best[1]) best = [c, cw, r]; } return best; };
  let n = max(list.length, 1); while (n > 6 && fit(n)[1] < small) n--; const pages = ceil(list.length / n) || 1; page = clamp(page, 0, pages - 1); const now = list.slice(page * n, page * n + n), [c, cw, r] = fit(pages > 1 ? n : max(now.length, 4)), ch = cw * ratio, ox = x + (w - c * cw) / 2, oy = y + (h - r * ch) / 2; now.forEach((it, i) => draw(it, ox + (i % c) * cw + 4, oy + floor(i / c) * ch + 4, cw - 8, ch - 8)); return pages;
}
function pager(pages: number, x: number, y: number) { if (pages > 1) button(`${page + 1} / ${pages} 다음`, x, y, 124, 44, () => { page = (page + 1) % pages; sfx.tick(true); }, { px: 18, fill: '#fff' }); }

/* ----- 나는 누구? ----- */
export function drawWho(h: Home) {
  const { W, H, l, r, t, b } = view, land = W > H, kids = klass.board.kids; roomSky(); round('back', l + 10, t + 10, () => h.go('title')); text('나는 누구?', W / 2, t + 36, land ? clamp(H * .09, 30, 42) : 32, '#fff', 'center', 9, W - 150);
  const y0 = t + 72, foot = 74, pages = grid<Kid>(kids, l + 12, y0, W - l - r - 24, H - b - foot - y0 - 4, 1.18, 128, 66, (k, x, y, w, hh) => {
    const d = tap(x, y, w, hh, () => { sfx.ready(); if (klass.pick(k)) h.dressUp(); else h.go(h.then()); }) ? 3 : 0; box(x, y + d, w, hh, 18, '#fff', d ? 1 : 4); const f = clamp(w * .17, 11, 19); g.save(); path(x + 4, y + d + 4, w - 8, hh - f * 1.7 - 4, 15); g.fillStyle = '#d8efff'; g.fill(); g.clip(); athlete(face(k), x + w * .5, y + d + hh * 1.12, hh * 1.05, 'stand', 0, 'joy'); g.restore(); text(nameOf(k), x + w / 2, y + d + hh - f * .85, f, INK, 'center', 0, w - 8);
  });
  if (!kids.length) text(klass.known ? '아직 아무도 없어요. 첫 번째 선수가 되어 봐요!' : '우리 반 명단을 가져오는 중이에요', W / 2, (y0 + H - b - foot) / 2, 24, '#fff', 'center', 7, W - 40);
  const y = H - b - foot + 4, gw = min(170, W * .3), pw = pages > 1 ? 134 : 0, nw = min(420, W - gw - 40 - pw), x = (W - gw - 12 - nw - pw) / 2; button('손님으로 하기', x, y + 3, gw, 56, () => { klass.asGuest(); h.go(h.then()); }, { px: 19, sub: '기록이 안 남아요', fill: '#fff' });
  pill('처음 왔어요!', x + gw + 12, y, nw, 62, () => { if (!klass.live) { trouble = klass.trouble ?? 'offline'; void klass.open().catch(() => {}); return; } klass.blank(); h.go('locker'); }, { ...CORAL, main: true, t: h.clock, px: 27 }); pager(pages, x + gw + nw + 22, y + 9);
}
/** 별명과 모습을 다 만들었다 */
export function enroll(h: Home, next: () => void) { void ask(h, '우리 반에 들어가는 중', () => klass.enroll(), next); }

/* ----- 베스트 플레이어 ----- */
let chosen: string | null = null;
export function drawBest(h: Home) {
  const { W, H, l, r, t, b } = view, land = W > H, ck = h.clock, B = klass.board, by = new Map(B.kids.map(k => [k.id, k])), me = klass.kid, S = stars(B), sport = chosen ? h.sports.find(s => s.id === chosen) : undefined; roomSky(); round('back', l + 10, t + 10, () => { chosen = null; h.go('title'); });
  const mine = (id: string) => me?.id === id, called = (id: string) => mine(id) ? me!.name : nameOf(by.get(id)), top = t + (land ? 70 : 76), lw = land ? (W - l - r) * .43 : W - 28, lx = land ? l + 14 : 14, lh = land ? H - top - b - 14 : H * .4;
  text('우리 반 베스트 플레이어', W / 2, t + 36, land ? clamp(H * .085, 28, 40) : 28, '#fff', 'center', 9, W - (land ? 280 : 130));
  if (klass.teacher) button('학생 관리', W - r - 124, t + 12, 112, 44, () => h.go('teacher'), { px: 19, fill: '#fff' });
  // 시상대: 모든 종목을 합친 메달 순위, 또는 고른 종목의 순위
  box(lx, top, lw, lh, 28, '#fff', 6); path(lx + 8, top + 8, lw - 16, lh - 60, 22); const sky = g.createLinearGradient(0, top, 0, top + lh); sky.addColorStop(0, sport?.colors[0] ?? '#ffeb9c'); sky.addColorStop(1, sport?.colors[1] ?? '#ffbf3b'); g.fillStyle = sky; g.fill();
  const rows = sport ? ranks(B, sport.id).map(x => ({ id: x.id, word: RULES[sport.id].text(x.v), medals: null as null | [number, number, number] })) : S.map(x => ({ id: x.id, word: '', medals: x.medals })), cx = lx + lw / 2, floorY = top + lh - 62, u = min((lh - 166) / 2.4, lw / 3.5), f = clamp(u * .2, 14, 20);
  text(sport ? sport.name : '메달을 가장 많이 모은 선수', cx, top + 30, clamp(lw * .055, 17, 24), INK, 'center', 0, lw - 40);
  if (!rows.length) { athlete(look(save.look), cx, floorY - 12, min(lh * .42, 170), 'cheer', ck * 4, 'joy', false, sport?.kit); text('첫 주인공을 기다려요!', cx, top + 62, 21, INK, 'center', 0, lw - 40); }
  else ([[1, -1, .5, '#e4ebf7'], [2, 1, .32, '#ffb887'], [0, 0, .8, TRACK]] as [number, number, number, string][]).forEach(([n, k, hh, col]) => {
    const x = cx + k * u * 1.13, y = floorY - 6 - hh * u; drum(x, floorY - 6, u * .54, hh * u, col); text(String(n + 1), x, y + hh * u * .5 + u * .07, u * (hh < .4 ? .22 : .3), n === 1 ? SOFT : '#fff', 'center'); const o = rows[n], kid = o && by.get(o.id); if (!kid) return;
    athlete(face(kid), x, y, u * (n ? 1.12 : 1.3), 'cheer', ck * 4 + n, 'joy', false, sport?.kit); if (n === 0 && !sport) trophy(x + u * .52, y - u * .75, u * .42);
    const name = called(o.id), w = min(u * 1.1, width(name, f) + f * 1.2), ny = y - u * (n ? 1.12 : 1.3) * 1.2 * [.93, 1, 1.08][readLook(kid.look).tall] - f * 2; box(x - w / 2, ny - f * .8, w, f * 1.6, f, mine(o.id) ? SUN : '#fff', 2); text(name, x, ny + 1, f, INK, 'center', 0, w - f * .6);
    if (o.medals) medals(o.medals, x, ny + f * 1.35, f * .38); else text(o.word, x, ny + f * 1.35, f * .82, INK, 'center', 0, u * 1.12);
  });
  const at = me ? rows.findIndex(o => o.id === me.id) : -1, know = me ? at >= 0 ? `${me.name}, 지금 ${at + 1}등!${sport ? ' ' + rows[at].word : ''}` : sport ? '이 종목에 도전해 볼까?' : '한 종목만 3등 안에 들어도 메달!' : `모두 ${B.kids.length}명이 함께해요`; text(know, cx, top + lh - 26, 21, me && at >= 0 ? '#ff5a4c' : SOFT, 'center', 0, lw - 30);
  // 종목마다 기록 주인공
  const gx = land ? lx + lw + 12 : 14, gy = land ? top : top + lh + 16, gw = W - r - 14 - gx, gh = H - b - 14 - gy, gap = 9, cw = (gw - gap) / 2, lines = ceil(h.sports.length / 2), ch = (gh - gap * (lines - 1)) / lines;
  h.sports.forEach((s, i) => {
    const x = gx + (i % 2) * (cw + gap), y = gy + floor(i / 2) * (ch + gap), on = chosen === s.id, first = ranks(B, s.id)[0], kid = first && by.get(first.id), d = tap(x, y, cw, ch, () => { chosen = on ? null : s.id; sfx.tick(!on); }) ? 3 : 0; if (on) box(x - 4, y - 4 + d, cw + 8, ch + 8, 24, TRACK); box(x, y + d, cw, ch, 20, '#fff', on ? 0 : 4);
    const aw = min(ch - 12, cw * .32); path(x + 6, y + d + 6, aw, ch - 12, 15); const q = g.createLinearGradient(0, y, 0, y + ch); q.addColorStop(0, s.colors[0]); q.addColorStop(1, s.colors[1]); g.fillStyle = q; g.fill(); if (kid) { g.save(); g.clip(); athlete(face(kid), x + 6 + aw * .48, y + d + ch * 1.22, ch * 1.2, 'stand', 0, 'joy', false, s.kit === 'swim' || s.kit === 'fence' || s.kit === 'tkd' ? 'track' : s.kit); g.restore(); } else text('?', x + 6 + aw / 2, y + d + ch / 2 + 1, min(34, ch * .5), '#fff', 'center');
    const tx = x + aw + 16, tw = cw - aw - 24, p = clamp(ch * .22, 13, 20); text(s.name, tx, y + d + ch * .23, p * .82, SOFT, 'left', 0, tw); text(kid ? called(first.id) : '비어 있어요', tx, y + d + ch * .51, p * (kid ? 1.12 : .95), kid ? INK : SOFT, 'left', 0, tw); if (first) text(RULES[s.id].text(first.v), tx, y + d + ch * .79, p * .95, '#ff5a4c', 'left', 0, tw);
  });
  if (!klass.live) { const w = 250; box(W / 2 - w / 2, H - b - 40, w, 32, 16, INK, 3); text(klass.trouble ? '지난번에 본 기록이에요' : '새 기록을 가져오는 중', W / 2, H - b - 23, 16, '#fff', 'center'); }
}

/* ----- 선생님: 학생 관리 ----- */
type Sheet = { kind: 'kid'; id: string } | { kind: 'add' | 'key' | 'more' } | null;
let sheet: Sheet = null, sure = ''; // sure: 한 번 더 눌러야 지워지는 버튼
const shut = () => { sheet = null; sure = ''; };
export function drawTeacher(h: Home) {
  const { W, H, l, r, t, b } = view, land = W > H, B = klass.board, wait = B.kids.filter(k => !k.ok); roomSky(); round('back', l + 10, t + 10, () => { shut(); h.go('best'); }); text('학생 관리', land ? W / 2 : l + 66, t + 34, 32, '#fff', land ? 'center' : 'left', 9);
  button('더 보기', W - r - 114, t + 12, 102, 44, () => { sheet = { kind: 'more' }; sure = ''; }, { px: 19, fill: '#fff' });
  const pw = land ? W * .31 : W - 28, px = land ? l + 14 : 14, py = t + 68, ph = land ? H - py - b - 14 : 146, q = land ? min(pw - 30, ph - 126) : 114, mx = land ? px + pw / 2 : px + (pw - q - 16) / 2; box(px, py, pw, ph, 24, '#fff', 5);
  text('우리 반 번호', mx, py + 24, 18, '#6b7ba6', 'center'); text(nice(klass.code), mx, py + 62, land ? min(42, pw * .17) : 38, '#ff5a4c', 'center', 0, (land ? pw : pw - q - 20) - 16); g.imageSmoothingEnabled = false; g.drawImage(qr(classUrl()), land ? mx - q / 2 : px + pw - q - 16, land ? py + 88 : py + 16, q, q); g.imageSmoothingEnabled = true; text('패드마다 한 번만 찍으면 돼요', mx, py + ph - (land ? 17 : 34), 15, INK, 'center', 0, (land ? pw : pw - q - 20) - 14);
  const gx = land ? px + pw + 12 : 14, gw = W - r - 14 - gx, gy = land ? py : py + ph + 12, foot = 66, gh = H - b - 14 - foot - gy, pages = grid<Kid>(B.kids, gx, gy, gw, gh, .46, 190, 104, (k, x, y, w, hh) => {
    const d = tap(x, y, w, hh, () => { sheet = { kind: 'kid', id: k.id }; line.value = k.name; line.maxLength = 6; line.readOnly = false; sure = ''; sfx.tick(true); }) ? 2 : 0; box(x, y + d, w, hh, 16, k.ok ? '#fff' : '#fff0b8', 3); g.save(); path(x + 4, y + d + 4, hh * .9, hh - 8, 12); g.fillStyle = '#d8efff'; g.fill(); g.clip(); athlete(face(k), x + hh * .48, y + d + hh * 1.7, hh * 1.7, 'stand', 0, 'joy'); g.restore();
    const f = clamp(hh * .34, 13, 21); text(k.name, x + hh + 6, y + d + hh * (k.ok ? .5 : .36), f, INK, 'left', 0, w - hh - 12); if (!k.ok) text('확인해 주세요', x + hh + 6, y + d + hh * .74, f * .7, '#e07b12', 'left', 0, w - hh - 12);
  });
  if (!B.kids.length) { text('아직 학생이 없어요', gx + gw / 2, gy + gh / 2 - 20, 26, '#fff', 'center', 7, gw); text('별명을 넣거나, 아이들이 직접 만들게 해 주세요', gx + gw / 2, gy + gh / 2 + 16, 19, '#fff', 'center', 5, gw); }
  const y = H - b - 14 - 56, n = wait.length, pg = pages > 1 ? 134 : 0, bw = (gw - 10 - pg) / 2; pill('별명 넣기', gx, y - 2, bw, 58, () => { sheet = { kind: 'add' }; sheetOf.value = ''; }, { ...CORAL, px: 24 }); button(n ? `새 별명 ${n}개 모두 확인` : '모두 확인했어요', gx + bw + 10, y, bw, 54, () => void ask(h, '확인하는 중', () => klass.approveAll(), () => say(h, '이제 순위에 별명이 보여요')), { px: 20, off: !n, fill: SUN }); pager(pages, gx + bw * 2 + 20, y + 5);
  if (sheet) drawSheet(h);
}
function drawSheet(h: Home) {
  const { W, H } = view, s = sheet!; g.fillStyle = 'rgba(38,70,120,.55)'; g.fillRect(0, 0, W, H); tap(0, 0, W, H, () => {}); const show = !blocked();
  const card = (w: number, hh: number, title: string) => { w = min(w, W - 24); hh = min(hh, H - 16); const x = (W - w) / 2, y = (H - hh) / 2; box(x, y, w, hh, 28, '#fff', 6); text(title, x + 22, y + 34, 25, INK, 'left', 0, w - 100); button('닫기', x + w - 86, y + 12, 72, 42, shut, { px: 18 }); return { x: x + 20, y: y + 66, w: w - 40, h: hh - 84 }; };
  const twice = (id: string, label: string, x: number, y: number, w: number, hh: number, go: () => void) => { const on = sure === id; button(on ? '정말 지울까요?' : label, x, y, w, hh, () => { if (on) { sure = ''; go(); } else { sure = id; sfx.tick(false); } }, { px: 17, fill: on ? TRACK : '#ffe3de', col: on ? '#fff' : '#d13a2c' }); };
  if (s.kind === 'kid') {
    const k = klass.board.kids.find(x => x.id === s.id); if (!k) { shut(); return; } const list = h.sports.map(p => ({ p, x: klass.board.best[p.id]?.find(o => o.id === k.id) })).filter(o => o.x), a = card(620, 400, k.ok ? '학생' : '새 별명을 확인해 주세요'), lw = min(190, a.w * .36);
    athlete(face(k), a.x + lw / 2, a.y + min(150, a.h * .5), min(140, a.h * .46), 'stand', 0, 'joy'); const ly = a.y + min(150, a.h * .5) + 16; if (show) lay(line, a.x, ly, lw, 44);
    const name = Array.from(line.value.trim()).join('').slice(0, 6), taken = klass.board.kids.some(x => x.id !== k.id && x.name === name); button(k.ok ? '별명 고치기' : '이 별명 확인', a.x, ly + 52, lw, 48, () => void ask(h, '저장하는 중', () => klass.rename(k.id, name), () => { shut(); say(h, '저장했어요'); }), { px: 19, fill: SUN, off: !name || (k.ok && name === k.name), big: true, sub: taken ? '같은 별명이 있어요' : undefined }); twice('kid', '명단에서 빼기', a.x, ly + 106, lw, 40, () => void ask(h, '빼는 중', () => klass.remove(k.id), () => { shut(); say(h, '명단에서 뺐어요'); }));
    const rx = a.x + lw + 18, rw = a.w - lw - 18, rh = min(40, a.h / max(8, list.length)); if (!list.length) text('아직 기록이 없어요', rx + rw / 2, a.y + a.h / 2, 20, SOFT, 'center', 0, rw);
    list.forEach(({ p, x }, i) => { const y = a.y + i * rh, m = y + rh / 2; if (i % 2 === 0) box(rx, y, rw, rh, 10, '#f1f7fe'); text(p.name, rx + 10, m, 17, INK, 'left', 0, rw * .34); text(RULES[p.id].text(x!.v), rx + rw * .7, m, 17, '#ff5a4c', 'right', 0, rw * .34); twice(p.id, '지우기', rx + rw * .73, y + 3, rw * .27 - 4, rh - 6, () => void ask(h, '지우는 중', () => klass.wipe(p.id, k.id), () => say(h, '기록을 지웠어요'))); });
  } else if (s.kind === 'add') {
    const a = card(520, 400, '별명 여러 개 넣기'), n = readNames(sheetOf.value, klass.board), free = 99 - klass.board.kids.length; if (show) lay(sheetOf, a.x, a.y, a.w, a.h - 94); text('실명이나 번호 대신 별명으로 적어 주세요. 여섯 글자까지 들어가요.', a.x + a.w / 2, a.y + a.h - 76, 16, SOFT, 'center', 0, a.w);
    button(n.length > free ? `${free}명까지 더 넣을 수 있어요` : n.length ? `${n.length}명 넣기` : '별명을 적어 주세요', a.x, a.y + a.h - 58, a.w, 56, () => void ask(h, '넣는 중', () => klass.add(n), () => { shut(); say(h, `${n.length}명을 넣었어요`); }), { px: 23, off: !n.length || n.length > free, fill: TRACK, col: '#fff' });
  } else if (s.kind === 'key') {
    const a = card(560, 300, '선생님 링크'); line.maxLength = 400; line.readOnly = true; if (line.value !== keyUrl()) line.value = keyUrl(); text('다른 컴퓨터에서 이 링크를 열면 학생 관리를 할 수 있어요.', a.x, a.y + 8, 18, INK, 'left', 0, a.w); text('아이들에게는 보여 주지 마세요. 잃어버리면 되찾을 수 없어요.', a.x, a.y + 38, 18, '#d13a2c', 'left', 0, a.w); if (show) lay(line, a.x, a.y + 64, a.w, 46);
    button('링크 복사', a.x, a.y + 126, a.w, 58, () => { const ok = () => say(h, '복사했어요. 나만 보는 곳에 붙여 두세요'); line.focus(); line.select(); if (navigator.clipboard) navigator.clipboard.writeText(keyUrl()).then(ok, () => { if (document.execCommand('copy')) ok(); }); else if (document.execCommand('copy')) ok(); }, { px: 23, fill: SUN });
  } else {
    const a = card(480, 316, '더 보기'), hh = min(62, (a.h - 40) / 5), at = (i: number) => a.y + i * (hh + 10); button('선생님 링크 보기', a.x, at(0), a.w, hh, () => { sheet = { kind: 'key' }; }, { px: 20, fill: SUN }); twice('best', '모두의 기록만 지우기', a.x, at(1), a.w, hh, () => void ask(h, '지우는 중', () => klass.wipeAll(), () => { shut(); say(h, '기록을 모두 지웠어요'); }));
    twice('all', '반을 통째로 지우기 (되돌릴 수 없어요)', a.x, at(2), a.w, hh, () => void ask(h, '지우는 중', () => klass.destroy(), () => { shut(); h.go('title'); })); text('학년이 끝나면 반을 지워 주세요.', a.x + a.w / 2, at(3) + 12, 17, SOFT, 'center', 0, a.w); text('게임 주소 끝에 #teacher를 붙이면 이 화면이 바로 열려요.', a.x + a.w / 2, at(3) + 38, 17, SOFT, 'center', 0, a.w);
  }
}
/** 첫 화면 오른쪽 위의 우리 반 버튼. 폭을 돌려준다 */
export function classPill(h: Home, right: number, y: number) {
  const s = klass.on ? stars(klass.board)[0] : undefined, k = s && klass.board.kids.find(x => x.id === s.id), word = k ? (klass.kid?.id === k.id ? klass.kid.name : nameOf(k)) : '우리 반', most = view.W > view.H ? 250 : view.W - 190, lead = k && most > 215 ? '베스트 플레이어 ' : '', w = min(most, width(lead + word, 18) + 60), x = right - w, d = tap(x, y, w, 46, () => { sfx.ready(); chosen = null; door = paste = false; h.go(klass.on ? 'best' : 'class'); }) ? 2 : 0;
  path(x + 2, y + 6, w - 4, 42, 21); g.fillStyle = 'rgba(30,70,130,.17)'; g.fill(); box(x, y + 2 + d, w, 42, 21, '#fff'); trophy(x + 24, y + 37 + d, 28); text(lead, x + 44, y + 24 + d, 18, SOFT, 'left', 0, w - 58); text(word, x + 44 + (lead ? width(lead, 18) : 0), y + 24 + d, 18, k ? '#ff5a4c' : INK, 'left', 0, w - 56 - (lead ? width(lead, 18) : 0));
}
