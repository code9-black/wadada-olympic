/* 우리 반 화면들: 반에 들어가기, 나는 누구?, 베스트 플레이어, 선생님의 학생 관리.
   글자를 넣는 칸 두 개(한 줄, 여러 줄)만 브라우저의 것이고 나머지는 모두 그린다 */
import { clamp } from './rules.ts';
import { INK } from './athlete.ts';
import { look, save, store } from './save.ts';
import { packLook, readLook } from './look.ts';
import { sfx } from './sound.ts';
import { g, view, text, width, box, path, athlete, button, tap, FONT, SUN, TRACK } from './screen.ts';
import { CORAL, drum, pill, roomSky, round, type Home } from './home.ts';
import { KIDS, TEACHERS } from './page.ts';
import { klass, type Pass } from './class.ts';
import { RULES, lockOf, nameOf, ranks, standing, stars, type Kid } from './class-rules.ts';
import { drawForm, openForm } from './join.ts';
import { clearPin, drawPin, missed } from './pin.ts';
import type { Trouble } from './net.ts';

const { min, max, ceil, floor } = Math, SOFT = '#7d90b8', MEDAL = ['#ffc331', '#c3cee2', '#e59a63'];
export const face = (k: Kid) => look(readLook(k.look));
export const nice = (code: string) => code.slice(0, 4) + ' ' + code.slice(4);
export const classUrl = () => KIDS + '#class=' + klass.code;
export const keyUrl = () => TEACHERS + `#teacher=${klass.code}-${klass.key}`;

/* ----- 글자 넣는 칸 ----- */
export const line = document.createElement('input'), sheetOf = document.createElement('textarea'), secret = document.createElement('input');
/** 칸에서 엔터를 눌렀을 때 할 일 */ export const onEnter = { go: null as (() => void) | null };
let used = new Set<HTMLElement>();
export function fields() {
  for (const e of [line, secret, sheetOf]) { Object.assign(e.style, { position: 'absolute', boxSizing: 'border-box', border: '0', outline: 'none', borderRadius: '18px', padding: '8px 16px', background: '#eaf3fd', color: INK, font: '21px ' + FONT, userSelect: 'text', webkitUserSelect: 'text', touchAction: 'manipulation', resize: 'none', transformOrigin: '0 0' }); e.hidden = true; e.autocomplete = 'off'; document.body.append(e); }
  for (const e of [line, secret]) e.addEventListener('keydown', ev => { if (ev.key !== 'Enter' || ev.isComposing || !onEnter.go) return; ev.preventDefault(); if (e === line && !secret.hidden && !secret.value) secret.focus(); else onEnter.go(); });
  secret.type = 'password'; secret.maxLength = 40; secret.setAttribute('aria-label', '비밀번호'); secret.style.textAlign = 'center';
  line.style.textAlign = 'center'; line.setAttribute('aria-label', '이름'); sheetOf.setAttribute('aria-label', '별명 여러 개'); sheetOf.placeholder = '별명을 한 줄에 하나씩 적거나\n표에서 복사해 붙여 넣으세요';
}
export function lay(e: HTMLElement, x: number, y: number, w: number, h: number) { used.add(e); if (e.hidden) e.hidden = false; Object.assign(e.style, { left: x * view.Z + 'px', top: y * view.Z + 'px', width: w + 'px', height: h + 'px', transform: `scale(${view.Z})` }); }
/** 한 장면을 다 그린 뒤 쓰지 않은 칸을 숨긴다 */
export function sweep() { for (const e of [line, secret, sheetOf]) if (!used.has(e) && !e.hidden) { e.blur(); e.hidden = true; } used = new Set(); }
export const typing = () => document.activeElement instanceof HTMLInputElement || document.activeElement instanceof HTMLTextAreaElement;

