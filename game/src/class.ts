/* 우리 반: 명단과 최고 기록을 기기 사이에 모은다. 화면은 모른다.
   반 번호를 아는 사람은 명단과 기록을 보고, 새 친구를 더하고, 자기 기록을 낼 수 있다.
   별명을 고치거나 확인하고, 기록을 지우는 일은 선생님 열쇠가 있어야 하고, 그것은 데이터베이스 규칙이 지킨다 */
import { type Unsubscribe, endAt, get, onDisconnect, onValue, orderByKey, query, ref, serverTimestamp, set, update } from 'firebase/database';
import { pbkdf2Async } from '@noble/hashes/pbkdf2.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex } from '@noble/hashes/utils.js';
import { net, server, within, NetError, type Trouble } from './net.ts';
import { FIRST, better, freeIds, lockOf, praise, standing, takenBy, tidy, zoneOf, type Board, type GateMode, type Kid, type Seat } from './class-rules.ts';
import { anyLook, packLook, readLook } from './look.ts';
import { TEACHER } from './page.ts';
import { adopt, rec, save, store, use } from './save.ts';

const KEY = TEACHER ? 'wadada.teacher' : 'wadada.class';
/** pass: 반을 만들 수 있는 표(초대 번호). boss: 다른 선생님을 초대하는 대표 열쇠와 학교, invite: 내가 나눠 준 초대 번호 */
/** 비밀번호를 맞힌 기기가 받는 표. plain은 아직 0000이라는 뜻. 그 아이의 기록을 낼 때마다 서버에 함께 보낸다 */
export interface Pass { l: string; tok: string; plain?: boolean }
interface Me { id: string; at: number; pass?: Pass }
interface Kept { /** 이 기기에서 마지막으로 아이가 들어간 반 */ been?: string; /** 이 기기로 놀다가 막힌 아이. 막힌 동안에는 새 별명으로 다시 들어오지 못한다 */ out?: { code: string; id: string; at: number }[]; /** 로그인한 선생님의 아이디와 표, 학교 */ desk?: { id: string; tok: string; s: string; /** 상자에 든 반 */ c?: string }; pass?: string; boss?: { key: string; school: string }; invite?: string; code: string; kid: Me | null; keys: Record<string, string>; /** 마지막으로 본 판. 인터넷이 막혀도 보여 준다 */ board: Board | null; /** 아직 보내지 못한 기록 */ wait: { code: string; id: string; at: number; sport: string; v: number; pass?: Pass }[] }
const my: Kept = { code: '', kid: null, keys: {}, board: null, wait: [] };
try { Object.assign(my, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { /* 처음 상태로 시작 */ }
if (TEACHER) try { // 주소를 나누기 전에 이 기기에서 만든 반을 처음 한 번 옮겨 온다
  const old = JSON.parse(localStorage.getItem('wadada.class') || '{}') as Partial<Kept>; if (localStorage.getItem(KEY) === null) { const { keys = {}, boss, pass, invite } = old, code = old.code && keys[old.code] ? old.code : Object.keys(keys).pop() ?? ''; Object.assign(my, { keys, boss, pass, invite, code }); localStorage.setItem(KEY, JSON.stringify(my)); }
} catch { /* 옮길 것이 없다 */ }
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(my)); } catch { /* 저장 없이 계속 */ } };
const NONE: Board = { kids: [], best: {} };
const letters = 'abcdefghjkmnpqrstuvwxyz23456789', slotOf = (id: string, at: number) => `${my.code}.${id}.${at}`;
const root = (path = '') => ref(server(), path || undefined), here = (path: string) => `classes/${my.code}/${path}`;
let off: Unsubscribe | null = null, live = false, turn = 0, moving = false;

