/* 친구들과 만나는 화면들: 방 만들기, 번호로 들어가기, 대기실 */
import { RULE, clamp } from './rules.ts';
import { SHIRTS, INK, type Look } from './athlete.ts';
import { save } from './save.ts';
import { sfx } from './sound.ts';
import { g, view, text, width, box, athlete, button, tap, SUN, BLUE } from './screen.ts';
import { arcade, burst, hero, round, shade, type Home } from './home.ts';
import { net, NetError, MOST, type Profile, type Trouble } from './net.ts';
import qrcode from 'qrcode-generator';

const { min, max, ceil } = Math;
/** 출발 신호를 보내고 총소리가 날 때까지(초). 늦게 받는 기기도 '제자리에'부터 볼 수 있는 시간 */
export const LEAD = 6;
const SKINS = ['#f7cfa5', '#f3c092', '#e9b98a'];
export const lookOf = (m: { hair: number; col: number; acc: number }): Look => ({ hair: m.hair % 6, hairC: '#3b2a20', shirt: SHIRTS[m.col % 6], skin: SKINS[0], acc: m.acc % 7 });
export const profile = (): Profile => ({ name: save.nick, ...save.look });
export const start = () => { sfx.ready(); net.start(LEAD); };

let typed = '', busy = '', trouble: Trouble | null = null, retry: () => void = () => {};
/** 주소에 방 번호가 있으면(QR로 들어왔으면) 번호를 채워 둔다 */
export function invited() { const m = location.hash.match(/room=(\d{4})(?!\d)/); if (m) typed = m[1]; return !!m; }
const mark = (code: string) => { try { history.replaceState(null, '', code ? '#room=' + code : location.pathname + location.search); } catch { /* 주소를 못 바꾸는 곳 */ } };
const invite = () => location.href.split('#')[0].replace(/index\.html$/, '') + '#room=' + net.code;

async function enter(h: Home, code: string | null) {
  if (busy) return; retry = () => void enter(h, code); trouble = null; busy = code ? '친구들 찾는 중' : '방 만드는 중';
  try { await net.connect(); if (code) await net.join(code, profile()); else await net.create(profile()); mark(net.code); typed = ''; h.go('lobby'); }
  catch (e) { trouble = e instanceof NetError ? e.kind : 'offline'; sfx.bad(); if (trouble === 'empty' || trouble === 'full') typed = ''; }
  busy = '';
}
export function back(h: Home) { net.leave(); mark(''); typed = ''; trouble = null; h.go('friends'); }

/* ----- 안 될 때: 까닭을 짧게 말하고 할 수 있는 일을 보여 준다 ----- */
const WHY: Record<Trouble, [string, string]> = {
  offline: ['인터넷이 끊겼어요', '와이파이를 확인해 줘!'],
  blocked: ['여기 인터넷이 친구 방을 막았어요', '선생님께 이 화면을 보여 줘!'],
  closed: ['친구 방이 아직 안 열렸어요', '조금만 기다려 줘!'],
  empty: ['그런 방이 없어요', '번호를 다시 볼까?'],
  full: ['방이 꽉 찼어요', '새로 방을 만들어 줘!']
};
function cover(h: Home) {
  if (!busy && !trouble) return;
  const { W, H } = view; g.fillStyle = 'rgba(34,32,58,.72)'; g.fillRect(0, 0, W, H); tap(0, 0, W, H, () => {});
  if (busy) { athlete(lookOf(save.look), W / 2, H * .6, min(170, H * .4), 'run', h.clock * 12, 'go'); text(busy + '.'.repeat(1 + (h.clock * 3 | 0) % 3), W / 2, H * .72, 30, '#fff', 'center'); return; }
  const w = min(480, W - 28), hh = 236, x = W / 2 - w / 2, y = H / 2 - hh / 2, [a, b] = WHY[trouble!], stuck = trouble !== 'empty' && trouble !== 'full';
  box(x, y, w, hh, 28, '#fff', 5); text(a, W / 2, y + 48, 27, INK, 'center', 0, w - 36); text(b, W / 2, y + 86, 20, '#5d5a75', 'center', 0, w - 36);
  const bw = (w - 54) / 2; button(stuck ? '다시 해 보기' : '알겠어!', x + 18, y + hh - 92, stuck ? bw : w - 36, 68, () => { const again = retry; trouble = null; if (stuck) again(); }, { px: 21, big: !stuck, fill: stuck ? '#fff' : SUN });
  if (stuck) button('혼자 달리기!', x + 36 + bw, y + hh - 92, bw, 68, () => { trouble = null; h.go('pick'); }, { px: 23, big: true, fill: '#ff4a26', col: '#fff' });
}