/* ----- 기다리는 동안과 안 될 때 ----- */
const WHY: Record<Trouble, [string, string]> = {
  offline: ['인터넷이 끊겼어요', '와이파이를 확인해 주세요'], blocked: ['여기 인터넷이 게임 서버를 막았어요', '선생님께 이 화면을 보여 주세요'], closed: ['서버가 받아 주지 않았어요', '반 번호나 선생님 링크를 다시 확인해 주세요'],
  empty: ['그런 반이 없어요', '선생님의 새 번호를 다시 볼까요?'], ended: ['끝난 초대예요', '새 초대 번호를 받아 주세요'], full: ['자리가 꽉 찼어요', '선생님께 말씀드려 주세요']
};
let busy = '', trouble: Trouble | null = null, toast = '', toastAt = -9, typed = '';
export const isBusy = () => busy !== '';
/** 마지막으로 안 된 까닭. 알림을 띄우지 않고 직접 다룰 때 가져가며 지운다 */
export const failed = () => { const t = trouble; trouble = null; return t; };
export const say = (h: Home, s: string) => { toast = s; toastAt = h.clock; };
/** 서버에 시키는 일은 모두 여기로. 끝나면 done을 부른다 */
export async function ask(h: Home, word: string, job: () => Promise<unknown>, done?: () => void, bad?: () => void) {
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
export function medals(m: [number, number, number], x: number, y: number, r: number) { // 가운데 정렬
  const list = m.map((n, i) => [n, i]).filter(([n]) => n), step = r * 3.7; list.forEach(([n, i], k) => { const a = x + (k - (list.length - 1) / 2) * step - r * .8; g.beginPath(); g.arc(a, y, r, 0, 7); g.fillStyle = MEDAL[i]; g.fill(); text(String(n), a + r * 1.35, y + 1, r * 1.9, INK); });
}

/* ----- 반이 없는 기기: 반 번호를 넣어야 게임이 열린다 ----- */
export function classDigit(k: string, h: Home) { if (blocked()) return; if (k === 'Backspace') typed = typed.slice(0, -1); else if (/^\d$/.test(k)) push(k, h); }
function push(d: string, h: Home) { if (typed.length >= 8) return; typed += d; sfx.ding(typed.length * 3); if (typed.length === 8) joinClass(h, typed); }
export function joinClass(h: Home, code: string, key?: string, next?: () => void, bad?: () => void) { void ask(h, '우리 반 찾는 중', () => klass.join(code, key), () => { typed = ''; if (key) h.go('teacher'); else if (next) next(); else h.go(klass.ask ? 'who' : 'best'); }, () => { typed = ''; if (bad) bad(); else if (h.mode !== 'code') h.go(klass.on ? 'title' : 'code'); }); }
export function drawCode(h: Home) {
  const { W, H, l, t, b } = view, land = W > H; roomSky(); if (klass.on) round('back', l + 10, t + 10, () => h.go('title'));
  const cx = land ? W * .28 : W / 2, all = land ? W * .46 : W - 36, s = min(all / 8.9, 62), y = land ? H * .34 : t + 116; text('반 번호는?', cx, y - (land ? 62 : 60), 36, '#fff', 'center', 10); text('선생님의 QR을 찍거나 번호를 눌러요', cx, y - 25, 19, '#fff', 'center', 5, all);
  for (let i = 0; i < 8; i++) { const x = cx + (i - 4) * s * 1.07 + (i > 3 ? s * .16 : -s * .16), on = i === typed.length; box(x, y, s * .98, s * 1.3, 12, on ? '#fff0b8' : '#fff', 4); if (typed[i]) text(typed[i], x + s * .49, y + s * .68, s * .86, INK, 'center'); }
  if (land) athlete(look(save.look), cx, H - b - 14, H * .3, 'stand', 0, 'joy');
  const kx = land ? W * .56 : 18, kw = land ? W * .4 : W - 36, ky = land ? t + 18 : y + s * 1.3 + 30, kh = H - b - 16 - ky, gap = 9, w = (kw - gap * 2) / 3, hh = (kh - gap * 3) / 4;
  ['1', '2', '3', '4', '5', '6', '7', '8', '9', '←', '0', '가자!'].forEach((k, i) => { const x = kx + (i % 3) * (w + gap), yy = ky + (i / 3 | 0) * (hh + gap), px = min(hh * .55, 44); if (k === '가자!') button(k, x, yy, w, hh, () => joinClass(h, typed), { px: min(px, 28), big: true, off: typed.length < 8, fill: CORAL.fill, col: '#fff' }); else button(k, x, yy, w, hh, () => { if (k === '←') { typed = typed.slice(0, -1); sfx.tick(true); } else push(k, h); }, { px, fill: k === '←' ? '#d5e6fb' : '#fff' }); });
}

/* ----- 명단을 칸으로 나눠 그린다. 많으면 쪽을 넘긴다 ----- */
let page = 0;
export function grid<T>(list: T[], x: number, y: number, w: number, h: number, ratio: number, most: number, small: number, draw: (it: T, x: number, y: number, w: number, h: number) => void, high = false) {
  const fit = (n: number): [number, number, number] => { let best: [number, number, number] = [1, 0, 0]; for (let c = 1; c <= 14; c++) { const r = ceil(n / c), cw = min(w / c, h / r / ratio, most); if (cw > best[1]) best = [c, cw, r]; } return best; };
  let n = max(list.length, 1); while (n > 6 && fit(n)[1] < small) n--; const pages = ceil(list.length / n) || 1; page = clamp(page, 0, pages - 1); const now = list.slice(page * n, page * n + n), [c, cw, r] = fit(pages > 1 ? n : max(now.length, 4)), ch = cw * ratio, ox = x + (w - c * cw) / 2, oy = high ? y : y + (h - r * ch) / 2; now.forEach((it, i) => draw(it, ox + (i % c) * cw + 4, oy + floor(i / c) * ch + 4, cw - 8, ch - 8)); return pages;
}
export function pager(pages: number, x: number, y: number) { if (pages > 1) button(`${page + 1} / ${pages} 다음`, x, y, 124, 44, () => { page = (page + 1) % pages; sfx.tick(true); }, { px: 18, fill: '#fff' }); }

/* ----- 나는 누구? ----- */
let cand: Kid | null = null, asking = '', changing = false; // cand: 고른 이름, asking: 누구의 칸을 채우는 중인지, changing: 비밀번호를 바꾸는 중
export const startChange = (h: Home) => { klass.dress(); clearPin(); changing = true; h.go('who'); };
const offline = () => { if (klass.live) return false; clearPin(); trouble = klass.trouble ?? 'offline'; void klass.open().catch(() => {}); return true; };
function enter(h: Home, k: Kid, pass: Pass) { cand = null; asking = ''; sfx.ready(); klass.pick(k, pass); if (pass.plain) say(h, '비밀번호가 0000이에요. 꾸미기에서 바꿔요'); if (klass.stand === 'in') h.start(); }
/* 이름을 골랐다. 처음이면 학년, 반, 번호를 넣고, 들어온 적이 있으면 비밀번호를 맞혀야 그 아이가 된다 */
function secret(h: Home, k: Kid) {
  const out = () => { asking = ''; if (cand) cand = null; else klass.letGo(); };
  if (lockOf(klass.board, k)) { drawPin(h, 'enter', k.name, k.look, out, pin => { if (offline()) return; let pass: Pass | null = null; void ask(h, '확인하는 중', async () => { pass = await klass.unlock(k, pin); }, () => { clearPin(); if (pass) enter(h, k, pass); else { sfx.bad(); missed(h); } }, clearPin); }); return; }
  if (asking !== k.id + k.at) { asking = k.id + k.at; openForm(k.name); } drawForm(h, k.name, out, null, (_, s) => { if (offline()) return; let pass: Pass; const l = packLook(save.look); void ask(h, '우리 반에 들어가는 중', async () => { pass = await klass.seal(k, s); }, () => { enter(h, { ...k, look: l }, pass); klass.dress(); }); });
}
let waited = false; // 허락을 기다리다가 허락되면 바로 들어간다
function drawWait(h: Home, stand: 'wait' | 'bar') {
  const { W, H, l, t, b } = view, k = klass.kid!, land = W > H, f = min(H * .4, 210), cx = land ? W * .28 : W / 2, foot = land ? H * .8 : t + 110 + f; waited = true; roomSky(); round('back', l + 10, t + 10, () => h.go('title')); drum(cx, foot + f * .12, f * .42, f * .16, SUN); athlete(face(k), cx, foot, f, 'stand', 0, stand === 'wait' ? 'joy' : 'go');
  const x = land ? W * .5 : 18, w = land ? W * .46 : W - 36, y = land ? max(t + 66, H / 2 - 140) : foot + f * .12 + 24, hh = min(280, H - b - 14 - y); box(x, y, w, hh, 28, '#fff', 6);
  text(stand === 'wait' ? '선생님을 기다려요' : '지금은 들어올 수 없어요', x + w / 2, y + hh * .16, 28, INK, 'center', 0, w - 36); text(stand === 'wait' ? `${k.name}, 선생님이 허락하면 바로 시작해요` + '.'.repeat(1 + (h.clock * 2 | 0) % 3) : `${nameOf(k)}, 선생님께 이야기해 주세요`, x + w / 2, y + hh * .33, 19, '#6b7ba6', 'center', 0, w - 30);
  const bh = min(62, hh * .24), can = klass.mayGuest; if (can) button('손님으로 먼저 하기', x + 18, y + hh * .47, w - 36, bh, () => { waited = false; klass.asGuest(); h.start(); }, { px: 22, big: true, fill: SUN, sub: '기록은 안 남아요' }); button('다른 이름 고르기', x + 18, y + hh * (can ? .47 : .58) + (can ? bh + 10 : 0), w - 36, min(52, bh), () => { waited = false; klass.letGo(); }, { px: 19 });
}
export function drawWho(h: Home) {
  if (changing && klass.kid && !klass.need) { const k = klass.kid; drawPin(h, 'new', k.name, k.look, () => { changing = false; h.go('locker'); }, pin => { if (!offline()) void ask(h, '바꾸는 중', () => klass.changePin(pin), () => { changing = false; clearPin(); sfx.ready(); say(h, '바꿨어요. 새 비밀번호를 꼭 기억해요'); h.go('title'); }, clearPin); }); return; } if (!isBusy()) changing = false;
  // 처음 온 아이: 한 화면에서 넣고 바로 시작한다
  if (klass.making && klass.on) {
    if (asking !== 'new') { asking = 'new'; openForm(); }
    drawForm(h, '', null, klass.board.kids.length ? () => { asking = ''; klass.letGo(); } : null, (name, s) => {
      if (offline()) return; if (klass.taken(name)) { sfx.bad(); say(h, '이미 있는 이름이에요. 조금 다르게 적어 볼까요?'); return; } save.nick = name; store();
      void ask(h, '우리 반에 들어가는 중', () => klass.enroll(s), () => { asking = ''; if (klass.stand === 'in') { say(h, `${name}, 반가워요!`); h.start(); } });
    }); return;
  }
  if (cand) { const k = klass.board.kids.find(x => x.id === cand!.id && x.at === cand!.at); if (k && standing(klass.board, k) !== 'bar') { secret(h, k); return; } cand = null; }
  if (klass.chosen && klass.kid && klass.stand !== 'in') { drawWait(h, klass.stand as 'wait' | 'bar'); return; }
  if (klass.kid && klass.need) { waited = false; secret(h, klass.kid); return; }
  if (waited && !blocked()) { waited = false; if (klass.kid) { sfx.ready(); say(h, '선생님이 허락했어요. 가자!'); h.start(); return; } klass.letGo(); say(h, '선생님께 이야기하고 다시 들어와요'); }
  const { W, H, l, r, t, b } = view, land = W > H, kids = klass.board.kids; roomSky(); round('back', l + 10, t + 10, () => h.go('title')); text(klass.board.name ? klass.board.name + ', 나는 누구?' : '나는 누구?', W / 2, t + 36, land ? clamp(H * .09, 30, 42) : 32, '#fff', 'center', 9, W - 150);
  const y0 = t + 72, foot = 74, pages = grid<Kid>(kids, l + 12, y0, W - l - r - 24, H - b - foot - y0 - 4, 1.18, 128, 66, (k, x, y, w, hh) => {
    const st = standing(klass.board, k), d = tap(x, y, w, hh, () => { if (st === 'bar') { sfx.bad(); say(h, '선생님께 이야기해 주세요'); return; } if (!klass.live) { trouble = klass.trouble ?? 'offline'; void klass.open().catch(() => {}); return; } sfx.ready(); clearPin(); cand = k; }) ? 3 : 0; if (st === 'bar') g.globalAlpha = .45; box(x, y + d, w, hh, 18, st === 'wait' ? '#fff0b8' : '#fff', d ? 1 : 4); const f = clamp(w * .17, 11, 19); g.save(); path(x + 4, y + d + 4, w - 8, hh - f * 1.7 - 4, 15); g.fillStyle = '#d8efff'; g.fill(); g.clip(); athlete(face(k), x + w * .5, y + d + hh * 1.12, hh * 1.05, 'stand', 0, 'joy'); g.restore(); text(nameOf(k), x + w / 2, y + d + hh - f * .85, f, INK, 'center', 0, w - 8); g.globalAlpha = 1;
  });
  if (!kids.length) text(klass.known ? '아직 아무도 없어요. 첫 번째 선수가 되어 봐요!' : '우리 반 명단을 가져오는 중이에요', W / 2, (y0 + H - b - foot) / 2, 24, '#fff', 'center', 7, W - 40);
  const y = H - b - foot + 4, gw = klass.mayGuest ? min(170, W * .3) : -12, pw = pages > 1 ? 134 : 0, nw = min(420, W - gw - 40 - pw), x = (W - gw - 12 - nw - pw) / 2; if (klass.mayGuest) button('손님으로 하기', x, y + 3, gw, 56, () => { klass.asGuest(); h.start(); }, { px: 19, sub: '기록이 안 남아요', fill: '#fff' });
  const shut = klass.board.gate?.m === 'shut' || klass.outed; if (shut) button('새 친구는 받지 않아요', x + gw + 12, y + 3, nw, 56, () => {}, { px: 21, off: true, sub: '선생님께 이야기해 주세요' });
  else pill('처음 왔어요!', x + gw + 12, y, nw, 62, () => { if (!klass.live) { trouble = klass.trouble ?? 'offline'; void klass.open().catch(() => {}); return; } klass.blank(); }, { ...CORAL, main: true, t: h.clock, px: 27 }); pager(pages, x + gw + nw + 22, y + 9);
}

/* ----- 베스트 플레이어 ----- */
let chosen: string | null = null;
export function drawBest(h: Home) {
  const { W, H, l, r, t, b } = view, land = W > H, ck = h.clock, B = klass.board, by = new Map(B.kids.map(k => [k.id, k])), me = klass.kid, S = stars(B), sport = chosen ? h.sports.find(s => s.id === chosen) : undefined; roomSky(); round('back', l + 10, t + 10, () => { chosen = null; h.go('title'); });
  const mine = (id: string) => me?.id === id, called = (id: string) => mine(id) ? me!.name : nameOf(by.get(id)), top = t + (land ? 70 : 76), lw = land ? (W - l - r) * .43 : W - 28, lx = land ? l + 14 : 14, lh = land ? H - top - b - 14 : H * .4;
  text('우리 반 베스트 플레이어', W / 2, t + 36, land ? clamp(H * .085, 28, 40) : 28, '#fff', 'center', 9, W - (land ? 280 : 130));
  if (klass.teacher) button('우리 반 명단', W - r - 124, t + 12, 112, 44, () => h.go('teacher'), { px: 19, fill: '#fff' });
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

/** 첫 화면 오른쪽 위의 우리 반 버튼. 폭을 돌려준다 */
export function classPill(h: Home, right: number, y: number) {
  const s = klass.on ? stars(klass.board)[0] : undefined, k = s && klass.board.kids.find(x => x.id === s.id), word = k ? (klass.kid?.id === k.id ? klass.kid.name : nameOf(k)) : '우리 반', most = view.W > view.H ? 250 : view.W - 190, lead = k && most > 215 ? '베스트 플레이어 ' : '', w = min(most, width(lead + word, 18) + 60), x = right - w, d = tap(x, y, w, 46, () => { sfx.ready(); chosen = null; h.go('best'); }) ? 2 : 0;
  path(x + 2, y + 6, w - 4, 42, 21); g.fillStyle = 'rgba(30,70,130,.17)'; g.fill(); box(x, y + 2 + d, w, 42, 21, '#fff'); trophy(x + 24, y + 37 + d, 28); text(lead, x + 44, y + 24 + d, 18, SOFT, 'left', 0, w - 58); text(word, x + 44 + (lead ? width(lead, 18) : 0), y + 24 + d, 18, k ? '#ff5a4c' : INK, 'left', 0, w - 56 - (lead ? width(lead, 18) : 0));
}