/** 서버의 판을 읽는다. 이상한 값은 버린다 */
function read(v: { kids?: Record<string, { n: string; l: string; ok: boolean; c: number }>; best?: Record<string, Record<string, { v: number; at: number }>>; gate?: { m: string; at: number }; bar?: Record<string, boolean>; on?: Record<string, number>; lock?: Record<string, { l: string; c: number; v?: number }>; name?: string; school?: string; wide?: boolean }): Board {
  const kids: Kid[] = Object.entries(v.kids ?? {}).filter(([, k]) => k).map(([id, k]) => ({ id, name: String(k.n), look: String(k.l), ok: k.ok === true, open: !v.gate, at: Number(k.c) })).sort((a, b) => Number(a.id) - Number(b.id)), best: Board['best'] = {};
  for (const [s, m] of Object.entries(v.best ?? {})) best[s] = Object.entries(m).filter(([, x]) => x && isFinite(x.v)).map(([id, x]) => ({ id, v: Number(x.v), at: Number(x.at) }));
  const gate = v.gate && (v.gate.m === 'ask' || v.gate.m === 'shut') ? { m: v.gate.m as GateMode, at: Number(v.gate.at) } : null; return { kids, best, gate, bar: Object.keys(v.bar ?? {}), on: Object.keys(v.on ?? {}), lock: v.lock ?? {}, name: String(v.name ?? ''), school: String(v.school ?? ''), wide: v.wide === true };
}
const random = (n: number, s = letters) => Array.from(crypto.getRandomValues(new Uint32Array(n)), x => s[x % s.length]).join(''), pause = (ms: number) => new Promise(r => setTimeout(r, ms));
const proof = (p?: Pass) => p ? { [`locks/${p.l}/u`]: { t: p.tok, at: serverTimestamp() } } : {};
/* 새 자물쇠. 비밀번호는 아무도 읽을 수 없는 곳에 둔다 */
export type Seated = Omit<Seat, 'c'>;
const newLock = (code: string, id: string, c: unknown, pin: string, seat?: Seated) => { const pass: Pass = { l: random(12), tok: random(20), plain: pin === FIRST }; return { pass, patch: { [`classes/${code}/lock/${id}`]: { l: pass.l, c, v: 1 }, [`locks/${pass.l}/p`]: pin, [`locks/${pass.l}/at`]: serverTimestamp(), [`locks/${pass.l}/t/${pass.tok}`]: true, ...(seat ? { [`who/${code}/${id}`]: { ...seat, c } } : {}) } }; };
/* 학년, 반, 번호는 선생님 열쇠로 물어야만 읽힌다. 기기에 저장하지 않는다 */
let seats: Record<string, Seat> = {}, offSeats: Unsubscribe | null = null, seatsOf = '';
const asked = (code: string, key: string) => query(root('who/' + code), orderByKey(), endAt(key));
function watchSeats() { const want = live && klass.teacher ? `${my.code}-${klass.key}` : ''; if (want === seatsOf) return; offSeats?.(); offSeats = null; seats = {}; seatsOf = want; if (want) offSeats = onValue(asked(my.code, klass.key), s => { seats = s.val() ?? {}; }, () => { seatsOf = ''; }); }
let knocked = -1e9;
const fail = (e: unknown): NetError => e instanceof NetError ? e : new NetError(/permission/i.test(String(e)) ? 'closed' : 'offline');