/* ----- 방 만들기, 들어가기 ----- */
export function drawFriends(h: Home) {
  const { W, H, l, t, b } = view, land = W > H, ck = h.clock; burst(W / 2, H * .5, '#d93a2b', '#e8503f', ck);
  round('back', l + 10, t + 10, () => h.go('pick')); text('친구들이랑 와다다!', W / 2, t + 38, land ? clamp(H * .1, 32, 46) : 32, '#fff', 'center', 11, W - 130);
  const pad = land ? W * .05 : 18, y0 = t + 84, gap = land ? W * .035 : 26, w = land ? (W - pad * 2 - gap) / 2 : W - pad * 2, hh = land ? H - y0 - b - 22 : (H - y0 - b - 22 - gap) / 2;
  const cards: [string, string, string, () => void][] = [['방 만들기', '내가 방장!', '#ff9a2e', () => void enter(h, null)], ['번호로 들어가기', '방 번호 네 개를 꾹꾹!', '#2f8fe6', () => { typed = ''; h.go('join'); }]];
  cards.forEach(([name, line, fill, go], i) => {
    const x = land ? pad + i * (w + gap) : pad, y = land ? y0 : y0 + i * (hh + gap), down = tap(x, y, w, hh, () => { sfx.ready(); go(); }, i === 0) ? 5 : 0;
    box(x, y + 9, w, hh, 28, INK); box(x, y + down, w, hh, 28, fill, 5); const k = min(hh * .56, w * .42), fy = y + down + hh * .62, cx = x + w / 2;
    if (i === 0) for (const [d, s, c] of [[-.75, .8, 1], [.75, .8, 3], [0, 1.05, -1]]) { const a = cx + d * k * .72; shade(a, fy, k * s); hero(c < 0 ? lookOf(save.look) : lookOf({ hair: c + 1, col: c, acc: c === 1 ? 2 : 0 }), a, fy, k * s, c < 0 ? 'cheer' : 'stand', ck * 6 + d, 'joy'); }
    else for (let n = 0; n < 4; n++) { const s = min(w * .19, hh * .34), a = cx + (n - 1.5) * s * 1.16 - s / 2, up = max(0, Math.sin(ck * 4 - n * .7)) * 8; box(a, y + down + hh * .2 - up, s, s * 1.2, 14, '#fff', 4); text(String((n * 3 + 2) % 10), a + s / 2, y + down + hh * .2 - up + s * .63, s * .8, INK, 'center'); }
    text(name, cx, y + down + hh * .75, clamp(hh * .15, 26, 42), '#fff', 'center', 10, w - 24); text(line, cx, y + down + hh * .75 + clamp(hh * .15, 26, 42) * .95, 20, '#fff', 'center', 6, w - 24);
  });
  cover(h);
}

