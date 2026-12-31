/* 친구들과 만나는 화면들: 방 만들기, 번호로 들어가기, 대기실 */
import { clamp } from './rules.ts';
import { INK } from './athlete.ts';
import { look, save } from './save.ts';
import { sfx } from './sound.ts';
import { g, view, text, width, box, athlete, button, tap, SUN } from './screen.ts';
import { CORAL, SKY, pill, qr, roomSky, round, shade, type Home } from './home.ts';
import { net, gameOf, NetError, MOST, type Profile, type Trouble } from './net.ts';
import { KIDS } from './page.ts';
import { klass } from './class.ts';

const { min, max, ceil } = Math;
/** 출발 신호를 보내고 총소리가 날 때까지(초). 늦게 받는 기기도 '제자리에'부터 볼 수 있는 시간 */
export const LEAD = 6;
export const lookOf = look;
export const profile = (): Profile => ({ name: save.nick, ...save.look });
export const start = () => { sfx.ready(); net.start(LEAD); };

let typed = '', busy = '', since = 0, turn = 0, trouble: Trouble | null = null, retry: () => void = () => {};
/** 주소에 방 번호가 있으면(QR로 들어왔으면) 번호를 채워 둔다 */
export function invited() { const m = location.hash.match(/room=(\d{4})(?!\d)/); if (m) typed = m[1]; return !!m; }
const mark = (code: string) => { try { history.replaceState(null, '', code ? '#room=' + code : location.pathname + location.search); } catch { /* 주소를 못 바꾸는 곳 */ } };
const invite = () => KIDS + '#room=' + net.code + (klass.on ? '&class=' + klass.code : ''); // 처음 온 친구는 QR 한 번으로 우리 반에도 들어온다

/** QR로 들어와 꾸미기를 마친 친구를 그 방으로 바로 데려간다 */
export function goInvited(h: Home) { if (typed.length === 4) void enter(h, typed); }
async function enter(h: Home, code: string | null) {
  if (busy) return; retry = () => void enter(h, code); trouble = null; busy = code ? '친구들 찾는 중' : '방 만드는 중'; since = h.clock; const my = ++turn;
  try { if (!klass.on) throw new NetError('closed'); net.zone = klass.zone; await net.wake(); if (my !== turn) return; if (code) await net.join(code, profile()); else await net.create(profile()); if (my !== turn) { if (!busy) net.leave(); return; } mark(net.code); typed = ''; h.go('lobby'); }
  catch (e) { if (my !== turn) return; trouble = e instanceof NetError ? e.kind : 'offline'; sfx.bad(); if (trouble === 'empty' || trouble === 'full') typed = ''; }
  busy = '';
}
export function back(h: Home) { net.leave(); mark(''); typed = ''; trouble = null; h.go('friends'); }

/* ----- 안 될 때: 까닭을 짧게 말하고 할 수 있는 일을 보여 준다 ----- */
const WHY: Record<Trouble, [string, string]> = {
  offline: ['인터넷이 끊겼어요', '와이파이를 확인해 줘!'],
  blocked: ['여기 인터넷이 게임 서버를 막았어요', '다른 와이파이로 바꾸면 돼요. 선생님께 보여 줘!'],
  closed: ['친구 방이 아직 안 열렸어요', '조금만 기다려 줘!'],
  empty: ['우리 반에는 그런 방이 없어요', '번호를 다시 볼까?'],
  full: ['방이 꽉 찼어요', '새로 방을 만들어 줘!'], ended: ['끝난 초대예요', '선생님께 여쭤봐 줘!']
};
function cover(h: Home) {
  if (!busy && !trouble) return;
  const { W, H } = view; g.fillStyle = 'rgba(38,70,120,.6)'; g.fillRect(0, 0, W, H); tap(0, 0, W, H, () => {});
  if (busy) { athlete(lookOf(save.look), W / 2, H * .6, min(170, H * .4), 'run', h.clock * 12, 'go'); text(busy + '.'.repeat(1 + (h.clock * 3 | 0) % 3), W / 2, H * .72, 30, '#fff', 'center'); if (h.clock - since > 3) { text('인터넷이 느려요. 조금만 더 해 볼게요', W / 2, H * .72 + 34, 19, '#fff', 'center', 0, W - 30); button('그만하기', W / 2 - 80, H * .72 + 58, 160, 50, () => { turn++; busy = ''; }, { px: 20, fill: '#fff' }); } return; }
  const w = min(480, W - 28), hh = 236, x = W / 2 - w / 2, y = H / 2 - hh / 2, [a, b] = WHY[trouble!], stuck = trouble !== 'empty' && trouble !== 'full';
  box(x, y, w, hh, 30, '#fff', 6); text(a, W / 2, y + 48, 27, INK, 'center', 0, w - 36); text(b, W / 2, y + 86, 20, '#6b7ba6', 'center', 0, w - 36);
  const bw = (w - 54) / 2; button(stuck ? '다시 해 보기' : '알겠어!', x + 18, y + hh - 92, stuck ? bw : w - 36, 68, () => { const again = retry; trouble = null; if (stuck) again(); }, { px: 21, big: !stuck, fill: stuck ? '#eaf3fd' : SUN });
  if (stuck) button('혼자 하기!', x + 36 + bw, y + hh - 92, bw, 68, () => { trouble = null; h.go('sports'); }, { px: 23, big: true, fill: CORAL.fill, col: '#fff' });
}