export const klass = {
  /** 서버와 이어져 지금 판을 보고 있는지 */
  get live() { return live; }, get code() { return my.code; }, get on() { return my.code !== ''; }, get board() { return my.board ?? NONE; }, /** 한 번이라도 판을 읽었는지 */ get known() { return my.board !== null; },
  /** 아이들 주소에서는 열쇠가 저장되어 있어도 선생님이 아니다 */ get teacher() { return TEACHER && !!my.keys[my.code]; }, get key() { return my.keys[my.code] ?? ''; },
  /** 이 기기에서 관리하는 반의 번호. 지금 반이 먼저 */ get mine() { return my.desk?.c && my.keys[my.desk.c] ? my.desk.c : klass.teacher ? my.code : Object.keys(my.keys).pop() ?? ''; },
  get kid(): Kid | null { const k = my.kid; return k ? klass.board.kids.find(x => x.id === k.id && x.at === k.at) ?? null : null; },
  /** 이번에는 손님으로 하는 중 */
  guest: false, /** 처음 온 아이가 별명과 캐릭터를 만드는 중 */ making: false, trouble: null as Trouble | null,
  /** 하기 전에 누구인지 물어야 하는지 */
  get ask() { return klass.on && !(klass.guest && !klass.making && klass.mayGuest) && (!my.kid || klass.stand !== 'in' || klass.need !== null); },
  /** 고른 아이가 학년, 반, 번호를 넣어야 하는지(set), 비밀번호를 맞혀야 하는지(enter) */
  get need(): 'set' | 'enter' | null { const k = klass.kid; if (!k) return null; const l = lockOf(klass.board, k); return l ? my.kid!.pass?.l === l ? null : 'enter' : live ? 'set' : null; },
  /** 다른 아이가 쓰는 별명인지 */ taken(name: string) { return takenBy(klass.board, name, my.kid?.id); },
  /** 이름 없이 해 볼 수 있는지. 누구인지 모르는 아이는 막을 수 없으므로 선생님 기기만 */ get mayGuest() { return klass.teacher; },
  /** 아이가 넣은 학년, 반, 번호. 선생님 기기가 아니면 늘 없다 */ seat(k: Kid): Seat | null { const s = seats[k.id]; return s && s.c === k.at ? s : null; },
  /** 이 기기로 놀던 아이가 막혀 있는지 */ get outed() { return (my.out ?? []).some(o => o.code === my.code && klass.board.bar?.includes(o.id) && klass.board.kids.some(k => k.id === o.id && k.at === o.at)); },
  get zone() { return zoneOf(my.code, klass.board); }, /** 반이 없어졌거나 번호가 바뀌었을 때 */ onGone: () => {},
  /** 고른 아이가 들어와도 되는지. 아직 모르면 막지 않는다 */ get stand() { const k = klass.kid; return k ? standing(klass.board, k) : 'in'; }, /** 골라 둔 아이가 있는지. 명단에서 빠졌어도 true */ get chosen() { return my.kid !== null; },

  /** 켤 때, 그리고 반에 들어간 뒤에 부른다. 실패해도 게임은 그대로 된다 */
  async open() {
    if (!my.code) return; const t = ++turn; klass.trouble = null; off?.(); off = null; live = false;
    try {
      await net.connect(); if (t !== turn) return;
      let settled = false; await new Promise<void>((ok, no) => {
        const slow = setTimeout(() => no(new NetError('offline')), 9000);
        off = onValue(root(`classes/${my.code}`), s => {
          clearTimeout(slow); if (t !== turn) return; const v = s.val(); if (!v?.made) { live = false; if (moving) return; no(new NetError('empty')); klass.trouble = 'empty'; if (settled) { klass.quit(); klass.onGone(); } return; }
          live = true; klass.trouble = null; my.board = read(v); keep(); const k = klass.kid; if (k && save.nick !== k.name) { save.nick = k.name; store(); } if (k && klass.stand === 'bar' && !klass.outed) { my.out = [...(my.out ?? []).filter(o => o.code === my.code).slice(-9), { code: my.code, id: k.id, at: k.at }]; keep(); } watchSeats(); sit(); flush(); settled = true; ok();
        }, e => { clearTimeout(slow); live = false; no(fail(e)); });
      });
    } catch (e) { if (t === turn) klass.trouble = fail(e).kind; throw fail(e); }
  },
  /** 반 번호로 들어간다. 없는 반이면 원래대로 돌아간다 */
  async join(code: string, key?: string) {
    const was = { code: my.code, kid: my.kid, board: my.board }; if (code !== my.code) { my.code = code; my.kid = null; my.board = null; } klass.guest = false;
    try { await klass.open(); if (key) { my.keys[code] = key; try { await admin({}); } catch (e) { delete my.keys[code]; throw e; } } if (code !== was.code) use(''); keep(); if (klass.teacher) void attach(); }
    catch (e) { if (code !== was.code) { Object.assign(my, was); turn++; off?.(); off = null; live = false; void klass.open().catch(() => {}); } keep(); throw fail(e); }
  },
  /** 새 반을 만들고 이 기기를 선생님 기기로 삼는다 */
  async create() {
    const pass = my.desk ? '@' + my.desk.id : my.boss?.key ?? my.pass; if (!pass) throw new NetError('closed');
    await net.connect(); const pick = (n: number, s: string) => Array.from(crypto.getRandomValues(new Uint32Array(n)), x => s[x % s.length]).join('');
    const school = my.desk?.s ?? my.boss?.school ?? (await within(get(root('invite/' + pass)), 9000, 'offline').catch(e => { throw fail(e); })).val(); if (!school) { delete my.pass; keep(); throw new NetError('ended'); }
    for (let i = 0; i < 6; i++) {
      const code = String(1 + Math.floor(Math.random() * 9)) + pick(7, '0123456789'), key = pick(20, letters);
      try { if ((await within(get(root(`classes/${code}/made`)), 9000, 'offline')).exists()) continue; await within(update(root(), { [`permit/${code}`]: pass, [`keys/${code}`]: key, [`admin/${code}/${key}/at`]: serverTimestamp(), [`classes/${code}/made`]: serverTimestamp(), [`classes/${code}/school`]: school, ...deskPatch(code, key) }), 9000, 'offline'); }
      catch (e) { throw fail(e); }
      my.keys[code] = key; if (my.desk) my.desk.c = code; await klass.join(code); return;
    }
    throw new NetError('full');
  },
  /** 이 기기를 반에서 뺀다. 서버의 반은 그대로다 */
  quit() { turn++; off?.(); off = null; live = false; my.code = ''; my.kid = null; my.board = null; klass.guest = false; klass.trouble = null; use(''); keep(); sit(); },

  /** 이 기기에서 새 반을 만들 수 있는지 */ get mayMake() { return !!(my.desk || my.boss || my.pass); }, get boss() { return my.boss !== undefined; }, get bossKey() { return my.boss ? `${my.boss.key}-${my.boss.school}` : ''; }, get invite() { return my.invite ?? ''; },
  /** 초대 번호나 대표 열쇠를 이 기기에 넣는다. 맞는지는 서버가 본다 */
  async accept(t: Ticket) {
    await net.connect(); if (t.kind === 'boss') { try { await within(set(root(`boss/${t.key}/at`), serverTimestamp()), 9000, 'offline'); } catch (e) { throw fail(e); } my.boss = { key: t.key, school: t.school }; }
    else { let v; try { v = (await within(get(root('invite/' + t.key)), 9000, 'offline')).val(); } catch (e) { throw fail(e); } if (!v) throw new NetError('ended'); my.pass = t.key; }
    keep(); if (klass.teacher && live) await attach();
  },
  /** 다른 선생님에게 나눠 줄 초대 번호. 새로 만들면 먼저 준 번호로는 더 반을 만들 수 없다. 이미 만든 반은 그대로다 */
  async newInvite() {
    await net.connect(); const { key, school } = my.boss!, i = Array.from(crypto.getRandomValues(new Uint32Array(10)), x => letters[x % letters.length]).join('');
    try { await within(update(root(), { [`boss/${key}/at`]: serverTimestamp(), [`by/${i}`]: key, [`invite/${i}`]: school, ...(my.invite ? { [`invite/${my.invite}`]: null } : {}), ...deskPatch(klass.mine, my.keys[klass.mine] ?? '', i) }), 9000, 'offline'); } catch (e) { throw fail(e); } my.invite = i; keep();
  },
  /** 반 번호와 QR을 바꾼다. 명단과 기록은 새 번호로 옮기고 옛 번호는 없앤다. 아이들은 새 QR을 한 번 찍어야 한다 */
  async renew() {
    const old = my.code, was = klass.key, key = Array.from(crypto.getRandomValues(new Uint32Array(20)), x => letters[x % letters.length]).join(''); await net.connect(); let v; try { v = (await within(get(root('classes/' + old)), 9000, 'offline')).val(); } catch (e) { throw fail(e); } if (!v?.made) throw new NetError('empty'); delete v.on; const who = (await within(get(asked(old, was)), 9000, 'offline').catch(e => { throw fail(e); })).val() as Record<string, Seat> | null, kept = Object.fromEntries(Object.entries(who ?? {}).filter(([id, s]) => s && v.kids?.[id]?.c === s.c));
    const code = String(10000000 + crypto.getRandomValues(new Uint32Array(1))[0] % 90000000); moving = true;
    try { await within(update(root(), { [`admin/${old}/${was}/at`]: serverTimestamp(), [`classes/${old}`]: null, [`permit/${code}`]: old, [`keys/${code}`]: key, [`admin/${code}/${key}/at`]: serverTimestamp(), [`classes/${code}`]: v, [`who/${old}`]: null, ...(Object.keys(kept).length ? { [`who/${code}`]: kept } : {}), ...deskPatch(code, key) }), 9000, 'offline'); my.keys[code] = key; delete my.keys[old]; if (my.desk) my.desk.c = code; my.code = code; my.kid = null; use(''); keep(); }
    catch (e) { throw fail(e); } finally { moving = false; } await klass.open();
  },
  /** 다른 곳에서 지운 반의 열쇠를 버린다 */
  forget(code: string) { delete my.keys[code]; if (my.code === code) klass.quit(); else keep(); },

  /* ----- 아이 ----- */
  /** 명단에서 자기를 골랐다 */
  pick(k: Kid, pass?: Pass) {
    klass.making = false; my.been = my.code; my.kid = { id: k.id, at: k.at, pass }; klass.guest = false; keep(); const s0 = slotOf(k.id, k.at); adopt(s0, `.${k.id}.${k.at}`); use(s0); save.nick = k.name; save.look = readLook(k.look);
    for (const [s, l] of Object.entries(klass.board.best)) { const b = l.find(x => x.id === k.id); if (b && s !== 'fence' && s !== 'tkd' && s !== 'omok') { const r = rec(s); r.best.touch ??= b.v; r.best.key ??= b.v; } } // 다른 기기에서 세운 기록도 내 최고 기록이다
    store(); sit();
  },
  /** 선생님이 미리 넣어 둔 이름에 처음 들어간다. 비밀번호는 0000에서 시작한다 */
  async seal(k: Kid, seat: Seated): Promise<Pass> {
    const { pass, patch } = newLock(my.code, k.id, k.at, FIRST, seat); try { await within(update(root(), patch), 9000, 'offline'); } catch (e) { throw fail(e); } return pass;
  },
  /** 비밀번호를 맞혀 본다. 틀리면 null. 서버는 2.5초에 한 번만 받아 준다 */
  async unlock(k: Kid, pin: string): Promise<Pass | null> {
    const pass: Pass = { l: lockOf(klass.board, k), tok: random(20), plain: pin === FIRST }, knock = async () => { const left = knocked + 2700 - performance.now(); if (left > 0) await pause(left); knocked = performance.now(); await within(set(root(`locks/${pass.l}/k`), { g: pin, t: pass.tok, at: serverTimestamp() }), 9000, 'offline'); };
    try { await knock(); } catch (e) { if (fail(e).kind !== 'closed') throw fail(e); try { await knock(); } catch (x) { throw fail(x); } } // 다른 기기에서 막 눌렀으면 잠깐 뒤에 다시
    try { await within(set(root(`locks/${pass.l}/t/${pass.tok}`), true), 9000, 'offline'); return pass; } catch (e) { if (fail(e).kind === 'closed') return null; throw fail(e); }
  },
  /** 아직 0000인지 */ get plain() { return klass.kid !== null && !klass.need && my.kid!.pass?.plain === true; },
  /** 비밀번호를 바꾼다. 다른 기기에서는 새 비밀번호로 다시 들어와야 한다 */
  async changePin(pin: string) {
    const k = klass.kid, old = my.kid?.pass; if (!k || !old || klass.need) throw new NetError('closed'); const { pass, patch } = newLock(my.code, k.id, k.at, pin), me = my.kid!; moving = true;
    try { await within(update(root(), { ...patch, ...proof(old) }), 9000, 'offline'); if (my.kid === me) my.kid = { ...me, pass }; for (const w of my.wait) if (w.pass?.l === old.l) w.pass = pass; keep(); } catch (e) { throw fail(e); } finally { moving = false; } sit();
  },
  asGuest() { klass.making = false; my.kid = null; klass.guest = true; keep(); use(''); if (klass.taken(save.nick)) { save.nick = '손님'; store(); } sit(); },
  /** 다른 아이가 하려고 한다 */
  letGo() { klass.making = false; my.kid = null; klass.guest = false; keep(); use(''); sit(); },
  /** 이 기기에서 누군가 우리 반으로 들어온 적이 있는지 */ get been() { return my.been === my.code; },
  /** 처음 온 아이가 별명과 모습을 만들 빈 자리 */
  blank() { klass.making = true; my.kid = null; klass.guest = true; sit(); use('new', true); save.nick = ''; save.look = { ...anyLook(), acc: 0, shoe: 0, tall: 1, build: 1, sex: 0, hair: 0 }; },
  /** 만든 별명과 모습으로 명단에 들어간다. 여럿이 한꺼번에 와도 번호가 겹치지 않게 막히면 다음 번호로 다시 한다 */
  async enroll(seat: Seated) {
    const name = save.nick, l = { ...save.look }; if (!live) throw new NetError('offline');
    for (let i = 0; i < 8; i++) {
      const ids = freeIds(klass.board, 1 + i * 3); if (!ids.length) throw new NetError('full'); const id = ids[Math.random() * ids.length | 0];
      const { pass, patch } = newLock(my.code, id, serverTimestamp(), FIRST, seat); try { await within(update(root(), { [here('kids/' + id)]: { n: name, l: packLook(l), ok: false, c: serverTimestamp() }, ...patch }), 9000, 'offline'); } catch (e) { if (fail(e).kind === 'closed') continue; throw fail(e); }
      const at = Number((await within(get(root(here(`kids/${id}/c`))), 9000, 'offline')).val()); klass.pick({ id, name, look: packLook(l), ok: false, at }, pass); return;
    }
    throw new NetError('full');
  },
  /** 꾸미기를 마쳤다. 별명은 선생님이 확인하기 전까지만 아이가 바꿀 수 있다 */
  dress() {
    const k = klass.kid; if (!k || !live || klass.need) return; const l = packLook(save.look), sign = proof(my.kid!.pass);
    if (!k.ok && save.nick && save.nick !== k.name) void update(root(), { [here('kids/' + k.id)]: { n: save.nick, l, ok: false, c: k.at }, ...sign }).catch(() => {}); else if (l !== k.look) void update(root(), { [here(`kids/${k.id}/l`)]: l, ...sign }).catch(() => {});
  },
  /** 경기가 끝났다. 우리 반 순위에 대해 해 줄 말이 있으면 돌려준다 */
  record(sport: string, value: number): string | null {
    const k = klass.kid; if (!k || klass.stand !== 'in' || klass.need || !isFinite(value) || value <= 0) return null; const v = tidy(value), word = praise(klass.board, sport, k.id, v); if (!word) return null;
    const old = my.wait.find(w => w.code === my.code && w.id === k.id && w.at === k.at && w.sport === sport); if (old) { if (!better(sport, v, old.v)) return null; old.v = v; old.pass = my.kid!.pass; } else my.wait.push({ code: my.code, id: k.id, at: k.at, sport, v, pass: my.kid!.pass }); keep(); flush(); return word;
  },

  /* ----- 선생님 ----- */
  add(names: string[]) { const ids = freeIds(klass.board, names.length), p: Record<string, unknown> = {}; ids.forEach((id, i) => { p['kids/' + id] = { n: names[i], l: packLook({ ...anyLook(), acc: 0 }).slice(0, 3), ok: true, c: serverTimestamp() }; }); return admin(p); },
  /** 새 친구 받기를 바꾼다. 문을 닫기 전에 들어온 아이가 쫓겨나지 않게 닫은 때를 함께 적는다 */
  gate(m: GateMode | null) { return admin(!m ? { gate: null } : klass.board.gate ? { 'gate/m': m } : { gate: { m, at: serverTimestamp() } }); },
  bar(id: string, on: boolean) { return admin({ [`bar/${id}`]: on || null, ...(on ? { [`on/${id}`]: null } : {}) }); },
  admit(id: string) { return admin({ [`kids/${id}/ok`]: true }); },
  approveAll() { return admin(Object.fromEntries(klass.board.kids.filter(k => !k.ok && standing(klass.board, k) !== 'bar').map(k => [`kids/${k.id}/ok`, true]))); },
  /** 선생님이 이름과 학년, 반, 번호를 고친다. 이 아이는 확인한 것으로 친다 */
  fix(k: Kid, name: string, s: Seated | null) { return admin({ [`kids/${k.id}/n`]: name, [`kids/${k.id}/ok`]: true, ...(s ? { [`/who/${my.code}/${k.id}`]: { ...s, c: k.at } } : {}) }); },
  /** 비밀번호를 잊었을 때 0000으로 되돌린다. 기록은 그대로다 */
  resetPin(k: Kid) { const { patch } = newLock(my.code, k.id, k.at, FIRST), p = Object.fromEntries(Object.entries(patch).map(([a, v]) => ['/' + a, v])); return admin({ ...p, [`on/${k.id}`]: null }); },
  remove(id: string) { return admin({ [`/who/${my.code}/${id}`]: null, [`kids/${id}`]: null, [`lock/${id}`]: null, [`bar/${id}`]: null, [`on/${id}`]: null, ...Object.fromEntries(Object.keys(klass.board.best).map(s => [`best/${s}/${id}`, null])) }); },
  wipe(sport: string, id: string) { return admin({ [`best/${sport}/${id}`]: null }); },
  /** 명단은 두고 기록만 모두 지운다 */
  wipeAll() { return admin({ best: null }); },
  /** 이 기기에서 선생님 권한을 뺀다. 반은 그대로고, 이 기기는 아이들 기기가 된다. 다시 관리하려면 선생님 열쇠 링크가 있어야 한다 */
  disown() { try { const o = JSON.parse(localStorage.getItem('wadada.class') || '{}'); if (o.keys || o.boss || o.pass) { delete o.boss; delete o.pass; delete o.invite; o.keys = {}; localStorage.setItem('wadada.class', JSON.stringify(o)); } } catch { /* 없으면 그만 */ } turn++; off?.(); off = null; live = false; my.code = ''; my.board = null; my.keys = {}; delete my.boss; delete my.pass; delete my.invite; my.kid = null; klass.guest = false; klass.making = false; use(''); keep(); watchSeats(); sit(); },
  async destroy() { moving = true; try { await admin({ '': null, [`/who/${my.code}`]: null, ...Object.fromEntries(Object.entries(deskPatch('', '')).map(([k, v]) => ['/' + k, v])) }); } finally { moving = false; } delete my.keys[my.code]; if (my.desk) delete my.desk.c; klass.quit(); },
  title(s: string) { return admin({ name: s || null }); },
  /** 우리 학교의 다른 반과도 함께하기를 할지 */
  widen(on: boolean) { return admin({ wide: on || null }); }
};
/* ----- 선생님과 관리자의 아이디 -----
   비밀번호는 아이디를 섞어 되돌릴 수 없게 바꾼 값만 보낸다. 그 값도 아무도 읽지 못하고, 서버는 2.5초에 한 번만 맞혀 보게 한다.
   맞히면 표를 받고, 그 표로 자기 상자(반 번호와 열쇠, 관리자면 관리자 열쇠)를 읽는다. 그래서 어느 기기에서나 자기 반이 열린다 */