export function digit(key: string, h: Home) { if (busy || trouble) return; if (key === 'Backspace') typed = typed.slice(0, -1); else if (/^\d$/.test(key)) push(key, h); }
function push(d: string, h: Home) { if (typed.length >= 4) return; typed += d; sfx.ding(typed.length * 4); if (typed.length === 4) void enter(h, typed); }
export function drawJoin(h: Home) {
  const { W, H, l, t, b } = view, land = W > H; burst(W * (land ? .28 : .5), H * .45, '#1c6fc4', '#2f8fe6', h.clock);
  round('back', l + 10, t + 10, () => back(h));
  const cx = land ? W * .28 : W / 2, s = land ? min(W * .105, 84) : min(W * .17, 78), y = land ? H * .3 : t + 116; text('방 번호는?', cx, y - (land ? 44 : 42), 36, '#fff', 'center', 10);
  for (let i = 0; i < 4; i++) { const x = cx + (i - 1.5) * s * 1.14 - s / 2, on = i === typed.length; box(x, y, s, s * 1.22, 16, on ? '#fff3c4' : '#fff', on ? 6 : 4); if (typed[i]) text(typed[i], x + s / 2, y + s * .64, s * .86, INK, 'center'); }
  if (land) athlete(lookOf(save.look), cx, H - b - 14, H * .3, typed.length === 4 ? 'cheer' : 'stand', h.clock * 7, 'joy');
  const kx = land ? W * .56 : 18, kw = land ? W * .4 : W - 36, ky = land ? t + 18 : y + s * 1.22 + 30, kh = H - b - 16 - ky, gap = 9, w = (kw - gap * 2) / 3, hh = (kh - gap * 3) / 4;
  ['1', '2', '3', '4', '5', '6', '7', '8', '9', '←', '0', '가자!'].forEach((k, i) => {
    const x = kx + (i % 3) * (w + gap), yy = ky + (i / 3 | 0) * (hh + gap), px = min(hh * .55, 44);
    if (k === '가자!') button(k, x, yy, w, hh, () => void enter(h, typed), { px: min(px, 28), big: true, off: typed.length < 4, fill: '#ff4a26', col: '#fff' });
    else button(k, x, yy, w, hh, () => { if (k === '←') { typed = typed.slice(0, -1); sfx.tick(true); } else push(k, h); }, { px, fill: k === '←' ? '#ffd0a6' : '#fff' });
  });
  cover(h);
}