/* ----- 방 만들기, 들어가기 ----- */
export function drawFriends(h: Home) {
  const { W, H, l, t, b } = view, land = W > H, ck = h.clock; roomSky();
  round('back', l + 10, t + 10, () => h.go('title')); text('친구들이랑 와다다!', W / 2, t + 38, land ? clamp(H * .1, 32, 46) : 32, '#fff', 'center', 11, W - 130);
  const pad = land ? W * .05 : 18, y0 = t + 84, gap = land ? W * .035 : 26, w = land ? (W - pad * 2 - gap) / 2 : W - pad * 2, hh = land ? H - y0 - b - 22 : (H - y0 - b - 22 - gap) / 2;
  const cards: [string, string, string, () => void][] = [['방 만들기', '내가 방장!', CORAL.fill, () => void enter(h, null)], ['번호로 들어가기', '방 번호 네 개를 꾹꾹!', SKY.fill, () => { typed = ''; h.go('join'); }]];
  cards.forEach(([name, line, fill, go], i) => {
    const x = land ? pad + i * (w + gap) : pad, y = land ? y0 : y0 + i * (hh + gap), down = tap(x, y, w, hh, () => { sfx.ready(); go(); }, i === 0) ? 5 : 0;
    box(x, y + 8, w, hh, 30, i ? SKY.edge : CORAL.edge, 6); box(x, y + down, w, hh, 30, fill); const k = min(hh * .56, w * .42), fy = y + down + hh * .62, cx = x + w / 2;
    if (i === 0) for (const [d, s, c] of [[-.75, .8, 1], [.75, .8, 3], [0, 1.05, -1]]) { const a = cx + d * k * .72; shade(a, fy, k * s); athlete(c < 0 ? lookOf(save.look) : lookOf({ hair: c + 1, col: c, acc: c === 1 ? 2 : 0 }), a, fy, k * s, c < 0 ? 'cheer' : 'stand', ck * 6 + d, 'joy'); }
    else for (let n = 0; n < 4; n++) { const s = min(w * .19, hh * .34), a = cx + (n - 1.5) * s * 1.16 - s / 2, up = max(0, Math.sin(ck * 4 - n * .7)) * 8; box(a, y + down + hh * .2 - up, s, s * 1.2, 16, '#fff', 4); text(String((n * 3 + 2) % 10), a + s / 2, y + down + hh * .2 - up + s * .63, s * .8, INK, 'center'); }
    text(name, cx, y + down + hh * .75, clamp(hh * .15, 26, 42), '#fff', 'center', 5, w - 24); text(line, cx, y + down + hh * .75 + clamp(hh * .15, 26, 42) * .95, 20, '#fff', 'center', 0, w - 24);
  });
  cover(h);
}

export function digit(key: string, h: Home) { if (busy || trouble) return; if (key === 'Backspace') typed = typed.slice(0, -1); else if (/^\d$/.test(key)) push(key, h); }
function push(d: string, h: Home) { if (typed.length >= 4) return; typed += d; sfx.ding(typed.length * 4); if (typed.length === 4) void enter(h, typed); }
export function drawJoin(h: Home) {
  const { W, H, l, t, b } = view, land = W > H; roomSky();
  round('back', l + 10, t + 10, () => back(h));
  const cx = land ? W * .28 : W / 2, s = land ? min(W * .105, 84) : min(W * .17, 78), y = land ? H * .3 : t + 116; text('방 번호는?', cx, y - (land ? 44 : 42), 36, '#fff', 'center', 10);
  for (let i = 0; i < 4; i++) { const x = cx + (i - 1.5) * s * 1.14 - s / 2, on = i === typed.length; box(x, y, s, s * 1.22, 16, on ? '#fff0b8' : '#fff', 5); if (typed[i]) text(typed[i], x + s / 2, y + s * .64, s * .86, INK, 'center'); }
  if (land) athlete(lookOf(save.look), cx, H - b - 14, H * .3, typed.length === 4 ? 'cheer' : 'stand', h.clock * 7, 'joy');
  const kx = land ? W * .56 : 18, kw = land ? W * .4 : W - 36, ky = land ? t + 18 : y + s * 1.22 + 30, kh = H - b - 16 - ky, gap = 9, w = (kw - gap * 2) / 3, hh = (kh - gap * 3) / 4;
  ['1', '2', '3', '4', '5', '6', '7', '8', '9', '←', '0', '가자!'].forEach((k, i) => {
    const x = kx + (i % 3) * (w + gap), yy = ky + (i / 3 | 0) * (hh + gap), px = min(hh * .55, 44);
    if (k === '가자!') button(k, x, yy, w, hh, () => void enter(h, typed), { px: min(px, 28), big: true, off: typed.length < 4, fill: CORAL.fill, col: '#fff' });
    else button(k, x, yy, w, hh, () => { if (k === '←') { typed = typed.slice(0, -1); sfx.tick(true); } else push(k, h); }, { px, fill: k === '←' ? '#d5e6fb' : '#fff' });
  });
  cover(h);
}