interface Box { s: string; c?: string; k?: string; b?: string; i?: string }
export interface Staff { id: string; at: number; code: string; boss: boolean; name: string; kids: number }
export const cleanId = (s: string) => s.normalize('NFC').toLowerCase().replace(/[^0-9a-z가-힣]/g, '').slice(0, 12);
/** 쓸 수 없는 비밀번호면 까닭을 돌려준다 */
export function weak(id: string, pw: string): string | null { return pw.length < 6 ? '비밀번호는 여섯 글자가 넘어야 해요' : /^(.)\1*$/.test(pw) || '01234567890'.includes(pw) || '9876543210'.includes(pw) || cleanId(pw) === id ? '너무 쉬운 비밀번호예요' : null; }
const hash = async (id: string, pw: string) => bytesToHex(await pbkdf2Async(sha256, pw.normalize('NFC'), 'wadada.' + id, { c: 20000, dkLen: 32 }));
const sealOf = () => my.desk ? { [`desks/${my.desk.id}/u`]: { t: my.desk.tok, at: serverTimestamp() } } : {};
const boxOf = (code: string, key: string, inv = my.invite): Box => ({ s: my.desk!.s, ...(code && key ? { c: code, k: key } : {}), ...(my.boss ? { b: my.boss.key } : {}), ...(my.boss && inv ? { i: inv } : {}) });
/** 반이 바뀔 때 상자도 함께 고친다. 아이디가 없는 기기면 아무것도 하지 않는다 */
const deskPatch = (code: string, key: string, inv = my.invite) => my.desk ? { [`desks/${my.desk.id}/box/1`]: boxOf(code, key, inv), [`staff/${my.desk.s}/1/${my.desk.id}/c`]: code || null, ...sealOf() } : {};
const one = <T>(v: unknown) => (v as Record<string, T> | null)?.['1'] ?? null; // 번호가 1뿐이라 배열로 올 때도 있다
export const desk = {
  get id() { return my.desk?.id ?? ''; }, get boss() { return !!my.boss; }, /** 이 기기에서 아이디를 만들 수 있는지 */ get may() { return !my.desk && !!(my.boss || my.pass || klass.teacher && klass.board.school); },
  /** 처음 쓰는 아이디. 이미 있는 아이디면 false. 이 기기에서 만든 반이 있으면 그 반을 아이디에 붙인다 */
  async signup(id: string, pw: string): Promise<boolean> {
    await net.connect(); const code = klass.mine, key = my.keys[code] ?? '', r = my.boss?.key ?? my.pass ?? code; let s = my.boss?.school ?? '';
    try { if (!s) s = my.pass ? (await within(get(root('invite/' + my.pass)), 9000, 'offline')).val() ?? '' : klass.board.school ?? ''; } catch (e) { throw fail(e); } if (!s) { delete my.pass; keep(); throw new NetError('ended'); }
    const p = await hash(id, pw), tok = random(20), was = my.desk; my.desk = { id, tok, s, ...(code && key ? { c: code } : {}) }; const at = serverTimestamp(), d = `desks/${id}/`, x = `staff/${s}/1/${id}`;
    const made = { [d + 'p']: p, [d + 'at']: at, [d + 'r']: r, [d + 's']: s, [d + 't/' + tok]: true, [d + 'box/1']: boxOf(code, key), [x]: { at, ...(code && key ? { c: code } : {}), ...(my.boss ? { b: true } : {}) }, ...(code && key ? { [`admin/${code}/${key}/at`]: at } : {}) };
    try { await within(update(root(), made), 9000, 'offline'); keep(); return true; }
    catch (e) { my.desk = was; if (fail(e).kind !== 'closed') throw fail(e); if (my.boss && (await desk.list().catch(() => [])).some(o => o.id === id && o.boss)) { await desk.reset(id, pw); return desk.login(id, pw); } return false; } // 대표 링크를 가진 사람은 잊은 관리자 비밀번호를 새로 정할 수 있다
  },
  /** 맞으면 true. 아이디가 없거나 비밀번호가 다르면 false */
  async login(id: string, pw: string): Promise<boolean> {
    await net.connect(); const g = await hash(id, pw), tok = random(20), knock = async () => { const left = knocked + 2700 - performance.now(); if (left > 0) await pause(left); knocked = performance.now(); await within(set(root(`desks/${id}/k`), { g, t: tok, at: serverTimestamp() }), 9000, 'offline'); };
    try { await knock(); } catch (e) { if (fail(e).kind !== 'closed') throw fail(e); try { await knock(); } catch (x) { if (fail(x).kind === 'closed') return false; throw fail(x); } }
    try { await within(set(root(`desks/${id}/t/${tok}`), true), 9000, 'offline'); } catch (e) { if (fail(e).kind === 'closed') return false; throw fail(e); }
    const spare = my.desk ? '' : klass.mine, sk = my.keys[spare]; if (my.desk) wipeDesk(); my.desk = { id, tok, s: '' }; if (!await desk.load()) return false;
    if (spare && sk && !my.desk.c) try { await within(update(root(), deskPatch(spare, sk)), 9000, 'offline'); my.desk.c = spare; keep(); } catch { /* 아이디 없이 만들어 둔 반은 이 기기에 그대로 있다 */ }
    return true;
  },
  /** 상자를 다시 읽는다. 다른 기기에서 반을 바꿨어도 따라간다. 표가 끝났으면(비밀번호를 바꿨거나 관리자가 지웠으면) false */
  async load(): Promise<boolean> {
    const me = my.desk; if (!me) return false; await net.connect(); let v: Box | null; try { v = one<Box>((await within(get(query(root(`desks/${me.id}/box`), orderByKey(), endAt(me.tok))), 9000, 'offline')).val()); } catch (e) { if (fail(e).kind === 'closed') { wipeDesk(); return false; } throw fail(e); }
    if (my.desk !== me) return false; if (!v) { wipeDesk(); return false; } me.s = v.s; if (v.b) my.boss = { key: v.b, school: v.s }; else delete my.boss; if (v.i) my.invite = v.i; else delete my.invite; delete my.pass;
    if (me.c && me.c !== v.c) { delete my.keys[me.c]; if (my.code === me.c) klass.quit(); } me.c = v.c; if (v.c && v.k) my.keys[v.c] = v.k; keep(); return true;
  },
  /** 비밀번호를 바꾼다. 다른 기기에서는 다시 로그인해야 한다 */
  async change(pw: string) { const me = my.desk!, p = await hash(me.id, pw), tok = random(20), d = `desks/${me.id}/`; await net.connect(); try { await within(update(root(), { [d + 'p']: p, [d + 't']: { [tok]: true }, ...sealOf() }), 9000, 'offline'); } catch (e) { throw fail(e); } my.desk = { ...me, tok }; keep(); },
  logout() { const me = my.desk; if (me) void update(root(), { [`desks/${me.id}/t/${me.tok}`]: null, ...sealOf() }).catch(() => {}); wipeDesk(); },

  /* 관리자가 하는 일 */
  async list(): Promise<Staff[]> {
    await net.connect(); const { key, school } = my.boss!; let v; try { v = one<Record<string, { at: number; c?: string; b?: boolean }>>((await within(get(query(root('staff/' + school), orderByKey(), endAt(key))), 9000, 'offline')).val()) ?? {}; } catch (e) { throw fail(e); }
    return (await Promise.all(Object.entries(v).map(async ([id, o]) => { let name = '', kids = 0; if (o.c) try { name = String((await within(get(root(`classes/${o.c}/name`)), 9000, 'offline')).val() ?? ''); kids = Object.keys((await within(get(root(`classes/${o.c}/kids`)), 9000, 'offline')).val() ?? {}).length; } catch { /* 이름 없이 보인다 */ } return { id, at: Number(o.at), code: o.c ?? '', boss: o.b === true, name, kids }; }))).sort((a, b) => Number(b.boss) - Number(a.boss) || a.at - b.at);
  },
  /** 선생님 한 명과 그 반, 기록을 모두 지운다. 그 선생님이 받은 초대도 끝낸다 */
  async drop(o: Staff) {
    await net.connect(); const { key, school } = my.boss!, c = o.code; try { await within(update(root(), { [`boss/${key}/at`]: serverTimestamp(), [`desks/${o.id}`]: null, [`staff/${school}/1/${o.id}`]: null, ...(c ? { [`classes/${c}`]: null, [`who/${c}`]: null, [`keys/${c}`]: null } : {}) }), 9000, 'offline'); } catch (e) { throw fail(e); } await klass.newInvite();
  },
  /** 비밀번호를 잊은 선생님에게 새로 정해 준다 */
  async reset(id: string, pw: string) { await net.connect(); const p = await hash(id, pw); try { await within(update(root(), { [`boss/${my.boss!.key}/at`]: serverTimestamp(), [`desks/${id}/p`]: p, [`desks/${id}/t`]: null }), 9000, 'offline'); } catch (e) { throw fail(e); } }
};
/* 이 기기에서 선생님에 관한 것을 모두 뺀다 */
function wipeDesk() { klass.disown(); delete my.desk; keep(); }
/* 먼저 만들어 둔 반도 초대한 학교에 묶는다 */
async function attach() {
  const pass = my.boss?.key ?? my.pass; if (!pass || !live || klass.board.school) return; const code = my.code;
  try { const s = my.boss?.school ?? (await get(root('invite/' + pass))).val(); if (s) await within(update(root(), { [`admin/${code}/${my.keys[code]}/at`]: serverTimestamp(), [`permit/${code}`]: pass, [`classes/${code}/school`]: s }), 9000, 'offline'); } catch { /* 다음에 열 때 다시 */ }
}
/* 선생님 열쇠를 함께 보내야 서버가 받아 준다. 열쇠가 맞는지는 데이터베이스 규칙이 본다 */
async function admin(patch: Record<string, unknown>) {
  const p: Record<string, unknown> = { [`admin/${my.code}/${klass.key}/at`]: serverTimestamp() }; for (const [k, v] of Object.entries(patch)) p[k[0] === '/' ? k.slice(1) : k ? here(k) : `classes/${my.code}`] = v;
  try { await within(update(root(), p), 9000, 'offline'); } catch (e) { throw fail(e); }
}
/* 지금 들어와 있다고 알린다. 창을 닫거나 인터넷이 끊기면 서버가 스스로 지운다 */
let seat = '', stuck = '';
function sit() {
  const k = klass.kid, want = live && k && !klass.guest && klass.stand === 'in' && !klass.need ? `classes/${my.code}/on/${k.id}` : '';
  if (seat && seat !== want) { const s = ref(server(), seat); seat = ''; void onDisconnect(s).cancel().catch(() => {}); void set(s, null).catch(() => {}); }
  if (want && want !== stuck && (seat !== want || !klass.board.on?.includes(k!.id))) { seat = want; const s = ref(server(), want); void onDisconnect(s).remove().catch(() => {}); update(root(), { [want]: serverTimestamp(), ...proof(my.kid!.pass) }).catch(() => { stuck = want; if (seat === want) seat = ''; }); }
}
let sending = false;
/* 밀린 기록을 보낸다. 서버의 기록보다 낫지 않거나 명단에서 빠진 아이의 것은 버린다 */
function flush() {
  if (!live || sending || !my.wait.length) return; const b = klass.board;
  my.wait = my.wait.filter(w => w.code !== my.code || (b.kids.some(k => k.id === w.id && k.at === w.at && standing(b, k) === 'in' && [w.pass?.l, ''].includes(lockOf(b, k))) && !(b.best[w.sport] ?? []).some(x => x.id === w.id && !better(w.sport, w.v, x.v)))); const w = my.wait.find(x => x.code === my.code); keep(); if (!w) return; sending = true;
  const v = w.v; void update(root(), { [here(`best/${w.sport}/${w.id}`)]: { v, at: serverTimestamp() }, ...proof(w.pass) }).then(() => true, () => false).then(() => { sending = false; if (w.v === v) my.wait = my.wait.filter(x => x !== w); keep(); flush(); });
}
/* 패드를 여럿이 돌려 쓴다: 10분 동안 아무도 만지지 않으면 고른 별명을 놓는다. 다시 하려면 비밀번호를 눌러야 한다 */
const SEEN = 'wadada.seen', REST = 10 * 60e3; let touched = 0; try { touched = Number(localStorage.getItem(SEEN)) || 0; } catch { /* 저장이 안 되는 곳 */ }
export const rested = () => my.kid !== null && Date.now() - touched > REST;
if (rested()) { my.kid = null; keep(); use(''); }
const touch = () => { const t = Date.now(); if (t - touched > 15e3 && !rested()) { touched = t; try { localStorage.setItem(SEEN, String(t)); } catch { /* 저장 없이 계속 */ } } }; if (!my.kid) touched = Date.now();
for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => { if (!my.kid) touched = Date.now() - 15001; touch(); }, true);
if (my.kid) use(slotOf(my.kid.id, my.kid.at));
/** 주소로 들어왔을 때: #teacher=번호-열쇠, #class=번호. 방 QR에 반 번호가 붙어 있으면 아직 반이 없는 기기만 들어간다 */
export type Ticket = { kind: 'boss'; key: string; school: string } | { kind: 'invite'; key: string };
/** 선생님 초대 번호나 대표 열쇠가 든 글 */
export function ticketIn(s: string): Ticket | null { const b = s.match(/boss=([a-z0-9]{20})-([a-z]{12})(?![a-z])/), i = s.match(/invite=([a-z0-9]{10})(?![a-z0-9])/) ?? s.trim().toLowerCase().replace(/[\s-]/g, '').match(/^([a-z0-9]{10})$/); return b ? { kind: 'boss', key: b[1], school: b[2] } : i ? { kind: 'invite', key: i[1] } : null; }
export function classLink(): { code: string; key?: string } | null {
  const h = location.hash, t = h.match(/teacher=(\d{8})-([a-z0-9]{20})/), c = h.match(/class=(\d{8})(?!\d)/); if (t) return { code: t[1], key: t[2] }; if (c && !(h.includes('room=') && my.code)) return { code: c[1] }; return null;
}