/* ----- 대기실 ----- */
let qrOf = '', qr: HTMLCanvasElement | null = null;
function code(url: string) { // QR은 한 번만 그려 둔다
  if (qrOf === url) return qr!; const q = qrcode(0, 'M'); q.addData(url); q.make(); const n = q.getModuleCount(), c = document.createElement('canvas'), k = 8; c.width = c.height = (n + 6) * k; const p = c.getContext('2d')!;
  p.fillStyle = '#fff'; p.fillRect(0, 0, c.width, c.height); p.fillStyle = '#000'; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) p.fillRect((x + 3) * k, (y + 3) * k, k, k); qrOf = url; return qr = c;
}
const LEVEL = ['살살', '제대로', '무시무시'];
export function drawLobby(h: Home) {
  const { W, H, l, r, t, b } = view, land = W > H, ck = h.clock, host = net.host, list = net.mates, runners = list.filter(m => !m.watch).length;
  burst(W * .65, H * .4, '#f3a712', '#ffbe3a', ck); round('back', l + 10, t + 10, () => back(h));
  // 방 번호와 QR: 교실 뒤에서도 보이게 크게
  const pw = land ? W * .33 : W - 28, px = land ? l + 14 : 14, py = land ? t + 66 : t + 64, ph = land ? H - py - b - 14 : 150, q = land ? min(pw - 34, ph - 128) : 118;
  box(px, py, pw, ph, 24, '#fff', 5); const mx = land ? px + pw / 2 : px + 24 + (pw - q - 50) / 2;
  text('방 번호', mx, py + 24, 18, '#5d5a75', 'center'); text(net.code, mx, py + (land ? 66 : 76), land ? min(66, pw * .3) : 66, '#e8402a', 'center', 0, pw - 20);
  g.imageSmoothingEnabled = false; g.drawImage(code(invite()), land ? mx - q / 2 : px + pw - q - 16, land ? py + 98 : py + 16, q, q); g.imageSmoothingEnabled = true;
  text(invite().replace(/^https?:\/\//, '').replace(/\/?#.*/, ''), mx, py + ph - (land ? 16 : 24), 15, INK, 'center', 0, land ? pw - 18 : pw - q - 44);
  // 모인 친구들
  const gx = land ? px + pw + 14 : 14, gw = W - r - 14 - gx, gy = land ? t + 62 : py + ph + 44, foot = land ? 84 : 158, gh = H - b - foot - 14 - gy;
  text(runners ? runners + '명 모였다!' : '달릴 친구 모여라!', land ? gx + (gw - 182) / 2 : W / 2, land ? t + 33 : gy - 20, 30, '#fff', 'center', 9, land ? gw - 200 : W - 40); // 오른쪽 위는 NPC 버튼 자리
  let cols = 1, cell = 0; for (let c = 1; c <= 11; c++) { const s = min(gw / c, gh / ceil(max(list.length, 4) / c) / 1.25); if (s > cell) { cell = s; cols = c; } } cell = min(cell, 118);
  const rows = ceil(list.length / cols), oy = gy + (gh - rows * cell * 1.25) / 2;
  list.forEach((m, i) => {
    const row = i / cols | 0, inRow = row === rows - 1 ? list.length - row * cols : cols, x = gx + gw / 2 + (i % cols - (inRow - 1) / 2) * cell, y = oy + (row + 1) * cell * 1.25 - cell * .3, mine = m.id === net.id;
    shade(x, y, cell * .8); athlete(lookOf(m), x, y, cell * .74, m.watch ? 'stand' : 'cheer', ck * 5 + i * 1.3, 'joy');
    if (i === 0) { g.fillStyle = SUN; g.strokeStyle = INK; g.lineWidth = 3; g.lineJoin = 'round'; const a = x, c = y - cell * .87, s = cell * .13; g.beginPath(); for (const [u, v] of [[-1.3, .7], [-1.5, -.6], [-.6, 0], [0, -1], [.6, 0], [1.5, -.6], [1.3, .7]]) g.lineTo(a + u * s, c + v * s); g.closePath(); g.stroke(); g.fill(); }
    const f = clamp(cell * .17, 11, 19), w = min(cell * .96, width(m.name, f) + f); box(x - w / 2, y + 3, w, f * 1.45, f, mine ? SUN : INK); text(m.name, x, y + 3 + f * .76, f, mine ? INK : '#fff', 'center', 0, w - 6);
    if (m.watch) text('구경', x, y - cell * .16, f, '#fff', 'center', 5);
  });
  // 아래 버튼
  const by = H - b - foot, half = land ? gw * .27 : (gw - 10) / 2, y2 = land ? by + 6 : by, bh = land ? 62 : 54, race = net.race, on = !!race && net.now() < race.at + RULE.limit * 1000 && !net.free;
  button(net.watch ? '구경할래' : '달릴래', gx, y2, half, bh, () => { sfx.tick(true); net.setWatch(!net.watch); }, { px: 21, sub: '누르면 바뀌어요', fill: net.watch ? '#cfcbe6' : '#fff' });
  button('꾸미기', gx + half + 10, y2, land ? half * .72 : half, bh, () => { sfx.tick(true); h.go('locker'); }, { px: 21 });
  const x3 = land ? gx + half * 1.72 + 20 : gx, w3 = gx + gw - x3, y3 = land ? by - 2 : by + 64, h3 = land ? 78 : 84;
  if (on && !race!.tracks.some(k => k.includes(net.id))) arcade('구경하기!', x3 + 4, y3, w3 - 8, h3, () => net.onRace(race!), { main: true, t: ck, fill: BLUE, edge: '#0f4784' });
  else if (host && !on) arcade(runners ? '출발!' : '달릴 친구가 없어요', x3 + 4, y3, w3 - 8, h3, () => { if (runners) start(); }, { main: runners > 0, t: ck, px: runners ? undefined : 20, fill: runners ? undefined : '#8f8aa8', edge: runners ? undefined : '#5d5a75' });
  else { box(x3, y3 + 6, w3, h3 - 10, 24, INK); text(on ? '친구들이 아직 달리는 중!' : '방장이 곧 출발시켜요!', x3 + w3 / 2, y3 + 1 + h3 / 2, 21, '#fff', 'center', 0, w3 - 20); }
  // NPC 실력은 방장이 고른다. 레인이 꽉 차면 NPC가 없다
  const lw = 172, lx = W - r - 12 - lw, ly = t + 12, label = 'NPC ' + LEVEL[net.npc];
  if (host) button(label, land ? lx : W - r - 12 - lw, ly, lw, 40, () => { sfx.tick(false); net.setNpc((net.npc + 1) % 3); }, { px: 19, fill: '#fff' }); else text(label, W - r - 20, ly + 20, 18, '#fff', 'right', 6);
  if (!net.online) { box(W / 2 - 130, H / 2 - 26, 260, 52, 26, INK); text('다시 잇는 중이에요…', W / 2, H / 2, 21, SUN, 'center'); }
  if (list.length >= MOST) text('방이 꽉 찼어요', land ? gx + gw / 2 : W / 2, gy + 4, 16, '#fff', 'center', 5);
}