/* ----- 대기실 ----- */
const LEVEL = ['살살', '제대로', '무시무시'];
export function drawLobby(h: Home) {
  const { W, H, l, r, t, b } = view, land = W > H, ck = h.clock, host = net.host, list = net.mates, runners = list.filter(m => !m.watch).length;
  roomSky(); round('back', l + 10, t + 10, () => back(h));
  // 방 번호와 QR: 교실 뒤에서도 보이게 크게
  const pw = land ? W * .33 : W - 28, px = land ? l + 14 : 14, py = land ? t + 66 : t + 64, ph = land ? H - py - b - 14 : 150, q = land ? min(pw - 34, ph - 128) : 118;
  box(px, py, pw, ph, 24, '#fff', 5); const mx = land ? px + pw / 2 : px + 24 + (pw - q - 50) / 2;
  text('방 번호', mx, py + 24, 18, '#6b7ba6', 'center'); text(net.code, mx, py + (land ? 66 : 76), land ? min(66, pw * .3) : 66, '#ff5a4c', 'center', 0, pw - 20);
  g.imageSmoothingEnabled = false; g.drawImage(qr(invite()), land ? mx - q / 2 : px + pw - q - 16, land ? py + 98 : py + 16, q, q); g.imageSmoothingEnabled = true;
  text(invite().replace(/^https?:\/\//, '').replace(/\/?#.*/, ''), mx, py + ph - (land ? 16 : 24), 15, INK, 'center', 0, land ? pw - 18 : pw - q - 44);
  // 모인 친구들
  const gx = land ? px + pw + 14 : 14, gw = W - r - 14 - gx, gy0 = land ? t + 62 : py + ph + 44, ruled = h.sports.find(s => s.id === net.game)?.rules, gy = gy0 + (ruled ? 40 : 0), foot = land ? 84 : 158, gh = H - b - foot - 14 - gy;
  const sport = h.sports.find(s => s.id === net.game), named = sport?.name ?? '', sw = land ? min(210, gw * .37) : W * .5, sx = land ? W - r - 12 - 140 - 8 - sw : W - r - 14 - sw, sy = land ? t + 10 : gy0 - 44;
  text(runners ? runners + '명 모였다!' : '친구들 모여라!', land ? (gx + sx) / 2 : (14 + sx) / 2, land ? t + 33 : gy0 - 22, 28, '#fff', 'center', 9, sx - gx - 12); // 오른쪽은 종목과 NPC 자리
  if (host) button(named + ' ▾', sx, sy, sw, 44, () => { sfx.tick(true); h.go('sports'); }, { px: 22, fill: SUN }); else { box(sx, sy, sw, 40, 20, '#fff', 3); text(named, sx + sw / 2, sy + 21, 22, '#ff5a4c', 'center', 0, sw - 16); }
  if (ruled) { const s = ruled.names[net.rule]; text(ruled.brief[net.rule], sx - 10, gy0 + 17, 17, '#fff', 'right', 5, sx - gx - 10); if (host) button(s + ' ▾', sx, gy0 - 1, sw, 36, () => { sfx.tick(true); net.setRule(net.rule ? 0 : 1); }, { px: 18, fill: '#fff' }); else { box(sx, gy0, sw, 34, 17, '#fff', 3); text(s, sx + sw / 2, gy0 + 18, 18, INK, 'center', 0, sw - 16); } }
  let cols = 1, cell = 0; for (let c = 1; c <= 11; c++) { const s = min(gw / c, gh / ceil(max(list.length, 4) / c) / 1.25); if (s > cell) { cell = s; cols = c; } } cell = min(cell, 118);
  const rows = ceil(list.length / cols), oy = gy + (gh - rows * cell * 1.25) / 2;
  list.forEach((m, i) => {
    const row = i / cols | 0, inRow = row === rows - 1 ? list.length - row * cols : cols, x = gx + gw / 2 + (i % cols - (inRow - 1) / 2) * cell, y = oy + (row + 1) * cell * 1.25 - cell * .3, mine = m.id === net.id;
    shade(x, y, cell * .8); athlete(lookOf(m), x, y, cell * .74, m.watch ? 'stand' : 'cheer', ck * 5 + i * 1.3, 'joy');
    if (i === 0) { g.fillStyle = SUN; g.strokeStyle = '#fff'; g.lineWidth = 5; g.lineJoin = 'round'; const a = x, c = y - cell * .87, s = cell * .13; g.beginPath(); for (const [u, v] of [[-1.3, .7], [-1.5, -.6], [-.6, 0], [0, -1], [.6, 0], [1.5, -.6], [1.3, .7]]) g.lineTo(a + u * s, c + v * s); g.closePath(); g.stroke(); g.fill(); }
    const f = clamp(cell * .17, 11, 19), w = min(cell * .96, width(m.name, f) + f); box(x - w / 2, y + 3, w, f * 1.45, f, mine ? SUN : '#fff'); text(m.name, x, y + 3 + f * .76, f, INK, 'center', 0, w - 6);
    if (m.watch) { const v = width('구경', f) + f; box(x - v / 2, y - cell * .3, v, f * 1.45, f, '#5b8cff'); text('구경', x, y - cell * .3 + f * .76, f, '#fff', 'center'); }
  });
  // 아래 버튼
  const by = H - b - foot, half = land ? gw * .27 : (gw - 10) / 2, y2 = land ? by + 6 : by, bh = land ? 62 : 54, race = net.race, on = !!race && net.now() < race.at + gameOf(race.g).limit * 1000 && !net.free;
  button(net.watch ? '구경할래' : '같이 할래', gx, y2, half, bh, () => { sfx.tick(true); net.setWatch(!net.watch); }, { px: 21, sub: '누르면 바뀌어요', fill: net.watch ? '#d5e6fb' : '#fff' });
  const mw = land ? half * .72 : half, two = !!sport?.moves?.pick && !net.watch, lw1 = two ? (mw - 6) / 2 : mw; button('꾸미기', gx + half + 10, y2, lw1, bh, () => { sfx.tick(true); h.go('locker'); }, { px: 21, fill: '#fff' });
  if (two) button('기술', gx + half + 16 + lw1, y2, lw1, bh, () => { sfx.tick(true); h.go('moves'); }, { px: 21, fill: SUN }); // 경기에서 할 기술 고르기
  const x3 = land ? gx + half * 1.72 + 20 : gx, w3 = gx + gw - x3, y3 = land ? by - 2 : by + 64, h3 = land ? 78 : 84;
  if (on && !race!.tracks.some(k => k.includes(net.id))) pill('구경하기!', x3 + 4, y3, w3 - 8, h3, () => net.onRace(race!), { main: true, t: ck, ...SKY });
  else if (host && !on) pill(runners ? '시작!' : '할 친구가 없어요', x3 + 4, y3, w3 - 8, h3, () => { if (runners) start(); }, { main: runners > 0, t: ck, px: runners ? undefined : 20, ...(runners ? CORAL : { fill: '#a9b8d4', edge: '#8fa0c2' }) });
  else { box(x3, y3 + 6, w3, h3 - 10, 24, '#fff', 3); text(on ? '친구들이 아직 경기 중!' : '방장이 곧 시작해요!', x3 + w3 / 2, y3 + 1 + h3 / 2, 21, INK, 'center', 0, w3 - 20); }
  // NPC 실력은 방장이 고른다. 레인이 꽉 차면 NPC가 없다
  const lw = 140, lx = W - r - 12 - lw, ly = t + 12, label = '컴퓨터 ' + LEVEL[net.npc];
  if (host) button(label, lx, ly, lw, 40, () => { sfx.tick(false); net.setNpc((net.npc + 1) % 3); }, { px: 17, fill: '#fff' }); else text(label, W - r - 20, ly + 20, 17, INK, 'right');
  if (!net.online) { box(W / 2 - 130, H / 2 - 26, 260, 52, 26, '#fff', 5); text('다시 잇는 중이에요…', W / 2, H / 2, 21, '#ff5a4c', 'center'); }
  if (list.length >= MOST) text('방이 꽉 찼어요', land ? gx + gw / 2 : W / 2, gy + 4, 16, '#fff', 'center', 5);
}
